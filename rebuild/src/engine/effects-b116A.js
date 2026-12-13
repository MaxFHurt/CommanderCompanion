// Phase 14 batch 6, agent A: small one-sentence wordings.
//  - "that player adds {G}{G}" / "that player discards their hand": the player the trigger names (eventPlayer), done as that player.
//  - "SELF deals N damage to the player or planeswalker that creature is attacking" (Raid Bombardment): the trigger's attacker.
//  - "Double SELF's power and toughness until end of turn": reads the size when it resolves.
//  - "Its controller sacrifices it at the beginning of the next end step": it = what the instruction just before gave +N/+N to.
//  - "can't be blocked by creatures with power N or less this turn" (rules.js reads the restriction).
//  - "Target creature's owner shuffles it into their library".
import { numberFromText, locateCardInGame, definitionFor } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const N = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
const SELF_RX = '(?:SELF|this (?:enchantment|creature|artifact|permanent|card))';
export const QUICK_B116A = new RegExp(`^(?:counter that spell or ability|sacrifice that permanent|that player (?:adds|discards their hand)|${SELF_RX} deals \\w+ damage to the player or planeswalker that creature is attacking|double .{1,60}'s power and toughness until end of turn|that player draws \\w+ additional cards?|its controller sacrifices it at the beginning of the next end step|(?:SELF|this creature) can'?t be blocked by creatures with power \\w+ or less this turn|target creature's owner shuffles it into their library)`, 'i');

/** `prior` is the effects compiled so far in this text (to find what "it" is). */
export function compileB116A(c, reqCount = 0, sourceName = 'This card', prior = []) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability." (Glyph Keeper, Glasskites)
  if (/^counter that spell or ability$/i.test(t)) return { effects: [{ kind: 'b116A-counter-that' }], requirements: [] };
  // "Whenever this Equipment becomes unattached from a permanent, sacrifice that permanent." (Grafted Exoskeleton, Grafted Wargear, Stitcher's Graft): the old host (trigger bindings: thatCard).
  if (/^sacrifice that permanent$/i.test(t)) return { effects: [{ kind: 'sacrifice', bind: 'thatCard' }], requirements: [] };
  // "that player adds {G}{G}." (Magus of the Vineyard, Eladamri's Vineyard, Tangleroot): each symbol is one mana, added as that player.
  if ((m = t.match(/^that player adds ((?:\{[WUBRGC]\})+)$/i))) {
    const syms = [...m[1].matchAll(/\{([WUBRGC])\}/gi)].map(x => x[1].toUpperCase()), by = {};
    for (const s of syms) by[s] = (by[s] || 0) + 1;
    return { effects: Object.entries(by).map(([color, amount]) => ({ kind: 'add-mana', amount, color, forPlayerBind: 'eventPlayer' })), requirements: [] };
  }
  // "that player draws two additional cards." (Curse of Obsession, on the draw step): two more cards for that player.
  if ((m = t.match(new RegExp(`^that player draws ${N} additional cards?$`, 'i'))) && !/^\d+$/.test(m[1])) return { effects: [{ kind: 'draw', scope: 'you', amount: numberFromText(m[1]), forPlayerBind: 'eventPlayer' }], requirements: [] };
  if (/^that player discards their hand$/i.test(t)) return { effects: [{ kind: 'discard-hand', scope: 'you', forPlayerBind: 'eventPlayer' }], requirements: [] };
  // "… deals 1 damage to the player or planeswalker that creature is attacking." (Raid Bombardment, Cavalcade of Calamity): the creature of the trigger.
  if ((m = t.match(new RegExp(`^${SELF_RX} deals ${N} damage to the player or planeswalker that creature is attacking$`, 'i'))))
    return { effects: [{ kind: 'b116A-attacked-damage', amount: numberFromText(m[1]), sourceName }], requirements: [] };
  // "Double Targ Nar's power and toughness until end of turn.": the card's own name (or the part before the comma).
  if ((m = t.match(/^double (.{1,60})'s power and toughness until end of turn$/i)) && (/^(?:SELF|this creature)$/i.test(m[1]) || m[1] === sourceName || m[1] === String(sourceName).split(',')[0])) return { effects: [{ kind: 'b116A-double-pt', bind: 'sourceId' }], requirements: [] };
  // "Its controller sacrifices it at the beginning of the next end step." Only right after an instruction that gave something to ONE creature.
  if (/^its controller sacrifices it at the beginning of the next end step$/i.test(t)) {
    const last = [...prior].reverse().find(e => e && typeof e.bind === 'string' && /^(?:pump|grant-keyword|b116A-double-pt)$/.test(e.kind));
    if (!last || !(last.bind === 'sourceId' || /^target\d+$/.test(last.bind))) return null;
    return { effects: [{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'sacrifice-ids', bind: last.bind }], requirements: [] }], requirements: [] };
  }
  // "This creature can't be blocked by creatures with power 2 or less this turn." (Cavern Stomper, Verdant Outrider)
  if ((m = t.match(/^(?:SELF|this creature) can'?t be blocked by creatures with power (\w+) or less this turn$/i)) && (numberFromText(m[1]) != null || /^\d+$/.test(m[1])))
    return { effects: [{ kind: 'combat-restriction', bind: 'sourceId', restriction: `b116A-power-le:${/^\d+$/.test(m[1]) ? m[1] : numberFromText(m[1])}`, expires: 'cleanup' }], requirements: [] };
  if (/^target creature's owner shuffles it into their library$/i.test(t))
    return { effects: [{ kind: 'to-library', bind: `target${reqCount}`, position: 'shuffle', soft: true }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'target creature', label: 'target creature' }] };
  return null;
}

/** "the player or planeswalker that creature is attacking": the trigger's attacker, else this card. */
export function attackedByB116A(game, bindings) {
  const id = bindings.eventCard || bindings.sourceId;
  const a = (game.combatState?.attackers || []).find(x => x.instanceId === id);
  return a ? (a.targetId || a.defenderId) : null;
}
export function applyDoublePtB116A(game, effect, bindings, notes, resolveBoundId) {
  const hit = locateCardInGame(game, resolveBoundId(effect, bindings));
  if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return; }
  const d = definitionFor(game, hit.card), p = effectivePower(hit.card, d, game), th = effectiveToughness(hit.card, d, game);
  hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: p, toughness: th, expires: effect.expires || 'cleanup' }];
  notes.push(`${d?.name || 'It'} doubles its power and toughness until end of turn.`);
}
/** rules.js validateBlock: does a "can't be blocked by creatures with power N or less" restriction stop this blocker? With no game
 *  (older callers) the blocker's power is its printed power with counters and this turn's changes, without other permanents' bonuses. */
