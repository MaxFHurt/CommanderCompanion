// Phase 15 batch 48 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Minion Reflector: "create a token that's a copy of that creature, except it has haste and 'At the beginning of the end step, sacrifice this
//    permanent.'" = the copy with haste plus a delayed sacrifice of that token at the next end step (the same reading as "Sacrifice it at the
//    beginning of the next end step").
//  - Worzel, the Protector: "Create ten Scryb Sprites tokens." (a named predefined token: a 1/1 green Faerie creature with flying).
//  - Infernal Vessel: "if it wasn't a Demon, return it to the battlefield under its owner's control with two +1/+1 counters on it. It's a Demon in
//    addition to its other types." The guard reads the type line the creature had as it died (event typeLine); the return is the ordinary
//    return-ids with the counters set to N, followed by a permanent type addition (animate subtypeOnly).
//  - Infernal Vessel: "if it wasn't a Demon, return it to the battlefield under its owner's control with two +1/+1 counters on it. It's a Demon in
//    addition to its other types." The guard reads the type line the creature had as it died (event typeLine); the return is the ordinary
//    return-ids with the counters set to N, followed by a permanent type addition (animate subtypeOnly).
//  - Okoye / Maeve: "Whenever that creature attacks the monarch / one of your opponents this turn, …" are watchers (effects-b128C.js parseWatch).
import { locateCardInGame } from './effects.js';
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB158C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Minion Reflector ----
  if (/^create a token that's a copy of that creature, except it has haste and "At the beginning of the end step, sacrifice this (?:permanent|creature)\."$/i.test(s)) {
    const r = compileFn("Create a token that's a copy of that creature, except it has haste. Sacrifice it at the beginning of the next end step.", { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || r.requirements.length || e.length !== 2 || e[0].kind !== 'copy-of' || !e[0].haste || e[0].nonlegendary || e[1].kind !== 'delay' || e[1].effects?.length !== 1 || e[1].effects[0].kind !== 'sacrifice-ids') return null;
    return done(e);
  }
  // ---- Worzel, the Protector ----
  if ((m = s.match(/^create (two|three|four|five|six|seven|eight|nine|ten) Scryb Sprites tokens\.?$/i)))
    return done([{ kind: 'create-token', amount: NUM[m[1].toLowerCase()], power: 1, toughness: 1, name: 'Scryb Sprites', typeLine: 'Token Creature — Faerie', keywords: ['flying'], colors: ['G'] }]);
  // ---- Venerated Loxodon, Zephyr Singer: "Put a +1/+1 counter on each creature that convoked it." ----
  if ((m = s.match(/^put an? (\+1\/\+1|flying|first strike|double strike|deathtouch|lifelink|menace|reach|trample|vigilance|hexproof|indestructible) counter on each creature that convoked (?:it|this creature)\.?$/i)))
    return done([{ kind: 'b158C-convoked-counter', counter: m[1].toLowerCase() }]);
  // ---- Infernal Vessel ----
  if ((m = s.match(/^if it wasn't an? ([A-Z][a-z]+), return it to the battlefield under its owner's control with (a|one|two|three|four) \+1\/\+1 counters? on it\. it's an? \1 in addition to its other types\.?$/i))) {
    const n = /^(?:a|one)$/i.test(m[2]) ? 1 : NUM[m[2].toLowerCase()];
    const r = compileFn("Return that card to the battlefield under its owner's control with a +1/+1 counter on it.", { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || r.requirements.length || e.length !== 2 || e[0].kind !== 'return-ids' || e[1].kind !== 'counter' || e[1].bind !== '__returned') return null;
    return done([
      { kind: 'b158C-guard-not-type', type: m[1], skip: 3 },
      e[0], { ...e[1], amount: n },
      { kind: 'animate', bind: '__returned', power: null, toughness: null, addTypes: [], subtypes: [m[1]], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }
    ]);
  }
  return null;
}

/** Apply for the b158C-* kinds (effects.js dispatch line). */
export function applyB158C(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b158C-convoked-counter') {   // the creatures tapped for convoke when this permanent was cast (remembered on it as it entered), still on the battlefield
    const src = locateCardInGame(game, bindings.sourceId);
    const ids = (src?.card?.convokedB158C || []).filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
    if (!ids.length) notes.push('No creature convoked it.');
    for (const id of ids) { bindings.__b158Cid = id; run([{ kind: 'counter', bind: '__b158Cid', counter: effect.counter, amount: 1 }]); }
    return true;
  }
  if (effect.kind === 'b158C-guard-not-type') {   // "if it wasn't a <Type>": the type line it had as it died; when it was one, the next `skip` effects are skipped
    const was = new RegExp(`\\b${effect.type}\\b`, 'i').test(String(bindings.eventTypeLine || '').split('—').slice(1).join(' '));
    if (was) { bindings.skipEffects = effect.skip; notes.push(`It was a ${effect.type}: it does not return.`); }
    return true;
  }
  return false;
}
