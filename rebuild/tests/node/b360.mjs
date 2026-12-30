// Card rules batch 85 (agent B): each new card played through the real game (effects-b195B.js).
//   node tests/node/b360.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(360);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn, cleanupEndCombatEffects } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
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
  const d = scryfallToDefinition(scry), id = `b195B-def-${++uid}`;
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


const T = name => ({ name });
const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
const upkeep = (t, i, pick) => fire(t, { type: 'upkeep', playerId: pid(t, i), controllerId: pid(t, i) }, pick);
const autoOf = (t, c) => analyzeDefinitionSupport(definitionFor(t.game, c));

section('Breaching Leviathan');
{
  const text = "When this creature enters, if you cast it from your hand, tap all nonblue creatures. Those creatures don't untap during their controllers' next untap steps.";
  const t = base(); main(t);
  const g = creature(t, 1, 'Green Bear', 2, 2, 'Creature — Bear', { colors: ['G'] });
  const u = creature(t, 1, 'Blue Bear', 2, 2, 'Creature — Bear', { colors: ['U'] });
  cast(t, card('Breaching Leviathan', 'Creature — Leviathan', text, { p: '9', t: '9' }));
  check('nonblue creature is tapped', g.tapped === true, String(g.tapped));
  check('blue creature is not', !u.tapped);
  t.game.activePlayerId = pid(t, 0); advanceTurn(t.game);
  const t2 = base(); main(t2);
  const g2 = creature(t2, 1, 'Green Bear', 2, 2, 'Creature — Bear', { colors: ['G'] });
  enter(t2, perm(t2, 0, 'Breaching Leviathan', 'Creature — Leviathan', text, { p: '9', t: '9' }));
  check('not cast from hand: nothing', !g2.tapped);
}

section('Stillness in Motion');
{
  const text = 'At the beginning of your upkeep, mill three cards. Then if your library has no cards in it, exile this enchantment and put five cards from your graveyard on top of your library in any order.';
  const t = base(); main(t);
  const s = perm(t, 0, 'Stillness in Motion', 'Enchantment', text);
  const h0 = lib(t).length;
  upkeep(t, 0);
  check('mills three', lib(t).length === h0 - 3 && has(bf(t, 0), s), `${h0} ${lib(t).length}`);
  const t2 = base(); main(t2);
  const s2 = perm(t2, 0, 'Stillness in Motion', 'Enchantment', text);
  const olds = [mk(t2, 0, 'graveyard', BEAR('Old1')), mk(t2, 0, 'graveyard', BEAR('Old2')), mk(t2, 0, 'graveyard', BEAR('Old3')), mk(t2, 0, 'graveyard', BEAR('Old4'))];
  lib(t2).splice(2).forEach(c => { c.zone = 'exile'; t2.P(0).deck.exile.push(c); });
  let firstId;
  upkeep(t2, 0, d => { if (d.kind === 'choose-many') { firstId = olds[2].instanceId; return [olds[2].instanceId, olds[0].instanceId, olds[1].instanceId, olds[3].instanceId, d.options[d.options.length - 1].id]; } });
  check('library empty: five on top, first pick on top', lib(t2).length === 5 && lib(t2)[0].instanceId === firstId, `${lib(t2).length} ${def(t2, lib(t2)[0] || {})}`);
  check('the enchantment is exiled', !has(bf(t2, 0), s2) && has(t2.P(0).deck.exile, s2));
}

