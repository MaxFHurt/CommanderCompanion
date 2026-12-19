// Phase 14 batch 1 (long tail): conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b193-def-${++uid}`;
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
import { triggerBindings } from '../../src/game/ops.js';
import { definitionFor } from '../../src/engine/effects.js';
const bear = (t, i, name = 'Bear', type = 'Creature — Bear', p = 2, tt = 2) => mk(t, i, 'battlefield', SC(name, type, '', { p, t: tt }));
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const life = (t, i) => t.P(i).life;

section('Brackish Blunder: bounce, Map only if it was tapped');
{
  const txt = "Return target creature to its owner's hand. If it was tapped, create a Map token.";
  const r = comp(txt, 'Brackish Blunder');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  for (const tapped of [true, false]) {
    const t = base(), v = bear(t, 1); v.tapped = tapped;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
    const maps = t.P(0).deck.battlefield.filter(c => /Map/.test(definitionFor(t.game, c)?.typeLine || definitionFor(t.game, c)?.name || '') || c.name === 'Map').length;
    check(`tapped=${tapped}: creature back in hand`, t.P(1).deck.hand.some(c => c.instanceId === v.instanceId));
    check(`tapped=${tapped}: Map tokens ${tapped ? 1 : 0}`, maps === (tapped ? 1 : 0), String(maps));
  }
}

section('Aerie Ouphes: sacrificed power to a flyer');
{
  const t = base(), me = bear(t, 0, 'Aerie Ouphes', 'Creature — Ouphe', 3, 3); me.counters = { '+1/+1': 1 };
  const fly = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 9, keywords: ['Flying'] }));
  const r = comp('It deals damage equal to its power to target creature with flying.', 'Aerie Ouphes');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const pw = effectivePower(me, definitionFor(t.game, me), t.game);
  moveCard(t.game, me.instanceId, 'graveyard', {});
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, sacrificedId: me.instanceId, sacrificedPower: pw, [r.requirements[0].bind]: fly.instanceId });
  check('Bird took 4 (power 3 + counter)', Number(fly.damageMarked || 0) === 4 && pw === 4, `${fly.damageMarked} pw ${pw}`);
}

section('Incite Rebellion: each player takes damage = their creature count, as do their creatures');
{
  const t = base();
  const a = [bear(t, 0, 'A1', 'Creature — Bear', 2, 9), bear(t, 0, 'A2', 'Creature — Bear', 2, 9)], b = [bear(t, 1, 'B1', 'Creature — Bear', 2, 9), bear(t, 1, 'B2', 'Creature — Bear', 2, 9), bear(t, 1, 'B3', 'Creature — Bear', 2, 9)];
  const r = comp('For each player, Incite Rebellion deals damage to that player and each creature that player controls equal to the number of creatures they control.', 'Incite Rebellion');
  check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const l0 = life(t, 0), l1 = life(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('I take 2, opponent takes 3', l0 - life(t, 0) === 2 && l1 - life(t, 1) === 3, `${l0 - life(t, 0)} ${l1 - life(t, 1)}`);
  check('my creatures took 2, theirs 3', a.every(c => c.damageMarked === 2) && b.every(c => c.damageMarked === 3), JSON.stringify([...a, ...b].map(c => c.damageMarked)));
  const t2 = base(); const l = life(t2, 0);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no creatures: no damage', life(t2, 0) === l);
  check('other cards\' names stay by hand', !comp('For each player, Bogus deals damage to that player and each creature that player controls equal to the number of creatures they control.', 'Incite Rebellion').supported);
}

section("Can't Stay Away: returned creature is exiled if it would die");
{
  const t = base();
  const gy = mk(t, 0, 'graveyard', SC('Cheap Guy', 'Creature — Elf', '', { p: 1, t: 1 })), big = mk(t, 0, 'graveyard', SC('Big Guy', 'Creature — Elf', '', { p: 1, t: 1 }));
  const r = comp(`Return target creature card with mana value 3 or less from your graveyard to the battlefield. It gains "If this creature would die, exile it instead."`, "Can't Stay Away");
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: gy.instanceId });
  const onBf = t.P(0).deck.battlefield.find(c => c.instanceId === gy.instanceId);
  check('it returned', !!onBf);
  moveCard(t.game, gy.instanceId, 'graveyard', {});
  check('dying exiles it', (t.P(0).deck.exile || []).some(c => c.instanceId === gy.instanceId) && !t.P(0).deck.graveyard.some(c => c.instanceId === gy.instanceId));
  check('an unrelated creature card still goes to the graveyard', t.P(0).deck.graveyard.some(c => c.instanceId === big.instanceId));
}

section('Souls of the Faultless: gain that much, the attacking player loses that much');
{
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Souls of the Faultless', 'Creature — Spirit', 'Defender\nWhenever this creature is dealt combat damage, you gain that much life and attacking player loses that much life.', { p: 1, t: 4 }));
  const atk = bear(t, 1);
  const ev = { type: 'combat-damage-creature', sourceId: atk.instanceId, controllerId: t.P(1).playerId, targetId: s.instanceId, amount: 3 };
  queueTriggers(t.game, ev);
  const rows = pendingFor(t, s);
  check('trigger fires', rows.length === 1, String(rows.length));
  const r = comp('you gain that much life and attacking player loses that much life.', 'Souls of the Faultless');
  check('compiles', r.supported, JSON.stringify(r));
  const b = triggerBindings(t.game, rows[0] || { event: ev, sourceId: s.instanceId });
  const l0 = life(t, 0), l1 = life(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('I gain 3, the attacker\'s controller loses 3', life(t, 0) - l0 === 3 && l1 - life(t, 1) === 3, `${life(t, 0) - l0} ${l1 - life(t, 1)}`);
}
done();
