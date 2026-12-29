// Card rules batch 70 (agent C): each card's real oracle wording, played through the game (cast, activate, enter, trigger) with the
// questions answered, and the outcome checked, with a negative case where it matters.   node tests/node/b315.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(315);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { mv: 2, pt: ['2', '2'], colors: ['G'] });
const BIG = card('Test Giant', 'Creature — Giant', '', { mv: 6, pt: ['6', '6'], colors: ['R'] });
const ROCK = card('Test Rock', 'Artifact', '', { mv: 2 });
const CHARM = card('Test Charm', 'Enchantment', '', { mv: 2, colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', '', { mv: 1, colors: ['R'] });
const LAND = card('Test Waste', 'Land', '');
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b315-${++uid}`;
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
// (a spell's own lines are not "static" lines: the rules audit drops those)
const auto = (name, s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !(/Instant|Sorcery/.test(s.type_line) && u.startsWith('Static: '))).filter(u => u !== 'Static: Demons you control have menace, lifelink, and haste.' /* the audit reads this anthem */); check(`${name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

const CARDS = {
  jace: card('The Theorist, Jace Beleren', 'Legendary Planeswalker — Jace', "At the beginning of each opponent's draw step, you draw a card.\n+1: Create a 1/1 blue Illusion creature token.\n−2: For each opponent, return up to one target artifact or creature that player controls to its owner's hand.\n−6: Draw three cards. Then put X +1/+1 counters on each creature you control, where X is the number of cards in your hand.", { loyalty: '4', colors: ['U'] }),
  gearhulk: card('Riptide Gearhulk', 'Artifact Creature — Construct', "Double strike\nWhen this creature enters, for each opponent, put up to one target nonland permanent that player controls into its owner's library third from the top.", { pt: ['2', '5'], keywords: ['Double strike'] }),
  windgrace: card("Windgrace's Judgment", 'Instant', 'For any number of opponents, destroy target nonland permanent that player controls.', { cost: '{3}{B}{G}', mv: 5 }),
  fertilid: card('Fertilid', 'Creature — Elemental', 'This creature enters with two +1/+1 counters on it.\n{1}{G}, Remove a +1/+1 counter from this creature: Target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles.', { pt: ['0', '0'] }),
  mob: card('Mob Rule', 'Sorcery', 'Choose one —\n• Gain control of all creatures with power 4 or greater until end of turn. Untap those creatures. They gain haste until end of turn.\n• Gain control of all creatures with power 3 or less until end of turn. Untap those creatures. They gain haste until end of turn.', { cost: '{4}{R}{R}', mv: 6 }),
  fallout: card('Nuclear Fallout', 'Sorcery', 'Each creature gets twice -X/-X until end of turn. Each player gets X rad counters.', { cost: '{X}{B}{B}' }),
  bontu: card('God-Eternal Bontu', 'Legendary Creature — Zombie God', "Menace\nWhen God-Eternal Bontu enters, sacrifice any number of other permanents, then draw that many cards.\nWhen God-Eternal Bontu dies or is put into exile from the battlefield, you may put her into her owner's library third from the top.", { pt: ['5', '6'], keywords: ['Menace'] }),
  conquest: card("Lich-Knights' Conquest", 'Sorcery', 'Sacrifice any number of artifacts, enchantments, and/or tokens. Return that many creature cards from your graveyard to the battlefield.', { cost: '{3}{B}{B}', mv: 5 }),
  rakdos: card('Rakdos, Patron of Chaos', 'Legendary Creature — Demon', "Flying, trample\nAt the beginning of your end step, target opponent may sacrifice two nonland, nontoken permanents of their choice. If they don't, you draw two cards.", { pt: ['6', '6'], keywords: ['Flying', 'Trample'] }),
  fandaniel: card('Fandaniel, Telophoroi Ascian', 'Legendary Creature — Elder Wizard', "Whenever you cast an instant or sorcery spell, surveil 1.\nAt the beginning of your end step, each opponent may sacrifice a nontoken creature of their choice. Each opponent who doesn't loses 2 life for each instant and sorcery card in your graveyard.", { pt: ['4', '4'] }),
  bane: card('Bane of Bala Ged', 'Creature — Eldrazi', 'Whenever this creature attacks, defending player exiles two permanents they control.', { pt: ['7', '5'] }),
  tree: card('Tree of Redemption', 'Creature — Plant', "Defender\n{T}: Exchange your life total with this creature's toughness.", { pt: ['0', '13'], keywords: ['Defender'] }),
  obliterate: card('Selective Obliteration', 'Sorcery', "Each player chooses a color. Then exile each permanent unless it's colorless or it's only the color its controller chose.", { cost: '{3}{C}{C}', mv: 5 }),
  arrogance: card('Tragic Arrogance', 'Sorcery', 'For each player, you choose from among the permanents that player controls an artifact, a creature, an enchantment, and a planeswalker. Then each player sacrifices all other nonland permanents they control.', { cost: '{3}{W}{W}', mv: 5 }),
  liliana: card('Liliana of the Veil', 'Legendary Planeswalker — Liliana', '+1: Each player discards a card.\n−2: Target player sacrifices a creature.\n−6: Separate all permanents target player controls into two piles. That player sacrifices all permanents in the pile of their choice.', { loyalty: '7' }),
  void: card('Lord of the Void', 'Creature — Demon', "Flying\nWhenever this creature deals combat damage to a player, exile the top seven cards of that player's library, then put a creature card from among them onto the battlefield under your control.", { pt: ['7', '7'], keywords: ['Flying'] }),
  font: card('Transmutation Font', 'Artifact', '{T}: Create your choice of a Blood token, a Clue token, or a Food token.'),
  teferi: card('Teferi, Temporal Pilgrim', 'Legendary Planeswalker — Teferi', "Whenever you draw a card, put a loyalty counter on Teferi.\n0: Draw a card.\n−12: Target opponent chooses a permanent they control and returns it to its owner's hand. Then they shuffle each nonland permanent they control into its owner's library.", { loyalty: '13' }),
  spouts: card('Aetherspouts', 'Instant', 'For each attacking creature, its owner puts it on their choice of the top or bottom of their library.', { cost: '{3}{U}{U}', mv: 5 }),
  ardyn: card('Ardyn, the Usurper', 'Legendary Creature — Elder Human Noble', "Demons you control have menace, lifelink, and haste.\nStarscourge — At the beginning of combat on your turn, exile up to one target creature card from a graveyard. If you exiled a card this way, create a token that's a copy of that card, except it's a 5/5 black Demon.", { pt: ['5', '5'] }),
  mirror: card('Mirror Maker Door', 'Enchantment', "When this enchantment enters, create a token that's a copy of target creature you control, except it's a Reflection in addition to its other creature types."),
  study: card('Stinging Study', 'Sorcery', 'You draw X cards and you lose X life, where X is the mana value of a commander you own on the battlefield or in the command zone.', { cost: '{4}{B}', mv: 5 }),
  stone: card('Gathering Stone', 'Artifact', "As this artifact enters, choose a creature type.\nSpells you cast of the chosen type cost {1} less to cast.\nWhen this artifact enters and at the beginning of your upkeep, look at the top card of your library. If it's a card of the chosen type, you may reveal it and put it into your hand. If you don't put the card into your hand, you may put it into your graveyard.", { cost: '{4}', mv: 4 }),
  athreos: card('Athreos, God of Passage', 'Legendary Enchantment', 'Whenever another creature you own dies, return it to your hand unless target opponent pays 3 life.', {}),
  blowfly: card('Blowfly Infestation', 'Enchantment', 'Whenever a creature dies, if it had a -1/-1 counter on it, put a -1/-1 counter on target creature.'),
  forth: card('Forth Eorlingas!', 'Sorcery', 'Create X 2/2 red Human Knight creature tokens with trample and haste.\nWhenever one or more creatures you control deal combat damage to one or more players this turn, you become the monarch.', { cost: '{X}{R}{W}' }),
  gluntch: card('Gluntch, the Bestower', 'Legendary Creature — Jellyfish', 'Flying\nAt the beginning of your end step, choose a player. They put two +1/+1 counters on a creature they control. Choose a second player to draw a card. Then choose a third player to create two Treasure tokens.', { pt: ['0', '5'], keywords: ['Flying'] }),
  ceremony: card('Master of Ceremonies', 'Creature — Rhino Druid', 'At the beginning of your upkeep, each opponent chooses money, friends, or secrets. For each player who chose money, you and that player each create a Treasure token. For each player who chose friends, you and that player each create a 1/1 green and white Citizen creature token. For each player who chose secrets, you and that player each draw a card.', { pt: ['5', '5'] }),
  burnt: card('Burnt Offering', 'Instant', "As an additional cost to cast this spell, sacrifice a creature.\nAdd X mana in any combination of {B} and/or {R}, where X is the sacrificed creature's mana value.", { cost: '{B}', mv: 1 }),
};

section('cards read as automatic');
for (const [k, s] of Object.entries(CARDS)) auto(s.name, s);
check('near miss: "destroy target nonland permanent each opponent controls" is not taken', !compileEffectText('For any number of players, destroy target nonland permanent that player controls.', { sourceName: 'X' }).supported);

section('for each opponent, up to one target');
run('Jace', () => {
  const t = setup(), mine = put(t, 0, BEAR), a = put(t, 1, ROCK), al = put(t, 1, LAND), b = put(t, 2, BIG), jace = put(t, 0, CARDS.jace);
  const asked = activate(t, 0, jace, /For each opponent/);
  const q = asked.filter(d => /per-opponent/.test(d.key));
  check('Jace: one question per opponent, land not offered', q.length === 2 && !q.some(d => d.options.some(o => o.id === al.instanceId || o.id === mine.instanceId)), JSON.stringify(q.map(d => d.options.map(o => o.label))));
  check('Jace: nothing chosen is allowed', q.every(d => d.allowNone));
  jace.activatedTurn = {}; jace.loyaltyTurn = null;
});
run('Jace picks', () => {
  const t = setup(), a = put(t, 1, ROCK), b = put(t, 2, BIG), jace = put(t, 0, CARDS.jace);
  activate(t, 0, jace, /For each opponent/, { [`:${pid(t, 1)}`]: a.instanceId, [`:${pid(t, 2)}`]: b.instanceId });
  check('Jace: both picks go to hand', zoneOf(t, a) === 'hand' && zoneOf(t, b) === 'hand', `${zoneOf(t, a)} ${zoneOf(t, b)}`);
});
run('Gearhulk', () => {
  const t = setup(), a = put(t, 1, ROCK), b = put(t, 2, BIG);
  enter(t, 0, CARDS.gearhulk, { [`:${pid(t, 1)}`]: a.instanceId, [`:${pid(t, 2)}`]: null });
  check('Riptide Gearhulk: third from the top', t.P(1).deck.remainingLibrary[2]?.instanceId === a.instanceId, zoneOf(t, a));
  check('Riptide Gearhulk: the other opponent keeps theirs', zoneOf(t, b) === 'battlefield');
});
run('Windgrace', () => {
  const t = setup(), a = put(t, 1, ROCK), b = put(t, 2, BIG), hx = put(t, 2, card('Test Shroud', 'Creature — Wall', 'Shroud', { pt: ['1', '1'], keywords: ['Shroud'] }));
  cast(t, 0, CARDS.windgrace, { [`:${pid(t, 1)}`]: a.instanceId, [`:${pid(t, 2)}`]: hx.instanceId });
  check("Windgrace's Judgment: destroys the pick", zoneOf(t, a) === 'graveyard', zoneOf(t, a));
  check("Windgrace's Judgment: a shroud pick survives, the unpicked too", zoneOf(t, hx) === 'battlefield' && zoneOf(t, b) === 'battlefield', `${zoneOf(t, hx)} ${zoneOf(t, b)}`);
});

section('Fertilid, Mob Rule, Nuclear Fallout');
run('Fertilid without a counter', () => {
  const t = setup(), f = put(t, 0, { ...CARDS.fertilid, power: '1', toughness: '1' }); f.counters = {}; mana(t, 0);
  const row = abilityRows(t.game, t.P(0), f).find(x => /searches their library/.test(x.ability.text || ''));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: f.instanceId, abilityId: row.ability.id }, t.as(0));
  check('Fertilid: no +1/+1 counter, no activation', !r.ok && /counter/.test(r.error || ''), `${r.ok} ${r.error}`);
});
run('Fertilid', () => {
  const t = setup(), f = put(t, 0, CARDS.fertilid); f.counters = { '+1/+1': 2 };
  const before = t.P(1).deck.battlefield.length;
  const asked = activate(t, 0, f, /searches their library/, { ':player': pid(t, 1), 'their-search': d => [d.options[0].id] });
  const land = t.P(1).deck.battlefield.at(-1);
  check('Fertilid: the chosen player searches', asked.some(d => d.key === 'their-search' && d.playerId === pid(t, 1)));
  check('Fertilid: their basic land enters tapped, counter paid', t.P(1).deck.battlefield.length === before + 1 && land.tapped && /Basic/.test(D(t, land).typeLine) && t.P(0).deck.battlefield.find(c => c.instanceId === f.instanceId).counters['+1/+1'] === 1, `${t.P(1).deck.battlefield.length - before}`);
});
run('Mob Rule big', () => {
  const t = setup(), big = put(t, 1, BIG), small = put(t, 2, BEAR); big.tapped = true;
  cast(t, 0, CARDS.mob, { modes: d => [d.options[0].id] });
  check('Mob Rule (4 or greater): takes the big one, untapped with haste', big.controllerId === pid(t, 0) && !big.tapped && cardHasKeyword(big, D(t, big), 'Haste', t.game) && (small.controllerId || pid(t, 2)) === pid(t, 2), `${big.controllerId} ${small.controllerId}`);
  t.do(0, { type: 'end-turn' }); settle(t);
  check('… until end of turn', big.controllerId === pid(t, 1), big.controllerId);
});
run('Fallout', () => {
  const t = setup(), big = put(t, 1, BIG), bear = put(t, 0, BEAR);
  cast(t, 0, CARDS.fallout, { x: 2 });
  check('Nuclear Fallout X=2: -4/-4 and two rad counters each', pt(t, big) === '2/2' && zoneOf(t, bear) === 'graveyard' && t.game.players.every(p => Number(p.counters?.rad || p.rad || 0) === 2), `${pt(t, big)} ${zoneOf(t, bear)} ${JSON.stringify(t.P(1).counters)}`);
});

section('sacrifice choices');
run('Bontu', () => {
  const t = setup(), r = put(t, 0, ROCK), l = put(t, 0, LAND), theirs = put(t, 1, ROCK), h = hand(t, 0);
  let offered = [];
  const b = enter(t, 0, CARDS.bontu, { 'card-selection': d => { offered = d.options.map(o => o.id); return [r.instanceId, l.instanceId]; } });
  check('Bontu: offers your other permanents only', offered.includes(r.instanceId) && offered.includes(l.instanceId) && !offered.includes(b.instanceId) && !offered.includes(theirs.instanceId));
  check('Bontu: two sacrificed, two drawn', zoneOf(t, r) === 'graveyard' && zoneOf(t, l) === 'graveyard' && hand(t, 0) === h + 2, `${hand(t, 0) - h}`);
  const t2 = setup(); put(t2, 0, ROCK); const h2 = hand(t2, 0); enter(t2, 0, CARDS.bontu, { 'card-selection': [] });
  check('Bontu: sacrifice none, draw none', hand(t2, 0) === h2);
});
run('Bontu dies', () => {
  const t = setup(), b = put(t, 0, CARDS.bontu);
  t.edit({ kind: 'move', instanceId: b.instanceId, to: 'graveyard' }); settle(t);
  check('Bontu: dies, may go third from the top', t.P(0).deck.remainingLibrary[2]?.instanceId === b.instanceId, zoneOf(t, b));
});
run('Conquest', () => {
  const t = setup(), r = put(t, 0, ROCK), golem = put(t, 0, card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['3', '3'] })), bear = put(t, 0, BEAR), dead = put(t, 0, BIG, 'graveyard');
  let offered = [], back = [];
  cast(t, 0, CARDS.conquest, { ':sac': d => { offered = d.options.map(o => o.id); return [r.instanceId, golem.instanceId]; }, ':back': d => { back = d.options.map(o => o.id); return [golem.instanceId, dead.instanceId]; } });
  check("Lich-Knights' Conquest: a plain creature can't be sacrificed", offered.includes(r.instanceId) && !offered.includes(bear.instanceId));
  check("… the sacrificed artifact creature can come back with another", zoneOf(t, dead) === 'battlefield' && zoneOf(t, golem) === 'battlefield' && zoneOf(t, r) === 'graveyard', `${zoneOf(t, dead)} ${zoneOf(t, golem)} ${zoneOf(t, r)} ${back.length}`);
});
const endStep = (t, a) => { t.do(0, { type: 'end-turn' }); return settle(t, a); };
run('Rakdos pays', () => {
  const t = setup(), r = put(t, 1, ROCK), b = put(t, 1, BEAR); put(t, 1, LAND); put(t, 0, CARDS.rakdos); const h = hand(t, 0);
  const asked = endStep(t, { ':player': pid(t, 1), ':may': true, ':which': [r.instanceId, b.instanceId] });
  check('Rakdos: the opponent is asked', asked.some(d => d.key.includes(':may') && d.playerId === pid(t, 1)));
  check('Rakdos: they sacrifice two, you draw nothing', zoneOf(t, r) === 'graveyard' && zoneOf(t, b) === 'graveyard' && hand(t, 0) === h, `${hand(t, 0) - h}`);
});
run('Rakdos declines', () => {
  const t = setup(), r = put(t, 1, ROCK), b = put(t, 1, BEAR); put(t, 0, CARDS.rakdos); const h = hand(t, 0);
  endStep(t, { ':player': pid(t, 1), ':may': false });
  check('Rakdos: declined, you draw two', zoneOf(t, r) === 'battlefield' && zoneOf(t, b) === 'battlefield' && hand(t, 0) === h + 2, `${hand(t, 0) - h}`);
});
run('Rakdos one permanent', () => {
  const t = setup(), r = put(t, 1, ROCK); put(t, 1, LAND); put(t, 0, CARDS.rakdos); const h = hand(t, 0);
  const asked = endStep(t, { ':player': pid(t, 1) });
  check('Rakdos: only one eligible, no offer, you draw two', !asked.some(d => d.key.includes(':may')) && zoneOf(t, r) === 'battlefield' && hand(t, 0) === h + 2);
});
run('Fandaniel', () => {
  const t = setup(), a = put(t, 1, BEAR), b = put(t, 2, BEAR); put(t, 0, CARDS.fandaniel); put(t, 0, BOLT, 'graveyard'); put(t, 0, BOLT, 'graveyard');
  const l1 = life(t, 1), l2 = life(t, 2);
  endStep(t, { [`:${pid(t, 1)}`]: a.instanceId, [`:${pid(t, 2)}`]: null });
  check('Fandaniel: the sacrificer keeps life', zoneOf(t, a) === 'graveyard' && life(t, 1) === l1, `${zoneOf(t, a)} ${l1 - life(t, 1)}`);
  check('Fandaniel: the other loses 2 x 2', zoneOf(t, b) === 'battlefield' && life(t, 2) === l2 - 4, `${l2 - life(t, 2)}`);
});
run('Bane', () => {
  const t = setup(), bane = put(t, 0, CARDS.bane), a = put(t, 1, ROCK), b = put(t, 1, BEAR), c = put(t, 1, LAND), other = put(t, 2, ROCK);
  t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bane.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  let asked = [];
  asked = settle(t, { 'card-selection': [a.instanceId, c.instanceId] });
  check('Bane of Bala Ged: the defender chooses two of theirs', asked.some(d => d.key.includes('card-selection') && d.playerId === pid(t, 1) && !d.options.some(o => o.id === other.instanceId)), JSON.stringify(asked.map(d => d.key)));
  check('Bane of Bala Ged: exiled', zoneOf(t, a) === 'exile' && zoneOf(t, c) === 'exile' && zoneOf(t, b) === 'battlefield', `${zoneOf(t, a)} ${zoneOf(t, c)} ${zoneOf(t, b)}`);
});
run('Tree', () => {
  const t = setup(), tree = put(t, 0, CARDS.tree); t.P(0).life = 5;
  activate(t, 0, tree, /Exchange/);
  check('Tree of Redemption: life 13, toughness 5', life(t, 0) === 13 && pt(t, tree) === '0/5', `${life(t, 0)} ${pt(t, tree)}`);
});

