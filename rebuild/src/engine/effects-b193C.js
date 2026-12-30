// Card rules batch 83 (agent C, fifth pass): popular cards still by hand. All code here; other files have only hook lines. Every
// reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b193C-…, gathered through effects-catalog.js); graveyard targets are b101-gy-cards with b193C.
import { definitionFor, locateCardInGame, moveCard, isIndestructible, copyableDef } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || changeling(d);
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: ctrlOf(c, p), d: definitionFor(game, c) })));
const creaturesOf = (game, id) => fieldOf(game).filter(x => x.ctrl === id && isType(x.d, 'Creature'));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const RECONSTRUCT = ['artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker'];
const EMBLEMS = [
  'At the beginning of combat on your turn, put target creature card from a graveyard onto the battlefield under your control. It gains haste.',
  'Whenever an opponent casts their first spell each turn, counter that spell.'
];

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB193C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  let m;

  // Tombstone, Career Criminal
  if (l === 'return target villain card from your graveyard to your hand')
    return done([{ kind: 'b193C-gy-return', bind: 'b193Cgy' }], [{ kind: 'b101-gy-cards', bind: 'b193Cgy', b193C: 'sub:Villain', min: 1, max: 1, label: 'target Villain card in your graveyard' }]);
  // Howling Moon
  if (l === 'target wolf or werewolf you control gets +2/+2 until end of turn')
    return done([{ kind: 'pump', bind: 'target0', power: 2, toughness: 2, expires: 'cleanup' }], [{ kind: 'target', bind: 'target0', scope: 'target Wolf or Werewolf creature you control', label: 'target Wolf or Werewolf you control' }]);
  // Jace, Memory Adept −7
  if (l === 'any number of target players each draw twenty cards')
    return done([{ kind: 'b193C-each-draw', bind: 'multi0', amount: 20 }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target player', min: 0, max: 99, label: 'Choose any number of players' }]);
  // Wheel and Deal
  if (l === 'any number of target opponents each discard their hands, then draw seven cards. draw a card')
    return done([{ kind: 'b193C-wheel', bind: 'multi0', amount: 7 }, { kind: 'draw', scope: 'you', amount: 1 }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target opponent', min: 0, max: 99, label: 'Choose any number of opponents' }]);
  // Rush of Inspiration
  if (l === 'draw two cards. then discard a card at random unless you pay {e}{e}')
    return done([{ kind: 'draw', scope: 'you', amount: 2 }, { kind: 'may-pay', cost: '', lifeCost: 0, energy: 2, skip: 1, invert: true }, { kind: 'b101-discard-random', amount: 1 }]);
  // Roar of Resistance
  if (l === 'creatures attacking your opponents and/or planeswalkers they control get +2/+0 until end of turn')
    return done([{ kind: 'b193C-roar', power: 2 }]);
  // Morningtide's Light: the shield sentence sits between the exile and "Exile Morningtide's Light."
  if ((m = s.match(/^(exile any number of target creatures\. at the beginning of the next end step, return those cards to the battlefield tapped under their owners' control)\. until your next turn, prevent all damage that would be dealt to you\. exile morningtide's light$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) ? done([...a.effects, { kind: 'b193C-shield-me' }, { kind: 'exile-self' }], a.requirements) : null;
  }
  // Gaea's Blessing: the milled-card line is a trigger of its own (effects-b115C.js); the spell is the rest.
  if ((m = s.match(/^(.+?)\. when this card is put into your graveyard from your library, shuffle your graveyard into your library$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) ? done(a.effects, a.requirements) : null;
  }
  // Horde of Notions
  if (l === 'you may play target elemental card from your graveyard without paying its mana cost' || l === 'play target elemental card from your graveyard without paying its mana cost')
    return done([{ kind: 'cast-from-graveyard', bind: 'graveMulti0', free: true, thisTurn: false }], [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'Elemental', max: 1, min: 0, label: 'an Elemental card to play for free (or none)' }]);
  // Deep-Sea Kraken
  if (l === 'if this card is suspended, remove a time counter from it')
    return done([{ kind: 'b193C-suspend-tick' }]);
  // Ramses, Assassin Lord
  if (l === 'if they were attacked this turn by an assassin you controlled, you win the game')
    return done([{ kind: 'b193C-assassin-win' }]);
  // Sadistic Shell Game
  if (l === "starting with the next opponent in turn order, each player chooses a creature you don't control. destroy the chosen creatures")
    return done([{ kind: 'destroy-many', bind: 'b193Cshell' }], [{ kind: 'b193C-shell', bind: 'b193Cshell' }]);
  // Make an Example
  if (l === 'each opponent separates the creatures they control into two piles. for each opponent, you choose one of their piles. each opponent sacrifices the creatures in their chosen pile')
    return done([{ kind: 'b193C-sacrifice', bind: 'b193Cpile' }], [{ kind: 'b193C-piles', bind: 'b193Cpile' }]);
  // Killing Wave
  if (l === 'for each creature, its controller sacrifices it unless they pay x life')
    return done([{ kind: 'b193C-wave', bind: 'b193Cwave' }], [{ kind: 'b193C-wave', bind: 'b193Cwave' }]);
  // Mirrorform
  if (l === 'each nonland permanent you control becomes a copy of target non-aura permanent')
    return done([{ kind: 'b193C-mirrorform', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target non-aura permanent', label: 'target non-Aura permanent' }]);
  // Reconstruct History
  if (l === 'return up to one target artifact card, up to one target enchantment card, up to one target instant card, up to one target sorcery card, and up to one target planeswalker card from your graveyard to your hand. exile reconstruct history')
    return done([...RECONSTRUCT.map(t => ({ kind: 'b193C-gy-return', bind: `b193C${t}` })), { kind: 'exile-self' }],
      RECONSTRUCT.map(t => ({ kind: 'b101-gy-cards', bind: `b193C${t}`, b193C: `type:${t}`, min: 0, max: 1, label: `up to one target ${t} card in your graveyard` })));
  // Rush of Dread (two of its three modes)
  if (l === 'target opponent sacrifices half the creatures they control of their choice, rounded up')
    return done([{ kind: 'b193C-sacrifice', bind: 'b193Chalf' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b193C-half-sacrifice', bind: 'b193Chalf', playerBind: 'player0' }]);
  if (l === 'target opponent discards half the cards in their hand, rounded up')
    return done([{ kind: 'b193C-discard', bind: 'b193Cdisc', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b193C-half-discard', bind: 'b193Cdisc', playerBind: 'player0' }]);
  // Green Sun's Twilight
  if (l === 'reveal the top x plus one cards of your library. choose a creature card and/or a land card from among them. put those cards into your hand and the rest on the bottom of your library in a random order. if x is 5 or more, instead put the chosen cards onto the battlefield or into your hand and the rest on the bottom of your library in a random order')
    return done([{ kind: 'b193C-twilight', bind: 'b193Ctwi' }], [{ kind: 'b193C-twilight', bind: 'b193Ctwi' }]);
  // Liliana, Waker of the Dead −7; Jace, Unraveler of Secrets −8
  if ((m = s.match(/^you get an emblem with "([^"]+)"$/i))) {
    const e = `${m[1].replace(/\.$/, '')}.`;
    if (EMBLEMS.includes(e)) return done([{ kind: 'emblem', text: e }]);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** b101-gy-cards with b193C: "type:<card type>" or "sub:<subtype>" cards of your own graveyard, chosen as targets. */
export function gatherGyB193C(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player, [how, word] = String(req.b193C).split(':');
  const rows = (me.deck.graveyard || []).filter(x => { const d = definitionFor(game, x); return how === 'type' ? isType(d, word) : hasSub(d, word); })
    .map(x => util.cardOption(game, x, me, 'Your graveyard'));
  bindings[req.bind] = rows.length ? [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: Math.min(Number(req.min || 0), rows.length), max: Math.min(req.max, rows.length), targeting: true, options: rows })) || []) : [];
  return true;
}

/** Choices made as the spell or ability resolves. */
export function gatherB193C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b193C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q) => util.cardOption(game, x.c, q, `Power ${effectivePower(x.c, x.d, game)}`);
  const many = (sub, q, rows, min, max, prompt, extra = {}) => [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt, options: rows, min, max, ...extra })) || []);
  const one = (sub, q, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt, options: rows, ...extra }));

  if (k === 'b193C-shell') {
    const picked = [];
    for (const q of [...oppsOf(game, me.playerId), me]) {
      const rows = fieldOf(game).filter(x => x.ctrl !== me.playerId && isType(x.d, 'Creature')).map(x => row(x, x.p));
      if (!rows.length) break;
      picked.push(rows.length === 1 ? rows[0].id : one(`shell:${q.playerId}`, q, rows, `${q.displayName}: choose a creature ${me.displayName} doesn't control. It will be destroyed.`));
    }
    return set([...new Set(picked.filter(Boolean))]);
  }
  if (k === 'b193C-piles') {
    const doomed = [];
    for (const q of oppsOf(game, me.playerId)) {
      const all = creaturesOf(game, q.playerId);
      if (!all.length) continue;
      const first = many(`split:${q.playerId}`, q, all.map(x => row(x, q)), 0, all.length, `${q.displayName}: choose the creatures for your first pile. The others form the second pile.`);
      const piles = [all.filter(x => first.includes(x.c.instanceId)), all.filter(x => !first.includes(x.c.instanceId))];
      const say = xs => (xs.length ? xs.map(x => nameOf(game, x.c)).join(', ') : 'no creatures');
      const pick = one(`pile:${q.playerId}`, me, piles.map((xs, i) => ({ id: `pile${i}`, label: `${i ? 'Second' : 'First'} pile: ${say(xs)}` })), `Choose the pile ${q.displayName} sacrifices.`);
      doomed.push(...piles[pick === 'pile1' ? 1 : 0].map(x => x.c.instanceId));
    }
    return set(doomed);
  }
  if (k === 'b193C-wave') {
    const x = Math.max(0, Number(bindings.X || 0)), paid = {}, doomed = [];
    for (const q of inOrder(game, game.activePlayerId)) {
      const all = creaturesOf(game, q.playerId);
      if (!all.length) continue;
      const most = x === 0 ? all.length : Math.min(all.length, Math.floor(Math.max(0, Number(q.life || 0)) / x));
      const kept = x === 0 ? all.map(y => y.c.instanceId) : most ? many(`wave:${q.playerId}`, q, all.map(y => row(y, q)), 0, most, `${q.displayName}: choose the creatures to keep by paying ${x} life each. The others are sacrificed.`) : [];
      const keep = kept.slice(0, most);
      if (keep.length && x) paid[q.playerId] = keep.length * x;
      doomed.push(...all.filter(y => !keep.includes(y.c.instanceId)).map(y => y.c.instanceId));
    }
    return set({ paid, doomed });
  }
  if (k === 'b193C-half-sacrifice') {
    const q = playerOf(game, bindings[req.playerBind]);
    const all = q ? creaturesOf(game, q.playerId) : [], n = Math.ceil(all.length / 2);
    if (!n) return set([]);
    return set(n === all.length ? all.map(x => x.c.instanceId) : many('half', q, all.map(x => row(x, q)), n, n, `${q.displayName}: choose ${n} creature${n === 1 ? '' : 's'} to sacrifice.`));
  }
  if (k === 'b193C-half-discard') {
    const q = playerOf(game, bindings[req.playerBind]);
    const hand = q?.deck?.hand || [], n = Math.ceil(hand.length / 2);
    if (!n) return set([]);
    return set(n === hand.length ? hand.map(x => x.instanceId) : many('disc', q, hand.map(x => util.cardOption(game, x, q, 'Your hand')), n, n, `${q.displayName}: choose ${n} card${n === 1 ? '' : 's'} to discard.`, { private: true }));
  }
  if (k === 'b193C-twilight') {
    const x = Math.max(0, Number(bindings.X || 0)), top = (me.deck.remainingLibrary || []).slice(0, x + 1);
    const seen = top.map(y => y.instanceId), picks = [];
    for (const t of ['Creature', 'Land']) {
      const rows = top.filter(y => isType(definitionFor(game, y), t) && !picks.includes(y.instanceId)).map(y => util.cardOption(game, y, me, 'Revealed'));
      if (!rows.length) continue;
      const p = one(`pick:${t}`, me, rows, `Revealed ${seen.length}: ${top.map(y => nameOf(game, y)).join(', ')}. Choose a ${t.toLowerCase()} card.`, { allowNone: true, noneLabel: 'None' });
      if (p) picks.push(p);
    }
    const to = x >= 5 && picks.length ? one('where', me, [{ id: 'battlefield', label: 'Onto the battlefield' }, { id: 'hand', label: 'Into your hand' }], 'Where do the chosen cards go?') : 'hand';
    return set({ seen, picks, to });
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
export function applyB193C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const sacrifice = ids => {
    let n = 0;
    for (const id of [].concat(ids || [])) {
      const h = onField(game, id);
      if (!h) continue;
      const card = nameOf(game, h.card), who = playerOf(game, ctrlOf(h.card, h.player));
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${who?.displayName || 'A player'} sacrifices ${card}.`);
      n++;
    }
    if (!n) notes.push('Nothing is sacrificed.');
  };
  const discard = (p, ids) => {
    for (const id of ids) {
      if (!(p.deck.hand || []).some(x => x.instanceId === id)) continue;
      const c = locateCardInGame(game, id).card, card = nameOf(game, c), typeLine = definitionFor(game, c)?.typeLine || '';
      moveCard(game, id, 'graveyard', { moveReason: 'discard', onEvent: emit });
      emit({ type: 'discard', playerId: p.playerId, sourceId: id, definitionId: c.definitionId, typeLine });
      notes.push(`${p.displayName} discards ${card}.`);
    }
  };
  const chosenPlayers = () => inOrder(game, game.activePlayerId).filter(p => [].concat(bindings[effect.bind] || []).includes(p.playerId));

  if (k === 'b193C-gy-return') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'graveyard') continue;
      const card = nameOf(game, h.card);
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${card} returns to your hand.`);
    }
    return;
  }
  if (k === 'b193C-each-draw') { for (const p of chosenPlayers()) run([{ kind: 'draw', scope: 'you', amount: effect.amount }], null, p.playerId); return; }
  if (k === 'b193C-wheel') {
    const chosen = chosenPlayers();
    for (const p of chosen) discard(p, (p.deck.hand || []).map(x => x.instanceId));
    for (const p of chosen) run([{ kind: 'draw', scope: 'you', amount: effect.amount }], null, p.playerId);
    return;
  }
  if (k === 'b193C-roar') {
    const attacks = new Map((game.combatState?.attackers || []).map(a => [a.instanceId, a]));
    let n = 0;
    for (const x of fieldOf(game)) {
      const a = attacks.get(x.c.instanceId);
      if (!a || a.defenderId === controllerId || !isType(x.d, 'Creature')) continue;
      x.c.temporaryEffects = [...(x.c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: 0, expires: 'cleanup' }];
      n++;
    }
    notes.push(`${n} attacking creature${n === 1 ? ' gets' : 's get'} +${effect.power}/+0.`);
    return;
  }
  if (k === 'b193C-shield-me') {
    game.damagePrevention = [...(game.damagePrevention || []), { targetId: controllerId, amount: 999999, expires: `turn-start:${controllerId}` }];
    notes.push('All damage to you is prevented until your next turn.');
    return;
  }
  if (k === 'b193C-suspend-tick') {
    const h = locateCardInGame(game, bindings.sourceId), card = h?.card;
    if (!card || h.zone !== 'exile' || !card.suspended || !(Number(card.counters?.time || 0) > 0)) return;
    card.counters.time = Number(card.counters.time) - 1;
    notes.push(`A time counter is removed from ${nameOf(game, card)} (${card.counters.time} left).`);
    if (card.counters.time === 0) { delete card.counters.time; card.suspendCast = true; game.flow = game.flow || {}; game.flow.freeCast = { playerId: card.ownerId || h.player.playerId, instanceId: card.instanceId }; }
    return;
  }
  if (k === 'b193C-assassin-win') {
    const lost = playerOf(game, bindings.eventPlayer), mark = lost?.assassinAttackB193C;
    if (!mark || mark.turn !== game.turnNumber || !mark.by.includes(controllerId)) { notes.push('No Assassin of yours attacked that player this turn.'); return; }
    run([{ kind: 'game-result', win: true }]);
    return;
  }
  if (k === 'b193C-sacrifice') { sacrifice(bindings[effect.bind]); return; }
  if (k === 'b193C-discard') { const p = playerOf(game, bindings[effect.playerBind]); if (p) discard(p, [].concat(bindings[effect.bind] || [])); return; }
  if (k === 'b193C-wave') {
    const { paid = {}, doomed = [] } = bindings[effect.bind] || {};
    for (const [id, n] of Object.entries(paid)) {
      const p = playerOf(game, id);
      if (!p) continue;
      p.life = Number(p.life || 0) - n;
      emit({ type: 'life-lost', playerId: id, amount: n, sourceId: bindings.sourceId || null, controllerId });
      notes.push(`${p.displayName} pays ${n} life.`);
    }
    sacrifice(doomed);
    return;
  }
  if (k === 'b193C-mirrorform') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The target is gone, so nothing changes.'); return; }
    const d = copyableDef(game, h.card);
    const all = (me.deck.battlefield || []).concat(living(game).filter(p => p !== me).flatMap(p => p.deck.battlefield || []))
      .filter(card => !card.phasedOut && (card.controllerId || me.playerId) === controllerId && !isType(definitionFor(game, card), 'Land') && card !== h.card);
    for (const card of all) { card.copyDef = { ...d, definitionId: card.definitionId }; delete card.copyUntilTurn; delete card.b181BPriorCopy; }
    notes.push(`${all.length} permanent${all.length === 1 ? ' becomes a copy' : 's become copies'} of ${d.name}.`);
    return;
  }
  if (k === 'b193C-twilight') {
    const { seen = [], picks = [], to = 'hand' } = bindings[effect.bind] || {};
    for (const id of picks) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'library' && h?.zone !== 'remainingLibrary') continue;
      const card = nameOf(game, h.card);
      moveCard(game, id, to, { controllerId, onEvent: emit });
      notes.push(`${card} ${to === 'battlefield' ? 'enters the battlefield' : 'goes to your hand'}.`);
    }
    const lib = me.deck.remainingLibrary || [];
    const rest = lib.filter(c => seen.includes(c.instanceId) && !picks.includes(c.instanceId));
    for (const c of rest) lib.splice(lib.indexOf(c), 1);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    lib.push(...rest);
    notes.push(`The other ${rest.length} revealed card${rest.length === 1 ? ' goes' : 's go'} to the bottom in a random order.`);
    return;
  }
}

/** flow.js, as attackers are declared: who was attacked this turn by an Assassin, and by whose (Ramses). */
export function recordAttacksB193C(game, attackers) {
  for (const a of attackers || []) {
    if (a.targetId) continue;   // a planeswalker was attacked, not the player
    const h = locateCardInGame(game, a.instanceId), d = h && definitionFor(game, h.card), p = playerOf(game, a.defenderId);
    if (!p || !d || !hasSub(d, 'Assassin')) continue;
    const old = p.assassinAttackB193C?.turn === game.turnNumber ? p.assassinAttackB193C.by : [];
    p.assassinAttackB193C = { turn: game.turnNumber, by: [...new Set([...old, a.playerId])] };
  }
}
