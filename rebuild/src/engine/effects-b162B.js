// Phase 15 batch 52 (agent B): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Jungle Wayfinder: "each player may search their library for a basic land card, reveal it, put it into their hand, then shuffle." (their-search toHand, ops.js asks each player)
//  - Sifa Grent: "goad up to two target creatures." (a multi-target pick; targets that left are skipped)
//  - Renounce the Guilds: "each player sacrifices a multicolored permanent of their choice."
//  - Shadows' Verdict: "exile all creatures and planeswalkers with mana value 3 or less from the battlefield and all creature and planeswalker cards with mana value 3 or less from all graveyards."
//  - Skullslither Worm: "each opponent discards a card. For each opponent who can't, put two +1/+1 counters on this creature." (opponents with an empty hand are counted before the discard)
//  - Ichorid: "if this card is in your graveyard, you may exile a black creature card other than this card from your graveyard. If you do, return this card to the battlefield."
//  - Sunken Hope: "that player returns a creature they control to its owner's hand." (that player chooses; the trigger's player)
//  - Urborg Justice: "target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn." (tokens count; the count is taken as it resolves)
//  - Mindstorm Crown: "draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, this artifact deals 1 damage to you." (the hand size is noted in the untap step: flow.js)
//  - Doomsday Specter: "look at that player's hand and choose a card from it. The player discards that card." (read as the reveal-hand pick wording)
//  - Memory Leak: "target opponent reveals their hand. You choose a nonland card from that player's graveyard or hand and exile it."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const front = d => String(d?.typeLine || '').split('\u2014')[0];
const isCreature = d => /\bCreature\b/.test(front(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const TYPES = ['creature', 'planeswalker', 'artifact', 'enchantment', 'land', 'battle'];
const typeList = s => { const w = String(s).toLowerCase().replace(/ cards?$/, '').split(/,? and |, /).map(x => x.trim().replace(/s$/, '')).filter(Boolean); return w.length && w.every(x => TYPES.includes(x)) ? w.sort() : null; };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB162B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const selfRx = `(?:this (?:creature|artifact|permanent)|${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())})`;

  // --- Jungle Wayfinder
  if (/^each player may search their library for a basic land card, reveal it, put it into their hand, then shuffle\.?$/i.test(s))
    return done([{ kind: 'their-search', each: true, filter: 'basic land', toHand: true, optional: true }]);

  // --- Sifa Grent
  if ((m = s.match(/^goad up to (two|three) target creatures\.?$/i))) {
    const n = NUM[m[1].toLowerCase()];
    const r = compileFn(`Exile up to ${m[1].toLowerCase()} target creatures.`, { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile-many' || r.requirements.length !== 1 || q.kind !== 'multi-target' || q.max !== n || q.min !== 0) return null;
    return done([{ kind: 'b162B-goad-many', bind: q.bind }], [{ ...q, label: `Choose up to ${n} creatures to goad` }]);
  }

  // --- Renounce the Guilds: each player sacrifices a multicolored permanent
  if ((m = s.match(/^each player sacrifices an? (multicolored|monocolored) permanent of their choice\.?$/i))) {
    const r = compileFn('Each player sacrifices a permanent of their choice.', { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.scope !== 'each-player' || e.amount !== 1 || !q || q.kind !== 'card-selection' || r.requirements.length !== 1) return null;
    const filter = `permanent|${/^multi/i.test(m[1]) ? 'b162b-multi' : 'b144b-mono'}`;
    return done([{ ...e, filter }], [{ ...q, filter, label: `Choose ${m[1].toLowerCase()} permanent to sacrifice` }]);
  }

  // --- Shadows' Verdict
  if ((m = s.match(/^exile all ([a-z, ]+?) with mana value (\d+) or less from the battlefield and all ([a-z, ]+? cards?) with mana value (\d+) or less from all graveyards\.?$/i))) {
    const a = typeList(m[1]), b = typeList(m[3]);
    if (!a || !b || a.join() !== b.join() || m[2] !== m[4]) return null;
    return done([{ kind: 'b162B-exile-mv', types: a, mv: Number(m[2]) }]);
  }

  // --- Skullslither Worm
  if ((m = s.match(/^each opponent discards a card\. for each opponent who can'?t, put (one|two|three|\d+) \+1\/\+1 counters? on (this creature|[^.]+)\.?$/i)) && new RegExp(`^${selfRx}$`, 'i').test(m[2])) {
    const d = compileFn('Each opponent discards a card.', { sourceName });
    const n = NUM[m[1].toLowerCase()] ?? Number(m[1]);
    const c = compileFn(`Put ${m[1]} +1/+1 counter${n === 1 ? '' : 's'} on this creature.`, { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'discard' || d.effects[0].scope !== 'each-opponent' || !ok(c) || c.requirements.length) return null;
    return done([{ kind: 'b162B-count-empty' }, ...d.effects, { kind: 'b162B-repeat', fx: c.effects }], d.requirements);
  }

  // --- Ichorid: the exile is a pick from the graveyard; if you do, this card returns
  if ((m = s.match(/^if this card is in your graveyard, you may exile an? ([a-z]+) creature card other than this card from your graveyard\. if you do, return this card to the battlefield\.?$/i))) {
    const col = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()];
    if (!col) return null;
    const bind = 'gyPickB162B';
    return done([{ kind: 'condition', test: 'b113-src-zone', zone: 'graveyard', skip: 1 }, { kind: 'b162B-exile-return', bind, color: col }],
      [{ kind: 'b162B-gy-pick', bind, color: col, label: `${m[1].toLowerCase()} creature card from your graveyard to exile` }]);
  }

  // --- Sunken Hope: the player named chooses their own creature to return
  if ((m = s.match(/^(that player|each player) returns an? (creature|artifact|land|enchantment) they control to its owner's hand\.?$/i))) {
    const each = /^each/i.test(m[1]);
    const r = compileFn(`${each ? 'Each player' : 'That player'} sacrifices a ${m[2].toLowerCase()} of their choice.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.amount !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'card-selection') return null;
    if (each ? e.scope !== 'each-player' : e.playerBind !== 'eventPlayer') return null;
    return done([{ kind: 'b162B-bounce-chosen', bind: e.bind, playerBind: each ? null : 'eventPlayer', filter: e.filter }], [{ ...r.requirements[0], label: `Choose ${m[2].toLowerCase()} to return to its owner's hand` }]);
  }

  // --- Urborg Justice
  if (/^target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn\.?$/i.test(s)) {
    const r = compileFn('Target opponent sacrifices a creature of their choice.', { sourceName });
    const e = r?.effects?.[0], q = (r?.requirements || []).find(x => x.kind === 'card-selection');
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || !e.playerBind || !q || r.requirements.length !== 2) return null;
    return done([{ kind: 'b162B-sac-ids', bind: e.bind, playerBind: e.playerBind }],
      r.requirements.map(x => (x === q ? { kind: 'b162B-sac-count', bind: e.bind, playerBind: e.playerBind, label: 'creatures to sacrifice' } : x)));
  }

  // --- Mindstorm Crown
  if ((m = s.match(/^draw a card if you had no cards in hand at the beginning of this turn\. if you had a card in hand, (this artifact|[^.]+?) deals (\d+) damage to you\.?$/i)) && new RegExp(`^${selfRx}$`, 'i').test(m[1])) {
    const d = compileFn(`${sourceName} deals ${m[2]} damage to you.`, { sourceName });
    if (!ok(d) || d.requirements.length || d.effects.length !== 1) return null;
    return done([{ kind: 'b162B-crown', fx: d.effects }]);
  }

  // --- Doomsday Specter: "look at" is the same pick as a revealed hand, seen by the chooser
  if (/^look at that player's hand and choose a card from it\. the player discards that card\.?$/i.test(s)) {
    const r = compileFn("That player reveals their hand. You choose a card from it. That player discards that card.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'hand-pick-move' || r.effects[0].playerBind !== 'eventPlayer' || r.effects[0].to !== 'graveyard') return null;
    return r;
  }

  // --- Memory Leak: the chosen nonland card is in that player's hand or graveyard
  if ((m = s.match(/^target opponent reveals their hand\. you choose a (nonland )?card from that player's graveyard or hand and exile it\.?$/i))) {
    const r = compileFn('Target opponent reveals their hand.', { sourceName });
    const p = (r?.requirements || []).find(x => x.kind === 'player');
    if (!ok(r) || !p || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b162B-exile-picked', bind: 'hgPickB162B' }], [...r.requirements, { kind: 'b162B-hg-pick', bind: 'hgPickB162B', playerBind: p.bind, nonland: !!m[1], label: `${m[1] ? 'nonland ' : ''}card from their graveyard or hand` }]);
  }
  return null;
}

/** Applies a b162B-* effect. Returns true if handled. */
export function applyB162B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b162B-')) return false;
  if (k === 'b162B-goad-many') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || !isCreature(definitionFor(game, hit.card))) continue;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` }];
      notes.push(`${nameOf(game, hit.card)} is goaded.`);
    }
    return true;
  }
  if (k === 'b162B-exile-mv') {
    let n = 0;
    const fits = c => { const d = definitionFor(game, c); return effect.types.some(t => front(d).toLowerCase().includes(t)) && mvOf(d) <= effect.mv; };
    for (const zone of ['battlefield', 'graveyard']) {
      for (const p of game.players || []) for (const c of [...(p.deck?.[zone] || [])]) {
        if (!fits(c)) continue;
        moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++;
      }
    }
    notes.push(`${n} card${n === 1 ? ' is' : 's are'} exiled.`);
    return true;
  }
  if (k === 'b162B-count-empty') {
    bindings.b162BEmpty = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId && !(p.deck?.hand || []).length).length;
    return true;
  }
  if (k === 'b162B-repeat') {
    const n = Number(bindings.b162BEmpty || 0);
    for (let i = 0; i < n; i++) run(effect.fx);
    if (!n) notes.push('Every opponent discarded, so no counters.');
    return true;
  }
  if (k === 'b162B-exile-return') {
    const id = bindings[effect.bind], me = playerOf(game, controllerId), src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    const hit = id && locateCardInGame(game, id);
    if (!hit || !src || src.zone !== 'graveyard' || hit.zone !== 'graveyard' || hit.player?.playerId !== controllerId || id === bindings.sourceId) { bindings.__notDone = true; notes.push('No card was exiled, so it does not return.'); return true; }
    const d = definitionFor(game, hit.card);
    if (!isCreature(d) || !(d?.colors || []).includes(effect.color)) { bindings.__notDone = true; return true; }
    moveCard(game, id, 'exile', { onEvent: emit });
    moveCard(game, src.card.instanceId, 'battlefield', { controllerId, onEvent: emit });
    bindings.__notDone = false;
    notes.push(`${me?.displayName || 'You'} exile${me ? 's' : ''} ${nameOf(game, hit.card)} and ${nameOf(game, src.card)} returns to the battlefield.`);
    return true;
  }
  if (k === 'b162B-bounce-chosen') {
    const raw = bindings[effect.bind] || [];
    const ids = Array.isArray(raw) ? raw.map(id => [effect.playerBind ? bindings[effect.playerBind] : null, id]) : Object.entries(raw).flatMap(([pid, list]) => [].concat(list).map(id => [pid, id]));
    for (const [pid, id] of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (pid && (hit.card.controllerId || hit.player?.playerId) !== pid)) continue;
      const n = nameOf(game, hit.card);
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${n} returns to its owner's hand.`);
    }
    return true;
  }
  if (k === 'b162B-sac-ids') {
    const p = playerOf(game, bindings[effect.playerBind]);
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!p || !hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== p.playerId) continue;
      const n = nameOf(game, hit.card);
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${p.displayName} sacrifices ${n}.`);
    }
    return true;
  }
  if (k === 'b162B-crown') {
    const snap = game.handAtTurnStartB162B;
    const had = snap && snap.turn === game.turnNumber && snap.sizes?.[controllerId] != null ? snap.sizes[controllerId] : (playerOf(game, controllerId)?.deck?.hand || []).length;
    if (had === 0) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    else run(effect.fx);
    return true;
  }
  if (k === 'b162B-exile-picked') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || (hit.zone !== 'hand' && hit.zone !== 'graveyard')) { notes.push('No card was chosen.'); return true; }
    const n = nameOf(game, hit.card);
    moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${n} is exiled.`);
    return true;
  }
  return false;
}

/** How many creature cards owned by `ownerId` went to the graveyard from the battlefield this turn (tokens count). */
export function diedOwnedB162B(game, ownerId) {
  const t = game.turnTally?.turn === Number(game.turnNumber || 0) ? game.turnTally : null;
  return (t?.died || []).filter(d => d.ownerId === ownerId && /\bCreature\b/i.test(String(d.typeLine || '').split('\u2014')[0])).length;
}

/** Questions asked as the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB162B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b162B-gy-pick') {
    const me = ctx?.player;
    const rows = (me?.deck?.graveyard || []).filter(c => c.instanceId !== bindings.sourceId && isCreature(util.defOf(game, c)) && (util.defOf(game, c)?.colors || []).includes(req.color)).map(c => util.cardOption(game, c, me, 'In your graveyard'));
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `You may choose a ${req.label}. If you do, ${ctx?.sourceName || 'this card'} returns to the battlefield.`, options: rows, allowNone: true, noneLabel: 'None' })) || null;
    return true;
  }
  if (req.kind === 'b162B-sac-count') {
    const p = playerOf(game, bindings[req.playerBind]), me = ctx?.player;
    const n = diedOwnedB162B(game, me?.playerId);
    const pool = p ? (p.deck?.battlefield || []).filter(c => isCreature(util.defOf(game, c))) : [];
    const need = Math.min(n, pool.length);
    bindings[req.bind] = need === 0 ? [] : need === pool.length ? pool.map(c => c.instanceId)
      : [].concat(ask(`${key}:${p.playerId}`, () => ({ ...base, playerId: p.playerId, cancellable: false, kind: 'choose-many', title: `${ctx?.sourceName || 'The spell'} — ${p.displayName}`, prompt: `${p.displayName}: choose ${need} creature${need === 1 ? '' : 's'} to sacrifice.`, options: pool.map(c => util.cardOption(game, c, p, 'Sacrifice this')), min: need, max: need })));
    return true;
  }
  if (req.kind === 'b162B-hg-pick') {
    const p = playerOf(game, bindings[req.playerBind]), me = ctx?.player;
    const fits = c => !req.nonland || !/\bLand\b/.test(front(util.defOf(game, c)));
    const rows = p ? [...(p.deck?.hand || []).filter(fits).map(c => util.cardOption(game, c, p, 'In their hand')), ...(p.deck?.graveyard || []).filter(fits).map(c => util.cardOption(game, c, p, 'In their graveyard'))] : [];
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, playerId: me?.playerId, cancellable: false, private: true, kind: 'choose-one', title, prompt: `Choose a ${req.label} to exile.`, options: rows })) || null;
    return true;
  }
  return false;
}
