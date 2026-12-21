// Phase 14 batch 59 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Dusk Legion Sergeant: "Each nontoken Vampire creature you control gains persist until end of turn." (nontoken + a creature type, yours only)
//  - Splitskin Doll: "Draw a card. Then discard a card unless you control another creature with power 2 or less." (= "Then if you don't control …, discard")
//  - Ob Nixilis, the Adversary: "Each opponent loses 2 life unless they discard a card. <plain follow-up>" (each opponent chooses: lose the life or discard)
//  - Jenson Carthalion: "<steps>. If that spell was all colors, <steps>" (the spell that triggered it has all five colors)
import { definitionFor, locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = x => x.replace(/^./, c => c.toUpperCase());
const KW = /^(?:flying|vigilance|menace|trample|haste|lifelink|reach|deathtouch|first strike|double strike|indestructible|hexproof|persist|undying|defender)$/;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB169A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;

  // ---- Dusk Legion Sergeant ----
  if ((m = s.match(/^each nontoken ([a-z]+) creature you control gains? ([a-z ]+?) until end of turn\.?$/i)) && KW.test(m[2].toLowerCase()))
    return done([{ kind: 'grant-keyword-each', scope: 'you', filter: `creature|nontoken|subtype:${m[1].toLowerCase()}`, keyword: m[2].toLowerCase(), expires: 'cleanup' }]);

  // ---- Splitskin Doll: "<steps>. Then discard a card unless you control <something>" ----
  if (compileFn && (m = s.match(/^(draw (?:a|one|two|three) cards?)\. then (discard (?:a|one|two) cards?) unless you control ((?:another )?(?:a |an )?[a-z ]+? with (?:power|toughness) \d+ or (?:less|greater))\.?$/i))) {
    const r = compileFn(`${cap(m[1])}. Then if you don't control ${m[3]}, ${m[2]}.`, { sourceName });
    if (ok(r) && r.effects.length === 3 && r.effects[1].kind === 'condition' && r.effects[1].test === 'b114-control' && r.effects[1].q?.op === 'eq') return r;
    return null;
  }

  // ---- Ob Nixilis, the Adversary: each opponent loses N life unless they discard a card, then a plain follow-up ----
  if ((m = s.match(/^each opponent loses (\d+) life unless (?:they|that player) discards? a card\.?(?: (.+))?$/i))) {
    let rest = [], rq = [];
    if (m[2]) {
      if (!compileFn) return null;
      const r = compileFn(m[2], { sourceName });
      if (!ok(r) || r.requirements.length) return null;
      rest = r.effects;
    }
    return done([{ kind: 'b169A-opp-unless-discard', bind: 'unlessB169A', amount: Number(m[1]) }, ...rest],
      [{ kind: 'b169A-opp-choice', bind: 'unlessB169A', amount: Number(m[1]) }, ...rq]);
  }

  // ---- Jenson Carthalion: "<steps>. If that spell was all colors, <steps>" ----
  if (compileFn && (m = s.match(/^(.+?\.) if that spell was all colors, (.+)$/i))) {
    const a = compileFn(m[1], { sourceName }), b = compileFn(cap(m[2]), { sourceName });
    if (!ok(a) || !ok(b) || b.requirements.length || a.effects.some(e => e.kind === 'condition') || b.effects.some(e => e.kind === 'condition')) return null;
    return done([...a.effects, { kind: 'condition', test: 'b169A-all-colors', skip: b.effects.length }, ...b.effects], a.requirements);
  }
  return null;
}

/** Conditions: returns undefined when the test is not ours. */
export function conditionHoldsB169A(game, controllerId, effect, bindings) {
  if (effect.test === 'b169A-all-colors') {
    const id = bindings.eventCard;
    const st = id && (game.stack || []).find(x => x.card?.instanceId === id)?.card;
    const card = st || (id && locateCardInGame(game, id)?.card);
    const colors = new Set((card && definitionFor(game, card)?.colors) || []);
    return ['W', 'U', 'B', 'R', 'G'].every(c => colors.has(c));
  }
  return undefined;
}

/** Effects: returns true when handled. */
export function applyB169A(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind !== 'b169A-opp-unless-discard') return false;
  const answers = bindings[effect.bind] || {};
  for (const p of game.players || []) {
    if (p.playerId === controllerId || p.eliminated || !(p.playerId in answers)) continue;
    const a = answers[p.playerId] || {};
    if (a.mode === 'discard' && p.deck.hand.some(c => c.instanceId === a.id)) {
      run([{ kind: 'discard', playerId: p.playerId, amount: 1, cardIds: [a.id] }]);
    } else {
      bindings.__b169Aw = p.playerId;
      run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b169Aw' }]);
      notes.push(`${p.displayName} loses ${effect.amount} life.`);
    }
  }
  return true;
}

/** Questions asked while the effect resolves. */
export function gatherB169A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b169A-opp-choice') return false;
  const players = game.players || [], me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const at = players.findIndex(p => p.playerId === me?.playerId);
  const opps = players.map((_, i) => players[(at + 1 + i) % players.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);
  const out = {};
  for (const q of opps) {
    const hand = q.deck.hand || [];
    if (!hand.length) { out[q.playerId] = { mode: 'life', id: null }; continue; }
    const mode = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you discard a card.`, options: [{ id: 'life', label: `Lose ${req.amount} life` }, { id: 'discard', label: 'Discard a card' }] }));
    let id = null;
    if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:${q.playerId}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard.', options: hand.map(c => util.cardOption(game, c, q, 'Your hand')) }));
    out[q.playerId] = { mode: mode === 'discard' ? 'discard' : 'life', id };
  }
  bindings[req.bind] = out;
  return true;
}
