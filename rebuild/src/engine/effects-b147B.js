// Phase 14 batch 37 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Kukemssa Serpent / Orcish Farmer: "Target land (an opponent controls) becomes an Island until end of turn / a Swamp until its controller's next untap step."
//  - Dragonsoul Knight: "Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample."
//  - Wishful Merfolk: "This creature loses defender and becomes a Human until end of turn."
//  - Riptide Mangler: "This creature's base power becomes equal to target creature's power." (lasts indefinitely)
//  - Wall of Tombstones: "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard."
//  - Sunflare Shaman: "This creature deals X damage to any target and X damage to itself, where X is …"
//  - Touch of the Eternal: "Count the number of permanents you control. Your life total becomes that number."
//  - Telekinesis: "… It doesn't untap during its controller's next two untap steps."
import { definitionFor, locateCardInGame, resolveAmount } from './effects.js';
import { effectivePower } from './combat.js';
import { resyncManaSource } from './transactions.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|enchantment|spell|equipment|aura))$/i.test(w) || (!!sourceName && (w.toLowerCase() === String(sourceName).toLowerCase() || w.toLowerCase() === String(sourceName).split(',')[0].trim().toLowerCase()));
const BASIC = { island: 'Island', swamp: 'Swamp', plains: 'Plains', mountain: 'Mountain', forest: 'Forest' };
const REAL_TYPES = new Set(['Human', 'Dragon', 'Merfolk', 'Elf', 'Goblin', 'Zombie', 'Wizard', 'Soldier', 'Warrior', 'Angel', 'Demon', 'Vampire', 'Spirit', 'Beast', 'Bird', 'Cat', 'Elemental', 'Giant', 'Knight']);

