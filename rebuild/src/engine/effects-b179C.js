// Phase 14 batch 69 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Grassland Crusader / Wandering Mage ({U} mode): "Target Elf or Soldier creature gets +2/+2 until end of turn." / "Prevent the next 1 damage that would be dealt
//    to target Cleric or Wizard creature this turn." (two creature types: the target scope names both, a creature of either type)
//  - Disciple of Kangee: "Target creature gains flying and becomes blue until end of turn." (the keyword grant, then the colour change on the same target)
//  - Kjeldoran Elite Guard / Heart Wolf: "<Target creature gets +2/+2 until end of turn>. When that creature leaves the battlefield this turn, sacrifice this creature."
//    (b179C-leave-sac: the target remembers the source for this turn; leaveWatchB177C in effects-b177C.js sacrifices it when the target leaves)
//  - Matopi Golem: "Regenerate this creature. When it regenerates this way, put a -1/-1 counter on it." (the shield carries the counter; effects-catalog.js regenerates)
//  - Stormscale Anarch: "<deals 2 damage to any target>. If the discarded card was multicolored, this creature deals 4 damage instead." (ops.js remembers the
//    discarded card's colours as bindings.costDiscardedColorsB179C; the amount is chosen as it resolves)
//  - Fyndhorn Druid: "When this creature dies, if it was blocked this turn, you gain 4 life." (flow.js remembers the attackers blocked this turn)
//  - Discordant Spirit: "If it's an opponent's turn, put a +1/+1 counter on this creature for each 1 damage dealt to you this turn." (effects-b163C.js noteB163C adds up damage per player)
//  - Mammoth Harness: "Whenever enchanted creature blocks or becomes blocked by a creature, the other creature gains first strike until end of turn." (triggers.js; "the other creature" is bindings.thatCard)
//  - Spitting Slug: "you may pay {1}{G}. If you do, this creature gains first strike until end of turn. Otherwise, each creature blocking or blocked by this creature gains first strike until end of turn."
import { definitionFor, locateCardInGame } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { withOverlay } from './overlay.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const selfWords = sourceName => { const n = String(sourceName || '').trim(), short = n.split(',')[0].trim(); return `(?:this creature|this permanent|this artifact|${[n, short].filter(Boolean).map(esc).join('|') || 'this creature'})`; };
const TYPE_SET = new Set(CREATURE_TYPES.map(x => x.toLowerCase()));
const LANDS = /^(?:forest|island|swamp|mountain|plains|desert|gate|cave)$/;
const cap = w => w[0].toUpperCase() + w.slice(1);

/** "target elf or soldier creature …" -> the plain "target creature …" text plus the pair, or null. */
function pairOf(s) {
  const m = s.match(/\btarget ([a-z'-]+) or ([a-z'-]+)(?: creature)?\b/i);
  if (!m) return null;
  const a = m[1].toLowerCase(), b = m[2].toLowerCase();
  if (!TYPE_SET.has(a) || !TYPE_SET.has(b) || LANDS.test(a) || LANDS.test(b)) return null;
  return { a, b, plain: s.replace(m[0], 'target creature') };
}

