// Phase 14 batch 57 (agent A, third pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Death's Presence: "put X +1/+1 counters on target creature you control, where X is the power of the creature that died."
//  - Anvil of Bogardan: "that player draws an additional card, then discards a card." (the player whose draw step it is)
//  - Sinister Gnarlbark, Shadow Urchin: "[draw a card and] blight N." = put N -1/-1 counters on a creature you control (you must choose one)
//  - Kroxa, Titan of Death's Hunger: "each opponent discards a card, then each opponent who didn't discard a nonland card this way loses 3 life."
//  - Ashcoat of the Shadow Swarm: "you may mill N cards. If you do, return up to two <type> cards from your graveyard to your hand."
import { definitionFor } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB167A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Death's Presence: the power the dying creature had (ops.js sets __lastPower for this wording) ----
  if (/^put X \+1\/\+1 counters on target creature you control, where X is the power of the creature that died\.?$/i.test(s))
    return done([{ kind: 'counter', bind: 'target0', counter: '+1/+1', amount: { kind: 'binding', bind: '__lastPower' } }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);

  // ---- Anvil of Bogardan: the player of the draw step draws, then discards (the drawn card may be discarded: plusDraw) ----
  if (/^that player draws an additional card, then discards a card\.?$/i.test(s))
    return done([{ kind: 'draw', scope: 'you', amount: 1, forPlayerBind: 'eventPlayer' },
      { kind: 'discard', scope: 'you', amount: 1, cardsBind: 'b167Adisc', forPlayerBind: 'eventPlayer' }],
      [{ kind: 'discard-cards', bind: 'b167Adisc', playerBind: 'eventPlayer', scope: 'you', amount: 1, plusDraw: 1 }]);

  // ---- Blight N (mandatory when it is an effect): N -1/-1 counters on a creature you control ----
  if ((m = s.match(/^(?:(.+?),? and )?blight (one|two|three|[1-3])\.?$/i))) {
    const n = NUMW[m[2].toLowerCase()] ?? Number(m[2]);
    const r = c(`Put ${n === 1 ? 'a' : ['', '', 'two', 'three'][n]} -1/-1 ${n === 1 ? 'counter' : 'counters'} on a creature you control.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'choose-permanent' || r.requirements[0].scope !== 'creature you control') return null;
    // ("optional" on a choose-permanent only lets it pass when you control no creature: with one or more you must choose)
    const eff = r.effects[0], req = r.requirements[0];
    let lead = { effects: [], requirements: [] };
    if (m[1]) { lead = c(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`); if (!ok(lead)) return null; }
    return done([...lead.effects, eff], [...lead.requirements, req]);
  }

  // ---- Ashcoat: may mill, and only if you do, return up to N cards of a subtype/type from the graveyard (the milled ones can be chosen) ----
  if ((m = s.match(/^you may mill (one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\. if you do, return up to (one|two|three) ([A-Za-z-]+ creature|creature|[A-Za-z-]+) cards? from your graveyard to your hand\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()] ?? Number(m[1]), k = NUMW[m[2].toLowerCase()];
    const r = c(`Return up to ${m[2]} target ${m[3]} cards from your graveyard to your hand.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].max !== k) return null;
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 2 }, { kind: 'mill', scope: 'you', amount: n }, r.effects[0]],
      [{ kind: 'yes-no', bind: 'mayDo0', label: `Mill ${n} cards?` }, { ...r.requirements[0], plusMill: n }]);
  }

  // ---- Kroxa: each opponent discards a card; one who discarded a land, or had no card to discard, loses life ----
  if ((m = s.match(/^each opponent discards a card, then each opponent who didn't discard a nonland card this way loses (\d+) life\.?$/i)))
    return done([{ kind: 'b167A-discard-or-lose', cardsBind: 'b167Adisc', amount: Number(m[1]) }],
      [{ kind: 'discard-cards', bind: 'b167Adisc', playerBind: null, scope: 'each-opponent', amount: 1 }]);
  return null;
}

/** Apply the b167A-... effect kinds. Returns true when the effect was handled. */
export function applyB167A(game, controllerId, effect, bindings, notes, run) {
  if (effect.kind !== 'b167A-discard-or-lose') return false;
  const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated);
  const raw = bindings[effect.cardsBind] || {};
  const lose = [];
  for (const p of opps) {
    const ids = Array.isArray(raw) ? raw : (raw[p.playerId] || []);
    const card = p.deck.hand.find(c => c.instanceId === ids[0]) || (p.deck.hand.length === 1 ? p.deck.hand[0] : null);   // the one the opponent picked (a one-card hand has no choice)
    if (!card || /\bLand\b/i.test(definitionFor(game, card)?.typeLine || '')) lose.push(p.playerId);   // nothing discarded, or a land
  }
  run([{ kind: 'discard', scope: 'each-opponent', amount: 1, cardsBind: effect.cardsBind }]);
  for (const pid of lose) run([{ kind: 'life', scope: 'target', playerId: pid, amount: effect.amount, deltaSign: -1 }]);
  return true;
}
