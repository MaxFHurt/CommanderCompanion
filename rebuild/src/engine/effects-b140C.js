// Phase 14 batch 30 (agent C): popular by-hand cards. All code here; effects.js has only hook lines.
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { parseDescB113 } from './effects-b113.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB140C(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  const res = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false });
  let m;
  // Brackish Blunder: the creature's tapped state is read before it leaves
  if (compileFn && (m = s.match(/^return target creature to its owner'?s hand\. if it was tapped, create a Map token\.?$/i))) {
    const r = compileFn("Return target creature to its owner's hand.", opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1) return null;
    return res([{ kind: 'b140C-bounce-map', bind: r.effects[0].bind }], r.requirements);
  }
  // Aerie Ouphes: "Sacrifice this creature: It deals damage equal to its power to target creature with flying." (its power as it was sacrificed)
  if (compileFn && (m = s.match(/^it deals damage equal to its power to target creature with flying\.?$/i))) {
    const r = compileFn('This creature deals damage equal to its power to target creature with flying.', opts);
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[1].kind === 'damage' ? res(r.effects, r.requirements) : null;
  }
  // Incite Rebellion
  if ((m = s.match(/^for each player, ([A-Z][^,.]*?|this spell) deals damage to that player and each creature that player controls equal to the number of creatures they control\.?$/i)) && (/^this spell$/i.test(m[1]) || m[1].toLowerCase() === String(opts.sourceName || '').toLowerCase()))
    return res([{ kind: 'b140C-incite', sourceName: String(opts.sourceName || 'This spell') }], []);
  // Souls of the Faultless: the attacking player is the controller of the creature that dealt the damage
  if (/^you gain that much life and attacking player loses that much life\.?$/i.test(s)) return res([{ kind: 'b140C-souls' }], []);
  // Sparring Dummy: mill a card, you may put a milled land into your hand (asked up front), Lesson mills gain life
  if (compileFn && /^mill a card\. you may put a land card milled this way into your hand\.(?: you gain 2 life if a lesson card is milled this way\.)?$/i.test(s)) {
    const r = compileFn(s.replace(/you may put a land card milled this way into your hand/i, 'You may draw a card'), opts);
    const d = r?.effects?.findIndex(e => e.kind === 'draw');
    const alts = parseDescB113('land');
    if (!ok(r) || !alts || d !== 2 || r.effects[0].kind !== 'mill' || r.effects[1].kind !== 'condition' || r.effects[1].test !== 'chosen' || r.requirements.length !== 1 || r.requirements[0].kind !== 'yes-no') return null;
    const fx = r.effects.slice(); fx[2] = { kind: 'b139C-milled-to-hand', alts };
    return res(fx, [{ ...r.requirements[0], label: 'Put a land card milled this way into your hand (if one is milled)?' }]);
  }
  // Infernal Kirin: target player reveals their hand and discards every card with the cast spell's mana value
  if (compileFn && /^target player reveals their hand and discards all cards with that spell'?s mana value\.?$/i.test(s)) {
    const r = compileFn('Target player reveals their hand.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-hand' || r.requirements.length !== 1) return null;
    return res([...r.effects, { kind: 'b140C-discard-mv', bind: r.effects[0].playerBind }], r.requirements);
  }
  // Minsc, Beloved Ranger: base P/T X/X (X paid for the ability) and the Giant type, until end of turn
  if (compileFn && /^until end of turn, target creature you control has base power and toughness x\/x and becomes a giant in addition to its other types\.?(?: activate only as a sorcery\.?)?$/i.test(s)) {
    const a = compileFn('Until end of turn, target creature you control has base power and toughness 3/3.', opts), b = compileFn('Target creature you control becomes a Giant in addition to its other types until end of turn.', opts);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'animate' || b.effects[0].kind !== 'animate' || a.requirements.length !== 1 || b.requirements.length !== 1 || a.effects[0].bind !== b.effects[0].bind) return null;
    return res([{ kind: 'b140C-animate-x', base: a.effects[0], type: b.effects[0] }], a.requirements);
  }
  // Sway of the Stars
  if (/^each player shuffles their hand, graveyard, and all permanents they own into their library, then draws seven cards\. each player'?s life total becomes 7\.?$/i.test(s)) return res([{ kind: 'b140C-sway' }], []);
  // Bloodbond March: the cast spell's name
  if (/^each player returns all cards with the same name as that spell from their graveyard to the battlefield\.?$/i.test(s)) return res([{ kind: 'b140C-same-name-return' }], []);
  // Can't Stay Away
  if (compileFn && (m = s.match(/^(return target creature card with mana value \d+ or less from your graveyard to the battlefield)\. it gains "if this creature would die, exile it instead\."$/i))) {
    const r = compileFn(`${m[1]}.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.requirements.length !== 1) return null;
    return res([r.effects[0], { kind: 'b140C-exile-if-dies', bind: r.effects[0].bind }], r.requirements);
  }
  return null;
}

/** Souls of the Faultless: "you gain that much life and attacking player loses that much life". */
export function triggerWholeB140C(text, compileFn, opts = {}) { return null; }

export function applyB140C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b140C-bounce-map') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    const wasTapped = !!(hit && hit.zone === 'battlefield' && hit.card.tapped);
    notes.push(...applyFx([{ kind: 'bounce', bind: effect.bind }]));
    if (wasTapped) notes.push(...applyFx([{ kind: 'create-token', amount: 1, name: 'Map', typeLine: 'Token Artifact — Map', oracleText: '{1}, {T}, Sacrifice this artifact: Target creature you control explores. Activate only as a sorcery.' }]));
    return true;
  }
  if (effect.kind === 'b140C-incite') {
    const per = (game.players || []).filter(p => !p.eliminated).map(p => ({ p, n: (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) }));
    for (const { p, n } of per) {
      if (!n.length) continue;
      bindings.__b140Cp = p.playerId;
      notes.push(...applyFx([{ kind: 'damage', amount: n.length, bind: '__b140Cp', sourceName: effect.sourceName }]));
      for (const c of n) { bindings.__b140Cc = c.instanceId; notes.push(...applyFx([{ kind: 'damage', amount: n.length, bind: '__b140Cc', sourceName: effect.sourceName }])); }
    }
    return true;
  }
  if (effect.kind === 'b140C-exile-if-dies') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (hit && hit.zone === 'battlefield') { hit.card.exileInsteadOfGraveyard = true; notes.push('It will be exiled instead of dying.'); }
    return true;
  }
  if (effect.kind === 'b140C-discard-mv') {
    const pid = bindings[effect.bind], p = (game.players || []).find(x => x.playerId === pid), mv = Number(bindings.eventManaValue);
    if (!p || !Number.isFinite(mv)) { notes.push('No hand or spell mana value, so nothing is discarded.'); return true; }
    const ids = (p.deck.hand || []).filter(c => { const d = definitionFor(game, c); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)) === mv; }).map(c => c.instanceId);
    if (ids.length) { bindings.__b140Ck = pid; notes.push(...applyFx([{ kind: 'discard', scope: 'you', bind: '__b140Ck', cardIds: ids, amount: ids.length }])); }
    else notes.push('No card in that hand has that mana value.');
    return true;
  }
  if (effect.kind === 'b140C-animate-x') {
    const x = String(Math.max(0, Number(bindings.X ?? bindings.x ?? 0)));
    notes.push(...applyFx([{ ...effect.base, power: x, toughness: x }, effect.type]));
    return true;
  }
  if (effect.kind === 'b140C-sway') {
    const players = (game.players || []).filter(p => !p.eliminated);
    for (const p of players) {
      const ids = [];
      for (const q of game.players) for (const z of ['hand', 'graveyard', 'battlefield']) for (const c of q.deck?.[z] || []) if ((c.ownerId || q.playerId) === p.playerId) ids.push(c.instanceId);
      for (const id of ids) { try { moveCard(game, id, 'library', { position: 'bottom', onEvent: e => emit(e) }); } catch { /* already gone (token or attached card) */ } }
      shuffleLibrary(p.deck);
      emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId });
    }
    for (const p of players) { bindings.__b140Cs = p.playerId; notes.push(...applyFx([{ kind: 'draw', scope: 'you', bind: '__b140Cs', amount: 7 }])); }
    notes.push(...applyFx([{ kind: 'set-life', scope: 'each-player', amount: 7 }]));
    return true;
  }
  if (effect.kind === 'b140C-same-name-return') {
    const spell = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    const name = spell ? definitionFor(game, spell.card)?.name : null;
    if (!name) { notes.push('The spell is not known, so nothing returns.'); return true; }
    let n = 0;
    for (const p of game.players || []) for (const c of [...(p.deck?.graveyard || [])]) {
      if (c.token || definitionFor(game, c)?.name !== name) continue;
      try { moveCard(game, c.instanceId, 'battlefield', { controllerId: c.ownerId || p.playerId, onEvent: e => emit(e) }); n++; } catch { /* cannot move */ }
    }
    notes.push(`${n} card${n === 1 ? '' : 's'} named ${name} returned.`);
    return true;
  }
  if (effect.kind === 'b140C-souls') {
    const n = Number(bindings.eventAmount || 0), who = bindings.eventController;
    if (n > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]));
    if (n > 0 && who) { bindings.__b140Cw = who; notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1, bind: '__b140Cw' }])); }
    return true;
  }
  return false;
}

export function conditionHoldsB140C() { return undefined; }
