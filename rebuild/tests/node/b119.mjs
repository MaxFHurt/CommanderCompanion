// Phase 14 batch 6, agent A: new one-sentence wordings played through the engine (effects-b116A.js).   node tests/node/b119.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(19);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';
import { validateBlock } from '../../src/engine/rules.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `a${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b119-def-${++uid}`;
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
const bear = (t, i, name = 'Bear', p = 2, th = 2) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p, t: th }));
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); return analyzeDefinitionSupport(/Instant|Sorcery/i.test(d.typeLine || '') ? { ...d, oracleText: castText(d.oracleText) } : d).fullyAutomated; };
const run = (t, text, bindings = {}, who = 0, name) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const mana = (t, i) => ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + Number(t.P(i).mana?.available?.[c] || 0), 0);
const G = (t, i) => Number(t.P(i).mana?.available?.G || 0);

section('"that player adds {G}{G}": the player the trigger names (Magus of the Vineyard, Tangleroot)');
{
  const t = base(), magus = bear(t, 0, 'Magus');
  const r = comp('that player adds {G}{G}.');
  check('compiles', r.supported, JSON.stringify(r));
  const b = triggerBindings(t.game, { sourceId: magus.instanceId, event: { type: 'precombat-main-start', playerId: t.P(1).playerId, controllerId: t.P(1).playerId } });
  const g0 = G(t, 1), g00 = G(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check("the active opponent gets the mana", G(t, 1) === g0 + 2, `${g0} -> ${G(t, 1)}`);
  check('its controller gets none', G(t, 0) === g00, `${g00} -> ${G(t, 0)}`);
  check('Magus of the Vineyard is automatic', auto('Magus of the Vineyard', 'Creature — Human Wizard', "At the beginning of each player's first main phase, that player adds {G}{G}.", { p: 1, t: 1 }));
  check('Tangleroot is automatic', auto('Tangleroot', 'Artifact', 'Whenever a player casts a creature spell, that player adds {G}.'));
  check('two colours are both added', comp('that player adds {R}{G}.').effects.length === 2);
}

section('"that player discards their hand" / "draws two additional cards" (Curse of Obsession)');
{
  const t = base(); bear(t, 0, 'Curse');
  const h1 = t.P(1).deck.hand.length;
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC('Spare', 'Sorcery'));
  const b = { sourceId: null, eventPlayer: t.P(1).playerId };
  const hand0 = t.P(0).deck.hand.length;
  run(t, 'that player discards their hand.', b);
  check('that player (not the curse controller) discards the hand', t.P(1).deck.hand.length === 0 && t.P(0).deck.hand.length === hand0, `${t.P(1).deck.hand.length} / ${t.P(0).deck.hand.length}`);
  const l1 = t.P(1).deck.remainingLibrary.length;
  run(t, 'that player draws two additional cards.', b);
  check('that player draws two', t.P(1).deck.hand.length === 2 && t.P(0).deck.hand.length === hand0, `${t.P(1).deck.hand.length}`);
  check('the draw-step line compiles', comp('that player draws two additional cards.').supported && comp('that player discards their hand.').supported);
}

section('Raid Bombardment: damage to what THAT creature attacks');
{
  const t = base(), raid = mk(t, 0, 'battlefield', SC('Raid', 'Enchantment')), att = bear(t, 0, 'Small', 1, 1), pw = mk(t, 1, 'battlefield', SC('Walker', 'Planeswalker — Test'));
  pw.counters = { loyalty: 5 };
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: pw.instanceId }], blocks: {} };
  const b = triggerBindings(t.game, { sourceId: raid.instanceId, event: { type: 'attacks', sourceId: att.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: pw.instanceId } });
  const life = t.P(1).life;
  run(t, 'this enchantment deals 1 damage to the player or planeswalker that creature is attacking.', b);
  check('an attacked planeswalker takes the damage', Number(pw.counters.loyalty) === 4 && t.P(1).life === life, `${pw.counters.loyalty} / ${t.P(1).life}`);
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], blocks: {} };
  run(t, 'this enchantment deals 1 damage to the player or planeswalker that creature is attacking.', b);
  check('an attacked player loses life', t.P(1).life === life - 1, `${life} -> ${t.P(1).life}`);
  t.game.combatState = { attackers: [], blocks: {} };
  const l2 = t.P(1).life; run(t, 'this enchantment deals 1 damage to the player or planeswalker that creature is attacking.', b);
  check('no longer attacking: nothing happens', t.P(1).life === l2 && t.P(0).life === 40);
  check('Raid Bombardment is automatic', auto('Raid Bombardment', 'Enchantment', 'Whenever a creature you control with power 2 or less attacks, this enchantment deals 1 damage to the player or planeswalker that creature is attacking.'));
}

