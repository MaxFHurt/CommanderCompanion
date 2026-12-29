// Card rules batch 78 (agent C): each new wording played through the real game (effects-b188C.js).
//   node tests/node/b340.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(340);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b188C-def-${++uid}`;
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
const ORACLE = [{"name":"Mild-Mannered Librarian","mana_cost":"{G}","type_line":"Creature — Human","oracle_text":"{3}{G}: This creature becomes a Werewolf. Put two +1/+1 counters on it and you draw a card. Activate only once.","colors":["G"],"keywords":[],"power":"1","toughness":"1","cmc":1},
  {"name":"Loxodon Peacekeeper","mana_cost":"{1}{W}","type_line":"Creature — Elephant Soldier","oracle_text":"At the beginning of your upkeep, the player with the lowest life total gains control of this creature. If two or more players are tied for lowest life total, you choose one of them, and that player gains control of this creature.","colors":["W"],"keywords":[],"power":"4","toughness":"4","cmc":2},
  {"name":"Steer Clear","mana_cost":"{W}","type_line":"Instant","oracle_text":"Steer Clear deals 2 damage to target attacking or blocking creature. Steer Clear deals 4 damage to that creature instead if you controlled a Mount as you cast this spell.","colors":["W"],"keywords":[],"power":null,"toughness":null,"cmc":1},
  {"name":"Lethal Exploit","mana_cost":"{1}{B}","type_line":"Instant","oracle_text":"Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast this spell. (Equipment, Auras you control, and counters are modifications.)","colors":["B"],"keywords":[],"power":null,"toughness":null,"cmc":2},
  {"name":"Unruly Krasis","mana_cost":"{1}{G}{U}","type_line":"Creature — Shark Octopus Lizard","oracle_text":"Trample\nWhenever this creature attacks, you may have the base power and toughness of another target creature you control become X/X until end of turn, where X is this creature's power.\n{3}{G}{U}: Adapt 3. (If this creature has no +1/+1 counters on it, put three +1/+1 counters on it.)","colors":["G","U"],"keywords":["Adapt","Trample"],"power":"4","toughness":"4","cmc":3},
  {"name":"Watchers of the Dead","mana_cost":"{2}","type_line":"Artifact Creature — Cat","oracle_text":"Exile this creature: Each opponent chooses two cards in their graveyard and exiles the rest.","colors":[],"keywords":[],"power":"2","toughness":"2","cmc":2},
  {"name":"Global Ruin","mana_cost":"{4}{W}","type_line":"Sorcery","oracle_text":"Each player chooses from the lands they control a land of each basic land type, then sacrifices the rest.","colors":["W"],"keywords":[],"power":null,"toughness":null,"cmc":5},
  {"name":"Eye of Doom","mana_cost":"{4}","type_line":"Artifact","oracle_text":"When this artifact enters, each player chooses a nonland permanent and puts a doom counter on it.\n{2}, {T}, Sacrifice this artifact: Destroy each permanent with a doom counter on it.","colors":[],"keywords":[],"power":null,"toughness":null,"cmc":4},
  {"name":"Denying Wind","mana_cost":"{7}{U}{U}","type_line":"Sorcery","oracle_text":"Search target player's library for up to seven cards and exile them. Then that player shuffles.","colors":["U"],"keywords":[],"power":null,"toughness":null,"cmc":9},
  {"name":"Supreme Inquisitor","mana_cost":"{3}{U}{U}","type_line":"Creature — Human Wizard","oracle_text":"Tap five untapped Wizards you control: Search target player's library for up to five cards and exile them. Then that player shuffles.","colors":["U"],"keywords":[],"power":"1","toughness":"3","cmc":5},
  {"name":"Nightmare Incursion","mana_cost":"{5}{B}","type_line":"Sorcery","oracle_text":"Search target player's library for up to X cards, where X is the number of Swamps you control, and exile them. Then that player shuffles.","colors":["B"],"keywords":[],"power":null,"toughness":null,"cmc":6},
  {"name":"Sins of the Past","mana_cost":"{4}{B}{B}","type_line":"Sorcery","oracle_text":"Until end of turn, you may cast target instant or sorcery card from your graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead. Exile Sins of the Past.","colors":["B"],"keywords":[],"power":null,"toughness":null,"cmc":6},
  {"name":"Darigaaz, the Igniter","mana_cost":"{3}{B}{R}{G}","type_line":"Legendary Creature — Dragon","oracle_text":"Flying\nWhenever Darigaaz deals combat damage to a player, you may pay {2}{R}. If you do, choose a color, then that player reveals their hand and Darigaaz deals damage to the player equal to the number of cards of that color revealed this way.","colors":["B","G","R"],"keywords":["Flying"],"power":"6","toughness":"6","cmc":6},
  {"name":"Fickle Efreet","mana_cost":"{3}{R}","type_line":"Creature — Efreet","oracle_text":"Whenever this creature attacks or blocks, flip a coin at end of combat. If you lose the flip, an opponent gains control of this creature.","colors":["R"],"keywords":[],"power":"5","toughness":"2","cmc":4},
  {"name":"Nether Shadow","mana_cost":"{B}{B}","type_line":"Creature — Spirit","oracle_text":"Haste\nAt the beginning of your upkeep, if this card is in your graveyard with three or more creature cards above it, you may put this card onto the battlefield.","colors":["B"],"keywords":["Haste"],"power":"1","toughness":"1","cmc":2},
  {"name":"Skirk Drill Sergeant","mana_cost":"{1}{R}","type_line":"Creature — Goblin","oracle_text":"Whenever this creature or another Goblin dies, you may pay {2}{R}. If you do, reveal the top card of your library. If it's a Goblin permanent card, put it onto the battlefield. Otherwise, put it into your graveyard.","colors":["R"],"keywords":[],"power":"2","toughness":"1","cmc":2},
  {"name":"70,000 Light-Years from Home","mana_cost":"{1}{W}","type_line":"Sorcery","oracle_text":"Exile target creature or Spacecraft. Its controller may search their library for a basic land card, reveal it, put it into their hand, then shuffle.","colors":["W"],"keywords":[],"power":null,"toughness":null,"cmc":2},
  {"name":"Riptide Replicator","mana_cost":"{X}{4}","type_line":"Artifact","oracle_text":"As this artifact enters, choose a color and a creature type.\nThis artifact enters with X charge counters on it.\n{4}, {T}: Create an X/X creature token of the chosen color and type, where X is the number of charge counters on this artifact.","colors":[],"keywords":[],"power":null,"toughness":null,"cmc":4},
  {"name":"Twist Allegiance","mana_cost":"{6}{R}","type_line":"Sorcery","oracle_text":"You and target opponent each gain control of all creatures the other controls until end of turn. Untap those creatures. Those creatures gain haste until end of turn.","colors":["R"],"keywords":[],"power":null,"toughness":null,"cmc":7},
  {"name":"Breaking Wave","mana_cost":"{2}{U}{U}","type_line":"Sorcery","oracle_text":"You may cast this spell as though it had flash if you pay {2} more to cast it. (You may cast it any time you could cast an instant.)\nSimultaneously untap all tapped creatures and tap all untapped creatures.","colors":["U"],"keywords":[],"power":null,"toughness":null,"cmc":4},
  {"name":"Spiteful Shadows","mana_cost":"{1}{B}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature\nWhenever enchanted creature is dealt damage, it deals that much damage to its controller.","colors":["B"],"keywords":["Enchant"],"power":null,"toughness":null,"cmc":2},
  {"name":"Fractured Loyalty","mana_cost":"{1}{R}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature\nWhenever enchanted creature becomes the target of a spell or ability, that spell or ability's controller gains control of that creature. (This effect lasts indefinitely.)","colors":["R"],"keywords":["Enchant"],"power":null,"toughness":null,"cmc":2},
  {"name":"Dispense Justice","mana_cost":"{2}{W}","type_line":"Instant","oracle_text":"Target player sacrifices an attacking creature of their choice.\nMetalcraft — That player sacrifices two attacking creatures of their choice instead if you control three or more artifacts.","colors":["W"],"keywords":["Metalcraft"],"power":null,"toughness":null,"cmc":3},
  {"name":"Urza's Tome","mana_cost":"{2}","type_line":"Artifact — Book","oracle_text":"{3}, {T}: Draw a card. Then discard a card unless you exile a historic card from your graveyard. (Artifacts, legendaries, and Sagas are historic.)","colors":[],"keywords":[],"power":null,"toughness":null,"cmc":2},
  {"name":"Reckoner Shakedown","mana_cost":"{2}{B}","type_line":"Sorcery","oracle_text":"Target opponent reveals their hand. You may choose a nonland card from it. If you do, that player discards that card. If you don't, put two +1/+1 counters on a creature or Vehicle you control.","colors":["B"],"keywords":[],"power":null,"toughness":null,"cmc":3},
  {"name":"Murmurs from Beyond","mana_cost":"{2}{U}","type_line":"Instant — Arcane","oracle_text":"Reveal the top three cards of your library. An opponent chooses one of them. Put that card into your graveyard and the rest into your hand.","colors":["U"],"keywords":[],"power":null,"toughness":null,"cmc":3},
  {"name":"Psychic Intrusion","mana_cost":"{3}{U}{B}","type_line":"Sorcery","oracle_text":"Target opponent reveals their hand. You choose a nonland card from that player's graveyard or hand and exile it. You may cast that card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell.","colors":["B","U"],"keywords":[],"power":null,"toughness":null,"cmc":5},
  {"name":"Mire's Toll","mana_cost":"{B}","type_line":"Sorcery","oracle_text":"Target player reveals a number of cards from their hand equal to the number of Swamps you control. You choose one of them. That player discards that card.","colors":["B"],"keywords":[],"power":null,"toughness":null,"cmc":1},
  {"name":"Advice from the Fae","mana_cost":"{2/U}{2/U}{2/U}","type_line":"Sorcery","oracle_text":"({2/U} can be paid with any two mana or with {U}. This card's mana value is 6.)\nLook at the top five cards of your library. If you control more creatures than each other player, put two of those cards into your hand. Otherwise, put one of them into your hand. Then put the rest on the bottom of your library in any order.","colors":["U"],"keywords":[],"power":null,"toughness":null,"cmc":6},
  {"name":"Chief Magistrate of Mercadia","mana_cost":"{4}{R}{W}","type_line":"Legendary Creature — Human Noble","oracle_text":"When Chief Magistrate of Mercadia enters, you become the monarch.\nAt the beginning of your upkeep, create a 2/1 red Goblin creature token with haste. Then if you're the monarch, for each creature token you control, create a token that's a copy of it.","colors":["R","W"],"keywords":[],"power":"3","toughness":"3","cmc":6},
  {"name":"Frontline Strategist","mana_cost":"{W}","type_line":"Creature — Human Soldier","oracle_text":"Morph {W} (You may cast this card face down as a 2/2 creature for {3}. Turn it face up any time for its morph cost.)\nWhen this creature is turned face up, prevent all combat damage non-Soldier creatures would deal this turn.","colors":["W"],"keywords":["Morph"],"power":"1","toughness":"1","cmc":1},
  {"name":"Swift Warkite","mana_cost":"{4}{B}{R}","type_line":"Creature — Dragon","oracle_text":"Flying\nWhen this creature enters, you may put a creature card with mana value 3 or less from your hand or graveyard onto the battlefield. That creature gains haste. Return it to your hand at the beginning of the next end step.","colors":["B","R"],"keywords":["Flying"],"power":"4","toughness":"4","cmc":6},
  {"name":"Ardent Dustspeaker","mana_cost":"{4}{R}","type_line":"Creature — Minotaur Shaman","oracle_text":"Whenever this creature attacks, you may put an instant or sorcery card from your graveyard on the bottom of your library. If you do, exile the top two cards of your library. You may play those cards this turn.","colors":["R"],"keywords":[],"power":"3","toughness":"4","cmc":5},
  {"name":"Auntie's Snitch","mana_cost":"{2}{B}","type_line":"Creature — Goblin Rogue","oracle_text":"This creature can't block.\nProwl {1}{B} (You may cast this for its prowl cost if you dealt combat damage to a player this turn with a Goblin or Rogue.)\nWhenever a Goblin or Rogue you control deals combat damage to a player, if this card is in your graveyard, you may return this card to your hand.","colors":["B"],"keywords":["Prowl"],"power":"3","toughness":"1","cmc":3},
  {"name":"Cursed Rack","mana_cost":"{4}","type_line":"Artifact","oracle_text":"As this artifact enters, choose an opponent.\nThe chosen player's maximum hand size is four.","colors":[],"keywords":[],"power":null,"toughness":null,"cmc":4}];
