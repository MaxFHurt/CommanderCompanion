// Phase 15 batch 44 (agent C): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - From the Catacombs: "Put target creature card from a graveyard onto the battlefield under your control with a corpse counter on it. You take the
//    initiative. If that creature would leave the battlefield, exile it instead of putting it anywhere else." (counter name "corpse" has no rules meaning)
//  - Savor the Moment: "Take an extra turn after this one. Skip the untap step of that turn." (queue entry { id, skipUntap }, phase.js + flow.js)
//  - The Notary Hobbits: "if they're not a token, create two tokens that are copies of them, except the tokens aren't legendary"
//  - Black Panther, Wakandan King: "Move all +1/+1 counters from target land you control onto target creature. If one or more … are moved this way,
//    you gain that much life and draw a card."
//  - Scrounging Bandar: "you may move any number of +1/+1 counters from this creature onto another target creature" (a number is asked; 0 = decline)
//  - Dyadrine, Synthesis Amalgam: "you may remove a +1/+1 counter from each of two creatures you control. If you do, draw a card and create a 2/2 …"
//  - Shipbreaker Kraken: "Tap up to four target creatures. Those creatures don't untap during their controllers' untap steps for as long as you
//    control this creature."
//  - Headliner Scarlett: "Creatures target player controls can't block this turn."; upkeep: "exile the top card of your library face down. You may look at and play that card this turn."
//  - Azra Oddsmaker: "you may discard a card. If you do, choose a creature. Whenever that creature deals combat damage to a player this turn, you draw two cards."
//  - O-Kagachi, Vengeful Kami: "if that player attacked you during their last turn, exile target nonland permanent that player controls" (triggers.js records the
//    defenders of the turn's attack, phase.js stores them on the player when the turn ends)
//  - Bristlebud Farmer: "you may sacrifice a Food. If you do, mill three cards. You may put a permanent card from among them into your hand."
//  - Furious Rise: "if you control a creature with power 4 or greater, exile the top card of your library. You may play that card until you exile another card with this enchantment."
//  - Omarthis, Ghostfire Initiate: "manifest a number of cards from the top of your library equal to the number of counters on it" (last known counters)
import { definitionFor, locateCardInGame, resolveAmount, conditionHolds, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (w, sourceName) => /^(?:this creature|this permanent|SELFNAME)$/i.test(w) || (!!sourceName && String(w).toLowerCase() === String(sourceName).toLowerCase());
const NUMW = { two: 2, three: 3, four: 4 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB154C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;
  // From the Catacombs
  if (compileFn && (m = s.match(/^put target creature card from a graveyard onto the battlefield under your control with a corpse counter on it\.\s*(you take the initiative\.\s*if that creature would leave the battlefield, exile it instead of putting it anywhere else\.?)$/i))) {
    const a = compileFn('Return target creature card from a graveyard to the battlefield under your control with a finality counter on it.', { sourceName });
    const b = compileFn(m[1], { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[1].kind !== 'counter' || a.effects[1].counter !== 'finality' || a.requirements.length !== 1 || !ok(b) || b.effects.length !== 2 || b.requirements.length) return null;
    return done([a.effects[0], { ...a.effects[1], counter: 'corpse' }, ...b.effects], a.requirements);
  }
  // Savor the Moment
  if (/^take an extra turn after this one\.\s*skip the untap step of that turn\.?$/i.test(s))
    return done([{ kind: 'b154C-extra-turn-skip-untap' }]);
  // The Notary Hobbits
  if (compileFn && /^if they're not a token, create two tokens that are copies of them, except the tokens aren't legendary\.?$/i.test(s)) {
    const r = compileFn("If it's not a token, create two tokens that are copies of this creature, except the token isn't legendary.", { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'copy-of' || r.effects[1].amount !== 2 || !r.effects[1].nonlegendary || r.requirements.length) return null;
    return r;
  }
  // Black Panther: move every +1/+1 counter from a land to a creature; if any moved, gain that much life and draw a card.
  if (compileFn && /^move all \+1\/\+1 counters from target land you control onto target creature\.\s*if one or more \+1\/\+1 counters are moved this way, you gain that much life and draw a card\.?$/i.test(s)) {
    const t = compileFn('Put a +1/+1 counter on target land you control. Put a +1/+1 counter on target creature.', { sourceName });
    if (!ok(t) || t.requirements.length !== 2 || t.effects.length !== 2) return null;
    return done([{ kind: 'b154C-move-counters', counter: '+1/+1', fromBind: t.requirements[0].bind, toBind: t.requirements[1].bind, all: true, gain: true }], t.requirements);
  }
  // Scrounging Bandar: any number of +1/+1 counters from this creature onto another target creature.
  if (compileFn && (m = s.match(/^(?:you may )?move any number of \+1\/\+1 counters from (this creature|.+?) onto another target creature\.?$/i)) && isSelf(m[1], sourceName)) {
    const t = compileFn('Put a +1/+1 counter on another target creature.', { sourceName });
    if (!ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'target' || !t.requirements[0].notSource) return null;
    return done([{ kind: 'b154C-move-counters', counter: '+1/+1', fromBind: 'sourceId', toBind: t.requirements[0].bind, numBind: 'b154CN', all: false }],
      [{ kind: 'number', bind: 'b154CN', label: 'How many +1/+1 counters do you move onto the other creature? (0 = none)', min: 0, max: 99 }, t.requirements[0]]);
  }
  // Dyadrine: remove a +1/+1 counter from each of two creatures you control; if you do, draw and create a Robot.
  if (compileFn && (m = s.match(/^(?:you may )?remove a \+1\/\+1 counter from each of two creatures you control\.\s*if you do, (draw a card and create .+)$/i))) {
    const r = compileFn(m[1].replace(/\.?$/, '.'), { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'draw' || r.effects[1].kind !== 'create-token') return null;
    return done([
      { kind: 'condition', test: 'chosen', bind: 'mayDo154C', skip: 2 + r.effects.length },
      { kind: 'b154C-remove-from-two', counter: '+1/+1', bind: 'cards154C', requireDone: true },
      { kind: 'condition', test: 'done', skip: r.effects.length },
      ...r.effects,
    ], [
      { kind: 'yes-no', bind: 'mayDo154C', label: 'remove a +1/+1 counter from each of two creatures you control?' },
      { kind: 'card-selection', bind: 'cards154C', scope: 'you', filter: 'creature|counter:+1/+1', amount: 2, label: 'Choose two creatures you control with +1/+1 counters' },
    ]);
  }
  // Shipbreaker Kraken
  if (compileFn && (m = s.match(/^tap up to (two|three|four) target creatures\.\s*those creatures don't untap during their controllers' untap steps for as long as you control (this creature|.+?)\.?$/i)) && isSelf(m[2], sourceName)) {
    const t = compileFn(`Tap up to ${m[1]} target creatures.`, { sourceName });
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'tap-many') return null;
    return done([t.effects[0], { kind: 'b154C-lock-many', bind: t.effects[0].bind }], t.requirements);
  }
  // Headliner Scarlett: "exile the top card of your library face down. You may look at and play that card this turn." (the owner of a face-down exiled card may look at it)
  if (compileFn && /^exile the top card of your library face down\.\s*you may look at and play that card this turn\.?$/i.test(s)) {
    const r = compileFn('Exile the top card of your library face down. You may play that card this turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'impulse' || r.effects[0].until !== 'turn' || r.requirements.length) return null;
    return r;
  }
  // Headliner Scarlett: "Creatures target player controls can't block this turn." (only the creatures that player controls as it resolves)
  if (/^creatures target player controls can't block this turn\.?$/i.test(s))
    return done([{ kind: 'b154C-cant-block-player', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  // Azra Oddsmaker: "you may discard a card. If you do, choose a creature. Whenever that creature deals combat damage to a player this turn, you draw N cards."
  if (compileFn && (m = s.match(/^you may discard a card\.\s*if you do, choose a creature\.\s*whenever that creature deals combat damage to a player this turn, you draw (a|two|three) cards?\.?$/i))) {
    const n = { a: 1, two: 2, three: 3 }[m[1].toLowerCase()];
    const r = compileFn('You may discard a card. If you do, draw a card.', { sourceName });
    const fx = r?.effects || [];
    if (!ok(r) || fx.length !== 4 || fx[0].kind !== 'condition' || fx[1].kind !== 'discard' || fx[2].kind !== 'condition' || fx[3].kind !== 'draw' || r.requirements.length !== 2) return null;
    return done([fx[0], fx[1], fx[2], { kind: 'b154C-watch-damage', bind: 'creature154C', draw: n }],
      [...r.requirements, { kind: 'choose-permanent', bind: 'creature154C', scope: 'creature', label: 'creature to watch' }]);
  }
  // O-Kagachi: "if that player attacked you during their last turn, exile target nonland permanent that player controls" (an intervening if)
  if (compileFn && /^if that player attacked you during their last turn, exile target nonland permanent that player controls\.?$/i.test(s)) {
    const r = compileFn('Exile target nonland permanent that player controls.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1) return null;
    return done([{ kind: 'condition', test: 'b154C-attacked-me-last-turn', iv: true, skip: 1 }, r.effects[0]], r.requirements);
  }
  // Bristlebud Farmer: "you may sacrifice a Food. If you do, mill three cards. You may put a permanent card from among them into your hand."
  // The mill-and-pick question is only asked when the Food was agreed to and exists (it shows the top cards, so it must not be asked otherwise).
  if (compileFn && (m = s.match(/^you may sacrifice an? ([A-Z][a-z]+)\. if you do, mill (two|three|four|five) cards\. you may put (an? [a-z]+) card from among them into your hand\.?$/i))) {
    const a = compileFn(`You may sacrifice a ${m[1]}. If you do, mill ${m[2].toLowerCase()} cards.`, { sourceName });
    const b = compileFn(`Mill ${m[2].toLowerCase()} cards. You may put ${m[3].toLowerCase()} card from among them into your hand.`, { sourceName });
    const c = compileFn(`If you control a ${m[1]}, draw a card.`, { sourceName });
    const fx = a?.effects || [];
    if (!ok(a) || fx.length !== 4 || fx[0].kind !== 'condition' || fx[0].test !== 'chosen' || fx[1].kind !== 'sacrifice-many' || fx[2].kind !== 'condition' || fx[2].test !== 'done' || fx[3].kind !== 'mill'
      || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'dig' || b.requirements.length !== 1 || b.requirements[0].kind !== 'dig' || !ok(c) || c.effects[0]?.kind !== 'condition' || c.requirements.length) return null;
    const { skip: _s, ...ctl } = c.effects[0];
    return done([fx[0], fx[1], fx[2], b.effects[0]],
      [...a.requirements, { ...b.requirements[0], onlyIf: { test: 'b154C-all', parts: [{ test: 'chosen', bind: fx[0].bind }, ctl] } }]);
  }
  // Furious Rise: "if you control a creature with power 4 or greater, exile the top card of your library. You may play that card until you exile another card with this enchantment."
  if (compileFn && (m = s.match(/^(if you control a creature with power (\d+) or greater), exile the top card of your library\. you may play that card until you exile another card with (?:this enchantment|this permanent|SELFNAME)\.?$/i))) {
    const c = compileFn(`${m[1]}, draw a card.`, { sourceName });
    if (!ok(c) || c.requirements.length || c.effects.length !== 2 || c.effects[0].kind !== 'condition') return null;
    return done([{ ...c.effects[0], skip: 1 }, { kind: 'b154C-furious-exile' }]);
  }
  // Omarthis: manifest as many cards as the counters it had.
  if ((m = s.match(/^manifest a number of cards from the top of your library equal to the number of counters on (it|this creature)\.?$/i)))
    return done([{ kind: 'b154C-manifest-n', amount: { kind: 'b101-source-counters', counter: '*', it: true } }]);
  return null;
}

const idsOf = v => [].concat(v ?? []).filter(x => typeof x === 'string');

/** effects.js conditionHolds: undefined when `effect` is not one of these tests. */
export function conditionHoldsB154C(game, controllerId, effect, bindings) {
  if (effect.test === 'b154C-all') return (effect.parts || []).every(p => { const h = conditionHolds(game, controllerId, p, bindings); return p.negate ? !h : !!h; });
  if (effect.test === 'b154C-attacked-me-last-turn') {   // the player in the event attacked me (the ability's controller) during their previous turn
    const p = (game.players || []).find(q => q.playerId === bindings.eventPlayer);
    return !!p && (p.attackedLastTurnB154C || []).includes(controllerId);
  }
  return undefined;
}

/** triggers.js dueDelayedTriggers: null when `d` is not one of these; otherwise whether it is due now and whether it stays (Azra Oddsmaker: until the turn ends). */
export function dueB154C(game, d, event) {
  const w = d?.when?.b154C;
  if (!w) return null;
  if (Number(game.turnNumber || 0) > Number(w.untilTurn || 0)) return { due: false, keep: false };   // "this turn" is over
  const hit = event?.type === 'combat-damage-player' && !!w.cardId && event.sourceId === w.cardId && Number(event.amount || 0) > 0;
  return { due: hit, keep: true };
}

/** Apply. Returns true when it handled the effect. */
export function applyB154C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b154C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b154C-extra-turn-skip-untap') {
    game.extraTurnQueue = game.extraTurnQueue || [];
    game.extraTurnQueue.push({ id: controllerId, skipUntap: true });
    notes.push(`${me?.displayName || 'Player'} gets an extra turn and skips its untap step.`);
    return true;
  }
  if (k === 'b154C-move-counters') {
    const from = locateCardInGame(game, bindings[effect.fromBind] ?? effect.fromBind), to = locateCardInGame(game, bindings[effect.toBind]);
    bindings.__notDone = true;
    bindings.b154CMoved = 0;
    if (!from || from.zone !== 'battlefield' || !to || to.zone !== 'battlefield') { notes.push('A counter source or destination is no longer on the battlefield: nothing moves.'); return true; }
    if (from.card.instanceId === to.card.instanceId) { notes.push('The counters would stay where they are.'); return true; }
    const have = Math.max(0, Number(from.card.counters?.[effect.counter] || 0));
    const want = effect.all ? have : Math.max(0, Math.min(have, Math.floor(Number(bindings[effect.numBind]) || 0)));
    if (want <= 0) { notes.push('No counters are moved.'); return true; }
    const nm = c => definitionFor(game, c)?.name || 'It';
    bindings.__b154Cfrom = from.card.instanceId; bindings.__b154Cto = to.card.instanceId;
    applyFx([{ kind: 'remove-counter', bind: '__b154Cfrom', counter: effect.counter, amount: want }, { kind: 'counter', bind: '__b154Cto', counter: effect.counter, amount: want }]);
    bindings.b154CMoved = want; bindings.__notDone = false;
    notes.push(`${want} ${effect.counter} counter${want === 1 ? '' : 's'} move from ${nm(from.card)} onto ${nm(to.card)}.`);
    if (effect.gain) applyFx([{ kind: 'life', scope: 'you', amount: want, deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b154C-remove-from-two') {
    const ids = [...new Set(idsOf(bindings[effect.bind]))];
    bindings.__notDone = true;
    const hits = ids.map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'battlefield' && Number(h.card.counters?.[effect.counter] || 0) > 0);
    if (ids.length !== 2 || hits.length !== 2) { notes.push('There are not two creatures with a +1/+1 counter: nothing is removed.'); return true; }
    for (const h of hits) { bindings.__b154Cr = h.card.instanceId; applyFx([{ kind: 'remove-counter', bind: '__b154Cr', counter: effect.counter, amount: 1 }]); }
    bindings.__notDone = false;
    notes.push(`A ${effect.counter} counter is removed from each of ${hits.map(h => definitionFor(game, h.card)?.name || 'a creature').join(' and ')}.`);
    return true;
  }
  if (k === 'b154C-lock-many') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('The source has left the battlefield, so nothing is locked.'); return true; }
    let n = 0;
    for (const id of idsOf(bindings[effect.bind])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'no-untap-while', sourceId: src.card.instanceId, mode: 'control', controllerId: src.card.controllerId || controllerId }];
      n++;
    }
    notes.push(n ? `${n} creature${n === 1 ? '' : 's'} won't untap for as long as ${definitionFor(game, src.card)?.name || 'the source'} is controlled by you.` : 'No creature is locked.');
    return true;
  }
  if (k === 'b154C-cant-block-player') {
    const q = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!q) { notes.push('There is no player: nothing changes.'); return true; }
    let n = 0;
    for (const c of q.deck?.battlefield || []) {
      if (!/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }]; n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} ${q.displayName || 'that player'} controls can't block this turn.`);
    return true;
  }
  if (k === 'b154C-watch-damage') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('No creature is chosen.'); return true; }
    const src = locateCardInGame(game, bindings.sourceId)?.card || null;
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'combat-damage-player', afterTurn: Number(game.turnNumber || 0) - 1, b154C: { cardId: id, untilTurn: Number(game.turnNumber || 0) } }, effects: [{ kind: 'draw', scope: 'you', amount: effect.draw || 1 }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: (src && definitionFor(game, src)?.name) || 'Delayed effect' }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} is watched this turn: each time it deals combat damage to a player, you draw ${effect.draw || 1} card${(effect.draw || 1) === 1 ? '' : 's'}.`);
    return true;
  }
  if (k === 'b154C-furious-exile') {
    // The card exiled before loses its permission (it was "until you exile another card with this enchantment"); the new one may be played for as long as it stays exiled.
    const srcId = bindings.sourceId || null;
    for (const p of game.players || []) for (const c of p.deck?.exile || []) if (c.b154CFuriousBy === srcId && c.playPermission) { delete c.playPermission; delete c.b154CFuriousBy; }
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty: nothing is exiled.'); return true; }
    const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
    moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false };
    moved.card.b154CFuriousBy = srcId;
    bindings.lastMoved = [top.instanceId];
    notes.push(`${me.displayName} exiles ${definitionFor(game, moved.card)?.name || 'a card'} and may play it until another card is exiled with this enchantment.`);
    return true;
  }
  if (k === 'b154C-manifest-n') {
    const n = Math.max(0, Math.min(99, Math.floor(Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0)));
    if (!n) { notes.push('It had no counters: nothing is manifested.'); return true; }
    applyFx(Array.from({ length: n }, () => ({ kind: 'manifest', whose: 'you' })));
    return true;
  }
  return false;
}
