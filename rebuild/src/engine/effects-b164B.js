// Phase 15 batch 54 (agent B): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Thrull Surgeon: "Look at target player's hand and choose a card from it. That player discards that card." (the reveal-pick reading)
//  - Noggin Whack: target player reveals three cards (their choice), you choose two of them, they discard them.
//  - Painful Memories: look at target opponent's hand, choose a card, put it on top of that player's library.
//  - Salt Vampire: look at target opponent's hand, you may choose a nonland card; if you do, that player exiles it, then draws a card.
//  - Rally the Horde: exile three cards from the top, repeat while the last one is not a land, a Warrior per nonland card exiled.
//  - The Destruction of Praxis: the ability word "Strange new worlds —" is stripped (the rest is read by older readers).
//  - Imperial Mask: "each of your teammates creates a token copy" (this game has no teams: nothing happens).
//  - Crypt Champion: each player puts a creature card with mana value 3 or less from their own graveyard onto the battlefield.
//  - Legion's End: exile the target and every other creature that player controls with that name, then their hand and graveyard copies.
//  - Corrosion: rust counters on every artifact target opponent controls, then destroy each artifact with mana value <= its rust counters.
//  - Thran Tome: reveal the top three, target opponent chooses one, it goes to your graveyard, you draw two.
//  - Planeswalker's Fury: reveal a random card from target opponent's hand; damage equal to its mana value.
//  - Goblin War Cry / Wei Assassins: target opponent chooses a creature they control (asked of that opponent).
//  - Incite Hysteria: radiance — target creature and each other creature that shares a color with it can't block this turn.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const mvOf = (game, c) => { const d = definitionFor(game, c); return Number(d?.manaValue ?? d?.cmc ?? 0); };
const isCreatureCard = (game, c) => /\bCreature\b/.test(typeOf(game, c));
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return /^this (?:creature|permanent|card|enchantment|artifact|spell)$/.test(x) || (!!n && (x === n || x === n.split(',')[0].trim())); };
const OPP = bind => ({ kind: 'player', bind, scope: 'opponent', label: 'target opponent' });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB164B(text, compileFn, sourceName = 'This card') {
  const s0 = norm(text);
  let m;
  if (!compileFn || !s0) return null;
  const c = t => compileFn(t, { sourceName });
  const s = s0.replace(/^when (?:this creature|this enchantment|this artifact|this permanent|[^,]+?) enters(?: the battlefield)?, /i, '')
    .replace(/ activate only as a sorcery\.?$/i, '');   // trigger prefix, if the caller left it on; the sorcery-speed timing is checked from the ability text (legal.js / ops.js)

  // ---- Thrull Surgeon: "Look at" is the same pick as a revealed hand, seen by the chooser ----
  if (/^look at target player's hand and choose a card from it\. that player discards that card\.?$/i.test(s)) {
    const r = c('Target player reveals their hand. You choose a card from it. That player discards that card.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'hand-pick-move' || r.effects[0].to !== 'graveyard' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player' || r.requirements[1].kind !== 'hand-pick') return null;
    return r;
  }

  // ---- Noggin Whack: the player chooses which three cards to reveal; you choose two of them; they are discarded ----
  if (/^target player reveals three cards from their hand\. you choose two of them\. that player discards those cards\.?$/i.test(s)) {
    return done([{ kind: 'hand-pick-move', playerBind: 'player0', cardsBind: 'handPick0', to: 'graveyard', untilLeaves: false }], [
      { kind: 'player', bind: 'player0', scope: 'player', label: 'target player' },
      { kind: 'b49-reveal-some', bind: 'handShown0', playerBind: 'player0', amount: 3 },
      { kind: 'hand-pick', bind: 'handPick0', playerBind: 'player0', amongBind: 'handShown0', filter: '', min: 2, max: 2, label: 'two of the revealed cards' },
    ]);
  }

  // ---- Painful Memories: the chosen card goes on top of its owner's library ----
  if (/^look at target opponent's hand and choose a card from it\. put that card on top of that player's library\.?$/i.test(s))
    return done([{ kind: 'b164B-hand-top', playerBind: 'player0', cardsBind: 'handPick0' }], [OPP('player0'), { kind: 'hand-pick', bind: 'handPick0', playerBind: 'player0', filter: '', min: 1, max: 1, label: 'a card from their hand' }]);

  // ---- Salt Vampire: you may choose a nonland card; if you do, they exile it, then draw a card ----
  if (/^look at target opponent's hand\. you may choose a nonland card from it\. if you do, that player exiles that card, then draws a card\.?$/i.test(s))
    return done([{ kind: 'b164B-exile-draw', playerBind: 'player0', cardsBind: 'handPick0' }], [OPP('player0'), { kind: 'hand-pick', bind: 'handPick0', playerBind: 'player0', filter: 'nonland', min: 0, max: 1, label: 'a nonland card from their hand' }]);

  // ---- Rally the Horde ----
  if (/^exile the top card of your library\. exile the top card of your library\. exile the top card of your library\. if the last card exiled isn't a land card, repeat this process\. create a 1\/1 red warrior creature token for each nonland card exiled this way\.?$/i.test(s)) {
    const r = c('Create a 1/1 red Warrior creature token.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return done([{ kind: 'b164B-rally', token: r.effects[0] }]);
  }

  // ---- The Destruction of Praxis: the ability word is only a label ----
  if ((m = s.match(/^strange new worlds \u2014 (all creatures get -x\/-x until end of turn, where x is the number of differently named lands you control\. if x is 6 or more, create two 2\/1 red klingon warrior creature tokens with haste\.?)$/i))) {
    const r = c(m[1]);
    if (!ok(r) || r.requirements.length || r.effects.length !== 4 || r.effects[0].kind !== 'set-x' || !r.effects[0].amount?.distinctNames || r.effects[1].kind !== 'pump-each' || r.effects[2].kind !== 'condition' || r.effects[3].kind !== 'create-token') return null;
    return r;
  }

  // ---- Imperial Mask: no teams in this game ----
  if (/^(?:if it's not a token, )?each of your teammates creates a token that's a copy of (?:this enchantment|this permanent)\.?$/i.test(s))
    return done([{ kind: 'b164B-note', text: 'You have no teammates, so no copy is created.' }]);

  // ---- Crypt Champion ----
  if (/^each player puts a creature card with mana value 3 or less from their graveyard onto the battlefield\.?$/i.test(s))
    return done([{ kind: 'b164B-each-gy', bind: 'eachGy0' }], [{ kind: 'b164B-each-gy', bind: 'eachGy0', maxMv: 3 }]);

  // ---- Legion's End ----
  if (/^exile target creature an opponent controls with mana value 2 or less and all other creatures that player controls with the same name as that creature\. then that player reveals their hand and exiles all cards with that name from their hand and graveyard\.?$/i.test(s)) {
    const r = c('Exile target creature an opponent controls with mana value 2 or less.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !/with mana value 2 or less/.test(r.requirements[0].scope)) return null;
    return done([{ kind: 'b164B-legions-end', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Corrosion (the upkeep trigger) ----
  if (/^(?:at the beginning of your upkeep, )?put a rust counter on each artifact target opponent controls\. then destroy each artifact with mana value less than or equal to the number of rust counters on it\. artifacts destroyed this way can't be regenerated\.?$/i.test(s))
    return done([{ kind: 'b164B-rust', playerBind: 'player0' }], [OPP('player0')]);

  // ---- Thran Tome ----
  if (/^reveal the top three cards of your library\. target opponent chooses one of those cards\. put that card into your graveyard, then draw two cards\.?$/i.test(s))
    return done([{ kind: 'b164B-tome', bind: 'tome0' }], [OPP('player0'), { kind: 'b164B-opp-top-pick', bind: 'tome0', playerBind: 'player0', amount: 3 }]);

  // ---- Planeswalker's Fury ----
  if ((m = s.match(/^target opponent reveals a card at random from their hand\. (this enchantment|[^.]+?) deals damage equal to that card's mana value to that player\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b164B-fury', playerBind: 'player0', sourceName }], [OPP('player0')]);

  // ---- Goblin War Cry: the chosen creature is not restricted ----
  if (/^target opponent chooses a creature they control\. other creatures they control can't block this turn\.?$/i.test(s))
    return done([{ kind: 'b164B-others-cant-block', playerBind: 'player0', bind: 'oppPick0' }], [OPP('player0'), { kind: 'b164B-opp-creature', bind: 'oppPick0', playerBind: 'player0' }]);

  // ---- Wei Assassins ----
  if (/^target opponent chooses a creature they control\. destroy that creature\.?$/i.test(s))
    return done([{ kind: 'destroy-many', bind: 'oppPick0' }], [OPP('player0'), { kind: 'b164B-opp-creature', bind: 'oppPick0', playerBind: 'player0' }]);

  // ---- Incite Hysteria: radiance with "can't block" ----
  if (/^(?:radiance \u2014 )?until end of turn, target creature and each other creature that shares a color with it gain "this creature can't block\."?$/i.test(s)) {
    const r = c("Target creature can't block this turn.");
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'combat-restriction' || e.restriction !== 'cant-block' || e.bind !== 'target0' || r.requirements.length !== 1 || !/^target creature$/i.test(r.requirements[0].scope)) return null;
    return done([{ kind: 'b163B-radiance', bind: e.bind, fx: e }], r.requirements);
  }
  return null;
}

/** Applies a b164B effect. Returns true if handled. */
export function applyB164B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b164B-')) return false;
  const me = playerOf(game, controllerId);
  const handCard = (p, id) => (p?.deck?.hand || []).find(c => c.instanceId === id);

  if (k === 'b164B-note') { notes.push(effect.text); return true; }

  if (k === 'b164B-hand-top') {
    const p = playerOf(game, bindings[effect.playerBind]);
    const id = [].concat(bindings[effect.cardsBind] || [])[0], card = p && id && handCard(p, id);
    if (!card) { notes.push('No card was chosen.'); return true; }
    const n = nameOf(game, card);
    moveCard(game, id, 'library', { position: 'top', onEvent: emit });
    notes.push(`${n} is put on top of ${p.displayName}'s library.`);
    return true;
  }

  if (k === 'b164B-exile-draw') {
    const p = playerOf(game, bindings[effect.playerBind]);
    const id = [].concat(bindings[effect.cardsBind] || [])[0], card = p && id && handCard(p, id);
    if (!card) { bindings.__notDone = true; notes.push('No card was chosen.'); return true; }
    const n = nameOf(game, card);
    moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${p.displayName} exiles ${n}, then draws a card.`);
    bindings.__b164Bp = p.playerId;
    run([{ kind: 'draw', scope: 'you', amount: 1, bind: '__b164Bp' }]);
    return true;
  }

  if (k === 'b164B-rally') {
    const p = me;
    let nonland = 0, rounds = 0;
    for (;;) {
      let last = null;
      for (let i = 0; i < 3; i++) {
        const top = p?.deck?.remainingLibrary?.[0];
        if (!top) break;
        last = top;
        if (!/\bLand\b/.test(typeOf(game, top))) nonland++;
        notes.push(`${nameOf(game, top)} is exiled.`);
        moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      }
      rounds++;
      if (!last || /\bLand\b/.test(typeOf(game, last)) || !(p?.deck?.remainingLibrary || []).length || rounds > 200) break;
    }
    if (nonland > 0) run([{ ...effect.token, amount: nonland }]);
    else notes.push('No nonland card was exiled, so no Warrior is created.');
    return true;
  }

  if (k === 'b164B-each-gy') {
    const picks = bindings[effect.bind] || {};
    let n = 0;
    for (const p of game.players || []) {
      const id = picks[p.playerId];
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard' || hit.player?.playerId !== p.playerId) continue;
      const nm = nameOf(game, hit.card);
      moveCard(game, id, 'battlefield', { controllerId: p.playerId, onEvent: emit });
      notes.push(`${p.displayName} puts ${nm} onto the battlefield.`);
      n++;
    }
    if (!n) notes.push('No creature card was put onto the battlefield.');
    return true;
  }

  if (k === 'b164B-legions-end') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const name = nameOf(game, hit.card), who = hit.card.controllerId || hit.player?.playerId, p = playerOf(game, who);
    const others = [];
    for (const q of game.players || []) for (const c of q.deck?.battlefield || [])
      if (c.instanceId !== id && (c.controllerId || q.playerId) === who && isCreatureCard(game, c) && nameOf(game, c) === name) others.push(c.instanceId);
    run([{ kind: 'exile', bind: effect.bind }]);
    for (const oid of others) { if (locateCardInGame(game, oid)?.zone === 'battlefield') moveCard(game, oid, 'exile', { onEvent: emit }); }
    if (others.length) notes.push(`${others.length} other creature${others.length === 1 ? '' : 's'} named ${name} ${others.length === 1 ? 'is' : 'are'} exiled.`);
    if (!p) return true;
    notes.push(`${p.displayName} reveals their hand: ${(p.deck.hand || []).map(c => nameOf(game, c)).join(', ') || 'no cards'}.`);
    let n = 0;
    for (const zone of ['hand', 'graveyard']) for (const c of [...(p.deck[zone] || [])]) {
      if (nameOf(game, c) !== name) continue;
      moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++;
    }
    notes.push(`${n} card${n === 1 ? '' : 's'} named ${name} ${n === 1 ? 'is' : 'are'} exiled from ${p.displayName}'s hand and graveyard.`);
    return true;
  }

  if (k === 'b164B-rust') {
    const p = playerOf(game, bindings[effect.playerBind]);
    const arts = () => (game.players || []).flatMap(q => (q.deck?.battlefield || []).filter(c => /\bArtifact\b/.test(typeOf(game, c))).map(c => ({ c, q })));
    if (p) for (const { c, q } of arts()) {
      if ((c.controllerId || q.playerId) !== p.playerId) continue;
      c.counters = { ...(c.counters || {}), rust: Number(c.counters?.rust || 0) + 1 };
      emit({ type: 'counter-added', targetId: c.instanceId, controllerId: p.playerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: 'rust', amount: 1 });
    }
    // "each artifact with mana value less than or equal to the number of rust counters on it": an artifact with no counters and mana value 0 qualifies too
    bindings.__b164Brust = arts().filter(({ c }) => mvOf(game, c) <= Number(c.counters?.rust || 0)).map(({ c }) => c.instanceId);
    run([{ kind: 'destroy-many', bind: '__b164Brust', noRegen: true }]);
    return true;
  }

  if (k === 'b164B-tome') {
    const top3 = (me?.deck?.remainingLibrary || []).slice(0, 3);
    if (top3.length) notes.push(`${me.displayName} reveals ${top3.map(c => nameOf(game, c)).join(', ')}.`);
    const chosen = bindings[effect.bind];
    const pick = top3.find(c => c.instanceId === chosen) || top3[0];   // (the library can only have changed between choosing and resolving)
    if (pick) {
      const nm = nameOf(game, pick);
      moveCard(game, pick.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${nm} is put into ${me.displayName}'s graveyard.`);
    }
    run([{ kind: 'draw', scope: 'you', amount: 2 }]);
    return true;
  }

  if (k === 'b164B-fury') {
    const p = playerOf(game, bindings[effect.playerBind]);
    const hand = p?.deck?.hand || [];
    if (!p || !hand.length) { notes.push(`${p?.displayName || 'The opponent'} has no cards in hand.`); return true; }
    const card = hand[Math.floor(Math.random() * hand.length)], mv = mvOf(game, card);
    notes.push(`${p.displayName} reveals ${nameOf(game, card)} at random (mana value ${mv}).`);
    if (mv > 0) { bindings.__b164Bp = p.playerId; run([{ kind: 'damage', amount: mv, bind: '__b164Bp', sourceName: effect.sourceName }]); }
    return true;
  }

  if (k === 'b164B-others-cant-block') {
    const who = bindings[effect.playerBind], keep = bindings[effect.bind];
    let n = 0;
    for (const q of game.players || []) for (const c of q.deck?.battlefield || []) {
      if (c.instanceId === keep || (c.controllerId || q.playerId) !== who || !isCreatureCard(game, c)) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }];
      n++;
    }
    notes.push(`${n} other creature${n === 1 ? '' : 's'} can't block this turn.`);
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB164B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b164B-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'the spell';

  if (req.kind === 'b164B-opp-creature') {
    // "Target opponent chooses a creature they control": that opponent picks (no choice when they have one or none).
    const q = playerOf(game, bindings[req.playerBind]);
    const pool = q ? (q.deck?.battlefield || []).filter(c => isCreatureCard(game, c)) : [];
    bindings[req.bind] = null;
    if (!pool.length) return true;
    if (pool.length === 1) { bindings[req.bind] = pool[0].instanceId; return true; }
    const pick = ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: choose a creature you control.`, options: pool.map(c => util.cardOption(game, c, q, 'Choose this creature')) }));
    bindings[req.bind] = pool.some(c => c.instanceId === pick) ? pick : pool[0].instanceId;
    return true;
  }

  if (req.kind === 'b164B-opp-top-pick') {
    // Thran Tome: the opponent chooses one of the top cards of the activating player's library.
    const q = playerOf(game, bindings[req.playerBind]);
    const top = (me?.deck?.remainingLibrary || []).slice(0, req.amount);
    bindings[req.bind] = top[0]?.instanceId || null;
    if (!q || top.length < 2) return true;
    const pick = ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${me?.displayName || 'The player'} reveals ${top.length} cards. Choose one: it goes to their graveyard, and they draw the others.`, options: top.map(c => util.cardOption(game, c, me, 'Revealed')) }));
    bindings[req.bind] = top.some(c => c.instanceId === pick) ? pick : top[0].instanceId;
    return true;
  }

  if (req.kind === 'b164B-each-gy') {
    // Crypt Champion: every player chooses a creature card with mana value 3 or less from their own graveyard (none: nothing).
    const out = {};
    for (const q of (game.players || []).filter(x => !x.eliminated)) {
      const pool = (q.deck?.graveyard || []).filter(c => isCreatureCard(game, c) && mvOf(game, c) <= req.maxMv);
      if (!pool.length) continue;
      if (pool.length === 1) { out[q.playerId] = pool[0].instanceId; continue; }
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: choose a creature card with mana value ${req.maxMv} or less from your graveyard to put onto the battlefield.`, options: pool.map(c => util.cardOption(game, c, q, 'In your graveyard')) }));
      out[q.playerId] = pool.some(c => c.instanceId === pick) ? pick : pool[0].instanceId;
    }
    bindings[req.bind] = out;
    return true;
  }
  return false;
}
