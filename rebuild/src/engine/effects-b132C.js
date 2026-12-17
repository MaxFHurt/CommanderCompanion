// Phase 14 batch 22 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Create Ragavan, a legendary 2/1 … token. Ragavan enters tapped and attacking. Exile that token at end of combat." (Kari Zev):
//    the second sentence is folded into the first ("… token that's tapped and attacking").
//  - "Add X mana of any one color, where X is the number of Shrines you control." (Sanctum of Fruitful Harvest): read as "one mana of any color for each …".
//  - "Look at the top twenty cards of your library, put any number of land cards from among them onto the battlefield tapped, then shuffle." (Through the Forest Gate)
//  - "Draw a card and reveal it. The creature gets +X/+X until end of turn and you lose X life, where X is that card's mana value." (Pact Weapon)
//  - "Roll a six-sided die. That creature gets +X/+0 …, where X is the result. Then if it has the greatest power … draw a card." (Strength-Testing Hammer)
//  - "put a Dragon creature card from your hand onto the battlefield tapped and attacking" (Minion of the Mighty; its pack-tactics condition already reads).
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { numberFromText } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES132 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B132C = /^(?:you may )?put an? [A-Za-z]+ creature card from your hand onto the battlefield tapped and attacking\.?$/i;

/** One sentence. */
export function compileB132C(c) {
  const t = clean(c);
  let m;
  // Minion of the Mighty: the creature enters attacking the same player or planeswalker the attacking creature does (as Kaalia's).
  if ((m = t.match(/^(?:you may )?put an? ([A-Za-z]+) creature card from your hand onto the battlefield tapped and attacking$/i)) && TYPES132.has(m[1].toLowerCase()))
    return { effects: [{ kind: 'b130C-hand-attack', bind: 'handCard0' }], requirements: [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} creature`, label: `${m[1]} creature card to put onto the battlefield tapped and attacking` }] };
  return null;
}

/** Text-level rewrites (effects.js compileEffectText). */
export function rewriteB132C(raw) {
  const s = String(raw);
  if (!/enters tapped and attacking|add X mana of any one color|look at the top (?:eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty) cards|look at the top \w+ cards? of your library, put any number/i.test(s)) return s;
  return s
    // Through the Forest Gate: the dig reader knows the number words up to ten only.
    .replace(/\b(Look at the top )(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)( cards?)/gi, (_, a, w, b) => `${a}${11 + ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'].indexOf(w.toLowerCase())}${b}`)
    // Kari Zev: "create <Name>, a legendary … token. <Name> enters tapped and attacking." (the token is the one just created)
    .replace(/\b([Cc]reate ([A-Z][A-Za-z' -]+?), an? [^.]*? creature token)\.\s*\2 enters tapped and attacking\./, (_, a) => `${a} that's tapped and attacking.`)
    // Through the Forest Gate: the comma joins two sentences the dig reader reads separately.
    .replace(/\b(Look at the top \w+ cards? of your library), (put any number of [a-z ]+? cards? from among them)/i, (_, a, b) => `${a}. ${b[0].toUpperCase()}${b.slice(1)}`)
    // Sanctum of Fruitful Harvest: one colour is chosen for all of the mana.
    .replace(/\b([Aa]dd) X mana of any one color, where X is (the number of [A-Za-z ]+? you control)(?=\.|$)/, (_, a, b) => `${a} one mana of any color for each ${b.replace(/^the number of /, '')}`);
}

/** Whole text. */
export function wholeB132C(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Pact Weapon
  if (/^draw a card and reveal it\. the creature gets \+X\/\+X until end of turn and you lose X life, where X is that card'?s mana value\.?$/i.test(s))
    return { effects: [{ kind: 'b132C-draw-reveal' }, { kind: 'pump', bind: 'thatCard', power: 'X', toughness: 'X', expires: 'cleanup' }, { kind: 'life', scope: 'you', amount: 'X', deltaSign: -1 }], requirements: [], unsupported: [], supported: true };
  // Strength-Testing Hammer
  if ((m = s.match(/^roll a six-sided die\. that creature gets \+X\/\+0 until end of turn, where X is the result\. then if it has the greatest power or is tied for greatest power among creatures on the battlefield, draw a card\.?$/i)))
    return { effects: [{ kind: 'roll-die', sides: 6 }, { kind: 'set-x', amount: { kind: 'binding', bind: 'dieResult' } }, { kind: 'pump', bind: 'thatCard', power: 'X', toughness: 0, expires: 'cleanup' }, { kind: 'b132C-greatest-draw' }], requirements: [], unsupported: [], supported: true };
  return null;
}

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB132C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b132C-draw-reveal': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const top = me?.deck?.remainingLibrary?.[0];
      if (!top) { notes.push('The library is empty: no card is drawn.'); bindings.X = 0; return true; }
      const mv = Math.max(0, Number(definitionFor(game, top)?.manaValue ?? definitionFor(game, top)?.cmc ?? 0));
      notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      notes.push(`${me.displayName} reveals ${definitionFor(game, top)?.name || 'a card'} (mana value ${mv}).`);
      bindings.X = mv;
      return true;
    }
    case 'b132C-greatest-draw': {
      const hit = locateCardInGame(game, bindings.thatCard || bindings.eventCard);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const mine = Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
      let best = -Infinity;
      for (const p of (game.players || [])) for (const c of p.deck?.battlefield || []) { const d = definitionFor(game, c); if (/\bCreature\b/.test(String(d?.typeLine || ''))) best = Math.max(best, Number(effectivePower(c, d, game) || 0)); }
      if (mine >= best) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      else notes.push('It does not have the greatest power: no card is drawn.');
      return true;
    }
    default: return false;
  }
}
