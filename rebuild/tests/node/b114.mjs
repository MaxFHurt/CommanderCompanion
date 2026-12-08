// Phase 14 batch 1 (long tail): conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';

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
done();
