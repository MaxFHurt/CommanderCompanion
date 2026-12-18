// Phase 14 batch 24 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "… where X is the amount of {E} you have." (Razorfield Ripper): read as the energy counters you have.
//  - "Target player discards all the cards in their hand, then draws that many cards." (Collective Defiance)
//  - "Target player draws X cards plus an additional card for each time they've cast a commander from the command zone this game." (Commander's Insight)
//  - "Exile up to one target creature you control without flying. Return it … with a flying counter on it at the beginning of the next end step." (Salvation Swan)
//  - "Tap all untapped creatures that player controls that didn't attack this turn. This artifact deals damage to the player equal to the number of creatures tapped this way." (Angel's Trumpet)
//  - "Put a hone counter on Sting for each creature target opponent controls." (the short name of a legendary Equipment)
//  - "Each equipped attacking creature gains double strike until end of turn." (Dain Ironfoot)
//  - "Choose target opponent. You get an amount of {E} equal to the number of nonbasic lands that player controls." (The Motherlode)
//  - "Draw two cards. Then you may discard two cards. When you do, … deals X damage to each creature, where X is the greatest mana value among cards discarded this way." (Ill-Timed Explosion)
//  - "Until end of turn, whenever a creature you control [with power N or less] deals combat damage to a player, draw a card." (Subira), and the
//    "… to a player or planeswalker this turn" form (Flitterwing Nuisance): read by the b128C watcher (effects-b128C.js, parseWatch).
import { locateCardInGame, definitionFor, cardMatchesFilter, setTapped } from './effects.js';
import { commanderCastsB116A } from './effects-b116A.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KEYWORDS = new Set(['double strike', 'first strike', 'deathtouch', 'lifelink', 'trample', 'vigilance', 'haste', 'flying', 'menace', 'reach', 'indestructible', 'hexproof']);

