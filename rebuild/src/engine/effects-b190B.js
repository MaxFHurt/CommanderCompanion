// Card rules batch 80 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Lava Runner, Dermoplasm, Shifty Doppelganger, Mind Extraction, Happy Hogan, Conjurer's Ban, Seraph, Krovikan Vampire,
//    Circle of Protection: Shadow, Samite Ministration, Guard Dogs, Energy Vortex, Psychic Allergy, The Fallen,
//    Venomous Breath, Shorecrasher Elemental, Mangara's Blessing, Psychic Purge.
//  - "Beam me up {cost}" (casting.js offers it, ops.js returns the creature), "Activate only" parts of Trade Caravan and Grim Repriser.
//  - "A spell or ability an opponent controls causes you to discard" is now checked (triggers.js), and such a line in an instant or
//    sorcery is no longer also done when the spell is cast (Guerrilla Tactics dealt 4 more damage).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';
import { faceDownDefinition, FACE_DOWN_ID } from './face-down.js';
import { queueTriggers } from './triggers.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const turnOf = game => Number(game.turnNumber || 0);
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const controllerOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, card) => definitionFor(game, card)?.name || 'It';

const DISCARD_CAUSE = 'a spell or ability an opponent controls causes you to discard';
/** Is this a "… a spell or ability an opponent controls causes you to discard …" trigger? (triggers.js, ops.js) */
export const isDiscardCauseB190B = text => String(text || '').toLowerCase().includes(DISCARD_CAUSE);
/** Such a trigger fires only for a discard caused by an opponent's spell or ability (not a cost, not the cleanup step). */
export function discardCauseFitsB190B(t, event, row) {
  if (!event.byController || event.byController === row.player.playerId || event.cost) return false;
  if (/causes you to discard a card/i.test(t) || /causes you to discard cards/i.test(t)) return event.playerId === row.player.playerId;
  return event.sourceId === row.card.instanceId;
}

const BEAM = /(?:^|\n)\s*Beam me up ((?:\{[^}]+\})+)[^\n]*/i;
/** casting.js: the "Beam me up" cost, or null. */
export const beamCostB190B = text => String(text || '').match(BEAM)?.[1] || null;