section('"Double SELF\'s power and toughness until end of turn" (Targ Nar, Reckless Amplimancer)');
{
  const t = base(), gnoll = bear(t, 0, 'Targ Nar, Demon-Fang Gnoll', 3, 4);
  gnoll.counters = { '+1/+1': 1 };
  const def = t.game.cardDefinitions[gnoll.definitionId];
  const r = run(t, "Double Targ Nar's power and toughness until end of turn.", { sourceId: gnoll.instanceId }, 0, 'Targ Nar, Demon-Fang Gnoll');
  check('supported', r.supported);
  check('4/5 becomes 8/10', effectivePower(gnoll, def, t.game) === 8, String(effectivePower(gnoll, def, t.game)));
  check('another creature\'s name is not read as itself', !comp("Double Someone Else's power and toughness until end of turn.", 'Targ Nar, Demon-Fang Gnoll').supported);
  check('Reckless Amplimancer is automatic', auto('Reckless Amplimancer', 'Creature — Elf Druid', '{4}{G}: Double this creature\'s power and toughness until end of turn.', { p: 2, t: 2 }));
}

section('"Its controller sacrifices it at the beginning of the next end step" (Celestial Sword)');
{
  const r = comp('Target creature you control gets +3/+3 until end of turn. Its controller sacrifices it at the beginning of the next end step.');
  check('compiles with the pumped target', r.supported && r.effects.some(e => e.kind === 'delay' && e.effects[0].bind === 'target0'), JSON.stringify(r.effects));
  check('by itself (no creature given anything before) it stays by hand', !comp('Its controller sacrifices it at the beginning of the next end step.').supported);
  const t = base(), a = bear(t, 0, 'Pumped'), b2 = bear(t, 0, 'Other');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId });
  check('a delayed trigger is set', (t.game.delayedTriggers || []).length === 1);
  const dt = t.game.delayedTriggers[0];
  check('it names the pumped creature only', JSON.stringify(dt.effects).includes(a.instanceId) && !JSON.stringify(dt.effects).includes(b2.instanceId), JSON.stringify(dt.effects));
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: null });
  check('later the pumped creature is sacrificed, the other stays', !t.P(0).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === b2.instanceId));
  check('Celestial Sword is automatic', auto('Celestial Sword', 'Artifact', '{3}, {T}: Target creature you control gets +3/+3 until end of turn. Its controller sacrifices it at the beginning of the next end step.'));
}

section('"can\'t be blocked by creatures with power N or less this turn" (Cavern Stomper, Verdant Outrider)');
{
  const t = base(), att = bear(t, 0, 'Outrider', 2, 2), small = bear(t, 1, 'Small', 2, 2), big = bear(t, 1, 'Big', 3, 3);
  const r = run(t, "This creature can't be blocked by creatures with power 2 or less this turn.", { sourceId: att.instanceId });
  check('supported', r.supported);
  const v = b => validateBlock({ blocker: b, definition: t.game.cardDefinitions[b.definitionId], attackerDefinition: t.game.cardDefinitions[att.definitionId], attacker: att, game: t.game });
  check('power 2 cannot block', !v(small).legal);
  check('power 3 can block', v(big).legal, JSON.stringify(v(big)));
  small.temporaryEffects = [{ kind: 'pt', power: 1, toughness: 0, expires: 'cleanup' }];
  check('a pumped power 3 blocker can block', v(small).legal);
  check('Verdant Outrider is automatic', auto('Verdant Outrider', 'Creature — Human Knight', "{1}{G}: This creature can't be blocked by creatures with power 2 or less this turn.", { p: 2, t: 2 }));
}

