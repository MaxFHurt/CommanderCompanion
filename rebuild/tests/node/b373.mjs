// Phase 14 batch 89 C: by-hand cards from the popularity list, each played through the real game.   node tests/node/b373.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(373);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { damageStopped } from '../../src/engine/entry.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b373-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b373);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b373 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};


const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
const say = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const eventOf = (t, type, c, i = 0, extra = {}) => ({ type, sourceId: c.instanceId, controllerId: pid(t, i), ownerId: pid(t, i), definitionId: c.definitionId, typeLine: definitionFor(t.game, c)?.typeLine || '', ...extra });
const enters = (t, c, pick, i = 0) => fire(t, eventOf(t, 'enters-battlefield', c, i), pick);
const attacks = (t, c, pick, i = 0) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: pid(t, 1) }], blocks: {} }; fire(t, eventOf(t, 'attacks', c, i, { defenderId: pid(t, 1) }), pick); };
const fullOf = (t, c) => { const a = autoOf(t, c); return a.spell.supported && (a.activated || []).every(x => x.compiled?.supported !== false) && (a.triggers || []).every(x => x.compiled?.supported !== false); };
const auto = (t, c) => analyzeDefinitionSupport(definitionFor(t.game, c));
const autoOf = auto;
const tough = (t, c) => effectiveToughness(c, definitionFor(t.game, c), t.game);
const pow = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const named2 = (t, i, n) => bf(t, i).filter(c => def(t, c) === n);
/** The game itself (not only the audit) carries out every triggered and activated line of the card. */
const runsAll = (t, c) => { const a = auto(t, c); return [...(a.triggers || []).map(x => x.effect), ...(a.activated || []).map(x => x.ability.effect)].filter(e => !effectRunsByItself(e, def(t, c))); };

const sp = (name, type, text, x = {}) => SC(name, type, text, x);
const GY = (t, i, s) => mk(t, i, 'graveyard', s);
const zone = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const ofKind = k => d => d.kind === k;
const byTitle = (re, v) => d => (re.test(`${d.prompt} ${d.title}`) ? v(d) : undefined);
const first = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const ofKindKey = (re, v) => d => (new RegExp(re).test(d.key) ? v(d) : undefined);
const isAuto = (s) => { const t = base(); const c = mk(t, 0, 'hand', s); return auto(t, c).fullyAutomated; };

import { untapStep } from '../../src/game/flow.js';
const analyze = s => analyzeDefinitionSupport(scryfallToDefinition(s));

