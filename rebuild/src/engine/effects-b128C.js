// Phase 14 batch 18 (agent C): "… this turn" watchers: a delayed trigger that lasts until end of turn.
//   - "When that creature dies this turn, …" (Make Your Mark, Searing Blood, Virulent Wound, Kelsien, Cryptek, Sandals of Abdallah, Together Forever,
//     Graceful Reprieve, Adarkar Valkyrie …): fires once, for the one creature the spell or ability targeted.
//   - "Whenever a [nontoken] creature [you control] dies this turn, …" (Death Frenzy, Gnawing Crescendo, Massacre Girl): repeats until end of turn.
//   - "Whenever a creature attacks / blocks this turn, …" (Ondu Rising, Basri, Battle Cry, Noxious Assault, Mage Hunters' Onslaught).
//   - "Whenever you cast a creature spell this turn, …" (Glimpse of Nature), "Whenever a creature or enchantment you control enters this turn, …"
//     (Rite of Harmony), "Whenever you gain life this turn, …" (Vizkopa Guildmage), "Whenever a card is put into an opponent's graveyard from
//     anywhere this turn, …" (Duskmantle Guildmage).
// The watcher is a delayed trigger (game.delayedTriggers) whose `when.b128C` names what it watches and the turn it lasts for.
// triggers.js dueDelayedTriggers asks dueB128C about each one. Creatures die while the spell is still resolving (damage, counters),
// before the watcher exists, so applyB128C also looks through the resolution's own event log (bindings.__log) for a death it missed.
import { fitsB210A } from './effects-b210A.js';   // b210A
import { fitsB199B } from './effects-b199B.js';   // b199B
import { locateCardInGame } from './effects.js';
import { fitsB153A } from './effects-b153A.js';   // b153A
import { fitsB159C } from './effects-b159C.js';   // b159C
import { fitsB175C } from './effects-b175C.js';   // b175C
import { fitsB192C } from './effects-b192C.js';   // b192C

export const QUICK_B128C = /^(?:When|Whenever) .+? this turn, /i;

const FRONT = tl => String(tl || '').split('—')[0];
const creatureLine = tl => /\bCreature\b/.test(FRONT(tl));
const WHITELIST = new Set(['life', 'draw', 'create-token', 'player-counter', 'damage', 'return-ids', 'bounce', 'destroy', 'designation', 'pump-each', 'pump', 'counter', 'grant-keyword', 'damage-each']);   // b141A: damage-each (Electric Seaweed)
const isTargetReq = r => r?.kind === 'target' && typeof r.bind === 'string';
const SINGLE_CREATURE_SCOPE = s => /\bcreature\b/i.test(s) && !/\b(?:planeswalker|player|permanent|spell|battle|creatures)\b|\bor\b|\bup to\b/i.test(s);

