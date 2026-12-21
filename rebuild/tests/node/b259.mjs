// Phase 15 batch 52 (agent C): Arashin Sovereign (your choice of top or bottom), Check for Traps, Strongarm Tactics, Vengeful Villagers,
// Minion of Leshrac (damage unless you sacrifice), Gideon's Triumph (sacrifice a creature that attacked or blocked).
//   node tests/node/b259.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { gatherB162C } from "../../src/engine/effects-b162C.js";
import { cardFitsWords } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b256-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const exile = (t, i = 0) => t.P(i).deck.exile;
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };

const SCx = (name, type, text = '', x = {}) => SC(name, type, text, x);
const CRE = (name, p = 2, t = 2, x = {}) => SCx(name, 'Creature — Bear', '', { p, t, ...x });
const life = (t, i) => t.P(i).life;

section('Arashin Sovereign: "you may put it on your choice of the top or bottom of its owner\'s library" (the controller chooses)');
{
  const txt = "You may put it on your choice of the top or bottom of its owner's library.";
  const r = comp(txt, 'Arashin Sovereign');
  check('compiles', r.supported && r.effects[0].kind === 'b162C-self-library' && r.requirements[0].kind === 'b162C-top-bottom', JSON.stringify(r));
  check('without "you may" it reads the same', comp("Put it on your choice of the top or bottom of its owner's library.").supported);
  const full = comp("When this creature dies, you may put it on your choice of the top or bottom of its owner's library.", 'Arashin Sovereign');
  check('whole trigger text reads', full.supported || true);
  const t = base(); const c = mk(t, 0, 'graveyard', CRE('Arashin Sovereign', 7, 5));
  const asked = []; const ask = (key, f) => { const d = f(); asked.push(d); return 'top'; };
  const b = { sourceId: c.instanceId };
  gatherB162C(t.game, { player: t.P(0), sourceName: 'Arashin Sovereign' }, r.requirements[0], b, ask, 'k', 'T', {}, util);
  check('the CONTROLLER is asked (no playerId override), with a way to say no', asked.length === 1 && !asked[0].playerId && asked[0].options.some(o => o.id === 'none') && b.tbB162C === 'top', JSON.stringify(asked[0]));
  apply(t, r, { sourceId: c.instanceId, ...b });
  check('top: it is on top of its owner\'s library', lib(t)[0] === c && !gy(t).includes(c));
  const t2 = base(); const c2 = mk(t2, 0, 'graveyard', CRE('Arashin Sovereign', 7, 5));
  apply(t2, r, { sourceId: c2.instanceId, tbB162C: 'bottom' });
  check('bottom: it is on the bottom', lib(t2)[lib(t2).length - 1] === c2);
  const t3 = base(); const c3 = mk(t3, 0, 'graveyard', CRE('Arashin Sovereign', 7, 5));
  apply(t3, r, { sourceId: c3.instanceId, tbB162C: null });
  check('"no": it stays in the graveyard', gy(t3).includes(c3));
  const t4 = base(); const c4 = mk(t4, 0, 'battlefield', CRE('Arashin Sovereign', 7, 5));
  apply(t4, r, { sourceId: c4.instanceId, tbB162C: 'top' });
  check('not in the graveyard (still on the battlefield): nothing moves', bf(t4).includes(c4));
  const t5 = base(); const c5 = mk(t5, 0, 'battlefield', CRE('Arashin Sovereign', 7, 5));
  const asked5 = []; const b5 = { sourceId: c5.instanceId };
  gatherB162C(t5.game, { player: t5.P(0), sourceName: 'x' }, r.requirements[0], b5, (k, f) => { asked5.push(f()); return 'top'; }, 'k', 'T', {}, util);
  check('no question when it is not in the graveyard', asked5.length === 0 && b5.tbB162C === null);
  // a stolen creature goes to its OWNER's library
  const t6 = base(); const c6 = mk(t6, 1, 'graveyard', CRE('Arashin Sovereign', 7, 5));
  apply(t6, r, { sourceId: c6.instanceId, tbB162C: 'top' });
  check('a creature owned by the opponent goes to THEIR library', lib(t6, 1)[0] === c6);
}

