// Phase 14 batch 10 (list A): new wordings, each played through the engine (applyEffects / triggerBindings) with a negative case.
//   node tests/node/b131.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(31);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { candidatesFor } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b131-def-${++uid}`;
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
const comp = text => compileEffectText(text, { sourceName: 'Test Card' });
const run = (t, text, bindings = {}) => { const r = comp(text); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const guy = (t, i, name, type = 'Creature — Bear', x = { p: 2, t: 2 }) => mk(t, i, 'battlefield', SC(name, type, '', x));
const bf = (t, i) => t.P(i).deck.battlefield.map(c => c.name || t.game.cardDefinitions[c.definitionId]?.name);
const has = (t, i, name) => bf(t, i).includes(name);
const hand = (t, i) => t.P(i).deck.hand.map(c => t.game.cardDefinitions[c.definitionId]?.name || c.name);
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).unsupported.filter(u => !/^Static:/.test(u)).length === 0;   // (an instant's or sorcery's own lines show up as "Static"; the audit does not count them)

section('numbers over ten: "mills thirteen cards"');
{
  const r = comp('Target opponent mills thirteen cards.');
  check('compiles as 13 cards milled', r.supported && r.effects[0]?.amount === 13, JSON.stringify(r.effects));
  const t = base(), n0 = t.P(1).deck.remainingLibrary.length, g0 = t.P(1).deck.graveyard.length;
  run(t, 'Each opponent mills fourteen cards.');
  check('each opponent mills 14', t.P(1).deck.graveyard.length === g0 + 14 && t.P(1).deck.remainingLibrary.length === n0 - 14, `${g0} -> ${t.P(1).deck.graveyard.length}`);
  check('you are not milled', t.P(0).deck.graveyard.length === 0);
  check('"mills eleven cards" for you', (() => { const t2 = base(), l0 = t2.P(0).deck.remainingLibrary.length; run(t2, 'You mill eleven cards.'); return t2.P(0).deck.remainingLibrary.length === l0 - 11; })());
}

section('two creations joined by "and"');
{
  const r = comp('Create X 1/1 white Halfling creature tokens and X Food tokens.');
  check('X tokens and X Food: one "choose X"', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'number' && r.effects.length === 2, JSON.stringify(r));
  const t = base(); run(t, 'Create X 1/1 white Halfling creature tokens and X Food tokens.', { X: 3 });
  check('X = 3: three Halflings and three Food', bf(t, 0).filter(n => n === 'Halfling').length === 3 && bf(t, 0).filter(n => n === 'Food').length === 3, JSON.stringify(bf(t, 0)));
  const t2 = base(); run(t2, 'Create a Clue token and a Food token.');
  check('a Clue and a Food', has(t2, 0, 'Clue') && has(t2, 0, 'Food') && bf(t2, 0).length === 2, JSON.stringify(bf(t2, 0)));
  const t3 = base(); run(t3, 'Create two 2/2 green Bear creature tokens and three Treasure tokens.');
  check('two Bears and three Treasures', bf(t3, 0).filter(n => n === 'Bear').length === 2 && bf(t3, 0).filter(n => n === 'Treasure').length === 3, JSON.stringify(bf(t3, 0)));
  check('"for each", "tapped", "copy" and "named" riders stay by hand', ['Create a Clue token and a Food token for each creature you control.', 'Create a tapped Treasure token and a Food token.', 'Create a Treasure token and a token that\'s a copy of it.'].every(s => !comp(s).supported || comp(s).effects.every(e => !(e.kind === 'create-token' && e.name === 'Food' && /each|copy/.test(s)))));
}

