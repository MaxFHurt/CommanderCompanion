// Phase 14 batch 27 (agent C): popular by-hand cards (keyword mechanics and never-firing triggers). All code here; effects.js has only hook lines.
//  - "Return all nonland permanents with mana value X or less to their owners' hands." (Displacement Wave): zone-each with the X limit
//  - "Draw a card. Then discard a card unless five or more mana was spent to cast that spell." (Muse Seeker, Opus): a negated condition on the discard
//  - "Sacrifice any number of creatures. SELF deals that much damage to any target." (Last-Ditch Effort): b133B's sacrifice-any, then the damage reads how many
//  - "{6}, Roll a d8: Monstrosity X, where X is the result." (Clay Golem): the roll is moved from the cost into the effect (rules.js)
//  - "Whenever one or more creatures you control attack, they gain indestructible until end of turn." (Angelic Guardian): triggers.js rewrites "they"
//  - "You may pay {3}{B}. When you do, return target creature card from your graveyard to the battlefield. It's a Phyrexian in addition to its other types." (Terror of Towashi)
//  - "Exchange control of target land you control and target land an opponent controls." (Vedalken Plotter): b134B exchange
//  - "If it didn't die, scry 1 and put a +1/+1 counter on Taeko." (Taeko: leaves the battlefield, not to the graveyard)
//  - "Put a +1/+1 counter on target creature you control if its power is 4 or greater. Then that creature gets +1/+1 until end of turn and fights target creature you don't control." (Ent's Fury)
//  - "Put a +1/+1 counter on it and a +1/+1 counter on up to one other target attacking creature. That creature can't be blocked this turn." (Trygon Prime)
//  - "Until end of turn, you gain control of target creature and it gains haste." (Grab the Reins, first mode)
import { locateCardInGame, definitionFor, parseCondition } from './effects.js';
import { effectivePower } from './combat.js';
import { normalizeSelfB113 } from './effects-b113.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const TYPE_FILTER = { 'nonland permanents': 'permanent|non:land', creatures: 'creature', artifacts: 'artifact', enchantments: 'enchantment', permanents: 'permanent', lands: 'land' };

export const QUICK_B137C = /^(?:return all (?:nonland permanents|creatures|artifacts|enchantments|permanents|lands) with mana value (?:x|\d+) or less to their owners'? hands?$|(?:then )?discard (?:a|one) card unless (?:at least )?\w+(?: or more)? mana was spent to cast (?:that spell|it)$|monstrosity x, where x is the result$|until end of turn, you may cast spells from your hand without paying their mana costs$|exchange control of target [a-z]+ you control and target [a-z]+ an opponent controls$|if it didn'?t die, |until end of turn, you gain control of target creature(?: an opponent controls)? and it gains haste$)/i;

