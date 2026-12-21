// Phase 15 batch 49 (agent B): Othelm, Outpace Oblivion, Brood of Cockroaches, Ruhan of the Fomori / Raving Dead, Skyship Plunderer,
// Smoldering Stagecoach, Võx, U.S.S. Defiant, Arni Brokenbrow, Dimir Strandcatcher, Tempt with Glory, Rakdos the Defiler, Weird Harvest,
// Mentor's Guidance (effects-b159B.js).   node tests/node/b249.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(249);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, exiledWith, resolveAmount } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { settle } from '../../src/game/flow.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { specialRows } from '../../src/game/legal.js';
import { castModes, costChanges } from '../../src/game/casting.js';
import { stripGraveyardTriggerB116A } from '../../src/engine/effects-b116A.js';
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

section('Smoldering Stagecoach: the next instant and the next sorcery you cast each have cascade');
{
  const TXT = 'The next instant spell and the next sorcery spell you cast this turn each have cascade.';
  const r = comp(TXT, 'Smoldering Stagecoach');
  check('compiles to two typed grants', r.supported && r.effects.length === 2 && r.effects.every(e => e.kind === 'b159B-next-spell-grant' && e.keyword === 'cascade'), JSON.stringify(r.effects));
  const ORACLE = "Smoldering Stagecoach's power is equal to the number of instant and sorcery cards in your graveyard.\nWhenever this Vehicle attacks, the next instant spell and the next sorcery spell you cast this turn each have cascade.\nCrew 2";
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC('Smoldering Stagecoach', 'Artifact — Vehicle', ORACLE, { p: 0, t: 3 })));
  check('the whole card reads (trigger supported)', (rep.triggers || []).length === 1 && rep.triggers[0].supported, JSON.stringify(rep.unsupported));
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = () => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error + ' @ ' + d.title + ' ' + d.kind); } };
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  const bear = mk(t, 0, 'hand', SC('Grizzly Bears', 'Creature — Bear', '', { p: 2, t: 2, mc: '{1}{G}' }));
  const spell = (nm, ty) => { const c = mk(t, 0, 'hand', SC(nm, ty, 'Draw a card.', { mc: '{G}' })); Object.assign(t.game.cardDefinitions[c.definitionId], { manaValue: 2, cmc: 2 }); return c; };   // MV 2: cascade finds the MV 0 bears
  const inst = spell('Cantrip', 'Instant'), sorc = spell('Sorcery Cantrip', 'Sorcery'), inst2 = spell('Cantrip Two', 'Instant');
  { const lib = t.P(0).deck.remainingLibrary; for (let i = 0; i < 8; i++) { const c = mk(t, 0, 'library', SC('Cascade Bear ' + i, 'Creature — Bear', '', { p: 1, t: 1 })); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } }   // plain cheap creatures on top: each cascade hits one
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const casc = () => t.game.stack.filter(x => x.special === 'cascade').length;
  const play = c => { const n0 = (t.game.log || []).filter(e => /cascades into/.test(e.text)).length; t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); const q = casc(); settle(); return { q, n: (t.game.log || []).filter(e => /cascades into/.test(e.text)).length - n0 }; };
  let x = play(bear);
  check('a creature spell cast first has no cascade and keeps both grants', x.q === 0 && (t.P(0).temporaryPermissions || []).length === 2, JSON.stringify(t.P(0).temporaryPermissions));
  x = play(inst);
  check('the instant cascades once', x.q === 1 && x.n === 1, JSON.stringify(x));
  check('only the instant grant is used up', (t.P(0).temporaryPermissions || []).length === 1 && t.P(0).temporaryPermissions[0].types === 'Sorcery');
  x = play(inst2);
  check('a second instant has no cascade', x.q === 0 && x.n === 0, JSON.stringify(x));
  x = play(sorc);
  check('the sorcery cascades', x.q === 1 && x.n === 1, JSON.stringify(x));
  check('both grants are used up', !(t.P(0).temporaryPermissions || []).some(p => p.keyword === 'cascade'));
}

