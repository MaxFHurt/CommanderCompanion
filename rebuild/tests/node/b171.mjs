// Phase 14 batch 23 (agent B): popular by-hand cards (effects-b133B.js).   node tests/node/b171.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(71);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { stateBasedActions } from '../../src/game/sba.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b171-def-${++uid}`;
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
const G = t => t.game;
const ev = t => e => queueTriggers(G(t), e);
const cast = (t, text, bindings = {}, name = 'Test Card', who = 0) => { const r = comp(text, name); applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: bindings.sourceId ?? null, onEvent: ev(t), ...bindings }); return r; };
const pend = t => (G(t).pendingTriggers || []).filter(x => x.compiled?.effects?.length);
const resolveAll = t => { const rows = G(t).pendingTriggers.splice(0); for (const row of rows) resolveTrigger(G(t), row, triggerBindings(G(t), row)); return rows.length; };
const names = (t, i, z = 'battlefield') => t.P(i).deck[z].map(c => t.game.cardDefinitions[c.definitionId]?.name);
const bear = (t, i, p = 2, tt = 2, name = 'Bear') => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p, t: tt }));
const hand = (t, i = 0) => t.P(i).deck.hand.length;

section('compile: the new wordings read, near-misses stay by hand');
for (const s of [
  'Attach target Equipment to target creature.',
  'Test Card deals 4 damage to each creature except for tokens you control.',
  'Sacrifice any number of permanents you control, then draw that many cards.',
  'Add seven {R}. You can cast only one more spell this turn.',
  'Gain control of target creature until end of turn. Untap that creature. Until end of turn, it gains haste and "Whenever this creature deals combat damage to a player or battle, create a Treasure token."',
  'Each opponent sacrifices a creature of their choice. Create a Food token for each creature sacrificed this way.',
  "Exile target opponent's graveyard. For each creature card exiled this way, create a 1/1 colorless Spirit creature token.",
  'Untap all creatures. Until end of turn, whenever a creature an opponent controls blocks, draw a card.',
  'Destroy target creature or enchantment. If an enchantment was destroyed this way, you lose 2 life.',
  "Reveal the top card of your library. If it's a creature card, you gain life equal to that card's toughness, lose life equal to its power, then put it into your hand.",
]) check(`supported: ${s.slice(0, 80)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Attach target Equipment you control to target creature an opponent controls.',
  'Test Card deals 4 damage to each creature except for creatures you control.',
  'Sacrifice any number of creatures you control.' + ' Exile them.',
  'Until end of turn, whenever a creature you control blocks, draw a card.',
  'Each opponent sacrifices a creature. Create a Food token for each creature sacrificed this way, then sacrifice a land.',
  'Destroy target creature or enchantment. If an enchantment was destroyed this way, destroy target land.',
]) check(`by hand: ${s.slice(0, 80)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Magnetic Theft: any Equipment onto any creature');
{
  const t = base(); const eq = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), c = bear(t, 0);
  const r = comp('Attach target Equipment to target creature.');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: eq.instanceId, [r.requirements[1].bind]: c.instanceId });
  check('the opponent\'s Equipment is attached to my creature', eq.attachedTo === c.instanceId && (c.attachments || []).includes(eq.instanceId));
  check('the Equipment stays under its owner\'s control', !eq.controllerId || eq.controllerId === t.P(1).playerId);
}

section('Ajani Unrelenting: 4 damage to each creature except tokens you control');
{
  const t = base();
  const mine = bear(t, 0, 2, 2, 'Mine'), myTok = bear(t, 0, 2, 2, 'MyTok'), his = bear(t, 1, 2, 2, 'His'), hisTok = bear(t, 1, 2, 2, 'HisTok'), big = bear(t, 0, 2, 9, 'Big');
  myTok.token = true; hisTok.token = true;
  cast(t, 'Test Card deals 4 damage to each creature except for tokens you control.', {});
  stateBasedActions(G(t));
  check('my token survives', names(t, 0).includes('MyTok'));
  check('my nontoken creature dies (not excluded)', !names(t, 0).includes('Mine') && names(t, 0, 'graveyard').includes('Mine'));
  check('the opponent\'s nontoken and token both die', !names(t, 1).includes('His') && !names(t, 1).includes('HisTok'));
  check('a tough creature survives', names(t, 0).includes('Big'));
}