section('Cruel Reality');
{
  const text = "Enchant player\nAt the beginning of enchanted player's upkeep, that player sacrifices a creature or planeswalker of their choice. If the player can't, they lose 5 life.";
  const t = base(); main(t);
  const a = perm(t, 0, 'Cruel Reality', 'Enchantment — Aura Curse', text);
  a.attachedTo = pid(t, 1);
  const x = creature(t, 1, 'One'), y = creature(t, 1, 'Two');
  step(t, 1);
  const l0 = life(t, 1);
  upkeep(t, 1, d => (d.options?.some(o => o.id === y.instanceId) ? [y.instanceId] : undefined));
  check('the enchanted player sacrifices their choice', has(gy(t, 1), y) && has(bf(t, 1), x) && life(t, 1) === l0, `${bf(t, 1).length} ${life(t, 1)}`);
  die(t, x);
  upkeep(t, 1);
  check('nothing to sacrifice: loses 5', life(t, 1) === l0 - 5, `${l0} ${life(t, 1)}`);
  step(t, 0); upkeep(t, 0);
  check('not on another player\u2019s upkeep', life(t, 1) === l0 - 5);
}

section('Magister of Worth');
{
  const text = 'Flying\nWill of the council — When this creature enters, starting with you, each player votes for grace or condemnation. If grace gets more votes, each player returns each creature card from their graveyard to the battlefield. If condemnation gets more votes or the vote is tied, destroy all creatures other than this creature.';
  const t = base(); main(t);
  const mine = mk(t, 0, 'graveyard', BEAR('Dead Mine')), theirs = mk(t, 1, 'graveyard', BEAR('Dead Theirs'));
  const m = perm(t, 0, 'Magister of Worth', 'Creature — Angel', text, { p: '4', t: '4' });
  enter(t, m, d => (d.options?.some(o => o.id === 'grace') ? 'grace' : undefined));
  check('grace: both return to their owners', has(bf(t, 0), mine) && has(bf(t, 1), theirs));
  const t2 = base(); main(t2);
  const a = creature(t2, 1, 'Alive'), m2 = perm(t2, 0, 'Magister of Worth', 'Creature — Angel', text, { p: '4', t: '4' });
  enter(t2, m2, d => (d.options?.some(o => o.id === 'grace') ? (d.playerId === pid(t2, 0) ? 'grace' : 'condemnation') : undefined));
  check('a tie destroys the others', has(gy(t2, 1), a) && has(bf(t2, 0), m2));
}

section('Sail into the West');
{
  const text = 'Will of the council — Starting with you, each player votes for return or embark. If return gets more votes, each player returns up to two cards from their graveyard to their hand, then you exile Sail into the West. If embark gets more votes or the vote is tied, each player may discard their hand and draw seven cards.';
  const t = base(); main(t);
  const a = mk(t, 0, 'graveyard', BEAR('A')), b = mk(t, 1, 'graveyard', BEAR('B'));
  const { c } = cast(t, card('Sail into the West', 'Instant', text), d => (d.options?.some(o => o.id === 'return') ? 'return' : undefined));
  check('return: each gets cards back', has(t.P(0).deck.hand, a) && has(t.P(1).deck.hand, b));
  check('and the spell is exiled', has(t.P(0).deck.exile, c));
  const t2 = base(); main(t2);
  cast(t2, card('Sail into the West', 'Instant', text), d => (d.options?.some(o => o.id === 'return') ? 'embark' : d.options?.some(o => o.id === 'yes') ? (d.playerId === pid(t2, 0) ? 'yes' : 'no') : undefined));
  check('embark: only who says yes draws seven', hand(t2, 0) === 7 && hand(t2, 1) === 0, `${hand(t2, 0)} ${hand(t2, 1)}`);
}

section('Khorvath\u2019s Fury');
{
  const text = "For each player, choose friend or foe. Each friend discards all cards from their hand, then draws that many cards plus one. Khorvath's Fury deals damage to each foe equal to the number of cards in their hand.";
  const t = base(); main(t);
  mk(t, 0, 'hand', BEAR('H1')); mk(t, 0, 'hand', BEAR('H2'));
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', BEAR(`F${i}`));
  const l1 = life(t, 1), l0 = life(t, 0);
  cast(t, card("Khorvath's Fury", 'Sorcery', text), d => (d.options?.some(o => o.id === 'friend') ? (d.title.includes(t.P(0).displayName) && !d.prompt.startsWith(t.P(1).displayName) && d.prompt.startsWith(t.P(0).displayName) ? 'friend' : 'foe') : undefined));
  check('friend draws that many plus one', hand(t, 0) === 3 && gy(t, 0).length >= 2, `${hand(t, 0)}`);
  check('foe takes damage equal to hand size', life(t, 1) === l1 - 3 && life(t, 0) === l0, `${l1} ${life(t, 1)}`);
}

