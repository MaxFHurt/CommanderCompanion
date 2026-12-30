// Card rules batch 84 (agent B): each new card played through the real game (effects-b194B.js).
//   node tests/node/b357.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(357);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes, castOptions } from '../../src/game/casting.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b194B-def-${++uid}`;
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
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const oracle = (name, type, text, x = {}) => card(name, type, text, x);
const pickId = c => d => (d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const run = (t, text) => { const r = compileEffectText(text, { sourceName: "Test Card" }); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }, ); return r; };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && !r.reason && r.ok !== false);
const tryActivate = (t, c, match, i = 0) => {
  const row = abilityRows(t.game, t.P(i), c).find(r => match.test(r.ability.text));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i));
  if (r.ok) settle(t);
  return r;
};

const modesFor = (t, i, c) => castOptions(t.game, t.P(i), c, definitionFor(t.game, c));
const good = s => { const r = supported(s); const u = r.unsupported.filter(x => !x.startsWith('Static')); check(`${s.name} is automatic`, !u.length, JSON.stringify(u)); };
const yes = d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined);
const C = (t, i, name, p, tough, type = 'Creature — Bear', text = '', x = {}) => perm(t, i, name, type, text, { p: String(p), t: String(tough), ...x });

const has2 = (t, c, k) => cardHasKeyword(live(t, c), definitionFor(t.game, live(t, c)), k, t.game);
const full = (s, name = s.name) => { const r = supported(s); const u = r.unsupported; check(`${name} is read`, !u.filter(x => !x.startsWith('Static')).length, JSON.stringify(u)); };
const energy = (t, i = 0) => Number(t.P(i).counters?.energy || 0);
const tokens = (t, i, n) => bf(t, i).filter(c => c.token && definitionFor(t.game, c)?.name === n);

section('Thrilling Encore');
{
  const t = base(); main(t);
  const s = oracle('Thrilling Encore', 'Instant', 'Put onto the battlefield under your control all creature cards in all graveyards that were put there from the battlefield this turn.', { cost: '{4}{B}' });
  full(s);
  const mine = C(t, 0, 'Cub', 2, 2), theirs = C(t, 1, 'Snake', 1, 1), old = mk(t, 0, 'graveyard', BEAR('Old Bones')), art = perm(t, 0, 'Relic', 'Artifact', '');
  const milled = mk(t, 1, 'library', BEAR('Milled')); moveCard(t.game, milled.instanceId, 'graveyard');
  moveCard(t.game, mine.instanceId, 'graveyard'); moveCard(t.game, theirs.instanceId, 'graveyard'); moveCard(t.game, art.instanceId, 'graveyard');
  cast(t, s);
  check('both dead creatures come back under my control', has(bf(t, 0), mine) && has(bf(t, 0), theirs), JSON.stringify(bf(t, 0).map(c => def(t, c))));
  check('not a card that did not come from the battlefield, not a noncreature', has(gy(t, 0), old) && has(gy(t, 1), milled) && has(gy(t, 0), art));
}
{ // a creature sacrificed as a cost counts too (old bug: cost sacrifices were not marked)
  const t = base(); main(t);
  const altar = perm(t, 0, 'Altar', 'Artifact', 'Sacrifice a creature: You gain 1 life.'), cub = C(t, 0, 'Cub', 2, 2);
  activate(t, altar, /gain 1 life/i, pickId(cub));
  check('sacrificed as a cost: marked as put there from the battlefield', gy(t, 0).find(c => c.instanceId === cub.instanceId)?.fromBattlefieldTurn === t.game.turnNumber);
}

