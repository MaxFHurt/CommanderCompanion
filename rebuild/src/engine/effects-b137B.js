// Phase 14 batch 27 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Dragon Turtle: "Tap it and up to one target creature an opponent controls. They don't untap during their controllers' next untap steps."
//  - Ashling the Pilgrim: "... If this is the third time this ability has resolved this turn, remove all +1/+1 counters from SELF, and it deals that much damage to each creature and each player."
//    (the counters really removed are the damage; an older clause reading had dropped the removal)
//  - Zimone, All-Questioning: "if a land entered ... this turn and you control a prime number of lands, create Primo, ..., then put that many +1/+1 counters on it" (that many = lands you control)
//  - Jace, Ingenious Mind-Mage: "Gain control of up to three target creatures."
//  - Setzer, Wandering Gambler: "Create The Blackjack, a legendary 3/3 colorless Vehicle artifact token with flying and crew 2."
//  - Applied Geometry: "Create a token that's a copy of target non-Aura permanent you control, except it's a 0/0 Fractal creature in addition to its other types. Put six +1/+1 counters on it."
//  - Awakening of Vitu-Ghazi: "It becomes a legendary 0/0 Elemental creature with haste named Vitu-Ghazi. It's still a land." (overlay.js reads setName)
//  - Kick in the Door: "... can't be blocked by Walls this turn" (restriction 'b137B-not-blocked-by:Wall', read by rules.js validateBlock)
//  - Parallel Evolution: "For each creature token on the battlefield, its controller creates a token that's a copy of that creature."
//  - Elemental Spectacle ("Vivid —" label); Parallax Wave/Tide ("each player returns ... all cards they own exiled with it")
//  - Dovescape: "Counter that spell. That player creates X ... tokens ..., where X is the spell's mana value."
import { locateCardInGame, definitionFor, changeControl } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const clean = s => String(s || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

// ---- rewrite: Dovescape says "the spell's mana value" for the spell it just countered (the one the trigger is about) ----
export function rewriteB137B(text) {
  const s = String(text || '');
  if (/^counter that spell\. that player creates X [^.]*, where X is the spell's mana value\.?$/i.test(s.trim())) return s.replace(/the spell's mana value/i, "that spell's mana value");
  // Elemental Spectacle: "Vivid" is an ability word (no rules of its own); the sentence after it carries the whole rule.
  if (/^vivid\s+—\s+\S/i.test(s)) return s.replace(/^vivid\s+—\s+/i, '');
  // Parallax Wave / Parallax Tide: every card exiled with it goes back to its OWNER's battlefield, which is what "each player returns all cards they own" comes to.
  { const m = s.trim().match(/^each player returns to the battlefield all cards they own exiled with (it|this [a-z]+)\.?$/i); if (m) return `Return all cards exiled with ${m[1]} to the battlefield under their owners' control.`; }
  return text;
}

// ---- whole-text readers (several sentences, or an "if" that spans the effect) ----
export function wholeB137B(text, compileFn, opts = {}) {
  const s = clean(text);
  let m;
  // Dragon Turtle: tap the source and an optional opponent's creature; both stay tapped through their controllers' next untap steps.
  if (/^tap (?:it|this creature) and up to one target creature an opponent controls\. they don't untap during their controllers' next untap steps\.?$/i.test(s)) {
    const r = compileFn('Tap up to one target creature an opponent controls. It doesn\'t untap during its controller\'s next untap step.', opts);
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 2 || r.effects[0].kind !== 'tap' || r.effects[1].kind !== 'skip-untap') return null;
    return { effects: [{ kind: 'tap', bind: 'sourceId' }, { kind: 'skip-untap', bind: 'sourceId' }, ...r.effects], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Ashling the Pilgrim.
  const sn = opts.sourceName ? s.split(opts.sourceName).join('this creature') : s;
  if ((m = sn.match(/^put a \+1\/\+1 counter on this creature\. if this is the (second|third|fourth) time this ability has resolved this turn, remove all \+1\/\+1 counters from this creature, and it deals that much damage to each creature and each player\.?$/i))) {
    const cond = compileFn(`If this is the ${m[1].toLowerCase()} time this ability has resolved this turn, draw a card.`, opts);
    if (!ok(cond) || cond.effects[0].kind !== 'condition' || cond.effects[0].test !== 'b114-ability-count') return null;
    return { effects: [{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }, { ...cond.effects[0], skip: 1 }, { kind: 'b137B-remove-all-damage', counter: '+1/+1', sourceName: opts.sourceName || 'This creature' }], requirements: [], unsupported: [], supported: true };
  }
  // Zimone, All-Questioning.
  if ((m = s.match(/^if (a land entered the battlefield under your control this turn) and you control a prime number of lands, (create [A-Z][^,]+, the [A-Z][a-z]+, a legendary 0\/0 [a-z]+ and [a-z]+ [A-Z][a-z]+ creature token), then put that many \+1\/\+1 counters on it\.?$/i))) {
    const c1 = compileFn(`If ${m[1]} and you control a prime number of lands, draw a card.`, opts), tok = compileFn(`${m[2]}.`, opts);
    if (!ok(c1) || c1.effects.length !== 2 || c1.effects[0].kind !== 'condition' || c1.effects[0].test !== 'b114-and' || !ok(tok) || tok.effects.length !== 1 || tok.effects[0].kind !== 'create-token' || tok.requirements.length) return null;
    return { effects: [{ ...c1.effects[0], skip: 2 }, tok.effects[0], { kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: { kind: 'count', zone: 'battlefield', filter: 'land' } }], requirements: [], unsupported: [], supported: true };
  }
  // Applied Geometry: the copy has base 0/0 and is also a Fractal creature (the older reading dropped the "except" and put the counters on the wrong object).
  if (/^create a token that's a copy of target non-aura permanent you control, except it's a 0\/0 fractal creature in addition to its other types\. put six \+1\/\+1 counters on it\.?$/i.test(s)) {
    const r = compileFn("Create a token that's a copy of target non-Aura permanent you control.", opts);
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 1 || r.effects[0].kind !== 'copy-token') return null;
    return { effects: [{ ...r.effects[0], setPower: 0, setToughness: 0 }, { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: ['Creature'], subtypes: ['Fractal'], keywords: [], colors: null, expires: null, typeOnly: true }, { kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: 6 }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Awakening of Vitu-Ghazi: counters, then the land becomes a named legendary creature for good (it stays a land). overlay.js reads setName.
  if ((m = s.match(/^(put (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) \+1\/\+1 counters? on target land you control)\. it becomes a legendary (\d+)\/(\d+) ([A-Z][a-z]+) creature with (haste|vigilance|trample|flying|reach|menace) named ([A-Z][A-Za-z' -]+)\. it's still a land\.?$/i))) {
    const r = compileFn(`${m[1]}.`, opts);
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 1 || r.effects[0].kind !== 'counter') return null;
    return { effects: [r.effects[0], { kind: 'b137B-become', bind: r.effects[0].bind, power: m[2], toughness: m[3], subtype: m[4], keyword: m[5][0].toUpperCase() + m[5].slice(1), name: m[6] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Kick in the Door: +1/+1 counter, haste, can't be blocked by Walls (a combat restriction rules.js reads), then venture.
  if ((m = s.match(/^(put a \+1\/\+1 counter on target creature)\. that creature gains haste until end of turn and can't be blocked by walls this turn\.(?: (venture into the dungeon)\.?)?$/i))) {
    const r = compileFn(`${m[1]}. That creature gains haste until end of turn.`, opts), v = m[2] ? compileFn('Venture into the dungeon.', opts) : { supported: true, effects: [], requirements: [], unsupported: [] };
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 2 || r.effects[0].kind !== 'counter' || r.effects[1].kind !== 'grant-keyword' || r.effects[1].bind !== r.effects[0].bind || !v.supported || (m[2] && v.effects.length !== 1)) return null;
    return { effects: [...r.effects, { kind: 'combat-restriction', bind: r.effects[0].bind, restriction: 'b137B-not-blocked-by:Wall', expires: 'cleanup' }, ...v.effects], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Parallel Evolution: every creature token on the battlefield, whoever controls it, is copied for its controller.
  if (/^for each creature token on the battlefield, its controller creates a token that's a copy of that creature\.?$/i.test(s))
    return { effects: [{ kind: 'b137B-copy-each-token' }], requirements: [], unsupported: [], supported: true };
  return null;
}

// ---- single clauses ----
export const QUICK_B137B = /^(?:gain control of (?:up to )?(?:two|three|four|five) target creatures$|create (?:the )?[A-Z][A-Za-z' ]+, a legendary \d+\/\d+ colorless [A-Z][a-z]+ artifact token)/i;
export function compileB137B(c, compileFn, sourceName = 'This card', reqCount = 0) {
  const t = clean(c).replace(/\.$/, '');
  let m;
  // "Gain control of up to three target creatures." (Jace, Ingenious Mind-Mage): every chosen creature changes control for good.
  if ((m = t.match(/^gain control of (up to )?(two|three|four|five) target creatures$/i))) {
    const n = NUM[m[2].toLowerCase()], bind = `multi${reqCount}`;
    return { effects: [{ kind: 'b137B-gain-control-many', bind }], requirements: [{ kind: 'multi-target', bind, scope: 'target creatures', min: m[1] ? 0 : n, max: n, label: `Choose ${m[1] ? 'up to ' : ''}${n} creatures` }] };
  }
  // "Create The Blackjack, a legendary 3/3 colorless Vehicle artifact token with flying and crew 2." (Setzer): the unnamed Vehicle token, renamed and legendary.
  if ((m = t.match(/^create ((?:The )?[A-Z][A-Za-z']+(?: [A-Z][A-Za-z']+)*), a legendary (\d+\/\d+ colorless [A-Z][a-z]+ artifact token(?: with [a-z0-9 ]+)?)$/i))) {
    const r = compileFn(`Create a ${m[2]}.`, { sourceName });
    const e = r.effects[0];
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || e.kind !== 'create-token' || !/^Token Artifact — [A-Z][a-z]+$/.test(e.typeLine || '') || e.amount !== 1) return null;
    return { effects: [{ ...e, name: m[1], typeLine: e.typeLine.replace(/^Token Artifact/, 'Legendary Token Artifact') }], requirements: [] };
  }
  return null;
}

/** rules.js validateBlock: "can't be blocked by Walls" (a creature-type restriction set by a spell for the turn). */
export function typeBlockedB137B(attacker, blockerDef) {
  for (const e of attacker?.temporaryEffects || []) {
    const m = e?.kind === 'combat-restriction' && String(e.restriction || '').match(/^b137B-not-blocked-by:([A-Za-z]+)$/);
    if (m && new RegExp(`\\b${m[1]}\\b`, 'i').test(String(blockerDef?.typeLine || '').split('—').slice(1).join('—'))) return `This attacker cannot be blocked by a ${m[1]}.`;
  }
  return null;
}

// ---- conditions ----
export function parseConditionB137B(t0) {
  const t = String(t0 || '').trim().replace(/\.$/, '');
  if (/^you control a prime number of lands$/i.test(t)) return { test: 'b137B-prime', filter: 'land', iv: true };
  return null;
}
export function conditionHoldsB137B(game, controllerId, effect) {
  if (effect.test !== 'b137B-prime') return undefined;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const n = (me?.deck?.battlefield || []).filter(c => /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).length;
  return isPrime(n);
}

// ---- apply ----
export function applyB137B(game, controllerId, effect, bindings, notes, emit, applyFx, runAs) {
  const nameOf = c => definitionFor(game, c)?.name || 'A creature';
  switch (effect.kind) {
    case 'b137B-gain-control-many': {
      const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
      if (!ids.length) { notes.push('No creature was chosen.'); return true; }
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') { notes.push('A chosen creature is no longer on the battlefield.'); continue; }
        changeControl(game, id, controllerId, { untilEndOfTurn: false, bindings });
        notes.push(`${nameOf(hit.card)} changes control.`);
      }
      return true;
    }
    case 'b137B-remove-all-damage': {
      const hit = locateCardInGame(game, bindings.sourceId);
      const n = hit && hit.zone === 'battlefield' ? Number(hit.card.counters?.[effect.counter] || 0) : 0;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
      if (n > 0) { delete hit.card.counters[effect.counter]; notes.push(`${nameOf(hit.card)} loses all its ${effect.counter} counters (${n}).`); }
      if (n > 0) notes.push(...applyFx([{ kind: 'damage-each', amount: n, filter: 'creature', creatures: 'all', players: 'all', sourceName: effect.sourceName }]));
      return true;
    }
    case 'b137B-become': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That land is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Legendary', 'Creature'], subtypes: [effect.subtype], keywords: [effect.keyword], colors: null, power: effect.power, toughness: effect.toughness, setName: effect.name }];
      notes.push(`${effect.name} is now a legendary ${effect.power}/${effect.toughness} ${effect.subtype} creature land.`);
      return true;
    }
    case 'b137B-copy-each-token': {
      // the set is fixed before any copy is made, so the new tokens are not copied again
      const ids = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.token && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) ids.push({ id: c.instanceId, pid: c.controllerId || p.playerId });
      for (const { id, pid } of ids) runAs(pid, [{ kind: 'copy-token', targetId: id }], { ...bindings });
      notes.push(ids.length ? `${ids.length} creature token${ids.length === 1 ? ' is' : 's are'} copied.` : 'There are no creature tokens.');
      return true;
    }
    default:
      return false;
  }
}