section('Pox');
{
  const text = 'Each player loses a third of their life, then discards a third of the cards in their hand, then sacrifices a third of the creatures they control of their choice, then sacrifices a third of the lands they control of their choice. Round up each time.';
  const t = base(); main(t);
  for (const i of [0, 1]) { for (let n = 0; n < 4; n++) { mk(t, i, 'hand', BEAR(`h${i}${n}`)); creature(t, i, `c${i}${n}`); mk(t, i, 'battlefield', LAND()); } }
  const l0 = life(t, 0), l1 = life(t, 1);
  cast(t, card('Pox', 'Sorcery', text));
  check('life: a third rounded up', life(t, 0) === l0 - Math.ceil(l0 / 3) && life(t, 1) === l1 - Math.ceil(l1 / 3), `${life(t, 0)} ${life(t, 1)}`);
  check('hand: 4 -> 2', hand(t, 0) === 2 && hand(t, 1) === 2, `${hand(t, 0)} ${hand(t, 1)}`);
  const count = (i, re) => bf(t, i).filter(c => re.test(definitionFor(t.game, c).typeLine)).length;
  check('creatures: 4 -> 2', count(0, /Creature/) === 2 && count(1, /Creature/) === 2, `${count(0, /Creature/)}`);
  check('lands: 4 -> 2', count(1, /Land/) === 2, `${count(1, /Land/)}`);
}

section('Curator of Destinies');
{
  const text = "This spell can't be countered.\nFlying\nWhen this creature enters, look at the top five cards of your library and separate them into a face-down pile and a face-up pile. An opponent chooses one of those piles. Put that pile into your hand and the other into your graveyard.";
  const t = base(); main(t);
  const five = top(t, 0, [BEAR('P1'), BEAR('P2'), BEAR('P3'), BEAR('P4'), BEAR('P5')]);
  enter(t, perm(t, 0, 'Curator of Destinies', 'Creature — Sphinx', text, { p: '5', t: '5' }), d => {
    if (d.kind === 'choose-many') return [five[0].instanceId, five[1].instanceId];
    if (d.options?.some(o => o.id === 'down')) { const up = d.options.find(o => o.id === 'up').label; check('the opponent chooses and sees only the face-up cards', d.playerId === pid(t, 1) && /P3, P4, P5/.test(up) && !/P1|P2/.test(up), JSON.stringify(d).slice(0, 600)); return 'up'; }
  });
  check('chosen pile to hand', [2, 3, 4].every(i => has(t.P(0).deck.hand, five[i])), `${hand(t)}`);
  check('other pile to graveyard', [0, 1].every(i => has(gy(t), five[i])));
}

section('Zameck Guildmage');
{
  const text = '{G}{U}: This turn, each creature you control enters with an additional +1/+1 counter on it.\n{G}{U}, Remove a +1/+1 counter from a creature you control: Draw a card.';
  const t = base(); main(t); mana(t);
  const z = perm(t, 0, 'Zameck Guildmage', 'Creature — Elf Wizard', text, { p: '2', t: '2' });
  const before = creature(t, 0, 'Before');
  const r = activate(t, z, /enters with/);
  check('activated', r.ok, r.error);
  const { c } = cast(t, BEAR('New'));
  const n = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('the new creature has the counter', n?.counters?.['+1/+1'] === 1, JSON.stringify(n?.counters));
  check('old creature unchanged', !before.counters?.['+1/+1']);
  advanceTurn(t.game); advanceTurn(t.game); main(t);
  const { c: c2 } = cast(t, BEAR('Later'));
  check('next turn: no counter', !bf(t, 0).find(x => x.instanceId === c2.instanceId)?.counters?.['+1/+1']);
}

