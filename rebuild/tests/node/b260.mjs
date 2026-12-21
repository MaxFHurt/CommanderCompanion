// Phase 15 batch 53 (agent A): Regenerate (name is the verb), River Heralds' Boon, Fendeep Summoner, Baleful Stare, Aura Barbs,
// Liliana's Defeat ("her controller"), Dominaria's Judgment, Concussive Bolt (Metalcraft), Indentured Djinn, Ballroom Brawlers,
// Daghatar the Adamant (move a counter), Vex, Lay Bare, Splinter.
//   node tests/node/b260.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { gatherB163A } from '../../src/engine/effects-b163A.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import * as rules from '../../src/engine/rules.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, loyalty: x.loyalty ?? undefined, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b260-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const exile = (t, i = 0) => t.P(i).deck.exile;
const life = (t, i) => t.P(i).life;
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
const CRE = (name, p = 2, t = 2, x = {}) => SC(name, x.type || 'Creature — Bear', '', { p, t, ...x });
const kw = (t, c, k) => hasKeyword(c, definitionFor(t.game, c), k, t.game);
const noBlock = (t, c) => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');

section('Regenerate: the card named "Regenerate" (its name is the verb)');
{
  const txt = 'Regenerate target creature.';
  check('the card reads', comp(txt, 'Regenerate').supported && comp(txt, 'Regenerate').effects[0].kind === 'regenerate', JSON.stringify(comp(txt, 'Regenerate')));
  check('any other card still reads', comp(txt, 'Drudge Skeletons').supported);
  const t = base(); const bear = mk(t, 0, 'battlefield', CRE('Bear')); const other = mk(t, 0, 'battlefield', CRE('Other'));
  apply(t, comp(txt, 'Regenerate'), { target0: bear.instanceId });
  apply(t, comp('Destroy target creature.'), { target0: bear.instanceId });
  apply(t, comp('Destroy target creature.'), { target0: other.instanceId });
  check('the shielded creature survives (tapped), the other one dies', bf(t).includes(bear) && bear.tapped && !bf(t).includes(other) && gy(t).includes(other));
}

section("River Heralds' Boon: a counter on target creature and one on up to one target Merfolk");
{
  const txt = 'Put a +1/+1 counter on target creature and a +1/+1 counter on up to one target Merfolk.';
  const r = comp(txt, "River Heralds' Boon");
  check('compiles with two targets, the second optional and Merfolk-only', r.supported && r.requirements.length === 2 && r.requirements[1].optional && /merfolk/i.test(r.requirements[1].scope) && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r.requirements));
  const t = base(); const bear = mk(t, 0, 'battlefield', CRE('Bear')); const fish = mk(t, 1, 'battlefield', CRE('Fish', 1, 1, { type: 'Creature — Merfolk' }));
  const ids = candidatesFor(t.game, r.requirements[1], t.P(0), null).map(c => c.id);
  check('only Merfolk can be the second target', ids.includes(fish.instanceId) && !ids.includes(bear.instanceId), JSON.stringify(ids));
  apply(t, r, { target0: bear.instanceId, [r.requirements[1].bind]: fish.instanceId });
  check('both get a counter', bear.counters?.['+1/+1'] === 1 && fish.counters?.['+1/+1'] === 1);
  const bear2 = mk(t, 0, 'battlefield', CRE('Bear2'));
  apply(t, r, { target0: bear2.instanceId, [r.requirements[1].bind]: null });
  check('no second target: only the first gets a counter', bear2.counters?.['+1/+1'] === 1 && fish.counters?.['+1/+1'] === 1);
  apply(t, r, { target0: fish.instanceId, [r.requirements[1].bind]: fish.instanceId });
  check('the same Merfolk may be both targets (two counters)', fish.counters?.['+1/+1'] === 3);
}

section('Fendeep Summoner: up to two target Swamps become 3/5 Treefolk Warrior creatures until end of turn');
{
  const txt = 'Up to two target Swamps each become 3/5 Treefolk Warrior creatures in addition to their other types until end of turn.';
  const r = comp(txt, 'Fendeep Summoner');
  check('compiles with an up-to-two Swamp target', r.supported && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 2 && r.requirements[0].min === 0 && /swamp/i.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  check('the other land types are separate readings', !comp(txt.replace('Swamps', 'Swamps and Forests')).supported);
  const t = base(); const s1 = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); const s2 = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); const f = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const rows = candidatesFor(t.game, { kind: 'target', scope: r.requirements[0].scope }, t.P(0), null).map(c => c.id);
  check('only Swamps are offered', rows.includes(s1.instanceId) && rows.includes(s2.instanceId) && !rows.includes(f.instanceId), JSON.stringify(rows));
  apply(t, r, { [r.requirements[0].bind]: [s1.instanceId, s2.instanceId] });
  const d1 = definitionFor(t.game, s1), d2 = definitionFor(t.game, s2), df = definitionFor(t.game, f);
  check('both Swamps are Land Treefolk Warrior creatures with 3/5', /Creature/.test(d1.typeLine) && /Land/.test(d1.typeLine) && /Treefolk/.test(d1.typeLine) && /Warrior/.test(d1.typeLine) && /Creature/.test(d2.typeLine) && String(d1.power) === '3' && String(d1.toughness) === '5', JSON.stringify([d1.typeLine, d1.power, d1.toughness]));
  check('the Forest is unchanged', !/Creature/.test(df.typeLine));
  const s3 = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  apply(t, r, { [r.requirements[0].bind]: [] });
  check('no targets chosen: nothing happens', !/Creature/.test(definitionFor(t.game, s3).typeLine));
}