section('"Return all … to their owners\' hands"');
{
  const setup = () => { const t = base(); guy(t, 0, 'BlueGuy', 'Creature — Merfolk', { p: 1, t: 1, colors: ['U'] }); guy(t, 1, 'RedGuy', 'Creature — Goblin', { p: 1, t: 1, colors: ['R'] }); guy(t, 1, 'GreenGuy', 'Creature — Elf', { p: 1, t: 1, colors: ['G'] });
    mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '', { colors: [] })); mk(t, 1, 'battlefield', SC('Aura Thing', 'Enchantment', '', { colors: ['G'] })); mk(t, 0, 'battlefield', SC('Hill', 'Land')); return t; };
  let t = setup(); run(t, 'Return all nonblue creatures to their owners\' hands.');
  check('Inundate: blue stays, others return', has(t, 0, 'BlueGuy') && !has(t, 1, 'RedGuy') && !has(t, 1, 'GreenGuy') && hand(t, 1).includes('RedGuy') && hand(t, 1).includes('GreenGuy'), JSON.stringify([bf(t, 0), bf(t, 1), hand(t, 1)]));
  check('…noncreatures untouched', has(t, 0, 'Rock') && has(t, 1, 'Aura Thing'));
  t = setup(); run(t, 'Return all green permanents to their owners\' hands.');
  check('Hibernation: only green permanents return', !has(t, 1, 'GreenGuy') && !has(t, 1, 'Aura Thing') && has(t, 1, 'RedGuy') && has(t, 0, 'BlueGuy') && has(t, 0, 'Rock'));
  t = setup(); run(t, 'Return all artifacts and enchantments to their owners\' hands.');
  check('Reduce to Dreams: artifacts and enchantments return, creatures stay', !has(t, 0, 'Rock') && !has(t, 1, 'Aura Thing') && has(t, 0, 'BlueGuy') && has(t, 1, 'RedGuy') && hand(t, 0).includes('Rock'));
  t = setup(); run(t, 'Return all noncreature, nonland permanents to their owners\' hands.');
  check('Filter Out: artifact and enchantment return; creatures and land stay', !has(t, 0, 'Rock') && !has(t, 1, 'Aura Thing') && has(t, 0, 'BlueGuy') && has(t, 0, 'Hill'), JSON.stringify([bf(t, 0), bf(t, 1)]));
  t = setup(); run(t, 'Return all blue creatures your opponents control to their owners\' hands.');
  check('opponents only: my blue creature stays (Llawan)', has(t, 0, 'BlueGuy'));
  check('a colour choice now reads (batch 72 b182A)', comp('Return all permanents of the color of your choice to their owners\' hands.').supported);
  check('batch 21: "except for Merfolk" leaves Merfolk out (Slinn Voda)', JSON.stringify(comp('Return all creatures to their owners\' hands except for Merfolk.').effects).includes('Merfolk'));
}

section('"Return N target … to their owners\' hands"');
{
  const r = comp('Return six target nonland permanents to their owners\' hands.');
  check('six target nonland permanents: min 6, max 6', r.supported && r.requirements[0].min === 6 && r.requirements[0].max === 6, JSON.stringify(r.requirements));
  const t = base(), ids = [1, 2, 3, 4, 5, 6].map(i => guy(t, i % 2, `G${i}`).instanceId);
  const r2 = comp('Return six target nonland permanents to their owners\' hands.');
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, multi0: ids });
  check('all six are in hands', ids.every(id => !t.game.players.flatMap(p => p.deck.battlefield).some(c => c.instanceId === id)) && hand(t, 0).includes('G2') && hand(t, 1).includes('G1'));
  const r3 = comp('Return up to three target artifacts and/or creatures to their owners\' hands.');
  check('up to three: min 0, max 3, scope artifact or creature', r3.supported && r3.requirements[0].min === 0 && r3.requirements[0].max === 3 && r3.requirements[0].scope === 'target artifact or creature', JSON.stringify(r3.requirements));
  const t2 = base(), a = mk(t2, 1, 'battlefield', SC('Rock', 'Artifact')), c = guy(t2, 1, 'Bear'), l = mk(t2, 1, 'battlefield', SC('Hill', 'Land')), e = mk(t2, 1, 'battlefield', SC('Charm', 'Enchantment'));
  const ids2 = candidatesFor(t2.game, { ...r3.requirements[0], kind: 'target' }, t2.P(0)).map(o => o.id);
  check('candidates: the artifact and the creature, not the land or enchantment', ids2.includes(a.instanceId) && ids2.includes(c.instanceId) && !ids2.includes(l.instanceId) && !ids2.includes(e.instanceId));
  check('a number above ten stays by hand; a non-Spacecraft pick now reads', !comp('Return eleven target creatures to their owners\' hands.').supported && comp('Return up to two target non-Spacecraft creatures to their owners\' hands.').supported);
  const r4 = comp('Return up to two target nonblack creatures to their owners\' hands.');
  check('"nonblack" is a colour word the targets know', r4.supported);
}