section('Trench Behemoth');
{
  const text = 'Landfall — Whenever a land you control enters, target creature an opponent controls attacks during its controller\'s next combat phase if able.';
  const t = base(); main(t);
  const foe = creature(t, 1, 'Foe'), mine = creature(t, 0, 'Mine');
  perm(t, 0, 'Trench Behemoth', 'Creature — Kraken', text, { p: '7', t: '7' });
  const land = mk(t, 0, 'battlefield', LAND());
  fire(t, { type: 'enters-battlefield', sourceId: land.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Land', definitionId: land.definitionId });
  const req = () => validateRequiredAttackers({ game: { ...t.game, activePlayerId: pid(t, 1), phase: 'declare-attackers' }, player: t.P(1), draft: [] });
  check('must attack', !req().legal, JSON.stringify(req()));
  step(t, 0); cleanupEndCombatEffects(t.game);
  check('not ended by another player\u2019s combat', !req().legal);
  step(t, 1); cleanupEndCombatEffects(t.game);
  check('ended after its controller\u2019s combat', req().legal);
}

section('Excava');
{
  const text = "Flying, haste\nWhenever Excava attacks, return up to one target artifact, creature, or non-Aura enchantment card with mana value 3 or less from your graveyard to the battlefield with a finality counter on it. It's a 1/1 Spirit creature with flying in addition to its other types. (If a creature with a finality counter on it would die, exile it instead.)";
  const t = base(); main(t);
  const x = perm(t, 0, 'Excava, the Risen Past', 'Legendary Creature — Spirit Horse', text, { p: '3', t: '3' });
  const rock = mk(t, 0, 'graveyard', card('Rock', 'Artifact', '', { cmc: 2 }));
  fire(t, { type: 'attacks', sourceId: x.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1), definitionId: x.definitionId, typeLine: 'Creature' });
  const r = bf(t, 0).find(c => c.instanceId === rock.instanceId);
  check('returned with a finality counter', !!r && r.counters?.finality === 1, JSON.stringify(r?.counters));
  check('a 1/1 flying creature', !!r && effectivePower(r, definitionFor(t.game, r), t.game) === 1 && cardHasKeyword(r, definitionFor(t.game, r), 'flying', t.game));
}

section('Winter');
{
  const text = 'Deathtouch\nWhenever Winter attacks, mill three cards.\nDelirium — At the beginning of your end step, you may exile any number of cards from your graveyard with four or more card types among them. If you do, put a permanent card from among them onto the battlefield with a finality counter on it.';
  const t = base(); main(t);
  perm(t, 0, 'Winter, Cynical Opportunist', 'Legendary Creature — Human Warlock', text, { p: '2', t: '3' });
  const a = mk(t, 0, 'graveyard', BEAR('Gy Bear')), b = mk(t, 0, 'graveyard', card('Zap', 'Instant')), c2 = mk(t, 0, 'graveyard', card('Ooze', 'Sorcery')), d2 = mk(t, 0, 'graveyard', card('Rock', 'Artifact'));
  const end = pick => fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, pick);
  end(d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('two types: nothing happens', has(gy(t), a) && has(gy(t), b));
  end(d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId, c2.instanceId, d2.instanceId] : d.options?.some(o => o.id === d2.instanceId) ? d2.instanceId : undefined));
  const r = bf(t, 0).find(x => x.instanceId === d2.instanceId);
  check('the chosen permanent comes back with finality', !!r && r.counters?.finality === 1);
  check('the rest are exiled', [a, b, c2].every(x => has(t.P(0).deck.exile, x)));
}

