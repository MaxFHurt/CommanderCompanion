// Phase 14 batch 63 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Archangel's Light: "<clause>, then shuffle your graveyard into your library." (the first clause is read by the normal reader; the shuffle runs after it)
//  - Credit Voucher: "Shuffle any number of cards from your hand into your library, then draw that many cards." (b173C-hand-shuffle-draw)
//  - Armored Kincaller: "You may reveal a <Type> card from your hand. If you do or if you control another <Type>, <result>."
import { moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB173C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Archangel's Light: a life gain counted from the graveyard, then the graveyard is shuffled in (the count is taken first).
  if ((m = s.match(/^(you gain \d+ life for each card in your graveyard), then shuffle your graveyard into your library\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'life') return null;
    return done([...r.effects, { kind: 'shuffle-graveyard', scope: 'you' }]);
  }

  // ---- Credit Voucher: any number of cards from hand are shuffled into the library, then that many cards are drawn.
  if (/^shuffle any number of cards from your hand into your library, then draw that many cards\.?$/i.test(s)) {
    return done([{ kind: 'b173C-hand-shuffle-draw', bind: 'handShuffleB173C' }],
      [{ kind: 'hand-card', bind: 'handShuffleB173C', many: true, filter: '', label: 'any number of cards to shuffle into your library' }]);
  }

  // ---- Armored Kincaller: "you may reveal a Dinosaur card from your hand. If you do or if you control another Dinosaur, you gain 3 life."
  if ((m = s.match(/^(?:when this creature enters, )?you may reveal (an? [A-Za-z]+ card) from your hand\. if you do or if you control another ([A-Za-z]+), (.+?)\.?$/i))) {
    const a = compileFn(`You may reveal ${m[1]} from your hand. If you do, ${m[3]}.`, { sourceName });
    const b = compileFn(`If you control another ${m[2]}, ${m[3]}.`, { sourceName });
    if (!ok(a) || !ok(b) || b.requirements.length || a.requirements.length !== 1 || a.requirements[0].kind !== 'hand-card') return null;
    const pick = a.effects[0], cond = b.effects[0];
    if (pick.kind !== 'b160C-hand-pick' || cond.kind !== 'condition' || cond.test !== 'b114-control' || !cond.other) return null;
    const rest = a.effects.slice(1);
    if (rest.length !== pick.skip || b.effects.length !== 1 + cond.skip || JSON.stringify(rest) !== JSON.stringify(b.effects.slice(1))) return null;
    // Controlled: do the result. Otherwise: the reveal, then the result only if revealed.
    const eff = [{ ...cond, iv: false }, ...rest,
      { ...cond, q: { op: 'eq', n: 0, another: true }, iv: false, skip: 1 + rest.length },
      pick, ...rest];
    return done(eff, a.requirements);
  }
  return null;
}

/** Apply a b173C-* effect; returns true when handled. */
export function applyB173C(game, controllerId, effect, bindings, notes, run, emit) {
  if (effect.kind !== 'b173C-hand-shuffle-draw') return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (!me) return true;
  const ids = [].concat(bindings[effect.bind] || []).filter(id => (me.deck.hand || []).some(c => c.instanceId === id));
  for (const id of ids) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
  if (ids.length) shuffleLibrary(me.deck);
  bindings.thatMany = ids.length;
  notes.push(`${me.displayName} shuffles ${ids.length} card${ids.length === 1 ? '' : 's'} from hand into their library${ids.length ? ' and draws that many' : ''}.`);
  if (ids.length) run([{ kind: 'draw', scope: 'you', amount: ids.length }]);
  return true;
}
