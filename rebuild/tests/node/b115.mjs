// Phase 14 batch 5, agent A: energy/ticket counters, "exiles the top N cards", "deals damage equal to its power to each other creature", "becomes blocked", "add that much".   node tests/node/b115A.mjs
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
  const d = scryfallToDefinition(scry), id = `b115A-def-${++uid}`;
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

const lib = (t, i) => t.P(i).deck.remainingLibrary.length;
const exiled = (t, i) => (t.P(i).deck.exile || []).length;

section('energy and ticket counters');
{
  const t = base(); run(t, 'you get six {E} .');
  check('six energy', t.P(0).counters?.energy === 6, JSON.stringify(t.P(0).counters));
  run(t, 'You get {TK}{TK}.'); run(t, 'You get {TK}.');
  check('three tickets', t.P(0).counters?.ticket === 3, JSON.stringify(t.P(0).counters));
  check('"you get {TK}{TK} and a sticker" stays by hand', !comp('You get {TK}{TK}. You may put a sticker on a nonland permanent you own.').supported);
}
section('that player exiles the top N cards');
{
  const t = base(); const l1 = lib(t, 1), e1 = exiled(t, 1), l0 = lib(t, 0);
  run(t, 'that player exiles the top two cards of their library.', { eventPlayer: t.P(1).playerId });
  check('opponent loses two from the library, both exiled', lib(t, 1) === l1 - 2 && exiled(t, 1) === e1 + 2 && lib(t, 0) === l0, `${l1}->${lib(t, 1)} exile ${exiled(t, 1)}`);
  const t2 = base(); const n = lib(t2, 1);
  run(t2, 'Defending player exiles the top twenty cards of their library.', { defendingPlayer: t2.P(1).playerId });
  check('defending player: twenty exiled', lib(t2, 1) === Math.max(0, n - 20), `${n}->${lib(t2, 1)}`);
  const t3 = base(); const n3 = lib(t3, 1), r = comp('Target opponent exiles the top half of their library, rounded up.');
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t3.P(1).playerId });
  check('half rounded up', lib(t3, 1) === n3 - Math.ceil(n3 / 2), `${n3}->${lib(t3, 1)}`);
  const t4 = base(); const h4 = hand(t4);
  run(t4, 'that player exiles the top two cards of their library and you draw two cards.', { eventPlayer: t4.P(1).playerId });
  check('Sire of Stagnation: they exile two, you draw two', hand(t4) === h4 + 2 && exiled(t4, 1) >= 2);
  const t5 = base(); run(t5, 'that player exiles the top two cards of their library.', { eventPlayer: null });
  check('no player bound: nothing happens', exiled(t5, 0) === 0 && exiled(t5, 1) === 0);
  check('"exiles cards from the top until" is still not this reading', comp('Target opponent exiles cards from the top of their library until they exile a land card.').effects.every(e => e.kind !== 'b115A-exile-top'));
}
section('deals damage equal to its power to each other creature');
{
  const r = comp('Put X +1/+1 counters on target creature you control. It deals damage equal to its power to each other creature.');
  check('Nova Flame compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Beast', '', { p: 3, t: 5 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Elf', '', { p: 2, t: 4 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 1, target0: big.instanceId });
  const gone = c => !t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === c.instanceId));
  check('Big (power 4 after the counter) kills 2/4 and 1/3 and its own 1/2 friend', gone(mine) && gone(theirs) && gone(small));
  check('Big itself takes no damage and stays', !gone(big) && !Number(big.damageMarked || 0));
  const r2 = comp('Choose target creature you control. It deals damage equal to its power to each other creature. If this spell was cast from a graveyard, discard your hand and draw four cards.');
  check('Nibelheim Aflame compiles', r2.supported, JSON.stringify(r2.unsupported));
  const r3 = comp('Put target creature card from a graveyard onto the battlefield under your control. That creature deals damage equal to its power to each other creature.');
  check('a creature coming from a graveyard deals the damage itself (Too Greedily, Too Deep, batch 23)', r3.supported && r3.effects.some(e => e.kind === 'b133C-power-each' && e.bind === 'grave0'), JSON.stringify(r3.effects));
}
section('target unblocked attacking creature becomes blocked');
{
  const r = comp('Target unblocked attacking creature becomes blocked.');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Raider', 'Creature — Orc', '', { p: 3, t: 3 }));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId }], blocks: {} };
  let seen = 0;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, onEvent: e => { if (e.type === 'blocks' && e.attackerId === a.instanceId) seen++; } });
  check('the attacker is now blocked', t.game.combatState.attackers[0].blocked === true);
  check('"becomes blocked" is sent once', seen === 1, String(seen));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, onEvent: e => { if (e.type === 'blocks') seen++; } });
  check('already blocked: no second event', seen === 1);
  const b = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 }));
  const t2 = base(); const a2 = mk(t2, 1, 'battlefield', SC('Raider', 'Creature — Orc', '', { p: 3, t: 3 }));
  t2.game.combatState = { attackers: [{ instanceId: a2.instanceId, playerId: t2.P(1).playerId, defenderId: t2.P(0).playerId }], blocks: {} };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: 'nope' });
  check('a target that is not attacking changes nothing', !t2.game.combatState.attackers[0].blocked);
}
section('add that much mana');
{
  const t = base(); run(t, 'add that much {G}.', { eventAmount: 4 });
  check('four green', t.P(0).mana.floating.G === 4, JSON.stringify(t.P(0).mana.floating));
  const t2 = base(); run(t2, 'add that much {R}.', { eventAmount: 0 });
  check('zero damage: no mana', !t2.P(0).mana.floating?.R);
  for (const n of ['Sakiko, Mother of Summer', 'Raphael, Ninja Destroyer']) {
    const text = n.startsWith('S') ? 'Whenever a creature you control deals combat damage to a player, add that much {G}. Until end of turn, you don\'t lose this mana as steps and phases end.' : 'Whenever Raphael is dealt damage, add that much {R}. Until end of turn, you don\'t lose this mana as steps and phases end.';
    const d = scryfallToDefinition(SC(n, 'Legendary Creature — Test', text, { p: 2, t: 2 }));
    check(`${n}: whole card is automatic`, analyzeDefinitionSupport(d).supported !== false && !JSON.stringify(analyzeDefinitionSupport(d)).includes('unsupported":["'), JSON.stringify(analyzeDefinitionSupport(d)).slice(0, 200));
  }
}

done();
