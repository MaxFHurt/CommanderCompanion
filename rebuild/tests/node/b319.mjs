// Phase 14 batch 71 (agent C): card wordings in effects-b181C.js, each played through the real game.   node tests/node/b319.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(319);
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { castModes, escapeCost } from '../../src/game/casting.js';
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
  const d = scryfallToDefinition(s), id = `b319-${++uid}`;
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

const at = (t, c) => t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
const on = (t, c) => zoneOf(t, c) === 'battlefield';
const fire = (t, ev, a) => { queueTriggers(t.game, ev); return settle(t, a); };
const stock = (t, i, s, zone) => put(t, i, s, zone);
const top = (t, i, list) => list.slice().reverse().map(s => put(t, i, s, 'library')).reverse();
const ids = (d, ...cards) => cards.map(c => d.options.find(o => o.instanceId === c.instanceId || o.id === c.instanceId)?.id);
const AURA = card('Test Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { mv: 2 });
const LAND_AURA = card('Land Aura', 'Enchantment — Aura', 'Enchant land', { mv: 1 });
const AXE = card('Test Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', { mv: 1 });

section('Sorin: the destroyed cards return under your control; tokens and indestructible creatures do not');
run('Sorin', () => {
  const s = card('Sorin, Lord of Innistrad', 'Legendary Planeswalker — Sorin', '+1: Create a 1/1 black Vampire creature token with lifelink.\n−2: You get an emblem with "Creatures you control get +1/+0."\n−6: Destroy up to three target creatures and/or other planeswalkers. Return each card put into a graveyard this way to the battlefield under your control.', { loyalty: '9' });
  auto('Sorin', s);
  const t = setup(), so = put(t, 0, s), a = put(t, 1, BEAR), b = put(t, 2, BIG), hard = put(t, 1, card('Hard Thing', 'Creature — Golem', 'Indestructible', { pt: ['3', '3'], keywords: ['Indestructible'] }));
  const asked = activate(t, 0, so, /Destroy up to three/, { 'multi-target': d => ids(d, a, b, hard) });
  check('Sorin is not offered as a target', !asked.some(d => (d.options || []).some(o => o.instanceId === so.instanceId || o.id === so.instanceId)));
  check('destroyed creatures are yours now', t.P(0).deck.battlefield.some(x => x.instanceId === a.instanceId) && t.P(0).deck.battlefield.some(x => x.instanceId === b.instanceId));
  check('the indestructible one stays with its owner', t.P(1).deck.battlefield.some(x => x.instanceId === hard.instanceId));
});

section('Turtle Lair: Ninja or Turtle only');
run('Turtle Lair', () => {
  const s = card('Turtle Lair', 'Land', '{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a Ninja or Turtle spell.\n{3}, {T}: Target Ninja or Turtle can\'t be blocked this turn.');
  auto('Turtle Lair', s);
  const t = setup(2), l = put(t, 0, s), nin = put(t, 0, card('Test Ninja', 'Creature — Human Ninja', '', { pt: ['1', '1'] })), bear = put(t, 0, BEAR);
  const asked = activate(t, 0, l, /blocked/, {});
  const q = asked.find(d => d.options);
  check('only the Ninja is offered', !q || q.options.length === 1, JSON.stringify(q?.options?.map(o => o.label)));
  check('the Ninja gets the restriction', JSON.stringify(at(t, nin).temporaryEffects).includes('cant-be-blocked'), JSON.stringify(at(t, nin).temporaryEffects));
  check('the land is tapped (cost paid)', !!at(t, l).tapped);
});

section('Szat\'s Will: each opponent loses their biggest creature');
run('Szat', () => {
  const s = card("Szat's Will", 'Instant', "Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Each opponent sacrifices a creature they control with the greatest power.\n• Exile all opponents' graveyards, then create X 0/1 black Thrull creature tokens, where X is the greatest power among creature cards exiled this way.", { cost: '{4}{B}' });
  auto('Szat', s);
  const t = setup(), big = put(t, 1, BIG), small = put(t, 1, BEAR), mine = put(t, 0, BIG), b1 = put(t, 2, BEAR), b2 = put(t, 2, BEAR);
  cast(t, 0, s, { mode: d => [d.options[0].id], 'b181C-pick': d => ids(d, b2)[0] });
  check('the biggest goes', !on(t, big) && on(t, small), `${zoneOf(t, big)} ${zoneOf(t, small)}`);
  check('a tie is the opponent\'s choice', !on(t, b2) && on(t, b1), `${zoneOf(t, b1)} ${zoneOf(t, b2)}`);
  check('yours are untouched', on(t, mine));
  // batch 71 review: mode two counts the biggest creature card in their graveyards (6), not your biggest creature (2)
  const t2 = setup(), g6 = put(t2, 1, BIG, 'graveyard'), g2 = put(t2, 2, BEAR, 'graveyard'); put(t2, 0, BEAR);
  const before = t2.P(0).deck.battlefield.length;
  cast(t2, 0, s, { mode: d => [d.options[1].id] });
  check('mode two: their graveyards are exiled', zoneOf(t2, g6) === 'exile' && zoneOf(t2, g2) === 'exile', `${zoneOf(t2, g6)} ${zoneOf(t2, g2)}`);
  check('mode two: six Thrulls (the greatest power exiled)', t2.P(0).deck.battlefield.length - before === 6, String(t2.P(0).deck.battlefield.length - before));
});

section('Terra: an enchantment from the milled five');
run('Terra', () => {
  const s = card('Terra Test', 'Creature — Wizard', 'When Terra Test enters, mill five cards. Put up to one enchantment card milled this way into your hand.', { pt: ['2', '2'] });
  auto('Terra', s);
  const t = setup(2), lib = top(t, 0, [BEAR, CHARM, BIG, ROCK, BOLT, CHARM]);
  enter(t, 0, s, { 'b181C-pick': d => ids(d, lib[1])[0] });
  check('the chosen enchantment is in hand', zoneOf(t, lib[1]) === 'hand', zoneOf(t, lib[1]));
  check('the others stay milled', zoneOf(t, lib[0]) === 'graveyard' && zoneOf(t, lib[4]) === 'graveyard');
  check('the sixth card was not milled', zoneOf(t, lib[5]) !== 'graveyard', zoneOf(t, lib[5]));
});

section('Ravenous Tyrannosaurus: excess to the controller');
run('Tyrannosaurus', () => {
  const s = card('Test Rex', 'Creature — Dinosaur', 'Whenever this creature attacks, it deals damage equal to its power to up to one other target creature. Excess damage is dealt to that creature\'s controller instead.', { pt: ['6', '6'] });
  auto('Rex', s);
  const t = setup(), r = put(t, 0, s), bear = put(t, 1, BEAR); t.game.phase = 'declare-attackers';
  const l = life(t, 1);
  const asked = fire(t, { type: 'attacks', sourceId: r.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 2) }, { target: d => ids(d, bear)[0] });
  check('the bear dies', !on(t, bear), zoneOf(t, bear));
  check('4 excess to its controller', life(t, 1) === l - 4, `${life(t, 1) - l}`);
  check('it cannot target itself', !asked.some(d => (d.options || []).some(o => o.id === r.instanceId || o.instanceId === r.instanceId)));
});

