// Phase 14 batch 92 (agent B: sixth pass, popular by-hand cards). All code here; other files only have hook lines.
//  - Gilded Drake, Ink-Eyes, Angel of Destiny, Lux Artillery, Vexing Puzzlebox, Ghost Vacuum, Ancient Bronze Dragon,
//    The Lord of Pain, Lae'zel's Acrobatics, Mirri (Weatherlight Duelist)
// Every wording belongs to the named card only.
import { definitionFor, locateCardInGame, moveCard, changeControl, exiledWith } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nm = (game, c) => definitionFor(game, c)?.name || 'The card';
const ctrl = h => h.card.controllerId || h.player.playerId;
const RETURN_LINE = "return those cards to the battlefield under their owner's control at the beginning of the next end step.";

/** Whole-text reader: returns a compiled result or null. */
export function wholeB202B(text, sourceName) {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!l) return null;
  const is = name => String(sourceName || '') === name;

  if (is('Gilded Drake') && l === "exchange control of this creature and up to one target creature an opponent controls. if you don't or can't make an exchange, sacrifice this creature. this ability still resolves if its target becomes illegal")
    return done([{ kind: 'b202B-drake', bind: 'drakeB202B' }], [{ kind: 'target', bind: 'drakeB202B', scope: 'target creature an opponent controls', label: 'up to one target creature an opponent controls', optional: true }]);

  if (is('Ink-Eyes, Servant of Oni') && l === "you may put target creature card from that player's graveyard onto the battlefield under your control")
    return done([{ kind: 'b202B-ink', bind: 'graveB202B' }], [{ kind: 'graveyard-target', bind: 'graveB202B', scope: "target creature card from defending player's graveyard", label: "creature card in that player's graveyard", optional: true }]);

  if (is('Angel of Destiny') && l === 'you and that player each gain that much life')
    return done([{ kind: 'b202B-both-gain' }]);
  if (is('Angel of Destiny') && l === 'if you have at least 15 life more than your starting life total, each player this creature attacked this turn loses the game')
    return done([{ kind: 'condition', test: 'b113-life', op: 'ge', n: 15, plusStart: true, iv: true, skip: 1 }, { kind: 'b202B-attacked-lose' }]);

  if (is('Lux Artillery') && /^it gains sunburst$/.test(l))
    return done([{ kind: 'b202B-sunburst' }]);
  if (is('Lux Artillery') && l === 'if there are thirty or more counters among artifacts and creatures you control, this artifact deals 10 damage to each opponent')
    return done([{ kind: 'condition', test: 'b202B-counters', n: 30, iv: true, skip: 1 }, { kind: 'damage-each', amount: 10, creatures: null, players: 'opponents', sourceName }]);

  if (is('Vexing Puzzlebox') && l === 'put a number of charge counters on this artifact equal to the result')
    return done([{ kind: 'counter', bind: 'sourceId', counter: 'charge', amount: { kind: 'binding', bind: 'eventAmount' } }]);

  if (is('Ghost Vacuum') && l === 'put each creature card exiled with this artifact onto the battlefield under your control with a flying counter on it. each of them is a 1/1 spirit in addition to its other types. activate only as a sorcery')
    return done([{ kind: 'b202B-vacuum' }]);

  if (is('Ancient Bronze Dragon') && l === 'roll a d20. when you do, put x +1/+1 counters on each of up to two target creatures, where x is the result')
    return done([{ kind: 'roll-die', sides: 20 }, { kind: 'b202B-bronze', bind: 'multiB202B' }], [{ kind: 'multi-target', bind: 'multiB202B', scope: 'target creatures', min: 0, max: 2, label: 'Choose up to 2 creatures' }]);

  if (is('The Lord of Pain') && l === "choose another target player. the lord of pain deals damage equal to that spell's mana value to the chosen player")
    return done([{ kind: 'damage', bind: 'painB202B', amount: { kind: 'binding', bind: 'eventManaValue' }, sourceName }], [{ kind: 'player', bind: 'painB202B', scope: 'player', label: 'another target player (not the caster)', excludeBind: 'eventPlayer' }]);

  if (is("Lae'zel's Acrobatics") && l === `exile all nontoken creatures you control, then roll a d20.¦1-9¦${RETURN_LINE}¦10-20¦return those cards to the battlefield under their owner's control, then exile them again. ${RETURN_LINE.replace(/\.$/, '')}`.replace(/\.$/, ''))
    return done([{ kind: 'b202B-acrobatics' }]);

  if (is('Mirri, Weatherlight Duelist') && l === "each opponent can't block with more than one creature this combat")
    return done([{ kind: 'b202B-one-blocker' }]);

  return null;
}

/** "if there are thirty or more counters among artifacts and creatures you control" */
export function conditionHoldsB202B(game, controllerId, effect) {
  if (effect.test !== 'b202B-counters') return undefined;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  let n = 0;
  for (const c of me?.deck?.battlefield || []) {
    if (c.phasedOut || !/\b(?:Artifact|Creature)\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0])) continue;
    for (const v of Object.values(c.counters || {})) n += Math.max(0, Number(v) || 0);
  }
  return n >= effect.n;
}

/** Remember which players a creature was declared attacking this turn (Angel of Destiny). */
export function noteAttackB202B(game, card, defenderId) {
  const old = card.attackedB202B?.turn === game.turnNumber ? card.attackedB202B.ids : [];
  card.attackedB202B = { turn: game.turnNumber, ids: [...new Set([...old, defenderId])] };
}

