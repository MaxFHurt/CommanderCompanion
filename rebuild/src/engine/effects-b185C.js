// Card rules batch 75 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves are custom requirement kinds (b185C-…).
//  Jadelight Ranger, Torsten, Timesifter, Moonshae Pixie, Warrior's Resolve, Scythe Specter, Damocles Base, Boom // Bust,
//  Nurgle's Conscription, Devious Cover-Up, Tolarian Contempt, Gandalf (Westward Voyager), Nyssa of Traken, Flame Fusillade,
//  Rona (casting.js / ops.js).
import { definitionFor, locateCardInGame, moveCard, setTapped } from './effects.js';
import { canTarget } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
/** Every living player, the active player first (APNAP). */
const turnOrder = game => { const l = game.players || [], i = Math.max(0, l.findIndex(p => p.playerId === game.activePlayerId)); return [...l.slice(i), ...l.slice(0, i)].filter(p => !p.eliminated); };
const oppsOf = (game, id) => turnOrder(game).filter(p => p.playerId !== id);
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const WARRIOR = 'you control a creature with a +1/+1 counter on it that attacked this turn';

export function parseConditionB185C(t) {
  return String(t || '').toLowerCase() === WARRIOR ? { test: 'b185C-counter-attacker', iv: true } : null;
}
export function conditionHoldsB185C(game, controllerId, effect) {
  if (effect.test !== 'b185C-counter-attacker') return undefined;
  return (playerOf(game, controllerId)?.deck?.battlefield || []).some(c => Number(c.counters?.['+1/+1'] || 0) > 0 && c.attackedTurn === game.turnNumber && isType(definitionFor(game, c), 'Creature'));
}

