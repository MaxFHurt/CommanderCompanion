// Phase 14 batch 61 (agent A): Cresting Mosasaurus, Aid from the Cowl, Starseer Mentor, Legate Lanius.   node tests/node/b284.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, interveningIfFails } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b284-def-${++uid}`;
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
const apply = (t, who, r, bindings = {}) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i) => t.P(i).deck.battlefield, hd = (t, i) => t.P(i).deck.hand, gy = (t, i) => t.P(i).deck.graveyard;
const has = (zone, c) => zone.some(x => x.instanceId === c.instanceId);
function gather(t, who, r, bindings, answers, name = 'Test Card') {
  const asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, f) => { const q = f(); asked.push(q); return answers(q); });
  return asked;
}
const cr = (t, i, name, type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, '', { p: 2, t: 2 }));

// ---------------- Cresting Mosasaurus ----------------
section('Cresting Mosasaurus: if you cast it, bounce each non-Dinosaur creature');
{
  const txt = "If you cast it, return each non-Dinosaur creature to its owner's hand.";
  const r = comp(txt, 'Cresting Mosasaurus');
  check('compiles', r.supported && r.effects[0].test === 'source-cast', JSON.stringify(r));
  for (const cast of [true, false]) {
    const t = base();
    const src = mk(t, 0, 'battlefield', SC('Cresting Mosasaurus', 'Creature — Dinosaur', '', { p: 6, t: 6 }));
    if (cast) src.wasCast = true;
    const bear = cr(t, 0, 'Bear'), rex = cr(t, 0, 'Rex', 'Creature — Dinosaur'), foe = cr(t, 1, 'Wolf', 'Creature — Wolf'), land = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
    const ling = cr(t, 1, 'Mimic', 'Creature — Shapeshifter'); ling.definitionId && (t.game.cardDefinitions[ling.definitionId].oracleText = 'Changeling');
    apply(t, 0, r, { sourceId: src.instanceId });
    if (cast) check('cast: non-Dinosaurs of both players go to hand; Dinosaurs, the Mosasaurus and lands stay', has(hd(t, 0), bear) && has(hd(t, 1), foe) && has(bf(t, 0), rex) && has(bf(t, 0), src) && has(bf(t, 1), land));
    else check('not cast: nothing moves', has(bf(t, 0), bear) && has(bf(t, 1), foe) && has(bf(t, 0), rex));
  }
}

// ---------------- Aid from the Cowl ----------------
section('Aid from the Cowl: if a permanent left the battlefield under your control this turn, reveal the top card');
{
  const AID = "At the beginning of your end step, if a permanent left the battlefield under your control this turn, reveal the top card of your library. If it's a permanent card, you may put it onto the battlefield. Otherwise, you may put it on the bottom of your library.";
  const txt = "If a permanent left the battlefield under your control this turn, reveal the top card of your library. If it's a permanent card, you may put it onto the battlefield. Otherwise, you may put it on the bottom of your library.";
  const r = comp(txt, 'Aid from the Cowl');
  check('compiles: condition first, then one dig', r.supported && r.effects[0].kind === 'condition' && r.effects[0].iv && r.effects[0].skip === 1 && r.effects[1].kind === 'dig' && r.requirements.length === 1, JSON.stringify(r));
  const a = analyzeDefinitionSupport({ ...scryfallToDefinition(SC('Aid from the Cowl', 'Enchantment', AID)), definitionId: `an-${++uid}` });
  check('the whole card is automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
  { // condition false: the trigger is dropped before it asks anything
    const t = base();
    check('no permanent left: intervening if fails (dropped)', interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: null }) === true);
  }
  { // condition true: a permanent left under my control this turn
    const t = base();
    const c = mk(t, 0, 'battlefield', SC('Doomed', 'Creature — Bear', '', { p: 1, t: 1 }));
    const top = mk(t, 0, 'library', SC('Topdeck', 'Creature — Bear', '', { p: 3, t: 3 }));
    const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(top), 1); lib.unshift(top);
    const { moveCard } = await import('../../src/engine/effects.js');
    moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    check('a permanent left: the condition holds', interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: null }) === false);
    const b = { sourceId: null };
    gather(t, 0, r, b, q => (q.kind === 'choose-one' ? q.options.map(o => o.id).slice(0, 1) : [top.instanceId]));
    const h = bf(t, 0).length; apply(t, 0, r, b);
    check('a permanent card is put onto the battlefield when I choose it', has(bf(t, 0), top) || bf(t, 0).length > h, JSON.stringify(b));
  }
  { // an opponent's permanent leaving does not count
    const t = base();
    const { moveCard } = await import('../../src/engine/effects.js');
    const f = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 1, t: 1 }));
    moveCard(t.game, f.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    check("an opponent's permanent leaving: still dropped", interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: null }) === true);
  }
  check('near miss: a non-permanent reveal wording stays by hand', !comp("If a permanent left the battlefield under your control this turn, reveal the top card of your library. If it's a land card, you may put it onto the battlefield.").supported);
}