const CARDS = [
  ['Desolation Giant', 'Creature — Giant', 'Kicker {W}{W} (You may pay an additional {W}{W} as you cast this spell.)\nWhen this creature enters, destroy all other creatures you control. If it was kicked, destroy all other creatures instead.'],
  ["Tourach's Canticle", 'Sorcery', 'Target opponent reveals their hand. You choose a card from it. That player discards that card, then discards a card at random.'],
  ['Aether Rift', 'Enchantment', 'At the beginning of your upkeep, discard a card at random. If you discard a creature card this way, return it from your graveyard to the battlefield unless any player pays 5 life.'],
  ['Vizkopa Confessor', 'Creature — Human Cleric', 'When this creature enters, pay any amount of life. Target opponent reveals that many cards from their hand. You choose one of them and exile it.'],
  ['Reptil, Dinomorpher', 'Legendary Creature — Human Hero', 'Brontosaurus — {3}: Until end of turn, Reptil becomes a Dinosaur Hero with base power and toughness 3/5 and gains reach and vigilance.\nTyrannosaurus Rex — {6}: Until end of turn, Reptil becomes a Dinosaur Hero with base power and toughness 6/6 and gains trample.'],
  ['Stadium Vendors', 'Creature — Goblin', 'When this creature enters, choose a player. That player adds two mana of any one color they choose.'],
  ['Slow Motion', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player sacrifices that creature unless they pay {2}.\nWhen this Aura is put into a graveyard from the battlefield, return it to its owner's hand."],
  ['To the Slaughter', 'Instant', 'Target player sacrifices a creature or planeswalker of their choice.\nDelirium — If there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice.'],
  ['Tariff', 'Sorcery', "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one."],
  ['Lava Blister', 'Sorcery', 'Destroy target nonbasic land unless its controller has Lava Blister deal 6 damage to them.'],
  ['Phyrexian Totem', 'Artifact', "{T}: Add {B}.\n{2}{B}: This artifact becomes a 5/5 black Phyrexian Horror artifact creature with trample until end of turn.\nWhenever this permanent is dealt damage, if it's a creature, sacrifice that many permanents."],
  ['Bargaining Table', 'Artifact', "{X}, {T}: Draw a card. X is the number of cards in an opponent's hand."],
  ['Apathy', 'Enchantment — Aura', "Enchant creature\nEnchanted creature doesn't untap during its controller's untap step.\nAt the beginning of the upkeep of enchanted creature's controller, that player may discard a card at random. If the player does, untap that creature."],
  ['Specter of Mortality', 'Creature — Specter', 'Flying\nWhen this creature enters, you may exile one or more creature cards from your graveyard. When you do, each other creature gets -X/-X until end of turn, where X is the number of cards exiled this way.'],
  ['Sarek, Federation Ambassador', 'Legendary Creature — Vulcan Advisor', 'Federation — At the beginning of combat on your turn, draw a card for every five creature types among non-Borg creatures you control. If you draw three or more cards this way, put two +1/+1 counters on each creature you control.'],
  ['Worldpurge', 'Sorcery', "Return all permanents to their owners' hands. Each player chooses up to seven cards in their hand, then shuffles the rest into their library. Each player loses all unspent mana."],
  ['Spin into Myth', 'Instant', "Put target creature on top of its owner's library, then fateseal 2. (To fateseal 2, look at the top two cards of an opponent's library, then put any number of them on the bottom of that player's library and the rest on top in any order.)"],
  ['Harsh Justice', 'Instant', "Cast this spell only during the declare attackers step and only if you've been attacked this step.\nThis turn, whenever an attacking creature deals combat damage to you, it deals that much damage to its controller."],
  ['Magnetic Mountain', 'Enchantment', "Blue creatures don't untap during their controllers' untap steps.\nAt the beginning of each player's upkeep, that player may choose any number of tapped blue creatures they control and pay {4} for each creature chosen this way. If the player does, untap those creatures."],
  ['Tell Me What You See', 'Enchantment', "When this enchantment enters, target opponent may have you draw a card. If they don't, they lose 4 life and you surveil 1.\nWhenever you face a dilemma, you may return this enchantment to its owner's hand. (You face a dilemma as you choose one or more modes for a spell or ability.)"],
];
section('every card reads in full');
for (const [name, type, text] of CARDS) {
  const r = analyze(SC(name, type, text, /Creature/.test(type) ? { p: '2', t: '2' } : /Aura/.test(type) ? { keywords: ['Enchant'] } : {}));
  check(`${name}: nothing left by hand`, r.unsupported.filter(u => !/^Static:/.test(u)).length === 0, JSON.stringify(r.unsupported));
}
check('an altered Tariff stays by hand', analyze(SC('Tariff', 'Sorcery', 'Each player sacrifices the creature they control with the least mana value unless they pay that creature\'s mana cost.')).unsupported.length > 0);

const P1 = t => pid(t, 1), P0 = t => pid(t, 0);
const onBf = (t, i, c) => has(bf(t, i), c);
const inZone = (t, c, z) => zone(t, c) === z;
const handCard = (t, i, s) => mk(t, i, 'hand', s);
const forests = (t, i, n) => Array.from({ length: n }, () => mk(t, i, 'battlefield', SC('Wood', 'Land', '')));
const enterB = (t, c, pick) => { main(t); enters(t, c, pick); };
const up = (t, i, pick) => { step(t, i); t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, i), controllerId: pid(t, i) }, pick); };
const seen = re => asked.filter(d => re.test(d.key));
const text = n => CARDS.find(c => c[0] === n)[2];
const real = (t, n, i = 0, zoneName = 'battlefield', x = {}) => { const [name, type, tx] = CARDS.find(c => c[0] === n); return mk(t, i, zoneName, SC(name, type, tx, { ...(/Creature/.test(type) ? { p: '2', t: '2' } : {}), ...(/Aura/.test(type) ? { keywords: ['Enchant'] } : {}), ...x })); };
const attach = (t, a, host) => { a.attachedTo = host.instanceId; host.attachments = [...(host.attachments || []), a.instanceId]; };