section('Võx: the next artifact creature spell and the next Spacecraft spell have undaunted');
{
  const TXT = 'The next artifact creature spell and the next Spacecraft spell you cast this turn have undaunted.';
  const r = comp(TXT, 'Võx, Child of the Collective');
  check('compiles to two grants', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const mkDef = (nm, ty) => mk(t, 0, 'hand', SC(nm, ty, '', { mc: '{4}', p: ty.includes('Creature') ? 2 : null, t: ty.includes('Creature') ? 2 : null }));
  const golem = mkDef('Test Golem', 'Artifact Creature — Golem'), craft = mkDef('Test Ship', 'Artifact — Spacecraft'), bear = mkDef('Test Bear', 'Creature — Bear'), relic = mkDef('Test Relic', 'Artifact');
  const delta = c => costChanges(t.game, t.P(0), t.game.cardDefinitions[c.definitionId], c).delta;
  check('before the grant: no change', delta(golem) === 0 && delta(craft) === 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('artifact creature spell: {1} less for each of two opponents', delta(golem) === -2, String(delta(golem)));
  check('Spacecraft spell: {2} less', delta(craft) === -2, String(delta(craft)));
  check('a plain creature is not helped', delta(bear) === 0);
  check('a plain artifact (not a creature) is not helped', delta(relic) === 0);
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0));
  check('casting a plain creature leaves both grants', (t.P(0).temporaryPermissions || []).filter(p => p.keyword === 'undaunted').length === 2);
  t.ctl.dispatch({ type: 'play', instanceId: golem.instanceId }, t.as(0));
  const left = (t.P(0).temporaryPermissions || []).filter(p => p.keyword === 'undaunted');
  check('casting the artifact creature uses up only its grant', left.length === 1 && left[0].types === 'Spacecraft', JSON.stringify(left));
  const ORACLE = 'When Võx enters and at the beginning of your first main phase, the next artifact creature spell and the next Spacecraft spell you cast this turn have undaunted.';
  const vox = mk(t, 0, 'battlefield', SC('Võx, Child of the Collective', 'Legendary Artifact Creature — Borg', ORACLE, { p: 4, t: 4 }));
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC('Võx, Child of the Collective', 'Legendary Artifact Creature — Borg', ORACLE, { p: 4, t: 4 })));
  check('the whole card reads', !(rep.unsupported || []).length, JSON.stringify(rep.unsupported));
  const enter = collectTriggers(G(t), { type: 'enters-battlefield', sourceId: vox.instanceId, controllerId: PID(t, 0) });
  check('entering fires it', enter.length === 1, String(enter.length));
  const main = collectTriggers(G(t), { type: 'precombat-main-start', playerId: PID(t, 0) });
  check('the first main phase fires it', main.length === 1, String(main.length));
  const main2 = collectTriggers(G(t), { type: 'precombat-main-start', playerId: PID(t, 1) });
  check("an opponent's main phase does not", main2.length === 0, String(main2.length));
}

section('U.S.S. Defiant: it and up to one target creature you control phase out');
{
  const TXT = 'It and up to one target creature you control phase out.';
  const r = comp(TXT, 'U.S.S. Defiant, Mirror Migrant');
  check('compiles: itself plus an optional target', r.supported && r.effects.length === 2 && r.effects[0].single === 'sourceId' && r.requirements.length === 1 && r.requirements[0].optional === true, JSON.stringify(r));
  const t = base(); const ship = mk(t, 0, 'battlefield', SC('U.S.S. Defiant', 'Legendary Artifact — Spacecraft'));
  const b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 0, 'battlefield', SC('Cat', 'Creature — Cat', '', { p: 1, t: 1 }));
  run(t, TXT, { sourceId: ship.instanceId, target0: b.instanceId }, 'U.S.S. Defiant, Mirror Migrant');
  const phased = x => !!x.phasedOut || !bf(t, 0).some(y => y.instanceId === x.instanceId);
  check('the Defiant and the chosen creature phase out', phased(ship) && phased(b), JSON.stringify([ship.phasedOut, b.phasedOut]));
  check('the other creature stays', !phased(c));
  const t2 = base(); const ship2 = mk(t2, 0, 'battlefield', SC('U.S.S. Defiant', 'Legendary Artifact — Spacecraft')); const b2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t2, TXT, { sourceId: ship2.instanceId }, 'U.S.S. Defiant, Mirror Migrant');
  check('no target chosen: only the Defiant phases out', (!!ship2.phasedOut || !bf(t2, 0).some(y => y.instanceId === ship2.instanceId)) && bf(t2, 0).some(y => y.instanceId === b2.instanceId) && !b2.phasedOut);
}

