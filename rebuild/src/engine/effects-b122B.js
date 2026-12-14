// Phase 14 batch 12, agent B (rules long tail): small new wordings, each read exactly or left by hand.
//  - Tokens whose count or size is an amount: "Create an X/X green Ooze creature token, where X is the greatest power among creatures you control",
//    "Create X X/X …" (X from the cost), "Create two tapped 1/1 … tokens with flying", "Create a tapped 2/2 … token for each instant and sorcery card in
//    your graveyard", "For each creature card in your graveyard, create a 2/2 … token with menace".
//    The token itself (colours, subtypes, keywords) is read by the older reader on a plain "Create a 1/1 …" sentence; this module adds
//    only the amounts and "tapped". A sentence the older reader already handles is left to it.
import { compileEffectText, whereXExpr, resolveAmount, applyEffects, parseCondition } from './effects.js';

export const QUICK_B122B = /^(?:then )?discard (?:a|one|two|three|\d+) cards? unless there are |^until your next turn, (?:up to one )?target creature (?:gets|gains) |^(?:you )?create (?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|x|\d+) (?:tapped )?(?:\d+|x)\/(?:\d+|x) .*\btokens?\b|^for each .+, create (?:a|an) (?:tapped )?\d+\/\d+ .*\btokens?\b/i;

let busy = false;
const TYPE_RX = '((?:(?:white|blue|black|red|green|colorless)(?: and (?:white|blue|black|red|green))?)(?: [A-Za-z\'-]+)*?) creature tokens?';

/** Is this single-clause sentence read by the older readers already? (module-level guard: our own hook must not answer it again) */
function olderReads(text) {
  if (busy) return true;
  busy = true;
  try { const r = compileEffectText(text, { sourceName: 'Test Card' }); return r.supported && !r.unsupported.length && r.effects.length > 0; } finally { busy = false; }
}

const COUNT_WORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const countOf = w => /^x$/i.test(w) ? 'X' : /^\d+$/.test(w) ? Number(w) : COUNT_WORD[w.toLowerCase()];

