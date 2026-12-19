// Phase 14 batch 36 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - "Prevent all damage that creatures would deal to players this turn." (Chameleon Blur)
//  - "Exile all cards from target player's hand and graveyard." (Identity Crisis)
//  - "SELF deals X damage to each creature with horsemanship and each player." (Borrowing the East Wind)
//  - "Target creature gets -X/-X until end of turn, where X is 7 minus the number of cards in that creature's controller's hand." (Flunk)
//  - "Citizens you control get an additional +1/+1 and gain vigilance until end of turn." (Take to the Streets): a plain pump after the first sentence.
//  - "Target opponent reveals their hand. You draw a card for each Forest and green card in it." (Withering Gaze)
//  - "Each player reveals the top card of their library. If all cards revealed this way are creature cards, put those cards onto the
//    battlefield under their owners' control." (Game Preserve)
//  - "Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to
//    that number can't block this turn." (Rumbling Ruin)
//  - "Each player returns each creature card from their graveyard to the battlefield with an additional -1/-1 counter on it." (Pyrrhic Revival)
//  - "Counter it." in a "Whenever a player casts …" trigger (Presence of the Master): the spell that was cast.
//  - "that creature gets -X/-0 until end of turn, where X is half the creature's power, rounded down" (Catacomb Dragon); the trigger's
//    "becomes blocked by a nonartifact, non-Dragon creature" filter is checked in triggers.js.
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
/** Hammer of Bogardan: "… deals 3 damage to any target. {2}{R}{R}{R}: Return this card from your graveyard to your hand. Activate only during your upkeep."
 *  The graveyard ability is its own activated ability (legal.js abilityZone, activationRules "during your upkeep"); the spell's own text ends before it. */
export function stripGraveyardReturnB146A(raw) {
  return String(raw || '').replace(/(?<=\.) (?:\{[^}]+\})+: Return this card from your graveyard to your hand\. Activate only during your upkeep\.\s*$/, '');
}

const alive = game => (game.players || []).filter(p => !p.eliminated);
const typeLineOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');

export const QUICK_B146A = /^(?:prevent all damage that creatures would deal to players this turn|exile all cards from target player's hand and graveyard|[A-Z][\w',-]+(?: [A-Za-z',-]+)* deals X damage to each creature with horsemanship and each player|target creature gets -X\/-X until end of turn, where X is 7 minus the number of cards in that creature's controller's hand|[A-Za-z]+ you control get an additional [+-]\d+\/[+-]\d+ and gain [a-z ]+ until end of turn|counter it|if that spell was kicked, (?:this creature|[A-Z][\w',-]+(?: [A-Za-z',-]+)*) gets \+1\/\+1 and gains menace until end of turn|it deals damage to any target equal to the number of [+\-\d\/]+ counters removed as a cost|that creature gets -X\/-0 until end of turn, where X is half the creature's power, rounded down|each player returns each creature card from their graveyard to the battlefield with an additional -1\/-1 counter on it)$/i;

export function compileB146A(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Chameleon Blur
  if (/^prevent all damage that creatures would deal to players this turn$/i.test(t))
    return { effects: [{ kind: 'b146A-shield', mode: 'creatures-to-players' }], requirements: [] };
  // Identity Crisis
  if (/^exile all cards from target player's hand and graveyard$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b146A-exile-hand-graveyard', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'Target player' }] };
  }
  // Borrowing the East Wind: X is the X it was cast with.
  if ((m = t.match(/^(.+?) deals X damage to each creature with horsemanship and each player$/i)) && selfSubject(m[1], sourceName))
    return { effects: [{ kind: 'damage-each', amount: 'X', filter: 'creature|keyword:horsemanship', creatures: 'all', players: 'all', sourceName }], requirements: [] };
  // Flunk
  if (/^target creature gets -X\/-X until end of turn, where X is 7 minus the number of cards in that creature's controller's hand$/i.test(t)) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b146A-set-x', mode: 'seven-minus-hand', bind }, { kind: 'pump', bind, power: '-X', toughness: '-X', expires: 'cleanup' }],
      requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'Target creature' }] };
  }
  // Take to the Streets: "get an additional +1/+1" is a second, separate bonus: the same as "get +1/+1".
  if (compileFn && (m = t.match(/^([A-Za-z]+ you control) get an additional ([+-]\d+\/[+-]\d+) and gain ([a-z ]+) until end of turn$/i))) {
    const r = compileFn(`${m[1]} get ${m[2]} and gain ${m[3]} until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'pump-each' || r.effects[1].kind !== 'grant-keyword-each') return null;
    return { effects: r.effects, requirements: [] };
  }
  // Presence of the Master: the only spell this can mean is the one that was just cast (the trigger's event).
  if (/^counter it$/i.test(t))
    return { effects: [{ kind: 'counter-event-spell' }], requirements: [] };
  // Catacomb Dragon: "that creature" is the blocker (the trigger's thatCard); X is worked out as the ability resolves.
  if (/^that creature gets -X\/-0 until end of turn, where X is half the creature's power, rounded down$/i.test(t))
    return { effects: [{ kind: 'b146A-half-power-shrink', bind: 'thatCard' }], requirements: [] };
  // Bloodstone Goblin: "Whenever you cast a spell, if that spell was kicked, this creature gets +1/+1 and gains menace until end of turn."
  // The spell is still on the stack when this resolves (b142C-spell-kicked reads it).
  if (compileFn && (m = t.match(/^if that spell was kicked, (this creature|.+?) gets \+1\/\+1 and gains menace until end of turn$/i)) && selfSubject(m[1], sourceName)) {
    const r = compileFn('This creature gets +1/+1 and gains menace until end of turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'pump' || r.effects[1].kind !== 'grant-keyword') return null;
    return { effects: [{ kind: 'condition', test: 'b142C-spell-kicked', skip: 2 }, ...r.effects], requirements: [] };
  }
  // Molten Hydra: the cost ("Remove all +1/+1 counters from this creature") sets the count; "It" is the creature itself.
  if (compileFn && (m = t.match(/^it deals damage to any target equal to the number of ([+\-\d\/]+) counters removed as a cost$/i))) {
    const r = compileFn(`This creature deals damage to any target equal to the number of ${m[1]} counters removed as a cost.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'damage') return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  // Pyrrhic Revival
  if (/^each player returns each creature card from their graveyard to the battlefield with an additional -1\/-1 counter on it$/i.test(t))
    return { effects: [{ kind: 'b146A-revive-counter', counter: '-1/-1' }], requirements: [] };
  return null;
}

