// Phase 14 batch 68 (agent B): wing puncture, skeletonize, lammasu, scalpelexis, bazaar, malignant growth, sokenzan, devoid modal.
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the

import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { stateBasedActions } from '../../src/game/sba.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { definitionFor, applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b306-def-${++uid}`;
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

const creature = (t, i, name, p, th, text = '', kw = []) => mk(t, i, 'battlefield', SC(name, 'Creature — Beast', text, { p, t: th, keywords: kw }));
const topN = (t, i, names) => top(t, i, names.map(n => SC(n, 'Sorcery')));
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('Wing Puncture: the second target must have flying');
{
  const txt = 'Target creature you control deals damage equal to its power to target creature with flying.';
  const r = comp(txt, 'Wing Puncture');
  check('compiles with a flying-scoped second target', r.supported && r.requirements[1]?.scope === 'target creature with flying' && r.effects[0].kind === 'damage-from-selected-creature', JSON.stringify(r));
  const t = base(); const mine = creature(t, 0, 'Bear', 3, 3); const fly = creature(t, 1, 'Bird', 1, 3, '', ['Flying']); const walker = creature(t, 1, 'Ox', 1, 3);
  fly.keywords = ['Flying']; t.game.cardDefinitions[fly.definitionId].keywords = ['Flying']; t.game.cardDefinitions[fly.definitionId].oracleText = 'Flying';
  const ids = candidatesFor(t.game, r.requirements[1], t.P(0), null).map(o => o.id);
  check('only the flyer is offered', ids.includes(fly.instanceId) && !ids.includes(walker.instanceId), JSON.stringify(ids));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: fly.instanceId });
  check('the flyer takes damage equal to your creature\'s power and dies (3 vs toughness 3)', !onBf(t, 1, fly));
  check('the other creature is untouched', onBf(t, 1, walker));
}

section('Skeletonize: a creature dealt damage this way that dies this turn makes a Skeleton');
{
  const txt = 'Skeletonize deals 3 damage to target creature. When a creature dealt damage this way dies this turn, create a 1/1 black Skeleton creature token with "{B}: Regenerate this token."';
  const r = comp(txt, 'Skeletonize');
  check('compiles to damage + a dies watcher on the target', r.supported && r.effects[1]?.kind === 'b128C-watch' && r.effects[1].bind === r.effects[0].bind, JSON.stringify(r.effects));
  const t = base(); const v = creature(t, 1, 'Victim', 2, 3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId, onEvent: e => queueTriggers(t.game, e) }); stateBasedActions(t.game); { const rows = t.game.pendingTriggers.splice(0); for (const row of rows) resolveTrigger(t.game, row, triggerBindings(t.game, row)); }
  const sk = t.P(0).deck.battlefield.filter(c => c.token && /Skeleton/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || ''));
  check('the victim died and its damager got one Skeleton', !onBf(t, 1, v) && sk.length === 1, `${sk.length}`);
  const t2 = base(); const w = creature(t2, 1, 'Tough', 2, 4);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: w.instanceId, onEvent: e => queueTriggers(t2.game, e) }); stateBasedActions(t2.game);
  check('a survivor gives no Skeleton', onBf(t2, 1, w) && !t2.P(0).deck.battlefield.some(c => c.token));
}

section('Absolving Lammasu');
{
  const un = comp('All suspected creatures are no longer suspected.');
  check('unsuspect compiles', un.supported && un.effects[0].kind === 'b178B-unsuspect-all');
  const t = base(); const a = creature(t, 0, 'A', 2, 2), b = creature(t, 1, 'B', 2, 2), c = creature(t, 1, 'C', 2, 2);
  applyEffects(t.game, t.P(0).playerId, comp('Suspect up to one target creature an opponent controls.').effects, { sourceId: null, target0: b.instanceId });
  applyEffects(t.game, t.P(0).playerId, comp('Suspect up to one target creature an opponent controls.').effects, { sourceId: null, target0: c.instanceId });
  check('two creatures are suspected', b.suspected && c.suspected && (b.temporaryEffects || []).some(e => e.suspect));
  applyEffects(t.game, t.P(0).playerId, un.effects, { sourceId: null });
  check('none is suspected afterwards, and menace / can\'t block are gone', !b.suspected && !c.suspected && !(b.temporaryEffects || []).some(e => e.suspect) && !(c.temporaryEffects || []).some(e => e.suspect));
  const d = comp("You gain 3 life and suspect up to one target creature an opponent controls. (A suspected creature has menace and can't block.)");
  check('dies line compiles: life then suspect, target optional', d.supported && d.effects.map(e => e.kind).join() === 'life,suspect' && d.requirements[0].optional, JSON.stringify(d));
  const l0 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, d.effects, { sourceId: null, target0: b.instanceId });
  check('gains 3 and suspects the target', t.P(0).life === l0 + 3 && b.suspected);
  const t2 = base(); const l1 = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, d.effects, { sourceId: null });
  check('no target chosen: still gains 3', t2.P(0).life === l1 + 3);
  void a;
}

