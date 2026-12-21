// Phase 14 batch 60 (agent C), third pass over by-hand cards (ranks ~10,600 and down). All code here; other files have only small hook lines.
//  - Stoneshaker Shaman: "that player sacrifices an untapped land of their choice." (also tapped; "each opponent", "target opponent")
//  - Tymaret, Chosen from Death: "Exile up to two target cards from graveyards. You gain 1 life for each creature card exiled this way."
//  - Divergent Equation: "Return up to X target instant and/or sorcery cards from your graveyard to your hand." ("and/or" between two card types = either type)
//  - Bess, Soul Nourisher: "Each other creature you control with base power and toughness 1/1 gets +X/+X until end of turn, where X is the number of +1/+1 counters on <this>."
//    (filter condition 'b170c-basept:P/T' in cardMatchesFilter: the PRINTED power and toughness)
import { locateCardInGame, definitionFor } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const isSelfName = (name, sourceName) => { const full = String(sourceName || '').replace(/\u2019/g, "'"), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|card)$/i.test(name) || name === full || name === short); };
const CARD_TYPES = new Set(['creature', 'land', 'artifact', 'enchantment', 'planeswalker', 'instant', 'sorcery', 'battle']);

/** cardMatchesFilter condition 'b170c-basept:P/T': printed (base) power and toughness, ignoring pumps and counters. */
export function filterB170C(game, card, c) {
  if (c.startsWith('b170c-basept:')) {
    const d = definitionFor(game, card), [p, t] = c.slice(13).split('/');
    return !!d && /\bcreature\b/i.test(d.typeLine || '') && String(d.power) === p && String(d.toughness) === t;
  }
  return undefined;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB170C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Stoneshaker Shaman: "<that player | each opponent | target opponent> sacrifices an untapped (or tapped) land of their choice."
  if ((m = s.match(/^(that player|each opponent|target opponent) sacrifices an? (untapped|tapped) land of their choice\.?$/i))) {
    const r = compileFn(`${m[1]} sacrifices a land of their choice.`, { sourceName });
    const sac = (r.effects || []).filter(e => e.kind === 'sacrifice-many'), sel = (r.requirements || []).filter(q => q.kind === 'card-selection');
    if (!ok(r) || r.effects.length !== 1 || sac.length !== 1 || sel.length !== 1 || sac[0].filter !== 'land' || sel[0].filter !== 'land') return null;
    const f = `land|${m[2].toLowerCase()}`;
    return done([{ ...sac[0], filter: f }], r.requirements.map(q => (q.kind === 'card-selection' ? { ...q, filter: f, label: `Choose ${m[2].toLowerCase() === 'untapped' ? 'an' : 'a'} ${m[2].toLowerCase()} land to sacrifice` } : q)));
  }

  // ---- Tymaret: exile up to N target cards from graveyards; gain life for each <type> card exiled this way (counted from what was really exiled).
  if ((m = s.match(/^(exile up to (?:one|two|three|four) target cards? from (?:a graveyard|graveyards))\. you gain (a|one|two|three|\d+) life for each (creature|land|artifact|enchantment|instant|sorcery|planeswalker) card exiled this way\.?$/i)) && CARD_TYPES.has(m[3].toLowerCase())) {
    const per = NUM[m[2].toLowerCase()] ?? Number(m[2]);
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target' || !/graveyard/i.test(r.requirements[0].scope || '') || !(per > 0)) return null;
    return done([r.effects[0], { kind: 'b170C-gain-per-exiled', type: m[3].toLowerCase(), per }], r.requirements);
  }

  // ---- Bess: each other creature you control with base power and toughness P/T gets +X/+X until end of turn, where X is the number of +1/+1 counters on this creature.
  if ((m = s.match(/^(?:each other|other) creatures? you control with base power and toughness (\d+)\/(\d+) gets? \+x\/\+x until end of turn, where x is the number of \+1\/\+1 counters on (.+?)\.?$/i)) && isSelfName(m[3], sourceName)) {
    const r = compileFn('Other creatures you control get +X/+X until end of turn, where X is the number of +1/+1 counters on this creature.', { sourceName });
    const pe = (r.effects || []).find(e => e.kind === 'pump-each');
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || !pe || pe.filter !== 'creature' || !pe.exceptSource || pe.power !== '+X' || pe.toughness !== '+X') return null;
    return done(r.effects.map(e => (e === pe ? { ...e, filter: `creature|b170c-basept:${m[1]}/${m[2]}` } : e)));
  }

  // ---- Divergent Equation: "target instant and/or sorcery cards from your graveyard": each card is either type (the "or" reader knows it).
  if (/\b(?:instant|sorcery|creature|artifact|enchantment|land|planeswalker) and\/or (?:instant|sorcery|creature|artifact|enchantment|land|planeswalker) cards? (?:from|in) your graveyard\b/i.test(s)) {
    const t2 = s.replace(/\b(instant|sorcery|creature|artifact|enchantment|land|planeswalker) and\/or (instant|sorcery|creature|artifact|enchantment|land|planeswalker) (cards? (?:from|in) your graveyard)\b/gi, '$1 or $2 $3');
    if (t2 === s || /and\/or/i.test(t2)) return null;
    const r = compileFn(t2, { sourceName });
    if (!ok(r) || !r.requirements.some(q => q.kind === 'graveyard-multi' && /\bor\b/.test(q.filter || ''))) return null;
    return r;
  }
  return null;
}

export function applyB170C(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b170C-gain-per-exiled') {
    const rows = (bindings.movedThisWayCards || []).filter(r => !r.token && new RegExp(`\\b${effect.type}\\b`, 'i').test(String(r.typeLine || '').split('—')[0]));
    const n = rows.length * effect.per;
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
    else notes.push(`No ${effect.type} card was exiled: no life is gained.`);
    return true;
  }
  return false;
}
