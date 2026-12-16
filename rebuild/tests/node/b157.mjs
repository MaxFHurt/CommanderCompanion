// Phase 14 batch 18 (agent C): "When that creature dies this turn, …" delayed watchers (effects-b128C.js).   node tests/node/b157.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(57);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { stateBasedActions } from '../../src/game/sba.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b157-def-${++uid}`;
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
const bear = (t, i, p = 2, tt = 2) => mk(t, i, 'battlefield', SC('Bear', 'Creature — Bear', '', { p, t: tt }));

const effectivePowerOf = (t, c) => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
const G = t => t.game;
const ev = t => e => queueTriggers(G(t), e);
const cast = (t, text, bindings = {}, name = 'Test Card', who = 0) => { const r = comp(text, name); applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: bindings.sourceId ?? null, onEvent: ev(t), ...bindings }); return r; };
const kill = (t, c) => moveCard(G(t), c.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
const pend = t => (G(t).pendingTriggers || []).filter(x => x.compiled?.effects?.length);
const resolveAll = t => { const rows = G(t).pendingTriggers.splice(0); for (const row of rows) resolveTrigger(G(t), row, triggerBindings(G(t), row)); return rows.length; };
const names = (t, i) => t.P(i).deck.battlefield.map(c => t.game.cardDefinitions[c.definitionId]?.name);
const spell = (t, name = 'Test Spell') => mk(t, 0, 'hand', SC(name, 'Instant', ''));

section('compile: the wordings read, the near-misses stay by hand');
for (const s of [
  'Target creature gets +1/+0 until end of turn. When that creature dies this turn, create a 3/2 red and white Spirit creature token.',
  'Test Card deals 2 damage to target creature. When that creature dies this turn, Test Card deals 3 damage to the creature\'s controller.',
  'Put a -1/-1 counter on target creature. When that creature dies this turn, its controller gets a poison counter.',
  'When target creature dies this turn, return that card to the battlefield under its owner\'s control.',
  'Test Card deals 1 damage to target creature you don\'t control. When that creature dies this turn, you get an experience counter.',
  'All creatures get -2/-2 until end of turn. Whenever a creature dies this turn, you gain 1 life.',
  'Creatures you control get +2/+0 until end of turn. Whenever a nontoken creature you control dies this turn, create a 1/1 black Rat creature token.',
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'When that creature dies this turn, you gain 3 life.',   // nothing was targeted: "that creature" names nothing
  'Target creature you control gets +1/+1 until end of turn. Target creature an opponent controls gets -1/-1 until end of turn. When that creature dies this turn, you gain 3 life.',   // two targets: which one?
  'Test Card deals 6 damage to target creature. When that creature dies this turn, exile its controller\'s graveyard.',
  'Test Card deals 2 damage to target creature. When that creature dies this turn, you may draw a card.',
  'Test Card deals 2 damage to target creature. When that creature dies this turn, if you control your commander, you become the monarch.',
  'Choose target creature. When that creature dies this turn, return a creature card from its owner\'s graveyard to the battlefield under the control of that creature\'s owner.',
  'Test Card deals 2 damage to target creature or planeswalker. When that creature dies this turn, you gain 3 life.',
]) check(`by hand: ${s.slice(0, 70)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Make Your Mark: a token only when the targeted creature dies this turn');
{
  const t = base(); const b = bear(t, 0), other = bear(t, 1);
  cast(t, 'Target creature gets +1/+0 until end of turn. When that creature dies this turn, create a 3/2 red and white Spirit creature token.', { target0: b.instanceId });
  check('nothing yet', G(t).pendingTriggers.length === 0 && G(t).delayedTriggers.length === 1);
  kill(t, other);
  check('another creature dying: no trigger', pend(t).length === 0);
  kill(t, b);
  check('the targeted creature dies: one trigger', pend(t).length === 1, JSON.stringify(G(t).pendingTriggers.map(x => x.abilityText)));
  check('the watcher is used up', G(t).delayedTriggers.length === 0);
  const before = names(t, 0).length; resolveAll(t);
  check('Spirit token for its controller', names(t, 0).length === before + 1 && names(t, 0).includes('Spirit'), names(t, 0).join(','));
}
{ // not this turn: the watcher lapses
  const t = base(); const b = bear(t, 0);
  cast(t, 'Target creature gets +1/+0 until end of turn. When that creature dies this turn, create a 3/2 red and white Spirit creature token.', { target0: b.instanceId });
  G(t).turnNumber += 1;
  kill(t, b);
  check('next turn: no trigger, watcher gone', pend(t).length === 0 && G(t).delayedTriggers.length === 0);
}
{ // no target chosen / target already gone: nothing is watched
  const t = base();
  const r = cast(t, 'Target creature gets +1/+0 until end of turn. When that creature dies this turn, you draw a card.', {});
  check('no target: no watcher', (G(t).delayedTriggers || []).length === 0);
}

section('Searing Blood / Virulent Wound: "its controller" is the player who controlled it as it died');
{
  const t = base(); const b = bear(t, 1, 2, 2); const life = t.P(1).life;
  cast(t, 'Test Card deals 2 damage to target creature. When that creature dies this turn, Test Card deals 3 damage to the creature\'s controller.', { target0: b.instanceId });
  check('it died as the damage was dealt: the watcher still sees it', pend(t).length === 1, String(pend(t).length));
  resolveAll(t);
  check('3 damage to its controller (player 2), none to the caster', t.P(1).life === life - 3 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
}
{
  const t = base(); const b = bear(t, 1, 2, 2); const life = t.P(1).life;
  cast(t, 'Test Card deals 1 damage to target creature. When that creature dies this turn, Test Card deals 3 damage to the creature\'s controller.', { target0: b.instanceId });
  check('survives: no trigger yet', pend(t).length === 0);
  b.controllerId = t.P(0).playerId; t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(b), 1); t.P(0).deck.battlefield.push(b);   // gets stolen
  kill(t, b);
  check('dies later: one trigger', pend(t).length === 1);
  resolveAll(t);
  check('damage goes to the controller at death (player 1), not the owner', t.P(0).life === 37 && t.P(1).life === life, `${t.P(0).life} ${t.P(1).life}`);
}
{
  const t = base(); const b = bear(t, 1, 1, 1);
  cast(t, 'Put a -1/-1 counter on target creature. When that creature dies this turn, its controller gets a poison counter.', { target0: b.instanceId });
  resolveAll(t);
  check('poison counter for the dead creature\'s controller', Number(t.P(1).poison || t.P(1).counters?.poison || 0) === 1 && !Number(t.P(0).poison || t.P(0).counters?.poison || 0), JSON.stringify([t.P(0).poison, t.P(1).poison, t.P(1).counters]));
}

section('Graceful Reprieve / Adarkar Valkyrie');
{
  const t = base(); const b = bear(t, 1); const stealer = t.P(0).playerId;
  b.controllerId = stealer; t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(b), 1); t.P(0).deck.battlefield.push(b);   // P1's creature under P0's control
  cast(t, 'When target creature dies this turn, return that card to the battlefield under its owner\'s control.', { target0: b.instanceId });
  kill(t, b);
  check('one trigger', pend(t).length === 1);
  resolveAll(t);
  check('back on the battlefield under its OWNER (player 2)', t.P(1).deck.battlefield.some(c => c.instanceId === b.instanceId) && !t.P(0).deck.battlefield.some(c => c.instanceId === b.instanceId));
}
{
  const t = base(); const b = bear(t, 1);
  cast(t, 'When target creature other than this creature dies this turn, return that card to the battlefield under your control.', { target0: b.instanceId });
  check('Valkyrie: the target may not be the Valkyrie itself (notSource)', comp('When target creature other than this creature dies this turn, return that card to the battlefield under your control.').requirements[0]?.notSource === true);
  kill(t, b); resolveAll(t);
  check('Valkyrie: under the ability\'s controller (player 1)', t.P(0).deck.battlefield.some(c => c.instanceId === b.instanceId) && !t.P(1).deck.battlefield.some(c => c.instanceId === b.instanceId));
}
{ // exiled, not dead
  const t = base(); const b = bear(t, 0);
  cast(t, 'When target creature dies this turn, return that card to the battlefield under its owner\'s control.', { target0: b.instanceId });
  moveCard(G(t), b.instanceId, 'exile', { onEvent: ev(t) });
  check('exiled: no trigger', pend(t).length === 0);
}

section('Cryptek / Together Forever / Sandals of Abdallah / Kelsien');
{
  const t = base(); const b = bear(t, 0); const src = mk(t, 0, 'battlefield', SC('Cryptek', 'Artifact Creature — Necron', '', { p: 2, t: 2 }));
  cast(t, 'Choose another target artifact creature you control. When that creature dies this turn, return it to the battlefield tapped under your control.', { target0: b.instanceId, sourceId: src.instanceId });
  kill(t, b); resolveAll(t);
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === b.instanceId);
  check('Cryptek: returns tapped', !!back && !!back.tapped, JSON.stringify(!!back));
}
{
  const t = base(); const b = bear(t, 0);
  cast(t, 'Choose target creature with a counter on it. When that creature dies this turn, return that card to its owner\'s hand.', { target0: b.instanceId });
  const h0 = t.P(0).deck.hand.length; kill(t, b); resolveAll(t);
  check('Together Forever: back to its owner\'s hand', t.P(0).deck.hand.some(c => c.instanceId === b.instanceId) && t.P(0).deck.hand.length === h0 + 1, `${t.P(0).deck.hand.length}`);
}
{
  const t = base(); const b = bear(t, 1); const art = mk(t, 0, 'battlefield', SC('Sandals', 'Artifact'));
  cast(t, 'Target creature gains islandwalk until end of turn. When that creature dies this turn, destroy this artifact.', { target0: b.instanceId, sourceId: art.instanceId });
  kill(t, b); resolveAll(t);
  check('Sandals: the artifact is destroyed', !t.P(0).deck.battlefield.some(c => c.instanceId === art.instanceId));
}
{
  const t = base(); const b = bear(t, 1, 1, 1); const src = mk(t, 0, 'battlefield', SC('Kelsien', 'Creature — Human', '', { p: 1, t: 1 }));
  cast(t, 'Test Card deals 1 damage to target creature you don\'t control. When that creature dies this turn, you get an experience counter.', { target0: b.instanceId, sourceId: src.instanceId });
  resolveAll(t);
  check('Kelsien: an experience counter for its controller', Number(t.P(0).counters?.experience || t.P(0).experience || 0) === 1 && !Number(t.P(1).counters?.experience || t.P(1).experience || 0), JSON.stringify(t.P(0).counters));
}

section('Death Frenzy / Gnawing Crescendo / Massacre Girl: "Whenever a creature dies this turn" repeats');
{
  const t = base(); const a = bear(t, 0, 2, 2), b = bear(t, 1, 2, 2), c = bear(t, 1, 3, 3);
  cast(t, 'All creatures get -2/-2 until end of turn. Whenever a creature dies this turn, you gain 1 life.', {});
  stateBasedActions(G(t));
  const n = G(t).pendingTriggers.length;
  check('two 2/2s die: two triggers (the 3/3 lives)', n === 2, String(n));
  resolveAll(t);
  check('you gain 2 life', t.P(0).life === 42, String(t.P(0).life));
  kill(t, c);
  check('a later death this turn still triggers', pend(t).length === 1);
  resolveAll(t);
  check('and again gains 1', t.P(0).life === 43);
  G(t).turnNumber += 1; const d = bear(t, 0); kill(t, d);
  check('next turn: nothing', pend(t).length === 0);
}
{
  const t = base(); const mine = bear(t, 0, 2, 2), theirs = bear(t, 1, 2, 2), tok = bear(t, 0, 1, 1); tok.token = true;
  cast(t, 'Creatures you control get +2/+0 until end of turn. Whenever a nontoken creature you control dies this turn, create a 1/1 black Rat creature token.', {});
  kill(t, theirs); kill(t, tok);
  check('an opponent\'s creature and a token of mine: no trigger', pend(t).length === 0);
  kill(t, mine);
  check('my nontoken creature: one trigger', pend(t).length === 1);
  resolveAll(t);
  check('Rat created', names(t, 0).includes('Rat'));
}
{
  const t = base(); const mg = mk(t, 0, 'battlefield', SC('Massacre Girl', 'Creature — Human Assassin', 'When Massacre Girl enters, each other creature gets -1/-1 until end of turn. Whenever a creature dies this turn, each creature other than Massacre Girl gets -1/-1 until end of turn.', { p: 4, t: 4 }));
  const x = bear(t, 1, 1, 1), y = bear(t, 1, 2, 2), z = bear(t, 0, 3, 3);
  const r = comp('Each other creature gets -1/-1 until end of turn. Whenever a creature dies this turn, each creature other than Massacre Girl gets -1/-1 until end of turn.', 'Massacre Girl');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: mg.instanceId, onEvent: ev(t) });
  stateBasedActions(G(t));
  const w0 = effectivePowerOf(t, mg);
  check('Massacre Girl herself is not shrunk by the first -1/-1', w0 === 4, String(w0));
}
section('through the real game: cast Searing Blood and Make Your Mark');
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settleAll(t) {
  for (let g = 0; g < 60; g++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision(); if (!d) break;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function live() { const t = base(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield'); return t; }
{
  const t = live(); const victim = bear(t, 1, 2, 2); const life = t.P(1).life;
  const sb = mk(t, 0, 'hand', { ...SC('Searing Blood', 'Instant', 'Searing Blood deals 2 damage to target creature. When that creature dies this turn, Searing Blood deals 3 damage to the creature\'s controller.'), mana_cost: '{G}' });
  const r = t.ctl.dispatch({ type: 'play', instanceId: sb.instanceId }, t.as(0)); check('cast accepted', r.ok, r.error);
  settleAll(t);
  check('the creature died', t.P(1).deck.graveyard.some(c => c.instanceId === victim.instanceId));
  check('its controller took 3 (no pending trigger left over)', t.P(1).life === life - 3 && !(t.game.pendingTriggers || []).length, `${t.P(1).life} pending=${(t.game.pendingTriggers || []).length} stack=${(t.game.stack || []).length}`);
}
{
  const t = live(); const mine = bear(t, 0, 2, 2);
  const mm = mk(t, 0, 'hand', { ...SC('Make Your Mark', 'Instant', 'Target creature gets +1/+0 until end of turn. When that creature dies this turn, create a 3/2 red and white Spirit creature token.'), mana_cost: '{G}' });
  const r = t.ctl.dispatch({ type: 'play', instanceId: mm.instanceId }, t.as(0)); check('cast accepted', r.ok, r.error);
  settleAll(t);
  check('the watcher waits, no token yet', !names(t, 0).includes('Spirit') && (t.game.delayedTriggers || []).length === 1);
  kill(t, mine); settleAll(t);
  check('creature dies later: the Spirit token arrives after the trigger is put on the stack and resolved', names(t, 0).includes('Spirit'), `${names(t, 0)} pending=${(t.game.pendingTriggers || []).length} stack=${(t.game.stack || []).length}`);
}

section('this-turn watchers: attacks / blocks / casts / enters / life / graveyard (events as the engine sends them)');
for (const s of [
  'Whenever a creature attacks this turn, it gains lifelink until end of turn.',
  'Destroy target creature or planeswalker. Whenever a creature blocks this turn, its controller loses 1 life.',
  'Creatures you control get +2/+2 until end of turn. Whenever a creature blocks this turn, its controller gets a poison counter.',
  'Whenever you cast a creature spell this turn, draw a card.',
  'Whenever a creature or enchantment you control enters this turn, draw a card.',
  'Whenever you gain life this turn, each opponent loses that much life.',
  'Whenever a card is put into an opponent\'s graveyard from anywhere this turn, that player loses 1 life.',
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Mill four cards. Whenever a creature attacks this turn, it gets +1/+0 until end of turn for each creature card put into your graveyard this way.',   // the count is the spell's, not the watcher's
  'Whenever a creature attacks this turn, you may draw a card.',
  'Whenever you cast a spell this turn, draw a card.',
  'Whenever a creature an opponent controls enters this turn, draw a card.',
]) check(`by hand: ${s.slice(0, 70)}`, !comp(s).supported, JSON.stringify(comp(s).effects));
{
  const t = base(); const a = bear(t, 0), b = bear(t, 1), c = bear(t, 1);
  cast(t, 'Whenever a creature attacks this turn, put a +1/+1 counter on it.', {});
  queueTriggers(G(t), { type: 'attacks', sourceId: a.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, alone: true });
  queueTriggers(G(t), { type: 'attacks', sourceId: b.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId, alone: true });
  check('two attackers (either player\'s): two triggers, the watcher stays', pend(t).length === 2 && G(t).delayedTriggers.length === 1);
  resolveAll(t);
  check('each attacker got its own counter', Number(a.counters?.['+1/+1'] || 0) === 1 && Number(b.counters?.['+1/+1'] || 0) === 1 && !Number(c.counters?.['+1/+1'] || 0), JSON.stringify([a.counters, b.counters, c.counters]));
}
{
  const t = base(); const a = bear(t, 0), w = bear(t, 1); const life = t.P(1).life;
  cast(t, 'Whenever a creature blocks this turn, its controller loses 1 life.', {});
  const e = { type: 'blocks', blockerId: w.instanceId, attackerId: a.instanceId, sourceId: w.instanceId, controllerId: t.P(1).playerId };
  queueTriggers(G(t), e);
  const row = G(t).pendingTriggers[0];
  check('"its controller" is the blocker\'s controller (player 2), not the attacker\'s', triggerBindings(G(t), row).eventPlayer === t.P(1).playerId);
  resolveAll(t);
  check('the blocker\'s controller loses 1', t.P(1).life === life - 1 && t.P(0).life === 40);
}
{
  const t = base(); const a = bear(t, 0), w = bear(t, 1);
  cast(t, 'Whenever a creature blocks this turn, it gets +0/+1 until end of turn.', {});
  queueTriggers(G(t), { type: 'blocks', blockerId: w.instanceId, attackerId: a.instanceId, sourceId: w.instanceId, controllerId: t.P(1).playerId });
  queueTriggers(G(t), { type: 'blocks', blockerId: w.instanceId, attackerId: a.instanceId, sourceId: w.instanceId, controllerId: t.P(1).playerId, extraBlock: true });
  queueTriggers(G(t), { type: 'blocks', attackerId: a.instanceId, blockerId: null, sourceId: a.instanceId, controllerId: null });
  check('a second block by the same creature, and a "becomes blocked" with no blocker: no extra trigger', pend(t).length === 1, String(pend(t).length));
  resolveAll(t);
  const tough = effectiveToughness(w, t.game.cardDefinitions[w.definitionId], t.game), toughA = effectiveToughness(a, t.game.cardDefinitions[a.definitionId], t.game);
  check('Battle Cry: the BLOCKER gets +0/+1, the attacker does not', tough === 3 && toughA === 2, `${tough} ${toughA}`);
}
{
  const t = base(); const h0 = t.P(0).deck.hand.length; const lib = t.P(0).deck.remainingLibrary.length;
  cast(t, 'Whenever you cast a creature spell this turn, draw a card.', {});
  const ev1 = (c, who, tl) => queueTriggers(G(t), { type: 'spell-cast', sourceId: c, controllerId: t.P(who).playerId, typeLine: tl, definitionId: 'x' });
  ev1('s1', 0, 'Instant'); ev1('s2', 1, 'Creature — Bear'); check('an instant of mine and a creature spell of theirs: nothing', pend(t).length === 0);
  ev1('s3', 0, 'Creature — Bear'); ev1('s4', 0, 'Artifact Creature — Golem');
  check('my two creature spells: two triggers', pend(t).length === 2);
  resolveAll(t);
  check('drew two', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
}
{
  const t = base(); const h0 = t.P(0).deck.hand.length;
  cast(t, 'Whenever a creature or enchantment you control enters this turn, draw a card.', {});
  const en = (who, tl, token) => queueTriggers(G(t), { type: 'enters-battlefield', sourceId: 'e' + Math.random(), controllerId: t.P(who).playerId, typeLine: tl, token: !!token });
  en(1, 'Creature — Bear'); en(0, 'Artifact'); en(0, 'Land');
  check('their creature, my artifact, my land: nothing', pend(t).length === 0);
  en(0, 'Creature — Bear'); en(0, 'Enchantment — Aura'); en(0, 'Token Creature — Rat', true);
  check('my creature, my enchantment, my token creature: three', pend(t).length === 3, String(pend(t).length));
  resolveAll(t); check('drew three', t.P(0).deck.hand.length === h0 + 3);
}
{
  const t = base(); const opp = t.P(1).life;
  cast(t, 'Whenever you gain life this turn, each opponent loses that much life.', {});
  queueTriggers(G(t), { type: 'life-gained', playerId: t.P(1).playerId, amount: 4, controllerId: t.P(1).playerId });
  check('the opponent\'s life gain: nothing', pend(t).length === 0);
  queueTriggers(G(t), { type: 'life-gained', playerId: t.P(0).playerId, amount: 3, controllerId: t.P(0).playerId });
  check('my life gain: one trigger', pend(t).length === 1);
  resolveAll(t);
  check('each opponent loses 3 (that much)', t.P(1).life === opp - 3 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
}
{
  const t = base(); const opp = t.P(1).life;
  cast(t, 'Whenever a card is put into an opponent\'s graveyard from anywhere this turn, that player loses 1 life.', {});
  const x = bear(t, 0), y = bear(t, 1);
  kill(t, x);
  check('my own graveyard: nothing', pend(t).length === 0);
  kill(t, y);
  check('an opponent\'s graveyard: one trigger (not two: one event per card)', pend(t).length === 1, String(pend(t).length));
  resolveAll(t);
  check('that opponent loses 1', t.P(1).life === opp - 1 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
}

section('Desperate Measures: only when it dies under YOUR control');
{
  const txt = 'Target creature gets +1/-1 until end of turn. When it dies under your control this turn, draw two cards.';
  check('supported', comp(txt).supported, JSON.stringify(comp(txt).unsupported));
  check('"When it dies this turn, …" (no control rider) stays by hand', !comp('Target creature gets +3/+0 until end of turn. When it dies this turn, you gain 2 life.').supported);
  const t = base(); const mine = bear(t, 0, 2, 2); const h0 = t.P(0).deck.hand.length;
  cast(t, txt, { target0: mine.instanceId }); kill(t, mine); resolveAll(t);
  check('my creature dies: draw two', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  const t2 = base(); const theirs = bear(t2, 1, 2, 2); const h1 = t2.P(0).deck.hand.length;
  cast(t2, txt, { target0: theirs.instanceId }); kill(t2, theirs); resolveAll(t2);
  check('their creature dies (under their control): no draw', t2.P(0).deck.hand.length === h1, `${h1} -> ${t2.P(0).deck.hand.length}`);
}

section('through the real game: Graceful Reprieve');
{
  const t = live(); const victim = bear(t, 0, 2, 2);
  const gr = mk(t, 0, 'hand', { ...SC('Graceful Reprieve', 'Instant', 'When target creature dies this turn, return that card to the battlefield under its owner\'s control.'), mana_cost: '{G}' });
  const r = t.ctl.dispatch({ type: 'play', instanceId: gr.instanceId }, t.as(0)); check('cast accepted', r.ok, r.error);
  settleAll(t);
  check('watching, creature still here', t.P(0).deck.battlefield.some(c => c.instanceId === victim.instanceId) && (t.game.delayedTriggers || []).length === 1);
  kill(t, victim); settleAll(t);
  check('it came back to the battlefield', t.P(0).deck.battlefield.some(c => c.instanceId === victim.instanceId) && !t.P(0).deck.graveyard.some(c => c.instanceId === victim.instanceId), `bf=${names(t, 0)} gy=${t.P(0).deck.graveyard.length}`);
}

section('through the real game: Noxious Assault (blocks) and a counter on each attacker');
for (const blocked of [true, false]) {
  const t = live(); const mine = bear(t, 0, 3, 3); const wall = bear(t, 1, 0, 4);
  const na = mk(t, 0, 'hand', { ...SC('Noxious Assault', 'Sorcery', 'Creatures you control get +2/+2 until end of turn. Whenever a creature blocks this turn, its controller gets a poison counter.'), mana_cost: '{G}' });
  const r = t.ctl.dispatch({ type: 'play', instanceId: na.instanceId }, t.as(0)); check('cast accepted', r.ok, r.error);
  settleAll(t);
  const cm = mk(t, 0, 'hand', { ...SC('Rally', 'Sorcery', 'Whenever a creature attacks this turn, put a +1/+1 counter on it.'), mana_cost: '{G}' });
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: cm.instanceId }, t.as(0)); check('second cast accepted', r2.ok, r2.error);
  settleAll(t);
  t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settleAll(t);
  const a = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: mine.instanceId, defenderId: t.P(1).playerId }] }, t.as(0)); if (!a.ok) throw new Error(a.error);
  settleAll(t);
  if (blocked && (t.game.flow.blocks || t.game.combatState)) t.ctl.dispatch({ type: 'block', assignments: [{ attackerId: mine.instanceId, blockerId: wall.instanceId }] }, t.as(1));
  settleAll(t);
  const pois = p => Number(p.poison || p.counters?.poison || 0);
  check(`${blocked ? 'blocked' : 'unblocked'}: the blocking player's poison counters`, pois(t.P(1)) === (blocked ? 1 : 0) && pois(t.P(0)) === 0, JSON.stringify([t.P(0).poison, t.P(1).poison, t.P(1).counters]));
  check('the attacker got its +1/+1 counter', Number(mine.counters?.['+1/+1'] || 0) === 1, JSON.stringify(mine.counters));
}

done();
