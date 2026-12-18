// Phase 14 batch 26 (agent C): Roalesk, Cartouche of Strength, Rally the Ancestors, Bretagard Stronghold, Expel from Orazca,
// The Fifth Doctor, Safana, Jyoti, Tivash (effects-b136C.js).   node tests/node/b181.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b181-def-${++uid}`;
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
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p: 2, t: 2, ...x }));
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);

section('Roalesk: proliferate, then proliferate again');
{
  const r = comp('Proliferate, then proliferate again.', 'Roalesk, Apex Hybrid');
  check('supported, two proliferate choices', r.supported && r.requirements.filter(q => q.kind === 'proliferate').length === 2 && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const c = bear(t, 0); c.counters = { '+1/+1': 1 };
  const pick = [{ kind: 'permanent', id: c.instanceId, counter: '+1/+1' }];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, proliferate0: pick, proliferate1: pick });
  check('the creature got a counter from each proliferate', ctr(c) === 3, String(ctr(c)));
  const t2 = base(); const d = bear(t2, 0); d.counters = { '+1/+1': 1 };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, proliferate0: [], proliferate1: [{ kind: 'permanent', id: d.instanceId, counter: '+1/+1' }] });
  check('choosing nothing the first time still allows the second', ctr(d) === 2, String(ctr(d)));
  check('plain Proliferate is still one choice', comp('Proliferate.').requirements.length === 1);
}

section('Cartouche of Strength: the fight is optional');
{
  const txt = 'You may have enchanted creature fight target creature an opponent controls.';
  const r = comp(txt, 'Cartouche of Strength');
  check('supported with an optional target', r.supported && r.requirements.length === 1 && r.requirements[0].optional === true, JSON.stringify(r));
  const t = base(); const mine = bear(t, 0, 'Mine', { p: 3, t: 3 }), theirs = bear(t, 1, 'Theirs', { t: 5 });
  const aura = mk(t, 0, 'battlefield', SC('Cartouche of Strength', 'Enchantment — Aura Cartouche')); aura.attachedTo = mine.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId, [r.requirements[0].bind]: theirs.instanceId });
  check('both creatures dealt damage', Number(theirs.damageMarked || 0) === 3 && Number(mine.damageMarked || 0) === 2, `${theirs.damageMarked} ${mine.damageMarked}`);
  const t2 = base(); const m2 = bear(t2, 0, 'Mine', { p: 3, t: 3 }), th2 = bear(t2, 1, 'Theirs');
  const a2 = mk(t2, 0, 'battlefield', SC('Cartouche of Strength', 'Enchantment — Aura Cartouche')); a2.attachedTo = m2.instanceId;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: a2.instanceId, [r.requirements[0].bind]: null });
  check('no target chosen: nobody fights', !Number(th2.damageMarked || 0) && !Number(m2.damageMarked || 0));
}