export function powerBlockedB116A(attacker, blocker, blockerDef, game = null) {
  const limits = (attacker?.temporaryEffects || []).map(e => e?.kind === 'combat-restriction' && String(e.restriction || '').match(/^b116A-power-le:(\d+)$/)).filter(Boolean).map(m => Number(m[1]));
  if (!limits.length) return false;
  let power;
  if (game) power = effectivePower(blocker, blockerDef, game);
  else power = Math.max(0, Number(blockerDef?.power) || 0) + Number(blocker?.counters?.['+1/+1'] || 0) - Number(blocker?.counters?.['-1/-1'] || 0) + (blocker?.temporaryEffects || []).filter(e => e?.kind === 'pt').reduce((n, e) => n + Number(e.power || 0), 0);
  return limits.some(n => power <= n);
}

/** "counter that spell or ability" after "becomes the target of a spell or ability": the first object on the stack from the event's
 *  source (bindings.eventBySourceId, set by ops.js triggerBindings) that targets this permanent. Returns its stack id (or null). */
export function stackObjectTargetingB116A(game, bindings) {
  const by = bindings.eventBySourceId, me = bindings.sourceId;
  if (!by || !me) return null;
  const kindOk = x => !bindings.eventByKind || (bindings.eventByKind === 'spell' ? x.kind === 'spell' : bindings.eventByKind === 'trigger' ? x.kind === 'trigger' : x.kind === 'ability');
  const hit = (game.stack || []).find(x => kindOk(x) && (x.kind === 'spell' ? x.card?.instanceId === by : x.sourceId === by)
    && Object.values(x.effectBindings || {}).some(v => v === me || (Array.isArray(v) && v.includes(me)) || (v && typeof v === 'object' && Object.values(v).includes(me))));
  return hit ? hit.id : null;
}
