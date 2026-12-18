// Phase 14 batch 28 (agent C): popular by-hand cards. All code here; effects.js has only hook lines.
import { locateCardInGame, definitionFor, parseCondition, moveCard } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B138C = /^(?:put a loyalty counter on .+ for each |attach (?:up to one )?target equipment you control to |(?:until end of turn, )?target creature becomes an artifact in addition to its other types and gains indestructible(?: until end of turn)?$|create [A-Z][A-Za-z' -]+, an? (?:legendary )?\d+\/\d+ )/i;

const selfRe = (sourceName, nameOnly = false) => {
  const full = String(sourceName || '').trim(), short = full.split(',')[0].trim();
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = [full, short].filter(Boolean).map(esc).join('|');
  return nameOnly ? `(?:${names})` : `(?:this (?:creature|permanent|planeswalker|artifact|enchantment)|${names})`;
};

export function compileB138C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Gideon, Champion of Justice: "Put a loyalty counter on SELF for each creature target opponent controls." (read as a +1/+1 counter count, then the kind swapped)
  if (compileFn && (m = t.match(new RegExp(`^put a loyalty counter on ${selfRe(sourceName)} (for each .+)$`, 'i')))) {
    const r = compileFn(`Put a +1/+1 counter on this creature ${m[1]}.`, { sourceName });
    const k = r?.effects?.findIndex(e => e.kind === 'counter' && e.counter === '+1/+1');
    if (!ok(r) || k < 0 || r.effects[k].bind !== 'sourceId') return null;
    return { effects: r.effects.map((e, i) => i === k ? { ...e, counter: 'loyalty' } : e), requirements: r.requirements };
  }
  // Sokka: "Attach up to one target Equipment you control to SELF." (an optional target attaches nothing when none is chosen)
  if (compileFn && (m = t.match(new RegExp(`^attach (up to one )?target equipment you control to ${selfRe(sourceName, true)}$`, 'i')))) {
    const r = compileFn(`Attach ${m[1] ? 'up to one ' : ''}target Equipment you control to this creature.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'attach' && r.effects[0].creatureBind === 'sourceId' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Stone by Sunlight (second mode): both riders on the same target
  if (compileFn && /^(?:until end of turn, )?target creature becomes an artifact in addition to its other types and gains indestructible(?: until end of turn)?$/i.test(t)) {
    const a = compileFn('Target creature becomes an artifact in addition to its other types until end of turn.', { sourceName }), b = compileFn('Target creature gains indestructible until end of turn.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'animate' || b.effects[0].kind !== 'grant-keyword' || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    return { effects: [a.effects[0], { ...b.effects[0], bind: a.effects[0].bind }], requirements: a.requirements };
  }
  // Ka-Zar: "Create Zabu, a legendary 2/2 green Cat creature token with "Landfall — … Zabu."": the token's own name inside its rules text reads as "this creature"
  if (compileFn && (m = t.match(/^create ([A-Z][A-Za-z' -]+), (an? (?:legendary )?\d+\/\d+ .+? creature token with ")(.+)"$/i)) && /\blegendary\b/i.test(m[2])) {
    const nm = m[1].trim();
    const quoted = m[3].split(nm).join('this creature');
    const r = compileFn(`Create ${m[2].replace(/^an? legendary /i, 'a ')}${quoted}".`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || !r.effects[0].oracleText || r.effects[0].name === nm) return null;
    const e = r.effects[0];
    return { effects: [{ ...e, name: nm, typeLine: e.typeLine.replace(/^Token /i, 'Legendary Token ') }], requirements: r.requirements };
  }
  return null;
}

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB138C(text, compileFn, opts = {}) {
  const s = normalizeSelfB113(String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/^[A-Z][A-Za-z' -]+ — (?=[A-Z])/, '')).replace(/\s+/g, ' ');
  const res = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false });
  let m;
  // Kirtar's Wrath: "A. Threshold — If there are seven or more cards in your graveyard, instead B." (the base text runs unless the count holds, else the instead text)
  if (compileFn && (m = s.match(/^(.+?\.) Threshold — If there are (\w+) or more cards in your graveyard, instead (.+)$/i))) {
    const cond = parseCondition(`there are ${m[2]} or more cards in your graveyard`);
    const a = compileFn(m[1], opts), b = compileFn(m[3].charAt(0).toUpperCase() + m[3].slice(1), opts);
    if (!cond || cond.test !== 'graveyard-count' || !ok(a) || !ok(b)) return null;
    if (JSON.stringify(a.requirements) !== JSON.stringify(b.requirements) || a.requirements.length) return null;   // no choices: the two halves share nothing to ask
    if ([...a.effects, ...b.effects].some(e => e.kind === 'condition')) return null;
    return res([{ kind: 'condition', ...cond, negate: true, noIv: true, skip: a.effects.length }, ...a.effects, { kind: 'condition', ...cond, noIv: true, skip: b.effects.length }, ...b.effects], []);
  }
  // Unravel: the mana actually spent is compared with the countered spell's mana value as it is countered
  if (compileFn && /^counter target spell\. if the amount of mana spent to cast that spell was less than its mana value, you draw a card\.?$/i.test(s)) {
    const a = compileFn('Counter target spell.', opts), d = compileFn('Draw a card.', opts);
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell' || a.requirements.length !== 1 || d.effects.length !== 1) return null;
    return res([{ kind: 'b138C-note-spent', stackBind: a.effects[0].bind }, a.effects[0], { kind: 'condition', test: 'b138C-flag', flag: 'spentLessThanMv', noIv: true, skip: 1 }, d.effects[0]], a.requirements);
  }
  // Prismatic Ending: Converge. Exile the target only if its mana value is at most the colours of mana spent
  if (compileFn && /^exile target nonland permanent if its mana value is less than or equal to the number of colors of mana spent to cast this spell\.?$/i.test(s)) {
    return res([{ kind: 'condition', test: 'b138C-converge', bind: 'target0', noIv: true, skip: 1 }, { kind: 'exile', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' }]);
  }
  // Pyretic Rebirth: the damage is the mana value of the card that was returned
  if (compileFn && (m = s.match(/^return target (artifact or creature) card from your graveyard to your hand\. (.+?) deals damage equal to that card'?s mana value to (up to one target creature or planeswalker)\.?$/i))) {
    const a = compileFn(`Return target ${m[1]} card from your graveyard to your hand.`, opts), b = compileFn(`${opts.sourceName || 'This spell'} deals 1 damage to ${m[3]}.`, opts);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || b.effects.length !== 1 || b.effects[0].kind !== 'damage' || b.requirements.length !== 1) return null;
    return res([a.effects[0], { kind: 'b138C-set-mv', bind: a.effects[0].bind }, { ...b.effects[0], amount: { kind: 'binding', bind: '__lastManaValue' } }], [...a.requirements, ...b.requirements]);
  }
  // Surgical Extraction: every card with the same name in that graveyard, hand and library goes to exile, then its owner shuffles
  if (/^choose target card in a graveyard other than a basic land card\. search its owner'?s graveyard, hand, and library for any number of cards with the same name as that card and exile them\. then that player shuffles\.?$/i.test(s))
    return res([{ kind: 'b138C-extract', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target nonbasic card in a graveyard', label: 'target card in a graveyard other than a basic land card' }]);
  // Unexpectedly Absent: just beneath the top X cards (X = the number paid)
  if (/^put target nonland permanent into its owner'?s library just beneath the top x cards of that library\.?$/i.test(s))
    return res([{ kind: 'b138C-beneath-top', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' }]);
  // Duskmantle Seer
  if (/^each player reveals the top card of their library, loses life equal to that card'?s mana value, then puts it into their hand\.?$/i.test(s))
    return res([{ kind: 'b138C-seer' }], []);
  return null;
}

const mvOf = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

/** Applies a b138C-* effect. Returns true if handled. */
export function applyB138C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b138C-note-spent') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.stackBind]);
    const d = obj?.card ? definitionFor(game, obj.card) : null;
    const xs = (String(d?.manaCost || '').match(/\{X\}/g) || []).length;
    const mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)) + xs * Math.max(0, Number(obj?.effectBindings?.X ?? 0));
    bindings.__b138C_spentLessThanMv = !!obj && Number(obj.manaSpentCount ?? 0) < mv;
    return true;
  }
  if (effect.kind === 'b138C-set-mv') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (hit) bindings.__lastManaValue = mvOf(game, hit.card);
    return true;
  }
  if (effect.kind === 'b138C-extract') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') throw new Error('The selected graveyard card is no longer legal.');
    const nm = definitionFor(game, hit.card)?.name, owner = hit.player || (game.players || []).find(p => p.playerId === hit.card.ownerId);
    if (!nm || !owner) return true;
    if (/\bBasic\b/.test(definitionFor(game, hit.card)?.typeLine || '') && /\bLand\b/.test(definitionFor(game, hit.card)?.typeLine || '')) return true;   // not a legal target any more
    const ids = [...(owner.deck.graveyard || []), ...(owner.deck.hand || []), ...(owner.deck.remainingLibrary || [])].filter(c => definitionFor(game, c)?.name === nm).map(c => c.instanceId);
    for (const x of ids) moveCard(game, x, 'exile', { onEvent: e => emit(e) });
    owner.deck.remainingLibrary = owner.deck.remainingLibrary || [];
    for (let i = owner.deck.remainingLibrary.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [owner.deck.remainingLibrary[i], owner.deck.remainingLibrary[j]] = [owner.deck.remainingLibrary[j], owner.deck.remainingLibrary[i]]; }
    notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} named ${nm} exiled from ${owner.displayName}'s graveyard, hand and library; the library is shuffled.`);
    return true;
  }
  if (effect.kind === 'b138C-beneath-top') {
    const x = Math.max(0, Number(bindings.X ?? bindings.x ?? 0));
    applyFx([{ kind: 'to-library', bind: effect.bind, position: x === 0 ? 'top' : 'nth', nth: x + 1 }]);
    return true;
  }
  if (effect.kind === 'b138C-seer') {
    const order = (game.players || []).filter(p => !p.eliminated);
    const at = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
    for (const p of [...order.slice(at), ...order.slice(0, at)]) {
      const top = (p.deck.remainingLibrary || [])[0];
      if (!top) { notes.push(`${p.displayName} has no cards to reveal.`); continue; }
      const mv = mvOf(game, top);
      notes.push(`${p.displayName} reveals ${definitionFor(game, top)?.name || 'a card'}.`);
      if (mv > 0) applyFx([{ kind: 'life', playerId: p.playerId, amount: mv, deltaSign: -1 }]);
      moveCard(game, top.instanceId, 'hand', { onEvent: e => emit(e) });
    }
    return true;
  }
  return false;
}

/** Conditions of the b138C-* tests. Returns undefined for tests that are not ours. */
export function conditionHoldsB138C(game, controllerId, effect, bindings) {
  if (effect.test === 'b138C-flag') return !!bindings[`__b138C_${effect.flag}`];
  if (effect.test === 'b138C-converge') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit) return false;
    const src = bindings.sourceId, onStack = (game.stack || []).find(x => x.card?.instanceId === src || x.id === src), card = locateCardInGame(game, src)?.card;
    return mvOf(game, hit.card) <= (onStack?.colorsSpent || card?.colorsSpent || []).length;
  }
  return undefined;
}