section('Rally the Ancestors: delayed exile of what came back');
{
  const txt = 'Return each creature card with mana value X or less from your graveyard to the battlefield. Exile those creatures at the beginning of your next upkeep.';
  const r = comp(txt, 'Rally the Ancestors');
  check('supported', r.supported && r.effects.some(e => e.kind === 'delay' && e.when.event === 'upkeep' && e.when.whose === 'owner'), JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Small', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })), b = mk(t, 0, 'graveyard', SC('Big', 'Creature — Giant', '', { p: 5, t: 5, cmc: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2 });
  check('only the small creature returned', locateCardInGame(t.game, a.instanceId)?.zone === 'battlefield' && locateCardInGame(t.game, b.instanceId)?.zone === 'graveyard');
  const d = (t.game.delayedTriggers || []).find(x => x.when?.event === 'upkeep');
  check('a delayed exile waits for your next upkeep, for the creature that returned', d && d.effects[0].kind === 'exile-ids' && JSON.stringify(d.effects[0].ids) === JSON.stringify([a.instanceId]), JSON.stringify(d));
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
  check("an opponent's upkeep does not fire it", (t.game.delayedTriggers || []).length === 1);
  t.game.turnNumber = Number(t.game.turnNumber || 0) + 1;
  const fired = queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('your next upkeep fires it', fired.length === 1 && (t.game.delayedTriggers || []).length === 0, `${fired.length}`);
  resolveTrigger(t.game, fired[0]);
  check('and the returned creature is exiled, the other card untouched', locateCardInGame(t.game, a.instanceId)?.zone === 'exile' && locateCardInGame(t.game, b.instanceId)?.zone === 'graveyard');
}

section('Bretagard Stronghold: counters, then both keywords on those creatures only');
{
  const txt = 'Put a +1/+1 counter on each of up to two target creatures you control. They gain vigilance and lifelink until end of turn.';
  const r = comp(txt, 'Bretagard Stronghold');
  check('supported', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target', JSON.stringify(r));
  const t = base(); const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const has = (x, k) => (x.temporaryEffects || []).some(e => JSON.stringify(e).toLowerCase().includes(k));
  check('both targets got a counter, the third did not', ctr(a) === 1 && ctr(b) === 1 && ctr(c) === 0);
  check('both targets gained vigilance and lifelink, the third did not', has(a, 'vigilance') && has(a, 'lifelink') && has(b, 'vigilance') && has(b, 'lifelink') && !has(c, 'lifelink'));
  check('a bare "They gain" with no earlier target stays by hand', !comp('They gain vigilance and lifelink until end of turn.').supported);
}

section('Expel from Orazca: bounce, or top of library with the blessing');
{
  const txt = "Return target nonland permanent to its owner's hand. If you have the city's blessing, you may put that permanent on top of its owner's library instead.";
  const r = comp(txt, 'Expel from Orazca');
  const yn = r.requirements.find(q => q.kind === 'yes-no'), tg = r.requirements.find(q => q.kind === 'target');
  check('supported: a target and a yes/no', r.supported && yn && tg, JSON.stringify(r));
  const go = (blessing, ans, perms = 0) => {
    const t = base(); const x = bear(t, 1, 'Victim'); t.P(0).citysBlessing = blessing;
    for (let k = 0; k < perms; k++) bear(t, 0, `P${k}`);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [tg.bind]: x.instanceId, [yn.bind]: ans });
    return { zone: locateCardInGame(t.game, x.instanceId)?.zone, top: t.P(1).deck.remainingLibrary[0]?.instanceId === x.instanceId };
  };
  let o = go(true, true); check('blessing + yes: on top of the library', o.zone === 'remainingLibrary' && o.top, JSON.stringify(o));
  o = go(true, false); check('blessing + no: returned to hand', o.zone === 'hand', JSON.stringify(o));
  o = go(false, true); check('no blessing + yes: still just returned to hand', o.zone === 'hand', JSON.stringify(o));
  o = go(false, true, 10); check('ten permanents (ascend as it resolves) + yes: on top', o.zone === 'remainingLibrary' && o.top, JSON.stringify(o));
}

section('The Fifth Doctor: counters and untap for creatures that did not attack or enter');
{
  const r = comp("Put a +1/+1 counter on each creature you control that didn't attack or enter this turn. Untap those creatures.", 'The Fifth Doctor');
  check('supported', r.supported && r.effects[0]?.kind === 'b136C-doctor', JSON.stringify(r));
  const t = base(); const turn = t.game.turnNumber;
  const idle = bear(t, 0, 'Idle'); idle.tapped = true;
  const atk = bear(t, 0, 'Attacker'); atk.attackedTurn = turn; atk.tapped = true;
  const fresh = bear(t, 0, 'Fresh'); fresh.enteredTurn = turn; fresh.tapped = true;
  const theirs = bear(t, 1, 'Theirs', { t: 5 }); theirs.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the idle creature got a counter and untapped', ctr(idle) === 1 && !idle.tapped);
  check('the attacker and the new creature were left alone', ctr(atk) === 0 && atk.tapped && ctr(fresh) === 0 && fresh.tapped);
  check("an opponent's creature is untouched", ctr(theirs) === 0 && theirs.tapped);
}