section('Gerrard\'s Hourglass Pendant');
{
  const t = base(); main(t);
  const s = oracle('Gerrard\'s Hourglass Pendant', 'Legendary Artifact', 'Flash\nIf a player would begin an extra turn, that player skips that turn instead.\n{4}, {T}, Exile Gerrard\'s Hourglass Pendant: Return to the battlefield tapped all artifact, creature, enchantment, and land cards in your graveyard that were put there from the battlefield this turn.', { cost: '{1}', keywords: ['Flash'] });
  const p = mk(t, 0, 'battlefield', s);
  const cub = C(t, 0, 'Cub', 2, 2), host = C(t, 0, 'Host', 2, 2), art = perm(t, 0, 'Relic', 'Artifact', ''), aura = perm(t, 0, 'Blessing', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'), old = mk(t, 0, 'graveyard', BEAR('Old Bones'));
  aura.attachedTo = cub.instanceId;
  for (const c of [cub, art, aura]) moveCard(t.game, c.instanceId, 'graveyard');
  mana(t); const r = activate(t, p, /Return to the battlefield/i, pickId(host));
  check('activates and is exiled', r.ok && !has(bf(t, 0), p) && zoneOf(t, p) === 'exile', r.error);
  check('the dead permanents return tapped', has(bf(t, 0), cub) && has(bf(t, 0), art) && live(t, cub).tapped && live(t, art).tapped);
  check('the Aura comes back attached to something there already', has(bf(t, 0), aura) && live(t, aura).attachedTo === host.instanceId, JSON.stringify([zoneOf(t, aura), live(t, aura).attachedTo]));
  check('an old graveyard card stays', has(gy(t, 0), old));
}

{ // the first line: extra turns are skipped (old gap: never enforced)
  for (const has1 of [true, false]) {
    const t = base(); main(t);
    if (has1) perm(t, 1, 'Gerrard\'s Hourglass Pendant', 'Legendary Artifact', 'Flash\nIf a player would begin an extra turn, that player skips that turn instead.');
    t.game.extraTurnQueue = [pid(t, 0)];
    advanceTurn(t.game);
    check(has1 ? 'the extra turn is skipped' : 'without it the extra turn happens', t.game.activePlayerId === pid(t, has1 ? 1 : 0));
  }
}

section('Lich\'s Relic');
{
  const t = base(); main(t);
  const s = oracle('Lich\'s Relic', 'Artifact — Equipment', 'When this Equipment enters, you may pay {2}. When you do, for each opponent, destroy up to one target creature or planeswalker that player controls.\nEquipped creature gets +2/+1.\nEquip {2}', { cost: '{B}' });
  full(s);
  const mine = C(t, 0, 'Mine', 2, 2), theirs = C(t, 1, 'Theirs', 2, 2), rock = perm(t, 1, 'Rock', 'Artifact', '');
  const e = mk(t, 0, 'battlefield', s); mana(t);
  enter(t, e, d => (d.options?.some(o => o.id === 'pay') ? 'pay' : d.options?.some(o => o.id === theirs.instanceId) ? theirs.instanceId : undefined));
  check('their creature is destroyed', has(gy(t, 1), theirs));
  check('only creatures and planeswalkers offered', !asked.some(d => d.options?.some(o => o.id === rock.instanceId || o.id === mine.instanceId)));
  const t2 = base(); main(t2); const th = C(t2, 1, 'Theirs', 2, 2); const e2 = mk(t2, 0, 'battlefield', s); mana(t2);
  enter(t2, e2, d => (d.options?.some(o => o.id === 'no') ? 'no' : undefined));
  check('not paid: nothing destroyed', has(bf(t2, 1), th));
}

section('Lord Xander, the Collector');
{
  const t = base(); main(t);
  const s = oracle('Lord Xander, the Collector', 'Legendary Creature — Vampire Demon Noble', 'When Lord Xander enters, target opponent discards half the cards in their hand, rounded down.\nWhenever Lord Xander attacks, defending player mills half their library, rounded down.\nWhen Lord Xander dies, target opponent sacrifices half the nonland permanents they control of their choice, rounded down.', { p: '6', t: '6' });
  full(s);
  const x = mk(t, 0, 'battlefield', s);
  const hand5 = [1, 2, 3, 4, 5].map(i => mk(t, 1, 'hand', BEAR(`H${i}`)));
  enter(t, x);
  check('opponent discards 2 of 5 (their choice)', t.P(1).deck.hand.length === 3 && asked.some(d => d.playerId === pid(t, 1)), `${t.P(1).deck.hand.length}`);
  void hand5;
  const mine = lib(t, 0).length, theirs = lib(t, 1).length;
  attack(t, [live(t, x)]);
  check('the defender mills half of THEIR library', lib(t, 1).length === theirs - Math.floor(theirs / 2) && lib(t, 0).length === mine, `${theirs}->${lib(t, 1).length}, mine ${mine}->${lib(t, 0).length}`);
  const perms = [1, 2, 3, 4, 5].map(i => C(t, 1, `P${i}`, 2, 2)), land = perm(t, 1, 'Test Isle', 'Land', '');
  die(t, live(t, x));
  check('opponent sacrifices 2 of 5 nonland permanents, no land', perms.filter(c => has(bf(t, 1), c)).length === 3 && has(bf(t, 1), land), `${perms.filter(c => has(bf(t, 1), c)).length}`);
}

section('Abigale, Eloquent First-Year');
{
  const t = base(); main(t);
  const s = oracle('Abigale, Eloquent First-Year', 'Legendary Creature — Bird Bard', 'Flying, first strike, lifelink\nWhen Abigale enters, up to one other target creature loses all abilities. Put a flying counter, a first strike counter, and a lifelink counter on that creature.', { p: '1', t: '1', keywords: ['Flying', 'First strike', 'Lifelink'] });
  full(s);
  const foe = C(t, 1, 'Troll', 3, 3, 'Creature — Troll', 'Trample\nDeathtouch', { keywords: ['Trample', 'Deathtouch'] });
  const a = mk(t, 0, 'battlefield', s);
  enter(t, a, pickId(foe));
  check('loses its own abilities', !has2(t, foe, 'trample') && !has2(t, foe, 'deathtouch'));
  check('has the three counter keywords', has2(t, foe, 'flying') && has2(t, foe, 'first strike') && has2(t, foe, 'lifelink'), JSON.stringify(live(t, foe).counters));
  check('Abigale is not offered', !asked.some(d => d.options?.some(o => o.id === a.instanceId)));
}

section('Motivated Pony');
for (const food of [true, false]) {
  const t = base(); main(t);
  const s = oracle('Motivated Pony', 'Creature — Horse', 'Trample, haste\nWhenever this creature attacks, attacking creatures get +1/+1 until end of turn. If a Food entered the battlefield under your control this turn, untap those creatures and they get an additional +2/+2 until end of turn.', { p: '4', t: '5', keywords: ['Trample', 'Haste'] });
  if (food) full(s);
  const pony = mk(t, 0, 'battlefield', s), cub = C(t, 0, 'Cub', 2, 2), stay = C(t, 0, 'Stay', 1, 1);
  if (food) cast(t, oracle('Snack', 'Sorcery', 'Create a Food token.'));
  attack(t, [pony, cub]);
  const p = effectivePower(live(t, cub), definitionFor(t.game, live(t, cub)), t.game);
  check(food ? 'with a Food: +3/+3 and untapped' : 'without: +1/+1 and tapped', food ? p === 5 && !live(t, cub).tapped && !live(t, pony).tapped : p === 3 && live(t, cub).tapped, `${p} ${live(t, cub).tapped}`);
  check('a creature that is not attacking is not pumped', effectivePower(live(t, stay), definitionFor(t.game, live(t, stay)), t.game) === 1);
}

section('Thrull Parasite');
{
  const t = base(); main(t);
  const s = oracle('Thrull Parasite', 'Creature — Thrull', 'Extort\n{T}, Pay 2 life: Remove a counter from target nonland permanent.', { p: '1', t: '1', keywords: ['Extort'] });
  full(s);
  const par = mk(t, 0, 'battlefield', s), foe = C(t, 1, 'Foe', 2, 2); foe.counters = { '+1/+1': 2, shield: 1 };
  const l0 = life(t);
  const r = activate(t, par, /Remove a counter/i, d => (d.options?.some(o => o.id === 'shield') ? 'shield' : d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined));
  check('pays 2 life, taps, removes the chosen counter', r.ok && life(t) === l0 - 2 && live(t, par).tapped && !live(t, foe).counters.shield && live(t, foe).counters['+1/+1'] === 2, `${r.error} ${life(t)} ${JSON.stringify(live(t, foe).counters)}`);
}

section('Sanctuary Warden');
{
  const t = base(); main(t);
  const s = oracle('Sanctuary Warden', 'Creature — Angel Soldier', 'Flying\nThis creature enters with two shield counters on it.\nWhenever this creature enters or attacks, you may remove a counter from a creature or planeswalker you control. If you do, draw a card and create a 1/1 green and white Citizen creature token.', { p: '5', t: '5', keywords: ['Flying'] });
  full(s);
  const w = mk(t, 0, 'battlefield', s); w.counters = { shield: 2 };
  const h0 = hand(t);
  enter(t, w, d => (d.options?.some(o => o.id === `${w.instanceId}|shield`) ? `${w.instanceId}|shield` : undefined));
  check('removes one shield counter, draws, makes a Citizen', live(t, w).counters.shield === 1 && hand(t) === h0 + 1 && tokens(t, 0, 'Citizen').length === 1, `${JSON.stringify(live(t, w).counters)} ${hand(t)}`);
  enter(t, live(t, w), d => (d.allowNone ? null : undefined));
  check('declined: nothing happens', live(t, w).counters.shield === 1 && hand(t) === h0 + 1 && tokens(t, 0, 'Citizen').length === 1);
}

section('Aether Spike');
for (const [x, pay, countered] of [[3, 'no', true], [3, 'pay', false], [0, 'no', false]]) {
  const t = base(); main(t);
  const s = oracle('Aether Spike', 'Instant', 'Choose target spell. You get {E}{E} (two energy counters), then you may pay any amount of {E}. Counter that spell unless its controller pays {1} for each {E} paid this way.', { cost: '{1}{U}' });
  if (x && countered) full(s);
  t.P(0).counters = { energy: 2 };
  const bolt = mk(t, 1, 'hand', card('Zap', 'Instant', 'You gain 5 life.', { cost: '{1}' }));
  const spike = mk(t, 0, 'hand', { ...s }); mana(t, 0); mana(t, 1);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const l1 = life(t, 1);
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1));
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: spike.instanceId }, t.as(0));
  settle(t, d => (d.kind === 'choose-one' && d.options.some(o => o.id === bolt.instanceId || t.game.stack.some(q => q.id === o.id && q.card?.instanceId === bolt.instanceId)) ? undefined : d.kind === 'number' ? x : d.options?.some(o => o.id === 'pay') ? pay : undefined));
  check(`X=${x}, ${pay}: ${countered ? 'countered' : 'resolves'}; energy ${4 - x}`, r1.ok && r2.ok && (life(t, 1) === l1) === countered && energy(t) === 4 - x, `${r1.error} ${r2.error} life ${l1}->${life(t, 1)} e ${energy(t)}`);
}

