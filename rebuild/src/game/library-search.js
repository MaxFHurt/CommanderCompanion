// "Search your library for …" effects. The spec is plain data so it can be stored on a stack object,
// saved, and sent to another device; the filter is rebuilt from `filterKey` when needed.
import { CREATURE_TYPES } from '../data/creature-types.js';   // b202S
import { fitsB212A } from '../engine/effects-b212A.js';   // b115X: b212A
import { specB211A, fitsB211A, specB212A } from '../engine/effects-b211A.js';   // b115X: b211A, the wider search wordings

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };

const FILTERS = [
  ['basic-land', /basic land card/i, 'basic land card', d => /\bBasic\b/i.test(d?.typeLine || '') && /\bLand\b/i.test(d?.typeLine || '')],
  ['land', /land card/i, 'land card', d => /Land/i.test(d?.typeLine || '')],
  ['creature', /creature card/i, 'creature card', d => /Creature/i.test(d?.typeLine || '')],
  ['artifact', /artifact card/i, 'artifact card', d => /Artifact/i.test(d?.typeLine || '')],
  ['enchantment', /enchantment card/i, 'enchantment card', d => /Enchantment/i.test(d?.typeLine || '')],
  ['instant', /instant card/i, 'instant card', d => /Instant/i.test(d?.typeLine || '')],
  ['sorcery', /sorcery card/i, 'sorcery card', d => /Sorcery/i.test(d?.typeLine || '')]
];