section('The Balrog of Moria: may exile it, then one creature per opponent');
run('Balrog', () => {
  const s = card('The Balrog of Moria', 'Legendary Creature — Avatar Demon', 'When The Balrog of Moria dies, you may exile it. When you do, for each opponent, exile up to one target creature that player controls.', { pt: ['8', '8'] });
  auto('Balrog', s);
  for (const yes of [true, false]) {
    const t = setup(), b = put(t, 0, s), a = put(t, 1, BEAR), c = put(t, 2, BIG);
    t.edit({ kind: 'move', instanceId: b.instanceId, to: 'graveyard' });
    settle(t, { 'yes-no': yes, 'per-opponent': d => d.options[0].id });
    check(yes ? 'yes: Balrog and both creatures exiled' : 'no: nothing is exiled', yes ? zoneOf(t, b) === 'exile' && zoneOf(t, a) === 'exile' && zoneOf(t, c) === 'exile' : zoneOf(t, b) === 'graveyard' && on(t, a) && on(t, c), `${zoneOf(t, b)} ${zoneOf(t, a)} ${zoneOf(t, c)}`);
  }
});

section('Pendant of Prosperity and Braids: a card from hand');
run('Pendant', () => {
  const s = card('Pendant of Prosperity', 'Artifact', "{2}, {T}: Draw a card, then you may put a land card from your hand onto the battlefield. This artifact's owner draws a card, then that player may put a land card from their hand onto the battlefield.");
  auto('Pendant', s);
  const t = setup(2), p = put(t, 0, s), lib = top(t, 0, [LAND, LAND, BEAR]);
  activate(t, 0, p, /land/, { 'b181C-pick': d => d.options[0].id });
  check('two cards drawn, the lands put onto the battlefield', on(t, lib[0]) && on(t, lib[1]), `${zoneOf(t, lib[0])} ${zoneOf(t, lib[1])}`);
});
run('Pendant owner', () => {
  const s = card('Pendant of Prosperity', 'Artifact', "{2}, {T}: Draw a card, then you may put a land card from your hand onto the battlefield. This artifact's owner draws a card, then that player may put a land card from their hand onto the battlefield.");
  const t = setup(2), p = put(t, 1, s); // owned by player 2, controlled by player 1
  t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(p), 1); p.controllerId = pid(t, 0); t.P(0).deck.battlefield.push(p);
  const mine = top(t, 0, [LAND]), theirs = top(t, 1, [LAND]);
  activate(t, 0, p, /land/, { 'b181C-pick': d => d.options[0].id });
  check('each draws and puts their own land', t.P(0).deck.battlefield.some(x => x.instanceId === mine[0].instanceId) && t.P(1).deck.battlefield.some(x => x.instanceId === theirs[0].instanceId), `${zoneOf(t, mine[0])} ${zoneOf(t, theirs[0])}`);
});
run('Braids', () => {
  const s = card('Braids, Conjurer Adept', 'Legendary Creature — Human Wizard', "At the beginning of each player's upkeep, that player may put an artifact, creature, or land card from their hand onto the battlefield.", { pt: ['2', '2'] });
  auto('Braids', s);
  const t = setup(2); put(t, 0, s);
  const bear = put(t, 1, BEAR, 'hand'), charm = put(t, 1, CHARM, 'hand'), my = put(t, 0, BIG, 'hand');
  const asked = fire(t, { type: 'upkeep', playerId: pid(t, 1) }, { 'b181C-pick': d => d.options[0].id });
  check('the upkeep player puts their creature', t.P(1).deck.battlefield.some(x => x.instanceId === bear.instanceId), zoneOf(t, bear));
  check('an enchantment is not offered; your hand is left alone', zoneOf(t, charm) === 'hand' && zoneOf(t, my) === 'hand', JSON.stringify(asked.map(d => d.options?.length)));
});

