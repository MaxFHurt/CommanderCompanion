// Phase 14 batch 66 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Allied Assault: "Up to two target creatures each get +X/+X until end of turn, where X is the number of creatures in your party."
//  - Vortex Elemental: "Put this creature and each creature blocking or blocked by it on top of their owners' libraries, then those players shuffle."
//  - Puca's Eye: "Draw a card, then choose a color. This artifact becomes the chosen color." (stays that color: the color replaces its own)
//  - Remorseless Punishment: "Target opponent loses 5 life unless that player discards two cards or sacrifices a creature or planeswalker of their choice. Repeat this process once."
//    (the target opponent answers both rounds before it resolves; the second round is offered only what is left after the first)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB176A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Allied Assault ----
  if (/^up to two target creatures each get \+x\/\+x until end of turn, where x is the number of creatures in your party$/i.test(s)) {
    const t = c('Up to two target creatures each get +2/+2 until end of turn.'), x = c('Target creature gets +X/+X until end of turn, where X is the number of creatures in your party.');
    if (!ok(t) || !ok(x) || t.effects.length !== 1 || t.effects[0].kind !== 'pump-many' || t.requirements.length !== 1 || t.requirements[0].kind !== 'multi-target' || t.requirements[0].max !== 2 || t.requirements[0].min !== 0) return null;
    if (x.effects.length !== 2 || x.effects[0].kind !== 'set-x' || x.effects[0].amount?.kind !== 'b101-party') return null;
    return done([x.effects[0], { kind: 'b176A-pump-many-x', bind: t.effects[0].bind }], t.requirements);
  }

  // ---- Vortex Elemental ----
  if (/^put this creature and each creature blocking or blocked by it on top of their owners' libraries, then those players shuffle$/i.test(s))
    return done([{ kind: 'b176A-vortex' }]);

  // ---- Puca's Eye ----
  if (/^draw a card, then choose a color\. this artifact becomes the chosen color$/i.test(s)) {
    const r = c('Draw a card, then choose a color.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'draw' || r.effects[1].kind !== 'choose-color' || r.requirements.length !== 1 || r.requirements[0].kind !== 'color') return null;
    return done([...r.effects, { kind: 'b176A-set-color', colorBind: r.effects[1].colorBind }], r.requirements);
  }

  // ---- Remorseless Punishment ----
  if ((m = s.match(/^target opponent loses (\d+) life unless that player discards two cards or sacrifices a creature or planeswalker of their choice\. repeat this process once$/i))) {
    const probe = c('Target opponent loses 1 life.');
    if (!ok(probe) || probe.effects.length !== 1 || probe.requirements.length !== 1 || probe.requirements[0].kind !== 'player' || probe.requirements[0].scope !== 'opponent') return null;
    const pr = probe.requirements[0], spec = { kind: 'b176A-punish', bind: 'punishB176A', playerBind: pr.bind, amount: Number(m[1]), rounds: 2 };
    return done([spec], [pr, spec]);
  }
  return null;
}

const combatantsOf = (game, srcId) => {
  const ids = new Set();
  for (const b of Object.values(game.combatState?.blocks || {})) for (const a of (b.assignments || [])) {
    if (a.attackerId === srcId) ids.add(a.blockerId);
    if (a.blockerId === srcId) ids.add(a.attackerId);
  }
  return [...ids];
};
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Apply: returns true when it handled the effect. */
export function applyB176A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b176A-')) return false;

  if (k === 'b176A-pump-many-x') {
    const x = Math.max(0, Math.floor(Number(bindings.X) || 0));
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: x, toughness: x, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'A creature'} gets +${x}/+${x} until end of turn.`);
    }
    return true;
  }

  if (k === 'b176A-vortex') {
    const src = locateCardInGame(game, bindings.sourceId);
    const ids = [...(src && src.zone === 'battlefield' ? [bindings.sourceId] : []), ...combatantsOf(game, bindings.sourceId)].filter((id, i, a) => a.indexOf(id) === i && locateCardInGame(game, id)?.zone === 'battlefield');
    if (!ids.length) { notes.push('Nothing is put on top of a library.'); return true; }
    const owners = new Set();
    for (const id of ids) {
      const hit = locateCardInGame(game, id), owner = hit.card.ownerId || hit.player?.playerId;
      const name = definitionFor(game, hit.card)?.name || 'A creature';
      moveCard(game, id, 'library', { position: 'top', onEvent: emit });
      if (!hit.card.token && owner) owners.add(owner);
      notes.push(`${name} is put on top of its owner's library.`);
    }
    for (const oid of owners) {
      const p = playerOf(game, oid);
      if (!p) continue;
      shuffle(p.deck.remainingLibrary);
      emit({ type: 'library-shuffled', playerId: oid, controllerId });
      notes.push(`${p.displayName} shuffles their library.`);
    }
    return true;
  }

  if (k === 'b176A-set-color') {
    const hit = locateCardInGame(game, bindings.sourceId), col = bindings[effect.colorBind];
    if (!hit || hit.zone !== 'battlefield' || !['W', 'U', 'B', 'R', 'G'].includes(col)) return true;
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: [col], expires: 'permanent' }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'} becomes ${({ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' })[col]}.`);
    return true;
  }

  if (k === 'b176A-punish') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) { notes.push('There is no opponent to choose.'); return true; }
    const rounds = (bindings[effect.bind] || {})[who.playerId] || [];
    for (let i = 0; i < effect.rounds; i++) {
      const a = rounds[i] || { mode: 'life' };
      const bf = who.deck.battlefield || [], hand = who.deck.hand || [];
      if (a.mode === 'sacrifice' && bf.some(c => c.instanceId === a.ids?.[0] && /\b(?:Creature|Planeswalker)\b/.test(typeOf(game, c)))) {
        const name = definitionFor(game, bf.find(c => c.instanceId === a.ids[0]))?.name || 'a permanent';
        moveCard(game, a.ids[0], 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${who.displayName} sacrifices ${name}.`);
      } else if (a.mode === 'discard' && a.ids?.length === 2 && a.ids.every(id => hand.some(c => c.instanceId === id))) {
        run([{ kind: 'discard', playerId: who.playerId, amount: 2, cardIds: a.ids }]);
      } else {
        bindings.__b176Aw = who.playerId;
        run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b176Aw' }]);
        notes.push(`${who.displayName} loses ${effect.amount} life.`);
      }
    }
    return true;
  }
  return false;
}