// Only the permanent's own name (or "this spell") counts as the subject: a short name is the first word before a comma.
function selfSubject(subject, sourceName) {
  const s = String(subject || '').trim().toLowerCase(), full = String(sourceName || '').toLowerCase();
  if (/^this (?:spell|creature|artifact|sorcery|instant)$/.test(s)) return true;
  if (!s || !full) return false;
  return s === full || s === full.split(',')[0].trim();
}

/** Several sentences read as one: Withering Gaze, Game Preserve, Rumbling Ruin. */
export function compileSeqB146A(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || ''); let m;
  // Withering Gaze: needs the player the previous sentence made reveal their hand.
  if (/^you draw a card for each forest and green card in it$/i.test(a)) {
    const prev = parts[parts.length - 1], rev = (prev?.effects || []).find(e => e.kind === 'reveal-hand' && e.playerBind);
    if (!rev) return null;
    return { part: { effects: [{ kind: 'b146A-set-x', mode: 'forest-or-green-in-hand', playerBind: rev.playerBind }, { kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'b146Agaze' } }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  // Forget: "Target player discards two cards, then draws as many cards as they discarded this way." The target player draws as many as
  // they actually discarded (fewer if their hand was short). Read here, before the clause is split at "then".
  if (compileFn && (m = a.match(/^(target player discards (?:a|one|two|three|\d+) cards?), then draws as many cards as they discarded this way$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName }), d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'discard' || d.bind !== 'player0' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player') return null;
    return { part: { effects: [d, { kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'discardedThisWay' }, bind: d.bind }], requirements: r.requirements, unsupported: [] }, consumed: 1 };
  }
  // Wellspring: "Untap enchanted land. You gain control of that land until end of turn." ("that land" is the enchanted land just untapped)
  if (/^you gain control of that land until end of turn$/i.test(a)) {
    const prev = parts[parts.length - 1], last = (prev?.effects || [])[(prev?.effects || []).length - 1];
    if (!last || last.kind !== 'untap' || last.bind !== '__attached' || (prev.requirements || []).length) return null;
    return { part: { effects: [{ kind: 'gain-control', bind: '__attached', untilEndOfTurn: true }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  // Game Preserve
  if (/^each player reveals the top card of their library$/i.test(a) && /^if all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control$/i.test(b))
    return { part: { effects: [{ kind: 'b146A-reveal-top-all-creatures' }], requirements: [], unsupported: [] }, consumed: 2 };
  // Rumbling Ruin
  if (/^count the number of \+1\/\+1 counters on creatures you control$/i.test(a) && /^creatures your opponents control with power less than or equal to that number can't block this turn$/i.test(b))
    return { part: { effects: [{ kind: 'b146A-cant-block-by-counters' }], requirements: [], unsupported: [] }, consumed: 2 };
  return null;
}

/** Catacomb Dragon: "becomes blocked by a nonartifact, non-Dragon creature" (triggers.js asks this for the blocker). */
export function blockerFitsB146A(game, text, blockerId) {
  if (!/becomes blocked by a nonartifact, non-Dragon creature/i.test(String(text || ''))) return true;
  const hit = blockerId ? locateCardInGame(game, blockerId) : null;
  if (!hit) return true;   // a blocker that cannot be found is not judged (the audit's probe events use made-up ids)
  const tl = typeLineOf(game, hit.card);
  return !/\bArtifact\b/.test(tl) && !/\bDragon\b/.test(tl.split('—')[1] || '');
}

/** Does a damage shield made here cover this damage? (effects-b111.js shieldFitsB111) */
export function shieldFitsB146A(game, shield, targetId) {
  const lim = shield.b146A;
  if (!lim) return true;
  if (lim.toPlayers && !(game.players || []).some(p => p.playerId === targetId)) return false;
  return true;
}

const hasType = (game, c, word) => new RegExp(`\\b${word}\\b`).test(typeLineOf(game, c));

export function applyB146A(game, controllerId, effect, bindings, notes, emit) {
  switch (effect.kind) {
    case 'b146A-shield': {
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b118A: { fromAnyCreature: true }, b146A: { toPlayers: true } });
      notes.push('All damage that creatures would deal to players is prevented this turn.');
      return true;
    }
    case 'b146A-exile-hand-graveyard': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
      if (!p) { notes.push('That player is no longer in the game.'); return true; }
      const ids = [...(p.deck.hand || []), ...(p.deck.graveyard || [])].map(c => c.instanceId);
      let n = 0;
      for (const id of ids) { if (!locateCardInGame(game, id)) continue; moveCard(game, id, 'exile', { onEvent: emit }); n++; }
      notes.push(`${n} card${n === 1 ? '' : 's'} from ${p.displayName}'s hand and graveyard ${n === 1 ? 'is' : 'are'} exiled.`);
      return true;
    }
    case 'b146A-set-x': {
      if (effect.mode === 'seven-minus-hand') {
        // the creature's controller; a negative result counts as 0
        const hit = locateCardInGame(game, bindings[effect.bind]);
        if (!hit || hit.zone !== 'battlefield') { bindings.X = 0; return true; }
        const owner = (game.players || []).find(p => p.playerId === (hit.card.controllerId || hit.player?.playerId));
        bindings.X = Math.max(0, 7 - (owner?.deck?.hand?.length || 0));
        return true;
      }
      if (effect.mode === 'forest-or-green-in-hand') {
        const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
        const n = (p?.deck?.hand || []).filter(c => {
          const d = definitionFor(game, c), forest = /\bForest\b/.test(String(d?.typeLine || '').split('—')[1] || '');
          return forest || (d?.colors || []).some(x => /^(?:g|green)$/i.test(x));
        }).length;
        bindings.b146Agaze = n;
        notes.push(`${n} Forest or green card${n === 1 ? '' : 's'} in that hand.`);
        return true;
      }
      return false;
    }
    case 'b146A-reveal-top-all-creatures': {
      const tops = alive(game).map(p => ({ p, card: (p.deck.remainingLibrary || [])[0] })).filter(x => x.card);
      if (!tops.length) { notes.push('No cards were revealed.'); return true; }
      notes.push(`Revealed: ${tops.map(x => `${definitionFor(game, x.card)?.name || 'a card'} (${x.p.displayName})`).join(', ')}.`);
      if (!tops.every(x => hasType(game, x.card, 'Creature'))) { notes.push('Not all the revealed cards are creature cards.'); return true; }
      for (const { p, card } of tops) moveCard(game, card.instanceId, 'battlefield', { controllerId: p.playerId, onEvent: emit });
      notes.push('The revealed creature cards enter the battlefield under their owners\' control.');
      return true;
    }
    case 'b146A-cant-block-by-counters': {
      // counted as it resolves; the creatures it covers are fixed then
      const ctrl = (c, p) => c.controllerId || p.playerId;
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck.battlefield || []) if (ctrl(c, p) === controllerId && hasType(game, c, 'Creature')) n += Number(c.counters?.['+1/+1'] || 0);
      let k = 0;
      for (const p of alive(game)) {
        for (const c of p.deck.battlefield || []) {
          if (!hasType(game, c, 'Creature') || ctrl(c, p) === controllerId) continue;
          if (Number(effectivePower(c, definitionFor(game, c), game)) > n) continue;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }]; k++;
        }
      }
      notes.push(`${n} +1/+1 counter${n === 1 ? '' : 's'}: ${k} creature${k === 1 ? '' : 's'} can't block this turn.`);
      return true;
    }
    case 'b146A-revive-counter': {
      let n = 0;
      for (const p of alive(game)) {
        const ids = (p.deck.graveyard || []).filter(c => hasType(game, c, 'Creature')).map(c => c.instanceId);
        for (const id of ids) {
          moveCard(game, id, 'battlefield', { controllerId: p.playerId, onEvent: emit });
          const hit = locateCardInGame(game, id);
          if (hit && hit.zone === 'battlefield') { hit.card.counters = hit.card.counters || {}; hit.card.counters[effect.counter] = Number(hit.card.counters[effect.counter] || 0) + 1; n++; }
        }
      }
      notes.push(`${n} creature card${n === 1 ? '' : 's'} return${n === 1 ? 's' : ''} to the battlefield with a ${effect.counter} counter.`);
      return true;
    }
    case 'b146A-half-power-shrink': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const x = Math.floor(Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game))) / 2);
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: -x, toughness: 0, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'That creature'} gets -${x}/-0 until end of turn.`);
      return true;
    }
  }
  return false;
}