section('"Target creature\'s owner shuffles it into their library" (Ominous Cemetery)');
{
  const t = base(), foe = bear(t, 1, 'Foe');
  const r = comp("Target creature's owner shuffles it into their library.");
  check('compiles with a creature target', r.supported && r.requirements[0]?.kind === 'target', JSON.stringify(r));
  const l = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: foe.instanceId });
  check('goes to its OWNER\'s library', !t.P(1).deck.battlefield.some(c => c.instanceId === foe.instanceId) && t.P(1).deck.remainingLibrary.length === l + 1);
}

section('Reinforce N: the keyword line is not part of the spell');
{
  const ew = 'Target creature gets +3/+3 until end of turn.\nReinforce 1—{1}{G} ({1}{G}, Discard this card: Put a +1/+1 counter on target creature.)';
  check('the numeric Reinforce line is dropped from what the spell resolves', castText(ew) === 'Target creature gets +3/+3 until end of turn.', JSON.stringify(castText(ew)));
  check('the rest still compiles', comp(castText(ew)).supported);
  check('Reinforce X is kept (stays by hand)', /Reinforce X/.test(castText('Creatures you control get +2/+2 until end of turn.\nReinforce X—{X}{W}{W} (x)')));
}

section('"sacrifice that permanent" on becoming unattached (Grafted Exoskeleton, Stitcher\'s Graft)');
{
  const t = base(), host = bear(t, 0, 'Host'), other = bear(t, 0, 'Other'), eq = mk(t, 0, 'battlefield', SC('Graft', 'Artifact — Equipment', ''));
  const b = triggerBindings(t.game, { sourceId: eq.instanceId, event: { type: 'unattached', sourceId: eq.instanceId, hostId: host.instanceId, attackerId: host.instanceId, controllerId: t.P(0).playerId } });
  const r = run(t, 'sacrifice that permanent.', b);
  check('compiles', r.supported);
  const on = id => t.P(0).deck.battlefield.some(c => c.instanceId === id);
  check('the old host is sacrificed, not the Equipment or others', !on(host.instanceId) && on(eq.instanceId) && on(other.instanceId));
  check('a sacrifice with no unattach trigger around it still compiles only as that wording', comp('Sacrifice that permanent.').supported);
}

section('"If a permanent dealt damage this way would die this turn, exile it instead" (Spikefield Hazard, Underworld Fires)');
{
  const t = base(), a = bear(t, 1, 'Small', 1, 1), big = bear(t, 1, 'Big', 5, 5);
  const r = run(t, 'Underworld Fires deals 1 damage to each creature and each planeswalker. If a permanent dealt damage this way would die this turn, exile it instead.', {}, 0, 'Underworld Fires');
  check('compiles with the exile rider on the damage', r.supported && r.effects[0].exileIfDies, JSON.stringify(r.effects));
  check('the 1/1 is exiled, not in the graveyard', t.P(1).deck.exile.some(c => c.instanceId === a.instanceId) && !t.P(1).deck.graveyard.some(c => c.instanceId === a.instanceId));
  check('the 5/5 survives (damage only)', t.P(1).deck.battlefield.some(c => c.instanceId === big.instanceId));
}

section('"counter that spell or ability" (Glyph Keeper): the object that targeted it');
{
  const t = base(), keeper = bear(t, 0, 'Keeper'), foe = bear(t, 1, 'Foe'), other = bear(t, 1, 'Other');
  t.game.stack = [
    { id: 'st1', kind: 'ability', controllerId: t.P(1).playerId, sourceId: foe.instanceId, effects: [], effectBindings: { target0: keeper.instanceId } },
    { id: 'st2', kind: 'ability', controllerId: t.P(1).playerId, sourceId: other.instanceId, effects: [], effectBindings: { target0: keeper.instanceId } },
    { id: 'st3', kind: 'ability', controllerId: t.P(1).playerId, sourceId: foe.instanceId, effects: [], effectBindings: { target0: other.instanceId } },
  ];
  const b = triggerBindings(t.game, { sourceId: keeper.instanceId, event: { type: 'becomes-target', firstThisTurn: true, sourceId: keeper.instanceId, controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, bySourceId: foe.instanceId, byKind: 'ability' } });
  const r = run(t, 'counter that spell or ability.', b);
  check('compiles', r.supported);
  check('only the ability from that source aimed at the Keeper is countered', t.game.stack.map(x => x.id).join() === 'st2,st3', t.game.stack.map(x => x.id).join());
  const t2 = base(); const k2 = bear(t2, 0, 'Keeper2'); t2.game.stack = [];
  run(t2, 'counter that spell or ability.', { sourceId: k2.instanceId, eventBySourceId: 'nobody', eventByKind: 'spell' });
  check('nothing on the stack: no error, nothing happens', t2.game.stack.length === 0);
  check('Glyph Keeper is automatic', auto('Glyph Keeper', 'Creature — Sphinx', 'Flying\nWhenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability.', { p: 4, t: 4 }));
}

