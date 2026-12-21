// Phase 14 batch 61 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Cresting Mosasaurus: "If you cast it, return each non-Dinosaur creature to its owner's hand." (zone-each, creature|nonsub:<Type>)
//  - Aid from the Cowl: "If <intervening condition>, reveal the top card of your library. If it's a permanent card, you may put it onto the battlefield. Otherwise, …"
//    (the condition is put first, as an intervening if: a trigger whose condition fails is dropped before it asks anything)
//  - Starseer Mentor: "If <condition>, target opponent loses N life unless they sacrifice a nonland permanent of their choice or discard a card."
//    (the TARGET opponent picks: lose life / sacrifice / discard; b171A-unless-choice is asked of that player)
//  - Legate Lanius: "Each opponent sacrifices a tenth of the creatures they control of their choice, rounded up." (each of them picks that many)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const cap = x => x.replace(/^./, c => c.toUpperCase());
const DENOM = { half: 2, 'a third': 3, 'a quarter': 4, 'a tenth': 10 };

/** How many a fraction of n comes to ("half of 5, rounded up" = 3). */
export function fractionB171A(n, denom, up) { return up ? Math.ceil(n / denom) : Math.floor(n / denom); }
const creaturesOf = (game, p) => (p?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));

/** "If COND, BODY": COND must compile alone as an intervening condition; the condition goes first and skips the body. */
function guarded(cond, body, c) {
  const k = c(`If ${cond}, draw a card.`);
  if (!ok(k) || k.requirements.length || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || !k.effects[0].iv || k.effects[1].kind !== 'draw') return null;
  return done([{ ...k.effects[0], skip: body.effects.length }, ...body.effects], body.requirements);
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB171A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Cresting Mosasaurus ----
  if ((m = s.match(/^if you cast it, return each non-([A-Za-z]+) creature to its owner's hand\.?$/i))) {
    const probe = c('If you cast it, return each creature to its owner\'s hand.');
    if (!ok(probe) || probe.requirements.length || probe.effects.length !== 2 || probe.effects[0].test !== 'source-cast' || probe.effects[1].kind !== 'zone-each' || probe.effects[1].filter !== 'creature' || probe.effects[1].to !== 'hand' || probe.effects[1].scope !== 'all') return null;
    return done([probe.effects[0], { ...probe.effects[1], filter: `creature|nonsub:${m[1].toLowerCase()}` }]);
  }

  // ---- Aid from the Cowl ----
  if ((m = s.match(/^if (.+?), (reveal the top card of your library\. if it's a permanent card, you may put it onto the battlefield\. otherwise, you may put it on the bottom of your library)\.?$/i))) {
    const body = c(cap(m[2]) + '.');
    if (!ok(body) || body.effects.length !== 1 || body.effects[0].kind !== 'dig') return null;
    return guarded(m[1], body, c);
  }

  // ---- Starseer Mentor ----
  if ((m = s.match(/^if (.+?), target opponent loses (\d+) life unless they sacrifice a nonland permanent of their choice or discard a card\.?$/i))) {
    const probe = c('Target opponent loses 1 life.');
    if (!ok(probe) || probe.effects.length !== 1 || probe.requirements.length !== 1 || probe.requirements[0].kind !== 'player' || probe.requirements[0].scope !== 'opponent') return null;
    const pr = probe.requirements[0];
    const body = done([{ kind: 'b171A-unless-choice', bind: 'unlessB171A', playerBind: pr.bind, amount: Number(m[2]) }],
      [pr, { kind: 'b171A-unless-choice', bind: 'unlessB171A', playerBind: pr.bind, amount: Number(m[2]) }]);
    return guarded(m[1], body, c);
  }

  // ---- Legate Lanius ----
  if ((m = s.match(/^each (opponent|player) sacrifices (half|a third|a quarter|a tenth) of the creatures they control(?: of their choice)?, rounded (up|down)\.?$/i))) {
    const spec = { scope: m[1].toLowerCase() === 'player' ? 'all' : 'opponents', denom: DENOM[m[2].toLowerCase()], up: m[3].toLowerCase() === 'up' };
    return done([{ kind: 'b171A-sac-fraction', bind: 'sacFracB171A', ...spec }], [{ kind: 'b171A-sac-fraction', bind: 'sacFracB171A', ...spec }]);
  }
  return null;
}

const turnOrder = (game, controllerId, scope) => {
  const ps = game.players || [], at = Math.max(0, ps.findIndex(p => p.playerId === controllerId));
  return ps.map((_, i) => ps[(at + i) % ps.length]).filter(p => p && !p.eliminated && (scope === 'all' || p.playerId !== controllerId));
};

/** Apply: returns true when it handled the effect. */
export function applyB171A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b171A-')) return false;

  if (k === 'b171A-unless-choice') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) { notes.push('There is no opponent to choose.'); return true; }
    const a = (bindings[effect.bind] || {})[who.playerId] || { mode: 'life' };
    const bf = who.deck.battlefield || [];
    if (a.mode === 'sacrifice' && bf.some(c => c.instanceId === a.id && !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]))) {
      const n = definitionFor(game, bf.find(c => c.instanceId === a.id))?.name || 'a permanent';
      moveCard(game, a.id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${who.displayName} sacrifices ${n}.`);
    } else if (a.mode === 'discard' && who.deck.hand.some(c => c.instanceId === a.id)) {
      run([{ kind: 'discard', playerId: who.playerId, amount: 1, cardIds: [a.id] }]);
    } else {
      bindings.__b171Aw = who.playerId;
      run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b171Aw' }]);
      notes.push(`${who.displayName} loses ${effect.amount} life.`);
    }
    return true;
  }

  if (k === 'b171A-sac-fraction') {
    const raw = bindings[effect.bind] || {};
    for (const p of turnOrder(game, controllerId, effect.scope)) {
      const need = fractionB171A(creaturesOf(game, p).length, effect.denom, effect.up);
      const ids = [...new Set([].concat(raw[p.playerId] || []))];
      if (ids.length < need) throw new Error(`${p.displayName} must choose ${need} creature${need === 1 ? '' : 's'} to sacrifice.`);
      for (const id of ids.slice(0, need)) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player.playerId) !== p.playerId || !creaturesOf(game, p).some(x => x.instanceId === id)) throw new Error('A sacrifice choice is no longer legal.');
        const n = definitionFor(game, hit.card)?.name || 'a creature';
        moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${p.displayName} sacrifices ${n}.`);
      }
    }
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB171A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b171A-unless-choice' && req.kind !== 'b171A-sac-fraction') return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';

  if (req.kind === 'b171A-unless-choice') {
    const q = playerOf(game, bindings[req.playerBind]);
    if (!q) return true;
    const perms = (q.deck.battlefield || []).filter(c => !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
    const hand = q.deck.hand || [];
    const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
    if (perms.length) options.push({ id: 'sacrifice', label: 'Sacrifice a nonland permanent' });
    if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
    let mode = 'life', id = null;
    if (options.length > 1) mode = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you sacrifice a nonland permanent or discard a card.`, options }));
    if (mode === 'sacrifice') id = ask(`${key}:${q.playerId}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a nonland permanent to sacrifice.', options: perms.map(c => util.cardOption(game, c, q, 'Your battlefield')) }));
    else if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:${q.playerId}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard.', options: hand.map(c => util.cardOption(game, c, q, 'Your hand')) }));
    else mode = 'life';
    bindings[req.bind] = { [q.playerId]: { mode, id } };
    return true;
  }

  const out = {};
  for (const q of turnOrder(game, me?.playerId, req.scope)) {
    const mine = creaturesOf(game, q), need = fractionB171A(mine.length, req.denom, req.up), chosen = [];
    if (need >= mine.length) { out[q.playerId] = mine.map(c => c.instanceId); continue; }
    for (let i = 0; i < need; i++) {
      const left = mine.filter(c => !chosen.includes(c.instanceId));
      chosen.push(ask(`${key}:${q.playerId}:${i}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `Choose a creature to sacrifice (${i + 1} of ${need}).`, options: left.map(c => util.cardOption(game, c, q, 'Your battlefield')) })));
    }
    out[q.playerId] = chosen;
  }
  bindings[req.bind] = out;
  return true;
}
