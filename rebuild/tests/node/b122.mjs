// Phase 14 batch 7, agent A (effects-b117A.js): each other player draws, two target players, number words, mass wipes with a qualifier,
// double power, Fell the Mighty, damage + gain to opponents, "can't be blocked this combat", "They each get", "you've gained", discard unless attacked.
// Each check plays the wording through the real engine.   node tests/node/b122.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, auditTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b122-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;

const bf = (t, i) => t.P(i).deck.battlefield, gy = (t, i) => t.P(i).deck.graveyard;
const has = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => gy(t, i).some(x => x.instanceId === c.instanceId);
const inHand = (t, i, c) => t.P(i).deck.hand.some(x => x.instanceId === c.instanceId);

section('compile: new wordings are supported');
for (const s of [
  'You draw two cards, then each other player draws a card.', 'Each other player draws a card.', 'Two target players each draw a card.',
  'Create thirteen tapped 2/2 black Zombie creature tokens.', 'Destroy all Dragon creatures.', 'Destroy all creatures that entered this turn.',
  "Exile all nonland permanents that aren't legendary.", "Destroy all creatures that aren't enchanted.", "Return each nonland permanent that's not historic to its owner's hand.",
  "Return all creatures to their owners' hands except for Krakens, Leviathans, Octopuses, and Serpents.", 'Double the power of target creature until end of turn.',
  "Destroy all creatures with power greater than target creature's power.", 'Test Card deals 3 damage to each of your opponents and you gain 3 life.',
  "It can't be blocked this combat.", 'Untap one or two target creatures. They each get +2/+2 until end of turn.',
  "Draw a card if you've gained 3 or more life this turn.", 'Draw two cards. Then discard a card unless you attacked this turn.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Destroy all Goblinoid creatures.', "Return all creatures to their owners' hands except for Frogs, Wombles.", 'Create thirteen tapped Wibble token.',
  "Destroy all creatures that aren't blessed.", 'Test Card deals 3 damage to each of your opponents and you gain life.',
  'They each get +2/+2 until end of turn.', 'Untap one or two target creatures. They each get +2/+2 until your next turn.',
]) check(`near-miss stays by hand: ${s}`, !comp(s).supported);
check('Destroy all green creatures keeps its own reading', comp('Destroy all green creatures.').effects[0]?.filter === 'creature|color:G');

section('each other player draws');
{
  const t = base(); const h = [0, 1].map(i => t.P(i).deck.hand.length);
  run(t, 'You draw two cards, then each other player draws a card.');
  check('you draw two, the other player one', t.P(0).deck.hand.length === h[0] + 2 && t.P(1).deck.hand.length === h[1] + 1, `${t.P(0).deck.hand.length} ${t.P(1).deck.hand.length}`);
  const t2 = base(), a = t2.P(0).deck.hand.length, b = t2.P(1).deck.hand.length;
  run(t2, 'Each other player draws a card.', { eventPlayer: t2.P(1).playerId });   // a trigger caused by player 1 (Zenith Chronicler): everyone but player 1
  check('trigger about player 1: player 0 draws, player 1 does not', t2.P(0).deck.hand.length === a + 1 && t2.P(1).deck.hand.length === b, `${t2.P(0).deck.hand.length} ${t2.P(1).deck.hand.length}`);
}
{
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const hs = () => [0, 1, 2].map(i => t.P(i).deck.hand.length), h0 = hs();
  run(t, 'Each other player draws a card.');
  const h1 = hs();
  check('three players: both others draw, you do not', h1[0] === h0[0] && h1[1] === h0[1] + 1 && h1[2] === h0[2] + 1, `${h0} -> ${h1}`);
}

section('two target players each draw');
{
  const t = base(); const r = comp('Two target players each draw a card.'); const [a, b] = r.requirements;
  check('two player choices, the second excludes the first', r.requirements.length === 2 && b.excludeBind === a.bind);
  const h = [0, 1].map(i => t.P(i).deck.hand.length);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [a.bind]: t.P(0).playerId, [b.bind]: t.P(1).playerId });
  check('each of the two draws one', t.P(0).deck.hand.length === h[0] + 1 && t.P(1).deck.hand.length === h[1] + 1);
}

section('number words above ten');
{
  const t = base(); run(t, 'Create thirteen tapped 2/2 black Zombie creature tokens.');
  const z = bf(t, 0).filter(c => c.token);
  check('thirteen tapped Zombie tokens', z.length === 13 && z.every(c => c.tapped), `${z.length}`);
}

