// Phase 14 batch 34 (agent A): popular by-hand cards. All code here; effects.js has only hook lines.
//  - Crumble: "Destroy target artifact. It can't be regenerated. That artifact's controller gains life equal to its mana value."
//  - Support Mission: "Put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If … five or more quest counters …, instead put two +1/+1 counters …"
//  - Skull Raid: "Target opponent discards two cards. If fewer than two cards were discarded this way, you draw cards equal to the difference."
//  - Thought Distortion: "Target opponent reveals their hand. Exile all noncreature, nonland cards from that player's hand and graveyard."
//  - Revelation of Power: "Target creature gets +2/+2 until end of turn. If it has a counter on it, it also gains flying and lifelink until end of turn."
//  - Banewasp Affliction: "that creature's controller loses life equal to its toughness" (the creature that died / entered / attacked)
//  - Ravenous Necrotitan: "Sacrifice a creature unless an opponent has three or more poison counters."
//  - Arms Race: "You may put an artifact card from your hand onto the battlefield. That artifact gains haste. Sacrifice it at the beginning of the next end step."
//  - Bone Dancer: "you may put the top creature card of defending player's graveyard onto the battlefield under your control. If you do, this creature assigns no combat damage this turn."
//  - Ego Erasure: "Creatures target player controls get -2/-0 and lose all creature types until end of turn."
//  - Restore the Peace: "Return each creature that dealt damage this turn to its owner's hand." (noteB144A keeps the list)
//  - Petals of Insight: "Look at the top three cards of your library. You may put those cards on the bottom of your library in any order. If you do, return this spell to its owner's hand. Otherwise, draw three cards."
//  - Hazezon Tamar: "Create X 1/1 … tokens at the beginning of your next upkeep, where X is the number of lands you control at that time."
//  - Holistic Wisdom: "Return target card from your graveyard to your hand if it shares a card type with the card exiled as a cost." (ops.js keeps costExiledTypeLine)
//  - Eliminate the Impossible: "… If any of them are suspected, they're no longer suspected."
//  - Morgue Burst: "Return target creature card from your graveyard to your hand. SELF deals damage to any target equal to the power of the card returned this way."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const cardType = d => String(d?.typeLine || '').split('—')[0];

