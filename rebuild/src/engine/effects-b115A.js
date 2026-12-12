// Phase 14 batch 5, agent A: a few more effect wordings (rules long tail). Hooked from effects.js next to the b114 hooks.
//  - "you get six {E} ." / "you get {TK}{TK}": energy and ticket counters, with the stray space the reminder text leaves behind.
//  - "that player / defending player / target opponent exiles the top N cards of their library [and you draw N cards]".
//  - "Target creature deals damage equal to its power to each other creature." (also "It"/"That creature", read through bridgePronoun).
//  - "Target unblocked attacking creature becomes blocked."
//  - "add that much {G}." (the amount of the event that triggered it).
import { numberFromText, locateCardInGame, definitionFor, moveCard } from './effects.js';

const cnt = w => { const s = String(w ?? '').toLowerCase(); return /^\d+$/.test(s) ? Number(s) : ({ a: 1, an: 1, one: 1 })[s] ?? numberFromText(s); };

export function compileB115A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\s+\.$/, '.').replace(/\.$/, '').trim();
  let m;
  // energy / ticket counters
  if ((m = t.match(/^you get (?:(\w+) )?((?:\{E\})+|(?:\{TK\})+)$/i))) {
    const sym = m[2].match(/\{(?:E|TK)\}/gi), amount = m[1] ? (sym.length === 1 ? cnt(m[1]) : null) : sym.length;
    if (amount == null || !(amount > 0)) return null;
    return { effects: [{ kind: 'player-counter', counter: /TK/i.test(m[2]) ? 'ticket' : 'energy', amount }], requirements: [] };
  }
  // that player / defending player / target opponent exiles the top N cards of their library (and you draw N cards)
  if ((m = t.match(/^(that player|defending player|target opponent) exiles the top (?:(\w+) cards?|(half) of their library, rounded (up|down)) of their library(?: and you draw (\w+) cards?)?$/i)
    || t.match(/^(that player|defending player|target opponent) exiles the top (?:(\w+) cards?|(half) of their library, rounded (up|down))(?: of their library)?(?: and you draw (\w+) cards?)?$/i))) {
    const half = !!m[3], n = half ? null : cnt(m[2]);
    if (!half && !(n > 0)) return null;
    const who = m[1].toLowerCase(), effects = [], requirements = [];
    let bind;
    if (who === 'that player') bind = 'eventPlayer'; else if (who === 'defending player') bind = 'defendingPlayer';
    else { bind = `player${reqCount}`; requirements.push({ kind: 'player', bind, scope: 'opponent', label: 'target opponent' }); }
    effects.push({ kind: 'b115A-exile-top', playerBind: bind, amount: half ? null : n, half: half ? (m[4].toLowerCase()) : null });
    if (m[5]) { const d = cnt(m[5]); if (!(d > 0)) return null; effects.push({ kind: 'draw', scope: 'you', amount: d }); }
    return { effects, requirements };
  }
  // "Target creature deals damage equal to its power to each other creature."
  if ((m = t.match(/^(target creature(?: you control)?) deals damage equal to its power to each other creature$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b115A-power-each', bind, sourceName }], requirements: [{ kind: 'target', bind, scope: m[1].toLowerCase(), label: m[1] }] };
  }
  // "Target unblocked attacking creature becomes blocked."
  if ((m = t.match(/^target unblocked attacking creature becomes blocked$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b115A-becomes-blocked', bind }], requirements: [{ kind: 'target', bind, scope: 'target unblocked attacking creature', label: 'target unblocked attacking creature' }] };
  }
  // "add that much {G}": the amount of the event that triggered this (damage dealt to it, damage dealt by it)
  if ((m = t.match(/^add that much \{([WUBRGC])\}$/i)))
    return { effects: [{ kind: 'add-mana', amount: { kind: 'binding', bind: 'eventAmount' }, color: m[1].toUpperCase(), colorBind: null }], requirements: [] };
  return null;
}

export const B115A_RX = /^(?:you get (?:\w+ )?(?:\{E\}|\{TK\})|(?:that player|defending player|target opponent) exiles the top|target creature(?: you control)? deals damage equal to its power to each other creature|target unblocked attacking creature becomes blocked|add that much \{[WUBRGC]\})/i;

/** "damage equal to its power to each other creature" becomes an ordinary damage-each (the source's power now, every other creature). */
export function prepPowerEachB115A(game, effect, bindings, notes, effectivePower) {
  const hit = locateCardInGame(game, bindings[effect.bind]);
  if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return null; }
  const amount = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game)));
  return { kind: 'damage-each', amount, filter: 'creature', creatures: 'all', players: null, exceptId: hit.card.instanceId, srcId: hit.card.instanceId, sourceName: effect.sourceName };
}

export function applyB115A(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b115A-exile-top') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to exile cards from.'); return; }
    const lib = p.deck.remainingLibrary || [];
    const n = effect.half ? (effect.half === 'up' ? Math.ceil(lib.length / 2) : Math.floor(lib.length / 2)) : Number(effect.amount || 0);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const top = (p.deck.remainingLibrary || [])[0];
      if (!top) break;
      moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      moved++;
    }
    notes.push(`${p.displayName} exiles the top ${moved} card${moved === 1 ? '' : 's'} of their library.`);
    return;
  }
  if (effect.kind === 'b115A-becomes-blocked') {
    const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings[effect.bind]);
    if (!a) { notes.push('It is not attacking.'); return; }
    const already = a.blocked === true || Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(x => x.attackerId === a.instanceId));
    if (already) { notes.push('It is already blocked.'); return; }
    a.blocked = true;
    notes.push(`${definitionFor(game, locateCardInGame(game, a.instanceId)?.card)?.name || 'The creature'} becomes blocked.`);
    emit({ type: 'blocks', attackerId: a.instanceId, blockerId: null, sourceId: a.instanceId, controllerId: null });
  }
}