section('Baleful Stare: draw a card for each Mountain and red card in the revealed hand');
{
  const txt = 'Target opponent reveals their hand. You draw a card for each Mountain and red card in it.';
  const r = comp(txt, 'Baleful Stare');
  check('compiles with one opponent target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base();
  mk(t, 1, 'hand', SC('Mountain', 'Basic Land — Mountain')); mk(t, 1, 'hand', SC('Bolt', 'Instant', '', { colors: ['R'] })); mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { colors: ['G'], p: 2, t: 2 }));
  mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest')); mk(t, 1, 'hand', SC('Red Mountain', 'Land — Mountain', '', { colors: ['R'] }));
  const h0 = hand(t, 0).length, h1 = hand(t, 1).length;
  apply(t, r, { player0: t.P(1).playerId });
  check('Mountain, red card and a red Mountain (once): draws 3; the opponent keeps their hand', hand(t, 0).length === h0 + 3 && hand(t, 1).length === h1, `${h0} -> ${hand(t, 0).length}`);
  const t2 = base(); mk(t2, 1, 'hand', SC('Forest', 'Basic Land — Forest')); const g0 = hand(t2, 0).length;
  apply(t2, r, { player0: t2.P(1).playerId });
  check('no Mountain or red card: no draw', hand(t2, 0).length === g0);
}

section('Aura Barbs: each enchantment hits its controller, then each Aura hits the creature it enchants');
{
  const txt = "Each enchantment deals 2 damage to its controller, then each Aura attached to a creature deals 2 damage to the creature it's attached to.";
  const r = comp(txt, 'Aura Barbs');
  check('compiles', r.supported && r.effects[0].kind === 'b163A-aura-barbs' && r.effects[0].amount === 2, JSON.stringify(r));
  const t = base();
  const e0 = mk(t, 0, 'battlefield', SC('Ench0', 'Enchantment')); const e1 = mk(t, 1, 'battlefield', SC('Ench1', 'Enchantment')); const e1b = mk(t, 1, 'battlefield', SC('Ench1b', 'Enchantment'));
  const wall = mk(t, 0, 'battlefield', CRE('Wall', 0, 5)); const bear = mk(t, 1, 'battlefield', CRE('Bear', 2, 2)); const art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const aura = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature')); aura.attachedTo = bear.instanceId;   // P0's Aura on P1's creature
  const aura2 = mk(t, 1, 'battlefield', SC('Rancor', 'Enchantment — Aura', 'Enchant creature')); aura2.attachedTo = bear.instanceId;
  const l0 = life(t, 0), l1 = life(t, 1);
  apply(t, r);
  check('P0 controls 2 enchantments (Ench0, Pacifism): -4; P1 controls 3 (Ench1, Ench1b, Rancor): -6', life(t, 0) === l0 - 4 && life(t, 1) === l1 - 6, `${l0}->${life(t, 0)}, ${l1}->${life(t, 1)}`);
  check('the creature enchanted by two Auras took 4 damage and died; the artifact and the unenchanted wall are fine', !bf(t, 1).includes(bear) && gy(t, 1).includes(bear) && bf(t, 0).includes(wall) && bf(t, 0).includes(art) && (wall.damageMarked || 0) === 0);
  const t2 = base(); const w2 = mk(t2, 0, 'battlefield', CRE('Wall', 0, 5)); const l = life(t2, 0);
  apply(t2, r);
  check('no enchantments: nothing happens', life(t2, 0) === l && !(w2.damageMarked > 0));
  const t3 = base(); const g = mk(t3, 0, 'battlefield', CRE('Giant', 4, 4)); const ar = mk(t3, 1, 'battlefield', SC('Curse', 'Enchantment — Aura', 'Enchant creature')); ar.attachedTo = g.instanceId;
  apply(t3, r);
  check("an Aura's damage is dealt to the creature (2 marked), its controller takes 2", g.damageMarked === 2 && life(t3, 1) === 38, `${g.damageMarked}, ${life(t3, 1)}`);
}

