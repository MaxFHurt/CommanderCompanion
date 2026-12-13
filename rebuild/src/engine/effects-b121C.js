// Phase 14 batch 11 (C): triggers the engine never fired, from events it already emits (or small new ones), and state triggers.   // b121C
//  - state triggers, checked by flow.js settle (stateTriggersB121C): "When you control no artifacts / a Dwarf / seven or more Thrulls / no other creatures,
//    sacrifice this", "When there are no creatures on the battlefield, sacrifice this", "When this creature's power is 7 or greater, sacrifice it" (sacrificed at
//    once, as sba.js does for Islands), and the Hidden enchantments ("When an opponent has 10 or less life, if this permanent is an enchantment, it becomes a 3/2 Jackal creature");
//  - dies with "power or toughness N or less"; combat damage dealt to you / to defending player / to blocking creatures; opponents dealt combat damage by a Warrior;
//    an opponent dealt 3 or more damage by one source; becomes tapped / untapped (two-part names); a permanent other than this put into a graveyard;
//  - permanents returned to a hand; creature / land cards put into your graveyard; the monarch's end step; your Nth die rolled / Nth noncreature spell each turn;
//    a player kicks a spell; a spell with blue mana symbols (Namor: "that many"); a spell that targets you or your creature (Reparations: 'spell-targeted' from ops.js);
//  - new events: foretold, enlisted, renowned (transactions.js, effects-b49.js).
import { locateCardInGame, definitionFor, applyEffects } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const escRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const typeLineOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');
const isCreatureLine = tl => /\bCreature\b/.test(tl);
const subtypeOf = (tl, word) => new RegExp(`\\b${escRe(word)}\\b`).test(String(tl).split('—').slice(1).join(' '));

