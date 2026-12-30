// Phase 14 batch 84 (agent A): popular cards still by hand, played through the engine.   node tests/node/b356.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(355);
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
import { castModes, costChanges } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
import { castOptions, modeCost } from '../../src/game/casting.js';
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b194A-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    if (t.game.winner) break;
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
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const pickId = c => d => (d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && r.legal);
// fixtures (printed card data)
const REAL = {"Temporal Extortion": {"name": "Temporal Extortion", "mana_cost": "{B}{B}{B}{B}", "type_line": "Sorcery", "oracle_text": "When you cast this spell, any player may pay half their life, rounded up. If a player does, counter Temporal Extortion.\nTake an extra turn after this one.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 4, "layout": "normal"}, "Reyhan, Last of the Abzan": {"name": "Reyhan, Last of the Abzan", "mana_cost": "{1}{B}{G}", "type_line": "Legendary Creature — Human Warrior", "oracle_text": "Reyhan enters with three +1/+1 counters on it.\nWhenever a creature you control dies or is put into the command zone, if it had one or more +1/+1 counters on it, you may put that many +1/+1 counters on target creature.\nPartner (You can have two commanders if both have partner.)", "colors": ["B", "G"], "color_identity": ["B", "G"], "keywords": ["Partner"], "power": "0", "toughness": "0", "cmc": 3, "layout": "normal"}, "Mog, Moogle Warrior": {"name": "Mog, Moogle Warrior", "mana_cost": "{1}{R}{W}", "type_line": "Legendary Creature — Moogle Warrior", "oracle_text": "Lifelink\nDance — At the beginning of your end step, each player may discard a card. Each player who discarded a card this way draws a card. If a creature card was discarded this way, you create a 1/2 white Moogle creature token with lifelink. Then if a noncreature card was discarded this way, put a +1/+1 counter on each Moogle you control.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": ["Lifelink", "Dance"], "power": "1", "toughness": "2", "cmc": 3, "layout": "normal"}, "Waltz of Rage": {"name": "Waltz of Rage", "mana_cost": "{3}{R}{R}", "type_line": "Sorcery", "oracle_text": "Target creature you control deals damage equal to its power to each other creature. Until end of turn, whenever a creature you control dies, exile the top card of your library. You may play it until the end of your next turn.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "cmc": 5, "layout": "normal"}, "Whirlwind Denial": {"name": "Whirlwind Denial", "mana_cost": "{2}{U}", "type_line": "Instant", "oracle_text": "For each spell and ability your opponents control, counter it unless its controller pays {4}.", "colors": ["U"], "color_identity": ["U"], "keywords": [], "cmc": 3, "layout": "normal"}, "Nimble Obstructionist": {"name": "Nimble Obstructionist", "mana_cost": "{2}{U}", "type_line": "Creature — Bird Wizard", "oracle_text": "Flash\nFlying\nCycling {2}{U} ({2}{U}, Discard this card: Draw a card.)\nWhen you cycle this card, counter target activated or triggered ability you don't control.", "colors": ["U"], "color_identity": ["U"], "keywords": ["Flying", "Flash", "Cycling"], "power": "3", "toughness": "1", "cmc": 3, "layout": "normal"}, "Iroh, Dragon of the West": {"name": "Iroh, Dragon of the West", "mana_cost": "{2}{R}{R}", "type_line": "Legendary Creature — Human Noble Ally", "oracle_text": "Haste\nMentor (Whenever this creature attacks, put a +1/+1 counter on target attacking creature with lesser power.)\nAt the beginning of combat on your turn, each creature you control with a counter on it gains firebending 2 until end of turn. (Whenever it attacks, add {R}{R}. This mana lasts until end of combat.)", "colors": ["R"], "color_identity": ["R"], "keywords": ["Mentor", "Haste"], "power": "4", "toughness": "4", "cmc": 4, "layout": "normal"}, "Drafna, Founder of Lat-Nam": {"name": "Drafna, Founder of Lat-Nam", "mana_cost": "{1}{U}", "type_line": "Legendary Creature — Human Artificer Advisor", "oracle_text": "{1}{U}: Return target artifact you control to its owner's hand.\n{3}, {T}: Copy target artifact spell you control. (The copy becomes a token.)", "colors": ["U"], "color_identity": ["U"], "keywords": [], "power": "2", "toughness": "1", "cmc": 2, "layout": "normal"}, "Mythos of Snapdax": {"name": "Mythos of Snapdax", "mana_cost": "{2}{W}{W}", "type_line": "Sorcery", "oracle_text": "Each player chooses an artifact, a creature, an enchantment, and a planeswalker from among the nonland permanents they control, then sacrifices the rest. If {B}{R} was spent to cast this spell, you choose the permanents for each player instead.", "colors": ["W"], "color_identity": ["B", "R", "W"], "keywords": [], "cmc": 4, "layout": "normal"}, "Nissa, Steward of Elements": {"name": "Nissa, Steward of Elements", "mana_cost": "{X}{G}{U}", "type_line": "Legendary Planeswalker — Nissa", "oracle_text": "+2: Scry 2.\n0: Look at the top card of your library. If it's a land card or a creature card with mana value less than or equal to the number of loyalty counters on Nissa, you may put that card onto the battlefield.\n−6: Untap up to two target lands you control. They become 5/5 Elemental creatures with flying and haste until end of turn. They're still lands.", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": ["Scry"], "loyalty": "X", "cmc": 2, "layout": "normal"}, "Faith's Reward": {"name": "Faith's Reward", "mana_cost": "{3}{W}", "type_line": "Instant", "oracle_text": "Return to the battlefield all permanent cards in your graveyard that were put there from the battlefield this turn.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 4, "layout": "normal"}, "Azlask, the Swelling Scourge": {"name": "Azlask, the Swelling Scourge", "mana_cost": "{3}", "type_line": "Legendary Creature — Eldrazi", "oracle_text": "Whenever Azlask or another colorless creature you control dies, you get an experience counter.\n{W}{U}{B}{R}{G}: Creatures you control get +X/+X until end of turn, where X is the number of experience counters you have. Scions and Spawns you control gain indestructible and annihilator 1 until end of turn.", "colors": [], "color_identity": ["B", "G", "R", "U", "W"], "keywords": [], "power": "2", "toughness": "2", "cmc": 3, "layout": "normal"}, "Mutinous Massacre": {"name": "Mutinous Massacre", "mana_cost": "{3}{B}{B}{R}{R}", "type_line": "Sorcery", "oracle_text": "Choose odd or even. Destroy each creature with mana value of the chosen quality. Then gain control of all creatures until end of turn. Untap them. They gain haste until end of turn. (Zero is even.)", "colors": ["B", "R"], "color_identity": ["B", "R"], "keywords": [], "cmc": 7, "layout": "normal"}, "Plague of Vermin": {"name": "Plague of Vermin", "mana_cost": "{6}{B}", "type_line": "Sorcery", "oracle_text": "Starting with you, each player may pay any amount of life. Repeat this process until no one pays life. Each player creates a 1/1 black Rat creature token for each 1 life they paid this way.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 7, "layout": "normal"}, "Zero Point Ballad": {"name": "Zero Point Ballad", "mana_cost": "{X}{B}", "type_line": "Sorcery", "oracle_text": "Destroy all creatures with toughness X or less. You lose X life. If X is 6 or more, return a creature card put into a graveyard this way to the battlefield under your control.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 1, "layout": "normal"}, "Mass of Mysteries": {"name": "Mass of Mysteries", "mana_cost": "{W}{U}{B}{R}{G}", "type_line": "Legendary Creature — Elemental", "oracle_text": "First strike, vigilance, trample\nAt the beginning of combat on your turn, another target Elemental you control gains myriad until end of turn. (Whenever it attacks, for each opponent other than defending player, you may create a token copy that's tapped and attacking that player or a planeswalker they control. Exile the tokens at end of combat.)", "colors": ["B", "G", "R", "U", "W"], "color_identity": ["B", "G", "R", "U", "W"], "keywords": ["Vigilance", "First strike", "Trample"], "power": "5", "toughness": "5", "cmc": 5, "layout": "normal"}, "Gix's Command": {"name": "Gix's Command", "mana_cost": "{3}{B}{B}", "type_line": "Sorcery", "oracle_text": "Choose two —\n• Put two +1/+1 counters on up to one creature. It gains lifelink until end of turn.\n• Destroy each creature with power 2 or less.\n• Return up to two creature cards from your graveyard to your hand.\n• Each opponent sacrifices a creature with the greatest power among creatures they control.", "colors": ["B"], "color_identity": ["B"], "keywords": [], "cmc": 5, "layout": "normal"}, "Charitable Levy": {"name": "Charitable Levy", "mana_cost": "{1}{W}", "type_line": "Enchantment", "oracle_text": "Noncreature spells cost {1} more to cast.\nWhenever a player casts a noncreature spell, put a collection counter on this enchantment. Then if there are three or more collection counters on it, sacrifice it. If you do, draw a card, then you may search your library for a Plains card, put it onto the battlefield tapped, then shuffle.", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 2, "layout": "normal"}, "Imposing Grandeur": {"name": "Imposing Grandeur", "mana_cost": "{4}{R}", "type_line": "Sorcery", "oracle_text": "Each player may discard their hand and draw cards equal to the greatest mana value of a commander they own on the battlefield or in the command zone.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "cmc": 5, "layout": "normal"}, "Ochre Jelly": {"name": "Ochre Jelly", "mana_cost": "{X}{G}", "type_line": "Creature — Ooze", "oracle_text": "Trample\nThis creature enters with X +1/+1 counters on it.\nSplit — When this creature dies, if it had two or more +1/+1 counters on it, create a token that's a copy of it at the beginning of the next end step. The token enters with half that many +1/+1 counters on it, rounded down.", "colors": ["G"], "color_identity": ["G"], "keywords": ["Trample"], "power": "0", "toughness": "0", "cmc": 1, "layout": "normal"}, "Elrond, Master of Healing": {"name": "Elrond, Master of Healing", "mana_cost": "{2}{G}{U}", "type_line": "Legendary Creature — Elf Noble", "oracle_text": "Whenever you scry, put a +1/+1 counter on each of up to X target creatures, where X is the number of cards looked at while scrying this way.\nWhenever a creature you control with a +1/+1 counter on it becomes the target of a spell or ability an opponent controls, you may draw a card.", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": [], "power": "4", "toughness": "4", "cmc": 4, "layout": "normal"}};
const put = (t, i, name, zone = 'battlefield') => mk(t, i, zone, { id: `z${++uid}`, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, colors: [], keywords: [], ...REAL[name], color_identity: [] });
const castC = (t, c, pick, i = 0) => { mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (r.ok) settle(t, pick); else console.log(`cast: ${r.error}`); return r; };

section('every card is read');
for (const name of Object.keys(REAL)) { const r = supported({ id: 'q', ...REAL[name] }); const u = r.unsupported.filter(x => !x.startsWith('Static: ')); /* rules-audit.mjs judges static lines apart */ check(`${name} is automatic`, !u.length, JSON.stringify(u)); }

const notes = t => t.game.log.slice(0, 12).map(e => e.text).join(' / ');
const sorceryTime = t => { main(t); t.game.flow.priority = { holderId: pid(t, 0), passed: [] }; };
const fakeAbility = (t, i, label) => { const o = { id: `stk${++uid}`, kind: 'ability', controllerId: pid(t, i), playerId: pid(t, i), label, name: label, text: 'Draw a card.', effects: [{ kind: 'draw', scope: 'you', amount: 1 }], effectBindings: {}, sourceId: null }; t.game.stack.push(o); return o; };

section('Temporal Extortion');
for (const pays of [false, true]) {
  const t = base(); sorceryTime(t);
  const before = life(t, 1);
  const c = put(t, 0, 'Temporal Extortion', 'hand');
  castC(t, c, d => (/half your life/.test(d.prompt || '') ? (pays && d.playerId === pid(t, 1) ? 'yes' : 'no') : undefined));
  check(pays ? 'an opponent pays half their life' : 'nobody pays: no life lost', life(t, 1) === (pays ? before - Math.ceil(before / 2) : before) && life(t, 0) === before, `${life(t, 0)} ${life(t, 1)} ${notes(t)}`);
  check(pays ? 'and the spell is countered: no extra turn' : 'and the extra turn is taken', /Temporal Extortion is countered/.test(notes(t)) === pays && /extra turn/i.test(t.game.log.map(e => e.text).join('|')) === !pays, notes(t));
  check('every player was offered in turn order', asked.filter(d => /half your life/.test(d.prompt || '')).map(d => d.playerId).join() === [pid(t, 0), pid(t, 1)].join(), asked.map(d => d.prompt).join('|'));
}

section('Whirlwind Denial');
{
  const t = base(); main(t); mana(t, 1);
  const c = put(t, 0, 'Whirlwind Denial', 'hand');
  mana(t); sorceryTime(t);
  const paid = fakeAbility(t, 1, 'Paid ability'), unpaid = fakeAbility(t, 1, 'Unpaid ability'), mine = fakeAbility(t, 0, 'My ability');
  const hand1 = hand(t, 1), hand0 = hand(t, 0);
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t, d => (d.kind === 'choose-many' && /Pay \{4\}/.test(d.prompt) ? [paid.id] : undefined));
  check('the paid ability resolves, the unpaid one is countered', hand(t, 1) === hand1 + 1 && /Unpaid ability is countered/.test(notes(t)) && !/Paid ability is countered/.test(notes(t).replace(/Unpaid/g, '')), notes(t));
  check('my own ability is not touched', hand(t, 0) === hand0, `${hand(t, 0)} ${hand0}`);
  check('the opponent was the one asked', asked.some(d => d.kind === 'choose-many' && d.playerId === pid(t, 1)));
}
{
  const t = base(); main(t);
  const c = put(t, 0, 'Whirlwind Denial', 'hand');
  mana(t); sorceryTime(t);
  fakeAbility(t, 1, 'Unpaid ability');
  const hand1 = hand(t, 1);
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t);
  check('with no mana the opponent is not asked and it is countered', hand(t, 1) === hand1 && !asked.some(d => /Pay \{4\}/.test(d.prompt || '')), notes(t));
}

