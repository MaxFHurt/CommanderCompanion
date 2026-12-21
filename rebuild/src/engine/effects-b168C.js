// Phase 14 batch 58 (agent C), third pass over by-hand cards (ranks ~7,300 and down). All code here; other files have only small hook lines.
//  - Paladin Danse, Steel Maverick: "Each creature you control that's an artifact or Human gains indestructible until end of turn."
//    (read as the two sets "Artifact creatures and Human creatures you control": a creature in either set)
//  - Kefnet the Mindful: "Draw a card, then you may return a land you control to its owner's hand." (yes/no first, then the pick)
//  - Deathbringer Regent: "if you cast it from your hand and there are five or more other creatures on the battlefield, destroy all other creatures."
import { locateCardInGame, definitionFor } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const PERM = 'land|creature|artifact|enchantment';

/** Whole-text reader: returns a compiled result or null. */
export function wholeB168C(text, compileFn) {
  const s = norm(text);
  let m;

  // ---- Paladin Danse: "Each creature you control that's an artifact or Human gains <keywords> until end of turn."
  if ((m = s.replace(/^Each /, 'each ').match(/^each creature you control that's (?:an? )?(artifact|enchantment|[A-Z][a-z]+) or (?:an? )?(artifact|enchantment|[A-Z][a-z]+) (gains? [a-z ,]+? until end of turn)\.?$/)) && m[1].toLowerCase() !== m[2].toLowerCase()) {
    const cap = w => w.charAt(0).toUpperCase() + w.slice(1);
    const r = compileFn(`${cap(m[1])} creatures and ${cap(m[2])} creatures you control ${m[3].replace(/^gains\b/, 'gain')}.`);
    if (!ok(r) || r.requirements.length || r.effects.some(e => e.kind !== 'grant-keyword-each' || e.scope !== 'you' || !/^b120B:/.test(e.filter))) return null;
    return r;
  }

  // ---- Kefnet the Mindful: "<plain steps>, then you may return a land you control to its owner's hand."
  if ((m = s.match(new RegExp(`^(draw (?:a|one|two|three) cards?), then you may return an? (${PERM}) you control to its owner's hand\\.?$`, 'i')))) {
    const r = compileFn(m[1] + '.');
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'draw' || r.effects[0].scope !== 'you') return null;
    const type = m[2].toLowerCase();
    return done([...r.effects, { kind: 'b168C-may-bounce', ynBind: 'mayBounceB168C', bind: 'bounceB168C' }],
      [{ kind: 'yes-no', bind: 'mayBounceB168C', label: `return ${/^[aeiou]/.test(type) ? 'an' : 'a'} ${type} you control to its owner's hand?` },
       { kind: 'choose-permanent', bind: 'bounceB168C', scope: `${type} you control`, label: `${/^[aeiou]/.test(type) ? 'an' : 'a'} ${type} you control to return to its owner's hand`, optional: true }]);
  }

  // ---- Deathbringer Regent: "[When this creature enters, ]if you cast it from your hand and there are N or more other creatures on the battlefield, destroy all other creatures."
  if ((m = s.match(/^(?:when this creature enters, )?if you cast it from your hand and there are (\w+) or more other creatures on the battlefield, destroy all other creatures\.?$/i)) && NUM[m[1].toLowerCase()]) {
    const r = compileFn('Destroy all other creatures.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'zone-each' || !r.effects[0].notSource || !r.effects[0].destroy || r.effects[0].filter !== 'creature') return null;
    return done([{ kind: 'b168C-wrath-if-hand', min: NUM[m[1].toLowerCase()], then: r.effects }]);
  }

  // ---- Mistbreath Elder: return another creature you control (mandatory when you have one); if you do, +1/+1 counter on this creature; otherwise you may return this creature
  if (/^return another creature you control to its owner's hand\. if you do, put a \+1\/\+1 counter on this creature\. otherwise, you may return this creature to its owner's hand\.?$/i.test(s))
    return done([{ kind: 'b168C-elder', bind: 'elderPickB168C', ynBind: 'elderSelfB168C' }],
      [{ kind: 'choose-permanent', bind: 'elderPickB168C', scope: 'creature you control', label: 'another creature you control to return to its owner\'s hand', notSource: true, optional: true },
       { kind: 'yes-no', bind: 'elderSelfB168C', label: 'Only if you control no other creature: return this creature to its owner\'s hand?' }]);
  return null;
}

export function applyB168C(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b168C-may-bounce') {
    if (!bindings[effect.ynBind]) { notes.push('You choose not to.'); return true; }
    if (!bindings[effect.bind]) { notes.push('You have nothing to return.'); return true; }
    notes.push(...run([{ kind: 'bounce', bind: effect.bind }]));
    return true;
  }
  if (effect.kind === 'b168C-elder') {
    const pick = bindings[effect.bind];
    const hit = pick ? locateCardInGame(game, pick) : null;
    if (hit && hit.zone === 'battlefield' && pick !== bindings.sourceId) {
      notes.push(...run([{ kind: 'bounce', bind: effect.bind }]));
      if (locateCardInGame(game, pick)?.zone === 'hand') notes.push(...run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]));
    } else if (bindings[effect.ynBind]) notes.push(...run([{ kind: 'bounce', bind: 'sourceId' }]));
    else notes.push('You keep this creature.');
    return true;
  }
  if (effect.kind === 'b168C-wrath-if-hand') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
    // "cast it from your hand": castFromZone is set when the spell is cast (a spell cast from elsewhere, or put in by an effect, does not count)
    const from = src ? (src.castFromZone || (src.wasCast ? 'hand' : null)) : null;
    if (from !== 'hand') { notes.push('It was not cast from your hand: nothing happens.'); return true; }
    const others = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')).length;
    if (others < effect.min) { notes.push(`There are only ${others} other creatures: nothing happens.`); return true; }
    notes.push(...run(effect.then));
    return true;
  }
  return false;
}