/** The base token effect: the older reader's reading of "Create a 1/1 <type words> creature token[ with <keywords>]." */
function baseToken(typeWords, withText) {
  const canon = `Create a 1/1 ${typeWords} creature token${withText ? ` with ${withText}` : ''}.`;
  busy = true;
  let r;
  try { r = compileEffectText(canon, { sourceName: 'Test Card' }); } finally { busy = false; }
  if (!r.supported || r.unsupported.length || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
  const e = r.effects[0];
  if (e.attacking || e.chooseBind || e.alt) return null;
  return e;
}

/** An amount phrase ("the number of lands you control", "the greatest power among creatures you control", "that spell's mana value") the engine can count; null if not understood. */
function amountOf(phrase) {
  const p = String(phrase || '').trim().replace(/\.$/, '');
  if (!p || /\b(?:this way|that player|that creature|sacrificed|exiled|discarded|milled|destroyed|returned|dealt|spent|removed|those|them)\b/i.test(p)) return null;
  let a;
  try { a = whereXExpr(p); } catch { return null; }
  return a === undefined || a === null || a === 'X' ? null : a;
}
/** "for each <phrase>": a count phrase of permanents/cards the engine can count. */
function eachAmountOf(phrase) {
  const p = String(phrase || '').trim().replace(/\.$/, '');
  if (/\b(?:this way|that player|that creature|that spell|sacrificed|exiled|discarded|milled|destroyed|returned|dealt|spent|removed|those|them|opponent|each|other)\b/i.test(p)) return null;
  return amountOf(`the number of ${p}`);
}

export function compileB122B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  if (busy) return null;
  let m;
  // --- "Draw a card. Then discard a card unless there are seven or more cards in your graveyard." (Shoreline Looter) / "… three or more Lesson cards …" (Chakra Meditation):
  // the discard is skipped when the graveyard has that many (a condition that holds skips what follows).
  if ((m = t.match(/^(?:then )?(discard (?:a|one|two|three|\d+) cards?) unless (there are (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more (?:[A-Za-z]+ )?cards in your graveyard)$/i))) {
    const cond = parseCondition(m[2]) || parseCondition(m[2].replace(/^there are (.+) cards in your graveyard$/i, '$1 cards are in your graveyard'));
    if (!cond || !/^(?:graveyard-count|b114-zone-count|b113-gy-desc|b110-gy-type)$/.test(cond.test)) return null;
    busy = true; let r;
    try { r = compileEffectText(`${m[1]}.`, { sourceName }); } finally { busy = false; }
    if (!r.supported || r.unsupported.length || r.effects.length !== 1 || r.effects[0].kind !== 'discard' || r.requirements.length > 1) return null;
    const re = JSON.stringify(r).replace(/discardCards0/g, `discardCards${reqCount}`);
    const rr = JSON.parse(re);
    return { effects: [{ kind: 'condition', ...cond, negate: true, skip: 1 }, ...rr.effects], requirements: rr.requirements.map(q => ({ ...q, bind: q.bind === 'discardCards0' ? `discardCards${reqCount}` : q.bind })) };
  }
  // --- "Until your next turn, up to one target creature gets -5/-0." (Mu Yanling, Celestial Wind) / "… gains reach and vigilance." (Vivien, Champion of the Wilds):
  // the "until end of turn" reading, with the lasting effects set to end when your next turn begins.
  if (/^until your next turn, (?:up to one )?target creature (?:gets|gains) /i.test(t)) {
    if (reqCount !== 0 || /\b(?:and|,)\b.*\b(?:its|can't|cannot|attacks?|blocks?)\b|["']/.test(t.replace(/^until your next turn, /i, ''))) return null;
    busy = true; let r;
    try { r = compileEffectText(t.replace(/^until your next turn, /i, 'Until end of turn, '), { sourceName }); } finally { busy = false; }
    if (!r.supported || r.unsupported.length || !r.effects.length || r.requirements.length !== 1 || !r.effects.every(e => (e.kind === 'pump' || e.kind === 'grant-keyword') && e.expires === 'cleanup')) return null;
    const opt = /^until your next turn, up to one /i.test(t);   // "up to one": the target may be left out
    return { effects: [{ kind: 'b122B-until-next', effects: r.effects.map(e => opt ? { ...e, optionalTarget: true } : e) }], requirements: r.requirements.map(q => opt ? { ...q, optional: true } : q) };
  }
  const kw = '(?: with ([a-z]+(?:,? (?:and )?[a-z]+)*))?';
  let count, tapped, ps, ts, typeWords, withText, whereX = null, each = null;
  // "For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace." (Bladewing, Deathless Tyrant)
  if ((m = t.match(new RegExp(`^for each (.+?), create (a|an) (tapped )?(\\d+)\\/(\\d+) ${TYPE_RX}${kw}$`, 'i')))) {
    each = m[1]; count = 1; tapped = !!m[3]; ps = m[4]; ts = m[5]; typeWords = m[6]; withText = m[7];
  } else if ((m = t.match(new RegExp(`^(?:you )?create (a|an|one|two|three|four|five|six|seven|eight|nine|ten|x|\\d+) (tapped )?(x|\\d+)\\/(x|\\d+) ${TYPE_RX}${kw}(?:, where x is (.+?)| for each (.+?))?$`, 'i')))) {
    count = countOf(m[1]); tapped = !!m[2]; ps = m[3]; ts = m[4]; typeWords = m[5]; withText = m[6]; whereX = m[7] || null; each = m[8] || null;
    if (count === undefined) return null;
  } else return null;
  const xp = /^x$/i.test(ps), xt = /^x$/i.test(ts);
  if (xt && !xp) return null;   // N/X: not read
  let size = null;
  if (xp) {
    // "an X/X token, where X is …" (the size is the amount), or "an X/X token" / "X X/X tokens" (X is paid).
    if (whereX) { if (count === 'X' || each) return null; size = amountOf(whereX); if (!size) return null; }
    else size = 'X';
    if (each) return null;
  } else if (whereX) {
    // "Create X 3/3 tokens, where X is …": the count
    if (count !== 'X') return null;
    count = amountOf(whereX); if (!count) return null;
  }
  if (each) { count = eachAmountOf(each); if (!count) return null; }
  if (size == null && !tapped && olderReads(t)) return null;   // already read by the older readers
  if (size == null && !tapped && typeof count === 'number' && count === 1 && !each) return null;
  const base = baseToken(typeWords.trim(), withText);
  if (!base) return null;
  const eff = { ...base, amount: count, ...(tapped ? { tapped: true } : {}) };
  if (size != null) return { effects: [{ kind: 'b122B-token', token: { ...eff, amount: count }, size, fixedToughness: xt ? null : Number(ts) }], requirements: [] };
  return { effects: [{ ...eff, power: Number(ps), toughness: Number(ts) }], requirements: [] };
}

/** Applies a b122B effect. Returns true when it handled the effect. */
export function applyB122B(game, controllerId, effect, bindings, notes) {
  switch (effect.kind) {
    case 'b122B-token': {
      const size = Math.max(0, resolveAmount(game, controllerId, effect.size, bindings));
      const token = { ...effect.token, power: size, toughness: effect.fixedToughness != null ? effect.fixedToughness : size };
      notes.push(...applyEffects(game, controllerId, [token], bindings));
      return true;
    }
    case 'b122B-until-next': {
      const fx = effect.effects.map(e => e.kind === 'pump' ? { ...e, expires: 'your-next-turn' } : { ...e, expires: `turn-start:${controllerId}` });
      notes.push(...applyEffects(game, controllerId, fx, bindings));
      return true;
    }
    default: return false;
  }
}
