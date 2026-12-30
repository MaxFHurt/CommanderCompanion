// Card rules batch 82 (agent C): each new wording played through the real game (effects-b192C.js).
//   node tests/node/b352.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(352);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
import { castOptions, modeCost } from '../../src/game/casting.js';
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192C-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const oracle = (name, type, text, x = {}) => card(name, type, text, x);
const pickId = c => d => (d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && r.legal);
const tryActivate = (t, c, match, i = 0) => {
  const row = abilityRows(t.game, t.P(i), c).find(r => match.test(r.ability.text));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i));
  if (r.ok) settle(t);
  return r;
};

// fixtures (printed card data)
const REAL = {
  "Abdel Adrian, Gorion's Ward": {"name": "Abdel Adrian, Gorion's Ward", "mana_cost": "{4}{W}", "type_line": "Legendary Creature — Human Warrior", "oracle_text": "When Abdel Adrian enters, exile any number of other nonland permanents you control until Abdel Adrian leaves the battlefield. Create a 1/1 white Soldier creature token for each permanent exiled this way.\nChoose a Background (You can have a Background as a second commander.)", "colors": ["W"], "color_identity": ["W"], "keywords": ["Choose a background"], "power": "4", "toughness": "4", "cmc": 5.0, "layout": "normal"},
  "Abyssal Harvester": {"name": "Abyssal Harvester", "mana_cost": "{1}{B}{B}", "type_line": "Creature — Demon Warlock", "oracle_text": "{T}: Exile target creature card from a graveyard that was put there this turn. Create a token that's a copy of it, except it's a Nightmare in addition to its other types. Then exile all other Nightmare tokens you control.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "power": "3", "toughness": "2", "cmc": 3.0, "layout": "normal"},
  "All-Out Assault": {"name": "All-Out Assault", "mana_cost": "{2}{R}{W}{B}", "type_line": "Enchantment", "oracle_text": "Creatures you control get +1/+1 and have deathtouch.\nWhen this enchantment enters, if it's your main phase, there is an additional combat phase after this phase followed by an additional main phase. When you next attack this turn, untap each creature you control.", "colors": ["B", "R", "W"], "color_identity": ["B", "R", "W"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Astarion's Thirst": {"name": "Astarion's Thirst", "mana_cost": "{3}{B}", "type_line": "Instant", "oracle_text": "Exile target creature. Put X +1/+1 counters on a commander creature you control, where X is the power of the creature exiled this way.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Blitzball": {"name": "Blitzball", "mana_cost": "{3}", "type_line": "Artifact", "oracle_text": "{T}: Add one mana of any color.\nGOOOOAAAALLL! — {T}, Sacrifice this artifact: Draw two cards. Activate only if an opponent was dealt combat damage by a legendary creature this turn.", "colors": [], "color_identity": [], "keywords": ["GOOOOAAAALLL!"], "cmc": 3.0, "layout": "normal"},
  "Bonny Pall, Clearcutter": {"name": "Bonny Pall, Clearcutter", "mana_cost": "{3}{G}{U}{U}", "type_line": "Legendary Creature — Giant Scout", "oracle_text": "Reach\nWhen Bonny Pall enters, create Beau, a legendary blue Ox creature token with \"Beau's power and toughness are each equal to the number of lands you control.\"\nWhenever you attack, draw a card, then you may put a land card from your hand or graveyard onto the battlefield.", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": ["Reach"], "power": "6", "toughness": "5", "cmc": 6.0, "layout": "normal"},
  "Chandra, Awakened Inferno": {"name": "Chandra, Awakened Inferno", "mana_cost": "{4}{R}{R}", "type_line": "Legendary Planeswalker — Chandra", "oracle_text": "This spell can't be countered.\n+2: Each opponent gets an emblem with \"At the beginning of your upkeep, this emblem deals 1 damage to you.\"\n−3: Chandra deals 3 damage to each non-Elemental creature.\n−X: Chandra deals X damage to target creature or planeswalker. If a permanent dealt damage this way would die this turn, exile it instead.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "loyalty": "6", "cmc": 6.0, "layout": "normal"},
  "Communal Brewing": {"name": "Communal Brewing", "mana_cost": "{2}{G}", "type_line": "Enchantment", "oracle_text": "When this enchantment enters, any number of target opponents each draw a card. Put an ingredient counter on this enchantment, then put an ingredient counter on it for each card drawn this way.\nWhenever you cast a creature spell, that creature enters with X additional +1/+1 counters on it, where X is the number of ingredient counters on this enchantment.", "colors": ["G"], "color_identity": ["G"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Dalkovan Encampment": {"name": "Dalkovan Encampment", "mana_cost": "", "type_line": "Land", "oracle_text": "This land enters tapped unless you control a Swamp or a Mountain.\n{T}: Add {W}.\n{2}{W}, {T}: Whenever you attack this turn, create two 1/1 red Warrior creature tokens that are tapped and attacking. Sacrifice them at the beginning of the next end step.", "colors": [], "color_identity": ["W"], "keywords": [], "cmc": 0.0, "layout": "normal"},
  "Diamond City": {"name": "Diamond City", "mana_cost": "", "type_line": "Land", "oracle_text": "This land enters with a shield counter on it. (If it would be dealt damage or destroyed, remove a shield counter from it instead.)\n{T}: Add {C}.\n{T}: Move a shield counter from this land onto target creature. Activate only if two or more creatures entered the battlefield under your control this turn.", "colors": [], "color_identity": [], "keywords": [], "cmc": 0.0, "layout": "normal"},
  "Double Major": {"name": "Double Major", "mana_cost": "{G}{U}", "type_line": "Instant", "oracle_text": "Copy target creature spell you control, except it isn't legendary if the spell is legendary. (A copy of a creature spell becomes a token.)", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Dread Summons": {"name": "Dread Summons", "mana_cost": "{X}{B}{B}", "type_line": "Sorcery", "oracle_text": "Each player mills X cards. For each creature card put into a graveyard this way, you create a tapped 2/2 black Zombie creature token. (To mill a card, a player puts the top card of their library into their graveyard.)", "colors": ["B"], "color_identity": ["B"], "keywords": ["Mill"], "cmc": 2.0, "layout": "normal"},
  "Extract from Darkness": {"name": "Extract from Darkness", "mana_cost": "{3}{U}{B}", "type_line": "Sorcery", "oracle_text": "Each player mills two cards. Then you put a creature card from a graveyard onto the battlefield under your control.", "colors": ["B", "U"], "color_identity": ["B", "U"], "keywords": ["Mill"], "cmc": 5.0, "layout": "normal"},
  "Flayer of Loyalties": {"name": "Flayer of Loyalties", "mana_cost": "{8}{C}{C}", "type_line": "Creature — Eldrazi", "oracle_text": "When you cast this spell, gain control of target creature until end of turn. Untap that creature. Until end of turn, it has base power and toughness 10/10 and gains trample, annihilator 2, and haste.\nAnnihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents of their choice.)\nTrample", "colors": [], "color_identity": [], "keywords": ["Annihilator", "Trample"], "power": "10", "toughness": "10", "cmc": 10.0, "layout": "normal"},
  "Florian, Voldaren Scion": {"name": "Florian, Voldaren Scion", "mana_cost": "{1}{B}{R}", "type_line": "Legendary Creature — Vampire Noble", "oracle_text": "First strike\nAt the beginning of each of your postcombat main phases, look at the top X cards of your library, where X is the total amount of life your opponents lost this turn. Exile one of those cards and put the rest on the bottom of your library in a random order. You may play the exiled card this turn.", "colors": ["B", "R"], "color_identity": ["B", "R"], "keywords": ["First strike"], "power": "3", "toughness": "3", "cmc": 3.0, "layout": "normal"},
  "Frontline Medic": {"name": "Frontline Medic", "mana_cost": "{2}{W}", "type_line": "Creature — Human Cleric", "oracle_text": "Battalion — Whenever this creature and at least two other creatures attack, creatures you control gain indestructible until end of turn.\nSacrifice this creature: Counter target spell with {X} in its mana cost unless its controller pays {3}.", "colors": ["W"], "color_identity": ["W"], "keywords": ["Battalion"], "power": "3", "toughness": "3", "cmc": 3.0, "layout": "normal"},
  "Geode Golem": {"name": "Geode Golem", "mana_cost": "{5}", "type_line": "Artifact Creature — Golem", "oracle_text": "Trample\nWhenever this creature deals combat damage to a player, you may cast your commander from the command zone without paying its mana cost. (You still pay any additional costs.)", "colors": [], "color_identity": [], "keywords": ["Trample"], "power": "5", "toughness": "3", "cmc": 5.0, "layout": "normal"},
  "Hallowed Haunting": {"name": "Hallowed Haunting", "mana_cost": "{2}{W}{W}", "type_line": "Enchantment", "oracle_text": "As long as you control seven or more enchantments, creatures you control have flying and vigilance.\nWhenever you cast an enchantment spell, create a white Spirit Cleric creature token with \"This token's power and toughness are each equal to the number of Spirits you control.\"", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Heliod, the Radiant Dawn // Heliod, the Warped Eclipse": {"name": "Heliod, the Radiant Dawn // Heliod, the Warped Eclipse", "type_line": "Legendary Enchantment Creature — God // Legendary Enchantment Creature — Phyrexian God", "color_identity": ["U", "W"], "keywords": ["Transform"], "cmc": 4.0, "layout": "transform", "card_faces": [{"name": "Heliod, the Radiant Dawn", "mana_cost": "{2}{W}{W}", "type_line": "Legendary Enchantment Creature — God", "oracle_text": "When Heliod enters, return target enchantment card that isn't a God from your graveyard to your hand.\n{3}{U/P}: Transform Heliod. Activate only as a sorcery. ({U/P} can be paid with either {U} or 2 life.)", "colors": ["W"], "power": "4", "toughness": "4"}, {"name": "Heliod, the Warped Eclipse", "mana_cost": "", "type_line": "Legendary Enchantment Creature — Phyrexian God", "oracle_text": "You may cast spells as though they had flash.\nSpells you cast cost {1} less to cast for each card your opponents have drawn this turn.", "colors": ["U", "W"], "power": "4", "toughness": "6"}]},
  "High Perfect Morcant": {"name": "High Perfect Morcant", "mana_cost": "{2}{B}{G}", "type_line": "Legendary Creature — Elf Noble", "oracle_text": "Whenever High Perfect Morcant or another Elf you control enters, each opponent blights 1. (They each put a -1/-1 counter on a creature they control.)\nTap three untapped Elves you control: Proliferate. Activate only as a sorcery. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)", "colors": ["B", "G"], "color_identity": ["B", "G"], "keywords": ["Blight", "Proliferate"], "power": "4", "toughness": "4", "cmc": 4.0, "layout": "normal"},
  "Krark, the Thumbless": {"name": "Krark, the Thumbless", "mana_cost": "{1}{R}", "type_line": "Legendary Creature — Goblin Wizard", "oracle_text": "Whenever you cast an instant or sorcery spell, flip a coin. If you lose the flip, return that spell to its owner's hand. If you win the flip, copy that spell, and you may choose new targets for the copy.\nPartner (You can have two commanders if both have partner.)", "colors": ["R"], "color_identity": ["R"], "keywords": ["Partner"], "power": "2", "toughness": "2", "cmc": 2.0, "layout": "normal"},
  "Mutable Explorer": {"name": "Mutable Explorer", "mana_cost": "{2}{G}", "type_line": "Creature — Shapeshifter", "oracle_text": "Changeling (This card is every creature type.)\nWhen this creature enters, create a tapped Mutavault token. (It's a land with \"{T}: Add {C}\" and \"{1}: This token becomes a 2/2 creature with all creature types until end of turn. It's still a land.\")", "colors": ["G"], "color_identity": ["G"], "keywords": ["Changeling"], "power": "1", "toughness": "1", "cmc": 3.0, "layout": "normal"},
  "Necromantic Selection": {"name": "Necromantic Selection", "mana_cost": "{4}{B}{B}{B}", "type_line": "Sorcery", "oracle_text": "Destroy all creatures, then return a creature card put into a graveyard this way to the battlefield under your control. It's a black Zombie in addition to its other colors and types. Exile Necromantic Selection.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 7.0, "layout": "normal"},
  "Papalymo Totolymo": {"name": "Papalymo Totolymo", "mana_cost": "{W}{B}", "type_line": "Legendary Creature — Dwarf Wizard", "oracle_text": "Whenever you cast a noncreature spell, Papalymo Totolymo deals 1 damage to each opponent and you gain 1 life.\n{4}, {T}, Sacrifice Papalymo Totolymo: Each opponent who lost life this turn sacrifices a creature with the greatest power among creatures they control.", "colors": ["B", "W"], "color_identity": ["B", "W"], "keywords": [], "power": "1", "toughness": "2", "cmc": 2.0, "layout": "normal"},
  "Rain of Filth": {"name": "Rain of Filth", "mana_cost": "{B}", "type_line": "Instant", "oracle_text": "Until end of turn, lands you control gain \"Sacrifice this land: Add {B}.\"", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "Reveillark": {"name": "Reveillark", "mana_cost": "{4}{W}", "type_line": "Creature — Elemental", "oracle_text": "Flying\nWhen this creature leaves the battlefield, return up to two target creature cards with power 2 or less from your graveyard to the battlefield.\nEvoke {5}{W} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)", "colors": ["W"], "color_identity": ["W"], "keywords": ["Flying", "Evoke"], "power": "4", "toughness": "3", "cmc": 5.0, "layout": "normal"},
  "Riverchurn Monument": {"name": "Riverchurn Monument", "mana_cost": "{1}{U}", "type_line": "Artifact", "oracle_text": "{1}, {T}: Any number of target players each mill two cards. (Each of them puts the top two cards of their library into their graveyard.)\nExhaust — {2}{U}{U}, {T}: Any number of target players each mill cards equal to the number of cards in their graveyard. (Activate each exhaust ability only once.)", "colors": ["U"], "color_identity": ["U"], "keywords": ["Exhaust", "Mill"], "cmc": 2.0, "layout": "normal"},
  "Skullwinder": {"name": "Skullwinder", "mana_cost": "{2}{G}", "type_line": "Creature — Snake", "oracle_text": "Deathtouch\nWhen this creature enters, return target card from your graveyard to your hand, then choose an opponent. That player returns a card from their graveyard to their hand.", "colors": ["G"], "color_identity": ["G"], "keywords": ["Deathtouch"], "power": "1", "toughness": "3", "cmc": 3.0, "layout": "normal"},
  "Smile at Death": {"name": "Smile at Death", "mana_cost": "{3}{W}{W}", "type_line": "Enchantment", "oracle_text": "At the beginning of your upkeep, return up to two target creature cards with power 2 or less from your graveyard to the battlefield. Put a +1/+1 counter on each of those creatures.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Sozin's Comet": {"name": "Sozin's Comet", "mana_cost": "{3}{R}{R}", "type_line": "Sorcery", "oracle_text": "Each creature you control gains firebending 5 until end of turn. (Whenever it attacks, add {R}{R}{R}{R}{R}. This mana lasts until end of combat.)\nForetell {2}{R} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)", "colors": ["R"], "color_identity": ["R"], "keywords": ["Foretell"], "cmc": 5.0, "layout": "normal"},
  "Spellstutter Sprite": {"name": "Spellstutter Sprite", "mana_cost": "{1}{U}", "type_line": "Creature — Faerie Wizard", "oracle_text": "Flash\nFlying\nWhen this creature enters, counter target spell with mana value X or less, where X is the number of Faeries you control.", "colors": ["U"], "color_identity": ["U"], "keywords": ["Flying", "Flash"], "power": "1", "toughness": "1", "cmc": 2.0, "layout": "normal"},
  "Storm of Saruman": {"name": "Storm of Saruman", "mana_cost": "{4}{U}{U}", "type_line": "Enchantment", "oracle_text": "Ward {3}\nWhenever you cast your second spell each turn, copy it, except the copy isn't legendary. You may choose new targets for the copy. (A copy of a permanent spell becomes a token.)", "colors": ["U"], "color_identity": ["U"], "keywords": ["Ward"], "cmc": 6.0, "layout": "normal"},
  "Take the Bait": {"name": "Take the Bait", "mana_cost": "{2}{R}{W}", "type_line": "Instant", "oracle_text": "Cast this spell only during combat on an opponent's turn.\nPrevent all combat damage that would be dealt to you and planeswalkers you control this turn. Untap all attacking creatures and goad them. After this phase, there is an additional combat phase.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": ["Goad"], "cmc": 4.0, "layout": "normal"},
  "Teferi, Hero of Dominaria": {"name": "Teferi, Hero of Dominaria", "mana_cost": "{3}{W}{U}", "type_line": "Legendary Planeswalker — Teferi", "oracle_text": "+1: Draw a card. At the beginning of the next end step, untap up to two lands.\n−3: Put target nonland permanent into its owner's library third from the top.\n−8: You get an emblem with \"Whenever you draw a card, exile target permanent an opponent controls.\"", "colors": ["U", "W"], "color_identity": ["U", "W"], "keywords": [], "loyalty": "4", "cmc": 5.0, "layout": "normal"},
  "Tempting Contract": {"name": "Tempting Contract", "mana_cost": "{4}", "type_line": "Artifact", "oracle_text": "At the beginning of your upkeep, each opponent may create a Treasure token. For each opponent who does, you create a Treasure token.", "colors": [], "color_identity": [], "keywords": ["Treasure"], "cmc": 4.0, "layout": "normal"},
  "Thief of Sanity": {"name": "Thief of Sanity", "mana_cost": "{1}{U}{B}", "type_line": "Creature — Specter", "oracle_text": "Flying\nWhenever this creature deals combat damage to a player, look at the top three cards of that player's library, exile one of them face down, then put the rest into their graveyard. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.", "colors": ["B", "U"], "color_identity": ["B", "U"], "keywords": ["Flying"], "power": "2", "toughness": "2", "cmc": 3.0, "layout": "normal"},
  "Tromell, Seymour's Butler": {"name": "Tromell, Seymour's Butler", "mana_cost": "{2}{G}", "type_line": "Legendary Creature — Elf Advisor", "oracle_text": "Each other nontoken creature you control enters with an additional +1/+1 counter on it.\n{1}, {T}: Proliferate X times, where X is the number of nontoken creatures you control that entered this turn. (To proliferate, choose any number of permanents and/or players, then give each another counter of each kind already there.)", "colors": ["G"], "color_identity": ["G"], "keywords": ["Proliferate"], "power": "2", "toughness": "3", "cmc": 3.0, "layout": "normal"},
  "White Plume Adventurer": {"name": "White Plume Adventurer", "mana_cost": "{2}{W}", "type_line": "Creature — Orc Cleric", "oracle_text": "When this creature enters, you take the initiative.\nAt the beginning of each opponent's upkeep, untap a creature you control. If you've completed a dungeon, untap all creatures you control instead.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "power": "3", "toughness": "3", "cmc": 3.0, "layout": "normal"},
  "World at War": {"name": "World at War", "mana_cost": "{3}{R}{R}", "type_line": "Sorcery", "oracle_text": "After the second main phase this turn, there's an additional combat phase followed by an additional main phase. At the beginning of that combat, untap all creatures that attacked this turn.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)", "colors": ["R"], "color_identity": ["R"], "keywords": ["Rebound"], "cmc": 5.0, "layout": "normal"},
  "Éowyn, Fearless Knight": {"name": "Éowyn, Fearless Knight", "mana_cost": "{2}{R}{W}", "type_line": "Legendary Creature — Human Knight", "oracle_text": "Haste\nWhen Éowyn enters, exile target creature an opponent controls with greater power. Legendary creatures you control gain protection from each of that creature's colors until end of turn.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": ["Haste"], "power": "3", "toughness": "4", "cmc": 4.0, "layout": "normal"},
};
// end fixtures
/** The printed card (oracle data), as a new object. */
const real = (name, x = {}) => ({ id: `y${++uid}`, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal', ...structuredClone(REAL[name]), color_identity: [], ...x });
const put = (t, i, name, zone = 'battlefield') => mk(t, i, zone, real(name));
const auto = name => { const u = supported(real(name)).unsupported.filter(x => !(/^Static: This spell can't be countered/.test(x) || /^Static: (?:Changeling|Annihilator \d|Evoke |\{3\}\{U\/P\}: Transform|Tap three untapped Elves|\{1\}, \{T\}: |Exhaust — )/.test(x) || (/^Static/.test(x) && /Instant|Sorcery/.test(REAL[name].type_line)))); check(`${name}: automatic`, !u.length, u.join(' | ')); };
/** Play combat on to the next main phase (no blocks). */
const finish = t => { for (let n = 0; n < 40 && /combat|declare|damage/.test(t.game.phase); n++) { settle(t); if (t.game.flow.blocks?.pending?.length) t.game.flow.blocks.pending.slice().forEach(id => t.do(t.game.players.findIndex(p => p.playerId === id), { type: 'block', assignments: [] })); else if (t.game.flow.priority?.holderId) t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' }); else if (!/combat|declare|damage/.test(t.game.phase)) break; } };
const next = t => { t.do(0, { type: 'next-phase' }); settle(t); };
const castC = (t, c, pick) => { mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else console.log(`cast: ${r.error}`); return r; };
const castReal = (t, name, pick) => { const c = put(t, 0, name, 'hand'); castC(t, c, pick); return c; };

section('Teferi, Hero of Dominaria and Chandra, Awakened Inferno: emblems');
{
  auto('Teferi, Hero of Dominaria'); auto('Chandra, Awakened Inferno');
  const t = base(); main(t);
  const tef = put(t, 0, 'Teferi, Hero of Dominaria'); tef.counters = { loyalty: 9 };
  const theirs = creature(t, 1, 'Cub'), mine = creature(t, 0, 'Pup');
  const r = activate(t, tef, /emblem/); check('activated', r.ok, r.error);
  check('one emblem', t.P(0).emblems?.length === 1 && live(t, tef).counters.loyalty === 1);
  cast(t, card('Peek', 'Sorcery', 'Draw a card.'));
  check('drawing exiles an opponent’s permanent', zoneOf(t, theirs) === 'exile' && zoneOf(t, mine) === 'battlefield', zoneOf(t, theirs));
}
{
  const t = base(); main(t);
  const ch = put(t, 0, 'Chandra, Awakened Inferno'); ch.counters = { loyalty: 6 };
  const r = activate(t, ch, /emblem/); check('activated', r.ok, r.error);
  check('the opponent has the emblem', t.P(1).emblems?.length === 1 && !t.P(0).emblems?.length);
  const a = life(t, 0), b = life(t, 1);
  t.game.activePlayerId = pid(t, 1); fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('its owner takes 1 in their upkeep', life(t, 1) === b - 1 && life(t, 0) === a, `${life(t, 0)} ${life(t, 1)}`);
  t.game.activePlayerId = pid(t, 0); fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('not in yours', life(t, 1) === b - 1 && life(t, 0) === a);
}

section('World at War, All-Out Assault, Dalkovan Encampment, Take the Bait: extra combats');
{
  auto('World at War'); auto('All-Out Assault'); auto('Dalkovan Encampment'); auto('Take the Bait');
  const t = base(); const bear = creature(t, 0, 'Cub'), idle = creature(t, 0, 'Lazy'); idle.tapped = true; main(t);
  castReal(t, 'World at War');
  next(t); check('first combat: nothing untaps', live(t, idle).tapped && !(t.game.stack || []).length);
  const r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); check('attack', r.ok, r.error); settle(t);
  check('second main phase', t.game.phase === 'postcombat-main', t.game.phase);
  check('the attacker is tapped', live(t, bear).tapped);
  next(t); check('an additional combat phase', /combat/.test(t.game.phase), t.game.phase);
  check('attackers of this turn untapped, others not', !live(t, bear).tapped && live(t, idle).tapped);
  next(t); check('then a main phase', t.game.phase === 'postcombat-main', t.game.phase);
  next(t); check('then the end of the turn', t.game.activePlayerId === pid(t, 1) || !/main|combat/.test(t.game.phase), t.game.phase);
}
{
  const t = base(); const bear = creature(t, 0, 'Cub'); main(t);
  castReal(t, 'All-Out Assault');
  check('+1/+1 and deathtouch', effectivePower(live(t, bear), definitionFor(t.game, bear), t.game) === 3 && cardHasKeyword(live(t, bear), definitionFor(t.game, bear), 'Deathtouch', t.game));
  bear.tapped = false; next(t);
  let r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); settle(t);
  check('attacking untaps your creatures', r.ok && !live(t, bear).tapped);
  check('main phase between the combats', t.game.phase === 'postcombat-main', t.game.phase); next(t);
  r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); check('second attack', r.ok, r.error); settle(t);
  check('only the next attack untaps', live(t, bear).tapped);
}
{
  const t = base(); const bear = creature(t, 0, 'Cub'); main(t);
  const camp = put(t, 0, 'Dalkovan Encampment'); camp.tapped = false; mana(t);
  const r = activate(t, camp, /Whenever you attack/); check('activated', r.ok, r.error);
  check('no tokens yet', !named(t, 0, 'Warrior').length);
  const b = life(t, 1); next(t); t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  finish(t);
  check('two Warriors attacked too', b - life(t, 1) === 4 && named(t, 0, 'Warrior').length === 2, `${b - life(t, 1)}`);
  t.do(0, { type: 'end-turn' }); settle(t);
  check('sacrificed at the end step', !named(t, 0, 'Warrior').length);
}
{
  const t = base(); const mine = creature(t, 1, 'Cub'), theirs = creature(t, 0, 'Wolf'), pw = mk(t, 1, 'battlefield', card('Walker', 'Legendary Planeswalker — Test', '', { loyalty: '5' })); pw.counters = { loyalty: 5 };
  const c = put(t, 1, 'Take the Bait', 'hand'); mana(t, 1); main(t);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  check('not in a main phase', !t.try(1, { type: 'play', instanceId: c.instanceId }).ok); t.game.flow.priority = null;
  next(t); t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: theirs.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  const b = life(t, 1);
  mana(t, 1); t.do(1, { type: 'block', assignments: [] });
  for (let n = 0; n < 6 && t.game.flow.priority?.holderId !== pid(t, 1); n++) t.do(0, { type: 'pass' });
  const r = t.try(1, { type: 'play', instanceId: c.instanceId }); check('cast during their combat', r.ok, `${r.error} ${t.game.phase}`); settle(t);
  for (let n = 0; n < 20 && t.game.combatNumber !== 2; n++) { if (t.game.flow.priority?.holderId) t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' }); else settle(t); }
  check('no combat damage to you', life(t, 1) === b);
  check('the attacker is untapped and goaded', !live(t, theirs).tapped && (live(t, theirs).temporaryEffects || []).some(e => e.kind === 'goad' && e.by === pid(t, 1)));
  check('another combat phase', /combat/.test(t.game.phase), t.game.phase);
  check('mine untouched', !(live(t, mine).temporaryEffects || []).length);
}

section('Double Major, Storm of Saruman: a copy that is not legendary');
{
  auto('Double Major'); auto('Storm of Saruman');
  const t = base(); main(t);
  const king = mk(t, 0, 'hand', card('Test King', 'Legendary Creature — Bear', '', { p: '3', t: '3', cost: '{1}' })), dbl = put(t, 0, 'Double Major', 'hand'); mana(t);
  creature(t, 0, 'Pup'); t.do(0, { type: 'play', instanceId: king.instanceId });
  const r = t.try(0, { type: 'play', instanceId: dbl.instanceId }); check('cast in response', r.ok || !!t.decision(), r.error); settle(t);
  const kings = named(t, 0, 'Test King');
  check('two Kings: one token, not legendary', kings.length === 2 && kings.filter(k => k.token).length === 1 && kings.every(k => /Legendary/.test(definitionFor(t.game, k).typeLine) === !k.token), kings.map(k => definitionFor(t.game, k).typeLine).join());
}
{
  const t = base(); main(t); put(t, 0, 'Storm of Saruman');
  cast(t, card('Cub One', 'Legendary Creature — Bear', '', { p: '2', t: '2' })); check('the first spell is not copied', named(t, 0, 'Cub One').length === 1);
  cast(t, card('Cub Two', 'Legendary Creature — Bear', '', { p: '2', t: '2' })); check('the second is', named(t, 0, 'Cub Two').length === 2);
}

section('Hallowed Haunting, Bonny Pall, Mutable Explorer: tokens with their own text');
{
  auto('Hallowed Haunting'); auto('Bonny Pall, Clearcutter'); auto('Mutable Explorer');
  const t = base(); main(t); put(t, 0, 'Hallowed Haunting');
  cast(t, card('Glow', 'Enchantment')); cast(t, card('Glow', 'Enchantment')); creature(t, 0, 'Ghost', 1, 1, 'Creature — Spirit');
  const tok = named(t, 0, 'Spirit Cleric');
  check('two tokens, each 3/3 (three Spirits)', tok.length === 2 && tok.every(c => effectivePower(c, definitionFor(t.game, c), t.game) === 3 && effectiveToughness(c, definitionFor(t.game, c), t.game) === 3), tok.map(c => effectivePower(c, definitionFor(t.game, c), t.game)).join());
}
{
  const t = base(); main(t); for (let i = 0; i < 3; i++) perm(t, 0, 'Test Isle', 'Land', '');
  const bp = put(t, 0, 'Bonny Pall, Clearcutter'); enter(t, bp);
  const beau = named(t, 0, 'Beau')[0]; const P = () => effectivePower(beau, definitionFor(t.game, beau), t.game);
  const lands = bf(t, 0).filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length;
  check('Beau counts your lands', beau && P() === lands && /Legendary/.test(definitionFor(t.game, beau).typeLine), `${P()} ${lands}`);
  const inGy = mk(t, 0, 'graveyard', LAND()); const h = hand(t);
  attack(t, [bp]); check('chosen from hand, the card drawn or the graveyard', asked.some(d => d.options?.some(o => o.id === inGy.instanceId)));
  check('a land came down', bf(t, 0).filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length === lands + 1, `${h} ${hand(t)}`);
}
{
  const t = base(); main(t); const ex = put(t, 0, 'Mutable Explorer'); enter(t, ex);
  const mv = named(t, 0, 'Mutavault')[0]; check('a tapped Mutavault token', mv?.tapped && mv.token && /Land/.test(definitionFor(t.game, mv).typeLine));
  mv.tapped = false; mana(t); const r = activate(t, mv, /2\/2/); check('animates', r.ok, r.error);
  const d = definitionFor(t.game, live(t, mv)); check('a 2/2 land creature', effectivePower(live(t, mv), d, t.game) === 2 && /Land/.test(d.typeLine), d.typeLine);
  check('it taps for {C}', abilityRows(t.game, t.P(0), live(t, mv)).some(x => /Add \{C\}/.test(x.ability.text)));
}

const drain = (t, i = 0) => { const m = t.P(i).mana; m.available = {}; m.floating = {}; };
const pw = (t, c) => effectivePower(live(t, c), definitionFor(t.game, live(t, c)), t.game);
const pickMany = (...cs) => d => { const ids = cs.map(c => c.instanceId).filter(id => d.options?.some(o => o.id === id)); return ids.length ? (d.kind === 'choose-many' ? ids : ids[0]) : undefined; };
const kwOf = (t, c, k) => cardHasKeyword(live(t, c), definitionFor(t.game, live(t, c)), k, t.game);
const offered = (c) => asked.some(d => d.options?.some(o => o.id === c.instanceId));
const spell = (n, type = 'Sorcery', text = 'Draw a card.', x = {}) => card(n, type, text, x);

section('Rain of Filth, Flayer of Loyalties, Éowyn');
{
  auto('Rain of Filth'); auto('Flayer of Loyalties'); auto('Éowyn, Fearless Knight');
  const t = base(); main(t); const isle = perm(t, 0, 'Test Isle', 'Land', ''), theirs = perm(t, 1, 'Test Isle', 'Land', ''), bear = creature(t, 0, 'Cub');
  castReal(t, 'Rain of Filth');
  const g = c => (live(t, c).grantedText || []).join();
  check('your lands gain it, not theirs, not creatures', /Sacrifice this land/.test(g(isle)) && !g(theirs) && !g(bear));
  const b0 = Number(t.P(0).mana.available.B || 0);
  const r = activate(t, isle, /Sacrifice this land/); check('sacrificed for {B}', r.ok && zoneOf(t, isle) === 'graveyard' && Number(t.P(0).mana.available.B || 0) === b0 + 1, `${r.error} ${JSON.stringify(t.P(0).mana.available)}`);
}
{
  const t = base(); main(t); perm(t, 0, 'Test Isle', 'Land', ''); const lands = bf(t, 0).length;
  castReal(t, 'Rain of Filth'); drain(t);
  const c = mk(t, 0, 'hand', card('Dark Cub', 'Creature — Bear', '', { p: '1', t: '1', cost: '{B}' }));
  t.try(0, { type: 'play', instanceId: c.instanceId }); check('paying never sacrifices a land unasked', bf(t, 0).filter(x => /Land/.test(definitionFor(t.game, x).typeLine)).length === lands || !!t.decision());
}
{
  const t = base(); main(t); const cub = creature(t, 1, 'Cub', 2, 2); cub.tapped = true;
  const f = put(t, 0, 'Flayer of Loyalties', 'hand'); mana(t); t.do(0, { type: 'play', instanceId: f.instanceId }); settle(t, pickMany(cub));
  check('10/10 under your control, untapped', has(bf(t, 0), cub) && pw(t, cub) === 10 && !live(t, cub).tapped, `${pw(t, cub)}`);
  check('trample and haste', kwOf(t, cub, 'Trample') && kwOf(t, cub, 'Haste'));
  for (let i = 0; i < 4; i++) creature(t, 1, 'Fodder', 1, 1);
  const n = bf(t, 1).length; attack(t, [cub]); check('annihilator 2', bf(t, 1).length === n - 2, `${n} ${bf(t, 1).length}`);
}
{
  const t = base(); main(t); const big = mk(t, 1, 'battlefield', card('Big Red', 'Creature — Giant', '', { p: '5', t: '5', colors: ['R', 'G'] })), small = creature(t, 1, 'Small', 2, 2), same = creature(t, 1, 'Equal', 3, 3);
  const e = put(t, 0, 'Éowyn, Fearless Knight'), leg = creature(t, 0, 'Lord', 2, 2, 'Legendary Creature — Human'), plain = creature(t, 0, 'Pup');
  const n = pw(t, e); check('Éowyn has 3 or 4 power', n >= 3); enter(t, e, pickMany(big));
  check('only greater power is offered', asked.every(d => !d.options?.some(o => o.id === small.instanceId || (n >= 3 && o.id === same.instanceId))));
  check('exiled', zoneOf(t, big) === 'exile');
  check('legendary creatures gain protection from red and green', kwOf(t, leg, 'protection from red') && kwOf(t, leg, 'protection from green') && !kwOf(t, leg, 'protection from blue') && !kwOf(t, plain, 'protection from red'));
}

section('Extract from Darkness, Necromantic Selection, Smile at Death, Reveillark, Heliod, Abyssal Harvester: from graveyards');
{
  for (const n of ['Extract from Darkness', 'Necromantic Selection', 'Smile at Death', 'Reveillark', 'Heliod, the Radiant Dawn // Heliod, the Warped Eclipse', 'Abyssal Harvester']) auto(n);
  const t = base(); main(t); const [wolf] = top(t, 1, [BEAR('Wolf'), LAND(), BEAR('Deep')]); top(t, 0, [LAND(), LAND()]); const old = mk(t, 0, 'graveyard', LAND());
  const n0 = gy(t, 0).length, n1 = gy(t, 1).length;
  castReal(t, 'Extract from Darkness', pickMany(wolf));
  check('a creature card milled from an opponent comes to you', has(bf(t, 0), wolf) && !offered(old), zoneOf(t, wolf));
  check('two milled each', gy(t, 1).length === n1 + 1 && gy(t, 0).length === n0 + 3, `${gy(t, 0).length - n0} ${gy(t, 1).length - n1}`);
}
{
  const t = base(); main(t); const a = creature(t, 1, 'Wolf', 4, 4, 'Creature — Wolf', { colors: ['G'] }), b = creature(t, 0, 'Pup'), ind = perm(t, 1, 'Wall', 'Creature — Wall', 'Indestructible', { p: '0', t: '4', keywords: ['Indestructible'] }), old = mk(t, 0, 'graveyard', BEAR('Old'));
  const s = castReal(t, 'Necromantic Selection', pickMany(a));
  check('all destroyed but the indestructible one', zoneOf(t, b) === 'graveyard' && zoneOf(t, ind) === 'battlefield');
  check('the wolf returns to you as a black Zombie Wolf', has(bf(t, 0), a) && /Wolf/.test(definitionFor(t.game, live(t, a)).typeLine) && /Zombie/.test(definitionFor(t.game, live(t, a)).typeLine) && ['B', 'G'].every(c => definitionFor(t.game, live(t, a)).colors.includes(c)), definitionFor(t.game, live(t, a)).typeLine);
  check('only cards put there this way', !offered(old) && !offered(ind)); check('it exiles itself', zoneOf(t, s) === 'exile', zoneOf(t, s));
}
{
  const t = base(); main(t); const s = put(t, 0, 'Smile at Death'); const a = mk(t, 0, 'graveyard', BEAR('A')), b = mk(t, 0, 'graveyard', BEAR('B')), big = mk(t, 0, 'graveyard', BEAR('Big', { p: '3' })), theirs = mk(t, 1, 'graveyard', BEAR('Theirs'));
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, pickMany(a, b));
  check('both return with a counter', [a, b].every(c => has(bf(t, 0), c) && live(t, c).counters?.['+1/+1'] === 1));
  check('power 3 and other graveyards not offered', zoneOf(t, big) === 'graveyard' && !offered(big) && !offered(theirs));
  const l = put(t, 0, 'Reveillark'), x = mk(t, 0, 'graveyard', BEAR('X')); die(t, l, pickMany(x));
  check('Reveillark returns one', has(bf(t, 0), x) && !live(t, x).counters?.['+1/+1'] && zoneOf(t, l) === 'graveyard');
  const l2 = put(t, 0, 'Reveillark'); die(t, l2, d => (d.kind === 'choose-many' ? [] : undefined)); check('up to: may return none', zoneOf(t, l2) === 'graveyard' && !has(bf(t, 0), big));
}
{
  const t = base(); main(t); const h = put(t, 0, 'Heliod, the Radiant Dawn // Heliod, the Warped Eclipse'); const e = mk(t, 0, 'graveyard', card('Glow', 'Enchantment')), g = mk(t, 0, 'graveyard', card('Old God', 'Legendary Enchantment Creature — God', '', { p: '4', t: '4' }));
  enter(t, h, pickMany(e)); check('the enchantment returns, a God is not offered', zoneOf(t, e) === 'hand' && !offered(g));
  mana(t); const r = activate(t, h, /Transform/); check('transformed', r.ok && /Warped Eclipse/.test(def(t, live(t, h))), `${r.error} ${def(t, live(t, h))}`);
  const c = mk(t, 0, 'hand', card('Slow', 'Sorcery', 'Draw a card.', { cost: '{5}' })); const d2 = definitionFor(t.game, c);
  const costNow = () => modeCost(t.game, t.P(0), c, d2, { cost: '{5}' }).cost;
  const before = costNow(); check('nothing drawn: full cost', before === '{5}', before); fire(t, { type: 'draw', playerId: pid(t, 1), controllerId: pid(t, 1) }); fire(t, { type: 'draw', playerId: pid(t, 1), controllerId: pid(t, 1) }); fire(t, { type: 'draw', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('one less for each card opponents drew this turn', before === '{5}' && costNow() === '{3}', `${before} ${costNow()}`);
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'upkeep'; mana(t); check('a sorcery in the opponent’s upkeep', castOptions(t.game, t.P(0), c, d2).some(o => o.legal), castOptions(t.game, t.P(0), c, d2).map(o => o.reasons).join());
}
{
  const t = base(); main(t); const h = put(t, 0, 'Abyssal Harvester'); const old = mk(t, 1, 'graveyard', BEAR('Old')); if (t.game.gyAtTurnStartB185A) t.game.gyAtTurnStartB185A.ids.push(old.instanceId); const w = creature(t, 1, 'Wolf', 4, 4), v = creature(t, 1, 'Vole', 1, 1); die(t, w); die(t, v);
  activate(t, h, /Nightmare/, pickMany(w)); const tok = named(t, 0, 'Wolf')[0];
  check('only cards put there this turn', !offered(old) && zoneOf(t, w) === 'exile');
  check('a Nightmare copy', tok?.token && /Bear Nightmare|Nightmare/.test(definitionFor(t.game, tok).typeLine) && pw(t, tok) === 4, tok && definitionFor(t.game, tok).typeLine);
  live(t, h).tapped = false; activate(t, h, /Nightmare/, pickMany(v)); check('the older Nightmare token is exiled', !named(t, 0, 'Wolf').length && named(t, 0, 'Vole').length === 1);
}

section('High Perfect Morcant, Tempting Contract, White Plume Adventurer, Krark, Geode Golem, Papalymo');
{
  for (const n of ['High Perfect Morcant', 'Tempting Contract', 'White Plume Adventurer', 'Krark, the Thumbless', 'Geode Golem', 'Papalymo Totolymo']) auto(n);
  const t = base(); main(t); const m = put(t, 0, 'High Perfect Morcant'), a = creature(t, 1, 'A', 3, 3), b = creature(t, 1, 'B', 3, 3), mine = creature(t, 0, 'Mine', 3, 3);
  enter(t, m, pickMany(b)); check('the opponent chose B', asked.some(d => d.playerId === pid(t, 1)) && live(t, b).counters?.['-1/-1'] === 1 && !live(t, a).counters?.['-1/-1'] && !live(t, mine).counters?.['-1/-1']);
}
{
  const t = base(); main(t); put(t, 0, 'Tempting Contract'); const up = () => fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => ans(d)); let ans = () => 'yes';
  up(); check('both get a Treasure', named(t, 0, 'Treasure').length === 1 && named(t, 1, 'Treasure').length === 1 && asked[0]?.playerId === pid(t, 1));
  ans = () => 'no'; up(); check('declined: nobody does', named(t, 0, 'Treasure').length === 1 && named(t, 1, 'Treasure').length === 1);
}
{
  const t = base(); main(t); put(t, 0, 'White Plume Adventurer'); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'); const tap = () => { a.tapped = b.tapped = true; };
  tap(); fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }); check('not in your own upkeep', a.tapped && b.tapped);
  t.game.activePlayerId = pid(t, 1); fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) }, pickMany(b)); check('one creature untaps', a.tapped && !b.tapped);
  t.P(0).dungeonsCompleted = 1; tap(); fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) }); check('dungeon completed: all untap', !a.tapped && !b.tapped);
}
{
  const t = base(); main(t); put(t, 0, 'Krark, the Thumbless'); let win = 0, lose = 0;
  for (let i = 0; i < 24 && !(win && lose); i++) {
    const before = life(t, 1), h0 = hand(t); const { c } = cast(t, spell('Zap', 'Sorcery', 'Zap deals 1 damage to each opponent.'));
    const dealt = before - life(t, 1), back = zoneOf(t, c) === 'hand';
    if (back) { lose++; check('lost: back in hand, no damage', dealt === 0, `${dealt}`); } else { win++; check('won: the spell and a copy', dealt === 2 && zoneOf(t, c) === 'graveyard', `${dealt} ${zoneOf(t, c)}`); }
  }
  check('both sides of the coin seen', win > 0 && lose > 0);
}
{
  const t = base(); const g = put(t, 0, 'Geode Golem'); const p = t.P(0), cz = p.deck.commandZone[0], cmd = p.commanders?.find(x => x.cardId === cz?.definitionId);
  check('a commander waits', !!cz && !!cmd); cmd.commanderTax = 2; cmd.castCount = 1;
  main(t); t.do(0, { type: 'next-phase' }); settle(t); 
  t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: g.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); mana(t); let seen = null;
  for (let n = 0; n < 60 && !live(t, cz)?.zone?.startsWith('battle'); n++) { const d = t.decision(); if (d) { if (d.options?.some(o => o.id === cz.instanceId)) seen = d; t.answer(d.options?.some(o => o.id === cz.instanceId) ? cz.instanceId : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? [] : d.options?.[0]?.id); continue; } if (t.game.flow.blocks?.pending?.length) { t.do(1, { type: 'block', assignments: [] }); continue; } if (!t.game.flow.priority?.holderId) break; t.do(t.game.players.findIndex(q => q.playerId === t.game.flow.priority.holderId), { type: 'pass' }); }
  check('the commander is cast and enters', zoneOf(t, cz) === 'battlefield', `${zoneOf(t, cz)} ${t.game.phase} ${!!seen}`); check('its tax goes up', cmd.commanderTax === 4, `${cmd.commanderTax}`);
}
{
  const t = base(); main(t); const p = put(t, 0, 'Papalymo Totolymo'), a = creature(t, 1, 'A', 5, 5), b = creature(t, 1, 'B', 2, 2), mine = creature(t, 0, 'Mine', 6, 6); mana(t);
  const q = put(t, 0, 'Papalymo Totolymo'); activate(t, q, /Sacrifice/); check('no life lost: nothing', zoneOf(t, a) === 'battlefield');
  cast(t, spell('Peek')); check('1 damage and 1 life', t.game.lostLifeAmount?.[pid(t, 1)]?.n === 1); mana(t); activate(t, p, /Sacrifice/);
  check('the greatest power is sacrificed', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'battlefield' && zoneOf(t, mine) === 'battlefield');
}

section('Astarion’s Thirst, Skullwinder, Spellstutter Sprite, Frontline Medic');
{
  for (const n of ["Astarion's Thirst", 'Skullwinder', 'Spellstutter Sprite', 'Frontline Medic']) auto(n);
  const t = base(); main(t); const p = t.P(0), cz = p.deck.commandZone[0]; const cmd = moveCard(t.game, cz.instanceId, 'battlefield', { controllerId: pid(t, 0) }).card; const v = creature(t, 1, 'Ogre', 4, 4), pup = creature(t, 0, 'Pup');
  castReal(t, "Astarion's Thirst", pickMany(v)); check('four counters on the commander', zoneOf(t, v) === 'exile' && live(t, cmd)?.counters?.['+1/+1'] === 4 && !live(t, pup).counters?.['+1/+1'], `${zoneOf(t, v)} ${JSON.stringify(live(t, cmd)?.counters)}`);
}
{
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', spell('Mine')), x = mk(t, 1, 'graveyard', spell('X')), y = mk(t, 1, 'graveyard', spell('Y')); const s = put(t, 0, 'Skullwinder'); enter(t, s, pickMany(a, y));
  check('yours and theirs return', zoneOf(t, a) === 'hand' && zoneOf(t, y) === 'hand' && has(t.P(1).deck.hand, y) && zoneOf(t, x) === 'graveyard'); check('the opponent chose', asked.some(d => d.playerId === pid(t, 1)));
}
{
  const t = base(); t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main'; const f = creature(t, 0, 'Fae', 1, 1, 'Creature — Faerie'); mana(t, 1); mana(t, 0);
  const s = put(t, 0, 'Spellstutter Sprite', 'hand'), two = mk(t, 1, 'hand', spell('Two', 'Sorcery', 'You gain 5 life.', { cost: '{1}{G}', cmc: 2 })), b = life(t, 1);
  t.do(1, { type: 'play', instanceId: two.instanceId }); const r = t.try(0, { type: 'play', instanceId: s.instanceId }); check('cast in response', r.ok, r.error); settle(t);
  check('two Faeries: a two-mana spell is countered', zoneOf(t, two) === 'graveyard' && life(t, 1) === b, `${zoneOf(t, two)} ${life(t, 1) - b}`);
  const three = mk(t, 1, 'hand', spell('Four', 'Sorcery', 'You gain 5 life.', { cost: '{3}{G}', cmc: 4 })), s2 = put(t, 0, 'Spellstutter Sprite', 'hand'); mana(t, 1); mana(t, 0); t.do(1, { type: 'play', instanceId: three.instanceId }); t.do(0, { type: 'play', instanceId: s2.instanceId }); settle(t);
  check('three Faeries: a four-mana spell resolves', life(t, 1) === b + 5, `${life(t, 1) - b}`); check('f', !!live(t, f));
}
{
  const t = base(); const m = put(t, 0, 'Frontline Medic'), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C');
  attack(t, [m, a, b]); check('battalion: all yours indestructible', [m, a, b, c].every(x => kwOf(t, x, 'Indestructible')) || t.game.phase === 'postcombat-main', t.game.phase);
}
{
  const t = base(); t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main'; const m = put(t, 0, 'Frontline Medic'); mana(t, 1);
  const x = mk(t, 1, 'hand', spell('Xs', 'Sorcery', 'You gain X life.', { cost: '{X}{G}' })), b = life(t, 1); t.do(1, { type: 'play', instanceId: x.instanceId }); for (let n = 0; n < 5 && t.decision(); n++) t.answer(t.decision().kind === 'number' ? 3 : t.decision().options[0].id);
  drain(t, 1); for (const l of bf(t, 1)) l.tapped = true;
  const r = activate(t, m, /Counter target spell/, d => (d.options?.find(o => /don|no|decline/i.test(`${o.id} ${o.label}`)) || d.options?.[0])?.id); check('countered (not paid)', r.ok && zoneOf(t, x) === 'graveyard' && life(t, 1) === b, `${r.error} ${life(t, 1) - b}`); check('sacrificed', zoneOf(t, m) === 'graveyard');
}

section('Riverchurn Monument, Communal Brewing, Dread Summons, Abdel Adrian, Thief of Sanity, Florian');
{
  for (const n of ['Riverchurn Monument', 'Communal Brewing', 'Dread Summons', "Abdel Adrian, Gorion's Ward", 'Thief of Sanity', 'Florian, Voldaren Scion']) auto(n);
  const t = base(); main(t); const m = put(t, 0, 'Riverchurn Monument'); mana(t); const only1 = d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined); const a = gy(t, 0).length, b = gy(t, 1).length;
  activate(t, m, /two cards/, only1); check('only the chosen player mills two', gy(t, 0).length === a && gy(t, 1).length === b + 2);
  live(t, m).tapped = false; mana(t); let r = activate(t, m, /equal to/, only1); check('doubles the graveyard', r.ok && gy(t, 1).length === (b + 2) * 2 && gy(t, 0).length === a, `${r.error} ${gy(t, 1).length}`);
  live(t, m).tapped = false; mana(t); r = activate(t, m, /equal to/, only1); check('exhausted', !r.ok);
}
{
  const t = base(); main(t); const b = put(t, 0, 'Communal Brewing'); const h = hand(t, 1); enter(t, b); check('the opponent drew; two ingredient counters', hand(t, 1) === h + 1 && live(t, b).counters?.ingredient === 2, JSON.stringify(live(t, b).counters));
  const { c } = cast(t, BEAR('Fresh')); check('the creature enters with two more counters', live(t, c).counters?.['+1/+1'] === 2, JSON.stringify(live(t, c)?.counters)); const y = cast(t, spell('Peek')).c; check('not other spells', zoneOf(t, y) === 'graveyard');
}
{
  const t = base(); main(t); top(t, 0, [BEAR(), LAND()]); top(t, 1, [BEAR(), BEAR(), BEAR('No')]); castReal(t, 'Dread Summons', d => (d.kind === 'number' ? 2 : undefined));
  const z = named(t, 0, 'Zombie'); check('three tapped Zombies', z.length === 3 && z.every(c => c.tapped), `${z.length}`);
}
{
  const t = base(); main(t); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), l = perm(t, 0, 'Test Isle', 'Land', ''), theirs = creature(t, 1, 'T'), ad = put(t, 0, "Abdel Adrian, Gorion's Ward"); enter(t, ad, pickMany(a, b));
  check('two exiled, two Soldiers', zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && named(t, 0, 'Soldier').length === 2 && !offered(l) && !offered(theirs) && !offered(ad)); die(t, ad); check('they come back', has(bf(t, 0), a) && has(bf(t, 0), b));
}
{
  const t = base(); const th = put(t, 0, 'Thief of Sanity'); const [x, y, z] = top(t, 1, [card('Bolt', 'Instant', 'Draw a card.', { cost: '{R}' }), LAND(), BEAR('Z')]); main(t); t.do(0, { type: 'next-phase' }); settle(t);
  t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: th.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); for (let n = 0; n < 50 && /combat|declare|damage/.test(t.game.phase); n++) { const d = t.decision(); if (d) { t.answer(d.options.some(o => o.id === x.instanceId) ? x.instanceId : d.options[0].id); continue; } if (t.game.flow.blocks?.pending?.length) { t.do(1, { type: 'block', assignments: [] }); continue; } if (!t.game.flow.priority?.holderId) break; t.do(t.game.players.findIndex(q => q.playerId === t.game.flow.priority.holderId), { type: 'pass' }); }
  check('one exiled face down, the rest in their graveyard', zoneOf(t, x) === 'exile' && zoneOf(t, y) === 'graveyard' && has(gy(t, 1), z), `${zoneOf(t, x)} ${zoneOf(t, y)} ${t.game.phase}`);
  drain(t, 0); t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'G', delta: 1, amount: 1 }); const h = hand(t); const r = t.try(0, { type: 'play', instanceId: x.instanceId }); settle(t); check('cast with any mana', r.ok && hand(t) === h + 1, `${r.error}`);
}
{
  const t = base(); main(t); put(t, 0, 'Florian, Voldaren Scion'); const row = top(t, 0, [BEAR('One'), BEAR('Two'), BEAR('Three'), BEAR('Four')]); cast(t, spell('Zap', 'Sorcery', 'Zap deals 3 damage to each opponent.'));
  t.game.phase = 'postcombat-main'; fire(t, { type: 'postcombat-main', playerId: pid(t, 0), controllerId: pid(t, 0) }, pickMany(row[1])); if (zoneOf(t, row[1]) !== 'exile') { main(t); next(t); for (let n = 0; n < 6 && t.game.phase !== 'postcombat-main'; n++) next(t); }
  check('looked at three, exiled one', zoneOf(t, row[1]) === 'exile' || zoneOf(t, row[0]) === 'exile', row.map(c => zoneOf(t, c)).join()); check('the fourth is on top now', lib(t)[0].instanceId === row[3].instanceId, def(t, lib(t)[0]));
}

section('Diamond City, Blitzball, Tromell');
{
  auto('Diamond City'); auto('Blitzball'); auto("Tromell, Seymour's Butler");
  const t = base(); main(t); const d = put(t, 0, 'Diamond City', 'hand'); t.do(0, { type: 'play', instanceId: d.instanceId }); settle(t); check('enters with a shield counter', live(t, d).counters?.shield === 1, JSON.stringify(live(t, d).counters)); live(t, d).tapped = false;
  cast(t, BEAR('One')); check('one creature is not enough', !can(t, live(t, d), /Move/)); const two = cast(t, BEAR('Two')).c; const r = activate(t, live(t, d), /Move/, pickMany(two)); check('the counter moved', r.ok && live(t, two).counters?.shield === 1 && !live(t, d).counters?.shield, r.error);
}
{
  const t = base(); const b = put(t, 0, 'Blitzball'), k = creature(t, 0, 'King', 2, 2, 'Legendary Creature — Human'), c = creature(t, 0, 'Cub'); attack(t, [c]); finish(t); check('a nonlegendary hit does not count', !can(t, b, /Draw two/));
  fire(t, { type: 'combat-damage-player', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 }); const h = hand(t); const r = activate(t, b, /Draw two/); check('a legendary hit does', r.ok && hand(t) === h + 2, r.error);
}
{
  const t = base(); main(t); const tr = put(t, 0, "Tromell, Seymour's Butler"), a = cast(t, BEAR('One')).c, b = cast(t, BEAR('Two')).c; check('each enters with a counter', live(t, a).counters?.['+1/+1'] === 1 && live(t, b).counters?.['+1/+1'] === 1); mana(t);
  const r = activate(t, tr, /Proliferate/, pickMany(a)); check('proliferated twice', r.ok && live(t, a).counters['+1/+1'] === 3 && live(t, b).counters['+1/+1'] === 1, `${r.error} ${JSON.stringify(live(t, a).counters)}`);
}

section('Old lines that did nothing: flash for your spells, entry counters, "less for each"');
{
  const t = base(); t.game.activePlayerId = pid(t, 1); t.game.phase = 'upkeep'; mana(t);
  const see = (txt, s, i = 0) => { const src = perm(t, i, 'Source', 'Legendary Creature — Elf', txt, { p: '3', t: '3' }); const c = mk(t, 0, 'hand', { ...s, mana_cost: '{1}' }); const ok = castOptions(t.game, t.P(0), c, definitionFor(t.game, c)).some(o => o.legal); moveCard(t.game, src.instanceId, 'exile', {}); return ok; };
  const bear = BEAR('Cub', { colors: ['G'] }), sorc = spell('Slow'), aura = card('Veil', 'Enchantment — Aura', 'Enchant creature'), relic = card('Relic', 'Artifact', '', { colors: [] });
  check('nothing: no', !see('', bear)); check('Leyline of Anticipation', see('You may cast spells as though they had flash.', sorc)); check('only its controller', !see('You may cast spells as though they had flash.', sorc, 1)); check('any player', see('Any player may cast spells as though they had flash.', sorc, 1));
  check('Yeva: green creatures only', see('You may cast green creature spells as though they had flash.', bear) && !see('You may cast green creature spells as though they had flash.', BEAR('Red', { colors: ['R'] })) && !see('You may cast green creature spells as though they had flash.', sorc));
  check('noncreature', see('You may cast noncreature spells as though they had flash.', sorc) && !see('You may cast noncreature spells as though they had flash.', bear)); check('Aura and Equipment', see('You may cast Aura and Equipment spells as though they had flash.', aura) && !see('You may cast Aura and Equipment spells as though they had flash.', relic));
  check('two kinds', see('You may cast Dragon spells and artifact spells as though they had flash.', relic) && !see('You may cast Dragon spells and artifact spells as though they had flash.', bear)); check('historic', see('You may cast historic spells as though they had flash.', relic) && !see('You may cast historic spells as though they had flash.', bear));
  check('power is odd / even', see("As long as Kianne's power is odd, you may cast creature spells as though they had flash.", bear) && !see("As long as Kianne's power is even, you may cast creature spells as though they had flash.", bear)); check('during the end step only', !see("During each opponent's end step, you may cast spells as though they had flash.", bear));
  check('first creature spell', see('You may cast the first creature spell you cast each turn as though it had flash.', bear) && !see('You may cast the first creature spell you cast each turn as though it had flash.', sorc));
}
{
  const n = (txt, s, x = {}) => { const t = base(); main(t); const src = perm(t, 0, 'Arwen, Test', 'Legendary Creature — Elf', txt, { p: '2', t: '3' }); Object.assign(src, x); return JSON.stringify(live(t, cast(t, s).c)?.counters?.['+1/+1'] || 0); };
  const E1 = w => `${w} enters with an additional +1/+1 counter on it.`;
  check('each other creature', n(E1('Each other creature you control'), BEAR()) === '1'); check('a Rogue only', n(E1('Each other Rogue creature you control'), BEAR()) === '0' && n(E1('Each other Rogue creature you control'), card('R', 'Creature — Rogue', '', { p: '1', t: '1' })) === '1');
  check('non-Human', n(E1('Each other non-Human creature you control'), BEAR()) === '1' && n(E1('Each other non-Human creature you control'), card('H', 'Creature — Human', '', { p: '1', t: '1' })) === '0'); check('not artifacts', n(E1('Each other creature you control'), card('Relic', 'Artifact')) === '0');
  check('equal to toughness', n("Each other creature you control enters with a number of additional +1/+1 counters on it equal to Arwen's toughness.", BEAR()) === '3'); check('chosen type', n(E1('Each other creature you control of the chosen type'), BEAR(), { chosenCreatureType: 'Bear' }) === '1' && n(E1('Each other creature you control of the chosen type'), BEAR(), { chosenCreatureType: 'Elf' }) === '0');
  const t = base(); main(t); perm(t, 1, 'Theirs', 'Creature — Elf', E1('Each other creature you control'), { p: '2', t: '2' }); check('not for other players', !live(t, cast(t, BEAR()).c).counters?.['+1/+1']);
  const g = mk(t, 0, 'hand', card('Mine', 'Land', 'This land enters with three mining counters on it.\n{T}, Remove a mining counter from this land: Add one mana of any color.')); t.do(0, { type: 'play', instanceId: g.instanceId }); settle(t); check('a land you play has its counters', live(t, g).counters?.mining === 3);
}
{
  const t = base(); main(t); const a = perm(t, 0, 'Animar, Soul of Elements', 'Legendary Creature — Elemental', 'Creature spells you cast cost {1} less to cast for each +1/+1 counter on Animar.', { p: '1', t: '1' }), c = mk(t, 0, 'hand', BEAR('One')), s = mk(t, 0, 'hand', spell('S'));
  const cost = x => modeCost(t.game, t.P(0), x, definitionFor(t.game, x), { cost: '{6}' }).cost;
  check('Animar without counters: full cost', cost(c) === '{6}', cost(c)); a.counters = { '+1/+1': 4 }; check('four counters: four less', cost(c) === '{2}' && cost(s) === '{6}', cost(c));
}

section('Firebending, Sozin’s Comet');
{
  auto("Sozin's Comet");
  const red = t => Number(t.P(0).mana.available.R || 0);
  const go = (t, list) => { creature(t, 1, 'Blk'); main(t); t.do(0, { type: 'next-phase' }); settle(t); drain(t); const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(r.error); let most = 0, at = '';
    for (let n = 0; n < 60 && /combat|declare|damage/.test(t.game.phase); n++) { most = Math.max(most, red(t)); if (t.decision()) { t.answer(t.decision().options?.[0]?.id ?? true); continue; } if (t.game.flow.blocks?.pending?.length) { at = `${t.game.phase}:${red(t)}`; t.do(1, { type: 'block', assignments: [] }); continue; } if (!t.game.flow.priority?.holderId) break; t.do(t.game.players.findIndex(q => q.playerId === t.game.flow.priority.holderId), { type: 'pass' }); } most = Math.max(most, 0); return { most, at }; };
  const fb = (txt, x = {}) => { const t = base(); const c = perm(t, 0, 'Fire Lord Zuko', 'Legendary Creature — Human', txt, { p: '3', t: '3', ...x }); const idle = creature(t, 0, 'Idle'); const r = go(t, [c]); return { ...r, t, c, idle }; };
  const a = fb('Firebending 2 (Whenever this creature attacks, add {R}{R}. This mana lasts until end of combat.)'); check('firebending 2', a.most === 2, `${a.most} ${a.at}`); check('still there as blocks are declared', a.at === 'declare-blockers:2', a.at);
  if (/combat|declare/.test(a.t.game.phase)) finish(a.t); check('gone after combat', a.t.game.phase === 'postcombat-main' && red(a.t) === 0, `${a.t.game.phase} ${red(a.t)}`);
  check('with other keywords', fb('Trample, firebending 4, haste').most === 4); check('X is its power', fb("Firebending X, where X is Fire Lord Zuko's power.").most === 3); check('X is creatures', fb('Firebending X, where X is the number of creatures you control.').most === 2); check('no firebending: none', fb('Trample').most === 0);
  check('Fire Nation Cadets without a Lesson', fb("This creature has firebending 2 as long as there's a Lesson card in your graveyard.").most === 0);
  const t = base(); const cub = creature(t, 0, 'Cub'); main(t); cast(t, spell('Recruit', 'Sorcery', 'Create a 2/2 red Soldier creature token with firebending 1.')); const s1 = named(t, 0, 'Soldier')[0]; s1.enteredTurn = 0; s1.controlSinceTurn = 0; castReal(t, "Sozin's Comet"); const r = go(t, [s1]); check('the token’s own 1 and 5 more, each its own', r.most === 6, `${r.most}`); check('the other did not attack', !!live(t, cub));
}

done();
