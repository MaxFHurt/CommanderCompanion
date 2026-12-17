// Phase 14 batch 1 (long tail): conditions (effects-b159.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b159.mjs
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
  const d = scryfallToDefinition(scry), id = `b159-def-${++uid}`;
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
const cnt = (t, i, name) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === name).length;

section('Blood Money: tapped Treasures for nontoken creatures destroyed');
{
  const txt = 'Destroy all creatures. For each nontoken creature destroyed this way, you create a tapped Treasure token.';
  check('supported', comp(txt).supported);
  const t = base();
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  mk(t, 1, 'battlefield', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 }));
  const tok = mk(t, 1, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  run(t, txt);
  check('three nontoken creatures died: 3 Treasures for the caster', cnt(t, 0, 'Treasure') === 3, String(cnt(t, 0, 'Treasure')));
  check('Treasures enter tapped', bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Treasure').every(c => c.tapped));
  check('opponent gets none', cnt(t, 1, 'Treasure') === 0);
  const t2 = base(); const tk = mk(t2, 1, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tk.token = true;
  run(t2, txt); check('only a token died: no Treasure', cnt(t2, 0, 'Treasure') === 0);
}

section('Arcane Lighthouse');
{
  const txt = "Until end of turn, creatures your opponents control lose hexproof and shroud and can't have hexproof or shroud.";
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const opp = mk(t, 1, 'battlefield', SC('Hexer', 'Creature — Elf', 'Hexproof', { p: 1, t: 1, keywords: ['Hexproof'] }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', 'Hexproof', { p: 1, t: 1, keywords: ['Hexproof'] }));
  check('before: opposing creature has hexproof', hasKeyword(opp, t.game.cardDefinitions[opp.definitionId], 'hexproof', t.game));
  run(t, txt);
  check('after: opposing creature has no hexproof', !hasKeyword(opp, t.game.cardDefinitions[opp.definitionId], 'hexproof', t.game));
  check('own creature keeps hexproof', hasKeyword(mine, t.game.cardDefinitions[mine.definitionId], 'hexproof', t.game));
}

section('Taunt from the Rampart');
{
  const txt = 'Goad all creatures your opponents control. Until your next turn, those creatures can\'t block. (Until your next turn, those creatures attack each combat if able and attack a player other than you if able.)';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const o = mk(t, 1, 'battlefield', SC('Guard', 'Creature — Human', '', { p: 1, t: 1 }));
  const m = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Human', '', { p: 1, t: 1 }));
  run(t, txt);
  const cb = c => (c.temporaryEffects || []).some(e => e.restriction === 'cant-block');
  check('opponent creature can\'t block', cb(o));
  check('own creature unaffected', !cb(m));
  check('opponent creature goaded', (o.temporaryEffects || []).some(e => e.kind === 'goad'));
  check('lasts until your next turn, not end of turn', (o.temporaryEffects || []).find(e => e.restriction === 'cant-block').expires === `turn-start:${t.P(0).playerId}`);
}

section('Stitch Together (threshold)');
{
  const txt = 'Return target creature card from your graveyard to your hand.\nThreshold — Return that card from your graveyard to the battlefield instead if there are seven or more cards in your graveyard.';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [n, where] of [[3, 'hand'], [7, 'battlefield']]) {
    const t = base(); const target = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Zombie', '', { p: 1, t: 1 }));
    for (let i = 1; i < n; i++) mk(t, 0, 'graveyard', SC('Junk' + i, 'Sorcery'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: target.instanceId });
    const inHand = t.P(0).deck.hand.some(c => c.instanceId === target.instanceId), onBf = bf(t, 0).some(c => c.instanceId === target.instanceId);
    check(`${n} cards in graveyard: returns to ${where}`, where === 'hand' ? inHand && !onBf : onBf && !inHand, `hand ${inHand} bf ${onBf}`);
  }
}

section('Twenty-Toed Toad: win check');
const won = t => !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame;
{
  const txt = 'you win the game if there are twenty or more counters on it or you have twenty or more cards in hand.';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const mkToad = () => { const t = base(); const toad = mk(t, 0, 'battlefield', SC('Toad', 'Creature — Frog')); return { t, toad }; };
  { const { t, toad } = mkToad(); toad.counters = { '+1/+1': 19 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('19 counters, small hand: no win', !won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
  { const { t, toad } = mkToad(); toad.counters = { '+1/+1': 12, 'stun': 8 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('20 counters of any kind: win', won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
  { const { t, toad } = mkToad(); for (let i = 0; i < 20; i++) mk(t, 0, 'hand', SC('C' + i, 'Sorcery')); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('20 cards in hand: win', won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
}

done();
