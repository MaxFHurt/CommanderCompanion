// Card rules batch 77 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves are custom requirement kinds (b187C-…).
//  Dreadlight Monstrosity, Angus Mackenzie, Skarrgan Firebird, Gerrard Capashen (activation restrictions), Sarkhan the Mad,
//  Throw from the Saddle, Gather the Pack, Soulblast, Ashaya's Enduring Bond, Inkfathom Witch, Tandem Takedown,
//  The Ever-Changing 'Dane, Dread Slaver, Burning Sands, Magus of the Balance, Restore Balance, Enslaved Horror,
//  Test of Talents, Tezzeret the Schemer, Soul Tithe, Social Snub.
import { definitionFor, locateCardInGame, moveCard, cardMatchesFilter, conditionHolds } from './effects.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('—')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const inOrder = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const esc = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DANE_LINE = '{1}, Sacrifice another creature: This creature becomes a copy of the sacrificed creature, except it has this ability.';
const TEZZERET_EMBLEM = 'At the beginning of combat on your turn, target artifact you control becomes an artifact creature with base power and toughness 5/5.';

/** Whole-text reader: returns a compiled result or null. */
export function wholeB187C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), self = esc(norm(sourceName).toLowerCase());
  const c = t => compileFn(t, { sourceName });
  let m;

  if (l === 'each dragon creature you control deals damage equal to its power to target player or planeswalker') {
    const a = c('Sarkhan deals 1 damage to target player or planeswalker.');
    if (!ok(a) || a.effects.length !== 1 || a.requirements.length !== 1) return null;
    return done([{ kind: 'b187C-dragons', bind: a.effects[0].bind }], a.requirements);
  }
  if (l === "target creature you control gets +1/+1 until end of turn. put a +1/+1 counter on it instead if it's a mount. then it deals damage equal to its power to target creature you don't control") {
    const a = c("Target creature you control deals damage equal to its power to target creature you don't control.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage-from-selected-creature') return null;
    return done([{ kind: 'b187C-saddle', bind: a.effects[0].sourceBind }, a.effects[0]], a.requirements);
  }
  if (l === 'up to two target creatures you control each get +1/+0 until end of turn. they each deal damage equal to their power to another target creature, planeswalker, or battle') {
    // The damaged target is asked first, so the two creatures can leave it out ("another").
    return done([{ kind: 'b187C-takedown', bind: 'multi0', targetBind: 'target0' }], [
      { kind: 'target', bind: 'target0', scope: 'target creature, planeswalker, or battle', label: 'the creature, planeswalker or battle that is dealt damage' },
      { kind: 'multi-target', bind: 'multi0', scope: 'target creature you control', min: 0, max: 2, excludeBind: 'target0', label: 'up to two creatures you control (they deal the damage)' }]);
  }
  if (l === 'reveal the top five cards of your library. you may put a creature card from among them into your hand. put the rest into your graveyard. spell mastery — if there are two or more instant and/or sorcery cards in your graveyard, put up to two creature cards from among the revealed cards into your hand instead of one')
    return done([{ kind: 'b187C-pack', bind: 'pack187C' }], [{ kind: 'b187C-pack', bind: 'pack187C' }]);
  if (new RegExp(`^${self} deals damage to any target equal to the total power of the sacrificed creatures$`).test(l)) {
    const a = c(`${sourceName} deals 1 damage to any target.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage') return null;
    return done([{ ...a.effects[0], amount: { kind: 'binding', bind: 'sacrificedTotalPowerB187C' } }], a.requirements);
  }
  if (new RegExp(`^discover x, where x is the amount of mana spent to cast this spell(?:\\. ${self} can be your commander)?$`).test(l))
    return done([{ kind: 'b123B-discover', amount: { kind: 'binding', bind: 'manaSpentB187C' } }]);
  if (l === 'each unblocked creature has base power and toughness 4/1 until end of turn')
    return done([{ kind: 'b187C-unblocked', power: '4', toughness: '1' }]);
  if (new RegExp(`^(?:this creature|${self}) becomes a copy of the sacrificed creature, except it has this ability$`).test(l))
    return done([{ kind: 'b187C-become-sacrificed' }]);
  if (l === 'return it to the battlefield under your control. that creature is a black zombie in addition to its other colors and types') {
    const a = c('Return it to the battlefield under your control.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-ids') return null;
    return done([a.effects[0], { kind: 'b187C-zombie' }], a.requirements);
  }
  if (l === "that creature's controller sacrifices a land of their choice") {
    const a = c('That player sacrifices a land of their choice.');   // Burning Sands, Earthlink: "a creature dies", the event's player is its controller
    return ok(a) && a.effects.length === 1 && a.effects[0].playerBind === 'eventPlayer' ? done(a.effects, a.requirements) : null;
  }
  if ((m = l.match(/^each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest\. players (sacrifice creatures and discard cards|discard cards and sacrifice creatures) the same way$/)))
    return done([{ kind: 'b187C-balance', bind: 'balance187C' }], [{ kind: 'b187C-balance', bind: 'balance187C' }]);
  if (l === 'each other player may return a creature card from their graveyard to the battlefield')
    return done([{ kind: 'b187C-each-return', bind: 'eachReturn187C' }], [{ kind: 'b187C-each-return', bind: 'eachReturn187C' }]);
  if (l === "counter target instant or sorcery spell. search its controller's graveyard, hand, and library for any number of cards with the same name as that spell and exile them. that player shuffles, then draws a card for each card exiled from their hand this way") {
    const a = c('Counter target instant or sorcery spell.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell' || a.requirements.length !== 1) return null;
    return done([a.effects[0], { kind: 'b187C-same-name', bind: 'same187C' }], [...a.requirements, { kind: 'b187C-same-name', bind: 'same187C', stackBind: a.effects[0].bind }]);
  }
  if (l === `you get an emblem with "${TEZZERET_EMBLEM.toLowerCase()}"` || l === `you get an emblem with "${TEZZERET_EMBLEM.toLowerCase().replace(/\.$/, '')}"`)
    return done([{ kind: 'emblem', text: TEZZERET_EMBLEM }]);
  if (l === 'that player sacrifices it unless they pay {x}, where x is its mana value')   // Soul Tithe: "it" is the enchanted permanent
    return done([{ kind: 'unless-pays', cost: '{0}', xFromPower: false, payerBind: 'eventPlayer', skip: 1, b187ChostMv: true }, { kind: 'b187C-sacrifice-host' }]);
  return null;
}

// ---------------------------------------------------------------------------------------------
// ops.js hooks
/** Soul Tithe: {X} is the mana value of the enchanted permanent. */
export function hostCostB187C(game, sourceId) {
  const src = sourceId && locateCardInGame(game, sourceId), host = src?.card?.attachedTo && onField(game, src.card.attachedTo);
  const d = host ? definitionFor(game, host.card) : null;
  return `{${Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0))}}`;
}

/** Social Snub: "When you cast this spell while you control a creature, you may copy this spell." */
export const SNUB_LINE_B187C = /^When you cast this spell while you control a creature, you may copy this spell\.$/i;
export function castCopyB187C(game, player, text) {
  if (!String(text || '').split('\n').some(x => SNUB_LINE_B187C.test(x.trim()))) return null;
  if (!(player?.deck?.battlefield || []).some(c => isType(definitionFor(game, c), 'Creature'))) return null;   // checked as it is cast
  return { special: 'storm', stormCount: 1, copyIfB159B: 'b187C-may', label: 'Copy', text: 'You may copy this spell.' };
}

// ---------------------------------------------------------------------------------------------
// activation-b64r.js hook: "Activate only …" parts.
export function activationPartB187C(s, name = '') {
  if (/^if you own a card in exile$/i.test(s)) return (g, pl) => (pl.deck?.exile || []).length ? null : 'Only if you own a card in exile.';
  if (/^before the combat damage step$/i.test(s)) return g => ['untap', 'upkeep', 'draw', 'precombat-main', 'begin-combat', 'declare-attackers', 'declare-blockers'].includes(g.phase) ? null : 'Only before the combat damage step.';
  if (/^if an opponent was dealt damage this turn$/i.test(s)) return (g, pl) => conditionHolds(g, pl.playerId, { kind: 'condition', test: 'b172B-opp-damaged' }, {}) ? null : 'Only if an opponent was dealt damage this turn.';
  const full = String(name || '').split(' // ')[0];
  if (full && new RegExp(`^if (?:this creature|${esc(full)}|${esc(full.split(',')[0])}) is attacking$`, 'i').test(s))
    return (g, pl, c) => (g.combatState?.attackers || []).some(a => a.instanceId === c?.instanceId) ? null : 'Only while it is attacking.';
  return null;
}

// ---------------------------------------------------------------------------------------------
/** effects.js: applies a b187C effect. */
export function applyB187C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const emitFx = e => emit(e);

  if (k === 'b187C-dragons') {
    const target = bindings[effect.bind];
    const dragons = (me?.deck?.battlefield || []).filter(card => cardMatchesFilter(game, card, 'creature|subtype:dragon')).map(card => card.instanceId);
    if (!dragons.length) notes.push('You control no Dragons.');
    for (const id of dragons) {
      if (!onField(game, id) || !(playerOf(game, target) || onField(game, target))) continue;
      run([{ kind: 'damage-from-selected-creature', sourceBind: '__b187Cd', targetBind: '__b187Ct' }], { __b187Cd: id, __b187Ct: target });
    }
    return true;
  }
  if (k === 'b187C-saddle') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit) return true;
    const mount = /\bMount\b/.test(definitionFor(game, hit.card)?.typeLine || '') || (definitionFor(game, hit.card)?.keywords || []).includes('Changeling');
    run([mount ? { kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: 1 } : { kind: 'pump', bind: effect.bind, power: 1, toughness: 1, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b187C-takedown') {
    const ids = [].concat(bindings[effect.bind] || []).filter(id => { const h = onField(game, id); return h && isType(definitionFor(game, h.card), 'Creature'); });
    for (const id of ids) run([{ kind: 'pump', bind: '__b187Cd', power: 1, toughness: 0, expires: 'cleanup' }], { __b187Cd: id });
    for (const id of ids) {
      const t = bindings[effect.targetBind];
      if (!onField(game, id) || !onField(game, t)) continue;
      run([{ kind: 'damage-from-selected-creature', sourceBind: '__b187Cd', targetBind: '__b187Ct' }], { __b187Cd: id, __b187Ct: t });
    }
    return true;
  }
  if (k === 'b187C-pack') {
    const got = bindings[effect.bind] || { seen: [], take: [] };
    for (const id of got.seen) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'remainingLibrary') continue;
      const take = got.take.includes(id);
      const n = nameOf(game, h.card);
      moveCard(game, id, take ? 'hand' : 'graveyard', { onEvent: emitFx });
      notes.push(take ? `${me.displayName} puts ${n} into their hand.` : `${n} goes to the graveyard.`);
    }
    return true;
  }
  if (k === 'b187C-unblocked') {
    const cs = game.combatState;
    if (!cs || !['declare-blockers', 'combat-damage', 'end-combat'].includes(game.phase) || game.flow?.blocks) { notes.push('There are no unblocked creatures.'); return true; }
    const blocked = new Set(Object.values(cs.blocks || {}).flatMap(b => (b?.assignments || []).map(x => x.attackerId)));
    const ids = (cs.attackers || []).filter(a => !a.blocked && !blocked.has(a.instanceId) && onField(game, a.instanceId)).map(a => a.instanceId);
    if (!ids.length) notes.push('There are no unblocked creatures.');
    for (const id of ids) run([{ kind: 'animate', bind: '__b187Cu', power: effect.power, toughness: effect.toughness, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }], { __b187Cu: id });
    return true;
  }
  if (k === 'b187C-become-sacrificed') {
    const d = bindings.sacrificedDefB181B, src = onField(game, bindings.sourceId);
    if (!d || !src) { notes.push('Nothing is copied.'); return true; }
    const card = src.card, before = nameOf(game, card);
    const text = String(d.oracleText || '');
    card.copyDef = { ...d, definitionId: card.definitionId, keywords: [...(d.keywords || [])], oracleText: text.split('\n').includes(DANE_LINE) ? text : [text, DANE_LINE].filter(Boolean).join('\n') };
    delete card.copyUntilTurn;
    notes.push(`${before} becomes a copy of ${d.name}.`);
    return true;
  }
  if (k === 'b187C-zombie') {
    for (const id of [bindings.__returned].filter(Boolean)) {
      if (!onField(game, id)) continue;
      run([{ kind: 'animate', bind: '__b187Cz', power: null, toughness: null, addTypes: [], subtypes: ['Zombie'], keywords: [], colors: null, addColors: ['B'], expires: null, typeOnly: true, subtypeOnly: true }], { __b187Cz: id });
    }
    return true;
  }
  if (k === 'b187C-balance') {
    const got = bindings[effect.bind] || { sacrifice: [], discard: [] };
    for (const id of got.sacrifice) {
      const h = onField(game, id);
      if (!h) continue;
      const n = nameOf(game, h.card), owner = h.card.controllerId || h.player.playerId;
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
      notes.push(`${playerOf(game, owner)?.displayName || 'A player'} sacrifices ${n}.`);
    }
    for (const id of got.discard) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'hand') continue;
      const n = nameOf(game, h.card), pid = h.player.playerId, definitionId = h.card.definitionId;
      moveCard(game, id, 'graveyard', { onEvent: emitFx });
      emitFx({ type: 'discard', playerId: pid, sourceId: id, definitionId });
      notes.push(`${h.player.displayName} discards ${n}.`);
    }
    return true;
  }
  if (k === 'b187C-each-return') {
    const picks = bindings[effect.bind] || {};
    for (const q of inOrder(game, controllerId)) {
      const id = q.playerId !== controllerId && picks[q.playerId];
      if (!id) continue;
      const card = (q.deck?.graveyard || []).find(x => x.instanceId === id);
      if (!card) continue;
      const n = nameOf(game, card);
      moveCard(game, id, 'battlefield', { controllerId: q.playerId, onEvent: emitFx });
      notes.push(`${q.displayName} returns ${n} to the battlefield.`);
    }
    return true;
  }
  if (k === 'b187C-same-name') {
    const got = bindings[effect.bind];
    const their = got && playerOf(game, got.playerId);
    if (!their) { notes.push('Nothing is searched.'); return true; }
    let fromHand = 0, n = 0;
    for (const id of got.ids) {
      const h = locateCardInGame(game, id);
      if (!h || h.player?.playerId !== their.playerId || !['graveyard', 'hand', 'remainingLibrary'].includes(h.zone)) continue;
      if (h.zone === 'hand') fromHand++;
      moveCard(game, id, 'exile', { onEvent: emitFx });
      n++;
    }
    notes.push(`${n} card${n === 1 ? '' : 's'} named ${got.name} ${n === 1 ? 'is' : 'are'} exiled.`);
    shuffleLibrary(their.deck);
    notes.push(`${their.displayName} shuffles.`);
    if (fromHand) run([{ kind: 'draw', scope: 'you', bind: '__b187Cp', amount: fromHand }], { __b187Cp: their.playerId });
    return true;
  }
  if (k === 'b187C-sacrifice-host') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), host = src?.card?.attachedTo && onField(game, src.card.attachedTo);
    if (!host) { notes.push('Nothing is sacrificed.'); return true; }
    if ((host.card.controllerId || host.player.playerId) !== bindings.eventPlayer) { notes.push('That player no longer controls it.'); return true; }
    const n = nameOf(game, host.card);
    moveCard(game, host.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
    notes.push(`${n} is sacrificed.`);
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (hooked from effects-catalog.js gatherRequirement). */
export function gatherB187C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!String(req.kind).startsWith('b187C-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const many = (k, player, options, min, max, prompt) => [].concat(ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${name} — ${player.displayName}`, prompt, options, min, max })) || []).filter(id => options.some(o => o.id === id));

  if (req.kind === 'b187C-pack') {
    const top = (me.deck?.remainingLibrary || []).slice(0, 5);
    const spells = (me.deck?.graveyard || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(head(definitionFor(game, c)))).length;
    const max = spells >= 2 ? 2 : 1;
    const options = top.filter(c => isType(definitionFor(game, c), 'Creature')).map(c => util.cardOption(game, c, me, 'Revealed'));
    const shown = top.map(c => nameOf(game, c)).join(', ') || 'nothing';
    const take = options.length ? many(key, me, options, 0, Math.min(max, options.length), `Revealed: ${shown}. Put ${max === 2 ? 'up to two creature cards' : 'a creature card'} into your hand (the rest go to your graveyard).`) : [];
    bindings[req.bind] = { seen: top.map(c => c.instanceId), take: take.slice(0, max) };
    return true;
  }
  if (req.kind === 'b187C-balance') {
    const players = inOrder(game, me?.playerId), sacrifice = [], discard = [];
    const mine = (p, t) => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === p.playerId && isType(definitionFor(game, c), t));
    const choose = (step, rowsOf, prompt, into) => {
      const rows = players.map(p => ({ p, cards: rowsOf(p) }));
      const least = Math.min(...rows.map(r => r.cards.length));
      for (const { p, cards } of rows) {
        const n = cards.length - least;
        if (n <= 0) continue;
        const options = cards.map(c => util.cardOption(game, c, p, step === 'discard' ? 'In your hand' : 'You control it'));
        const ids = n === cards.length ? options.map(o => o.id) : many(`${key}:${step}:${p.playerId}`, p, options, n, n, `${prompt} ${n}.`);
        into.push(...ids);
      }
    };
    choose('lands', p => mine(p, 'Land'), 'Sacrifice this many lands:', sacrifice);
    // Creatures are counted after the lands have gone (a land creature already chosen is not counted again).
    const gone = new Set(sacrifice);
    choose('creatures', p => mine(p, 'Creature').filter(c => !gone.has(c.instanceId)), 'Sacrifice this many creatures:', sacrifice);
    choose('discard', p => (p.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId), 'Discard this many cards:', discard);
    bindings[req.bind] = { sacrifice, discard };
    return true;
  }
  if (req.kind === 'b187C-each-return') {
    const picks = {};
    for (const q of inOrder(game, me?.playerId)) {
      if (q.playerId === me?.playerId) continue;
      const rows = (q.deck?.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
      if (!rows.length) continue;
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`,
        prompt: `${q.displayName}: you may return a creature card from your graveyard to the battlefield.`, options: rows.map(c => util.cardOption(game, c, q, 'In your graveyard')), allowNone: true, noneLabel: 'None' }));
      if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.kind === 'b187C-same-name') {
    const spell = (game.stack || []).find(x => x.id === bindings[req.stackBind]);
    const their = spell && playerOf(game, spell.controllerId);
    const def = spell?.card ? definitionFor(game, spell.card) : null;
    if (!their || !def?.name) { bindings[req.bind] = null; return true; }
    const rows = [];
    for (const [zone, sub] of [['graveyard', 'In their graveyard'], ['hand', 'In their hand'], ['remainingLibrary', 'In their library']])
      for (const c of their.deck?.[zone] || []) if (definitionFor(game, c)?.name === def.name) rows.push(util.cardOption(game, c, their, sub));
    // The countered spell itself is in the graveyard by the time of the search.
    if (!spell.isCopy && !spell.card.token && spell.kind === 'spell') rows.push({ ...util.cardOption(game, spell.card, their, 'The countered spell (their graveyard)'), id: spell.card.instanceId });
    const ids = rows.length ? many(key, me, rows, 0, rows.length, `Exile any number of cards named ${def.name}.`) : [];
    bindings[req.bind] = { playerId: their.playerId, name: def.name, ids };
    return true;
  }
  return false;
}
