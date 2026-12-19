// Phase 14 batch 11, agent A (rules long tail): small new wordings, each read exactly or left by hand.
//  - "Prevent all combat damage that would be dealt this turn by non-Elf creatures / nongreen creatures / creatures target opponent controls"
//    (Galadhrim Ambush, Hunter's Ambush, Encircling Fissure) and "… dealt to creatures you control" (Loyal Unicorn, Pack Leader's Dogs):
//    a combat-prevention entry (game.combatPrevention, scope 'b121A') that combat.js asks about each hit.
//  - "Counter target spell. Its controller can't cast spells this turn." (Render Silent): the countered spell's controller is remembered.
//  - "Tap up to two target creatures. Those creatures don't untap during their controllers' next untap steps." (Sudden Storm)
//  - "Creatures you control / your opponents control have base power and toughness N/N (or X/X) until end of turn" (Flatline, Biomass Mutation)
//  - "Return all creature and planeswalker cards with mana value X or less from your graveyard to the battlefield" (Ascend from Avernus)
//  - "Target spell can't be countered." (Vexing Shusher) and "Counter target spell you don't control." (Counterflux)
//  - "SELF must be blocked each combat this turn if able." (Anzrag)
//  - "this creature deals N damage to that creature at end of combat" (Sawtooth Ogre)
//  - after "Return target creature card from your graveyard to the battlefield.": "That creature is a black Zombie in addition to its other colors and types." (Liliana, Death's Majesty)
import { numberFromText, locateCardInGame, definitionFor, moveCard, resolveAmount, compileEffectText } from './effects.js';
import { parseDescB113, fitsTypeLineB113, normalizeSelfB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { cardHasKeyword } from './combat.js';   // b143B

export const QUICK_B121A = /^prevent all combat damage that would be dealt (?:this turn )?(?:by|to) |^target spell can'?t be countered|^counter target spell you don'?t control|must be blocked each combat this turn if able|^until your next turn, creatures target player controls have base power and toughness \d+\/\d+\.?$|^creatures (?:you control|your opponents control) have base power and toughness [\dX]+\/[\dX]+ until end of turn|^return all [a-z ]+ cards with mana value (?:\d+|X) or less from your graveyard to the battlefield|deals \w+ damage to that creature at end of combat/i;

const num = w => { const s = String(w ?? '').toLowerCase(); return /^\d+$/.test(s) ? Number(s) : ({ a: 1, an: 1, one: 1 })[s] ?? numberFromText(s); };
const COLOR_WORD = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const properType = w => CREATURE_TYPES.find(t => t.toLowerCase() === String(w).toLowerCase()) || null;

/** One-sentence readers. Returns { effects, requirements } or null. */
export function compileB121A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // --- Combat prevention by a set of creatures: "Prevent all combat damage that would be dealt this turn by non-Elf creatures."
  {
    const by = t.match(/^Prevent all combat damage that would be dealt (?:this turn )?by (.+?)(?: this turn)?$/i);
    if (by) {
      let q;
      if ((q = by[1].match(/^non-([A-Z][a-z]+) creatures$/))) { const ty = properType(q[1]); return ty ? { effects: [{ kind: 'b121A-prevent-combat', dir: 'by', notSub: [ty] }], requirements: [] } : null; }
      if ((q = by[1].match(/^non(white|blue|black|red|green) creatures$/i))) return { effects: [{ kind: 'b121A-prevent-combat', dir: 'by', notColor: [COLOR_WORD[q[1].toLowerCase()]] }], requirements: [] };
      if (/^creatures target opponent controls$/i.test(by[1])) {
        const bind = `player${reqCount}`;
        return { effects: [{ kind: 'b121A-prevent-combat', dir: 'by', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'target opponent' }] };
      }
    }
  }
  // "… dealt this turn to creatures you control" / "… to Dogs you control this turn"
  if ((m = t.match(/^Prevent all combat damage that would be dealt (?:this turn )?to (creatures|[A-Z][a-z]+s) you control(?: this turn)?$/))) {
    if (m[1] === 'creatures') return { effects: [{ kind: 'b121A-prevent-combat', dir: 'to', side: 'you' }], requirements: [] };
    const ty = properType(m[1].replace(/s$/, ''));
    if (ty) return { effects: [{ kind: 'b121A-prevent-combat', dir: 'to', side: 'you', sub: [ty] }], requirements: [] };
    return null;
  }
  // --- "Target spell can't be countered." (Vexing Shusher)
  if (/^Target spell can'?t be countered$/i.test(t)) {
    const bind = `stack${reqCount}`;
    return { effects: [{ kind: 'b121A-uncounterable', bind }], requirements: [{ kind: 'stack-target', bind, scope: 'spell', label: 'target spell', spellFilter: null }] };
  }
  // --- "Counter target spell you don't control." (Counterflux)
  if (/^Counter target spell you don'?t control$/i.test(t)) {
    const bind = `stack${reqCount}`;
    return { effects: [{ kind: 'counter-spell', bind }], requirements: [{ kind: 'stack-target', bind, scope: 'spell', label: "target spell you don't control", spellFilter: null, notYours: true }] };
  }
  // --- "Anzrag must be blocked each combat this turn if able." (one combat each turn: the same as "this turn")
  if ((m = normalizeSelfB113(t).match(/^this (?:creature|permanent) must be blocked each combat this turn if able$/i)) || (m = t.match(/^(?:SELF|Test Card) must be blocked each combat this turn if able$/))) {
    const r = compileEffectText('This creature must be blocked this turn if able.', { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length === 1 ? { effects: r.effects, requirements: [] } : null;
  }
  // --- "Creatures you control have base power and toughness 3/3 until end of turn." (Flatline: "Creatures your opponents control … 0/1")
  if ((m = t.match(/^(?:Until end of turn, )?creatures (you control|your opponents control) have base power and toughness (\d+|X)\/(\d+|X) until end of turn$/i))) {
    return { effects: [{ kind: 'b121A-base-pt', scope: /^you control/i.test(m[1]) ? 'you' : 'opponents', power: /^X$/i.test(m[2]) ? 'X' : Number(m[2]), toughness: /^X$/i.test(m[3]) ? 'X' : Number(m[3]) }], requirements: [] };
  }
  // --- "Until your next turn, creatures target player controls have base power and toughness 1/1." (Mass Diminish)
  if ((m = t.match(/^Until your next turn, creatures target player controls have base power and toughness (\d+)\/(\d+)$/i))) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b121A-base-pt', scope: 'bound', playerBind: bind, power: Number(m[1]), toughness: Number(m[2]), until: 'your-next-turn' }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'target player' }] };
  }
  // --- "Return all creature and planeswalker cards with mana value X or less from your graveyard to the battlefield." (Ascend from Avernus)
  if ((m = t.match(/^Return all ([a-z ]+?) cards with mana value (\d+|X) or less from your graveyard to the battlefield$/i))) {
    const alts = parseDescB113(m[1].replace(/ and /g, ' or ').trim());
    if (!alts) return null;
    return { effects: [{ kind: 'b121A-gy-return-all', alts, max: /^X$/i.test(m[2]) ? 'X' : Number(m[2]) }], requirements: [] };
  }
  // --- "Sawtooth Ogre deals 1 damage to that creature at end of combat." (the creature it blocked or was blocked by)
  if ((m = normalizeSelfB113(t).match(/^this (?:creature|permanent) deals (\w+) damage to that creature at end of combat$/i)) && num(m[1])) {
    return { effects: [{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'damage', amount: num(m[1]), bind: 'thatCard', sourceName }], requirements: [] }], requirements: [] };
  }
  return null;
}

