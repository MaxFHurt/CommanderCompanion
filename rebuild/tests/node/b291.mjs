// Phase 14 batch 63 (agent B): Vivien bite, Sanctifier en-Vec, Noetic Scales.   node tests/node/b291.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(91);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { interveningIfFails } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `r${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b291-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const guy = (t, i, name, type = 'Creature — Bear', x = { p: 2, t: 2 }) => mk(t, i, 'battlefield', SC(name, type, '', x));
const unsupportedOf = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).unsupported.filter(u => !/^Static:/.test(u));
const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const topOf = (t, i, scry) => { const lib = t.P(i).deck.remainingLibrary; const c = mk(t, i, 'library', scry); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };


const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };

section('Vivien, Arkbow Ranger: bite at a creature or planeswalker');
{
  const t = base(), r = comp('Target creature you control deals damage equal to its power to target creature or planeswalker.');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const mine = guy(t, 0, 'Mine', 'Creature — Bear', { p: 3, t: 3 }), foe = guy(t, 1, 'Foe', 'Creature — Bear', { p: 2, t: 3 });
  const pwk = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace', '', {})); pwk.counters = { loyalty: 5 };
  const land = mk(t, 1, 'battlefield', SC('Rock', 'Land', '', {}));
  const cands = candidatesFor(t.game, r.requirements[1], t.P(0)).map(o => o.id || o.instanceId || o.value);
  check('offers the foe creature and the planeswalker, not a land', cands.includes(foe.instanceId) && cands.includes(pwk.instanceId) && !cands.includes(land.instanceId), JSON.stringify(cands));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: foe.instanceId });
  check('foe took 3 (dies, toughness 3)', !bf(t, 1).some(c => c.instanceId === foe.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: pwk.instanceId });
  check('planeswalker lost 3 loyalty', (pwk.counters?.loyalty ?? pwk.loyalty) === 2, JSON.stringify(pwk.counters));
}

section('Sanctifier en-Vec: exile black and red cards from all graveyards');
{
  const t = base(), r = comp('Exile all cards that are black or red from all graveyards.');
  check('compiles', r.supported && !r.unsupported.length);
  const mkg = (i, n, colors) => { const c = mk(t, i, 'graveyard', SC(n, 'Creature — Bear', '', { p: 1, t: 1, colors })); return c; };
  const b = mkg(0, 'Blk', ['B']), rd = mkg(1, 'Red', ['R']), g = mkg(0, 'Grn', ['G']), br = mkg(1, 'BR', ['B', 'R']), none = mkg(0, 'Art', []);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const gy = i => t.P(i).deck.graveyard.map(c => c.name || definitionFor(t.game, c).name);
  const ex = i => t.P(i).deck.exile.length;
  check('black, red and black-red exiled; green and colorless stay', ex(0) === 1 && ex(1) === 2 && gy(0).length === 2 && gy(1).length === 0, `${ex(0)} ${ex(1)} ${gy(0)} ${gy(1)}`);
}

section('Noetic Scales: each upkeep, bounce that player\'s creatures with power above their hand size');
{
  const TXT = "At the beginning of each player's upkeep, return to its owner's hand each creature that player controls with power greater than the number of cards in their hand.";
  const t = base();
  const scales = mk(t, 0, 'battlefield', SC('Noetic Scales', 'Artifact', TXT, {}));
  const big = guy(t, 1, 'Big', 'Creature — Giant', { p: 4, t: 4 }), small = guy(t, 1, 'Small', 'Creature — Bear', { p: 1, t: 1 }), mine = guy(t, 0, 'Mine', 'Creature — Giant', { p: 5, t: 5 });
  t.P(1).deck.hand.splice(0); for (let i = 0; i < 2; i++) t.give(1, 'Forest', 'hand');
  check('automatic', analyzeDefinitionSupport(scryfallToDefinition(SC('Noetic Scales', 'Artifact', TXT, {}))).unsupported.length === 0);
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId });
  const pend = t.game.pendingTriggers || [];
  check('trigger queued for the opponent\'s upkeep', pend.length === 1, String(pend.length));
  const b = triggerBindings(t.game, pend[0]);
  check('"that player" is the upkeep player', b.eventPlayer === t.P(1).playerId, String(b.eventPlayer));
  const r = comp('Return to its owner\'s hand each creature that player controls with power greater than the number of cards in their hand.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: scales.instanceId, eventPlayer: t.P(1).playerId });
  check('Big (4 > 2 cards) returned, Small stays, scales owner\'s creature untouched', !bf(t, 1).some(c => c.instanceId === big.instanceId) && bf(t, 1).some(c => c.instanceId === small.instanceId) && bf(t, 0).some(c => c.instanceId === mine.instanceId));
  check('Big is in its owner\'s hand', t.P(1).deck.hand.some(c => c.instanceId === big.instanceId));
}

done();