section('Desolation Giant');
for (const kicked of [false, true]) {
  const t = base(), g = real(t, 'Desolation Giant'), mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs');
  g.kicked = kicked;
  enterB(t, g);
  check(`kicked=${kicked}: the Giant stays, my other creature dies`, onBf(t, 0, g) && !onBf(t, 0, mine), t.game.log.slice(0, 4).map(e => e.text).join(' / '));
  check(`kicked=${kicked}: theirs ${kicked ? 'dies too' : 'stays'}`, onBf(t, 1, theirs) === !kicked);
}

section("Tourach's Canticle");
{
  const t = base(); main(t);
  const a = handCard(t, 1, BEAR('A')), b = handCard(t, 1, BEAR('B')), c = handCard(t, 1, BEAR('C'));
  cast(t, sp("Tourach's Canticle", 'Sorcery', text("Tourach's Canticle")), d => (d.kind === 'choose-one' && d.options.some(o => o.id === b.instanceId) ? b.instanceId : d.kind === 'choose-many' && d.options.some(o => o.id === b.instanceId) ? [b.instanceId] : undefined));
  check('the chosen card and one more are discarded', inZone(t, b, 'graveyard') && [a, c].filter(x => inZone(t, x, 'graveyard')).length === 1, [a, b, c].map(x => zone(t, x)).join());
}

section('Aether Rift');
for (const [label, kind, pay, want] of [['creature, nobody pays', 'creature', false, 'battlefield'], ['creature, a player pays', 'creature', true, 'graveyard'], ['not a creature', 'land', false, 'graveyard']]) {
  const t = base(); real(t, 'Aether Rift');
  const c = handCard(t, 0, kind === 'land' ? LAND() : BEAR('Rifted'));
  const l0 = life(t, 0), l1 = life(t, 1);
  up(t, 0, d => (/rift/.test(d.key) ? (pay && d.playerId === P1(t) ? 'pay' : 'no') : undefined));
  check(label, inZone(t, c, want), zone(t, c));
  check(`${label}: life`, life(t, 0) === l0 && life(t, 1) === l1 - (pay ? 5 : 0), `${life(t, 0)} ${life(t, 1)}`);
  if (kind === 'land') check('nobody is asked to pay for a land', !seen(/rift/).length);
}

section('Vizkopa Confessor');
{
  const t = base(), v = real(t, 'Vizkopa Confessor');
  const a = handCard(t, 1, BEAR('A')), b = handCard(t, 1, BEAR('B')), c = handCard(t, 1, BEAR('C'));
  const l0 = life(t, 0);
  enterB(t, v, d => (d.kind === 'number' ? 2 : /reveal/.test(d.key) ? [a.instanceId, c.instanceId] : /exile/.test(d.key) ? c.instanceId : d.options?.some(o => o.id === P1(t)) ? P1(t) : undefined));
  check('2 life paid', life(t, 0) === l0 - 2, String(life(t, 0)));
  check('the opponent chose what to reveal; I exiled from those', inZone(t, c, 'exile') && inZone(t, a, 'hand') && inZone(t, b, 'hand'));
  check('only the revealed cards were offered', seen(/b199C:exile/)[0]?.options.length === 2);
}
{
  const t = base(), v = real(t, 'Vizkopa Confessor'), a = handCard(t, 1, BEAR('A')), l0 = life(t, 0);
  enterB(t, v, d => (d.kind === 'number' ? 0 : d.options?.some(o => o.id === P1(t)) ? P1(t) : undefined));
  check('paying 0: nothing happens', life(t, 0) === l0 && inZone(t, a, 'hand'));
}