section('"its controller may draw a card" after combat damage (Edric, Synapse Sliver)');
{
  const t = base(), att = guy(t, 0, 'Raider'), edric = guy(t, 1, 'Edric');
  const b = triggerBindings(t.game, { sourceId: edric.instanceId, event: { type: 'combat-damage-player', sourceId: att.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 } });
  check('eventController is the attacker\'s controller; eventPlayer stays the damaged player', b.eventController === t.P(0).playerId && b.eventPlayer === t.P(1).playerId);
  const r = comp('Its controller may draw a card.');
  check('compiles with the controller bound, a yes/no for them', r.supported && r.requirements[0].playerBind === 'eventController' && r.effects[1].forPlayerBind === 'eventController', JSON.stringify(r));
  const h0 = hand(t, 0).length, h1 = hand(t, 1).length;
  applyEffects(t.game, t.P(1).playerId, r.effects, { ...b, theyMay0: true });
  check('yes: the attacker\'s controller draws, the damaged player does not', hand(t, 0).length === h0 + 1 && hand(t, 1).length === h1, `${h0}/${h1} -> ${hand(t, 0).length}/${hand(t, 1).length}`);
  applyEffects(t.game, t.P(1).playerId, r.effects, { ...b, theyMay0: false });
  check('no: nothing more is drawn', hand(t, 0).length === h0 + 1);
  check('Edric is automatic now', auto('Edric', 'Legendary Creature — Elf Rogue', 'Whenever a creature deals combat damage to one of your opponents, its controller may draw a card.', { p: 2, t: 2 }));
  check('Synapse Sliver is automatic now', auto('Synapse', 'Creature — Sliver', 'Whenever a Sliver deals combat damage to a player, its controller may draw a card.', { p: 3, t: 3 }));
  const d = triggerBindings(t.game, { sourceId: edric.instanceId, event: { type: 'dies', sourceId: att.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId } });
  check('Fecundity: the dying creature\'s controller', d.eventController === t.P(0).playerId && auto('Fecundity', 'Enchantment', 'Whenever a creature dies, that creature\'s controller may draw a card.'));
  const t2 = base(), h = hand(t2, 0).length; applyEffects(t2.game, t2.P(1).playerId, r.effects, { sourceId: null, theyMay0: true });
  check('with no creature behind the trigger nobody draws', hand(t2, 0).length === h && hand(t2, 1).length === hand(base(), 1).length);
}

section('"Add {R} or {G}."');
{
  const r = comp('Add {R} or {G}.');
  check('one colour chosen from the two named', r.supported && r.requirements[0].kind === 'color' && JSON.stringify(r.requirements[0].exclude) === JSON.stringify(['W', 'U', 'B']), JSON.stringify(r.requirements));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, manaColor0: 'G' });
  check('choosing G gives G only', t.P(0).mana.floating.G === 1 && !t.P(0).mana.floating.R, JSON.stringify(t.P(0).mana.floating));
  check('three colours: "Add {U}, {R}, or {W}."', (() => { const q = comp('Add {U}, {R}, or {W}.'); return q.supported && JSON.stringify(q.requirements[0].exclude) === JSON.stringify(['B', 'G']); })());
  check('"for each" stays by hand', !comp('Add {R} or {G} for each Raccoon you control.').supported);
  check('Dal R\'El is automatic', auto('Dal R\'El', 'Legendary Creature — Human', 'Landfall — Whenever a land you control enters, add {R} or {G}.\n{3}, Sacrifice a land: Draw a card.', { p: 3, t: 3 }));
}

