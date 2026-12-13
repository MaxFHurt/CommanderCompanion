// Phase 14 batch 9 (C): Haunt, Cumulative upkeep with "or" costs, Auras with "Threshold — … an additional …".   node tests/node/b130.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b130-def-${++uid}`;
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

const bf = (t, i) => t.P(i).deck.battlefield, gy = (t, i) => t.P(i).deck.graveyard, ex = (t, i) => t.P(i).deck.exile;
const kill = (t, c) => applyEffects(t.game, t.P(0).playerId, comp('Destroy target creature.').effects, { sourceId: null, target0: c.instanceId, onEvent: e => queueTriggers(t.game, e) });
const pend = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };

section('Haunt: dies -> exiled haunting a creature -> its ability again when that creature dies');
{
  const t = base();
  const hunter = mk(t, 0, 'battlefield', SC('Blind Hunter', 'Creature — Bat', 'Flying\nHaunt (When this creature dies, exile it haunting target creature.)\nWhen this creature enters or the creature it haunts dies, target player loses 2 life and you gain 2 life.', { p: 2, t: 2 }));
  const victim = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.pendingTriggers = [];
  kill(t, hunter);
  const rows = pend(t, hunter);
  check('dying Haunt creature queues the haunt trigger with a creature target', rows.length === 1 && rows[0].compiled.requirements[0]?.kind === 'target', JSON.stringify(rows.map(r => r.abilityId)));
  resolveTrigger(t.game, rows[0], { sourceId: hunter.instanceId, hauntTarget: victim.instanceId });
  check('the card is in exile, haunting the Bear, and not in the graveyard', ex(t, 0).some(c => c.instanceId === hunter.instanceId && c.haunting === victim.instanceId) && !gy(t, 0).some(c => c.instanceId === hunter.instanceId));
  t.game.pendingTriggers = [];
  const life = [t.P(0).life, t.P(1).life];
  queueTriggers(t.game, { type: 'dies', sourceId: 'unrelated', controllerId: t.P(1).playerId, typeLine: 'Creature — Elf', definitionId: 'none' });
  check('an unrelated creature dying does nothing', pend(t, hunter).length === 0);
  kill(t, victim);
  const again = pend(t, hunter);
  check('the haunted creature dying brings the ability back (once)', again.length === 1 && again[0].sourceId === hunter.instanceId, JSON.stringify(again.map(r => r.abilityId)));
  check('the exiled card stays in exile', ex(t, 0).some(c => c.instanceId === hunter.instanceId) && !ex(t, 0).find(c => c.instanceId === hunter.instanceId).haunting);
  const e2 = mk(t, 1, 'battlefield', SC('Elk', 'Creature — Elk', '', { p: 1, t: 1 }));
  t.game.pendingTriggers = []; kill(t, e2);
  check('it does not trigger for a second death', pend(t, hunter).length === 0);
}
{ // a token with haunt-like text, a death with no creature to haunt, and a dead target when the trigger resolves
  const t = base();
  const hunter = mk(t, 0, 'battlefield', SC('Belfry Spirit', 'Creature — Spirit', 'Flying\nHaunt (When this creature dies, exile it haunting target creature.)\nWhen this creature enters or the creature it haunts dies, create two 1/1 black Bat creature tokens with flying.', { p: 2, t: 2 }));
  const victim = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.pendingTriggers = []; kill(t, hunter);
  const rows = pend(t, hunter);
  moveCard(t.game, victim.instanceId, 'graveyard', {});
  resolveTrigger(t.game, rows[0], { sourceId: hunter.instanceId, hauntTarget: victim.instanceId });
  check('target gone when it resolves: the card stays in the graveyard', gy(t, 0).some(c => c.instanceId === hunter.instanceId) && !ex(t, 0).some(c => c.instanceId === hunter.instanceId));
}
{ // a creature without Haunt is not haunting anything
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.pendingTriggers = []; kill(t, bear);
  check('no haunt trigger without the keyword', pend(t, bear).length === 0);
}
{ // modal haunt (Orzhov Pontiff) keeps its modes when it comes back
  const t = base();
  const pon = mk(t, 0, 'battlefield', SC('Orzhov Pontiff', 'Creature — Human Cleric', 'Haunt (When this creature dies, exile it haunting target creature.)\nWhen this creature enters or the creature it haunts dies, choose one —\n• Creatures you control get +1/+1 until end of turn.\n• Creatures you don\'t control get -1/-1 until end of turn.', { p: 1, t: 1 }));
  const victim = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.pendingTriggers = []; kill(t, pon);
  const rows = pend(t, pon); resolveTrigger(t.game, rows[0], { sourceId: pon.instanceId, hauntTarget: victim.instanceId });
  t.game.pendingTriggers = []; kill(t, victim);
  const again = pend(t, pon);
  check('Orzhov Pontiff: the modal ability comes back with its two modes', again.length === 1 && (again[0].modal?.modes?.length === 2 || (again[0].modes || []).length === 2), JSON.stringify(again.map(r => Object.keys(r))));
}

