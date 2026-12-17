// Phase 14 batch 19 (agent B): popular by-hand cards, in EDHREC order.
//   - Arcane Lighthouse: "... creatures your opponents control lose hexproof and shroud and can't have hexproof or shroud" (read as the
//     older "lose hexproof and shroud": creatures that enter later this turn are not covered).
//   - Blood Money: "For each nontoken creature destroyed this way, you create a tapped Treasure token." (rewritten to the counted form).
//   - Taunt from the Rampart: "Goad all creatures your opponents control. Until your next turn, those creatures can't block."
//   - Stitch Together: "Return target creature card from your graveyard to your hand. Threshold - Return that card from your graveyard to
//     the battlefield instead if there are seven or more cards in your graveyard."
//   - Twenty-Toed Toad: "you win the game if there are twenty or more counters on it or you have twenty or more cards in hand."
import { compileEffectText, locateCardInGame, cardMatchesFilter, applyEffects, numberFromText } from './effects.js';

const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20 };
const nw = s => (/^\d+$/.test(s) ? Number(s) : NUMW[String(s).toLowerCase()] ?? null);

/** Whole-text reader, called first in compileEffectText. Returns a compiled result, or null. */
export function wholeB129B(text) {
  let s = String(text || '');
  if (!/can'?t block|Threshold|you win the game/i.test(s)) return null;
  const strip = s.replace(/\s*\([^()]*\)/g, '').trim();
  let m;
  // Taunt from the Rampart
  if (/^goad all creatures your opponents control\.\s*until your next turn, those creatures can'?t block\.?$/i.test(strip))
    return { effects: [{ kind: 'goad-each', scope: 'opponents' }, { kind: 'b129B-cant-block-next' }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  // Stitch Together
  if ((m = strip.match(/^(return target creature card from your graveyard to your hand\.)\s*(?:threshold\s*[—-]\s*)?return that card from your graveyard to the battlefield instead if there are (\w+) or more cards in your graveyard\.?$/i)) && nw(m[2])) {
    const a = compileEffectText(m[1], { sourceName: 'x' }), b = compileEffectText('Return target creature card from your graveyard to the battlefield.', { sourceName: 'x' });
    if (a.supported && b.supported && a.effects.length === 1 && b.effects.length === 1 && a.requirements.length === 1 && b.requirements.length === 1 && a.effects[0].bind === b.effects[0].bind) {
      const test = { test: 'graveyard-count', min: nw(m[2]) };
      return { effects: [{ kind: 'condition', ...test, negate: true, skip: 1 }, a.effects[0], { kind: 'condition', ...test, skip: 1 }, b.effects[0]], requirements: a.requirements, unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
    }
    return null;
  }
  if ((m = strip.match(/^you win the game if there are (\w+) or more counters on it or you have (\w+) or more cards in hand\.?$/i)) && nw(m[1]) && nw(m[2]))
    return { effects: [{ kind: 'b129B-win-if', counters: nw(m[1]), hand: nw(m[2]) }], requirements: [], unsupported: [], supported: true, raw: s, guidedFallbackAvailable: false };
  return null;
}

/** Text-to-text rewrite used by compileEffectText before anything else (returns the new text, or null). */
export function rewriteB129B(text) {
  const s = String(text || '');
  if (!/hexproof|this way/i.test(s)) return null;
  let t = s.replace(/(lose hexproof and shroud) and can'?t have hexproof or shroud/i, '$1');
  t = t.replace(/(^|[.!]\s+)For each ((?:non\w+ )?[a-z]+) (destroyed|exiled|sacrificed) this way, (?:you )?create (?:a|an|one) (tapped )?(Treasure|Food|Clue|Blood) token\./g,
    (_, pre, what, verb, tapped, tok) => `${pre}Create a number of ${tapped ? 'tapped ' : ''}${tok} tokens equal to the number of ${what}${/s$/.test(what) ? '' : 's'} ${verb} this way.`);
  return t !== s ? t : null;
}

export function applyB129B(game, controllerId, effect, bindings, notes, emit) {
  switch (effect.kind) {
    case 'b129B-cant-block-next': {
      let n = 0;
      for (const p of game.players || []) {
        if (p.eliminated || p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          if (!cardMatchesFilter(game, c, 'creature') || (c.controllerId || p.playerId) === controllerId) continue;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: `turn-start:${controllerId}` }]; n++;
        }
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} can't block until your next turn.`);
      return true;
    }
    case 'b129B-win-if': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const hit = locateCardInGame(game, bindings.sourceId);
      const counters = hit?.zone === 'battlefield' ? Object.values(hit.card.counters || {}).reduce((a, v) => a + Math.max(0, Number(v) || 0), 0) : 0;
      if (counters >= effect.counters || (me?.deck?.hand || []).length >= effect.hand) return applyEffects(game, controllerId, [{ kind: 'game-result', win: true }], bindings), notes.push('You win the game.'), true;
      notes.push('The condition is not met.');
      return true;
    }
  }
  return false;
}
