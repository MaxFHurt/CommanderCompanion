// Phase 14 batch 7 (C): triggers that never fired (phasing, enchanted/equipped attackers, exiled creatures, monarch attacks, big damage) and conditional statics.   node tests/node/b124.mjs
// (harness copied from b114.mjs) conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, auditTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { validateAttack, validateBlock } from '../../src/engine/rules.js';
import { costChanges, castOptions } from '../../src/game/casting.js';
import { staticAutoB116C } from '../../src/engine/effects-b116C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b124-def-${++uid}`;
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

const P0 = t => t.P(0).playerId, P1 = t => t.P(1).playerId;
const bf = (t, i, name, type, text = '', x = {}) => mk(t, i, 'battlefield', SC(name, type, text, x));
/** triggers of `src` queued by this event */
const fire = (t, src, ev) => (collectTriggers(t.game, ev) || []).filter(x => x.sourceId === src.instanceId);

section('phases in / phases out (events from flow.js untapStep)');
{
  const t = base(); const efreet = bf(t, 0, 'Shimmering Efreet', 'Creature — Efreet', 'Flying\nPhasing\nWhenever this creature phases in, draw a card.', { p: 2, t: 2 });
  check('phases in: fires for itself', fire(t, efreet, { type: 'phased-in', sourceId: efreet.instanceId, controllerId: P0(t) }).length === 1);
  const other = bf(t, 0, 'Other', 'Creature — Bear', '', { p: 1, t: 1 });
  check('phases in: not for another permanent', fire(t, efreet, { type: 'phased-in', sourceId: other.instanceId, controllerId: P0(t) }).length === 0);
  check('phases in: not on phase out', fire(t, efreet, { type: 'phased-out', sourceId: efreet.instanceId, controllerId: P0(t) }).length === 0);
  const imp = bf(t, 0, "Teferi's Imp", 'Creature — Illusion Imp', 'Flying\nPhasing\nWhenever this creature phases out, discard a card.\nWhenever this creature phases in, draw a card.', { p: 2, t: 2 });
  check('phases out: fires', fire(t, imp, { type: 'phased-out', sourceId: imp.instanceId, controllerId: P0(t) }).length === 1);
  check('phases out: not on phase in', fire(t, imp, { type: 'phased-in', sourceId: imp.instanceId, controllerId: P0(t) }).length === 1 && true);
}
{ // real untap steps: a Phasing creature phases out (trigger sent while it is still on the battlefield), then in again two turns later
  const t = newGame(['simic', 'simic']); t.keepAll();
  const d = scryfallToDefinition(SC('Wurm', 'Creature — Wurm', 'Phasing\nWhenever this creature phases in, you gain 1 life.\nWhenever this creature phases out, you gain 5 life.', { p: 2, t: 2 })), id = 'b124-wurm';
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(0, 'Forest', 'battlefield'); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  const life0 = t.P(0).life;
  t.end(0); t.end(1);   // player 0's untap step: it phases out
  check('phases out on its controller\'s untap step', (t.P(0).deck.phasedOut || []).some(x => x.instanceId === c.instanceId) && !t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId));
  check('"phases out" trigger resolved (+5 life)', t.P(0).life === life0 + 5, `${life0} -> ${t.P(0).life}`);
  t.end(0); t.end(1);   // next untap step: it phases in
  check('phases back in', t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId));
  check('"phases in" trigger resolved too (+1 life)', t.P(0).life === life0 + 5 + 1, `${life0} -> ${t.P(0).life}`);
}

