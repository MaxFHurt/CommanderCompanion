// Phase 14 batch 90 (agent A, fifth pass). All code here; other files have only hook lines.
//  - Honorable Passage: a chosen source (b192A-palm), any target, the damage dealt back only for a red source.
//  - Shield Dancer / Soltari Guerrillas: the next combat damage from a creature is dealt to another creature (b179B redirect shield).
//  - Sentinel: base toughness becomes 1 plus the power of the creature blocking or blocked by it (lasts indefinitely).
//  - Unstable Shapeshifter: becomes a copy of the creature that entered, keeping this ability.
//  - Naya Soulbeast: cast trigger reveals each top card; the creature enters with that many +1/+1 counters.
//  - Grisly Sigil: 3 damage and 3 life if the target was dealt noncombat damage this turn, else 1 and 1.
//  - Psychic Trance: Wizards you control gain "{T}: Counter target spell." until end of turn.
//  - Stray from History: "creature and/or Spacecraft cards" from your graveyard.
//  - The Lady of Otaria: intervening "if a land you controlled was put into a graveyard from the battlefield this turn".
//  - Mist of Stagnation: that player chooses one permanent per card in their graveyard and untaps them.
//  - Shape of the Wiitigo: a counter added or removed by whether the creature attacked or blocked since your last upkeep.
//  - Eagle's Rescue: the Aura returns from your graveyard attached to a target creature with power 1 or less.
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const controllerOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return (h && definitionFor(game, h.card)?.name) || 'The card'; };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB200A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  // One target requirement, read the way "Destroy <what>." reads it.
  const targetReq = what => {
    const r = c(`Destroy ${what}.`), e = r?.effects?.[0], q = r?.requirements?.[0];
    return ok(r) && r.effects.length === 1 && e.kind === 'destroy' && r.requirements.length === 1 && q.kind === 'target' && q.bind === e.bind ? q : null;
  };

  if (/^the next time a source of your choice would deal damage to any target this turn, prevent that damage\. if damage from a red source is prevented this way, (?:honorable passage|self) deals that much damage to the source's controller$/i.test(s)) {
    const r = c('Prevent the next 1 damage that would be dealt to any target this turn.'), q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target' || q.scope !== 'any target') return null;
    return done([{ kind: 'b192A-palm', pickBind: 'source200A', targetBind: q.bind, redOnly: true, name: sourceName }], [q]);
  }

  if (/^the next time target attacking creature would deal combat damage to this creature this turn, that creature deals that damage to itself instead$/i.test(s)) {
    const q = targetReq('target attacking creature');
    return q ? done([{ kind: 'b200A-next-combat', to: 'attacker', bind: q.bind }], [q]) : null;
  }
  if (/^the next time this creature would deal combat damage to an opponent this turn, it deals that damage to target creature instead$/i.test(s)) {
    const q = targetReq('target creature');
    return q ? done([{ kind: 'b200A-next-combat', to: 'creature', bind: q.bind }], [q]) : null;
  }

  if (/^this creature's base toughness becomes equal to 1 plus the power of target creature blocking or blocked by this creature$/i.test(s)) {
    const q = targetReq('target creature blocking or blocked by it');
    return q ? done([{ kind: 'b200A-sentinel', bind: q.bind }], [q]) : null;
  }

  if (/^this creature becomes a copy of that creature, except it has this ability$/i.test(s))
    return done([{ kind: 'b200A-copy-entered' }]);

  if (/^each player reveals the top card of their library\. this creature enters with x \+1\/\+1 counters on it, where x is the total mana value of all cards revealed this way$/i.test(s))
    return done([{ kind: 'b200A-soulbeast' }]);

  if ((m = s.match(/^choose target creature or planeswalker\. if it was dealt noncombat damage this turn, (.+?) deals 3 damage to it and you gain 3 life\. otherwise, \1 deals 1 damage to it and you gain 1 life$/i))) {
    const q = targetReq('target creature or planeswalker');
    return q ? done([{ kind: 'b200A-sigil', bind: q.bind, sourceName }], [q]) : null;
  }

  if ((m = s.match(/^until end of turn, wizards you control gain "(\{T\}: Counter target spell\.)"$/i)))
    return done([{ kind: 'grant-text-each', filter: 'wizard', texts: [m[1]], until: 'turn' }]);

  if (/^return one or two target creature and\/or spacecraft cards from your graveyard to your hand$/i.test(s)) {
    const r = c('Return one or two target creature cards from your graveyard to your hand.'), q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || q.kind !== 'graveyard-multi' || q.filter !== 'creature') return null;
    return done(r.effects, [{ ...q, filter: 'creature or spacecraft', label: 'one or two creature and/or Spacecraft cards in your graveyard' }]);
  }

  if ((m = s.match(/^if a land you controlled was put into a graveyard from the battlefield this turn, (reveal the top four cards of your library\. you may put any number of [a-z]+ cards from among them into your hand\. put the rest on the bottom of your library in a random order)$/i))) {
    const rest = String(text).slice(String(text).search(/reveal the top/i)), r = c(rest.charAt(0).toUpperCase() + rest.slice(1));
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig') return null;
    return done([{ kind: 'condition', test: 'b200A-land-to-graveyard', iv: true, skip: r.effects.length }, ...r.effects], r.requirements);
  }

  if (/^that player chooses a permanent for each card in their graveyard, then untaps those permanents$/i.test(s))
    return done([{ kind: 'b200A-mist', pickBind: 'mist200A' }]);

  if (/^put a \+1\/\+1 counter on enchanted creature if it attacked or blocked since your last upkeep\. otherwise, remove a \+1\/\+1 counter from it$/i.test(s))
    return done([{ kind: 'b200A-wiitigo' }]);

  if (/^return this card from your graveyard to the battlefield attached to target creature you control with power 1 or less(?:\. activate only as a sorcery)?$/i.test(s)) {
    const q = targetReq('target creature you control with power 1 or less');
    return q ? done([{ kind: 'b200A-aura-return', bind: q.bind }], [q]) : null;
  }
  return null;
}