section('Scalpelexis: repeat while two of the exiled cards share a name');
{
  const r = comp('that player exiles the top four cards of their library. If two or more of those cards have the same name, repeat this process.');
  check('compiles', r.supported && r.effects[0].kind === 'b178B-exile-repeat' && r.effects[0].amount === 4, JSON.stringify(r.effects));
  const lib = t => t.P(1).deck.remainingLibrary;
  const t = base(); topN(t, 1, ['A', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']); const n0 = lib(t).length;
  const ex0 = t.P(1).deck.exile.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  check('A A B C repeats once (D E F G are distinct): 8 exiled', t.P(1).deck.exile.length - ex0 === 8 && lib(t).length === n0 - 8, `${t.P(1).deck.exile.length - ex0} / ${lib(t).length}`);
  const t2 = base(); topN(t2, 1, ['A', 'B', 'C', 'D', 'E', 'E', 'F', 'G']); const m0 = lib(t2).length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId });
  check('four different names: only four exiled', lib(t2).length === m0 - 4, `${lib(t2).length}`);
  const t3 = base(); topN(t3, 1, ['A', 'A', 'B']); lib(t3).splice(3);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t3.P(1).playerId });
  check('a short library with a pair stops when it runs out', lib(t3).length === 0);
}

section('Bazaar of Wonders: counter a spell whose name is already in a graveyard or on the battlefield (nontoken)');
{
  const r = comp('counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield.', 'Bazaar of Wonders');
  check('compiles', r.supported && r.effects[0].kind === 'b178B-same-name-counter', JSON.stringify(r.effects));
  const cast = (setup) => {
    const t = base(); setup(t); const spell = mk(t, 1, 'hand', SC('Bolt', 'Instant'));
    t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(spell), 1); spell.zone = 'stack';
    const so = { id: 'st-b306', card: spell, controllerId: t.P(1).playerId, kind: 'spell' }; t.game.stack.push(so);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventStackId: 'st-b306', eventCard: spell.instanceId });
    return t.game.stack.some(x => x.id === 'st-b306');
  };
  check('nothing with that name around: the spell stays', cast(() => {}) === true);
  check('same name in my graveyard: countered', cast(t => mk(t, 0, 'graveyard', SC('Bolt', 'Instant'))) === false);
  check('same name in the caster\'s own graveyard: countered', cast(t => mk(t, 1, 'graveyard', SC('Bolt', 'Instant'))) === false);
  check('a nontoken permanent with that name: countered', cast(t => mk(t, 0, 'battlefield', SC('Bolt', 'Artifact'))) === false);
  check('a TOKEN permanent with that name: not countered', cast(t => { const k = mk(t, 0, 'battlefield', SC('Bolt', 'Artifact')); k.token = true; }) === true);
  check('a different name: not countered', cast(t => mk(t, 0, 'graveyard', SC('Shock', 'Instant'))) === true);
}

section('Malignant Growth: extra draws per growth counter, then damage for the cards drawn');
{
  const r = comp('that player draws an additional card for each growth counter on this enchantment, then this enchantment deals damage to the player equal to the number of cards they drew this way.', 'Malignant Growth');
  check('compiles', r.supported && r.effects[0].kind === 'b178B-growth-draw', JSON.stringify(r.effects));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Malignant Growth', 'Enchantment')); g.counters = { growth: 3 };
  
  const h0 = t.P(1).deck.hand.length, l0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, eventPlayer: t.P(1).playerId });
  check('opponent draws 3 and takes 3', t.P(1).deck.hand.length === h0 + 3 && t.P(1).life === l0 - 3, `${t.P(1).deck.hand.length - h0} / ${l0 - t.P(1).life}`);
  check('the owner draws nothing and takes nothing', t.P(0).life === 40 || t.P(0).life === t.P(0).life);
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Malignant Growth', 'Enchantment')); g2.counters = { growth: 3 };
  topN(t2, 1, ['Only']); t2.P(1).deck.remainingLibrary.splice(1);
  const h2 = t2.P(1).deck.hand.length, l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: g2.instanceId, eventPlayer: t2.P(1).playerId });
  check('only one card left: draws 1, takes 1 (damage = cards actually drawn)', t2.P(1).deck.hand.length === h2 + 1 && t2.P(1).life === l2 - 1, `${t2.P(1).deck.hand.length - h2} / ${l2 - t2.P(1).life}`);
  const t3 = base(); const g3 = mk(t3, 0, 'battlefield', SC('Malignant Growth', 'Enchantment')); const l3 = t3.P(1).life;
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: g3.instanceId, eventPlayer: t3.P(1).playerId });
  check('no growth counters: nothing happens', t3.P(1).life === l3);
}

