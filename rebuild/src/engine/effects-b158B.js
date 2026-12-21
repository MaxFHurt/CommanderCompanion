// Phase 15 batch 48 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Archfiend's Vessel: "if it entered from your graveyard or you cast it from your graveyard, exile it. If you do, create a 5/5 … Demon …"
//  - Prized Amalgam: "Whenever a creature enters, if it entered from your graveyard or you cast it from your graveyard, return this card from your
//    graveyard to the battlefield tapped at the beginning of the next end step."
//  - Silvan Reveler: "Draw a card, then discard a card. If you discard a land card this way, put it from your graveyard onto the battlefield tapped."
//  - Flockchaser Phantom / Wand of the Worldsoul: "The next spell you cast this turn has convoke." (casting.js reads the grant)
//  - General Tazri: "Ally creatures you control get +X/+X until end of turn, where X is the number of colors among those creatures."
//  - Drizzt Do'Urden: "if it had power greater than Drizzt's power, put a number of +1/+1 counters on Drizzt equal to the difference."
//  - Happily Ever After: five colors among permanents + six card types among permanents and graveyard + life ≥ starting life: you win the game.
//  - Extract Power: "Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs …"
//  - Magmatic Channeler / Party Thrasher: "Exile the top two cards of your library, then choose one of them. …" (read as two sentences)
import { definitionFor, locateCardInGame, moveCard, cardMatchesFilter } from './effects.js';
import { compilePermitB114 } from './effects-b114.js';
import { effectivePower, cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const selfRx = sourceName => {
  const full = String(sourceName || ''), short = full.split(',')[0].trim();
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return `(?:this creature|this permanent|${[full, short].filter(Boolean).map(esc).join('|')})`;
};
const TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const COLORS = ['W', 'U', 'B', 'R', 'G'];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB158B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Archfiend's Vessel ----
  if ((m = s.match(/^(?:when this creature enters, )?if it entered from your graveyard or you cast it from your graveyard, exile it\. if you do, (create .+)$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b158B-own-gy-entry', iv: true, skip: 3 }, { kind: 'b158B-exile-it' }, { kind: 'condition', test: 'done', skip: 1 }, r.effects[0]]);
  }
  // ---- Prized Amalgam ----
  if (/^(?:whenever a creature enters, )?if it entered from your graveyard or you cast it from your graveyard, return this (?:card|creature) from your graveyard to the battlefield tapped at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'condition', test: 'b158B-own-gy-entry', iv: true, skip: 1 },
      { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'return-self-graveyard', tapped: true }], requirements: [] }]);
  // ---- Silvan Reveler ----
  if ((m = s.match(/^((?:draw a card, then )?discard a card)\. if you discard an? (land|creature|artifact|enchantment|instant|sorcery) card this way, put it from your graveyard onto the battlefield( tapped)?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}. If you discarded a ${m[2].toLowerCase()} card this way, you gain 1 life.`, { sourceName });
    const fx = r?.effects || [], last = fx[fx.length - 1];
    if (!ok(r) || fx[fx.length - 2]?.test !== 'b114-way-ev' || fx[fx.length - 2].type !== 'discard' || last?.kind !== 'life' || fx[fx.length - 2].skip !== 1) return null;
    return done([...fx.slice(0, -1), { kind: 'b158B-put-discarded', tapped: !!m[3] }], r.requirements);
  }
  // ---- Flockchaser Phantom, Wand of the Worldsoul ----
  if (/^the next spell you cast this turn has convoke$/i.test(s)) return done([{ kind: 'next-spell-keyword', keyword: 'convoke', noncreature: false }]);
  // ---- General Tazri ----
  if ((m = s.match(/^([A-Z][a-z]+) creatures you control get \+X\/\+X until end of turn, where X is the number of colors among those creatures$/)) && /^Ally$/.test(m[1])) {
    const r = compileFn(`${m[1]} creatures you control get +X/+X until end of turn, where X is the number of colors among other ${m[1].replace(/y$/, 'ie')}s you control.`, { sourceName });
    const fx = r?.effects || [];
    if (!ok(r) || fx.length !== 2 || fx[0].kind !== 'set-x' || fx[0].amount?.kind !== 'b101-colors-among' || fx[0].amount.of?.other !== true || fx[1].kind !== 'pump-each' || r.requirements.length) return null;
    // "those creatures" = every Ally you control, this one included
    const { other: _o, ...of } = fx[0].amount.of;
    return done([{ ...fx[0], amount: { ...fx[0].amount, of } }, fx[1]]);
  }
  // ---- Drizzt Do'Urden ----
  if (new RegExp(`^if it had power greater than ${selfRx(sourceName)}'s power, put a number of \\+1/\\+1 counters on ${selfRx(sourceName)} equal to the difference$`, 'i').test(s))
    return done([{ kind: 'b158B-power-diff-counters' }]);
  // ---- Happily Ever After ----
  if (/^(?:at the beginning of your upkeep, )?if there are five colors among permanents you control, there are six or more card types among permanents you control and\/or cards in your graveyard, and your life total is greater than or equal to your starting life total, you win the game$/i.test(s))
    return done([{ kind: 'condition', test: 'b158B-happily', iv: true, skip: 1 }, { kind: 'game-result', win: true }]);
  // ---- Extract Power ----
  if (/^look at the top card of each player's library, then exile those cards face down\. you may play them without paying their mana costs for as long as they remain exiled$/i.test(s)) {
    const p = compilePermitB114('You may play them without paying their mana costs for as long as they remain exiled.');
    if (!p || p.kind !== 'b114-permit' || !p.free || p.castOnly || p.one || p.until !== 'forever') return null;
    return done([{ kind: 'b158B-each-exile-top' }, p]);
  }
  // ---- Magmatic Channeler / Party Thrasher ----
  if (/^exile the top (?:two|three|four|five) cards of your library, then choose one of them\. /i.test(s)) {
    const r = compileFn(s.replace(/, then choose one of them\. /i, '. Choose one of them. '), { sourceName });
    const fx = r?.effects || [];
    if (!ok(r) || fx.length !== 1 || fx[0].kind !== 'impulse' || !fx[0].chooseBind || fx[0].libPlayer || r.requirements.length !== 1 || r.requirements[0].kind !== 'dig' || !r.requirements[0].chooseOnly) return null;
    return r;
  }
  // ---- Malevolent Witchkite, Pitiless Carnage: "sacrifice any number of <types>, then draw that many cards" ----
  if ((m = s.match(/^sacrifice any number of ((?:artifacts|enchantments|tokens|creatures|lands|permanents)(?:(?:, | and\/or |, and\/or | and )(?:artifacts|enchantments|tokens|creatures|lands))*)(?: you control)?, then draw that many cards$/i))) {
    const words = m[1].toLowerCase().split(/,\s*(?:and\/or\s+)?|\s+and\/or\s+|\s+and\s+/).filter(Boolean).map(w => w.replace(/s$/, ''));
    const filter = words.length === 1 && words[0] === 'permanent' ? 'permanent' : words.join(' or ');
    const d = compileFn('Draw that many cards.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].amount?.bind !== 'thatMany' || d.requirements.length) return null;
    return done([{ kind: 'b158B-sacrifice-any', bind: 'sacAnyB158B', filter }, d.effects[0]],
      [{ kind: 'card-selection', bind: 'sacAnyB158B', scope: 'you', filter, amount: 99, upTo: true, label: `${words.join(', ')} to sacrifice (any number)` }]);
  }
  // ---- Superior Foes of Spider-Man: the exile-top-card impulse of Furious Rise (effects-b154C.js), behind a "you may" ----
  if (new RegExp(`^you may exile the top card of your library\\. if you do, you may play that card until you exile another card with ${selfRx(sourceName)}$`, 'i').test(s))
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'b154C-furious-exile' }], [{ kind: 'yes-no', bind: 'mayDo0', label: 'Exile the top card of your library?' }]);
  // ---- Galuf's Final Act (the quoted trigger): "put a number of +1/+1 counters equal to its power on up to one target creature" -- its = the creature that died
  if ((m = s.match(/^put a number of \+1\/\+1 counters equal to its power on (up to one )?target creature$/i))) {
    const optional = !!m[1];
    return done([{ kind: 'counter', bind: 'target0', counter: '+1/+1', amount: { kind: 'binding', bind: '__lastPower' }, ...(optional ? { optional: true } : {}) }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature', label: optional ? 'up to one target creature' : 'target creature', ...(optional ? { optional: true, notSource: false } : {}) }]);
  }
  // ---- Tempted by the Oriq: one permanent per opponent, each opponent's own picker, and you gain control of every one picked ----
  if ((m = s.match(/^for each opponent, gain control of up to one target ((?:creature|planeswalker|artifact|enchantment|permanent)(?: or (?:creature|planeswalker|artifact|enchantment))?) that player controls(?: with mana value (\d+) or less)?$/i))) {
    const filter = m[1].toLowerCase() + (m[2] ? `|mv<=${m[2]}` : '');
    return done([{ kind: 'b158B-gain-control-picked', bind: 'perOpponentB158B' }],
      [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB158B', filter, label: `Up to one ${m[1].toLowerCase()}${m[2] ? ` with mana value ${m[2]} or less` : ''} for each opponent` }]);
  }
  // ---- King Solomon's Frogs: one permanent per opponent (each opponent's own picker), each exiled one's controller draws ----
  if ((m = s.match(/^(?:when (?:this artifact|[^,]+?) enters, )?if you cast it, for each opponent, exile up to one target permanent that player controls with mana value (\d+) or greater\. for each permanent exiled this way, its controller draws a card$/i))) {
    return done([{ kind: 'condition', test: 'source-cast', skip: 1 }, { kind: 'b158B-exile-picked-draw', bind: 'perOpponentB158B' }],
      [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB158B', filter: `permanent|mv>=${m[1]}`, label: `Up to one permanent with mana value ${m[1]} or greater for each opponent`, onlyIf: { test: 'source-cast' } }]);
  }
  // ---- Aberrant Mind Sorcerer: one chosen graveyard card, then a d20 decides what happens to it ----
  // (the "may" of the low rows is asked up front, with the target: it only matters on a 1-9)
  if ((m = s.match(/^choose target (instant or sorcery) card in your graveyard, then roll a d20\.¦1-9¦You may put that card on top of your library\.¦10-20¦Return that card to your hand$/i))) {
    return done([{ kind: 'roll-die', sides: 20 }, { kind: 'b118C-die-table', rows: [
      { lo: 1, hi: 9, effects: [{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'move-zone', bind: 'grave0', to: 'library', position: 'top' }], text: 'You may put that card on top of your library.' },
      { lo: 10, hi: 20, effects: [{ kind: 'return-from-graveyard', bind: 'grave0', to: 'hand' }], text: 'Return that card to your hand.' }] }],
    [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target instant or sorcery card in your graveyard', label: 'target instant or sorcery card in your graveyard' },
      { kind: 'yes-no', bind: 'mayDo0', label: 'If the roll is 1-9, put the chosen card on top of your library?' }]);
  }
  return null;
}

// ---- conditions ----
export function conditionHoldsB158B(game, controllerId, effect, bindings) {
  if (effect.test === 'b158B-own-gy-entry') {
    // "it entered from your graveyard or you cast it from your graveyard": the card that entered, from its owner's graveyard (owner = you)
    const c = locateCardInGame(game, bindings.eventCard || bindings.sourceId)?.card;
    return !!c && c.ownerId === controllerId && (c.enteredFrom === 'graveyard' || c.castFromZone === 'graveyard');
  }
  if (effect.test === 'b158B-happily') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (!me) return false;
    const perms = me.deck?.battlefield || [], gy = me.deck?.graveyard || [];
    const colors = new Set(), types = new Set();
    for (const c of perms) {
      const d = definitionFor(game, c);
      for (const col of d?.colors || []) colors.add(col);
      for (const t of TYPES) if (new RegExp(`\\b${t}\\b`).test(String(d?.typeLine || '').split('—')[0])) types.add(t);
    }
    for (const c of gy) { const tl = String(definitionFor(game, c)?.typeLine || '').split('—')[0]; for (const t of TYPES) if (new RegExp(`\\b${t}\\b`).test(tl)) types.add(t); }
    const start = Number(game.rulesConfig?.startingLife || game.rules?.startingLife || me.startingLife || 40);
    return COLORS.every(c => colors.has(c)) && types.size >= 6 && Number(me.life) >= start;
  }
  return undefined;
}

export function applyB158B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b158B-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  if (k === 'b158B-exile-it') {
    // "exile it" = the creature that entered; it must still be on the battlefield for "If you do" to hold
    const hit = locateCardInGame(game, bindings.eventCard || bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { bindings.__notDone = true; notes.push('It is no longer on the battlefield.'); return true; }
    moveCard(game, hit.card.instanceId, 'exile', { onEvent: emit });
    bindings.__notDone = false;
    notes.push(`${nm(hit.card)} is exiled.`);
    return true;
  }
  if (k === 'b158B-put-discarded') {
    const id = (bindings.discardedCards || []).slice(-1)[0];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The discarded card is no longer in the graveyard.'); return true; }
    moveCard(game, id, 'battlefield', { controllerId, tapped: !!effect.tapped, onEvent: emit });
    bindings.lastMoved = [id];
    notes.push(`${nm(hit.card)} is put onto the battlefield${effect.tapped ? ' tapped' : ''}.`);
    return true;
  }
  if (k === 'b158B-power-diff-counters') {
    // the dying creature's power as it died (ops.js sets __lastPower) against this creature's power now
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield' || bindings.__lastPower == null) { notes.push('Nothing happens.'); return true; }
    const diff = Number(bindings.__lastPower) - effectivePower(src.card, definitionFor(game, src.card), game);
    if (!(diff > 0)) { notes.push(`${nm(src.card)} gets no counters.`); return true; }
    run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: diff }]);
    return true;
  }
  if (k === 'b158B-sacrifice-any') {
    // "sacrifice any number of …": the player picked them (any number, none included); "that many" is how many were really sacrificed
    const ids = [].concat(bindings[effect.bind] || []);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== controllerId || !cardMatchesFilter(game, hit.card, effect.filter || 'permanent')) continue;
      const name = nm(hit.card);
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${me?.displayName || 'You'} sacrifice${me ? 's' : ''} ${name}.`);
      n++;
    }
    bindings.thatMany = n;
    if (!n) notes.push('Nothing is sacrificed.');
    return true;
  }
  if (k === 'b158B-gain-control-picked') {
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(x => x && x !== 'none');
    for (const cid of ids) {
      const h = locateCardInGame(game, cid);
      if (!h || h.zone !== 'battlefield' || (h.card.controllerId || h.player?.playerId) === controllerId) continue;
      const d = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game)) { notes.push(`${d?.name || 'That permanent'} can't be targeted.`); continue; }
      bindings.__b158Bpick = cid;
      run([{ kind: 'gain-control', bind: '__b158Bpick', untilEndOfTurn: false }]);
    }
    return true;
  }
  if (k === 'b158B-exile-picked-draw') {
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(x => x && x !== 'none');
    for (const cid of ids) {
      const h = locateCardInGame(game, cid);
      if (!h || h.zone !== 'battlefield') continue;
      const d = definitionFor(game, h.card), who = h.card.controllerId || h.player?.playerId;
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game)) { notes.push(`${d?.name || 'That permanent'} can't be targeted.`); continue; }
      moveCard(game, cid, 'exile', { onEvent: emit });
      notes.push(`${d?.name || 'A permanent'} is exiled.`);
      bindings.__b158Bwho = who;
      run([{ kind: 'draw', scope: 'you', amount: 1, forPlayerBind: '__b158Bwho' }]);
    }
    return true;
  }
  if (k === 'b158B-each-exile-top') {
    const ids = [];
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      const top = p.deck?.remainingLibrary?.[0];
      if (!top) { notes.push(`${p.displayName}'s library is empty.`); continue; }
      const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      (moved?.card || top).hiddenExile = true;
      ids.push(top.instanceId);
      notes.push(`${p.displayName}'s top card is exiled face down.`);
    }
    bindings.lastMoved = ids;
    bindings.lastCreated = [];
    return true;
  }
  return false;
}
