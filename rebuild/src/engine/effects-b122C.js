// Phase 14 batch 12 (C): triggers the engine never fired, from events it already emits (or small new ones).   // b122C
//  - activated abilities: "you activate an ability of a creature / an Elemental" (Elrond; mana abilities count, so 'tapped-for-mana' counts too),
//    "of a Sarkhan planeswalker", "a player activates an ability that isn't a mana ability", "an opponent activates a loyalty ability",
//    "you activate this creature's outlast ability", "an eternalize or embalm ability" (new 'special-activated' event from transactions.js);
//  - being targeted: a new 'player-targeted' event (ops.js announceTargets): "you become the target of a spell [or ability an opponent controls]",
//    "you or a permanent you control becomes the target of ..." (Unsettled Mariner, Rayne), "... and/or at least one permanent ..." (once per spell or ability),
//    "a player or permanent becomes the target of an ability you control" (Loki);
//  - "you cast a noncreature spell you don't own" (Don Andres): the owner is stamped on the spell-cast event;
//  - "a source you control deals damage to an opponent / another player" (Night Dealings), "equipped creature and at least one other creature attack",
//    "an opponent attacks a planeswalker you control with one or more creatures".
import { locateCardInGame, definitionFor } from './effects.js';

const escRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const typeLineOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');

/** Called for every event queued (triggers.js queueTriggers): facts stamped on the event as it is sent. */
export function noteB122C(game, event) {
  if (!event) return;
  // Don Andres, Gonti: who owns the spell that was cast (the stack object remembers it).
  if (event.type === 'spell-cast' && event.spellOwnerB122C == null && event.stackId) {
    const obj = (game.stack || []).find(x => x?.id === event.stackId);
    const owner = obj?.ownerId || obj?.card?.ownerId;
    if (owner) event.spellOwnerB122C = owner;
  }
}

