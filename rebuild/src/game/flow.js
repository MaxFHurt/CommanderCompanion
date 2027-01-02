import { turnStartB214A } from '../engine/effects-b214A.js';   // b214A
import { noteCorrection } from './corrections.js';
// The game's "what happens next" loop. After every player input the controller calls settle(),
// which keeps moving the game forward until a person has to decide something.

import { paralyzedB201B } from '../engine/effects-b201B.js';   // b201B
import { renewHexproofB197C } from '../engine/effects-b197C.js';   // b197C
import { cursedRackB188C } from '../engine/effects-b188C.js';   // b188C
import { cleanupB189C } from '../engine/effects-b189C.js';   // b189C
import { cleanupB200C } from '../engine/effects-b200C.js';   // b200C
import { markBlockB191A } from '../engine/effects-b191A.js';   // b191A
import { turnStartB190B, leashB190B } from '../engine/effects-b190B.js';   // b190B
import { blockedEventsB190C } from '../engine/effects-b190C.js';   // b190C
import { noteBlocksB191C, staticNoUntapB191C } from '../engine/effects-b191C.js';   // b191C
import { lateCombatB192C, canCopyB192C } from '../engine/effects-b192C.js';   // b192C
import { recordAttacksB193C } from '../engine/effects-b193C.js';   // b193C
import { noteBlockedB179C } from '../engine/effects-b179C.js';   // b179C
import { attackTaxB198C, blockTaxB198C, attackBanB198C, sumTaxes, hasTax, askTaxB198C, payTaxB198C, turnStartB198C } from '../engine/effects-b198C.js';   // b198C
import { evaluateLosses, validateAttack, validateRequiredAttackers, validateBlockAssignments } from '../engine/rules.js';
import { phaseLabel } from '../engine/phase.js';
import { resolveCombat, cardHasKeyword, pruneWhileTapped } from '../engine/combat.js';
import { queueTriggers } from '../engine/triggers.js';
import { GameError, activePlayer, alivePlayers, attackablePermanents, defOf, log, playerById, plural, turnOrderFrom } from './helpers.js';
import { Need, makeAsk, validateAnswer } from './requirements.js';
import { OPS, commit, addLore, dredgeOptions, legendRuleViolation } from './ops.js';
import { attackOptions, blockOptions, hasResponse, playCheck, stackTop } from './legal.js';
import { syncAttachments } from './attachments.js';
import { stateBasedActions } from './sba.js';
import { stateTriggersB121C } from '../engine/effects-b121C.js';   // b121C
import { stateTriggersB125C } from '../engine/effects-b125C.js';   // b125C
import { landsDontUntapB174A } from '../engine/effects-b174A.js';   // b174A
import { noteTurnStartB185A } from '../engine/effects-b185A.js';   // b185A
import { tickPhaseLocksB188B, phaseLockedB188B } from '../engine/effects-b188B.js';   // b188B
import { noPhaseInB199A } from '../engine/effects-b199A.js';   // b199A
import { phaseB217C, noPhaseOutB217C } from '../engine/effects-b217C.js';   // b217C
import { noteAttackB202B, blockLimitB202B, attackLimitedB202B } from '../engine/effects-b202B.js';   // b202B

const MAIN = ['precombat-main', 'postcombat-main'];
const COMBAT_QUEUE = () => [
  { t: 'priority', reason: 'Attackers declared' }, { t: 'blocks' },
  { t: 'priority', reason: 'Blockers declared' }, { t: 'damage' },
  { t: 'end-combat' }, { t: 'main2' }
];

// ---------------------------------------------------------------------------------------------
// Ops

export function startOp(game, type, playerId, args = {}, { system = false } = {}) {
  game.flow.op = { type, playerId, args, answers: {}, decision: null, system };
  runOp(game);
}

/** Run the current op. Leaves flow.op set (with a decision) if it still needs an answer. */
export function runOp(game) {
  const op = game.flow.op;
  if (!op) return;
  try {
    OPS[op.type](game, op, makeAsk(op));
    game.flow.op = null;
  } catch (error) {
    if (error instanceof Need) { op.decision = error.spec; return; }
    game.flow.op = null;
    if (op.system) {
      // A system step must never wedge the game: log it and move on.
      log(game, `Automatic step skipped: ${error?.message || 'unknown problem'}`);
      if (op.type === 'trigger') game.pendingTriggers = (game.pendingTriggers || []).filter(t => t.id !== op.args.triggerId);
      if (op.type === 'resolve') {
        const top = stackTop(game);
        if (top && top.id === op.args.stackId) top.guidedResolution = { title: `${top.name || 'Effect'} — resolve by hand`, oracleText: top.text || '', unsupported: [error?.message || ''] };
      }
      return;
    }
    throw error;
  }
}

export function answerOp(game, playerId, key, value, { override = false } = {}) {
  const op = game.flow.op, decision = op?.decision;
  if (!decision || decision.key !== key) throw new GameError('That choice is no longer needed.');
  if (decision.playerId !== playerId && !override) throw new GameError('That choice belongs to another player.');
  let clean;
  try { clean = validateAnswer(decision, value); } catch (error) { throw new GameError(error.message); }
  op.answers[key] = clean;
  op.decision = null;
  try {
    runOp(game);
  } catch (error) {
    throw error instanceof GameError ? error : new GameError(error?.message || 'That action could not be completed.');
  }
}

export function cancelOp(game, playerId, { override = false } = {}) {
  const op = game.flow.op;
  if (!op) return;
  if (op.system || op.decision?.cancellable === false) throw new GameError('This choice has to be made before the game can continue.');
  if (op.playerId !== playerId && !override) throw new GameError('Only the player making this play can cancel it.');
  game.flow.op = null;
}

// ---------------------------------------------------------------------------------------------
// Priority

function openPriority(game, { stackId = null, reason = '', exclude = null, startAfter = null }) {
  let order = turnOrderFrom(game, startAfter || game.activePlayerId).map(p => p.playerId);
  if (startAfter) order = [...order.slice(1), order[0]];
  if (exclude) order = order.filter(id => id !== exclude);
  game.flow.priority = { stackId, reason, order, passed: [], holderId: null, since: null };
}