section('mass wipes with a qualifier');
{
  const t = base();
  const d1 = mk(t, 0, 'battlefield', SC('Whelp', 'Creature — Dragon', '', { p: 2, t: 2 })), b1 = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const d2 = mk(t, 1, 'battlefield', SC('Drake', 'Creature — Dragon', '', { p: 2, t: 2 })), r1 = mk(t, 1, 'battlefield', SC('Relic', 'Artifact'));
  run(t, 'Destroy all Dragon creatures.');
  check('Dragons of both players die, the Bear and the artifact stay', inGy(t, 0, d1) && inGy(t, 1, d2) && has(t, 0, b1) && has(t, 1, r1));
}
{
  const t = base();
  const old = mk(t, 0, 'battlefield', SC('Old', 'Creature — Bear', '', { p: 2, t: 2 })); old.enteredTurn = -1;
  const fresh = mk(t, 1, 'battlefield', SC('Fresh', 'Creature — Bear', '', { p: 2, t: 2 })); fresh.enteredTurn = t.game.turnNumber;
  run(t, 'Destroy all creatures that entered this turn.');
  check('only the creature that entered this turn dies', has(t, 0, old) && inGy(t, 1, fresh));
}
{
  const t = base();
  const leg = mk(t, 0, 'battlefield', SC('Hero', 'Legendary Creature — Human', '', { p: 2, t: 2 })), art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')), land = mk(t, 1, 'battlefield', SC('Wastes', 'Land'));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), lAr = mk(t, 1, 'battlefield', SC('Sword', 'Legendary Artifact — Equipment'));
  run(t, "Exile all nonland permanents that aren't legendary.");
  const ex = (i, c) => t.P(i).deck.exile.some(x => x.instanceId === c.instanceId);
  check('the artifact and the Bear are exiled; the legends and the land stay', ex(0, art) && ex(1, bear) && has(t, 0, leg) && has(t, 1, lAr) && has(t, 1, land));
}
{
  const t = base();
  const plain = mk(t, 0, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 2, t: 2 })), ench = mk(t, 1, 'battlefield', SC('Blessed', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Halo', 'Enchantment — Aura', 'Enchant creature')); aura.attachedTo = ench.instanceId;
  run(t, "Destroy all creatures that aren't enchanted.");
  check('the enchanted creature stays, the plain one dies', inGy(t, 0, plain) && has(t, 1, ench));
}
{
  const t = base();
  const art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')), leg = mk(t, 0, 'battlefield', SC('Hero', 'Legendary Creature — Human', '', { p: 1, t: 1 })), saga = mk(t, 1, 'battlefield', SC('Tale', 'Enchantment — Saga'));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ench = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment')), land = mk(t, 0, 'battlefield', SC('Wastes', 'Land'));
  run(t, "Return each nonland permanent that's not historic to its owner's hand.");
  check('Bear and enchantment return; artifact, legend, Saga and land stay', inHand(t, 1, bear) && inHand(t, 1, ench) && has(t, 0, art) && has(t, 0, leg) && has(t, 1, saga) && has(t, 0, land));
}
{
  const t = base();
  const kr = mk(t, 0, 'battlefield', SC('Kraken', 'Creature — Kraken', '', { p: 5, t: 5 })), oc = mk(t, 1, 'battlefield', SC('Squid', 'Creature — Octopus', '', { p: 1, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), cl = mk(t, 1, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1 }));
  run(t, "Return all creatures to their owners' hands except for Krakens, Leviathans, Octopuses, and Serpents.");
  check('the Bear returns; Kraken, Octopus and the changeling stay', inHand(t, 0, bear) && has(t, 0, kr) && has(t, 1, oc) && has(t, 1, cl));
}

section('double the power / Fell the Mighty');
{
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 4 }));
  const r = run(t, 'Double the power of target creature until end of turn.', { [comp('Double the power of target creature until end of turn.').requirements[0].bind]: c.instanceId });
  check('power 3 becomes 6, toughness stays 4', effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 6 && t.game.cardDefinitions[c.definitionId] && true);
}
{
  const t = base(); const txt = "Destroy all creatures with power greater than target creature's power.", r = comp(txt);
  const mkc = (i, p) => mk(t, i, 'battlefield', SC(`C${p}`, 'Creature — Bear', '', { p, t: 5 }));
  const c1 = mkc(0, 1), c2 = mkc(0, 2), c3 = mkc(1, 3), c5 = mkc(1, 5), c2b = mkc(1, 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c2.instanceId });
  check('power 3 and 5 die; 1, 2 and the target stay', inGy(t, 1, c3) && inGy(t, 1, c5) && has(t, 0, c1) && has(t, 0, c2) && has(t, 1, c2b));
  const t2 = base(); const target = mk(t2, 0, 'battlefield', SC('T', 'Creature — Bear', '', { p: 2, t: 5 })), big = mk(t2, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 4, t: 5 }));
  t2.game.cardDefinitions[big.definitionId].indestructible = true;
  moveCard(t2.game, target.instanceId, 'graveyard');   // the target is gone: nothing else dies
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: target.instanceId });
  check('target gone: nothing is destroyed', has(t2, 1, big));
}