section('Arni Brokenbrow: base power becomes 1 plus the greatest power among other creatures you control');
{
  const TXT = "You may have Arni Brokenbrow's base power become 1 plus the greatest power among other creatures you control until end of turn.";
  const r = comp(TXT, 'Arni Brokenbrow');
  check('compiles with a yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no' && r.effects[0].kind === 'condition', JSON.stringify(r));
  const pw = (t, c) => effectivePower(c, withOverlay(c, G(t).cardDefinitions[c.definitionId]), G(t));
  const tt = (t, c) => effectiveToughness(c, withOverlay(c, G(t).cardDefinitions[c.definitionId]), G(t));
  const setup = () => { const t = base(); const a = mk(t, 0, 'battlefield', SC('Arni Brokenbrow', 'Legendary Creature — Human Berserker', '', { p: 3, t: 3 })); mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 5, t: 5 })); mk(t, 0, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Their Giant', 'Creature — Giant', '', { p: 9, t: 9 })); return { t, a }; };
  { const { t, a } = setup(); run(t, TXT, { sourceId: a.instanceId, mayDo0: true }, 'Arni Brokenbrow');
    check('chosen: power 3 -> 6 (1 + the 5 of Big; their 9 does not count)', pw(t, a) === 6, String(pw(t, a)));
    check('toughness is unchanged', tt(t, a) === 3, String(tt(t, a))); }
  { const { t, a } = setup(); run(t, TXT, { sourceId: a.instanceId, mayDo0: false }, 'Arni Brokenbrow');
    check('declined: power stays 3', pw(t, a) === 3, String(pw(t, a))); }
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Arni Brokenbrow', 'Legendary Creature — Human Berserker', '', { p: 3, t: 3 })); a.counters = { '+1/+1': 1 };
    run(t, TXT, { sourceId: a.instanceId, mayDo0: true }, 'Arni Brokenbrow');
    check('alone: base power becomes 1; a +1/+1 counter still adds (2)', pw(t, a) === 2, String(pw(t, a))); }
}

