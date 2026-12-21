// Phase 14 batch 60 (agent A): new wordings, each played through the engine with a negative case.   node tests/node/b281.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(81);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `q${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b281-def-${++uid}`;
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

const lib = (t, i) => t.P(i).deck.remainingLibrary;
const gy = (t, i) => t.P(i).deck.graveyard;
const bf = (t, i) => t.P(i).deck.battlefield;
const putTop = (t, i, cards) => { for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib(t, i).splice(lib(t, i).indexOf(c), 1); lib(t, i).unshift(c); } };
const analyze = (name, type, text, p = 2) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, { p, t: 2 })));

section('Deep Space 9: exile four, every permanent card among them enters');
{
  const txt = 'Exile the top four cards of your library. Put all permanent cards exiled this way onto the battlefield.';
  check('compiles', comp(txt).supported && comp(txt).effects[0].kind === 'b170A-exile-put-permanents', JSON.stringify(comp(txt)));
  const t = base();
  putTop(t, 0, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bolt', 'Instant', ''), SC('Wall', 'Artifact', ''), SC('Gift', 'Enchantment — Aura', 'Enchant creature'), SC('Deeper', 'Land', '')]);
  const n0 = lib(t, 0).length, bf0 = bf(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
  const names = bf(t, 0).map(c => definitionFor(t.game, c).name);
  check('creature and artifact entered; instant did not', names.includes('Bear') && names.includes('Wall') && !names.includes('Bolt'), names.join());
  check('the 4 cards left the library, the 5th stays', n0 - lib(t, 0).length === 4 && definitionFor(t.game, lib(t, 0)[0]).name === 'Deeper');
  check('instant and Aura stay exiled', t.P(0).deck.exile.map(c => definitionFor(t.game, c).name).sort().join() === 'Bolt,Gift', t.P(0).deck.exile.map(c => definitionFor(t.game, c).name).join());
  check('2 permanents came in', bf(t, 0).length - bf0 === 2, `${bf0} -> ${bf(t, 0).length}`);
  check('whole card: the trigger is supported', analyze('Deep Space 9', 'Legendary Artifact — Spacecraft', 'When Deep Space 9 enters and at the beginning of your upkeep, exile the top four cards of your library. Put all permanent cards exiled this way onto the battlefield.').triggers.every(x => x.supported));
  check('"put up to" / other wording stays by hand', !comp('Exile the top four cards of your library. Put all permanent cards exiled this way onto the battlefield tapped.').supported);
}

section('Anowon: the Rogues\' damage adds up; that player mills; a creature milled draws');
{
  const txt = 'That player mills a card for each 1 damage dealt to them. If the player mills at least one creature card this way, you draw a card.';
  const trig = 'Whenever one or more Rogues you control deal combat damage to a player, ' + txt;
  const an = analyze('Anowon, the Ruin Thief', 'Legendary Creature — Vampire Rogue', 'Rogues you get +1/+0\n' + trig, 3);
  check('compiles through the whole card', an.triggers.some(x => x.supported && /Rogues you control/.test(x.text)), JSON.stringify(an.triggers.map(x => x.unsupported)));
  const t = base();
  const A = mk(t, 0, 'battlefield', SC('Anowon, the Ruin Thief', 'Legendary Creature — Vampire Rogue', 'Rogues you get +1/+0\n' + trig, { p: 3, t: 3 }));
  const R2 = mk(t, 0, 'battlefield', SC('Cutpurse', 'Creature — Human Rogue', '', { p: 2, t: 2 }));
  const E = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 2, t: 2 }));
  const ev = (c, amount) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount });
  t.game.pendingTriggers = t.game.pendingTriggers || [];
  queueTriggers(t.game, ev(E, 2));
  check('an Elf hit: no trigger', t.game.pendingTriggers.length === 0, String(t.game.pendingTriggers.length));
  queueTriggers(t.game, ev(A, 4)); queueTriggers(t.game, ev(R2, 2));
  const pend = t.game.pendingTriggers.filter(r => r.sourceId === A.instanceId);
  check('two Rogues hit the same player: ONE trigger with 6 damage', pend.length === 1 && pend[0].event.amount === 6, JSON.stringify(pend.map(p => p.event.amount)));
  const b = triggerBindings(t.game, pend[0]);
  check('amount 6, player = the damaged player', b.eventAmount === 6 && b.eventPlayer === t.P(1).playerId, JSON.stringify([b.eventAmount, b.eventPlayer]));
  const r = comp(txt);
  // no creature among the six: 6 milled, no draw
  putTop(t, 1, ['a', 'b', 'c', 'd', 'e', 'f'].map(n => SC('Spell ' + n, 'Sorcery', '')));
  const l1 = lib(t, 1).length, h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('opponent milled 6, no creature, no draw', l1 - lib(t, 1).length === 6 && t.P(0).deck.hand.length === h0, `${l1 - lib(t, 1).length} ${t.P(0).deck.hand.length - h0}`);
  // a creature among them: draw
  putTop(t, 1, [SC('Spell x', 'Sorcery', ''), SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 2 }), SC('Spell y', 'Sorcery', '')]);
  const b2 = { ...b, eventAmount: 3 }, l2 = lib(t, 1).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, b2);
  check('3 milled with a creature: I draw one; my library is untouched', l2 - lib(t, 1).length === 3 && t.P(0).deck.hand.length === h0 + 1, `${l2 - lib(t, 1).length} ${t.P(0).deck.hand.length - h0}`);
  // a Rogue hitting a different player later in the same step is a separate trigger (two opponents)
  const t3 = newGame(['simic', 'simic', 'simic']); t3.keepAll();
  const A3 = mk(t3, 0, 'battlefield', SC('Anowon, the Ruin Thief', 'Legendary Creature — Vampire Rogue', 'Rogues you get +1/+0\n' + trig, { p: 3, t: 3 }));
  const R3 = mk(t3, 0, 'battlefield', SC('Cutpurse', 'Creature — Human Rogue', '', { p: 2, t: 2 }));
  t3.game.pendingTriggers = [];
  queueTriggers(t3.game, { type: 'combat-damage-player', sourceId: A3.instanceId, definitionId: A3.definitionId, controllerId: t3.P(0).playerId, playerId: t3.P(1).playerId, amount: 3 });
  queueTriggers(t3.game, { type: 'combat-damage-player', sourceId: R3.instanceId, definitionId: R3.definitionId, controllerId: t3.P(0).playerId, playerId: t3.P(2).playerId, amount: 2 });
  const p3 = t3.game.pendingTriggers.filter(r => r.sourceId === A3.instanceId);
  check('different damaged players: two triggers (3 and 2)', p3.length === 2 && p3.map(x => x.event.amount).sort().join() === '2,3', JSON.stringify(p3.map(x => x.event.amount)));
}

