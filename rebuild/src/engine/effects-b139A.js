// Phase 14 batch 29 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Switcheroo ("Exchange control of two target creatures.")
//  - Corrupted Resolve ("Counter target spell if its controller is poisoned.")
//  - Phthisis ("Destroy target creature. Its controller loses life equal to its power plus its toughness.")
//  - Twilight Shepherd ("return to your hand all cards in your graveyard that were put there from the battlefield this turn")
//  - Careful Consideration (the discard is two instead of three when cast in a main phase)
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this creature$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

export function wholeB139A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Switcheroo: both creatures are plain targets; the exchange does nothing when one is gone or both have the same controller.
  if (/^exchange control of two target creatures\.?$/i.test(s))
    return { effects: [{ kind: 'b134B-exchange-control', a: 'target0', b: 'target1' }], requirements: [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'another target creature', notSource: true }], unsupported: [], supported: true };
  // Corrupted Resolve: the target spell's controller is checked as this resolves.
  if (compileFn && /^counter target spell if its controller is poisoned\.?$/i.test(s)) {
    const r = compileFn('Counter target spell.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'condition', test: 'b139A-spell-controller-poisoned', bind: r.effects[0].bind, skip: 1 }, r.effects[0]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Phthisis: the life lost is the creature's power plus toughness as it last existed (read before it is destroyed).
  if (compileFn && /^destroy target creature\. its controller loses life equal to its power plus its toughness\.?$/i.test(s)) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b139A-destroy-drain', bind: r.effects[0].bind, destroy: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Twilight Shepherd: our own tally (triggers.js tallyTurn) of nontoken cards that went from the battlefield to a graveyard this turn.
  if (/^return to your hand all cards in your graveyard that were put there from the battlefield this turn\.?$/i.test(s))
    return { effects: [{ kind: 'b139A-return-from-bf-this-turn' }], requirements: [], unsupported: [], supported: true };
  // Careful Consideration: "instead" in a main phase = draw four, discard two (the amount is chosen from where it was cast).
  if (compileFn && /^target player draws four cards, then discards three cards\. if you cast this spell during your main phase, instead that player draws four cards, then discards two cards\.?$/i.test(s)) {
    const r = compileFn('Target player draws four cards, then discards three cards.', { sourceName });
    const [d, x] = r?.effects || [], [pq, dq] = r?.requirements || [];
    if (!ok(r) || r.effects.length !== 2 || d.kind !== 'draw' || x.kind !== 'discard' || r.requirements.length !== 2 || dq.kind !== 'discard-cards') return null;
    const two = { ...x, amount: 2, cardsBind: `${x.cardsBind}_two` };
    const gate = { test: 'b49-cast-in-main' };
    return { effects: [d, { kind: 'condition', ...gate, negate: true, skip: 1 }, x, { kind: 'condition', ...gate, skip: 1 }, two],
      requirements: [pq, { ...dq, onlyIf: { ...gate, negate: true } }, { ...dq, bind: two.cardsBind, amount: 2, onlyIf: gate }], unsupported: [], supported: true };
  }
  // Ludevic: the player whose end step it is decides; nothing is asked unless a player other than the controller lost life this turn.
  if (compileFn && /^that player may draw a card if a player other than you lost life this turn\.?$/i.test(s)) {
    const r = compileFn('That player may draw a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'draw') return null;
    const gate = { test: 'b139A-other-lost-life' };
    return { effects: [{ kind: 'condition', ...gate, skip: 2 }, ...r.effects], requirements: r.requirements.map(q => ({ ...q, onlyIf: gate })), unsupported: [], supported: true };
  }
  // Nantuko Cultivator: the lands chosen from hand (any number, maybe none) set "that many" for the counters and the draw.
  if ((m = s.match(/^(?:you may )?discard any number of land cards\. put that many \+1\/\+1 counters on (this creature|[A-Z][\w'’ ,-]*?) and draw that many cards\.?$/i)) && isSelfName(m[1], sourceName)) {
    const n = { kind: 'binding', bind: 'thatMany' };
    return { effects: [{ kind: 'b101-discard-chosen', bind: 'discardUpTo0' }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }, { kind: 'draw', scope: 'you', amount: n }],
      requirements: [{ kind: 'b101-hand-cards', bind: 'discardUpTo0', min: 0, max: 99, filter: 'land', label: 'any number of land cards to discard' }], unsupported: [], supported: true };
  }
  // Green Dragon: a watcher until end of turn; "it" is the damaged creature (thatCard = the damage event's target).
  if (/^until end of turn, whenever a creature an opponent controls is dealt damage, destroy it\.?$/i.test(s))
    return { effects: [{ kind: 'b128C-watch', ev: 'b139A-dealt', repeat: true, effects: [{ kind: 'destroy', bind: 'thatCard' }] }], requirements: [], unsupported: [], supported: true };
  // Storm, Queen of Wakanda: "her power" is the short-name creature's own power (read as "its power"); that creature = the attacker.
  if (compileFn && (m = s.match(/^([A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?) deals damage equal to (?:her|his|their) power to that creature\.?$/)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('This creature deals damage equal to its power to that creature.', { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'damage' || r.effects[1].bind !== 'thatCard') return null;
    return r;
  }
  // Niko Aris: the creature (if one was chosen) is sent back to hand the first time it deals damage this turn.
  if (compileFn && (m = s.match(/^(up to one target creature you control can'?t be blocked this turn)\. whenever that creature deals damage this turn, return it to its owner'?s hand\.?$/i))) {
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'combat-restriction' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects[0].bind !== r.requirements[0].bind) return null;
    return { effects: [r.effects[0], { kind: 'b128C-watch', ev: 'b139A-deals', bind: r.requirements[0].bind, effects: [{ kind: 'bounce', bind: 'eventCard' }] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Uugguu: copies of the creature that died (its last known characteristics), each 2/2 and not legendary.
  if ((m = s.match(/^create (two|three|a|one) tokens? that (?:are|is) cop(?:ies|y) of that creature, except (?:they'?re|it'?s) (\d+)\/(\d+) and (?:they|it) (?:aren'?t|isn'?t) legendary\.?$/i))) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[m[1].toLowerCase()];
    return { effects: [{ kind: 'b139A-copy-pt', bind: 'thatCard', amount: n, power: Number(m[2]), toughness: Number(m[3]) }], requirements: [], unsupported: [], supported: true };
  }
  // Wurmquake: X is the mana spent on the spell; one more of those tokens per opponent with three or more poison counters.
  if (compileFn && /^(?:corrupted — )?create an x\/x green phyrexian wurm creature token with trample and toxic 1, where x is the amount of mana spent to cast this spell\. then for each opponent with three or more poison counters, you create another one of those tokens\.?$/i.test(s)) {
    const r = compileFn('Create an X/X green Phyrexian Wurm creature token, where X is the amount of mana spent to cast this spell.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'b122B-token' || r.requirements.length) return null;
    const token = { ...r.effects[1].token, keywords: ['trample', 'toxic 1'] };
    return { effects: [r.effects[0], { ...r.effects[1], token }, { ...r.effects[1], token: { ...token, amount: { kind: 'b101-opps-poison', n: 3 } } }], requirements: [], unsupported: [], supported: true };
  }
  // Profaner of the Dead: opposing creatures with toughness below the exploited creature's (ops.js keeps it in game.b139AExploit).
  if (/^return to their owners'? hands all creatures your opponents control with toughness less than the exploited creature'?s toughness\.?$/i.test(s))
    return { effects: [{ kind: 'b139A-bounce-lower-toughness' }], requirements: [], unsupported: [], supported: true };
  // Surtland Flinger: the usual "sacrifice, when you do, damage equal to its power", doubled when the sacrificed creature was a Giant.
  if (compileFn && /^you may sacrifice another creature\. when you do, this creature deals damage equal to the sacrificed creature'?s power to any target\. if the sacrificed creature was a giant, this creature deals twice that much damage instead\.?$/i.test(s)) {
    const r = compileFn('You may sacrifice another creature. When you do, this creature deals damage equal to the sacrificed creature\'s power to any target.', { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 5 || e[0].kind !== 'condition' || e[0].skip !== 4 || e[1].kind !== 'sacrifice-many' || e[2].kind !== 'condition' || e[2].skip !== 2 || e[3].kind !== 'set-x' || e[4].kind !== 'damage') return null;
    return { effects: [{ ...e[0], skip: 6 }, e[1], { ...e[2], skip: 4 }, e[3], { kind: 'condition', test: 'b139A-sacrificed-giant', skip: 1 }, { kind: 'b139A-double-x' }, e[4]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Heart-Shaped Herb: the sacrificed card comes back (a token is gone) with three +1/+1 counters; either way you become the monarch.
  if (compileFn && /^you may sacrifice a creature\. if you do, return that card to the battlefield under its owner'?s control with three \+1\/\+1 counters on it and you become the monarch\.?$/i.test(s)) {
    const r = compileFn('You may sacrifice a creature. If you do, you become the monarch.', { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 4 || e[0].kind !== 'condition' || e[0].skip !== 3 || e[1].kind !== 'sacrifice-many' || e[2].kind !== 'condition' || e[2].test !== 'done' || e[3].kind !== 'designation') return null;
    return { effects: [{ ...e[0], skip: 4 }, e[1], { ...e[2], skip: 2 }, { kind: 'b139A-return-sacrificed', bind: e[1].bind, counter: '+1/+1', amount: 3 }, e[3]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Acorn Catapult: the controller of the damaged permanent (read before the damage) or the damaged player makes the token.
  if (compileFn && (m = s.match(/^(this artifact|[A-Z][\w'’ ,-]*?) deals 1 damage to any target\. that permanent'?s controller or that player creates (a 1\/1 green squirrel creature token)\.?$/i)) && isSelfName(m[1].replace(/^this artifact$/i, 'this creature'), sourceName)) {
    const d = compileFn('This artifact deals 1 damage to any target.', { sourceName }), tk = compileFn(`Create ${m[2]}.`, { sourceName });
    if (!ok(d) || !ok(tk) || d.effects.length !== 1 || d.effects[0].kind !== 'damage' || d.requirements.length !== 1 || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.requirements.length) return null;
    return { effects: [{ kind: 'b139A-damage-then-token', bind: d.effects[0].bind, damage: d.effects[0], token: tk.effects[0] }], requirements: d.requirements, unsupported: [], supported: true };
  }
  // Monoxa: the die result is the trigger's amount (die-rolled event); each higher roll adds one more keyword.
  if (compileFn && (m = s.match(/^([A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?|this creature) gains first strike until end of turn\. if the roll was (\d) or higher, it gains menace until end of turn\. if the roll was (\d) or higher, it gains lifelink until end of turn\.?$/i)) && isSelfName(m[1], sourceName)) {
    const g = k => { const r = compileFn(`This creature gains ${k} until end of turn.`, { sourceName }); return ok(r) && r.requirements.length === 0 && r.effects.length === 1 && r.effects[0].kind === 'grant-keyword' ? r.effects[0] : null; };
    const [a, b, c] = [g('first strike'), g('menace'), g('lifelink')];
    if (!a || !b || !c) return null;
    return { effects: [a, { kind: 'condition', test: 'b139A-event-amount-min', min: Number(m[2]), skip: 1 }, b, { kind: 'condition', test: 'b139A-event-amount-min', min: Number(m[3]), skip: 1 }, c], requirements: [], unsupported: [], supported: true };
  }
  // Imagecrafter: the type is asked as a free choice; "other than Wall" is enforced as it resolves (Wall changes nothing).
  if (compileFn && /^choose a creature type other than wall\. target creature becomes that type until end of turn\.?$/i.test(s)) {
    const r = compileFn('Target creature becomes the creature type of your choice until end of turn.', { sourceName });
    const a = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || a.kind !== 'animate' || !a.subtypeBind || r.requirements.length !== 2) return null;
    return { effects: [{ kind: 'condition', test: 'b139A-type-not-wall', bind: a.subtypeBind, skip: 1, failNote: 'Wall is not a legal choice, so nothing happens.' }, a], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Conquest Mission: the counter goes on first, then one token, or two when the enchantment now has six or more counters.
  if (compileFn && (m = s.match(/^put a quest counter on this enchantment\. (create a 1\/1 colorless borg artifact creature token)\. if this enchantment has six or more quest counters on it, create two of those tokens instead\.?$/i))) {
    const r = compileFn(`Put a quest counter on this enchantment. ${cap(m[1])}.`, { sourceName });
    const two = compileFn('If this enchantment has six or more quest counters on it, draw a card.', { sourceName }).effects[0];
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'counter' || r.effects[1].kind !== 'create-token' || r.requirements.length || two?.test !== 'b49-self-counters' || two.min !== 6) return null;
    const gate = { kind: 'condition', test: two.test, min: two.min, counter: two.counter };
    return { effects: [r.effects[0], { ...gate, negate: true, skip: 1 }, r.effects[1], { ...gate, skip: 1 }, { ...r.effects[1], amount: 2 }], requirements: [], unsupported: [], supported: true };
  }
  // Ambitious Augmenter: the token takes every counter the creature had when it died (eventLast.counters).
  if (compileFn && (m = s.match(/^if it had one or more counters on it, (create a 0\/0 [a-z ]+ creature token), then put this creature['’]s counters on that token\.?$/i))) {
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'condition', test: 'b139A-last-has-counters', skip: 2 }, r.effects[0], { kind: 'b139A-counters-from-last' }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

export function applyB139A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b139A-destroy-drain': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone, so nothing happens.'); return true; }
      const def = definitionFor(game, hit.card);
      const n = Math.max(0, effectivePower(hit.card, def, game) + effectiveToughness(hit.card, def, game));
      const who = hit.card.controllerId || hit.player.playerId;
      notes.push(...applyFx([effect.destroy]));
      bindings.__b139Ap = who;
      if (n > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1, bind: '__b139Ap' }]));
      return true;
    }
    case 'b139A-return-from-bf-this-turn': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const t = game.b139AGyTally;
      const ids = t && t.turn === Number(game.turnNumber || 0) ? t.ids : [];
      const back = (me?.deck?.graveyard || []).filter(c => ids.includes(c.instanceId)).map(c => c.instanceId);
      for (const id of back) moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(back.length ? `${back.length} card${back.length === 1 ? '' : 's'} return to your hand.` : 'No card in your graveyard was put there from the battlefield this turn.');
      return true;
    }
    case 'b139A-copy-pt': {
      const id = bindings[effect.bind];
      const hit = id ? locateCardInGame(game, id) : null;
      const d = hit ? definitionFor(game, hit.card) : null;
      if (!d) { notes.push('There is nothing to copy.'); return true; }
      const typeLine = String(d.typeLine || '').replace(/\bLegendary\s+/i, '');
      notes.push(...applyFx([{ kind: 'create-token', amount: effect.amount, name: d.name, typeLine: /^Token\b/.test(typeLine) ? typeLine : `Token ${typeLine}`, oracleText: d.oracleText || '', power: effect.power, toughness: effect.toughness, keywords: d.keywords || [], colors: d.colors || [] }]));
      return true;
    }
    case 'b139A-bounce-lower-toughness': {
      const x = game.b139AExploit;
      if (!x || x.sourceId !== bindings.sourceId) { notes.push('The exploited creature is unknown, so nothing is returned.'); return true; }
      const ids = [];
      for (const p of game.players || []) {
        if (p.playerId === controllerId || p.eliminated) continue;
        for (const c of p.deck?.battlefield || []) {
          const d = definitionFor(game, c);
          if (/\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]) && (c.controllerId || p.playerId) !== controllerId && effectiveToughness(c, d, game) < x.toughness) ids.push(c.instanceId);
        }
      }
      for (const id of ids) { bindings.__b139At = id; notes.push(...applyFx([{ kind: 'bounce', bind: '__b139At' }])); }
      if (!ids.length) notes.push('No creature has less toughness.');
      return true;
    }
    case 'b139A-double-x': bindings.X = Math.max(0, Number(bindings.X || 0)) * 2; notes.push('The damage is doubled.'); return true;
    case 'b139A-return-sacrificed': {
      for (const id of [].concat(bindings[effect.bind] || []).filter(x => typeof x === 'string')) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'graveyard' || hit.card.token) continue;
        notes.push(...applyFx([{ kind: 'return-ids', ids: [id], yours: false, tapped: false }]));
        bindings.__b139At = id;
        if (locateCardInGame(game, id)?.zone === 'battlefield') notes.push(...applyFx([{ kind: 'counter', bind: '__b139At', counter: effect.counter, amount: effect.amount }]));
      }
      return true;
    }
    case 'b139A-damage-then-token': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      const maker = hit ? (hit.card.controllerId || hit.player.playerId) : (game.players || []).find(p => p.playerId === id && !p.eliminated)?.playerId;
      notes.push(...applyFx([effect.damage]));
      if (maker) notes.push(...applyEffects(game, maker, [effect.token], { sourceId: bindings.sourceId || null }));
      else notes.push('The target is gone, so no token is made.');
      return true;
    }
    case 'b139A-counters-from-last': {
      const id = [...(bindings.lastCreated || [])].pop();
      const cs = bindings.eventLast?.counters || {};
      if (!id) { notes.push('No token was made.'); return true; }
      bindings.__b139At = id;
      for (const [counter, n] of Object.entries(cs)) if (Number(n) > 0) notes.push(...applyFx([{ kind: 'counter', bind: '__b139At', counter, amount: Number(n) }]));
      return true;
    }
    default: return false;
  }
}

/** triggers.js tallyTurn: ids of nontoken cards that died (battlefield to graveyard) this turn. */
export function tallyB139A(game, event) {
  if (event?.type !== 'dies' || event.token || !event.sourceId) return;
  const turn = Number(game.turnNumber || 0), t = game.b139AGyTally;
  game.b139AGyTally = t?.turn === turn ? { turn, ids: [...t.ids, event.sourceId] } : { turn, ids: [event.sourceId] };
}

export function conditionHoldsB139A(game, controllerId, effect, bindings) {
  if (effect.test === 'b139A-spell-controller-poisoned') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    const p = obj && (game.players || []).find(q => q.playerId === obj.controllerId);
    return !!p && Number(p.poison || 0) > 0;
  }
  if (effect.test === 'b139A-other-lost-life') return (game.players || []).some(p => p.playerId !== controllerId && !p.eliminated && game.lostLifeTurn?.[p.playerId] === game.turnNumber);
  if (effect.test === 'b139A-sacrificed-giant') return /\bGiant\b/.test(String(bindings.sacrificedTypeLine || '').split('—').slice(1).join(' '));
  if (effect.test === 'b139A-event-amount-min') return Number(bindings.eventAmount || 0) >= effect.min;
  if (effect.test === 'b139A-type-not-wall') return !/^\s*wall\s*$/i.test(String(bindings[effect.bind] || ''));
  if (effect.test === 'b139A-last-has-counters') return Object.values(bindings.eventLast?.counters || {}).some(n => Number(n) > 0);
  return undefined;
}
