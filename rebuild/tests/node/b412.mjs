// Phase 14 batch 103 (agent B): wordings in effects-b213B.js, played through the real stack.   node tests/node/b412.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects, preventDamage, moveCard, compileEffectText } from '../../src/engine/effects.js';
import { castOptions } from '../../src/game/casting.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';
import { cardHasKeyword } from '../../src/engine/combat.js';


const CARDS = {
 "Burning Curiosity": {
  "name": "Burning Curiosity",
  "mana_cost": "{2}{R}",
  "type_line": "Sorcery",
  "oracle_text": "As an additional cost to cast this spell, you may blight 1. (You may put a -1/-1 counter on a creature you control.)\nExile the top two cards of your library. If this spell's additional cost was paid, exile the top three cards instead. Until the end of your next turn, you may play those cards.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Blight"
  ],
  "cmc": 3,
  "layout": "normal"
 },
 "Aurora Awakener": {
  "name": "Aurora Awakener",
  "mana_cost": "{6}{G}",
  "type_line": "Creature — Giant Druid",
  "oracle_text": "Trample\nVivid — When this creature enters, reveal cards from the top of your library until you reveal X permanent cards, where X is the number of colors among permanents you control. Put any number of those permanent cards onto the battlefield, then put the rest of the revealed cards on the bottom of your library in a random order.",
  "colors": [
   "G"
  ],
  "keywords": [
   "Trample",
   "Vivid"
  ],
  "cmc": 7,
  "layout": "normal",
  "power": "7",
  "toughness": "7"
 },
 "Confounding Conundrum": {
  "name": "Confounding Conundrum",
  "mana_cost": "{1}{U}",
  "type_line": "Enchantment",
  "oracle_text": "When this enchantment enters, draw a card.\nWhenever a land an opponent controls enters, if that player had another land enter the battlefield under their control this turn, they return a land they control to its owner's hand.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 "Nalia de'Arnise": {
  "name": "Nalia de'Arnise",
  "mana_cost": "{1}{W}{B}",
  "type_line": "Legendary Creature — Human Rogue",
  "oracle_text": "You may look at the top card of your library any time.\nYou may cast Cleric, Rogue, Warrior, and Wizard spells from the top of your library.\nAt the beginning of combat on your turn, if you have a full party, put a +1/+1 counter on each creature you control and those creatures gain deathtouch until end of turn.",
  "colors": [
   "B",
   "W"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Thorin, Mountain-king": {
  "name": "Thorin, Mountain-king",
  "mana_cost": "{3}{R}",
  "type_line": "Legendary Creature — Dwarf Noble",
  "oracle_text": "Trample\nWhen Thorin enters, attach any number of target Equipment you control to target creature you control. When one or more Equipment become attached to that creature this way, that creature deals damage equal to its power to up to one target creature.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Trample"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "3",
  "toughness": "4"
 },
 "Dispelling Exhale": {
  "name": "Dispelling Exhale",
  "mana_cost": "{1}{U}",
  "type_line": "Instant",
  "oracle_text": "As an additional cost to cast this spell, you may behold a Dragon. (You may choose a Dragon you control or reveal a Dragon card from your hand.)\nCounter target spell unless its controller pays {2}. If a Dragon was beheld, counter that spell unless its controller pays {4} instead.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Behold"
  ],
  "cmc": 2,
  "layout": "normal"
 },
 "Kellan Joins Up": {
  "name": "Kellan Joins Up",
  "mana_cost": "{G}{W}{U}",
  "type_line": "Legendary Enchantment",
  "oracle_text": "When Kellan Joins Up enters, you may exile a nonland card with mana value 3 or less from your hand. If you do, it becomes plotted. (You may cast it as a sorcery on a later turn without paying its mana cost.)\nWhenever a legendary creature you control enters, put a +1/+1 counter on each creature you control.",
  "colors": [
   "G",
   "U",
   "W"
  ],
  "keywords": [
   "Plot"
  ],
  "cmc": 3,
  "layout": "normal"
 },
 "Eumidian Wastewaker": {
  "name": "Eumidian Wastewaker",
  "mana_cost": "{2}{B}{B}",
  "type_line": "Creature — Insect Cleric",
  "oracle_text": "Whenever this creature attacks, you and defending player each discard a card or sacrifice a permanent. You draw a card for each land card put into a graveyard this way.\nEncore {6}{B}{B} ({6}{B}{B}, Exile this card from your graveyard: For each opponent, create a token copy that attacks that opponent this turn if able. They gain haste. Sacrifice them at the beginning of the next end step. Activate only as a sorcery.)",
  "colors": [
   "B"
  ],
  "keywords": [
   "Encore"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "4",
  "toughness": "4"
 },
 "Rejoin the Fight": {
  "name": "Rejoin the Fight",
  "mana_cost": "{5}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Mill three cards. Then starting with the next opponent in turn order, each opponent chooses a creature card in your graveyard that hasn't been chosen. Return each card chosen this way to the battlefield under your control.",
  "colors": [
   "B"
  ],
  "keywords": [
   "Mill"
  ],
  "cmc": 6,
  "layout": "normal"
 },
 "Swallowed by Leviathan": {
  "name": "Swallowed by Leviathan",
  "mana_cost": "{2}{U}",
  "type_line": "Instant",
  "oracle_text": "Choose target spell. Surveil 2, then counter the chosen spell unless its controller pays {1} for each card in your graveyard. (To surveil 2, look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)",
  "colors": [
   "U"
  ],
  "keywords": [
   "Surveil"
  ],
  "cmc": 3,
  "layout": "normal"
 },
 "Grave Endeavor": {
  "name": "Grave Endeavor",
  "mana_cost": "{5}{B}{B}",
  "type_line": "Instant",
  "oracle_text": "Roll two d10 and choose one result. Return a creature card from your graveyard to the battlefield with a number of +1/+1 counters on it equal to that result. Then each opponent loses X life and you gain X life, where X is the other result.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 7,
  "layout": "normal"
 }
};
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b412-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  if (zone === 'library') { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(got), 1); lib.unshift(got); }
  return got;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i, extra = '') => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', `{T}: Add one mana of any color.${extra}`));
