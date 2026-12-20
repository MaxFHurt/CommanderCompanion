// Phase 15 batch 47 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Fight to the Death: "Destroy all blocking creatures and all blocked creatures." (read from the combat state)
//  - Showstopping Surprise: "Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature."
//  - Sporogenic Infection: "target player sacrifices a creature of their choice other than enchanted creature." (that player picks, the enchanted creature is not offered)
//  - Labyrinth Raptor: "defending player sacrifices a creature of their choice that's blocking it." (the defender picks among the blockers of that attacker)
//  - Nicol Bolas, the Deceiver: "Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card." (each opponent chooses)
//  - Izoni: "you may collect evidence 4. If you do, create two 2/1 … Spider tokens …" (exile cards from your graveyard with total mana value 4 or more)
//  - Pia Nalaar: "you may pay one or more {E}. If you do, create an X/X … Vehicle token …, where X is the amount of {E} paid this way."
//  - Donatello, Mutant Mechanic: "if it had counters on it, put those counters on up to one target artifact or creature you control." (counters it had, last known)
//  - Ghired, Conclave Exile: "Populate. The token enters tapped and attacking."
//  - Unexpected Request: "… You may attach an Equipment you control to that creature. If you do, unattach it at the beginning of the next end step."
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const typeLineOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const isCreatureCard = (game, c) => /\bCreature\b/.test(typeLineOf(game, c));
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const cap = x => x.replace(/^./, c => c.toUpperCase());

