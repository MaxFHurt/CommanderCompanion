// Phase 14 batch 59 (agent B), third pass over by-hand cards (ranks ~8,400 and down). All code here; other files have only small hook lines.
//  - Morbid Curiosity: "Draw cards equal to the mana value of the sacrificed permanent." (read as "Draw X cards, where X is …", X from the sacrifice cost)
//  - Tormented Thoughts: "Target player discards a number of cards equal to the sacrificed creature's power."
//  - Freyalise Supplicant: "This creature deals damage to any target equal to half the sacrificed creature's power, rounded down."
//  - Sanguine Praetor: "Destroy each creature with the same mana value as the sacrificed creature." (the sacrificed creature is already gone)
//  - Contaminated Drink: "Draw X cards, then you get half X rad counters, rounded up."
import { definitionFor } from './effects.js';
void definitionFor;
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });

/** The X of the spell this ability belongs to (same rule as b165A's half-X). */
function xOf(game, bindings) {
  const stack = bindings.eventStackId ? (game.stack || []).find(s => s.id === bindings.eventStackId) : null;
  if (stack && stack.effectBindings && stack.effectBindings.X != null) return Math.max(0, Number(stack.effectBindings.X) || 0);
  if (bindings.X != null) return Math.max(0, Number(bindings.X) || 0);
  return 0;
}
export function amountB169B(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b169B-half-x-up') return Math.ceil(xOf(game, bindings) / 2);
  return 0;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB169B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Morbid Curiosity ----
  if ((m = s.match(/^draw cards equal to the mana value of the sacrificed (permanent|creature|artifact)\.?$/i))) {
    const r = c(`Draw X cards, where X is the sacrificed ${m[1].toLowerCase()}'s mana value.`);
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[0].amount?.bind !== 'sacrificedManaValue') return null;
    return done(r.effects);
  }

  // ---- Tormented Thoughts ----
  if (/^target player discards a number of cards equal to the sacrificed creature's power\.?$/i.test(s)) {
    const r = c("Target player discards X cards, where X is the sacrificed creature's power.");
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[0].amount?.bind !== 'sacrificedPower' || r.effects[1].kind !== 'discard') return null;
    return done(r.effects, r.requirements);
  }

  // ---- Freyalise Supplicant ----
  if (/^this creature deals damage to any target equal to half the sacrificed creature's power, rounded down\.?$/i.test(s)) {
    const r = c("This creature deals X damage to any target, where X is the sacrificed creature's power.");
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[0].amount?.bind !== 'sacrificedPower' || r.effects[1].kind !== 'damage') return null;
    return done([{ kind: 'set-x', amount: { kind: 'b101-math', op: 'half', a: r.effects[0].amount, round: 'down' } }, r.effects[1]], r.requirements);
  }

  // ---- Sanguine Praetor ----
  if (/^destroy each creature with the same mana value as the sacrificed creature\.?$/i.test(s)) {
    const r = c('Destroy each creature with mana value X.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b123B-mass' || r.effects[0].mvEquals !== 'X') return null;
    return done([{ kind: 'set-x', amount: { kind: 'binding', bind: 'sacrificedManaValue' } }, r.effects[0]]);
  }

  // ---- Contaminated Drink ----
  if (/^draw x cards, then you get half x rad counters, rounded up\.?$/i.test(s)) {
    const r = c('Draw X cards, then you get X rad counters.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[1].kind !== 'player-counter' || r.effects[1].counter !== 'rad') return null;
    return done([r.effects[0], { ...r.effects[1], amount: { kind: 'b169B-half-x-up' } }], r.requirements);
  }
  return null;
}