function base(lands = 12) {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < lands; i++) land(t, 0);
  return t;
}
const bear = (t, i, n, p = 2, tough = p, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), mv: 2, cost: '{2}', ...x }));
const def = (t, c) => defOf(t.game, c);
const pid = (t, i) => t.P(i).playerId;
const ZONES = ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'];
const where = (t, c) => { for (const [i, p] of t.game.players.entries()) for (const z of ZONES) { const h = (p.deck[z] || []).find(x => x.instanceId === c.instanceId); if (h) return { zone: z === 'remainingLibrary' ? 'library' : z, i, card: h }; } return { zone: null }; };
const zone = (t, c) => where(t, c).zone;
const now = (t, c) => where(t, c).card;
/** Answer every decision with pick(decision) (undefined: the first / minimum choice) and pass until the stack is empty. */
function flow(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      log.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'text' ? 'Nothing' : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, t.as(who));
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
      continue;
    }
    if (t.game.flow.priority?.holderId) {
      if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break;
      const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue;
    }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return log;
}
const want = (...ids) => d => { if (!d.options) return undefined; const hit = ids.filter(id => d.options.some(o => o.id === id)); return d.kind === 'choose-many' ? (hit.length ? hit.slice(0, d.max) : undefined) : hit[0]; };
const say = (name, rest = () => undefined) => d => (d.kind === 'text' ? name : rest(d));
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }

const counters = (t, c, k) => Number(now(t, c)?.counters?.[k] || 0);
const ev = (t, e) => { queueTriggers(t.game, e); };
const settle = (t, pick, log) => flow(t, pick, log);
const toEndStep = (t, pick, log = []) => { ev(t, { type: 'end-step', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, pick, log); };
const deck = (t, i, name) => mk(t, i, 'library', SC(name, 'Creature — Bear', '', { p: '1', t: '1' }));

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: nothing unread`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):|never fires/.test(x)), JSON.stringify(r.unsupported));
}
section('near misses stay by hand');
for (const s of ["Counter target spell unless its controller pays {2}. If a Dragon was beheld, counter that spell unless its controller pays {5} instead.", "If that player had another land enter the battlefield under their control this turn, they return a land they control to its owner's hand.",
  'Attach any number of target Equipment you control to target creature you control.', 'Each opponent chooses a creature card in your graveyard. Return each card chosen this way to the battlefield under your control.', 'Exile a nonland card with mana value 3 or less from your hand. It becomes plotted.'])
  check(`not read: ${s}`, !compileEffectText(s, { sourceName: 'Test Card' }).supported);

const lifeOf = (t, i) => t.P(i).life;
const libTop = (t, i, ...rows) => rows.slice().reverse().map(r => mk(t, i, 'library', r)).reverse();
const gy = (t, i, name, type = 'Creature — Bear', x = {}) => mk(t, i, 'graveyard', SC(name, type, '', { p: '2', t: '2', ...x }));
const onStack = t => t.game.stack.length;
// The opponent casts a spell (it waits on the stack); we answer it.
const putSpell = t => { const foe = mk(t, 1, 'hand', SC('Foe Bolt', 'Instant', 'You gain 5 life.', { cost: '{1}' })); for (let i = 0; i < 8; i++) land(t, 1); t.game.flow.priority = { holderId: pid(t, 1), passed: [] }; const r = t.ctl.dispatch({ type: 'play', instanceId: foe.instanceId }, t.as(1)); if (!r.ok) throw new Error(r.error); return foe; };

for (const [label, dragon, want4] of [['no Dragon: {2}', false, false], ['with a Dragon: {4}', true, true]]) {
  section(`Dispelling Exhale, ${label}`);
  const t = base(14);
  if (dragon) bear(t, 0, 'Wyrm', 4, 4, { type: 'Creature — Dragon' });
  const x = card(t, 'Dispelling Exhale');
  putSpell(t);
  const log = [];
  cast(t, x, d => (d.title && /pay \{/.test(d.title) ? 'pay' : undefined), log);
  const asked = log.find(d => /pay \{/.test(d.title || ''));
  check(`asks to pay ${want4 ? '{4}' : '{2}'}`, asked && asked.title.includes(want4 ? '{4}' : '{2}'), asked?.title);
}

section('Swallowed by Leviathan');
{
  const t = base(14);
  for (const n of ['a', 'b', 'c']) gy(t, 0, `Dead ${n}`);
  const x = card(t, 'Swallowed by Leviathan');
  const victim = putSpell(t);
  const log = [];
  cast(t, x, d => (d.kind === 'arrange' ? { top: [], other: d.cards.map(c => c.id) } : /pay \{/.test(d.title || '') ? 'no' : undefined), log);
  const asked = log.find(d => /pay \{/.test(d.title || ''));
  check('3 in the graveyard + 2 surveilled: asks {5}', asked?.title.includes('{5}'), asked?.title);
  check('not paid: the spell is countered', zone(t, victim) === 'graveyard' && !onStack(t));
}

for (const [paid, want] of [[false, 2], [true, 3]]) {
  section(`Burning Curiosity ${paid ? 'with' : 'without'} blight`);
  const t = base(); bear(t, 0, 'Host', 3, 3);
  const x = card(t, 'Burning Curiosity');
  const before = t.P(0).deck.exile.length;
  cast(t, x, d => (/blight/i.test(`${d.title} ${d.prompt}`) ? (paid ? d.options.find(o => o.id !== 'none' && o.id !== 'no')?.id : d.options.find(o => o.id === 'none' || o.id === 'no')?.id) : undefined));
  check(`exiles ${want}`, t.P(0).deck.exile.length - before === want, `${t.P(0).deck.exile.length - before}`);
}

section('Confounding Conundrum');
{
  const t = base(); card(t, 'Confounding Conundrum', 'battlefield');
  const land1 = mk(t, 1, 'battlefield', SC('First', 'Land', ''));
  settle(t);
  check('the first land of the turn stays', zone(t, land1) === 'battlefield', zone(t, land1));
  const log = [];
  const land2 = mk(t, 1, 'battlefield', SC('Second', 'Land', ''));
  settle(t, want(land1.instanceId), log);
  check('the second: its controller chooses', log.some(d => d.playerId === pid(t, 1)));
  check('the chosen land goes to its owner\'s hand', zone(t, land1) === 'hand' && zone(t, land2) === 'battlefield', `${zone(t, land1)} ${zone(t, land2)}`);
}

section("Nalia de'Arnise");
{
  const t = base(0); const n = card(t, "Nalia de'Arnise", 'battlefield');
  const c = bear(t, 0, 'Cl', 2, 2, { type: 'Creature — Human Cleric' }), w = bear(t, 0, 'Wa', 2, 2, { type: 'Creature — Human Warrior' });
  const combat = () => { ev(t, { type: 'begin-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); settle(t); };
  combat();
  check('no full party (Rogue, Cleric, Warrior): nothing', counters(t, c, '+1/+1') === 0);
  const z = bear(t, 0, 'Wi', 2, 2, { type: 'Creature — Human Wizard' });
  combat();
  check('full party: a counter on each', [n, c, w, z].every(x => counters(t, x, '+1/+1') === 1), [n, c, w, z].map(x => counters(t, x, '+1/+1')).join());
  check('and deathtouch', cardHasKeyword(now(t, c), def(t, c), 'deathtouch', t.game));
}

section('Aurora Awakener');
{
  const t = base(0);
  mk(t, 0, 'battlefield', SC('Blue', 'Creature — Bear', '', { p: '1', t: '1', colors: ['U'] }));
  const [l1, s1, c1, l2] = libTop(t, 0, SC('L1', 'Land', ''), SC('S1', 'Sorcery', ''), SC('C1', 'Creature — Bear', '', { p: '1', t: '1' }), SC('L2', 'Land', ''));
  card(t, 'Aurora Awakener', 'battlefield');
  settle(t, want(c1.instanceId));
  check('X is 2 (green, blue): L1, S1, C1 revealed; C1 chosen enters', zone(t, c1) === 'battlefield', zone(t, c1));
  check('the rest go to the bottom', t.P(0).deck.remainingLibrary.slice(-2).map(x => x.instanceId).sort().join() === [l1.instanceId, s1.instanceId].sort().join());
  check('the next card is untouched on top', t.P(0).deck.remainingLibrary[0].instanceId === l2.instanceId);
}

section('Rejoin the Fight');
{
  const t = base();
  const a = gy(t, 0, 'Old');
  const [m1] = libTop(t, 0, SC('M1', 'Creature — Bear', '', { p: '1', t: '1' }), SC('M2', 'Sorcery', ''), SC('M3', 'Land', ''));
  const log = [];
  cast(t, card(t, 'Rejoin the Fight'), want(m1.instanceId), log);
  check('the opponent chooses', log.some(d => d.playerId === pid(t, 1) && d.options?.length === 2));
  check('only the chosen card (one opponent) returns', zone(t, m1) === 'battlefield' && zone(t, a) === 'graveyard', `${zone(t, m1)} ${zone(t, a)}`);
}

section('Grave Endeavor');
{
  const t = base();
  const a = gy(t, 0, 'Old');
  const [l0, l1] = [lifeOf(t, 0), lifeOf(t, 1)];
  const log = [];
  cast(t, card(t, 'Grave Endeavor'), d => (d.options?.some(o => o.id === 'b') ? 'b' : undefined), log);
  const n = counters(t, a, '+1/+1'), lost = l1 - lifeOf(t, 1);
  check('the creature returns with one result as counters', zone(t, a) === 'battlefield' && n >= 1 && n <= 10, `${zone(t, a)} ${n}`);
  check('the other result is drained', lost >= 1 && lost <= 10 && lifeOf(t, 0) - l0 === lost, `${lost} ${lifeOf(t, 0) - l0}`);
  const roll = log.find(d => /You rolled/.test(d.prompt || ''));
  if (roll) check('the choice decides which', roll.options.find(o => o.id === 'b').label === `${n} counters, ${lost} life`, roll.options[1].label);
}

section('Thorin');
{
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +3/+0.\nEquip {1}'));
  const foe = bear(t, 1, 'Foe', 2, 5);
  const host = bear(t, 0, 'Host', 2, 2);
  card(t, 'Thorin, Mountain-king', 'battlefield');
  const log = [];
  settle(t, d => want(...(/damage/.test(d.prompt || '') ? [foe.instanceId] : [e.instanceId, host.instanceId]))(d), log);
  check('the Equipment is attached', now(t, e).attachedTo === host.instanceId, String(now(t, e).attachedTo));
  check('the creature deals its new power (5) to the target', zone(t, foe) === 'graveyard', `${zone(t, foe)} ${now(t, foe)?.damageMarked}`);
  const t2 = base(); const foe2 = bear(t2, 1, 'Foe', 2, 5), host2 = bear(t2, 0, 'Host', 2, 2);
  card(t2, 'Thorin, Mountain-king', 'battlefield');
  settle(t2, d => want(/damage/.test(d.prompt || '') ? foe2.instanceId : host2.instanceId)(d));
  check('no Equipment attached: no damage', zone(t2, foe2) === 'battlefield' && !now(t2, foe2).damageMarked, `${now(t2, foe2).damageMarked}`);
}

section('Kellan Joins Up');
{
  const t = base(); const k = card(t, 'Kellan Joins Up', 'battlefield');
  const cheap = mk(t, 0, 'hand', SC('Cheap', 'Creature — Bear', '', { p: '1', t: '1', mv: 3, cost: '{3}' })), dear = mk(t, 0, 'hand', SC('Dear', 'Creature — Bear', '', { p: '1', t: '1', mv: 4, cost: '{4}' }));
  const log = [];
  ev(t, { type: 'enters-battlefield', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: pid(t, 0), typeLine: 'Legendary Enchantment' });
  settle(t, want(cheap.instanceId), log);
  const offered = log.flatMap(d => d.options || []).map(o => o.id);
  check('only mana value 3 or less is offered', offered.includes(cheap.instanceId) && !offered.includes(dear.instanceId));
  check('exiled and plotted', zone(t, cheap) === 'exile' && now(t, cheap).plotted === true);
  t.game.turnNumber += 2;
  check('can be cast on a later turn', castOptions(t.game, t.P(0), now(t, cheap), def(t, cheap)).some(o => o.id === 'plot' && o.legal), JSON.stringify(castOptions(t.game, t.P(0), now(t, cheap), def(t, cheap))).slice(0, 300));
}

section('Eumidian Wastewaker');
{
  const t = base(0); const w = card(t, 'Eumidian Wastewaker', 'battlefield');
  const mine = mk(t, 0, 'battlefield', SC('MyLand', 'Land', '')), theirs = mk(t, 1, 'hand', SC('TheirCard', 'Sorcery', ''));
  const h0 = t.P(0).deck.hand.length;
  const log = [];
  ev(t, { type: 'attacks', sourceId: w.instanceId, definitionId: w.definitionId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  settle(t, want(mine.instanceId, theirs.instanceId), log);
  check('you sacrificed the land, they discarded', zone(t, mine) === 'graveyard' && zone(t, theirs) === 'graveyard', `${zone(t, mine)} ${zone(t, theirs)}`);
  check('one land card: you draw one', t.P(0).deck.hand.length === h0 + 1, `${h0} ${t.P(0).deck.hand.length}`);
}
done();