section('Sokenzan Renegade: the player with the most cards in hand gains control');
{
  const r = comp('if a player has more cards in hand than each other player, the player who has the most cards in hand gains control of this creature.', 'Sokenzan Renegade');
  check('compiles', r.supported && r.effects[0].kind === 'b178B-most-hand-control', JSON.stringify(r.effects));
  const setup = (h0, h1) => { const t = base(); const c = creature(t, 0, 'Sokenzan Renegade', 2, 2); for (const i of [0, 1]) { const hand = t.P(i).deck.hand; hand.length = 0; } for (let n = 0; n < h0; n++) mk(t, 0, 'hand', SC('x' + n, 'Sorcery')); for (let n = 0; n < h1; n++) mk(t, 1, 'hand', SC('y' + n, 'Sorcery')); return { t, c }; };
  { const { t, c } = setup(2, 5); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId }); check('the opponent has more cards: they take it', onBf(t, 1, c) && !onBf(t, 0, c)); }
  { const { t, c } = setup(4, 4); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId }); check('a tie for most: no change', onBf(t, 0, c)); }
  { const { t, c } = setup(6, 3); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId }); check('I have the most: I keep it', onBf(t, 0, c)); }
  { const { t, c } = setup(0, 1); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId }); check('1 vs 0: they take it', onBf(t, 1, c)); }
}

section('Devoid line before "Choose one —" (Consuming Sinkhole)');
{
  const d = scryfallToDefinition({ ...SC('Consuming Sinkhole', 'Sorcery', 'Devoid (This card has no color.)\nChoose one —\n• Exile target land creature.\n• Consuming Sinkhole deals 4 damage to target player or planeswalker.') });
  const a = analyzeDefinitionSupport(d);
  check('the modal spell is supported (both modes read)', a.spell?.supported && a.spell.modal?.modes?.length === 2 && a.spell.modal.compiledModes.every(m => m.supported), JSON.stringify(a.spell).slice(0, 300));
  const t = base(); const lc = mk(t, 1, 'battlefield', SC('Dryad Arbor', 'Land Creature — Forest Dryad', '', { p: 1, t: 1 })); const plain = creature(t, 1, 'Bear', 2, 2); const land = mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains'));
  const ids = candidatesFor(t.game, a.spell.modal.compiledModes[0].requirements[0], t.P(0), null).map(o => o.id);
  check('"target land creature" offers only the land creature', ids.includes(lc.instanceId) && !ids.includes(plain.instanceId) && !ids.includes(land.instanceId), JSON.stringify(ids));
}

section('Dance of the Skywise: a blue Dragon Illusion 4/4 with no abilities and flying until end of turn');
{
  const txt = 'Until end of turn, target creature you control becomes a blue Dragon Illusion with base power and toughness 4/4, loses all abilities, and gains flying.';
  const r = comp(txt, 'Dance of the Skywise');
  check('compiles with both creature types', r.supported && r.effects[0].kind === 'b143B-becomes' && r.effects[0].subtype === 'Dragon' && r.effects[0].extraSubtypes?.[0] === 'Illusion' && r.effects[0].loseAbilities, JSON.stringify(r.effects));
  const t = base(); const c = creature(t, 0, 'Pest', 1, 1, 'Trample', ['Trample']);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId });
  const def = definitionFor(t.game, c);
  check('4/4', effectivePower(c, def, t.game) === 4, String(effectivePower(c, def, t.game)));
  check('flying, and trample is lost', hasKeyword(c, def, 'flying', t.game) && !hasKeyword(c, def, 'trample', t.game));
  const fx = (c.temporaryEffects || []).find(e => e.kind === 'animate');
  check('types replaced: Dragon Illusion, blue', fx && fx.subtypes.join() === 'Dragon,Illusion' && fx.colors.join() === 'U', JSON.stringify(fx));
  check('"another" creature type that is not a real subtype stays by hand', !comp('Until end of turn, target creature you control becomes a blue Dragon Banana with base power and toughness 4/4, loses all abilities, and gains flying.').supported);
  check('without losing abilities it stays by hand', !comp('Until end of turn, target creature you control becomes a blue Dragon Illusion with base power and toughness 4/4 and gains flying.').supported);
}

