// Batch 38 agent A (effects-b148A.js): combatants, Wind Shear, Stand Together, Spiritual Sanctuary, Staticaster, Browse, sacrifice-unless, Elder Land Wurm, Noggle, Woodwraith.   node tests/node/b215.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { validateBlock } from '../../src/engine/rules.js';
import { settle } from '../../src/game/flow.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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


const def = (t, c) => definitionFor(t.game, c);
const inBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const supportedCard = (type, text, name = 'Card', x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(d); return { d, r }; };
const fullyAuto = (type, text, name, x) => { const { r } = supportedCard(type, text, name, x); return !(r.unsupported || []).length; };

section('compile: the new wordings read');
for (const s of [
  'Destroy all creatures blocking or blocked by this creature.',
  'Put a -0/-2 counter on each creature blocking or blocked by this creature.',
  'Attacking creatures with flying get -2/-2 and lose flying until end of turn.',
  'Put two +1/+1 counters on target creature and two +1/+1 counters on another target creature.',
  'If that player controls a Plains, they gain 1 life.',
  'If you control a Ral planeswalker, this creature gets +1/+0 for each card in your hand until end of turn.',
  'Look at the top five cards of your library, put one of them into your hand, and exile the rest.',
  "Sacrifice it unless you return two Forests you control to their owner's hand.",
  'Unless you sacrifice an Island, sacrifice this creature and it deals 6 damage to you.',
  'It loses defender.', 'You may tap two target permanents.',
  'Target Forest becomes a 4/4 black and green Elemental Horror creature. It\'s still a land.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check('different counters on the two targets stay by hand', !comp('Put two +1/+1 counters on target creature and three +1/+1 counters on another target creature.').supported);
check('"Plains" must be a basic land type: "if that player controls a Wizard" stays by hand', !comp('If that player controls a Wizard, they gain 1 life.').supported);

section('Kjeldoran Frostbeast / Greater Werewolf: creatures blocking or blocked by this creature');
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Frostbeast', 'Creature — Beast', 'At end of combat, destroy all creatures blocking or blocked by this creature.', { p: 4, t: 5 }));
  const b1 = mk(t, 1, 'battlefield', SC('B1', 'Creature — Bear', '', { p: 2, t: 2 })), b2 = mk(t, 1, 'battlefield', SC('B2', 'Creature — Bear', '', { p: 2, t: 2 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: src.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: src.instanceId, blockerId: b1.instanceId }, { attackerId: src.instanceId, blockerId: b2.instanceId }] } } };
  run(t, 'Destroy all creatures blocking or blocked by this creature.', { sourceId: src.instanceId });
  check('both blockers die, the idle creature and the source live', !inBf(t, 1, b1) && !inBf(t, 1, b2) && inBf(t, 1, idle) && inBf(t, 0, src));
  // as the BLOCKER: the attacker it blocked is destroyed
  const t2 = base();
  const w = mk(t2, 1, 'battlefield', SC('Frostbeast', 'Creature — Beast', '', { p: 4, t: 5 }));
  const a = mk(t2, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t2, 0, 'battlefield', SC('Other attacker', 'Creature — Bear', '', { p: 2, t: 2 }));
  t2.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t2.P(0).playerId, defenderId: t2.P(1).playerId }, { instanceId: a2.instanceId, playerId: t2.P(0).playerId, defenderId: t2.P(1).playerId }], blocks: { [t2.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: a.instanceId, blockerId: w.instanceId }] } } };
  run(t2, 'Destroy all creatures blocking or blocked by this creature.', { sourceId: w.instanceId });
  check('as a blocker: the creature it blocked dies, the other attacker lives', !inBf(t2, 0, a) && inBf(t2, 0, a2) && inBf(t2, 1, w));
  // no combat: nothing happens
  const t3 = base(); const s3 = mk(t3, 0, 'battlefield', SC('Frostbeast', 'Creature — Beast', '', { p: 4, t: 5 })), o3 = mk(t3, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t3, 'Destroy all creatures blocking or blocked by this creature.', { sourceId: s3.instanceId });
  check('no combat: nothing is destroyed', inBf(t3, 1, o3) && inBf(t3, 0, s3));
  // the real cards are automatic
  check('Kjeldoran Frostbeast is automatic', fullyAuto('Creature — Beast', 'At end of combat, destroy all creatures blocking or blocked by this creature.', 'Kjeldoran Frostbeast', { p: 4, t: 5 }));
  check('Greater Werewolf is automatic', fullyAuto('Creature — Human Werewolf', 'At end of combat, put a -0/-2 counter on each creature blocking or blocked by this creature.', 'Greater Werewolf', { p: 2, t: 4 }));
  // the end-of-combat step fires it
  const t4 = base(); const s4 = mk(t4, 0, 'battlefield', SC('Frostbeast', 'Creature — Beast', 'At end of combat, destroy all creatures blocking or blocked by this creature.', { p: 4, t: 5 }));
  const r4 = queueTriggers(t4.game, { type: 'end-combat', playerId: t4.P(0).playerId, controllerId: t4.P(0).playerId }) || [];
  check('end of combat fires the trigger', r4.some(x => x.sourceId === s4.instanceId || x.card?.instanceId === s4.instanceId));
}
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Werewolf', 'Creature — Werewolf', '', { p: 2, t: 4 }));
  const b1 = mk(t, 1, 'battlefield', SC('B1', 'Creature — Bear', '', { p: 2, t: 5 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 5 }));
  t.game.combatState = { attackers: [{ instanceId: src.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: src.instanceId, blockerId: b1.instanceId }] } } };
  run(t, 'Put a -0/-2 counter on each creature blocking or blocked by this creature.', { sourceId: src.instanceId });
  check('the blocker gets a -0/-2 counter and toughness 3; power and the idle creature are unchanged', b1.counters['-0/-2'] === 1 && effectiveToughness(b1, def(t, b1), t.game) === 3 && effectivePower(b1, def(t, b1), t.game) === 2 && effectiveToughness(idle, def(t, idle), t.game) === 5 && !idle.counters?.['-0/-2']);
}

