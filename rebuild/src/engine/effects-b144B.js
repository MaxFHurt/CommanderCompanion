// Phase 14 batch 34 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "that player sacrifices a monocolored creature of their choice" (Defiler of Souls)
//  - "SELF deals 3 damage to each creature without flying if {R} was spent to cast this spell and 3 damage to each creature with flying if {G} was spent ..." (Firespout)
//  - "Target player can't play lands this turn if {R} was spent ... and can't cast creature spells this turn if {W} was spent ..." (Moonhold)
//  - "Each opponent can't cast instant or sorcery spells during that player's next turn." (Sphinx's Decree)
//  - "Return target creature and all Auras attached to it to their owners' hands." (Hubris)
//  - "Tap enchanted creature. It deals damage to you equal to its power." (Bind the Monster)
//  - "Target opponent reveals the top card of their library. SELF deals damage equal to the revealed card's mana value to that player and each creature ..." (Cerebral Eruption)
//  - "Up to three target creatures can't block this turn. Destroy any of them that are Walls." (Blow Your House Down)
//  - "Creatures target opponent controls attack this turn if able. During that player's next untap step, creatures they control don't untap." (Imaginary Threats)
//  - "This creature gets +2/+0 and gains trample until end of turn. It can attack this turn as though it didn't have defender." (Roving Keep)
//  - "You may sacrifice a creature or Vehicle. When you do, destroy target artifact an opponent controls." (Gastal Blockbuster)
//  - "Create Redwing, a legendary 1/1 blue Bird Scout creature token with flying and "Whenever Redwing attacks, surveil 1."" (Falcon, Winged Wonder)
//  - "You may return a land you control to its owner's hand. If you do, the creature gets +2/+2 until end of turn." (Slab Hammer)
//  - "Choose target opponent. Destroy target land that player controls. SELF deals 3 damage to that player and 1 damage to each creature they control." (The Fall of Kroog)
//  - "Target opponent discards a card for each Zubera that died this turn." (Ashen-Skin Zubera)
//  - "Target creature gets +2/+2 and gains horsemanship." with no duration (Riding the Dilu Horse)
//  - "SELF deals 1 damage to each creature target player controls. Each creature dealt damage this way attacks this turn if able." (Aggravate)
import { definitionFor, locateCardInGame, catalogHelpers as H } from './effects.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerById = (game, id) => alive(game).find(p => p.playerId === id) || null;
const tlOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const isCreature = (game, c) => /\bCreature\b/.test(tlOf(game, c));
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|enchantment|spell|equipment))$/i.test(w) || (!!sourceName && (w === sourceName || w === String(sourceName).split(',')[0].trim()));
const KEYWORD_LIST = ['flying', 'haste', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'reach', 'menace', 'indestructible', 'first strike', 'double strike', 'horsemanship', 'shadow', 'fear', 'intimidate'];
const cap = w => String(w).split(' ').map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(' ');
const controls = (c, p) => (c.controllerId || p.playerId) === p.playerId;

/** cardMatchesFilter condition "creature|b144B-mono" */
export function condB144B(game, card, d, c) {
  if (c === 'b144b-mono')   // the filter arrives lower-cased
    return (d?.colors || []).length === 1;
  return false;
}