section('Cumulative upkeep: "{W} or {U}", discard, and what the dying creature counts');
{
  const t = base();
  const owl = mk(t, 0, 'battlefield', SC('Jötun Owl Keeper', 'Creature — Bird Wizard', 'Cumulative upkeep {W} or {U} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhen this creature dies, create a 1/1 white Bird creature token with flying for each age counter on it.', { p: 2, t: 2 }));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const rows = pend(t, owl);
  const mp = rows[0]?.compiled?.effects?.find(e => e.kind === 'may-pay');
  check('upkeep trigger asks for {W} or {U} once per age counter (1 now)', rows.length === 1 && mp?.cost === '{W}' && JSON.stringify(mp?.costAlts) === '["{U}"]', JSON.stringify(mp));
  owl.counters = { age: 1 };
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const mp2 = pend(t, owl)[0]?.compiled?.effects?.find(e => e.kind === 'may-pay');
  check('second upkeep (the second age counter): {W}{W} or {U}{U}', mp2?.cost === '{W}{W}' && JSON.stringify(mp2?.costAlts) === '["{U}{U}"]', JSON.stringify(mp2));
  owl.counters = { age: 2 }; t.game.pendingTriggers = []; kill(t, owl);
  const dies = pend(t, owl);
  check('dying with two age counters: the Bird trigger counts them (2)', dies.length === 1 && JSON.stringify(dies[0].compiled.effects).includes('age'), JSON.stringify(dies[0]?.compiled?.effects));
  const before = bf(t, 0).filter(c => c.token).length;
  resolveTrigger(t.game, dies[0], { sourceId: owl.instanceId, eventCounters: { age: 2 } });
  check('two 1/1 Birds', bf(t, 0).filter(c => c.token).length - before === 2, `${bf(t, 0).filter(c => c.token).length - before}`);
}
{
  const t = base();
  const sph = mk(t, 0, 'battlefield', SC('Vexing Sphinx', 'Creature — Sphinx', 'Flying\nCumulative upkeep—Discard a card. (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhen this creature dies, draw a card for each age counter on it.', { p: 4, t: 4 }));
  sph.counters = { age: 1 };
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const row = pend(t, sph)[0], mp = row?.compiled?.effects?.find(e => e.kind === 'may-pay');
  check('Vexing Sphinx with two age counters asks to discard two cards', JSON.stringify(mp?.doEffects).includes('"amount":2') && mp?.doReqs?.[0]?.amount === 2, JSON.stringify(mp));
  const h0 = hand(t); t.game.pendingTriggers = []; kill(t, sph);
  const d = pend(t, sph);
  resolveTrigger(t.game, d[0], { sourceId: sph.instanceId, eventCounters: { age: 1 } });
  check('dying with age counters draws that many (1 counter left on it: draws 1)', hand(t) - h0 === 1, `${hand(t) - h0}`);
}