section('Suppression Ray');
{
  const t = base(); main(t);
  const s = oracle('Suppression Ray', 'Sorcery', 'Tap all creatures target player controls. You may pay any amount of {E}. If you do, choose up to that many creatures tapped this way. Put a stun counter on each of them.', { cost: '{3}{W}' });
  full(s);
  const a = C(t, 1, 'A', 2, 2), b = C(t, 1, 'B', 2, 2), c = C(t, 1, 'C', 2, 2), d0 = C(t, 1, 'D', 2, 2); d0.tapped = true;
  t.P(0).counters = { energy: 2 };
  cast(t, s, d => (d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId) ? [a.instanceId] : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('all their creatures tapped', live(t, a).tapped && live(t, b).tapped && live(t, c).tapped);
  check('one stun counter, one energy paid', live(t, a).counters.stun === 1 && !live(t, b).counters.stun && energy(t) === 1, `${JSON.stringify(live(t, a).counters)} ${energy(t)}`);
  check('a creature that was already tapped is not offered', !asked.some(d => d.kind === 'choose-many' && d.options.some(o => o.id === d0.instanceId)));
}

section('Hate Mirage');
{
  const t = base(); main(t);
  const s = oracle('Hate Mirage', 'Sorcery', 'Choose up to two target creatures you don\'t control. For each of those creatures, create a token that\'s a copy of that creature. Those tokens gain haste. Exile them at the beginning of the next end step.', { cost: '{3}{R}' });
  full(s);
  const a = C(t, 1, 'Aaa', 3, 3), b = C(t, 1, 'Bbb', 4, 4), mine = C(t, 0, 'Mine', 2, 2);
  cast(t, s, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('a hasty copy of each, under my control', tokens(t, 0, 'Aaa').length === 1 && tokens(t, 0, 'Bbb').length === 1 && has2(t, tokens(t, 0, 'Aaa')[0], 'haste'), JSON.stringify(bf(t, 0).map(c => def(t, c))));
  check('my own creature is not offered', !asked.some(d => d.options?.some(o => o.id === mine.instanceId)));
  fire(t, { type: 'end-step', sourceId: null, controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('both copies exiled at the end step', !tokens(t, 0, 'Aaa').length && !tokens(t, 0, 'Bbb').length);
}

section('Open into Wonder');
{
  const t = base(); main(t);
  const s = oracle('Open into Wonder', 'Sorcery', 'X target creatures can\'t be blocked this turn. Until end of turn, those creatures gain "Whenever this creature deals combat damage to a player, draw a card."', { cost: '{X}{U}{U}' });
  full(s);
  const a = C(t, 0, 'Aaa', 2, 2), b = C(t, 0, 'Bbb', 2, 2), c = C(t, 0, 'Ccc', 2, 2), wall = C(t, 1, 'Wall', 0, 5);
  cast(t, s, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  const h0 = hand(t);
  attack(t, [a, b, c]);
  let blocked = null; try { block(t, [[a, wall]]); blocked = true; } catch { blocked = false; }
  check('a chosen creature cannot be blocked', blocked === false);
    t.ctl.dispatch({ type: 'block', assignments: [] }, t.as(1)); settle(t);
  for (let n = 0; n < 4 && hand(t) < h0 + 2; n++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); }
  check('draws one for each of the two chosen creatures, not the third', hand(t) === h0 + 2, `${h0} -> ${hand(t)}`);
}

section('Vendilion Clique');
{
  const t = base(); main(t);
  const s = oracle('Vendilion Clique', 'Legendary Creature — Faerie Wizard', 'Flash\nFlying\nWhen Vendilion Clique enters, look at target player\'s hand. You may choose a nonland card from it. If you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card.', { p: '3', t: '1', keywords: ['Flash', 'Flying'] });
  full(s);
  const v = mk(t, 0, 'battlefield', s), bomb = mk(t, 1, 'hand', BEAR('Bomb')), isle = mk(t, 1, 'hand', LAND());
  const n = t.P(1).deck.hand.length, L = lib(t, 1).length;
  enter(t, v, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.options?.some(o => o.id === bomb.instanceId) ? bomb.instanceId : undefined));
  check('chosen card goes to the bottom and they draw', lib(t, 1).at(-1)?.instanceId === bomb.instanceId && t.P(1).deck.hand.length === n && lib(t, 1).length === L, `${t.P(1).deck.hand.length} ${n}`);
  check('lands are not offered', !asked.some(d => d.options?.some(o => o.id === isle.instanceId)));
  enter(t, v, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.allowNone ? null : undefined));
  check('declined: nothing moves, no draw', lib(t, 1).length === L && t.P(1).deck.hand.length === n);
}

section('Intellect Devourer');
{
  const t = base(); main(t);
  const s = oracle('Intellect Devourer', 'Creature — Horror', 'Devour Intellect — When this creature enters, each opponent exiles a card from their hand until this creature leaves the battlefield.\nBody Thief — You may play lands and cast spells from among cards exiled with this creature. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.', { p: '2', t: '4' });
  full(s);
  check('fully automatic', supported(s).fullyAutomated, JSON.stringify(supported(s).unsupported));
  const d = mk(t, 0, 'battlefield', s), theirs = mk(t, 1, 'hand', card('Red Thing', 'Creature — Goblin', '', { p: '1', t: '1', cost: '{R}' })), other = mk(t, 1, 'hand', BEAR('Other'));
  enter(t, d, pickId(theirs));
  check('their chosen card is exiled', zoneOf(t, theirs) === 'exile' && has(t.P(1).deck.hand, other), zoneOf(t, theirs));
  t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'U', delta: 1, amount: 1 });
  const r = t.ctl.dispatch({ type: 'play', instanceId: theirs.instanceId }, t.as(0)); if (r.ok) settle(t);
  check('I cast it, paying red with blue', r.ok && has(bf(t, 0), theirs), `${r.error} ${zoneOf(t, theirs)}`);
  const t2 = base(); main(t2);
  const d2 = mk(t2, 0, 'battlefield', s), h = mk(t2, 1, 'hand', BEAR('Held'));
  enter(t2, d2);
  die(t2, live(t2, d2));
  check('it leaves: the card returns to their hand', has(t2.P(1).deck.hand, h), zoneOf(t2, h));
}

