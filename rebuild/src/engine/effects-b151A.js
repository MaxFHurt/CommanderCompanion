// Phase 15 batch 41 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Court of Ardenvale: "Return target permanent card with mana value 3 or less from your graveyard to your hand. If you're the
//    monarch, return that permanent card to the battlefield instead."
//  - Determined Iteration: "Populate. The token created this way gains haste. Sacrifice it at the beginning of the next end step."
//  - Restless Cottage: "Create a Food token and exile up to one target card from a graveyard."
//  - Mind's Desire: "Shuffle your library. Then exile the top card of your library. Until end of turn, you may play that card without paying its mana cost."
//  - Preston, the Vanisher: "Create a token that's a copy of that creature, except it's a 0/1 white Illusion."
//  - Ignite the Future: "… If this spell was cast from a graveyard, you may play cards this way without paying their mana costs."
//  - Dire Fleet Daredevil: the cast permission carries exileInstead (effects.js post-step + ops.js exileOnLeave)
import { definitionFor, locateCardInGame, copyableDef } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB151A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Court of Ardenvale
  if ((m = s.match(/^(return target (?:permanent|creature|artifact|enchantment|land) card(?: with mana value \d+ or less)? from your graveyard to your hand)\. if you'?re the monarch, return that (?:permanent|creature|artifact|enchantment|land) card to the battlefield instead\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'return-from-graveyard' || e.to !== 'hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target' || r.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'b151A-return-monarch', bind: e.bind }], r.requirements);
  }
  // --- Determined Iteration
  if (/^populate\. the token created this way gains haste\. sacrifice it at the beginning of the next end step\.?$/i.test(s)) {
    const p = compileFn('Populate.', { sourceName });
    const q = compileFn('Sacrifice it at the beginning of the next end step.', { sourceName });
    if (!ok(p) || p.effects.length !== 1 || p.effects[0].kind !== 'copy-of' || p.requirements.length !== 1 || !ok(q) || q.effects.length !== 1 || q.effects[0].kind !== 'delay') return null;
    return done([p.effects[0], { kind: 'grant-keyword-recent', keyword: 'Haste', expires: null }, q.effects[0]], p.requirements);
  }
  // --- Restless Cottage: a token and a graveyard exile in one sentence
  if ((m = s.match(/^(create an? (?:Food|Treasure|Clue|Blood) token) and (exile up to one target card from a graveyard)\.?$/i))) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    const b = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.requirements.length || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'move-zone' || b.effects[0].to !== 'exile' || b.requirements.length !== 1 || b.requirements[0].kind !== 'graveyard-target') return null;
    // "up to one": the target may be left out (an empty graveyard), so the exile reads it only when one was chosen
    return done([a.effects[0], { kind: 'b151A-exile-if-chosen', inner: b.effects[0], bind: b.effects[0].bind }], b.requirements.map(q => ({ ...q, optional: true })));
  }
  // --- Mind's Desire
  if (/^shuffle your library\. then exile the top card of your library\. until end of turn, you may play that card without paying its mana cost\.?$/i.test(s)) {
    const a = compileFn('Exile the top card of your library. Until end of turn, you may play that card without paying its mana cost.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'impulse' || a.requirements.length) return null;
    return done([{ kind: 'shuffle' }, a.effects[0]]);
  }
  // --- Preston, the Vanisher: a token copy of the creature the trigger is about, with new colour, type and P/T
  if ((m = s.match(/^create a token that'?s a copy of (?:that creature|it), except it'?s an? (\d+)\/(\d+) ((?:white|blue|black|red|green) )?([A-Z][a-z]+)\.?$/i)) && CREATURE_TYPES.includes(m[4])) {
    return done([{ kind: 'b151A-copy-event', power: Number(m[1]), toughness: Number(m[2]), colors: m[3] ? [COLOR[m[3].trim().toLowerCase()]] : null, subtype: m[4] }]);
  }
  // --- Dire Fleet Daredevil: exile an opponent's instant or sorcery, cast it this turn with any mana; it is exiled instead of going to a graveyard
  if (/^exile target instant or sorcery card from an opponent'?s graveyard\. you may cast it this turn, and mana of any type can be spent to cast that spell\. if that spell would be put into a graveyard, exile it instead\.?$/i.test(s)) {
    const a = compileFn("Exile target instant or sorcery card from an opponent's graveyard.", { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'move-zone' || a.effects[0].to !== 'exile' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([a.effects[0], { kind: 'b114-permit', until: 'turn', castOnly: true, free: false, anyMana: true, one: true, exileInstead: true }], a.requirements);
  }
  // --- Rise and Shine: the target (or, overloaded, each noncreature artifact you control) becomes a creature (no duration), then gets the counters
  if ((m = s.match(/^(target|each) (noncreature artifact) you control becomes an? (\d+\/\d+ artifact creature)\. put (a|one|two|three|four|five|\d+) \+1\/\+1 counters? on each artifact that became a creature this way\.?$/i))) {
    const r = compileFn(`Target ${m[2]} you control becomes a ${m[3]}. Put ${m[4]} +1/+1 counters on it.`, { sourceName });
    const [an, ct] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 2 || an.kind !== 'animate' || an.expires || ct.kind !== 'counter' || ct.bind !== an.bind || r.requirements.length !== 1 || r.requirements[0].bind !== an.bind) return null;
    if (/^each$/i.test(m[1])) return done([{ kind: 'b151A-animate-each', an: { ...an, bind: '__b151A' }, ct: { ...ct, bind: '__b151A' } }]);
    return done(r.effects, r.requirements);
  }
  // --- Garna / Zurgo Stormrender: the creature that died or left was attacking (read as it left): one thing if it was, another if not
  if ((m = s.match(/^draw a card if it was attacking\. otherwise, (.+?)\.?$/i)) && !/\.|\bit\b|\bthat\b/i.test(m[1])) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    const d = compileFn('Draw a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || !['damage-each', 'life'].includes(r.effects[0].kind) || !ok(d)) return null;
    const T = { kind: 'condition', test: 'b151A-was-attacking', skip: 1 };
    return done([T, d.effects[0], { ...T, negate: true }, r.effects[0]]);
  }
  // --- Ignite the Future: free if this spell was cast from a graveyard
  if ((m = s.match(/^(exile the top (?:two|three|four|five|\w+) cards of your library\. until the end of your next turn, you may play those cards)\. if this spell was cast from a graveyard, you may play cards this way without paying their mana costs\.?$/i))) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'impulse' || e.free || a.requirements.length) return null;
    const T = { kind: 'condition', test: 'b49-cast-from-graveyard', skip: 1 };
    return done([T, { ...e, free: true }, { ...T, negate: true }, e]);
  }
  return null;
}