section('"where X is the amount of life you gained this turn" (Fortifying Draught, Nightmare\'s Thirst)');
{
  const text = 'You gain 2 life. Target creature gets +X/+X until end of turn, where X is the amount of life you gained this turn.';
  const r = comp(text);
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(), c = bear(t, 0, 'Target', 2, 2), def = t.game.cardDefinitions[c.definitionId];
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 3 } };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, onEvent: e => queueTriggers(t.game, e) });   // the real resolution sends each event to the game (tallies)
  const gained = 2 + 3;   // 3 gained earlier this turn and the 2 this spell gives
  check('the creature gets +X/+X with X = everything gained this turn (earlier gains and this spell\'s)', effectivePower(c, def, t.game) === 2 + gained, `power ${effectivePower(c, def, t.game)}`);
  const t2 = base(), c2 = bear(t2, 0, 'Target', 5, 5), d2 = t2.game.cardDefinitions[c2.definitionId];
  applyEffects(t2.game, t2.P(0).playerId, comp('You gain 1 life. Target creature gets -X/-X until end of turn, where X is the amount of life you gained this turn.').effects, { sourceId: null, target0: c2.instanceId, onEvent: e => queueTriggers(t2.game, e) });
  check('Nightmare\'s Thirst: -1/-1 after gaining 1', effectivePower(c2, d2, t2.game) === 4, String(effectivePower(c2, d2, t2.game)));
  const t3 = base(), c3 = bear(t3, 0, 'Target', 2, 2);
  t3.game.gainedLifeTurn = { [t3.P(0).playerId]: { turn: t3.game.turnNumber - 1, n: 9 } };
  applyEffects(t3.game, t3.P(0).playerId, comp('Target creature gets +X/+X until end of turn, where X is the amount of life you gained this turn.').effects, { sourceId: null, target0: c3.instanceId });
  check('life gained on an earlier turn does not count', effectivePower(c3, t3.game.cardDefinitions[c3.definitionId], t3.game) === 2);
}

section('"It deals damage equal to the number of creatures you control to target creature" (Stadium Headliner)');
{
  const t = base(); bear(t, 0, 'A'); bear(t, 0, 'B'); const me = bear(t, 0, 'Headliner'), foe = bear(t, 1, 'Foe', 1, 9);
  const r = comp('It deals damage equal to the number of creatures you control to target creature.');
  check('compiles', r.supported, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, target0: foe.instanceId });
  check('3 creatures: 3 damage', Number(foe.damageMarked || 0) === 3, String(foe.damageMarked));
  check('"its power" stays a different reading', !/b116A/.test(JSON.stringify(comp('It deals damage equal to its power to target creature.').effects)));
}

section('"You gain life equal to the excess damage dealt this way" (Razor Rings)');
{
  const text = 'Razor Rings deals 4 damage to target attacking or blocking creature. You gain life equal to the excess damage dealt this way.';
  const r = comp(text, 'Razor Rings');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(), foe = bear(t, 1, 'Foe', 2, 3);
  const life = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: foe.instanceId });
  check('4 damage to a 3-toughness creature: 1 excess, gain 1', t.P(0).life === life + 1, `${life} -> ${t.P(0).life}`);
  const t2 = base(), big = bear(t2, 1, 'Big', 2, 6), l2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: big.instanceId });
  check('no excess: no life', t2.P(0).life === l2, `${l2} -> ${t2.P(0).life}`);
  check('with no damage before it, the sentence stays by hand', !comp('You gain life equal to the excess damage dealt this way.').supported);
}

