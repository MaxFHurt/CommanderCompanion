// Phase 15 batch 49 (agent B): Othelm, Outpace Oblivion, Brood of Cockroaches, Ruhan of the Fomori / Raving Dead, Skyship Plunderer,
// Smoldering Stagecoach, Võx, U.S.S. Defiant, Arni Brokenbrow, Dimir Strandcatcher (effects-b159B.js).   node tests/node/b249.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(249);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, exiledWith } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { specialRows } from '../../src/game/legal.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateRequiredAttackers } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b249-def-${++uid}`;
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
const G = t => t.game;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ev = t => e => queueTriggers(G(t), e);
const run = (t, text, bindings = {}, name = 'Test Card', who = 0) => { const r = comp(text, name); applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings }); return r; };
const pend = t => (G(t).pendingTriggers || []).filter(x => x.compiled?.effects?.length);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const inZone = (t, i, zone, c) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);
const drain = t => { const rows = G(t).pendingTriggers.splice(0); for (const row of rows) resolveTrigger(G(t), row, triggerBindings(G(t), row)); return rows; };
const PID = (t, i) => t.P(i).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;

section('Othelm: a creature card put into your graveyard from the battlefield this turn returns tapped');
{
  const TXT = 'Choose target creature card in your graveyard that was put there from the battlefield this turn. Return it to the battlefield tapped.';
  const r = comp(TXT, 'Othelm, Sigardian Outcast');
  check('compiles with a required graveyard pick', r.supported && r.requirements.length === 1 && r.requirements[0].required === true && r.requirements[0].types === 'creature' && r.requirements[0].fromBfTurn, JSON.stringify(r));
  const t = base();
  const fresh = mk(t, 0, 'battlefield', SC('Fresh Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const old = mk(t, 0, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(G(t), fresh.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
  const arrived = G(t).b114Tally?.toGraveyard || [];
  check('only the card that died this turn arrived from the battlefield', arrived.some(x => x.id === fresh.instanceId && x.from === 'battlefield') && !arrived.some(x => x.id === old.instanceId));
  run(t, TXT, { b159Bgy: [fresh.instanceId] }, 'Othelm, Sigardian Outcast');
  const back = bf(t, 0).find(c => c.instanceId === fresh.instanceId);
  check('it is back on the battlefield, tapped', !!back && back.tapped === true, JSON.stringify(back && { tapped: back.tapped }));
  check('the old card stays in the graveyard', inZone(t, 0, 'graveyard', old));
  // the card left the graveyard before resolution: nothing happens
  const t2 = base(); const f2 = mk(t2, 0, 'battlefield', SC('Fresh Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(G(t2), f2.instanceId, 'graveyard', { onEvent: ev(t2), moveReason: 'destroy' });
  moveCard(G(t2), f2.instanceId, 'exile', { onEvent: ev(t2) });
  run(t2, TXT, { b159Bgy: [f2.instanceId] }, 'Othelm, Sigardian Outcast');
  check('a card that left the graveyard is not returned', !bf(t2, 0).some(c => c.instanceId === f2.instanceId));
}

section('Outpace Oblivion: 2 damage to each player who does not have max speed');
{
  const TXT = "It deals 2 damage to each player who doesn't have max speed.";
  const r = comp(TXT, 'Outpace Oblivion');
  check('supported', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b159B-damage-no-max-speed' && r.effects[0].amount === 2, JSON.stringify(r.effects));
  const t = base(); t.P(0).speed = 4; t.P(1).speed = 3; const l0 = t.P(0).life, l1 = t.P(1).life;
  const src = mk(t, 0, 'battlefield', SC('Outpace Oblivion', 'Enchantment'));
  run(t, TXT, { sourceId: src.instanceId }, 'Outpace Oblivion');
  check('the player at max speed (4) takes nothing', t.P(0).life === l0, `${l0} -> ${t.P(0).life}`);
  check('the player at speed 3 takes 2', t.P(1).life === l1 - 2, `${l1} -> ${t.P(1).life}`);
  const t2 = base(); const a = t2.P(0).life, b = t2.P(1).life;
  run(t2, TXT, { sourceId: null }, 'Outpace Oblivion');
  check('players with no speed at all take 2 each (you too)', t2.P(0).life === a - 2 && t2.P(1).life === b - 2, `${a} ${b} -> ${t2.P(0).life} ${t2.P(1).life}`);
}

section('Brood of Cockroaches: at the next end step, lose 1 life and return it from the graveyard');
{
  const ORACLE = 'When this creature is put into your graveyard from the battlefield, at the beginning of the next end step, you lose 1 life and return this card to your hand.';
  const r = comp('You lose 1 life and return this card to your hand.', 'Brood of Cockroaches');
  check('the inner clause compiles', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b159B-return-self-from-graveyard', JSON.stringify(r.effects));
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC('Brood of Cockroaches', 'Creature — Insect', ORACLE, { p: 1, t: 1 })));
  check('the whole card is automatic', !(rep.unsupported || []).length && (rep.triggers || []).every(x => compileEffectText(x.effect, { sourceName: 'Brood of Cockroaches' }).supported), JSON.stringify(rep.unsupported));
  const play = (stay) => {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Brood of Cockroaches', 'Creature — Insect', ORACLE, { p: 1, t: 1 }));
    const life0 = t.P(0).life, h0 = hand(t);
    moveCard(G(t), c.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
    const rows = pend(t);
    check(`dies: the trigger is queued (${stay ? 'stays' : 'leaves'})`, rows.length === 1, String(rows.length));
    drain(t);
    check('nothing happens until the end step', hand(t) === h0 && t.P(0).life === life0);
    if (!stay) moveCard(G(t), c.instanceId, 'exile', { onEvent: ev(t) });
    queueTriggers(G(t), { type: 'end-step', playerId: PID(t, 0) });
    drain(t);
    return { t, c, life0, h0 };
  };
  const a = play(true);
  check('end step: you lose 1 life', a.t.P(0).life === a.life0 - 1, `${a.life0} -> ${a.t.P(0).life}`);
  check('and the card is back in your hand', inZone(a.t, 0, 'hand', a.c) && !inZone(a.t, 0, 'graveyard', a.c));
  const b = play(false);
  check('exiled meanwhile: you still lose 1 life', b.t.P(0).life === b.life0 - 1);
  check('but it does not come back', !inZone(b.t, 0, 'hand', b.c));
}

section('Ruhan of the Fomori / Raving Dead: a random opponent must be attacked this combat');
{
  const TXT = 'Choose an opponent at random. Ruhan of the Fomori attacks that player this combat if able.';
  const r = comp(TXT, 'Ruhan of the Fomori');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b159B-attack-random-opponent', JSON.stringify(r));
  check('"This creature attacks that player" (Raving Dead) compiles too', comp('Choose an opponent at random. This creature attacks that player this combat if able.', 'Raving Dead').supported);
  check('another creature\'s name does not', !comp('Choose an opponent at random. Grizzly Bears attacks that player this combat if able.', 'Ruhan of the Fomori').supported);
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const ru = mk(t, 0, 'battlefield', SC('Ruhan of the Fomori', 'Legendary Creature — Giant Warrior', '', { p: 7, t: 7 }));
  applyEffects(G(t), PID(t, 0), r.effects, { sourceId: ru.instanceId, onEvent: ev(t) });
  const must = (ru.temporaryEffects || []).find(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack');
  check('one of the two opponents is chosen', !!must && [PID(t, 1), PID(t, 2)].includes(must.playerId), JSON.stringify(ru.temporaryEffects));
  const other = must.playerId === PID(t, 1) ? PID(t, 2) : PID(t, 1);
  const bad = validateRequiredAttackers({ game: G(t), player: t.P(0), draft: [{ instanceId: ru.instanceId, defenderId: other }] });
  check('attacking the other opponent is refused', !bad.legal, JSON.stringify(bad));
  const good = validateRequiredAttackers({ game: { ...G(t), phase: 'declare-attackers' }, player: t.P(0), draft: [{ instanceId: ru.instanceId, defenderId: must.playerId }] });
  check('attacking the chosen one is allowed', good.legal, JSON.stringify(good));
  const none = validateRequiredAttackers({ game: G(t), player: t.P(0), draft: [] });
  check('not attacking at all is refused (if able)', !none.legal);
  // every opponent can be picked over many tries
  const seen = new Set();
  for (let i = 0; i < 40; i++) { const t3 = newGame(['simic', 'simic', 'simic']); t3.keepAll(); const x = mk(t3, 0, 'battlefield', SC('Ruhan of the Fomori', 'Creature — Giant', '', { p: 7, t: 7 })); applyEffects(G(t3), PID(t3, 0), r.effects, { sourceId: x.instanceId }); seen.add([PID(t3, 1), PID(t3, 2)].indexOf((x.temporaryEffects || []).find(e => e.restriction === 'must-attack')?.playerId)); }
  check('both opponents come up (random)', seen.has(0) && seen.has(1) && seen.size === 2, [...seen].join());
  const rd = comp('That player loses half their life, rounded down.', 'Raving Dead');
  void rd;
}

section('Skyship Plunderer: another counter of each kind on target permanent or player');
{
  const TXT = 'For each kind of counter on target permanent or player, give that permanent or player another counter of that kind.';
  const r = comp(TXT, 'Skyship Plunderer');
  check('compiles with one permanent-or-player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'target' && /permanent or player/.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Counter Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  c.counters = { '+1/+1': 2, flying: 1, stun: 0 };
  run(t, TXT, { target0: c.instanceId, sourceId: null }, 'Skyship Plunderer');
  check('+1/+1 2 -> 3 and flying 1 -> 2; a kind with none stays at none', c.counters['+1/+1'] === 3 && c.counters.flying === 2 && !c.counters.stun, JSON.stringify(c.counters));
  const t2 = base(); t2.P(1).poison = 2; t2.P(1).counters = { energy: 3 };
  run(t2, TXT, { target0: PID(t2, 1), sourceId: null }, 'Skyship Plunderer');
  check('a player: poison 2 -> 3, energy 3 -> 4', t2.P(1).poison === 3 && t2.P(1).counters.energy === 4, JSON.stringify([t2.P(1).poison, t2.P(1).counters]));
  const t3 = base(); const e = mk(t3, 1, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t3, TXT, { target0: e.instanceId, sourceId: null }, 'Skyship Plunderer');
  check('no counters: nothing is given', !Object.values(e.counters || {}).some(n => n > 0));
  const t4 = base(); const before = JSON.stringify(t4.P(0).counters); run(t4, TXT, { target0: PID(t4, 0), sourceId: null }, 'Skyship Plunderer');
  check('a player with no counters gets none (turn bookkeeping is not a counter)', !t4.P(0).poison && JSON.stringify(t4.P(0).counters) === before, JSON.stringify(t4.P(0).counters));
}
done();
