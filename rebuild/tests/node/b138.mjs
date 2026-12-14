// Phase 14 batch 12, agent B (rules long tail): new wordings from src/engine/effects-b122B.js, each played through the real engine.
//   node tests/node/b138.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(138);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b138-def-${++uid}`;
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
const hand = t => t.P(0).deck.hand.length;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const defOfCard = (t, c) => t.game.cardDefinitions[c.definitionId];
const tokens = (t, i = 0) => bf(t, i).filter(c => c.token || /^token:/.test(c.definitionId));

section('tokens: size and count from an amount');
{
  for (const s of [
    'Create an X/X black Horror creature token, where X is the number of creatures that died this turn.',
    'Create an X/X green Elemental creature token, where X is the greatest power among creatures you control.',
    'Create X X/X green Ooze creature tokens.',
    'Create an X/X green Ooze creature token.',
    'Create two tapped 1/1 white Spirit creature tokens with flying.',
    'Create a tapped 2/2 black Zombie creature token for each instant and sorcery card in your graveyard.',
    'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.',
  ]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
  check('N/X is not read', !comp('Create a 2/X green Ooze creature token.').supported);
}
{ // Miming Slime: X is the greatest power among creatures you control
  const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 5, t: 5 })); mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 2, t: 2 }));
  run(t, 'Create an X/X green Ooze creature token, where X is the greatest power among creatures you control.');
  const o = tokens(t); check('one Ooze', o.length === 1, `${o.length}`);
  check('5/5', effectivePower(o[0], defOfCard(t, o[0]), t.game) === 5 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 5);
}
{ // Spoils of Blood: counted as it resolves; zero makes a 0/0 that dies
  const t = base(); t.game.creaturesDied = { turn: t.game.turnNumber, n: 3 };
  run(t, 'Create an X/X black Horror creature token, where X is the number of creatures that died this turn.');
  const o = tokens(t); check('Horror 3/3', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3, `${o.length}`);
}
{ // Slime Molding / Gelatinous Genesis: X comes from the cost
  const t = base();
  const r = comp('Create X X/X green Ooze creature tokens.');
  check('asks for X', r.requirements.some(q => q.bind === 'X'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  const o = tokens(t); check('three Oozes of 3/3', o.length === 3 && o.every(c => effectivePower(c, defOfCard(t, c), t.game) === 3), `${o.length}`);
  const t2 = base(); const r2 = comp('Create an X/X green Ooze creature token.'); applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, X: 4 });
  const o2 = tokens(t2); check('one 4/4', o2.length === 1 && effectivePower(o2[0], defOfCard(t2, o2[0]), t2.game) === 4);
}
{ // Purphoros's Intervention style: X/1
  const t = base(); const r = comp('Create an X/1 red Elemental creature token with trample and haste.'); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 4 });
  const o = tokens(t); check('4/1 with trample and haste', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 4 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 1 && hasKeyword(o[0], defOfCard(t, o[0]), 'trample', t.game) && hasKeyword(o[0], defOfCard(t, o[0]), 'haste', t.game));
}
{ // tapped, counted
  const t = base();
  for (const n of ['A', 'B']) mk(t, 0, 'graveyard', SC(n, 'Instant'));
  mk(t, 0, 'graveyard', SC('C', 'Sorcery')); mk(t, 0, 'graveyard', SC('D', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, 'Create a tapped 2/2 black Zombie creature token for each instant and sorcery card in your graveyard.');
  const o = tokens(t); check('three tapped Zombies', o.length === 3 && o.every(c => c.tapped), `${o.length} ${o.map(c => c.tapped)}`);
  const t2 = base(); run(t2, 'Create two tapped 1/1 white Spirit creature tokens with flying.');
  const o2 = tokens(t2); check('two tapped flying Spirits', o2.length === 2 && o2.every(c => c.tapped && hasKeyword(c, defOfCard(t2, c), 'flying', t2.game)));
}
{ // Bladewing: one per creature card in the graveyard; none -> none
  const t = base(); mk(t, 0, 'graveyard', SC('D1', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('D2', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('I', 'Instant'));
  run(t, 'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.');
  const o = tokens(t); check('two menace tokens', o.length === 2 && o.every(c => hasKeyword(c, defOfCard(t, c), 'menace', t.game)), `${o.length}`);
  const t2 = base(); run(t2, 'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.');
  check('empty graveyard: none', tokens(t2).length === 0);
}
{ // Infinite Guideline Station: multicolored permanents
  const t = base(); mk(t, 0, 'battlefield', SC('Gold', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G', 'W'] })); mk(t, 0, 'battlefield', SC('Mono', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  run(t, 'Create a tapped 2/2 colorless Robot artifact creature token for each multicolored permanent you control.');
  const o = tokens(t); check('one Robot (the one multicolored permanent)', o.length === 1 && o[0].tapped, `${o.length}`);
}

{ // dies triggers that read the dead creature's own power / counters (Flesh Carver, Grakmaw, Unwilling Vessel): last known information
  for (const [txt, what] of [['Create an X/X black Horror creature token, where X is this creature\'s power.', 'power'], ['Create an X/X blue Spirit creature token with flying, where X is the number of counters on this creature.', 'counters'], ['Create an X/X black and green Hydra creature token, where X is the number of +1/+1 counters on Test Card.', '+1/+1 counters']]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Test Card', 'Creature — Human', '', { p: 1, t: 1 })); c.counters = { '+1/+1': 2 };
    moveCard(t.game, c.instanceId, 'graveyard', {});
    run(t, txt, { sourceId: c.instanceId, eventCard: c.instanceId, eventCounters: { '+1/+1': 2 } });
    const o = tokens(t); check(`dies: X is its ${what} (3 for power, 2 for counters)`, o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === (what === 'power' ? 3 : 2), `${o.length} ${o[0] && effectivePower(o[0], defOfCard(t, o[0]), t.game)} ${JSON.stringify(c.counters)}`);
  }
}
{ // the real death event: Flesh Carver with two +1/+1 counters makes a 3/3 Horror
  const t = base(); const fc = mk(t, 0, 'battlefield', SC('Flesh Carver', 'Creature — Human Wizard', 'When this creature dies, create an X/X black Horror creature token, where X is this creature\'s power.', { p: 1, t: 1 })); fc.counters = { '+1/+1': 2 };
  const evs = []; moveCard(t.game, fc.instanceId, 'graveyard', { onEvent: e => evs.push(e) });
  const ev = evs.find(e => e.type === 'dies' || (e.type === 'leaves-battlefield' && e.destination === 'graveyard')) || evs[0];
  const trg = collectTriggers(t.game, ev).filter(x => x.sourceId === fc.instanceId);
  check('Flesh Carver triggers on its own death', trg.length === 1, JSON.stringify(evs.map(e => e.type)));
  if (trg.length) {
    const b = triggerBindings(t.game, trg[0]); const r = comp('Create an X/X black Horror creature token, where X is this creature\'s power.');
    applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, sourceId: fc.instanceId });
    const o = tokens(t); check('Horror is 3/3 (last known power)', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3, `${o.length} ${o[0] && effectivePower(o[0], defOfCard(t, o[0]), t.game)}`);
  }
}
{ // Metallurgic Summonings: X is the mana value of the spell that was cast
  const t = base(); const ms = mk(t, 0, 'battlefield', SC('Summonings', 'Enchantment', 'Whenever you cast an instant or sorcery spell, create an X/X colorless Construct artifact creature token, where X is that spell\'s mana value.'));
  const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { cmc: 4, mana: '{3}{R}' }));
  const trg = collectTriggers(t.game, { type: 'spell-cast', sourceId: spell.instanceId, controllerId: t.P(0).playerId, typeLine: 'Sorcery', manaValue: 4 });
  check('Summonings triggers on a cast', trg.length === 1, JSON.stringify(trg.map(x => x.sourceId)));
  if (trg.length) {
    applyEffects(t.game, t.P(0).playerId, comp('Create an X/X colorless Construct artifact creature token, where X is that spell\'s mana value.').effects, { ...triggerBindings(t.game, trg[0]), sourceId: ms.instanceId });
    const o = tokens(t); check('a 4/4 Construct (the spell\'s mana value)', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 4 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 4, `${o.length}`);
  }
}

{ // Purphoros's Intervention: the X/1 token is the one the end-step sacrifice is waiting for
  const t = base(); const r = comp('Create an X/1 red Elemental creature token with trample and haste. Sacrifice it at the beginning of the next end step.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  const o = tokens(t), d = (t.game.delayedTriggers || []).at(-1);
  check('a 3/1 token and a delayed sacrifice naming it', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3 && JSON.stringify(d?.effects || d || {}).includes(o[0].instanceId), JSON.stringify(d || {}).slice(0, 300));
}
{ // a trigger has no X of its own: "When this enters, create an X/X token" stays by hand; "where X is" in a trigger is fine
  const { analyzeDefinitionSupport } = await import('../../src/engine/abilities.js');
  const sup = (txt, type = 'Enchantment') => analyzeDefinitionSupport(scryfallToDefinition(SC('Probe', type, txt, { mana: '{X}{G}' }))).fullyAutomated;
  check('ETB "create an X/X" is by hand', !sup('When this enchantment enters, create an X/X green Treefolk creature token.'));
  check('"where X is" in a trigger is read', sup('When this enchantment enters, create an X/X green Treefolk creature token, where X is the number of lands you control.'));
}

section('until your next turn');
{
  const txt = 'Until your next turn, up to one target creature gets -5/-0.';
  const r = comp(txt); check('supported', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r));
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 6, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: bear.instanceId });
  const pw = () => effectivePower(bear, defOfCard(t, bear), t.game);
  check('-5/-0 applied', pw() === 1, `${pw()}`);
  // end of my turn: still there; start of my next turn: gone
  t.game.turnNumber++; 
  check('still -5 when only the turn counter moved', pw() === 1, `${pw()}`);
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); } catch (e) { threw = true; }
  check('no target chosen ("up to one"): nothing happens, no error', !threw && pw() === 1);
  const kw = comp('Until your next turn, up to one target creature gains reach and vigilance.');
  const t2 = base(); const c2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, kw.effects, { sourceId: null, target0: c2.instanceId });
  check('reach and vigilance granted', hasKeyword(c2, defOfCard(t2, c2), 'reach', t2.game) && hasKeyword(c2, defOfCard(t2, c2), 'vigilance', t2.game));
  check('the effect is marked to end at the start of my next turn', (c2.temporaryEffects || []).every(e => e.expires === `turn-start:${t2.P(0).playerId}`), JSON.stringify(c2.temporaryEffects));
  check('"its activated abilities can\'t be activated" stays by hand', !comp('Until your next turn, up to one target creature gets -3/-0 and its activated abilities can\'t be activated.').supported);
}