section('Dimir Strandcatcher: surveil for each opponent attacked');
{
  const S1 = 'Surveil X, where X is the number of opponents being attacked.';
  const r = comp(S1, 'Dimir Strandcatcher');
  check('surveil compiles with the attack count as X', r.supported && r.requirements[0].xExpr?.kind === 'b159B-opponents-attacked', JSON.stringify(r));
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const att = list => ({ eventAttacksB149C: list.map(d => ({ id: 'a', defenderId: d })) });
  check('two attackers at the same opponent: 1', resolveAmount(G(t), PID(t, 0), { kind: 'b159B-opponents-attacked' }, att([PID(t, 1), PID(t, 1)])) === 1);
  check('one each at two opponents: 2', resolveAmount(G(t), PID(t, 0), { kind: 'b159B-opponents-attacked' }, att([PID(t, 1), PID(t, 2)])) === 2);
  check('no attackers: 0', resolveAmount(G(t), PID(t, 0), { kind: 'b159B-opponents-attacked' }, att([])) === 0);
  const ORACLE = 'Flying\nWhenever you attack, surveil X, where X is the number of opponents being attacked.\nAt the beginning of each end step, if three or more cards were put into your graveyard from anywhere other than the battlefield this turn, draw a card.';
  const sc = mk(t, 0, 'battlefield', SC('Dimir Strandcatcher', 'Creature — Faerie Rogue', ORACLE, { p: 2, t: 2 }));
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC('Dimir Strandcatcher', 'Creature — Faerie Rogue', ORACLE, { p: 2, t: 2 })));
  check('the whole card reads', !(rep.unsupported || []).length && (rep.triggers || []).length === 2 && rep.triggers.every(x => x.supported), JSON.stringify(rep.unsupported));
  const evn = { type: 'attackers-declared', controllerId: PID(t, 0), attackers: [sc.instanceId], defenders: [PID(t, 1), PID(t, 2)], attacks: [{ id: sc.instanceId, defenderId: PID(t, 1), targetId: PID(t, 1) }, { id: 'zz', defenderId: PID(t, 2), targetId: PID(t, 2) }] };
  queueTriggers(G(t), evn);
  const row = G(t).pendingTriggers.find(x => /surveil/i.test(JSON.stringify(x.ability || x)));
  check('the attack trigger is queued', !!row, JSON.stringify((G(t).pendingTriggers || []).map(x => x.ability?.effect)));
  const b = triggerBindings(G(t), row);
  check('its bindings carry the attacks, so X = 2', resolveAmount(G(t), PID(t, 0), { kind: 'b159B-opponents-attacked' }, b) === 2, JSON.stringify(b.eventAttacksB149C));
}

section('Dimir Strandcatcher (end step): three or more cards put into your graveyard from anywhere but the battlefield');
{
  const D = 'If three or more cards were put into your graveyard from anywhere other than the battlefield this turn, draw a card.';
  const r = comp(D, 'Dimir Strandcatcher');
  check('compiles as an intervening if', r.supported && r.effects[0].iv === true && r.effects[0].n === 3, JSON.stringify(r.effects));
  const t = base(); const h0 = hand(t);
  const a = mk(t, 0, 'hand', SC('A', 'Instant')), b = mk(t, 0, 'hand', SC('B', 'Instant')), c = mk(t, 0, 'library', SC('C', 'Instant')), d = mk(t, 0, 'battlefield', SC('D', 'Creature — Bear', '', { p: 1, t: 1 }));
  moveCard(G(t), d.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
  moveCard(G(t), a.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'discard' });
  moveCard(G(t), b.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'discard' });
  run(t, D, { sourceId: null }, 'Dimir Strandcatcher');
  check('two from elsewhere and one from the battlefield: no draw', hand(t) === h0, `${h0} -> ${hand(t)}`);
  moveCard(G(t), c.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'mill' });
  const h1 = hand(t); run(t, D, { sourceId: null }, 'Dimir Strandcatcher');
  check('a third (milled) card: draws', hand(t) === h1 + 1, `${h1} -> ${hand(t)}`);
  const t2 = base(); const h2 = hand(t2);
  for (let i = 0; i < 3; i++) { const x = mk(t2, 1, 'hand', SC('Opp' + i, 'Instant')); moveCard(G(t2), x.instanceId, 'graveyard', { onEvent: ev(t2), moveReason: 'discard' }); }
  run(t2, D, { sourceId: null }, 'Dimir Strandcatcher');
  check("the opponent's graveyard does not count", hand(t2) === h2, `${h2} -> ${hand(t2)}`);
}


