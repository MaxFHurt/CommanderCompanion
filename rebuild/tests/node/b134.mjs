// Phase 14 batch 11, agent A (rules long tail, effects-b121A.js): combat prevention by / to a set of creatures (Galadhrim Ambush,
// Hunter's Ambush, Encircling Fissure, Loyal Unicorn), Render Silent, Sudden Storm, base power and toughness for a side
// (Flatline, Biomass Mutation, Mass Diminish, The Meep), Ascend from Avernus, Vexing Shusher, Counterflux, Anzrag, Liliana,
// Sawtooth Ogre. Each wording is played through the real engine, with a negative case where it matters.   node tests/node/b134.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, resolveCombat } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b134-def-${++uid}`;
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
const PID = (t, i = 0) => t.P(i).playerId;
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, ...bindings }); return r; };
const def = (t, c) => definitionFor(t.game, c);
// P2 (seat 1) attacks P1 (seat 0) with the given creatures, unblocked, and combat damage is dealt.
function combat(t, attackers, blocks = [], att = 1, dfd = 0) {
  t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, playerId: PID(t, att), defenderId: PID(t, dfd), targetId: null })), blocks: blocks.length ? { [PID(t, dfd)]: { confirmed: true, assignments: blocks.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) } } : {} };
  t.game.activePlayerId = PID(t, att);
  for (const a of attackers) a.attacking = PID(t, dfd);
  return resolveCombat(t.game, { attackerPlayerId: PID(t, att) });
}
const lifeLost = (t, i) => 40 - t.P(i).life;

