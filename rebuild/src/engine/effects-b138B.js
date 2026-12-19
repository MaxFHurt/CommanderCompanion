// Phase 14 batch 28 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Join the Dead: "Descend 4 —" is an ability word (no rules of its own), so the "instead" sentence reads as it stands.
//  - Moment of Truth: "Look at the top three cards. Put one into your hand, one into your graveyard, and one on the bottom of your library."
//  - Inverter of Truth: exile your whole library (face down), then shuffle your graveyard into your library.
//  - See Beyond: "Draw two cards, then shuffle a card from your hand into your library." (the card may be one just drawn)
//  - Abeyance: "Until end of turn, target player can't cast instant or sorcery spells, and that player can't activate abilities that aren't mana abilities."
//  - Tainted Aether: "Its controller sacrifices a creature or land of their choice." (the controller of the creature that entered chooses)
//  - Wilfred Mott: "Put a time counter on SELF. Then look at the top X cards ..., where X is the number of time counters on SELF. ..."
//  - Rootwire Amalgam: "Create an X/X ... token, where X is three times this creature's power. It gains haste until end of turn."
//  - Aligned Hedron Network: "Exile all creatures with power 5 or greater until this artifact leaves the battlefield."
//  - Quag Feast: "Choose target ... Mill two cards, then destroy the chosen permanent if its mana value is less than or equal to the number of cards in your graveyard."
//  - Talus Paladin: two separate "you may" choices (Allies gain lifelink / a +1/+1 counter on SELF).
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter, resolveAmount } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const clean = s => String(s || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const playerById = (game, id) => (game.players || []).find(p => p.playerId === id) || null;

// ---- rewrite: "Descend N —" is only a label ----
export function rewriteB138B(text) {
  const s = String(text || '');
  if (/^descend \d+\s+—\s+\S/i.test(s.trim())) return s.trim().replace(/^descend \d+\s+—\s+/i, '');
  if (/\n\s*descend \d+\s+—\s+\S/i.test(s)) return s.replace(/(^|\n)\s*descend \d+\s+—\s+/gi, '$1');
  // Garruk Relentless: "That creature deals damage equal to its power to him." (him = the planeswalker itself)
  if (/(?:^|\. )That creature deals damage equal to its power to him\.?$/.test(s.trim())) return s.trim().replace(/to him\.?$/, 'to this planeswalker.');
  return text;
}

// ---- amounts: read by resolveAmount for kinds starting 'b138B-' ----
export function amountB138B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b138B-plus') return resolveAmount(game, controllerId, amount.of, bindings) + Number(amount.n || 0);   // the counter is put on after the cards are chosen
  return 0;
}

// ---- conditions ----
// Breathless Knight: "if that creature entered from a graveyard or you cast it from a graveyard" (the creature that entered is the event's card).
export function parseConditionB138B(t0) {
  const t = String(t0 || '').trim().replace(/\.$/, '');
  if (/^(?:that creature|it) entered from a graveyard or you cast it from a graveyard$/i.test(t)) return { test: 'b138B-from-graveyard' };
  return null;
}
export function conditionHoldsB138B(game, controllerId, effect, bindings) {
  if (effect.test !== 'b138B-from-graveyard') return undefined;
  const hit = locateCardInGame(game, bindings.eventCard);
  return !!hit && (hit.card.enteredFrom === 'graveyard' || hit.card.castFromZone === 'graveyard');
}

// ---- cost line: "This spell costs {X} less to cast, where X is your devotion to black." (Drag to the Underworld; casting.js applies it) ----
const COST_DEVOTION = /(?:^|\n)\s*This spell costs \{X\} less to cast, where X is your devotion to (white|blue|black|red|green)\.?(?=\n|$)/i;
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
export function costLessB138B(game, player, def) {
  const m = String(def?.oracleText || '').replace(/\s*\([^()]*\)/g, '').match(COST_DEVOTION);
  if (!m || !game || !player) return 0;
  return Math.max(0, resolveAmount(game, player.playerId, { kind: 'devotion', color: COLOR_LETTER[m[1].toLowerCase()] }, {}));
}

