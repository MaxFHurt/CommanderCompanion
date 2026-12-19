// Phase 14 batch 40 (agent B, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Ratadrabik of Urborg: "Create a token that's a copy of that creature, except it's not legendary and it's a 2/2 black Zombie in addition to its other colors and types."
//    (the dead creature is copied through copy-of; the rider then sets P/T, colour and subtype on the token)
//  - Astral Dragon: "Create two tokens that are copies of target noncreature permanent, except they're 3/3 Dragon creatures in addition to their other types, and they have flying."
//    (copy-token gets an `except.b150B` rider: copyRidersB150B)
//  - Fangs of Kalonia / Spectacular Showdown (also their overloaded "each" text): counter, then double those counters / goad the same creatures
//  - Teferi's Time Twist: the card returns at the next end step with an additional +1/+1 counter if it is a creature then
//  - Thousand-Faced Shadow: the copy token enters tapped and attacking
//  - Ilharg, the Raze-Boar: a creature card from your hand enters tapped and attacking, and returns to your hand at the next end step
//  - Sovereign Okinec Ahau: each creature you control whose power is above its base power gets that many +1/+1 counters
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C, catalogHelpers as H } from './effects.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4 };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const isType = w => CREATURE_TYPES.includes(w);

/** copy-token riders from effects.js: "except they're 3/3 Dragon creatures in addition to their other types, and they have flying". */
export function copyRidersB150B(r, typeLine, kw) {
  let tl = String(typeLine || 'Token');
  const [types, subs] = tl.split('—').map(x => x.trim());
  let nt = types || '';
  if (r.creature && !/\bCreature\b/.test(nt)) nt = `${nt} Creature`.trim();
  const st = [...new Set([...(subs ? subs.split(/\s+/) : []), ...(r.subtype ? [r.subtype] : [])])];
  tl = st.length ? `${nt.trim()} — ${st.join(' ')}` : nt.trim();
  for (const k of r.keywords || []) if (!kw.some(x => String(x).toLowerCase() === k.toLowerCase())) kw.push(k);
  return { typeLine: tl, power: r.power != null ? String(r.power) : undefined, toughness: r.toughness != null ? String(r.toughness) : undefined };
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB150B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const sl = s.toLowerCase();
  // --- Ratadrabik of Urborg
  if ((m = s.match(/^(?:you may )?create a token that'?s a copy of (that creature|it), except it'?s not legendary and it'?s an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) in addition to its other colors and types\.?$/i)) && isType(m[5])) {
    const a = compileFn(`Create a token that's a copy of ${m[1]}, except it's not legendary.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-of' || !a.effects[0].nonlegendary || a.requirements.length) return null;
    const ty = m[5];
    return done([a.effects[0], { kind: 'animate', bind: '__lastMade', power: m[2], toughness: m[3], addTypes: [], subtypes: [ty], keywords: [], colors: null, addColors: [COLOR[m[4].toLowerCase()]], expires: null }]);
  }
  // --- Astral Dragon
  if ((m = s.match(/^create (a|two|three) tokens? that (?:is a copy|are copies) of (target noncreature permanent), except (?:it'?s|they'?re) (?:an? )?(\d+)\/(\d+) ([A-Z][a-z]+) creatures? in addition to (?:its|their) other types, and (?:it has|they have) (flying)\.?$/i)) && isType(m[5])) {
    const a = compileFn(`Create a token that's a copy of ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-token' || a.requirements.length !== 1 || !a.requirements[0].bind || a.requirements[0].bind !== a.effects[0].bind) return null;
    const n = NUM[m[1].toLowerCase()];
    const copy = { ...a.effects[0], except: { ...(a.effects[0].except || {}), b150B: { creature: true, subtype: m[5], power: Number(m[3]), toughness: Number(m[4]), keywords: [m[6][0].toUpperCase() + m[6].slice(1).toLowerCase()] } } };
    return done(Array.from({ length: n }, () => ({ ...copy })), a.requirements);
  }
  // --- Fangs of Kalonia (+ its overloaded text)
  if ((m = s.match(/^put a (\+1\/\+1) counter on (target creature you control|each creature you control), then double the number of \+1\/\+1 counters on each creature that had a \+1\/\+1 counter put on it this way\.?$/i))) {
    const a = compileFn(`Put a +1/+1 counter on ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1) return null;
    const e = a.effects[0];
    if (/^target/i.test(m[2])) {
      if (e.kind !== 'counter' || a.requirements.length !== 1 || a.requirements[0].bind !== e.bind) return null;
      return done([e, { kind: 'b150B-double', bind: e.bind, counter: '+1/+1' }], a.requirements);
    }
    if (e.kind !== 'counter-each' || e.scope !== 'you' || e.filter !== 'creature' || a.requirements.length) return null;
    return done([e, { kind: 'b150B-double', scope: 'you', filter: 'creature', counter: '+1/+1' }]);
  }
  // --- Spectacular Showdown (+ its overloaded text)
  if ((m = s.match(/^put a double strike counter on (target creature|each creature), then goad each creature that had a double strike counter put on it this way\.?$/i))) {
    if (/^target/i.test(m[1])) {
      const a = compileFn('Put a double strike counter on target creature.', { sourceName });
      const e = a?.effects?.[0];
      if (!ok(a) || a.effects.length !== 1 || e.kind !== 'counter' || a.requirements.length !== 1 || a.requirements[0].bind !== e.bind) return null;
      return done([e, { kind: 'goad', bind: e.bind }], a.requirements);
    }
    return done([{ kind: 'counter-each', scope: 'all', filter: 'creature', counter: 'double strike', amount: 1 }, { kind: 'b150B-goad-all' }]);
  }
  // --- Teferi's Time Twist
  if (/^exile target permanent you control\. return that card to the battlefield under its owner'?s control at the beginning of the next end step\. if it enters as a creature, it enters with an additional \+1\/\+1 counter on it\.?$/i.test(s)) {
    const a = compileFn('Exile target permanent you control. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.', { sourceName });
    const d = a?.effects?.[1];
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'exile' || d.kind !== 'delay' || d.effects.length !== 1 || d.effects[0].kind !== 'return-ids') return null;
    return done([a.effects[0], { ...d, effects: [...d.effects, { kind: 'b150B-counter-if-creature' }] }], a.requirements);
  }
  // --- Thousand-Faced Shadow
  if ((m = s.match(/^(if it'?s attacking, )?create a token that'?s a copy of another target attacking creature\. the token enters tapped and attacking\.?$/i))) {
    const a = compileFn("Create a token that's a copy of another target attacking creature.", { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'copy-token' || a.requirements.length !== 1 || a.requirements[0].bind !== e.bind || a.requirements[0].scope !== 'target attacking creature') return null;
    return done([...(m[1] ? [{ kind: 'condition', test: 'b113-ref-state', state: 'attacking', bind: 'sourceId', skip: 2 }] : []), { ...e, tapped: true }, { kind: 'b150B-attack-last' }], a.requirements);   // "if it's attacking": the Shadow itself
  }
  // --- Ilharg, the Raze-Boar
  if (/^(?:you may )?put a creature card from your hand onto the battlefield tapped and attacking\. return that creature to your hand at the beginning of the next end step\.?$/i.test(s)) {
    return done([{ kind: 'b130C-hand-attack', bind: 'handCard0' }, { kind: 'b150B-return-moved-delay' }],
      [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: 'Creature', label: 'creature card to put onto the battlefield tapped and attacking' }]);
  }
  // --- Sovereign Okinec Ahau
  if (sl === "for each creature you control with power greater than that creature's base power, put a number of +1/+1 counters on that creature equal to the difference." || sl === "for each creature you control with power greater than that creature's base power, put a number of +1/+1 counters on that creature equal to the difference")
    return done([{ kind: 'b150B-okinec' }]);
  return null;
}

const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''));

/** Apply a b150B-* effect. Returns true when handled. */
export function applyB150B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b150B-double': {
      let rows = [];
      if (effect.bind) { const hit = locateCardInGame(game, H.resolveBoundId(effect, bindings)); if (hit && hit.zone === 'battlefield') rows = [hit.card]; }
      else for (const p of game.players || []) { if (p.eliminated || p.playerId !== controllerId) continue; rows = (p.deck?.battlefield || []).filter(c => H.cardMatchesFilter(game, c, effect.filter || 'creature')); }
      for (const c of rows) {
        const n = Number(c.counters?.[effect.counter] || 0);
        if (n <= 0) continue;
        H.addCounter(c, effect.counter, n);
        emit({ type: 'counter-added', targetId: c.instanceId, controllerId: c.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: effect.counter, amount: n });
        notes.push(`${definitionFor(game, c)?.name || 'A creature'} doubles its ${effect.counter} counters.`);
      }
      return true;
    }
    case 'b150B-goad-all': {
      let n = 0;
      for (const p of game.players || []) if (!p.eliminated) for (const c of p.deck?.battlefield || [])
        if (isCreature(game, c)) { c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` }]; n++; }
      notes.push(`${n} creature${n === 1 ? ' is' : 's are'} goaded.`);
      return true;
    }
    case 'b150B-counter-if-creature': {
      const id = bindings.__returned;
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') return true;
      if (isCreature(game, hit.card)) { H.addCounter(hit.card, '+1/+1', 1); notes.push(`${definitionFor(game, hit.card)?.name || 'It'} enters with an additional +1/+1 counter.`); }
      return true;
    }
    case 'b150B-attack-last': {
      const id = [...(bindings.lastCreated || [])].pop();
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') return true;
      enterAttackingB130C(game, controllerId, hit.card, bindings);
      notes.push('The token enters tapped and attacking.');
      return true;
    }
    case 'b150B-return-moved-delay': {
      // "Return that creature to your hand at the beginning of the next end step": only the creature just put onto the battlefield (nothing if none was).
      if (bindings.__notDone || !bindings.lastMoved?.length) return true;
      applyFx([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'bounce-ids', ids: [...bindings.lastMoved] }], requirements: [] }]);
      return true;
    }
    case 'b150B-okinec': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const rows = [];
      for (const c of me?.deck?.battlefield || []) {
        if (!isCreature(game, c)) continue;
        const d = definitionFor(game, c), base = Number(d?.power);
        if (!Number.isFinite(base)) continue;
        const diff = effectivePower(c, d, game) - base;
        if (diff > 0) rows.push([c, diff]);
      }
      for (const [c, diff] of rows) {
        H.addCounter(c, '+1/+1', diff);
        emit({ type: 'counter-added', targetId: c.instanceId, controllerId: c.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: '+1/+1', amount: diff });
        notes.push(`${definitionFor(game, c)?.name || 'A creature'} gets ${diff} +1/+1 counter${diff === 1 ? '' : 's'}.`);
      }
      return true;
    }
    default: return false;
  }
}