section('Reptil');
{
  const t = base(); main(t);
  const r = real(t, 'Reptil, Dinomorpher'); mana(t);
  const out = activate(t, r, /3\/5/);
  check('activated', out.ok, out.error);
  const d = definitionFor(t.game, r);
  check('3/5 Dinosaur Hero, no longer Human, reach and vigilance', pow(t, r) === 3 && tough(t, r) === 5 && /Dinosaur Hero/.test(d.typeLine) && !/Human/.test(d.typeLine) && /Legendary/.test(d.typeLine) && cardHasKeyword(r, d, 'reach', t.game) && cardHasKeyword(r, d, 'vigilance', t.game), `${pow(t, r)}/${tough(t, r)} ${d.typeLine}`);
}

section('Stadium Vendors');
{
  const t = base(), v = real(t, 'Stadium Vendors');
  enterB(t, v, d => (/b199C:player/.test(d.key) ? P1(t) : /b199C:color/.test(d.key) ? 'B' : undefined));
  check('the chosen player gets two black mana', Number(t.P(1).mana.floating?.B || 0) === 2 && Number(t.P(0).mana.floating?.B || 0) === 0, JSON.stringify(t.P(1).mana.floating));
  check('that player chose the colour', seen(/b199C:color/)[0]?.playerId === P1(t));
}

section('Slow Motion');
for (const pay of [true, false]) {
  const t = base(), host = creature(t, 1, 'Slowed'), a = real(t, 'Slow Motion'); attach(t, a, host);
  const lands = forests(t, 1, 0); mana(t, 1);
  up(t, 1, d => (/b199C:slow/.test(d.key) ? (pay ? 'pay' : 'no') : undefined));
  check(`pay=${pay}: the creature ${pay ? 'stays' : 'is sacrificed'}`, onBf(t, 1, host) === pay, `${zone(t, host)} ${seen(/slow/).length}`);
  check(`pay=${pay}: its controller is asked`, seen(/b199C:slow/)[0]?.playerId === P1(t));
}
{
  const t = base(), host = creature(t, 1, 'Slowed'), a = real(t, 'Slow Motion'); attach(t, a, host);
  up(t, 0);
  check('not on my upkeep', onBf(t, 1, host) && !seen(/slow/).length);
}

section('To the Slaughter');
for (const delirium of [false, true]) {
  const t = base(); main(t);
  if (delirium) { GY(t, 0, BEAR('g1')); GY(t, 0, LAND()); GY(t, 0, sp('g3', 'Instant', 'Draw a card.')); GY(t, 0, sp('g4', 'Artifact', '')); }
  const c1 = creature(t, 1, 'C1'), c2 = creature(t, 1, 'C2'), pw = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' });
  pw.counters = { loyalty: 3 };
  cast(t, sp('To the Slaughter', 'Instant', text('To the Slaughter')), d => (d.options?.some(o => o.id === P1(t)) ? P1(t) : d.options?.some(o => o.id === c2.instanceId) ? (d.kind === 'choose-many' ? [c2.instanceId] : c2.instanceId) : undefined));
  check(`delirium=${delirium}: the chosen creature is sacrificed, the other stays`, !onBf(t, 1, c2) && onBf(t, 1, c1), t.game.log.slice(0, 4).map(e => e.text).join(' / '));
  check(`delirium=${delirium}: the planeswalker ${delirium ? 'goes too' : 'stays'}`, onBf(t, 1, pw) === !delirium, zone(t, pw));
}

