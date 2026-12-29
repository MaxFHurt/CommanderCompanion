// Phase 15 batch 54 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Assembly-Worker: "Target Assembly-Worker creature gets +1/+1" (a card named like its own type: effects-catalog.js selfNameRegex)
//  - Obelisk of Undoing: "Return target permanent you both own and control to your hand."
//  - Coral Fighters: "look at the top card of defending player's library. You may put that card on the bottom of that player's library."
//  - Visions: "Look at the top five cards of target player's library. You may then have that player shuffle that library."
//  - Cloak of Confusion: "you may have it assign no combat damage this turn. If you do, defending player discards a card at random."
//  - Frenzied Raider: "Whenever you activate a boast ability" (the game marks the activation: ops.js / transactions.js)
//  - Wicked Akuba: "Target player dealt damage by this creature this turn loses 1 life."
//  - Search for Survivors: "…An opponent chooses a card at random in your graveyard. If it's a creature card, put it onto the battlefield. Otherwise, exile it."
//  - Shoving Match / Brawl: "Until end of turn, all creatures gain "{T}: Tap target creature.""
//  - Graceful Antelope: "you may have target land become a Plains until this creature leaves the battlefield."   (temp effect tagged whileSource; combat.js prunes it)
//  - Suppress: "Target player exiles all cards from their hand face down. At the beginning of the end step of that player's next turn, that player returns those cards to their hand."
//  - Dream Fighter: "… this creature and that creature phase out."
//  - Skittish Valesk: "flip a coin. If you lose the flip, turn this creature face down."   (a morph card turned face down can be turned up for its morph cost)
//  - Shatter Assumptions: "Target opponent reveals their hand and discards all colorless nonland cards." / "… all multicolored cards."
//  - Anthousa, Setessan Hero: "Up to three target lands you control each become 2/2 Warrior creatures until end of turn. They're still lands."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { resyncManaSource } from './transactions.js';
import { FACE_DOWN_ID, faceDownDefinition } from './face-down.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const turnOf = game => Number(game.turnNumber || 0);

// ---------------------------------------------------------------------------------------------
// Events (triggers.js queueTriggers hook): which players each source dealt damage to this turn.
export function noteB164C(game, event) {
  if (game?.b164CWatch?.length) releaseLandsB164C(game);   // Graceful Antelope: a land whose Plains-maker left becomes what it was (and its mana is resynced) at once
  if (!event || !event.sourceId || !event.playerId) return;
  if (!((event.type === 'damage-player' || event.type === 'combat-damage-player') && Number(event.amount || 0) > 0)) return;
  const turn = turnOf(game);
  const m = game.b164C && game.b164C.turn === turn ? game.b164C : (game.b164C = { turn, by: {} });
  (m.by[event.sourceId] = m.by[event.sourceId] || {})[event.playerId] = true;
}
/** Lands made into a Plains "until this creature leaves the battlefield": drop the effect once the source is gone. */
function releaseLandsB164C(game) {
  const keep = [];
  for (const id of game.b164CWatch) {
    const hit = locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') continue;
    const mine = (hit.card.temporaryEffects || []).filter(e => e?.kind === 'land-type' && e.b164C);
    const alive = mine.filter(e => { const x = locateCardInGame(game, e.whileSource); return x && x.zone === 'battlefield'; });
    if (alive.length) { keep.push(id); continue; }
    // the source is gone (combat.js may already have pruned the effect itself): the land is what it was, and so is its mana
    hit.card.temporaryEffects = (hit.card.temporaryEffects || []).filter(e => !mine.includes(e));
    if (!hit.card.temporaryEffects.some(e => e?.kind === 'land-type')) delete hit.card.landTypeChanged;
    resyncManaSource(game, hit.player, hit.card);
  }
  game.b164CWatch = keep;
}
const damagedBy = (game, sourceId, playerId) => !!game.b164C && game.b164C.turn === turnOf(game) && !!game.b164C.by[sourceId]?.[playerId];

