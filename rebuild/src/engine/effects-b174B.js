// Phase 14 batch 64 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Ruin Raider: "[If COND,] reveal the top card of your library and put that card into your hand. You lose life equal to the card's mana value."
//  - Ana Sanctuary: "If COND, target creature gets +1/+1 until end of turn. If COND2, that creature gets +5/+5 until end of turn instead."
//  - Tsagan: "Creatures you control get +N/+0 until end of turn for each creature you control with <keyword> [or <keyword>]."
//  - Needle Specter: "That player discards that many cards." (the damaged player picks; the count is the damage)
//  - Bloodhusk Ritualist: "Target opponent discards a card for each time it was kicked." (the opponent picks)
//  - Tragic Lesson: "Draw two cards. Then discard a card unless you return a land you control to its owner's hand."
//  - Mind Bomb: "Each player may discard up to three cards. SELF deals damage to each player equal to 3 minus the number of cards they discarded this way."
//  - Temporary Truce: "Each player may draw up to two cards. For each card less than two a player draws this way, that player gains 2 life."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const alive = game => (game.players || []).filter(p => !p.eliminated);
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const KEYWORDS = new Set(['flying', 'first strike', 'double strike', 'trample', 'vigilance', 'haste', 'deathtouch', 'lifelink', 'menace', 'reach', 'indestructible', 'hexproof']);
const mvOf = (game, c) => Math.max(0, Number((definitionFor(game, c) || {}).manaValue ?? (definitionFor(game, c) || {}).cmc ?? 0) || 0);

