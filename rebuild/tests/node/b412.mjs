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
 },
 "Ebony Fly": {
  "name": "Ebony Fly",
  "mana_cost": "{2}",
  "type_line": "Artifact",
  "oracle_text": "This artifact enters tapped.\n{T}: Add {C}.\n{4}: Roll a d6. Until end of turn, you may have this artifact become an X/X Insect artifact creature with flying, where X is the result.\nWhenever this artifact attacks, another target attacking creature gains flying until end of turn.",
  "colors": [],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 "Círdan the Shipwright": {
  "name": "Círdan the Shipwright",
  "mana_cost": "{3}{G}{U}",
  "type_line": "Legendary Creature — Elf Noble",
  "oracle_text": "Vigilance\nSecret council — Whenever Círdan enters or attacks, each player secretly votes for a player, then those votes are revealed. Each player draws a card for each vote they received. Each player who received no votes may put a permanent card from their hand onto the battlefield.",
  "colors": [
   "G",
   "U"
  ],
  "keywords": [
   "Vigilance",
   "Secret council"
  ],
  "cmc": 5,
  "layout": "normal",
  "power": "3",
  "toughness": "4"
 },
 "Trap the Trespassers": {
  "name": "Trap the Trespassers",
  "mana_cost": "{2}{U}",
  "type_line": "Instant",
  "oracle_text": "Secret council — Each player secretly votes for a creature you don't control, then those votes are revealed. For each creature with one or more votes, put that many stun counters on it, then tap it. (If a permanent with a stun counter would become untapped, remove one from it instead.)",
  "colors": [
   "U"
  ],
  "keywords": [
   "Secret council"
  ],
  "cmc": 3,
  "layout": "normal"
 },
 "Master of the Wild Hunt": {
  "name": "Master of the Wild Hunt",
  "mana_cost": "{2}{G}{G}",
  "type_line": "Creature — Human Shaman",
  "oracle_text": "At the beginning of your upkeep, create a 2/2 green Wolf creature token.\n{T}: Tap all untapped Wolf creatures you control. Each Wolf tapped this way deals damage equal to its power to target creature. That creature deals damage equal to its power divided as its controller chooses among any number of those Wolves.",
  "colors": [
   "G"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Danse Macabre": {
  "name": "Danse Macabre",
  "mana_cost": "{3}{B}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Each player sacrifices a nontoken creature of their choice. Roll a d20 and add the toughness of the creature you sacrificed this way.\n1—14 | Return a creature card put into a graveyard this way to the battlefield under your control.\n15+ | Return up to two creature cards put into graveyards this way to the battlefield under your control.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 5,
  "layout": "normal"
 },
 "Myojin of Cryptic Dreams": {
  "name": "Myojin of Cryptic Dreams",
  "mana_cost": "{5}{U}{U}{U}",
  "type_line": "Legendary Creature — Spirit",
  "oracle_text": "Myojin of Cryptic Dreams enters with an indestructible counter on it if you cast it from your hand.\nRemove an indestructible counter from Myojin of Cryptic Dreams: Copy target permanent spell you control three times. (The copies become tokens.)",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 8,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Azor's Gateway // Sanctum of the Sun": {
  "name": "Azor's Gateway // Sanctum of the Sun",
  "type_line": "Legendary Artifact // Legendary Land",
  "card_faces": [
   {
    "object": "card_face",
    "name": "Azor's Gateway",
    "mana_cost": "{2}",
    "type_line": "Legendary Artifact",
    "oracle_text": "{1}, {T}: Draw a card, then exile a card from your hand. If cards with five or more different mana values are exiled with Azor's Gateway, you gain 5 life, untap Azor's Gateway, and transform it.",
    "colors": [],
    "artist": "Yeong-Hao Han",
    "artist_id": "f8e7f8d6-6dde-4059-973c-30f1fd1bbe4e",
    "illustration_id": "6204e81b-e7af-4ac8-a16a-9c7f0598d67f",
    "image_uris": {
     "small": "https://cards.scryfall.io/small/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "normal": "https://cards.scryfall.io/normal/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "large": "https://cards.scryfall.io/large/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "png": "https://cards.scryfall.io/png/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.png?1783935273",
     "art_crop": "https://cards.scryfall.io/art_crop/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "border_crop": "https://cards.scryfall.io/border_crop/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "thumb": "https://cards.scryfall.io/thumb/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "grid": "https://cards.scryfall.io/grid/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "display": "https://cards.scryfall.io/display/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "art": "https://cards.scryfall.io/art/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "crop": "https://cards.scryfall.io/crop/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "jpeg": "https://cards.scryfall.io/normal/front/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273"
    }
   },
   {
    "object": "card_face",
    "name": "Sanctum of the Sun",
    "mana_cost": "",
    "type_line": "Legendary Land",
    "oracle_text": "(Transforms from Azor's Gateway.)\n{T}: Add X mana of any one color, where X is your life total.",
    "colors": [],
    "flavor_text": "As soon as Jace laid eyes on the great sphinx's chamber, the shards of memory began sliding into place.",
    "artist": "Yeong-Hao Han",
    "artist_id": "f8e7f8d6-6dde-4059-973c-30f1fd1bbe4e",
    "illustration_id": "d7dcf0e5-86a8-4ab7-9dd0-2b9eb7eee6c2",
    "image_uris": {
     "small": "https://cards.scryfall.io/small/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "normal": "https://cards.scryfall.io/normal/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "large": "https://cards.scryfall.io/large/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "png": "https://cards.scryfall.io/png/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.png?1783935273",
     "art_crop": "https://cards.scryfall.io/art_crop/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "border_crop": "https://cards.scryfall.io/border_crop/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273",
     "thumb": "https://cards.scryfall.io/thumb/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "grid": "https://cards.scryfall.io/grid/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "display": "https://cards.scryfall.io/display/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "art": "https://cards.scryfall.io/art/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "crop": "https://cards.scryfall.io/crop/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.webp?1783935273",
     "jpeg": "https://cards.scryfall.io/normal/back/3/0/303d51ab-b9c4-4647-950f-291daabe7b81.jpg?1783935273"
    }
   }
  ],
  "keywords": [
   "Transform"
  ],
  "cmc": 2,
  "layout": "transform"
 },
 "Contact Other Plane": {
  "name": "Contact Other Plane",
  "mana_cost": "{3}{U}",
  "type_line": "Instant",
  "oracle_text": "Roll a d20.\n1—9 | Draw two cards.\n10—19 | Scry 2, then draw two cards.\n20 | Scry 3, then draw three cards.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Scry"
  ],
  "cmc": 4,
  "layout": "normal"
 },
 "Netherese Puzzle-Ward": {
  "name": "Netherese Puzzle-Ward",
  "mana_cost": "{3}{U}",
  "type_line": "Enchantment",
  "oracle_text": "Focus Beam — At the beginning of your upkeep, roll a d4. Scry X, where X is the result.\nPerfect Illumination — Whenever you roll a die's highest natural result, draw a card.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Scry"
  ],
  "cmc": 4,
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
const attacks = (t, c) => ev(t, { type: 'attacks', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
const hand = (t, i) => t.P(i).deck.hand.length;

section('Círdan');
{
  const t = base(); const c = card(t, 'Círdan the Shipwright', 'battlefield');
  settle(t, d => (/vote/.test(d.prompt || '') ? pid(t, 0) : undefined));
  const mine = mk(t, 1, 'hand', SC('Their Bear', 'Creature — Bear', '', { p: '2', t: '2' }));
  const [h0, h1] = [hand(t, 0), hand(t, 1)], log = [];
  attacks(t, c);
  settle(t, d => (/secretly vote/.test(d.prompt || '') ? pid(t, 0) : want(mine.instanceId)(d)), log);
  check('both vote for P1: P1 draws two', hand(t, 0) === h0 + 2, `${hand(t, 0) - h0}`);
  check('P2, with no votes, draws nothing and puts a permanent card in', zone(t, mine) === 'battlefield' && hand(t, 1) === h1 - 1, `${zone(t, mine)} ${hand(t, 1) - h1}`);
}

section('Trap the Trespassers');
{
  const t = base(); const a = bear(t, 1, 'A'), b = bear(t, 1, 'B'), own = bear(t, 0, 'Own');
  const log = [];
  cast(t, card(t, 'Trap the Trespassers'), d => (/secretly vote/.test(d.prompt || '') ? a.instanceId : undefined), log);
  check('your creatures are not offered', log.filter(d => /secretly vote/.test(d.prompt || '')).every(d => !d.options.some(o => o.id === own.instanceId)));
  check('two votes: two stun counters, tapped', counters(t, a, 'stun') === 2 && now(t, a).tapped === true && !counters(t, b, 'stun') && !now(t, b).tapped, `${counters(t, a, 'stun')} ${now(t, a).tapped}`);
}

section('Master of the Wild Hunt');
{
  const t = base(); const m = card(t, 'Master of the Wild Hunt', 'battlefield');
  const w1 = bear(t, 0, 'W1', 2, 2, { type: 'Creature — Wolf' }), w2 = bear(t, 0, 'W2', 2, 2, { type: 'Creature — Wolf' });
  const foe = bear(t, 1, 'Foe', 3, 4), log = [];
  const err = activate(t, m, 0, d => (d.kind === 'number' ? 2 : want(foe.instanceId)(d)), log);
  check('activates', err === '', err);
  check('the Wolves deal 4: the creature dies', zone(t, foe) === 'graveyard', `${zone(t, foe)} ${now(t, foe)?.damageMarked}`);
  check('its controller divides 3: 2 and 1 (the first Wolf dies)', zone(t, w1) === 'graveyard' && zone(t, w2) === 'battlefield' && now(t, w2).damageMarked === 1 && now(t, w2).tapped, `${zone(t, w1)} ${zone(t, w2)} ${now(t, w2)?.damageMarked}`);
  check('the opponent was asked', log.some(d => d.kind === 'number' && d.playerId === pid(t, 1)));
}

section('Myojin of Cryptic Dreams');
{
  const t = base(); const m = card(t, 'Myojin of Cryptic Dreams', 'battlefield');
  const pet = mk(t, 0, 'hand', SC('Pet', 'Creature — Bear', '', { p: '1', t: '1', cost: '{1}', mv: 1 }));
  now(t, m).counters = { indestructible: 1 };
  mk(t, 0, 'hand', SC('Held', 'Instant', 'You gain 1 life.', { cost: '{1}', mv: 1 }));
  t.ctl.dispatch({ type: 'play', instanceId: pet.instanceId }, t.as(0));
  check('the creature spell waits', t.game.stack.length === 1);
  const err = activate(t, m, 0, want(t.game.stack[0]?.id));
  check('activates', err === '', err);
  const pets = t.P(0).deck.battlefield.filter(c => def(t, c)?.name === 'Pet');
  check('the spell and three token copies', pets.length === 4 && pets.filter(c => c.token).length === 3, `${pets.length}`);
  check('the counter was paid', !counters(t, m, 'indestructible'));
}

{
  const t = base(20); const m = card(t, 'Myojin of Cryptic Dreams');
  cast(t, m);
  check('cast from hand: enters with an indestructible counter', zone(t, m) === 'battlefield' && counters(t, m, 'indestructible') === 1, `${zone(t, m)} ${counters(t, m, 'indestructible')}`);
  const t2 = base(); const m2 = card(t2, 'Myojin of Cryptic Dreams', 'battlefield');
  check('put onto the battlefield otherwise: none', !counters(t2, m2, 'indestructible'));
}

section("Azor's Gateway");
{
  const t = base(); const g = card(t, "Azor's Gateway // Sanctum of the Sun", 'battlefield');
  const life = lifeOf(t, 0);
  for (const mv of [0, 1, 2, 3, 4]) {
    const c = mk(t, 0, 'hand', SC(`V${mv}`, mv ? 'Sorcery' : 'Land', '', { mv }));
    now(t, g).tapped = false;
    const err = activate(t, g, 0, want(c.instanceId));
    if (err) check(`activation ${mv}`, false, err);
    if (mv === 3) check('four mana values: not yet', def(t, now(t, g)).name !== 'Sanctum of the Sun' && lifeOf(t, 0) === life && now(t, g).tapped);
  }
  check('five: 5 life, untapped, transformed', lifeOf(t, 0) === life + 5 && !now(t, g).tapped && def(t, now(t, g)).name === 'Sanctum of the Sun', `${lifeOf(t, 0) - life} ${now(t, g).tapped} ${def(t, now(t, g)).name}`);
  const want2 = lifeOf(t, 0);
  t.ctl.dispatch({ type: 'activate', instanceId: g.instanceId, abilityId: parseActivatedAbilities(def(t, now(t, g)))[0].id }, t.as(0));
  flow(t, d => (d.options?.find(o => /green/i.test(o.label)) || {}).id);
  check('the back face taps for as much mana as your life total', t.game.log.some(l => l.text.includes(`Sanctum of the Sun for ${want2} green mana`)), JSON.stringify(t.game.log.slice(0, 2).map(l => l.text)));
}

section('Ebony Fly');
for (const yes of [true, false]) {
  const t = base(); const f = card(t, 'Ebony Fly', 'battlefield'); now(t, f).tapped = false;
  const log = [];
  activate(t, f, parseActivatedAbilities(def(t, f)).findIndex(a => /d6/.test(a.effect)), d => (d.kind === 'confirm' ? yes : undefined), log);
  const n = Number((log.find(d => d.kind === 'confirm')?.prompt.match(/rolled (\d)/) || [])[1]);
  check(`rolled ${n}; ${yes ? 'becomes that size, with flying' : 'declined: stays an artifact'}`, n >= 1 && n <= 6 && (yes ? effectivePower(now(t, f), def(t, f), t.game) === n && cardHasKeyword(now(t, f), def(t, f), 'flying', t.game) : !/Creature/.test(def(t, f).typeLine)), `${effectivePower(now(t, f), def(t, f), t.game)}`);
}

for (const [name, kind] of [['Contact Other Plane', 'contact'], ['Netherese Puzzle-Ward', 'focus']]) {
  section(name);
  const t = base(); libTop(t, 0, ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => SC(`L${i}`, 'Sorcery', '')));
  const log = [], h = hand(t, 0), top3 = t.P(0).deck.remainingLibrary.slice(0, 4).map(c => c.instanceId);
  const pick = d => (d.kind === 'arrange' ? { top: [], other: d.cards.map(c => c.id) } : undefined);
  if (kind === 'contact') cast(t, card(t, name), pick, log);
  else { card(t, name, 'battlefield'); ev(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); settle(t, pick, log); }
  const look = log.find(d => d.kind === 'arrange');
  const n = Number((look?.prompt.match(/rolled (\d+)/) || [])[1]);
  if (kind === 'contact') {
    const want2 = n === 20 ? 3 : 2;
    check(`draws ${look ? want2 : 2}; a low roll asks no scry`, hand(t, 0) === h + (look ? want2 : 2), `${hand(t, 0) - h}`);
    if (look) check('the scryed cards went to the bottom before the draw', !t.P(0).deck.hand.some(c => top3.slice(0, look.cards.length).includes(c.instanceId)));
  } else {
    check(`scry ${n} (d4)`, n >= 1 && n <= 4 && look.cards.length === n, `${n} ${look?.cards.length}`);
    check('drawn only on a natural 4', hand(t, 0) === h + (n === 4 ? 1 : 0), `${n} ${hand(t, 0) - h}`);
  }
}
{
  const t = base(); card(t, 'Netherese Puzzle-Ward', 'battlefield'); const h = hand(t, 0);
  ev(t, { type: 'die-rolled', playerId: pid(t, 0), controllerId: pid(t, 0), result: 20, sides: 20 }); settle(t);
  check('a natural 20 on a d20 draws', hand(t, 0) === h + 1);
  ev(t, { type: 'die-rolled', playerId: pid(t, 0), controllerId: pid(t, 0), result: 6, sides: 20 }); settle(t);
  ev(t, { type: 'die-rolled', playerId: pid(t, 1), controllerId: pid(t, 1), result: 20, sides: 20 }); settle(t);
  check('a 6, or an opponent\'s 20, does not', hand(t, 0) === h + 1);
}

section('Danse Macabre');
{
  const t = base(); const mine = bear(t, 0, 'Mine', 2, 20), theirs = bear(t, 1, 'Theirs');
  const log = [];
  cast(t, card(t, 'Danse Macabre'), d => want(theirs.instanceId, mine.instanceId)(d), log);
  check('toughness 20 puts the total over 15: both return to you', zone(t, mine) === 'battlefield' && zone(t, theirs) === 'battlefield' && where(t, theirs).card.controllerId === pid(t, 0), `${zone(t, mine)} ${zone(t, theirs)}`);
}

section('batch 103 review: "counter … unless its controller pays {1} for each …" asks the counted amount');
for (const [pay, countered] of [['no', true], ['pay', false]]) {
  const t = base(14);
  for (const n of ['a', 'b', 'c']) gy(t, 0, `Stutter dead ${n}`);
  const x = mk(t, 0, 'hand', SC('Test Stutter', 'Instant', 'Counter target spell unless its controller pays {1} for each card in your graveyard.', { cost: '{U}' }));
  const victim = putSpell(t);
  const log = [];
  cast(t, x, d => (/pay \{/.test(d.title || '') ? pay : undefined), log);
  const asked = log.find(d => /pay \{/.test(d.title || ''));
  check(`3 cards in the graveyard: asks {3} (${pay})`, asked?.title.includes('{3}'), asked?.title);
  check(countered ? 'not paid: the spell is countered' : 'paid: the spell resolves', countered ? zone(t, victim) === 'graveyard' && !onStack(t) : lifeOf(t, 1) > 40, `${zone(t, victim)} ${lifeOf(t, 1)}`);
}
done();