section('Furnace Reins: haste and the Treasure ability go to the stolen creature');
{
  const t = base(); const c = bear(t, 1); c.tapped = true;
  const r = cast(t, 'Gain control of target creature until end of turn. Untap that creature. Until end of turn, it gains haste and "Whenever this creature deals combat damage to a player or battle, create a Treasure token."', { target0: c.instanceId });
  check('I control it and it is untapped', c.controllerId === t.P(0).playerId && !c.tapped);
  check('it has haste', hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'haste', t.game));
  check('the granted ability is on that creature only', JSON.stringify(c).includes('Treasure'));
  check('every effect hits the one target', r.effects.every(e => !e.bind || e.bind === 'target0'));
}

section('Voracious Fell Beast: a Food for each creature sacrificed');
{
  const t = base(); const v = bear(t, 1, 3, 3, 'Victim'); bear(t, 1, 1, 1, 'Spare');
  const r = comp('Each opponent sacrifices a creature of their choice. Create a Food token for each creature sacrificed this way.');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), [r.requirements[0].bind]: { [t.P(1).playerId]: [v.instanceId] } });
  check('the opponent sacrificed the chosen creature', !names(t, 1).includes('Victim') && names(t, 1).includes('Spare'));
  check('I got exactly one Food', names(t, 0).filter(n => n === 'Food').length === 1 && names(t, 1).filter(n => n === 'Food').length === 0, JSON.stringify(names(t, 0)));
  const t2 = base();
  applyEffects(G(t2), t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t2), [r.requirements[0].bind]: { [t2.P(1).playerId]: [] } });
  check('an opponent with no creature: no Food', !names(t2, 0).includes('Food'));
  // my own creature sacrificed earlier in the turn is not counted
  const t3 = base(); const mine = bear(t3, 0, 1, 1, 'Mine'); moveCard(G(t3), mine.instanceId, 'graveyard', { moveReason: 'sacrifice' });
  applyEffects(G(t3), t3.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t3), [r.requirements[0].bind]: { [t3.P(1).playerId]: [] } });
  check('nothing sacrificed this resolution: no Food', !names(t3, 0).includes('Food'));
}

section("Release to Memory: a Spirit for each creature card exiled from the opponent's graveyard");
{
  const t = base();
  mk(t, 1, 'graveyard', SC('Dead A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Dead B', 'Artifact Creature — Golem', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Spell', 'Instant'));
  mk(t, 0, 'graveyard', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 }));
  const r = comp("Exile target opponent's graveyard. For each creature card exiled this way, create a 1/1 colorless Spirit creature token.");
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), [r.requirements[0].bind]: t.P(1).playerId });
  check('their graveyard is exiled, mine is not', t.P(1).deck.graveyard.length === 0 && t.P(1).deck.exile.length === 3 && t.P(0).deck.graveyard.length === 1);
  check('two Spirits (only creature cards count)', names(t, 0).filter(n => n === 'Spirit').length === 2, JSON.stringify(names(t, 0)));
}

section("Benefactor's Draught: draw only when an opponent's creature blocks");
{
  const t = base(); const a = bear(t, 0), w = bear(t, 1), mine = bear(t, 0);
  cast(t, 'Untap all creatures. Until end of turn, whenever a creature an opponent controls blocks, draw a card.', {});
  const h0 = hand(t), h1 = hand(t, 1);
  queueTriggers(G(t), { type: 'blocks', blockerId: mine.instanceId, attackerId: w.instanceId, sourceId: mine.instanceId, controllerId: t.P(0).playerId });
  check('my creature blocking: no trigger', pend(t).length === 0);
  queueTriggers(G(t), { type: 'blocks', blockerId: w.instanceId, attackerId: a.instanceId, sourceId: w.instanceId, controllerId: t.P(1).playerId });
  check('an opponent\'s creature blocking: one trigger', pend(t).length === 1);
  queueTriggers(G(t), { type: 'blocks', blockerId: w.instanceId, attackerId: a.instanceId, sourceId: w.instanceId, controllerId: t.P(1).playerId, extraBlock: true });
  check('the same blocker blocking a second attacker does not draw again', pend(t).length === 1);
  resolveAll(t);
  check('I (the caster) drew a card, the opponent did not', hand(t) === h0 + 1 && hand(t, 1) === h1, `${h0} -> ${hand(t)}`);
}