const oracle = Object.fromEntries(ORACLE.map(c => [c.name, c]));
const real = (name, x = {}) => ({ ...SC(name, 'x', ''), ...oracle[name], id: `y${++uid}`, ...x });
const put = (t, i, zone, name, x) => mk(t, i, zone, real(name, x));
const attack = (t, c, i = 1) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defendingPlayerId: pid(t, i) }], blocks: {} }; };
const fill = (t, i, zone, n, type = 'Creature — Bear') => Array.from({ length: n }, (_, k) => mk(t, i, zone, SC(`Filler ${++uid}`, type, '', { p: '1', t: '1' })));

section('every card reads as automatic');
for (const n of Object.keys(oracle)) check(`supported: ${n}`, !supported(real(n)).length, supported(real(n)).join(' | '));

section('Mild-Mannered Librarian');
{
  const t = base(); main(t); const c = put(t, 0, 'battlefield', 'Mild-Mannered Librarian'); mana(t); const h = hand(t);
  const r = activate(t, c, /Werewolf/);
  check('it gets two counters, becomes a Werewolf and you draw', r.ok && live(t, c).counters['+1/+1'] === 2 && hand(t) === h + 1 && /Werewolf/.test(definitionFor(t.game, live(t, c)).typeLine) && !/Human/.test(definitionFor(t.game, live(t, c)).typeLine), definitionFor(t.game, live(t, c)).typeLine);
  check('only once', !activate(t, c, /Werewolf/).ok);
}
section('Loxodon Peacekeeper');
{
  const t = base(); const c = put(t, 0, 'battlefield', 'Loxodon Peacekeeper');
  t.P(1).life = 5;
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('the player with the lowest life gets it', has(bf(t, 1), c) && !has(bf(t, 0), c));
}
section('Steer Clear');
for (const mount of [false, true]) {
  const t = base(); main(t); const target = creature(t, 1, 'Ogre', 3, 3); attack(t, target, 0);
  if (mount) creature(t, 0, 'Steed', 1, 1, 'Creature — Horse Mount');
  cast(t, real('Steer Clear'));
  check(mount ? 'with a Mount: 4 damage kills a 3/3' : 'without a Mount: 2 damage', mount ? has(gy(t, 1), target) : has(bf(t, 1), target) && live(t, target).damageMarked === 2, JSON.stringify(live(t, target)?.damageMarked));
}
section('Lethal Exploit');
{
  const t = base(); main(t); const target = creature(t, 1, 'Giant', 6, 6);
  const a = creature(t, 0, 'One', 1, 1); a.counters = { '+1/+1': 1 }; const b = creature(t, 0, 'Two', 1, 1); b.counters = { '+1/+1': 1 }; creature(t, 0, 'Plain');
  cast(t, real('Lethal Exploit'), d => opt(d, target.instanceId));
  const x = live(t, target);
  check('-2/-2 and -1/-1 for each of the two modified creatures', effectivePower(x, definitionFor(t.game, x), t.game) === 2 && effectiveToughness(x, definitionFor(t.game, x), t.game) === 2, `${effectivePower(x, definitionFor(t.game, x), t.game)}`);
}
section('Unruly Krasis');
{
  const t = base(); const k = put(t, 0, 'battlefield', 'Unruly Krasis'); const other = creature(t, 0, 'Cub', 1, 1); attack(t, k);
  fire(t, { type: 'attacks', sourceId: k.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) }, d => opt(d, other.instanceId) || opt(d, 'yes'));
  const x = live(t, other), kp = effectivePower(live(t, k), definitionFor(t.game, live(t, k)), t.game);
  check('the other creature has its power as base power and toughness', effectivePower(x, definitionFor(t.game, x), t.game) === kp && effectiveToughness(x, definitionFor(t.game, x), t.game) === kp, `${effectivePower(x, definitionFor(t.game, x), t.game)} vs ${kp}`);
}
section('Watchers of the Dead');
{
  const t = base(); main(t); const w = put(t, 0, 'battlefield', 'Watchers of the Dead'); fill(t, 1, 'graveyard', 5); fill(t, 0, 'graveyard', 3);
  const r = activate(t, w, /Exile/);
  check('each opponent keeps two, you keep all', r.ok && gy(t, 1).length === 2 && gy(t, 0).length === 3, `${r.error} ${gy(t, 1).length} ${gy(t, 0).length}`);
  check('the cost exiled it', !has(bf(t, 0), w) && has(t.P(0).deck.exile, w));
}
section('Global Ruin');
{
  const t = base(); main(t);
  const lands = ['Land — Plains', 'Land — Plains', 'Land — Island Swamp', 'Land'].map((ty, i) => perm(t, 0, `L${i}`, ty, ''));
  const theirs = ['Land — Forest', 'Land — Forest'].map((ty, i) => perm(t, 1, `F${i}`, ty, ''));
  cast(t, real('Global Ruin'));
  check('one land of each basic type stays', bf(t, 0).filter(c => lands.some(l => l.instanceId === c.instanceId)).length === 2 && !has(bf(t, 0), lands[3]) && theirs.filter(l => has(bf(t, 1), l)).length === 1, bf(t, 0).map(c => def(t, c)).join(','));
}
section('Eye of Doom');
{
  const t = base(); const eye = put(t, 0, 'battlefield', 'Eye of Doom'); const a = creature(t, 1, 'Victim');
  enter(t, eye, d => opt(d, a.instanceId));
  check('both players put a doom counter on their choice', live(t, a).counters.doom === 2, JSON.stringify(live(t, a).counters));
  main(t); mana(t); const r = activate(t, eye, /Destroy each permanent/);
  check('the activation destroys what has a doom counter', r.ok && has(gy(t, 1), a), r.error);
}
section('library searches: Denying Wind, Nightmare Incursion, Supreme Inquisitor');
{
  const t = base(); main(t); const n = lib(t, 1).length;
  cast(t, real('Denying Wind'), d => opt(d, pid(t, 1)));
  check('seven cards of that library are exiled', lib(t, 1).length === n - 7 && t.P(1).deck.exile.length === 7, `${n} ${lib(t, 1).length}`);
}
{
  const t = base(); main(t); perm(t, 0, 'S1', 'Basic Land — Swamp', ''); perm(t, 0, 'S2', 'Basic Land — Swamp', ''); const n = lib(t, 1).length;
  cast(t, real('Nightmare Incursion'), d => opt(d, pid(t, 1)));
  check('X is the number of Swamps you control', lib(t, 1).length === n - 2, `${n} ${lib(t, 1).length}`);
}
{
  const t = base(); main(t); const s = put(t, 0, 'battlefield', 'Supreme Inquisitor'); const n = lib(t, 1).length;
  check('not without five untapped Wizards', !activate(t, s, /Search/).ok);
  const ws = Array.from({ length: 4 }, (_, i) => creature(t, 0, `W${i}`, 1, 1, 'Creature — Human Wizard'));
  const r = activate(t, s, /Search/, d => opt(d, pid(t, 1)));
  check('five exiled, five Wizards tapped', r.ok && lib(t, 1).length === n - 5 && [s, ...ws].every(c => live(t, c).tapped), `${r.error} ${n - lib(t, 1).length}`);
}
section('Sins of the Past');
{
  const t = base(); main(t); const bolt = mk(t, 0, 'graveyard', SC('Old Bolt', 'Instant', 'Draw a card.', { cost: '{R}' }));
  const { c } = cast(t, real('Sins of the Past'), d => opt(d, bolt.instanceId));
  check('Sins of the Past is exiled', has(t.P(0).deck.exile, c), 'in gy: ' + has(gy(t), c));
  const h = hand(t); const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0)); if (r.ok) settle(t);
  check('the card is cast from the graveyard free, then exiled', r.ok && hand(t) === h + 1 && has(t.P(0).deck.exile, bolt), r.error);
}
section('Darigaaz');
{
  const t = base(); const d = put(t, 0, 'battlefield', 'Darigaaz, the Igniter'); mana(t);
  mk(t, 1, 'hand', SC('R1', 'Instant', '', { colors: ['R'] })); mk(t, 1, 'hand', SC('R2', 'Instant', '', { colors: ['R'] })); mk(t, 1, 'hand', SC('U1', 'Instant', '', { colors: ['U'] }));
  const before = life(t, 1);
  fire(t, { type: 'combat-damage-player', sourceId: d.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 6 }, q => opt(q, 'R') || opt(q, 'pay') || opt(q, 'yes'));
  check('damage equal to the red cards in their hand', life(t, 1) === before - 2, `${before} -> ${life(t, 1)} ${asked.map(a => a.title)}`);
}
section('Fickle Efreet');
{
  let lost = 0, won = 0;
  for (let i = 0; i < 16 && !(lost && won); i++) {
    const t = base(); const e = put(t, 0, 'battlefield', 'Fickle Efreet'); attack(t, e); t.game.phase = 'declare-attackers';
    fire(t, { type: 'attacks', sourceId: e.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) });
    if (!has(bf(t, 0), e)) continue;
    fire(t, { type: 'end-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
    if (has(bf(t, 1), e)) lost++; else won++;
  }
  check('a lost flip gives it to an opponent, a won flip keeps it', lost > 0 && won > 0, `${lost}/${won}`);
}
section('Nether Shadow');
for (const above of [2, 3]) {
  const t = base(); const n = put(t, 0, 'graveyard', 'Nether Shadow'); fill(t, 0, 'graveyard', above);
  t.game.activePlayerId = pid(t, 0);
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => opt(d, 'yes'));
  check(`${above} creature cards above it: ${above >= 3 ? 'returns' : 'stays'}`, has(bf(t, 0), n) === (above >= 3), `${gy(t).map(c => def(t, c))}`);
}
section('Skirk Drill Sergeant');
for (const goblin of [true, false]) {
  const t = base(); put(t, 0, 'battlefield', 'Skirk Drill Sergeant'); const g = creature(t, 0, 'Grunt', 1, 1, 'Creature — Goblin');
  const [card1] = top(t, 0, [SC('Topper', goblin ? 'Creature — Goblin' : 'Creature — Elf', '', { p: '1', t: '1' })]); mana(t);
  die(t, g, d => opt(d, 'pay') || opt(d, 'yes'));
  check(goblin ? 'a Goblin goes onto the battlefield' : 'anything else goes to the graveyard', goblin ? has(bf(t, 0), card1) : has(gy(t), card1), asked.map(a => a.title).join());
}
section('70,000 Light-Years from Home');
{
  const t = base(); main(t); const v = creature(t, 1, 'Victim'); const [forest] = top(t, 1, [SC('Forest', 'Basic Land — Forest')]);
  cast(t, real('70,000 Light-Years from Home'), d => opt(d, v.instanceId) || opt(d, 'yes') || opt(d, forest.instanceId));
  check('exiled, and its controller takes a basic land into their hand', has(t.P(1).deck.exile, v) && has(t.P(1).deck.hand, forest));
}
section('Riptide Replicator');
{
  const t = base(); main(t); const r0 = put(t, 0, 'battlefield', 'Riptide Replicator'); r0.chosenColor = 'R'; r0.chosenCreatureType = 'Sliver'; r0.counters = { charge: 3 }; mana(t);
  const r = activate(t, r0, /Create/);
  const tok = named(t, 0, 'Sliver')[0];
  check('a 3/3 red Sliver token', r.ok && tok && effectivePower(tok, definitionFor(t.game, tok), t.game) === 3 && definitionFor(t.game, tok).colors.join() === 'R', `${r.error} ${bf(t, 0).map(c => def(t, c))}`);
}
section('Twist Allegiance');
{
  const t = base(); main(t); const mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs'); theirs.tapped = true;
  cast(t, real('Twist Allegiance'), d => opt(d, pid(t, 1)));
  check('control is exchanged, untapped, haste', has(bf(t, 0), theirs) && has(bf(t, 1), mine) && !live(t, theirs).tapped && cardHasKeyword(live(t, theirs), definitionFor(t.game, theirs), 'haste', t.game));
}
section('Breaking Wave');
{
  const t = base(); main(t); const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'); b.tapped = true;
  cast(t, real('Breaking Wave'));
  check('tapped untap and untapped tap', live(t, a).tapped && !live(t, b).tapped);
}
section('Spiteful Shadows');
for (const amount of [1, 3]) {
  const t = base(); const host = creature(t, 1, 'Host'); const aura = put(t, 0, 'battlefield', 'Spiteful Shadows'); aura.attachedTo = host.instanceId;
  const before = life(t, 1), mine = life(t, 0); main(t);
  cast(t, SC('Zap', 'Instant', `Zap deals ${amount} damage to target creature.`), d => opt(d, host.instanceId));
  check(`${amount} damage to the creature: ${amount} to its controller`, life(t, 1) === before - amount && life(t, 0) === mine, `${before} -> ${life(t, 1)}`);
}
section('Fractured Loyalty');
{
  const t = base(); main(t); const host = creature(t, 0, 'Host'); const aura = put(t, 0, 'battlefield', 'Fractured Loyalty'); aura.attachedTo = host.instanceId;
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main';
  const zap = mk(t, 1, 'hand', SC('Poke', 'Instant', 'Target creature gets +1/+1 until end of turn.', { cost: '{G}' })); mana(t, 1);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r = t.ctl.dispatch({ type: 'play', instanceId: zap.instanceId }, t.as(1));
  if (r.ok) settle(t, d => opt(d, host.instanceId));
  check("the spell's controller gains control of the creature", r.ok && has(bf(t, 1), host), `${r.error} ${asked.map(a => a.title)}`);
}
section('Dispense Justice');
for (const artifacts of [0, 3]) {
  const t = base(); const a = creature(t, 1, 'A1'), b = creature(t, 1, 'A2'), c = creature(t, 1, 'Home');
  for (let i = 0; i < artifacts; i++) perm(t, 0, `Rock${i}`, 'Artifact', '');
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [a, b].map(x => ({ instanceId: x.instanceId, defendingPlayerId: pid(t, 0) })), blocks: {} };
  cast(t, real('Dispense Justice'), d => opt(d, pid(t, 1)));
  const gone = [a, b].filter(x => has(gy(t, 1), x)).length;
  check(artifacts ? 'metalcraft: two attackers' : 'one attacker', gone === (artifacts ? 2 : 1) && has(bf(t, 1), c), `${gone}`);
}
section("Urza's Tome");
for (const historic of [true, false]) {
  const t = base(); main(t); const tome = put(t, 0, 'battlefield', "Urza's Tome"); mana(t); const relic = mk(t, 0, 'graveyard', SC('Relic', historic ? 'Artifact' : 'Sorcery'));
  const keep = mk(t, 0, 'hand', SC('Keep', 'Sorcery')); const [drawn] = top(t, 0, [SC('Drawn', 'Sorcery')]);
  const r = activate(t, tome, /Draw/, d => opt(d, relic.instanceId) || opt(d, drawn.instanceId));
  if (historic) check('exiling a historic card: no discard', r.ok && has(t.P(0).deck.exile, relic) && hand(t) === 2, `${r.error} ${hand(t)}`);
  else check('no historic card: draw, then discard (the drawn one can go)', r.ok && has(gy(t), drawn) && hand(t) === 1 && has(t.P(0).deck.hand, keep), `${r.error} ${hand(t)}`);
}
section('Reckoner Shakedown');
for (const take of [true, false]) {
  const t = base(); main(t); const mine = creature(t, 0, 'Mine'); const theirs = mk(t, 1, 'hand', SC('Spell', 'Sorcery'));
  cast(t, real('Reckoner Shakedown'), d => opt(d, pid(t, 1)) || (take ? opt(d, theirs.instanceId) : d.allowNone ? null : opt(d, mine.instanceId)));
  if (take) check('they discard the chosen card, no counters', has(gy(t, 1), theirs) && !live(t, mine).counters?.['+1/+1']);
  else check('nothing chosen: two counters', has(t.P(1).deck.hand, theirs) && live(t, mine).counters['+1/+1'] === 2, JSON.stringify(live(t, mine).counters));
}
section('Murmurs from Beyond');
{
  const t = base(); main(t); const [a, b, c] = top(t, 0, [SC('AA', 'Sorcery'), SC('BB', 'Sorcery'), SC('CC', 'Sorcery')]);
  cast(t, real('Murmurs from Beyond'), d => opt(d, b.instanceId));
  check("the opponent's pick goes to your graveyard, the others to hand", has(gy(t), b) && has(t.P(0).deck.hand, a) && has(t.P(0).deck.hand, c) && asked.some(d => d.playerId === pid(t, 1)));
}
section('Psychic Intrusion');
{
  const t = base(); main(t); const theirs = mk(t, 1, 'graveyard', SC('Their Spell', 'Sorcery', 'Draw a card.', { cost: '{B}{B}' }));
  cast(t, real('Psychic Intrusion'), d => opt(d, pid(t, 1)) || opt(d, theirs.instanceId));
  check('exiled from their graveyard', has(t.P(0).deck.exile, theirs) && !has(gy(t, 1), theirs) && live(t, theirs).ownerId === pid(t, 1));
  const h = hand(t); const r = t.ctl.dispatch({ type: 'play', instanceId: theirs.instanceId }, t.as(0)); if (r.ok) settle(t);
  check('you may cast it', r.ok && hand(t) === h + 1, r.error);
}
section("Mire's Toll");
{
  const t = base(); main(t); perm(t, 0, 'S1', 'Basic Land — Swamp', ''); perm(t, 0, 'S2', 'Basic Land — Swamp', '');
  const cards = ['H1', 'H2', 'H3'].map(n => mk(t, 1, 'hand', SC(n, 'Sorcery')));
  cast(t, real("Mire's Toll"), d => opt(d, pid(t, 1)) || (d.kind === 'choose-many' ? [cards[1].instanceId, cards[2].instanceId] : opt(d, cards[2].instanceId)));
  check('one of the two revealed cards is discarded', has(gy(t, 1), cards[2]) && t.P(1).deck.hand.length === 2, asked.map(a => a.prompt).join(' | '));
}
section('Advice from the Fae');
for (const most of [true, false]) {
  const t = base(); main(t); if (most) creature(t, 0, 'Mine');
  const five = top(t, 0, ['F1', 'F2', 'F3', 'F4', 'F5'].map(n => SC(n, 'Sorcery')));
  cast(t, real('Advice from the Fae'));
  check(most ? 'most creatures: two to hand' : 'otherwise one', hand(t) === (most ? 2 : 1) && five.filter(c => lib(t).slice(-5).some(x => x.instanceId === c.instanceId)).length === 5 - hand(t), `${hand(t)}`);
}
section('Chief Magistrate of Mercadia');
for (const monarch of [true, false]) {
  const t = base(); put(t, 0, 'battlefield', 'Chief Magistrate of Mercadia'); t.P(0).statuses = monarch ? ['Monarch'] : [];
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check(monarch ? 'monarch: the Goblin is copied' : 'not monarch: just one Goblin', named(t, 0, 'Goblin').length === (monarch ? 2 : 1), `${named(t, 0, 'Goblin').length}`);
}
section('Frontline Strategist');
{
  const t = base(); const s = put(t, 0, 'battlefield', 'Frontline Strategist');
  fire(t, { type: 'turned-face-up', sourceId: s.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('a shield against non-Soldier combat damage', (t.game.combatPrevention || []).some(x => x.scope === 'b188C-nonsoldier'), asked.map(a => a.title).join());
  const bear = creature(t, 1, 'Bear', 3, 3), sol = creature(t, 1, 'Sol', 2, 2, 'Creature — Human Soldier'); const before = life(t, 0);
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-blockers'; t.game.combatState = { attackers: [bear, sol].map(x => ({ instanceId: x.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) })), blocks: {} };
  resolveCombat(t.game, { onEvent: e => queueTriggers(t.game, e) });
  check('only the Soldier deals combat damage', life(t, 0) === before - 2, `${before} -> ${life(t, 0)}`);
}
section('Swift Warkite');
{
  const t = base(); const w = put(t, 0, 'battlefield', 'Swift Warkite'); const cub = mk(t, 0, 'graveyard', BEAR('Cub'));
  enter(t, w, d => opt(d, cub.instanceId));
  check('returned with haste', has(bf(t, 0), cub) && cardHasKeyword(live(t, cub), definitionFor(t.game, cub), 'haste', t.game));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('back to hand at the next end step', has(t.P(0).deck.hand, cub));
}
section('Ardent Dustspeaker');
{
  const t = base(); const a = put(t, 0, 'battlefield', 'Ardent Dustspeaker'); const old = mk(t, 0, 'graveyard', SC('Old', 'Sorcery'));
  const [x, y] = top(t, 0, [SC('X1', 'Sorcery'), SC('Y1', 'Sorcery')]);
  attack(t, a); fire(t, { type: 'attacks', sourceId: a.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) }, d => opt(d, old.instanceId));
  check('card to the bottom, two exiled to play this turn', lib(t).at(-1).instanceId === old.instanceId && [x, y].every(c => live(t, c).playPermission?.until === 'turn'));
}
section("Auntie's Snitch");
{
  const t = base(); const s = put(t, 0, 'graveyard', "Auntie's Snitch"); const g = creature(t, 0, 'Gob', 1, 1, 'Creature — Goblin');
  fire(t, { type: 'combat-damage-player', sourceId: g.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 1 }, d => opt(d, 'yes'));
  check('returns from the graveyard to hand', has(t.P(0).deck.hand, s), asked.map(a => a.title).join());
}
section('Cursed Rack');
{
  const t = base(); const r = put(t, 0, 'battlefield', 'Cursed Rack'); r.chosenPlayerId = pid(t, 0); fill(t, 0, 'hand', 7);
  main(t);
  t.do(0, { type: 'end-turn' }); t.passAll();
  check('the chosen player discards down to four', t.game.flow.discard?.need === 3, JSON.stringify(t.game.flow.discard));
}

section('Fractured Loyalty: the creature\'s own controller targeting it keeps it');
{
  const t = base(); main(t); const host = creature(t, 0, 'Host'); const aura = put(t, 1, 'battlefield', 'Fractured Loyalty'); aura.attachedTo = host.instanceId;
  cast(t, SC('Poke', 'Instant', 'Target creature gets +1/+1 until end of turn.'), d => opt(d, host.instanceId));
  check('still yours', has(bf(t, 0), host));
}
section('Darigaaz: not paid, no damage');
{
  const t = base(); const d = put(t, 0, 'battlefield', 'Darigaaz, the Igniter'); mk(t, 1, 'hand', SC('R1', 'Instant', '', { colors: ['R'] })); const before = life(t, 1);
  fire(t, { type: 'combat-damage-player', sourceId: d.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 6 }, q => q.options?.some(o => o.id === 'no') ? 'no' : opt(q, 'R'));
  check('no damage without the payment', life(t, 1) === before, `${before} -> ${life(t, 1)}`);
}

done();