section('Nashi / Rampant Frogantua: mill that many, any number of the right kind from among them');
{
  const nashi = 'You mill that many cards. You may put any number of legendary and/or enchantment cards from among them into your hand. If you put no cards into your hand this way, put a +1/+1 counter on this creature.';
  const r = comp(nashi);
  check('Nashi compiles to one dig (any number, hand) + the no-pick rider', r.supported && r.effects[0].kind === 'dig' && r.effects[0].picks[0].max >= 40 && r.effects[0].picks[0].to === 'hand' && r.effects[1].kind === 'b118B-if-no-pick', JSON.stringify(r.effects));
  check('Nashi: the whole trigger is supported', analyze('Nashi, Searcher in the Dark', 'Legendary Creature — Rat Ninja', 'Menace\nWhenever Nashi deals combat damage to a player, ' + nashi.replace('this creature', 'Nashi')).triggers.every(x => x.supported));
  const sc = [SC('Legend', 'Legendary Creature — Elf', '', { p: 1, t: 1 }), SC('Aura', 'Enchantment — Aura', 'Enchant creature'), SC('Plain', 'Creature — Elf', '', { p: 1, t: 1 }), SC('Rock', 'Artifact', ''), SC('Ench', 'Enchantment', '')];
  const run = (picks, amount) => {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Nashi', 'Legendary Creature — Rat Ninja', '', { p: 1, t: 1 }));
    putTop(t, 0, sc); const ids = lib(t, 0).slice(0, amount).map(c => c.instanceId);
    const pick = picks.map(i => ids[i]);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventAmount: amount, dig0: { groups: [pick], rest: ids.filter(x => !pick.includes(x)) } });
    return { t, src, ids };
  };
  { const { t, src, ids } = run([0, 1, 4], 5);
    check('3 picked cards go to hand, the other 2 to the graveyard, no counter', ids.filter(id => t.P(0).deck.hand.some(c => c.instanceId === id)).length === 3 && gy(t, 0).length === 2 && !(src.counters && src.counters['+1/+1']), `${gy(t, 0).length} ${JSON.stringify(src.counters)}`); }
  { const { t, src } = run([], 5);
    check('nothing picked: all 5 milled and Nashi gets a +1/+1 counter', gy(t, 0).length === 5 && src.counters?.['+1/+1'] === 1, `${gy(t, 0).length} ${JSON.stringify(src.counters)}`); }
  { const { t } = run([0], 2);
    check('only 2 milled (damage 2): the other three stay in the library', gy(t, 0).length === 1 && lib(t, 0).length >= 3 && definitionFor(t.game, lib(t, 0)[0]).name === 'Plain', `${gy(t, 0).length}`); }
  // requirement: the pick offers only legendary or enchantment cards
  const rq = r.requirements[0];
  check('the requirement filters legendary-or-enchantment and counts the damage', rq.kind === 'dig' && rq.filter === undefined && rq.picks[0].filter === 'legendary or enchantment' && rq.amountExpr.bind === 'eventAmount');
  check('cardFitsWords: Legend, Aura, Ench fit; Plain and Rock do not', ['Legend', 'Aura', 'Ench'].every(n => cardFitsWords(scryfallToDefinition(sc.find(s => s.name === n)), rq.picks[0].filter)) && ['Plain', 'Rock'].every(n => !cardFitsWords(scryfallToDefinition(sc.find(s => s.name === n)), rq.picks[0].filter)));

  const frog = 'You may mill that many cards. Put any number of land cards from among them onto the battlefield tapped.';
  const f = comp(frog);
  check('Frogantua compiles: a yes/no, then the dig (any number, battlefield, tapped)', f.supported && f.requirements[0].kind === 'yes-no' && f.requirements[1].ifChosen === f.requirements[0].bind && f.effects[1].picks[0].tapped === true && f.effects[1].picks[0].to === 'battlefield', JSON.stringify(f.effects));
  const lands = [SC('F1', 'Basic Land — Forest'), SC('F2', 'Basic Land — Forest'), SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })];
  const go = (yes) => {
    const t = base(); putTop(t, 0, lands); const ids = lib(t, 0).slice(0, 3).map(c => c.instanceId);
    const bf0 = bf(t, 0).length;
    applyEffects(t.game, t.P(0).playerId, f.effects, { sourceId: null, eventAmount: 3, [f.requirements[0].bind]: yes, dig0: { groups: [[ids[0], ids[1]]], rest: [ids[2]] } });
    return { t, ids, bf0 };
  };
  { const { t, ids, bf0 } = go(true);
    check('said yes: two lands enter tapped, the creature is milled', bf(t, 0).length - bf0 === 2 && bf(t, 0).filter(c => ids.includes(c.instanceId)).every(c => c.tapped) && gy(t, 0).length === 1, `${bf(t, 0).length - bf0} ${gy(t, 0).length}`); }
  { const { t, bf0 } = go(false);
    check('said no: nothing is milled and nothing enters', bf(t, 0).length === bf0 && gy(t, 0).length === 0, `${bf(t, 0).length - bf0} ${gy(t, 0).length}`); }
  check('near-misses stay by hand: "put a land card" for Nashi\'s mill-and-hand reading with the wrong optionality', !comp('You may mill that many cards. You may put any number of land cards from among them into your hand.').supported && !comp('Mill that many cards. You may put any number of land cards from among them onto the battlefield tapped.').supported);
}

