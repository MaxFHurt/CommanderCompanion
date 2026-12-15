// Phase 14 batch 16 (agent C): alternative-cost keywords and trigger wordings that never fired.
//   - Prowl {cost}:  cast for the prowl cost if a source you controlled that had one of this card's creature types dealt combat damage to a player this turn
//                    (tally game.b126cHits, noteB126C); "if its prowl cost was paid" reads card.castMode ('prowl')
//   - Freerunning {cost}: the same with an Assassin or a commander
//   - Impending N—{cost} (Overlords): cast for the impending cost it enters with N time counters, is not a creature while it has one (overlay.js),
//                    and loses one at the beginning of its controller's end step (keywordTriggersB126C)
//   - Tephraderm: "Whenever a creature / a spell deals damage to this creature, this creature deals that much damage to that creature / that spell's controller"
//   - Ghyrson Starn, Kelermorph: "Whenever another source you control deals exactly 1 damage to a permanent or player, … deals 2 damage to that permanent or player"
//   - Sonic the Hedgehog: a creature you control with flash or haste is dealt damage; "+1/+1 counter on each creature you control with flash or haste"
//   - Vengeful Pharaoh: combat damage dealt to you or a planeswalker you control (once per damage step), from the graveyard; "put this card on top of your library"
//   - Zellix, Sanity Flayer: "Whenever a player mills one or more creature cards" (one trigger for the whole mill: triggers.js oneOrMore batching)
import { locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';

const defOfCard = (game, c) => game.cardDefinitions?.[c?.definitionId] || null;
const isCreatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);
const isPlaneswalkerLine = tl => /\bPlaneswalker\b/.test(String(tl || '').split('—')[0]);
function findOnField(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.instanceId === id) return { card: c, player: p, def: defOfCard(game, c) };
  return null;
}
/** The definition of a card in any zone or on the stack (a damage source may be a spell that is resolving). */
function defAnywhere(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'commandZone']) for (const c of p.deck?.[z] || []) if (c.instanceId === id) return defOfCard(game, c);
  for (const o of game.stack || []) if (o.card?.instanceId === id || o.sourceId === id) return defOfCard(game, o.card) || game.cardDefinitions?.[o.definitionId] || null;
  return null;
}
/** The type line of whatever dealt the damage: the event names its definition (combat damage), otherwise look the source up. */
const sourceTypeLine = (game, event) => String(game.cardDefinitions?.[event.definitionId]?.typeLine || defAnywhere(game, event.sourceId)?.typeLine || '');
const controllerOfCard = (c, p) => c.controllerId || p.playerId;

// ---------------------------------------------------------------------------------------------------------------------------------
// Prowl / Freerunning / Impending (casting.js castModes)

const subtypesOf = tl => String(tl || '').split(' // ')[0].split('—').slice(1).join(' ').trim().split(/\s+/).filter(Boolean).map(s => s.toLowerCase());

/** Remember which creature types (and commanders) dealt combat damage to a player this turn, per controller (triggers.js queueTriggers). */
export function noteB126C(game, event) {
  if (event?.type !== 'combat-damage-player' || !(Number(event.amount) > 0) || !event.controllerId) return;
  const h = game.b126cHits && game.b126cHits.turn === game.turnNumber ? game.b126cHits : (game.b126cHits = { turn: game.turnNumber, by: {} });
  const src = findOnField(game, event.sourceId), def = src?.def || game.cardDefinitions?.[event.definitionId] || null;
  const changeling = !!src && cardHasKeyword(src.card, src.def, 'Changeling', game);
  const commander = (game.players || []).some(p => (p.commanders || []).some(c => c.cardId === event.definitionId));
  (h.by[event.controllerId] = h.by[event.controllerId] || []).push({ subs: subtypesOf(def?.typeLine), changeling, commander });
}

const COST = '((?:\\{[^}]+\\})+)';
/**
 * The extra ways to cast this card from hand: Prowl, Freerunning, Impending. Each is offered only when it is legal to choose it (the damage
 * condition for the first two); the cost is the printed alternative cost. A cost with {X} is not offered (the way to pay it is not modelled).
 */
