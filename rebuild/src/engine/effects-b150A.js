// Phase 15 batch 40 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Winds of Abandon: "Exile target creature you don't control. For each creature exiled this way, its controller searches their library
//    for a basic land card. Those players put those cards onto the battlefield tapped, then shuffle." and its overloaded "each" text.
//  - Mutational Advantage: "Permanents you control with counters on them gain hexproof and indestructible until end of turn. Prevent all
//    damage that would be dealt to those permanents this turn. Proliferate." (the set is fixed as the spell resolves)
//  - For the Common Good: "Create X tokens that are copies of target token you control. Then tokens you control gain indestructible
//    until your next turn. You gain 1 life for each token you control."
//  - Overpowering Attack: "Untap all creatures you control that attacked this turn. If it's your main phase, there is an additional combat phase …"
//  - Varragoth: "Target player searches their library for a card, then shuffles and puts that card on top." (their-search with playerBind/toTop; ops.js asks that player)
//  - PuPu UFO: "Until end of turn, this creature's base power becomes equal to the number of Towns you control."
import { definitionFor, locateCardInGame, resolveAmount } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");

/** Whole-text reader: returns a compiled result or null. */
export function wholeB150A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Winds of Abandon (and its overload: "target" became "each")
  if ((m = s.match(/^exile (target|each) creature you don't control\. for each creature exiled this way, its controller searches their library for a basic land card\. those players put those cards onto the battlefield tapped, then shuffle\.?$/i))) {
    if (/^each$/i.test(m[1]))
      return { effects: [{ kind: 'zone-each', scope: 'opponents', filter: 'creature', to: 'exile', destroy: false }, { kind: 'their-search', eachExiled: true, filter: 'basic land', tapped: true, optional: false }], requirements: [], unsupported: [], supported: true };
    const r = compileFn('Exile target creature you don\'t control.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'exile' || r.requirements.length !== 1 || r.requirements[0].bind !== e.bind) return null;
    return { effects: [e, { kind: 'their-search', bind: e.bind, filter: 'basic land', tapped: true, optional: false }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Mutational Advantage
  if (/^permanents you control with counters on them gain hexproof and indestructible until end of turn\. prevent all damage that would be dealt to those permanents this turn\.(?: proliferate\.?)?$/i.test(s)) {
    const pro = /proliferate\.?$/i.test(s) ? compileFn('Proliferate.', { sourceName }) : { effects: [], requirements: [], supported: true, unsupported: [] };
    if (!pro.supported || (pro.unsupported || []).length) return null;
    return { effects: [{ kind: 'b150A-counter-shield' }, ...pro.effects], requirements: pro.requirements, unsupported: [], supported: true };
  }
  // --- For the Common Good
  if (/^create x tokens that are copies of target token you control\. then tokens you control gain indestructible until your next turn\. you gain 1 life for each token you control\.?$/i.test(s)) {
    const cp = compileFn('Create a token that\'s a copy of target token you control.', { sourceName });
    const xs = compileFn('Create X 1/1 white Soldier creature tokens.', { sourceName });
    const life = compileFn('You gain 1 life for each token you control.', { sourceName });
    const kw = compileFn('Tokens you control gain indestructible until end of turn.', { sourceName });
    const c = cp?.effects?.[0], k = kw?.effects?.[0], xr = (xs?.requirements || []).find(q => q.kind === 'number' && q.bind === 'X');
    if (!ok(cp) || cp.effects.length !== 1 || c.kind !== 'copy-token' || cp.requirements.length !== 1 || !xr || !ok(life) || life.effects.length !== 1 || life.requirements.length || !ok(kw) || kw.effects.length !== 1 || k.kind !== 'grant-keyword-each' || k.keyword !== 'indestructible') return null;
    return { effects: [{ kind: 'b130C-copy-x', bind: c.bind }, { ...k, expires: 'your-next-turn' }, ...life.effects], requirements: [xr, ...cp.requirements], unsupported: [], supported: true };
  }
  // --- Varragoth: the target player chooses (that player's own library)
  if (/^target player searches their library for a card, then shuffles and puts that card on top\.?$/i.test(s)) {
    const r = compileFn('Target player draws a card.', { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'player') return null;
    return { effects: [{ kind: 'their-search', playerBind: q.bind, filter: 'any card', toTop: true, optional: false }], requirements: [q], unsupported: [], supported: true };
  }
  // --- PuPu UFO
  if ((m = s.match(/^until end of turn, (?:this creature|this permanent)'s base power becomes equal to (the number of [A-Za-z ]+? you control)\.?$/i))) {
    const r = compileFn(`Draw cards equal to ${m[1]}.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'draw' || !d.amount || typeof d.amount !== 'object' || (r.requirements || []).length) return null;
    return { effects: [{ kind: 'b150A-base-power', amount: d.amount }], requirements: [], unsupported: [], supported: true };
  }
  // --- Overpowering Attack: "Untap all creatures you control that attacked this turn. [If it's your main phase, there is an additional combat phase after this phase, followed by an additional main phase.]"
  if ((m = s.match(/^untap all creatures you control that attacked this turn\.(?: (if it's your main phase, there is an additional combat phase after this phase(?:, followed by an additional main phase)?)\.?)?$/i))) {
    const effects = [{ kind: 'untap-each', scope: 'you', filter: 'creature|attacked' }];
    if (m[1]) effects.push({ kind: 'condition', test: 'b49-your-main', skip: 1 }, { kind: 'extra-combat' });
    return { effects, requirements: [], unsupported: [], supported: true };
  }
  return null;
}

/** Effects. Returns true when handled. */
export function applyB150A(game, controllerId, effect, bindings, notes) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b150A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b150A-counter-shield') {
    const set = (me?.deck?.battlefield || []).filter(c => Object.values(c.counters || {}).some(n => Number(n) > 0));
    game.damagePrevention = game.damagePrevention || [];
    for (const c of set) {
      c.temporaryEffects = c.temporaryEffects || [];
      for (const keyword of ['hexproof', 'indestructible']) c.temporaryEffects.push({ kind: 'keyword', keyword, enabled: true, expires: 'cleanup' });
      game.damagePrevention.push({ targetId: c.instanceId, amount: 9999, expires: 'cleanup' });
    }
    notes.push(`${set.length} permanent${set.length === 1 ? '' : 's'} with counters gain hexproof and indestructible, and damage to ${set.length === 1 ? 'it is' : 'them are'} prevented this turn.`);
    return true;
  }
  if (k === 'b150A-base-power') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
    const d = definitionFor(game, hit.card), base = Number(d?.power);
    if (!Number.isFinite(base)) { notes.push('Its power is not a fixed number; nothing changes.'); return true; }
    const n = Math.max(0, Number(resolveAmount(game, controllerId, effect.amount, bindings) || 0));
    hit.card.temporaryEffects = hit.card.temporaryEffects || [];
    hit.card.temporaryEffects.push({ kind: 'pt', power: n - base, toughness: 0, expires: 'cleanup' });
    notes.push(`${d?.name || 'The creature'}'s base power becomes ${n} until end of turn.`);
    return true;
  }
  return false;
}