section("Shredder's Technique: lose 2 life only when an enchantment was destroyed");
{
  const txt = 'Destroy target creature or enchantment. If an enchantment was destroyed this way, you lose 2 life.';
  const t = base(); const e = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment')); const l0 = t.P(0).life;
  const r = cast(t, txt, { target0: e.instanceId });
  check('an enchantment destroyed: I lose 2', names(t, 1).length === 0 && t.P(0).life === l0 - 2, `${t.P(0).life}`);
  const t2 = base(); const c = bear(t2, 1); const l2 = t2.P(0).life;
  cast(t2, txt, { target0: c.instanceId });
  check('a creature destroyed: no life lost', !names(t2, 1).includes('Bear') && t2.P(0).life === l2);
  const t3 = base(); const ec = mk(t3, 1, 'battlefield', SC('Enchantment Creature', 'Enchantment Creature — Spirit', '', { p: 1, t: 1 })); const l3 = t3.P(0).life;
  cast(t3, txt, { target0: ec.instanceId });
  check('an enchantment creature destroyed: it was an enchantment, I lose 2', t3.P(0).life === l3 - 2);
  const t4 = base(); const ind = mk(t4, 1, 'battlefield', SC('Indestructible Aura', 'Enchantment', 'Indestructible', { keywords: ['Indestructible'] })); const l4 = t4.P(0).life;
  try { cast(t4, txt, { target0: ind.instanceId }); } catch (err) { /* the destroy may throw or do nothing */ }
  check('an enchantment that was not destroyed: no life lost', names(t4, 1).includes('Indestructible Aura') && t4.P(0).life === l4, `${t4.P(0).life}`);
}

section("Sapling of Colfenor: reveal, then gain toughness, lose power, take a creature card");
{
  const txt = "Reveal the top card of your library. If it's a creature card, you gain life equal to that card's toughness, lose life equal to its power, then put it into your hand.";
  const t = base(); const top = mk(t, 0, 'library', SC('Big Guy', 'Creature — Giant', '', { p: 3, t: 5 })); const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(top), 1); lib.unshift(top);
  const l0 = t.P(0).life, h0 = hand(t);
  cast(t, txt, {});
  check('creature: +5 -3 life and in hand', t.P(0).life === l0 + 2 && hand(t) === h0 + 1 && names(t, 0, 'hand').includes('Big Guy'), `${l0} -> ${t.P(0).life}`);
  const t2 = base(); const sp = mk(t2, 0, 'library', SC('Bolt', 'Instant')); const lib2 = t2.P(0).deck.remainingLibrary; lib2.splice(lib2.indexOf(sp), 1); lib2.unshift(sp);
  const l2 = t2.P(0).life, h2 = hand(t2);
  cast(t2, txt, {});
  check('noncreature: nothing happens, stays on top', t2.P(0).life === l2 && hand(t2) === h2 && lib2[0] === sp);
}