section('Tempt with Glory: opponents may match; each opponent who does gives you another round');
{
  const TXT = 'Tempting offer — Put a +1/+1 counter on each creature you control. Each opponent may put a +1/+1 counter on each creature they control. For each opponent who does, put a +1/+1 counter on each creature you control.';
  const r = comp(TXT, 'Tempt with Glory');
  check('compiles with one yes/no question per opponent', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'b156C-each-opponent-yes-no', JSON.stringify(r));
  const setup = () => { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t, 0, 'battlefield', SC('Mine Too', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 2, 'battlefield', SC('Theirs Too', 'Creature — Bear', '', { p: 2, t: 2 })); return { t, a, a2, b, c }; };
  const n = c => Number(c.counters?.['+1/+1'] || 0);
  { const { t, a, a2, b, c } = setup(); run(t, TXT, { temptB159B: { [PID(t, 1)]: 'yes', [PID(t, 2)]: 'no' }, sourceId: null }, 'Tempt with Glory');
    check('one opponent accepts: they get 1 each, you get 1 + 1 = 2 each, the other opponent none', n(a) === 2 && n(a2) === 2 && n(b) === 1 && n(c) === 0, JSON.stringify([n(a), n(a2), n(b), n(c)])); }
  { const { t, a, b, c } = setup(); run(t, TXT, { temptB159B: { [PID(t, 1)]: 'yes', [PID(t, 2)]: 'yes' }, sourceId: null }, 'Tempt with Glory');
    check('both accept: you get 3 each', n(a) === 3 && n(b) === 1 && n(c) === 1, JSON.stringify([n(a), n(b), n(c)])); }
  { const { t, a, b, c } = setup(); run(t, TXT, { temptB159B: { [PID(t, 1)]: 'no', [PID(t, 2)]: 'no' }, sourceId: null }, 'Tempt with Glory');
    check('nobody accepts: you get just the one', n(a) === 1 && n(b) === 0 && n(c) === 0, JSON.stringify([n(a), n(b), n(c)])); }
}

