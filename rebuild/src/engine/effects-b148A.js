// Phase 14 batch 38 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Kjeldoran Frostbeast / Greater Werewolf: "destroy all creatures / put a -0/-2 counter on each creature blocking or blocked by this creature"
//  - Wind Shear: "Attacking creatures with flying get -2/-2 and lose flying until end of turn."
//  - Stand Together: "Put two +1/+1 counters on target creature and two +1/+1 counters on another target creature."
//  - Spiritual Sanctuary: "if that player controls a Plains, they gain 1 life."
//  - Ral's Staticaster: "gets +1/+0 for each card in your hand until end of turn" (read as the "until end of turn for each" wording)
//  - Browse: "Look at the top five cards of your library, put one of them into your hand, and exile the rest."
//  - Bull Elephant / Elder Spawn: "sacrifice it unless you return two Forests …" / "unless you sacrifice an Island, sacrifice this creature and it deals 6 damage to you"
//  - Elder Land Wurm: "it loses defender" (lasts indefinitely); Noggle Hedge-Mage: "you may tap two target permanents"
//  - Woodwraith Corrupter: "Target Forest becomes a 4/4 black and green Elemental Horror creature. It's still a land."
import { definitionFor, locateCardInGame, cardMatchesFilter, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const BASIC = new Set(['plains', 'island', 'swamp', 'mountain', 'forest']);

export const QUICK_B148A = /^(?:(?:destroy all creatures|put an? [+-]0\/[+-]\d+ counter on each creature) blocking or blocked by this creature$|attacking creatures with flying get -\d+\/-\d+ and lose flying until end of turn$|put \w+ [+-]\d+\/[+-]\d+ counters? on target creature and \w+ [+-]\d+\/[+-]\d+ counters? on another target creature$|if that player controls an? \w+, they gain \w+ life$|look at the top \w+ cards of your library, put one of them into your hand, and exile the rest$|sacrifice (?:it|this creature) unless you return \w+ \w+s you control to their owner's hand$|unless you sacrifice an? \w+, sacrifice (?:it|this creature) and it deals \w+ damage to you$|it loses defender$|you may tap two target permanents$|target forest becomes a 4\/4 black and green elemental horror creature|creatures without defender can't block this creature this turn$|you draw (?:a card|\w+ cards) and that opponent discards (?:a card|\w+ cards)$|if a player has more life than each other player, the player with the most life gains control of this creature$|if this creature didn't attack this turn, it deals \w+ damage to you unless it came under your control this turn$)/i;

/** One clause (compileSingleClauseRaw hook). reqCount numbers the binds of new requirements. */
export function compileB148A(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  // --- Kjeldoran Frostbeast / Greater Werewolf
  if (/^destroy all creatures blocking or blocked by this creature$/i.test(t))
    return { effects: [{ kind: 'b148A-combatants', op: 'destroy' }], requirements: [] };
  if ((m = t.match(/^put an? ([+-]0\/[+-]\d+) counter on each creature blocking or blocked by this creature$/i)))
    return { effects: [{ kind: 'b148A-combatants', op: 'counter', counter: m[1] }], requirements: [] };
  // --- Wind Shear
  if ((m = t.match(/^attacking creatures with flying get (-\d+)\/(-\d+) and lose flying until end of turn$/i)))
    return { effects: [{ kind: 'b148A-attackers-shear', power: Number(m[1]), toughness: Number(m[2]) }], requirements: [] };
  // --- Stand Together: the same counters on two different targets
  if ((m = t.match(/^put (\w+) ([+-]\d+\/[+-]\d+) counters? on target creature and (\w+) ([+-]\d+\/[+-]\d+) counters? on another target creature$/i)) && m[1].toLowerCase() === m[3].toLowerCase() && m[2] === m[4] && num(m[1]) != null) {
    const a = `target${reqCount}`, b = `target${reqCount + 1}`, n = num(m[1]);
    return { effects: [{ kind: 'counter', bind: a, counter: m[2], amount: n }, { kind: 'counter', bind: b, counter: m[2], amount: n }],
      requirements: [{ kind: 'target', bind: a, scope: 'target creature', label: 'target creature' }, { kind: 'target', bind: b, scope: 'target creature', label: 'another target creature', excludeBind: a }] };
  }
  // --- Spiritual Sanctuary: the player whose upkeep it is
  if ((m = t.match(/^if that player controls an? (\w+), they gain (\w+) life$/i)) && BASIC.has(m[1].toLowerCase()) && num(m[2]) != null)
    return { effects: [{ kind: 'b148A-player-life', subject: m[1].toLowerCase(), amount: num(m[2]) }], requirements: [] };
  // --- Browse
  if ((m = t.match(/^look at the top (\w+) cards of your library, put one of them into your hand, and exile the rest$/i)) && num(m[1]) > 1) {
    const bind = `dig${reqCount}`, picks = [{ min: 1, max: 1, filter: '', to: 'hand' }], n = num(m[1]);
    return { effects: [{ kind: 'dig', bind, amount: n, amountExpr: null, picks, rest: { to: 'exile' }, playerBind: null }],
      requirements: [{ kind: 'dig', bind, amount: n, amountExpr: null, offset: 0, reveal: false, picks, rest: { to: 'exile' }, playerBind: null, label: `the top ${n} cards` }] };
  }
  // --- Bull Elephant: "sacrifice it unless you return two Forests you control to their owner's hand"
  if ((m = t.match(/^sacrifice (it|this creature) unless you return (\w+) (\w+?)s you control to their owner's hand$/i)) && num(m[2]) > 0 && BASIC.has(m[3].toLowerCase()))
    return sacUnless(sourceName, num(m[2]), m[3].toLowerCase(), 'hand', 0);
  // --- Elder Spawn: "unless you sacrifice an Island, sacrifice this creature and it deals 6 damage to you"
  if ((m = t.match(/^unless you sacrifice an? (\w+), sacrifice (it|this creature) and it deals (\w+) damage to you$/i)) && BASIC.has(m[1].toLowerCase()) && num(m[3]) > 0)
    return sacUnless(sourceName, 1, m[1].toLowerCase(), 'graveyard', num(m[3]));
  // --- Elder Land Wurm: "When this creature blocks, it loses defender." (the creature itself; lasts indefinitely)
  if (/^it loses defender$/i.test(t)) return { effects: [{ kind: 'grant-keyword', bind: 'sourceId', keyword: 'defender', enabled: false, expires: 'permanent' }], requirements: [] };
  // --- Noggle Hedge-Mage: "you may tap two target permanents"
  if (/^you may tap two target permanents$/i.test(t)) {
    const yn = `mayDoB148A${reqCount}`, bind = `multi${reqCount + 1}`;
    return { effects: [{ kind: 'condition', test: 'chosen', bind: yn, skip: 1 }, { kind: 'tap-many', bind }],
      requirements: [{ kind: 'yes-no', bind: yn, label: 'Tap two target permanents?' }, { kind: 'multi-target', bind, scope: 'target permanent', min: 2, max: 2, label: 'Choose two permanents' }] };
  }
  // --- Woodwraith Corrupter: only a Forest may be chosen
  if (compileFn && /^target forest becomes a 4\/4 black and green elemental horror creature$/i.test(t)) {
    const r = compileFn('Target land becomes a 4/4 black and green Elemental Horror creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length !== 1 || r.requirements[0].scope !== 'target land') return null;
    const bind = `target${reqCount}`;
    // The scope stays "target land" (a subtype scope is rewritten into "forest creature"); a target that is not a Forest does nothing.
    return { effects: [{ kind: 'b148A-animate-if', type: 'Forest', bind, inner: { ...r.effects[0], bind } }], requirements: [{ ...r.requirements[0], bind, scope: 'target land', label: 'target land (Forest)' }] };
  }
  // --- Sabertooth Alley Cat: only creatures with defender may block it (the Tin Street Dodger restriction, rules.js validateBlock)
  if (/^creatures without defender can't block this creature this turn$/i.test(t))
    return { effects: [{ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked-except-defender', expires: 'cleanup' }], requirements: [] };
  // --- Fungal Shambler: "you draw a card and that opponent discards a card" (that opponent = the player the creature damaged)
  if (compileFn && (m = t.match(/^you draw (a card|\w+ cards) and that opponent discards (a card|\w+ cards)$/i))) {
    const a = compileFn(`Draw ${m[1]}.`, { sourceName }), b = compileFn(`That opponent discards ${m[2]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length !== 1) return null;
    return { effects: [...a.effects, ...b.effects], requirements: [...b.requirements] };
  }
  // --- Ghazbán Ogre
  if (/^if a player has more life than each other player, the player with the most life gains control of this creature$/i.test(t))
    return { effects: [{ kind: 'b148A-life-leader-control' }], requirements: [] };
  // --- Erg Raiders
  if ((m = t.match(/^if this creature didn't attack this turn, it deals (\w+) damage to you unless it came under your control this turn$/i)) && num(m[1]) > 0)
    return { effects: [{ kind: 'b148A-quiet-damage', amount: num(m[1]), sourceName }], requirements: [] };
  return null;
}

function sacUnless(sourceName, n, type, how, damage) {
  const verb = how === 'hand' ? 'return' : 'sacrifice';
  return { effects: [{ kind: 'b148A-sac-unless', yn: 'sacUnlessYes', cards: 'sacUnlessCards', amount: n, filter: type, how, damage }],
    requirements: [{ kind: 'yes-no', bind: 'sacUnlessYes', label: `${verb} ${n} ${type}${n > 1 ? 's' : ''} instead of sacrificing ${sourceName || 'this permanent'}?` },
      { kind: 'card-selection', bind: 'sacUnlessCards', scope: 'you', filter: type, amount: n, notSource: true, label: `${type}s to ${verb}` }] };
}

/** Whole text (compileEffectText hook): "gets +1/+0 for each X until end of turn" read as "gets +1/+0 until end of turn for each X". */
export function wholeB148A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  if ((m = s.match(/^((?:if [^,]+, )?(?:this creature|it|target creature|target creature you control) gets [+-]\d+\/[+-]\d+) for each ([^,.]+?) (until end of turn)\.?$/i))) {
    const r = compileFn(`${m[1]} ${m[3]} for each ${m[2]}.`, { sourceName });
    return ok(r) ? r : null;
  }
  // --- Fulgent Distraction: tap the two chosen creatures, then unattach every Equipment from them
  if (/^choose two target creatures\. tap those creatures, then unattach all equipment from them\.?$/i.test(s)) {
    const r = compileFn('Tap two target creatures.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap-many' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b148A-unattach-many', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Cocoon: "Remove a pupa counter from this Aura. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying."
  if (/^remove a pupa counter from this aura\. if you can't, sacrifice it, put a \+1\/\+1 counter on enchanted creature, and that creature gains flying\.?$/i.test(s))
    return { effects: [{ kind: 'b148A-cocoon' }], requirements: [], unsupported: [], supported: true };
  return null;
}

const combatantsOf = (game, srcId) => {
  const ids = new Set();
  for (const b of Object.values(game.combatState?.blocks || {})) for (const a of (b.assignments || [])) {
    if (a.attackerId === srcId) ids.add(a.blockerId);
    if (a.blockerId === srcId) ids.add(a.attackerId);
  }
  return [...ids].filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
};

export function applyB148A(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b148A-combatants') {
    const ids = combatantsOf(game, bindings.sourceId);
    if (!ids.length) { notes.push('No creature is blocking or blocked by it.'); return true; }
    if (effect.op === 'destroy') {
      bindings.__b148Aids = ids;
      run([{ kind: 'destroy-many', bind: '__b148Aids', ...(effect.noRegen ? { noRegen: true } : {}) }]);   // b175C: Abu Ja'far "They can't be regenerated."
    } else {
      for (const id of ids) { bindings.__b148Aone = id; run([{ kind: 'counter', bind: '__b148Aone', counter: effect.counter, amount: 1 }]); }
      notes.push(`${ids.length} creature${ids.length === 1 ? ' gets' : 's get'} a ${effect.counter} counter.`);
    }
    return true;
  }
  if (effect.kind === 'b148A-attackers-shear') {
    const ids = (game.combatState?.attackers || []).map(a => a.instanceId).filter(id => {
      const h = locateCardInGame(game, id);
      return h && h.zone === 'battlefield' && cardHasKeyword(h.card, definitionFor(game, h.card), 'Flying', game);
    });
    for (const id of ids) {
      bindings.__b148Aone = id;
      run([{ kind: 'grant-keyword', bind: '__b148Aone', keyword: 'flying', enabled: false, expires: 'cleanup' }, { kind: 'pump', bind: '__b148Aone', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]);
    }
    notes.push(`${ids.length} attacking creature${ids.length === 1 ? '' : 's'} with flying get${ids.length === 1 ? 's' : ''} ${effect.power}/${effect.toughness} and lose flying.`);
    return true;
  }
  if (effect.kind === 'b148A-player-life') {
    const pid = bindings.eventPlayer;
    const p = (game.players || []).find(x => x.playerId === pid);
    const has = p && (p.deck.battlefield || []).some(c => (c.controllerId || p.playerId) === pid && cardMatchesFilter(game, c, effect.subject));
    if (!has) { notes.push(`That player controls no ${effect.subject}.`); return true; }
    run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: 1, forPlayerBind: 'eventPlayer' }]);
    return true;
  }
  if (effect.kind === 'b148A-unattach-many') {
    for (const id of [].concat(bindings[effect.bind] || [])) { bindings.__b148Aone = id; run([{ kind: 'b127A-unattach', bind: '__b148Aone' }]); }
    return true;
  }
  if (effect.kind === 'b148A-cocoon') {
    const h = locateCardInGame(game, bindings.sourceId);
    if (!h || h.zone !== 'battlefield') return true;
    if (Number(h.card.counters?.pupa || 0) > 0) { run([{ kind: 'remove-counter', bind: 'sourceId', counter: 'pupa', amount: 1 }]); return true; }
    const host = h.card.attachedTo;
    moveCard(game, h.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
    if (host && locateCardInGame(game, host)?.zone === 'battlefield') {
      bindings.__b148Ahost = host;
      run([{ kind: 'counter', bind: '__b148Ahost', counter: '+1/+1', amount: 1 }, { kind: 'grant-keyword', bind: '__b148Ahost', keyword: 'flying', enabled: true, expires: 'permanent' }]);
    }
    return true;
  }
  if (effect.kind === 'b148A-life-leader-control') {
    const ps = (game.players || []).filter(p => !p.eliminated && !p.hasLost);
    const top = Math.max(...ps.map(p => Number(p.life)));
    const leaders = ps.filter(p => Number(p.life) === top);
    if (leaders.length !== 1 || ps.length < 2) { notes.push('No player has more life than each other player.'); return true; }
    const h = locateCardInGame(game, bindings.sourceId);
    if (!h || h.zone !== 'battlefield' || (h.card.controllerId || h.player?.playerId) === leaders[0].playerId) return true;
    bindings.__b148Aleader = leaders[0].playerId;
    run([{ kind: 'b101-give-control', playerBind: '__b148Aleader' }]);
    return true;
  }
  if (effect.kind === 'b148A-quiet-damage') {
    const h = locateCardInGame(game, bindings.sourceId);
    if (!h || h.zone !== 'battlefield') return true;
    if (h.card.attackedTurn === game.turnNumber || h.card.controlSinceTurn === game.turnNumber) { notes.push('It attacked or came under your control this turn: no damage.'); return true; }
    run([{ kind: 'damage', amount: effect.amount, toController: true, sourceName: effect.sourceName }]);
    return true;
  }
  if (effect.kind === 'b148A-animate-if') {
    const h = locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'battlefield' || !new RegExp(`\\b${effect.type}\\b`).test(definitionFor(game, h.card)?.typeLine || '') && !cardMatchesFilter(game, h.card, effect.type.toLowerCase())) { notes.push(`That is not a ${effect.type}.`); return true; }
    run([effect.inner]);
    return true;
  }
  if (effect.kind === 'b148A-sac-unless') {
    const src = bindings.sourceId;
    let done = false;
    if (bindings[effect.yn] === true) {
      const ids = [...new Set([].concat(bindings[effect.cards] || []))];
      const legal = ids.filter(id => {
        const h = locateCardInGame(game, id);
        return h && h.zone === 'battlefield' && id !== src && (h.card.controllerId || h.player?.playerId) === controllerId && cardMatchesFilter(game, h.card, effect.filter);
      });
      if (legal.length >= effect.amount) {
        for (const id of legal.slice(0, effect.amount)) moveCard(game, id, effect.how, effect.how === 'graveyard' ? { moveReason: 'sacrifice', onEvent: emit } : { onEvent: emit });
        notes.push(`${effect.amount} ${effect.filter}${effect.amount > 1 ? 's are' : ' is'} ${effect.how === 'hand' ? 'returned to hand' : 'sacrificed'} instead.`);
        done = true;
      }
    }
    if (!done) {
      const h = src && locateCardInGame(game, src);
      if (h && h.zone === 'battlefield') { moveCard(game, src, 'graveyard', { moveReason: 'sacrifice', onEvent: emit }); notes.push('It is sacrificed.'); }
      if (effect.damage) run([{ kind: 'damage', amount: effect.damage, toController: true, sourceName: h ? (definitionFor(game, h.card)?.name || 'It') : 'It' }]);
    }
    return true;
  }
  return false;
}
