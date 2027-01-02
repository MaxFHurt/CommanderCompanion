// Common replacement effects read from permanents on the battlefield:
//  tokens (Doubling Season, Anointed Procession, Parallel Lives), counters (Doubling Season,
//  Hardened Scales, Corpsejack Menace), life gain (Boon Reflection, Rhox Faithmender),
//  damage (Furnace of Rath, Fiery Emancipation, Torbran) and graveyard → exile (Rest in Peace,
//  Leyline of the Void). Effects that don't match these shapes are left to the players.

import { extraCountersB209A } from './effects-b209A.js';   // b209A
import { counterPlusB215C } from './effects-b215C.js';   // b215C
import { printedDef, withOverlay } from './overlay.js';
import { exileDiesB161A } from './effects-b161A.js';   // b161A
const strip = text => String(text || '').replace(/\([^()]*\)/g, '');

function defFor(game, card) {
  return printedDef(game, card) || null;
}

function permanents(game) {
  const out = [];
  for (const p of game?.players || []) {
    if (p.eliminated) continue;
    for (const c of p.deck?.battlefield || []) out.push({ p, c, text: strip(defFor(game, c)?.oracleText) });
  }
  return out;
}

/** How many tokens are actually created when an effect would create `count` of them. */
export function tokenCount(game, controllerId, count, { creature = true } = {}) {
  let n = count;
  for (const { p, text } of permanents(game)) {
    const mine = p.playerId === controllerId;
    if (mine && /If an effect would create one or more tokens under your control, it creates twice that many/i.test(text)) n *= 2;
    else if (mine && creature && /If an effect would create one or more creature tokens under your control, it creates twice that many/i.test(text)) n *= 2;
    else if (/If an effect would create one or more creature tokens under a player'?s control, it creates twice that many/i.test(text) && creature) n *= 2;
  }
  const td = game?.b151CTokenDouble?.[controllerId];   // b151C: Kaya, Geist Hunter -2 "until end of turn, twice that many tokens" (once per activation)
  if (td && td.turn === game.turnNumber) n *= 2 ** td.times;
  return n;
}

/** How many counters a permanent controlled by `controllerId` actually gets. */
export function counterCount(game, controllerId, counter, count, { creature = true } = {}) {
  if (count <= 0) return count;
  let n = count;
  const plusOne = counter === '+1/+1';
  const rows = permanents(game).filter(x => x.p.playerId === controllerId);
  for (const { text } of rows) {
    if (/If an effect would put one or more counters on a permanent you control, it puts twice that many/i.test(text)) n *= 2;
    else if (plusOne && creature && /If one or more \+1\/\+1 counters would be put on a creature you control, twice that many/i.test(text)) n *= 2;
  }
  for (const { text } of rows) {
    if (plusOne && creature && /If one or more \+1\/\+1 counters would be put on a creature (?:or Vehicle )?you control, that many plus one/i.test(text)) n += 1;
  }
  if (plusOne && creature) n += extraCountersB209A(game, controllerId);   // b209A: Prairie Dog
  n += counterPlusB215C(game, controllerId);   // b215C: Brad Boimler (every kind of counter)
  return n;
}

/** b155C: "Players can't draw cards." (Maralen of the Mornsong, Mornsong Aria, Omen Machine): true while such a permanent is on the battlefield. */
export function playersCantDraw(game) {
  return permanents(game).some(({ text }) => /(?:^|\n)Players can't draw cards(?: or gain life)?\./i.test(text));
}

/** Life actually gained. */
export function lifeGainAmount(game, playerId, amount) {
  if (amount <= 0) return amount;
  if (permanents(game).some(({ text }) => /(?:^|\n)Players can't draw cards or gain life\./i.test(text))) return 0;   // b155C: Mornsong Aria
  if ((game.noLifeGainForeverB181A || []).includes(playerId)) return 0;   // b181A: Screaming Nemesis "can't gain life for the rest of the game"
  if (game.noLifeGain?.turn === game.turnNumber) return 0;   // "Players can't gain life this turn" (build 110)
  if ((game.noLifeGainB163B || []).some(x => x.turn === game.turnNumber && x.playerId === playerId)) return 0;   // b163B: Flames of the Blood Hand "that player gains no life"
  if ((game.noLifeGainOpp || []).some(x => x.turn === game.turnNumber && x.by !== playerId)) return 0;   // b117B: "Your opponents can't gain life this turn"
  // b202B: "Your opponents can't gain life." on a permanent (The Lord of Pain, Erebos) was never applied.
  if (permanents(game).some(({ p, text }) => p.playerId !== playerId && /(?:^|\n)Your opponents can['’]t gain life\./.test(text))) return 0;
  let n = amount;
  for (const { p, text } of permanents(game)) {
    if (p.playerId === playerId && /If you would gain life, you gain twice that much life instead/i.test(text)) n *= 2;
    if (p.playerId === playerId && /If you would gain life, you gain that much life plus 1 instead/i.test(text)) n += 1;
  }
  return n;
}

/** Damage actually dealt by a source (controlled by `sourceControllerId`, with `colors`) to a target. */
export function damageAmount(game, { sourceControllerId, colors = [], targetPlayerId = null, targetControllerId = null }, amount) {
  if (amount <= 0) return amount;
  // "You gain protection from everything" (The One Ring, Teferi's Protection): damage to that player is prevented.
  const protectedPlayer = targetPlayerId && (game.players || []).find(p => p.playerId === targetPlayerId);
  if (protectedPlayer?.protectionFromEverything) return 0;
  let n = amount;
  const victim = targetPlayerId || targetControllerId;
  for (const { p, text } of permanents(game)) {
    if (/If a source would deal damage to a permanent or player, it deals double that damage/i.test(text)) n *= 2;
    if (p.playerId === sourceControllerId && /If a source you control would deal damage to a permanent or player, it deals triple that damage/i.test(text)) n *= 3;
    else if (p.playerId === sourceControllerId && /If a source you control would deal damage to a permanent or player, it deals double that damage/i.test(text)) n *= 2;
  }
  for (const { p, text } of permanents(game)) {
    const m = text.match(/If a (red )?source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus (\d+) instead/i);
    if (m && p.playerId === sourceControllerId && victim && victim !== sourceControllerId && (!m[1] || colors.includes('R'))) n += Number(m[2]);
  }
  return n;
}

/** Where a card headed for a graveyard actually goes. */
export function graveyardDestination(game, card) {
  // "If that creature would die this turn, exile it instead." (Suplex, Anger of the Gods)
  if ((card?.temporaryEffects || []).some(e => e?.kind === 'exile-if-dies' || e?.kind === 'exile-if-leaves')) return 'exile';
  // "If that spell would be put into your graveyard, exile it instead." (Torrential Gearhulk, Snapcaster-like effects)
  if (card?.exileInsteadOfGraveyard) return 'exile';
  if (exileDiesB161A(game, card, defFor(game, card))) return 'exile';   // b161A: "If a creature would die this turn, exile it instead."
  // b196B: Lorcan, Warlock Collector: "If a Warlock you control would die, exile it instead."
  if (card?.zone === 'battlefield' && /\bCreature\b/.test(String(withOverlay(card, defFor(game, card))?.typeLine || '')) && /\bWarlock\b/.test(String(withOverlay(card, defFor(game, card))?.typeLine || '')) && permanents(game).some(({ p, text }) => p.playerId === card.controllerId && /(?:^|\n)If a Warlock you control would die, exile it instead\./.test(text))) return 'exile';
  if (card?.disturbed) return 'exile';   // cast with disturb
  // A finality counter: if it would go to a graveyard from the battlefield, it is exiled instead.
  if (card?.zone === 'battlefield' && Number(card?.counters?.finality || 0) > 0) return 'exile';
  for (const { p, text } of permanents(game)) {
    if (/If a card or token would be put into a graveyard from anywhere, exile it instead/i.test(text)) return 'exile';
    if (/If a card would be put into an opponent'?s graveyard from anywhere, exile it instead/i.test(text) && card?.ownerId && card.ownerId !== p.playerId) return 'exile';
    // Dauthi Voidwalker: "… instead exile it with a void counter on it."
    if (/If a card would be put into an opponent'?s graveyard from anywhere, instead exile it with a void counter on it/i.test(text) && card?.ownerId && card.ownerId !== p.playerId) { card.pendingVoid = true; return 'exile'; }
  }
  return 'graveyard';
}
