// Phase 14 batch 44 (agent C): popular by-hand cards. All code here; effects.js has only hook lines.
//  - Amnesia ("Target player reveals their hand and discards all nonland cards.") and Persecute (the chosen colour)
//  - Cease-Fire ("Target player can't cast creature spells this turn.", then "Draw a card.")
//  - Nature's Cloak ("Green creatures you control gain forestwalk until end of turn.")
//  - Dong Zhou ("target creature an opponent controls deals damage equal to its power to that player")
//  - Wicker Warcrawler ("put a -1/-1 counter on it at end of combat")
//  - Mark of Eviction (return enchanted creature and all Auras attached to it)
//  - Samite Elder (creatures you control gain protection from each of that permanent's colors)
//  - Tower of Coireall (can't be blocked by Walls), Dawnglow Infusion (X life per colour spent), Snarl Song (converge tokens), Daghatar (move a +1/+1 counter)
//  - Monstrous Step (up to one other target creature must block it)
//  - Graft Surgeon (put its counters on up to one target creature you control)
//  - Doctor Jane Foster ("If you gained life this turn, return that card to the battlefield instead.")
import { definitionFor, locateCardInGame } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const COLW = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const COLN = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const cap = t => t[0].toUpperCase() + t.slice(1);
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });

export function wholeB144C(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  if (!compileFn) return null;
  // Amnesia: the whole hand is revealed, then every nonland card in it is discarded.
  if (/^target player reveals their hand and discards all nonland cards\.?$/i.test(s)) {
    const r = compileFn('Target player discards their hand.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'player' || r.effects.length !== 1) return null;
    return done([{ kind: 'b144C-discard-hand-filter', bind: r.requirements[0].bind, mode: 'nonland' }], r.requirements);
  }
  // Persecute: choose a colour, then that player discards every card of that colour from their hand.
  if (/^choose a colou?r\. target player reveals their hand and discards all cards of that colou?r\.?$/i.test(s)) {
    const r = compileFn('Target player discards their hand.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'player' || r.effects.length !== 1) return null;
    return done([{ kind: 'b144C-discard-hand-filter', bind: r.requirements[0].bind, mode: 'color', colorBind: 'b144Ccolor' }],
      [{ kind: 'color', bind: 'b144Ccolor', includeColorless: false, label: 'Choose a color' }, ...r.requirements]);
  }
  // Cease-Fire: only creature spells are locked (casting.js reads onlyCreature); then the rest of the text.
  if ((m = s.match(/^target player can'?t cast creature spells this turn\.(?: (draw a card\.?))?$/i))) {
    const r = compileFn('Target player can\'t cast spells this turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b112-no-spells' || r.requirements.length !== 1) return null;
    const tail = m[1] ? compileFn('Draw a card.', { sourceName }) : null;
    if (m[1] && (!ok(tail) || tail.requirements.length)) return null;
    return done([{ kind: 'b144C-no-creature-spells', bind: r.effects[0].bind }, ...(tail ? tail.effects : [])], r.requirements);
  }
  // Nature's Cloak: a colour word before "creatures you control" is a colour filter.
  if ((m = s.match(/^(white|blue|black|red|green) creatures you control gain ([a-z]+walk) until end of turn\.?$/i))) {
    const r = compileFn(`Creatures you control gain ${m[2]} until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword-each' || r.effects[0].scope !== 'you' || r.effects[0].filter !== 'creature') return null;
    return done([{ ...r.effects[0], filter: `creature|color:${COLW[m[1].toLowerCase()]}` }]);
  }
  // Dong Zhou: the creature deals damage equal to its power to ITS controller.
  if ((m = s.match(/^target creature an opponent controls deals damage equal to its power to that player\.?$/i))) {
    const r = compileFn('Tap target creature an opponent controls.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b144C-creature-hits-controller', bind: r.requirements[0].bind }], r.requirements);
  }
  // Wicker Warcrawler: the counter goes on it when combat ends (nothing happens if it is gone).
  if (/^put a -1\/-1 counter on (?:this creature|it) at end of combat\.?$/i.test(s))
    return done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'counter', bind: 'sourceId', counter: '-1/-1', amount: 1, soft: true }], requirements: [] }]);
  // Mark of Eviction: the Aura's own upkeep trigger returns the creature and every Aura on it (this one included).
  if (/^return enchanted creature and all auras attached to that creature to their owners'? hands\.?$/i.test(s))
    return done([{ kind: 'b144C-bounce-with-auras', bind: '__attached' }]);
  // Samite Elder: the colours of the chosen permanent, each a protection for every creature you control.
  if (/^choose target permanent you control\. creatures you control gain protection from each of that permanent'?s colou?rs until end of turn\.?$/i.test(s)) {
    const r = compileFn('Tap target permanent you control.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b144C-protection-from-colors-of', bind: r.requirements[0].bind }], r.requirements);
  }
  // Doctor Jane Foster: the same card goes to the battlefield instead of the hand when you gained life this turn.
  if ((m = s.match(/^(return target [^.]+? card [^.]*? from your graveyard to your hand)\. if you gained life this turn, return that card to the battlefield instead\.?$/i))) {
    const a = compileFn(`${cap(m[1])}.`, { sourceName }), b = compileFn(`${cap(m[1]).replace(/ to your hand$/, ' to the battlefield')}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || b.effects[0].kind !== 'return-from-graveyard'
      || a.effects[0].to !== 'hand' || b.effects[0].to !== 'battlefield' || a.requirements.length !== 1 || a.effects[0].bind !== b.effects[0].bind
      || JSON.stringify(a.requirements) !== JSON.stringify(b.requirements)) return null;
    return done([{ kind: 'condition', test: 'gained-life', min: 1, negate: true, skip: 1 }, a.effects[0], { kind: 'condition', test: 'gained-life', min: 1, skip: 1 }, b.effects[0]], a.requirements);
  }
  // Tower of Coireall: the Wall restriction rules.js already reads (effects-b137B.js).
  if (/^target creature can'?t be blocked by walls this turn\.?$/i.test(s)) {
    const r = compileFn('Tap target creature.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== 'target creature') return null;
    return done([{ kind: 'combat-restriction', bind: r.requirements[0].bind, restriction: 'b137B-not-blocked-by:Wall', expires: 'cleanup' }], r.requirements);
  }
  // Dawnglow Infusion: each colour is its own condition, both may hold.
  if ((m = s.match(/^you gain x life if \{([WUBRG])\} was spent to cast this spell and x life if \{([WUBRG])\} was spent to cast this spell\.?$/i)) && m[1].toUpperCase() !== m[2].toUpperCase()) {
    const a = compileFn(`You gain X life if {${m[1].toUpperCase()}} was spent to cast this spell.`, { sourceName }), b = compileFn(`You gain X life if {${m[2].toUpperCase()}} was spent to cast this spell.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || b.effects.length !== 2 || a.effects[0].test !== 'b49-color-spent' || b.effects[0].test !== 'b49-color-spent' || JSON.stringify(a.requirements) !== JSON.stringify(b.requirements)) return null;
    return done([...a.effects, ...b.effects], a.requirements);
  }
  // Snarl Song: tokens, X +1/+1 counters on EACH of them and X life (X = colours of mana spent).
  if ((m = s.match(/^(?:converge \u2014 )?(create (?:one|two|three|four|a|an|\d+) [^.]+? tokens?)\. put x \+1\/\+1 counters on each of them and you gain x life, where x is the number of colou?rs of mana spent to cast this spell\.?$/i))) {
    const a = compileFn(`${cap(m[1])}.`, { sourceName }), b = compileFn('You gain X life, where X is the number of colors of mana spent to cast this spell.', { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || b.effects.length !== 2 || b.effects[0].kind !== 'set-x' || b.effects[1].kind !== 'life') return null;
    return done([a.effects[0], b.effects[0], { kind: 'b144C-counters-on-created', counter: '+1/+1', amount: 'X' }, b.effects[1]]);
  }
  // Daghatar the Adamant: one +1/+1 counter from the first target creature to the second.
  if (/^move a \+1\/\+1 counter from target creature onto a second target creature\.?$/i.test(s))
    return done([{ kind: 'b144C-move-counter', fromBind: 'target0', bind: 'target1', counter: '+1/+1' }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'a second target creature', excludeBind: 'target0' }]);
  // Monstrous Step: the pump, then up to one OTHER target creature must block that creature this turn if able.
  if ((m = s.match(/^(target creature gets [+-]\d+\/[+-]\d+ until end of turn)\. up to one other target creature blocks it this turn if able\.?$/i))) {
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1 || r.requirements[0].bind !== r.effects[0].bind) return null;
    const first = r.requirements[0].bind;
    return done([r.effects[0], { kind: 'b144C-force-block', blockerBind: 'target1', attackerBind: first }],
      [...r.requirements, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'up to one other target creature', optional: true, excludeBind: first }]);
  }
  // Graft Surgeon: the same "put its counters on target creature you control", but the target is optional.
  if (/^put its counters on up to one target creature you control\.?$/i.test(s)) {
    const r = compileFn('Put its counters on target creature you control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counters-from-event' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ ...r.effects[0], optionalTarget: true }], [{ ...r.requirements[0], optional: true }]);
  }
  return null;
}

const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const holderOf = (game, id) => (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === id));

export function applyB144C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  switch (effect.kind) {
    case 'b144C-discard-hand-filter': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.bind]);
      if (!p) return true;
      const col = effect.mode === 'color' ? bindings[effect.colorBind] : null;
      if (effect.mode === 'color' && !col) { notes.push('No colour was chosen.'); return true; }
      const hit = c => effect.mode === 'nonland' ? !/\bLand\b/.test(typeOf(game, c)) : (definitionFor(game, c)?.colors || []).includes(col);
      const gone = p.deck.hand.filter(hit);
      for (const c of gone) {
        p.deck.hand.splice(p.deck.hand.indexOf(c), 1);
        bindings.discardedCards = [...(bindings.discardedCards || []), c.instanceId];
        c.zone = 'graveyard';
        p.deck.graveyard.push(c);
        emit({ type: 'discard', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: typeOf(game, c) });
      }
      bindings.discardedThisWay = Number(bindings.discardedThisWay || 0) + gone.length;
      notes.push(`${p.displayName} reveals their hand and discards ${gone.length} card${gone.length === 1 ? '' : 's'}.`);
      return true;
    }
    case 'b144C-no-creature-spells': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.bind]);
      if (!p) return true;
      game.castLocks = [...(game.castLocks || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerIds: [p.playerId], noncreature: false, onlyCreature: true, source: 'An effect' }];
      notes.push(`${p.displayName} can't cast creature spells this turn.`);
      return true;
    }
    case 'b144C-creature-hits-controller': {
      const id = bindings[effect.bind], holder = holderOf(game, id);
      if (!holder) { notes.push('The creature is no longer on the battlefield.'); return true; }
      bindings.__b144Cplayer = holder.playerId;
      notes.push(...applyFx([{ kind: 'damage-from-selected-creature', sourceBind: effect.bind, targetBind: '__b144Cplayer' }]));
      return true;
    }
    case 'b144C-bounce-with-auras': {
      const hostId = bindings[effect.bind] || locateCardInGame(game, bindings.sourceId)?.card?.attachedTo;
      const host = hostId && locateCardInGame(game, hostId);
      if (!host || host.zone !== 'battlefield') { notes.push('The enchanted creature is no longer on the battlefield.'); return true; }
      const auras = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === hostId && /\bAura\b/.test(typeOf(game, c))));
      for (const a of auras) { bindings.__b144Cone = a.instanceId; applyFx([{ kind: 'bounce', bind: '__b144Cone' }]); }
      bindings.__b144Cone = hostId; applyFx([{ kind: 'bounce', bind: '__b144Cone' }]);
      notes.push(`The creature and ${auras.length} Aura${auras.length === 1 ? '' : 's'} on it return to their owners' hands.`);
      return true;
    }
    case 'b144C-protection-from-colors-of': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The chosen permanent is no longer on the battlefield.'); return true; }
      const cols = (definitionFor(game, hit.card)?.colors || []).filter(c => COLN[c]);
      for (const c of cols) applyFx([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword: `protection from ${COLN[c]}`, expires: 'cleanup' }]);
      if (!cols.length) notes.push('The chosen permanent is colorless: nothing happens.');
      return true;
    }
    case 'b144C-counters-on-created': {
      const ids = [...(bindings.lastCreated || [])];
      const n = Math.max(0, Number(effect.amount === 'X' ? bindings.X : effect.amount) || 0);
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || !n) continue;
        hit.card.counters = hit.card.counters || {};
        hit.card.counters[effect.counter] = Number(hit.card.counters[effect.counter] || 0) + n;
        emit({ type: 'counter-added', sourceId: id, controllerId: hit.card.controllerId, counter: effect.counter, amount: n });
      }
      notes.push(`${n} ${effect.counter} counter${n === 1 ? '' : 's'} on each of ${ids.length} token${ids.length === 1 ? '' : 's'}.`);
      return true;
    }
    case 'b144C-move-counter': {
      const from = locateCardInGame(game, bindings[effect.fromBind]), to = locateCardInGame(game, bindings[effect.bind]);
      if (!from || !to || from.zone !== 'battlefield' || to.zone !== 'battlefield' || from.card.instanceId === to.card.instanceId || !(Number(from.card.counters?.[effect.counter] || 0) > 0)) { notes.push('No counter is moved.'); return true; }
      from.card.counters[effect.counter] -= 1;
      if (!from.card.counters[effect.counter]) delete from.card.counters[effect.counter];
      to.card.counters = to.card.counters || {};
      to.card.counters[effect.counter] = Number(to.card.counters[effect.counter] || 0) + 1;
      emit({ type: 'counter-added', sourceId: to.card.instanceId, controllerId: to.card.controllerId, counter: effect.counter, amount: 1 });
      notes.push(`A ${effect.counter} counter moves from ${definitionFor(game, from.card)?.name} to ${definitionFor(game, to.card)?.name}.`);
      return true;
    }
    case 'b144C-force-block': {
      const hit = locateCardInGame(game, bindings[effect.blockerBind]);
      if (!bindings[effect.blockerBind]) { notes.push('No creature was chosen to block.'); return true; }
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature that must block is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'forced-block', attackerId: bindings[effect.attackerBind], expires: 'cleanup' }];
      notes.push(`${nm(hit.card)} must block the chosen creature this turn if able.`);
      return true;
    }
    default: return false;
  }
}
