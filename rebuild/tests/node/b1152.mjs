// Phase 14 batch 5, agent B (effects-b115B.js): mass moves, chosen moves, "unless you pay N life", colour-pair targets, limited damage shields. Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b1152.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b115B-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;


const bf = (t, i) => t.P(i).deck.battlefield;
const has = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const inZone = (t, i, zone, c) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);
const PID = t => t.P(0).playerId;

section('compile: new wordings are read, near-misses stay by hand');
for (const s of [
  'Destroy all nonbasic lands.', 'sacrifice all creatures you control.', 'Exile all cards from all graveyards', 'exile all cards from your hand.',
  'put a +1/+1 counter on each attacking creature.', "return three creatures you control to their owner's hand.", 'Target opponent exiles an enchantment they control.',
  'exile a land you control.', 'tap this creature unless you pay 1 life.', 'Target black or green creature gains haste until end of turn.',
  'Prevent all damage that would be dealt this turn to creatures you control.', 'Prevent all damage that would be dealt to you this turn by attacking creatures.',
  'Prevent all damage target creature would deal this turn.', 'Test Card deals 3 damage to any other target.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).effects));
for (const s of [
  'Destroy all nonbasic creatures.', 'sacrifice all creatures.', "Target opponent exiles two enchantments they control.", 'Target black or green creature gains haste and flying until the end of the game.',
  'Prevent all damage that would be dealt to you this turn by creatures your opponents control.',
]) check(`still by hand: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Ruination: nonbasic lands only');
{
  const t = base(); const nb = mk(t, 0, 'battlefield', SC('Strip Mine', 'Land')), bs = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), op = mk(t, 1, 'battlefield', SC('Maze', 'Land')), cr = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Destroy all nonbasic lands.');
  check('nonbasic lands of both players destroyed', !has(t, 0, nb) && !has(t, 1, op));
  check('basic land and creature stay', has(t, 0, bs) && has(t, 1, cr));
}
section('sacrifice all creatures you control (Death Pit Offering)');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ind = mk(t, 0, 'battlefield', SC('Rock', 'Creature — Golem', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] })), art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')), o = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  run(t, 'sacrifice all creatures you control.');
  check('own creatures gone, even the indestructible one (sacrifice, not destroy)', !has(t, 0, a) && !has(t, 0, ind));
  check('artifact and the opponent\'s creature stay', has(t, 0, art) && has(t, 1, o));
}
section('Exile all cards from all graveyards (Lantern of the Lost)');
{
  const t = base(); const g0 = mk(t, 0, 'graveyard', SC('A', 'Instant')), g1 = mk(t, 1, 'graveyard', SC('B', 'Sorcery'));
  run(t, 'Exile all cards from all graveyards');
  check('both graveyards exiled', inZone(t, 0, 'exile', g0) && inZone(t, 1, 'exile', g1) && t.P(0).deck.graveyard.length === 0 && t.P(1).deck.graveyard.length === 0);
}
section('exile all cards from your hand, and back with the Wormfang Behemoth leave trigger');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Behemoth', 'Creature — Fish', '', { p: 2, t: 2 }));
  const h0 = hand(t); const c1 = mk(t, 0, 'hand', SC('X1', 'Instant')); const o = mk(t, 1, 'hand', SC('Opp card', 'Instant')), oh = t.P(1).deck.hand.length;
  const r = comp('exile all cards from your hand.', 'Behemoth'); applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId });
  check('my hand is empty, the opponent\'s is not', hand(t) === 0 && t.P(1).deck.hand.length === oh && inZone(t, 0, 'exile', c1));
  const r2 = comp("return the exiled cards to their owner's hand.", 'Behemoth'); applyEffects(t.game, PID(t), r2.effects, { sourceId: src.instanceId });
  check('the exiled cards come back to my hand', hand(t) === h0 + 1 && inZone(t, 0, 'hand', c1), `${hand(t)} vs ${h0 + 1}`);
}
section('a +1/+1 counter on each attacking creature (Fangren Firstborn)');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Atk1', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Atk2', 'Creature — Bear', '', { p: 2, t: 2 })), idle = mk(t, 0, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 2 })), oa = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId }, { instanceId: b.instanceId }] };
  run(t, 'put a +1/+1 counter on each attacking creature.');
  const c = x => Number(x.counters?.['+1/+1'] || 0);
  check('both attackers get one, the idle creature and non-attackers none', c(a) === 1 && c(b) === 1 && c(idle) === 0 && c(oa) === 0);
}
section('return three creatures you control to their owner\'s hand (Dust Elemental)');
{
  const t = base(); const cs = [1, 2, 3, 4].map(i => mk(t, 0, 'battlefield', SC('C' + i, 'Creature — Bear', '', { p: 1, t: 1 })));
  const r = comp("return three creatures you control to their owner's hand."); check('one card-selection of 3', r.requirements.length === 1 && r.requirements[0].amount === 3 && r.requirements[0].scope === 'you');
  const h0 = hand(t); applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: [cs[0].instanceId, cs[1].instanceId, cs[2].instanceId] });
  check('the three chosen return to hand, the fourth stays', hand(t) === h0 + 3 && has(t, 0, cs[3]) && !has(t, 0, cs[0]));
  // a card chosen that I do not control is ignored
  const t2 = base(); const mine = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), theirs = mk(t2, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 1, t: 1 }));
  const r2 = comp("return three creatures you control to their owner's hand."); applyEffects(t2.game, PID(t2), r2.effects, { sourceId: null, [r2.requirements[0].bind]: [mine.instanceId, theirs.instanceId] });
  check('an opponent\'s creature cannot be returned this way', has(t2, 1, theirs));
}
section('Target opponent exiles an enchantment they control (Early Winter)');
{
  const t = base(); const e1 = mk(t, 1, 'battlefield', SC('Aura A', 'Enchantment')), e2 = mk(t, 1, 'battlefield', SC('Aura B', 'Enchantment')), mine = mk(t, 0, 'battlefield', SC('My Aura', 'Enchantment'));
  const r = comp('Target opponent exiles an enchantment they control.');
  check('a player target then a card-selection that player makes', r.requirements.length === 2 && r.requirements[0].kind === 'player' && r.requirements[1].playerBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId, [r.requirements[1].bind]: [e2.instanceId] });
  check('their chosen enchantment is exiled, their other one and mine stay', inZone(t, 1, 'exile', e2) && has(t, 1, e1) && has(t, 0, mine));
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('My Aura', 'Enchantment')); const e3 = mk(t2, 1, 'battlefield', SC('Aura C', 'Enchantment'));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId, [r.requirements[1].bind]: [m2.instanceId] });
  check('a choice of my own enchantment is not accepted', has(t2, 0, m2) && has(t2, 1, e3));
}
section('exile a land you control, and back (Wormfang Newt)');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Newt', 'Creature — Salamander', '', { p: 1, t: 1 })); const l1 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), l2 = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  const r = comp('exile a land you control.', 'Newt'); applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: [l2.instanceId] });
  check('the chosen land is exiled', inZone(t, 0, 'exile', l2) && has(t, 0, l1));
  const r2 = comp("return the exiled card to the battlefield under its owner's control.", 'Newt'); applyEffects(t.game, PID(t), r2.effects, { sourceId: src.instanceId });
  check('it returns when the Newt leaves', has(t, 0, l2), JSON.stringify(t.P(0).deck.exile.map(c => c.instanceId)));
}
section('tap this creature unless you pay N life (Carnophage)');
{
  const r = comp('tap this creature unless you pay 1 life.', 'Carnophage');
  for (const paid of [false, true]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Carnophage', 'Creature — Zombie', '', { p: 2, t: 2 })); src.tapped = false;
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, mayPaid: paid });
    check(paid ? 'paid: stays untapped' : 'not paid: taps', paid ? !src.tapped : !!src.tapped);
  }
}
section('Target black or green creature (Rage Weaver)');
{
  const r = comp('Target black or green creature gains haste until end of turn.');
  check('scope carries the colour pair', r.requirements[0].scope === 'target black or green creature');
  const t = base(); const mkc = (n, col) => mk(t, 0, 'battlefield', SC(n, 'Creature — Bear', '', { p: 1, t: 1, colors: col }));
  const b = mkc('Black', ['B']), g = mkc('Green', ['G']), rd = mkc('Red', ['R']), w = mkc('White', ['W']);
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id);
  check('only the black and the green creature are legal targets', ids.includes(b.instanceId) && ids.includes(g.instanceId) && !ids.includes(rd.instanceId) && !ids.includes(w.instanceId), JSON.stringify(ids.length));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
  check('the target gains haste', (g.temporaryEffects || []).some(e => e.keyword === 'haste'));
}
section('limited damage shields');
{ // Divine Light: creatures I control only, including ones that enter later this turn
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })), src = mk(t, 1, 'battlefield', SC('Pinger', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t, 'Prevent all damage that would be dealt this turn to creatures you control.');
  const dmg = comp('Test Card deals 2 damage to target creature.');
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: null, target0: mine.instanceId });
  check('my creature takes no damage', Number(mine.damageMarked || 0) === 0 && has(t, 0, mine));
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: null, target0: theirs.instanceId });
  check('the opponent\'s creature does', !has(t, 1, theirs));
  const late = mk(t, 0, 'battlefield', SC('Late', 'Creature — Bear', '', { p: 2, t: 2 })); applyEffects(t.game, PID(t), dmg.effects, { sourceId: null, target0: late.instanceId });
  check('a creature that entered later is covered too', has(t, 0, late));
}
{ // Heavy Fog: only damage from attacking creatures
  const t = base(); const atk = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId }] };
  run(t, 'Prevent all damage that would be dealt to you this turn by attacking creatures.');
  const dmg = comp('Test Card deals 3 damage to any target.'); const l0 = t.P(0).life;
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: atk.instanceId, target0: PID(t) });
  check('damage from the attacker is prevented', t.P(0).life === l0, `${l0} -> ${t.P(0).life}`);
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: other.instanceId, target0: PID(t) });
  check('damage from a non-attacker goes through', t.P(0).life === l0 - 3, `${l0} -> ${t.P(0).life}`);
}
{ // Shieldmage Elder: that creature's damage only
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Hitter', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Prevent all damage target creature would deal this turn.'); applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  const dmg = comp('Test Card deals 3 damage to any target.'); const l0 = t.P(0).life;
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: a.instanceId, target0: PID(t) }); check('the chosen creature deals nothing', t.P(0).life === l0);
  applyEffects(t.game, PID(t), dmg.effects, { sourceId: b.instanceId, target0: PID(t) }); check('another creature still does', t.P(0).life === l0 - 3);
}
section('deals N damage to any other target (Arzakon)');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Arzakon', 'Legendary Planeswalker — Arzakon'));
  const r = comp('Arzakon deals 3 damage to any other target.', 'Arzakon'); check('requirement scope "any other target"', r.requirements[0].scope === 'any other target');
  const l0 = t.P(1).life; applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  check('damages the chosen player', t.P(1).life === l0 - 3, `${l0} -> ${t.P(1).life}`);
  const l1 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: src.instanceId });
  check('itself is not a legal target: nothing happens', has(t, 0, src) && t.P(0).life === l1);
}

done();
