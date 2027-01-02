import { attackLockedB214A } from './effects-b214A.js';   // b214A
import { abilityTextB204A, powerBlockLinesB204A } from './effects-b204A.js';   // b204A
import { redSpellHitB210B } from './effects-b210B.js';   // b210B
import { noncreatureBlockedB209A, gnostroB209A } from './effects-b209A.js';   // b209A
import { reverseLossB205B, fromChosenPlayerB205B, isZarethLineB205B } from './effects-b205B.js';   // b205B
import { effectivePower as powerNowB204A } from './combat.js';   // b204A
import { attackablePermanents } from '../game/helpers.js';   // b198C
import { flashNextB203A } from './effects-b203A.js';   // b203A
import { goadersB203B } from './effects-b203B.js';   // b203B
import { otherCantAttackB206B } from './effects-b206B.js';   // b206B
import { attackBanB198C, freeAttackB198C, freeAnyB198C, blockTaxB198C, hasTax, activationIncreaseB198C } from './effects-b198C.js';   // b198C
import { activationMoreEntry, attackDirectionBlock, nowDef, protectedFromDef } from './entry.js';
import { advocateB197C } from './effects-b197C.js';   // b197C
import { blockExceptReasonB135B, withoutExceptLinesB135B } from './effects-b135B.js';   // b135B
import { blockReasonB190C, tauntedB190C } from './effects-b190C.js';   // b190C
import { luredB197A } from './effects-b197A.js';   // b197A
import { blockExceptReasonB163A } from './effects-b163A.js';   // b163A
import { moveRollOutOfCostB137C } from './effects-b137C.js';   // b137C
import { manaExtras, ANY_COLORS } from './mana-extras.js';
import { printedDef, withOverlay } from './overlay.js';
import { isCardDefinitionComplete } from './schema.js';
import { typeBlockedB137B } from './effects-b137B.js';   // b137B: "can't be blocked by Walls"
import { attachedPowerBlockB217A } from './effects-b217A.js';   // b217A
import { powerBlockedB116A } from './effects-b116A.js';   // b116A: "can't be blocked by creatures with power N or less"
import { foldDieTablesB118C } from './effects-b118C.js';   // b118C
import { expandShortNameB125C } from './effects-b125C.js';   // b125C
import { staticFlashB192C } from './effects-b192C.js';   // b192C
import { selfFlashB177C, landwalkReasonB177C } from './effects-b177C.js';   // b177C
import { cardHasKeyword, staticConditionHolds } from './combat.js';   // b116C
import { activationOnlyReasonB64R } from './activation-b64r.js';   // batch 64 review: "Activate only if …" restrictions legal.js does not read
import { attackBlockB210A } from './effects-b210A.js';   // b210A
import { cantAttackBlockB141A } from './effects-b141A.js';   // b141A: "Sculptures you control can't attack or block"
import { noBlockReasonB202A } from './effects-b202A.js';   // b202A
import { withoutConditionalLinesB117C, cantBeBlockedNowB117C, restrictedUnlessB117C } from './effects-b117C.js';   // b117C: Threshold / Delirium / Descend statics
import { blockLimitB202B } from './effects-b202B.js';   // b202B
import { oneBlockerOnlyB205A, printedMustBeBlockedB205A } from './effects-b205A.js';   // b205A
import { oneBlockerGrantB206A } from './effects-b206A.js';   // b206A
import { withoutCowardLineB215A, cowardBlockReasonB215A, menaceB215A } from './effects-b215A.js';   // b215A
const COLORS = ['W', 'U', 'B', 'R', 'G', 'C'];
// b191C: "Sacrifice a white creature" costs.
export const COLOR_CREATURE_B191C = /^(?:white|blue|black|red|green) creature$/;
export const colorFitsB191C = (need, def) => (def?.colors || []).includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[String(need).split(' ')[0]]);

export const DEFAULT_COMMANDER_RULES = Object.freeze({
  commanderDamage: true,
  commanderDamageThreshold: 21,
  poisonLoss: true,
  poisonThreshold: 10,
  startingLife: 40,
  commanderTax: true,
  bannedList: true,
  colorIdentity: true,
  singleton: true,
  wishes: false,
  mulligan: 'commander',
  ruleZeroOverrides: false,
  firstPlayerDraw: true,
  endTurnConfirm: true,
  allowExtraLand: false,
  // Skip steps where no player can act (every skip is logged).
  autoSkip: true,
  // Seconds a player has to respond before priority passes automatically. 0 turns the timer off.
  priorityTimer: 69,
  // When true the player picks the card they drew from a physical deck instead of drawing the top card.
  physicalDraw: false,
  // Multiplayer undo needs every player still in to agree, and only for this turn's plays. One shared device always may undo.
  undo: false
});
export function normalizeRulesConfig(config = {}) { return { ...DEFAULT_COMMANDER_RULES, ...(config || {}) }; }
/** b127C: remember a player who just lost, with the life total they had as the turn began; flow.js sends the 'player-lost' event. */
export function lostNowB127C(game, p, reason) {
  if (!game) return;
  if (!Object.prototype.hasOwnProperty.call(game, '__lostB127C')) Object.defineProperty(game, '__lostB127C', { value: [], enumerable: false, configurable: true, writable: true });
  const snap = game.lifeAtTurnStartB127C;
  const was = snap && snap.turn === game.turnNumber && snap.life?.[p.playerId] != null ? Number(snap.life[p.playerId]) : Number(game.rulesConfig?.startingLife || 40);
  game.__lostB127C.push({ type: 'player-lost', playerId: p.playerId, controllerId: p.playerId, amount: was, reason });
}
export function evaluateLosses(game) {
  const rules = normalizeRulesConfig(game?.rulesConfig);
  const newly = [];
  for (const p of game?.players || []) {
    if (p.eliminated)
      continue;
    let reason = '';
    if (Number(p.life || 0) <= 0)
      reason = 'life';
    else if (rules.poisonLoss !== false && Number(p.poison || 0) >= Number(rules.poisonThreshold || 10))
      reason = 'poison';
    else if (rules.commanderDamage !== false && Object.values(p.commanderDamage || {}).some(v => Number(v) >= Number(rules.commanderDamageThreshold || 21)))
      reason = 'commander damage';
    else if (Number(p.counters?.failedDraws || 0) > 0)
      reason = 'drew from an empty library';
    else if (p.counters?.lostGame)
      reason = String(p.counters.lostGame);
    if (reason && reverseLossB205B(game, p)) continue;   // b205B: Stunning Reversal
    if (reason) {
      p.eliminated = true;
      p.eliminationReason = reason;
      newly.push({ playerId: p.playerId, reason });
      lostNowB127C(game, p, reason);   // b127C: 'player-lost' event (flow.js settle)
    }
  }
  const alive = (game?.players || []).filter(p => !p.eliminated), total = (game?.players || []).length;
  if (total > 1 && alive.length === 1) {
    game.winner = alive[0].playerId;
    game.result = 'winner';
    game.status = 'complete';
    game.completionReason = game.completionReason || 'last-player-standing';
  }
  else if (total > 1 && alive.length === 0) {
    game.winner = null;
    game.result = 'draw';
    game.status = 'complete';
    game.completionReason = game.completionReason || 'all-players-eliminated';
  }
  return { newly, alive, winner: game?.winner || null, result: game?.result || null };
}
export function parseManaCost(cost = '') {
  const symbols = [...String(cost).matchAll(/\{([^}]+)\}/g)].map(x => String(x[1] || '').toUpperCase().trim());
  const req = { generic: 0, W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, X: 0, hybrid: [], monoHybrid: [], phyrexian: [], unknown: [], nonMana: [] };
  for (const s of symbols) {
    if (/^\d+$/.test(s)) {
      req.generic += +s;
      continue;
    }
    if (COLORS.includes(s)) {
      req[s]++;
      continue;
    }
    if (s === 'X') {
      req.X++;
      continue;
    }
    if (['T', 'Q', 'E'].includes(s)) {
      req.nonMana.push(s);
      continue;
    }
    const phy = s.match(/^([WUBRGC])(?:\/([WUBRGC]))?\/P$/);
    if (phy) {
      req.phyrexian.push({ symbol: s, colors: [phy[1], phy[2]].filter(Boolean) });
      continue;
    }
    const hy = s.match(/^([WUBRGC])\/([WUBRGC])$/);
    if (hy) {
      req.hybrid.push({ symbol: s, colors: [hy[1], hy[2]] });
      continue;
    }
    const mono = s.match(/^2\/([WUBRG])$/);
    if (mono) {
      req.monoHybrid.push({ symbol: s, color: mono[1] });
      continue;
    }
    req.unknown.push(s);
  }
  return req;
}
function cloneAvailableMana(available = {}) {
  const pool = Object.fromEntries(COLORS.map(c => [c, Math.max(0, Number(available?.[c] || 0))]));
  const flex = (Array.isArray(available?.__flex) ? available.__flex : []).map(x => ({ instanceId: x.instanceId, options: [...new Set((x.options || []).filter(c => COLORS.includes(c)))], zone: x.zone || 'battlefield', zoneManaAbility: !!x.zoneManaAbility, cvkB158C: !!x.convoke && !x.improvise /* b158C: tapped for convoke (not improvise) */ })).filter(x => x.instanceId && x.options.length);
  return { pool, flex };
}
function planFixedMana(available, req) {
  const { pool, flex } = cloneAvailableMana(available), chosen = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, assignments = [], usedFlex = new Set();
  const takeFlex = (color, count) => { for (let n = 0; n < count; n++) {
    const src = flex.find(x => !usedFlex.has(x.instanceId) && x.options.includes(color));
    if (!src)
      return false;
    usedFlex.add(src.instanceId);
    assignments.push({ instanceId: src.instanceId, color, zone: src.zone, zoneManaAbility: src.zoneManaAbility, ...(src.cvkB158C ? { cvkB158C: true } : {}) });
  } return true; };
  for (const c of ['W', 'U', 'B', 'R', 'G']) {
    const need = Math.max(0, Number(req[c] || 0)), fixed = Math.min(pool[c], need);
    chosen[c] += fixed;
    pool[c] -= fixed;
    const deficit = need - fixed;
    if (deficit && !takeFlex(c, deficit))
      return null;
  }
  {
    const need = Math.max(0, Number(req.C || 0)), fixed = Math.min(pool.C, need);
    chosen.C += fixed;
    pool.C -= fixed;
    const deficit = need - fixed;
    if (deficit && !takeFlex('C', deficit))
      return null;
  }
  let generic = Math.max(0, Number(req.generic || 0));
  const cUse = Math.min(pool.C, generic);
  chosen.C += cUse;
  pool.C -= cUse;
  generic -= cUse;
  // Creatures tapped for convoke pay generic last, after lands and other sources.
  while (generic > 0) {
    const src = flex.find(x => !usedFlex.has(x.instanceId) && !x.convoke);
    if (!src)
      break;
    usedFlex.add(src.instanceId);
    const color = src.options.includes('C') ? 'C' : src.options[0];
    assignments.push({ instanceId: src.instanceId, color, generic: true, zone: src.zone, zoneManaAbility: src.zoneManaAbility, ...(src.cvkB158C ? { cvkB158C: true } : {}) });
    generic--;
  }
  for (const c of ['W', 'U', 'B', 'R', 'G']) {
    if (!generic)
      break;
    const use = Math.min(pool[c], generic);
    chosen[c] += use;
    pool[c] -= use;
    generic -= use;
  }
  while (generic > 0) {
    const src = flex.find(x => !usedFlex.has(x.instanceId));
    if (!src)
      break;
    usedFlex.add(src.instanceId);
    assignments.push({ instanceId: src.instanceId, color: src.options[0], generic: true, zone: src.zone, convoke: !!src.convoke, ...(src.cvkB158C ? { cvkB158C: true } : {}) });
    generic--;
  }
  if (generic)
    return null;
  if (assignments.length)
    chosen.__sourceAssignments = assignments;
  return { chosen, remaining: { ...pool, __flex: flex.filter(x => !usedFlex.has(x.instanceId)) }, sourceAssignments: assignments };
}
function paymentSignature(candidate) { const mana = COLORS.map(c => `${c}${Number(candidate?.chosen?.[c] || 0)}`).join('|'), sources = (candidate?.chosen?.__sourceAssignments || []).map(x => `${x.instanceId}:${x.color}`).sort().join(','); return `${mana}|life${candidate.lifePayment || 0}|${sources}`; }
export function manaPaymentOptions(available, cost, tax = 0, lifeAvailable = 0, { maxOptions = 64 } = {}) {
  const req = parseManaCost(cost);
  req.generic += Math.max(0, Number(tax || 0));
  if (req.unknown.length)
    return { ok: false, reason: `Unsupported mana symbol${req.unknown.length === 1 ? '' : 's'}: ${req.unknown.map(x => `{${x}}`).join(' ')}`, required: req, options: [] };
  const decisions = [];
  for (const h of req.hybrid)
    decisions.push({ kind: 'hybrid', symbol: h.symbol, choices: h.colors.map(color => ({ color })) });
  for (const h of req.monoHybrid)
    decisions.push({ kind: 'monoHybrid', symbol: h.symbol, choices: [{ color: h.color }, { generic: 2 }] });
  for (const p of req.phyrexian)
    decisions.push({ kind: 'phyrexian', symbol: p.symbol, choices: [...p.colors.map(color => ({ color })), { life: 2 }] });
  const base = { generic: req.generic, W: req.W, U: req.U, B: req.B, R: req.R, G: req.G, C: req.C }, raw = [], seen = new Set(), lifeCap = Math.max(0, Number(lifeAvailable || 0));
  const walk = (i, need, lifePayment, phyChoices) => { if (raw.length >= Math.max(1, Number(maxOptions || 64)) * 8)
    return; if (i >= decisions.length) {
    if (lifePayment > lifeCap)
      return;
    const planned = planFixedMana(available, need);
    if (!planned)
      return;
    const chosen = { ...planned.chosen };
    if (lifePayment)
      chosen.__lifePayment = lifePayment;
    if (phyChoices.length)
      chosen.__phyrexianChoices = phyChoices;
    const candidate = { chosen, lifePayment, sourceAssignments: planned.sourceAssignments, remaining: planned.remaining }, sig = paymentSignature(candidate);
    if (!seen.has(sig)) {
      seen.add(sig);
      raw.push(candidate);
    }
    return;
  } const d = decisions[i]; for (const choice of d.choices) {
    const next = { ...need }, phy = [...phyChoices];
    let life = lifePayment;
    if (choice.color)
      next[choice.color] = Number(next[choice.color] || 0) + 1;
    if (choice.generic)
      next.generic = Number(next.generic || 0) + choice.generic;
    if (choice.life) {
      life += choice.life;
      if (life > lifeCap)
        continue;
    }
    if (d.kind === 'phyrexian')
      phy.push({ symbol: d.symbol, paidWith: choice.life ? 'life' : choice.color, life: choice.life || 0 });
    walk(i + 1, next, life, phy);
  } };
  walk(0, base, 0, []);
  raw.sort((a, b) => Number(a.lifePayment || 0) - Number(b.lifePayment || 0));
  const options = raw.slice(0, Math.max(1, Number(maxOptions || 64)));
  if (!options.length)
    return { ok: false, reason: req.phyrexian.length ? 'Not enough mana or life to pay this Phyrexian cost.' : 'Not enough mana to pay this cost.', required: req, options: [] };
  return { ok: true, required: req, options };
}
function manaCapacitySourceUsable(game, card) {
  const def = printedDef(game, card);
  if (!/Creature/i.test(String(def?.typeLine || '')))
    return true;
  const haste = (def?.keywords || []).some(k => String(k).toLowerCase() === 'haste') || /\bHaste\b/i.test(String(def?.oracleText || '')) || (card?.temporaryEffects || []).some(e => e?.kind === 'keyword' && e?.enabled !== false && String(e.keyword || '').toLowerCase() === 'haste');
  if (haste)
    return true;
  return Number(card?.controlSinceTurn ?? card?.enteredTurn ?? -1) < Number(game?.turnNumber || 0);
}
function counterAmount(card, name) { const counters = card?.counters || {}; const target = String(name || '').toLowerCase(); for (const [k, v] of Object.entries(counters))
  if (String(k).toLowerCase() === target)
    return Math.max(0, Number(v || 0)); return 0; }