/** Compile "<target of one or two creature types> gets/gains …" through the plain target-creature reader and give the target its scope. */
function typedTarget(s, c) {
  let m;
  const p = pairOf(s);
  if (p && (/^target (?:[a-z'-]+) or (?:[a-z'-]+)(?: creature)? (?:gets?|gains?) /i.test(s) || /^prevent the next \d+ damage that would be dealt to target [a-z'-]+ or [a-z'-]+(?: creature)? this turn\.?$/i.test(s))) {
    const r = c(p.plain);
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== 'target creature' || r.effects.some(e => e.bind !== 'target0')) return null;
    const scope = `target ${p.a} or ${p.b} creature`;
    return { effects: r.effects, requirements: [{ ...r.requirements[0], scope, label: `target ${cap(p.a)} or ${cap(p.b)}` }] };
  }
  if (/^target creature (?:gets?|gains?) /i.test(s) || ((m = s.match(/^target ([a-z'-]+) creature (?:gets?|gains?) /i)) && TYPE_SET.has(m[1].toLowerCase()) && !LANDS.test(m[1].toLowerCase()))) {
    const r = c(s);
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.some(e => e.bind !== 'target0')) return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  return null;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB179C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\s+activate only during combat\.?$/i, '');   // the restriction is checked by activation-b64r.js from the ability text itself
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const SELF = selfWords(sourceName);

  // ---- Grassland Crusader / Wandering Mage
  if (/^(?:target [a-z'-]+ or [a-z'-]+(?: creature)? (?:gets?|gains?) [^.]+|prevent the next \d+ damage that would be dealt to target [a-z'-]+ or [a-z'-]+(?: creature)? this turn)\.?$/i.test(s)) {
    const t = typedTarget(s.replace(/\.?$/, '.'), c);
    if (t) return done(t.effects, t.requirements);
  }

  // ---- Disciple of Kangee
  if ((m = s.match(/^target creature gains ([a-z ]+?) and becomes (white|blue|black|red|green) until end of turn\.?$/i))) {
    const a = c(`Target creature gains ${m[1]} until end of turn.`), b = c(`Target creature becomes ${m[2].toLowerCase()} until end of turn.`);
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'grant-keyword' || b.effects[0].kind !== 'animate' || !b.effects[0].colorOnly
      || a.effects[0].bind !== 'target0' || b.effects[0].bind !== 'target0') return null;
    return done([...a.effects, ...b.effects], a.requirements);
  }

  // ---- Defiling Tears: "Until end of turn, target creature becomes black, gets +1/-1, and gains "{B}: Regenerate this creature.""
  if ((m = s.match(/^until end of turn, target creature becomes (white|blue|black|red|green), gets ([+-]\d+\/[+-]\d+), and gains ("[^"]+")\.?$/i))) {
    const a = c(`Target creature gets ${m[2]} and gains ${m[3]} until end of turn.`), b = c(`Target creature becomes ${m[1].toLowerCase()} until end of turn.`);
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || a.effects.length !== 2 || b.effects.length !== 1 || a.effects[0].kind !== 'pump' || a.effects[1].kind !== 'grant-text' || b.effects[0].kind !== 'animate' || !b.effects[0].colorOnly
      || [...a.effects, ...b.effects].some(e => e.bind !== 'target0')) return null;
    return done([...b.effects, ...a.effects], a.requirements);
  }

  // ---- Kjeldoran Elite Guard / Heart Wolf
  if ((m = s.match(new RegExp(`^(target [^.]+? (?:gets?|gains?) [^.]+?)\\. when that creature leaves the battlefield this turn, sacrifice ${SELF}\\.?$`, 'i')))) {
    const t = typedTarget(m[1].replace(/\.?$/, '.'), c);
    if (!t || t.requirements.length !== 1) return null;
    return done([...t.effects, { kind: 'b179C-leave-sac', bind: 'target0' }], t.requirements);
  }

  // ---- Matopi Golem
  if (new RegExp(`^regenerate ${SELF}\\. when it regenerates this way, put a -1/-1 counter on it\\.?$`, 'i').test(s))
    return done([{ kind: 'b179C-regen-counter' }]);

  // ---- Stormscale Anarch
  if ((m = s.match(new RegExp(`^(${SELF} deals (\\d+) damage to any target)\\. if the discarded card was multicolored, ${SELF} deals (\\d+) damage instead\\.?$`, 'i')))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || Number(m[3]) <= Number(m[2])) return null;
    return done([{ kind: 'b179C-multi-damage', damage: r.effects[0], amount: Number(m[2]), multi: Number(m[3]) }], r.requirements);
  }

  // ---- Fyndhorn Druid
  if ((m = s.match(new RegExp(`^(?:when ${SELF} dies, )?if it was blocked this turn, (you gain \\d+ life)\\.?$`, 'i')))) {
    const r = c(`${cap(m[1])}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life' || r.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b179C-was-blocked', skip: 1 }, r.effects[0]]);
  }

  // ---- Discordant Spirit
  if (new RegExp(`^(?:at the beginning of each end step, )?if it's an opponent's turn, put a \\+1/\\+1 counter on ${SELF} for each 1 damage dealt to you this turn\\.?$`, 'i').test(s))
    return done([{ kind: 'condition', test: 'b179C-opp-turn', skip: 1 }, { kind: 'b179C-counters-damage' }]);

  // ---- Mammoth Harness
  if ((m = s.match(/^the other creature gains ([a-z ]+?) until end of turn\.?$/i))) {
    const r = c(`That creature gains ${m[1]} until end of turn.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length) return null;
    return done([{ ...r.effects[0], bind: 'thatCard' }]);
  }

  // ---- Righteous Indignation: "the blocking creature" is the creature that blocked (the event's source, bindings.eventCard)
  if ((m = s.match(/^the blocking creature (gets [+-]\d+\/[+-]\d+ until end of turn)\.?$/i))) {
    const r = c(`Target creature ${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], bind: 'eventCard' }]);
  }

  // ---- Brine Hag: "When this creature dies, the base power and toughness of each creature that dealt damage to it this turn become 0/2."
  if ((m = s.match(new RegExp(`^(?:when ${SELF} dies, )?the base power and toughness of each creature that dealt damage to (?:it|${SELF}) this turn become (\\d+)/(\\d+)\\.?$`, 'i'))))
    return done([{ kind: 'b179C-damagers-base-pt', power: Number(m[1]), toughness: Number(m[2]) }]);

  // ---- Stonewise Fortifier: "Prevent all damage that would be dealt to this creature by target creature this turn."
  if (new RegExp(`^prevent all damage that would be dealt to ${SELF} by target creature this turn\\.?$`, 'i').test(s))
    return done([{ kind: 'b179C-shield-from', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  // ---- Spitting Slug
  if ((m = s.match(new RegExp(`^(you may pay (?:\\{[^}]+\\})+\\. if you do, ${SELF} gains ([a-z ]+?) until end of turn)\\. otherwise, each creature blocking or blocked by ${SELF} gains \\2 until end of turn\\.?$`, 'i')))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'may-pay' || r.effects[0].skip !== 1 || r.effects[1].kind !== 'grant-keyword' || r.effects[1].bind !== 'sourceId' || r.requirements.length) return null;
    return done([...r.effects, { kind: 'b179C-others-keyword', keyword: r.effects[1].keyword }]);
  }
  return null;
}

/** triggers.js: "Whenever a creature blocks a black or red creature": does the blocked creature have one of the colours? */
export function blockedColorFitsB179C(game, attackerId, colorWords) {
  const hit = attackerId && locateCardInGame(game, attackerId);
  if (!hit) return false;
  const want = String(colorWords).toLowerCase().split(/\s+or\s+/).map(w => ({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[w.trim()])).filter(Boolean);
  const have = withOverlay(hit.card, definitionFor(game, hit.card)).colors || [];
  return want.some(x => have.includes(x));
}

/** flow.js declareBlocks: remember which attackers were blocked this turn (Fyndhorn Druid "if it was blocked this turn"). */
export function noteBlockedB179C(game, attackerIds) {
  const cur = game.b179CBlocked?.turn === game.turnNumber ? game.b179CBlocked.ids : [];
  game.b179CBlocked = { turn: game.turnNumber, ids: [...cur, ...attackerIds] };
}

/** effects-b163C.js noteB163C: damage dealt to each player this turn, added up (Discordant Spirit). */
export function damageToB179C(game, playerId) {
  const m = game.b163C;
  return m && m.turn === game.turnNumber ? Number(m.amt?.[playerId] || 0) : 0;
}

/** Intervening conditions of this module; undefined when the test is not one of ours (effects.js conditionHolds hook). */
export function conditionHoldsB179C(game, controllerId, effect, bindings) {
  if (effect.test === 'b179C-was-blocked') {
    const id = bindings.sourceId || bindings.eventCard;
    return !!id && game.b179CBlocked?.turn === game.turnNumber && game.b179CBlocked.ids.includes(id);
  }
  if (effect.test === 'b179C-opp-turn') return !!game.activePlayerId && game.activePlayerId !== controllerId;
  return undefined;
}

/** Run one of this module's effect kinds. Returns true when handled. */
export function applyB179C(game, controllerId, effect, bindings, notes, run) {
  const k = effect.kind;
  if (k === 'b179C-leave-sac') {   // "When that creature leaves the battlefield this turn, sacrifice this creature."
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), tid = bindings[effect.bind], tgt = tid && locateCardInGame(game, tid);
    if (!src || src.zone !== 'battlefield' || !tgt || tgt.zone !== 'battlefield' || src.card.instanceId === tgt.card.instanceId) { notes.push('Nothing waits for that creature to leave.'); return true; }
    tgt.card.leaveDestroyB177C = [...(tgt.card.leaveDestroyB177C || []), { id: src.card.instanceId, turn: game.turnNumber, act: 'sacrifice', controllerId }];
    notes.push(`If ${definitionFor(game, tgt.card)?.name || 'that creature'} leaves the battlefield this turn, ${definitionFor(game, src.card)?.name || 'this creature'} is sacrificed.`);
    return true;
  }
  if (k === 'b179C-regen-counter') {   // a regeneration shield that puts a -1/-1 counter on the creature when it is used (effects-catalog.js regenerates)
    const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'regen-shield', expires: 'cleanup', b179CCounter: true }];
    notes.push(`The next time ${definitionFor(game, hit.card)?.name || 'it'} would be destroyed this turn, it regenerates instead (and gets a -1/-1 counter).`);
    return true;
  }
  if (k === 'b179C-multi-damage') {   // "N damage. If the discarded card was multicolored, M damage instead."
    const multi = Number(bindings.costDiscardedColorsB179C || 0) >= 2;
    const r = run([{ ...effect.damage, amount: multi ? effect.multi : effect.amount }]); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b179C-counters-damage') {   // one +1/+1 counter for each 1 damage dealt to you this turn
    const n = damageToB179C(game, controllerId);
    if (!n) { notes.push('No damage was dealt to you this turn: no counters.'); return true; }
    const r = run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b179C-damagers-base-pt') {   // the creatures that dealt damage to the dying creature this turn (bindings.eventDamagedByB179C, ops.js) get a lasting base power and toughness
    const ids = [...new Set(bindings.eventDamagedByB179C || [])].filter(id => { const h = locateCardInGame(game, id); return h && h.zone === 'battlefield' && /\bCreature\b/.test(definitionFor(game, h.card)?.typeLine || ''); });
    if (!ids.length) { notes.push('No creature that dealt damage to it is still on the battlefield.'); return true; }
    const fx = ids.map((id, i) => { bindings[`b179Cd${i}`] = id; return { kind: 'animate', bind: `b179Cd${i}`, power: String(effect.power), toughness: String(effect.toughness), addTypes: [], subtypes: [], keywords: [], colors: null, expires: null }; });
    const r = run(fx); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b179C-shield-from') {   // damage to the source from that one creature (shieldFitsB115B fromId), whatever kind of damage
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!src || src.zone !== 'battlefield' || !hit || hit.zone !== 'battlefield') { notes.push('The target is no longer legal.'); return true; }
    game.damagePrevention = [...(game.damagePrevention || []), { targetId: src.card.instanceId, amount: 99999, expires: 'cleanup', b115B: { fromId: id } }];
    notes.push(`Damage that ${definitionFor(game, hit.card)?.name || 'that creature'} would deal to ${definitionFor(game, src.card)?.name || 'this creature'} is prevented this turn.`);
    return true;
  }
  if (k === 'b179C-others-keyword') {   // Spitting Slug: only when the payment was not made; each creature blocking or blocked by the source
    if (bindings.mayPaid) return true;
    const sid = bindings.sourceId, ids = new Set();
    for (const b of Object.values(game.combatState?.blocks || {})) for (const a of b?.assignments || []) {
      if (a.attackerId === sid && a.blockerId) ids.add(a.blockerId);
      if (a.blockerId === sid && a.attackerId) ids.add(a.attackerId);
    }
    const fx = [...ids].map((id, i) => { bindings[`b179Co${i}`] = id; return { kind: 'grant-keyword', bind: `b179Co${i}`, keyword: effect.keyword, enabled: true, expires: 'cleanup' }; });
    if (!fx.length) { notes.push('Nothing is blocking or blocked by this creature.'); return true; }
    const r = run(fx); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  return false;
}