export const QUICK_B147B = /^(?:target land(?: an opponent controls)? becomes an? \w+ until |until end of turn, .+? becomes an? [A-Z][a-z]+, gets [+-]\d+\/[+-]\d+, and gains |.+? loses defender and becomes an? [A-Z][a-z]+ until end of turn$|.+?'s base (?:power|toughness) becomes equal to |.+? deals X damage to any target and X damage to itself, where X is )/i;

/** One clause (compileSingleClauseRaw hook). reqCount numbers the binds of new requirements. */
export function compileB147B(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  if (!compileFn) return null;
  // --- Kukemssa Serpent / Orcish Farmer: a land's basic land type is set
  if ((m = t.match(/^target land( an opponent controls)? becomes an? (island|swamp|plains|mountain|forest) until (end of turn|its controller's next untap step)$/i))) {
    const type = BASIC[m[2].toLowerCase()];
    if (!m[1] && /end of turn/i.test(m[3])) return null;   // the plain wording is read elsewhere (and compiling it again here would loop)
    const bind = `target${reqCount}`;
    const rq = compileFn(`Destroy target land${m[1] || ''}.`, { sourceName });
    if (!ok(rq) || rq.requirements.length !== 1 || rq.requirements[0].kind !== 'target') return null;
    if (/end of turn/i.test(m[3])) {
      const r = compileFn(`Target land becomes ${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type} until end of turn.`, { sourceName });
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b110-land-type' || r.requirements.length !== 1) return null;
      return { effects: [{ ...r.effects[0], bind }], requirements: [{ ...rq.requirements[0], bind }] };
    }
    return { effects: [{ kind: 'b147B-land-until-untap', bind, types: [type] }], requirements: [{ ...rq.requirements[0], bind }] };
  }
  // --- Dragonsoul Knight: type change + pump + keywords, all until end of turn, on this creature
  if ((m = t.match(/^until end of turn, (.+?) becomes an? ([A-Z][a-z]+), gets ([+-]\d+)\/([+-]\d+), and gains ([a-z ]+?(?:,? and [a-z ]+?)?)$/i)) && isSelf(m[1], sourceName) && REAL_TYPES.has(m[2])) {
    const pump = compileFn(`This creature gets ${m[3]}/${m[4]} until end of turn.`, { sourceName });
    const kw = compileFn(`This creature gains ${m[5]} until end of turn.`, { sourceName });
    if (!ok(pump) || pump.effects.length !== 1 || pump.effects[0].kind !== 'pump' || pump.effects[0].bind !== 'sourceId' || pump.requirements.length) return null;
    if (!ok(kw) || kw.requirements.length || !kw.effects.every(e => e.kind === 'grant-keyword' && e.enabled === true && e.bind === 'sourceId')) return null;
    return { effects: [{ kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: [m[2]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }, pump.effects[0], ...kw.effects], requirements: [] };
  }
  // --- Wishful Merfolk: loses defender, becomes a Human (creature types replaced)
  if ((m = t.match(/^(.+?) loses defender and becomes an? ([A-Z][a-z]+) until end of turn$/)) && isSelf(m[1], sourceName) && REAL_TYPES.has(m[2])) {
    const lose = compileFn('This creature loses defender until end of turn.', { sourceName });
    if (!ok(lose) || lose.effects.length !== 1 || lose.effects[0].kind !== 'grant-keyword' || lose.effects[0].enabled !== false || lose.effects[0].bind !== 'sourceId') return null;
    return { effects: [lose.effects[0], { kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: [m[2]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }], requirements: [] };
  }
  // --- Riptide Mangler: base power becomes the target creature's power (a one-time copy of the number, no end)
  if ((m = t.match(/^(.+?)'s base power becomes equal to target creature's power$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('Target creature gets +1/+1 until end of turn.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b147B-base-from', bind: 'sourceId', fromBind: bind, stat: 'power' }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // --- Wall of Tombstones: base toughness set to a count of your own cards, once
  if ((m = t.match(/^(.+?)'s base (power|toughness) becomes equal to (1 plus the number of [a-z ]+ cards in your graveyard)$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn(`Put X +1/+1 counters on this creature, where X is ${m[3]}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'counter') return null;
    return { effects: [{ kind: 'b147B-base-set', bind: 'sourceId', stat: m[2].toLowerCase(), amount: r.effects[0].amount }], requirements: [] };
  }
  // --- Sunflare Shaman: the same X to the target and to itself
  if ((m = t.match(/^(.+?) deals X damage to any target and X damage to itself, where X is (the number of [A-Za-z ]+ cards? in your graveyard)$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn(`This creature deals X damage to any target, where X is ${m[2]}.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'damage' || r.effects[1].amount !== 'X') return null;
    return { effects: [r.effects[0], r.effects[1], { ...r.effects[1], bind: 'sourceId' }], requirements: r.requirements };
  }
  return null;
}

/** Whole-text hook (several sentences that need each other). */
export function wholeB147B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Touch of the Eternal
  if (/^count the number of permanents you control\. your life total becomes that number\.?$/i.test(s))
    return { effects: [{ kind: 'set-life', scope: 'you', amount: { kind: 'count', zone: 'battlefield', filter: 'permanent', all: false } }], requirements: [], unsupported: [], supported: true };
  // --- Telekinesis: "It doesn't untap during its controller's next two untap steps."
  if ((m = s.match(/^(.*)it doesn't untap during its controller's next two untap steps\.?$/i)) && /^tap target creature\./i.test(m[1])) {
    const r = compileFn(`${m[1]}It doesn't untap during its controller's next untap step.`, { sourceName });
    const k = (r?.effects || []).filter(e => e.kind === 'skip-untap');
    if (!ok(r) || k.length !== 1 || r.requirements.length !== 1) return null;
    return { ...r, effects: r.effects.map(e => (e.kind === 'skip-untap' ? { ...e, steps: 2 } : e)) };
  }
  return null;
}

export function applyB147B(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b147B-land-until-untap') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield' || !/\bLand\b/.test(definitionFor(game, hit.card)?.typeLine || '')) { notes.push('That land is no longer there.'); return true; }
    const ctrl = hit.card.controllerId || hit.player.playerId;
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'land-type', types: effect.types, set: true, expires: `turn-start:${ctrl}`, sourceId: bindings.sourceId || null }];
    hit.card.landTypeChanged = true;
    resyncManaSource(game, hit.player, hit.card);
    notes.push(`${definitionFor(game, hit.card)?.name || 'The land'} becomes ${/^[AEIOU]/.test(effect.types[0]) ? 'an' : 'a'} ${effect.types[0]} until its controller's next untap step.`);
    return true;
  }
  if (effect.kind === 'b147B-base-from' || effect.kind === 'b147B-base-set') {
    const hit = locateCardInGame(game, effect.bind === 'sourceId' ? bindings.sourceId : bindings[effect.bind] || effect.bind);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    let n;
    if (effect.kind === 'b147B-base-from') {
      const from = locateCardInGame(game, bindings[effect.fromBind]);
      if (!from || from.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      n = Number(effectivePower(from.card, definitionFor(game, from.card), game) || 0);
    } else n = Number(resolveAmount(game, controllerId, effect.amount, bindings) || 0);
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.stat === 'power' ? n : null, toughness: effect.stat === 'toughness' ? n : null }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'}'s base ${effect.stat} becomes ${n}.`);
    return true;
  }
  return false;
}
