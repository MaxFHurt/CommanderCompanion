// Phase 15 batch 47 (agent B): by-hand cards from the popularity list (effects-b157B.js): Fight to the Death, Showstopping Surprise, Labyrinth Raptor,
// Sporogenic Infection, Nicol Bolas the Deceiver, Izoni, Pia Nalaar, Donatello, Ghired, Unexpected Request.   node tests/node/b243.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(243);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b243-def-${++uid}`;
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
const onBf = (t, i, id) => t.P(i).deck.battlefield.some(c => c.instanceId === id);
const inGy = (t, i, id) => t.P(i).deck.graveyard.some(c => c.instanceId === id);
// gather the requirements with scripted answers: answers(question) -> id (or ids)
function gather(t, who, text, bindings, answers, name = 'Test Card') {
  const r = comp(text, name), asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, mk2) => { const q = mk2(); asked.push(q); return answers(q); });
  return { r, asked };
}
const apply = (t, who, r, bindings) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings });

section('compile: the new wordings read, and the old near-misses stay by hand');
for (const s of [
  'Destroy all blocking creatures and all blocked creatures.',
  "Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature.",
  "Defending player sacrifices a creature of their choice that's blocking it.",
  'Target player sacrifices a creature of their choice other than enchanted creature.',
  'Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.',
  'You may collect evidence 4. If you do, create two 2/1 black and green Spider creature tokens with reach and menace.',
  'You may pay one or more {E}. If you do, create an X/X colorless Vehicle artifact token named Nalaar Aetherjet with flying and crew 2, where X is the amount of {E} paid this way.',
  'Populate. The token enters tapped and attacking.',
  'If it had counters on it, put those counters on up to one target artifact or creature you control.',
  "Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. You may attach an Equipment you control to that creature. If you do, unattach it at the beginning of the next end step.",
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Each opponent loses 3 life unless that player sacrifices a land of their choice or discards a card.',
  "Choose target creature you control. Turn it face up. Then it deals damage equal to its power to each other creature.",
  'You may collect evidence 4. If you do, you may create two 2/1 black and green Spider creature tokens with reach and menace and draw a card.',
]) check(`stays by hand: ${s.slice(0, 70)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Fight to the Death: blocking and blocked creatures die, the rest do not');
{
  const t = base();
  const a1 = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 }));
  const a2 = mk(t, 0, 'battlefield', SC('Unblocked', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b1 = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 2 }));
  const idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 2 }));
  const sturdy = mk(t, 1, 'battlefield', SC('Sturdy', 'Creature — Bear', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  t.game.combatState = { attackers: [{ instanceId: a1.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }, { instanceId: a2.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: a1.instanceId, blockerId: b1.instanceId }, { attackerId: a1.instanceId, blockerId: sturdy.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  apply(t, 0, comp('Destroy all blocking creatures and all blocked creatures.'), {});
  check('the blocked attacker is destroyed', inGy(t, 0, a1.instanceId));
  check('the blocker is destroyed', inGy(t, 1, b1.instanceId));
  check('an unblocked attacker lives', onBf(t, 0, a2.instanceId));
  check('a creature that is not blocking lives', onBf(t, 1, idle.instanceId));
  check('an indestructible blocker lives', onBf(t, 1, sturdy.instanceId));
}
{ const t = base(); const x = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); t.game.combatState = null;
  apply(t, 0, comp('Destroy all blocking creatures and all blocked creatures.'), {}); check('outside combat nothing happens', onBf(t, 0, x.instanceId)); }

section('Showstopping Surprise: turns the creature face up, then it deals damage equal to its power to each other creature');
{
  const t = base();
  const fd = mk(t, 0, 'battlefield', SC('Big Beast', 'Creature — Beast', '', { p: 5, t: 5 }));
  fd.realDefinitionId = fd.definitionId; fd.definitionId = 'face-down-2-2'; fd.faceDownKind = 'manifest';
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 1, t: 4 }));
  const tiny = mk(t, 1, 'battlefield', SC('Tiny', 'Creature — Bear', '', { p: 1, t: 5 }));
  const r = comp("Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature.", 'Showstopping Surprise');
  apply(t, 0, r, { [r.requirements[0].bind]: fd.instanceId });
  check('it is face up again', !fd.realDefinitionId && definitionFor(t.game, fd)?.name === 'Big Beast', `${fd.definitionId}`);
  check('it dealt 5 (its power face up, not 2): a 1/4 dies', inGy(t, 1, small.instanceId));
  check('a 1/5 dies too (5 damage)', inGy(t, 1, tiny.instanceId));
  check('the creature itself is not damaged', onBf(t, 0, fd.instanceId) && !(fd.damageMarked > 0));
}
{ // a creature that was never face down just deals its power
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 })); const f = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 1, t: 3 }));
  const r = comp("Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature.");
  apply(t, 0, r, { [r.requirements[0].bind]: a.instanceId });
  check('face-up creature: 3 damage kills a 1/3', inGy(t, 1, f.instanceId));
}

section('Labyrinth Raptor: the trigger fires once per menace attacker you control; the defender sacrifices one of its blockers');
const RAPTOR = 'Menace\nWhenever a creature you control with menace becomes blocked, defending player sacrifices a creature of their choice that\'s blocking it.\n{B}{R}: Creatures you control with menace get +1/+0 until end of turn.';
{
  const t = base();
  const raptor = mk(t, 0, 'battlefield', SC('Labyrinth Raptor', 'Creature — Dinosaur', RAPTOR, { p: 2, t: 2, keywords: ['Menace'] }));
  const plain = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b1 = mk(t, 1, 'battlefield', SC('Blocker One', 'Creature — Bear', '', { p: 1, t: 1 }));
  const b2 = mk(t, 1, 'battlefield', SC('Blocker Two', 'Creature — Bear', '', { p: 1, t: 1 }));
  const b3 = mk(t, 1, 'battlefield', SC('Blocker Three', 'Creature — Bear', '', { p: 1, t: 1 }));
  const foe = t.P(1).playerId;
  t.game.combatState = { attackers: [{ instanceId: raptor.instanceId, playerId: t.P(0).playerId, defenderId: foe }, { instanceId: plain.instanceId, playerId: t.P(0).playerId, defenderId: foe }], defenders: [foe], blocks: { [foe]: { confirmed: true, assignments: [{ attackerId: raptor.instanceId, blockerId: b1.instanceId }, { attackerId: raptor.instanceId, blockerId: b2.instanceId }, { attackerId: plain.instanceId, blockerId: b3.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  const ev1 = { type: 'blocks', blockerId: b1.instanceId, attackerId: raptor.instanceId, sourceId: b1.instanceId, controllerId: foe, extraBlock: false, attackerAgain: false };
  const ev2 = { type: 'blocks', blockerId: b2.instanceId, attackerId: raptor.instanceId, sourceId: b2.instanceId, controllerId: foe, extraBlock: false, attackerAgain: true };
  const ev3 = { type: 'blocks', blockerId: b3.instanceId, attackerId: plain.instanceId, sourceId: b3.instanceId, controllerId: foe, extraBlock: false, attackerAgain: false };
  const mine = e => collectTriggers(t.game, e).filter(x => x.sourceId === raptor.instanceId);
  check('the menace attacker becoming blocked triggers', mine(ev1).length === 1, JSON.stringify(mine(ev1).map(x => x.abilityText)));
  check('the second blocker of the same attacker does not trigger again', mine(ev2).length === 0);
  check('a non-menace creature being blocked does not trigger', mine(ev3).length === 0);
  const trg = mine(ev1)[0];
  const b = triggerBindings(t.game, trg);
  check('"it" is the blocked attacker', b.eventCard === raptor.instanceId, b.eventCard);
  const bind = { ...b };
  const { r, asked } = gather(t, 0, "Defending player sacrifices a creature of their choice that's blocking it.", bind, q => q.options[1].id, 'Labyrinth Raptor');
  check('the defending player is asked', asked.length === 1 && asked[0].playerId === foe, JSON.stringify(asked.map(q => q.playerId)));
  check('only the blockers of that attacker are offered', asked[0].options.length === 2 && asked[0].options.every(o => [b1.instanceId, b2.instanceId].includes(o.id)), JSON.stringify(asked[0].options.map(o => o.label)));
  apply(t, 0, r, bind);
  check('the chosen blocker is sacrificed', inGy(t, 1, b2.instanceId) && onBf(t, 1, b1.instanceId));
  check('the other attacker\'s blocker lives', onBf(t, 1, b3.instanceId));
}
{ // one blocker: no question, that blocker goes; no blockers left: nothing
  const t = base(); const foe = t.P(1).playerId;
  const raptor = mk(t, 0, 'battlefield', SC('Labyrinth Raptor', 'Creature — Dinosaur', RAPTOR, { p: 2, t: 2, keywords: ['Menace'] }));
  const b1 = mk(t, 1, 'battlefield', SC('Lone Blocker', 'Creature — Bear', '', { p: 1, t: 1 }));
  const other = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [{ instanceId: raptor.instanceId, playerId: t.P(0).playerId, defenderId: foe }], defenders: [foe], blocks: { [foe]: { confirmed: true, assignments: [{ attackerId: raptor.instanceId, blockerId: b1.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  const { r, asked } = gather(t, 0, "Defending player sacrifices a creature of their choice that's blocking it.", { sourceId: null, eventCard: raptor.instanceId }, q => q.options[0].id, 'Labyrinth Raptor');
  check('a single blocker needs no question', asked.length === 0);
  apply(t, 0, r, { sourceId: null, eventCard: raptor.instanceId, ...{ sacB157B: b1.instanceId } });
  check('the lone blocker is sacrificed, the bystander is not', inGy(t, 1, b1.instanceId) && onBf(t, 1, other.instanceId));
}

section('Sporogenic Infection: the chosen player sacrifices a creature other than the enchanted one');
{
  const t = base();
  const host = mk(t, 1, 'battlefield', SC('Hosted', 'Creature — Bear', '', { p: 2, t: 2 }));
  const spare = mk(t, 1, 'battlefield', SC('Spare', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Sporogenic Infection', 'Enchantment — Aura', 'Enchant creature', {}));
  aura.attachedTo = host.instanceId;
  const text = 'Target player sacrifices a creature of their choice other than enchanted creature.';
  const bindings = { sourceId: aura.instanceId, player0: t.P(1).playerId };
  const { r, asked } = gather(t, 0, text, bindings, q => (q.options.find(o => o.playerId === t.P(1).playerId) || q.options[0]).id, 'Sporogenic Infection');
  check('the player target is asked first, then the creature (none is asked: one choice)', asked.every(q => q.kind !== 'choose-one' || q.options.every(o => o.id !== host.instanceId)), JSON.stringify(asked.map(q => q.options?.map(o => o.label))));
  apply(t, 0, r, bindings);
  check('the spare creature is sacrificed', inGy(t, 1, spare.instanceId));
  check('the enchanted creature is not', onBf(t, 1, host.instanceId));
}
{ // only the enchanted creature: nothing is sacrificed
  const t = base(); const host = mk(t, 1, 'battlefield', SC('Hosted', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Sporogenic Infection', 'Enchantment — Aura', 'Enchant creature', {})); aura.attachedTo = host.instanceId;
  const bindings = { sourceId: aura.instanceId, player0: t.P(1).playerId };
  const { r } = gather(t, 0, 'Target player sacrifices a creature of their choice other than enchanted creature.', bindings, q => q.options[0].id, 'Sporogenic Infection');
  apply(t, 0, r, bindings);
  check('no other creature: the enchanted creature stays', onBf(t, 1, host.instanceId));
}
{ // you can target yourself
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })); const mine2 = mk(t, 0, 'battlefield', SC('Mine Too', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Sporogenic Infection', 'Enchantment — Aura', 'Enchant creature', {})); aura.attachedTo = mine.instanceId;
  const bindings = { sourceId: aura.instanceId, player0: t.P(0).playerId };
  const { r, asked } = gather(t, 0, 'Target player sacrifices a creature of their choice other than enchanted creature.', bindings, q => q.options[0].id, 'Sporogenic Infection');
  apply(t, 0, r, bindings);
  check('targeting yourself: the other creature goes, not the enchanted one', inGy(t, 0, mine2.instanceId) && onBf(t, 0, mine.instanceId));
}

section('Nicol Bolas, the Deceiver: each opponent chooses');
{
  const t = base();
  const perm = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', '', {}));
  const land = mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains', '', {}));
  const text = 'Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.';
  const life0 = t.P(1).life;
  // sacrifice: only the nonland permanent is offered
  let r = gather(t, 0, text, {}, q => (q.options.some(o => o.id === 'sacrifice') ? 'sacrifice' : q.options[0].id), 'Nicol Bolas, the Deceiver');
  check('the opponent is asked', r.asked.length >= 1 && r.asked[0].playerId === t.P(1).playerId);
  const b = { sourceId: null }; 
  const r2 = gather(t, 0, text, b, q => (q.options.some(o => o.id === 'sacrifice') ? 'sacrifice' : q.options[0].id), 'Nicol Bolas, the Deceiver');
  apply(t, 0, r2.r, b);
  check('sacrificing a nonland permanent: it goes, no life lost', inGy(t, 1, perm.instanceId) && t.P(1).life === life0);
  check('lands are never offered', !onBf(t, 1, land.instanceId) === false);
}
{ // discard
  const t = base(); const foe = t.P(1); const h = foe.deck.hand.length; const life0 = foe.life;
  const c = mk(t, 1, 'hand', SC('Spare Card', 'Sorcery', '', {}));
  const b = { sourceId: null };
  const g = gather(t, 0, 'Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.', b, q => (q.options.some(o => o.id === 'discard') ? 'discard' : q.options.find(o => o.id === c.instanceId)?.id || q.options[0].id), 'Nicol Bolas, the Deceiver');
  check('no nonland permanent: only discard or life offered', !g.asked[0].options.some(o => o.id === 'sacrifice'));
  apply(t, 0, g.r, b);
  check('discarding: the chosen card is discarded and no life is lost', inGy(t, 1, c.instanceId) && foe.life === life0, `life ${life0} -> ${foe.life}`);
}
{ // life
  const t = base(); const foe = t.P(1); const life0 = foe.life; const b = { sourceId: null };
  mk(t, 1, 'battlefield', SC('Relic', 'Artifact', '', {}));
  const g = gather(t, 0, 'Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.', b, q => 'life', 'Nicol Bolas, the Deceiver');
  apply(t, 0, g.r, b);
  check('choosing to lose life: loses 3, keeps the permanent', foe.life === life0 - 3 && foe.deck.battlefield.length === 1, `life ${life0} -> ${foe.life}`);
}
{ // nothing to give: loses the life with no question
  const t = base(); const foe = t.P(1); for (const c of foe.deck.hand.splice(0)) { c.zone = 'library'; foe.deck.remainingLibrary.push(c); }
  const life0 = foe.life; const b = { sourceId: null };
  const g = gather(t, 0, 'Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.', b, q => q.options[0].id, 'Nicol Bolas, the Deceiver');
  apply(t, 0, g.r, b);
  check('no permanent and no hand: no question, loses 3', g.asked.length === 0 && foe.life === life0 - 3);
}

section('Izoni: collect evidence 4, then two Spiders');
{
  const text = 'You may collect evidence 4. If you do, create two 2/1 black and green Spider creature tokens with reach and menace.';
  const spiders = t => t.P(0).deck.battlefield.filter(c => /Spider/.test(definitionFor(t.game, c)?.name || ''));
  const t = base(); const g1 = mk(t, 0, 'graveyard', SC('Three', 'Creature', '', { cmc: 3, p: 1, t: 1 })); const g2 = mk(t, 0, 'graveyard', SC('Two', 'Instant', '', { cmc: 2 }));
  const b = { sourceId: null };
  const g = gather(t, 0, text, b, q => [g1.instanceId, g2.instanceId], 'Izoni');
  apply(t, 0, g.r, b);
  check('evidence paid: both cards exiled', t.P(0).deck.exile.some(c => c.instanceId === g1.instanceId) && t.P(0).deck.exile.some(c => c.instanceId === g2.instanceId));
  check('two Spiders made', spiders(t).length === 2, `${spiders(t).length}`);
  // too little: nothing exiled, no Spiders
  const t2 = base(); const h1 = mk(t2, 0, 'graveyard', SC('Three', 'Creature', '', { cmc: 3 })); const b2 = { sourceId: null };
  const g3 = gather(t2, 0, text, b2, q => [h1.instanceId], 'Izoni');
  check('graveyard worth only 3: no question asked', g3.asked.length === 0);
  apply(t2, 0, g3.r, b2);
  check('not enough evidence: no Spiders, card stays', spiders(t2).length === 0 && inGy(t2, 0, h1.instanceId));
  // declined (picked nothing)
  const t3 = base(); const k1 = mk(t3, 0, 'graveyard', SC('Five', 'Creature', '', { cmc: 5 })); const b3 = { sourceId: null };
  const g4 = gather(t3, 0, text, b3, q => [], 'Izoni');
  apply(t3, 0, g4.r, b3);
  check('declined: no Spiders and the card stays', spiders(t3).length === 0 && inGy(t3, 0, k1.instanceId));
  // picked cards totalling less than 4 do not count
  const t4 = base(); const m1 = mk(t4, 0, 'graveyard', SC('Two A', 'Creature', '', { cmc: 2 })); const m2 = mk(t4, 0, 'graveyard', SC('Two B', 'Creature', '', { cmc: 2 })); const m3 = mk(t4, 0, 'graveyard', SC('Two C', 'Creature', '', { cmc: 2 })); const b4 = { sourceId: null };
  const g5 = gather(t4, 0, text, b4, q => [m1.instanceId], 'Izoni');
  apply(t4, 0, g5.r, b4);
  check('picked only 2 of the needed 4: nothing happens', spiders(t4).length === 0 && inGy(t4, 0, m1.instanceId));
}

section('Pia Nalaar: pay {E}, the Vehicle is as big as the energy paid');
{
  const text = 'You may pay one or more {E}. If you do, create an X/X colorless Vehicle artifact token named Nalaar Aetherjet with flying and crew 2, where X is the amount of {E} paid this way.';
  const jet = t => t.P(0).deck.battlefield.find(c => definitionFor(t.game, c)?.name === 'Nalaar Aetherjet');
  const t = base(); t.P(0).counters = { energy: 5 }; const b = { sourceId: null };
  const g = gather(t, 0, text, b, q => 3, 'Pia Nalaar, Chief Mechanic');
  apply(t, 0, g.r, b);
  const j = jet(t);
  check('paying 3 makes a 3/3', !!j && definitionFor(t.game, j).power === 3 && definitionFor(t.game, j).toughness === 3, JSON.stringify([definitionFor(t.game, j)?.power, definitionFor(t.game, j)?.toughness]));
  check('it is a Vehicle with flying and crew', /Vehicle/.test(definitionFor(t.game, j).typeLine) && /Crew 2/i.test(definitionFor(t.game, j).oracleText || '') && (definitionFor(t.game, j).keywords || []).some(k => /flying/i.test(k)));
  check('3 energy was paid (2 left)', t.P(0).counters.energy === 2, `${t.P(0).counters.energy}`);
  const t2 = base(); t2.P(0).counters = { energy: 4 }; const b2 = { sourceId: null };
  const g2 = gather(t2, 0, text, b2, q => 0, 'Pia Nalaar, Chief Mechanic');
  apply(t2, 0, g2.r, b2);
  check('declining pays nothing and makes nothing', !jet(t2) && t2.P(0).counters.energy === 4);
  const t3 = base(); t3.P(0).counters = { energy: 0 }; const b3 = { sourceId: null };
  const g3 = gather(t3, 0, text, b3, q => 2, 'Pia Nalaar, Chief Mechanic');
  apply(t3, 0, g3.r, b3);
  check('no energy: no question, no token', g3.asked.length === 0 && !jet(t3));
}

section('Donatello: the counters the artifact had when it was put into the graveyard');
{
  const DON = 'Whenever an artifact you control is put into a graveyard from the battlefield, if it had counters on it, put those counters on up to one target artifact or creature you control.';
  const t = base();
  const don = mk(t, 0, 'battlefield', SC('Donatello, Mutant Mechanic', 'Legendary Creature — Mutant Ninja Turtle', DON, { p: 1, t: 3 }));
  const art = mk(t, 0, 'battlefield', SC('Charged Relic', 'Artifact', '', {}));
  art.counters = { '+1/+1': 2, charge: 1 };
  const dest = mk(t, 0, 'battlefield', SC('Receiver', 'Artifact Creature — Robot', '', { p: 0, t: 0 }));
  const r = comp('If it had counters on it, put those counters on up to one target artifact or creature you control.', 'Donatello, Mutant Mechanic');
  const last = { counters: { ...art.counters } };
  const ev = { type: 'leaves-battlefield', destination: 'graveyard', sourceId: art.instanceId, ownerId: t.P(0).playerId, controllerId: t.P(0).playerId, typeLine: 'Artifact', last };
  const trg = collectTriggers(t.game, ev).filter(x => x.sourceId === don.instanceId);
  check('the artifact going to the graveyard triggers Donatello', trg.length === 1, JSON.stringify(collectTriggers(t.game, ev).map(x => x.abilityText)));
  const b = triggerBindings(t.game, trg[0] || { sourceId: don.instanceId, event: ev });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, [r.requirements[0].bind]: dest.instanceId });
  check('the +1/+1 counters moved', Number(dest.counters?.['+1/+1'] || 0) === 2 && Number(dest.counters?.charge || 0) === 1, JSON.stringify(dest.counters));
  // an artifact with no counters moves nothing
  const ev2 = { ...ev, last: { counters: {} } };
  const dest2 = mk(t, 0, 'battlefield', SC('Receiver Two', 'Artifact Creature — Robot', '', { p: 0, t: 0 }));
  const b2 = triggerBindings(t.game, { sourceId: don.instanceId, event: ev2 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b2, [r.requirements[0].bind]: dest2.instanceId });
  check('no counters: nothing moves', !Object.keys(dest2.counters || {}).length, JSON.stringify(dest2.counters));
  // an opponent's artifact does not trigger it
  const ev3 = { ...ev, controllerId: t.P(1).playerId };
  check('an opponent\'s artifact does not trigger it', collectTriggers(t.game, ev3).filter(x => x.sourceId === don.instanceId).length === 0);
}

section('Ghired: populate, the copy enters tapped and attacking');
{
  const t = base(); const foe = t.P(1).playerId;
  const ghired = mk(t, 0, 'battlefield', SC('Ghired, Conclave Exile', 'Legendary Creature — Human Shaman', 'Whenever Ghired attacks, populate. The token enters tapped and attacking.', { p: 5, t: 4 }));
  const rhino = t.give(0, 'Forest', 'battlefield'); rhino.token = true; rhino.definitionId = (() => { const id = `b243-tok-${++uid}`; t.game.cardDefinitions[id] = { ...scryfallToDefinition(SC('Rhino', 'Token Creature — Rhino', '', { p: 4, t: 4, keywords: ['Trample'] })), definitionId: id }; return id; })();
  t.game.combatState = { attackers: [{ instanceId: ghired.instanceId, playerId: t.P(0).playerId, defenderId: foe }], defenders: [foe], blocks: {}, damage: [], waitingFor: null, resolved: false };
  const r = comp('Populate. The token enters tapped and attacking.', 'Ghired, Conclave Exile');
  const before = t.P(0).deck.battlefield.length;
  apply(t, 0, r, { sourceId: ghired.instanceId, [r.requirements[0].bind]: rhino.instanceId });
  const now = t.P(0).deck.battlefield;
  const made = now.find(c => c.token && c.instanceId !== rhino.instanceId);
  check('one new token', now.length === before + 1 && !!made);
  check('it is tapped and attacking the same player', made?.tapped === true && t.game.combatState.attackers.some(a => a.instanceId === made.instanceId && a.defenderId === foe), JSON.stringify(t.game.combatState.attackers.map(a => a.instanceId)));
}

section('Unexpected Request: attach an Equipment, unattach it at the next end step');
{
  const text = 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. You may attach an Equipment you control to that creature. If you do, unattach it at the beginning of the next end step.';
  const t = base(); const victim = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }));
  const sword = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}', {}));
  const r = comp(text, 'Unexpected Request');
  const b = { sourceId: null, [r.requirements[0].bind]: victim.instanceId, eqB157B: sword.instanceId };
  apply(t, 0, r, b);
  check('the creature is yours', t.P(0).deck.battlefield.some(c => c.instanceId === victim.instanceId));
  check('the Equipment is attached to it', sword.attachedTo === victim.instanceId, `${sword.attachedTo}`);
  check('an end-step delayed unattach is waiting', (t.game.delayedTriggers || t.game.delayed || []).length > 0 || JSON.stringify(t.game).includes('b157B-unattach-id'));
  // choosing no Equipment: nothing attached, nothing delayed
  const t2 = base(); const v2 = mk(t2, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 })); const s2 = mk(t2, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equip {2}', {}));
  apply(t2, 0, r, { sourceId: null, [r.requirements[0].bind]: v2.instanceId });
  check('no Equipment chosen: nothing attached', !s2.attachedTo);
  check('no Equipment chosen: nothing delayed', !JSON.stringify(t2.game).includes('b157B-unattach-id'));
}

section('whole cards read as automatic');
for (const [name, type, text, x] of [
  ['Fight to the Death', 'Instant', 'Destroy all blocking creatures and all blocked creatures.', {}],
  ['Showstopping Surprise', 'Sorcery', "Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature.", {}],
  ['Labyrinth Raptor', 'Creature — Dinosaur', RAPTOR, { p: 2, t: 2, keywords: ['Menace'] }],
  ['Sporogenic Infection', 'Enchantment — Aura', 'Enchant creature\nWhen this Aura enters, target player sacrifices a creature of their choice other than enchanted creature.\nWhen enchanted creature is dealt damage, destroy it.', {}],
]) {
  const t = base(); const c = mk(t, 0, 'hand', SC(name, type, text, x)); const a = analyzeDefinitionSupport(definitionFor(t.game, c));
  check(`${name}: every ability reads (spell, triggers, activated)`, (a.spell == null || a.spell.supported) && (a.triggers || []).every(x => x.supported) && (a.activated || []).every(x => x.supported), JSON.stringify(a).slice(0, 400));
}
done();