{ // Arctic Nishoba: "you gain 2 life for each age counter on it" when it dies (the counters it had on the battlefield)
  const t = base();
  const nis = mk(t, 0, 'battlefield', SC('Arctic Nishoba', 'Creature — Cat Beast', 'Trample\nCumulative upkeep {G} or {W}\nWhen this creature dies, you gain 2 life for each age counter on it.', { p: 6, t: 7 }));
  nis.counters = { age: 3 }; t.game.pendingTriggers = []; kill(t, nis);
  const dies = pend(t, nis), l0 = t.P(0).life;
  resolveTrigger(t.game, dies[0], { sourceId: nis.instanceId, eventCounters: { age: 3 } });
  check('three age counters: gain 6', t.P(0).life - l0 === 6, `${t.P(0).life - l0}`);
}

section('Earthen Goo: +1/+1 for each age counter');
{
  const t = base();
  const goo = mk(t, 0, 'battlefield', SC('Earthen Goo', 'Creature — Ooze', 'Trample\nCumulative upkeep {R} or {G}\nThis creature gets +1/+1 for each age counter on it.', { p: 3, t: 3 }));
  const def = () => t.game.cardDefinitions[goo.definitionId];
  const a = effectivePower(goo, def(), t.game); goo.counters = { age: 2 };
  check('3/3 with no age counters, 5 power with two', a === 3 && effectivePower(goo, def(), t.game) === 5 && effectiveToughness(goo, def(), t.game) === 5);
}