section('Nahiri\'s Resolve: exiled now, back at your next upkeep');
run('Resolve', () => {
  const s = card("Nahiri's Resolve", 'Enchantment', "Creatures you control get +1/+0 and have haste.\nAt the beginning of your end step, exile any number of nontoken artifacts and/or creatures you control. Return those cards to the battlefield under their owner's control at the beginning of your next upkeep.");
  auto('Resolve', s);
  const t = setup(2); put(t, 0, s);
  const bear = put(t, 0, BEAR), rock = put(t, 0, ROCK), stay = put(t, 0, BIG);
  fire(t, { type: 'end-step', playerId: pid(t, 0) }, { 'b181C-pick': d => ids(d, bear, rock) });
  check('the chosen two are exiled', zoneOf(t, bear) === 'exile' && zoneOf(t, rock) === 'exile' && on(t, stay), `${zoneOf(t, bear)} ${zoneOf(t, rock)}`);
  fire(t, { type: 'upkeep', playerId: pid(t, 1) });
  check('not at the opponent\'s upkeep', zoneOf(t, bear) === 'exile');
  t.game.turnNumber += 2; t.game.activePlayerId = pid(t, 0);
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('both return at your upkeep', on(t, bear) && on(t, rock), `${zoneOf(t, bear)} ${zoneOf(t, rock)}`);
});

