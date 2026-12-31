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
//  - Whirlpool Whelm: "Clash with an opponent, then return target creature to its owner's hand. If you win, you may put that creature on top of its owner's library instead."
//  - Broken Ambitions: "Counter target spell unless its controller pays {X}. Clash with an opponent. If you win, that spell's controller mills four cards."
//  - Frenzied Gorespawn: "for each opponent, goad target creature that player controls." / "Whenever one or more creatures attack one of your opponents, those creatures gain menace until end of turn."
//  - Arbiter of the Ideal: "Reveal the top card of your library. If it's an artifact, creature, or land card, you may put it onto the battlefield with a manifestation counter on it. That permanent is an enchantment in addition to its other types."
//  - Reverent Mantra: "Choose a color. All creatures gain protection from the chosen color until end of turn." (the color is asked as it is cast)
//  - Helm of Kaldra: "If you control Equipment named Helm of Kaldra, Sword of Kaldra, and Shield of Kaldra, create Kaldra, a legendary 4/4 … Avatar creature token. Attach those Equipment to it."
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
  // --- Whirlpool Whelm: the clash is known before the player decides (it is gathered first)
  if ((m = s.match(/^(clash with an opponent, then return target creature to its owner's hand\.) if you win, you may put that creature on top of its owner's library instead\.?$/i))) {
    const r = compileFn(cap(m[1]), { sourceName });
    const c = r?.effects?.[0], b = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || c.kind !== 'clash' || b.kind !== 'bounce' || r.requirements.length !== 2 || r.requirements[0].kind !== 'clash' || r.requirements[1].kind !== 'target' || r.requirements[1].bind !== b.bind) return null;
    return done([c, { kind: 'b157B-bounce-or-top', bind: b.bind, choice: 'topB157B' }], [...r.requirements, { kind: 'b157B-won-yes-no', bind: 'topB157B', clashBind: c.bind, label: 'You won the clash: put that creature on top of its owner\'s library instead of returning it to hand?' }]);
  }
  // --- Broken Ambitions: remember the countered spell's controller, then they mill if the clash is won
  if ((m = s.match(/^(counter target spell unless its controller pays \{X\}\. clash with an opponent\.) if you win, that spell'?s controller mills (a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\.?$/i))) {
    const r = compileFn(cap(m[1]), { sourceName });
    const un = r?.effects?.[0], ct = r?.effects?.[1], cl = r?.effects?.[2];
    if (!ok(r) || r.effects.length !== 3 || un.kind !== 'unless-pays' || ct.kind !== 'counter-spell' || cl.kind !== 'clash' || !r.requirements.some(q => q.kind === 'stack-target' && q.bind === ct.bind)) return null;
    const n = NUMW[m[2].toLowerCase()] || Number(m[2]);
    return done([{ kind: 'remember-controller', bind: ct.bind, as: 'spellCtlB157B' }, un, ct, cl, { kind: 'condition', test: 'clash-won', skip: 1 }, { kind: 'mill', scope: 'you', amount: n, bind: 'spellCtlB157B' }], r.requirements);
  }
  // --- Frenzied Gorespawn: each opponent has one creature goaded (chosen now)
  if (/^for each opponent, goad target creature that player controls\.?$/i.test(s))
    return done([{ kind: 'b157B-goad-each', bind: 'goadB157B' }], [{ kind: 'b157B-per-opponent-creature', bind: 'goadB157B', label: 'a creature to goad' }]);
  // (only these two cards: "those creatures" means the attackers of the trigger's event, which only their own triggers carry)
  if (/^those creatures gain menace until end of turn\.?$/i.test(s) && /^(?:frenzied gorespawn|frontier warmonger)$/i.test(String(sourceName).trim())) return done([{ kind: 'b157B-menace-attackers' }]);
  // --- Reverent Mantra
  if (/^choose a colou?r\. all creatures gain protection from the chosen colou?r until end of turn\.?$/i.test(s)) {
    const c = compileFn('Choose a color.', { sourceName });
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'choose-color' || c.requirements.length !== 1 || c.requirements[0].kind !== 'color') return null;
    return done([{ kind: 'b157B-protect-all', colorBind: c.effects[0].colorBind }], c.requirements);
  }
  // --- Helm of Kaldra
  if ((m = s.match(/^if you control equipment named ([^,.]+), ([^,.]+), and ([^,.]+), (create [^.]*\btoken\b[^.]*)\. attach those equipment to it\.?$/i))) {
    const r = compileFn(cap(m[4]) + '.', { sourceName });
    const tok = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || tok.kind !== 'create-token' || tok.amount !== 1 || r.requirements.length) return null;
    return done([{ kind: 'b157B-assemble', names: [m[1], m[2], m[3]].map(x => x.trim()), token: tok }]);
  }
  // --- Arbiter of the Ideal
  if (/^reveal the top card of your library\. if it'?s an artifact, creature, or land card, you may put it onto the battlefield with a manifestation counter on it\. that permanent is an enchantment in addition to its other types\.?$/i.test(s))
    return done([{ kind: 'b157B-arbiter', bind: 'arbiterB157B' }], [{ kind: 'b157B-arbiter-choice', bind: 'arbiterB157B' }]);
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
  // Frenzied Gorespawn: creatures (anyone's) attack a player who is not you (a planeswalker or battle attacked does not count)
  if (/^Whenever one or more creatures attack one of your opponents$/i.test(t))
    return event.type === 'attacked-player' && event.defenderId && event.defenderId !== row.player.playerId && (event.directAttackers || []).length > 0;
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
    emit({ type: 'collect-evidence', playerId: controllerId, controllerId, sourceId: bindings.sourceId || null });   // b177B: "Whenever you collect evidence" (Evidence Examiner, Surveillance Monitor)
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
  if (k === 'b157B-bounce-or-top') {
    const id = bindings[effect.bind];
    if (bindings[effect.choice] === true) { notes.push(...(run([{ kind: 'to-library', bind: effect.bind, position: 'top' }]) || [])); }
    else notes.push(...(run([{ kind: 'bounce', bind: effect.bind }]) || []));
    return true;
  }
  if (k === 'b157B-goad-each') {
    const picks = bindings[effect.bind] || {};
    for (const p of players) {
      if (p.playerId === controllerId || p.eliminated) continue;
      const id = picks[p.playerId];
      if (!id || !onField(game, id)) continue;
      bindings.__b157Bg = id;
      notes.push(...(run([{ kind: 'goad', bind: '__b157Bg' }]) || []));
    }
    return true;
  }
  if (k === 'b157B-menace-attackers') {
    let n = 0;
    for (const id of [].concat(bindings.eventAttackersB157B || [])) {
      if (!onField(game, id)) continue;
      bindings.__b157Bm = id; n++;
      run([{ kind: 'grant-keyword', bind: '__b157Bm', keyword: 'menace', enabled: true, expires: 'cleanup' }]);
    }
    notes.push(`${n} attacking creature${n === 1 ? '' : 's'} gain${n === 1 ? 's' : ''} menace until end of turn.`);
    return true;
  }
  if (k === 'b157B-arbiter') {
    const me = players.find(p => p.playerId === controllerId);
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty.'); return true; }
    const tl = typeLineOf(game, top);
    notes.push(`${me.displayName} reveals ${nm(top)}.`);
    if (!/\b(?:Artifact|Creature|Land)\b/.test(tl) || bindings[effect.bind] !== true) return true;
    const moved = moveCard(game, top.instanceId, 'battlefield', { controllerId, onEvent: emit });
    const card = moved?.card || top;
    card.counters = { ...(card.counters || {}), manifestation: Number(card.counters?.manifestation || 0) + 1 };
    bindings.__b157Barb = card.instanceId;
    run([{ kind: 'animate', bind: '__b157Barb', power: null, toughness: null, addTypes: ['Enchantment'], subtypes: [], keywords: [], colors: null, expires: null, typeOnly: true }]);
    bindings.lastMoved = [card.instanceId];
    notes.push(`${nm(card)} enters with a manifestation counter and is an enchantment in addition to its other types.`);
    return true;
  }
  if (k === 'b157B-protect-all') {
    const col = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' }[String(bindings[effect.colorBind] || '').toUpperCase()];
    if (!col) { notes.push('No color was chosen.'); return true; }
    notes.push(...(run([{ kind: 'grant-keyword-each', scope: 'all', filter: 'creature', keyword: `protection from ${col}`, expires: 'cleanup' }]) || []));
    return true;
  }
  if (k === 'b157B-assemble') {
    // all the named Equipment must be on the battlefield under your control (one of each name)
    const mine = (players.find(p => p.playerId === controllerId)?.deck?.battlefield || []).filter(c => /\bEquipment\b/.test(typeLineOf(game, c)));
    const picks = effect.names.map(n => mine.find(c => String(nm(c)).toLowerCase() === n.toLowerCase()));
    if (picks.some(c => !c) || new Set(picks.map(c => c.instanceId)).size !== picks.length) { notes.push(`You don't control all of: ${effect.names.join(', ')}.`); return true; }
    run([{ ...effect.token }]);
    const made = [].concat(bindings.lastCreated || []).pop();
    if (!made || !onField(game, made)) { notes.push('The token was not created.'); return true; }
    bindings.__b157Bt = made;
    for (const c of picks) {
      bindings.__b157Be = c.instanceId;
      notes.push(...(run([{ kind: 'attach', equipmentBind: '__b157Be', creatureBind: '__b157Bt' }]) || []));
    }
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
  if (req.kind === 'b157B-won-yes-no') {
    const won = !!bindings[req.clashBind]?.won;
    bindings[req.bind] = won ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — clash`, prompt: req.label, options: [{ id: 'yes', label: 'Put it on top of the library' }, { id: 'no', label: 'Return it to hand' }] })) === 'yes' : false;
    return true;
  }
  if (req.kind === 'b157B-per-opponent-creature') {
    const order = players, at = order.findIndex(p => p.playerId === me?.playerId);
    const opps = order.map((_, i) => order[(at + 1 + i) % order.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);
    const legal = util.candidatesFor(game, { kind: 'target', scope: 'target creature' }, me, ctx.source || null);
    const out = {};
    for (const q of opps) {
      const rows = legal.filter(r => (locateCardInGame(game, r.id)?.card?.controllerId || locateCardInGame(game, r.id)?.player?.playerId) === q.playerId);
      out[q.playerId] = !rows.length ? null : rows.length === 1 ? rows[0].id : ask(`${key}:${q.playerId}`, () => ({ ...base, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `Choose ${req.label} controlled by ${q.displayName}.`, options: rows }));
    }
    bindings[req.bind] = out;
    return true;
  }
  if (req.kind === 'b157B-arbiter-choice') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top || !/\b(?:Artifact|Creature|Land)\b/.test(typeLineOf(game, top))) { bindings[req.bind] = false; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — ${util.defOf(game, top)?.name || 'the top card'}`, definitionId: top.definitionId, prompt: `You reveal ${util.defOf(game, top)?.name || 'a card'}. Put it onto the battlefield with a manifestation counter on it? (It is an enchantment in addition to its other types.)`, options: [{ id: 'yes', label: 'Put it onto the battlefield' }, { id: 'no', label: 'Leave it on top' }] })) === 'yes';
    return true;
  }
  if (req.kind === 'b157B-opp-unless-choice') {
    const order = players, at = order.findIndex(p => p.playerId === me?.playerId);
    const opps = order.map((_, i) => order[(at + 1 + i) % order.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);
    const out = {};
    for (const q of opps) {
      const perms = (q.deck.battlefield || []).filter(c => (req.creatureB209A /* b209A */ ? /\bCreature\b/.test(typeLineOf(game, c)) : !/\bLand\b/.test(typeLineOf(game, c)))), hand = q.deck.hand || [];
      const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
      if (perms.length) options.push({ id: 'sacrifice', label: req.creatureB209A ? 'Sacrifice a creature' : 'Sacrifice a nonland permanent' });
      if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
      let mode = options.length === 1 ? 'life' : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you sacrifice a nonland permanent or discard a card.`, options }));
      let id = null;
      if (mode === 'sacrifice') id = perms.length === 1 ? perms[0].instanceId : ask(`${key}:${q.playerId}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: req.creatureB209A /* b209A */ ? 'Choose a creature to sacrifice.' : 'Choose a nonland permanent to sacrifice.', options: perms.map(c => util.cardOption(game, c, q)) }));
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
