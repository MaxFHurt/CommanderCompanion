// Phase 14 batch 18 (agent C): "When that creature dies this turn, …" delayed watchers.
//   - Make Your Mark / Otherworldly Outburst / Felonious Rage / Blessed Defiance / Scarblade's Malice / A Good Day to Die:
//        "Target creature gets +1/+0 until end of turn. When that creature dies this turn, create a 3/2 … token."
//   - Searing Blood / Virulent Wound: "… When that creature dies this turn, <card> deals 3 damage to the creature's controller / its controller gets a poison counter."
//   - Kelsien, Sandals of Abdallah, Time to Feed, Cryptek, Together Forever: "When that creature dies this turn, you get an experience counter / destroy this artifact / …"
//   - Graceful Reprieve, Adarkar Valkyrie: "When target creature dies this turn, return that card to the battlefield under its owner's / your control."
//   - Death Frenzy, Gnawing Crescendo, Massacre Girl: "Whenever a [nontoken] creature [you control] dies this turn, …" (repeats until end of turn)
// The watcher is a delayed trigger (game.delayedTriggers) whose `when.b128C` names the card (or the kind of creature) and the turn it lasts for.
// triggers.js dueDelayedTriggers asks dueB128C about each one. Creatures die while the spell is still resolving (damage, counters),
// before the watcher exists, so applyB128C also looks through the resolution's own event log (bindings.__log) for a death it missed.
import { locateCardInGame } from './effects.js';

export const QUICK_B128C = /^(?:When|Whenever) .+? dies this turn, /i;

const WHITELIST = new Set(['life', 'draw', 'create-token', 'player-counter', 'damage', 'return-ids', 'bounce', 'destroy', 'designation', 'pump-each']);
const isTargetReq = r => r?.kind === 'target' && typeof r.bind === 'string';
const SINGLE_CREATURE_SCOPE = s => /\bcreature\b/i.test(s) && !/\b(?:planeswalker|player|permanent|spell|battle|creatures)\b|\bor\b|\bup to\b/i.test(s);