/** Called for every event queued (triggers.js queueTriggers): facts stamped on the event as it is sent (mana symbols of a spell, dice rolled and lands put into a graveyard this turn). */
export function noteB121C(game, event) {
  // Namor the Sub-Mariner: the mana symbols of each colour in the spell's mana cost ("that many" is read by ops.js triggerBindings).
  if (event?.type === 'spell-cast' && event.symbolsB121C == null) {
    const cost = String(game.cardDefinitions?.[event.definitionId]?.manaCost || ''), n = {};
    for (const sym of cost.match(/\{[^}]+\}/g) || []) for (const c of 'WUBRG') if (new RegExp(`(?:^\\{|/)${c}(?:/|\\}$)`).test(sym)) n[c] = (n[c] || 0) + 1;
    event.symbolsB121C = n;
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
  // "Whenever Tui and La become tapped / untapped" (a two-part name takes "become").
  if ((m = t.match(/^Whenever (.+) become (tapped|untapped)$/i)) && selfName(m[1]) && !/^(?:this|a|an|one|two|another|each|enchanted|equipped)\b/i.test(m[1]))
    return event.type === m[2].toLowerCase() && event.sourceId === selfId;
  // "Whenever this creature deals combat damage to one or more blocking creatures" (Arashin War Beast): once, when it was attacking and hit creatures.
  if (/^Whenever this creature deals combat damage to one or more blocking creatures$/i.test(t))
    return event.type === 'combat-damage-dealt' && event.sourceId === selfId && (event.to || []).includes('creature') && (game.combatState?.attackers || []).some(a => a.instanceId === selfId);
  // "Whenever you cast a noncreature spell with one or more blue mana symbols in its mana cost" (Namor the Sub-Mariner).
  if ((m = t.match(/^Whenever you cast a noncreature spell with one or more (white|blue|black|red|green) mana symbols? in its mana cost$/i)))
    return event.type === 'spell-cast' && event.controllerId === me && !isCreatureLine(String(event.typeLine || '')) && Number((event.symbolsB121C || {})[({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' })[m[1].toLowerCase()]] || 0) >= 1;
  // "Whenever an opponent casts a spell that targets you or a creature you control" (Reparations): ops.js sends 'spell-targeted' once the targets are chosen.
  if (/^Whenever an opponent casts a spell that targets you or a creature you control$/i.test(t))
    return event.type === 'spell-targeted' && event.controllerId !== me && (event.targetIds || []).some(id => id === me || (() => { const hit = locateCardInGame(game, id); return !!hit && hit.zone === 'battlefield' && (hit.card.controllerId || hit.player?.playerId) === me && isCreatureLine(typeLineOf(game, hit.card)); })());
  // "Whenever a player kicks a spell" (Saproling Infestation).
  if (/^Whenever a player kicks a spell$/i.test(t)) return event.type === 'spell-cast' && !!event.kicked;
  // "Whenever an opponent is dealt 3 or more damage by a single source" (Pain Magnification): one event per damaging source.
  if ((m = t.match(/^Whenever an opponent is dealt (\d+) or more damage by a single source$/i)))
    return (event.type === 'damage-player' || event.type === 'combat-damage-player') && !!event.playerId && event.playerId !== me && Number(event.amount || 0) >= Number(m[1]);
  // The Hidden enchantments: "When an opponent casts a creature spell with flying" (Hidden Spider), "When an opponent plays a nonbasic land" (Hidden Herd).
  if (/^When an opponent casts a creature spell with flying$/i.test(t)) {
    if (event.type !== 'spell-cast' || event.controllerId === me || !isCreatureLine(String(event.typeLine || ''))) return false;
    const d = game.cardDefinitions?.[event.definitionId];
    return !!d && cardHasKeyword({}, d, 'Flying', game);
  }
  if (/^When an opponent plays a nonbasic land$/i.test(t))
    return event.type === 'enters-battlefield' && !!event.played && event.controllerId !== me && /\bLand\b/.test(String(event.typeLine || '')) && !/\bBasic\b/.test(String(event.typeLine || ''));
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
export const WORDING_B121C = /^(?:Whenever (?:a|another) creature you control with power or toughness \d+ or less dies|Whenever combat damage is dealt to you|Whenever your opponents are dealt combat damage|Whenever .+ deals combat damage to defending player|Whenever (?:this creature or another creature|another nonland permanent you control|a permanent) is returned to |Whenever a permanent other than .+ is put into a graveyard from the battlefield|Whenever you cast your (?:fourth|fifth) noncreature spell each turn|Whenever you foretell a card|Whenever .+ enlists a creature|Whenever a creature you control becomes renowned|When .+ becomes renowned|Whenever a player kicks a spell|Whenever .+ become (?:tapped|untapped)|Whenever this creature deals combat damage to one or more blocking creatures|Whenever you cast a noncreature spell with one or more \\w+ mana symbols? in its mana cost|Whenever an opponent casts a spell that targets you or a creature you control|Whenever an opponent is dealt \\d+ or more damage by a single source|When an opponent casts a creature spell with flying|When an opponent plays a nonbasic land|At the beginning of the monarch'?s end step|Whenever you roll your (?:second|third|fourth) die each turn|Whenever one or more (?:creature|land) cards are put into your graveyard from anywhere)/i;
export const PROBE_EVENTS_FAST_B121C = ['dies', 'combat-damage-player', 'zone-change', 'leaves-battlefield', 'spell-cast', 'foretold', 'enlisted', 'renowned', 'end-step', 'die-rolled', 'put-into-graveyard', 'damage-player', 'enters-battlefield', 'spell-targeted', 'tapped', 'untapped', 'combat-damage-dealt'];

/** Extra probe events and variants for triggers.js triggerCanFire (does the game ever fire this wording?). */
export const PROBE_EVENTS_B121C = ['foretold', 'enlisted', 'renowned'];
export const PROBE_VARIANTS_B121C = [
  { event: { from: 'battlefield', to: 'hand', token: false, ownerId: 'me', typeLine: 'Creature — Elf', last: { counters: {} } } },
  { event: { from: 'battlefield', to: 'hand', token: false, ownerId: 'opp', typeLine: 'Artifact', last: { counters: {} } } },
  { event: { destination: 'graveyard', token: false, ownerId: 'me', last: { counters: {} } } },
  { event: { last: { counters: {} } } },
  { victim: true, event: { amount: 5 } }, { event: { symbolsB121C: { W: 1, U: 2, B: 1, R: 1, G: 1 } } }, { event: { targetIds: ['me', 'mine', 'self'] } }, { event: { kicked: true } },
  { event: { nthDieThisTurn: 3 } }, { event: { firstLandThisTurn: true } },
];

// ---------------------------------------------------------------------------------------------
// State triggers: "When you control no artifacts, sacrifice this creature." and friends. Checked whenever the game settles.

const HIDDEN_FX = /^if this permanent is an enchantment, it becomes an? \d+\/\d+ [A-Z][a-z]+ creature(?: with reach)?$/;
const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** The condition test for a state trigger's wording (null when it is not one this module reads).
 * test(game, player, card) is true when the condition holds now; only for "sacrifice this" effects. */
export function stateTriggerSpecB121C(trigger, effect, definition) {
  const t = String(trigger || '').replace(/\.$/, ''), e = String(effect || '').trim().replace(/\.$/, '');
  const short = String(definition?.name || '').split(' // ')[0].split(',')[0];
  let m;
  // The Hidden enchantments: "When an opponent has 10 or less life, if this permanent is an enchantment, it becomes a 3/2 Jackal creature." Applied once, while it is not yet a creature.
  if (HIDDEN_FX.test(e)) {
    const fx = compileWholeB121C(e + '.');
    if (!fx) return null;
    const alive = game => (game.players || []).filter(p => !p.eliminated);
    let test = null;
    if (/^When a player has no cards in hand$/i.test(t)) test = game => alive(game).some(p => !(p.deck?.hand || []).length);
    else if ((m = t.match(/^When you have (\d+) or less life$/i))) test = (game, player) => Number(player.life) <= Number(m[1]);
    else if ((m = t.match(/^When an opponent has (\d+) or less life$/i))) test = (game, player) => alive(game).some(p => p.playerId !== player.playerId && Number(p.life) <= Number(m[1]));
    else if ((m = t.match(/^When an opponent controls a creature with (power|toughness) (\d+) or greater$/i)))
      test = (game, player) => alive(game).some(p => p.playerId !== player.playerId && (p.deck?.battlefield || []).some(x => isCreatureLine(typeLineOf(game, x)) && (m[1].toLowerCase() === 'power' ? effectivePower(x, definitionFor(game, x), game) : effectiveToughness(x, definitionFor(game, x), game)) >= Number(m[2])));
    return test ? { kind: 'animate', effects: fx.effects, test: (game, player, card) => !isCreatureLine(typeLineOf(game, card)) && test(game, player) } : null;
  }
  if (!/^sacrifice (?:this (?:creature|permanent|enchantment|artifact|land)|it)$/i.test(e) && !(short && e === `sacrifice ${short}`) && e !== `sacrifice ${String(definition?.name || '').split(' // ')[0]}`) return null;
  const mine = (game, player) => (player.deck?.battlefield || []);
  // "When you control no artifacts" / "no other artifacts" / "no snow lands" / "no lands"
  if ((m = t.match(/^When you control no (other )?((?:snow )?(?:artifacts|enchantments|lands|creatures))$/i))) {
    const other = !!m[1], snow = /^snow /i.test(m[2]), re = new RegExp(`\\b${m[2].replace(/^snow /i, '').replace(/s$/i, '')}\\b`, 'i');
    return { kind: 'sacrifice', test: (game, player, card) => !mine(game, player).some(x => (!other || x.instanceId !== card.instanceId) && re.test(typeLineOf(game, x)) && (!snow || /\bSnow\b/.test(typeLineOf(game, x)))) };
  }
  // "When you control no permanents of the chosen color" (Lurebound Scarecrow)
  if (/^When you control no permanents of the chosen color$/i.test(t))
    return { kind: 'sacrifice', test: (game, player, card) => !!card.chosenColor && !mine(game, player).some(x => (definitionFor(game, x)?.colors || []).includes(card.chosenColor)) };
  // "When you control a Dwarf" (Goblins of the Flarg): any creature you control with that subtype, this one included.
  if ((m = t.match(/^When you control an? ([A-Z][a-z]+)$/)) && CREATURE_TYPES.includes(m[1]))
    return { kind: 'sacrifice', test: (game, player) => mine(game, player).some(x => isCreatureLine(typeLineOf(game, x)) && subtypeOf(typeLineOf(game, x), m[1])) };
  // "When you control a creature with toughness 2 or less" (Endangered Armodon)
  if ((m = t.match(/^When you control an? creature with (power|toughness) (\d+) or (less|greater)$/i)))
    return { kind: 'sacrifice', test: (game, player) => mine(game, player).some(x => { if (!isCreatureLine(typeLineOf(game, x))) return false; const d = definitionFor(game, x), v = m[1].toLowerCase() === 'power' ? effectivePower(x, d, game) : effectiveToughness(x, d, game); return m[3].toLowerCase() === 'less' ? v <= Number(m[2]) : v >= Number(m[2]); }) };
  // "When you control seven or more Thrulls" (Endrek Sahr)
  if ((m = t.match(/^When you control (\w+) or more ([A-Z][a-z]+)s$/)) && NUMBERS[m[1].toLowerCase()] && CREATURE_TYPES.includes(m[2]))
    return { kind: 'sacrifice', test: (game, player) => mine(game, player).filter(x => isCreatureLine(typeLineOf(game, x)) && subtypeOf(typeLineOf(game, x), m[2])).length >= NUMBERS[m[1].toLowerCase()] };
  // "When there are no creatures on the battlefield" / "When no creatures are on the battlefield" / "When there are no lands on the battlefield"
  if ((m = t.match(/^When (?:there are no (creatures|lands)|no (creatures) are) on the battlefield$/i))) {
    const re = new RegExp(`\\b${(m[1] || m[2]).replace(/s$/, '')}\\b`, 'i');
    return { kind: 'sacrifice', test: game => !(game.players || []).some(p => (p.deck?.battlefield || []).some(x => re.test(typeLineOf(game, x)))) };
  }
  // "When this creature's power is 7 or greater" (Phyrexian Devourer)
  if ((m = t.match(/^When (?:this creature|this permanent|[A-Z][\w',-]*(?: [A-Za-z',-]+)*)'s (power|toughness) is (\d+) or (greater|less)$/i)) || (m = t.match(/^When this creature's (power|toughness) is (\d+) or (greater|less)$/i)))
    return { kind: 'sacrifice', test: (game, player, card) => { const d = definitionFor(game, card), v = m[1].toLowerCase() === 'power' ? effectivePower(card, d, game) : effectiveToughness(card, d, game); return m[3].toLowerCase() === 'greater' ? v >= Number(m[2]) : v <= Number(m[2]); } };
  return null;
}

/** Run every permanent's state trigger that holds now: sacrifice it ("When you control no artifacts, sacrifice this creature.") or turn the Hidden
 * enchantments into creatures. Called from flow.js settle; commit and log are passed in (game/ops.js, game/helpers.js). Returns true when something happened. */
export function stateTriggersB121C(game, commit, log) {
  let changed = false;
  for (let guard = 0; guard < 20; guard++) {
    let acted = false;
    for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
      const d = definitionFor(game, c), text = String(d?.oracleText || '');
      if (!d || !/(?:^|\n)When [^,\n]+, (?:sacrifice |if this permanent is an enchantment, it becomes )/.test(text)) continue;
      for (const line of text.split('\n')) {
        const m = line.match(/^(When [^,]+), ((?:sacrifice|if this permanent is an enchantment, it becomes) [^.]+)\.?$/);
        const spec = m && stateTriggerSpecB121C(m[1], m[2], d);
        if (!spec || !spec.test(game, p, c)) continue;
        if (spec.kind === 'animate') {
          applyEffects(game, p.playerId, spec.effects, { sourceId: c.instanceId });
          log(game, `${m[1]}: ${d.name} becomes a creature.`);
        } else {
          commit(game, { type: 'move-card', playerId: p.playerId, instanceId: c.instanceId, to: 'graveyard', silent: true });
          log(game, `${m[1]}: ${d.name} is sacrificed.`);
        }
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

export const QUICK_B121C = /^put a \+1\/\+1 counter on them\.?$|^if any of that damage was dealt by an? [A-Z][a-z]+, |^if it doesn't have an indestructible counter on it, put an indestructible counter on it\.?$/;
/** "If any of that damage was dealt by a Warrior, you draw a card and you lose 1 life." The trigger (above) only fires when a Warrior dealt it. */
export function compileB121C(c, sourceName, compile) {
  // Tui and La, Moon and Ocean: "them" is the card itself ("Whenever Tui and La become untapped, put a +1/+1 counter on them.").
  if (/^put a \+1\/\+1 counter on them\.?$/.test(c)) {
    if (!/^Tui and La\b/.test(String(sourceName))) return null;
    const r = compile('Put a +1/+1 counter on this creature.', { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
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

/** Whole texts (effects.js compileEffectTextUncachedInner): "If this permanent is an enchantment, it becomes a 3/5 Spider creature with reach." (the Hidden enchantments).
 * The stock reading of "it" binds the event's card (a spell, a land, a player's ...); here it is this permanent (bind sourceId). Same effects otherwise. */
export function compileWholeB121C(text) {
  const m = String(text).trim().match(/^if this permanent is an enchantment, it becomes an? (\d+)\/(\d+) ([A-Z][a-z]+) creature( with reach)?\.?$/);
  if (!m || !CREATURE_TYPES.includes(m[3])) return null;
  return { effects: [
    { kind: 'condition', test: 'b113-src-is', alts: [{ has: ['enchantment'], not: [], colors: [], token: null, perm: false, subs: [], nonsubs: [], hist: false }], skip: 1 },
    { kind: 'animate', power: m[1], toughness: m[2], addTypes: ['Creature'], subtypes: [m[3]], keywords: m[4] ? ['Reach'] : [], colors: null, expires: null, bind: 'sourceId' }] };
}