section('Rakdos the Defiler: half the non-Demon permanents, rounded up, chosen by the player who sacrifices');
{
  const ORACLE = 'Flying, trample\nWhenever Rakdos attacks, sacrifice half the non-Demon permanents you control, rounded up.\nWhenever Rakdos deals combat damage to a player, that player sacrifices half the non-Demon permanents they control of their choice, rounded up.';
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC('Rakdos the Defiler', 'Legendary Creature — Demon', ORACLE, { p: 7, t: 7 })));
  check('the whole card reads', !(rep.unsupported || []).length && (rep.triggers || []).length === 2 && rep.triggers.every(x => x.supported), JSON.stringify(rep.unsupported));
  check('an unknown type word stays by hand', !comp('Sacrifice half the non-Foo permanents you control, rounded up.').supported);
  const answer = (t, pick) => { const d = t.decision(); const ids = d.options.map(o => o.id); const v = pick(ids); const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); return { d, ids, v }; };
  // attack trigger: Rakdos (a Demon, not counted) + 5 other permanents -> 3 are sacrificed, the ones chosen
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const rk = mk(t, 0, 'battlefield', SC('Rakdos the Defiler', 'Legendary Creature — Demon', ORACLE, { p: 7, t: 7 }));
  const imp = mk(t, 0, 'battlefield', SC('Little Demon', 'Creature — Demon', '', { p: 1, t: 1 }));
  const others = [1, 2, 3, 4, 5].map(i => mk(t, 0, 'battlefield', SC('Thing ' + i, 'Creature — Bear', '', { p: 1, t: 1 })));
  queueTriggers(G(t), { type: 'attacks', sourceId: rk.instanceId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  settle(G(t));
  const got = answer(t, ids => ids.slice(0, 3));
  check('the question lists only the non-Demon permanents (5), and asks for 3', got.ids.length === 5 && !got.ids.includes(rk.instanceId) && !got.ids.includes(imp.instanceId) && got.d.max === 3 && got.d.min === 3, JSON.stringify({ n: got.ids.length, min: got.d.min, max: got.d.max }));
  settle(G(t));
  const left = bf(t, 0).map(c => c.instanceId);
  check('the 3 chosen are sacrificed; Rakdos, the other Demon and 2 others stay', left.length === 4 && left.includes(rk.instanceId) && left.includes(imp.instanceId) && others.slice(3).every(c => left.includes(c.instanceId)) && others.slice(0, 3).every(c => !left.includes(c.instanceId)), JSON.stringify(left.length));
  // combat damage trigger: the damaged player chooses, 3 non-Demon permanents -> 2 sacrificed
  const t2 = newGame(['simic', 'simic']); t2.keepAll(); t2.autoPass = false;
  const rk2 = mk(t2, 0, 'battlefield', SC('Rakdos the Defiler', 'Legendary Creature — Demon', ORACLE, { p: 7, t: 7 }));
  const vic = [1, 2, 3].map(i => mk(t2, 1, 'battlefield', SC('Victim ' + i, 'Creature — Bear', '', { p: 1, t: 1 })));
  const dem = mk(t2, 1, 'battlefield', SC('Their Demon', 'Creature — Demon', '', { p: 1, t: 1 }));
  queueTriggers(G(t2), { type: 'combat-damage-player', sourceId: rk2.instanceId, controllerId: PID(t2, 0), playerId: PID(t2, 1), amount: 7 });
  settle(G(t2));
  const d2 = t2.decision();
  check('the damaged player (not Rakdos\'s controller) is asked', d2 && d2.playerId === PID(t2, 1), JSON.stringify(d2 && d2.playerId));
  const got2 = answer(t2, ids => ids.slice(1, 3));
  check('they pick 2 of their 3 non-Demon permanents', got2.ids.length === 3 && !got2.ids.includes(dem.instanceId) && got2.d.max === 2, JSON.stringify({ n: got2.ids.length, max: got2.d.max }));
  settle(G(t2));
  const left2 = bf(t2, 1).map(c => c.instanceId);
  check('their chosen 2 are sacrificed; the Demon and the unchosen one stay', left2.length === 2 && left2.includes(dem.instanceId) && left2.includes(got2.ids[0]) , JSON.stringify(left2.length));
  check("your own permanents are untouched by the second trigger", bf(t2, 0).length === 1);
}


section('Weird Harvest: each player may search for up to X creature cards (each on their own turn of asking)');
{
  const TXT = 'Each player may search their library for up to X creature cards, reveal those cards, put them into their hand, then shuffle.';
  const r = comp(TXT, 'Weird Harvest');
  check('compiles (one X question, one each-player search)', r.supported && r.requirements.some(q => q.kind === 'b159B-each-search') && r.effects[0].kind === 'b159B-each-search', JSON.stringify(r.effects));
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const WH = mk(t, 0, 'hand', SC('Weird Harvest', 'Sorcery', TXT, { mc: '{X}{G}{G}' }));
  Object.assign(t.game.cardDefinitions[WH.definitionId], { manaCost: '{X}{G}{G}' });
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  const lib = i => t.P(i).deck.remainingLibrary;
  const add = (i, nm, ty) => mk(t, i, 'library', SC(nm, ty, '', ty.includes('Creature') ? { p: 1, t: 1 } : {}));
  const mine = [add(0, 'My Bear A', 'Creature — Bear'), add(0, 'My Bear B', 'Creature — Bear'), add(0, 'My Bear C', 'Creature — Bear'), add(0, 'My Rock', 'Artifact')];
  const p1 = [add(1, 'Opp1 Cat', 'Creature — Cat'), add(1, 'Opp1 Rock', 'Artifact')];
  const p2 = [add(2, 'Opp2 Dog', 'Creature — Dog')];
  for (const [i, keep] of [[0, mine], [1, p1], [2, p2]]) { const ids = new Set(keep.map(c => c.instanceId)); t.P(i).deck.remainingLibrary = t.P(i).deck.remainingLibrary.filter(c => ids.has(c.instanceId)); }   // only the cards above stay in the libraries
  const h = [0, 1, 2].map(i => t.P(i).deck.hand.length);
  const shuffled = [0, 1, 2].map(() => 0);
  const asked = [];
  t.ctl.dispatch({ type: 'play', instanceId: WH.instanceId, x: 2 }, t.as(0));
  for (let g = 0; g < 40; g++) {
    const d = t.decision(); if (!d) break;
    const who = t.game.players.findIndex(p => p.playerId === d.playerId);
    asked.push(`${who}:${d.kind}`);
    let v;
    if (d.kind === 'number') v = 2;
    else if (d.kind === 'confirm') v = who !== 2;   // the third player declines
    else if (d.kind === 'choose-many') { const ids = d.options.map(o => o.id); v = ids.slice(0, d.max); if (who === 0) check('the caster is offered only creatures, at most X = 2', ids.length === 3 && d.max === 2 && !ids.includes(mine[3].instanceId), JSON.stringify({ n: ids.length, max: d.max })); }
    else v = d.options?.[0]?.id;
    const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error + ' @ ' + d.title + ' ' + d.kind);
  }
  void shuffled;
  const inHand = (i, c) => t.P(i).deck.hand.some(x => x.instanceId === c.instanceId);
  check('the caster found two creatures', inHand(0, mine[0]) && inHand(0, mine[1]) && !inHand(0, mine[2]) && !inHand(0, mine[3]), JSON.stringify(asked));
  check('the first opponent found their creature (not the artifact)', inHand(1, p1[0]) && !inHand(1, p1[1]));
  check('the opponent who declined found nothing', !inHand(2, p2[0]) && lib(2).some(c => c.instanceId === p2[0].instanceId));
  asked.shift();   // the first question is the X of the cast
  check('questions: you first, then each opponent in turn order', asked[0] === '0:confirm' && asked.indexOf('1:confirm') > asked.indexOf('0:choose-many') && asked.indexOf('2:confirm') > asked.indexOf('1:choose-many'), asked.join(' '));
  void h;
}