/** Moves priority past everyone who cannot respond. Returns true while a player still has to answer. */
function stepPriority(game) {
  const pr = game.flow.priority;
  const autoSkip = game.rulesConfig?.autoSkip !== false;
  for (const id of pr.order) {
    if (pr.passed.includes(id)) continue;
    const holder = playerById(game, id);
    if (!holder || holder.eliminated) { pr.passed.push(id); continue; }
    if (autoSkip && !hasResponse(game, holder) && !canCopyB192C(game, holder, playCheck) /* b192C: Double Major */) { pr.passed.push(id); continue; }
    if (pr.holderId !== id) { pr.holderId = id; pr.since = Date.now(); }
    return true;
  }
  pr.holderId = null;
  return false;
}

export function passPriority(game, playerId, { override = false } = {}) {
  const pr = game.flow.priority;
  if (!pr?.holderId) throw new GameError('Nobody needs to pass right now.');
  if (pr.holderId !== playerId && !override) throw new GameError('Another player has priority.');
  pr.passed.push(pr.holderId);
  pr.holderId = null;
}

// ---------------------------------------------------------------------------------------------
// Turn structure

function setPhase(game, phase, extra = {}) {
  phaseB217C(game, game.phase, phase);   // b217C: "until (the end of) your next upkeep"
  commit(game, { type: 'phase', playerId: game.activePlayerId, phase, silent: true, ...extra });
  // Sagas: a lore counter after your draw step (once per turn).
  if (phase === 'precombat-main') {
    for (const c of activePlayer(game)?.deck?.battlefield || []) {
      if (!/\bSaga\b/i.test(defOf(game, c)?.typeLine || '') || c.loreTurn === game.turnNumber) continue;
      c.loreTurn = game.turnNumber;
      addLore(game, c, 1);
    }
  }
}

