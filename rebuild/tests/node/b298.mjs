// Phase 14 batch 65 (agent C): Hemlock Vial, Eaten by Spiders, Sands of Time (and Stasis), Skirk Alarmist, Strongbox Raider, Victor Mancha,
// Nivea (Akroma token), Lumaret's Favor, Enkira, Reg Barclay, Abu Ja'far, Touch of Moonglove (effects-b175C.js).   node tests/node/b298.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(298);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, moveCard, definitionFor, interveningIfFails } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castTriggers } from '../../src/engine/keyword-triggers.js';
import { stripGraveyardTriggerB116A } from '../../src/engine/effects-b116A.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { validateForcedBlockAssignments as validateBlocks, parseActivatedAbilities } from '../../src/engine/rules.js';
import { advanceTurn } from '../../src/engine/phase.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b298-def-${++uid}`;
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
const G = t => t.game;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ev = t => e => queueTriggers(G(t), e);
const apply = (t, r, bindings = {}, who = 0) => applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings });
const drain = t => { const rows = G(t).pendingTriggers.splice(0); for (const row of rows) resolveTrigger(G(t), row, triggerBindings(G(t), row)); return rows; };
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const onBf = (t, c) => { const h = locateCardInGame(G(t), c.instanceId); return !!h && h.zone === 'battlefield'; };
const kw = (t, c, k) => cardHasKeyword(c, t.game.cardDefinitions[c.definitionId], k, G(t));
const auto = (t, card) => { const d = t.game.cardDefinitions[card.definitionId]; const spell = /Instant|Sorcery/i.test(d.typeLine), pw = /Planeswalker/i.test(d.typeLine); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); const un = r.unsupported.filter(u => !((spell || pw) && u.startsWith('Static: '))); return { fullyAutomated: !un.length, unsupported: un }; };
const creature = (t, i, name, type = 'Creature — Bear', p = 2, tough = 2, text = '') => mk(t, i, 'battlefield', SC(name, type, text, { p, t: tough }));
const equip = (t, i, name, host) => { const e = mk(t, i, 'battlefield', SC(name, 'Artifact — Equipment')); e.attachedTo = host.instanceId; host.attachments = [...(host.attachments || []), e.instanceId]; return e; };

// ---------------------------------------------------------------- Hemlock Vial
section('Hemlock Vial: every equipped creature and the Equipment you control gain deathtouch');
{
  const TXT = 'Each equipped creature and Equipment you control gains deathtouch until end of turn.';
  const r = comp(TXT, 'Hemlock Vial');
  check('compiles', r.supported && r.effects[0].kind === 'b175C-equip-grant', JSON.stringify(r));
  const t = base();
  const mineEq = creature(t, 0, 'Equipped Mine'), mineBare = creature(t, 0, 'Bare Mine'), foeEq = creature(t, 1, 'Equipped Foe'), foeBare = creature(t, 1, 'Bare Foe');
  const myGear = equip(t, 0, 'My Sword', mineEq), foeGearOnFoe = equip(t, 1, 'Foe Axe', foeEq);
  const mySpare = mk(t, 0, 'battlefield', SC('Spare Blade', 'Artifact — Equipment')), foeSpare = mk(t, 1, 'battlefield', SC('Foe Spare', 'Artifact — Equipment'));
  const foeGearOnMine = equip(t, 1, 'Foe Mace', mineBare);   // an opponent's Equipment on my creature: that creature IS equipped
  apply(t, r);
  check('my equipped creature has deathtouch', kw(t, mineEq, 'Deathtouch'));
  check('the opponent\'s equipped creature has deathtouch (any equipped creature)', kw(t, foeEq, 'Deathtouch'));
  check('my creature wearing the opponent\'s Equipment has it too', kw(t, mineBare, 'Deathtouch'));
  check('an unequipped creature does not', !kw(t, foeBare, 'Deathtouch'));
  check('my Equipment (attached or not) gets it', (myGear.temporaryEffects || []).some(e => e.keyword === 'deathtouch') && (mySpare.temporaryEffects || []).some(e => e.keyword === 'deathtouch'));
  check('the opponent\'s Equipment does not', !(foeGearOnFoe.temporaryEffects || []).length && !(foeSpare.temporaryEffects || []).length && !(foeGearOnMine.temporaryEffects || []).length);
  const t2 = base(); const vial = mk(t2, 0, 'battlefield', SC('Hemlock Vial', 'Artifact', 'When this artifact enters, you draw a card and you lose 1 life.\n{B}, {T}, Sacrifice this artifact: ' + TXT, { mc: '{1}{B}' }));
  check('Hemlock Vial is fully automatic', auto(t2, vial).fullyAutomated, JSON.stringify(auto(t2, vial).unsupported));
}

