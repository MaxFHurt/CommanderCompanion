// Phase 14 batch 8, agent A: small one-sentence wordings (rules long tail). Hooked from effects.js next to the b114 hook.
//  - "You create a 2/2 black Zombie creature token with decayed." (Crimson Cowl, Minotaur, No Way Out, Revenge of the Drowned): the
//    same instruction as "Create …" with the "you" written out (a "copy of", "number of" or "equal to" reading stays by hand).
//  - "Tap enchanted creature and remove all counters from it." (Honest Work, Enchanted River's Grasp): every kind of counter goes.
//    Also "Remove all counters from this creature / enchanted creature / target creature".
//  - "Exile this creature and target creature without flying that's attacking you." (Giant Trap Door Spider, Hunting Kavu).
//  - "Exile the top card of each opponent's / each player's library." (Stolen Strategy, Mezzio Mugger): only when a play permission for those
//    cards follows it in the same text (effects.js checks), so the cards are never exiled with nothing said about them.
//  - "Prevent all damage that would be dealt by creatures this turn." (Ethereal Haze): a shield for every creature source.
import { locateCardInGame, definitionFor, compileEffectText, moveCard } from './effects.js';

export const QUICK_B118A = /^(?:you create (?!an? (?:token|number)\b)|(?:tap enchanted creature and )?remove all counters from |exile (?:this (?:creature|permanent|artifact|enchantment)|SELF) and target |exile the top card of each (?:opponent|player)'s library\.?$|prevent all damage that would be dealt by creatures this turn\.?$)/i;

const SELF_RX = '(?:this (?:creature|permanent|artifact|enchantment)|SELF)';

/** One sentence. Returns {effects, requirements} or null. */
export function compileB118A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "You create …": read as "Create …" (the same instruction), unless the reading depends on something else.
  if ((m = t.match(/^you create (.+)$/i)) && !/\b(?:copy|copies|number of|equal to|for each|X|unless|instead|that player|they|result)\b/i.test(m[1])) {
    const r = compileEffectText(`Create ${m[1]}.`, { sourceName });
    if (r.supported && r.effects.length && !r.unsupported.length) return { effects: r.effects, requirements: r.requirements };
    return null;
  }
  // "Tap enchanted creature and remove all counters from it." / "Remove all counters from this creature."
  if ((m = t.match(/^(tap enchanted creature and )?remove all counters from (it|enchanted creature|this creature|SELF)$/i))) {
    const tapped = !!m[1], enchanted = tapped || /enchanted/i.test(m[2]);
    if (!tapped && /^it$/i.test(m[2])) return null;   // "it" alone: whatever the earlier instruction named
    const bind = enchanted ? '__attached' : 'sourceId';
    return { effects: [...(tapped ? [{ kind: 'tap', bind }] : []), { kind: 'b118A-remove-all-counters', bind }], requirements: [] };
  }
  // "Exile this creature and target creature without flying that's attacking you."
  if ((m = t.match(new RegExp(`^exile ${SELF_RX} and (target .+)$`, 'i'))) && !/\band\b|\bor\b/i.test(m[1].replace(/^target [a-z -]+? (?:you|an opponent|a player) /i, ''))) {
    const r = compileEffectText(`Exile ${m[1]}.`, { sourceName });
    if (r.supported && r.effects.length === 1 && r.effects[0].kind === 'exile' && r.requirements.length === 1 && r.requirements[0].kind === 'target')
      // "attacking you": the target list cannot tell it from any attacker, so resolution checks it (an illegal target: nothing happens, as for a fizzled ability).
      if (/\battacking you\b/i.test(r.requirements[0].scope || '')) return { effects: [{ kind: 'b118A-exile-self-and-attacker', bind: r.effects[0].bind }], requirements: r.requirements };
      return { effects: [...r.effects, { kind: 'exile', bind: 'sourceId' }], requirements: r.requirements };
    return null;
  }
  if ((m = t.match(/^exile the top card of each (opponent|player)'s library$/i)))
    return { effects: [{ kind: 'b118A-exile-top-each', who: m[1].toLowerCase() === 'opponent' ? 'each-opponent' : 'each-player' }], requirements: [] };
  if (/^prevent all damage that would be dealt by creatures this turn$/i.test(t))
    return { effects: [{ kind: 'b118A-prevent-by-creatures' }], requirements: [] };
  return null;
}

export function applyB118A(game, controllerId, effect, bindings, notes, emit = null) {
  switch (effect.kind) {
    case 'b118A-remove-all-counters': {
      const id = bindings[effect.bind] || (effect.bind === 'sourceId' ? bindings.sourceId : null);
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is nothing to remove counters from.'); return true; }
      const name = definitionFor(game, hit.card)?.name || 'The permanent';
      const kinds = Object.keys(hit.card.counters || {}).filter(k => Number(hit.card.counters[k]) > 0);
      for (const k of kinds) delete hit.card.counters[k];
      notes.push(kinds.length ? `All counters are removed from ${name}.` : `${name} has no counters.`);
      return true;
    }
    case 'b118A-exile-self-and-attacker': {
      const tid = bindings[effect.bind], cs = game.combatState;
      const att = (cs?.attackers || []).find(a => a.instanceId === tid);
      if (!att || att.defenderId !== controllerId || att.targetId) { notes.push('The target is not attacking you, so nothing is exiled.'); return true; }
      for (const id of [tid, bindings.sourceId]) {
        if (!id) continue;
        const hit = locateCardInGame(game, id);
        if (hit?.zone === 'battlefield') { moveCard(game, id, 'exile', { onEvent: emit }); notes.push(`${definitionFor(game, hit.card)?.name || 'A permanent'} is exiled.`); }
      }
      return true;
    }
    case 'b118A-exile-top-each': {
      const ids = [];
      for (const p of (game.players || []).filter(q => !q.eliminated && (effect.who === 'each-player' || q.playerId !== controllerId))) {
        const top = (p.deck?.remainingLibrary || [])[0];
        if (top) { ids.push(top.instanceId); moveCard(game, top.instanceId, 'exile', { onEvent: emit }); }
      }
      bindings.lastMoved = ids; bindings.lastCreated = [];
      notes.push(ids.length ? `The top card of ${effect.who === 'each-player' ? 'each player' : 'each opponent'}'s library is exiled.` : 'There are no cards to exile.');
      return true;
    }
    case 'b118A-prevent-by-creatures': {
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b118A: { fromAnyCreature: true } });
      notes.push('All damage that would be dealt by creatures is prevented this turn.');
      return true;
    }
  }
  return false;
}

/** Shield test used by shieldFitsB111 (effects-b111.js). */
export function shieldFitsB118A(game, shield, targetId, sourceId) {
  if (shield.b118A?.fromAnyCreature) {
    const hit = sourceId ? locateCardInGame(game, sourceId) : null;
    return !!hit && hit.zone === 'battlefield' && /\bcreature\b/i.test(definitionFor(game, hit.card)?.typeLine || '');
  }
  return true;
}

/** "If you cast a spell this way, you may spend mana as though it were mana of any color to cast it." right after a play permission
 *  (Brainstealer Dragon): the permission turns on its any-mana flag. Returns an empty part, or null. */
export function compilePriorB118A(clause, parts) {
  if (!/^if you cast a spell this way, you may spend mana as though it were mana of any color to cast (?:it|that spell)\.?$/i.test(String(clause || '').trim())) return null;
  const last = [...parts].reverse().find(q => q?.effects?.length), eff = last?.effects?.[last.effects.length - 1];
  if (!eff || eff.kind !== 'b114-permit' || eff.free || eff.anyMana) return null;
  eff.anyMana = true;
  return { effects: [], requirements: [], unsupported: [] };
}
