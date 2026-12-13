// Phase 14 batch 9, agent A: new wordings played through the real engine.   node tests/node/b128.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { costChanges } from '../../src/game/casting.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b128-def-${++uid}`;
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
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
const exileN = (t, i) => (t.P(i).deck.exile || []).length;

section('compile: new wordings');
for (const s of [
  'Each opponent exiles a card from their hand.',
  'Draw three cards, then put a card from your hand on the bottom of your library.',
  'You gain 2 life, draw two cards, then discard two cards.',
  'The next spell you cast this turn costs {1} less to cast.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check("Yarok's Fenlurker is fully automatic", an("Yarok's Fenlurker", 'Creature — Horror', 'When this creature enters, each opponent exiles a card from their hand.\n{2}{B}: This creature gets +1/+1 until end of turn.').fullyAutomated);
check('Hardened Berserker is fully automatic', an('Hardened Berserker', 'Creature — Human Berserker', 'Whenever this creature attacks, the next spell you cast this turn costs {1} less to cast.').fullyAutomated);
check('Peerless Samurai ("attacks alone") is fully automatic', an('Peerless Samurai', 'Creature — Human Samurai', 'Menace\nWhenever a Samurai or Warrior you control attacks alone, the next spell you cast this turn costs {1} less to cast.').fullyAutomated);
check('near-miss stays by hand: "each opponent exiles a card from their graveyard"', !comp('Each opponent exiles a card from their graveyard.').effects.some(e => /b119A/.test(e.kind)));
check('near-miss: "puts a card from their hand on the bottom" (other player) is not read', !comp('Target player puts a card from their hand on the bottom of their library.').effects.some(e => /b119A/.test(e.kind)));

section('each opponent exiles a card from their hand');
{
  const t = base(); const r = comp('Each opponent exiles a card from their hand.');
  const opp = t.P(1), h1 = opp.deck.hand.length, e1 = exileN(t, 1), mine = hand(t);
  check('the requirement asks each opponent', r.requirements[0].kind === 'discard-cards' && r.requirements[0].scope === 'each-opponent');
  mk(t, 1, 'hand', SC('A', 'Land')); mk(t, 1, 'hand', SC('B', 'Land'));
  const pick = opp.deck.hand[0].instanceId, hBefore = opp.deck.hand.length;
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: {} }); } catch { threw = true; }
  check('no choice made: refuses to resolve', threw);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { [opp.playerId]: [pick] } });
  // a refused resolution rolls the game back, so read the players afresh
  check("the opponent exiled exactly the chosen card", t.P(1).deck.hand.length === hBefore - 1 && exileN(t, 1) === e1 + 1 && (t.P(1).deck.exile || []).some(c => c.instanceId === pick), `${hBefore} ${t.P(1).deck.hand.length} ${e1} ${exileN(t, 1)}`);
  check('my hand is untouched', hand(t) === mine);
  const t2 = base(); t2.P(1).deck.hand.splice(0).forEach(c => t2.P(1).deck.remainingLibrary.push(c));
  applyEffects(t2.game, t2.P(0).playerId, comp('Each opponent exiles a card from their hand.').effects, { sourceId: null, discardCards0: {} });
  check('an empty hand: nothing happens, no error', exileN(t2, 1) === 0);
}

section('draw, then put a card from your hand on the bottom of your library');
{
  const t = base(); top(t, 0, [SC('X1', 'Land'), SC('X2', 'Land'), SC('X3', 'Land')]);
  const r = comp('Draw three cards, then put a card from your hand on the bottom of your library.');
  check('the choice includes the cards about to be drawn', r.requirements[0].kind === 'hand-card' && r.requirements[0].plusDraw === 3);
  const drawnId = t.P(0).deck.remainingLibrary[1].instanceId, lib0 = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: drawnId });
  const lib = t.P(0).deck.remainingLibrary;
  check('a drawn card went to the very bottom', lib[lib.length - 1].instanceId === drawnId && lib.length === lib0 - 3 + 1, `${lib0} -> ${lib.length}`);
  check('the net hand is +2', hand(t) === 2 && !t.P(0).deck.hand.some(c => c.instanceId === drawnId));
  const t2 = base(); top(t2, 0, [SC('Y1', 'Land'), SC('Y2', 'Land'), SC('Y3', 'Land')]);
  let threw = false; try { applyEffects(t2.game, t2.P(0).playerId, comp('Draw three cards, then put a card from your hand on the bottom of your library.').effects, { sourceId: null, handBottom0: null }); } catch { threw = true; }
  check('no card chosen while holding cards: refuses', threw);
  const t3 = base(); const hid = t3.P(0).deck.hand.splice(0), lib3 = t3.P(0).deck.remainingLibrary; // empty hand, empty-ish library: nothing to put
  const r3 = comp('Put a card from your hand on the bottom of your library.');
  check('bare form after no draw: asks for a hand card with nothing extra', r3.supported && r3.requirements[0].plusDraw === 0);
  const r4 = comp('Draw two cards. Put a card from your hand on the bottom of your library.');
  check('bare form after "Draw two cards." counts those two', r4.supported && r4.requirements[0].plusDraw === 2, JSON.stringify(r4.requirements));
}

section('You gain N life, draw N cards, then discard N cards');
{
  const t = base(); top(t, 0, [SC('Z1', 'Land'), SC('Z2', 'Land')]);
  const r = comp('You gain 2 life, draw two cards, then discard two cards.');
  const life0 = t.P(0).life, h0 = hand(t), z = t.P(0).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: z });
  check('gained 2 life', t.P(0).life === life0 + 2, `${life0} -> ${t.P(0).life}`);
  check('drew two, discarded those two: hand unchanged', hand(t) === h0 && z.every(id => t.P(0).deck.graveyard.some(c => c.instanceId === id)));
}

section('The next spell you cast this turn costs {1} less');
{
  const t = base(); const p = t.P(0);
  const spell = mk(t, 0, 'hand', Object.assign(SC('Two Drop', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] }), { mana_cost: '{1}{G}' }));
  const spell2 = mk(t, 0, 'hand', Object.assign(SC('Two Drop B', 'Creature — Bear', '', { p: 2, t: 2, colors: ['G'] }), { mana_cost: '{1}{G}' }));
  const delta = c => costChanges(t.game, p, definitionFor(t.game, c), c).delta;
  const d0 = delta(spell);
  run(t, 'The next spell you cast this turn costs {1} less to cast.');
  check('costs {1} less afterwards', delta(spell) === d0 - 1, `${d0} -> ${delta(spell)}`);
  check('the opponent is not affected', costChanges(t.game, t.P(1), definitionFor(t.game, spell), spell).delta === d0);
  t.game.phase = 'precombat-main'; t.game.activePlayerId = p.playerId;
  for (let i = 0; i < 2; i++) t.give(0, 'Forest', 'battlefield');
  const r = t.try(0, { type: 'play', instanceId: spell.instanceId });
  check('cast with only two lands... pays {G} only', r.ok, JSON.stringify(r));
  check('the permission is used up by that spell', delta(spell2) === d0, `${delta(spell2)} vs ${d0}`);
}
done();
