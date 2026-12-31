// Phase 14 batch 80 (agent A): by-hand cards from the popularity list. Most cards are played through the real game (cast, targets,
// choices made as they resolve), so the ops.js hook is exercised.   node tests/node/b344.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
import { settle } from '../../src/game/flow.js';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, preventDamage } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost ?? '{0}', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: x.layout || 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b344-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone === 'phasedOut' ? 'battlefield' : zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return c;
}
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, x.zone || 'battlefield', SC(name, x.type || 'Creature — Bear', x.text || '', { p: '2', t: '2', colors: x.colors }));
const land = (t, i, name = 'Meadow', type = 'Land', zone = 'battlefield') => mk(t, i, zone, SC(name, type));
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.phase = 'precombat-main';
  return t;
}
const zone = (t, i, z) => t.P(i).deck[z].map(c => t.game.cardDefinitions[c.definitionId]?.name);
const has = (t, i, z, c) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);
const sorted = a => [...a].sort().join(',');
/** Answer every open decision with pick(decision), then let the stack resolve, until nothing is left to do. */
function drive(t, pick = d => d.options?.find(o => !o.disabled)?.id, seen = []) {
  for (let n = 0; n < 60; n++) {
    settle(t.game);
    const d = t.decision();
    if (d) { seen.push(d); t.answer(pick(d)); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    t.passAll();
  }
  return seen;
}
function cast(t, card, pick, seen) {
  const r = t.try(0, { type: 'play', instanceId: card.instanceId });
  if (!r.ok) throw new Error(`cast failed: ${r.error}`);
  return drive(t, pick, seen);
}
const run = (t, text, bindings = {}, name = 'Test Card') => { const r = compileEffectText(text, { sourceName: name }); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const auto = def => analyzeDefinitionSupport(scryfallToDefinition(def));
const spell = (name, text, x = {}) => SC(name, x.type || 'Sorcery', text, x);
/** A target or card choice: the option whose id is one of the wanted cards, else the first one offered. */
const want = (...cards) => d => { const hit = d.options?.find(o => cards.some(c => (c.instanceId || c.playerId) === o.id)); const v = hit ? hit.id : d.options?.find(o => !o.disabled)?.id; return d.kind === 'choose-many' ? [v] : v; };

section('Donald Blake: counters and new creature types');
{
  const t = base();
  const d = bear(t, 0, 'Donald Blake, Guise of Thor', { type: 'Legendary Creature — Human Doctor' });
  run(t, 'Put two +1/+1 counters and a flying counter on Donald Blake. He becomes a God Warrior Hero.', { sourceId: d.instanceId }, 'Donald Blake, Guise of Thor');
  check('two +1/+1 counters and a flying counter', d.counters['+1/+1'] === 2 && d.counters.flying === 1);
  check('4/4 with flying', effectivePower(d, t.game.cardDefinitions[d.definitionId], t.game) === 4 && hasKeyword(d, t.game.cardDefinitions[d.definitionId], 'flying', t.game));
  const a = (d.temporaryEffects || []).find(e => e.kind === 'animate');
  check('becomes a God Warrior Hero for good', a && a.replaceSubtypes && a.subtypes.join(' ') === 'God Warrior Hero' && !a.expires);
}

section('Ghostfire: colorless, deals 3');
{
  const t = base();
  const g = mk(t, 0, 'hand', spell('Ghostfire', 'Ghostfire is colorless.\nGhostfire deals 3 damage to any target.', { type: 'Instant' }));
  const life = t.P(1).life;
  cast(t, g, want(t.P(1)));
  check('3 damage to the chosen player', t.P(1).life === life - 3, `${life} -> ${t.P(1).life}`);
}

section('Hedron Alignment: all four zones');
{
  const text = 'you may reveal your hand. If you do, you win the game if you own a card named Hedron Alignment in exile, in your hand, in your graveyard, and on the battlefield.';
  const t = base();
  const make = z => mk(t, 0, z, SC('Hedron Alignment', 'Enchantment'));
  make('battlefield'); make('hand'); make('graveyard');
  run(t, text, { may190A: true }, 'Hedron Alignment');
  check('three zones only: the game goes on', !t.P(1).counters?.lostGame);
  make('exile');
  run(t, text, { may190A: false }, 'Hedron Alignment');
  check('declined: nothing happens', !t.P(1).counters?.lostGame);
  run(t, text, { may190A: true }, 'Hedron Alignment');
  check('all four: you win', !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame, JSON.stringify(t.P(1).counters));
}

section('Stangg and Stangg Twin');
const stanggText = 'When Stangg enters, create Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. Exile that token when Stangg leaves the battlefield. Sacrifice Stangg when that token leaves the battlefield.';
for (const first of ['stangg', 'twin']) {
  const t = base();
  const s = mk(t, 0, 'hand', SC('Stangg', 'Legendary Creature — Human Warrior', stanggText, { p: '3', t: '4' }));
  cast(t, s);
  const twin = t.P(0).deck.battlefield.find(c => c.token);
  check('the twin is made', !!twin, zone(t, 0, 'battlefield').join());

  check('the twin keeps the whole name', t.game.cardDefinitions[twin.definitionId]?.name === 'Stangg Twin', t.game.cardDefinitions[twin.definitionId]?.name);
  moveCard(t.game, (first === 'stangg' ? s : twin).instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  drive(t);
  if (first === 'stangg') check('Stangg leaving exiles the twin', !t.P(0).deck.battlefield.some(c => c.token) && !has(t, 0, 'battlefield', s));
  else check('the twin leaving sacrifices Stangg', has(t, 0, 'graveyard', s), zone(t, 0, 'battlefield').join());
}

section('Kheru Lich Lord: pay, a random creature returns with keywords, exiled at your end step');
{
  const txt = 'you may pay {2}{B}. If you do, return a creature card at random from your graveyard to the battlefield. It gains flying, trample, and haste. Exile that card at the beginning of your next end step. If it would leave the battlefield, exile it instead of putting it anywhere else.';
  const t = base();
  const dead = bear(t, 0, 'Dead Bear', { zone: 'graveyard' });
  const r = run(t, txt, { mayPaid: true }, 'Kheru Lich Lord');
  check('a may-pay first', r.effects[0].kind === 'may-pay');
  const d = t.game.cardDefinitions[dead.definitionId];
  check('returned with flying, trample and haste', has(t, 0, 'battlefield', dead) && ['flying', 'trample', 'haste'].every(k => hasKeyword(dead, d, k, t.game)));
  check('an end-step trigger waits', (t.game.delayedTriggers || []).length === 1);
  moveCard(t.game, dead.instanceId, 'graveyard');
  check('leaving, it is exiled instead', has(t, 0, 'exile', dead));
  const t2 = base(); const lich = bear(t2, 0, 'Kheru Lich Lord');
  run(t2, txt, { mayPaid: true, sourceId: lich.instanceId, eventCard: lich.instanceId }, 'Kheru Lich Lord');
  check('empty graveyard: nothing waits, the Lich stays', !(t2.game.delayedTriggers || []).length && has(t2, 0, 'battlefield', lich));
  const t3 = base(); const x = bear(t3, 0, 'Dead Bear', { zone: 'graveyard' });
  run(t3, txt, { mayPaid: false }, 'Kheru Lich Lord');
  check('not paid: nothing returns', has(t3, 0, 'graveyard', x));
}

section('Surprise Deployment');
{
  const t = base();
  const sp = mk(t, 0, 'hand', spell('Surprise Deployment', 'Cast this spell only during combat.\nYou may put a nonwhite creature card from your hand onto the battlefield. At the beginning of the next end step, return that creature to your hand. (Return it only if it\'s on the battlefield.)', { type: 'Instant' }));
  const green = bear(t, 0, 'Green', { zone: 'hand', colors: ['G'] });
  const white = bear(t, 0, 'White', { zone: 'hand', colors: ['W'] });
  t.game.phase = 'begin-combat';
  const seen = cast(t, sp, want(green));
  check('the white creature is not offered', !seen.some(d => d.options?.some(o => o.id === white.instanceId)));
  check('the green creature is on the battlefield', has(t, 0, 'battlefield', green));
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); drive(t);
  check('and returns at the end step', has(t, 0, 'hand', green), zone(t, 0, 'battlefield').join());
}

section("Archaic's Agony: excess damage");
{
  const t = base();
  const b = bear(t, 1);
  const hb = t.P(0).deck.remainingLibrary.length;
  run(t, "Converge — Archaic's Agony deals X damage to target creature, where X is the number of colors of mana spent to cast this spell. Exile cards from the top of your library equal to the excess damage dealt to that creature this way. You may play those cards until the end of your next turn.", { target0: b.instanceId, X: 5, colorsSpent: 5, manaSpentColors: ['W', 'U', 'B', 'R', 'G'] }, "Archaic's Agony");
  const dealt = Number(b.damageMarked || 0);
  check('exiles as many as the excess damage', t.P(0).deck.remainingLibrary.length === hb - Math.max(0, dealt - 2) && t.P(0).deck.exile.length === Math.max(0, dealt - 2), `dealt ${dealt}, exiled ${t.P(0).deck.exile.length}`);
}

section('Feast of Worms');
for (const legendary of [true, false]) {
  const t = base();
  const a = land(t, 1, 'Old Keep', legendary ? 'Legendary Land' : 'Land'), b = land(t, 1, 'Second'), c = land(t, 1, 'Third');
  const sp = mk(t, 0, 'hand', spell('Feast of Worms', 'Destroy target land. If that land was legendary, its controller sacrifices another land of their choice.'));
  const seen = cast(t, sp, want(a, c));
  check('the land is destroyed', has(t, 1, 'graveyard', a));
  if (legendary) check('its controller chooses another to sacrifice', has(t, 1, 'graveyard', c) && has(t, 1, 'battlefield', b) && seen.some(d => d.playerId === t.P(1).playerId), sorted(zone(t, 1, 'battlefield')));
  else check('not legendary: no sacrifice', has(t, 1, 'battlefield', b) && has(t, 1, 'battlefield', c));
}

section("Specter's Shriek");
for (const colors of [['G'], ['B']]) {
  const t = base();
  const theirs = bear(t, 1, 'Theirs', { zone: 'hand', colors });
  const mine = bear(t, 0, 'Mine', { zone: 'hand' }), mine2 = bear(t, 0, 'Mine2', { zone: 'hand' });
  const sp = mk(t, 0, 'hand', spell("Specter's Shriek", 'Target opponent reveals their hand. You may choose a nonland card from it. If you do, that player exiles that card. If a nonblack card is exiled this way, exile a card from your hand.'));
  cast(t, sp, want(t.P(1), theirs, mine2));
  check('their card is exiled', has(t, 1, 'exile', theirs));
  if (colors[0] === 'G') check('nonblack: you exile the chosen card', has(t, 0, 'exile', mine2) && has(t, 0, 'hand', mine));
  else check('black: you exile nothing', has(t, 0, 'hand', mine2) && has(t, 0, 'hand', mine));
}

section('Memory Theft');
{
  const t = base();
  const theirs = bear(t, 1, 'Theirs', { zone: 'hand' });
  const adv = mk(t, 1, 'exile', SC('Giant', 'Creature — Giant', '', { layout: 'adventure', p: '1', t: '1' })), plain = bear(t, 1, 'Plain', { zone: 'exile' });
  const sp = mk(t, 0, 'hand', spell('Memory Theft', "Target opponent reveals their hand. You choose a nonland card from it. That player discards that card. You may put a card that has an Adventure that player owns from exile into that player's graveyard."));
  const seen = cast(t, sp, want(t.P(1), theirs, adv));
  check('discarded', has(t, 1, 'graveyard', theirs));
  check('the Adventure card goes to the graveyard; only it was offered', has(t, 1, 'graveyard', adv) && !seen.some(d => d.options?.some(o => o.id === plain.instanceId)));
}

section('Nightsnare');
for (const take of [true, false]) {
  const t = base();
  const a = bear(t, 1, 'A', { zone: 'hand' }), b = bear(t, 1, 'B', { zone: 'hand' }), c = bear(t, 1, 'C', { zone: 'hand' });
  const sp = mk(t, 0, 'hand', spell('Nightsnare', "Target opponent reveals their hand. You may choose a nonland card from it. If you do, that player discards that card. If you don't, that player discards two cards."));
  cast(t, sp, d => d.kind === 'choose-many' ? [b.instanceId, c.instanceId] : d.options.some(o => o.id === a.instanceId) ? (take ? a.instanceId : null) : want(t.P(1))(d));
  if (take) check('chosen card discarded, only that one', has(t, 1, 'graveyard', a) && t.P(1).deck.hand.length === 2, zone(t, 1, 'hand').join());
  else check('none chosen: they discard two of their choice', has(t, 1, 'hand', a) && has(t, 1, 'graveyard', b) && has(t, 1, 'graveyard', c), zone(t, 1, 'hand').join());
}

section('Pulse of the Dross');
for (const big of [true, false]) {
  const t = base();
  const cards = ['A', 'B', 'C', ...(big ? ['D', 'E'] : [])].map(n => bear(t, 1, n, { zone: 'hand' }));
  if (!big) bear(t, 0, 'Z', { zone: 'hand' }), bear(t, 0, 'Y', { zone: 'hand' }), bear(t, 0, 'W', { zone: 'hand' });
  const sp = mk(t, 0, 'hand', spell('Pulse of the Dross', "Target player reveals three cards from their hand and you choose one of them. That player discards that card. Then if that player has more cards in hand than you, return Pulse of the Dross to its owner's hand."));
  cast(t, sp, d => d.kind === 'choose-many' ? d.options.slice(0, 3).map(o => o.id) : d.options.some(o => o.id === cards[1].instanceId) ? cards[1].instanceId : want(t.P(1))(d));
  check('the chosen card is discarded', has(t, 1, 'graveyard', cards[1]));
  check(big ? 'they have more cards: it returns to your hand' : 'you have more: it goes to the graveyard', has(t, 0, big ? 'hand' : 'graveyard', sp), `${zone(t, 0, 'hand')} / ${zone(t, 0, 'graveyard')}`);
}

section('Last Rites');
{
  const t = base();
  const m1 = bear(t, 0, 'M1', { zone: 'hand' }), m2 = bear(t, 0, 'M2', { zone: 'hand' });
  const a = bear(t, 1, 'A', { zone: 'hand' }), b = bear(t, 1, 'B', { zone: 'hand' }), l = land(t, 1, 'L', 'Land', 'hand');
  const sp = mk(t, 0, 'hand', spell('Last Rites', 'Discard any number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player discards those cards.'));
  cast(t, sp, d => d.kind === 'choose-many' ? (d.options.some(o => o.id === m1.instanceId) ? [m1.instanceId] : [b.instanceId]) : want(t.P(1))(d));
  check('one discarded by you, one (chosen) by them', has(t, 0, 'graveyard', m1) && has(t, 0, 'hand', m2) && has(t, 1, 'graveyard', b) && has(t, 1, 'hand', a) && has(t, 1, 'hand', l), `${zone(t, 0, 'hand')} / ${zone(t, 1, 'hand')}`);
}

section('Struggle for Sanity');
{
  const t = base();
  const [a, b, c] = ['A', 'B', 'C'].map(n => bear(t, 1, n, { zone: 'hand' }));
  const sp = mk(t, 0, 'hand', spell('Struggle for Sanity', 'Target opponent reveals their hand. That player exiles a card from it, then you exile a card from it. Repeat this process until all cards in that hand have been exiled. That player returns the cards they exiled this way to their hand and puts the rest into their graveyard.'));
  const seen = cast(t, sp, d => d.playerId === t.P(1).playerId ? a.instanceId : d.options.some(o => o.id === b.instanceId) ? b.instanceId : want(t.P(1))(d));
  check('they keep their picks, yours go to the graveyard', has(t, 1, 'hand', a) && has(t, 1, 'graveyard', b) && has(t, 1, 'hand', c), `${zone(t, 1, 'hand')} / ${zone(t, 1, 'graveyard')}`);
  check('both players chose', seen.some(d => d.playerId === t.P(1).playerId));
}

section('Gruesome Discovery');
for (const morbid of [false, true]) {
  const t = base();
  const [a, b, c] = ['A', 'B', 'C'].map(n => bear(t, 1, n, { zone: 'hand' }));
  if (morbid) { const x = bear(t, 0, 'Victim'); moveCard(t.game, x.instanceId, 'graveyard'); t.game.creatureDiedTurn = t.game.turnNumber; }
  const sp = mk(t, 0, 'hand', spell('Gruesome Discovery', 'Target player discards two cards.\nMorbid — If a creature died this turn, instead that player reveals their hand, you choose two cards from it, then that player discards those cards.'));
  const seen = cast(t, sp, d => d.kind === 'choose-many' ? [a.instanceId, c.instanceId] : want(t.P(1))(d));
  const chooser = seen.find(d => d.kind === 'choose-many')?.playerId;
  check(morbid ? 'morbid: you choose the two' : 'they choose the two', chooser === t.P(morbid ? 0 : 1).playerId && has(t, 1, 'graveyard', a) && has(t, 1, 'graveyard', c) && has(t, 1, 'hand', b));
}

section('Shimian Specter');
{
  const t = base();
  const inHand = bear(t, 1, 'Twin', { zone: 'hand' }), inGy = bear(t, 1, 'Twin', { zone: 'graveyard' }), inLib = bear(t, 1, 'Twin', { zone: 'library' }), other = bear(t, 1, 'Other', { zone: 'hand' });
  const sp = bear(t, 0, 'Shimian Specter', { type: 'Creature — Specter', text: "Flying\nWhenever this creature deals combat damage to a player, that player reveals their hand. You choose a nonland card from it. Search that player's graveyard, hand, and library for all cards with the same name as that card and exile them. Then that player shuffles." });
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: sp.instanceId, definitionId: sp.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  drive(t, want(inHand));
  check('every copy is exiled from hand, graveyard and library', [inHand, inGy, inLib].every(c => has(t, 1, 'exile', c)) && has(t, 1, 'hand', other), `${zone(t, 1, 'hand')} / ${zone(t, 1, 'exile')}`);
}

section('Perilous Predicament');
{
  const t = base();
  const art = bear(t, 1, 'Golem', { type: 'Artifact Creature — Golem' }), a = bear(t, 1, 'A'), b = bear(t, 1, 'B'), mine = bear(t, 0, 'Mine');
  const sp = mk(t, 0, 'hand', spell('Perilous Predicament', 'Each opponent sacrifices an artifact creature and a nonartifact creature of their choice.', { type: 'Instant' }));
  cast(t, sp, want(b));
  check('one of each, chosen by the opponent; yours untouched', has(t, 1, 'graveyard', art) && has(t, 1, 'graveyard', b) && has(t, 1, 'battlefield', a) && has(t, 0, 'battlefield', mine));
}

section('Aven Warcraft: threshold');
for (const n of [6, 7]) {
  const t = base();
  const b = bear(t, 0);
  for (let i = 0; i < n; i++) bear(t, 0, `G${i}`, { zone: 'graveyard' });
  const sp = mk(t, 0, 'hand', spell('Aven Warcraft', 'Creatures you control get +0/+2 until end of turn.\nThreshold — If there are seven or more cards in your graveyard, choose a color. Creatures you control also gain protection from the chosen color until end of turn.', { type: 'Instant' }));
  const seen = cast(t, sp, d => d.options.some(o => o.id === 'R') ? 'R' : d.options[0].id);
  const d = t.game.cardDefinitions[b.definitionId];
  check(`${n} cards: +0/+2`, effectiveToughness(b, d, t.game) === 4);
  const prot = (b.temporaryEffects || []).some(e => e.kind === 'keyword' && /^protection from red$/i.test(e.keyword));
  check(n >= 7 ? 'protection from the chosen colour' : 'no colour asked, no protection', n >= 7 ? prot : !prot && !seen.length, JSON.stringify(b.temporaryEffects));
}

section('Test of Faith');
{
  const t = base();
  const b = bear(t, 0);
  const sp = mk(t, 0, 'hand', spell('Test of Faith', 'Prevent the next 3 damage that would be dealt to target creature this turn. For each 1 damage prevented this way, put a +1/+1 counter on that creature.', { type: 'Instant' }));
  cast(t, sp, want(b));
  const left = preventDamage(t.game, b.instanceId, 2);
  check('2 prevented, two counters', left === 0 && b.counters['+1/+1'] === 2, `${left} ${b.counters['+1/+1']}`);
  const left2 = preventDamage(t.game, b.instanceId, 4);
  check('only 1 more of the next 4; three counters', left2 === 3 && b.counters['+1/+1'] === 3, `${left2} ${b.counters['+1/+1']}`);
}

section('Scars of the Veteran');
{
  const t = base();
  const b = bear(t, 0);
  const sp = mk(t, 0, 'hand', spell('Scars of the Veteran', "You may exile a white card from your hand rather than pay this spell's mana cost.\nPrevent the next 7 damage that would be dealt to any target this turn. If it's a creature, put a +0/+1 counter on it for each 1 damage prevented this way at the beginning of the next end step.", { type: 'Instant' }));
  cast(t, sp, want(b));
  preventDamage(t.game, b.instanceId, 3);
  check('no counters yet', !b.counters['+0/+1']);
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); drive(t);
  check('three +0/+1 counters at the end step', b.counters['+0/+1'] === 3, JSON.stringify(b.counters));
}

section('Gabriel Angelfire');
for (const choice of ['Flying', 'Rampage 3']) {
  const t = base();
  const g = bear(t, 0, 'Gabriel Angelfire', { type: 'Legendary Creature — Angel', text: 'At the beginning of your upkeep, choose flying, first strike, trample, or rampage 3. Gabriel Angelfire gains that ability until your next upkeep.' });
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId }); drive(t, () => choice);
  const d = t.game.cardDefinitions[g.definitionId];
  if (choice === 'Flying') check('gains flying until your next turn', hasKeyword(g, d, 'flying', t.game) && g.temporaryEffects.some(e => e.expires === `turn-start:${t.P(0).playerId}`));
  else {
    const blockers = [bear(t, 1, 'B1'), bear(t, 1, 'B2')];
    t.game.combatState = { attackers: [{ instanceId: g.instanceId, defenderId: t.P(1).playerId, playerId: t.P(0).playerId }], blocks: { [t.P(1).playerId]: { assignments: blockers.map(b => ({ attackerId: g.instanceId, blockerId: b.instanceId })) } } };
    for (const b of blockers) queueTriggers(t.game, { type: 'blocks', sourceId: b.instanceId, blockerId: b.instanceId, attackerId: g.instanceId, controllerId: t.P(1).playerId });
    drive(t);
    check('rampage 3 works: +3/+3 for the second blocker', effectivePower(g, d, t.game) === 5, String(effectivePower(g, d, t.game)));
  }
}

