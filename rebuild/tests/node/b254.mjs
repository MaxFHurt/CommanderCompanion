// Phase 15 batch 51 (agent A): "would die this turn, exile it instead" (global and fight), Seismic Wave, Rally the Righteous.   node tests/node/b254.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { stateBasedActions } from '../../src/game/sba.js';
import { graveyardDestination } from '../../src/engine/replacements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b254-def-${++uid}`;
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
const sba = t => stateBasedActions(t.game);
const where = (t, c) => { const h = locateCardInGame(t.game, c.instanceId); return h ? h.zone : 'gone'; };
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p: 2, t: 2, ...x }));

section('compile');
for (const [n, s] of [
  ['Malicious Malfunction', 'All creatures get -2/-2 until end of turn. If a creature would die this turn, exile it instead.'],
  ['Malicious Eclipse', 'All creatures get -2/-2 until end of turn. If a creature an opponent controls would die this turn, exile it instead.'],
  ['Unnatural Aggression', 'Target creature you control fights target creature an opponent controls. If the creature an opponent controls would die this turn, exile it instead.'],
  ['Seismic Wave', 'Seismic Wave deals 2 damage to any target and 1 damage to each nonartifact creature target opponent controls.'],
  ['Rally the Righteous', 'Radiance — Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn.'],
]) check(`supported: ${n}`, comp(s, n).supported, JSON.stringify(comp(s, n).unsupported));
for (const s of [
  'You may draw a card. If a creature would die this turn, exile it instead.',
  'If you control a Bear, all creatures get -2/-2 until end of turn. If a creature would die this turn, exile it instead.',
  'Target creature gets -2/-2 until end of turn. If a creature you control would die this turn, exile it instead.',
]) check(`stays by hand: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Malicious Malfunction: every creature that dies this turn is exiled');
{
  const t = base(), mine = bear(t, 0), theirs = bear(t, 1), big = bear(t, 1, 'Big', { p: 5, t: 5 });
  run(t, 'All creatures get -2/-2 until end of turn. If a creature would die this turn, exile it instead.');
  sba(t);
  check('my 2/2 is exiled', where(t, mine) === 'exile', where(t, mine));
  check('their 2/2 is exiled', where(t, theirs) === 'exile', where(t, theirs));
  check('the 5/5 survives', where(t, big) === 'battlefield');
  check('nothing reached a graveyard', t.P(0).deck.graveyard.every(c => c.instanceId !== mine.instanceId) && t.P(1).deck.graveyard.every(c => c.instanceId !== theirs.instanceId));
  // a later death the same turn is exiled too; a non-creature or the next turn is not
  const later = bear(t, 1, 'Later');
  check('flag live this turn: a later creature heads for exile', graveyardDestination(t.game, later) === 'exile');
  const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  check('a non-creature is not affected', graveyardDestination(t.game, art) === 'graveyard');
  t.game.turnNumber += 1;
  check('next turn: back to the graveyard', graveyardDestination(t.game, later) === 'graveyard');
}

section('Malicious Eclipse: only creatures an opponent controls');
{
  const t = base(), mine = bear(t, 0), theirs = bear(t, 1);
  run(t, 'All creatures get -2/-2 until end of turn. If a creature an opponent controls would die this turn, exile it instead.', {}, 'Malicious Eclipse');
  sba(t);
  check('their creature is exiled', where(t, theirs) === 'exile', where(t, theirs));
  check('my creature goes to the graveyard', where(t, mine) === 'graveyard', where(t, mine));
}

check('a leading Devoid line is skipped', comp('Devoid (This card has no color.)\nAll creatures get -2/-2 until end of turn. If a creature would die this turn, exile it instead.', 'Flaying Tendrils').supported);

section('Unnatural Aggression: only the opposing creature of the fight');
{
  const txt = 'Target creature you control fights target creature an opponent controls. If the creature an opponent controls would die this turn, exile it instead.';
  const t = base(), mine = bear(t, 0, 'Mine', { p: 3, t: 3 }), theirs = bear(t, 1), other = bear(t, 1, 'Other');
  const r = comp(txt, 'Unnatural Aggression');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: theirs.instanceId });
  check('their creature died to the fight: exiled', where(t, theirs) === 'exile', where(t, theirs));
  check('my creature survives', where(t, mine) === 'battlefield');
  check('an unrelated creature is not marked', graveyardDestination(t.game, other) === 'graveyard');
  const t2 = base(), weak = bear(t2, 0, 'Weak', { p: 1, t: 1 }), foe = bear(t2, 1, 'Foe', { p: 3, t: 3 });
  applyEffects(t2.game, t2.P(0).playerId, comp(txt, 'Unnatural Aggression').effects, { sourceId: null, target0: weak.instanceId, target1: foe.instanceId });
  check('my own creature dying goes to the graveyard', where(t2, weak) === 'graveyard', where(t2, weak));
  check('their survivor stays', where(t2, foe) === 'battlefield');
}

section('Seismic Wave: 2 to any target, 1 to each nonartifact creature of the chosen opponent');
{
  const txt = 'Seismic Wave deals 2 damage to any target and 1 damage to each nonartifact creature target opponent controls.';
  const t = base(), a = bear(t, 1, 'A'), b = bear(t, 1, 'B'), golem = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 })), mine = bear(t, 0, 'Mine');
  const r = comp(txt, 'Seismic Wave');
  check('two requirements: a target and an opponent', r.requirements.length === 2, JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: t.P(1).playerId });
  check('the target creature took 2 (3 with the sweep) and died', where(t, a) === 'graveyard', where(t, a));
  check('the other nonartifact creature took 1', Number(b.damageMarked || 0) === 1, String(b.damageMarked));
  check('the artifact creature took none', Number(golem.damageMarked || 0) === 0, String(golem.damageMarked));
  check('my creature took none', Number(mine.damageMarked || 0) === 0);
  const t2 = base(), c = bear(t2, 1, 'C');
  const r2 = comp(txt, 'Seismic Wave');
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: t2.P(1).playerId, [r2.requirements[1].bind]: t2.P(1).playerId });
  check('player target: 2 life lost', t2.P(1).life === 38, String(t2.P(1).life));
  check('and the creature took 1', Number(c.damageMarked || 0) === 1);
}

section('Rally the Righteous: untap by shared color');
{
  const txt = 'Radiance — Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn.';
  const t = base();
  const red1 = bear(t, 0, 'Red1', { colors: ['R'] }), red2 = bear(t, 1, 'Red2', { colors: ['R'] }), rg = bear(t, 1, 'RG', { colors: ['R', 'G'] }), blue = bear(t, 0, 'Blue', { colors: ['U'] }), none = bear(t, 0, 'Colorless');
  for (const c of [red1, red2, rg, blue, none]) c.tapped = true;
  run(t, txt, { target0: red1.instanceId }, 'Rally the Righteous');
  check('the target untaps', !red1.tapped);
  check('another red creature (an opponent\'s) untaps', !red2.tapped);
  check('a red-green creature untaps', !rg.tapped);
  check('a blue creature stays tapped', blue.tapped);
  check('a colorless creature stays tapped', none.tapped);
  run(t, txt, { target0: none.instanceId }, 'Rally the Righteous');
  const pw = c => (c.temporaryEffects || []).filter(e => e.kind === 'pt').reduce((a, e) => a + e.power, 0);
  check('+2/+0 on the first target and the sharing creatures only (the colorless one got it as the second cast\'s target)', pw(red1) === 2 && pw(red2) === 2 && pw(rg) === 2 && pw(blue) === 0 && pw(none) === 2 /* the colorless target of the second cast */, [red1, red2, rg, blue, none].map(pw).join());
  check('a colorless target untaps alone', !none.tapped && blue.tapped);
  check('and gets +2/+0 itself', pw(none) === 2);
}

done();