export function altModesB126C(game, player, card, def, text) {
  const t = String(text || '').replace(/\([^()]*\)/g, '');
  const out = [];
  let m;
  if (!/(?:Prowl|Freerunning|Impending)/.test(t)) return out;
  const hits = (game.b126cHits && game.b126cHits.turn === game.turnNumber ? game.b126cHits.by[player.playerId] : null) || [];
  if ((m = t.match(new RegExp(`(?:^|\\n)\\s*Prowl\\s+${COST}\\s*(?:\\n|$)`, 'i'))) && !/\{X\}/i.test(m[1])) {
    const mine = subtypesOf(def?.typeLine), changeling = /(?:^|\n)\s*Changeling\b/i.test(t);
    if (mine.length && hits.some(h => (h.changeling || changeling ? (h.subs.length || h.changeling) : false) || mine.some(s => h.subs.includes(s)))) out.push({ id: 'prowl', cost: m[1], altLabel: 'Prowl' });
  }
  if ((m = t.match(new RegExp(`(?:^|\\n)\\s*Freerunning\\s+${COST}\\s*(?:\\n|$)`, 'i'))) && !/\{X\}/i.test(m[1])) {
    if (hits.some(h => h.commander || h.changeling || h.subs.includes('assassin'))) out.push({ id: 'freerunning', cost: m[1], altLabel: 'Freerunning' });
  }
  if ((m = t.match(new RegExp(`(?:^|\\n)\\s*Impending (\\d+)\\s*[—-]\\s*${COST}\\s*(?:\\n|$)`, 'i')))) out.push({ id: 'impending', cost: m[2], altLabel: 'Impending', impending: Number(m[1]) });
  return out;
}
/** The number of time counters a card cast for its impending cost enters with (ops.js). */
export function impendingCountB126C(text) {
  const m = String(text || '').replace(/\([^()]*\)/g, '').match(/(?:^|\n)\s*Impending (\d+)\s*[—-]/i);
  return m ? Number(m[1]) : 0;
}
/** overlay.js: cast for its impending cost it is not a creature while it has a time counter. */

/** keyword-triggers.js: "At the beginning of your end step, if it has a time counter on it, remove a time counter from it." */
export function keywordTriggersB126C(game, row, event, add) {
  const card = row.card;
  if (!card || event?.type !== 'end-step' || row.zone !== 'battlefield' || row.lastKnown || card.castMode !== 'impending') return;
  if (event.playerId !== row.player.playerId || !(Number(card.counters?.time || 0) > 0)) return;
  add('impending', 'Impending — remove a time counter from it.', '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'remove-counter', bind: 'sourceId', counter: 'time', amount: 1 }] } });
}
/** For the rules audit (effects-b116C staticAutoB116C): the keyword lines the game now plays. */
export function staticAutoB126C(line) {
  const t = String(line || '').replace(/\([^()]*\)/g, '').trim();
  return /^(?:Prowl|Freerunning) (?:\{[^}X]+\})+\.?$/i.test(t) || /^Impending \d+\s*[—-]\s*(?:\{[^}]+\})+\.?$/i.test(t);
}