section("Liliana's Defeat: \"her controller loses 3 life\"");
{
  const txt = 'Destroy target black creature or black planeswalker. If that permanent was a Liliana planeswalker, her controller loses 3 life.';
  const r = comp(txt, "Liliana's Defeat");
  check('compiles', r.supported, JSON.stringify(r));
    const t = base(); const lili = mk(t, 1, 'battlefield', SC('Liliana, Test', 'Legendary Planeswalker — Liliana', '', { colors: ['B'], loyalty: '3' }));
  const l1 = life(t, 1);
  apply(t, r, { target0: lili.instanceId });
  check('the Liliana is destroyed and ITS controller loses 3 life (not the caster)', !bf(t, 1).includes(lili) && life(t, 1) === l1 - 3 && life(t, 0) === 40, `${l1} -> ${life(t, 1)}, ${life(t, 0)}`);
  const t2 = base(); const bear = mk(t2, 1, 'battlefield', CRE('Black Bear', 2, 2, { colors: ['B'] })); const gid = mk(t2, 1, 'battlefield', SC('Gideon', 'Legendary Planeswalker — Gideon', '', { colors: ['B'], loyalty: '3' }));
  apply(t2, r, { target0: bear.instanceId });
  check('a black creature: destroyed, no life lost', gy(t2, 1).includes(bear) && life(t2, 1) === 40);
  apply(t2, r, { target0: gid.instanceId });
  check('a black planeswalker that is not a Liliana: no life lost', !bf(t2, 1).includes(gid) && life(t2, 1) === 40);
}

section("Dominaria's Judgment: protection from a colour for each basic land type you control");
{
  const txt = 'Until end of turn, creatures you control gain protection from white if you control a Plains, from blue if you control an Island, from black if you control a Swamp, from red if you control a Mountain, and from green if you control a Forest.';
  const r = comp(txt, "Dominaria's Judgment");
  check('compiles', r.supported && r.effects[0].kind === 'b163A-basic-protection', JSON.stringify(r));
  const t = base(); const mine = mk(t, 0, 'battlefield', CRE('Mine')); const theirs = mk(t, 1, 'battlefield', CRE('Theirs'));
  mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')); mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  apply(t, r);
  check('white and black only, on my creature only', kw(t, mine, 'protection from white') && kw(t, mine, 'protection from black') && !kw(t, mine, 'protection from blue') && !kw(t, mine, 'protection from red') && !kw(t, mine, 'protection from green') && !kw(t, theirs, 'protection from blue') && !kw(t, theirs, 'protection from white'));
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', CRE('Mine')); mk(t2, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t2, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')); mk(t2, 0, 'battlefield', SC('Wastes', 'Basic Land'));
  apply(t2, r);
  check('Mountain and Forest: red and green', kw(t2, c2, 'protection from red') && kw(t2, c2, 'protection from green') && !kw(t2, c2, 'protection from white'));
  const t3 = base(); const c3 = mk(t3, 0, 'battlefield', CRE('Mine'));
  apply(t3, r);
  check('no basic land types: nothing', !['white', 'blue', 'black', 'red', 'green'].some(c => kw(t3, c3, `protection from ${c}`)));
}