section('Wind Shear');
{
  const t = base();
  const f1 = mk(t, 0, 'battlefield', SC('Flier', 'Creature — Bird', 'Flying', { p: 3, t: 3, keywords: ['Flying'] }));
  const g1 = mk(t, 0, 'battlefield', SC('Walker', 'Creature — Bear', '', { p: 3, t: 3 }));
  const f2 = mk(t, 1, 'battlefield', SC('Idle flier', 'Creature — Bird', 'Flying', { p: 3, t: 3, keywords: ['Flying'] }));
  const f3 = mk(t, 0, 'battlefield', SC('Small flier', 'Creature — Bird', 'Flying', { p: 2, t: 2, keywords: ['Flying'] }));
  t.game.combatState = { attackers: [f1, g1, f3].map(c => ({ instanceId: c.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId })), blocks: {} };
  run(t, 'Attacking creatures with flying get -2/-2 and lose flying until end of turn.');
  check('attacking flier: 1/1 and no flying', effectivePower(f1, def(t, f1), t.game) === 1 && !hasKeyword(f1, def(t, f1), 'Flying', t.game));
  check('attacking walker unchanged', effectivePower(g1, def(t, g1), t.game) === 3);
  check('non-attacking flier unchanged and keeps flying', effectivePower(f2, def(t, f2), t.game) === 3 && hasKeyword(f2, def(t, f2), 'Flying', t.game));
  check('a 2/2 attacking flier dies', !inBf(t, 0, f3));
}

section('Stand Together');
{
  const r = comp('Put two +1/+1 counters on target creature and two +1/+1 counters on another target creature.');
  check('second target excludes the first', r.requirements.length === 2 && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: b.instanceId });
  check('two +1/+1 counters on each', a.counters['+1/+1'] === 2 && b.counters['+1/+1'] === 2);
}

section('Spiritual Sanctuary: the player whose upkeep it is');
{
  const t = base();
  const sc = mk(t, 0, 'battlefield', SC('Spiritual Sanctuary', 'Enchantment', "At the beginning of each player's upkeep, if that player controls a Plains, they gain 1 life."));
  check('the card is automatic', fullyAuto('Enchantment', "At the beginning of each player's upkeep, if that player controls a Plains, they gain 1 life.", 'Spiritual Sanctuary'));
  const opp = t.P(1).playerId, me = t.P(0).playerId;
  const b = triggerBindings(t.game, { sourceId: sc.instanceId, event: { type: 'upkeep', playerId: opp } });
  check('eventPlayer is the player whose upkeep it is', b.eventPlayer === opp, JSON.stringify(b));
  const l0 = t.P(1).life, m0 = t.P(0).life;
  run(t, 'If that player controls a Plains, they gain 1 life.', { sourceId: sc.instanceId, eventPlayer: opp });
  check('the opponent has no Plains: no life', t.P(1).life === l0);
  mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains'));
  run(t, 'If that player controls a Plains, they gain 1 life.', { sourceId: sc.instanceId, eventPlayer: opp });
  check('the opponent controls a Plains: they gain 1, I do not', t.P(1).life === l0 + 1 && t.P(0).life === m0, `${t.P(1).life} ${t.P(0).life}`);
  run(t, 'If that player controls a Plains, they gain 1 life.', { sourceId: sc.instanceId, eventPlayer: me });
  check('my own upkeep: I have no Plains, no life', t.P(0).life === m0);
}

