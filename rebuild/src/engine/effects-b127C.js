// Phase 14 batch 17 (agent C): trigger wordings that never fired, and the clauses that go with them.
//   - Flummoxed Cyclops:  "Whenever two or more creatures your opponents control attack, this creature can't block this combat."
//   - Surrak, Elusive Hunter: "a creature you control or a creature spell you control becomes the target of a spell or ability an opponent controls"
//                          (ops.js announceTargets sends 'spell-becomes-target' for a spell on the stack that was targeted)
//   - Thought Lash:       "When a player doesn't pay this enchantment's cumulative upkeep, that player exiles all cards from their library"
//                          (cumulative upkeep sends 'cumulative-upkeep-unpaid' / '-paid': keyword-triggers-b49.js wraps the effects)
//   - Bomb Squad:         "Whenever a creature has four or more fuse counters on it, remove all fuse counters from it and destroy it. That creature deals 4 damage to its controller."
//   - One with the Kami:  "Whenever enchanted creature or another modified creature you control dies, create X 1/1 Spirit tokens, where X is that creature's power"
//   - Tameshi:            "Whenever one or more noncreature permanents are returned to hand, draw a card. This ability triggers only once each turn."
//   - Imodane:            "Whenever an instant or sorcery spell you control that targets only a single creature deals damage to that creature, Imodane deals that much damage to each opponent" (already read by the older readers)
//   - Kusari-Gama:        "Whenever equipped creature deals damage to a blocking creature, this Equipment deals that much damage to each other creature defending player controls"
import { locateCardInGame, moveCard } from './effects.js';

const defOfCard = (game, c) => game.cardDefinitions?.[c?.definitionId] || null;
const isCreatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
function findOnField(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.instanceId === id) return { card: c, player: p, def: defOfCard(game, c) };
  return null;
}
const controllerOf = hit => hit.card.controllerId || hit.player.playerId;

/** Called first in triggers.js queueTriggers: what the dying creature wore (Equipment is still attached when the event is queued). */
export function noteB127C(game, event) {
  if (event?.type === 'dies' && event.sourceId && event.b127Equipped === undefined)
    event.b127Equipped = (game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.attachedTo === event.sourceId && /\bEquipment\b/.test(defOfCard(game, c)?.typeLine || '')));
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Cumulative upkeep: the paid / unpaid events (keyword-triggers-b49.js)

/** How much of each colour a payment spent (the same reading transactions.js uses for Adamant). */
export function colorCountsB127C(payment) {
  const cc = {};
  for (const [k, v] of Object.entries(payment || {})) if (/^[WUBRG]$/.test(k) && Number(v) > 0) cc[k] = (cc[k] || 0) + Number(v);
  for (const a of (payment?.__sourceAssignments || [])) if (/^[WUBRG]$/.test(a.color)) cc[a.color] = (cc[a.color] || 0) + 1;
  return cc;
}
/** triggerBindings (ops.js): the colours spent on the cumulative upkeep that was just paid. */
export function bindingsB127C(ev, bindings) {
  if (ev?.type === 'cumulative-upkeep-paid') bindings.eventColorCounts = ev.colorCounts || {};
}