section("Mentor's Guidance: copy it if you control a planeswalker, Cleric, Druid, Shaman, Warlock or Wizard");
{
  const ORACLE = "When you cast this spell, copy it if you control a planeswalker, Cleric, Druid, Shaman, Warlock, or Wizard.\nScry 1, then draw a card.";
  check('the cast-trigger line is taken off the spell text', stripGraveyardTriggerB116A(ORACLE) === 'Scry 1, then draw a card.', JSON.stringify(stripGraveyardTriggerB116A(ORACLE)));
  const play = (bfCards, theirs = []) => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
    for (const [nm, ty] of bfCards) mk(t, 0, 'battlefield', SC(nm, ty, '', ty.includes('Creature') ? { p: 1, t: 1 } : {}));
    for (const [nm, ty] of theirs) mk(t, 1, 'battlefield', SC(nm, ty, '', { p: 1, t: 1 }));
    const mg = mk(t, 0, 'hand', SC("Mentor's Guidance", 'Sorcery', ORACLE, { mc: '{2}{U}' }));
    Object.assign(t.game.cardDefinitions[mg.definitionId], { manaCost: '{G}', manaValue: 1, cmc: 1 });
    const h0 = t.P(0).deck.hand.length;
    t.ctl.dispatch({ type: 'play', instanceId: mg.instanceId }, t.as(0));
    for (let g = 0; g < 40; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'confirm' ? true : d.kind === 'arrange' ? undefined : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'arrange' ? { top: (d.cards || d.options || []).map(c => c.id || c.instanceId), bottom: [] } : v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error + ' @ ' + d.title + ' ' + d.kind); }
    return t.P(0).deck.hand.length - (h0 - 1);   // cards drawn (the spell itself left the hand)
  };
  check('no planeswalker or matching creature: one draw', play([['Plain Bear', 'Creature — Bear']]) === 1);
  check('a Wizard: copied, two draws', play([['A Wizard', 'Creature — Human Wizard']]) === 2);
  check('a planeswalker: copied, two draws', play([['A Walker', 'Legendary Planeswalker — Jace']]) === 2);
  check('a Cleric: copied, two draws', play([['A Cleric', 'Creature — Human Cleric']]) === 2);
  check("a Wizard only the opponent controls does not count", play([], [['Their Wizard', 'Creature — Human Wizard']]) === 1);
}

done();
