import { withModalRiderB215A, revealXB215A, openModesB215A } from '../engine/effects-b215A.js';   // b215A
import { costTypeFitsB206A } from '../engine/effects-b206A.js';   // b206A
import { evidenceCostB209A } from '../engine/effects-b209A.js';   // b209A
import { activationIncreaseB198C } from '../engine/effects-b198C.js';   // b198C
import { xColorB203A, spellCastB203A } from '../engine/effects-b203A.js';   // b203A
import { recheckXTargetsB206C, marchExileB206C, targetLessB206C, targetLessMaxB206C } from '../engine/effects-b206C.js';   // b206C
import { bindingsB124C } from '../engine/effects-b124C.js';   // b124C
import { COLOR_CREATURE_B191C, colorFitsB191C } from '../engine/rules.js';   // b191C
import { noTargetsB186B } from '../engine/effects-b186B.js';   // b186B
import { bindingsB125C } from '../engine/effects-b125C.js';   // b125C
import { bindingsB126C, impendingCountB126C } from '../engine/effects-b126C.js';   // b126C
import { bindingsB165B } from '../engine/effects-b165B.js';   // b165B
import { bindingsB167C } from '../engine/effects-b167C.js';   // b167C
import { bindingsB127C, colorCountsB127C } from '../engine/effects-b127C.js';   // b127C
import { entryXB130C } from '../engine/effects-b130C.js';   // b130C
import { gatherB182C } from '../engine/effects-b182C.js';   // b182C
import { gatherPaidB188A } from '../engine/effects-b188A.js';   // b188A
import { foldDieTablesB118C } from '../engine/effects-b118C.js';   // b118C
import { noteCorrection } from './corrections.js';
// Multi-step game actions ("ops"): play a card, activate an ability, put a trigger on the stack,
// resolve the top of the stack. An op asks for the choices it needs (see requirements.js) and
// only changes the game once every answer is in, so cancelling half-way never leaves a mess.

import { manaExtras, ANY_COLORS } from '../engine/mana-extras.js';
import { activationReduction, modifiedB181A } from '../engine/rules.js';
import { applyEntersChoices, createTransactionEngine, refreshManaSource } from '../engine/transactions.js';
import { textBase } from '../engine/overlay.js';
import { activationMoreEntry } from '../engine/entry.js';
import { runAsEnters } from './as-enters.js';
import { applyTextBox, textBoxOf } from '../engine/text-box.js';
import {
  parseManaCost, planMana, playerManaAvailability, parseActivatedAbilities, validateActivatedAbilityFull,
  basicLandManaColor, isBasicLand, tapManaAbilities, entersBattlefieldTapped
} from '../engine/rules.js';
import { asEntersChoiceSpec, entersWithCountersSpec, modalSpellSpec, spellSupport } from '../engine/abilities.js';
import { entryBonusB185A } from '../engine/effects-b185A.js';   // b185A
import { compileEffectText, parseCondition, checkCondition, conditionHolds, interveningIfFails } from '../engine/effects.js';
import { copyableDef } from '../engine/effects.js';   // b181B
import { applyEffects } from '../engine/effects.js';   // b202A
import { resolveAmount as resolveAmountB103r } from '../engine/effects.js';   // batch 103 review
import { exileGraveyardB160C } from '../engine/effects-b160C.js';   // b160C
import { availableModalTriggerModes, recordModalTriggerModeChoice, queueTriggers } from '../engine/triggers.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import {
  COLOR_NAMES, GameError, defOf, definitionsMap, faceDefinition, findCard, findInPlayer, isLand, isInstantOrSorcery,
  log, newId, opponentsOf, playerById, plural
  , FUSE_FACE, hasFuse
} from './helpers.js';
import { gatherRequirements, splitRequirements, NoLegalChoice } from './requirements.js';
import { gatherPaidB189B } from '../engine/effects-b189B.js';   // b189B
import { gatherB211C } from '../engine/effects-b211C.js';   // b211C
import { gatherB212C } from '../engine/effects-b212C.js';   // b212C
import { gatherB213C } from '../engine/effects-b213C.js';   // b213C
import { gatherB214B, bindingsB214B } from '../engine/effects-b214B.js';   // b214B
import { gatherB215C } from '../engine/effects-b215C.js';   // b215C
import { gatherB217A } from '../engine/effects-b217A.js';   // b217A
import { gatherB216C } from '../engine/effects-b216C.js';   // b216C
import { gatherB217B } from '../engine/effects-b217B.js';   // b217B
import { gatherB217C } from '../engine/effects-b217C.js';   // b217C
import { gatherB214C } from '../engine/effects-b214C.js';   // b214C
import { gatherB215B } from '../engine/effects-b215B.js';   // b215B
import { gatherB216B } from '../engine/effects-b216B.js';   // b216B
import { gatherB190A } from '../engine/effects-b190A.js';   // b190A
import { gatherB212B } from '../engine/effects-b212B.js';   // b212B
import { gatherB213B, costB213B } from '../engine/effects-b213B.js';   // b213B
import { gatherB208B } from '../engine/effects-b208B.js';   // b208B
import { gatherB209C } from '../engine/effects-b209C.js';   // b209C
import { gatherB210A } from '../engine/effects-b210A.js';   // b210A
import { gatherB210B } from '../engine/effects-b210B.js';   // b210B
import { gatherB203B, runSpecialB203B } from '../engine/effects-b203B.js';   // b203B
import { gatherB202C } from '../engine/effects-b202C.js';   // b202C
import { gatherB203C, chooseDragonB203C } from '../engine/effects-b203C.js';   // b203C
import { gatherB204B, useFaceDownLessB204B } from '../engine/effects-b204B.js';   // b204B
import { gatherB205A, bindingsB205A } from '../engine/effects-b205A.js';   // b205A
import { gatherB205B, ninjutsuReturnOkB205B } from '../engine/effects-b205B.js';   // b205B
import { gatherB201B, noteTappedB201B } from '../engine/effects-b201B.js';   // b201B
import { gatherB191A, tapCostB191A, castReqsB191A } from '../engine/effects-b191A.js';   // b191A
import { tapCostB200C, tappedB200C } from '../engine/effects-b200C.js';   // b200C
import { gatherB192A } from '../engine/effects-b192A.js';   // b192A
import { gatherB193A } from '../engine/effects-b193A.js';   // b193A
import { gatherB213A } from '../engine/effects-b213A.js';   // b213A
import { gatherB194A } from '../engine/effects-b194A.js';   // b194A
import { gatherB195A } from '../engine/effects-b195A.js';   // b195A
import { gatherB196A } from '../engine/effects-b196A.js';   // b196A
import { gatherB197A, bindB197A } from '../engine/effects-b197A.js';   // b197A
import { gatherB199B } from '../engine/effects-b199B.js';   // b199B
import { gatherB200A } from '../engine/effects-b200A.js';   // b200A
import { gatherB198A, bindB198A } from '../engine/effects-b198A.js';   // b198A
import { gatherB191B } from '../engine/effects-b191B.js';   // b191B
import { gatherB192B } from '../engine/effects-b192B.js';   // b192B
import { gatherB193B } from '../engine/effects-b193B.js';   // b193B
import { gatherB194B } from '../engine/effects-b194B.js';   // b194B
import { gatherB195B, costB195B } from '../engine/effects-b195B.js';   // b195B
import { gatherB196B } from '../engine/effects-b196B.js';   // b196B
import { gatherB197B } from '../engine/effects-b197B.js';   // b197B
import { gatherB198B, castTextB198B, revealDragonB198B } from '../engine/effects-b198B.js';   // b198B
import { gatherB206B, castInfoB206B, beheldB206B } from '../engine/effects-b206B.js';   // b206B
import { gatherB207B, stripHandAbilityB207B, askBlightB207B } from '../engine/effects-b207B.js';   // b207B
import { isModifiedB125B } from '../engine/effects-b125B.js';   // b207B
import { gatherB202A, treasuresB202A } from '../engine/effects-b202A.js';   // b202A
import { gatherB199A, lifePerTargetB199A, stackTaxB199A } from '../engine/effects-b199A.js';   // b199A
import { gatherB195C } from '../engine/effects-b195C.js';   // b195C
import { gatherB199C } from '../engine/effects-b199C.js';   // b199C
import { gatherB207C } from '../engine/effects-b207C.js';   // b207C
import { gatherB200B } from '../engine/effects-b200B.js';   // b200B
import { gatherB201A } from '../engine/effects-b201A.js';   // b201A
import { rippleB191C } from '../engine/effects-b191C.js';   // b191C
import { isDiscardCauseB190B } from '../engine/effects-b190B.js';   // b190B
import { extraCostsB180A, fitsTapCostB180A } from '../engine/effects-b180A.js';   // b180A
import { librarySearchSpec, searchFilter, sharesLandType } from './library-search.js';
import { resolveSpecB211A } from '../engine/effects-b211A.js';   // b115X: b211A
import { abilityZone, activationBlock, activationRules, commanderEntryFor, craftMaterials, craftSpec, manaAmountForAbility, manaOptionsForAbility, playCheck, specialRows, stackTop } from './legal.js';
import { attach, enchantTarget } from './attachments.js';
import { landsLoyaltyB184C } from '../engine/effects-b184C.js';   // b184C
import { entryCounterListB183B } from '../engine/effects-b183B.js';   // b183B
import { corruptedB184 } from '../engine/effects-b184B.js';   // b184B
import { sendCounteredSpell } from './edits.js';
import { candidatesFor } from './requirements.js';
import { targetRequirementsFromText } from './guided.js';
import { adjustGeneric, additionalCost, choosePowerRows, controlsACommander, delveCards, extraCosts, faceDownDefinition, genericOf, isAdventure, modeCost } from './casting.js';
import { castTriggers, sagaFinalChapter } from '../engine/keyword-triggers.js';
import { cardFitsWords } from '../engine/effects-catalog.js';
import { effectivePower, effectiveToughness } from '../engine/combat.js';   // b139A: effectiveToughness (Profaner of the Dead)
import { DUNGEONS } from '../data/dungeons.js';
import { stripAltPay, altPayChoose } from './alt-costs.js';
import { GIANT_CAST_B207A } from '../engine/effects-b207A.js';   // b207A
import { oppGraveAtLeastB138A } from '../engine/effects-b138A.js';   // b138A
import { graveyardColorsB159A } from '../engine/effects-b159A.js';   // b159A
import { controlsB159B } from '../engine/effects-b159B.js';   // b159B
import { lifeGainedB116A } from '../engine/effects-b116A.js';   // b175C: Lumaret's Favor
import { hostCostB187C } from '../engine/effects-b187C.js';   // b187C
import { castBindingsB188C } from '../engine/effects-b188C.js';   // b188C
import { mayPayCostB189C } from '../engine/effects-b189C.js';   // b189C
import { activationOnlyReasonB64R } from '../engine/activation-b64r.js';   // b187C

/** Source qualities targeting checks need (protection, hexproof from a color). */
const sourceOf = (def, controllerId = null) => ({ colors: def?.colors || [], typeLine: def?.typeLine || '', name: def?.name || '', ...(controllerId ? { controllerId } : {}) });   // b205B: who controls the source (protection from the chosen player)

/** A card resolved by hand still chooses its targets now; returns the chosen ids with labels. */
function guidedTargets(game, player, def, text, bindings, ask, { cancellable = true } = {}) {
  const reqs = targetRequirementsFromText(text);
  if (!reqs.length) return [];
  try {
    gatherRequirements(game, { player, sourceName: def?.name || 'Effect', cancellable, source: sourceOf(def, player.playerId) }, reqs, bindings, ask, 'guided');
  } catch (error) {
    if (error instanceof NoLegalChoice) throw new GameError(error.message);
    throw error;
  }
  return reqs.map(r => ({ id: bindings[r.bind] || null, label: r.label, kind: r.kind })).filter(x => x.id);
}

export function commit(game, action) {
  return createTransactionEngine(game).commit(action);
}

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };

/** "You may …" effects: returns the inner effect text when the whole effect is optional. */
function optionalInner(text) {
  const m = String(text || '').trim().match(/^you may ([\s\S]+)$/i);
  if (!m || /\bif you do\b/i.test(m[1])) return null;
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
}

function compileFor(text, sourceName) {
  const inner = optionalInner(text);
  const compiled = compileEffectText(inner || text, { sourceName });
  return { compiled, optional: !!inner };
}

/**
 * Would the game carry out this triggered or activated effect by itself, with the same fallbacks the game
 * uses (optional "you may", library searches, special actions)? Used by tools/rules-audit.mjs.
 */
export function effectRunsByItself(text, sourceName = 'Card') {
  const t = String(text || '').trim();
  if (!t) return true;
  if (/Activate (?:this ability )?only (?:if|during|once)/i.test(t) && !activationRules(t)) return false;
  if (specialFromText(t)) return true;
  // A modal ability ("Choose one — • Destroy target artifact. • Proliferate."): the player picks; each mode must run.
  const modes = /^Choose (?:(?:one|two|three|one or more|one or both) —|one\. Activate only once each turn\.\s*\n)/i.test(t) ?   // b175B: Skinshifter "Choose one. Activate only once each turn." (rules.js reads the bullets as modes; legal.js enforces the once-per-turn limit)
     [...t.matchAll(/(?:^|\n|\s)•\s*([^\n•]+)/g)].map(x => x[1].trim()) : [];
  if (modes.length) return modes.every(x => effectRunsByItself(x, sourceName));
  if (compileFor(t, sourceName).compiled.supported) return true;
  const iff = t.match(/^if (.+?), ((?:you may )?search your library.+)$/i);
  if (iff && parseCondition(iff[1])) return !!librarySearchSpec(iff[2]);
  if (/search your library for any number of/i.test(t) && !librarySearchSpec(t)) return false;   /* b115X: b211A reads some */   // batch 92 review: the plain search finds one card (abilities.js)
  return /^(?:you may )?search your library/i.test(t) && !!librarySearchSpec(t);
}

/**
 * After a spell, ability or trigger is put on the stack with its targets: "becomes the target of a spell or ability"
 * triggers, and "Whenever you commit a crime" (targeting an opponent, their permanents, cards or spells).
 */
function announceTargets(game, player, reqs, bindings, sourceId, kind) {
  const ids = [];
  for (const r of reqs || []) if (!r.noAnnounceB210A /* b210A: a player only chosen */ && (r.b211Btargets /* b211B: a target chosen by a custom pick */ || ['target', 'player', 'multi-target', 'graveyard-target', 'stack-target', 'linked-target'].includes(r.kind))) ids.push(...[].concat(bindings[r.bind] || []));
  let crime = false;
  const batchB122C = `tb:${game.b122Batch = (game.b122Batch || 0) + 1}`;   // b122C: one spell or ability announcing its targets (Leyline of Combustion)
  for (const id of new Set(ids.filter(x => typeof x === 'string'))) {
    const q = (game.players || []).find(p => p.playerId === id);
    if (q) { queueTriggers(game, { type: 'player-targeted', targetPlayerId: q.playerId, controllerId: q.playerId, byPlayerId: player.playerId, bySourceId: sourceId, byKind: kind, targetBatchB122C: batchB122C }); if (q.playerId !== player.playerId) crime = true; continue; }   // b122C: "Whenever you become the target of a spell" (Dormant Gomazoa, Amulet of Safekeeping)
    const owner = (game.players || []).find(p => ['battlefield', 'graveyard', 'exile', 'hand'].some(z => (p.deck?.[z] || []).some(c => c.instanceId === id)));
    const onField = owner && (owner.deck.battlefield || []).find(c => c.instanceId === id);
    const spell = (game.stack || []).find(x => x.id === id);
    if (onField) {
      const firstThisTurn = onField.lastTargetedTurn !== game.turnNumber;
      onField.lastTargetedTurn = game.turnNumber;
      queueTriggers(game, { type: 'becomes-target', targetBatchB122C: batchB122C, firstThisTurn, sourceId: id, definitionId: onField.definitionId, controllerId: onField.controllerId || owner.playerId, byPlayerId: player.playerId, bySourceId: sourceId, byKind: kind });
      if ((onField.controllerId || owner.playerId) !== player.playerId) crime = true;
    } else if (owner && owner.playerId !== player.playerId) crime = true;
    if (spell && spell.controllerId !== player.playerId) crime = true;
    if (spell && spell.kind === 'spell') queueTriggers(game, { type: 'spell-becomes-target', sourceId: spell.card?.instanceId || id, stackId: id, definitionId: spell.card?.definitionId || spell.sourceDefinitionId, controllerId: spell.controllerId, byPlayerId: player.playerId, bySourceId: sourceId, byKind: kind });   // b127C: Surrak, Elusive Hunter (a spell on the stack was targeted)
  }
  if (kind === 'spell' && ids.length) queueTriggers(game, { type: 'spell-targeted', sourceId, controllerId: player.playerId, playerId: player.playerId, targetIds: [...new Set(ids.filter(x => typeof x === 'string'))], amount: new Set(ids.filter(x => typeof x === 'string')).size /* b213A: Voracious Bibliophile */ });   // b121C: "Whenever an opponent casts a spell that targets you or a creature you control"
  if (crime) queueTriggers(game, { type: 'crime', playerId: player.playerId, controllerId: player.playerId, sourceId });
}

function guidedSpec(title, oracleText, unsupported) {
  return { title, oracleText, unsupported: (unsupported || []).filter(Boolean) };
}

function searchCount(spec) {
  if (spec?.count) return spec.count;   // b202S
  const m = String(spec?.text || '').match(/search your library for up to (\w+)/i);
  return m ? (Number(m[1]) || NUMBER_WORDS[m[1].toLowerCase()] || 1) : 1;
}

function askAsEnters(game, player, def, ask, source) {
  // A Siege's controller chooses which opponent protects it (rule 310.12a).
  if (/\bBattle\b/i.test(def?.typeLine || '') && /\bSiege\b/i.test(def?.typeLine || '')) {
    const opponents = opponentsOf(game, player.playerId);
    if (opponents.length < 2) return opponents.length ? { protectorId: opponents[0].playerId } : null;
    return { protectorId: ask('enters:protector', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — as it enters`, kind: 'choose-one', prompt: 'Choose the opponent who protects this battle. You and the other players can attack it; they defend it.', options: opponents.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })) })) };
  }
  const spec = asEntersChoiceSpec(def);
  const kwText = String(def?.oracleText || '').replace(/\([^()]*\)/g, '');
  // Read ahead: choose the chapter it starts on; earlier chapters don't trigger.
  if (!spec && /(?:^|\n)\s*Read ahead\b/i.test(kwText) && /\bSaga\b/i.test(def?.typeLine || '')) {
    const last = sagaFinalChapter(def);
    if (last > 1) return { readAhead: ask('enters:read-ahead', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — read ahead`, kind: 'choose-one', prompt: 'Choose the chapter it starts on. Earlier chapters don’t trigger.', options: Array.from({ length: last }, (_, k) => ({ id: k + 1, label: `Chapter ${['I', 'II', 'III', 'IV', 'V', 'VI'][k]}` })) })) };
  }
  // Amplify N: reveal any number of cards in hand that share a creature type with it; N +1/+1 counters for each.
  const amp = !spec && kwText.match(/(?:^|\n)\s*Amplify (\d+)/i);
  if (amp) {
    const types = (String(def?.typeLine || '').split('—')[1] || '').trim().split(/\s+/).filter(Boolean);
    const rows = (player.deck.hand || []).filter(c => c.definitionId !== def.definitionId && types.some(t => new RegExp(`\\b${t}\\b`).test(defOf(game, c)?.typeLine || '') || /\bChangeling\b/.test(defOf(game, c)?.oracleText || '')));
    const shown = rows.length ? [].concat(ask('enters:amplify', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — amplify ${amp[1]}`, kind: 'choose-many', prompt: `Reveal any number of cards from your hand that share a creature type with it (${amp[1]} +1/+1 counters each).`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })), min: 0, max: rows.length })) || []) : [];
    return shown.length ? { plusCounters: shown.length * Number(amp[1]) } : null;
  }
  // Tribute N: an opponent of your choice may put N +1/+1 counters on it ("if tribute wasn't paid" is checked as it enters).
  const trib = !spec && kwText.match(/(?:^|\n)\s*Tribute (\d+)/i);
  if (trib) {
    const opps = opponentsOf(game, player.playerId);
    if (!opps.length) return { tributePaid: false };
    const who = opps.length === 1 ? opps[0].playerId : ask('enters:tribute-who', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — tribute ${trib[1]}`, kind: 'choose-one', prompt: 'Choose an opponent to decide the tribute.', options: opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })) }));
    const pay = ask('enters:tribute', () => ({ playerId: who, cancellable: false, source, title: `${def.name} — tribute ${trib[1]}`, kind: 'choose-one', prompt: `Put ${trib[1]} +1/+1 counters on ${def.name}? If you don't, its "tribute wasn't paid" ability happens.`, options: [{ id: 'pay', label: `Put ${trib[1]} +1/+1 counters on it` }, { id: 'no', label: 'Don’t' }] }));
    return pay === 'pay' ? { plusCounters: Number(trib[1]), tributePaid: true } : { tributePaid: false };
  }
  // Riot: a +1/+1 counter or haste. Unleash: you may have it enter with a +1/+1 counter (then it can't block).
  if (!spec && /(?:^|\n)\s*Riot\b/i.test(kwText)) {
    const pick = ask('enters:riot', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — riot`, kind: 'choose-one', prompt: 'It enters with your choice of a +1/+1 counter or haste.', options: [{ id: 'counter', label: 'A +1/+1 counter' }, { id: 'haste', label: 'Haste' }] }));
    return pick === 'haste' ? { haste: true } : { plusCounters: 1 };
  }
  // Devour N: as it enters, sacrifice any number of other creatures; N +1/+1 counters for each (transactions.js).
  const dev = !spec && kwText.match(/(?:^|\n)\s*Devour (\d+)/i);
  if (dev) {
    const rows = (player.deck.battlefield || []).filter(c => /\bCreature\b/.test(defOf(game, c)?.typeLine || ''));
    if (!rows.length) return null;
    const picks = [].concat(ask('enters:devour', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — devour ${dev[1]}`, kind: 'choose-many', prompt: `Sacrifice any number of creatures: ${def.name} enters with ${dev[1]} +1/+1 counter${dev[1] === '1' ? '' : 's'} for each.`, min: 0, max: rows.length, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature' })) })) || []);
    return picks.length ? { devour: picks, devourEach: Number(dev[1]) } : null;
  }
  if (!spec && /(?:^|\n)\s*Unleash\b/i.test(kwText)) {
    const pick = ask('enters:unleash', () => ({ playerId: player.playerId, cancellable: true, source, title: `${def.name} — unleash`, kind: 'choose-one', prompt: 'You may have it enter with a +1/+1 counter. It can\u2019t block as long as it has one.', options: [{ id: 'counter', label: 'Enter with a +1/+1 counter' }, { id: 'no', label: 'No counter' }] }));
    return pick === 'counter' ? { plusCounters: 1 } : null;
  }
  if (!spec) return null;
  const base = { playerId: player.playerId, cancellable: true, source, title: `${def.name} — as it enters` };
  if (spec.kind === 'color') {
    const colors = ['W', 'U', 'B', 'R', 'G'].filter(c => !(spec.exclude || []).includes(c));
    return { color: ask('enters:color', () => ({ ...base, kind: 'choose-one', prompt: spec.prompt, options: colors.map(c => ({ id: c, label: COLOR_NAMES[c], mana: c })) })) };
  }
  if (spec.kind === 'opponent') {
    return { playerId: ask('enters:opponent', () => ({ ...base, kind: 'choose-one', prompt: spec.prompt, options: opponentsOf(game, player.playerId).map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })) })) };
  }
  if (spec.kind === 'player') {   // b165B: "choose a player" (any player still in the game, the chooser included)
    return { playerId: ask('enters:player', () => ({ ...base, kind: 'choose-one', prompt: spec.prompt, options: (game.players || []).filter(q => !q.eliminated).map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })) })) };
  }
  if (spec.kind === 'color-and-type') {   // b209C: Volrath's Laboratory
    return { color: ask('enters:color', () => ({ ...base, kind: 'choose-one', prompt: 'Choose a color.', options: ['W', 'U', 'B', 'R', 'G'].map(c => ({ id: c, label: COLOR_NAMES[c], mana: c })) })), creatureType: ask('enters:type', () => ({ ...base, kind: 'text', prompt: 'Choose a creature type.', suggestions: CREATURE_TYPES, mustMatchSuggestion: true })) };
  }
  if (spec.kind === 'creature-type') {
    return { creatureType: ask('enters:type', () => ({ ...base, kind: 'text', prompt: spec.prompt, suggestions: CREATURE_TYPES, mustMatchSuggestion: true })) };
  }
  if (spec.kind === 'card-name') return { cardName: ask('enters:name', () => ({ ...base, kind: 'text', prompt: spec.prompt })) };
  if (spec.kind === 'counter-choice') {   // batch 25 review: Helica Glider, Denry Klin, Grimdancer
    const label = o => (o === '+1/+1' ? 'A +1/+1 counter' : `A ${o} counter`);
    const pick = ask('enters:counter', () => ({ ...base, kind: 'choose-one', prompt: spec.prompt, options: spec.options.map(o => ({ id: o, label: spec.pick === 2 ? `No ${o} counter` : label(o) })) }));
    const chosen = spec.options.includes(pick) ? pick : spec.options[0];
    const got = spec.pick === 2 ? spec.options.filter(o => o !== chosen) : [chosen];
    return { extraCounters: Object.fromEntries(got.map(o => [o, 1])) };
  }
  return null;
}

/** Which faces of a card may be played from hand (modal double-faced cards offer both). */
export function playableFaces(base) {
  const faces = base?.cardFaces || [];
  if (faces.length < 2) return [null];
  if (base?.layout === 'prepare') return [0];   // a prepare spell is cast only as a copy while the creature is prepared (prepare.js)
  const out = [0];
  for (let i = 1; i < faces.length; i++) if (/\bLand\b/i.test(faces[i].typeLine || '') || faces[i].manaCost) out.push(i);
  return out;
}

function zoneKeyOf(card) {
  return card.zone === 'command' ? 'commandZone' : card.zone === 'library' ? 'remainingLibrary' : card.zone;
}

// ---------------------------------------------------------------------------------------------
// Play a card (land or spell)

