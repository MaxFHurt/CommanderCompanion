// Phase 14 batch 6 (C): trigger wordings that were read but never fired, and a few effect wordings that go with them.
//   - triggers: b116cTriggerMatch (hooked in triggers.js generalMatch, after b115cTriggerMatch)
//   - effects:  compileB116C / applyB116C (kinds "b116C-...", hooked in effects.js next to compileMoreB114)
// New events sent by the game (each one line, where the thing happens):
//   'energy-gained' (playerId, amount), 'library-shuffled' (playerId), 'evolved' (sourceId, controllerId),
//   'dungeon-completed' (playerId, controllerId); 'spell-countered' now carries byControllerId.
import { staticAutoB152B } from './effects-b152B.js';   // b152B
import { staticAutoB141A } from './effects-b141A.js';   // b141A
import { staticAutoB119C } from './effects-b119C.js';
import { findAnyCard, refersToSelf } from './trigger-subject.js';
import { staticAutoB117C } from './effects-b117C.js';   // b117C
import { staticAutoB123C } from './effects-b123C.js';   // b123C
import { staticAutoB171B } from './effects-b171B.js';   // b171B
import { staticAutoB125C } from './effects-b125C.js';   // b125C
import { staticAutoB126C } from './effects-b126C.js';   // b126C


