// Phase 14 batch 104 (agent B): wordings in effects-b214B.js, played through the real stack.   node tests/node/b415.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { readFileSync } from 'node:fs';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport, spellSupport } from '../../src/engine/abilities.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';

const CARDS = Object.fromEntries([
 {
  "name": "War Cadence",
  "mana_cost": "{2}{R}",
  "type_line": "Enchantment",
  "oracle_text": "{X}{R}: This turn, creatures can't block unless their controller pays {X} for each blocking creature they control.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 {
  "name": "Blim, Comedic Genius",
  "mana_cost": "{2}{B}{R}",
  "type_line": "Legendary Creature — Imp",
  "oracle_text": "Flying\nWhenever Blim deals combat damage to a player, that player gains control of target permanent you control. Then each player loses life and discards cards equal to the number of permanents they control but don't own.",
  "colors": [
   "B",
   "R"
  ],
  "keywords": [
   "Flying"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "4",
  "toughness": "3"
 },
 {
  "name": "Fumble",
  "mana_cost": "{1}{U}",
  "type_line": "Instant",
  "oracle_text": "Return target creature to its owner's hand. Gain control of all Auras and Equipment that were attached to it, then attach them to another creature.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 {
  "name": "Jocasta, Automaton Avenger",
  "mana_cost": "{3}",
  "type_line": "Legendary Artifact Creature — Robot Hero",
  "oracle_text": "Flying\nWhenever your commander deals combat damage to a player, put a +1/+1 counter on Jocasta.\nWhenever you attack with your commander, if this card is in your graveyard, you may return it to the battlefield tapped and attacking.",
  "colors": [],
  "keywords": [
   "Flying"
  ],
  "cmc": 3,
  "layout": "normal",
  "power": "2",
  "toughness": "2"
 },
 {
  "name": "Delirium",
  "mana_cost": "{1}{B}{R}",
  "type_line": "Instant",
  "oracle_text": "Cast this spell only during an opponent's turn.\nTap target creature that player controls. That creature deals damage equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn.",
  "colors": [
   "B",
   "R"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 {
  "name": "The Master, Gallifrey's End",
  "mana_cost": "{2}{B}{R}",
  "type_line": "Legendary Creature — Time Lord Rogue",
  "oracle_text": "Make Them Pay — Whenever a nontoken artifact creature you control dies, you may exile it. If you do, choose an opponent with the most life among your opponents. That player faces a villainous choice — They lose 4 life, or you create a token that's a copy of that card.",
  "colors": [
   "B",
   "R"
  ],
  "keywords": [
   "Make Them Pay"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "4",
  "toughness": "3"
 },
 {
  "name": "Kellan, Planar Trailblazer",
  "mana_cost": "{R}",
  "type_line": "Legendary Creature — Human Faerie Scout",
  "oracle_text": "{1}{R}: If Kellan is a Scout, it becomes a Human Faerie Detective and gains \"Whenever Kellan deals combat damage to a player, exile the top card of your library. You may play that card this turn.\"\n{2}{R}: If Kellan is a Detective, it becomes a 3/2 Human Faerie Rogue and gains double strike.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 1,
  "layout": "normal",
  "power": "2",
  "toughness": "1"
 },
 {
  "name": "Overclocked Electromancer",
  "mana_cost": "{2}{R}",
  "type_line": "Creature — Lizard Wizard",
  "oracle_text": "At the beginning of combat on your turn, you may pay {E}{E}{E}. If you do, put a +1/+1 counter on this creature.\nWhenever this creature attacks, double its power until end of turn.\nWhenever this creature deals combat damage to a creature, if that creature was dealt excess damage this turn, you get X {E}, where X is that excess damage.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Double"
  ],
  "cmc": 3,
  "layout": "normal",
  "power": "2",
  "toughness": "2"
 },
 {
  "name": "Aegar, the Freezing Flame",
  "mana_cost": "{1}{U}{R}",
  "type_line": "Legendary Creature — Giant Wizard",
  "oracle_text": "Whenever a creature or planeswalker an opponent controls is dealt excess damage, if a Giant, Wizard, or spell you controlled dealt damage to it this turn, draw a card.",
  "colors": [
   "R",
   "U"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 {
  "name": "The Beamtown Bullies",
  "mana_cost": "{1}{B}{R}{G}",
  "type_line": "Legendary Creature — Ogre Devil Warrior",
  "oracle_text": "Vigilance, haste\n{T}: Target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. It gains haste. Goad it. At the beginning of the next end step, exile it. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)",
  "colors": [
   "B",
   "G",
   "R"
  ],
  "keywords": [
   "Goad",
   "Vigilance",
   "Haste"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "4",
  "toughness": "4"
 },
 {
  "name": "Rhino's Rampage",
  "mana_cost": "{R/G}",
  "type_line": "Sorcery",
  "oracle_text": "Target creature you control gets +1/+0 until end of turn. It fights target creature an opponent controls. When excess damage is dealt to the creature an opponent controls this way, destroy up to one target noncreature artifact with mana value 3 or less.",
  "colors": [
   "G",
   "R"
  ],
  "keywords": [
   "Fight"
  ],
  "cmc": 1,
  "layout": "normal"
 },
 {
  "name": "Chaotic Transformation",
  "mana_cost": "{5}{R}",
  "type_line": "Sorcery",
  "oracle_text": "Exile up to one target artifact, up to one target creature, up to one target enchantment, up to one target planeswalker, and/or up to one target land. For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 6,
  "layout": "normal"
 },
 {
  "name": "Web of Inertia",
  "mana_cost": "{2}{U}",
  "type_line": "Enchantment",
  "oracle_text": "At the beginning of combat on each opponent's turn, that player may exile a card from their graveyard. If the player doesn't, creatures they control can't attack you this turn.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 {
  "name": "Liege of the Tangle",
  "mana_cost": "{6}{G}{G}",
  "type_line": "Creature — Elemental",
  "oracle_text": "Trample\nWhenever this creature deals combat damage to a player, you may choose any number of target lands you control and put an awakening counter on each of them. Each of those lands is an 8/8 green Elemental creature for as long as it has an awakening counter on it. They're still lands.",
  "colors": [
   "G"
  ],
  "keywords": [
   "Trample"
  ],
  "cmc": 8,
  "layout": "normal",
  "power": "8",
  "toughness": "8"
 },
 {
  "name": "Captain Marvel, Apex Avenger",
  "mana_cost": "{5}{R}{W}",
  "type_line": "Legendary Creature — Human Kree Hero",
  "oracle_text": "Flying, double strike, indestructible\nWhenever you put one or more counters on another creature, if it's not a Kree, you may put the same number and kind of counters on Captain Marvel.",
  "colors": [
   "R",
   "W"
  ],
  "keywords": [
   "Flying",
   "Indestructible",
   "Double strike"
  ],
  "cmc": 7,
  "layout": "normal",
  "power": "4",
  "toughness": "4"
 },
 {
  "name": "Rowan, Scholar of Sparks // Will, Scholar of Frost",
  "type_line": "Legendary Planeswalker — Rowan // Legendary Planeswalker — Will",
  "keywords": [],
  "cmc": 3,
  "layout": "modal_dfc",
  "card_faces": [
   {
    "name": "Rowan, Scholar of Sparks",
    "mana_cost": "{2}{R}",
    "type_line": "Legendary Planeswalker — Rowan",
    "oracle_text": "Instant and sorcery spells you cast cost {1} less to cast.\n+1: Rowan deals 1 damage to each opponent. If you've drawn three or more cards this turn, she deals 3 damage to each opponent instead.\n−4: You get an emblem with \"Whenever you cast an instant or sorcery spell, you may pay {2}. If you do, copy that spell. You may choose new targets for the copy.\"",
    "colors": [
     "R"
    ],
    "loyalty": "2"
   },
   {
    "name": "Will, Scholar of Frost",
    "mana_cost": "{4}{U}",
    "type_line": "Legendary Planeswalker — Will",
    "oracle_text": "Instant and sorcery spells you cast cost {1} less to cast.\n+1: Up to one target creature has base power and toughness 0/2 until your next turn.\n−3: Draw two cards.\n−7: Exile up to five target permanents. For each permanent exiled this way, its controller creates a 4/4 blue and red Elemental creature token.",
    "colors": [
     "U"
    ],
    "loyalty": "4"
   }
  ]
 }
].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b415-def-${++uid}`;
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
  const d = scryfallToDefinition({ color_identity: [], ...CARDS[n] });
  if (/Instant|Sorcery/.test(d.typeLine)) { const a = spellSupport(d); check(`${n} is read`, a.supported, JSON.stringify(a.reasons)); }
  else { const a = analyzeDefinitionSupport(d); const gaps = a.unsupported.filter(u => !/^Static: (?:\{|Instant and sorcery spells you cast)/.test(u)); check(`${n} is automatic`, !gaps.length, JSON.stringify(gaps)); }
}
section('near misses stay by hand');
for (const s of ["This turn, creatures can't attack unless their controller pays {X} for each blocking creature they control.", 'Tap target creature. That creature deals damage equal to its power to its controller.', 'If that creature was dealt excess damage this turn, you gain X life, where X is that excess damage.'])
  check(`by hand: ${s}`, !compileEffectText(s, { sourceName: 'X' }).supported);

const step = (t, type, i = 0) => { ev(t, { type, playerId: pid(t, i), activePlayerId: pid(t, i) }); };
const gy = (t, i, n, type = 'Creature — Bear', x = {}) => mk(t, i, 'graveyard', SC(n, type, '', { p: '2', t: '2', mv: 2, cost: '{2}', ...x }));
const act = (t, c, n, pick, log) => { const e = activate(t, c, n, pick, log); if (e) throw new Error(`activate ${def(t, c).name}: ${e}`); };
const toCombat = (t, i = 0) => { t.game.phase = 'declare-attackers'; };
const life = (t, i) => t.P(i).life;

section('War Cadence');
{
  const t = base(6); const w = card(t, 'War Cadence', 'battlefield'); const att = bear(t, 0, 'Att'), blk = bear(t, 1, 'Blk');
  act(t, w, 0, d => (d.kind === 'number' ? 3 : undefined));
  const { blockTaxB198C, attackTaxB198C } = await import('../../src/engine/effects-b198C.js');
  check('each blocker costs {X}', blockTaxB198C(t.game, now(t, blk)).generic === 3, JSON.stringify(blockTaxB198C(t.game, now(t, blk))));
  check('attacking is not taxed', !attackTaxB198C(t.game, now(t, att), pid(t, 1)).generic);
  t.game.turnNumber += 1;
  check('it ends with the turn', !blockTaxB198C(t.game, now(t, blk)).generic);
}

section('Blim');
{
  const t = base(); const b = card(t, 'Blim, Comedic Genius', 'battlefield'); const gift = bear(t, 0, 'Gift Bear');
  for (const n of ['H1', 'H2']) mk(t, 1, 'hand', SC(n, 'Instant'));
  const l1 = life(t, 1), l0 = life(t, 0);
  ev(t, { type: 'combat-damage-player', sourceId: b.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 4 });
  flow(t, want(gift.instanceId));
  check('the damaged player takes the permanent', where(t, gift).i === 1 && now(t, gift).controllerId === pid(t, 1), JSON.stringify(where(t, gift).i));
  check('they lose 1 and discard 1', life(t, 1) === l1 - 1 && t.P(1).deck.hand.length === 1, JSON.stringify([life(t, 1), t.P(1).deck.hand.length]));
  check('you own everything you control: nothing', life(t, 0) === l0);
}

section('Fumble');
{
  const t = base(); const f = card(t, 'Fumble'); const victim = bear(t, 1, 'Victim'), other = bear(t, 0, 'Mine');
  const axe = mk(t, 1, 'battlefield', SC('Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}'));
  const aura = mk(t, 1, 'battlefield', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.'));
  axe.attachedTo = victim.instanceId; aura.attachedTo = victim.instanceId;
  cast(t, f, want(victim.instanceId, other.instanceId));
  check('the creature returns', zone(t, victim) === 'hand', zone(t, victim));
  check('you control the Equipment and Aura, now on your creature', [axe, aura].every(x => zone(t, x) === 'battlefield' && where(t, x).i === 0 && now(t, x).attachedTo === other.instanceId), JSON.stringify([axe, aura].map(x => [zone(t, x), where(t, x).i, now(t, x)?.attachedTo])));
}

section('Jocasta');
{
  const t = base(); const j = card(t, 'Jocasta, Automaton Avenger', 'graveyard'); const cmd = bear(t, 0, 'Boss');
  t.P(0).commanders = [{ cardId: cmd.definitionId }];
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: cmd.instanceId, defenderId: pid(t, 1) }], defenders: [pid(t, 1)], blocks: {} };
  ev(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [cmd.instanceId], defenders: [pid(t, 1)] });
  flow(t, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  check('returns tapped and attacking', zone(t, j) === 'battlefield' && now(t, j).tapped && t.game.combatState.attackers.some(a => a.instanceId === j.instanceId), zone(t, j));
}

section('Delirium');
{
  const t = base(); const d = card(t, 'Delirium'); const big = bear(t, 1, 'Big', 4);
  t.game.activePlayerId = pid(t, 1);
  const l = life(t, 1);
  const r = t.ctl.dispatch({ type: 'play', instanceId: d.instanceId }, t.as(0));
  check('castable on their turn', r.ok, r.error);
  flow(t, want(big.instanceId));
  check('tapped; its controller takes its power', now(t, big).tapped && life(t, 1) === l - 4, JSON.stringify([now(t, big).tapped, life(t, 1)]));
  const t2 = base(); const d2 = card(t2, 'Delirium'); bear(t2, 1, 'Big', 4);
  check('not on your own turn', !t2.ctl.dispatch({ type: 'play', instanceId: d2.instanceId }, t2.as(0)).ok);
}

section('The Master');
for (const choice of ['life', 'copy']) {
  const t = base(); card(t, "The Master, Gallifrey's End", 'battlefield'); const golem = mk(t, 0, 'graveyard', SC('Golem', 'Artifact Creature — Golem', '', { p: '3', t: '3' }));
  const l = life(t, 1);
  ev(t, { type: 'dies', sourceId: golem.instanceId, definitionId: golem.definitionId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Artifact Creature — Golem', token: false });
  flow(t, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : d.options?.some(o => o.id === choice) ? choice : undefined));
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  check(`${choice}: exiled, then the choice`, zone(t, golem) === 'exile' && (choice === 'life' ? life(t, 1) === l - 4 && !tok : life(t, 1) === l && tok && def(t, tok).name === 'Golem'), JSON.stringify([zone(t, golem), life(t, 1), !!tok]));
}

section('Kellan');
{
  const t = base(); const k = card(t, 'Kellan, Planar Trailblazer', 'battlefield');
  act(t, k, 1);
  check('level 2 does nothing to a Scout', !/Rogue/.test(def(t, k).typeLine), def(t, k).typeLine);
  act(t, k, 0);
  check('a Detective now', /Detective/.test(def(t, k).typeLine) && !/Scout/.test(def(t, k).typeLine), def(t, k).typeLine);
  const lib = t.P(0).deck.remainingLibrary.length;
  ev(t, { type: 'combat-damage-player', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 1 }); flow(t);
  check('the gained ability exiles the top card', t.P(0).deck.remainingLibrary.length === lib - 1, `${lib} ${t.P(0).deck.remainingLibrary.length}`);
  act(t, k, 1);
  check('a 3/2 Rogue with double strike', /Rogue/.test(def(t, k).typeLine) && effectivePower(now(t, k), def(t, k), t.game) === 3 && cardHasKeyword(now(t, k), def(t, k), 'Double strike', t.game), JSON.stringify([def(t, k).typeLine, effectivePower(now(t, k), def(t, k), t.game)]));
}

section('Overclocked Electromancer and Aegar');
{
  const t = base(); const e = card(t, 'Overclocked Electromancer', 'battlefield'); card(t, 'Aegar, the Freezing Flame', 'battlefield');
  const blk = bear(t, 1, 'Small', 1, 1);
  deck(t, 0, 'Draw me');
  const hand = t.P(0).deck.hand.length;
  now(t, blk).damageMarked = 2;
  ev(t, { type: 'combat-damage-creature', sourceId: e.instanceId, definitionId: e.definitionId, controllerId: pid(t, 0), targetId: blk.instanceId, amount: 2 });
  flow(t);
  check('one excess damage: one energy', Number(t.P(0).counters?.energy || t.P(0).energy || 0) === 1, JSON.stringify([t.P(0).counters, t.P(0).energy]));
  check('Aegar: Electromancer is a Wizard, so draw', t.P(0).deck.hand.length === hand + 1, `${t.P(0).deck.hand.length}`);
}
{
  const t = base(); card(t, 'Aegar, the Freezing Flame', 'battlefield');
  const src = mk(t, 0, 'battlefield', SC('Wiz', 'Creature — Human Wizard', '', { p: '3', t: '3' })), blk = bear(t, 1, 'Small', 1, 1), mine = bear(t, 0, 'Mine', 1, 1);
  deck(t, 0, 'A'); deck(t, 0, 'B');
  const hand = t.P(0).deck.hand.length;
  now(t, blk).damageMarked = 3;
  ev(t, { type: 'combat-damage-creature', sourceId: src.instanceId, definitionId: src.definitionId, controllerId: pid(t, 0), targetId: blk.instanceId, amount: 3 }); flow(t);
  check('a Wizard dealt excess damage to theirs: draw', t.P(0).deck.hand.length === hand + 1, `${t.P(0).deck.hand.length}`);
  now(t, mine).damageMarked = 3;
  ev(t, { type: 'damage-permanent', sourceId: src.instanceId, controllerId: pid(t, 0), targetId: mine.instanceId, amount: 3, lethal: 1 }); flow(t);
  check('your own creature does not count', t.P(0).deck.hand.length === hand + 1);
}

section('The Beamtown Bullies');
{
  const t = base(); const b = card(t, 'The Beamtown Bullies', 'battlefield'); const dead = gy(t, 0, 'Dead');
  gy(t, 0, 'Legend', 'Legendary Creature — Bear');
  check('nothing on your own turn', !t.P(1).deck.battlefield.some(c => c.instanceId === dead.instanceId));
  check('cannot be activated on your own turn', !!activate(t, b, 0) && !now(t, b).tapped);
  t.game.activePlayerId = pid(t, 1); now(t, b).tapped = false;
  const log = [];
  act(t, b, 0, want(dead.instanceId), log);
  check('it goes to the active opponent with haste and goad', where(t, dead).i === 1 && zone(t, dead) === 'battlefield' && cardHasKeyword(now(t, dead), def(t, dead), 'Haste', t.game) && (now(t, dead).temporaryEffects || []).some(x => /goad/.test(x.kind)), JSON.stringify([where(t, dead), now(t, dead)?.temporaryEffects]));
  check('the legendary creature is not offered', !log.some(d => d.options?.some(o => o.label === 'Legend')));
  step(t, 'end-step', 1); flow(t);
  check('exiled at the next end step', zone(t, dead) === 'exile', zone(t, dead));
}

section("Rhino's Rampage");
for (const [toughness, destroyed] of [[1, true], [8, false]]) {
  const t = base(); const r = card(t, "Rhino's Rampage"); const mine = bear(t, 0, 'Rhino', 4), theirs = bear(t, 1, 'Wall', 0, toughness);
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '', { mv: 2 }));
  cast(t, r, want(mine.instanceId, theirs.instanceId, rock.instanceId));
  check(`toughness ${toughness}: the artifact ${destroyed ? 'is destroyed' : 'stays'}`, (zone(t, rock) === 'graveyard') === destroyed, `${zone(t, rock)} ${zone(t, theirs)}`);
}

section('Chaotic Transformation');
{
  const t = base(); const c = card(t, 'Chaotic Transformation'); const b = bear(t, 1, 'Gone');
  const next = mk(t, 1, 'library', SC('Next', 'Creature — Bear', '', { p: '5', t: '5' }));
  cast(t, c, d => (d.options?.some(o => o.id === b.instanceId) ? (d.kind === 'choose-many' ? [b.instanceId] : b.instanceId) : d.options?.some(o => o.id === 'none') ? 'none' : d.optional || d.allowNone ? null : undefined));
  check('exiled, and the next creature card comes out for its controller', zone(t, b) === 'exile' && zone(t, next) === 'battlefield' && where(t, next).i === 1, `${zone(t, b)} ${zone(t, next)}`);
}

section('Web of Inertia');
for (const pays of [true, false]) {
  const t = base(); card(t, 'Web of Inertia', 'battlefield'); const a = bear(t, 1, 'Foe'); const g = gy(t, 1, 'Fodder');
  t.game.activePlayerId = pid(t, 1);
  step(t, 'begin-combat', 1); flow(t, d => (pays ? want(g.instanceId)(d) : d.allowNone ? d.options.find(o => o.id === 'none')?.id ?? '' : undefined));
  const { attackBanB198C } = await import('../../src/engine/effects-b198C.js');
  check(pays ? 'exiling a card: they may attack' : 'not exiling: they cannot attack you', pays ? zone(t, g) === 'exile' && !attackBanB198C(t.game, now(t, a), pid(t, 0)) : zone(t, g) === 'graveyard' && !!attackBanB198C(t.game, now(t, a), pid(t, 0)), zone(t, g));
}

section('Liege of the Tangle');
{
  const t = base(3); const l = card(t, 'Liege of the Tangle', 'battlefield'); const lands = t.P(0).deck.battlefield.filter(c => /Land/.test(def(t, c).typeLine));
  ev(t, { type: 'combat-damage-player', sourceId: l.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 8 });
  flow(t, d => (d.kind === 'choose-many' ? [lands[0].instanceId, lands[1].instanceId] : d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  const x = def(t, now(t, lands[0]));
  check('chosen lands are 8/8 green Elemental creatures, still lands', /Land Creature/.test(x.typeLine) && /Elemental/.test(x.typeLine) && effectivePower(now(t, lands[0]), x, t.game) === 8 && x.colors.includes('G'), x.typeLine);
  check('the other land is unchanged', !/Creature/.test(def(t, now(t, lands[2])).typeLine));
  now(t, lands[0]).counters.awakening = 0;
  check('without its counter it is just a land', !/Creature/.test(def(t, now(t, lands[0])).typeLine));
}

section('Captain Marvel');
{
  const t = base(); const m = card(t, 'Captain Marvel, Apex Avenger', 'battlefield'); const b = bear(t, 0, 'Pal'), kree = bear(t, 0, 'K', 2, 2, { type: 'Creature — Kree' });
  ev(t, { type: 'counter-added', targetId: b.instanceId, controllerId: pid(t, 0), sourceControllerId: pid(t, 0), counter: 'flying', amount: 2 });
  flow(t, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  check('the same number and kind', counters(t, m, 'flying') === 2, JSON.stringify(now(t, m).counters));
  ev(t, { type: 'counter-added', targetId: kree.instanceId, controllerId: pid(t, 0), sourceControllerId: pid(t, 0), counter: '+1/+1', amount: 1 });
  ev(t, { type: 'counter-added', targetId: b.instanceId, controllerId: pid(t, 0), sourceControllerId: pid(t, 1), counter: '+1/+1', amount: 1 });
  flow(t, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
  check('not for a Kree, nor for counters another player puts', !counters(t, m, '+1/+1'), JSON.stringify(now(t, m).counters));
}

section('Rowan emblem');
{
  const t = base(); const r = card(t, 'Rowan, Scholar of Sparks // Will, Scholar of Frost', 'battlefield'); now(t, r).counters = { loyalty: 6 };
  const n = parseActivatedAbilities(def(t, r)).findIndex(a => /emblem/i.test(a.effect || a.text));
  act(t, r, n);
  check('you get the emblem', (t.P(0).emblems || []).length === 1, JSON.stringify(t.P(0).emblems));
  const bolt = mk(t, 0, 'hand', SC('Zap', 'Instant', 'You gain 3 life.', { cost: '{1}', mv: 1 }));
  const l = life(t, 0);
  cast(t, bolt, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : d.options?.some(o => o.id === 'pay') ? 'pay' : undefined));
  check('paying {2} copies the spell', life(t, 0) === l + 6, `${life(t, 0) - l}`);
}

done();
