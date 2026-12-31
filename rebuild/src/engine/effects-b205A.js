// Phase 14 batch 95, agent A (card rules long tail). Whole-text readers for single popular cards, hooked from effects.js, with
// the choices made as each resolves asked by gatherB205A (hooked in ops.js, before the effects run). Every reader is gated on
// the card's name and matches the whole wording; a wording not read exactly returns null and stays by hand.
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const manaValueOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const lib = p => p?.deck?.remainingLibrary || [];
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const controlled = (game, id) => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === id && !c.phasedOut));
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'a card', sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const freeCast = (game, playerId, instanceId, extra = {}) => { if (game.flow) game.flow.freeCastQueue = [...(game.flow.freeCastQueue || []), { playerId, instanceId, ...extra }]; };
const shuffled = list => { for (let j = list.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [list[j], list[k]] = [list[k], list[j]]; } return list; };
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const questCounters = (game, pid) => controlled(game, pid).filter(c => Number(c.counters?.quest || 0) > 0);

/** Whole-text readers. Returns a compile result or null. */
export function wholeB205A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  const l = s.toLowerCase().replace(/\s*\n\s*/g, ' ');
  const may = l.replace(/^you may /, '');
  let r;

  if (is('Desperate Plea') && l === "return target creature card from your graveyard to the battlefield if its power is less than or equal to the sacrificed creature's power") {
    r = c('Return target creature card from your graveyard to the battlefield.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return done([{ kind: 'b205A-plea', bind: r.requirements[0].bind }], r.requirements);
  }
  if (is('Barrowin of Clan Undurr') && l === "return up to one creature card with mana value 3 or less from your graveyard to the battlefield if you've completed a dungeon") {
    r = c('Return up to one target creature card with mana value 3 or less from your graveyard to the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi') return null;
    return done([{ kind: 'b205A-if-dungeon', then: r.effects }], r.requirements);
  }
  if (is('Scion of Darkness') && may === "put target creature card from that player's graveyard onto the battlefield under your control") {
    r = c('Put target creature card from a graveyard onto the battlefield under your control.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return done(r.effects, [{ ...r.requirements[0], scope: "target creature card from defending player's graveyard", label: "creature card in that player's graveyard", optional: true }]);
  }
  if (is("Hoarder's Greed") && l === 'you lose 2 life and draw two cards, then clash with an opponent. if you win, repeat this process') return done([{ kind: 'b205A-hoard' }]);
  if (is('Rhys, the Evermore') && /^remove any number of counters from target creature you control(?:\. activate only as a sorcery)?$/.test(l)) {
    r = c('Destroy target creature you control.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b205A-strip', bind: r.requirements[0].bind }], r.requirements);
  }
  if (is('Overseer of Vault 76') && may === 'remove three quest counters from among permanents you control. when you do, put a +1/+1 counter on each creature you control and they gain vigilance until end of turn') {
    r = c('Put a +1/+1 counter on each creature you control. Creatures you control gain vigilance until end of turn.');
    return ok(r) && r.effects.length === 2 && !r.requirements.length ? done([{ kind: 'b205A-overseer', then: r.effects }]) : null;
  }
  if (is("Isildur's Fateful Strike") && /^destroy target creature\. if its controller has more than four cards in hand, they exile cards from their hand equal to the difference$/.test(l)) {
    r = c('Destroy target creature.');
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1) return null;
    return done([{ kind: 'b205A-isildur', bind: r.requirements[0].bind, destroy: r.effects[0] }], r.requirements);
  }
  if (is('Herald of Amity') && l === 'exile the top eight cards of your library. you may cast an aura spell from among them without paying its mana cost. then put the rest on the bottom of your library in a random order')
    return done([{ kind: 'b205A-herald' }]);
  if (is('Portent of Calamity') && l === 'reveal the top x cards of your library. for each card type, you may exile a card of that type from among them. put the rest into your graveyard. you may cast a spell from among the exiled cards without paying its mana cost if you exiled four or more cards this way. then put the rest of the exiled cards into your hand')
    return done([{ kind: 'b205A-portent' }]);
  if (is('Scarlet Witch, Chaotic Avenger') && l === 'look at the top two cards of your library, then exile them face down. then you may cast a hero or noncreature spell from among cards exiled with scarlet witch without paying its mana cost')
    return done([{ kind: 'b205A-witch' }]);
  if (is('Oskar, Rubbish Reclaimer') && may === 'cast it from your graveyard') return done([{ kind: 'b205A-oskar' }]);
  if (is('Sivriss, Nightmare Speaker') && l === 'for each opponent, you mill a card, then return that card from your graveyard to your hand unless that player pays 3 life')
    return done([{ kind: 'b205A-sivriss' }]);
  if (is('The Foretold Soldier') && l === 'exile it face down. it becomes foretold') return done([{ kind: 'b205A-foretold' }]);
  // Spell Queller's first ability asked for a "target" among permanents, so it never found the spell.
  if (is('Spell Queller') && l === 'exile target spell with mana value 4 or less')
    return done([{ kind: 'b205A-exile-spell', bind: 'stack0' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target spell with mana value 4 or less', spellFilter: 'mv<=4' }]);
  if (is('Spell Queller') && l === "the exiled card's owner may cast that card without paying its mana cost") return done([{ kind: 'b205A-queller' }]);
  return null;
}

/** ops.js, before the effects run: the choices made as the spell or ability resolves. */
export function gatherB205A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b205A-'))) {
    const source = top.name || top.sourceName || 'Card';
    const base = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b205A:${k}`, () => ({ ...base(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : options[0]?.id ?? null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b205A:${k}`, () => ({ ...base(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    switch (e.kind) {
      case 'b205A-hoard': {
        const opps = inOrder(game, you.playerId).filter(q => q.playerId !== you.playerId);
        const mine = lib(you).slice(), theirs = new Map(opps.map(q => [q.playerId, lib(q).slice()]));
        const rounds = []; let life = Number(you.life || 0);
        for (let n = 0; n < 40; n++) {
          life -= 2; mine.splice(0, 2);
          const opp = opps.length > 1 ? playerOf(game, one(`hoard-opp:${n}`, you, 'Clash with which opponent?', opps.map(p => ({ id: p.playerId, label: p.displayName })))) : opps[0];
          const m = mine[0], t = opp ? theirs.get(opp.playerId)[0] : null;
          const mv = x => manaValueOf(definitionFor(game, x));
          const won = !!m && (!t || mv(m) > mv(t));
          const shown = `You reveal ${m ? `${nameOf(game, m)} (${mv(m)})` : 'nothing'}; ${opp?.displayName || 'they'} reveals ${t ? `${nameOf(game, t)} (${mv(t)})` : 'nothing'}. ${won ? 'You win.' : 'You do not win.'}`;
          const where = (who, card, k) => (card ? one(k, who, `${shown}\nPut ${nameOf(game, card)} on top or on the bottom of your library?`, [{ id: 'top', label: 'Keep it on top' }, { id: 'bottom', label: 'Put it on the bottom' }]) : 'top');
          const myBottom = where(you, m, `hoard-me:${n}`) === 'bottom';
          const theirBottom = opp ? where(opp, t, `hoard-them:${n}`) === 'bottom' : false;
          if (myBottom && m) { mine.shift(); mine.push(m); }
          if (theirBottom && t) { const list = theirs.get(opp.playerId); list.shift(); list.push(t); }
          rounds.push({ opponent: opp?.playerId || null, won, mine: myBottom ? m?.instanceId : null, theirs: theirBottom ? t?.instanceId : null });
          if (!won || life <= 0) break;   // at 0 or less you lose before anything more matters
        }
        bindings.b205Ahoard = rounds;
        break;
      }
      case 'b205A-strip': {
        const h = onField(game, bindings[e.bind]);
        if (!h) break;
        const take = {};
        for (const [kind, n] of Object.entries(h.card.counters || {})) {
          if (!(Number(n) > 0)) continue;
          const v = ask(`b205A:strip:${kind}`, () => ({ ...base(you), kind: 'number', prompt: `How many ${kind} counters do you remove from ${nameOf(game, h.card)}?`, min: 0, max: Number(n) }));
          take[kind] = Math.max(0, Math.min(Number(n), Math.floor(Number(v) || 0)));
        }
        bindings.b205Astrip = take;
        break;
      }
      case 'b205A-overseer': {
        const rows = questCounters(game, you.playerId);
        if (rows.reduce((n, c) => n + Number(c.counters.quest), 0) < 3) break;
        if (one('overseer-may', you, 'Remove three quest counters to put a +1/+1 counter on each creature you control (they gain vigilance)?', [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }]) !== 'yes') break;
        const taken = {};
        for (let i = 0; i < 3; i++) {
          const left = rows.filter(c => Number(c.counters.quest) - (taken[c.instanceId] || 0) > 0);
          const id = left.length === 1 ? left[0].instanceId : one(`overseer:${i}`, you, `Remove a quest counter from which permanent? (${i + 1} of 3)`, left.map(c => opt(game, c, `${Number(c.counters.quest) - (taken[c.instanceId] || 0)} quest counters`)));
          taken[id] = (taken[id] || 0) + 1;
        }
        bindings.b205Aoverseer = taken;
        break;
      }
      case 'b205A-isildur': {
        const h = onField(game, bindings[e.bind]);
        const q = h && playerOf(game, h.card.controllerId || h.player.playerId);
        if (!q) break;
        const hand = q.deck.hand || [], n = hand.length - 4;
        if (n > 0) {
          const got = many('isildur', q, `Exile ${n} card${n === 1 ? '' : 's'} from your hand.`, hand.map(x => opt(game, x)), n, n, { private: true });
          for (const x of hand) if (got.length < n && !got.includes(x.instanceId)) got.push(x.instanceId);
          bindings.b205Aisildur = { playerId: q.playerId, ids: got };
        }
        break;
      }
      case 'b205A-herald': {
        const rows = lib(you).slice(0, 8).filter(x => /\bAura\b/.test(subs(definitionFor(game, x))));
        if (!rows.length) break;
        const v = one('herald', you, 'You may cast an Aura spell from among the top eight cards without paying its mana cost.', [{ id: 'no', label: 'Don\u2019t cast' }, ...rows.map(x => opt(game, x))], { private: true });
        if (v !== 'no') bindings.b205Acast = v;
        break;
      }
      case 'b205A-portent': {
        const cards = lib(you).slice(0, Math.max(0, Math.floor(Number(bindings.X) || 0)));
        const picked = [];
        for (const t of CARD_TYPES) {
          const rows = cards.filter(x => !picked.includes(x.instanceId) && isType(definitionFor(game, x), t));
          if (!rows.length) continue;
          const v = one(`portent:${t}`, you, `Exile a ${t.toLowerCase()} card from among the revealed cards?`, [{ id: 'no', label: `No ${t.toLowerCase()} card` }, ...rows.map(x => opt(game, x))]);
          if (v !== 'no') picked.push(v);
        }
        bindings.b205Aportent = picked;
        if (picked.length >= 4) {
          const spells = cards.filter(x => picked.includes(x.instanceId) && !isType(definitionFor(game, x), 'Land'));
          if (spells.length) {
            const v = one('portent-cast', you, 'You may cast one of the exiled spells without paying its mana cost.', [{ id: 'no', label: 'Don\u2019t cast' }, ...spells.map(x => opt(game, x))]);
            if (v !== 'no') bindings.b205Acast = v;
          }
        }
        break;
      }
      case 'b205A-witch': {
        const pool = [...exiledWith(game, bindings.sourceId), ...lib(you).slice(0, 2)];
        const rows = pool.filter(x => { const d = definitionFor(game, x); return x.ownerId === you.playerId && !isType(d, 'Land') && (!isType(d, 'Creature') || /\bHero\b/.test(subs(d))); });
        if (!rows.length) break;
        const v = one('witch', you, 'You may cast a Hero or noncreature spell from among the cards exiled with Scarlet Witch without paying its mana cost.', [{ id: 'no', label: 'Don\u2019t cast' }, ...rows.map(x => opt(game, x))], { private: true });
        if (v !== 'no') bindings.b205Acast = v;
        break;
      }
      case 'b205A-oskar': {
        const card = (you.deck.graveyard || []).find(x => x.instanceId === bindings.eventCard);
        const cost = card && definitionFor(game, card)?.manaCost;
        if (!cost) break;
        if (one('oskar', you, `Cast ${nameOf(game, card)} from your graveyard (paying ${cost})?`, [{ id: 'no', label: 'No' }, { id: 'yes', label: `Cast it for ${cost}` }]) === 'yes') bindings.b205Acast = card.instanceId;
        break;
      }
      case 'b205A-sivriss': {
        const cards = lib(you).slice(), pays = {};
        inOrder(game, you.playerId).filter(q => q.playerId !== you.playerId).forEach((q, i) => {
          const card = cards[i];
          if (!card) return;
          if (Number(q.life || 0) < 3) { pays[q.playerId] = false; return; }
          pays[q.playerId] = one(`sivriss:${q.playerId}`, q, `${you.displayName} mills ${nameOf(game, card)}. Pay 3 life to stop it returning to their hand?`, [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Pay 3 life' }]) === 'yes';
        });
        bindings.b205Apays = pays;
        break;
      }
      case 'b205A-queller': {
        const cards = [].concat(bindings.eventLinked || []).map(id => locateCardInGame(game, id)).filter(h => h?.zone === 'exile' && !isType(definitionFor(game, h.card), 'Land'));
        for (const h of cards) {
          const q = playerOf(game, h.card.ownerId);
          if (!q) continue;
          if (one(`queller:${h.card.instanceId}`, q, `Cast ${nameOf(game, h.card)} without paying its mana cost?`, [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Cast it' }]) === 'yes')
            (bindings.b205Aqueller = bindings.b205Aqueller || []).push({ playerId: q.playerId, instanceId: h.card.instanceId });
        }
        break;
      }
    }
  }
}

/** effects.js dispatch for every b205A- kind. run(effects) applies them as this controller's. */
export function applyB205A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), k = effect.kind;
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  if (k === 'b205A-plea') {
    const id = bindings[effect.bind], h = id && locateCardInGame(game, id);
    if (h?.zone !== 'graveyard') return true;
    const power = Number(definitionFor(game, h.card)?.power);
    if (!(Number.isFinite(power) ? power : 0) && !Number.isFinite(Number(bindings.sacrificedPower))) return true;
    if (!Number.isFinite(Number(bindings.sacrificedPower)) || (Number.isFinite(power) ? power : 0) > Number(bindings.sacrificedPower)) { notes.push(`${nameOf(game, h.card)} has more power than the sacrificed creature: it stays.`); return true; }
    run([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield', tapped: false }]);
  } else if (k === 'b205A-if-dungeon') {
    if (Number(me?.dungeonsCompleted || me?.counters?.dungeonsCompleted || 0) > 0) run(effect.then);
    else notes.push('No dungeon completed.');
  } else if (k === 'b205A-hoard') {
    for (const round of bindings.b205Ahoard || []) {
      run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }, { kind: 'draw', scope: 'you', amount: 2 }]);
      const opp = playerOf(game, round.opponent);
      for (const [who, id] of [[me, round.mine], [opp, round.theirs]]) {
        const i = who && id ? lib(who).findIndex(x => x.instanceId === id) : -1;
        if (i >= 0) { const [card] = lib(who).splice(i, 1); lib(who).push(card); }
      }
      emit({ type: 'clash', playerId: controllerId, controllerId, opponentId: round.opponent, won: round.won });
      notes.push(`${me.displayName} clashes with ${opp?.displayName || 'an opponent'} and ${round.won ? 'wins' : 'does not win'}.`);
    }
  } else if (k === 'b205A-strip') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    for (const [kind, n] of Object.entries(bindings.b205Astrip || {})) {
      if (!(n > 0)) continue;
      h.card.counters[kind] = Math.max(0, Number(h.card.counters[kind] || 0) - n);
      if (!h.card.counters[kind]) delete h.card.counters[kind];
      emit({ type: 'counter-removed', targetId: h.card.instanceId, counter: kind, amount: n, controllerId });
      notes.push(`${n} ${kind} counter${n === 1 ? '' : 's'} removed from ${nameOf(game, h.card)}.`);
    }
  } else if (k === 'b205A-overseer') {
    const taken = bindings.b205Aoverseer;
    if (!taken) return true;
    for (const [id, n] of Object.entries(taken)) {
      const h = onField(game, id);
      if (!h) return true;
      h.card.counters.quest = Math.max(0, Number(h.card.counters.quest || 0) - n);
      if (!h.card.counters.quest) delete h.card.counters.quest;
      emit({ type: 'counter-removed', targetId: id, counter: 'quest', amount: n, controllerId });
    }
    notes.push('Three quest counters removed.');
    run(effect.then);
  } else if (k === 'b205A-isildur') {
    run([effect.destroy]);
    const pick = bindings.b205Aisildur, q = pick && playerOf(game, pick.playerId);
    if (!q) return true;
    let n = 0;
    for (const id of pick.ids) if ((q.deck.hand || []).some(x => x.instanceId === id)) { move(id, 'exile'); n++; }
    if (n) notes.push(`${q.displayName} exiles ${n} card${n === 1 ? '' : 's'} from their hand.`);
  } else if (k === 'b205A-herald') {
    const top = lib(me).slice(0, 8);
    for (const card of top) move(card.instanceId, 'exile');
    const rest = shuffled(top.filter(x => x.instanceId !== bindings.b205Acast));
    for (const card of rest) if ((me.deck.exile || []).some(x => x.instanceId === card.instanceId)) move(card.instanceId, 'library');
    notes.push(`${me.displayName} exiles the top ${top.length} cards; the rest go to the bottom of the library in a random order.`);
    if (bindings.b205Acast) freeCast(game, controllerId, bindings.b205Acast);
  } else if (k === 'b205A-portent') {
    const top = lib(me).slice(0, Math.max(0, Math.floor(Number(bindings.X) || 0))), picked = bindings.b205Aportent || [];
    notes.push(`${me.displayName} reveals ${top.map(x => nameOf(game, x)).join(', ') || 'nothing'}.`);
    for (const card of top) move(card.instanceId, picked.includes(card.instanceId) ? 'exile' : 'graveyard');
    for (const id of picked) if (id !== bindings.b205Acast && (me.deck.exile || []).some(x => x.instanceId === id)) move(id, 'hand');
    if (bindings.b205Acast) freeCast(game, controllerId, bindings.b205Acast);
  } else if (k === 'b205A-witch') {
    for (const card of lib(me).slice(0, 2)) { card.faceDownExile = true; move(card.instanceId, 'exile'); }
    const h = bindings.b205Acast && locateCardInGame(game, bindings.b205Acast);
    if (h?.zone === 'exile') { h.card.faceDownExile = false; freeCast(game, controllerId, h.card.instanceId); }
  } else if (k === 'b205A-oskar') {
    const card = (me.deck.graveyard || []).find(x => x.instanceId === bindings.b205Acast);
    if (card) freeCast(game, controllerId, card.instanceId, { cost: definitionFor(game, card).manaCost, label: 'Cast from the graveyard' });
  } else if (k === 'b205A-sivriss') {
    const opps = inOrder(game, controllerId).filter(q => q.playerId !== controllerId);
    for (const q of opps) {
      const card = lib(me)[0];
      if (!card) break;
      move(card.instanceId, 'graveyard', { moveReason: 'mill' });
      emit({ type: 'mill', playerId: controllerId, controllerId, amount: 1, sourceId: card.instanceId });
      if (bindings.b205Apays?.[q.playerId]) { run([{ kind: 'life', playerId: q.playerId, scope: 'player', amount: 3, deltaSign: -1 }]); notes.push(`${q.displayName} pays 3 life: ${nameOf(game, card)} stays in the graveyard.`); }
      else if ((me.deck.graveyard || []).some(x => x.instanceId === card.instanceId)) { move(card.instanceId, 'hand'); notes.push(`${nameOf(game, card)} returns to ${me.displayName}'s hand.`); }
    }
  } else if (k === 'b205A-foretold') {
    const h = onField(game, bindings.sourceId);
    if (!h) return true;
    const id = h.card.instanceId;
    move(id, 'exile');
    const x = locateCardInGame(game, id);
    if (x?.zone === 'exile' && !x.card.token) { x.card.foretold = true; x.card.foretoldTurn = game.turnNumber; x.card.faceDownExile = true; notes.push('It is exiled face down and becomes foretold.'); }
  } else if (k === 'b205A-exile-spell') {
    const i = (game.stack || []).findIndex(x => x.id === bindings[effect.bind] && x.kind === 'spell');
    if (i < 0) return true;
    const [obj] = game.stack.splice(i, 1), owner = playerOf(game, obj.card.ownerId) || playerOf(game, obj.controllerId);
    delete obj.card.exileInsteadOfGraveyard;
    obj.card.zone = 'exile'; obj.card.controllerId = owner.playerId; owner.deck.exile.push(obj.card);
    const src = onField(game, bindings.sourceId);
    if (src) { obj.card.exiledBy = src.card.instanceId; src.card.linkedExile = [...exiledWith(game, src.card.instanceId).map(x => x.instanceId).filter(id => id !== obj.card.instanceId), obj.card.instanceId]; }
    notes.push(`${obj.label || nameOf(game, obj.card)} is exiled.`);
  } else if (k === 'b205A-queller') {
    for (const x of bindings.b205Aqueller || []) if (locateCardInGame(game, x.instanceId)?.zone === 'exile') freeCast(game, x.playerId, x.instanceId);
  }
  return true;
}
