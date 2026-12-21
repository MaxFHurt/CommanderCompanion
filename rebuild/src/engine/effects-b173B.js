// Phase 14 batch 63 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Vivien, Arkbow Ranger: "Target creature you control deals damage equal to its power to target creature or planeswalker." (the bite, read
//    through the "... you don't control" bite and then widened to any creature or planeswalker)
//  - Sanctifier en-Vec: "Exile all cards that are black or red from all graveyards." (b173B-exile-colored)
//  - Noetic Scales: "return to its owner's hand each creature that player controls with power greater than the number of cards in their hand."
//    ("that player" = the upkeep's player, eventPlayer; b173B-bounce-power-gt-hand)
import { definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB173B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Vivien, Arkbow Ranger -3 ----
  if (/^target creature you control deals damage equal to its power to target creature or planeswalker$/i.test(s)) {
    const r = c("Target creature you control deals damage equal to its power to target creature or planeswalker you don't control.");
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-from-selected-creature' || r.requirements.length !== 2) return null;
    const [a, b] = r.requirements;
    if (a.kind !== 'target' || b.kind !== 'target' || a.scope !== 'target creature you control' || b.scope !== "target creature or planeswalker you don't control") return null;
    return done(r.effects, [a, { ...b, scope: 'target creature or planeswalker', label: 'target creature or planeswalker' }]);
  }

  // ---- Sanctifier en-Vec ----
  if ((m = s.match(/^exile all cards that are (white|blue|black|red|green)(?:,? (?:or )?(white|blue|black|red|green))?(?: or (white|blue|black|red|green))? from all graveyards$/i))) {
    const colors = [m[1], m[2], m[3]].filter(Boolean).map(x => COLOR[x.toLowerCase()]);
    return done([{ kind: 'b173B-exile-colored', colors }]);
  }

  // ---- Noetic Scales ----
  if (/^return to its owner's hand each creature that player controls with power greater than the number of cards in their hand$/i.test(s))
    return done([{ kind: 'b173B-bounce-power-gt-hand', playerBind: 'eventPlayer' }]);
  return null;
}

/** Effect hook (effects.js applyEffectsUnsafe): true when handled. */
export function applyB173B(game, controllerId, effect, bindings, notes, apply, emit) {
  if (effect.kind === 'b173B-exile-colored') {
    const ids = [];
    for (const p of game.players || []) for (const card of p.deck?.graveyard || []) {
      const cols = definitionFor(game, card)?.colors || [];
      if (effect.colors.some(k => cols.includes(k))) ids.push(card.instanceId);
    }
    for (const id of ids) moveCard(game, id, 'exile', { controllerId });
    notes.push(`${ids.length} graveyard card${ids.length === 1 ? '' : 's'} exiled.`);
    return true;
  }
  if (effect.kind === 'b173B-bounce-power-gt-hand') {
    const pid = bindings[effect.playerBind];
    const p = (game.players || []).find(x => x.playerId === pid);
    if (!p) { notes.push('No player to check.'); return true; }
    const handSize = (p.deck?.hand || []).length;
    const ids = (p.deck?.battlefield || []).filter(card => {
      const d = definitionFor(game, card);
      return /\bcreature\b/i.test(d?.typeLine || '') && (card.controllerId || p.playerId) === p.playerId && Number(effectivePower(card, d, game) || 0) > handSize;
    }).map(card => card.instanceId);
    for (const id of ids) moveCard(game, id, 'hand', { controllerId });
    notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} returned to hand.`);
    return true;
  }
  return false;
}
