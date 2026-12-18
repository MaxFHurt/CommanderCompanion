// Phase 14 batch 27 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Cut Propulsion (twice the power if it has flying)
//  - Grenzo, Dungeon Warden ({2}: bottom card to the graveyard, a creature with power <= Grenzo's power enters); Clowning Around (d6 vs Robots)
//  - Sorin, Solemn Visitor (+1: until your next turn)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { effectivePower, cardHasKeyword } from './combat.js';

const TYPES137 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const typesOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this creature$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };

export function wholeB137A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Cut Propulsion: damage to itself equal to its power, twice that much if it has flying (power and flying read as it resolves).
  if (compileFn && /^target creature deals damage to itself equal to its power\. if that creature has flying, it deals twice that much damage to itself instead\.?$/i.test(s)) {
    const r = compileFn('Target creature deals damage to itself equal to its power.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b137A-self-damage', bind: r.effects[0].bind, twiceFlying: true }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Grenzo: the bottom card of YOUR library; "its" power is Grenzo's current power.
  if ((m = s.match(/^put the bottom card of your library into your graveyard\. if it'?s a creature card with power less than or equal to (this creature|[A-Z][\w'’,-]*(?: [A-Za-z'’,-]+)*?)['’]s power, put it onto the battlefield\.?$/i)) && isSelfName(m[1], sourceName))
    return { effects: [{ kind: 'b137A-bottom-mill-put' }], requirements: [], unsupported: [], supported: true };
  // Clowning Around: two tokens, then a d6 compared with the number of Robots you control (the new ones count).
  if (compileFn && (m = s.match(/^(create two 1\/1 white Clown Robot artifact creature tokens), then roll a six-sided die\. if the result is equal to or less than the number of robots you control, (create a 1\/1 white Clown Robot artifact creature token)\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`${m[2]}.`, { sourceName });
    if (![a, b].every(ok) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'create-token' || b.effects[0].kind !== 'create-token' || a.requirements.length || b.requirements.length) return null;
    return { effects: [a.effects[0], { kind: 'roll-die', sides: 6 }, { kind: 'condition', test: 'b137A-die-le-subtype', subtype: 'Robot', skip: 1 }, b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Sorin, Solemn Visitor: "Until your next turn, creatures you control get +1/+0 and gain lifelink."
  if (compileFn && (m = s.match(/^until your next turn, creatures you control get \+(\d)\/\+(\d) and gain (lifelink|flying|vigilance|haste|first strike|deathtouch|trample)\.?$/i))) {
    const r = compileFn(`Creatures you control get +${m[1]}/+${m[2]} until end of turn. Creatures you control gain ${m[3]} until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'pump-each' || r.effects[1].kind !== 'grant-keyword-each' || r.effects.some(e => e.scope !== 'you' || e.filter !== 'creature')) return null;
    return { effects: [{ kind: 'b122B-until-next', effects: r.effects }], requirements: [], unsupported: [], supported: true };
  }
  // Call a Surprise Witness: "It's a Spirit in addition to its other types" after returning ONE card: it = the card that came back.
  if (compileFn && (m = s.match(/^(return target creature card [^.]*? from your graveyard to the battlefield\.(?: put an? (?:flying|\+1\/\+1) counter on it\.)?) it(?:'s| becomes) an? ([A-Z][a-z]+) in addition to its other types\.?$/i)) && TYPES137.has(m[2].toLowerCase())) {
    const r = compileFn(m[1], { sourceName });
    if (!ok(r) || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1 || r.effects.length > 2) return null;
    return { effects: [...r.effects, { kind: 'b137A-add-subtype', bind: '__lastMade', subtype: m[2][0].toUpperCase() + m[2].slice(1).toLowerCase() }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Duskana, the Rage Mother: a card for each creature you control whose printed (base) power and toughness are N/N.
  if ((m = s.match(/^draw a card for each creature you control with base power and toughness (\d+)\/(\d+)\.?$/i)))
    return { effects: [{ kind: 'b137A-draw-per-base-pt', power: Number(m[1]), toughness: Number(m[2]) }], requirements: [], unsupported: [], supported: true };
  // Territorial Aetherkite: two energy, then pay any number (1+) of them, and that much damage goes to each other creature.
  if ((m = s.match(/^you get \{E\}\{E\} \(two energy counters\)\. then you may pay one or more \{E\}\. when you do, (this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) deals that much damage to each other creature\.?$/i)) && isSelfName(m[1], sourceName) || (m = s.match(/^you get \{E\}\{E\}\. then you may pay one or more \{E\}\. when you do, (this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) deals that much damage to each other creature\.?$/i)) && isSelfName(m[1], sourceName))
    return { effects: [{ kind: 'player-counter', counter: 'energy', amount: 2 }, { kind: 'b137A-pay-energy-damage-others', bind: 'b137AEnergy', sourceName }], requirements: [{ kind: 'number', bind: 'b137AEnergy', label: 'How much {E} to pay? Each other creature is dealt that much damage (0 pays nothing).', min: 0, max: 99 }], unsupported: [], supported: true };
  // Winter Soldier: the returned card gets an extra +1/+1 counter only when it is of that creature type.
  if (compileFn && (m = s.match(/^(return target creature card with mana value less than or equal to [^.]*? power from your graveyard to the battlefield\.) if an? ([A-Z][a-z]+) enters this way, it enters with an additional \+1\/\+1 counter on it\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return { effects: [r.effects[0], { kind: 'b137A-typed-counter', bind: '__lastMade', subtype: m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(), counter: '+1/+1' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Realm-Scorcher Hellkite: four mana, each of a colour chosen as the trigger resolves; nothing is asked unless it was bargained.
  if (/^if (?:it|this creature) was bargained, add four mana in any combination of colors\.?$/i.test(s)) {
    const reqs = [0, 1, 2, 3].map(k => ({ kind: 'color', bind: `b137AMana${k}`, includeColorless: false, label: `mana color ${k + 1}`, onlyIf: { test: 'b49-bargained' } }));
    return { effects: [{ kind: 'condition', test: 'b49-bargained', iv: true, skip: 4 }, ...reqs.map(q => ({ kind: 'add-mana', amount: 1, color: null, colorBind: q.bind }))], requirements: reqs, unsupported: [], supported: true };
  }
  // Kytheon: "if Kytheon and at least two other creatures attacked this combat, <something>" (intervening if, read from this combat's attackers).
  if (compileFn && (m = s.match(/^if (this creature|[A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?) and at least (two|three|four) other creatures attacked this combat, (.+)$/i)) && isSelfName(m[1], sourceName)) {
    const body = compileFn(m[3].replace(/\b(exile|return|sacrifice) ([A-Z][\w'’-]*)\b/g, (x, v, n) => isSelfName(n, sourceName) ? `${v} this creature` : x), { sourceName });
    if (!ok(body) || body.requirements.length) return null;
    return { effects: [{ kind: 'condition', test: 'b137A-attacked-with-others', n: NUM[m[2].toLowerCase()], iv: true, skip: body.effects.length }, ...body.effects], requirements: [], unsupported: [], supported: true };
  }
  // All-Seeing Arbiter: -X/-0 where X is the number of different mana values among the cards in your graveyard (counted as it resolves).
  if (compileFn && /^target creature an opponent controls gets -x\/-0 until your next turn, where x is the number of different mana values among cards in your graveyard\.?$/i.test(s)) {
    const r = compileFn('Target creature an opponent controls gets -1/-0 until your next turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1 || r.effects[0].expires !== 'your-next-turn') return null;
    return { effects: [{ kind: 'b137A-pump-distinct-mv', pumpFx: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Teferi's Veil: the attacking creature (the trigger's creature) phases out when this combat ends.
  if (/^it phases out at (?:the )?end of combat\.?$/i.test(s)) return { effects: [{ kind: 'b137A-phase-out-at-eoc' }], requirements: [], unsupported: [], supported: true };
  // Walker of Secret Ways: the player the creature just dealt combat damage to.
  if (/^look at that player'?s hand\.?$/i.test(s)) return { effects: [{ kind: 'reveal-hand', playerBind: 'eventPlayer' }], requirements: [], unsupported: [], supported: true };
  // Icingdeath, Frost Tyrant: the legendary white Equipment token (its own abilities are read from its text when it is on the battlefield).
  if (/^create icingdeath, frost tongue, a legendary white equipment artifact token with "equipped creature gets \+2\/\+0,?" "whenever equipped creature attacks, tap target creature defending player controls,?" and equip \{2\}\.?$/i.test(s))
    return { effects: [{ kind: 'create-token', amount: 1, name: 'Icingdeath, Frost Tongue', typeLine: 'Token Legendary Artifact — Equipment', colors: ['W'], keywords: [], oracleText: 'Equipped creature gets +2/+0.\nWhenever equipped creature attacks, tap target creature defending player controls.\nEquip {2}' }], requirements: [], unsupported: [], supported: true };
  // Garland, Knight of Cornelia: back from the graveyard on its other face.
  if (/^return this card from your graveyard to the battlefield transformed\.?(?: activate only as a sorcery\.?)?$/i.test(s)) return { effects: [{ kind: 'return-self-graveyard', tapped: false, transformed: true }], requirements: [], unsupported: [], supported: true };
  // The Destined Thief: loot, or just draw three with a full party (the discard is asked only when it will happen).
  if (compileFn && /^draw a card, then discard a card\. if you have a full party, instead draw three cards\.?$/i.test(s)) {
    const a = compileFn('Draw a card, then discard a card.', { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'draw' || a.effects[1].kind !== 'discard' || a.requirements.length !== 1 || a.requirements[0].kind !== 'discard-cards' || a.effects[0].scope !== 'you' || a.effects[1].scope !== 'you') return null;
    return { effects: [{ kind: 'condition', test: 'b114-full-party', negate: true, skip: 2 }, ...a.effects, { kind: 'condition', test: 'b114-full-party', skip: 1 }, { kind: 'draw', scope: 'you', amount: 3 }],
      requirements: [{ ...a.requirements[0], onlyIf: { test: 'b114-full-party', negate: true } }], unsupported: [], supported: true };
  }
  return null;
}

export function applyB137A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b137A-self-damage': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card);
      let n = Math.max(0, effectivePower(hit.card, d, game));
      if (effect.twiceFlying && cardHasKeyword(hit.card, d, 'flying', game)) n *= 2;
      notes.push(...applyFx([{ kind: 'damage', amount: n, bind: effect.bind, sourceName: d?.name || 'That creature', fromTarget: true }]));
      return true;
    }
    case 'b137A-bottom-mill-put': {
      const me = (game.players || []).find(p => p.playerId === controllerId), lib = me?.deck?.remainingLibrary || [];
      bindings.__notDone = false;
      if (!lib.length) { notes.push('Your library is empty.'); bindings.__notDone = true; return true; }
      const card = lib[lib.length - 1], def = definitionFor(game, card);
      moveCard(game, card.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${def?.name || 'The bottom card'} is put into your graveyard.`);
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!/\bCreature\b/.test(String(def?.typeLine || '').split('—')[0])) return true;
      if (!src || src.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield, so its power is not known.'); return true; }
      const p = Number(def?.power);
      if (Number.isFinite(p) && p <= effectivePower(src.card, definitionFor(game, src.card), game)) {
        moveCard(game, card.instanceId, 'battlefield', { controllerId, onEvent: emit });
        notes.push(`${def?.name} has power ${p} or less and enters the battlefield.`);
      } else notes.push(`${def?.name} stays in the graveyard.`);
      return true;
    }
    case 'b137A-add-subtype': {
      const hit = bindings[effect.bind] ? locateCardInGame(game, [].concat(bindings[effect.bind])[0]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That card did not return to the battlefield.'); return true; }
      notes.push(...applyFx([{ kind: 'animate', bind: '__b137AIt', power: null, toughness: null, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }].map(e => (bindings.__b137AIt = hit.card.instanceId, e))));
      return true;
    }
    case 'b137A-draw-per-base-pt': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const n = (me?.deck?.battlefield || []).filter(c => { const d = definitionFor(game, c); return /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]) && Number(d?.power) === effect.power && Number(d?.toughness) === effect.toughness; }).length;
      if (n > 0) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: n }])); else notes.push('You control no such creature, so you draw nothing.');
      return true;
    }
    case 'b137A-pay-energy-damage-others': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const have = Math.max(0, Number(me?.counters?.energy || 0)), want = Math.max(0, Math.floor(Number(bindings[effect.bind] || 0)));
      const n = Math.min(want, have);
      if (n < 1) { notes.push('No energy is paid.'); return true; }
      me.counters.energy = have - n;
      notes.push(`${me.displayName} pays ${n} energy.`);
      notes.push(...applyFx([{ kind: 'b101-damage-others', amount: n, players: null, sourceName: effect.sourceName }]));
      return true;
    }
    case 'b137A-typed-counter': {
      const hit = bindings[effect.bind] ? locateCardInGame(game, [].concat(bindings[effect.bind])[0]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('Nothing returned to the battlefield.'); return true; }
      if (!new RegExp(`\\b${effect.subtype}\\b`).test(typesOf(game, hit.card))) { notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is not a ${effect.subtype}, so no extra counter.`); return true; }
      notes.push(...applyFx([{ kind: 'counter', bind: '__b137AIt', counter: effect.counter, amount: 1 }].map(e => (bindings.__b137AIt = hit.card.instanceId, e))));
      return true;
    }
    case 'b137A-pump-distinct-mv': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const n = new Set((me?.deck?.graveyard || []).map(c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0))).size;
      const hit = locateCardInGame(game, bindings[effect.pumpFx.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      notes.push(`${n} different mana value${n === 1 ? '' : 's'} in your graveyard.`);
      if (n > 0) notes.push(...applyFx([{ ...effect.pumpFx, power: -n, toughness: 0 }]));
      return true;
    }
    case 'b137A-phase-out-at-eoc': {
      const id = bindings.eventCard;
      if (!id || !locateCardInGame(game, id)) { notes.push('No attacking creature is known.'); return true; }
      notes.push(...applyFx([{ kind: 'delay', when: { event: 'end-combat' }, effects: [{ kind: 'b137A-phase-out-ids', ids: [id] }], requirements: [] }]));
      return true;
    }
    case 'b137A-phase-out-ids': {
      const ids = (effect.ids || []).filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
      if (!ids.length) { notes.push('It has already left the battlefield.'); return true; }
      bindings.b137AIds = ids;
      notes.push(...applyFx([{ kind: 'phase-out', bind: 'b137AIds' }]));
      return true;
    }
    default: return false;
  }
}

export function conditionHoldsB137A(game, controllerId, effect, bindings) {
  if (effect.test === 'b137A-die-le-subtype') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const n = (me?.deck?.battlefield || []).filter(c => new RegExp(`\\b${effect.subtype}\\b`, 'i').test(typesOf(game, c).split('—').slice(1).join(' '))).length;
    return Number(bindings.dieResult) <= n;
  }
  if (effect.test === 'b137A-attacked-with-others') {
    const ids = (game.combatState?.attackers || []).map(a => a.instanceId);
    return ids.includes(bindings.sourceId) && ids.filter(id => id !== bindings.sourceId).length >= effect.n;
  }
  return undefined;
}
