// Card rules batch 87 (agent C): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { auraHosts } from './effects-b196B.js';
import { attach } from '../game/attachments.js';

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const norm = t => String(t || '').trim().replace(/\s*\((?![^()]*\bit's an artifact)[^()]*\)/g, '').replace(/\s+/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\.$/, '');
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const headOf = d => String(d?.typeLine || '').split('\u2014')[0].split('//')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`).test(headOf(d));
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: ctrlOf(c, p), d: definitionFor(game, c) })));
const WORDS = { two: 2, three: 3 };
const ADVOCATE = /^return (two|three) target cards from an opponent's graveyard to their hand\. (.+)$/i;

/** Whole-wording reader. */
export function wholeB197C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const low = s.toLowerCase();
  const self = String(sourceName).toLowerCase();
  let m;

  // Pulsemage, Spurnmage and Nullmage Advocate: N cards of ONE opponent's graveyard, then the second instruction
  if ((m = s.match(ADVOCATE))) {
    const n = WORDS[m[1].toLowerCase()], rest = c(`${m[2]}.`);
    if (!ok(rest) || rest.effects.length !== 1 || rest.requirements.length !== 1) return null;
    return done([{ kind: 'b197C-gy-to-hand', bind: 'b197Cadv' }, ...rest.effects],
      [{ kind: 'b101-gy-cards', b197C: 'advocate', bind: 'b197Cadv', min: n, max: n, label: `${n} target cards in one opponent's graveyard` }, ...rest.requirements]);
  }

  // Halimar Tidecaller (the "you may" is stripped by the card reader)
  if (/^(?:you may )?return target card with awaken from your graveyard to your hand$/.test(low))
    return done([{ kind: 'b197C-gy-to-hand', bind: 'b197Cawk' }], [{ kind: 'b101-gy-cards', b197C: 'awaken', bind: 'b197Cawk', min: 0, max: 1, label: 'a target card with awaken in your graveyard' }]);

  // Decoy Ploy's second mode (the Villain mode is effects-b193C.js)
  if (low === 'return target hero card from your graveyard to your hand')
    return done([{ kind: 'b193C-gy-return', bind: 'b197Chero' }], [{ kind: 'b101-gy-cards', bind: 'b197Chero', b193C: 'sub:Hero', min: 1, max: 1, label: 'target Hero card in your graveyard' }]);

  // Cloudkill
  if (low === 'all creatures get -x/-x until end of turn, where x is the greatest mana value of a commander you own on the battlefield or in the command zone')
    return done([{ kind: 'b197C-cloudkill' }]);

  // Pull from the Deep
  if (low === `return up to one target instant card and up to one target sorcery card from your graveyard to your hand. exile ${self}` || low === 'return up to one target instant card and up to one target sorcery card from your graveyard to your hand. exile this spell') {
    const q = (bind, t, extra = {}) => ({ kind: 'graveyard-target', bind, scope: `target ${t} card in your graveyard`, label: `target ${t} card in your graveyard`, optional: true, ...extra });
    return done([{ kind: 'return-from-graveyard', bind: 'grave0', to: 'hand' }, { kind: 'return-from-graveyard', bind: 'grave1', to: 'hand' }, { kind: 'exile-self' }],
      [q('grave0', 'instant'), q('grave1', 'sorcery', { excludeBind: 'grave0' })]);
  }

  // Torch the Tower (castText keeps one of the two damage sentences)
  if ((m = low.match(/^(?:(.+?) deals 2 damage to target creature or planeswalker|it deals 3 damage to that permanent and you scry 1)\. if a permanent dealt damage by (.+?) would die this turn, exile it instead$/)) && m[2] === self && (!m[1] || m[1] === self)) {
    const bargained = !m[1];
    const hit = c(`${sourceName} deals ${bargained ? 3 : 2} damage to target creature or planeswalker.`);
    const scry = bargained ? c('Scry 1.') : { effects: [], requirements: [] };
    if (!ok(hit) || hit.effects[0].kind !== 'damage' || (bargained && !ok(scry))) return null;
    return done([{ ...hit.effects[0], exileIfDies: true }, ...scry.effects], [...hit.requirements, ...scry.requirements]);
  }

  // Keldon Firebombers
  if (low === 'each player sacrifices all lands they control except for three')
    return done([{ kind: 'b197C-keep-three', bind: 'b197Ckeep' }], [{ kind: 'b197C-keep-three', bind: 'b197Ckeep' }]);

  // Thoughtpicker Witch
  if (low === "look at the top two cards of target opponent's library, then exile one of them")
    return done([{ kind: 'b197C-picker', bind: 'b197Cpick' }], [{ kind: 'player', bind: 'b197Cwho', scope: 'opponent', label: 'target opponent' }, { kind: 'b197C-picker', bind: 'b197Cpick', playerBind: 'b197Cwho' }]);

  // Blast of Genius
  if ((m = low.match(/^choose any target\. draw three cards, then discard a card\. (.+?) deals damage equal to the discarded card's mana value to that permanent or player$/)) && m[1] === self) {
    const hit = c(`${sourceName} deals 1 damage to any target.`), loot = c('Draw three cards, then discard a card.');
    if (!ok(hit) || !ok(loot) || hit.effects.length !== 1 || hit.effects[0].kind !== 'damage') return null;
    const dis = loot.effects.find(e => e.kind === 'discard');
    if (!dis?.cardsBind) return null;
    return done([...loot.effects, { kind: 'b197C-blast', from: dis.cardsBind, hit: hit.effects[0] }], [...hit.requirements, ...loot.requirements]);
  }

  // Disaster Radius (the reveal is its cost: casting.js / ops.js)
  if ((m = low.match(/^(?:as an additional cost to cast this spell, reveal a creature card from your hand\. )?(.+?) deals x damage to each creature your opponents control, where x is the revealed card's mana value$/)) && m[1] === self) {
    const each = c(`${sourceName} deals 1 damage to each creature your opponents control.`);
    if (!ok(each) || each.effects.length !== 1 || each.requirements.length) return null;
    return done([{ kind: 'b197C-revealed-damage', fx: each.effects[0] }]);
  }

  // Dose of Dawnglow
  if (low === "return target creature card from your graveyard to the battlefield. then if it isn't your main phase, blight 2") {
    const back = c('Return target creature card from your graveyard to the battlefield.');
    if (!ok(back) || back.effects.length !== 1 || back.requirements.length !== 1) return null;
    return done([...back.effects, { kind: 'b197C-dawnglow', bind: 'b197Cblight' }], [...back.requirements, { kind: 'b197C-dawnglow', bind: 'b197Cblight', back: back.requirements[0].bind }]);
  }

  // Blossoming Calm
  if (low === 'you gain hexproof until your next turn. you gain 2 life' || low === 'you gain hexproof until your next turn') {
    const life = c('You gain 2 life.');
    if (!ok(life)) return null;
    return done([{ kind: 'b197C-hexproof-long' }, ...(low.includes('2 life') ? life.effects : [])]);
  }

  // Wakanda Forever!
  if (low === 'reveal the top six cards of your library. you may put a permanent card from among them onto the battlefield with an indestructible counter on it. you may put a permanent card from among them into your hand. put the rest into your graveyard')
    return done([{ kind: 'b197C-wakanda', bind: 'b197Cwak' }], [{ kind: 'b197C-wakanda', bind: 'b197Cwak' }]);

  // Thrive
  if (low === 'put a +1/+1 counter on each of x target creatures')
    return done([{ kind: 'counter-many', bind: 'b197Cx', counter: '+1/+1', amount: 1 }], [{ kind: 'multi-target', bind: 'b197Cx', scope: 'target creatures', min: 'X', max: 'X', label: 'Choose X creatures' }]);

  // Cybernetica Datasmith: two different players
  if ((m = s.match(/^target player draws a card\. another target player creates (a 4\/4 colorless robot artifact creature token with "this token can't block\.?")$/i))) {
    const tok = c(`Create ${m[1]}.`);
    if (!ok(tok) || tok.effects.length !== 1 || tok.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b197C-draw-and-token', draw: 'b197Cp0', maker: 'b197Cp1', token: tok.effects[0] }],
      [{ kind: 'player', bind: 'b197Cp0', scope: 'player', label: 'target player (draws a card)' }, { kind: 'player', bind: 'b197Cp1', scope: 'player', label: 'another target player (gets the Robot)', excludeBind: 'b197Cp0' }]);
  }

  // Toluz, Clever Conductor (moveCard records the card as exiled with Toluz)
  if (low === 'exile them from your graveyard') return done([{ kind: 'b197C-exile-discarded' }]);

  // Aetherborn Marauder
  if (/^(?:you may )?move any number of \+1\/\+1 counters from other permanents you control onto this creature$/.test(low))
    return done([{ kind: 'b197C-gather-counters', bind: 'b197Cmove' }], [{ kind: 'b197C-gather-counters', bind: 'b197Cmove' }]);

  return null;
}

/** rules.js, for an Advocate's ability: its second instruction when one opponent's graveyard holds enough cards, else false; null for any other ability. */
export function advocateB197C(game, player, effect) {
  const m = norm(effect).match(ADVOCATE);
  if (!m) return null;
  return living(game).some(q => q.playerId !== player?.playerId && (q.deck.graveyard || []).length >= WORDS[m[1].toLowerCase()]) ? `${m[2]}.` : false;
}

/** b101-gy-cards with b197C: targets chosen as the ability goes on the stack. */
export function gatherGyB197C(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player;
  let from = me, rows;
  if (req.b197C === 'advocate') {
    const owners = living(game).filter(p => p.playerId !== me.playerId && (p.deck.graveyard || []).length >= req.min);
    if (!owners.length) { bindings[req.bind] = []; return true; }
    const who = owners.length === 1 ? owners[0].playerId : ask(`${key}:who`, () => ({ ...base, kind: 'choose-one', title, prompt: "Choose the opponent's graveyard.", options: owners.map(p => ({ id: p.playerId, label: `${p.displayName}'s graveyard (${p.deck.graveyard.length})`, playerId: p.playerId })) }));
    from = playerOf(game, who) || owners[0];
    rows = from.deck.graveyard || [];
  } else rows = (me.deck.graveyard || []).filter(x => /(?:^|\n)\s*Awaken \d/.test(String(definitionFor(game, x)?.oracleText || '')));
  bindings[req.bind] = rows.length ? [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: Math.min(req.min, rows.length), max: Math.min(req.max, rows.length), targeting: true, options: rows.map(x => util.cardOption(game, x, from, 'Graveyard')) })) || []) : [];
  return true;
}

/** Choices made as the spell or ability resolves. */
export function gatherB197C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b197C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const many = (sub, q, prompt, options, min, max, extra = {}) => [].concat(ask(`${key}:${sub}`, () => ({ ...head(q), kind: 'choose-many', prompt, options, min, max, ...extra })) || []);
  const one = (sub, q, prompt, options, extra = {}) => ask(`${key}:${sub}`, () => ({ ...head(q), kind: 'choose-one', prompt, options, ...extra }));

  if (k === 'b197C-keep-three') {
    const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)), doomed = [];
    for (const q of [...all.slice(at), ...all.slice(0, at)]) {
      const lands = fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Land'));
      const n = lands.length - 3;
      if (n <= 0) continue;
      const ids = many(`lands:${q.playerId}`, q, `${q.displayName}: choose ${n} land${n === 1 ? '' : 's'} to sacrifice. You keep three.`, lands.map(x => util.cardOption(game, x.c, x.p, x.c.tapped ? 'Tapped' : 'Untapped')), n, n);
      doomed.push(...ids);
    }
    return set(doomed);
  }
  if (k === 'b197C-picker') {
    const q = playerOf(game, bindings[req.playerBind]);
    const top = (q?.deck?.remainingLibrary || []).slice(0, 2);
    if (!top.length) return set(null);
    if (top.length === 1) return set(top[0].instanceId);
    return set(one('pick', me, `The top two cards of ${q.displayName}'s library. Choose the one to exile; the other stays.`, top.map((x, i) => util.cardOption(game, x, q, i ? 'Second card' : 'Top card')), { private: true }) || top[0].instanceId);
  }
  if (k === 'b197C-dawnglow') {
    const main = game.activePlayerId === me.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase);
    if (main) return set(null);
    const rows = fieldOf(game).filter(x => x.ctrl === me.playerId && isType(x.d, 'Creature')).map(x => util.cardOption(game, x.c, x.p, 'On the battlefield'));
    const back = bindings[req.back] ? locateCardInGame(game, bindings[req.back]) : null;
    if (back?.zone === 'graveyard') rows.push(util.cardOption(game, back.card, back.player, 'Returning now'));
    if (!rows.length) return set(null);
    return set(rows.length === 1 ? rows[0].id : one('blight', me, 'Blight 2: choose a creature you control to get two -1/-1 counters.', rows) || rows[0].id);
  }
  if (k === 'b197C-wakanda') {
    const top = (me.deck.remainingLibrary || []).slice(0, 6);
    const perms = top.filter(x => !/\b(?:Instant|Sorcery)\b/.test(headOf(definitionFor(game, x))));
    const shown = `Revealed: ${top.map(x => nameOf(game, x)).join(', ')}.`;
    const pick = (sub, list, prompt) => (list.length ? one(sub, me, `${shown} ${prompt}`, list.map(x => util.cardOption(game, x, me, 'Revealed')), { allowNone: true, noneLabel: 'None' }) || null : null);
    // An Aura put onto the battlefield needs something to enchant: one with nothing to enchant isn't offered.
    const isAura = x => /\bAura\b/.test(definitionFor(game, x)?.typeLine || '');
    const field = pick('field', perms.filter(x => !isAura(x) || auraHosts(game, x, me.playerId).length), 'Choose a permanent card to put onto the battlefield with an indestructible counter.');
    let host = null;
    if (field && isAura(perms.find(x => x.instanceId === field))) {
      const hosts = auraHosts(game, perms.find(x => x.instanceId === field), me.playerId);
      host = hosts.length === 1 ? hosts[0].id : one('host', me, 'Attach the Aura to what?', hosts) || hosts[0].id;
    }
    const hand = pick('hand', perms.filter(x => x.instanceId !== field), 'Choose a permanent card to put into your hand.');
    return set({ seen: top.map(x => x.instanceId), field, hand, host });
  }
  if (k === 'b197C-gather-counters') {
    const moves = [];
    for (const x of fieldOf(game).filter(y => y.ctrl === me.playerId && y.c.instanceId !== bindings.sourceId)) {
      const n = Number(x.c.counters?.['+1/+1'] || 0);
      if (n <= 0) continue;
      const pick = one(`from:${x.c.instanceId}`, me, `${nameOf(game, x.c)}: how many +1/+1 counters to move?`, Array.from({ length: n + 1 }, (_, i) => ({ id: `n${n - i}`, label: `${n - i}` })));
      const take = Math.min(n, Math.max(0, Number(String(pick || 'n0').slice(1)) || 0));
      if (take) moves.push({ id: x.c.instanceId, n: take });
    }
    return set(moves);
  }
  return false;
}

