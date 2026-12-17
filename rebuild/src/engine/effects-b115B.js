// Phase 14 batch 5, agent B: more card wordings (effects). One reader (compileB115B, hooked from effects.js next to compileMoreB114)
// and one applier (applyB115B, kinds "b115B-…"). Wherever possible a wording is read into an effect the engine already runs
// (zone-each, counter-each, may-pay, graveyard-target …); new kinds only where nothing existing fits.
//   - mass moves: "Destroy all nonbasic lands", "sacrifice all creatures you control", "Exile all cards from all graveyards",
//     "exile all cards from your hand", "put a +1/+1 counter on each attacking creature"
//   - choices by the affected player: "return three creatures you control to their owner's hand", "exile a land you control",
//     "Target opponent exiles an enchantment they control" (the same card-selection the sacrifice effects use)
//   - "tap this creature unless you pay N life" (the may-pay / invert pair the "sacrifice unless you pay" reading uses)
//   - "Target black or green creature gains haste …": the colour pair goes into the target scope (requirements.js reads it)
//   - damage shields with a limit: "to creatures you control", "to you … by attacking creatures", "all damage target creature would deal"
//   - "this deals N damage to any other target"
import { locateCardInGame, definitionFor, moveCard, compileEffectText, cardMatchesFilter } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const NUM = '(a|an|one|two|three|four|five|six|seven|\\d+)';
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const n = w => (/^\d+$/.test(String(w)) ? Number(w) : WORDS[String(w).toLowerCase()] ?? null);
const esc = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TYPES = 'creature|artifact|enchantment|land|permanent|planeswalker';
const COLORS = 'white|blue|black|red|green';

/** Quick test used by the hook so the reader only runs on the wordings it knows. */
export const QUICK_B115B = /^(?:(?:destroy|exile) all nonbasic lands|sacrifice all [a-z]+ you control|exile all cards from (?:all graveyards|your hand)|put (?:a|an|one|two|three|\d+) [+-]\d+\/[+-]\d+ counters? on each attacking creature|return (?:two|three|four|\d+) [a-z]+ you control to their owner'?s? hands?|(?:target opponent|target player) exiles? (?:a|an) [a-z]+ they control|exile (?:a|an) (?:land|creature|artifact|enchantment|permanent) you control|tap [^.]{1,40} unless you pay|put (?:a|one) \+1\/\+1 counter on each creature you control and (?:a|one) loyalty counter on each other planeswalker you control|[^.]{1,40} gains shroud until end of turn and doesn'?t untap during your next untap step|prevent the next \w+ damage that would be dealt to target player or planeswalker this turn|return that card to its owner'?s hand at the beginning of the next end step|return (?:it|them) to your hand at the beginning of the next end step|target (?:player|opponent) sacrifices an attacking creature|target (?:white|blue|black|red|green) or (?:white|blue|black|red|green) creature|prevent all damage that would be dealt (?:this turn )?to (?:creatures you control|you (?:this turn )?by attacking creatures)|prevent all damage target creature would deal this turn|[^.]{1,40} deals \w+ damage to any other target|that player discards all the cards in their hand|return [^.]{1,40} and another target creature to their owners'? hands|[^.]{1,40} can'?t be blocked this turn except by creatures with haste|double its power and toughness until end of turn|at the beginning of that turn'?s end step, you lose the game|counter it unless that player pays)/i;

