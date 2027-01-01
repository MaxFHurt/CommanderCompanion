// Phase 14 batch 102 (agent C): wordings in effects-b212C.js, played through the real stack.   node tests/node/b410.mjs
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

const CARDS = {
 "Arcbond": {
  "name": "Arcbond",
  "mana_cost": "{2}{R}",
  "type_line": "Instant",
  "oracle_text": "Choose target creature. Whenever that creature is dealt damage this turn, it deals that much damage to each other creature and each player.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 3.0,
  "layout": "normal"
 },

 "Case of the Uneaten Feast": {
  "name": "Case of the Uneaten Feast",
  "mana_cost": "{W}",
  "type_line": "Enchantment — Case",
  "oracle_text": "Whenever a creature you control enters, you gain 1 life.\nTo solve — You've gained 5 or more life this turn. (If unsolved, solve at the beginning of your end step.)\nSolved — Sacrifice this Case: Creature cards in your graveyard gain \"You may cast this card from your graveyard\" until end of turn.",
  "colors": [
   "W"
  ],
  "keywords": [
   "Solved"
  ],
  "cmc": 1.0,
  "layout": "case"
 },
 "Xolatoyac, the Smiling Flood": {
  "name": "Xolatoyac, the Smiling Flood",
  "mana_cost": "{4}{G}{U}",
  "type_line": "Legendary Creature — Salamander Serpent",
  "oracle_text": "Whenever Xolatoyac enters or attacks, put a flood counter on target land. That land is an Island in addition to its other types for as long as it has a flood counter on it.\nAt the beginning of your end step, untap each permanent you control with a counter on it.",
  "colors": [
   "G",
   "U"
  ],
  "keywords": [],
  "cmc": 6.0,
  "layout": "normal",
  "power": "6",
  "toughness": "6"
 },
 "Rot Hulk": {
  "name": "Rot Hulk",
  "mana_cost": "{5}{B}{B}",
  "type_line": "Creature — Zombie",
  "oracle_text": "Menace\nWhen this creature enters, return up to X target Zombie cards from your graveyard to the battlefield, where X is the number of opponents you have.",
  "colors": [
   "B"
  ],
  "keywords": [
   "Menace"
  ],
  "cmc": 7.0,
  "layout": "normal",
  "power": "5",
  "toughness": "5"
 },
 "Aberrant Return": {
  "name": "Aberrant Return",
  "mana_cost": "{4}{B}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Put one, two, or three target creature cards from graveyards onto the battlefield under your control. Each of them enters with an additional -1/-1 counter on it.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 6.0,
  "layout": "normal"
 },
 "Phoenix Chick": {
  "name": "Phoenix Chick",
  "mana_cost": "{R}",
  "type_line": "Creature — Phoenix",
  "oracle_text": "Flying, haste\nThis creature can't block.\nWhenever you attack with three or more creatures, you may pay {R}{R}. If you do, return this card from your graveyard to the battlefield tapped and attacking with a +1/+1 counter on it.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Flying",
   "Haste"
  ],
  "cmc": 1.0,
  "layout": "normal",
  "power": "1",
  "toughness": "1"
 },
 "Disorder in the Court": {
  "name": "Disorder in the Court",
  "mana_cost": "{X}{W}{U}",
  "type_line": "Instant",
  "oracle_text": "Exile X target creatures, then investigate X times. Return the exiled cards to the battlefield tapped under their owners' control at the beginning of the next end step. (To investigate, create a Clue token. It's an artifact with \"{2}, Sacrifice this token: Draw a card.\")",
  "colors": [
   "U",
   "W"
  ],
  "keywords": [
   "Investigate"
  ],
  "cmc": 2.0,
  "layout": "normal"
 },
 "Chandra, Legacy of Fire": {
  "name": "Chandra, Legacy of Fire",
  "mana_cost": "{4}{R}",
  "type_line": "Legendary Planeswalker — Chandra",
  "oracle_text": "At the beginning of your end step, Chandra deals X damage to each opponent, where X is the number of planeswalkers you control.\n+1: Add {R} for each planeswalker you control.\n0: Remove a loyalty counter from each of any number of permanents you control. Exile that many cards from the top of your library. You may play them this turn.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 5.0,
  "layout": "normal",
  "loyalty": "3"
 },
 "Myrkul's Edict": {
  "name": "Myrkul's Edict",
  "mana_cost": "{1}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Roll a d20.\n1—9 | Choose an opponent. That player sacrifices a creature of their choice.\n10—19 | Each opponent sacrifices a creature of their choice.\n20 | Each opponent sacrifices a creature with the greatest power among creatures that player controls.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 2.0,
  "layout": "normal"
 },
 "Golden Argosy": {
  "name": "Golden Argosy",
  "mana_cost": "{4}",
  "type_line": "Legendary Artifact — Vehicle",
  "oracle_text": "Whenever Golden Argosy attacks, exile each creature that crewed it this turn. Return them to the battlefield tapped under their owner's control at the beginning of the next end step.\nCrew 1 (Tap any number of creatures you control with total power 1 or more: This Vehicle becomes an artifact creature until end of turn.)",
  "colors": [],
  "keywords": [
   "Crew"
  ],
  "cmc": 4.0,
  "layout": "normal",
  "power": "3",
  "toughness": "6"
 },
 "Oath of Nissa": {
  "name": "Oath of Nissa",
  "mana_cost": "{G}",
  "type_line": "Legendary Enchantment",
  "oracle_text": "When Oath of Nissa enters, look at the top three cards of your library. You may reveal a creature, land, or planeswalker card from among them and put it into your hand. Put the rest on the bottom of your library in any order.\nYou may spend mana as though it were mana of any color to cast planeswalker spells.",
  "colors": [
   "G"
  ],
  "keywords": [],
  "cmc": 1.0,
  "layout": "normal"
 },
 "Calix, Destiny's Hand": {
  "name": "Calix, Destiny's Hand",
  "mana_cost": "{2}{G}{W}",
  "type_line": "Legendary Planeswalker — Calix",
  "oracle_text": "+1: Look at the top four cards of your library. You may reveal an enchantment card from among them and put that card into your hand. Put the rest on the bottom of your library in a random order.\n−3: Exile target creature or enchantment you don't control until target enchantment you control leaves the battlefield.\n−7: Return all enchantment cards from your graveyard to the battlefield.",
  "colors": [
   "G",
   "W"
  ],
  "keywords": [],
  "cmc": 4.0,
  "layout": "normal",
  "loyalty": "4"
 },

 "Tamiyo, the Moon Sage": {
  "name": "Tamiyo, the Moon Sage",
  "mana_cost": "{3}{U}{U}",
  "type_line": "Legendary Planeswalker — Tamiyo",
  "oracle_text": "+1: Tap target permanent. It doesn't untap during its controller's next untap step.\n−2: Draw a card for each tapped creature target player controls.\n−8: You get an emblem with \"You have no maximum hand size\" and \"Whenever a card is put into your graveyard from anywhere, you may return it to your hand.\"",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 5.0,
  "layout": "normal",
  "loyalty": "4"
 }
};
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b410-def-${++uid}`;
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
for (const s of ["Target Goblin or Orc or Pirate you control can't be blocked this turn.", 'Put a flood counter on target land. That land is an Island in addition to its other types.', 'Return the exiled cards to the battlefield at the beginning of the next end step.'])
  check(`not read: ${s}`, !compileEffectText(s, { sourceName: 'Test Card' }).supported);

section('Xolatoyac');
{
  const t = base();
  const target = mk(t, 1, 'battlefield', SC('Wastes2', 'Land', '{T}: Add {C}.'));
  const x = card(t, 'Xolatoyac, the Smiling Flood');
  cast(t, x, want(target.instanceId));
  check('flood counter on the land', counters(t, target, 'flood') === 1, counters(t, target, 'flood'));
  check('the land is an Island', /Island/.test(def(t, now(t, target)).typeLine), def(t, now(t, target)).typeLine);
}

section('Phoenix Chick');
for (const [n, comes] of [[3, true], [2, false]]) {
  const t = base();
  const chick = card(t, 'Phoenix Chick', 'graveyard');
  const attackers = [...Array(n)].map((_, k) => bear(t, 0, `Att${k}`));
  t.game.phase = 'declare-attackers'; t.game.activePlayerId = pid(t, 0);
  t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, defenderId: pid(t, 1), attackerControllerId: pid(t, 0) })), blocks: {} };
  ev(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: attackers.map(a => a.instanceId) });
  settle(t, d => (d.key === 'may-pay' ? 'pay' : undefined));
  check(`${n} attackers: ${comes ? 'returns' : 'stays'}`, zone(t, chick) === (comes ? 'battlefield' : 'graveyard'), zone(t, chick));
  if (comes) check('tapped, with a +1/+1 counter, attacking', now(t, chick).tapped && counters(t, chick, '+1/+1') === 1 && t.game.combatState.attackers.some(a => a.instanceId === chick.instanceId), JSON.stringify(now(t, chick).counters));
}
{
  const t = base();
  const chick = card(t, 'Phoenix Chick', 'graveyard');
  const attackers = [...Array(3)].map((_, k) => bear(t, 0, `Att${k}`));
  ev(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: attackers.map(a => a.instanceId) });
  settle(t, d => (d.key === 'may-pay' ? 'no' : undefined));
  check('declined: stays in the graveyard', zone(t, chick) === 'graveyard');
}

section('Rot Hulk');
{
  const t = base();
  const z1 = card(t, 'Rot Hulk', 'graveyard'), z2 = mk(t, 0, 'graveyard', SC('Zed', 'Creature — Zombie', '', { p: '2', t: '2' })), b = mk(t, 0, 'graveyard', SC('NotZed', 'Creature — Bear', '', { p: '2', t: '2' }));
  const hulk = card(t, 'Rot Hulk');
  const log = [];
  cast(t, hulk, want(z2.instanceId, z1.instanceId), log);
  const d = log.find(x => x.kind === 'choose-many');
  check('one opponent: at most one card, Zombies only', d && d.max === 1 && !d.options.some(o => o.id === b.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('that Zombie returns', zone(t, z2) === 'battlefield' && zone(t, b) === 'graveyard');
}

section("Myrkul's Edict");
{
  const seen = new Set();
  for (let i = 0; i < 400 && seen.size < 3; i++) {
    const t = base();
    const small = bear(t, 1, 'Small', 1), big = bear(t, 1, 'Big', 5), mine = bear(t, 0, 'Mine');
    for (let k = 0; k < i; k++) t.game.log.unshift({ text: 'x', turn: 1, at: '' });
    const e = card(t, "Myrkul's Edict");
    const log = [];
    cast(t, e, want(small.instanceId), log);
    const line = t.game.log.find(x => /rolls a d20: /.test(x.text));
    const roll = Number(line?.text.match(/d20: (\d+)/)?.[1]);
    const band = roll === 20 ? 20 : roll >= 10 ? 10 : 1;
    const ok20 = band === 20 ? zone(t, big) === 'graveyard' && zone(t, small) === 'battlefield' : zone(t, small) === 'graveyard' && zone(t, big) === 'battlefield';
    if (!seen.has(band)) { check(`roll band ${band} (${roll}): the right creature is sacrificed, mine stays`, ok20 && zone(t, mine) === 'battlefield', `${zone(t, small)} ${zone(t, big)}`); if (band !== 20) check('the opponent picks', log.some(d => d.playerId === pid(t, 1) && /sacrifice/.test(d.prompt))); }
    seen.add(band);
  }
  check('all three results seen', seen.size === 3, [...seen].join(','));
}

section('Disorder in the Court');
{
  const t = base();
  const a = bear(t, 1, 'A'), b = bear(t, 0, 'B');
  const s = card(t, 'Disorder in the Court');
  t.game.activePlayerId = pid(t, 0);
  cast(t, s, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId) ? [a.instanceId, b.instanceId] : undefined));
  const clues = t.P(0).deck.battlefield.filter(c => def(t, c).name === 'Clue').length;
  check('both exiled and two Clues', zone(t, a) === 'exile' && zone(t, b) === 'exile' && clues === 2, `${zone(t, a)} ${zone(t, b)} ${clues}`);
  toEndStep(t);
  check('both return tapped under their owners at the end step', zone(t, a) === 'battlefield' && zone(t, b) === 'battlefield' && now(t, a).tapped && where(t, a).i === 1 && where(t, b).i === 0, `${zone(t, a)} ${zone(t, b)}`);
}

section('Golden Argosy');
{
  const t = base();
  const ship = card(t, 'Golden Argosy', 'battlefield'), crew = bear(t, 0, 'Crew'), idle = bear(t, 0, 'Idle');
  now(t, ship).crewedBy = { turn: t.game.turnNumber, ids: [crew.instanceId] };
  ev(t, { type: 'attacks', sourceId: ship.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  settle(t);
  check('only the crew is exiled', zone(t, crew) === 'exile' && zone(t, idle) === 'battlefield', zone(t, crew));
  toEndStep(t);
  check('it returns tapped at the end step', zone(t, crew) === 'battlefield' && now(t, crew).tapped, zone(t, crew));
}

section('Case of the Uneaten Feast');
{
  const t = base();
  const cs = card(t, 'Case of the Uneaten Feast', 'battlefield');
  now(t, cs).solvedB204C = true; now(t, cs).solved = true;
  const dead = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Bear', '', { p: '2', t: '2', cost: '{2}' }));
  const rock = mk(t, 0, 'graveyard', SC('Rock', 'Artifact', '', { cost: '{2}' }));
  check('not castable before', !castOptions(t.game, t.P(0), now(t, dead), def(t, dead)).length);
  const abilities = parseActivatedAbilities(def(t, now(t, cs)));
  const err = abilities.length ? activate(t, cs, 0) : 'no ability';
  check('sacrificed', !err && zone(t, cs) === 'graveyard', err);
  check('the creature card may be cast, the artifact may not', castOptions(t.game, t.P(0), now(t, dead), def(t, dead)).length === 1 && !castOptions(t.game, t.P(0), now(t, rock), def(t, rock)).length);
  if (!err) { cast(t, now(t, dead)); check('cast from the graveyard', zone(t, dead) === 'battlefield', zone(t, dead)); }
}

section("Calix, Destiny's Hand");
{
  const t = base();
  const cx = card(t, "Calix, Destiny's Hand", 'battlefield'); now(t, cx).counters = { loyalty: 4 };
  const anchor = mk(t, 0, 'battlefield', SC('Anchor', 'Enchantment', '')), foe = bear(t, 1, 'Foe'), mine = bear(t, 0, 'Mine');
  const log = [];
  const err = activate(t, cx, 1, want(foe.instanceId, anchor.instanceId), log);
  check('activated at −3', !err && counters(t, cx, 'loyalty') === 1, `${err} ${counters(t, cx, 'loyalty')}`);
  check('only theirs may be exiled', !log[0]?.options?.some(o => o.id === mine.instanceId));
  check('the creature is exiled', zone(t, foe) === 'exile', zone(t, foe));
  moveCard(t.game, anchor.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check('it returns when the enchantment leaves', zone(t, foe) === 'battlefield' && where(t, foe).i === 1, zone(t, foe));
}

section('Chandra, Legacy of Fire');
{
  const t = base();
  const ch = card(t, 'Chandra, Legacy of Fire', 'battlefield'); now(t, ch).counters = { loyalty: 3 };
  const other = mk(t, 0, 'battlefield', SC('Walker', 'Legendary Planeswalker — Bob', '')); now(t, other).counters = { loyalty: 2 };
  const top1 = deck(t, 0, 'Second'), top2 = deck(t, 0, 'First');
  const err = activate(t, ch, 1, want(ch.instanceId, other.instanceId));
  check('a counter from each chosen', !err && counters(t, ch, 'loyalty') === 2 && counters(t, other, 'loyalty') === 1, `${err} ${counters(t, ch, 'loyalty')} ${counters(t, other, 'loyalty')}`);
  check('two cards exiled and playable this turn', zone(t, top1) === 'exile' && zone(t, top2) === 'exile' && now(t, top1).playPermission?.until === 'turn' && now(t, top2).playPermission?.playerId === pid(t, 0), `${zone(t, top1)} ${zone(t, top2)} ${JSON.stringify(now(t, top1).playPermission)}`);
}
{
  const t = base();
  const ch = card(t, 'Chandra, Legacy of Fire', 'battlefield'); now(t, ch).counters = { loyalty: 3 };
  const w = mk(t, 0, 'battlefield', SC('Walker2', 'Legendary Planeswalker — Bob', '')); now(t, w).counters = { loyalty: 2 };
  const err = activate(t, ch, 0);
  check('+1 adds {R} for each planeswalker', !err && counters(t, ch, 'loyalty') === 4 && /"R":2/.test(JSON.stringify(t.P(0).manaPool || t.P(0).mana || {})), `${err} ${counters(t, ch, 'loyalty')} ${JSON.stringify(t.P(0).manaPool || t.P(0).mana)}`);
  const life = t.P(1).life; t.game.activePlayerId = pid(t, 0);
  ev(t, { type: 'end-step', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  settle(t);
  check('end step: X damage to each opponent (two planeswalkers)', t.P(1).life === life - 2, `${life} ${t.P(1).life}`);
}

section('Aberrant Return');
{
  const t = base();
  const mine = mk(t, 0, 'graveyard', SC('Mine', 'Creature — Bear', '', { p: '3', t: '3' })), theirs = mk(t, 1, 'graveyard', SC('Theirs', 'Creature — Bear', '', { p: '3', t: '3' })), rock = mk(t, 1, 'graveyard', SC('Rock', 'Artifact', ''));
  const s = card(t, 'Aberrant Return'), log = [];
  cast(t, s, want(mine.instanceId, theirs.instanceId), log);
  const d = log.find(x => x.kind === 'choose-many');
  check('one to three creature cards from any graveyard', d && d.min === 1 && d.max === 2 && !d.options.some(o => o.id === rock.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('both under your control with a -1/-1 counter', where(t, mine).i === 0 && where(t, theirs).i === 0 && zone(t, theirs) === 'battlefield' && counters(t, mine, '-1/-1') === 1 && counters(t, theirs, '-1/-1') === 1, `${zone(t, mine)} ${zone(t, theirs)} ${counters(t, theirs, '-1/-1')}`);
}

section('Oath of Nissa');
for (const oath of [true, false]) {
  const t = base(0);
  t.game.activePlayerId = pid(t, 0); t.game.phase = 'precombat-main';
  for (let k = 0; k < 4; k++) mk(t, 0, 'battlefield', SC(`Wastes${k}`, 'Land', '{T}: Add {C}.'));
  const walker = mk(t, 0, 'hand', SC('Redwalker', 'Legendary Planeswalker — Bob', '', { cost: '{2}{R}{R}', colors: ['R'], mv: 4 }));
  if (oath) { for (const n of ['L3', 'L2', 'L1']) deck(t, 0, n); }
  if (oath) { card(t, 'Oath of Nissa', 'battlefield'); flow(t, d => (d.kind === 'arrange' ? { top: d.cards.map(c => c.id) } : undefined)); }
  t.game.activePlayerId = pid(t, 0); t.game.phase = 'precombat-main';
  const opts = castOptions(t.game, t.P(0), now(t, walker), def(t, walker));
  check(`${oath ? 'with' : 'without'} Oath: {R}{R} ${oath ? 'paid' : 'not paid'} with colourless mana`, opts.some(o => o.legal) === oath, JSON.stringify(opts.map(o => o.reasons)));
}
{
  const t = base();
  const c1 = mk(t, 0, 'library', SC('Deep', 'Sorcery', '')), c2 = mk(t, 0, 'library', SC('Critter', 'Creature — Bear', '', { p: '1', t: '1' })), c3 = mk(t, 0, 'library', SC('Blank', 'Instant', ''));
  const o = card(t, 'Oath of Nissa');
  cast(t, o, d => (d.kind === 'arrange' ? { top: d.cards.map(c => c.id) } : want(c2.instanceId)(d)));
  check('the creature card goes to hand', zone(t, c2) === 'hand', zone(t, c2));
}

section('Tamiyo, the Moon Sage');
{
  const t = base();
  const tm = card(t, 'Tamiyo, the Moon Sage', 'battlefield'); now(t, tm).counters = { loyalty: 9 };
  const err = activate(t, tm, 2);
  check('emblem and no maximum hand size', !err && t.P(0).noMaxHandSize && (t.P(0).emblems || []).length === 1, `${err} ${JSON.stringify(t.P(0).emblems)}`);
  const gone = mk(t, 0, 'hand', SC('Gone', 'Instant', ''));
  moveCard(t.game, gone.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t, d => (d.kind === 'confirm' ? true : undefined));
  check('it comes back to hand', zone(t, gone) === 'hand', zone(t, gone));
  const stay = mk(t, 0, 'hand', SC('Stay', 'Instant', ''));
  moveCard(t.game, stay.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t, d => (d.kind === 'confirm' ? false : undefined));
  check('you may decline', zone(t, stay) === 'graveyard', zone(t, stay));
  const theirs = mk(t, 1, 'hand', SC('Theirs', 'Instant', ''));
  moveCard(t.game, theirs.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check("an opponent's card stays", zone(t, theirs) === 'graveyard');
}

section('Arcbond');
{
  const t = base();
  const a = bear(t, 0, 'Bonded', 2, 9), b = bear(t, 1, 'Other', 2, 9);
  const s = card(t, 'Arcbond');
  cast(t, s, want(a.instanceId));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 3 }], { x: a.instanceId, sourceId: null, __fx: null });
  ev(t, { type: 'damage-permanent', targetId: a.instanceId, amount: 3, sourceId: null, controllerId: pid(t, 1) });
  settle(t);
  check('3 damage to each other creature and each player', now(t, b).damageMarked === 3 && t.P(0).life === l0 - 3 && t.P(1).life === l1 - 3, `${now(t, b).damageMarked} ${l0 - t.P(0).life} ${l1 - t.P(1).life}`);
  check('not to itself again', Number(now(t, a).damageMarked || 0) === 3 && zone(t, a) === 'battlefield' && zone(t, b) === 'battlefield', now(t, a).damageMarked);
}

done();