section('mass choices');
run('Selective Obliteration', () => {
  const t = setup(), red = put(t, 1, BIG), green = put(t, 1, BEAR), rock = put(t, 1, ROCK), mineW = put(t, 0, CHARM), mineG = put(t, 0, BEAR);
  cast(t, 0, CARDS.obliterate, { [`:${pid(t, 0)}`]: 'W', [`:${pid(t, 1)}`]: 'R', [`:${pid(t, 2)}`]: 'U' });
  check('Obliteration: keeps colorless and the controller\'s colour', zoneOf(t, red) === 'battlefield' && zoneOf(t, rock) === 'battlefield' && zoneOf(t, mineW) === 'battlefield');
  check('Obliteration: exiles the rest, by each controller\'s choice', zoneOf(t, green) === 'exile' && zoneOf(t, mineG) === 'exile', `${zoneOf(t, green)} ${zoneOf(t, mineG)}`);
});
run('Tragic Arrogance', () => {
  const t = setup(), a = put(t, 1, ROCK), a2 = put(t, 1, ROCK), c = put(t, 1, BEAR), c2 = put(t, 1, BIG), l = put(t, 1, LAND), e = put(t, 0, CHARM);
  cast(t, 0, CARDS.arrogance, { [`${pid(t, 1)}:Artifact`]: a2.instanceId, [`${pid(t, 1)}:Creature`]: c.instanceId });
  check('Tragic Arrogance: you choose what each keeps', zoneOf(t, a2) === 'battlefield' && zoneOf(t, c) === 'battlefield' && zoneOf(t, a) === 'graveyard' && zoneOf(t, c2) === 'graveyard', [a, a2, c, c2].map(x => zoneOf(t, x)).join());
  check('Tragic Arrogance: lands stay, a lone enchantment stays', zoneOf(t, l) === 'battlefield' && zoneOf(t, e) === 'battlefield');
});
run('Liliana', () => {
  const t = setup(), a = put(t, 1, ROCK), b = put(t, 1, BEAR), c = put(t, 1, LAND), l = put(t, 0, CARDS.liliana);
  const asked = activate(t, 0, l, /two piles/, { ':player': pid(t, 1), ':split': [a.instanceId], ':pile': 'two' });
  check('Liliana: they pick the pile', asked.some(d => d.key.includes(':pile') && d.playerId === pid(t, 1)));
  check('Liliana: that pile is sacrificed', zoneOf(t, a) === 'battlefield' && zoneOf(t, b) === 'graveyard' && zoneOf(t, c) === 'graveyard', [a, b, c].map(x => zoneOf(t, x)).join());
});
run('Lord of the Void', () => {
  const t = setup(), v = put(t, 0, CARDS.void), lib = t.P(1).deck.remainingLibrary;
  const ids = lib.slice(0, 6).map(c => c.instanceId), g = put(t, 1, BIG, 'library');
  t.do(0, { type: 'next-phase' }); settle(t);
  t.do(0, { type: 'attack', attacks: [{ instanceId: v.instanceId, defenderId: pid(t, 1) }] });
  for (let n = 0; n < 6 && life(t, 1) === 40; n++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); }
  settle(t);
  check('Lord of the Void: their creature is yours', zoneOf(t, g) === 'battlefield' && t.P(0).deck.battlefield.some(c => c.instanceId === g.instanceId), `${zoneOf(t, g)} ${life(t, 1)}`);
  check('Lord of the Void: the other six stay exiled', ids.every(id => t.P(1).deck.exile.some(c => c.instanceId === id)));
});
run('Transmutation Font', () => {
  const t = setup(), f = put(t, 0, CARDS.font);
  activate(t, 0, f, /your choice/, { 'choose-text': 'Clue' });
  check('Transmutation Font: the chosen token', tokens(t, 0).length === 1 && /Clue/.test(D(t, tokens(t, 0)[0]).typeLine), tokens(t, 0).map(c => D(t, c).typeLine).join());
});
run('Teferi', () => {
  const t = setup(), a = put(t, 1, ROCK), b = put(t, 1, BEAR), c = put(t, 1, LAND), o = put(t, 2, ROCK), tf = put(t, 0, CARDS.teferi);
  const asked = activate(t, 0, tf, /shuffle each nonland/, { ':player': pid(t, 1), 'their-permanent': b.instanceId });
  check('Teferi: the opponent chooses', asked.some(d => d.key.includes('their-permanent') && d.playerId === pid(t, 1)));
  check('Teferi: that one to hand, the other nonland shuffled in, land stays', zoneOf(t, b) === 'hand' && zoneOf(t, a) === 'remainingLibrary' && zoneOf(t, c) === 'battlefield' && zoneOf(t, o) === 'battlefield', [a, b, c, o].map(x => zoneOf(t, x)).join());
});
run('Aetherspouts', () => {
  const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BIG), d = put(t, 0, BEAR), home = put(t, 0, BEAR);
  t.do(0, { type: 'next-phase' }); settle(t);
  t.do(0, { type: 'attack', attacks: [a, b, d].map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) });
  cast(t, 1, CARDS.spouts, { [a.instanceId]: 'top', [b.instanceId]: 'top', [d.instanceId]: 'bottom', ':order': b.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('Aetherspouts: owner picks top (in their order) or bottom', lib[0].instanceId === b.instanceId && lib[1].instanceId === a.instanceId && lib.at(-1).instanceId === d.instanceId && zoneOf(t, home) === 'battlefield', [a, b, d, home].map(x => zoneOf(t, x)).join());
});
run('Ardyn', () => {
  const t = setup(), big = put(t, 1, BEAR, 'graveyard'); put(t, 0, CARDS.ardyn);
  t.do(0, { type: 'next-phase' }); settle(t, { 'graveyard-target': big.instanceId });
  const tok = tokens(t, 0)[0];
  check('Ardyn: exiled, a 5/5 black Demon copy', zoneOf(t, big) === 'exile' && tok && pt(t, tok) === '5/5' && /Demon/.test(D(t, tok).typeLine) && !/Bear/.test(D(t, tok).typeLine) && D(t, tok).colors.join() === 'B' && D(t, tok).name === 'Test Bear', `${zoneOf(t, big)} ${tok && D(t, tok).typeLine}`);
  const t2 = setup(), big2 = put(t2, 1, BEAR, 'graveyard'); put(t2, 0, CARDS.ardyn);
  t2.do(0, { type: 'next-phase' }); settle(t2, { 'graveyard-target': null });
  check('Ardyn: none chosen, no token', zoneOf(t2, big2) === 'graveyard' && !tokens(t2, 0).length);
});
run('Mirror Room wording', () => {
  const t = setup(), big = put(t, 0, BIG);
  enter(t, 0, CARDS.mirror, { ':target': big.instanceId });
  const tok = tokens(t, 0)[0];
  check('Reflection copy: Giant and Reflection', tok && /Giant/.test(D(t, tok).typeLine) && /Reflection/.test(D(t, tok).typeLine) && pt(t, tok) === '6/6', tok && D(t, tok).typeLine);
});
run('Stinging Study', () => {
  const t = setup(), h = hand(t, 0), l = life(t, 0);
  const cmd = t.P(0).deck.commandZone[0], x = D(t, cmd).manaValue;
  cast(t, 0, CARDS.study);
  check('Stinging Study: draw and lose the commander\'s mana value', x > 0 && hand(t, 0) === h + x && life(t, 0) === l - x, `${x} ${hand(t, 0) - h} ${l - life(t, 0)}`);
});
run('Gathering Stone', () => {
  const t = setup(), top = put(t, 0, BEAR, 'library');
  const st = cast(t, 0, CARDS.stone, { 'enters:type': 'Bear', 'b180C-stone': 'hand' });
  check('Gathering Stone: a card of the type may go to hand', zoneOf(t, top) === 'hand', zoneOf(t, top));
  const t2 = setup(), top2 = put(t2, 0, BIG, 'library');
  let ids = [];
  cast(t2, 0, CARDS.stone, { 'enters:type': 'Bear', 'b180C-stone': d => { ids = d.options.map(o => o.id); return 'graveyard'; } });
  check('Gathering Stone: another card can only go to the graveyard or stay', !ids.includes('hand') && zoneOf(t2, top2) === 'graveyard', `${ids} ${zoneOf(t2, top2)}`);
});

