// Card rules batch 71 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Sorin, Lord of Innistrad (−6): destroy up to three, then those that went to a graveyard return under your control.
//  - Turtle Lair: "Target Ninja or Turtle can't be blocked this turn."
//  - Szat's Will: each opponent sacrifices a creature they control with the greatest power (they choose among ties).
//  - Terra, Magical Adept: "Mill five cards. Put up to one enchantment card milled this way into your hand."
//  - Ravenous Tyrannosaurus: damage equal to its power, excess to the creature's controller.
//  - The Balrog of Moria: "you may exile it. When you do, for each opponent, exile up to one target creature that player controls."
//  - Pendant of Prosperity, Braids, Conjurer Adept: a player may put a card from their hand onto the battlefield.
//  - Nahiri's Resolve: exile any number of your nontoken artifacts/creatures; they return at your next upkeep.
//  - Gollum, Obsessed Stalker: opponents dealt combat damage this game by a creature with that name lose life.
//  - Aang, at the Crossroads: transform it at the beginning of the next upkeep.
//  - Outrageous Robbery: exile face down, look at and play them with mana of any type.
//  - Zara, Renegade Recruiter: a creature from the defending player's hand, tapped and attacking, back at the next end step.
//  - Grave Betrayal: the dead creature returns under your control at the next end step, with a counter, as a black Zombie.
//  - Faerie Artisans: a token copy that is also an artifact, then exile the other tokens made with this creature.
//  - Squee, Dubious Monarch: the attack token (the graveyard casting line is read by casting.js escapeCost).
//  - Danitha, Benalia's Hope: an Aura or Equipment from hand or graveyard onto the battlefield attached to her.
import { gatherB215A } from './effects-b215A.js';   // b215A
import { gatherB214A } from './effects-b214A.js';   // b214A
import { gatherB206A } from './effects-b206A.js';   // b206A
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C } from './effects.js';
import { canTarget, candidatesFor } from '../game/requirements.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { attach, enchantTarget, enchantSupported } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));

