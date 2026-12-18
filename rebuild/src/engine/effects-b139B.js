// Phase 14 batch 29 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Captain Marvel ("Put a +1/+1 counter and an indestructible counter on SELF")
//  - Viv Vision ("draw a card if her power is 4 or greater"), Dr. Beverly Crusher ("Dr. Crusher" short name)
//  - Michelangelo ("When SELF dies, return this card to your hand")
//  - Hulk ("double the number of +1/+1 counters on each Gamma creature you control")
//  - Goblin Plate Mail ("amass Goblins 1, then attach this Equipment to the amassed Army")
//  - Infernal Genesis (that player mills a card, then makes X tokens, X = the milled card's mana value)
//  - Contested War Zone ("that creature's controller gains control of this land")
//  - Djinn of Infinite Deceits, Switcheroo ("Exchange control of two target [nonlegendary] creatures")
//  - Buzzard-Wasp Colony ("if it had counters on it, put its counters on this creature")
//  - Avacyn, Guardian Angel ("prevent all damage … by sources of the color of your choice")
//  - Frodo, Determined Hero (attach target Equipment with mana value 2 or 3)
//  - Saw ("sacrifice a permanent other than that creature or this Equipment. If you do, draw a card")
//  - Memorial Vault ("exile the top X cards, where X is one plus the mana value of the sacrificed artifact")
//  - Break the Spell ("If a permanent you controlled or a token was destroyed this way, draw a card")
//  - Act of Authority ("you may exile target …. If you do, its controller gains control of this enchantment")
import { definitionFor, locateCardInGame, changeControl } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|land)$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3 };