section('Pitiless Carnage: sacrifice any number, draw that many');
{
  const t = base(); const a = bear(t, 0), b = bear(t, 0), c = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const h0 = hand(t);
  const r = comp('Sacrifice any number of permanents you control, then draw that many cards.');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), [r.requirements[0].bind]: [a.instanceId, c.instanceId] });
  check('two sacrificed, two drawn', hand(t) === h0 + 2 && names(t, 0).length === 1 && names(t, 0)[0] === 'Bear', `${hand(t) - h0} ${names(t, 0)}`);
  const t2 = base(); bear(t2, 0); const h2 = hand(t2);
  applyEffects(G(t2), t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t2), [r.requirements[0].bind]: [] });
  check('none sacrificed: nothing drawn', hand(t2) === h2 && names(t2, 0).length === 1);
  const t3 = base(); const o = bear(t3, 1); let threw = false;
  try { applyEffects(G(t3), t3.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t3), [r.requirements[0].bind]: [o.instanceId] }); } catch { threw = true; }
  check("an opponent's permanent can't be sacrificed", names(t3, 1).includes('Bear'));   // batch 48 B's reader skips it instead of throwing
  const k = comp('Sacrifice any number of creatures you control. Draw that many cards.');
  check('"creatures" filter: requirement is creature-only', k.supported && k.requirements[0].filter === 'creature');
}

section('Irencrag Feat: only one more spell this turn');
{
  const t = base();
  const r = comp('Add seven {R}. You can cast only one more spell this turn.');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t) });
  check('seven red mana', JSON.stringify(t.P(0).mana).includes('7'), JSON.stringify(t.P(0).mana));
  check('the lock is set for this turn, for me only', t.P(0).lockAfterNextCast?.turn === t.game.turnNumber && !t.P(1).lockAfterNextCast);
}
{ // in play: one more spell is allowed, the one after it is not; a lock left over from an earlier turn does nothing
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 6; i++) t.give(0, 'Island', 'battlefield');
  t.autoPass = false;
  const opts = [1, 2, 3].map(n => mk(t, 0, 'hand', SC(`Spell ${n}`, 'Instant', '', { mc: '{U}' })));
  const r = comp('You can cast only one more spell this turn.');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t) });
  const first = t.ctl.dispatch({ type: 'play', instanceId: opts[0].instanceId }, t.as(0));
  check('the next spell can be cast', first.ok, first.error);
  t.game.stack.length = 0;
  const second = t.ctl.dispatch({ type: 'play', instanceId: opts[1].instanceId }, t.as(0));
  check('the one after it cannot', !second.ok, JSON.stringify(second));
  const t2 = newGame(['simic', 'simic']); t2.keepAll();
  for (let i = 0; i < 6; i++) t2.give(0, 'Island', 'battlefield');
  t2.autoPass = false;
  const o2 = [1, 2, 3].map(n => mk(t2, 0, 'hand', SC(`Spell ${n}`, 'Instant', '', { mc: '{U}' })));
  t2.P(0).lockAfterNextCast = { turn: t2.game.turnNumber - 1, source: 'Old' };
  t2.ctl.dispatch({ type: 'play', instanceId: o2[0].instanceId }, t2.as(0)); t2.game.stack.length = 0;
  const s2 = t2.ctl.dispatch({ type: 'play', instanceId: o2[1].instanceId }, t2.as(0));
  check('a stale lock from an earlier turn does not stop spells', s2.ok && !t2.P(0).lockAfterNextCast, JSON.stringify(s2));
}

section('Lily Bowen: double up to power 16, otherwise shrink to one counter and gain life for each removed');
{
  const txt = 'Double the number of +1/+1 counters on Lily Bowen if its power is 16 or less. Otherwise, remove all but one +1/+1 counter from it, then you gain 1 life for each +1/+1 counter removed this way.';
  check('supported with the card name', comp(txt, 'Lily Bowen, Raging Grandma').supported, JSON.stringify(comp(txt, 'Lily Bowen, Raging Grandma').unsupported));
  const mkLily = (t, n) => { const c = mk(t, 0, 'battlefield', SC('Lily Bowen, Raging Grandma', 'Legendary Creature — Human Peasant', '', { p: 1, t: 1 })); c.counters = { '+1/+1': n }; return c; };
  const t = base(); const c = mkLily(t, 3); const l0 = t.P(0).life;
  cast(t, txt, { sourceId: c.instanceId }, 'Lily Bowen, Raging Grandma');
  check('power 4: counters doubled to 6, no life', c.counters['+1/+1'] === 6 && t.P(0).life === l0, JSON.stringify(c.counters));
  const t2 = base(); const c2 = mkLily(t2, 16); const l2 = t2.P(0).life;   // power 17
  cast(t2, txt, { sourceId: c2.instanceId }, 'Lily Bowen, Raging Grandma');
  check('power 17: one counter left, 15 life gained', c2.counters['+1/+1'] === 1 && t2.P(0).life === l2 + 15, `${JSON.stringify(c2.counters)} ${t2.P(0).life - l2}`);
  const t3 = base(); const c3 = mkLily(t3, 15); const l3 = t3.P(0).life;   // power 16: still doubles
  cast(t3, txt, { sourceId: c3.instanceId }, 'Lily Bowen, Raging Grandma');
  check('power exactly 16: doubled to 30', c3.counters['+1/+1'] === 30 && t3.P(0).life === l3, JSON.stringify(c3.counters));
}