section('Draco');
{
  const text = 'Flying\nDomain — At the beginning of your upkeep, sacrifice this creature unless you pay {10}. This cost is reduced by {2} for each basic land type among lands you control.';
  const t = base(); main(t);
  const d1 = perm(t, 0, 'Draco', 'Artifact Creature — Dragon', text, { p: '9', t: '9' });
  for (const n of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) mk(t, 0, 'battlefield', card(n, `Basic Land — ${n}`));
  upkeep(t, 0);
  check('five land types: free', has(bf(t, 0), d1));
  const t2 = base(); main(t2);
  const d3 = perm(t2, 0, 'Draco', 'Artifact Creature — Dragon', text, { p: '9', t: '9' });
  upkeep(t2, 0, d => (d.options?.some(o => o.id === 'no') ? 'no' : undefined));
  check('not paid: sacrificed', has(gy(t2), d3));
  const t3 = base(); main(t3); mana(t3);
  const d4 = perm(t3, 0, 'Draco', 'Artifact Creature — Dragon', text, { p: '9', t: '9' });
  upkeep(t3, 0, d => (d.options?.some(o => o.id === 'pay') ? 'pay' : undefined));
  check('paid: stays', has(bf(t3, 0), d4));
}

section('Foe-Razer Regent');
{
  const text = "Flying\nWhen this creature enters, you may have it fight target creature you don't control.\nWhenever a creature you control fights, put two +1/+1 counters on it at the beginning of the next end step.";
  const t = base(); main(t);
  const foe = creature(t, 1, 'Small', 1, 1);
  const r = perm(t, 0, 'Foe-Razer Regent', 'Creature — Dragon', text, { p: '4', t: '5' });
  enter(t, r);
  check('the foe died in the fight', has(gy(t, 1), foe));
  check('no counters yet', !r.counters?.['+1/+1']);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('two counters at the end step', r.counters?.['+1/+1'] === 2, JSON.stringify(r.counters));
}

section('Venture Forth');
{
  const text = 'Exile cards from the top of your library until you exile a land card. Put that card onto the battlefield and the rest on the bottom of your library in a random order. Exile Venture Forth with three time counters on it.\nSuspend 3—{1}{G}';
  const t = base(); main(t);
  const [a, b, l] = top(t, 0, [BEAR('V1'), BEAR('V2'), LAND()]);
  const n = lib(t).length;
  const { c } = cast(t, card('Venture Forth', 'Sorcery', text));
  check('the land enters', has(bf(t, 0), l));
  check('the rest go to the bottom', lib(t).length === n - 2 && [a, b].every(x => lib(t).slice(-2).some(y => y.instanceId === x.instanceId)), `${n} ${lib(t).length}`);
  const e = t.P(0).deck.exile.find(x => x.instanceId === c.instanceId);
  check('the spell is exiled with 3 time counters, suspended', !!e && e.counters?.time === 3, JSON.stringify(e?.counters));
}

section('Flickerform');
{
  const text = "Enchant creature\n{2}{W}{W}: Exile enchanted creature and all Auras attached to it. At the beginning of the next end step, return that card to the battlefield under its owner's control. If you do, return the other cards exiled this way to the battlefield under their owners' control attached to that creature.";
  const t = base(); main(t); mana(t);
  const host = creature(t, 0, 'Host');
  const f = perm(t, 0, 'Flickerform', 'Enchantment — Aura', text), other = perm(t, 0, 'Other Aura', 'Enchantment — Aura', 'Enchant creature');
  attach(t.game, f.instanceId, host.instanceId); attach(t.game, other.instanceId, host.instanceId);
  const r = activate(t, f, /Exile enchanted/);
  check('activated', r.ok, r.error);
  check('all exiled', [host, f, other].every(x => has(t.P(0).deck.exile, x)), `${t.P(0).deck.exile.length} ${bf(t, 0).length}`);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  const on = id => bf(t, 0).find(x => x.instanceId === id.instanceId);
  check('all return, Auras attached', !!on(host) && on(f)?.attachedTo === host.instanceId && on(other)?.attachedTo === host.instanceId, `${on(f)?.attachedTo}`);
}

