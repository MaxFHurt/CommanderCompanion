// Phase 14 batch 8 (agent C): die-roll RESULT TABLES ("Roll a d20." then "1—9 | …", "10—19 | …", "20 | …"; "1 or 2 — …").
//
// The table lines are folded onto the line that rolls (foldDieTablesB118C, used wherever oracle text is parsed into abilities):
//   "When this creature enters, roll a d20.¦1-9¦Create a 1/1 red Goblin creature token.¦10-19¦Create two …"
// compileEffectText sees the "¦" and calls compileDieTableB118C: the part before the roll (if any) is compiled as it is, then
// the roll, then one 'b118C-die-table' effect whose rows each hold their own compiled effects; only the row matching the result runs.
// Left by hand (the table is not folded, so abilities.js keeps those cards by hand): a roll with a modifier ("and add …", "ignore the
// lower roll", "for each player"), rows that do not cover 1..sides exactly, rows that need their own choices, and loyalty brackets.
const SEP = '¦';
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const NUM = n => ({ 1: 'a', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' })[n];
const SIDES = { four: 4, six: 6, eight: 8, ten: 10, twelve: 12, twenty: 20 };
const ROLL_END = /\broll (?:a d(\d+)|an? (four|six|eight|ten|twelve|twenty|\d+)-sided die)\.?$/i;
const ROW = /^(\d+)(?:\s*(?:[—–-]|or)\s*(\d+)|(\+)|\s+or (less|more))?\s*(?:\||—)\s*(.+)$/i;
const sidesOf = m => m[1] ? Number(m[1]) : (SIDES[m[2].toLowerCase()] || Number(m[2]));

/** Rows of a table in the lines after `lines[i]`: [{lo, hi, text}] and how many lines they take, or null. */
function readRows(lines, i, sides) {
  const rows = []; let j = i + 1;
  for (; j < lines.length; j++) {
    const m = lines[j].trim().match(ROW); if (!m) break;
    let lo = Number(m[1]), hi = m[2] ? Number(m[2]) : lo;
    if (m[3] || (m[4] || '').toLowerCase() === 'more') hi = sides;
    else if ((m[4] || '').toLowerCase() === 'less') { hi = lo; lo = 1; }
    let text = m[5].replace(/\s*\([^()]*\)/g, '').replace(/^[A-Z][\w' ]*! — /, '').trim();
    if (!text || /[:¦]/.test(text)) return null;
    rows.push({ lo, hi, text });
  }
  if (rows.length < 2) return null;
  let next = 1;
  for (const r of rows) { if (r.lo !== next || r.hi < r.lo || r.hi > sides) return null; next = r.hi + 1; }
  return next === sides + 1 ? { rows, used: j - i - 1 } : null;
}

/** Oracle text with each readable die table folded onto its rolling line (other text is returned unchanged). */
export function foldDieTablesB118C(text) {
  const s = String(text || '');
  if (!/\broll /i.test(s) || !/\n\s*\d+[^\n]*[|—]/.test(s)) return s;
  const lines = s.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().replace(/\s*\([^()]*\)\s*$/, '').match(ROLL_END);
    const t = m && readRows(lines, i, sidesOf(m));
    // A search is read on its own by abilities.js (kind 'search'), which would drop the table: those stay by hand.
    if (t && !/\band (?:add|subtract|ignore)\b|search your library/i.test(lines[i]) && !t.rows.some(r => /search your library/i.test(r.text))) { out.push(lines[i].trim() + SEP + t.rows.map(r => `${r.lo}-${r.hi}${SEP}${r.text}`).join(SEP)); i += t.used; }
    else out.push(lines[i]);
  }
  return out.join('\n');
}

/** True when a table line of this oracle text is still unfolded (an unread table). */
export const hasUnreadDieTableB118C = text => /(?:^|\n)\d+(?:\s*(?:[–-]|or)\s*\d+)?\s*(?:—|\|)/.test(foldDieTablesB118C(text));

export function compileDieTableB118C(text, compile) {
  const fail = () => ({ effects: [], requirements: [], unsupported: [String(text)], supported: false });
  const parts = String(text).split(SEP);
  const m = parts[0].trim().match(/^(.*?)(?:,\s*then\s+|,\s*|\s+then\s+|\.\s+|\s+)?(roll (?:a d(\d+)|an? (?:four|six|eight|ten|twelve|twenty|\d+)-sided die))\.?$/i);
  if (!m || parts.length < 5 || parts.length % 2 !== 1) return fail();
  const sides = sidesOf([null, m[3], (m[2].match(/an? (\w+)-sided/i) || [])[1]]);
  const prefixText = m[1].trim().replace(/[.,]$/, '');
  let prefix = { effects: [], requirements: [] };
  if (prefixText) { prefix = compile(`${prefixText}.`, {}); if (!prefix.supported || !prefix.effects.length) return fail(); }
  const rows = [], first = parts[2];
  for (let k = 1; k < parts.length; k += 2) {
    const [lo, hi] = parts[k].split('-').map(Number);
    let rowText = parts[k + 1];
    // "Create two of those tokens." (Swarming Goblins) repeats the first row's token
    const mt = rowText.match(/^Create (two|three|four|five|a|an|one) of those tokens?\.?$/i), base = first.match(/^Create (?:a|an|one) (.+? tokens?)\.?$/i);
    if (mt) { if (!base) return fail(); const n = WORDS[mt[1].toLowerCase()]; rowText = `Create ${NUM(n)} ${base[1].replace(/ token$/, n > 1 ? ' tokens' : ' token')}.`; }
    const ctx = prefixText ? `${prefixText}. ${rowText}` : rowText;
    const c = compile(ctx, {});
    if (!c.supported || c.effects.some(e => e.kind === 'attach')) return fail();   // "attach this Equipment to it": the new token is not bound (Goblin Morningstar)
    if (!c.supported) return fail();
    // b132A: "Exile target creature, then roll a d20. … Its controller creates …": the controller is remembered before the exile, so the prefix takes that step too (Contraband Livestock)
    if (c.effects[0]?.kind === 'remember-controller' && prefix.effects[0]?.kind !== 'remember-controller' && prefix.effects.length && prefix.effects.some(e => e.bind === c.effects[0].bind)) prefix = { ...prefix, effects: [c.effects[0], ...prefix.effects] };
    const same = prefix.effects.every((e, x) => JSON.stringify(e) === JSON.stringify(c.effects[x]));
    if (!same || c.requirements.length !== prefix.requirements.length || c.effects.length <= prefix.effects.length && !(!prefixText && c.effects.length)) return fail();
    rows.push({ lo, hi, effects: c.effects.slice(prefix.effects.length), text: rowText });
  }
  return { effects: [...prefix.effects, { kind: 'roll-die', sides }, { kind: 'b118C-die-table', rows }], requirements: prefix.requirements, unsupported: [], supported: true };
}

export function applyDieTableB118C(game, controllerId, effect, bindings, notes, run) {
  const r = Number(bindings.dieResult), row = (effect.rows || []).find(x => r >= x.lo && r <= x.hi);
  if (!row) { notes.push('No result row applies to that roll.'); return; }
  run(row.effects);
}