/** "If COND, BODY": COND must compile alone as an intervening condition; the condition goes first and skips the body. */
function guarded(cond, body, c) {
  const k = c(`If ${cond}, draw a card.`);
  if (!ok(k) || k.requirements.length || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || k.effects[1].kind !== 'draw') return null;
  return done([{ ...k.effects[0], skip: body.effects.length }, ...body.effects], body.requirements);
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB174B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Ruin Raider ----
  if ((m = s.match(/^(?:if (.+?), )?reveal the top card of your library and put that card into your hand\. you lose life equal to the card's mana value$/i))) {
    const body = done([{ kind: 'b174B-reveal-take-lose' }]);
    return m[1] ? guarded(m[1], body, c) : body;
  }

  // ---- Ana Sanctuary ----
  if ((m = s.match(/^if (.+?), (target creature gets \+(\d+)\/\+(\d+) until end of turn)\. (if .+?, that creature gets \+(\d+)\/\+(\d+) until end of turn instead)$/i))) {
    const inner = c(`${m[2]}. ${m[5].replace(/^if/, 'If')}.`);
    const e = inner.effects || [];
    if (!ok(inner) || e.length !== 4 || e[0].kind !== 'condition' || e[1].kind !== 'pump' || e[2].kind !== 'condition' || e[3].kind !== 'pump' || inner.requirements.length !== 1) return null;
    if (e[1].power !== Number(m[3]) || e[1].toughness !== Number(m[4]) || e[3].power !== Number(m[6]) || e[3].toughness !== Number(m[7])) return null;
    return guarded(m[1], done(e, inner.requirements), c);
  }

  // ---- Tsagan ----
  if ((m = s.match(/^creatures you control get \+(\d+)\/\+0 until end of turn for each creature you control with ([a-z ]+?)(?: or ([a-z ]+))?$/i))) {
    const kws = [m[2], m[3]].filter(Boolean).map(x => x.toLowerCase());
    if (!kws.length || !kws.every(k => KEYWORDS.has(k))) return null;
    return done([{ kind: 'b174B-pump-per-keyword', per: Number(m[1]), keywords: kws }]);
  }

  // ---- Needle Specter ----
  if (/^that player discards that many cards$/i.test(s)) {
    const rq = { kind: 'b174B-discard-many', bind: 'discB174B', playerBind: 'eventPlayer', amountBind: 'eventAmount' };
    return done([{ ...rq }], [rq]);
  }

  // ---- Bloodhusk Ritualist ----
  if (/^target opponent discards a card for each time (?:it|this creature) was kicked$/i.test(s)) {
    const r = c('Target opponent discards a card.');
    const pr = (r.requirements || []).find(q => q.kind === 'player');
    if (!ok(r) || !pr) return null;
    const rq = { kind: 'b174B-discard-many', bind: 'discB174B', playerBind: pr.bind, amountKicks: true };
    return done([{ ...rq }], [pr, rq]);
  }

  // ---- Tragic Lesson ----
  if ((m = s.match(/^draw (a|one|two|three) cards?\. then discard a card unless you return a land you control to its owner's hand$/i))) {
    const n = NUM[m[1].toLowerCase()];
    const rq = { kind: 'b174B-discard-or-return', bind: 'lessonB174B', draw: n };
    return done([{ kind: 'draw', scope: 'you', amount: n }, { ...rq }], [rq]);
  }

  // ---- Mind Bomb ----
  if ((m = s.match(/^each player may discard up to (one|two|three|four|five) cards\. (?:this spell|this card|test card|[^.]+?) deals damage to each player equal to (\d+|one|two|three|four|five) minus the number of cards they discarded this way$/i))) {
    const up = NUM[m[1].toLowerCase()], base = /^\d+$/.test(m[2]) ? Number(m[2]) : NUM[m[2].toLowerCase()];
    if (up !== base) return null;
    const rq = { kind: 'b174B-each-discard', bind: 'eachDiscB174B', max: up };
    return done([{ ...rq, sourceName }], [rq]);
  }

  // ---- Temporary Truce ----
  if ((m = s.match(/^each player may draw up to (one|two|three) cards\. for each card less than (one|two|three|\d+) a player draws this way, that player gains (\d+) life$/i))) {
    const up = NUM[m[1].toLowerCase()], base = /^\d+$/.test(m[2]) ? Number(m[2]) : NUM[m[2].toLowerCase()];
    if (up !== base) return null;
    const rq = { kind: 'b174B-each-draw', bind: 'eachDrawB174B', max: up, life: Number(m[3]) };
    return done([{ ...rq }], [rq]);
  }
  return null;
}

/** Effect hook (effects.js applyEffectsUnsafe): true when handled. */
export function applyB174B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b174B-')) return false;

  if (k === 'b174B-reveal-take-lose') {
    const me = playerOf(game, controllerId);
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('There is no card to reveal.'); return true; }
    const n = definitionFor(game, top)?.name || 'a card', mv = mvOf(game, top);
    moveCard(game, top.instanceId, 'hand', { onEvent: emit });
    notes.push(`${me.displayName} reveals ${n} and puts it into their hand.`);
    if (mv > 0) run([{ kind: 'life', scope: 'you', amount: mv, deltaSign: -1 }]);
    return true;
  }

  if (k === 'b174B-pump-per-keyword') {
    let count = 0;
    for (const card of playerOf(game, controllerId)?.deck?.battlefield || []) {
      if ((card.controllerId || controllerId) !== controllerId || !/\bCreature\b/.test(typeOf(game, card))) continue;
      const def = definitionFor(game, card);
      if (effect.keywords.some(kw => cardHasKeyword(card, def, kw, game))) count++;
    }
    for (const p of game.players || []) for (const card of p.deck?.battlefield || []) {   // creatures I control that sit in another player's list (stolen)
      if (p.playerId === controllerId || card.controllerId !== controllerId || !/\bCreature\b/.test(typeOf(game, card))) continue;
      if (effect.keywords.some(kw => cardHasKeyword(card, definitionFor(game, card), kw, game))) count++;
    }
    if (count > 0) run([{ kind: 'pump-each', scope: 'you', filter: 'creature', power: effect.per * count, toughness: 0, expires: 'cleanup' }]);
    notes.push(`${count} creature${count === 1 ? '' : 's'} with ${effect.keywords.join(' or ')}.`);
    return true;
  }

  if (k === 'b174B-discard-many') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) { notes.push('There is no player to discard.'); return true; }
    const ids = [].concat(bindings[effect.bind] || []).filter(id => who.deck.hand.some(c => c.instanceId === id));
    if (ids.length) run([{ kind: 'discard', playerId: who.playerId, amount: ids.length, cardIds: ids }]);
    else notes.push(`${who.displayName} has no card to discard.`);
    return true;
  }

  if (k === 'b174B-discard-or-return') {
    const a = bindings[effect.bind] || { mode: 'none' };
    const me = playerOf(game, controllerId);
    if (a.mode === 'return' && locateCardInGame(game, a.id)?.zone === 'battlefield') {
      moveCard(game, a.id, 'hand', { onEvent: emit });
      notes.push(`${me.displayName} returns a land to its owner's hand.`);
    } else if (a.mode === 'discard' && me.deck.hand.some(c => c.instanceId === a.id)) run([{ kind: 'discard', playerId: me.playerId, amount: 1, cardIds: [a.id] }]);
    else if (a.mode === 'discard' && me.deck.hand.length) run([{ kind: 'discard', playerId: me.playerId, amount: 1, cardIds: [me.deck.hand[me.deck.hand.length - 1].instanceId] }]);
    else notes.push(`${me.displayName} has nothing to discard or return.`);
    return true;
  }

  if (k === 'b174B-each-discard') {
    const raw = bindings[effect.bind] || {};
    for (const p of alive(game)) {
      const ids = [...new Set([].concat(raw[p.playerId] || []))].filter(id => p.deck.hand.some(c => c.instanceId === id)).slice(0, effect.max);
      if (ids.length) run([{ kind: 'discard', playerId: p.playerId, amount: ids.length, cardIds: ids }]);
      const dmg = Math.max(0, effect.max - ids.length);
      if (dmg > 0) { bindings.__b174Bp = p.playerId; run([{ kind: 'damage', amount: dmg, bind: '__b174Bp', sourceName: effect.sourceName }]); }
    }
    return true;
  }

  if (k === 'b174B-each-draw') {
    const raw = bindings[effect.bind] || {};
    for (const p of alive(game)) {
      const n = Math.max(0, Math.min(effect.max, Number(raw[p.playerId] || 0)));
      if (n > 0) { bindings.__b174Bp = p.playerId; run([{ kind: 'draw', scope: 'target', playerId: p.playerId, amount: n }]); }
      const less = effect.max - n;
      if (less > 0) { bindings.__b174Bp = p.playerId; run([{ kind: 'life', scope: 'you', amount: less * effect.life, forPlayerBind: '__b174Bp' }]); }
    }
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB174B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!/^b174B-/.test(req.kind)) return false;
  const name = ctx?.sourceName || 'Effect', me = ctx?.player;
  const many = (q, sub, prompt, cards, where, min, max) => [].concat(ask(`${key}:${q.playerId}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt, min, max, options: cards.map(c => util.cardOption(game, c, q, where)) })));

  if (req.kind === 'b174B-discard-many') {
    const q = playerOf(game, bindings[req.playerBind]);
    let amount = req.amountKicks ? Number(locateCardInGame(game, bindings.sourceId)?.card?.kickCount ?? 0) : Number(bindings[req.amountBind] || 0);
    if (!q || !(amount > 0)) { bindings[req.bind] = []; return true; }
    const hand = q.deck.hand || [], need = Math.min(amount, hand.length);
    bindings[req.bind] = need === 0 ? [] : need === hand.length ? hand.map(c => c.instanceId)
      : many(q, 'disc', `Choose ${need} card${need === 1 ? '' : 's'} to discard.`, hand, 'Your hand', need, need);
    return true;
  }

  if (req.kind === 'b174B-discard-or-return') {
    const q = me;
    if (!q) return true;
    const lands = (q.deck.battlefield || []).filter(c => (c.controllerId || q.playerId) === q.playerId && /\bLand\b/.test(typeOf(game, c)));
    const coming = (q.deck.remainingLibrary || []).slice(0, req.draw || 0), hand = [...(q.deck.hand || []), ...coming];
    let mode = 'none', id = null;
    if (lands.length && hand.length) mode = ask(`${key}:mode`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Return a land you control to its owner\'s hand, or discard a card.', options: [{ id: 'return', label: 'Return a land to its owner\'s hand' }, { id: 'discard', label: 'Discard a card' }] }));
    else if (lands.length) mode = 'return';
    else if (hand.length) mode = 'discard';
    if (mode === 'return') id = lands.length === 1 ? lands[0].instanceId : ask(`${key}:land`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a land you control to return to its owner\'s hand.', options: lands.map(c => util.cardOption(game, c, q, 'Your battlefield')) }));
    if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:card`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard (including the cards you are about to draw).', options: hand.map(c => util.cardOption(game, c, q, coming.includes(c) ? 'You draw this' : 'Your hand')) }));
    bindings[req.bind] = { mode, id };
    return true;
  }

  if (req.kind === 'b174B-each-discard') {
    const out = {};
    for (const q of alive(game)) {
      const hand = q.deck.hand || [], max = Math.min(req.max, hand.length);
      out[q.playerId] = max === 0 ? [] : many(q, 'disc', `Choose up to ${max} card${max === 1 ? '' : 's'} to discard (you may choose none).`, hand, 'Your hand', 0, max);
    }
    bindings[req.bind] = out;
    return true;
  }

  if (req.kind === 'b174B-each-draw') {
    const out = {};
    for (const q of alive(game)) {
      const opts = []; for (let i = 0; i <= req.max; i++) opts.push({ id: String(i), label: i === 0 ? 'Draw no cards' : `Draw ${i} card${i === 1 ? '' : 's'}` });
      out[q.playerId] = Number(ask(`${key}:${q.playerId}:n`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `How many cards do you draw (up to ${req.max})? You gain ${req.life} life for each card less than ${req.max}.`, options: opts })) || 0);
    }
    bindings[req.bind] = out;
    return true;
  }
  return false;
}