section('Mathas');
{
  const text = 'Menace\nAt the beginning of your end step, put a bounty counter on target creature an opponent controls. For as long as that creature has a bounty counter on it, it has "When this creature dies, each opponent draws a card and gains 2 life."';
  const t = base(); main(t);
  perm(t, 0, 'Mathas, Fiend Seeker', 'Legendary Creature — Vampire', text, { p: '3', t: '3' });
  const foe = creature(t, 1, 'Marked'), other = creature(t, 0, 'Unmarked');
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined));
  check('bounty counter', foe.counters?.bounty === 1, JSON.stringify(foe.counters));
  const h0 = hand(t, 0), l0 = life(t, 0), h1 = hand(t, 1), l1 = life(t, 1);
  die(t, foe);
  check('its controller\u2019s opponent draws and gains 2', hand(t, 0) === h0 + 1 && life(t, 0) === l0 + 2, `${hand(t, 0)} ${life(t, 0)}`);
  check('its controller gets nothing', hand(t, 1) === h1 && life(t, 1) === l1);
}

section('Tayam');
{
  const text = 'Each other creature you control enters with an additional vigilance counter on it.\n{3}, Remove three counters from among creatures you control: Mill three cards, then return a permanent card with mana value 3 or less from your graveyard to the battlefield.';
  const t = base(); main(t); mana(t);
  const tay = perm(t, 0, 'Tayam, Luminous Enigma', 'Legendary Creature — Nightmare Beast', text, { p: '3', t: '3' });
  const { c } = cast(t, BEAR('Fresh'));
  check('other creatures enter with a vigilance counter', bf(t, 0).find(x => x.instanceId === c.instanceId)?.counters?.vigilance === 1);
  check('which gives vigilance', cardHasKeyword(bf(t, 0).find(x => x.instanceId === c.instanceId), definitionFor(t.game, c), 'vigilance', t.game));
  const a = creature(t, 0, 'A'); a.counters = { '+1/+1': 2 };
  const rock = mk(t, 0, 'graveyard', card('Cheap Rock', 'Artifact', '', { cmc: 3 })), big = mk(t, 0, 'graveyard', card('Big Rock', 'Artifact', '', { cmc: 4 }));
  mana(t);
  const n0 = lib(t).length;
  const r = activate(t, tay, /Mill three/, d => (d.options?.some(o => o.id === rock.instanceId) ? rock.instanceId : undefined));
  const fresh = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('three counters removed', r.ok && Object.values(a.counters || {}).reduce((x, y) => x + y, 0) + Number(fresh.counters?.vigilance || 0) === 0, `${r.error} ${JSON.stringify(a.counters)} ${JSON.stringify(fresh.counters)}`);
  check('mills three and returns the chosen permanent', lib(t).length === n0 - 3 && has(bf(t, 0), rock) && has(gy(t), big));
  const t2 = base(); main(t2); mana(t2);
  const tay2 = perm(t2, 0, 'Tayam, Luminous Enigma', 'Legendary Creature — Nightmare Beast', text, { p: '3', t: '3' });
  check('without three counters it cannot be activated', !activate(t2, tay2, /Mill three/).ok);
}

section('Baba Lysaga');
{
  const text = '{T}, Sacrifice up to three permanents: If there were three or more card types among the sacrificed permanents, each opponent loses 3 life, you gain 3 life, and you draw three cards.';
  const t = base(); main(t);
  const b = perm(t, 0, 'Baba Lysaga, Night Witch', 'Legendary Creature — Human Warlock', text, { p: '3', t: '3' });
  const a = creature(t, 0, 'A'), rock = perm(t, 0, 'Rock', 'Artifact', ''), land = mk(t, 0, 'battlefield', LAND());
  const l0 = life(t, 0), l1 = life(t, 1), h0 = hand(t);
  const r = activate(t, b, /Sacrifice up to/, d => (d.kind === 'choose-many' ? [a.instanceId, rock.instanceId, land.instanceId] : undefined));
  check('three types: drain and draw', r.ok && life(t, 1) === l1 - 3 && life(t, 0) === l0 + 3 && hand(t) === h0 + 3, `${r.error} ${life(t, 0)} ${life(t, 1)} ${hand(t)}`);
  check('the three are sacrificed', [a, rock, land].every(x => has(gy(t), x)));
  const t2 = base(); main(t2);
  const b2 = perm(t2, 0, 'Baba Lysaga, Night Witch', 'Legendary Creature — Human Warlock', text, { p: '3', t: '3' });
  const x = creature(t2, 0, 'X'), y = creature(t2, 0, 'Y');
  const m1 = life(t2, 1);
  activate(t2, b2, /Sacrifice up to/, d => (d.kind === 'choose-many' ? [x.instanceId, y.instanceId] : undefined));
  check('one type: nothing', life(t2, 1) === m1 && has(gy(t2), x));
}