export function applyB197C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const onField = id => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };

  if (k === 'b197C-gy-to-hand') {
    let owner = null;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'graveyard') { notes.push('A chosen card has left the graveyard.'); continue; }
      if (owner && h.player.playerId !== owner) continue;
      owner = h.player.playerId;
      const card = nameOf(game, h.card);
      move(id, 'hand');
      notes.push(`${card} returns to ${h.player.displayName}'s hand.`);
    }
    return;
  }
  if (k === 'b197C-cloudkill') {
    const mine = new Set((me?.commanders || []).map(x => x.cardId));
    const owned = card => !card.token && mine.has(card.definitionId) && (card.ownerId || controllerId) === controllerId;
    const zone = [...(me?.deck?.commandZone || []), ...(game.players || []).flatMap(p => (p.deck.battlefield || []).filter(x => !x.phasedOut))].filter(owned);
    const x = Math.max(0, ...zone.map(card => { const d = game.cardDefinitions?.[card.definitionId]; return Number(d?.manaValue ?? d?.cmc ?? 0); }));
    notes.push(`X is ${x}.`);
    if (x > 0) run([{ kind: 'pump-each', scope: 'all', filter: 'creature', power: -x, toughness: -x, expires: 'cleanup' }]);
    return;
  }
  if (k === 'b197C-keep-three') {
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(id);
      if (!h) continue;
      notes.push(`${playerOf(game, ctrlOf(h.card, h.player))?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`);
      move(id, 'graveyard', { moveReason: 'sacrifice' });
      n++;
    }
    if (!n) notes.push('No lands are sacrificed.');
    return;
  }
  if (k === 'b197C-picker') {
    const h = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
    if (!h || h.zone !== 'remainingLibrary') { notes.push('There is no card to exile.'); return; }
    const card = nameOf(game, h.card), whose = h.player.displayName;
    move(h.card.instanceId, 'exile');
    notes.push(`${card} is exiled from ${whose}'s library.`);
    return;
  }
  if (k === 'b197C-blast') {
    const id = [].concat(bindings[effect.from] || [])[0];
    const card = id ? locateCardInGame(game, id)?.card : null;
    const d = card ? game.cardDefinitions?.[card.definitionId] : null;
    const n = Number(d?.manaValue ?? d?.cmc ?? 0);
    if (n > 0) run([{ ...effect.hit, amount: n }]);
    else notes.push('No damage is dealt.');
    return;
  }
  if (k === 'b197C-revealed-damage') {
    const n = Number(bindings.revealedManaValueB191B || 0);
    if (n > 0) run([{ ...effect.fx, amount: n }]);
    else notes.push('X is 0: no damage is dealt.');
    return;
  }
  if (k === 'b197C-dawnglow') {
    const h = onField(bindings[effect.bind]);
    if (h) { notes.push(`${me.displayName} blights 2.`); run([{ kind: 'counter', bind: '__blightB197C', counter: '-1/-1', amount: 2 }], { __blightB197C: h.card.instanceId }); }
    return;
  }
  if (k === 'b197C-hexproof-long') {
    // requirements.js reads hexproofTurn; flow.js renews it each turn until this player's next turn (renewHexproofB197C).
    me.hexproofTurn = game.turnNumber;
    me.hexproofLongB197C = { since: game.turnNumber };
    notes.push(`${me.displayName} has hexproof until their next turn.`);
    return;
  }
  if (k === 'b197C-wakanda') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    const inLib = id => id && locateCardInGame(game, id)?.zone === 'remainingLibrary';
    const say = id => nameOf(game, locateCardInGame(game, id).card);
    notes.push(`Revealed: ${pick.seen.filter(inLib).map(say).join(', ')}.`);
    if (inLib(pick.field)) {
      notes.push(`${say(pick.field)} enters with an indestructible counter.`);
      move(pick.field, 'battlefield', { controllerId, counters: { indestructible: 1 } });
      const h = locateCardInGame(game, pick.field);
      if (h && !h.card.counters?.indestructible) h.card.counters = { ...(h.card.counters || {}), indestructible: 1 };
      const d = h ? definitionFor(game, h.card) : null;
      if (h && isType(d, 'Planeswalker') && h.card.counters.loyalty == null) h.card.counters = { ...h.card.counters, loyalty: Number(d.loyalty || 0) };   // it enters with its loyalty
      if (pick.host) attach(game, pick.field, pick.host);
    }
    if (inLib(pick.hand)) { notes.push(`${say(pick.hand)} goes to your hand.`); move(pick.hand, 'hand'); }
    for (const id of pick.seen) if (id !== pick.field && id !== pick.hand && inLib(id)) move(id, 'graveyard');
    return;
  }
  if (k === 'b197C-draw-and-token') {
    const p = playerOf(game, bindings[effect.draw]), q = playerOf(game, bindings[effect.maker]);
    if (p && !p.eliminated) run([{ kind: 'draw', scope: 'you', amount: 1 }], null, p.playerId);
    if (q && !q.eliminated && q !== p) run([effect.token], null, q.playerId);
    return;
  }
  if (k === 'b197C-exile-discarded') {
    for (const id of [].concat(bindings.eventCardIds?.length ? bindings.eventCardIds : bindings.eventCard || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'graveyard' || h.player.playerId !== controllerId) continue;
      notes.push(`${nameOf(game, h.card)} is exiled.`);
      move(id, 'exile');
    }
    return;
  }
  if (k === 'b197C-gather-counters') {
    const self = onField(bindings.sourceId);
    if (!self) { notes.push('This creature is no longer on the battlefield, so the counters stay.'); return; }
    let total = 0;
    for (const mv of [].concat(bindings[effect.bind] || [])) {
      const h = onField(mv.id);
      if (!h) continue;
      const n = Math.min(mv.n, Number(h.card.counters?.['+1/+1'] || 0));
      if (n <= 0) continue;
      h.card.counters['+1/+1'] -= n;
      total += n;
    }
    if (total) run([{ kind: 'counter', bind: '__moveB197C', counter: '+1/+1', amount: total }], { __moveB197C: self.card.instanceId });
    else notes.push('No counters are moved.');
  }
}

/** flow.js, as each turn begins: a player's "hexproof until your next turn" lasts through the other players' turns. */
export function renewHexproofB197C(game) {
  for (const p of game.players || []) {
    if (!p.hexproofLongB197C) continue;
    if (p.playerId === game.activePlayerId && game.turnNumber !== p.hexproofLongB197C.since) delete p.hexproofLongB197C;
    else p.hexproofTurn = game.turnNumber;
  }
}