/** The effect text after "this turn, ": the reading, or null when it is not one of the safe, exact ones. `ev` is the event the watcher waits for. */
function innerB128C(text, sourceName, compileFn, ev) {
  let s = String(text || '').trim().replace(/\.$/, '');
  if (!s || /\b(?:may|unless|if|instead|then|where|each opponent's|target|those|them|they|their)\b/i.test(s)) return null;
  // Massacre Girl: the one creature the effect must leave out is the source itself.
  const name = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let m;
  if ((m = s.match(new RegExp(`^each creature other than (?:this creature${name ? `|${name}` : ''}) gets ([+-]\\d+)/([+-]\\d+) until end of turn$`, 'i'))))
    return [{ kind: 'pump-each', scope: 'all', filter: 'creature', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup', exceptSource: true }];
  // "its controller" / "the creature's controller" is the player who controlled it (the trigger's player).
  s = s.replace(/\b(?:its|that creature'?s|the creature'?s) controller\b(?!'s)/gi, 'that player');
  const r = compileFn(s, { sourceName });
  if (!r || !r.supported || (r.unsupported || []).length || (r.requirements || []).length || !(r.effects || []).length) return null;
  if (/"[+-]?X"|"X"|that many|that much/.test(JSON.stringify(r.effects).replace(/"bind":"eventAmount"/g, '')) && !(ev === 'life-gained' && /that much/i.test(s))) return null;   // an X or a count worked out by the spell is not known to the watcher later (Song of Blood)
  const onCard = ev === 'attacks' || ev === 'blocks' || ev === 'enters-battlefield';   // "it" is the creature that attacked / blocked / entered
  for (const e of r.effects) {
    if (!WHITELIST.has(e.kind) || (e.forPlayerBind && e.forPlayerBind !== 'eventPlayer') || e.optionalTarget) return null;
    if (e.kind === 'damage' && !(e.bind === 'eventPlayer' || e.bind === 'sourceId')) return null;
    if (e.kind === 'damage-each' && typeof e.amount !== 'number') return null;   // b141A
    if (e.kind === 'player-counter' && e.playerBind && e.playerBind !== 'eventPlayer') return null;
    if ((e.kind === 'bounce' || e.kind === 'return-ids') && !(ev === 'dies' && (e.bind === 'thatCard' || e.bind === 'eventCard' || e.fromBind === '__recent'))) return null;
    if (e.kind === 'destroy' && e.bind !== 'sourceId') return null;
    if (['pump', 'counter', 'grant-keyword'].includes(e.kind) && !(onCard && e.bind === 'eventCard')) return null;
    if (e.kind === 'life' && e.amount && typeof e.amount === 'object' && !(ev === 'life-gained' && e.amount.kind === 'binding' && e.amount.bind === 'eventAmount')) return null;
    if (e.kind === 'draw' && e.amount && typeof e.amount === 'object') return null;
    if (e.kind === 'create-token' && e.amount && typeof e.amount === 'object') return null;
  }
  return r.effects;
}

/** The thing the watcher watches (not who it is for: that is the ability's controller). null when the wording is not one of these. */
function parseWatch(who, word, before) {
  let m;
  const one = () => {   // "that creature": the one creature this spell or ability targeted (any other target, or a target that is not a single creature, stays by hand)
    const tg = before.filter(isTargetReq);
    return tg.length === 1 && before.length === 1 && SINGLE_CREATURE_SCOPE(tg[0].scope || '') ? tg[0].bind : null;
  };
  if (word === 'when' && (m = who.match(/^(?:that|the) creature dies$/i))) { const bind = one(); return bind ? { ev: 'dies', bind } : null; }
  if (word === 'when' && (m = who.match(/^it dies under your control$/i))) { const bind = one(); return bind ? { ev: 'dies', bind, mine: true } : null; }   // Desperate Measures: only if you control it as it dies
  if (word === 'when' && (m = who.match(/^target creature(?: other than this creature)?\s+dies$/i))) return before.length ? null : { ev: 'dies', bind: 'target0', newTarget: who.replace(/\s+dies$/i, '').toLowerCase() };
  if (word !== 'whenever') return null;
  if ((m = who.match(/^an? (nontoken )?creature( you control)? dies$/i))) return { ev: 'dies', repeat: true, nontoken: !!m[1], mine: !!m[2] };
  if (/^an? creature dealt damage by that creature dies$/i.test(who)) { const bind = one(); return bind ? { ev: 'b175C-dies-damaged', repeat: true, bind } : null; }   // b175C: Touch of Moonglove
  if (/^another creature dies$/i.test(who)) return { ev: 'dies', repeat: true, exceptSelf: true };   // b141A: Electric Seaweed (not the creature that made the watcher)
  if ((m = who.match(/^that creature attacks (the monarch|one of your opponents)$/i))) { const bind = one(); return bind ? { ev: 'attacks', repeat: true, bind, atWho: /monarch/i.test(m[1]) ? 'monarch' : 'opp' } : null; }   // b158C: Okoye, Maeve (the one creature the spell targeted, attacking that player directly)
  if ((m = who.match(/^an? creature attacks$/i))) return { ev: 'attacks', repeat: true };
  if ((m = who.match(/^an? creature you control attacks$/i))) return { ev: 'attacks', repeat: true, mine: true };   // b137A: Indulge
  if ((m = who.match(/^an? creature blocks$/i))) return { ev: 'blocks', repeat: true };
  if ((m = who.match(/^an? creature an opponent controls blocks$/i))) return { ev: 'blocks', repeat: true, oppBlocker: true };   // b133B: Benefactor's Draught
  if ((m = who.match(/^you cast an? (creature|noncreature) spell$/i))) return { ev: 'spell-cast', repeat: true, mine: true, types: [m[1].toLowerCase()] };
  if ((m = who.match(/^an? (creature|creature or enchantment) you control enters$/i))) return { ev: 'enters-battlefield', repeat: true, mine: true, types: m[1].toLowerCase().split(' or ') };
  // b134A: Subira ("with power 2 or less", to a player) and Flitterwing Nuisance (to a player or planeswalker): one trigger per creature that deals combat damage
  if ((m = who.match(/^an? creature you control(?: with power (\d+) or less)? deals combat damage to a player( or planeswalker)?$/i))) return { ev: 'combat-damage-player', repeat: true, mine: true, ...(m[1] ? { maxPower: Number(m[1]) } : {}), ...(m[2] ? { pw: true } : {}) };
  if (/^you gain life$/i.test(who)) return { ev: 'life-gained', repeat: true, mine: true };
  if (/^an? card is put into an opponent'?s graveyard from anywhere$/i.test(who)) return { ev: 'put-into-graveyard', repeat: true, opp: true };
  return null;
}

/** effects.js compileEffectTextUncachedInner: one sentence of a spell / ability, with the parts compiled before it (their targets are what "that creature" means). */
export function compileSeqB128C(clauses, i, parts, sourceName, compileFn) {
  const t = String(clauses[i] || '').trim().replace(/\.$/, '');
  const m = QUICK_B128C.test(t) && t.match(/^(When|Whenever) (.+?) this turn, (.+)$/i);
  if (!m) return null;
  const before = (parts || []).flatMap(p => p.requirements || []);
  if ((parts || []).some(p => (p.unsupported || []).length)) return null;
  const watch = parseWatch(m[2].trim(), m[1].toLowerCase(), before);
  if (!watch) return null;
  const effects = innerB128C(m[3], sourceName, compileFn, watch.ev);
  if (!effects) return null;
  const reqs = watch.newTarget ? [{ kind: 'target', bind: 'target0', scope: watch.newTarget, label: watch.newTarget, ...(/other than this creature/.test(watch.newTarget) ? { notSource: true } : {}) }] : [];   // notSource: requirements.js leaves the source itself out
  const { newTarget, ...spec } = watch;
  return { part: { effects: [{ kind: 'b128C-watch', ...spec, effects }], requirements: reqs, unsupported: [] }, consumed: 1 };
}

function fits(w, ev, controllerId, game) {
  if (w.ev === 'b213A-combat') return ['combat-damage-player', 'combat-damage-creature'].includes(ev?.type) && !!w.cardId && ev.sourceId === w.cardId && Number(ev.amount || 0) > 0;   // b213A: Long River Lurker
  { const h = fitsB210A(w, ev); if (h !== undefined) return h; }   // b210A: Vigorous Charge, Song of Blood, Delif's Cube
  { const h = fitsB199B(w, ev, game); if (h !== undefined) return h; }   // b199B: Shriveling Rot
  { const h = fitsB153A(w, ev, controllerId, game); if (h !== undefined) return h; }   // b153A: Theoretical Duplication
  { const h = fitsB159C(w, ev); if (h !== undefined) return h; }   // b159C: Melira, the Living Cure
  { const h = fitsB192C(w, ev, controllerId); if (h !== undefined) return h; }   // b192C: Dalkovan Encampment, All-Out Assault
  { const h = fitsB175C(w, ev, game); if (h !== undefined) return h; }   // b175C: Touch of Moonglove
  if (w.ev === 'combat-damage-player' && w.pw && ev?.type === 'combat-damage-creature') {   // b134A: combat damage dealt to a planeswalker
    const t = ev.targetId && locateCardInGame(game, ev.targetId);
    return !!t && (!w.self || ev.sourceId === w.selfId) /* b192A */ && /\bPlaneswalker\b/.test(String(game.cardDefinitions?.[t.card.definitionId]?.typeLine || '')) && (w.anyController || ev.controllerId === controllerId) && Number(ev.amount || 0) > 0 && (w.maxPower == null || Number(ev.power) <= w.maxPower);
  }
  if (w.ev === 'b140B-life-gained-any') return ev?.type === 'life-gained' && Number(ev.amount || 0) > 0 && !!ev.playerId;   // b140B: False Cure (any player's life gain; eventPlayer is that player)
  if (w.ev === 'b139A-deals') {   // b139A: Niko Aris "whenever that creature deals damage this turn" (any damage, to anything; the creature is the event's source)
    return ['damage-permanent', 'combat-damage-creature', 'combat-damage-player', 'damage-player'].includes(ev?.type) && !!w.cardId && ev.sourceId === w.cardId && Number(ev.amount || 0) > 0;
  }
  if (w.ev === 'b212C-dealt') return ['damage-permanent', 'combat-damage-creature'].includes(ev?.type) && !!w.cardId && ev.targetId === w.cardId && Number(ev.amount || 0) > 0;   // b212C: Arcbond
  if (w.ev === 'b139A-dealt') {   // b139A: Green Dragon "whenever a creature an opponent controls is dealt damage" (combat or not; the damaged creature is the event's targetId)
    if (!['damage-permanent', 'combat-damage-creature'].includes(ev?.type) || !(Number(ev.amount || 0) > 0) || !ev.targetId) return false;
    const hit = locateCardInGame(game, ev.targetId);
    return !!hit && hit.zone === 'battlefield' && creatureLine(game.cardDefinitions?.[hit.card.definitionId]?.typeLine) && (hit.card.controllerId || hit.player.playerId) !== controllerId;
  }
  if (w.ev === 'b192A-left') return ev?.type === 'leaves-battlefield' && ev.sourceId === w.cardId;   // b192A: Ugin's Spirit token
  if (w.ev === 'b199C-justice') return ev?.type === 'combat-damage-player' && ev.playerId === controllerId && Number(ev.amount || 0) > 0;   // b199C: Harsh Justice (combat damage to you)
  if (ev?.type !== w.ev) return false;
  switch (w.ev) {
    case 'dies':
      if (w.exceptSelf && w.selfId && ev.sourceId === w.selfId) return false;   // b141A: "another creature"
      if (w.cardId) return ev.sourceId === w.cardId && (!w.mine || ev.controllerId === controllerId);
      if (!creatureLine(ev.typeLine)) return false;
      if (w.nontoken && ev.token) return false;
      if (w.mine && ev.controllerId !== controllerId) return false;
      return true;
    case 'attacks':
      if (w.atWho) {   // b158C: "that creature attacks the monarch / one of your opponents": that creature, at a player (not a planeswalker or battle)
        if (!w.cardId || ev.sourceId !== w.cardId || !ev.defenderId || ev.targetId) return false;
        if (w.atWho === 'opp') return ev.defenderId !== controllerId;
        return (game.players || []).some(p => p.playerId === ev.defenderId && (p.statuses || []).some(x => /^monarch$/i.test(String(x))));
      }
      return !!ev.sourceId && (!w.mine || ev.controllerId === controllerId);   // b137A: "a creature you control attacks"
    case 'blocks': return (!w.oppBlocker || (!!ev.controllerId && ev.controllerId !== controllerId)) && !!ev.blockerId && ev.sourceId === ev.blockerId && !ev.extraBlock;   // not the "becomes blocked" event with no blocker, and a creature blocking two attackers blocks once
    case 'spell-cast': {
      if (ev.controllerId !== controllerId) return false;
      if (w.colorB191C) return (ev.colors || game.cardDefinitions?.[ev.definitionId]?.colors || []).includes(w.colorB191C);   // b191C: Mountain Titan "whenever you cast a black spell"
      const isCreature = creatureLine(ev.typeLine);
      return w.types.includes('creature') ? isCreature : !isCreature;
    }
    case 'enters-battlefield':
      if (ev.controllerId !== controllerId) return false;
      return w.types.some(x => new RegExp(`\\b${x}\\b`, 'i').test(FRONT(ev.typeLine)));
    case 'combat-damage-player': return (!w.self || (!!w.selfId && ev.sourceId === w.selfId)) && (w.anyController /* b192A */ || ev.controllerId === controllerId) && Number(ev.amount || 0) > 0 && (w.maxPower == null || Number(ev.power) <= w.maxPower);   // b134A
    case 'life-gained': return ev.playerId === controllerId && Number(ev.amount || 0) > 0;
    case 'put-into-graveyard': {
      const owner = ev.ownerId || ev.playerId;
      return !!owner && owner !== controllerId && (game?.players || []).some(p => p.playerId === owner && !p.eliminated);
    }
    default: return false;
  }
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
  const hit = fits(w, event, d.controllerId, game);
  return { due: hit, keep: !hit || !!w.repeat };
}

export function applyB128C(game, controllerId, effect, bindings, notes) {
  if (effect.kind !== 'b128C-watch') return false;
  let id = null;
  if (effect.bind) {
    const v = bindings[effect.bind];
    id = Array.isArray(v) ? v[0] : v;
    if (!id || typeof id !== 'string') { notes.push('No creature to watch.'); return true; }
  }
  const { kind, bind, effects, ...spec } = effect;
  const w = { ...spec, untilTurn: Number(game.turnNumber || 0), ...(id ? { cardId: id } : {}), ...((spec.self || spec.exceptSelf) && bindings.sourceId ? { selfId: bindings.sourceId } : {}) };   // b138A: Lyra (self combat damage)
  const src = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || null;
  const sourceName = (src && game.cardDefinitions?.[src.definitionId]?.name) || 'Delayed effect';
  const d = { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: w.ev, afterTurn: Number(game.turnNumber || 0) - 1, b128C: w }, effects: structuredClone(effects), requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName };
  // Deaths earlier in this same resolution (damage, -X/-X, a counter) already happened: the watcher sees them from the resolution's own log.
  const missed = w.ev === 'dies' ? (bindings.__log || []).filter(ev => fits(w, ev, controllerId, game)) : [];
  if (missed.length) {
    game.pendingTriggers = game.pendingTriggers || [];
    const batchId = `trigger-batch:${Date.now()}:${Math.random()}`;
    const rows = (id ? missed.slice(0, 1) : missed).map((ev, i) => { const { __fx, ...clean } = ev; const row = rowB128C(d, clean); row.simultaneousBatchId = batchId; row.simultaneousTriggerId = `${batchId}:${i}`; row.controllerOrderIndex = i; row.stackOrderChosen = false; return row; });
    game.pendingTriggers.push(...rows);
  }
  if (!(id && missed.length)) game.delayedTriggers = [...(game.delayedTriggers || []), d];   // a named creature that already died has nothing left to watch
  notes.push(`${sourceName} will watch for this until end of turn.`);
  return true;
}