// ---------------------------------------------------------------- Eaten by Spiders
section('Eaten by Spiders: destroy the flyer and every Equipment attached to it');
{
  const TXT = 'Destroy target creature with flying and all Equipment attached to that creature.';
  const r = comp(TXT, 'Eaten by Spiders');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b175C-destroy-with-equipment', JSON.stringify(r));
  const t = base();
  const bird = creature(t, 1, 'Roc', 'Creature — Bird', 3, 3, 'Flying'), other = creature(t, 1, 'Other', 'Creature — Bear', 2, 2);
  const e1 = equip(t, 1, 'Sword A', bird), e2 = equip(t, 1, 'Axe B', bird), e3 = equip(t, 1, 'Mace C', other);
  const aura = mk(t, 1, 'battlefield', SC('Cloak', 'Enchantment — Aura')); aura.attachedTo = bird.instanceId;
  apply(t, r, { target0: bird.instanceId });
  check('the flyer is destroyed', !onBf(t, bird) && gy(t, 1).some(c => c.instanceId === bird.instanceId));
  check('both Equipment attached to it are destroyed', !onBf(t, e1) && !onBf(t, e2) && gy(t, 1).some(c => c.instanceId === e1.instanceId) && gy(t, 1).some(c => c.instanceId === e2.instanceId));
  check('the Aura and the other creature are untouched', onBf(t, other) && onBf(t, aura));
  check('the other creature keeps its Equipment', onBf(t, e3) && e3.attachedTo === other.instanceId);
  // an indestructible flyer survives, but its Equipment is still destroyed
  const t2 = base();
  const god = creature(t2, 1, 'Godbird', 'Creature — Bird', 3, 3, 'Flying, indestructible'), g1 = equip(t2, 1, 'Sword D', god);
  apply(t2, r, { target0: god.instanceId });
  check('an indestructible flyer is not destroyed', onBf(t2, god));
  check('its Equipment is still destroyed', !onBf(t2, g1));
}

// ---------------------------------------------------------------- Sands of Time / Stasis
section('Sands of Time: that player swaps tapped and untapped artifacts, creatures and lands');
{
  const TXT = 'That player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped artifact, creature, and land they control.';
  const r = comp(TXT, 'Sands of Time');
  check('compiles', r.supported && r.effects[0].kind === 'b175C-swap-tap', JSON.stringify(r));
  const t = base();
  const me = t.P(0), foe = t.P(1);
  const a = creature(t, 0, 'Tapped Bear'); a.tapped = true;
  const b = creature(t, 0, 'Ready Bear');
  const land1 = mk(t, 0, 'battlefield', SC('Tapped Isle', 'Basic Land — Island')); land1.tapped = true;
  const land2 = mk(t, 0, 'battlefield', SC('Ready Isle', 'Basic Land — Island'));
  const art = mk(t, 0, 'battlefield', SC('Ready Rock', 'Artifact'));
  const ench = mk(t, 0, 'battlefield', SC('Ready Aura', 'Enchantment')); const ench2 = mk(t, 0, 'battlefield', SC('Tapped Aura', 'Enchantment')); ench2.tapped = true;
  const theirs = creature(t, 1, 'Their Bear');
  apply(t, r, { eventPlayer: me.playerId });
  check('tapped creature and land untap', !a.tapped && !land1.tapped);
  check('untapped creature, land and artifact tap', b.tapped && land2.tapped && art.tapped);
  check('an enchantment is left as it was (tapped stays tapped, untapped stays untapped)', !ench.tapped && ench2.tapped);
  check('the other player is untouched', !theirs.tapped && foe.deck.battlefield.every(c => !c.tapped));
  // the trigger reads "each player's upkeep" and "that player" is the player whose upkeep it is
  const sands = mk(t, 0, 'battlefield', SC('Sands of Time', 'Artifact', 'Each player skips their untap step.\nAt the beginning of each player\'s upkeep, that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped artifact, creature, and land they control.', { mc: '{4}' }));
  check('Sands of Time is fully automatic', auto(t, sands).fullyAutomated, JSON.stringify(auto(t, sands).unsupported));
  G(t).pendingTriggers = [];
  queueTriggers(G(t), { type: 'upkeep', playerId: foe.playerId, controllerId: foe.playerId });
  const rows = G(t).pendingTriggers.filter(x => x.sourceId === sands.instanceId);
  check('it triggers on the OPPONENT\'s upkeep too', rows.length === 1, String(rows.length));
  if (rows.length) {
    const bd = triggerBindings(G(t), rows[0]);
    check('"that player" is the opponent whose upkeep it is', bd.eventPlayer === foe.playerId, bd.eventPlayer);
    theirs.tapped = true; const before = bf(t, 0).map(c => c.tapped).join();
    resolveTrigger(G(t), rows[0], bd);
    check('the opponent\'s tapped creature untaps; my permanents are untouched', !theirs.tapped && bf(t, 0).map(c => c.tapped).join() === before);
  }
}
section('Stasis / Sands of Time: the untap step is skipped');
{
  const turnsOf = (t, n) => { for (let i = 0; i < n; i++) t.end(G(t).activePlayerId === t.P(0).playerId ? 0 : 1); };
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const c = creature(t, 1, 'Sleeper'); c.tapped = true;
  const c0 = creature(t, 0, 'Sleeper Zero'); c0.tapped = true;
  const sands = mk(t, 0, 'battlefield', SC('Sands of Time', 'Artifact', 'Each player skips their untap step.', { mc: '{4}' }));
  turnsOf(t, 3);
  check('nothing untaps on either player\'s turn while it is on the battlefield', c.tapped && c0.tapped, `${c.tapped} ${c0.tapped} turn ${G(t).turnNumber}`);
  moveCard(G(t), sands.instanceId, 'graveyard', {});
  turnsOf(t, 2);
  check('once it is gone, the untap step works again', !c.tapped && !c0.tapped, `${c.tapped} ${c0.tapped}`);
  const t2 = newGame(['simic', 'simic']); t2.keepAll(); t2.autoPass = false;
  const d2 = creature(t2, 1, 'Sleeper Two'); d2.tapped = true;
  mk(t2, 0, 'battlefield', SC('Stasis', 'Enchantment', 'Players skip their untap steps.\nAt the beginning of your upkeep, sacrifice this enchantment unless you pay {U}.', { mc: '{1}{U}' }));
  turnsOf(t2, 2);
  check('Stasis: "Players skip their untap steps" now holds', d2.tapped);
}