section('Gollum: only opponents it (by name) has dealt combat damage to');
run('Gollum', () => {
  const s = card('Gollum, Obsessed Stalker', 'Legendary Creature — Halfling Horror', 'Skulk\nAt the beginning of your end step, each opponent dealt combat damage this game by a creature named Gollum, Obsessed Stalker loses life equal to the amount of life you gained this turn.', { pt: ['1', '1'], keywords: ['Skulk'] });
  const t = setup(), g = put(t, 0, s);
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: g.instanceId, definitionId: g.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 1 }); settle(t);
  t.game.gainedLifeTurn = { [pid(t, 0)]: { turn: t.game.turnNumber, n: 3 } };
  const a = life(t, 1), b = life(t, 2), me = life(t, 0);
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('the hit opponent loses 3', life(t, 1) === a - 3, `${life(t, 1) - a}`);
  check('others and you lose nothing', life(t, 2) === b && life(t, 0) === me);
});

section('Aang: transforms at the next upkeep, once');
run('Aang', () => {
  const s = { ...card('Aang, at the Crossroads // Aang, Destined Savior', 'Legendary Creature — Human // Legendary Creature — Avatar'), layout: 'transform', card_faces: [{ name: 'Aang, at the Crossroads', type_line: 'Legendary Creature — Human', oracle_text: 'When another creature you control leaves the battlefield, transform Aang at the beginning of the next upkeep.', power: '2', toughness: '2', mana_cost: '' }, { name: 'Aang, Destined Savior', type_line: 'Legendary Creature — Avatar', oracle_text: 'Flying', power: '4', toughness: '4', mana_cost: '' }] };
  const t = setup(2), a = put(t, 0, s), b1 = put(t, 0, BEAR), b2 = put(t, 0, BEAR);
  for (const b of [b1, b2]) { t.edit({ kind: 'move', instanceId: b.instanceId, to: 'graveyard' }); settle(t); }
  check('not transformed yet', !Number(at(t, a).activeFaceIndex || 0));
  t.game.turnNumber += 1;
  fire(t, { type: 'upkeep', playerId: pid(t, 1) });
  check('transformed once by two departures', Number(at(t, a).activeFaceIndex) === 1, `${at(t, a).activeFaceIndex}`);
});

section('Outrageous Robbery');
run('Robbery', () => {
  const s = card('Outrageous Robbery', 'Instant', 'Target opponent exiles the top X cards of their library face down. You may look at and play those cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any type to cast it.', { cost: '{X}{B}{B}' });
  auto('Robbery', s);
  const t = setup(2), lib = top(t, 1, [BEAR, BOLT, BIG]);
  cast(t, 0, s, { number: 2, X: 2, x: 2 });
  check('X cards exiled, no more', zoneOf(t, lib[0]) === 'exile' && zoneOf(t, lib[1]) === 'exile' && zoneOf(t, lib[2]) !== 'exile', lib.map(c => zoneOf(t, c)).join());
  const x = t.game.players.flatMap(p => p.deck.exile).find(c => c.instanceId === lib[0].instanceId), q = x?.playPermission;
  check('you may play it, for good, with mana of any type', q?.playerId === pid(t, 0) && q.until === 'forever' && q.anyMana === true && !q.castOnly && !q.free, JSON.stringify(q));
});

