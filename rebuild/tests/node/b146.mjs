// Phase 14 batch 15, agent A: effects-b125A.js wordings, each played through the real engine.   node tests/node/b146.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(15);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b146-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controllerSinceTurn = 0; c.controlSinceTurn = 0;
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
const has = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const restricted = (c, name) => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === name);

section('compile: new wordings are supported, near-misses stay by hand');
for (const s of [
  'Tap all blue creatures.', 'Untap all Forests.', 'Tap all legendary creatures.', "Creatures can't attack this turn.", "Nonartifact creatures can't block this turn.",
  "Cowards can't block this turn.", "creatures with defender can't block this turn.", 'Target player discards their hand.',
  "return two target lands you control to their owner's hand.", "return up to two lands you control to their owner's hand.",
  'Mill three cards, then you may return a creature card from your graveyard to your hand.',
  'Mill five cards, then return a creature card from your graveyard to the battlefield.',
  'Test Card deals 2 damage to each creature except for creatures you control with flying.'
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  "Other creatures can't attack this turn.",   // other than what? (the target) stays by hand
  'Return an Aura card from your graveyard to the battlefield.',   // would come back attached to nothing
  "Return up to two target lands you control to their owner's hand.",
  "creatures you control can't attack this turn unless you pay {1}."
]) check(`by hand: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('tap / untap a whole set');
{
  const t = base();
  const blue = mk(t, 0, 'battlefield', SC('Blue Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['U'] }));
  const red = mk(t, 1, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['R'] }));
  const blue2 = mk(t, 1, 'battlefield', SC('Blue Drake', 'Creature — Drake', '', { p: 1, t: 1, colors: ['U'] }));
  run(t, 'Tap all blue creatures.');
  check('Riptide: every blue creature (either side) taps, the red one does not', blue.tapped && blue2.tapped && !red.tapped, `${blue.tapped} ${blue2.tapped} ${red.tapped}`);
  const f1 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), f2 = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), m = mk(t, 1, 'battlefield', SC('Mountain', 'Basic Land — Mountain'));
  f1.tapped = f2.tapped = m.tapped = true;
  run(t, 'Untap all Forests.');
  check('Llanowar Druid: all Forests untap (both players), the Mountain stays tapped', !f1.tapped && !f2.tapped && m.tapped);
  const leg = mk(t, 1, 'battlefield', SC('Legend', 'Legendary Creature — Elf', '', { p: 1, t: 1 })), plain = mk(t, 1, 'battlefield', SC('Plain', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, 'Tap all legendary creatures.');
  check('Arena of the Ancients: only legendary creatures tap', leg.tapped && !plain.tapped);
}

section("can't attack / can't block this turn");
{
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, "Creatures can't attack this turn.");
  check("Festival: every creature, both sides, can't attack", restricted(a, 'cant-attack') && restricted(b, 'cant-attack'));
  const art = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 })), cow = mk(t, 1, 'battlefield', SC('Craven', 'Creature — Coward', '', { p: 1, t: 1 }));
  run(t, "Nonartifact creatures can't block this turn.");
  check('Ruthless Invasion: nonartifact creatures only', restricted(a, 'cant-block') && restricted(b, 'cant-block') && !restricted(art, 'cant-block'));
  run(t, "Cowards can't block this turn.");
  check('Pyrophobia: only Cowards', restricted(cow, 'cant-block') && !restricted(art, 'cant-block') === true);
  const t2 = base();
  const wall = mk(t2, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4, keywords: ['Defender'] })), bear = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t2, "creatures with defender can't block this turn.");
  check('Goblin Locksmith: the defender is restricted, the Bear is not', restricted(wall, 'cant-block') && !restricted(bear, 'cant-block'));
}

section("Wit's End, Sea Drake, Kazandu Stomper");
{
  const t = base();
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC(`Card ${i}`, 'Instant'));
  const r = comp('Target player discards their hand.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check("Wit's End: the targeted player discards the whole hand", t.P(1).deck.hand.length === 0 && t.P(1).deck.graveyard.length >= 3 && t.P(0).deck.hand.length === 0);
}
{
  const t = base();
  const l1 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), l2 = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')), l3 = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const r = comp("return two target lands you control to their owner's hand.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [l1.instanceId, l3.instanceId] });
  check('Sea Drake: the two chosen lands return, the third stays', has(t, 0, 'hand', l1) && has(t, 0, 'hand', l3) && has(t, 0, 'battlefield', l2));
  const r2 = comp("return up to two lands you control to their owner's hand.");
  check('Kazandu Stomper: chosen as it resolves (card selection, up to two)', r2.requirements[0].kind === 'card-selection' && r2.requirements[0].upTo === true && r2.requirements[0].amount === 2);
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: { [t.P(0).playerId]: [l2.instanceId] } });
  check('Kazandu Stomper: choosing one land returns just that one', has(t, 0, 'hand', l2) && !has(t, 0, 'battlefield', l2));
}

section('Flame Sweep');
{
  const t = base();
  const myFly = mk(t, 0, 'battlefield', SC('My Bird', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] })), myBear = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 1, t: 3 }));
  const oppFly = mk(t, 1, 'battlefield', SC('Their Bird', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] }));
  run(t, 'Test Card deals 2 damage to each creature except for creatures you control with flying.');
  check('my flier is spared, my other creature and their flier take 2', !Number(myFly.damageMarked || 0) && Number(myBear.damageMarked || 0) === 2 && Number(oppFly.damageMarked || 0) === 2, `${myFly.damageMarked} ${myBear.damageMarked} ${oppFly.damageMarked}`);
}

section('graveyard returns without a target');
{
  const t = base();
  const cr = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 })), land = mk(t, 0, 'graveyard', SC('Dead Land', 'Land'));
  const r = comp('Return a creature card from your graveyard to the battlefield.');
  check('Tomb Fortress wording reads', r.supported && r.requirements[0].kind === 'graveyard-multi' && r.requirements[0].min === 1, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [cr.instanceId] });
  check('the creature card returns to the battlefield, the land card stays', has(t, 0, 'battlefield', cr) && has(t, 0, 'graveyard', land));
  const r2 = comp('you may return a land card from your graveyard to the battlefield tapped.');
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: [land.instanceId] });
  check('"tapped": the land enters tapped', has(t, 0, 'battlefield', land) && land.tapped === true);
  const r3 = comp('Mill two cards, then you may return a creature card from your graveyard to your hand.');
  check('Corpse Churn: optional (min 0) and the milled cards count (plusMill)', r3.requirements[0].min === 0 && r3.requirements[0].plusMill === 2, JSON.stringify(r3.requirements));
  const top = t.P(0).deck.remainingLibrary[0];
  applyEffects(t.game, t.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: [] });
  check('choosing nothing returns nothing', t.P(0).deck.hand.length === 0);
  const t2 = base(); const gy2 = mk(t2, 0, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  { const rq = comp('Mill two cards, then you may return a creature card from your graveyard to your hand.').requirements.find(q => q.kind === 'graveyard-multi'); run(t2, 'Mill two cards, then you may return a creature card from your graveyard to your hand.', { [rq.bind]: [gy2.instanceId] }); }
  check('Dig Up the Body: the chosen creature card goes to hand', has(t2, 0, 'hand', gy2));
  const r5 = comp('Mill four cards, then return a creature card from your graveyard to the battlefield.');
  check('Mill then return to the battlefield: plusMill set', r5.requirements[0].plusMill === 4);
  const sv = comp('surveil 1, then you may return a land card from your graveyard to the battlefield tapped.');
  check('surveil first: the graveyard choice cannot include the surveilled card, so by hand', !sv.supported, JSON.stringify(sv.unsupported));
}

section('Immortal Servitude, Empty the Catacombs, Wit\'s End (opponent)');
{
  const t = base();
  const c1 = mk(t, 0, 'graveyard', SC('One', 'Creature — Bear', '', { p: 1, t: 1, cmc: 1 })), c2 = mk(t, 0, 'graveyard', SC('Two', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 })), c2b = mk(t, 0, 'graveyard', SC('Two B', 'Creature — Elf', '', { p: 2, t: 2, cmc: 2 }));
  const l2 = mk(t, 0, 'graveyard', SC('Two Land Spell', 'Artifact', '', { cmc: 2 })), theirs = mk(t, 1, 'graveyard', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2, cmc: 2 }));
  run(t, 'Return each creature card with mana value X from your graveyard to the battlefield.', { X: 2 });
  check('X = 2: both 2-drops return, the 1-drop, the artifact and their card stay', has(t, 0, 'battlefield', c2) && has(t, 0, 'battlefield', c2b) && has(t, 0, 'graveyard', c1) && has(t, 0, 'graveyard', l2) && has(t, 1, 'graveyard', theirs));
  run(t, 'Return each creature card with mana value 1 or less from your graveyard to the battlefield.');
  check('"or less" form: the 1-drop returns', has(t, 0, 'battlefield', c1));
  const t2 = base();
  const a = mk(t2, 0, 'graveyard', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t2, 1, 'graveyard', SC('Yours', 'Creature — Bear', '', { p: 1, t: 1 })), spell = mk(t2, 1, 'graveyard', SC('Bolt', 'Instant'));
  run(t2, 'Each player returns all creature cards from their graveyard to their hand.');
  check('Empty the Catacombs: each creature card goes to its owner\'s hand, the instant stays', has(t2, 0, 'hand', a) && has(t2, 1, 'hand', b) && has(t2, 1, 'graveyard', spell));
  const t3 = base(); mk(t3, 1, 'hand', SC('H1', 'Instant')); mk(t3, 0, 'hand', SC('Mine', 'Instant'));
  const r = comp('Target opponent discards their hand.');
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t3.P(1).playerId });
  check('target opponent discards their hand, mine is untouched', t3.P(1).deck.hand.length === 0 && t3.P(0).deck.hand.length === 1);
}

done();