section("Safana: three Treasures with a completed dungeon, one without, none without the initiative");
{
  const txt = "If you have the initiative, create a Treasure token. Create three of those tokens instead if you've completed a dungeon.";
  const r = comp(txt, 'Safana, Calimport Cutthroat');
  check('supported', r.supported, JSON.stringify(r));
  const tr = t => t.P(0).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;
  const go = (init, dungeon) => { const t = base(); if (init) t.P(0).statuses = ['initiative']; t.P(0).dungeonsCompleted = dungeon ? 1 : 0; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return tr(t); };
  const a = go(true, false), b = go(true, true), c = go(false, true), d = go(false, false);
  check('initiative, no dungeon: 1', a === 1, String(a));
  check('initiative + dungeon: 3', b === 3, String(b));
  check('no initiative + dungeon: 0 (not three)', c === 0, String(c));
  check('neither: 0', d === 0, String(d));
}

section('Jyoti: land creatures get +X/+X, X is its power');
{
  const r = comp("Land creatures you control get +X/+X until end of turn, where X is Jyoti's power.", 'Jyoti, Moag Ancient');
  check('supported', r.supported, JSON.stringify(r));
  const t = base(); const j = mk(t, 0, 'battlefield', SC('Jyoti, Moag Ancient', 'Legendary Creature — Elemental', '', { p: 3, t: 3 }));
  const dryad = mk(t, 0, 'battlefield', SC('Dryad', 'Land Creature — Forest Dryad', '', { p: 1, t: 1 })), plain = bear(t, 0, 'Plain'), oppLand = mk(t, 1, 'battlefield', SC('Their Dryad', 'Land Creature — Forest Dryad', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: j.instanceId });
  const pw = c => (c.temporaryEffects || []).reduce((n, e) => n + Number(e.power || 0), 0);
  check('your land creature got +3/+3', pw(dryad) === 3, JSON.stringify(dryad.temporaryEffects));
  check('a non-land creature and the opponent land creature did not', pw(plain) === 0 && pw(oppLand) === 0);
  check('"where X is Foo\'s power" for another name stays by hand', !comp("Land creatures you control get +X/+X until end of turn, where X is Jyoti's power.", 'Someone Else').supported);
}

section("Kadena's Silencer: counter all abilities your opponents control");
{
  const r = comp('Counter all abilities your opponents control.', "Kadena's Silencer");
  check('supported', r.supported && r.effects[0]?.kind === 'b136C-counter-opp-abilities', JSON.stringify(r));
  const t = base(); const me = t.P(0).playerId, op = t.P(1).playerId;
  t.game.stack = [{ id: 's1', kind: 'ability', controllerId: op, label: 'Their ability' }, { id: 's2', kind: 'trigger', controllerId: op, label: 'Their trigger' }, { id: 's3', kind: 'ability', controllerId: me, label: 'My ability' }, { id: 's4', kind: 'spell', controllerId: op, card: null, label: 'Their spell' }, { id: 's5', kind: 'trigger', controllerId: me, label: 'This trigger' }];
  applyEffects(t.game, me, r.effects, { sourceId: null, stackId: 's5' });
  check('only the two opposing abilities are gone; spells and your own stay', t.game.stack.map(x => x.id).join() === 's3,s4,s5', t.game.stack.map(x => x.id).join());
}

section('Treasure Keeper: reveal until a cheap nonland card, cast it free, the rest to the bottom');
{
  const txt = 'Reveal cards from the top of your library until you reveal a nonland card with mana value 3 or less. You may cast that card without paying its mana cost. Put all revealed cards not cast this way on the bottom of your library in a random order.';
  const r = comp(txt, 'Treasure Keeper');
  const q = r.requirements[0];
  check('supported with a cast choice limited to mana value 3', r.supported && q?.kind === 'exile-until-cast' && q.findMaxMv === 3, JSON.stringify(r));
  const setup = () => { const t = base(); const lib = t.P(0).deck.remainingLibrary; const cs = [mk(t, 0, 'library', SC('Forest Land', 'Basic Land — Forest')), mk(t, 0, 'library', SC('Big Spell', 'Creature — Giant', '', { p: 5, t: 5, cmc: 5 })), mk(t, 0, 'library', SC('Cheap Spell', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 }))];
    for (const c of cs) lib.splice(lib.indexOf(c), 1); lib.unshift(...cs); return { t, cs, lib }; };
  let { t, cs, lib } = setup();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: { hit: cs[2].instanceId, cast: true } });
  check('cast: the cheap card is exiled to be cast, the land and the big spell go to the bottom', locateCardInGame(t.game, cs[2].instanceId)?.zone === 'exile' && lib.slice(-2).map(c => c.instanceId).sort().join() === [cs[0].instanceId, cs[1].instanceId].sort().join() && t.game.flow.freeCast?.instanceId === cs[2].instanceId);
  ({ t, cs, lib } = setup());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: { hit: cs[2].instanceId, cast: false } });
  check('not cast: all three revealed cards go to the bottom', lib.slice(-3).map(c => c.instanceId).sort().join() === cs.map(c => c.instanceId).sort().join() && !t.game.flow.freeCast);
}

