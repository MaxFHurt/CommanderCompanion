// Phase 14 batch 26 (agent B): popular by-hand cards in EDHREC order. All code here; other files have only hook lines.
//  - "you and target opponent each create a tapped Powerstone token" (Thran Spider): a token for you, then one for the chosen opponent.
//  - "Put a +1/+1 counter on that Hero and a +1/+1 counter on SELF" (Captain America): "that <creature type>" is the event's creature.
//  - "Put a +1/+1 counter on that Hero for each creature blocking it" (She-Hulk): with "Whenever a Hero you control becomes blocked" (triggers.js, ops.js).
//  - "put an artifact card with mana value less than or equal to that damage from your hand onto the battlefield" (Covert Technician).
//  - "Put up to two land cards from your hand onto the battlefield tapped" (Patron of the Moon): two optional picks.
//  - "Put a number of +1/+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater" (Willowdusk).
//  - "this Aura deals damage to that player equal to the number of Curses attached to them" (Curse of Thirst).
//  - "Put five counters on target creature. If this spell was cast from a graveyard, put ten counters on that creature instead." (Increasing Savagery)
import { definitionFor, conditionHolds } from './effects.js';
import { lifeGainedB116A } from './effects-b116A.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES136 = new Set([...(CREATURE_TYPES || []).map(x => String(x).toLowerCase()), 'hero']);   // Hero (Marvel) is not in the data file yet

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const HAND_TYPES = 'land|artifact|creature|enchantment|instant|sorcery|planeswalker';
const isThat = w => /^creature$/i.test(w) || TYPES136.has(String(w).toLowerCase());

export const QUICK_B136B = /^(?:you and target opponent each create |put .+ counters? on that \w+ (?:and|for each creature blocking it)|(?:you may )?put (?:an? |up to (?:one|two) )[a-z]+ cards? (?:with mana value less than or equal to that damage )?from your hand onto the battlefield|put a number of \+1\/\+1 counters on it equal to the amount of life you gained this turn or|.+ deals damage to that player equal to the number of curses attached to them$)/i;

