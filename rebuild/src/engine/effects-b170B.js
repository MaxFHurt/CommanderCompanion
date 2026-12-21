// Phase 14 batch 60 (agent B), third pass over by-hand cards (ranks ~10,100 and down). All code here; other files have only small hook lines.
//  - Angrath, the Flame-Chained (-8): "Each opponent loses life equal to the number of cards in their graveyard." (each opponent's own graveyard)
//  - Ajani Goldmane (-6): "Create a white Avatar creature token. It has "This token's power and toughness are each equal to your life total."" (combat.js adds the life total)
//  - Bond of Insight: "Each player mills four cards. Return up to two instant and/or sorcery cards from your graveyard to your hand. Exile <this spell>." (milled cards are choices too)
//  - Kolodin, Triumph Caster: "Whenever a Mount you control enters, it becomes saddled until end of turn." (the Mount that entered)
import { locateCardInGame } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const isSelfName = (name, sourceName) => { const full = String(sourceName || '').replace(/\u2019/g, "'"), short = full.split(',')[0].trim(); return !!name && (/^this (?:spell|card)$/i.test(name) || name === full || name === short); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB170B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s || !compileFn) return null;

  // ---- Angrath: each opponent loses life equal to the number of cards in THEIR graveyard ----
  if (/^each opponent loses life equal to the number of cards in their graveyards?\.?$/i.test(s))
    return done([{ kind: 'b170B-opp-gy-life' }]);

  // ---- Ajani Goldmane: a 0/0 Avatar whose size is the controller's life total (combat.js reads the text) ----
  if (/^create a white avatar creature token\. it has "this token's power and toughness are each equal to your life total\.?"$/i.test(s))
    return done([{ kind: 'create-token', amount: 1, power: 0, toughness: 0, name: 'Avatar', typeLine: 'Token Creature — Avatar', colors: ['W'], keywords: [], oracleText: "This creature's power and toughness are each equal to your life total." }]);

  // ---- Bond of Insight ----
  if ((m = s.match(/^each player mills (a|one|two|three|four|five|six|seven|eight|nine|ten) cards?\. return up to (one|two|three|four) (instant and\/or sorcery) cards? from your graveyard to your hand\. exile (.+?)\.?$/i)) && NUM[m[1].toLowerCase()] && NUM[m[2].toLowerCase()] && isSelfName(m[4], sourceName)) {
    const n = NUM[m[1].toLowerCase()], k = NUM[m[2].toLowerCase()];
    const r = compileFn(`Return up to ${m[2].toLowerCase()} target ${m[3]} cards from your graveyard to your hand.`, { sourceName });
    const x = compileFn(`Exile ${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].max !== k || r.requirements[0].min) return null;
    if (!ok(x) || x.effects.length !== 1 || x.effects[0].kind !== 'exile-self' || x.requirements.length) return null;
    return done([{ kind: 'mill', scope: 'each-player', amount: n }, r.effects[0], x.effects[0]], [{ ...r.requirements[0], plusMill: n }]);
  }

  // ---- Kolodin: "it" is the Mount that entered ----
  if (/^it becomes saddled until end of turn\.?$/i.test(s))
    return done([{ kind: 'b170B-saddle', bind: 'eventCard' }]);
  return null;
}

/** Effects: returns true when handled. */
export function applyB170B(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b170B-opp-gy-life') {
    for (const p of game.players || []) {
      if (p.playerId === controllerId || p.eliminated) continue;
      const n = (p.deck?.graveyard || []).length;
      if (!n) { notes.push(`${p.displayName} has no cards in their graveyard.`); continue; }
      bindings.__b170Bw = p.playerId;
      run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1, forPlayerBind: '__b170Bw' }]);
      notes.push(`${p.displayName} loses ${n} life.`);
    }
    return true;
  }
  if (effect.kind === 'b170B-saddle') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') return true;
    hit.card.saddledTurn = game.turnNumber;
    emit({ type: 'saddled', sourceId: hit.card.instanceId, controllerId, crewIds: [] });
    notes.push('It becomes saddled until end of turn.');
    return true;
  }
  return false;
}