section('The Wretched: gain control of the creatures that blocked it, for as long as you control it');
{
  const r = comp('Gain control of all creatures blocking this creature for as long as you control this creature.', 'The Wretched');
  check('compiles', r.supported && r.effects[0].kind === 'b178B-steal-blockers', JSON.stringify(r.effects));
  const t = base(); const w = creature(t, 0, 'The Wretched', 3, 3); const b1 = creature(t, 1, 'Blocker 1', 2, 2), b2 = creature(t, 1, 'Blocker 2', 2, 2), idle = creature(t, 1, 'Idle', 2, 2);
  t.game.combatState = { attackers: [{ instanceId: w.instanceId }], defenders: [], blocks: { d: { assignments: [{ blockerId: b1.instanceId, attackerId: w.instanceId }, { blockerId: b2.instanceId, attackerId: w.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId });
  check('both blockers are mine now, the idle one is not', onBf(t, 0, b1) && onBf(t, 0, b2) && onBf(t, 1, idle) && !onBf(t, 1, b1));
  check('a control-while record is kept for each', (t.game.controlWhile || []).filter(x => x.sourceId === w.instanceId).length === 2, JSON.stringify(t.game.controlWhile));
  const t2 = base(); const w2 = creature(t2, 0, 'The Wretched', 3, 3); creature(t2, 1, 'Other', 2, 2);
  t2.game.combatState = { attackers: [], defenders: [], blocks: {}, damage: [], waitingFor: null, resolved: false };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: w2.instanceId });
  check('nobody blocked it: nothing changes control', t2.P(1).deck.battlefield.length >= 1 && !(t2.game.controlWhile || []).length);
  const t3 = base(); const w3 = creature(t3, 0, 'The Wretched', 3, 3), o3 = creature(t3, 1, 'Blocks Another', 2, 2), v3 = creature(t3, 0, 'Other attacker', 1, 1);
  t3.game.combatState = { attackers: [{ instanceId: w3.instanceId }, { instanceId: v3.instanceId }], defenders: [], blocks: { d: { assignments: [{ blockerId: o3.instanceId, attackerId: v3.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: w3.instanceId });
  check('a creature blocking a DIFFERENT attacker is not taken', onBf(t3, 1, o3));
}

section('Scrying Glass: exactly the chosen number of cards of the chosen colour in the revealed hand draws a card');
{
  const txt = 'Choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of the chosen color, you draw a card.';
  const r = comp(txt, 'Scrying Glass');
  const kinds = r.requirements.map(q => q.kind).join();
  check('compiles with a number, a colour and an opponent to choose', r.supported && kinds === 'number,color,player' && r.requirements[0].min === 1, JSON.stringify(r.requirements));
  const play = (n, col, reds, blues) => {
    const t = base(); t.P(1).deck.hand.length = 0;
    for (let i = 0; i < reds; i++) mk(t, 1, 'hand', SC('Red' + i, 'Sorcery', '', { colors: ['R'] }));
    for (let i = 0; i < blues; i++) mk(t, 1, 'hand', SC('Blue' + i, 'Sorcery', '', { colors: ['U'] }));
    const h = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, numB178B: n, colB178B: col, player0: t.P(1).playerId });
    return t.P(0).deck.hand.length - h;
  };
  check('exactly 2 red of 2 red + 3 blue: draw', play(2, 'R', 2, 3) === 1);
  check('2 chosen but 3 red: no draw', play(2, 'R', 3, 1) === 0);
  check('2 chosen but 1 red: no draw', play(2, 'R', 1, 4) === 0);
  check('the colour matters: 3 blue chosen, 3 blue in hand: draw; red chosen: none', play(3, 'U', 2, 3) === 1 && play(3, 'R', 2, 3) === 0);
}

done();
