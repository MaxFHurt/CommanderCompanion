// Card rules batch 77 (agent A): each new wording played through the real game (effects-b187A.js).
//   node tests/node/b335.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(335);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { costChanges } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b187A-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
/** The audit's view: spells are read as cast (castText); the statics of instants, sorceries and level bands are not gaps. */
const supported = s => {
  const d = scryfallToDefinition(s), spell = /Instant|Sorcery/.test(d.typeLine);
  return analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d).unsupported.filter(x => !(x.startsWith('Static:') && (spell || /^Static: (?:LEVEL|Level up|\d)/.test(x))));
};
const opt = (d, id) => d.options?.find(o => o.id === id)?.id;

const spell = (name, text, x = {}) => SC(name, x.type || 'Sorcery', text, x);
const T = {
  dawn: spell("All Suns' Dawn", "For each color, return up to one target card of that color from your graveyard to your hand. Exile All Suns' Dawn.", { cost: '{4}{G}' }),
  demise: spell('Sudden Demise', 'Choose a color. Sudden Demise deals X damage to each creature of the chosen color.', { cost: '{X}{R}' }),
  pieces: spell('Pieces of the Puzzle', 'Reveal the top five cards of your library. Put up to two instant and/or sorcery cards from among them into your hand and the rest into your graveyard.'),
  glory: spell('Death or Glory', "Separate all creature cards in your graveyard into two piles. Exile the pile of an opponent's choice and return the other to the battlefield."),
  swat: spell('Swat Away', 'This spell costs {2} less to cast if a creature is attacking you.\nThe owner of target spell or creature puts it on their choice of the top or bottom of their library.', { cost: '{2}{U}{U}', type: 'Instant' }),
  elegy: spell('Covetous Elegy', 'Each player chooses up to two creatures they control, then sacrifices the rest. Then you create a tapped Treasure token for each creature your opponents control.'),
  poly: spell('True Polymorph', 'Target artifact or creature becomes a copy of another target artifact or creature.', { type: 'Instant' }),
  merc: spell('Mercurial Transformation', 'Until end of turn, target nonland permanent loses all abilities and becomes your choice of a blue Frog creature with base power and toughness 1/1 or a blue Octopus creature with base power and toughness 4/4.'),
  reweave: spell('Reweave', "Target permanent's controller sacrifices it. If the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle.\nSplice onto Arcane {2}{U}{U}", { type: 'Instant' }),
  jack: spell('Spelljack', "Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard. You may play it without paying its mana cost for as long as it remains exiled.", { type: 'Instant' }),
  episode: spell('Psychotic Episode', 'Target player reveals their hand and the top card of their library. You choose a card revealed this way. That player puts the chosen card on the bottom of their library.\nMadness {1}{B}'),
  remorse: spell('Agonizing Remorse', 'Target opponent reveals their hand. You choose a nonland card from it or a card from their graveyard. Exile that card. You lose 1 life.'),
  pets: spell('Exotic Pets', 'Create two 1/1 blue Fish creature tokens with "This token can\'t be blocked." Then for each kind of counter among creatures you control, put a counter of that kind on either of those tokens.', { type: 'Instant' }),
  viral: spell('Viral Spawning', 'Create a 3/3 green Phyrexian Beast creature token with toxic 1.\nCorrupted — As long as an opponent has three or more poison counters and this card is in your graveyard, it has flashback {2}{G}.', { cost: '{2}{G}' }),
  fury: spell("Fire Giant's Fury", 'Target Giant you control gets +2/+2 and gains trample until end of turn. Whenever it deals combat damage to a player this turn, exile that many cards from the top of your library. Until the end of your next turn, you may play those cards.'),
};
section('every card reads');
for (const s of Object.values(T)) check(`supported: ${s.name}`, supported(s).length === 0, supported(s).join(' | '));

