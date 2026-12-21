// Phase 14 batch 58 (agent B), third pass over by-hand cards (ranks ~6,800 and down). All code here; other files have only small hook lines.
//  - Evie Frye / Narset of the Ancient Way: "Draw a card, then (you may) discard a card. When you discard a <type> card this way, <rest>"
//    (the comma form of "Draw a card. Then you may discard a card." did not read; "creature card this way" is a new test).
//  - Killer Service: "You may pay {2} and sacrifice a token. If you do, <rest>" (paid first, then the sacrifice; nothing follows unless both happened).
//  - Benefactor's Draught, Subira: "Until end of turn, whenever <event>, <effect>" is the same delayed watcher as "Whenever <event> this turn, <effect>" (b128C-watch): read as that.
//  - Occult Epiphany: "Draw X cards, then discard X cards. Create a <token> for each card type among cards discarded this way." (types over ALL cards discarded)
import { definitionFor, locateCardInGame } from './effects.js';
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const typesOf = d => TYPES.filter(t => new RegExp(`\\b${t}\\b`).test(String(d?.typeLine || '').split('—')[0]));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB168B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Evie Frye, Narset: loot (the "then you may discard" comma form) with a typed "When you discard a <type> card this way, …" ----
  if ((m = s.match(/^(draw (?:a card|\w+ cards)), then ((?:you may )?discard (?:a card|\w+ cards))\.( when you discard an? (?:creature|land|artifact|enchantment|instant|sorcery|planeswalker|nonland) card this way,.+)?$/i))) {
    const typed = m[3] && m[3].match(/^ when you discard an? (creature|land|artifact|enchantment|instant|sorcery|planeswalker|nonland) card this way,/i);
    const kind = typed ? typed[1].toLowerCase() : null;
    const may = /^you may/i.test(m[2]), cap = `${m[1][0].toUpperCase()}${m[1].slice(1)}`;
    let tail = null;
    if (m[3]) {
      // The rest is compiled alone (the older reader drops a leading "When you discard …" and would make it unconditional); the condition is ours.
      const rest = m[3].trim().replace(/^when you discard an? [a-z]+ card this way,\s*/i, '');
      const t = c(rest[0].toUpperCase() + rest.slice(1));
      if (!ok(t) || t.effects.some(e => e.kind === 'condition' && /discard/.test(e.test || ''))) return null;
      tail = { effects: [kind === 'nonland' ? { kind: 'condition', test: 'discarded-nonland', skip: t.effects.length } : { kind: 'condition', test: 'b168B-discarded-type', type: kind, skip: t.effects.length }, ...t.effects], requirements: t.requirements };
    }
    if (!may) {
      const r = c(`${cap}. Then ${m[2]}.`);
      if (!ok(r) || r.effects.length !== 2 || r.effects[1].kind !== 'discard' || !tail) return null;
      return done([...r.effects, ...tail.effects], [...r.requirements, ...tail.requirements]);
    }
    // "then you may discard": the yes-no and the discard, then the typed reflexive part (it only holds when a card was discarded)
    const r = c(`${cap}. Then ${m[2]}. If you do, draw a card.`);
    if (!ok(r) || r.effects.length !== 5 || r.effects[1].test !== 'chosen' || r.effects[2].kind !== 'discard' || r.effects[3].test !== 'done') return null;
    return done([r.effects[0], { ...r.effects[1], skip: 1 }, r.effects[2], ...(tail ? tail.effects : [])], [...r.requirements, ...(tail ? tail.requirements : [])]);
  }

  // ---- Killer Service: "You may pay {2} and sacrifice a token. If you do, …" ----
  if ((m = s.match(/^you may pay ((?:\{[^}]+\})+) and sacrifice (?:a|an) (token|creature|artifact|land|enchantment)\. if you do, (.+)$/i))) {
    const word = m[2].toLowerCase(), filter = word === 'token' ? 'permanent|token' : word;
    const r = c(`You may sacrifice a creature. If you do, ${m[3]}`);
    if (!ok(r) || r.effects.length < 4) return null;
    const [ch, sac, dn, ...rest] = r.effects;
    if (ch.kind !== 'condition' || ch.test !== 'chosen' || sac.kind !== 'sacrifice-many' || sac.filter !== 'creature' || dn.kind !== 'condition' || dn.test !== 'done') return null;
    const sel = r.requirements.find(q => q.kind === 'card-selection' && q.bind === sac.bind), yn = r.requirements.find(q => q.kind === 'yes-no' && q.bind === ch.bind);
    if (!sel || !yn) return null;
    const effects = [{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 2 + rest.length }, { ...sac, filter }, dn, ...rest];
    const requirements = r.requirements.filter(q => q !== yn).map(q => (q === sel ? { ...q, filter, label: `Choose ${word} to sacrifice` } : q));
    return done(effects, requirements);
  }

  // ---- Occult Epiphany: draw X, discard X, a token for each card type among the cards discarded ----
  if ((m = s.match(/^draw x cards, then discard x cards\. (create an? [^.]+? token[^.]*?) for each card type among cards discarded this way\.?$/i))) {
    const r = c(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`);
    const t = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || t.kind !== 'create-token' || t.amount !== 1) return null;
    return done([{ kind: 'draw', scope: 'you', amount: 'X' }, { kind: 'discard', scope: 'you', amount: 'X', cardsBind: 'discardCards0' }, { ...t, amount: { kind: 'b168B-discard-types' } }],
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'discard-cards', bind: 'discardCards0', scope: 'you', amount: 'X', plusDrawBind: 'X' }]);
  }

  // ---- "Until end of turn, whenever <event>, <effect>" = "Whenever <event> this turn, <effect>" (the watcher readers of batch 18 and later) ----
  if (/(?:^|[.•] ?)Until end of turn, whenever /i.test(s)) {
    const n = (s.match(/Until end of turn, whenever /gi) || []).length;
    const rw = s.replace(/(^|[.•] ?)Until end of turn, whenever ([^,]+?), /gi, (_, a, b) => `${a}Whenever ${b} this turn, `);
    if (rw !== s && !/Until end of turn, whenever /i.test(rw)) {
      const r = c(rw);
      if (ok(r) && r.effects.filter(e => e.kind === 'b128C-watch').length === n) return done(r.effects, r.requirements);
    }
  }
  return null;
}

/** Conditions: undefined when the effect is not ours. */
export function conditionHoldsB168B(game, controllerId, effect, bindings) {
  if (effect.test === 'b168B-discarded-type') {
    const id = (bindings.discardedCards || []).slice(-1)[0], h = id && locateCardInGame(game, id);
    return !!h && typesOf(definitionFor(game, h.card)).includes(effect.type[0].toUpperCase() + effect.type.slice(1));
  }
  return undefined;
}

/** Amounts: the number of different card types among every card discarded so far in this resolution. */
export function amountB168B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b168B-discard-types') {
    const seen = new Set();
    for (const id of bindings.discardedCards || []) { const h = locateCardInGame(game, id); if (h) for (const t of typesOf(definitionFor(game, h.card))) seen.add(t); }
    return seen.size;
  }
  return 0;
}