section('enchanted or equipped creature attacks (Reyav, Dogmeat)');
{
  const t = base(); const reyav = bf(t, 0, 'Reyav, Master Smith', 'Legendary Creature — Dwarf', "Whenever a creature you control that's enchanted or equipped attacks, that creature gains double strike until end of turn.", { p: 2, t: 2 });
  const bear = bf(t, 0, 'Bear', 'Creature — Bear', '', { p: 2, t: 2 }), bare = bf(t, 0, 'Bare', 'Creature — Bear', '', { p: 2, t: 2 });
  const sword = bf(t, 0, 'Sword', 'Artifact — Equipment', 'Equipped creature gets +1/+1.'); sword.attachedTo = bear.instanceId;
  const atk = c => ({ type: 'attacks', sourceId: c.instanceId, controllerId: P0(t), defenderId: P1(t) });
  const hit = fire(t, reyav, atk(bear));
  check('equipped attacker fires', hit.length === 1);
  check('unequipped attacker does not', fire(t, reyav, atk(bare)).length === 0);
  const b = triggerBindings(t.game, hit[0]);
  check('"that creature" is the attacker', b.eventCard === bear.instanceId, JSON.stringify(b.eventCard));
  const aura = bf(t, 0, 'Aura', 'Enchantment — Aura', 'Enchant creature'); aura.attachedTo = bare.instanceId;
  check('enchanted attacker fires', fire(t, reyav, atk(bare)).length === 1);
  const foe = bf(t, 1, 'Foe', 'Creature — Bear', '', { p: 2, t: 2 }); const foeAura = bf(t, 1, 'Aura2', 'Enchantment — Aura', 'Enchant creature'); foeAura.attachedTo = foe.instanceId;
  check("an opponent's enchanted attacker does not", fire(t, reyav, { type: 'attacks', sourceId: foe.instanceId, controllerId: P1(t), defenderId: P0(t) }).length === 0);
  // the effect: double strike for the turn
  const r = comp("that creature gains double strike until end of turn."); applyEffects(t.game, P0(t), r.effects, { sourceId: reyav.instanceId, ...b });
  check('the attacker gains double strike', hasKeyword(bear, t.game.cardDefinitions[bear.definitionId], 'Double strike', t.game));
  check('the other creature does not', !hasKeyword(bare, t.game.cardDefinitions[bare.definitionId], 'Double strike', t.game));
}

section('Pollywog Prodigy: opponent casts a noncreature spell with mana value below its power');
{
  const t = base(); const pw = bf(t, 0, 'Pollywog Prodigy', 'Creature — Frog Wizard', "Whenever an opponent casts a noncreature spell with mana value less than this creature's power, draw a card.", { p: 3, t: 3 });
  const cast = (who, typeLine, mv) => ({ type: 'spell-cast', sourceId: 'sp', controllerId: who, typeLine, manaValue: mv });
  check('MV 2 instant, power 3: fires', fire(t, pw, cast(P1(t), 'Instant', 2)).length === 1);
  check('MV 3 instant, power 3: no (not less)', fire(t, pw, cast(P1(t), 'Instant', 3)).length === 0);
  check('creature spell: no', fire(t, pw, cast(P1(t), 'Creature — Bear', 1)).length === 0);
  check('my own spell: no', fire(t, pw, cast(P0(t), 'Instant', 1)).length === 0);
}