// ---------------------------------------------------------------------------------------------
// Trigger wordings

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b122cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;
  const isCreatureLine = tl => /\bCreature\b/.test(tl);
  const subtypeOf = (tl, word) => new RegExp(`\\b${escRe(word)}\\b`).test(String(tl).split('—').slice(1).join(' '));
  const sourceOnBattlefield = () => { const hit = locateCardInGame(game, event.sourceId); return !hit || hit.zone === 'battlefield' ? hit : null; };

  // "Whenever you activate an ability of a creature" (Elrond), "of an Elemental" (Ceaseless Searblades): mana abilities count too, and the game
  // sends them as 'tapped-for-mana' (a creature's mana ability is the tap for mana), other abilities as 'ability-activated' / outlast.
  if ((m = t.match(/^Whenever you activate an ability of (a creature|an? ([A-Z][a-z]+))$/)) && (m[1] === 'a creature' || m[2] === 'Elemental')) {
    if (!['ability-activated', 'tapped-for-mana', 'special-activated'].includes(event.type) || event.controllerId !== me) return false;
    const word = m[2] ? null : 'Creature';
    let tl;
    if (event.type === 'tapped-for-mana') tl = String(event.typeLine || '');
    else {
      const hit = locateCardInGame(game, event.sourceId);
      if (hit && hit.zone !== 'battlefield') return false;
      if (event.type === 'special-activated' && event.kind !== 'outlast') return false;   // only outlast is an ability of the permanent itself
      tl = String((hit && typeLineOf(game, hit.card)) || game.cardDefinitions?.[event.definitionId]?.typeLine || '');
    }
    return word ? isCreatureLine(tl) : subtypeOf(tl, m[2]);
  }
  // "Whenever you activate an ability of a Sarkhan planeswalker" (Sarkhan's Whelp): loyalty abilities only (a planeswalker has no mana ability).
  if ((m = t.match(/^Whenever you activate an ability of an? ([A-Z][a-z]+) planeswalker$/))) {
    if (event.type !== 'loyalty-activated' || event.controllerId !== me) return false;
    const d = game.cardDefinitions?.[event.definitionId];
    return new RegExp(`\\bPlaneswalker\\b[^—]*—[^—]*\\b${m[1]}\\b`, 'i').test(d?.typeLine || '');
  }
  // "Whenever a player activates an ability that isn't a mana ability" (Burning-Tree Shaman): the game sends 'ability-activated' for those only
  // (loyalty abilities among them), and "that player" is whoever activated it.
  if (/^Whenever a player activates an ability that isn'?t a mana ability$/i.test(t)) return event.type === 'ability-activated';
  // "Whenever an opponent activates a loyalty ability" (Gideon the Oathless).
  if (/^Whenever an opponent activates a loyalty ability$/i.test(t)) return event.type === 'loyalty-activated' && event.controllerId !== me;
  // "Whenever you activate this creature's outlast ability" (Herald of Anafenza), "an eternalize or embalm ability" (Vizier of the Anointed).
  if ((m = t.match(/^Whenever you activate (?:this creature'?s|its|~'s) outlast ability$/i)) || (h.isSelfName && (m = t.match(/^Whenever you activate (.+?)'s outlast ability$/i)) && h.isSelfName(m[1])))
    return event.type === 'special-activated' && event.kind === 'outlast' && event.sourceId === selfId && event.controllerId === me;
  if (/^Whenever you activate an eternalize or embalm ability$/i.test(t)) return event.type === 'special-activated' && (event.kind === 'eternalize' || event.kind === 'embalm') && event.controllerId === me;

  // Being targeted. 'becomes-target' is a permanent (controllerId is its controller), 'player-targeted' a player (targetPlayerId); byPlayerId is who targeted.
  if (/^Whenever you become the target of a spell$/i.test(t)) return event.type === 'player-targeted' && event.targetPlayerId === me && event.byKind === 'spell';
  if (/^Whenever you become the target of a spell or ability an opponent controls$/i.test(t)) return event.type === 'player-targeted' && event.targetPlayerId === me && event.byPlayerId !== me;
  if (/^Whenever you or (?:another |a )permanent you control becomes the target of a spell or ability an opponent controls$/i.test(t)) {
    if (event.type === 'player-targeted') return event.targetPlayerId === me && event.byPlayerId !== me;
    return event.type === 'becomes-target' && event.controllerId === me && event.byPlayerId !== me && !!event.byPlayerId && (!/^Whenever you or another /i.test(t) || event.sourceId !== selfId);
  }
  // Leyline of Combustion: "you and/or at least one permanent you control": once for a spell or ability, however many of them it targets.
  if (/^Whenever you and\/or at least one permanent you control becomes the target of a spell or ability an opponent controls$/i.test(t)) {
    const mine = event.type === 'player-targeted' ? event.targetPlayerId === me : event.type === 'becomes-target' && event.controllerId === me;
    if (!mine || event.byPlayerId === me || !event.byPlayerId) return false;
    const key = `${event.bySourceId || ''}:${event.targetBatchB122C || ''}`;
    if (event.targetBatchB122C && row.card.b122TargetBatch === key) return false;
    if (event.targetBatchB122C) row.card.b122TargetBatch = key;
    return true;
  }
  // Loki: "Whenever a player or permanent becomes the target of an ability you control".
  if (/^Whenever a player or permanent becomes the target of an ability you control$/i.test(t))
    return (event.type === 'player-targeted' || event.type === 'becomes-target') && event.byKind === 'ability' && event.byPlayerId === me;

  // "Whenever a nontoken creature enchanted player controls dies" (Curse of Clinging Webs): the Curse is attached to a player.
  if (/^Whenever a nontoken creature enchanted player controls dies$/i.test(t))
    return event.type === 'dies' && !event.token && !!row.card.attachedTo && event.controllerId === row.card.attachedTo && (game.players || []).some(p => p.playerId === row.card.attachedTo);
  // "Whenever a creature other than Captain Marvel is exiled from the battlefield" (Captain Marvel, Shooting Star): any player's creature, tokens too.
  if ((m = t.match(/^Whenever a creature other than (.+?) is exiled from the battlefield$/i)) && h.isSelfName && h.isSelfName(m[1]))
    return event.type === 'leaves-battlefield' && event.destination === 'exile' && event.sourceId !== selfId && isCreatureLine(String(event.typeLine || ''));
  // "Whenever you cast a noncreature spell you don't own" (Don Andres).
  if (/^Whenever you cast a noncreature spell you don'?t own$/i.test(t))
    return event.type === 'spell-cast' && event.controllerId === me && !isCreatureLine(String(event.typeLine || '')) && !!event.spellOwnerB122C && event.spellOwnerB122C !== me;
  // "Whenever a player casts a spell they don't own" (Gonti, Night Minister): "that player" is the caster.
  if (/^Whenever a player casts a spell they don'?t own$/i.test(t))
    return event.type === 'spell-cast' && !!event.spellOwnerB122C && event.spellOwnerB122C !== event.controllerId;

  // "Whenever a source you control deals damage to an opponent / another player" (Quest for Pure Flame, Night Dealings): one source, one damage event.
  if (/^Whenever a source you control deals damage to (?:an opponent|another player)$/i.test(t))
    return (event.type === 'damage-player' || event.type === 'combat-damage-player') && event.controllerId === me && event.playerId !== me && Number(event.amount || 0) > 0;

  // "Whenever equipped creature and at least one other creature attack" (Glimmer Lens).
  if (/^Whenever equipped creature and at least one other creature attack$/i.test(t))
    return event.type === 'attackers-declared' && !!row.card.attachedTo && (event.attackers || []).includes(row.card.attachedTo) && (event.attackers || []).length >= 2;
  // "Whenever an opponent attacks a planeswalker you control with one or more creatures" (Oath of Kaya): once per attack declaration.
  if (/^Whenever an opponent attacks a planeswalker you control with one or more creatures$/i.test(t)) {
    if (event.type !== 'attackers-declared' || event.controllerId === me) return false;
    const mine = new Set((row.player.deck?.battlefield || []).filter(c => /\bPlaneswalker\b/.test(typeLineOf(game, c))).map(c => c.instanceId));
    return (event.attacks || []).some(a => a.targetId && mine.has(a.targetId));
  }
  return undefined;
}

/** The trigger wordings read here (triggers.js triggerCanFire tries these first, with a short list of events: the long probe is slow). */
export const WORDING_B122C = /^Whenever (?:you activate |a player activates |an opponent activates |you become the target|you or |you and\/or |a player or permanent becomes |you cast a noncreature spell you don'?t own|a player casts a spell they don'?t own|a nontoken creature enchanted player controls dies|a creature other than .+? is exiled from the battlefield|a source you control deals damage to (?:an opponent|another player)|equipped creature and at least one other creature attack|an opponent attacks a planeswalker you control with )/i;
export const PROBE_EVENTS_FAST_B122C = ['ability-activated', 'tapped-for-mana', 'special-activated', 'loyalty-activated', 'player-targeted', 'becomes-target', 'spell-cast', 'damage-player', 'combat-damage-player', 'attackers-declared', 'leaves-battlefield', 'dies'];

/** Extra probe events and variants for triggers.js triggerCanFire (does the game ever fire this wording?). */
export const PROBE_EVENTS_B122C = ['special-activated', 'player-targeted'];
export const PROBE_VARIANTS_B122C = [
  { event: { kind: 'outlast', creature: true, land: false } }, { event: { kind: 'eternalize' } }, { event: { kind: 'embalm' } },
  { event: { targetPlayerId: 'me', byPlayerId: 'opp', byKind: 'spell', targetBatchB122C: 'b1' } }, { event: { targetPlayerId: 'me', byPlayerId: 'opp', byKind: 'ability', targetBatchB122C: 'b1' } },
  { event: { byPlayerId: 'me', byKind: 'ability', targetPlayerId: 'opp' } },
  { attachedPlayer: 'opp', event: { token: false, typeLine: 'Creature — Elf' } },   // Curse of Clinging Webs
  { event: { destination: 'exile', typeLine: 'Creature — Elf' } },   // Captain Marvel
  { event: { typeLine: 'Instant', spellOwnerB122C: 'opp' } }, { event: { typeLine: 'Creature — Elf', spellOwnerB122C: 'opp' } },
  { event: { attacks: [{ id: 'x', defenderId: 'opp', targetId: 'mine' }, { id: 'y', defenderId: 'me', targetId: 'mine' }], controllerId: 'opp' } },
];

// ---------------------------------------------------------------------------------------------
// Effect wordings

/** One-sentence wordings that the older readers stop at because the card is named by its short name: "Gideon deals 1 damage to that player." */
export const QUICK_B122C = /^[A-Z][\w'’-]+ deals \d+ damage to that player(?: and you gain \d+ life)?\.?$/;
export function compileB122C(c, sourceName, compile) {
  let m;
  // Gideon the Oathless: "Gideon" is the card (a name before ", " or " the "): read it as "this creature".
  if ((m = c.match(/^([A-Z][\w'’-]+) (deals \d+ damage to that player(?: and you gain \d+ life)?)\.?$/)) && sourceName && (sourceName.startsWith(`${m[1]}, `) || sourceName.startsWith(`${m[1]} the `))) {
    const r = compile(`This creature ${m[2]}.`, { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}