section('Zara: look at the hand, attack with their creature, return it');
run('Zara', () => {
  const s = card('Zara, Renegade Recruiter', 'Legendary Creature — Human Pirate', "Flying\nWhenever Zara attacks, look at defending player's hand. You may put a creature card from it onto the battlefield under your control tapped and attacking that player or a planeswalker they control. Return that creature to its owner's hand at the beginning of the next end step.", { pt: ['4', '3'], keywords: ['Flying'] });
  auto('Zara', s);
  const t = setup(2), z = put(t, 0, s), bear = put(t, 1, BEAR, 'hand'), bolt = put(t, 1, BOLT, 'hand');
  t.do(0, { type: 'next-phase' }); settle(t);
  t.do(0, { type: 'attack', attacks: [{ instanceId: z.instanceId, defenderId: pid(t, 1) }] });
  const asked = settle(t, { 'b181C-pick': d => d.options[0].id });
  check('yours, tapped', !!at(t, bear) && !!at(t, bear)?.tapped, zoneOf(t, bear));
  check('attacking', (t.game.combatState?.attackers || []).some(x => x.instanceId === bear.instanceId));
  check('only the creature card could be taken', asked.filter(d => d.key.includes('b181C-pick')).every(d => d.options.length === 1));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('back in its owner\'s hand', t.P(1).deck.hand.some(c => c.instanceId === bear.instanceId), zoneOf(t, bear));
});

section('Grave Betrayal and Faerie Artisans');
run('Betrayal', () => {
  const s = card('Grave Betrayal', 'Enchantment', "Whenever a creature you don't control dies, return it to the battlefield under your control with an additional +1/+1 counter on it at the beginning of the next end step. That creature is a black Zombie in addition to its other colors and types.");
  auto('Betrayal', s);
  const t = setup(2); put(t, 0, s); const bear = put(t, 1, BEAR), mine = put(t, 0, BEAR);
  for (const c of [bear, mine]) { t.edit({ kind: 'move', instanceId: c.instanceId, to: 'graveyard' }); settle(t); }
  check('not back yet', zoneOf(t, bear) === 'graveyard');
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('yours with a counter', !!at(t, bear) && at(t, bear)?.counters?.['+1/+1'] === 1, `${zoneOf(t, bear)} ${JSON.stringify(at(t, bear)?.counters)}`);
  check('a Zombie too', at(t, bear) && /Zombie/.test(D(t, at(t, bear)).typeLine) && /Bear/.test(D(t, at(t, bear)).typeLine), at(t, bear) && D(t, at(t, bear)).typeLine);
  check('your own creature is not returned', zoneOf(t, mine) === 'graveyard');
});
run('Artisans', () => {
  const s = card('Faerie Artisans', 'Creature — Faerie Artificer', "Flying\nWhenever a nontoken creature an opponent controls enters, create a token that's a copy of that creature except it's an artifact in addition to its other types. Then exile all other tokens created with this creature.", { pt: ['2', '2'], keywords: ['Flying'] });
  auto('Artisans', s);
  const t = setup(2); put(t, 0, s);
  enter(t, 1, BEAR);
  const first = tokens(t, 0)[0];
  check('an artifact creature copy', first && /Artifact/.test(D(t, first).typeLine) && /Creature/.test(D(t, first).typeLine) && D(t, first).name === 'Test Bear', first && D(t, first).typeLine);
  enter(t, 1, BIG);
  check('the newer copy replaces the older', tokens(t, 0).length === 1 && D(t, tokens(t, 0)[0]).name === 'Test Giant', tokens(t, 0).map(c => D(t, c).name).join());
});

