// Phase 14 batch 21 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Tail Swipe: "If you cast this spell during your main phase, the creature you control gets +1/+1 until end of turn." (the one
//    target creature you control from the "Choose target creature you control and ..." sentence)
//  - Cloud, Ex-SOLDIER: the condition "if <this creature> has power/toughness N or greater" (battlefield, current value).
//  - Arwen, Mortal Queen: "Put a +1/+1 counter and a lifelink counter on that creature and a +1/+1 counter and a lifelink counter on <self>."
//  - Felisa, Fang of Silverquill: "if it had counters on it, create X tapped … tokens, where X is the number of counters it had on it."
//  - Slinn Voda: "return all creatures to their owners' hands except for Merfolk, Krakens, …" (a list of real creature types).
//  - Remand: "If that spell is countered this way, put it into its owner's hand instead of into that player's graveyard."
import { locateCardInGame, definitionFor, numberFromText, applyEffects, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Map((CREATURE_TYPES || []).map(x => [String(x).toLowerCase(), String(x)]));
const LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const reqCount = parts => parts.reduce((n, p) => n + (p.requirements || []).length, 0);

export const QUICK_B131A = /^(?:put an? [^.]+ counters? on that creature and an? |if it had counters on it, create X tapped |return all creatures to their owners'? hands except for |(?:then )?earthbend X, where X is |exile a card at random from your graveyard\.?$|each of (?:that player'?s|its controller'?s) opponents |(?:it|this creature) fights target creature defending player controls\.?$|(?:then )?if [^,]*?\bnon[a-z]+, non[a-z]+ (?:card|permanent|creature|spell)s? )/i;

/** One sentence. */
export function compileB131A(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Arwen: counters on the creature chosen earlier ("that creature") and the same counters on this creature.
  if (!reqCount0 && compileFn && (m = normalizeSelfB113(t).match(/^put (an? [^.]+? counters?(?: and an? [^.]+? counters?)?) on that creature and (an? [^.]+? counters?(?: and an? [^.]+? counters?)?) on this (?:permanent|creature)$/i)) && m[1] === m[2]) {
    const effects = [];
    for (const [who, bindName] of [['that creature', 'thatCard'], ['this creature', 'sourceId']]) for (const one of m[1].split(/ and (?=an? )/i)) {
      const r = compileFn(`Put ${one} on ${who}.`, { sourceName });
      if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== bindName) return null;
      effects.push(r.effects[0]);
    }
    return plain(effects);
  }
  // Felisa: one token for each counter the creature had as it died (bindings.eventCounters, last known information).
  if (!reqCount0 && compileFn && (m = t.match(/^if it had counters on it, create X (tapped )?(.+? tokens?(?: with [a-z, ]+?)?), where X is the number of counters it had on it$/i))) {
    const r = compileFn(`Create a ${m[1] ? 'tapped ' : ''}${m[2].replace(/ tokens$/, ' token')}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return plain([{ kind: 'b131A-per-counters', token: r.effects[0] }]);
  }
  // Earthbend X, where X is <an amount the engine can count>: the fixed-number earthbend (animate, counters, return mark) with a counted X.
  if (!reqCount0 && compileFn && (m = t.match(/^(?:then )?earthbend X, where X is (.+)$/i))) {
    const expr = m[1].replace(/\bcast (?:her|him|them)$/i, 'cast it');
    const one = compileFn('Earthbend 1.', { sourceName }), cnt = compileFn(`Put X +1/+1 counters on target land you control, where X is ${expr}.`, { sourceName });
    if (!ok(one) || !ok(cnt) || one.requirements.length !== 1 || cnt.requirements.length !== 1 || cnt.effects.length !== 2 || cnt.effects[0].kind !== 'set-x' || cnt.effects[1].kind !== 'counter' || cnt.effects[1].amount !== 'X') return null;
    if (one.effects.map(e => e.kind).join() !== 'animate,counter,earthbend-mark') return null;
    // "that creature's power" is the creature of the event (Beifong's Bounty Hunters), never the land that is targeted
    const amount = /^that creature'?s power$/i.test(expr) ? { kind: 'b101-that-power' } : cnt.effects[0].amount;
    if (!amount || /bound|target/.test(JSON.stringify(amount))) return null;
    return plain([{ kind: 'set-x', amount }, one.effects[0], { ...one.effects[1], amount: 'X' }, one.effects[2]], one.requirements);
  }
  // "If a noncreature, nonland card is milled this way, …" (Old Rutstein): the comma inside the descriptor is not the end of the condition.
  if (compileFn && (m = t.match(/^((?:then )?if [^,]*?\b)(non[a-z]+), (non[a-z]+)( (?:card|permanent|creature|spell)s? .+)$/i))) {
    const r = compileFn(`${m[1]}${m[2]} ${m[3]}${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects[0]?.kind !== 'condition') return null;
    return { effects: r.effects, requirements: r.requirements };
  }
  // The Tarrasque: "Whenever it attacks, it fights target creature defending player controls." (the attacker is this creature)
  if (!reqCount0 && compileFn && (m = normalizeSelfB113(t).match(/^(?:it|this creature|this permanent) fights (target creature defending player controls)$/i))) {
    const r = compileFn("This creature fights target creature you don't control.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'fight' || r.effects[0].sourceBind !== 'sourceId' || r.requirements.length !== 1) return null;
    return plain(r.effects, [{ ...r.requirements[0], scope: m[1].toLowerCase(), label: m[1] }]);
  }
  // Standstill, Bounty Board: "each of that player's opponents draws three cards" / "each of its controller's opponents draws a card and gains 2 life":
  // the same instructions for every player but the one of the event, read as "You draw three cards." for each of them.
  if (!reqCount0 && compileFn && (m = t.match(/^each of (?:that player'?s|its controller'?s) opponents (.+)$/i))) {
    const one = m[1].replace(/\b(draw|gain|lose)s\b/gi, '$1');
    const r = compileFn(/^(?:draw|gain|lose)\b/i.test(one) ? `You ${one.replace(/^(draw|gain|lose|create)/i, x => x.toLowerCase())}.` : '', { sourceName });
    const KINDS = new Set(['draw', 'life']);
    if (!ok(r) || r.requirements.length || !r.effects.every(e => KINDS.has(e.kind) && (e.kind !== 'draw' && e.kind !== 'life' || (e.scope || 'you') === 'you' && !e.forPlayerBind && !e.bind))) return null;
    return plain([{ kind: 'b131A-each-opp-of', effects: r.effects }]);
  }
  // Tersa Lightshatter: one card of the graveyard, picked at random (it is the card "that card" means afterwards).
  if (!reqCount0 && /^exile a card at random from your graveyard$/i.test(t)) return plain([{ kind: 'b131A-gy-random-exile' }]);
  // Slinn Voda: every creature goes back except those with one of the listed types.
  if (!reqCount0 && (m = t.match(/^return all creatures to their owners'? hands except for (.+)$/i))) {
    const names = m[1].split(/,\s*(?:and )?|\s+and\s+/).map(s => s.trim()).filter(Boolean), subs = [];
    for (const n of names) {
      const low = n.toLowerCase(), cand = [low, low.replace(/ies$/, 'y'), low.replace(/es$/, ''), low.replace(/s$/, '')].find(x => KNOWN.has(x));
      if (!cand || !/^[A-Z]/.test(n)) return null;
      subs.push(KNOWN.get(cand));
    }
    if (!subs.length) return null;
    return plain([{ kind: 'zone-each', scope: 'all', filter: ['creature', ...subs.map(s => `nonsub:${s}`)].join('|'), to: 'hand', destroy: false }]);
  }
  return null;
}

/** Two sentences in a row (parts = what is compiled so far). */
export function compileSeqB131A(clauses, i, parts = []) {
  const a = clean(clauses[i]);
  let m;
  // Tail Swipe: "the creature you control" is the one target creature you control; the condition skips only the pump.
  if ((m = a.match(/^if you cast this spell during your main phase, the creature you control gets ([+-]\d+)\/([+-]\d+) until end of turn$/i))) {
    const reqs = parts.flatMap(p => p.requirements || []).filter(r => r.kind === 'target');
    if (reqs.length !== 2 || reqs[0].scope !== 'target creature you control' || reqs[1].scope !== "target creature you don't control") return null;
    return { part: plain([{ kind: 'condition', test: 'b49-cast-in-main', skip: 1 }, { kind: 'pump', bind: reqs[0].bind, power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' }]), consumed: 1 };
  }
  // Remand: the countered spell goes to its owner's hand (the counter effect just before says so).
  if (/^if that spell is countered this way, put it into its owner'?s hand instead of into (?:that player'?s|its owner'?s) graveyard$/i.test(a)) {
    const cs = [...parts].reverse().flatMap(p => p.effects).find(e => e.kind === 'counter-spell');
    if (!cs || cs.exile || cs.toTop) return null;
    cs.toHand = true;
    return { part: plain([]), consumed: 1 };
  }
  return null;
}

// ---- conditions ----
export function parseConditionB131A(t0) {
  const t = normalizeSelfB113(String(t0 || '').trim().replace(/\.$/, ''));
  let m;
  if ((m = t.match(/^this (?:permanent|creature) has (power|toughness) (\d+) or (greater|less)$/i))) return { test: 'b131A-src-stat', stat: m[1].toLowerCase(), n: Number(m[2]), less: /less/i.test(m[3]) };
  // March of the Canonized: "your devotion to white and black is seven or greater" (every mana symbol of those colours counts once)
  if ((m = t.match(/^your devotion to (white|blue|black|red|green)(?: and (white|blue|black|red|green))? is (\w+) or (greater|more|less|fewer)$/i))) {
    const n = /^\d+$/.test(m[3]) ? Number(m[3]) : numberFromText(m[3]);
    if (n == null || !Number.isFinite(n)) return null;
    return { test: 'b131A-devotion', colors: [m[1], m[2]].filter(Boolean).map(x => LETTER[x.toLowerCase()]), n, less: /less|fewer/i.test(m[4]), iv: true };
  }
  return null;
}
export function conditionHoldsB131A(game, controllerId, effect, bindings = {}) {
  if (effect.test === 'b131A-devotion') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const v = (me?.deck?.battlefield || []).reduce((n, c) => n + (String(definitionFor(game, c)?.manaCost || '').match(/\{[^}]+\}/g) || []).filter(sym => effect.colors.some(k => sym.includes(k))).length, 0);
    return effect.less ? v <= effect.n : v >= effect.n;
  }
  if (effect.test !== 'b131A-src-stat') return undefined;
  const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
  if (!hit || hit.zone !== 'battlefield') return false;
  const d = definitionFor(game, hit.card);
  if (!/\bCreature\b/.test(d?.typeLine || '')) return false;
  const v = effect.stat === 'power' ? effectivePower(hit.card, d, game) : effectiveToughness(hit.card, d, game);
  return effect.less ? v <= effect.n : v >= effect.n;
}

// ---- apply ----
export function applyB131A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b131A-each-opp-of': {
      const of = bindings.eventPlayer;
      if (!of) { notes.push('No player to take the opponents of.'); return true; }
      for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== of)) notes.push(...applyEffects(game, p.playerId, effect.effects, { ...bindings }));
      return true;
    }
    case 'b131A-gy-random-exile': {
      const me = (game.players || []).find(p => p.playerId === controllerId), pool = me?.deck?.graveyard || [];
      bindings.__notDone = !pool.length;
      if (!pool.length) { notes.push('There is no card in the graveyard to exile.'); return true; }
      const c = pool[Math.floor(Math.random() * pool.length)];
      moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      bindings.lastMoved = [c.instanceId];
      notes.push(`${definitionFor(game, c)?.name || 'A card'} is exiled at random from the graveyard.`);
      return true;
    }
    case 'b131A-per-counters': {
      const n = Object.values(bindings.eventCounters || {}).reduce((s, v) => s + Math.max(0, Number(v) || 0), 0);
      if (n > 0) notes.push(...applyFx([{ ...effect.token, amount: n }]));
      return true;
    }
  }
  return false;
}