section('Foul-Tongue Shriek and Psychic Spiral: that much / that many');
{
  const r = comp('Target opponent loses 1 life for each attacking creature you control. You gain that much life.', 'Foul-Tongue Shriek');
  check('Shriek supported with one player target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); t.P(0).life = 30; t.P(1).life = 30;
  const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C'), o = bear(t, 1, 'Opp');
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: t.P(1).playerId }, { playerId: t.P(0).playerId, instanceId: b.instanceId, defenderId: t.P(1).playerId }, { playerId: t.P(1).playerId, instanceId: o.instanceId, defenderId: t.P(0).playerId }] };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('two of my attackers: opponent loses 2, I gain 2 (not counting theirs or non-attackers)', t.P(1).life === 28 && t.P(0).life === 32, `${t.P(1).life} ${t.P(0).life}`);
  const t2 = base(); t2.game.combatState = null; t2.P(0).life = 30; t2.P(1).life = 30;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('no attackers: nothing happens', t2.P(1).life === 30 && t2.P(0).life === 30);

  const sp = comp('Shuffle all cards from your graveyard into your library. Target player mills that many cards.', 'Psychic Spiral');
  check('Spiral supported', sp.supported && sp.requirements.length === 1, JSON.stringify(sp));
  const t3 = base(); for (let k = 0; k < 3; k++) mk(t3, 0, 'graveyard', SC(`G${k}`, 'Creature — Elf'));
  const gy0 = t3.P(0).deck.graveyard.length, lib0 = t3.P(0).deck.remainingLibrary.length, oppGy = t3.P(1).deck.graveyard.length, oppLib = t3.P(1).deck.remainingLibrary.length;
  applyEffects(t3.game, t3.P(0).playerId, sp.effects, { sourceId: null, [sp.requirements[0].bind]: t3.P(1).playerId });
  check('my graveyard went into my library; the opponent milled that many', t3.P(0).deck.graveyard.length === 0 && t3.P(0).deck.remainingLibrary.length === lib0 + gy0 && t3.P(1).deck.graveyard.length === oppGy + gy0 && t3.P(1).deck.remainingLibrary.length === oppLib - gy0, `${gy0} ${t3.P(0).deck.graveyard.length} ${t3.P(1).deck.graveyard.length - oppGy}`);
}

section('Pink Horror: two blue-and-red tokens named Blue Horror with a quoted trigger');
{
  const r = comp('Create two 2/2 blue and red Demon Horror creature tokens named Blue Horror with "Whenever you cast an instant or sorcery spell, this token deals 1 damage to any target."', 'Pink Horror');
  check('supported', r.supported && r.effects[0]?.kind === 'create-token', JSON.stringify(r));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const toks = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Blue Horror');
  const d = toks[0] && t.game.cardDefinitions[toks[0].definitionId];
  check('two tokens, 2/2, blue and red, with the rules text', toks.length === 2 && Number(d.power) === 2 && [...d.colors].sort().join() === 'R,U' && /deals 1 damage to any target/.test(d.oracleText), JSON.stringify({ n: toks.length, c: d?.colors, o: d?.oracleText }));
}

