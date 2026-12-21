// Phase 14 batch 68 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Singe-Mind Ogre: "Target player reveals a card at random from their hand, then loses life equal to that card's mana value."
//  - Valleymaker: "Choose a player. That player adds {G}{G}{G}." (the chosen player gets the mana; a 'player' requirement)
//  - Azra Bladeseeker: "each player on your team may discard a card, then each player who discarded a card this way draws a card" (no teams in the engine: only you)
//  - Barbarian Bully: "<effect> unless a player has this creature deal N damage to them." (the Browbeat reading: any player may take it; if no one does, the effect)
//  - Pyromancy: "This enchantment deals damage to any target equal to the mana value of the discarded card." (the cost "Discard a card at random" is now random: ops.js)
//  - Auriok Siege Sled: "Target artifact creature blocks this creature this turn if able."
//  - Temporal Conqueror: "Mill three cards. Then return a land card from your graveyard to your hand. If you can't, create a Treasure token."
//  - Crag Saurian: "Whenever a source deals damage to this creature, that source's controller gains control of this creature."
//  - Curse Artifact: "At the beginning of the upkeep of enchanted artifact's controller, this Aura deals 2 damage to that player unless they sacrifice that artifact."
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const selfRx = sourceName => { const n = String(sourceName || '').trim(), short = n.split(',')[0].trim(); return `(?:this (?:creature|permanent|artifact|enchantment|aura)|${[n, short].filter(Boolean).map(esc).join('|') || 'this card'})`; };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB178C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '').replace(/\. activate only [^.]*$/i, '');   // the restriction is checked by activation-b64r.js (abilities.js flags one it can't read)
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const SELF = selfRx(sourceName);

  // ---- Singe-Mind Ogre ----
  if (/^target player reveals a card at random from their hand, then loses life equal to that card's mana value$/i.test(s)) {
    const probe = c('Target player discards a card at random.');
    if (!ok(probe) || probe.requirements.length !== 1 || probe.requirements[0].kind !== 'player' || probe.requirements[0].scope !== 'player') return null;
    const pr = probe.requirements[0];
    return done([{ kind: 'b178C-reveal-lose', playerBind: pr.bind }], [pr]);
  }

  // ---- Valleymaker ----
  if ((m = s.match(/^choose a player\. that player adds (\{[WUBRGC]\}(?:\{[WUBRGC]\})*)$/i))) {
    const r = c(`That player adds ${m[1]}.`);
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'add-mana' || e.forPlayerBind !== 'eventPlayer' || r.requirements.length) return null;
    return done([{ ...e, forPlayerBind: 'playerB178C' }], [{ kind: 'player', bind: 'playerB178C', scope: 'player', label: 'Choose a player' }]);
  }

  // ---- Azra Bladeseeker (no teams: "each player on your team" is you) ----
  if (/^each player on your team may discard a card, then each player who discarded a card this way draws a card$/i.test(s)) {
    const r = c('You may discard a card. If you do, draw a card.');
    if (!ok(r) || r.effects.length !== 4 || r.effects[0].test !== 'chosen' || r.effects[1].kind !== 'discard' || r.effects[3].kind !== 'draw' || r.requirements.length !== 2) return null;
    return done(r.effects, r.requirements);
  }

  // ---- Barbarian Bully: "<effect> unless a player has SELF deal N damage to them" ----
  if ((m = s.match(new RegExp(`^(${SELF} gets [+-]\\d+/[+-]\\d+ until end of turn) unless a player has ${SELF} deal (\\d+) damage to them$`, 'i')))) {
    const r = c(`Any player may have ${sourceName} deal ${m[2]} damage to them. If no one does, ${m[1]}.`);
    if (!ok(r) || r.unsupported.length || r.effects[0].kind !== 'b160C-any-player-takes' || r.effects.length !== 2 || r.effects[1].kind !== 'pump') return null;
    return done(r.effects, r.requirements);
  }

  // ---- Pyromancy: the damage is the mana value of the card discarded as the cost ----
  if (new RegExp(`^${SELF} deals damage to any target equal to the mana value of the discarded card$`, 'i').test(s)) {
    const r = c(`${sourceName} deals damage to any target equal to the discarded card's mana value.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[0].amount?.kind !== 'b101-discarded' || r.effects[1].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].scope !== 'any target') return null;
    return done(r.effects, r.requirements);
  }

  // ---- Auriok Siege Sled ----
  if (new RegExp(`^target artifact creature blocks ${SELF} this turn if able$`, 'i').test(s)) {
    const r = c('Target creature blocks this creature this turn if able.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'force-block' || r.effects[0].attackerBind !== 'sourceId' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== 'target creature') return null;
    return done(r.effects, [{ ...r.requirements[0], scope: 'target artifact creature', label: 'target artifact creature' }]);
  }

  // ---- Temporal Conqueror ----
  if ((m = s.match(/^mill (\w+) cards\. then return a land card from your graveyard to your hand\. if you can't, create a treasure token$/i))) {
    const r = c(`Mill ${m[1]} cards. Then return a land card from your graveyard to your hand.`), t = c('Create a Treasure token.');
    if (!ok(r) || !ok(t) || r.effects.length !== 2 || r.effects[0].kind !== 'mill' || r.effects[1].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi'
      || r.requirements[0].filter !== 'land' || r.requirements[0].min !== 1 || r.requirements[0].max !== 1 || !(r.requirements[0].plusMill > 0) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token') return null;
    return done([...r.effects, { kind: 'b178C-if-none', bind: r.effects[1].bind, then: t.effects }], r.requirements);
  }

  // ---- Blademane Baku: "For each counter removed, this creature gets +2/+0 until end of turn." (the cost counts them: ops.js costCount) ----
  if ((m = s.match(new RegExp(`^for each counter removed, ${SELF} gets \\+(\\d+)/\\+0 until end of turn$`, 'i'))))
    return done([{ kind: 'b178C-pump-per-removed', power: Number(m[1]) }]);

  // ---- Mercadian Lift: X is the number of counters removed as the cost (bindings.X, chosen first) ----
  if (/^(?:you may )?put a creature card with mana value X from your hand onto the battlefield$/i.test(s)) {   // (ops.js strips a leading "you may" and asks it itself)
    const r = c('You may put a creature card with mana value equal to the number of charge counters on this artifact from your hand onto the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'hand-to-battlefield-any' || r.requirements.length !== 1 || r.requirements[0].kind !== 'hand-card' || r.requirements[0].fitsWords !== 'creature with mana value X') return null;
    return done(r.effects, [{ ...r.requirements[0], label: 'a creature card with mana value X, to put onto the battlefield' }]);
  }

  // ---- Funeral March: "its controller sacrifices a creature of their choice" (the leaving creature's controller: eventController) ----
  if (/^its controller sacrifices a creature of their choice$/i.test(s)) {
    const r = c('That player sacrifices a creature of their choice.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.playerBind !== 'eventPlayer' || e.filter !== 'creature' || e.amount !== 1 || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.playerBind !== 'eventPlayer') return null;
    return done([{ ...e, playerBind: 'eventController' }], [{ ...q, playerBind: 'eventController' }]);
  }

  // ---- Telim'Tor: "all attacking creatures with flanking get +1/+1 until end of turn" (the attacking-creatures-with-<keyword> reading, keyword flanking) ----
  if ((m = s.match(/^all attacking creatures with flanking get \+(\d+)\/\+(\d+) until end of turn$/i))) {
    const r = c(`Attacking creatures with flying get +${m[1]}/+${m[2]} until end of turn.`);
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || e.kind !== 'pump-each' || e.scope !== 'all' || e.filter !== 'b120B:creatures~kw:flying~att') return null;
    return done([{ ...e, filter: 'b120B:creatures~kw:flanking~att' }]);
  }

  // ---- Crag Saurian ----
  if (new RegExp(`^that source's controller gains control of ${SELF}$`, 'i').test(s)) return done([{ kind: 'b178C-take-control' }]);

  // ---- Puppet Master: the pay offer only comes if the first return really happened (the card is in its owner's hand now) ----
  if ((m = s.match(/^return that card to its owner's hand\. if that card is returned to its owner's hand this way, you may pay ((?:\{[^}]+\})+)\. if you do, return this card to its owner's hand$/i))) {
    const r = c(`Return that card to its owner's hand. You may pay ${m[1]}. If you do, return this card to its owner's hand.`);
    if (!ok(r) || r.requirements.length || r.effects.length !== 3 || r.effects[0].kind !== 'bounce' || r.effects[0].bind !== 'thatCard' || r.effects[1].kind !== 'may-pay' || r.effects[1].skip !== 1 || r.effects[2].kind !== 'return-self-hand') return null;
    return done([r.effects[0], { kind: 'condition', test: 'b178C-in-hand', bind: 'thatCard', skip: 2 }, r.effects[1], r.effects[2]]);
  }

  // ---- Curse Artifact ----
  if ((m = s.match(new RegExp(`^${SELF} deals (\\d+) damage to that player unless they sacrifice that artifact$`, 'i')))) {
    const bind = 'sacB178C';
    return done([{ kind: 'b178C-sac-or-damage', bind, amount: Number(m[1]), sourceName }], [{ kind: 'b178C-sac-or-damage', bind, amount: Number(m[1]), label: 'sacrifice the enchanted artifact or take damage' }]);
  }
  return null;
}

/** conditionHolds hook: undefined when the test is not ours. */
export function conditionHoldsB178C(game, controllerId, effect, bindings = {}) {
  if (effect.test !== 'b178C-in-hand') return undefined;
  const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
  return !!hit && hit.zone === 'hand';
}

const hostOf = (game, sourceId) => { const aura = sourceId ? locateCardInGame(game, sourceId) : null; const id = aura?.card?.attachedTo; return id ? locateCardInGame(game, id) : null; };

/** Apply: returns true when it handled the effect. */
export function applyB178C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b178C-')) return false;

  if (k === 'b178C-reveal-lose') {
    const who = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!who) { notes.push('There is no player to reveal a card.'); return true; }
    const hand = who.deck.hand || [];
    if (!hand.length) { notes.push(`${who.displayName} has no cards in hand to reveal.`); return true; }
    const card = hand[Math.floor(Math.random() * hand.length)], def = definitionFor(game, card);
    const mv = Math.max(0, Number(def?.manaValue ?? def?.cmc ?? 0) || 0);
    notes.push(`${who.displayName} reveals ${def?.name || 'a card'} (mana value ${mv}) at random.`);
    if (mv > 0) { bindings.__b178Cp = who.playerId; run([{ kind: 'life', scope: 'you', amount: mv, deltaSign: -1, forPlayerBind: '__b178Cp' }]); }
    return true;
  }

  if (k === 'b178C-pump-per-removed') {
    const n = Math.max(0, Number(bindings.costCount || 0)) * effect.power;
    if (n > 0) { const r = run([{ kind: 'pump', bind: 'sourceId', power: n, toughness: 0, expires: 'cleanup' }]); if (Array.isArray(r)) notes.push(...r); }
    else notes.push('No counters were removed.');
    return true;
  }

  if (k === 'b178C-if-none') {
    const picked = [].concat(bindings[effect.bind] || []);
    if (picked.length) return true;
    notes.push('No land card could be returned.');
    const r = run(effect.then); if (Array.isArray(r)) notes.push(...r);
    return true;
  }

  if (k === 'b178C-take-control') {
    const to = bindings.eventController, hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!to || !hit || hit.zone !== 'battlefield') return true;
    if ((hit.card.controllerId || hit.player?.playerId) === to) return true;
    if (!(game.players || []).some(p => p.playerId === to && !p.eliminated)) return true;
    changeControl(game, hit.card.instanceId, to, { untilEndOfTurn: false, bindings });
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} changes control.`);
    return true;
  }

  if (k === 'b178C-sac-or-damage') {
    const host = hostOf(game, bindings.sourceId);
    if (!host || host.zone !== 'battlefield') { notes.push('The enchanted artifact is gone.'); return true; }
    const who = host.card.controllerId || host.player.playerId, ans = bindings[effect.bind];
    if (ans && ans.mode === 'sacrifice') {
      const n = definitionFor(game, host.card)?.name || 'the artifact';
      moveCard(game, host.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${(game.players.find(p => p.playerId === who) || {}).displayName || 'The player'} sacrifices ${n}.`);
    } else {
      bindings.__b178Cd = who;
      run([{ kind: 'damage', amount: effect.amount, bind: '__b178Cd', sourceName: effect.sourceName }]);
    }
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB178C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b178C-sac-or-damage') return false;
  const host = hostOf(game, bindings.sourceId);
  if (!host || host.zone !== 'battlefield') { bindings[req.bind] = null; return true; }
  const q = (game.players || []).find(p => p.playerId === (host.card.controllerId || host.player.playerId));
  const n = definitionFor(game, host.card)?.name || 'the artifact';
  const mode = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Effect'} — ${q.displayName}`, prompt: `${q.displayName}: take ${req.amount} damage unless you sacrifice ${n}.`,
    options: [{ id: 'damage', label: `Take ${req.amount} damage` }, { id: 'sacrifice', label: `Sacrifice ${n}` }] }));
  bindings[req.bind] = { mode: mode === 'sacrifice' ? 'sacrifice' : 'damage' };
  return true;
}
