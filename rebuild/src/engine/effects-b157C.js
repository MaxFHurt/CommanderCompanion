// Phase 15 batch 47 (agent C): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Gravestorm (Follow the Bodies, Bitter Ordeal): a game counter of permanents put into a graveyard this turn (effects.js moveCard, one line),
//    read by ops.js queueSpecialTrigger as the storm count; keyword-triggers.js emits the 'storm' special with gravestorm: true.
//  - "Choose one or both —" (Fortuitous Find, Borrowed Hostility …) is "one or more" of two modes (abilities.js modalSpellSpec);
//    "Choose one. If you control an artifact and an enchantment as you cast this spell, you may choose both instead." (Soul Transfer) is a
//    choose-both condition checked as the spell is cast (modal.bothCond, ops.js).
//  - Bookwurm / Screaming Swarm: "Put this card from your graveyard into your library second/third from the top." (only if it is still in the graveyard)
//  - Face Yourself: "For each creature target player controls, create a token that's a copy of that creature, except it has haste and 'At the beginning
//    of the end step, if you don't control a planeswalker, sacrifice this token.'" (copies with haste; one delayed end-step check for all of them)
//  - Storm of Memories: "Exile an instant or sorcery card with mana value N or less from your graveyard at random. You may cast it without paying
//    its mana cost. If that spell would be put into a graveyard, exile it instead."
//  - Veilstone Amulet: "creatures you control can't be the targets of spells or abilities your opponents control this turn" = hexproof until end of turn
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { compilePermitB114 } from './effects-b114.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const POS = { second: 1, third: 2 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB157C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Bookwurm, Screaming Swarm ----
  if ((m = s.match(/^Put this card from your graveyard into your library (second|third) from the top\.?$/i)))
    return done([{ kind: 'b157C-self-nth', position: POS[m[1].toLowerCase()], ordinal: m[1].toLowerCase() }]);
  // ---- Veilstone Amulet ----
  if (/^Creatures you control can't be the targets of spells or abilities your opponents control this turn\.?$/i.test(s)) {
    const r = compileFn('Creatures you control gain hexproof until end of turn.', { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'grant-keyword-each' && r.effects[0].keyword === 'hexproof' && !r.requirements.length ? r : null;
  }
  // ---- Face Yourself ----
  if (/^For each creature target player controls, create a token that's a copy of that creature, except it has haste and "At the beginning of the end step, if you don't control a planeswalker, sacrifice this token\."$/i.test(s))
    return done([{ kind: 'b157C-face-yourself', whoBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  // ---- Storm of Memories ----
  if ((m = s.match(/^Exile an instant or sorcery card with mana value (\d+) or less from your graveyard at random\. (You may cast it without paying its mana cost\.) If that spell would be put into (?:a|your) graveyard, exile it instead\.$/i))) {
    const p = compilePermitB114(m[2]);
    if (!p || p.kind !== 'b114-permit' || !p.free || !p.castOnly || !p.one || p.until !== 'now') return null;
    // the exiled card is marked "exile instead of the graveyard" for the cast (replacements.js reads exileInsteadOfGraveyard as the spell leaves the stack)
    return done([{ kind: 'b157C-gy-exile-random', maxMv: Number(m[1]), types: ['Instant', 'Sorcery'], exileInstead: true }, p]);
  }
  return null;
}

export function applyB157C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b157C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  if (k === 'b157C-self-nth') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    moveCard(game, hit.card.instanceId, 'library', { position: effect.position, onEvent: emit });
    notes.push(`${nm(hit.card)} goes ${effect.ordinal} from the top of its owner's library.`);
    return true;
  }
  if (k === 'b157C-gy-exile-random') {
    const pool = (me?.deck?.graveyard || []).filter(c => {
      const d = definitionFor(game, c);
      return !c.token && effect.types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(d?.typeLine || '')) && Number(d?.manaValue ?? d?.cmc ?? 0) <= effect.maxMv;
    });
    if (!pool.length) { notes.push('There is no such card in the graveyard.'); bindings.lastMoved = []; return true; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    moveCard(game, pick.instanceId, 'exile', { onEvent: emit });
    bindings.lastMoved = [pick.instanceId];
    if (effect.exileInstead) { const h = locateCardInGame(game, pick.instanceId); if (h) h.card.exileInsteadOfGraveyard = true; }
    notes.push(`${nm(pick)} is exiled from the graveyard at random.`);
    return true;
  }
  if (k === 'b157C-face-yourself') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.whoBind]);
    if (!p) { notes.push('That player is gone.'); return true; }
    const ids = (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))).map(c => c.instanceId);
    const made = [];
    for (const id of ids) {
      bindings.lastCreated = [];
      run([{ kind: 'copy-token', targetId: id, except: { haste: true } }]);
      for (const t of bindings.lastCreated || []) made.push(t);
    }
    bindings.lastCreated = made;
    if (made.length) {
      // each token's own "At the beginning of the end step, if you don't control a planeswalker, sacrifice this token": one check for all of them
      const cond = { kind: 'condition', test: 'b114-control', q: { op: 'eq', n: 0 }, spec: { alts: [{ has: ['planeswalker'], not: [], colors: [], token: null, perm: false, subs: [], nonsubs: [], hist: false }], extra: {} }, other: false, iv: false, skip: 1 };
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [cond, { kind: 'sacrifice-ids', ids: [...made] }], requirements: [] }]);
    }
    return true;
  }
  return false;
}