/** Rules text as it applies to this cast: keyword-cost lines removed, kicker and overload applied. */
/** Gift (Bloomburrow): "Gift a card", "Gift a tapped Fish" … — what the promised opponent gets, as an instruction for them. */
const GIFT_TEXT = { 'a card': 'Draw a card.', 'a food': 'Create a Food token.', 'a tapped fish': 'Create a tapped 1/1 blue Fish creature token.', 'a treasure': 'Create a Treasure token.', 'an extra turn': 'Take an extra turn after this one.', 'an octopus': 'Create an 8/8 blue Octopus creature token.' };
export function giftSpec(def) {
  const m = String(def?.oracleText || '').match(/^Gift (an? [a-z ]+?)\s*(?:\(|$)/im);
  const text = m && GIFT_TEXT[m[1].toLowerCase()];
  return text ? { what: m[1], text } : null;
}
/** The sentences that depend on the gift, kept or dropped (an "instead" replaces the sentence before it). */
function giftText(t, gift) {
  t = t.replace(/(^|\n|\.\s+)([^.\n]+\.)\s*If the gift was promised, ([^.]+?) instead\./gi, (all, lead, before, after) => `${lead}${gift ? `${cap(after)}.` : before}`);
  t = t.replace(/(^|\n|\.\s+)([^.\n]+\.)\s*If the gift was promised, instead ([^.]+\.)/gi, (all, lead, before, after) => `${lead}${gift ? cap(after) : before}`);
  t = t.replace(/\s*If the gift was promised, ([^.]+)\./gi, (all, clause) => (gift ? ` ${cap(clause.replace(/\balso /, ''))}.` : ''));
  t = t.replace(/\s*If the gift wasn'?t promised, ([^.]+)\./gi, (all, clause) => (gift ? '' : ` ${cap(clause)}.`));
  t = t.replace(/(^|\n|\.\s+)([^.\n]+?) if the gift was promised\./gi, (all, lead, clause) => (gift ? `${lead}${clause}.` : lead.replace(/\s+$/, ' ')));
  return t.replace(/^\s+/, '');
}
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
// b116A: "Reinforce N" (not X) is a hand ability read from the card text by legal.js / transactions.js, so the spell never resolves it.
export function castText(text, { kicked = false, overload = false, cleave = false, gift = false, bargained = false, teamwork = false, surged = false, awaken = 0, altPaid = '' } = {}) {
  let t = foldDieTablesB118C(String(text || '')).split('\n').filter(line => !/^\s*\([^()]*\)\s*$/.test(line) /* b129A: a line of pure reminder text ("({C} represents colorless mana.)" before "Choose one —") */ && !/^\s*(?:Awaken \d|Gift an? |Splice onto |Dredge \d|Surge|Transmute|Ascend\s*(?:\(|$)|Entwine|Escalate|Replicate|Casualty|Conspire|Bargain|Offspring|Squad|Spree|Kicker|Multikicker|Buyback|Flashback|Escape|Evoke|Dash|Blitz|Overload|Cleave|Foretell|Morph|Megamorph|Disguise|Convoke|Improvise|Emerge|Spectacle|Delve|Affinity for \w+|Undaunted|Cascade|Ripple \d|Storm|Gravestorm|Prowess|Undying|Persist|Cycling|(?:Basic )?[A-Za-z]+cycling|Retrace|Harmonize|Jump-start|Mayhem(?=\s*\{)|Split second|Rebound|Madness|Miracle|Suspend|Plot|Fuse|Reinforce \d|Prowl(?=\s*\{)|Freerunning(?=\s*\{)|Impending \d)\b/i.test(line)).join('\n');   // b126C: Prowl / Freerunning / Impending lines
  t = castTextB198B(t, text, bargained);   // b198B: Voltage Surge, Dragonlord's Prerogative
  t = stripHandAbilityB207B(t);   // b207B: Elemental Masterpiece
  if (/may blight \d/i.test(String(text || ''))) t = t.replace(/Choose one\. If this spell's additional cost was paid, choose both instead\./i, 'Choose one. If this spell was blighted, choose both instead.');   // b207B: Pyrrhic Strike (the cost line is dropped below)
  t = t.replace(/Metalcraft — (?=This spell costs \{\d+\} less to cast if you control three or more artifacts\.)/g, '');   // b203B: Stoic Rebuttal
  t = t.replace(/Corrupted — (?=This spell costs \{\d+\} less to cast if an opponent has three or more poison counters\.)/g, '');   // b171B: the ability word goes with its cost line (Distorted Curiosity)
  t = t.replace(/(?:^|\n)Corrupted \u2014 As long as an opponent has three or more poison counters and this card is in your graveyard, it has flashback (?:\{[^}]+\})+\.?/gi, '');   // b187A: Viral Spawning (casting.js adds the graveyard cast)
  t = t.replace(GIANT_CAST_B207A, '');   // b207A: Glimpse the Cosmos (casting.js adds the graveyard cast)
  t = t.replace(/This spell costs \{\d+\} (?:less|more) to cast[^.]*\.\s*/gi, '');
  t = t.replace(/It also costs \{\d+\} less to cast if you control [^.]*\.\s*/gi, '');   // b140B: Geistlight Snare (casting.js costChanges applies it)
  t = t.replace(/(?:Strive — )?This spell costs (?:\{[^}]+\})+ more to cast for each target beyond the first\.\s*/gi, '');
  t = t.replace(/(?:^|\n)This spell costs \d+ life more to cast for each target\.\s*/gi, '\n').replace(/As long as [^.\n]+ is on the stack, spells that target it cost \{\d+\} more to cast\.\s*/gi, '');   // b199A: Phyrexian Purge, Kaervek's Torch (costs, charged below)
  // Casting permissions and costs, not things the spell does as it resolves.
  t = t.replace(/If you control a commander, you may cast this spell without paying its mana cost\.\s*/gi, '');
  t = t.replace(/(?:Morbid \u2014 )?When you cast this spell, if a creature died this turn, you may copy [^.\n]+? and may choose a new target for the copy\.\s*/gi, '');   // b183C: Malicious Affliction (keyword-triggers.js)
  t = t.replace(/If this spell is the first spell you['\u2019]?ve cast this game, you may cast it without paying its mana cost\.\s*/gi, '');   // b183C: Once Upon a Time
  t = t.replace(/If an opponent controls an? (?:Plains|Island|Swamp|Mountain|Forest)(?: and you control an? (?:Plains|Island|Swamp|Mountain|Forest))?, you may cast this spell without paying its mana cost\.\s*/gi, '');   // b137A: Massacre
  t = t.replace(/If you'?ve cast another (?:white|blue|black|red|green) spell this turn, you may cast this spell without paying its mana cost\.\s*/gi, '');   // b141B: Patrician's Scorn
  t = t.replace(/When you cast this spell, any player may pay 5 life\. If a player does, counter Dash Hopes\.\s*/gi, '');   // b184B: Dash Hopes (keyword-triggers.js queues it)
  t = t.replace(/As an additional cost to cast this spell, [^.]+\.\s*/gi, '');
  t = t.replace(/(?:^|\n)You may cast this card from your graveyard\.?[ \t]*(?=\n|$)/gi, '');   // b154C: Their Number Is Legion (casting.js adds the graveyard cast)
  t = t.replace(/(?:If it'?s not your turn, )?You may (?:pay \d+ life and )?exile an? \w+ card from your hand rather than pay this spell'?s mana cost\.\s*/gi, '');
  t = t.replace(/(?:If [^,.]+, )?you may (?:pay (?:\{[^}]+\})+|pay \d+ life|sacrifice an? [a-z ]+?) rather than pay this spell'?s mana cost(?: if [^.]+)?\.\s*/gi, '');
  t = stripAltPay(t);
  // b139B: "Choose one. If this spell was kicked, choose any number instead." (Inscription of Insight): kicked it is "choose one or more", otherwise "choose one".
  t = t.replace(/\bChoose one\.\s*If (?:this spell|it) was kicked, choose any number instead\./i, kicked ? 'Choose one or more \u2014' : 'Choose one \u2014');
  // b162A: Sheoldred's Restoration: "If this spell was kicked, you gain life equal to that card's mana value. Otherwise, you lose that much life." (kicked or not, exactly one of the two)
  t = t.replace(/\s*If (?:this spell|it) was kicked, you gain life equal to that card'?s mana value\.\s*Otherwise, you lose that much life\./i, kicked ? " You gain life equal to that card's mana value." : " You lose life equal to that card's mana value.");
  t = t.replace(/\s*Whenever that creature deals combat damage this turn, if this spell was kicked, you gain life equal to that damage\./i, kicked ? ' Whenever that creature deals combat damage this turn, you gain life equal to that damage.' : '');   // b210A: Vigorous Charge (the kick is inside the sentence)
  t = t.replace(/\s*If (?:this spell|it) was kicked, ([^.]+)\./gi, (all, clause) => {
    if (!kicked) return '';
    const dmg = clause.match(/^it deals (\w+) damage instead$/i);
    if (dmg) return `\u0000${dmg[1]}`;
    return /\binstead\b/i.test(clause) ? all : ` ${clause.charAt(0).toUpperCase()}${clause.slice(1)}.`;
  });
  // "deals 2 damage … If kicked, it deals 4 damage instead."
  t = t.replace(/deals (\w+) damage([^\u0000]*?)\.\s*\u0000(\w+)/g, (all, a, rest, b) => `deals ${b} damage${rest}.`);
  if (overload) t = t.replace(/\btarget\b/g, 'each').replace(/\bTarget\b/g, 'Each');
  // Cleave (build 111): cast for its cleave cost, the words in square brackets are removed; cast normally, only the brackets go.
  if (/(?:^|\n)\s*Cleave \{/i.test(String(text || ''))) t = cleave ? t.replace(/\s*\[[^\]]*\]/g, '') : t.replace(/[\[\]]/g, '');
  if (/\bgift (?:was|wasn'?t) promised\b/i.test(t)) t = giftText(t, gift);
  // Surge: "If this spell's surge cost was paid, …"
  if (/surge cost was paid/i.test(t)) t = giftText(t.replace(/If this spell'?s surge cost was paid, /gi, 'If the gift was promised, '), surged);
  // b126C: "If this spell's prowl / freerunning cost was paid, …" works like the surge sentence.
  for (const kw of ['prowl', 'freerunning']) if (new RegExp(`${kw} cost was paid`, 'i').test(t)) t = giftText(t.replace(new RegExp(`If this spell'?s ${kw} cost was paid, `, 'gi'), 'If the gift was promised, '), altPaid === kw);
  // Bargain: "If this spell was bargained, …" works like the gift sentences.
  if (/\bwas bargained\b/i.test(t)) t = giftText(t.replace(/If this spell was bargained, /gi, 'If the gift was promised, ').replace(/If this spell wasn'?t bargained, /gi, "If the gift wasn't promised, "), bargained);
  // b176A: Teamwork N: the keyword line is only the extra cost (ops.js asks it); "If this spell was cast using teamwork, X." works like the gift sentences.
  if (/(?:^|\n)\s*Teamwork \d/i.test(t)) {
    const tw = teamwork || (gift && /(?:^|\n)\s*Teamwork \d/i.test(String(text || '')));   // the audit's gift:true pass also reads the teamwork wording
    // b196C: Too Evil to Stay Dead: teamwork only lifts the mana value limit
    t = t.replace(/Choose target creature card in your graveyard with mana value 4 or less\.\s*If this spell was cast using teamwork, instead choose target creature card in your graveyard\.\s*Return the chosen card to the battlefield\./i, tw ? 'Return target creature card from your graveyard to the battlefield.' : 'Return target creature card with mana value 4 or less from your graveyard to the battlefield.');
    t = t.replace(/(^|\n)[ \t]*Teamwork \d+[^\n]*/gi, '$1').replace(/^\s+/, '');
    t = t.replace(/\bChoose one\.\s*If this spell was cast using teamwork, choose both instead\./i, tw ? 'Choose two \u2014' : 'Choose one \u2014');
    // "X deals 2 damage to target …. If this spell was cast using teamwork, it deals 4 damage to that creature instead." (Helicarrier Strike): only the amount changes
    t = t.replace(/\b(deals) (\d+) damage to ([^.]+?)\.\s*If this spell was cast using teamwork, it deals (\d+) damage to that (?:creature|permanent|player) instead\./gi, (all, v, a, rest, b) => `${v} ${tw ? b : a} damage to ${rest}.`);
    t = t.replace(/(^|\.\s+)Also ([^.]*? if this spell was cast using teamwork\.)/gi, (all, lead, rest) => `${lead}${cap(rest)}`);   // Beast Mode: "Also put a +1/+1 counter on that creature if …"
    t = t.replace(/\s*Then discard a card unless this spell was cast using teamwork\./i, tw ? '' : ' Then discard a card.');   // Timeline Inquiry
    t = t.replace(/\b(Counter target spell unless its controller pays) (\{\d+\})\.\s*Counter that spell unless its controller pays (\{\d+\}) instead if this spell was cast using teamwork\./i, (all, a, n, n2) => `${a} ${tw ? n2 : n}.`);   // We Say Thee Nay!
    if (/cast using teamwork/i.test(t)) t = giftText(t.replace(/If this spell was cast using teamwork, /gi, 'If the gift was promised, ').replace(/ if this spell was cast using teamwork\./gi, ' if the gift was promised.'), tw);
  }
  // Awaken: cast for its awaken cost, it also animates a land you control
  if (awaken) t = `${t.trim()}\nPut ${awaken} +1/+1 counters on target land you control. It becomes a 0/0 Elemental creature with haste. It's still a land.`;
  return t.trim();
}

function runPlay(game, op, ask) {
  const player = playerById(game, op.playerId);
  const hit = findInPlayer(player, op.args.instanceId);
  if (!hit || !['hand', 'commandZone', 'graveyard', 'exile'].includes(hit.zone)) throw new GameError('That card is no longer available to play.');
  const card = hit.card, base = game.cardDefinitions[card.definitionId], force = !!op.args.force, free = !!op.args.free;

  let faceIndex = Number.isInteger(op.args.faceIndex) ? op.args.faceIndex : null;
  const faces = hit.zone === 'hand' || free ? playableFaces(base) : [null];
  if (hit.zone === 'hand' && !free && hasFuse(base)) faces.push(FUSE_FACE);   // Fuse: both halves
  if (faces.length > 1 && faceIndex === null) {
    faceIndex = ask('face', () => ({
      playerId: player.playerId, cancellable: !free, kind: 'choose-one', source: base.name, title: base.combinedName || base.name,
      prompt: 'This card has two faces. Choose the face to play.',
      options: faces.map(i => {
        const check = playCheck(game, player, card, i);
        const face = i === FUSE_FACE ? { name: `Both halves (fuse) — ${base.cardFaces.map(f => f.manaCost).join(' + ')}`, typeLine: base.cardFaces[0].typeLine } : base.cardFaces[i];
        return { id: i, label: face.name, sub: `${face.typeLine}${check.legal || free ? '' : ` — ${check.reasons[0]}`}`, definitionId: base.definitionId, faceIndex: i === FUSE_FACE ? null : i, disabled: !check.legal && !force && !free };
      })
    }));
  }
  const check = playCheck(game, player, card, faceIndex);
  const madness = typeof op.args.madnessCost === 'string' ? op.args.madnessCost : null;
  if (madness !== null) {
    // Madness: cast now from exile for its madness cost; timing is waived (it is cast while its trigger resolves).
    if (check.kind === 'land') throw new GameError('A land cannot be cast.');
  } else if (free) {
    // Cast without paying its mana cost (cascade, discover): only timing is waived, not targets.
    if (check.kind === 'land') throw new GameError('A land cannot be cast.');
  } else if (!check.legal && !force) throw new GameError(check.reasons[0] || 'That play is not legal right now.', check.reasons);
  let def = check.def;
  let activeFaceIndex = Number.isInteger(def?.faceIndex) ? def.faceIndex : null;

  if (check.kind === 'land') {
    const choices = askAsEnters(game, player, def, ask, def.name);
    const text = String(def.oracleText || '');
    const basic = isBasicLand(def);
    let entersTapped = basic ? false : entersBattlefieldTapped({ definition: def, battlefield: player.deck.battlefield, definitions: game.cardDefinitions });
    let lifeCost = 0;
    const life = text.match(/(?:enters(?: the battlefield)? tapped unless you pay|you may pay) (\d+) life/i);
    if (life && !/choose a basic land type\. Then you may pay/i.test(text) && /enters(?: the battlefield)? tapped|if you don['’]t, it enters(?: the battlefield)? tapped/i.test(text)) {
      const cost = Number(life[1]);
      const pay = ask('land:life', () => ({
        playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — as it enters`,
        prompt: `Pay ${cost} life to have it enter untapped, or let it enter tapped.`,
        options: [{ id: 'pay', label: `Pay ${cost} life — untapped`, disabled: player.life <= cost }, { id: 'tapped', label: 'Enter tapped' }]
      }));
      entersTapped = pay !== 'pay';
      lifeCost = pay === 'pay' ? cost : 0;
    }
    const fixed = [...new Set(tapManaAbilities(def).flatMap(a => a.options))];
    commit(game, {
      type: 'play-land', playerId: player.playerId, instanceId: card.instanceId, activeFaceIndex, entersTapped, lifeCost,
      basicManaColor: fixed.length === 1 ? fixed[0] : basicLandManaColor(def), asEntersChoices: choices,
      doesNotCountAsLandPlay: force && !check.legal,
      label: `${player.displayName} plays ${def.name}${entersTapped ? ' tapped' : ''}${lifeCost ? `, paying ${lifeCost} life` : ''}.`
    });
    return;
  }

  // How is it cast? (normal, flashback, evoke, face down …)
  const modes = madness !== null ? [{ id: 'madness', label: op.args.castLabel || 'Madness', cost: madness, legal: true }] : free ? [{ id: 'normal', label: 'Cast', cost: '', legal: true }] : (check.options || []).filter(o => o.legal || force);
  let mode = modes[0] || { id: 'normal', label: 'Cast', cost: def.manaCost || '' };
  if (modes.length > 1) {
    const pick = ask('castMode', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — how to cast`,
      prompt: 'Choose how to cast it.',
      options: modes.map(o => ({ id: o.id, label: `${o.label} ${o.fullCost || o.cost || ''}`.trim(), sub: o.legal ? (o.notes || []).join(', ') : (o.reasons || [])[0] || '' }))
    }));
    mode = modes.find(o => o.id === pick) || mode;
  }
  const faceDown = mode.faceDown || null;
  // Disturb: the back face is what is cast.
  if (mode.backFace) { def = faceDefinition(base, mode.backFace) || def; activeFaceIndex = mode.backFace; }

  // Extra costs: kicker, multikicker, buyback.
  const commander = card.zone === 'command' ? commanderEntryFor(player, card) : null;
  const tax = commander && game.rulesConfig?.commanderTax !== false ? Number(commander.commanderTax || 0) : 0;
  const extras = faceDown ? {} : extraCosts(def);
  const affordable = extra => free || force || modeAffordable(game, player, card, def, mode, { tax, extra });
  let extraCost = '', kickCount = 0, buyback = false;
  const kickedWith = [];   // b191B: which kickers were paid
  if (extras.kicker) {
    const kick = ask('kicker', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — kicker`,
      prompt: `Pay the kicker cost ${extras.kicker}?`,
      options: [{ id: 'kick', label: `Kick it (${extras.kicker} more)`, disabled: !affordable(extras.kicker) }, { id: 'no', label: 'Don’t kick' }]
    }));
    if (kick === 'kick') { extraCost += extras.kicker; kickCount = 1; kickedWith.push(extras.kicker); }
    if (extras.kicker2) {   // "Kicker {U} and/or {B}": each once
      const more = ask('kicker2', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — kicker`, prompt: `Pay the other kicker cost ${extras.kicker2} too?`, options: [{ id: 'kick', label: `Kick it (${extras.kicker2} more)`, disabled: !affordable(extraCost + extras.kicker2) }, { id: 'no', label: 'Don’t kick' }] }));
      if (more === 'kick') { extraCost += extras.kicker2; kickCount++; kickedWith.push(extras.kicker2); }
    }
  }
  if (extras.multikicker) {
    let max = 0;
    while (max < 10 && affordable(extras.multikicker.repeat(max + 1))) max++;
    kickCount = ask('multikicker', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — multikicker`, prompt: `Pay ${extras.multikicker} any number of times.`, min: 0, max: force ? 10 : max }));
    extraCost += extras.multikicker.repeat(kickCount);
  }
  if (extras.buyback) {
    const buy = ask('buyback', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — buyback`,
      prompt: `Pay buyback ${extras.buyback}? It returns to your hand as it resolves.`,
      options: [{ id: 'buy', label: `Buyback (${extras.buyback} more)`, disabled: !affordable(extraCost + extras.buyback) }, { id: 'no', label: 'No buyback' }]
    }));
    if (buy === 'buy') { extraCost += extras.buyback; buyback = true; }
  }

  // Replicate: pay it any number of times; a copy for each time (a cast trigger, below).
  let replicateCount = 0, offspring = false, squadCount = 0, casualtyId = null, bargainId = null;
  if (extras.replicate) {
    let max = 0;
    while (max < 10 && affordable(extraCost + extras.replicate.repeat(max + 1))) max++;
    replicateCount = ask('replicate', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — replicate`, prompt: `Pay the replicate cost ${extras.replicate} any number of times; the spell is copied that many times.`, min: 0, max: force ? 10 : max }));
    extraCost += extras.replicate.repeat(replicateCount);
  }
  if (extras.squad) {
    let max = 0;
    while (max < 10 && affordable(extraCost + extras.squad.repeat(max + 1))) max++;
    squadCount = ask('squad', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — squad`, prompt: `Pay the squad cost ${extras.squad} any number of times; it enters with that many token copies.`, min: 0, max: force ? 10 : max }));
    extraCost += extras.squad.repeat(squadCount);
  }
  if (extras.offspring) {
    const pay = ask('offspring', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — offspring`,
      prompt: `Pay the offspring cost ${extras.offspring}? When it enters, you create a 1/1 token copy of it.`,
      options: [{ id: 'pay', label: `Offspring (${extras.offspring} more)`, disabled: !affordable(extraCost + extras.offspring) }, { id: 'no', label: 'No offspring' }]
    }));
    if (pay === 'pay') { extraCost += extras.offspring; offspring = true; }
  }
  if (extras.casualty || extras.bargain) {
    // Casualty N: sacrifice a creature with power N or greater to copy the spell. Bargain: sacrifice an artifact, enchantment or token.
    const n = extras.casualty === 'X' ? 0 : Number(extras.casualty || 0);
    const rows = player.deck.battlefield.filter(c => extras.casualty ? /\bCreature\b/.test(defOf(game, c)?.typeLine || '') && effectivePower(c, defOf(game, c), game) >= n : (extras.bargainArtifact ? /\bArtifact\b/.test(defOf(game, c)?.typeLine || '') /* b198B: Voltage Surge */ : c.token || /\b(?:Artifact|Enchantment)\b/.test(defOf(game, c)?.typeLine || '')))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Permanent', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (rows.length) {
      const pick = ask(extras.casualty ? 'casualty' : 'bargain', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — ${extras.casualty ? `casualty ${extras.casualty}` : extras.bargainArtifact ? 'additional cost' : 'bargain'}`,
        prompt: extras.casualty ? `You may sacrifice a creature with power ${n} or greater; if you do, the spell is copied.` : extras.bargainArtifact ? 'You may sacrifice an artifact as an additional cost.' /* b198B */ : 'You may sacrifice an artifact, enchantment or token to bargain.',
        options: [{ id: 'none', label: extras.casualty ? 'No casualty' : extras.bargainArtifact ? 'Sacrifice nothing' : 'Don’t bargain' }, ...rows] }));
      if (pick && pick !== 'none') { if (extras.casualty) casualtyId = pick; else bargainId = pick; }
    }
  }

  // Conspire (build 110): as you cast it, you may tap two untapped creatures you control that share a color with it; if you do, copy it.
  let conspireIds = null;
  if (extras.conspire && !faceDown) {
    const cols = def.colors || [];
    const rows = (player.deck.battlefield || []).filter(c => !c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || '') && (defOf(game, c)?.colors || []).some(x => cols.includes(x)))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (rows.length >= 2) {
      const picked = ask('conspire', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — conspire`, prompt: 'You may tap two untapped creatures you control that share a color with this spell; if you do, copy it. Choose two, or none.', options: rows, min: 0, max: 2 }));
      if (Array.isArray(picked) && picked.length === 2) conspireIds = picked;
    }
  }
  // b176A: Teamwork N (optional additional cost): tap any number of untapped creatures you control with total power N or more.
  let teamworkIds = null;
  if (extras.teamwork && !faceDown) {
    const need = Number(extras.teamwork);
    const rows = (player.deck.battlefield || []).filter(c => !c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))
      .map(c => ({ id: c.instanceId, label: `${defOf(game, c)?.name || 'Creature'} (power ${effectivePower(c, defOf(game, c), game)})`, sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId, power: effectivePower(c, defOf(game, c), game) }));
    if (rows.reduce((n, r) => n + Math.max(0, r.power), 0) >= need) {
      const picked = [].concat(ask('teamwork', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — teamwork ${need}`, prompt: `You may tap any number of untapped creatures you control with total power ${need} or more as an additional cost. Choose them, or none.`, options: rows, min: 0, max: rows.length })) || []);
      const chosen = rows.filter(r => picked.includes(r.id));
      if (chosen.length && chosen.reduce((n, r) => n + Math.max(0, r.power), 0) >= need) teamworkIds = chosen.map(r => r.id);
    }
  }
  // Gift: the caster may promise an opponent a gift as they cast it; the opponent gets it before the spell's other effects.
  const gift = faceDown ? null : giftSpec(def);
  let giftTo = null;
  if (gift) {
    const opps = (game.players || []).filter(q => !q.eliminated && q.playerId !== player.playerId);
    const pick = opps.length ? ask('gift', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — gift ${gift.what}`,
      prompt: `Promise an opponent a gift (${gift.what})? They get it before the spell's other effects.`,
      options: [{ id: 'none', label: 'No gift' }, ...opps.map(q => ({ id: q.playerId, label: `Promise ${gift.what} to ${q.displayName}`, playerId: q.playerId }))]
    })) : 'none';
    giftTo = pick && pick !== 'none' ? pick : null;
  }

  // "As an additional cost to cast this spell, sacrifice a creature / discard a card / pay X life."
  const addCost = faceDown ? null : additionalCost(def);
  let altPayOps = [], altPayX = null, sacrificeForCost = null, lifeForCost = 0, addDiscard = null, exileFromHandForCost = null, costChosenPower = null, totalPowerB187C = null, sacCountB210A = null, tappedB217A = null /* b217A */, revealedB191B = null, revealedPowerB211C = null;
  // Force of Will / Force of Negation: exile a blue card from your hand instead of paying mana.
  if (mode.exileColor) {
    const rows = player.deck.hand.filter(c => c.instanceId !== card.instanceId && (defOf(game, c)?.colors || []).includes(mode.exileColor))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need another blue card in your hand to exile.');
    if (rows.length) exileFromHandForCost = ask('cost:exile-blue', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} — alternative cost`, prompt: `Exile a blue card from your hand${mode.lifeCost ? ` and pay ${mode.lifeCost} life` : ''} instead of paying its mana cost.`, options: rows }));
    lifeForCost += Number(mode.lifeCost || 0);
  }
  // Casualty / bargain sacrifice (an optional additional cost) uses the same sacrifice as other costs.
  if (!sacrificeForCost && (casualtyId || bargainId)) sacrificeForCost = casualtyId || bargainId;
  else if (casualtyId || bargainId) { casualtyId = null; bargainId = null; }
  let emergeReduction = 0, emergeToughnessB198A = null;   // b198A: Adipose Offspring
  if (mode.emerge) {
    const rows = player.deck.battlefield.filter(c => /\bCreature\b/i.test(defOf(game, c)?.typeLine || ''))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: `mana value ${Number(defOf(game, c)?.manaValue ?? defOf(game, c)?.cmc ?? 0)}`, instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need a creature to sacrifice for emerge.');
    if (rows.length) {
      sacrificeForCost = ask('cost:emerge', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — emerge`, prompt: `Sacrifice a creature; the emerge cost ${mode.emerge} is reduced by its mana value.`, options: rows }));
      const sac = player.deck.battlefield.find(c => c.instanceId === sacrificeForCost);
      emergeReduction = Number(defOf(game, sac)?.manaValue ?? defOf(game, sac)?.cmc ?? 0);
      if (sac) emergeToughnessB198A = Number(effectiveToughness(sac, defOf(game, sac), game)) || 0;   // b198A
    }
  }
  if (mode.payLifeB213C) lifeForCost += Number(mode.payLifeB213C);   // b213C: Inside Information
  if (mode.altLife) lifeForCost += Number(mode.altLife);
  let beamB190B = null;
  if (mode.returnCreature) {   // b190B: Beam me up, a creature you control is returned to its owner's hand
    const rows = (player.deck.battlefield || []).filter(c => !c.phasedOut && (!mode.tappedOnly || c.tapped) /* b204B: web-slinging */ && /\bCreature\b/.test(defOf(game, c)?.typeLine || '')).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need a creature you control to return to its owner\u2019s hand.');
    if (rows.length) beamB190B = ask('cost:beam', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 ${mode.tappedOnly ? 'web-slinging' : 'beam me up'}`, prompt: mode.tappedOnly ? 'Return a tapped creature you control to its owner\u2019s hand.' : 'Return a creature you control to its owner\u2019s hand.', options: rows }));
  }
  if (mode.altPay) { const r = altPayChoose(game, player, card, mode.altPay, ask, def.name); altPayOps = r.ops; if (r.X != null) altPayX = r.X; }
  if (mode.sacCreatureB207A) {   // b207A: Cabal Therapy's "Flashback—Sacrifice a creature."
    const rows = (player.deck.battlefield || []).filter(c => !c.phasedOut && /\bCreature\b/.test(defOf(game, c)?.typeLine || '')).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need a creature you control to sacrifice.');
    if (rows.length) altPayOps.push({ op: 'sacrifice', id: ask('cost:flashback-sacrifice', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 flashback`, prompt: 'Sacrifice a creature.', options: rows })) });
  }
  if (mode.altSacrifice) {
    const words = mode.altSacrifice.split(/\s+/);
    const fits = c => { const d = defOf(game, c), t = String(d?.typeLine || '').toLowerCase(); return words.every(w => w === 'nontoken' ? !c.token : w === 'token' ? !!c.token : /^(white|blue|black|red|green)$/.test(w) ? (d?.colors || []).includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[w]) : w === 'permanent' || t.includes(w)); };
    const rows = player.deck.battlefield.filter(fits).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Permanent', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError(`You need a ${mode.altSacrifice} to sacrifice.`);
    if (rows.length) sacrificeForCost = ask('cost:alt-sacrifice', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — alternative cost`, prompt: `Sacrifice a ${mode.altSacrifice} instead of paying its mana cost.`, options: rows }));
  }
  if (addCost?.kind === 'discard-x') {
    const rows = player.deck.hand.filter(c => c.instanceId !== card.instanceId)
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    const n = rows.length ? Number(ask('cost:discard-x-n', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — discard X cards`, prompt: 'Choose X: you discard that many cards as you cast it.', min: 0, max: rows.length }))) : 0;
    const picked = n > 0 ? (n === rows.length ? rows.map(r => r.id) : addCost.random ? rows.map(r => ({ r, k: Math.random() })).sort((a, b) => a.k - b.k).slice(0, n).map(x => x.r.id) :   // b117B: "at random" (Devastating Dreams)
       [].concat(ask('cost:discard-x', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-many', source: def.name, title: `${def.name} — additional cost`, prompt: `Discard ${n} card${n === 1 ? '' : 's'}.`, options: rows, min: n, max: n })))) : [];
    for (const id of picked) altPayOps.push({ op: 'discard', id });
    altPayX = n;
  } else if (addCost?.kind === 'sacrifice') {
    const rows = player.deck.battlefield.filter(c => addCost.filters.some(f => costTypeFitsB206A(defOf(game, c)?.typeLine, f) /* b206A */))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Permanent', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError(`You need a ${addCost.filters.join(' or ')} to sacrifice.`);
    if (rows.length) sacrificeForCost = ask('cost:sacrifice', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — additional cost`, prompt: `${addCost.label} to cast it.`, options: rows }));
  } else if (addCost?.kind === 'sacrifice-all') {   // b187C: Soulblast (their total power, counted before any of them leaves)
    const all = player.deck.battlefield.filter(c => /\bCreature\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0]));
    totalPowerB187C = Math.max(0, all.reduce((n, c) => n + effectivePower(c, defOf(game, c), game), 0));
    for (const c of all) altPayOps.push({ op: 'sacrifice', id: c.instanceId });
  } else if (addCost?.kind === 'tap-creature') {   // b217A: Swallow Whole
    const rows = player.deck.battlefield.filter(c => !c.tapped && /\bCreature\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0])).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need an untapped creature to tap.');
    if (rows.length) {
      tappedB217A = ask('cost:tap-creature', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: 'Tap an untapped creature you control.', options: rows }));
      altPayOps.push({ op: 'tap', id: tappedB217A });
    }
  } else if (addCost?.kind === 'sacrifice-any') {   // b210A: Vicious Betrayal (how many, for "for each creature sacrificed this way")
    const subB215B = addCost.subtype;   // b215B: Devouring Greed (any number of Spirits)
    const rows = player.deck.battlefield.filter(c => (subB215B ? new RegExp(`\\b${subB215B}\\b`).test(String(defOf(game, c)?.typeLine || '').split('\u2014').slice(1).join(' ')) || /\bchangeling\b/i.test(String(defOf(game, c)?.oracleText || '')) : /\bCreature\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0]))).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', instanceId: c.instanceId, definitionId: c.definitionId }));
    const picked = rows.length ? [].concat(ask('cost:sacrifice-any', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — additional cost`, prompt: `Sacrifice any number of ${subB215B ? `${subB215B}s` : 'creatures'} to cast it.`, options: rows, min: 0, max: rows.length }))).filter(Boolean) : [];
    sacCountB210A = picked.length;
    if (!subB215B) totalPowerB187C = Math.max(0, player.deck.battlefield.filter(c => picked.includes(c.instanceId)).reduce((n, c) => n + effectivePower(c, defOf(game, c), game), 0));   // b217A: Corpse Cobble (their power before they leave)
    for (const id of picked) altPayOps.push({ op: 'sacrifice', id });
  } else if (addCost?.kind === 'exile-gy-b215B') {   // b215B: Draconic Intervention (X is the exiled card's mana value)
    const rows = (player.deck.graveyard || []).filter(c => c.instanceId !== card.instanceId && /\b(?:Instant|Sorcery)\b/.test(defOf(game, c)?.typeLine || ''));
    if (!rows.length && !force) throw new GameError('You need an instant or sorcery card in your graveyard to exile.');
    if (rows.length) {
      const picked = ask('cost:exile-gy', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — additional cost`, prompt: 'Exile an instant or sorcery card from your graveyard.', options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', instanceId: c.instanceId, definitionId: c.definitionId })) }));
      const row = rows.find(c => c.instanceId === picked) || rows[0];
      altPayX = Number(defOf(game, row)?.manaValue ?? defOf(game, row)?.cmc ?? 0);
      altPayOps.push({ op: 'exile', id: row.instanceId });
    }
  } else if (addCost?.kind === 'choose-power') {
    // The creature chosen (or the creature card revealed) stays where it is; its power is what the spell uses.
    const rows = choosePowerRows(game, player, card, addCost);
    if (!rows.length && !force) throw new GameError('You need a creature you control or a creature card to choose.');
    if (rows.length) {
      const picked = ask('cost:choose-power', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — additional cost`, prompt: `${addCost.label}.`, options: rows.map(r => ({ id: r.card.instanceId, label: defOf(game, r.card)?.name || 'Creature', sub: `${r.zone === 'battlefield' ? 'You control it' : r.zone === 'hand' ? 'Reveal it from your hand' : 'Warped, in exile'} · power ${r.zone === 'battlefield' ? effectivePower(r.card, defOf(game, r.card), game) : (Number(defOf(game, r.card)?.power) || 0)}`, instanceId: r.card.instanceId, definitionId: r.card.definitionId })) }));
      const row = rows.find(r => r.card.instanceId === picked);
      if (row) {
        costChosenPower = Math.max(0, row.zone === 'battlefield' ? effectivePower(row.card, defOf(game, row.card), game) : (Number(defOf(game, row.card)?.power) || 0));
        if (row.zone === 'hand') log(game, `${player.displayName} reveals ${defOf(game, row.card)?.name || 'a creature card'} from their hand.`, { type: 'cast' });
      }
    }
  } else if (addCost?.kind === 'reveal-creature') {   // b191B: Living Destiny. The card stays in hand; its mana value is what the spell uses.
    const rows = player.deck.hand.filter(c => c.instanceId !== card.instanceId && /\bCreature\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0]) && (!addCost.colorless || !(defOf(game, c)?.colors || []).length) /* b193A */);
    if (!rows.length && !force) throw new GameError('You need a creature card in your hand to reveal.');
    if (rows.length) {
      const picked = ask('cost:reveal-creature', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: `${addCost.label}.`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: `Mana value ${Number(defOf(game, c)?.manaValue ?? defOf(game, c)?.cmc ?? 0)}`, instanceId: c.instanceId, definitionId: c.definitionId })) }));
      const row = rows.find(c => c.instanceId === picked);
      if (row) { revealedPowerB211C = Number(defOf(game, row)?.power) || 0; revealedB191B = Number(defOf(game, row)?.manaValue ?? defOf(game, row)?.cmc ?? 0); log(game, `${player.displayName} reveals ${defOf(game, row)?.name || 'a creature card'} from their hand.`, { type: 'cast' }); }
    }
  } else if (addCost?.kind === 'discard') {
    const rows = player.deck.hand.filter(c => c.instanceId !== card.instanceId)
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError('You need another card in hand to discard.');
    if (rows.length) addDiscard = ask('cost:extra-discard', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} — additional cost`, prompt: 'Discard a card to cast it.', options: rows }));
  } else if (addCost?.kind === 'life-x') {
    lifeForCost = ask('cost:life-x', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — pay X life`, prompt: 'Choose X: you pay that much life.', min: 0, max: Math.max(0, Number(player.life || 0)) }));
  }

  // b207B: "you may blight N" as an additional cost (Cinder Strike, Pyrrhic Strike), chosen now because the modes depend on it.
  const blightB207B = faceDown ? null : askBlightB207B(game, player, card, def, ask);
  if (blightB207B) altPayOps.push({ op: 'blight', id: blightB207B.id, amount: blightB207B.amount });

  // The card as cast: face down it is a vanilla 2/2; kicker and overload change what it does.
  const castDef = faceDown ? faceDownDefinition(faceDown) : { ...def, oracleText: castText(def.oracleText, { kicked: kickCount > 0, overload: mode.id === 'overload', cleave: mode.id === 'cleave', gift: !!giftTo, bargained: !!bargainId, teamwork: !!teamworkIds, surged: mode.id === 'surge', altPaid: mode.id, awaken: mode.id === 'awaken' ? Number(mode.awaken || 0) : 0 }) };
  const permanent = !isInstantOrSorcery(castDef);
  const asEnters = permanent && !faceDown ? askAsEnters(game, player, def, ask, def.name) : null;
  const tag = [kickCount > 1 ? `kicked ×${kickCount}` : kickCount ? 'kicked' : '', giftTo ? `gift promised to ${playerById(game, giftTo)?.displayName || 'an opponent'}` : '', mode.id !== 'normal' && !faceDown ? mode.label.toLowerCase() : ''].filter(Boolean).join(', ');
  let compiled = { effects: [], requirements: [] }, guided = null, search = null, optional = false;
  if (!permanent) {
    const title = `${def.name}${tag ? ` (${tag})` : ''} — resolve by hand`;
    const support = spellSupport(castDef);
    if (support.kind === 'modal' && support.modal) {
      const modal = support.modal, count = modal.repeat ? modal.count : Math.min(modal.count, modal.modes.length);
      // "one or more" (Farewell): any number; "choose both" with a commander (Jeska's Will, Akroma's Will).
      const both = (modal.commanderBoth && controlsACommander(game, player)) || (!!modal.bothCond && checkCondition(game, player.playerId, modal.bothCond, {}) === true /* b157C: Soul Transfer, See Double */);
      const min = modal.bothIfPaidB207B && blightB207B ? 2 : count;   // b207B: Pyrrhic Strike
      let max = modal.bothIfPaidB207B && blightB207B ? 2 : modal.oneOrMore ? modal.modes.length : both ? Math.min(2, modal.modes.length) : count;
      if (modal.moreCondB213C && checkCondition(game, player.playerId, modal.moreCondB213C, {}) === true) max = modal.modes.length;   // b213C: Let's Play a Game
      // Entwine: pay the entwine cost to choose all modes.
      let entwined = false;
      if (extras.entwine && !modal.repeat) {
        const pay = ask('entwine', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — entwine`, prompt: `Pay the entwine cost ${extras.entwine} to choose all modes?`,
          options: [{ id: 'pay', label: `Entwine (${extras.entwine} more) — all modes`, disabled: !affordable(extraCost + extras.entwine) }, { id: 'no', label: 'Choose modes as usual' }] }));
        if (pay === 'pay') { entwined = true; extraCost += extras.entwine; }
      }
      // Escalate: each mode beyond the first costs the escalate cost; at most as many as can be paid.
      if (extras.escalate && modal.oneOrMore && !force) { let k = 1; while (k < modal.modes.length && affordable(extraCost + extras.escalate.repeat(k))) k++; max = Math.min(max, k); }
      const picked = entwined ? modal.modes.map((_, i) => i) : modal.repeat ? Array.from({ length: count }, (_, i) => ask(`modes:${i}`, () => ({
        playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — mode ${i + 1} of ${count}`,
        prompt: 'Choose a mode. You may choose the same mode more than once.', options: modal.modes.map((text, j) => ({ id: j, label: text }))
      }))) : ask('modes', () => ({
        playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — choose ${max > min ? `${min} or more` : count}`,
        prompt: modal.oneOrMore ? 'Choose one or more modes.' : both ? (/Wizard/.test(modal.bothCond || '') ? 'You control a Wizard: choose one or two modes.' /* b192A */ : 'You control a commander: choose one mode, or both.') : `Choose ${plural(count, 'mode')}.`, min, max,
        options: modal.modes.map((text, i) => ({ id: i, label: text }))
      }));
      if (extras.escalate && picked.length > 1) extraCost += extras.escalate.repeat(picked.length - 1);
      // Spree: each chosen mode adds its own cost.
      if (modal.spreeCosts) for (const i of picked) extraCost += modal.spreeCosts[i] || '';
      if ((extras.escalate || modal.spreeCosts) && !affordable(extraCost)) throw new GameError('You can’t pay for all of those modes.');
      // The same mode twice gets its own targets each time.
      let chosen = picked.map((i, n) => { const c = modal.compiledModes[i]; if (!modal.repeat || !c) return c; let json = JSON.stringify(c); for (const r of c.requirements || []) json = json.split(`"${r.bind}"`).join(`"${r.bind}_m${n}"`); return JSON.parse(json); });
      // b157A: two chosen modes that each make a "target0" / "grave0" must not share one answer (Kolaghan's Command: destroy target artifact + 2 damage to any target): a later mode's clashing bind is renamed.
      if (!modal.repeat && picked.length > 1) { const seen = new Set(); chosen = chosen.map((c, n) => { if (!c) return c; let json = JSON.stringify(c); const mine = []; for (const r of c.requirements || []) { if (!r.bind) continue; if (seen.has(r.bind) && r.bind !== 'X') { json = json.split(`"${r.bind}"`).join(`"${r.bind}_m${n}"`); mine.push(`${r.bind}_m${n}`); } else mine.push(r.bind); } for (const b of mine) seen.add(b); return JSON.parse(json); }); }
      if (chosen.some(x => !x?.supported)) guided = guidedSpec(title, picked.map(i => modal.modes[i]).join('\n'), chosen.flatMap(x => x?.unsupported || []));
      else {
        compiled = { effects: chosen.flatMap(x => x.effects), requirements: chosen.flatMap(x => x.requirements) };
        // Phase 14 batch 26 review: entwined Tooth and Nail: a later mode's "from your hand" choice also offers the cards an earlier
        // mode searches for into your hand (they are in hand by the time that effect applies).
        let found = null;
        compiled.requirements = compiled.requirements.map(r => { if (r.kind === 'b110-search-many' && r.spec?.dest === 'hand') { found = r.bind; return r; } return r.kind === 'hand-card' && found ? { ...r, plusSearchBind: found } : r; });
      }
    } else if (support.kind === 'search-spell') {
      search = librarySearchSpec(castDef.oracleText);
      if (!search) guided = guidedSpec(title, castDef.oracleText, [castDef.oracleText]);
    } else if (support.compiled?.supported) {
      compiled = support.compiled;
    } else if (support.kind === 'effect') {
      const again = compileFor(castDef.oracleText, def.name);
      if (again.compiled.supported) { compiled = again.compiled; optional = again.optional; }
      else guided = guidedSpec(title, castDef.oracleText, support.reasons);
    } else {
      guided = guidedSpec(title, castDef.oracleText, support.reasons);
    }
  }

  const splicedB201B = [];   // b201B
  // Splice onto Arcane: reveal Arcane-splice cards from hand and pay their splice costs; their effects are added to this spell.
  // b215A: "Splice onto instant or sorcery" (Fell Beast's Shriek) was never offered.
  const arcaneB215A = /\bArcane\b/.test(castDef.typeLine || '');
  if (!permanent && !guided && (arcaneB215A || /\b(?:Instant|Sorcery)\b/.test(castDef.typeLine || '')) && card.zone === 'hand') {
    const splicers = player.deck.hand.filter(c => c.instanceId !== card.instanceId).map(c => ({ c, m: String(defOf(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '').match(arcaneB215A ? /(?:^|\n)\s*Splice onto (?:Arcane|instant or sorcery) ((?:\{[^}]+\})+)/i : /(?:^|\n)\s*Splice onto instant or sorcery ((?:\{[^}]+\})+)/i) })).filter(x => x.m);
    if (splicers.length) {
      const picked = [].concat(ask('splice', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — splice`, prompt: 'Reveal any number of cards with splice and pay their splice costs; their effects are added to this spell.',
        options: splicers.map(x => ({ id: x.c.instanceId, label: `${defOf(game, x.c)?.name} (${x.m[1]})`, sub: defOf(game, x.c)?.typeLine || '', instanceId: x.c.instanceId, definitionId: x.c.definitionId })), min: 0, max: splicers.length })) || []);
      for (const [n, id] of picked.entries()) {
        const x = splicers.find(y => y.c.instanceId === id);
        if (!x) continue;
        splicedB201B.push(defOf(game, x.c)?.name);   // b201B: Minamo's Meddling
        extraCost += x.m[1];
        const sp = compileFor(castText(defOf(game, x.c)?.oracleText || ''), defOf(game, x.c)?.name).compiled;
        if (!sp.supported) { guided = guidedSpec(`${def.name} — resolve by hand`, `${castDef.oracleText}\n${castText(defOf(game, x.c)?.oracleText || '')}`, sp.unsupported); break; }
        let json = JSON.stringify(sp);
        for (const r of sp.requirements || []) json = json.split(`"${r.bind}"`).join(`"${r.bind}_splice${n}"`);
        const renamed = JSON.parse(json);
        compiled = { ...compiled, effects: [...(compiled.effects || []), ...renamed.effects], requirements: [...(compiled.requirements || []), ...renamed.requirements] };
      }
      if (picked.length && !affordable(extraCost)) throw new GameError('You can’t pay all of those splice costs.');
    }
  }
  if (def.name === "Avacyn's Judgment" && mode.id !== 'madness') altPayX = 2;   // b214A: 2 damage, unless the madness cost (with its own X) was paid
  const bindings = addCost?.kind === 'life-x' ? { X: lifeForCost } : altPayX != null ? { X: altPayX } : {};
  if (blightB207B) bindings.blightedB207B = true;
  if (splicedB201B.length) bindings.splicedB201B = splicedB201B;   // b201B
  // Addendum: "If you cast this spell during your main phase" (checked as it resolves).
  if (game.activePlayerId === player.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase)) bindings.castInMain = true;
  if (giftTo) {
    // The promised gift comes first, done by the opponent who was promised it.
    bindings.giftPlayer = giftTo;
    const g = compileFor(gift.text, def.name).compiled;
    if (!permanent && !guided && g.supported) compiled = { ...compiled, effects: [...g.effects.map(e => ({ ...e, forPlayerBind: 'giftPlayer' })), { kind: 'b125C-gift-given' } /* b125C: "Whenever you give a gift" (Jolly Gerbils) */, ...(compiled.effects || [])] };
    else if (guided) guided.oracleText = `Gift (${playerById(game, giftTo)?.displayName || 'opponent'}): ${gift.text}\n${guided.oracleText}`;
  }
  const printed = parseManaCost((mode.id === 'foretell' || mode.id === 'madness' /* b204B: From Under the Floorboards */) && /\{X\}/.test(mode.cost || '') ? mode.cost : def.manaCost || '');   // b183C: a foretell cost with {X} of its own (Starnheim Unleashed)
  let xExtra = 0;
  const marchB206C = faceDown || free ? [] : marchExileB206C(game, player, card, def, ask);   // b206C: March of … additional cost
  const lessB206C = faceDown || free ? 0 : targetLessMaxB206C(game, def);   // b206C
  if (printed.X && !faceDown && !free && ['normal', 'adventure', 'foretell', 'b204B-flashx'].concat(/\{X\}/.test(mode.cost || '') ? ['madness'] : []).includes(mode.id)) {
    const avail = playerManaAvailability(player, game);
    const pool = ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + Number(avail[c] || 0), 0) + (avail.__flex || []).length;
    bindings.X = ask('x', () => ({ playerId: player.playerId, cancellable: true, kind: 'number', source: def.name, title: `${def.name} — choose X`, prompt: 'Choose the value of X.', min: /\bX can['’]t be 0\b/i.test(String(def.oracleText || '')) ? 1 : 0 /* b203A: Mind Grind */, max: Math.min(mode.maxX ?? 99, force ? 99 : Math.max(0, Math.floor((pool + 2 * marchB206C.length + lessB206C) / printed.X))) /* b204B: maxX; b206C: reductions */ }));
    xExtra = bindings.X * printed.X;
  } else if (printed.X && free) bindings.X = 0;
  const { cast, resolve } = splitRequirements((compiled.requirements || []).filter(r => !(r.kind === 'number' && r.bind === 'X' && (printed.X || altPayX != null))));
  const guidedPicks = guided ? guidedTargets(game, player, castDef, guided.oracleText || castDef.oracleText, bindings, ask) : [];
  if (guided) guided.targets = guidedPicks;
  try {
    if (def.name === 'Delirium' && game.activePlayerId !== player.playerId) bindings.eventPlayer = game.activePlayerId;   // b214B: "that player" is whose turn it is
    gatherRequirements(game, { player, sourceName: def.name, source: sourceOf(castDef, player.playerId), cancellable: true }, cast, bindings, ask, 'cast');
  } catch (error) {
    if (error instanceof NoLegalChoice) throw new GameError(error.message);
    throw error;
  }

  // Auras choose what they enchant as they are cast.
  let attachTo = null;
  const enchant = permanent && !faceDown ? (mode.id === 'bestow' ? 'creature' : enchantTarget(def)) : null;   // bestow: an Aura with enchant creature
  let reanimate = false;
  if (enchant && /^(?:player|opponent)$/.test(enchant)) {
    // Curses and other player Auras: enchant a player (an opponent for "Enchant opponent").
    const rows = (game.players || []).filter(q => !q.eliminated && (enchant === 'player' || q.playerId !== player.playerId)).map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId }));
    if (!rows.length && !force) throw new GameError(`There is no ${enchant} to enchant.`);
    if (rows.length) attachTo = ask('enchant', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', targeting: true, source: def.name, title: `${def.name} — enchant ${enchant}`, prompt: `Choose the ${enchant} to enchant.`, options: rows }));
  } else if (enchant && /card in (?:a|your|an opponent'?s) graveyard/.test(enchant)) {
    // Animate Dead, Necromancy: enchant a creature card in a graveyard; it returns to the battlefield as the Aura enters.
    const rows = candidatesFor(game, { kind: 'graveyard-target', scope: `target ${enchant.replace(/ in (?:a|an opponent'?s) graveyard/, '')}${/your/.test(enchant) ? '' : ''}` }, player)
      .filter(r => /your/.test(enchant) ? (player.deck.graveyard || []).some(c => c.instanceId === r.id) : true);
    if (!rows.length && !force) throw new GameError(`There is no ${enchant} to enchant.`);
    if (rows.length) { attachTo = ask('enchant', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', targeting: true, source: def.name, title: `${def.name} — enchant ${enchant}`, prompt: `Choose the ${enchant} to enchant.`, options: rows })); reanimate = true; }
  } else if (enchant) {
    const rows = candidatesFor(game, { kind: 'target', scope: `target ${enchant}` }, player);
    if (!rows.length && !force) throw new GameError(`There is no ${enchant} to enchant.`);
    if (rows.length) attachTo = ask('enchant', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', targeting: true, source: def.name, title: `${def.name} — enchant ${enchant}`, prompt: `Choose the ${enchant} to enchant.`, options: rows }));
  }

  // Mutate: target non-Human creature you own; over or under it.
  let mutateOnto = null, mutateUnder = false;
  if (mode.id === 'mutate') {
    const rows = candidatesFor(game, { kind: 'target', scope: 'target creature you control' }, player).filter(r => { const c = player.deck.battlefield.find(x => x.instanceId === r.id); return c && c.ownerId === player.playerId && !/\bHuman\b/.test(defOf(game, c)?.typeLine || ''); });
    if (!rows.length && !force) throw new GameError('You need a non-Human creature you own to mutate onto.');
    mutateOnto = ask('mutate', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', targeting: true, source: def.name, title: `${def.name} — mutate`, prompt: 'Choose a non-Human creature you own to mutate onto.', options: rows }));
    mutateUnder = ask('mutate:position', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — mutate`, prompt: 'Put it on top (it uses this card\u2019s name and power/toughness) or underneath?', options: [{ id: 'over', label: 'On top' }, { id: 'under', label: 'Underneath' }] })) === 'under';
  }
  // Strive: "This spell costs {1}{U} more to cast for each target beyond the first."
  const strive = String(def.oracleText || '').match(/(?:Strive — |(?:^|\n))This spell costs ((?:\{[^}]+\})+) more to cast for each target beyond the first/i);   // b194C: also without the word Strive (Officious Interrogation)
  if (strive && !free) {
    const chosen = new Set(cast.filter(r => ['target', 'multi-target', 'player'].includes(r.kind)).flatMap(r => [].concat(bindings[r.bind] || [])).filter(Boolean));
    if (chosen.size > 1) extraCost += strive[1].repeat(chosen.size - 1);
    if (chosen.size > 1 && !affordable(extraCost)) throw new GameError(`You can't pay ${strive[1]} for each target beyond the first.`);
  }
  // b199A: "costs 3 life more for each target" (Phyrexian Purge) and "spells that target it cost {2} more" (Kaervek's Torch).
  {
    const picked = [...new Set(cast.filter(r => ['target', 'multi-target', 'stack-target'].includes(r.kind)).flatMap(r => [].concat(bindings[r.bind] || [])).filter(Boolean))];
    const life = lifePerTargetB199A(def.oracleText, picked.length), tax199 = stackTaxB199A(game, picked);
    if (life) { lifeForCost += life; if (!force && Number(player.life || 0) < lifeForCost) throw new GameError(`You can't pay ${life} life for those targets.`); }
    if (tax199) { extraCost += tax199; if (!force && !affordable(extraCost)) throw new GameError(`You can't pay ${tax199} more to target that spell.`); }
  }
  // Ward: targeting an opponent's permanent with ward costs extra, or the spell is countered.
  let wardCountered = false;
  for (const [i, w] of wardCosts(game, player, [...Object.values(bindings), attachTo]).entries()) {
    const what = w.cost || `${w.life} life`;
    const pay = ask(`ward:${i}`, () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${w.name} has ward ${what}`,
      prompt: `Pay ${what} more, or ${def.name} will be countered.`,
      options: [{ id: 'pay', label: `Pay ward ${what}`, disabled: !free && !force && (w.cost ? !modeAffordable(game, player, card, def, mode, { tax, extra: extraCost + w.cost }) : Number(player.life || 0) <= lifeForCost + Number(w.life || 0)) }, { id: 'no', label: 'Don\u2019t pay (it is countered)' }]
    }));
    if (pay === 'pay') { if (w.cost) extraCost += w.cost; else lifeForCost += Number(w.life || 0); } else wardCountered = true;
  }

  // Pay: the cost for this way of casting, then escape and delve exile graveyard cards.
  const priced = free ? { cost: extraCost, convoke: [], delve: 0, notes: [] } : modeCost(game, player, card, def, mode.emerge ? { ...mode, cost: adjustGeneric(mode.emerge, -emergeReduction) } : mode, { tax, extra: extraCost });
  const xColorSpell = xExtra ? xColorB203A(def.oracleText) : null;   // b203A: "Spend only black mana on X."
  const offB206C = 2 * marchB206C.length + (lessB206C ? targetLessB206C(game, def, bindings) : 0);   // b206C
  altPayOps.push(...marchB206C.map(id => ({ op: 'exile', id })));   // b206C
  let cost = adjustGeneric(priced.cost, (xColorSpell ? 0 : xExtra) - offB206C) + (xColorSpell ? `{${xColorSpell}}`.repeat(xExtra) : '');
  const available = playerManaAvailability(player, game);
  available.__flex = available.__flex.filter(x => x.instanceId !== card.instanceId);
  available.__flex.push(...priced.convoke.filter(x => !available.__flex.some(y => y.instanceId === x.instanceId)));
  // Harmonize (Tarkir: Dragonstorm): you may tap an untapped creature you control to reduce the cost by its power.
  let harmonizeTap = null;
  if (mode.id === 'harmonize' && genericOf(cost) > 0) {
    const rows = (player.deck.battlefield || []).filter(c => !c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || '') && effectivePower(c, defOf(game, c), game) > 0)
      .map(c => ({ id: c.instanceId, label: `${defOf(game, c)?.name || 'Creature'} (power ${effectivePower(c, defOf(game, c), game)})`, sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (rows.length) {
      const pick = ask('harmonize', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — harmonize`, prompt: 'You may tap an untapped creature you control; the cost is reduced by its power.', options: [{ id: 'none', label: 'Tap no creature' }, ...rows] }));
      const hc = pick && pick !== 'none' ? player.deck.battlefield.find(c => c.instanceId === pick) : null;
      if (hc) {
        harmonizeTap = hc.instanceId;
        cost = adjustGeneric(cost, -Math.min(genericOf(cost), effectivePower(hc, defOf(game, hc), game)));
        available.__flex = available.__flex.filter(x => x.instanceId !== hc.instanceId);
        for (const k of Object.keys(available)) if (Array.isArray(available[k]) && k !== '__flex') available[k] = available[k].filter(x => x?.instanceId !== hc.instanceId);
      }
    }
  }
  const exileFromGraveyard = [];
  const graveRows = () => delveCards(player, card).filter(c => !exileFromGraveyard.includes(c.instanceId))
    .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
  let discardForCost = null;
  if (mode.discard || mode.discardLand) {
    const rows = player.deck.hand.filter(c => !mode.discardLand || isLand(defOf(game, c)))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (!rows.length && !force) throw new GameError(mode.discardLand ? 'You need a land card to discard.' : 'You need a card to discard.');
    if (rows.length) discardForCost = ask('cost:discard', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} — ${mode.label.toLowerCase()}`, prompt: mode.discardLand ? 'Discard a land card.' : 'Discard a card.', options: rows }));
  }
  if (mode.discardTwo) {   // b185C: Rona, two cards as an additional cost
    const rows = player.deck.hand.filter(c => c.instanceId !== card.instanceId).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (rows.length < 2 && !force) throw new GameError('You need two cards to discard.');
    const two = rows.length <= 2 ? rows.map(r => r.id) : [].concat(ask('cost:discard-two', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-many', source: def.name, title: `${def.name} — additional cost`, prompt: 'Discard two cards.', options: rows, min: 2, max: 2 })));
    altPayOps.push(...two.map(id => ({ op: 'discard', id })));
  }
  if (mode.escapeExile) {
    const picked = ask('escape', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — escape`, prompt: `Exile ${plural(mode.escapeExile, 'other card')} from your graveyard.`, min: mode.escapeExile, max: mode.escapeExile, options: graveRows() }));
    exileFromGraveyard.push(...picked);
  }
  if (priced.delve && genericOf(cost) > 0) {
    const rows = graveRows();
    const max = Math.min(rows.length, genericOf(cost));
    let min = 0;
    while (min < max && !planMana(available, adjustGeneric(cost, -min), 0, { lifeAvailable: Number(player.life || 0) }).ok) min++;
    if (max > 0) {
      const picked = ask('delve', () => ({ playerId: player.playerId, cancellable: true, kind: 'choose-many', source: def.name, title: `${def.name} — delve`, prompt: `Exile cards from your graveyard; each pays {1}.${min ? ` You need at least ${min}.` : ''}`, min, max, options: rows }));
      exileFromGraveyard.push(...picked);
      cost = adjustGeneric(cost, -picked.length);
    }
  }
  const plan = planMana(available, cost, 0, { lifeAvailable: Number(player.life || 0) });
  if (!plan.ok && !force) throw new GameError(plan.reason || 'Not enough mana.');
  let payment = plan.ok ? plan.chosen : null;
  if (plan.ok && parseManaCost(cost).phyrexian?.length && plan.alternatives.length > 1) {
    const pick = ask('phyrexian', () => ({
      playerId: player.playerId, cancellable: true, kind: 'choose-one', source: def.name, title: `${def.name} — pay`,
      prompt: 'Phyrexian mana can be paid with mana or 2 life each.',
      options: plan.alternatives.slice(0, 6).map((alt, i) => ({ id: i, label: alt.lifePayment ? `Pay ${alt.lifePayment} life` : 'Pay with mana only' }))
    }));
    payment = plan.alternatives[pick].chosen;
  }

  // Where it goes as it resolves.
  const adventure = !permanent && isAdventure(base) && /Adventure/i.test(def.typeLine || '');
  let to = permanent ? 'battlefield' : 'graveyard';
  if (!permanent && (mode.exileAfter || adventure || card.playPermission?.exileInstead)) to = 'exile';   // b151A: exileInstead (Dire Fleet Daredevil)
  if (!permanent && buyback) to = 'hand';
  // Rebound: cast from hand, it is exiled as it resolves; at your next upkeep you may cast it free from exile.
  const rebound = !permanent && card.zone === 'hand' && /(?:^|\n)\s*Rebound\b/i.test(String(def.oracleText || '')) && to === 'graveyard';
  if (rebound) to = 'exile';
  { const ri = !permanent && card.zone === 'hand' ? (player.temporaryPermissions || []).findIndex(x => x?.kind === 'b157A-next-return') : -1; if (ri >= 0) { player.temporaryPermissions.splice(ri, 1); if (to === 'graveyard') to = 'hand'; } }   // b157A: Soulfire Grand Master, the next instant or sorcery cast from hand returns to hand as it resolves
  const fixed = permanent && !faceDown ? [...new Set(tapManaAbilities(def).flatMap(a => a.options))] : [];
  // Fling, Bone Splinters (build 77): "the sacrificed creature's power" for a spell's sacrifice cost, remembered before it leaves.
  if (sacrificeForCost) { const sac = player.deck.battlefield.find(c => c.instanceId === sacrificeForCost); if (sac) { const sd = defOf(game, sac); bindings.sacrificedDefB181B = copyableDef(game, sac); bindings.sacrificedId = sac.instanceId; bindings.sacrificedPower = Math.max(0, effectivePower(sac, sd, game)); bindings.sacrificedToughness = Math.max(0, Number(sd?.toughness || 0) + Number(sac.counters?.['+1/+1'] || 0) - Number(sac.counters?.['-1/-1'] || 0)); bindings.sacrificedManaValue = Number(sd?.manaValue ?? sd?.cmc ?? 0); bindings.sacrificedTypeLine = String(sd?.typeLine || ''); bindings.sacrificedToken = !!sac.token; bindings.sacrificedColors = sd?.colors || []; bindings.sacrificedSuspected = !!sac.suspected; bindings.sacrificedModifiedB207B = !!isModifiedB125B(game, sac); } }   // b177C: Agency Coroner; b207B: Lethal Throwdown
  if (totalPowerB187C !== null) bindings.sacrificedTotalPowerB187C = totalPowerB187C;   // b187C: Soulblast
  if (tappedB217A !== null) bindings.tappedCostB217A = tappedB217A;   // b217A: Swallow Whole
  if (sacCountB210A !== null) bindings.sacCountB210A = sacCountB210A;   // b210A: Vicious Betrayal
  if (revealedB191B !== null) bindings.revealedManaValueB191B = revealedB191B;   // b191B
  if (revealedPowerB211C !== null) bindings.revealedPowerB211C = revealedPowerB211C;   // b211C: Titan's Presence
  if (extras.multikicker) bindings.timesPaidB201A = kickCount;   // b201A: Taste of Paradise
  if (kickedWith.length) bindings.kickedWithB200C = [...kickedWith];   // b200C: Illuminate reads which kickers were paid as it resolves
  if (!faceDown && revealDragonB198B(game, player, card, def, ask)) { bindings.revealedDragonB198B = true; log(game, `${player.displayName} reveals a Dragon card from their hand.`, { type: 'cast' }); }   // b198B
  if (!faceDown) { const d = chooseDragonB203C(game, player, card, def, ask); if (d) bindings.dragonB203C = d; }   // b203C: Dragon's Fire
  if (costChosenPower !== null) bindings.costChosenPower = costChosenPower;   // Monstrous Emergence: the chosen creature's (or revealed card's) power
  const stackId = newId('stack');
  const where = commander ? ' from the command zone' : card.zone === 'graveyard' ? ' from the graveyard' : card.zone === 'exile' ? ' from exile' : '';
  const shown = faceDown ? 'a face-down creature' : def.name;
  const action = {
    playerId: player.playerId, stackId, activeFaceIndex: faceDown ? null : activeFaceIndex, payment, effects: compiled.effects || [],
    effectBindings: { ...bindings, sourceId: card.instanceId }, asEntersChoices: asEnters, guidedResolution: guided,
    manaCapacityColor: fixed.length === 1 ? fixed[0] : null,
    castMode: free ? 'free' : mode.id, kicked: kickCount > 0, kickCount, ...(kickedWith.length ? { kickedWith } : {}) /* b191B */, faceDown, turnUpCost: mode.turnUpCost || null, megamorph: !!mode.megamorph,
    exileFromGraveyard, discardForCost: discardForCost || addDiscard, sacrificeForCost, lifeForCost, exileFromHandForCost, altPayOps: beamB190B ? [...altPayOps, { op: 'return', id: beamB190B }] : altPayOps, exileOnLeave: !!mode.exileAfter || !!card.playPermission?.exileInstead /* b151A: "If that spell would be put into a graveyard, exile it instead" (Dire Fleet Daredevil) */, adventure,
    emergeToughnessB198A,   // b198A
    offspring, squadCount, bargained: !!bargainId, teamwork: !!teamworkIds, disturbed: mode.id === 'disturb',
    bestowed: mode.id === 'bestow',
    prototype: mode.prototype ? { ...mode.prototype, manaValue: Object.entries(parseManaCost(mode.prototype.cost)).reduce((n, [k, v]) => n + (k === 'generic' ? Number(v) : ['W', 'U', 'B', 'R', 'G', 'C'].includes(k) ? Number(v) : 0), 0), colors: [...new Set((mode.prototype.cost.match(/\{([WUBRG])\}/g) || []).map(x => x[1]))] } : null,
    label: `${player.displayName} casts ${shown}${where}${tag ? ` (${tag})` : ''}${free ? ' without paying its mana cost' : ''}${bindings.X !== undefined ? ` with X = ${bindings.X}` : ''}.`
  };
  const groupB181B = card.zone === 'exile' ? card.playPermission?.groupB181B : null;   // b181B: Chandra, Hope's Beacon "cast an instant or sorcery spell from among": one only
  if (commander) commit(game, { ...action, type: 'cast-commander', commanderId: commander.id });
  else commit(game, { ...action, type: 'cast-spell', instanceId: card.instanceId, fromZones: [zoneKeyOf(card)], to });
  if (groupB181B) for (const q of game.players) for (const c of q.deck.exile || []) if (c.playPermission?.groupB181B === groupB181B) delete c.playPermission;   // b181B
  const top = (game.stack || []).find(x => x.id === stackId);
  if (top) {
    top.name = faceDown ? 'Face-down creature' : def.name;
    top.label = top.name;
    top.text = faceDown ? '' : castDef.oracleText || '';
    top.resolveReqs = resolve;
    top.castReqs = cast;
    top.wardCountered = wardCountered;
    top.search = search;
    top.optional = optional;
    top.attachTo = attachTo;
    if (mutateOnto) { top.mutateOnto = mutateOnto; top.mutateUnder = mutateUnder; }
    top.reanimate = reanimate;
    top.entersTapped = permanent && !faceDown && /enters(?: the battlefield)? tapped/i.test(def.oracleText || '')
      ? entersBattlefieldTapped({ definition: def, battlefield: player.deck.battlefield, definitions: game.cardDefinitions }) : false;
  }
  if (faceDown) useFaceDownLessB204B(playerById(game, player.playerId));   // b204B
  announceTargets(game, player, cast, bindings, card.instanceId, 'spell');
  if (rebound) game.delayedTriggers = [...(game.delayedTriggers || []), { id: newId('delayed'), controllerId: player.playerId, ownerId: player.playerId, when: { event: 'upkeep', whose: 'owner', afterTurn: game.turnNumber }, effects: [{ kind: 'request-special', special: 'rebound' }], requirements: [], sourceId: card.instanceId, sourceDefinitionId: card.definitionId, sourceName: def.name }];
  if (attachTo && !reanimate) announceTargets(game, player, [{ kind: 'target', bind: '__aura' }], { __aura: attachTo }, card.instanceId, 'spell');
  // Cast triggers of the spell itself (cascade, storm).
  if (!faceDown) spellCastB203A(player, def);   // b203A: "the next spell of the chosen type" has been cast
  if (!faceDown) for (const t of castTriggers(game, player, card, def)) { queueSpecialTrigger(game, player, card, def, t, stackId); const last = game.pendingTriggers?.at(-1); if (t.effect && !t.special && bindings.X !== undefined && bindings.X !== null && last?.event) last.event.castXB181B = Number(bindings.X) || 0; /* b181B: Old Stickfingers' X even if the spell is countered first */ }
  // Replicate and casualty: "When you cast this spell, copy it (for each time you paid its replicate cost)."
  if (teamworkIds) for (const id of teamworkIds) { const c = player.deck.battlefield.find(x => x.instanceId === id); if (c) c.tapped = true; }   // b176A
  if (conspireIds) for (const id of conspireIds) { const c = player.deck.battlefield.find(x => x.instanceId === id); if (c) c.tapped = true; }
  if (harmonizeTap) { const c = player.deck.battlefield.find(x => x.instanceId === harmonizeTap); if (c) c.tapped = true; }
  const copies = Number(replicateCount || 0) + (casualtyId ? 1 : 0) + (conspireIds ? 1 : 0);
  if (copies) {
    game.pendingTriggers = game.pendingTriggers || [];
    game.pendingTriggers.push({ id: newId('trigger'), controllerId: player.playerId, sourceId: card.instanceId, sourceDefinitionId: card.definitionId, sourceName: def.name,
      abilityId: 'cast-trigger', abilityText: `${replicateCount ? 'Replicate' : casualtyId ? 'Casualty' : 'Conspire'} — copy ${def.name}${copies > 1 ? ` ${copies} times` : ''}. You may choose new targets for the copies.`, effectText: '', special: null, modal: null,
      compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'copy-stack', stackId, soft: true, times: copies, retarget: true }] },
      event: { type: 'spell-cast', stackId, controllerId: player.playerId, playerId: player.playerId, sourceId: card.instanceId }, createdAt: new Date().toISOString() });
  }
}

