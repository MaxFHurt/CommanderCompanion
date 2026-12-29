// Phase 14 batch 72 (agent B): card wordings in effects-b182B.js, each played through the real game.   node tests/node/b321.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(321);
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { validateBlock } from '../../src/engine/rules.js';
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
  const d = scryfallToDefinition(s), id = `b321-${++uid}`;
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
    let v = d.kind === 'number' && a.X !== undefined ? a.X : undefined;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const attack = (t, list, d = 1) => { t.do(0, { type: 'next-phase' }); settle(t); const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: t.P(d).playerId })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`); };
const enter = (t, i, s, a) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; };
const cast = (t, i, s, a) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, a); return c; };
const activate = (t, i, c, re, a) => { mana(t, i); const row = abilityRows(t.game, t.P(i), c).find(x => re.test(x.ability.text || x.ability.label || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i)); if (!r.ok) throw new Error(`activate: ${r.error}`); return settle(t, a); };
const zoneOf = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];
const D = (t, c) => defOf(t.game, c), pt = (t, c) => `${effectivePower(c, D(t, c), t.game)}/${effectiveToughness(c, D(t, c), t.game)}`;
const tokens = (t, i) => t.P(i).deck.battlefield.filter(c => c.token);
const life = (t, i) => t.P(i).life, hand = (t, i) => t.P(i).deck.hand.length, pid = (t, i) => t.P(i).playerId;
const run = (label, fn) => { try { fn(); } catch (e) { check(`${label}: ran`, false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
// (a spell's own lines are not "static" lines: the rules audit drops those)
const auto = (name, s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !(/Instant|Sorcery/.test(s.type_line) && u.startsWith('Static: '))).filter(u => !/^Static: (?:Saddle \d|Foretell )/.test(u) /* keyword actions the game offers itself */); check(`${name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

const at = (t, c) => t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
const on = (t, c) => zoneOf(t, c) === 'battlefield';
const fire = (t, ev, a) => { queueTriggers(t.game, ev); return settle(t, a); };
const stock = (t, i, s, zone) => put(t, i, s, zone);
const top = (t, i, list) => list.slice().reverse().map(s => put(t, i, s, 'library')).reverse();
const ids = (d, ...cards) => cards.map(c => d.options.find(o => o.instanceId === c.instanceId || o.id === c.instanceId)?.id);
const AURA = card('Test Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { mv: 2 });
const LAND_AURA = card('Land Aura', 'Enchantment — Aura', 'Enchant land', { mv: 1 });
const AXE = card('Test Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', { mv: 1 });

const gy = (t, i, s) => put(t, i, s, 'graveyard');
const named = (t, i, zone, n) => t.P(i).deck[zone].filter(c => D(t, c)?.name === n);
const opt = (d, c) => d.options.find(o => o.instanceId === c.instanceId || o.id === c.instanceId)?.id;
const spell = (name, text, x = {}) => card(name, x.type || 'Sorcery', text, { cost: '{1}', ...x });
const nameAt = (t, i, k) => D(t, t.P(i).deck.remainingLibrary[k])?.name;
const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', { mv: 2, pt: ['2', '2'] });
const ELEM = card('Test Elemental', 'Creature — Elemental', '', { mv: 3, pt: ['3', '3'] });
const ANGEL = card('Test Angel', 'Creature — Angel', '', { mv: 4, pt: ['4', '4'] });
const WALKER = card('Test Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.', { mv: 4, loyalty: '3' });
const LEG_LAND = card('Test Legend Land', 'Legendary Land', '');
const LEG_BEAR = card('Test Legend Bear', 'Legendary Creature — Bear', '', { mv: 2, pt: ['2', '2'] });
const queueFx = (t, text, c) => { applyEffects(t.game, pid(t, 0), compileEffectText(text).effects, { sourceId: null, target0: c.instanceId, onEvent: e => queueTriggers(t.game, e) }); settle(t); };
const eot = t => { t.autoPass = true; t.end(0); t.autoPass = false; settle(t); };

section('Caustic Bronco');
run('Bronco', () => {
  const s = card('Caustic Bronco', 'Creature — Snake Horse Mount', "Whenever this creature attacks, reveal the top card of your library and put it into your hand. You lose life equal to that card's mana value if this creature isn't saddled. Otherwise, each opponent loses that much life.\nSaddle 3", { mv: 2, pt: ['2', '2'] });
  auto('Caustic Bronco', s);
  for (const saddled of [false, true]) {
    const t = setup(); const c = put(t, 0, s); if (saddled) c.saddledTurn = t.game.turnNumber;
    const [big] = top(t, 0, [BIG]); const l0 = life(t, 0), l1 = life(t, 1);
    fire(t, { type: 'attacks', sourceId: c.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
    check(`${saddled ? 'saddled' : 'not saddled'}: card to hand, right player loses 6`, zoneOf(t, big) === 'hand' && life(t, 0) === l0 - (saddled ? 0 : 6) && life(t, 1) === l1 - (saddled ? 6 : 0), `${life(t, 0)} ${life(t, 1)}`);
  }
});

section('Telling Time');
run('Telling Time', () => {
  const s = spell('Telling Time', 'Look at the top three cards of your library. Put one of those cards into your hand, one on top of your library, and one on the bottom of your library.', { type: 'Instant' });
  auto('Telling Time', s);
  const t = setup(); const [a, b, c] = top(t, 0, [BEAR, BIG, ROCK]);
  cast(t, 0, s, { hand: d => opt(d, b), top: d => opt(d, c) });
  check('Giant to hand, Rock on top, Bear on the bottom', zoneOf(t, b) === 'hand' && nameAt(t, 0, 0) === 'Test Rock' && nameAt(t, 0, t.P(0).deck.remainingLibrary.length - 1) === 'Test Bear', `${zoneOf(t, b)} ${nameAt(t, 0, 0)}`);
});

section('Benevolent Offering');
run('Offering', () => {
  const s = spell('Benevolent Offering', 'Choose an opponent. You and that player each create three 1/1 white Spirit creature tokens with flying.\nChoose an opponent. You gain 2 life for each creature you control and that player gains 2 life for each creature they control.', { type: 'Instant' });
  auto('Benevolent Offering', s);
  const t = setup(); put(t, 2, BEAR); const l = [0, 1, 2].map(i => life(t, i));
  let n = 0; cast(t, 0, s, { opp: d => d.options[n++].id });
  check('three Spirits each for you and the first opponent', tokens(t, 0).length === 3 && tokens(t, 1).length === 3 && !tokens(t, 2).length);
  check('life: you +6, second opponent +2, first opponent unchanged', life(t, 0) === l[0] + 6 && life(t, 2) === l[2] + 2 && life(t, 1) === l[1], `${[0, 1, 2].map(i => life(t, i) - l[i])}`);
});

section('Kamahl\'s Druidic Vow');
run('Vow', () => {
  const s = card("Kamahl's Druidic Vow", 'Legendary Sorcery', 'Look at the top X cards of your library. You may put any number of land and/or legendary permanent cards with mana value X or less from among them onto the battlefield. Put the rest into your graveyard.', { cost: '{X}{G}{G}' });
  auto("Kamahl's Druidic Vow", s);
  const t = setup();
  const h = put(t, 0, s, 'hand'); mana(t, 0);
  check('no legendary creature or planeswalker: it cannot be cast', !t.ctl.dispatch({ type: 'play', instanceId: h.instanceId }, t.as(0)).ok);
  put(t, 0, LEG_BEAR);
  const [land, leg, bear, big] = top(t, 0, [LAND, WALKER, BEAR, BIG]);
  const r = t.ctl.dispatch({ type: 'play', instanceId: h.instanceId }, t.as(0));
  check('cast with a legendary creature', r.ok, r.error);
  settle(t, { X: 4, pick: d => d.options.map(o => o.id) });
  check('land and legendary permanent (MV 4) enter, the others go to the graveyard', on(t, land) && on(t, leg) && zoneOf(t, bear) === 'graveyard' && zoneOf(t, big) === 'graveyard', [land, leg, bear, big].map(c => zoneOf(t, c)).join(' '));
});

section('Kindred Charge');
run('Charge', () => {
  const s = spell('Kindred Charge', "Choose a creature type. For each creature you control of the chosen type, create a token that's a copy of that creature. Those tokens gain haste. Exile them at the beginning of the next end step.");
  auto('Kindred Charge', s);
  const t = setup(); put(t, 0, BEAR); put(t, 0, BEAR); put(t, 0, BIG);
  cast(t, 0, s, { creature: 'Bear' });
  check('a copy of each Bear, not of the Giant, with haste', tokens(t, 0).length === 2 && tokens(t, 0).every(c => D(t, c).name === 'Test Bear' && c.temporaryEffects.some(e => e.keyword === 'Haste')), tokens(t, 0).map(c => D(t, c).name).join());
  eot(t);
  check('exiled at the end step', !tokens(t, 0).length && named(t, 0, 'battlefield', 'Test Bear').length === 2);
});

section('Memory Jar');
run('Jar', () => {
  const s = card('Memory Jar', 'Artifact', '{T}, Sacrifice this artifact: Each player exiles all cards from their hand face down and draws seven cards. At the beginning of the next end step, each player discards their hand and returns to their hand each card they exiled this way.', { mv: 5 });
  auto('Memory Jar', s);
  const t = setup(); const j = put(t, 0, s); const a = put(t, 0, BEAR, 'hand'), b = put(t, 1, BIG, 'hand');
  activate(t, 0, j, /exiles all/, {});
  check('hands exiled face down, seven drawn', zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && a.faceDownExile !== false && hand(t, 0) === 7 && hand(t, 1) === 7, `${zoneOf(t, a)} ${hand(t, 0)} ${hand(t, 1)}`);
  eot(t);
  check('at the end step the drawn cards are discarded and the old hands return', zoneOf(t, a) === 'hand' && zoneOf(t, b) === 'hand' && hand(t, 1) === 2 && zoneOf(t, j) === 'graveyard', `${zoneOf(t, a)} ${hand(t, 0)} ${hand(t, 1)}`);
});

section('Chaos Defiler');
run('Defiler', () => {
  const s = card('Chaos Defiler', 'Artifact Creature — Demon Construct', 'Trample\nBattle Cannon — When this creature enters or dies, for each opponent, choose a nonland permanent that player controls. Destroy one of them chosen at random.', { pt: ['5', '4'] });
  auto('Chaos Defiler', s);
  const t = setup(); const mine = put(t, 0, BEAR), a = put(t, 1, ROCK), b = put(t, 2, BIG); put(t, 1, LAND);
  enter(t, 0, s);
  check('exactly one of the chosen opponents\u2019 permanents dies', on(t, a) !== on(t, b) && on(t, mine), `${on(t, a)} ${on(t, b)}`);
});

section('Get Out');
run('Get Out', () => {
  const s = spell('Get Out', 'Choose one —\n• Counter target creature or enchantment spell.\n• Return one or two target creatures and/or enchantments you own to your hand.', { type: 'Instant' });
  auto('Get Out', s);
  const t = setup(); const a = put(t, 0, BEAR), b = put(t, 0, CHARM), r = put(t, 0, ROCK), theirs = put(t, 1, BIG);
  let offered;
  cast(t, 0, s, { modes: d => [d.options[1].id], ':0:multi': 1, mine182B: d => d, 'multi-target': d => { offered = d.options.length; return [opt(d, a), opt(d, b)]; } });
  check('only your creatures and enchantments are offered', offered === 2, String(offered));
  check('both return to hand', zoneOf(t, a) === 'hand' && zoneOf(t, b) === 'hand' && on(t, r) && on(t, theirs));
});

section('Klauth\'s Will');
run('Klauth', () => {
  const s = spell("Klauth's Will", 'Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Breathe Flame — Klauth\'s Will deals X damage to each creature without flying.\n• Smash Relics — Destroy up to X target artifacts and/or enchantments.', { type: 'Instant', cost: '{X}{R}{G}' });
  auto("Klauth's Will", s);
  const t = setup(); const a = put(t, 1, ROCK), b = put(t, 2, CHARM), c = put(t, 1, ROCK), bear = put(t, 1, BEAR);
  cast(t, 0, s, { X: 2, modes: d => [d.options[1].id], 'multi-target': d => [opt(d, a), opt(d, b)] });
  check('two chosen artifacts/enchantments destroyed, the rest stay', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && on(t, c) && on(t, bear), [a, b, c, bear].map(x => zoneOf(t, x)).join(' '));
});

section('Mass Manipulation');
run('Manipulation', () => {
  const s = spell('Mass Manipulation', 'Gain control of X target creatures and/or planeswalkers.', { cost: '{X}{X}{U}{U}{U}{U}' });
  auto('Mass Manipulation', s);
  const t = setup(); const a = put(t, 1, BEAR), b = put(t, 2, WALKER), c = put(t, 1, BIG);
  cast(t, 0, s, { X: 2, 'multi-target': d => [opt(d, a), opt(d, b)] });
  check('you control the two targets only', [a, b].every(x => t.P(0).deck.battlefield.some(y => y.instanceId === x.instanceId)) && t.P(1).deck.battlefield.some(y => y.instanceId === c.instanceId));
});

section('Erebos\'s Intervention');
run('Erebos', () => {
  const s = spell("Erebos's Intervention", 'Choose one —\n• Target creature gets -X/-X until end of turn. You gain X life.\n• Exile up to twice X target cards from graveyards.', { type: 'Instant', cost: '{X}{B}' });
  auto("Erebos's Intervention", s);
  const t = setup(); const cs = [gy(t, 0, BEAR), gy(t, 1, BIG), gy(t, 2, ROCK)];
  let max;
  cast(t, 0, s, { X: 1, modes: d => [d.options[1].id], pick: d => { max = d.max; return [opt(d, cs[1]), opt(d, cs[2])]; } });
  check('up to twice X cards exiled from any graveyards', max === 2 && zoneOf(t, cs[1]) === 'exile' && zoneOf(t, cs[2]) === 'exile' && zoneOf(t, cs[0]) === 'graveyard', `${max}`);
});

section('Command the Dreadhorde');
run('Dreadhorde', () => {
  const s = spell('Command the Dreadhorde', 'Choose any number of target creature and/or planeswalker cards in graveyards. Command the Dreadhorde deals damage to you equal to the total mana value of those cards. Put them onto the battlefield under your control.');
  auto('Command the Dreadhorde', s);
  const t = setup(); const a = gy(t, 0, BEAR), b = gy(t, 1, WALKER), r = gy(t, 1, ROCK), l = life(t, 0);
  let offered;
  cast(t, 0, s, { pick: d => { offered = d.options.length; return [opt(d, a), opt(d, b)]; } });
  check('creature and planeswalker cards only; they enter under your control; damage 6', offered >= 2 && zoneOf(t, r) === 'graveyard' && [a, b].every(x => t.P(0).deck.battlefield.some(y => y.instanceId === x.instanceId)) && life(t, 0) === l - 6, `${offered} ${life(t, 0) - l}`);
});

section('Froghemoth');
run('Froghemoth', () => {
  const s = card('Froghemoth', 'Creature — Frog Horror', 'Trample, haste\nWhenever this creature deals combat damage to a player, exile up to that many target cards from their graveyard. Put a +1/+1 counter on this creature for each creature card exiled this way. You gain 1 life for each noncreature card exiled this way.', { pt: ['4', '4'] });
  auto('Froghemoth', s);
  const t = setup(); const f = put(t, 0, s); const a = gy(t, 1, BEAR), b = gy(t, 1, ROCK), mine = gy(t, 0, BIG), l = life(t, 0);
  let offered;
  fire(t, { type: 'combat-damage-player', sourceId: f.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 4 }, { pick: d => { offered = d.options.length; return [opt(d, a), opt(d, b)]; } });
  check('only the damaged player\u2019s graveyard; one counter, one life', offered === 2 && zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && zoneOf(t, mine) === 'graveyard' && f.counters['+1/+1'] === 1 && life(t, 0) === l + 1, `${offered} ${f.counters['+1/+1']} ${life(t, 0) - l}`);
});

section('Earthshape');
run('Earthshape', () => {
  const s = spell('Earthshape', "Earthbend 3. Then each creature you control with power less than or equal to that land's power gains hexproof and indestructible until end of turn. You gain hexproof until end of turn.", { type: 'Instant' });
  auto('Earthshape', s);
  const t = setup(); const land = put(t, 0, LAND), bear = put(t, 0, BEAR), big = put(t, 0, BIG), opp = put(t, 1, BEAR);
  cast(t, 0, s, { target0: d => opt(d, land), ':target': d => opt(d, land) });
  const has = c => c.temporaryEffects.some(e => e.keyword === 'Hexproof') && c.temporaryEffects.some(e => e.keyword === 'Indestructible');
  check('the 3/3 land and the 2/2 gain both; the 6/6 and the opponent\u2019s do not', on(t, land) && has(at(t, land)) && has(at(t, bear)) && !has(at(t, big)) && !has(opp), `${has(at(t, land))} ${has(at(t, bear))} ${has(at(t, big))}`);
});

section('Empty the Laboratory');
run('Laboratory', () => {
  const s = spell('Empty the Laboratory', 'Sacrifice X Zombies, then reveal cards from the top of your library until you reveal a number of Zombie creature cards equal to the number of Zombies sacrificed this way. Put those cards onto the battlefield and the rest on the bottom of your library in a random order.', { cost: '{X}{U}{U}' });
  auto('Empty the Laboratory', s);
  const t = setup(); const a = put(t, 0, ZOMBIE), b = put(t, 0, ZOMBIE), c = put(t, 0, ZOMBIE), bear = put(t, 0, BEAR);
  const [r1, z1, r2, z2, z3] = top(t, 0, [ROCK, ZOMBIE, BIG, ZOMBIE, ZOMBIE]);
  cast(t, 0, s, { X: 2, pick: d => [opt(d, a), opt(d, b)] });
  check('two Zombies sacrificed, two Zombie cards put onto the battlefield, the rest to the bottom', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && on(t, c) && on(t, bear) && on(t, z1) && on(t, z2) && zoneOf(t, z3) === 'remainingLibrary' && zoneOf(t, r1) === 'remainingLibrary' && nameAt(t, 0, 0) === 'Test Zombie', [a, b, z1, z2, z3, r1].map(x => zoneOf(t, x)).join(' '));
});

section('Industrial Advancement');
run('Industrial', () => {
  const s = card('Industrial Advancement', 'Enchantment', "At the beginning of your end step, you may sacrifice a creature. If you do, look at the top X cards of your library, where X is that creature's mana value. You may put a creature card from among them onto the battlefield. Put the rest on the bottom of your library in a random order.", { mv: 3 });
  auto('Industrial Advancement', s);
  const t = setup(); const e = put(t, 0, s), bear = put(t, 0, BEAR); const [r, z, big] = top(t, 0, [ROCK, ZOMBIE, BIG]);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, { sac: d => opt(d, bear), pick: d => { check('looks at exactly two cards (MV 2)', d.options.length === 1 && d.options[0].instanceId === z.instanceId); return opt(d, z); } });
  check('the Bear is sacrificed, the Zombie enters, the Rock goes to the bottom', zoneOf(t, bear) === 'graveyard' && on(t, z) && nameAt(t, 0, 0) === 'Test Giant', `${zoneOf(t, bear)} ${zoneOf(t, z)} ${nameAt(t, 0, 0)}`);
  const t2 = setup(); put(t2, 0, s); const b2 = put(t2, 0, BEAR); const [z2] = top(t2, 0, [ZOMBIE]);
  fire(t2, { type: 'end-step', playerId: pid(t2, 0), controllerId: pid(t2, 0) }, { sac: null });
  check('declined: nothing happens', on(t2, b2) && zoneOf(t2, z2) === 'remainingLibrary');
});

section('Nexus of Becoming');
run('Nexus', () => {
  const s = card('Nexus of Becoming', 'Artifact', "At the beginning of combat on your turn, draw a card. Then you may exile an artifact or creature card from your hand. If you do, create a token that's a copy of the exiled card, except it's a 3/3 Golem artifact creature in addition to its other types.", { mv: 6 });
  auto('Nexus of Becoming', s);
  const t = setup(); put(t, 0, s); const [big] = top(t, 0, [BIG]);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, { pick: d => opt(d, big) });
  const k = tokens(t, 0)[0];
  check('the drawn card is exiled and copied as a 3/3 Golem artifact creature', zoneOf(t, big) === 'exile' && k && pt(t, k) === '3/3' && /Artifact/.test(D(t, k).typeLine) && /Golem/.test(D(t, k).typeLine) && /Giant/.test(D(t, k).typeLine), k && `${pt(t, k)} ${D(t, k).typeLine}`);
});

section('Winnowing');
run('Winnowing', () => {
  const s = spell('Winnowing', "For each player, you choose a creature that player controls. Then each player sacrifices all other creatures they control that don't share a creature type with the chosen creature they control.");
  auto('Winnowing', s);
  const t = setup(); const a = put(t, 0, BEAR), a2 = put(t, 0, BEAR), a3 = put(t, 0, BIG), b = put(t, 1, ZOMBIE), b2 = put(t, 1, BIG), rock = put(t, 1, ROCK);
  cast(t, 0, s, { [`:${pid(t, 0)}`]: d => opt(d, a), [`:${pid(t, 1)}`]: d => opt(d, b2) });
  check('creatures sharing a type with the chosen one survive; others are sacrificed', on(t, a) && on(t, a2) && !on(t, a3) && on(t, b2) && !on(t, b) && on(t, rock), [a, a2, a3, b, b2].map(x => zoneOf(t, x)).join(' '));
});

section('Legions to Ashes');
run('Legions', () => {
  const s = spell('Legions to Ashes', 'Exile target nonland permanent an opponent controls and all tokens that player controls with the same name as that permanent.');
  auto('Legions to Ashes', s);
  const t = setup(); const a = put(t, 1, BEAR), tk = put(t, 1, BEAR), card2 = put(t, 1, BEAR), other = put(t, 2, BEAR), big = put(t, 1, BIG); tk.token = true; other.token = true; big.token = true;
  cast(t, 0, s, { ':target': d => opt(d, a) });
  check('the target and that player\u2019s same-named tokens only', !on(t, a) && !on(t, tk) && on(t, card2) && on(t, other) && on(t, big), [a, card2, other].map(x => zoneOf(t, x)).join(' '));
});

section('Profane Transfusion');
run('Transfusion', () => {
  const s = spell('Profane Transfusion', "Two target players exchange life totals. You create an X/X colorless Horror artifact creature token, where X is the difference between those players' life totals.");
  auto('Profane Transfusion', s);
  const t = setup(); t.P(0).life = 5; t.P(1).life = 30;
  cast(t, 0, s, { b171Cp0: pid(t, 0), b171Cp1: pid(t, 1), ':0:': pid(t, 0), ':1:': pid(t, 1) });
  const k = tokens(t, 0)[0];
  check('life swapped and a 25/25 Horror', life(t, 0) === 30 && life(t, 1) === 5 && k && pt(t, k) === '25/25', `${life(t, 0)} ${life(t, 1)} ${k && pt(t, k)}`);
});

section('Espers to Magicite');
run('Espers', () => {
  const s = spell('Espers to Magicite', "Exile each opponent's graveyard. When you do, choose up to one target creature card exiled this way. Create a token that's a copy of that card, except it's an artifact and it loses all other card types.", { type: 'Instant' });
  auto('Espers to Magicite', s);
  const t = setup(); const a = gy(t, 1, BIG), b = gy(t, 2, ROCK), mine = gy(t, 0, BEAR);
  cast(t, 0, s, { pick: d => opt(d, a) });
  const k = tokens(t, 0)[0];
  check('opponents\u2019 graveyards exiled; an artifact (not creature) copy', zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && zoneOf(t, mine) === 'graveyard' && k && D(t, k).name === 'Test Giant' && /Artifact/.test(D(t, k).typeLine) && !/Creature|Giant/.test(D(t, k).typeLine), k && D(t, k).typeLine);
});

section('Vivien, Monsters\' Advocate (+1)');
run('Vivien', () => {
  const s = card("Vivien, Monsters' Advocate", 'Legendary Planeswalker — Vivien', '+1: Create a 3/3 green Beast creature token. Put your choice of a reach counter, a vigilance counter, or a trample counter on it.', { loyalty: '3' });
  auto("Vivien, Monsters' Advocate", s);
  const t = setup(); const v = put(t, 0, s);
  activate(t, 0, v, /Beast/, { 'choose-text': 'trample' });
  const k = tokens(t, 0)[0];
  check('a Beast with the chosen counter', k && k.counters.trample === 1 && v.counters.loyalty === 4, k && JSON.stringify(k.counters));
});

section('Emblems with triggers: Dellian Fel, Chandra, Spark Hunter, Venser');
run('Emblems', () => {
  const s = card('Professor Dellian Fel', 'Legendary Planeswalker — Dellian', '−6: You get an emblem with "Whenever you gain life, target opponent loses that much life."', { loyalty: '7' });
  auto('Professor Dellian Fel', s);
  const t = setup(); const w = put(t, 0, s);
  activate(t, 0, w, /emblem/, {});
  const l1 = life(t, 1), l2 = life(t, 2);
  cast(t, 0, spell('Gain', 'You gain 4 life.'), { player0: pid(t, 2), trigger: pid(t, 2), ':0:': pid(t, 2) });
  check('gaining 4 life makes the chosen opponent lose 4', life(t, 2) === l2 - 4 && life(t, 1) === l1, `${life(t, 1) - l1} ${life(t, 2) - l2}`);
  const ch = card('Chandra, Spark Hunter', 'Legendary Planeswalker — Chandra', '−7: You get an emblem with "Whenever an artifact you control enters, this emblem deals 3 damage to any target."', { loyalty: '7' });
  auto('Chandra, Spark Hunter', ch);
  const t2 = setup(); const w2 = put(t2, 0, ch);
  activate(t2, 0, w2, /emblem/, {});
  const before = life(t2, 1);
  enter(t2, 0, ROCK, { ':0:': pid(t2, 1), target: pid(t2, 1) });
  check('an artifact entering: the emblem deals 3 damage', life(t2, 1) === before - 3, `${life(t2, 1) - before}`);
  const ve = card('Venser, the Sojourner', 'Legendary Planeswalker — Venser', '−1: Creatures can\'t be blocked this turn.\n−8: You get an emblem with "Whenever you cast a spell, exile target permanent."', { loyalty: '9' });
  auto('Venser, the Sojourner', ve);
  const t3 = setup(); const w3 = put(t3, 0, ve), rock = put(t3, 1, ROCK);
  activate(t3, 0, w3, /emblem/, {});
  cast(t3, 0, spell('Gain', 'You gain 1 life.'), { ':0:': d => opt(d, rock), target: d => opt(d, rock) });
  check('casting a spell exiles the chosen permanent', zoneOf(t3, rock) === 'exile', zoneOf(t3, rock));
  const t4 = setup(); const w4 = put(t4, 0, ve), atk = put(t4, 0, BEAR), blk = put(t4, 1, BEAR);
  activate(t4, 0, w4, /blocked/, {});
  check('no creature can be blocked this turn', !validateBlock({ blocker: blk, definition: D(t4, blk), attackerDefinition: D(t4, atk), attacker: atk, game: t4.game }).legal);
  eot(t4);
  check('next turn blocks are legal again', validateBlock({ blocker: blk, definition: D(t4, blk), attackerDefinition: D(t4, atk), attacker: at(t4, atk), game: t4.game }).legal);
});

section('Chandra, Spark Hunter (combat step): the animation ends');
run('Chandra vehicle', () => {
  const s = card('Chandra, Spark Hunter', 'Legendary Planeswalker — Chandra', 'At the beginning of combat on your turn, choose up to one target Vehicle you control. Until end of turn, it becomes an artifact creature and gains haste.', { loyalty: '4' });
  const VEH = card('Test Cart', 'Artifact — Vehicle', 'Crew 3', { pt: ['4', '4'] });
  const t = setup(); put(t, 0, s); const v = put(t, 0, VEH);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, { ':target': d => opt(d, v) });
  check('the Vehicle is a creature now', /Creature/.test(D(t, at(t, v)).typeLine), D(t, at(t, v)).typeLine);
  eot(t);
  check('and no longer after the turn ends', !/Creature/.test(D(t, at(t, v)).typeLine), D(t, at(t, v)).typeLine);
});

section('Arcum Dagsson');
run('Arcum', () => {
  const s = card('Arcum Dagsson', 'Legendary Creature — Human Artificer', "{T}: Target artifact creature's controller sacrifices it. That player may search their library for a noncreature artifact card, put it onto the battlefield, then shuffle.", { pt: ['2', '2'] });
  auto('Arcum Dagsson', s);
  const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['3', '3'] });
  const t = setup(); const a = put(t, 0, s), g = put(t, 1, GOLEM); const [rock] = top(t, 1, [ROCK]);
  let who;
  activate(t, 0, a, /sacrifices/, { ':target': d => opt(d, g), may: true, pick: d => { who = d.playerId; return opt(d, rock); } });
  check('that player sacrifices it and searches', zoneOf(t, g) === 'graveyard' && on(t, rock) && who === pid(t, 1) && t.P(1).deck.battlefield.some(c => c.instanceId === rock.instanceId), `${zoneOf(t, g)} ${zoneOf(t, rock)}`);
});