section('Tariff');
{
  const t = base(); main(t);
  const big = creature(t, 0, 'Big', 4, 4, 'Creature — Bear', { cost: '{3}{G}', cmc: 4 }), small = creature(t, 0, 'Small', 1, 1, 'Creature — Bear', { cost: '{G}', cmc: 1 });
  const theirs = creature(t, 1, 'Theirs', 3, 3, 'Creature — Bear', { cost: '{2}{G}', cmc: 3 });
  mana(t, 1);
  cast(t, sp('Tariff', 'Sorcery', text('Tariff')), d => (/tariff:pay/.test(d.key) ? (d.playerId === P0(t) ? 'no' : 'pay') : undefined));
  check('I decline: my greatest is sacrificed, the smaller one stays', !onBf(t, 0, big) && onBf(t, 0, small), bf(t, 0).map(c => def(t, c)).join());
  check('the opponent pays and keeps theirs', onBf(t, 1, theirs), t.game.log.slice(0, 5).map(e => e.text).join(' / '));
}

section('Lava Blister');
for (const take of [true, false]) {
  const t = base(); main(t);
  const land = perm(t, 1, 'Fancy Land', 'Land', ''), l1 = life(t, 1);
  cast(t, sp('Lava Blister', 'Sorcery', text('Lava Blister')), d => (/blister/.test(d.key) ? take : d.options?.some(o => o.id === land.instanceId) ? (d.kind === 'choose-many' ? [land.instanceId] : land.instanceId) : undefined));
  check(`take=${take}: land ${take ? 'survives' : 'is destroyed'}`, onBf(t, 1, land) === take, zone(t, land));
  check(`take=${take}: damage`, life(t, 1) === l1 - (take ? 6 : 0), String(life(t, 1)));
}

section('Phyrexian Totem');
{
  const t = base(); main(t);
  const totem = real(t, 'Phyrexian Totem'), a = perm(t, 0, 'Rock A', 'Artifact', ''), b = perm(t, 0, 'Rock B', 'Artifact', ''), c = perm(t, 0, 'Rock C', 'Artifact', '');
  mana(t); activate(t, totem, /Phyrexian Horror/);
  
  fire(t, eventOf(t, 'damage-permanent', totem, 0, { targetId: totem.instanceId, amount: 2 }), d => (/totem/.test(d.key) ? [a.instanceId, b.instanceId] : undefined));
  check('two permanents of my choice are sacrificed', !onBf(t, 0, a) && !onBf(t, 0, b) && onBf(t, 0, c) && onBf(t, 0, totem), bf(t, 0).map(x => def(t, x)).join());
}

section('Bargaining Table');
{
  const t = base(); main(t);
  const table = real(t, 'Bargaining Table'); handCard(t, 1, BEAR('A')); handCard(t, 1, BEAR('B')); handCard(t, 1, BEAR('C'));
  mana(t);
  const before = hand(t, 0);
  const out = activate(t, table, /Draw a card/);
  check('activated: one card, their hand size paid', out.ok && hand(t, 0) === before + 1 && t.P(0).mana.floating.C === 30 - hand(t, 1) && hand(t, 1) === 3, `${out.error || ''} ${hand(t, 0) - before} ${JSON.stringify(t.P(0).mana.floating)} ${hand(t, 1)}`);
}

section('Apathy');
for (const yes of [true, false]) {
  const t = base(), host = creature(t, 1, 'Bored'), a = real(t, 'Apathy'); attach(t, a, host); host.tapped = true;
  const c = handCard(t, 1, BEAR('held'));
  up(t, 1, d => (/apathy/.test(d.key) ? yes : undefined));
  check(`yes=${yes}: discard and untap ${yes ? 'happen' : 'do not'}`, inZone(t, c, yes ? 'graveyard' : 'hand') && host.tapped === !yes, `${zone(t, c)} ${host.tapped}`);
}

