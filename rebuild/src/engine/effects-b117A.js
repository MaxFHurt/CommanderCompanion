// Phase 14 batch 7, agent A: small one-sentence wordings (rules long tail). Hooked from effects.js next to the b114/b116 hooks.
//  - "each other player draws a card" (Words of Wisdom, Deadpool, Zenith Chronicler): every player but you (in a trigger: but the player who caused it).
//  - "Two target players each draw a card" (Gleaming Splendor): two different players.
//  - "Create thirteen tapped 2/2 black Zombie creature tokens": number words above ten.
//  - Mass wipes with a qualifier: "Destroy all Dragon creatures", "… creatures that entered this turn", "Exile all nonland permanents that
//    aren't legendary", "Destroy all creatures that aren't enchanted", "Return each nonland permanent that's not historic …",
//    "Return all creatures to their owners' hands except for Krakens, …" (filter conditions b117A-… read by cardMatchesFilter).
//  - "Double the power of target creature until end of turn" (Unleash Fury).
//  - "Destroy all creatures with power greater than target creature's power" (Fell the Mighty).
//  - "SELF deals 3 damage to each of your opponents and you gain 3 life" (Aurelia).
//  - "it / this creature can't be blocked this combat" (Ma Chao, Yuan Shao's Infantry, Canal Courier).
//  - "Untap one or two target creatures. They each get +2/+2 until end of turn" (Fancy Footwork, Join Forces, Synchronized Strike).
//  - "draw a card if you've gained 3 or more life this turn" (Haliya): "you've gained" read as "you gained".
//  - "Then discard a card unless you attacked this turn" (Chart a Course).
import { locateCardInGame, definitionFor, compileEffectText, cardMatchesFilter } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const TYPES = new Set(CREATURE_TYPES);
const NUM = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
const BIG = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
const nth = w => { const s = String(w).toLowerCase(); return /^\d+$/.test(s) ? Number(s) : ({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 })[s] ?? null; };
const SELF_RX = '(?:SELF|this (?:creature|permanent|enchantment|artifact))';

export const QUICK_B117A = new RegExp(`^(?:each other player draws ${NUM} cards?|two target players each draw ${NUM} cards?|create (?:${Object.keys(BIG).join('|')}) .+|destroy all [A-Z][a-z]+ creatures|destroy all creatures that entered (?:the battlefield )?this turn|(?:destroy|exile) all (?:nonland permanents|creatures) that aren't (?:legendary|enchanted)|return each nonland permanent that's not historic to its owner's hand|return all creatures to their owners' hands except for .+|double the power of target creature until end of turn|destroy all creatures with power greater than target creature's power|.{1,40}? deals \\w+ damage to each of your opponents and you gain \\w+ life|(?:it|${SELF_RX}) can'?t be blocked this combat|untap one or two target creatures|create that many \\d+\\/\\d+ .+|(?:you )?(?:draw cards|gain life) equal to the (?:power|toughness|mana value) of target (?:creature|artifact|permanent)(?: you control)?|double the power of (?:target creature you control|each [A-Z][a-z]+ you control) until end of turn|until end of turn, target creature gets [+-]\\d+\\/[+-]\\d+ for each .+ and gains [a-z ]+|for each opponent, tap up to one target creature that player controls|.{1,40}? deals \\w+ damage to each non-[A-Z][a-z]+ creature|.*\\byou've gained\\b.*|then discard ${NUM} cards? unless you attacked (?:with a creature )?this turn)\\.?$`, 'i');