section('Prevent all combat damage by non-Elf / nongreen / a target opponent\'s creatures');
{ // Galadhrim Ambush: only Elves still deal combat damage
  const r = comp('Prevent all combat damage that would be dealt this turn by non-Elf creatures.', 'Galadhrim Ambush');
  check('Galadhrim Ambush reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b121A-prevent-combat', JSON.stringify(r));
  const t = base();
  const elf = mk(t, 1, 'battlefield', SC('Elf', 'Creature — Elf Warrior', '', { p: 3, t: 3 })), gob = mk(t, 1, 'battlefield', SC('Gob', 'Creature — Goblin', '', { p: 4, t: 4 }));
  const ling = mk(t, 1, 'battlefield', SC('Ling', 'Creature — Shapeshifter', 'Changeling', { p: 5, t: 5, keywords: ['Changeling'] }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  combat(t, [elf, gob, ling]);
  check('the Elf and the changeling deal damage, the Goblin does not', lifeLost(t, 0) === 8, String(lifeLost(t, 0)));
  const t2 = base();
  const gob2 = mk(t2, 1, 'battlefield', SC('Gob', 'Creature — Goblin', '', { p: 4, t: 4 }));
  combat(t2, [gob2]);
  check('without the spell the Goblin hits for 4', lifeLost(t2, 0) === 4);
  // a blocker that is not an Elf deals no combat damage either; the damage the attacker deals to it still happens
  const t3 = base();
  const elf3 = mk(t3, 1, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 3, t: 3 })), wall = mk(t3, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 2 })), bear = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t3.game, PID(t3, 0), r.effects, { sourceId: null });
  combat(t3, [elf3], [[elf3, bear]]);
  check('a blocking Bear deals no damage to the Elf; the Elf still kills the Bear', Number(elf3.damageMarked || 0) === 0 && t3.P(0).deck.graveyard.some(c => c.instanceId === bear.instanceId));
}
{ // Hunter's Ambush: nongreen creatures
  const r = comp('Prevent all combat damage that would be dealt by nongreen creatures this turn.', "Hunter's Ambush");
  check("Hunter's Ambush reads", r.supported && r.effects[0].notColor?.[0] === 'G', JSON.stringify(r.effects));
  const t = base();
  const g = mk(t, 1, 'battlefield', SC('Green', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] })), rr = mk(t, 1, 'battlefield', SC('Red', 'Creature — Goblin', '', { p: 3, t: 3, colors: ['R'] })), gr = mk(t, 1, 'battlefield', SC('Gruul', 'Creature — Beast', '', { p: 5, t: 5, colors: ['R', 'G'] })), cl = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 7, t: 7 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  combat(t, [g, rr, gr, cl]);
  check('green and the red-green creature hit (2+5), red and colorless do not', lifeLost(t, 0) === 7, String(lifeLost(t, 0)));
}
{ // Encircling Fissure: creatures target opponent controls (a different opponent's creatures still deal damage)
  const r = comp('Prevent all combat damage that would be dealt this turn by creatures target opponent controls.', 'Encircling Fissure');
  check('Encircling Fissure reads with a target opponent', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent', JSON.stringify(r.requirements));
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 2, 'battlefield', SC('B', 'Creature — Bear', '', { p: 4, t: 4 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  t.game.combatState = { attackers: [a, b].map((c, i) => ({ instanceId: c.instanceId, playerId: PID(t, i + 1), defenderId: PID(t, 0), targetId: null })), blocks: {} };
  resolveCombat(t.game, { attackerPlayerId: PID(t, 1) });
  check('only the targeted opponent\'s creature is stopped (4 damage, not 7)', lifeLost(t, 0) === 4, String(lifeLost(t, 0)));
}
{ // Loyal Unicorn: prevent combat damage dealt to creatures you control (players are still hurt)
  const r = comp('prevent all combat damage that would be dealt to creatures you control this turn.', 'Loyal Unicorn');
  check('Loyal Unicorn reads', r.supported && r.effects[0].dir === 'to', JSON.stringify(r.effects));
  const t = base();
  const att = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 5, t: 5 })), att2 = mk(t, 1, 'battlefield', SC('Imp', 'Creature — Imp', '', { p: 2, t: 2 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  combat(t, [att, att2], [[att, bear]]);
  check('the blocking Bear survives', t.P(0).deck.battlefield.some(c => c.instanceId === bear.instanceId) && !Number(bear.damageMarked || 0));
  check('the unblocked Imp still hurts its player', lifeLost(t, 0) === 2, String(lifeLost(t, 0)));
  check('the Bear still deals its damage to the Ogre', Number(att.damageMarked || 0) === 2, String(att.damageMarked));
  // the other player's creatures are not covered: P1 (the attacker) gets no protection
  const t2 = base();
  const mine = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Ogre', '', { p: 5, t: 5 })), theirs = mk(t2, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null });
  combat(t2, [mine], [[mine, theirs]], 0, 1);
  check('creatures of the other player still take combat damage', t2.P(1).deck.graveyard.some(c => c.instanceId === theirs.instanceId));
  // the whole card compiles
  const full = analyzeDefinitionSupport(scryfallToDefinition(SC('Loyal Unicorn', 'Creature — Unicorn', 'Vigilance\nLieutenant — At the beginning of combat on your turn, if you control your commander, prevent all combat damage that would be dealt to creatures you control this turn. Other creatures you control gain vigilance until end of turn.', { p: 3, t: 3 })));
  check('the Lieutenant trigger is automatic', full.triggers.every(x => x.supported), JSON.stringify(full.unsupported));
}
{ // the entry is only for this turn
  const t = base();
  const r = comp('Prevent all combat damage that would be dealt this turn by non-Elf creatures.');
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  t.game.turnNumber += 1;
  const gob = mk(t, 1, 'battlefield', SC('Gob', 'Creature — Goblin', '', { p: 4, t: 4 }));
  combat(t, [gob]);
  check('next turn the prevention is gone', lifeLost(t, 0) === 4);
}
{ // a subtype that is not a creature type is not read
  check('"non-Zorb" creatures stays by hand', !comp('Prevent all combat damage that would be dealt this turn by non-Zorb creatures.').supported);
  check('"creatures other than Werewolves" stays by hand', !comp('Prevent all combat damage that would be dealt this turn by creatures other than Werewolves and Wolves.').supported);
}

section('Render Silent / Vexing Shusher / Counterflux');
function stackSpell(t, who, scry) { const c = mk(t, who, 'hand', scry); const obj = { id: `st${++uid}`, kind: 'spell', card: c, controllerId: PID(t, who), label: scry.name }; t.P(who).deck.hand.splice(t.P(who).deck.hand.indexOf(c), 1); t.game.stack = [...(t.game.stack || []), obj]; return obj; }
{
  const r = comp("Counter target spell. Its controller can't cast spells this turn.", 'Render Silent');
  check('Render Silent reads: remember controller, counter, lock', r.supported && r.effects.map(e => e.kind).join() === 'remember-controller,counter-spell,b112-no-spells', r.effects.map(e => e.kind).join());
  const t = base(); const obj = stackSpell(t, 1, SC('Bolt', 'Instant', 'Deal 3.'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: obj.id });
  check('the spell is countered', !(t.game.stack || []).length && t.P(1).deck.graveyard.some(c => c.instanceId === obj.card.instanceId));
  const lock = (t.game.castLocks || []).find(l => l.turn === t.game.turnNumber);
  check("its controller (not the caster) can't cast spells this turn", lock && lock.playerIds.length === 1 && lock.playerIds[0] === PID(t, 1), JSON.stringify(lock));
  // an uncounterable spell is not countered, but the lock is still applied to its controller (the text says so)
}
{
  const r = comp('Target spell can\'t be countered.', 'Vexing Shusher');
  check('Vexing Shusher reads', r.supported && r.requirements[0].kind === 'stack-target', JSON.stringify(r));
  const t = base(); const obj = stackSpell(t, 0, SC('Mana Leak', 'Instant', 'Counter target spell unless its controller pays {3}.'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: obj.id });
  check('the spell is marked uncounterable', obj.cantBeCountered === true);
  const ctr = comp('Counter target spell.');
  applyEffects(t.game, PID(t, 1), ctr.effects, { sourceId: null, [ctr.requirements[0].bind]: obj.id });
  check('…and a counterspell does nothing to it', (t.game.stack || []).includes(obj));
}
{
  const r = comp("Counter target spell you don't control.", 'Counterflux');
  check("Counterflux reads: target spell you don't control", r.supported && r.requirements[0].notYours === true && r.effects[0].kind === 'counter-spell', JSON.stringify(r));
}

section('Tap up to two target creatures + they don\'t untap (Sudden Storm)');
{
  const r = comp("Tap up to two target creatures. Those creatures don't untap during their controllers' next untap steps. Scry 1.", 'Sudden Storm');
  check('Sudden Storm reads', r.supported && r.effects.map(e => e.kind).join() === 'tap-many,b121A-skip-untap,scry', r.effects.map(e => e.kind).join());
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const lock = x => (x.temporaryEffects || []).some(e => e.kind === 'skip-next-untap');
  check('both targets are tapped and will skip their next untap', a.tapped && b.tapped && lock(a) && lock(b));
  check('an untargeted creature is untouched', !c.tapped && !lock(c));
  const t2 = base(); const d = mk(t2, 1, 'battlefield', SC('D', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: [] });
  check('with no targets nothing is locked', !lock(d) && !d.tapped);
  check('a lone "Those creatures don\'t untap" after something else stays by hand', !comp("Draw a card. Those creatures don't untap during their controllers' next untap steps.").supported);
}

section('Base power and toughness for a side');
{
  const r = comp('Creatures your opponents control have base power and toughness 0/1 until end of turn.', 'Flatline');
  check('Flatline reads', r.supported && r.effects[0].scope === 'opponents', JSON.stringify(r.effects));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 4, t: 4 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 })), land = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', ''));
  theirs.counters = { '+1/+1': 2 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check("an opponent's creature is 0/1 plus its counters (2/3)", effectivePower(theirs, def(t, theirs), t.game) === 2 && effectiveToughness(theirs, def(t, theirs), t.game) === 3, `${effectivePower(theirs, def(t, theirs), t.game)}/${effectiveToughness(theirs, def(t, theirs), t.game)}`);
  check('my own creature is unchanged', effectivePower(mine, def(t, mine), t.game) === 4);
  check('a noncreature permanent is not touched', !(land.temporaryEffects || []).length);
  const b = mk(t, 1, 'battlefield', SC('Late', 'Creature — Bear', '', { p: 6, t: 6 }));
  check('a creature that arrives later keeps its own numbers', effectivePower(b, def(t, b), t.game) === 6);
}
{
  const r = comp('Creatures you control have base power and toughness X/X until end of turn.', 'Biomass Mutation');
  check('Biomass Mutation reads with X', r.supported && r.requirements.some(q => q.bind === 'X'), JSON.stringify(r));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, X: 3 });
  check('X=3: my creature is 3/3, theirs is unchanged', effectivePower(mine, def(t, mine), t.game) === 3 && effectiveToughness(mine, def(t, mine), t.game) === 3 && effectivePower(theirs, def(t, theirs), t.game) === 5);
}
{
  const r = comp('Until your next turn, creatures target player controls have base power and toughness 1/1.', 'Mass Diminish');
  check('Mass Diminish reads with a target player', r.supported && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 4, t: 4 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 5, t: 5 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('the target player\'s creature is 1/1, mine is not', effectivePower(theirs, def(t, theirs), t.game) === 1 && effectivePower(mine, def(t, mine), t.game) === 4);
  check('it lasts until my next turn, not end of turn', (theirs.temporaryEffects || []).some(e => e.kind === 'animate' && e.expires === `turn-start:${PID(t, 0)}`), JSON.stringify(theirs.temporaryEffects));
}
{ // The Meep: sacrifice another creature, then creatures you control get base P/T X/X (X = its mana value)
  const full = analyzeDefinitionSupport(scryfallToDefinition(SC('The Meep', 'Legendary Creature — Alien', 'Ward—Pay 3 life.\nWhenever The Meep attacks, you may sacrifice another creature. If you do, creatures you control have base power and toughness X/X until end of turn, where X is the sacrificed creature\'s mana value.', { p: 2, t: 2 })));
  check('The Meep reads', full.triggers.every(x => x.supported), JSON.stringify(full.unsupported));
  const r = comp("You may sacrifice another creature. If you do, creatures you control have base power and toughness X/X until end of turn, where X is the sacrificed creature's mana value.", 'The Meep');
  const t = base();
  const meep = mk(t, 0, 'battlefield', SC('The Meep', 'Legendary Creature — Alien', '', { p: 2, t: 2 })), fodder = mk(t, 0, 'battlefield', SC('Fodder', 'Creature — Bear', '', { p: 1, t: 1, mv: 4 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: meep.instanceId, mayDo0: true, cards0: [fodder.instanceId] });
  const sacked = t.P(0).deck.graveyard.some(c => c.instanceId === fodder.instanceId);
  check('the sacrificed creature (mana value 4) sets X: The Meep is 4/4', sacked && effectivePower(meep, def(t, meep), t.game) === 4, `${sacked} ${effectivePower(meep, def(t, meep), t.game)} ${JSON.stringify(r.requirements)}`);
}

section('Ascend from Avernus');
{
  const r = comp('Return all creature and planeswalker cards with mana value X or less from your graveyard to the battlefield. Exile Ascend from Avernus.', 'Ascend from Avernus');
  check('Ascend reads with X', r.supported && r.effects[0].kind === 'b121A-gy-return-all' && r.effects[1].kind === 'exile-self', JSON.stringify(r.effects.map(e => e.kind)));
  const t = base();
  const a = mk(t, 0, 'graveyard', SC('Two', 'Creature — Bear', '', { p: 2, t: 2, mv: 2 })), b = mk(t, 0, 'graveyard', SC('Walker', 'Legendary Planeswalker — Foo', '', { mv: 3 })), c = mk(t, 0, 'graveyard', SC('Five', 'Creature — Giant', '', { p: 5, t: 5, mv: 5 })), d = mk(t, 0, 'graveyard', SC('Land', 'Land', '')), e = mk(t, 0, 'graveyard', SC('Zap', 'Instant', '', { mv: 1 }));
  const theirs = mk(t, 1, 'graveyard', SC('Theirs', 'Creature — Bear', '', { p: 1, t: 1, mv: 1 }));
  const spell = mk(t, 0, 'battlefield', SC('Ascend from Avernus', 'Sorcery', ''));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: spell.instanceId, X: 3 });
  const on = x => t.P(0).deck.battlefield.some(y => y.instanceId === x.instanceId);
  check('X=3: the 2-drop creature and the 3-mana planeswalker return', on(a) && on(b));
  check('…the 5-drop, the land and the instant stay', !on(c) && !on(d) && !on(e) && t.P(0).deck.graveyard.some(x => x.instanceId === c.instanceId));
  check("…and another player's graveyard is left alone", t.P(1).deck.graveyard.some(x => x.instanceId === theirs.instanceId));
  const t2 = base(); const z = mk(t2, 0, 'graveyard', SC('Zero', 'Creature — Bear', '', { p: 1, t: 1, mv: 0 })), o = mk(t2, 0, 'graveyard', SC('One', 'Creature — Bear', '', { p: 1, t: 1, mv: 1 }));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, X: 0 });
  check('X=0: only the mana value 0 creature returns', t2.P(0).deck.battlefield.some(y => y.instanceId === z.instanceId) && !t2.P(0).deck.battlefield.some(y => y.instanceId === o.instanceId));
}