export function compileB137C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Displacement Wave: the mass bounce with a mana value limit (X from the cast, or a fixed number)
  if ((m = t.match(/^return all (nonland permanents|creatures|artifacts|enchantments|permanents|lands) with mana value (x|\d+) or less to their owners'? hands?$/i))) {
    const x = /^x$/i.test(m[2]);
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: TYPE_FILTER[m[1].toLowerCase()], to: 'hand', destroy: false, mvMode: 'le', amount: x ? 'X' : Number(m[2]) }], requirements: [] };
  }
  // Muse Seeker (Opus): the discard happens unless enough mana was spent on the spell that was cast
  if (compileFn && (m = t.match(/^(?:then )?discard (?:a|one) card unless ((?:at least )?\w+(?: or more)? mana was spent to cast (?:that spell|it))$/i))) {
    const rest = parseCondition(m[1]);
    const r = compileFn('Discard a card.', { sourceName });
    if (!rest || rest.test !== 'b113-mana-spent' || rest.which !== 'event' || !ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'discard') return null;   // only "that spell" (the spell that was cast), never the source itself
    return { effects: [{ ...rest, kind: 'condition', negate: true, noIv: true, skip: 1 }, r.effects[0]], requirements: r.requirements };
  }
  // Clay Golem (the roll was moved from the cost into the effect)
  if (/^monstrosity x, where x is the result$/i.test(t))
    return { effects: [{ kind: 'set-x', amount: { kind: 'binding', bind: 'dieResult' } }, { kind: 'monstrosity', amount: 'X' }], requirements: [] };
  // Chandra, Flame's Catalyst: casting.js offers a free cast of every spell in hand until end of turn
  if (/^until end of turn, you may cast spells from your hand without paying their mana costs$/i.test(t))
    return { effects: [{ kind: 'b137C-free-hand-cast' }], requirements: [] };
  // Vedalken Plotter
  if ((m = t.match(/^exchange control of target (land|artifact|creature|enchantment|permanent) you control and target (land|artifact|creature|enchantment|permanent) an opponent controls$/i)) && m[1].toLowerCase() === m[2].toLowerCase()) {
    const w = m[1].toLowerCase();
    return { effects: [{ kind: 'b134B-exchange-control', a: 'target0', b: 'target1' }], requirements: [
      { kind: 'target', bind: 'target0', scope: `target ${w} you control`, label: `target ${w} you control` },
      { kind: 'target', bind: 'target1', scope: `target ${w} an opponent controls`, label: `target ${w} an opponent controls` }] };
  }
  // Taeko: "if it didn't die" (it left the battlefield for somewhere other than a graveyard)
  if (compileFn && (m = t.match(/^if it didn'?t die, (.+)$/i))) {
    const r = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', { sourceName });
    if (!ok(r) || (r.requirements || []).some(q => q.kind !== 'scry')) return null;
    return { effects: [{ kind: 'condition', test: 'b137C-not-died', noIv: true, skip: r.effects.length }, ...r.effects], requirements: r.requirements };
  }
  // Grab the Reins (first mode)
  if (compileFn && (m = t.match(/^until end of turn, you gain control of (target creature(?: an opponent controls)?) and it gains haste$/i))) {
    const r = compileFn(`Gain control of ${m[1]} until end of turn. It gains haste until end of turn.`, { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'gain-control' && r.requirements.length === 1 ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB137C(text, compileFn, opts = {}) {
  const s = normalizeSelfB113(String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/^[A-Z][A-Za-z' -]+ — (?=[A-Z])/, '')).replace(/\bthis permanent\b/gi, 'this creature');
  let m;
  const res = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false });
  // Terror of Towashi: pay, then the returned card is also a Phyrexian (only if the payment was made: skip covers both effects)
  if (compileFn && (m = s.match(/^(you may pay (?:\{[^}]+\})+\. (?:when you do|if you do), return target creature card from your graveyard to the battlefield\.) it'?s a ([A-Z][a-z]+) in addition to its other types\.?$/i))) {
    const r = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), opts);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'may-pay' || r.effects[1].kind !== 'return-from-graveyard' || r.effects[1].to !== 'battlefield') return null;
    return res([{ ...r.effects[0], skip: 2 }, r.effects[1], { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: [m[2]], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }], r.requirements);
  }
  // Ent's Fury: the counter depends on the TARGET's power (not the source's)
  if (compileFn && /^put a \+1\/\+1 counter on target creature you control if its power is 4 or greater\. then that creature gets \+1\/\+1 until end of turn and fights target creature you don'?t control\.?$/i.test(s)) {
    const r = compileFn("Target creature you control gets +1/+1 until end of turn. It fights target creature you don't control.", opts);
    const tg = (r?.requirements || []).filter(q => q.kind === 'target');
    if (!ok(r) || tg.length !== 2 || r.effects.length !== 2 || r.effects[0].kind !== 'pump' || r.effects[1].kind !== 'fight') return null;
    return res([{ kind: 'condition', test: 'b137C-bind-power', bind: tg[0].bind, min: 4, noIv: true, skip: 1 }, { kind: 'counter', bind: tg[0].bind, counter: '+1/+1', amount: 1 }, ...r.effects], r.requirements);
  }
  // Trygon Prime: itself, and up to one other attacking creature (which then can't be blocked)
  if (compileFn && /^put a \+1\/\+1 counter on (?:it|this creature) and a \+1\/\+1 counter on up to one other target attacking creature\. that creature can'?t be blocked this turn\.?$/i.test(s)) {
    const a = compileFn('Put a +1/+1 counter on this creature.', opts), b = compileFn('Put a +1/+1 counter on up to one other target attacking creature.', opts);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || b.requirements.length !== 1 || b.effects[0].kind !== 'counter' || a.effects[0].bind !== 'sourceId') return null;
    const bind = b.requirements[0].bind;
    return res([a.effects[0], b.effects[0], { kind: 'combat-restriction', bind, restriction: 'cant-be-blocked', expires: 'cleanup', optionalTarget: true }], b.requirements);
  }
  // Last-Ditch Effort: sacrifice any number of creatures (b133B reads that, with "you control"), then that much damage
  if (compileFn && (m = s.match(/^sacrifice any number of (creatures|artifacts|enchantments|lands|permanents)\. (.+?) deals that much damage to any target\.?$/i)) && (m[2] === 'this permanent' || m[2] === 'this creature' || m[2] === 'this spell' || m[2] === opts.sourceName)) {
    const a = compileFn(`Sacrifice any number of ${m[1]} you control.`, opts), b = compileFn(`${opts.sourceName || 'This spell'} deals 1 damage to any target.`, opts);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'b133B-sacrifice-any' || b.effects.length !== 1 || b.effects[0].kind !== 'damage' || b.requirements.length !== 1) return null;
    return res([a.effects[0], { ...b.effects[0], amount: { kind: 'binding', bind: 'thatMany' } }], [...a.requirements, ...b.requirements]);
  }
  return null;
}

/** "Whenever one or more creatures you control attack, they gain …": "they" are the attacking creatures you control (Angelic Guardian). */
export function rewriteTriggerEffectB137C(trigger, effect) {
  if (/^(?:When|Whenever) one or more creatures you control attack\b/i.test(String(trigger || '')) && /^they (?:gain|get|have) /i.test(effect))
    return effect.replace(/^they (gain|get|have) /i, 'Attacking creatures you control $1 ');
  return effect;
}

/** Applies a b137C-* effect. Returns true if handled. */
export function applyB137C(game, controllerId, effect, bindings, notes) {
  if (effect.kind === 'b137C-free-hand-cast') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'free-cast-hand', expires: 'cleanup' }];
    notes.push('Until end of turn, you may cast spells from your hand without paying their mana costs.');
    return true;
  }
  return false;
}

/** Conditions of the b137C-* tests. Returns undefined for tests that are not ours. */
export function conditionHoldsB137C(game, controllerId, effect, bindings) {
  if (effect.test === 'b137C-bind-power') {
    const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
    return !!hit && hit.zone === 'battlefield' && effectivePower(hit.card, definitionFor(game, hit.card), game) >= (effect.min || 0);
  }
  if (effect.test === 'b137C-not-died') return !!bindings.eventDestinationB137C && bindings.eventDestinationB137C !== 'graveyard';
  return undefined;
}

/** Clay Golem: "{6}, Roll a d8: …" rolls as part of the effect. Returns [cost, effect] (rules.js parseActivatedAbilities). */
export function moveRollOutOfCostB137C(cost, effect) {
  const m = String(cost || '').match(/^(.*?),\s*Roll a d(\d+)$/i);
  return m ? [m[1].trim(), `Roll a d${m[2]}. ${effect}`] : [cost, effect];
}