/** Clauses that read the parts before them. Returns a part { effects, requirements, unsupported } or null. */
export function compilePriorB121A(clause, parts) {
  const t = String(clause || '').trim().replace(/\.$/, '');
  let m;
  // "Counter target spell. Its controller can't cast spells this turn." (Render Silent)
  if (/^Its controller can'?t cast spells this turn$/i.test(t)) {
    const part = parts.find(p => (p.effects || []).some(e => e.kind === 'counter-spell'));
    const counter = part?.effects.find(e => e.kind === 'counter-spell');
    const req = part && (part.requirements || []).find(r => r.kind === 'stack-target' && r.bind === counter.bind);
    if (!req || parts.flatMap(p => p.requirements || []).filter(r => r.kind === 'stack-target').length !== 1) return null;
    const as = `controllerOf${req.bind}`;
    if (!parts.some(p => (p.effects || []).some(e => e.kind === 'remember-controller' && e.as === as))) part.effects.unshift({ kind: 'remember-controller', bind: req.bind, as });
    return { effects: [{ kind: 'b112-no-spells', bind: as }], requirements: [], unsupported: [] };
  }
  // "Tap up to two target creatures. Those creatures don't untap during their controllers' next untap steps." (Sudden Storm)
  if ((m = t.match(/^(?:Those creatures|They) don'?t untap during their controllers'? next untap steps?$/i))) {
    const prev = parts[parts.length - 1];
    const only = prev && prev.effects.length === 1 && prev.effects[0];
    if (only && only.kind === 'tap-many' && only.bind && (prev.requirements || []).some(r => r.bind === only.bind && r.kind === 'multi-target'))
      return { effects: [{ kind: 'b121A-skip-untap', bind: only.bind }], requirements: [], unsupported: [] };
    return null;
  }
  // "Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types." (Liliana, Death's Majesty)
  if ((m = t.match(/^That creature is an? (white|blue|black|red|green) ([A-Z][a-z]+) in addition to its other colors and types$/))) {
    const prev = parts[parts.length - 1];
    const ty = properType(m[2]);
    if (ty && prev && prev.effects.length === 1 && prev.effects[0].kind === 'return-from-graveyard' && prev.effects[0].to === 'battlefield' && (prev.requirements || []).length === 1 && prev.requirements[0].kind === 'graveyard-target')
      return { effects: [{ kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: [ty], keywords: [], colors: null, addColors: [COLOR_WORD[m[1].toLowerCase()]], expires: null, typeOnly: true, subtypeOnly: true }], requirements: [], unsupported: [] };
    return null;
  }
  return null;
}

