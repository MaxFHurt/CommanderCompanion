// Phase 14 batch 10 (C): triggers the engine never fired, from events it already emits.   // b120C
//  - damage wordings: "you're dealt combat damage", "this creature deals damage to a <Type>", "is dealt noncombat damage",
//    "a source you control deals noncombat damage to one or more of your opponents";
//  - "a creature dealt damage by <it / equipped creature> this turn dies": noteB120C remembers who damaged whom this turn and
//    stamps that list on every 'dies' event (event.damagedByIds).
import { noteDamageB191C } from './effects-b191C.js';   // b191C
import { locateCardInGame, definitionFor } from './effects.js';

/** Called for every event queued (triggers.js queueTriggers): remember damage, stamp deaths. */
export function noteB120C(game, event) {
  if (!event) return;
  if ((event.type === 'damage-permanent' || event.type === 'combat-damage-creature') && event.targetId && event.sourceId && Number(event.amount || 0) > 0) {
    const m = game.b120Damage && game.b120Damage.turn === game.turnNumber ? game.b120Damage : (game.b120Damage = { turn: game.turnNumber, by: {} });
    (m.by[event.targetId] = m.by[event.targetId] || []);
    if (!m.by[event.targetId].includes(event.sourceId)) m.by[event.targetId].push(event.sourceId);
    noteDamageB191C(game, event);   // b191C: Bone Shaman
  }
  if (event.type === 'spell-cast' && event.sourceId && event.nthNoncreatureThisTurn == null) {   // Nullstone Gargoyle, Dragonlord Kolaghan: facts about the spell at the moment it is cast
    const tl = String(event.typeLine || game.cardDefinitions?.[event.definitionId]?.typeLine || '');
    const w = game.b120Spells && game.b120Spells.turn === game.turnNumber ? game.b120Spells : (game.b120Spells = { turn: game.turnNumber, noncreature: 0 });
    if (!/\bCreature\b/.test(tl)) w.noncreature += 1;
    event.nthNoncreatureThisTurn = /\bCreature\b/.test(tl) ? 0 : w.noncreature;
    const caster = (game.players || []).find(p => p.playerId === event.controllerId), name = game.cardDefinitions?.[event.definitionId]?.name;
    event.sameNameInGraveyard = !!name && (caster?.deck?.graveyard || []).some(c => game.cardDefinitions?.[c.definitionId]?.name === name);
  }
  if (event.type === 'exploited' && event.sacrificedId && event.sacrificedNontokenCreature == null) {   // Skull Skaab: the sacrificed card is a nontoken creature card (a token ceases to exist)
    const hit = locateCardInGame(game, event.sacrificedId);
    event.sacrificedNontokenCreature = !!hit && hit.zone === 'graveyard' && !hit.card.token && /\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || '');
  }
  if (event.type === 'dies' && event.sourceId && game.b120Damage?.turn === game.turnNumber && !event.damagedByIds)
    event.damagedByIds = [...(game.b120Damage.by[event.sourceId] || [])];
}

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b120cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId;
  const selfId = row.card.instanceId;
  let m;
  // "When you're dealt combat damage" (Swarmborn Giant). One trigger per damaging creature.
  // The game sends one event per damaging creature, but creatures dealing damage together are one event for the rule: only the first one still waiting counts.
  if (/^(?:When|Whenever) you'?re dealt combat damage$/i.test(t))
    return event.type === 'combat-damage-player' && event.playerId === me && !(game.pendingTriggers || []).some(r => r.sourceId === selfId && !r.onStack && r.event?.type === 'combat-damage-player' && r.event.playerId === me);
  // "Whenever this creature deals damage to a Vampire" / "a Goblin or Orc": the creature dealt damage is a creature of that subtype.
  if ((m = t.match(/^Whenever this creature deals damage to an? ([A-Z][a-z]+)(?: or ([A-Z][a-z]+))?$/))) {
    if (!['damage-permanent', 'combat-damage-creature'].includes(event.type) || event.sourceId !== selfId || !event.targetId) return false;
    const hit = locateCardInGame(game, event.targetId), tl = definitionFor(game, hit?.card)?.typeLine || '';
    return !!hit && /\bCreature\b/.test(tl) && [m[1], m[2]].filter(Boolean).some(w => new RegExp(`\\b${w}\\b`).test(tl));
  }
  // "Whenever Smaug / this creature is dealt noncombat damage": damage from spells and abilities only.
  if ((m = t.match(/^Whenever (.+) is dealt noncombat damage$/i)) && (/^this creature$/i.test(m[1]) || (h.isSelfName && h.isSelfName(m[1])))) return event.type === 'damage-permanent' && event.targetId === selfId;
  // "Whenever a source you control deals noncombat damage to one or more of your opponents during your turn" (Molten Lavamancer).
  if (/^Whenever a source you control deals noncombat damage to one or more of your opponents during your turn$/i.test(t))
    return event.type === 'damage-player' && event.combat !== true && event.controllerId === me && event.playerId && event.playerId !== me && game.activePlayerId === me;
  // "Whenever a creature dealt damage by <this creature / equipped creature / enchanted creature> this turn dies"
  if ((m = t.match(/^Whenever a creature dealt damage by (this creature|equipped creature|enchanted creature|[A-Z][\w'-]+) this turn dies$/))) {
    if (event.type !== 'dies') return undefined;
    const who = /^this creature$/i.test(m[1]) || (!/^(?:equipped|enchanted) creature$/i.test(m[1]) && h.isSelfName?.(m[1])) ? selfId : (/^(?:equipped|enchanted)/i.test(m[1]) ? row.card.attachedTo : null);
    if (!who) return undefined;
    return (event.damagedByIds || []).includes(who);
  }
  // "Whenever a player taps an Island for mana" (Scald), "a nonbasic land" (Burning Earth), "Whenever a land is tapped for mana" (Storm Cauldron).
  if ((m = t.match(/^Whenever (a player|you|an opponent) taps an? (Island|nonbasic land) for mana$/i))) {
    if (event.type !== 'tapped-for-mana') return false;
    if (/^you$/i.test(m[1]) ? event.controllerId !== me : /^an opponent$/i.test(m[1]) && event.controllerId === me) return false;
    const tl = String(event.typeLine || '');
    return /^island$/i.test(m[2]) ? /\bIsland\b/.test(tl) : (!!event.land && !/\bBasic\b/.test(tl));
  }
  if (/^Whenever a land is tapped for mana$/i.test(t)) return event.type === 'tapped-for-mana' && !!event.land;
  // Turned face up: "Whenever a face-down permanent you control is turned face up" "Whenever you turn a permanent face up" (Growing Dread).
  if (/^Whenever you turn a permanent face up$/i.test(t)) return event.type === 'turned-face-up' && event.controllerId === me;
  // "Whenever a creature you control (with deathtouch) deals (combat) damage to a planeswalker" (Zagras, Hooded Blightfang).
  if ((m = t.match(/^Whenever a creature you control( with deathtouch)? deals (combat )?damage to a planeswalker$/i))) {
    const kinds = m[2] ? ['combat-damage-creature'] : ['combat-damage-creature', 'damage-permanent'];
    if (!kinds.includes(event.type) || !event.targetId || event.controllerId !== me) return false;
    const tgt = locateCardInGame(game, event.targetId);
    if (!tgt || !/\bPlaneswalker\b/.test(definitionFor(game, tgt.card)?.typeLine || '')) return false;
    return !!h.subjectEvent && !!h.subjectEvent(m[1] ? 'a creature you control with deathtouch' : 'a creature you control', event);
  }
  // "Whenever a player draws their second card during their turn" (The Council of Four).
  if (/^Whenever a player draws their second card during their turn$/i.test(t)) return event.type === 'draw' && Number(event.drawNumberThisTurn || 0) === 2 && event.playerId === game.activePlayerId;
  // "When this card is put into your hand from your graveyard" (Golgari Brownscale).
  if (/^When this card is put into your hand from your graveyard$/i.test(t)) return event.type === 'zone-change' && event.sourceId === selfId && event.from === 'graveyard' && event.to === 'hand';
  // "Whenever you clash and win" (Sylvan Echoes); "When you roll a natural 20" (Critical Hit).
  if (/^Whenever you clash and win$/i.test(t)) return event.type === 'clash' && event.playerId === me && event.won === true;
  if (/^When you roll a natural 20$/i.test(t)) return event.type === 'die-rolled' && event.playerId === me && Number(event.sides) === 20 && Number(event.result) === 20;
  // "Whenever a creature you control exploits a nontoken creature" (Skull Skaab): the sacrificed card is in a graveyard (a token has ceased to exist).
  if (/^Whenever a creature you control exploits a nontoken creature$/i.test(t)) {
    return event.type === 'exploited' && event.controllerId === me && event.sacrificedNontokenCreature === true;
  }
  // Spells cast: "the first noncreature spell of a turn" (Nullstone Gargoyle), "an instant spell other than the first instant spell that
  // player casts each turn" (Ichneumon Druid), "a creature or planeswalker spell with the same name as a card in their graveyard" (Dragonlord Kolaghan).
  // The spell is already in the caster's castThisTurn list when the event arrives.
  if (/^Whenever the first noncreature spell of a turn is cast$/i.test(t)) {
    if (event.type !== 'spell-cast') return false;
    return event.nthNoncreatureThisTurn === 1;
  }
  if (/^Whenever an opponent casts an instant spell other than the first instant spell that player casts each turn$/i.test(t)) {
    if (event.type !== 'spell-cast' || event.controllerId === me || !/\bInstant\b/.test(String(event.typeLine || ''))) return false;
    const caster = (game.players || []).find(p => p.playerId === event.controllerId);
    return (caster?.counters?.castThisTurn || []).filter(x => /\bInstant\b/.test(x.typeLine || '')).length >= 2;
  }
  if (/^Whenever an opponent casts a creature or planeswalker spell with the same name as a card in their graveyard$/i.test(t)) {
    if (event.type !== 'spell-cast' || event.controllerId === me || !/\b(?:Creature|Planeswalker)\b/.test(String(event.typeLine || ''))) return false;
    return event.sameNameInGraveyard === true;
  }
  // Permanents put into a graveyard from the battlefield ('leaves-battlefield' with destination 'graveyard', tokens included; the event has the
  // last controller and the owner). Liability / Patron of the Nezumi: "that player" is the graveyard's owner (ops.js triggerBindings).
  const gyLeave = event.type === 'leaves-battlefield' && event.destination === 'graveyard';
  if (/^Whenever a nontoken permanent is put into a player's graveyard from the battlefield$/i.test(t)) return gyLeave && !event.token;
  if (/^Whenever a permanent is put into an opponent's graveyard$/i.test(t)) return gyLeave && !!event.ownerId && event.ownerId !== me;
  if (/^Whenever a permanent owned by another player is put into a graveyard from the battlefield$/i.test(t)) return gyLeave && !!event.ownerId && event.ownerId !== me;
  if ((m = t.match(/^Whenever a legendary permanent other than (.+) is put into a graveyard from the battlefield$/i)) && (h.isSelfName?.(m[1]) || /^this /i.test(m[1])))
    return gyLeave && !event.token && event.sourceId !== selfId && /\bLegendary\b/.test(String(event.typeLine || ''));
  if (/^Whenever another creature you control or a land you control is put into a graveyard from the battlefield$/i.test(t))
    return gyLeave && event.controllerId === me && ((event.sourceId !== selfId && /\bCreature\b/.test(String(event.typeLine || ''))) || /\bLand\b/.test(String(event.typeLine || '')));
  // Cards leaving a graveyard (moveCard's 'zone-change' with from 'graveyard'): Dredger's Insight, Thran Vigil, Erebos's Titan.
  if ((m = t.match(/^Whenever (a creature card|one or more artifact and\/or creature cards) leaves? (an opponent's|your) graveyard(?: during your turn)?$/i))) {
    if (event.type !== 'zone-change' || event.from !== 'graveyard' || event.to === 'graveyard' || event.token) return false;
    if (/during your turn/i.test(t) && game.activePlayerId !== me) return false;
    if (/^your$/i.test(m[2]) ? event.ownerId !== me : (!event.ownerId || event.ownerId === me)) return false;
    const tl = String(event.typeLine || game.cardDefinitions?.[event.definitionId]?.typeLine || '');
    return /^a creature card$/i.test(m[1]) ? /\bCreature\b/.test(tl) : /\b(?:Artifact|Creature)\b/.test(tl);
  }
  // "Whenever a creature deals combat damage to its owner" (The Beast, Deathless Prince).
  if (/^Whenever a creature deals combat damage to its owner$/i.test(t)) {
    if (event.type !== 'combat-damage-player' || !event.sourceId) return false;
    const hit = locateCardInGame(game, event.sourceId);
    const owner = hit?.card?.ownerId || event.ownerId;
    return !!owner && owner === event.playerId;
  }
  return undefined;
}

/** Extra probe variants for triggers.js triggerCanFire (does the game ever fire this wording?). */
export const PROBE_EVENTS_B120C = ['die-rolled', 'exploited', 'turned-face-up', 'clash', 'tapped-for-mana', 'zone-change'];
export const PROBE_VARIANTS_B120C = [
  { event: { damagedByIds: ['self', 'mine', 'theirs'] } },
  { event: { nthNoncreatureThisTurn: 1, sameNameInGraveyard: true } },   // Nullstone Gargoyle, Dragonlord Kolaghan
  { event: { from: 'graveyard', to: 'hand' } },   // Golgari Brownscale
  { event: { from: 'graveyard', to: 'exile', token: false, ownerId: 'me' } }, { event: { from: 'graveyard', to: 'exile', token: false, ownerId: 'opp' } },   // cards leave a graveyard
  { event: { destination: 'graveyard', token: false, ownerId: 'opp' } }, { event: { destination: 'graveyard', token: false, ownerId: 'me' } },   // permanents put into a graveyard from the battlefield
  { event: { sides: 20, result: 20 } },
  { event: { sacrificedNontokenCreature: true } },   // Skull Skaab   // Critical Hit   // "a creature dealt damage by this creature this turn dies"
];

// ---- compile: one-sentence wordings ----
export const QUICK_B120C = /^destroy that planeswalker\.?$/i;
export function compileB120C(c, sourceName) {
  let m;
  // "destroy that planeswalker" after "deals damage to a planeswalker": the planeswalker that was damaged (thatCard).
  if (/^destroy that planeswalker\.?$/i.test(c)) return { effects: [{ kind: 'destroy', bind: 'thatCard' }], requirements: [] };
  return null;
}
