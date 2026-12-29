// Card rules batch 71 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Brave the Elements: white creatures you control gain protection from the color chosen on resolution.
//  - Sphinx's Tutelage: mill two; repeat while the two were nonland cards sharing a color.
//  - Final Act (last mode): each opponent loses all counters.
//  - Martial Impetus: each other creature attacking one of your opponents gets +1/+1 (the goad line: rules.js goadersOf).
//  - Screaming Nemesis: that much damage to any other target; a player it actually damages can't gain life for the rest of the game.
//  - Sephiroth, Fallen Hero: may put a cell counter; modified creatures you control have base power and toughness 7/5.
//  - Coercive Recruiter: threaten plus "becomes a Pirate in addition to its other types".
//  - Baldin, Century Herdmaster: up to one hundred target creatures get +0/+X (the toughness-damage static: combat.js).
//  - Yes Man: give it to target opponent, then draw two and add a quest counter; the leave trigger gives its owner Soldiers.
//  - Treebeard: that many +1/+1 counters on target Halfling or Treefolk.
//  - The Ooze: a Mutagen token for each +1/+1 counter the creature had.
//  - Search for Azcanta: surveil 1, then with seven or more cards in your graveyard you may transform it.
//  - Bucknard's Everfull Purse: d4 Treasures, then the player to your right gains control of it.
//  - Master of Cruelties: unblocked attack on a player sets their life to 1 and it assigns no combat damage (attacks alone: flow.js).
//  - Divine Reckoning: each player chooses a creature they control; destroy the rest.
import { definitionFor, locateCardInGame, compileEffectText, cardMatchesFilter } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { lifeFixed } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB181A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const self = n => /^(?:this (?:creature|artifact|enchantment|permanent)|selfname|it)$/i.test(n) || n.toLowerCase() === String(sourceName).toLowerCase()
    || n.toLowerCase() === String(sourceName).split(/,| \/\/ /)[0].toLowerCase();
  let m;

  if (/^choose a color\. white creatures you control gain protection from the chosen color until end of turn$/i.test(s)) {
    const r = c('Creatures you control gain protection from the color of your choice until end of turn.');
    if (!ok(r) || r.effects[0].kind !== 'b139C-protect-each') return null;
    return done([{ ...r.effects[0], each: { ...r.effects[0].each, filter: 'creature|color:W' } }], r.requirements);
  }

  if (/^target opponent mills two cards\. if two nonland cards that share a color were milled this way, repeat this process$/i.test(s)) {
    const r = c('Target opponent mills two cards.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'mill' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b181A-mill-share', mill: r.effects[0] }], r.requirements);
  }

  if (/^each opponent loses all counters$/i.test(s)) return done([{ kind: 'b181A-lose-counters' }]);

  if (/^each other creature that's attacking one of your opponents gets \+1\/\+1 until end of turn$/i.test(s))
    return done([{ kind: 'b181A-pump-attackers', power: 1, toughness: 1 }]);

  if (/^it deals that much damage to any other target\. if a player is dealt damage this way, they can't gain life for the rest of the game$/i.test(s)) {
    const r = c('It deals that much damage to any target.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b181A-damage-no-gain', damage: r.effects[0] }], [{ ...r.requirements[0], notSource: true, label: 'any other target' }]);
  }

  if ((m = s.match(/^(you may )?put a cell counter on target creature\. until end of turn, each modified creature you control has base power and toughness 7\/5$/i))) {
    const r = c(`${m[1] ? 'You may put' : 'Put'} a cell counter on target creature.`);
    if (!ok(r)) return null;
    return done([...r.effects, { kind: 'b181A-modified-base', power: 7, toughness: 5 }], r.requirements);
  }

  if (/^gain control of target creature until end of turn\. untap that creature\. until end of turn, it gains haste and becomes a pirate in addition to its other types$/i.test(s)) {
    const r = c('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.');
    const t = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'animate', bind: t.bind, power: null, toughness: null, addTypes: [], subtypes: ['Pirate'], keywords: [], colors: null, expires: 'cleanup', typeOnly: true, subtypeOnly: true }], r.requirements);
  }

  if (/^up to one hundred target creatures each get \+0\/\+x until end of turn, where x is the number of cards in your hand$/i.test(s))
    return done([{ kind: 'b181A-pump-hand', bind: 'manyB181A' }], [{ kind: 'multi-target', bind: 'manyB181A', scope: 'target creature', min: 0, max: 100, label: 'Choose any number of creatures (up to 100)' }]);

  if ((m = s.match(/^target opponent gains control of (.+?)\. when they do, you draw two cards and put a quest counter on (.+?)(?:\. activate only during your turn)?$/i)) && self(m[1]) && self(m[2])) {
    const r = c('Target opponent gains control of this creature.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b101-give-control') return null;
    return done([r.effects[0], { kind: 'b181A-after-give', playerBind: r.effects[0].playerBind }], r.requirements);
  }
  if (/^its owner creates a tapped 1\/1 white soldier creature token for each quest counter on it$/i.test(s))
    return done([{ kind: 'b181A-owner-soldiers' }]);

  if (/^put that many \+1\/\+1 counters on target halfling or treefolk$/i.test(s)) {
    const r = c('Put that many +1/+1 counters on target creature.');
    if (!ok(r) || r.requirements.length !== 1) return null;
    return done(r.effects, [{ ...r.requirements[0], scope: 'target halfling or treefolk creature', label: 'target Halfling or Treefolk' }]);
  }

  if (/^create a mutagen token for each \+1\/\+1 counter on it$/i.test(s)) {
    const r = c('Create a Mutagen token.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b181A-per-counter', counter: '+1/+1', effect: r.effects[0] }]);
  }

  if ((m = s.match(/^surveil 1\. then if you have seven or more cards in your graveyard, you may transform (.+)$/i)) && self(m[1])) {
    const a = c('Surveil 1.'), b = c('You may transform this permanent.');
    if (!ok(a) || !ok(b)) return null;
    return done([...a.effects, { kind: 'b181A-if-graveyard', n: 7, effects: b.effects }], [...a.requirements, ...b.requirements]);
  }

  if (/^roll a d4 and create a number of treasure tokens equal to the result\. the player to your right gains control of this artifact$/i.test(s)) {
    const r = c('Roll a d4 and create a number of Treasure tokens equal to the result.');
    if (!ok(r)) return null;
    return done([...r.effects, { kind: 'b181A-give-right' }], r.requirements);
  }

  if (/^that player's life total becomes 1\. this creature assigns no combat damage this combat$/i.test(s))
    return done([{ kind: 'b181A-cruelties' }]);

  if (/^each player chooses a creature they control\. destroy the rest$/i.test(s))
    return done([{ kind: 'b181A-destroy-rest', bind: 'keepB181A' }], [{ kind: 'card-selection', bind: 'keepB181A', scope: 'each-player', filter: 'creature', amount: 1, label: 'the creature to keep' }]);

  return null;
}