section('Walking Desecration');
{
  const t = base();
  const g = bear(t, 1, 'Gob', { type: 'Creature — Goblin' }), b = bear(t, 1, 'B');
  const r = compileEffectText('Creatures of the creature type of your choice attack this turn if able.', { sourceName: 'Walking Desecration' });
  const src = bear(t, 0, 'Walking Desecration', { type: 'Creature — Zombie', text: '{0}: Creatures of the creature type of your choice attack this turn if able.' });
  t.try(0, { type: 'activate', instanceId: src.instanceId, abilityId: 'ability-0' });
  drive(t, d => d.options.some(o => o.id === 'Goblin') ? 'Goblin' : d.options[0].id);
  const must = c => (c.temporaryEffects || []).some(e => e.restriction === 'must-attack');
  check('only the chosen type must attack', r.supported && must(g) && !must(b), JSON.stringify(g.temporaryEffects));
}

section('False Memories');
{
  const t = base();
  const old = bear(t, 0, 'Old', { zone: 'graveyard' });
  const sp = mk(t, 0, 'hand', spell('False Memories', 'Mill seven cards. At the beginning of the next end step, exile seven cards from your graveyard.', { type: 'Instant' }));
  cast(t, sp);
  check('seven milled', t.P(0).deck.graveyard.length === 9, String(t.P(0).deck.graveyard.length));
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  drive(t, d => d.kind === 'choose-many' ? d.options.filter(o => o.id !== old.instanceId && o.id !== sp.instanceId).slice(0, 7).map(o => o.id) : d.options[0].id);
  check('seven chosen cards exiled', t.P(0).deck.exile.length === 7 && has(t, 0, 'graveyard', old), `${t.P(0).deck.exile.length}`);
}

