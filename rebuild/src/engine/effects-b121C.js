// Phase 14 batch 11 (C): triggers the engine never fired, from events it already emits (or small new ones), and state triggers.   // b121C
//  - "When you control no artifacts / a Dwarf / seven or more Thrulls, sacrifice this", "When there are no creatures on the battlefield,
//    sacrifice this": state triggers, checked by flow.js settle (stateSacrificesB121C), which sacrifices at once (as sba.js does for Islands);
//  - creature dies with "power or toughness N or less"; "combat damage is dealt to you"; "your opponents are dealt combat damage by a Warrior";
//  - "deals combat damage to defending player"; permanents returned to a hand; "a permanent other than this is put into a graveyard";
//  - "you cast your fourth noncreature spell each turn"; "you foretell a card"; "enlists a creature"; "becomes renowned".
import { locateCardInGame, definitionFor } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const escRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const typeLineOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');
const isCreatureLine = tl => /\bCreature\b/.test(tl);
const subtypeOf = (tl, word) => new RegExp(`\\b${escRe(word)}\\b`).test(String(tl).split('—').slice(1).join(' '));
const NAME = "[A-Z][\\w',-]*(?: [A-Za-z',-]+)*";

/** Called for every event queued (triggers.js queueTriggers): facts about the spell cast at the moment it is cast. */
export function noteB121C(game, event) {
  if (event?.type === 'spell-cast' && event.ownerId == null) {   // the owner of the spell's card ("a spell you don't own")
    const so = (game.stack || []).find(s => s.id === event.stackId);
    const owner = so?.ownerId || so?.card?.ownerId;
    if (owner) event.ownerId = owner;
  }
  // Resolute Veggiesaur: "your third die each turn": the dice each player has rolled this turn.
  if (event?.type === 'die-rolled' && event.playerId && event.nthDieThisTurn == null) {
    const m = game.b121Dice && game.b121Dice.turn === game.turnNumber ? game.b121Dice : (game.b121Dice = { turn: game.turnNumber, by: {} });
    m.by[event.playerId] = Number(m.by[event.playerId] || 0) + 1;
    event.nthDieThisTurn = m.by[event.playerId];
  }
  // Crawling Sensation: "land cards are put into your graveyard from anywhere for the first time each turn".
  if (event?.type === 'put-into-graveyard' && event.ownerId && /\bLand\b/.test(String(event.typeLine || '')) && event.firstLandThisTurn == null) {
    const m = game.b121Lands && game.b121Lands.turn === game.turnNumber ? game.b121Lands : (game.b121Lands = { turn: game.turnNumber, by: {} });
    event.firstLandThisTurn = !m.by[event.ownerId];
    m.by[event.ownerId] = true;
  }
}

