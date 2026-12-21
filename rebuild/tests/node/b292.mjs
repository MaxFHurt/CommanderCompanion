// Phase 14 batch 63 (agent C): Archangel's Light, Credit Voucher, Armored Kincaller.   node tests/node/b292.mjs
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
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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

const gy = i => t0.P(i).deck.graveyard;
let t0;
const lib = t => t.P(0).deck.remainingLibrary;

section("Archangel's Light");
{
  const txt = 'You gain 2 life for each card in your graveyard, then shuffle your graveyard into your library.';
  check('supported', comp(txt).supported, JSON.stringify(comp(txt)));
  t0 = base(); t0.P(0).life = 20;
  for (let i = 0; i < 3; i++) mk(t0, 0, 'graveyard', SC('G' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  const l0 = lib(t0).length;
  run(t0, txt);
  check('gains 2 per card counted BEFORE the shuffle (6)', t0.P(0).life === 26, `life ${t0.P(0).life}`);
  check('graveyard is empty and library grew by 3', gy(0).length === 0 && lib(t0).length === l0 + 3, `gy ${gy(0).length} lib ${lib(t0).length} from ${l0}`);
  const t = base(); t.P(0).life = 20; run(t, txt);
  check('empty graveyard: no life', t.P(0).life === 20);
  check('other wording of the same family stays by hand', !comp('You gain 2 life for each card in your graveyard, then shuffle your hand into your library.').supported);
}

section('Credit Voucher');
{
  const txt = 'Shuffle any number of cards from your hand into your library, then draw that many cards.';
  const r = comp(txt, 'Credit Voucher');
  check('supported with one hand-card requirement', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'hand-card' && r.requirements[0].many, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'hand', SC('A', 'Sorcery')), b = mk(t, 0, 'hand', SC('B', 'Sorcery')), c = mk(t, 0, 'hand', SC('C', 'Sorcery'));
  const h0 = hand(t), l0 = lib(t).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const inHand = id => t.P(0).deck.hand.some(x => x.instanceId === id);
  check('hand size unchanged: two shuffled away, two drawn', hand(t) === h0, `${h0} -> ${hand(t)}`);
  check('library size unchanged', lib(t).length === l0, `${l0} -> ${lib(t).length}`);
  check('the card not chosen stays in hand', inHand(c.instanceId));
  const t2 = base(); mk(t2, 0, 'hand', SC('A', 'Sorcery')); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [] });
  check('choosing none: nothing happens', hand(t2) === h2);
}

section('Armored Kincaller');
{
  const txt = 'When this creature enters, you may reveal a Dinosaur card from your hand. If you do or if you control another Dinosaur, you gain 3 life.';
  const r = comp(txt, 'Armored Kincaller');
  check('supported', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'hand-card', JSON.stringify(r));
  const go = (setup, pick) => {
    const t = base(); t.P(0).life = 20;
    const me = mk(t, 0, 'battlefield', SC('Armored Kincaller', 'Creature — Dinosaur', '', { p: 3, t: 3 }));
    const extra = setup(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [r.requirements[0].bind]: pick ? pick(extra) : undefined });
    return t.P(0).life;
  };
  check('reveal a Dinosaur card: +3', go(t => mk(t, 0, 'hand', SC('Rex', 'Creature — Dinosaur')), x => x.instanceId) === 23);
  check('no reveal, no other Dinosaur (only itself): +0', go(t => mk(t, 0, 'hand', SC('Rex', 'Creature — Dinosaur')), null) === 20);
  check('no reveal, another Dinosaur on the battlefield: +3', go(t => mk(t, 0, 'battlefield', SC('Rex2', 'Creature — Dinosaur')), null) === 23);
  check('both true: only +3, not +6', go(t => { mk(t, 0, 'battlefield', SC('Rex2', 'Creature — Dinosaur')); return mk(t, 0, 'hand', SC('Rex', 'Creature — Dinosaur')); }, x => x.instanceId) === 23);
  check('a non-Dinosaur on the battlefield does not count', go(t => mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear')), null) === 20);
}


done();
