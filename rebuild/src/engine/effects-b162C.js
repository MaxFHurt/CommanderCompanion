// Phase 15 batch 52 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Arashin Sovereign: "When this creature dies, you may put it on your choice of the top or bottom of its owner's library." (the CONTROLLER chooses)
//  - Check for Traps: "... Exile that card. If an instant card or a card with flash is exiled this way, they lose N life. Otherwise, you lose N life."
//  - Strongarm Tactics: "Each player discards a card. Then each player who didn't discard a creature card this way loses N life."
//  - Vengeful Villagers: "Choose target creature an opponent controls. Tap it, then you may sacrifice an artifact or creature. If you do, put a stun counter on the chosen creature."
//  - Minion of Leshrac: "this creature deals N damage to you unless you sacrifice a creature other than this creature. If this creature deals damage to you this way, tap it."
//  - Gideon's Triumph: "Target opponent sacrifices a creature of their choice that attacked or blocked this turn. If you control a Gideon planeswalker, that player sacrifices two of those creatures of their choice instead."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return /^this (?:creature|permanent|card)$/.test(x) || (!!n && (x === n || x === n.split(',')[0].trim())); };
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB162C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // ---- Arashin Sovereign: "(You may) put it on your choice of the top or bottom of its owner's library." (only meaningful for a card in the graveyard) ----
  if (/^(?:you may )?put it on your choice of the top or bottom of its owner's library[.]?$/i.test(s)) {
    return done([{ kind: 'b162C-self-library', choiceBind: 'tbB162C' }], [{ kind: 'b162C-top-bottom', bind: 'tbB162C', self: true, optional: true, label: 'it' }]);
  }

  // ---- Check for Traps: the exiled card decides who loses life ----
  if ((m = s.match(/^(target opponent reveals their hand[.] you choose a nonland card from it[.] exile that card[.]) if an instant card or a card with flash is exiled this way, they lose (\d+) life[.] otherwise, you lose (\d+) life[.]?$/i))) {
    const r = compileFn(m[1], { sourceName });
    const pick = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || pick.kind !== 'hand-pick-move' || pick.to !== 'exile' || pick.untilLeaves) return null;
    return done([...r.effects, { kind: 'b162C-trap-life', playerBind: pick.playerBind, cardsBind: pick.cardsBind, theirs: Number(m[2]), yours: Number(m[3]) }], r.requirements);
  }

  // ---- Strongarm Tactics: "Each player discards a card. Then each player who didn't discard a creature card this way loses N life." ----
  if ((m = s.match(/^(each player discards a card[.]) then each player who didn't discard a creature card this way loses (\d+) life[.]?$/i))) {
    const r = compileFn(m[1], { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'discard' || d.scope !== 'each-player' || d.amount !== 1 || !d.cardsBind) return null;
    return done([...r.effects, { kind: 'b162C-no-creature-discard', cardsBind: d.cardsBind, amount: Number(m[2]) }], r.requirements);
  }

  // ---- Vengeful Villagers: tap the chosen creature; if you sacrificed, it gets a stun counter ----
  if ((m = s.match(/^choose (target creature an opponent controls)[.] tap it, then you may sacrifice (an artifact or creature)[.] if you do, put a stun counter on the chosen creature[.]?$/i))) {
    const a = compileFn(`Tap ${m[1]}.`, { sourceName });
    const b = compileFn(`You may sacrifice ${m[2]}. If you do, put a stun counter on target creature.`, { sourceName });
    const tap = a?.effects?.[0];
    const stun = (b?.effects || []).find(e => e.kind === 'counter');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || tap.kind !== 'tap' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    if (!stun || stun.counter !== 'stun' || stun.amount !== 1 || b.effects.length !== 4) return null;
    const tr = b.requirements.filter(q => q.kind === 'target');
    if (tr.length !== 1 || tr[0].bind !== stun.bind) return null;
    const bind = a.requirements[0].bind;
    return done([...a.effects, ...b.effects.map(e => e === stun ? { ...e, bind } : e)], [...a.requirements, ...b.requirements.filter(q => q.kind !== 'target')]);
  }

  // ---- Minion of Leshrac: damage unless you sacrifice another creature; tap it if the damage was dealt ----
  if ((m = s.match(/^(.+?) deals (\d+) damage to you unless you sacrifice a creature other than (.+?)[.] if (.+?) deals damage to you this way, tap it[.]?$/i)) && isSelf(m[1], sourceName) && isSelf(m[3], sourceName) && isSelf(m[4], sourceName)) {
    return done([{ kind: 'b162C-sac-or-damage', amount: Number(m[2]), bind: 'sodB162C', sourceName }], [{ kind: 'b162C-sac-or-damage', bind: 'sodB162C', amount: Number(m[2]) }]);
  }

  // ---- Gideon's Triumph ----
  if (/^target opponent sacrifices a creature of their choice that attacked or blocked this turn[.] if you control a gideon planeswalker, that player sacrifices two of those creatures of their choice instead[.]?$/i.test(s)) {
    const r = compileFn('Target opponent sacrifices a creature of their choice.', { sourceName });
    const pq = (r?.requirements || []).find(q => q.kind === 'player');
    if (!ok(r) || !pq || r.effects[0]?.kind !== 'sacrifice-many') return null;
    return done([{ kind: 'b162C-sac-attacked', playerBind: pq.bind, bind: 'sacB162C' }], [pq, { kind: 'b162C-sac-attacked', bind: 'sacB162C', playerBind: pq.bind }]);
  }
  return null;
}

const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';

/** Applies a b162C effect. Returns true if handled. */
export function applyB162C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b162C-')) return false;
  if (k === 'b162C-self-library') {
    const pick = bindings[effect.choiceBind];
    const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (pick !== 'top' && pick !== 'bottom') { notes.push('It stays where it is.'); return true; }
    if (!hit || hit.zone !== 'graveyard') { notes.push('It is no longer in the graveyard.'); return true; }
    const nm = nameOf(game, hit.card);
    moveCard(game, hit.card.instanceId, 'library', { position: pick, onEvent: emitFx });
    notes.push(`${nm} is put on the ${pick} of its owner's library.`);
    return true;
  }
  if (k === 'b162C-trap-life') {
    const ids = [].concat(bindings[effect.cardsBind] || []);
    let flashy = false;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;   // it must have been exiled this way
      const d = definitionFor(game, hit.card);
      if (/\bInstant\b/.test(String(d?.typeLine || '').split('\u2014')[0]) || (d?.keywords || []).some(w => /^flash$/i.test(w)) || /(?:^|\n)\s*flash\b/i.test(d?.oracleText || '')) flashy = true;
    }
    if (flashy) { const pid = bindings[effect.playerBind]; if (pid) run([{ kind: 'life', playerId: pid, amount: effect.theirs, deltaSign: -1 }]); }
    else run([{ kind: 'life', scope: 'you', amount: effect.yours, deltaSign: -1 }]);
    return true;
  }
  if (k === 'b162C-no-creature-discard') {
    const raw = bindings[effect.cardsBind] || {};
    for (const p of (game.players || []).filter(q => !q.eliminated)) {
      const ids = [].concat(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw[p.playerId] || [] : []);
      const creature = ids.some(id => { const hit = locateCardInGame(game, id); return hit && /\bCreature\b/.test(typeOf(game, hit.card)); });
      if (!creature) run([{ kind: 'life', playerId: p.playerId, amount: effect.amount, deltaSign: -1 }]);
    }
    return true;
  }
  if (k === 'b162C-sac-or-damage') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (hit && hit.zone === 'battlefield' && hit.card.instanceId !== bindings.sourceId && (hit.card.controllerId || hit.player?.playerId) === controllerId) {
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
      notes.push(`${nameOf(game, hit.card)} is sacrificed.`);
      return true;
    }
    const me = playerOf(game, controllerId), before = Number(me?.life || 0);
    run([{ kind: 'damage', amount: effect.amount, toController: true, sourceName: effect.sourceName }]);
    if (Number(me?.life || 0) < before) {   // "If it deals damage to you this way, tap it"
      const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (src && src.zone === 'battlefield') { src.card.tapped = true; notes.push(`${nameOf(game, src.card)} becomes tapped.`); }
    }
    return true;
  }
  if (k === 'b162C-sac-attacked') {
    const p = playerOf(game, bindings[effect.playerBind]);
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (hit && hit.zone === 'battlefield' && p && (hit.card.controllerId || hit.player?.playerId) === p.playerId) {
        moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
        notes.push(`${p.displayName} sacrifices ${nameOf(game, hit.card)}.`);
      }
    }
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB162C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b162C-')) return false;
  const me = ctx?.player;
  const name = ctx?.sourceName || 'the spell';
  if (req.kind === 'b162C-top-bottom') {
    const id = bindings.sourceId, hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { bindings[req.bind] = null; return true; }
    const nm = nameOf(game, hit.card);
    const options = [{ id: 'top', label: "Top of its owner's library" }, { id: 'bottom', label: "Bottom of its owner's library" }, ...(req.optional ? [{ id: 'none', label: 'No' }] : [])];
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — ${nm}`, prompt: `${req.optional ? 'You may put' : 'Put'} ${nm} on your choice of the top or bottom of its owner's library.`, options }));
    bindings[req.bind] = pick === 'top' || pick === 'bottom' ? pick : null;
    return true;
  }
  if (req.kind === 'b162C-sac-or-damage') {
    const src = bindings.sourceId;
    const pool = (me?.deck?.battlefield || []).filter(c => c.instanceId !== src && /\bCreature\b/.test(typeOf(game, c)));
    bindings[req.bind] = null;
    if (!pool.length) return true;
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — sacrifice or take damage`, prompt: `Sacrifice a creature other than ${name}, or ${name} deals ${req.amount} damage to you.`,
      options: [...pool.map(c => util.cardOption(game, c, me, 'Sacrifice this')), { id: 'none', label: `Take ${req.amount} damage` }] }));
    bindings[req.bind] = pick && pick !== 'none' ? pick : null;
    return true;
  }
  if (req.kind === 'b162C-sac-attacked') {
    const q = playerOf(game, bindings[req.playerBind]);
    bindings[req.bind] = [];
    if (!q) return true;
    const gideon = (me?.deck?.battlefield || []).some(c => /\bPlaneswalker\b/.test(typeOf(game, c)) && /\bGideon\b/.test(String(definitionFor(game, c)?.typeLine || '')));
    const pool = (q.deck?.battlefield || []).filter(c => /\bCreature\b/.test(typeOf(game, c)) && (c.attackedTurn === game.turnNumber || c.blockedTurn === game.turnNumber));
    const n = Math.min(gideon ? 2 : 1, pool.length);
    if (!n) return true;
    if (pool.length === n) { bindings[req.bind] = pool.map(c => c.instanceId); return true; }
    const opt = c => util.cardOption(game, c, q, 'Attacked or blocked this turn');
    const ids = n === 1 ? [ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a creature that attacked or blocked this turn to sacrifice.', options: pool.map(opt) }))]
      : [].concat(ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: `Choose ${n} creatures that attacked or blocked this turn to sacrifice.`, options: pool.map(opt), min: n, max: n })) || []);
    bindings[req.bind] = ids.filter(Boolean);
    return true;
  }
  return false;
}