section('discard unless the graveyard is big enough');
{
  const txt = 'Draw a card. Then discard a card unless there are seven or more cards in your graveyard.';
  for (const gy of [3, 7]) {
    const t = base(); for (let i = 0; i < gy; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Instant'));
    const keep = mk(t, 0, 'hand', SC('Hand Card', 'Instant'));
    const r = comp(txt); check(`supported (${gy})`, r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
    const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep.instanceId] });
    const delta = hand(t) - h0, gy2 = t.P(0).deck.graveyard.length;
    check(gy >= 7 ? 'seven cards in the graveyard: draw only, nothing discarded' : 'three cards in the graveyard: draw, then discard the chosen card', gy >= 7 ? (delta === 1 && gy2 === gy) : (delta === 0 && gy2 === gy + 1), `delta=${delta} gy=${gy}->${gy2}`);
  }
  const t = base(); const txt2 = 'Draw a card. Then discard a card unless there are three or more Lesson cards in your graveyard.';
  mk(t, 0, 'graveyard', SC('Lesson A', 'Instant — Lesson')); mk(t, 0, 'graveyard', SC('Lesson B', 'Instant — Lesson')); mk(t, 0, 'graveyard', SC('Not a Lesson', 'Instant'));
  const keep = mk(t, 0, 'hand', SC('Hand Card', 'Instant')); const r = comp(txt2); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep.instanceId] });
  check('Chakra Meditation: only two Lessons, so it discards', r.supported && hand(t) === h0);
  mk(t, 0, 'graveyard', SC('Lesson C', 'Instant — Lesson')); const keep2 = mk(t, 0, 'hand', SC('Hand Card 2', 'Instant')); const h1 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep2.instanceId] });
  check('three Lessons: draws, keeps the card', hand(t) === h1 + 1, `${h1} -> ${hand(t)}`);
}

done();
