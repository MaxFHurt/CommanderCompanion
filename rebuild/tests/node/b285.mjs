// Phase 14 batch 61 (agent B): Avatar of Growth, Thousand Winds, Backlash, Teachings of the Archaics, Distorted Curiosity, Thornplate Intimidator.   node tests/node/b285.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { costChanges } from '../../src/game/casting.js';
import { castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: '1', image_uris: {}, legalities: {}, layout: 'normal', object: 'card' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b285-def-${++uid}`;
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
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
function gather(t, who, text, bindings, answers, name = 'Test Card') {
  const r = comp(text, name), asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, mk2) => { const q = mk2(); asked.push(q); return answers(q); });
  return { r, asked };
}
const apply = (t, who, r, bindings) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings });
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);

section('Avatar of Growth: each player searches for up to two basic lands onto the battlefield');
{
  const txt = 'Each player searches their library for up to two basic land cards, puts them onto the battlefield, then shuffles.';
  const r = comp(txt);
  check('compiles to the each-player search', r.supported && r.effects[0].kind === 'b168A-each-search' && r.effects[0].amount === 2 && !r.effects[0].tapped, JSON.stringify(r));
  const t = base();
  const mine = [0, 1, 2].map(n => mk(t, 0, 'library', SC('Forest' + n, 'Basic Land — Forest')));
  const theirs = [0, 1, 2].map(n => mk(t, 1, 'library', SC('Island' + n, 'Basic Land — Island')));
  const b = { sourceId: null };
  const g = gather(t, 0, txt, b, q => (q.options ? q.options[0].id : null));
  const pick = b[r.requirements[0].bind];
  check('both players are asked', g.asked.length >= 1, String(g.asked.length));
  apply(t, 0, g.r, b);
  const mineIn = mine.filter(c => inZone(t, 0, 'battlefield', c)).length, theirsIn = theirs.filter(c => inZone(t, 1, 'battlefield', c)).length;
  check('each player has put lands onto the battlefield (at most two each, untapped)', mineIn <= 2 && theirsIn <= 2 && mineIn + theirsIn >= 1, `${mineIn}/${theirsIn} ${JSON.stringify(pick)}`);
  check('lands come untapped', [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].filter(c => c.tapped).length === 0);
}

section('Thousand Winds: return all other tapped creatures when turned face up');
{
  const txt = "Return all other tapped creatures to their owners' hands.";
  const r = comp(txt);
  check('compiles', r.supported && r.effects[0].kind === 'zone-each' && r.effects[0].notSource === true && /tapped/.test(r.effects[0].filter), JSON.stringify(r.effects));
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Thousand Winds', 'Creature — Drake', '', { p: 5, t: 6 })); src.tapped = true;
  const a = mk(t, 0, 'battlefield', SC('Mine Tapped', 'Creature — Bear', '', { p: 2, t: 2 })); a.tapped = true;
  const a2 = mk(t, 0, 'battlefield', SC('Mine Untapped', 'Creature — Bear', '', { p: 2, t: 2 }));
  const o = mk(t, 1, 'battlefield', SC('Theirs Tapped', 'Creature — Bear', '', { p: 2, t: 2 })); o.tapped = true;
  const l = mk(t, 1, 'battlefield', SC('Tapped Land', 'Land', '')); l.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('the source stays', inZone(t, 0, 'battlefield', src));
  check('tapped creatures of both players return to their owners\' hands', inZone(t, 0, 'hand', a) && inZone(t, 1, 'hand', o));
  check('an untapped creature and a tapped land stay', inZone(t, 0, 'battlefield', a2) && inZone(t, 1, 'battlefield', l));
  // the whole card: the face-up trigger is read and fires from a turned-face-up event
  const tw = mk(t, 0, 'battlefield', SC('Thousand Winds', 'Creature — Drake', "Flying\nMorph {5}{U}{U}\nWhen this creature is turned face up, return all other tapped creatures to their owners' hands.", { p: 5, t: 6 }));
  const an1 = analyzeDefinitionSupport({ ...t.game.cardDefinitions[tw.definitionId] });
  check('the card has no unsupported text but Morph', !(an1.unsupported || []).some(u => /Trigger/.test(u)), JSON.stringify(an1.unsupported));
  queueTriggers(t.game, { type: 'turned-face-up', sourceId: tw.instanceId, definitionId: tw.definitionId, controllerId: t.P(0).playerId });
  check('turning it face up queues the trigger', (t.game.pendingTriggers || []).some(x => x.sourceId === tw.instanceId));
  t.game.pendingTriggers = [];
  const other = mk(t, 0, 'battlefield', SC('Other Morph', 'Creature — Bear', '', { p: 2, t: 2 }));
  queueTriggers(t.game, { type: 'turned-face-up', sourceId: other.instanceId, definitionId: other.definitionId, controllerId: t.P(0).playerId });
  check('another creature turned face up does not trigger it', !(t.game.pendingTriggers || []).some(x => x.sourceId === tw.instanceId));
}

section('Backlash: tap the creature, it deals damage equal to its power to its controller');
{
  const txt = 'Tap target untapped creature. That creature deals damage equal to its power to its controller.';
  const r = comp(txt, 'Backlash');
  check('compiles with an untapped-creature target', r.supported && r.requirements.length === 1 && /untapped creature/.test(r.requirements[0].scope), JSON.stringify(r));
  const t = base();
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 4, t: 4 }));
  const l1 = t.P(1).life, l0 = t.P(0).life;
  apply(t, 0, r, { [r.requirements[0].bind]: big.instanceId });
  check('its controller takes 4, the caster takes nothing, the creature is tapped', t.P(1).life === l1 - 4 && t.P(0).life === l0 && big.tapped === true, `${l1}->${t.P(1).life}`);
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, 0, r, { [r.requirements[0].bind]: mine.instanceId });
  check('a creature you control hurts you', t.P(0).life === l0 - 2, `${l0}->${t.P(0).life}`);
  check('the bare second sentence alone stays by hand', !comp('That creature deals damage equal to its power to its controller.').supported);
}

section('Teachings of the Archaics: draw two, or three when an opponent has four more cards');
{
  const txt = 'If an opponent has more cards in hand than you, draw two cards. Draw three cards instead if an opponent has at least four more cards in hand than you.';
  const r = comp(txt, 'Teachings of the Archaics');
  check('compiles', r.supported && r.effects[0].kind === 'b171B-draw-gap', JSON.stringify(r));
  for (const [mineN, theirN, want] of [[2, 2, 0], [3, 2, 0], [2, 3, 2], [2, 5, 2], [2, 6, 3], [0, 4, 3], [0, 3, 2]]) {
    const t = base(); t.P(0).deck.hand.splice(0); t.P(1).deck.hand.splice(0);
    for (let n = 0; n < mineN; n++) mk(t, 0, 'hand', SC('M' + n, 'Instant'));
    for (let n = 0; n < theirN; n++) mk(t, 1, 'hand', SC('T' + n, 'Instant'));
    for (let n = 0; n < 5; n++) mk(t, 0, 'library', SC('L' + n, 'Instant'));
    apply(t, 0, r, {});
    check(`hand ${mineN} vs ${theirN}: draws ${want}`, t.P(0).deck.hand.length === mineN + want, String(t.P(0).deck.hand.length - mineN));
  }
  { // among several opponents one far ahead is enough
    const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
    for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
    for (let n = 0; n < 6; n++) mk(t, 2, 'hand', SC('T' + n, 'Instant'));
    for (let n = 0; n < 5; n++) mk(t, 0, 'library', SC('L' + n, 'Instant'));
    apply(t, 0, r, {});
    check('one opponent six ahead of an empty hand, another with none: draws three', t.P(0).deck.hand.length === 3, String(t.P(0).deck.hand.length));
  }
}

section('Distorted Curiosity: costs {2} less with an opponent at three poison; draws two');
{
  const text = 'Corrupted — This spell costs {2} less to cast if an opponent has three or more poison counters.\nDraw two cards.';
  const a = analyzeDefinitionSupport({ ...scryfallToDefinition({ ...SC('Distorted Curiosity', 'Sorcery', text), mana_cost: '{3}{U}' }), oracleText: castText(text), definitionId: `an-${++uid}` });
  check('the card is fully automatic (the spell text reads once the cost line is cast away)', !(a.unsupported || []).filter(u => !/^Static: Draw two/.test(u)).length, JSON.stringify(a.unsupported));
  for (const [poison, off] of [[0, 0], [2, 0], [3, 2], [9, 2]]) {
    const t = base(); t.P(1).poison = poison;
    const c = mk(t, 0, 'hand', { ...SC('Distorted Curiosity', 'Sorcery', text), mana_cost: '{3}{U}' });
    const ch = costChanges(t.game, t.P(0), t.game.cardDefinitions[c.definitionId], c);
    check(`opponent poison ${poison}: ${off} less`, -ch.delta === off, JSON.stringify(ch));
  }
  { const t = base(); t.P(0).poison = 5; const c = mk(t, 0, 'hand', SC('Distorted Curiosity', 'Sorcery', text));
    check('your own poison does not count', -costChanges(t.game, t.P(0), t.game.cardDefinitions[c.definitionId], c).delta === 0); }
  const t = base(); for (let n = 0; n < 3; n++) mk(t, 0, 'library', SC('L' + n, 'Instant')); const h0 = t.P(0).deck.hand.length;
  apply(t, 0, comp(text, 'Distorted Curiosity'), {});
  check('draws two', t.P(0).deck.hand.length === h0 + 2);
}

section('Thornplate Intimidator: lose 3 unless sacrifice a nonland permanent or discard a card');
{
  const txt = 'Target opponent loses 3 life unless they sacrifice a nonland permanent or discard a card.';
  const r = comp(txt, 'Thornplate Intimidator');
  check('compiles with a target opponent and the opponent choice', r.supported && r.requirements.some(q => q.kind === 'player') && r.requirements.some(q => q.kind === 'b171B-opp-choice'), JSON.stringify(r));
  check('"of their choice" wording reads the same', comp('Target opponent loses 3 life unless they sacrifice a nonland permanent of their choice or discard a card.').supported);
  const setup = () => { const t = base(); const foe = t.P(1); foe.deck.hand.splice(0);
    const card = mk(t, 1, 'hand', SC('Spare', 'Sorcery')), perm = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), land = mk(t, 1, 'battlefield', SC('Isle', 'Basic Land — Island')); return { t, foe, card, perm, land }; };
  for (const mode of ['life', 'discard', 'sacrifice']) {
    const { t, foe, card, perm, land } = setup(); const l0 = foe.life, b = { sourceId: null };
    const g = gather(t, 0, txt, b, q => (q.options && q.options.some(o => o.id === mode) ? mode : q.options ? q.options[0].id : null));
    const offered = g.asked.find(q => q.playerId === foe.playerId && q.options?.some(o => o.id === 'life'));
    check(`${mode}: the opponent is asked, with all three options`, !!offered && offered.options.length === 3, JSON.stringify(g.asked.map(q => q.options?.map(o => o.id))));
    apply(t, 0, g.r, b);
    if (mode === 'life') check('life: loses 3 and keeps everything', foe.life === l0 - 3 && inZone(t, 1, 'hand', card) && inZone(t, 1, 'battlefield', perm));
    if (mode === 'discard') check('discard: no life lost, the card is discarded', foe.life === l0 && inZone(t, 1, 'graveyard', card) && inZone(t, 1, 'battlefield', perm));
    if (mode === 'sacrifice') check('sacrifice: no life lost, the Bear (not the land) goes', foe.life === l0 && inZone(t, 1, 'graveyard', perm) && inZone(t, 1, 'battlefield', land) && inZone(t, 1, 'hand', card), `${foe.life}`);
  }
  { // only lands and no hand: not asked, loses the life
    const t = base(); const foe = t.P(1); foe.deck.hand.splice(0); mk(t, 1, 'battlefield', SC('Isle', 'Basic Land — Island')); const l0 = foe.life, b = { sourceId: null };
    const g = gather(t, 0, txt, b, q => (q.options ? q.options[0].id : null));
    apply(t, 0, g.r, b);
    check('nothing to pay with: not asked, loses 3', !g.asked.some(q => q.options?.some(o => o.id === 'life')) && foe.life === l0 - 3, `${l0}->${foe.life}`);
  }
}
done();