section('Concussive Bolt: 4 damage to a player or planeswalker; Metalcraft stops that player\'s creatures blocking');
{
  const txt = "Concussive Bolt deals 4 damage to target player or planeswalker.\nMetalcraft — If you control three or more artifacts, creatures controlled by that player or by that planeswalker's controller can't block this turn.";
  const r = comp(txt, 'Concussive Bolt');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b163A-bolt-metalcraft', JSON.stringify(r));
  const mkArt = (t, n) => { for (let i = 0; i < n; i++) mk(t, 0, 'battlefield', SC(`Rock${i}`, 'Artifact')); };
  const t = base(); mkArt(t, 3); const blocker = mk(t, 1, 'battlefield', CRE('Blocker')); const mine = mk(t, 0, 'battlefield', CRE('Mine'));
  apply(t, r, { target0: t.P(1).playerId });
  check('three artifacts: 4 damage and the opponent\'s creatures can\'t block (mine can)', life(t, 1) === 36 && noBlock(t, blocker) && !noBlock(t, mine), `${life(t, 1)}`);
  const t2 = base(); mkArt(t2, 2); const b2 = mk(t2, 1, 'battlefield', CRE('Blocker'));
  apply(t2, r, { target0: t2.P(1).playerId });
  check('two artifacts: damage only', life(t2, 1) === 36 && !noBlock(t2, b2));
  const t3 = base(); mkArt(t3, 3); const pw = mk(t3, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace', '', { loyalty: '3' })); pw.counters = { loyalty: 3 }; const b3 = mk(t3, 1, 'battlefield', CRE('Blocker'));
  apply(t3, r, { target0: pw.instanceId });
  check("a planeswalker target hit to 0 loyalty: its controller's creatures still can't block; no life lost", Number(pw.counters?.loyalty || 0) <= 0 && noBlock(t3, b3) && life(t3, 1) === 40, `${life(t3, 1)} ${noBlock(t3, b3)}`);
}

section('Indentured Djinn: each other player may draw up to three cards (each chooses)');
{
  const r = comp('Each other player may draw up to three cards.', 'Indentured Djinn');
  check('compiles with a question', r.supported && r.requirements[0].kind === 'b163A-each-other-draw' && r.requirements[0].max === 3, JSON.stringify(r));
  const t = base(3); const asked = []; const b = {};
  const answers = { [t.P(1).playerId]: '3', [t.P(2).playerId]: '1' };
  gatherB163A(t.game, { player: t.P(0), sourceName: 'Indentured Djinn' }, r.requirements[0], b, (k, f) => { const d = f(); asked.push(d); return answers[d.playerId]; }, 'k', 'T', {}, util);
  check('each OTHER player is asked, not me, with 0-3 as options', asked.length === 2 && asked.every(d => d.playerId !== t.P(0).playerId) && asked[0].options.length === 4, JSON.stringify(asked.map(a => a.playerId)));
  const h = [0, 1, 2].map(i => hand(t, i).length);
  apply(t, r, { drawB163A: b.drawB163A });
  check('they draw 3 and 1; I draw nothing', hand(t, 0).length === h[0] && hand(t, 1).length === h[1] + 3 && hand(t, 2).length === h[2] + 1, JSON.stringify([0, 1, 2].map(i => hand(t, i).length)));
  const t2 = base(3); const b2 = {};
  gatherB163A(t2.game, { player: t2.P(0), sourceName: 'x' }, r.requirements[0], b2, () => 'none', 'k', 'T', {}, util);
  const h2 = hand(t2, 1).length; apply(t2, r, { drawB163A: b2.drawB163A });
  check('an invalid answer draws nothing', hand(t2, 1).length === h2 && hand(t2, 2).length === hand(t2, 2).length);
  const t3 = base(3); const b3 = {}; gatherB163A(t3.game, { player: t3.P(0), sourceName: 'x' }, r.requirements[0], b3, () => '9', 'k', 'T', {}, util);
  check('more than three is capped at three', Object.values(b3.drawB163A).every(n => n === 3));
}

section('Ballroom Brawlers: this creature and up to one other target creature both gain your choice of first strike or lifelink');
{
  const txt = 'This creature and up to one other target creature you control both gain your choice of first strike or lifelink until end of turn.';
  const r = comp(txt, 'Ballroom Brawlers');
  check('compiles: optional other-creature target and a choice', r.supported && r.requirements.length === 2 && r.requirements[0].optional && r.requirements[0].notSource && r.requirements[1].kind === 'b163A-choice' && r.requirements[1].options.join() === 'first strike,lifelink', JSON.stringify(r.requirements));
  check('an unknown keyword is not read', !comp(txt.replace('lifelink', 'fish')).supported || comp(txt.replace('lifelink', 'fish')).effects[0]?.kind !== 'b163A-both-gain');
  const t = base(); const me = mk(t, 0, 'battlefield', CRE('Brawlers')); const pal = mk(t, 0, 'battlefield', CRE('Pal')); const foe = mk(t, 1, 'battlefield', CRE('Foe'));
  const asked = []; const b = { sourceId: me.instanceId };
  gatherB163A(t.game, { player: t.P(0), sourceName: 'Ballroom Brawlers' }, r.requirements[1], b, (k, f) => { asked.push(f()); return 'lifelink'; }, 'k', 'T', {}, util);
  check('I am asked once, with both choices', asked.length === 1 && !asked[0].playerId && asked[0].options.map(o => o.id).join() === 'first strike,lifelink');
  apply(t, r, { sourceId: me.instanceId, target0: pal.instanceId, kwB163A: b.kwB163A });
  check('both gain lifelink (and not first strike); the opposing creature is untouched', kw(t, me, 'lifelink') && kw(t, pal, 'lifelink') && !kw(t, me, 'first strike') && !kw(t, pal, 'first strike') && !kw(t, foe, 'lifelink'));
  const t2 = base(); const me2 = mk(t2, 0, 'battlefield', CRE('Brawlers'));
  apply(t2, r, { sourceId: me2.instanceId, target0: null, kwB163A: 'first strike' });
  check('no other target: only the Brawlers gain first strike', kw(t2, me2, 'first strike') && !kw(t2, me2, 'lifelink'));
  const t3 = base(); const me3 = mk(t3, 0, 'battlefield', CRE('Brawlers'));
  apply(t3, r, { sourceId: me3.instanceId, target0: null, kwB163A: undefined });
  check('no choice made: nothing granted', !kw(t3, me3, 'first strike') && !kw(t3, me3, 'lifelink'));
}

section('Daghatar the Adamant: move a +1/+1 counter from target creature onto a second target creature');
{
  const r = comp('Move a +1/+1 counter from target creature onto a second target creature.', 'Daghatar the Adamant');
  check('compiles: two targets, the second cannot be the first', r.supported && r.requirements.length === 2 && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 0, 'battlefield', CRE('A')); const b = mk(t, 1, 'battlefield', CRE('B')); a.counters = { '+1/+1': 4 };
  const rows = candidatesFor(t.game, r.requirements[1], t.P(0), null).map(c => c.id);
  apply(t, r, { fromB163A: a.instanceId, toB163A: b.instanceId });
  check('one counter moves (4 -> 3, 0 -> 1), not all', a.counters['+1/+1'] === 3 && b.counters?.['+1/+1'] === 1, JSON.stringify([a.counters, b.counters]));
  const c = mk(t, 0, 'battlefield', CRE('C'));
  apply(t, r, { fromB163A: c.instanceId, toB163A: b.instanceId });
  check('the first creature has no counter: nothing moves', b.counters['+1/+1'] === 1 && !(c.counters?.['+1/+1'] > 0));
  apply(t, r, { fromB163A: a.instanceId, toB163A: a.instanceId });
  check('same creature twice: nothing moves', a.counters['+1/+1'] === 3);
}

section('Vex: counter target spell; its controller may draw a card');
{
  const r = comp("Counter target spell. That spell's controller may draw a card.", 'Vex');
  check('compiles', r.supported && r.requirements.some(q => q.kind === 'b163A-spell-controller' && q.mayDraw), JSON.stringify(r));
  const mkSpell = (t, owner) => { const c = mk(t, owner, 'hand', SC('Spell', 'Sorcery')); hand(t, owner).splice(hand(t, owner).indexOf(c), 1); const id = `st${++uid}`; t.game.stack = t.game.stack || []; t.game.stack.push({ id, kind: 'spell', card: c, controllerId: t.P(owner).playerId }); return { c, id }; };
  const q = r.requirements.find(x => x.kind === 'b163A-spell-controller');
  const t = base(); const { id } = mkSpell(t, 1); const asked = []; const b = { stack0: id };
  gatherB163A(t.game, { player: t.P(0), sourceName: 'Vex' }, q, b, (k, f) => { asked.push(f()); return 'yes'; }, 'k', 'T', {}, util);
  check("the SPELL'S controller is asked (not the caster)", asked.length === 1 && asked[0].playerId === t.P(1).playerId, JSON.stringify(asked[0]?.playerId));
  const h0 = hand(t, 0).length, h1 = hand(t, 1).length;
  apply(t, r, { stack0: id, vexB163A: b.vexB163A });
  check('the spell is countered and its controller draws; the caster does not', t.game.stack.length === 0 && hand(t, 1).length === h1 + 1 && hand(t, 0).length === h0);
  const t2 = base(); const s2 = mkSpell(t2, 1); const b2 = { stack0: s2.id };
  gatherB163A(t2.game, { player: t2.P(0), sourceName: 'Vex' }, q, b2, () => 'no', 'k', 'T', {}, util);
  const g1 = hand(t2, 1).length; apply(t2, r, { stack0: s2.id, vexB163A: b2.vexB163A });
  check('they say no: countered, no draw', t2.game.stack.length === 0 && hand(t2, 1).length === g1);
}

section("Lay Bare: counter target spell; look at its controller's hand");
{
  const r = comp("Counter target spell. Look at its controller's hand.", 'Lay Bare');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'reveal-hand' && e.playerBind === 'lbB163A'), JSON.stringify(r));
  const q = r.requirements.find(x => x.kind === 'b163A-spell-controller');
  const t = base(); const c = mk(t, 1, 'hand', SC('Spell', 'Sorcery')); hand(t, 1).splice(hand(t, 1).indexOf(c), 1); t.game.stack = [{ id: 'sx1', kind: 'spell', card: c, controllerId: t.P(1).playerId }];
  const b = { stack0: 'sx1' }; gatherB163A(t.game, { player: t.P(0), sourceName: 'Lay Bare' }, q, b, () => { throw new Error('no question'); }, 'k', 'T', {}, util);
  check("the hand to look at is the spell's controller's", b.lbB163A === t.P(1).playerId);
  const res = applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, stack0: 'sx1', lbB163A: b.lbB163A });
  check('countered, and the hand was shown', t.game.stack.length === 0 && /reveals their hand/.test(JSON.stringify(res?.notes || res)), JSON.stringify(res)?.slice(0, 200));
}