// ---- applying -------------------------------------------------------------------------------------------------------------

const isChangeling = def => /\bChangeling\b/i.test((def?.keywords || []).join(' ')) || /^\s*Changeling\b/i.test(String(def?.oracleText || ''));
const hasType = (def, ty) => isChangeling(def) || new RegExp(`\\b${ty}\\b`, 'i').test(String(def?.typeLine || '').split('—')[1] || '');

/** Does this prevention entry stop the damage of one combat hit (combat.js)? hit: { kind, sourcePlayer, source, sourceDef, targetPlayer, target, targetDef } */
export function combatPreventsB121A(x, hit) {
  if (x.scope !== 'b121A') return false;
  let def, owner;
  if (x.dir === 'by') { def = hit.sourceDef; owner = hit.sourcePlayer?.playerId; }
  else {
    if (hit.kind !== 'creature') return false;
    def = hit.targetDef; owner = hit.target?.controllerId || hit.targetPlayer?.playerId;
    if (!/\bCreature\b/.test(String(def?.typeLine || ''))) return false;
  }
  if (x.playerId && owner !== x.playerId) return false;
  if (x.notPlayerId && owner === x.notPlayerId) return false;
  if (x.noKw && cardHasKeyword(hit.source, def, x.noKw, null)) return false;   // b143B: Tanglesap "by creatures without trample"
  if (x.noP1P1 && Number(hit.source?.counters?.['+1/+1'] || 0) > 0) return false;   // b135B: Hindervines   // b135B: "creatures your opponents control" (Winds of Qal Sisma)
  if (x.sub?.length && !x.sub.some(s => hasType(def, s))) return false;
  if (x.notSub?.length && x.notSub.some(s => hasType(def, s))) return false;
  if (x.notColor?.length && x.notColor.some(col => (def?.colors || []).includes(col))) return false;
  return true;
}

export function applyB121A(game, controllerId, effect, bindings, notes, emit) {
  const playerById = id => (game.players || []).find(p => p.playerId === id);
  switch (effect.kind) {
    case 'b121A-prevent-combat': {
      const playerId = effect.playerBind ? bindings[effect.playerBind] : effect.side === 'you' ? controllerId : null;
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
      game.combatPrevention.push({ turn: game.turnNumber, scope: 'b121A', dir: effect.dir, playerId: playerId || null, noKw: effect.noKw || null, sub: effect.sub || null, notSub: effect.notSub || null, notColor: effect.notColor || null });
      notes.push('Some combat damage is prevented this turn.');
      return true;
    }
    case 'b121A-uncounterable': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
      obj.cantBeCountered = true;
      notes.push(`${obj.label || 'That spell'} can't be countered.`);
      return true;
    }
    case 'b121A-skip-untap': {
      const ids = [].concat(bindings[effect.bind] || []);
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone !== 'battlefield') continue;
        hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'skip-next-untap' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} won't untap during ${n === 1 ? 'its' : 'their'} controller's next untap step.`);
      return true;
    }
    case 'b121A-base-pt': {
      const amt = v => v === 'X' ? Math.max(0, resolveAmount(game, controllerId, 'X', bindings)) : v;
      let n = 0;
      for (const p of game.players || []) {
        if (p.eliminated || (effect.scope === 'bound' ? p.playerId !== bindings[effect.playerBind] : effect.scope === 'you' ? p.playerId !== controllerId : p.playerId === controllerId)) continue;
        for (const card of p.deck?.battlefield || []) {
          if (!/\bCreature\b/.test(String(definitionFor(game, card)?.typeLine || ''))) continue;
          card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: amt(effect.power), toughness: amt(effect.toughness), expires: effect.until === 'your-next-turn' ? `turn-start:${controllerId}` : 'cleanup' }]; n++;
        }
      }
      notes.push(`${n} creature${n === 1 ? ' has' : 's have'} new base power and toughness until end of turn.`);
      return true;
    }
    case 'b121A-gy-return-all': {
      const me = playerById(controllerId);
      const max = effect.max === 'X' ? Math.max(0, resolveAmount(game, controllerId, 'X', bindings)) : effect.max;
      const ids = (me?.deck?.graveyard || []).filter(c => { const d = definitionFor(game, c); return !!d && Number(d.manaValue ?? d.cmc ?? 0) <= max && fitsTypeLineB113(d.typeLine, !!c.token, effect.alts, d.colors || []); }).map(c => c.instanceId);
      for (const id of ids) moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} return from the graveyard to the battlefield.`);
      return true;
    }
    default: return false;
  }
}
