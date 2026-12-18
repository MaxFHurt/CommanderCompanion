// Batch 20 agent B (build 130, rules long tail by popularity).
// Family 1: named tokens with their own rules text.
//   "Create a colorless artifact token named Munitions with "When this token leaves the battlefield, it deals 2 damage to any target.""
//   "Create a 1/1 green Minion creature token named Moloid with "Whenever this token attacks, you may mill a card.""
//   "Create a tapped Planet land token named New Planet with "{T}: Add one mana of any color.""
// Read as an ordinary create-token effect (name, type line, colours, rules text kept word for word). Anything else in the sentence
// (keywords outside the quotes, "attached to", "that's attacking", "for each", "where X is") is left by hand.
import { numberFromText, tokenColors } from './effects.js';

export const QUICK_B130B = /^create (?:a|an|one|two|three|four|five|\d+) (?:tapped )?(?:[a-z0-9\/ ]+ )?tokens? named /i;

const CARD_TYPES = /^(?:artifact|enchantment|land|creature)$/i;
const COLOR_WORDS = /^(?:white|blue|black|red|green|colorless)$/i;

export function compileB130B(c) {
  const t = String(c || '').trim().replace(/\.$/, '');
  const m = t.match(/^create (a|an|one|two|three|four|five|\d+) (tapped )?(?:(\d+)\/(\d+) )?([a-z' -]+?) tokens? named ([A-Z][A-Za-z' -]*?)(?: with (".+"))?$/i);
  if (!m) return null;
  if (/\b(?:attached|that|that's|for|where|and|it|enchant|equipped|named|tapped|attacking)\b/.test(m[6])) return null;   // a name is capitalised words (and "of"/"the"): the rest of a sentence is not a name
  const quotesPart = m[7] || '';
  const quotes = [];
  if (quotesPart) {
    // only `"a"` or `"a" and "b"`: nothing outside the quotes
    const rest = quotesPart.replace(/"([^"]*)"/g, (_, q) => { quotes.push(q.trim()); return '\u0001'; });
    if (!/^\u0001(?: and \u0001)*$/.test(rest) || quotes.some(q => !q)) return null;
  }
  const words = m[5].trim().split(/\s+/);
  const types = [], subs = [];
  for (const w of words) {
    if (COLOR_WORDS.test(w) || (/^and$/i.test(w) && /\b(?:white|blue|black|red|green)\b/i.test(m[5]))) continue;   // b136C: "blue and red" (Pink Horror)
    if (CARD_TYPES.test(w)) types.push(w[0].toUpperCase() + w.slice(1).toLowerCase());
    else if (/^[A-Z][a-z]+$/.test(w) && w !== 'Legendary' && w !== 'Snow') subs.push(w);
    else return null;
  }
  if (!types.length) return null;
  const isCreature = types.includes('Creature');
  if (isCreature !== (m[3] != null)) return null;   // a creature needs its P/T, a non-creature must not have one
  const n = numberFromText(m[1]);
  if (n == null) return null;
  const rules = quotes.map(q => q.replace(/([^.])$/, '$1.')).join('\n');
  const typeLine = `Token ${types.join(' ')}${subs.length ? ` — ${subs.join(' ')}` : ''}`;
  const colorWords = words.filter(w => COLOR_WORDS.test(w)).join(' ');
  if (!colorWords && !subs.length && !types.length) return null;
  return {
    effects: [{ kind: 'create-token', amount: n, name: m[6].trim(), typeLine, colors: tokenColors(colorWords), keywords: [], ...(isCreature ? { power: Number(m[3]), toughness: Number(m[4]) } : {}), ...(rules ? { oracleText: rules } : {}), ...(m[2] ? { tapped: true } : {}) }],
    requirements: [],
  };
}

// ---- Family 2: "If the sacrificed creature's toughness was 4 or greater, …" (Witch's Oven) ----
// What the sacrifice cost remembered (ops.js: bindings.sacrificedPower / sacrificedToughness / sacrificedManaValue) against a number.
// Unlike "where X is the sacrificed creature's …", this reads a condition for an "instead" pair or a rider.
const STAT_BIND = { power: 'sacrificedPower', toughness: 'sacrificedToughness', 'mana value': 'sacrificedManaValue' };
export function parseConditionB130B(t0) {
  const t = String(t0 || '').trim().replace(/’/g, "'").replace(/^if /i, '').replace(/[.,]$/, '');
  const m = t.match(/^the sacrificed (?:creature|artifact|permanent|enchantment|land)'s (power|toughness|mana value) (?:was|is) (\w+) or (greater|more|less|fewer)$/i);
  const n = m ? numberFromText(m[2]) : null;
  if (!m || n == null) return null;
  return { kind: 'condition', test: 'b130B-sac-stat', bind: STAT_BIND[m[1].toLowerCase()], n, less: /less|fewer/i.test(m[3]) };
}
export function conditionHoldsB130B(game, controllerId, effect, bindings = {}) {
  if (effect.test !== 'b130B-sac-stat') return undefined;
  const v = bindings[effect.bind];
  if (v == null) return false;   // nothing was sacrificed as a cost: the condition cannot hold
  return effect.less ? Number(v) <= effect.n : Number(v) >= effect.n;
}

// ---- Family 3: "Choose a number between 0 and 10. Destroy all creatures with power greater than or equal to the chosen number." (Expel the Interlopers) ----
// The number is asked before the spell resolves (a `number` requirement bound to X); the destroy-all filter reads it as it runs.
export const QUICK_NUM_B130B = /^(?:choose a number between 0 and (\d+)|destroy all creatures with power (?:greater than or equal to|X or greater|less than or equal to|X or less) the chosen number|destroy all creatures with power (?:greater than or equal to|less than or equal to) the chosen number)\.?$/i;
export function compileNumB130B(c, reqCount = 0) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  if ((m = t.match(/^choose a number between 0 and (\d+)$/i)))
    return { effects: [{ kind: 'note', text: '' }], requirements: [{ kind: 'number', bind: 'X', label: `Choose a number between 0 and ${m[1]}`, min: 0, max: Number(m[1]) }] };
  if ((m = t.match(/^destroy all creatures with power (greater than or equal to|less than or equal to) the chosen number$/i)))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: `creature|power${/greater/i.test(m[1]) ? '>=' : '<='}X`, xFilter: true, to: 'graveyard', destroy: true }], requirements: [] };
  return null;
}