section('Arcbound Overseer, Bounding Felidar, Besmirch, Manabond');
{
  const r = comp('Put a +1/+1 counter on each creature you control with modular.', 'Arcbound Overseer');
  check('Overseer supported', r.supported, JSON.stringify(r));
  const t = base(); const m1 = bear(t, 0, 'Mod', { keywords: ['Modular'] }), m2 = bear(t, 0, 'Plain'), m3 = bear(t, 1, 'TheirMod', { keywords: ['Modular'] });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('only my creature with modular got a counter', ctr(m1) === 1 && ctr(m2) === 0 && ctr(m3) === 0, `${ctr(m1)} ${ctr(m2)} ${ctr(m3)}`);

  const f = comp('Put a +1/+1 counter on each other creature you control. You gain 1 life for each of those creatures.', 'Bounding Felidar');
  const t2 = base(); t2.P(0).life = 30; const self = bear(t2, 0, 'Bounding Felidar'); const o1 = bear(t2, 0, 'O1'), o2 = bear(t2, 0, 'O2'); bear(t2, 1, 'Theirs');
  applyEffects(t2.game, t2.P(0).playerId, f.effects, { sourceId: self.instanceId });
  check('Felidar: each other creature gets a counter and I gain 2 (not itself, not theirs)', ctr(o1) === 1 && ctr(o2) === 1 && ctr(self) === 0 && t2.P(0).life === 32, `${ctr(o1)} ${ctr(self)} ${t2.P(0).life}`);

  const b = comp('Until end of turn, gain control of target creature and it gains haste. Untap and goad that creature.', 'Besmirch');
  const t3 = base(); const v = bear(t3, 1, 'Victim'); v.tapped = true;
  applyEffects(t3.game, t3.P(0).playerId, b.effects, { sourceId: null, [b.requirements[0].bind]: v.instanceId });
  check('Besmirch: now mine, untapped, hasty, goaded', locateCardInGame(t3.game, v.instanceId)?.card.controllerId === t3.P(0).playerId && !v.tapped && JSON.stringify(v).includes('haste') && JSON.stringify(v).toLowerCase().includes('goad'), JSON.stringify(v).slice(0, 300));

  const mb = comp('You may reveal your hand and put all land cards from it onto the battlefield. If you do, discard your hand.', 'Manabond');
  const yn = mb.requirements[0];
  check('Manabond supported with a yes/no', mb.supported && yn?.kind === 'yes-no', JSON.stringify(mb));
  const go = ans => { const t = base(); const l = mk(t, 0, 'hand', SC('Plains', 'Basic Land — Plains')), s1 = mk(t, 0, 'hand', SC('Spell', 'Sorcery')); applyEffects(t.game, t.P(0).playerId, mb.effects, { sourceId: null, [yn.bind]: ans }); return { t, l, s1 }; };
  let o = go(true);
  check('yes: land on the battlefield, the rest of the hand discarded', locateCardInGame(o.t.game, o.l.instanceId)?.zone === 'battlefield' && locateCardInGame(o.t.game, o.s1.instanceId)?.zone === 'graveyard' && o.t.P(0).deck.hand.length === 0);
  o = go(false);
  check('no: nothing happens', locateCardInGame(o.t.game, o.l.instanceId)?.zone === 'hand' && locateCardInGame(o.t.game, o.s1.instanceId)?.zone === 'hand');
}