section('Time and Tide');
{
  const t = base();
  const gone = bear(t, 1, 'Gone'), phaser = bear(t, 0, 'Phaser', { text: 'Phasing' });
  applyEffects(t.game, t.P(1).playerId, [{ kind: 'phase-out', all: true }], {});
  check('set up: the other creature is phased out', !has(t, 1, 'battlefield', gone));
  run(t, 'Simultaneously, all phased-out creatures phase in and all creatures with phasing phase out.', {}, 'Time and Tide');
  check('phased-out creature is back, the phasing one left', has(t, 1, 'battlefield', gone) && !has(t, 0, 'battlefield', phaser) && t.P(0).deck.phasedOut.some(c => c.instanceId === phaser.instanceId));
}

section('Coils of the Medusa');
{
  const t = base();
  const host = bear(t, 0, 'Host');
  const coils = mk(t, 0, 'battlefield', SC('Coils of the Medusa', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/-1.\nSacrifice this Aura: Destroy all non-Wall creatures blocking enchanted creature.'));
  coils.attachedTo = host.instanceId;
  const a = bear(t, 1, 'A'), w = bear(t, 1, 'W', { type: 'Creature — Wall' }), idle = bear(t, 1, 'Idle');
  t.game.phase = 'declare-blockers';
  t.game.combatState = { attackers: [{ instanceId: host.instanceId, defenderId: t.P(1).playerId, playerId: t.P(0).playerId }], blocks: { [t.P(1).playerId]: { assignments: [a, w].map(b => ({ attackerId: host.instanceId, blockerId: b.instanceId })) } } };
  const r = t.try(0, { type: 'activate', instanceId: coils.instanceId, abilityId: 'ability-0' });
  drive(t);
  check('the non-Wall blocker dies; the Wall and the idle creature stay', r.ok && has(t, 1, 'graveyard', a) && has(t, 1, 'battlefield', w) && has(t, 1, 'battlefield', idle), `${r.error} ${zone(t, 1, 'battlefield')}`);
}

section('Dreams of the Dead');
{
  const t = base();
  const dead = bear(t, 0, 'Ghost', { zone: 'graveyard', colors: ['B'] });
  const src = mk(t, 0, 'battlefield', SC('Dreams of the Dead', 'Enchantment', '{0}: Return target white or black creature card from your graveyard to the battlefield. That creature gains "Cumulative upkeep {2}." If the creature would leave the battlefield, exile it instead of putting it anywhere else.'));
  const green = bear(t, 0, 'Green', { zone: 'graveyard', colors: ['G'] });
  t.try(0, { type: 'activate', instanceId: src.instanceId, abilityId: 'ability-0' });
  const seen = drive(t, want(dead));
  check('returned; a green card is not offered', has(t, 0, 'battlefield', dead) && !seen.some(d => d.options?.some(o => o.id === green.instanceId)));
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId });
  drive(t, d => d.options.some(o => o.id === 'no') ? 'no' : d.options[0].id);
  check('it has cumulative upkeep: unpaid, it leaves, and is exiled', has(t, 0, 'exile', dead), `${zone(t, 0, 'battlefield')} ${JSON.stringify(dead.counters)}`);
}

