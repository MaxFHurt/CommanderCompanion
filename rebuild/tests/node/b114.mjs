// Phase 14 batch 1 (long tail): conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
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

section('compile: new wordings are supported, old near-misses stay by hand');
for (const s of [
  "If you don't control a Food, draw a card.",
  'Mill three cards. If a land card was milled this way, draw a card.',
  'Mill four cards. You gain life equal to the number of creature cards milled this way.',
  'If this is the second time this ability has resolved this turn, draw a card.',
  'If you control an artifact and an enchantment, draw a card.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).effects));
{ // a count of cards sacrificed as a COST is not counted by the effect (no earlier effect sacrificed them)
  const r = comp('You gain life equal to the number of creatures sacrificed this way.');
  check('a "this way" count with no instruction before it stays by hand', !r.supported, JSON.stringify(r.effects));
}
check('"If you do" no longer catches "If you don\'t"', comp("If you don't control a Food, draw a card.").effects.every(e => e.kind !== 'if-you-do' && !/did/.test(e.test || '')));

section('conditions: true vs false');
{
  const t = base(); const h0 = hand(t);
  run(t, "If you don't control a Food, draw a card.");
  check('no Food: draws', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Food', 'Artifact — Food')); const h2 = hand(t2);
  run(t2, "If you don't control a Food, draw a card.");
  check('with a Food: no draw', hand(t2) === h2, `${h2} -> ${hand(t2)}`);
}
{
  const txt = 'If you control an artifact and an enchantment, draw a card.';
  const t = base(); mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); const h0 = hand(t); run(t, txt);
  check('"A and B": only one of them, no draw', hand(t) === h0);
  mk(t, 0, 'battlefield', SC('Charm', 'Enchantment')); run(t, txt);
  check('"A and B": both, draws', hand(t) === h0 + 1);
}
{
  const t = base(); const txt = 'If this is the second time this ability has resolved this turn, draw a card.';
  const h0 = hand(t); const r = comp(txt); const src = mk(t, 0, 'battlefield', SC('Engine', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('first resolution: no draw', hand(t) === h0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('second resolution: draws', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('third resolution: no draw', hand(t) === h0 + 1);
}

section('"this way" counts');
{
  const txt = 'Mill three cards. If a land card was milled this way, draw a card.';
  const t = base(); top(t, 0, [SC('A', 'Instant'), SC('B', 'Sorcery'), SC('C', 'Artifact')]); const h0 = hand(t); run(t, txt);
  check('no land milled: no draw', hand(t) === h0, `${h0} -> ${hand(t)}`);
  const t2 = base(); top(t2, 0, [SC('A', 'Instant'), SC('L', 'Land'), SC('C', 'Artifact')]); const h2 = hand(t2); run(t2, txt);
  check('a land milled: draws', hand(t2) === h2 + 1, `${h2} -> ${hand(t2)}`);
}
{
  const t = base(); top(t, 0, [SC('Z1', 'Creature — Zombie', '', { p: 1, t: 1 }), SC('I', 'Instant'), SC('Z2', 'Creature — Zombie', '', { p: 1, t: 1 }), SC('L', 'Land')]);
  const l0 = t.P(0).life; run(t, 'Mill four cards. You gain life equal to the number of creature cards milled this way.');
  check('gains 2 life for 2 creature cards milled', t.P(0).life === l0 + 2, `${l0} -> ${t.P(0).life}`);
}

section('"that many" after an earlier instruction');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Hydra', 'Creature — Hydra', '', { p: 1, t: 1 })); src.counters = { '+1/+1': 3 };
  const txt = 'Remove all +1/+1 counters from this creature. Create that many 1/1 green Saproling creature tokens.';
  const r = comp(txt, 'Hydra'); check('compiles', r.supported, JSON.stringify(r.effects));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  const saps = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Saproling').length;
  check('three counters removed, three tokens', !(src.counters?.['+1/+1'] > 0) && saps === 3, `${saps} tokens`);
  src.counters = { '+1/+1': 1 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  const saps2 = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Saproling').length;
  check('one counter: one more token', saps2 === 4, `${saps2} tokens`);
}

section('"instead" with a pronoun');
{
  const r = comp('Target creature gets -2/-2 until end of turn. If you control a Knight, that creature gets -4/-4 until end of turn instead.');
  check('compiles with one target and a condition pair', r.supported && r.requirements.length === 1 && r.effects.filter(e => e.kind === 'condition').length === 2, JSON.stringify(r.effects));
  for (const knight of [false, true]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 3, t: 3 }));
    if (knight) mk(t, 0, 'battlefield', SC('Squire', 'Creature — Human Knight', '', { p: 1, t: 1 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
    const alive = t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId);
    check(knight ? 'with a Knight: -4/-4 instead, the 3/3 dies' : 'no Knight: only -2/-2, the 3/3 lives', alive === !knight);
  }
}

section('intervening if');
{
  const c = parseCondition("you don't control a Food");
  check('control condition parses and checks on the trigger too (intervening if)', c?.test === 'b114-control' && c.iv === true, JSON.stringify(c));
  const t = base(); check('condition holds with no Food', conditionHolds(t.game, t.P(0).playerId, { kind: 'condition', ...c }, {}));
  mk(t, 0, 'battlefield', SC('Food', 'Artifact — Food')); check('condition fails with a Food', !conditionHolds(t.game, t.P(0).playerId, { kind: 'condition', ...c }, {}));
}
section('review fixes: zones, "return it", excess, exchange, counters removed');
{ // Oloro: "At the beginning of your upkeep, if Oloro is in the command zone, you gain 2 life." works from the command zone
  const t = base(); const p = t.P(0);
  const c = mk(t, 0, 'hand', SC('Oloro, Ageless Ascetic', 'Legendary Creature — Giant Soldier', 'At the beginning of your upkeep, you gain 2 life.\nAt the beginning of your upkeep, if Oloro is in the command zone, you gain 2 life.', { p: 4, t: 5 }));
  p.deck.hand.splice(p.deck.hand.indexOf(c), 1); c.zone = 'commandZone'; p.deck.commandZone = [c];
  const trg = collectTriggers(t.game, { type: 'upkeep', playerId: p.playerId });
  check('Oloro in the command zone: only its command-zone upkeep ability triggers', trg.filter(x => x.sourceId === c.instanceId).length === 1, JSON.stringify(trg.map(x => x.abilityText)));
  const t2 = base(); const o = mk(t2, 0, 'hand', SC('Plain Giant', 'Creature — Giant', 'At the beginning of your upkeep, you gain 2 life.', { p: 1, t: 1 }));
  t2.P(0).deck.hand.splice(t2.P(0).deck.hand.indexOf(o), 1); o.zone = 'commandZone'; t2.P(0).deck.commandZone = [o];
  check('a card without the command-zone wording does not trigger from there', !collectTriggers(t2.game, { type: 'upkeep', playerId: t2.P(0).playerId }).some(x => x.sourceId === o.instanceId));
}
{ // Spellpyre-style: "return this card from your graveyard" triggers from the graveyard, not from the battlefield
  const txt = 'At the beginning of each end step, if you cycled two or more cards this turn, return this card from your graveyard to your hand.';
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Pyre Bird', 'Creature — Phoenix', txt, { p: 2, t: 2 }));
  const b = mk(t, 0, 'battlefield', SC('Pyre Bird', 'Creature — Phoenix', txt, { p: 2, t: 2 }));
  const trg = collectTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  check('graveyard copy triggers, battlefield copy does not', trg.some(x => x.sourceId === g.instanceId) && !trg.some(x => x.sourceId === b.instanceId), JSON.stringify(trg.map(x => x.sourceId)));
}
{ // "return it to its owner's hand": the dying creature (Koll) or the permanent itself on the battlefield (Mana Bloom)
  const t = base(); const koll = mk(t, 0, 'battlefield', SC('Koll', 'Creature — Dwarf', '', { p: 3, t: 3 })); const v = mk(t, 0, 'battlefield', SC('Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  moveCard(t.game, v.instanceId, 'graveyard', {});
  applyEffects(t.game, t.P(0).playerId, comp("Return it to its owner's hand.").effects, { sourceId: koll.instanceId, eventCard: v.instanceId });
  check('Koll: the creature that died returns to hand, Koll stays', t.P(0).deck.hand.some(c => c.instanceId === v.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === koll.instanceId));
  const bloom = mk(t, 0, 'battlefield', SC('Bloom', 'Enchantment'));
  applyEffects(t.game, t.P(0).playerId, comp("If this enchantment has no charge counters on it, return it to its owner's hand.").effects, { sourceId: bloom.instanceId });
  check('Mana Bloom: with no charge counters it returns to hand', t.P(0).deck.hand.some(c => c.instanceId === bloom.instanceId));
  const kami = mk(t, 0, 'battlefield', SC('Kami', 'Creature — Spirit', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, comp('Return this card from your graveyard to your hand.').effects, { sourceId: kami.instanceId });
  check('"from your graveyard" does not bounce it from the battlefield', t.P(0).deck.battlefield.some(c => c.instanceId === kami.instanceId));
}
{ // Bottle-Cap Blast: 5 damage to a 2/2 → 3 Treasures; to a 6/6 → none
  const txt = 'Bottle-Cap Blast deals 5 damage to any target. If excess damage was dealt to a permanent this way, create that many tapped Treasure tokens.';
  for (const [tt, want] of [[2, 3], [6, 0]]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Target', 'Creature — Bear', '', { p: tt, t: tt }));
    applyEffects(t.game, t.P(0).playerId, comp(txt, 'Bottle-Cap Blast').effects, { sourceId: null, target0: v.instanceId });
    const tr = t.P(0).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
    check(`excess damage on a ${tt}/${tt}: ${want} Treasures (with the Treasure type)`, tr === want, `${tr}`);
  }
}
{ // Mister Negative: exchange 10 with 30 → you lost nothing; 30 with 10 → draw 20
  const txt = 'Exchange life totals with target opponent. If you lost life this way, draw that many cards.';
  const r = comp(txt, 'Mister Negative'), ex = r.effects.filter(e => e.kind !== 'condition' || e.test !== 'chosen');
  for (const [mine, theirs, want] of [[30, 10, 20], [10, 30, 0]]) {
    const t = base(); t.P(0).life = mine; t.P(1).life = theirs; const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, ex, { sourceId: null, player0: t.P(1).playerId, mayDo0: true });
    check(`exchange ${mine} for ${theirs}: draws ${want}`, hand(t) - h0 === want, `${hand(t) - h0}`);
  }
}
{ // Ventifact Bottle: tap it, remove all charge counters, add {C} for each removed
  const txt = 'If this artifact has a charge counter on it, tap it and remove all charge counters from it. Add {C} for each charge counter removed this way.';
  const r = comp(txt, 'Ventifact Bottle'); check('Ventifact Bottle compiles all three instructions', r.supported && r.effects.some(e => e.kind === 'remove-counter') && r.effects.some(e => e.kind === 'add-mana' && e.amount?.kind === 'b114-prev'), JSON.stringify(r.effects));
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Bottle', 'Artifact')); b.counters = { charge: 4 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: b.instanceId });
  const pool = JSON.stringify(t.P(0).mana || {});
  check('four counters removed, bottle tapped, four colorless mana', !(b.counters?.charge > 0) && b.tapped && /"C":4/.test(pool), pool);
}
{ // add-mana "for each": Rite of Flame, Jeska's Will-style, Neheb
  const t = base(); for (const i of [0, 1]) mk(t, i, 'graveyard', SC('Rite of Flame', 'Sorcery'));
  applyEffects(t.game, t.P(0).playerId, comp('Add {R}, then add {R} for each card named Rite of Flame in each graveyard.', 'Rite of Flame').effects, { sourceId: null });
  check('Rite of Flame with two in graveyards: RRR', t.P(0).mana.floating.R === 3, JSON.stringify(t.P(0).mana.floating));
  const t2 = base(); for (let n = 0; n < 4; n++) mk(t2, 1, 'hand', SC('C' + n, 'Instant'));
  const r = comp("Add {R} for each card in target opponent's hand.");
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('one R per card in the target opponent\'s hand', t2.P(0).mana.floating.R === t2.P(1).deck.hand.length && t2.P(1).deck.hand.length >= 4, `${t2.P(0).mana.floating.R} vs ${t2.P(1).deck.hand.length}`);
  const t3 = base(); applyEffects(t3.game, t3.P(0).playerId, comp('Each opponent loses 3 life.').effects, { sourceId: null, onEvent: e => queueTriggers(t3.game, e) });
  applyEffects(t3.game, t3.P(0).playerId, comp('Add {R} for each 1 life your opponents have lost this turn.').effects, { sourceId: null });
  check('Neheb: three life lost, RRR', t3.P(0).mana.floating.R === 3, JSON.stringify(t3.P(0).mana.floating));
  check('a "for each" nobody can count stays by hand', !comp('Add {C} for each {S} spent to cast this spell.').supported);
}
{ // Life Burst: both gains go to the target player
  const t = base(); mk(t, 0, 'graveyard', SC('Life Burst', 'Instant')); const l1 = t.P(1).life, l0 = t.P(0).life;
  const r = comp('Target player gains 4 life, then gains 4 life for each card named Life Burst in each graveyard.', 'Life Burst');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('Life Burst on an opponent with one in a graveyard: they gain 8, you gain 0', t.P(1).life === l1 + 8 && t.P(0).life === l0, `${t.P(1).life - l1} / ${t.P(0).life - l0}`);
}
{ // Galvanize: "deals 5 damage to that creature instead" hits the target (it used to name no creature)
  const txt = "Galvanize deals 3 damage to target creature. If you've drawn two or more cards this turn, Galvanize deals 5 damage to that creature instead.";
  for (const drew of [false, true]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Big', 'Creature — Beast', '', { p: 4, t: 4 }));
    if (drew) applyEffects(t.game, t.P(0).playerId, comp('Draw two cards.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
    applyEffects(t.game, t.P(0).playerId, comp(txt, 'Galvanize').effects, { sourceId: null, target0: v.instanceId });
    const alive = t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId);
    check(drew ? 'Galvanize after two draws kills a 4/4' : 'Galvanize without the draws leaves a 4/4', alive === !drew);
  }
}
{ // Gustcloak: untap it and remove it from combat
  const r = comp('Untap it and remove it from combat.');
  check('Gustcloak wording compiles to untap + remove from combat on the same creature', r.supported && r.effects.map(e => e.kind + ':' + e.bind).join() === 'untap:eventCard,remove-from-combat:eventCard', JSON.stringify(r.effects));
}
check('"tap target creature and remove …" no longer swallows the second instruction', comp('Tap target creature and remove a charge counter from it.').effects.some(e => e.kind === 'remove-counter'));
section('batch 2: play permissions after exiling');
check('Hostage Taker ("mana of any type can be spent") reads since idea anymanacast (casting.js pays it as generic)', comp('Exile another target creature or artifact until this creature leaves the battlefield. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.', 'Hostage Taker').supported);
{ // a permission set on an opponent's exiled card: it sits with your exiled cards, castable for its own cost, not by its owner
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); t.game.cardDefinitions[v.definitionId].manaCost = '{1}{G}{G}';
  const r = comp('Exile target creature. You may cast that card for as long as it remains exiled.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  const h = t.P(0).deck.exile.find(c => c.instanceId === v.instanceId);
  check('the exiled creature sits with your exiled cards, castable for as long as it is exiled', !!h && h.playPermission?.until === 'forever', JSON.stringify(h?.playPermission));
  const modes = h ? castModes(t.game, t.P(0), h, t.game.cardDefinitions[h.definitionId]) : [];
  check('you can cast it for its mana cost', modes.some(m => m.id === 'normal' && m.cost === '{1}{G}{G}'), JSON.stringify(modes));
  check('the opponent cannot cast it', !castModes(t.game, t.P(1), h, t.game.cardDefinitions[h.definitionId]).some(m => m.id === 'normal' || m.id === 'free-exile'));
}
{ // Stolen Goods: exile until a nonland card, cast it free this turn; the lands stay exiled
  const t = base(); top(t, 1, [SC('L1', 'Land'), SC('L2', 'Land'), SC('Bolt', 'Instant'), SC('After', 'Sorcery')]);
  const r = comp('Target opponent exiles cards from the top of their library until they exile a nonland card. Until end of turn, you may cast that card without paying its mana cost.', 'Stolen Goods');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const names = c => t.game.cardDefinitions[c.definitionId]?.name;
  const bolt = t.P(0).deck.exile.find(c => names(c) === 'Bolt');
  check('three cards exiled, the instant (only) free to cast this turn', bolt?.playPermission?.free && bolt.playPermission.until === 'turn' && t.P(1).deck.exile.filter(c => /^L/.test(names(c))).length === 2 && !t.P(1).deck.exile.some(c => c.playPermission), JSON.stringify(t.P(1).deck.exile.map(names)));
  check('"Sorcery" below it is still in the library', names(t.P(1).deck.remainingLibrary[0]) === 'After');
}
{ // Gríma: exile until an instant or sorcery, cast it free now, the rest to the bottom
  const t = base(); top(t, 1, [SC('L1', 'Land'), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Ponder', 'Sorcery')]);
  const r = comp("That player exiles cards from the top of their library until they exile an instant or sorcery card. You may cast that card without paying its mana cost. Then that player puts the exiled cards that weren't cast this way on the bottom of their library in a random order.", 'Gríma');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  const names = c => t.game.cardDefinitions[c.definitionId]?.name, lib = t.P(1).deck.remainingLibrary;
  check('the sorcery waits to be cast free', (t.game.flow.freeCastQueue || []).some(x => names(t.P(0).deck.exile.find(c => c.instanceId === x.instanceId) || {}) === 'Ponder'), JSON.stringify(t.game.flow.freeCastQueue));
  check('the land and creature went to the bottom', lib.slice(-2).map(names).sort().join() === 'Bear,L1', JSON.stringify(lib.slice(-2).map(names)));
}
{ // Hidetsugu and Kairi: life equal to the exiled card's mana value
  const t = base(); const tc = SC('Big Spell', 'Sorcery'); tc.cmc = 6; top(t, 0, [tc]); t.game.cardDefinitions[t.P(0).deck.remainingLibrary[0].definitionId].manaValue = 6;
  const l1 = t.P(1).life;
  const r = comp('Exile the top card of your library. Target opponent loses life equal to its mana value. If it\'s an instant or sorcery card, you may cast it without paying its mana cost.', 'Hidetsugu and Kairi');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('opponent loses 6, the sorcery is offered free', t.P(1).life === l1 - 6 && (t.game.flow.freeCastQueue || []).length === 1, `${l1 - t.P(1).life}`);
}
{ // Filtered permission: only the noncreature spells among the exiled cards
  const t = base(); top(t, 0, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Ponder', 'Sorcery'), SC('Island', 'Land')]);
  const r = comp('Exile the top three cards of your library. Until end of turn, you may cast noncreature spells from among those cards without paying their mana costs.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const names = c => t.game.cardDefinitions[c.definitionId]?.name, ex = t.P(0).deck.exile;
  check('only the sorcery gets a free cast permission', ex.length === 3 && ex.filter(c => c.playPermission).map(names).join() === 'Ponder' && ex.find(c => names(c) === 'Ponder').playPermission.free, JSON.stringify(ex.map(c => [names(c), c.playPermission])));
}
check('exiling the top cards of an opponent\'s library with no permission after it stays by hand (Maralen)', !comp("Exile the top two cards of target opponent's library.").supported);
check('…with "you may cast that card" after it, it reads', comp("Exile the top card of that player's library. You may cast that card this turn.").supported);
check('"you may play it if you control a Kavu" (checked when playing) stays by hand', !comp('Exile the top card of your library. For as long as that card remains exiled, you may play it if you control a Kavu.').supported);
{ const sp = comp('Exile up to one target nonland permanent and up to one target nonland permanent card from a graveyard.'); check('two targets in one exile sentence: read as TWO optional targets, never one (The Spot; batch 50 b160B)', sp.supported && sp.requirements.length === 2 && sp.requirements.every(q => q.optional)); }   // b160B: was "stays by hand"; now read exactly
{ // cards read with the older "permit-recent" before batch 2 still get their permission (Knacksaw Clique, Loot)
  const t = base(); top(t, 1, [SC('Ponder', 'Sorcery')]);
  const r = comp('Target opponent exiles the top card of their library. Until end of turn, you may play that card.', 'Knacksaw Clique');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  const all = [...t.P(0).deck.exile, ...t.P(1).deck.exile];
  check('Knacksaw Clique: the opponent\'s exiled card is playable by you this turn', all.length === 1 && all[0].playPermission?.playerId === t.P(0).playerId && all[0].playPermission.until === 'turn', JSON.stringify(all.map(c => c.playPermission)));
  const t2 = base(); top(t2, 0, [SC('A', 'Sorcery'), SC('B', 'Instant'), SC('C', 'Land')]);
  applyEffects(t2.game, t2.P(0).playerId, comp('Exile the top two cards of your library. You may play them this turn.').effects, { sourceId: null });
  check('"exile the top two … you may play them this turn": both playable', t2.P(0).deck.exile.length === 2 && t2.P(0).deck.exile.every(c => c.playPermission?.until === 'turn'));
}
section('batch 2: small wordings');
{ // Succumb to the Cold: tap one or two, a stun counter on each
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Tap one or two target creatures an opponent controls. Put a stun counter on each of them.', 'Succumb to the Cold');
  check('Succumb: one or two targets (at least one)', r.requirements[0]?.min === 1 && r.requirements[0]?.max === 2, JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('both tapped with a stun counter', [a, b].every(c => c.tapped && c.counters?.stun === 1), JSON.stringify([a, b].map(c => [c.tapped, c.counters])));
}
{ // Investigate that many times (combat damage)
  const t = base(); run(t, 'Investigate that many times.', { eventAmount: 3 });
  check('Piper Wright dealing 3: three Clues', t.P(0).deck.battlefield.filter(c => /Clue/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length === 3);
}
{ // You and that player each draw that many cards
  const t = base(); const h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  run(t, 'You and that player each draw that many cards.', { eventAmount: 2, eventPlayer: t.P(1).playerId });
  check('Diviner Spirit dealing 2: you and that player each draw 2', t.P(0).deck.hand.length === h0 + 2 && t.P(1).deck.hand.length === h1 + 2);
}
{ // Firemind Vessel: two mana of different colors
  const r = comp('Add two mana of different colors.');
  const t = base(); const before = { ...t.P(0).mana.available };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, manaColor0: 'U', manaColor1: 'R' });
  check('Firemind Vessel: adds U and R', t.P(0).mana.available.U === (before.U || 0) + 1 && t.P(0).mana.available.R === (before.R || 0) + 1);
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, manaColor0: 'U', manaColor1: 'U' }); } catch { threw = true; }
  check('…and refuses the same color twice', threw);
}
{ // Descend 4: Basking Capybara gets +3/+0 with four permanent cards in your graveyard
  const t = base(); const cap = mk(t, 0, 'battlefield', SC('Basking Capybara', 'Creature — Capybara', 'Descend 4 — This creature gets +3/+0 as long as there are four or more permanent cards in your graveyard.', { p: 1, t: 3 }));
  const def = () => t.game.cardDefinitions[cap.definitionId];
  for (let k = 0; k < 3; k++) mk(t, 0, 'graveyard', SC(`L${k}`, 'Land'));
  mk(t, 0, 'graveyard', SC('Bolt', 'Instant'));
  const p3 = effectivePower(cap, def(), t.game);
  mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('Capybara: 1 power with three permanent cards (an instant doesn\'t count), 4 with four', p3 === 1 && effectivePower(cap, def(), t.game) === 4, `${p3} / ${effectivePower(cap, def(), t.game)}`);
}
{ // Celebration: Grand Ball Guest gets +1/+1 and trample once two nonland permanents entered under your control this turn
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Grand Ball Guest', 'Creature — Human Peasant', 'Celebration — This creature gets +1/+1 and has trample as long as two or more nonland permanents entered the battlefield under your control this turn.', { p: 2, t: 2 }));
  const def = () => t.game.cardDefinitions[g.definitionId];
  const before = [effectivePower(g, def(), t.game), hasKeyword(g, def(), 'trample', t.game)];
  const enter = (name, type) => queueTriggers(t.game, { type: 'enters-battlefield', sourceId: `x-${name}`, controllerId: t.P(0).playerId, typeLine: type });
  enter('Forest', 'Basic Land — Forest'); enter('Ring', 'Artifact');
  const mid = effectivePower(g, def(), t.game);
  enter('Bear', 'Creature — Bear');
  check('Grand Ball Guest: 2 power, then still 2 after a land and an artifact, then 3 with trample after a second nonland permanent', before[0] === 2 && !before[1] && mid === 2 && effectivePower(g, def(), t.game) === 3 && hasKeyword(g, def(), 'trample', t.game), JSON.stringify([before, mid, effectivePower(g, def(), t.game)]));
}
{ // Murderous Rider: dies, goes to the bottom of the library; The Cauldron: the creature that died
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Rider', 'Creature — Human Knight', '', { p: 2, t: 3 }));
  run(t, "Put it on the bottom of its owner's library.", { sourceId: g.instanceId, eventCard: g.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('Murderous Rider ends at the bottom of the library', lib[lib.length - 1]?.instanceId === g.instanceId && !t.P(0).deck.graveyard.includes(g));
  const t2 = base(); const src = mk(t2, 0, 'battlefield', SC('Cauldron', 'Artifact')), d = mk(t2, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, comp("Put it on the bottom of its owner's library.").effects, { sourceId: src.instanceId, eventCard: d.instanceId });
  const lib2 = t2.P(0).deck.remainingLibrary;
  check('The Cauldron: the creature that died goes to the bottom, the Cauldron stays', lib2[lib2.length - 1]?.instanceId === d.instanceId && t2.P(0).deck.battlefield.includes(src));
  check('"put it on the bottom" after another instruction stays by hand', !comp("Exile target creature. Put it on the bottom of its owner's library.").supported);
}
section('idea "that many" re-check: cards already automatic');
{ // "Discard any number of cards, then draw that many cards." (Illuminate History): it read the trigger's amount (0 in a spell)
  const t = base(); top(t, 0, [SC('A', 'Land'), SC('B', 'Land'), SC('C', 'Land'), SC('D', 'Land'), SC('E', 'Land')]);
  applyEffects(t.game, t.P(0).playerId, comp('Draw three cards.').effects, { sourceId: null });
  const r = comp('Discard any number of cards, then draw that many cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(0).deck.hand.slice(0, 2).map(c => c.instanceId) });
  check('discarding two draws two', t.P(0).deck.hand.length === 3 && t.P(0).deck.graveyard.length === 2, `${t.P(0).deck.hand.length}`);
}
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
{ // "Whenever you discard one or more cards, create that many …" (Cryptcaller Chariot): one trigger counting the cards, not one per card with 0
  const t = base(); top(t, 0, [SC('A', 'Land'), SC('B', 'Land'), SC('C', 'Land')]); applyEffects(t.game, t.P(0).playerId, comp('Draw three cards.').effects, { sourceId: null });
  const src = mk(t, 0, 'battlefield', SC('Chariot', 'Artifact — Vehicle', 'Whenever you discard one or more cards, create that many tapped 2/2 black Zombie creature tokens.'));
  const per = mk(t, 0, 'battlefield', SC('Per Card', 'Enchantment', 'Whenever you discard a card, draw a card.'));
  const r = comp('Discard two cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(0).deck.hand.slice(0, 2).map(c => c.instanceId), onEvent: e => queueTriggers(t.game, e) });
  const all = t.game.pendingTriggers.slice(), rows = all.filter(x => x.sourceId === src.instanceId), perRows = all.filter(x => x.sourceId === per.instanceId); t.game.pendingTriggers = [];
  check('discarding two: one "one or more" trigger with amount 2', rows.length === 1 && rows[0].event.amount === 2, JSON.stringify(rows.map(x => x.event.amount)));
  check('…and "whenever you discard a card" still triggers twice', perRows.length === 2);
}
{ // Inti: "Whenever you discard one or more cards, exile the top card of your library …" exiles one card per discard action
  const t = base(); top(t, 0, [SC('A', 'Land'), SC('B', 'Land'), SC('C', 'Land')]); applyEffects(t.game, t.P(0).playerId, comp('Draw three cards.').effects, { sourceId: null });
  const src = mk(t, 0, 'battlefield', SC('Inti', 'Legendary Creature — Human Soldier', 'Whenever you discard one or more cards, exile the top card of your library. You may play that card until your next end step.', { p: 2, t: 2 }));
  const r = comp('Discard two cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(0).deck.hand.slice(0, 2).map(c => c.instanceId), onEvent: e => queueTriggers(t.game, e) });
  check('Inti: discarding two cards triggers once', pendingFor(t, src).length === 1);
}
{ // "Whenever you attack with one or more legendary creatures, you gain that much life." / "… one or more creatures, create that many …"
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Legend', 'Legendary Creature — Human', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Grunt', 'Creature — Human', '', { p: 2, t: 2 }));
  const al = mk(t, 0, 'battlefield', SC('Alliance', 'Enchantment', 'Whenever you attack with one or more legendary creatures, you gain that much life.'));
  const rr = mk(t, 0, 'battlefield', SC('Rousing', 'Enchantment', 'Whenever you attack with one or more creatures, create that many 1/1 green and white Citizen creature tokens.'));
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [a.instanceId, b.instanceId] });
  const all = t.game.pendingTriggers.slice(); t.game.pendingTriggers = [];
  check('attacking with a legend and a non-legend: 1 for the legendary count, 2 for all attackers', all.find(x => x.sourceId === al.instanceId)?.event.amount === 1 && all.find(x => x.sourceId === rr.instanceId)?.event.amount === 2, JSON.stringify(all.map(x => x.event.amount)));
}
{ // "Whenever one or more tokens you control enter, put that many +1/+1 counters on this creature." (Woodland Champion)
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Champion', 'Creature — Elf Scout', 'Whenever one or more tokens you control enter, put that many +1/+1 counters on this creature.', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, comp('Create three 1/1 white Soldier creature tokens.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const rows = pendingFor(t, src);
  check('three tokens: one trigger with amount 3', rows.length === 1 && rows[0].event.amount === 3, JSON.stringify(rows.map(x => x.event.amount)));
}
{ // Abilities and spells with no amount to read go back to by hand
  const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });
  check('Foul-Tongue Shriek ("You gain that much life" in a spell) is by hand', !an('Foul-Tongue Shriek', 'Instant', 'Target opponent loses 1 life for each attacking creature you control. You gain that much life.').fullyAutomated);
  check('Voracious Bibliophile (batch 103: the targets are counted) is automatic', an('Voracious Bibliophile', 'Creature — Human Wizard', 'Whenever you cast a spell with one or more targets, draw that many cards.').fullyAutomated);   // b213A
  check('Relic Amulet (remove all counters: that much damage) stays automatic', an('Relic Amulet', 'Artifact', 'Whenever you cast an instant or sorcery spell, you may put a charge counter on this artifact.\n{2}, {T}, Remove all charge counters from this artifact: It deals that much damage to target creature.').activated.every(a => a.supported));
  check('Diviner Spirit (combat damage: that many) stays automatic', an('Diviner Spirit', 'Creature — Spirit', 'Whenever this creature deals combat damage to a player, you and that player each draw that many cards.').fullyAutomated);
}
check('"look at the top card … you may cast that card" (still in the library) stays by hand', !comp('Look at the top card of your library. You may cast that card without paying its mana cost.').supported);
section('batch 3: "that many" exile, moving a counter, Dragon Auras, damage to blockers');
{ // "exile that many cards from the top of your library" (Dream Pillager): the trigger's amount
  const t = base(); top(t, 0, [SC('A', 'Land'), SC('B', 'Land'), SC('C', 'Land'), SC('D', 'Land')]);
  const r = comp('Exile that many cards from the top of your library. Until end of turn, you may cast spells from among those cards.');
  check('that-many impulse compiles', r.supported, JSON.stringify(r.unsupported));
  const before = t.P(0).deck.exile.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, thatMany: 3, eventAmount: 3 });
  check('…exiles three cards', t.P(0).deck.exile.length - before === 3, String(t.P(0).deck.exile.length - before));
}
{ // "Move a +1/+1 counter from this artifact onto target creature." (Explorer's Cache)
  const t = base();
  const cache = mk(t, 0, 'battlefield', SC('Cache', 'Artifact', '')); cache.counters = { '+1/+1': 2 };
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Move a +1/+1 counter from this artifact onto target creature.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cache.instanceId, [r.requirements[0].bind]: bear.instanceId });
  check('move: the artifact has one counter left and the creature has one', cache.counters['+1/+1'] === 1 && bear.counters?.['+1/+1'] === 1, JSON.stringify([cache.counters, bear.counters]));
  const r2 = comp('Move a +1/+1 counter from target creature onto this creature.');
  const fiend = mk(t, 0, 'battlefield', SC('Fiend', 'Artifact Creature — Horror', '', { p: 0, t: 0 }));
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: fiend.instanceId, [r2.requirements[0].bind]: bear.instanceId });
  check('move from a target onto this creature', !bear.counters?.['+1/+1'] && fiend.counters?.['+1/+1'] === 1, JSON.stringify([bear.counters, fiend.counters]));
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: fiend.instanceId, [r2.requirements[0].bind]: bear.instanceId });
  check('…with no counter to move, nothing moves', fiend.counters?.['+1/+1'] === 1);
  check('two targets ("onto a second target creature") read since b163A (Daghatar): two different creature targets', comp('Move a +1/+1 counter from target creature onto a second target creature.').supported && comp('Move a +1/+1 counter from target creature onto a second target creature.').requirements.length === 2);   // b163A: was "stay by hand"; Daghatar the Adamant now reads it, the second target can't be the first
}
{ // Dragon Wings: "When a creature with mana value 6 or greater enters, you may return this card from your graveyard to the battlefield attached to that creature."
  const t = base();
  const wings = mk(t, 0, 'graveyard', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.\nWhen a creature with mana value 6 or greater enters, you may return this card from your graveyard to the battlefield attached to that creature.'));
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Dragon', '', { p: 6, t: 6 }));
  const r = comp('return this card from your graveyard to the battlefield attached to that creature.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: wings.instanceId, eventCard: big.instanceId });
  const now = t.P(0).deck.battlefield.find(c => c.instanceId === wings.instanceId);
  check('Dragon Aura returns attached to the creature', now && now.attachedTo === big.instanceId);
  const t2 = base();
  const w2 = mk(t2, 0, 'graveyard', SC('Wings', 'Enchantment — Aura', 'Enchant creature'));
  const gone = mk(t2, 0, 'graveyard', SC('Gone', 'Creature — Dragon', '', { p: 6, t: 6 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: w2.instanceId, eventCard: gone.instanceId });
  check('…with the creature gone, the Aura stays in the graveyard', t2.P(0).deck.graveyard.some(c => c.instanceId === w2.instanceId));
}
{ // Battle-Scarred Goblin: "Whenever this creature becomes blocked, it deals 1 damage to each creature blocking it." Triggers once for two blockers.
  const t = base();
  const gob = mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', 'Whenever this creature becomes blocked, it deals 1 damage to each creature blocking it.', { p: 2, t: 2 }));
  const b1 = mk(t, 1, 'battlefield', SC('W1', 'Creature — Wall', '', { p: 0, t: 3 })), b2 = mk(t, 1, 'battlefield', SC('W2', 'Creature — Wall', '', { p: 0, t: 3 }));
  t.game.combatState = { attackers: [{ instanceId: gob.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: gob.instanceId, blockerId: b1.instanceId }, { attackerId: gob.instanceId, blockerId: b2.instanceId }] } } };
  queueTriggers(t.game, { type: 'blocks', blockerId: b1.instanceId, attackerId: gob.instanceId, sourceId: b1.instanceId, controllerId: t.P(1).playerId });
  queueTriggers(t.game, { type: 'blocks', blockerId: b2.instanceId, attackerId: gob.instanceId, sourceId: b2.instanceId, controllerId: t.P(1).playerId, attackerAgain: true });
  check('"becomes blocked" by two creatures triggers once', pendingFor(t, gob).length === 1);
  const r = comp('it deals 1 damage to each creature blocking it.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: gob.instanceId, eventCard: b1.instanceId });
  check('…and deals 1 damage to each blocker', Number(b1.damageMarked || 0) === 1 && Number(b2.damageMarked || 0) === 1, JSON.stringify([b1.damageMarked, b2.damageMarked]));
  const torch = mk(t, 0, 'battlefield', SC('Torch', 'Artifact — Equipment', 'Whenever equipped creature becomes blocked, it deals 2 damage to each creature blocking it.\nEquip {1}')); torch.attachedTo = gob.instanceId;
  queueTriggers(t.game, { type: 'blocks', blockerId: b1.instanceId, attackerId: gob.instanceId, sourceId: b1.instanceId, controllerId: t.P(1).playerId });
  check('Trailblazer\'s Torch: "equipped creature becomes blocked" triggers', pendingFor(t, torch).length === 1);
  applyEffects(t.game, t.P(0).playerId, comp('it deals 2 damage to each creature blocking it.').effects, { sourceId: torch.instanceId });
  check('…the equipped creature deals 2 to each of its blockers', Number(b1.damageMarked || 0) >= 3 || t.P(1).deck.graveyard.some(c => c.instanceId === b1.instanceId), JSON.stringify([b1.damageMarked]));
}

{ // "Return an instant or sorcery card at random from your graveyard to your hand." (Charmbreaker Devils); "two creature cards … to the battlefield" (Moldgraf Monstrosity)
  const t = base();
  const bolt = mk(t, 0, 'graveyard', SC('Bolt', 'Instant')), land = mk(t, 0, 'graveyard', SC('Dirt', 'Land')), bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Return an instant or sorcery card at random from your graveyard to your hand.');
  check('random return: the only instant goes to the hand', t.P(0).deck.hand.some(c => c.instanceId === bolt.instanceId) && t.P(0).deck.hand.length === 1);
  const bear2 = mk(t, 0, 'graveyard', SC('Bear 2', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Return two creature cards at random from your graveyard to the battlefield.');
  check('…two creature cards to the battlefield, the land stays', [bear, bear2].every(b => t.P(0).deck.battlefield.some(c => c.instanceId === b.instanceId)) && t.P(0).deck.graveyard.some(c => c.instanceId === land.instanceId));
}

{ // Dragon Wings in the graveyard triggers when a big creature enters; Smoke Shroud when a Ninja you control enters
  const t = base();
  const wings = mk(t, 0, 'graveyard', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.\nWhen a creature with mana value 6 or greater enters, you may return this card from your graveyard to the battlefield attached to that creature.'));
  const big = { ...SC('Big', 'Creature — Dragon', '', { p: 6, t: 6 }), cmc: 6, mana_cost: '{4}{R}{R}' }, small = SC('Small', 'Creature — Elf', '', { p: 1, t: 1 });
  const b = mk(t, 0, 'hand', big), s2 = mk(t, 0, 'hand', small);
  moveCard(t.game, s2.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  check('Dragon Aura: a small creature entering does not trigger it', pendingFor(t, wings).length === 0);
  moveCard(t.game, b.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  check('…a mana value 6 creature triggers it from the graveyard', pendingFor(t, wings).length === 1);
  check('Ib Halfheart ("sacrifice it. If you do, it deals …") stays by hand', !comp('Sacrifice it. If you do, it deals 4 damage to each creature blocking it.').supported);
  const v = comp('You may exile that many cards from the top of your library. You may play those cards this turn.');
  check('"you may exile that many" asks first (Virtue of Courage)', v.supported && v.requirements[0]?.kind === 'yes-no', JSON.stringify(v.effects));
}

check('a ", or" list shares its last words (Kenessos: an Octopus creature fits, an Elf does not)', cardFitsWords({ typeLine: 'Creature — Octopus' }, 'Kraken, Leviathan, Octopus, or Serpent creature') && !cardFitsWords({ typeLine: 'Creature — Elf' }, 'Kraken, Leviathan, Octopus, or Serpent creature') && cardFitsWords({ typeLine: 'Enchantment' }, 'artifact, creature, or enchantment'));
section('batch 4: goad that player, reanimate attacking, hand-size damage, third from the top, small lists');
{ // "goad each creature that player controls" (Komainu Battle Armor): only the damaged player's creatures
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 2, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Goad each creature that player controls.', { eventPlayer: t.P(1).playerId });
  const goaded = c => (c.temporaryEffects || []).some(e => e.kind === 'goad');
  check('goad: that player\'s creature is goaded, the other opponent\'s is not', goaded(a) && !goaded(b));
}
{ // Olivia: "return target creature card from your graveyard to the battlefield tapped and attacking"
  const t = base();
  const att = mk(t, 0, 'battlefield', SC('Olivia', 'Legendary Creature — Vampire', '', { p: 3, t: 4 }));
  const dead = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Zombie', '', { p: 2, t: 2 }));
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: att.instanceId, defenderId: t.P(1).playerId, targetId: null, blocksConfirmed: false }], blocks: {}, defenders: [t.P(1).playerId] };
  const r = comp('Return target creature card from your graveyard to the battlefield tapped and attacking.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: att.instanceId, eventCard: att.instanceId, [r.requirements[0].bind]: dead.instanceId });
  const now = t.P(0).deck.battlefield.find(c => c.instanceId === dead.instanceId);
  check('reanimated tapped and attacking the same player', now && now.tapped && now.attacking === t.P(1).playerId && t.game.combatState.attackers.length === 2, JSON.stringify(now && [now.tapped, now.attacking]));
}
{ // Wheel of Torture: "deals X damage to that player, where X is 3 minus the number of cards in their hand" (never below 0)
  const t = base(); const p1 = t.P(1); p1.life = 40;
  for (const c of p1.deck.hand.splice(0)) p1.deck.remainingLibrary.push(c);
  p1.deck.hand.push(p1.deck.remainingLibrary.shift());
  run(t, 'This artifact deals X damage to that player, where X is 3 minus the number of cards in their hand.', { eventPlayer: p1.playerId }, 'Wheel');
  check('one card in hand: 2 damage', p1.life === 38, String(p1.life));
  for (let i = 0; i < 4; i++) p1.deck.hand.push(p1.deck.remainingLibrary.shift());
  run(t, 'This artifact deals X damage to that player, where X is 3 minus the number of cards in their hand.', { eventPlayer: p1.playerId }, 'Wheel');
  check('five cards in hand: no damage', p1.life === 38, String(p1.life));
}
{ // God-Eternal: "you may put it into its owner's library third from the top" (it died: from the graveyard)
  const t = base(); const god = mk(t, 0, 'graveyard', SC('God', 'Legendary Creature — Zombie God', '', { p: 5, t: 5 }));
  const r = comp("Put it into its owner's library third from the top.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: god.instanceId, eventCard: god.instanceId });
  check('God-Eternal goes third from the top', t.P(0).deck.remainingLibrary[2]?.instanceId === god.instanceId);
}
{ // Jace, the Living Guildpact -8: "Each player shuffles their hand and graveyard into their library. You draw seven cards."
  const t = base(); t.P(1).deck.hand.push(t.P(1).deck.remainingLibrary.shift());
  const r = comp('Each player shuffles their hand and graveyard into their library. You draw seven cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Jace -8: the opponent draws nothing, you draw seven', r.supported && t.P(1).deck.hand.length === 0 && t.P(0).deck.hand.length === 7, JSON.stringify([t.P(0).deck.hand.length, t.P(1).deck.hand.length]));
}
{ // Funeral Rites: "You draw two cards, lose 2 life, then mill two cards."; Tyrant Guard: creatures with counters
  const t = base(); t.P(0).life = 40; const gy = t.P(0).deck.graveyard.length;
  const r = comp('You draw two cards, lose 2 life, then mill two cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Funeral Rites: draw 2, lose 2, mill 2', hand(t) === 2 && t.P(0).life === 38 && t.P(0).deck.graveyard.length === gy + 2);
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })); a.counters = { shield: 1 };
  run(t, 'Creatures you control with counters on them gain hexproof and indestructible until end of turn.');
  check('Tyrant Guard: any counter counts', hasKeyword(a, t.game.cardDefinitions[a.definitionId], 'Hexproof', t.game) && !hasKeyword(b, t.game.cardDefinitions[b.definitionId], 'Hexproof', t.game));
}
{ // Stasis Cell: "Attach this Aura to target creature."; Voja: a named two-colour legendary token
  const t = base(); const cell = mk(t, 0, 'battlefield', SC('Cell', 'Enchantment — Aura', 'Enchant creature')), x = mk(t, 1, 'battlefield', SC('X', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Attach this Aura to target creature.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cell.instanceId, [r.requirements[0].bind]: x.instanceId });
  check('the Aura moves to the target creature', cell.attachedTo === x.instanceId);
  const v = comp('create Voja, a legendary 2/2 green and white Wolf creature token.');
  check('Voja: legendary, green and white', v.supported && v.effects[0].name === 'Voja' && v.effects[0].colors.join() === 'G,W');
}

{ // the God-Eternal trigger itself: dies, and put into exile from the battlefield
  const t = base(); const text = "When this creature dies or is put into exile from the battlefield, you may put it into its owner's library third from the top.";
  const g1 = mk(t, 0, 'battlefield', SC('God A', 'Legendary Creature — God', text, { p: 5, t: 5 })), g2 = mk(t, 0, 'battlefield', SC('God B', 'Legendary Creature — God', text, { p: 5, t: 5 }));
  moveCard(t.game, g1.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('God-Eternal: dying triggers it', pendingFor(t, g1).length === 1);
  moveCard(t.game, g2.instanceId, 'exile', { onEvent: e => queueTriggers(t.game, e) });
  check('…and so does exile from the battlefield', pendingFor(t, g2).length === 1);
}

{ // combat wordings: Plague Wight (blockers get -1/-1), Scorch Spitter (damage to what it attacks), Lord of Shatterskull Pass (defending player's creatures)
  const t = base(); t.P(1).life = 40;
  const w = mk(t, 0, 'battlefield', SC('Wight', 'Creature — Zombie', '', { p: 2, t: 1 }));
  const b1 = mk(t, 1, 'battlefield', SC('B1', 'Creature — Bear', '', { p: 2, t: 2 })), b2 = mk(t, 1, 'battlefield', SC('B2', 'Creature — Bear', '', { p: 2, t: 4 }));
  t.game.combatState = { attackers: [{ instanceId: w.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: w.instanceId, blockerId: b1.instanceId }] } } };
  run(t, 'each creature blocking it gets -1/-1 until end of turn.', { sourceId: w.instanceId });
  const def = c => t.game.cardDefinitions[c.definitionId];
  check('Plague Wight: the blocker gets -1/-1, the other creature does not', effectivePower(b1, def(b1), t.game) === 1 && effectivePower(b2, def(b2), t.game) === 2);
  run(t, "it deals 1 damage to the player or planeswalker it's attacking.", { sourceId: w.instanceId });
  check('Scorch Spitter: 1 damage to the defending player', t.P(1).life === 39, String(t.P(1).life));
  run(t, 'it deals 1 damage to each creature defending player controls.', { sourceId: w.instanceId, defendingPlayer: t.P(1).playerId });
  check('Swathcutter Giant: each of the defending player\'s creatures is dealt 1', Number(b2.damageMarked || 0) === 1 && !Number(w.damageMarked || 0));
}
{ // graveyard sweeps: Barishi (creature cards into the library), Zombie Mob (exile), Reckless Embermage (any target and itself)
  const t = base(); const gy = t.P(0).deck.graveyard;
  const c1 = mk(t, 0, 'graveyard', SC('C1', 'Creature — Bear', '', { p: 2, t: 2 })), l1 = mk(t, 0, 'graveyard', SC('L1', 'Land'));
  run(t, 'shuffle all creature cards from your graveyard into your library.');
  check('Barishi: the creature card is shuffled away, the land stays', !gy.includes(c1) && t.P(0).deck.remainingLibrary.some(c => c.instanceId === c1.instanceId) && gy.some(c => c.instanceId === l1.instanceId));
  const e1 = mk(t, 0, 'battlefield', SC('Embermage', 'Creature — Human Wizard', '', { p: 2, t: 2 })); t.P(1).life = 40;
  const r = comp('This creature deals 1 damage to any target and 1 damage to itself.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: e1.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  check('Reckless Embermage: 1 to the target and 1 to itself', t.P(1).life === 39 && Number(e1.damageMarked || 0) === 1);
}

done();