section('Gather the Townsfolk, Anoint with Affliction, Greasefang');
{
  const g = comp('Create two 1/1 white Human creature tokens.\nFateful hour — If you have 5 or less life, create five of those tokens instead.', 'Gather the Townsfolk');
  check('Gather supported', g.supported, JSON.stringify(g));
  const humans = t => t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Human').length;
  const go = life => { const t = base(); t.P(0).life = life; applyEffects(t.game, t.P(0).playerId, g.effects, { sourceId: null }); return humans(t); };
  check('life 6: two tokens', go(6) === 2); check('life 5: five tokens, not seven', go(5) === 5);

  const a = comp('Exile target creature if it has mana value 3 or less.\nCorrupted — Exile that creature instead if its controller has three or more poison counters.', 'Anoint with Affliction');
  check('Anoint supported', a.supported && a.effects[0]?.kind === 'b136C-anoint', JSON.stringify(a));
  const ex = (cmc, poison) => { const t = base(); const v = bear(t, 1, 'V', { cmc }); t.P(1).poison = poison; applyEffects(t.game, t.P(0).playerId, a.effects, { sourceId: null, [a.requirements[0].bind]: v.instanceId }); return locateCardInGame(t.game, v.instanceId)?.zone; };
  check('mana value 3, no poison: exiled', ex(3, 0) === 'exile');
  check('mana value 5, no poison: stays', ex(5, 0) === 'battlefield');
  check('mana value 5, three poison counters: exiled', ex(5, 3) === 'exile');
  check('mana value 5, two poison counters: stays', ex(5, 2) === 'battlefield');

  const gf = comp("Return target Vehicle card from your graveyard to the battlefield. It gains haste. Return it to its owner's hand at the beginning of your next end step.", 'Greasefang, Okiba Boss');
  check('Greasefang supported', gf.supported, JSON.stringify(gf));
  const t = base(); const veh = mk(t, 0, 'graveyard', SC('Wagon', 'Artifact — Vehicle', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, gf.effects, { sourceId: null, [gf.requirements[0].bind]: veh.instanceId });
  check('the Vehicle is on the battlefield', locateCardInGame(t.game, veh.instanceId)?.zone === 'battlefield');
  const fired = queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('the end step fires the delayed return', fired.length === 1, String(fired.length));
  if (fired[0]) resolveTrigger(t.game, fired[0]);
  check('and it goes back to its owner\'s hand', locateCardInGame(t.game, veh.instanceId)?.zone === 'hand');
}

section('Shaile, Political Triumph, Wisecrack, Back for More');
{
  const sh = comp('Put a +1/+1 counter on each creature that entered the battlefield under your control this turn.', 'Shaile');
  const t = base(); const fresh = bear(t, 0, 'Fresh'); fresh.enteredTurn = t.game.turnNumber; const old = bear(t, 0, 'Old'); const theirs = bear(t, 1, 'Theirs'); theirs.enteredTurn = t.game.turnNumber;
  applyEffects(t.game, t.P(0).playerId, sh.effects, { sourceId: null });
  check('Shaile: only my creature that entered this turn', sh.supported && ctr(fresh) === 1 && ctr(old) === 0 && ctr(theirs) === 0);

  const pt = comp('Sacrifice it, draw a card, and put a +1/+1 counter on each creature you control.', 'Political Triumph');
  const t2 = base(); const ench = mk(t2, 0, 'battlefield', SC('Political Triumph', 'Enchantment')); const c1 = bear(t2, 0, 'C1'); const h0 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, pt.effects, { sourceId: ench.instanceId });
  check('Triumph: sacrificed, drew, counter on each creature', locateCardInGame(t2.game, ench.instanceId)?.zone === 'graveyard' && t2.P(0).deck.hand.length === h0 + 1 && ctr(c1) === 1, `${locateCardInGame(t2.game, ench.instanceId)?.zone} ${ctr(c1)}`);

  const wc = comp("Target creature deals damage equal to its power to itself. If that creature is attacking, Wisecrack deals 2 damage to that creature's controller.", 'Wisecrack');
  check('Wisecrack supported', wc.supported && wc.requirements.length === 1, JSON.stringify(wc));
  const t3 = base(); t3.P(1).life = 30; const big = bear(t3, 1, 'Big', { p: 3, t: 5 });
  applyEffects(t3.game, t3.P(0).playerId, wc.effects, { sourceId: null, [wc.requirements[0].bind]: big.instanceId });
  check('not attacking: 3 damage to itself, no 2 to its controller', Number(big.damageMarked || 0) === 3 && t3.P(1).life === 30, `${big.damageMarked} ${t3.P(1).life}`);
  const t4 = base(); t4.P(1).life = 30; const big2 = bear(t4, 1, 'Big', { p: 3, t: 5 });
  t4.game.combatState = { attackers: [{ playerId: t4.P(1).playerId, instanceId: big2.instanceId, defenderId: t4.P(0).playerId }] };
  applyEffects(t4.game, t4.P(0).playerId, wc.effects, { sourceId: null, [wc.requirements[0].bind]: big2.instanceId });
  check('attacking and surviving: also 2 to its controller', Number(big2.damageMarked || 0) === 3 && t4.P(1).life === 28, `${big2.damageMarked} ${t4.P(1).life}`);

  const bf = comp("Return target creature card from your graveyard to the battlefield. When you do, it fights up to one target creature you don't control.", 'Back for More');
  check('Back for More supported', bf.supported && bf.requirements.length === 2, JSON.stringify(bf));
  const t5 = base(); const dead = mk(t5, 0, 'graveyard', SC('Dead', 'Creature — Elf', '', { p: 3, t: 3 })); const foe = bear(t5, 1, 'Foe', { t: 5 });
  applyEffects(t5.game, t5.P(0).playerId, bf.effects, { sourceId: null, [bf.requirements[0].bind]: dead.instanceId, [bf.requirements[1].bind]: foe.instanceId });
  check('returned and fought: 3 to the foe, 2 back', locateCardInGame(t5.game, dead.instanceId)?.zone === 'battlefield' && Number(foe.damageMarked || 0) === 3 && Number(dead.damageMarked || 0) === 2, `${foe.damageMarked} ${dead.damageMarked}`);
  const t6 = base(); const dead6 = mk(t6, 0, 'graveyard', SC('Dead', 'Creature — Elf', '', { p: 3, t: 3 })); const foe6 = bear(t6, 1, 'Foe', { t: 5 });
  applyEffects(t6.game, t6.P(0).playerId, bf.effects, { sourceId: null, [bf.requirements[0].bind]: dead6.instanceId, [bf.requirements[1].bind]: null });
  check('no fight target: it still returns, nobody fights', locateCardInGame(t6.game, dead6.instanceId)?.zone === 'battlefield' && !Number(foe6.damageMarked || 0));
}