// b202S: the plain search only runs when the WHOLE text is read exactly: count, card filter, one destination (or
// Cultivate's split), the shuffle and the untap clause. Anything else (riders, other filters, other destinations)
// returns null, so another reader compiles it or it is resolved by hand.
const COUNTS = { a: 1, an: 1, 'up to one': 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const CARD_TYPES = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'land', 'planeswalker', 'battle', 'permanent'];
const SUPERTYPES = ['basic', 'legendary', 'snow'];
const SUBTYPES = new Set([...CREATURE_TYPES, 'Equipment', 'Vehicle', 'Treasure', 'Food', 'Clue', 'Aura', 'Saga', 'Shrine', 'Curse', 'Background', 'Rune', 'Cartouche', 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Desert', 'Gate', 'Cave', 'Sphere', 'Locus', 'Lair', 'Town', 'Planet', 'Spacecraft', 'Arcane', 'Trap', 'Lesson']);
const LAND_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

/** The resolution text only: no reminder text, restrictions, or cost lines of a spell. */
function resolutionText(effectText) {
  return String(effectText || '').replace(/\([^()]*\)/g, '').split('\n').map(x => x.trim())
    .filter(x => !/^(?:As an additional cost to cast this spell, [^.]*\.|This spell costs [^.]* less to cast[^.]*\.|This spell can't be countered\.|(?:Convoke|Delve|Improvise|Split second|Cascade|Storm|Affinity for [a-z]+)\.?)$/i.test(x))
    .join(' ').replace(/\s+/g, ' ')
    .replace(/ ?\b(?:Activate (?:this ability )?(?:only|no more than)|This ability triggers only|Do this only)\b[^.]*\./gi, '').trim();
}

/** "basic Swamp, Mountain, or Forest" → [['basic','Swamp'],['basic','Mountain'],['basic','Forest']], or null. */
function filterAlternatives(phrase) {
  let words = String(phrase || '').trim();
  if (!words) return [[]];
  const basic = /^basic /i.test(words);
  if (basic) words = words.slice(6);
  const alts = words.split(/,\s*(?:and\/or |or )?|\s+(?:and\/or|or)\s+/).map(a => a.split(' ').filter(Boolean));
  const known = w => CARD_TYPES.includes(w.toLowerCase()) || SUPERTYPES.includes(w.toLowerCase()) || SUBTYPES.has(w);
  if (alts.some(a => !a.length || !a.every(known))) return null;
  // "a Dragon or Angel creature card": the card type after the last subtype belongs to all of them.
  const last = alts[alts.length - 1];
  if (alts.length > 1 && last.length === 2 && SUBTYPES.has(last[0]) && CARD_TYPES.includes(last[1]) && alts.slice(0, -1).every(a => a.length === 1 && SUBTYPES.has(a[0])))
    for (const a of alts.slice(0, -1)) a.push(last[1]);
  return basic ? alts.map(a => ['basic', ...a]) : alts;
}

function filterKeyFor(alts) {
  if (alts.length === 1 && !alts[0].length) return 'any';
  const flat = alts.map(a => a.join(' '));
  const row = flat.length === 1 && FILTERS.find(f => f[2] === `${flat[0]} card`);
  if (row) return row[0];
  const basic = alts.every(a => a[0] === 'basic');
  const rest = alts.map(a => (basic ? a.slice(1) : a));
  if (rest.every(a => a.length === 1 && LAND_TYPES.includes(a[0]))) return `landtypes:${basic ? 'basic' : 'any'}:${rest.map(a => a[0]).join(',')}`;
  return `words:${flat.join('|')}`;
}

// `clause`: the compiled-effects reader hands over one clause, where ", then shuffle" is a step of its own.
export function librarySearchSpec(effectText = '', { clause = false } = {}) {
  return baseSpec(effectText, { clause }) || specB211A(resolutionText(effectText), { clause })   // b115X: b211A
    || specB212A(resolutionText(effectText), { clause });   // b115X: b212A
}
function baseSpec(effectText, { clause }) {
  let rest = resolutionText(effectText);
  const whole = rest;
  const eat = re => { const m = rest.match(re); if (m) rest = rest.slice(m[0].length); return m; };
  const head = eat(/^(you may )?search your library for (up to (?:one|two|three|four|five|six|seven|eight|nine|ten)|a|an|two|three|four|five|six|seven|eight|nine|ten) /i);
  if (!head) return null;
  const countWord = head[2].toLowerCase(), upTo = countWord.startsWith('up to ');
  const count = COUNTS[countWord] || COUNTS[countWord.slice(6)];
  const noun = eat(/^((?:[A-Za-z][A-Za-z'-]*(?:,? (?:and\/or |or )?|, ))*?)cards?\b/);
  if (!noun) return null;
  let alts = filterAlternatives(noun[1]);
  if (!alts) return null;
  let label = `${noun[1]}card`;
  const second = eat(/^(?: or(?: an?)?| and\/or) ((?:[A-Za-z'-]+ )+?)cards?\b/);
  if (second) {
    const more = filterAlternatives(second[1]);
    if (!more || alts.some(a => !a.length)) return null;
    alts = [...alts, ...more];
    label += ` or ${second[1]}card`;
  }
  const extra = {};
  let m;
  if ((m = eat(/^ with mana value (\d+) or (\d+)(?=[,.]| and )/i))) {
    extra.mvLimit = { any: [Number(m[1]), Number(m[2])] };
    label += m[0];
  } else if ((m = eat(/^ with mana value (\d+)( or less| or greater)?(?=[,.]| and )/i))) {
    extra.mvLimit = { n: Number(m[1]), cmp: /less/i.test(m[2] || '') ? 'le' : /greater/i.test(m[2] || '') ? 'ge' : 'eq' };
    label += m[0];
  } else if ((m = eat(/^ with (power|toughness) (\d+) or (less|greater)(?=[,.]| and )/i))) {
    extra.ptLimit = { stat: m[1].toLowerCase(), n: Number(m[2]), cmp: m[3].toLowerCase() === 'less' ? 'le' : 'ge' };
    label += m[0];
  } else if (!noun[1] && (m = eat(/^ named (.+?)(?=, (?:reveal|put|then)\b| and put\b)/))) {
    if (/ card named | and\/or | or /.test(m[1])) return null;
    extra.named = m[1];
    label += m[0];
  }
  if (eat(/^ that share a land type/i)) {
    if (count !== 2 || filterKeyFor(alts) !== 'basic-land') return null;
    extra.shareLandType = true;
  }
  eat(/^(?:,| and)? reveal (?:it|that card|them|those cards|the card)/i);
  let destination = 'hand', entersTapped = false, split = false, shuffled = false;
  if (count === 2 && eat(/^,? (?:and )?put one onto the battlefield tapped and the (?:other|rest) into your hand/i)) {
    destination = 'battlefield'; entersTapped = true; split = true;
  } else if ((m = eat(/^(?:,| and)? (?:and )?put (?:it|that card|them|those cards|the card|the cards|the revealed cards?) (into your hand|onto the battlefield( tapped)?)/i))) {
    destination = /battlefield/i.test(m[1]) ? 'battlefield' : 'hand';
    entersTapped = !!m[2];
  } else if (clause && eat(/^(?:,| and)? (?:and )?put (?:it|that card|them|those cards|the card) into your graveyard/i)) {
    destination = 'graveyard';   // only through compiled effects (moveCard emits the zone change); the plain search doesn't
  } else if (count === 1 && eat(/^,? (?:then )?shuffle(?: your library)?,? and put (?:it|that card|the card) on top(?: of (?:your library|it))?/i)) {
    destination = 'library'; shuffled = true;
  } else return null;
  if (!shuffled && eat(/^(?:, then|, and then|,|\. then| then)? shuffle(?: your library)?/i)) shuffled = true;
  if (!shuffled && !clause) return null;
  eat(/^\./);
  let untapIfLandsAtLeast = 0;
  if ((m = eat(/^ ?(?:then )?if you control (\d+|one|two|three|four|five|six|seven) or more lands?, untap (?:that|it|the) land\.?/i))) {
    if (destination !== 'battlefield' || count !== 1) return null;
    untapIfLandsAtLeast = Number(m[1]) || NUMBER_WORDS[m[1].toLowerCase()] || COUNTS[m[1].toLowerCase()] || 0;
  }
  if (rest.trim()) return null;
  return {
    text: whole, destination, entersTapped, filterKey: filterKeyFor(alts), label,
    count, split, exact: !upTo && count > 1, ...extra,
    optional: upTo || !!head[1],
    shuffle: shuffled,
    untapIfLandsAtLeast
  };
}

export const searchSpecExact = text => !!librarySearchSpec(text);

function baseFilter(spec) {
  const key = String(spec?.filterKey || '');
  const lt = key.match(/^landtypes:(basic|any):(.+)$/);
  if (lt) {
    const types = lt[2].split(',');
    return d => (lt[1] !== 'basic' || /\bBasic\b/i.test(d?.typeLine || '')) && types.some(t => new RegExp(`\\b${t}\\b`).test(d?.typeLine || ''));
  }
  if (key.startsWith('words:')) {
    const alts = key.slice(6).split('|').map(a => a.split(' '));
    const has = (d, w) => {
      const t = String(d?.typeLine || '');
      if (w.toLowerCase() === 'permanent') return !/\b(?:Instant|Sorcery)\b/i.test(t);
      if (new RegExp(`\\b${w}\\b`, 'i').test(t)) return true;
      // A changeling card has every creature type.
      return CREATURE_TYPES.includes(w) && /\bchangeling\b/i.test(d?.oracleText || '');
    };
    return d => alts.some(a => a.every(w => has(d, w)));
  }
  const row = FILTERS.find(f => f[0] === key);
  return row ? row[3] : () => true;
}

export function searchFilter(spec) {
  const base = spec?.b212A ? fitsB212A(spec.b212A) /* b115X: b212A */ : spec?.b211A ? fitsB211A(spec.b211A) : baseFilter(spec) /* b115X: b211A */, { mvLimit, ptLimit, named } = spec || {};
  const cmp = (v, l) => Number.isFinite(v) && (l.any ? l.any.includes(v) : l.cmp === 'le' ? v <= l.n : l.cmp === 'ge' ? v >= l.n : v === l.n);
  return d => base(d)
    && (!mvLimit || cmp(Number(d?.manaValue ?? d?.cmc ?? 0), mvLimit))
    && (!ptLimit || (d?.[ptLimit.stat] != null && d[ptLimit.stat] !== '' && cmp(Number(d[ptLimit.stat]), ptLimit)))
    && (!named || String(d?.name || '') === named || String(d?.name || '').split(' // ')[0] === named);
}

/** "that share a land type": may the second card be taken with the first? */
export function sharesLandType(a, b) {
  return LAND_TYPES.some(t => [a, b].every(d => new RegExp(`\\b${t}\\b`).test(d?.typeLine || '')));
}