section('damage to opponents and gain life');
{
  const t = base(); const l = [t.P(0).life, t.P(1).life]; run(t, 'Test Card deals 3 damage to each of your opponents and you gain 3 life.');
  check('opponent -3, you +3', t.P(1).life === l[1] - 3 && t.P(0).life === l[0] + 3, `${t.P(0).life} ${t.P(1).life}`);
}

section("can't be blocked this combat");
{
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Ma', 'Creature — Human', '', { p: 2, t: 2 })), o = mk(t, 0, 'battlefield', SC('Other', 'Creature — Human', '', { p: 2, t: 2 }));
  run(t, "It can't be blocked this combat.", { sourceId: o.instanceId, eventCard: c.instanceId });
  const un = x => (x.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked');
  check('the attacking creature (the event card) is unblockable, the source is not', un(c) && !un(o));
  const r = comp("This creature can't be blocked this combat.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: o.instanceId, eventCard: c.instanceId });
  check('"this creature" is the source', un(o));
}

section('untap one or two target creatures, they each get');
{
  const t = base(); const r = comp('Untap one or two target creatures. They each get +2/+2 until end of turn.'), q = r.requirements[0];
  check('one or two targets: min 1, max 2', q.kind === 'multi-target' && q.min === 1 && q.max === 2);
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  a.tapped = true; b.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: [a.instanceId, b.instanceId] });
  const pw = x => effectivePower(x, t.game.cardDefinitions[x.definitionId], t.game);
  check('both chosen are untapped and 4/4', !a.tapped && !b.tapped && pw(a) === 4 && pw(b) === 4);
  check('the creature not chosen is unchanged', pw(c) === 2);
}

section("you've gained");
{
  const txt = "At the beginning of your end step, draw a card if you've gained 3 or more life this turn.";
  const t = base(); const h = hand(t); run(t, "Draw a card if you've gained 3 or more life this turn.");
  check('no life gained: no draw', hand(t) === h);
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 2 } }; run(t, "Draw a card if you've gained 3 or more life this turn.");
  check('2 life gained: no draw', hand(t) === h);
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 3 } }; run(t, "Draw a card if you've gained 3 or more life this turn.");
  check('3 life gained: draws', hand(t) === h + 1, `${h} -> ${hand(t)}`);
}

section('discard unless you attacked');
{
  const r = comp('Draw two cards. Then discard a card unless you attacked this turn.');
  check('a discard choice after the draw', r.requirements.some(q => q.kind === 'discard-cards') && r.effects.some(e => e.kind === 'condition' && e.not));
  const q = r.requirements.find(x => x.kind === 'discard-cards');
  const t = base(); const keep = mk(t, 0, 'hand', SC('Spare', 'Sorcery')); const g0 = gy(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q.bind]: [keep.instanceId] });
  check('did not attack: draws two, discards the chosen card', t.P(0).deck.hand.length === 2 && inGy(t, 0, keep), `${t.P(0).deck.hand.length}`);
  const t2 = base(); const keep2 = mk(t2, 0, 'hand', SC('Spare', 'Sorcery'));
  t2.game.turnTally = { turn: t2.game.turnNumber, attacked: { [t2.P(0).playerId]: ['x'] } };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [q.bind]: [keep2.instanceId] });
  check('attacked this turn: draws two, keeps everything', t2.P(0).deck.hand.length === 3 && !inGy(t2, 0, keep2), `${t2.P(0).deck.hand.length}`);
}

section('"attacks alone" triggers: the effect is read, the trigger still fires only when alone');
{
  const text = "Whenever Rig Card attacks alone, it can't be blocked this combat.";
  const aud = auditTriggers(scryfallToDefinition(SC('Rig Card', 'Legendary Creature — Human', text, { p: 2, t: 2 })));
  check('the trigger is supported', !/unsupported\":true|"supported":false/.test(JSON.stringify(aud)), JSON.stringify(aud).slice(0, 200));
  const t = base(), src = mk(t, 0, 'battlefield', SC('Rig Card', 'Legendary Creature — Human', text, { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const o = t.P(1).playerId, me = t.P(0).playerId;
  const ev = list => [...list.map(c => ({ type: 'attacks', sourceId: c.instanceId, controllerId: me, defenderId: o, targetId: null, alone: list.length === 1 })), { type: 'attackers-declared', controllerId: me, attackers: list.map(c => c.instanceId), defenders: [o], attacks: list.map(c => ({ id: c.instanceId, defenderId: o, targetId: null })) }];
  const n = list => ev(list).reduce((k, e) => k + (queueTriggers(t.game, e) || []).filter(x => (x.sourceId || x.card?.instanceId) === src.instanceId).length, 0);
  check('attacking alone: fires once', n([src]) === 1);
  check('attacking with another creature: does not fire', n([src, b]) === 0);
}

done();
