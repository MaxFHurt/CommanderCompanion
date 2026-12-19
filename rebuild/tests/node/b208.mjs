// Phase 14 batch 145 (agent C): Kinship.   node tests/node/b208.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b208-def-${++uid}`;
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

const KIN = body => `You may look at the top card of your library. If it shares a creature type with this creature, you may reveal it. If you do, ${body}`;
function kin(body, topScry, yes = true, src = SC('Kinner', 'Creature — Kithkin Soldier', '', { p: 2, t: 2 })) {
  const t = base(); const s = mk(t, 0, 'battlefield', src);
  if (topScry) top(t, 0, [topScry]);
  const r = comp(KIN(body), 'Kinner');
  const bind = r.requirements.find(q => q.kind === 'yes-no')?.bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, [bind]: yes, dig0: [] });
  return { t, s, r };
}
section('kinship: compiles, and Leaf-Crowned Elder (play the card) stays by hand');
check('Kinship gain life reads', comp(KIN('you gain 4 life.')).supported);
check('Kinship "play that card" stays by hand', !comp(KIN('you may play that card without paying its mana cost.')).supported);
section('kinship: outcomes');
{
  const kith = SC('Top Kithkin', 'Creature — Kithkin Wizard', '', { p: 1, t: 1 }), elf = SC('Top Elf', 'Creature — Elf', '', { p: 1, t: 1 });
  let o = kin('you gain 4 life.', kith); check('shares a type, yes: gain 4', o.t.P(0).life === 44, o.t.P(0).life);
  o = kin('you gain 4 life.', elf); check('shares nothing: no life', o.t.P(0).life === 40, o.t.P(0).life);
  o = kin('you gain 4 life.', kith, false); check('declines to reveal: no life', o.t.P(0).life === 40, o.t.P(0).life);
  o = kin('you gain 4 life.', SC('Top Land', 'Land — Kithkin')); check('a non-creature card with a matching subtype does not share', o.t.P(0).life === 40);
  o = kin('you gain 4 life.', SC('Changer', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] })); check('a Changeling on top shares', o.t.P(0).life === 44);
  o = kin('you gain 4 life.', elf, true, SC('Changer', 'Creature — Shapeshifter', 'Changeling', { p: 2, t: 2, keywords: ['Changeling'] })); check('a Changeling source shares with any creature card', o.t.P(0).life === 44);
  o = kin('put a +1/+1 counter on this creature.', kith); check('counter on the source', o.s.counters?.['+1/+1'] === 1, JSON.stringify(o.s.counters));
  o = kin('each opponent loses 2 life.', kith); check('opponent loses 2', o.t.P(1).life === 38);
  o = kin('each opponent loses 2 life.', elf); check('opponent keeps life when no share', o.t.P(1).life === 40);
  const lib0 = base(); 
}
{ // the card stays on top (it is only looked at / revealed)
  const kith = SC('Top Kithkin', 'Creature — Kithkin Wizard', '', { p: 1, t: 1 });
  const o = kin('you gain 4 life.', kith); const c = o.t.P(0).deck.remainingLibrary[0];
  check('revealed card stays on top of the library', c && o.t.game.cardDefinitions[c.definitionId]?.name === 'Top Kithkin');
}
{ // the real card text: the upkeep trigger is queued and its effect text compiles on the card
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Wandering Graybeard', 'Creature — Giant Wizard', 'Kinship — At the beginning of your upkeep, you may look at the top card of your library. If it shares a creature type with this creature, you may reveal it. If you do, you gain 4 life.', { p: 4, t: 4 }));
  top(t, 0, [SC('Top Giant', 'Creature — Giant', '', { p: 1, t: 1 })]);
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, turnNumber: 1 });
  const q = t.game.pendingTriggers || t.game.triggerQueue || t.game.stack || [];
  check('the upkeep trigger is queued', JSON.stringify(q).includes('Graybeard') || JSON.stringify(q).includes(s.instanceId), JSON.stringify(q).slice(0, 200));
}
done();
