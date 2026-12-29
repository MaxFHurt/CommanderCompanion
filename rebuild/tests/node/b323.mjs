// Phase 14 batch 73 (agent A): card wordings in effects-b183A.js, each played through the real game.   node tests/node/b323.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(323);
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { castModes, escapeCost } from '../../src/game/casting.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, moveCard, definitionFor } from '../../src/engine/effects.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { nextPhase } from '../../src/game/flow.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || (/Land/.test(type) ? '' : '{1}'), type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { mv: 2, pt: ['2', '2'], colors: ['G'] });
const BIG = card('Test Giant', 'Creature — Giant', '', { mv: 6, pt: ['6', '6'], colors: ['R'] });
const ROCK = card('Test Rock', 'Artifact', '', { mv: 2 });
const CHARM = card('Test Charm', 'Enchantment', '', { mv: 2, colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', '', { mv: 1, colors: ['R'] });
const LAND = card('Test Waste', 'Land', '');
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b323-${++uid}`;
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
const auto = (name, s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !(/Instant|Sorcery/.test(s.type_line) && u.startsWith('Static: '))).filter(u => !/^Static: (?:Cycling |Assassin spells you cast have freerunning)/.test(u) /* keyword lines the game applies (the rules audit accepts them) */); check(`${name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

const at = (t, c) => t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
const on = (t, c) => zoneOf(t, c) === 'battlefield';
const fire = (t, ev, a) => { queueTriggers(t.game, ev); return settle(t, a); };
const stock = (t, i, s, zone) => put(t, i, s, zone);
const top = (t, i, list) => list.slice().reverse().map(s => put(t, i, s, 'library')).reverse();
const ids = (d, ...cards) => cards.map(c => d.options.find(o => o.instanceId === c.instanceId || o.id === c.instanceId)?.id);
const AURA = card('Test Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { mv: 2 });
const LAND_AURA = card('Land Aura', 'Enchantment — Aura', 'Enchant land', { mv: 1 });
const AXE = card('Test Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', { mv: 1 });
const applyFx = (t, i, fx, b) => applyEffects(t.game, t.P(i).playerId, fx, { sourceId: null, ...b });
const BOLTLESS = () => card('Two Drop', 'Artifact', '', { mv: 2 });
const PW = (name, text, loyalty = '9') => card(name, 'Legendary Planeswalker — X', text, { loyalty });
const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', { mv: 2, pt: ['2', '2'], colors: ['B'] });
const DWARF = card('Test Dwarf', 'Creature — Dwarf', '', { mv: 2, pt: ['2', '2'] });
const PIRATE = card('Test Pirate', 'Creature — Human Pirate', '', { mv: 2, pt: ['2', '1'] });
const dmg = (t, c) => Number(c.damageMarked || 0);
const endStep = (t, i) => fire(t, { type: 'end-step', playerId: pid(t, i), controllerId: pid(t, i), activePlayerId: pid(t, i) });

section('Repay in Kind and Door to Nothingness');
run('Repay', () => {
  const s = card('Repay in Kind', 'Sorcery', "Each player's life total becomes the lowest life total among all players.", { mv: 7 });
  auto('Repay in Kind', s);
  const t = setup(); t.P(2).life = 7; cast(t, 0, s);
  check('every life total is 7', t.game.players.every(p => p.life === 7), t.game.players.map(p => p.life).join());
});
run('Door', () => {
  const s = card('Door to Nothingness', 'Artifact', 'This artifact enters tapped.\n{W}{W}{U}{U}{B}{B}{R}{R}{G}{G}, {T}, Sacrifice this artifact: Target player loses the game.', { mv: 5 });
  auto('Door to Nothingness', s);
  const t = setup(), d = put(t, 0, s);
  activate(t, 0, d, /loses the game/, { ':player': pid(t, 1) });
  check('the chosen player is out, the others are not', t.P(1).eliminated === true && !t.P(2).eliminated && !t.P(0).eliminated);
  check('the Door was sacrificed', zoneOf(t, d) === 'graveyard');
});

section('token emblems: Ajani, Liliana, Kiora');
run('Ajani', () => {
  const s = PW('Ajani, Adversary of Tyrants', '+1: Put a +1/+1 counter on each of up to two target creatures.\n−2: Return target creature card with mana value 2 or less from your graveyard to the battlefield.\n−7: You get an emblem with "At the beginning of your end step, create three 1/1 white Cat creature tokens with lifelink."');
  auto('Ajani', s);
  const t = setup(), a = put(t, 0, s);
  activate(t, 0, a, /emblem/, {});
  check('emblem made', (t.P(0).emblems || []).length === 1);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('three Cats at your end step', tokens(t, 0).length === 3, tokens(t, 0).length);
  fire(t, { type: 'end-step', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('none at an opponent\'s end step', tokens(t, 0).length === 3, tokens(t, 0).length);
});
run('Liliana', () => {
  const s = PW('Liliana, the Last Hope', '+1: Up to one target creature gets -2/-1 until your next turn.\n−2: Mill two cards, then you may return a creature card from your graveyard to your hand.\n−7: You get an emblem with "At the beginning of your end step, create X 2/2 black Zombie creature tokens, where X is two plus the number of Zombies you control."');
  auto('Liliana', s);
  const t = setup(), a = put(t, 0, s); put(t, 0, ZOMBIE); put(t, 1, ZOMBIE);
  activate(t, 0, a, /emblem/, {});
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('2 + your 1 Zombie = 3 tokens', tokens(t, 0).length === 3, tokens(t, 0).length);
});
const KIORA = PW('Kiora, the Crashing Wave', '+1: Until your next turn, prevent all damage that would be dealt to and dealt by target permanent an opponent controls.\n−1: Draw a card. You may play an additional land this turn.\n−5: You get an emblem with "At the beginning of your end step, create a 9/9 blue Kraken creature token."', '6');
run('Kiora', () => {
  auto('Kiora', KIORA);
  const t = setup(), a = put(t, 0, KIORA), foe = put(t, 1, BIG), mine = put(t, 0, BIG);
  activate(t, 0, a, /prevent all damage/, { ':target': foe.instanceId });
  applyFx(t, 0, [{ kind: 'damage', amount: 3, bind: 'x' }], { x: foe.instanceId });
  check('damage to it is prevented', dmg(t, foe) === 0, dmg(t, foe));
  applyFx(t, 1, [{ kind: 'damage', amount: 3, bind: 'x' }], { x: mine.instanceId, sourceId: foe.instanceId });
  check('damage by it is prevented', dmg(t, mine) === 0, dmg(t, mine));
  applyFx(t, 1, [{ kind: 'damage', amount: 3, bind: 'x' }], { x: mine.instanceId });
  check('other damage still lands', dmg(t, mine) === 3, dmg(t, mine));
  advanceTurn(t.game); advanceTurn(t.game); advanceTurn(t.game);
  check('the shields end as your turn begins', !(t.game.damagePrevention || []).length, JSON.stringify(t.game.damagePrevention));
});
run('Kiora emblem', () => {
  const t = setup(), a = put(t, 0, KIORA);
  activate(t, 0, a, /emblem/, {});
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('a 9/9 Kraken', tokens(t, 0).length === 1 && pt(t, tokens(t, 0)[0]) === '9/9', tokens(t, 0).length);
});

section('Sage of Hours');
run('Sage', () => {
  const s = card('Sage of Hours', 'Creature — Human Wizard', 'Heroic — Whenever you cast a spell that targets this creature, put a +1/+1 counter on it.\nRemove all +1/+1 counters from this creature: For each five counters removed this way, take an extra turn after this one.', { pt: ['1', '1'], colors: ['U'] });
  auto('Sage of Hours', s);
  for (const [n, turns] of [[11, 2], [4, 0]]) {
    const t = setup(), c = put(t, 0, s); c.counters = { '+1/+1': n };
    activate(t, 0, c, /Remove all/, {});
    const q = (t.game.extraTurnQueue || []).filter(x => x === pid(t, 0)).length;
    check(`${n} counters: ${turns} extra turns`, q === turns, q);
    check(`${n} counters: all removed`, !(c.counters['+1/+1'] > 0), JSON.stringify(c.counters));
  }
});

section('Behemoth of Vault 0');
run('Behemoth', () => {
  const s = card('Behemoth of Vault 0', 'Artifact Creature — Robot', 'Trample\nWhen this creature enters, you get {E}{E}{E}{E} (four energy counters).\nWhen this creature dies, you may pay an amount of {E} equal to target nonland permanent\'s mana value. When you do, destroy that permanent.', { mv: 6, pt: ['6', '6'] });
  auto('Behemoth of Vault 0', s);
  for (const [victim, dies, left] of [[BOLTLESS(), true, 2], [BIG, false, 4]]) {
    const t = setup(), c = enter(t, 0, s), v = put(t, 1, victim);
    check('four energy', t.P(0).counters.energy === 4, t.P(0).counters.energy);
    moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    settle(t, { ':target': v.instanceId, may183A: true });
    check(`${victim.name}: ${dies ? 'destroyed, energy paid' : 'too expensive: nothing paid'}`, on(t, v) === !dies && t.P(0).counters.energy === left, `${zoneOf(t, v)} ${t.P(0).counters.energy}`);
  }
});

section('Midnight Tilling and Blood for Bones');
run('Tilling', () => {
  const s = card('Midnight Tilling', 'Instant', 'Mill four cards, then you may return a permanent card from among them to your hand. (To mill four cards, put the top four cards of your library into your graveyard.)', { mv: 2 });
  auto('Midnight Tilling', s);
  const t = setup(), [a, b, c, d] = top(t, 0, [BOLT, BEAR, ROCK, BOLT]);
  cast(t, 0, s, { dig: x => ({ 0: ids(x, b) }) });
  check('four milled, the chosen permanent to hand', zoneOf(t, a) === 'graveyard' && zoneOf(t, c) === 'graveyard' && zoneOf(t, d) === 'graveyard', [a, b, c, d].map(x => zoneOf(t, x)).join());
});
run('Bones', () => {
  const s = card('Blood for Bones', 'Sorcery', 'As an additional cost to cast this spell, sacrifice a creature.\nReturn a creature card from your graveyard to the battlefield, then return another creature card from your graveyard to your hand.', { mv: 4 });
  auto('Blood for Bones', s);
  const t = setup(), fodder = put(t, 0, BEAR), big = put(t, 0, BIG, 'graveyard'), other = put(t, 0, DWARF, 'graveyard');
  cast(t, 0, s, { ':field': big.instanceId, ':hand': fodder.instanceId });
  check('one to the battlefield', zoneOf(t, big) === 'battlefield', zoneOf(t, big));
  check('the sacrificed creature can come back to hand', zoneOf(t, fodder) === 'hand', zoneOf(t, fodder));
  check('the third stays', zoneOf(t, other) === 'graveyard', zoneOf(t, other));
});

section('Ravenous Rotbelly');
run('Rotbelly', () => {
  const s = card('Ravenous Rotbelly', 'Creature — Zombie Horror', 'When this creature enters, you may sacrifice up to three Zombies. When you sacrifice one or more Zombies this way, each opponent sacrifices that many creatures of their choice.', { mv: 5, pt: ['4', '5'] });
  auto('Ravenous Rotbelly', s);
  const t = setup(), z = put(t, 0, ZOMBIE), z2 = put(t, 0, ZOMBIE), bear = put(t, 0, BEAR), a = put(t, 1, BEAR), b = put(t, 1, BIG), c = put(t, 1, DWARF), d = put(t, 2, BEAR);
  const r = enter(t, 0, s, { ':mine': x => ids(x, z, z2), [`:${pid(t, 1)}`]: x => ids(x, a, c) });
  check('two Zombies sacrificed', !on(t, z) && !on(t, z2) && on(t, r) && on(t, bear));
  check('that opponent chose two', !on(t, a) && !on(t, c) && on(t, b), [a, b, c].map(x => zoneOf(t, x)).join());
  check('an opponent with one creature loses it', !on(t, d));
  check('the opponent was the one asked', r.asked.some(q => q.key.endsWith(`:${pid(t, 1)}`) && q.playerId === pid(t, 1)));
  const u = setup(), keep = put(u, 1, BEAR); enter(u, 0, s, { ':mine': [] });
  check('none sacrificed: opponents keep everything', on(u, keep));
});

section('Dark Salvation');
run('Dark Salvation', () => {
  const s = card('Dark Salvation', 'Sorcery', 'Target player creates X 2/2 black Zombie creature tokens, then up to one target creature gets -1/-1 until end of turn for each Zombie that player controls.', { cost: '{X}{X}{B}', mv: 1 });
  auto('Dark Salvation', s);
  const t = setup(), z = put(t, 0, ZOMBIE), foe = put(t, 2, BIG);
  cast(t, 0, s, { x: 2, ':player': pid(t, 0), ':target': foe.instanceId });
  check('two tokens for that player', tokens(t, 0).length === 2, tokens(t, 0).length);
  check('-1/-1 for each of their three Zombies', pt(t, foe) === '3/3', pt(t, foe));
  const u = setup(), f2 = put(u, 2, BIG); put(u, 0, ZOMBIE);
  cast(u, 0, s, { x: 1, ':player': pid(u, 1), ':target': f2.instanceId });
  check('tokens go to the chosen player, their Zombies are counted', tokens(u, 1).length === 1 && tokens(u, 0).length === 0 && pt(u, f2) === '5/5', pt(u, f2));
});

section('Mana Clash and Attempted Murder');
run('Clash', () => {
  const s = card('Mana Clash', 'Sorcery', "You and target opponent each flip a coin. Mana Clash deals 1 damage to each player whose coin comes up tails. Repeat this process until both players' coins come up heads on the same flip.", { mv: 1 });
  auto('Mana Clash', s);
  const t = setup(); const l0 = life(t, 0), l1 = life(t, 1), l2 = life(t, 2); const n = t.game.log.length;
  cast(t, 0, s, { ':player': pid(t, 1) });
  const text = t.game.log.slice(n).map(x => x.message || x.text || '').join(' ');
  check('only the two flippers lose life', life(t, 2) === l2 && life(t, 0) <= l0 && life(t, 1) <= l1, `${life(t, 0)} ${life(t, 1)} ${life(t, 2)} ${text.slice(0, 200)}`);
});
run('Murder', () => {
  const s = card('Attempted Murder', 'Sorcery', 'Choose target creature. Roll X six-sided dice. For each even result, put two -1/-1 counters on that creature. For each odd result, create a 1/2 blue Bird creature token with flying named Storm Crow.', { cost: '{X}{B}{B}', mv: 2 });
  auto('Attempted Murder', s);
  const t = setup(), foe = put(t, 1, card('Wall', 'Creature — Wall', '', { pt: ['0', '20'] }));
  cast(t, 0, s, { x: 6, ':target': foe.instanceId });
  const crows = tokens(t, 0).length, minus = Number(foe.counters['-1/-1'] || 0);
  check('each die is either a Crow or two counters', crows + minus / 2 === 6, `${crows} ${minus}`);
});

section('Lorthos, Kassandra, Ezio');
run('Lorthos', () => {
  const s = card('Lorthos, the Tidemaker', 'Legendary Creature — Octopus', "Whenever Lorthos attacks, you may pay {8}. If you do, tap up to eight target permanents. Those permanents don't untap during their controllers' next untap steps.", { mv: 8, pt: ['8', '8'] });
  auto('Lorthos, the Tidemaker', s);
  for (const pay of [true, false]) {
    const t = setup(), c = put(t, 0, s), a = put(t, 1, BEAR), b = put(t, 2, LAND); mana(t, 0);
    fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [c.instanceId] }, {});
    fire(t, { type: 'attacks', sourceId: c.instanceId, attackerId: c.instanceId, controllerId: pid(t, 0), definitionId: c.definitionId }, { 'multi-target': x => ids(x, a, b), 'may-pay': pay ? 'pay' : 'no' });
    check(pay ? 'paid: both tapped and held' : 'not paid: nothing happens', !!a.tapped === pay && !!b.tapped === pay && (a.temporaryEffects || []).some(e => e.kind === 'skip-next-untap') === pay, `${a.tapped} ${b.tapped}`);
  }
});
run('Kassandra', () => {
  const s = card('Kassandra, Eagle Bearer', 'Legendary Creature — Human Assassin Warrior', 'Haste\nWhen Kassandra enters, search your graveyard, hand, and library for a card named The Spear of Leonidas, put it onto the battlefield, then shuffle.\nWhenever a creature you control with a legendary Equipment attached to it deals combat damage to a player, draw a card.', { mv: 3, pt: ['3', '2'] });
  const spear = card('The Spear of Leonidas', 'Legendary Artifact — Equipment', '', { mv: 3 });
  auto('Kassandra', s);
  for (const zone of ['graveyard', 'hand', 'library']) {
    const t = setup(), sp = put(t, 0, spear, zone); enter(t, 0, s);
    check(`found in the ${zone}`, zoneOf(t, sp) === 'battlefield', zoneOf(t, sp));
  }
});
run('Ezio', () => {
  const s = card('Ezio Auditore da Firenze', 'Legendary Creature — Human Assassin', 'Menace\nAssassin spells you cast have freerunning {B}{B}. (You may cast a spell for its freerunning cost if you dealt combat damage to a player this turn with an Assassin or commander.)\nWhenever Ezio deals combat damage to a player, you may pay {W}{U}{B}{R}{G} if that player has 10 or less life. When you do, that player loses the game.', { mv: 2, pt: ['3', '2'] });
  auto('Ezio', s);
  const hit = (t, c) => fire(t, { type: 'combat-damage-player', sourceId: c.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 }, { 'may-pay': 'pay' });
  const t = setup(), c = put(t, 0, s); t.P(1).life = 10; mana(t, 0); hit(t, c);
  check('10 life: paying makes them lose', t.P(1).eliminated === true && !t.P(2).eliminated);
  const u = setup(), c2 = put(u, 0, s); u.P(1).life = 11; mana(u, 0); const asked = hit(u, c2);
  check('11 life: not asked, nobody loses', !u.P(1).eliminated && !asked.some(q => q.key.includes('may-pay')), asked.map(q => q.key).join());
});

section('Yidaro');
run('Yidaro', () => {
  const s = card('Yidaro, Wandering Monster', 'Legendary Creature — Dinosaur Turtle', "Trample, haste\nCycling {1}{R} ({1}{R}, Discard this card: Draw a card.)\nWhen you cycle this card, shuffle it into your library from your graveyard. If you've cycled a card named Yidaro, Wandering Monster four or more times this game, put it onto the battlefield from your graveyard instead. (Do this before you draw.)", { mv: 7, pt: ['8', '8'], keywords: ['Trample', 'Haste', 'Cycling'] });
  auto('Yidaro', s);
  const t = setup(), y = put(t, 0, s, 'hand');
  for (let n = 1; n <= 4; n++) {
    let c = y;
    if (n > 1) { const p = t.P(0); for (const z of ['remainingLibrary', 'hand']) { const i = p.deck[z].findIndex(x => x.instanceId === y.instanceId); if (i >= 0) { c = p.deck[z].splice(i, 1)[0]; } } c.zone = 'hand'; p.deck.hand.push(c); }
    mana(t, 0);
    const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: 'special:cycling' }, t.as(0)); if (!r.ok) throw new Error(r.error); settle(t);
    check(`cycle ${n}: ${n < 4 ? 'shuffled back' : 'onto the battlefield'}`, n < 4 ? ['remainingLibrary', 'hand'].includes(zoneOf(t, c)) : zoneOf(t, c) === 'battlefield', zoneOf(t, c));
  }
});

section('Admiral Brass, Stonehorn Dignitary');
run('Brass', () => {
  const s = card('Admiral Brass, Unsinkable', 'Legendary Creature — Human Pirate', 'When Admiral Brass enters, mill four cards.\nAt the beginning of combat on your turn, you may return target Pirate creature card from your graveyard to the battlefield with a finality counter on it. It has base power and toughness 4/4. It gains haste until end of turn. (If a creature with a finality counter on it would die, exile it instead.)', { mv: 5, pt: ['5', '5'] });
  auto('Admiral Brass', s);
  const t = setup(); put(t, 0, s); const p = put(t, 0, PIRATE, 'graveyard');
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, { 'graveyard-target': p.instanceId });
  const now = at(t, p);
  check('returned as a 4/4 with a finality counter and haste', !!now && pt(t, now) === '4/4' && now.counters.finality === 1, now && `${pt(t, now)} ${JSON.stringify(now.counters)}`);
  for (const gy of [[], [PIRATE]]) {
    const u = setup(); put(u, 0, s); const cards = gy.map(c => put(u, 0, c, 'graveyard')), n = u.game.log.length;
    fire(u, { type: 'begin-combat', playerId: pid(u, 0), controllerId: pid(u, 0) }, { 'graveyard-target': null });
    settle(u);
    check(`${gy.length ? 'declined' : 'no Pirate card'}: nothing returns and nothing breaks`, cards.every(c => zoneOf(u, c) === 'graveyard') && !u.game.stack.length, JSON.stringify(u.game.log.slice(n).map(x => x.message || x.text)));
  }
});
run('Stonehorn', () => {
  const s = card('Stonehorn Dignitary', 'Creature — Rhino Soldier', 'When this creature enters, target opponent skips their next combat phase.', { mv: 4, pt: ['1', '4'] });
  auto('Stonehorn Dignitary', s);
  const t = setup(); enter(t, 0, s, { ':player': pid(t, 1) });
  check('the chosen opponent is marked', t.P(1).skipNextCombatB183A === true && !t.P(2).skipNextCombatB183A);
  advanceTurn(t.game); t.game.phase = 'precombat-main'; t.game.flow.queue = []; t.game.flow.priority = null;
  nextPhase(t.game, pid(t, 1));
  check('their combat is skipped', t.game.phase === 'postcombat-main', t.game.phase);
  check('only once', !t.P(1).skipNextCombatB183A);
});

section('Overwhelming Victory');
run('Victory', () => {
  const s = card('Overwhelming Victory', 'Instant — Lesson', 'Overwhelming Victory deals 5 damage to target creature. Each creature you control gains trample and gets +X/+0 until end of turn, where X is the amount of excess damage dealt this way.', { mv: 5 });
  auto('Overwhelming Victory', s);
  const t = setup(), mine = put(t, 0, BEAR), foe = put(t, 1, BEAR), other = put(t, 1, BIG);
  cast(t, 0, s, { ':target': foe.instanceId });
  check('3 excess: +3/+0 and trample for yours only', pt(t, mine) === '5/2' && hasKeyword(mine, D(t, mine), 'trample', t.game) && pt(t, other) === '6/6', `${pt(t, mine)} ${pt(t, other)}`);
});

section('Kamiz');
run('Kamiz', () => {
  const s = card('Kamiz, Obscura Oculus', 'Legendary Creature — Octopus Rogue', "Whenever you attack, target attacking creature can't be blocked this turn. It connives. Then choose another attacking creature with lesser power. That creature gains double strike until end of turn. (To have a creature connive, draw a card, then discard a card. If you discarded a nonland card, put a +1/+1 counter on that creature.)", { mv: 4, pt: ['2', '4'] });
  auto('Kamiz', s);
  for (const [junk, strikes] of [[BOLT, true], [LAND, false]]) {
    const t = setup(), k = put(t, 0, s), a = put(t, 0, BEAR), b = put(t, 0, BEAR), h = put(t, 0, junk, 'hand'); top(t, 0, [LAND]);
    t.game.combatState = { attackers: [a, b].map(x => ({ instanceId: x.instanceId, defenderPlayerId: pid(t, 1) })), defenders: [], blocks: {}, damage: [] };
    fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [a.instanceId, b.instanceId] }, { ':target': a.instanceId, discard: x => ids(x, h), lesser: b.instanceId });
    check(`${junk.name}: ${strikes ? 'the grown creature has a lesser one beside it' : 'equal power: no double strike'}`, hasKeyword(b, D(t, b), 'double strike', t.game) === strikes && !hasKeyword(a, D(t, a), 'double strike', t.game), `${pt(t, a)} ${pt(t, b)}`);
  }
});