// "if its prowl cost was paid" (a permanent that has entered: the card remembers how it was cast).
export function parseConditionB126C(t) {
  const m = String(t || '').trim().match(/^(?:its|this spell'?s|this creature'?s) (prowl|freerunning) cost was paid$/i);
  return m ? { test: 'b126C-cast-mode', mode: m[1].toLowerCase() } : undefined;
}
export function conditionHoldsB126C(game, controllerId, effect, bindings) {
  if (effect.test !== 'b126C-cast-mode') return undefined;
  return locateCardInGame(game, bindings.sourceId)?.card?.castMode === effect.mode;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Triggers

const DAMAGE_TO_PERMANENT = ['damage-permanent', 'combat-damage-creature'];
export const WORDING_B126C = /^Whenever (?:a (?:creature|spell) deals damage to .+|another source you control deals exactly \d+ damage to a permanent or player|a creature you control with flash or haste is dealt damage|combat damage is dealt to you or a planeswalker you control|a player mills one or more creature cards)$/i;
export const PROBE_EVENTS_FAST_B126C = ['damage-permanent', 'combat-damage-creature', 'damage-player', 'combat-damage-player', 'put-into-graveyard'];
export const PROBE_VARIANTS_B126C = [{ event: { targetId: 'self' } }, { event: { amount: 1 } }, { event: { from: 'library', milled: true } }, { cardFlags: { temporaryEffects: [{ kind: 'keyword', keyword: 'Haste', enabled: true }] } }];

/** Is there already a trigger of this wording waiting (not on the stack) for this card? (combat damage in one step is one event per source) */
function waitingFor(game, selfId, t, pred = () => true) {
  return (game.pendingTriggers || []).some(r => r.sourceId === selfId && !r.onStack && String(r.abilityText || '').startsWith(t) && pred(r.event || {}));
}

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b126cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;
  const isSelf = p => !!h.isSelfName && h.isSelfName(p);

  // Tephraderm: a creature / a spell deals damage to this creature (combat damage included; the source may already be gone, so its type comes from the event or any zone).
  if ((m = t.match(/^Whenever a (creature|spell) deals damage to (.+)$/i)) && isSelf(m[2])) {
    if (!DAMAGE_TO_PERMANENT.includes(event.type) || event.targetId !== selfId || !(Number(event.amount) > 0)) return false;
    const tl = sourceTypeLine(game, event);
    return m[1].toLowerCase() === 'creature' ? isCreatureLine(tl) : /\b(?:Instant|Sorcery)\b/.test(tl.split('—')[0]);
  }

  // Ghyrson Starn: another source I control deals exactly N damage to a permanent or a player (one event per damaged object).
  if ((m = t.match(/^Whenever another source you control deals exactly (\d+) damage to a permanent or player$/i))) {
    if (![...DAMAGE_TO_PERMANENT, 'damage-player', 'combat-damage-player'].includes(event.type)) return false;
    if (event.controllerId !== me || event.sourceId === selfId || !event.sourceId) return false;
    return Number(event.amount) === Number(m[1]);
  }

  // Sonic the Hedgehog: a creature I control with flash or haste is dealt damage.
  if (/^Whenever a creature you control with flash or haste is dealt damage$/i.test(t)) {
    if (!DAMAGE_TO_PERMANENT.includes(event.type) || !(Number(event.amount) > 0)) return false;
    const hit = findOnField(game, event.targetId);
    if (!hit || controllerOfCard(hit.card, hit.player) !== me || !isCreatureLine(hit.def?.typeLine)) return false;
    return cardHasKeyword(hit.card, hit.def, 'Flash', game) || cardHasKeyword(hit.card, hit.def, 'Haste', game);
  }

  // Vengeful Pharaoh: combat damage is dealt to me or to a planeswalker I control: one trigger for each combat damage step, however many sources.
  if (/^Whenever combat damage is dealt to you or a planeswalker you control$/i.test(t)) {
    let hit = false;
    if (event.type === 'combat-damage-player') hit = event.playerId === me && Number(event.amount) > 0;
    else if (event.type === 'combat-damage-creature' && Number(event.amount) > 0) { const pw = findOnField(game, event.targetId); hit = !!pw && isPlaneswalkerLine(pw.def?.typeLine) && controllerOfCard(pw.card, pw.player) === me; }
    return hit && !waitingFor(game, selfId, t);
  }

  // Zellix: a creature card of any player is milled (put into a graveyard from a library).
  if (/^Whenever a player mills one or more creature cards$/i.test(t)) {
    if (event.type !== 'put-into-graveyard') return false;
    return !!event.milled && isCreatureLine(event.typeLine);
  }
  return undefined;
}