export function applyB202B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b202B-drake': {
      const self = onField(game, bindings.sourceId), other = onField(game, [].concat(bindings[effect.bind] || [])[0]);
      if (self && other && ctrl(other) !== controllerId && ctrl(other) !== ctrl(self)) {
        const a = ctrl(self), b = ctrl(other), otherId = other.card.instanceId;
        changeControl(game, bindings.sourceId, b, { bindings }); changeControl(game, otherId, a, { bindings });
        notes.push('Control of the two creatures is exchanged.');
      } else if (self && ctrl(self) === controllerId) {
        notes.push('No exchange was made.');
        applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]);
      } else notes.push('No exchange was made.');
      return true;
    }
    case 'b202B-ink': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      // "that player's graveyard": the player dealt the damage
      if (!hit || hit.zone !== 'graveyard' || hit.player.playerId !== bindings.eventPlayer) { notes.push('No creature card from that player’s graveyard was chosen.'); return true; }
      applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield', tapped: false }]);
      return true;
    }
    case 'b202B-both-gain': {
      const amount = Number(bindings.eventAmount || 0);
      if (amount <= 0) return true;
      applyFx([{ kind: 'life', scope: 'you', amount, deltaSign: 1 }]);
      if (bindings.eventPlayer) { bindings.__b202Bp = bindings.eventPlayer; applyFx([{ kind: 'life', scope: 'you', amount, deltaSign: 1, bind: '__b202Bp' }]); delete bindings.__b202Bp; }
      return true;
    }
    case 'b202B-attacked-lose': {
      const card = locateCardInGame(game, bindings.sourceId)?.card;
      const ids = card?.attackedB202B?.turn === game.turnNumber ? card.attackedB202B.ids : [];
      if (!ids.length) { notes.push('It attacked no player this turn.'); return true; }
      for (const id of ids) { bindings.__b202Bp = id; if ((game.players || []).some(p => p.playerId === id && !p.eliminated)) applyFx([{ kind: 'game-result', forPlayerBind: '__b202Bp' }]); }
      delete bindings.__b202Bp;
      return true;
    }
    case 'b202B-sunburst': {
      const spell = (game.stack || []).find(x => x.card?.instanceId === bindings.eventCard);
      if (!spell) { notes.push('That spell is no longer on the stack.'); return true; }
      spell.sunburstB202B = true;
      notes.push(`${nm(game, spell.card)} gains sunburst.`);
      return true;
    }
    case 'b202B-vacuum': {
      const ids = exiledWith(game, bindings.sourceId).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('//')[0].split('\u2014')[0])).map(c => c.instanceId);
      applyFx([{ kind: 'linked-move', select: 'all', filter: 'creature', to: 'battlefield', tapped: false, owner: false, counter: 'flying' }]);
      for (const id of ids) {
        if (!onField(game, id)) continue;
        bindings.__b202Bc = id;
        applyFx([{ kind: 'animate', bind: '__b202Bc', power: '1', toughness: '1', addTypes: ['Creature'], subtypes: ['Spirit'], keywords: [], colors: null, expires: null }]);
      }
      delete bindings.__b202Bc;
      return true;
    }
    case 'b202B-bronze': {
      const n = Number(bindings.dieResult || 0);
      for (const id of [].concat(bindings[effect.bind] || []).filter(Boolean)) {
        if (!onField(game, id)) continue;
        bindings.__b202Bc = id;
        applyFx([{ kind: 'counter', bind: '__b202Bc', counter: '+1/+1', amount: n }]);
      }
      delete bindings.__b202Bc;
      return true;
    }
    case 'b202B-acrobatics': {
      const ids = (me?.deck?.battlefield || []).filter(c => !c.token && !c.phasedOut && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0])).map(c => c.instanceId);
      const exile = id => { if (onField(game, id)) moveCard(game, id, 'exile', { onEvent: emit }); };
      ids.forEach(exile);
      notes.push(`${ids.length} nontoken creature${ids.length === 1 ? ' is' : 's are'} exiled.`);
      applyFx([{ kind: 'roll-die', sides: 20 }]);
      if (Number(bindings.dieResult) >= 10) {
        returnExiled(game, ids, notes, emit);
        ids.forEach(exile);
        notes.push('Those cards are exiled again.');
      }
      const held = ids.filter(id => locateCardInGame(game, id)?.zone === 'exile');
      if (held.length) applyFx([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: !['end-step', 'cleanup'].includes(game.phase) }, effects: [{ kind: 'b202B-return', ids: held }] }]);
      return true;
    }
    case 'b202B-return': returnExiled(game, effect.ids || [], notes, emit); return true;
    case 'b202B-one-blocker':
      if (game.combatState) game.combatState.oneBlockerB202B = controllerId;
      notes.push('Each opponent can block with only one creature this combat.');
      return true;
    default: return false;
  }
}

function returnExiled(game, ids, notes, emit) {
  for (const id of ids) {
    const h = locateCardInGame(game, id);
    if (!h || h.zone !== 'exile') continue;
    moveCard(game, id, 'battlefield', { controllerId: h.card.ownerId || h.player.playerId, onEvent: emit });
    notes.push(`${nm(game, h.card)} returns to the battlefield.`);
  }
}

/** "Each opponent can't block with more than one creature this combat." (Mirri) */
export function blockLimitB202B(game, defender, assignments) {
  const by = game.combatState?.oneBlockerB202B;
  if (!by || by === defender.playerId) return false;
  return new Set((assignments || []).map(a => a.blockerId)).size > 1;
}

/** "As long as Mirri is tapped, no more than one creature can attack you each combat." */
export function attackLimitedB202B(game, defender) {
  return (defender.deck?.battlefield || []).some(c => c.tapped && !c.phasedOut && /(?:^|\n)As long as [^\n,]+ is tapped, no more than one creature can attack you each combat\./.test(String(definitionFor(game, c)?.oracleText || '')));
}