section("Ral's Staticaster: +1/+0 for each card in your hand");
{
  const txt = 'If you control a Ral planeswalker, this creature gets +1/+0 for each card in your hand until end of turn.';
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Staticaster', 'Creature — Construct', '', { p: 2, t: 4 }));
  for (const nm of ['H1', 'H2', 'H3']) mk(t, 0, 'hand', SC(nm, 'Creature'));
  const n = hand(t);
  run(t, txt, { sourceId: c.instanceId });
  check('no Ral: unchanged', effectivePower(c, def(t, c), t.game) === 2);
  mk(t, 0, 'battlefield', SC('Ral, Test', 'Legendary Planeswalker — Ral'));
  run(t, txt, { sourceId: c.instanceId });
  check(`with a Ral: +1/+0 for each of the ${n} cards in hand`, effectivePower(c, def(t, c), t.game) === 2 + n && effectiveToughness(c, def(t, c), t.game) === 4, `${effectivePower(c, def(t, c), t.game)} (${n} in hand)`);
  check('"Whenever this creature gets +1/+1 for each" older reads are kept: Target creature gets +1/+1 for each creature you control', comp('Target creature gets +1/+1 for each creature you control until end of turn.').supported);
}

section('Browse');
{
  const t = base(); top(t, 0, [SC('C1', 'Creature'), SC('C2', 'Creature'), SC('C3', 'Creature'), SC('C4', 'Creature'), SC('C5', 'Creature'), SC('C6', 'Creature')]);
  const r = comp('Look at the top five cards of your library, put one of them into your hand, and exile the rest.');
  const lib = t.P(0).deck.remainingLibrary, ids = lib.slice(0, 5).map(c => c.instanceId), six = lib[5].instanceId, h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { groups: [[ids[2]]], rest: [] } });
  check('the chosen card is in hand, the other four are exiled, the sixth stays', hand(t) === h0 + 1 && t.P(0).deck.hand.some(c => c.instanceId === ids[2]) && ids.filter(i => i !== ids[2]).every(i => t.P(0).deck.exile.some(c => c.instanceId === i)) && t.P(0).deck.remainingLibrary[0].instanceId === six);
  check('the real card is automatic', fullyAuto('Enchantment', '{2}{U}{U}: Look at the top five cards of your library, put one of them into your hand, and exile the rest.', 'Browse'));
}