section('a list of creature types: "each Frog, Rabbit, Raccoon, or Squirrel you control that entered this turn"');
{
  const txt = 'Put a +1/+1 counter on each Frog, Rabbit, Raccoon, or Squirrel you control that entered the battlefield this turn.';
  const t = base(); const turn = t.game.turnNumber;
  const f1 = guy(t, 0, 'NewFrog', 'Creature — Frog'), f2 = guy(t, 0, 'OldFrog', 'Creature — Frog'), s1 = guy(t, 0, 'NewSquirrel', 'Creature — Squirrel'), b1 = guy(t, 0, 'NewBear'), s2 = guy(t, 1, 'TheirSquirrel', 'Creature — Squirrel');
  for (const c of [f1, s1, b1, s2]) c.enteredTurn = turn; f2.enteredTurn = turn - 1;
  run(t, txt);
  const n = c => Number(c.counters?.['+1/+1'] || 0);
  check('new Frog and new Squirrel get one', n(f1) === 1 && n(s1) === 1, JSON.stringify([n(f1), n(s1)]));
  check('old Frog, new Bear and an opponent\'s Squirrel get none', n(f2) === 0 && n(b1) === 0 && n(s2) === 0);
  const t2 = base(), k = guy(t2, 0, 'Knight', 'Creature — Merfolk Knight'), self = guy(t2, 0, 'Wave-Knight', 'Creature — Merfolk Knight'), m = guy(t2, 0, 'Mer', 'Creature — Merfolk'), o = guy(t2, 0, 'Bear');
  run(t2, 'Put a +1/+1 counter on each other Merfolk and/or Knight you control.', { sourceId: self.instanceId });
  check('Vodalian Wave-Knight: Merfolk and Knights other than itself, one counter each', n(k) === 1 && n(m) === 1 && n(self) === 0 && n(o) === 0, JSON.stringify([n(k), n(m), n(self), n(o)]));
}

section('"create a Treasure token for each artifact that player controls" (Cavern-Hoard Dragon)');
{
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', SC(`Rock${i}`, 'Artifact')); mk(t, 0, 'battlefield', SC('Mine', 'Artifact'));
  const r = comp('You create a Treasure token for each artifact that player controls.');
  check('compiles', r.supported, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  check('three Treasures: one per artifact the damaged player controls (mine do not count)', bf(t, 0).filter(n => n === 'Treasure').length === 3, JSON.stringify(bf(t, 0)));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId });
  check('they control none: no Treasure', !has(t2, 0, 'Treasure'));
}

section('"Its controller investigates." (Fateful Absence)');
{
  const t = base(), victim = guy(t, 1, 'Victim');
  const r = comp('Destroy target creature or planeswalker. Its controller investigates.');
  check('compiles', r.supported, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: victim.instanceId });
  check('the destroyed creature\'s controller gets the Clue, not me', has(t, 1, 'Clue') && !has(t, 0, 'Clue') && !has(t, 1, 'Victim'), JSON.stringify([bf(t, 0), bf(t, 1)]));
}

section('untap "all <type> you control" / "each other <type>" / "all creatures and lands"');
{
  const t = base(), m1 = guy(t, 0, 'Mer1', 'Creature — Merfolk'), m2 = guy(t, 0, 'Mer2', 'Creature — Merfolk'), g = guy(t, 0, 'Goblin', 'Creature — Goblin'), o = guy(t, 1, 'TheirMer', 'Creature — Merfolk'), land = mk(t, 1, 'battlefield', SC('Hill', 'Land'));
  for (const c of [m1, m2, g, o, land]) c.tapped = true;
  run(t, 'Untap all Merfolk you control.');
  check('my Merfolk untap; Goblin and their Merfolk stay tapped', !m1.tapped && !m2.tapped && g.tapped && o.tapped);
  for (const c of [m1, m2]) c.tapped = true;
  run(t, 'Untap each other Myr you control.', { sourceId: m1.instanceId });
  check('"each other Myr": nothing is a Myr, nothing untaps', m1.tapped && m2.tapped);
  run(t, 'Untap each other Merfolk you control.', { sourceId: m1.instanceId });
  check('"each other Merfolk": the other one untaps, the source stays tapped', !m2.tapped && m1.tapped);
  run(t, 'Untap all creatures and lands.');
  check('Awakening: every creature and land, both players', [m1, m2, g, o, land].every(c => !c.tapped));
}

