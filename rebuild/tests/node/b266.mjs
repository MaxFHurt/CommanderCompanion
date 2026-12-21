// Phase 15 batch 55 (agent A, third pass): Hydroid Krasis, Wan Shi Tong, Arachnogenesis. Each wording is played through the real engine.   node tests/node/b266.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b266-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);

section('Hydroid Krasis: "gain half X life and draw half X cards" (X of the spell being cast)');
{
  const txt = 'you gain half X life and draw half X cards. Round down each time.';
  check('compiles', comp(txt).supported && comp(txt).requirements.length === 0, JSON.stringify(comp(txt)));
  for (const [x, half] of [[5, 2], [4, 2], [1, 0], [0, 0]]) {
    const t = base(); const life0 = t.P(0).life, h0 = t.P(0).deck.hand.length;
    t.game.stack = [{ id: 'st1', kind: 'spell', effectBindings: { X: x } }];
    applyEffects(t.game, t.P(0).playerId, comp(txt, 'Hydroid Krasis').effects, { sourceId: null, eventStackId: 'st1' });
    check(`X = ${x}: gain and draw ${half}`, t.P(0).life === life0 + half && t.P(0).deck.hand.length === h0 + half, `${t.P(0).life - life0} ${t.P(0).deck.hand.length - h0}`);
  }
}

section('Wan Shi Tong: X counters, then draw half X cards, rounded down');
{
  const txt = 'put X +1/+1 counters on him. Then draw half X cards, rounded down.';
  const r = comp(txt, 'Wan Shi Tong, Librarian');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wan Shi Tong, Librarian', 'Legendary Creature — Spirit Bird', '', { p: 2, t: 2 })); const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, eventCard: w.instanceId, X: 5 });
  check('5 counters and 2 cards', (w.counters?.['+1/+1'] ?? 0) === 5 && t.P(0).deck.hand.length === h0 + 2, JSON.stringify(w.counters));
}

section('Arachnogenesis: X tokens, X = creatures attacking you (not those attacking a planeswalker or another player)');
{
  const txt = 'Create X 1/2 green Spider creature tokens with reach, where X is the number of creatures attacking you. Prevent all combat damage that would be dealt this turn by non-Spider creatures.';
  const r = comp(txt, 'Arachnogenesis');
  check('compiles', r.supported && r.effects.length === 2 && r.requirements.length === 0, JSON.stringify(r));
  const t = base(); const me = t.P(0).playerId, foe = t.P(1).playerId;
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: foe, instanceId: 'a1', defenderId: me }, { playerId: foe, instanceId: 'a2', defenderId: me }, { playerId: foe, instanceId: 'a3', defenderId: me, targetId: 'pw1' }, { playerId: me, instanceId: 'a4', defenderId: foe }], defenders: [me] };
  applyEffects(t.game, me, r.effects, { sourceId: null });
  const spiders = bf(t, 0).filter(c => c.token && /Spider/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('two Spiders (a planeswalker attacker and my own attacker are not counted)', spiders.length === 2, String(spiders.length));
  check('with reach', spiders.every(c => hasKeyword(c, definitionFor(t.game, c), 'reach', t.game)));
}

section('Call Forth the Tempest: damage to each creature opponents control = total mana value of the other spells cast this turn');
{
  const txt = "Call Forth the Tempest deals damage to each creature your opponents control equal to the total mana value of other spells you've cast this turn.";
  const r = comp(txt, 'Call Forth the Tempest');
  check('compiles', r.supported && r.requirements.length === 0, JSON.stringify(r));
  const t = base(); const me = t.P(0);
  const spell = mk(t, 0, 'hand', SC('Call Forth the Tempest', 'Sorcery', txt, { cost: '{3}{R}{R}', cmc: 5 }));
  const foeBear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 6 })), myBear = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 6 }));
  me.counters = me.counters || {};
  me.counters.castThisTurn = [{ typeLine: 'Creature', colors: [], manaValue: 3 }, { typeLine: 'Instant', colors: [], manaValue: 2 }, { typeLine: 'Sorcery', colors: ['R'], manaValue: 5 }];
  t.game.stack = [{ id: 'sp', kind: 'spell', card: spell, controllerId: me.playerId }];
  applyEffects(t.game, me.playerId, r.effects, { sourceId: spell.instanceId });
  check('3 + 2 damage (the spell\'s own 5 is not counted) to the opponent\'s creature', Number(foeBear.damageMarked || 0) === 5, String(foeBear.damageMarked));
  check('my own creature is untouched', !myBear.damageMarked, String(myBear.damageMarked));
}