section('opponents choose; triggers');
run('Athreos', () => {
  const t = setup(), a = put(t, 0, BEAR); put(t, 0, CARDS.athreos); const l = life(t, 1);
  t.edit({ kind: 'move', instanceId: a.instanceId, to: 'graveyard' });
  const asked = settle(t, { ':player': pid(t, 1), 'pay-life': true });
  check('Athreos: the opponent pays 3, it stays dead', asked.some(d => d.key.includes('pay-life') && d.playerId === pid(t, 1)) && zoneOf(t, a) === 'graveyard' && life(t, 1) === l - 3, `${zoneOf(t, a)} ${l - life(t, 1)}`);
  const t2 = setup(), b = put(t2, 0, BEAR); put(t2, 0, CARDS.athreos);
  t2.edit({ kind: 'move', instanceId: b.instanceId, to: 'graveyard' }); settle(t2, { ':player': pid(t2, 1), 'pay-life': false });
  check('Athreos: not paid, it comes back to your hand', zoneOf(t2, b) === 'hand' && life(t2, 1) === 40, zoneOf(t2, b));
});
run('Blowfly', () => {
  const t = setup(), sick = put(t, 1, BIG), big = put(t, 2, BIG); put(t, 0, CARDS.blowfly); sick.counters = { '-1/-1': 1 };
  t.edit({ kind: 'move', instanceId: sick.instanceId, to: 'graveyard' }); settle(t, { ':target': big.instanceId });
  check('Blowfly: a creature with a -1/-1 counter died, one more is placed', t.P(2).deck.battlefield.find(c => c.instanceId === big.instanceId).counters['-1/-1'] === 1);
  const t2 = setup(), ok2 = put(t2, 1, BIG), other = put(t2, 2, BIG); put(t2, 0, CARDS.blowfly);
  t2.edit({ kind: 'move', instanceId: ok2.instanceId, to: 'graveyard' });
  const asked = settle(t2);
  check('Blowfly: no counter, no trigger and no question', !asked.length && !t2.P(2).deck.battlefield.find(c => c.instanceId === other.instanceId).counters['-1/-1'], JSON.stringify(asked.map(d => d.key)));
});
run('Forth Eorlingas', () => {
  const t = setup();
  cast(t, 0, CARDS.forth, { x: 2 });
  check('Forth Eorlingas!: the Knights, not yet monarch', tokens(t, 0).length === 2 && !(t.P(0).statuses || []).includes('Monarch'));
  t.do(0, { type: 'next-phase' }); settle(t);
  t.do(0, { type: 'attack', attacks: tokens(t, 0).map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) });
  for (let n = 0; n < 6 && life(t, 1) === 40; n++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); }
  settle(t);
  check('… after combat damage, monarch', (t.P(0).statuses || []).includes('Monarch'), `${JSON.stringify(t.P(0).statuses)} ${life(t, 1)}`);
});
run('Gluntch', () => {
  const t = setup(), c = put(t, 1, BEAR); put(t, 0, CARDS.gluntch); const h = hand(t, 2);
  endStep(t, { ':first': pid(t, 1), ':second': pid(t, 2) });
  const now = t.P(1).deck.battlefield.find(x => x.instanceId === c.instanceId);
  check('Gluntch: counters, a card, two Treasures to three players', now.counters['+1/+1'] === 2 && hand(t, 2) === h + 1 && tokens(t, 0).length === 2, `${now.counters['+1/+1']} ${hand(t, 2) - h} ${tokens(t, 0).length}`);
});
run('Master of Ceremonies', () => {
  const t = setup(); put(t, 0, CARDS.ceremony); const h = hand(t, 0);
  for (let k = 0; k < 3; k++) { t.do(k, { type: 'end-turn' }); settle(t, { [`ceremony:${pid(t, 1)}`]: 'money', [`${pid(t, 1)}`]: 'money', [`${pid(t, 2)}`]: 'friends' }); }
  check('Master of Ceremonies: each opponent\'s choice is shared with you', tokens(t, 1).length === 1 && tokens(t, 2).length === 1 && tokens(t, 0).length === 2, `${tokens(t, 0).map(x => D(t, x).name)} ${tokens(t, 1).map(x => D(t, x).name)} ${tokens(t, 2).map(x => D(t, x).name)}`);
});
run('Burnt Offering', () => {
  const t = setup(), big = put(t, 0, BIG), c = put(t, 0, CARDS.burnt, 'hand');
  t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'B', delta: 1, amount: 1 });
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, { burnt: 2, sacrifice: big.instanceId });
  const av = t.P(0).mana.available;
  check('Burnt Offering: 2 black and 4 red from a 6-drop', zoneOf(t, big) === 'graveyard' && av.B === 2 && av.R === 4, `${zoneOf(t, big)} ${JSON.stringify(av)}`);
});

done();