section('Bull Elephant / Elder Spawn: sacrifice unless …');
{
  const txt = "Sacrifice it unless you return two Forests you control to their owner's hand.";
  const r = comp(txt);
  const mkT = () => { const t = base(); const e = mk(t, 0, 'battlefield', SC('Bull Elephant', 'Creature — Elephant', '', { p: 5, t: 5 })); const f1 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), f2 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), f3 = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), isl = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); return { t, e, f1, f2, f3, isl }; };
  { const { t, e, f1, f2 } = mkT(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e.instanceId, sacUnlessYes: true, sacUnlessCards: [f1.instanceId, f2.instanceId] });
    check('paid: the elephant stays, the two Forests are in hand', inBf(t, 0, e) && !inBf(t, 0, f1) && !inBf(t, 0, f2) && t.P(0).deck.hand.some(c => c.instanceId === f1.instanceId) && t.P(0).deck.hand.some(c => c.instanceId === f2.instanceId)); }
  { const { t, e, f1, isl } = mkT(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e.instanceId, sacUnlessYes: true, sacUnlessCards: [f1.instanceId, isl.instanceId] });
    check('an Island is not a Forest: the elephant is sacrificed, nothing returned', !inBf(t, 0, e) && inBf(t, 0, f1) && inBf(t, 0, isl)); }
  { const { t, e, f1, f2 } = mkT(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e.instanceId, sacUnlessYes: false, sacUnlessCards: [f1.instanceId, f2.instanceId] });
    check('declined: the elephant is sacrificed, the Forests stay', !inBf(t, 0, e) && inBf(t, 0, f1) && inBf(t, 0, f2)); }
  const r2 = comp('Unless you sacrifice an Island, sacrifice this creature and it deals 6 damage to you.');
  { const { t, e, f1, isl } = mkT(); const life = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: e.instanceId, sacUnlessYes: true, sacUnlessCards: [isl.instanceId] });
    check('Elder Spawn: Island sacrificed, creature stays, no damage', inBf(t, 0, e) && !inBf(t, 0, isl) && t.P(0).life === life); }
  { const { t, e, f1 } = mkT(); const life = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: e.instanceId, sacUnlessYes: true, sacUnlessCards: [f1.instanceId] });
    check('Elder Spawn: a Forest does not count: sacrificed and 6 damage to me', !inBf(t, 0, e) && inBf(t, 0, f1) && t.P(0).life === life - 6, String(t.P(0).life)); }
  { const { t, e } = mkT(); const life = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: e.instanceId, sacUnlessYes: false, sacUnlessCards: [] });
    check('Elder Spawn: declined: sacrificed and 6 damage', !inBf(t, 0, e) && t.P(0).life === life - 6); }
  check('Bull Elephant is automatic', fullyAuto('Creature — Elephant', "When this creature enters, sacrifice it unless you return two Forests you control to their owner's hand.", 'Bull Elephant', { p: 5, t: 5 }));
  check('Elder Spawn upkeep trigger is automatic', fullyAuto('Creature — Elemental', 'At the beginning of your upkeep, unless you sacrifice an Island, sacrifice this creature and it deals 6 damage to you.', 'Elder Spawn', { p: 6, t: 6 }));
}

section('Elder Land Wurm / Noggle Hedge-Mage / Woodwraith Corrupter');
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wurm', 'Creature — Wurm', 'Defender, trample', { p: 5, t: 5, keywords: ['Defender', 'Trample'] }));
  check('the Wurm has defender first', hasKeyword(w, def(t, w), 'Defender', t.game));
  run(t, 'It loses defender.', { sourceId: w.instanceId });
  check('it loses defender and keeps trample', !hasKeyword(w, def(t, w), 'Defender', t.game) && hasKeyword(w, def(t, w), 'Trample', t.game));
  t.game.turnNumber += 3; // later turns: still without defender
  check('lasts indefinitely', !hasKeyword(w, def(t, w), 'Defender', t.game));
  check('Elder Land Wurm is automatic', fullyAuto('Creature — Wurm', 'Defender, trample\nWhen this creature blocks, it loses defender.', 'Elder Land Wurm', { p: 5, t: 5, keywords: ['Defender', 'Trample'] }));
}
{
  const r = comp('If you control two or more Islands, you may tap two target permanents.');
  check('Noggle reads with a yes/no', r.supported && r.requirements.some(q => q.kind === 'yes-no'), JSON.stringify(r));
  const mkN = isl => { const t = base(); for (let i = 0; i < isl; i++) mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); return { t, a, b }; };
  const yn = r.requirements.find(q => q.kind === 'yes-no').bind, mt = r.requirements.find(q => q.kind === 'multi-target').bind;
  { const { t, a, b } = mkN(2); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: true, [mt]: [a.instanceId, b.instanceId] }); check('two Islands and yes: both tapped', a.tapped && b.tapped); }
  { const { t, a, b } = mkN(2); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: false, [mt]: [a.instanceId, b.instanceId] }); check('two Islands and no: nothing tapped', !a.tapped && !b.tapped); }
  { const { t, a, b } = mkN(1); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: true, [mt]: [a.instanceId, b.instanceId] }); check('one Island: nothing tapped', !a.tapped && !b.tapped); }
}
{
  const r = comp("Target Forest becomes a 4/4 black and green Elemental Horror creature. It's still a land.");
  check('Woodwraith reads, target scope is a land', r.supported && r.requirements[0].scope === 'target land', JSON.stringify(r.requirements));
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), i = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: f.instanceId });
  check('the Forest is now a 4/4 creature and still a land', effectivePower(f, def(t, f), t.game) === 4 && /Creature/.test(JSON.stringify(f.temporaryEffects || [])), JSON.stringify(f.temporaryEffects));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: i.instanceId });
  check('an Island chosen: no change', !(i.temporaryEffects || []).length, JSON.stringify(i.temporaryEffects));
}

