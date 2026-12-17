// Phase 14 batch 19 (agent C): Sword of Light and Shadow, Orthion, Ancient Gold Dragon, Eldrazi Monument, Liberator, Bonehoard Dracosaur,
// Ultimate Magic: Holy, Thieving Skydiver, Meren of Clan Nel Toth (effects-b129C.js). Each wording is played through the real engine.
//   node tests/node/b160.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, interveningIfFails } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b160-def-${++uid}`;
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


const onBf = (t, i, n) => t.P(i).deck.battlefield.filter(c => (t.game.cardDefinitions[c.definitionId]?.name || '') === n).length;
const typeCount = (t, i, re) => t.P(i).deck.battlefield.filter(c => re.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
const pid = t => t.P(0).playerId;

section('Sword of Light and Shadow: gain 3 life, may return up to one creature card');
{
  const txt = 'You gain 3 life and you may return up to one target creature card from your graveyard to your hand.';
  const r = comp(txt, 'Sword of Light and Shadow');
  check('supported, asks "may", target is a graveyard creature card', r.supported && r.requirements.some(q => q.kind === 'yes-no') && r.requirements.some(q => q.kind === 'graveyard-target' && /creature card/.test(q.scope)), JSON.stringify(r.requirements));
  for (const [yes, want] of [[true, 1], [false, 0]]) {
    const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); moveCard(t.game, bear.instanceId, 'graveyard', {});
    const life = t.P(0).life, h = hand(t);
    const b = { sourceId: null }; for (const q of r.requirements) b[q.bind] = q.kind === 'yes-no' ? yes : bear.instanceId;
    applyEffects(t.game, pid(t), r.effects, b);
    check(`${yes ? 'yes' : 'no'}: life +3, card ${want ? 'returned' : 'stays'}`, t.P(0).life === life + 3 && hand(t) === h + want && t.P(0).deck.graveyard.some(c => c.instanceId === bear.instanceId) === !want);
  }
  check('a land card stays out of the target scope', !/land/.test(r.requirements.find(q => q.kind === 'graveyard-target').scope));
}

