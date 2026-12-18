// Phase 14 batch 24 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "… where X is the amount of {E} you have." (Razorfield Ripper): read as the energy counters you have.
//  - "Target player discards all the cards in their hand, then draws that many cards." (Collective Defiance)
//  - "Target player draws X cards plus an additional card for each time they've cast a commander from the command zone this game." (Commander's Insight)
//  - "Exile up to one target creature you control without flying. Return it … with a flying counter on it at the beginning of the next end step." (Salvation Swan)
//  - "Tap all untapped creatures that player controls that didn't attack this turn. This artifact deals damage to the player equal to the number of creatures tapped this way." (Angel's Trumpet)
//  - "Put a hone counter on Sting for each creature target opponent controls." (the short name of a legendary Equipment)
//  - "Each equipped attacking creature gains double strike until end of turn." (Dain Ironfoot)
//  - "Choose target opponent. You get an amount of {E} equal to the number of nonbasic lands that player controls." (The Motherlode)
//  - "Draw two cards. Then you may discard two cards. When you do, … deals X damage to each creature, where X is the greatest mana value among cards discarded this way." (Ill-Timed Explosion)
//  - "Until end of turn, whenever a creature you control [with power N or less] deals combat damage to a player, draw a card." (Subira), and the
//    "… to a player or planeswalker this turn" form (Flitterwing Nuisance): read by the b128C watcher (effects-b128C.js, parseWatch).
import { locateCardInGame, definitionFor, cardMatchesFilter, setTapped, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';
import { commanderCastsB116A } from './effects-b116A.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES134 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KEYWORDS = new Set(['double strike', 'first strike', 'deathtouch', 'lifelink', 'trample', 'vigilance', 'haste', 'flying', 'menace', 'reach', 'indestructible', 'hexproof']);

export const QUICK_B134A = /the amount of \{E\} you have|^put (?:an?|\w+) [a-z]+ counters? on [A-Z][\w'’-]* for each |^until end of turn, whenever an? creature you control (?:with power \d+ or less )?deals combat damage to a player, |^each equipped attacking creature gains [a-z ]+ until end of turn$|^create an? [a-z ]+ tokens? for each creature that crewed it this turn$|^if they attacked you and\/or a planeswalker you control, |^put it into (?:your|its owner's) library (?:second|third|fourth|fifth|sixth|seventh) from the top$|^each opponent sacrifices an? nonland permanent(?: of their choice)?$/i;

/** One sentence. */
export function compileB134A(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Razorfield Ripper: "{E}" counted as the energy counters the player has.
  if (compileFn && /the amount of \{E\} you have/i.test(t)) {
    const r = compileFn(`${t.replace(/the amount of \{E\} you have/gi, 'the number of energy counters you have')}.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Sting, Bilbo's Sword: "Sting" is the Equipment itself.
  if (compileFn && (m = t.match(/^put (an?|\w+) ([a-z]+) counters? on ([A-Z][\w'’-]*) for each (.+)$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!full.includes(',') || short !== m[3]) return null;
    const r = compileFn(`Put ${m[1]} ${m[2]} counter on this permanent for each ${m[4]}.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Subira: the duration in front is the same as "this turn" behind.
  if (compileFn && (m = t.match(/^until end of turn, whenever (an? creature you control (?:with power \d+ or less )?deals combat damage to a player), (.+)$/i))) {
    const r = compileFn(`Whenever ${m[1]} this turn, ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b128C-watch') return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  // Luxurious Locomotive: one token for each creature that crewed this Vehicle this turn.
  if (compileFn && (m = t.match(/^(create an? [a-z ]+? tokens?) for each creature that crewed it this turn$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length || r.effects[0].amount !== 1) return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b134A-crewed' } }], requirements: [] };
  }
  // Ever-Watching Threshold: some attacker went at me or a planeswalker I control (an attack's defender is its player).
  if (compileFn && (m = t.match(/^if they attacked you and\/or a planeswalker you control, (.+)$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.some(e => e.kind === 'condition')) return null;
    return { effects: [{ kind: 'condition', test: 'b134A-attacked-me', iv: true, skip: r.effects.length }, ...r.effects], requirements: r.requirements };
  }
  // Enigma Sphinx, Gandalf the White Rider: the card itself (it is in the graveyard when this resolves) goes back, a set number of cards down.
  if ((m = t.match(/^put it into (?:your|its owner's) library (second|third|fourth|fifth|sixth|seventh) from the top$/i)))
    return { effects: [{ kind: 'to-library', bind: 'eventCard', position: 'nth', nth: { second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7 }[m[1].toLowerCase()] }], requirements: [] };
  // Shard of the Void Dragon: the older sacrifice reading with a "nonland permanent" filter (the filter exists in cardMatchesFilter).
  if (compileFn && /^each opponent sacrifices an? nonland permanent(?: of their choice)?$/i.test(t)) {
    const r = compileFn('Each opponent sacrifices a permanent.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'card-selection') return null;
    return { effects: [{ ...r.effects[0], filter: 'nonland permanent' }], requirements: [{ ...r.requirements[0], filter: 'nonland permanent', label: 'Choose a nonland permanent to sacrifice' }] };
  }
  // Dain Ironfoot: the attacking creatures that have an Equipment attached.
  if ((m = t.match(/^each equipped attacking creature gains ([a-z ]+) until end of turn$/i)) && KEYWORDS.has(m[1].toLowerCase()))
    return { effects: [{ kind: 'b134A-equipped-attackers', keyword: m[1].toLowerCase() }], requirements: [] };
  return null;
}

/** Whole text. */
export function wholeB134A(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Collective Defiance
  if (compileFn && /^target player discards all the cards in their hand, then draws that many cards\.?$/i.test(s)) {
    const r = compileFn('Target player discards their hand, then draws that many cards.', {});
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'discard-hand' || r.effects[1].kind !== 'draw' || r.requirements.length !== 1) return null;
    return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
  }
  // Commander's Insight: X (chosen as the spell is cast) plus one for each time that player cast a commander from the command zone.
  if (/^target player draws X cards plus an additional card for each time they'?ve cast a commander from the command zone this game\.?$/i.test(s))
    return { effects: [{ kind: 'b134A-draw-commander', bind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }], unsupported: [], supported: true };
  // Salvation Swan
  if (compileFn && /^exile up to one target creature you control without flying\. return it to the battlefield under its owner's control with a flying counter on it at the beginning of the next end step\.?$/i.test(s)) {
    const r = compileFn('Exile up to one target creature you control without flying.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1 || !r.requirements[0].optional) return null;
    return { effects: [r.effects[0], { kind: 'b134A-return-counter', bind: r.effects[0].bind, counter: 'flying' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Angel's Trumpet: "that player" is the player whose end step it is.
  if (/^tap all untapped creatures that player controls that didn'?t attack this turn\. (?:this artifact|SELFNAME|[A-Z][^.]*?) deals damage to the player equal to the number of creatures tapped this way\.?$/i.test(s))
    return { effects: [{ kind: 'b134A-trumpet' }], requirements: [], unsupported: [], supported: true };
  // The Motherlode, Excavator
  if (compileFn && /^choose target opponent\. you get an amount of \{E\} equal to the number of nonbasic lands that player controls\.?$/i.test(s)) {
    const r = compileFn('Target opponent loses 1 life.', {});
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [{ kind: 'b134A-energy-nonbasic', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Ill-Timed Explosion: the "When you do" is the same as "If you do" for a "you may discard".
  if (compileFn && (m = s.match(/^draw two cards\. then you may discard two cards\. when you do, (?:this spell|SELFNAME|[A-Z][^.]*?) deals X damage to each creature, where X is the greatest mana value among cards discarded this way\.?$/i))) {
    const r = compileFn('Draw two cards. Then you may discard two cards. If you do, draw a card.', {});
    if (!ok(r) || r.effects.length !== 5 || r.effects[4].kind !== 'draw' || r.effects[3].test !== 'done') return null;
    return { effects: [...r.effects.slice(0, 4), { kind: 'b134A-damage-greatest-discarded' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Visions of Ruin: the same instruction as Voracious Fell Beast, worded "For each artifact sacrificed this way, you create a Treasure token."
  if (compileFn && (m = s.match(/^(each opponent sacrifices an? (?:creature|artifact|land|permanent))\. for each (creature|artifact|land|permanent) sacrificed this way, you (create an? [A-Za-z0-9\/ ,-]+? tokens?)\.?$/i))) {
    const r = compileFn(`${m[1]}. ${m[3][0].toUpperCase()}${m[3].slice(1)} for each ${m[2].toLowerCase()} sacrificed this way.`, {});
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'sacrifice-many' || r.effects[1].kind !== 'create-token') return null;
    return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
  }
  // Adrestia: "if an Assassin crewed it this turn" covers the whole trigger, both sentences.
  if (compileFn && (m = s.match(/^if an? ([A-Za-z]+) crewed it this turn, draw a card\. (?:this vehicle|SELFNAME|[A-Z][^.]*?) becomes an? ([A-Za-z]+) in addition to its other types until end of turn\.?$/i)) && TYPES134.has(m[1].toLowerCase()) && m[1].toLowerCase() === m[2].toLowerCase()) {
    const r = compileFn(`This Vehicle becomes ${/^[aeiou]/i.test(m[2]) ? 'an' : 'a'} ${m[2]} in addition to its other types until end of turn.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length) return null;
    return { effects: [{ kind: 'condition', test: 'b134A-crewed-type', type: m[1].toLowerCase(), iv: true, skip: 2 }, { kind: 'draw', scope: 'you', amount: 1 }, r.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Katsumasa, the Animator: the chosen artifact becomes a creature with flying; only if it is not a Vehicle does it get base 1/1.
  if (compileFn && /^until end of turn, target noncreature artifact you control becomes an artifact creature and gains flying\. if it'?s not a vehicle, it has base power and toughness 1\/1 until end of turn\.?$/i.test(s)) {
    const tgt = compileFn('Target noncreature artifact you control becomes a 1/1 artifact creature until end of turn.', {});
    const base = compileFn("If it's not a Vehicle, it has base power and toughness 1/1 until end of turn.", {});
    if (!ok(tgt) || tgt.effects.length !== 1 || tgt.effects[0].kind !== 'animate' || tgt.requirements.length !== 1 || tgt.requirements[0].kind !== 'target' || tgt.effects[0].bind !== tgt.requirements[0].bind) return null;
    if (!ok(base) || base.effects.length !== 2 || base.effects[0].kind !== 'condition' || base.effects[0].test !== 'b113-ref-is' || !base.effects[0].not || base.effects[1].kind !== 'animate' || base.requirements.length) return null;
    const bind = tgt.requirements[0].bind;
    return { effects: [{ ...tgt.effects[0], power: null, toughness: null, addTypes: ['Creature'], keywords: ['Flying'] }, { ...base.effects[0], bind }, { ...base.effects[1], bind, addTypes: [] }], requirements: tgt.requirements, unsupported: [], supported: true };
  }
  // T-45 Power Armor: the keyword counter is the player's choice of three; it only goes on if the energy was paid.
  if (compileFn && (m = s.match(/^(?:you may )?pay \{E\}\. if you do, untap equipped creature, then put your choice of an? (menace|trample|lifelink|flying|vigilance|reach|haste|deathtouch|first strike|double strike|hexproof|indestructible), (?:an? )?(menace|trample|lifelink|flying|vigilance|reach|haste|deathtouch|first strike|double strike|hexproof|indestructible),? or (?:an? )?(menace|trample|lifelink|flying|vigilance|reach|haste|deathtouch|first strike|double strike|hexproof|indestructible) counter on it\.?$/i))) {
    const r = compileFn('You may pay {E}. If you do, untap equipped creature.', {});
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'may-pay' || r.effects[0].skip !== 1 || r.effects[1].kind !== 'untap' || r.effects[1].bind !== '__attached') return null;
    const opts = [m[1], m[2], m[3]].map(x => x.toLowerCase());
    return { effects: [{ ...r.effects[0], skip: 2 }, r.effects[1], { kind: 'b134A-choice-counter', bind: '__attached', choiceBind: 'kwB134A' }], requirements: [...r.requirements, { kind: 'choose-text', bind: 'kwB134A', options: opts.map(x => x[0].toUpperCase() + x.slice(1)), label: `Choose a counter: ${opts.slice(0, -1).join(', ')} or ${opts[2]}` }], unsupported: [], supported: true };
  }
  // Memory Worm: "that player" is the player the damage went to.
  if (compileFn && (m = s.match(/^((?:this creature|[A-Z][A-Za-z',-]*(?: [A-Za-z',-]+)*?) deals \d+ damage to target player)\. that player discards a card, then draws a card\.(?: ((?:put|create) [^.]+)\.?)?$/i))) {
    const dmg = compileFn(`${m[1]}.`, { sourceName: m[1].replace(/ deals .*$/i, '') });
    const dd = compileFn('Target player discards a card, then draws a card.', {});
    const tail = m[2] ? compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName: m[1].replace(/ deals .*$/i, '') }) : { supported: true, effects: [], requirements: [], unsupported: [] };
    if (!ok(dmg) || dmg.effects.length !== 1 || dmg.effects[0].kind !== 'damage' || dmg.requirements.length !== 1 || dmg.requirements[0].scope !== 'target player') return null;
    if (!ok(dd) || dd.effects.length !== 2 || dd.effects[0].kind !== 'discard' || dd.effects[1].kind !== 'draw' || dd.requirements.length !== 2 || dd.requirements[1].kind !== 'discard-cards') return null;
    if (!tail.supported || (tail.unsupported || []).length || (tail.requirements || []).length) return null;
    const tb = dmg.requirements[0].bind;
    return { effects: [dmg.effects[0], { ...dd.effects[0], bind: tb }, { ...dd.effects[1], bind: tb }, ...tail.effects], requirements: [dmg.requirements[0], { ...dd.requirements[1], playerBind: tb }], unsupported: [], supported: true };
  }
  // Syphon Flesh: "You create …" after the other players sacrificed (the Voracious Fell Beast reading).
  if (compileFn && (m = s.match(/^each (?:other player|opponent) sacrifices an? (creature|artifact|land|permanent)(?: of their choice)?\. you (create an? [A-Za-z0-9\/ ,-]+? tokens?) for each \1 sacrificed this way\.?$/i))) {
    const r = compileFn(`Each opponent sacrifices a ${m[1].toLowerCase()}. ${m[2][0].toUpperCase()}${m[2].slice(1)} for each ${m[1].toLowerCase()} sacrificed this way.`, {});
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'sacrifice-many' || r.effects[1].kind !== 'create-token') return null;
    return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
  }
  // Mists of Lorien: the chosen permanent and every other nonland permanent with its mana value (any controller) go back to their owners' hands.
  if (compileFn && /^return target nonland permanent and each other nonland permanent with the same mana value as that permanent to their owners' hands\.?$/i.test(s)) {
    const r = compileFn('Return target nonland permanent to its owner\'s hand.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b134A-bounce-same-mv', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Cauldron Haze: "any number of target creatures" gain the keyword.
  if (compileFn && (m = s.match(/^choose any number of target (creatures)\. each of those creatures gains? ([a-z]+(?: [a-z]+)?) until end of turn\.?$/i)) && KEYWORDS.has(m[2].toLowerCase()) || (m && /^persist$/i.test(m?.[2] || ''))) {
    const r = compileFn(`Any number of target creatures gain ${m[2].toLowerCase()} until end of turn.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'each-id' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
  }
  // Mind Funeral: reveal until the Nth card of a kind, then they all go to the graveyard.
  if (compileFn && (m = s.match(/^target (opponent|player) reveals cards from the top of their library until (two|three|four|five|six|seven|a|an) (land|nonland|creature|artifact|enchantment|instant|sorcery|planeswalker) cards? (?:is|are) revealed\. that player puts all cards revealed this way into their graveyard\.?$/i))) {
    const r = compileFn(`Target ${m[1].toLowerCase()} loses 1 life.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    const n = { a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }[m[2].toLowerCase()];
    return { effects: [{ kind: 'b134A-mill-until-n', bind: r.effects[0].bind, filter: m[3].toLowerCase(), n }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Kabira Evangel: the same "choose a color … protection from the chosen color" reading, for the creatures of one type.
  if (compileFn && (m = s.match(/^you may choose a color\. if you do, ([A-Za-z]+) you control gain protection from the chosen color until end of turn\.?$/i)) && /^allies$/i.test(m[1])) {
    const r = compileFn('You may choose a color. If you do, creatures you control gain protection from the chosen color until end of turn.', {});
    if (!ok(r) || r.effects.length !== 3 || r.effects[2].kind !== 'grant-keyword-each' || r.effects[2].filter !== 'creature') return null;
    return { effects: [r.effects[0], r.effects[1], { ...r.effects[2], filter: 'creature|anysub:Ally' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Prismari Pianist: one token, or more when the spell's mana value is high enough.
  if (compileFn && (m = s.match(/^(create an? [^.]+? creature token)\. if that spell'?s mana value is (\d+) or greater, create (two|three|four|five) of those tokens instead\.?$/i))) {
    const one = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, {});
    const lo = compileFn(`If that spell's mana value is ${Number(m[2]) - 1} or less, draw a card.`, {}), hi = compileFn(`If that spell's mana value is ${m[2]} or greater, draw a card.`, {});
    if (!ok(one) || one.effects.length !== 1 || one.effects[0].kind !== 'create-token' || one.requirements.length || !ok(lo) || lo.effects[0].kind !== 'condition' || lo.effects[0].test !== 'b113-ref-mv' || !ok(hi) || hi.effects[0].test !== 'b113-ref-mv') return null;
    const n = { two: 2, three: 3, four: 4, five: 5 }[m[3].toLowerCase()], tok = one.effects[0];
    return { effects: [lo.effects[0], tok, hi.effects[0], { ...tok, amount: n }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

const mvOf = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

/** Apply. Returns true when it handled the effect. */
export function applyB134A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b134A-draw-commander': {
      const pid = bindings[effect.bind] || controllerId;
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No player draws.'); return true; }
      const n = Math.max(0, Number(bindings.X ?? bindings.x ?? 0)) + commanderCastsB116A(game, pid);
      bindings.__b134Ap = pid;
      notes.push(...applyFx([{ kind: 'draw', scope: 'you', bind: '__b134Ap', amount: n }]));
      return true;
    }
    case 'b134A-return-counter': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'exile') { notes.push('No creature was exiled, so nothing comes back.'); return true; }
      game.delayedTriggers = [...(game.delayedTriggers || []), {
        id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'end-step', whose: 'any', sameTurn: true, afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'return-ids', ids: [id], yours: false, tapped: false }, { kind: 'counter', bind: '__returned', counter: effect.counter, amount: 1 }],
        requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: locateCardInGame(game, bindings.sourceId)?.card?.definitionId || null,
        sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name || 'Delayed effect',
      }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} will return at the beginning of the next end step with a ${effect.counter} counter.`);
      return true;
    }
    case 'b134A-trumpet': {
      const p = (game.players || []).find(q => q.playerId === bindings.eventPlayer);
      if (!p) { notes.push('No player whose end step it is.'); return true; }
      let n = 0;
      for (const c of p.deck?.battlefield || []) {
        if (c.tapped || c.attackedTurn === game.turnNumber || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        setTapped(c, true); n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} ${n === 1 ? 'is' : 'are'} tapped.`);
      if (n > 0) {
        bindings.__b134Ap = p.playerId;
        notes.push(...applyFx([{ kind: 'damage', amount: n, bind: '__b134Ap', sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name }]));
      }
      return true;
    }
    case 'b134A-equipped-attackers': {
      const ids = [];
      for (const p of game.players || [])
        for (const c of p.deck?.battlefield || []) {
          if (!c.attacking || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
          const equipped = (game.players || []).some(q => (q.deck?.battlefield || []).some(e => e.attachedTo === c.instanceId && /\bEquipment\b/.test(String(definitionFor(game, e)?.typeLine || ''))));
          if (equipped) ids.push(c.instanceId);
        }
      bindings.__b134Aeq = ids;
      notes.push(...applyFx([{ kind: 'grant-keyword-each', scope: 'all', onlyIds: '__b134Aeq', keyword: effect.keyword, expires: 'cleanup' }]));
      return true;
    }
    case 'b134A-energy-nonbasic': {
      const p = (game.players || []).find(q => q.playerId === bindings[effect.bind]);
      if (!p) { notes.push('No opponent was chosen.'); return true; }
      const n = (p.deck?.battlefield || []).filter(c => { const tl = String(definitionFor(game, c)?.typeLine || ''); return /\bLand\b/.test(tl) && !/\bBasic\b/.test(tl); }).length;
      if (n > 0) notes.push(...applyFx([{ kind: 'player-counter', counter: 'energy', amount: n }]));
      else notes.push(`${p.displayName} controls no nonbasic lands.`);
      return true;
    }
    case 'b134A-damage-greatest-discarded': {
      const ids = bindings.discardedCards || [];
      let x = 0;
      for (const id of ids) { const h = locateCardInGame(game, id); if (h) x = Math.max(x, mvOf(game, h.card)); }
      notes.push(`The greatest mana value among the discarded cards is ${x}.`);
      if (x > 0) notes.push(...applyFx([{ kind: 'set-x', amount: x }, { kind: 'damage-each', amount: 'X', filter: 'creature', creatures: 'all', players: null, sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name || 'This spell' }]));
      return true;
    }
    case 'b134A-bounce-same-mv': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const mv = mvOf(game, hit.card);
      const ids = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (/\bLand\b/.test(String(d?.typeLine || '').split('—')[0])) continue;
        if (c.instanceId === hit.card.instanceId || mvOf(game, c) === mv) ids.push(c.instanceId);
      }
      bindings.__b134Amv = ids;
      notes.push(...applyFx([{ kind: 'bounce-ids', ids }]));
      return true;
    }
    case 'b134A-mill-until-n': {
      const p = (game.players || []).find(q => q.playerId === bindings[effect.bind] && !q.eliminated);
      if (!p) { notes.push('No player was chosen.'); return true; }
      const mill = []; let seen = 0;
      for (const c of p.deck?.remainingLibrary || []) { mill.push(c); if (cardFitsWords(definitionFor(game, c), effect.filter) && ++seen >= effect.n) break; }
      for (const c of mill) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${p.displayName} reveals ${mill.length} card${mill.length === 1 ? '' : 's'} (${seen} of them ${effect.filter}) and puts them into their graveyard.`);
      return true;
    }
    case 'b134A-choice-counter': {
      const word = String(bindings[effect.choiceBind] || '').toLowerCase();
      if (!word) { notes.push('No counter was chosen.'); return true; }
      const id = [].concat(bindings[effect.bind] || locateCardInGame(game, bindings.sourceId)?.card?.attachedTo || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is no equipped creature to put the counter on.'); return true; }
      bindings.__b134Ac = id;
      notes.push(...applyFx([{ kind: 'counter', bind: '__b134Ac', counter: word, amount: 1 }]));
      return true;
    }
    default: return false;
  }
}

const crewIds = (game, bindings) => {
  const c = locateCardInGame(game, bindings.sourceId)?.card;
  return c?.crewedBy && c.crewedBy.turn === game.turnNumber ? c.crewedBy.ids || [] : [];
};

/** Amounts: the creatures that crewed this Vehicle this turn. */
export function amountB134A(game, controllerId, amount, bindings) {
  if (amount.kind === 'b134A-crewed') return crewIds(game, bindings).length;
  return 0;
}

/** Truth of a b134A condition, or undefined when the test is not ours (effects.js conditionHolds). */
export function conditionHoldsB134A(game, controllerId, effect, bindings) {
  if (effect.test === 'b134A-attacked-me') return (bindings.eventAttacks || []).some(a => a.defenderId === controllerId);
  if (effect.test !== 'b134A-crewed-type') return undefined;
  return crewIds(game, bindings).some(id => {
    const h = locateCardInGame(game, id);
    const tl = String(definitionFor(game, h?.card)?.typeLine || '');
    return !!h && (new RegExp(`\\b${effect.type}\\b`, 'i').test(tl) || (/\bChangeling\b/i.test(definitionFor(game, h.card)?.oracleText || '') && /\bCreature\b/.test(tl)));
  });
}