section('Splinter: exile target artifact and every card with that name from its controller\'s graveyard, hand and library');
{
  const txt = "Exile target artifact. Search its controller's graveyard, hand, and library for all cards with the same name as that artifact and exile them. Then that player shuffles.";
  const r = comp(txt, 'Splinter');
  check('compiles with one artifact target', r.supported && r.effects[0].kind === 'b163A-splinter' && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  const rock = mk(t, 1, 'battlefield', SC('Sol Ring', 'Artifact', '', { cmc: 1 }));
  const inGy = mk(t, 1, 'graveyard', SC('Sol Ring', 'Artifact')); const inHand = mk(t, 1, 'hand', SC('Sol Ring', 'Artifact')); const inLib = mk(t, 1, 'library', SC('Sol Ring', 'Artifact'));
  const mine = mk(t, 0, 'hand', SC('Sol Ring', 'Artifact')); const other = mk(t, 1, 'hand', SC('Mind Stone', 'Artifact'));
  const named = z => t.P(1).deck[z].filter(c => definitionFor(t.game, c).name === 'Sol Ring').length;
  const total = ['battlefield', 'graveyard', 'hand', 'remainingLibrary'].reduce((n, z) => n + named(z), 0);
  apply(t, r, { target0: rock.instanceId });
  check('every Sol Ring of theirs (battlefield, graveyard, hand, library) is exiled', total >= 4 && named('exile') === total && ['battlefield', 'graveyard', 'hand', 'remainingLibrary'].every(z => named(z) === 0) && !bf(t, 1).includes(rock) && !gy(t, 1).includes(inGy) && !hand(t, 1).includes(inHand) && !lib(t, 1).includes(inLib), `${total} -> ${named('exile')}`);
  check('my own Sol Ring and their other cards stay', hand(t, 0).includes(mine) && hand(t, 1).includes(other));
}

section('Firefright Mage: target creature can\'t be blocked this turn except by artifact creatures and/or red creatures');
{
  const r = comp("Target creature can't be blocked this turn except by artifact creatures and/or red creatures.", 'Firefright Mage');
  check('compiles with one creature target', r.supported && r.requirements.length === 1 && r.effects[0].restriction === 'b163A-except-artifact-red', JSON.stringify(r));
  const t = base(); const atk = mk(t, 0, 'battlefield', CRE('Attacker')); const red = mk(t, 1, 'battlefield', CRE('Red', 2, 2, { colors: ['R'] })); const art = mk(t, 1, 'battlefield', CRE('Golem', 2, 2, { type: 'Artifact Creature — Golem' }));
  const green = mk(t, 1, 'battlefield', CRE('Green', 2, 2, { colors: ['G'] })); const both = mk(t, 1, 'battlefield', CRE('Both', 2, 2, { type: 'Artifact Creature — Golem', colors: ['R'] }));
  const can = (b, a = atk) => rules.validateBlock({ blocker: b, definition: t.game.cardDefinitions[b.definitionId], attackerDefinition: t.game.cardDefinitions[a.definitionId], attacker: a }).reasons;
  check('before: anything blocks', !can(green).length);
  apply(t, r, { target0: atk.instanceId });
  check('red and artifact creatures (and red artifact ones) can block; the green one cannot', !can(red).length && !can(art).length && !can(both).length && can(green).length === 1 && /artifact creatures and\/or red/.test(can(green)[0]), JSON.stringify([can(red), can(art), can(green)]));
  const other = mk(t, 0, 'battlefield', CRE('Other'));
  check('another attacker is not restricted', !can(green, other).length);
}

section('Tolarian Entrancer: gain control of the creature that blocked it at end of combat');
{
  const trig = 'Whenever this creature becomes blocked by a creature, gain control of that creature at end of combat.';
  const r = comp('Gain control of that creature at end of combat.', 'Tolarian Entrancer');
  check('compiles to a delayed end-of-combat effect', r.supported && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'end-combat', JSON.stringify(r));
  const t = base(); const ent = mk(t, 0, 'battlefield', SC('Tolarian Entrancer', 'Creature — Human Wizard', trig, { p: 1, t: 1 })); const bl = mk(t, 1, 'battlefield', CRE('Bear', 2, 4)); const bl2 = mk(t, 1, 'battlefield', CRE('Bear2', 2, 4));
  queueTriggers(t.game, { type: 'blocks', blockerId: bl.instanceId, attackerId: ent.instanceId, sourceId: bl.instanceId, controllerId: t.P(1).playerId });
  const mine = (t.game.pendingTriggers || []).filter(x => x.sourceId === ent.instanceId);
  check('the trigger fires once for the blocker', mine.length === 1, String(mine.length));
  const b = triggerBindings(t.game, mine[0]);
  check('"that creature" is the blocker', b.thatCard === bl.instanceId, String(b.thatCard));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('nothing changes yet', bf(t, 1).includes(bl) && !bf(t, 0).includes(bl));
  t.game.pendingTriggers = [];
  const due = queueTriggers(t.game, { type: 'end-combat', playerId: t.P(0).playerId });
  check('a delayed trigger comes due at end of combat', due.length === 1, String(due.length));
  if (due.length === 1) { applyEffects(t.game, t.P(0).playerId, due[0].compiled.effects, { sourceId: ent.instanceId }); check('…and I now control the blocker (the other one is untouched)', bf(t, 0).includes(bl) && !bf(t, 1).includes(bl) && bf(t, 1).includes(bl2)); }
  // the blocker died in the meantime
  const t2 = base(); const e2 = mk(t2, 0, 'battlefield', SC('Tolarian Entrancer', 'Creature — Human Wizard', trig, { p: 1, t: 1 })); const bl3 = mk(t2, 1, 'battlefield', CRE('Bear', 2, 4));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { thatCard: bl3.instanceId, sourceId: e2.instanceId });
  bf(t2, 1).splice(bf(t2, 1).indexOf(bl3), 1); gy(t2, 1).push(bl3); bl3.zone = 'graveyard';
  const due2 = queueTriggers(t2.game, { type: 'end-combat', playerId: t2.P(0).playerId });
  let err = null; try { for (const d of due2) applyEffects(t2.game, t2.P(0).playerId, d.compiled.effects, { sourceId: e2.instanceId }); } catch (e) { err = e; }
  check('if the blocker is gone nothing happens (no error)', !err && gy(t2, 1).includes(bl3), String(err));
}