const COUNTS = { a: 1, one: 1, two: 2, three: 3 };
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/** Does a spell (type line + colours) fit "Vampire", "noncreature", "white Vampire" …? Every word must fit. */
function spellFitsWords(words, typeLine, colors) {
  const type = String(typeLine || '').toLowerCase();
  return String(words || '').toLowerCase().split(/\s+/).filter(Boolean).every(w => {
    if (w === 'multicolored') return (colors || []).length > 1;
    if (w === 'colorless') return !(colors || []).length;
    if (COLOR[w]) return (colors || []).includes(COLOR[w]);
    if (/^non-?./.test(w)) return !new RegExp(`\\b${w.replace(/^non-?/, '')}`).test(type);
    return new RegExp(`\\b${w.replace(/s$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(type);
  });
}
const isOutlawLine = tl => /\b(?:Assassin|Mercenary|Pirate|Rogue|Warlock)\b/.test(String(tl || '').split('—')[1] || '');
const isCreatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);

/** true / false when the wording is one of this batch's and understood for this event; undefined otherwise. */
export function b116cTriggerMatch(game, row, t, event, H) {
  let m;
  const me = row.player.playerId, selfId = row.card.instanceId;

  // "Whenever you cast another Vampire spell" (Edgar Markov): not the card itself.
  if ((m = t.match(/^Whenever you cast another (.+?) spell$/i))) {
    if (event.type !== 'spell-cast' || event.controllerId !== me || event.sourceId === selfId) return false;
    return spellFitsWords(m[1], event.typeLine, event.colors || []);
  }
  // "Whenever you clash" (Rebellion of the Flamekin, Entangling Trap). The event is sent after the clash is over.
  if (/^Whenever you clash$/i.test(t)) return event.type === 'clash' && event.playerId === me;
  // "Whenever an opponent shuffles their library" (Cosi's Trickster, Psychic Surgery).
  if ((m = t.match(/^Whenever (an opponent|a player|you) shuffles? (?:their|your) library$/i))) {
    if (event.type !== 'library-shuffled') return false;
    const who = m[1].toLowerCase();
    return who === 'you' ? event.playerId === me : who === 'an opponent' ? event.playerId !== me : true;
  }
  // "Whenever you get one or more {E} (energy counters)" [during your turn] (Fabrication Module, Territorial Gorger, Brotherhood Scribe).
  if ((m = t.match(/^Whenever you get one or more \{E\}(?: \(energy counters\))?( during your turn)?$/i))) {
    if (event.type !== 'energy-gained' || event.playerId !== me || !(Number(event.amount) > 0)) return false;
    return !m[1] || game.activePlayerId === me;
  }
  // "Whenever this creature saddles a Mount or crews a Vehicle during your main phase" (Canyon Vaulter, Reckless Velocitaur).
  if ((m = t.match(/^Whenever (.+?) saddles a Mount or crews a Vehicle during your main phase$/i)) && refersToSelf(m[1], row.definition)) {
    if (event.type !== 'saddled' && event.type !== 'crewed') return false;
    if (!(event.crewIds || []).includes(selfId) || event.sourceId === selfId) return false;
    return game.activePlayerId === me && /main/i.test(String(game.phase || ''));
  }
  // Creatures that die: "another creature you own", "a creature you control but don't own", "a creature you control without flying".
  if ((m = t.match(/^Whenever (another creature you own|a creature you control but (?:you )?don'?t own|a creature you control without (flying|reach|haste|vigilance|trample|first strike|deathtouch|lifelink|menace)) dies$/i))) {
    if (event.type !== 'dies' || !isCreatureLine(event.typeLine)) return false;
    if (/^another creature you own$/i.test(m[1])) return event.ownerId === me && event.sourceId !== selfId;
    if (/but (?:you )?don'?t own/i.test(m[1])) return event.controllerId === me && event.ownerId !== me;
    if (event.controllerId !== me) return false;
    // What it had when it died: the card's own keywords and a counter of that name (a flying counter). Granted keywords are not remembered.
    const hit = findAnyCard(game, event.sourceId), def = (hit && game.cardDefinitions?.[hit.card.definitionId]) || game.cardDefinitions?.[event.definitionId] || {};
    const kw = m[2].toLowerCase();
    const has = (def.keywords || []).some(k => String(k).toLowerCase() === kw) || new RegExp(`(?:^|\\n)(?:[a-z ]+, )*${kw}(?:,|$|\\n| \\()`, 'i').test(String(def.oracleText || '')) || Number(event.last?.counters?.[kw] || 0) > 0;
    return !has && !(event.last?.auraControllers || []).length;   // an Aura might have given it the keyword: not remembered, so not read
  }
  // "Whenever a spell or ability you control counters a spell" (Baral, Lullmage Mentor): the countering effect's controller is on the event.
  if (/^Whenever a spell or ability you control counters a spell$/i.test(t)) return event.type === 'spell-countered' && event.byControllerId === me;
  // "Whenever you complete a dungeon" (Sefris, Varis, Dungeon Crawler, Loot Dispute).
  if (/^Whenever you complete a dungeon$/i.test(t)) return event.type === 'dungeon-completed' && event.playerId === me;
  // "Whenever this creature evolves" (Watchful Radstag, Renegade Krasis).
  if ((m = t.match(/^Whenever (.+?) evolves$/i)) && refersToSelf(m[1], row.definition)) return event.type === 'evolved' && event.sourceId === selfId;
  // Activated abilities that are not mana abilities (the game sends 'ability-activated' only for those).
  if ((m = t.match(/^Whenever (you|an opponent) activates? an ability(?: of an? ((?:(?:artifact|creature|land|permanent)(?:, | or |, or ))*(?:artifact|creature|land|permanent))(?: on the battlefield| they control)?)?(?: that isn'?t a mana ability)?$/i))) {
    // Only abilities that are not mana abilities are sent, so the wording must exclude mana abilities too: "that isn't a mana ability",
    // or "if it isn't a mana ability" later on the same line (Harsh Mentor). "Whenever you activate an ability of a creature" counts mana abilities: not read.
    if (!/that isn'?t a mana ability$/i.test(t) && !String(row.definition?.oracleText || '').split('\n').some(l => l.includes(t) && /\bif it isn'?t a mana ability\b/i.test(l))) return undefined;
    if (event.type !== 'ability-activated') return false;
    if (/^you$/i.test(m[1]) ? event.controllerId !== me : event.controllerId === me) return false;
    if (!m[2]) return true;
    const hit = findAnyCard(game, event.sourceId), d = (hit && game.cardDefinitions?.[hit.card.definitionId]) || game.cardDefinitions?.[event.definitionId];
    if (hit && hit.zone && hit.zone !== 'battlefield') return false;
    const line = String(d?.typeLine || '').split('—')[0], kinds = m[2].toLowerCase().split(/,\s*(?:or\s+)?|\s+or\s+/);
    if (/\bthey control$/i.test(t.replace(/ that isn'?t a mana ability$/i, '')) && (hit?.card.controllerId || event.controllerId) !== event.controllerId) return false;
    return kinds.includes('permanent') || kinds.some(k => new RegExp(`\\b${k}\\b`, 'i').test(line));
  }
  // "When the Ring tempts you" (Ringwraiths), "When you proliferate" (Voidwing Hybrid): the older readers only knew "Whenever".
  if (/^When(?:ever)? the Ring tempts you$/i.test(t)) return event.type === 'ring-tempts' && event.playerId === me;
  if (/^When(?:ever)? you proliferate$/i.test(t)) return event.type === 'proliferated' && event.playerId === me;
  // "Whenever you cast a spell other than your first spell each turn" (Arcbound Tracker): the spell is already in the count.
  if (/^Whenever you cast a spell other than your first spell each turn$/i.test(t)) return event.type === 'spell-cast' && event.controllerId === me && (row.player.counters?.castThisTurn || []).length >= 2;
  // Outlaws: Assassins, Mercenaries, Pirates, Rogues and Warlocks (Double Down, Discreet Retreat).
  if ((m = t.match(/^Whenever you cast (an|your first) outlaw spell( each turn)?$/i))) {
    if (event.type !== 'spell-cast' || event.controllerId !== me || !isOutlawLine(event.typeLine)) return false;
    return /^an$/i.test(m[1]) || (row.player.counters?.castThisTurn || []).filter(x => isOutlawLine(x.typeLine)).length === 1;
  }
  // The monarch: "Whenever you become the monarch" (Custodi Lich), "Whenever an opponent becomes the monarch" (Garland, Knights of the Black Rose).
  if ((m = t.match(/^Whenever (you|an opponent) becomes? the monarch$/i))) return event.type === 'becomes-monarch' && (/^you$/i.test(m[1]) ? event.playerId === me : event.playerId !== me);
  // "Whenever you play a card from exile" (Prosper, Klaw): the game casts from exile ('spell-cast' with fromZone) and plays lands from hand only.
  if (/^Whenever you play a card from exile$/i.test(t)) return event.type === 'spell-cast' && event.controllerId === me && event.fromZone === 'exile';
  return undefined;
}

/** Effect wordings that go with these triggers. Returns { effects, requirements } or null. `compile` is compileEffectText. */
export function compileB116C(c, sourceName, compile) {
  let m;
  // Canyon Vaulter / Reckless Velocitaur: "that Mount or Vehicle" is the permanent that was saddled or crewed (the event's card).
  if ((m = c.match(/^that (?:Mount or Vehicle|Mount|Vehicle) ((?:gets|gains) .+)$/i))) {
    const r = compile(`It ${m[1]}`, { sourceName });
    return r.supported && !r.requirements.length && r.effects.every(e => e.bind === 'eventCard') ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Harsh Mentor: "if it isn't a mana ability" is already true: the game only sends 'ability-activated' for abilities that are not mana abilities.
  if ((m = c.match(/^if it isn'?t a mana ability, (.+)$/i)) && !/\byou may pay\b/i.test(m[1])) {
    const r = compile(m[1], { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** Whole ability texts (nothing before them to say who "it" is): Thieving Amalgam's "its owner loses 2 life and you gain 2 life" (the owner of the creature that died). */
export function compileWholeB116C(text, compile) {
  let c;
  // Luminous Broodmoth: "return it to the battlefield under its owner's control with a flying counter on it": the two sentences it is made of.
  if ((c = String(text || '').trim().match(/^return it to the battlefield under its owner'?s control with an? ([a-z ]+?) counter on it\.?$/i))) {
    const a = compile("Return it to the battlefield under its owner's control."), b = compile(`Put a ${c[1]} counter on it.`);
    return a.supported && b.supported && !a.requirements.length && !b.requirements.length ? { effects: [...a.effects, ...b.effects] } : null;
  }
  const m = String(text || '').trim().match(/^its owner loses (\d+) life and you gain (\d+) life\.?$/i);
  return m ? { effects: [{ kind: 'b116C-owner-life', lose: Number(m[1]) }, { kind: 'life', scope: 'you', amount: Number(m[2]), deltaSign: 1 }] } : null;
}

/** Conditions: "you won" (a clash), "<Name> is in the command zone or on the battlefield" (Eminence). */
export function parseConditionB116C(t0) {
  const t = String(t0 || '').trim();
  if (/^you won$/i.test(t)) return { test: 'b116C-won' };
  if (/^[A-Z][\w',. -]* is in the command zone or on the battlefield$/.test(t)) return { test: 'b116C-eminence' };
  return null;
}
export function conditionHoldsB116C(game, controllerId, effect, bindings = {}, locate) {
  if (effect.test === 'b116C-won') return bindings.eventWon === true;
  if (effect.test === 'b116C-eminence') { const z = locate(game, bindings.sourceId)?.zone; return z === 'battlefield' || z === 'commandZone' || z === 'command'; }
  return undefined;
}

export function applyB116C(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b116C-evolved') {
    emit({ type: 'evolved', sourceId: bindings.sourceId, controllerId, definitionId: findAnyCard(game, bindings.sourceId)?.card?.definitionId });
    return true;
  }
  if (effect.kind === 'b116C-owner-life') {
    if (!bindings.eventOwner) { notes.push("The creature's owner is not known: nothing happens."); return true; }
    run([{ kind: 'life', scope: 'you', amount: effect.lose, deltaSign: -1, playerId: bindings.eventOwner }]);
    return true;
  }
  return false;
}

/**
 * Speed (Start your engines!): a player with no speed gets speed 1 as a permanent with the ability enters; it goes up by one (to 4)
 * once on each of that player's turns when an opponent loses life. Called for every event (triggers.js queueTriggers).
 */
export function speedHookB116C(game, event) {
  if (!event || !game?.players) return;
  if (event.type === 'enters-battlefield' && event.sourceId) {
    const hit = findAnyCard(game, event.sourceId), d = hit && game.cardDefinitions?.[hit.card.definitionId];
    if (!d || !/(?:^|\n)Start your engines!/.test(String(d.oracleText || ''))) return;
    const p = (game.players || []).find(q => q.playerId === (hit.card.controllerId || event.controllerId));
    if (p && !Number(p.speed || 0)) p.speed = 1;
    return;
  }
  if (['life-lost', 'damage-player', 'combat-damage-player'].includes(event.type) && Number(event.amount || 0) > 0 && event.playerId) {
    const turn = (game.players || []).find(q => q.playerId === game.activePlayerId);
    if (!turn || turn.playerId === event.playerId || !(Number(turn.speed || 0) > 0) || turn.speed >= 4) return;
    if (game.speedRaisedTurn?.[turn.playerId] === game.turnNumber) return;
    game.speedRaisedTurn = { ...(game.speedRaisedTurn || {}), [turn.playerId]: game.turnNumber };
    turn.speed = Math.min(4, Number(turn.speed) + 1);
  }
}

/**
 * For the rules audit (tools/rules-audit.mjs staticVerdict): static lines this batch reads (combat.js, rules.js):
 * "Max speed — This creature gets +1/+0 and has menace.", "Threshold — All Squirrels get +2/+2 as long as there are seven or more cards in your graveyard.",
 * "Hellbent — This creature can attack as though it didn't have defender as long as you have no cards in hand."
 */
const STATIC_COND = /^(?:there are \w+ or more cards in your graveyard|there are \w+ or more card types among cards in your graveyard|there are \w+ or more permanent cards in your graveyard|you control \w+ or more (?:artifacts|creatures|enchantments|lands)|you have no cards in hand)$/i;
const KW = '(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance)', KWS = `${KW}(?:(?:, and |, | and )${KW})*`;
export function staticAutoB116C(line) {
  const t = String(line || '').replace(/\([^()]*\)/g, '').trim();
  if (/^Max speed\s*[—-]\s*(?:Spells you cast cost \{1\} less to cast|You may cast this card from your graveyard)\.?$/i.test(t)) return true;   // b122C: casting.js (cost reduction at speed 4, graveyard cast permission at speed 4)
  if (/^Spells you cast but don'?t own cost \{1\} less to cast\.?$/i.test(t)) return true;   // b154B: Gonti, Canny Acquisitor (casting.js)
  if (staticAutoB126C(t)) return true;   // b126C: Prowl / Freerunning / Impending (casting.js)
  if (staticAutoB125C(t)) return true;   // b125C: "Battle Squadron's power and toughness are each equal to the number of creatures you control" (combat.js)
  if (staticAutoB123C(t)) return true;   // b123C: Raid / Morbid / Undergrowth cost lines (casting.js)
  if (staticAutoB171B(t)) return true;   // b171B: Corrupted cost line (casting.js)
  if (staticAutoB119C(t)) return true;   // b119C: Aura "Threshold — Enchanted creature gets an additional …"
  if (staticAutoB141A(t)) return true;   // b141A: "Sculptures you control can't attack or block" (rules.js)
  if (staticAutoB152B(t)) return true;   // b152B: "All Nightmares get +1/+1" (combat.js allAnthemB152B)
  if (staticAutoB117C(t)) return true;   // b117C: can't be blocked / can't attack or block unless / costs less if / can't cast unless / plain colour anthems
  if (new RegExp(`^Max speed — (?:This creature|~|[A-Z][^ ]*(?: [A-Z][^ ]*)*) (?:gets [+-]\\d+\\/[+-]\\d+(?: and has ${KWS})?|has ${KWS})\\.?$`).test(t)) return true;
  let m = t.match(/^(?:[A-Z][a-z]+(?: [a-z]+| \d+)? — )?(?:(?:All|Other) )?[A-Z][A-Za-z-]+?(?: creatures)?(?: you control)? get (?:an additional )?[+-]\d+\/[+-]\d+ as long as (.+?)\.?$/);
  // "get an additional +1/+1" sits on top of a plain anthem line the game doesn't read (Divine Sacrament): leave it by hand.
  // b117C: the plain line is read now (plainColorAnthemB117C), so the additional one can be automatic too.
  if (m && STATIC_COND.test(m[1]) && !/^(?:Other )?(?:Creatures|Enchanted|Equipped)\b/.test(t.replace(/^[A-Z][a-z]+(?: [a-z]+| \d+)? — /, ''))) return true;
  m = t.match(/^(?:[A-Z][a-z]+(?: [a-z]+| \d+)? — )?(?:This creature|~|[A-Z][^ ]*(?: [A-Z][^ ]*)*) can attack as though it didn'?t have defender as long as (.+?)\.?$/);
  return !!(m && STATIC_COND.test(m[1]));
}