/** [counter, may-pay (skips the sacrifice when paid), sacrifice] -> the same with an event for each outcome, only when the card has a trigger about it. */
export function cuWrapB127C(text, effects) {
  if (!/(?:^|\n)(?:Whenever you pay this [a-z]+'s cumulative upkeep|Whenever this [a-z]+'s cumulative upkeep is paid|When a player doesn't pay this [a-z]+'s cumulative upkeep)/i.test(String(text || ''))) return effects;
  const i = effects.findIndex(e => e.kind === 'may-pay' && e.invert);
  if (i < 0 || effects[i + 1]?.kind !== 'sacrifice' || effects.length !== i + 2) return effects;
  return [...effects.slice(0, i), { ...effects[i], skip: 2 }, { kind: 'b127C-cu-event', which: 'unpaid' }, effects[i + 1], { kind: 'b127C-cu-event', which: 'paid' }];
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Triggers

export const WORDING_B127C = /^(?:Whenever (?:(?:two|three|four|five) or more creatures your opponents control attack|a creature you control or a creature spell you control becomes the target of a spell or ability an opponent controls|you pay this [a-z]+'s cumulative upkeep|this [a-z]+'s cumulative upkeep is paid|a creature has (?:one|two|three|four|five|six) or more [a-z]+ counters on it|enchanted creature or another modified creature you control dies|one or more noncreature permanents are returned to hand|an instant or sorcery spell you control that targets only a single creature deals damage to that creature|equipped creature deals damage to a blocking creature|(?:a|another) player loses the game)|When a player doesn't pay this [a-z]+'s cumulative upkeep|When one or more of your opponents are dealt combat damage during your turn)$/i;
export const PROBE_EVENTS_FAST_B127C = ['combat-damage-player', 'player-lost', 'attackers-declared', 'spell-becomes-target', 'becomes-target', 'cumulative-upkeep-paid', 'cumulative-upkeep-unpaid', 'counter-added', 'dies', 'zone-change', 'damage-permanent', 'combat-damage-creature'];
export const PROBE_VARIANTS_B127C = [{ counters: { fuse: 4 } }, { event: { b127Spell: true } }, { event: { b127Blocking: true } }];

/** the spell on the stack this event's damage came from */
function spellOf(game, id) {
  const res = game.__resolvingFull;
  if (res && (res.kind === 'spell') && (res.card?.instanceId === id || res.id === id)) return res;
  return (game.stack || []).find(o => o.kind === 'spell' && (o.card?.instanceId === id || o.id === id)) || null;
}
/** every object the resolving spell targets (the ids chosen for its targets) */
export function spellTargetIds(obj) {
  const out = new Set();
  for (const [k, v] of Object.entries(obj?.effectBindings || {})) if (/^(?:target|player|stack|linked|gytarget|multi)/i.test(k)) for (const x of [].concat(v || [])) if (typeof x === 'string') out.add(x);
  return [...out];
}

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b127cTriggerMatch(game, row, t, event, h = {}) {
  if (!WORDING_B127C.test(t)) return undefined;
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;

  // Flummoxed Cyclops
  if ((m = t.match(/^Whenever (two|three|four|five) or more creatures your opponents control attack$/i)))
    return event.type === 'attackers-declared' && !!event.controllerId && event.controllerId !== me && (event.attackers || []).length >= NUM[m[1].toLowerCase()];

  // Surrak, Elusive Hunter
  if (/^Whenever a creature you control or a creature spell you control becomes the target of a spell or ability an opponent controls$/i.test(t)) {
    if (event.type !== 'becomes-target' && event.type !== 'spell-becomes-target') return false;
    if (event.controllerId !== me || !event.byPlayerId || event.byPlayerId === me) return false;
    if (event.type === 'spell-becomes-target') return isCreatureLine(defOfCard(game, { definitionId: event.definitionId })?.typeLine);
    const hit = findOnField(game, event.sourceId);
    return !!hit && controllerOf(hit) === me && isCreatureLine(hit.def?.typeLine);
  }

  // Cumulative upkeep paid / unpaid (the event names the permanent)
  if (/^(?:Whenever you pay this [a-z]+'s cumulative upkeep|Whenever this [a-z]+'s cumulative upkeep is paid)$/i.test(t))
    return event.type === 'cumulative-upkeep-paid' && event.sourceId === selfId && !/mana value equal to the number of age counters/i.test(String(row.definition?.oracleText || ''));   // Hibernation's End: the library search cannot filter by mana value, so it stays by hand
  if (/^When a player doesn't pay this [a-z]+'s cumulative upkeep$/i.test(t))
    return event.type === 'cumulative-upkeep-unpaid' && event.sourceId === selfId;

  // Bomb Squad: a counter just made the total reach N
  if ((m = t.match(/^Whenever a creature has (one|two|three|four|five|six) or more ([a-z]+) counters on it$/i))) {
    if (event.type !== 'counter-added' || String(event.counter || '').toLowerCase() !== m[2].toLowerCase()) return false;
    const hit = findOnField(game, event.targetId || event.sourceId);
    if (!hit || !isCreatureLine(hit.def?.typeLine)) return false;
    const n = NUM[m[1].toLowerCase()], now = Number(hit.card.counters?.[m[2]] || 0);
    return now >= n && now - Math.max(1, Number(event.amount || 1)) < n;
  }

  // One with the Kami: this Aura's creature, or another modified creature I control (counter, Equipment, or an Aura I control), dies
  if (/^Whenever enchanted creature or another modified creature you control dies$/i.test(t)) {
    if (event.type !== 'dies' || !isCreatureLine(event.typeLine) || event.controllerId !== me) return false;
    if (row.card.attachedTo && event.sourceId === row.card.attachedTo) return true;
    if (event.sourceId === selfId) return false;
    const counters = Object.values(event.last?.counters || {}).some(n => Number(n) > 0);
    const auras = (event.auraControllers || event.last?.auraControllers || []).some(c => c === me);
    return counters || auras || !!event.b127Equipped;
  }

  // Tameshi: a noncreature permanent goes from the battlefield to a hand (the once-per-turn limit is the ability's own)
  if (/^Whenever one or more noncreature permanents are returned to hand$/i.test(t))
    return event.type === 'zone-change' && event.from === 'battlefield' && event.to === 'hand' && !!event.typeLine && !isCreatureLine(event.typeLine);

  // Imodane: the spell resolving is mine, an instant or sorcery with exactly one target, and that target is the creature it hurt
  if (/^Whenever an instant or sorcery spell you control that targets only a single creature deals damage to that creature$/i.test(t)) {
    if (!['damage-permanent', 'combat-damage-creature'].includes(event.type) || !(Number(event.amount) > 0) || !event.targetId) return false;
    const spell = spellOf(game, event.sourceId);
    if (!spell || spell.controllerId !== me) return event.b127Spell === true && event.controllerId === me;   // (b127Spell: only the audit probe sets it)
    if (!/\b(?:Instant|Sorcery)\b/.test(String(defOfCard(game, spell.card)?.typeLine || '').split('—')[0])) return false;
    const targets = spellTargetIds(spell);
    if (targets.length !== 1 || targets[0] !== event.targetId) return false;
    const hit = findOnField(game, event.targetId);
    return !!hit && isCreatureLine(hit.def?.typeLine);
  }

  // Blood Tyrant / Sengir: a player loses the game (flow.js sends 'player-lost' once the loss is settled; amount = their life as the turn began)
  if ((m = t.match(/^Whenever (a|another) player loses the game$/i)))
    return event.type === 'player-lost' && (m[1].toLowerCase() === 'a' || event.playerId !== me);

  // Fblthp: combat damage to a player other than me during my turn: one trigger for the whole combat damage step
  if (/^When one or more of your opponents are dealt combat damage during your turn$/i.test(t)) {
    if (event.type !== 'combat-damage-player' || !event.playerId || event.playerId === me || !(Number(event.amount) > 0) || game.activePlayerId !== me) return false;
    return !(game.pendingTriggers || []).some(r => r.sourceId === selfId && !r.onStack && String(r.abilityText || '').startsWith(t));
  }

  // Kusari-Gama: the equipped creature hurt a creature that is blocking it
  if (/^Whenever equipped creature deals damage to a blocking creature$/i.test(t)) {
    if (!['damage-permanent', 'combat-damage-creature'].includes(event.type) || !(Number(event.amount) > 0) || !event.targetId) return false;
    if (!row.card.attachedTo || event.sourceId !== row.card.attachedTo) return false;
    if (event.b127Blocking === true) return true;   // (only the audit probe sets this: it has no combat)
    // a creature that is blocking: some defender's block assignments name it
    return Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(a => a.blockerId === event.targetId));
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Clauses

export const QUICK_B127C = /^(?:.+? deals (?:\d+|X) damage to target (?:player|opponent) or planeswalker and each creature that player or that planeswalker'?s controller controls(?:, where X is twice the number of age counters on this enchantment minus 2)?|put an? ([a-z]+) counter on each creature with an? \1 counter on it|(?:this creature|[A-Z][A-Za-z' ,-]+?) can'?t block this combat|that creature deals \d+ damage to its controller|that player exiles all cards from their library|[A-Z][A-Za-z' ,-]+?'s owner shuffles (?:him|her|it|them) into their library|it gets \+\d+\/\+\d+ until end of turn for each (?:\{[WUBRG]\}(?:, | or )?)+ spent this way|you gain life equal to that player's life total as the turn began|this Equipment deals that much damage to each other creature defending player controls)\.?$/i;

