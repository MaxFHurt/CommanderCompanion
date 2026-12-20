// Phase 14 batch 38 (agent C): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - "Mill a card. If a land card was milled this way, prevent all combat damage this creature would deal this turn." (Loafing Giant)
//  - "Defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by this creature this turn." (Mtenda Lion)
//  - "Sacrifice this creature / it unless you pay {1} for each card in your hand." (Extravagant Spirit, Megatherium)
//  - "Target player exiles all cards with flashback from their graveyard." (Tombfire)
//  - "Destroy target Wall. It can't be regenerated. SELF deals damage equal to that Wall's mana value to the Wall's controller." (Word of Blasting)
//  - "Artifact, instant, and sorcery spells you cast this turn cost {2} less to cast. [You gain 2 life.]" (Urza, Planeswalker)
import { definitionFor, moveCard } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB148C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const SELF = `(?:this (?:creature|permanent|spell|card)|test card${nm ? `|${escRx(nm.toLowerCase())}|${escRx(nm.split(',')[0].toLowerCase())}` : ''})`;
  const sl = s.toLowerCase();
  // --- Loafing Giant: a land card milled this way stops this creature's combat damage
  if (new RegExp(`^mill (?:a|one) card\\. if a land card was milled this way, prevent all combat damage (?:that would be dealt by ${SELF}|${SELF} would deal) this turn\\.?$`, 'i').test(sl)) {
    const r = compileFn('Mill a card. If a land card was milled this way, draw a card.', { sourceName });
    const fx = r?.effects || [];
    if (!ok(r) || fx.length !== 3 || fx[0].kind !== 'mill' || fx[1].kind !== 'condition' || fx[1].skip !== 1 || fx[2].kind !== 'draw' || r.requirements.length) return null;
    return { effects: [fx[0], fx[1], { kind: 'prevent-combat', scope: 'by-card', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Mtenda Lion: the defending player may pay; if they do, this creature's combat damage is prevented
  if ((m = sl.match(new RegExp(`^defending player may pay (\\{[0-9wubrgx]\\}(?:\\{[0-9wubrg]\\})*)\\. if (?:that player|they) does?, prevent all combat damage that would be dealt by ${SELF} this turn\\.?$`, 'i')))) {
    return { effects: [{ kind: 'unless-pays', cost: m[1].toUpperCase(), payerBind: 'defendingPlayer', skip: 1, b145Bdo: 'b148C-prevent' }, { kind: 'prevent-combat', scope: 'by-card', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Extravagant Spirit / Megatherium: the cost is {1} per card in the controller's hand when it resolves
  if ((m = sl.match(new RegExp(`^sacrifice (${SELF}|it) unless you pay \\{1\\} for each card in your hand\\.?$`, 'i')))) {
    return { effects: [{ kind: 'may-pay', cost: '{0}', lifeCost: 0, skip: 1, invert: true, b148ChandCost: true }, { kind: 'sacrifice', bind: m[1] === 'it' ? 'eventCard' : 'sourceId' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Tombfire
  if (/^target player exiles all cards with flashback from their graveyard\.?$/i.test(s))
    return { effects: [{ kind: 'b148C-exile-flashback', playerBind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }], unsupported: [], supported: true };
  // --- Word of Blasting
  if (new RegExp(`^destroy target wall\\. it can't be regenerated\\. (?:${SELF}) deals damage equal to that wall's mana value to the wall's controller\\.?$`, 'i').test(sl)) {
    const r = compileFn("Destroy target Wall. It can't be regenerated.", { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'destroy' || !d.noRegen || r.requirements.length !== 1 || r.requirements[0].bind !== d.bind) return null;
    return { effects: [{ kind: 'b148C-remember-target', bind: d.bind }, d, { kind: 'damage', amount: { kind: 'b148C-bound', key: 'b148Cmv' }, bind: 'b148Cctl', sourceName: nm || 'This spell' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Urza, Planeswalker: three spell kinds (the older reader takes at most two), then the life
  if ((m = sl.match(/^artifact, instant, and sorcery spells you cast this turn cost \{(\d+)\} less to cast\.(?: you gain (\d+) life\.)?$/))) {
    const fx = [{ kind: 'b142A-cost-less-turn', amount: Number(m[1]), types: 'Artifact|Instant|Sorcery', noncreature: false }];
    if (m[2]) fx.push({ kind: 'life', scope: 'you', amount: Number(m[2]), deltaSign: 1 });
    return { effects: fx, requirements: [], unsupported: [], supported: true };
  }
  return null;
}

/** resolveAmount: a number remembered in the bindings. */
export function amountB148C(game, controllerId, amount, bindings) {
  if (amount.kind === 'b148C-bound') return Math.max(0, Number(bindings[amount.key] || 0));
  return 0;
}

const hasFlashback = d => (d?.keywords || []).some(k => /^flashback$/i.test(String(k))) || /(?:^|\n)\s*flashback\b/i.test(String(d?.oracleText || ''));

export function applyB148C(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b148C-exile-flashback') {
    const p = (game.players || []).find(x => x.playerId === (effect.playerId || bindings[effect.playerBind]));
    if (!p) return true;
    const ids = (p.deck.graveyard || []).filter(c => hasFlashback(definitionFor(game, c))).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: e => emit(e) });
    notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} with flashback exiled from ${p.displayName}'s graveyard.`);
    return true;
  }
  if (effect.kind === 'b148C-remember-target') {
    // The target's mana value and controller as it was before it is destroyed.
    const id = bindings[effect.bind], hit = id && (game.players || []).flatMap(p => (p.deck.battlefield || []).map(c => ({ c, p }))).find(x => x.c.instanceId === id);
    const d = hit && definitionFor(game, hit.c);
    bindings.b148Cmv = d ? Number(d.manaValue ?? d.cmc ?? 0) || 0 : 0;
    bindings.b148Cctl = hit ? (hit.c.controllerId || hit.p.playerId) : null;
    return true;
  }
  return false;
}