// ---- whole-text readers ----
export function wholeB138B(text, compileFn, opts = {}) {
  const raw = clean(text);
  const sn = opts.sourceName ? raw.split(opts.sourceName).join('this creature') : raw;
  const s = sn;
  let m;
  // Drag to the Underworld: the cost line changes what the spell costs (casting.js), the rest of the spell is read on its own.
  if (/^this spell costs \{X\} less to cast, where X is your devotion to (?:white|blue|black|red|green)\.?\s*\n\s*\S/i.test(String(text).replace(/\s*\([^()]*\)/g, '').trim())) {
    const rest = String(text).trim().replace(/^[^\n]*\n/, '');
    const r = compileFn(rest, opts);
    return ok(r) ? r : null;
  }
  // Don & Leo, Problem Solvers: two optional targets, each exiled and returned (a flicker apiece).
  if ((m = s.match(/^exile up to one target (artifact|creature) you control and up to one target (artifact|creature) you control\. then return them to the battlefield under their owners' control\.?$/i)) && m[1].toLowerCase() !== m[2].toLowerCase()) {
    const a = compileFn(`Exile up to one target ${m[1]} you control, then return it to the battlefield under its owner's control.`, opts), b = compileFn(`Exile up to one target ${m[2]} you control, then return it to the battlefield under its owner's control.`, opts);
    const one = r => ok(r) && r.effects.length === 1 && r.effects[0].kind === 'flicker' && r.requirements.length === 1 && r.requirements[0].optional;
    if (!one(a) || !one(b)) return null;
    const bindA = a.requirements[0].bind, bindB = `${b.requirements[0].bind}b`;
    return { effects: [a.effects[0], { ...b.effects[0], bind: bindB }], requirements: [a.requirements[0], { ...b.requirements[0], bind: bindB }], unsupported: [], supported: true };
  }
  // Moment of Truth.
  if (/^look at the top three cards of your library\. put one of those cards into your hand, one into your graveyard, and one on the bottom of your library\.?$/i.test(s)) {
    const picks = [{ min: 1, max: 1, filter: '', to: 'hand' }, { min: 1, max: 1, filter: '', to: 'graveyard' }, { min: 1, max: 1, filter: '', to: 'bottom' }];
    return { effects: [{ kind: 'dig', bind: 'dig0', amount: 3, picks, rest: { to: 'bottom' } }], requirements: [{ kind: 'dig', bind: 'dig0', amount: 3, picks, rest: { to: 'bottom' }, label: 'the top three cards' }], unsupported: [], supported: true };
  }
  // Inverter of Truth.
  if (/^exile all cards from your library face down, then shuffle all cards from your graveyard into your library\.?$/i.test(s)) {
    const r = compileFn('Shuffle all cards from your graveyard into your library.', opts);
    if (!ok(r) || r.requirements.length) return null;
    return { effects: [{ kind: 'b138B-exile-library' }, ...r.effects], requirements: [], unsupported: [], supported: true };
  }
  // See Beyond.
  if (/^draw two cards, then shuffle a card from your hand into your library\.?$/i.test(s))
    return { effects: [{ kind: 'draw', scope: 'you', amount: 2 }, { kind: 'b138B-hand-shuffle-in', bind: 'handShuffle0' }], requirements: [{ kind: 'hand-card', bind: 'handShuffle0', filter: '', plusDraw: 2, label: 'a card to shuffle into your library' }], unsupported: [], supported: true };
  // Abeyance.
  if ((m = s.match(/^until end of turn, target player can't cast instant or sorcery spells, and that player can't activate abilities that aren't mana abilities\.?(?: (draw a card\.?))?$/i))) {
    const p = compileFn('Target player gains 1 life.', opts);
    if (!ok(p) || p.requirements.length !== 1 || p.requirements[0].kind !== 'player') return null;
    const bind = p.requirements[0].bind;
    const rest = m[1] ? compileFn('Draw a card.', opts) : null;
    if (m[1] && !ok(rest)) return null;
    return { effects: [{ kind: 'b138B-lock', bind }, ...(rest ? rest.effects : [])], requirements: p.requirements, unsupported: [], supported: true };
  }
  // Tainted Aether: the controller of the creature that entered (eventController), not the enchantment's controller.
  if (/^its controller sacrifices a creature or land of their choice\.?$/i.test(s))
    return { effects: [{ kind: 'b138B-sacrifice-event-controller', bind: 'sacChoice0', filter: 'creature or land' }], requirements: [{ kind: 'card-selection', bind: 'sacChoice0', scope: 'you', playerBind: 'eventController', filter: 'creature or land', amount: 1, label: 'Choose a creature or land to sacrifice' }], unsupported: [], supported: true };
  // Wilfred Mott.
  if (/^put a time counter on this creature\. then look at the top X cards of your library, where X is the number of time counters on this creature\. you may put a nonland permanent card with mana value 3 or less from among them onto the battlefield\. put the rest on the bottom of your library in a random order\.?$/i.test(s)) {
    const c = compileFn('Put a time counter on this creature.', opts);
    const d = compileFn('Look at the top X cards of your library, where X is the number of time counters on this creature. You may put a nonland permanent card with mana value 3 or less from among them onto the battlefield. Put the rest on the bottom of your library in a random order.', opts);
    if (!ok(c) || c.effects.length !== 1 || !ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'dig' || !d.effects[0].amountExpr) return null;
    const reqs = d.requirements.filter(q => !(q.kind === 'number' && q.bind === 'X')).map(q => q.kind === 'dig' ? { ...q, amountExpr: { kind: 'b138B-plus', of: q.amountExpr, n: 1 } } : q);
    return { effects: [...c.effects, ...d.effects], requirements: reqs, unsupported: [], supported: true };
  }
  // Rootwire Amalgam.
  if ((m = s.match(/^create an X\/X (colorless golem artifact creature token), where X is (three|twice) (?:times )?this creature's power\. it gains haste until end of turn\.?(?: activate only as a sorcery\.?)?$/i))) {
    const r = compileFn(`Create an X/X ${m[1]}, where X is this creature's power.`, opts);
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'b122B-token') return null;
    const n = /^three$/i.test(m[2]) ? 3 : 2;
    return { effects: [{ ...r.effects[0], amount: { kind: 'times', n, of: r.effects[0].amount } }, { ...r.effects[1], token: { ...r.effects[1].token, tempKeywords: ['haste'] } }], requirements: [], unsupported: [], supported: true };
  }
  // Aligned Hedron Network.
  if ((m = s.match(/^exile all (creatures with power \d+ or greater) until this (?:artifact|enchantment|permanent|creature) leaves the battlefield\.?$/i))) {
    const r = compileFn(`Exile all ${m[1]}.`, opts);
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'zone-each' || r.effects[0].to !== 'exile') return null;
    return { effects: [{ kind: 'b138B-exile-all-until', filter: r.effects[0].filter }], requirements: [], unsupported: [], supported: true };
  }
  // Quag Feast.
  if ((m = s.match(/^(choose target [a-z, ]+?)\. mill two cards, then destroy the chosen permanent if its mana value is less than or equal to the number of cards in your graveyard\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}. Mill two cards.`, opts);
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.length !== 2 || r.effects[1].kind !== 'mill') return null;
    return { effects: [...r.effects, { kind: 'b138B-destroy-if-mv-le-graveyard', bind: r.requirements[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Talus Paladin: each "you may" is its own yes/no question.
  if ((m = s.match(/^(?:you may )?have (allies) you control gain (lifelink) until end of turn, and you may put a \+1\/\+1 counter on this creature\.?$/i))) {
    const g = compileFn('Allies you control gain lifelink until end of turn.', opts);
    if (!ok(g) || g.effects.length !== 1 || g.effects[0].kind !== 'grant-keyword-each' || !/anysub:Ally$/.test(g.effects[0].filter)) return null;
    return { effects: [{ ...g.effects[0], optional: true, optionalBind: 'yn0' }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1, optional: true, optionalBind: 'yn1' }],
      requirements: [{ kind: 'yes-no', bind: 'yn0', label: 'Have Allies you control gain lifelink until end of turn?' }, { kind: 'yes-no', bind: 'yn1', label: 'Put a +1/+1 counter on this creature?' }], unsupported: [], supported: true };
  }
  // Nessian Wilds Ravager: "if tribute wasn't paid, you may have this creature fight another target creature" (the older readers had no "you may have ... fight").
  if (/^if tribute wasn't paid, you may have this creature fight another target creature\.?$/i.test(s)) {
    const r = compileFn("If tribute wasn't paid, this creature fights another target creature.", opts);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].test !== 'b49-tribute-unpaid' || r.effects[1].kind !== 'fight' || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], skip: 2 }, { kind: 'condition', test: 'chosen', bind: 'mayFight0', skip: 1, negate: false }, r.effects[1]], requirements: [{ kind: 'yes-no', bind: 'mayFight0', label: 'Have this creature fight another target creature?' }, ...r.requirements], unsupported: [], supported: true };
  }
  // Blight N (put N -1/-1 counters on a creature you control): "You may blight 2. If you do, <rest>" / "When you do, <rest>".
  if ((m = s.match(/^(you may )?blight (\d+)\. (?:if you do|when you do), (.+)$/i))) {
    const inner = compileFn(m[3], opts);
    if (!ok(inner)) return null;
    const may = !!m[1], n = Number(m[2]);
    const sel = { kind: 'card-selection', bind: 'blightSel0', scope: 'you', filter: 'creature', amount: 1, label: `a creature you control to put ${n === 1 ? 'a -1/-1 counter' : `${n} -1/-1 counters`} on (blight ${n})`, ...(may ? { onlyIf: { test: 'chosen', bind: 'mayBlight0' } } : {}) };
    return { effects: [...(may ? [{ kind: 'condition', test: 'chosen', bind: 'mayBlight0', skip: 2 + inner.effects.length }] : []), { kind: 'b138B-blight', bind: 'blightSel0', amount: n }, { kind: 'condition', test: 'done', skip: inner.effects.length }, ...inner.effects],
      requirements: [...(may ? [{ kind: 'yes-no', bind: 'mayBlight0', label: `Blight ${n}?` }] : []), sel, ...inner.requirements], unsupported: [], supported: true };
  }
  // Skull Storm: each opponent who has no creature to sacrifice (when the instruction starts) loses half their life, rounded up.
  if (/^each opponent sacrifices a creature of their choice\. each opponent who can't loses half their life, rounded up\.?$/i.test(s)) {
    const r = compileFn('Each opponent sacrifices a creature of their choice.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.effects[0].scope !== 'each-opponent') return null;
    return { effects: [{ kind: 'b138B-note-cant-sacrifice', filter: r.effects[0].filter }, r.effects[0], { kind: 'b138B-lose-half-cant' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Spiteful Repossession.
  if (/^(?:this spell|spiteful repossession) deals damage to each opponent who controls more lands than you equal to the difference\. then create a number of treasure tokens equal to the damage dealt this way\.?$/i.test(raw.replace(/^spiteful repossession/i, 'this spell')) || /^spiteful repossession deals damage to each opponent who controls more lands than you equal to the difference\. then create a number of treasure tokens equal to the damage dealt this way\.?$/i.test(raw)) {
    const t = compileFn('Create a Treasure token.', opts);
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token') return null;
    return { effects: [{ kind: 'b138B-land-difference-damage', sourceName: opts.sourceName || 'This spell', token: t.effects[0] }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

// ---- sequence reader: the sentences of a spell arrive one at a time when the spell has other abilities (Skull Storm) ----
export function compileSeqB138B(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = String(clauses[i] || '').trim(), b = String(clauses[i + 1] || '').trim();
  if (/^each opponent sacrifices a creature of their choice\.?$/i.test(a) && /^each opponent who can't loses half their life, rounded up\.?$/i.test(b) && !parts.some(p => (p.requirements || []).length)) {
    const r = wholeB138B(`${a.replace(/\.?$/, '.')} ${b.replace(/\.?$/, '.')}`, compileFn, { sourceName });
    if (r) return { part: { effects: r.effects, requirements: r.requirements, unsupported: [] }, consumed: 2 };
  }
  return null;
}

// ---- applying ----
export function applyB138B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = playerById(game, controllerId);
  switch (effect.kind) {
    case 'b138B-exile-library': {
      const ids = (me?.deck?.remainingLibrary || []).map(c => c.instanceId);
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${me?.displayName || 'You'} exile${ids.length === 1 ? 's' : ''} ${ids.length} card${ids.length === 1 ? '' : 's'} from their library face down.`);
      return true;
    }
    case 'b138B-hand-shuffle-in': {
      const id = bindings[effect.bind];
      if (!id) {
        if (me?.deck?.hand?.length) throw new Error('Choose a card from your hand to shuffle into your library.');
        notes.push('There is no card in hand to shuffle into the library.');
        return true;
      }
      if (!(me.deck.hand || []).some(c => c.instanceId === id)) throw new Error('The chosen card is no longer in your hand.');
      moveCard(game, id, 'library', { position: 'top', onEvent: emit });
      applyFx([{ kind: 'shuffle' }]);
      notes.push(`${me.displayName} shuffles a card from their hand into their library.`);
      return true;
    }
    case 'b138B-lock': {
      const pid = bindings[effect.bind];
      const p = playerById(game, pid);
      if (!p) { notes.push('The target player is gone.'); return true; }
      game.castLocks = [...(game.castLocks || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerIds: [pid], noncreature: false, onlyInstantSorcery: true, source: 'An effect' }];
      game.abilityLocks = [...(game.abilityLocks || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerIds: [pid] }];
      notes.push(`${p.displayName} can't cast instant or sorcery spells or activate abilities that aren't mana abilities this turn.`);
      return true;
    }
    case 'b138B-sacrifice-event-controller': {
      const pid = bindings.eventController || bindings.eventPlayer;
      const p = playerById(game, pid);
      if (!p) return true;
      const raw = bindings[effect.bind];
      const ids = Array.isArray(raw) ? raw : (raw?.[pid] || []);
      const legal = (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter));
      if (!legal.length) { notes.push(`${p.displayName} has nothing to sacrifice.`); return true; }
      const pick = ids.find(id => legal.some(c => c.instanceId === id)) || (legal.length === 1 ? legal[0].instanceId : null);
      if (!pick) throw new Error(`${p.displayName} must choose a creature or land to sacrifice.`);
      const d = definitionFor(game, locateCardInGame(game, pick).card);
      moveCard(game, pick, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${p.displayName} sacrifices ${d?.name || 'a permanent'}.`);
      return true;
    }
    case 'b138B-exile-all-until': {
      const src = locateCardInGame(game, bindings.sourceId);
      const ids = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter)).map(c => c.instanceId));
      let n = 0;
      for (const id of ids) {
        moveCard(game, id, 'exile', { onEvent: emit }); n++;
        if (src && src.zone === 'battlefield') src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
      }
      notes.push(`${n} creature${n === 1 ? ' is' : 's are'} exiled until this leaves the battlefield.`);
      return true;
    }
    case 'b138B-destroy-if-mv-le-graveyard': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The chosen permanent is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card);
      const mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)), gy = (me?.deck?.graveyard || []).length;
      if (mv > gy) { notes.push(`${d?.name || 'The permanent'} has mana value ${mv}, more than the ${gy} cards in the graveyard: it is not destroyed.`); return true; }
      applyFx([{ kind: 'destroy', bind: effect.bind }]);
      return true;
    }
    case 'b138B-blight': {
      const ids = [].concat(bindings[effect.bind] || []);
      const mine = (me?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || ''));
      if (!mine.length) { bindings.__notDone = true; notes.push('There is no creature to put -1/-1 counters on.'); return true; }
      const pick = ids.find(id => mine.some(c => c.instanceId === id)) || (mine.length === 1 ? mine[0].instanceId : null);
      if (!pick) throw new Error('Choose a creature you control to put -1/-1 counters on (blight).');
      applyFx([{ kind: 'counter', bind: '__blightB138', counter: '-1/-1', amount: effect.amount }], { __blightB138: pick });
      bindings.__notDone = false;
      return true;
    }
    case 'b138B-note-cant-sacrifice': {
      bindings.__cantSacB138 = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId && !(p.deck?.battlefield || []).some(c => cardMatchesFilter(game, c, effect.filter))).map(p => p.playerId);
      return true;
    }
    case 'b138B-lose-half-cant': {
      for (const pid of bindings.__cantSacB138 || []) {
        const p = playerById(game, pid);
        const n = Math.ceil(Math.max(0, Number(p?.life || 0)) / 2);
        if (p && n > 0) applyFx([{ kind: 'life', scope: 'you', playerId: pid, amount: n, deltaSign: -1 }]);
      }
      return true;
    }
    case 'b138B-land-difference-damage': {
      const lands = p => (p.deck?.battlefield || []).filter(c => /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).length;
      const mineLands = me ? lands(me) : 0;
      let total = 0;
      for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== controllerId)) {
        const diff = lands(p) - mineLands;
        if (diff <= 0) continue;
        bindings.damageDealt = 0;
        applyFx([{ kind: 'damage', amount: diff, bind: '__oppB138', sourceName: effect.sourceName }], { __oppB138: p.playerId });
        total += Number(bindings.damageDealt || 0);
      }
      if (total > 0) applyFx([{ ...effect.token, amount: total }]);
      else notes.push('No damage was dealt, so no Treasure tokens are created.');
      return true;
    }
    default: return false;
  }
}
