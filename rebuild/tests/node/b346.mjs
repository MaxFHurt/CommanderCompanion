// Card rules batch 80 (agent C): each new wording played through the real game (effects-b190C.js).
//   node tests/node/b346.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(346);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { blockedEventsB190C } from '../../src/engine/effects-b190C.js';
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
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b190C-def-${++uid}`;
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
/** The audit's view: spells are read as cast (castText); the statics of instants, sorceries and level bands are not gaps. */
const supported = s => {
  const d = scryfallToDefinition(s), spell = /Instant|Sorcery/.test(d.typeLine);
  return analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d).unsupported.filter(x => !x.startsWith('Static:'));
};
const opt = (d, id) => d.options?.find(o => o.id === id)?.id;

const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const ability = (t, c, match) => abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
const oppStackSpell = () => null;
// The real card texts (oracle data).
const ORACLE = [
  {"name": "Martyr's Cry", "mana_cost": "{W}{W}", "type_line": "Sorcery", "oracle_text": "Exile all white creatures. For each creature exiled this way, its controller draws a card.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Granulate", "mana_cost": "{2}{R}{R}", "type_line": "Sorcery", "oracle_text": "Destroy each nonland artifact with mana value 4 or less.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Dread Charge", "mana_cost": "{3}{B}", "type_line": "Sorcery", "oracle_text": "Black creatures you control can't be blocked this turn except by black creatures.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Consuming Ferocity", "mana_cost": "{1}{R}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant non-Wall creature\nEnchanted creature gets +1/+0.\nAt the beginning of your upkeep, put a +1/+0 counter on enchanted creature. If that creature has three or more +1/+0 counters on it, it deals damage equal to its power to its controller, then destroy that creature and it can't be regenerated.", "colors": ["R"], "color_identity": ["R"], "keywords": ["Enchant"], "cmc": 2.0, "layout": "normal"},
  {"name": "Scrounge", "mana_cost": "{2}{B}", "type_line": "Sorcery", "oracle_text": "Target opponent chooses an artifact card in their graveyard. Put that card onto the battlefield under your control.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Phyrexian Grimoire", "mana_cost": "{3}", "type_line": "Artifact — Book", "oracle_text": "{4}, {T}: Target opponent chooses one of the top two cards of your graveyard. Exile that card and put the other one into your hand.", "colors": [], "color_identity": [], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Eye of Yawgmoth", "mana_cost": "{3}", "type_line": "Artifact", "oracle_text": "{3}, {T}, Sacrifice a creature: Reveal a number of cards from the top of your library equal to the sacrificed creature's power. Put one into your hand and exile the rest.", "colors": [], "color_identity": [], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Wild Might", "mana_cost": "{1}{G}", "type_line": "Instant", "oracle_text": "Target creature gets +1/+1 until end of turn. That creature gets an additional +4/+4 until end of turn unless any player pays {2}.", "colors": ["G"], "color_identity": ["G"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Rhystic Shield", "mana_cost": "{1}{W}", "type_line": "Instant", "oracle_text": "Creatures you control get +0/+1 until end of turn. They get an additional +0/+2 until end of turn unless any player pays {2}.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Nakaya Shade", "mana_cost": "{1}{B}", "type_line": "Creature — Shade", "oracle_text": "{B}: This creature gets +1/+1 until end of turn unless any player pays {2}.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "power": "1", "toughness": "1", "cmc": 2.0, "layout": "normal"},
  {"name": "Cankerous Thirst", "mana_cost": "{3}{B/G}", "type_line": "Instant", "oracle_text": "If {B} was spent to cast this spell, you may have target creature get -3/-3 until end of turn. If {G} was spent to cast this spell, you may have target creature get +3/+3 until end of turn. (Do both if {B}{G} was spent.)", "colors": ["B", "G"], "color_identity": ["B", "G"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Barrin's Unmaking", "mana_cost": "{1}{U}", "type_line": "Instant", "oracle_text": "Return target permanent to its owner's hand if that permanent shares a color with the most common color among all permanents or a color tied for most common.", "colors": ["U"], "color_identity": ["U"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Skullscorch", "mana_cost": "{R}{R}", "type_line": "Sorcery", "oracle_text": "Target player discards two cards at random unless that player has Skullscorch deal 4 damage to them.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Crumble to Dust", "mana_cost": "{3}{R}", "type_line": "Sorcery", "oracle_text": "Devoid (This card has no color.)\nExile target nonbasic land. Search its controller's graveyard, hand, and library for any number of cards with the same name as that land and exile them. Then that player shuffles.", "colors": [], "color_identity": ["R"], "keywords": ["Devoid"], "cmc": 4.0, "layout": "normal"},
  {"name": "Lobotomy", "mana_cost": "{2}{U}{B}", "type_line": "Sorcery", "oracle_text": "Target player reveals their hand, then you choose a card other than a basic land card from it. Search that player's graveyard, hand, and library for all cards with the same name as the chosen card and exile them. Then that player shuffles.", "colors": ["B", "U"], "color_identity": ["B", "U"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Revenant Patriarch", "mana_cost": "{4}{B}", "type_line": "Creature — Spirit", "oracle_text": "When this creature enters, if {W} was spent to cast it, target player skips their next combat phase.\nThis creature can't block.", "colors": ["B"], "color_identity": ["B", "W"], "keywords": [], "power": "4", "toughness": "3", "cmc": 5.0, "layout": "normal"},
  {"name": "Pillar Tombs of Aku", "mana_cost": "{2}{B}{B}", "type_line": "World Enchantment", "oracle_text": "At the beginning of each player's upkeep, that player may sacrifice a creature of their choice. If that player doesn't, they lose 5 life and you sacrifice this enchantment.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Parallax Nexus", "mana_cost": "{2}{B}", "type_line": "Enchantment", "oracle_text": "Fading 5 (This enchantment enters with five fade counters on it. At the beginning of your upkeep, remove a fade counter from it. If you can't, sacrifice it.)\nRemove a fade counter from this enchantment: Target opponent exiles a card from their hand. Activate only as a sorcery.\nWhen this enchantment leaves the battlefield, each player returns to their hand all cards they own exiled with it.", "colors": ["B"], "color_identity": ["B"], "keywords": ["Fading"], "cmc": 3.0, "layout": "normal"},
  {"name": "Urza's Miter", "mana_cost": "{3}", "type_line": "Artifact", "oracle_text": "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed, you may pay {3}. If you do, draw a card.", "colors": [], "color_identity": [], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Fold into Aether", "mana_cost": "{2}{U}{U}", "type_line": "Instant", "oracle_text": "Counter target spell. If that spell is countered this way, its controller may put a creature card from their hand onto the battlefield.", "colors": ["U"], "color_identity": ["U"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Zombie Boa", "mana_cost": "{4}{B}", "type_line": "Creature — Zombie Snake", "oracle_text": "{1}{B}: Choose a color. Whenever this creature becomes blocked by a creature of that color this turn, destroy that creature. Activate only as a sorcery.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "power": "3", "toughness": "3", "cmc": 5.0, "layout": "normal"},
  {"name": "Emberwilde Djinn", "mana_cost": "{2}{R}{R}", "type_line": "Creature — Djinn", "oracle_text": "Flying\nAt the beginning of each player's upkeep, that player may pay {R}{R} or 2 life. If the player does, they gain control of this creature.", "colors": ["R"], "color_identity": ["R"], "keywords": ["Flying"], "power": "5", "toughness": "4", "cmc": 4.0, "layout": "normal"},
  {"name": "Crashing Boars", "mana_cost": "{3}{G}{G}", "type_line": "Creature — Boar", "oracle_text": "Whenever this creature attacks, defending player chooses an untapped creature they control. That creature blocks this creature this turn if able.", "colors": ["G"], "color_identity": ["G"], "keywords": [], "power": "4", "toughness": "4", "cmc": 5.0, "layout": "normal"},
  {"name": "Barreling Attack", "mana_cost": "{2}{R}{R}", "type_line": "Instant", "oracle_text": "Target creature gains trample until end of turn. When that creature becomes blocked this turn, it gets +1/+1 until end of turn for each creature blocking it.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Outbreak", "mana_cost": "{3}{B}", "type_line": "Sorcery", "oracle_text": "You may discard a Swamp card rather than pay this spell's mana cost.\nChoose a creature type. All creatures of that type get -1/-1 until end of turn.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Midnight Ritual", "mana_cost": "{X}{2}{B}", "type_line": "Sorcery", "oracle_text": "Exile X target creature cards from your graveyard. For each creature card exiled this way, create a 2/2 black Zombie creature token.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Tropical Storm", "mana_cost": "{X}{G}", "type_line": "Sorcery", "oracle_text": "Tropical Storm deals X damage to each creature with flying and 1 additional damage to each blue creature.", "colors": ["G"], "color_identity": ["G"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  {"name": "Glyph of Doom", "mana_cost": "{B}", "type_line": "Instant", "oracle_text": "Choose target Wall creature. At this turn's next end of combat, destroy all creatures that were blocked by that creature this turn.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  {"name": "Taunt", "mana_cost": "{U}", "type_line": "Sorcery", "oracle_text": "During target player's next turn, creatures that player controls attack you if able.", "colors": ["U"], "color_identity": ["U"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  {"name": "Foreshadow", "mana_cost": "{1}{U}", "type_line": "Instant", "oracle_text": "Choose a card name, then target opponent mills a card. If a card with the chosen name was milled this way, you draw a card.\nDraw a card at the beginning of the next turn's upkeep.", "colors": ["U"], "color_identity": ["U"], "keywords": ["Mill"], "cmc": 2.0, "layout": "normal"},
  {"name": "Erhnam Djinn", "mana_cost": "{3}{G}", "type_line": "Creature — Djinn", "oracle_text": "At the beginning of your upkeep, target non-Wall creature an opponent controls gains forestwalk until your next upkeep. (It can't be blocked as long as defending player controls a Forest.)", "colors": ["G"], "color_identity": ["G"], "keywords": [], "power": "4", "toughness": "5", "cmc": 4.0, "layout": "normal"},
  {"name": "Desperate Research", "mana_cost": "{1}{B}", "type_line": "Sorcery", "oracle_text": "Choose a card name other than a basic land card name. Reveal the top seven cards of your library and put all of them with that name into your hand. Exile the rest.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Shower of Coals", "mana_cost": "{3}{R}{R}", "type_line": "Sorcery", "oracle_text": "Shower of Coals deals 2 damage to each of up to three targets.\nThreshold — Shower of Coals deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.", "colors": ["R"], "color_identity": ["R"], "keywords": ["Threshold"], "cmc": 5.0, "layout": "normal"}
];
const oracle = Object.fromEntries(ORACLE.map(c => [c.name, c]));
const real = (name, x = {}) => ({ ...SC(name, 'x', ''), ...oracle[name], color_identity: [], id: `y${++uid}`, ...x });
const upkeep = (t, i = 0, pick) => { t.game.activePlayerId = pid(t, i); t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, i), controllerId: pid(t, i) }, pick); };
const put = (t, i, zone, name, x) => mk(t, i, zone, real(name, x));
const fill = (t, i, zone, n, type = 'Creature — Bear') => Array.from({ length: n }, (_, k) => mk(t, i, zone, SC(`Filler ${++uid}`, type, '', { p: '1', t: '1' })));

const opp = 1;
const D = (t, c) => definitionFor(t.game, c);
const P = (t, c) => effectivePower(live(t, c), D(t, live(t, c)), t.game);
const T = (t, c) => effectiveToughness(live(t, c), D(t, live(t, c)), t.game);
/** Answer each question with the first wanted id among its options. */
const want = (...ids) => d => {
  if (!d.options) return undefined;
  const hit = ids.filter(id => d.options.some(o => o.id === id && !o.disabled));
  if (!hit.length) return undefined;
  return d.kind === 'choose-many' ? hit.slice(0, d.max) : hit[0];
};
const only = (t, i, colors) => { for (const p of [t.P(i)]) if (p.mana?.pool) for (const k of Object.keys(p.mana.pool)) p.mana.pool[k] = 0; for (const c of colors) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 20, amount: 20 }); };
const play = (t, name, pick, { colors = null, x = {} } = {}) => {
  const c = put(t, 0, 'hand', name, x); if (colors) only(t, 0, colors); else mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick); else console.log('cast ' + name + ': ' + r.error);
  return { c, r };
};
const start = () => { const t = base(); main(t); return t; };
const byName = (t, i, zone, n) => t.P(i).deck[zone].filter(c => D(t, c)?.name === n);
const col = (t, i, name, color, type = 'Creature — Bear', p = 2, tough = 2) => creature(t, i, name, p, tough, type, { colors: [color] });

section('every card reads as automatic (the audit’s view; static lines of spells are not gaps)');
for (const n of Object.keys(oracle)) check(`supported: ${n}`, !supported(real(n)).length, supported(real(n)).join(' | '));

section('Martyr’s Cry');
{
  const t = start(); const a = col(t, 0, 'Mine', 'W'), b = col(t, 1, 'Theirs', 'W'), c = col(t, 1, 'Theirs 2', 'W'), g = col(t, 1, 'Green', 'G');
  fill(t, 0, 'library', 4); fill(t, 1, 'library', 4); const h0 = hand(t, 0), h1 = hand(t, 1);
  play(t, "Martyr's Cry");
  check('white creatures are exiled, others stay', [a, b, c].every(x => !live(t, x) || locateCardInGame(t.game, x.instanceId).zone === 'exile') && has(bf(t, 1), g));
  check('each controller draws one per creature of theirs', hand(t, 0) === h0 + 1 && hand(t, 1) === h1 + 2, `${hand(t, 0) - h0}/${hand(t, 1) - h1}`);
}
section('Granulate');
{
  const t = start(); const small = perm(t, 1, 'Trinket', 'Artifact', '', {}), big = perm(t, 1, 'Colossus', 'Artifact', '', {}), land = perm(t, 1, 'Seat', 'Artifact Land', '', {}), mine = perm(t, 0, 'Own Trinket', 'Artifact', '');
  t.game.cardDefinitions[big.definitionId].manaValue = 5; t.game.cardDefinitions[big.definitionId].cmc = 5;
  play(t, 'Granulate');
  check('cheap nonland artifacts are destroyed, both sides', !has(bf(t, 1), small) && !has(bf(t, 0), mine));
  check('a big artifact and an artifact land survive', has(bf(t, 1), big) && has(bf(t, 1), land));
}
section('Dread Charge');
{
  const t = start(); const mine = col(t, 0, 'Shade', 'B'), green = col(t, 0, 'Elf', 'G'), black = col(t, 1, 'Ghoul', 'B'), white = col(t, 1, 'Cleric', 'W');
  play(t, 'Dread Charge');
  const can = (a, b) => validateBlock({ blocker: live(t, b), definition: D(t, live(t, b)), attacker: live(t, a), attackerDefinition: D(t, live(t, a)), game: t.game }).legal;
  check('black attacker: only black creatures block it', can(mine, black) && !can(mine, white));
  check('a green attacker is unaffected', can(green, white));
  const late = col(t, 0, 'Late Shade', 'B');
  check('a black creature that arrives later is covered too', !can(late, white));
  t.game.turnNumber += 1;
  check('over next turn', can(mine, white));
}
section('Consuming Ferocity');
{
  const t = start(); const host = creature(t, 1, 'Host', 2, 4), wall = creature(t, 1, 'Stone', 0, 4, 'Creature — Wall'); const a = put(t, 0, 'battlefield', 'Consuming Ferocity'); a.attachedTo = host.instanceId; syncAttachments(t.game);
  const l = life(t, 1);
  upkeep(t, 0); upkeep(t, 0);
  check('two counters: nothing else yet', live(t, host)?.counters['+1/+0'] === 2 && life(t, 1) === l);
  upkeep(t, 0);
  check('third counter: its controller takes damage equal to its power (2 + 1 + 3)', life(t, 1) === l - 6, String(life(t, 1) - l));
  check('then the creature is destroyed', !has(bf(t, 1), host));
  const u = start(); creature(u, 1, 'Stone', 0, 4, 'Creature — Wall'); const ok1 = creature(u, 1, 'Fine', 1, 4);
  const c = put(u, 0, 'hand', 'Consuming Ferocity'); mana(u); u.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, u.as(0));
  const d = u.decision();
  check('the Aura cannot target a Wall', !d || d.options.every(o => !/Stone/.test(o.label)), JSON.stringify(d?.options?.map(o => o.label)));
}
section('Scrounge');
{
  const t = start(); const a = perm(t, 1, 'Relic A', 'Artifact', ''), b = perm(t, 1, 'Relic B', 'Artifact', ''), c = creature(t, 1, 'Corpse');
  for (const x of [a, b, c]) moveCard(t.game, x.instanceId, 'graveyard');
  play(t, 'Scrounge', d => d.options?.some(o => o.id === b.instanceId) ? b.instanceId : undefined);
  const asker = asked.find(d => d.options?.some(o => o.id === b.instanceId));
  check('the opponent chooses, only among artifact cards', asker?.playerId === pid(t, 1) && !asker.options.some(o => o.id === c.instanceId));
  check('it enters under your control', has(bf(t, 0), b) && has(gy(t, 1), a));
}
section('Phyrexian Grimoire');
{
  const t = start(); const g = put(t, 0, 'battlefield', 'Phyrexian Grimoire'); const cards = fill(t, 0, 'graveyard', 3); mana(t);
  const r = activate(t, g, /top two/, want(cards[2].instanceId));
  const asker = asked.find(d => d.options?.some(o => o.id === cards[2].instanceId));
  check('the opponent picks among the top two only', r.ok && asker?.playerId === pid(t, 1) && asker.options.length === 2, r.error || JSON.stringify(asker?.options?.length));
  check('the pick is exiled, the other goes to hand, the third stays', locateCardInGame(t.game, cards[2].instanceId).zone === 'exile' && has(t.P(0).deck.hand, cards[1]) && has(gy(t), cards[0]));
}
section('Eye of Yawgmoth');
{
  const t = start(); const eye = put(t, 0, 'battlefield', 'Eye of Yawgmoth'); const food = creature(t, 0, 'Food', 3, 3);
  const cards = top(t, 0, [BEAR('L1'), BEAR('L2'), BEAR('L3'), BEAR('L4')]); mana(t);
  const r = activate(t, eye, /Reveal/, want(food.instanceId, cards[1].instanceId));
  check('three cards revealed (the creature’s power)', r.ok && has(t.P(0).deck.hand, cards[1]) && [0, 2].every(i => locateCardInGame(t.game, cards[i].instanceId).zone === 'exile') && inLib(t, 0, cards[3]), r.error);
}
section('Wild Might, Rhystic Shield, Nakaya Shade: any player may pay {2}');
{
  for (const pays of [false, true]) {
    const t = start(); const a = creature(t, 0, 'Mine'); mana(t, 1);
    play(t, 'Wild Might', d => d.options?.some(o => o.id === 'pay') ? (pays && d.playerId === pid(t, 1) ? 'pay' : 'no') : want(a.instanceId)(d));
    check(pays ? 'Wild Might: paid, only +1/+1' : 'Wild Might: nobody pays, +5/+5', P(t, a) === (pays ? 3 : 7) && T(t, a) === (pays ? 3 : 7), `${P(t, a)}/${T(t, a)}`);
    check('every player able to pay was asked', asked.filter(d => d.options?.some(o => o.id === 'pay')).length >= (pays ? 1 : 2));
    const u = start(); const b = creature(u, 0, 'Mine'); mana(u, 1);
    play(u, 'Rhystic Shield', d => d.options?.some(o => o.id === 'pay') ? (pays && d.playerId === pid(u, 1) ? 'pay' : 'no') : undefined);
    check(pays ? 'Rhystic Shield: paid, +0/+1' : 'Rhystic Shield: nobody pays, +0/+3', T(u, b) === (pays ? 3 : 5), String(T(u, b)));
    const v = start(); const s = put(v, 0, 'battlefield', 'Nakaya Shade'); mana(v); mana(v, 1);
    const r = activate(v, s, /unless any player pays/, d => d.options?.some(o => o.id === 'pay') ? (pays && d.playerId === pid(v, 1) ? 'pay' : 'no') : undefined);
    check(pays ? 'Nakaya Shade: paid, no bonus' : 'Nakaya Shade: +1/+1', r.ok && P(v, s) === (pays ? 1 : 2), r.error || String(P(v, s)));
  }
}
section('Cankerous Thirst');
{
  const run = colors => {
    const t = start(); const a = creature(t, 1, 'Victim', 5, 5), b = creature(t, 0, 'Friend', 2, 2);
    let n = 0;
    play(t, 'Cankerous Thirst', d => d.options?.some(o => o.id === 'yes') ? 'yes' : d.options?.some(o => o.id === a.instanceId) ? [a.instanceId, b.instanceId][n++] : undefined, { colors });
    return [P(t, a), P(t, b)];
  };
  const black = run(['B']), green = run(['G']);
  check('black mana only: -3/-3, no pump', black[0] === 2 && black[1] === 2, String(black));
  check('green mana only: pump, no shrink', green[0] === 5 && green[1] === 5, String(green));
}
section('Barrin’s Unmaking');
{
  const t = start(); const w = col(t, 1, 'White One', 'W'); col(t, 1, 'White Two', 'W'); const g = col(t, 1, 'Green One', 'G');
  play(t, "Barrin's Unmaking", want(g.instanceId));
  check('not the most common colour: it stays', has(bf(t, 1), g));
  play(t, "Barrin's Unmaking", want(w.instanceId));
  check('the most common colour: returned', has(t.P(1).deck.hand, w));
}
section('Skullscorch');
{
  for (const take of [true, false]) {
    const t = start(); fill(t, 1, 'hand', 3); const h = hand(t, 1), l = life(t, 1);
    play(t, 'Skullscorch', d => d.options?.some(o => o.id === 'damage') ? (take ? 'damage' : 'discard') : want(pid(t, 1))(d));
    check(take ? 'takes 4 damage, keeps the cards' : 'discards two at random', take ? life(t, 1) === l - 4 && hand(t, 1) === h : life(t, 1) === l && hand(t, 1) === h - 2, `${life(t, 1) - l} ${hand(t, 1) - h}`);
  }
}
section('Crumble to Dust');
{
  const t = start(); const land = mk(t, 1, 'battlefield', SC('Maze', 'Land', '')); const inHand = mk(t, 1, 'hand', SC('Maze', 'Land', '')), inLibrary = mk(t, 1, 'library', SC('Maze', 'Land', '')), other = mk(t, 1, 'library', SC('Other', 'Land', ''));
  play(t, 'Crumble to Dust', d => d.kind === 'choose-many' ? d.options.map(o => o.id) : want(land.instanceId)(d));
  const zone = c => locateCardInGame(t.game, c.instanceId).zone;
  check('the land and every copy are exiled', [land, inHand, inLibrary].every(c => zone(c) === 'exile') && zone(other) === 'remainingLibrary', [land, inHand, inLibrary, other].map(zone).join(' '));
}
section('Lobotomy');
{
  const t = start(); const a = mk(t, 1, 'hand', SC('Plague', 'Instant', '')), basic = mk(t, 1, 'hand', SC('Swamp', 'Basic Land — Swamp', '')), g = mk(t, 1, 'graveyard', SC('Plague', 'Instant', '')), l = mk(t, 1, 'library', SC('Plague', 'Instant', ''));
  play(t, 'Lobotomy', want(pid(t, 1), a.instanceId));
  const ask1 = asked.find(d => d.options?.some(o => o.id === a.instanceId));
  check('a basic land cannot be chosen', !!ask1 && !ask1.options.some(o => o.id === basic.instanceId) && ask1.playerId === pid(t, 0));
  check('all cards of that name are exiled', [a, g, l].every(c => locateCardInGame(t.game, c.instanceId).zone === 'exile') && has(t.P(1).deck.hand, basic));
}
section('Revenant Patriarch');
{
  for (const [colors, skips] of [[['W', 'B'], true], [['B'], false]]) {
    const t = start(); const c = put(t, 0, 'hand', 'Revenant Patriarch'); only(t, 0, colors);
    if (skips) { for (const k of Object.keys(t.P(0).mana?.pool || {})) t.P(0).mana.pool[k] = 0; t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'W', delta: 4, amount: 4 }); t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'B', delta: 1, amount: 1 }); }
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, want(pid(t, 1)));
    check(skips ? 'white mana spent: the target skips combat' : 'no white mana: nothing', !!t.P(1).skipNextCombatB183A === skips && has(bf(t, 0), c), r.error || JSON.stringify([live(t, c)?.colorsSpent]));
  }
}
section('Pillar Tombs of Aku');
{
  const t = start(); const tomb = put(t, 0, 'battlefield', 'Pillar Tombs of Aku'); const v = creature(t, 1, 'Offering'); const l = life(t, 1);
  upkeep(t, 1, want(v.instanceId));
  check('they sacrifice: no life lost, the Tombs stay', !has(bf(t, 1), v) && life(t, 1) === l && has(bf(t, 0), tomb));
  const w = creature(t, 1, 'Keeper');
  upkeep(t, 1, d => d.allowNone ? null : undefined);
  check('they don’t: they lose 5 and the Tombs are sacrificed', has(bf(t, 1), w) && life(t, 1) === l - 5 && !has(bf(t, 0), tomb), `${life(t, 1) - l}`);
}
section('Parallax Nexus');
{
  const t = start(); const nexus = put(t, 0, 'battlefield', 'Parallax Nexus'); nexus.counters = { fade: 5 };
  const held = fill(t, 1, 'hand', 2); const h = hand(t, 1);
  const r = activate(t, nexus, /exiles a card/, want(pid(t, 1), held[0].instanceId));
  check('a card is exiled from their hand', r.ok && hand(t, 1) === h - 1, r.error);
  die(t, nexus);
  check('leaving returns it to their hand', hand(t, 1) === h && held.every(c => has(t.P(1).deck.hand, c)), `${hand(t, 1)} ${h}`);
}
section('Urza’s Miter');
{
  const t = start(); const m = put(t, 0, 'battlefield', "Urza's Miter"); fill(t, 0, 'library', 5); mana(t);
  const a = perm(t, 0, 'Trinket', 'Artifact', ''), b = perm(t, 0, 'Bauble', 'Artifact', ''), theirs = perm(t, 1, 'Theirs', 'Artifact', '');
  const yes = d => d.options?.some(o => o.id === 'pay') ? 'pay' : undefined;
  let h = hand(t); die(t, a, yes);
  check('destroyed: pay {3} and draw', hand(t) === h + 1, String(hand(t) - h));
  h = hand(t); moveCard(t.game, b.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: e => queueTriggers(t.game, e) }); settle(t, yes);
  check('sacrificed: nothing', hand(t) === h && !asked.length);
  die(t, theirs, yes);
  check('an opponent’s artifact: nothing', hand(t) === h);
}
section('Fold into Aether');
{
  const t = start(); const bolt = mk(t, 1, 'hand', { ...SC('Zap', 'Instant', 'You gain 3 life.'), mana_cost: '{1}' }), big = mk(t, 1, 'hand', BEAR('Big'));
  const fold = put(t, 0, 'hand', 'Fold into Aether'); mana(t); mana(t, 1);
  t.game.activePlayerId = pid(t, 1); t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1));
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: fold.instanceId }, t.as(0));
  const l = life(t, 1);
  if (r2.ok) settle(t, d => d.allowNone && d.options?.some(o => o.id === big.instanceId) ? big.instanceId : undefined);
  check('the spell is countered and its controller may put a creature in', r1.ok && r2.ok && life(t, 1) === l && has(gy(t, 1), bolt) && has(bf(t, 1), big), `${r1.error || ''} ${r2.error || ''} ${life(t, 1) - l}`);
}
section('Zombie Boa');
{
  const t = start(); const boa = put(t, 0, 'battlefield', 'Zombie Boa'); mana(t);
  const g = col(t, 1, 'Green', 'G', 'Creature — Bear', 1, 9), w = col(t, 1, 'White', 'W', 'Creature — Bear', 1, 9);
  const r = activate(t, boa, /Choose a color/, d => d.options?.find(o => /green/i.test(o.label))?.id);
  t.game.combatState = { attackers: [{ instanceId: boa.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: [{ attackerId: boa.instanceId, blockerId: g.instanceId }, { attackerId: boa.instanceId, blockerId: w.instanceId }] } } };
  blockedEventsB190C(t.game, e => queueTriggers(t.game, e)); settle(t);
  check('the blocker of the chosen colour is destroyed, the other stays', r.ok && !has(bf(t, 1), g) && has(bf(t, 1), w), r.error || JSON.stringify(t.game.delayedTriggers));
}
section('Barreling Attack');
{
  const t = start(); const a = creature(t, 0, 'Charger', 2, 2), x = creature(t, 1, 'X'), y = creature(t, 1, 'Y');
  play(t, 'Barreling Attack', want(a.instanceId));
  check('trample now, no bonus yet', cardHasKeyword(live(t, a), D(t, live(t, a)), 'Trample', t.game) && P(t, a) === 2);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: [{ attackerId: a.instanceId, blockerId: x.instanceId }, { attackerId: a.instanceId, blockerId: y.instanceId }] } } };
  blockedEventsB190C(t.game, e => queueTriggers(t.game, e)); settle(t);
  check('two blockers: +2/+2', P(t, a) === 4 && T(t, a) === 4, `${P(t, a)}/${T(t, a)}`);
}
section('Emberwilde Djinn');
{
  for (const how of ['mana', 'life', 'no']) {
    const t = start(); const dj = put(t, 0, 'battlefield', 'Emberwilde Djinn'); mana(t, 1); const l = life(t, 1);
    upkeep(t, 1, want(how));
    const theirs = has(bf(t, 1), dj);
    check(`${how}: control ${how === 'no' ? 'stays' : 'changes'}`, theirs === (how !== 'no') && life(t, 1) === l - (how === 'life' ? 2 : 0), `${theirs} ${life(t, 1) - l}`);
  }
}
section('Crashing Boars');
{
  const t = start(); const boar = put(t, 0, 'battlefield', 'Crashing Boars'); const a = creature(t, 1, 'Forced'), b = creature(t, 1, 'Free'), tapped = creature(t, 1, 'Tapped'); tapped.tapped = true;
  t.game.combatState = { attackers: [{ instanceId: boar.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: {} };
  fire(t, { type: 'attacks', sourceId: boar.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1), definitionId: boar.definitionId }, want(a.instanceId));
  const asker = asked.find(d => d.options?.some(o => o.id === a.instanceId));
  check('the defending player chooses among untapped creatures', asker?.playerId === pid(t, 1) && !asker.options.some(o => o.id === tapped.instanceId));
  const v = validateForcedBlockAssignments({ game: t.game, defender: t.P(1), assignments: [] });
  const w = validateForcedBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ attackerId: boar.instanceId, blockerId: a.instanceId }] });
  check('the chosen creature must block the Boars', !v.legal && w.legal, JSON.stringify([v.reasons, w.reasons]));
}
section('Outbreak');
{
  const t = start(); const e1 = creature(t, 0, 'Elf A', 2, 2, 'Creature — Elf'), e2 = creature(t, 1, 'Elf B', 2, 2, 'Creature — Elf'), g = creature(t, 1, 'Goblin', 2, 2, 'Creature — Goblin');
  play(t, 'Outbreak', d => !d.options || /creature type/i.test(d.prompt || '') ? (d.options?.find(o => /^elf$/i.test(o.label))?.id || 'Elf') : undefined);
  check('every Elf gets -1/-1, others not', P(t, e1) === 1 && P(t, e2) === 1 && P(t, g) === 2, `${P(t, e1)} ${P(t, e2)} ${P(t, g)} ${asked.map(a => a.kind)}`);
}
section('Midnight Ritual');
{
  const t = start(); const dead = fill(t, 0, 'graveyard', 3);
  play(t, 'Midnight Ritual', d => d.kind === 'number' ? 2 : d.kind === 'choose-many' ? dead.slice(0, 2).map(c => c.instanceId) : undefined);
  const z = bf(t, 0).filter(c => c.token);
  check('two creature cards exiled, two Zombies', z.length === 2 && dead.slice(0, 2).every(c => locateCardInGame(t.game, c.instanceId).zone === 'exile') && has(gy(t), dead[2]), `${z.length} ${asked.map(a => a.kind)}`);
}
section('Tropical Storm');
{
  const t = start(); const fly = creature(t, 1, 'Bird', 1, 9, 'Creature — Bird', { keywords: ['Flying'], text: 'Flying' }), blueFly = creature(t, 1, 'Drake', 1, 9, 'Creature — Drake', { keywords: ['Flying'], text: 'Flying', colors: ['U'] }), blue = col(t, 0, 'Fish', 'U', 'Creature — Fish', 1, 9), plain = creature(t, 1, 'Cub', 1, 9);
  play(t, 'Tropical Storm', d => d.kind === 'number' ? 3 : undefined);
  const dmg = c => live(t, c).damageMarked || 0;
  check('X to flyers, 1 more to blue creatures', dmg(fly) === 3 && dmg(blueFly) === 4 && dmg(blue) === 1 && dmg(plain) === 0, [fly, blueFly, blue, plain].map(dmg).join(' '));
}
section('Glyph of Doom');
{
  const t = start(); const wall = creature(t, 0, 'Stone', 0, 9, 'Creature — Wall'), a = creature(t, 1, 'Runner'), b = creature(t, 1, 'Other');
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-blockers';
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }, { instanceId: b.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: { [pid(t, 0)]: { assignments: [{ attackerId: a.instanceId, blockerId: wall.instanceId }] } } };
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  play(t, 'Glyph of Doom', want(wall.instanceId));
  check('nothing yet', has(bf(t, 1), a));
  t.game.phase = 'end-combat'; fire(t, { type: 'end-combat', playerId: pid(t, 1), activePlayerId: pid(t, 1) });
  check('the creature the Wall blocked is destroyed, the other not', !has(bf(t, 1), a) && has(bf(t, 1), b) && has(bf(t, 0), wall), JSON.stringify([has(bf(t, 1), a), t.game.delayedTriggers]));
}
{
  const t = start(); const wall = creature(t, 0, 'Stone', 0, 9, 'Creature — Wall'), a = creature(t, 1, 'Runner');
  play(t, 'Glyph of Doom', want(wall.instanceId));
  t.game.turnNumber += 1;
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: { [pid(t, 0)]: { assignments: [{ attackerId: a.instanceId, blockerId: wall.instanceId }] } } };
  fire(t, { type: 'end-combat', playerId: pid(t, 1), activePlayerId: pid(t, 1) });
  check('not on a later turn', has(bf(t, 1), a) && !(t.game.delayedTriggers || []).length);
}
section('Fold into Aether: a spell that can’t be countered');
{
  const t = start(); const sure = mk(t, 1, 'hand', { ...SC('Sure Zap', 'Instant', "This spell can't be countered.\nYou gain 3 life."), mana_cost: '{1}' }), big = mk(t, 1, 'hand', BEAR('Big'));
  const fold = put(t, 0, 'hand', 'Fold into Aether'); mana(t); mana(t, 1);
  t.game.activePlayerId = pid(t, 1); t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  t.ctl.dispatch({ type: 'play', instanceId: sure.instanceId }, t.as(1));
  const r = t.ctl.dispatch({ type: 'play', instanceId: fold.instanceId }, t.as(0)); const l = life(t, 1);
  if (r.ok) settle(t, d => d.allowNone && d.options?.some(o => o.id === big.instanceId) ? big.instanceId : undefined);
  check('it resolves and no creature is put in', r.ok && life(t, 1) === l + 3 && has(t.P(1).deck.hand, big), `${r.error || ''} ${life(t, 1) - l}`);
}
section('Outbreak: the Swamp alternative cost');
{
  const t = start(); const c = put(t, 0, 'hand', 'Outbreak'); mk(t, 0, 'hand', SC('Swamp', 'Basic Land — Swamp', ''));
  const modes = castModes(t.game, t.P(0), c, D(t, c));
  check('offered', modes.some(m => /discard/i.test(JSON.stringify(m))), JSON.stringify(modes.map(m => m.label || m.id)));
}
section('old bug: "if {W} was spent to cast this spell" on an instant or sorcery');
{
  for (const [colors, n] of [[['W'], 1], [['G'], 0]]) {
    const t = start(); fill(t, 0, 'library', 3); const c = mk(t, 0, 'hand', { ...SC('Spent Test', 'Instant', 'If {W} was spent to cast this spell, draw a card.'), mana_cost: '{1}' }); only(t, 0, colors); const h = hand(t);
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t);
    check(`${colors[0]} spent: draws ${n}`, hand(t) === h - 1 + n, String(hand(t) - h));
  }
}
section('Taunt');
{
  const t = start(); const c = creature(t, 1, 'Angry');
  play(t, 'Taunt', want(pid(t, 1)));
  check('not yet during this turn', validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [] }).legal);
  t.game.phase = 'cleanup'; advanceTurn(t.game); t.game.phase = 'declare-attackers';
  const r = validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [] });
  check('on their turn the creature must attack you', t.game.activePlayerId === pid(t, 1) && !r.legal, JSON.stringify([t.game.activePlayerId === pid(t, 1), r.reasons]));
  check('attacking you satisfies it', validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [{ instanceId: c.instanceId, defenderId: pid(t, 0) }] }).legal);
  advanceTurn(t.game); advanceTurn(t.game);
  check('the turn after that it is over', validateRequiredAttackers({ game: t.game, player: t.P(1), draft: [] }).legal);
}
section('Foreshadow');
{
  for (const right of [true, false]) {
    const t = start(); top(t, 1, [BEAR('Named Bear'), BEAR('Second')]); fill(t, 0, 'library', 4); const h = hand(t);
    play(t, 'Foreshadow', d => d.kind === 'text' ? (right ? 'Named Bear' : 'Second') : want(pid(t, 1))(d));
    check(right ? 'the named card was milled: draw' : 'another card: no draw', hand(t) === h + (right ? 1 : 0) && byName(t, 1, 'graveyard', 'Named Bear').length === 1, `${hand(t) - h} ${asked.map(a => a.kind)}`);
  }
}
section('Erhnam Djinn');
{
  const t = start(); const dj = put(t, 0, 'battlefield', 'Erhnam Djinn'); const a = creature(t, 1, 'Walker'), wall = creature(t, 1, 'Stone', 0, 4, 'Creature — Wall'), own = creature(t, 0, 'Own');
  upkeep(t, 0, want(a.instanceId));
  check('the opponent’s non-Wall creature gains forestwalk', cardHasKeyword(live(t, a), D(t, live(t, a)), 'Forestwalk', t.game) && !cardHasKeyword(live(t, wall), D(t, live(t, wall)), 'Forestwalk', t.game), JSON.stringify(live(t, a).temporaryEffects));
  check('it lasts until your next turn', (live(t, a).temporaryEffects || []).some(e => e.expires === `turn-start:${pid(t, 0)}`));
  const d = asked.find(x => x.options?.some(o => o.id === a.instanceId));
  check('neither a Wall nor your own creature is offered', !d || (!d.options.some(o => o.id === wall.instanceId) && !d.options.some(o => o.id === own.instanceId)));
}
section('Desperate Research');
{
  const t = start(); const cards = top(t, 0, [BEAR('Wanted'), BEAR('No'), BEAR('Wanted'), BEAR('No'), BEAR('No'), BEAR('No'), BEAR('No'), BEAR('Deep')]);
  play(t, 'Desperate Research', d => d.kind === 'text' ? 'Wanted' : undefined);
  const zone = c => locateCardInGame(t.game, c.instanceId).zone;
  check('the named ones to hand, the rest of seven exiled, the eighth stays', zone(cards[0]) === 'hand' && zone(cards[2]) === 'hand' && [1, 3, 4, 5, 6].every(i => zone(cards[i]) === 'exile') && zone(cards[7]) === 'remainingLibrary', cards.map(zone).join(' '));
}
section('Shower of Coals');
{
  for (const full of [false, true]) {
    const t = start(); const a = creature(t, 1, 'A', 1, 9); if (full) fill(t, 0, 'graveyard', 7); const l = life(t, 1);
    play(t, 'Shower of Coals', d => d.options?.some(o => o.id === a.instanceId) ? [a.instanceId, pid(t, 1)] : undefined);
    const n = full ? 4 : 2;
    check(`${n} damage to each target`, live(t, a).damageMarked === n && life(t, 1) === l - n, `${live(t, a).damageMarked} ${l - life(t, 1)}`);
  }
}
done();