section('Uro: "gain 3 life and draw a card, then you may put a land card from your hand onto the battlefield"');
{
  const txt = 'you gain 3 life and draw a card, then you may put a land card from your hand onto the battlefield.';
  const r = comp(txt, 'Uro, Titan of Nature\'s Wrath');
  check('Uro: the card drawn first can be the land put (plusDraw 1)', r.requirements[0]?.plusDraw === 1);
  check('compiles with one hand-card choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'hand-card', JSON.stringify(r));
  const bind = r.requirements[0]?.bind;
  const t = base(); const life0 = t.P(0).life; const land = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest')), spell = mk(t, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: land.instanceId });
  check('3 life gained, one card drawn, the land put onto the battlefield', t.P(0).life === life0 + 3 && t.P(0).deck.hand.length === h0 + 1 - 1 && bf(t, 0).some(c => c.instanceId === land.instanceId), `${t.P(0).life - life0} ${t.P(0).deck.hand.length - h0}`);
  check('the creature card stays in hand', t.P(0).deck.hand.some(c => c.instanceId === spell.instanceId));
  const t2 = base(); const l2 = t2.P(0).life; const land2 = mk(t2, 0, 'hand', SC('Forest', 'Basic Land — Forest')); const h2 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('declining: life and card still come, the land stays in hand', t2.P(0).life === l2 + 3 && t2.P(0).deck.hand.length === h2 + 1 && t2.P(0).deck.hand.some(c => c.instanceId === land2.instanceId));
}

for (const [n, type, txt] of [
  ['Hydroid Krasis', 'Creature — Jellyfish Hydra', 'When you cast this spell, you gain half X life and draw half X cards. Round down each time.\nFlying, trample\nThis creature enters with X +1/+1 counters on it.'],
  ['Arachnogenesis', 'Instant', 'Create X 1/2 green Spider creature tokens with reach, where X is the number of creatures attacking you. Prevent all combat damage that would be dealt this turn by non-Spider creatures.'],
  ['Call Forth the Tempest', 'Sorcery', "Cascade, cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom of your library in a random order. Then do it again.)\nCall Forth the Tempest deals damage to each creature your opponents control equal to the total mana value of other spells you've cast this turn."],
  ['Uro, Titan of Nature\'s Wrath', 'Legendary Creature — Elder Giant', 'Whenever Uro enters or attacks, you gain 3 life and draw a card, then you may put a land card from your hand onto the battlefield.'],
  ['Wan Shi Tong, Librarian', 'Legendary Creature — Spirit Bird', 'Flash\nFlying, vigilance\nWhen Wan Shi Tong enters, put X +1/+1 counters on him. Then draw half X cards, rounded down.\nWhenever an opponent searches their library, put a +1/+1 counter on Wan Shi Tong and draw a card.'],
]) { const r = analyzeDefinitionSupport(scryfallToDefinition(SC(n, type, txt, /Instant|Sorcery/.test(type) ? { cost: '{2}{G}' } : { p: 2, t: 2, cost: '{2}{G}' }))); check(`${n} is fully automatic`, /Instant|Sorcery/.test(type) ? !!(r.spell?.supported && r.spell.compiled?.supported && !(r.spell.compiled.unsupported || []).length) : r.fullyAutomated, JSON.stringify(r.unsupported)); }

done();
