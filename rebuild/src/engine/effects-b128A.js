// Phase 14 batch 18, agent A: more card wordings (rules long tail). Hooked from effects.js as a FALLBACK (tried only when no older
// reader took the clause, so wordings that already read keep their old reading).
//  - Reveal until a card / N cards show up, then split what was revealed (b128A-reveal-until):
//      "Reveal cards … until you reveal a basic land card. Put that card into your hand and all other cards revealed this way into your graveyard." (Hermit Druid)
//      "Reveal cards … until you reveal a land card. If you do, put that card onto the battlefield and put all other cards revealed this way into your graveyard." (Avenging Druid)
//      "Reveal cards … until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom … in a random order." (U.S.S. Voyager)
//      ", then reveal cards …" after another instruction is read as the next sentence (Janice Rand): see rewriteB128A.
//  - "This creature gains swampwalk until end of turn and deals 1 damage to you." (Wormwood Dryad / Treefolk): the keyword, then the damage to the controller.
//  - "Exile all cards from all hands and graveyards." and "Each player's life total becomes N." (Worldfire)
//  - "Each player discards all the cards in their hand, then creates that many 2/2 black Zombie creature tokens." (Awaken the Erstwhile): each player's own count.
//  - "Double the power of each other creature you control until end of turn." (+ "Those creatures gain vigilance until end of turn.") (God-Eternal Rhonas)
//  - "Target creature's controller sacrifices it, then creates X 1/1 … tokens, where X is that creature's power." (Mercy Killing): the power it had on the battlefield.
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const KEYWORD = '(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance|[a-z]+walk)';

export const QUICK_B128A = /^(?:(?:this creature|this permanent) gains [a-z ]+? until end of turn and deals \w+ damage to you|each player's life total becomes \d+|exile all cards from all hands and graveyards|each player discards all the cards in their hand, then creates that many|double the power of each (?:other )?creature you control until end of turn|target creature's controller sacrifices it, then creates)/i;

/** ", then reveal cards from the top of your library until …" → its own sentence, so the reveal readers see it (Janice Rand). */
export function rewriteB128A(text) {
  return String(text).replace(/(?<!exile the top \w+ cards of your library), then (reveal cards from the top of your library until you reveal [^.]+\.)(?= Put (?:that|those) )/gi, (m, r) => `. ${r.charAt(0).toUpperCase()}${r.slice(1)}`);
}