/** Opponents' permanents with a ward mana cost among the chosen targets. */
function wardCosts(game, player, ids) {
  const out = [];
  for (const id of new Set(ids.flat().filter(x => typeof x === 'string'))) {
    for (const p of game.players) {
      if (p.playerId === player.playerId) continue;
      const c = (p.deck?.battlefield || []).find(x => x.instanceId === id);
      const text = String(defOf(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '');
      const m = c && text.match(/(?:^|\n|,\s*)Ward\s*(?:[—-]\s*)?((?:\{[^}]+\})+)/i);
      const life = c && text.match(/(?:^|\n|,\s*)Ward\s*[—-]\s*Pay (\d+) life/i);
      // Rith, Liberated Primeval: "Other Dragons you control have ward {2}." (a granted ward: the same cost as the card's own).
      const granted = c && !m && !life ? (p.deck?.battlefield || []).filter(g => g.instanceId !== id || /(?:^|\n)[A-Z][a-z]+s you control have ward/.test(String(defOf(game, g)?.oracleText || ''))).map(g => String(defOf(game, g)?.oracleText || '').replace(/\([^()]*\)/g, '').match(/(?:Other )?([A-Z][a-z]+)s you control have ward ((?:\{[^}]+\})+)/)).find(g => g && new RegExp(`\\b${g[1]}\\b`).test(String(defOf(game, c)?.typeLine || '').split('—')[1] || '')) : null;
      if (m) out.push({ id, name: defOf(game, c)?.name || 'It', cost: m[1] });
      else if (granted) out.push({ id, name: defOf(game, c)?.name || 'It', cost: granted[2] });
      else if (life) out.push({ id, name: defOf(game, c)?.name || 'It', cost: '', life: Number(life[1]) });
      { const both = c && text.match(/(?:^|\n|,\s*)Ward\s*[—-]\s*(?:\{[^}]+\})+, Pay (\d+) life/i); if (m && both) out.push({ id, name: defOf(game, c)?.name || 'It', cost: '', life: Number(both[1]) }); }   // b212B: "Ward—{2}, Pay 2 life" (Captain Howler) never charged the life
    }
  }
  return out;
}

