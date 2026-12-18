// Phase 14 batch 25 (agent C, effects-b135C.js): Garna / Shadow of the Grave, Rasaad yn Bashir, Hoard-Smelter Dragon, Kaza, Eerie Interference,
// Summary Dismissal, Giant Opportunity. Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b178.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, combatDamagePowerB134C } from '../../src/engine/combat.js';
import { costChanges } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b178-def-${++uid}`;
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
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CRE = (n, p = 2, tt = 2) => SC(n, 'Creature — Bear', '', { p, t: tt });
const def = (t, c) => t.game.cardDefinitions[c.definitionId];

section('Garna: creature cards put into the graveyard from anywhere this turn');
{
  const txt = 'Return to your hand all creature cards in your graveyard that were put there from anywhere this turn.';
  const r = comp(txt, 'Garna, the Bloodflame');
  check('reads', r.supported && r.effects[0].kind === 'b135C-return-tally', JSON.stringify(r));
  const t = base();
  const died = mk(t, 0, 'battlefield', CRE('Died')), old = mk(t, 0, 'graveyard', CRE('Old')), art = mk(t, 0, 'battlefield', SC('Gem', 'Artifact')), hnd = mk(t, 0, 'hand', CRE('Discarded')), milled = mk(t, 0, 'library', CRE('Milled'));
  run(t, 'Destroy target creature.', { target0: died.instanceId });
  run(t, 'Destroy target artifact.', { target0: art.instanceId });
  moveCard(t.game, hnd.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  moveCard(t.game, milled.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  run(t, txt, {}, 'Garna, the Bloodflame');
  check('died, discarded and milled creatures come back', inZone(t, 0, 'hand', died) && inZone(t, 0, 'hand', hnd) && inZone(t, 0, 'hand', milled));
  check('an older creature and a non-creature stay', inZone(t, 0, 'graveyard', old) && inZone(t, 0, 'graveyard', art));
}
{ // a discard that moves the card without a zone-change event (direct splice) still counts through its discard event
  const t = base(); const c = mk(t, 0, 'hand', CRE('Direct'));
  const p = t.P(0); p.deck.hand.splice(p.deck.hand.indexOf(c), 1); c.zone = 'graveyard'; p.deck.graveyard.push(c);
  queueTriggers(t.game, { type: 'discard', playerId: PID(t, 0), sourceId: c.instanceId, definitionId: c.definitionId });
  run(t, 'Return to your hand all creature cards in your graveyard that were put there from anywhere this turn.');
  check('a discarded creature comes back', inZone(t, 0, 'hand', c));
}
{ // another turn: nothing counts
  const t = base(); const c = mk(t, 0, 'battlefield', CRE('Died'));
  run(t, 'Destroy target creature.', { target0: c.instanceId }); t.game.turnNumber = Number(t.game.turnNumber || 0) + 1;
  run(t, 'Return to your hand all creature cards in your graveyard that were put there from anywhere this turn.');
  check('died on an earlier turn: stays', inZone(t, 0, 'graveyard', c));
}

section('Shadow of the Grave: cards cycled or discarded this turn');
{
  const txt = 'Return to your hand all cards in your graveyard that you cycled or discarded this turn.';
  check('reads', comp(txt, 'Shadow of the Grave').supported);
  const t = base();
  const disc = mk(t, 0, 'hand', SC('Spell', 'Instant')), dies = mk(t, 0, 'battlefield', CRE('Dies')), cyc = mk(t, 0, 'hand', SC('Cycler', 'Sorcery'));
  const p = t.P(0);
  moveCard(t.game, disc.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  queueTriggers(t.game, { type: 'discard', playerId: PID(t, 0), sourceId: disc.instanceId, definitionId: disc.definitionId });
  p.deck.hand.splice(p.deck.hand.indexOf(cyc), 1); cyc.zone = 'graveyard'; p.deck.graveyard.push(cyc);
  queueTriggers(t.game, { type: 'discard', playerId: PID(t, 0), sourceId: cyc.instanceId, definitionId: cyc.definitionId, cost: true });
  queueTriggers(t.game, { type: 'cycled', playerId: PID(t, 0), sourceId: cyc.instanceId, definitionId: cyc.definitionId });
  run(t, 'Destroy target creature.', { target0: dies.instanceId });
  run(t, txt, {}, 'Shadow of the Grave');
  check('the discarded and the cycled card return', inZone(t, 0, 'hand', disc) && inZone(t, 0, 'hand', cyc));
  check('a creature that died stays', inZone(t, 0, 'graveyard', dies));
}

section('Rasaad yn Bashir: double the toughness of each creature you control');
{
  const txt = 'Double the toughness of each creature you control until end of turn.';
  check('reads', comp(txt, 'Rasaad yn Bashir').supported);
  const t = base(); const a = mk(t, 0, 'battlefield', CRE('A', 1, 3)), b = mk(t, 1, 'battlefield', CRE('B', 1, 4));
  run(t, txt, {}, 'Rasaad yn Bashir');
  check('mine: 1/3 becomes 1/6, power unchanged', effectiveToughness(a, def(t, a), t.game) === 6 && effectivePower(a, def(t, a), t.game) === 1, `${effectivePower(a, def(t, a), t.game)}/${effectiveToughness(a, def(t, a), t.game)}`);
  check("an opponent's creature is untouched", effectiveToughness(b, def(t, b), t.game) === 4);
  const ri = comp('If you have the initiative, double the toughness of each creature you control until end of turn.', 'Rasaad yn Bashir');
  check('the initiative condition rides along', ri.supported && ri.effects.some(e => e.kind === 'b135C-double-toughness') && ri.effects.some(e => e.test === 'b113-designation'), JSON.stringify(ri.effects));
}

{ // the static line: my creatures assign combat damage by toughness while Rasaad is on my battlefield
  const t = base(); const wall = mk(t, 0, 'battlefield', CRE('Wall', 0, 5)), foe = mk(t, 1, 'battlefield', CRE('Foe', 0, 5));
  check('no Rasaad: power', combatDamagePowerB134C(wall, def(t, wall), t.game) === 0);
  mk(t, 0, 'battlefield', SC('Rasaad yn Bashir', 'Legendary Creature — Human Monk', 'Each creature you control assigns combat damage equal to its toughness rather than its power.', { p: 1, t: 4 }));
  check('with Rasaad: my wall assigns 5', combatDamagePowerB134C(wall, def(t, wall), t.game) === 5, String(combatDamagePowerB134C(wall, def(t, wall), t.game)));
  check("an opponent's creature is unchanged", combatDamagePowerB134C(foe, def(t, foe), t.game) === 0);
}

section('Hoard-Smelter Dragon: destroy an artifact, +X/+0 for its mana value');
{
  const txt = "Destroy target artifact. This creature gets +X/+0 until end of turn, where X is that artifact's mana value.";
  const r = comp(txt, 'Hoard-Smelter Dragon');
  check('reads', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const dr = mk(t, 0, 'battlefield', SC('Dragon', 'Creature — Dragon', '', { p: 6, t: 6 })), art = mk(t, 1, 'battlefield', SC('Big Rock', 'Artifact', '', { mv: 4 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: dr.instanceId, [r.requirements[0].bind]: art.instanceId });
  check('the artifact is destroyed', inZone(t, 1, 'graveyard', art));
  check('the dragon gets +4/+0', effectivePower(dr, def(t, dr), t.game) === 10 && effectiveToughness(dr, def(t, dr), t.game) === 6, `${effectivePower(dr, def(t, dr), t.game)}`);
  const t2 = base(); const dr2 = mk(t2, 0, 'battlefield', SC('Dragon', 'Creature — Dragon', '', { p: 6, t: 6 })), tok = mk(t2, 1, 'battlefield', SC('Rock', 'Artifact', '', { mv: 0 }));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: dr2.instanceId, [r.requirements[0].bind]: tok.instanceId });
  check('a mana value 0 artifact: no bonus', effectivePower(dr2, def(t2, dr2), t2.game) === 6);
}

section('Kaza: the next instant or sorcery costs {X} less, X = Wizards');
{
  const txt = 'The next instant or sorcery spell you cast this turn costs {X} less to cast, where X is the number of Wizards you control as this ability resolves.';
  const r = comp(txt, 'Kaza, Roil Chaser');
  check('reads', r.supported && r.effects[0].kind === 'b135C-next-less', JSON.stringify(r));
  const t = base();
  mk(t, 0, 'battlefield', SC('Wiz1', 'Creature — Human Wizard', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Wiz2', 'Creature — Elf Wizard', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Wiz3', 'Creature — Human Wizard', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', CRE('Bear'));
  run(t, txt, {}, 'Kaza, Roil Chaser');
  const perm = t.P(0).temporaryPermissions.find(x => x.kind === 'b135C-next-less');
  check('two Wizards of mine: 2 less', perm && perm.amount === 2, JSON.stringify(perm));
  const bolt = mk(t, 0, 'hand', SC('Bolt', 'Instant', '', { cost: '{3}{R}', mv: 4 })), bear = mk(t, 0, 'hand', SC('Cub', 'Creature — Bear', '', { cost: '{3}{G}', mv: 4, p: 2, t: 2 }));
  const ch = c => costChanges(t.game, t.P(0), def(t, c), c);
  const d1 = JSON.stringify(ch(bolt)), d2 = JSON.stringify(ch(bear));
  check('an instant is cheaper by 2', /-2/.test(d1) || /"delta":-2/.test(d1), d1);
  check('a creature spell is not', !/-2/.test(d2), d2);
}

section('Eerie Interference: prevent damage dealt by creatures to you and your creatures');
{
  const txt = 'Prevent all damage that would be dealt to you and creatures you control this turn by creatures.';
  check('reads', comp(txt, 'Eerie Interference').supported);
  const t = base(); const mine = mk(t, 0, 'battlefield', CRE('Mine', 2, 2)), theirs = mk(t, 1, 'battlefield', CRE('Theirs', 3, 3)), theirs2 = mk(t, 1, 'battlefield', CRE('Theirs2', 3, 3)), wall = mk(t, 0, 'battlefield', SC('Walker', 'Planeswalker', '', {}));
  run(t, txt, {}, 'Eerie Interference');
  const life0 = t.P(0).life;
  run(t, 'Test Card deals 3 damage to target player.', { sourceId: theirs.instanceId, target0: PID(t, 0) }, 'Test Card', 1);
  const dmg = run(t, 'Test Card deals 3 damage to target creature.', { sourceId: theirs.instanceId, target0: mine.instanceId }, 'Test Card', 1);
  check('a creature hitting me and my creature does nothing', t.P(0).life === life0 && inZone(t, 0, 'battlefield', mine), `${life0} -> ${t.P(0).life}`);
  run(t, 'Test Card deals 3 damage to target creature.', { sourceId: mine.instanceId, target0: theirs2.instanceId }, 'Test Card', 0);
  check("my creature still kills theirs (damage to their creatures isn't prevented)", inZone(t, 1, 'graveyard', theirs2));
  run(t, 'Test Card deals 3 damage to target player.', { sourceId: null, target0: PID(t, 0) }, 'Test Card', 1);
  check('a non-creature source (a spell) still hurts me', t.P(0).life === life0 - 3, `${life0} -> ${t.P(0).life}`);
}

section('Summary Dismissal: exile all other spells, counter all abilities');
{
  const txt = 'Exile all other spells and counter all abilities.';
  const r = comp(txt, 'Summary Dismissal');
  check('reads', r.supported && r.effects[0].kind === 'b135C-summary-dismissal');
  const t = base(); const sp = mk(t, 1, 'hand', SC('Bolt', 'Instant')), me = mk(t, 0, 'hand', SC('Summary Dismissal', 'Instant'));
  t.game.stack = [
    { id: 's1', kind: 'spell', card: sp, controllerId: PID(t, 1), label: 'Bolt' },
    { id: 'a1', kind: 'ability', controllerId: PID(t, 1), label: 'An ability' },
    { id: 's2', kind: 'spell', card: me, controllerId: PID(t, 0), label: 'Summary Dismissal' },
  ];
  sp.zone = 'stack'; t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(me), 1);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: me.instanceId, stackId: 's2' });
  check('the other spell is exiled', inZone(t, 1, 'exile', sp));
  check('the ability is gone, Summary Dismissal itself stays', t.game.stack.length === 1 && t.game.stack[0].id === 's2', JSON.stringify(t.game.stack.map(x => x.id)));
}

section('Giant Opportunity: sacrifice two Foods');
{
  const txt = 'You may sacrifice two Foods. If you do, create a 7/7 green Giant creature token. Otherwise, create three Food tokens.';
  const r = comp(txt, 'Giant Opportunity');
  check('reads', r.supported && r.requirements.some(q => q.kind === 'card-selection' && q.amount === 2), JSON.stringify(r.requirements));
  const food = () => SC('Food', 'Artifact — Food');
  const t = base(); const f1 = mk(t, 0, 'battlefield', food()), f2 = mk(t, 0, 'battlefield', food());
  const yn = r.requirements.find(q => q.kind === 'yes-no').bind, sel = r.requirements.find(q => q.kind === 'card-selection').bind;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [yn]: true, [sel]: [f1.instanceId, f2.instanceId] });
  const names = t.P(0).deck.battlefield.map(c => def(t, c)?.name);
  check('yes: two Foods gone and a Giant', inZone(t, 0, 'graveyard', f1) && inZone(t, 0, 'graveyard', f2) && names.includes('Giant'), names.join());
  const t2 = base(); const g1 = mk(t2, 0, 'battlefield', food());
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [yn]: false, [sel]: [] });
  const n2 = t2.P(0).deck.battlefield.map(c => def(t2, c)?.name);
  check('no: three more Foods, no Giant', n2.filter(x => x === 'Food').length === 4 && !n2.includes('Giant'), n2.join());
  check('a single Food is still read the old way', comp('Sacrifice a Food.').supported && comp('Sacrifice two Foods.').supported);
}

section('Moonlight Hunt: each Wolf or Werewolf of mine deals damage equal to its power');
{
  const txt = "Choose target creature you don't control. Each creature you control that's a Wolf or a Werewolf deals damage equal to its power to that creature.";
  const r = comp(txt, 'Moonlight Hunt');
  check('reads', r.supported && r.effects[0].kind === 'b135C-multi-damage' && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  mk(t, 0, 'battlefield', SC('Wolf A', 'Creature — Wolf', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Were B', 'Creature — Human Werewolf', '', { p: 3, t: 3 })); const bear = mk(t, 0, 'battlefield', CRE('Bear', 9, 9));
  const big = mk(t, 1, 'battlefield', CRE('Big', 5, 5)), huge = mk(t, 1, 'battlefield', CRE('Huge', 5, 6));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), [r.requirements[0].bind]: big.instanceId });
  check('2 + 3 = 5 damage kills a 5/5; the Bear (not a Wolf) adds nothing', inZone(t, 1, 'graveyard', big));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), [r.requirements[0].bind]: huge.instanceId });
  check('5 damage does not kill a 5/6', inZone(t, 1, 'battlefield', huge) && huge.damageMarked === 5, `${huge.damageMarked}`);
  const t2 = base(); const lone = mk(t2, 0, 'battlefield', CRE('Bear', 9, 9)), foe = mk(t2, 1, 'battlefield', CRE('Foe', 1, 1));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: foe.instanceId });
  check('no Wolf: nothing happens', inZone(t2, 1, 'battlefield', foe));
}

section('Impending Flux: X = 1 + spells cast from anywhere other than your hand');
{
  const txt = "Impending Flux deals X damage to each opponent and each creature they control, where X is 1 plus the number of spells you've cast from anywhere other than your hand this turn.";
  const r = comp(txt, 'Impending Flux');
  check('reads', r.supported, JSON.stringify(r));
  const t = base(); const foe = mk(t, 1, 'battlefield', CRE('Foe', 1, 5));
  t.P(0).counters = { ...(t.P(0).counters || {}), castThisTurn: [{ typeLine: 'Sorcery', fromZone: 'hand' }, { typeLine: 'Creature', fromZone: 'graveyard' }, { typeLine: 'Instant', fromZone: 'exile' }] };
  const l0 = t.P(1).life;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('two casts from other zones: 3 damage to the opponent and the creature', t.P(1).life === l0 - 3 && foe.damageMarked === 3, `${l0 - t.P(1).life} ${foe.damageMarked}`);
}

section('Hour of Devastation: damage to each creature and each non-Bolas planeswalker');
{
  const txt = 'All creatures lose indestructible until end of turn. Hour of Devastation deals 5 damage to each creature and each non-Bolas planeswalker.';
  const r = comp(txt, 'Hour of Devastation');
  check('reads', r.supported, JSON.stringify(r));
  const t = base();
  const god = mk(t, 1, 'battlefield', SC('God', 'Creature — God', 'Indestructible', { p: 3, t: 3, keywords: ['Indestructible'] })), pw = mk(t, 0, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace')), bolas = mk(t, 1, 'battlefield', SC('Nicol Bolas', 'Legendary Planeswalker — Bolas'));
  pw.counters = { loyalty: 7 }; bolas.counters = { loyalty: 7 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('the indestructible creature dies', inZone(t, 1, 'graveyard', god));
  check('a planeswalker takes 5 (7 -> 2), a Bolas takes none', Number(pw.counters.loyalty) === 2 && Number(bolas.counters.loyalty) === 7, `${pw.counters.loyalty} ${bolas.counters.loyalty}`);
}

section('Ajani Unyielding: five +1/+1 counters on each creature, five loyalty counters on each other planeswalker');
{
  const txt = 'Put five +1/+1 counters on each creature you control and five loyalty counters on each other planeswalker you control.';
  const r = comp(txt, 'Ajani Unyielding');
  check('reads', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const bear = mk(t, 0, 'battlefield', CRE('Bear')), theirs = mk(t, 1, 'battlefield', CRE('Theirs')), aj = mk(t, 0, 'battlefield', SC('Ajani', 'Legendary Planeswalker — Ajani')), other = mk(t, 0, 'battlefield', SC('Other', 'Planeswalker — Gideon'));
  aj.counters = { loyalty: 1 }; other.counters = { loyalty: 3 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: aj.instanceId });
  check('my creature gets 5, theirs none', Number(bear.counters?.['+1/+1']) === 5 && !theirs.counters?.['+1/+1'], JSON.stringify(bear.counters));
  check('the other planeswalker gets 5 loyalty, Ajani none', Number(other.counters.loyalty) === 8 && Number(aj.counters.loyalty) === 1, `${other.counters.loyalty} ${aj.counters.loyalty}`);
}

section('The Nipton Lottery: a random creature is mine until end of turn, the rest die');
{
  const txt = 'Choose a creature at random. You gain control of that creature until end of turn. Untap it. It gains haste until end of turn. Then destroy all other creatures.';
  const r = comp(txt, 'The Nipton Lottery');
  check('reads', r.supported && r.effects[0].kind === 'b135C-lottery', JSON.stringify(r));
  const t = base(); const cs = [mk(t, 0, 'battlefield', CRE('A')), mk(t, 0, 'battlefield', CRE('B')), mk(t, 1, 'battlefield', CRE('C')), mk(t, 1, 'battlefield', CRE('D'))];
  const art = mk(t, 1, 'battlefield', SC('Gem', 'Artifact'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const alive = cs.filter(c => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === c.instanceId)));
  check('exactly one creature survives and I control it', alive.length === 1 && t.P(0).deck.battlefield.some(x => x.instanceId === alive[0].instanceId), `${alive.length}`);
  check('the artifact is untouched', inZone(t, 1, 'battlefield', art));
}

section('Fated Return / Patient Rebuilding / Necron Monolith');
{
  const r = comp('Put target creature card from a graveyard onto the battlefield under your control. It gains indestructible. If it\'s your turn, scry 2.', 'Fated Return');
  check('Fated Return reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const dead = mk(t, 1, 'graveyard', CRE('Dead'));
  const g = r.requirements.find(q => q.kind === 'graveyard-target').bind;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [g]: dead.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('it returns under my control with indestructible for good', inZone(t, 0, 'battlefield', dead) && (dead.temporaryEffects || []).some(e => e.kind === 'keyword' && /indestructible/i.test(e.keyword) && !e.expires), JSON.stringify(dead.temporaryEffects));
}
{
  const txt = 'Target opponent mills three cards, then you draw a card for each land card put into their graveyard this way.';
  const r = comp(txt, 'Patient Rebuilding'); check('reads', r.supported, JSON.stringify(r));
  const t = base(); top(t, 1, [SC('L1', 'Land'), SC('X', 'Instant'), SC('L2', 'Land')]); const h0 = t.P(0).deck.hand.length;
  const pb = r.requirements.find(q => q.kind === 'player')?.bind;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, ...(pb ? { [pb]: PID(t, 1) } : {}), onEvent: e => queueTriggers(t.game, e) });
  check('two lands milled: I draw two', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
}
{
  const txt = 'Mill three cards. For each creature card milled this way, create a 2/2 black Necron Warrior artifact creature token.';
  const r = comp(txt, 'Necron Monolith'); check('reads', r.supported, JSON.stringify(r));
  const t = base(); top(t, 0, [CRE('M1'), SC('Rock', 'Artifact'), CRE('M2')]);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('two creature cards milled: two tokens', t.P(0).deck.battlefield.filter(c => c.token).length === 2, `${t.P(0).deck.battlefield.filter(c => c.token).length}`);
}

section('Ashiok: gain control of all creatures target opponent controls');
{
  const r = comp('Gain control of all creatures target opponent controls.', 'Ashiok, Sculptor of Fears');
  check('reads', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', CRE('A')), b = mk(t, 1, 'battlefield', CRE('B')), l = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), mine = mk(t, 0, 'battlefield', CRE('Mine'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('both their creatures are mine; the artifact is not', inZone(t, 0, 'battlefield', a) && inZone(t, 0, 'battlefield', b) && inZone(t, 1, 'battlefield', l));
}

section('Invincible Hymn: life total becomes the cards in my library');
{
  const r = comp('Count the number of cards in your library. Your life total becomes that number.', 'Invincible Hymn');
  check('reads', r.supported, JSON.stringify(r));
  const t = base(); applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('life = library size', t.P(0).life === t.P(0).deck.remainingLibrary.length && t.P(0).life > 0, `${t.P(0).life} vs ${t.P(0).deck.remainingLibrary.length}`);
}

section('Bleeding Effect: creatures gain each keyword a creature card in my graveyard has');
{
  const txt = 'Creatures you control gain flying until end of turn if a creature card in your graveyard has flying. The same is true for first strike, double strike, deathtouch, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance.';
  const r = comp(txt, 'Bleeding Effect');
  check('reads', r.supported && r.effects[0].kind === 'b135C-share-keywords', JSON.stringify(r));
  const t = base(); mk(t, 0, 'graveyard', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] })); mk(t, 0, 'graveyard', SC('Spell', 'Instant', 'Lifelink', { keywords: ['Lifelink'] })); mk(t, 1, 'graveyard', SC('Theirs', 'Creature — Cat', 'Trample', { p: 1, t: 1, keywords: ['Trample'] }));
  const bear = mk(t, 0, 'battlefield', CRE('Bear')), foe = mk(t, 1, 'battlefield', CRE('Foe'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  const has = (c, k) => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword.toLowerCase() === k && e.enabled);
  check('flying only (not the instant\'s lifelink, not their trample)', has(bear, 'flying') && !has(bear, 'lifelink') && !has(bear, 'trample'), JSON.stringify(bear.temporaryEffects));
  check("an opponent's creature gains nothing", !(foe.temporaryEffects || []).length);
}

section('No Witnesses / Eiganjo Uprising');
{
  const r = comp('Each player who controls the most creatures investigates. Then destroy all creatures.', 'No Witnesses');
  check('No Witnesses reads', r.supported && r.effects[0].kind === 'b135C-most-creatures-clue', JSON.stringify(r));
  const t = base(); mk(t, 0, 'battlefield', CRE('A')); mk(t, 0, 'battlefield', CRE('B')); mk(t, 1, 'battlefield', CRE('C'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const clues = i => t.P(i).deck.battlefield.filter(c => /Clue/.test(def(t, c)?.typeLine || '')).length;
  check('only the player with the most creatures gets a Clue', clues(0) === 1 && clues(1) === 0, `${clues(0)} ${clues(1)}`);
  check('then every creature is destroyed', !t.game.players.some(p => p.deck.battlefield.some(c => /\bCreature\b/.test(def(t, c)?.typeLine || '') && !/Clue/.test(def(t, c)?.typeLine || ''))));
  const t2 = base(); mk(t2, 0, 'battlefield', CRE('A')); mk(t2, 1, 'battlefield', CRE('B'));
  applyEffects(t2.game, PID(t2, 0), r.effects.slice(0, 1), { sourceId: null });
  const cl2 = i => t2.P(i).deck.battlefield.filter(c => /Clue/.test(def(t2, c)?.typeLine || '')).length;
  check('a tie: both investigate', cl2(0) === 1 && cl2(1) === 1);
}
{
  const r = comp('Each opponent creates X minus one 2/2 white Samurai creature tokens with vigilance.', 'Eiganjo Uprising');
  check('reads', r.supported, JSON.stringify(r));
  const run3 = x => { const t = base(); applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, X: x, x }); return t.P(1).deck.battlefield.filter(c => c.token).length; };
  check('X = 3: two tokens for the opponent', run3(3) === 2, String(run3(3)));
  check('X = 0: none (never below zero)', run3(0) === 0, String(run3(0)));
}

section('Void Mirror / Structural Assault');
{
  const r = comp('If no colored mana was spent to cast it, counter that spell.', 'Void Mirror');
  check('Void Mirror reads', r.supported && r.effects[0].kind === 'b135C-counter-no-colored', JSON.stringify(r));
  for (const [colors, countered] of [[[], true], [['R'], false]]) {
    const t = base(); const sp = mk(t, 1, 'hand', SC('Spell', 'Sorcery')); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1); sp.zone = 'stack';
    t.game.stack = [{ id: 'sp1', kind: 'spell', card: sp, controllerId: PID(t, 1), colorsSpent: colors, label: 'Spell' }];
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, eventStackId: 'sp1' });
    check(`colors spent ${JSON.stringify(colors)}: ${countered ? 'countered' : 'stays on the stack'}`, countered ? inZone(t, 1, 'graveyard', sp) && !t.game.stack.length : t.game.stack.length === 1);
  }
}
{
  const r = comp('Structural Assault deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn.', 'Structural Assault');
  check('Structural Assault reads', r.supported, JSON.stringify(r));
  const t = base(); const a1 = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), a2 = mk(t, 1, 'battlefield', SC('Gem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), c = mk(t, 0, 'battlefield', CRE('Bear', 2, 4)), c2 = mk(t, 1, 'battlefield', CRE('Cub', 2, 2));
  run(t, 'Destroy target artifact.', { target0: a1.instanceId }); run(t, 'Destroy target creature.', { target0: a2.instanceId });
  run(t, 'Structural Assault deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn.', {}, 'Structural Assault');
  check('two artifacts died: 2 damage to each creature (the cub dies, the bear survives)', inZone(t, 1, 'graveyard', c2) && inZone(t, 0, 'battlefield', c) && c.damageMarked === 2, `${c.damageMarked}`);
  const t2 = base(); const c3 = mk(t2, 0, 'battlefield', CRE('Bear', 2, 2));
  run(t2, 'Structural Assault deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn.', {}, 'Structural Assault');
  check('none died: no damage', !c3.damageMarked);
}

section('Void: a nonland permanent left the battlefield this turn');
{
  const txt = 'Target creature gets -2/-2 until end of turn. Void — That creature gets -10/-10 until end of turn instead if a nonland permanent left the battlefield this turn or a spell was warped this turn.';
  const r = comp(txt, 'Tragic Trajectory');
  check('reads', r.supported, JSON.stringify(r));
  const go = (leaver) => {
    const t = base(); const big = mk(t, 1, 'battlefield', CRE('Big', 5, 5));
    if (leaver) { const x = mk(t, 0, 'battlefield', leaver); run(t, x.definitionId && /Land/.test(def(t, x).typeLine) ? 'Return target land to its owner\'s hand.' : 'Destroy target permanent.', { target0: x.instanceId }); }
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, target0: big.instanceId, [r.requirements[0].bind]: big.instanceId });
    return inZone(t, 1, 'graveyard', big) ? 'dead' : effectiveToughness(big, def(t, big), t.game);
  };
  check('nothing left: -2/-2 (toughness 3)', go(null) === 3, String(go(null)));
  check('an artifact was destroyed: -10/-10 (the 5/5 dies)', go(SC('Rock', 'Artifact')) === 'dead', String(go(SC('Rock', 'Artifact'))));
  check('only a land left: still -2/-2', go(SC('Forest', 'Basic Land — Forest')) === 3, String(go(SC('Forest', 'Basic Land — Forest'))));
  const c = comp('If a nonland permanent left the battlefield this turn or a spell was warped this turn, put a +1/+1 counter on this creature.', 'Insatiable Skittermaw');
  check('the trigger body reads too', c.supported, JSON.stringify(c.unsupported));
}
done();