section("All Suns' Dawn: one card of each colour, then exiled");
{
  const t = base(); main(t);
  const g = mk(t, 0, 'graveyard', BEAR('Green', { colors: ['G'] })), g2 = mk(t, 0, 'graveyard', BEAR('Green2', { colors: ['G'] })), r = mk(t, 0, 'graveyard', BEAR('Red', { colors: ['R'] })), none = mk(t, 0, 'graveyard', card('Rock', 'Artifact'));
  const { c } = cast(t, T.dawn);
  check('one green and the red card come back', hand(t) === 2 && has(t.P(0).deck.hand, r) && (has(gy(t), g) !== has(gy(t), g2)), JSON.stringify(t.names(0, 'hand')));
  check('colourless card stays, spell is exiled', has(gy(t), none) && has(t.P(0).deck.exile, c), JSON.stringify(t.names(0, 'exile')));
}
section('Sudden Demise');
{
  const t = base(); main(t);
  const red = creature(t, 1, 'Redling', 2, 2, 'Creature — Bear', { colors: ['R'] }), green = creature(t, 1, 'Greenling', 2, 2, 'Creature — Bear', { colors: ['G'] });
  cast(t, T.demise, d => (d.options?.some(o => o.id === 'R') ? 'R' : d.kind === 'number' ? 2 : undefined));
  check('red creature dies, green lives', has(gy(t, 1), red) && has(bf(t, 1), green), JSON.stringify([t.names(1, 'graveyard'), asked.map(d => d.kind)]));
}
section('Pieces of the Puzzle');
{
  const t = base(); main(t);
  const [a, b, c3, d4] = top(t, 0, [card('Zap', 'Instant'), card('Bolt', 'Sorcery'), card('Zap2', 'Instant'), BEAR('X'), LAND()]);
  cast(t, T.pieces);
  check('two instants/sorceries to hand, rest to graveyard', has(t.P(0).deck.hand, a) && has(t.P(0).deck.hand, b) && has(gy(t), c3) && has(gy(t), d4) && hand(t) === 2, JSON.stringify(t.names(0, 'hand')));
}
section('Death or Glory');
{
  const t = base(); main(t);
  const a = mk(t, 0, 'graveyard', BEAR('A')), b = mk(t, 0, 'graveyard', BEAR('B')), k = mk(t, 0, 'graveyard', card('Zap', 'Instant'));
  cast(t, T.glory, d => (d.kind === 'choose-many' ? [a.instanceId] : d.options?.some(o => o.id === 'a') ? 'b' : undefined));
  check('the opponent exiles pile B; pile A returns', has(bf(t, 0), a) && has(t.P(0).deck.exile, b) && has(gy(t), k), JSON.stringify([t.names(0, 'battlefield'), t.names(0, 'exile')]));
  check('an opponent was asked', asked.some(d => d.playerId === pid(t, 1)));
}
section('Swat Away');
{
  const t = base(); main(t);
  const c = creature(t, 1, 'Victim');
  cast(t, T.swat, d => (d.options?.some(o => o.id === c.instanceId) ? c.instanceId : d.options?.some(o => o.id === 'bottom') ? 'bottom' : undefined));
  const l = lib(t, 1);
  check('the creature goes to the bottom of its owner’s library, chosen by its owner', l[l.length - 1]?.instanceId === c.instanceId && asked.some(d => d.playerId === pid(t, 1)), JSON.stringify(asked.map(d => d.kind)));
}
section('Covetous Elegy');
{
  const t = base(); main(t);
  const mine = [1, 2, 3].map(i => creature(t, 0, `M${i}`)), theirs = [1, 2, 3, 4].map(i => creature(t, 1, `O${i}`));
  cast(t, T.elegy);
  check('each player keeps two', mine.filter(c => has(bf(t, 0), c)).length === 2 && theirs.filter(c => has(bf(t, 1), c)).length === 2, JSON.stringify([t.names(0, 'battlefield'), t.names(1, 'battlefield')]));
  const tr = named(t, 0, 'Treasure');
  check('two tapped Treasures (opponent has two creatures)', tr.length === 2 && tr.every(c => c.tapped), `${tr.length}`);
}
section('Bag of Tricks');
{
  const t = base(); main(t);
  const bag = perm(t, 0, 'Bag of Tricks', 'Artifact', '{4}{G}, {T}: Roll a d8. Reveal cards from the top of your library until you reveal a creature card with mana value equal to the result. Put that card onto the battlefield and the rest on the bottom of your library in a random order.');
  const made = [1, 2, 3, 4, 5, 6, 7, 8].map(n => mk(t, 0, 'library', { ...BEAR(`MV${n}`), cmc: n }));
  { const l = lib(t, 0); for (const c of made) { l.splice(l.indexOf(c), 1); l.unshift(c); } }
  const n0 = lib(t, 0).length; mana(t);
  const r = activate(t, bag, /Roll a d8/);
  const got = bf(t, 0).filter(c => /^MV/.test(def(t, c) || ''));
  check('one creature with the rolled mana value enters', r.ok && got.length === 1 && lib(t, 0).length === n0 - 1, `${r.error} ${got.map(c => def(t, c))}`);
}
section('True Polymorph');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Small', 1, 1), b = creature(t, 1, 'Big', 6, 6);
  cast(t, T.poly, d => (d.options?.some(o => o.id === a.instanceId) && asked.length === 1 ? a.instanceId : d.options?.some(o => o.id === b.instanceId) ? b.instanceId : undefined));
  check('the first target is now a copy of the second', def(t, a) === 'Big' && effectivePower(a, definitionFor(t.game, a), t.game) === 6 && def(t, b) === 'Big', `${def(t, a)}`);
  moveCard(t.game, a.instanceId, 'graveyard');
  check('it is itself again once it leaves', def(t, gy(t).find(c => c.instanceId === a.instanceId)) === 'Small');
}
section('Mercurial Transformation');
for (const [form, p] of [['frog', 1], ['octopus', 4]]) {
  const t = base(); main(t);
  const a = creature(t, 1, 'Flyer', 3, 3, 'Creature — Bird', { text: 'Flying' });
  cast(t, T.merc, d => (d.options?.some(o => o.id === form) ? form : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  const dd = definitionFor(t.game, a);
  check(`${form}: base ${p}/${p}, no flying`, effectivePower(a, dd, t.game) === p && effectiveToughness(a, dd, t.game) === p && !cardHasKeyword(a, dd, 'flying', t.game), `${effectivePower(a, dd, t.game)} ${cardHasKeyword(a, dd, 'flying', t.game)}`);
}
section('Reweave');
{
  const t = base(); main(t);
  const a = perm(t, 1, 'Relic', 'Artifact', '');
  const [skip, hit] = top(t, 1, [card('Zap', 'Instant'), card('Gear', 'Artifact')]);
  cast(t, T.reweave, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('sacrificed; the next artifact enters for that player', has(gy(t, 1), a) && has(bf(t, 1), hit) && has(lib(t, 1), skip), JSON.stringify([t.names(1, 'battlefield'), t.names(1, 'graveyard')]));
}
section('Spelljack');
{
  const t = base(); main(t);
  const theirs = mk(t, 1, 'hand', { ...card('Their Zap', 'Instant', 'You gain 3 life.'), mana_cost: '{1}' }); mana(t, 1);
  const jack = mk(t, 0, 'hand', { ...T.jack, mana_cost: '{1}' }); mana(t);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r = t.ctl.dispatch({ type: 'play', instanceId: theirs.instanceId }, t.as(1));
  if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: jack.instanceId }, t.as(0));
  if (r2.ok) settle(t);
  const x = t.P(1).deck.exile.find(c => c.instanceId === theirs.instanceId);
  check('countered into exile, with free permission for me', !!x && x.playPermission?.playerId === pid(t, 0) && x.playPermission?.free === true && life(t, 1) === 40, `${r.error} ${r2.error} ${JSON.stringify(t.names(1, 'exile'))} ${JSON.stringify(t.names(1, 'graveyard'))}`);
}
section('Psychotic Episode and Agonizing Remorse');
{
  const t = base(); main(t);
  const h = mk(t, 1, 'hand', card('Held', 'Instant')); const [tp] = top(t, 1, [card('TopCard', 'Sorcery')]);
  cast(t, T.episode, d => (d.options?.some(o => o.id === tp.instanceId) ? tp.instanceId : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  const l = lib(t, 1);
  check('the chosen top card goes to the bottom; the hand card stays', l[l.length - 1].instanceId === tp.instanceId && has(t.P(1).deck.hand, h), JSON.stringify(asked.map(d => d.kind)));
  const t2 = base(); main(t2);
  const land = mk(t2, 1, 'hand', LAND()), z = mk(t2, 1, 'hand', card('Held', 'Instant')), g = mk(t2, 1, 'graveyard', BEAR('Dead'));
  let offered = [];
  cast(t2, T.remorse, d => { if (d.options?.some(o => o.id === g.instanceId)) { offered = d.options.map(o => o.id); return g.instanceId; } return undefined; });
  check('a graveyard card can be chosen; a land in hand cannot', offered.includes(z.instanceId) && !offered.includes(land.instanceId), JSON.stringify(offered));
  check('it is exiled and you lose 1 life', has(t2.P(1).deck.exile, g) && life(t2) === 39, `${life(t2)}`);
}
section('Mirror of Fate');
{
  const t = base(); main(t);
  const m = perm(t, 0, 'Mirror of Fate', 'Artifact', '{T}, Sacrifice this artifact: Choose up to seven face-up exiled cards you own. Exile all the cards from your library, then put the chosen cards on top of your library.');
  const a = mk(t, 0, 'exile', card('A', 'Instant')), b = mk(t, 0, 'exile', card('B', 'Instant'));
  const r = activate(t, m, /Choose up to seven/, d => (d.kind === 'choose-many' ? [b.instanceId, a.instanceId] : undefined));
  check('library is exactly the chosen cards, first chosen on top', r.ok && lib(t, 0).map(c => c.instanceId).join() === [b.instanceId, a.instanceId].join() && has(gy(t), m), `${r.error} ${JSON.stringify(lib(t, 0).slice(0, 3).map(c => def(t, c)))} ${lib(t, 0).length}`);
}
section('Exotic Pets');
{
  const t = base(); main(t);
  const c = creature(t, 0, 'Countered'); c.counters = { '+1/+1': 2, flying: 1 };
  cast(t, T.pets, d => (d.options?.some(o => o.label === 'Second Fish') ? (/flying/.test(d.prompt) ? '1' : '0') : undefined));
  const fish = named(t, 0, 'Fish');
  check('one counter of each kind on the chosen Fish', fish.length === 2 && fish[0].counters?.['+1/+1'] === 1 && !fish[0].counters?.flying && fish[1].counters?.flying === 1 && !fish[1].counters?.['+1/+1'], JSON.stringify(fish.map(f => f.counters)));
}
section('Viral Spawning: graveyard cast only when corrupted');
{
  const t = base(); main(t);
  const v = mk(t, 0, 'graveyard', T.viral); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: v.instanceId }, t.as(0));
  check('no poison: refused', !r.ok, JSON.stringify(r));
  t.P(1).poison = 3;
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: v.instanceId }, t.as(0));
  if (r2.ok) settle(t);
  check('three poison: cast from the graveyard, then exiled', r2.ok && named(t, 0, 'Beast').length === 1 && has(t.P(0).deck.exile, v), `${r2.error} ${JSON.stringify(t.names(0, 'exile'))}`);
}
section("Fire Giant's Fury");
{
  const t = base(); main(t);
  const g = creature(t, 0, 'Giant', 3, 3, 'Creature — Giant'), bear = creature(t, 0, 'Bear');
  let offered = [];
  cast(t, T.fury, d => { if (d.options?.some(o => o.id === g.instanceId)) { offered = d.options.map(o => o.id); return g.instanceId; } return undefined; });
  check('only the Giant can be targeted', !offered.includes(bear.instanceId), JSON.stringify(offered));
  check('+2/+2', effectivePower(g, definitionFor(t.game, g), t.game) === 5);
  const n = t.P(0).deck.exile.length;
  fire(t, { type: 'combat-damage-player', sourceId: bear.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2, power: 2 });
  check('another creature’s damage does nothing', t.P(0).deck.exile.length === n);
  fire(t, { type: 'combat-damage-player', sourceId: g.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 5, power: 5 });
  const x = t.P(0).deck.exile.slice(n);
  check('five cards exiled and playable', x.length === 5 && x.every(c => c.playPermission?.playerId === pid(t, 0)), `${x.length} ${JSON.stringify(x[0]?.playPermission)}`);
}
section('Huatli −3, Ral −8');
{
  const t = base(); main(t);
  const h = perm(t, 0, 'Huatli, Dinosaur Knight', 'Legendary Planeswalker — Huatli', '+2: Put two +1/+1 counters on up to one target Dinosaur you control.\n−3: Target Dinosaur you control deals damage equal to its power to target creature you don\'t control.\n−7: Dinosaurs you control get +4/+4 until end of turn.');
  h.counters = { loyalty: 6 };
  const dino = creature(t, 0, 'Rex', 4, 4, 'Creature — Dinosaur'), bear = creature(t, 0, 'Bear'), foe = creature(t, 1, 'Foe', 4, 4);
  let offered = [];
  const r = activate(t, h, /deals damage equal/, d => { if (d.options?.some(o => o.id === dino.instanceId)) { offered = d.options.map(o => o.id); return dino.instanceId; } return d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined; });
  check('only the Dinosaur is offered; the foe takes 4', r.ok && !offered.includes(bear.instanceId) && has(gy(t, 1), foe) && h.counters.loyalty === 3, `${r.error} ${JSON.stringify(offered)} ${h.counters.loyalty}`);
  const t2 = base(); main(t2);
  const ral = perm(t2, 0, 'Ral, Izzet Viceroy', 'Legendary Planeswalker — Ral', '−8: You get an emblem with "Whenever you cast an instant or sorcery spell, this emblem deals 4 damage to any target and you draw two cards."');
  ral.counters = { loyalty: 9 };
  const r2 = activate(t2, ral, /emblem/);
  const h0 = hand(t2);
  cast(t2, card('Cheer', 'Instant', 'You gain 1 life.'), d => (d.options?.some(o => o.id === pid(t2, 1)) ? pid(t2, 1) : undefined));
  check('the emblem deals 4 and draws two', r2.ok && life(t2, 1) === 36 && hand(t2) === h0 + 2, `${r2.error} ${life(t2, 1)} ${hand(t2) - h0}`);
}
const text187 = 'Heroic — Whenever you cast a spell that targets this creature, you may have this creature become a copy of target creature, except it has this ability.';
section('Artisan of Forms');
{
  const text = text187;
  const t = base(); main(t);
  const a = perm(t, 0, 'Artisan of Forms', 'Creature — Human Wizard', text, { p: '1', t: '1' }), big = creature(t, 1, 'Big', 6, 6);
  cast(t, card('Poke', 'Instant', 'Target creature gets +1/+1 until end of turn.'), d => (d.options?.some(o => o.id === a.instanceId) && !asked.slice(0, -1).some(x => x.options?.some(o => o.id === a.instanceId)) ? a.instanceId : d.options?.some(o => o.id === big.instanceId) ? big.instanceId : undefined));
  const dd = definitionFor(t.game, a);
  check('becomes a copy and keeps the ability', dd.name === 'Big' && /become a copy of target creature/.test(dd.oracleText), `${dd.name} ${JSON.stringify(asked.map(d => d.prompt))}`);
}{
  const t = base(); main(t);
  const a = perm(t, 0, 'Artisan of Forms', 'Creature — Human Wizard', text187, { p: '1', t: '1' }); creature(t, 1, 'Big', 6, 6);
  cast(t, card('Poke', 'Instant', 'Target creature gets +1/+1 until end of turn.'), d => (d.kind === 'confirm' ? false : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('"you may": declining leaves it as it was', definitionFor(t.game, a).name === 'Artisan of Forms' && asked.some(d => d.kind === 'confirm' || d.options?.some(o => /no|decline|don/i.test(o.label || ''))), JSON.stringify(asked.map(d => [d.kind, d.prompt, d.options?.map(o => o.label)])));
}
section('Swat Away: costs {2} less while a creature attacks you');
{
  const t = base(); main(t);
  const def0 = scryfallToDefinition(T.swat), foe = creature(t, 1, 'Raider');
  const n = () => costChanges(t.game, t.P(0), def0, { instanceId: 'x', zone: 'hand' });
  const d0 = n().delta;
  t.game.combatState = { attackers: [{ playerId: pid(t, 1), instanceId: foe.instanceId, defenderId: pid(t, 0), targetId: null }], blocks: {} };
  check('2 less when attacked, not otherwise', d0 === 0 && n().delta === -2, `${d0} ${n().delta}`);
}
done();