/** activation-b64r.js "Activate only …" parts. */
export function activationPartB190B(s) {
  if (/^during an opponent'?s upkeep$/i.test(s)) return (g, pl) => g.activePlayerId !== pl.playerId && g.phase === 'upkeep' ? null : 'Only during an opponent\u2019s upkeep.';
  if (/^if an opponent has been dealt noncombat damage this turn$/i.test(s)) return (g, pl) => g.b190Bnoncombat?.turn === g.turnNumber && g.b190Bnoncombat.players.some(id => id !== pl.playerId) ? null : 'Only if an opponent has been dealt noncombat damage this turn.';
  return null;
}

// ---------------------------------------------------------------------------------------------
// Events (triggers.js queueTriggers): noncombat damage, who The Fallen has damaged, blocks this turn, creatures that died after damage.
const hasText = (game, card, re) => re.test(String(definitionFor(game, card)?.oracleText || ''));
const FALLEN = /each opponent and planeswalker it has dealt damage to this game/i;
const VAMPIRE = /if a creature dealt damage by this creature this turn died, put that card onto the battlefield/i;
export function noteB190B(game, event) {
  if (!event) return;
  const turn = turnOf(game), dealt = Number(event.amount || 0) > 0;
  if (event.type === 'damage-player' && !event.combat && dealt && event.playerId) {
    if (game.b190Bnoncombat?.turn !== turn) game.b190Bnoncombat = { turn, players: [] };
    if (!game.b190Bnoncombat.players.includes(event.playerId)) game.b190Bnoncombat.players.push(event.playerId);
  }
  if (dealt && event.sourceId && ['damage-player', 'combat-damage-player', 'damage-permanent', 'combat-damage-creature'].includes(event.type)) {
    const src = onField(game, event.sourceId);
    if (src && hasText(game, src.card, FALLEN)) {
      const hit = src.card.b190Bhit || (src.card.b190Bhit = { players: [], walkers: [] });
      if (/player/.test(event.type)) { if (event.playerId && !hit.players.includes(event.playerId)) hit.players.push(event.playerId); }
      else {
        const id = event.targetId || event.permanentId || event.damagedId, t = onField(game, id);
        if (t && isType(definitionFor(game, t.card), 'Planeswalker') && !hit.walkers.includes(id)) hit.walkers.push(id);
      }
    }
  }
  if (event.type === 'blocks' && event.blockerId && event.attackerId) {
    if (game.b190Bblocks?.turn !== turn) game.b190Bblocks = { turn, pairs: [] };
    game.b190Bblocks.pairs.push([event.blockerId, event.attackerId]);
  }
  if (event.type === 'dies' && event.sourceId && !event.token) {
    for (const by of event.damagedByIds || []) {
      const src = onField(game, by);
      if (!src || !hasText(game, src.card, VAMPIRE)) continue;
      if (game.b190Bdied?.turn !== turn) game.b190Bdied = { turn, by: {} };
      (game.b190Bdied.by[by] = game.b190Bdied.by[by] || []).push(event.sourceId);
    }
  }
}

/** flow.js: "Sacrifice the creature when you lose control of this creature" (Seraph, Krovikan Vampire). Returns true if something was sacrificed. */
export function leashB190B(game) {
  let any = false;
  for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
    const leash = c.b190Bleash;
    if (!leash) continue;
    const at = locateCardInGame(game, leash.sourceId), src = at?.zone === 'battlefield' ? at : null;   // a phased-out source is still controlled
    if (src && controllerOf(src) === leash.playerId) continue;
    delete c.b190Bleash;
    // Only the player who got it can sacrifice it.
    if ((c.controllerId || p.playerId) !== leash.playerId) continue;
    moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: e => queueTriggers(game, e) });
    any = true;
  }
  return any;
}

/** effects.js preventDamage / combat.js: Samite Ministration gains life for damage it prevents from a black or red source. */
export function preventedB190B(game, shield, sourceId, used) {
  const x = shield.b190B;
  if (!x || used <= 0) return;
  const hit = sourceId ? locateCardInGame(game, sourceId) : null;
  const card = hit?.card || (game.stack || []).find(s => s.card?.instanceId === sourceId)?.card;
  const colors = card ? definitionFor(game, card)?.colors || [] : [];
  const p = playerOf(game, x.playerId);
  if (p && colors.some(c => c === 'B' || c === 'R')) {
    p.life += used;
    game.log?.unshift?.({ text: `${p.displayName} gains ${used} life (${x.source}).`, turn: game.turnNumber, at: new Date().toISOString() });
  }
}

