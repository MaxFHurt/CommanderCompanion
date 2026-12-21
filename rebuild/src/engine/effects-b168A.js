// Phase 14 batch 58 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Herigast, Erupting Nullkite: "you may exile your hand. If you do, draw three cards." (yes/no first; an empty hand still counts as done)
//  - Veteran Explorer: "each player may search their library for up to two basic land cards, put them onto the battlefield, then shuffle."
//    (every player, you first, picks up to N basic lands from their OWN library; all enter, then every player who looked shuffles)
//  - Kynaios and Tiro of Meletis: "draw a card. Each player may put a land card from their hand onto the battlefield, then each opponent
//    who didn't draws a card." (didn't = put no land onto the battlefield this way)
import { definitionFor, moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const rotated = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const isBasic = (game, c) => /\bBasic\b/i.test(String(definitionFor(game, c)?.typeLine || '')) && /\bLand\b/i.test(String(definitionFor(game, c)?.typeLine || ''));
const isLand = (game, c) => /\bland\b/i.test(String(definitionFor(game, c)?.typeLine || ''));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB168A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;

  // ---- Herigast: may exile your hand; only if you do, draw ----
  if ((m = s.match(/^you may exile your hand\. if you do, draw (a|one|two|three|four|five|six|seven) cards?\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()];
    return done([{ kind: 'condition', test: 'chosen', bind: 'b168Aexile', skip: 2 }, { kind: 'b168A-exile-hand' }, { kind: 'draw', scope: 'you', amount: n }],
      [{ kind: 'yes-no', bind: 'b168Aexile', label: 'Exile your hand?' }]);
  }

  // ---- Veteran Explorer ----
  if ((m = s.match(/^each player may search their library for up to (a|one|two|three|four) basic land cards?, put (?:it|them) onto the battlefield(?: (tapped))?, then shuffles?\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()];
    return done([{ kind: 'b168A-each-search', bind: 'b168Asearch', amount: n, tapped: !!m[2] }], [{ kind: 'b168A-each-search', bind: 'b168Asearch', amount: n }]);
  }

  // ---- Kynaios and Tiro of Meletis ----
  if (/^draw a card\. each player may put a land card from their hand onto the battlefield, then each opponent who didn't draws a card\.?$/i.test(s))
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b168A-each-land', bind: 'b168Aland' }], [{ kind: 'b168A-each-land', bind: 'b168Aland' }]);
  return null;
}

/** Apply the b168A-... effect kinds. Returns true when the effect was handled. */
export function applyB168A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (k === 'b168A-exile-hand') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const ids = (me?.deck?.hand || []).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${me?.displayName || 'You'} exile${ids.length ? 's' : ''} ${ids.length} card${ids.length === 1 ? '' : 's'} from hand.`);
    return true;
  }
  if (k === 'b168A-each-search') {
    const picks = bindings[effect.bind] || {};
    for (const q of rotated(game, controllerId)) {
      const ids = [].concat(picks[q.playerId] || []).slice(0, effect.amount);
      for (const id of ids) {
        const c = (q.deck?.remainingLibrary || []).find(x => x.instanceId === id);
        if (!c || !isBasic(game, c)) continue;
        moveCard(game, id, 'battlefield', { controllerId: q.playerId, tapped: !!effect.tapped, onEvent: emit });
        notes.push(`${q.displayName} puts ${definitionFor(game, c)?.name || 'a basic land'} onto the battlefield.`);
      }
      shuffleLibrary(q.deck);
      emit({ type: 'library-shuffled', playerId: q.playerId, controllerId: q.playerId });
      notes.push(`${q.displayName} shuffles their library.`);
    }
    return true;
  }
  if (k === 'b168A-each-land') {
    const picks = bindings[effect.bind] || {};
    const put = new Set();
    for (const q of rotated(game, controllerId)) {
      const id = picks[q.playerId];
      const c = id && (q.deck?.hand || []).find(x => x.instanceId === id);
      if (!c || !isLand(game, c)) { notes.push(`${q.displayName} puts no land onto the battlefield.`); continue; }
      moveCard(game, id, 'battlefield', { controllerId: q.playerId, onEvent: emit });
      const now = (q.deck?.battlefield || []).some(x => x.instanceId === id);
      if (now) put.add(q.playerId);
      notes.push(`${q.displayName} puts ${definitionFor(game, c)?.name || 'a land'} onto the battlefield.`);
    }
    for (const q of rotated(game, controllerId)) {
      if (q.playerId === controllerId || put.has(q.playerId)) continue;
      bindings.__b168Ap = q.playerId;
      run([{ kind: 'draw', scope: 'you', amount: 1, bind: '__b168Ap' }]);
    }
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB168A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b168A-each-land') {
    // Kynaios and Tiro: like Show and Tell, but the card you draw first may be the land (it is the top card of your library now)
    const name = ctx?.sourceName || 'the ability', picks = {}, me = ctx?.player?.playerId;
    for (const q of rotated(game, me)) {
      const top = q.playerId === me ? (q.deck?.remainingLibrary || [])[0] : null;
      const rows = [...(q.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId), ...(top ? [top] : [])].filter(c => isLand(game, c));
      if (!rows.length) continue;
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${q.displayName}`,
        prompt: `${q.displayName}: you may put a land card from your hand onto the battlefield.`,
        options: rows.map(c => util.cardOption(game, c, q, c === top ? 'The card you will draw' : 'In your hand')), allowNone: true, noneLabel: 'None' }));
      if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.kind !== 'b168A-each-search') return false;
  const name = ctx?.sourceName || 'the ability', picks = {};
  for (const q of rotated(game, ctx?.player?.playerId)) {
    const rows = (q.deck?.remainingLibrary || []).filter(c => isBasic(game, c));
    if (!rows.length) continue;
    const pick = [].concat(ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${name} — ${q.displayName}`,
      prompt: `${q.displayName}: you may search your library for up to ${req.amount} basic land card${req.amount === 1 ? '' : 's'} and put ${req.amount === 1 ? 'it' : 'them'} onto the battlefield.`,
      options: rows.map(c => util.cardOption(game, c, q, 'In your library')), min: 0, max: Math.min(req.amount, rows.length) })) || []);
    picks[q.playerId] = pick.filter(id => rows.some(c => c.instanceId === id)).slice(0, req.amount);
  }
  bindings[req.bind] = picks;
  return true;
}