export const QUICK_B134A = /the amount of \{E\} you have|^put (?:an?|\w+) [a-z]+ counters? on [A-Z][\w'’-]* for each |^until end of turn, whenever an? creature you control (?:with power \d+ or less )?deals combat damage to a player, |^each equipped attacking creature gains [a-z ]+ until end of turn$/i;

/** One sentence. */
export function compileB134A(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Razorfield Ripper: "{E}" counted as the energy counters the player has.
  if (compileFn && /the amount of \{E\} you have/i.test(t)) {
    const r = compileFn(`${t.replace(/the amount of \{E\} you have/gi, 'the number of energy counters you have')}.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Sting, Bilbo's Sword: "Sting" is the Equipment itself.
  if (compileFn && (m = t.match(/^put (an?|\w+) ([a-z]+) counters? on ([A-Z][\w'’-]*) for each (.+)$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!full.includes(',') || short !== m[3]) return null;
    const r = compileFn(`Put ${m[1]} ${m[2]} counter on this permanent for each ${m[4]}.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Subira: the duration in front is the same as "this turn" behind.
  if (compileFn && (m = t.match(/^until end of turn, whenever (an? creature you control (?:with power \d+ or less )?deals combat damage to a player), (.+)$/i))) {
    const r = compileFn(`Whenever ${m[1]} this turn, ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b128C-watch') return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  // Dain Ironfoot: the attacking creatures that have an Equipment attached.
  if ((m = t.match(/^each equipped attacking creature gains ([a-z ]+) until end of turn$/i)) && KEYWORDS.has(m[1].toLowerCase()))
    return { effects: [{ kind: 'b134A-equipped-attackers', keyword: m[1].toLowerCase() }], requirements: [] };
  return null;
}

/** Whole text. */
export function wholeB134A(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Collective Defiance
  if (compileFn && /^target player discards all the cards in their hand, then draws that many cards\.?$/i.test(s)) {
    const r = compileFn('Target player discards their hand, then draws that many cards.', {});
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'discard-hand' || r.effects[1].kind !== 'draw' || r.requirements.length !== 1) return null;
    return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
  }
  // Commander's Insight: X (chosen as the spell is cast) plus one for each time that player cast a commander from the command zone.
  if (/^target player draws X cards plus an additional card for each time they'?ve cast a commander from the command zone this game\.?$/i.test(s))
    return { effects: [{ kind: 'b134A-draw-commander', bind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }], unsupported: [], supported: true };
  // Salvation Swan
  if (compileFn && /^exile up to one target creature you control without flying\. return it to the battlefield under its owner's control with a flying counter on it at the beginning of the next end step\.?$/i.test(s)) {
    const r = compileFn('Exile up to one target creature you control without flying.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1 || !r.requirements[0].optional) return null;
    return { effects: [r.effects[0], { kind: 'b134A-return-counter', bind: r.effects[0].bind, counter: 'flying' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Angel's Trumpet: "that player" is the player whose end step it is.
  if (/^tap all untapped creatures that player controls that didn'?t attack this turn\. (?:this artifact|SELFNAME|[A-Z][^.]*?) deals damage to the player equal to the number of creatures tapped this way\.?$/i.test(s))
    return { effects: [{ kind: 'b134A-trumpet' }], requirements: [], unsupported: [], supported: true };
  // The Motherlode, Excavator
  if (compileFn && /^choose target opponent\. you get an amount of \{E\} equal to the number of nonbasic lands that player controls\.?$/i.test(s)) {
    const r = compileFn('Target opponent loses 1 life.', {});
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [{ kind: 'b134A-energy-nonbasic', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Ill-Timed Explosion: the "When you do" is the same as "If you do" for a "you may discard".
  if (compileFn && (m = s.match(/^draw two cards\. then you may discard two cards\. when you do, (?:this spell|SELFNAME|[A-Z][^.]*?) deals X damage to each creature, where X is the greatest mana value among cards discarded this way\.?$/i))) {
    const r = compileFn('Draw two cards. Then you may discard two cards. If you do, draw a card.', {});
    if (!ok(r) || r.effects.length !== 5 || r.effects[4].kind !== 'draw' || r.effects[3].test !== 'done') return null;
    return { effects: [...r.effects.slice(0, 4), { kind: 'b134A-damage-greatest-discarded' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

const mvOf = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

/** Apply. Returns true when it handled the effect. */
export function applyB134A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b134A-draw-commander': {
      const pid = bindings[effect.bind] || controllerId;
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No player draws.'); return true; }
      const n = Math.max(0, Number(bindings.X ?? bindings.x ?? 0)) + commanderCastsB116A(game, pid);
      bindings.__b134Ap = pid;
      notes.push(...applyFx([{ kind: 'draw', scope: 'you', bind: '__b134Ap', amount: n }]));
      return true;
    }
    case 'b134A-return-counter': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'exile') { notes.push('No creature was exiled, so nothing comes back.'); return true; }
      game.delayedTriggers = [...(game.delayedTriggers || []), {
        id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'end-step', whose: 'any', sameTurn: true, afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'return-ids', ids: [id], yours: false, tapped: false }, { kind: 'counter', bind: '__returned', counter: effect.counter, amount: 1 }],
        requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: locateCardInGame(game, bindings.sourceId)?.card?.definitionId || null,
        sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name || 'Delayed effect',
      }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} will return at the beginning of the next end step with a ${effect.counter} counter.`);
      return true;
    }
    case 'b134A-trumpet': {
      const p = (game.players || []).find(q => q.playerId === bindings.eventPlayer);
      if (!p) { notes.push('No player whose end step it is.'); return true; }
      let n = 0;
      for (const c of p.deck?.battlefield || []) {
        if (c.tapped || c.attackedTurn === game.turnNumber || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        setTapped(c, true); n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} ${n === 1 ? 'is' : 'are'} tapped.`);
      if (n > 0) {
        bindings.__b134Ap = p.playerId;
        notes.push(...applyFx([{ kind: 'damage', amount: n, bind: '__b134Ap', sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name }]));
      }
      return true;
    }
    case 'b134A-equipped-attackers': {
      const ids = [];
      for (const p of game.players || [])
        for (const c of p.deck?.battlefield || []) {
          if (!c.attacking || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
          const equipped = (game.players || []).some(q => (q.deck?.battlefield || []).some(e => e.attachedTo === c.instanceId && /\bEquipment\b/.test(String(definitionFor(game, e)?.typeLine || ''))));
          if (equipped) ids.push(c.instanceId);
        }
      bindings.__b134Aeq = ids;
      notes.push(...applyFx([{ kind: 'grant-keyword-each', scope: 'all', onlyIds: '__b134Aeq', keyword: effect.keyword, expires: 'cleanup' }]));
      return true;
    }
    case 'b134A-energy-nonbasic': {
      const p = (game.players || []).find(q => q.playerId === bindings[effect.bind]);
      if (!p) { notes.push('No opponent was chosen.'); return true; }
      const n = (p.deck?.battlefield || []).filter(c => { const tl = String(definitionFor(game, c)?.typeLine || ''); return /\bLand\b/.test(tl) && !/\bBasic\b/.test(tl); }).length;
      if (n > 0) notes.push(...applyFx([{ kind: 'player-counter', counter: 'energy', amount: n }]));
      else notes.push(`${p.displayName} controls no nonbasic lands.`);
      return true;
    }
    case 'b134A-damage-greatest-discarded': {
      const ids = bindings.discardedCards || [];
      let x = 0;
      for (const id of ids) { const h = locateCardInGame(game, id); if (h) x = Math.max(x, mvOf(game, h.card)); }
      notes.push(`The greatest mana value among the discarded cards is ${x}.`);
      if (x > 0) notes.push(...applyFx([{ kind: 'set-x', amount: x }, { kind: 'damage-each', amount: 'X', filter: 'creature', creatures: 'all', players: null, sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name || 'This spell' }]));
      return true;
    }
    default: return false;
  }
}