// ---------------- Starseer Mentor ----------------
section('Starseer Mentor: target opponent loses 3 life unless they sacrifice a nonland permanent or discard a card');
{
  const txt = 'If you gained or lost life this turn, target opponent loses 3 life unless they sacrifice a nonland permanent of their choice or discard a card.';
  const r = comp(txt, 'Starseer Mentor');
  check('compiles with a player target and the opponent choice', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent' && r.requirements[1].kind === 'b171A-unless-choice', JSON.stringify(r));
  check('condition is first (intervening if)', r.effects[0].kind === 'condition' && r.effects[0].iv && r.effects[0].skip === 1, JSON.stringify(r.effects[0]));
  for (const mode of ['life', 'sacrifice', 'discard']) {
    const t = base(); const foe = t.P(1);
    const perm = cr(t, 1, 'Wall'), land = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), card = mk(t, 1, 'hand', SC('Spare', 'Sorcery'));
    const l0 = foe.life, me0 = t.P(0).life, b = { sourceId: null };
    t.P(0).lifeChangedTurn = t.game.turnNumber; t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 1 } };
    const asked = gather(t, 0, r, b, q => {
      if (q.options.some(o => o.id === foe.playerId)) return foe.playerId;
      if (q.options.some(o => o.id === 'life')) return mode;
      return q.options.some(o => o.id === perm.instanceId) ? perm.instanceId : card.instanceId;
    });
    const pq = asked.find(q => q.playerId === foe.playerId && q.options?.some(o => o.id === 'life'));
    check(`${mode}: the TARGET opponent is the one asked`, !!pq, JSON.stringify(asked.map(q => q.playerId)));
    if (mode === 'sacrifice') check('only nonland permanents are offered to sacrifice', asked.some(q => q.options?.some(o => o.id === perm.instanceId)) && !asked.some(q => q.options?.some(o => o.id === land.instanceId)));
    apply(t, 0, r, b);
    if (mode === 'life') check('life: loses 3, keeps everything', foe.life === l0 - 3 && has(bf(t, 1), perm) && has(hd(t, 1), card), `${l0}->${foe.life}`);
    if (mode === 'sacrifice') check('sacrifice: the permanent goes, no life lost, land and card stay', has(gy(t, 1), perm) && foe.life === l0 && has(bf(t, 1), land) && has(hd(t, 1), card));
    if (mode === 'discard') check('discard: the card goes, no life lost, permanent stays', has(gy(t, 1), card) && foe.life === l0 && has(bf(t, 1), perm));
    check(`${mode}: my life is untouched`, t.P(0).life === me0);
  }
  { // nothing to sacrifice or discard: not asked, loses the life
    const t = base(); const foe = t.P(1); foe.deck.hand.splice(0); t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 1 } };
    const l0 = foe.life, b = { sourceId: null };
    const asked = gather(t, 0, r, b, q => (q.options.some(o => o.id === foe.playerId) ? foe.playerId : q.options[0].id));
    apply(t, 0, r, b);
    check('only lands and no hand: not asked, loses 3', foe.life === l0 - 3 && !asked.some(q => q.options?.some(o => o.id === 'life')), `${l0}->${foe.life}`);
  }
  { // condition false -> dropped
    const t = base();
    check('no life change this turn: the trigger is dropped', interveningIfFails(t.game, t.P(0).playerId, r.effects, { sourceId: null }) === true);
  }
}

// ---------------- Legate Lanius ----------------
section('Legate Lanius: each opponent sacrifices a tenth of their creatures, rounded up');
{
  const txt = 'Each opponent sacrifices a tenth of the creatures they control of their choice, rounded up.';
  const r = comp(txt, "Legate Lanius, Caesar's Ace");
  check('compiles', r.supported && r.effects[0].kind === 'b171A-sac-fraction', JSON.stringify(r));
  for (const [n, want] of [[1, 1], [5, 1], [10, 1], [11, 2], [20, 2], [21, 3]]) {
    const t = base(); const mine = cr(t, 0, 'Mine'); const theirs = Array.from({ length: n }, (_, i) => cr(t, 1, `T${i}`));
    const b = { sourceId: null }; let asks = 0;
    gather(t, 0, r, b, q => { asks++; assertEq(q.playerId, t.P(1).playerId); return q.options[0].id; });
    apply(t, 0, r, b);
    const lost = theirs.filter(c => has(gy(t, 1), c)).length;
    check(`${n} creatures: sacrifices ${want}`, lost === want && has(bf(t, 0), mine), `lost ${lost}`);
    if (n === 1) check('one creature: no question needed', asks === 0);
  }
  { // their choice
    const t = base(); const a = cr(t, 1, 'A'), b2 = cr(t, 1, 'B'), c3 = cr(t, 1, 'C'); mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
    const b = { sourceId: null };
    const asked = gather(t, 0, r, b, q => b2.instanceId);
    apply(t, 0, r, b);
    check('3 creatures + a land: asked once, only creatures offered, their pick goes', asked.length === 1 && asked[0].options.length === 3 && has(gy(t, 1), b2) && has(bf(t, 1), a) && has(bf(t, 1), c3));
  }
  { // two opponents each pick for themselves
    const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
    const o1 = [1, 2].map(i => Array.from({ length: 11 }, (_, k) => cr(t, i, `P${i}_${k}`)));
    const b = { sourceId: null };
    const who = [];
    gather(t, 0, r, b, q => { who.push(q.playerId); return q.options[0].id; });
    apply(t, 0, r, b);
    check('each opponent sacrifices 2 of 11', o1.every(list => list.filter(c => !bf(t, list === o1[0] ? 1 : 2).some(x => x.instanceId === c.instanceId)).length === 2) && who.filter(x => x === t.P(1).playerId).length === 2 && who.filter(x => x === t.P(2).playerId).length === 2);
  }
  check('rounded down is a different reading and also compiles', comp('Each opponent sacrifices half of the creatures they control of their choice, rounded down.').supported);
  check('near miss: "nonland permanents" stays by hand', !comp('Each opponent sacrifices a tenth of the nonland permanents they control of their choice, rounded up.').supported);
}
function assertEq(a, b) { if (a !== b) throw new Error(`expected ${b}, got ${a}`); }
done();