section('Specter of Mortality');
{
  const t = base(), g1 = GY(t, 0, BEAR('d1')), g2 = GY(t, 0, BEAR('d2')), g3 = GY(t, 0, BEAR('d3'));
  const two = creature(t, 1, 'Two'), tall = creature(t, 1, 'Tall', 3, 3), s = real(t, 'Specter of Mortality');
  enterB(t, s, d => (/specter/.test(d.key) ? [g1.instanceId, g2.instanceId] : undefined));
  check('two exiled, the third stays', inZone(t, g1, 'exile') && inZone(t, g2, 'exile') && inZone(t, g3, 'graveyard'));
  check('each other creature gets -2/-2; the Specter does not', !onBf(t, 1, two) && pow(t, tall) === 1 && tough(t, tall) === 1 && pow(t, s) === 2, `${zone(t, two)} ${pow(t, tall)} ${pow(t, s)}`);
}

section('Sarek');
for (const [types, draw] of [[['Elf Druid Wizard', 'Human Cleric'], 1], [['Elf Druid Wizard Human Cleric', 'Bear Cat Dog Ox Rat', 'Bat Bird Boar Crab Imp'], 3]]) {
  const t = base(), s = real(t, 'Sarek, Federation Ambassador');
  const others = types.map((x, k) => creature(t, 0, `T${k}`, 2, 2, `Creature — ${x}`));
  creature(t, 0, 'Drone', 1, 1, 'Creature — Borg Giant Horse Elk Ape Fox');
  mk(t, 0, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: '1', t: '1', keywords: ['Changeling'] }));
  const n = hand(t, 0); step(t, 0); t.game.phase = 'begin-combat';
  fire(t, { type: 'begin-combat', playerId: P0(t), controllerId: P0(t) });
  const count = Math.floor((types.join(' ').split(' ').length + 2) / 5);   // Sarek's own Vulcan and Advisor
  check(`draws ${count} (Borg types ignored)`, hand(t, 0) - n === count && count === draw, `${hand(t, 0) - n} vs ${count}`);
  check(`counters only when three or more were drawn (${draw})`, Number(others[0].counters?.['+1/+1'] || 0) === (draw >= 3 ? 2 : 0), JSON.stringify(others[0].counters));
}

section('Worldpurge');
{
  const t = base(); main(t);
  const perms = [0, 1].map(i => creature(t, i, `Body${i}`));
  const keepMine = handCard(t, 0, BEAR('keep')), drop = handCard(t, 0, BEAR('drop')), theirs = handCard(t, 1, BEAR('theirs'));
  cast(t, sp('Worldpurge', 'Sorcery', text('Worldpurge')), d => (/purge/.test(d.key) ? (d.playerId === P0(t) ? [keepMine.instanceId, perms[0].instanceId] : [perms[1].instanceId]) : undefined));
  check('chosen cards are in hand', inZone(t, keepMine, 'hand') && inZone(t, perms[0], 'hand') && inZone(t, perms[1], 'hand'), [keepMine, ...perms].map(c => zone(t, c)).join());
  check('the rest are shuffled into libraries', inZone(t, drop, 'library') && inZone(t, theirs, 'library') && !bf(t, 0).length && !bf(t, 1).length);
  check('no unspent mana', Object.values(t.P(0).mana.floating || {}).every(n => !n), JSON.stringify(t.P(0).mana.floating));
}