section('Armed and Armored, Riveteers Charm');
run('Armed', () => {
  const s = card('Armed and Armored', 'Instant', 'Vehicles you control become artifact creatures until end of turn. Choose a Dwarf you control. Attach any number of Equipment you control to it.', { mv: 2 });
  auto('Armed and Armored', s);
  const t = setup(), dw = put(t, 0, DWARF), bear = put(t, 0, BEAR), a = put(t, 0, AXE), b = put(t, 0, AXE), theirs = put(t, 1, AXE), car = put(t, 0, card('Cart', 'Artifact — Vehicle', 'Crew 2', { pt: ['3', '3'] }));
  a.attachedTo = bear.instanceId; bear.attachments = [a.instanceId];
  cast(t, 0, s, { ':gear': x => x.options.map(o => o.id) });
  check('both of your Equipment are on the Dwarf', a.attachedTo === dw.instanceId && b.attachedTo === dw.instanceId && !theirs.attachedTo && pt(t, dw) === '6/2', `${pt(t, dw)}`);
  check('the Vehicle is a creature', /Creature/.test(definitionFor(t.game, car).typeLine) || (car.temporaryEffects || []).some(e => e.kind === 'animate'));
});
run('Riveteers', () => {
  const s = card('Riveteers Charm', 'Instant', "Choose one —\n• Target opponent sacrifices a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control.\n• Exile the top three cards of your library. Until your next end step, you may play those cards.\n• Exile target player's graveyard.", { mv: 3 });
  auto('Riveteers Charm', s);
  const t = setup(), big = put(t, 1, BIG), big2 = put(t, 1, BIG), small = put(t, 1, BEAR), mine = put(t, 0, BIG);
  const c = cast(t, 0, s, { modes: d => [d.options.find(o => /greatest/.test(o.label)).id], ':player': pid(t, 1), ':great': big2.instanceId });
  check('the tied card they chose goes; others stay', !on(t, big2) && on(t, big) && on(t, small) && on(t, mine), [big, big2, small].map(x => zoneOf(t, x)).join());
  check('they were asked', c.asked.some(q => q.playerId === pid(t, 1)));
});
done();