export function wholeB139B(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Captain Marvel: a +1/+1 counter AND a keyword counter on this creature (both go on the source, nothing is dropped).
  if (compileFn && (m = s.match(/^put a \+1\/\+1 counter and an? (indestructible|flying|first strike|double strike|deathtouch|lifelink|menace|reach|trample|vigilance|hexproof|haste) counter on ([A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?|this creature)\.?$/i)) && isSelfName(m[2], sourceName)) {
    const a = compileFn('Put a +1/+1 counter on this creature.', { sourceName }), b = compileFn(`Put a ${m[1]} counter on this creature.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'counter' || b.effects[0].kind !== 'counter' || a.effects[0].bind !== 'sourceId' || b.effects[0].bind !== 'sourceId' || a.requirements.length || b.requirements.length) return null;
    return { effects: [a.effects[0], b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Viv Vision: "her" is this creature (Viv Vision's own attack trigger).
  if (compileFn && (m = s.match(/^draw a card if her power is (\d+) or greater\.?$/i)) && /^Viv Vision/.test(sourceName)) {
    const r = compileFn(`Draw a card if this creature's power is ${m[1]} or greater.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].test !== 'b113-src-stat' || r.effects[1].kind !== 'draw') return null;
    return r;
  }
  // Dr. Beverly Crusher: the short name "Dr. Crusher" has a full stop that the clause splitter would cut at.
  if (compileFn && (m = s.match(/^put a \+1\/\+1 counter on (dr\. crusher)\.?$/i)) && sourceName === 'Dr. Beverly Crusher') {
    const r = compileFn('Put a +1/+1 counter on this creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== 'sourceId') return null;
    return r;
  }
  // Michelangelo: "When SELF dies, return this card to your hand." (the card is in the graveyard when the trigger resolves)
  if (compileFn && /^return this card to your hand\.?$/i.test(s) && sourceName === 'Michelangelo, On the Scene') {
    const r = compileFn('Return this card from your graveyard to your hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-self-hand' || !r.effects[0].fromGraveyard) return null;
    return r;
  }
  // Hulk: every creature you control of that type that has +1/+1 counters doubles them.
  if ((m = s.match(/^double the number of (\+1\/\+1|-1\/-1) counters on each ([A-Z][a-z]+) creature you control\.?$/i)) && (CREATURE_TYPES.includes(m[2]) || m[2] === 'Gamma'))   // Gamma (Marvel) is a real subtype missing from the choose-a-type list
    return { effects: [{ kind: 'b139B-double-type', counter: m[1], type: m[2] }], requirements: [], unsupported: [], supported: true };
  // Goblin Plate Mail: the Equipment attaches to the Army that was amassed (bindings.amassedArmy).
  if (compileFn && (m = s.match(/^amass ([A-Z][a-z]+ )?(\d+), then attach this (?:equipment|permanent) to the amassed army\.?$/i))) {
    const r = compileFn(`Amass ${m[1] || ''}${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'amass' || r.requirements.length) return null;
    return { effects: [r.effects[0], { kind: 'attach', equipmentBind: 'sourceId', creatureBind: 'amassedArmy' }], requirements: [], unsupported: [], supported: true };
  }
  // Infernal Genesis: that player (the upkeep's player) mills a card and then makes X tokens, X being the milled card's mana value.
  if (compileFn && (m = s.match(/^that player mills a card\. then they create x (1\/1 [a-z]+ [A-Z][a-z]+ creature) tokens, where x is the milled card['’]s mana value\.?$/i))) {
    const r = compileFn(`Create a ${m[1]} token.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'b139B-mill-tokens', token: r.effects[0], forPlayerBind: 'eventPlayer' }], requirements: [], unsupported: [], supported: true };
  }
  // Contested War Zone: the controller of the creature that dealt the damage (not the damaged player) gets this land.
  if ((m = s.match(/^that creature['’]s controller gains control of (this (?:land|permanent))\.?$/i)))
    return { effects: [{ kind: 'b139B-give-self', who: 'eventController' }], requirements: [], unsupported: [], supported: true };
  // Act of Authority: "its controller" is the exiled permanent's controller (read before it leaves); only if it was exiled.
  if (compileFn && (m = s.match(/^you may exile (target [a-z]+(?: or [a-z]+)?)\. if you do, its controller gains control of (this (?:enchantment|permanent|artifact))\.?$/i))) {
    const r = compileFn(`You may exile ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'exile' || !r.effects[1].bind) return null;
    return { effects: [r.effects[0], { kind: 'b139B-exile-give', bind: r.effects[1].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Buzzard-Wasp Colony: the counters the dead creature had (last known information, bindings.eventCounters) all go on this creature.
  if ((m = s.match(/^if it had counters on it, put its counters on ([A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?|this creature)\.?$/i)) && isSelfName(m[1], sourceName))
    return { effects: [{ kind: 'condition', test: 'b132B-had-counters', skip: 1 }, { kind: 'b132B-move-its-counters', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  // Avacyn, Guardian Angel: a shield for the chosen target only, covering damage from sources of the colour picked as it resolves.
  if (compileFn && (m = s.match(/^prevent all damage that would be dealt to (another target creature|target creature|target player or planeswalker|target planeswalker|target player) this turn by sources of the colou?r of your choice\.?$/i))) {
    const r = /creature|planeswalker$/i.test(m[1]) && !/player/i.test(m[1]) ? compileFn(`Tap ${m[1]}.`, { sourceName }) : compileFn(`Test Card deals 1 damage to ${m[1]}.`, { sourceName: 'Test Card' });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target' || r.effects.length !== 1 || r.effects[0].bind !== q.bind) return null;
    return { effects: [{ kind: 'b139B-prevent-color', bind: q.bind, colorBind: 'b139Bcolor' }], requirements: [q, { kind: 'color', bind: 'b139Bcolor', includeColorless: false, label: 'Prevent damage from sources of which color?' }], unsupported: [], supported: true };
  }
  // Frodo, Determined Hero: "mana value 2 or 3" is picked as "3 or less" and checked again as it resolves (a pick outside it does nothing).
  if (compileFn && (m = s.match(/^you may attach target equipment you control with mana value (\d+) or (\d+) to ([A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?|this creature)\.?$/i)) && isSelfName(m[3], sourceName) && Number(m[2]) === Number(m[1]) + 1) {
    const r = compileFn('You may attach target Equipment you control to this creature.', { sourceName });
    const at = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || at.kind !== 'attach' || at.creatureBind !== 'sourceId' || r.requirements.length !== 2 || r.requirements[1].kind !== 'target' || !/^target equipment you control$/.test(r.requirements[1].scope || '')) return null;
    return { effects: [r.effects[0], { kind: 'b139B-attach-mv', equipmentBind: at.equipmentBind, creatureBind: 'sourceId', min: Number(m[1]), max: Number(m[2]) }], requirements: [r.requirements[0], { ...r.requirements[1], scope: `${r.requirements[1].scope} with mana value ${m[2]} or less`, label: `Equipment you control with mana value ${m[1]} or ${m[2]}` }], unsupported: [], supported: true };
  }
  // Saw: "a permanent other than that creature or this Equipment": the pick may not be the equipped creature (eventCard) or the Equipment (notSource).
  if (compileFn && /^you may sacrifice a permanent other than that creature or this (?:equipment|permanent)\. if you do, draw a card\.?$/i.test(s)) {
    const r = compileFn('You may sacrifice a permanent. If you do, draw a card.', { sourceName });
    const sac = r?.effects?.[1], rq = r?.requirements?.[1];
    if (!ok(r) || r.effects.length !== 4 || r.effects[0].kind !== 'condition' || sac.kind !== 'sacrifice-many' || r.effects[2].test !== 'done' || r.effects[3].kind !== 'draw' || rq?.kind !== 'card-selection' || rq.bind !== sac.bind) return null;
    return { effects: [r.effects[0], { kind: 'b139B-sacrifice-not', inner: { ...sac, notSource: true }, notBind: 'eventCard' }, r.effects[2], r.effects[3]], requirements: [r.requirements[0], { ...rq, notSource: true, label: 'permanent other than the equipped creature and this Equipment to sacrifice' }], unsupported: [], supported: true };
  }
  // Memorial Vault: X is read from the sacrifice cost (bindings.sacrificedManaValue), then the exiled cards may be played this turn.
  if (compileFn && (m = s.match(/^exile the top x cards of your library, where x is (?:(one|two|three|\d+) plus )?the mana value of the sacrificed (?:artifact|creature|permanent)\. you may play those cards this turn\.?$/i))) {
    const r = compileFn('Exile the top three cards of your library. You may play those cards this turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'impulse' || r.requirements.length) return null;
    const plus = m[1] ? (NUMW[m[1].toLowerCase()] ?? Number(m[1])) : 0;
    return { effects: [{ ...r.effects[0], amount: { kind: 'sum', parts: [plus, { kind: 'binding', bind: 'sacrificedManaValue' }] } }], requirements: [], unsupported: [], supported: true };
  }
  // Exchange control of two target permanents (the multi-target pick asks for exactly two different ones).
  if (compileFn && (m = s.match(/^exchange control of two (target (?:non[a-z]+ )?(?:creatures|artifacts|enchantments|lands)(?: you don['’]t control)?)\.?(?: you can['’]t activate this ability during combat\.)?$/i))) {   // (ops.js refuses the activation during combat)
    const r = compileFn(`Tap two ${m[1]}.`, { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap-many' || r.requirements.length !== 1 || q.kind !== 'multi-target' || q.min !== 2 || q.max !== 2) return null;
    return { effects: [{ kind: 'b139B-exchange-control', bind: r.effects[0].bind }], requirements: [{ ...q, label: q.label.replace(/^Choose /, 'Exchange control of ') }], unsupported: [], supported: true };
  }
  // Break the Spell: "was destroyed this way" is read around the destroy (its controller and token-ness are known only before it).
  if (compileFn && (m = s.match(/^(destroy target (?:enchantment|artifact|creature|land|permanent|nonland permanent))\. if a permanent you controlled or a token was destroyed this way, draw a card\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.effects[0].bind !== r.requirements[0].bind) return null;
    return { effects: [{ kind: 'b139B-destroy-draw', bind: r.effects[0].bind, destroy: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

export function applyB139B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b139B-double-type': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const ids = (me?.deck?.battlefield || []).filter(c => {
        const [front, back] = String(definitionFor(game, c)?.typeLine || '').split('—');
        return /\bCreature\b/.test(front) && new RegExp(`\\b${effect.type}\\b`).test(back || '') && Number(c.counters?.[effect.counter] || 0) > 0;
      }).map(c => c.instanceId);
      for (const id of ids) { bindings.__b139id = id; notes.push(...applyFx([{ kind: 'double-counter', bind: '__b139id', counter: effect.counter }])); }
      delete bindings.__b139id;
      notes.push(`${ids.length} ${effect.type} creature${ids.length === 1 ? '' : 's'} double their ${effect.counter} counters.`);
      return true;
    }
    case 'b139B-mill-tokens': {
      const p = (game.players || []).find(q => q.playerId === controllerId);
      const c = p?.deck?.remainingLibrary?.shift();
      if (!c) { notes.push('There is no card to mill, so no tokens are made.'); return true; }
      c.zone = 'graveyard'; p.deck.graveyard.push(c);
      emit({ type: 'mill', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1 });
      const d = definitionFor(game, c), n = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
      notes.push(`${p.displayName} mills ${d?.name || 'a card'} (mana value ${n}).`);
      if (n > 0) notes.push(...applyFx([{ ...effect.token, amount: n }]));
      return true;
    }
    case 'b139B-give-self': {
      const to = bindings[effect.who];
      const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!to || !hit || hit.zone !== 'battlefield' || !(game.players || []).some(p => p.playerId === to && !p.eliminated)) { notes.push('Control does not change.'); return true; }
      if ((hit.card.controllerId || hit.player.playerId) === to) { notes.push('That player already controls it.'); return true; }
      changeControl(game, bindings.sourceId, to, { bindings });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The permanent'} changes control.`);
      return true;
    }
    case 'b139B-exile-give': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so nothing is exiled.'); return true; }
      const was = hit.card.controllerId || hit.player.playerId;
      notes.push(...applyFx([{ kind: 'exile', targetId: id }]));
      const after = locateCardInGame(game, id);
      if (after && after.zone === 'battlefield') { notes.push('It was not exiled, so control does not change.'); return true; }
      const me = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!me || me.zone !== 'battlefield' || (me.card.controllerId || me.player.playerId) === was || !(game.players || []).some(p => p.playerId === was && !p.eliminated)) return true;
      changeControl(game, bindings.sourceId, was, { bindings });
      notes.push(`${definitionFor(game, me.card)?.name || 'The permanent'} changes control.`);
      return true;
    }
    case 'b139B-exchange-control': {
      const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
      const hits = ids.map(id => locateCardInGame(game, id));
      if (ids.length !== 2 || ids[0] === ids[1] || hits.some(h => !h || h.zone !== 'battlefield')) { notes.push('Control is not exchanged: it needs two different permanents still on the battlefield.'); return true; }
      const [a, b] = hits.map(h => h.card.controllerId || h.player.playerId);
      if (a === b) { notes.push('The same player controls both, so nothing changes.'); return true; }
      changeControl(game, ids[0], b, { bindings }); changeControl(game, ids[1], a, { bindings });
      notes.push('Control of the two permanents is exchanged.');
      return true;
    }
    case 'b139B-destroy-draw': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so nothing is destroyed.'); return true; }
      const mine = (hit.card.controllerId || hit.player.playerId) === controllerId, token = !!hit.card.token;
      notes.push(...applyFx([{ ...effect.destroy, kind: 'destroy', bind: effect.bind }]));
      const after = locateCardInGame(game, id);
      const gone = !after || after.zone !== 'battlefield';
      if (gone && (mine || token)) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      return true;
    }
    case 'b139B-attach-mv': {
      const id = [].concat(bindings[effect.equipmentBind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      const mv = hit ? Number(definitionFor(game, hit.card)?.manaValue ?? definitionFor(game, hit.card)?.cmc ?? 0) : -1;
      if (!hit || hit.zone !== 'battlefield' || mv < effect.min || mv > effect.max) { notes.push(`That is not an Equipment with mana value ${effect.min} or ${effect.max}, so nothing is attached.`); return true; }
      notes.push(...applyFx([{ kind: 'attach', equipmentBind: effect.equipmentBind, creatureBind: effect.creatureBind }]));
      return true;
    }
    case 'b139B-sacrifice-not': {
      const ids = [].concat(bindings[effect.inner.bind] || []).flat();
      const bad = bindings[effect.notBind];
      if (!ids.length || ids.some(id => id === bad || id === bindings.sourceId)) { bindings.__notDone = true; notes.push('That permanent can not be sacrificed this way, so nothing is sacrificed.'); return true; }
      bindings.__notDone = false;
      notes.push(...applyFx([effect.inner]));
      return true;
    }
    case 'b139B-prevent-color': {
      const id = [].concat(bindings[effect.bind] || [])[0], col = bindings[effect.colorBind];
      if (!id || !['W', 'U', 'B', 'R', 'G'].includes(col)) { notes.push('No target or color was chosen, so no damage is prevented.'); return true; }
      if (!locateCardInGame(game, id) && !(game.players || []).some(p => p.playerId === id)) { notes.push('The target is gone, so nothing is prevented.'); return true; }
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ expires: 'cleanup', targetId: id, amount: 99999, b127A: { fromColors: [col] } });   // b127A: damage only from sources of that color
      notes.push(`All damage that would be dealt to the target this turn by sources of the chosen color is prevented.`);
      return true;
    }
    default: return false;
  }
}
