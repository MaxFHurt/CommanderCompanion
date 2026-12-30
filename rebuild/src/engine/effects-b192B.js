// Card rules batch 82 (agent B, fifth pass): the most popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';

const playersOf = game => game.players || [];
const playerOf = (game, id) => playersOf(game).find(p => p.playerId === id) || null;
const alive = game => playersOf(game).filter(p => !p.eliminated);
/** Living players in turn order starting after (or with) `id`. */
const fromPlayer = (game, id, include) => { const all = playersOf(game), at = all.findIndex(p => p.playerId === id); return all.map((_, i) => all[(at + (include ? 0 : 1) + i) % all.length]).filter(p => p && !p.eliminated && (include || p.playerId !== id)); };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export function wholeB192B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!s) return null;
  if (typeof process !== 'undefined' && process.env?.B192B_TRACE) console.log('TRACE', JSON.stringify(s), sourceName);
  const c = t => (compileFn ? compileFn(t, { sourceName }) : null);
  let m;

  // Urza's Bauble
  if (/^look at a card at random in target player's hand\. you draw a card at the beginning of the next turn's upkeep$/i.test(s)) {
    const d = c("You draw a card at the beginning of the next turn's upkeep.");
    return ok(d) && !d.requirements.length ? done([{ kind: 'b192B-peek-random', bind: 'peek192B' }, ...d.effects], [{ kind: 'player', bind: 'peek192B', scope: 'player', label: 'target player' }]) : null;
  }
  // Nine-Lives Familiar
  if (/^if it had a revival counter on it, return it to the battlefield with one fewer revival counter on it at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'b192B-nine-lives' }]);
  // Court of Ambition
  if (/^each opponent loses 3 life unless they discard a card\. if you're the monarch, instead each opponent loses 6 life unless they discard two cards$/i.test(s))
    return done([{ kind: 'b192B-court-ambition', bind: 'court192B' }]);
  // Professor Onyx -8
  if (/^each opponent may discard a card\. if they don't, they lose 3 life\. repeat this process six more times$/i.test(s))
    return done([{ kind: 'b192B-onyx', bind: 'onyx192B', rounds: 7 }]);
  // Ral, Crackling Wit -10
  if ((m = s.match(/^draw three cards\. you get an emblem with "(instant and sorcery spells you cast have storm\.)"$/i)))
    return done([{ kind: 'draw', scope: 'you', amount: 3 }, { kind: 'emblem', text: 'Instant and sorcery spells you cast have storm.' }]);
  // Oblivion Sower (cast trigger)
  if (/^(?:when you cast this spell, )?target opponent exiles the top four cards of their library, then you may put any number of land cards that player owns from exile onto the battlefield under your control$/i.test(s))
    return done([{ kind: 'b115A-exile-top', playerBind: 'player0', amount: 4, half: null }, { kind: 'b192B-sower', playerBind: 'player0', bind: 'sow192B' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  // Settle the Wreckage
  if (/^exile all attacking creatures target player controls\. that player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle$/i.test(s)) {
    const a = c('Exile all attacking creatures target player controls.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'zone-each' && a.requirements.length === 1
      ? done([{ kind: 'b192B-settle-count', playerBind: a.requirements[0].bind }, a.effects[0], { kind: 'b192B-settle', playerBind: a.requirements[0].bind, bind: 'settle192B' }], a.requirements) : null;
  }
  // Druid of Purification
  if (/^starting with you, each player may choose an artifact or enchantment you don't control\. destroy each permanent chosen this way$/i.test(s))
    return done([{ kind: 'b192B-purify', bind: 'purify192B' }]);
  // Slaughter the Strong
  if (/^each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control$/i.test(s))
    return done([{ kind: 'b192B-slaughter', bind: 'slaughter192B', limit: 4 }]);
  // Agitator Ant
  if (/^each player may put two \+1\/\+1 counters on a creature they control\. goad each creature that had counters put on it this way$/i.test(s))
    return done([{ kind: 'b192B-ant', bind: 'ant192B' }]);
  return null;
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB192B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b192B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} — ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b192B:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b192B:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    const creatures = p => (p.deck.battlefield || []).filter(c => !c.phasedOut && (c.faceDownKind || isType(definitionFor(game, c), 'Creature')));
    switch (e.kind) {
      case 'b192B-court-ambition': {
        const monarch = (you.statuses || []).includes('Monarch'), need = monarch ? 2 : 1, lose = monarch ? 6 : 3;
        const out = { lose, need, by: {} };
        for (const q of fromPlayer(game, you.playerId)) {
          const hand = q.deck.hand || [];
          if (hand.length < need) continue;
          const mode = one(`court:${q.playerId}`, q, `${q.displayName}: you lose ${lose} life unless you discard ${need === 1 ? 'a card' : 'two cards'}.`, [{ id: 'life', label: `Lose ${lose} life` }, { id: 'discard', label: need === 1 ? 'Discard a card' : 'Discard two cards' }]);
          if (mode !== 'discard') continue;
          const ids = hand.length === need ? hand.map(c => c.instanceId) : many(`court:${q.playerId}:cards`, q, `Choose ${need === 1 ? 'a card' : 'two cards'} to discard.`, hand.map(c => opt(game, c, 'Your hand')), need, need, { private: true });
          if (ids.length === need) out.by[q.playerId] = ids;
        }
        bindings[e.bind] = out;
        break;
      }
      case 'b192B-onyx': {
        const rounds = [], gone = new Set();
        for (let n = 0; n < e.rounds; n++) {
          const row = {};
          for (const q of fromPlayer(game, you.playerId)) {
            const hand = (q.deck.hand || []).filter(c => !gone.has(c.instanceId));
            if (!hand.length) continue;
            const v = one(`onyx:${n}:${q.playerId}`, q, `Round ${n + 1} of ${e.rounds}: discard a card, or lose 3 life.`, hand.map(c => opt(game, c, 'Discard this')), { private: true, allowNone: true, noneLabel: 'Lose 3 life' });
            if (v) { row[q.playerId] = v; gone.add(v); }
          }
          rounds.push(row);
        }
        bindings[e.bind] = rounds;
        break;
      }
      case 'b192B-sower': {
        const them = playerOf(game, bindings[e.playerBind]);
        if (!them) break;
        // What is in exile already, and the four that are about to be.
        const rows = [...playersOf(game).flatMap(p => p.deck.exile || []).filter(c => (c.ownerId || them.playerId) === them.playerId && !c.faceDownKind && !c.faceDown && isType(definitionFor(game, c), 'Land')),
          ...(them.deck.remainingLibrary || []).slice(0, 4).filter(c => isType(definitionFor(game, c), 'Land'))].map(c => opt(game, c, `${them.displayName}'s card`));
        bindings[e.bind] = many('sower', you, `Put any number of ${them.displayName}'s land cards from exile (including the four being exiled) onto the battlefield under your control.`, rows, 0, rows.length);
        break;
      }
      case 'b192B-settle': {
        const them = playerOf(game, bindings[e.playerBind]);
        if (!them) break;
        const n = creatures(them).filter(c => (game.combatState?.attackers || []).some(a => a.instanceId === c.instanceId)).length;
        const rows = (them.deck.remainingLibrary || []).filter(c => { const d = definitionFor(game, c); return /\bBasic\b/.test(headOf(d)) && isType(d, 'Land'); }).map(c => opt(game, c));
        bindings[e.bind] = n && rows.length ? many('settle', them, `${them.displayName}: you may search your library for up to ${n} basic land card${n === 1 ? '' : 's'}; they enter tapped.`, rows, 0, Math.min(n, rows.length), { private: true, searchable: true }) : [];
        break;
      }
      case 'b192B-purify': {
        const picks = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          const rows = alive(game).filter(p => p.playerId !== you.playerId).flatMap(p => (p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return !c.phasedOut && !c.faceDownKind && (isType(d, 'Artifact') || isType(d, 'Enchantment')) && !picks.includes(c.instanceId); }).map(c => opt(game, c, p.displayName)));
          if (!rows.length) break;
          const v = one(`purify:${q.playerId}`, q, `${q.displayName}: you may choose an artifact or enchantment ${you.displayName} doesn't control; it is destroyed.`, rows, { allowNone: true, noneLabel: 'None' });
          if (v) picks.push(v);
        }
        bindings[e.bind] = picks;
        break;
      }
      case 'b192B-slaughter': {
        const keep = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          let left = e.limit; const mine = creatures(q).map(c => ({ c, power: effectivePower(c, definitionFor(game, c), game) }));
          for (let i = 0; i <= mine.length; i++) {
            const rows = mine.filter(x => !keep.includes(x.c.instanceId) && x.power <= left).map(x => opt(game, x.c, `Power ${x.power}`));
            if (!rows.length) break;
            const v = one(`slaughter:${q.playerId}:${i}`, q, `${q.displayName}: keep a creature (power ${left} left of ${e.limit}), or stop. Creatures you don't keep are sacrificed.`, rows, { allowNone: true, noneLabel: 'Stop' });
            if (!v) break;
            keep.push(v); left -= mine.find(x => x.c.instanceId === v).power;
          }
        }
        bindings[e.bind] = keep;
        break;
      }
      case 'b192B-ant': {
        const picks = [];
        for (const q of fromPlayer(game, you.playerId, true)) {
          const rows = creatures(q).map(c => opt(game, c));
          if (!rows.length) continue;
          const v = one(`ant:${q.playerId}`, q, `${q.displayName}: you may put two +1/+1 counters on a creature you control (it becomes goaded).`, rows, { allowNone: true, noneLabel: 'None' });
          if (v) picks.push(v);
        }
        bindings[e.bind] = picks;
        break;
      }
    }
  }
}

/** effects.js: the effects. `run(effects, extra, who)` applies ordinary effects, `emit` sends events. */
export function applyB192B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const sacrifice = (p, id) => { const h = onField(game, id); if (!h) return; notes.push(`${p.displayName} sacrifices ${nameOf(game, h.card)}.`); move(id, 'graveyard', { moveReason: 'sacrifice' }); };
  const discard = (p, ids) => run([{ kind: 'discard', playerId: p.playerId, amount: ids.length, cardIds: ids }]);
  const lose = (p, n) => { run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], null, p.playerId); };
  switch (effect.kind) {
    case 'b192B-peek-random': {
      const p = playerOf(game, bindings[effect.bind]);
      if (!p) return;
      const hand = p.deck.hand || [];
      if (!hand.length) { notes.push(`${p.displayName} has no cards in hand.`); return; }
      notes.push(`${me.displayName} looks at a card at random in ${p.displayName}'s hand: ${nameOf(game, hand[Math.floor(Math.random() * hand.length)])}.`);
      return;
    }
    case 'b192B-nine-lives': {
      const n = Number(bindings.eventCounters?.revival || 0), id = bindings.eventCard;
      const at = id && locateCardInGame(game, id);
      if (n > 0 && at?.zone === 'graveyard') run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b192B-nine-lives-return', cardId: id, revival: n - 1 }], requirements: [] }]);
      return;
    }
    case 'b192B-nine-lives-return': {
      const at = locateCardInGame(game, effect.cardId);
      if (at?.zone !== 'graveyard') return;
      move(effect.cardId, 'battlefield');
      const now = onField(game, effect.cardId);
      if (!now) return;
      if (effect.revival > 0) now.card.counters = { ...(now.card.counters || {}), revival: effect.revival };
      notes.push(`${nameOf(game, now.card)} returns with ${effect.revival} revival counter${effect.revival === 1 ? '' : 's'}.`);
      return;
    }
    case 'b192B-court-ambition': {
      const a = bindings[effect.bind];
      if (!a) return;
      for (const p of fromPlayer(game, controllerId)) {
        const ids = (a.by?.[p.playerId] || []).filter(id => p.deck.hand.some(c => c.instanceId === id));
        if (ids.length === a.need) discard(p, ids); else lose(p, a.lose);
      }
      return;
    }
    case 'b192B-onyx': {
      for (const row of bindings[effect.bind] || []) for (const p of fromPlayer(game, controllerId)) {
        const id = row[p.playerId];
        if (id && p.deck.hand.some(c => c.instanceId === id)) discard(p, [id]); else lose(p, 3);
      }
      return;
    }
    case 'b192B-sower': {
      const them = playerOf(game, bindings[effect.playerBind]);
      for (const id of bindings[effect.bind] || []) {
        const at = locateCardInGame(game, id);
        if (at?.zone !== 'exile' || (at.card.ownerId && at.card.ownerId !== them?.playerId)) continue;
        notes.push(`${me.displayName} puts ${nameOf(game, at.card)} onto the battlefield.`);
        move(id, 'battlefield', { controllerId });
      }
      return;
    }
    case 'b192B-settle-count': return;
    case 'b192B-settle': {
      const them = playerOf(game, bindings[effect.playerBind]);
      const ids = (bindings[effect.bind] || []).filter(id => them?.deck.remainingLibrary.some(c => c.instanceId === id));
      if (!them || !ids.length) return;
      for (const id of ids) { move(id, 'battlefield', { controllerId: them.playerId, tapped: true }); }
      shuffleLibrary(them.deck);
      notes.push(`${them.displayName} searches for ${ids.length} basic land card${ids.length === 1 ? '' : 's'} and shuffles.`);
      return;
    }
    case 'b192B-purify': {
      for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ kind: 'destroy', bind: '__purify192B' }], { __purify192B: id });
      return;
    }
    case 'b192B-slaughter': {
      const keep = new Set(bindings[effect.bind] || []);
      const rows = fromPlayer(game, controllerId, true).flatMap(p => (p.deck.battlefield || []).filter(c => !c.phasedOut && !keep.has(c.instanceId) && (c.faceDownKind || isType(definitionFor(game, c), 'Creature'))).map(c => ({ p, id: c.instanceId })));
      for (const x of rows) sacrifice(x.p, x.id);
      return;
    }
    case 'b192B-ant': {
      for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ kind: 'counter', bind: '__ant192B', counter: '+1/+1', amount: 2 }, { kind: 'goad', bind: '__ant192B' }], { __ant192B: id });
      return;
    }
  }
}