// ---------------------------------------------------------------------------------------------
// Triggers: "Whenever you activate a boast ability" (triggers.js hook line; the event carries boast:true)
export const WORDING_B164C = /^Whenever you activate a boast ability$/i;
export const PROBE_EVENTS_B164C = ['ability-activated'];
export const PROBE_VARIANTS_B164C = [{ event: { boast: true } }];
/** true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b164cTriggerMatch(game, row, t, event) {
  if (!WORDING_B164C.test(String(t || '').trim())) return undefined;
  return event?.type === 'ability-activated' && event.controllerId === row.player?.playerId && event.boast === true;
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB164C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;

  // --- Obelisk of Undoing: only a permanent you own AND control (so "your hand" is its owner's hand too)
  if ((m = s.match(/^return target (permanent|creature|artifact|enchantment|land|nonland permanent) you both own and control to your hand\.?$/i)))
    return done([{ kind: 'bounce', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: `target ${m[1].toLowerCase()} you own and you control`, label: `target ${m[1].toLowerCase()} you both own and control` }]);

  // --- Coral Fighters: the defending player's top card (the trigger's defendingPlayer); the player looks, then may put it on the bottom
  if (/^look at the top card of defending player's library\. you may put that card on the bottom of that player's library\.?$/i.test(s)) {
    const picks = [{ min: 0, max: 1, filter: '', to: 'bottom' }], rest = { to: 'top', order: 'keep' };
    return done([{ kind: 'dig', bind: 'dig0', amount: 1, amountExpr: null, picks, rest, playerBind: 'defendingPlayer' }],
      [{ kind: 'dig', bind: 'dig0', amount: 1, amountExpr: null, offset: 0, reveal: false, picks, rest, peek: false, playerBind: 'defendingPlayer', label: "the top card of the defending player's library" }]);
  }

  // --- Visions: look at the top N, then you may have that player shuffle (asked after the look)
  if ((m = s.match(/^look at the top (one|two|three|four|five|six|seven|eight|nine|ten) cards? of target player's library\. you may then have that player shuffle that library\.?$/i))) {
    const a = compileFn(`Look at the top ${m[1]} cards of target player's library.`, { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'dig' || !d.playerBind || (d.picks || []).length) return null;
    return done([d, { kind: 'condition', test: 'chosen', bind: 'b164Shuffle', skip: 1 }, { kind: 'shuffle-their', playerBind: d.playerBind }],
      [...a.requirements, { kind: 'yes-no', bind: 'b164Shuffle', label: 'Have that player shuffle their library?' }]);
  }

  // --- Cloak of Confusion: "it" is the attacking creature (the trigger's event card); the discard is the defending player's, at random
  if (/^(?:you may )?have it assign no combat damage this turn\. if you do, defending player discards a card at random\.?$/i.test(s))
    return done([{ kind: 'condition', test: 'chosen', bind: 'b164NoDmg', skip: 2 }, { kind: 'b158A-no-damage', bind: 'eventCard' }, { kind: 'b101-discard-random', amount: 1, forPlayerBind: 'defendingPlayer' }],
      [{ kind: 'yes-no', bind: 'b164NoDmg', label: 'Have it assign no combat damage this turn? (defending player then discards a card at random)' }]);

  // --- Wicked Akuba: a player (the target must be one this creature dealt damage to this turn; checked as it resolves)
  if (/^target player dealt damage by (?:this creature|[A-Z][^.]*?) this turn loses 1 life\.?$/i.test(s) && /^target player dealt damage by this creature/i.test(s))
    return done([{ kind: 'b164C-dmg-lose', playerBind: 'player0', amount: 1 }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player dealt damage by this creature this turn' }]);

  // --- Search for Survivors: a random card of your graveyard (the reorder and the opponent's random pick make it a plain random pick)
  if (/^reorder your graveyard at random\. an opponent chooses a card at random in your graveyard\. if it's a creature card, put it onto the battlefield\. otherwise, exile it\.?$/i.test(s))
    return done([{ kind: 'b164C-survivors' }]);

  // --- Shoving Match / Brawl: every creature (any player's) on the battlefield as this resolves gains the quoted ability until end of turn
  if ((m = s.match(/^until end of turn, all creatures gain "([^"]+)"$/i))) {
    const a = compileFn(`Creatures you control gain "${m[1].replace(/\.$/, '')}" until end of turn.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'grant-text-each' || e.filter !== 'creature' || a.requirements.length) return null;
    return done([{ ...e, kind: 'b164C-grant-text-all' }]);
  }

  // --- Graceful Antelope: the target land becomes a Plains for as long as the source stays on the battlefield (asked after the target)
  if ((m = s.match(/^(?:you may )?have target land become an? (Plains|Island|Swamp|Mountain|Forest) until (this creature|this permanent) leaves the battlefield\.?$/i)))
    return done([{ kind: 'condition', test: 'chosen', bind: 'b164Land', skip: 1 }, { kind: 'b164C-land-while', bind: 'target0', landType: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() }],
      [{ kind: 'target', bind: 'target0', scope: 'target land', label: 'Target land' }, { kind: 'yes-no', bind: 'b164Land', label: `Have that land become ${/^[AEIOU]/i.test(m[1]) ? 'an' : 'a'} ${m[1]} until this creature leaves the battlefield?` }]);

  // --- Suppress: the whole hand goes to exile; at the end step of THAT player's next turn the cards that are still exiled come back to their hand
  if (/^target player exiles all cards from their hand face down\. at the beginning of the end step of that player's next turn, that player returns those cards to their hand\.?$/i.test(s))
    return done([{ kind: 'b164C-suppress', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }]);

  // --- Dream Fighter: "that creature" is the other creature of the block (the trigger's thatCard)
  if (/^this creature and that creature phase out\.?$/i.test(s)) return done([{ kind: 'b164C-phase-pair' }]);

  // --- Skittish Valesk
  if (/^flip a coin\. if you lose the flip, turn this creature face down\.?$/i.test(s))
    return done([{ kind: 'flip-coin' }, { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'b164C-face-down-self' }]);

  // --- Vesuvan Shapeshifter (entry.js): the ability its copy has
  if (/^you may turn this creature face down\.?$/i.test(s))
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'b164C-face-down-self' }], [{ kind: 'yes-no', bind: 'mayDo0', label: 'Turn this creature face down?' }]);

  // --- Shatter Assumptions (each mode): the cards are picked by the rules, not by anyone
  if ((m = s.match(/^target opponent reveals their hand and discards all (colorless nonland|multicolored) cards\.?$/i)))
    return done([{ kind: 'b164C-discard-all', playerBind: 'player0', which: m[1].toLowerCase() }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);

  // --- Anthousa: up to three target lands you control each become 2/2 Warrior creatures until end of turn (they're still lands)
  if ((m = s.match(/^up to (one|two|three|four) target lands you control each become (\d+)\/(\d+) ([A-Z][a-z]+) creatures until end of turn\. they're still lands\.?$/i))) {
    const a = compileFn(`Target land you control becomes a ${m[2]}/${m[3]} ${m[4]} creature until end of turn. It's still a land.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'animate' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    const n = NUM[m[1].toLowerCase()];
    return done([{ kind: 'b101-each-bound', bind: 'multi0', effects: [{ ...e, bind: '__each' }] }],
      [{ kind: 'multi-target', bind: 'multi0', scope: 'target land you control', min: 0, max: n, label: `Choose up to ${m[1].toLowerCase()} lands you control` }]);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** effects.js applyEffectsUnsafe hook: returns true when the effect kind is ours. */