section('Show of Confidence');
{
  const text = "When you cast this spell, copy it for each other instant and sorcery spell you've cast this turn. You may choose new targets for the copies.\nPut a +1/+1 counter on target creature. It gains vigilance until end of turn.";
  const t = base(); main(t);
  const a = creature(t, 0, 'A');
  cast(t, card('Spark', 'Instant', 'You gain 1 life.'));
  cast(t, card('Spark', 'Instant', 'You gain 1 life.'));
  cast(t, card('Show of Confidence', 'Instant', text), d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('two earlier instants: three counters', a.counters?.['+1/+1'] === 3, JSON.stringify(a.counters));
}

section('Even the Score');
{
  const text = 'This spell costs {U}{U}{U} less to cast if an opponent has drawn four or more cards this turn.\nDraw X cards.';
  const t = base(); main(t);
  const c = mk(t, 0, 'hand', card('Even the Score', 'Instant', text, { cost: '{X}{U}{U}{U}' }));
  const price = () => castOptions(t.game, t.P(0), c, definitionFor(t.game, c))[0].cost ?? castOptions(t.game, t.P(0), c, definitionFor(t.game, c));
  const islands = () => castOptions(t.game, t.P(0), c, definitionFor(t.game, c))[0].legal;
  check('no lands, no reduction: cannot cast', !islands());
  for (let i = 0; i < 4; i++) queueTriggers(t.game, { type: 'draw', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('opponent drew four: {X} alone', islands(), JSON.stringify(t.game.turnTally));
}

section('Savage Summoning');
{
  const text = "This spell can't be countered.\nThe next creature spell you cast this turn can be cast as though it had flash. That spell can't be countered. That creature enters with an additional +1/+1 counter on it.";
  const t = base(); main(t);
  cast(t, card('Savage Summoning', 'Instant', text));
  t.game.phase = 'end-combat';
  const { c, r } = cast(t, BEAR('Summoned'));
  const n = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('cast at instant speed with a counter', r.ok && n?.counters?.['+1/+1'] === 1, `${r.error} ${JSON.stringify(n?.counters)}`);
  main(t);
  const { c: c2 } = cast(t, BEAR('Next'));
  check('only the next creature', !bf(t, 0).find(x => x.instanceId === c2.instanceId)?.counters?.['+1/+1']);
}

section('Counterpoint and Reinterpret');
for (const [name, from, text] of [['Counterpoint', 'graveyard', "Counter target spell. You may cast a creature, instant, sorcery, or planeswalker spell from your graveyard with mana value less than or equal to that spell's mana value without paying its mana cost."], ['Reinterpret', 'hand', 'Counter target spell. You may cast a spell with equal or lesser mana value from your hand without paying its mana cost.']]) {
  const t = base(); main(t);
  const small = mk(t, 0, from, card('Small', 'Sorcery', 'You gain 7 life.', { cmc: 2 })), big = mk(t, 0, from, card('Big', 'Sorcery', 'You gain 100 life.', { cmc: 5 }));
  const counter = mk(t, 0, 'hand', card(name, 'Instant', text, { cost: '{1}' })); mana(t); mana(t, 1);
  step(t, 1);
  const victim = mk(t, 1, 'hand', card('Victim', 'Sorcery', 'You gain 30 life.', { cost: '{3}', cmc: 3 }));
  const v = t.ctl.dispatch({ type: 'play', instanceId: victim.instanceId }, t.as(1));
  check(`${name}: an opponent's spell is on the stack`, v.ok && (t.game.stack || []).length === 1, v.error);
  const l0 = life(t, 0);
  let offered = null;
  const r = t.ctl.dispatch({ type: 'play', instanceId: counter.instanceId }, t.as(0));
  check(`${name}: cast in response`, r.ok, r.error);
  settle(t, d => (d.options?.some(o => o.id === 'no') ? (offered = d.options.map(o => o.id), small.instanceId) : undefined));
  check(`${name}: only spells up to that mana value are offered`, !!offered && offered.includes(small.instanceId) && !offered.includes(big.instanceId), JSON.stringify(offered));
  check(`${name}: countered, and the chosen card is cast free`, has(gy(t, 1), victim) && life(t, 0) === l0 + 7, `${l0} ${life(t, 0)}`);
}

section('Dire-Strain Rampage');
{
  const text = 'Destroy target artifact, enchantment, or land. If a land was destroyed this way, its controller may search their library for up to two basic land cards, put them onto the battlefield tapped, then shuffle. Otherwise, its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle.';
  for (const [what, type, n] of [['land', 'Land', 2], ['artifact', 'Artifact', 1]]) {
    const t = base(); main(t);
    const x = perm(t, 1, 'Victim', type, '');
    top(t, 1, [card('Forest', 'Basic Land — Forest'), card('Forest', 'Basic Land — Forest'), card('Forest', 'Basic Land — Forest')]);
    const before = bf(t, 1).length;
    cast(t, card('Dire-Strain Rampage', 'Sorcery', text), d => (d.options?.some(o => o.id === x.instanceId) ? x.instanceId : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : undefined));
    check(`${what}: its controller gets ${n} tapped land(s)`, has(gy(t, 1), x) && bf(t, 1).length === before - 1 + n && bf(t, 1).every(c => c.tapped), `${before} ${bf(t, 1).length}`);
  }
}

section('Boreas Charger');
{
  const text = 'Flying\nWhen this creature leaves the battlefield, choose an opponent who controls more lands than you. Search your library for a number of Plains cards equal to the difference, reveal those cards, put one of them onto the battlefield tapped and the rest into your hand, then shuffle.';
  const t = base(); main(t);
  for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', LAND());
  const p = top(t, 0, [card('Plains', 'Basic Land — Plains'), card('Plains', 'Basic Land — Plains'), card('Plains', 'Basic Land — Plains'), card('Plains', 'Basic Land — Plains')]);
  const b = perm(t, 0, 'Boreas Charger', 'Creature — Pegasus', text, { p: '2', t: '1' });
  die(t, b, d => (d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : undefined));
  check('three Plains: one tapped, two to hand', bf(t, 0).length === 1 && bf(t, 0)[0].tapped && hand(t) === 2, `${bf(t, 0).length} ${hand(t)}`);
}

section('Ria Ivor');
{
  const text = 'Battle cry\nAt the beginning of combat on your turn, the next time target creature would deal combat damage to one or more players this combat, prevent that damage. If damage is prevented this way, create that many 1/1 colorless Phyrexian Mite artifact creature tokens with toxic 1 and "This token can\'t block."';
  const t = base(); main(t);
  perm(t, 0, 'Ria Ivor, Bane of Bladehold', 'Legendary Creature — Phyrexian Knight', text, { p: '3', t: '4' });
  const a = creature(t, 0, 'Hitter', 3, 3);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('a shield waits', (t.game.damagePrevention || []).length === 1);
  t.game.phase = 'combat-damage';
  const l1 = life(t, 1);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: {} };
  resolveCombat(t.game, { attackerPlayerId: pid(t, 0), onEvent: e => queueTriggers(t.game, e) });
  check('damage prevented, three Mites', life(t, 1) === l1 && named(t, 0, 'Mite').length === 3, `${l1} ${life(t, 1)} ${named(t, 0, 'Mite').length}`);
}

done();