export function compileB128A(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- Wormwood Dryad: gains a keyword, then the creature deals damage to you ----
  if (compileText && (m = t.match(new RegExp(`^(this creature|this permanent) gains (${KEYWORD}) until end of turn and deals (\\w+|\\d+) damage to you$`, 'i')))) {
    const a = compileText(`${m[1]} gains ${m[2]} until end of turn.`, { sourceName }), b = compileText(`${m[1]} deals ${m[3]} damage to you.`, { sourceName });
    if (a.supported && b.supported && !a.unsupported.length && !b.unsupported.length && a.effects.length === 1 && b.effects.length === 1 && a.effects[0].kind === 'grant-keyword' && b.effects[0].kind === 'damage' && b.effects[0].toController && !a.requirements.length && !b.requirements.length)
      return { effects: [a.effects[0], b.effects[0]], requirements: [] };
    return null;
  }
  // ---- Worldfire ----
  if (/^exile all cards from all hands and graveyards$/i.test(t)) return { effects: [{ kind: 'b128A-exile-hands-graveyards' }], requirements: [] };
  if ((m = t.match(/^each player's life total becomes (\d+)$/i))) return { effects: [{ kind: 'set-life', scope: 'each-player', amount: Number(m[1]) }], requirements: [] };
  // ---- Awaken the Erstwhile ----
  if (compileText && (m = t.match(/^each player discards all the cards in their hand, then creates that many (.+ creature tokens?)$/i))) {
    const one = m[1].replace(/ tokens$/i, ' token');
    const r = compileText(`Create a ${one.replace(/^an? /i, '')}.`, { sourceName });
    const tok = r.effects[0];
    if (r.supported && !r.unsupported.length && r.effects.length === 1 && tok.kind === 'create-token' && tok.amount === 1 && !r.requirements.length && !tok.attacking && !tok.tapped)
      return { effects: [{ kind: 'b128A-wheel-tokens', token: tok }], requirements: [] };
    return null;
  }
  // ---- God-Eternal Rhonas ----
  if ((m = t.match(/^double the power of each (other )?creature you control until end of turn$/i)))
    return { effects: [{ kind: 'b128A-double-power', other: !!m[1], keywords: [] }], requirements: [] };
  // ---- Mercy Killing ----
  if (compileText && (m = t.match(/^target creature's controller sacrifices it, then creates X (.+ creature tokens?), where X is that creature's power$/i))) {
    const one = m[1].replace(/ tokens$/i, ' token');
    const r = compileText(`Create a ${one}.`, { sourceName });
    const tok = r.effects[0];
    if (r.supported && !r.unsupported.length && r.effects.length === 1 && tok.kind === 'create-token' && tok.amount === 1 && !r.requirements.length && !tok.attacking && !tok.tapped) {
      const bind = `target${reqCount}`;
      return { effects: [{ kind: 'b128A-sacrifice-tokens', bind, token: tok }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }] };
    }
    return null;
  }
  return null;
}

/** Sequences of sentences: the reveal-until readers and Rhonas's "Those creatures gain vigilance". Returns { part, consumed } or null. */
export function compileSeqB128A(clauses, i, sourceName = 'This card', compileText = null) {
  const clean = k => String(clauses[i + k] || '').replace(/\([^()]*\)/g, '').trim();
  const c0 = clean(0), c1 = clean(1);
  let m, p;
  // "X, then Y" clauses are cut at the comma before the single-clause readers see them: read them whole here.
  if (/^(?:each player discards all the cards in their hand, then creates that many|target creature's controller sacrifices it, then creates)/i.test(c0)) {
    const r = compileB128A(c0, `128${i}`, sourceName, compileText);
    return r ? { part: { effects: r.effects, requirements: r.requirements, unsupported: [] }, consumed: 1 } : null;
  }
  // ---- reveal until …, then split what was revealed ----
  // An optional leading condition ("If this is the second time this ability has resolved this turn, reveal …", Nissa): read as the
  // engine reads the same condition in front of "draw a card", then swap the draw for the reveal.
  let cond = null, rev = c0;
  if (i > 0 && /^if you do, reveal cards from the top of your library until/i.test(rev)) rev = rev.replace(/^if you do, /i, '');   // Gamekeeper: "you may exile it. If you do, reveal …" (the whole trigger is the optional one)
  if (compileText && !/^if you do,/i.test(c0) && (m = c0.match(/^(?:then )?if ([^,]+), (reveal cards from the top of your library until .+)$/i))) {
    const r = compileText(`If ${m[1]}, draw a card.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 2 && r.effects[0].kind === 'condition' && r.effects[0].skip === 1 && r.effects[1].kind === 'draw') { cond = r.effects[0]; rev = m[2]; }
    else return null;
  }
  // "Reveal cards … until you reveal a nonland card, then put all cards revealed this way into your hand." (Treasure Hunt)
  if ((m = rev.match(/^reveal cards from the top of your library until you reveal (a|an) ([a-z]+) card, then put all cards revealed this way into your hand\.?$/i)) && goodFilter(m[2]))
    return seqPart(cond, [{ kind: 'b128A-reveal-until', filter: m[2].trim(), count: 1, dest: { to: 'hand' }, rest: 'hand' }], 1);
  if ((m = rev.match(/^(?:you may )?reveal cards from the top of your library until you reveal (a|an|two|three) ([a-zA-Z ,'-]+?) cards?\.?$/i)) && goodFilter(m[2])) {
    const count = NUM[m[1].toLowerCase()], filter = m[2].trim();
    const q = c1.match(new RegExp(`^(?:If you do, )?Put (that card|those ${filter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} cards) (into your hand|onto the battlefield(?: tapped)?)(?:,)?(?: and)? (the rest on the bottom of your library in a random order|the rest into your graveyard|put all other cards revealed this way into your graveyard|all other cards revealed this way into your graveyard|exile all other cards revealed this way)\\.?$`, 'i'));
    if (q && /^that card$/i.test(q[1]) === (count === 1)) {
      const dest = /hand/i.test(q[2]) ? { to: 'hand' } : { to: 'battlefield', tapped: /tapped/i.test(q[2]) };
      const rest = /bottom/i.test(q[3]) ? 'bottom' : /^exile/i.test(q[3]) ? 'exile' : 'graveyard';
      // the plain "put it onto the battlefield (tapped) and the rest on the bottom" pairs are the older reader's: keep its reading
      if (!cond && rest === 'bottom' && count === 1) return null;
      return seqPart(cond, [{ kind: 'b128A-reveal-until', filter, count, dest, rest }], 2);
    }
  }
  if (/^Double the power of each (?:other )?creature you control until end of turn\.?$/i.test(c0) && (p = c1.match(new RegExp(`^Those creatures gain (${KEYWORD}) until end of turn\\.?$`, 'i')))) {
    const other = /each other creature/i.test(c0);
    return { part: { effects: [{ kind: 'b128A-double-power', other, keywords: [p[1].toLowerCase()] }], requirements: [], unsupported: [] }, consumed: 2 };
  }
  return null;
}
// A filter of card types, supertypes, colours, "non…" words and real creature types ("Elf or Elemental"); nothing else (no "with …", no "that shares").
const WORDS = new Set(['land', 'creature', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'permanent', 'basic', 'legendary', 'nonland', 'nonbasic', 'noncreature', 'nonartifact', 'nonlegendary', 'white', 'blue', 'black', 'red', 'green', 'or', 'aura', 'equipment', 'shrine']);
const TYPES = new Set(CREATURE_TYPES.map(x => x.toLowerCase()));
const goodFilter = f => { const w = String(f).trim().split(/ +/); return w.length > 0 && w.length <= 4 && w.every(x => WORDS.has(x.toLowerCase()) || (/^[A-Z]/.test(x) && TYPES.has(x.toLowerCase()))) && !/^or$|\bor$/i.test(String(f).trim()); };
const seqPart = (cond, effects, consumed) => ({ part: { effects: cond ? [cond, ...effects] : effects, requirements: [], unsupported: [] }, consumed });
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/** Does this card match the reveal filter? Colours read the card's colours; everything else goes through the shared word matcher. */
function fitsFilter(def, filter) {
  const w = String(filter).toLowerCase().trim();
  if (COLORS[w]) return (def?.colors || []).includes(COLORS[w]);
  return cardFitsWords(def, filter);
}

export function applyB128A(game, controllerId, effect, bindings, notes, emit, run, runAs) {
  const controller = alive(game).find(p => p.playerId === controllerId);
  const nameOf = id => definitionFor(game, locateCardInGame(game, id)?.card)?.name || 'a card';
  if (effect.kind === 'b128A-reveal-until') {
    const lib = controller.deck.remainingLibrary || [];
    const found = [], revealed = [];
    for (const c of lib) {
      revealed.push(c);
      if (fitsFilter(definitionFor(game, c), effect.filter) && found.push(c) >= effect.count) break;
    }
    for (const c of found) {
      if (effect.dest.to === 'battlefield') moveCard(game, c.instanceId, 'battlefield', { controllerId, tapped: !!effect.dest.tapped, onEvent: emit });
      else moveCard(game, c.instanceId, 'hand', { onEvent: emit });
    }
    const rest = revealed.filter(c => !found.includes(c));
    if (effect.rest === 'graveyard') for (const c of rest) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
    else if (effect.rest === 'exile') for (const c of rest) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
    else if (effect.rest === 'hand') for (const c of rest) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
    else {
      for (const c of rest) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); }
      for (let j = rest.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
      lib.push(...rest);
    }
    bindings.b126BRevealed = revealed.length;
    bindings.lastMoved = found.map(c => c.instanceId);
    if (found.length < effect.count) bindings.__notDone = true; else bindings.__notDone = false;
    notes.push(`${controller.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'} and finds ${found.length ? found.map(c => nameOf(c.instanceId)).join(' and ') : `no ${effect.filter}`}.`);
    return;
  }
  if (effect.kind === 'b128A-exile-hands-graveyards') {
    let n = 0;
    for (const p of alive(game)) for (const zone of ['hand', 'graveyard']) {
      const cards = (zone === 'hand' ? p.deck.hand : p.deck.graveyard) || [];
      for (const c of [...cards]) { moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++; }
    }
    notes.push(`${n} card${n === 1 ? ' is' : 's are'} exiled from all hands and graveyards.`);
    return;
  }
  if (effect.kind === 'b128A-wheel-tokens') {
    for (const p of alive(game)) {
      const b = { sourceId: bindings.sourceId };
      runAs(p.playerId, [{ kind: 'discard-hand', scope: 'you', countBind: 'b128n' }], b);
      const n = Number(b.b128n || 0);
      if (n > 0) runAs(p.playerId, [{ ...effect.token, amount: n }], b);
    }
    return;
  }
  if (effect.kind === 'b128A-double-power') {
    let n = 0;
    for (const c of controller.deck.battlefield || []) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(String(d?.typeLine || '')) || (c.controllerId || controllerId) !== controllerId) continue;
      if (effect.other && c.instanceId === bindings.sourceId) continue;
      const power = Number(effectivePower(c, d, game) || 0);
      c.temporaryEffects = c.temporaryEffects || [];
      if (power) c.temporaryEffects.push({ kind: 'pt', power, toughness: 0, expires: 'cleanup' });
      for (const k of effect.keywords || []) c.temporaryEffects.push({ kind: 'keyword', keyword: k, enabled: true, expires: 'cleanup' });
      n++;
    }
    notes.push(`The power of ${n} creature${n === 1 ? '' : 's'} is doubled until end of turn.`);
    return;
  }
  if (effect.kind === 'b128A-sacrifice-tokens') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return; }
    const d = definitionFor(game, hit.card), owner = hit.card.controllerId || hit.player?.playerId || controllerId;
    const power = Math.max(0, Number(effectivePower(hit.card, d, game) || 0));
    moveCard(game, hit.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
    notes.push(`${d?.name || 'The creature'} is sacrificed.`);
    if (power > 0) runAs(owner, [{ ...effect.token, amount: power }], { sourceId: bindings.sourceId });
  }
}