section('Spin into Myth');
{
  const t = base(); main(t);
  const victim = creature(t, 1, 'Spun'), [x, y] = top(t, 1, [BEAR('top1'), BEAR('top2')]);
  cast(t, sp('Spin into Myth', 'Instant', text('Spin into Myth')), d => (/b199C:bottom/.test(d.key) ? [x.instanceId] : d.options?.some(o => o.id === victim.instanceId) ? (d.kind === 'choose-many' ? [victim.instanceId] : victim.instanceId) : undefined));
  check('the top two were the spun creature and the old top card', seen(/bottom/)[0]?.options.map(o => o.id).join() === [victim.instanceId, x.instanceId].join(), seen(/bottom/)[0]?.options.map(o => o.label).join());
  check('the chosen one went to the bottom', lib(t, 1)[0].instanceId === victim.instanceId && lib(t, 1)[1].instanceId === y.instanceId && lib(t, 1).at(-1).instanceId === x.instanceId);
}

section('Harsh Justice');
{
  const t = base(); step(t, 1);
  const foe = creature(t, 1, 'Raider', 3, 3);
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ instanceId: foe.instanceId, defenderId: P0(t) }], blocks: {} };
  cast(t, sp('Harsh Justice', 'Instant', text('Harsh Justice')));
  const l0 = life(t, 0), l1 = life(t, 1);
  fire(t, { type: 'combat-damage-player', sourceId: foe.instanceId, controllerId: P1(t), playerId: P0(t), amount: 3 });
  check('its controller takes that much', life(t, 1) === l1 - 3 && life(t, 0) === l0, `${life(t, 0)} ${life(t, 1)} ${t.game.log.slice(0, 4).map(e => e.text).join(' / ')}`);
  fire(t, { type: 'combat-damage-player', sourceId: foe.instanceId, controllerId: P1(t), playerId: P1(t), amount: 3 });
  check('not when someone else is dealt damage', life(t, 1) === l1 - 3);
  t.game.turnNumber += 1;
  fire(t, { type: 'combat-damage-player', sourceId: foe.instanceId, controllerId: P1(t), playerId: P0(t), amount: 3 });
  check('only this turn', life(t, 1) === l1 - 3);
}

section('Magnetic Mountain');
{
  const t = base(); real(t, 'Magnetic Mountain');
  const blue = [creature(t, 1, 'Blue1', 2, 2, 'Creature — Bear', { colors: ['U'] }), creature(t, 1, 'Blue2', 2, 2, 'Creature — Bear', { colors: ['U'] })], green = creature(t, 1, 'Green', 2, 2, 'Creature — Bear', { colors: ['G'] });
  for (const c of [...blue, green]) c.tapped = true;
  step(t, 1); untapStep(t.game, P1(t));
  check('blue creatures stay tapped, the others untap', blue.every(c => c.tapped) && !green.tapped, [...blue, green].map(c => c.tapped).join());
  mana(t, 1);
  const pool = () => Object.values(t.P(1).mana.available).reduce((a, n) => a + n, 0), was = pool();
  mana(t, 1); up(t, 1, d => (/mountain/.test(d.key) ? (d.options.some(o => o.id === blue[0].instanceId) ? [blue[0].instanceId] : []) : undefined));
  check('paid {4} to untap one', !blue[0].tapped && blue[1].tapped && t.game.log.some(e => /pays \{4\}/.test(e.text)), `${blue.map(c => c.tapped)} ${t.game.log.slice(0, 4).map(e => e.text)}`);
}

section('Tell Me What You See');
for (const draw of [true, false]) {
  const t = base(), e = real(t, 'Tell Me What You See'), [x] = top(t, 0, [BEAR('peek')]), l1 = life(t, 1), n = hand(t, 0);
  enterB(t, e, d => (/tell/.test(d.key) ? draw : /surveil/.test(d.key) ? 'bin' : d.options?.some(o => o.id === P1(t)) ? P1(t) : undefined));
  check(`draw=${draw}`, draw ? hand(t, 0) === n + 1 && life(t, 1) === l1 : hand(t, 0) === n && life(t, 1) === l1 - 4 && inZone(t, x, 'graveyard'), `${hand(t, 0) - n} ${l1 - life(t, 1)} ${zone(t, x)}`);
}
done();