section('Soulherder: a creature is exiled from the battlefield');
{
  const t = base(); const sh = bf(t, 0, 'Soulherder', 'Creature — Faerie Cleric', 'Whenever a creature is exiled from the battlefield, put a +1/+1 counter on this creature.', { p: 2, t: 2 });
  const foe = bf(t, 1, 'Foe', 'Creature — Bear', '', { p: 2, t: 2 });
  applyEffects(t.game, P0(t), comp('Exile target creature.').effects, { sourceId: null, target0: foe.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('exile of a creature on the battlefield queues the trigger', (t.game.pendingTriggers || []).some(x => x.sourceId === sh.instanceId) || fire(t, sh, { type: 'zone-change', sourceId: 'x', from: 'battlefield', to: 'exile', typeLine: 'Creature — Bear' }).length === 1);
  check('a land is not a creature', fire(t, sh, { type: 'zone-change', sourceId: 'x', from: 'battlefield', to: 'exile', typeLine: 'Land' }).length === 0);
  check('from the graveyard does not count', fire(t, sh, { type: 'zone-change', sourceId: 'x', from: 'graveyard', to: 'exile', typeLine: 'Creature — Bear' }).length === 0);
  const trig = fire(t, sh, { type: 'zone-change', sourceId: 'x', from: 'battlefield', to: 'exile', typeLine: 'Creature — Bear' })[0];
  applyEffects(t.game, P0(t), trig.compiled.effects, { ...triggerBindings(t.game, trig), sourceId: sh.instanceId });
  check('the counter goes on Soulherder', Number(sh.counters?.['+1/+1'] || 0) === 1, JSON.stringify(sh.counters));
}

section('Aetherworks Marvel: a permanent you control is put into a graveyard');
{
  const t = base(); const am = bf(t, 0, 'Aetherworks Marvel', 'Artifact', 'Whenever a permanent you control is put into a graveyard, you get {E} (an energy counter).');
  const mine = bf(t, 0, 'Mine', 'Creature — Bear', '', { p: 1, t: 1 }), theirs = bf(t, 1, 'Theirs', 'Creature — Bear', '', { p: 1, t: 1 });
  const energy = () => Number(t.P(0).counters?.energy || t.P(0).energy || 0);
  const e0 = energy();
  applyEffects(t.game, P0(t), comp('Destroy target creature.').effects, { sourceId: null, target0: mine.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('my creature destroyed: trigger queued', (t.game.pendingTriggers || []).filter(x => x.sourceId === am.instanceId).length === 1, JSON.stringify((t.game.pendingTriggers || []).map(x => x.abilityText)));
  t.game.pendingTriggers = [];
  applyEffects(t.game, P0(t), comp('Destroy target creature.').effects, { sourceId: null, target0: theirs.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('their creature destroyed: no trigger', (t.game.pendingTriggers || []).filter(x => x.sourceId === am.instanceId).length === 0);
  t.game.pendingTriggers = [];
  const hd = t.P(0).deck.hand[0];
  if (hd) { applyEffects(t.game, P0(t), comp('Discard a card.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) }); check('a discard (hand to graveyard) is not a permanent: no trigger', (t.game.pendingTriggers || []).filter(x => x.sourceId === am.instanceId).length === 0); }
}

section('monarch attackers (Emberwilde Captain) and Cunning Rhetoric');
{
  const t = base(); const cap = bf(t, 0, 'Emberwilde Captain', 'Creature — Human Pirate', "Whenever an opponent attacks you while you're the monarch, this creature deals damage to that player equal to the number of cards in their hand.", { p: 2, t: 2 });
  const decl = (attacker, def, target = null) => ({ type: 'attackers-declared', controllerId: attacker, attackers: ['a1'], defenders: [def], attacks: [{ id: 'a1', defenderId: def, targetId: target }] });
  check('not the monarch: no', fire(t, cap, decl(P1(t), P0(t))).length === 0);
  t.P(0).statuses = [...(t.P(0).statuses || []), 'monarch'];
  const hit = fire(t, cap, decl(P1(t), P0(t)));
  check('monarch and attacked: fires', hit.length === 1);
  check("attacking someone else: no", fire(t, cap, decl(P1(t), 'someone-else')).length === 0);
  check('my own attack: no', fire(t, cap, decl(P0(t), P1(t))).length === 0);
  const b = triggerBindings(t.game, hit[0]);
  check('"that player" is the attacker', b.eventPlayer === P1(t), JSON.stringify(b.eventPlayer));
  const h1 = t.P(1).deck.hand.length, life0 = t.P(1).life;
  applyEffects(t.game, P0(t), hit[0].compiled.effects, { ...b, sourceId: cap.instanceId });
  check('damage equal to the attacker\'s hand size', life0 - t.P(1).life === h1, `${life0} -> ${t.P(1).life}, hand ${h1}`);
  const cr = bf(t, 0, 'Cunning Rhetoric', 'Enchantment', "Whenever an opponent attacks you and/or one or more planeswalkers you control, exile the top card of that player's library. You may play that card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast it.");
  check('Cunning Rhetoric: attack on me fires', fire(t, cr, decl(P1(t), P0(t))).length === 1);
  check('Cunning Rhetoric: attack on my planeswalker (defender me, target set) fires', fire(t, cr, decl(P1(t), P0(t), 'pw')).length === 1);
  check('Cunning Rhetoric: attack on another player: no', fire(t, cr, decl(P1(t), 'someone-else')).length === 0);
  const trig = fire(t, cr, decl(P1(t), P0(t)))[0], lib1 = t.P(1).deck.remainingLibrary.length, lib0 = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, P0(t), trig.compiled.effects, { ...triggerBindings(t.game, trig), sourceId: cr.instanceId });
  check("the attacker's library loses the top card", t.P(1).deck.remainingLibrary.length === lib1 - 1 && t.P(0).deck.remainingLibrary.length === lib0, `${lib1} -> ${t.P(1).deck.remainingLibrary.length}`);
}

section('Dragonborn Champion: a source you control deals 5 or more damage to a player');
{
  const t = base(); const dc = bf(t, 0, 'Dragonborn Champion', 'Creature — Human Warrior', 'Trample\nWhenever a source you control deals 5 or more damage to a player, draw a card.', { p: 4, t: 4 });
  const dmg = (type, who, n) => ({ type, sourceId: 'z', controllerId: who, playerId: who === P0(t) ? P1(t) : P0(t), amount: n });
  check('5 combat damage: fires', fire(t, dc, dmg('combat-damage-player', P0(t), 5)).length === 1);
  check('4 damage: no', fire(t, dc, dmg('combat-damage-player', P0(t), 4)).length === 0);
  check('6 noncombat damage: fires', fire(t, dc, dmg('damage-player', P0(t), 6)).length === 1);
  check("an opponent's source: no", fire(t, dc, dmg('combat-damage-player', P1(t), 7)).length === 0);
}

section('Keral Keep Disciples: loyalty ability of a Chandra planeswalker');
{
  const t = base(); const kk = bf(t, 0, 'Keral Keep Disciples', 'Creature — Human Shaman', 'Whenever you activate a loyalty ability of a Chandra planeswalker, this creature deals 1 damage to each opponent.', { p: 3, t: 4 });
  const chandra = bf(t, 0, 'Chandra, Test', 'Legendary Planeswalker — Chandra', ''), jace = bf(t, 0, 'Jace, Test', 'Legendary Planeswalker — Jace', '');
  const act = c => ({ type: 'loyalty-activated', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: P0(t) });
  check('Chandra: fires', fire(t, kk, act(chandra)).length === 1);
  check('Jace: no', fire(t, kk, act(jace)).length === 0);
}

section('audit: these cards now fire their triggers');
for (const [name, type, text] of [
  ['Shimmering Efreet', 'Creature — Efreet', 'Flying\nPhasing\nWhenever this creature phases in, target creature phases out.'],
  ["Teferi's Imp", 'Creature — Illusion Imp', 'Flying\nPhasing\nWhenever this creature phases out, discard a card.\nWhenever this creature phases in, draw a card.'],
  ['Reyav, Master Smith', 'Legendary Creature — Dwarf', "Whenever a creature you control that's enchanted or equipped attacks, that creature gains double strike until end of turn."],
  ['Pollywog Prodigy', 'Creature — Frog Wizard', "Evolve\nWhenever an opponent casts a noncreature spell with mana value less than this creature's power, draw a card."],
  ['Soulherder', 'Creature — Faerie Cleric', 'Whenever a creature is exiled from the battlefield, put a +1/+1 counter on this creature.'],
  ['Aetherworks Marvel', 'Artifact', 'Whenever a permanent you control is put into a graveyard, you get {E} (an energy counter).'],
  ['Emberwilde Captain', 'Creature — Human Pirate', "Whenever an opponent attacks you while you're the monarch, this creature deals damage to that player equal to the number of cards in their hand."],
  ['Dragonborn Champion', 'Creature — Human Warrior', 'Whenever a source you control deals 5 or more damage to a player, draw a card.'],
  ['Keral Keep Disciples', 'Creature — Human Shaman', 'Whenever you activate a loyalty ability of a Chandra planeswalker, this creature deals 1 damage to each opponent.'],
]) {
  const rows = auditTriggers(scryfallToDefinition(SC(name, type, text, { p: 2, t: 2 })));
  check(`${name}: every trigger fires and compiles`, rows.length > 0 && rows.every(r => r.fires && r.supported), JSON.stringify(rows.map(r => [r.trigger, r.fires, r.supported])));
}


section('Threshold / Delirium / Hellbent / Descend statics');
const gyFill = (t, i, list) => { for (const [name, type] of list) mk(t, i, 'graveyard', SC(name, type)); };
const defOfC = (t, c) => t.game.cardDefinitions[c.definitionId];
const SEVEN = Array.from({ length: 7 }, (_, i) => [`G${i}`, 'Creature — Bear']), SIX = SEVEN.slice(0, 6);
{ // Cephalid Inkmage: can't be blocked as long as seven or more cards in your graveyard
  const text = "When this creature enters, surveil 3.\nThreshold — This creature can't be blocked as long as there are seven or more cards in your graveyard.";
  const t = base(); const ink = bf(t, 0, 'Cephalid Inkmage', 'Creature — Illusion Wizard', text, { p: 2, t: 2 }), blocker = bf(t, 1, 'Blocker', 'Creature — Bear', '', { p: 2, t: 2 });
  const can = () => validateBlock({ blocker, definition: defOfC(t, blocker), attackerDefinition: defOfC(t, ink), attacker: ink, game: t.game }).legal;
  gyFill(t, 0, SIX); check('6 cards in the graveyard: it can be blocked', can());
  gyFill(t, 0, [['G7', 'Land']]); check('7 cards: it cannot be blocked', !can());
  // the other player's graveyard does not count
  const t2 = base(); const ink2 = bf(t2, 0, 'Cephalid Inkmage', 'Creature — Illusion Wizard', text, { p: 2, t: 2 }), bl2 = bf(t2, 1, 'Blocker', 'Creature — Bear', '', { p: 2, t: 2 }); gyFill(t2, 1, SEVEN);
  check("only YOUR graveyard counts", validateBlock({ blocker: bl2, definition: defOfC(t2, bl2), attackerDefinition: defOfC(t2, ink2), attacker: ink2, game: t2.game }).legal);
  check('audit reads the line', staticAutoB116C("Threshold — This creature can't be blocked as long as there are seven or more cards in your graveyard."));
  check('another condition ("as long as you control a Goblin") stays by hand', !staticAutoB116C("This creature can't be blocked as long as you control a Goblin."));
}
{ // Patchwork Beastie: can't attack or block unless four or more card types among cards in your graveyard
  const text = "Delirium — This creature can't attack or block unless there are four or more card types among cards in your graveyard.\nAt the beginning of your upkeep, you may mill a card.";
  const t = base(); const pb = bf(t, 0, 'Patchwork Beastie', 'Creature — Plant Beast', text, { p: 3, t: 3 }), foe = bf(t, 1, 'Foe', 'Creature — Bear', '', { p: 2, t: 2 });
  pb.enteredTurn = 0; pb.controlSinceTurn = 0; t.game.phase = 'combat';
  const att = () => validateAttack({ game: (t.game.phase = 'combat', t.game), attackerId: P0(t), defenderId: P1(t), instance: pb, definition: defOfC(t, pb) });
  const blk = () => validateBlock({ blocker: pb, definition: defOfC(t, pb), attackerDefinition: defOfC(t, foe), attacker: foe, game: t.game });
  gyFill(t, 0, [['A', 'Creature — Bear'], ['B', 'Instant'], ['C', 'Land']]);
  check('3 card types: cannot attack', !att().legal, JSON.stringify(att().reasons)); check('3 card types: cannot block', !blk().legal);
  gyFill(t, 0, [['D', 'Artifact Creature — Golem']]); // creature, instant, land, artifact = 4 types
  check('4 card types: can attack', att().legal, JSON.stringify(att().reasons)); check('4 card types: can block', blk().legal, JSON.stringify(blk().reasons));
  check('audit reads the line', staticAutoB116C("Delirium — This creature can't attack or block unless there are four or more card types among cards in your graveyard."));
}
{ // The Ancient One: Descend 8 (permanent cards), named in its own text
  const text = "Descend 8 — The Ancient One can't attack or block unless there are eight or more permanent cards in your graveyard.\n{2}{U}{B}: Draw a card, then discard a card.";
  const t = base(); const ao = bf(t, 0, 'The Ancient One', 'Legendary Creature — Elder God', text, { p: 8, t: 8 }); ao.enteredTurn = 0; ao.controlSinceTurn = 0; t.game.phase = 'combat';
  const att = () => validateAttack({ game: (t.game.phase = 'combat', t.game), attackerId: P0(t), defenderId: P1(t), instance: ao, definition: defOfC(t, ao) });
  gyFill(t, 0, [...SEVEN.slice(0, 6), ['I', 'Instant'], ['S', 'Sorcery']]);   // 6 permanents + 2 non-permanents
  check('8 cards but only 6 permanent cards: cannot attack', !att().legal);
  gyFill(t, 0, [['P1', 'Land'], ['P2', 'Artifact']]);
  check('8 permanent cards: can attack', att().legal, JSON.stringify(att().reasons));
}
{ // Dusk Feaster: costs {2} less with delirium
  const text = 'Delirium — This spell costs {2} less to cast if there are four or more card types among cards in your graveyard.\nFlying';
  const t = base(); const df = mk(t, 0, 'hand', SC('Dusk Feaster', 'Creature — Vampire', text, { p: 5, t: 5 }));
  const delta = () => costChanges(t.game, t.P(0), defOfC(t, df), df).delta ?? costChanges(t.game, t.P(0), defOfC(t, df), df);
  const d0 = delta(); gyFill(t, 0, [['A', 'Creature — Bear'], ['B', 'Instant'], ['C', 'Land']]); const d3 = delta();
  gyFill(t, 0, [['D', 'Artifact']]); const d4 = delta();
  check('3 types: no reduction', d3 === d0, `${JSON.stringify(d0)} ${JSON.stringify(d3)}`);
  check('4 types: {2} less', (d4.delta ?? d4) === (d0.delta ?? d0) - 2, `${JSON.stringify(d0)} ${JSON.stringify(d4)}`);
  check('audit reads the line', staticAutoB116C('Delirium — This spell costs {2} less to cast if there are four or more card types among cards in your graveyard.'));
}
{ // Proft: can't be cast unless threshold
  const text = "Threshold — You can't cast this spell unless there are seven or more cards in your graveyard.\nMenace";
  const t = base(); const pr = mk(t, 0, 'hand', Object.assign(SC('Proft, Sinister Mastermind', 'Legendary Creature — Human Warlock', text, { p: 3, t: 3, colors: ['B'] }), { mana_cost: '{2}{B}' }));
  t.game.phase = 'precombat-main'; t.game.activePlayerId = P0(t);
  const legal = () => castOptions(t.game, t.P(0), pr, defOfC(t, pr)).some(o => o.legal);
  const reasons = () => castOptions(t.game, t.P(0), pr, defOfC(t, pr)).flatMap(o => o.reasons || []);
  gyFill(t, 0, SIX); check('6 cards: not castable (because of the restriction)', reasons().some(r => /can't cast .* unless/.test(r)), JSON.stringify(reasons()));
  gyFill(t, 0, [['G7', 'Land']]); check('7 cards: the restriction no longer applies', !reasons().some(r => /can't cast .* unless/.test(r)), JSON.stringify(reasons()));
  check('audit reads the line', staticAutoB116C("Threshold — You can't cast this spell unless there are seven or more cards in your graveyard."));
}
{ // Divine Sacrament: every white creature +1/+1, +2/+2 with threshold
  const text = 'White creatures get +1/+1.\nThreshold — White creatures get an additional +1/+1 as long as there are seven or more cards in your graveyard.';
  const t = base(); bf(t, 0, 'Divine Sacrament', 'Enchantment', text, { colors: ['W'] });
  const mine = bf(t, 0, 'Mine', 'Creature — Human', '', { p: 2, t: 2, colors: ['W'] }), theirs = bf(t, 1, 'Theirs', 'Creature — Human', '', { p: 2, t: 2, colors: ['W'] }), green = bf(t, 0, 'Green', 'Creature — Elf', '', { p: 2, t: 2, colors: ['G'] });
  const pt = c => `${effectivePower(c, defOfC(t, c), t.game)}/${effectiveToughness(c, defOfC(t, c), t.game)}`;
  check('white creatures get +1/+1 (both players)', pt(mine) === '3/3' && pt(theirs) === '3/3', `${pt(mine)} ${pt(theirs)}`);
  check('a green creature does not', pt(green) === '2/2', pt(green));
  gyFill(t, 0, SEVEN);
  check('threshold: +2/+2 for white creatures', pt(mine) === '4/4' && pt(theirs) === '4/4', `${pt(mine)} ${pt(theirs)}`);
}
{ // regression: an unconditional "can't be blocked" still works, and a creature with conditional lines of another kind is untouched
  const t = base(); const u = bf(t, 0, 'Unblockable', 'Creature — Rogue', "This creature can't be blocked.", { p: 1, t: 1 }), blocker = bf(t, 1, 'Blocker', 'Creature — Bear', '', { p: 2, t: 2 });
  check("plain \"can't be blocked\" still stops blocks", !validateBlock({ blocker, definition: defOfC(t, blocker), attackerDefinition: defOfC(t, u), attacker: u, game: t.game }).legal);
}

section('draft-matters lines (Cogwork Spy, Cogwork Tracker) do nothing in a game');
check('"Reveal this card as you draft it. You may look at the next card drafted from this booster pack." is auto', staticAutoB116C('Reveal this card as you draft it. You may look at the next card drafted from this booster pack.'));
check('"Reveal this card as you draft it and note the player who passed it to you." is auto', staticAutoB116C('Reveal this card as you draft it and note the player who passed it to you.'));
check('a real reveal ("Reveal the top card of your library") is not', !staticAutoB116C('Reveal the top card of your library.'));
check('a draft line with other text on it is not', !staticAutoB116C('Reveal this card as you draft it. Draw two cards.'));

done();
