// Phase 14 batch 63 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Umbilicus / Blood Clock: "that player may pay N life. If they don't, they return a permanent they control to its owner's hand." (and the "returns … unless they pay N life" wording)
//    (the player of the upkeep chooses: pay the life or return a permanent; b173A-pay-or-return is asked of the event player)
//  - Malfegor: "Discard your hand. Each opponent sacrifices a creature of their choice for each card discarded this way." (each opponent picks that many creatures)
//  - Sonic Shrieker: "…deals N damage to any target and…. If a player is dealt damage this way, they discard a card." (that player picks the card)
//  - Geometric Nexus: "Put a number of <kind> counters on <object> equal to <amount>." (read as "Put X … counters …, where X is …")
//  - Kaya, Ghost Assassin: "Exile SELF or up to one target creature. Return that card … at the beginning of your next upkeep. You lose N life."
//  - Kroxa and Kunoros: "Exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield." (the "you may" is asked by the engine)
//  - Ellie and Alan: "Discover X, where X is the mana value of the exiled card." (the card exiled as the cost)
//  - Majestic Myriarch: "This creature gains K until end of turn if you control a creature with K. The same is true for K2, K3, …" (one check per keyword)
//  - Goliath Hatchery: "If COND, choose a creature you control, then draw cards equal to its total toxic value."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const cap = x => x.replace(/^./, c => c.toUpperCase());
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|planeswalker)|test card)$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const controlledBy = (game, pid) => { const out = []; for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if ((c.controllerId || p.playerId) === pid) out.push(c); return out; };
const creaturesBy = (game, pid) => controlledBy(game, pid).filter(c => /\bCreature\b/.test(typeOf(game, c)));