section('Avengers Assemble!: attacked with a Hero, or a Hero entered, this turn');
{
  const txt = 'If you attacked with a Hero this turn or a Hero entered the battlefield under your control this turn, draw a card.';
  const r = comp(txt, 'Avengers Assemble!');
  check('supported', r.supported && r.effects[0]?.test === 'b136C-attacked', JSON.stringify(r.effects[0]));
  const draws = (setup) => { const t = base(); setup(t); const h0 = t.P(0).deck.hand.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return t.P(0).deck.hand.length - h0; };
  const hero = t => mk(t, 0, 'battlefield', SC('Hero Guy', 'Creature — Human Hero', '', { p: 2, t: 2 }));
  const atk = (t, c, pid) => queueTriggers(t.game, { type: 'attacks', sourceId: c.instanceId, controllerId: pid || t.P(0).playerId, defenderId: t.P(1).playerId });
  check('a Hero attacked: draw', draws(t => { const h = hero(t); atk(t, h); }) === 1);
  check('a Hero attacked and then died: still draw', draws(t => { const h = hero(t); atk(t, h); t.edit({ kind: 'move', instanceId: h.instanceId, to: 'graveyard' }); }) === 1);
  check('a non-Hero attacked: no draw', draws(t => { const b = bear(t, 0); atk(t, b); }) === 0);
  check('a Hero entered: draw', draws(t => { const h = hero(t); queueTriggers(t.game, { type: 'enters-battlefield', sourceId: h.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Human Hero' }); }) === 1);
  check("an opponent's Hero attacking: no draw", draws(t => { const h = mk(t, 1, 'battlefield', SC('Their Hero', 'Creature — Human Hero', '', { p: 2, t: 2 })); atk(t, h, t.P(1).playerId); }) === 0);
  check('nothing happened: no draw', draws(() => {}) === 0);
}

section('Tivash: pay X life (X = life gained this turn) for an X/X Demon');
{
  const txt = 'If you gained life this turn, you may pay X life, where X is the amount of life you gained this turn. If you do, create an X/X black Demon creature token with flying.';
  const r = comp(txt, 'Tivash, Gloom Summoner');
  const yn = r.requirements.find(q => q.kind === 'yes-no');
  check('supported with a yes/no', r.supported && yn, JSON.stringify(r));
  const demons = t => t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Demon');
  const go = (gained, ans) => { const t = base(); t.P(0).life = 40; if (gained) t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: gained } }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn.bind]: ans }); return { t, d: demons(t) }; };
  let o = go(4, true); const d0 = o.d[0], def = d0 && o.t.game.cardDefinitions[d0.definitionId];
  check('gained 4, pays: one 4/4 flyer and 4 life lost', o.d.length === 1 && Number(def.power) === 4 && Number(def.toughness) === 4 && o.t.P(0).life === 36 && /flying/i.test(JSON.stringify(def.keywords || def.oracleText || '')), JSON.stringify({ n: o.d.length, p: def?.power, life: o.t.P(0).life, k: def?.keywords }));
  o = go(4, false); check('declined: no token, no life lost', o.d.length === 0 && o.t.P(0).life === 40);
  o = go(0, true); check('gained nothing: no token, no life lost', o.d.length === 0 && o.t.P(0).life === 40);
}

done();
