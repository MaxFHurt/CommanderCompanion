// Phase 14 batch 103 (agent A): wordings in effects-b213A.js, played through the real engine.   node tests/node/b411.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects, moveCard, compileEffectText } from '../../src/engine/effects.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { castText } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';

let uid = 0;
const CARDS = {
 "Long River Lurker": {
  "name": "Long River Lurker",
  "mana_cost": "{2}{U}",
  "type_line": "Creature — Frog Scout",
  "oracle_text": "Ward {1}\nOther Frogs you control have ward {1}.\nWhen this creature enters, target creature you control can't be blocked this turn. Whenever that creature deals combat damage this turn, you may exile it. If you do, return it to the battlefield under its owner's control.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Ward"
  ],
  "cmc": 3,
  "layout": "normal",
  "power": "2",
  "toughness": "3"
 },
 "Crystalline Giant": {
  "name": "Crystalline Giant",
  "mana_cost": "{3}",
  "type_line": "Artifact Creature — Giant",
  "oracle_text": "At the beginning of combat on your turn, choose a kind of counter at random that this creature doesn't have on it from among flying, first strike, deathtouch, hexproof, lifelink, menace, reach, trample, vigilance, and +1/+1. Put a counter of that kind on this creature.",
  "colors": [],
  "keywords": [],
  "cmc": 3,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Killian, Decisive Mentor": {
  "name": "Killian, Decisive Mentor",
  "mana_cost": "{1}{W}{B}",
  "type_line": "Legendary Creature — Human Warlock",
  "oracle_text": "Whenever an enchantment you control enters, tap up to one target creature and goad it. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)\nWhenever one or more creatures that are enchanted by an Aura you control attack, draw a card.",
  "colors": [
   "B",
   "W"
  ],
  "keywords": [
   "Goad"
  ],
  "cmc": 3,
  "layout": "normal",
  "power": "2",
  "toughness": "3"
 },
 "Cone of Cold": {
  "name": "Cone of Cold",
  "mana_cost": "{3}{U}",
  "type_line": "Sorcery",
  "oracle_text": "Roll a d20.\n1—9 | Tap all creatures your opponents control.\n10—19 | Tap all creatures your opponents control. Those creatures don't untap during their controllers' next untap steps.\n20 | Tap all creatures your opponents control. Those creatures don't untap during their controllers' next untap steps. Until your next turn, creatures your opponents control enter tapped.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal"
 },
 "Welcome the Dead": {
  "name": "Welcome the Dead",
  "mana_cost": "{3}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Draw two cards, then discard a card and you lose 2 life. Create X tapped 2/2 black Zombie Druid creature tokens, where X is the number of cards that were put into your graveyard from your hand or library this turn.\nFlashback {5}{B} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
  "colors": [
   "B"
  ],
  "keywords": [
   "Flashback"
  ],
  "cmc": 4,
  "layout": "normal"
 },
 "Mob Verdict": {
  "name": "Mob Verdict",
  "mana_cost": "{2}{R}{R}",
  "type_line": "Sorcery",
  "oracle_text": "Secret council — Each player secretly votes for another player, then those votes are revealed. For each vote an opponent received, Mob Verdict deals 2 damage to that player and each creature that player controls. For each vote you received, draw a card.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Secret council"
  ],
  "cmc": 4,
  "layout": "normal"
 },
 "Divert Disaster": {
  "name": "Divert Disaster",
  "mana_cost": "{1}{U}",
  "type_line": "Instant",
  "oracle_text": "Counter target spell unless its controller pays {2}. If they do, you create a Lander token. (It's an artifact with \"{2}, {T}, Sacrifice this token: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.\")",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 "Protection Racket": {
  "name": "Protection Racket",
  "mana_cost": "{2}{B}",
  "type_line": "Enchantment",
  "oracle_text": "At the beginning of your upkeep, repeat the following process for each opponent in turn order. Reveal the top card of your library. That player may pay life equal to that card's mana value. If they do, exile that card. Otherwise, put it into your hand.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 "Tanuki Transplanter": {
  "name": "Tanuki Transplanter",
  "mana_cost": "{3}{G}",
  "type_line": "Artifact Creature — Equipment Dog",
  "oracle_text": "Whenever this creature or equipped creature attacks, add an amount of {G} equal to its power. Until end of turn, you don't lose this mana as steps and phases end.\nReconfigure {3} ({3}: Attach to target creature you control; or unattach from a creature. Reconfigure only as a sorcery. While attached, this isn't a creature.)",
  "colors": [
   "G"
  ],
  "keywords": [
   "Reconfigure"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "2",
  "toughness": "4"
 },
 "Narset of the Ancient Way": {
  "name": "Narset of the Ancient Way",
  "mana_cost": "{1}{U}{R}{W}",
  "type_line": "Legendary Planeswalker — Narset",
  "oracle_text": "+1: You gain 2 life. Add {U}, {R}, or {W}. Spend this mana only to cast a noncreature spell.\n−2: Draw a card, then you may discard a card. When you discard a nonland card this way, Narset deals damage equal to that card's mana value to target creature or planeswalker.\n−6: You get an emblem with \"Whenever you cast a noncreature spell, this emblem deals 2 damage to any target.\"",
  "colors": [
   "R",
   "U",
   "W"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal",
  "loyalty": "4"
 },
 "Afterlife Insurance": {
  "name": "Afterlife Insurance",
  "mana_cost": "{1}{W/B}",
  "type_line": "Instant",
  "oracle_text": "Creatures you control gain afterlife 1 until end of turn. Draw a card. (When a creature with afterlife 1 dies, create a 1/1 white and black Spirit creature token with flying.)",
  "colors": [
   "B",
   "W"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 "Split Decision": {
  "name": "Split Decision",
  "mana_cost": "{1}{U}",
  "type_line": "Instant",
  "oracle_text": "Will of the council — Choose target instant or sorcery spell. Starting with you, each player votes for denial or duplication. If denial gets more votes, counter the spell. If duplication gets more votes or the vote is tied, copy the spell. You may choose new targets for the copy.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Will of the council"
  ],
  "cmc": 2,
  "layout": "normal"
 },
 "Chandra, Chill of Compliance": {
  "name": "Chandra, Chill of Compliance",
  "mana_cost": "{1}{U}{U}",
  "type_line": "Legendary Planeswalker — Chandra",
  "oracle_text": "+1: Surveil 1. If you put a noncreature, nonland card into your graveyard this way, put that card into your hand.\n+1: Add {U}. Spend this mana only to cast a noncreature spell.\n−X: Tap target artifact or creature. Put X stun counters on it.\n−6: You get an emblem with \"Whenever you cast a spell, draw a card.\"",
  "colors": [
   "U"
  ],
  "keywords": [
   "Surveil"
  ],
  "cmc": 3,
  "layout": "normal",
  "loyalty": "3"
 },
 "Creeping Renaissance": {
  "name": "Creeping Renaissance",
  "mana_cost": "{3}{G}{G}",
  "type_line": "Sorcery",
  "oracle_text": "Choose a permanent type. Return all cards of the chosen type from your graveyard to your hand.\nFlashback {5}{G}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
  "colors": [
   "G"
  ],
  "keywords": [
   "Flashback"
  ],
  "cmc": 5,
  "layout": "normal"
 },
 "Yusri, Fortune's Flame": {
  "name": "Yusri, Fortune's Flame",
  "mana_cost": "{1}{U}{R}",
  "type_line": "Legendary Creature — Efreet",
  "oracle_text": "Flying\nWhenever Yusri attacks, choose a number between 1 and 5. Flip that many coins. For each flip you win, draw a card. For each flip you lose, Yusri deals 2 damage to you. If you won five flips this way, you may cast spells from your hand this turn without paying their mana costs.",
  "colors": [
   "R",
   "U"
  ],
  "keywords": [
   "Flying"
  ],
  "cmc": 3,
  "layout": "normal",
  "power": "2",
  "toughness": "3"
 },
 "Jace, Mirror Mage": {
  "name": "Jace, Mirror Mage",
  "mana_cost": "{1}{U}{U}",
  "type_line": "Legendary Planeswalker — Jace",
  "oracle_text": "Kicker {2}\nWhen Jace enters, if Jace was kicked, create a token that's a copy of Jace, except it's not legendary and its starting loyalty is 1.\n+1: Scry 2.\n0: Draw a card and reveal it. Remove a number of loyalty counters equal to that card's mana value from Jace.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Kicker",
   "Scry"
  ],
  "cmc": 3,
  "layout": "normal",
  "loyalty": "4"
 },
 "The Sixth Doctor": {
  "name": "The Sixth Doctor",
  "mana_cost": "{4}{G}{U}",
  "type_line": "Legendary Creature — Time Lord Doctor",
  "oracle_text": "Time Lord's Prerogative — Whenever you cast a historic spell, copy it, except the copy isn't legendary. This ability triggers only once each turn. (Artifacts, legendaries, and Sagas are historic. A copy of a permanent spell becomes a token.)",
  "colors": [
   "G",
   "U"
  ],
  "keywords": [
   "Time Lord's Prerogative"
  ],
  "cmc": 6,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Vronos, Masked Inquisitor": {
  "name": "Vronos, Masked Inquisitor",
  "mana_cost": "{3}{U}{U}",
  "type_line": "Legendary Planeswalker — Vronos",
  "oracle_text": "+1: Up to two other target planeswalkers you control phase out at the beginning of the next end step. (Treat them and anything attached to them as though they don't exist until your next turn.)\n−2: For each opponent, return up to one target nonland permanent that player controls to its owner's hand.\n−7: Target artifact you control becomes a 9/9 Construct artifact creature and gains vigilance, indestructible, and \"This creature can't be blocked.\"",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 5,
  "layout": "normal",
  "loyalty": "5"
 },
 "Etrata, the Silencer": {
  "name": "Etrata, the Silencer",
  "mana_cost": "{2}{U}{B}",
  "type_line": "Legendary Creature — Vampire Assassin",
  "oracle_text": "Etrata can't be blocked.\nWhenever Etrata deals combat damage to a player, exile target creature that player controls and put a hit counter on that card. That player loses the game if they own three or more exiled cards with hit counters on them. Etrata's owner shuffles Etrata into their library.",
  "colors": [
   "B",
   "U"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal",
  "power": "3",
  "toughness": "5"
 },
 "Voracious Bibliophile": {
  "name": "Voracious Bibliophile",
  "mana_cost": "{3}{U}",
  "type_line": "Creature — Dragon",
  "oracle_text": "Flying, vigilance\nWhenever you cast a spell with one or more targets, draw that many cards.",
  "colors": [
   "U"
  ],
  "keywords": [
   "Flying",
   "Vigilance"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "3",
  "toughness": "3"
 },
 "Cacophony Unleashed": {
  "name": "Cacophony Unleashed",
  "mana_cost": "{5}{B}{B}",
  "type_line": "Enchantment",
  "oracle_text": "When this enchantment enters, if you cast it, destroy all nonenchantment creatures.\nWhenever this enchantment or another enchantment you control enters, until end of turn, this enchantment becomes a legendary 6/6 Nightmare God creature with menace and deathtouch. It's still an enchantment.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 7,
  "layout": "normal"
 },
 "Feast of the Victorious Dead": {
  "name": "Feast of the Victorious Dead",
  "mana_cost": "{W}{B}",
  "type_line": "Enchantment",
  "oracle_text": "At the beginning of your end step, if one or more creatures died this turn, you gain that much life and distribute that many +1/+1 counters among any number of creatures you control.",
  "colors": [
   "B",
   "W"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 }
};
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b411-def-${++uid}`;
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
  check(`${n} is automatic`, r.spell.supported && !r.unsupported.filter(u => !u.startsWith('Static: ')).length, JSON.stringify(r.unsupported));   // Static lines are played below or by rules.js
}
check('another card with the Crystalline Giant sentence is not read', !compileEffectText("choose a kind of counter at random that this creature doesn't have on it from among flying, first strike, deathtouch, hexproof, lifelink, menace, reach, trample, vigilance, and +1/+1. Put a counter of that kind on this creature.", { sourceName: 'Other Card' }).supported);
check('another emblem is still by hand', !compileEffectText('You get an emblem with "Whenever you cast a spell, draw two cards."', { sourceName: 'X' }).supported);

const life = (t, i) => t.P(i).life;
const handN = (t, i = 0) => t.P(i).deck.hand.length;
const field = t => t.game.players.flatMap(p => p.deck.battlefield);
const tokensNamed = (t, n) => field(t).filter(c => c.token && def(t, c).name === n);
const run = (t, effects, bindings = {}, i = 0) => applyEffects(t.game, pid(t, i), effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const compiled = (text, name) => { const r = compileEffectText(text, { sourceName: name }); if (!r.supported) throw new Error(`not read: ${text}`); return r; };
const oracle = (n, re) => CARDS[n].oracle_text.split('\n').find(l => re.test(l)).replace(/^[^:]+: /, '');

section('Crystalline Giant');
{
  const t = base(); const g = card(t, 'Crystalline Giant', 'battlefield');
  check('no keyword from the words of its own text', !['flying', 'first strike', 'deathtouch', 'hexproof', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'].some(k => cardHasKeyword(now(t, g), def(t, g), k, t.game)));
  for (let k = 0; k < 10; k++) { ev(t, { type: 'begin-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t); }
  const c = now(t, g).counters || {};
  check('ten combats: one counter of each of the ten kinds', Object.keys(c).length === 10 && Object.values(c).every(v => v === 1), JSON.stringify(c));
  ev(t, { type: 'begin-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t);
  check('an eleventh adds nothing', Object.values(now(t, g).counters).reduce((a, b) => a + b, 0) === 10);
  check('the keyword counters give the keyword', cardHasKeyword(now(t, g), def(t, g), 'flying', t.game));
}

section('Killian');
{
  const t = base(); card(t, 'Killian, Decisive Mentor', 'battlefield');
  const mine = bear(t, 0, 'Wearer'), theirs = bear(t, 1, 'Foe'), plain = bear(t, 0, 'Bare');
  const aura = mk(t, 0, 'battlefield', SC('Charm', 'Enchantment — Aura', 'Enchant creature'));
  aura.attachedTo = theirs.instanceId; aura.controllerId = pid(t, 0);
  const h = handN(t);
  ev(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [plain.instanceId, mine.instanceId], defenders: [pid(t, 1)] }); flow(t);
  check('unenchanted attackers: no draw', handN(t) === h);
  ev(t, { type: 'attackers-declared', controllerId: pid(t, 1), attackers: [theirs.instanceId], defenders: [pid(t, 0)] }); flow(t);
  check("an opponent's creature wearing your Aura attacks: draw one", handN(t) === h + 1, `${h} -> ${handN(t)}`);
}

section('Cone of Cold');
{
  const r = compiled(CARDS['Cone of Cold'].oracle_text.replace(/\n/g, ' ') === '' ? '' : 'Tap all creatures your opponents control. Those creatures don\'t untap during their controllers\' next untap steps. Until your next turn, creatures your opponents control enter tapped.', 'Cone of Cold');
  const t = base(); const foe = bear(t, 1, 'Foe'), me = bear(t, 0, 'Me');
  run(t, r.effects);
  check('their creature is tapped and will skip one untap step', now(t, foe).tapped && (now(t, foe).temporaryEffects || []).some(e => e.kind === 'skip-next-untap'));
  check('mine is not', !now(t, me).tapped);
  const late = mk(t, 1, 'hand', SC('Late', 'Creature — Bear', '', { p: '2', t: '2' })), ours = mk(t, 0, 'hand', SC('Ours', 'Creature — Bear', '', { p: '2', t: '2' }));
  moveCard(t.game, late.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  moveCard(t.game, ours.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  check('their new creature enters tapped, mine does not', now(t, late).tapped && !now(t, ours).tapped);
  run(t, compiled('Create a 2/2 black Zombie creature token.', 'X').effects, {}, 1);
  check('their new token enters tapped too', tokensNamed(t, 'Zombie').every(c => c.tapped), tokensNamed(t, 'Zombie').length);
}

section('Welcome the Dead');
{
  const t = base(); const spell = card(t, 'Welcome the Dead');
  mk(t, 0, 'hand', SC('Junk', 'Creature — Bear', '', { p: '1', t: '1' }));
  const milled = [deck(t, 0, 'D1'), deck(t, 0, 'D2'), deck(t, 0, 'D3'), deck(t, 0, 'D4')];
  moveCard(t.game, milled[3].instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const l = life(t, 0), h = handN(t);
  cast(t, spell, d => undefined);
  const z = field(t).filter(c => c.token);
  check('one card milled and one discarded: two Zombie Druids', z.length === 2, z.length);
  check('they are tapped 2/2s', z.every(c => c.tapped && effectivePower(c, def(t, c), t.game) === 2));
  check('drew two, discarded one, lost 2 life', life(t, 0) === l - 2 && handN(t) === h - 1 + 2 - 1, `${l}->${life(t, 0)} ${h}->${handN(t)}`);
}

section('Emblems: Narset and Chandra');
{
  const t = base(); run(t, compiled('You get an emblem with "Whenever you cast a noncreature spell, this emblem deals 2 damage to any target."', 'Narset of the Ancient Way').effects);
  const bolt = mk(t, 0, 'hand', SC('Nothing Much', 'Instant', 'You gain 1 life.', { cost: '{1}', mv: 1 }));
  const l = life(t, 1);
  cast(t, bolt, want(pid(t, 1)));
  check('a noncreature spell: 2 damage', life(t, 1) === l - 2, `${l} -> ${life(t, 1)}`);
  const c = mk(t, 0, 'hand', SC('Pup', 'Creature — Dog', '', { p: '1', t: '1', cost: '{1}', mv: 1 }));
  cast(t, c, want(pid(t, 1)));
  check('a creature spell: none', life(t, 1) === l - 2);
}
{
  const t = base(); run(t, compiled('You get an emblem with "Whenever you cast a spell, draw a card."', 'Chandra, Chill of Compliance').effects);
  const c = mk(t, 0, 'hand', SC('Pup', 'Creature — Dog', '', { p: '1', t: '1', cost: '{1}', mv: 1 })); const h = handN(t);
  cast(t, c);
  check('Chandra: casting draws a card', handN(t) === h, `${h} -> ${handN(t)}`);
}
{
  const txt = 'Surveil 1. If you put a noncreature, nonland card into your graveyard this way, put that card into your hand.';
  const r = compiled(txt, 'Chandra, Chill of Compliance');
  for (const [type, grabbed] of [['Instant', true], ['Creature — Bear', false], ['Land', false]]) {
    const t = base(); const c = mk(t, 0, 'library', SC('Top', type)); const old = mk(t, 0, 'graveyard', SC('Old', 'Instant'));
    run(t, r.effects, { [r.requirements[0].bind]: { top: [], bottom: [c.instanceId], graveyard: [c.instanceId] } });
    check(`surveil: a ${type} put into the graveyard ${grabbed ? 'goes to hand' : 'stays'}`, zone(t, c) === (grabbed ? 'hand' : 'graveyard') && zone(t, old) === 'graveyard', zone(t, c));
  }
}

section('Afterlife Insurance');
{
  const t = base(); const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), o = bear(t, 1, 'O');
  const h = handN(t); cast(t, card(t, 'Afterlife Insurance'));
  check('draws a card', handN(t) === h + 1);
  const kill = c => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); flow(t); };
  const late = bear(t, 0, 'Late');
  kill(a); check('a creature that had it leaves a Spirit', tokensNamed(t, 'Spirit').length === 1, tokensNamed(t, 'Spirit').length);
  kill(o); kill(late); check("an opponent's creature and a later one do not", tokensNamed(t, 'Spirit').length === 1);
  kill(b); check('the second one does', tokensNamed(t, 'Spirit').length === 2);
}

section('Yusri');
{
  const r = compiled(oracle("Yusri, Fortune's Flame", /Whenever/).replace(/^Whenever Yusri attacks, /, ''), "Yusri, Fortune's Flame");
  let five = 0, other = 0;
  for (let k = 0; k < 200 && !(five && other); k++) {
    const t = base(0); const y = card(t, "Yusri, Fortune's Flame", 'battlefield'); const h = handN(t), l = life(t, 0);
    run(t, r.effects, { sourceId: y.instanceId, [r.requirements[0].bind]: 5 });
    const wins = handN(t) - h, lost = (l - life(t, 0)) / 2;
    const free = (t.P(0).temporaryPermissions || []).some(x => x.kind === 'free-cast-hand');
    if (wins === 5) { five++; if (five === 1) check('five wins: draw 5, no damage, cast free this turn', lost === 0 && free); }
    else { other++; if (other === 1) check('fewer wins: draws and damage add up to five flips, no free casting', wins + lost === 5 && !free, `${wins} ${lost}`); }
  }
  check('both outcomes seen', five && other, `${five} ${other}`);
}

section('The Sixth Doctor');
{
  const t = base(); card(t, 'The Sixth Doctor', 'battlefield');
  const relic = mk(t, 0, 'hand', SC('Old Relic', 'Legendary Artifact', '', { cost: '{1}', mv: 1 }));
  cast(t, relic);
  const got = field(t).filter(c => def(t, c).name === 'Old Relic');
  check('a legendary spell is copied; the copy is a token that is not legendary, so both stay', got.length === 2 && got.some(c => c.token && !/Legendary/.test(def(t, c).typeLine)), JSON.stringify(got.map(c => [c.token, def(t, c).typeLine])));
  const relic2 = mk(t, 0, 'hand', SC('Second Relic', 'Artifact', '', { cost: '{1}', mv: 1 }));
  cast(t, relic2);
  check('not a second time this turn', field(t).filter(c => def(t, c).name === 'Second Relic').length === 1);
}

section('Vronos');
{
  const t = base(); const v = card(t, 'Vronos, Masked Inquisitor', 'battlefield'); v.counters = { loyalty: 12 };
  const w = mk(t, 0, 'battlefield', SC('Walker', 'Legendary Planeswalker — Walker')); w.counters = { loyalty: 3 };
  const r1 = compiled('Up to two other target planeswalkers you control phase out at the beginning of the next end step.', 'Vronos, Masked Inquisitor');
  run(t, r1.effects, { sourceId: v.instanceId, multi0: [w.instanceId] });
  check('not phased out yet', !now(t, w).phasedOut);
  toEndStep(t);
  check('phases out at the next end step', (t.P(0).deck.phasedOut || []).some(c => c.instanceId === w.instanceId) && !now(t, v).phasedOut);
  const relic = mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  const r7 = compiled('Target artifact you control becomes a 9/9 Construct artifact creature and gains vigilance, indestructible, and "This creature can\'t be blocked."', 'Vronos, Masked Inquisitor');
  run(t, r7.effects, { [r7.requirements[0].bind]: relic.instanceId });
  const c = now(t, relic);
  check('a 9/9 with vigilance and indestructible', effectivePower(c, def(t, c), t.game) === 9 && cardHasKeyword(c, def(t, c), 'vigilance', t.game) && cardHasKeyword(c, def(t, c), 'indestructible', t.game));
  check('and it cannot be blocked', (c.temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked' && !e.expires));
}

section('Etrata');
{
  const t = base(); const e = card(t, 'Etrata, the Silencer', 'battlefield'); const foe = bear(t, 1, 'Foe');
  for (let k = 0; k < 2; k++) { const old = mk(t, 1, 'exile', SC(`Hit ${k}`, 'Creature — Bear')); old.counters = { hit: 1 }; old.ownerId = pid(t, 1); }
  ev(t, { type: 'combat-damage-player', sourceId: e.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 }); flow(t, want(foe.instanceId));
  check('the creature is exiled with a hit counter', zone(t, foe) === 'exile' && counters(t, foe, 'hit') === 1);
  check('the third hit counter loses the game', t.P(1).eliminated === true || t.game.winnerId === pid(t, 0), JSON.stringify([t.P(1).eliminated, t.game.winnerId]));
  check('Etrata is shuffled into the library', zone(t, e) === 'library');
}
{
  const t = base(); const e = card(t, 'Etrata, the Silencer', 'battlefield'); const foe = bear(t, 1, 'Foe');
  ev(t, { type: 'combat-damage-player', sourceId: e.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 }); flow(t, want(foe.instanceId));
  check('the first hit counter: still in the game', !t.P(1).eliminated && zone(t, foe) === 'exile' && zone(t, e) === 'library');
}
{
  const t = base(); const e = card(t, 'Etrata, the Silencer', 'battlefield'); const mine = bear(t, 0, 'Mine');
  ev(t, { type: 'combat-damage-player', sourceId: e.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 }); flow(t, want(mine.instanceId));
  check('no creature of that player: nothing happens and Etrata stays', zone(t, mine) === 'battlefield' && zone(t, e) === 'battlefield');
}

section('Voracious Bibliophile');
{
  const t = base(); card(t, 'Voracious Bibliophile', 'battlefield'); const a = bear(t, 0, 'A'), b = bear(t, 0, 'B');
  const two = mk(t, 0, 'hand', SC('Twin Help', 'Instant', 'Target creature gets +1/+1 until end of turn. Another target creature gets +1/+1 until end of turn.', { cost: '{1}', mv: 1 }));
  const h = handN(t); let pickN = 0; cast(t, two, d => d.options?.some(o => o.id === a.instanceId) ? [a.instanceId, b.instanceId][pickN++ % 2] : undefined);
  check('two targets: draw two', handN(t) === h - 1 + 2, `${h} -> ${handN(t)}`);
  const none = mk(t, 0, 'hand', SC('Calm', 'Instant', 'You gain 1 life.', { cost: '{1}', mv: 1 })); const h2 = handN(t); cast(t, none);
  check('no targets: no draw', handN(t) === h2 - 1);
}

section('Divert Disaster');
{
  const r = compiled('Counter target spell unless its controller pays {2}. If they do, you create a Lander token.', 'Divert Disaster');
  for (const paid of [true, false]) {
    const t = base(); const b = { [r.requirements[0].bind]: 'nothing', unlessPaid: paid };
    if (paid) { run(t, r.effects, b); check('paid: a Lander token', tokensNamed(t, 'Lander').length === 1); }
    else { run(t, r.effects.filter(e => e.kind !== 'counter-spell'), b); check('not paid: no Lander', !tokensNamed(t, 'Lander').length); }
  }
}
section('Etrata: the printed static line is enforced');
{
  const t = base(0); const e = card(t, 'Etrata, the Silencer', 'battlefield'), wall = bear(t, 1, 'Wall');
  check("Etrata can't be blocked", validateBlock({ blocker: wall, definition: def(t, wall), attackerDefinition: def(t, e), attacker: e, game: t.game }).legal === false);
}
const answers = map => d => { for (const [re, v] of map) if (re.test(`${d.title} ${d.prompt}`)) return typeof v === 'function' ? v(d) : v; return undefined; };
const opp = (t, c) => mk(t, 1, 'battlefield', c);
const die = (t, c) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); flow(t); };

section('Creeping Renaissance');
{
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear')), b = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')), c = mk(t, 0, 'graveyard', SC('Golem', 'Artifact Creature — Golem')), i = mk(t, 0, 'graveyard', SC('Zap', 'Instant'));
  const log = cast(t, card(t, 'Creeping Renaissance'), answers([[/permanent type/, 'Artifact']]));
  check('the type is chosen as it resolves', log.some(d => d.options?.some(o => o.id === 'Planeswalker') && !d.options.some(o => o.id === 'Instant')));
  check('all artifact cards return (artifact creatures too), nothing else', zone(t, b) === 'hand' && zone(t, c) === 'hand' && zone(t, a) === 'graveyard' && zone(t, i) === 'graveyard');
}

section('Protection Racket');
for (const pays of ['yes', 'no']) {
  const t = base(); card(t, 'Protection Racket', 'battlefield');
  const top = mk(t, 0, 'library', SC('Costly', 'Creature — Bear', '', { cost: '{3}', mv: 3 }));
  const l = life(t, 1), mine = life(t, 0);
  ev(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, answers([[/reveals Costly/, pays]]));
  check(pays === 'yes' ? 'the opponent pays 3 life: exiled' : 'they decline: to my hand', zone(t, top) === (pays === 'yes' ? 'exile' : 'hand') && life(t, 1) === l - (pays === 'yes' ? 3 : 0) && life(t, 0) === mine, `${zone(t, top)} ${life(t, 1)}`);
}

section('Feast of the Victorious Dead');
{
  const t = base(); card(t, 'Feast of the Victorious Dead', 'battlefield'); const keep = bear(t, 0, 'Keeper');
  const l = life(t, 0);
  toEndStep(t);
  check('nothing died: nothing', life(t, 0) === l && !counters(t, keep, '+1/+1'));
  for (const v of [bear(t, 1, 'X1'), bear(t, 0, 'X2')]) cast(t, mk(t, 0, 'hand', SC(`End ${uid}`, 'Instant', 'Destroy target creature.', { cost: '{1}', mv: 1 })), want(v.instanceId));
  toEndStep(t, answers([[/counter \d of 2/, keep.instanceId]]));
  check('two died: 2 life and two counters', life(t, 0) === l + 2 && counters(t, keep, '+1/+1') === 2, `${life(t, 0) - l} ${counters(t, keep, '+1/+1')}`);
}

section('Long River Lurker');
for (const yes of ['yes', 'no']) {
  const t = base(); const b = bear(t, 0, 'Runner'); b.counters = { '+1/+1': 2 };
  const lurk = card(t, 'Long River Lurker');
  cast(t, lurk, want(b.instanceId));
  check('the target cannot be blocked', (now(t, b).temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked'));
  ev(t, { type: 'combat-damage-player', sourceId: b.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 4 }); flow(t, answers([[/return it/, yes]]));
  check(yes === 'yes' ? 'flickered: a new object without counters' : 'declined: it stays as it was', zone(t, b) === 'battlefield' && counters(t, b, '+1/+1') === (yes === 'yes' ? 0 : 2), `${zone(t, b)} ${counters(t, b, '+1/+1')}`);
}

section('Mob Verdict');
{
  const t = base(); const foe = bear(t, 1, 'Foe', 3, 5), me = bear(t, 0, 'Me');
  const l = life(t, 1), h = handN(t);
  cast(t, card(t, 'Mob Verdict'));
  check('each votes for the other: 2 damage to the opponent and their creature, I draw 1', life(t, 1) === l - 2 && Number(now(t, foe).damageMarked || 0) === 2 && !now(t, me).damageMarked && handN(t) === h + 1, `${life(t, 1) - l} ${now(t, foe).damageMarked} ${handN(t) - h}`);
}

section('Split Decision');
for (const [theirs, mineV, result] of [['denial', 'denial', 'countered'], ['duplication', 'denial', 'copied'], ['duplication', 'duplication', 'copied']]) {
  const t = base(); for (let i = 0; i < 6; i++) land(t, 1);
  const pup = mk(t, 0, 'hand', SC('Small Gift', 'Sorcery', 'You gain 3 life.', { cost: '{1}', mv: 1 })), l = life(t, 0), l1 = life(t, 1), split = card(t, 'Split Decision', 'hand', 1);
  t.ctl.dispatch({ type: 'play', instanceId: pup.instanceId }, t.as(0));
  const r = t.ctl.dispatch({ type: 'play', instanceId: split.instanceId }, t.as(1));
  if (r.ok === false) { check('Split Decision can be cast in response', false, r.error); continue; }
  // the caster of Split Decision (player 2) votes first, then player 1
  flow(t, d => (d.options?.some(o => o.id === 'denial') ? (d.playerId === pid(t, 1) ? theirs : mineV) : undefined));
  // the copy is controlled by the caster of Split Decision, so it gains that player 3 life
  check(`votes ${theirs} / ${mineV}: ${result}`, result === 'copied' ? life(t, 0) === l + 3 && life(t, 1) === l1 + 3 : life(t, 0) === l && life(t, 1) === l1 && zone(t, pup) === 'graveyard', `${life(t, 0) - l} ${life(t, 1) - l1}`);
}

section('Cacophony Unleashed');
{
  const t = base(); const c = card(t, 'Cacophony Unleashed');
  cast(t, c);
  const k = now(t, c);
  check('it becomes a legendary 6/6 creature with menace and deathtouch', effectivePower(k, def(t, k), t.game) === 6 && /Legendary/.test(def(t, k).typeLine) && cardHasKeyword(k, def(t, k), 'menace', t.game) && cardHasKeyword(k, def(t, k), 'deathtouch', t.game), def(t, k).typeLine);
}

section('Tanuki Transplanter');
{
  const t = base(0); const y = card(t, 'Tanuki Transplanter', 'battlefield');
  ev(t, { type: 'attacks', sourceId: y.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }); flow(t);
  check('green mana equal to its power', Number(t.P(0).mana?.floating?.G || 0) === effectivePower(now(t, y), def(t, y), t.game), JSON.stringify(t.P(0).mana));
}

section('Jace, Mirror Mage');
{
  const t = base(); const j = card(t, 'Jace, Mirror Mage', 'battlefield'); j.counters = { loyalty: 5 };
  const top = mk(t, 0, 'library', SC('Costly', 'Creature — Bear', '', { cost: '{3}', mv: 3 }));
  const err = activate(t, j, 1);
  check('+0: draw it and lose that much loyalty', !err && zone(t, top) === 'hand' && counters(t, j, 'loyalty') === 2, `${err} ${counters(t, j, 'loyalty')}`);
}
for (const kicked of [true, false]) {
  const t = base(); const j = card(t, 'Jace, Mirror Mage');
  const r = t.ctl.dispatch({ type: 'play', instanceId: j.instanceId, ...(kicked ? { kicked: true } : {}) }, t.as(0));
  flow(t, d => (d.options?.some(o => /kick/i.test(o.label || '')) ? d.options.find(o => (kicked ? /^(?!.*(?:don|not|no\b))/i : /don|not|no\b/i).test(o.label)).id : undefined));
  const all = field(t).filter(c => def(t, c).name === 'Jace, Mirror Mage');
  if (kicked) check('kicked: a non-legendary copy with loyalty 1, both stay', all.length === 2 && all.some(c => c.token && c.counters?.loyalty === 1 && !/Legendary/.test(def(t, c).typeLine)), JSON.stringify([r, all.map(c => [c.token, c.counters, def(t, c).typeLine])]));
  else check('not kicked: no copy', all.length === 1, all.length);
}
section('Cone of Cold cast, and an equipped attacker for Tanuki');
{
  const seen = new Set();
  for (let k = 0; k < 60 && seen.size < 2; k++) {
    const t = base(); const foe = bear(t, 1, 'Foe'); cast(t, card(t, 'Cone of Cold'));
    const skip = (now(t, foe).temporaryEffects || []).some(e => e.kind === 'skip-next-untap'), later = !!t.game.enterTappedB213A?.length;
    check(`roll ${k}: their creature is tapped; "enter tapped" only with the untap lock`, now(t, foe).tapped && (!later || skip));
    seen.add(skip ? 'lock' : 'tap');
    if (k > 8 && seen.size === 2) break;
  }
  check('both a plain row and a lock row were rolled', seen.size === 2);
}
{
  const t = base(0); const y = card(t, 'Tanuki Transplanter', 'battlefield'), host = bear(t, 0, 'Host', 5, 5);
  y.attachedTo = host.instanceId;
  ev(t, { type: 'attacks', sourceId: host.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }); flow(t);
  check("the equipped creature attacks: mana equal to that creature's power", Number(t.P(0).mana?.floating?.G || 0) === 5, JSON.stringify(t.P(0).mana?.floating));
}
done();
