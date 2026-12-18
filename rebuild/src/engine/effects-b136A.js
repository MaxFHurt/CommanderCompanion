// Phase 14 batch 26 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Discard two cards, then draw two cards. For each nonland card discarded this way, create a 1/1 red Elemental creature token." (Seasoned Pyromancer)
//    The count is read from this resolution's discard events (the "milled this way" reader with the verb swapped).
//  - "Detain each nonland permanent your opponents control with mana value 4 or less." (Lavinia of the Tenth)
//  - "Choose a creature card at random from target opponent's graveyard. Put that card onto the battlefield under your control." (Tariel)
//  - "You gain 3 life and that creature fights up to one target creature you don't control." (Tolsimir): that creature = the one that entered.
//  - "If a Pirate and a Vehicle attacked this combat, draw three cards, then discard two cards." (Fearless Swashbuckler): intervening if.
//  - "If SELF has one or more +1/+1 counters on it, you may remove all of them. If you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way." (Sarulf)
//  - 'Create a colorless artifact token named Land Mine with "...". Then flip a coin. If you lose the flip, this creature deals 2 damage to itself.' (Goblin Kaboomist)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const TYPES136 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const typesOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');

export function wholeB136A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Seasoned Pyromancer: only a "you" discard (with an optional draw) followed by "for each <kind> card discarded this way, create …".
  if (compileFn && (m = s.match(/^(discard (?:a|one|two|three|\d+) cards?(?:, then draw (?:a|one|two|three|\d+) cards?)?)\. for each ((?:non)?(?:creature|artifact|land|enchantment|instant|sorcery|planeswalker) card) discarded this way, (create .+?)\.?$/i))) {
    const first = compileFn(`${m[1]}.`, { sourceName });
    const tok = compileFn(`Mill three cards. For each ${m[2]} milled this way, ${m[3]}.`, { sourceName });
    if (!ok(first) || first.effects[0].kind !== 'discard' || first.effects[0].scope !== 'you' || first.effects.length > 2) return null;
    if (!ok(tok) || tok.requirements.length || tok.effects.length !== 2 || tok.effects[0].kind !== 'mill' || tok.effects[1].kind !== 'create-token') return null;
    const t = tok.effects[1];
    if (!t.amount || t.amount.kind !== 'b114-log' || t.amount.verb !== 'milled' || t.forPlayerBind || /^(?:target|each|opponent)/.test(String(t.scope || ''))) return null;
    return { effects: [...first.effects, { ...t, amount: { ...t.amount, verb: 'discarded' } }], requirements: first.requirements, unsupported: [], supported: true };
  }
  // Goblin Kaboomist: the quoted ability holds a full stop, so the sentences are read together.
  if (compileFn && (m = s.match(/^(create a colorless artifact token named [A-Z][A-Za-z ]+ with "[^"]+")\.? then (flip a coin\. if you lose the flip, this creature deals \d+ damage to itself)\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`${m[2]}.`, { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'create-token') return null;
    if (!ok(b) || b.requirements.length || b.effects.length !== 3 || b.effects[0].kind !== 'flip-coin' || b.effects[1].kind !== 'condition' || b.effects[1].won !== false || b.effects[2].kind !== 'damage' || b.effects[2].bind !== 'sourceId') return null;
    return { effects: [...a.effects, ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Fearless Swashbuckler: "if a Pirate and a Vehicle attacked this combat" (intervening if: checked as the trigger would go on the stack).
  if (compileFn && (m = s.match(/^if an? ([A-Za-z]+) and an? ([A-Za-z]+) attacked this combat, (draw (?:a|one|two|three) cards?(?:, then discard (?:a|one|two|three) cards?)?)\.?$/i))) {
    const kinds = [m[1], m[2]].map(x => x.toLowerCase());
    if (!kinds.every(k => TYPES136.has(k) || k === 'vehicle')) return null;
    const body = compileFn(`${m[3]}.`, { sourceName });
    if (!ok(body) || body.effects[0].kind !== 'draw' || body.effects[0].scope !== 'you') return null;
    return { effects: [{ kind: 'condition', test: 'b136A-attacked-pair', kinds, iv: true, skip: body.effects.length }, ...body.effects], requirements: body.requirements, unsupported: [], supported: true };
  }
  // Tolsimir: "that creature" is the Wolf that entered (not Tolsimir); no second creature chosen means no fight.
  if (compileFn && (m = s.match(/^you gain (\d+|one|two|three|four|five) life and that creature fights up to one target creature you don'?t control\.?$/i))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()];
    const r = compileFn('That creature fights up to one target creature you don\'t control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'fight' || !r.effects[0].optionalTarget || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional) return null;
    return { effects: [{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }, { ...r.effects[0], sourceBind: 'eventCard' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Sarulf, Realm Eater: the +1/+1 counters on THIS creature, a yes/no choice, then the count removed sets the mana value limit.
  if ((m = s.match(/^if (this creature|[A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*) has one or more \+1\/\+1 counters on it, you may remove all of them\. if you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[1]) && m[1] !== full && m[1] !== short) return null;
    return { effects: [{ kind: 'condition', test: 'b136A-src-counters', counter: '+1/+1', iv: true, skip: 2 }, { kind: 'condition', test: 'chosen', bind: 'mayB136A0', skip: 1 }, { kind: 'b136A-remove-all-exile' }],
      requirements: [{ kind: 'yes-no', bind: 'mayB136A0', label: `Remove all +1/+1 counters from ${short || 'this creature'}? If you do, exile each other nonland permanent with that mana value or less.` }], unsupported: [], supported: true };
  }
  // Tariel: a random creature card from the chosen opponent's graveyard, under your control.
  if ((m = s.match(/^choose a creature card at random from target opponent'?s graveyard\. put that card onto the battlefield under your control\.?$/i)))
    return { effects: [{ kind: 'b136A-steal-random', playerBind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }], unsupported: [], supported: true };
  // Lavinia of the Tenth: every matching permanent (no choice).
  if ((m = s.match(/^detain each (nonland permanent|creature) your opponents control(?: with mana value (\d+) or less)?\.?$/i)))
    return { effects: [{ kind: 'b136A-detain-each', what: m[1].toLowerCase() === 'creature' ? 'creature' : 'nonland', maxMv: m[2] == null ? null : Number(m[2]) }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function applyB136A(game, controllerId, effect, bindings, notes, emit) {
  switch (effect.kind) {
    case 'b136A-steal-random': {
      const owner = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
      if (!owner) { notes.push('No opponent was chosen.'); return true; }
      const pool = (owner.deck?.graveyard || []).filter(c => /\bCreature\b/.test(typesOf(game, c).split('—')[0]));
      if (!pool.length) { notes.push(`${owner.displayName} has no creature card in the graveyard.`); return true; }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      notes.push(`${definitionFor(game, pick)?.name || 'A creature card'} is chosen at random.`);
      moveCard(game, pick.instanceId, 'battlefield', { controllerId, onEvent: emit });
      bindings.lastMoved = [pick.instanceId];
      return true;
    }
    case 'b136A-detain-each': {
      let n = 0;
      for (const p of game.players || []) {
        if (p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          const def = definitionFor(game, c), tl = String(def?.typeLine || '').split('—')[0];
          if (effect.what === 'creature' ? !/\bCreature\b/.test(tl) : /\bLand\b/.test(tl)) continue;
          if (effect.maxMv != null && Number(def?.manaValue ?? def?.cmc ?? 0) > effect.maxMv) continue;
          const expires = `turn-start:${controllerId}`;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires }, { kind: 'detained', expires }];
          n++;
        }
      }
      notes.push(`${n} permanent${n === 1 ? ' is' : 's are'} detained until your next turn.`);
      return true;
    }
    case 'b136A-remove-all-exile': {
      const me = locateCardInGame(game, bindings.sourceId), n = me && me.zone === 'battlefield' ? Number(me.card.counters?.['+1/+1'] || 0) : 0;
      if (!n) { notes.push('There are no +1/+1 counters to remove.'); return true; }
      delete me.card.counters['+1/+1'];
      notes.push(`${n} +1/+1 counter${n === 1 ? ' is' : 's are'} removed.`);
      const ids = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const def = definitionFor(game, c);
        if (c.instanceId === bindings.sourceId || /\bLand\b/.test(String(def?.typeLine || '').split('—')[0])) continue;
        if (Number(def?.manaValue ?? def?.cmc ?? 0) <= n) ids.push(c.instanceId);
      }
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} permanent${ids.length === 1 ? ' is' : 's are'} exiled.`);
      return true;
    }
    default: return false;
  }
}

export function conditionHoldsB136A(game, controllerId, effect, bindings) {
  if (effect.test === 'b136A-src-counters') { const c = locateCardInGame(game, bindings.sourceId); return !!c && c.zone === 'battlefield' && Number(c.card.counters?.[effect.counter] || 0) > 0; }
  if (effect.test !== 'b136A-attacked-pair') return undefined;
  const mine = (game.combatState?.attackers || []).filter(a => a.playerId === controllerId).map(a => locateCardInGame(game, a.instanceId)).filter(Boolean);
  return effect.kinds.every(k => mine.some(h => new RegExp(`\\b${k}\\b`, 'i').test(typesOf(game, h.card))));
}