// ---------------------------------------------------------------- events (triggers.js queueTriggers hook)
export function noteB200A(game, event) {
  if (!event) return;
  const turn = game.turnNumber;
  const now = () => (game.b200A && game.b200A.turn === turn ? game.b200A : (game.b200A = { turn, noncombat: [], lands: [] }));
  if (event.type === 'damage-permanent' && !event.combat && Number(event.amount || 0) > 0 && event.targetId) now().noncombat.push(event.targetId);
  if (event.type === 'zone-change' && event.from === 'battlefield' && event.to === 'graveyard' && /\bLand\b/.test(String(event.typeLine || '')) && event.controllerId) now().lands.push(event.controllerId);
  // The player's own previous upkeep ("since your last upkeep").
  if (event.type === 'upkeep' && event.playerId) {
    const p = (game.players || []).find(x => x.playerId === event.playerId);
    if (p && p.upkeepB200A !== turn) { p.lastUpkeepB200A = p.upkeepB200A || 0; p.upkeepB200A = turn; }
  }
  // Naya Soulbeast: the counters its cast trigger promised, as it enters.
  if (event.type === 'enters-battlefield' && event.sourceId) {
    const h = onField(game, event.sourceId), x = h?.card?.enterB200A;
    if (x) {
      delete h.card.enterB200A;
      if (h.card.wasCast && x.turn === turn && x.n > 0) h.card.counters = { ...(h.card.counters || {}), '+1/+1': Number(h.card.counters?.['+1/+1'] || 0) + x.n };
    }
  }
}

/** conditionHolds (effects.js). */
export function conditionHoldsB200A(game, controllerId, effect) {
  if (effect.test === 'b200A-land-to-graveyard') return game.b200A?.turn === game.turnNumber && game.b200A.lands.includes(controllerId);
  return undefined;
}