section('Auras: "Threshold/Delirium/Hellbent — Enchanted creature gets an additional …"');
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Taste for Mayhem', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+0.\nHellbent — Enchanted creature gets an additional +2/+0 as long as you have no cards in hand.'));
  aura.attachedTo = bear.instanceId;
  const def = () => t.game.cardDefinitions[bear.definitionId], pw = () => effectivePower(bear, def(), t.game);
  const spare = mk(t, 0, 'hand', SC('Spare', 'Land'));
  const withCard = pw(); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(spare), 1);
  const empty0 = pw();
  check('Hellbent: +2 more only with no cards in hand', empty0 - withCard === 2, `${empty0} ${withCard}`);
}
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 4, t: 5 }));
  const aura = mk(t, 0, 'battlefield', SC("Patriarch's Desire", 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/-2.\nThreshold — Enchanted creature gets an additional +2/-2 as long as there are seven or more cards in your graveyard.'));
  aura.attachedTo = bear.instanceId;
  const def = () => t.game.cardDefinitions[bear.definitionId];
  for (let i = 0; i < 6; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Land'));
  const a = effectivePower(bear, def(), t.game), at = effectiveToughness(bear, def(), t.game);
  mk(t, 0, 'graveyard', SC('G7', 'Land'));
  const b = effectivePower(bear, def(), t.game), bt = effectiveToughness(bear, def(), t.game);
  check('Threshold: the extra +2/-2 appears at the seventh card in the graveyard (not before)', b - a === 2 && at - bt === 2, `${a}/${at} -> ${b}/${bt}`);
}
{ // Delirium needs four card types in the graveyard of the Aura's controller
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Strange Augmentation', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.\nDelirium — Enchanted creature gets an additional +2/+2 as long as there are four or more card types among cards in your graveyard.'));
  aura.attachedTo = bear.instanceId;
  const def = () => t.game.cardDefinitions[bear.definitionId]; mk(t, 0, 'graveyard', SC('xl', 'Land')); const a = effectivePower(bear, def(), t.game);
  for (const ty of ['Creature — Elf', 'Instant']) mk(t, 0, 'graveyard', SC('x' + ty, ty));
  const three = effectivePower(bear, def(), t.game);
  mk(t, 0, 'graveyard', SC('xa', 'Artifact'));
  check('Delirium: not at three types, +2/+2 at four', three === a && effectivePower(bear, def(), t.game) - a === 2 && effectiveToughness(bear, def(), t.game) >= 2, `${a} ${three} ${effectivePower(bear, def(), t.game)}`);
}
section('Tapping: "Whenever you tap an untapped creature an opponent controls"');
{
  const t = base();
  const sentry = mk(t, 0, 'battlefield', SC('Icewrought Sentry', 'Creature — Giant Wizard', 'Vigilance\nWhenever you tap an untapped creature an opponent controls, this creature gets +2/+1 until end of turn.', { p: 3, t: 4 }));
  const theirs = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mine = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const tap = (who, c) => { t.game.pendingTriggers = []; applyEffects(t.game, t.P(who).playerId, comp('Tap target creature.').effects, { sourceId: null, target0: c.instanceId, onEvent: e => queueTriggers(t.game, e) }); return pend(t, sentry).length; };
  check('I tap an untapped opposing creature: triggers', tap(0, theirs) === 1);
  check('it was already tapped: no trigger', tap(0, theirs) === 0);
  theirs.tapped = false;
  check('I tap my own creature: no trigger', tap(0, mine) === 0);
  check('the opponent taps their own creature: no trigger', tap(1, theirs) === 0);
  theirs.tapped = false;
  const bearDef = t.game.cardDefinitions[theirs.definitionId]; bearDef.typeLine = 'Artifact';
  check('an untapped artifact (not a creature): no trigger', tap(0, theirs) === 0);
  const sharae = mk(t, 0, 'battlefield', SC('Sharae', 'Creature — Merfolk', 'Whenever you tap one or more untapped creatures your opponents control, draw a card. This ability triggers only once each turn.', { p: 2, t: 2 }));
  bearDef.typeLine = 'Creature — Bear'; theirs.tapped = false;
  t.game.pendingTriggers = []; applyEffects(t.game, t.P(0).playerId, comp('Tap target creature.').effects, { sourceId: null, target0: theirs.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('Sharae also triggers', pend(t, sharae).length === 1);
}
section('Sagas: the final chapter ability triggers / resolves');
{
  const t = base();
  const saga = mk(t, 0, 'battlefield', SC('Test Saga', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.\nIII — You gain 3 life.'));
  const boon = mk(t, 0, 'battlefield', SC("Historian's Boon", 'Enchantment', 'Whenever the final chapter ability of a Saga you control triggers, create a 4/4 white Angel creature token with flying and vigilance.'));
  const narci = mk(t, 0, 'battlefield', SC('Narci', 'Legendary Creature — Human', 'Whenever the final chapter ability of a Saga you control resolves, each opponent loses 2 life and you gain 2 life.', { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Saga', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.\nIII — You gain 3 life.'));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'lore-counter', sourceId: saga.instanceId, definitionId: saga.definitionId, controllerId: t.P(0).playerId, from: 1, to: 2 });
  check('chapter II is not the final chapter: neither triggers', pend(t, boon).length === 0 && pend(t, narci).length === 0);
  const rows0 = pend(t, saga);
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'lore-counter', sourceId: saga.instanceId, definitionId: saga.definitionId, controllerId: t.P(0).playerId, from: 2, to: 3 });
  const all = t.game.pendingTriggers.slice(); t.game.pendingTriggers = [];
  const ch = all.filter(r => r.sourceId === saga.instanceId), bo = all.filter(r => r.sourceId === boon.instanceId);
  check('final chapter: the chapter ability and Historian\'s Boon trigger', ch.length === 1 && bo.length === 1, all.map(r => r.abilityId).join(','));
  check('Narci does not trigger yet (only when it resolves)', !all.some(r => r.sourceId === narci.instanceId));
  const life = t.P(0).life;
  queueTriggers(t.game, { type: 'lore-counter', sourceId: foe.instanceId, definitionId: foe.definitionId, controllerId: t.P(1).playerId, from: 2, to: 3 });
  check("the opponent's Saga does not count for me", !t.game.pendingTriggers.some(r => r.sourceId === boon.instanceId || r.sourceId === narci.instanceId));
  t.game.pendingTriggers = [];
  // resolve the chapter: events are queued as it resolves
  resolveTrigger(t.game, ch[0], { sourceId: saga.instanceId });
  const nar = pend(t, narci);
  check('resolving the final chapter triggers Narci; the life gain happened', nar.length === 1 && t.P(0).life === life + 3, `${nar.length} ${t.P(0).life - life}`);
}
done();