/** One sentence. Returns {effects, requirements} or null. */
export function compileB117A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "Each other player draws a card." Done as each of those players, in turn.
  if ((m = t.match(new RegExp(`^each other player draws (${NUM}) cards?$`, 'i'))) && nth(m[1]) > 0)
    return { effects: [{ kind: 'b117A-each-other', effects: [{ kind: 'draw', scope: 'you', amount: nth(m[1]) }] }], requirements: [] };
  // "Two target players each draw a card." Two different players.
  if ((m = t.match(new RegExp(`^two target players each draw (${NUM}) cards?$`, 'i'))) && nth(m[1]) > 0) {
    const a = `player${reqCount}`, b = `player${reqCount + 1}`;
    return { effects: [{ kind: 'draw', scope: 'you', amount: nth(m[1]), bind: a }, { kind: 'draw', scope: 'you', amount: nth(m[1]), bind: b }],
      requirements: [{ kind: 'player', bind: a, scope: 'player', label: 'Target player' }, { kind: 'player', bind: b, scope: 'player', label: 'Another target player', excludeBind: a }] };
  }
  // "Create thirteen tapped 2/2 black Zombie creature tokens.": the number written out above ten is read as digits.
  if ((m = t.match(new RegExp(`^create (${Object.keys(BIG).join('|')}) (.+)$`, 'i')))) {
    const r = compileEffectText(`Create ${BIG[m[1].toLowerCase()]} ${m[2]}.`, { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // "Fiery Cannonade deals 2 damage to each non-Pirate creature." = "… to each creature", minus that creature type (a changeling is every type).
  if ((m = t.match(/^(.{1,40}?) deals (\w+) damage to each non-([A-Z][a-z]+) creature$/)) && TYPES.has(m[3])) {
    const r = compileEffectText(`${m[1]} deals ${m[2]} damage to each creature.`, { sourceName });
    const one = r.effects.length === 1 && r.effects[0].kind === 'damage-each' && r.effects[0].filter === 'creature' && !r.requirements.length;
    return r.supported && !r.unsupported.length && one ? { effects: [{ ...r.effects[0], filter: `creature|nonsub:${m[3]}` }], requirements: [] } : null;
  }
  // "For each opponent, tap up to one target creature that player controls." (Hammers of Moradin)
  if (/^for each opponent, tap up to one target creature that player controls$/i.test(t))
    return { effects: [{ kind: 'b117A-tap-picked', bind: `perOpponent${reqCount}` }], requirements: [{ kind: 'per-opponent-up-to-one', bind: `perOpponent${reqCount}`, filter: 'creature', label: 'Up to one creature for each opponent' }] };
  // "Until end of turn, target creature gets +1/+1 for each creature you control and gains trample." (Chorus of Might, King Harald's Revenge)
  if ((m = t.match(/^until end of turn, target creature gets ([+-]\d+\/[+-]\d+) for each (.+?) and gains ([a-z ]+)$/i))) {
    const r = compileEffectText(`Target creature gets ${m[1]} until end of turn for each ${m[2]} and gains ${m[3]} until end of turn.`, { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length === 3 && r.effects[0].kind === 'set-x' ? { effects: r.effects, requirements: r.requirements.map(q => ({ ...q, bind: q.bind.replace(/^target\d+$/, `target${reqCount}`) })).map(q => q) } : null;
  }
  // ---- mass wipes ----
  if ((m = t.match(/^[Dd]estroy all ([A-Z][a-z]+) creatures$/)) && TYPES.has(m[1]))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: `creature|anysub:${m[1]}`, to: 'graveyard', destroy: true }], requirements: [] };
  if (/^destroy all creatures that entered (?:the battlefield )?this turn$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'creature|entered', to: 'graveyard', destroy: true }], requirements: [] };
  if ((m = t.match(/^(destroy|exile) all (nonland permanents|creatures) that aren't (legendary|enchanted)$/i))) {
    const destroy = /^destroy/i.test(m[1]);
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: `${/^nonland/i.test(m[2]) ? 'nonland permanent' : 'creature'}|${/^legendary/i.test(m[3]) ? 'non:legendary' : 'b117a-unenchanted'}`, to: destroy ? 'graveyard' : 'exile', destroy }], requirements: [] };
  }
  if (/^return each nonland permanent that's not historic to its owner's hand$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'nonland permanent|b117a-nonhistoric', to: 'hand' }], requirements: [] };
  if ((m = t.match(/^return all creatures to their owners' hands except for (.+)$/i))) {
    const words = m[1].split(/,\s*(?:and )?|\s+and\s+/).map(x => x.trim()).filter(Boolean);
    const sing = words.map(w => (/uses$/.test(w) ? w.slice(0, -2) : /s$/.test(w) ? w.slice(0, -1) : null));
    if (!sing.length || sing.some(w => !w || !TYPES.has(w))) return null;
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: `creature|b117a-nonsubs:${sing.join(',')}`, to: 'hand' }], requirements: [] };
  }
  // "Double the power of target creature until end of turn."
  if ((m = t.match(/^double the power of (target creature(?: you control)?) until end of turn$/i)))
    return { effects: [{ kind: 'b117A-double-power', bind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: m[1].toLowerCase(), label: m[1].toLowerCase() }] };
  // "Double the power of each Dragon you control until end of turn." (Thrakkus the Butcher)
  if ((m = t.match(/^double the power of each ([A-Z][a-z]+) you control until end of turn$/i)) && TYPES.has(m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()))
    return { effects: [{ kind: 'b117A-double-power', each: `creature|anysub:${m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()}` }], requirements: [] };
  // "Draw cards equal to the power of target creature you control." / "You gain life equal to the toughness of target creature."
  if ((m = t.match(/^(?:you )?(draw cards|gain life) equal to the (power|toughness|mana value) of (target (?:creature|artifact|permanent)(?: you control)?)$/i))) {
    const bind = `target${reqCount}`, amount = { kind: 'b117A-stat', bind, stat: m[2].toLowerCase() };
    return { effects: [/^draw/i.test(m[1]) ? { kind: 'draw', scope: 'you', amount } : { kind: 'life', scope: 'you', amount, deltaSign: 1 }], requirements: [{ kind: 'target', bind, scope: m[3].toLowerCase(), label: m[3].toLowerCase() }] };
  }
  // "Create that many 1/1 green Insect creature tokens with flying and deathtouch." (Hornet Nest): the amount of the event that started this (as "draw that many cards").
  if ((m = t.match(/^create that many (\d+\/\d+ .+? creature tokens?(?: .+)?)$/i))) {   // creature tokens only: Treasure, Food and Clue (and "that many" after an excess-damage count) have their own readers
    const r = compileEffectText(`Create two ${m[1]}.`, { sourceName });
    return r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].amount === 2
      ? { effects: [{ ...r.effects[0], amount: { kind: 'binding', bind: 'thatMany' }, b117AFirst: true }], requirements: [] } : null;   // b117AFirst: effects.js leaves the card by hand unless this is the first instruction (an earlier one may have counted "that many")
  }
  // "Destroy all creatures with power greater than target creature's power."
  if (/^destroy all creatures with power greater than target creature's power$/i.test(t))
    return { effects: [{ kind: 'b117A-destroy-greater', bind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'target creature', label: 'target creature' }] };
  // "Aurelia deals 3 damage to each of your opponents and you gain 3 life."
  if ((m = t.match(new RegExp(`^(${SELF_RX}|.{1,40}?) deals (\\w+) damage to each of your opponents and you gain (\\w+) life$`, 'i')))) {
    const short = String(sourceName).split(',')[0];
    if (!(new RegExp(`^${SELF_RX}$`, 'i').test(m[1]) || m[1] === sourceName || m[1] === short) || nth(m[2]) == null || nth(m[3]) == null) return null;
    const a = compileEffectText(`${sourceName} deals ${nth(m[2])} damage to each opponent.`, { sourceName }), b = compileEffectText(`You gain ${nth(m[3])} life.`, { sourceName });
    return [a, b].every(x => x.supported && !x.unsupported.length && !x.requirements.length) ? { effects: [...a.effects, ...b.effects], requirements: [] } : null;
  }
  // "It can't be blocked this combat." (Ma Chao: the attacking creature of the trigger) / "This creature can't be blocked this combat."
  if ((m = t.match(new RegExp(`^(it|${SELF_RX}) can'?t be blocked this combat$`, 'i'))))
    return { effects: [{ kind: 'combat-restriction', bind: /^it$/i.test(m[1]) ? 'eventCard' : 'sourceId', restriction: 'cant-be-blocked', expires: 'cleanup' }], requirements: [] };
  // "you've gained" is "you gained".
  if (/\byou've gained\b/i.test(t)) {
    const r = compileEffectText(`${t.replace(/\byou've gained\b/gi, 'you gained')}.`, { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // "Then discard a card unless you attacked this turn." = "If you didn't attack this turn, discard a card."
  if ((m = t.match(new RegExp(`^then discard (${NUM}) cards? unless you attacked (?:with a creature )?this turn$`, 'i')))) {
    const n = nth(m[1]);
    const r = compileEffectText(`If you didn't attack this turn, discard ${n === 1 ? 'a card' : `${n} cards`}.`, { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** Two sentences that are one instruction. Returns {part, consumed} or null.
 *  "Untap one or two target creatures. They each get +2/+2 until end of turn." (one part: the targets are chosen once). */
export function compileSeqB117A(clauses, i) {
  const a = String(clauses[i] || '').trim().replace(/\.$/, ''), b = String(clauses[i + 1] || '').trim().replace(/\.$/, '');
  let m;
  if (/^untap (?:one or two|up to two) target creatures$/i.test(a) && (m = b.match(/^they each get ([+-]\d+)\/([+-]\d+) until end of turn$/i))) {
    const bind = 'multiB117A', min = /one or two/i.test(a) ? 1 : 0;
    return { consumed: 2, part: { effects: [{ kind: 'untap-many', bind }, { kind: 'pump-many', bind, power: Number(m[1]), toughness: Number(m[2]) }],
      requirements: [{ kind: 'multi-target', bind, scope: 'target creatures', min, max: 2, label: min ? 'Choose one or two creatures' : 'Choose up to 2 creatures' }], unsupported: [] } };
  }
  // "For each opponent, tap up to one target creature that player controls. Put a stun counter on each of those creatures." (Hapatra)
  // "… Each of those creatures doesn't untap during its controller's next untap step." (Juvenile Mist Dragon)
  if (/^for each opponent, tap up to one target creature that player controls$/i.test(a)) {
    const stun = /^put a stun counter on each of those creatures$/i.test(b), skip = /^each of those creatures doesn't untap during its controller's next untap step$/i.test(b);
    if (!stun && !skip) return null;
    const bind = 'perOpponentB117A';
    return { consumed: 2, part: { effects: [{ kind: 'b117A-tap-picked', bind, ...(stun ? { stun: true } : { skipUntap: true }) }],
      requirements: [{ kind: 'per-opponent-up-to-one', bind, filter: 'creature', label: 'Up to one creature for each opponent' }], unsupported: [] } };
  }
  return null;
}

/** cardMatchesFilter conditions "b117A-…". */
export function condB117A(game, card, d, c) {
  const type = String(d?.typeLine || '');
  if (c === 'b117a-unenchanted') return !(game.players || []).some(p => (p.deck?.battlefield || []).some(a => a.attachedTo === card.instanceId && /\bAura\b/.test(definitionFor(game, a)?.typeLine || '')));
  if (c === 'b117a-nonhistoric') return !/\b(?:Artifact|Legendary|Saga)\b/.test(type);
  if (c.startsWith('b117a-nonsubs:')) return !(/changeling/i.test(String(d?.oracleText || '')) || c.slice(14).split(',').some(w => new RegExp(`\\b${w}s?\\b`, 'i').test(type)));
  return false;
}

/** Effects of kind "b117A-…". `run(effects, playerId?)` plays ordinary effects (as that player) through the same resolution. */
export function applyB117A(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind === 'b117A-each-other') {
    const skip = bindings.eventPlayer || controllerId;
    for (const p of game.players.filter(q => !q.eliminated && q.playerId !== skip)) run(effect.effects, p.playerId);
    return;
  }
  if (effect.kind === 'b117A-tap-picked') {
    // The chosen creature of each opponent (a choice made before this resolved). One that has hexproof or shroud could not have been targeted: left alone.
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(Boolean);
    for (const cid of ids) {
      const h = locateCardInGame(game, cid);
      if (!h || h.zone !== 'battlefield') continue;
      const cd = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, cd, 'hexproof', game) || cardHasKeyword(h.card, cd, 'shroud', game)) { notes.push(`${cd?.name || 'That creature'} can't be targeted.`); continue; }
      bindings.__b117AOne = cid;
      run([{ kind: 'tap', bind: '__b117AOne' }, ...(effect.skipUntap ? [{ kind: 'skip-untap', bind: '__b117AOne' }] : [])]);
      if (effect.stun) { h.card.counters = h.card.counters || {}; h.card.counters.stun = Number(h.card.counters.stun || 0) + 1; notes.push(`${cd?.name || 'It'} gets a stun counter.`); }
    }
    return;
  }
  if (effect.kind === 'b117A-double-power' && effect.each) {
    for (const c of [...(game.players.find(q => q.playerId === controllerId)?.deck?.battlefield || [])]) {
      if (!cardMatchesFilter(game, c, effect.each)) continue;
      const cd = definitionFor(game, c);
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effectivePower(c, cd, game), toughness: 0, expires: 'cleanup' }];
      notes.push(`${cd?.name || 'It'} doubles its power until end of turn.`);
    }
    return;
  }
  const id = effect.bind && bindings[effect.bind], hit = id && locateCardInGame(game, id);
  if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return; }
  const d = definitionFor(game, hit.card), p = effectivePower(hit.card, d, game);
  if (effect.kind === 'b117A-double-power') {
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: p, toughness: 0, expires: 'cleanup' }];
    notes.push(`${d?.name || 'It'} doubles its power until end of turn.`);
    return;
  }
  if (effect.kind === 'b117A-destroy-greater') {
    const ids = [];
    for (const pl of game.players) for (const c of pl.deck?.battlefield || []) {
      const cd = definitionFor(game, c);
      if (/\bCreature\b/.test(cd?.typeLine || '') && effectivePower(c, cd, game) > p) ids.push(c.instanceId);
    }
    bindings.__b117AIds = ids;
    run([{ kind: 'destroy-many', bind: '__b117AIds' }]);
  }
}