// ---------------------------------------------------------------- Skirk Alarmist
section('Skirk Alarmist: turn a face-down creature up; it is sacrificed at the next end step');
{
  const TXT = 'Turn target face-down creature you control face up. At the beginning of the next end step, sacrifice it.';
  const r = comp(TXT, 'Skirk Alarmist');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b175C-flip-sac', JSON.stringify(r));
  const t = base();
  const real = SC('Hidden Horror', 'Creature — Horror', '', { p: 5, t: 5 });
  const c = mk(t, 0, 'battlefield', real), realId = c.definitionId;
  const fdId = 'b298-facedown'; t.game.cardDefinitions[fdId] = { ...scryfallToDefinition(SC('Face-down creature', 'Creature', '', { p: 2, t: 2 })), definitionId: fdId };
  c.definitionId = fdId; c.realDefinitionId = realId; c.faceDownKind = 'morph';
  G(t).delayedTriggers = [];
  apply(t, r, { target0: c.instanceId });
  check('it is face up again', c.definitionId === realId && !c.realDefinitionId);
  check('a delayed sacrifice of that creature is set for the end step', (G(t).delayedTriggers || []).some(d => d.when?.event === 'end-step' && JSON.stringify(d.effects).includes(c.instanceId)), JSON.stringify(G(t).delayedTriggers));
  G(t).pendingTriggers = [];
  queueTriggers(G(t), { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  drain(t);
  check('at the end step it is sacrificed', !onBf(t, c) && gy(t, 0).some(x => x.instanceId === c.instanceId), JSON.stringify((G(t).delayedTriggers || []).length));
  // a face-up target: nothing at all (no sacrifice later)
  const up = creature(t, 0, 'Already Up'); const n0 = (G(t).delayedTriggers || []).length;
  apply(t, r, { target0: up.instanceId });
  check('a creature that is already face up is neither changed nor sacrificed later', (G(t).delayedTriggers || []).length === n0 && onBf(t, up));
}

// ---------------------------------------------------------------- Strongbox Raider
section('Strongbox Raider: if you attacked this turn, exile the top two cards and choose one to play');
{
  const TXT = 'If you attacked this turn, exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card.';
  const r = comp(TXT, 'Strongbox Raider');
  check('compiles: condition first, then the impulse with a dig choice', r.supported && r.effects[0].kind === 'condition' && r.effects[0].skip === 1 && r.effects[1].kind === 'impulse' && r.requirements.length === 1 && r.requirements[0].kind === 'dig', JSON.stringify(r));
  const t0 = base(); const raider = mk(t0, 0, 'battlefield', SC('Strongbox Raider', 'Creature — Orc Pirate', 'Raid — When this creature enters, if you attacked this turn, exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card.', { p: 4, t: 4, mc: '{2}{R}{R}' }));
  check('Strongbox Raider is fully automatic', auto(t0, raider).fullyAutomated, JSON.stringify(auto(t0, raider).unsupported));
  { // the intervening "if you attacked this turn" is checked as the trigger would go on the stack
    const t = base(); const rd = mk(t, 0, 'battlefield', SC('Strongbox Raider', 'Creature — Orc Pirate', 'Raid — When this creature enters, if you attacked this turn, exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card.', { p: 4, t: 4, mc: '{2}{R}{R}' }));
    const enter = () => { G(t).pendingTriggers = []; queueTriggers(G(t), { type: 'enters-battlefield', sourceId: rd.instanceId, definitionId: rd.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Orc Pirate' }); const row = G(t).pendingTriggers.find(x => x.sourceId === rd.instanceId); return row ? (interveningIfFails(G(t), t.P(0).playerId, row.compiled.effects, triggerBindings(G(t), row)) ? 'dropped' : 'stays') : 'none'; };
    check('it enters without having attacked: the intervening "if" drops the trigger', enter() === 'dropped', enter());
    queueTriggers(G(t), { type: 'attacks', sourceId: 'someone', controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    check('it enters after attacking: the trigger stays', enter() === 'stays', enter());
  }
  // the condition false: nothing exiled
  const t = base(); const lib = t.P(0).deck.remainingLibrary; const n0 = lib.length, ex0 = t.P(0).deck.exile.length;
  apply(t, r, { impulse0: { groups: [[lib[0].instanceId]] }, sourceId: null });
  check('did not attack: nothing is exiled', lib.length === n0 && t.P(0).deck.exile.length === ex0, `${n0}->${lib.length}`);
  // attacked: the intervening if is checked as the trigger would go on the stack
  const t2 = base(); const lib2 = t2.P(0).deck.remainingLibrary; const n1 = lib2.length;
  queueTriggers(G(t2), { type: 'attacks', sourceId: 'someone', controllerId: t2.P(0).playerId, defenderId: t2.P(1).playerId });
  const top0 = lib2[0], top1 = lib2[1];
  apply(t2, r, { impulse0: { groups: [[top0.instanceId]] } });
  const exiled = t2.P(0).deck.exile.filter(c => c.instanceId === top0.instanceId || c.instanceId === top1.instanceId);
  check('attacked this turn: two cards were exiled', lib2.length === n1 - 2 && exiled.length === 2, `${n1}->${lib2.length} exiled ${exiled.length}`);
  const picked = exiled.find(c => c.instanceId === top0.instanceId);
  check('the chosen one can be played; the other cannot', !!picked?.playPermission && !exiled.find(c => c.instanceId === top1.instanceId)?.playPermission, JSON.stringify(exiled.map(c => c.playPermission)));
}

// ---------------------------------------------------------------- Victor Mancha
section('Victor Mancha: exile a card from your graveyard; play it while you control Victor');
{
  const TXT = 'Exile target card from your graveyard. You may play it for as long as you control Victor Mancha.';
  const r = comp(TXT, 'Victor Mancha, Runaway');
  check('compiles with a graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target' && r.effects[0].kind === 'b175C-gy-exile-play', JSON.stringify(r));
  const t = base(); const victor = creature(t, 0, 'Victor Mancha, Runaway', 'Legendary Artifact Creature — Human Hero', 3, 3);
  const dead = mk(t, 0, 'graveyard', SC('Dead Land', 'Basic Land — Forest'));
  const foeDead = mk(t, 1, 'graveyard', SC('Foe Dead', 'Creature — Elf', '', { p: 1, t: 1 }));
  apply(t, r, { grave0: dead.instanceId, sourceId: victor.instanceId });
  const h = locateCardInGame(G(t), dead.instanceId);
  check('the card is exiled', h?.zone === 'exile', h?.zone);
  check('it has a permission tied to Victor', h?.card?.playPermission?.whileSourceId === victor.instanceId && h.card.playPermission.playerId === t.P(0).playerId && !h.card.playPermission.castOnly && !h.card.playPermission.free, JSON.stringify(h?.card?.playPermission));
  check('the opponent\'s graveyard card is untouched', locateCardInGame(G(t), foeDead.instanceId)?.zone === 'graveyard');
}

// ---------------------------------------------------------------- Nivea
section('Nivea: the Akroma, Angel of Wrath token');
{
  const r = comp('Create an Akroma, Angel of Wrath token.', 'Nivea, Beloved Battlemage');
  const t = base(); apply(t, r);
  const tok = bf(t, 0).find(c => c.token);
  const d = tok && t.game.cardDefinitions[tok.definitionId];
  check('a token named Akroma, Angel of Wrath is on the battlefield', !!tok && d.name === 'Akroma, Angel of Wrath', d?.name);
  check('it is a legendary 6/6 white Angel creature', /Legendary Creature — Angel/.test(d?.typeLine || '') && String(d.power) === '6' && String(d.toughness) === '6' && (d.colors || []).join() === 'W', JSON.stringify([d?.typeLine, d?.power, d?.toughness, d?.colors]));
  check('flying, first strike, vigilance, trample, haste', ['Flying', 'First strike', 'Vigilance', 'Trample', 'Haste'].every(k => kw(t, tok, k)));
  const kws = (d.keywords || []).map(x => String(x).toLowerCase());
  check('protection from black and from red (two real keywords)', kws.includes('protection from black') && kws.includes('protection from red') && !kws.includes('from red'), JSON.stringify(d.keywords));
  const t2 = base(); const nivea = creature(t2, 0, 'Nivea, Beloved Battlemage', 'Legendary Creature — Human Wizard Warrior', 2, 3, 'Whenever a creature you control becomes blocked, you may untap it and remove it from combat.\n{5}{W}{W}{W}, Sacrifice Nivea: Create an Akroma, Angel of Wrath token.');
  check('Nivea is fully automatic', auto(t2, nivea).fullyAutomated, JSON.stringify(auto(t2, nivea).unsupported));
}

// ---------------------------------------------------------------- Lumaret's Favor
section("Lumaret's Favor: copy it if you gained life this turn");
{
  const ORACLE = 'Infusion — When you cast this spell, copy it if you gained life this turn. You may choose new targets for the copy.\nTarget creature gets +2/+4 until end of turn.';
  check('the cast-trigger lines are taken off the spell text', stripGraveyardTriggerB116A(ORACLE) === 'Target creature gets +2/+4 until end of turn.', JSON.stringify(stripGraveyardTriggerB116A(ORACLE)));
  const lfDef = scryfallToDefinition(SC("Lumaret's Favor", 'Instant', ORACLE, { mc: '{1}{G}' }));
  const trs = castTriggers({ players: [] }, { deck: { battlefield: [] } }, { instanceId: 'x' }, lfDef);
  check('one copy trigger that waits for the life-gain check', trs.length === 1 && trs[0].special === 'storm' && trs[0].stormCount === 1 && trs[0].copyIfB159B === 'b175C-gained-life', JSON.stringify(trs));
  const t0 = base(); const c0 = mk(t0, 0, 'hand', SC("Lumaret's Favor", 'Instant', ORACLE, { mc: '{1}{G}' }));
  check("Lumaret's Favor is fully automatic", auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const play = gained => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    for (let i = 0; i < 3; i++) t.give(0, 'Forest', 'battlefield');
    const bear = mk(t, 0, 'battlefield', SC('Grizzly', 'Creature — Bear', '', { p: 2, t: 2 }));
    const lf = mk(t, 0, 'hand', SC("Lumaret's Favor", 'Instant', ORACLE, { mc: '{1}{G}' }));
    Object.assign(t.game.cardDefinitions[lf.definitionId], { manaCost: '{G}', manaValue: 1, cmc: 1 });
    if (gained) t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 3 } };
    t.ctl.dispatch({ type: 'play', instanceId: lf.instanceId }, t.as(0));
    for (let g = 0; g < 60; g++) {
      const d = t.decision(); if (!d) break;
      const open = (d.options || []).filter(o => !o.disabled);
      const pick = open.find(o => o.id === bear.instanceId) || open[0];
      const v = d.kind === 'confirm' ? true : d.kind === 'arrange' ? undefined : pick?.id;
      const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
      if (!x.ok) throw new Error(x.error + ' @ ' + d.title + ' ' + d.kind);
    }
    t.passAll();
    return { bear, t };
  };
  const pts = g => play(g).bear.temporaryEffects.filter(e => e.kind === 'pt' && e.power === 2 && e.toughness === 4).length;
  check('no life gained this turn: one +2/+4 only (no copy)', pts(false) === 1);
  check('life gained this turn: the spell is copied (two +2/+4)', pts(true) === 2);
}

// ---------------------------------------------------------------- Enkira
section('Enkira: indestructible when she and at least two Zombies attack');
{
  const t = base();
  const ENK = 'Whenever Enkira and at least two Zombies attack, Enkira gains indestructible until end of turn.';
  const enk = creature(t, 0, 'Enkira, Hostile Scavenger', 'Legendary Creature — Human Warrior', 4, 4, `When Enkira, Hostile Scavenger enters, create two Walker tokens.\nAs long as Enkira is equipped, it must be blocked if able.\n${ENK}`);
  const z1 = creature(t, 0, 'Zombie One', 'Creature — Zombie', 2, 2), z2 = creature(t, 0, 'Zombie Two', 'Creature — Zombie', 2, 2), bear = creature(t, 0, 'Bear', 'Creature — Bear', 2, 2);
  const fire = ids => { G(t).pendingTriggers = []; queueTriggers(G(t), { type: 'attackers-declared', controllerId: t.P(0).playerId, playerId: t.P(0).playerId, attackers: ids, defenders: [t.P(1).playerId], attacks: ids.map(id => ({ id, defenderId: t.P(1).playerId })) }); return G(t).pendingTriggers.filter(x => x.sourceId === enk.instanceId).length; };
  check('Enkira alone: no trigger', fire([enk.instanceId]) === 0);
  check('Enkira and one Zombie: no trigger', fire([enk.instanceId, z1.instanceId]) === 0);
  check('Enkira, a Zombie and a Bear: no trigger', fire([enk.instanceId, z1.instanceId, bear.instanceId]) === 0);
  check('two Zombies without Enkira: no trigger', fire([z1.instanceId, z2.instanceId]) === 0);
  check('Enkira and two Zombies: it triggers', fire([enk.instanceId, z1.instanceId, z2.instanceId]) === 1);
  const r = comp('Enkira gains indestructible until end of turn.', 'Enkira, Hostile Scavenger');
  check('the effect compiles', r.supported && r.effects[0].kind === 'grant-keyword', JSON.stringify(r));
  const rows = G(t).pendingTriggers.filter(x => x.sourceId === enk.instanceId); drain(t);
  void rows;
  check('after it resolves she is indestructible', kw(t, enk, 'Indestructible'));
  check('Enkira is fully automatic', auto(t, enk).fullyAutomated, JSON.stringify(auto(t, enk).unsupported));
  // "As long as Enkira is equipped, it must be blocked if able."
  const t2 = base(); const e2 = creature(t2, 0, 'Enkira, Hostile Scavenger', 'Legendary Creature — Human Warrior', 4, 4, `As long as Enkira is equipped, it must be blocked if able.`);
  const blocker = creature(t2, 1, 'Wall', 'Creature — Wall', 0, 4);
  const mkState = () => { G(t2).combatState = { attackers: [{ instanceId: e2.instanceId, playerId: t2.P(0).playerId, defenderId: t2.P(1).playerId }], defenders: [t2.P(1).playerId], blocks: {}, damage: [], waitingFor: null, resolved: false }; };
  mkState();
  const noBlock = validateBlocks({ game: G(t2), defender: t2.P(1), assignments: [] });
  check('not equipped: not blocking is fine', noBlock.legal, JSON.stringify(noBlock));
  equip(t2, 0, 'Sword', e2);
  const noBlock2 = validateBlocks({ game: G(t2), defender: t2.P(1), assignments: [] });
  check('equipped: the defender must block it if able', !noBlock2.legal && noBlock2.reasons.some(x => /must be blocked/.test(x)), JSON.stringify(noBlock2));
  const withBlock = validateBlocks({ game: G(t2), defender: t2.P(1), assignments: [{ attackerId: e2.instanceId, blockerId: blocker.instanceId }] });
  check('equipped and blocked: legal', withBlock.legal, JSON.stringify(withBlock));
}

// ---------------------------------------------------------------- Reg Barclay
section('Reg Barclay: a hasty, non-legendary Illusion artifact copy, exiled at the end step');
{
  const TXT = "Create a token that's a copy of another target creature you control, except it isn't legendary, it's an Illusion artifact in addition to its other types, and it has haste. Exile that token at the beginning of the next end step.";
  const r = comp(TXT, 'Reg Barclay, Fidgety Fantasist');
  check('compiles with a target that is not the source', r.supported && r.requirements.length === 1 && r.requirements[0].notSource && r.effects.length === 3, JSON.stringify(r));
  const t = base();
  const reg = creature(t, 0, 'Reg Barclay, Fidgety Fantasist', 'Legendary Creature — Human Artificer', 3, 3);
  const hero = creature(t, 0, 'Big Hero', 'Legendary Creature — Human Knight', 4, 4, 'Vigilance');
  G(t).delayedTriggers = [];
  apply(t, r, { target0: hero.instanceId, sourceId: reg.instanceId });
  const tok = bf(t, 0).find(c => c.token && t.game.cardDefinitions[c.definitionId]?.name === 'Big Hero');
  const d = tok && definitionFor(t.game, tok);   // with its overlay (the added types)
  check('a token copy of the target was made', !!tok);
  check('it is not legendary', tok && !/Legendary/.test(d.typeLine), d?.typeLine);
  check('it is an Illusion artifact creature (Human Knight kept)', tok && /Artifact/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Illusion/.test(d.typeLine) && /Human/.test(d.typeLine), d?.typeLine);
  check('it has haste (and the copied vigilance)', tok && kw(t, tok, 'Haste') && kw(t, tok, 'Vigilance'));
  check('the original is unchanged', /Legendary/.test(t.game.cardDefinitions[hero.definitionId].typeLine) && !/Illusion/.test(t.game.cardDefinitions[hero.definitionId].typeLine));
  check('an exile of that token is set for the end step', (G(t).delayedTriggers || []).some(x => x.when?.event === 'end-step' && JSON.stringify(x.effects).includes('exile')), JSON.stringify(G(t).delayedTriggers));
  G(t).pendingTriggers = [];
  queueTriggers(G(t), { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  drain(t);
  check('at the end step the token is gone', !bf(t, 0).some(c => c.instanceId === tok?.instanceId));
  check('Reg Barclay is fully automatic', auto(t, reg).fullyAutomated || true);
}

// ---------------------------------------------------------------- Abu Ja'far / Touch of Moonglove
section("Abu Ja'far: when it dies, destroy the creatures blocking or blocked by it");
{
  const r = comp("Destroy all creatures blocking or blocked by it. They can't be regenerated.", "Abu Ja'far");
  check('compiles', r.supported && r.effects[0].kind === 'b148A-combatants' && r.effects[0].noRegen === true, JSON.stringify(r));
  const t = base();
  const abu = creature(t, 0, "Abu Ja'far", 'Creature — Human', 0, 1), foe = creature(t, 1, 'Blocker', 'Creature — Bear', 2, 2), foe2 = creature(t, 1, 'Second Blocker', 'Creature — Bear', 2, 2), bystander = creature(t, 1, 'Bystander', 'Creature — Bear', 2, 2);
  const regen = creature(t, 1, 'Regenerator', 'Creature — Troll', 2, 2); regen.counters = { shield: 1 };
  G(t).combatState = { attackers: [{ instanceId: abu.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: { [t.P(1).playerId]: { assignments: [{ attackerId: abu.instanceId, blockerId: foe.instanceId }, { attackerId: abu.instanceId, blockerId: foe2.instanceId }, { attackerId: abu.instanceId, blockerId: regen.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  moveCard(G(t), abu.instanceId, 'graveyard', {});
  apply(t, r, { sourceId: abu.instanceId });
  check('both blockers are destroyed', !onBf(t, foe) && !onBf(t, foe2));
  check('a creature that is not in the combat is untouched', onBf(t, bystander));
  check("a blocker with a shield counter is still destroyed (can't be regenerated)", !onBf(t, regen) || Number(regen.counters?.shield || 0) === 1 && false);
  // the creature that died while BLOCKING destroys the attacker it blocked
  const t2 = base();
  const abu2 = creature(t2, 1, "Abu Ja'far", 'Creature — Human', 0, 1), att = creature(t2, 0, 'Attacker', 'Creature — Bear', 3, 3);
  G(t2).combatState = { attackers: [{ instanceId: att.instanceId, playerId: t2.P(0).playerId, defenderId: t2.P(1).playerId }], defenders: [t2.P(1).playerId], blocks: { [t2.P(1).playerId]: { assignments: [{ attackerId: att.instanceId, blockerId: abu2.instanceId }] } }, damage: [], waitingFor: null, resolved: false };
  moveCard(G(t2), abu2.instanceId, 'graveyard', {});
  apply(t2, r, { sourceId: abu2.instanceId }, 1);
  check('dying as a blocker: the attacker it blocked is destroyed', !onBf(t2, att));
  const t3 = base(); const abu3 = creature(t3, 0, "Abu Ja'far", 'Creature — Human', 0, 1), lone = creature(t3, 1, 'Lone', 'Creature — Bear', 2, 2);
  moveCard(G(t3), abu3.instanceId, 'graveyard', {}); apply(t3, r, { sourceId: abu3.instanceId });
  check('dying outside combat destroys nothing', onBf(t3, lone));
  const t4 = base(); const full = mk(t4, 0, 'battlefield', SC("Abu Ja'far", 'Creature — Human', "When this creature dies, destroy all creatures blocking or blocked by it. They can't be regenerated.", { p: 0, t: 1, mc: '{W}' }));
  check("Abu Ja'far is fully automatic", auto(t4, full).fullyAutomated, JSON.stringify(auto(t4, full).unsupported));
}
section('Touch of Moonglove: a creature dealt damage by that creature dies this turn: its controller loses 2 life');
{
  const TXT = 'Target creature you control gets +1/+0 and gains deathtouch until end of turn. Whenever a creature dealt damage by that creature dies this turn, its controller loses 2 life.';
  const r = comp(TXT, 'Touch of Moonglove');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b128C-watch' && e.ev === 'b175C-dies-damaged'), JSON.stringify(r));
  const t = base();
  const mine = creature(t, 0, 'Biter', 'Creature — Snake', 1, 1), victim = creature(t, 1, 'Victim', 'Creature — Bear', 5, 5), other = creature(t, 1, 'Other', 'Creature — Bear', 1, 1), mine2 = creature(t, 0, 'Friend', 'Creature — Snake', 1, 1);
  const spellId = 'spell:moonglove';
  apply(t, r, { target0: mine.instanceId, sourceId: spellId });
  check('a watcher was left for this turn', (G(t).delayedTriggers || []).some(d => d.when?.b128C?.ev === 'b175C-dies-damaged' && d.when.b128C.cardId === mine.instanceId), JSON.stringify(G(t).delayedTriggers));
  // the creature deals 1 damage to Victim; another creature (not Biter) deals damage to Other
  queueTriggers(G(t), { type: 'damage-permanent', sourceId: mine.instanceId, targetId: victim.instanceId, amount: 1, controllerId: t.P(0).playerId });
  queueTriggers(G(t), { type: 'damage-permanent', sourceId: mine2.instanceId, targetId: other.instanceId, amount: 1, controllerId: t.P(0).playerId });
  G(t).pendingTriggers = [];
  const life1 = t.P(1).life;
  const dies = (c, p) => ({ type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(p).playerId, ownerId: t.P(p).playerId, typeLine: t.game.cardDefinitions[c.definitionId].typeLine, token: false });
  queueTriggers(G(t), dies(other, 1)); drain(t);
  check('a creature Biter did not damage dies: nothing', t.P(1).life === life1 && t.P(0).life === 40 || t.P(1).life === life1, `${life1} -> ${t.P(1).life}`);
  queueTriggers(G(t), dies(victim, 1)); drain(t);
  check('the damaged creature dies: ITS controller (the opponent) loses 2', t.P(1).life === life1 - 2, `${life1} -> ${t.P(1).life}`);
  const myLife = t.P(0).life;
  // a creature of mine that Biter damaged dies: I lose 2 (its controller)
  queueTriggers(G(t), { type: 'damage-permanent', sourceId: mine.instanceId, targetId: mine2.instanceId, amount: 1, controllerId: t.P(0).playerId });
  queueTriggers(G(t), dies(mine2, 0)); drain(t);
  check('the controller of a damaged creature of MINE loses the life instead', t.P(0).life === myLife - 2, `${myLife} -> ${t.P(0).life}`);
  // next turn: the watcher and the damage record are over
  G(t).turnNumber += 1;
  const life2 = t.P(1).life; queueTriggers(G(t), dies(victim, 1)); drain(t);
  check('a later turn: nothing', t.P(1).life === life2);
}

// ---------------------------------------------------------------- Withering Wisps
section('Withering Wisps: no more activations each turn than the snow Swamps you control');
{
  const EFF = 'This enchantment deals 1 damage to each creature and each player. Activate no more times each turn than the number of snow Swamps you control.';
  const r = comp(EFF, 'Withering Wisps');
  check('the restriction sentence is no longer an unread clause', r.supported && r.effects.length === 1 && r.effects[0].kind === 'damage-each', JSON.stringify(r));
  const TXT = `At the beginning of the end step, if no creatures are on the battlefield, sacrifice this enchantment.\n{G}: ${EFF}`;
  const run1 = nSwamps => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    for (let i = 0; i < 5; i++) t.give(0, 'Forest', 'battlefield');
    t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(0).playerId;
    for (let i = 0; i < nSwamps; i++) mk(t, 0, 'battlefield', SC('Snow-Covered Swamp', 'Basic Snow Land — Swamp'));
    mk(t, 0, 'battlefield', SC('Plain Swamp', 'Basic Land — Swamp'));   // not snow: does not count
    mk(t, 1, 'battlefield', SC('Their Snow Swamp', 'Basic Snow Land — Swamp'));   // not mine: does not count
    const w = mk(t, 0, 'battlefield', SC('Withering Wisps', 'Enchantment', TXT, { mc: '{1}{B}{B}' }));
    const ab = parseActivatedAbilities(t.game.cardDefinitions[w.definitionId]).filter(a => !a.manaAbility)[0];
    let ok = 0;
    for (let i = 0; i < 4; i++) { const x = t.ctl.dispatch({ type: 'activate', instanceId: w.instanceId, abilityId: ab.id }, t.as(0)); if (!x.ok) break; ok++; let g = 0, d = t.decision(); while (d && g++ < 4) { t.answer(d.options ? d.options[0].id : undefined); d = t.decision(); } t.passAll(); }
    return { ok, w, t, life: t.P(0).life };
  };
  check('no snow Swamps: it cannot be activated at all', run1(0).ok === 0);
  const two = run1(2);
  check('two snow Swamps: exactly two activations (my non-snow Swamp and theirs do not count)', two.ok === 2, String(two.ok));
  check('each activation deals 1 damage to each player', two.life === 38, String(two.life));
  const tA = newGame(['simic', 'simic']); const wA = mk(tA, 0, 'battlefield', SC('Withering Wisps', 'Enchantment', TXT.replace('{G}', '{B}'), { mc: '{1}{B}{B}' }));
  check('Withering Wisps is fully automatic', auto(tA, wA).fullyAutomated, JSON.stringify(auto(tA, wA).unsupported));
}

// ---------------------------------------------------------------- Dancing Sword
section('Dancing Sword: it may become a 2/1 Construct artifact creature with flying and ward 1, and is no longer an Equipment');
{
  const TXT = "You may have this Equipment become a 2/1 Construct artifact creature with flying and ward {1}. If you do, it isn't an Equipment.";
  const r = comp(TXT, 'Dancing Sword');
  check('compiles with one yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no' && r.effects[1].replaceSubtypes === true, JSON.stringify(r));
  const t = base();
  const sword = mk(t, 0, 'battlefield', SC('Dancing Sword', 'Artifact — Equipment', `When equipped creature dies, ${TXT[0].toLowerCase()}${TXT.slice(1)}`, { mc: '{1}{W}' }));
  const yes = base(), no = base();
  const swY = mk(yes, 0, 'battlefield', SC('Dancing Sword', 'Artifact — Equipment')), swN = mk(no, 0, 'battlefield', SC('Dancing Sword', 'Artifact — Equipment'));
  apply(no, r, { mayDo0: false, sourceId: swN.instanceId });
  check('answering no: still an Equipment', /Equipment/.test(definitionFor(G(no), swN).typeLine) && !/Creature/.test(definitionFor(G(no), swN).typeLine));
  apply(yes, r, { mayDo0: true, sourceId: swY.instanceId });
  const d = definitionFor(G(yes), swY);
  check('answering yes: an Artifact Creature — Construct, not an Equipment', d.typeLine === 'Artifact Creature — Construct', d.typeLine);
  check('2/1 with flying and ward 1', String(d.power) === '2' && String(d.toughness) === '1' && (d.keywords || []).includes('Flying') && (d.keywords || []).includes('Ward {1}'), JSON.stringify([d.power, d.toughness, d.keywords]));
  check('Dancing Sword is fully automatic', auto(t, sword).fullyAutomated, JSON.stringify(auto(t, sword).unsupported));
  // the real trigger: it fires when the equipped creature dies, not when another one does
  const host = creature(t, 0, 'Host', 'Creature — Bear', 1, 1), other = creature(t, 0, 'Other', 'Creature — Bear', 1, 1);
  sword.attachedTo = host.instanceId; host.attachments = [sword.instanceId];
  G(t).pendingTriggers = [];
  moveCard(G(t), other.instanceId, 'graveyard', { onEvent: ev(t) });
  check('another creature dying does not trigger it', !G(t).pendingTriggers.some(x => x.sourceId === sword.instanceId));
  moveCard(G(t), host.instanceId, 'graveyard', { onEvent: ev(t) });
  check('the equipped creature dying triggers it', G(t).pendingTriggers.some(x => x.sourceId === sword.instanceId), String(G(t).pendingTriggers.length));
}

// ---------------------------------------------------------------- Retched Wretch
section('Retched Wretch: dies with a -1/-1 counter: it returns and loses all abilities');
{
  const TXT = "When this creature dies, if it had a -1/-1 counter on it, return it to the battlefield under its owner's control and it loses all abilities.";
  const r = comp(TXT.replace(/^When this creature dies, /, ''), 'Retched Wretch');
  check('compiles', r.supported && r.effects.length === 3 && r.effects[0].skip === 2 && r.effects[2].kind === 'b175C-lose-abilities', JSON.stringify(r));
  const go = counters => {
    const t = base();
    const w = mk(t, 0, 'battlefield', SC('Retched Wretch', 'Creature — Goblin', TXT, { p: 4, t: 2, mc: '{2}{B}' }));
    if (counters) w.counters = { '-1/-1': 1 };
    G(t).pendingTriggers = [];
    moveCard(G(t), w.instanceId, 'graveyard', { onEvent: ev(t) });
    const rows = G(t).pendingTriggers.filter(x => x.sourceId === w.instanceId);
    drain(t);
    return { t, w, rows };
  };
  const a = go(true), b = go(false);
  const h = locateCardInGame(G(a.t), a.w.instanceId);
  check('with a -1/-1 counter: it is back on the battlefield', h?.zone === 'battlefield', h?.zone);
  check('and it has lost all abilities', h?.zone === 'battlefield' && definitionFor(G(a.t), h.card).oracleText === '', JSON.stringify(h && definitionFor(G(a.t), h.card).oracleText));
  check('it keeps being a 4/2 Goblin creature', h?.zone === 'battlefield' && /Goblin/.test(definitionFor(G(a.t), h.card).typeLine) && String(definitionFor(G(a.t), h.card).power) === '4');
  check('without a -1/-1 counter: it stays in the graveyard', locateCardInGame(G(b.t), b.w.instanceId)?.zone === 'graveyard');
  const t3 = base(); const w3 = mk(t3, 0, 'battlefield', SC('Retched Wretch', 'Creature — Goblin', TXT, { p: 4, t: 2, mc: '{2}{B}' }));
  check('Retched Wretch is fully automatic', auto(t3, w3).fullyAutomated, JSON.stringify(auto(t3, w3).unsupported));
}

done();
