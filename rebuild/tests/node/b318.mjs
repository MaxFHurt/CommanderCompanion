// Card rules batch 71 (agent B): each card played through the engine (effects-b181B.js).   node tests/node/b318.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(318);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock } from '../../src/engine/rules.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{1}{G}', mv: 2, pt: ['2', '2'], colors: ['G'] });
const BIG = card('Test Giant', 'Creature — Giant', '', { cost: '{5}{R}', mv: 6, pt: ['6', '6'], colors: ['R'] });
const ROCK = card('Test Rock', 'Artifact', '', { mv: 2 });
const CHARM = card('Test Charm', 'Enchantment', '', { mv: 2, colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', 'You gain 1 life.', { cost: '{R}', mv: 1, colors: ['R'] });
const LAND = card('Test Waste', 'Land', '');
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b318-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  const z = zone === 'library' ? p.deck.remainingLibrary : p.deck[zone];
  if (zone === 'library') z.unshift(c); else z.push(c);
  return c;
}
function setup(n = 3) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; }); p.deck.graveyard.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); }
  return t;
}
/** Answers every question; `a` maps a part of the key to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const enter = (t, i, s, a) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; };
const cast = (t, i, s, a) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, a); return c; };
const activate = (t, i, c, re, a) => { mana(t, i); const row = abilityRows(t.game, t.P(i), c).find(x => re.test(x.ability.text || x.ability.label || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i)); if (!r.ok) throw new Error(`activate: ${r.error}`); return settle(t, a); };
const zoneOf = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];
const D = (t, c) => defOf(t.game, c), pt = (t, c) => `${effectivePower(c, D(t, c), t.game)}/${effectiveToughness(c, D(t, c), t.game)}`;
const tokens = (t, i) => t.P(i).deck.battlefield.filter(c => c.token);
const life = (t, i) => t.P(i).life, hand = (t, i) => t.P(i).deck.hand.length, pid = (t, i) => t.P(i).playerId;
const run = (label, fn) => { try { fn(); } catch (e) { check(`${label}: ran`, false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
// (keyword lines are dropped here: the rules audit reads them)
const auto = (s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !u.startsWith('Static: ')); check(`${s.name}: automatic`, !gaps.length, JSON.stringify(gaps)); };
const attack = (t, list, d = 1) => { t.do(0, { type: 'next-phase' }); settle(t); const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, d) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`); };
const field = (t, i) => t.P(i).deck.battlefield;
const on = (t, i, c) => field(t, i).find(x => x.instanceId === c.instanceId);
// only the dice / coin rolls are stubbed (ids also use Math.random)
const withRandom = (values, file, fn) => { const real = Math.random; let n = 0; Math.random = () => (String(new Error().stack.split('\n')[2]).includes(file) && n < values.length ? values[n++] : real()); try { return fn(); } finally { Math.random = real; } };
const top = (t, i, list) => { const cards = list.slice().reverse().map(s => put(t, i, s, 'library')); return cards.reverse(); };

const BOBBLE = card('Luck Bobblehead', 'Artifact — Bobblehead', '{T}: Add one mana of any color.\n{1}, {T}: Roll X six-sided dice, where X is the number of Bobbleheads you control. Create a tapped Treasure token for each even result. If you rolled 6 exactly seven times, you win the game.', { cost: '{3}', mv: 3 });
const ZOD = card('Zodiark, Umbral God', 'Legendary Creature — God', 'Indestructible\nWhen Zodiark enters, each player sacrifices half the non-God creatures they control of their choice, rounded down.\nWhenever a player sacrifices another creature, put a +1/+1 counter on Zodiark.', { cost: '{B}{B}{B}{B}{B}', mv: 5, pt: ['5', '5'], colors: ['B'] });
const STICK = card('Old Stickfingers', 'Legendary Creature — Horror', "When you cast this spell, reveal cards from the top of your library until you reveal X creature cards. Put all creature cards revealed this way into your graveyard, then put the rest on the bottom of your library in a random order.\nOld Stickfingers's power and toughness are each equal to the number of creature cards in your graveyard.", { cost: '{X}{B}{G}', mv: 2, pt: ['*', '*'], colors: ['B', 'G'] });
const MARCH = card('Mirror March', 'Enchantment', "Whenever a nontoken creature you control enters, flip a coin until you lose a flip. For each flip you won, create a token that's a copy of that creature. Those tokens gain haste. Exile them at the beginning of the next end step.", { cost: '{5}{R}', mv: 6 });
const SKAAB = card('Cleaver Skaab', 'Creature — Zombie Horror', '{3}, {T}, Sacrifice another Zombie: Create two tokens that are copies of the sacrificed creature.', { cost: '{3}{U}', mv: 4, pt: ['2', '4'] });
const GHOUL = card('Test Ghoul', 'Creature — Zombie', 'Menace', { mv: 2, pt: ['3', '1'], keywords: ['Menace'] });
const DUST = card('Everything Comes to Dust', 'Sorcery', "Convoke\nExile all creatures except those that share a creature type with a creature that convoked this spell, all artifacts, and all enchantments.", { cost: '{7}{W}{W}{W}', mv: 10, keywords: ['Convoke'], colors: ['W'] });
const JUNKER = card('Demonic Junker', 'Artifact — Vehicle', "Affinity for artifacts\nWhen this Vehicle enters, for each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.\nCrew 2", { cost: '{6}{B}', mv: 7, pt: ['4', '4'], keywords: ['Affinity', 'Crew'] });
const NANO = card('Nanogene Conversion', 'Sorcery', "Choose target creature you control. Each other creature becomes a copy of that creature until end of turn, except it isn't legendary.", { cost: '{3}{U}', mv: 4, colors: ['U'] });
const NAGA = card('Naga Fleshcrafter', 'Creature — Snake Shapeshifter', "You may have this creature enter as a copy of any creature on the battlefield.\nRenew — {2}{U}, Exile this card from your graveyard: Put a +1/+1 counter on target nonlegendary creature you control. Each other creature you control becomes a copy of that creature until end of turn. Activate only as a sorcery.", { cost: '{3}{U}', mv: 4, pt: ['0', '0'] });
const BRAIN = card('Elder Brain', 'Creature — Horror', "Menace\nWhenever this creature attacks a player, exile all cards from that player's hand, then they draw that many cards. You may play lands and cast spells from among the exiled cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.", { cost: '{5}{B}{B}', mv: 7, pt: ['6', '6'], keywords: ['Menace'] });
const GIL = card('Gilgamesh, Master-at-Arms', 'Legendary Creature — Human Samurai', 'Whenever Gilgamesh enters or attacks, look at the top six cards of your library. You may put any number of Equipment cards from among them onto the battlefield. Put the rest on the bottom of your library in a random order. When you put one or more Equipment onto the battlefield this way, you may attach one of them to a Samurai you control.', { cost: '{4}{R}{R}', mv: 6, pt: ['6', '6'] });
const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}', { mv: 2 });
const SUB = card('Subtlety', 'Creature — Elemental Incarnation', 'Flash\nFlying\nWhen this creature enters, choose up to one target creature spell or planeswalker spell. Its owner puts it on their choice of the top or bottom of their library.\nEvoke—Exile a blue card from your hand.', { cost: '{2}{U}{U}', mv: 4, pt: ['3', '3'], keywords: ['Flash', 'Flying', 'Evoke'], colors: ['U'] });
const GIMLI = card("Gimli's Reckless Might", 'Enchantment', "Creatures you control have haste.\nFormidable — Whenever you attack, if creatures you control have total power 8 or greater, target attacking creature you control fights up to one target creature you don't control.", { cost: '{3}{R}', mv: 4 });
const URA = card('Urabrask, Heretic Praetor', 'Legendary Creature — Phyrexian Praetor', "Haste\nAt the beginning of your upkeep, exile the top card of your library. You may play it this turn.\nAt the beginning of each opponent's upkeep, the next time they would draw a card this turn, instead they exile the top card of their library. They may play it this turn.", { cost: '{3}{R}{R}', mv: 5, pt: ['4', '4'], keywords: ['Haste'] });
const LOYAL = card('Legion Loyalist', 'Creature — Goblin Soldier', "Haste\nBattalion — Whenever this creature and at least two other creatures attack, creatures you control gain first strike and trample until end of turn and can't be blocked by creature tokens this turn.", { cost: '{R}', mv: 1, pt: ['1', '1'], keywords: ['Haste', 'Battalion'] });
const LITHO = card("Nahiri's Lithoforming", 'Sorcery', 'Sacrifice X lands. For each land sacrificed this way, draw a card. You may play X additional lands this turn. Lands you control enter tapped this turn.', { cost: '{X}{R}{R}', mv: 2, colors: ['R'] });
const CHANDRA = card("Chandra, Hope's Beacon", 'Legendary Planeswalker — Chandra', 'Whenever you cast an instant or sorcery spell, copy it. You may choose new targets for the copy. This ability triggers only once each turn.\n+2: Add two mana in any combination of colors.\n+1: Exile the top five cards of your library. Until the end of your next turn, you may cast an instant or sorcery spell from among those exiled cards.\n−X: Chandra deals X damage to each of up to two targets.', { cost: '{4}{R}{R}', mv: 6, loyalty: '5' });
const ZUR = card('Zur, Eternal Schemer', 'Legendary Creature — Human Wizard', 'Flying\nEnchantment creatures you control have deathtouch, lifelink, and hexproof.\n{1}{W}: Target non-Aura enchantment you control becomes a creature in addition to its other types and has base power and base toughness each equal to its mana value.', { cost: '{W}{U}{B}', mv: 3, pt: ['1', '4'], keywords: ['Flying'] });
const SCALE = card('Guardian Scalelord', 'Creature — Dragon', "Backup 1\nFlying\nWhenever this creature attacks, return target nonland permanent card with mana value X or less from your graveyard to the battlefield, where X is this creature's power.", { cost: '{4}{W}', mv: 5, pt: ['3', '4'], keywords: ['Flying', 'Backup'] });
const SIPHON = card('Siphon Insight', 'Instant', "Look at the top two cards of target opponent's library. Exile one of them face down and put the other on the bottom of that library. You may play the exiled card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell.\nFlashback {1}{U}{B}", { cost: '{U}{B}', mv: 2, keywords: ['Flashback'], colors: ['U', 'B'] });
const RAMMAS = card('Rammas Echor, Ancient Shield', 'Legendary Artifact', 'Whenever you cast your second spell each turn, draw a card, then create a 0/3 white Wall creature token with defender.\nAt the beginning of combat on your turn, creatures you control with defender gain exalted until end of turn.', { cost: '{3}{W}', mv: 4 });
const DESERT = card('Desert', 'Land — Desert', '{T}: Add {C}.\n{T}: This land deals 1 damage to target attacking creature. Activate only during the end of combat step.');
const AMULET = card('Unstable Amulet', 'Artifact', 'When this artifact enters, you get {E}{E} (two energy counters).\nWhenever you cast a spell from anywhere other than your hand, this artifact deals 1 damage to each opponent.\n{T}, Pay {E}{E}: Exile the top card of your library. You may play it until you exile another card with this artifact.', { cost: '{1}{R}', mv: 2 });

section('the cards are automatic');
for (const s of [BOBBLE, ZOD, STICK, MARCH, SKAAB, JUNKER, NANO, NAGA, BRAIN, GIL, SUB, GIMLI, URA, LOYAL, LITHO, CHANDRA, ZUR, SCALE, RAMMAS, DESERT, AMULET]) auto(s);
check('a near miss stays by hand: "creature spell" only', !compileEffectText('Choose up to one target artifact spell. Its owner puts it on their choice of the top or bottom of their library.').supported);

section('Luck Bobblehead');
run('dice', () => {
  const t = setup(), a = put(t, 0, BOBBLE); put(t, 0, BOBBLE); put(t, 0, BOBBLE);
  withRandom([0.2, 0.0, 0.5], 'effects-b181B.js', () => activate(t, 0, a, /Roll/, {}));   // 2, 1, 4
  check('a tapped Treasure for each even result', tokens(t, 0).length === 2 && tokens(t, 0).every(c => c.tapped), `${tokens(t, 0).length}`);
  check('no win', t.game.status !== 'complete' && !t.P(1).counters.lostGame);
});
run('seven sixes', () => {
  const t = setup(), a = put(t, 0, BOBBLE); for (let i = 0; i < 6; i++) put(t, 0, BOBBLE);
  withRandom(Array(7).fill(0.99), 'effects-b181B.js', () => activate(t, 0, a, /Roll/, {}));
  check('seven 6s wins the game', t.game.status === 'complete' || !!t.P(1).counters.lostGame || t.P(1).eliminated, t.game.status);
});

section('Zodiark');
run('half', () => {
  const t = setup(2); for (let i = 0; i < 3; i++) put(t, 0, BEAR); put(t, 1, BEAR); put(t, 1, BEAR); put(t, 1, BIG);
  const z = enter(t, 0, ZOD, {});
  check('each player sacrifices half, rounded down', field(t, 0).filter(c => D(t, c).name === 'Test Bear').length === 2 && field(t, 1).length === 2, `${field(t, 0).length} ${field(t, 1).length}`);
  check('Zodiark (a God) is not sacrificed and gets a counter for each sacrifice', on(t, 0, z)?.counters['+1/+1'] === 2, JSON.stringify(on(t, 0, z)?.counters));
});

section('Old Stickfingers');
run('reveal until X', () => {
  const t = setup(2); const [l, c1, i1, c2, c3] = top(t, 0, [LAND, BEAR, BOLT, BIG, BEAR]);
  cast(t, 0, STICK, { x: 2 });
  check('two creature cards go to the graveyard', zoneOf(t, c1) === 'graveyard' && zoneOf(t, c2) === 'graveyard');
  const lib = t.P(0).deck.remainingLibrary;
  check('the rest goes to the bottom; the card below stays on top', lib[0].instanceId === c3.instanceId && lib.slice(-2).map(x => x.instanceId).sort().join() === [l.instanceId, i1.instanceId].sort().join());
});

section('Mirror March');
run('two wins', () => {
  const t = setup(2); put(t, 0, MARCH);
  withRandom([0.1, 0.1, 0.9], 'effects-catalog.js', () => enter(t, 0, BIG, {}));
  const copies = tokens(t, 0);
  check('two copies with haste', copies.length === 2 && copies.every(c => D(t, c).name === 'Test Giant' && cardHasKeyword(c, D(t, c), 'Haste', t.game)), `${copies.length}`);
  t.end(0); settle(t);
  check('they are exiled at the next end step', !tokens(t, 0).length, `${tokens(t, 0).length}`);
});
run('lost flip', () => {
  const t = setup(2); put(t, 0, MARCH); withRandom([0.9], 'effects-catalog.js', () => enter(t, 0, BIG, {}));
  check('no win, no copy', !tokens(t, 0).length);
});

section('Cleaver Skaab');
run('copies', () => {
  const t = setup(2), s = put(t, 0, SKAAB), g = put(t, 0, GHOUL);
  activate(t, 0, s, /copies/, {});
  check('the Zombie is sacrificed and two copies of it appear', zoneOf(t, g) === 'graveyard' && tokens(t, 0).length === 2 && tokens(t, 0).every(c => D(t, c).name === 'Test Ghoul' && pt(t, c) === '3/1'), `${tokens(t, 0).map(c => D(t, c).name)}`);
});

section('Everything Comes to Dust');
run('dust', () => {
  const t = setup(2), bear = put(t, 0, BEAR), big = put(t, 1, BIG), bear2 = put(t, 1, BEAR), rock = put(t, 1, ROCK), charm = put(t, 0, CHARM), land = put(t, 1, LAND);
  const r = compileEffectText(DUST.oracle_text.split('\n')[1]);
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, convokedB181B: [bear.instanceId] });
  check('a creature sharing a type with a convoker stays', on(t, 0, bear) && on(t, 1, bear2));
  check('other creatures, artifacts and enchantments are exiled; lands stay', zoneOf(t, big) === 'exile' && zoneOf(t, rock) === 'exile' && zoneOf(t, charm) === 'exile' && on(t, 1, land));
});
run('cast with convoke', () => {
  const t = setup(2), ws = card('Test Soldier', 'Creature — Soldier', '', { mv: 1, pt: ['1', '1'], colors: ['W'] });
  const mine = Array.from({ length: 10 }, () => put(t, 0, ws)), bear = put(t, 1, BEAR), other = put(t, 1, ws);
  const d = put(t, 0, DUST, 'hand'); const res = t.ctl.dispatch({ type: 'play', instanceId: d.instanceId }, t.as(0));
  if (!res.ok) throw new Error(res.error);
  settle(t, {});
  check('creatures sharing a type with the convokers stay, others go', zoneOf(t, bear) === 'exile' && on(t, 1, other) && mine.every(c => on(t, 0, c)), `${zoneOf(t, bear)} ${zoneOf(t, other)}`);
});

section('Demonic Junker');
run('both', () => {
  const t = setup(3), a = put(t, 0, BEAR), b = put(t, 1, BIG), c = put(t, 2, BEAR);
  const j = enter(t, 0, JUNKER, { [`:${'per-opponent'}`]: d => d.options[0].id, 'target': a.instanceId });
  check('one creature of each player is destroyed', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && zoneOf(t, c) === 'graveyard');
  check('yours was destroyed: two counters', on(t, 0, j)?.counters['+1/+1'] === 2, JSON.stringify(on(t, 0, j)?.counters));
});
run('not mine', () => {
  const t = setup(2), a = put(t, 0, BEAR), b = put(t, 1, BIG);
  const j = enter(t, 0, JUNKER, { 'per-opponent': d => d.options[0].id, ':target': null });
  check('declining your own creature: only theirs dies, no counters', on(t, 0, a) && zoneOf(t, b) === 'graveyard' && !on(t, 0, j)?.counters['+1/+1'], JSON.stringify(on(t, 0, j)?.counters));
});

section('Nanogene Conversion and Naga Fleshcrafter');
run('nanogene', () => {
  const t = setup(2), a = put(t, 0, BIG), b = put(t, 0, BEAR), c = put(t, 1, card('Test Hero', 'Legendary Creature — Elf', '', { pt: ['1', '1'] }));
  cast(t, 0, NANO, { target: a.instanceId });
  check('every other creature is a copy', D(t, b).name === 'Test Giant' && D(t, c).name === 'Test Giant' && pt(t, c) === '6/6' && !/Legendary/.test(D(t, c).typeLine));
  t.end(0); settle(t);
  check('until end of turn only', D(t, b).name === 'Test Bear' && D(t, c).name === 'Test Hero');
});
run('naga', () => {
  const t = setup(2), a = put(t, 0, BIG), b = put(t, 0, BEAR), c = put(t, 1, BEAR), n = put(t, 0, NAGA, 'graveyard');
  const r = compileEffectText("Put a +1/+1 counter on target nonlegendary creature you control. Each other creature you control becomes a copy of that creature until end of turn.");
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: n.instanceId, [r.requirements[0].bind]: a.instanceId });
  check('a counter, and only your other creatures copy it (without the counter)', on(t, 0, a).counters['+1/+1'] === 1 && D(t, b).name === 'Test Giant' && pt(t, b) === '6/6' && D(t, c).name === 'Test Bear');
});

section('Elder Brain');
run('attack', () => {
  const t = setup(2), e = put(t, 0, BRAIN), h1 = put(t, 1, BOLT, 'hand'), h2 = put(t, 1, LAND, 'hand');
  attack(t, [e]); settle(t);
  check('their hand is exiled and they draw that many', zoneOf(t, h1) === 'exile' && zoneOf(t, h2) === 'exile' && hand(t, 1) === 2, `${zoneOf(t, h1)} ${hand(t, 1)}`);
  const p = t.P(1).deck.exile.find(c => c.instanceId === h1.instanceId).playPermission;
  check('you may play them, with any mana', p?.playerId === pid(t, 0) && p.anyMana && p.until === 'forever', JSON.stringify(p));
});

section('Gilgamesh');
run('equipment', () => {
  const t = setup(2); const [blade, bolt] = top(t, 0, [BLADE, BOLT, LAND, LAND, LAND, LAND]);
  const g = enter(t, 0, GIL, { ':put': [blade.instanceId], ':equip': blade.instanceId });
  check('the Equipment enters attached to the Samurai', on(t, 0, blade)?.attachedTo === g.instanceId && pt(t, on(t, 0, g)) === '8/6', `${on(t, 0, blade)?.attachedTo} ${pt(t, g)}`);
  check('the rest goes to the bottom', zoneOf(t, bolt) === 'remainingLibrary' && t.P(0).deck.remainingLibrary[0].instanceId !== bolt.instanceId);
});

section('Subtlety');
for (const [label, ans, where] of [['top', true, 0], ['bottom', false, -1]]) run(label, () => {
  const t = setup(2), b = put(t, 0, BIG, 'hand');
  t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(b), 1); b.zone = 'stack';
  t.game.stack = [{ id: 'st1', kind: 'spell', card: b, controllerId: pid(t, 0), label: 'Test Giant' }];
  const s = put(t, 1, SUB, 'hand'); t.edit({ kind: 'move', instanceId: s.instanceId, to: 'battlefield' });
  const asked = settle(t, { ':may': true, ':where': ans });
  const lib = t.P(0).deck.remainingLibrary;
  check(`the creature spell goes to the ${label} of its owner's library; its owner chooses`, lib.at(where)?.instanceId === b.instanceId && !(t.game.stack || []).some(x => x.id === 'st1') && asked.find(d => d.key.includes(':where'))?.playerId === pid(t, 0), `${zoneOf(t, b)} ${t.game.log.slice(0, 4).map(e => e.text)}`);
});

section("Gimli's Reckless Might");
run('formidable', () => {
  const t = setup(2); put(t, 0, GIMLI); const a = put(t, 0, BIG), a2 = put(t, 0, BEAR), v = put(t, 1, BEAR);
  attack(t, [a, a2]);
  settle(t, { 'cast:0:target': a.instanceId, 'cast:1:target': v.instanceId });
  check('with 8 power the attacker fights', zoneOf(t, v) === 'graveyard', zoneOf(t, v));
});
run('no second creature', () => {
  const t = setup(2); put(t, 0, GIMLI); const a = put(t, 0, BIG), a2 = put(t, 0, BEAR), v = put(t, 1, BEAR);
  attack(t, [a, a2]); settle(t, { 'cast:0:target': a.instanceId, 'cast:1:target': null });
  check('declining the other creature: no fight, not by hand', on(t, 1, v) && on(t, 0, a) && !t.game.flow.guided);
});
run('not formidable', () => {
  const t = setup(2); put(t, 0, GIMLI); const a = put(t, 0, BEAR), v = put(t, 1, BEAR);
  attack(t, [a]); settle(t, {});
  check('under 8 power nothing fights', on(t, 1, v), zoneOf(t, v));
});

section('Urabrask');
run('draw replaced', () => {
  const t = setup(2); put(t, 0, URA); const [c1] = top(t, 1, [BOLT]);
  const r = compileEffectText('The next time they would draw a card this turn, instead they exile the top card of their library. They may play it this turn.');
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, eventPlayer: pid(t, 1) });
  const h = hand(t, 1);
  applyEffects(t.game, pid(t, 1), compileEffectText('Draw a card.').effects, {});
  const c = t.P(1).deck.exile.find(x => x.instanceId === c1.instanceId);
  check('the draw exiles the top card instead; they may play it', hand(t, 1) === h && c?.playPermission?.playerId === pid(t, 1), `${zoneOf(t, c1)} ${JSON.stringify(c?.playPermission)}`);
  applyEffects(t.game, pid(t, 1), compileEffectText('Draw a card.').effects, {});
  check('only the next draw', hand(t, 1) === h + 1);
});
run('in the draw step', () => {
  const t = setup(2); put(t, 0, URA); const before = t.P(1).deck.exile.length;
  t.end(0); settle(t, {}); t.passAll(); settle(t, {});
  check("the opponent's draw step is replaced", t.P(1).deck.exile.length === before + 1 && hand(t, 1) === 0, `exile ${t.P(1).deck.exile.length} hand ${hand(t, 1)} ${t.game.phase}`);
});

section('Legion Loyalist');
run('battalion', () => {
  const t = setup(2), l = put(t, 0, LOYAL), a = put(t, 0, BEAR), b = put(t, 0, BIG), v = put(t, 1, BEAR);
  attack(t, [l, a, b]);
  const tok = { ...v, instanceId: 'tok', token: true };
  check('first strike and trample', cardHasKeyword(on(t, 0, a), D(t, a), 'First strike', t.game) && cardHasKeyword(on(t, 0, a), D(t, a), 'Trample', t.game));
  const why = x => validateBlock({ blocker: x, definition: D(t, v), attacker: on(t, 0, a), attackerDefinition: D(t, a), game: t.game }).reasons.join(' ');
  check('creature tokens cannot block', /token/.test(why(tok)), why(tok));
  check('other creatures can', !/token/.test(why(on(t, 1, v))));
});

section("Nahiri's Lithoforming");
run('lithoform', () => {
  const t = setup(2), lands = [put(t, 0, LAND), put(t, 0, LAND), put(t, 0, LAND)];
  const h = hand(t, 0);
  cast(t, 0, LITHO, { x: 2 });
  check('two lands sacrificed, two cards drawn', lands.filter(c => zoneOf(t, c) === 'graveyard').length === 2 && hand(t, 0) === h + 2, `${hand(t, 0) - h}`);
  check('two additional land plays', Number(t.P(0).counters.extraLandPlaysThisTurn) === 2);
  const n = put(t, 0, LAND, 'hand'); const r = t.ctl.dispatch({ type: 'play', instanceId: n.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, {});
  check('a land played this turn enters tapped', on(t, 0, n)?.tapped === true, `${on(t, 0, n)?.tapped}`);
});

section("Chandra, Hope's Beacon");
run('+1', () => {
  const t = setup(2), ch = put(t, 0, CHANDRA); const [b1, b2, l] = top(t, 0, [BOLT, BOLT, LAND, BEAR, BEAR]);
  activate(t, 0, ch, /Exile the top five/, {});
  const perm = c => t.P(0).deck.exile.find(x => x.instanceId === c.instanceId)?.playPermission;
  check('instants may be cast; other cards may not', perm(b1)?.castOnly && perm(b2) && zoneOf(t, l) === 'exile' && !perm(l));
  mana(t, 0); const r = t.ctl.dispatch({ type: 'play', instanceId: b1.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, {});
  check('only one of them', !perm(b2), JSON.stringify(perm(b2)));
});

section('Zur');
run('animate', () => {
  const t = setup(2), z = put(t, 0, ZUR), ch = put(t, 0, CHARM);
  activate(t, 0, z, /becomes a creature/, {});
  check('the enchantment is a creature with its mana value as base power and toughness', /Creature/.test(D(t, on(t, 0, ch)).typeLine) && /Enchantment/.test(D(t, on(t, 0, ch)).typeLine) && pt(t, on(t, 0, ch)) === '2/2', `${D(t, on(t, 0, ch)).typeLine} ${pt(t, on(t, 0, ch))}`);
  check('and gets the enchantment creature keywords', cardHasKeyword(on(t, 0, ch), D(t, on(t, 0, ch)), 'Lifelink', t.game));
  t.end(0); settle(t);
  check('it stays a creature', pt(t, on(t, 0, ch)) === '2/2');
});

section('Guardian Scalelord');
run('return', () => {
  const t = setup(2), g = put(t, 0, SCALE), rock = put(t, 0, ROCK, 'graveyard'), big = put(t, 0, BIG, 'graveyard'), land = put(t, 0, LAND, 'graveyard');
  attack(t, [g]);
  let offered; settle(t, { graveyard: d => { offered = d.options.map(o => o.id); return d.options[0].id; } });
  check('a card with mana value up to its power returns', zoneOf(t, rock) === 'battlefield' && zoneOf(t, big) === 'graveyard' && zoneOf(t, land) === 'graveyard', `${zoneOf(t, rock)}`);
});

section('Siphon Insight');
run('siphon', () => {
  const t = setup(2); const [x, y] = top(t, 1, [BIG, BOLT]);
  cast(t, 0, SIPHON, { ':exile': y.instanceId });
  const c = t.P(1).deck.exile.find(q => q.instanceId === y.instanceId);
  check('the chosen card is exiled, playable with any mana', c?.playPermission?.playerId === pid(t, 0) && c.playPermission.anyMana);
  check('the other goes to the bottom', t.P(1).deck.remainingLibrary.at(-1).instanceId === x.instanceId);
});

section('Rammas Echor');
run('exalted', () => {
  const t = setup(2); put(t, 0, RAMMAS); const w = put(t, 0, card('Test Wall', 'Creature — Wall', 'Defender', { pt: ['0', '3'], keywords: ['Defender'] })), w2 = put(t, 0, card('Test Wall', 'Creature — Wall', 'Defender', { pt: ['0', '3'], keywords: ['Defender'] })), a = put(t, 0, BEAR);
  attack(t, [a]); settle(t, {});   // Rammas's own beginning-of-combat trigger grants it
  check('a creature attacking alone gets +1/+1 for each exalted (two Walls)', pt(t, on(t, 0, a)) === '4/4', pt(t, on(t, 0, a)));
});

section('Desert');
run('end of combat only', () => {
  const t = setup(2), d = put(t, 0, DESERT), a = put(t, 0, BEAR);
  const row = () => abilityRows(t.game, t.P(0), d).find(x => /damage/.test(x.ability.text));
  mana(t, 0);
  const early = t.ctl.dispatch({ type: 'activate', instanceId: d.instanceId, abilityId: row().ability.id }, t.as(0));
  check('not in the main phase', !early.ok, early.error);
  t.game.phase = 'end-combat';
  t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: a.instanceId, defenderId: pid(t, 1) }], defenders: [pid(t, 1)], blocks: {}, damage: [], waitingFor: null, resolved: true };
  activate(t, 0, d, /damage/, {});
  check('1 damage to an attacking creature at end of combat', on(t, 0, a)?.damageMarked === 1, `${on(t, 0, a)?.damageMarked}`);
});

section('Unstable Amulet');
run('one card at a time', () => {
  const t = setup(2), u = put(t, 0, AMULET); const [c1, c2] = top(t, 0, [BOLT, BIG]);
  t.P(0).counters.energy = 6;
  activate(t, 0, u, /Exile the top card/, {});
  const perm = c => t.P(0).deck.exile.find(x => x.instanceId === c.instanceId)?.playPermission;
  check('the exiled card may be played', perm(c1)?.playerId === pid(t, 0));
  on(t, 0, u).tapped = false; activate(t, 0, u, /Exile the top card/, {});
  check('until another is exiled with it', !perm(c1) && perm(c2), JSON.stringify([perm(c1), perm(c2)]));
});

done();
