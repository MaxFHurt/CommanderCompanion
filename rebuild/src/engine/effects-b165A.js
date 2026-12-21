// Phase 15 batch 55 (agent A, third pass): by-hand cards from the popularity list.
//  - Hydroid Krasis: "you gain half X life and draw half X cards. Round down each time." (cast trigger: X is the X the spell was cast with)
//  - Wan Shi Tong, Librarian: "put X +1/+1 counters on him. Then draw half X cards, rounded down." (enters trigger: ops.js entryXB130C sets bindings.X)
//  - Arachnogenesis: "Create X 1/2 … tokens …, where X is the number of creatures attacking you." (counts attackers at the controller, not at their planeswalkers)
import { locateCardInGame, definitionFor } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** The X of the spell or permanent this ability belongs to. */
function xOf(game, bindings) {
  const stack = bindings.eventStackId ? (game.stack || []).find(s => s.id === bindings.eventStackId) : null;
  if (stack && stack.effectBindings && stack.effectBindings.X != null) return Math.max(0, Number(stack.effectBindings.X) || 0);
  if (bindings.X != null) return Math.max(0, Number(bindings.X) || 0);
  return 0;
}

export function amountB165A(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b165A-half-x') return Math.floor(xOf(game, bindings) / 2);
  if (amount.kind === 'b165A-other-spells-mv') {   // total mana value of the spells the controller cast this turn, not counting this spell itself (its own entry is in the list)
    const me = (game.players || []).find(p => p.playerId === controllerId), list = me?.counters?.castThisTurn || [];
    const total = list.reduce((n, x) => n + Number(x.manaValue || 0), 0);
    const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const own = hit?.card ? Number(definitionFor(game, hit.card)?.manaValue ?? definitionFor(game, hit.card)?.cmc ?? 0) : 0;
    return Math.max(0, total - own);
  }
  return 0;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB165A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const half = { kind: 'b165A-half-x' };

  // ---- Hydroid Krasis ----
  if (/^you gain half X life and draw half X cards\. round down each time\.?$/i.test(s))
    return done([{ kind: 'life', scope: 'you', amount: half, deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: half }]);

  // ---- Wan Shi Tong: "<first sentence>. Then draw half X cards, rounded down." ----
  if ((m = s.match(/^(put X \+1\/\+1 counters on (?:him|her|it|this creature)\.) then draw half X cards, rounded down\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter') return null;
    return done([r.effects[0], { kind: 'draw', scope: 'you', amount: half }], r.requirements);
  }

  // ---- Arachnogenesis: tokens equal to the creatures attacking you; the following sentence is read on its own ----
  if ((m = s.match(/^create X (.+? creature tokens?(?: with [a-z, ]+)?), where X is the number of creatures attacking you\.(?: (.+))?$/i))) {
    const r = compileFn(`Create two ${m[1].replace(/ tokens?$/i, ' tokens')}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    const tok = { ...r.effects[0], amount: { kind: 'b124A-attackers-me' } };
    if (!m[2]) return done([tok]);
    const rest = compileFn(m[2], { sourceName });
    if (!ok(rest) || rest.requirements.length) return null;
    return done([tok, ...rest.effects]);
  }
  // ---- Call Forth the Tempest ----
  if (/^.+? deals damage to each creature your opponents control equal to the total mana value of other spells you've cast this turn\.$/i.test(s)) {
    const r = compileFn('Test Card deals 1 damage to each creature your opponents control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-each' || r.requirements.length) return null;
    return done([{ ...r.effects[0], sourceName, amount: { kind: 'b165A-other-spells-mv' } }]);
  }
  // ---- Uro: "<instructions without choices>, then you may put a land card from your hand onto the battlefield." (the optional put is read by the existing hand-card reader) ----
  if ((m = s.match(/^(.+?), then (you may put (?:a|an) (?:land|creature|artifact|enchantment|permanent) card from your hand onto the battlefield\.?)$/i))) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName }), b = compileFn(m[2], { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length !== 1 || b.effects.length !== 1 || !/^hand-to-battlefield(?:-any)?$/.test(b.effects[0].kind) || /\b(?:if|unless|for each|where|that|those)\b/i.test(m[1])) return null;
    // lead review: a card drawn by the first part may be the one put (Uro draws, then puts a land): offer the cards about to be drawn.
    const draws = a.effects.filter(e => e.kind === 'draw');
    if (draws.some(e => typeof e.amount !== 'number' || e.bind || (e.scope && e.scope !== 'you'))) return null;
    const n = draws.reduce((t, e) => t + e.amount, 0);
    return done([...a.effects, ...b.effects], b.requirements.map(r => (n ? { ...r, plusDraw: n } : r)));
  }
  return null;
}