/** Warrior's Resolve: "Creatures you control have training." (a triggered keyword a static grants: keyword-triggers-b49.js). */
export function grantedTrainingB185C(game, controllerId) {
  return (playerOf(game, controllerId)?.deck?.battlefield || []).filter(c => /(?:^|\n)Creatures you control have training\b/i.test(String(definitionFor(game, c)?.oracleText || ''))).length;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB185C(text, compileFn) {
  const s = norm(text).toLowerCase();
  if (!compileFn || !s) return null;
  const asked = (kind, extra = {}, req = {}) => done([{ kind, bind: `${kind}0`, ...extra }], [{ kind, bind: `${kind}0`, label: 'choose', ...req }]);
  let m;

  if (s === 'it explores, then it explores again') return asked('b185C-explore-twice');
  if ((m = s.match(/^reveal the top seven cards of your library\. put any number of (creature and\/or land) cards from among them into your hand and the rest on the bottom of your library in a random order$/)))
    return asked('b185C-reveal-take', { look: 7, types: ['Creature', 'Land'] }, { look: 7, types: ['Creature', 'Land'] });
  if (s === 'each player exiles the top card of their library. the player who exiled the card with the greatest mana value takes an extra turn after this one. if two or more players\' cards are tied for greatest, the tied players repeat this process until the tie is broken')
    return done([{ kind: 'b185C-timesifter' }]);
  if (s === 'draw cards equal to the number of opponents who were dealt combat damage this turn') return done([{ kind: 'b185C-pixie' }]);
  if (s === 'each opponent discards a card. each player who discarded a card with the greatest mana value among cards discarded this way loses life equal to that mana value') return asked('b185C-specter');
  if (s === 'that player faces a villainous choice \u2014 they sacrifice a nontoken creature of their choice, or they lose 2 life and you draw two cards') return asked('b185C-damocles');
  if (s === "destroy target land you control and target land you don't control")
    return done([{ kind: 'destroy', bind: 'target0' }, { kind: 'destroy', bind: 'target1' }],
      [{ kind: 'target', bind: 'target0', scope: 'target land you control', label: 'target land you control' },
        { kind: 'target', bind: 'target1', scope: "target land you don't control", label: "target land you don't control" }]);
  if (s === "put target creature card from an opponent's graveyard onto the battlefield tapped under your control, then exile that player's graveyard")
    return done([{ kind: 'b185C-conscription', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: "target creature card in an opponent's graveyard", label: "creature card in an opponent's graveyard" }]);
  if (s === 'for each opponent, choose up to one target creature they control with a rejection counter on it. that creature\'s owner puts it on their choice of the top or bottom of their library') return asked('b185C-contempt');
  if (s === 'each opponent reveals the top card of their library. if any of those cards shares a card type with that spell, copy that spell, you may choose new targets for the copy, and each opponent draws a card. otherwise, you draw a card')
    return done([{ kind: 'b185C-westward' }]);
  if (s === 'sacrifice any number of artifacts. when you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards') return asked('b185C-nyssa');
  if (s === 'until end of turn, permanents you control gain "{t}: this permanent deals 1 damage to any target."' || s === 'until end of turn, permanents you control gain "{t}: this permanent deals 1 damage to any target"') {
    const r = compileFn('Until end of turn, creatures you control gain "{T}: This creature deals 1 damage to any target."', { sourceName: 'Flame Fusillade' });
    return r?.supported && r.effects.length === 1 && r.effects[0].kind === 'grant-text-each' && !r.requirements.length
      ? done([{ ...r.effects[0], filter: 'permanent', texts: ['{T}: This permanent deals 1 damage to any target.'] }]) : null;
  }
  return null;
}

/** Clause reader (the clause may sit among other sentences). */
export function compileB185C(clause) {
  const s = norm(clause).toLowerCase();
  if (s === 'you may shuffle up to four target cards from your graveyard into your library')
    return { effects: [{ kind: 'b185C-may-shuffle', bind: 'graveMulti0' }], requirements: [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: '', max: 4, min: 0, label: 'up to four cards in your graveyard (none to decline)' }] };
  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB185C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b185C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra }));
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min, max, ...extra })) || []) : []);
  const yes = (sub, q, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'confirm', title: name, prompt, yesLabel, noLabel }));
  const lib = p => p.deck.remainingLibrary || [];
  const creatures = p => (p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
  const targetable = c => { const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId); return canTarget(game, c, me, src ? definitionFor(game, src.card) : null); };

  if (k === 'b185C-explore-twice') {
    const choices = [];
    for (let i = 0, at = 0; i < 2; i++) {
      const top = lib(me)[at];
      if (!top || isType(definitionFor(game, top), 'Land')) { choices.push(false); if (top) at++; continue; }
      const toGrave = yes(`explore${i}`, me, `Explore ${i + 1} of 2: you reveal ${nameOf(game, top)}. It is not a land, so the creature gets a +1/+1 counter. Put ${nameOf(game, top)} into your graveyard?`, 'Graveyard', 'Keep on top');
      choices.push(toGrave);
      if (toGrave) at++;
    }
    return set(choices);
  }
  if (k === 'b185C-reveal-take') {
    const rows = lib(me).slice(0, req.look).filter(c => req.types.some(t => isType(definitionFor(game, c), t))).map(c => row(c, me, 'Revealed'));
    return set(many('take', me, rows, 0, rows.length, 'Put any number of creature and/or land cards into your hand.', { private: true }));
  }
  if (k === 'b185C-specter') {
    const picks = {};
    for (const p of oppsOf(game, me.playerId)) {
      const rows = (p.deck.hand || []).map(c => row(c, p, 'Your hand'));
      if (rows.length) picks[p.playerId] = rows.length === 1 ? rows[0].id : one(`discard:${p.playerId}`, p, rows, 'Choose a card to discard.', { private: true });
    }
    return set(picks);
  }
  if (k === 'b185C-damocles') {
    const p = playerOf(game, bindings.eventPlayer);
    if (!p || p.eliminated) return set(null);
    const rows = creatures(p).filter(c => !c.token).map(c => row(c, p));
    const sac = yes('choice', p, `${p.displayName}: sacrifice a nontoken creature, or lose 2 life and let ${me.displayName} draw two cards?`, 'Sacrifice a creature', 'Lose 2 life');
    return set({ sac, who: p.playerId, id: sac && rows.length ? (rows.length === 1 ? rows[0].id : one('creature', p, rows, 'Sacrifice which creature?')) : null });
  }
  if (k === 'b185C-contempt') {
    const picks = [];
    for (const p of oppsOf(game, me.playerId)) {
      const rows = creatures(p).filter(c => Number(c.counters?.rejection || 0) > 0 && targetable(c)).map(c => row(c, p, p.displayName));
      if (!rows.length) continue;
      const id = one(`pick:${p.playerId}`, me, rows, `Choose up to one of ${p.displayName}'s creatures with a rejection counter.`, { allowNone: true, noneLabel: 'None' });
      if (!id) continue;
      const card = creatures(p).find(c => c.instanceId === id);
      const owner = playerOf(game, card.ownerId) || p;
      picks.push({ id, controller: p.playerId, top: yes(`where:${p.playerId}`, owner, `${owner.displayName}: put ${nameOf(game, card)} on the top or the bottom of your library?`, 'Top', 'Bottom') });
    }
    return set(picks);
  }
  if (k === 'b185C-nyssa') {
    const arts = (me.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Artifact')).map(c => row(c, me));
    const sac = many('sac', me, arts, 0, arts.length, 'Sacrifice any number of artifacts.');
    const rows = [];
    // an artifact creature being sacrificed is gone before the targets are chosen
    for (const p of turnOrder(game)) for (const c of creatures(p)) if (!sac.includes(c.instanceId) && targetable(c)) rows.push(row(c, p, p.displayName));
    const taps = sac.length ? many('tap', me, rows, 0, Math.min(sac.length, rows.length), `Tap up to ${sac.length} target creature${sac.length === 1 ? '' : 's'}.`) : [];
    return set({ sac, taps });
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB185C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(c => c.instanceId === id);

  if (k === 'b185C-explore-twice') {
    [].concat(chosen || [false, false]).forEach((toGrave, i) => run([{ kind: 'explore', bind: 'sourceId', choiceBind: `explore185C${i}` }], { [`explore185C${i}`]: !!toGrave }));
    return true;
  }
  if (k === 'b185C-reveal-take') {
    const revealed = (me.deck.remainingLibrary || []).slice(0, effect.look).map(c => c.instanceId);
    const take = [].concat(chosen || []).filter(id => revealed.includes(id) && effect.types.some(t => isType(definitionFor(game, me.deck.remainingLibrary.find(c => c.instanceId === id)), t)));
    for (const id of take) { notes.push(`${me.displayName} puts ${nameOf(game, me.deck.remainingLibrary.find(c => c.instanceId === id))} into their hand.`); toZone(id, 'hand'); }
    const rest = revealed.filter(id => !take.includes(id));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const id of rest) toZone(id, 'library', { position: 'bottom' });
    return true;
  }
  if (k === 'b185C-timesifter') {
    let players = turnOrder(game);
    // Tied players go again; if they run out of cards there is no winner.
    for (let round = 0; round < 400 && players.length; round++) {
      const shown = [];
      for (const p of players) {
        const c = p.deck.remainingLibrary?.[0];
        if (!c) continue;
        const d = definitionFor(game, c);
        shown.push({ p, v: mv(d) });
        notes.push(`${p.displayName} exiles ${d?.name || 'a card'}.`);
        toZone(c.instanceId, 'exile');
      }
      if (!shown.length) break;
      const best = Math.max(...shown.map(x => x.v)), top = shown.filter(x => x.v === best);
      if (top.length === 1) {
        game.extraTurnQueue = game.extraTurnQueue || [];
        game.extraTurnQueue.push(top[0].p.playerId);
        notes.push(`${top[0].p.displayName} takes an extra turn after this one.`);
        return true;
      }
      players = top.map(x => x.p);
    }
    notes.push('No one takes an extra turn.');
    return true;
  }
  if (k === 'b185C-pixie') {
    const t = game.turnTally;
    const hit = t && t.turn === Number(game.turnNumber || 0) ? new Set((t.combatHits || []).map(h => h.playerId)) : new Set();
    const n = oppsOf(game, controllerId).filter(p => hit.has(p.playerId)).length;
    if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  if (k === 'b185C-specter') {
    const gone = [];
    for (const p of oppsOf(game, controllerId)) {
      const id = chosen?.[p.playerId], card = (p.deck.hand || []).find(c => c.instanceId === id);
      if (!card) continue;
      gone.push({ p, v: mv(definitionFor(game, card)) });
      run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'specter185C' }], { specter185C: [id] }, p.playerId);
    }
    const best = gone.length ? Math.max(...gone.map(x => x.v)) : 0;
    if (best > 0) for (const x of gone.filter(y => y.v === best)) run([{ kind: 'life', scope: 'you', amount: best, deltaSign: -1 }], null, x.p.playerId);
    return true;
  }
  if (k === 'b185C-damocles') {
    const p = chosen && playerOf(game, chosen.who);
    if (!p) return true;
    if (chosen.sac) {
      if (chosen.id && inZone(p, 'battlefield', chosen.id)) { notes.push(`${p.displayName} sacrifices ${nameOf(game, onField(game, chosen.id).card)}.`); toZone(chosen.id, 'graveyard', { moveReason: 'sacrifice' }); }
      else notes.push(`${p.displayName} has no nontoken creature to sacrifice.`);
      return true;
    }
    run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }], null, p.playerId);
    run([{ kind: 'draw', scope: 'you', amount: 2 }]);
    return true;
  }
  if (k === 'b185C-conscription') {
    const h = chosen && locateCardInGame(game, chosen);
    if (!h || h.zone !== 'graveyard' || h.player.playerId === controllerId) return true;   // illegal target: nothing happens
    const owner = h.player, n = nameOf(game, h.card);
    toZone(chosen, 'battlefield', { controllerId, tapped: true });
    notes.push(`${n} enters tapped under ${me.displayName}'s control.`);
    run([{ kind: 'b185C-exile-gy', who: owner.playerId }]);
    return true;
  }
  if (k === 'b185C-exile-gy') {
    const p = playerOf(game, effect.who);
    for (const c of [...(p?.deck?.graveyard || [])]) toZone(c.instanceId, 'exile');
    notes.push(`${p?.displayName}'s graveyard is exiled.`);
    return true;
  }
  if (k === 'b185C-may-shuffle') {
    if ([].concat(chosen || []).length) run([{ kind: 'b171C-shuffle-in', bind: effect.bind }]);
    return true;
  }
  if (k === 'b185C-contempt') {
    for (const pick of chosen || []) {
      const h = onField(game, pick.id);
      if (!h || (h.card.controllerId || h.player.playerId) !== pick.controller || !Number(h.card.counters?.rejection || 0)) continue;
      notes.push(`${nameOf(game, h.card)} is put on the ${pick.top ? 'top' : 'bottom'} of its owner's library.`);
      toZone(pick.id, 'library', { position: pick.top ? 'top' : 'bottom' });
    }
    return true;
  }
  if (k === 'b185C-westward') {
    const spell = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    const item = (game.stack || []).find(x => x.stackId === bindings.eventStackId);
    const d = spell ? definitionFor(game, spell.card) : null;
    const face = item?.activeFaceIndex > 0 ? d?.cardFaces?.[item.activeFaceIndex] : null;
    const types = CARD_TYPES.filter(t => isType(face || d, t));
    let shares = false;
    for (const p of oppsOf(game, controllerId)) {
      const c = p.deck.remainingLibrary?.[0];
      if (!c) continue;
      const cd = definitionFor(game, c);
      notes.push(`${p.displayName} reveals ${cd?.name || 'a card'}.`);
      if (types.some(t => isType(cd, t))) shares = true;
    }
    if (shares) {
      run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, times: 1, retarget: true }]);
      for (const p of oppsOf(game, controllerId)) run([{ kind: 'draw', scope: 'you', amount: 1 }], null, p.playerId);
    } else run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b185C-nyssa') {
    const sac = [].concat(chosen?.sac || []).filter(id => inZone(me, 'battlefield', id));
    let n = 0;
    for (const id of sac) { notes.push(`${me.displayName} sacrifices ${nameOf(game, onField(game, id).card)}.`); toZone(id, 'graveyard', { moveReason: 'sacrifice' }); n++; }
    if (!n) return true;
    for (const id of [].concat(chosen?.taps || []).slice(0, n)) { const h = onField(game, id); if (h) setTapped(h.card, true); }
    run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  return false;
}