/** triggerBindings (ops.js): "that permanent or player" is the one the damage was dealt to. */
export function bindingsB126C(ev, text, bindings) {
  if (/that much damage to that creature/i.test(String(text || '')) && ['damage-permanent', 'combat-damage-creature'].includes(ev?.type)) bindings.b126CDamager = ev.sourceId || null;   // Tephraderm: the creature that dealt the damage
  if (/that permanent or player/i.test(String(text || '')) && ['damage-permanent', 'combat-damage-creature', 'damage-player', 'combat-damage-player'].includes(ev?.type))
    bindings.b126CDamaged = ev.targetId || ev.playerId || null;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Effects

export const QUICK_B126C = /^(?:.+? deals (?:that much|\d+) damage to that (?:spell's controller|permanent or player)|this creature deals that much damage to that creature|if this card is in your graveyard, destroy target attacking creature|create a tapped colorless land token named Everywhere that is every basic land type|put this card on top of your library|put a \+1\/\+1 counter on each creature you control with flash or haste)\.?$/i;

export function compileB126C(c, reqCount, sourceName, compileEffectText) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // Tephraderm / Ghyrson Starn: damage to the one the trigger names. "Tephraderm" / "this creature" must be this card.
  if ((m = t.match(/^(.+?) deals (that much|\d+) damage to that (spell's controller|permanent or player)$/i))) {
    const who = m[1].trim();
    if (!(/^this (?:creature|permanent)$/i.test(who) || (sourceName && new RegExp(`^(?:${esc(sourceName)}|${esc(String(sourceName).split(',')[0])})$`, 'i').test(who)))) return null;
    const amount = /^that much$/i.test(m[2]) ? { kind: 'binding', bind: 'eventAmount' } : Number(m[2]);
    return { effects: [{ kind: 'b126C-damage', amount, bind: /controller/i.test(m[3]) ? 'eventController' : 'b126CDamaged', sourceName }], requirements: [] };
  }
  // Tephraderm: "this creature deals that much damage to that creature": the creature that dealt the damage (it may already be gone: nothing happens).
  if (/^this creature deals that much damage to that creature$/i.test(t))
    return { effects: [{ kind: 'b126C-damage', amount: { kind: 'binding', bind: 'eventAmount' }, bind: 'b126CDamager', sourceName }], requirements: [] };
  // Vengeful Pharaoh (the clause is split at ", then"): the destroy only if this card is still in my graveyard; the second half moves it.
  if (/^if this card is in your graveyard, destroy target attacking creature$/i.test(t)) {
    const sub = compileEffectText('Destroy target attacking creature', { sourceName });
    if (!sub.supported) return null;
    return { effects: [{ kind: 'condition', test: 'b113-src-zone', zone: 'graveyard', skip: sub.effects.length }, ...sub.effects], requirements: sub.requirements };
  }
  if (/^put this card on top of your library$/i.test(t)) return { effects: [{ kind: 'b126C-self-top' }], requirements: [] };
  // Overlord of the Hauntwoods: the token is every basic land type, so it taps for any of the five colours.
  if (/^create a tapped colorless land token named Everywhere that is every basic land type$/i.test(t))
    return { effects: [{ kind: 'create-token', amount: 1, name: 'Everywhere', typeLine: 'Token Land — Plains Island Swamp Mountain Forest', oracleText: '{T}: Add {W}, {U}, {B}, {R}, or {G}.', colors: [], keywords: [], tapped: true }], requirements: [] };
  // Sonic the Hedgehog
  if (/^put a \+1\/\+1 counter on each creature you control with flash or haste$/i.test(t)) return { effects: [{ kind: 'b126C-counter-each', counter: '+1/+1', keywords: ['Flash', 'Haste'] }], requirements: [] };
  return null;
}
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Apply a b126C effect; applyFn runs more effects with the same bindings. */
export function applyB126C(game, controllerId, effect, bindings, notes, emit, applyFn) {
  if (effect.kind === 'b126C-damage') {
    const id = bindings[effect.bind];
    const legal = !!id && ((game.players || []).some(p => p.playerId === id && !p.eliminated) || locateCardInGame(game, id)?.zone === 'battlefield');
    if (!legal) { notes.push('The damage has no legal recipient any more.'); return true; }
    bindings.b126CTarget = id;
    applyFn([{ kind: 'damage', amount: effect.amount, bind: 'b126CTarget', sourceName: effect.sourceName }]);
    return true;
  }
  if (effect.kind === 'b126C-self-top') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    moveCard(game, hit.card.instanceId, 'library', { position: 'top', onEvent: emit });
    notes.push('The card goes on top of its owner\'s library.');
    return true;
  }
  if (effect.kind === 'b126C-counter-each') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    let n = 0;
    for (const c of [...(me?.deck?.battlefield || [])]) {
      const d = defOfCard(game, c);
      if (controllerOfCard(c, me) !== controllerId || !isCreatureLine(d?.typeLine) || !effect.keywords.some(k => cardHasKeyword(c, d, k, game))) continue;
      bindings.b126CTmp = c.instanceId;
      applyFn([{ kind: 'counter', bind: 'b126CTmp', counter: effect.counter, amount: 1 }]);
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} get a ${effect.counter} counter.`);
    return true;
  }
  return false;
}