section('Squee: attack token, and casting from the graveyard by exiling four');
run('Squee', () => {
  const s = card('Squee, Dubious Monarch', 'Legendary Creature — Goblin Noble', "Haste\nWhenever Squee attacks, create a 1/1 red Goblin creature token that's tapped and attacking.\nYou may cast this card from your graveyard by paying {3}{R} and exiling four other cards from your graveyard rather than paying its mana cost.", { pt: ['2', '2'], cost: '{2}{R}', keywords: ['Haste'], mv: 3 });
  auto('Squee', s);
  const e = escapeCost(s.oracle_text); check('cost read', e?.cost === '{3}{R}' && e.exile === 4, JSON.stringify(e));
  const t = setup(2), sq = put(t, 0, s, 'graveyard'); for (let i = 0; i < 3; i++) put(t, 0, BOLT, 'graveyard');
  const modes = () => { const c = t.P(0).deck.graveyard.find(x => x.instanceId === sq.instanceId); return castModes(t.game, t.P(0), c, D(t, c)); };
  check('three other cards: not castable', !modes().some(m => m.id === 'escape'), JSON.stringify(modes()));
  put(t, 0, BOLT, 'graveyard');
  check('four other cards: castable', modes().some(m => m.id === 'escape' && m.cost === '{3}{R}' && m.escapeExile === 4), JSON.stringify(modes()));
});

section('Danitha: an Aura or Equipment attached to her');
run('Danitha', () => {
  const s = card("Danitha, Benalia's Hope", 'Legendary Creature — Human Knight', "First strike, vigilance, lifelink\nWhen Danitha enters, you may put an Aura or Equipment card from your hand or graveyard onto the battlefield attached to Danitha.", { pt: ['4', '4'] });
  auto('Danitha', s);
  for (const [what, zone] of [[AURA, 'graveyard'], [AXE, 'hand']]) {
    const t = setup(2), x = put(t, 0, what, zone), no = put(t, 0, LAND_AURA, 'hand');
    const d = enter(t, 0, s, { 'b181C-pick': q => q.options[0].id });
    check(`${what.name} from ${zone} is attached`, at(t, x)?.attachedTo === d.instanceId, `${zoneOf(t, x)} ${at(t, x)?.attachedTo}`);
    check('an Enchant land Aura is not offered', d.asked.filter(q => q.key.includes('b181C-pick')).every(q => q.options.length === 1) && zoneOf(t, no) === 'hand');
  }
});

section('Barrensteppe Siege and Kaito\'s emblem');
run('Barrensteppe', () => {
  const s = card('Barrensteppe Siege', 'Enchantment', 'As this enchantment enters, choose Abzan or Mardu.\n• Abzan — At the beginning of your end step, put a +1/+1 counter on each creature you control.\n• Mardu — At the beginning of your end step, if a creature died under your control this turn, each opponent sacrifices a creature of their choice.');
  auto('Barrensteppe', s);
  for (const died of [true, false]) {
    const t = setup(2), foe = put(t, 1, BEAR), mine = put(t, 0, BEAR);
    enter(t, 0, s, { anchor: 'Mardu' });
    if (died) { t.edit({ kind: 'move', instanceId: mine.instanceId, to: 'graveyard' }); settle(t); }
    fire(t, { type: 'end-step', playerId: pid(t, 0) });
    check(died ? 'Mardu with a death: opponent sacrifices' : 'no death: nothing', on(t, foe) === !died, `${zoneOf(t, foe)}`);
  }
});
run('Kaito', () => {
  const s = card('Kaito Test', 'Legendary Planeswalker — Kaito', '+1: You get an emblem with "Ninjas you control get +1/+1."', { loyalty: '4' });
  auto('Kaito emblem', s);
  const t = setup(2), k = put(t, 0, s), n = put(t, 0, card('Test Ninja', 'Creature — Human Ninja', '', { pt: ['1', '1'] })), bear = put(t, 0, BEAR);
  activate(t, 0, k, /emblem/, {});
  check('Ninja pumped, Bear not', pt(t, at(t, n)) === '2/2' && pt(t, at(t, bear)) === '2/2', `${pt(t, at(t, n))} ${pt(t, at(t, bear))}`);
});

done();