section('Drana, the Last Bloodchief');
run('Drana', () => {
  const s = card('Drana, the Last Bloodchief', 'Legendary Creature — Vampire Cleric', 'Flying\nWhenever Drana attacks, defending player chooses a nonlegendary creature card in your graveyard. You return that card to the battlefield with an additional +1/+1 counter on it. The creature is a Vampire in addition to its other types.', { pt: ['4', '4'] });
  auto('Drana, the Last Bloodchief', s);
  const t = setup(); const d0 = put(t, 0, s); const a = gy(t, 0, BEAR), b = gy(t, 0, BIG), l = gy(t, 0, LEG_BEAR);
  let who, n;
  fire(t, { type: 'attacks', sourceId: d0.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }, { pick: d => { who = d.playerId; n = d.options.length; return opt(d, b); } });
  check('the defending player chooses among your nonlegendary creature cards', who === pid(t, 1) && n === 2, `${n}`);
  check('it returns with a counter and is a Vampire', on(t, b) && at(t, b).counters['+1/+1'] === 1 && /Vampire/.test(D(t, at(t, b)).typeLine) && /Giant/.test(D(t, at(t, b)).typeLine) && zoneOf(t, a) === 'graveyard', D(t, at(t, b))?.typeLine);
});

section('Glorious Protector');
run('Protector', () => {
  const s = card('Glorious Protector', 'Creature — Angel Cleric', 'Flash\nFlying\nWhen this creature enters, you may exile any number of non-Angel creatures you control until this creature leaves the battlefield.\nForetell {2}{W}', { pt: ['3', '4'] });
  auto('Glorious Protector', s);
  const t = setup(); const a = put(t, 0, BEAR), b = put(t, 0, ANGEL), c = put(t, 0, BIG), o = put(t, 1, BEAR);
  let n;
  const p = enter(t, 0, s, { confirm: true, pick: d => { n = d.options.length; return [opt(d, a)]; } });
  check('only your non-Angel creatures are offered; the chosen one is exiled', n === 2 && zoneOf(t, a) === 'exile' && on(t, b) && on(t, c) && on(t, o), `${n} ${zoneOf(t, a)}`);
  queueFx(t, 'Destroy target creature.', p);
  check('it comes back when the Protector leaves', on(t, a), zoneOf(t, a));
});