/** The effect text after "dies this turn, ": the reading, or null when it is not one of the safe, exact ones. */
function innerB128C(text, sourceName, compileFn) {
  let s = String(text || '').trim().replace(/\.$/, '');
  if (!s || /\b(?:may|unless|if|instead|then|where|that many|each opponent|target)\b/i.test(s)) return null;
  // Massacre Girl: the one creature the effect must leave out is the source itself.
  const name = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let m;
  if ((m = s.match(new RegExp(`^each creature other than (?:this creature${name ? `|${name}` : ''}) gets ([+-]\\d+)/([+-]\\d+) until end of turn$`, 'i'))))
    return [{ kind: 'pump-each', scope: 'all', filter: 'creature', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup', exceptSource: true }];
  // "its controller" / "the creature's controller" is the player who controlled it as it died (the trigger's player).
  s = s.replace(/\b(?:its|that creature'?s|the creature'?s) controller\b(?!'s)/gi, 'that player');
  const r = compileFn(s, { sourceName });
  if (!r || !r.supported || (r.unsupported || []).length || (r.requirements || []).length || !(r.effects || []).length) return null;
  for (const e of r.effects) {
    if (!WHITELIST.has(e.kind) || e.forPlayerBind || e.optionalTarget) return null;
    if (e.kind === 'damage' && !(e.bind === 'eventPlayer' || e.bind === 'sourceId')) return null;
    if (e.kind === 'player-counter' && e.playerBind && e.playerBind !== 'eventPlayer') return null;
    if ((e.kind === 'bounce' || e.kind === 'return-ids') && !(e.bind === 'thatCard' || e.bind === 'eventCard' || e.fromBind === '__recent')) return null;
    if (e.kind === 'destroy' && e.bind !== 'sourceId') return null;
  }
  return r.effects;
}

/** effects.js compileEffectTextUncachedInner: one sentence of a spell / ability, with the parts compiled before it (their targets are what "that creature" means). */
export function compileSeqB128C(clauses, i, parts, sourceName, compileFn) {
  const t = String(clauses[i] || '').trim().replace(/\.$/, '');
  const m = QUICK_B128C.test(t) && t.match(/^(When|Whenever) (.+?) dies this turn, (.+)$/i);
  if (!m) return null;
  const word = m[1].toLowerCase(), who = m[2].trim(), rest = m[3];
  const before = (parts || []).flatMap(p => p.requirements || []);
  const reqs = [];
  let bind = null, filter = null, repeat = false, mm;
  if (word === 'when' && /^(?:that|the) creature$/i.test(who)) {
    const tg = before.filter(isTargetReq);
    // "that creature" is the one creature this spell or ability targeted: more than one target, or a target that is not a single creature, stays by hand.
    if (before.length !== 1 || tg.length !== 1 || !SINGLE_CREATURE_SCOPE(tg[0].scope || '') || (parts || []).some(p => (p.unsupported || []).length)) return null;
    bind = tg[0].bind;
  } else if (word === 'when' && (mm = who.match(/^target creature(?: other than this creature)?$/i))) {
    if (before.length) return null;
    bind = 'target0';
    const scope = who.toLowerCase();
    reqs.push({ kind: 'target', bind, scope, label: scope });
  } else if (word === 'whenever' && (mm = who.match(/^an? (nontoken )?creature( you control)?$/i))) {
    filter = { nontoken: !!mm[1], mine: !!mm[2] };
    repeat = true;
  } else return null;
  const effects = innerB128C(rest, sourceName, compileFn);
  if (!effects) return null;
  return { part: { effects: [{ kind: 'b128C-dies-watch', bind, filter, repeat, effects }], requirements: reqs, unsupported: [] }, consumed: 1 };
}

const creatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);
function fits(w, ev, controllerId) {
  if (ev?.type !== 'dies') return false;
  if (w.cardId) return ev.sourceId === w.cardId;
  if (!creatureLine(ev.typeLine)) return false;
  if (w.filter?.nontoken && ev.token) return false;
  if (w.filter?.mine && ev.controllerId !== controllerId) return false;
  return true;
}

/** The row the stack takes for a watcher that saw the event (the same shape triggers.js builds for other delayed triggers). */
function rowB128C(d, event) {
  return { id: `trigger:${Date.now()}:${Math.random()}`, controllerId: d.controllerId, sourceId: d.sourceId, sourceDefinitionId: d.sourceDefinitionId, sourceName: d.sourceName, abilityId: d.id, abilityText: `${d.sourceName}: delayed effect`, effectText: '', modal: null, compiled: { supported: true, effects: d.effects, requirements: [], unsupported: [] }, event: structuredClone(event), createdAt: new Date().toISOString() };
}

/** triggers.js dueDelayedTriggers: null when `d` is not one of these watchers; otherwise whether it is due now and whether it stays. */
export function dueB128C(game, d, event) {
  const w = d?.when?.b128C;
  if (!w) return null;
  if (Number(game.turnNumber || 0) > Number(w.untilTurn || 0)) return { due: false, keep: false };   // "this turn" is over
  const hit = fits(w, event, d.controllerId);
  return { due: hit, keep: !hit || !!w.repeat };
}

export function applyB128C(game, controllerId, effect, bindings, notes) {
  if (effect.kind !== 'b128C-dies-watch') return false;
  let id = null;
  if (effect.bind) {
    const v = bindings[effect.bind];
    id = Array.isArray(v) ? v[0] : v;
    if (!id || typeof id !== 'string') { notes.push('No creature to watch.'); return true; }
  }
  const w = { untilTurn: Number(game.turnNumber || 0), repeat: !!effect.repeat, ...(id ? { cardId: id } : { filter: effect.filter || {} }) };
  const src = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || null;
  const sourceName = effect.sourceName || (src && game.cardDefinitions?.[src.definitionId]?.name) || 'Delayed effect';
  const d = { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'dies', afterTurn: Number(game.turnNumber || 0) - 1, b128C: w }, effects: structuredClone(effect.effects), requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName };
  // Deaths earlier in this same resolution (damage, -X/-X, a counter) already happened: the watcher sees them from the resolution's own log.
  const missed = (bindings.__log || []).filter(ev => fits(w, ev, controllerId));
  const dead = id && !!missed.length;
  if (missed.length) {
    game.pendingTriggers = game.pendingTriggers || [];
    const batchId = `trigger-batch:${Date.now()}:${Math.random()}`;
    const rows = (id ? missed.slice(0, 1) : missed).map((ev, i) => { const { __fx, ...clean } = ev; const row = rowB128C(d, clean); row.simultaneousBatchId = batchId; row.simultaneousTriggerId = `${batchId}:${i}`; row.controllerOrderIndex = i; row.stackOrderChosen = false; return row; });
    game.pendingTriggers.push(...rows);
  }
  if (!dead) game.delayedTriggers = [...(game.delayedTriggers || []), d];   // a named creature that already died has nothing left to watch
  notes.push(`${sourceName} will watch for ${id ? 'that creature' : 'a creature'} dying this turn.`);
  return true;
}