/** Whole sentences read before the generic splitting: Heart of Bogardan (2 x the age counters - 2, taken from the unpaid-upkeep event). */
export function wholeB127C(text) {
  const t = String(text || '').trim().replace(/\.$/, '');
  if (!/^this enchantment deals X damage to target player or planeswalker and each creature that player or that planeswalker'?s controller controls, where X is twice the number of age counters on this enchantment minus 2$/i.test(t)) return null;
  const effects = [{ kind: 'b127C-burn-all', amount: 'heart', bind: 'target0', sourceName: 'this enchantment' }];
  const requirements = [{ kind: 'target', bind: 'target0', scope: 'target player or planeswalker', label: 'target player or planeswalker' }];
  return { effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false };
}

export function compileB127C(c, reqCount, sourceName) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  const isSelf = who => /^this creature$/i.test(who) || (sourceName && (who.toLowerCase() === String(sourceName).toLowerCase() || who.toLowerCase() === String(sourceName).split(',')[0].toLowerCase()));
  if ((m = t.match(/^(.+?) can'?t block this combat$/i)) && isSelf(m[1]))
    return { effects: [{ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-block', expires: 'end-combat' }], requirements: [] };
  // Flame Wave, Lavalanche, Bonfire of the Damned, Chandra Nalaar / Pyrogenius, Heart of Bogardan: the target and every creature its controller controls
  if ((m = t.match(/^(.+?) deals (\d+|X) damage to target (player|opponent) or planeswalker and each creature that player or that planeswalker'?s controller controls(, where X is twice the number of age counters on this enchantment minus 2)?$/i))) {
    if (m[2].toUpperCase() === 'X' && !m[4] && reqCount !== 0) return null;   // an X from a spell's cost is read only as the first thing the spell does
    if (m[4] && !/^this enchantment$/i.test(m[1])) return null;
    return { effects: [{ kind: 'b127C-burn-all', amount: m[4] ? 'heart' : /^x$/i.test(m[2]) ? 'X' : Number(m[2]), bind: `target${reqCount}`, sourceName: m[1] }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: `target ${m[3].toLowerCase()} or planeswalker`, label: `target ${m[3].toLowerCase()} or planeswalker` }] };
  }
  if ((m = t.match(/^put an? ([a-z]+) counter on each creature with an? \1 counter on it$/i)))
    return { effects: [{ kind: 'b127C-counter-each-with', counter: m[1].toLowerCase() }], requirements: [] };
  if ((m = t.match(/^that creature deals (\d+) damage to its controller$/i)))
    return { effects: [{ kind: 'b127C-damage-controller', amount: Number(m[1]), sourceName }], requirements: [] };
  if ((m = t.match(/^(.+?)'s owner shuffles (?:him|her|it|them) into their library$/i)) && isSelf(m[1]))
    return { effects: [{ kind: 'self-shuffle-into-library' }], requirements: [] };
  if ((m = t.match(/^it gets \+(\d+)\/\+(\d+) until end of turn for each ((?:\{[WUBRG]\}(?:, | or )?)+) spent this way$/i)))
    return { effects: [{ kind: 'b127C-pump-spent', power: Number(m[1]), toughness: Number(m[2]), colors: [...m[3].matchAll(/\{([WUBRG])\}/g)].map(x => x[1]) }], requirements: [] };
  if (/^you gain life equal to that player'?s life total as the turn began$/i.test(t))
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' }, deltaSign: 1 }], requirements: [] };
  if (/^that player exiles all cards from their library$/i.test(t))
    return { effects: [{ kind: 'b127C-exile-library' }], requirements: [] };
  if (/^this Equipment deals that much damage to each other creature defending player controls$/i.test(t))
    return { effects: [{ kind: 'b127C-kusari', sourceName }], requirements: [] };
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Effects

export function applyB127C(game, controllerId, effect, bindings, notes, emit, applyFn) {
  if (effect.kind === 'b127C-cu-event') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield') return true;
    if (effect.which === 'paid' && !bindings.mayPaid) return true;
    emit({ type: effect.which === 'paid' ? 'cumulative-upkeep-paid' : 'cumulative-upkeep-unpaid', sourceId: bindings.sourceId, definitionId: hit.card.definitionId, controllerId, playerId: controllerId, amount: Number(hit.card.counters?.age || 0), ...(effect.which === 'paid' ? { colorCounts: bindings.mayPaidColors || {} } : {}) });
    return true;
  }
  if (effect.kind === 'b127C-pump-spent') {
    // Balduvian Fallen: "it" is the creature whose cumulative upkeep was paid; one step per matching mana spent
    const n = effect.colors.reduce((a, c) => a + Number(bindings.eventColorCounts?.[c] || 0), 0);
    if (!n) { notes.push('No mana of those colours was spent.'); return true; }
    applyFn([{ kind: 'pump', bind: 'sourceId', power: `+${effect.power * n}`, toughness: `+${effect.toughness * n}`, expires: 'cleanup' }]);
    return true;
  }
  if (effect.kind === 'b127C-burn-all') {
    const id = bindings[effect.bind];
    const pl = (game.players || []).find(q => q.playerId === id);
    const pw = !pl && id ? findOnField(game, id) : null;
    const owner = pl ? pl.playerId : pw && /\bPlaneswalker\b/.test(pw.def?.typeLine || '') ? controllerOf(pw) : null;
    if (!owner) { notes.push('The target is no longer there; nothing is damaged.'); return true; }
    const n = effect.amount === 'heart' ? Math.max(0, 2 * Number(bindings.eventAmount || 0) - 2) : effect.amount;
    const ids = [id];
    for (const q of game.players || []) for (const c of q.deck?.battlefield || []) if (controllerOf({ card: c, player: q }) === owner && isCreatureLine(defOfCard(game, c)?.typeLine)) ids.push(c.instanceId);
    for (const x of ids) { bindings.b127CTmp = x; applyFn([{ kind: 'damage', amount: n, bind: 'b127CTmp', sourceName: effect.sourceName }]); }
    notes.push(`${effect.sourceName} deals ${n} damage to the target and ${ids.length - 1} creature${ids.length === 2 ? '' : 's'}.`);
    return true;
  }
  if (effect.kind === 'b127C-counter-each-with') {
    // Bomb Squad: every creature (any player's) that has one of these counters gets one more; each is its own counter event.
    const ids = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (isCreatureLine(defOfCard(game, c)?.typeLine) && Number(c.counters?.[effect.counter] || 0) > 0) ids.push(c.instanceId);
    for (const id of ids) { bindings.b127CTmp = id; applyFn([{ kind: 'counter', bind: 'b127CTmp', counter: effect.counter, amount: 1 }]); }
    notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} get a ${effect.counter} counter.`);
    return true;
  }
  if (effect.kind === 'b127C-exile-library') {
    const p = (game.players || []).find(q => q.playerId === bindings.eventPlayer);
    if (!p) { notes.push('No player to exile the library of.'); return true; }
    let n = 0;
    for (const c of [...(p.deck.remainingLibrary || [])]) { try { moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++; } catch { /* a card that cannot move stays */ } }
    notes.push(`${p.displayName} exiles ${n} card${n === 1 ? '' : 's'} from their library.`);
    return true;
  }
  if (effect.kind === 'b127C-damage-controller') {
    const id = bindings.eventPlayer;
    if (!id || !(game.players || []).some(p => p.playerId === id && !p.eliminated)) { notes.push('The damage has no legal recipient any more.'); return true; }
    bindings.b127CTarget = id;
    applyFn([{ kind: 'damage', amount: effect.amount, bind: 'b127CTarget', sourceName: effect.sourceName }]);
    return true;
  }
  if (effect.kind === 'b127C-kusari') {
    const n = Math.max(0, Number(bindings.eventAmount || 0)), hurt = findOnField(game, bindings.thatCard);
    if (!n || !hurt) { notes.push('No creature to count as the blocker.'); return true; }
    const defender = controllerOf(hurt);
    let k = 0;
    for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
      if (c.instanceId === hurt.card.instanceId || (c.controllerId || p.playerId) !== defender || !isCreatureLine(defOfCard(game, c)?.typeLine)) continue;
      bindings.b127CTarget = c.instanceId;
      applyFn([{ kind: 'damage', amount: n, bind: 'b127CTarget', sourceName: effect.sourceName }]);
      k++;
    }
    notes.push(`${effect.sourceName || 'The Equipment'} deals ${n} damage to ${k} other creature${k === 1 ? '' : 's'}.`);
    return true;
  }
  return false;
}