// ---------------------------------------------------------------- choices made as it resolves (ops.js)
export function gatherB200A(game, top, player, bindings, ask) {
  for (const e of top?.effects || []) {
    if (e.kind !== 'b200A-mist') continue;
    const who = (game.players || []).find(p => p.playerId === bindings.eventPlayer);
    if (!who) continue;
    const rows = (game.players || []).filter(p => !p.eliminated).flatMap(p => p.deck?.battlefield || []);
    const n = Math.min((who.deck?.graveyard || []).length, rows.length);
    if (!n) continue;
    bindings[e.pickBind] = [].concat(ask('b200A:mist', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', source: 'Mist of Stagnation', title: 'Mist of Stagnation', prompt: `Choose ${n} permanent${n === 1 ? '' : 's'} to untap.`, options: rows.map(c => ({ id: c.instanceId, label: definitionFor(game, c)?.name || 'Card', instanceId: c.instanceId, definitionId: c.definitionId, sub: (game.players.find(p => (p.deck?.battlefield || []).includes(c))?.displayName || '') + (c.tapped ? ' — tapped' : '') })), min: n, max: n })));
  }
}

// ---------------------------------------------------------------- apply
export function applyB200A(game, controllerId, effect, bindings, notes, emit, run) {
  switch (effect.kind) {
    case 'b200A-next-combat': {
      const me = onField(game, bindings.sourceId), t = onField(game, bindings[effect.bind]);
      if (!t || (effect.to === 'attacker' && !me)) { notes.push('The target is no longer on the battlefield.'); return true; }
      const shield = { sourceId: effect.to === 'attacker' ? t.card.instanceId : bindings.sourceId, amount: 99999, oneShot: true, expires: 'cleanup', b127A: { combatOnly: true }, b179B: { to: t.card.instanceId, controllerId } };
      if (effect.to === 'attacker') shield.targetId = bindings.sourceId;
      else { shield.anyTarget = true; shield.b146A = { toPlayers: true }; }   // an opponent: not a creature or planeswalker
      (game.damagePrevention = game.damagePrevention || []).push(shield);
      notes.push('The next time that combat damage would be dealt, it is dealt to the new creature instead.');
      return true;
    }
    case 'b200A-sentinel': {
      const me = onField(game, bindings.sourceId), t = onField(game, bindings[effect.bind]);
      if (!me || !t) { notes.push('Nothing changes: a creature has left the battlefield.'); return true; }
      const toughness = 1 + Math.max(0, Number(effectivePower(t.card, definitionFor(game, t.card), game)) || 0);
      me.card.temporaryEffects = [...(me.card.temporaryEffects || []), { kind: 'animate', toughness: String(toughness), expires: null }];
      notes.push(`${nameOf(game, bindings.sourceId)}'s base toughness becomes ${toughness}.`);
      return true;
    }
    case 'b200A-copy-entered': {
      const me = onField(game, bindings.sourceId), other = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
      if (!me || !other) { notes.push('Nothing is copied.'); return true; }
      const keep = String(definitionFor(game, me.card)?.oracleText || '').split('\n').find(l => /becomes a copy of that creature, except it has this ability/i.test(l));
      const base = copyableDef(game, other.card);
      me.card.copyDef = { ...base, definitionId: me.card.definitionId, oracleText: [base.oracleText, String(base.oracleText || '').split('\n').includes(keep) ? null : keep].filter(Boolean).join('\n') };
      delete me.card.copyUntilTurn;
      notes.push(`It becomes a copy of ${base.name}.`);
      return true;
    }
    case 'b200A-soulbeast': {
      let total = 0;
      for (const p of (game.players || []).filter(q => !q.eliminated)) {
        const top = p.deck?.remainingLibrary?.[0];
        if (!top) continue;
        const d = definitionFor(game, top), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
        total += mv;
        notes.push(`${p.displayName} reveals ${d?.name || 'a card'} (mana value ${mv}).`);
      }
      const me = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      const card = me?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card;
      if (card && me?.zone !== 'battlefield' && me?.zone !== 'graveyard') card.enterB200A = { n: total, turn: game.turnNumber };
      return true;
    }
    case 'b200A-sigil': {
      const id = bindings[effect.bind];
      if (!onField(game, id)) { notes.push('The target is no longer on the battlefield.'); return true; }
      const n = game.b200A?.turn === game.turnNumber && game.b200A.noncombat.includes(id) ? 3 : 1;
      run([{ kind: 'damage', amount: n, bind: effect.bind, sourceName: effect.sourceName }, { kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
      return true;
    }
    case 'b200A-mist': {
      const ids = [].concat(bindings[effect.pickBind] || []);
      let count = 0;
      for (const id of ids) {
        const h = onField(game, id);
        if (!h || !h.card.tapped) continue;
        if (Number(h.card.counters?.stun || 0) > 0) { h.card.counters.stun -= 1; if (!h.card.counters.stun) delete h.card.counters.stun; continue; }
        h.card.tapped = false; count += 1;
        emit({ type: 'untapped', sourceId: id, definitionId: h.card.definitionId, controllerId: controllerOf(h) });
      }
      notes.push(count ? `${count} permanent${count === 1 ? '' : 's'} untapped.` : 'Nothing was untapped.');
      return true;
    }
    case 'b200A-wiitigo': {
      const aura = onField(game, bindings.sourceId), host = aura?.card.attachedTo ? onField(game, aura.card.attachedTo) : null;
      if (!host || !isCreature(game, host.card)) { notes.push('There is no enchanted creature.'); return true; }
      const since = (game.players || []).find(p => p.playerId === controllerId)?.lastUpkeepB200A || 0;
      const fought = Math.max(Number(host.card.attackedTurn ?? -1), Number(host.card.blockedTurn ?? -1)) >= since;
      const have = Number(host.card.counters?.['+1/+1'] || 0);
      if (fought) { host.card.counters = { ...(host.card.counters || {}), '+1/+1': have + 1 }; emit({ type: 'counter-added', sourceId: host.card.instanceId, controllerId: controllerOf(host), counter: '+1/+1', amount: 1 }); }
      else if (have > 0) { host.card.counters['+1/+1'] = have - 1; if (!host.card.counters['+1/+1']) delete host.card.counters['+1/+1']; }
      return true;
    }
    case 'b200A-aura-return': {
      const me = locateCardInGame(game, bindings.sourceId), host = onField(game, bindings[effect.bind]);
      if (!me || me.zone !== 'graveyard') { notes.push('This card is no longer in the graveyard.'); return true; }
      if (!host || !isCreature(game, host.card)) { notes.push('That creature is no longer on the battlefield, so this card stays in the graveyard.'); return true; }
      const name = definitionFor(game, me.card)?.name || 'This card';
      moveCard(game, me.card.instanceId, 'battlefield', { controllerId, onEvent: emit });
      const now = onField(game, me.card.instanceId);
      if (now) now.card.attachedTo = host.card.instanceId;
      notes.push(`${name} returns attached to ${definitionFor(game, host.card)?.name || 'that creature'}.`);
      return true;
    }
    default: return false;
  }
}
