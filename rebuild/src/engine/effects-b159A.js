// Phase 15 batch 49 (agent A): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Malamet Battle Glyph: "Choose target creature you control and target creature you don't control. If the creature you control entered this turn,
//    put a +1/+1 counter on it. Then those creatures fight each other."
//  - Beastie Beatdown: "Choose target creature you control and target creature an opponent controls. Delirium — If there are four or more card types
//    among cards in your graveyard, put two +1/+1 counters on the creature you control. The creature you control deals damage equal to its power to …"
//  - Outmuscle: "Put a +1/+1 counter on target creature you control, then it fights target creature you don't control. Adamant — If at least three green
//    mana was spent to cast this spell, the creature you control gains indestructible until end of turn."
//  - Salvager of Ruin: "Choose target permanent card in your graveyard that was put there from the battlefield this turn. Return it to your hand."
//  - Killer (Coward // Killer): "deals 3 damage to target creature and each other creature that shares a creature type with it" (radiance by type)
//  - Tzaangor Shaman: "copy the next instant or sorcery spell you cast this turn when you cast it" (the b157A next-copy permission, instants and sorceries only)
//  - Random Encounter: shuffle, mill four, each milled creature card enters the battlefield with haste and returns to its owner's hand at the next end step
//  - Witch Hunt: "target opponent chosen at random gains control of this enchantment" (a random living opponent, picked as it resolves)
//  - Jurin, Leading the Charge: "each creature you control attacking a player gets +1/+0 until end of turn for each creature that player controls" (per attacker, counted for the player it attacks; planeswalker attackers excluded)
//  - Genestealer Patriarch: "you create a token that's a copy of that creature, except it's a Tyranid in addition to its other types"
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB159A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const SELF = `(?:this (?:creature|permanent|spell|card)|test card|killer${nm ? `|${escRx(nm.toLowerCase())}|${escRx(nm.split(',')[0].toLowerCase())}` : ''})`;
  const sl = s.toLowerCase();

  // --- Malamet Battle Glyph
  if (/^choose target creature you control and target creature you don'?t control\. if the creature you control entered this turn, put a \+1\/\+1 counter on it\. then those creatures fight each other\.?$/i.test(s)) {
    const a = compileFn("Target creature you control fights target creature you don't control.", { sourceName });
    const f = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || f.kind !== 'fight' || a.requirements.length !== 2) return null;
    return done([
      { kind: 'condition', test: 'b159A-entered', bind: f.sourceBind, skip: 1 },
      { kind: 'counter', bind: f.sourceBind, counter: '+1/+1', amount: 1 },
      f,
    ], a.requirements);
  }

  // --- Beastie Beatdown
  if (/^choose target creature you control and target creature an opponent controls\. delirium [—-] if there are four or more card types among cards in your graveyard, put two \+1\/\+1 counters on the creature you control\. the creature you control deals damage equal to its power to the creature an opponent controls\.?$/i.test(s)) {
    const a = compileFn('Target creature you control deals damage equal to its power to target creature an opponent controls.', { sourceName });
    const c = compileFn('If there are four or more card types among cards in your graveyard, draw a card.', { sourceName });
    const d = a?.effects?.[0], cond = c?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'damage-from-selected-creature' || a.requirements.length !== 2 || !ok(c) || cond?.kind !== 'condition' || cond.skip !== 1) return null;
    return done([{ ...cond }, { kind: 'counter', bind: d.sourceBind, counter: '+1/+1', amount: 2 }, d], a.requirements);
  }

  // --- Outmuscle
  if (/^put a \+1\/\+1 counter on target creature you control, then it fights target creature you don'?t control\. adamant [—-] if at least three green mana was spent to cast this spell, the creature you control gains indestructible until end of turn\.?$/i.test(s)) {
    const a = compileFn("Target creature you control fights target creature you don't control.", { sourceName });
    const c = compileFn('If at least three green mana was spent to cast this spell, draw a card.', { sourceName });
    const f = a?.effects?.[0], cond = c?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || f.kind !== 'fight' || a.requirements.length !== 2 || !ok(c) || cond?.kind !== 'condition' || cond.skip !== 1) return null;
    return done([
      { kind: 'counter', bind: f.sourceBind, counter: '+1/+1', amount: 1 },
      f,
      { ...cond },
      { kind: 'grant-keyword', bind: f.sourceBind, keyword: 'indestructible', enabled: true, expires: 'cleanup' },
    ], a.requirements);
  }

  // --- Salvager of Ruin (a mandatory pick of a permanent card that went to your graveyard from the battlefield this turn)
  if ((m = s.match(/^choose target (permanent|creature|artifact|enchantment|land) card in your graveyard that was put there from the battlefield this turn\. return it to (your hand|the battlefield)\.?$/i))) {
    const toBf = /battlefield/i.test(m[2]);
    const req = { kind: 'b101-gy-cards', b152A: true, bind: 'b159Agy', max: 1, mine: true, fromBfTurn: true, required: true, types: m[1].toLowerCase(), label: `a ${m[1].toLowerCase()} card put into your graveyard from the battlefield this turn` };
    return done([{ kind: 'b152A-return-chosen', bind: 'b159Agy', to: toBf ? 'battlefield' : 'hand', tapped: false }], [req]);
  }

  // --- Killer: radiance by creature type
  if ((m = sl.match(new RegExp(`^${SELF} deals (\\d+|x) damage to target creature and each other creature that shares a creature type with it\\.?$`, 'i')))) {
    const r = compileFn(`This spell deals ${/^x$/i.test(m[1]) ? 'X' : m[1]} damage to target creature.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || !r.requirements.some(q => q.kind === 'target' && q.bind === d.bind) || r.requirements.some(q => !(q.kind === 'target' && q.bind === d.bind) && !(q.kind === 'number' && q.bind === 'X'))) return null;
    return { effects: [{ kind: 'b159A-radiance-type', amount: d.amount, bind: d.bind, sourceName: d.sourceName || nm || 'This spell' }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // --- Corrupted Grafstone (the mana ability itself is asked in ops.js; this keeps the compiled text readable)
  if (/^choose a color of a card in your graveyard\. add one mana of that color\.?$/i.test(s))
    return done([{ kind: 'add-mana', amount: 1, color: null, colorBind: 'b159Agc' }], [{ kind: 'b159A-gy-color', bind: 'b159Agc' }]);

  // --- Jurin, Leading the Charge
  if ((m = s.match(/^each creature you control attacking a player gets \+(\d+)\/\+0 until end of turn for each creature that player controls\.?$/i)))
    return done([{ kind: 'b159A-attackers-per-defender', power: Number(m[1]) }]);

  // --- Random Encounter
  if ((m = s.match(/^shuffle your library, then mill (\w+) cards\. put each creature card milled this way onto the battlefield\. they gain haste\. at the beginning of the next end step, return those creatures to their owner'?s hand\.?$/i)) && { four: 4, three: 3, five: 5, two: 2 }[m[1].toLowerCase()])
    return done([{ kind: 'b159A-mill-creatures-in', amount: { four: 4, three: 3, five: 5, two: 2 }[m[1].toLowerCase()] }]);

  // --- Witch Hunt
  if (new RegExp(`^target opponent chosen at random gains control of (?:this (?:enchantment|artifact|permanent|creature)|test card${nm ? `|${escRx(nm.toLowerCase())}` : ''})\\.?$`, 'i').test(s))
    return done([{ kind: 'b159A-random-give' }]);

  // --- Tzaangor Shaman
  if (/^copy the next instant or sorcery spell you cast this turn when you cast it\.?(?: you may choose new targets for the copy\.?)?$/i.test(s)) return done([{ kind: 'b159A-next-copy', types: 'Instant|Sorcery' }]);

  // --- Genestealer Patriarch
  if ((m = s.match(/^(?:you )?create a token that'?s a copy of that creature, except it'?s an? ([a-z]+) in addition to its other types\.?$/i)) && CREATURE_TYPES.includes(m[1][0].toUpperCase() + m[1].slice(1).toLowerCase())) {
    const ty = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    const a = compileFn("Create a token that's a copy of that creature.", { sourceName });
    const c = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || c.kind !== 'copy-of' || a.requirements.length) return null;
    return done([c, { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: [ty], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }]);
  }
  return null;
}

/** "Hold" tests: returns true/false for my conditions, undefined for anyone else's. */
export function conditionHoldsB159A(game, controllerId, effect, bindings = {}) {
  if (effect.test === 'b159A-entered') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    return !!hit && hit.zone === 'battlefield' && Number(hit.card.enteredTurn ?? -1) === Number(game.turnNumber || 0);
  }
  return undefined;
}

const subtypesOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[1]?.trim().split(/\s+/).filter(Boolean) || [];
const changeling = (game, c) => /\bChangeling\b/i.test(definitionFor(game, c)?.oracleText || '') || (definitionFor(game, c)?.keywords || []).some(k => /^changeling$/i.test(k));
const shares = (game, a, b) => {
  const ta = subtypesOf(game, a), tb = subtypesOf(game, b);
  if (ta.some(w => tb.includes(w))) return true;
  return (changeling(game, a) && (tb.length > 0 || changeling(game, b))) || (changeling(game, b) && ta.length > 0);
};

/** Effects. Returns true when handled. */
export function applyB159A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b159A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b159A-next-copy') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b159A-next-copy', types: effect.types, expires: 'cleanup' }];
    notes.push('The next instant or sorcery spell you cast this turn will be copied when you cast it.');
    return true;
  }
  if (k === 'b159A-mill-creatures-in') {
    applyFx([{ kind: 'shuffle' }]);
    if (!me) return true;
    const milled = [];
    for (let i = 0; i < effect.amount; i++) {
      const c = me.deck.remainingLibrary.shift();
      if (!c) break;
      c.zone = 'graveyard'; me.deck.graveyard.push(c); milled.push(c);
      emit({ type: 'mill', playerId: me.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1 });
    }
    notes.push(`${me.displayName} mills ${milled.length} card${milled.length === 1 ? '' : 's'}.`);
    const ids = [];
    for (const c of milled) {
      if (!/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') || locateCardInGame(game, c.instanceId)?.zone !== 'graveyard') continue;
      moveCard(game, c.instanceId, 'battlefield', { controllerId, to: 'battlefield', tapped: false, onEvent: emit });
      if (locateCardInGame(game, c.instanceId)?.zone === 'battlefield') ids.push(c.instanceId);
    }
    if (!ids.length) { notes.push('No creature card was milled.'); return true; }
    bindings.lastCreated = []; bindings.lastMoved = [...ids];
    applyFx([{ kind: 'grant-keyword-recent', keyword: 'Haste', expires: null }, { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'bounce-ids', ids }], requirements: [] }]);
    return true;
  }
  if (k === 'b159A-random-give') {
    const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId);
    if (!opps.length) { notes.push('There is no opponent.'); return true; }
    const pick = opps[Math.floor(Math.random() * opps.length)];
    bindings.b159Rnd = pick.playerId;
    notes.push(`${pick.displayName} is chosen at random.`);
    applyFx([{ kind: 'b101-give-control', playerBind: 'b159Rnd' }]);
    return true;
  }
  if (k === 'b159A-attackers-per-defender') {
    const cs = game.combatState;
    let n = 0;
    for (const a of cs?.attackers || []) {
      if (a.playerId !== controllerId || a.targetId) continue;   // only creatures you control that attack a player (not a planeswalker or battle)
      const hit = locateCardInGame(game, a.instanceId);
      if (!hit || hit.zone !== 'battlefield') continue;
      const def = game.players.find(p => p.playerId === a.defenderId);
      const count = (def?.deck?.battlefield || []).filter(c => (c.controllerId || def.playerId) === def.playerId && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')).length;
      if (!count) continue;
      bindings.b159Atk = a.instanceId;
      applyFx([{ kind: 'pump', bind: 'b159Atk', power: count * effect.power, toughness: 0, expires: 'cleanup' }]);
      n++;
    }
    notes.push(n ? `${n} attacking creature${n === 1 ? '' : 's'} get${n === 1 ? 's' : ''} stronger.` : 'No attacking creature gets a bonus.');
    return true;
  }
  if (k === 'b159A-radiance-type') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const ids = [id];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (c.instanceId === id) continue;
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '') || !shares(game, hit.card, c)) continue;
      ids.push(c.instanceId);
    }
    for (const x of ids) {
      if (locateCardInGame(game, x)?.zone !== 'battlefield') continue;
      bindings.b159Hit = x;
      notes.push(...applyFx([{ kind: 'damage', amount: effect.amount, bind: 'b159Hit', sourceName: effect.sourceName }]));
    }
    return true;
  }
  return false;
}

/** The colours of the cards in a player's graveyard, in WUBRG order (Corrupted Grafstone). */
export function graveyardColorsB159A(game, player) {
  const have = new Set();
  for (const c of player?.deck?.graveyard || []) for (const k of definitionFor(game, c)?.colors || []) have.add(k);
  return ['W', 'U', 'B', 'R', 'G'].filter(k => have.has(k));
}

/** Requirement gathering (called from effects-catalog.js). Returns true when handled. */
export function gatherB159A(game, ctx, req, bindings, ask, key, title, base) {
  if (req.kind !== 'b159A-gy-color') return false;
  const colors = graveyardColorsB159A(game, ctx?.player);
  if (!colors.length) throw new Error('No card in your graveyard has a color, so this adds no mana.');
  bindings[req.bind] = colors.length === 1 ? colors[0] : ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: 'Choose a color of a card in your graveyard.', options: colors.map(c => ({ id: c, label: c, mana: c })) }));
  return true;
}