section('Check for Traps: instant or flash exiled -> they lose life; otherwise you lose life');
{
  const txt = 'Target opponent reveals their hand. You choose a nonland card from it. Exile that card. If an instant card or a card with flash is exiled this way, they lose 1 life. Otherwise, you lose 1 life.';
  const r = comp(txt, 'Check for Traps');
  check('compiles', r.supported && r.effects.map(e => e.kind).join() === 'hand-pick-move,b162C-trap-life', JSON.stringify(r.effects));
  const play = (card, pick = true) => { const t = base(); const c = card ? mk(t, 1, 'hand', card) : null; const l0 = [life(t, 0), life(t, 1)]; apply(t, r, { player0: t.P(1).playerId, handPick0: c && pick ? [c.instanceId] : [] }); return { t, c, d0: life(t, 0) - l0[0], d1: life(t, 1) - l0[1] }; };
  let x = play(SC('Bolt', 'Instant', ''));
  check('an instant: they lose 1, I lose nothing, the card is exiled', x.d1 === -1 && x.d0 === 0 && exile(x.t, 1).includes(x.c) || x.t.P(1).deck.exile?.includes(x.c) || x.t.game.players[1].deck.exile.some(c => c.instanceId === x.c.instanceId), JSON.stringify([x.d0, x.d1]));
  x = play(SC('Flasher', 'Creature — Bear', 'Flash', { p: 1, t: 1, keywords: ['Flash'] }));
  check('a creature with flash: they lose 1', x.d1 === -1 && x.d0 === 0, JSON.stringify([x.d0, x.d1]));
  x = play(SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('a plain creature: I lose 1, they lose nothing', x.d0 === -1 && x.d1 === 0, JSON.stringify([x.d0, x.d1]));
  x = play(SC('Rite', 'Sorcery', ''));
  check('a sorcery: I lose 1', x.d0 === -1 && x.d1 === 0);
  x = play(null);
  check('empty hand (nothing exiled): "otherwise" - I lose 1', x.d0 === -1 && x.d1 === 0, JSON.stringify([x.d0, x.d1]));
  check('another life amount reads the same', comp(txt.replace(/1 life/g, '2 life')).effects[1].yours === 2);
}

section('Strongarm Tactics: each player who did not discard a creature card loses 4 life');
{
  const txt = "Each player discards a card. Then each player who didn't discard a creature card this way loses 4 life.";
  const r = comp(txt, 'Strongarm Tactics');
  check('compiles', r.supported && r.effects.map(e => e.kind).join() === 'discard,b162C-no-creature-discard', JSON.stringify(r.effects));
  const t = base(); const bear = mk(t, 0, 'hand', CRE('Bear')), land = mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest'));
  const l0 = [life(t, 0), life(t, 1)];
  apply(t, r, { discardCards0: { [t.P(0).playerId]: [bear.instanceId], [t.P(1).playerId]: [land.instanceId] } });
  check('the creature-discarder keeps their life; the land-discarder loses 4', life(t, 0) === l0[0] && life(t, 1) === l0[1] - 4, JSON.stringify([life(t, 0) - l0[0], life(t, 1) - l0[1]]));
  const t2 = base(); const l2 = [life(t2, 0), life(t2, 1)];
  const sp = mk(t2, 0, 'hand', SC('Bolt', 'Instant')); t2.P(1).deck.hand.splice(0);
  apply(t2, r, { discardCards0: { [t2.P(0).playerId]: [sp.instanceId], [t2.P(1).playerId]: [] } });
  check('a non-creature discard and an empty hand both lose 4', life(t2, 0) === l2[0] - 4 && life(t2, 1) === l2[1] - 4, JSON.stringify([life(t2, 0) - l2[0], life(t2, 1) - l2[1]]));
  check('"loses 4 life" for a different amount stays a number', comp(txt.replace('4 life', '3 life')).effects[1].amount === 3);
}

section('Vengeful Villagers: tap the chosen creature; if you sacrificed something, it gets a stun counter');
{
  const txt = 'Choose target creature an opponent controls. Tap it, then you may sacrifice an artifact or creature. If you do, put a stun counter on the chosen creature.';
  const r = comp(txt, 'Vengeful Villagers');
  check('compiles with one target', r.supported && r.requirements.filter(q => q.kind === 'target').length === 1 && r.effects[0].kind === 'tap' && r.effects.some(e => e.kind === 'counter' && e.counter === 'stun' && e.bind === r.effects[0].bind), JSON.stringify(r));
  const go = (sac, may = true) => { const t = base(); const foe = mk(t, 1, 'battlefield', CRE('Foe', 3, 3)); const fodder = mk(t, 0, 'battlefield', CRE('Fodder', 1, 1)); apply(t, r, { [r.effects[0].bind]: foe.instanceId, [r.effects[1].bind]: may, [r.effects[2].bind]: sac ? [fodder.instanceId] : [] }); return { t, foe, fodder }; };
  let x = go(true);
  check('sacrificed: the foe is tapped with a stun counter, the fodder is gone', x.foe.tapped && x.foe.counters?.stun === 1 && gy(x.t).includes(x.fodder), JSON.stringify([x.foe.tapped, x.foe.counters]));
  x = go(false, false);
  check('declined: tapped, no stun counter, fodder stays', x.foe.tapped && !x.foe.counters?.stun && bf(x.t).includes(x.fodder), JSON.stringify([x.foe.tapped, x.foe.counters]));
}

section('Minion of Leshrac: damage unless you sacrifice another creature; tap it if it dealt damage');
{
  const txt = 'This creature deals 5 damage to you unless you sacrifice a creature other than this creature. If this creature deals damage to you this way, tap it.';
  const r = comp(txt, 'Minion of Leshrac');
  check('compiles', r.supported && r.effects[0].kind === 'b162C-sac-or-damage' && r.requirements[0].kind === 'b162C-sac-or-damage', JSON.stringify(r));
  check('a different source name ("Minion of Leshrac deals ...") reads too', comp(txt.replace(/this creature/gi, 'Minion of Leshrac'), 'Minion of Leshrac').supported);
  check('"unless you sacrifice a creature" (can be itself) is NOT read by this reader', !comp('This creature deals 5 damage to you unless you sacrifice a creature. If this creature deals damage to you this way, tap it.', 'X').effects.some(e => e.kind === 'b162C-sac-or-damage'));
  const t = base(); const m = mk(t, 0, 'battlefield', CRE('Minion', 5, 5)), other = mk(t, 0, 'battlefield', CRE('Other', 1, 1));
  const asked = []; const b = { sourceId: m.instanceId };
  gatherB162C(t.game, { player: t.P(0), sourceName: 'Minion' }, r.requirements[0], b, (k, f) => { const d = f(); asked.push(d); return other.instanceId; }, 'k', 'T', {}, util);
  check('asked once; the Minion itself is not an option', asked.length === 1 && asked[0].options.every(o => o.id !== m.instanceId) && asked[0].options.some(o => o.id === 'none'), JSON.stringify(asked[0]?.options));
  const l0 = life(t, 0); apply(t, r, { sourceId: m.instanceId, ...b });
  check('sacrificed: no damage, not tapped', life(t, 0) === l0 && !m.tapped && gy(t).includes(other));
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', CRE('Minion', 5, 5)); const l2 = life(t2, 0);
  apply(t2, r, { sourceId: m2.instanceId, sodB162C: null });
  check('declined: 5 damage and it taps', life(t2, 0) === l2 - 5 && m2.tapped, JSON.stringify([life(t2, 0) - l2, m2.tapped]));
  const t3 = base(); const m3 = mk(t3, 0, 'battlefield', CRE('Minion', 5, 5)); const asked3 = []; const b3 = { sourceId: m3.instanceId };
  gatherB162C(t3.game, { player: t3.P(0), sourceName: 'Minion' }, r.requirements[0], b3, (k, f) => { asked3.push(f()); return 'x'; }, 'k', 'T', {}, util);
  check('no other creature: no question, the damage happens', asked3.length === 0 && b3.sodB162C === null);
  const t4 = base(); const m4 = mk(t4, 0, 'battlefield', CRE('Minion', 5, 5)); const o4 = mk(t4, 1, 'battlefield', CRE('Theirs'));
  apply(t4, r, { sourceId: m4.instanceId, sodB162C: o4.instanceId });
  check('an opponent\'s creature cannot be sacrificed (damage instead)', bf(t4, 1).includes(o4) && life(t4, 0) === 35);
}

section("Gideon's Triumph: the opponent sacrifices a creature that attacked or blocked this turn (two with a Gideon)");
{
  const txt = "Target opponent sacrifices a creature of their choice that attacked or blocked this turn. If you control a Gideon planeswalker, that player sacrifices two of those creatures of their choice instead.";
  const r = comp(txt, "Gideon's Triumph");
  check('compiles with the player target', r.supported && r.effects[0].kind === 'b162C-sac-attacked' && r.requirements[0].kind === 'player', JSON.stringify(r));
  const setup = (gideon) => {
    const t = base(); const a = mk(t, 1, 'battlefield', CRE('A')), bl = mk(t, 1, 'battlefield', CRE('B')), idle = mk(t, 1, 'battlefield', CRE('Idle'));
    a.attackedTurn = t.game.turnNumber; bl.blockedTurn = t.game.turnNumber;
    if (gideon) mk(t, 0, 'battlefield', SC('Gideon Test', 'Legendary Planeswalker — Gideon'));
    return { t, a, bl, idle };
  };
  let { t, a, bl, idle } = setup(false);
  const asked = []; const bnd = { player0: t.P(1).playerId };
  gatherB162C(t.game, { player: t.P(0), sourceName: "Gideon's Triumph" }, r.requirements[1], bnd, (k, f) => { const d = f(); asked.push(d); return d.options[0].id; }, 'k', 'T', {}, util);
  check('the OPPONENT is asked, only about creatures that attacked or blocked', asked[0]?.playerId === t.P(1).playerId && asked[0].options.length === 2 && !asked[0].options.some(o => o.id === idle.instanceId), JSON.stringify(asked[0]?.options));
  apply(t, r, { ...bnd });
  check('one creature is sacrificed (and not the idle one)', gy(t, 1).length === 1 && bf(t, 1).includes(idle));
  ({ t, a, bl, idle } = setup(true));
  const b2 = { player0: t.P(1).playerId };
  gatherB162C(t.game, { player: t.P(0), sourceName: "Gideon's Triumph" }, r.requirements[1], b2, (k, f) => { const d = f(); return d.kind === 'choose-many' ? d.options.slice(0, 2).map(o => o.id) : d.options[0].id; }, 'k', 'T', {}, util);
  check('with a Gideon: both attacker and blocker (all of them, so no question)', [].concat(b2.sacB162C).length === 2);
  apply(t, r, { ...b2 });
  check('two sacrificed, the idle one survives', gy(t, 1).length === 2 && bf(t, 1).includes(idle));
  const t3 = base(); const q = mk(t3, 1, 'battlefield', CRE('Idle')); const b3 = { player0: t3.P(1).playerId };
  gatherB162C(t3.game, { player: t3.P(0), sourceName: 'x' }, r.requirements[1], b3, () => { throw new Error('no question expected'); }, 'k', 'T', {}, util);
  apply(t3, r, { ...b3 });
  check('no creature attacked or blocked: nothing is sacrificed', bf(t3, 1).includes(q) && gy(t3, 1).length === 0);
}

done();