// ---------------------------------------------------------------------------------------------
// Trigger wordings

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b121cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;
  const selfName = p => !!h.isSelfName && h.isSelfName(p);
  const waiting = () => (game.pendingTriggers || []).some(r => r.sourceId === selfId && !r.onStack && r.event?.type === 'combat-damage-player' && String(r.abilityText || '').startsWith(t));
  // "Whenever a creature you control with power or toughness 1 or less dies" (Arnyn): the creature as it was on the battlefield.
  if ((m = t.match(/^Whenever (a|another) creature you control with power or toughness (\d+) or less dies$/i))) {
    if (event.type !== 'dies' || event.controllerId !== me) return false;
    if (/^another$/i.test(m[1]) && event.sourceId === selfId) return false;
    const hit = locateCardInGame(game, event.sourceId), def = hit ? definitionFor(game, hit.card) : game.cardDefinitions?.[event.definitionId];
    if (!def) return false;
    const c = event.last?.counters || {}, plus = Number(c['+1/+1'] || 0) - Number(c['-1/-1'] || 0);
    const p = /^-?\d+$/.test(String(def.power)) ? Number(def.power) + plus : effectivePower(hit?.card || {}, def, game);
    const tough = /^-?\d+$/.test(String(def.toughness)) ? Number(def.toughness) + plus : effectiveToughness(hit?.card || {}, def, game);
    return p <= Number(m[2]) || tough <= Number(m[2]);
  }
  // "Whenever combat damage is dealt to you" (Risona): once for each combat damage step (the game sends one event per damaging creature).
  if (/^Whenever combat damage is dealt to you$/i.test(t))
    return event.type === 'combat-damage-player' && event.playerId === me && !waiting();
  // "Whenever your opponents are dealt combat damage, if any of that damage was dealt by a Warrior, …" (Mindblade Render): the trigger text stops at the
  // first comma, so the creature type is read from the card's own line; once per damage step. The effect side is compileB121C below.
  if (/^Whenever your opponents are dealt combat damage$/i.test(t)) {
    const line = String(row.definition?.oracleText || '').split('\n').find(l => l.startsWith(t + ', if any of that damage was dealt by '));
    const wm = line && line.match(/^[^,]+, if any of that damage was dealt by an? ([A-Z][a-z]+), /);
    if (!wm || !CREATURE_TYPES.includes(wm[1])) return undefined;
    if (event.type !== 'combat-damage-player' || !event.playerId || event.playerId === me) return false;
    const hit = locateCardInGame(game, event.sourceId);
    if (!hit || !isCreatureLine(typeLineOf(game, hit.card)) || !subtypeOf(typeLineOf(game, hit.card), wm[1])) return false;
    return !waiting();
  }
  // "Whenever this creature deals combat damage to defending player" (Electryte): a player being attacked.
  if ((m = t.match(/^Whenever (.+) deals combat damage to defending player$/i)) && (/^this creature$/i.test(m[1]) || selfName(m[1])))
    return event.type === 'combat-damage-player' && event.sourceId === selfId && !!event.playerId;
  // Returned to a hand from the battlefield: the game moves it with a zone-change event (from battlefield, to hand); ownerId is whose hand.
  const bounced = event.type === 'zone-change' && event.from === 'battlefield' && event.to === 'hand';
  if (/^Whenever this creature or another creature is returned to your hand from the battlefield$/i.test(t))   // Stormfront Riders
    return bounced && event.ownerId === me && isCreatureLine(String(event.typeLine || ''));
  if (/^Whenever another nonland permanent you control is returned to its owner'?s hand$/i.test(t))   // Justice, Vance Astrovik
    return bounced && event.controllerId === me && event.sourceId !== selfId && !/\bLand\b/.test(String(event.typeLine || ''));
  if (/^Whenever a permanent is returned to your hand$/i.test(t))   // Azorius Aethermage
    return bounced && event.ownerId === me;
  if (/^Whenever a permanent is returned to a player'?s hand$/i.test(t))   // Warped Devotion ("that player" is the owner: ops.js triggerBindings)
    return bounced;
  // "Whenever a permanent other than this enchantment is put into a graveyard from the battlefield" (Last Laugh).
  if ((m = t.match(/^Whenever a permanent other than (this (?:enchantment|artifact|creature|permanent)|.+) is put into a graveyard from the battlefield$/)) && (/^this /i.test(m[1]) || selfName(m[1])))
    return event.type === 'leaves-battlefield' && event.destination === 'graveyard' && event.sourceId !== selfId;
  // "Whenever you cast your fourth noncreature spell each turn" (The Fantasticar): the spell is already in the caster's list.
  if ((m = t.match(/^Whenever you cast your (fourth|fifth) noncreature spell each turn$/i))) {
    if (event.type !== 'spell-cast' || event.controllerId !== me || isCreatureLine(String(event.typeLine || ''))) return false;
    const list = (game.players || []).find(p => p.playerId === me)?.counters?.castThisTurn || [];
    return list.filter(x => !isCreatureLine(String(x.typeLine || ''))).length === ({ fourth: 4, fifth: 5 })[m[1].toLowerCase()];
  }
  if (/^Whenever you foretell a card$/i.test(t)) return event.type === 'foretold' && event.controllerId === me;   // Dream Devourer
  if ((m = t.match(/^Whenever (.+) enlists a creature$/i)) && (/^this creature$/i.test(m[1]) || selfName(m[1])))   // Guardian of New Benalia
    return event.type === 'enlisted' && event.sourceId === selfId;
  if (/^Whenever a creature you control becomes renowned$/i.test(t)) return event.type === 'renowned' && event.controllerId === me;   // Valeron Wardens
  if ((m = t.match(/^When (.+) becomes renowned$/i)) && (/^this creature$/i.test(m[1]) || selfName(m[1])))   // Relic Seeker
    return event.type === 'renowned' && event.sourceId === selfId;
  // "At the beginning of the monarch's end step" (Archivist of Gondor): the player whose end step it is is the monarch ("that player").
  if (/^At the beginning of the monarch'?s end step$/i.test(t))
    return event.type === 'end-step' && !!event.playerId && (game.players || []).some(p => p.playerId === event.playerId && (p.statuses || []).some(x => /^monarch$/i.test(x)));
  // "Whenever you roll your third die each turn" (Resolute Veggiesaur): stamped by noteB121C.
  if ((m = t.match(/^Whenever you roll your (second|third|fourth) die each turn$/i)))
    return event.type === 'die-rolled' && event.playerId === me && Number(event.nthDieThisTurn) === ({ second: 2, third: 3, fourth: 4 })[m[1].toLowerCase()];
  // Crawling Infestation / Crawling Sensation: creature (land) cards put into your graveyard from anywhere ("This ability triggers only once each turn" is read by the trigger parser).
  if (/^Whenever one or more creature cards are put into your graveyard from anywhere during your turn$/i.test(t))
    return event.type === 'put-into-graveyard' && event.ownerId === me && game.activePlayerId === me && isCreatureLine(String(event.typeLine || ''));
  if (/^Whenever one or more land cards are put into your graveyard from anywhere for the first time each turn$/i.test(t))
    return event.type === 'put-into-graveyard' && event.ownerId === me && /\bLand\b/.test(String(event.typeLine || '')) && event.firstLandThisTurn === true;
  return undefined;
}

/** The trigger wordings read here (triggers.js triggerCanFire tries these first, with a short list of events: the long probe is slow). */
export const WORDING_B121C = /^(?:Whenever (?:a|another) creature you control with power or toughness \d+ or less dies|Whenever combat damage is dealt to you|Whenever your opponents are dealt combat damage|Whenever .+ deals combat damage to defending player|Whenever (?:this creature or another creature|another nonland permanent you control|a permanent) is returned to |Whenever a permanent other than .+ is put into a graveyard from the battlefield|Whenever you cast your (?:fourth|fifth) noncreature spell each turn|Whenever you foretell a card|Whenever .+ enlists a creature|Whenever a creature you control becomes renowned|When .+ becomes renowned|At the beginning of the monarch'?s end step|Whenever you roll your (?:second|third|fourth) die each turn|Whenever one or more (?:creature|land) cards are put into your graveyard from anywhere)/i;
export const PROBE_EVENTS_FAST_B121C = ['dies', 'combat-damage-player', 'zone-change', 'leaves-battlefield', 'spell-cast', 'foretold', 'enlisted', 'renowned', 'end-step', 'die-rolled', 'put-into-graveyard'];

/** Extra probe events and variants for triggers.js triggerCanFire (does the game ever fire this wording?). */
export const PROBE_EVENTS_B121C = ['foretold', 'enlisted', 'renowned'];
export const PROBE_VARIANTS_B121C = [
  { event: { from: 'battlefield', to: 'hand', token: false, ownerId: 'me', typeLine: 'Creature — Elf', last: { counters: {} } } },
  { event: { from: 'battlefield', to: 'hand', token: false, ownerId: 'opp', typeLine: 'Artifact', last: { counters: {} } } },
  { event: { destination: 'graveyard', token: false, ownerId: 'me', last: { counters: {} } } },
  { event: { last: { counters: {} } } },
  { event: { nthDieThisTurn: 3 } }, { event: { firstLandThisTurn: true } },
];

// ---------------------------------------------------------------------------------------------
// State triggers: "When you control no artifacts, sacrifice this creature." and friends. Checked whenever the game settles.

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** The condition test for a state trigger's wording (null when it is not one this module reads).
 * test(game, player, card) is true when the condition holds now; only for "sacrifice this" effects. */
export function stateTriggerSpecB121C(trigger, effect, definition) {
  const t = String(trigger || '').replace(/\.$/, ''), e = String(effect || '').trim().replace(/\.$/, '');
  const short = String(definition?.name || '').split(' // ')[0].split(',')[0];
  if (!/^sacrifice (?:this (?:creature|permanent|enchantment|artifact|land)|it)$/i.test(e) && !(short && e === `sacrifice ${short}`) && e !== `sacrifice ${String(definition?.name || '').split(' // ')[0]}`) return null;
  let m;
  const mine = (game, player) => (player.deck?.battlefield || []);
  // "When you control no artifacts" / "no other artifacts" / "no snow lands" / "no lands"
  if ((m = t.match(/^When you control no (other )?((?:snow )?(?:artifacts|enchantments|lands|creatures))$/i))) {
    const other = !!m[1], snow = /^snow /i.test(m[2]), re = new RegExp(`\\b${m[2].replace(/^snow /i, '').replace(/s$/i, '')}\\b`, 'i');
    return { test: (game, player, card) => !mine(game, player).some(x => (!other || x.instanceId !== card.instanceId) && re.test(typeLineOf(game, x)) && (!snow || /\bSnow\b/.test(typeLineOf(game, x)))) };
  }
  // "When you control no permanents of the chosen color" (Lurebound Scarecrow)
  if (/^When you control no permanents of the chosen color$/i.test(t))
    return { test: (game, player, card) => !!card.chosenColor && !mine(game, player).some(x => (definitionFor(game, x)?.colors || []).includes(card.chosenColor)) };
  // "When you control a Dwarf" (Goblins of the Flarg): any creature you control with that subtype, this one included.
  if ((m = t.match(/^When you control an? ([A-Z][a-z]+)$/)) && CREATURE_TYPES.includes(m[1]))
    return { test: (game, player) => mine(game, player).some(x => isCreatureLine(typeLineOf(game, x)) && subtypeOf(typeLineOf(game, x), m[1])) };
  // "When you control a creature with toughness 2 or less" (Endangered Armodon)
  if ((m = t.match(/^When you control an? creature with (power|toughness) (\d+) or (less|greater)$/i)))
    return { test: (game, player) => mine(game, player).some(x => { if (!isCreatureLine(typeLineOf(game, x))) return false; const d = definitionFor(game, x), v = m[1].toLowerCase() === 'power' ? effectivePower(x, d, game) : effectiveToughness(x, d, game); return m[3].toLowerCase() === 'less' ? v <= Number(m[2]) : v >= Number(m[2]); }) };
  // "When you control seven or more Thrulls" (Endrek Sahr)
  if ((m = t.match(/^When you control (\w+) or more ([A-Z][a-z]+)s$/)) && NUMBERS[m[1].toLowerCase()] && CREATURE_TYPES.includes(m[2]))
    return { test: (game, player) => mine(game, player).filter(x => isCreatureLine(typeLineOf(game, x)) && subtypeOf(typeLineOf(game, x), m[2])).length >= NUMBERS[m[1].toLowerCase()] };
  // "When there are no creatures on the battlefield" / "When no creatures are on the battlefield" / "When there are no lands on the battlefield"
  if ((m = t.match(/^When (?:there are no (creatures|lands)|no (creatures) are) on the battlefield$/i))) {
    const re = new RegExp(`\\b${(m[1] || m[2]).replace(/s$/, '')}\\b`, 'i');
    return { test: game => !(game.players || []).some(p => (p.deck?.battlefield || []).some(x => re.test(typeLineOf(game, x)))) };
  }
  // "When this creature's power is 7 or greater" (Phyrexian Devourer)
  if ((m = t.match(/^When (?:this creature|this permanent|[A-Z][\w',-]*(?: [A-Za-z',-]+)*)'s (power|toughness) is (\d+) or (greater|less)$/i)) || (m = t.match(/^When this creature's (power|toughness) is (\d+) or (greater|less)$/i)))
    return { test: (game, player, card) => { const d = definitionFor(game, card), v = m[1].toLowerCase() === 'power' ? effectivePower(card, d, game) : effectiveToughness(card, d, game); return m[3].toLowerCase() === 'greater' ? v >= Number(m[2]) : v <= Number(m[2]); } };
  return null;
}

/** Sacrifice every permanent whose state trigger holds ("When you control no artifacts, sacrifice this creature."). Called from flow.js settle;
 * commit and log are passed in (game/ops.js, game/helpers.js). Returns true when something was sacrificed. */
export function stateSacrificesB121C(game, commit, log) {
  let changed = false;
  for (let guard = 0; guard < 20; guard++) {
    let acted = false;
    for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
      const d = definitionFor(game, c), text = String(d?.oracleText || '');
      if (!d || !/(?:^|\n)When [^,\n]+, sacrifice /.test(text)) continue;
      for (const line of text.split('\n')) {
        const m = line.match(/^(When [^,]+), (sacrifice [^.]+)\.?$/);
        const spec = m && stateTriggerSpecB121C(m[1], m[2], d);
        if (!spec || !spec.test(game, p, c)) continue;
        commit(game, { type: 'move-card', playerId: p.playerId, instanceId: c.instanceId, to: 'graveyard', silent: true });
        log(game, `${m[1]}: ${d.name} is sacrificed.`);
        acted = changed = true;
        break;
      }
    }
    if (!acted) break;
  }
  return changed;
}

// ---------------------------------------------------------------------------------------------
// One-sentence wordings (effects.js compileSingleClauseRaw hook)

export const QUICK_B121C = /^if any of that damage was dealt by an? [A-Z][a-z]+, |^if it doesn't have an indestructible counter on it, put an indestructible counter on it\.?$/;
/** "If any of that damage was dealt by a Warrior, you draw a card and you lose 1 life." The trigger (above) only fires when a Warrior dealt it. */
export function compileB121C(c, sourceName, compile) {
  // Risona, Asari Commander (the only card with this line): "it" is Risona herself, the creature that dealt the damage.
  if (/^if it doesn't have an indestructible counter on it, put an indestructible counter on it\.?$/.test(c)) {
    const r = compile("If this creature doesn't have an indestructible counter on it, put an indestructible counter on it.", { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
  const m = String(c).match(/^if any of that damage was dealt by an? ([A-Z][a-z]+), (.+)$/);
  if (!m || !CREATURE_TYPES.includes(m[1])) return null;
  const r = compile(m[2], { sourceName });
  return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
}