/** One sentence that needs the instruction before it (`parts` = what the text compiled to so far). Returns a part or null.
 *  "Return target creature to its owner's hand. Create X 1/1 green Saproling creature tokens, where X is that creature's mana value."
 *  (Aether Mutation; Death Mutation and Artifact Mutation destroy it first): the mana value of the target, read after it moved (also Aura Mutation: enchantment). */
export function compilePriorB117A(clause, parts, sourceName) {
  const m = String(clause || '').trim().replace(/\.$/, '').match(/^create X (.+? tokens?), where X is that (creature|artifact|permanent|enchantment)'s mana value$/i);
  if (!m) return null;
  const last = [...parts].reverse().find(q => q?.effects?.length), eff = last?.effects?.[last.effects.length - 1], req = (last?.requirements || []).filter(q => q.kind === 'target');
  if (!eff || !/^(?:bounce|destroy)$/.test(eff.kind) || req.length !== 1 || eff.bind !== req[0].bind || (last.requirements || []).length !== 1) return null;
  const r = compileEffectText(`Create X ${m[1]}.`, { sourceName });
  if (!r.supported || r.unsupported.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 'X') return null;
  return { effects: [{ kind: 'set-x', amount: { kind: 'b117A-mv', bind: eff.bind } }, r.effects[0]], requirements: [], unsupported: [] };
}
/** The mana value of the card a binding names, wherever it is now (after it was destroyed or returned to a hand). */
export function mvB117A(game, id) {
  const hit = id && locateCardInGame(game, id), d = hit && definitionFor(game, hit.card);
  return d ? Math.max(0, Number(d.manaValue ?? d.cmc ?? 0) || 0) : 0;
}
/** "equal to the power / toughness / mana value of target creature": read as it resolves (0 if it is gone). */
export function statB117A(game, id, stat) {
  if (stat === 'mana value') return mvB117A(game, id);
  const hit = id && locateCardInGame(game, id), d = hit && definitionFor(game, hit.card);
  if (!d || hit.zone !== 'battlefield') return 0;
  return Math.max(0, stat === 'power' ? effectivePower(hit.card, d, game) : effectiveToughness(hit.card, d, game));
}