export function wholeB144B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Defiler of Souls
  if (/^that player sacrifices an? monocolored creature of their choice\.?$/i.test(s)) {
    const r = compileFn('That player sacrifices a creature of their choice.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'card-selection' || r.effects[0].filter !== 'creature') return null;
    return { effects: [{ ...r.effects[0], filter: 'creature|b144B-mono' }], requirements: [{ ...r.requirements[0], filter: 'creature|b144B-mono', label: 'Choose a monocolored creature to sacrifice' }], unsupported: [], supported: true };
  }
  // --- Firespout
  if ((m = s.match(/^(.+?) deals (\d+) damage to each creature without (flying|reach) if \{([WUBRG])\} was spent to cast this spell and (\d+) damage to each creature with (flying|reach) if \{([WUBRG])\} was spent to cast this spell\.?$/i)) && isSelf(m[1], sourceName) && m[3].toLowerCase() === m[6].toLowerCase()) {
    const a = compileFn(`This creature deals ${m[2]} damage to each creature without ${m[3]}.`, { sourceName });
    const b = compileFn(`This creature deals ${m[5]} damage to each creature with ${m[3]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'damage-each' || b.effects[0].kind !== 'damage-each' || a.requirements.length || b.requirements.length) return null;
    if (!/nokeyword:/.test(a.effects[0].filter) || !/keyword:/.test(b.effects[0].filter) || /nokeyword:/.test(b.effects[0].filter)) return null;
    return { effects: [{ kind: 'condition', test: 'b49-color-spent', color: m[4].toUpperCase(), skip: 1 }, a.effects[0], { kind: 'condition', test: 'b49-color-spent', color: m[7].toUpperCase(), skip: 1 }, b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // --- Moonhold
  if ((m = s.match(/^target player can't play lands this turn if \{([WUBRG])\} was spent to cast this spell and can't cast creature spells this turn if \{([WUBRG])\} was spent to cast this spell\.?$/i))) {
    return { effects: [
      { kind: 'condition', test: 'b49-color-spent', color: m[1].toUpperCase(), skip: 1 }, { kind: 'b111-no-lands', scope: 'target', bind: 'player0' },
      { kind: 'condition', test: 'b49-color-spent', color: m[2].toUpperCase(), skip: 1 }, { kind: 'b144B-cast-lock', bind: 'player0', what: 'creature' }],
    requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }], unsupported: [], supported: true };
  }
  // --- Sphinx's Decree
  if (/^each opponent can't cast instant or sorcery spells during that player's next turn\.?$/i.test(s))
    return { effects: [{ kind: 'b144B-cast-lock-next', what: 'instant-sorcery' }], requirements: [], unsupported: [], supported: true };
  // --- Hubris
  if (/^return target creature and all auras attached to it to their owners' hands\.?$/i.test(s)) {
    const r = compileFn("Return target creature to its owner's hand.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b144B-bounce-auras', bind: r.effects[0].bind }, r.effects[0]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Bind the Monster
  if (/^tap enchanted creature\. it deals damage to you equal to its power\.?$/i.test(s)) {
    const r = compileFn('Tap enchanted creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.effects[0].bind !== '__attached') return null;
    return { effects: [r.effects[0], { kind: 'b144B-attached-damage-you' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Cerebral Eruption
  if ((m = s.match(/^target opponent reveals the top card of their library\. (.+?) deals damage equal to the revealed card's mana value to that player and each creature that player controls\. if a land card is revealed this way, return (.+?) to its owner's hand\.?$/i)) && isSelf(m[1], sourceName) && isSelf(m[2], sourceName))
    return { effects: [{ kind: 'b144B-eruption', bind: 'player0', sourceName }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }], unsupported: [], supported: true };
  // --- Blow Your House Down
  if (/^up to three target creatures can't block this turn\. destroy any of them that are walls\.?$/i.test(s)) {
    const r = compileFn("Up to three target creatures can't block this turn.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'restrict-many' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b144B-destroy-sub', bind: r.effects[0].bind, sub: 'Wall' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Imaginary Threats
  if (/^creatures target opponent controls attack this turn if able\. during that player's next untap step, creatures they control don't untap\.?$/i.test(s))
    return { effects: [{ kind: 'b117B-must-attack', playerBind: 'player0' }, { kind: 'b144B-skip-untap', bind: 'player0', what: 'creature' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }], unsupported: [], supported: true };
  // --- Roving Keep
  if ((m = s.match(/^((?:this creature|this permanent) gets [+-]\d+\/[+-]\d+ and gains [a-z ]+ until end of turn)\. it can attack this turn as though it didn't have defender\.?$/i))) {
    const r = compileFn(m[1] + '.', { sourceName });
    if (!ok(r) || r.requirements.length || !r.effects.every(e => e.bind === 'sourceId' || e.bind === undefined)) return null;
    return { effects: [...r.effects, { kind: 'grant-keyword', bind: 'sourceId', keyword: 'defender', enabled: false, expires: 'cleanup' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Gastal Blockbuster
  if (/^you may sacrifice a creature or vehicle\. when you do, destroy target artifact an opponent controls\.?$/i.test(s)) {
    const r = compileFn('You may sacrifice a creature. If you do, destroy target artifact an opponent controls.', { sourceName });
    const sac = (r?.effects || []).find(e => e.kind === 'sacrifice-many'), sel = (r?.requirements || []).find(q => q.kind === 'card-selection');
    if (!ok(r) || !sac || !sel || sac.filter !== 'creature' || sel.filter !== 'creature') return null;
    return { effects: r.effects.map(e => e === sac ? { ...e, filter: 'creature or vehicle' } : e), requirements: r.requirements.map(q => q === sel ? { ...q, filter: 'creature or vehicle', label: 'Choose a creature or Vehicle to sacrifice' } : q), unsupported: [], supported: true };
  }
  // --- Falcon, Winged Wonder: the token's own name inside its quoted ability
  if (/^create redwing, a legendary 1\/1 blue bird scout creature token with flying and "whenever redwing attacks, surveil 1\."$/i.test(s)) {
    const r = compileFn('Create a 1/1 blue Bird Scout creature token with flying and "Whenever this creature attacks, surveil 1."', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], name: 'Redwing', typeLine: 'Legendary Token Creature — Bird Scout' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Slab Hammer: "the creature" is the equipped creature that attacked (the trigger's card)
  if (/^you may return a land you control to its owner's hand\. if you do, the creature gets \+2\/\+2 until end of turn\.?$/i.test(s) && sourceName === 'Slab Hammer') {
    const r = compileFn("You may return a land you control to its owner's hand. If you do, it gets +2/+2 until end of turn.", { sourceName });
    const pump = (r?.effects || []).find(e => e.kind === 'pump');
    if (!ok(r) || !pump || pump.bind !== 'eventCard') return null;
    return r;
  }
  // --- The Fall of Kroog
  if ((m = s.match(/^choose target opponent\. destroy target land that player controls\. (.+?) deals (\d+) damage to that player and (\d+) damage to each creature they control\.?$/i)) && isSelf(m[1], sourceName)) {
    const d = compileFn(`This creature deals ${m[3]} damage to each creature target player controls.`, { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'damage-each' || d.effects[0].creaturesBind !== 'player0') return null;
    return { effects: [{ kind: 'destroy', bind: 'target0' }, { kind: 'damage', amount: Number(m[2]), bind: 'player0', sourceName }, { ...d.effects[0], creaturesBind: 'player0' }],
      requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'target', bind: 'target0', scope: 'target land that player controls', label: 'target land that player controls' }], unsupported: [], supported: true };
  }
  // --- Ashen-Skin Zubera: "for each <Type> that died this turn"
  if ((m = s.match(/^[Tt]arget opponent discards a card for each ([A-Z][a-z]+) that died this turn\.?$/)) && CREATURE_TYPES.includes(m[1])) {
    const r = compileFn(`Target opponent discards X cards, where X is the number of ${m[1]} that died this turn.`, { sourceName });
    if (!ok(r) || !r.effects.some(e => e.kind === 'discard' && e.amount === 'X')) return null;
    return r;
  }
  // --- Riding the Dilu Horse: no duration = it lasts indefinitely
  if ((m = s.match(/^target creature gets \+(\d+)\/\+(\d+) and gains ([a-z ]+)\.?$/i)) && KEYWORD_LIST.includes(m[3].toLowerCase())) {
    const r = compileFn('Target creature gets +1/+1 until end of turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1) return null;
    const bind = r.effects[0].bind;
    return { effects: [{ ...r.effects[0], power: Number(m[1]), toughness: Number(m[2]), expires: 'permanent' }, { kind: 'grant-keyword', bind, keyword: m[3].toLowerCase(), enabled: true, expires: 'permanent' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Aggravate
  if ((m = s.match(/^(.+?) deals (\d+) damage to each creature target player controls\. each creature dealt damage this way attacks this turn if able\.?$/i)) && isSelf(m[1], sourceName))
    return { effects: [{ kind: 'b144B-aggravate', bind: 'player0', amount: Number(m[2]), sourceName }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }], unsupported: [], supported: true };
  return null;
}

// ---- casting locks: "can't cast creature spells this turn", "can't cast instant or sorcery spells during that player's next turn" ----
// Kept in game.castLocksB144B so other cast locks (game.castLocks, reset every turn) never drop them. casting.js asks castLockB144B.
function lockHits(what, def) {
  const tl = String(def?.typeLine || '');
  return what === 'creature' ? /\bCreature\b/.test(tl) : what === 'instant-sorcery' ? /\b(?:Instant|Sorcery)\b/.test(tl) : false;
}
export function castLockB144B(game, player, def) {
  const locks = game.castLocksB144B || [];
  if (!locks.length) return null;
  for (const l of locks) {
    if (l.playerId !== player.playerId) continue;
    if (l.turnNo == null && l.since != null && game.activePlayerId === l.playerId && Number(game.turnNumber) > l.since) l.turnNo = game.turnNumber;   // their next turn starts
    if (l.turnNo !== game.turnNumber) continue;
    if (lockHits(l.what, def)) return `An effect stops you casting ${l.what === 'creature' ? 'creature' : 'instant or sorcery'} spells ${l.since != null ? 'during this turn' : 'this turn'}.`;
  }
  return null;
}
const addLock = (game, lock) => { game.castLocksB144B = [...(game.castLocksB144B || []).filter(l => l.turnNo == null || l.turnNo >= game.turnNumber), lock]; };

export function applyB144B(game, controllerId, effect, bindings, notes, emit) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  const fx = (list, extra = {}) => H.applyEffectsUnsafe(game, controllerId, list, { ...bindings, ...extra });
  switch (effect.kind) {
    case 'b144B-cast-lock': {
      const p = playerById(game, bindings[effect.bind]);
      if (!p) { notes.push('The target player is gone.'); return true; }
      addLock(game, { playerId: p.playerId, what: effect.what, turnNo: game.turnNumber });
      notes.push(`${p.displayName} can't cast ${effect.what === 'creature' ? 'creature' : 'instant or sorcery'} spells this turn.`);
      return true;
    }
    case 'b144B-cast-lock-next': {
      for (const p of alive(game).filter(x => x.playerId !== controllerId)) {
        addLock(game, { playerId: p.playerId, what: effect.what, since: Number(game.turnNumber), turnNo: null });
        notes.push(`${p.displayName} can't cast instant or sorcery spells during their next turn.`);
      }
      return true;
    }
    case 'b144B-bounce-auras': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') return true;   // the creature is gone: the spell does nothing
      const auras = alive(game).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === hit.card.instanceId && /\bAura\b/.test(tlOf(game, c))));
      for (const a of auras) notes.push(...fx([{ kind: 'bounce', bind: 'b144Aura' }], { b144Aura: a.instanceId }));
      return true;
    }
    case 'b144B-attached-damage-you': {
      const id = bindings.__attached ?? locateCardInGame(game, bindings.sourceId)?.card?.attachedTo;
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is no enchanted creature, so no damage is dealt.'); return true; }
      const power = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
      if (!power) { notes.push(`${nm(hit.card)} has no power, so it deals no damage.`); return true; }
      notes.push(...fx([{ kind: 'damage', toController: true, amount: power, sourceName: nm(hit.card) }], { sourceId: hit.card.instanceId }));
      return true;
    }
    case 'b144B-eruption': {
      const p = playerById(game, bindings[effect.bind]);
      if (!p) { notes.push('The target opponent is gone.'); return true; }
      const top = (p.deck?.remainingLibrary || [])[0];
      if (!top) { notes.push(`${p.displayName} has no cards in their library.`); return true; }
      const d = definitionFor(game, top), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
      notes.push(`${p.displayName} reveals ${d?.name || 'a card'} (mana value ${mv}).`);
      if (mv > 0) {
        notes.push(...fx([{ kind: 'damage', amount: mv, bind: 'b144Hit', sourceName: effect.sourceName }], { b144Hit: p.playerId }));
        for (const c of (p.deck?.battlefield || []).filter(c => controls(c, p) && isCreature(game, c)))
          notes.push(...fx([{ kind: 'damage', amount: mv, bind: 'b144Hit', sourceName: effect.sourceName }], { b144Hit: c.instanceId }));
      }
      if (/\bLand\b/.test(String(d?.typeLine || '')) && game.resolvingSpellId && game.resolvingSpellId === bindings.sourceId) { game.spellToHand = bindings.sourceId; notes.push('It returns to its owner’s hand as it finishes resolving.'); }
      return true;
    }
    case 'b144B-destroy-sub': {
      const ids = [].concat(bindings[effect.bind] || []);
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || !new RegExp(`\\b${effect.sub}s?\\b`, 'i').test(tlOf(game, hit.card))) continue;
        notes.push(...fx([{ kind: 'destroy', bind: 'b144Sub' }], { b144Sub: id }));
      }
      return true;
    }
    case 'b144B-skip-untap': {
      const p = playerById(game, bindings[effect.bind]);
      if (!p) { notes.push('The target player is gone.'); return true; }
      p.skipNextUntap = [...(p.skipNextUntap || []), effect.what];
      notes.push(`${p.displayName}'s ${effect.what}s don't untap during their next untap step.`);
      return true;
    }
    case 'b144B-aggravate': {
      const p = playerById(game, bindings[effect.bind]);
      if (!p) { notes.push('The target player is gone.'); return true; }
      for (const c of (p.deck?.battlefield || []).filter(c => controls(c, p) && isCreature(game, c))) {
        const b = { ...bindings, b144Hit: c.instanceId };
        notes.push(...H.applyEffectsUnsafe(game, controllerId, [{ kind: 'damage', amount: effect.amount, bind: 'b144Hit', sourceName: effect.sourceName }], b));
        const after = locateCardInGame(game, c.instanceId);
        if (!after || after.zone !== 'battlefield') continue;
        if (!(Number(b.damageDealt) > 0)) continue;   // prevented or zero: not "dealt damage this way"
        after.card.temporaryEffects = [...(after.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'cleanup' }];
        notes.push(`${nm(after.card)} must attack this turn if able.`);
      }
      return true;
    }
    default: return false;
  }
}