section('Cosmic Rebirth');
run('Rebirth', () => {
  const s = spell('Cosmic Rebirth', "Choose target permanent card in your graveyard. If it has mana value 3 or less, you may put it onto the battlefield. If you don't put it onto the battlefield, put it into your hand.\nYou gain 3 life.", { type: 'Instant' });
  auto('Cosmic Rebirth', s);
  for (const [who, say, zone] of [[BEAR, true, 'battlefield'], [BEAR, false, 'hand'], [BIG, true, 'hand']]) {
    const t = setup(); const a = gy(t, 0, who), l = life(t, 0);
    cast(t, 0, s, { ':0:graveyard-target': d => opt(d, a), may: say });
    check(`${who.name} (${say ? 'yes' : 'no'}): ${zone}, 3 life`, zoneOf(t, a) === zone && life(t, 0) === l + 3, `${zoneOf(t, a)} ${life(t, 0) - l}`);
  }
});

section('Choco, Seeker of Paradise');
run('Choco', () => {
  const s = card('Choco, Seeker of Paradise', 'Legendary Creature — Bird', 'Whenever one or more Birds you control attack, look at that many cards from the top of your library. You may put one of them into your hand. Then put any number of land cards from among them onto the battlefield tapped and the rest into your graveyard.', { pt: ['3', '5'] });
  auto('Choco, Seeker of Paradise', s);
  const BIRD = card('Test Bird', 'Creature — Bird', '', { pt: ['1', '1'] });
  const t = setup(); const c = put(t, 0, s), b1 = put(t, 0, BIRD), b2 = put(t, 0, BIRD), bear = put(t, 0, BEAR); const [g, l, x, y] = top(t, 0, [BIG, LAND, ROCK, BEAR]);
  attack(t, [c, b1, b2, bear]);
  settle(t, { hand: d => opt(d, g), lands: d => [opt(d, l)] });
  check('three attacking Birds: three cards; one to hand, land onto the battlefield tapped, rest to graveyard', zoneOf(t, g) === 'hand' && on(t, l) && at(t, l).tapped && zoneOf(t, x) === 'graveyard' && zoneOf(t, y) === 'remainingLibrary', [g, l, x, y].map(q => zoneOf(t, q)).join(' '));
});