section('Anzrag / Liliana / Sawtooth Ogre');
{
  const r = comp('Anzrag must be blocked each combat this turn if able.', 'Anzrag, the Quake-Mole');
  check('Anzrag: must be blocked this turn', r.supported && r.effects[0].fx?.kind === 'must-be-blocked', JSON.stringify(r.effects));
  check('another creature name is not Anzrag itself', !comp('Foo must be blocked each combat this turn if able.', 'Anzrag, the Quake-Mole').supported);
}
{
  const r = comp('Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types.', "Liliana, Death's Majesty");
  check('Liliana reads', r.supported, JSON.stringify(r));
  const t = base();
  const dead = mk(t, 0, 'graveyard', SC('Dead Elf', 'Creature — Elf Druid', '', { p: 1, t: 1, colors: ['G'] })), other = mk(t, 0, 'graveyard', SC('Other', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] }));
  const bound = r.requirements[0].bind;
  const nts = applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [bound]: dead.instanceId }); if (process.env.DBG) console.log(nts);
  const d = t.P(0).deck.battlefield.find(c => c.instanceId === dead.instanceId);
  const df = d && require_def(t, d);
  if (process.env.DBG) console.log(JSON.stringify(d?.temporaryEffects), JSON.stringify(t.P(0).deck.battlefield.map(c => [c.instanceId, c.temporaryEffects])));
  check('the returned creature is a black Zombie as well as an Elf Druid and green', !!d && /Zombie/.test(df.typeLine) && /Elf/.test(df.typeLine) && df.colors.includes('B') && df.colors.includes('G'), JSON.stringify(df && [df.typeLine, df.colors]));
  check('another graveyard card is not changed', t.P(0).deck.graveyard.some(c => c.instanceId === other.instanceId));
}
function require_def(t, c) { return definitionFor(t.game, c); }
{ // Sawtooth Ogre: blocks or becomes blocked: 1 damage to that creature at end of combat (not right away)
  const text = 'Whenever this creature blocks or becomes blocked by a creature, this creature deals 1 damage to that creature at end of combat.';
  const full = analyzeDefinitionSupport(scryfallToDefinition(SC('Sawtooth Ogre', 'Creature — Ogre', text, { p: 3, t: 3 })));
  check('Sawtooth Ogre is automatic', full.triggers.length === 1 && full.triggers.every(x => x.supported), JSON.stringify(full.unsupported));
  for (const ogreBlocks of [false, true]) {
    const t = base();
    const ogre = mk(t, ogreBlocks ? 1 : 0, 'battlefield', SC('Sawtooth Ogre', 'Creature — Ogre', text, { p: 3, t: 3 }));
    const other = mk(t, ogreBlocks ? 0 : 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 4 }));
    const attacker = ogreBlocks ? other : ogre, blocker = ogreBlocks ? ogre : other;
    const rows = queueTriggers(t.game, { type: 'blocks', blockerId: blocker.instanceId, attackerId: attacker.instanceId, sourceId: blocker.instanceId, controllerId: blocker.controllerId || PID(t, ogreBlocks ? 1 : 0) });
    const mine = (t.game.pendingTriggers || []).filter(x => x.sourceId === ogre.instanceId);
    check(`${ogreBlocks ? 'blocks' : 'becomes blocked'}: the trigger fires once`, mine.length === 1, String(mine.length));
    if (mine.length !== 1) continue;
    const b = triggerBindings(t.game, mine[0]);
    check('"that creature" is the other creature', b.thatCard === other.instanceId, `${b.thatCard}`);
    const r = comp('this creature deals 1 damage to that creature at end of combat.', 'Sawtooth Ogre');
    applyEffects(t.game, PID(t, ogreBlocks ? 1 : 0), r.effects, { ...b });
    check('nothing is dealt yet', !Number(other.damageMarked || 0));
    t.game.pendingTriggers = [];
    const due = queueTriggers(t.game, { type: 'end-combat', playerId: PID(t, 0) });
    check('a delayed trigger comes due at end of combat', due.length === 1, String(due.length));
    if (due.length === 1) { applyEffects(t.game, PID(t, ogreBlocks ? 1 : 0), due[0].compiled.effects, { sourceId: ogre.instanceId }); check('…and deals 1 damage to the other creature only', Number(other.damageMarked || 0) === 1 && !Number(ogre.damageMarked || 0), `${other.damageMarked}/${ogre.damageMarked}`); }
  }
}
done();