/** Whole-text reader: returns a compiled result or null. */
export function wholeB157B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Fight to the Death
  if (/^destroy all blocking creatures and all blocked creatures\.?$/i.test(s)) return done([{ kind: 'b157B-destroy-combat' }]);
  // --- Showstopping Surprise: the face-down creature is turned up (free) before it deals damage
  if ((m = s.match(/^(choose target creature you control\.) turn it face up if it'?s face down\. then (it deals damage equal to its power to each other creature\.?)$/i))) {
    const r = compileFn(`${cap(m[1])} ${cap(m[2])}`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !/^target creature you control$/i.test(r.requirements[0].scope || '')) return null;
    const dmg = r.effects.findIndex(e => e.kind === 'b115A-power-each' && e.bind === r.requirements[0].bind);
    if (dmg < 0 || r.effects.length !== dmg + 1) return null;
    return done([...r.effects.slice(0, dmg), { kind: 'b157B-turn-face-up', bind: r.requirements[0].bind }, ...r.effects.slice(dmg)], r.requirements);
  }
  // --- Labyrinth Raptor
  if (/^defending player sacrifices a creature of their choice that'?s blocking it\.?$/i.test(s))
    return done([{ kind: 'b157B-sacrifice-chosen', bind: 'sacB157B' }], [{ kind: 'b157B-sac-choice', bind: 'sacB157B', from: 'blocking-it' }]);
  // --- Sporogenic Infection
  if (/^target player sacrifices a creature of their choice other than enchanted creature\.?$/i.test(s))
    return done([{ kind: 'b157B-sacrifice-chosen', bind: 'sacB157B' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'b157B-sac-choice', bind: 'sacB157B', from: 'not-enchanted', playerBind: 'player0' }]);
  // --- Nicol Bolas, the Deceiver
  if ((m = s.match(/^each opponent loses (\d+) life unless that player sacrifices a nonland permanent of their choice or discards a card\.?$/i)))
    return done([{ kind: 'b157B-opp-unless', bind: 'unlessB157B', amount: Number(m[1]) }], [{ kind: 'b157B-opp-unless-choice', bind: 'unlessB157B', amount: Number(m[1]) }]);
  // --- Izoni: collect evidence N. If you do, <effects>
  if ((m = s.match(/^(?:you may )?collect evidence (\d+)\. if you do, (.+)$/i))) {
    const r = compileFn(cap(m[2]), { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.some(e => e.kind === 'condition')) return null;
    return done([{ kind: 'b157B-collect-evidence', bind: 'evidenceB157B' }, { kind: 'condition', test: 'done', skip: r.effects.length }, ...r.effects],
      [{ kind: 'b157B-evidence-choice', bind: 'evidenceB157B', amount: Number(m[1]) }]);
  }
  // --- Pia Nalaar: pay one or more {E}, then a token as big as the energy paid
  if ((m = s.match(/^(?:you may )?pay one or more \{E\}\. if you do, (create an? X\/X [^.]*?), where X is the amount of \{E\} paid this way\.?$/i))) {
    const r = compileFn(cap(m[1]).replace(/X\/X/, '1/1'), { sourceName });
    const tok = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || tok.kind !== 'create-token' || tok.amount !== 1 || r.requirements.length) return null;
    return done([{ kind: 'b157B-energy-token', bind: 'energyB157B', token: tok }], [{ kind: 'b157B-energy-choice', bind: 'energyB157B' }]);
  }
  // --- Ghired: populate, the new token enters tapped and attacking
  if (/^populate\. the token enters tapped and attacking\.?$/i.test(s)) {
    const r = compileFn('Populate.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'copy-of' || r.requirements.length !== 1) return null;
    return done([{ ...e, tapped: true }, { kind: 'b150B-attack-last' }], r.requirements);
  }
  // --- Donatello: the counters the artifact had when it was put into the graveyard
  if (/^if it had counters on it, put those counters on up to one target artifact or creature you control\.?$/i.test(s)) {
    const r = compileFn('Put a +1/+1 counter on up to one target artifact or creature you control.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.effects[0].kind !== 'counter') return null;
    const bind = 'target0';
    return done([{ kind: 'condition', test: 'b132B-had-counters', skip: 1 }, { kind: 'b132B-move-its-counters', bind }], r.requirements.map(q => ({ ...q, bind })));
  }
  // --- Unexpected Request: the head is read as usual; the Equipment is attached, and unattached at the next end step
  if ((m = s.match(/^(.+?\.) you may attach an equipment you control to that creature\. if you do, unattach it at the beginning of the next end step\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    const g = r?.effects?.[0];
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !g || g.kind !== 'gain-control' || g.bind !== r.requirements[0].bind) return null;
    return done([...r.effects, { kind: 'b157B-attach-unattach', hostBind: g.bind, eqBind: 'eqB157B' }],
      [...r.requirements, { kind: 'choose-permanent', bind: 'eqB157B', scope: 'equipment you control', label: 'an Equipment you control to attach to that creature (or none)', optional: true }]);
  }
  return null;
}

/** Trigger wordings (triggers.js calls this first). Returns undefined when the text is not one of ours. */
export function triggerMatchB157B(game, row, t, event) {
  // Donatello, Mutant Mechanic: an artifact you control goes from the battlefield to a graveyard (tokens too; the event carries its last counters)
  if (/^Whenever an artifact you control is put into a graveyard from the battlefield$/i.test(t))
    return event.type === 'leaves-battlefield' && event.destination === 'graveyard' && event.controllerId === row.player.playerId && /\bArtifact\b/.test(String(event.typeLine || ''));
  return undefined;
}

const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };

/** Applies a b157B-* effect. Returns true if handled. */
export function applyB157B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b157B-')) return false;
  const players = game.players || [];
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const pname = id => players.find(p => p.playerId === id)?.displayName || 'A player';
  if (k === 'b157B-destroy-combat') {
    // every creature that is blocking and every attacking creature that is blocked, at once
    const ids = new Set();
    for (const b of Object.values(game.combatState?.blocks || {})) for (const a of b?.assignments || []) { ids.add(a.attackerId); ids.add(a.blockerId); }
    let n = 0;
    for (const id of ids) {
      const h = onField(game, id);
      if (!h || !isCreatureCard(game, h.card)) continue;
      bindings.__b157Bd = id; n++;
      notes.push(...(run([{ kind: 'destroy', bind: '__b157Bd' }]) || []));
    }
    if (!n) notes.push('There are no blocking or blocked creatures.');
    return true;
  }
  if (k === 'b157B-turn-face-up') {
    const h = onField(game, bindings[effect.bind]);
    if (!h || !h.card.realDefinitionId) { notes.push('It is not face down.'); return true; }
    const card = h.card;
    card.definitionId = card.realDefinitionId; delete card.realDefinitionId; delete card.faceDownKind;
    if (card.castFlags?.megamorph) { card.counters = card.counters || {}; card.counters['+1/+1'] = Number(card.counters['+1/+1'] || 0) + 1; }
    delete card.castFlags;
    emit({ type: 'turned-face-up', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: card.controllerId || h.player?.playerId });
    notes.push(`${nm(card)} is turned face up.`);
    return true;
  }
  if (k === 'b157B-sacrifice-chosen') {
    const id = bindings[effect.bind];
    const h = onField(game, id);
    if (!id || !h) { notes.push('No creature was sacrificed.'); bindings.__notDone = true; return true; }
    bindings.__notDone = false;
    const name = nm(h.card), who = h.card.controllerId || h.player?.playerId;
    moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
    notes.push(`${pname(who)} sacrifices ${name}.`);
    return true;
  }
  if (k === 'b157B-opp-unless') {
    const answers = bindings[effect.bind] || {};
    for (const p of players) {
      if (p.playerId === controllerId || p.eliminated || !(p.playerId in answers)) continue;
      const a = answers[p.playerId] || {};
      if (a.mode === 'sacrifice' && onField(game, a.id)) {
        bindings.__b157Bs = a.id; notes.push(`${p.displayName} sacrifices ${nm(onField(game, a.id).card)}.`);
        moveCard(game, a.id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      } else if (a.mode === 'discard' && p.deck.hand.some(c => c.instanceId === a.id)) {
        run([{ kind: 'discard', playerId: p.playerId, amount: 1, cardIds: [a.id] }]);
      } else {
        bindings.__b157Bw = p.playerId;
        run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b157Bw' }]);
        notes.push(`${p.displayName} loses ${effect.amount} life.`);
      }
    }
    return true;
  }
  if (k === 'b157B-collect-evidence') {
    const ids = [].concat(bindings[effect.bind] || []);
    const me = players.find(p => p.playerId === controllerId);
    if (!ids.length || !me) { bindings.__notDone = true; notes.push('Evidence was not collected.'); return true; }
    const have = ids.filter(id => (me.deck.graveyard || []).some(c => c.instanceId === id));
    if (have.length !== ids.length) { bindings.__notDone = true; notes.push('Evidence was not collected.'); return true; }
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    bindings.__notDone = false;
    notes.push(`${me.displayName} collects evidence (exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from their graveyard).`);
    return true;
  }
  if (k === 'b157B-energy-token') {
    const n = Math.max(0, Number(bindings[effect.bind] || 0));
    const me = players.find(p => p.playerId === controllerId);
    me.counters = me.counters || {};
    if (!n || Number(me.counters.energy || 0) < n) { notes.push('No energy was paid.'); return true; }
    me.counters.energy = Number(me.counters.energy || 0) - n;
    notes.push(`${me.displayName} pays ${n} energy.`);
    run([{ ...effect.token, power: n, toughness: n }]);
    return true;
  }
  if (k === 'b157B-attach-unattach') {
    const eid = bindings[effect.eqBind], hostId = bindings[effect.hostBind];
    const eq = onField(game, eid), host = onField(game, hostId);
    if (!eid || !eq || !host || !isCreatureCard(game, host.card) || !/\bEquipment\b/.test(typeLineOf(game, eq.card))) { notes.push('No Equipment was attached.'); return true; }
    if ((eq.card.controllerId || eq.player?.playerId) !== controllerId) { notes.push('That Equipment is not yours.'); return true; }
    bindings.__b157Beq = eid; bindings.__b157Bh = hostId;
    run([{ kind: 'attach', equipmentBind: '__b157Beq', creatureBind: '__b157Bh' }]);
    if (onField(game, eid)?.card.attachedTo !== hostId) return true;
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b157B-unattach-id', eid, hostId }], requirements: [] }]);
    return true;
  }
  if (k === 'b157B-unattach-id') {
    const eq = onField(game, effect.eid);
    if (!eq || eq.card.attachedTo !== effect.hostId) return true;
    eq.card.attachedTo = null;
    emit({ type: 'unattached', sourceId: eq.card.instanceId, hostId: effect.hostId, attackerId: effect.hostId, controllerId: eq.card.controllerId });
    notes.push(`${nm(eq.card)} becomes unattached.`);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes every unknown requirement kind through here). */
export function gatherB157B(game, ctx, req, bindings, ask, key, title, base, util) {
  const players = game.players || [];
  const me = ctx?.player;
  const name = ctx?.sourceName || 'Effect';
  if (req.kind === 'b157B-sac-choice') {
    let chooser = null, rows = [];
    if (req.from === 'blocking-it') {
      const attackerId = bindings.eventCard;
      const hit = locateCardInGame(game, attackerId);
      const blockerIds = [];
      for (const [pid, b] of Object.entries(game.combatState?.blocks || {})) for (const a of b?.assignments || []) if (a.attackerId === attackerId) blockerIds.push({ pid, id: a.blockerId });
      const entries = blockerIds.filter(x => onField(game, x.id) && isCreatureCard(game, onField(game, x.id).card));
      const defender = entries[0]?.pid || (game.combatState?.attackers || []).find(a => a.instanceId === attackerId)?.defenderId || null;
      chooser = players.find(p => p.playerId === defender) || null;
      rows = entries.filter(x => x.pid === defender).map(x => onField(game, x.id).card);
      if (!hit) rows = [];
    } else if (req.from === 'not-enchanted') {
      chooser = players.find(p => p.playerId === bindings[req.playerBind]) || null;
      const host = locateCardInGame(game, bindings.sourceId)?.card?.attachedTo || null;
      rows = chooser ? (chooser.deck.battlefield || []).filter(c => isCreatureCard(game, c) && c.instanceId !== host) : [];
    }
    if (!chooser || !rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = rows.length === 1 ? rows[0].instanceId
      : ask(key, () => ({ ...base, playerId: chooser.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${chooser.displayName}`, prompt: `${chooser.displayName}: choose a creature to sacrifice${req.from === 'blocking-it' ? ' (one that is blocking it)' : ''}.`, options: rows.map(c => util.cardOption(game, c, chooser)) }));
    return true;
  }
  if (req.kind === 'b157B-opp-unless-choice') {
    const order = players, at = order.findIndex(p => p.playerId === me?.playerId);
    const opps = order.map((_, i) => order[(at + 1 + i) % order.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);
    const out = {};
    for (const q of opps) {
      const perms = (q.deck.battlefield || []).filter(c => !/\bLand\b/.test(typeLineOf(game, c))), hand = q.deck.hand || [];
      const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
      if (perms.length) options.push({ id: 'sacrifice', label: 'Sacrifice a nonland permanent' });
      if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
      let mode = options.length === 1 ? 'life' : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you sacrifice a nonland permanent or discard a card.`, options }));
      let id = null;
      if (mode === 'sacrifice') id = perms.length === 1 ? perms[0].instanceId : ask(`${key}:${q.playerId}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a nonland permanent to sacrifice.', options: perms.map(c => util.cardOption(game, c, q)) }));
      else if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:${q.playerId}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard.', options: hand.map(c => util.cardOption(game, c, q, 'Your hand')) }));
      else mode = 'life';
      out[q.playerId] = { mode, id };
    }
    bindings[req.bind] = out;
    return true;
  }
  if (req.kind === 'b157B-evidence-choice') {
    const gy = me?.deck?.graveyard || [], mv = c => Number(util.defOf(game, c)?.manaValue || 0);
    const total = gy.reduce((t, c) => t + mv(c), 0);
    if (total < req.amount) { bindings[req.bind] = []; return true; }
    const picked = [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title: `${name} — collect evidence ${req.amount}`, prompt: `Exile cards from your graveyard with total mana value ${req.amount} or more, or choose none to skip.`, options: gy.map(c => ({ ...util.cardOption(game, c, me, `Your graveyard — mana value ${mv(c)}`) })), min: 0, max: gy.length })) || []);
    const cards = picked.map(id => gy.find(c => c.instanceId === id)).filter(Boolean);
    bindings[req.bind] = cards.reduce((t, c) => t + mv(c), 0) >= req.amount ? cards.map(c => c.instanceId) : [];
    return true;
  }
  if (req.kind === 'b157B-energy-choice') {
    const have = Number(me?.counters?.energy || 0);
    if (have < 1) { bindings[req.bind] = 0; return true; }
    const options = [{ id: 0, label: 'Pay no energy' }];
    for (let i = 1; i <= Math.min(have, 30); i++) options.push({ id: i, label: `Pay ${i} {E}` });
    const v = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — pay {E}`, prompt: `You have ${have} energy. Pay one or more {E}? (The token's size is the amount paid.)`, options }));
    bindings[req.bind] = Math.max(0, Math.min(have, Number(v) || 0));
    return true;
  }
  return false;
}