/** Can this way of casting (plus an extra cost) be paid right now? */
function modeAffordable(game, player, card, def, mode, { tax = 0, extra = '' } = {}) {
  const priced = modeCost(game, player, card, def, mode, { tax, extra });
  let cost = adjustGeneric(priced.cost, -Math.min(priced.delve, genericOf(priced.cost)));
  if (mode.id === 'harmonize') cost = adjustGeneric(cost, -Math.max(0, ...(player.deck.battlefield || []).filter(c => !c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || '')).map(c => effectivePower(c, defOf(game, c), game))));
  const available = playerManaAvailability(player, game);
  available.__flex = available.__flex.filter(x => x.instanceId !== card.instanceId);
  available.__flex.push(...priced.convoke);
  return planMana(available, cost, 0, { lifeAvailable: Number(player.life || 0) }).ok;
}

/** A keyword trigger that the game resolves with choices (cascade, storm, discover …). */
export function queueSpecialTrigger(game, player, card, def, t, stackId = null) {
  game.pendingTriggers = game.pendingTriggers || [];
  if (!t.special && t.effect) {
    game.pendingTriggers.push({ id: newId('trigger'), controllerId: player.playerId, sourceId: card?.instanceId || null, sourceDefinitionId: card?.definitionId || null, sourceName: def?.name || 'Spell',
      abilityId: 'cast-trigger', abilityText: t.text, effectText: t.effect, special: null, modal: null, compiled: compileEffectText(t.effect, { sourceName: def?.name || 'Spell' }), event: { type: 'spell-cast', stackId, controllerId: player.playerId, playerId: player.playerId, sourceId: card?.instanceId }, createdAt: new Date().toISOString() });
    return;
  }
  game.pendingTriggers.push({
    id: newId('trigger'), controllerId: player.playerId, sourceId: card?.instanceId || null, sourceDefinitionId: card?.definitionId || null,
    sourceName: def?.name || t.label, abilityId: `special-${t.special}`, abilityText: t.text, effectText: t.text, special: t.special, amount: t.amount ?? null,
    spellStackId: stackId, manaValue: Number(def?.manaValue ?? def?.cmc ?? 0), stormCount: t.special === 'storm' ? (t.stormCount ?? (t.gravestorm ? (game.gravestormB157C?.turn === game.turnNumber ? game.gravestormB157C.n : 0) /* b157C */ : Math.max(0, Number(game.spellsCastThisTurn || 1) - 1))) : null,   // b157A: a fixed count (Flamehold Grappler)
    copyIfB159B: t.copyIfB159B || null,   // b159B: Mentor's Guidance
    modal: null, compiled: { supported: true, effects: [], requirements: [], unsupported: [] }, event: null, createdAt: new Date().toISOString()
  });
}

// ---------------------------------------------------------------------------------------------
// Activate an ability