/** Conditions. Returns true/false, or undefined when the test is not ours. */
export function conditionHoldsB151A(game, controllerId, effect, bindings) {
  if (effect.test === 'b151A-was-attacking') return !!bindings.eventLast?.attacking;
  return undefined;
}

/** Effects. Returns true when handled. */
export function applyB151A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b151A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b151A-return-monarch') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The chosen card is no longer in the graveyard.'); return true; }
    const monarch = !!me?.statuses?.includes('Monarch');
    applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: monarch ? 'battlefield' : 'hand', tapped: false }]);
    return true;
  }
  if (k === 'b151A-animate-each') {
    // the set is fixed as the spell resolves: noncreature artifacts you control
    const set = (me?.deck?.battlefield || []).filter(c => { const t = String(definitionFor(game, c)?.typeLine || '').split('—')[0]; return /\bArtifact\b/.test(t) && !/\bCreature\b/.test(t); });
    for (const c of set) { bindings.__b151A = c.instanceId; applyFx([effect.an, effect.ct]); }
    notes.push(`${set.length} noncreature artifact${set.length === 1 ? '' : 's'} become${set.length === 1 ? 's' : ''} creatures with counters.`);
    return true;
  }
  if (k === 'b151A-exile-if-chosen') {
    if (!bindings[effect.bind]) { notes.push('No card was chosen to exile.'); return true; }
    applyFx([effect.inner]);
    return true;
  }
  if (k === 'b151A-copy-event') {
    const hit = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    const d = hit && copyableDef(game, hit.card);
    if (!d) { notes.push('There is nothing to copy.'); return true; }
    const [types] = String(d.typeLine || '').split('—');
    const typeLine = `Token ${types.replace(/^\s*Token\s+/i, '').trim()} — ${effect.subtype}`;
    applyFx([{ kind: 'create-token', amount: 1, name: d.name, typeLine, oracleText: d.oracleText || '', power: effect.power, toughness: effect.toughness, keywords: d.keywords || [], colors: effect.colors || d.colors || [] }]);
    notes.push(`A token copy of ${d.name} is created, except it's a ${effect.power}/${effect.toughness} ${effect.subtype}.`);
    return true;
  }
  return false;
}
