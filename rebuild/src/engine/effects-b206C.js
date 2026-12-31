// Phase 14 batch 96, agent C: spells that care about "mana value X", plus a few special cards.
import { defOf, findCard } from '../game/helpers.js';
import { compileB130B } from './effects-b130B.js';

const MVX = /\bwith mana value x(?: or (less|greater))?\b/i;

/** Rule 608.2b for "target … with mana value X (or less)": as the spell resolves, a target that is gone or no longer has
 *  a mana value that fits is dropped. Returns true when the spell has no target left at all, so it does not resolve. */
export function recheckXTargetsB206C(game, top, bindings) {
  if (top.kind !== 'spell' && top.kind !== 'spell-copy') return false;
  const reqs = top.castReqs || [];
  let lost = false;
  for (const r of reqs) {
    if (r.kind !== 'target' && r.kind !== 'graveyard-target') continue;
    const x = String(r.scope || '').match(MVX), id = bindings[r.bind];
    if (!x || !id) continue;
    const hit = findCard(game, id), zone = r.kind === 'target' ? 'battlefield' : 'graveyard';
    const X = Number(bindings.X || 0), v = hit ? Number(defOf(game, hit.card)?.manaValue ?? defOf(game, hit.card)?.cmc ?? 0) : NaN;
    const fits = !!hit && hit.card.zone === zone && (x[1] === 'less' ? v <= X : x[1] === 'greater' ? v >= X : v === X);
    if (!fits) { delete bindings[r.bind]; lost = true; }
  }
  const targeted = /^(?:player|target|graveyard-target|stack-target|multi-target|linked-target)$/;
  return lost && !reqs.some(r => targeted.test(r.kind) && [].concat(bindings[r.bind] || []).length);
}

/** "As an additional cost to cast this spell, you may exile any number of <color> cards from your hand. This spell costs {2}
 *  less to cast for each card exiled this way." (March of Otherworldly Light and the other Marches). Returns the color letter. */
export function marchColorB206C(def) {
  const m = String(def?.oracleText || '').match(/As an additional cost to cast this spell, you may exile any number of (white|blue|black|red|green) cards from your hand\. This spell costs \{2\} less to cast for each card exiled this way\./i);
  return m ? { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()] : null;
}

/** The cards of that color the caster picks to exile (asked before X, as additional costs are announced with it). */
export function marchExileB206C(game, player, card, def, ask) {
  const color = marchColorB206C(def);
  if (!color) return [];
  const rows = (player.deck.hand || []).filter(c => c.instanceId !== card.instanceId && (defOf(game, c)?.colors || []).includes(color))
    .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
  if (!rows.length) return [];
  return [].concat(ask('b206C-march', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-many', source: def.name, title: `${def.name} — additional cost`,
    prompt: 'You may exile any number of these cards from your hand; the spell costs {2} less for each.', options: rows, min: 0, max: rows.length })) || []);
}

// "This spell costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard."
const TARGET_LESS = /This spell costs \{(\d+)\} less to cast if it targets a creature whose controller has eight or more cards in their graveyard\./i;
const fullYard = p => (p?.deck?.graveyard || []).length >= 8;

/** The most the reduction could be before targets are known (so a larger X can be chosen). */
export function targetLessMaxB206C(game, def) {
  const m = String(def?.oracleText || '').match(TARGET_LESS);
  return m && (game.players || []).some(p => !p.eliminated && fullYard(p) && (p.deck.battlefield || []).some(c => /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))) ? Number(m[1]) : 0;
}

/** The reduction once the targets are chosen (the total cost is worked out after targets, rule 601.2f). */
export function targetLessB206C(game, def, bindings) {
  const m = String(def?.oracleText || '').match(TARGET_LESS);
  if (!m) return 0;
  const hit = Object.values(bindings).some(v => { if (typeof v !== 'string') return false; const h = findCard(game, v); return !!h && h.card.zone === 'battlefield' && fullYard(game.players.find(p => p.playerId === (h.card.controllerId || h.player?.playerId))); });
  return hit ? Number(m[1]) : 0;
}

// ---- Single cards ----
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** Whole-text readers (compileEffectText), each for one exact wording. */
export function wholeB206C(text) {
  const s = String(text || '').trim().replace(/’/g, "'").replace(/\.$/, '');
  // Nissa, Genesis Mage +2: two separate "up to two" groups.
  if (/^untap up to two target creatures and up to two target lands$/i.test(s))
    return done([{ kind: 'untap-many', bind: 'untapC206C' }, { kind: 'untap-many', bind: 'untapL206C' }], [
      { kind: 'multi-target', bind: 'untapC206C', scope: 'target creatures', min: 0, max: 2, label: 'Choose up to two creatures to untap' },
      { kind: 'multi-target', bind: 'untapL206C', scope: 'target lands', min: 0, max: 2, label: 'Choose up to two lands to untap' }]);
  // Nils, Discipline Enforcer: "for each player" is you (first pick) and each opponent.
  if (/^for each player, put a \+1\/\+1 counter on up to one target creature that player controls$/i.test(s))
    return done([{ kind: 'b206C-counter-each-player', selfBind: 'own206C', oppBind: 'opp206C' }], [
      { kind: 'target', bind: 'own206C', scope: 'target creature you control', label: 'up to one creature you control', optional: true },
      { kind: 'per-opponent-up-to-one', bind: 'opp206C', filter: 'creature', label: 'Up to one creature for each opponent' }]);
  // Svella, Ice Shaper: a snow token with a quoted mana ability (the b130B named token, plus the Snow supertype).
  if (/^create a colorless snow artifact token named Icy Manalith with "\{T\}: Add one mana of any color\.?"$/i.test(s)) {
    const r = compileB130B(s.replace(/ snow\b/i, ''));
    return r ? done(r.effects.map(e => ({ ...e, typeLine: e.typeLine.replace(/^Token /, 'Token Snow ') }))) : null;
  }
  // Floating Shield: the color is the one chosen as the source (now sacrificed) entered.
  if (/^target creature gains protection from the chosen color until end of turn$/i.test(s))
    return done([{ kind: 'b206C-shield', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'Target creature' }]);
  return null;
}

export function applyB206C(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b206C-counter-each-player') {
    const ids = [bindings[effect.selfBind], ...Object.values(bindings[effect.oppBind] || {})].filter(id => id && findCard(game, id)?.card.zone === 'battlefield');
    ids.forEach((id, i) => run([{ kind: 'counter', bind: `b206Ccounter${i}`, counter: '+1/+1', amount: 1 }], { [`b206Ccounter${i}`]: id }));
    return;
  }
  if (effect.kind === 'b206C-shield') {
    const color = COLOR_NAMES[findCard(game, bindings.sourceId)?.card.chosenColor];
    if (!color) { notes.push('No color was chosen, so nothing gains protection.'); return; }
    run([{ kind: 'grant-keyword', bind: effect.bind, keyword: `protection from ${color}`, enabled: true, expires: 'cleanup' }]);
  }
}