export function untapStep(game) {   // b188B: exported for tests/node/b339.mjs
  { const a = (game.players || []).find(q => q.playerId === game.activePlayerId); if (a) a.lastTurnB189A = game.turnNumber; }   // b115X: b189A: Rocket Launcher's "since your most recent turn began"
  const p = activePlayer(game);
  turnStartB198C(game);   // b198C: "until your next turn" attack taxes end
  turnStartB190B(game, game.activePlayerId);   // b190B: Conjurer's Ban ends
  turnStartB214A(game);   // b214A: Willie Lumpkin's attack lock
  game.handAtTurnStartB162B = { turn: game.turnNumber, sizes: Object.fromEntries((game.players || []).map(q => [q.playerId, (q.deck?.hand || []).length])) };   // b162B: Mindstorm Crown "cards in hand at the beginning of this turn"
  noteTurnStartB185A(game);   // b185A: Myojin of Grim Betrayal
  renewHexproofB197C(game);   // b197C: Blossoming Calm's hexproof until your next turn
  // b154C: Savor the Moment: this turn's untap step is skipped (nothing untaps, nothing phases).
  if (game.skipUntapTurn && game.skipUntapTurn === game.turnNumber) { log(game, `Turn ${game.turnNumber} — ${p.displayName} skips the untap step.`, { type: 'turn', playerId: p.playerId }); setPhase(game, 'upkeep'); return; }
  // b175C: Stasis / Sands of Time: "Players skip their untap steps." / "Each player skips their untap step." (a permanent on the battlefield says so)
  if (game.players.some(q => (q.deck?.battlefield || []).some(c => /(?:^|\n)\s*(?:players|each player) skips? (?:their|its) untap steps?\.?\s*(?:$|\n)/i.test(String(defOf(game, c)?.oracleText || ''))))) { log(game, `Turn ${game.turnNumber} — ${p.displayName} skips the untap step.`, { type: 'turn', playerId: p.playerId }); setPhase(game, 'upkeep'); return; }
  let count = 0;
  // Phasing: permanents with phasing phase out (with what's attached to them) as the ones that phased out phase in (502.1).
  const phasers = (p.deck.battlefield || []).filter(c => !noPhaseOutB217C(c) /* b217C */ && /(?:^|\n|,\s*)\s*Phasing\b/i.test(String(defOf(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '')));
  const goingOut = new Set(phasers.map(c => c.instanceId));
  for (const q of game.players) for (const c of q.deck.battlefield || []) if (c.attachedTo && goingOut.has(c.attachedTo)) goingOut.add(c.instanceId);
  for (const q of game.players) for (const c of q.deck.battlefield || []) if (goingOut.has(c.instanceId)) queueTriggers(game, { type: 'phased-out', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: c.controllerId || q.playerId });   // b117C: "Whenever this creature phases out" (sent while it is still on the battlefield)
  const out = [];
  for (const q of game.players) for (const c of [...(q.deck.battlefield || [])]) if (goingOut.has(c.instanceId)) { q.deck.battlefield.splice(q.deck.battlefield.indexOf(c), 1); out.push({ q, c }); }
  tickPhaseLocksB188B(game);   // b188B: Teferi, Timeless Voyager ("they can't phase in")
  if (!noPhaseInB199A(game) /* b199A: Disciple of Caelus Nin */ && (p.deck.phasedOut || []).some(c => !phaseLockedB188B(game, c))) {
    const back = p.deck.phasedOut.filter(c => !phaseLockedB188B(game, c));
    p.deck.phasedOut = p.deck.phasedOut.filter(c => !back.includes(c));
    for (const c of back) delete c.phaseLockB188B;
    for (const c of back) { delete c.phasedOut; p.deck.battlefield.push(c); }
    log(game, `${plural(back.length, 'permanent')} phase in for ${p.displayName}.`);
    for (const c of back) queueTriggers(game, { type: 'phased-in', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: p.playerId });
  }
  for (const { q, c } of out) { c.phasedOut = true; const holder = playerById(game, c.controllerId) || q; holder.deck.phasedOut = [...(holder.deck.phasedOut || []), c]; }
  if (out.length) log(game, `${plural(out.length, 'permanent')} with phasing phase out for ${p.displayName}.`);
  // b200A: "Permanents don't untap during their controllers' untap steps." (Mist of Stagnation)
  const stagnantB200A = game.players.some(q => (q.deck?.battlefield || []).some(c => /(?:^|\n)\s*Permanents don['’]t untap during their controllers['’] untap steps\.?\s*(?:$|\n)/i.test(String(defOf(game, c)?.oracleText || ''))));
  for (const c of p.deck.battlefield) {
    if (!c.tapped || stagnantB200A) continue;
    if (/doesn['’]t untap during your untap step/i.test(defOf(game, c)?.oracleText || '')) continue;
    if (paralyzedB201B(c)) continue;   // b201B: Dread Wight
    if (staticNoUntapB191C(game, c)) continue;   // b191C: Thelon's Curse
    if (landsDontUntapB174A(game, c, defOf(game, c))) continue;   // b174A: Rising Waters, Hokori, Choke, Back to Basics, Curse of Marit Lage
    if ((c.temporaryEffects || []).some(e => e?.kind === 'combat-restriction' && e?.restriction === 'no-untap')) continue;
    // b148A: Cocoon: "Enchanted creature doesn't untap during your untap step if this Aura has a pupa counter on it."
    if (c.attachments?.length && game.players.some(q => (q.deck.battlefield || []).some(a => a.attachedTo === c.instanceId && (() => { const m = /Enchanted creature doesn['’]t untap during your untap step if this Aura has an? ([a-z]+) counter on it/i.exec(defOf(game, a)?.oracleText || ''); return !!m && Number(a.counters?.[m[1].toLowerCase()] || 0) > 0; })()))) continue;
    // "Lands you control don't untap during your next untap step" (Bontu's Last Reckoning): this is that step.
    if ((p.skipNextUntap || []).some(f => f === 'permanent' || new RegExp(`\\b${f}\\b`, 'i').test(defOf(game, c)?.typeLine || ''))) continue;
    // "… doesn't untap during its controller's next untap step": this is that step; it stays tapped once.
    // b147B: Telekinesis "next two untap steps" is one effect with steps: 2; every such effect counts this step once.
    if ((c.temporaryEffects || []).some(e => e?.kind === 'skip-next-untap')) { c.temporaryEffects = c.temporaryEffects.flatMap(e => (e?.kind !== 'skip-next-untap' ? [e] : Number(e.steps || 1) > 1 ? [{ ...e, steps: Number(e.steps) - 1 }] : [])); continue; }
    // "… doesn't untap during its controller's untap step for as long as ~ remains tapped / you control ~" (build 110): the lock ends with its condition.
    if ((c.temporaryEffects || []).some(e => e?.kind === 'no-untap-while')) {
      const live = c.temporaryEffects.filter(e => e?.kind !== 'no-untap-while' || noUntapHolds(game, e));
      const held = live.some(e => e?.kind === 'no-untap-while');
      c.temporaryEffects = live;
      if (held) continue;
    }
    // A stun counter: instead of untapping, one stun counter is removed.
    if (Number(c.counters?.stun || 0) > 0) { c.counters.stun -= 1; if (!c.counters.stun) delete c.counters.stun; continue; }
    c.tapped = false;
    count += 1;
    queueTriggers(game, { type: 'untapped', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: p.playerId, untapStep: true });
  }
  delete p.skipNextUntap;
  pruneWhileTapped(game);
  log(game, `Turn ${game.turnNumber} — ${p.displayName}. ${count ? `${plural(count, 'permanent')} untapped.` : 'Nothing to untap.'}`, { type: 'turn', playerId: p.playerId });
  setPhase(game, 'upkeep');
}

function noUntapHolds(game, e) {
  for (const q of game.players) { const src = (q.deck.battlefield || []).find(x => x.instanceId === e.sourceId); if (src) return e.mode === 'present' ? true : e.mode === 'tapped' ? !!src.tapped : (src.controllerId || q.playerId) === e.controllerId; }   // b163C: 'present' = for as long as the source remains on the battlefield (Somnophore)
  return false;
}

function drawStep(game) {
  const p = activePlayer(game);
  if (!p.confirmations?.draw) {
    p.confirmations = { ...(p.confirmations || {}), draw: true };
    const skip = game.turnNumber === 1 && game.rulesConfig?.firstPlayerDraw === false;
    if (skip) log(game, `${p.displayName} skips the first draw of the game.`);
    else if (!p.deck.remainingLibrary.length) {
      p.counters.failedDraws = Number(p.counters.failedDraws || 0) + 1;
      log(game, `${p.displayName} cannot draw from an empty library.`);
      evaluateLosses(game);
    } else if (game.rulesConfig?.physicalDraw) {
      startOp(game, 'draw-choice', p.playerId, {}, { system: true });
    } else if (dredgeOptions(game, p).length) {
      startOp(game, 'dredge-draw', p.playerId, {}, { system: true });   // dredge instead of the draw?
    } else {
      commit(game, { type: 'draw', playerId: p.playerId, label: `${p.displayName} draws a card.` });
    }
    return;
  }
  setPhase(game, 'precombat-main');
}

function endTurn(game) {
  const p = activePlayer(game);
  commit(game, { type: 'end-turn', playerId: p.playerId, silent: true });
  const next = activePlayer(game);
  if (next) next.confirmations = { ...(next.confirmations || {}), draw: false };
}

/** Automatic part of the turn. Returns true if it changed something. */
function autoAdvance(game) {
  const f = game.flow, p = activePlayer(game);
  if (!p) return false;
  switch (game.phase) {
    case 'untap': untapStep(game); return true;
    // The draw is the turn-based action at the start of the step, before "beginning of your draw step" triggers resolve.
    case 'upkeep':
      // b177C: "you skip your next draw step" (Molten Firebird): no draw step at all, so no draw and no draw-step triggers
      if (Number(p.skipNextDraw || 0) > 0 && !(game.turnNumber === 1 && game.rulesConfig?.firstPlayerDraw === false)) {
        p.skipNextDraw = Number(p.skipNextDraw) - 1; if (!p.skipNextDraw) delete p.skipNextDraw;
        p.confirmations = { ...(p.confirmations || {}), draw: true };
        log(game, `${p.displayName} skips their draw step.`);
        setPhase(game, 'precombat-main'); return true;
      }
      setPhase(game, 'draw'); drawStep(game); return true;
    case 'draw': drawStep(game); return true;
    case 'combat':
    case 'begin-combat':
      if (game.rulesConfig?.autoSkip !== false && !attackOptions(game, p).length) {
        log(game, `${p.displayName} has no creature that can attack — combat is skipped.`);
        toAfterCombat(game, { noAttackCombat: true });
        return true;
      }
      return false;
    case 'end-step': setPhase(game, 'cleanup'); return true;
    case 'cleanup': {
      // b189C: "sacrifices it at the beginning of the next cleanup step" (Lightning Reflexes, Parapet)
      if (cleanupB189C(game, e => queueTriggers(game, e), t => log(game, t))) return true;
      if (cleanupB200C(game, e => queueTriggers(game, e), t => log(game, t))) return true;   // b200C: Waylay
      // b167A: a permanent's "Players have no maximum hand size." (Anvil of Bogardan) / "You have no maximum hand size." (its controller)
      const noMaxStatic = game.players.some(q => (q.deck.battlefield || []).some(c => { const t = String(defOf(game, c)?.oracleText || '').replace(/\([^()]*\)/g, ''); return /^Players have no maximum hand size\.?\s*$/mi.test(t) || (q.playerId === p.playerId && /^You have no maximum hand size\.?\s*$/mi.test(t)); }));
      const extra = (p.noMaxHandSize || p.noMaxHandUntilNext || noMaxStatic) ? 0 : p.deck.hand.length - Math.min(cursedRackB188C(game, p), Math.max(0, 7 - Math.max(0, Number(p.maxHandReduceB177A || 0))));   // b188C: Cursed Rack   // b177A: Inspired Idea reduces the maximum for the rest of the game
      if (extra > 0 && game.mode !== 'freeplay') {
        if (!f.discard) f.discard = { playerId: p.playerId, need: extra };
        else f.discard.need = extra;
        return false;
      }
      f.discard = null;
      endTurn(game);
      return true;
    }
    default: return false;
  }
}

export function nextPhase(game, playerId, { override = false, endTurn: toEnd = false } = {}) {
  const f = game.flow;
  if (game.activePlayerId !== playerId && !override) throw new GameError('Only the active player can move to the next phase.');
  if (f.op || f.priority || f.guided || f.blocks || (game.stack || []).length || (game.pendingTriggers || []).length || f.queue.length) throw new GameError('Finish what is happening first.');
  if (f.discard) throw new GameError(`Discard down to seven cards first (${f.discard.need} more).`);
  const p = activePlayer(game);
  const toEndStep = () => {
    // Other players get a chance to act "at your end step" if they can.
    setPhase(game, 'end-step');
    f.queue = [{ t: 'priority', reason: 'End step', skipActive: true }];
  };
  if (toEnd && [...MAIN, 'combat', 'begin-combat'].includes(game.phase)) {
    if (game.phase !== 'postcombat-main') log(game, `${p.displayName} ends the turn.`);
    if (game.phase === 'precombat-main') delete p.skipNextCombatB183A;   // b183A: the combat phase passes over
    return toEndStep();
  }
  switch (game.phase) {
    case 'precombat-main':
      // b142C: "skips all combat phases of their next turn" (False Peace): the turn goes from the first main phase to the second.
      if (combatSkippedB142C(game)) { log(game, `${p.displayName} skips combat this turn.`); return setPhase(game, 'postcombat-main', { noAttackCombat: true }); }
      // b183A: Stonehorn Dignitary, "skips their next combat phase": this turn's first combat phase is the one skipped.
      if (p.skipNextCombatB183A) { delete p.skipNextCombatB183A; log(game, `${p.displayName} skips this combat phase.`); return setPhase(game, 'postcombat-main', { noAttackCombat: true }); }
      return setPhase(game, 'combat');
    case 'combat':
    case 'begin-combat': {
      const required = validateRequiredAttackers({ game, player: p, draft: [] });
      if (!required.legal && game.mode !== 'freeplay' && !override) throw new GameError(required.reasons[0]);
      log(game, `${p.displayName} does not attack.`);
      return toAfterCombat(game, { noAttackCombat: true });
    }
    case 'postcombat-main':
      // "After this phase, there is an additional combat phase" (Aurelia, Relentless Assault).
      if (Number(game.extraCombats || 0) > 0 && p.skipNextCombatB183A) { game.extraCombats -= 1; delete p.skipNextCombatB183A; log(game, `${p.displayName} skips the additional combat phase.`); }   // b183A
      if (Number(game.extraCombats || 0) > 0 && !combatSkippedB142C(game)) {
        lateCombatB192C(game, Number(game.extraCombats));   // b192C: World at War, "at the beginning of that combat, …"
        game.extraCombats -= 1;
        game.combatNumber = Number(game.combatNumber || 1) + 1;
        p.confirmations = { ...(p.confirmations || {}), attackers: false };
        game.combatState = { attackers: [], defenders: [], blocks: {}, damage: [], waitingFor: null, resolved: false };
        log(game, `${p.displayName} begins an additional combat phase.`);
        return setPhase(game, 'combat');
      }
      return toEndStep();
    default: throw new GameError('This step moves on by itself.');
  }
}

// ---------------------------------------------------------------------------------------------
// Combat

export function declareAttack(game, playerId, attacks = [], { override = false, b198C = null } = {}) {
  const f = game.flow, p = activePlayer(game);
  if (p.playerId !== playerId && !override) throw new GameError('Only the active player can attack.');
  if (!['combat', 'begin-combat'].includes(game.phase)) throw new GameError('Attackers are declared in the combat phase.');
  if ((f.op && !b198C) || f.priority || f.queue.length || (game.stack || []).length) throw new GameError('Finish what is happening first.');
  const seen = new Set(), rows = [];
  const strict = game.mode !== 'freeplay' && !override;
  for (const a of attacks) {
    if (seen.has(a.instanceId)) continue;
    seen.add(a.instanceId);
    const card = p.deck.battlefield.find(c => c.instanceId === a.instanceId), def = defOf(game, card);
    const defender = playerById(game, a.defenderId);
    if (!card || !defender || defender.eliminated || defender.playerId === p.playerId) throw new GameError('An attacker or its target is no longer available.');
    const check = validateAttack({ game: { ...game, phase: 'declare-attackers' }, attackerId: p.playerId, defenderId: defender.playerId, instance: card, definition: def });
    if (!check.legal && strict) throw new GameError(`${def?.name || 'That creature'} cannot attack: ${check.reasons[0]}`);
    // Promise of Loyalty: a creature with a vow counter can't attack that player (or their planeswalkers).
    if (Number(card.counters?.vow || 0) > 0 && card.vowAgainst === defender.playerId && strict) throw new GameError(`${def?.name || 'That creature'} has a vow counter: it can't attack ${defender.displayName}.`);
    let target = null;
    if (a.targetId) {
      target = attackablePermanents(game, defender).find(x => x.card.instanceId === a.targetId && x.card.instanceId !== card.instanceId);
      if (!target) throw new GameError('That planeswalker or battle cannot be attacked.');
    }
    rows.push({ card, def, defender, target });
  }
  if (!rows.length) throw new GameError('Choose at least one attacker, or skip combat with Next Phase.');
  // b192A: "No more than one creature can attack The Eternal Wanderer each combat." was never applied.
  if (strict) { const seen = new Set(); for (const r of rows) { if (!r.target) continue; const d = defOf(game, r.target.card); if (!/(?:^|\n)No more than one creature can attack [^.\n]+ each combat\./.test(String(d?.oracleText || ''))) continue; if (seen.has(r.target.card.instanceId)) throw new GameError(`No more than one creature can attack ${d.name} each combat.`); seen.add(r.target.card.instanceId); } }
  // b202B: "no more than one creature can attack you each combat" while Mirri is tapped. A practice bot keeps one attacker.
  { const hit = new Set(); for (let i = 0; i < rows.length; i++) { const r = rows[i]; if (r.target || !attackLimitedB202B(game, r.defender)) continue; if (!hit.has(r.defender.playerId)) { hit.add(r.defender.playerId); continue; } if (p.bot) rows.splice(i--, 1); else if (strict) throw new GameError(`No more than one creature can attack ${r.defender.displayName} each combat.`); } }
  // b181A: "This creature can only attack alone." (Master of Cruelties)
  if (strict && rows.length > 1) { const lone = rows.find(r => /(?:^|\n)This creature can only attack alone\./i.test(String(r.def?.oracleText || ''))); if (lone) throw new GameError(`${lone.def.name} can only attack alone.`); }
  const required = validateRequiredAttackers({ game, player: p, draft: rows.map(r => ({ instanceId: r.card.instanceId, defenderId: r.defender.playerId })) });
  if (!required.legal && strict) throw new GameError(required.reasons[0]);
  // b198C: attack taxes (Ghostly Prison) are asked first, then paid once the attackers are tapped.
  if (strict) for (const r of rows) { const why = attackBanB198C(game, r.card, r.defender.playerId, r.target?.card.instanceId || null); if (why) throw new GameError(why); }
  const tax = strict ? sumTaxes(rows.map(r => attackTaxB198C(game, r.card, r.defender.playerId, r.target?.card.instanceId || null))) : null;
  if (hasTax(tax) && !b198C) return startOp(game, 'b198C-attack-tax', p.playerId, { attacks, override });

  const attackers = [];
  for (const r of rows) {
    if (!cardHasKeyword(r.card, r.def, 'Vigilance', game) && !r.card.tapped) {
      commit(game, { type: 'tap-card', playerId: p.playerId, instanceId: r.card.instanceId, tapped: true, silent: true, attackingB212B: true });
    }
    attackers.push({ playerId: p.playerId, instanceId: r.card.instanceId, defenderId: r.defender.playerId, targetId: r.target?.card.instanceId || null, blocksConfirmed: false });
    r.card.attackedTurn = game.turnNumber;
    if (!r.target) noteAttackB202B(game, r.card, r.defender.playerId);   // b202B: Angel of Destiny
    // Landwalk (Forestwalk, Islandwalk …): can't be blocked while the defending player controls a land of that type.
    const walk = String(r.def?.oracleText || '').replace(/\([^()]*\)/g, '').match(/(?:^|\n|, )\s*(Plains|Island|Swamp|Mountain|Forest|Desert)walk\b/i);
    if (walk && (r.defender.deck?.battlefield || []).some(c => new RegExp(`\\b${walk[1]}\\b`, 'i').test(defOf(game, c)?.typeLine || '')))
      r.card.temporaryEffects = [...(r.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked', expires: 'cleanup' }];
    // Decayed: it is sacrificed at end of combat after it attacks.
    if (/(?:^|\n)\s*Decayed\b/i.test(String(r.def?.oracleText || '').replace(/\([^()]*\)/g, '')) || r.card.decayedB213C /* b213C */) r.card.decayedAttack = game.turnNumber;
    const what = r.target ? `${defOf(game, r.target.card)?.name || 'a permanent'} (${r.target.kind === 'battle' ? `the battle ${r.defender.displayName} protects` : `${r.defender.displayName}'s planeswalker`})` : r.defender.displayName;
    log(game, `${p.displayName} attacks ${what} with ${r.def?.name || 'a creature'}.`, { type: 'combat' });
  }
  if (hasTax(tax) && !payTaxB198C(game, p, tax, new Set(), commit, b198C.lifePayment)) throw new GameError(`${p.displayName} can't pay the attack tax.`);   // b198C
  const defenders = [...new Set(attackers.map(a => a.defenderId))];
  p.confirmations = { ...(p.confirmations || {}), attackers: true };
  game.combatState = { attackers, defenders, blocks: {}, damage: [], waitingFor: null, resolved: false };
  game.phase = 'declare-attackers';
  recordAttacksB193C(game, attackers);   // b193C: Ramses
  for (const a of attackers) queueTriggers(game, { type: 'attacks', sourceId: a.instanceId, controllerId: p.playerId, defenderId: a.defenderId, targetId: a.targetId, alone: attackers.length === 1 });   // b117A: "attacks alone" (triggers.js)
  queueTriggers(game, { type: 'attackers-declared', controllerId: p.playerId, attackers: attackers.map(a => a.instanceId), defenders, attacks: attackers.map(a => ({ id: a.instanceId, defenderId: a.defenderId, targetId: a.targetId })) });
  // b115C: once for each player attacked ("Whenever a player attacks you", "one or more Dragons you control attack a player"); directAttackers: those attacking the player itself, not a planeswalker or battle.
  for (const d of defenders) { const at = attackers.filter(a => a.defenderId === d); queueTriggers(game, { type: 'attacked-player', controllerId: p.playerId, defenderId: d, attackers: at.map(a => a.instanceId), directAttackers: at.filter(a => !a.targetId).map(a => a.instanceId), attacks: at.map(a => ({ id: a.instanceId, defenderId: a.defenderId, targetId: a.targetId })) }); }
  f.queue = COMBAT_QUEUE();
}

// b198C: the questions for the two taxes. "Don't pay" drops the creatures that cost something and keeps the rest.
function runAttackTaxB198C(game, op, ask) {
  const { attacks, override } = op.args, p = playerById(game, op.playerId), seen = new Set();
  const rows = attacks.filter(a => !seen.has(a.instanceId) && seen.add(a.instanceId)).map(a => ({ a, card: p.deck.battlefield.find(c => c.instanceId === a.instanceId) }));
  const taxOf = r => attackTaxB198C(game, r.card, r.a.defenderId, r.a.targetId || null);
  const tax = sumTaxes(rows.map(taxOf));
  const tapping = new Set(rows.filter(r => !cardHasKeyword(r.card, defOf(game, r.card), 'Vigilance', game)).map(r => r.a.instanceId));
  const plan = askTaxB198C(game, p, tax, ask, { key: 'attack-tax', verb: 'attack', refuse: 'Don’t pay: only creatures that attack for free', tapping });
  if (plan) return declareAttack(game, op.playerId, attacks, { override, b198C: { lifePayment: plan.lifePayment } });
  const free = rows.filter(r => !hasTax(taxOf(r))).map(r => r.a);
  if (!free.length) return log(game, `${p.displayName} doesn't pay the attack tax: no creature attacks.`, { type: 'combat' });
  return declareAttack(game, op.playerId, free, { override, b198C: { lifePayment: 0 } });
}
function runBlockTaxB198C(game, op, ask) {
  const { assignments } = op.args, p = playerById(game, op.playerId);
  const taxOf = id => blockTaxB198C(game, p.deck.battlefield.find(c => c.instanceId === id));
  const tax = sumTaxes([...new Set(assignments.map(a => a.blockerId))].map(taxOf));
  const plan = askTaxB198C(game, p, tax, ask, { key: 'block-tax', verb: 'block', refuse: 'Don’t pay: only creatures that block for free' });
  if (plan) return declareBlocks(game, op.playerId, assignments, { b198C: { lifePayment: plan.lifePayment } });
  let free = assignments.filter(a => !hasTax(taxOf(a.blockerId)));
  // An attacker left with too few blockers (menace) is not blocked at all.
  const short = new Set(validateBlockAssignments({ game, defender: p, assignments: free }).reasons.map(x => (x.match(/^(.*) requires at least \d+ blockers\.$/) || [])[1]).filter(Boolean));
  if (short.size) free = free.filter(a => { const c = (game.players || []).flatMap(q => q.deck.battlefield || []).find(x => x.instanceId === a.attackerId); return !short.has(defOf(game, c)?.name); });
  return declareBlocks(game, op.playerId, free, { b198C: { lifePayment: 0 } });
}
OPS['b198C-attack-tax'] = runAttackTaxB198C;
OPS['b198C-block-tax'] = runBlockTaxB198C;

function beginBlocks(game) {
  const cs = game.combatState;
  game.phase = 'declare-blockers';
  const pending = [];
  for (const id of cs.defenders) {
    const defender = playerById(game, id);
    if (!defender || defender.eliminated) { cs.blocks[id] = { confirmed: true, assignments: [] }; continue; }
    if (!blockOptions(game, defender).some(row => row.blockers.length)) {
      cs.blocks[id] = { confirmed: true, assignments: [] };
      log(game, `${defender.displayName} has no creature that can block.`, { type: 'combat' });
      continue;
    }
    pending.push(id);
  }
  game.flow.blocks = pending.length ? { pending } : null;
  if (!pending.length) queueUnblockedB127B(game);   // b127B
}

/** b127B: every attacker nobody blocked, once all blockers are declared: "Whenever this creature attacks and isn't blocked" (triggers.js 'unblocked'). */
function queueUnblockedB127B(game) {
  const cs = game.combatState; if (!cs) return;
  noteBlocksB191C(game);   // b191C: Sea Troll, and blockedTurn
  blockedEventsB190C(game, e => queueTriggers(game, e));   // b190C: "when that creature becomes blocked this turn"
  const blocked = new Set(Object.values(cs.blocks || {}).flatMap(b => (b?.assignments || []).map(x => x.attackerId)));
  for (const a of cs.attackers || []) if (!blocked.has(a.instanceId)) queueTriggers(game, { type: 'unblocked', sourceId: a.instanceId, controllerId: a.playerId, defenderId: a.defenderId, targetId: a.targetId });
}

export function declareBlocks(game, playerId, assignments = [], { override = false, b198C = null } = {}) {
  const f = game.flow, cs = game.combatState;
  if (!f.blocks?.pending.includes(playerId)) throw new GameError('You are not being attacked right now.');
  const defender = playerById(game, playerId);
  let clean = (assignments || []).map(a => ({ attackerId: a.attackerId, blockerId: a.blockerId }));
  if (defender.bot && blockLimitB202B(game, defender, clean)) clean = clean.filter(a => a.blockerId === clean[0].blockerId);   // b202B: Mirri (the bot keeps its first blocker)
  const incoming = new Set(cs.attackers.filter(a => a.defenderId === playerId).map(a => a.instanceId));
  if (clean.some(a => !incoming.has(a.attackerId) || !defender.deck.battlefield.some(c => c.instanceId === a.blockerId))) throw new GameError('A chosen blocker or attacker is no longer available.');
  const legality = validateBlockAssignments({ game, defender, assignments: clean });
  if (!legality.legal && game.mode !== 'freeplay' && !override) throw new GameError(legality.reasons[0] || 'Those blocks are not legal.');
  // b198C: block taxes (Archangel of Tithes attacking, Oppressive Rays): once for each blocking creature.
  const tax = game.mode !== 'freeplay' && !override ? sumTaxes([...new Set(clean.map(a => a.blockerId))].map(id => blockTaxB198C(game, defender.deck.battlefield.find(c => c.instanceId === id)))) : null;
  if (hasTax(tax) && !b198C) { if (f.op) throw new GameError('Finish what is happening first.'); return startOp(game, 'b198C-block-tax', playerId, { assignments: clean }); }
  if (hasTax(tax) && !payTaxB198C(game, defender, tax, new Set(), commit, b198C.lifePayment)) throw new GameError(`${defender.displayName} can't pay the block tax.`);
  cs.blocks[playerId] = { confirmed: true, assignments: clean };
  game.b141ABlocked = { turn: game.turnNumber, ids: [...(game.b141ABlocked?.turn === game.turnNumber ? game.b141ABlocked.ids : []), ...clean.flatMap(a => [a.attackerId, a.blockerId])] };   // b141A: Heat Stroke "blocked or was blocked this turn"
  for (const a of cs.attackers.filter(x => x.defenderId === playerId)) a.blocksConfirmed = true;
  noteBlockedB179C(game, [...new Set(clean.map(x => x.attackerId))]);   // b179C: Fyndhorn Druid "if it was blocked this turn"
  const blockedBefore = new Set(), attackedBefore = new Set();   // attackerAgain: "becomes blocked" triggers once however many creatures block it (CR 509.3c)
  for (const x of clean) {
    const blocker = defender.deck.battlefield.find(c => c.instanceId === x.blockerId);
    const attack = cs.attackers.find(a => a.instanceId === x.attackerId);
    const attacker = playerById(game, attack.playerId)?.deck.battlefield.find(c => c.instanceId === x.attackerId);
    log(game, `${defender.displayName} blocks ${defOf(game, attacker)?.name || 'an attacker'} with ${defOf(game, blocker)?.name || 'a creature'}.`, { type: 'combat' });
    markBlockB191A(game, x.blockerId, x.attackerId);   // b191A: Wiitigo
    queueTriggers(game, { type: 'blocks', blockerId: x.blockerId, attackerId: x.attackerId, sourceId: x.blockerId, controllerId: playerId, extraBlock: blockedBefore.has(x.blockerId), attackerAgain: attackedBefore.has(x.attackerId) });   // extraBlock: the same creature's later block this declaration
    blockedBefore.add(x.blockerId); attackedBefore.add(x.attackerId);
  }
  if (!clean.length) log(game, `${defender.displayName} does not block.`, { type: 'combat' });
  f.blocks.pending = f.blocks.pending.filter(id => id !== playerId);
  if (!f.blocks.pending.length) { f.blocks = null; queueUnblockedB127B(game); }   // b127B
}

function combatDamage(game) {
  game.phase = 'combat-damage';
  const before = new Map(game.players.map(q => [q.playerId, { life: Number(q.life || 0), poison: Number(q.poison || 0) }]));
  const result = resolveCombat(game, { attackerPlayerId: game.activePlayerId, onEvent: e => queueTriggers(game, e) });
  for (const text of result.events.filter(t => !/ blocks /.test(t))) log(game, text, { type: 'combat' });
  for (const q of game.players) {
    const b = before.get(q.playerId);
    if (Number(q.life || 0) !== b.life) {
      const delta = Number(q.life || 0) - b.life;
      log(game, `${q.displayName} ${delta < 0 ? 'takes' : 'gains'} ${Math.abs(delta)} in combat (${b.life} → ${q.life}).`, { type: 'combat', playerId: q.playerId });
    }
    if (Number(q.poison || 0) > b.poison) log(game, `${q.displayName} gets ${plural(Number(q.poison) - b.poison, 'poison counter')}.`, { type: 'combat' });
  }
  game.phase = 'combat-damage';
}

function runStep(game, step) {
  if (step.t === 'blocks') return beginBlocks(game);
  if (step.t === 'damage') return combatDamage(game);
  if (step.t === 'end-combat') {
    game.phase = 'end-combat';
    // Decayed: sacrificed at end of combat after it attacked.
    const ap = activePlayer(game);
    for (const c of [...(ap.deck.battlefield || [])].filter(x => x.decayedAttack === game.turnNumber)) {
      commit(game, { type: 'move-card', playerId: ap.playerId, instanceId: c.instanceId, to: 'graveyard', moveReason: 'sacrifice', label: `${defOf(game, c)?.name || 'A decayed creature'} is sacrificed (decayed).` });
    }
    queueTriggers(game, { type: 'end-combat', playerId: game.activePlayerId, controllerId: game.activePlayerId });
    return;
  }
  if (step.t === 'main2') return toAfterCombat(game);
}

/** After a combat: an extra combat granted before the second main phase (Moraug) comes first, else the second main phase. */
// b142C: a turn whose combat phases are all skipped (set by phase.js advanceTurn from player.skipCombatPending).
function combatSkippedB142C(game) { return game.skipCombatTurn != null && game.skipCombatTurn === game.turnNumber; }
function toAfterCombat(game, opts) {
  if (Number(game.extraBeforeMain2 || 0) > 0 && !combatSkippedB142C(game)) {
    const p = activePlayer(game);
    game.extraBeforeMain2 -= 1;
    game.combatNumber = Number(game.combatNumber || 1) + 1;   // b202A: this is not the turn's first combat phase either (Karlach)
    p.confirmations = { ...(p.confirmations || {}), attackers: false };
    game.combatState = { attackers: [], defenders: [], blocks: {}, damage: [], waitingFor: null, resolved: false };
    log(game, `${p.displayName} begins an additional combat phase.`);
    return setPhase(game, 'combat');
  }
  return setPhase(game, 'postcombat-main', opts);
}

// ---------------------------------------------------------------------------------------------
// Cleanup discard

export function discardCards(game, playerId, ids = [], { override = false } = {}) {
  const d = game.flow.discard;
  if (!d) throw new GameError('No discard is needed.');
  if (d.playerId !== playerId && !override) throw new GameError('Another player is discarding.');
  const p = playerById(game, d.playerId);
  const unique = [...new Set(ids)].filter(id => p.deck.hand.some(c => c.instanceId === id));
  if (unique.length !== d.need) throw new GameError(`Choose exactly ${plural(d.need, 'card')} to discard.`);
  for (const id of unique) {
    const name = defOf(game, p.deck.hand.find(c => c.instanceId === id))?.name || 'a card';
    commit(game, { type: 'move-card', playerId: p.playerId, instanceId: id, to: 'graveyard', label: `${p.displayName} discards ${name}.` });
  }
  game.flow.discard = null;
}

// ---------------------------------------------------------------------------------------------
// Guided (by-hand) resolution

/** The card a stack object comes from, by name (spells, abilities and triggers). */
export function stackCardName(game, top) {
  const id = top?.card?.definitionId || top?.sourceDefinitionId;
  return (id && game.cardDefinitions?.[id]?.name) || top?.name || '';
}

/** An owner ruling stored with the dev PIN (game.storedOutcomes, loaded by the app for every player). With "resolve by
 * hand" set, the card's automation is switched off: the effect waits on the resolve-by-hand panel, showing the ruling and
 * pointing at the targets chosen as it was cast. A permanent spell itself still enters normally. */
function applyOwnerRuling(game, top) {
  const so = game.storedOutcomes?.[stackCardName(game, top)];
  if (!so?.override || top.guidedResolution || top.ownerRulingApplied) return;
  if (top.kind === 'spell' && !/\b(?:Instant|Sorcery)\b/.test(game.cardDefinitions?.[top.card?.definitionId]?.typeLine || '')) return;
  top.ownerRulingApplied = true;
  const ids = [...new Set(Object.entries(top.effectBindings || {}).filter(([k, v]) => k !== 'sourceId' && typeof v === 'string' && v).map(([, v]) => v))];
  top.guidedResolution = { title: `${top.name || 'Effect'} — owner ruling`, oracleText: top.text || top.abilityText || '', unsupported: [`Owner ruling: ${so.ruling || 'resolve by hand'}`], targets: ids.map(id => ({ id, label: 'Chosen' })) };
  top.effects = []; top.search = null; top.resolveReqs = [];
}

export function finishGuided(game, playerId, { override = false } = {}) {
  const g = game.flow.guided, top = stackTop(game);
  if (!g) throw new GameError('Nothing is waiting to be resolved by hand.');
  if (!top || top.id !== g.stackId) { game.flow.guided = null; return; }
  if (top.controllerId !== playerId && !override) throw new GameError('The player who controls this effect finishes it.');
  const card = top.card || (game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile', 'hand'].flatMap(z => p.deck?.[z] || [])).find(c => c.instanceId === top.sourceId);
  noteCorrection(game, { kind: 'manual-resolution', card: game.cardDefinitions?.[card?.definitionId || top.sourceDefinitionId]?.name || top.name || 'Effect', text: top.text || top.guidedResolution?.oracleText || '', unread: top.guidedResolution?.unsupported || [], steps: g.steps || [] });
  top.guidedResolution = null;
  top.effects = [];
  top.resolveReqs = [];
  top.search = null;
  top.optional = false;
  game.flow.guided = null;
  top.label = `${top.name || 'Effect'} (applied by hand)`;
  commit(game, { type: 'resolve-stack', playerId: top.controllerId });
}

// ---------------------------------------------------------------------------------------------
// The loop

function finishGame(game) {
  const f = game.flow;
  f.op = null; f.priority = null; f.queue = []; f.blocks = null; f.discard = null; f.guided = null; f.vote = null; f.proposal = null; f.correction = null; f.freeCast = null; f.freeCastQueue = [];
  if (!game.endedAt) {
    game.endedAt = new Date().toISOString();
    const winner = playerById(game, game.winner);
    log(game, winner ? `${winner.displayName} wins the game!` : 'The game is over.', { type: 'result' });
  }
}

export function settle(game) {
  for (let guard = 0; guard < 400; guard++) {
    // Re-read every pass: a failed engine commit restores the game and replaces these objects.
    const f = game.flow;
    // Connive's discard comes right after its draw, before state-based actions and before triggers go on the stack.
    if (!f.op && f.stage === 'play' && (game.pendingConnives || []).length && game.status !== 'complete') { const c = game.pendingConnives.shift(); startOp(game, 'connive', c.playerId, { creatureId: c.creatureId, amount: c.amount, controllerId: c.controllerId, ...(c.drawFirst ? { drawFirst: true } : {}) /* b192A */ }, { system: true }); continue; }
    // "As Deadpool enters": the exchange happens before anything looks at the board (state-based actions, triggers).
    if (!f.op && f.stage === 'play' && (game.pendingTextSwaps || []).length && game.status !== 'complete') { const s = game.pendingTextSwaps.shift(); startOp(game, 'text-swap', s.playerId, { cardId: s.cardId, event: s.event }, { system: true }); continue; }
    if (!f.op && f.stage === 'play' && (game.pendingEntries || []).length && game.status !== 'complete') { const s = game.pendingEntries.shift(); startOp(game, 'as-enters', s.playerId, { cardId: s.cardId, line: s.line, event: s.event }, { system: true }); continue; }   // "As this enters, …" (as-enters.js)
    syncAttachments(game);
    if (!f.op && game.status !== 'complete') { stateBasedActions(game); stateTriggersB121C(game, commit, log); stateTriggersB125C(game, commit, log); leashB190B(game); }   // b121C: "When you control no artifacts, sacrifice this creature."; b125C: "When this creature has flying, sacrifice it." (Floodgate, Student of Elements, Rune-Tail, Immortal Coil)
    if (game.status !== 'complete') evaluateLosses(game);
    if (game.__lostB127C?.length) for (const ev of game.__lostB127C.splice(0)) queueTriggers(game, ev);   // b127C: "Whenever a player loses the game"
    if (game.status === 'complete') { finishGame(game); return; }
    if (f.stage !== 'play') return;
    if (f.vote || f.proposal || f.correction) return;
    // The legend rule: its controller chooses which copy to keep (a state-based action that needs a choice).
    if (!f.op && game.rulesConfig?.legendRule !== false) { const v = legendRuleViolation(game); if (v) { startOp(game, 'legend-rule', v.playerId, {}, { system: true }); continue; } }
    if (f.op) {
      if (f.op.decision) return;
      runOp(game);
      if (f.op) return;
      continue;
    }
    if (f.guided) {
      const top = stackTop(game);
      if (top && top.id === f.guided.stackId) return;
      f.guided = null;
      continue;
    }
    if (!f.freeCast && f.freeCastQueue?.length) f.freeCast = f.freeCastQueue.shift();
    if (f.freeCast) {
      // Cascade / discover: cast the hit card without paying its mana cost.
      const { playerId, instanceId, cost, label } = f.freeCast;
      f.freeCast = null;
      startOp(game, 'play', playerId, typeof cost === 'string' ? { instanceId, madnessCost: cost, castLabel: label || null } : { instanceId, free: true }, { system: true });
      continue;
    }
    if ((game.pendingTriggers || []).length) {
      startOp(game, 'trigger', game.pendingTriggers[0].controllerId, { triggerId: game.pendingTriggers[0].id }, { system: true });
      continue;
    }
    const top = stackTop(game);
    if (top) {
      if (!f.priority || f.priority.stackId !== top.id) openPriority(game, { stackId: top.id, reason: top.name || top.label, exclude: canCopyB192C(game, playerById(game, top.controllerId), playCheck) ? null : top.controllerId, startAfter: top.controllerId });   // b192C: Double Major, See Double: a player holding a "copy target … spell" card may answer their own spell
      if (stepPriority(game)) return;
      f.priority = null;
      applyOwnerRuling(game, top);
      if (top.guidedResolution) {
        // A stored outcome (owner ruling) or the steps used last time for this card are staged, ready to confirm.
        const name = stackCardName(game, top);
        const replay = game.storedOutcomes?.[name]?.moves || null;
        f.guided = { stackId: top.id, staged: Array.isArray(replay) ? structuredClone(replay) : [] };
        continue;
      }
      startOp(game, 'resolve', top.controllerId, { stackId: top.id }, { system: true });
      continue;
    }
    if (f.priority?.stackId) f.priority = null;
    if (f.blocks) return;
    if (f.queue.length) {
      const step = f.queue[0];
      if (step.t === 'priority') {
        if (!f.priority) openPriority(game, { reason: step.reason, exclude: step.skipActive ? game.activePlayerId : null });
        if (stepPriority(game)) return;
        f.priority = null;
        f.queue.shift();
        continue;
      }
      f.queue.shift();
      runStep(game, step);
      continue;
    }
    if (f.priority) f.priority = null;
    if (!alivePlayers(game).length) return;
    if (autoAdvance(game)) continue;
    return;
  }
  log(game, 'The game paused itself after too many automatic steps. Use Undo or host tools if something looks stuck.');
}

export { phaseLabel };