section('Claim the Kingdom: counter on a target and a plan counter on the enchantment; the fourth plan counter sacrifices it');
{
  const CK = 'Landfall — Whenever a land you control enters, put a +1/+1 counter on target creature you control and a plan counter on this enchantment.\nWhen the fourth plan counter is put on this enchantment, sacrifice it. When you do, put an indestructible counter on target creature you control.';
  const an = analyze('Claim the Kingdom', 'Enchantment', CK);
  check('the whole card is supported', an.triggers.length === 2 && an.triggers.every(x => x.supported), JSON.stringify(an.triggers.map(x => x.unsupported)));
  const t = base();
  const ck = mk(t, 0, 'battlefield', SC('Claim the Kingdom', 'Enchantment', CK));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = compileEffectText('Put a +1/+1 counter on target creature you control and a plan counter on this enchantment.', { sourceName: 'Claim the Kingdom' });
  check('compiles: one target requirement, two counters', r.supported && r.requirements.length === 1 && r.effects.length === 2, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ck.instanceId, target0: bear.instanceId });
  check('the Bear got +1/+1, the enchantment a plan counter (and not the other way round)', bear.counters?.['+1/+1'] === 1 && ck.counters?.plan === 1 && !ck.counters?.['+1/+1'] && !bear.counters?.plan, JSON.stringify([bear.counters, ck.counters]));
  const r2 = compileEffectText('Sacrifice it. When you do, put an indestructible counter on target creature you control.', { sourceName: 'Claim the Kingdom' });
  check('the fourth-counter ability compiles for Claim the Kingdom', r2.supported && r2.effects[0].kind === 'sacrifice' && r2.effects[0].bind === 'sourceId' && r2.effects[1].bind === 'target0', JSON.stringify(r2));
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: ck.instanceId, target0: bear.instanceId });
  check('the enchantment is sacrificed; the Bear (not the enchantment) gets the indestructible counter', !bf(t, 0).some(c => c.instanceId === ck.instanceId) && gy(t, 0).some(c => c.instanceId === ck.instanceId) && bear.counters?.indestructible === 1, JSON.stringify(bear.counters));
  check('any other card with "sacrifice it. When you do" stays by hand', !compileEffectText('Sacrifice it. When you do, put an indestructible counter on target creature you control.', { sourceName: 'Some Other Card' }).supported);
}

done();