const modified = (game, card, controllerId) => Object.values(card.counters || {}).some(n => Number(n) > 0)
  || (game.players || []).some(p => (p.deck?.battlefield || []).some(a => {
    if (a.attachedTo !== card.instanceId) return false;
    const type = String(definitionFor(game, a)?.typeLine || '');
    return /\bEquipment\b/.test(type) || (/\bAura\b/.test(type) && (a.controllerId || p.playerId) === controllerId);
  }));

/** Returns true when it handled the effect. */
export function applyB181A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  switch (effect.kind) {
    case 'b181A-mill-share': {
      const p = playerOf(game, bindings[effect.mill.bind]);
      if (!p) { notes.push('That player is no longer a legal target.'); return true; }
      for (let round = 0; round < 500; round++) {   // each round mills two cards, so it ends when the library is empty
        const top = (p.deck.remainingLibrary || []).slice(0, 2);
        notes.push(...run([effect.mill]));
        const defs = top.map(card => definitionFor(game, card));
        const share = top.length === 2 && defs.every(d => !/\bLand\b/.test(String(d?.typeLine || '').split('\u2014')[0]))
          && (defs[0]?.colors || []).some(col => (defs[1]?.colors || []).includes(col));
        if (!share) break;
        notes.push('Two nonland cards sharing a color were milled: repeat.');
      }
      return true;
    }
    case 'b181A-lose-counters': {
      for (const p of game.players || []) {
        if (p.playerId === controllerId || p.eliminated) continue;
        p.poison = 0;
        for (const k of ['energy', 'experience', 'rad', 'ticket']) if (p.counters?.[k]) p.counters[k] = 0;
        if (p.energy) p.energy = 0;
        notes.push(`${p.displayName} loses all counters.`);
      }
      return true;
    }
    case 'b181A-pump-attackers': {
      const ids = (game.combatState?.attackers || []).filter(a => a.instanceId !== bindings.eventCard && !a.targetId && a.defenderId !== controllerId).map(a => a.instanceId);
      for (const id of ids) if (locateCardInGame(game, id)?.zone === 'battlefield') notes.push(...run([{ kind: 'pump', bind: '__b181A', power: effect.power, toughness: effect.toughness }], { __b181A: id }));
      if (!ids.length) notes.push('No other creature is attacking an opponent.');
      return true;
    }
    case 'b181A-damage-no-gain': {
      const target = bindings[effect.damage.bind], p = playerOf(game, target);
      const before = p ? [Number(p.life || 0), Number(p.poison || 0)] : null;
      notes.push(...run([effect.damage]));
      if (p && (Number(p.life || 0) < before[0] || Number(p.poison || 0) > before[1])) {
        game.noLifeGainForeverB181A = [...new Set([...(game.noLifeGainForeverB181A || []), p.playerId])];
        notes.push(`${p.displayName} can't gain life for the rest of the game.`);
      }
      return true;
    }
    case 'b181A-modified-base': {
      const ids = (me?.deck?.battlefield || []).filter(card => isCreature(game, card) && modified(game, card, controllerId)).map(card => card.instanceId);
      for (const id of ids) { const card = locateCardInGame(game, id).card; card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; }
      if (ids.length) notes.push(`${ids.length} modified creature${ids.length === 1 ? ' has' : 's have'} base power and toughness ${effect.power}/${effect.toughness} until end of turn.`);
      if (!ids.length) notes.push('You control no modified creature.');
      return true;
    }
    case 'b181A-pump-hand': {
      const x = (me?.deck?.hand || []).length;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || !isCreature(game, hit.card) || !canTarget(game, hit.card, me, definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card || {}))) continue;
        notes.push(...run([{ kind: 'pump', bind: '__b181A', power: 0, toughness: x }], { __b181A: id }));
      }
      return true;
    }
    case 'b181A-after-give': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== bindings[effect.playerBind]) return true;   // "When they do"
      notes.push(...run([{ kind: 'draw', scope: 'you', amount: 2 }, { kind: 'counter', bind: 'sourceId', counter: 'quest', amount: 1 }]));
      return true;
    }
    case 'b181A-owner-soldiers': {
      const n = Number(bindings.eventCounters?.quest || 0);
      const hit = locateCardInGame(game, bindings.eventCard || bindings.sourceId);
      const owner = (hit && hit.card.ownerId) || bindings.eventOwner || controllerId;
      if (n > 0) notes.push(...run([{ kind: 'create-token', amount: n, power: 1, toughness: 1, name: 'Soldier', typeLine: 'Token Creature \u2014 Soldier', keywords: [], colors: ['W'], tapped: true }], null, owner));
      else notes.push('There were no quest counters on it.');
      return true;
    }
    case 'b181A-per-counter': {
      const n = Number(bindings.eventCounters?.[effect.counter] || 0);
      if (n > 0) notes.push(...run([{ ...effect.effect, amount: n }]));
      return true;
    }
    case 'b181A-if-graveyard': {
      if ((me?.deck?.graveyard || []).length >= effect.n) notes.push(...run(effect.effects));
      return true;
    }
    case 'b181A-give-right': {
      const all = game.players || [], at = all.findIndex(p => p.playerId === controllerId);
      let right = null;
      for (let k = 1; k < all.length && !right; k++) { const p = all[(at - k + all.length) % all.length]; if (!p.eliminated) right = p; }
      const hit = locateCardInGame(game, bindings.sourceId);
      if (right && hit && hit.zone === 'battlefield') notes.push(...run([{ kind: 'b101-give-control', playerBind: '__b181Aright' }], { __b181Aright: right.playerId }));
      return true;
    }
    case 'b181A-cruelties': {
      const row = (game.combatState?.attackers || []).find(a => a.instanceId === bindings.sourceId);
      const p = playerOf(game, bindings.defendingPlayer || row?.defenderId);
      if (!p || row?.targetId) return true;
      if (lifeFixed(game, p)) notes.push(`${p.displayName}'s life total can't change.`);
      else if (Number(p.life) !== 1) notes.push(...run([{ kind: 'set-life', scope: 'target', bind: '__b181Ap', amount: 1 }], { __b181Ap: p.playerId }));
      const hit = locateCardInGame(game, bindings.sourceId);
      if (hit && hit.zone === 'battlefield') (hit.card.temporaryEffects = hit.card.temporaryEffects || []).push({ kind: 'no-combat-damage', combatNumber: Number(game.combatNumber || 1), expires: 'cleanup' });
      return true;
    }
    case 'b181A-destroy-rest': {
      const chosen = bindings[effect.bind] || {};
      const keep = new Set(Array.isArray(chosen) ? chosen : Object.values(chosen).flat());
      const ids = [];
      for (const p of game.players || []) for (const card of p.deck?.battlefield || []) if (cardMatchesFilter(game, card, 'creature') && !keep.has(card.instanceId)) ids.push(card.instanceId);
      notes.push(...run([{ kind: 'destroy-many', bind: '__b181Arest' }], { __b181Arest: ids }));
      return true;
    }
    default: return false;
  }
}