/** "If COND, BODY": COND must compile alone as an intervening condition; the condition goes first and skips the body. */
function guarded(cond, body, c) {
  const k = c(`If ${cond}, draw a card.`);
  if (!ok(k) || k.requirements.length || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || !k.effects[0].iv || k.effects[1].kind !== 'draw') return null;
  return done([{ ...k.effects[0], skip: body.effects.length }, ...body.effects], body.requirements);
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB173A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Umbilicus / Blood Clock ----
  if ((m = s.match(/^that player may pay (\d+) life\. if they don't, they return a permanent they control to its owner's hand$/i)) ||
      (m = s.match(/^that player returns a permanent they control to its owner's hand unless they pay (\d+) life$/i))) {
    const rq = { kind: 'b173A-pay-or-return', bind: 'payReturnB173A', playerBind: 'eventPlayer', amount: Number(m[1]) };
    return done([{ ...rq }], [rq]);
  }

  // ---- Malfegor ----
  if (/^discard your hand\. each opponent sacrifices a creature of their choice for each card discarded this way$/i.test(s)) {
    const d = c('Discard your hand.');
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'discard-hand' || d.effects[0].scope !== 'you') return null;
    const rq = { kind: 'b173A-sac-n', bind: 'sacNB173A' };
    return done([d.effects[0], { ...rq, countBind: d.effects[0].countBind || 'thatMany' }], [rq]);
  }

  // ---- Sonic Shrieker ----
  if ((m = s.match(/^(.+?)\. if a player is dealt damage this way, they discard a card$/i))) {
    const a = c(m[1] + '.');
    const di = ok(a) ? a.effects.findIndex(e => e.kind === 'damage' && e.bind && !e.toController) : -1;
    if (di < 0 || a.effects.filter(e => e.kind === 'damage').length !== 1 || a.effects.some(e => e.kind === 'condition')) return null;
    const dmg = a.effects[di];
    const tr = a.requirements.find(r => r.bind === dmg.bind);
    if (!tr || tr.kind !== 'target' || !/^any target$/i.test(tr.scope)) return null;
    const rq = { kind: 'b173A-hand-pick', bind: 'handPickB173A', playerBind: dmg.bind };
    const fx = [...a.effects.slice(0, di + 1), { kind: 'b173A-discard-dealt', bind: rq.bind, targetBind: dmg.bind }, ...a.effects.slice(di + 1)];
    return done(fx, [...a.requirements, rq]);
  }

  // ---- Geometric Nexus: "put a number of <kind> counters on <object> equal to <amount>" ----
  if ((m = s.match(/^(put a number of .+? counters on .+?) equal to (.+)$/i))) {
    const r = c(`${m[1].replace(/^put a number of /i, 'Put X ')}, where X is ${m[2]}.`);
    if (ok(r) && r.effects.some(e => e.kind === 'counter' && e.amount === 'X') && !r.unsupported.length) return r;
    return null;
  }

  // ---- Kaya, Ghost Assassin ----
  if ((m = s.match(/^exile ([^.]+?) or up to one target creature\. (return that card to the battlefield under its owner's control at the beginning of your next upkeep)\. (you lose \d+ life)$/i)) && isSelf(m[1], sourceName)) {
    const r = c(`Exile up to one target creature. ${cap(m[2])}. ${cap(m[3])}.`);
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'exile' || !r.effects[0].optionalTarget || r.effects[1].kind !== 'delay' || r.effects[2].kind !== 'life' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b173A-exile-self-or', bind: r.effects[0].bind }, r.effects[1], r.effects[2]], r.requirements);
  }

  // ---- Kroxa and Kunoros ----
  if ((m = s.match(/^(?:you may )?exile (one|two|three|four|five|six|seven|eight|\d+) cards from your graveyard\. when you do, return target creature card from your graveyard to the battlefield$/i))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }[m[1].toLowerCase()];
    const rq = { kind: 'b173A-exile-then-return', bind: 'exRetB173A', amount: n };
    return done([{ ...rq }], [rq]);
  }

  // ---- Ellie and Alan: discover for the mana value of the card exiled as the cost ----
  if (/^discover x, where x is the mana value of the exiled card(?:\. activate only as a sorcery)?$/i.test(s))   // the timing is enforced by ops.js from the ability text
    return done([{ kind: 'b123B-discover', amount: { kind: 'b101-last-moved-stat', stat: 'mana value' } }]);

  // ---- Majestic Myriarch ----
  if ((m = s.match(/^(this creature|[A-Z][\w' -]*?) gains ([a-z ]+?) until end of turn if you control a creature with ([a-z ]+?)\. the same is true for (.+)$/i)) && isSelf(m[1], sourceName) && m[2].toLowerCase() === m[3].toLowerCase()) {
    const kws = [m[2].toLowerCase(), ...m[4].replace(/,? and /g, ',').split(',').map(x => x.trim().toLowerCase()).filter(Boolean)];
    if (kws.length < 2 || new Set(kws).size !== kws.length || !kws.every(k => /^(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance)$/.test(k))) return null;
    const out = [];
    for (const k of kws) {
      const r = c(`This creature gains ${k} until end of turn if you control a creature with ${k}.`);
      if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'grant-keyword' || r.effects[1].bind !== 'sourceId') return null;
      out.push(...r.effects);
    }
    return done(out);
  }

  // ---- Goliath Hatchery ----
  if ((m = s.match(/^if (.+?), choose a creature you control, then draw cards equal to its total toxic value$/i))) {
    const rq = { kind: 'b173A-pick-creature', bind: 'pickB173A' };
    return guarded(m[1], done([{ kind: 'b173A-draw-toxic', bind: rq.bind }], [rq]), c);
  }
  return null;
}

const toxicOf = def => [...String(def?.oracleText || '').matchAll(/\bToxic\s+(\d+)\b/ig)].reduce((n, x) => n + Number(x[1] || 0), 0);

/** Apply: returns true when it handled the effect. */
export function applyB173A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b173A-')) return false;

  if (k === 'b173A-pay-or-return') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) { notes.push('There is no player to choose.'); return true; }
    const a = (bindings[effect.bind] || {})[who.playerId] || { mode: 'none' };
    if (a.mode === 'pay' && Number(who.life || 0) >= effect.amount) {
      bindings.__b173Aw = who.playerId;
      run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b173Aw' }]);
      notes.push(`${who.displayName} pays ${effect.amount} life.`);
    } else if (a.mode === 'return' && controlledBy(game, who.playerId).some(c => c.instanceId === a.id)) {
      const n = definitionFor(game, locateCardInGame(game, a.id).card)?.name || 'a permanent';
      moveCard(game, a.id, 'hand', { onEvent: emit });
      notes.push(`${who.displayName} returns ${n} to its owner's hand.`);
    } else notes.push(`${who.displayName} has nothing to pay or return.`);
    return true;
  }

  if (k === 'b173A-sac-n') {
    const raw = bindings[effect.bind] || {}, count = Math.max(0, Number(bindings[effect.countBind] || 0));
    for (const p of (game.players || []).filter(x => x.playerId !== controllerId && !x.eliminated)) {
      const mine = creaturesBy(game, p.playerId), need = Math.min(count, mine.length);
      let ids = [...new Set([].concat(raw[p.playerId] || []))].filter(id => mine.some(c => c.instanceId === id)).slice(0, need);
      for (const c of mine) { if (ids.length >= need) break; if (!ids.includes(c.instanceId)) ids.push(c.instanceId); }   // the count grew after the choice was made: fill up in board order
      for (const id of ids) {
        const n = definitionFor(game, locateCardInGame(game, id).card)?.name || 'a creature';
        moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${p.displayName} sacrifices ${n}.`);
      }
    }
    return true;
  }

  if (k === 'b173A-discard-dealt') {
    const who = playerOf(game, bindings[effect.targetBind]);
    if (!who || !(Number(bindings.damageDealt || 0) > 0)) return true;   // a creature, or the damage was prevented
    const id = bindings[effect.bind];
    if (id && who.deck.hand.some(c => c.instanceId === id)) run([{ kind: 'discard', playerId: who.playerId, amount: 1, cardIds: [id] }]);
    else notes.push(`${who.displayName} has no card to discard.`);
    return true;
  }

  if (k === 'b173A-exile-self-or') {
    const target = [].concat(bindings[effect.bind] || []).filter(Boolean)[0];
    if (target) { run([{ kind: 'exile', bind: effect.bind }]); return true; }
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
    bindings.lastMoved = [bindings.sourceId];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is exiled.`);
    return true;
  }

  if (k === 'b173A-exile-then-return') {
    const a = bindings[effect.bind];
    const me = playerOf(game, controllerId);
    const gyIds = new Set((me?.deck?.graveyard || []).map(c => c.instanceId));
    if (!a || !a.target || !gyIds.has(a.target) || (a.exile || []).length !== effect.amount || !a.exile.every(id => gyIds.has(id) && id !== a.target)) { notes.push('There are not enough cards in the graveyard; nothing is exiled.'); bindings.__notDone = true; return true; }
    for (const id of a.exile) moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${me.displayName} exiles ${effect.amount} cards from their graveyard.`);
    bindings.__b173Ar = a.target;
    run([{ kind: 'return-from-graveyard', bind: '__b173Ar', to: 'battlefield', tapped: false }]);
    return true;
  }

  if (k === 'b173A-draw-toxic') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('No creature was chosen.'); return true; }
    const n = toxicOf(definitionFor(game, hit.card));
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} has total toxic value ${n}.`);
    if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB173A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!/^b173A-/.test(req.kind)) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const pick = (q, sub, prompt, cards, where, priv) => ask(`${key}:${q.playerId}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, ...(priv ? { private: true } : {}), kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt, options: cards.map(c => util.cardOption(game, c, q, where)) }));

  if (req.kind === 'b173A-pay-or-return') {
    const q = playerOf(game, bindings[req.playerBind]);
    if (!q) return true;
    const perms = controlledBy(game, q.playerId), canPay = Number(q.life || 0) >= req.amount;
    let mode = 'none', id = null;
    if (perms.length && canPay) mode = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: pay ${req.amount} life, or return a permanent you control to its owner's hand.`, options: [{ id: 'return', label: 'Return a permanent to its owner\'s hand' }, { id: 'pay', label: `Pay ${req.amount} life` }] }));
    else if (perms.length) mode = 'return';
    if (mode === 'return') id = perms.length === 1 ? perms[0].instanceId : pick(q, 'ret', 'Choose a permanent you control to return to its owner\'s hand.', perms, 'Your battlefield');
    bindings[req.bind] = { [q.playerId]: { mode, id } };
    return true;
  }

  if (req.kind === 'b173A-sac-n') {
    const count = (me?.deck?.hand || []).length, out = {};
    for (const q of (game.players || []).filter(x => x.playerId !== me?.playerId && !x.eliminated)) {
      const mine = creaturesBy(game, q.playerId), need = Math.min(count, mine.length), chosen = [];
      if (need >= mine.length) { out[q.playerId] = mine.map(c => c.instanceId); continue; }
      for (let i = 0; i < need; i++) chosen.push(pick(q, String(i), `Choose a creature to sacrifice (${i + 1} of ${need}).`, mine.filter(c => !chosen.includes(c.instanceId)), 'Your battlefield'));
      out[q.playerId] = chosen;
    }
    bindings[req.bind] = out;
    return true;
  }

  if (req.kind === 'b173A-exile-then-return') {
    const gyRows = me?.deck?.graveyard || [], creatures = gyRows.filter(c => /\bCreature\b/.test(typeOf(game, c)));
    if (gyRows.length < req.amount + 1 || !creatures.length) { bindings[req.bind] = null; return true; }   // cannot be done: the exile is skipped too
    const target = creatures.length === 1 && gyRows.length === req.amount + 1 ? creatures[0].instanceId : pick(me, 'ret', 'Choose a creature card in your graveyard to return to the battlefield.', creatures, 'Your graveyard');
    const rest = gyRows.filter(c => c.instanceId !== target);
    const exile = rest.length === req.amount ? rest.map(c => c.instanceId) : [].concat(ask(`${key}:${me.playerId}:exile`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-many', title: `${name} — exile from your graveyard`, prompt: `Choose ${req.amount} other cards in your graveyard to exile.`, min: req.amount, max: req.amount, options: rest.map(c => util.cardOption(game, c, me, 'Your graveyard')) })));
    bindings[req.bind] = { target, exile };
    return true;
  }

  if (req.kind === 'b173A-hand-pick') {
    const q = playerOf(game, bindings[req.playerBind]);   // only when the target is a player
    if (!q || !(q.deck.hand || []).length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = q.deck.hand.length === 1 ? q.deck.hand[0].instanceId : pick(q, 'disc', 'Choose a card to discard.', q.deck.hand, 'Your hand', true);
    return true;
  }

  if (req.kind === 'b173A-pick-creature') {
    const mine = creaturesBy(game, me?.playerId);
    if (!mine.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = mine.length === 1 ? mine[0].instanceId : pick(me, 'crt', 'Choose a creature you control.', mine, 'Your battlefield');
    return true;
  }
  return false;
}