section('Fungal Shambler / Erg Raiders / Ghazbán Ogre / Fulgent Distraction / Cocoon');
{
  const r = comp('You draw a card and that opponent discards a card.');
  check('Fungal Shambler reads: a draw and a discard by that opponent', r.supported && r.effects[0].kind === 'draw' && r.effects[1].kind === 'discard' && r.effects[1].forPlayerBind === 'eventPlayer', JSON.stringify(r.effects));
  const t = base(); const s0 = mk(t, 0, 'battlefield', SC('Shambler', 'Creature — Fungus', '', { p: 2, t: 2 }));
  const b = triggerBindings(t.game, { sourceId: s0.instanceId, event: { type: 'combat-damage-player', sourceId: s0.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 } });
  check('Fungal Shambler: eventPlayer is the damaged opponent', b.eventPlayer === t.P(1).playerId, JSON.stringify(b));
  const oh = [mk(t, 1, 'hand', SC('O1', 'Creature')), mk(t, 1, 'hand', SC('O2', 'Creature'))], h0 = hand(t), o0 = t.P(1).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s0.instanceId, eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [oh[0].instanceId] });
  check('I draw one, the opponent discards the chosen card', hand(t) === h0 + 1 && t.P(1).deck.hand.length === o0 - 1 && t.P(1).deck.graveyard.some(c => c.instanceId === oh[0].instanceId));
  { const t2 = base(); const sh = mk(t2, 0, 'battlefield', SC('Fungal Shambler', 'Creature — Fungus Beast', 'Whenever this creature deals damage to an opponent, you draw a card and that opponent discards a card.', { p: 2, t: 2 }));
    const fired = (queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: sh.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 2 }) || []).filter(x => x.sourceId === sh.instanceId || x.card?.instanceId === sh.instanceId);
    check('combat damage to an opponent fires it', fired.length === 1, String(fired.length));
    const none = (queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: sh.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(0).playerId, amount: 2 }) || []).filter(x => x.sourceId === sh.instanceId || x.card?.instanceId === sh.instanceId);
    check('damage to myself does not', none.length === 0, String(none.length)); }
  check('Fungal Shambler is automatic', fullyAuto('Creature — Fungus', 'Whenever this creature deals damage to an opponent, you draw a card and that opponent discards a card.', 'Fungal Shambler', { p: 2, t: 2 }));
}
{
  const txt = "If this creature didn't attack this turn, it deals 2 damage to you unless it came under your control this turn.";
  const mkE = () => { const t = base(); const e = mk(t, 0, 'battlefield', SC('Erg Raiders', 'Creature — Zombie', '', { p: 2, t: 3 })); t.game.turnNumber = 5; e.controlSinceTurn = 2; return { t, e }; };
  { const { t, e } = mkE(); const l = t.P(0).life; run(t, txt, { sourceId: e.instanceId }); check('did not attack: 2 damage to me', t.P(0).life === l - 2, String(t.P(0).life)); }
  { const { t, e } = mkE(); e.attackedTurn = 5; const l = t.P(0).life; run(t, txt, { sourceId: e.instanceId }); check('attacked: no damage', t.P(0).life === l); }
  { const { t, e } = mkE(); e.controlSinceTurn = 5; const l = t.P(0).life; run(t, txt, { sourceId: e.instanceId }); check('came under my control this turn: no damage', t.P(0).life === l); }
  check('Erg Raiders is automatic', fullyAuto('Creature — Zombie Shade', "At the beginning of your end step, if this creature didn't attack this turn, it deals 2 damage to you unless it came under your control this turn.", 'Erg Raiders', { p: 2, t: 3 }));
}
{
  const txt = 'If a player has more life than each other player, the player with the most life gains control of this creature.';
  const mkO = lives => { const t = base(); lives.forEach((l, i) => { t.P(i).life = l; }); const o = mk(t, 0, 'battlefield', SC('Ghazban Ogre', 'Creature — Ogre', '', { p: 2, t: 2 })); return { t, o }; };
  { const { t, o } = mkO([20, 30]); run(t, txt, { sourceId: o.instanceId }); check('the opponent leads: they gain control', t.P(1).deck.battlefield.some(c => c.instanceId === o.instanceId) && !inBf(t, 0, o)); }
  { const { t, o } = mkO([30, 20]); run(t, txt, { sourceId: o.instanceId }); check('I lead: I keep it', inBf(t, 0, o)); }
  { const { t, o } = mkO([30, 30]); run(t, txt, { sourceId: o.instanceId }); check('a tie for most life: nothing changes', inBf(t, 0, o)); }
}
{
  const txt = 'Choose two target creatures. Tap those creatures, then unattach all Equipment from them.';
  const r = comp(txt);
  check('Fulgent Distraction reads (two creatures)', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target', JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 1, t: 1 }));
  const e1 = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), e2 = mk(t, 1, 'battlefield', SC('Axe', 'Artifact — Equipment')), e3 = mk(t, 1, 'battlefield', SC('Bow', 'Artifact — Equipment'));
  for (const [e, h] of [[e1, a], [e2, b], [e3, c]]) { e.attachedTo = h.instanceId; h.attachments = [e.instanceId]; }
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('both chosen creatures are tapped and lost their Equipment; the third is untouched', a.tapped && b.tapped && !c.tapped && !e1.attachedTo && !e2.attachedTo && e3.attachedTo === c.instanceId);
}
{
  const txt = "Remove a pupa counter from this Aura. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying.";
  const mkC = n => { const t = base(); const host = mk(t, 0, 'battlefield', SC('Host', 'Creature — Bear', '', { p: 2, t: 2 })); const a = mk(t, 0, 'battlefield', SC('Cocoon', 'Enchantment — Aura')); a.attachedTo = host.instanceId; host.attachments = [a.instanceId]; a.counters = n ? { pupa: n } : {}; return { t, host, a }; };
  { const { t, host, a } = mkC(2); run(t, txt, { sourceId: a.instanceId }); check('with counters: one removed, Aura stays, creature unchanged', a.counters.pupa === 1 && inBf(t, 0, a) && !host.counters?.['+1/+1'] && !hasKeyword(host, def(t, host), 'Flying', t.game)); }
  { const { t, host, a } = mkC(0); run(t, txt, { sourceId: a.instanceId }); check('no counters: Aura sacrificed, creature gets +1/+1 counter and flying', !inBf(t, 0, a) && host.counters['+1/+1'] === 1 && hasKeyword(host, def(t, host), 'Flying', t.game)); }
  { // the lock: the enchanted creature stays tapped through my untap step while the Aura has a pupa counter
    for (const [n, stays] of [[1, true], [0, false]]) {
      const { t, host, a } = mkC(n); a.definitionId = mk(t, 0, 'hand', SC('Cocoon', 'Enchantment — Aura', "Enchanted creature doesn't untap during your untap step if this Aura has a pupa counter on it.")).definitionId;
      const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 1, t: 1 })); host.tapped = true; other.tapped = true;
      t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'untap'; settle(t.game);
      check(`${n} pupa counter(s): the enchanted creature ${stays ? 'stays tapped' : 'untaps'}, another creature untaps`, host.tapped === stays && other.tapped === false, `${host.tapped} ${other.tapped} ${t.game.phase}`);
    }
  }
  check('Cocoon upkeep trigger is automatic', supportedCard('Enchantment — Aura', 'Enchant creature you control\nAt the beginning of your upkeep, remove a pupa counter from this Aura. If you can\'t, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying.', 'Cocoon').r.triggers.every(x => x.supported));
}

section('Sabertooth Alley Cat: creatures without defender can\'t block it');
{
  const r = comp("Creatures without defender can't block this creature this turn.");
  check('reads', r.supported, JSON.stringify(r));
  const t = base(); const cat = mk(t, 0, 'battlefield', SC('Cat', 'Creature — Cat', '', { p: 3, t: 2 }));
  const wall = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', 'Defender', { p: 0, t: 4, keywords: ['Defender'] })), guy = mk(t, 1, 'battlefield', SC('Guy', 'Creature — Human', '', { p: 2, t: 2 }));
  const can = b => validateBlock({ blocker: b, definition: def(t, b), attackerDefinition: def(t, cat), attacker: cat, game: t.game }).legal;
  check('before: anyone can block', can(guy) && can(wall));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cat.instanceId });
  check('after: only the creature with defender can block', can(wall) && !can(guy));
}

done();
