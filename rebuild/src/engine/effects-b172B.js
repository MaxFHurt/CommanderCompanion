// Phase 14 batch 62 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Tragedy Feaster / War Elemental: "<plain instruction> unless <condition>." The condition is checked as it resolves; when it holds the
//    instruction is skipped (a condition with negate: true skips what follows when it holds). Conditions read: anything "If <cond>, draw a card."
//    compiles to as ONE bind-free condition, plus "an opponent was dealt damage this turn" (b172B-opp-damaged).
//  - Brigid, Hero of Kinsbaile: "<Name> deals N damage to each attacking or blocking creature target player controls." (that player's creatures)
//  - Arbiter of Knollridge: "Each player's life total becomes the highest life total among all players." (each lower player gains the difference)
import { definitionFor, locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const turnOf = game => Number(game.turnNumber || 0);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB172B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- "<instruction> unless <condition>." ----
  if ((m = s.match(/^([^.,]+?) unless ((?:you|an opponent|a player|there)[^.,]*?)\.?$/i)) && !/^(?:if|when|whenever|at)\b/i.test(m[1]) && !/\b(?:pay|pays|discard|discards|sacrifice|sacrifices|reveal|reveals|its controller|their|that player|target)\b/i.test(m[2])) {
    let cond;
    if (/^an opponent was dealt damage this turn$/i.test(m[2])) cond = { kind: 'condition', test: 'b172B-opp-damaged' };
    else {
      const k = c(`If ${m[2]}, draw a card.`);
      if (!ok(k) || k.requirements.length || k.effects.length !== 2 || k.effects[0].kind !== 'condition' || k.effects[1].kind !== 'draw') return null;
      cond = { ...k.effects[0] }; delete cond.skip; delete cond.iv; delete cond.negate;
      if (cond.bind || cond.test === 'chosen' || /^(?:b113-ref|source-cast)/.test(cond.test || '')) return null;
    }
    const body = c(m[1].replace(/^./, ch => ch.toUpperCase()) + '.');
    if (!ok(body) || !/^(?:sacrifice(?:-many)?|discard|draw|life|mill|damage)$/.test(body.effects[0].kind) || body.effects.some(e => e.kind === 'condition' || e.kind === 'may-pay')) return null;
    return done([{ ...cond, negate: true, noIv: true, skip: body.effects.length }, ...body.effects], body.requirements);
  }

  // ---- Brigid: damage to each attacking/blocking/tapped creature target player controls ----
  if ((m = s.match(/^(?:this creature|it|[A-Z][A-Za-z',-]*(?: [A-Za-z',-]+){0,3}) deals (one|two|three|four|five|six|\d+) damage to each (attacking or blocking|attacking|blocking|tapped|untapped) creature target (player|opponent) controls\.?$/i))) {
    const amount = NUM[m[1].toLowerCase()] ?? Number(m[1]);
    const filters = m[2].toLowerCase().split(' or ').map(w => `creature|${w}`);   // no creature is both attacking and blocking: one pass for each word
    const pr = c(m[3].toLowerCase() === 'player' ? 'Target player gains 1 life.' : 'Target opponent gains 1 life.');
    if (!ok(pr) || pr.requirements.length !== 1 || pr.requirements[0].kind !== 'player') return null;
    const req = pr.requirements[0];
    return done(filters.map(filter => ({ kind: 'damage-each', amount, filter, creatures: 'bound', creaturesBind: req.bind, players: null, sourceName })), [req]);
  }

  // ---- Arbiter of Knollridge ----
  if (/^each player's life total becomes the highest life total among all players\.?$/i.test(s))
    return done([{ kind: 'b172B-life-highest' }]);
  return null;
}

/** Condition hook (effects.js conditionHolds): undefined when the test is not ours. */
export function conditionHoldsB172B(game, controllerId, effect) {
  if (effect.test !== 'b172B-opp-damaged') return undefined;
  const m = game.b163C;   // effects-b163C.js: who was dealt damage this turn (any damage, combat or not)
  return !!m && m.turn === turnOf(game) && (game.players || []).some(p => p.playerId !== controllerId && !p.eliminated && !!m.dmg[p.playerId]);
}

/** Effect hook (effects.js applyEffectsUnsafe): true when handled. */
export function applyB172B(game, controllerId, effect, bindings, notes, apply, emit) {
  if (effect.kind === 'b172B-life-highest') {
    const alive = (game.players || []).filter(p => !p.eliminated);
    const high = Math.max(...alive.map(p => Number(p.life || 0)));
    for (const p of alive) {
      const gain = high - Number(p.life || 0);
      if (gain > 0) { p.life = high; emit({ type: 'life-gained', playerId: p.playerId, amount: gain, sourceId: bindings.sourceId || null, controllerId }); }
    }
    notes.push(`Each player's life total becomes ${high}.`);
    return true;
  }
  return false;
}