/** Is `name` this card's own name (full, the part before the comma, or a "this creature" phrase)? */
const isSelf = (name, sourceName) => {
  const a = String(name || '').trim().toLowerCase(), full = String(sourceName || '').trim().toLowerCase();
  return !!a && (a === full || a === full.split(',')[0].trim() || /^(?:it|this creature|this permanent)$/.test(a));
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB181C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const pick = (bind, mode, extra = {}) => ({ kind: 'b181C-pick', bind, mode, ...extra });

  // --- Sorin, Lord of Innistrad
  if (/^destroy up to three target creatures and\/or other planeswalkers\. return each card put into a graveyard this way to the battlefield under your control$/i.test(s)) {
    const a = c('Destroy up to three target creatures and/or other planeswalkers.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'destroy-many' || a.requirements.length !== 1 || a.requirements[0].kind !== 'multi-target') return null;
    return done([a.effects[0], { kind: 'b181C-return-destroyed' }], [{ ...a.requirements[0], excludeBind: 'sourceId' }]);
  }

  // --- Turtle Lair
  if (/^target ninja or turtle can't be blocked this turn$/i.test(s)) {
    const a = c("Target creature can't be blocked this turn.");
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'target' ? done(a.effects, [{ ...a.requirements[0], scope: 'target ninja or turtle creature', label: 'target Ninja or Turtle' }]) : null;
  }

  // --- Szat's Will
  if (/^each opponent sacrifices a creature they control with the greatest power$/i.test(s))
    return done([{ kind: 'b181C-sac-greatest', bind: 'greatestB181C' }], [pick('greatestB181C', 'greatest')]);

  // --- Terra, Magical Adept
  if ((m = s.match(/^mill (two|three|four|five|six|seven) cards\. put up to one (artifact|creature|enchantment|land) card milled this way into your hand$/i))) {
    const n = NUM[m[1].toLowerCase()], type = m[2].toLowerCase();
    return done([{ kind: 'mill', scope: 'you', amount: n }, { kind: 'b181C-take-milled', bind: 'milledB181C', type }], [pick('milledB181C', 'top', { n, type })]);
  }

  // --- Ravenous Tyrannosaurus
  if ((m = s.match(/^(.+?) deals damage equal to its power to up to one other target creature\. excess damage is dealt to that creature's controller instead$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b181C-excess-damage', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one other target creature', optional: true, excludeBind: 'sourceId' }]);

  // --- The Balrog of Moria
  if (/^you may exile it\. (?:when|if) you do, for each opponent, exile up to one target creature that player controls$/i.test(s))
    return done([{ kind: 'b181C-balrog', may: 'mayB181C', bind: 'perOppB181C' }],
      [{ kind: 'yes-no', bind: 'mayB181C', label: `Exile ${sourceName.split(',')[0]} from your graveyard?` },
        { kind: 'per-opponent-up-to-one', bind: 'perOppB181C', filter: 'creature', label: 'Up to one creature of each opponent (exiled only if you exile it)' }]);

  // --- Pendant of Prosperity
  if (/^draw a card, then you may put a land card from your hand onto the battlefield\. this artifact's owner draws a card, then that player may put a land card from their hand onto the battlefield$/i.test(s))
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b181C-put-hand', bind: 'landMineB181C', who: 'you', types: ['land'] },
      { kind: 'b181C-owner-draw' }, { kind: 'b181C-put-hand', bind: 'landOwnerB181C', who: 'owner', types: ['land'] }],
    [pick('landMineB181C', 'hand', { who: 'you', types: ['land'] }), pick('landOwnerB181C', 'hand', { who: 'owner', types: ['land'], other: 'landMineB181C' })]);

  // --- Braids, Conjurer Adept
  if (/^that player may put an artifact, creature, or land card from their hand onto the battlefield$/i.test(s))
    return done([{ kind: 'b181C-put-hand', bind: 'braidsB181C', who: 'event', types: ['artifact', 'creature', 'land'] }], [pick('braidsB181C', 'hand', { who: 'event', types: ['artifact', 'creature', 'land'] })]);

  // --- Nahiri's Resolve
  if (/^exile any number of nontoken artifacts and\/or creatures you control\. return those cards to the battlefield under their owner's control at the beginning of your next upkeep$/i.test(s))
    return done([{ kind: 'b181C-exile-return', bind: 'resolveB181C' }], [pick('resolveB181C', 'own-nontoken')]);

  // --- Gollum, Obsessed Stalker
  if ((m = s.match(/^each opponent dealt combat damage this game by a creature named (.+?) loses life equal to the amount of life you gained this turn$/i)) && m[1].toLowerCase() === String(sourceName).toLowerCase())
    return done([{ kind: 'b181C-named-drain', name: sourceName }]);

  // --- Aang, at the Crossroads
  if ((m = s.match(/^transform (.+?) at the beginning of the next upkeep$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'delay', when: { event: 'upkeep', whose: 'any' }, effects: [{ kind: 'b181C-transform-front' }], requirements: [] }]);

  // --- Outrageous Robbery
  if (/^target opponent exiles the top x cards of their library face down\. you may look at and play those cards for as long as they remain exiled\. if you cast a spell this way, you may spend mana as though it were mana of any type to cast it$/i.test(s)) {
    const a = c("Exile the top X cards of target opponent's library face down. You may play those cards for as long as they remain exiled, and mana of any type can be spent to cast them.");
    return ok(a) ? done(a.effects, a.requirements) : null;
  }

  // --- Zara, Renegade Recruiter
  if (/^look at defending player's hand\. you may put a creature card from it onto the battlefield under your control tapped and attacking that player or a planeswalker they control\. return that creature to its owner's hand at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'b181C-recruit', bind: 'recruitB181C' }], [pick('recruitB181C', 'defender-hand')]);

  // --- Grave Betrayal
  if (/^return it to the battlefield under your control with an additional \+1\/\+1 counter on it at the beginning of the next end step\. that creature is a black zombie in addition to its other colors and types$/i.test(s))
    return done([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b181C-betrayal', bind: 'eventCard' }], requirements: [] }]);

  // --- Faerie Artisans
  if (/^create a token that's a copy of that creature,? except it's an artifact in addition to its other types\. then exile all other tokens created with (?:this creature|.+)$/i.test(s)) {
    const a = c("Create a token that's a copy of that creature.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-of' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b181C-only-token' }]);
  }

  // --- Squee, Dubious Monarch
  if ((m = s.match(/^(create a 1\/1 red goblin creature token that's tapped and attacking)\. you may cast this card from your graveyard by paying \{3\}\{r\} and exiling four other cards from your graveyard rather than paying its mana cost$/i))) {
    const a = c("Create a 1/1 red Goblin creature token that's tapped and attacking.");
    return ok(a) ? done(a.effects, a.requirements) : null;
  }

  // --- Danitha, Benalia's Hope
  if ((m = s.match(/^(?:you may )?put an aura or equipment card from your hand or graveyard onto the battlefield attached to (.+)$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b181C-arm', bind: 'armB181C' }], [pick('armB181C', 'aura-equipment')]);

  return null;
}

// ---- questions (effects-catalog.js passes unknown requirement kinds here) ----
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
const typeFits = (game, card, types) => types.some(t => isType(definitionFor(game, card), t));
const powerOf = (game, c) => Number(effectivePower(c, definitionFor(game, c), game)) || 0;
const greatestOf = (game, p) => {
  const list = (p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
  const best = Math.max(...list.map(c => powerOf(game, c)));
  return list.filter(c => powerOf(game, c) === best);
};
function canArm(game, card, hostId, player) {
  const d = definitionFor(game, card);
  if (/\bEquipment\b/.test(d?.typeLine || '')) return true;
  if (!/\bAura\b/.test(d?.typeLine || '')) return false;
  const phrase = enchantTarget(d);
  if (!phrase || !enchantSupported(phrase) || /player|opponent|graveyard/.test(phrase)) return false;
  return candidatesFor(game, { kind: 'target', scope: `target ${phrase}` }, player).some(r => r.id === hostId);
}

export function gatherB181C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b181C-pick') return false;
  if (String(req.mode).startsWith('b215A-')) return gatherB215A(game, ctx, req, bindings, ask, key, title, base, util);   // b215A
  if (String(req.mode).startsWith('b214A-')) return gatherB214A(game, ctx, req, bindings, ask, key, title, base, util);   // b214A
  if (String(req.mode).startsWith('b206A-')) return gatherB206A(game, ctx, req, bindings, ask, key, title, base, util);   // b206A
  const { player } = ctx, me = player.playerId, name = ctx.sourceName || 'Effect';
  const option = (c, q, where) => util.cardOption(game, c, q, where);
  const one = (who, prompt, rows) => ask(`${key}:${who.playerId}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true,
    title: `${name} — ${who.displayName}`, prompt, options: rows, allowNone: true, noneLabel: 'None' }));
  const chosen = (rows, id) => (rows.some(r => r.id === id || r.instanceId === id) ? id : null);

  if (req.mode === 'greatest') {
    const picks = {};
    for (const q of living(game).filter(p => p.playerId !== me)) {
      const list = greatestOf(game, q);
      if (!list.length) continue;
      picks[q.playerId] = list.length === 1 ? list[0].instanceId : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one',
        title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: sacrifice a creature with the greatest power.`, options: list.map(c => option(c, q)) }));
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'top') {
    const rows = (player.deck.remainingLibrary || []).slice(0, req.n).filter(c => isType(definitionFor(game, c), req.type)).map(c => option(c, player, 'You mill this'));
    bindings[req.bind] = rows.length ? chosen(rows, one(player, `You may put one ${req.type} card from the cards you mill into your hand.`, rows)) : null;
    return true;
  }
  if (req.mode === 'hand') {
    const owner = req.who === 'owner' ? playerOf(game, locateCardInGame(game, bindings.sourceId)?.card?.ownerId) || player : null;
    const who = owner || (req.who === 'event' ? playerOf(game, bindings.eventPlayer) : player);
    if (!who) { bindings[req.bind] = null; return true; }
    // Pendant of Prosperity: the card about to be drawn is offered too (two when both draws are the same player's)
    const draws = req.who === 'owner' ? (who.playerId === me ? 2 : 1) : req.who === 'you' ? 1 : 0;
    const coming = (who.deck.remainingLibrary || []).slice(0, draws);
    const usable = draws === 2 ? coming : coming.slice(0, 1);
    const taken = req.other ? bindings[req.other] : null;
    const rows = [...(who.deck.hand || []), ...usable].filter(c => c.instanceId !== bindings.sourceId && c.instanceId !== taken && typeFits(game, c, req.types))
      .map(c => option(c, who, usable.includes(c) ? 'You draw this' : 'Your hand'));
    bindings[req.bind] = rows.length ? chosen(rows, one(who, `${who.displayName}: you may put ${req.types.length > 1 ? 'an artifact, creature, or land' : `a ${req.types[0]}`} card from your hand onto the battlefield.`, rows)) : null;
    return true;
  }
  if (req.mode === 'own-nontoken') {
    const rows = (player.deck.battlefield || []).filter(c => !c.token && (isType(definitionFor(game, c), 'Artifact') || isType(definitionFor(game, c), 'Creature'))).map(c => option(c, player));
    bindings[req.bind] = rows.length ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title: `${name}`, prompt: 'Exile any number of nontoken artifacts and/or creatures you control.', options: rows, min: 0, max: rows.length })) : [];
    return true;
  }
  if (req.mode === 'defender-hand') {
    const who = playerOf(game, bindings.defendingPlayer);
    if (!who) { bindings[req.bind] = null; return true; }
    const hand = who.deck.hand || [];
    const all = hand.map(c => definitionFor(game, c)?.name || 'a card').join(', ') || 'no cards';
    const rows = hand.filter(c => isType(definitionFor(game, c), 'Creature')).map(c => option(c, who, `${who.displayName}'s hand`));
    if (!rows.length) { ask(key, () => ({ ...base, cancellable: false, kind: 'confirm', private: true, title: name, prompt: `${who.displayName}'s hand: ${all}. No creature card to take.`, yesLabel: 'OK', noLabel: 'Close' })); bindings[req.bind] = null; return true; }
    bindings[req.bind] = chosen(rows, ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title: name, prompt: `${who.displayName}'s hand: ${all}. You may put a creature card onto the battlefield tapped and attacking.`, options: rows, allowNone: true, noneLabel: 'None' })));
    return true;
  }
  if (req.mode === 'aura-equipment') {
    const host = bindings.sourceId, at = locateCardInGame(game, host);
    if (!at || at.zone !== 'battlefield') { bindings[req.bind] = null; return true; }
    const rows = [...(player.deck.hand || []).map(c => [c, 'Your hand']), ...(player.deck.graveyard || []).map(c => [c, 'Your graveyard'])]
      .filter(([c]) => c.instanceId !== host && canArm(game, c, host, player)).map(([c, where]) => option(c, player, where));
    bindings[req.bind] = rows.length ? chosen(rows, one(player, 'You may put an Aura or Equipment card onto the battlefield attached to this creature.', rows)) : null;
    return true;
  }
  return true;
}

// ---- tallies (triggers.js tallyTurn) ----
/** Who has been dealt combat damage this game, by the name of the creature that dealt it (Gollum, Obsessed Stalker). */
export function tallyB181C(game, event) {
  if (event?.type !== 'combat-damage-player' || !(Number(event.amount) > 0)) return;
  const name = game.cardDefinitions?.[event.definitionId || locateCardInGame(game, event.sourceId)?.card?.definitionId]?.name;
  if (!name || !event.playerId) return;
  game.namedHitsB181C = game.namedHitsB181C || {};
  const hit = game.namedHitsB181C[name] = game.namedHitsB181C[name] || {};
  hit[event.playerId] = true;
}

/** Applies a b181C-* effect. `run(effects, extraBindings, controllerId)` applies further effects; `emitFx` emits events. */
export function applyB181C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b181C-')) return false;
  const me = playerOf(game, controllerId);
  const nameOf = c => definitionFor(game, c)?.name || 'a card';
  const zoneOf = id => id && locateCardInGame(game, id);
  const onField = id => { const h = zoneOf(id); return h && h.zone === 'battlefield' ? h : null; };
  const controllerOfHit = h => h.card.controllerId || h.player?.playerId;
  const opts = { onEvent: emitFx };

  if (k === 'b181C-return-destroyed') {
    // only the cards that reached a graveyard: not tokens, not indestructible, regenerated or redirected ones
    for (const was of bindings.movedThisWayCards || []) {
      const h = zoneOf(was.id);
      if (was.token || !h || h.zone !== 'graveyard') continue;
      const n = nameOf(h.card);
      moveCard(game, was.id, 'battlefield', { controllerId, ...opts });
      notes.push(`${n} returns to the battlefield under your control.`);
    }
    return true;
  }

  if (k === 'b181C-sac-greatest') {
    const picks = bindings[effect.bind] || {}, going = [];
    for (const q of living(game).filter(p => p.playerId !== controllerId)) {
      const list = greatestOf(game, q);
      if (!list.length) continue;
      going.push((list.find(c => c.instanceId === picks[q.playerId]) || list[0]).instanceId);
    }
    for (const id of going) { const h = onField(id); if (!h) continue; const n = nameOf(h.card); moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', ...opts }); notes.push(`${n} is sacrificed.`); }
    return true;
  }

  if (k === 'b181C-take-milled') {
    const id = bindings[effect.bind], h = zoneOf(id);
    if (!id || !h || h.zone !== 'graveyard' || !isType(definitionFor(game, h.card), effect.type)) return true;
    const n = nameOf(h.card);
    moveCard(game, id, 'hand', opts);
    notes.push(`${n} is put into ${me.displayName}'s hand.`);
    return true;
  }

  if (k === 'b181C-excess-damage') {
    const id = bindings[effect.bind], hit = onField(id), src = onField(bindings.sourceId);
    if (!hit) { if (id) notes.push('The target is gone.'); return true; }
    if (!src) { notes.push('The creature dealing the damage has left the battlefield.'); return true; }
    const d = definitionFor(game, hit.card), sd = definitionFor(game, src.card);
    if (!canTarget(game, hit.card, me, sd)) { notes.push(`${d?.name || 'That creature'} can't be targeted.`); return true; }
    const power = Math.max(0, powerOf(game, src.card));
    if (!power) return true;
    const left = Math.max(0, Number(effectiveToughness(hit.card, d, game)) - Number(hit.card.damageMarked || 0));
    const lethal = cardHasKeyword(src.card, sd, 'deathtouch', game) ? Math.min(1, left) : left;
    const who = controllerOfHit(hit), excess = Math.max(0, power - lethal);
    if (power - excess > 0) run([{ kind: 'damage', amount: power - excess, bind: 'hitB181C', sourceName: sd?.name }], { hitB181C: id });
    if (excess > 0) run([{ kind: 'damage', amount: excess, bind: 'whoB181C', sourceName: sd?.name }], { whoB181C: who });
    return true;
  }

  if (k === 'b181C-balrog') {
    if (!bindings[effect.may]) return true;
    const h = zoneOf(bindings.sourceId);
    if (!h || h.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    const sd = definitionFor(game, h.card), source = h.card;
    moveCard(game, bindings.sourceId, 'exile', opts);
    notes.push(`${sd?.name || 'The card'} is exiled.`);
    const raw = bindings[effect.bind], picks = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
    const legal = picks.filter(([pid, id]) => { const t = onField(id); return t && controllerOfHit(t) === pid && /\bCreature\b/.test(definitionFor(game, t.card)?.typeLine || '') && canTarget(game, t.card, me, sd || source); }).map(x => x[1]);
    if (legal.length) run([{ kind: 'exile-many', bind: 'balrogB181C' }], { balrogB181C: legal });
    return true;
  }

  if (k === 'b181C-owner-draw') {
    const owner = zoneOf(bindings.sourceId)?.card?.ownerId || controllerId;
    run([{ kind: 'draw', scope: 'you', amount: 1 }], null, owner);
    return true;
  }

  if (k === 'b181C-put-hand') {
    const pid = effect.who === 'owner' ? zoneOf(bindings.sourceId)?.card?.ownerId || controllerId : effect.who === 'event' ? bindings.eventPlayer : controllerId;
    const q = playerOf(game, pid), id = bindings[effect.bind], c = (q?.deck.hand || []).find(x => x.instanceId === id);
    if (!c || !typeFits(game, c, effect.types)) return true;
    const n = nameOf(c);
    moveCard(game, id, 'battlefield', { controllerId: pid, ...opts });
    notes.push(`${q.displayName} puts ${n} onto the battlefield.`);
    return true;
  }

  if (k === 'b181C-exile-return') {
    const gone = [];
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(id);
      if (!h || h.card.token || controllerOfHit(h) !== controllerId) continue;
      const d = definitionFor(game, h.card);
      if (!isType(d, 'Artifact') && !isType(d, 'Creature')) continue;
      moveCard(game, id, 'exile', opts);
      notes.push(`${d.name} is exiled.`);
      gone.push(id);
    }
    if (gone.length) run([{ kind: 'delay', when: { event: 'upkeep', whose: 'owner' }, effects: [{ kind: 'b181C-return-exiled', ids: gone }], requirements: [] }]);
    return true;
  }

  if (k === 'b181C-return-exiled') {
    for (const id of effect.ids || []) {
      const h = zoneOf(id);
      if (!h || h.zone !== 'exile') continue;
      const n = nameOf(h.card);
      moveCard(game, id, 'battlefield', opts);
      notes.push(`${n} returns to the battlefield.`);
    }
    return true;
  }

  if (k === 'b181C-named-drain') {
    const g = game.gainedLifeTurn?.[controllerId], n = g && g.turn === game.turnNumber ? Number(g.n || 0) : 0;
    const hit = game.namedHitsB181C?.[effect.name] || {};
    const losers = living(game).filter(q => q.playerId !== controllerId && hit[q.playerId]);
    if (!n || !losers.length) { notes.push('No opponent loses life.'); return true; }
    for (const q of losers) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, q.playerId);
    return true;
  }

  if (k === 'b181C-transform-front') {
    // only while the front face is up: several departures before the upkeep transform it once
    const h = onField(bindings.sourceId);
    if (h && Number(h.card.activeFaceIndex || 0) === 0) run([{ kind: 'transform', bind: 'sourceId' }]);
    return true;
  }

  if (k === 'b181C-recruit') {
    const id = bindings[effect.bind], h = zoneOf(id);
    if (!id || !h || h.zone !== 'hand' || !isType(definitionFor(game, h.card), 'Creature')) return true;
    const n = nameOf(h.card);
    moveCard(game, id, 'battlefield', { controllerId, tapped: true, ...opts });
    const now = onField(id);
    if (!now) return true;
    enterAttackingB130C(game, controllerId, now.card, bindings);
    notes.push(`${n} enters tapped and attacking.`);
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b181C-bounce', ids: [id] }], requirements: [] }]);
    return true;
  }

  if (k === 'b181C-bounce') {
    for (const id of effect.ids || []) { const h = onField(id); if (!h) continue; const n = nameOf(h.card); moveCard(game, id, 'hand', opts); notes.push(`${n} returns to its owner's hand.`); }
    return true;
  }

  if (k === 'b181C-betrayal') {
    const id = effect.targetId, h = zoneOf(id);
    if (!h || h.zone !== 'graveyard') return true;
    const n = nameOf(h.card);
    moveCard(game, id, 'battlefield', { controllerId, ...opts });
    if (!onField(id)) return true;
    run([{ kind: 'counter', bind: 'backB181C', counter: '+1/+1', amount: 1 }], { backB181C: id });
    run([{ kind: 'b167B-zombify' }], { lastMoved: [id] });
    notes.push(`${n} returns to the battlefield under your control as a black Zombie.`);
    return true;
  }

  if (k === 'b181C-only-token') {
    const made = new Set(bindings.lastCreated || []), src = bindings.sourceId;
    if (!src) return true;
    const old = [];
    for (const p of game.players || []) for (const c of p.deck.battlefield || []) {
      if (made.has(c.instanceId)) c.madeByB181C = src;
      else if (c.token && c.madeByB181C === src) old.push(c.instanceId);
    }
    for (const id of made) run([{ kind: 'animate', bind: 'newB181C', power: null, toughness: null, addTypes: ['Artifact'], subtypes: [], keywords: [], colors: null, expires: null }], { newB181C: id });
    if (old.length) run([{ kind: 'exile-many', bind: 'oldB181C' }], { oldB181C: old });
    return true;
  }

  if (k === 'b181C-arm') {
    const id = bindings[effect.bind], h = zoneOf(id), host = onField(bindings.sourceId);
    if (!id || !h || !host || (h.zone !== 'hand' && h.zone !== 'graveyard') || !canArm(game, h.card, bindings.sourceId, me)) return true;
    const n = nameOf(h.card);
    moveCard(game, id, 'battlefield', { controllerId, ...opts });
    attach(game, id, bindings.sourceId);
    notes.push(`${n} enters the battlefield attached to ${nameOf(host.card)}.`);
    return true;
  }
  return true;
}
