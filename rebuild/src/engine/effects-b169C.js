// Phase 14 batch 59 (agent C), third pass over by-hand cards (ranks ~9,000 and down). All code here; other files have only small hook lines.
//  - Madame Null: "you may pay life equal to its power. If you do, put that many +1/+1 counters on it." (ops.js pays the life; counters = life paid)
//  - Martha Jones: "<this creature> and up to one other target creature can't be blocked this turn."
//  - Mabel, Heir to Cragflame: "Create Cragflame, a legendary colorless Equipment artifact token with "…" and equip {2}."
//  - Unseal the Necropolis: "Each player mills three cards. Then you return up to two creature cards from your graveyard to your hand." (the milled cards are choices too)
//  - The Destined Black Mage: "<this> deals 1 damage to each opponent. If you have a full party, it deals 3 damage to each opponent instead."
//  - Red Hulk: "Put a +1/+1 counter on him. When you do, he deals damage equal to the number of +1/+1 counters on him to any other target."
import { locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const isSelfName = (name, sourceName) => { const full = String(sourceName || '').replace(/\u2019/g, "'"), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|card)$/i.test(name) || name === full || name === short); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB169C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Madame Null: pay life equal to the entering creature's power; if paid, that many +1/+1 counters on it.
  if (/^(?:you may )?pay life equal to its power\. if you do, put that many \+1\/\+1 counters on it\.?$/i.test(s))
    return done([{ kind: 'may-pay', cost: '', lifeCost: 0, lifeFrom: 'b169C-event-power', skip: 1 },
      { kind: 'counter', bind: 'eventCard', counter: '+1/+1', amount: { kind: 'binding', bind: 'mayPaidLife' } }]);

  // ---- Martha Jones: this creature and up to one other target creature can't be blocked this turn.
  if ((m = s.match(/^(.+?) and up to one other target creature can't be blocked this turn\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn("Up to one other target creature can't be blocked this turn.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'combat-restriction' || r.effects[0].restriction !== 'cant-be-blocked' || r.requirements.length !== 1 || !r.requirements[0].optional || !r.requirements[0].notSource) return null;
    return done([{ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked', expires: 'cleanup' }, ...r.effects], r.requirements);
  }

  // ---- Mabel: "Create <Name>, a legendary colorless Equipment artifact token with "<grant>" and equip {N}."
  if ((m = s.match(/^create ([A-Z][\w' -]*?), a legendary colorless equipment artifact token with ("[^"]+") and equip (\{\d+\})\.?$/i))) {
    const r = compileFn(`Create a colorless Equipment artifact token named ${m[1]} with ${m[2]} and equip ${m[3]}.`, { sourceName });
    const e = r.effects?.[0];
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || e.kind !== 'create-token' || e.amount !== 1 || e.name !== m[1] || e.typeLine !== 'Token Artifact — Equipment') return null;
    return done([{ ...e, typeLine: 'Legendary Token Artifact — Equipment' }]);
  }

  // ---- Unseal the Necropolis: each player mills N, then you return up to M <type> cards from YOUR graveyard (milled cards included) to your hand.
  if ((m = s.match(/^each player mills (a|one|two|three|four|five|six|seven|eight|nine|ten) cards?\. then you return up to (one|two|three|four) ((?:creature|land|artifact|enchantment|permanent|instant|sorcery)) cards? from your graveyard to your hand\.?$/i)) && NUM[m[1].toLowerCase()] && NUM[m[2].toLowerCase()]) {
    const n = NUM[m[1].toLowerCase()], k = NUM[m[2].toLowerCase()], type = m[3].toLowerCase();
    const r = compileFn(`Return up to ${m[2].toLowerCase()} target ${type} cards from your graveyard to your hand.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].max !== k || r.requirements[0].min) return null;
    return done([{ kind: 'mill', scope: 'each-player', amount: n }, r.effects[0]], [{ ...r.requirements[0], plusMill: n }]);
  }

  // ---- The Destined Black Mage: the "instead" rider with "it" for the source.
  if ((m = s.match(/^(.+?) deals (\w+) damage to each opponent\. if you have a full party, it deals (\w+) damage to each opponent instead\.?$/i)) && isSelfName(m[1], sourceName) && /^\d+$/.test(m[2]) && /^\d+$/.test(m[3])) {
    const r = compileFn(`${m[1]} deals ${m[2]} damage to each opponent. If you have a full party, ${m[1]} deals ${m[3]} damage to each opponent instead.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 4 || r.effects[0].kind !== 'condition' || r.effects[0].test !== 'b114-full-party' || r.effects[1].kind !== 'damage-each' || r.effects[3].kind !== 'damage-each') return null;
    return r;
  }

  // ---- Red Hulk: counter on this creature; if it was put, damage equal to its +1/+1 counters to any other target.
  if ((m = s.match(/^put a \+1\/\+1 counter on (.+?)\. when you do, (.+?) deals damage equal to the number of \+1\/\+1 counters on (.+?) to any other target\.?$/i))
    && (/^(?:him|her|it)$/i.test(m[1]) || isSelfName(m[1], sourceName)) && (/^(?:he|she|it)$/i.test(m[2]) || isSelfName(m[2], sourceName)) && (/^(?:him|her|it)$/i.test(m[3]) || isSelfName(m[3], sourceName))) {
    const r = compileFn('This creature deals 1 damage to any other target.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b115B-damage-other' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b169C-counter-then-damage', bind: r.effects[0].bind, sourceName }], r.requirements);
  }
  return null;
}

export function applyB169C(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b169C-counter-then-damage') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield: no counter is put on it, so it deals no damage.'); return true; }
    run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 },
      { kind: 'b115B-damage-other', amount: { kind: 'b101-source-counters', counter: '+1/+1' }, bind: effect.bind, sourceName: effect.sourceName }]);
    return true;
  }
  return false;
}
