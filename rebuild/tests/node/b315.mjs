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
const auto = (name, s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !(/Instant|Sorcery/.test(s.type_line) && u.startsWith('Static: '))); check(`${name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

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

done();