export function effectiveManaOptionsForSource({ game, player, card, definition = null, ability = null } = {}) {
  const def = definition || printedDef(game, card);
  if (!card || !def)
    return [];
  // Gemstone Caverns is conditional: without a luck counter it produces only {C};
  // with a luck counter, the replacement effect makes it one mana of any color instead.
  if (/^Gemstone Caverns$/i.test(String(def?.name || ''))) {
    return counterAmount(card, 'luck') > 0 ? ['W', 'U', 'B', 'R', 'G'] : ['C'];
  }
  // Chrome Mox: "Add one mana of any of the exiled card's colors." — the card it imprinted.
  if (/any of the exiled card'?s colors/i.test(ability?.effect || def?.oracleText || '')) {
    const imp = (game?.players || []).flatMap(p => p.deck?.exile || []).find(c => (card.imprintIds || []).includes(c.instanceId));
    return imp ? [...new Set((game.cardDefinitions?.[imp.definitionId]?.colors || []).filter(x => COLORS.includes(x)))] : [];
  }
  let options = ability?.manaOptions?.length ? [...ability.manaOptions] : Array.isArray(card?.manaCapacityOptions) ? card.manaCapacityOptions.filter(x => COLORS.includes(x)) : [];
  if (options.length < 2 && !ability) {
    options = [...new Set(tapManaAbilities(def).flatMap(row => row.options || []).filter(x => COLORS.includes(x)))];
  }
  const identity = new Set();
  for (const cmd of player?.commanders || [])
    for (const c of game?.cardDefinitions?.[cmd.cardId]?.colorIdentity || [])
      if (COLORS.includes(c))
        identity.add(c);
  if (/commander(?:'s|’s)? color identity/i.test(String(def?.oracleText || '')) && identity.size)
    options = options.filter(x => identity.has(x));
  // batch 64 review: a mana ability with an "Activate only if …" restriction (the Verges) adds its colours only while it holds.
  if (game && player && /Activate (?:this ability )?only/i.test(String(def?.oracleText || ''))) {
    if (ability) { if (activationOnlyReasonB64R(game, player, card, ability, def)) options = []; }
    else {
      const rows = tapManaAbilities(def);
      if (rows.some(r => /Activate (?:this ability )?only/i.test(r.text || ''))) { const ok = new Set(rows.filter(r => !activationOnlyReasonB64R(game, player, card, r.ability, def)).flatMap(r => r.options || [])); options = options.filter(x => ok.has(x)); }
    }
  }
  return [...new Set(options.filter(x => COLORS.includes(x)))];
}
export function playerManaAvailability(player, game = null) {
  const base = Object.fromEntries(COLORS.map(c => [c, Math.max(0, Number(player?.mana?.available?.[c] || 0))]));
  // Extra mana from Mana Reflection, Crypt Ghast, Wild Growth … for each untapped single-type source.
  const extraFlex = [];
  if (game) for (const card of player?.deck?.battlefield || []) {
    const opts = Array.isArray(card.manaCapacityOptions) && card.manaCapacityOptions.length ? card.manaCapacityOptions : (card.manaCapacityColor ? [card.manaCapacityColor] : []);
    if (!card.manaCapacityRegistered || opts.length !== 1 || card.tapped || !manaCapacitySourceUsable(game, card)) continue;
    const b = Math.max(1, Number(card.manaCapacityAmount || 1)), ex = manaExtras(game, card, opts[0], b);
    base[opts[0]] += Math.max(0, ex.amount - b);
    for (const c of ex.fixed) base[c] += 1;   // Wild Growth on an Island, Utopia Sprawl's chosen colour
    extraFlex.push(...Array.from({ length: ex.any }, (_, k) => ({ instanceId: `extra:${card.instanceId}:${k}`, options: [...ANY_COLORS], zone: 'extra', extraOf: card.instanceId })));   // Fertile Ground
  }
  const flex = [];
  for (const card of player?.deck?.battlefield || []) {
    if (card?.tapped || !manaCapacitySourceUsable(game, card))
      continue;
    const def = withOverlay(card, game?.cardDefinitions?.[card?.definitionId]);
    const options = effectiveManaOptionsForSource({ game, player, card, definition: def });
    if (options.length > 1)
      flex.push({ instanceId: card.instanceId, options, zone: 'battlefield' });
    // A mana ability granted by another permanent (Cryptolith Rite, Paradise Mantle) is not a registered source: offer it here.
    else if (options.length === 1 && ((card.grantedText?.length && !card.manaCapacityRegistered && card.grantedText.some(t => /^\{T\}: Add/i.test(t))) || (card.imprintIds?.length && /any of the exiled card'?s colors/i.test(def?.oracleText || ''))))
      flex.push({ instanceId: card.instanceId, options, zone: 'battlefield' });
  }
  // Zone-aware mana abilities explicitly permitted from hand (Spirit Guides and similar cards).
  for (const card of player?.deck?.hand || []) {
    const def = game?.cardDefinitions?.[card?.definitionId];
    for (const ability of parseActivatedAbilities(def)) {
      const cost = String(ability?.cost || '').trim();
      if (!ability?.manaAbility || !/^Exile\s+(?:this card|[^:]+?)\s+from your hand$/i.test(cost))
        continue;
      const options = [...new Set(ability.manaOptions || [])];
      if (options.length)
        flex.push({ instanceId: card.instanceId, options, zone: 'hand', zoneManaAbility: true });
    }
  }
  flex.push(...extraFlex);
  return { ...base, __flex: flex };
}
export function planMana(available, cost, tax = 0, options = {}) {
  const lifeAvailable = options && Number.isFinite(Number(options.lifeAvailable)) ? Math.max(0, Number(options.lifeAvailable)) : 0;
  const planned = manaPaymentOptions(available, cost, tax, lifeAvailable, { maxOptions: Math.max(1, Number(options.maxOptions || 64)) });
  if (!planned.ok)
    return { ok: false, reason: planned.reason, required: planned.required || parseManaCost(cost), chosen: {}, alternatives: [] };
  const best = planned.options[0];
  return { ok: true, required: planned.required, chosen: best.chosen, remaining: best.remaining, sourceAssignments: best.sourceAssignments, lifePayment: best.lifePayment || 0, alternatives: planned.options };
}
function definitionLookup(definitions, game, instance) {
  if (!instance)
    return null;
  if (definitions instanceof Map)
    return definitions.get(instance.definitionId) || null;
  return definitions?.[instance.definitionId] || game?.cardDefinitions?.[instance.definitionId] || null;
}
function spellTargetLegalityIssues({ game, player, definition, definitions } = {}) {
  const text = String(definition?.oracleText || '');
  const issues = [];
  if (!/\btarget\b/i.test(text))
    return issues;
  // A permanent spell's enters-trigger target, and any "up to one target … card", don't have to exist to cast it (Nyla with an empty graveyard).
  if (!/\b(?:Instant|Sorcery)\b/i.test(String(definition?.typeLine || '').split('—')[0]) || /\bup to (?:one|two|three|\w+) target (?:creature )?cards?\b/i.test(text))
    return issues;
  // b202A: a modal spell's graveyard mode doesn't stop the other modes (Will of the Abzan with an empty graveyard); the chosen
  // mode's own requirement still refuses it when nothing can be targeted.
  if (/(?:^|\n)\s*\u2022/.test(text) && /^Choose\b/i.test(text))
    return issues;
  if (/(?:^|\n)\s*\+\s*\{[^}]+\}[^\n]*\u2014/.test(text))
    return issues;   // b213C: Spree modes are chosen too (One Last Job with no creature card in your graveyard)
  const graveRows = (ownerOnly = false) => {
    const players = ownerOnly ? [player] : (game?.players || []);
    return players.filter(Boolean).flatMap(p => p.deck?.graveyard || []);
  };
  if (/target creature card (?:from|in) your graveyard/i.test(text)) {
    const legal = graveRows(true).some(c => /Creature/i.test(definitionLookup(definitions, game, c)?.typeLine || ''));
    if (!legal)
      issues.push('No creature card is available in your graveyard to target.');
  }
  else if (/target creature card (?:from|in) (?:a|any) graveyard/i.test(text)) {
    const legal = graveRows(false).some(c => /Creature/i.test(definitionLookup(definitions, game, c)?.typeLine || ''));
    if (!legal)
      issues.push('No creature card is available in a graveyard to target.');
  }
  else if (/target card (?:from|in) your graveyard/i.test(text)) {
    if (!graveRows(true).length)
      issues.push('No card is available in your graveyard to target.');
  }
  else if (/target card (?:from|in) (?:a|any) graveyard/i.test(text)) {
    if (!graveRows(false).length)
      issues.push('No card is available in a graveyard to target.');
  }
  return issues;
}
export function validatePlay({ game, player, definition, instance, kind = 'cast', commander = null, definitions, costOverride = null, extraFlex = [] }) {
  const reasons = [];
  const warnings = [];
  if (!definition || !isCardDefinitionComplete(definition))
    reasons.push('Card data is unresolved or incomplete.');
  if (instance && instance.ownerId !== player.playerId && !(instance.zone === 'exile' && instance.playPermission?.playerId === player.playerId))   // b188C: another player's card you were allowed to cast (Psychic Intrusion, Gonti) was refused
    reasons.push('This card is not owned by this player.');
  if (kind !== 'land' && noncreatureBlockedB209A(game, player, definition)) reasons.push('You can\u2019t cast noncreature spells.');   // b209A
  const main = ['precombat-main', 'postcombat-main'].includes(game.phase);
  const active = game?.activePlayerId === player?.playerId;
  const stackEmpty = !Array.isArray(game?.stack) || game.stack.length === 0;
  const type = definition?.typeLine || '';
  const selfFlash177C = selfFlashB177C(game, player, definition);   // b177C: "you may cast this spell as though it had flash if <state>" (null = another wording: old reading)
  // batch 67 review: only the Flash keyword counts; a sentence "… as though it/they had flash …" (Radagast, Elsha, Bard's Company, Timely Ward, offering reminders) is not this card's flash.
  const hasFlash = selfFlash177C === null ? (/\bFlash\b/i.test(String(definition?.oracleText || '').replace(/\([^()]*\)/g, '').replace(/[^.\n]*\bas though (?:it|they) had flash\b[^.\n]*\.?/gi, '')) || (definition?.keywords || []).some(k => String(k).toLowerCase() === 'flash')) : selfFlash177C;
  const instantSpeed = /\bInstant\b/i.test(type) || hasFlash || (kind !== 'land' && flashNextB203A(player, definition)) /* b203A: Progenitor's Icon */ || (kind !== 'land' && staticFlashB192C(game, player, definition)) /* b192C: Leyline of Anticipation, Yeva, Heliod */ || (player?.temporaryPermissions || []).some(x => x?.kind === 'flash' && (!x.words || new RegExp(`\\b${x.words}\\b`, 'i').test(type)));   // b124A: "creature spells … as though they had flash" fits a kind of spell
  if (kind !== 'land' && /Cast this spell only during (?:the )?combat\b/i.test(String(definition?.oracleText || '')) && !['begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat'].includes(game?.phase))
    reasons.push('This spell can be cast only during combat.');
  if (kind !== 'land' && /(?:^|\n)\s*Cast this spell only during an opponent'?s turn\.?\s*(?:\n|$)/i.test(String(definition?.oracleText || '')) && game?.activePlayerId === player?.playerId)
    reasons.push('This spell can be cast only during an opponent\'s turn.');   // b214B: Delirium (only the combat wording was checked)
  // b210B: Suffocation
  if (kind !== 'land' && /Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell/i.test(String(definition?.oracleText || '')) && !redSpellHitB210B(game, player?.playerId))
    reasons.push('You were not dealt damage this turn by a red instant or sorcery spell.');
  // b215B: Mirror Match
  if (kind !== 'land' && /Cast this spell only during the declare blockers step\./i.test(String(definition?.oracleText || '')) && ['Mirror Match', 'Fog Patch' /* b217A */].includes(definition?.name) && (game?.phase !== 'declare-blockers' || (game?.flow?.blocks?.pending || []).includes(player?.playerId)))
    reasons.push('This spell can be cast only during the declare blockers step.');
  // b175A: Flash Foliage "Cast this spell only during combat after blockers are declared."
  if (kind !== 'land' && /Cast this spell only during combat after blockers are declared/i.test(String(definition?.oracleText || '')) && (game?.phase !== 'declare-blockers' || (game?.flow?.blocks?.pending || []).includes(player?.playerId)))
    reasons.push('This spell can be cast only during combat after blockers are declared.');
  if (kind !== 'land' && /Cast this spell only during combat on an opponent'?s turn/i.test(String(definition?.oracleText || '')) && game?.activePlayerId === player?.playerId)
    reasons.push('This spell can be cast only during an opponent\'s turn.');
  if (kind !== 'land' && /Cast this spell only during combat on an opponent'?s turn/i.test(String(definition?.oracleText || '')) && ['untap', 'upkeep', 'draw', 'precombat-main', 'postcombat-main', 'end-step', 'cleanup'].includes(game?.phase))
    reasons.push('This spell can be cast only during combat.');   // b192C: Take the Bait (the phase was not checked)
  if (kind === 'land') {
    if (!active || !main || !stackEmpty)
      reasons.push('A land can normally be played only during your own main phase while the stack is empty.');
    const landLimit = (game.rulesConfig?.allowExtraLand ? 2 : 1) + Number(player.counters?.extraLandPlaysThisTurn || 0) + staticExtraLandsB94r(game, player);
    if (player.noLandPlayTurn === game.turnNumber)
      reasons.push('You can\'t play lands this turn.');
    if ((player.counters?.landsPlayedThisTurn || 0) >= landLimit)
      reasons.push('Normal land play for this turn has already been used.');
  }
  else if (!instantSpeed && (!active || !main || !stackEmpty))
    reasons.push('This card normally requires your own main phase while the stack is empty.');
  if (kind !== 'land' && definition)
    reasons.push(...spellTargetLegalityIssues({ game, player, definition, definitions }));
  const rules = normalizeRulesConfig(game?.rulesConfig);
  const identity = definitions ? effectiveIdentity(player, definitions) : [];
  if (rules.colorIdentity !== false && definition && identity.length && definition.colorIdentity.some(c => !identity.includes(c)))
    reasons.push('Card color identity is outside the commander identity.');
  const tax = commander && rules.commanderTax !== false ? commander.commanderTax : 0;
  // A card cannot help pay for itself (for example a Spirit Guide exiled from hand for mana).
  const available = playerManaAvailability(player, game);
  if (instance) available.__flex = available.__flex.filter(x => x.instanceId !== instance.instanceId);
  available.__flex.push(...extraFlex.filter(x => !available.__flex.some(y => y.instanceId === x.instanceId)));
  // costOverride is the full cost already worked out (alternative cost, tax, reductions).
  const payment = kind === 'land' ? { ok: true, chosen: {} } : costOverride !== null ? planMana(available, costOverride, 0, { lifeAvailable: Number(player?.life || 0) }) : planMana(available, definition?.manaCost || '', tax, { lifeAvailable: Number(player?.life || 0) });
  if (!payment.ok)
    reasons.push(payment.reason);
  if (rules.ruleZeroOverrides && reasons.length) {
    warnings.push(...reasons.map(x => `Rule Zero override: ${x}`));
    return { legal: true, reasons: [], requiredMana: payment.required || {}, suggestedPayment: payment.chosen || {}, warnings, overridden: true };
  }
  return { legal: reasons.length === 0, reasons, requiredMana: payment.required || {}, suggestedPayment: payment.chosen || {}, warnings };
}
function effectiveIdentity(player, definitions) { return [...new Set(player.commanders.flatMap(c => definitions.get(c.cardId)?.colorIdentity || []))]; }
export function isCommanderEligible(card) {
  if (!card)
    return false;
  const type = card.typeLine || '', text = card.oracleText || '';
  return (/Legendary/i.test(type) && /Creature/i.test(type)) || /can be your commander/i.test(text);
}
export function isSecondaryCommanderEligible(card) {
  return isCommanderEligible(card) || background(card);
}
function characterSelectPartner(x) { return /Partner\s*[—-]\s*Character select/i.test(x?.oracleText || ''); }
function plainPartner(x) { return !characterSelectPartner(x) && /(^|\n)Partner\b(?! with)/i.test(x?.oracleText || ''); }
function friends(x) { return /Friends forever/i.test(x?.oracleText || ''); }
function doctor(x) { return /Legendary Creature[^—]*—[^\n]*Doctor\b/i.test(x?.typeLine || ''); }
function doctorsComp(x) { return /Doctor's companion/i.test(x?.oracleText || ''); }
function background(x) { return /Legendary Enchantment\s+—\s+Background/i.test(x?.typeLine || ''); }
function chooseBg(x) { return /Choose a Background/i.test(x?.oracleText || ''); }
function partnerWith(x, y) { return new RegExp(`Partner with\\s+${String(y?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(x?.oracleText || ''); }
export function allowsSecondaryCommander(card) {
  if (!card)
    return false;
  return plainPartner(card) || characterSelectPartner(card) || friends(card) || doctorsComp(card) || chooseBg(card) || background(card) || /Partner with\s+/i.test(card.oracleText || '') || doctor(card);
}
export function canShareCommandZone(a, b) {
  if (!a || !b || a.definitionId === b.definitionId)
    return false;
  return (plainPartner(a) && plainPartner(b)) || (characterSelectPartner(a) && characterSelectPartner(b)) || (friends(a) && friends(b)) || (doctor(a) && doctorsComp(b)) || (doctor(b) && doctorsComp(a)) || (background(a) && chooseBg(b)) || (background(b) && chooseBg(a)) || partnerWith(a, b) || partnerWith(b, a);
}
export function validateCommanderConfiguration(commanders = []) {
  if (commanders.length < 1 || commanders.length > 2)
    return { legal: false, reasons: ['Commander requires one commander or an allowed two-card commander configuration.'] };
  if (commanders.length === 1)
    return isCommanderEligible(commanders[0]) ? { legal: true, reasons: [] } : { legal: false, reasons: ['The selected card is not legally eligible to be a commander.'] };
  if (commanders.some(c => !isSecondaryCommanderEligible(c)))
    return { legal: false, reasons: ['Every selected command-zone card must be legal in that Commander configuration.'] };
  const legal = canShareCommandZone(commanders[0], commanders[1]);
  return { legal, reasons: legal ? [] : ['These two cards do not form a legal shared commander configuration.'] };
}
export function validateDeckColorIdentity(definitions, commanders) {
  const identity = [...new Set(commanders.flatMap(c => c.colorIdentity || []))];
  const violations = [];
  for (const d of definitions) {
    if ((d.colorIdentity || []).some(c => !identity.includes(c)))
      violations.push(d.name);
  }
  return { legal: violations.length === 0, identity, violations };
}
function instanceKeyword(instance, definition, name) {
  const n = String(name || '').toLowerCase();
  // "loses defender" / "can attack as though it didn't have defender" wins over every source of the keyword.
  if ((instance?.temporaryEffects || []).some(e => e?.kind === 'keyword' && e?.enabled === false && String(e.keyword || '').toLowerCase() === n))
    return false;
  if (new RegExp(`\\b${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(String(definition?.oracleText || '').split('\n').filter(l => !/^Max speed — /.test(l)).map(l => (n === 'defender' ? l.replace(/\btokens? with [^.\n]*/gi, '') : l)) /* b209B: a token "with defender" does not give its maker defender (Basalt Golem) */.join('\n')))   // b116C: a Max speed line is only true at max speed (combat.js)
    return true;
  if ((definition?.keywords || []).some(x => String(x).toLowerCase() === n))
    return true;
  return (instance?.temporaryEffects || []).some(e => e?.kind === 'keyword' && e?.enabled !== false && String(e.keyword || '').toLowerCase() === n);
}
function combatRestriction(instance, name) { return (instance?.temporaryEffects || []).some(e => e?.kind === 'combat-restriction' && e?.restriction === name); }
export function validateAttack({ game, attackerId, defenderId, instance, definition = null }) {
  const reasons = [];
  if (!['combat', 'begin-combat', 'declare-attackers'].includes(game.phase))
    reasons.push('Attacks can be declared only during combat.');
  if (attackerId === defenderId)
    reasons.push('A player cannot attack themselves.');
  const defender = (game.players || []).find(p => p.playerId === defenderId);
  if (!defender)
    reasons.push('The chosen defending player is not in this game.');
  else if (defender.eliminated)
    reasons.push('An eliminated player cannot be attacked.');
  if (instance?.tapped)
    reasons.push('A tapped creature cannot attack.');
  if (attackLockedB214A(game, attackerId, defenderId)) reasons.push("This player can't attack that player this turn.");   // b214A: Willie Lumpkin
  if (combatRestriction(instance, 'cant-attack-or-block') || combatRestriction(instance, 'cant-attack'))
    reasons.push('This creature cannot attack right now.');
  if (game?.b174CNoAttack && game.b174CNoAttack[attackerId] === game.turnNumber)   // b174C: Peace in Our Time: "they can't attack this turn" (a whole player)
    reasons.push('This player cannot attack this turn.');
  if (definition && !/Creature/i.test(definition.typeLine || ''))
    reasons.push('Only creatures can attack.');
  // b116C: "This creature can attack as though it didn't have defender as long as there are four or more card types among cards in your graveyard" (Delirium, Hellbent): only while that holds.
  const asThough = String(definition?.oracleText || '').replace(/\([^()]*\)/g, '').match(/can attack as though it didn'?t have defender(?: as long as ([^.\n]+))?/i);
  if (instanceKeyword(instance, definition, 'Defender') && !(asThough && (!asThough[1] || staticConditionHolds(game, instance, asThough[1]))))
    reasons.push('A creature with defender cannot attack.');
  // Goaded: it attacks a player other than the goading player(s) if it can.
  const goaders = goadersOf(game, instance, attackerId);
  if (goaders.has(defenderId) && (game.players || []).some(p => !p.eliminated && p.playerId !== attackerId && !goaders.has(p.playerId) && freeAttackB198C(game, instance, p.playerId)))   /* b198C: never forced to pay a tax */
    reasons.push('This creature is goaded: it must attack a player who did not goad it.');
  { const why = attackDirectionBlock(game, attackerId, defenderId); if (why) reasons.push(why); }   // Pramikon
  if (instance && defender && !attackablePermanents(game, defender).length) { const why = attackBanB198C(game, instance, defenderId); if (why) reasons.push(why); }   // b198C: Elephant Grass
  { const why = attackBlockB210A(game, instance, defender); if (why) reasons.push(why); }   // b210A: Veiled Serpent
  { const why = cantAttackBlockB141A(game, instance, definition, 'attack'); if (why) reasons.push(why); }   // b141A
  if (otherCantAttackB206B(game, instance)) reasons.push('Other creatures can\u2019t attack this turn.');   // b206B: Intimidation Bolt
  { const why = restrictedUnlessB117C(game, instance, definition, 'attack'); if (why) reasons.push(why); }   // b117C: "can't attack (or block) unless there are four or more card types among cards in your graveyard"
  const haste = instanceKeyword(instance, definition, 'Haste') || cardHasKeyword(instance, definition, 'Haste', game);   // b116C: haste from a Max speed line
  if (!haste && Number(instance?.controlSinceTurn ?? instance?.enteredTurn ?? -1) >= Number(game.turnNumber))
    reasons.push('This creature has summoning sickness and cannot attack this turn.');
  return { legal: !reasons.length, reasons };
}
export function validateBlock({ blocker, definition, attackerDefinition, attacker = null, game = null }) {
  const reasons = [];
  if (!blocker)
    reasons.push('A blocker must be an actual creature card.');
  if (definition && !/Creature/i.test(definition.typeLine || ''))
    reasons.push('Only creatures can block.');
  if (blocker?.tapped)
    reasons.push('A tapped creature cannot block.');
  if (combatRestriction(blocker, 'cant-block') || combatRestriction(blocker, 'cant-attack-or-block'))
    reasons.push('This creature cannot block this turn.');
  const bt = withoutConditionalLinesB117C(definition), at = withoutConditionalLinesB117C(attackerDefinition);   // b117C: the conditional lines are checked below
  if (game && attacker && (protectedFromDef(game, attacker, blocker?.instanceId ? nowDef(game, blocker) : definition) || fromChosenPlayerB205B(game, attacker, blocker?.controllerId) /* b205B */)) reasons.push('Protection: this creature can’t block that attacker.');   // 702.16f
  { const why = attacker && cowardBlockReasonB215A(game, nowDef(game, blocker) || definition, attackerDefinition); if (why) reasons.push(why); }   // b215A: Boldwyr Intimidator
  { const why = cantAttackBlockB141A(game, blocker, definition, 'block'); if (why) reasons.push(why); }   // b141A
  { const why = restrictedUnlessB117C(game, blocker, definition, 'block'); if (why) reasons.push(why); if (attacker && cantBeBlockedNowB117C(game, attacker, attackerDefinition)) reasons.push('This attacker cannot be blocked (its condition holds).'); }   // b117C
  if (/can'?t block/i.test(withoutCowardLineB215A(bt).replace(/[^\n]*can'?t block unless (?:its|their) controller pays[^\n]*/gi, '').replace(/remove this creature from combat and it can'?t block this turn/gi, '') /* b210A: Ydwen Efreet's lost flip is not a standing ban */) /* b198C: a tax is not a ban */ || /(?:^|\n)\s*Decayed\b/i.test(bt.replace(/\([^()]*\)/g, '')) || blocker?.decayedB213C /* b213C: Ghouls' Night Out */)
    reasons.push('This creature cannot block.');
  if (game && game.noBlocksTurnB182B === game.turnNumber) reasons.push('Creatures can\u2019t be blocked this turn.');   // b182B: Venser, the Sojourner
  const powerB204A = powerBlockLinesB204A(attackerDefinition, at);   // b204A: "can't be blocked by creatures with power N or less" is a limit, not "can't be blocked"
  if (powerB204A.limits.length) { const p = game ? powerNowB204A(blocker, definition, game) : Number(definition?.power || 0); if (powerB204A.limits.some(x => x.less ? p <= x.n : p >= x.n)) reasons.push('This attacker cannot be blocked by a creature with that power.'); }
  if (game && attacker && blocker?.instanceId && attachedPowerBlockB217A(game, attacker, blocker, definition)) reasons.push('This attacker cannot be blocked by a creature with that power.');   // b217A: Kithkin Armor
  // b209B: "This creature can't be blocked by artifact creatures." (Basalt Golem) was read as fully unblockable.
  const noArtifactBlockB209B = /can['\u2019]?t be blocked by artifact creatures/gi;
  if (/can['\u2019]?t be blocked by artifact creatures/i.test(at) && /\bArtifact\b/.test(definition?.typeLine || '')) reasons.push('This attacker cannot be blocked by artifact creatures.');
  if (/can'?t be blocked/i.test(withoutExceptLinesB135B(powerB204A.text).replace(/can['\u2019]?t be blocked by more than one creature/gi, '') /* b205A: a blocker limit, was read as unblockable */.replace(noArtifactBlockB209B, '')) || combatRestriction(attacker, 'cant-be-blocked'))
    reasons.push('This attacker cannot be blocked.');
  if (blocker && ['W', 'U', 'B', 'R', 'G'].some(c => combatRestriction(attacker, `cant-be-blocked-by-color-${c}`) && ((attacker && blocker?.instanceId && game ? nowDef(game, blocker)?.colors : null) || definition?.colors || []).includes(c))) reasons.push('This attacker cannot be blocked by creatures of that colour this turn.');   // b217A: Sungold Sentinel
  if (combatRestriction(attacker, 'cant-be-blocked-by-tokens') && blocker?.token) reasons.push('This attacker cannot be blocked by creature tokens this turn.');   // b181B: Legion Loyalist
  if (combatRestriction(attacker, 'cant-be-blocked-except-flying-reach') && !instanceKeyword(blocker, definition, 'Flying') && !instanceKeyword(blocker, definition, 'Reach'))   // b214C: Tatsunari
    reasons.push('Only a creature with flying or reach can block it this turn.');
  if (combatRestriction(attacker, 'cant-be-blocked-except-haste') && !instanceKeyword(blocker, definition, 'Haste'))   // b115B: Gingerbrute
    reasons.push('This attacker can be blocked only by creatures with haste.');
  { const why = game && noBlockReasonB202A(game, attacker, blocker); if (why) reasons.push(why); }   // b202A: Skrelv, The Black Gate
  { const why = landwalkReasonB177C(game, attacker, blocker); if (why) reasons.push(why); }   // b177C: landwalk granted until end of turn
  { const why = blockExceptReasonB135B(attacker, attackerDefinition, definition); if (why) reasons.push(why); }   // b135B: "can't be blocked except by Spirits"
  { const why = blockReasonB190C(game, attacker, blocker); if (why) reasons.push(why); }   // b190C: Dread Charge
  { const why = blockExceptReasonB163A(attacker, definition); if (why) reasons.push(why); }   // b163A: Firefright Mage
  { const why = typeBlockedB137B(attacker, definition); if (why) reasons.push(why); }   // b137B: Kick in the Door
  if (powerBlockedB116A(attacker, blocker, definition, game))   // b116A: Cavern Stomper, Verdant Outrider
    reasons.push('This attacker cannot be blocked by a creature with that little power.');
  const flying = instanceKeyword(attacker, attackerDefinition, 'Flying'), reach = instanceKeyword(blocker, definition, 'Reach'), blockerFlying = instanceKeyword(blocker, definition, 'Flying');
  if (flying && !reach && !blockerFlying)
    reasons.push('A creature with flying can be blocked only by flying or reach unless another effect allows it.');
  if (instanceKeyword(attacker, attackerDefinition, 'Shadow') && !instanceKeyword(blocker, definition, 'Shadow'))
    reasons.push('Shadow prevents this creature from blocking that attacker.');
  if (!instanceKeyword(attacker, attackerDefinition, 'Shadow') && instanceKeyword(blocker, definition, 'Shadow'))
    reasons.push('A creature with shadow can block only creatures with shadow.');
  if (!flying && String(bt || '').split('\n').some(l => { const x = l.trim().toLowerCase().replace(/\.$/, ''); return x === 'this creature can block only creatures with flying' || x === 'this token can block only creatures with flying' || x === `${String(definition?.name || '\u0000').toLowerCase()} can block only creatures with flying`; }))   // b175B: "This creature / This token can block only creatures with flying." (Cloud Sprite, Cloudseeder's token, the Drone tokens)
    reasons.push('It can block only creatures with flying.');
  const blockerArtifact = /Artifact/i.test(definition?.typeLine || ''), blockerColors = definition?.colors || [];
  if (instanceKeyword(attacker, attackerDefinition, 'Fear') && !blockerArtifact && !blockerColors.includes('B'))
    reasons.push('Fear: only artifact or black creatures can block it.');
  if (instanceKeyword(attacker, attackerDefinition, 'Intimidate') && !blockerArtifact && !blockerColors.some(c => (attackerDefinition?.colors || []).includes(c)))
    reasons.push('Intimidate: only artifact creatures or creatures sharing a color can block it.');
  // "Target creature can't block this creature this turn."
  if ((blocker?.temporaryEffects || []).some(e => e?.kind === 'cant-block-creature' && e.creatureId === attacker?.instanceId))
    reasons.push('It can\u2019t block that creature this turn.');
  // Skulk: can't be blocked by creatures with greater power. Unleash: a creature with a +1/+1 counter can't block.
  if (instanceKeyword(attacker, attackerDefinition, 'Skulk') && Number(definition?.power || 0) + Number(blocker?.counters?.['+1/+1'] || 0) - Number(blocker?.counters?.['-1/-1'] || 0) > Number(attackerDefinition?.power || 0) + Number(attacker?.counters?.['+1/+1'] || 0) - Number(attacker?.counters?.['-1/-1'] || 0))
    reasons.push('Skulk: creatures with greater power can\u2019t block it.');
  if (/(?:^|\n)\s*Unleash\b/i.test(String(definition?.oracleText || '')) && Number(blocker?.counters?.['+1/+1'] || 0) > 0)
    reasons.push('Unleash: it has a +1/+1 counter, so it can\u2019t block.');
  if (instanceKeyword(attacker, attackerDefinition, 'Horsemanship') && !instanceKeyword(blocker, definition, 'Horsemanship'))
    reasons.push('Horsemanship: only creatures with horsemanship can block it.');
  return { legal: !reasons.length, reasons };
}
export function validateForcedBlockAssignments({ game, defender, assignments = [] } = {}) {
  const reasons = [];
  if (!game || !defender)
    return { legal: true, reasons };
  const attackers = (game.combatState?.attackers || []).filter(a => a.defenderId === defender.playerId);
  for (const blocker of defender.deck?.battlefield || []) {
    for (const fx of blocker.temporaryEffects || []) {
      if (fx?.kind !== 'forced-block' || !fx.attackerId)
        continue;
      const attack = attackers.find(a => a.instanceId === fx.attackerId);
      if (!attack)
        continue;
      const attackerOwner = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === attack.instanceId));
      const attacker = attackerOwner?.deck?.battlefield?.find(c => c.instanceId === attack.instanceId);
      const bdef = printedDef(game, blocker), adef = attacker && printedDef(game, attacker);
      if (!attacker || hasTax(blockTaxB198C(game, blocker)) /* b198C */ || !validateBlock({ blocker, definition: bdef, attackerDefinition: adef, attacker, game }).legal)
        continue;
      const assigned = assignments.some(x => x.blockerId === blocker.instanceId && x.attackerId === attack.instanceId);
      if (!assigned)
        reasons.push(`${bdef?.name || 'A creature'} must block ${adef?.name || 'the chosen attacker'} if able.`);
    }
  }
  // Build 102: "Target creature blocks this turn if able" (any attacker), "It must be blocked this turn if able", and
  // "All creatures able to block target creature this turn do so" (Lure for one turn).
  const findCard = id => { for (const q of game.players || []) { const c = (q.deck?.battlefield || []).find(x => x.instanceId === id); if (c) return c; } return null; };
  const canBlock = (b, a) => !!a && !hasTax(blockTaxB198C(game, b)) /* b198C: never forced to pay */ && validateBlock({ blocker: b, definition: printedDef(game, b), attackerDefinition: printedDef(game, a), attacker: a, game }).legal;
  const mine = defender.deck?.battlefield || [];
  for (const blocker of mine) {
    if (!(blocker.temporaryEffects || []).some(e => e?.kind === 'must-block-any')) continue;
    if (assignments.some(x => x.blockerId === blocker.instanceId)) continue;
    if (attackers.some(a => canBlock(blocker, findCard(a.instanceId)))) reasons.push(`${game.cardDefinitions?.[blocker.definitionId]?.name || 'A creature'} must block this turn if able.`);
  }
  for (const a of attackers) {
    const card = findCard(a.instanceId);
    if (!card) continue;
    const fx = card.temporaryEffects || [];
    const name = game.cardDefinitions?.[card.definitionId]?.name || 'That attacker';
    if (fx.some(e => e?.kind === 'lure-turn')) {
      for (const b of mine) if (canBlock(b, card) && !assignments.some(x => x.blockerId === b.instanceId && x.attackerId === card.instanceId)) reasons.push(`${game.cardDefinitions?.[b.definitionId]?.name || 'A creature'} must block ${name} if able.`);
    } else if ((fx.some(e => e?.kind === 'must-be-blocked') || equippedMustBeBlockedB175C(game, card) || (!defender.bot /* b205A: the practice bot picks its own blocks */ && printedMustBeBlockedB205A(printedDef(game, card)))) && !assignments.some(x => x.attackerId === card.instanceId) && mine.some(b => canBlock(b, card) && !assignments.some(x => x.blockerId === b.instanceId)))
      reasons.push(`${name} must be blocked if able.`);
  }
  return { legal: reasons.length === 0, reasons };
}
export function validateBlockAssignments({ game, defender, assignments = [] } = {}) {
  const reasons = [];
  if (!game || !defender)
    return { legal: false, reasons: ['Defender and game state are required.'] };
  const incoming = (game.combatState?.attackers || []).filter(a => a.defenderId === defender.playerId);
  const incomingIds = new Set(incoming.map(a => a.instanceId));
  const seenPairs = new Set(), counts = new Map();
  for (const row of assignments || []) {
    if (!row?.blockerId || !row?.attackerId) {
      reasons.push('Every blocker assignment must name a blocker and attacker.');
      continue;
    }
    const pair = `${row.blockerId}=>${row.attackerId}`;
    if (seenPairs.has(pair)) {
      reasons.push('The same blocker cannot be assigned to the same attacker more than once.');
      continue;
    }
    seenPairs.add(pair);
    if (!incomingIds.has(row.attackerId)) {
      reasons.push('A blocker was assigned to a creature that is not attacking this defender.');
      continue;
    }
    const blocker = (defender.deck?.battlefield || []).find(c => c.instanceId === row.blockerId);
    if (!blocker) {
      reasons.push('A blocker assignment references a creature this defender does not control on the battlefield.');
      continue;
    }
    const attack = incoming.find(a => a.instanceId === row.attackerId);
    const attackerOwner = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === attack?.instanceId));
    const attacker = attackerOwner?.deck?.battlefield?.find(c => c.instanceId === attack?.instanceId);
    const bdef = printedDef(game, blocker), adef = attacker && printedDef(game, attacker);
    const legal = validateBlock({ blocker, definition: bdef, attackerDefinition: adef, attacker, game });
    if (!legal.legal) {
      reasons.push(`${bdef?.name || 'That creature'} cannot block ${adef?.name || 'that attacker'}: ${legal.reasons[0] || 'illegal block'}`);
      continue;
    }
    counts.set(blocker.instanceId, (counts.get(blocker.instanceId) || 0) + 1);
    if (counts.get(blocker.instanceId) > blockerCapacity(bdef, blocker))
      reasons.push(`${bdef?.name || 'That creature'} is assigned to block more attackers than it can legally block.`);
  }
  for (const attack of incoming) {
    const attackerOwner = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === attack.instanceId));
    const attacker = attackerOwner?.deck?.battlefield?.find(c => c.instanceId === attack.instanceId);
    const adef = attacker && printedDef(game, attacker);
    const count = (assignments || []).filter(x => x.attackerId === attack.instanceId).length, min = Math.max(attackerMinimumBlockers(adef, attacker), menaceB215A(game, attack) ? 2 : 1);   // b215A: Triarch Stalker

    if (count > 0 && count < min)
      reasons.push(`${adef?.name || 'That attacker'} requires at least ${min} blockers.`);
    if (count > 1 && (oneBlockerOnlyB205A(adef) || oneBlockerGrantB206A(attacker) /* b206A */ || oneBlockerB95r(game, attacker, adef, attackerOwner) || (attacker?.temporaryEffects || []).some(e => e?.kind === 'one-blocker-b215A'))) reasons.push(`${adef?.name || 'That attacker'} can't be blocked by more than one creature.`);   // b205A
  }
  if (blockLimitB202B(game, defender, assignments)) reasons.push('You can block with only one creature this combat.');   // b202B: Mirri
  const forced = validateForcedBlockAssignments({ game, defender, assignments });
  if (!forced.legal)
    reasons.push(...forced.reasons);
  return { legal: reasons.length === 0, reasons };
}
const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
function commanderCopyLimit(card) {
  if (!card)
    return 1;
  if (/\bBasic\b.*\bLand\b/i.test(card.typeLine || ''))
    return Infinity;
  const text = String(card.oracleText || '');
  if (/A deck can have any number of cards named/i.test(text))
    return Infinity;
  const m = text.match(/A deck can have up to\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+cards named/i);
  if (m) {
    const k = String(m[1]).toLowerCase();
    return /^\d+$/.test(k) ? Number(k) : (NUMBER_WORDS[k] || 1);
  }
  return 1;
}
export function validateCommanderDeck({ manifest = [], definitions = [], commanders = [], rulesConfig = {} } = {}) {
  const rules = normalizeRulesConfig(rulesConfig);
  const reasons = [];
  const warnings = [];
  const defs = definitions instanceof Map ? definitions : new Map((definitions || []).map(d => [d.definitionId, d]));
  const total = (manifest || []).reduce((n, e) => n + Number(e.quantity ?? e.qty ?? 1), 0);
  if (total !== 100)
    reasons.push(`Commander decks must contain exactly 100 cards including commander(s); this deck has ${total}.`);
  const commanderCheck = validateCommanderConfiguration(commanders);
  if (!commanderCheck.legal)
    reasons.push(...commanderCheck.reasons);
  for (const c of commanders) {
    const qty = (manifest || []).filter(e => e.definitionId === c.definitionId).reduce((n, e) => n + Number(e.quantity ?? e.qty ?? 1), 0);
    if (qty < 1)
      reasons.push(`${c.name || 'Selected commander'} is not present in the 100-card deck list.`);
  }
  const byName = new Map();
  for (const e of manifest || []) {
    const d = defs.get(e.definitionId);
    const q = Number(e.quantity ?? e.qty ?? 1);
    if (!Number.isInteger(q) || q < 1) {
      reasons.push(`Deck quantities must be positive whole numbers (${e.definitionId}).`);
      continue;
    }
    if (!d) {
      reasons.push(`Deck contains an unresolved card definition (${e.definitionId}).`);
      continue;
    }
    const key = String(d.name || '').toLocaleLowerCase('en-US');
    const row = byName.get(key) || { name: d.name, quantity: 0, card: d };
    row.quantity += q;
    byName.set(key, row);
    const commanderLegality = d.legalities?.commander;
    if (rules.bannedList !== false && commanderLegality && commanderLegality !== 'legal')
      reasons.push(`${d.name} is ${commanderLegality.replace('_', ' ')} in Commander.`);
  }
  if (rules.singleton !== false)
    for (const { name, quantity, card } of byName.values()) {
      const limit = commanderCopyLimit(card);
      if (quantity > limit)
        reasons.push(limit === 1 ? `${name} appears ${quantity} times; Commander is singleton except for basic lands or cards whose rules text allows extra copies.` : `${name} appears ${quantity} times; its rules allow at most ${limit}.`);
    }
  const identity = validateDeckColorIdentity([...defs.values()], commanders);
  if (rules.colorIdentity !== false && !identity.legal)
    reasons.push(`Cards outside commander color identity: ${identity.violations.slice(0, 8).join(', ')}${identity.violations.length > 8 ? '…' : ''}`);
  return { legal: reasons.length === 0, reasons: [...new Set(reasons)], warnings, total, identity: identity.identity };
}
export function isBasicLand(definition) { return /\bBasic\b.*\bLand\b/i.test(definition?.typeLine || ''); }
export function basicLandManaColor(definition) { const t = definition?.typeLine || ''; if (!isBasicLand(definition))
  return null; if (/Plains/i.test(t))
  return 'W'; if (/Island/i.test(t))
  return 'U'; if (/Swamp/i.test(t))
  return 'B'; if (/Mountain/i.test(t))
  return 'R'; if (/Forest/i.test(t))
  return 'G'; return null; }
export function parseActivatedAbilities(definition) {
  const raw = expandShortNameB125C(definition, foldDieTablesB118C(String(definition?.oracleText || '').replace(/\r/g, '')));   // b118C; b125C: short legendary names
  // Equip is an activated ability written as a keyword: treat "Equip {2}" as "{2}: Attach …".
  const lines = raw.split('\n').map(x => x.trim()).filter(Boolean)
    .map(x => x.replace(/^Equip\s*((?:\{[^}]+\})+).*$/i, '$1: Attach this Equipment to target creature you control. Activate only as a sorcery.'))
    // A keyword line's reminder text ("Cycling {3} ({3}, Discard this card: Draw a card.)") explains the keyword; it is
    // not a second ability. A line that is only reminder text ("({T}: Add {G}, {U}, or {R}.)") is kept: it is the mana.
    .map(x => (/^\(/.test(x) ? x : x.replace(/\s*\([^()]*\)/g, '').trim())).filter(Boolean);
  const abilities = [];
  let current = null;
  for (const line of lines) {
    // A colon inside quotes is an ability granted to something else ('Equipped creature has "{T}: …"').
    const quoteAt = line.indexOf('"');
    const looksActivated = !isZarethLineB205B(line) /* b205B: a hand ability, offered by legal.js */ && line.includes(':') && !(quoteAt >= 0 && quoteAt < line.indexOf(':')) && !/^[•—-]/.test(line) && !/^(When|Whenever|At)\b/i.test(line) && !/(?:^|[—-]\s*)(When|Whenever|At)\b/i.test(line);
    if (looksActivated) {
      if (current)
        abilities.push(current);
      current = { text: line, continuations: [] };
    }
    else if (current && (/^[•—-]/.test(line) || /^Choose\b(?! a Background)/i.test(line) ||   /* b126C: "Choose a Background" is its own line, not part of the ability above */ /^Activate (?:only|no more than)\b/i.test(line) || /^This ability\b/i.test(line))) {
      current.continuations.push(line);
    }
    else if (current) {
      abilities.push(current);
      current = null;
    }
  }
  if (current)
    abilities.push(current);
  return abilities.map((a, index) => {
    const full = [a.text, ...a.continuations].join('\n');
    const m = a.text.match(/^(.+?):\s*(.*)$/s);
    let cost = (m?.[1] || '').trim();
    // "…, where X is the number of cards exiled this way" after a cost that exiled, sacrificed or removed them: the cost's count
    // (ops.js remembers it as costCount), written "as a cost" so the amount reader can tell it from an effect's own "this way".
    let effect = [m?.[2] || '', ...a.continuations].filter(Boolean).join('\n').trim();
    effect = abilityTextB204A(definition, effect);   // b204A: Sandman
    effect = gnostroB209A(effect);   // b209A
    effect = effect.replace(/gain "You may cast this card from your graveyard" until end of turn/, 'gain "You may cast it from your graveyard" until end of turn');   // b212C: Case of the Uneaten Feast is activated from the battlefield (legal.js read the quoted "this card from your graveyard")
    effect = effect.replace(/^Return this card and up to one other target creature card from your graveyard to the battlefield\b/, 'Return this card from your graveyard and up to one other target creature card from your graveyard to the battlefield');   // b213C: Slimefoot and Squee is activated from the graveyard (legal.js looks for "this card from your graveyard")
    if (/\bExile this card from your hand\b/i.test(cost) && /until this card is cast from exile\. You may cast this card for as long as it remains exiled\.$/i.test(effect)) effect = `${effect} (Exile this card from your hand.)`;   // b216C: legal.js abilityZone reads "this card from your hand"
    [cost, effect] = moveRollOutOfCostB137C(cost, effect);   // b137C: "{6}, Roll a d8: Monstrosity X, where X is the result." (Clay Golem)
    if (/\b(?:Exile|Sacrifice|Remove)\b/.test(cost) && /\b(?:exiled|sacrificed|removed) this way\b/i.test(effect)) effect = effect.replace(/\b(exiled|sacrificed|removed) this way\b/gi, '$1 as a cost');
    const modes = [...effect.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim());
    const chooseMatch = effect.match(/Choose\s+(one|two|three|one or more)\s*[—-]/i);
    const loyaltyMatch = cost.match(/^([+−-])\s*(\d+|X)$/);   // batch 70 review: "−X" loyalty costs (Ugin, Chandra) were not loyalty abilities at all
    const loyaltyX = loyaltyMatch?.[2] === 'X' ? (loyaltyMatch[1] === '+' ? 1 : -1) : 0;
    const loyaltyDelta = loyaltyMatch ? (loyaltyX ? 0 : (loyaltyMatch[1] === '+' ? 1 : -1) * Number(loyaltyMatch[2])) : cost === '0' && /\bPlaneswalker\b/.test(definition?.typeLine || '') ? 0 : null;   // b208A: a "0:" ability is a loyalty ability (sorcery timing, once a turn)
    return {
      id: `ability-${index}`,
      text: full,
      cost, effect,
      requiresTap: /\{T\}/i.test(cost),
      requiresUntap: /\{Q\}/i.test(cost),
      sacrificesSelf: /* b177C: this Aura/Equipment/… were missing, so "Sacrifice this Aura:" was never paid */ /Sacrifice\s+(?:this permanent|this creature|this artifact|this enchantment|this land|this planeswalker|this Aura|this Equipment|this Vehicle|this Saga|this Class|this Case|this battle|this token|~)\b/i.test(cost) || new RegExp(`Sacrifice\\s+${String(definition?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(cost)
        // b184A: a legendary card's cost names it by its short name ("{2}, Sacrifice ED-E:"): that was never paid.
        || (/,/.test(String(definition?.name || '')) && new RegExp(`Sacrifice\\s+${String(definition.name).split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s*(?:,|$))`, 'i').test(cost)),
      sacrificeRequirement: (cost.match(/Sacrifice\s+an?\s+((?:white|blue|black|red|green)\s+creature)\s*(?:,\s*[^,]*\{|$)/i) || [])[1]?.toLowerCase() /* b191C: Heroism, Thelonite Monk: was not paid at all */ || (/Sacrifice\s+a\s+modified\s+creature\b/i.test(cost) ? 'modified creature' /* b181A: was not paid at all (Sephiroth, The Reunion) */ : /Sacrifice\s+an?\s+basic\s+land\b/i.test(cost) ? 'basic land' : ((cost.match(/Sacrifice\s+(?:an?\s+|another\s+)?(creature|artifact|enchantment|land|permanent)(?: or (?:an? |another )?(artifact|creature|enchantment|land))?\b/i) || []).slice(1, 3).filter(Boolean).join(' or ').toLowerCase() || null)),   // "Sacrifice another creature or artifact" (Ayara); b205A: "another creature or an artifact" (Sivriss) offered no artifact
      // "Sacrifice two Treasures" (Olivia, Opulent Outlaw): several permanents of one kind, chosen as the cost is paid.
      sacrificeMany: (m2 => (m2 ? { n: { a: 1, an: 1, another: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }[m2[1].toLowerCase()] || Number(m2[1]), word: m2[2].replace(/s$/i, '').toLowerCase(), ...(/ tokens$/i.test(m2[0]) ? { tokensOnly: true } /* b194B */ : {}) } : null))(cost.match(/Sacrifice (two|three|four|five|six|\d+) (?:other )?(?!of\b)([A-Za-z]+?s?)(?: tokens)?(?=[,:]|$|\s*\{)/i) /* b194B: "Sacrifice six Blood tokens" (Shilgengar) was never paid; b211B: "two other creatures" neither */ || cost.match(/Sacrifice (an?) (?!(?:creature|artifact|enchantment|land|permanent|planeswalker|nonland|another|other)\b)([A-Z][a-z]+)(?=[,:]|$|\s*\{)/) || cost.match(/Sacrifice (another) ([A-Z][a-z]+)(?=[,:]|$|\s*\{)/) /* b180A: "Sacrifice another Serpent" (Koma) was never paid */),
      discards: /Discard\b/i.test(cost),
      discardCount: /Discard another card named /i.test(cost) /* b209B: Grandeur was never paid */ || /Discard\s+(?:a|one)\s+card/i.test(cost) || /Discard\s+an?\s+[A-Za-z ]+? card\b/i.test(cost) ? 1 : 0,
      // Tidal Control: "Pay 2 life or {2}": one or the other (the player who activates picks); no life is owed until they choose it.
      costChoice: (m3 => (m3 ? { life: Number(m3[1]), mana: m3[2] } : null))(cost.match(/^Pay (\d+) life or ((?:\{[^}]+\})+)$/i)),
      lifeCost: /^Pay \d+ life or (?:\{[^}]+\})+$/i.test(cost) ? 0 : Number((cost.match(/Pay\s+(\d+)\s+life/i) || [])[1] || 0),
      energyCost: (cost.match(/\{E\}/gi) || []).length,
      loyaltyDelta,
      loyaltyX,   // batch 70 review: +1 / -1 for a "+X" / "−X" cost (X is chosen as it is activated)
      hasX: /\{X\}|\bX\b/.test(cost) || (/\bX\b/.test(effect) && !/\bwhere X is\b/i.test(effect)),   // "where X is …" is worked out, not chosen
      needsTarget: /\btarget\b/i.test(effect),
      modes,
      modeCount: chooseMatch ? chooseMatch[1].toLowerCase() : null,
      manaAbility: isManaAbilityLine(full) && !(/^[+\u2212-]\d+$/.test(String(cost).trim()) && /^Add \{R\} for each planeswalker you control\.?$/.test(effect)),   // b212C: Chandra, Legacy of Fire +1 (the mana path added one {R} whatever you control)
      manaOptions: manaOptionsFromAbility(full)
    };
  });
}
export function activatedAbilityLines(definition) { return parseActivatedAbilities(definition).map(a => a.text); }
export function isManaAbilityLine(line = '') {
  const [cost, effect = ''] = String(line).split(/:(.*)/s);
  // b187C: an "Add" inside a quoted token ability ("Create a token with '{T}: Add …'": Tezzeret +1, Freyalise +2, Spawning Bed) makes no mana now.
  if (/^\s*Search your graveyard and library\b/i.test(effect)) return false;   // b196B: Chandra, Heart of Fire −9 also searches and exiles: it resolves like any loyalty ability
  return /\bAdd\b/i.test(effect.replace(/"[^"]*"?/g, '')) && !/\btarget\b/i.test(effect) && !/(loyalty|planeswalker)/i.test(cost);
}
export function manaOptionsFromAbility(line = '') {
  if (!isManaAbilityLine(line))
    return [];
  const effect = String(line).split(/:(.*)/s)[1] || '';
  const out = [];
  for (const m of effect.matchAll(/\{([WUBRGC])\}/g))
    out.push(m[1]);
  // "one mana of any color", "three mana of any one color" (Gilded Lotus), "Choose a color. Add … mana of that color" (Nykthos).
  if (/mana of any (?:one )?color|mana in any combination of colors|Choose a color\.[^]*mana of that color/i.test(effect))
    out.push('W', 'U', 'B', 'R', 'G');
  if (/mana of any type/i.test(effect))
    out.push('W', 'U', 'B', 'R', 'G', 'C');
  return [...new Set(out)];
}
// Free tap abilities only: Nykthos's "{2}, {T}: …" is not mana the auto-payer can count on.
export function tapManaAbilities(definition) { return parseActivatedAbilities(definition).filter(a => a.requiresTap && a.manaAbility && a.manaOptions.length && !/\{(?:\d+|[WUBRGCX])(?:\/[WUBRGP])?\}/i.test(String(a.cost || '').replace(/\{T\}/gi, ''))).map(a => ({ text: a.text, options: a.manaOptions, ability: a })); }
export function validateActivatedAbility({ game, instance, definition, ability }) {
  const reasons = [];
  if (!instance)
    reasons.push('The source permanent is no longer available.');
  if (!ability)
    reasons.push('The selected activated ability is unavailable.');
  if (ability?.requiresTap && instance?.tapped)
    reasons.push('This permanent is already tapped and cannot pay {T}.');
  if (ability?.requiresUntap && !instance?.tapped)
    reasons.push('This permanent is untapped and cannot pay {Q}.');
  const hasHaste = instanceKeyword(instance, definition, 'Haste');
  if ((ability?.requiresTap || ability?.requiresUntap) && /Creature/i.test(definition?.typeLine || '') && !hasHaste && Number(instance?.controlSinceTurn ?? instance?.enteredTurn ?? -1) >= Number(game?.turnNumber))
    reasons.push('This creature has summoning sickness and cannot activate an ability with {T} or {Q} in its cost.');
  return { legal: !reasons.length, reasons };
}
/** "This ability costs {1} less to activate for each legendary creature you control." (Boseiju, Takenuma) */
export function activationReduction(game, player, ability, sourceDef = null) {
  // Equip: "Equip abilities you activate cost {1} less to activate" (Danitha Capashen); "Metalcraft — Equipment you control have
  // equip {0} as long as you control three or more artifacts" (Puresteel Paladin).
  if (player && (/^Equip\b/i.test(String(ability?.text || '')) || /^Attach this Equipment to target creature you control\b/i.test(String(ability?.effect || '')))) {
    let n = 0;
    { const cr = String(sourceDef?.oracleText || '').match(/\bThis ability costs \{(\d+)\} less to activate if you have one or fewer cards in hand\b/i); if (cr && (player.deck?.hand || []).length <= 1) n += Number(cr[1]); }   // b174A: Arm-Mounted Anchor
    const mine = player.deck?.battlefield || [];
    const artifacts = mine.filter(c => /\bArtifact\b/.test(withOverlay(c, game?.cardDefinitions?.[c.definitionId])?.typeLine || '')).length;
    for (const c of mine) {
      const t = String(withOverlay(c, game?.cardDefinitions?.[c.definitionId])?.oracleText || '');
      const r = t.match(/Equip abilities you activate cost \{(\d+)\} less to activate/i);
      if (r) n += Number(r[1]);
      if (/Equipment you control have equip \{0\}(?: as long as you control three or more artifacts)?/i.test(t) && (!/three or more artifacts/i.test(t) || artifacts >= 3)) n += 99;
    }
    return n;
  }
  // b196C: Llanowar Greenwidow "costs {1} less to activate for each basic land type among lands you control"
  if (player && /This ability costs \{1\} less to activate for each basic land type among lands you control/i.test(String(ability?.effect || ''))) {
    const types = new Set();
    for (const c of player.deck?.battlefield || []) { const t = String(withOverlay(c, game?.cardDefinitions?.[c.definitionId])?.typeLine || ''); if (/\bLand\b/.test(t)) for (const w of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (t.includes(w)) types.add(w); }
    return types.size;
  }
  const m = String(ability?.effect || '').match(/This ability costs \{(\d+)\} less to activate for each ([a-z ]+?) you control/i);
  if (!m || !player) return 0;
  const words = m[2].trim().split(/\s+/), noun = words.pop().replace(/s$/, '');
  const n = (player.deck?.battlefield || []).filter(c => { const t = withOverlay(c, game?.cardDefinitions?.[c.definitionId])?.typeLine || ''; return new RegExp(`\\b${noun}\\b`, 'i').test(t) && words.every(w => new RegExp(`\\b${w}\\b`, 'i').test(t)); }).length;
  return Number(m[1]) * n;
}
export function validateActivatedAbilityFull({ game, player, instance, definition, ability, definitions } = {}) {
  const base = validateActivatedAbility({ game, instance, definition, ability });
  const reasons = [...base.reasons];
  if (!player)
    reasons.push('The activating player is unavailable.');
  if (/^Solved — /.test(String(ability?.text || ability?.cost || '')) && !instance?.solved) reasons.push('This Case is not solved yet.');   // b204C
  if (/^Target opponent whose turn it is\b/i.test(String(ability?.effect || '')) && player && game?.activePlayerId === player.playerId) reasons.push('It is your turn: no opponent can be chosen.');   // b214B: The Beamtown Bullies
  if (ability?.sacrificesSelf && instance?.zone !== 'battlefield')
    reasons.push('The source permanent is no longer on the battlefield to sacrifice.');
  const cost = String(ability?.cost || '');
  const manaCost = (cost.match(/\{(?:\d+|[WUBRGC](?:\/[WUBRGC])?(?:\/P)?|2\/[WUBRG])\}/gi) || []).join('');
  if (ability?.costChoice && player) {
    // life or mana, whichever the player can pay
    const lifeOk = Number(player.life || 0) >= ability.costChoice.life, manaOk = planMana(playerManaAvailability(player, game), ability.costChoice.mana, 0, { lifeAvailable: 0 }).ok;
    if (!lifeOk && !manaOk) reasons.push(`Pay ${ability.costChoice.life} life or ${ability.costChoice.mana}: you can pay neither.`);
  } else if ((manaCost || activationMoreEntry(game, definition, ability) + activationIncreaseB198C(game, instance)) && player) {
    const red = activationReduction(game, player, ability, definition), more = activationMoreEntry(game, definition, ability) + activationIncreaseB198C(game, instance);   // Anointed Peacekeeper, b198C: Oppressive Rays
    const reduced = (more ? `{${more}}` : '') + (red ? manaCost.replace(/\{(\d+)\}/, (_, n) => `{${Math.max(0, Number(n) - red)}}`).replace(/\{0\}/, '') : manaCost);
    const payment = planMana(playerManaAvailability(player, game), reduced, 0, { lifeAvailable: Math.max(0, Number(player?.life || 0) - Number(ability?.lifeCost || 0)) });
    if (!payment.ok)
      reasons.push(payment.reason);
  }
  if (ability?.lifeCost && player && Number(player.life || 0) < Number(ability.lifeCost))
    reasons.push('Not enough life to pay this activation cost.');
  // Classes gain one level at a time, as a sorcery; level up (counters) is also sorcery speed.
  const level = String(ability?.effect || '').match(/^Level (\d+)\.?$/i);
  if (level || /^Level up\b/i.test(String(ability?.text || ''))) {
    if (level && Number(instance?.classLevel || 1) !== Number(level[1]) - 1) reasons.push(`Gain level ${Number(level[1]) - 1} first.`);
    const sorcery = game && game.activePlayerId === player?.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase) && !(game.stack || []).length;
    if (game && !sorcery) reasons.push('Only as a sorcery: your main phase, with an empty stack.');
  }
  if (ability?.energyCost && player && Number(player.counters?.energy || 0) < Number(ability.energyCost))
    reasons.push('Not enough Energy to pay this activation cost.');
  if (Number(ability?.loyaltyDelta) < 0 && Number(instance?.counters?.loyalty || 0) < Math.abs(Number(ability.loyaltyDelta)))
    reasons.push('Not enough loyalty to pay this activation cost.');
  if (ability?.discards && player && (player.deck?.hand?.length || 0) < Math.max(1, ability.discardCount || 1))
    reasons.push('Not enough cards in hand to pay this activation cost.');
  if (ability?.sacrificeMany && player) {
    const have = (player.deck?.battlefield || []).filter(c => c.instanceId !== instance?.instanceId && (!ability.sacrificeMany.tokensOnly || c.token) && new RegExp(`\\b${ability.sacrificeMany.word}s?\\b`, 'i').test(((d => `${d?.typeLine || ''} ${d?.name || ''}`)(definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId])))).length;
    if (have < ability.sacrificeMany.n) reasons.push(`You need ${ability.sacrificeMany.n} ${ability.sacrificeMany.word}s to sacrifice.`);
  }
  if (ability?.sacrificeRequirement && player && !ability?.sacrificesSelf) {
    const need = String(ability.sacrificeRequirement);
    const candidates = (player.deck?.battlefield || []).filter(c => c.instanceId !== instance?.instanceId && (need === 'modified creature' ? { test: t => /\bCreature\b/.test(t) && modifiedB181A(game, c, player.playerId, d => (definitions instanceof Map ? definitions.get(d) : definitions?.[d])) } : need === 'basic land' ? /\bBasic\b[^—]*\bLand\b/ : COLOR_CREATURE_B191C.test(need) ? { test: t => /\bCreature\b/.test(t) && colorFitsB191C(need, (definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId])) } : new RegExp(`\\b(?:${need.replace(/ or /g, '|')})\\b`, 'i')).test((definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId])?.typeLine || ''));   // b177C: "Sacrifice a basic land"
    if (!candidates.length)
      reasons.push(`No legal ${need.toLowerCase()} is available to sacrifice.`);
  }
  if (ability?.needsTarget) {
    // A modal ability ("Choose one — • Destroy target artifact. • Proliferate."): one usable mode is enough.
    const hasTarget = effect => {
    { const a97 = advocateB197C(game, player, effect); if (a97 !== null) return a97 !== false && hasTarget(a97); }   // b197C: the Advocates need that many cards in one opponent's graveyard, then their other target
    let targetFound = !/\btarget\b/i.test(effect);
    // b212C: Calix, Destiny's Hand −3 needs one of theirs and one of your enchantments (the "you control" below limited both).
    if (/^Exile target creature or enchantment you don't control until target enchantment you control leaves the battlefield/i.test(effect)) { const type = c => String((definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId])?.typeLine || ''); return (game?.players || []).some(q => q.playerId !== player?.playerId && (q.deck?.battlefield || []).some(c => /Creature|Enchantment/.test(type(c)))) && (player.deck?.battlefield || []).some(c => /Enchantment/.test(type(c))); }
    if (/target (?:player|opponent)/i.test(effect))
      targetFound = (game?.players || []).some(q => !/opponent/i.test(effect) || q.playerId !== player?.playerId);
    // "any target" can always be a player (Prodigal Pyromancer); other wordings the checks below don't know are allowed
    // here and checked when the targets are chosen.
    if (/\bany (?:other )?target\b/i.test(effect) || !/target (?:player|opponent|creature|permanent|artifact|enchantment|planeswalker|land|card)/i.test(effect))
      targetFound = true;
    // b203A: a card in a graveyard is the only target ("target creature card … from your graveyard"): look there, not at the battlefield.
    { const gy = String(effect).match(/\btarget (?:creature|permanent|artifact|enchantment|planeswalker|land) card\b[^.]*? (?:from|in) (your|a) graveyard\b/i);
      if (gy && (String(effect).match(/\btarget\b/gi) || []).length === 1) return (gy[1].toLowerCase() === 'your' ? [player] : game?.players || []).some(q => (q?.deck?.graveyard || []).length > 0); }
    if (/^Copy target artifact spell you control\b/i.test(String(effect))) return (game?.stack || []).some(x => x.kind === 'spell' && x.controllerId === player?.playerId && /\bArtifact\b/i.test(String((definitions instanceof Map ? definitions.get(x.card?.definitionId) : definitions?.[x.card?.definitionId])?.typeLine || '')));   // b194A: Drafna targets a spell, not a permanent
    if (/^you get an emblem with "[^"]*"\.?$/i.test(String(effect).trim())) return true;   // b193C: the emblem's own target is chosen by its trigger (Liliana, Waker of the Dead)
    if (/\bany number of target cards from your graveyard\b/i.test(effect)) return true;   // b180A: Perpetual Timepiece: choosing none is legal
    // b192A: only "up to one target …" needs no target; "target artifact or creature" asks for either, not both (The Eternal Wanderer, Tezzeret). The picker checks the choice.
    if (/\bup to (?:one|two|three) (?:other )?target\b/i.test(effect) && !/\btarget\b/i.test(effect.replace(/\bup to (?:one|two|three) (?:other )?target\b/gi, ''))) return true;
    if (/\btarget artifact or creature card with mana value X from an opponent's graveyard\b/i.test(effect)) return (game?.players || []).some(q => q.playerId !== player?.playerId && (q.deck?.graveyard || []).length > 0);   // b183B: Geth (a card, not a permanent)
    if (/target (?:creature|permanent|artifact|enchantment|planeswalker|land)/i.test(effect)) {
      const players = /you control/i.test(effect.replace(/,? where X is\b.*$/i, '') /* b187C: Tezzeret −2 "where X is the number of artifacts you control" does not limit the target */.replace(/\bfor as long as\b.*$/i, '').replace(/\bwith (?:mana value|power|toughness) (?:less|greater) than.*$/i, '')) ? [player] : (game?.players || []);
      for (const q of players.filter(Boolean))
        for (const c of q.deck?.battlefield || []) {
          const d = definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId];
          const t = d?.typeLine || '';
          if (/target creature/i.test(effect) && !/Creature/i.test(t))
            continue;
          if (/target artifact/i.test(effect) && !/Artifact/i.test(t))
            continue;
          if (/target enchantment/i.test(effect) && !/Enchantment/i.test(t))
            continue;
          if (/target planeswalker/i.test(effect) && !/Planeswalker/i.test(t))
            continue;
          if (/target land/i.test(effect) && !/Land/i.test(t))
            continue;
          if (/with a counter on it/i.test(effect) && !Object.values(c.counters || {}).some(v => Number(v) > 0))
            continue;
          targetFound = true;
          break;
        }
    }
    if (/target card (?:in|from) (?:a|your) graveyard/i.test(effect)) {   // b202B: "Exile target card from a graveyard" (Ghost Vacuum) could never be activated
      const players = /your graveyard/i.test(effect) ? [player] : (game?.players || []);
      targetFound = players.filter(Boolean).some(q => (q.deck?.graveyard || []).length > 0);
    }
    // batch 75 review: "up to two target cards from a single graveyard" (Kaya, Orzhov Usurper +1) needs no card; "four target cards …" needs a graveyard with a card.
    if (/target cards from a single graveyard/i.test(effect))
      targetFound = /\bup to \w+ target cards from a single graveyard/i.test(effect) || (game?.players || []).some(q => (q.deck?.graveyard || []).length > 0);
    // b182B: Dawn-Blessed Pennant "target card of the chosen type from your graveyard".
    if (/target card of the chosen type from your graveyard/i.test(effect)) {
      const type = instance?.chosenCreatureType;
      targetFound = !!type && (player.deck?.graveyard || []).some(q => { const d = game?.cardDefinitions?.[q.definitionId]; return new RegExp(`\\b${type}\\b`, 'i').test(String(d?.typeLine || '').split('\u2014')[1] || '') || /\bChangeling\b/.test(d?.oracleText || ''); });
    }
    // "target card exiled with this artifact": needs a card this permanent still holds in exile (607.2a).
    if (/target (?:[a-z ]+? )?card (?:you own )?(?:with mana value \w+ )?exiled with\b/i.test(effect))
      targetFound = (instance?.linkedExile || []).some(id => (game?.players || []).some(q => (q.deck?.exile || []).some(x => x.instanceId === id && x.exiledBy === instance.instanceId)));
    return targetFound;
    };
    const targetFound = (ability.modes?.length ? ability.modes : [String(ability.effect || '')]).some(hasTarget);
    if (!targetFound)
      reasons.push('No legal target is currently available for this ability.');
  }
  { const r64 = activationOnlyReasonB64R(game, player, instance, ability, definition); if (r64) reasons.push(r64); }   // batch 64 review
  return { legal: reasons.length === 0, reasons: [...new Set(reasons)] };
}
export function availableActivatedAbilities({ game, instance, definition }) {
  return parseActivatedAbilities(definition).map(ability => ({ ability, ...validateActivatedAbility({ game, instance, definition, ability }) }));
}
export function canActivateTapAbility({ game, instance, definition }) {
  const rows = availableActivatedAbilities({ game, instance, definition }).filter(x => x.ability.requiresTap);
  if (!rows.length)
    return { legal: false, reasons: ['No activated ability with {T} in its cost was found.'] };
  const legal = rows.find(x => x.legal);
  return legal ? { legal: true, reasons: [] } : { legal: false, reasons: [...new Set(rows.flatMap(x => x.reasons))] };
}
export function entersBattlefieldTapped({ definition, battlefield = [], definitions = {} } = {}) {
  const text = String(definition?.oracleText || '');
  if (!/enters(?: the battlefield)? tapped/i.test(text))
    return false;
  const getDef = c => definitions instanceof Map ? definitions.get(c.definitionId) : definitions?.[c.definitionId];
  if (/choose a basic land type\. Then you may pay \d+ life/i.test(text)) return false;   // Multiversal Passage: asked as it enters
  // b180B: "If you control two or more other lands, this land enters tapped." (Lair of the Hydra and the other creature lands) — was always tapped
  if (/If you control two or more other lands, this land enters(?: the battlefield)? tapped\./i.test(text))
    return (battlefield || []).filter(c => /\bLand\b/i.test(String(getDef(c)?.typeLine || ''))).length >= 2;
  const fewer = text.match(/enters(?: the battlefield)? tapped unless you control (\d+|one|two|three|four|five|six|seven|eight|nine|ten) or fewer other lands/i);
  if (fewer) {
    const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const max = Number(fewer[1]) || words[String(fewer[1]).toLowerCase()] || 0;
    const otherLands = (battlefield || []).filter(c => /\bLand\b/i.test(String(getDef(c)?.typeLine || ''))).length;
    return otherLands > max;
  }
  // Count-based tracked-state clauses, e.g. "unless you control two or more basic lands."
  const count = text.match(/enters(?: the battlefield)? tapped unless you control (\d+|one|two|three|four|five|six|seven|eight|nine|ten) or more ([^.]+?)(?: cards?| permanents?| lands?)?\./i);
  if (count) {
    const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const need = Number(count[1]) || words[String(count[1]).toLowerCase()] || 0;
    const phrase = String(count[2] || '').trim();
    const matches = c => { const d = getDef(c), type = String(d?.typeLine || ''); if (/basic land/i.test(phrase))
      return /\bBasic\b/i.test(type) && /\bLand\b/i.test(type); if (/land/i.test(phrase))
      return /\bLand\b/i.test(type); if (/artifact/i.test(phrase))
      return /\bArtifact\b/i.test(type); if (/creature/i.test(phrase))
      return /\bCreature\b/i.test(type); return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`, 'i').test(type); };
    return battlefield.filter(matches).length < need;
  }
  // Common "unless you control a TYPE" land clause. If the condition can be proven true, it enters untapped.
  if (/you may (?:reveal an? [^.]*? card from your hand|behold an? \w+)\. (?:If you don['’]t, this land enters tapped|This land enters tapped unless you revealed)/i.test(text)) return false;   // asked as it enters (as-enters.js)
  const m = text.match(/enters(?: the battlefield)? tapped unless you control (?:a|an) ([A-Za-z]+)(?: or (?:a|an) ([A-Za-z]+))?/i);
  if (m) {
    const types = [m[1], m[2]].filter(Boolean);
    const has = battlefield.some(c => { const d = getDef(c); return types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(d?.typeLine || '')); });
    return !has;
  }
  if (/enters(?: the battlefield)? tapped unless/i.test(text))
    return true;
  return true;
}
/** b181A: a modified creature has a counter, an Equipment attached, or an Aura its controller controls attached. */
export function modifiedB181A(game, card, controllerId, defById = id => game?.cardDefinitions?.[id]) {
  return Object.values(card.counters || {}).some(n => Number(n) > 0) || (game?.players || []).some(p => (p.deck?.battlefield || []).some(a => {
    if (a.attachedTo !== card.instanceId) return false;
    const type = String(defById(a.definitionId)?.typeLine || '');
    return /\bEquipment\b/.test(type) || (/\bAura\b/.test(type) && (a.controllerId || p.playerId) === controllerId);
  }));
}
/**
 * Who goads this creature: goad on the creature itself, plus game-wide goads ("creatures your opponents control attack each
 * combat if able …", Kardur) from a player other than its controller. A game-wide goad also covers creatures that player's
 * opponents get later (it is a rule about attacking, not a change to the creatures; rule 611.2c).
 */
export function goadersOf(game, card, controllerId) {
  const by = new Set((card?.temporaryEffects || []).filter(e => e?.kind === 'goad').map(e => e.by));
  if (/Creature/i.test(game?.cardDefinitions?.[card?.definitionId]?.typeLine || ''))
    for (const g of game?.goadEach || []) if (g.by !== controllerId) by.add(g.by);
  // b181A: a static "Enchanted creature gets +1/+1 and is goaded." (the Impetus Auras) goads it while attached; by the Aura's controller.
  if (card?.instanceId) for (const p of game?.players || []) for (const a of p.deck?.battlefield || [])
    if (a.attachedTo === card.instanceId && /(?:^|\n)(?:Enchanted|Equipped) creature (?:(?:gets [+-](?:\d+|X)\/[+-](?:\d+|X)|has [a-z ]+)(?:, has [a-z ]+)?,? and )?is goaded\b/i.test(String(printedDef(game, a)?.oracleText || ''))) by.add(a.controllerId || p.playerId);
  for (const id of goadersB203B(game, card)) by.add(id);   // b203B: Hot Pursuit
  return by;
}
export function validateRequiredAttackers({ game, player, draft = [] } = {}) {
  const reasons = [];
  if (!game || !player)
    return { legal: true, reasons };
  const chosen = new Set((draft || []).map(x => x.instanceId));
  const opponents = (game.players || []).filter(p => p.playerId !== player.playerId && !p.eliminated);
  for (const c of player.deck?.battlefield || []) {
    const goaded = goadersOf(game, c, player.playerId).size > 0;
    // b190C: Taunt, "creatures that player controls attack you if able" (only when it can attack that player).
    // b197A: Silver Surfer's lure: that player, whenever this creature can attack them.
    for (const who of luredB197A(game, c)) { const d1 = printedDef(game, c), p1 = (draft || []).find(x => x.instanceId === c.instanceId);
      if (p1?.defenderId !== who && opponents.some(o => o.playerId === who) && freeAnyB198C(game, c, who) /* b198C */ && validateAttack({ game: { ...game, phase: 'declare-attackers' }, attackerId: player.playerId, defenderId: who, instance: c, definition: d1 }).legal)
        reasons.push(`${d1?.name || 'A creature'} must attack ${opponents.find(o => o.playerId === who).displayName} this combat if able.`); }
    { const by = tauntedB190C(player), d0 = by && printedDef(game, c), pick0 = by && (draft || []).find(x => x.instanceId === c.instanceId);
      if (by && pick0?.defenderId !== by && opponents.some(o => o.playerId === by) && freeAnyB198C(game, c, by) /* b198C */ && validateAttack({ game: { ...game, phase: 'declare-attackers' }, attackerId: player.playerId, defenderId: by, instance: c, definition: d0 }).legal)
        reasons.push(`${d0?.name || 'A creature'} must attack ${opponents.find(o => o.playerId === by).displayName} this turn if able.`); }
    if (!combatRestriction(c, 'must-attack') && !goaded)
      continue;
    const d = printedDef(game, c);
    const able = opponents.some(o => freeAnyB198C(game, c, o.playerId) /* b198C */ && validateAttack({ game: { ...game, phase: 'declare-attackers' }, attackerId: player.playerId, defenderId: o.playerId, instance: c, definition: d }).legal);
    if (able && !chosen.has(c.instanceId))
      reasons.push(`${d?.name || 'A creature'} ${goaded ? 'is goaded and ' : ''}must attack this combat if able.`);
    // "attacks that opponent this turn if able" (Encore): that player, when it can attack them.
    const must = (c.temporaryEffects || []).find(e => e?.kind === 'combat-restriction' && e.restriction === 'must-attack' && e.playerId);
    const pick = (draft || []).find(x => x.instanceId === c.instanceId);
    if (must && pick && pick.defenderId !== must.playerId && opponents.some(o => o.playerId === must.playerId && freeAnyB198C(game, c, o.playerId) /* b198C */ && validateAttack({ game: { ...game, phase: 'declare-attackers' }, attackerId: player.playerId, defenderId: o.playerId, instance: c, definition: d }).legal))
      reasons.push(`${d?.name || 'A creature'} must attack ${opponents.find(o => o.playerId === must.playerId)?.displayName || 'that player'} this turn if able.`);
  }
  return { legal: reasons.length === 0, reasons };
}
// "This creature can block an additional creature this turn." (build 102): temporary extra blocks on the card.
export function blockerCapacity(definition, card = null) { return blockerCapacityPrinted(definition) + (card?.temporaryEffects || []).filter(e => e?.kind === 'extra-blocks').reduce((n, e) => n + Number(e.amount || 0), 0); }
function blockerCapacityPrinted(definition) { const text = String(definition?.oracleText || ''); if (/\bcan block any number of creatures\b/i.test(text)) return 99; const m = text.match(/can block an additional (\d+|one|two|three|four|five) creatures?/i); if (!m)
  return 1; const words = { one: 1, two: 2, three: 3, four: 4, five: 5 }; return 1 + (Number(m[1]) || words[m[1].toLowerCase()] || 0); }
export function attackerMinimumBlockers(definition, instance = null) { return instanceKeyword(instance, definition, 'Menace') ? 2 : 1; }

/** b175C: Enkira "As long as Enkira is equipped, it must be blocked if able." (a static of the attacker itself, true while an Equipment is attached to it) */
function equippedMustBeBlockedB175C(game, card) {
  const d = printedDef(game, card);
  if (!/(?:^|\n)\s*As long as [^,\n]+ is equipped, (?:it|this creature) must be blocked if able\.?\s*(?:$|\n)/i.test(String(d?.oracleText || ''))) return false;
  return (game.players || []).some(q => (q.deck?.battlefield || []).some(e => e.attachedTo === card.instanceId && /\bEquipment\b/.test(String(game.cardDefinitions?.[e.definitionId]?.typeLine || ''))));
}

// batch 94 review: "You may play an additional land on each of your turns" (Exploration, Oracle of Mul Daya, Dryad of the
// Ilysian Grove …), "two additional lands" (Azusa) and "Each player may play an additional land on each of their turns"
// (Rites of Flourishing) were never applied: only one-turn extra land plays were counted.
const XLAND_N = { an: 1, one: 1, two: 2, three: 3 };
export function staticExtraLandsB94r(game, player) {
  let n = 0;
  for (const q of game?.players || []) for (const c of q.deck?.battlefield || []) {
    if (c.phasedOut) continue;
    const text = String(nowDef(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '');
    const ctl = c.controllerId || q.playerId;
    for (const line of text.split('\n').map(x => x.trim())) {
      let m;
      if (ctl === player.playerId && (m = line.match(/^You may play (an|one|two|three) additional lands? on each of your turns\.?$/i))) n += XLAND_N[m[1].toLowerCase()];
      else if (/^Each player may play an additional land (?:on|during) each of their turns\.?$/i.test(line)) n += 1;
    }
  }
  return n;
}

/** Batch 95 review: "can't be blocked by more than one creature" given by another permanent (Familiar Ground, Yuan Shao,
 * Challenger Troll, Rope, Alpha Authority, Rocksteady's Boars) or by descend (Akawalli). Was read as unblockable before
 * batch 95, then as nothing. */
const ONE_BLOCKER_B95R = /can['\u2019]t be blocked by more than one creature\.?$/i;
const WORD_N_B95R = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
export function oneBlockerB95r(game, attacker, adef, owner) {
  if (!game || !attacker) return false;
  const lines = d => String(d?.oracleText || '').replace(/\([^()]*\)/g, '').split('\n').map(l => l.trim());
  const name = String(adef?.name || ''), short = name.split(',')[0];
  for (const l of lines(adef)) {   // descend: "As long as there are eight or more permanent cards in your graveyard, X gets … and can't be blocked by more than one creature."
    const m = l.match(/As long as there are (\w+) or more permanent cards in your graveyard, (.+?) (?:gets [^,]*? and )?can['\u2019]t be blocked by more than one creature\.?$/i);
    if (m && [name, short, 'this creature'].includes(m[2].trim().replace(/^This /, 'this '))) {
      const need = WORD_N_B95R[m[1].toLowerCase()] ?? Number(m[1]);
      const gy = (owner?.deck?.graveyard || []).filter(c => !/\b(?:Instant|Sorcery)\b/.test(String(game.cardDefinitions?.[c.definitionId]?.typeLine || ''))).length;
      if (gy >= need) return true;
    }
  }
  const ctl = attacker.controllerId || owner?.playerId;
  const typeLine = String(nowDef(game, attacker)?.typeLine || adef?.typeLine || '');
  const power = () => { try { return Number(powerNowB204A(attacker, nowDef(game, attacker), game)); } catch { return Number(adef?.power || 0); } };
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
    const d = printedDef(game, c);
    for (const l of lines(d)) {
      if (!ONE_BLOCKER_B95R.test(l)) continue;
      if (c.attachedTo === attacker.instanceId && /^(?:Equipped|Enchanted) creature\b/i.test(l)) return true;
      if ((c.controllerId || p.playerId) !== ctl) continue;
      let m = l.match(/^Each creature you control(?: with (.+?))? can['\u2019]t be blocked/i);
      if (m) {
        const f = (m[1] || '').toLowerCase();
        if (!f) return true;
        if (f === 'a +1/+1 counter on it' && Number(attacker.counters?.['+1/+1'] || 0) > 0) return true;
        if (f === 'a counter on it' && Object.values(attacker.counters || {}).some(n => Number(n) > 0)) return true;
        const pm = f.match(/^power (\d+) or greater$/); if (pm && power() >= Number(pm[1])) return true;
        continue;
      }
      m = l.match(/^([A-Z][a-z]+)s you control can['\u2019]t be blocked/);
      if (m && /\bCreature\b/.test(typeLine) && new RegExp(`\\b${m[1]}\\b`).test(typeLine.split(/[\u2014-]/).slice(1).join(' '))) return true;
    }
  }
  return false;
}