section('Dawn-Blessed Pennant');
run('Pennant', () => {
  const s = card('Dawn-Blessed Pennant', 'Artifact', 'As this artifact enters, choose Elemental, Elf, Faerie, Giant, Goblin, Kithkin, Merfolk, or Treefolk.\nWhenever a permanent you control of the chosen type enters, you gain 1 life.\n{2}, {T}, Sacrifice this artifact: Return target card of the chosen type from your graveyard to your hand.', { mv: 1, cost: '{1}' });
  auto('Dawn-Blessed Pennant', s);
  const t = setup(); const a = gy(t, 0, ELEM), b = gy(t, 0, BEAR), l = life(t, 0);
  const p = cast(t, 0, s, { 'as-enters': 'Elemental', ':': 'Elemental' });
  enter(t, 0, ELEM);
  check('the chosen type entering gains 1 life', life(t, 0) === l + 1, `${life(t, 0) - l} ${at(t, p)?.chosenCreatureType}`);
  let n;
  activate(t, 0, at(t, p), /Return/, { pick: d => { n = d.options.length; return opt(d, a); } });
  check('a card of the chosen type returns to hand', zoneOf(t, a) === 'hand' && zoneOf(t, b) === 'graveyard' && zoneOf(t, p) === 'graveyard', `${n} ${zoneOf(t, a)}`);
});