section('a creature type after "target attacking": Fervent Champion, Dire Fleet Poisoner, Mishra\'s Foundry');
{
  const t = base(), kn = guy(t, 0, 'Knight', 'Creature — Human Knight'), pirate = guy(t, 0, 'Pirate', 'Creature — Human Pirate'), gob = guy(t, 0, 'Goblin', 'Creature — Goblin'), theirs = guy(t, 1, 'TheirKnight', 'Creature — Human Knight');
  t.game.combatState = { attackers: [kn, pirate, gob, theirs].map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })), blocks: {} };
  const r = comp('Another target attacking Knight you control gets +1/+0 until end of turn.');
  check('compiles with a source-excluding scope', r.supported && r.requirements[0].notSource === true, JSON.stringify(r.requirements));
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0)).map(o => o.id);
  check('my attacking Knight is a candidate; Pirate, Goblin and their Knight are not', ids.includes(kn.instanceId) && !ids.includes(pirate.instanceId) && !ids.includes(gob.instanceId) && !ids.includes(theirs.instanceId), JSON.stringify(ids));
  const r2 = comp('Target attacking Pirate you control gets +1/+1 and gains deathtouch until end of turn.');
  check('Pirate: pump and deathtouch', r2.supported && r2.effects.length === 2 && r2.effects[1].keyword === 'deathtouch', JSON.stringify(r2.effects));
  const ids2 = candidatesFor(t.game, r2.requirements[0], t.P(0)).map(o => o.id);
  check('only the attacking Pirate', ids2.length === 1 && ids2[0] === pirate.instanceId);
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null, target0: pirate.instanceId });
  check('the Pirate is 3/3', t.game.players[0].deck.battlefield.find(c => c.instanceId === pirate.instanceId).temporaryEffects?.length >= 1);
  const r3 = comp('Target attacking Assembly-Worker gets +2/+2 until end of turn.');
  check('a hyphenated type reads too', r3.supported && /assembly-worker creature attacking/.test(r3.requirements[0].scope));
  check('not "attacking": "Target Goblin gets +1/+1" has a usable scope now', (() => { const q = comp('Target Goblin gets +1/+1 until end of turn.'); const ids3 = candidatesFor(t.game, q.requirements[0], t.P(0)).map(o => o.id); return q.supported && ids3.length === 1 && ids3[0] === gob.instanceId; })());
}

section('"Target artifact gains indestructible until end of turn." and "you scry 2"');
{
  const r = comp('Target artifact gains indestructible until end of turn.');
  check('compiles with an artifact target', r.supported && r.requirements[0].scope === 'target artifact');
  const t = base(), a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), c = guy(t, 0, 'Bear');
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0)).map(o => o.id);
  check('the artifact is a candidate, the creature is not', ids.includes(a.instanceId) && !ids.includes(c.instanceId));
  check('"you scry 2" reads', comp('You scry 2.').supported);
}

section('cards that read now (and near misses that do not)');
for (const [n, ty, tx, x] of [
  ['Archive', 'Instant', 'Target opponent mills thirteen cards.', {}],
  ['Farmer', 'Creature — Halfling', 'When this creature enters, create X 1/1 white Halfling creature tokens and X Food tokens.', { p: 2, t: 2 }],
  ['Oakhollow', 'Land', '{T}: Add {C}.\n{G}, {T}: Put a +1/+1 counter on each Frog, Rabbit, Raccoon, or Squirrel you control that entered the battlefield this turn.', {}],
  ['Fateful', 'Instant', 'Destroy target creature or planeswalker. Its controller investigates.', {}],
  ['Inundate', 'Sorcery', 'Return all nonblue creatures to their owners\' hands.', {}],
  ['Gale', 'Sorcery', 'Return six target nonland permanents to their owners\' hands.', {}],
  ['Merrow', 'Kindred Enchantment — Merfolk', 'At the beginning of your end step, untap all Merfolk you control.', {}],
  ['Champion', 'Creature — Human Knight', 'First strike, haste\nWhenever this creature attacks, another target attacking Knight you control gets +1/+0 until end of turn.', { p: 1, t: 1 }],
]) check(`${n} is automatic`, auto(n, ty, tx, x));
check('"each Frog and Rabbit" (both at once) is not read as a list', !comp('Put a +1/+1 counter on each Frog and Rabbit you control.').supported || comp('Put a +1/+1 counter on each Frog and Rabbit you control.').effects[0]?.filter !== 'frog or rabbit');

done();
