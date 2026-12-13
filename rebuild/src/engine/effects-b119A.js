// Phase 14 batch 9, agent A (rules long tail): a few more exact wordings.
//   - "Each opponent exiles a card from their hand."           (Yarok's Fenlurker): each opponent picks one card (same private choice as a discard)
//   - "Draw N cards, then put a card from your hand on the bottom of your library." (Amass the Components, Jace, Multiverse Architect)
//   - "You gain N life, draw N cards[, then discard N cards]"   (Faithful Mending)
//   - "The next spell you cast this turn costs {N} less to cast." (Hardened Berserker, Peerless Samurai): a one-use cost permission
import { numberFromText, moveCard, locateCardInGame, definitionFor } from './effects.js';

const W = '(a|an|one|two|three|four|five|six|seven|\\d+)';
const n = w => (/^(?:a|an|one)$/i.test(w) ? 1 : /^\d+$/.test(w) ? Number(w) : numberFromText(w));

/** One-sentence readers. Returns { effects, requirements } or null. */
export function compileB119A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  if (/^each opponent exiles a card from their hand$/i.test(t)) {
    const bind = `discardCards${reqCount}`;
    return { effects: [{ kind: 'b119A-opp-exile-hand', cardsBind: bind }], requirements: [{ kind: 'discard-cards', bind, scope: 'each-opponent', amount: 1 }] };
  }
  if ((m = t.match(/^the next spell you cast this turn costs \{(\d+)\} less to cast$/i))) return { effects: [{ kind: 'b119A-next-less', amount: Number(m[1]) }], requirements: [] };
  if ((m = t.match(new RegExp(`^you gain ${W} life, draw ${W} cards?$`, 'i')))) {
    return { effects: [{ kind: 'life', scope: 'you', amount: n(m[1]), deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: n(m[2]) }], requirements: [] };
  }
  return null;
}

/** Clause readers that need the instructions before them (how many cards were just drawn). Returns a part or null. */
export function compileCtxB119A(clause, parts, drawnBefore = 0) {
  const t = String(clause || '').trim().replace(/\.$/, '');
  let m, draw = 0, lead = [];
  if ((m = t.match(new RegExp(`^draw ${W} cards?,? then put a card from your hand on the bottom of your library$`, 'i')))) { draw = n(m[1]); lead = [{ kind: 'draw', scope: 'you', amount: draw }]; }
  else if (/^put a card from your hand on the bottom of your library$/i.test(t)) draw = drawnBefore;
  else return null;
  if (!(draw >= 0)) return null;
  const bind = `handBottom${parts.length}`;
  return { effects: [...lead, { kind: 'b119A-hand-bottom', bind }], requirements: [{ kind: 'hand-card', bind, filter: '', plusDraw: draw, label: 'a card to put on the bottom of your library' }], unsupported: [] };
}

export function applyOppExileHandB119A(game, controllerId, effect, notes, emit, bindings) {
  const map = bindings[effect.cardsBind] || {};
  for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== controllerId)) {
    const ids = Array.isArray(map[p.playerId]) ? map[p.playerId] : [];
    const need = Math.min(1, p.deck.hand.length);
    if (ids.length < need) throw new Error(`${p.displayName} must choose a card to exile from their hand.`);
    for (const id of ids.slice(0, need)) {
      if (!p.deck.hand.some(c => c.instanceId === id)) throw new Error('A selected card is no longer in that player’s hand.');
      moveCard(game, id, 'exile', { onEvent: emit });
    }
    notes.push(`${p.displayName} exiles ${need} card${need === 1 ? '' : 's'} from their hand.`);
  }
}

export function applyNextLessB119A(game, controllerId, effect, notes) {
  const p = (game.players || []).find(q => q.playerId === controllerId);
  if (!p) return;
  p.temporaryPermissions = [...(p.temporaryPermissions || []), { kind: 'next-spell-cost-less', amount: effect.amount, expires: 'cleanup' }];
  notes.push(`The next spell ${p.displayName} casts this turn costs {${effect.amount}} less.`);
}

export function applyHandBottomB119A(game, controllerId, effect, notes, emit, bindings) {
  const p = (game.players || []).find(q => q.playerId === controllerId);
  if (!p) return;
  const id = bindings[effect.bind];
  if (!id) {
    if (p.deck.hand.length) throw new Error('Choose a card from your hand to put on the bottom of your library.');
    bindings.__notDone = true;   // batch 9 review: nothing put there, so "If you do" fails
    return;
  }
  if (!p.deck.hand.some(c => c.instanceId === id)) throw new Error('The chosen card is no longer in your hand.');
  moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
  bindings.__notDone = false;
  notes.push(`${p.displayName} puts a card from their hand on the bottom of their library.`);
}

/** casting.js: the generic cost taken off a spell by "The next spell you cast this turn costs {N} less". */
export function nextSpellLessB119A(player) {
  return (player?.temporaryPermissions || []).filter(x => x?.kind === 'next-spell-cost-less').reduce((s, x) => s + Number(x.amount || 0), 0);
}
