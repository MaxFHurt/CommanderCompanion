// Phase 14 batch 6, agent A: small one-sentence wordings.
//  - "that player adds {G}{G}" / "that player discards their hand": the player the trigger names (eventPlayer), done as that player.
//  - "SELF deals N damage to the player or planeswalker that creature is attacking" (Raid Bombardment): the trigger's attacker.
//  - "Double SELF's power and toughness until end of turn": reads the size when it resolves.
//  - "Its controller sacrifices it at the beginning of the next end step": it = what the instruction just before gave +N/+N to.
//  - "can't be blocked by creatures with power N or less this turn" (rules.js reads the restriction).
//  - "Target creature's owner shuffles it into their library".
import { numberFromText, locateCardInGame, definitionFor, compileEffectText } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const N = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
const SELF_RX = '(?:SELF|this (?:enchantment|creature|artifact|permanent|card))';
export const QUICK_B116A = new RegExp(`^(?:copy it for each time you've cast your commander from the command zone this game|you gain life equal to the excess damage dealt (?:to that (?:creature|permanent) )?this way|target creature gets [+-]X/[+-]X until end of turn, where X is the amount of life you gained this turn|it deals damage equal to the number of [a-z ]+ you control to target creature|counter that spell or ability|sacrifice that permanent|that player (?:adds|discards their hand)|${SELF_RX} deals \\w+ damage to the player or planeswalker that creature is attacking|double .{1,60}'s power and toughness until end of turn|that player draws \\w+ additional cards?|its controller sacrifices it at the beginning of the next end step|(?:SELF|this creature) can'?t be blocked by creatures with power \\w+ or less this turn|target creature's owner shuffles it into their library)`, 'i');

/** `prior` is the effects compiled so far in this text (to find what "it" is). */
export function compileB116A(c, reqCount = 0, sourceName = 'This card', prior = []) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "When you cast this spell, copy it for each time you've cast your commander from the command zone this game." (Fury Storm, Echo Storm, Genesis Storm, Skull Storm)
  if (/^copy it for each time you've cast your commander from the command zone this game$/i.test(t)) return { effects: [{ kind: 'b116A-copy-commander' }], requirements: [] };
  // "You gain life equal to the excess damage dealt this way." (Razor Rings): what the damage before it did beyond lethal (effects-b114.js excessB114).
  if (/^you gain life equal to the excess damage dealt (?:to that (?:creature|permanent) )?this way$/i.test(t) && prior.some(e => e && e.kind === 'damage'))
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b114-excess' }, deltaSign: 1 }], requirements: [] };
  // "You gain 2 life. Target creature gets +X/+X until end of turn, where X is the amount of life you gained this turn." (Fortifying Draught, Nightmare's Thirst)
  if ((m = t.match(/^target creature gets ([+-])X\/([+-])X until end of turn, where X is the amount of life you gained this turn$/i)) && m[1] === m[2])
    return { effects: [{ kind: 'set-x', amount: { kind: 'b116A-life-gained' } }, { kind: 'pump', bind: `target${reqCount}`, power: `${m[1]}X`, toughness: `${m[2]}X`, expires: 'cleanup' }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'target creature', label: 'target creature' }] };
  // "It deals damage equal to the number of creatures you control to target creature." (Stadium Headliner, Team Avatar): the source, as "This creature deals ..." already is.
  if ((m = t.match(/^it deals damage equal to (the number of [a-z ]+ you control) to (target creature)$/i))) {
    const r = compileEffectText(`This creature deals damage equal to ${m[1]} to ${m[2]}.`, { sourceName });
    return r.supported && !r.unsupported.length ? { effects: r.effects.map(e => (e.bind && /^target\d+$/.test(e.bind) ? { ...e, bind: `target${reqCount}` } : e)), requirements: r.requirements.map(q => ({ ...q, bind: `target${reqCount}` })) } : null;
  }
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
  const by = bindings.eventBySourceId, me = bindings.eventTargetedB122C || bindings.sourceId;   // b122C: the player or permanent that was targeted (Unsettled Mariner, Amulet of Safekeeping), not only this permanent (Glyph Keeper)
  if (!by || !me) return null;
  const kindOk = x => !bindings.eventByKind || (bindings.eventByKind === 'spell' ? x.kind === 'spell' : bindings.eventByKind === 'trigger' ? x.kind === 'trigger' : x.kind === 'ability');
  const hit = (game.stack || []).find(x => kindOk(x) && (x.kind === 'spell' ? x.card?.instanceId === by : x.sourceId === by)
    && Object.values(x.effectBindings || {}).some(v => v === me || (Array.isArray(v) && v.includes(me)) || (v && typeof v === 'object' && Object.values(v).includes(me))));
  return hit ? hit.id : null;
}
/** "the amount of life you gained this turn" (triggers.js keeps game.gainedLifeTurn per player). */
export function lifeGainedB116A(game, controllerId) {
  const g = game.gainedLifeTurn?.[controllerId];
  return g && g.turn === game.turnNumber ? Number(g.n || 0) : 0;
}
/** Spell text without the lines that are graveyard triggers of the card itself ("Whenever a Forest you control enters, you may return this
 *  card from your graveyard to your hand." on Reach of Branches; Spit Flame; Killian's Confidence). triggers.js reads them from the card's
 *  whole text, so the spell must not try to resolve them (and a card whose trigger is unsupported still shows as by hand through the trigger). */
export function stripGraveyardTriggerB116A(text) {
  const t = String(text ?? '');
  if (!/while you control a creature, you may copy this spell|return this card from your graveyard to your hand|copy it for each time you've cast your commander|while you control your commander, copy this spell|copy it if you control an? |copy it if you gained life this turn/i.test(t)) return text;   // b159B: Mentor's Guidance   // b158A: Ancestral Communion
  return t.split('\n').filter(line => !/^(?:When|Whenever|At the beginning of)\b[^\n]*\breturn this card from your graveyard to your hand\b[^\n]*$/i.test(line.trim()) && !/^When you cast this spell, copy it for each time you've cast your commander from the command zone this game\.(?: You may choose new targets for the copies\.)?$/i.test(line.trim()) && !/^When you cast this spell while you control your commander, copy this spell\. You may choose a new target for the copy\.$/i.test(line.trim()) && !/^When you cast this spell, copy it if you control an? [^.]+\.$/i.test(line.trim()) && !/^When you cast this spell while you control a creature, you may copy this spell\.$/i.test(line.trim()) /* b187C: Social Snub */ && !/^(?:Infusion — )?When you cast this spell, copy it if you gained life this turn\.(?: You may choose new targets for the copy\.)?$/i.test(line.trim())).join('\n');   // b175C: Lumaret's Favor
}
/** How many times this player has cast their commander(s) from the command zone this game (transactions.js keeps castCount). */
export function commanderCastsB116A(game, playerId) {
  const p = (game.players || []).find(x => x.playerId === playerId);
  return (p?.commanders || []).reduce((n, c) => n + Math.max(0, Number(c.castCount || 0)), 0);
}