section('Jett Reno: surveil 1; if her power is 4 or greater, draw a card instead');
{
  const r = comp('Surveil 1. If her power is 4 or greater, instead draw a card.', 'Jett Reno, Problem Solver');
  check('compiles', r.supported && r.effects.map(e => e.kind).join() === 'condition,surveil,condition,draw', JSON.stringify(r.effects));
  const t = base(); const jett = mk(t, 0, 'battlefield', CRE('Jett Reno, Problem Solver', 1, 3)); const top = lib(t, 0)[0]; const h0 = hand(t, 0).length;
  apply(t, r, { sourceId: jett.instanceId, surveil0: { top: [top.instanceId], graveyard: [] } });
  check('power 1: surveils (card stays on top), no draw', hand(t, 0).length === h0 && lib(t, 0)[0] === top, `${h0} -> ${hand(t, 0).length}`);
  jett.counters = { '+1/+1': 3 };
  apply(t, r, { sourceId: jett.instanceId, surveil0: { top: [], graveyard: [] } });
  check('power 4: draws a card instead of surveilling', hand(t, 0).length === h0 + 1 && lib(t, 0)[0] !== top || hand(t, 0).includes(top), `${h0} -> ${hand(t, 0).length}`);
}

section('Disciple of Phenax: the player reveals cards equal to your devotion; you choose one; they discard it');
{
  const txt = 'Target player reveals a number of cards from their hand equal to your devotion to black. You choose one of them. That player discards that card.';
  const r = comp(txt, 'Disciple of Phenax');
  const q = r.requirements.find(x => x.kind === 'b163A-reveal-pick');
  check('compiles', r.supported && !!q && r.effects[0].kind === 'hand-pick-move' && r.effects[0].cardsBind === q.bind && r.effects[0].to === 'graveyard', JSON.stringify(r));
  const setup = (n) => { const t = base(); for (let i = 0; i < n; i++) mk(t, 0, 'battlefield', SC(`Pit${i}`, 'Enchantment', '', { cost: '{B}', colors: ['B'] })); const h = [0, 1, 2, 3].map(i => mk(t, 1, 'hand', SC(`Card${i}`, 'Sorcery'))); return { t, h }; };
  { // devotion 2, hand 4: the target player picks 2 to reveal, I pick one of those
    const { t, h } = setup(2); const asked = []; const b = { player0: t.P(1).playerId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'Disciple of Phenax' }, q, b, (k, f) => { const d = f(); asked.push(d); return d.kind === 'choose-many' ? [h[1].instanceId, h[3].instanceId] : d.options[1].id; }, 'k', 'T', {}, util);
    check('the TARGET player is asked for 2 cards first, then I choose one of the two shown', asked.length === 2 && asked[0].playerId === t.P(1).playerId && asked[0].min === 2 && asked[0].max === 2 && !asked[1].playerId && asked[1].options.length === 2 && asked[1].options.every(o => [h[1].instanceId, h[3].instanceId].includes(o.id)), JSON.stringify(asked.map(a => [a.kind, a.playerId, a.options?.length])));
    check('my pick is bound', b[q.bind].length === 1 && b[q.bind][0] === h[3].instanceId, JSON.stringify(b[q.bind]));
    const n1 = hand(t, 1).length; apply(t, r, { player0: t.P(1).playerId, [q.bind]: b[q.bind] });
    check('that card is discarded, the others stay', hand(t, 1).length === n1 - 1 && gy(t, 1).includes(h[3]) && hand(t, 1).includes(h[1]));
  }
  { // devotion 5 >= hand size 4: everything is revealed, no question for them
    const { t, h } = setup(5); const asked = []; const b = { player0: t.P(1).playerId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'x' }, q, b, (k, f) => { const d = f(); asked.push(d); return d.options[0].id; }, 'k', 'T', {}, util);
    check('whole hand revealed: only I am asked, with all four cards', asked.length === 1 && !asked[0].playerId && asked[0].options.length === 4);
  }
  { // devotion 0: nothing revealed, nothing discarded
    const { t, h } = setup(0); const b = { player0: t.P(1).playerId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'x' }, q, b, () => { throw new Error('no question expected'); }, 'k', 'T', {}, util);
    const n1 = hand(t, 1).length; apply(t, r, { player0: t.P(1).playerId, [q.bind]: b[q.bind] });
    check('devotion 0: no card is discarded', hand(t, 1).length === n1 && b[q.bind].length === 0);
  }
  { // one card in hand
    const t = base(); mk(t, 0, 'battlefield', SC('Pit', 'Enchantment', '', { cost: '{B}', colors: ['B'] })); const only = mk(t, 1, 'hand', SC('Only', 'Sorcery')); const b = { player0: t.P(1).playerId };
    const hs = hand(t, 1).filter(c => c !== only); for (const c of hs) hand(t, 1).splice(hand(t, 1).indexOf(c), 1);
    gatherB163A(t.game, { player: t.P(0), sourceName: 'x' }, q, b, () => { throw new Error('no question expected'); }, 'k', 'T', {}, util);
    check('a one-card hand: no question, that card is chosen', b[q.bind][0] === only.instanceId);
  }
}