section('General Leo Cristophe / Grizzlegom: "Put a +1/+1 counter on NAME for each …" is this permanent, by its own name only');
{
  const txt = 'Put a +1/+1 counter on General Leo Cristophe for each creature you control.';
  check('own name reads', comp(txt, 'General Leo Cristophe').supported);
  check('another name stays by hand', !comp(txt, 'Some Other Card').supported);
  check('short name before the comma reads', comp('Put a +1/+1 counter on Grizzlegom for each Mountain you control.', 'Grizzlegom, Hurloon Hero').supported);
  check('"on target creature for each" is not touched', !comp('Put a +1/+1 counter on Grizzlegom for each Mountain you control.', 'Another, Card').supported);
  const t = base(); const leo = bear(t, 0, 3, 3, 'General Leo Cristophe'); bear(t, 0); bear(t, 1);
  cast(t, txt, { sourceId: leo.instanceId }, 'General Leo Cristophe');
  check('two creatures of mine: two counters on it (not the opponent\'s)', Number(leo.counters?.['+1/+1'] || 0) === 2, JSON.stringify(leo.counters));
}

section('Energy Tap: tap my creature, add {C} equal to its mana value');
{
  const txt = "Tap target untapped creature you control. If you do, add an amount of {C} equal to that creature's mana value.";
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Fatty', 'Creature — Giant', '', { p: 4, t: 4, cmc: 5, mc: '{3}{G}{G}' }));
  cast(t, txt, { target0: c.instanceId });
  check('tapped, and five colorless mana', c.tapped && JSON.stringify(t.P(0).mana).includes('5'), JSON.stringify(t.P(0).mana));
  const r = comp(txt);
  check('the target must be untapped and mine', /untapped creature you control/.test(r.requirements[0].scope));
}

section('Kaito Shizuki: phases out at the end step only if it entered this turn');
{
  const txt = 'If Kaito Shizuki entered this turn, he phases out.';
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Kaito Shizuki', 'Legendary Planeswalker — Kaito', ''));
  k.enteredTurn = t.game.turnNumber;
  cast(t, txt, { sourceId: k.instanceId }, 'Kaito Shizuki');
  check('entered this turn: phased out', !!k.phasedOut);
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('Kaito Shizuki', 'Legendary Planeswalker — Kaito', ''));
  k2.enteredTurn = t2.game.turnNumber - 1;
  cast(t2, txt, { sourceId: k2.instanceId }, 'Kaito Shizuki');
  check('entered earlier: stays', !k2.phasedOut);
  check('another name stays by hand', !comp(txt, 'Somebody Else').supported);
}

section("old misread: \"Exile target opponent's graveyard.\" exiles the chosen opponent's whole graveyard");
{
  const t = base(); mk(t, 1, 'graveyard', SC('Dead A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Dead B', 'Sorcery')); mk(t, 0, 'graveyard', SC('Mine', 'Instant'));
  const r = comp("Exile target opponent's graveyard.");
  check('asks for an opponent (a player)', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent');
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), [r.requirements[0].bind]: t.P(1).playerId });
  check('their graveyard is gone, mine is not', t.P(1).deck.graveyard.length === 0 && t.P(1).deck.exile.length === 2 && t.P(0).deck.graveyard.length === 1);
}

done();