section('graveyard triggers on instants and sorceries (Reach of Branches, Spit Flame): the line is a trigger, not part of the spell');
{
  const txt = 'Create a 2/5 green Treefolk Shaman creature token.\nWhenever a Forest you control enters, you may return this card from your graveyard to your hand.';
  const rs = comp(txt, 'Reach of Branches');
  check('the spell compiles to its token only (the graveyard line is a trigger, not a spell sentence)', rs.supported && rs.effects.length === 1 && rs.effects[0].kind === 'create-token', JSON.stringify(rs.effects));
  const trig = (name, text) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, 'Instant', text))).triggers;
  check('Spit Flame: the trigger is read (pay {R}, return)', trig('Spit Flame', 'Spit Flame deals 4 damage to target creature.\nWhenever a Dragon you control enters, you may pay {R}. If you do, return this card from your graveyard to your hand.').every(x => x.supported));
  check('a trigger the game cannot read still shows as unsupported (the card stays by hand)', trig('Rekindled Flame', 'Rekindled Flame deals 4 damage to any target.\nAt the beginning of your upkeep, if an opponent has no cards in hand, you may return this card from your graveyard to your hand.').some(x => !x.supported));
  const t = base(), reach = mk(t, 0, 'graveyard', SC('Reach of Branches', 'Tribal Instant — Treefolk', txt, { colors: ['G'] }));
  const forest = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const before = (t.game.pendingTriggers || []).length;
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: forest.instanceId, controllerId: t.P(0).playerId, definitionId: forest.definitionId, typeLine: 'Basic Land — Forest' });
  const mine = (t.game.pendingTriggers || []).filter(x => x.sourceId === reach.instanceId);
  check('entering a Forest queues the trigger from the graveyard', mine.length === 1, `${mine.length} (was ${before})`);
  const t2 = base(), reach2 = mk(t2, 0, 'hand', SC('Reach of Branches', 'Tribal Instant — Treefolk', txt, { colors: ['G'] })), f2 = mk(t2, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  queueTriggers(t2.game, { type: 'enters-battlefield', sourceId: f2.instanceId, controllerId: t2.P(0).playerId, definitionId: f2.definitionId, typeLine: 'Basic Land — Forest' });
  check('from the hand it does nothing', !(t2.game.pendingTriggers || []).some(x => x.sourceId === reach2.instanceId));
}

section('"When you cast this spell, copy it for each time you\'ve cast your commander" (Fury Storm, Echo Storm)');
{
  const text = 'When you cast this spell, copy it for each time you\'ve cast your commander from the command zone this game. You may choose new targets for the copies.\nCreate a token that\'s a copy of target artifact.';
  const t = base(), card = mk(t, 0, 'hand', SC('Echo Storm', 'Sorcery', text));
  const def = t.game.cardDefinitions[card.definitionId];
  const trs = castTriggers(t.game, t.P(0), card, def);
  check('the game reads it as a cast trigger of the spell', trs.length === 1 && /copy it for each time/.test(trs[0].effect), JSON.stringify(trs));
  const r = comp(trs[0].effect, 'Echo Storm');
  check('the trigger compiles', r.supported && r.effects.some(e => e.kind === 'b116A-copy-commander' && e.retarget), JSON.stringify(r));
  check('the spell part no longer carries the trigger sentence', comp(text, 'Echo Storm').effects.every(e => e.kind !== 'b116A-copy-commander'));
  const stackObj = { id: 'sp1', kind: 'spell', controllerId: t.P(0).playerId, card, effects: [], effectBindings: {} };
  t.P(0).commanders = [{ cardId: 'x', castCount: 2 }];
  t.game.stack = [stackObj];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: card.instanceId, eventStackId: 'sp1' });
  check('commander cast twice: two copies (plus the original)', t.game.stack.length === 3 && t.game.stack.filter(x => x.isCopy).length === 2, String(t.game.stack.length));
  const t2 = base(), c2 = mk(t2, 0, 'hand', SC('Echo Storm', 'Sorcery', text)); t2.P(0).commanders = [{ cardId: 'x', castCount: 0 }];
  t2.game.stack = [{ id: 'sp2', kind: 'spell', controllerId: t2.P(0).playerId, card: c2, effects: [], effectBindings: {} }];
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: c2.instanceId, eventStackId: 'sp2' });
  check('never cast from the command zone: no copies', t2.game.stack.length === 1);
}
done();