section('Entropic Specter and Skyshroud War Beast');
{
  const t = base();
  const e = mk(t, 0, 'battlefield', SC('Entropic Specter', 'Creature — Specter Spirit', "Flying\nAs this creature enters, choose an opponent.\nEntropic Specter's power and toughness are each equal to the number of cards in the chosen player's hand.", { p: '*', t: '*' }));
  const w = mk(t, 0, 'battlefield', SC('Skyshroud War Beast', 'Creature — Beast', "Trample\nAs this creature enters, choose an opponent.\nSkyshroud War Beast's power and toughness are each equal to the number of nonbasic lands the chosen player controls.", { p: '*', t: '*' }));
  e.chosenPlayerId = w.chosenPlayerId = t.P(1).playerId;
  bear(t, 1, 'h1', { zone: 'hand' }); bear(t, 1, 'h2', { zone: 'hand' }); bear(t, 0, 'mine', { zone: 'hand' });
  land(t, 1, 'N1'); land(t, 1, 'N2'); land(t, 1, 'N3'); land(t, 1, 'Forest', 'Basic Land — Forest'); land(t, 0, 'Mine');
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('Specter: the chosen player\'s hand size', effectivePower(e, d(e), t.game) === 2 && effectiveToughness(e, d(e), t.game) === 2, String(effectivePower(e, d(e), t.game)));
  check('War Beast: their nonbasic lands only', effectivePower(w, d(w), t.game) === 3 && effectiveToughness(w, d(w), t.game) === 3, String(effectivePower(w, d(w), t.game)));
}