export function compileB115B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  const self = `(?:this [a-z]+|${esc(sourceName)})`;
  let m;
  // "Destroy all nonbasic lands." (Ruination): the land filter with "non:basic" (basic is a supertype in the type line)
  if ((m = t.match(/^(destroy|exile) all nonbasic lands$/i)))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'land|non:basic', to: /destroy/i.test(m[1]) ? 'graveyard' : 'exile', ...(/destroy/i.test(m[1]) ? { destroy: true } : {}) }], requirements: [] };
  // "sacrifice all creatures you control." (Death Pit Offering): nothing is chosen, a sacrifice is not a destroy (indestructible does not help)
  if ((m = t.match(new RegExp(`^sacrifice all (${TYPES})s you control$`, 'i'))))
    return { effects: [{ kind: 'zone-each', scope: 'you', filter: m[1].toLowerCase(), to: 'graveyard', sacrifice: true }], requirements: [] };
  if (/^exile all cards from all graveyards$/i.test(t)) return { effects: [{ kind: 'exile-graveyards', scope: 'all' }], requirements: [] };
  if (/^exile all cards from your hand$/i.test(t)) return { effects: [{ kind: 'b115B-hand-exile' }], requirements: [] };
  // "put a +1/+1 counter on each attacking creature." (Fangren Firstborn): every attacking creature, whoever controls it
  if ((m = t.match(new RegExp(`^put ${NUM} ([+-]\\d+/[+-]\\d+) counters? on each attacking creature$`, 'i'))))
    return { effects: [{ kind: 'counter-each', scope: 'all', filter: 'creature|attacking', counter: m[2], amount: n(m[1]) }], requirements: [] };
  // "return three creatures you control to their owner's hand." (Dust Elemental, Stormfront Riders): you choose which
  if ((m = t.match(new RegExp(`^return ${NUM} (${TYPES})s you control to their owner'?s? hands?$`, 'i'))) && n(m[1]) > 1)
    return chosenMove({ to: 'hand', who: 'you', amount: n(m[1]), filter: m[2].toLowerCase(), reqCount });
  // "Target opponent exiles an enchantment they control." (Early Winter, Debt to the Kami): that player chooses
  if ((m = t.match(new RegExp(`^target (opponent|player) exiles? (a|an) (${TYPES}) they control$`, 'i'))))
    return chosenMove({ to: 'exile', who: m[1].toLowerCase() === 'opponent' ? 'target-opponent' : 'target-player', amount: 1, filter: m[3].toLowerCase(), reqCount });
  // "exile a land you control." (Wormfang Newt, Wormfang Turtle): linked to this card by the engine's "exiled with" bookkeeping
  if ((m = t.match(new RegExp(`^exile (a|an) (${TYPES}) you control$`, 'i'))))
    return chosenMove({ to: 'exile', who: 'you', amount: 1, filter: m[2].toLowerCase(), reqCount });
  // "tap this creature unless you pay 1 life." (Carnophage, Sangrophage): the same pair as "sacrifice this creature unless you pay"
  if ((m = t.match(new RegExp(`^tap ${self} unless you pay ${NUM} life$`, 'i'))) && n(m[1]) != null)
    return { effects: [{ kind: 'may-pay', cost: '', lifeCost: n(m[1]), skip: 1, invert: true }, { kind: 'tap', bind: 'sourceId' }], requirements: [] };
  // "tap this creature unless you pay {3}." / "{E}" (Heavyweight Demolisher, Electrozoa): the mana or energy cost, as "sacrifice … unless you pay" has it
  if ((m = t.match(new RegExp(`^tap ${self} unless you pay ((?:\\{[^}]+\\})+)$`, 'i'))))
    return { effects: [{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 1, invert: true }, { kind: 'tap', bind: 'sourceId' }], requirements: [] };
  // "Target black or green creature gains haste until end of turn." (Rage Weaver, Sootstoke Kindler): read as "target creature …", then
  // the target's scope gets the colour pair (requirements.js checks "target red or green creature" against the card's colours)
  if ((m = t.match(new RegExp(`^target (${COLORS}) or (${COLORS}) creature (gains|gets) (.+)$`, 'i')))) {
    const inner = compileEffectText(`Target creature ${m[3]} ${m[4]}`, { sourceName });
    const rq = inner.requirements || [];
    if (!inner.supported || rq.length !== 1 || rq[0].kind !== 'target' || !/^target creature$/i.test(rq[0].scope || '')) return null;
    const bind = `target${reqCount}`, scope = `target ${m[1].toLowerCase()} or ${m[2].toLowerCase()} creature`;
    const fx = JSON.parse(JSON.stringify(inner.effects).split(rq[0].bind).join(bind));
    return { effects: fx, requirements: [{ ...rq[0], bind, scope, label: `Target ${m[1].toLowerCase()} or ${m[2].toLowerCase()} creature` }] };
  }
  // damage shields (Divine Light, Sivvi's Ruse, Heavy Fog, Deep Wood, Shieldmage Elder)
  if (/^prevent all damage that would be dealt (?:this turn )?to creatures you control(?: this turn)?$/i.test(t))
    return { effects: [{ kind: 'b115B-shield', mode: 'to-my-creatures' }], requirements: [] };
  if (/^prevent all damage that would be dealt to you (?:this turn )?by attacking creatures(?: this turn)?$/i.test(t))
    return { effects: [{ kind: 'b115B-shield', mode: 'to-me-by-attackers' }], requirements: [] };
  if (/^prevent all damage target creature would deal this turn$/i.test(t)) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b115B-shield', mode: 'by-creature', bind }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'target creature' }] };
  }
  // "this creature deals 3 damage to any other target." (Arzakon, Matoc): any target but the source itself
  if ((m = t.match(new RegExp(`^${self} deals ${NUM} damage to any other target$`, 'i'))) && n(m[1]) != null) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b115B-damage-other', amount: n(m[1]), bind, sourceName }], requirements: [{ kind: 'target', bind, scope: 'any other target', label: 'any other target' }] };
  }
  // "Return that card to its owner's hand at the beginning of the next end step." (Liesa, Tiana): the card that just went to the graveyard, if it is still there then
  if (/^return that card to its owner'?s hand at the beginning of the next end step$/i.test(t))
    return { effects: [{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'move-zone', bind: 'eventCard', to: 'hand', fromZone: 'graveyard' }], requirements: [] }], requirements: [] };
  // "Return it to your hand at the beginning of the next end step." (Cauldron Dance, Swift Warkite): the creature just put onto the battlefield, read as the "to its owner's hand" wording is
  if (/^return (?:it|them) to your hand at the beginning of the next end step$/i.test(t))
    return { effects: [{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'bounce-ids', fromBind: '__recent' }], requirements: [] }], requirements: [] };
  // Wing Shards, Dispense Justice: the player picks which attacking creature (the same choice a sacrifice effect asks)
  if ((m = t.match(/^target (player|opponent) sacrifices an attacking creature(?: of their choice)?$/i)))
    return chosenMove({ to: 'sacrifice', who: m[1].toLowerCase() === 'opponent' ? 'target-opponent' : 'target-player', amount: 1, filter: 'creature|attacking', reqCount, sacrifice: true });
  // "Prevent the next 1 damage that would be dealt to target player or planeswalker this turn." (Noble Vestige, Wandering Mage): read as "any target", narrowed in the scope
  if ((m = t.match(/^prevent the next (\w+) damage that would be dealt to target player or planeswalker this turn$/i))) {
    const inner = compileEffectText(`Prevent the next ${m[1]} damage that would be dealt to any target this turn.`, { sourceName });
    const rq = inner.requirements || [];
    if (!inner.supported || rq.length !== 1 || rq[0].kind !== 'target' || !/^any target$/i.test(rq[0].scope || '')) return null;
    return { effects: inner.effects, requirements: [{ ...rq[0], scope: 'target player or planeswalker', label: 'target player or planeswalker' }] };
  }
  // Homarid Warrior, Deep Spawn: "this creature gains shroud until end of turn and doesn't untap during your next untap step"
  if (new RegExp(`^${self} gains shroud until end of turn and doesn'?t untap during your next untap step$`, 'i').test(t))
    return { effects: [{ kind: 'grant-keyword', bind: 'sourceId', keyword: 'shroud', enabled: true, expires: 'cleanup' }, { kind: 'skip-untap', bind: 'sourceId' }], requirements: [] };
  // Ajani, the Greathearted: a +1/+1 counter on each creature you control and a loyalty counter on every other planeswalker you control
  if ((m = t.match(/^put (?:a|one) \+1\/\+1 counter on each creature you control and (?:a|one) loyalty counter on each other planeswalker you control$/i)))
    return { effects: [{ kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 1 }, { kind: 'counter-each', scope: 'you', filter: 'planeswalker', counter: 'loyalty', amount: 1, other: true }], requirements: [] };
  // Shocker, Barbed Shocker: "that player discards all the cards in their hand, then draws that many cards" (the player the trigger names)
  if (/^that player discards all the cards in their hand$/i.test(t))
    return { effects: [{ kind: 'discard-hand', scope: 'you', countBind: 'thatMany', forPlayerBind: 'eventPlayer', b115B: true }], requirements: [] };
  // Lady Sun, Coastal Wizard: this creature and another target creature go back to their owners' hands
  if ((m = t.match(new RegExp(`^return (${self}) and another target creature to their owners'? hands$`, 'i')))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'bounce', bind: 'sourceId' }, { kind: 'bounce', bind }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'another target creature', notSource: true }] };
  }
  // Gingerbrute, Resilient Roadrunner
  if (new RegExp(`^${self} can'?t be blocked this turn except by creatures with haste$`, 'i').test(t))
    return { effects: [{ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked-except-haste', expires: 'cleanup' }], requirements: [] };
  // Grunn, Maular: the creature that attacked (the trigger's creature, else this one) gets its own power and toughness again
  if (/^double its power and toughness until end of turn$/i.test(t)) return { effects: [{ kind: 'b115B-double' }], requirements: [] };
  // Final Fortune, Last Chance, Warrior's Oath: after "Take an extra turn after this one." (the next turn is that turn)
  if (/^at the beginning of that turn'?s end step, you lose the game$/i.test(t))
    return { effects: [{ kind: 'delay', when: { event: 'end-step', whose: 'any' }, effects: [{ kind: 'game-result', win: false }], requirements: [] }], requirements: [] };
  // Nether Void, Chancellor of the Annex: the spell that was just cast
  if ((m = t.match(/^counter it unless that player pays ((?:\{[^}]+\})+)$/i))) {
    const r = compileEffectText(`Counter that spell unless that player pays ${m[1]}`, { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** compileThenClause bridge: "that player discards all the cards in their hand, then draws that many cards" (Shocker): the second half draws what the first discarded. */
export function thenBridgeB115B(pieces, compiled) {
  if (compiled?.[0]?.effects?.[0]?.b115B && /^draws that many cards\.?$/i.test(pieces[1] || ''))
    compiled[1] = { effects: [{ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'thatMany' }, forPlayerBind: 'eventPlayer' }], requirements: [], unsupported: [] };
}

function chosenMove({ to, who, amount, filter, reqCount, sacrifice = false }) {
  const requirements = [], eff = { kind: 'b115B-chosen-move', to: sacrifice ? 'graveyard' : to, amount, filter, scope: 'you', ...(sacrifice ? { sacrifice: true } : {}) };
  let pb = null;
  if (who !== 'you') { pb = `player${requirements.length + reqCount}`; requirements.push({ kind: 'player', bind: pb, scope: who === 'target-opponent' ? 'opponent' : 'player', label: who === 'target-opponent' ? 'Target opponent' : 'Target player' }); eff.playerBind = pb; }
  const bind = `cards${requirements.length + reqCount}`;
  requirements.push({ kind: 'card-selection', bind, scope: who === 'you' ? 'you' : 'target', filter, amount, playerBind: pb, label: `Choose ${filter.split('|')[0]} to ${to === 'hand' ? 'return' : sacrifice ? 'sacrifice' : 'exile'}` });
  eff.bind = bind;
  return { effects: [eff], requirements };
}

/** A damage shield may carry `b115B` limits; effects-b111.js shieldFitsB111 asks this for them (and shields without it are untouched). */
export function shieldFitsB115B(game, shield, targetId, sourceId) {
  const lim = shield.b115B;
  if (!lim) return true;
  if (lim.toCreaturesOf) {
    const hit = locateCardInGame(game, targetId);
    if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || '')) return false;
    if ((hit.card.controllerId || hit.player?.playerId) !== lim.toCreaturesOf) return false;
  }
  if (lim.fromAttacking && !(sourceId && (game.combatState?.attackers || []).some(a => a.instanceId === sourceId))) return false;
  if (lim.fromId && lim.fromId !== sourceId) return false;
  return true;
}

export function applyB115B(game, controllerId, effect, bindings, notes, emit) {
  const nameOf = c => definitionFor(game, c)?.name || 'A card';
  switch (effect.kind) {
    case 'b115B-hand-exile': {
      const p = (game.players || []).find(x => x.playerId === controllerId);
      const cards = [...(p?.deck?.hand || [])];
      for (const c of cards) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} from hand ${cards.length === 1 ? 'is' : 'are'} exiled.`);
      return true;
    }
    case 'b115B-chosen-move': {
      // the chosen player (you, or the target player) moves what they chose: must still be theirs and still fit
      const pid = effect.playerBind ? bindings[effect.playerBind] : controllerId;
      const p = (game.players || []).find(x => x.playerId === pid);
      const raw = bindings[effect.bind] || [];
      const ids = (Array.isArray(raw) ? raw : raw[pid] || []).slice(0, effect.amount);
      let moved = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== pid) continue;
        if (effect.filter && !cardMatchesFilter(game, hit.card, effect.filter)) continue;
        if (effect.sacrifice) { const sd = definitionFor(game, hit.card); bindings.sacrificedPower = Math.max(0, Number(effectivePower(hit.card, sd, game) || 0)); bindings.sacrificedToughness = Math.max(0, Number(effectiveToughness(hit.card, sd, game) || 0)); bindings.sacrificedManaValue = Number(sd?.manaValue ?? sd?.cmc ?? 0); }   // b130C: "the sacrificed creature's toughness" after "sacrifices a creature of their choice" (Entrapment Maneuver)
        moveCard(game, id, effect.to, { onEvent: emit, ...(effect.sacrifice ? { moveReason: 'sacrifice' } : {}) });
        notes.push(`${p?.displayName || 'A player'} ${effect.sacrifice ? 'sacrifices' : effect.to === 'hand' ? 'returns' : 'exiles'} ${nameOf(hit.card)}.`);
        moved++;
      }
      bindings.movedThisWay = moved;
      return true;
    }
    case 'b115B-double': {
      const id = bindings.eventCard || bindings.sourceId, hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card), pw = Number(effectivePower(hit.card, d, game) || 0), tf = Number(effectiveToughness(hit.card, d, game) || 0);
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'pt', power: pw, toughness: tf, expires: 'cleanup' });
      notes.push(`${nameOf(hit.card)} doubles its power and toughness until end of turn.`);
      return true;
    }
    case 'b115B-shield': {
      game.damagePrevention = game.damagePrevention || [];
      if (effect.mode === 'to-my-creatures') game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b115B: { toCreaturesOf: controllerId } });
      else if (effect.mode === 'to-me-by-attackers') game.damagePrevention.push({ targetId: controllerId, amount: 99999, expires: 'cleanup', b115B: { fromAttacking: true } });
      else if (effect.mode === 'by-creature') {
        const id = bindings[effect.bind], hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer legal.'); return true; }
        game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b115B: { fromId: id } });
      }
      notes.push('Damage is prevented this turn.');
      return true;
    }
    default: return false;
  }
}
