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
//  - Omarthis, Ghostfire Initiate: "manifest a number of cards from the top of your library equal to the number of counters on it" (last known counters)
import { definitionFor, locateCardInGame, resolveAmount } from './effects.js';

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
  // Omarthis: manifest as many cards as the counters it had.
  if ((m = s.match(/^manifest a number of cards from the top of your library equal to the number of counters on (it|this creature)\.?$/i)))
    return done([{ kind: 'b154C-manifest-n', amount: { kind: 'b101-source-counters', counter: '*', it: true } }]);
  return null;
}

const idsOf = v => [].concat(v ?? []).filter(x => typeof x === 'string');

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
  if (k === 'b154C-manifest-n') {
    const n = Math.max(0, Math.min(99, Math.floor(Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0)));
    if (!n) { notes.push('It had no counters: nothing is manifested.'); return true; }
    applyFx(Array.from({ length: n }, () => ({ kind: 'manifest', whose: 'you' })));
    return true;
  }
  return false;
}