section('Trap Runner: only after blockers');
{
  const t = base();
  const r = mk(t, 0, 'battlefield', SC('Trap Runner', 'Creature — Human Soldier', '{T}: Target unblocked attacking creature becomes blocked. Activate only during combat after blockers are declared. (This ability works on creatures that can\'t be blocked.)', { p: '2', t: '3' }));
  const foe = bear(t, 1, 'Foe');
  t.game.combatState = { attackers: [{ instanceId: foe.instanceId, defenderId: t.P(0).playerId, playerId: t.P(1).playerId }], blocks: {} };
  t.game.phase = 'declare-attackers';
  check('not before blockers', !t.try(0, { type: 'activate', instanceId: r.instanceId, abilityId: 'ability-0' }).ok);
  t.game.phase = 'declare-blockers';
  const x = t.try(0, { type: 'activate', instanceId: r.instanceId, abilityId: 'ability-0' });
  check('after blockers', x.ok, x.error);
}

section('audit and near misses');
for (const [name, type, text] of [
  ['Donald Blake, Guise of Thor', 'Legendary Creature — Human Doctor', 'Power-up — {4}{W}{W}: Put two +1/+1 counters and a flying counter on Donald Blake. He becomes a God Warrior Hero.'],
  ['Trap Runner', 'Creature — Human Soldier', '{T}: Target unblocked attacking creature becomes blocked. Activate only during combat after blockers are declared.'],
  ['Stangg', 'Legendary Creature — Human Warrior', stanggText],
]) check(`automatic: ${name}`, auto(SC(name, type, text, { p: '1', t: '1' })).fullyAutomated, JSON.stringify(auto(SC(name, type, text)).unsupported));
for (const s of ['Each opponent sacrifices an artifact creature and a nonartifact creature.', 'Destroy all non-Wall creatures blocking it.', 'He becomes a God Warrior Hero.'])
  check(`still by hand: ${s}`, !compileEffectText(s, { sourceName: 'Test Card' }).supported);

check('read since batch 99 (b209C): Simic Basilisk\'s grant', compileEffectText('Until end of turn, target creature with a +1/+1 counter on it gains "Whenever this creature deals combat damage to a creature, destroy that creature at end of combat."', { sourceName: 'Simic Basilisk' }).supported);
done();