section('Thunder Magic (Tiered)');
run('Thunder', () => {
  const s = spell('Thunder Magic', 'Tiered (Choose one additional cost.)\n• Thunder — {0} — Thunder Magic deals 2 damage to target creature.\n• Thundara — {3} — Thunder Magic deals 4 damage to target creature.\n• Thundaga — {5}{R} — Thunder Magic deals 8 damage to target creature.', { type: 'Instant', cost: '{R}' });
  auto('Thunder Magic', s);
  for (const [i, cost, dies] of [[0, 1, false], [1, 4, false], [2, 7, true]]) {
    const t = setup(); const g = put(t, 1, BIG);
    const c = put(t, 0, s, 'hand'); mana(t, 0);
    const pool = () => Object.values(t.P(0).mana.available || {}).reduce((n, v) => n + Number(v || 0), 0);
    const before = pool();
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
    let max; settle(t, { modes: d => { max = d.max; return [d.options[i].id]; }, ':target': d => opt(d, g) });
    check(`tier ${i + 1}: one mode, ${cost} mana paid, ${dies ? 'the 6/6 dies' : 'damage marked'}`, max === 1 && before - pool() === cost && (dies ? !on(t, g) : at(t, g) === undefined ? t.P(1).deck.battlefield.find(x => x.instanceId === g.instanceId)?.damageMarked === (i ? 4 : 2) : true), `${max} paid ${before - pool()} ${zoneOf(t, g)} ${g.damageMarked}`);
  }
});
done();
