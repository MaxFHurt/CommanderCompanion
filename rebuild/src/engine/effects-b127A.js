// Phase 14 batch 17, agent A: more card wordings (rules long tail). Hooked from effects.js as a FALLBACK (tried only when no older
// reader took the clause, so wordings that already read keep their old reading).
//  - Damage shields (game.damagePrevention entries, with an optional `b127A` limit read by shieldFitsB127A from effects-b111.js):
//      "Prevent all damage that would be dealt to you and permanents you control this turn." (Endure)
//      "Prevent the next 1 damage that would be dealt to each creature and each player this turn." (Kitsune Palliator)
//      "Prevent the next 1 damage that would be dealt to each creature you control this turn." (Samite Censer-Bearer)
//      "Prevent the next 1 combat damage that would be dealt to you this turn." (Decorated Griffin)
//      "Prevent all damage that black sources and red sources would deal this turn." (Luminesce)
//      "Prevent all combat damage blue creatures and black creatures would deal this turn." (Radiant Kavu)
//      "Prevent all damage that would be dealt to target creature with power 5 or greater this turn." (Godtoucher)
//      "Prevent all damage that would be dealt to that creature this turn." (Leap of Faith: the creature the sentence before targeted)
//  - "Manifest the top two cards of your library." (Ethereal Ambush): one manifest after the other.
//  - "Unattach all Equipment from target creature." (Disarm)
//  - "Destroy all Auras and Equipment attached to target creature." (Strip Bare); "destroy all Auras attached to that creature." (Treefolk Mystic)
//  - "Return one or two target creatures to their owners' hands." (Counterintelligence)
//  - "Exile target creature and target land." (Grip of Desolation): two different kinds of target, one exile each.
//  - "Target player loses all poison counters." (Leeches): the count is kept as "that much" for the damage that follows.
//  - "Target opponent reveals their hand and discards a creature card at random." (Rag Man)
import { locateCardInGame, definitionFor } from './effects.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const num = w => (/^\d+$/.test(String(w)) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const CARD_TYPES = /^(?:creature|land|artifact|enchantment|instant|sorcery|planeswalker)$/i;
const tl = (game, c) => String(definitionFor(game, c)?.typeLine || '');

export const QUICK_B127A = new RegExp('^(?:' + [
  'prevent all damage that would be dealt to you and permanents you control this turn',
  'prevent the next (?:a|an|one|two|three|four|five|\\d+) damage that would be dealt to each creature and each player this turn',
  'prevent the next (?:a|an|one|two|three|four|five|\\d+) damage that would be dealt to each creature you control this turn',
  'prevent the next (?:a|an|one|two|three|four|five|\\d+) combat damage that would be dealt to you this turn',
  'prevent all damage that (?:white|blue|black|red|green) sources(?: and (?:white|blue|black|red|green) sources)? would deal this turn',
  'prevent all combat damage (?:white|blue|black|red|green) creatures(?: and (?:white|blue|black|red|green) creatures)? would deal this turn',
  'prevent all damage that would be dealt to target creature with power \\d+ or greater this turn',
  'prevent all damage that would be dealt to that creature this turn',
  'manifest the top (?:two|three) cards of your library',
  'unattach all equipment from target creature',
  'destroy all auras(?: and equipment)? attached to (?:target|that) creature',
  'return one or two target creatures to their owners\' hands',
  '(?:exile|destroy) target [a-z]+ and target [a-z]+',
  'target player loses all poison counters',
  'target opponent reveals their hand and discards an? [a-z]+ card at random'
].join('|') + ')', 'i');