/** One sentence. `reqLen` is the number of requirements the ability already has (binds stay unique). */
export function compileB136B(c, compileFn, sourceName = 'This card', reqLen = 0) {
  const t = clean(c);
  let m;
  // Thran Spider
  if (compileFn && (m = t.match(/^you and target opponent each create (an? tapped [A-Za-z]+ token)$/i))) {
    const a = compileFn(`Create ${m[1]}.`, { sourceName }), b = compileFn(`Target opponent creates ${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.requirements.length) return null;
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'create-token' || b.effects[0].forPlayerBind !== 'player0' || b.requirements.length !== 1 || b.requirements[0].kind !== 'player' || b.requirements[0].scope !== 'opponent') return null;
    const bind = `player${reqLen}`;
    return { effects: [a.effects[0], { ...b.effects[0], forPlayerBind: bind }], requirements: [{ ...b.requirements[0], bind }] };
  }
  // Captain America: two counters, one on the event's creature, one on this permanent.
  if ((m = t.match(/^put (an?|one|two|three) (\+1\/\+1) counters? on that (\w+) and (an?|one|two|three) (\+1\/\+1) counters? on (.+)$/i)) && isThat(m[3])) {
    const self = m[6];
    if (!(self === sourceName || self === String(sourceName).split(',')[0] || /^(?:this (?:creature|permanent)|SELFNAME)$/i.test(self))) return null;
    return { effects: [{ kind: 'counter', bind: 'thatCard', counter: m[2], amount: NUM[m[1].toLowerCase()] }, { kind: 'counter', bind: 'sourceId', counter: m[5], amount: NUM[m[4].toLowerCase()] }], requirements: [] };
  }
  // She-Hulk: one counter per creature blocking that attacker.
  if ((m = t.match(/^put (an?|one|two) (\+1\/\+1) counters? on that (\w+) for each creature blocking it$/i)) && isThat(m[3])) {
    const n = NUM[m[1].toLowerCase()];
    return { effects: [{ kind: 'counter', bind: 'thatCard', counter: m[2], amount: n === 1 ? { kind: 'b101-blockers' } : { kind: 'b101-math', op: 'times', a: { kind: 'b101-blockers' }, b: n } }], requirements: [] };
  }
  // Covert Technician / Patron of the Moon: cards from hand onto the battlefield (each pick optional).
  if ((m = t.match(new RegExp(`^(?:you may )?put (an? |up to (one|two) )(${HAND_TYPES}) cards? (with mana value less than or equal to that damage )?from your hand onto the battlefield( tapped)?$`, 'i')))) {
    const n = m[2] ? NUM[m[2].toLowerCase()] : 1, type = m[3].toLowerCase(), mv = !!m[4];
    const effects = [], requirements = [];
    for (let i = 0; i < n; i++) {
      const bind = `handCard${reqLen + i}`;
      requirements.push({ kind: 'hand-card', bind, filter: mv ? '' : type, ...(mv ? { fitsWords: `${type} with mana value EVENTAMOUNT or less` } : {}), label: `${n > 1 ? 'a' : 'a'} ${type} card${mv ? ' with mana value up to the damage' : ''} to put onto the battlefield` });
      effects.push({ kind: 'hand-to-battlefield-any', bind, tapped: !!m[5], optionalTarget: true });
    }
    return { effects, requirements };
  }
  // Willowdusk, Essence Seer ("Choose another target creature." is read on its own; "it" is that creature)
  if (/^put a number of \+1\/\+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater$/i.test(t))
    return { effects: [{ kind: 'counter', bind: 'eventCard', counter: '+1/+1', amount: { kind: 'b136B-life-max' } }], requirements: [] };
  // Curse of Thirst
  if ((m = t.match(/^(.+?) deals damage to that player equal to the number of curses attached to them$/i)) && (m[1] === sourceName || /^(?:this aura|SELFNAME)$/i.test(m[1])))
    return { effects: [{ kind: 'damage', amount: { kind: 'b136B-curses' }, bind: 'eventPlayer', sourceName }], requirements: [] };
  return null;
}

/** Whole ability text (more than one sentence). */
export function wholeB136B(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').split('\n').map(x => x.trim()).filter(x => x && !/^Flashback\b/i.test(x)).join(' ');
  let m;
  // Increasing Savagery
  if (compileFn && (m = s.match(/^put (\w+) \+1\/\+1 counters on target creature\.\s*if this spell was cast from a graveyard, put (\w+) \+1\/\+1 counters on that creature instead\.?$/i)) && NUM[m[1].toLowerCase()] > 0 && NUM[m[2].toLowerCase()] > 0) {
    const r = compileFn(`Put ${m[1]} +1/+1 counters on target creature.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b136B-cast-gy', a: NUM[m[1].toLowerCase()], b: NUM[m[2].toLowerCase()] } }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

/** Amounts (resolveAmount in effects.js hands every "b136B-" kind here). */
export function amountB136B(game, controllerId, amount, bindings = {}) {
  switch (amount.kind) {
    case 'b136B-life-max': {
      const lost = game.lostLifeAmount?.[controllerId];
      return Math.max(Number(lifeGainedB116A(game, controllerId) || 0), lost && lost.turn === game.turnNumber ? Number(lost.n || 0) : 0);
    }
    case 'b136B-cast-gy':
      return conditionHolds(game, controllerId, { kind: 'condition', test: 'b113-cast-from', zone: 'graveyard' }, bindings) ? amount.b : amount.a;
    case 'b136B-curses': {
      const who = bindings.eventPlayer;
      if (!who) return 0;
      return (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => c.attachedTo === who && /\bCurse\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[1] || '')).length;
    }
  }
  return 0;
}