/** entry.js cantPlayEntry: Conjurer's Ban, until the caster's next turn. */
export function nameBanB190B(game, def) {
  const names = [String(def?.name || ''), ...String(def?.name || '').split(' // ')].map(n => n.toLowerCase());
  const live = (game.nameBansB190B || []).find(b => !(game.activePlayerId === b.playerId && turnOf(game) > b.turn) && names.includes(b.name.toLowerCase()));
  return live ? `${live.source}: ${def.name} can't be cast or played.` : null;
}
/** flow.js untap step: the bans that end as this player's turn starts. */
export function turnStartB190B(game, playerId) {
  if (game.nameBansB190B) game.nameBansB190B = game.nameBansB190B.filter(b => !(b.playerId === playerId && turnOf(game) > b.turn) && !playerOf(game, b.playerId)?.eliminated);
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB190B(text, compileFn, sourceName = 'This card') {
  if (!compileFn) return null;
  const raw = String(text || '');
  const c = t => compileFn(t, { sourceName });
  // "Beam me up {cost}" is a way to cast the card (casting.js), not something it does.
  if (BEAM.test(raw)) { const rest = raw.replace(BEAM, '').trim(); if (rest) { const r = c(rest); return ok(r) ? r : null; } }
  // A discard trigger line of an instant or sorcery is a triggered ability (triggers.js), not part of the spell.
  { const lines = raw.split('\n'), rest = lines.filter(l => !(/^(?:When|Whenever) a spell or ability an opponent controls causes you to discard /i.test(l.trim())));
    if (lines.length > 1 && rest.length && rest.length < lines.length) { const r = c(rest.join('\n')); return ok(r) ? r : null; } }
  const s = norm(raw);
  if (!s) return null;
  let m;
  const ask = (bind, mode, extra = {}) => ({ kind: 'b190B-ask', bind, mode, ...extra });

  if (/^that spell or ability's controller sacrifices a land of their choice$/i.test(s)) { const r = c('that player sacrifices a land of their choice.'); return ok(r) ? r : null; }
  if (/^(?:you may )?put a creature card with a morph ability from your hand onto the battlefield face up\. If you do, return this creature to its owner's hand$/i.test(s))
    return done([{ kind: 'b190B-morph-drop', bind: 'morphB190B' }], [ask('morphB190B', 'morph-hand')]);
  if (/^(?:you may )?put a creature card from your hand onto the battlefield\. If you do, that creature gains haste until end of turn\. At the beginning of the next end step, sacrifice that creature\. If you do, return this card to the battlefield$/i.test(s))
    return done([{ kind: 'b190B-shifty', bind: 'shiftyB190B' }], [ask('shiftyB190B', 'creature-hand')]);
  if (/^Target player reveals their hand and discards all cards of each of the sacrificed creature's colors$/i.test(s))
    return done([{ kind: 'b190B-discard-colors', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  if (/^the owner of target creature an opponent controls puts it into their library second from the top or on the bottom$/i.test(s)) {
    const r = c('Destroy target creature an opponent controls.');
    const req = r?.requirements?.[0];
    return req ? done([{ kind: 'b190B-second-or-bottom', bind: req.bind, whereBind: 'whereB190B' }], [req, ask('whereB190B', 'second-or-bottom', { targetBind: req.bind })]) : null;
  }
  if (/^Choose a card name\. Until your next turn, spells with the chosen name can't be cast and lands with the chosen name can't be played\.\s*(?:\n|$| )Draw a card$/i.test(s))
    return done([{ kind: 'b190B-name-ban', bind: 'nameB190B' }, ...c('Draw a card.').effects], [ask('nameB190B', 'card-name')]);
  if (/^put that card onto the battlefield under your control at the beginning of the next end step\. Sacrifice the creature when you lose control of this creature$/i.test(s))
    return done([{ kind: 'b190B-seraph' }]);
  if (/^if a creature dealt damage by this creature this turn died, put that card onto the battlefield under your control\. Sacrifice it when you lose control of this creature$/i.test(s))
    return done([{ kind: 'b190B-vampire' }]);
  if (/^The next time a creature of your choice with shadow would deal damage to you this turn, prevent that damage$/i.test(s))
    return done([{ kind: 'b110-prevent-from', bind: 'shadowB190B', to: 'you', once: true }], [ask('shadowB190B', 'shadow-source')]);
  if (/^Prevent all damage that would be dealt to you this turn by a source of your choice\. Whenever damage from a black or red source is prevented this way this turn, you gain that much life$/i.test(s))
    return done([{ kind: 'b190B-samite', bind: 'sourceB190B' }], [{ kind: 'b110-pick-source', bind: 'sourceB190B', colors: [], label: 'a source of damage' }]);
  if (/^Choose a permanent you control\. Prevent all combat damage target creature would deal this turn if it shares a color with that permanent$/i.test(s)) {
    const req = c('Destroy target creature.')?.requirements?.[0];
    return req ? done([{ kind: 'b190B-guard', bind: req.bind, mineBind: 'mineB190B' }], [req, ask('mineB190B', 'own-permanent')]) : null;
  }
  if (/^this (?:enchantment|permanent) deals (\d+) damage to that player unless they pay \{1\} for each vortex counter on this (?:enchantment|permanent)$/i.test(s)) {
    const r = c(s.replace(/\{1\} for each vortex counter on this \w+$/i, '{1}.'));
    return ok(r) && r.effects[0].kind === 'unless-pays' ? done(r.effects.map((e, i) => (i ? e : { ...e, b190Bcounter: 'vortex' })), r.requirements) : null;
  }
  if (/^this (?:enchantment|permanent) deals X damage to that player, where X is the number of nontoken permanents of the chosen color they control$/i.test(s))
    return done([{ kind: 'b190B-allergy' }]);
  if (/^destroy this enchantment unless you sacrifice two Islands$/i.test(s))
    return done([{ kind: 'b190B-two-islands', bind: 'islandsB190B', then: c('Destroy this enchantment.').effects || [] }], [ask('islandsB190B', 'two-islands')]);
  if (/^this creature deals 1 damage to each opponent and planeswalker it has dealt damage to this game$/i.test(s))
    return done([{ kind: 'b190B-fallen' }]);
  if ((m = s.match(/^Choose target creature\. At this turn's next end of combat, destroy all creatures that blocked or were blocked by it this turn$/i))) {
    const req = c('Destroy target creature.')?.requirements?.[0];
    return req ? done([{ kind: 'b190B-venom', bind: req.bind }], [req]) : null;
  }
  if (/^Exile this creature, then return it to the battlefield face down under its owner's control$/i.test(s))
    return done([{ kind: 'b190B-hide' }]);
  if (/^you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step$/i.test(s)) {
    const r = c('You gain 2 life.');
    return ok(r) ? done([...r.effects, { kind: 'b190B-self-back-later' }]) : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** Choices made as the spell or ability resolves (requirement kind b190B-ask). */
export function gatherB190B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b190B-ask') return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const def = x => definitionFor(game, x);
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const one = (who, prompt, rows, extra = {}) => {
    if (!rows.length) return null;
    const v = ask(`${key}:one`, () => ({ ...head(who), kind: 'choose-one', prompt, options: rows, ...extra }));
    return rows.some(o => o.id === v) ? v : null;
  };
  const none = { allowNone: true, noneLabel: 'None' };
  const hand = () => (me.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId);
  bindings[req.bind] = null;
  if (req.mode === 'morph-hand') bindings[req.bind] = one(me, 'You may put a creature card with a morph ability from your hand onto the battlefield.', hand().filter(x => isType(def(x), 'Creature') && /(?:^|\n)\s*(?:Morph|Megamorph)\b/i.test(def(x)?.oracleText || '')).map(x => util.cardOption(game, x, me, 'Your hand')), { ...none, private: true });
  else if (req.mode === 'creature-hand') bindings[req.bind] = one(me, 'You may put a creature card from your hand onto the battlefield.', hand().filter(x => isType(def(x), 'Creature')).map(x => util.cardOption(game, x, me, 'Your hand')), { ...none, private: true });
  else if (req.mode === 'shadow-source') bindings[req.bind] = one(me, 'Choose a creature with shadow.', (game.players || []).flatMap(q => (q.deck.battlefield || []).filter(x => !x.phasedOut && isType(def(x), 'Creature') && cardHasKeyword(x, def(x), 'Shadow', game)).map(x => util.cardOption(game, x, q, q.displayName))));
  else if (req.mode === 'own-permanent') bindings[req.bind] = one(me, 'Choose a permanent you control.', (me.deck.battlefield || []).filter(x => !x.phasedOut).map(x => util.cardOption(game, x, me, 'You control')));
  else if (req.mode === 'second-or-bottom') {
    const h = onField(game, bindings[req.targetBind]);
    const owner = h ? playerOf(game, h.card.ownerId) || h.player : null;
    if (owner) bindings[req.bind] = one(owner, `Put ${nameOf(game, h.card)} second from the top of your library, or on the bottom?`, [{ id: 'second', label: 'Second from the top' }, { id: 'bottom', label: 'On the bottom' }]) || 'bottom';
  } else if (req.mode === 'card-name') {
    const seen = [...new Set((game.players || []).filter(q => q.playerId !== me.playerId).concat(me).flatMap(q => [...(q.deck.battlefield || []), ...(q.deck.graveyard || []), ...(q.deck.exile || []), ...(q.deck.commandZone || [])]).filter(x => !x.faceDownKind).map(x => def(x)?.name).filter(Boolean))];
    bindings[req.bind] = String(ask(`${key}:name`, () => ({ ...head(me), kind: 'text', prompt: 'Choose any card name.', suggestions: seen, private: false })) || '').trim() || null;
  } else if (req.mode === 'two-islands') {
    const rows = (me.deck.battlefield || []).filter(x => !x.phasedOut && /\bIsland\b/.test(def(x)?.typeLine || '') && (x.controllerId || me.playerId) === me.playerId).map(x => util.cardOption(game, x, me, 'You control'));
    if (rows.length >= 2) {
      const v = [].concat(ask(`${key}:islands`, () => ({ ...head(me), kind: 'choose-many', prompt: 'Sacrifice two Islands? Choose two, or none to lose the enchantment.', options: rows, min: 0, max: 2 })) || []).filter(id => rows.some(o => o.id === id));
      bindings[req.bind] = v.length === 2 ? v : null;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
const later = (game, controllerId, bindings, event, effect) => {
  const src = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card;
  game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event, whose: 'any', afterTurn: turnOf(game) - 1 }, effects: [effect], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.realDefinitionId || src?.definitionId || null, sourceName: src ? definitionFor(game, src)?.name || 'Delayed effect' : 'Delayed effect' }];
};

export function applyB190B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { onEvent: emitFx, ...opts });
  const inZone = (id, zone) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === zone ? h : null; };
  const enter = (id, leash) => {
    move(id, 'battlefield', { controllerId });
    const h = onField(game, id);
    if (h && leash && onField(game, leash) && controllerOf(onField(game, leash)) === controllerId) h.card.b190Bleash = { sourceId: leash, playerId: controllerId };
    if (h) notes.push(`${nameOf(game, h.card)} returns to the battlefield.`);
  };
  switch (effect.kind) {
    case 'b190B-morph-drop': {
      const id = bindings[effect.bind];
      if (!inZone(id, 'hand')) return;
      move(id, 'battlefield', { controllerId });
      if (onField(game, bindings.sourceId)) move(bindings.sourceId, 'hand');
      return;
    }
    case 'b190B-shifty': {
      const id = bindings[effect.bind];
      if (!inZone(id, 'hand')) return;
      move(id, 'battlefield', { controllerId });
      if (!onField(game, id)) return;
      run([{ kind: 'grant-keyword', bind: 'eventCard', keyword: 'haste', enabled: true, expires: 'cleanup' }], { eventCard: id });
      later(game, controllerId, bindings, 'end-step', { kind: 'b190B-shifty-end', cardId: id, selfId: bindings.sourceId });
      return;
    }
    case 'b190B-shifty-end': {
      const h = onField(game, effect.cardId);
      if (!h || controllerOf(h) !== controllerId) return;
      const name = nameOf(game, h.card);
      move(effect.cardId, 'graveyard', { moveReason: 'sacrifice' });
      notes.push(`${name} is sacrificed.`);
      const self = inZone(effect.selfId, 'exile');
      if (self) { move(effect.selfId, 'battlefield', { controllerId: self.card.ownerId || controllerId }); notes.push(`${nameOf(game, self.card)} returns to the battlefield.`); }
      return;
    }
    case 'b190B-discard-colors': {
      const p = playerOf(game, bindings[effect.playerBind]);
      if (!p) return;
      const colors = bindings.sacrificedColors || [];
      const cards = (p.deck.hand || []).filter(x => (definitionFor(game, x)?.colors || []).some(col => colors.includes(col)));
      notes.push(`${p.displayName} reveals ${(p.deck.hand || []).map(x => nameOf(game, x)).join(', ') || 'an empty hand'}.`);
      for (const card of cards) {
        const def = definitionFor(game, card);
        move(card.instanceId, 'graveyard');
        emitFx({ type: 'discard', playerId: p.playerId, sourceId: card.instanceId, definitionId: card.definitionId, typeLine: def?.typeLine || '' });
      }
      notes.push(cards.length ? `${p.displayName} discards ${cards.length} card${cards.length === 1 ? '' : 's'}.` : `${p.displayName} discards nothing.`);
      return;
    }
    case 'b190B-second-or-bottom': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      const second = bindings[effect.whereBind] === 'second', name = nameOf(game, h.card), id = h.card.instanceId;
      move(id, 'library', { position: second ? 1 : 'bottom' });
      notes.push(`${name} is put ${second ? 'second from the top' : 'on the bottom'} of its owner's library.`);
      return;
    }
    case 'b190B-name-ban': {
      const n = bindings[effect.bind];
      if (!n) return;
      const src = (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || locateCardInGame(game, bindings.sourceId)?.card;
      game.nameBansB190B = [...(game.nameBansB190B || []), { name: n, playerId: controllerId, turn: turnOf(game), source: src ? nameOf(game, src) : 'An effect' }];
      notes.push(`Spells named ${n} can't be cast and lands named ${n} can't be played until ${me?.displayName}'s next turn.`);
      return;
    }
    case 'b190B-seraph': {
      if (bindings.eventCard && bindings.eventCard !== bindings.sourceId) later(game, controllerId, bindings, 'end-step', { kind: 'b190B-seraph-return', cardId: bindings.eventCard, leash: bindings.sourceId });
      return;
    }
    case 'b190B-seraph-return': {
      if (inZone(effect.cardId, 'graveyard')) enter(effect.cardId, effect.leash);
      return;
    }
    case 'b190B-vampire': {
      const ids = game.b190Bdied?.turn === turnOf(game) ? game.b190Bdied.by[bindings.sourceId] || [] : [];
      for (const id of [...new Set(ids)]) if (inZone(id, 'graveyard')) enter(id, bindings.sourceId);
      return;
    }
    case 'b190B-samite': {
      const id = bindings[effect.bind];
      if (!id) { notes.push('There is no source to choose.'); return; }
      const card = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card;
      game.damagePrevention = [...(game.damagePrevention || []), { targetId: controllerId, sourceId: id, amount: 99999, expires: 'cleanup', b190B: { playerId: controllerId, source: card ? nameOf(game, card) : 'Samite Ministration' } }];
      notes.push('Damage to you from the chosen source is prevented this turn.');
      return;
    }
    case 'b190B-guard': {
      const t = onField(game, bindings[effect.bind]), mine = onField(game, bindings[effect.mineBind]);
      if (!t || !mine) return;
      const colors = definitionFor(game, mine.card)?.colors || [];
      if (!(definitionFor(game, t.card)?.colors || []).some(col => colors.includes(col))) { notes.push(`${nameOf(game, t.card)} shares no color with ${nameOf(game, mine.card)}, so nothing is prevented.`); return; }
      game.damagePrevention = [...(game.damagePrevention || []), { anyTarget: true, sourceId: t.card.instanceId, amount: 99999, expires: 'cleanup', b127A: { combatOnly: true } }];
      notes.push(`All combat damage ${nameOf(game, t.card)} would deal this turn is prevented.`);
      return;
    }
    case 'b190B-allergy': {
      const p = playerOf(game, bindings.eventPlayer);
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      const color = src?.chosenColor;
      if (!p || !color) return;
      const n = (game.players || []).flatMap(q => (q.deck.battlefield || []).filter(x => !x.phasedOut && (x.controllerId || q.playerId) === p.playerId && !x.token && (definitionFor(game, x)?.colors || []).includes(color))).length;
      if (n > 0) run([{ kind: 'damage', amount: n, bind: 'eventPlayer', sourceName: nameOf(game, src) }]);
      return;
    }
    case 'b190B-two-islands': {
      const ids = bindings[effect.bind];
      if (ids && ids.every(id => onField(game, id))) { for (const id of ids) move(id, 'graveyard', { moveReason: 'sacrifice' }); notes.push(`${me?.displayName} sacrifices two Islands.`); return; }
      run(effect.then);
      return;
    }
    case 'b190B-fallen': {
      const src = onField(game, bindings.sourceId), hit = src?.card.b190Bhit || bindings.eventLast?.b190Bhit;
      if (!hit) return;
      for (const pid of hit.players) { const p = playerOf(game, pid); if (p && pid !== controllerId && !p.eliminated) run([{ kind: 'damage', amount: 1, bind: 'fallenB190B', sourceName: 'The Fallen' }], { fallenB190B: pid }); }
      for (const id of hit.walkers) if (onField(game, id)) run([{ kind: 'damage', amount: 1, bind: 'fallenB190B', sourceName: 'The Fallen' }], { fallenB190B: id });
      return;
    }
    case 'b190B-venom': {
      const id = bindings[effect.bind];
      if (onField(game, id)) later(game, controllerId, bindings, 'end-combat', { kind: 'b190B-venom-end', cardId: id, turn: turnOf(game) });
      return;
    }
    case 'b190B-venom-end': {
      if (effect.turn !== turnOf(game) || game.b190Bblocks?.turn !== effect.turn) return;
      const ids = new Set();
      for (const [blocker, attacker] of game.b190Bblocks.pairs) { if (blocker === effect.cardId) ids.add(attacker); if (attacker === effect.cardId) ids.add(blocker); }
      for (const id of ids) if (onField(game, id)) run([{ kind: 'destroy', bind: 'venomB190B' }], { venomB190B: id });
      return;
    }
    case 'b190B-hide': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      const id = h.card.instanceId, owner = h.card.ownerId || h.player.playerId;
      move(id, 'exile');
      if (!inZone(id, 'exile')) return;
      const real = locateCardInGame(game, id).card, d = definitionFor(game, real);
      move(id, 'battlefield', { controllerId: owner });
      const back = onField(game, id);
      if (!back) return;
      const mega = String(d?.oracleText || '').match(/(?:^|\n)\s*Megamorph ((?:\{[^}]+\})+)/i), morph = String(d?.oracleText || '').match(/(?:^|\n)\s*Morph ((?:\{[^}]+\})+)/i);
      game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition('morph');
      back.card.realDefinitionId = back.card.definitionId; back.card.definitionId = FACE_DOWN_ID; back.card.faceDownKind = 'morph';
      back.card.castFlags = { turnUpCost: (mega || morph)?.[1] || null, megamorph: !!mega };
      notes.push('It returns to the battlefield face down.');
      return;
    }
    case 'b190B-self-back-later': {
      later(game, controllerId, bindings, 'end-step', { kind: 'b190B-self-back', cardId: bindings.sourceId });
      return;
    }
    case 'b190B-self-back': {
      if (inZone(effect.cardId, 'graveyard')) { move(effect.cardId, 'hand'); notes.push('It returns to your hand.'); }
      return;
    }
  }
}
