// Phase 14 batch 59 (agent B): sacrificed-stat readers, Contaminated Drink.   node tests/node/b279.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b169-def-${++uid}`;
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
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('Morbid Curiosity: draw cards equal to the sacrificed permanent\'s mana value');
{
  const r = comp('Draw cards equal to the mana value of the sacrificed permanent.');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const h = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedManaValue: 3 });
  check('sacrificed MV 3 draws 3', hand(t) === h + 3, `${h} -> ${hand(t)}`);
  const t2 = base(); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, sacrificedManaValue: 0 });
  check('MV 0 draws nothing', hand(t2) === h2);
}

section('Tormented Thoughts: target player discards cards equal to the sacrificed creature\'s power');
{
  const r = comp("Target player discards a number of cards equal to the sacrificed creature's power.");
  check('compiles with a player target', r.supported && !r.unsupported.length && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r));
  check('amount reads sacrificedPower', r.effects[0].kind === 'set-x' && r.effects[0].amount.bind === 'sacrificedPower');
}

section('Freyalise Supplicant: half the sacrificed creature\'s power, rounded down');
{
  const r = comp("This creature deals damage to any target equal to half the sacrificed creature's power, rounded down.", 'Freyalise Supplicant');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  for (const [pw, want] of [[5, 2], [4, 2], [1, 0], [0, 0]]) {
    const t = base(); const l0 = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedPower: pw, target0: t.P(1).playerId });
    check(`power ${pw} deals ${want}`, l0 - t.P(1).life === want, `life ${l0} -> ${t.P(1).life}`);
  }
}

section('Sanguine Praetor: destroy each creature with the same mana value as the sacrificed creature');
{
  const r = comp('Destroy each creature with the same mana value as the sacrificed creature.', 'Sanguine Praetor');
  check('compiles with no X prompt', r.supported && !r.unsupported.length && !r.requirements.length, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A3', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 }));
  const b = mk(t, 1, 'battlefield', SC('B3', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 }));
  const c = mk(t, 1, 'battlefield', SC('C2', 'Creature — Bear', '', { p: 1, t: 1, cmc: 2 }));
  const l = mk(t, 1, 'battlefield', SC('L3', 'Artifact', '', { cmc: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedManaValue: 3 });
  check('both MV 3 creatures die', !onBf(t, 0, a) && !onBf(t, 1, b));
  check('MV 2 creature and a non-creature stay', onBf(t, 1, c) && onBf(t, 1, l));
}

section('Contaminated Drink: draw X, then half X rad counters rounded up');
{
  const r = comp('Draw X cards, then you get half X rad counters, rounded up.');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  for (const [x, want] of [[5, 3], [4, 2], [1, 1], [0, 0]]) {
    const t = base(); const h = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: x });
    const rad = Number(t.P(0).counters?.rad || 0);
    check(`X=${x}: draws ${x}, ${want} rad`, hand(t) === h + x && rad === want, `hand ${hand(t) - h}, rad ${rad}`);
  }
}
done();