export function applyB164C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b164C-')) return false;
  const nameOf = c => definitionFor(game, c)?.name || 'It';
  const controller = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b164C-dmg-lose') {
    const pid = bindings[effect.playerBind], p = (game.players || []).find(x => x.playerId === pid && !x.eliminated);
    if (!p) { notes.push('No player was chosen.'); return true; }
    if (!damagedBy(game, bindings.sourceId, pid)) { notes.push(`${p.displayName} was not dealt damage by this creature this turn, so nothing happens.`); return true; }
    run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: effect.playerBind }]);
    return true;
  }

  if (k === 'b164C-survivors') {
    const gy = controller?.deck?.graveyard || [];
    if (!gy.length) { notes.push('Your graveyard is empty.'); return true; }
    const pick = gy[Math.floor(Math.random() * gy.length)];
    const creature = /\bCreature\b/.test(String(definitionFor(game, pick)?.typeLine || '').split('\u2014')[0]);
    moveCard(game, pick.instanceId, creature ? 'battlefield' : 'exile', { controllerId, onEvent: emitFx });
    notes.push(`${nameOf(pick)} is chosen at random: ${creature ? 'it is put onto the battlefield' : 'it is exiled'}.`);
    return true;
  }

  if (k === 'b164C-suppress') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind] && !x.eliminated);
    if (!p) { notes.push('No player was chosen.'); return true; }
    const ids = (p.deck.hand || []).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emitFx });
    if (ids.length) {
      const src = locateCardInGame(game, bindings.sourceId);
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: p.playerId, when: { event: 'end-step', whose: 'owner', afterTurn: turnOf(game) }, effects: [{ kind: 'b164C-return-exiled', ids, playerId: p.playerId }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.card?.definitionId || null, sourceName: src ? nameOf(src.card) : 'Suppress' }];
    }
    notes.push(`${p.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from their hand face down; they return at the end step of their next turn.`);
    return true;
  }

  if (k === 'b164C-return-exiled') {
    const p = (game.players || []).find(x => x.playerId === effect.playerId);
    let n = 0;
    for (const id of effect.ids || []) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;   // only the cards still exiled
      moveCard(game, id, 'hand', { controllerId: p?.playerId || controllerId, onEvent: emitFx });
      n++;
    }
    notes.push(`${p?.displayName || 'The player'} returns ${n} card${n === 1 ? '' : 's'} to their hand.`);
    return true;
  }

  if (k === 'b164C-phase-pair') {
    bindings.__b164Pair = [bindings.sourceId, bindings.thatCard].filter(Boolean);
    if (bindings.__b164Pair.length < 2) { notes.push('There is no other creature, so only this creature phases out.'); }
    run([{ kind: 'phase-out', bind: '__b164Pair' }]);
    return true;
  }

  if (k === 'b164C-face-down-self') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    const c = hit.card;
    if (c.realDefinitionId) { notes.push(`${nameOf(c)} is already face down.`); return true; }
    const mm = String((c.copyDef ? game.cardDefinitions?.[c.definitionId] : definitionFor(game, c))?.oracleText || '').replace(/\s*\([^()]*\)/g, '').match(/(?:^|\n)\s*(Megamorph|Morph|Disguise) ((?:\{[^}]+\})+)/i);
    game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition();
    const was = nameOf(c);
    delete c.copyDef; delete c.copyUntilTurn;   // Vesuvan Shapeshifter: a copy only until it is turned face down
    c.realDefinitionId = c.definitionId; c.definitionId = FACE_DOWN_ID; c.faceDownKind = mm && /disguise/i.test(mm[1]) ? 'disguise' : 'morph';
    c.castFlags = { turnUpCost: mm ? mm[2] : null, megamorph: !!mm && /megamorph/i.test(mm[1]) };
    notes.push(`${was} is turned face down.`);
    return true;
  }

  if (k === 'b164C-discard-all') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind] && !x.eliminated);
    if (!p) { notes.push('No player was chosen.'); return true; }
    const fits = c => { const d = definitionFor(game, c), cols = d?.colors || [], land = /\bLand\b/.test(String(d?.typeLine || '').split('\u2014')[0]);
      return effect.which === 'multicolored' ? cols.length >= 2 : !cols.length && !land; };
    const shown = (p.deck.hand || []).map(c => nameOf(c));
    const ids = (p.deck.hand || []).filter(fits).map(c => c.instanceId);
    bindings.__b164Disc = ids; bindings.__b164DiscP = p.playerId;
    notes.push(`${p.displayName} reveals their hand: ${shown.join(', ') || 'no cards'}.`);
    if (ids.length) run([{ kind: 'hand-pick-move', playerBind: '__b164DiscP', cardsBind: '__b164Disc', to: 'graveyard', untilLeaves: false }]);
    else notes.push(`${p.displayName} has no such cards to discard.`);
    return true;
  }

  if (k === 'b164C-land-while') {
    const hit = locateCardInGame(game, bindings[effect.bind]), src = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield' || !/\bLand\b/.test(String(definitionFor(game, hit.card)?.typeLine || '').split('\u2014')[0])) { notes.push('That land is no longer there.'); return true; }
    if (!src || src.zone !== 'battlefield') { notes.push('The source has left the battlefield, so nothing changes.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'land-type', types: [effect.landType], set: true, whileSource: src.card.instanceId, sourceId: src.card.instanceId, b164C: true }];
    hit.card.landTypeChanged = true;
    game.b164CWatch = [...new Set([...(game.b164CWatch || []), hit.card.instanceId])];
    resyncManaSource(game, hit.player, hit.card);
    notes.push(`${nameOf(hit.card)} becomes ${/^[AEIOU]/.test(effect.landType) ? 'an' : 'a'} ${effect.landType} for as long as ${nameOf(src.card)} remains on the battlefield.`);
    return true;
  }

  if (k === 'b164C-grant-text-all') {
    let n = 0;
    for (const p of game.players || []) for (const card of p.deck?.battlefield || []) {
      if (!/\bCreature\b/.test(String(definitionFor(game, card)?.typeLine || '').split('\u2014')[0]) && !(card.temporaryEffects || []).some(e => e?.kind === 'animate')) continue;
      card.temporaryGrants = [...(card.temporaryGrants || []), ...effect.texts.map(text => ({ text, until: effect.until, turn: game.turnNumber }))];
      card.grantedText = [...(card.grantedText || []), ...effect.texts];
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} gain${n === 1 ? 's' : ''} "${effect.texts.join('" and "')}" until end of turn.`);
    return true;
  }
  return false;
}
