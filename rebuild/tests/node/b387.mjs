// Phase 14 batch 94 B: popular by-hand cards, each played through the real game.   node tests/node/b387.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(385);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { modeCost } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b387-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b387);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b387 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && v !== undefined && !Array.isArray(v)) v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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


const comp = (text, name) => compileEffectText(text, { sourceName: name });
const sc = (name, cost, type, text, x = {}) => SC(name, type, text, { cost, ...x });
const pickers = (...ids) => d => { if (!d.options) return undefined; const hit = d.options.filter(o => ids.includes(o.id)).map(o => o.id); return hit.length ? (d.kind === 'choose-many' ? hit : hit[0]) : undefined; };
const label = re => d => d.options?.find(o => re.test(o.label))?.id;
const all = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const opp = t => pid(t, 1);
const auto = s => { const d = scryfallToDefinition(s), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d); const gaps = (r.unsupported || []).filter(u => !u.startsWith('Static: ')); check(`${s.name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

const play = (t, c, pick) => { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else console.log('play: ' + r.error); return r; };
const ptm = (t, c) => `${effectivePower(c, definitionFor(t.game, c), t.game)}/${effectiveToughness(c, definitionFor(t.game, c), t.game)}`;

section("Ertai's Scorn");
{
  const S = sc("Ertai's Scorn", '{1}{U}{U}', 'Instant', 'This spell costs {U} less to cast if an opponent cast two or more spells this turn.\nCounter target spell.');
  auto(S);
  const t = base(); main(t); const c = mk(t, 0, 'hand', S);
  const d = definitionFor(t.game, c);
  const cost = () => modeCost(t.game, t.P(0), c, d, { id: 'normal', cost: d.manaCost }).cost;
  check('full cost', cost() === '{1}{U}{U}', cost());
  t.P(1).counters = { ...(t.P(1).counters || {}), castThisTurn: [{ typeLine: 'Instant' }, { typeLine: 'Instant' }] };
  check('one {U} less after two opposing spells', cost() === '{1}{U}', cost());
}

section('Silver Scrutiny');
{
  const S = sc('Silver Scrutiny', '{X}{U}{U}', 'Sorcery', 'You may cast this spell as though it had flash if X is 3 or less.\nDraw X cards.');
  auto(S);
  const t = base(); t.game.activePlayerId = opp(t); t.game.phase = 'upkeep'; const h = hand(t);
  let max = null;
  cast(t, S, d => { if (d.kind === 'number') { max = d.max; return 3; } return undefined; });
  check('at instant speed X is capped at 3', max === 3, `${max}`);
  check('draws 3', hand(t) === h + 3, `${h} -> ${hand(t)}`);
  const t2 = base(); main(t2); let max2 = null;
  cast(t2, S, d => { if (d.kind === 'number') { max2 = d.max; return 5; } return undefined; });
  check('in your main phase X is free', max2 > 3 && hand(t2) === 5, `${max2} ${hand(t2)}`);
}

section('From Under the Floorboards');
{
  const S = sc('From Under the Floorboards', '{3}{B}{B}', 'Sorcery', 'Madness {X}{B}{B}\nCreate three tapped 2/2 black Zombie creature tokens and you gain 3 life. If this spell\'s madness cost was paid, instead create X of those tokens and you gain X life.', { keywords: ['Madness'] });
  auto(S);
  const t = base(); main(t); const l = life(t);
  cast(t, S);
  check('cast normally: 3 tapped Zombies, 3 life', named(t, 0, 'Zombie').length === 3 && named(t, 0, 'Zombie').every(z => z.tapped) && life(t) === l + 3, `${named(t, 0, 'Zombie').length} ${life(t) - l}`);
  const t2 = base(); main(t2); const l2 = life(t2); const c = mk(t2, 0, 'hand', S); mana(t2);
  moveCard(t2.game, c.instanceId, 'graveyard', {});
  fire(t2, { type: 'discard', playerId: pid(t2, 0), sourceId: c.instanceId, definitionId: c.definitionId }, d => d.kind === 'number' ? 5 : d.options?.find(o => o.id === 'cast')?.id);
  check('cast for madness with X = 5: 5 Zombies, 5 life', named(t2, 0, 'Zombie').length === 5 && life(t2) === l2 + 5, `${named(t2, 0, 'Zombie').length} ${life(t2) - l2}`);
}

section("Kozilek's Return");
{
  const S = sc("Kozilek's Return", '{2}{R}', 'Instant', "Devoid (This card has no color.)\nKozilek's Return deals 2 damage to each creature.\nWhenever you cast an Eldrazi creature spell with mana value 7 or greater, you may exile this card from your graveyard. If you do, this card deals 5 damage to each creature.");
  auto(S);
  const BIG = sc('Big Eldrazi', '{7}', 'Creature — Eldrazi', '', { p: '7', t: '9', cmc: 7 });
  const t = base(); main(t); const a = creature(t, 1, 'A', 4, 4); const k = mk(t, 0, 'graveyard', S);
  cast(t, BIG, label(/^Yes/i));
  check('exiled from the graveyard', has(t.P(0).deck.exile, k), JSON.stringify(asked.map(d => d.title)));
  check('5 damage to each creature', !has(bf(t, 1), a), '');
  const t2 = base(); main(t2); const a2 = creature(t2, 1, 'A', 4, 4); const k2 = mk(t2, 0, 'graveyard', S);
  cast(t2, BIG, d => d.kind === 'confirm' ? false : d.options?.find(o => /^No/i.test(o.label))?.id);
  check('declined: stays', has(gy(t2), k2) && has(bf(t2, 1), a2), JSON.stringify([has(gy(t2),k2), has(bf(t2,1),a2), a2.damageMarked, asked.map(d=>d.title+':'+d.options?.map(o=>o.label))]));
  const t3 = base(); main(t3); const a3 = creature(t3, 1, 'A', 4, 4);
  cast(t3, S);
  check('the spell itself deals 2', has(bf(t3, 1), a3) && a3.damageMarked === 2, `${a3.damageMarked}`);
}

section('Bloodlord of Vaasgoth');
{
  const S = sc('Bloodlord of Vaasgoth', '{3}{B}{B}', 'Creature — Vampire Warrior', 'Bloodthirst 3\nFlying\nWhenever you cast a Vampire creature spell, it gains bloodthirst 3.', { p: '3', t: '3', keywords: ['Bloodthirst', 'Flying'] });
  auto(S);
  const V = sc('Young Vamp', '{1}{B}', 'Creature — Vampire', '', { p: '1', t: '1' });
  for (const hurt of [true, false]) {
    const t = base(); main(t); mk(t, 0, 'battlefield', S);
    if (hurt) t.game.lostLifeTurn = { [opp(t)]: t.game.turnNumber };
    const { c } = cast(t, V); const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
    check(hurt ? 'gets three counters' : 'no counters if no opponent was hurt', Number(on?.counters?.['+1/+1'] || 0) === (hurt ? 3 : 0), JSON.stringify(on?.counters));
  }
}

section('Spiders-Man, Heroic Horde');
{
  const S = sc('Spiders-Man, Heroic Horde', '{1}{G}', 'Legendary Creature — Spider Hero', 'Web-slinging {4}{G}{G}\nWhen Spiders-Man enters, if they were cast using web-slinging, you gain 3 life and create two 2/1 green Spider creature tokens with reach.', { p: '2', t: '3', keywords: ['Web-slinging'] });
  auto(S);
  const t = base(); main(t); const a = creature(t, 0, 'A'); a.tapped = true; const l = life(t);
  cast(t, S, label(/Web-slinging|^A$/i));
  check('the tapped creature returns to hand', t.P(0).deck.hand.some(x => x.instanceId === a.instanceId), JSON.stringify(asked.map(d => d.title)));
  check('3 life and two Spiders', life(t) === l + 3 && named(t, 0, 'Spider').length === 2, `${life(t) - l} ${named(t, 0, 'Spider').length}`);
  const t2 = base(); main(t2); creature(t2, 0, 'A'); const l2 = life(t2);
  cast(t2, S, label(/^Cast(?! .*Web)|normal/i));
  check('hard cast (no tapped creature): nothing', life(t2) === l2 && !named(t2, 0, 'Spider').length);
}

section('Momentum Breaker');
{
  const S = sc('Momentum Breaker', '{1}{B}', 'Enchantment', 'Start your engines!\nWhen this enchantment enters, each opponent sacrifices a creature or Vehicle of their choice. Each opponent who can\'t discards a card.\n{2}, Sacrifice this enchantment: You gain life equal to your speed.');
  auto(S);
  const t = base(); main(t); const a = creature(t, 1, 'A'); mk(t, 1, 'hand', BEAR('H')); const h = hand(t, 1);
  enter(t, mk(t, 0, 'battlefield', S));
  check('the opponent with a creature sacrifices it and discards nothing', !has(bf(t, 1), a) && hand(t, 1) === h, `${hand(t, 1)}`);
  const t2 = base(); main(t2); mk(t2, 1, 'hand', BEAR('H')); const h2 = hand(t2, 1);
  const p = mk(t2, 0, 'battlefield', S); enter(t2, p);
  check('nothing to sacrifice: discards', hand(t2, 1) === h2 - 1, `${h2} -> ${hand(t2, 1)}`);
  const t3 = base(); main(t3); mana(t3); t3.P(0).speed = 3; const p3 = mk(t3, 0, 'battlefield', S); const l = life(t3);
  activate(t3, p3, /speed/);
  check('gain life equal to speed', life(t3) === l + 3, `${life(t3) - l}`);
}

section('Twisted Sewer-Witch');
{
  const S = sc('Twisted Sewer-Witch', '{3}{B}{B}', 'Creature — Human Warlock', 'When this creature enters, create a 1/1 black Rat creature token with "This creature can\'t block." Then for each Rat you control, create a Wicked Role token attached to that Rat.', { p: '3', t: '4' });
  auto(S);
  const t = base(); main(t); const old = creature(t, 0, 'Old Rat', 1, 1, 'Creature — Rat'); const bear = creature(t, 0, 'B');
  enter(t, mk(t, 0, 'battlefield', S));
  const rats = [...named(t, 0, 'Rat'), old];
  check('two Rats, each 2/2 with a Wicked Role', rats.length === 2 && rats.every(r => ptm(t, r) === '2/2'), rats.map(r => ptm(t, r)).join());
  check('non-Rats get none', ptm(t, bear) === '2/2');
}

section('Bygone Marvels');
{
  const S = sc('Bygone Marvels', '{G}{G}', 'Sorcery', 'Descend 8 — When you cast this spell, if there are eight or more permanent cards in your graveyard, copy this spell twice. You may choose new targets for the copies.\nReturn target permanent card from your graveyard to your hand. Exile Bygone Marvels.');
  auto(S);
  for (const n of [8, 7]) {
    const t = base(); main(t); const cards = Array.from({ length: n }, (_, i) => mk(t, 0, 'graveyard', BEAR(`G${i}`))); const used = new Set();
    const { c } = cast(t, S, d => d.title?.startsWith('Storm') ? 'new' : d.options ? d.options.find(o => cards.some(y => y.instanceId === o.id) && !used.has(o.id) && used.add(o.id))?.id ?? d.options[0].id : undefined);
    const back = t.P(0).deck.hand.filter(x => cards.some(y => y.instanceId === x.instanceId)).length;
    check(n === 8 ? 'three cards back with eight permanent cards' : 'one card back with seven', back === (n === 8 ? 3 : 1), `${back} ${asked.map(d => d.title)}`);
    check('the spell is exiled', has(t.P(0).deck.exile, c), '');
  }
}

section('Suppressor Skyguard');
{
  const S = sc('Suppressor Skyguard', '{2}{W}{U}', 'Creature — Human Knight', 'Flying\nWhenever a player attacks you, if that player has another opponent who isn\'t being attacked, prevent all combat damage that would be dealt to you this combat.', { p: '2', t: '4', keywords: ['Flying'] });
  auto(S);
  for (const three of [true, false]) {
    const t = base(); if (three) t.game.players.push({ ...structuredClone(t.P(1)), playerId: 'p3', displayName: 'Third', deck: { ...structuredClone(t.P(1).deck), battlefield: [], hand: [], remainingLibrary: [], graveyard: [], exile: [], commandZone: [] } });
    mk(t, 0, 'battlefield', S); const a = creature(t, 1, 'A');
    t.game.activePlayerId = opp(t); t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 0) }], blocks: {} };
    fire(t, { type: 'attacked-player', controllerId: opp(t), defenderId: pid(t, 0), attackers: [a.instanceId], directAttackers: [a.instanceId], attacks: [{ id: a.instanceId, defenderId: pid(t, 0) }] });
    const shield = (t.game.combatPrevention || []).some(x => x.scope === 'you' && x.playerId === pid(t, 0));
    check(three ? 'a third player is not attacked: prevented' : 'two players: nothing prevented', shield === three, JSON.stringify(t.game.combatPrevention));
  }
}

section('Taigam, Ojutai Master');
{
  const S = sc('Taigam, Ojutai Master', '{2}{W}{U}', 'Legendary Creature — Human Monk', "Instant, sorcery, and Dragon spells you control can't be countered.\nWhenever you cast an instant or sorcery spell from your hand, if Taigam attacked this turn, that spell gains rebound.", { p: '3', t: '4' });
  auto(S);
  const GAIN = sc('Small Gain', '{W}', 'Instant', 'You gain 2 life.');
  for (const attacked of [true, false]) {
    const t = base(); main(t); const tg = mk(t, 0, 'battlefield', S); if (attacked) tg.attackedTurn = t.game.turnNumber;
    const { c } = cast(t, GAIN);
    check(attacked ? 'the spell is exiled with rebound' : 'no rebound if Taigam did not attack', attacked ? has(t.P(0).deck.exile, c) && (t.game.delayedTriggers || []).some(x => x.sourceId === c.instanceId) : has(gy(t), c), JSON.stringify([has(gy(t),c), has(t.P(0).deck.exile,c), life(t)]));
  }
}

{
  const t = base(); main(t); mk(t, 0, 'battlefield', sc('Taigam, Ojutai Master', '{2}{W}{U}', 'Legendary Creature — Human Monk', "Instant, sorcery, and Dragon spells you control can't be countered.", { p: '3', t: '4' }));
  const cards = [mk(t, 0, 'hand', sc('Small Gain', '{W}', 'Instant', 'You gain 2 life.')), mk(t, 0, 'hand', sc('Some Bear', '{2}', 'Creature — Bear', '', { p: '2', t: '2' }))];
  const [i, bear] = cards.map(x => { const c = t.P(0).deck.hand.find(y => y.instanceId === x.instanceId); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(c), 1); c.zone = 'stack'; const o = { id: `st-${c.instanceId}`, kind: 'spell', controllerId: pid(t, 0), ownerId: pid(t, 0), card: c, effects: [], to: 'graveyard' }; t.game.stack = [...(t.game.stack || []), o]; return o; });
  const counter = o => applyEffects(t.game, opp(t), compileEffectText('Counter target spell.', {}).effects, { sourceId: null, stack0: o.id });
  counter(i); counter(bear);
  check('Taigam: your instant cannot be countered', t.game.stack.some(x => x.id === i.id), '');
  check('Taigam: your Bear can be', !t.game.stack.some(x => x.id === bear.id), '');
}

section('Vulpine Harvester');
{
  const S = sc('Vulpine Harvester', '{3}{W}', 'Creature — Phyrexian Fox', 'Whenever one or more Phyrexians you control attack, return target artifact card from your graveyard to the battlefield if its mana value is less than or equal to their total power.', { p: '3', t: '3' });
  auto(S);
  for (const mvv of [3, 4]) {
    const t = base(); const h = mk(t, 0, 'battlefield', S); const rel = mk(t, 0, 'graveyard', sc('Relic', `{${mvv}}`, 'Artifact', '', { cmc: mvv }));
    main(t); t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ instanceId: h.instanceId, defenderId: opp(t) }], blocks: {} };
    fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [h.instanceId], defenderIds: [opp(t)] });
    check(mvv === 3 ? 'mana value 3 returns (power 3)' : 'mana value 4 stays', has(bf(t, 0), rel) === (mvv === 3), JSON.stringify(asked.map(d => d.title)));
  }
}

section('Legolas, Master Archer');
{
  const S = sc('Legolas, Master Archer', '{1}{G}{G}', 'Legendary Creature — Elf Archer', "Reach\nWhenever you cast a spell that targets Legolas, put a +1/+1 counter on Legolas.\nWhenever you cast a spell that targets a creature you don't control, Legolas deals damage equal to its power to up to one target creature.", { p: '1', t: '4', keywords: ['Reach'] });
  auto(S);
  const PING = sc('Ping', '{R}', 'Instant', 'Ping deals 1 damage to target creature.');
  const t = base(); main(t); mk(t, 0, 'battlefield', S); const a = creature(t, 1, 'A', 2, 2); const b = creature(t, 1, 'B', 1, 1);
  let n = 0;
  cast(t, PING, d => d.options?.find(o => o.id === (n++ === 0 ? a.instanceId : b.instanceId))?.id);
  check('Legolas shoots the other creature', !has(bf(t, 1), b), JSON.stringify(asked.map(d => d.title)));
  const t2 = base(); main(t2); mk(t2, 0, 'battlefield', S); const own = creature(t2, 0, 'Own', 2, 2); const c2 = creature(t2, 1, 'C', 1, 1);
  cast(t2, PING, pickers(own.instanceId));
  check('a spell on your own creature does not', has(bf(t2, 1), c2) && !asked.some(d => /up to one/i.test(d.prompt || '')), JSON.stringify(asked.map(d => d.prompt)));
}

{
  const t = base(); main(t); const g = mk(t, 0, 'battlefield', sc('Legolas, Master Archer', '{1}{G}{G}', 'Legendary Creature — Elf Archer', "Whenever you cast a spell that targets Legolas, put a +1/+1 counter on Legolas.\nWhenever you cast a spell that targets a creature you don't control, Legolas deals damage equal to its power to up to one target creature.", { p: '1', t: '4' }));
  cast(t, sc('Ping', '{R}', 'Instant', 'Ping deals 1 damage to target creature.'), pickers(g.instanceId));
  check('a spell on Legolas: a counter, no shot', Number(bf(t, 0).find(x => x.instanceId === g.instanceId)?.counters?.['+1/+1'] || 0) === 1 && !asked.some(d => /power|up to one/i.test(d.prompt || '')), JSON.stringify(asked.map(d => d.prompt)));
}

section("Diviner's Portent");
{
  const S = sc("Diviner's Portent", '{X}{U}{U}{U}', 'Instant', "Roll a d20 and add the number of cards in your hand.\n1—14 | Draw X cards.\n15+ | Scry X, then draw X cards.");
  auto(S);
  for (const extra of [0, 20]) {
    const t = base(); main(t); for (let i = 0; i < extra; i++) mk(t, 0, 'hand', BEAR(`H${i}`)); const h = hand(t);
    cast(t, S, d => d.kind === 'number' ? 2 : d.kind === 'arrange' ? { top: d.cards.map(x => x.id), other: [] } : undefined);
    check(`draws X (${extra ? 'scry row' : 'either row'})`, hand(t) === h + 2, `${h} -> ${hand(t)}`);
    if (extra) check('asked to scry on 15 or more', asked.some(d => d.kind === 'arrange'), JSON.stringify(asked.map(d => d.kind)));
  }
}

section('Tawnos, the Toymaker');
{
  const S = sc('Tawnos, the Toymaker', '{3}{G}{U}', 'Legendary Creature — Human Artificer', 'Whenever you cast a Beast or Bird creature spell, you may copy it, except the copy is an artifact in addition to its other types.', { p: '3', t: '5' });
  auto(S);
  const BEAST = sc('Some Beast', '{2}{G}', 'Creature — Beast', '', { p: '3', t: '3' });
  const t = base(); main(t); mk(t, 0, 'battlefield', S);
  cast(t, BEAST, label(/^Yes/i));
  const all2 = named(t, 0, 'Some Beast'), tok = all2.find(x => x.token);
  check('a token copy and the card', all2.length === 2 && !!tok, `${all2.length}`);
  check('the copy is an artifact creature, the card is not', !!tok && /Artifact Creature/.test(definitionFor(t.game, tok).typeLine) && !/Artifact/.test(definitionFor(t.game, all2.find(x => !x.token)).typeLine), tok && definitionFor(t.game, tok).typeLine);
}

section('Decode Transmissions');
{
  const S = sc('Decode Transmissions', '{2}{B}', 'Sorcery', 'You draw two cards and lose 2 life.\nVoid — If a nonland permanent left the battlefield this turn or a spell was warped this turn, instead you draw two cards and each opponent loses 2 life.');
  auto(S);
  const t = base(); main(t); const h = hand(t), l = life(t), l1 = life(t, 1);
  cast(t, S);
  check('no void: you draw 2 and lose 2', hand(t) === h + 2 && life(t) === l - 2 && life(t, 1) === l1, `${hand(t) - h} ${life(t) - l}`);
  const t2 = base(); main(t2); die(t2, creature(t2, 1, 'A')); const h2 = hand(t2), m = life(t2), m1 = life(t2, 1);
  cast(t2, S);
  check('void: you draw 2, the opponent loses 2', hand(t2) === h2 + 2 && life(t2) === m && life(t2, 1) === m1 - 2, `${hand(t2) - h2} ${life(t2) - m} ${life(t2, 1) - m1}`);
}

section('Panoptic Projektor');
{
  const S = sc('Panoptic Projektor', '{3}', 'Artifact', '{T}: The next face-down creature spell you cast this turn costs {3} less to cast.');
  auto(S);
  const t = base(); main(t); const p = mk(t, 0, 'battlefield', S);
  activate(t, p, /face-down/);
  const M = mk(t, 0, 'hand', sc('Morpher', '{4}{G}', 'Creature — Beast', 'Morph {G}', { p: '4', t: '4' }));
  const cost = modeCost(t.game, t.P(0), M, definitionFor(t.game, M), { id: 'morph', cost: '{3}', faceDown: 'morph' }).cost;
  check('the face-down spell costs nothing', !/[1-9WUBRG]/.test(cost), cost);
  t.game.cardDefinitions[M.definitionId].oracleText = 'Morph {G}';
  play(t, M, label(/Morph|face down/i));
  check('the reduction is used up', !(t.P(0).temporaryPermissions || []).some(x => x.kind === 'b204B-facedown-less'), JSON.stringify(t.P(0).temporaryPermissions));
}

section('negative cases: the wrong kind of spell or attacker does nothing');
{
  const t = base(); main(t); const a = creature(t, 1, 'A', 4, 4); const k = mk(t, 0, 'graveyard', sc("Kozilek's Return", '{2}{R}', 'Instant', "Kozilek's Return deals 2 damage to each creature.\nWhenever you cast an Eldrazi creature spell with mana value 7 or greater, you may exile this card from your graveyard. If you do, this card deals 5 damage to each creature."));
  cast(t, sc('Big Golem', '{7}', 'Creature — Golem', '', { p: '7', t: '9', cmc: 7 }));
  cast(t, sc('Small Eldrazi', '{2}', 'Creature — Eldrazi', '', { p: '2', t: '2', cmc: 2 }));
  check('Kozilek: not for a Golem or a small Eldrazi', has(gy(t), k) && has(bf(t, 1), a) && !asked.length, JSON.stringify(asked.map(d => d.title)));
  const t2 = base(); main(t2); mk(t2, 0, 'battlefield', sc('Tawnos, the Toymaker', '{3}{G}{U}', 'Legendary Creature — Human Artificer', 'Whenever you cast a Beast or Bird creature spell, you may copy it, except the copy is an artifact in addition to its other types.', { p: '3', t: '5' }));
  cast(t2, BEAR('Plain Bear'));
  check('Tawnos: not for a Bear', named(t2, 0, 'Plain Bear').length === 1 && !asked.length);
  const t3 = base(); main(t3); mk(t3, 0, 'battlefield', sc('Bloodlord of Vaasgoth', '{3}{B}{B}', 'Creature — Vampire Warrior', 'Whenever you cast a Vampire creature spell, it gains bloodthirst 3.', { p: '3', t: '3' }));
  t3.game.lostLifeTurn = { [opp(t3)]: t3.game.turnNumber };
  const { c } = cast(t3, BEAR('Plain Bear'));
  check('Bloodlord: not for a Bear', !bf(t3, 0).find(x => x.instanceId === c.instanceId)?.counters?.['+1/+1']);
}

done();
