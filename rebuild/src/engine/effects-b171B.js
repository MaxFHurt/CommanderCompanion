// Phase 14 batch 61 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Avatar of Growth: "each player searches their library for up to two basic land cards, puts them onto the battlefield, then shuffles."
//    (the b168A each-player search: every player, you first, picks up to N basic lands from their OWN library)
//  - Thousand Winds: "return all other tapped creatures to their owners' hands." (every tapped creature but the source)
//  - Backlash: "Tap target untapped creature. That creature deals damage equal to its power to its controller." (controller read before the tap)
//  - Teachings of the Archaics: "If an opponent has more cards in hand than you, draw two cards. Draw three cards instead if an opponent has at
//    least four more cards in hand than you." (one check as it resolves: gap >= 4 draws three, any opponent ahead draws two, else nothing)
//  - Distorted Curiosity: "Corrupted — This spell costs {2} less to cast if an opponent has three or more poison counters." + plain text
//    (casting.js costChanges calls costLessB171B; the line is a cost line, the rest compiles on its own)
//  - Thornplate Intimidator: "Target opponent loses 3 life unless they sacrifice a nonland permanent (of their choice) or discard a card."
//    (that opponent picks one of three: lose the life, sacrifice a nonland permanent they control, discard a card)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const bareLine = l => String(l || '').replace(/\([^()]*\)/g, '').trim();
const reCorrupted = /^Corrupted — This spell costs \{(\d+)\} less to cast if an opponent has three or more poison counters\.?$/i;
const isNonlandPermanent = (game, c) => !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB171B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;

  // ---- Avatar of Growth ----
  if ((m = s.match(/^each player searches their library for up to (a|one|two|three|four) basic land cards?, puts? (?:it|them) onto the battlefield, then shuffles\.?$/i))) {
    const n = NUM[m[1].toLowerCase()];
    return done([{ kind: 'b168A-each-search', bind: 'b171Bsearch', amount: n, tapped: false }], [{ kind: 'b168A-each-search', bind: 'b171Bsearch', amount: n }]);
  }

  // ---- Thousand Winds ----
  if (/^return all other tapped creatures to their owners' hands\.?$/i.test(s))
    return done([{ kind: 'zone-each', scope: 'all', filter: 'creature|tapped', to: 'hand', destroy: false, notSource: true }]);

  // ---- Backlash ----
  if (compileFn && /^tap target untapped creature\. that creature deals damage equal to its power to its controller\.?$/i.test(s)) {
    const r = compileFn('Tap target untapped creature.', { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.requirements.length !== 1 || q.kind !== 'target' || !/untapped creature/.test(q.scope)) return null;
    const bind = q.bind, as = `controllerOf${bind}`;
    return done([{ kind: 'remember-controller', bind, as }, r.effects[0], { kind: 'damage', amount: { kind: 'bound-power', bind }, bind: as, sourceName: 'That creature' }], r.requirements);
  }

  // ---- Teachings of the Archaics ----
  if ((m = s.match(/^if an opponent has more cards in hand than you, draw (a|one|two|three) cards?\. draw (two|three|four|five) cards? instead if an opponent has at least (two|three|four|five|six) more cards in hand than you\.?$/i)))
    return done([{ kind: 'b171B-draw-gap', base: NUM[m[1].toLowerCase()], more: NUM[m[2].toLowerCase()], gap: NUM[m[3].toLowerCase()] }]);

  // ---- Distorted Curiosity: a cost line first, then ordinary text ----
  if (compileFn && /^Corrupted — This spell costs \{\d+\} less to cast if an opponent has three or more poison counters\.\s*\n/.test(String(text).replace(/\s*\([^()]*\)/g, '').trim())) {
    const rest = compileFn(String(text).trim().replace(/^[^\n]*\n/, ''), { sourceName });
    return ok(rest) ? rest : null;
  }

  // ---- Thornplate Intimidator ----
  if (/^target opponent loses (\d+) life unless they sacrifice a nonland permanent(?: of their choice)? or discard a card\.?$/i.test(s)) {
    const n = Number(s.match(/loses (\d+)/i)[1]);
    return done([{ kind: 'b171B-opp-unless', playerBind: 'player0', bind: 'unlessB171B', amount: n }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b171B-opp-choice', bind: 'unlessB171B', playerBind: 'player0', amount: n }]);
  }
  return null;
}

/** For the rules audit (effects-b116C staticAutoB116C): the cost line casting.js applies. */
export function staticAutoB171B(line) { return reCorrupted.test(bareLine(line)); }

/** casting.js: how much less this spell costs now (Distorted Curiosity: an opponent has three or more poison counters). */
export function costLessB171B(game, player, card, def) {
  let n = 0;
  for (const l of String(def?.oracleText || '').split('\n')) {
    const m = bareLine(l).match(reCorrupted);
    if (m && (game.players || []).some(p => p.playerId !== player.playerId && !p.eliminated && Number(p.poison || 0) >= 3)) n += Number(m[1]);
  }
  return n;
}

/** Effects: returns true when handled. */
export function applyB171B(game, controllerId, effect, bindings, notes, run, emit) {
  if (effect.kind === 'b171B-draw-gap') {
    const mine = (playerOf(game, controllerId)?.deck?.hand || []).length;
    const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated).map(p => (p.deck?.hand || []).length);
    const n = opps.some(h => h >= mine + effect.gap) ? effect.more : opps.some(h => h > mine) ? effect.base : 0;
    if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
    else notes.push('No opponent has more cards in hand: nothing happens.');
    return true;
  }
  if (effect.kind === 'b171B-opp-unless') {
    const pid = bindings[effect.playerBind];
    const p = playerOf(game, pid);
    if (!p) return true;
    const a = (bindings[effect.bind] || {})[pid] || { mode: 'life' };
    if (a.mode === 'sacrifice' && (p.deck.battlefield || []).some(c => c.instanceId === a.id && isNonlandPermanent(game, c))) {
      const name = definitionFor(game, locateCardInGame(game, a.id)?.card)?.name || 'a permanent';
      moveCard(game, a.id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${p.displayName} sacrifices ${name}.`);
    } else if (a.mode === 'discard' && p.deck.hand.some(c => c.instanceId === a.id)) {
      run([{ kind: 'discard', playerId: pid, amount: 1, cardIds: [a.id] }]);
    } else {
      bindings.__b171Bp = pid;
      run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b171Bp' }]);
      notes.push(`${p.displayName} loses ${effect.amount} life.`);
    }
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB171B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b171B-opp-choice') return false;
  const name = ctx?.sourceName || 'Effect';
  const q = playerOf(game, bindings[req.playerBind]);
  const out = {};
  bindings[req.bind] = out;
  if (!q) return true;
  const perms = (q.deck.battlefield || []).filter(c => isNonlandPermanent(game, c)), hand = q.deck.hand || [];
  const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
  if (perms.length) options.push({ id: 'sacrifice', label: 'Sacrifice a nonland permanent' });
  if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
  const mode = options.length === 1 ? 'life' : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you sacrifice a nonland permanent or discard a card.`, options }));
  let id = null, chosen = 'life';
  if (mode === 'sacrifice' && perms.length) { chosen = 'sacrifice'; id = perms.length === 1 ? perms[0].instanceId : ask(`${key}:${q.playerId}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a nonland permanent to sacrifice.', options: perms.map(c => util.cardOption(game, c, q, 'Sacrifice this permanent')) })); }
  else if (mode === 'discard' && hand.length) { chosen = 'discard'; id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:${q.playerId}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard.', options: hand.map(c => util.cardOption(game, c, q, 'Your hand')) })); }
  out[q.playerId] = { mode: chosen, id };
  return true;
}