export function wholeB144A(text, compileFn, sourceName = 'This card') {
  // a keyword line above the effect ("Changeling" on Ego Erasure) is not part of the effect
  const lines = String(text || '').split('\n').map(norm).filter(Boolean);
  const s0 = lines.length > 1 && lines.slice(0, -1).every(l => /^[A-Z][A-Za-z']*(?: [A-Za-z']+){0,2}$/.test(l)) ? lines[lines.length - 1] : norm(text);
  let m;
  if (!compileFn || !s0) return null;
  const short = String(sourceName || '').split(',')[0].trim();
  // The card's own name (or short name) read as "this spell" / "this permanent".
  const s = short && short.length > 2 ? s0.split(sourceName).join('this spell').split(short).join('this spell') : s0;

  // Crumble: "Destroy target artifact. It can't be regenerated. That artifact's controller gains life equal to its mana value."
  if ((m = s.match(/^destroy target (artifact|creature|enchantment|land|planeswalker)\. (it can't be regenerated\. )?that \1's controller (gains|loses) life equal to its (power|toughness|mana value)\.?$/i))) {
    const r = compileFn(`Destroy target ${m[1]}. ${m[2] || ''}Its controller ${m[3]} life equal to its ${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'remember-controller' || r.effects[1].kind !== 'destroy' || r.effects[2].kind !== 'life' || r.requirements.length !== 1) return null;
    return r;
  }

  // Support Mission: "Put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If this enchantment has five or more quest counters on it, instead put two +1/+1 counters on that creature."
  if ((m = s.match(/^put an? ([a-z]+) counter on (this (?:enchantment|artifact|creature|permanent))\. put a \+1\/\+1 counter on that creature\. if \2 has (one|two|three|four|five|six|\d+) or more \1 counters on it, instead put (two|three) \+1\/\+1 counters on that creature\.?$/i))) {
    const min = NUM[m[3].toLowerCase()] ?? Number(m[3]), more = NUM[m[4].toLowerCase()];
    const a = compileFn(`Put a ${m[1]} counter on ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.requirements.length || !(min >= 2) || !more) return null;
    return { effects: [a.effects[0], { kind: 'b144A-counters-instead', bind: 'thatCard', counter: m[1].toLowerCase(), min, amount: more }], requirements: [], unsupported: [], supported: true };
  }

  // Skull Raid: "Target opponent discards two cards. If fewer than two cards were discarded this way, you draw cards equal to the difference."
  if ((m = s.match(/^(target opponent discards (two|three) cards)\. if fewer than \2 cards were discarded this way, you draw cards equal to the difference\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'discard' || r.effects[0].amount !== NUM[m[2].toLowerCase()]) return null;
    return { effects: [...r.effects, { kind: 'b144A-draw-difference', n: r.effects[0].amount }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Thought Distortion: "Target opponent reveals their hand. Exile all noncreature, nonland cards from that player's hand and graveyard."
  if ((m = s.match(/^(?:this spell can't be countered\. )?target opponent reveals their hand\. exile all ((?:non[a-z]+(?:, | and |, and )?)+) cards from that player's hand and graveyard\.?$/i))) {
    const types = [...m[1].matchAll(/non([a-z]+)/gi)].map(x => x[1].toLowerCase());
    if (!types.length || types.some(t => !['creature', 'land', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker'].includes(t))) return null;
    const r = compileFn('Target opponent reveals their hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [...r.effects, { kind: 'b144A-exile-nontypes', playerBind: r.effects[0].playerBind, zones: ['hand', 'graveyard'], notTypes: types }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Revelation of Power: "Target creature gets +2/+2 until end of turn. If it has a counter on it, it also gains flying and lifelink until end of turn."
  if ((m = s.match(/^(target creature gets [+-]\d+\/[+-]\d+ until end of turn)\. if it has a counter on it, it also gains ((?:flying|lifelink|vigilance|trample|haste|reach|menace|deathtouch|first strike|indestructible)(?: and (?:flying|lifelink|vigilance|trample|haste|reach|menace|deathtouch|first strike|indestructible))?) until end of turn\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`Target creature gains ${m[2]} until end of turn.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'pump' || a.requirements.length !== 1 || !b.effects.length || b.effects.some(e => e.kind !== 'grant-keyword') || b.requirements.length !== 1) return null;
    const bind = a.effects[0].bind;
    return { effects: [a.effects[0], { kind: 'b144A-if-counter', bind, then: b.effects.map(e => ({ ...e, bind })) }], requirements: a.requirements, unsupported: [], supported: true };
  }

  // Morgue Burst: "Return target creature card from your graveyard to your hand. SELF deals damage to any target equal to the power of the card returned this way."
  if ((m = s.match(/^(return target creature card from your graveyard to your hand)\. this spell deals damage to (any target) equal to the power of the card returned this way\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`This spell deals 1 damage to ${m[2]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'damage' || b.requirements.length !== 1) return null;
    return { effects: [a.effects[0], { ...b.effects[0], amount: { kind: 'binding', bind: '__lastPower' } }], requirements: [...a.requirements, ...b.requirements], unsupported: [], supported: true };
  }

  // Banewasp Affliction: "that creature's controller loses life equal to its toughness" (the creature the trigger is about)
  if ((m = s.match(/^that creature's controller (loses|gains) life equal to its (power|toughness)\.?$/i)))
    return { effects: [{ kind: 'b144A-controller-life', stat: m[2].toLowerCase(), sign: /gains/i.test(m[1]) ? 1 : -1 }], requirements: [], unsupported: [], supported: true };

  // Ravenous Necrotitan: "Sacrifice a creature unless an opponent has three or more poison counters."
  if ((m = s.match(/^sacrifice (a|an) (creature|artifact|land|permanent|enchantment) unless an opponent has (one|two|three|four|five|six|ten|\d+) or more poison counters\.?$/i))) {
    const r = compileFn(`Sacrifice ${m[1]} ${m[2]}.`, { sourceName });
    const n = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }[m[3].toLowerCase()] ?? Number(m[3]);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many') return null;
    return { effects: [{ kind: 'b144A-unless-opp-poison', n, then: r.effects }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Arms Race: "You may put an artifact card from your hand onto the battlefield. That artifact gains haste. Sacrifice it at the beginning of the next end step."
  if ((m = s.match(/^you may put an artifact card from your hand onto the battlefield\. that artifact gains haste\. (sacrifice it at the beginning of the next end step)\.?$/i))) {
    const r = compileFn(`You may put an artifact card from your hand onto the battlefield. ${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'hand-to-battlefield-any' || r.effects[1].kind !== 'delay' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b144A-haste-chosen', bind: r.effects[0].bind }, r.effects[1]], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Bone Dancer: "you may put the top creature card of defending player's graveyard onto the battlefield under your control. If you do, this creature assigns no combat damage this turn."
  if ((m = s.match(/^you may put the top creature card of defending player's graveyard onto the battlefield under your control\. if you do, (?:this spell|this creature) assigns no combat damage this turn\.?$/i)))
    return { effects: [{ kind: 'b144A-reanimate-top', bind: 'mayDo0', then: [{ kind: 'no-combat-damage' }] }], requirements: [{ kind: 'yes-no', bind: 'mayDo0', label: "put the top creature card of defending player's graveyard onto the battlefield under your control?" }], unsupported: [], supported: true };

  // Ego Erasure: "Creatures target player controls get -2/-0 and lose all creature types until end of turn."
  if ((m = s.match(/^(creatures target player controls get [+-]\d+\/[+-]\d+) and lose all creature types until end of turn\.?$/i))) {
    const r = compileFn(`${m[1]} until end of turn.`, { sourceName });
    const p = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || p.kind !== 'pump-each' || !p.forPlayerBind || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [p, { kind: 'b144A-lose-types-each', playerBind: p.forPlayerBind }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Restore the Peace: "Return each creature that dealt damage this turn to its owner's hand."
  if (/^return each creature that dealt damage this turn to its owner's hand\.?$/i.test(s))
    return { effects: [{ kind: 'b144A-bounce-damagers' }], requirements: [], unsupported: [], supported: true };

  // Petals of Insight: look at the top N; you may put them on the bottom (then this spell returns to hand), otherwise draw N.
  if ((m = s.match(/^(look at the top (?:two|three|four|five) cards of your library)\. you may put those cards on the bottom of your library in any order\. if you do, return this spell to its owner's hand\. otherwise, draw (two|three|four|five) cards\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const d = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'dig' || (d.picks || []).length || r.requirements.length !== 1 || r.requirements[0].kind !== 'dig' || d.amount !== NUM[m[2].toLowerCase()]) return null;
    return { effects: [d, { kind: 'b144A-petals', bind: 'mayDo0', amount: d.amount }], requirements: [...r.requirements, { kind: 'yes-no', bind: 'mayDo0', label: 'put those cards on the bottom of your library (and return this spell to your hand)? If not, you draw them.' }], unsupported: [], supported: true };
  }

  // Hazezon Tamar: "Create X 1/1 Sand Warrior creature tokens that are red, green, and white at the beginning of your next upkeep, where X is the number of lands you control at that time."
  if ((m = s.match(/^[Cc]reate [Xx] (\d+\/\d+) ([A-Z][a-z]+(?: [A-Z][a-z]+)?) creature tokens that are ([a-z, ]+?) at the beginning of your next upkeep, where [Xx] is the number of (lands) you control at that time\.?$/))) {
    const r = compileFn(`At the beginning of your next upkeep, create X ${m[1]} ${m[3]} ${m[2]} creature tokens, where X is the number of ${m[4]} you control.`, { sourceName });
    const d = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'delay' || d.effects.length !== 2 || d.effects[0].kind !== 'set-x' || d.effects[1].kind !== 'create-token' || r.requirements.length !== 1 || r.requirements[0].kind !== 'number' || r.requirements[0].bind !== 'X') return null;
    return { effects: [{ ...d, effects: [d.effects[0], { ...d.effects[1], name: m[2] }] }], requirements: [], unsupported: [], supported: true };
  }

  // Holistic Wisdom: "Return target card from your graveyard to your hand if it shares a card type with the card exiled as a cost."
  if ((m = s.match(/^(return target card from your graveyard to your hand) if it shares a card type with the card exiled (?:as a cost|this way)\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b144A-return-if-shares-type', bind: r.effects[0].bind, then: r.effects }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Eliminate the Impossible: "Investigate. Creatures your opponents control get -2/-0 until end of turn. If any of them are suspected, they're no longer suspected."
  if ((m = s.match(/^(investigate\. creatures your opponents control get [+-]\d+\/[+-]\d+ until end of turn)\. if any of them are suspected, they're no longer suspected\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'create-token' || r.effects[1].kind !== 'pump-each' || r.effects[1].scope !== 'opponents' || r.requirements.length) return null;
    return { effects: [...r.effects, { kind: 'b144A-unsuspect-opponents' }], requirements: [], unsupported: [], supported: true };
  }

  return null;
}

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB144A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b144A-counters-instead': {
      // the "instead" count is read after this resolution's own counter was added to the source
      const src = locateCardInGame(game, bindings.sourceId);
      const n = Number(src?.card?.counters?.[effect.counter] || 0);
      const amount = n >= effect.min ? effect.amount : 1;
      const hit = locateCardInGame(game, bindings[effect.bind] || bindings.eventCard);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      notes.push(...applyFx([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount }]));
      return true;
    }
    case 'b144A-draw-difference': {
      const n = (bindings.__log || []).filter(e => e.type === 'discard').length;
      const diff = Math.max(0, effect.n - n);
      if (diff > 0) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: diff }]));
      else notes.push('Enough cards were discarded, so nothing is drawn.');
      return true;
    }
    case 'b144A-exile-nontypes': {
      const pid = bindings[effect.playerBind];
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No player was chosen.'); return true; }
      const ids = [];
      for (const z of effect.zones) for (const c of p.deck?.[z] || []) {
        const t = cardType(definitionFor(game, c));
        if (!effect.notTypes.some(x => new RegExp(`\\b${x}\\b`, 'i').test(t))) ids.push(c.instanceId);
      }
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? ' is' : 's are'} exiled from ${p.displayName}'s hand and graveyard.`);
      return true;
    }
    case 'b144A-if-counter': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      if (!Object.values(hit.card.counters || {}).some(v => Number(v) > 0)) { notes.push('It has no counter on it.'); return true; }
      notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b144A-controller-life': {
      const cardId = bindings.eventCard;
      const hit = cardId ? locateCardInGame(game, cardId) : null;
      let who = bindings.eventPlayer, amount = effect.stat === 'power' ? bindings.eventLast?.power : bindings.eventLast?.toughness;
      if (hit && hit.zone === 'battlefield') {   // it is still there (entered, attacked …): who controls it now and its current size
        const d = definitionFor(game, hit.card);
        who = hit.card.controllerId || hit.player?.playerId;
        if (amount == null) amount = effect.stat === 'power' ? effectivePower(hit.card, d, game) : effectiveToughness(hit.card, d, game);
      }
      if (!who || amount == null) { notes.push('The creature is not known, so nothing happens.'); return true; }
      notes.push(...applyFx([{ kind: 'life', scope: 'target', playerId: who, amount: Math.max(0, Number(amount)), deltaSign: effect.sign }]));
      return true;
    }
    case 'b144A-unless-opp-poison': {
      const hit = (game.players || []).find(p => !p.eliminated && p.playerId !== controllerId && Number(p.poison || 0) >= effect.n);
      if (hit) { notes.push(`${hit.displayName} has ${effect.n} or more poison counters, so nothing is sacrificed.`); return true; }
      notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b144A-haste-chosen': {
      const id = bindings[effect.bind];
      const hit = id ? locateCardInGame(game, Array.isArray(id) ? id[0] : id) : null;
      if (!hit || hit.zone !== 'battlefield') return true;   // nothing was put onto the battlefield
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: 'haste', enabled: true, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'It'} gains haste.`);
      return true;
    }
    case 'b144A-reanimate-top': {
      if (!bindings[effect.bind]) { notes.push('You choose not to.'); bindings.__notDone = true; return true; }
      const defender = (game.players || []).find(p => p.playerId === bindings.defendingPlayer);
      const top = defender ? [...(defender.deck?.graveyard || [])].reverse().find(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) : null;
      if (!top) { notes.push('There is no creature card in that graveyard.'); bindings.__notDone = true; return true; }
      bindings.__notDone = false;
      moveCard(game, top.instanceId, 'battlefield', { controllerId, onEvent: emit });
      notes.push(`${definitionFor(game, top)?.name || 'A creature card'} enters the battlefield under your control.`);
      notes.push(...applyFx(effect.then.map(e => ({ ...e, bind: e.bind || 'sourceId' }))));
      return true;
    }
    case 'b144A-lose-types-each': {
      const pid = bindings[effect.playerBind];
      let n = 0;
      for (const card of (game.players || []).flatMap(p => p.deck?.battlefield || [])) {
        const d = definitionFor(game, card);
        if ((card.controllerId || controllerId) !== pid || !/\bCreature\b/.test(String(d?.typeLine || '').split('—')[0])) continue;
        const right = String(d?.typeLine || '').split(/\s+—\s+/)[1] || '';
        const keep = right.split(/\s+/).filter(w => w && !CREATURE_TYPES.includes(w));   // land types and the like stay
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: keep, replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} lose${n === 1 ? 's' : ''} all creature types until end of turn.`);
      return true;
    }
    case 'b144A-bounce-damagers': {
      const L = game.b144Dealt && game.b144Dealt.turn === game.turnNumber ? game.b144Dealt.ids : [];
      const ids = L.filter(id => { const h = locateCardInGame(game, id); return h && h.zone === 'battlefield' && /\bCreature\b/.test(String(definitionFor(game, h.card)?.typeLine || '').split('—')[0]); });
      for (const id of ids) moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} that dealt damage this turn return${ids.length === 1 ? 's' : ''} to their owners' hands.`);
      return true;
    }
    case 'b144A-petals': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      if (!bindings[effect.bind]) { notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: effect.amount }])); return true; }
      const top = (me?.deck?.remainingLibrary || []).slice(0, effect.amount).map(c => c.instanceId);
      for (const id of top) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
      notes.push(`${me?.displayName || 'You'} put${top.length === 1 ? 's' : ''} ${top.length} card${top.length === 1 ? '' : 's'} on the bottom of the library.`);
      notes.push(...applyFx([{ kind: 'bounce', bind: 'sourceId' }]));
      return true;
    }
    case 'b144A-return-if-shares-type': {
      const TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Kindred', 'Tribal', 'Instant', 'Land', 'Planeswalker', 'Sorcery'];
      const exiled = String(bindings.costExiledTypeLine || '').split('—')[0];
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'graveyard') { notes.push('The target is no longer in the graveyard.'); return true; }
      const mine = String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0];
      const shares = TYPES.some(t => new RegExp(`\\b${t}\\b`).test(exiled) && new RegExp(`\\b${t}\\b`).test(mine));
      if (!shares) { notes.push('It shares no card type with the exiled card, so it stays in the graveyard.'); return true; }
      notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b144A-unsuspect-opponents': {
      let n = 0;
      for (const p of (game.players || []).filter(q => q.playerId !== controllerId)) for (const c of p.deck?.battlefield || []) {
        if (c.suspected && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) { delete c.suspected; n++; }
      }
      if (n) notes.push(`${n} creature${n === 1 ? ' is' : 's are'} no longer suspected.`);
      return true;
    }
    default: return false;
  }
}

/** Every event queued (triggers.js queueTriggers): which permanents dealt damage this turn (Restore the Peace). */
export function noteB144A(game, event) {
  if (!event || !event.sourceId || !(Number(event.amount) > 0)) return;
  if (!['damage-permanent', 'damage-player', 'combat-damage-creature', 'combat-damage-player'].includes(event.type)) return;
  const m = game.b144Dealt && game.b144Dealt.turn === game.turnNumber ? game.b144Dealt : (game.b144Dealt = { turn: game.turnNumber, ids: [] });
  if (!m.ids.includes(event.sourceId)) m.ids.push(event.sourceId);
}