export function compileB127A(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- damage shields ----
  if (/^prevent all damage that would be dealt to you and permanents you control this turn$/i.test(t))
    return { effects: [{ kind: 'b127A-prevent', mode: 'you-and-perms' }], requirements: [] };
  if ((m = t.match(/^prevent the next (a|an|one|two|three|four|five|\d+) damage that would be dealt to each creature and each player this turn$/i)) && num(m[1]) != null)
    return { effects: [{ kind: 'b127A-prevent', mode: 'each-creature-and-player', amount: num(m[1]) }], requirements: [] };
  if ((m = t.match(/^prevent the next (a|an|one|two|three|four|five|\d+) damage that would be dealt to each creature you control this turn$/i)) && num(m[1]) != null)
    return { effects: [{ kind: 'b127A-prevent', mode: 'each-your-creature', amount: num(m[1]) }], requirements: [] };
  if ((m = t.match(/^prevent the next (a|an|one|two|three|four|five|\d+) combat damage that would be dealt to you this turn$/i)) && num(m[1]) != null)
    return { effects: [{ kind: 'b127A-prevent', mode: 'you-combat', amount: num(m[1]) }], requirements: [] };
  if ((m = t.match(/^prevent all (combat )?damage (?:that )?(white|blue|black|red|green) (sources|creatures)(?: and (white|blue|black|red|green) \3)? would deal this turn$/i))) {
    const colors = [m[2], m[4]].filter(Boolean).map(x => COLOR[x.toLowerCase()]);
    return { effects: [{ kind: 'b127A-prevent', mode: 'from-colors', colors, combatOnly: !!m[1], creaturesOnly: /^creatures$/i.test(m[3]) }], requirements: [] };
  }
  if ((m = t.match(/^prevent all damage that would be dealt to target creature with power (\d+) or greater this turn$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'prevent-damage', bind, amount: 9999, expires: 'cleanup' }], requirements: [{ kind: 'target', bind, scope: `target creature with power ${m[1]} or greater`, label: `target creature with power ${m[1]} or greater` }] };
  }
  if (/^prevent all damage that would be dealt to that creature this turn$/i.test(t))
    return { effects: [{ kind: 'b127A-prevent-that', bind: 'lastTarget' }], requirements: [] };
  // ---- manifest the top two / three cards ----
  if ((m = t.match(/^manifest the top (two|three) cards of your library$/i)))
    return { effects: Array.from({ length: num(m[1]) }, () => ({ kind: 'manifest', whose: 'you' })), requirements: [] };
  // ---- Equipment and Auras attached to a creature ----
  if (/^unattach all equipment from target creature$/i.test(t)) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b127A-unattach', bind }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }] };
  }
  if ((m = t.match(/^destroy all auras( and equipment)? attached to (target|that) creature$/i))) {
    const types = m[1] ? ['Aura', 'Equipment'] : ['Aura'];
    if (/^target$/i.test(m[2])) {
      const bind = `target${reqCount}`;
      return { effects: [{ kind: 'b127A-destroy-attached', bind, types }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }] };
    }
    if (m[1]) return null;   // "that creature" with Equipment too: no card reads that way
    return { effects: [{ kind: 'b127A-destroy-attached', bind: 'thatCard', types }], requirements: [] };
  }
  // ---- Counterintelligence ----
  if (/^return one or two target creatures to their owners' hands$/i.test(t)) {
    const bind = `multi${reqCount}`;
    return { effects: [{ kind: 'bounce-many', bind }], requirements: [{ kind: 'multi-target', bind, scope: 'target creature', min: 1, max: 2, label: 'Choose one or two creatures' }] };
  }
  // ---- Grip of Desolation: one exile / destroy for each of two targets of different kinds ----
  if (compileText && (m = t.match(/^(exile|destroy) (target [a-z]+) and (target [a-z]+)$/i))) {
    const kindOf = s => s.replace(/^target /, '');
    const ok = /^(?:creature|land|artifact|enchantment|planeswalker)$/i;
    if (!ok.test(kindOf(m[2])) || !ok.test(kindOf(m[3])) || kindOf(m[2]).toLowerCase() === kindOf(m[3]).toLowerCase()) return null;
    const r = compileText(`${m[1]} ${m[2]} and ${m[1]} ${m[3]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && r.effects.length === 2 && r.effects.every(e => e.kind === m[1].toLowerCase()) && r.requirements.length === 2 && r.requirements.every(q => q.kind === 'target'))
      return { effects: r.effects, requirements: r.requirements };
    return null;
  }
  // ---- Leeches ----
  if (/^target player loses all poison counters$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b127A-lose-poison', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'Target player' }] };
  }
  // ---- Rag Man ----
  if ((m = t.match(/^target opponent reveals their hand and discards an? ([a-z]+) card at random$/i)) && CARD_TYPES.test(m[1])) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b127A-discard-random-type', type: m[1].toLowerCase(), forPlayerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'Target opponent' }] };
  }
  return null;
}

/** Does a damage shield carrying `b127A` cover this hit? (called from effects-b111.js shieldFitsB111; `combat` is true from combat.js) */
export function shieldFitsB127A(game, shield, targetId, sourceId, combat) {
  const x = shield.b127A;
  if (!x) return true;
  if (x.combatOnly && !combat) return false;
  if (x.exceptId && targetId === x.exceptId) return false;   // b214A: Saving Grace: damage to the enchanted creature itself stays
  if (x.ownerId && targetId !== x.ownerId) {   // "you and permanents you control"
    const hit = locateCardInGame(game, targetId);
    if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== x.ownerId) return false;
  }
  if (x.fromColors || x.creaturesOnly) {
    const src = sourceId ? locateCardInGame(game, sourceId) : null;
    if (!src) return false;
    if (x.creaturesOnly && (src.zone !== 'battlefield' || !/\bCreature\b/.test(tl(game, src.card)))) return false;
    if (x.fromColors && !(definitionFor(game, src.card)?.colors || []).some(col => x.fromColors.includes(col))) return false;
  }
  return true;
}

export function applyB127A(game, controllerId, effect, bindings, notes, emit, run) {
  const controller = alive(game).find(p => p.playerId === controllerId);
  const shield = s => { game.damagePrevention = game.damagePrevention || []; game.damagePrevention.push({ expires: 'cleanup', ...s }); };
  const creaturesOf = who => alive(game).flatMap(p => (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(tl(game, c)) && (!who || (c.controllerId || p.playerId) === who)));
  if (effect.kind === 'b127A-prevent') {
    switch (effect.mode) {
      case 'you-and-perms':
        shield({ anyTarget: true, amount: 99999, b127A: { ownerId: controllerId } });
        notes.push('All damage that would be dealt to you and permanents you control is prevented this turn.');
        return;
      case 'each-creature-and-player': {
        const cs = creaturesOf(null);
        for (const c of cs) shield({ targetId: c.instanceId, amount: effect.amount });
        for (const p of alive(game)) shield({ targetId: p.playerId, amount: effect.amount });
        notes.push(`The next ${effect.amount} damage to each creature and each player is prevented this turn.`);
        return;
      }
      case 'each-your-creature': {
        const cs = creaturesOf(controllerId);
        for (const c of cs) shield({ targetId: c.instanceId, amount: effect.amount });
        notes.push(`The next ${effect.amount} damage to each creature you control is prevented this turn.`);
        return;
      }
      case 'you-combat':
        shield({ targetId: controllerId, amount: effect.amount, b127A: { combatOnly: true } });
        notes.push(`The next ${effect.amount} combat damage to ${controller?.displayName || 'you'} is prevented this turn.`);
        return;
      case 'from-colors':
        shield({ anyTarget: true, amount: 99999, b127A: { fromColors: effect.colors, combatOnly: !!effect.combatOnly, creaturesOnly: !!effect.creaturesOnly } });
        notes.push(`${effect.combatOnly ? 'Combat damage' : 'Damage'} from the chosen colors is prevented this turn.`);
        return;
      default: return;
    }
  }
  if (effect.kind === 'b127A-prevent-that') {
    const id = bindings[effect.bind] || bindings.lastTargetId || bindings.target0 || bindings.thatCard || bindings.eventCard;
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('There is no creature to protect.'); return; }
    shield({ targetId: id, amount: 99999 });
    notes.push(`All damage that would be dealt to ${definitionFor(game, hit.card)?.name || 'that creature'} is prevented this turn.`);
    return;
  }
  const attachedTo = (hostId, types) => alive(game).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === hostId && types.some(ty => new RegExp(`\\b${ty}\\b`).test(tl(game, c)))));
  if (effect.kind === 'b127A-unattach') {
    const host = locateCardInGame(game, bindings[effect.bind]);
    if (!host || host.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return; }
    let n = 0;
    for (const eq of attachedTo(host.card.instanceId, ['Equipment'])) {
      eq.attachedTo = null;
      host.card.attachments = (host.card.attachments || []).filter(x => x !== eq.instanceId);
      emit({ type: 'unattached', sourceId: eq.instanceId, hostId: host.card.instanceId, attackerId: host.card.instanceId, controllerId: eq.controllerId });
      notes.push(`${definitionFor(game, eq)?.name || 'An Equipment'} becomes unattached.`); n++;
    }
    if (!n) notes.push('No Equipment is attached to it.');
    return;
  }
  if (effect.kind === 'b127A-destroy-attached') {
    const id = bindings[effect.bind] || (effect.bind === 'thatCard' ? bindings.lastTargetId || bindings.target0 : null);
    const host = id && locateCardInGame(game, id);
    if (!host || host.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return; }
    bindings.__b127Aids = attachedTo(id, effect.types).map(c => c.instanceId);
    run([{ kind: 'destroy-many', bind: '__b127Aids' }]);
    return;
  }
  if (effect.kind === 'b127A-lose-poison') {
    const p = alive(game).find(x => x.playerId === (bindings[effect.playerBind] || controllerId));
    if (!p) { notes.push('That player is no longer in the game.'); return; }
    const n = Number(p.poison || 0);
    p.poison = 0;
    if (p.counters) p.counters.poison = 0;
    bindings.eventAmount = n;   // "Leeches deals that much damage to that player"
    notes.push(`${p.displayName} loses ${n} poison counter${n === 1 ? '' : 's'}.`);
    return;
  }
  if (effect.kind === 'b127A-discard-random-type') {
    if (!controller) return;
    const re = new RegExp(`\\b${effect.type}\\b`, 'i');
    const pool = (controller.deck.hand || []).filter(c => re.test(tl(game, c)));
    notes.push(`${controller.displayName} reveals their hand.`);
    if (!pool.length) { notes.push(`${controller.displayName} has no ${effect.type} card to discard.`); bindings.__notDone = true; return; }
    const card = pool[Math.floor(Math.random() * pool.length)];
    controller.deck.hand.splice(controller.deck.hand.indexOf(card), 1);
    card.zone = 'graveyard';
    controller.deck.graveyard.push(card);
    emit({ type: 'discard', playerId: controller.playerId, sourceId: card.instanceId, definitionId: card.definitionId, typeLine: definitionFor(game, card)?.typeLine || '' });
    bindings.discardedThisWay = Number(bindings.discardedThisWay || 0) + 1;
    bindings.__notDone = false;
    notes.push(`${controller.displayName} discards ${definitionFor(game, card)?.name || 'a card'} at random.`);
  }
}