/** Questions asked before it resolves. */
export function gatherB176A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b176A-punish') return false;
  const q = playerOf(game, bindings[req.playerBind]), name = ctx?.sourceName || 'Effect';
  if (!q) return true;
  const out = [], usedHand = [], usedPerm = [];
  const row = c => ({ id: c.instanceId, label: definitionFor(game, c)?.name || 'Card', sub: definitionFor(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId });
  for (let i = 0; i < req.rounds; i++) {
    const perms = (q.deck.battlefield || []).filter(c => /\b(?:Creature|Planeswalker)\b/.test(typeOf(game, c)) && !usedPerm.includes(c.instanceId));
    const hand = (q.deck.hand || []).filter(c => !usedHand.includes(c.instanceId));
    const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
    if (perms.length) options.push({ id: 'sacrifice', label: 'Sacrifice a creature or planeswalker' });
    if (hand.length >= 2) options.push({ id: 'discard', label: 'Discard two cards' });
    let mode = 'life', ids = [];
    if (options.length > 1) mode = ask(`${key}:${q.playerId}:${i}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName} (${i + 1} of ${req.rounds})`, prompt: `${q.displayName}: you lose ${req.amount} life unless you discard two cards or sacrifice a creature or planeswalker.`, options }));
    if (mode === 'sacrifice') ids = [ask(`${key}:${q.playerId}:${i}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a creature or planeswalker to sacrifice.', options: perms.map(row) }))];
    else if (mode === 'discard') ids = [].concat(ask(`${key}:${q.playerId}:${i}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: 'Choose two cards to discard.', options: hand.map(row), min: 2, max: 2 })));
    else mode = 'life';
    if (mode === 'discard' && ids.length !== 2) { mode = 'life'; ids = []; }
    if (mode === 'sacrifice') usedPerm.push(...ids); else if (mode === 'discard') usedHand.push(...ids);
    out.push({ mode, ids });
  }
  bindings[req.bind] = { [q.playerId]: out };
  return true;
}