section('Akuta, Born of Ash: at your upkeep, with more cards in hand than each opponent, you may sacrifice a Swamp to return it from the graveyard');
{
  const txt = 'If you have more cards in hand than each opponent, you may sacrifice a Swamp. If you do, return this creature from your graveyard to the battlefield.';
  const r = comp(txt, 'Akuta, Born of Ash'); const q = r.requirements[0];
  check('compiles with a Swamp choice', r.supported && r.effects[0].kind === 'b163A-sac-return' && q.subtype === 'Swamp', JSON.stringify(r));
  check('the card name reads the same', comp(txt.replace('this creature', 'Akuta'), 'Akuta, Born of Ash').supported);
  const setup = (mine, theirs) => { const t = base(); const ak = mk(t, 0, 'graveyard', SC('Akuta, Born of Ash', 'Legendary Creature — Spirit', '', { p: 3, t: 3 })); const sw = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp')); const fo = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    hand(t, 0).splice(0); hand(t, 1).splice(0); for (let i = 0; i < mine; i++) mk(t, 0, 'hand', SC(`M${i}`, 'Sorcery')); for (let i = 0; i < theirs; i++) mk(t, 1, 'hand', SC(`T${i}`, 'Sorcery')); return { t, ak, sw, fo }; };
  { const { t, ak, sw, fo } = setup(3, 2); const asked = []; const b = { sourceId: ak.instanceId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'Akuta' }, q, b, (k, f) => { asked.push(f()); return sw.instanceId; }, 'k', 'T', {}, util);
    check('asked once; only the Swamp (not the Forest) can be sacrificed, and I may decline', asked.length === 1 && asked[0].options.some(o => o.id === sw.instanceId) && !asked[0].options.some(o => o.id === fo.instanceId) && asked[0].options.some(o => o.id === 'none'));
    apply(t, r, { sourceId: ak.instanceId, [q.bind]: b[q.bind] });
    check('the Swamp is sacrificed and Akuta returns', gy(t, 0).includes(sw) && bf(t, 0).includes(ak) && !gy(t, 0).includes(ak), JSON.stringify(gy(t, 0).map(c => c.instanceId)));
  }
  { const { t, ak, sw } = setup(3, 2); const b = { sourceId: ak.instanceId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'Akuta' }, q, b, () => 'none', 'k', 'T', {}, util);
    apply(t, r, { sourceId: ak.instanceId, [q.bind]: b[q.bind] });
    check('I decline: nothing is sacrificed, Akuta stays in the graveyard', bf(t, 0).includes(sw) && gy(t, 0).includes(ak)); }
  { const { t, ak, sw } = setup(2, 2); const b = { sourceId: ak.instanceId };
    gatherB163A(t.game, { player: t.P(0), sourceName: 'Akuta' }, q, b, () => { throw new Error('no question expected'); }, 'k', 'T', {}, util);
    apply(t, r, { sourceId: ak.instanceId, [q.bind]: sw.instanceId });
    check('an equal hand size: no question, and even a forced answer does nothing', bf(t, 0).includes(sw) && gy(t, 0).includes(ak)); }
  { const t = base(); const ak = mk(t, 0, 'graveyard', SC('Akuta, Born of Ash', 'Legendary Creature — Spirit', 'Haste\nAt the beginning of your upkeep, if you have more cards in hand than each opponent, you may sacrifice a Swamp. If you do, return Akuta from your graveyard to the battlefield.', { p: 3, t: 3 }));
    t.game.activePlayerId = t.P(0).playerId; queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId });
    check('the upkeep trigger fires from the graveyard', (t.game.pendingTriggers || []).some(x => x.sourceId === ak.instanceId), String((t.game.pendingTriggers || []).length)); t.game.pendingTriggers = []; }
  { const t = base(3); const ak = mk(t, 0, 'graveyard', SC('Akuta, Born of Ash', 'Legendary Creature — Spirit', '', { p: 3, t: 3 })); const sw = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
    for (const i of [0, 1, 2]) hand(t, i).splice(0); for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC(`M${i}`, 'Sorcery')); for (let i = 0; i < 2; i++) mk(t, 1, 'hand', SC(`T${i}`, 'Sorcery')); for (let i = 0; i < 3; i++) mk(t, 2, 'hand', SC(`U${i}`, 'Sorcery'));
    apply(t, r, { sourceId: ak.instanceId, [q.bind]: sw.instanceId });
    check('one opponent has as many cards: no return', bf(t, 0).includes(sw) && gy(t, 0).includes(ak)); }
  { const { t, ak, sw } = setup(3, 2); mk(t, 0, 'battlefield', SC('Swamp2', 'Basic Land — Swamp')); bf(t, 0).splice(bf(t, 0).indexOf(sw), 1); const pool = bf(t, 0).filter(c => /Swamp/.test(t.game.cardDefinitions[c.definitionId].typeLine));
    gy(t, 0).splice(gy(t, 0).indexOf(ak), 1); bf(t, 0).push(ak);
    apply(t, r, { sourceId: ak.instanceId, [q.bind]: pool[0].instanceId });
    check('it is not in the graveyard (on the battlefield): nothing is sacrificed', bf(t, 0).includes(pool[0]) && !gy(t, 0).includes(pool[0])); }
}

done();