section('Nimble Obstructionist');
{
  const t = base(); main(t); mana(t); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const c = put(t, 0, 'Nimble Obstructionist', 'hand');
  const theirs = fakeAbility(t, 1, 'Their ability');
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const hand1 = hand(t, 1);
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: 'special:cycling' }, t.as(0));
  check('it is cycled', r.ok && zoneOf(t, c) === 'graveyard', r.error);
  settle(t, d => (d.options?.some(o => o.id === theirs.id) ? theirs.id : undefined));
  check('their ability is countered', hand(t, 1) === hand1 && /Their ability is countered/.test(notes(t)), notes(t));
}

section("Faith's Reward");
{
  const t = base(); main(t);
  const bear = creature(t, 0, 'Fallen Cub'), aura = perm(t, 0, 'Test Ward', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'), host = creature(t, 0, 'Host'), land = mk(t, 0, 'battlefield', LAND());
  const old = mk(t, 0, 'graveyard', BEAR('Old Cub')), milled = mk(t, 0, 'graveyard', BEAR('Milled Cub'));
  const theirs = creature(t, 1, 'Their Cub');
  for (const c of [bear, aura, land]) moveCard(t.game, c.instanceId, 'graveyard');
  moveCard(t.game, theirs.instanceId, 'graveyard');
  castC(t, put(t, 0, "Faith's Reward", 'hand'), pickId(host));
  check('the permanents that died this turn return', zoneOf(t, bear) === 'battlefield' && zoneOf(t, land) === 'battlefield' && zoneOf(t, aura) === 'battlefield', `${zoneOf(t, bear)} ${zoneOf(t, land)} ${zoneOf(t, aura)} ${notes(t)}`);
  check('the Aura comes back on a creature', !!live(t, aura)?.attachedTo, String(live(t, aura)?.attachedTo));
  check('cards put there otherwise, and the opponent’s, stay', zoneOf(t, old) === 'graveyard' && zoneOf(t, milled) === 'graveyard' && zoneOf(t, theirs) === 'graveyard');
}

section('Reyhan');
for (const counters of [2, 0]) {
  const t = base(); main(t);
  const r = put(t, 0, 'Reyhan, Last of the Abzan'); r.counters = { '+1/+1': 3 }; const a = creature(t, 0, 'Grower'), b = creature(t, 0, 'Heir');
  if (counters) a.counters = { '+1/+1': counters };
  die(t, a, d => pickId(b)(d));
  check(counters ? 'its counters go to the chosen creature' : 'no counters: nothing triggers', (live(t, b).counters?.['+1/+1'] || 0) === counters && (counters ? true : !asked.length), `${JSON.stringify(live(t, b).counters)} ${asked.length} ${notes(t)}`);
}
{
  const t = base(); main(t);
  const r = put(t, 0, 'Reyhan, Last of the Abzan'); r.counters = { '+1/+1': 3 }; const b = creature(t, 0, 'Heir'), a = creature(t, 0, 'Grower'); a.counters = { '+1/+1': 1 };
  moveCard(t.game, a.instanceId, 'command', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pickId(b));
  check('put into the command zone counts too', live(t, b).counters?.['+1/+1'] === 1, JSON.stringify(live(t, b).counters));
}

section('Drafna');
{
  const t = base(); main(t); mana(t);
  const d = put(t, 0, 'Drafna, Founder of Lat-Nam');
  const art = mk(t, 0, 'hand', card('Test Idol', 'Artifact', '', { cost: '{5}', cmc: 5 }));
  sorceryTime(t);
  t.P(0).deck.hand.splice(t.P(0).deck.hand.findIndex(x => x.instanceId === art.instanceId), 1); art.zone = 'stack';
  t.game.stack.push({ id: 'stk-idol', kind: 'spell', controllerId: pid(t, 0), playerId: pid(t, 0), label: 'Test Idol', name: 'Test Idol', card: art, effects: [], effectBindings: {} });
  const before = bf(t, 0).length;
  const a = activate(t, d, /Copy target artifact spell/, undefined);
  check('the ability is used', a.ok, a.error);
  check('the artifact and a token copy of it are on the battlefield', named(t, 0, 'Test Idol').length === 2 && named(t, 0, 'Test Idol').filter(x => x.token).length === 1, `${named(t, 0, 'Test Idol').length} ${notes(t)}`);
  check('the tap cost is paid', live(t, d).tapped === true);
}

section('Azlask');
{
  const t = base(); main(t); mana(t);
  const az = put(t, 0, 'Azlask, the Swelling Scourge'), spawn = creature(t, 0, 'Spawnling', 0, 1, 'Creature — Eldrazi Spawn'), bear = creature(t, 0, 'Plain');
  t.P(0).counters = { ...(t.P(0).counters || {}), experience: 2 }; t.P(0).experience = t.P(0).experience ?? undefined;
  die(t, creature(t, 0, 'Husk', 1, 1, 'Creature — Eldrazi', { colors: [] }));
  const r = activate(t, az, /Creatures you control get/);
  const x = effectivePower(live(t, bear), definitionFor(t.game, bear), t.game) - 2;
  check('creatures get +X/+X for the experience counters', r.ok && x >= 1, `${r.error} ${x} ${JSON.stringify(t.P(0))?.slice(0, 200)}`);
  check('Spawns gain indestructible and annihilator', cardHasKeyword(live(t, spawn), definitionFor(t.game, spawn), 'indestructible', t.game) && (live(t, spawn).temporaryEffects || []).some(e => e.keyword === 'annihilator 1'));
  check('others do not', !cardHasKeyword(live(t, bear), definitionFor(t.game, bear), 'indestructible', t.game));
  const victim = perm(t, 1, 'Junk', 'Artifact', '');
  const junk2 = mk(t, 1, 'battlefield', LAND());
  t.game.phase = 'precombat-main';
  t.do(0, { type: 'next-phase' }); settle(t);
  const at = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: spawn.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  settle(t);
  check('the granted annihilator makes the defender sacrifice', at.ok && [victim, junk2].filter(c => zoneOf(t, c) === 'graveyard').length === 1, `${at.error} ${notes(t)}`);
}

section('Iroh');
{
  const t = base(); main(t);
  put(t, 0, 'Iroh, Dragon of the West');
  const a = creature(t, 0, 'Counted'), b = creature(t, 0, 'Bare'); a.counters = { '+1/+1': 1 };
  fire(t, { type: 'phase-start', phase: 'combat', step: 'beginning', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  if (!(live(t, a).temporaryEffects || []).length) { t.do(0, { type: 'next-phase' }); settle(t); }
  const has2 = c => (live(t, c).temporaryEffects || []).some(e => e.keyword === 'firebending 2');
  check('only a creature with a counter gains firebending 2', has2(a) && !has2(b), `${has2(a)} ${has2(b)} ${notes(t)}`);
}

section('Plague of Vermin');
{
  const t = base(); sorceryTime(t);
  const a = life(t, 0), b = life(t, 1);
  const rounds = { [pid(t, 0)]: [3, 0, 0], [pid(t, 1)]: [1, 2, 0] };
  const seen = { [pid(t, 0)]: 0, [pid(t, 1)]: 0 };
  castC(t, put(t, 0, 'Plague of Vermin', 'hand'), d => (d.kind === 'number' && /any amount of life/.test(d.prompt) ? rounds[d.playerId][seen[d.playerId]++] || 0 : undefined));
  const rats = i => named(t, i, 'Rat').length;
  check('each pays what they chose, over rounds', life(t, 0) === a - 3 && life(t, 1) === b - 3, `${life(t, 0)} ${life(t, 1)} ${notes(t)}`);
  check('and gets a Rat for each life', rats(0) === 3 && rats(1) === 3, `${rats(0)} ${rats(1)}`);
  check('it stops after a round in which nobody pays', seen[pid(t, 0)] === 3 && seen[pid(t, 1)] === 3, JSON.stringify(seen));
}

section('Mog, Moogle Warrior');
for (const mode of ['both', 'none', 'land']) {
  const t = base(); main(t);
  const mog = put(t, 0, 'Mog, Moogle Warrior');
  const mine = mk(t, 0, 'hand', BEAR('Pitched Cub')), theirs = mk(t, 1, 'hand', LAND());
  const h0 = hand(t, 0), h1 = hand(t, 1);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => {
    if (d.kind !== 'choose-many') return undefined;
    if (mode === 'none') return [];
    if (d.playerId === pid(t, 0)) return mode === 'land' ? [] : [mine.instanceId];
    return [theirs.instanceId];
  });
  const moogles = named(t, 0, 'Moogle').length;
  if (mode === 'both') check('both discard and draw; a Moogle and a counter on each Moogle', zoneOf(t, mine) === 'graveyard' && zoneOf(t, theirs) === 'graveyard' && hand(t, 0) === h0 && hand(t, 1) === h1 && moogles === 1 && live(t, mog).counters?.['+1/+1'] === 1, `${moogles} ${JSON.stringify(live(t, mog).counters)} ${hand(t, 0)}/${h0} ${notes(t)}`);
  if (mode === 'none') check('nobody discards: nothing happens', hand(t, 0) === h0 && moogles === 0 && !live(t, mog).counters?.['+1/+1'], notes(t));
  if (mode === 'land') check('only a land discarded: a counter, no token', moogles === 0 && live(t, mog).counters?.['+1/+1'] === 1 && zoneOf(t, mine) === 'hand', `${moogles} ${notes(t)}`);
}

section('Zero Point Ballad');
for (const X of [6, 2]) {
  const t = base(); sorceryTime(t);
  const small = creature(t, 1, 'Small', 2, 2), mid = creature(t, 1, 'Mid', 5, 5), big = creature(t, 0, 'Big', 9, 9);
  const a = life(t, 0);
  castC(t, put(t, 0, 'Zero Point Ballad', 'hand'), d => (d.kind === 'number' ? X : pickId(mid)(d)));
  check(`X=${X}: creatures with toughness X or less die, I lose X`, zoneOf(t, big) === 'battlefield' && zoneOf(t, small) === 'graveyard' && life(t, 0) === a - X, `${zoneOf(t, small)} ${life(t, 0)} ${a} ${notes(t)}`);
  if (X === 6) check('6 or more: the chosen destroyed creature returns under my control', zoneOf(t, mid) === 'battlefield' && bf(t, 0).some(c => c.instanceId === mid.instanceId), zoneOf(t, mid));
  else check('less than 6: nothing returns', zoneOf(t, mid) === 'battlefield' && !bf(t, 0).some(c => c.instanceId === mid.instanceId) && zoneOf(t, small) === 'graveyard');
}

section('Mythos of Snapdax');
for (const br of [false, true]) {
  const t = base(); sorceryTime(t);
  const c1 = creature(t, 0, 'Mine A'), c2 = creature(t, 0, 'Mine B'), l = mk(t, 0, 'battlefield', LAND());
  const d1 = creature(t, 1, 'Theirs A'), d2 = creature(t, 1, 'Theirs B'), art = perm(t, 1, 'Thing', 'Artifact', '');
  const card1 = put(t, 0, 'Mythos of Snapdax', 'hand');
  const give = (color, n) => t.edit({ kind: 'mana', playerId: pid(t, 0), color, delta: n, amount: n });
  give('W', br ? 2 : 4); if (br) { give('B', 1); give('R', 1); }
  const r = t.ctl.dispatch({ type: 'play', instanceId: card1.instanceId }, t.as(0));
  settle(t, d => (d.options?.some(o => o.id === d2.instanceId) ? d2.instanceId : d.options?.some(o => o.id === c2.instanceId) ? c2.instanceId : undefined));
  check(`${br ? '{B}{R} spent' : 'no {B}{R}'}: the chosen ones and lands survive`, r.ok && zoneOf(t, c2) === 'battlefield' && zoneOf(t, c1) === 'graveyard' && zoneOf(t, d2) === 'battlefield' && zoneOf(t, d1) === 'graveyard' && zoneOf(t, art) === 'battlefield' && zoneOf(t, l) === 'battlefield', `${r.error} ${zoneOf(t, c1)} ${zoneOf(t, d1)} ${notes(t)}`);
  const who = asked.filter(d => /eep which/.test(d.prompt || '')).map(d => d.playerId);
  check(br ? 'I choose for everyone' : 'each player chooses their own', br ? who.every(x => x === pid(t, 0)) && who.length === 2 : who.includes(pid(t, 1)) && who.includes(pid(t, 0)), `${who.join()} ${JSON.stringify(t.P(0).manaPool)}`);
}

section('Mutinous Massacre');
for (const parity of ['odd', 'even']) {
  const t = base(); sorceryTime(t);
  const odd = creature(t, 1, 'Odd', 2, 2, 'Creature — Bear', { cmc: 3 }), even = creature(t, 1, 'Even', 2, 2, 'Creature — Bear', { cmc: 2 }), tok = creature(t, 0, 'Zero', 2, 2);
  even.tapped = true; odd.tapped = true;
  castC(t, put(t, 0, 'Mutinous Massacre', 'hand'), d => (d.options?.some(o => o.id === 'odd') ? parity : undefined));
  const dead = parity === 'odd' ? [odd] : [even, tok], alive = parity === 'odd' ? even : odd;
  check(`${parity}: those die`, dead.every(c => zoneOf(t, c) === 'graveyard') && zoneOf(t, alive) === 'battlefield', `${zoneOf(t, odd)} ${zoneOf(t, even)} ${zoneOf(t, tok)} ${notes(t)}`);
  check('the rest are mine until end of turn, untapped with haste', bf(t, 0).some(c => c.instanceId === alive.instanceId) && !live(t, alive).tapped && cardHasKeyword(live(t, alive), definitionFor(t.game, alive), 'haste', t.game), notes(t));
  t.end(0);
  check('and go back afterwards', bf(t, 1).some(c => c.instanceId === alive.instanceId));
}

section('Nissa');
for (const [what, ok] of [[card('Top Land', 'Land'), true], [BEAR('Cheap', { cmc: 2 }), true], [BEAR('Dear', { cmc: 6 }), false], [card('Bolt', 'Instant', '', { cmc: 1 }), false]]) {
  const t = base(); sorceryTime(t);
  const n = put(t, 0, 'Nissa, Steward of Elements'); n.counters = { loyalty: 3 };
  const [c] = top(t, 0, [what]);
  const r = activate(t, n, /Look at the top card/, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  check(`${what.name}: ${ok ? 'put onto the battlefield' : 'stays on top'}`, r.ok && zoneOf(t, c) === (ok ? 'battlefield' : 'remainingLibrary') && live(t, n).counters.loyalty === 3 && (ok || lib(t, 0)[0].instanceId === c.instanceId), `${r.error} ${zoneOf(t, c)} ${notes(t)}`);
}
{
  const t = base(); sorceryTime(t);
  const n = put(t, 0, 'Nissa, Steward of Elements'); n.counters = { loyalty: 7 };
  const l = mk(t, 0, 'battlefield', LAND()); l.tapped = true;
  const r = activate(t, n, /Untap up to two target lands/, pickId(l));
  check('−6 untaps the land, makes it a creature and costs 6', r.ok && live(t, n).counters.loyalty === 1 && !live(t, l).tapped && effectivePower(live(t, l), definitionFor(t.game, l), t.game) === 5, `${r.error} ${live(t, n)?.counters?.loyalty} ${live(t, l)?.tapped} ${effectivePower(live(t, l), definitionFor(t.game, l), t.game)}`);
}

section('Waltz of Rage');
{
  const t = base(); sorceryTime(t);
  const big = creature(t, 0, 'Dancer', 3, 6), mine = creature(t, 0, 'Partner', 1, 1), theirs = creature(t, 1, 'Foe', 1, 1);
  const w = put(t, 0, 'Waltz of Rage', 'hand'), lib0 = lib(t, 0).length;
  castC(t, w, pickId(big));
  check('each other creature takes the damage', zoneOf(t, mine) === 'graveyard' && zoneOf(t, theirs) === 'graveyard' && zoneOf(t, big) === 'battlefield', notes(t));
  check('one card is exiled for my creature that died (not for theirs)', lib(t, 0).length === lib0 - 1 && t.P(0).deck.exile.length >= 1, `${lib0} ${lib(t, 0).length} ${notes(t)}`);
  die(t, big);
  check('a later death this turn exiles another', lib(t, 0).length === lib0 - 2, `${lib(t, 0).length}`);
}

section('Charitable Levy');
for (const [have, search] of [[1, true], [2, true], [2, false]]) {
  const t = base(); main(t);
  const levy = put(t, 0, 'Charitable Levy'); levy.counters = { collection: have };
  const [drawn, plains, other] = top(t, 0, [BEAR('Drawn'), card('Test Plains', 'Basic Land — Plains'), BEAR('Other')]);
  const h0 = hand(t, 0);
  fire(t, { type: 'spell-cast', controllerId: pid(t, 1), playerId: pid(t, 1), sourceId: 'zz', typeLine: 'Instant', definitionId: 'none' }, d => (/Search your library/.test(d.prompt) ? (search ? 'yes' : 'no') : d.options?.some(o => o.id === plains.instanceId) ? plains.instanceId : undefined));
  if (have === 1) check('second counter: nothing else happens', zoneOf(t, levy) === 'battlefield' && live(t, levy).counters.collection === 2 && hand(t, 0) === h0 && !asked.length, `${zoneOf(t, levy)} ${asked.length} ${notes(t)}`);
  else {
    check('third counter: sacrificed and a card drawn', zoneOf(t, levy) === 'graveyard' && zoneOf(t, drawn) === 'hand', `${zoneOf(t, levy)} ${zoneOf(t, drawn)} ${notes(t)}`);
    check(search ? 'the Plains enters tapped' : 'no search: the Plains stays', search ? zoneOf(t, plains) === 'battlefield' && live(t, plains).tapped : zoneOf(t, plains) === 'remainingLibrary' && lib(t, 0)[0].instanceId === plains.instanceId, `${zoneOf(t, plains)} ${notes(t)}`);
  }
}

section('Imposing Grandeur');
{
  const t = base(); sorceryTime(t);
  const keep = [mk(t, 1, 'hand', BEAR('Theirs'))], mine = mk(t, 0, 'hand', BEAR('Mine'));
  const h1 = hand(t, 1);
  const mvOf = i => Math.max(0, ...(t.P(i).commanders || []).map(k => Number(t.game.cardDefinitions[k.cardId]?.manaValue ?? t.game.cardDefinitions[k.cardId]?.cmc ?? 0)));
  castC(t, put(t, 0, 'Imposing Grandeur', 'hand'), d => (/Discard your hand/.test(d.prompt) ? (d.playerId === pid(t, 0) ? 'yes' : 'no') : undefined));
  check('the one who said yes discards and draws the commander mana value', mvOf(0) > 0 && hand(t, 0) === mvOf(0) && zoneOf(t, mine) === 'graveyard', `${hand(t, 0)} ${mvOf(0)} ${zoneOf(t, mine)} ${notes(t)}`);
  check('the one who said no keeps their hand', hand(t, 1) === h1 && zoneOf(t, keep[0]) === 'hand');
}

section("Gix's Command");
{
  const r = comp("Put two +1/+1 counters on up to one creature. It gains lifelink until end of turn.", "Gix's Command");
  for (const pickOne of [true, false]) {
    const t = base(); main(t);
    const a = creature(t, 1, 'Chosen');
    t.game.stack.push({ id: 'gix1', kind: 'ability', controllerId: pid(t, 0), playerId: pid(t, 0), label: 'Gix', name: "Gix's Command", text: 'x', effects: r.effects, effectBindings: {} });
    t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    settle(t, d => (d.kind === 'choose-many' ? (pickOne ? [a.instanceId] : []) : undefined));
    check(pickOne ? 'two counters and lifelink on the chosen creature' : 'none chosen: nothing', (live(t, a).counters?.['+1/+1'] || 0) === (pickOne ? 2 : 0) && cardHasKeyword(live(t, a), definitionFor(t.game, a), 'lifelink', t.game) === pickOne, `${JSON.stringify(live(t, a).counters)} ${notes(t)}`);
  }
  const t = base(); sorceryTime(t);
  const big = creature(t, 1, 'Big', 5, 5), small = creature(t, 0, 'Small', 2, 2);
  const c = put(t, 0, "Gix's Command", 'hand');
  castC(t, c, d => (d.kind === 'choose-many' && d.options.some(o => /Put two/.test(o.label)) ? d.options.filter(o => /Put two|power 2 or less/.test(o.label)).map(o => o.id) : d.kind === 'choose-many' ? [big.instanceId] : undefined));
  check('cast with two modes: counters on the big one, the small one dies', (live(t, big).counters?.['+1/+1'] || 0) === 2 && zoneOf(t, small) === 'graveyard', `${asked.map(d => d.prompt + ':' + d.options?.map(o => o.label)).join('|')} ${notes(t)}`);
}

section('Elrond');
{
  const t = base(); main(t);
  put(t, 0, 'Elrond, Master of Healing');
  const a = creature(t, 0, 'One'), b = creature(t, 0, 'Two'), c = creature(t, 0, 'Three');
  fire(t, { type: 'scry', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 2, looked: 2 }, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  const q = asked.find(d => d.kind === 'choose-many');
  check('up to X targets, X the cards looked at', q && q.max === 2, `${q?.max} ${notes(t)}`);
  check('each gets a counter', live(t, a).counters?.['+1/+1'] === 1 && live(t, b).counters?.['+1/+1'] === 1 && !live(t, c).counters?.['+1/+1'], notes(t));
}

section('Ochre Jelly');
for (const n of [5, 1]) {
  const t = base(); main(t);
  const j = put(t, 0, 'Ochre Jelly'); j.counters = { '+1/+1': n };
  die(t, j);
  check('nothing yet', !named(t, 0, 'Ochre Jelly').length);
  main(t); for (let k = 0; k < 8 && t.game.turnNumber === 1 && !named(t, 0, 'Ochre Jelly').length; k++) { const r = t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); if (!r.ok) break; settle(t); }
  const tok = named(t, 0, 'Ochre Jelly')[0];
  check(n >= 2 ? 'at the end step a token copy with half the counters' : 'one counter: no token', n >= 2 ? !!tok?.token && tok.counters?.['+1/+1'] === 2 : !tok, `${tok?.counters && JSON.stringify(tok.counters)} ${notes(t)}`);
}

section('Mass of Mysteries');
{
  const t = base(); main(t);
  const mass = put(t, 0, 'Mass of Mysteries'), elf = creature(t, 0, 'Sprite', 2, 2, 'Creature — Elemental'), bear = creature(t, 0, 'Bear');
  t.do(0, { type: 'next-phase' }); settle(t);
  check('the other Elemental gains myriad', (live(t, elf).temporaryEffects || []).some(e => e.keyword === 'myriad') && !(live(t, bear).temporaryEffects || []).some(e => e.keyword === 'myriad'), `${asked.map(d => d.options?.map(o => o.label))} ${notes(t)}`);
  check('itself is not offered', !asked.some(d => d.options?.some(o => o.id === mass.instanceId)));
}

section('statics and second lines on these cards');
{
  const t = base(); sorceryTime(t);
  put(t, 0, 'Charitable Levy');
  const c = mk(t, 0, 'hand', card('Test Trinket', 'Artifact', '', { cost: '{1}', cmc: 1 }));
  check('Charitable Levy: a noncreature spell costs {1} more', costChanges(t.game, t.P(0), definitionFor(t.game, c), c).delta === 1);
}
{
  const t = base(); main(t);
  put(t, 0, 'Elrond, Master of Healing');
  const a = creature(t, 0, 'One'); a.counters = { '+1/+1': 1 };
  const h0 = hand(t, 0);
  fire(t, { type: 'becomes-target', sourceId: a.instanceId, definitionId: a.definitionId, typeLine: 'Creature — Bear', controllerId: pid(t, 0), byPlayerId: pid(t, 1), bySourceId: 'zz', byKind: 'spell', firstThisTurn: true }, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  check('Elrond: targeted by an opponent, draw a card', hand(t, 0) === h0 + 1, notes(t));
}
{
  const t = base(); main(t);
  put(t, 0, 'Mass of Mysteries'); const elf = creature(t, 0, 'Sprite', 2, 2, 'Creature — Elemental'); elf.enteredTurn = 0;
  const three = newGame; t.do(0, { type: 'next-phase' }); settle(t);
  attack(t, [elf]);
  check('Mass of Mysteries: with one opponent myriad makes no extra token', named(t, 0, 'Sprite').length === 1);
}

section('Drafna returns an artifact; Elrond ignores my own targeting');
{
  const t = base(); sorceryTime(t); mana(t);
  const d = put(t, 0, 'Drafna, Founder of Lat-Nam'), art = perm(t, 0, 'Test Idol', 'Artifact', '');
  const r = activate(t, d, /Return target artifact/, pickId(art));
  check('the artifact returns to hand', r.ok && zoneOf(t, art) === 'hand', `${r.error} ${zoneOf(t, art)}`);
}
{
  const t = base(); main(t);
  put(t, 0, 'Elrond, Master of Healing');
  const a = creature(t, 0, 'One'); a.counters = { '+1/+1': 1 };
  const h0 = hand(t, 0);
  fire(t, { type: 'becomes-target', sourceId: a.instanceId, definitionId: a.definitionId, controllerId: pid(t, 0), byPlayerId: pid(t, 0), byKind: 'spell', firstThisTurn: true });
  check('my own spell does not make me draw', hand(t, 0) === h0);
}

done();