function runActivate(game, op, ask) {
  const player = playerById(game, op.playerId);
  let hit = findInPlayer(player, op.args.instanceId), anyPlayer = false;
  // "Any player may activate this ability": the source can be another player's permanent; the activator pays and controls the ability.
  if (!hit) { const other = findCard(game, op.args.instanceId); if (other && other.zone === 'battlefield') { hit = other; anyPlayer = true; } }
  if (!hit) throw new GameError('That card is no longer available.');
  const card = hit.card, def = defOf(game, card), force = !!op.args.force;
  // b175B: an activation is replayed from the start after each answer, and its "only once each turn" / "no more than N times" / exhaust marks (set below)
  // were already in place, so the replay refused its own activation ("Only once each turn.") whenever the ability asked anything (a target, a mode).
  // The marks are put back to what they were before this activation first set them; they are set again below.
  if (op.b175BPrev) { for (const k of ['activatedTurn', 'activatedCount', 'exhaustedB128', 'chosenModesB215A' /* b215A */]) { if (op.b175BPrev[k] === undefined) delete card[k]; else card[k] = op.b175BPrev[k]; } }
  else op.b175BPrev = { activatedTurn: card.activatedTurn, activatedCount: card.activatedCount, exhaustedB128: card.exhaustedB128, chosenModesB215A: card.chosenModesB215A /* b215A */ };
  if (String(op.args.abilityId || '').startsWith('special:')) { if (anyPlayer) throw new GameError('That card is not yours to use.'); return runSpecialAction(game, op, ask, player, card, def, force); }
  const ability = parseActivatedAbilities(def).find(a => a.id === op.args.abilityId);
  if (!ability) throw new GameError('That ability is not available.');
  if (anyPlayer && !/Any player may activate this ability/i.test(ability.text)) throw new GameError('Only its controller can activate that ability.');
  const base = { playerId: player.playerId, cancellable: true, source: def.name };

  const fromZone = !ability.manaAbility && hit.zone !== 'battlefield' && abilityZone(ability) === hit.zone ? hit.zone : null;
  if (hit.zone === 'hand' && !fromZone) {
    if (!ability.manaAbility) throw new GameError('That ability cannot be used from your hand.');
    const options = [...new Set(ability.manaOptions || [])];
    const color = options.length > 1 ? ask('mana', () => ({ ...base, kind: 'choose-one', title: `${def.name} — mana`, prompt: 'Choose the mana to add.', options: options.map(c => ({ id: c, label: COLOR_NAMES[c], mana: c })) })) : (options[0] || 'C');
    commit(game, { type: 'activate-zone-mana-ability', playerId: player.playerId, instanceId: card.instanceId, fromZone: 'hand', toZone: 'exile', manaColor: color, manaAmount: manaAmountForAbility(ability), label: `${player.displayName} exiles ${def.name} from hand for mana.` });
    return;
  }
  if (hit.zone !== 'battlefield' && !fromZone) throw new GameError('That permanent is no longer on the battlefield.');
  if (!fromZone && abilityZone(ability) !== 'battlefield') throw new GameError(abilityZone(ability) === 'hand' ? 'That ability works only from your hand.' : 'That ability works only from your graveyard.');
  const noneB186B = fromZone && noTargetsB186B(game, player, ability);   // b186B: Lochmere Serpent
  const onlyB187C = fromZone && activationOnlyReasonB64R(game, player, card, ability, def);   // b187C: "Activate only if …" from a graveyard or hand was never checked (Skarrgan Firebird)
  const legality = fromZone ? { legal: !noneB186B && !onlyB187C, reasons: [noneB186B, onlyB187C].filter(Boolean) } : validateActivatedAbilityFull({ game, player, instance: card, definition: def, ability, definitions: definitionsMap(game) });
  if (!legality.legal && !force) throw new GameError(legality.reasons[0], legality.reasons);
  // From the graveyard the normal legality check is skipped, so "Activate only as a sorcery" is checked here (Venom, Evil Unleashed).
  if (fromZone === 'graveyard' && !force && /\bActivate only as a sorcery\b/i.test(ability.effect || '') && !(game.activePlayerId === player.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase) && !(game.stack || []).length)) throw new GameError('Only as a sorcery: your main phase, with an empty stack.');
  if (ability.loyaltyDelta !== null && !force) {
    if (card.loyaltyUsedTurn === game.turnNumber) throw new GameError('A planeswalker can use only one loyalty ability each turn.');
    if (game.activePlayerId !== player.playerId || !['precombat-main', 'postcombat-main'].includes(game.phase) || (game.stack || []).length) throw new GameError('Loyalty abilities can be used only during your main phase while the stack is empty.');
  }

  const restricted = activationBlock(game, player, card, ability);
  if (restricted && !force) throw new GameError(restricted);
  if (!force && !ability.manaAbility && (game.abilityLocks || []).some(l => l.turn === game.turnNumber && l.playerIds.includes(player.playerId))) throw new GameError("An effect stops you activating abilities that aren't mana abilities this turn.");   // b138B: Abeyance
  // batch 18 review: "Exhaust — {cost}: …" (Activate each exhaust ability only once): once per object, until it changes zones.
  if (/^Exhaust\b/i.test(String(ability.text || ''))) { if (card.exhaustedB128?.[ability.id] && !force) throw new GameError('Exhaust: each exhaust ability can be activated only once.'); card.exhaustedB128 = { ...(card.exhaustedB128 || {}), [ability.id]: true }; }
  if (/\bActivate (?:this ability )?only (?:[^.]*\band only )?once\./i.test(String(ability.text || ''))) { if (card.exhaustedB128?.[ability.id] && !force) throw new GameError('This ability can be activated only once.'); card.exhaustedB128 = { ...(card.exhaustedB128 || {}), [ability.id]: true }; }   // b184B: In the Trenches
  // b139B: "Power-up — {cost}: …" (Activate each power-up ability only once): once per object, until it changes zones (the entered-this-turn cost reduction is not applied).
  // b139B: "You can't activate this ability during combat." (Djinn of Infinite Deceits)
  if (/You can['’]t activate this ability during combat\./i.test(String(ability.text || '')) && !force && ['begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat'].includes(game.phase)) throw new GameError('You can\u2019t activate this ability during combat.');
  if (/^Power-up\b/i.test(String(ability.text || ''))) { if (card.exhaustedB128?.[ability.id] && !force) throw new GameError('Power-up: each power-up ability can be activated only once.'); card.exhaustedB128 = { ...(card.exhaustedB128 || {}), [ability.id]: true }; }
  if (/Activate only once each turn|only once each turn|^Boast\b/i.test(ability.text)) card.activatedTurn = { ...(card.activatedTurn || {}), [ability.id]: game.turnNumber };
  if (/Activate (?:this ability )?no more than \w+(?: times)? each turn|Activate no more times each turn than/i.test(ability.text)) { /* b175C: Withering Wisps */ const was = card.activatedCount?.[ability.id]; card.activatedCount = { ...(card.activatedCount || {}), [ability.id]: { turn: game.turnNumber, n: was?.turn === game.turnNumber ? was.n + 1 : 1 } }; }
  if (/(?:Activate|but) only as a sorcery/i.test(ability.text) && !force
    && (game.activePlayerId !== player.playerId || !['precombat-main', 'postcombat-main'].includes(game.phase) || (game.stack || []).length)) {
    throw new GameError('This ability can be used only during your main phase while the stack is empty.');
  }

  let effectText = ability.effect;
  if (ability.modes.length) {
    const max = ability.modeCount === 'two' ? 2 : ability.modeCount === 'three' ? 3 : ability.modeCount === 'one or more' ? ability.modes.length : 1;
    const min = ability.modeCount === 'one or more' ? 1 : max;
    const open = openModesB215A(def, card, ability);   // b215A: Three Bowls of Porridge
    if (open && !open.length && !force) throw new GameError('Every mode has already been chosen.');
    const picked = ask('modes', () => ({ ...base, kind: 'choose-many', title: `${def.name} — choose`, prompt: 'Choose the mode to use.', min, max, options: ability.modes.map((text, i) => ({ id: i, label: text })).filter(o => !open || !open.length || open.includes(o.id)) }));
    if (open) card.chosenModesB215A = [...(card.chosenModesB215A || []), ...picked];
    effectText = picked.map(i => ability.modes[i]).join('\n');
  }
  const bindings = { sourceId: card.instanceId };
  if (card.attachedTo && /other than enchanted creature/i.test(ability.effect || '')) bindings.hostB191C = card.attachedTo;   // b191C: Kjeldoran Pride
  if (ability.loyaltyX && card.linkedExile?.length) bindings.eventLinked = [...card.linkedExile];   // b184C: Ashiok −X can put her in the graveyard before it resolves
  if (/for each blood counter on this Equipment/i.test(String(effectText || ''))) bindings.bloodB189C = Math.max(0, Number(card.counters?.blood || 0));   // b189C: Rakdos Riteknife is sacrificed as a cost
  if (/where X is the number of verse counters on this enchantment/i.test(String(effectText || ''))) bindings.verseB199B = Math.max(0, Number(card.counters?.verse || 0));   // b199B: Vile Requiem (sacrificed as a cost)
  if (/discards a card for each charge counter on (?:this artifact|this permanent)/i.test(String(effectText || ''))) bindings.X = Math.max(0, Number(card.counters?.charge || 0));   // b164A: Shrine of Limitless Power (the artifact is sacrificed as a cost)
  if (/mana value equal to the number of charge counters on (?:this artifact|this permanent)/i.test(String(effectText || ''))) bindings.X = Math.max(0, Number(card.counters?.charge || 0));   // b152C: Aether Vial (the hand-card requirement reads X)
  const xInCost = /\{X\}/i.test(ability.cost);
  { const most = revealXB215A(game, player, def, ability);   // b215A: Martyr of Sands "Reveal X white cards from your hand"
    if (most !== null) bindings.X = Math.max(0, Math.min(most, Number(ask('b215A:reveal-x', () => ({ ...base, kind: 'number', title: `${def.name} — reveal X white cards`, prompt: 'Choose X: you reveal that many white cards from your hand.', min: 0, max: most })))) || 0); }
  const xIsSacrificed = /Sacrifice an? [a-z ]+? with mana value X\b/i.test(ability.cost || '');   // Scrap Welder: X is the sacrificed card's mana value, not chosen
  const xIsDiscarded = /Discard an? [a-z ]*?card with mana value X\b/i.test(ability.cost || '');   // Kozilek, the Great Distortion: X is the discarded card's mana value (build 111)
  if (/Destroy up to X target lands, where X is the number of verse counters on this enchantment/i.test(String(effectText || ''))) bindings.X = Math.max(0, Number(card.counters?.verse || 0));   // b209C: Rumbling Crescendo (sacrificed as a cost)
  if (/X is the number of pin counters on this artifact/i.test(String(effectText || ''))) bindings.X = Math.max(0, Number(card.counters?.pin || 0));   // b210A: Voodoo Doll
  if (/mana value equal to the number of fuse counters on this artifact/i.test(String(effectText || ''))) bindings.kegB189B = Number(card.counters?.fuse || 0);   // b189B: Powder Keg (read before the Keg is sacrificed)
  // b178C: "Remove X <kind> counters from this …" (Skullmane Baku, Talon of Pain, Cruel Sadist …): X can be no more than the counters on it, and exactly X are removed as a cost (they were never removed before).
  const rmXm = String(ability.cost || '').match(/Remove X ([^ ]+) counters? from (?:this [a-z]+|~|[A-Z][^,:]*)/);
  const rmXHave = rmXm ? Math.max(0, Number(card.counters?.[rmXm[1]] || 0)) : ability.loyaltyX < 0 ? Math.max(0, Number(card.counters?.loyalty || 0)) : 99;   // batch 70 review: "−X" removes at most the loyalty it has
  // b199C: Bargaining Table "{X}, {T}: … X is the number of cards in an opponent's hand": the opponent is chosen, X is not.
  if (ability.hasX && /X is the number of cards in an opponent['’]s hand/i.test(String(ability.text || effectText || ''))) {
    const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== player.playerId);
    const pid = opps.length === 1 ? opps[0].playerId : ask('b199C:x-hand', () => ({ ...base, kind: 'choose-one', title: `${def.name} — choose an opponent`, prompt: 'X is the number of cards in that opponent\u2019s hand.', options: opps.map(p => ({ id: p.playerId, label: p.displayName, sub: `${(p.deck.hand || []).length} card(s): you pay {${(p.deck.hand || []).length}}` })) }));
    bindings.X = (playerById(game, pid)?.deck.hand || []).length;
  }
  else if (ability.hasX && revealXB215A(game, player, def, ability) === null /* b215A: asked above */ && !xIsSacrificed && !xIsDiscarded && !/X is the number of pin counters on this artifact/i.test(String(effectText || ''))) bindings.X = ask('x', () => ({ ...base, kind: 'number', title: `${def.name} — choose X`, prompt: rmXm ? `Choose the value of X: you remove that many ${rmXm[1]} counters.` : 'Choose the value of X.', min: /\bX can['’]t be 0\b/i.test(String(ability.text || '')) ? 1 : 0, max: rmXHave }));   // b180B: "X can't be 0" (Lair of the Hydra)

  const costMoveIds = [];
  if (fromZone === 'hand' && /\bDiscard this card\b/i.test(ability.cost || '')) costMoveIds.push(card.instanceId);   // Channel: "Discard this card" is the cost
  // b208B: "Return this enchantment to its owner's hand:" was never paid (Gossamer Chains, Shimmering Wings …).
  const costBounceIds = (!fromZone || fromZone === 'battlefield') && /\bReturn this (?:artifact|enchantment|creature|permanent|Aura|Equipment|land) to its owner['\u2019]s hand\b/i.test(ability.cost || '') ? [card.instanceId] : [];
  if (ability.sacrificeRequirement && !ability.sacrificesSelf) {
    const type = ability.sacrificeRequirement;
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && (type === 'modified creature' ? { test: t => /\bCreature\b/.test(t) && modifiedB181A(game, c, player.playerId, d => defOf(game, { definitionId: d })) } /* b181A */ : type === 'basic land' ? /\bBasic\b[^—]*\bLand\b/ : COLOR_CREATURE_B191C.test(type) ? { test: t => /\bCreature\b/.test(t) && colorFitsB191C(type, defOf(game, c)) } /* b191C */ : new RegExp(`\\b(?:${type === 'permanent' ? '' : type.replace(/ or /g, '|')})`, 'i')).test(defOf(game, c)?.typeLine || ''));   // b177C: "Sacrifice a basic land" (Excavator)
    if (!rows.length) throw new GameError(`You have no ${type.toLowerCase()} to sacrifice.`);
    const sacrificedId = ask('cost:sacrifice', () => ({ ...base, kind: 'choose-one', title: `${def.name} — pay cost`, prompt: `Choose a ${type.toLowerCase()} to sacrifice.`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) }));
    // "the sacrificed creature's power" (Greater Good, Altar of Dementia, Ayli): remembered before it leaves.
    const sac = rows.find(c => c.instanceId === sacrificedId);
    if (sac) { bindings.sacrificedSymbols = Object.fromEntries(['W', 'U', 'B', 'R', 'G'].map(k => [k, (String(defOf(game, sac)?.manaCost || '').match(/\{[^}]+\}/g) || []).filter(x => x.includes(k)).length])); }   // Fiery Bombardment: red mana symbols in its mana cost
    if (sac) { bindings.sacrificedDefB181B = copyableDef(game, sac); bindings.sacrificedPower = Math.max(0, effectivePower(sac, defOf(game, sac), game)); bindings.sacrificedToughness = Math.max(0, Number(defOf(game, sac)?.toughness || 0) + Number(sac.counters?.['+1/+1'] || 0) - Number(sac.counters?.['-1/-1'] || 0)); bindings.sacrificedManaValue = Number(defOf(game, sac)?.manaValue ?? defOf(game, sac)?.cmc ?? 0); bindings.sacrificedTypeLine = String(defOf(game, sac)?.typeLine || ''); bindings.sacrificedToken = !!sac.token; bindings.sacrificedColors = defOf(game, sac)?.colors || []; bindings.sacrificedSuspected = !!sac.suspected; }   // b177C
    if (xIsSacrificed && sac) bindings.X = Number(defOf(game, sac)?.manaValue ?? defOf(game, sac)?.cmc ?? 0);
    costMoveIds.push(sacrificedId);
  }
  // "Exile a creature you control" as part of the cost (The Soul Stone).
  const costExileIds = [];
  const exCost = String(ability.cost || '').match(/Exile (?:a|an|another) ([a-z ]+?) you control/i);
  if (exCost) {
    const words = exCost[1].toLowerCase();
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && cardFitsWords(defOf(game, c), words));
    if (!rows.length && !force) throw new GameError(`You need a ${words} to exile.`);
    if (rows.length) costExileIds.push(ask('cost:exile', () => ({ ...base, kind: 'choose-one', title: `${def.name} — pay cost`, prompt: `Choose a ${words} to exile.`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) })));
  }
  // Jhoira of the Ghitu: "Exile a nonland card from your hand" as the cost; "the exiled card" is that card.
  const exHand = String(ability.cost || '').match(/Exile an? ([a-z ]*?)card from your hand/i);
  if (exHand && fromZone !== 'hand') {
    const words = exHand[1].trim().toLowerCase();
    const rows = player.deck.hand.filter(c => !words || cardFitsWords(defOf(game, c), words));
    if (!rows.length && !force) throw new GameError(`You need a ${words ? `${words} ` : ''}card in your hand to exile.`);
    if (rows.length) {
      const id = ask('cost:exile-hand', () => ({ ...base, private: true, kind: 'choose-one', title: `${def.name} — pay cost`, prompt: `Choose a ${words ? `${words} ` : ''}card in your hand to exile.`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) }));
      costExileIds.push(id); bindings.lastMoved = [id];
      { const gone = rows.find(c => c.instanceId === id); if (gone) bindings.costExiledTypeLine = defOf(game, gone)?.typeLine || ''; }   // b144A: Holistic Wisdom "shares a card type with the card exiled as a cost"
    }
  }
  // Forage: "exile three cards from your graveyard or sacrifice a Food" (the player chooses which, and which cards).
  if (/\bForage\b/i.test(ability.cost || '')) {
    const gy = player.deck.graveyard || [], foods = player.deck.battlefield.filter(c => /\bFood\b/.test(defOf(game, c)?.typeLine || ''));
    const opts = [...(gy.length >= 3 ? [{ id: 'exile', label: 'Exile three cards from your graveyard' }] : []), ...foods.map(c => ({ id: c.instanceId, label: `Sacrifice ${defOf(game, c)?.name || 'a Food'}` }))];
    if (!opts.length && !force) throw new GameError('To forage, exile three cards from your graveyard or sacrifice a Food: you have neither.');
    if (opts.length) {
      const how = opts.length === 1 ? opts[0].id : ask('cost:forage', () => ({ ...base, kind: 'choose-one', title: `${def.name} — forage`, prompt: 'Exile three cards from your graveyard, or sacrifice a Food?', options: opts }));
      if (how === 'exile') {
        const picked = ask('cost:forage-exile', () => ({ ...base, kind: 'choose-many', title: `${def.name} — forage`, prompt: 'Choose three cards in your graveyard to exile.', min: 3, max: 3, options: gy.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card' })) }));
        costExileIds.push(...(picked || []).slice(0, 3));
      } else costMoveIds.push(how);
    }
  }
  if (fromZone === 'graveyard' && /\bExile this card from your graveyard\b/i.test(ability.cost || '')) costExileIds.push(card.instanceId);   // the card exiles itself as the cost
  if (fromZone === 'hand' && /\bExile this card from your hand\b/i.test(ability.cost || '')) costExileIds.push(card.instanceId);   // b216C: Masked Bandits
  // "Exile a creature card from your graveyard" as the cost (Necropolis): "the exiled card" is that card.
  const exGrave = String(ability.cost || '').match(/Exile an? ([a-z ]*?)card from your graveyard/i);
  if (exGrave) {
    const words = exGrave[1].trim().toLowerCase();
    const rows = (player.deck.graveyard || []).filter(c => !words || cardFitsWords(defOf(game, c), words));
    if (!rows.length && !force) throw new GameError(`You need a ${words ? `${words} ` : ''}card in your graveyard to exile.`);
    if (rows.length) {
      const id = rows.length === 1 ? rows[0].instanceId : ask('cost:exile-grave', () => ({ ...base, kind: 'choose-one', title: `${def.name} — pay cost`, prompt: `Choose a ${words ? `${words} ` : ''}card in your graveyard to exile.`, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card' })) }));
      costExileIds.push(id); bindings.lastMoved = [id];
    }
  }
  if (ability.discardCount && fromZone !== 'hand') {
    const discardWords = ((String(ability.cost || '').match(/Discard\s+an?\s+([A-Za-z ]+?) card\b/i) || [])[1] || '').trim().toLowerCase();   // "Discard a Spirit or Arcane card" (Slumbering Tora)
    const sameName = /Discard another card named /i.test(String(ability.cost || ''));   // b209B: Grandeur
    const rows = player.deck.hand.filter(c => (!sameName || defOf(game, c)?.name === def.name) && (!discardWords || cardFitsWords(defOf(game, c), discardWords)));
    if (!rows.length) throw new GameError(sameName ? `You have no other ${def.name} to discard.` : `You have no ${discardWords ? `${discardWords} ` : ''}card to discard.`);
    const randomDiscard = /Discard\s+(?:a|one)\s+card at random/i.test(String(ability.cost || ''));   // b178C: "Discard a card at random" (Pyromancy, Barbarian Bully): the game picks
    const discardedId = randomDiscard ? rows[Math.floor(Math.random() * rows.length)].instanceId : ask('cost:discard', () => ({ ...base, kind: 'choose-one', private: true, title: `${def.name} — pay cost`, prompt: 'Choose a card to discard.', options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Your hand', instanceId: c.instanceId, definitionId: c.definitionId })) }));
    costMoveIds.push(discardedId);
    // Mercurial Chemister: "the discarded card's mana value".
    const gone = rows.find(c => c.instanceId === discardedId);
    if (gone) bindings.costDiscardedTypeLine = defOf(game, gone)?.typeLine || '';   // Land's Edge: "if the discarded card was a land card"
    if (gone) bindings.costDiscardedColorsB179C = ((defOf(game, gone)?.colors || []).length) || new Set(String(defOf(game, gone)?.manaCost || '').match(/[WUBRG]/g) || []).size;   // b179C: Stormscale Anarch "if the discarded card was multicolored"
    if (gone) bindings.costManaValue = Math.max(0, Number(defOf(game, gone)?.manaValue ?? defOf(game, gone)?.cmc ?? 0));
    if (gone && xIsDiscarded) bindings.X = bindings.costManaValue;
  }

  // Costs that count what they used (the effect's "… this way" reads bindings.costCount, rules.js writes it "as a cost"):
  // "Exile any number of cards from your graveyard" (Painbringer), "Sacrifice this creature and any number of other
  // non-Eldrazi creatures" (Emrakul's Evangel), "Remove all eyeball counters from this artifact" (Jar of Eyeballs, Catti-brie).
  const costRemoveCounters = [];
  // b180A: "Exile this artifact" and "Tap two untapped creatures you control" are part of the cost and were never paid.
  const costTapIds = [];
  { const no = tapCostB191A(game, card, ability, costTapIds, force); if (no) throw new GameError(no); }   // b191A: Earthlore
  { const no = tapCostB200C(game, card, ability, costTapIds, ask, force, base); if (no) throw new GameError(no); }   // b200C: Impelled Giant
  { const extra = extraCostsB180A(ability.cost, def.name);
    if (extra.exileSelf && !ability.sacrificesSelf && !costExileIds.includes(card.instanceId)) costExileIds.push(card.instanceId);
    if (extra.tap) {
      const { n, word, another } = extra.tap;
      const rows = player.deck.battlefield.filter(c => !c.tapped && !costMoveIds.includes(c.instanceId) && !costExileIds.includes(c.instanceId) && !((ability.requiresTap || another) && c.instanceId === card.instanceId) && fitsTapCostB180A(defOf(game, c), word));
      if (rows.length < n && !force) throw new GameError(`You need ${n} untapped ${word.toLowerCase()}${n === 1 ? '' : 's'} to tap.`);
      if (rows.length) costTapIds.push(...(rows.length <= n ? rows.map(c => c.instanceId) : [].concat(ask('cost:tap-others', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: `Choose ${n} untapped ${word.toLowerCase()}${n === 1 ? '' : 's'} to tap.`, min: n, max: n, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) })))));
    } }
  tappedB200C(game, costTapIds, bindings);   // b200C: "the power of the creature tapped this way"
  { const no = evidenceCostB209A(game, player, card, ability, { costExileIds, ask, base, force, name: def.name }); if (no) throw new GameError(no); }   // b209A
  const anyEx = String(ability.cost || '').match(/Exile any number of ([a-z ]*?)cards? from your graveyard/i);
  if (anyEx) {
    const words = anyEx[1].trim().toLowerCase(), rows = (player.deck.graveyard || []).filter(c => !words || cardFitsWords(defOf(game, c), words));
    const picked = rows.length ? ask('cost:exile-any', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: `Choose any number of ${words ? `${words} ` : ''}cards in your graveyard to exile.`, min: 0, max: rows.length, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Your graveyard', instanceId: c.instanceId, definitionId: c.definitionId })) })) : [];
    costExileIds.push(...(picked || [])); bindings.costCount = (picked || []).length;
  }
  // b217B: Sword of the Ages, "Sacrifice this artifact and any number of creatures you control": their power is counted first.
  if (/Sacrifice this artifact and any number of creatures you control$/i.test(String(ability.cost || '')) && ability.sacrificesSelf) {
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && /\bCreature\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0]));
    const picked = rows.length ? [].concat(ask('cost:sacrifice-any', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: 'Choose any number of creatures you control to sacrifice.', min: 0, max: rows.length, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) })) || []).filter(id => rows.some(c => c.instanceId === id)) : [];
    bindings.powerB217B = Math.max(0, picked.reduce((n, id) => { const c = rows.find(x => x.instanceId === id); return n + effectivePower(c, defOf(game, c), game); }, 0));
    bindings.idsB217B = picked;
    costMoveIds.push(...picked);
  }
  const anySac = String(ability.cost || '').match(/Sacrifice (?:this [a-z]+|~) and any number of other ([a-z -]*?)creatures?/i);
  if (anySac && ability.sacrificesSelf) {
    const words = `${anySac[1].trim().toLowerCase()} creature`, rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && cardFitsWords(defOf(game, c), words));
    const picked = rows.length ? ask('cost:sacrifice-any', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: `Choose any number of other ${anySac[1].trim()} creatures to sacrifice.`, min: 0, max: rows.length, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) })) : [];
    costMoveIds.push(...(picked || [])); bindings.costCount = 1 + (picked || []).length;
  }
  if (ability.sacrificeMany) {
    const { n, word } = ability.sacrificeMany;
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && (!ability.sacrificeMany.tokensOnly || c.token) && new RegExp(`\\b${word}s?\\b`, 'i').test(`${defOf(game, c)?.typeLine || ''} ${defOf(game, c)?.name || ''}`));   // a Treasure token's type line has no subtype: its name does
    if (rows.length < n && !force) throw new GameError(`You need ${n} ${word}s to sacrifice.`);
    if (rows.length) {
      const picked = rows.length === n ? rows.map(c => c.instanceId) : ask('cost:sacrifice-many', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: `Choose ${n} ${word}s to sacrifice.`, min: n, max: n, options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) }));
      costMoveIds.push(...picked); bindings.costCount = picked.length;
      if (n === 1) { const sac = rows.find(c => c.instanceId === picked[0]); if (sac) { bindings.sacrificedDefB181B = copyableDef(game, sac); bindings.sacrificedPower = Math.max(0, effectivePower(sac, defOf(game, sac), game)); bindings.sacrificedToughness = Math.max(0, Number(defOf(game, sac)?.toughness || 0) + Number(sac.counters?.['+1/+1'] || 0) - Number(sac.counters?.['-1/-1'] || 0)); bindings.sacrificedManaValue = Number(defOf(game, sac)?.manaValue ?? defOf(game, sac)?.cmc ?? 0); } /* b184A: "Sacrifice a Snail: … the sacrificed creature's power" read 0 */ }   // b181B: Cleaver Skaab "copies of the sacrificed creature"
    }
  }
  // "Sacrifice X Squirrels / X other creatures / X lands" (build 111): X was chosen above; that many matching permanents are sacrificed as a cost.
  { const sx = String(ability.cost || '').match(/Sacrifice X (other )?([A-Za-z -]+?)(?:,|$)/i);
    if (sx && !ability.sacrificesSelf) {
      const word = sx[2].trim().replace(/s$/i, ''), n = Math.max(0, Number(bindings.X || 0));
      const rows = player.deck.battlefield.filter(c => (sx[1] || /^creature$/i.test(word) ? c.instanceId !== card.instanceId : true) && new RegExp(`\\b${word.replace(/[^A-Za-z -]/g, '')}s?\\b`, 'i').test(`${defOf(game, c)?.typeLine || ''} ${defOf(game, c)?.name || ''}`));
      if (rows.length < n && !force) throw new GameError(`You need ${n} ${word.toLowerCase()}${n === 1 ? '' : 's'} to sacrifice.`);
      if (n > 0 && rows.length) {
        const picked = rows.length === n ? rows.map(c => c.instanceId) : ask('cost:sacrifice-x', () => ({ ...base, kind: 'choose-many', title: `${def.name} — pay cost`, prompt: `Choose ${n} ${word.toLowerCase()}${n === 1 ? '' : 's'} to sacrifice.`, min: Math.min(n, rows.length), max: Math.min(n, rows.length), options: rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) }));
        costMoveIds.push(...[].concat(picked)); bindings.costCount = [].concat(picked).length;
      }
    } }
  const rmAll = String(ability.cost || '').match(/Remove all ([^ ]+) counters? from (?:this [a-z]+|~|[A-Z][^,:]*)/);
  if (rmAll) {
    const n = Math.max(0, Number(card.counters?.[rmAll[1]] || 0));
    costRemoveCounters.push({ counter: rmAll[1], amount: n }); bindings.costCount = n;
  }
  // b180C: "Remove a +1/+1 counter from this creature" / "Remove three charge counters from Umezawa's Jitte": a set number removed from the source is
  // a cost too (it was never paid before). Only counters on the source itself: "from a creature you control" is another cost.
  { const self = [def.name, String(def.name || '').split(',')[0]].filter(Boolean).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    for (const rm of String(ability.cost || '').matchAll(new RegExp(`\\bRemove (a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|fifty|\\d+) ([^ ,]+) counters? from (?:this [a-z]+|~|it|${self})(?=\\s*(?:,|$))`, 'gi'))) {
      const word = rm[1].toLowerCase(), n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, fifty: 50 /* b203B: Fire Nation Turret removed none */ }[word] ?? Number(word);
      const have = Math.max(0, Number(card.counters?.[rm[2]] || 0));
      if (have < n && !force) throw new GameError(`${def.name} needs ${n} ${rm[2]} counter${n === 1 ? '' : 's'} to remove (it has ${have}).`);
      costRemoveCounters.push({ counter: rm[2], amount: Math.min(n, have) });
    } }
  // Simic Manipulator: "Remove one or more +1/+1 counters from this creature": the player chooses how many; the count is what the effect reads.
  // Phase 14 batch 2: "Remove any number of charge counters" (Geistflame Reservoir, The Astonishing Ant-Man): the same, zero allowed.
  const rmSome = String(ability.cost || '').match(/Remove (one or more|any number of) ([^ ]+) counters? from (?:this [a-z]+|~|[A-Z][^,:]*)/);
  if (rmSome) {
    const have = Math.max(0, Number(card.counters?.[rmSome[2]] || 0)), least = /any number/i.test(rmSome[1]) ? 0 : 1;
    if (have < least && !force) throw new GameError(`${def.name} has no ${rmSome[2]} counters to remove.`);
    const n = have <= least ? have : Math.max(least, Math.min(have, Number(ask('cost:remove-counters', () => ({ ...base, kind: 'number', title: `${def.name} — pay cost`, prompt: `How many ${rmSome[2]} counters do you remove?`, min: least, max: have })) ?? least)));
    costRemoveCounters.push({ counter: rmSome[2], amount: n }); bindings.costCount = n;
  }
  if (rmXm) { const n = Math.max(0, Math.min(rmXHave, Number(bindings.X || 0))); costRemoveCounters.push({ counter: rmXm[1], amount: n }); bindings.costCount = n; }   // b178C
  { const no = costB195B(game, player, card, ability, { costMoveIds, costRemoveCounters, bindings, ask, base, force, name: def.name }); if (no) throw new GameError(no); }   // b195B: Tayam, Baba Lysaga
  if (/^It deals damage equal to the number of charge counters on it to target player/i.test(ability.effect || '') && ability.sacrificesSelf) bindings.b183CCounters = { ...(card.counters || {}) };   // b183C: Dragonspark Reactor is sacrificed as a cost
  if (ability.sacrificesSelf && card.attachedTo && /\benchanted creature\b/i.test(ability.effect || '')) bindings.attachedB190A = card.attachedTo;   // b190A: Coils of the Medusa (what it enchanted when sacrificed)
  if (ability.sacrificesSelf && /(?:\bits|['\u2019]s) power\b/i.test(ability.effect || '')) { bindings.sacrificedId = card.instanceId; bindings.sacrificedPower = Math.max(0, effectivePower(card, def, game)); if (/\bits power\b/i.test(ability.effect)) bindings.__lastPower = bindings.sacrificedPower; }   // b184A: "Sacrifice Syr Ginger: … its power": the power it had when sacrificed
  if (/\bnumber of [a-z+\/0-9-]+ counters on (?:this|SELFNAME)\b/i.test(ability.effect || '') && ability.sacrificesSelf) bindings.b179ACounters = { ...(card.counters || {}) };   // b179A: Discordant Dirge, "X is the number of verse counters on this enchantment": the source is sacrificed as a cost, so keep its counters as it was activated
  // "Remove all charge counters from this artifact: It deals that much damage" (Relic Amulet): "that much" is what the cost counted.
  if (bindings.costCount != null && bindings.eventAmount == null && /\bthat (?:many|much)\b/i.test(ability.effect || '')) bindings.eventAmount = bindings.costCount;
  const moreCost = activationMoreEntry(game, def, ability) + activationIncreaseB198C(game, card);   /* b198C */   // Anointed Peacekeeper
  let manaText = adjustGeneric((ability.cost.match(/\{(?:\d+|X|[WUBRGC](?:\/[WUBRGC])?(?:\/P)?|2\/[WUBRG])\}/gi) || []).join(''), -activationReduction(game, player, ability, def)) + (moreCost ? `{${moreCost}}` : '');   // b174A: def = the source (Arm-Mounted Anchor's conditional equip discount)
  // Throne of Eldraine: "Spend only mana of the chosen color to activate this ability."
  const onlyColor = /Spend only mana of the chosen color to activate this ability/i.test(ability.text || '') ? card.chosenColor : null;
  const pool = playerManaAvailability(player, game);
  if (onlyColor) { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) if (c !== onlyColor) pool[c] = 0; pool.__flex = (pool.__flex || []).filter(f => f.options.includes(onlyColor)).map(f => ({ ...f, options: [onlyColor] })); }
  // Tidal Control: "Pay 2 life or {2}": the player who activates picks one (the only one they can pay, if there is only one).
  let lifeCostNow = Number(ability.lifeCost || 0);
  if (ability.costChoice) {
    const { life, mana } = ability.costChoice, lifeOk = Number(player.life || 0) >= life, manaOk = planMana(pool, mana, 0, { lifeAvailable: 0 }).ok;
    const withLife = lifeOk && (!manaOk || ask('cost:life-or-mana', () => ({ ...base, cancellable: true, kind: 'choose-one', title: `${def.name} — pay cost`, prompt: `Pay ${life} life or ${mana}?`, options: [{ id: 'life', label: `Pay ${life} life` }, { id: 'mana', label: `Pay ${mana}` }] })) === 'life');
    lifeCostNow = withLife ? life : 0;
    manaText = withLife ? '' : adjustGeneric(mana, -activationReduction(game, player, ability));
  }
  const xColor = xInCost ? xColorB203A(ability.text || ability.effect) : null;   // b203A: Crypt Rats "Spend only black mana on X."
  if (xColor) manaText = manaText.replace(/\{X\}/gi, `{${xColor}}`.repeat(Number(bindings.X || 0)));
  const plan = planMana(pool, manaText, xInCost && !xColor ? Number(bindings.X || 0) * Math.max(1, (String(ability.cost || '').match(/\{X\}/gi) || []).length) : 0, {   // b151C: {X}{X} costs twice X (Dauntless Dismantler)
    lifeAvailable: Math.max(0, Number(player.life || 0) - lifeCostNow) });
  if (!plan.ok && !force) throw new GameError(plan.reason || 'The cost cannot be paid.');
  const common = {
    playerId: player.playerId, instanceId: card.instanceId, requiresTap: ability.requiresTap && !(force && card.tapped), requiresUntap: ability.requiresUntap,
    anyPlayer, sacrificeSelf: ability.sacrificesSelf, keepCountersB180A: costExileIds.includes(card.instanceId) && /\bcounters? on (?:this|it|SELFNAME)\b/i.test(ability.effect || '') ? { ...(card.counters || {}) } : null /* b180A: Lost Isle Calling exiles itself and then counts its counters */, costMoveIds, costExileIds, costBounceIds /* b208B */, costTapIds /* b180A */, costRemoveCounters, payment: plan.ok ? plan.chosen : null, lifeCost: lifeCostNow, energyCost: ability.energyCost, fromZone
  };
  const short = ability.text.length > 90 ? `${ability.text.slice(0, 88)}…` : ability.text;

  // batch 75 review: a loyalty ability that adds mana (Chandra, Torch of Defiance +1, Xenagos, The Aetherspark) went down the mana path below and
  // never changed loyalty or used up the turn's loyalty ability. The loyalty cost is paid just before the mana is made, after every answer (timing and once-a-turn were checked above).
  const payLoyaltyMana75 = () => {
    if (!(ability.manaAbility && ability.loyaltyDelta !== null)) return;
    card.counters = card.counters || {};
    const paidL = ability.loyaltyX ? ability.loyaltyX * Math.max(0, Number(bindings.X || 0)) : ability.loyaltyDelta;
    card.counters.loyalty = Math.max(0, Number(card.counters.loyalty || 0) + paidL);
    card.loyaltyUsedTurn = game.turnNumber;
    queueTriggers(game, { type: 'loyalty-activated', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: player.playerId, amount: Math.max(0, -paidL) });
  };
  // "For each color among permanents you control, add one mana of that color." (Bloom Tender, Faeburrow Elder)
  if (ability.manaAbility && /For each color among permanents you control, add one mana of that color/i.test(ability.effect || '')) {
    const mix = ['W', 'U', 'B', 'R', 'G'].filter(c => player.deck.battlefield.some(p => (defOf(game, p)?.colors || []).includes(c)));
    if (!mix.length && !force) throw new GameError('You control no coloured permanent, so this adds no mana.');
    payLoyaltyMana75(); commit(game, { ...common, type: 'activate-ability', manaColor: mix[0] || null, manaMix: mix, manaAmount: mix.length, label: `${player.displayName} taps ${def.name} for ${mix.map(c => `{${c}}`).join('') || 'no mana'}.` });
    return;
  }
  // "Add {W}{U}." — two different colours from one ability (Signets): both are added.
  const fixedMix = ability.manaAbility && !/\bor\b|any|chosen|for each|equal|X\b/i.test(ability.effect || '') ? [...String(ability.effect || '').matchAll(/\{([WUBRGC])\}/g)].map(x => x[1]) : [];
  if (fixedMix.length > 1 && new Set(fixedMix).size > 1) {
    payLoyaltyMana75(); commit(game, { ...common, type: 'activate-ability', manaColor: fixedMix[0], manaMix: fixedMix, manaAmount: fixedMix.length, label: `${player.displayName} taps ${def.name} for ${fixedMix.map(c => `{${c}}`).join('')}.` });
    return;
  }
  if (ability.manaAbility) {
    // b202B: "Add one mana of any color. Roll a d20." (Vexing Puzzlebox): the die was never rolled.
    const rollWithMana = () => {
      if (!/^Add [^.]*\. Roll a d20\.?$/i.test(String(ability.effect || ''))) return;
      const r = 1 + Math.floor(Math.random() * 20);
      log(game, `${player.displayName} rolls a d20: ${r}.`);
      queueTriggers(game, { type: 'die-rolled', playerId: player.playerId, controllerId: player.playerId, result: r, amount: r, sides: 20 });
    };
    let options = manaOptionsForAbility(game, player, card, ability);
    if (/Choose a color of a card in your graveyard/i.test(ability.effect || '')) options = graveyardColorsB159A(game, player);   // b159A: Corrupted Grafstone (legal.js offers no colour for this wording)
    if (!options.length) throw new GameError('This ability cannot make any mana right now.');
    let color = op.args.color && options.includes(op.args.color) ? op.args.color : null;
    if (!color) color = options.length === 1 ? options[0] : ask('mana', () => ({ ...base, kind: 'choose-one', title: `${def.name} — mana`, prompt: 'Choose the mana to add.', options: options.map(c => ({ id: c, label: COLOR_NAMES[c], mana: c })) }));
    const baseAmount = /^Add X mana of any one color, where X is your life total\.?$/i.test(String(ability.effect || '')) ? Math.max(0, Number(player.life || 0)) : manaAmountForAbility(ability, { game, player, card, color });   // b213B: Sanctum of the Sun (it made one mana)
    const ex = ability.requiresTap ? manaExtras(game, card, color, baseAmount) : { amount: baseAmount, fixed: [], any: 0 };   // Mana Reflection, Wild Growth …
    const amount = ex.amount;
    if (ex.fixed.length || ex.any) {
      // Extra mana of another colour (Utopia Sprawl, Wild Growth on an Island) or of any colour (Fertile Ground: the player picks).
      const anyPicks = Array.from({ length: ex.any }, (_, k) => ask(`mana-extra:${k}`, () => ({ ...base, kind: 'choose-one', title: `${def.name} — extra mana`, prompt: ex.any > 1 ? `Choose the colour of extra mana ${k + 1} of ${ex.any}.` : 'Choose the colour of the extra mana.', options: ANY_COLORS.map(c => ({ id: c, label: COLOR_NAMES[c], mana: c })) })));
      const mix = [...Array(amount).fill(color), ...ex.fixed, ...anyPicks];
      payLoyaltyMana75(); commit(game, { ...common, type: 'activate-ability', manaColor: color, manaMix: mix, manaAmount: mix.length, label: `${player.displayName} taps ${def.name} for ${mix.map(c => `{${c}}`).join('')}.` });
      rollWithMana();
      return;
    }
    payLoyaltyMana75(); commit(game, { ...common, type: 'activate-ability', manaColor: color, manaAmount: amount, label: `${player.displayName} taps ${def.name} for ${amount > 1 ? `${amount} ` : ''}${COLOR_NAMES[color].toLowerCase()} mana.` });
    rollWithMana();
    return;
  }

  let compiled = { effects: [], requirements: [] }, guided = null, search = null, optional = false;
  // b202S: the plain search only when it reads the whole ability; else compiled effects (Sword of Hearth and Home, riders) or by hand.
  search = /search your library/i.test(effectText) ? librarySearchSpec(effectText) : null;
  if (/search your library/i.test(effectText) && /Sacrifice this [a-z]+ and another /i.test(ability.cost || '')) { search = null; guided = guidedSpec(`${def.name} — resolve by hand`, effectText, [effectText]); }   // b115X: b211A (the second sacrifice is not paid)
  else if (!search) {
    const result = compileFor(effectText, def.name);
    if (result.compiled.supported) { compiled = result.compiled; optional = result.optional; }
    else guided = guidedSpec(`${def.name} — resolve by hand`, effectText, result.compiled.unsupported?.length ? result.compiled.unsupported : [effectText]);
  }
  const { cast, resolve } = splitRequirements((compiled.requirements || []).filter(r => !(r.kind === 'number' && r.bind === 'X' && bindings.X !== undefined)));
  castReqsB191A(cast, resolve);   // b191A: Keeper of the Flame
  if (guided) guided.targets = guidedTargets(game, player, def, effectText, bindings, ask);
  try {
    gatherRequirements(game, { player, sourceName: def.name, source: sourceOf(def, player.playerId) }, cast, bindings, ask, 'cast');
  } catch (error) {
    if (error instanceof NoLegalChoice) throw new GameError(error.message);
    throw error;
  }
  // Ward: targeting an opponent's permanent with ward, pay the ward cost too or the ability is countered.
  const wards = wardCosts(game, player, Object.values(bindings));
  const wardPay = [];
  let abilityWardCountered = false;
  for (const [i, w] of wards.entries()) {
    const wplan = w.cost ? planMana(playerManaAvailability(player, game), wardPay.map(x => x.cost).join('') + w.cost, 0, { lifeAvailable: 0 }) : null;
    const can = w.cost ? wplan.ok : Number(player.life || 0) > Number(w.life || 0);
    const what = w.cost || `${w.life} life`;
    const pay = ask(`ward:${i}`, () => ({ ...base, kind: 'choose-one', title: `${w.name} has ward ${what}`, prompt: `Pay ${what} more, or the ability will be countered.`,
      options: [{ id: 'pay', label: `Pay ward ${what}`, disabled: !can && !force }, { id: 'no', label: 'Don\u2019t pay (it is countered)' }] }));
    if (pay === 'pay') wardPay.push(w); else abilityWardCountered = true;
  }
  const stackId = newId('stack');
  commit(game, { ...common, type: 'activate-ability-stack', stackId, exhaust: /^Exhaust\b/i.test(String(ability.text || '')) /* b139C: Adrenaline Jockey */, boast: /^Boast\b/i.test(String(ability.text || '')) /* b164C: Frenzied Raider */, effects: compiled.effects, effectBindings: bindings, guidedResolution: guided, label: `${player.displayName} activates ${def.name}: ${short}` });
  noteTappedB201B(game, card, costTapIds);   // b201B: Vodalian War Machine's Merfolk
  for (const w of wardPay) {
    if (w.cost) { const wp = planMana(playerManaAvailability(player, game), w.cost, 0, { lifeAvailable: 0 }); if (wp.ok) commit(game, { type: 'pay-mana', playerId: player.playerId, payment: wp.chosen, label: `${player.displayName} pays ward ${w.cost}.` }); }
    else commit(game, { type: 'pay-mana', playerId: player.playerId, payment: {}, lifeCost: Number(w.life || 0), label: `${player.displayName} pays ward (${w.life} life).` });
  }
  announceTargets(game, player, cast, bindings, card.instanceId, 'ability');
  const live = findInPlayer(player, card.instanceId);
  if (ability.loyaltyDelta !== null && live?.zone === 'battlefield') {
    live.card.counters = live.card.counters || {};
    live.card.counters.loyalty = Math.max(0, Number(live.card.counters.loyalty || 0) + (ability.loyaltyX ? ability.loyaltyX * Math.max(0, Number(bindings.X || 0)) : ability.loyaltyDelta));   // batch 70 review: "−X" costs X loyalty
    live.card.loyaltyUsedTurn = game.turnNumber;
    queueTriggers(game, { type: 'loyalty-activated', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: player.playerId, stackId, amount: Math.max(0, -(ability.loyaltyX ? ability.loyaltyX * Math.max(0, Number(bindings.X || 0)) : ability.loyaltyDelta)) /* b184C: Way of the Mind Sculptor */ });   // b115C: "Whenever you activate a loyalty ability"
  }
  const top = (game.stack || []).find(x => x.id === stackId);
  if (top) { top.name = def.name; top.label = `${def.name} ability`; top.text = ability.text; top.resolveReqs = resolve; top.castReqs = cast; top.search = search; top.optional = optional; top.wardCountered = abilityWardCountered; }
}

/** Cycling, typecycling, foretell, ninjutsu, turn face up. */
function runSpecialAction(game, op, ask, player, card, def, force) {
  const row = specialRows(game, player, card, { running: true }).find(r => r.ability.id === op.args.abilityId);
  if (!row) throw new GameError('That action is not available.');
  if (!row.legal && !force) throw new GameError(row.reasons[0] || 'That action is not available right now.', row.reasons);
  const kind = row.ability.special;
  const plan = planMana(playerManaAvailability(player, game), row.ability.cost, 0, { lifeAvailable: Number(player.life || 0) });
  if (!plan.ok && !force) throw new GameError(plan.reason || 'Not enough mana.');
  const payment = plan.ok ? plan.chosen : null;
  const base = { playerId: player.playerId, cancellable: true, source: def.name };
  if (String(kind).startsWith('unlock:')) {
    const face = Number(kind.split(':')[1]), fname = game.cardDefinitions?.[card.definitionId]?.cardFaces?.[face]?.name || 'the door';
    commit(game, { type: 'special-action', kind: 'unlock', face, playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} unlocks ${fname}.` });
    return;
  }
  if (kind === 'companion') {
    commit(game, { type: 'special-action', kind: 'companion', playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} pays {3} and puts their companion ${def.name} into their hand.` });
    return;
  }
  if (kind === 'transmute') {
    // Transmute: discard it (a cost) to search for a card with the same mana value. Only as a sorcery.
    const mv = Number(def.manaValue ?? def.cmc ?? 0);
    const search = { ...librarySearchSpec('Search your library for a card, reveal it, put it into your hand, then shuffle.'), manaValue: mv, label: `card with mana value ${mv}` };
    const stack = { id: newId('stack'), label: `${def.name} — transmute`, text: `Transmute: search for a card with mana value ${mv}.`, effects: [], search };
    commit(game, { type: 'special-action', kind: 'cycle', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} transmutes ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.search = search; top.resolveReqs = []; }
    return;
  }
  if (kind === 'cycling' || kind.startsWith('typecycling:')) {
    const typed = kind.startsWith('typecycling:') ? kind.slice(12) : null;
    let stack;
    if (typed) {
      const word = typed.replace(/cycling$/i, '').trim();
      const search = librarySearchSpec(`Search your library for a ${/^land$/i.test(word) ? 'land' : word} card, reveal it, put it into your hand, then shuffle.`);
      stack = { id: newId('stack'), label: `${def.name} — ${typed}`, text: `${typed}: search for a ${word} card.`, effects: [], search };
    } else {
      stack = { id: newId('stack'), label: `${def.name} — cycling`, text: 'Draw a card.', effects: compileEffectText('Draw a card.', { sourceName: def.name }).effects };
    }
    commit(game, { type: 'special-action', kind: 'cycle', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} cycles ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.search = stack.search || null; top.resolveReqs = []; }
    return;
  }
  if (kind.startsWith('reinforce:')) {
    const n = Number(kind.slice(10)) || 0;
    const rows = candidatesFor(game, { kind: 'target', scope: 'target creature' }, player);
    if (!rows.length && !force) throw new GameError('There is no creature to put the counters on.');
    const target = ask('reinforce', () => ({ ...base, kind: 'choose-one', targeting: true, title: `${def.name} — reinforce`, prompt: `Put ${n} +1/+1 counter${n === 1 ? '' : 's'} on target creature.`, options: rows }));
    const stack = { id: newId('stack'), label: `${def.name} — reinforce`, text: `Put ${n} +1/+1 counters on target creature.`, effects: [{ kind: 'counter', targetId: target, counter: '+1/+1', amount: n }] };
    commit(game, { type: 'special-action', kind: 'reinforce', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} reinforces with ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind.startsWith('suspend:')) {
    const n = Number(kind.slice(8)) || 0;
    commit(game, { type: 'special-action', kind: 'suspend', time: n, playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} suspends ${def.name} with ${n} time counter${n === 1 ? '' : 's'}.` });
    return;
  }
  if (kind === 'level-up') {
    const stack = { id: newId('stack'), label: `${def.name} — level up`, text: 'Put a level counter on this.', effects: [{ kind: 'counter', bind: 'sourceId', counter: 'level', amount: 1 }] };
    commit(game, { type: 'special-action', kind: 'level-up', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} levels up ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'craft') {
    const spec = craftSpec(String(def.oracleText || ''));
    const rows = craftMaterials(game, player, card, spec).map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: c.zone === 'graveyard' ? 'Your graveyard' : 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId }));
    const picked = [].concat(ask('craft', () => ({ ...base, kind: 'choose-many', title: `${def.name} — craft`, prompt: `Exile ${spec.max === 99 ? `${spec.min} or more` : spec.min} ${spec.noun}${spec.min === 1 && spec.max === 1 ? '' : 's'} (other permanents you control or cards in your graveyard).`, options: rows, min: Math.min(spec.min, rows.length), max: Math.min(spec.max, rows.length) })) || []);
    if (picked.length < spec.min && !force) throw new GameError(`Craft needs ${spec.min} ${spec.noun}${spec.min === 1 ? '' : 's'}.`);
    const stack = { id: newId('stack'), label: `${def.name} — craft`, text: 'Return this card transformed under its owner\'s control.', effects: [{ kind: 'craft-return', targetId: card.instanceId }] };
    commit(game, { type: 'special-action', kind: 'craft', playerId: player.playerId, instanceId: card.instanceId, materialIds: picked, payment, stack, label: `${player.displayName} crafts ${def.name} with ${picked.map(id => defOf(game, rows.find(r => r.id === id))?.name || rows.find(r => r.id === id)?.label).join(', ')}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'embalm' || kind === 'eternalize') {
    const stack = { id: newId('stack'), label: `${def.name} — ${kind}`, text: kind === 'embalm' ? 'Create a token that\'s a copy of it, except it\'s a white Zombie with no mana cost.' : 'Create a token that\'s a copy of it, except it\'s a 4/4 black Zombie with no mana cost.', effects: [{ kind: 'embalm-token', targetId: card.instanceId, eternalize: kind === 'eternalize' }] };
    commit(game, { type: 'special-action', kind: 'scavenge', abilityKind: kind, playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} ${kind === 'embalm' ? 'embalms' : 'eternalizes'} ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'reconfigure' || kind === 'unconfigure') {
    let effects;
    if (kind === 'reconfigure') {
      const rows = candidatesFor(game, { kind: 'target', scope: 'target creature you control' }, player).filter(r => r.id !== card.instanceId);
      if (!rows.length && !force) throw new GameError('You control no other creature.');
      const target = ask('reconfigure', () => ({ ...base, kind: 'choose-one', targeting: true, title: `${def.name} — reconfigure`, prompt: 'Attach it to target creature you control.', options: rows }));
      effects = [{ kind: 'attach', equipmentId: card.instanceId, creatureId: target }];
    } else effects = [{ kind: 'unattach-self' }];
    const stack = { id: newId('stack'), label: `${def.name} — reconfigure`, text: kind === 'reconfigure' ? 'Attach to target creature you control.' : 'Unattach it.', effects };
    commit(game, { type: 'special-action', kind: 'scavenge-free', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} reconfigures ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'outlast') {
    const stack = { id: newId('stack'), label: `${def.name} — outlast`, text: 'Put a +1/+1 counter on this creature.', effects: [{ kind: 'counter', targetId: card.instanceId, counter: '+1/+1', amount: 1 }] };
    commit(game, { type: 'special-action', kind: 'outlast', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} uses outlast on ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'unearth') {
    const stack = { id: newId('stack'), label: `${def.name} — unearth`, text: 'Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield.',
      effects: [{ kind: 'return-self-graveyard' }, { kind: 'grant-keyword', bind: 'sourceId', keyword: 'Haste', enabled: true, expires: null }, { kind: 'unearth-mark' }] };
    commit(game, { type: 'special-action', kind: 'unearth', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} unearths ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'encore') {
    const stack = { id: newId('stack'), label: `${def.name} — encore`, text: 'For each opponent, create a token copy that attacks that opponent this turn if able. They gain haste. Sacrifice them at the beginning of the next end step.', effects: [{ kind: 'encore' }] };
    commit(game, { type: 'special-action', kind: 'scavenge', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} uses encore on ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'scavenge') {
    const n = Math.max(0, Number(String(def.power || '0').replace(/[^0-9-]/g, '') || 0));
    const rows = candidatesFor(game, { kind: 'target', scope: 'target creature' }, player);
    if (!rows.length && !force) throw new GameError('There is no creature to put the counters on.');
    const target = ask('scavenge', () => ({ ...base, kind: 'choose-one', targeting: true, title: `${def.name} — scavenge`, prompt: `Put ${n} +1/+1 counter${n === 1 ? '' : 's'} on target creature.`, options: rows }));
    const stack = { id: newId('stack'), label: `${def.name} — scavenge`, text: `Put ${n} +1/+1 counters on target creature.`, effects: [{ kind: 'counter', targetId: target, counter: '+1/+1', amount: n }] };
    commit(game, { type: 'special-action', kind: 'scavenge', playerId: player.playerId, instanceId: card.instanceId, payment, stack, label: `${player.displayName} scavenges ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'saddle') {
    const need = Number((row.ability.text.match(/Saddle (\d+)/i) || [])[1] || 0);
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && !c.tapped && /\bCreature\b/i.test(defOf(game, c)?.typeLine || ''))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: `power ${effectivePower(c, defOf(game, c), game)}`, instanceId: c.instanceId, definitionId: c.definitionId }));
    const picked = ask('saddle', () => ({ ...base, kind: 'choose-many', title: `${def.name} — saddle ${need}`, prompt: `Tap untapped creatures you control with total power ${need} or more.`, options: rows, min: 1, max: rows.length }));
    const total = picked.reduce((n, id) => { const c = player.deck.battlefield.find(x => x.instanceId === id); return n + (c ? Math.max(0, effectivePower(c, defOf(game, c), game)) : 0); }, 0);
    if (total < need && !force) throw new GameError(`Those creatures have total power ${total}; saddle ${need} needs ${need}.`);
    const stack = { id: newId('stack'), label: `${def.name} — saddle`, text: `${def.name} becomes saddled until end of turn.`, effects: [{ kind: 'become-saddled', ids: picked }] };
    commit(game, { type: 'special-action', kind: 'crew', saddle: true, playerId: player.playerId, instanceId: card.instanceId, crewIds: picked, payment: null, stack, label: `${player.displayName} saddles ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'crew') {
    const need = Number((row.ability.text.match(/Crew (\d+)/i) || [])[1] || 0);
    const rows = player.deck.battlefield.filter(c => c.instanceId !== card.instanceId && !c.tapped && /\bCreature\b/i.test(defOf(game, c)?.typeLine || ''))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: `power ${effectivePower(c, defOf(game, c), game)}`, instanceId: c.instanceId, definitionId: c.definitionId }));
    const picked = ask('crew', () => ({ ...base, kind: 'choose-many', title: `${def.name} — crew ${need}`, prompt: `Tap untapped creatures you control with total power ${need} or more.`, options: rows, min: 1, max: rows.length }));
    const total = picked.reduce((n, id) => { const c = player.deck.battlefield.find(x => x.instanceId === id); return n + (c ? Math.max(0, effectivePower(c, defOf(game, c), game)) : 0); }, 0);
    if (total < need && !force) throw new GameError(`Those creatures have total power ${total}; crew ${need} needs ${need}.`);
    const stack = { id: newId('stack'), label: `${def.name} — crew`, text: `${def.name} becomes an artifact creature until end of turn.`, effects: [{ kind: 'animate', bind: 'sourceId', addTypes: ['Artifact', 'Creature'], subtypes: [], keywords: [], colors: null, power: null, toughness: null, expires: 'cleanup' }] };
    commit(game, { type: 'special-action', kind: 'crew', playerId: player.playerId, instanceId: card.instanceId, crewIds: picked, payment: null, stack, label: `${player.displayName} crews ${def.name}.` });
    const top = (game.stack || []).find(x => x.id === stack.id);
    if (top) { top.name = def.name; top.text = stack.text; top.resolveReqs = []; }
    return;
  }
  if (kind === 'plot') {
    commit(game, { type: 'special-action', kind: 'plot', playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} plots ${def.name}.` });
    return;
  }
  if (kind === 'foretell') {
    commit(game, { type: 'special-action', kind: 'foretell', playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} foretells a card.` });
    return;
  }
  if (kind === 'turn-face-up') {
    commit(game, { type: 'special-action', kind: 'turn-face-up', playerId: player.playerId, instanceId: card.instanceId, payment, label: `${player.displayName} turns ${game.cardDefinitions[card.realDefinitionId]?.name || 'a creature'} face up.` });
    return;
  }
  if (kind === 'ninjutsu') {
    const cs = game.combatState;
    const blocked = new Set(Object.values(cs?.blocks || {}).flatMap(b => (b.assignments || []).map(a => a.attackerId)));
    const rows = (cs?.attackers || []).filter(a => a.playerId === player.playerId && !blocked.has(a.instanceId))
      .map(a => { const c = player.deck.battlefield.find(x => x.instanceId === a.instanceId); return c && ninjutsuReturnOkB205B(game, def, c) /* b205B */ && { id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: `attacking ${playerById(game, a.defenderId)?.displayName || ''}`, instanceId: c.instanceId, definitionId: c.definitionId }; }).filter(Boolean);
    if (!rows.length) throw new GameError('You have no unblocked attacker.');
    const back = ask('ninjutsu', () => ({ ...base, kind: 'choose-one', title: `${def.name} — ninjutsu`, prompt: 'Return an unblocked attacker to your hand.', options: rows }));
    commit(game, { type: 'special-action', kind: 'ninjutsu', playerId: player.playerId, instanceId: card.instanceId, returnId: back, payment, label: `${player.displayName} uses ninjutsu: ${def.name} enters tapped and attacking.` });
    return;
  }
  throw new GameError('That action is not available.');
}

// Who caused this trigger and by how much: "that player", "that much life", "that creature" (exported for tests).
export function triggerBindings(game, trigger) {
  const ev = trigger.event || {};
  // Who caused this trigger and by how much: "that player", "that much life".
  const bindings = { sourceId: trigger.sourceId, eventPlayer: ev.playerId || ev.controllerId || null, eventAmount: Number(ev.amount || 0), eventLast: ev.last || null, eventCard: ev.sourceId || trigger.sourceId, eventLinked: ev.sourceId && ev.sourceId === trigger.sourceId ? (ev.last?.linkedExile || null) : null, eventStackId: ev.stackId || null, eventManaValue: Number(ev.manaValue || 0), eventCounters: ev.last?.counters || null, eventDamage: Number(ev.last?.damage || 0), eventManaSpent: ev.manaSpent ?? null, eventManaFrom: ev.manaFrom || [], eventDefender: ev.defenderId || null, eventAttacks: ev.attacks || null, eventAuraControllers: ev.auraControllers || [], eventTypeLine: ev.typeLine || '', eventToken: !!ev.token, eventLooked: Number(ev.looked || 0) /* b194A: Elrond */ };
  if (/if that creature was dealt excess damage this turn, that creature's controller/i.test(String(trigger.abilityText || trigger.effectText || ''))) { bindings.b214Athat = ev.targetId || null; bindings.eventPlayer = ev.targetCtrlB188C || null; }   // b214A: Maarika: "that creature" is the one damaged
  if (ev.castXB181B !== undefined) bindings.castXB181B = ev.castXB181B;   // b181B
  if (ev.type === 'damage-permanent' || ev.type === 'combat-damage-creature') { bindings.damagedB188C = ev.targetId; bindings.damagedCtrlB188C = ev.targetCtrlB188C || null; }   // b188C: Spiteful Shadows
  if (ev.byPlayerId) bindings.byPlayerB188C = ev.byPlayerId;   // b188C: Fractured Loyalty
  if (ev.priorCastB135B != null) bindings.priorCastB135B = ev.priorCastB135B;   // b135B: Sentinel Tower "cast before that spell this turn"
  if (ev.type === 'leaves-battlefield') bindings.eventDestinationB137C = ev.destination || null;   // b137C: Taeko "if it didn't die"
  bindings.eventController = ev.controllerId || null;   // b120A: "its controller" / "that creature's controller" (not the damaged player)
  if (ev.type === 'leaves-battlefield' && ev.destination === 'graveyard' && ev.ownerId && /put into (?:a player's|an opponent's) graveyard/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventPlayer = ev.ownerId;   // b120C: Liability, Patron of the Nezumi: "that player" owns the graveyard
  if (ev.type === 'zone-change' && ev.to === 'hand' && ev.ownerId && /returned to a player's hand/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventPlayer = ev.ownerId;   // b121C: Warped Devotion "that player" is whose hand it went to
  if (ev.type === 'spell-cast' && /mana value equal to the number of [a-z+\/0-9-]+ counters on this [a-z]+, this [a-z]+ deals that much damage/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventAmount = Number(ev.manaValue || 0);   // b163B: Imminent Doom "that much damage" is the spell's mana value
  if (ev.type === 'spell-cast' && ev.symbolsB121C && /\b(white|blue|black|red|green) mana symbols? in its mana cost/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventAmount = Number(ev.symbolsB121C[{ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[String(trigger.abilityText || trigger.effectText).match(/\b(white|blue|black|red|green) mana symbols? in its mana cost/i)[1].toLowerCase()]] || 0);   // b121C: Namor: "that many"
  if (ev.last && ev.last.power != null && /\b(?:its|that creature'?s) power\b|\bit had power greater than\b|\bthe power of the creature that died\b/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.__lastPower = Math.max(0, Number(ev.last.power));   // b122C: Captain Marvel "gain life equal to its power": the creature as it left the battlefield
  if (ev.type === 'combat-damage-player' && /\b(?:surveil|scry|connives?) X, where X is the amount of damage it dealt to that player/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.X = Math.max(0, Number(ev.amount || 0));   // b152C: Desmond Miles, Mask of the Schemer
  if (ev.type === 'dies' && ev.last && ev.last.power != null && /mana value less than or equal to that creature'?s power/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventAmount = Math.max(0, Number(ev.last.power));   // b151B: Minn, "mana value … ≤ that creature's power" (hand-card fitsWords reads eventAmount)
  if (ev.type === 'dies' && ev.damagedByIds) bindings.eventDamagedByB179C = [...ev.damagedByIds];   // b179C: Brine Hag "each creature that dealt damage to it this turn"
  if (ev.type === 'dies' && ev.definitionId) bindings.eventDefinitionIdB161B = ev.definitionId;   // b161B: Verdant Succession "a card with the same name as that creature"
  if (ev.type === 'scry') bindings.eventLooked = Number(ev.looked ?? ev.amount ?? 0);   // b155A: Celeborn "for each card looked at while scrying this way"
  if (ev.type === 'spell-cast' && ev.kickCount) bindings.eventKickCountB191B = Number(ev.kickCount);   // b191B: Rumbling Aftershocks "the number of times that spell was kicked"
  bindings.eventWon = ev.won === true; bindings.eventOwner = ev.ownerId || null;   // b116C: "if you won" (clash), "its owner" (the creature that died)
  // b115: counters put on a card: "it"/"that creature" is the card that got them, not whoever put them.
  if (ev.type === 'counter-added' && ev.targetId) bindings.eventCard = ev.targetId;
  // "that creature": the other creature in a block, the creature dealt damage, otherwise the event's creature.
  // b115 review: "Whenever equipped creature blocks or becomes blocked by …, … that creature" (Wooden Stake): not the equipped creature itself.
  const host = ev.type === 'blocks' ? (game.players || []).flatMap(q => q.deck.battlefield || []).find(c => c.instanceId === trigger.sourceId)?.attachedTo || null : null;
  const other = [ev.attackerId, ev.blockerId].find(id => id && id !== trigger.sourceId && id !== host);
  if (ev.type === 'blocks' && ev.attackerId && ev.blockerId) { bindings.attackerB217A = ev.attackerId; bindings.blockerB217A = ev.blockerId; }   // b217A: Dead-Iron Sledge "destroy both creatures"
  if (ev.type === 'discard' && ev.byController && isDiscardCauseB190B(trigger.abilityText || trigger.effectText)) bindings.eventPlayer = ev.byController;   // b190B: Psychic Purge "that player" is whoever made you discard
  if (ev.type === 'becomes-target' || ev.type === 'player-targeted') { bindings.eventTargetedB122C = ev.type === 'player-targeted' ? ev.targetPlayerId : ev.sourceId; bindings.eventBySourceId = ev.bySourceId || null; bindings.eventByKind = ev.byKind || null; if (ev.byPlayerId) bindings.eventPlayer = ev.byPlayerId; }   // batch 6 review: "that player" / "its controller pays" is whoever targeted (Frost Titan)   // b116A: "counter that spell or ability" (Glyph Keeper)
  bindings.defendingPlayer = ev.defenderId || (game.combatState?.attackers || []).find(a => a.instanceId === (ev.sourceId || trigger.sourceId))?.defenderId || null;
  bindings.thatCard = other || (/damage/.test(ev.type || '') && ev.targetId && ev.targetId !== trigger.sourceId ? ev.targetId : null) || bindings.eventCard;
  if (ev.type === 'blocks' && ev.attackerId && /^(?:When|Whenever) (?:a|an|another|each) .+? becomes blocked\b(?! by)/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventCard = bindings.thatCard = ev.attackerId;   // b136B: She-Hulk "that Hero" is the creature that became blocked
  bindingsB214B(ev, bindings);   // b214B: Captain Marvel's counter kind
  bindingsB124C(ev, trigger.abilityText || trigger.effectText, bindings, game);   // b124C: Termination Facilitator, Liliana's Talent, Tetsuko Umezawa
  bindingsB125C(ev, trigger.abilityText || trigger.effectText, bindings, trigger);   // b125C: Bloodfeather Phoenix
  bindingsB205A(ev, trigger.abilityText || trigger.effectText, bindings);   // b205A: Heroic Feast
  bindingsB126C(ev, trigger.abilityText || trigger.effectText, bindings);   // b126C: Ghyrson Starn "that permanent or player"
  bindingsB165B(ev, trigger.abilityText || trigger.effectText, bindings, trigger);   // b165B: Stuffy Doll, Saskia "it"
  bindingsB167C(game, ev, trigger.abilityText || trigger.effectText, bindings, trigger);   // b167C: Varina / Honden / Shriekwood Devourer fix X
  if (ev.type === 'attacked-player') bindings.attackingPlayer192A = ev.controllerId;   // b192A: Breena "that attacking player"
  if (ev.type === 'attacked-player') bindings.eventAttackersB157B = /or a planeswalker they control/i.test(String(trigger.abilityText || trigger.effectText || '')) ? (ev.attackers || []) : (ev.directAttackers || []);   // b157B: Frenzied Gorespawn "those creatures gain menace"
  // b195C: Archnemesis "Whenever you attack enchanted player, that player loses 2 life": "that player" is the enchanted one, not the attacker
  if (ev.type === 'attackers-declared' && /^Whenever you attack enchanted player\b/i.test(String(trigger.abilityText || trigger.effectText || ''))) bindings.eventPlayer = (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === trigger.sourceId)?.attachedTo || null;
  bindB198A(game, ev, trigger.abilityText || trigger.effectText, bindings);   // b198A
  bindB197A(game, ev, trigger.abilityText || trigger.effectText, bindings);   // b197A: Greatbow Doyen
  if (ev.type === 'attackers-declared') bindings.eventAttacksB149C = ev.attacks || [];   // b149C: Firemane Commando "none of those creatures attacked you"
  if (ev.type === 'put-into-graveyard' || ev.type === 'enters-battlefield' || ev.type === 'manifest-dread' /* b195C */ || (ev.type === 'combat-damage-player' && ev.cardIds)) bindings.eventCardIds = ev.cardIds || (ev.sourceId ? [ev.sourceId] : []);   // b149C: every card of a "one or more cards are put into your graveyard" batch; b151C: also the creatures of an "enter" batch (Celes) and of a combat-damage batch (Descendants' Fury)
  bindingsB127C(ev, bindings);   // b127C: the colours of mana spent on a cumulative upkeep (Balduvian Fallen)
  if (ev.type === 'combat-damage-creature' && ev.targetControllerId) bindings.b147cTargetController = ev.targetControllerId;   // b147C: Soul Charmer "unless that creature's controller pays"
  return bindings;
}

// ---------------------------------------------------------------------------------------------
// Put the next waiting triggered ability on the stack

function runTrigger(game, op, ask) {
  const trigger = (game.pendingTriggers || []).find(t => t.id === op.args.triggerId);
  if (!trigger) return;
  const drop = () => { game.pendingTriggers = game.pendingTriggers.filter(t => t.id !== trigger.id); };
  const player = playerById(game, trigger.controllerId);
  if (!player || player.eliminated) return drop();
  const name = trigger.sourceName || 'Triggered ability';
  const base = { playerId: player.playerId, cancellable: false, source: name };
  const spec = trigger.special ? { special: trigger.special, amount: trigger.amount } : specialFromText(trigger.effectText);
  if (spec) { drop(); stackSpecial(game, player, trigger, spec); return; }
  let compiled = trigger.compiled, text = trigger.abilityText || trigger.effectText || '', optional = false, modeIndex = null;

  if (trigger.modal?.modes?.length) {
    const source = findInPlayer(player, trigger.sourceId)?.card || null;
    const modes = availableModalTriggerModes(source, trigger, game.turnNumber).modes;
    if (!modes.length) { log(game, `${name} triggers, but every mode has already been chosen this turn.`); return drop(); }
    modeIndex = ask('mode', () => ({ ...base, kind: 'choose-one', title: `${name} — triggered ability`, prompt: trigger.abilityText, options: modes.map(m => ({ id: m.index, label: m.text })) }));
    text = trigger.modal.modes[modeIndex];
    queueTriggers(game, { type: 'dilemma', controllerId: player.playerId, sourceId: trigger.sourceId || null });   // b115C: "Whenever you face a dilemma"
    const result = compileFor(text, name);
    compiled = withModalRiderB215A(name, trigger, result.compiled, compileFor); optional = result.optional;   // b215A: Glorfindel's +1/+1
  } else if (!compiled?.supported) {
    const result = compileFor(trigger.effectText, name);
    if (result.compiled.supported) { compiled = result.compiled; optional = result.optional; }
  }

  const bindings = triggerBindings(game, trigger);
  // b130C: "When this enters, create an X/X token" / "When this becomes monstrous, create X …": X is known (cast X / monstrosity X), never asked again.
  if (entryXB130C(game, trigger, bindings) && compiled?.supported) compiled = { ...compiled, requirements: (compiled.requirements || []).filter(r => !(r.kind === 'number' && r.bind === 'X')) };
  let resolve = [], guided = null, search = null;
  // "if an opponent controls more lands than you, you may search your library …" (Land Tax): checked now; if it fails, nothing happens.
  const iffSearch = !compiled?.supported && String(text).replace(/^[^,]*\b(?:When|Whenever|At)\b[^,]*,\s*/i, '').match(/^if (.+?), ((?:you may )?search your library.+)$/i);
  if (iffSearch && parseCondition(iffSearch[1])) {
    if (!checkCondition(game, player.playerId, iffSearch[1], { sourceId: trigger.sourceId })) { log(game, `${name} triggers, but its condition is not met.`); return drop(); }
    text = iffSearch[2];
  }
  // b192A: a Saga chapter's "Chapter I — Crescent Fang — Search your library …" went by hand: the chapter number and name come off first.
  const searchTextB192A = String(text).replace(/^Chapter [IVX, ]+ \u2014 (?:[A-Z][^\u2014.]{0,40} \u2014 )?/, '').replace(/^[^,]*\b(?:When|Whenever|At)\b[^,]*,\s*/i, '');
  if (!compiled?.supported && /^(?:you may )?search your library/i.test(searchTextB192A)) {
    search = librarySearchSpec(searchTextB192A);
    if (search) compiled = { supported: true, effects: [], requirements: [], unsupported: [] };
  }
  // "When X, if Y, …": the condition is checked now (it would not have triggered otherwise); the effect checks it again as it resolves.
  if (compiled?.supported && !trigger.modal?.modes?.length && interveningIfFails(game, player.playerId, compiled.effects, bindings)) { log(game, `${name} triggers, but its condition is not met.`); return drop(); }
  if (compiled?.supported) {
    const split = splitRequirements(compiled.requirements || []);
    resolve = split.resolve;
    try {
      gatherRequirements(game, { player, sourceName: name, cancellable: false, source: { ...(findCard(game, trigger.sourceId)?.card || {}), ...sourceOf(game.cardDefinitions[trigger.sourceDefinitionId]) } }, split.cast, bindings, ask, 'cast');   // b154A: the real card too, so "mana value less than or equal to this creature's power" reads its power (Dreadhorde Arcanist)
    } catch (error) {
      if (!(error instanceof NoLegalChoice)) throw error;
      log(game, `${name} triggers, but there is no legal target, so it does nothing.`);
      return drop();
    }
  } else {
    guided = guidedSpec(`${name} — resolve by hand`, text, compiled?.unsupported?.length ? compiled.unsupported : [text]);
    try {
      guided.targets = guidedTargets(game, player, game.cardDefinitions[trigger.sourceDefinitionId], text, bindings, ask, { cancellable: false });
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      log(game, `${name} triggers, but there is no legal target, so it does nothing.`);
      return drop();
    }
  }

  if (modeIndex !== null) {
    const source = findInPlayer(player, trigger.sourceId)?.card || null;
    try { if (source) recordModalTriggerModeChoice(source, trigger, game.turnNumber, modeIndex); } catch { /* mode ledger is best-effort */ }
  }
  drop();
  const stackId = newId('stack');
  commit(game, {
    type: 'put-trigger-stack', playerId: player.playerId, stackId, sourceId: trigger.sourceId, sourceDefinitionId: trigger.sourceDefinitionId,
    effects: compiled?.supported ? compiled.effects : [], effectBindings: bindings, abilityText: text, guidedResolution: guided,
    label: `${name} triggers.`
  });
  const top = (game.stack || []).find(x => x.id === stackId);
  if (top) { top.name = name; top.label = `${name} trigger`; top.text = text; top.resolveReqs = resolve; top.castReqs = compiled?.supported ? splitRequirements(compiled.requirements || []).cast : []; top.optional = optional; top.search = search; }
  if (compiled?.supported) announceTargets(game, player, splitRequirements(compiled.requirements || []).cast, bindings, trigger.sourceId, 'trigger');
}

// ---------------------------------------------------------------------------------------------
// Resolve the top of the stack

function runResolve(game, op, ask) {
  const top = stackTop(game);
  if (!top || top.id !== op.args.stackId) return;
  const player = playerById(game, top.controllerId);
  const name = top.name || top.label || 'Stack object';
  const base = { playerId: player.playerId, cancellable: false, source: name };
  if (top.special) return runSpecial(game, top, player, ask);
  // A copy "you may choose new targets for": its controller decides now, then chooses them.
  if (top.retarget && (top.castReqs || []).length) {
    const again = ask('retarget', () => ({ ...base, kind: 'confirm', title: `${name} — copy`, prompt: 'Choose new targets for the copy?', yesLabel: 'New targets', noLabel: 'Keep the targets' }));
    if (again) {
      const fresh = { ...(top.effectBindings || {}) };
      gatherRequirements(game, { player, sourceName: name, cancellable: false }, top.castReqs, fresh, ask, 'retarget');
      top.effectBindings = fresh;
    }
    top.retarget = false;
  }
  if (top.wardCountered) {
    game.stack = game.stack.filter(x => x.id !== top.id);
    sendCounteredSpell(game, top);
    log(game, `${name} is countered by ward.`);
    return;
  }

  if (top.optional) {
    const use = ask('optional', () => ({ ...base, kind: 'confirm', title: name, prompt: `${top.text}\n\nDo you want to use this effect?`, yesLabel: 'Yes', noLabel: 'No' }));
    if (!use) {
      top.effects = [];
      top.resolveReqs = [];
      top.search = null;
    }
  }

  let picks = [];
  if (top.search) {
    const spec = resolveSpecB211A(top.search, game, player.playerId, top.effectBindings || {}, { power: effectivePower }), filter = searchFilter(spec), count = searchCount(spec);   // b115X: b211A: "mana value X" becomes a number now
    const rows = player.deck.remainingLibrary.filter(c => filter(defOf(game, c)) && (spec.manaValue === undefined || Number(defOf(game, c)?.manaValue ?? 0) === spec.manaValue));   // transmute: the same mana value
    const options = rows.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    if (options.length && spec.shareLandType) {
      // b202S: Myriad Landscape: the second card is offered only if it shares a land type with the first.
      picks = [].concat(ask('search', () => ({ ...base, kind: 'choose-many', private: true, title: `${name} — search your library`, prompt: `Choose the first ${spec.label} (you may choose none).`, options, min: 0, max: 1, searchable: true })) || []);
      const first = rows.find(c => c.instanceId === picks[0]);
      const more = first ? options.filter(o => o.id !== first.instanceId && sharesLandType(defOf(game, first), defOf(game, rows.find(c => c.instanceId === o.id)))) : [];
      if (more.length) picks = [...picks, ...[].concat(ask('search:2', () => ({ ...base, kind: 'choose-many', private: true, title: `${name} — search your library`, prompt: 'Choose a second one that shares a land type (or none).', options: more, min: 0, max: 1, searchable: true })) || [])];
    } else if (options.length) {
      const min = spec.exact && !spec.optional ? Math.min(count, options.length) : spec.optional || count > 1 ? 0 : 1;   // b202S: "search for two cards"
      picks = ask('search', () => ({
        ...base, kind: 'choose-many', private: true, title: `${name} — search your library`,
        prompt: `Choose ${spec.anyNumber ? `any number of ${spec.label.replace(/\bcard\b(?!.*\bcard\b)/, 'cards')}` : count > 1 ? `${min === count ? '' : 'up to '}${count} ${spec.label.replace(/\bcard\b(?!.*\bcard\b)/, 'cards')}` : `a ${spec.label}`}${min === 0 ? ' (you may choose none)' : ''}.`,
        options, min, max: Math.min(count, options.length), searchable: true
      }));
    }
  }
  // "Its controller may search their library for a basic land card …": that player chooses (before the target leaves).
  const theirSearch = (top.effects || []).find(e => e.kind === 'their-search');
  // "Each player searches their library for a basic land card …" (Field of Ruin): every player, in turn order, chooses.
  const searches = [];
  if (theirSearch) {
    let who = [];
    if (theirSearch.each) {
      const order = game.players.filter(p => !p.eliminated), at = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
      who = [...order.slice(at), ...order.slice(0, at)];
    } else if (theirSearch.playersB180A) {
      // b180A: Scheming Symmetry: each of the two target players searches.
      who = theirSearch.playersB180A.map(b => playerById(game, (top.effectBindings || {})[b])).filter(p => p && !p.eliminated);
    } else if (theirSearch.playerBind) {
      // b150A: Varragoth: "Target player searches their library for a card, then shuffles and puts that card on top."
      const one = playerById(game, (top.effectBindings || {})[theirSearch.playerBind]);
      if (one && !one.eliminated) who = [one];
    } else if (theirSearch.eachExiled) {
      // b150A: Winds of Abandon overloaded: one search for each creature that will be exiled, by that creature's controller.
      const order = game.players.filter(p => !p.eliminated), at = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
      for (const p of [...order.slice(at), ...order.slice(0, at)]) if (p.playerId !== player.playerId) for (const c of p.deck.battlefield || []) if (/\bCreature\b/.test(defOf(game, c)?.typeLine || '')) who.push(p);
    } else {
      const targetId = (top.effectBindings || {})[theirSearch.bind];
      const hit = (game.players || []).map(p => ({ p, c: (p.deck.battlefield || []).find(c => c.instanceId === targetId) })).find(x => x.c);
      const one = hit ? playerById(game, hit.c.controllerId || hit.p.playerId) : null;
      if (one) who = [one];
    }
    const fits = theirSearch.filter === 'any card' ? (() => true) : theirSearch.filter === 'land' ? (t => /\bLand\b/.test(t)) : theirSearch.filter === 'basic-type land' ? (t => /\bLand\b/.test(t) && /\b(?:Plains|Island|Swamp|Mountain|Forest)\b/.test(t)) : (t => /\bbasic\b/i.test(t) && /\bland\b/i.test(t));
    if (theirSearch.others) who = who.filter(p => p.playerId !== player.playerId);   // b159C: Hired Giant "each other player"
    let nth = 0;
    for (const searcher of who) {
      const taken = new Set(searches.map(x => x.pick));   // b150A: two searches by one player never take the same card
      const sameNameB161B = theirSearch.sameNameDef ? game.cardDefinitions?.[(top.effectBindings || {})[theirSearch.sameNameDef]]?.name : null;   // b161B: Verdant Succession "a card with the same name as that creature"
      const rows = searcher.deck.remainingLibrary.filter(c => !taken.has(c.instanceId) && fits(defOf(game, c)?.typeLine || '') && (!theirSearch.sameNameDef || (!!sameNameB161B && defOf(game, c)?.name === sameNameB161B)))
        .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Land', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
      const pick = ask(theirSearch.each || theirSearch.playersB180A /* b180A */ ? `their-search:${searcher.playerId}` : theirSearch.eachExiled ? `their-search:${searcher.playerId}:${nth++}` : 'their-search', () => ({ playerId: searcher.playerId, cancellable: false, private: true, kind: 'choose-many', source: name, title: `${name} — search your library`,
        prompt: theirSearch.toHand ? (rows.length ? 'Choose a card to put into your hand (or none). Your library is shuffled after.' : 'Your library is empty.') /* b155C: Maralen / Mornsong Aria */ : theirSearch.toTop ? (rows.length ? 'Choose a card. Your library is shuffled and that card is put on top.' : 'Your library is empty.') : rows.length ? `${theirSearch.optional === false ? 'Put' : 'You may put'} a ${theirSearch.sameNameDef ? `card named ${sameNameB161B}` : `${theirSearch.filter === 'land' ? '' : 'basic '}land card`} onto the battlefield${theirSearch.tapped ? ' tapped' : ''}. Your library is shuffled after.` : `Your library has no ${theirSearch.sameNameDef ? 'card with that name' : `${theirSearch.filter === 'land' ? '' : 'basic '}land card`}. It is shuffled.`, options: rows, min: theirSearch.optional === false ? Math.min(1, rows.length) : 0, max: Math.min(1, rows.length), searchable: true }))[0] || null;
      searches.push({ searcher, pick });
    }
  }
  // Connive as the last step: draw now, ask the discard after the draw (own op, runConnive), so replaced draws and draw
  // effects come first. Not asked up front. (Connive followed by more steps keeps the up-front question.)
  {
    const fx = top.effects || [], n = fx.length, [d, x, c] = fx.slice(-3);
    if (n >= 3 && d?.kind === 'draw' && x?.kind === 'discard' && x.cardsBind && c?.kind === 'connive-counters' && c.cardsBind === x.cardsBind) {
      top.effects = [...fx.slice(0, -3), d, { kind: 'connive-defer', bind: c.bind, amount: c.amount ?? d.amount, ...(c.optionalTarget ? { optionalTarget: true } : {}) }];
      top.resolveReqs = (top.resolveReqs || []).filter(r => r.bind !== x.cardsBind);
    }
  }
  const bindings = { ...(top.effectBindings || {}), selfStackId: top.id, selfFromZone: top.fromZone || null };
  if (top.convokedB158C?.length) bindings.convokedB181B = [...top.convokedB158C];   // b181B: Everything Comes to Dust
  castBindingsB188C(top, bindings);   // b188C
  castInfoB206B(top, bindings);   // b206B
  if (top.kind === 'spell') bindings.colorsSpentB190C = [...(top.colorsSpent || [])];   // b190C: "if {W} was spent to cast this spell" was never true as an instant or sorcery resolved
  bindings.manaSpentB187C = top.kind === 'spell' && !top.isCopy ? Number(top.manaSpentCount || 0) : 0;   // b187C: Ashaya's Enduring Bond
  if (recheckXTargetsB206C(game, top, bindings)) {   // b206C: rule 608.2b, the only "mana value X" target is no longer legal
    game.stack = game.stack.filter(x => x.id !== top.id);
    sendCounteredSpell(game, top);
    log(game, `${name} has no legal target left, so it does not resolve.`);
    return;
  }
  gatherRequirements(game, { player, sourceName: name, cancellable: false }, top.resolveReqs || [], bindings, ask, 'resolve');
  // "… unless that player pays {1}": ask them; if they pay, the effect does not happen.
  const unless = (top.effects || []).find(e => e.kind === 'unless-pays' && !(e.b184BCorrupt && corruptedB184(game, bindings[e.b184BCorrupt])) && !(e.b206BDragon && beheldB206B(bindings)) /* b206B: Silumgar's Scorn */ && /* b184B: Bring the Ending */ !(e.b138AoppGy && oppGraveAtLeastB138A(game, player.playerId, e.b138AoppGy)));   // b138A: Anticognition asks no payment once an opponent has eight cards in the graveyard
  // b155B: "Counter target spell unless its controller pays {N}" (Mana Leak, Power Sink): a spell has no event player, so the payer is the controller of the targeted spell.
  if (unless && unless.payerBind === 'eventPlayer' && (!bindings.eventPlayer || unless.b172Aspell)) {   // b172A: Hope-Ender Coatl (a cast trigger has an event player: the caster), the payer is still the spell's controller
    const cs = (top.effects || []).find(e => e.kind === 'counter-spell' && e.bind), tgt = cs && (game.stack || []).find(x => x.id === bindings[cs.bind]); if (tgt?.controllerId) bindings.eventPlayer = tgt.controllerId; }
  for (const e of top.effects || []) if (e.kind === 'b199A-spell-controller') bindings.b199Apayer = (game.stack || []).find(x => x.id === bindings[e.bind])?.controllerId || player.playerId;   // b199A: Divert, known before the payment is asked
  const payer = unless ? playerById(game, bindings[unless.payerBind]) : null;
  if (unless && unless.b160Cgy && payer && !payer.eliminated) {
    // b160C: Grip of Amnesia, "unless its controller exiles all cards from their graveyard": the cost is payable with an empty graveyard.
    const gy = (payer.deck.graveyard || []).length;
    const pay = !gy ? 'pay' : ask('unless-pays', () => ({ playerId: payer.playerId, cancellable: false, kind: 'choose-one', source: name, title: `${name} — exile your graveyard?`,
      prompt: `${top.text || name}\n\nExile all ${gy} card${gy === 1 ? '' : 's'} from your graveyard to stop it?`, options: [{ id: 'pay', label: `Exile ${gy} card${gy === 1 ? '' : 's'}` }, { id: 'no', label: 'Don\u2019t exile' }] }));
    if (pay === 'pay') { exileGraveyardB160C(game, payer.playerId, e => queueTriggers(game, e)); bindings.unlessPaid = true; }
  } else if (unless && unless.b178Alife && payer && !payer.eliminated) {
    // b178A: Tyrannize "unless they pay 7 life": the payer chooses; they can pay only with at least that much life.
    const n = Number(unless.b178Alife), can = Number(payer.life || 0) >= n;
    const pay = ask('unless-pays', () => ({ playerId: payer.playerId, cancellable: false, kind: 'choose-one', source: name, title: `${name} — pay ${n} life?`,
      prompt: `${top.text || name}\n\nPay ${n} life (you have ${Number(payer.life || 0)})?`, options: [{ id: 'pay', label: `Pay ${n} life`, disabled: !can }, { id: 'no', label: 'Don\u2019t pay' }] }));
    if (pay === 'pay' && can) { commit(game, { type: 'pay-mana', playerId: payer.playerId, payment: [], lifeCost: n, label: `${payer.displayName} pays ${n} life.` }); bindings.unlessPaid = true; }
  } else if (unless && payer && !payer.eliminated) {
    let cost = unless.cost;
    if (unless.b213Bdragon || unless.b213Bgraveyard) cost = costB213B(game, unless, bindings, top.controllerId || player.playerId);   // b213B: Dispelling Exhale, Swallowed by Leviathan
    if (unless.b187ChostMv) cost = hostCostB187C(game, bindings.sourceId);   // b187C: Soul Tithe
    if (unless.b190Bcounter) cost = `{${Number((game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === bindings.sourceId)?.counters?.[unless.b190Bcounter] || 0)}}`;   // b190B: Energy Vortex
    if (unless.b189Cscent) cost = `{${(bindings.revealedB189C || []).length}}`;   // b189C: Scent of Brine, Brine Seer
    // batch 103 review: "unless its controller pays {1} for each …" (Spell Stutter, Rune Snag): the count is a set-x effect that runs
    // only on resolution, after this payment is asked, so the cost read {0} and the spell was never countered. Count it now.
    const setXB103r = unless.xFromPower ? (() => { const fx = top.effects || [], i = fx.indexOf(unless); return fx.slice(0, i < 0 ? 0 : i).reverse().find(e => e.kind === 'set-x'); })() : null;
    if (setXB103r) { const n = Math.max(0, Number(resolveAmountB103r(game, top.controllerId || player.playerId, setXB103r.amount, bindings)) || 0); cost = `{${n}}`; bindings.X = n; }
    else if (unless.xFromPower && top.kind === 'spell' && bindings.X != null) cost = `{${Math.max(0, Number(bindings.X) || 0)}}`;   // b155B: Power Sink's {X} is the X paid for the spell, not a power
    else if (unless.xFromPower) {
      const src = (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === bindings.sourceId);
      cost = `{${Math.max(0, Number(src ? effectivePower(src, defOf(game, src), game) : 0))}}`;
    }
    const plan = planMana(playerManaAvailability(payer, game), cost, 0, { lifeAvailable: 0 });
    const pay = cost === '{0}' ? 'pay' : ask('unless-pays', () => ({ playerId: payer.playerId, cancellable: false, kind: 'choose-one', source: name, title: `${name} — pay ${cost}?`,
      prompt: `${top.text || name}\n\n${unless.b145Bdo ? `Pay ${cost} to ${unless.b145Bdo === 'draw' ? 'draw a card' : unless.b145Bdo === 'b148C-prevent' ? 'prevent all combat damage it would deal this turn' : unless.b145Bdo === 'b175B-untap' ? 'untap the enchanted creature' : 'draw a card at the next end step'}?` : `Pay ${cost} to stop it?`}`,   // b145B: Unifying Theory / Horn of Plenty
      options: [{ id: 'pay', label: `Pay ${cost}`, disabled: !plan.ok }, { id: 'no', label: 'Don\u2019t pay' }] }));
    if (pay === 'pay' && plan.ok) {
      if (cost !== '{0}') commit(game, { type: 'pay-mana', playerId: payer.playerId, payment: plan.chosen, label: `${payer.displayName} pays ${cost}.` });
      bindings.unlessPaid = true;
    }
  }

  // "You may pay {4}. If you do, …": the controller chooses, and pays now.
  const mayPay0 = (top.effects || []).find(e => e.kind === 'may-pay');
  const mayPay = mayPay0?.b189Bcard && !(player.deck.hand || []).length ? null /* b189B: Wolf of Devil's Breach, no card to discard */ : mayPay0?.b148ChandCost ? ((player.deck.hand || []).length ? { ...mayPay0, cost: `{${(player.deck.hand || []).length}}` } : null) : mayPayCostB189C(game, mayPay0, bindings.sourceId);   // b189C: Primordial Ooze
  if (mayPay0?.b148ChandCost && !(player.deck.hand || []).length) bindings.mayPaid = true;   // b148C: an empty hand costs {0}: nothing to ask
  // Springheart Nantuko: "you may pay {1}{G} if this permanent is attached to a creature you control" — not asked otherwise.
  const attachedOk = !mayPay?.onlyIfAttached || (() => { const src = (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === bindings.sourceId); const host = src?.attachedTo && player.deck.battlefield.find(c => c.instanceId === src.attachedTo); return !!host && /\bCreature\b/.test(defOf(game, host)?.typeLine || ''); })();
  // b183A: Ezio, "you may pay … if that player has 10 or less life": not asked (and not paid) otherwise.
  const lifeOkB183A = mayPay?.b183AifLife == null || Number((game.players || []).find(p => p.playerId === bindings.eventPlayer)?.life ?? Infinity) <= mayPay.b183AifLife;
  if (mayPay && attachedOk && mayPay.doText) {
    // Echo / Cumulative upkeep paid with an action: do it (once per age counter) or sacrifice the permanent.
    const pay = ask('may-pay', () => ({ ...base, kind: 'choose-one', title: `${name} — pay the cost?`, prompt: `${top.text || name}`,
      options: [{ id: 'pay', label: mayPay.doLabel || `Pay: ${mayPay.doText}` }, { id: 'no', label: 'Don\u2019t pay (sacrifice it)' }] }));
    if (pay === 'pay') {
      // The cost's own choices (which creature to sacrifice, which card to discard), asked only when paying; if they can't
      // be made, it isn't paid.
      let paid = true;
      if (mayPay.doReqs?.length) {
        try { gatherRequirements(game, { player, sourceName: name, source: base.source, cancellable: false }, mayPay.doReqs, bindings, ask, 'maypay'); }
        catch (e) { if (e instanceof NoLegalChoice) paid = false; else throw e; }
      }
      if (paid) bindings.mayPaid = true;
    }
  } else if (mayPay && attachedOk && lifeOkB183A) {
    // b169C: Madame Null "pay life equal to its power": the entering creature's power now; the amount paid is kept for "that many".
    const evC = mayPay.lifeFrom === 'b169C-event-power' ? (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === (bindings.eventCard?.instanceId || bindings.eventCard)) : null;
    const life = mayPay.lifeFrom === 'b169C-event-power' ? Math.max(0, evC ? Number(effectivePower(evC, defOf(game, evC), game)) || 0 : 0) : Number(mayPay.lifeCost || 0), energy = Number(mayPay.energy || 0);
    if (mayPay.lifeFrom === 'b169C-event-power') bindings.mayPaidLife = life;
    // Energy the same ability gives first ("you get {E}{E}, then you may pay eight {E}") counts; the energy is paid as that step
    // resolves (effects.js), after the energy is gained.
    const fx = top.effects || [], gain = fx.slice(0, fx.indexOf(mayPay)).filter(e => e.kind === 'player-counter' && e.counter === 'energy' && (!e.scope || e.scope === 'you') && typeof e.amount === 'number').reduce((a, e) => a + e.amount, 0);
    const haveE = Number(player.counters?.energy || 0) + gain;
    const plan = planMana(playerManaAvailability(player, game), mayPay.cost || '{0}', 0, { lifeAvailable: Math.max(0, Number(player.life || 0) - life) });
    const can = plan.ok && Number(player.life || 0) >= life && haveE >= energy;
    const what = [mayPay.cost, energy ? `${energy} energy (you will have ${haveE})` : '', life ? `${life} life` : ''].filter(Boolean).join(' and ');
    // b119C: "Cumulative upkeep {W} or {U}": the other way to pay (costAlts), each its own option.
    const alts = (mayPay.costAlts || []).map(c => ({ cost: c, plan: planMana(playerManaAvailability(player, game), c, 0, { lifeAvailable: Math.max(0, Number(player.life || 0) - life) }) }));
    const pay = ask('may-pay', () => ({ ...base, kind: 'choose-one', title: `${name} — pay ${what}?`, prompt: `${top.text || name}`,
      options: [{ id: 'pay', label: `Pay ${what}`, disabled: !can, sub: can ? '' : 'You cannot pay this now.' }, ...alts.map((a, i) => ({ id: `pay-alt${i}`, label: `Pay ${a.cost}`, disabled: !a.plan.ok, sub: a.plan.ok ? '' : 'You cannot pay this now.' })), { id: 'no', label: 'Don\u2019t pay' }] }));
    if (pay === 'pay' && can) {
      gatherPaidB188A(game, top, player, bindings, ask);   // b188A: Rootwater Thief's search, asked only once "pay" is chosen (before the mana is taken, so the replay still can pay)
      commit(game, { type: 'pay-mana', playerId: player.playerId, payment: plan.chosen, lifeCost: life, label: `${player.displayName} pays ${what.replace(/ \(you will have \d+\)/, '')}.` });
      bindings.mayPaid = true; bindings.mayPaidColors = colorCountsB127C(plan.chosen);   // b127C: Balduvian Fallen (mana spent this way)
    } else if (/^pay-alt\d+$/.test(String(pay)) && alts[Number(String(pay).slice(7))]?.plan.ok) {
      const a = alts[Number(String(pay).slice(7))];
      commit(game, { type: 'pay-mana', playerId: player.playerId, payment: a.plan.chosen, lifeCost: life, label: `${player.displayName} pays ${a.cost}.` });
      bindings.mayPaid = true;
    }
  }

  gatherPaidB189B(game, top, player, bindings, ask, { option: c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }) });   // b189B
  gatherB190A(game, top, player, bindings, ask);   // b190A: choices made as it resolves
  gatherB212B(game, top, player, bindings, ask);   // b212B
  gatherB213B(game, top, player, bindings, ask);   // b213B
  gatherB212C(game, top, player, bindings, ask);   // b212C
  gatherB213C(game, top, player, bindings, ask);   // b213C
  gatherB214B(game, top, player, bindings, ask);   // b214B
  gatherB215C(game, top, player, bindings, ask, { plan: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), commit: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b215C
  gatherB216C(game, top, player, bindings, ask, { plan: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), commit: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b216C
  gatherB217B(game, top, player, bindings, ask, { plan: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), commit: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b217B
  gatherB217C(game, top, player, bindings, ask);   // b217C
  gatherB214C(game, top, player, bindings, ask);   // b214C
  gatherB215B(game, top, player, bindings, ask);   // b215B
  gatherB216B(game, top, player, bindings, ask);   // b216B
  gatherB217A(game, top, player, bindings, ask);   // b217A
  gatherB211C(game, top, player, bindings, ask, { plan: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), commit: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b211C
  gatherB203B(game, top, player, bindings, ask);   // b203B
  gatherB191A(game, top, player, bindings, ask);   // b191A: choices made as it resolves
  gatherB192A(game, top, player, bindings, ask);   // b192A: choices made as it resolves
  gatherB200A(game, top, player, bindings, ask);   // b200A: Mist of Stagnation
  gatherB193A(game, top, player, bindings, ask);   // b193A: choices made as it resolves
  gatherB213A(game, top, player, bindings, ask);   // b213A: choices made as it resolves
  gatherB194A(game, top, player, bindings, ask);   // b194A: choices made as it resolves
  gatherB195A(game, top, player, bindings, ask);   // b195A: choices made as it resolves
  gatherB196A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b196A
  gatherB199B(game, top, player, bindings, ask);   // b199B
  gatherB200B(game, top, player, bindings, ask);   // b200B
  gatherB201A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: 0 }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b201A
  gatherB201B(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b201B
  gatherB202C(game, top, player, bindings, ask);   // b202C
  gatherB203C(game, top, player, bindings, ask);   // b203C
  gatherB204B(game, top, player, bindings, ask, reqs => gatherRequirements(game, { player, sourceName: name, cancellable: false }, reqs, bindings, ask, 'b204B'));   // b204B
  gatherB205B(game, top, player, bindings, ask);   // b205B
  gatherB198A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b198A
  gatherB197A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b197A
  gatherB209C(game, top, player, bindings, ask);   // b209C
  gatherB210A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: 0 }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b210A
  gatherB210B(game, top, player, bindings, ask);   // b210B
  gatherB208B(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }), targets: reqs => { try { gatherRequirements(game, { player, sourceName: name, source: base.source, cancellable: false }, reqs, bindings, ask, 'b208B'); return true; } catch (e) { if (e instanceof NoLegalChoice) return false; throw e; } } });   // b208B
  // b192A: Well of Lost Dreams "you may pay {X}" up to the life gained; asked before the mana is taken so the replay can still pay.
  if ((top.effects || []).some(e => e.kind === 'b192A-well')) {
    const pays = n => planMana(playerManaAvailability(player, game), `{${n}}`, 0, { lifeAvailable: Math.max(0, Number(player.life || 0)) });
    let max = Math.max(0, Number(bindings.eventAmount || 0));
    while (max > 0 && !pays(max).ok) max--;
    const n = max > 0 ? Math.min(max, Math.max(0, Number(ask('b192A-well', () => ({ ...base, kind: 'number', title: `${name} — pay {X}?`, prompt: 'Pay how much? You draw that many cards.', min: 0, max }))) || 0)) : 0;
    if (n > 0) commit(game, { type: 'pay-mana', playerId: player.playerId, payment: pays(n).chosen, lifeCost: 0, label: `${player.displayName} pays {${n}}.` });
    bindings.b192Apaid = n;
  }
  gatherB191B(game, top, player, bindings, ask);   // b191B
  gatherB192B(game, top, player, bindings, ask);   // b192B
  gatherB193B(game, top, player, bindings, ask);   // b193B
  gatherB195C(game, top, player, bindings, ask);   // b195C
  gatherB194B(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b194B
  if ((top.effects || []).some(e => e.kind === 'b196B-pay-x-lost')) {   // b196B: Mortarion's "pay {X}", paid before the effects run
    const pays = n => planMana(playerManaAvailability(player, game), `{${n}}`, 0, { lifeAvailable: Math.max(0, Number(player.life || 0)) });
    bindings.b196BplanFor = pays;
    bindings.b196Bpay = n => commit(game, { type: 'pay-mana', playerId: player.playerId, payment: pays(n).chosen, lifeCost: 0, label: `${player.displayName} pays {${n}}.` });
  }
  gatherB196B(game, top, player, bindings, ask);   // b196B
  delete bindings.b196BplanFor; delete bindings.b196Bpay;   // b196B
  if ((top.effects || []).some(e => e.kind === 'b197B-shanna')) {   // b197B: "you may pay {X}", paid before the effects run
    const pays = n => planMana(playerManaAvailability(player, game), `{${n}}`, 0, { lifeAvailable: Math.max(0, Number(player.life || 0)) });
    bindings.b197BplanFor = pays;
    bindings.b197Bpay = n => commit(game, { type: 'pay-mana', playerId: player.playerId, payment: pays(n).chosen, lifeCost: 0, label: `${player.displayName} pays {${n}}.` });
  }
  gatherB197B(game, top, player, bindings, ask);   // b197B
  delete bindings.b197BplanFor; delete bindings.b197Bpay;   // b197B
  gatherB198B(game, top, player, bindings, ask);   // b198B
  gatherB206B(game, top, player, bindings, ask);   // b206B
  gatherB207B(game, top, player, bindings, ask);   // b207B
  gatherB199A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b199A
  gatherB202A(game, top, player, bindings, ask);   // b202A
  gatherB205A(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b205A
  gatherB199C(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b199C: choices made as it resolves
  gatherB207C(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b207C
  gatherB195B(game, top, player, bindings, ask, { planMana: (p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) }), pay: (p, plan, label) => commit(game, { type: 'pay-mana', playerId: p.playerId, payment: plan.chosen, lifeCost: 0, label }) });   // b195B
  gatherB182C(game, top, player, bindings, ask, reqs => gatherRequirements(game, { player, sourceName: name, cancellable: false }, reqs, bindings, ask, 'b182C'));   // b182C: asks that depend on what was paid or on the board as this resolves

  // Dredge: for each card a player would draw from this, that player may dredge instead (asked of that player now, done as it
  // resolves): the controller ("draw two"), every player ("each player draws"), the opponents, or the target player.
  const drawsFor = new Map();
  for (const e of (top.effects || []).filter(x => x.kind === 'draw' && !x.forPlayerBind && typeof x.amount === 'number')) {
    const sc = e.scope || 'you', alive = (game.players || []).filter(p => !p.eliminated);
    const who = sc === 'you' ? [player] : ['each-player', 'all'].includes(sc) ? alive : sc === 'opponents' ? alive.filter(p => p.playerId !== player.playerId)
      : (e.bind || e.playerId) ? [playerById(game, e.playerId || bindings[e.bind])].filter(Boolean) : [];
    for (const p of who) drawsFor.set(p.playerId, (drawsFor.get(p.playerId) || 0) + e.amount);
  }
  const dredgePlan = {};
  for (const [pid, draws] of drawsFor) {
    const who = playerById(game, pid), plan = [];
    for (let k = 0; k < Math.min(draws, 10); k++) {
      const options = dredgeOptions(game, who).filter(o => !plan.some(x => x.id === o.id));
      if (!options.length) break;
      const v = ask(pid === player.playerId ? `dredge:${k}` : `dredge:${pid}:${k}`, () => ({ ...base, playerId: pid, kind: 'choose-one', title: `${name} — draw ${k + 1}`, prompt: 'Draw the card, or dredge instead (mill and return the dredge card to your hand)?', options: [{ id: 'draw', label: 'Draw' }, ...options.map(o => ({ id: o.id, label: `Dredge ${o.name} (mill ${o.n})` }))] }));
      plan.push(v === 'draw' ? null : options.find(o => o.id === v));
    }
    if (plan.some(Boolean)) dredgePlan[pid] = plan;
  }
  if (Object.keys(dredgePlan).length) bindings.dredgePlan = dredgePlan;

  // Everything is answered: apply.
  if (top.search) {
    const spec = top.search;
    top.searchResult = {
      instanceId: picks[0] || null, to: spec.destination, position: spec.destination === 'library' ? 'top' : undefined,
      entersTapped: spec.entersTapped, shuffle: spec.shuffle, untapIfLandsAtLeast: spec.untapIfLandsAtLeast,
      instanceIds: picks.slice(), split: !!spec.split   // b202S: every chosen card goes to the destination (Cultivate splits)
    };
  }
  top.effectBindings = bindings;
  const card = top.kind === 'spell' || (top.kind === 'spell-copy' && !/Instant|Sorcery/i.test(defOf(game, top.card)?.typeLine || '')) /* b192C: a copied permanent spell enters as a token */ ? top.card : null;
  const cardDef = card ? defOf(game, card) : null;
  try {
    commit(game, { type: 'resolve-stack', playerId: player.playerId });
  } catch (error) {
    // The engine restored the game. Hand this one to the players instead of getting stuck.
    const still = stackTop(game);
    if (still && still.id === op.args.stackId) {
      still.searchResult = null;
      still.guidedResolution = guidedSpec(`${name} — resolve by hand`, still.text || '', [error?.message || 'This effect could not be applied automatically.']);
      noteCorrection(game, { kind: 'engine-error', card: name, text: still.text || '', error: String(error?.message || error || '').slice(0, 300) });
    }
    return;
  }

  for (const { searcher, pick: theirPick } of searches) {
    const lib = searcher.deck.remainingLibrary;
    const i = theirPick ? lib.findIndex(c => c.instanceId === theirPick) : -1;
    if (theirSearch.toHand) {   // b155C: "searches their library for a card, puts it into their hand, then shuffles" (that player's own hand)
      if (i >= 0) { const [found] = lib.splice(i, 1); found.zone = 'hand'; searcher.deck.hand.push(found); log(game, `${searcher.displayName} puts a card from their library into their hand.`); }
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      queueTriggers(game, { type: 'library-searched', playerId: searcher.playerId, controllerId: searcher.playerId });
      continue;
    }
    if (theirSearch.toTop) {   // b150A: shuffle, then the found card goes on top
      const [found] = i >= 0 ? lib.splice(i, 1) : [];
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      if (found) { lib.unshift(found); log(game, `${searcher.displayName} puts a card on top of their library.`); }
      queueTriggers(game, { type: 'library-searched', playerId: searcher.playerId, controllerId: searcher.playerId });
      continue;
    }
    if (theirSearch.b159Cdecline && i < 0) continue;   // b159C: a player who chose not to search neither shuffles nor searches (Hired Giant)
    if (i >= 0) {
      const [land] = lib.splice(i, 1);
      Object.assign(land, { zone: 'battlefield', tapped: !!theirSearch.tapped, controllerId: searcher.playerId, enteredTurn: game.turnNumber, controlSinceTurn: game.turnNumber });
      if (theirSearch.stun) land.counters = { ...(land.counters || {}), stun: Number(land.counters?.stun || 0) + 1 };   // b153B: Magmatic Hellkite "… tapped with a stun counter on it"
      searcher.deck.battlefield.push(land);
      log(game, `${searcher.displayName} puts ${defOf(game, land)?.name || 'a basic land'} onto the battlefield${theirSearch.tapped ? ' tapped' : ''}.`);
      queueTriggers(game, { type: 'enters-battlefield', sourceId: land.instanceId, definitionId: land.definitionId, controllerId: searcher.playerId, ownerId: land.ownerId, typeLine: defOf(game, land)?.typeLine || '' });
    } else log(game, `${searcher.displayName} finds no basic land.`);
    for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
    queueTriggers(game, { type: 'library-searched', playerId: searcher.playerId, controllerId: searcher.playerId });
  }

  if (picks.length) log(game, `${player.displayName} finds ${plural(picks.length, 'card')} with ${name}.`);
  else if (top.search) log(game, `${player.displayName} searches with ${name} and finds nothing.`);

  if (card && cardDef && card.zone === 'battlefield') {
    if (top.attachTo && top.reanimate) {
      // The enchanted creature card returns to the battlefield under this Aura's controller, and the Aura is attached to it.
      const hit = (game.players || []).map(q => ({ q, c: (q.deck.graveyard || []).find(x => x.instanceId === top.attachTo) })).find(x => x.c);
      if (hit) {
        commit(game, { type: 'move-card', playerId: hit.q.playerId, instanceId: top.attachTo, to: 'battlefield', controllerId: player.playerId, label: `${defOf(game, hit.c)?.name} returns to the battlefield under ${player.displayName}'s control.` });
        attach(game, card.instanceId, top.attachTo);
      } else attach(game, card.instanceId, null);
    } else if (top.attachTo) attach(game, card.instanceId, top.attachTo);
    if (card.attachedTo) queueTriggers(game, { type: 'attached', sourceId: card.instanceId, hostId: card.attachedTo, typeLine: cardDef.typeLine || '', controllerId: player.playerId, hostControllerId: (game.players || []).flatMap(q => q.deck.battlefield || []).find(c => c.instanceId === card.attachedTo)?.controllerId || null });   // b115C: an Aura entering attached
    const text = String(cardDef.oracleText || '');
    card.counters = card.counters || {};
    // Cast from suspend: a creature has haste (as long as you control it).
    if (card.suspendCast) { delete card.suspendCast; delete card.suspended; card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'keyword', keyword: 'Haste', enabled: true }]; }
    if (['dash', 'blitz'].includes(top.castMode)) {
      card.temporaryEffects = card.temporaryEffects || [];
      card.temporaryEffects.push({ kind: 'keyword', keyword: 'Haste', enabled: true, expires: 'cleanup' });
    }
    if (top.castMode === 'impending') card.counters.time = Number(card.counters.time || 0) + impendingCountB126C(text);   // b126C: Impending N: it enters with N time counters
    const escapes = text.match(/escapes with (a|an|one|two|three|four|five|\d+) ([+-]\d+\/[+-]\d+) counters?/i);
    if (top.castMode === 'escape' && escapes) card.counters[escapes[2]] = Number(card.counters[escapes[2]] || 0) + (Number(escapes[1]) || NUMBER_WORDS[escapes[1].toLowerCase()] || 1);
    const kicked = text.match(/enters(?: the battlefield)? with (?:a|an|one) ([+-]\d+\/[+-]\d+|[A-Za-z]+) counters? on it for each time it was kicked/i);
    if (kicked && top.kickCount) card.counters[kicked[1]] = Number(card.counters[kicked[1]] || 0) + Number(top.kickCount);
    const kickedPlain = text.match(/If (?:it|this creature) was kicked, it enters(?: the battlefield)? with (a|an|one|two|three|four|five|\d+) ([+-]\d+\/[+-]\d+|[A-Za-z]+) counters? on it/i);
    if (kickedPlain && top.kicked) card.counters[kickedPlain[2]] = Number(card.counters[kickedPlain[2]] || 0) + (Number(kickedPlain[1]) || NUMBER_WORDS[kickedPlain[1].toLowerCase()] || 1);
    if (/\bSaga\b/i.test(cardDef.typeLine || '')) {
      const start = Number(top.asEntersChoices?.readAhead || 1);
      if (start > 1) { card.counters.lore = start - 1; }   // read ahead: only the chosen chapter triggers
      addLore(game, card, 1);
    }
    // Epochrasite: "enters with three +1/+1 counters on it if you didn't cast it from your hand" (only when it came from elsewhere).
    const notFromHand = /counters? on it if you didn'?t cast it from your hand/i.test(text) && top.fromZone === 'hand';
    const listB183B = entryCounterListB183B(cardDef);   // b183B: "enters with a +1/+1 counter, a flying counter, … on it" (Agent's Toolkit)
    for (const c of listB183B || []) card.counters[c.counter] = Number(card.counters[c.counter] || 0) + c.amount;
    const counters = /for each time it was kicked/i.test(text) || notFromHand || listB183B ? null : entersWithCountersSpec(cardDef);
    if (top.manaSpentCount != null) card.manaSpentCount = Number(top.manaSpentCount) || 0;   // b131A: "earthbend X, where X is the amount of mana spent to cast her" (Toph) reads it when it enters
    if (top.convokedB158C?.length) card.convokedB158C = [...top.convokedB158C];   // b158C: Venerated Loxodon "each creature that convoked it"
    card.castModeB143C = top.castMode || 'normal';   // b143C: "if its spectacle cost was paid" (Rafter Demon, Rix Maadi Reveler) reads how it was cast as it enters
    if (top.castMode === 'b204B-web') game.b204Bweb = { ...(game.b204Bweb || {}), [card.instanceId]: game.turnNumber };   // b204B: Spiders-Man, read even if it has already left
    if (top.grantsB158A?.length) { card.temporaryGrants = [...(card.temporaryGrants || []), ...top.grantsB158A.map(text => ({ text, until: 'permanent', turn: game.turnNumber }))]; card.grantedText = [...(card.grantedText || []), ...top.grantsB158A]; }   // b158A: Thief of Existence, a cast trigger's "gains …" stays with the permanent
    if (top.effectBindings?.X !== undefined && top.effectBindings?.X !== null) card.castX = Number(top.effectBindings.X) || 0;   // b130C: "create half X Food tokens" (The Goose Mother) reads the X it was cast with
    if (counters) {
      const amount = counters.amount === 'X' ? Number(top.effectBindings?.X || 0) : Number(counters.amount || 0);
      card.counters = card.counters || {};
      card.counters[counters.counter] = Number(card.counters[counters.counter] || 0) + amount;
    }
    entryBonusB185A(game, card);   // b185A: Gluttonous Hellkite's counters from its cast trigger
    if (/Planeswalker/i.test(cardDef.typeLine || '') && Number(cardDef.loyalty) > 0) {
      card.counters = card.counters || {};
      card.counters.loyalty = Number(cardDef.loyalty);
    }
    { const n = landsLoyaltyB184C(game, cardDef, (game.players || []).find(p => p.playerId === card.controllerId)); if (n !== null) card.counters = { ...(card.counters || {}), loyalty: n }; }   // b184C: Dakkon, Shadow Slayer
    // Keyword counters as it enters: Vanishing N (time), Fading N (fade), Modular N (+1/+1), Bloodthirst N (+1/+1 if an
    // opponent lost life this turn).
    const kw = String(cardDef.oracleText || '').replace(/\([^()]*\)/g, '');
    const kc = (re, counter, ok = true) => { const m = kw.match(re); if (m && ok) { card.counters = card.counters || {}; card.counters[counter] = Number(card.counters[counter] || 0) + Number(m[1]); } };
    kc(/(?:^|\n)\s*Vanishing (\d+)/i, 'time');
    kc(/(?:^|\n)\s*Fading (\d+)/i, 'fade');
    kc(/(?:^|\n)\s*Modular (\d+)/i, '+1/+1');
    // "sacrifice it unless {G} was spent to cast it" (Plaxmanta): the colours spent stay with the permanent while it stays.
    if (top.colorsSpent) card.colorsSpent = [...top.colorsSpent];
    if (top.treasureManaB206B) card.treasureManaB206B = top.treasureManaB206B;   // b206B: Marut
    if (top.b153AcSpent) card.b153AcSpent = true;   // b153A
    if (top.colorCounts) card.colorCounts = { ...top.colorCounts };   // b119B: Adamant
    // Sunburst: a +1/+1 counter (a creature) or a charge counter for each colour of mana spent to cast it.
    if ((/(?:^|\n)\s*Sunburst\b/i.test(kw) || top.sunburstB202B /* b202B: Lux Artillery */) && (top.colorsSpent || []).length) { card.counters = card.counters || {}; const k = /\bCreature\b/.test(cardDef.typeLine || '') ? '+1/+1' : 'charge'; card.counters[k] = Number(card.counters[k] || 0) + top.colorsSpent.length; }
    kc(/(?:^|\n)\s*Bloodthirst (\d+)/i, '+1/+1', (game.players || []).some(q => q.playerId !== player.playerId && game.lostLifeTurn?.[q.playerId] === game.turnNumber));
    if (top.bloodthirstB204B && (game.players || []).some(q => q.playerId !== player.playerId && game.lostLifeTurn?.[q.playerId] === game.turnNumber)) card.counters = { ...(card.counters || {}), '+1/+1': Number(card.counters?.['+1/+1'] || 0) + top.bloodthirstB204B };   // b204B: Bloodlord of Vaasgoth
  }
}

// ---------------------------------------------------------------------------------------------
// Physical draw: the player picks which card they drew from their real deck.

/**
 * "As Deadpool enters, you may exchange his text box and another creature's." (engine/text-box.js): its controller picks a creature, the
 * two swap rules text, and what the new text says about entering happens (choices, counters, tapped). Then the "enters" event goes out.
 * Nothing is targeted, so hexproof and shroud don't matter. Creatures that came in by the same effect can't be picked.
 */
function runTextSwap(game, op, ask) {
  const { cardId, event } = op.args;
  const go = () => queueTriggers(game, { ...event, textSwapDone: true });
  const player = playerById(game, op.playerId), card = (player?.deck.battlefield || []).find(c => c.instanceId === cardId);
  if (!card) return go();   // it left before anything else could happen
  const def = defOf(game, card), rows = (game.players || []).flatMap(q => (q.deck.battlefield || []).map(c => ({ q, c, d: defOf(game, c) })))
    .filter(x => x.c !== card && /\bCreature\b/.test(x.d?.typeLine || '') && !(event.resolutionId && x.c.enteredWith === event.resolutionId));
  const id = rows.length ? ask('text-swap', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-one', source: def.name, title: `${def.name} — as it enters`, searchable: true,
    prompt: `You may exchange ${def.name}'s text box and another creature's. Each keeps its own name, types, power and toughness, and gets the other's rules text for as long as it stays on the battlefield.`,
    options: rows.map(({ q, c, d }) => ({ id: c.instanceId, label: d.name, sub: `${q.playerId === player.playerId ? 'Yours' : q.displayName} · ${String(d.oracleText || 'No rules text').replace(/\s*\([^()]*\)/g, '').replace(/\n/g, ' / ')}`, instanceId: c.instanceId, definitionId: c.definitionId })),
    allowNone: true, noneLabel: 'Keep its own text box' })) : null;
  const other = rows.find(x => x.c.instanceId === id);
  if (!other) { log(game, `${def.name} enters with its own text box${rows.length ? '' : ' (no other creature to exchange with)'}.`); return go(); }
  const boxOf = c => textBoxOf(textBase(c, plainDefOf(game, c))), mine = boxOf(card), theirs = boxOf(other.c);
  const fresh = applyTextBox(textBase(card, plainDefOf(game, card)), theirs);
  const choices = askAsEnters(game, player, fresh, (key, spec) => ask(key, () => ({ ...spec(), cancellable: false })), fresh.name);
  // Every answer is in: exchange.
  card.textBox = theirs;
  other.c.textBox = mine;
  refreshManaSource(game, player, card);
  refreshManaSource(game, other.q, other.c);
  log(game, `${def.name} and ${other.d.name} (${other.q.displayName}) exchange text boxes.`, { playerId: player.playerId });
  if (choices) applyEntersChoices(game, card, choices);
  textEnters(game, card, fresh, choices, def.name);
  go();
}
/** What rules text a permanent got as it entered (an exchanged text box, a copied card) does right then: enters tapped, with counters. */
function textEnters(game, card, fresh, choices, name) {
  const text = String(fresh.oracleText || '').replace(/\([^()]*\)/g, '');
  const put = (name, n) => { if (n > 0) { card.counters = card.counters || {}; card.counters[name] = Number(card.counters[name] || 0) + n; } };
  if (/(?:^|\n)[^\n.]*? enters(?: the battlefield)? tapped\b(?! unless)/i.test(text)) card.tapped = true;
  const counters = /counters? on it (?:for each|if|where|unless|equal)/i.test(text) ? null : entersWithCountersSpec(fresh);
  if (counters && counters.amount !== 'X') put(counters.counter, Number(counters.amount));
  else if (!choices && / enters(?: the battlefield)? with [^.\n]*counter/i.test(text) && !counters) log(game, `${name}: put the counters its new text says it enters with on it by hand.`);
  for (const [kw, name] of [['Vanishing', 'time'], ['Fading', 'fade'], ['Modular', '+1/+1']]) put(name, Number(text.match(new RegExp(`(?:^|\\n)\\s*${kw} (\\d+)`, 'i'))?.[1] || 0));
}
function runEntry(game, op, ask) {
  const player = playerById(game, op.playerId);
  runAsEnters(game, op, ask, { ask: copy => askAsEnters(game, player, copy, (key, spec) => ask(`copy:${key}`, () => ({ ...spec(), cancellable: false })), copy.name),
    apply: (card, copy, choices) => { if (choices) applyEntersChoices(game, card, choices); textEnters(game, card, copy, choices, copy.name); } });
}
/** The definition before any overlay (the face it shows). */
function plainDefOf(game, card) { const base = game.cardDefinitions?.[card.definitionId]; return Number.isInteger(card.activeFaceIndex) ? faceDefinition(base, card.activeFaceIndex) || base : base; }

/** The legend rule (704.5j): two or more legendary permanents with the same name under one player — which ones break it. */
export function legendRuleViolation(game) {
  for (const p of (game.players || []).filter(q => !q.eliminated)) {
    const byName = new Map();
    for (const c of p.deck.battlefield || []) {
      const d = defOf(game, c);
      if (!/\bLegendary\b/.test(d?.typeLine || '') || /Legend rule doesn'?t apply/i.test(d?.oracleText || '')) continue;
      byName.set(d.name, [...(byName.get(d.name) || []), c]);
    }
    for (const [name, cards] of byName) if (cards.length > 1) return { playerId: p.playerId, name, ids: cards.map(c => c.instanceId) };
  }
  return null;
}
/** Its controller chooses the one to keep; the others are put into their owners' graveyards (not sacrificed). */
function runLegendRule(game, op, ask) {
  const v = legendRuleViolation(game);
  if (!v || v.playerId !== op.playerId) return;
  const player = playerById(game, v.playerId);
  const keep = ask('legend', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-one', source: v.name, title: `${v.name} — the legend rule`,
    prompt: `You control more than one ${v.name}. Choose the one to keep; the others go to the graveyard.`,
    options: v.ids.map(id => { const c = player.deck.battlefield.find(x => x.instanceId === id); return { id, label: v.name, sub: `${c?.tapped ? 'tapped' : 'untapped'}${Object.keys(c?.counters || {}).length ? `, ${Object.entries(c.counters).map(([k, n]) => `${n} ${k}`).join(', ')}` : ''}`, instanceId: id, definitionId: c?.definitionId }; }) }));
  for (const id of v.ids) if (id !== keep) commit(game, { type: 'move-card', playerId: player.playerId, instanceId: id, to: 'graveyard', label: `${v.name} is put into the graveyard (the legend rule).` });
}
/** Cards in the graveyard that can dredge now (Dredge N, with at least N cards in the library). */
export function dredgeOptions(game, player) {
  return (player.deck.graveyard || []).map(c => { const m = String(defOf(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '').match(/(?:^|\n)\s*Dredge (\d+)/i); return m && player.deck.remainingLibrary.length >= Number(m[1]) ? { id: c.instanceId, n: Number(m[1]), name: defOf(game, c)?.name || 'Card' } : null; }).filter(Boolean);
}
/** The turn's draw when a dredge card could replace it: the player chooses. */
function runDredgeDraw(game, op, ask) {
  const player = playerById(game, op.playerId);
  const options = dredgeOptions(game, player);
  const v = options.length ? ask('dredge', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-one', source: 'Draw', title: 'Draw a card',
    prompt: 'Draw, or dredge instead (mill and return the dredge card to your hand)?', options: [{ id: 'draw', label: 'Draw a card' }, ...options.map(o => ({ id: o.id, label: `Dredge ${o.name} (mill ${o.n})` }))] })) : 'draw';
  const pick = options.find(o => o.id === v);
  if (pick) commit(game, { type: 'dredge', playerId: player.playerId, instanceId: pick.id, amount: pick.n, label: `${player.displayName} dredges ${pick.name} (mills ${pick.n}).` });
  else commit(game, { type: 'draw', playerId: player.playerId, label: `${player.displayName} draws a card.` });
}
/** Connive (701.50): after the draw, the player chooses the discard(s); a +1/+1 counter for each nonland card discarded. */
function runConnive(game, op, ask) {
  const { creatureId, amount } = op.args;
  const player = playerById(game, op.playerId);
  const hit = creatureId ? (game.players || []).map(p => ({ p, c: (p.deck.battlefield || []).find(c => c.instanceId === creatureId) })).find(x => x.c) : null;
  const cname = hit ? defOf(game, hit.c)?.name : 'It';
  if (op.args.drawFirst) commit(game, { type: 'draw', playerId: player.playerId, label: `${player.displayName} draws a card.` });   // b192A: Lethal Scheme, each convoker draws then discards in turn
  const hand = player.deck.hand, need = Math.min(amount, hand.length);
  const ids = need === 0 ? [] : need === hand.length ? hand.map(c => c.instanceId)
    : [].concat(ask('connive', () => ({ playerId: player.playerId, cancellable: false, kind: 'choose-many', private: true, source: cname, title: `${cname} — Connive`,
      prompt: `${player.displayName}: choose ${plural(need, 'card')} to discard.`,
      options: hand.map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || 'Your hand', instanceId: c.instanceId, definitionId: c.definitionId })), min: need, max: need })));
  let nonland = 0;
  for (const id of ids) {
    const i = hand.findIndex(c => c.instanceId === id); if (i < 0) continue;
    const [c] = hand.splice(i, 1); c.zone = 'graveyard'; player.deck.graveyard.push(c);
    const typeLine = defOf(game, c)?.typeLine || '';
    if (!/\bLand\b/.test(typeLine)) nonland++;
    queueTriggers(game, { type: 'discard', playerId: player.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine });
  }
  // If the creature left the battlefield, the discard still happened; it just gets no counter (701.50b).
  const live = creatureId ? (game.players || []).map(p => (p.deck.battlefield || []).find(c => c.instanceId === creatureId)).find(Boolean) : null;
  if (live && nonland) {
    live.counters = live.counters || {}; live.counters['+1/+1'] = Number(live.counters['+1/+1'] || 0) + nonland;
    queueTriggers(game, { type: 'counter-added', sourceId: live.instanceId, controllerId: live.controllerId, counter: '+1/+1', amount: nonland });
  }
  log(game, `${cname} connives${live && nonland ? ` and gets ${plural(nonland, '+1/+1 counter')}` : ''}.`);
  queueTriggers(game, { type: 'connives', sourceId: creatureId, controllerId: op.args.controllerId || player.playerId, playerId: player.playerId, amount });
}

function runDrawChoice(game, op, ask) {
  const player = playerById(game, op.playerId);
  const rows = player.deck.remainingLibrary;
  if (!rows.length) return;
  const byDef = new Map();
  for (const c of rows) if (!byDef.has(c.definitionId)) byDef.set(c.definitionId, c);
  const id = ask('draw', () => ({
    playerId: player.playerId, cancellable: false, kind: 'choose-one', private: true, source: 'Draw', title: 'Draw a card',
    prompt: 'Draw from your real deck, then choose the card you drew.', searchable: true,
    options: [...byDef.values()].map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })).sort((a, b) => a.label.localeCompare(b.label))
  }));
  const i = rows.findIndex(c => c.instanceId === id);
  if (i > 0) rows.unshift(rows.splice(i, 1)[0]);
  commit(game, { type: 'draw', playerId: player.playerId, label: `${player.displayName} draws a card.` });
}


// ---------------------------------------------------------------------------------------------
// Keyword triggers resolved with choices: cascade, storm, discover, venture, the initiative.

/** Add lore counters to a Saga; each chapter reached triggers. */
export function addLore(game, card, amount = 1) {
  card.counters = card.counters || {};
  const from = Number(card.counters.lore || 0), to = from + amount;
  card.counters.lore = to;
  queueTriggers(game, { type: 'lore-counter', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: card.controllerId, from, to });
}

/** Trigger text that names one of these actions. */
export function specialFromText(text) {
  const t = String(text || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  let m;
  if (/^venture into the dungeon\.?$/i.test(t)) return { special: 'venture' };
  if (/^you take the initiative\.?$/i.test(t)) return { special: 'initiative' };
  if (/^venture into undercity\.?$/i.test(t)) return { special: 'initiative-venture' };
  if ((m = t.match(/^discover (\d+)\.?$/i))) return { special: 'discover', amount: Number(m[1]) };
  return null;
}

const SPECIAL_LABEL = { 'b203B-iron': 'Search', 'b203B-solstice': 'Solstice Revelations', /* b203B */ ripple: 'Ripple' /* b191C */, rebound: 'Rebound', madness: 'Madness', miracle: 'Miracle', suspend: 'Suspend', soulbond: 'Soulbond', exploit: 'Exploit', 'initiative-venture': 'Venture into Undercity', cascade: 'Cascade', storm: 'Storm', discover: 'Discover', venture: 'Venture into the dungeon', initiative: 'The initiative' };

/** Which room the player ventures into (asks for the dungeon and branch; changes nothing). */
function ventureChoice(game, player, ask, { undercity = false } = {}) {
  const base = { playerId: player.playerId, cancellable: false, source: 'Dungeon' };
  const current = player.dungeon && DUNGEONS[player.dungeon.name] ? player.dungeon : null;
  if (!current) {
    const name = undercity ? 'Undercity' : ask('venture:dungeon', () => ({
      ...base, kind: 'choose-one', title: 'Venture into the dungeon', prompt: 'Choose a dungeon to enter.',
      options: Object.entries(DUNGEONS).filter(([, d]) => !d.initiativeOnly).map(([id, d]) => ({ id, label: id, sub: `${Object.keys(d.rooms).length} rooms` }))
    }));
    return { name, room: DUNGEONS[name].start };
  }
  const next = DUNGEONS[current.name].rooms[current.room]?.next || [];
  if (next.length <= 1) return { name: current.name, room: next[0] || DUNGEONS[current.name].start, fresh: !next.length };
  const room = ask('venture:room', () => ({
    ...base, kind: 'choose-one', title: `${current.name} — next room`, prompt: 'Choose the room to move into.',
    options: next.map(r => ({ id: r, label: r, sub: DUNGEONS[current.name].rooms[r].text }))
  }));
  return { name: current.name, room };
}

function enterRoom(game, player, { name, room, fresh }) {
  if (fresh) player.dungeonsCompleted = Number(player.dungeonsCompleted || 0) + 1;
  const dungeon = DUNGEONS[name], info = dungeon.rooms[room];
  player.dungeon = { name, room };
  log(game, `${player.displayName} ventures into ${room} (${name}).`);
  if (!info.next.length) {
    player.dungeon = null;
    player.dungeonsCompleted = Number(player.dungeonsCompleted || 0) + 1;
    log(game, `${player.displayName} completes ${name}.`);
    queueTriggers(game, { type: 'dungeon-completed', playerId: player.playerId, controllerId: player.playerId });   // b116C: "Whenever you complete a dungeon"
  }
  game.pendingTriggers = game.pendingTriggers || [];
  game.pendingTriggers.push({
    id: newId('trigger'), controllerId: player.playerId, sourceId: null, sourceDefinitionId: null, sourceName: `${room} (${name})`,
    abilityId: `room-${room}`, abilityText: info.text, effectText: info.text, modal: null,
    compiled: compileEffectText(info.text, { sourceName: room }), event: null, createdAt: new Date().toISOString()
  });
}

function setDesignation(game, player, status) {
  for (const p of game.players) p.statuses = (p.statuses || []).filter(s => s.toLowerCase() !== status.toLowerCase());
  player.statuses = [...(player.statuses || []), status];
  if (/^monarch$/i.test(status)) queueTriggers(game, { type: 'becomes-monarch', playerId: player.playerId, controllerId: player.playerId });   // b116C
}

/** Put a special trigger on the stack (its choices come when it resolves). */
function stackSpecial(game, player, trigger, spec) {
  const stackId = newId('stack');
  const name = trigger.sourceName || SPECIAL_LABEL[spec.special] || 'Ability';
  commit(game, {
    type: 'put-trigger-stack', playerId: player.playerId, stackId, sourceId: trigger.sourceId, sourceDefinitionId: trigger.sourceDefinitionId,
    effects: [], effectBindings: { sourceId: trigger.sourceId }, abilityText: trigger.abilityText, guidedResolution: null, label: `${name} triggers.`
  });
  const top = (game.stack || []).find(x => x.id === stackId);
  if (top) Object.assign(top, {
    name, label: `${name} — ${SPECIAL_LABEL[spec.special]}`, text: trigger.abilityText || SPECIAL_LABEL[spec.special],
    special: spec.special, amount: spec.amount ?? trigger.amount ?? null, spellStackId: trigger.spellStackId || null,
    b202ATreasures: trigger.b202ATreasures || null /* b202A */, manaValue: trigger.manaValue ?? null, stormCount: trigger.stormCount ?? null, copyIfB159B: trigger.copyIfB159B ?? null, madnessCost: trigger.madnessCost ?? null, event: trigger.event ? structuredClone(trigger.event) : null, resolveReqs: []
  });
}

/** Reveal from the top until a nonland card that passes `fits`; physical decks ask which card was hit. */
function revealUntil(game, player, ask, fits, key, title) {
  const lib = player.deck.remainingLibrary;
  if (game.rulesConfig?.physicalDraw) {
    const rows = lib.filter(c => fits(defOf(game, c)));
    if (!rows.length) return { hit: null, revealed: [] };
    const id = ask(`${key}:hit`, () => ({
      playerId: player.playerId, cancellable: false, kind: 'choose-one', private: true, searchable: true, source: title, title,
      prompt: 'Reveal cards from your real deck until you hit one that qualifies, then choose it. Put the rest on the bottom in a random order.',
      options: [...new Map(rows.map(c => [c.definitionId, c])).values()].map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Card', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }))
    }));
    return { hit: lib.find(c => c.instanceId === id) || null, revealed: [], physical: true };
  }
  const i = lib.findIndex(c => fits(defOf(game, c)));
  return { hit: i >= 0 ? lib[i] : null, revealed: i >= 0 ? lib.slice(0, i) : lib.slice() };
}

function runSpecial(game, top, player, ask) {
  const base = { playerId: player.playerId, cancellable: false, source: top.name };
  const special = top.special;
  let after = () => {};

  if (String(special).startsWith('b203B-')) { after = runSpecialB203B(game, top, player, ask, base, { revealUntil, log }) || after; } else if (special === 'ripple') { after = rippleB191C(game, top, player, ask, base, defOf, log); } else if (special === 'cascade' || special === 'discover') {   // b191C: ripple
    const limit = special === 'cascade' ? Number(top.manaValue || 0) - 1 : Number(top.amount || 0);
    const fits = d => d && !isLand(d) && Number(d.manaValue ?? d.cmc ?? 0) <= limit;
    const { hit, revealed } = revealUntil(game, player, ask, fits, special, `${top.name} — ${SPECIAL_LABEL[special]}`);
    let choice = 'none';
    if (hit) {
      const hd = defOf(game, hit);
      choice = ask(`${special}:cast`, () => ({
        ...base, kind: 'choose-one', title: `${SPECIAL_LABEL[special]} — ${hd?.name}`, definitionId: hit.definitionId,
        prompt: `You hit ${hd?.name}. Cast it without paying its mana cost?`,
        options: [{ id: 'cast', label: `Cast ${hd?.name} free` }, { id: 'no', label: special === 'discover' ? 'Put it into your hand' : 'Don’t cast it' }]
      }));
    }
    after = () => {
      const lib = player.deck.remainingLibrary;
      const take = id => { const i = lib.findIndex(c => c.instanceId === id); return i >= 0 ? lib.splice(i, 1)[0] : null; };
      const rest = revealed.map(c => take(c.instanceId)).filter(Boolean);
      if (hit) {
        const card = take(hit.instanceId);
        if (choice === 'no' && special === 'discover') { card.zone = 'hand'; player.deck.hand.push(card); }
        else if (choice === 'no') rest.push(card);
        else { card.zone = 'exile'; player.deck.exile.push(card); game.flow.freeCast = { playerId: player.playerId, instanceId: card.instanceId }; }
      }
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const c of rest) { c.zone = 'library'; lib.push(c); }
      log(game, hit ? `${player.displayName} ${SPECIAL_LABEL[special].toLowerCase()}s into ${defOf(game, hit)?.name}${choice === 'cast' ? ' and casts it' : choice === 'no' && special === 'discover' ? ' and puts it into their hand' : ''}.` : `${player.displayName} reveals no qualifying card.`);
      // b202A: Hit the Mother Lode: a Treasure, tapped, for each point the discovered card is short of 10.
      if (special === 'discover' && top.b202ATreasures && hit) { const short = limit - Number(defOf(game, hit)?.manaValue ?? defOf(game, hit)?.cmc ?? 0); if (short > 0) applyEffects(game, player.playerId, treasuresB202A(short)); }
      if (special === 'discover') queueTriggers(game, { type: 'discover', playerId: player.playerId, controllerId: player.playerId, amount: limit });   // b195C: Curator of Sun's Creation
    };
  } else if (special === 'storm') {
    const original = (game.stack || []).find(x => x.id === top.spellStackId);
    const count = top.copyIfB159B && top.copyIfB159B !== 'b187C-may' /* b187C */ && !(top.copyIfB159B === 'b183C-morbid' ? conditionHolds(game, player.playerId, { kind: 'condition', ...parseCondition('a creature died this turn') }, {}) /* b183C: Malicious Affliction */ : top.copyIfB159B === 'b204B-descend8' ? (player.deck.graveyard || []).filter(c => !/\b(?:Instant|Sorcery)\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0])).length >= 8 /* b204B: Bygone Marvels */ : top.copyIfB159B === 'b175C-gained-life' ? lifeGainedB116A(game, player.playerId) > 0 : controlsB159B(game, player, top.copyIfB159B)) ? 0 : Number(top.stormCount || 0);   // b159B: "copy it if you control …" is checked as the trigger resolves
    const copies = [];
    if (original) {
      for (let i = 0; i < count; i++) {
        const bindings = { ...(original.effectBindings || {}) };
        const reqs = (original.castReqs || []).filter(r => r.kind !== 'number');
        if (reqs.length) {
          const keep = ask(`storm:${i}:keep`, () => ({ ...base, kind: 'choose-one', title: `Storm — copy ${i + 1} of ${count}`, prompt: 'Keep the same targets or choose new ones?', options: [{ id: 'same', label: 'Same targets' }, { id: 'new', label: 'New targets' }, ...(top.copyIfB159B === 'b183C-morbid' ? [{ id: 'none', label: 'Don\u2019t copy' }] : [])] }));
          if (keep === 'new') {
            try { gatherRequirements(game, { player, sourceName: original.name, cancellable: false }, reqs, bindings, ask, `storm${i}`); } catch (error) { if (!(error instanceof NoLegalChoice)) throw error; }
          }
          if (keep === 'none') continue;   // b183C
        }
        if (top.copyIfB159B === 'b187C-may' && ask(`storm:${i}:may`, () => ({ ...base, kind: 'choose-one', title: `${original.name} — copy it?`, prompt: 'You may copy this spell.', options: [{ id: 'yes', label: 'Copy it' }, { id: 'no', label: 'Don\u2019t copy' }] })) !== 'yes') continue;   // b187C: Social Snub
        copies.push(bindings);
      }
    }
    after = () => {
      for (const bindings of copies) {
        const copy = structuredClone(original);
        copy.id = newId('stack');
        copy.kind = 'spell-copy';
        copy.isCopy = true;
        copy.effectBindings = bindings;
        copy.card = { ...copy.card, instanceId: newId('copy'), token: true, zone: 'stack' };
        copy.label = `Copy of ${original.name}`;
        copy.name = `Copy of ${original.name}`;
        game.stack.push(copy);
      }
      log(game, original ? `Storm copies ${original.name} ${plural(copies.length, 'time')}.` : 'Storm does nothing: the spell has left the stack.');
    };
  } else if (special === 'rebound') {
    const card = (player.deck.exile || []).find(c => c.instanceId === top.sourceId);
    const choice = card ? ask('rebound', () => ({ ...base, kind: 'choose-one', title: `${top.name} — rebound`, definitionId: card.definitionId, prompt: `Cast ${top.name} from exile without paying its mana cost?`, options: [{ id: 'cast', label: 'Cast it free' }, { id: 'no', label: 'Leave it in exile' }] })) : 'none';
    after = () => { if (card && choice === 'cast') game.flow.freeCast = { playerId: player.playerId, instanceId: card.instanceId }; };
  } else if (special === 'exploit') {
    const rows = player.deck.battlefield.filter(c => /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: c.instanceId === top.sourceId ? 'This creature' : defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }));
    const pick = rows.length ? ask('exploit', () => ({ ...base, kind: 'choose-one', title: `${top.name} — exploit`, prompt: 'You may sacrifice a creature.', options: rows, allowNone: true, noneLabel: 'Don\u2019t sacrifice' })) : null;
    after = () => {
      if (!pick || !player.deck.battlefield.some(c => c.instanceId === pick)) return;
      { const sac = player.deck.battlefield.find(c => c.instanceId === pick); game.b139AExploit = { sourceId: top.sourceId, toughness: effectiveToughness(sac, defOf(game, sac), game) }; }   // b139A: the exploited creature's toughness as it left (Profaner of the Dead)
      commit(game, { type: 'move-card', playerId: player.playerId, instanceId: pick, to: 'graveyard', moveReason: 'sacrifice', label: `${player.displayName} exploits ${defOf(game, player.deck.battlefield.find(c => c.instanceId === pick))?.name || 'a creature'}.` });
      queueTriggers(game, { type: 'exploited', sourceId: top.sourceId, controllerId: player.playerId, playerId: player.playerId, sacrificedId: pick });
    };
  } else if (special === 'soulbond') {
    // Pair this creature with an unpaired creature you control (the one that entered, or any when it entered itself).
    const me = player.deck.battlefield.find(c => c.instanceId === top.sourceId);
    const entered = top.event?.sourceId && top.event.sourceId !== top.sourceId ? top.event.sourceId : null;
    const rows = me && !me.pairedWith ? player.deck.battlefield.filter(c => c.instanceId !== me.instanceId && !c.pairedWith && /\bCreature\b/.test(defOf(game, c)?.typeLine || '') && (!entered || c.instanceId === entered))
      .map(c => ({ id: c.instanceId, label: defOf(game, c)?.name || 'Creature', sub: defOf(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) : [];
    const pick = rows.length ? ask('soulbond', () => ({ ...base, kind: 'choose-one', title: `${top.name} — soulbond`, prompt: `Pair ${top.name} with a creature?`, options: rows, allowNone: true, noneLabel: 'Don\u2019t pair' })) : null;
    after = () => {
      const mate = pick && player.deck.battlefield.find(c => c.instanceId === pick);
      if (!me || !mate || me.pairedWith || mate.pairedWith) return;
      me.pairedWith = mate.instanceId; mate.pairedWith = me.instanceId;
      log(game, `${top.name} is paired with ${defOf(game, mate)?.name || 'a creature'}.`);
    };
  } else if (special === 'suspend') {
    // Suspend: remove a time counter; when the last is removed, cast it without paying its mana cost (a creature gains haste).
    const card = (player.deck.exile || []).find(c => c.instanceId === top.sourceId && c.suspended);
    after = () => {
      if (!card) return;
      card.counters = card.counters || {};
      card.counters.time = Math.max(0, Number(card.counters.time || 0) - 1);
      log(game, `${top.name}: a time counter is removed (${card.counters.time} left).`);
      if (card.counters.time === 0) { delete card.counters.time; card.suspendCast = true; game.flow.freeCast = { playerId: player.playerId, instanceId: card.instanceId }; }
    };
  } else if (special === 'miracle') {
    // Miracle: the card just drawn may be revealed and cast now for its miracle cost.
    const card = (player.deck.hand || []).find(c => c.instanceId === top.sourceId);
    const cost = top.madnessCost || '';
    const choice = card ? ask('miracle', () => ({ ...base, kind: 'choose-one', title: `${top.name} — miracle`, definitionId: card.definitionId, private: true,
      prompt: `Reveal ${top.name} and cast it for its miracle cost ${cost}?`, options: [{ id: 'cast', label: `Cast it for ${cost}` }, { id: 'no', label: 'Keep it in my hand' }] })) : 'none';
    after = () => { if (card && choice === 'cast') game.flow.freeCast = { playerId: player.playerId, instanceId: card.instanceId, cost }; };
  } else if (special === 'madness') {
    // Madness: the discarded card waits in exile; its owner may cast it now for its madness cost, or it goes to the graveyard.
    const card = (player.deck.exile || []).find(c => c.instanceId === top.sourceId && c.madness);
    const cost = top.madnessCost || '';
    const choice = card ? ask('madness', () => ({ ...base, kind: 'choose-one', title: `${top.name} — madness`, definitionId: card.definitionId,
      prompt: `Cast ${top.name} for its madness cost ${cost}?`, options: [{ id: 'cast', label: `Cast it for ${cost}` }, { id: 'no', label: 'Put it into my graveyard' }] })) : 'none';
    after = () => {
      if (!card) return;
      if (choice === 'cast') { game.flow.freeCast = { playerId: player.playerId, instanceId: card.instanceId, cost }; return; }
      const i = player.deck.exile.indexOf(card);
      if (i >= 0) { player.deck.exile.splice(i, 1); delete card.madness; card.zone = 'graveyard'; player.deck.graveyard.push(card); log(game, `${top.name} goes to the graveyard.`); }
    };
  } else if (special === 'venture' || special === 'initiative' || special === 'initiative-venture') {
    const room = ventureChoice(game, player, ask, { undercity: special !== 'venture' });
    after = () => {
      if (special === 'initiative') { setDesignation(game, player, 'Initiative'); log(game, `${player.displayName} takes the initiative.`); }
      enterRoom(game, player, room);
    };
  }
  commit(game, { type: 'resolve-stack', playerId: player.playerId });
  after();
}

export const OPS = { 'as-enters': runEntry, play: runPlay, activate: runActivate, trigger: runTrigger, resolve: runResolve, 'draw-choice': runDrawChoice, connive: runConnive, 'dredge-draw': runDredgeDraw, 'legend-rule': runLegendRule, 'text-swap': runTextSwap };