section('Orthion: five copies, haste, sacrificed at the end step');
{
  const r = comp('Create five tokens that are copies of another target creature you control. They gain haste. Sacrifice them at the beginning of the next end step.', 'Orthion, Hero of Lavabrink');
  check('supported with one target', r.supported && r.requirements.length === 1 && r.effects.filter(e => e.kind === 'copy-token').length === 5);
  const t = base(); const o = mk(t, 0, 'battlefield', SC('Orthion', 'Creature — Human', '', { p: 3, t: 3 })); const x = mk(t, 0, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  applyEffects(t.game, pid(t), r.effects, { sourceId: o.instanceId, [r.requirements[0].bind]: x.instanceId });
  check('five Wolf tokens appear (six Wolves in all)', onBf(t, 0, 'Wolf') === 6, `${onBf(t, 0, 'Wolf')}`);
  const toks = t.P(0).deck.battlefield.filter(c => c.token || c.isToken);
  check('every token has haste, the original does not', toks.length === 5 && toks.every(c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Haste', t.game)) && !hasKeyword(x, t.game.cardDefinitions[x.definitionId], 'Haste', t.game), `${toks.length}`);
  check('a delayed end-step sacrifice is waiting', (t.game.delayedTriggers || []).length >= 1);
  const two = comp('Create two tokens that are copies of target creature you control.');
  check('"two tokens … target creature you control" also reads (two copies)', two.supported && two.effects.length === 2);
  check('copies of a non-target stay by hand', !comp('Create five tokens that are copies of each creature you control.').supported);
}

section('Ancient Gold Dragon: roll a d20, that many Faerie Dragons');
for (let k = 0; k < 3; k++) {
  const t = base(); const r = comp('Roll a d20. You create a number of 1/1 blue Faerie Dragon creature tokens with flying equal to the result.', 'Ancient Gold Dragon');
  check('supported, no X question', r.supported && !r.requirements.length);
  const b = { sourceId: null }; applyEffects(t.game, pid(t), r.effects, b);
  const toks = typeCount(t, 0, /Faerie Dragon/);
  check(`rolled ${b.dieResult}: that many 1/1 flying Faerie Dragons`, b.dieResult >= 1 && b.dieResult <= 20 && toks === b.dieResult, `${b.dieResult} vs ${toks}`);
}

section('Eldrazi Monument: sacrifice a creature; if you can not, sacrifice the artifact');
{
  const txt = 'Sacrifice a creature. If you can\'t, sacrifice this artifact.';
  const r = comp(txt, 'Eldrazi Monument');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const m = mk(t, 0, 'battlefield', SC('Eldrazi Monument', 'Artifact')); const c1 = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, pid(t), r.effects, { sourceId: m.instanceId, [r.requirements[0].bind]: [c1.instanceId] });
  check('with a creature: it is sacrificed, the Monument stays', !t.P(0).deck.battlefield.some(c => c.instanceId === c1.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === m.instanceId));
  applyEffects(t.game, pid(t), r.effects, { sourceId: m.instanceId, [r.requirements[0].bind]: [] });
  check('with no creature: the Monument is sacrificed', !t.P(0).deck.battlefield.some(c => c.instanceId === m.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === m.instanceId));
  check('"If you can\'t, sacrifice" with something else by hand', !comp('Sacrifice a creature. If you can\'t, sacrifice another permanent.').supported);
}

section('Liberator: counter only when more mana was spent than its power');
{
  const text = "if the amount of mana spent to cast that spell is greater than Liberator's power, put a +1/+1 counter on Liberator.";
  const r = comp(text, "Liberator, Urza's Battlethopter");
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const d = scryfallToDefinition(SC("Liberator, Urza's Battlethopter", 'Legendary Artifact Creature — Thopter', "Flying\nWhenever you cast a spell, if the amount of mana spent to cast that spell is greater than Liberator's power, put a +1/+1 counter on Liberator.", { p: 1, t: 1 }));
  const t = base(); const lib = mk(t, 0, 'battlefield', SC("Liberator, Urza's Battlethopter", 'Legendary Artifact Creature — Thopter', "Flying\nWhenever you cast a spell, if the amount of mana spent to cast that spell is greater than Liberator's power, put a +1/+1 counter on Liberator.", { p: 1, t: 1 }));
  const cast = spent => queueTriggers(t.game, { type: 'spell-cast', sourceId: 'spell-x', controllerId: pid(t), playerId: pid(t), manaSpent: spent, manaValue: spent, typeLine: 'Sorcery' });
  const trig = (cast(2) || []).find(x => x.sourceId === lib.instanceId) || (t.game.pendingTriggers || []).find(x => x.sourceId === lib.instanceId);
  check('a cast fires the trigger', !!trig);
  const bind = n => ({ sourceId: lib.instanceId, eventManaSpent: n });
  check('spent 2 > power 1: the condition holds', !interveningIfFails(t.game, pid(t), r.effects, bind(2)));
  check('spent 1 = power 1: the condition fails (no trigger)', interveningIfFails(t.game, pid(t), r.effects, bind(1)));
  applyEffects(t.game, pid(t), r.effects, bind(2));
  check('the counter is put on Liberator', Number(lib.counters?.['+1/+1'] || 0) === 1);
  check('now power 2: spending 2 no longer qualifies, 3 does', interveningIfFails(t.game, pid(t), r.effects, bind(2)) && !interveningIfFails(t.game, pid(t), r.effects, bind(3)));
  check('a spell cast with no mana info does not qualify', interveningIfFails(t.game, pid(t), r.effects, { sourceId: lib.instanceId }));
}

section('Bonehoard Dracosaur: land exiled -> Dinosaur; nonland exiled -> Treasure');
{
  const txt = 'Exile the top two cards of your library. You may play them this turn. If you exiled a land card this way, create a 3/1 red Dinosaur creature token. If you exiled a nonland card this way, create a Treasure token.';
  const r = comp(txt, 'Bonehoard Dracosaur');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [cards, dino, tres, label] of [
    [[SC('Plains', 'Basic Land — Plains'), SC('Island', 'Basic Land — Island')], 1, 0, 'two lands'],
    [[SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bolt', 'Instant')], 0, 1, 'two nonlands'],
    [[SC('Plains', 'Basic Land — Plains'), SC('Bolt', 'Instant')], 1, 1, 'a land and a nonland'],
  ]) {
    const t = base(); top(t, 0, cards);
    applyEffects(t.game, pid(t), r.effects, { sourceId: null });
    const ex = t.P(0).deck.exile.length, d = typeCount(t, 0, /Dinosaur/), tr = typeCount(t, 0, /Treasure/);
    check(`${label}: ${dino} Dinosaur, ${tres} Treasure, 2 exiled`, ex === 2 && d === dino && tr === tres, `${ex} ${d} ${tr}`);
  }
  const t = base(); t.P(0).deck.remainingLibrary.splice(0);
  applyEffects(t.game, pid(t), r.effects, { sourceId: null });
  check('empty library: nothing exiled, no tokens', typeCount(t, 0, /Dinosaur|Treasure/) === 0);
}

section('Ultimate Magic: Holy: prevention only when cast from exile');
{
  const r = comp('Permanents you control gain indestructible until end of turn. If this spell was cast from exile, prevent all damage that would be dealt to you this turn.', 'Ultimate Magic: Holy');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [from, want] of [['exile', 1], ['hand', 0]]) {
    const t = base(); const card = { instanceId: 'sp1' };
    t.game.__resolvingFull = { kind: 'spell', card, fromZone: from };
    applyEffects(t.game, pid(t), r.effects, { sourceId: card.instanceId });
    delete t.game.__resolvingFull;
    check(`cast from ${from}: ${want ? 'damage is prevented' : 'no prevention'}`, (t.game.damagePrevention || []).filter(s => s.targetId === pid(t)).length === want, JSON.stringify(t.game.damagePrevention));
  }
}

section('Thieving Skydiver: steals the artifact, attaches it when it is an Equipment');
{
  const r = comp('If it was kicked, gain control of target artifact with mana value X or less. If that artifact is an Equipment, attach it to this creature.', 'Thieving Skydiver');
  check('one conditional group (the "if it was kicked" covers the attach too)', r.supported && r.effects[0].kind === 'condition' && r.effects[0].skip === 2 && r.effects.length === 3, JSON.stringify(r.effects));
  const tk = base(); const sd = mk(tk, 0, 'battlefield', SC('Thieving Skydiver', 'Creature — Merfolk Rogue', '', { p: 2, t: 1 })); const eq = mk(tk, 1, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  const rr = comp('Gain control of target artifact. If that artifact is an Equipment, attach it to this creature.', 'Thieving Skydiver');
  check('without the kicker wording it also reads', rr.supported && rr.effects.length === 2, JSON.stringify(rr.effects));
  applyEffects(tk.game, pid(tk), rr.effects, { sourceId: sd.instanceId, [rr.requirements[0].bind]: eq.instanceId });
  const eqNow = tk.P(0).deck.battlefield.find(c => c.instanceId === eq.instanceId);
  check('Equipment: you control it and it is attached to the Skydiver', !!eqNow && eqNow.attachedTo === sd.instanceId, JSON.stringify(eqNow && eqNow.attachedTo));
  const tn = base(); const sd2 = mk(tn, 0, 'battlefield', SC('Thieving Skydiver', 'Creature — Merfolk Rogue', '', { p: 2, t: 1 })); const rock = mk(tn, 1, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(tn.game, pid(tn), rr.effects, { sourceId: sd2.instanceId, [rr.requirements[0].bind]: rock.instanceId });
  const rn = tn.P(0).deck.battlefield.find(c => c.instanceId === rock.instanceId);
  check('plain artifact: stolen, nothing attached', !!rn && !rn.attachedTo && !(sd2.attachments || []).length);
}

section('Meren of Clan Nel Toth: return if mana value <= experience counters, else to hand');
{
  const r = comp("Choose target creature card in your graveyard. If that card's mana value is less than or equal to the number of experience counters you have, return it to the battlefield. Otherwise, put it into your hand.", 'Meren of Clan Nel Toth');
  check('supported, one graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r));
  for (const [xp, to] of [[4, 'battlefield'], [3, 'battlefield'], [2, 'hand'], [0, 'hand']]) {
    const t = base(); const big = mk(t, 0, 'battlefield', { ...SC('Big', 'Creature — Giant', '', { p: 3, t: 3 }), cmc: 3, mana_cost: '{2}{G}' }); moveCard(t.game, big.instanceId, 'graveyard', {});
    t.P(0).counters = { experience: xp }; const h = hand(t);
    applyEffects(t.game, pid(t), r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
    const where = t.P(0).deck.battlefield.some(c => c.instanceId === big.instanceId) ? 'battlefield' : hand(t) === h + 1 ? 'hand' : 'other';
    check(`mana value 3, ${xp} experience: ${to}`, where === to, where);
  }
}

done();