section('Apostle\'s Blessing');
{
  const t = base(); main(t);
  const s = oracle('Apostle\'s Blessing', 'Instant', 'Target artifact or creature you control gains protection from artifacts or from the color of your choice until end of turn.', { cost: '{1}{W/P}' });
  full(s);
  const a = C(t, 0, 'Aaa', 2, 2), foeRock = perm(t, 1, 'Rock', 'Artifact', '');
  cast(t, s, d => (d.options?.some(o => o.id === 'red') ? 'red' : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('protection from the chosen colour', has2(t, a, 'protection from red'), JSON.stringify(live(t, a).temporaryEffects));
  cast(t, s, d => (d.options?.some(o => o.id === 'artifacts') ? 'artifacts' : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('protection from artifacts', has2(t, a, 'protection from artifacts'));
  const golem = C(t, 1, 'Golem', 3, 3, 'Artifact Creature — Golem');
  attack(t, [a]);
  let blocked = true; try { block(t, [[a, golem]]); } catch { blocked = false; }
  check('an artifact creature cannot block it', !blocked && !!foeRock);
}

section('Shilgengar, Sire of Famine');
{
  const t = base(); main(t);
  const s = oracle('Shilgengar, Sire of Famine', 'Legendary Creature — Elder Demon', 'Flying\nSacrifice another creature: Create a Blood token. If you sacrificed an Angel this way, create a number of Blood tokens equal to its toughness instead.\n{W/B}{W/B}{W/B}, Sacrifice six Blood tokens: Return each creature card from your graveyard to the battlefield with a finality counter on it. Those creatures are Vampires in addition to their other types.', { p: '5', t: '5', keywords: ['Flying'] });
  full(s);
  const sh = mk(t, 0, 'battlefield', s), cub = C(t, 0, 'Cub', 2, 2);
  activate(t, sh, /Create a Blood token/i, pickId(cub));
  check('a bear: one Blood', tokens(t, 0, 'Blood').length === 1, `${tokens(t, 0, 'Blood').length}`);
  const angel = C(t, 0, 'Seraph', 5, 6, 'Creature — Angel');
  activate(t, sh, /Create a Blood token/i, pickId(angel));
  check('an Angel: Blood equal to its toughness instead', tokens(t, 0, 'Blood').length === 7, `${tokens(t, 0, 'Blood').length}`);
  mana(t);
  const r = activate(t, sh, /Return each creature card/i);
  check('six Blood sacrificed', r.ok && tokens(t, 0, 'Blood').length === 1, `${r.error} ${tokens(t, 0, 'Blood').length}`);
  check('the creatures return with finality counters, as Vampires too', has(bf(t, 0), angel) && has(bf(t, 0), cub) && live(t, cub).counters.finality === 1 && (live(t, cub).temporaryEffects || []).some(e => e.subtypes?.includes('Vampire')));
}

section('Kain, Traitorous Dragoon');
{
  const t = base(); main(t);
  const s = oracle('Kain, Traitorous Dragoon', 'Legendary Creature — Human Knight', 'Jump — During your turn, Kain has flying.\nWhenever Kain deals combat damage to a player, that player gains control of Kain. If they do, you draw that many cards, create that many tapped Treasure tokens, then lose that much life.', { p: '2', t: '4' });
  full(s);
  const k = mk(t, 0, 'battlefield', s);
  main(t); check('flying on my turn', has2(t, k, 'flying'));
  const h0 = hand(t), l0 = life(t);
  fire(t, { type: 'combat-damage-player', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2, power: 2 });
  check('they control Kain', has(bf(t, 1), k), JSON.stringify([zoneOf(t, k)]));
  check('I draw 2, make 2 tapped Treasures, lose 2', hand(t) === h0 + 2 && tokens(t, 0, 'Treasure').length === 2 && tokens(t, 0, 'Treasure').every(c => c.tapped) && life(t) === l0 - 2, `${hand(t) - h0} ${tokens(t, 0, 'Treasure').length} ${l0 - life(t)}`);
}

done();
