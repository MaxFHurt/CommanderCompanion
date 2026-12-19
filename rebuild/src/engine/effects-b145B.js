// Phase 14 batch 35 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Look at the top three cards of your library, then put one of them into your hand and the rest on the bottom ... in any order." (Court Hussar)
//  - "Colorless creatures you control also gain first strike until end of turn." (Swarm Surge)
//  - "Target creature gets +1/+0, becomes black, and gains shadow until end of turn." (Traitor's Clutch)
//  - "Creatures your opponents control lose flying ... if {G} was spent to cast this spell, and creatures you control gain flying ... if {U} was spent ..." (Invert the Skies)
//  - "If target opponent has more cards in hand than you, draw cards equal to the difference." (Balance of Power)
//  - "Sacrifice it unless you discard two cards." (Avatar of Discord)
//  - "That player sacrifices a green or white permanent of their choice." (Dystopia)
//  - "That player sacrifices that creature." in an Aura trigger (Lingering Death)
import { definitionFor, locateCardInGame, catalogHelpers as H } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerById = (game, id) => alive(game).find(p => p.playerId === id) || null;
const KW = ['flying', 'haste', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'reach', 'menace', 'indestructible', 'first strike', 'double strike', 'horsemanship', 'shadow'];
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

/** cardMatchesFilter condition "creature|b145B-colorless" (the filter arrives lower-cased) */
export function condB145B(game, card, d, c) {
  if (c === 'b145b-colorless') return !(d?.colors || []).length;
  return false;
}

export function wholeB145B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Court Hussar: "…, then put one of them into your hand and the rest on the bottom of your library in any order" (not "may")
  if ((m = s.match(/^look at the top (one|two|three|four|five|\d+) cards? of your library, then put one of them into your hand and the rest on the bottom of your library in any order\.?$/i))) {
    const r = compileFn(`Look at the top ${m[1]} cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'dig' || e.picks?.length !== 1 || e.picks[0].min !== 1 || e.picks[0].max !== 1 || e.picks[0].to !== 'hand' || e.rest?.to !== 'bottom') return null;
    return r;
  }
  // --- Swarm Surge: "Creatures you control get +2/+0 until end of turn. Colorless creatures you control also gain first strike until end of turn."
  // (a second sentence is not read through compileEffectText, so the two sentences are read together)
  if ((m = s.replace(/^devoid /i, '').match(/^(creatures you control get [+-]\d+\/[+-]\d+ until end of turn\.) colorless creatures you control also gain ([a-z ]+) until end of turn\.?$/i)) && KW.includes(m[2].toLowerCase())) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    const r = compileFn(`Creatures you control gain ${m[2]} until end of turn.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || a.effects[0].scope !== 'you' || a.effects[0].filter !== 'creature' || a.requirements.length) return null;
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'grant-keyword-each' || e.scope !== 'you' || e.filter !== 'creature' || r.requirements.length) return null;
    return { effects: [a.effects[0], { ...e, filter: 'creature|b145B-colorless' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Traitor's Clutch
  if ((m = s.match(/^target creature gets ([+-]\d+)\/([+-]\d+), becomes (white|blue|black|red|green), and gains ([a-z ]+) until end of turn\.?$/i)) && KW.includes(m[4].toLowerCase())) {
    const p = compileFn(`Target creature gets ${m[1]}/${m[2]} until end of turn.`, { sourceName });
    const a = compileFn(`Target creature becomes ${m[3].toLowerCase()} until end of turn.`, { sourceName });
    const g = compileFn(`Target creature gains ${m[4]} until end of turn.`, { sourceName });
    if (!ok(p) || !ok(a) || !ok(g) || p.effects.length !== 1 || a.effects.length !== 1 || g.effects.length !== 1 || p.requirements.length !== 1) return null;
    const b = p.effects[0].bind;
    if (p.effects[0].kind !== 'pump' || a.effects[0].kind !== 'animate' || g.effects[0].kind !== 'grant-keyword' || !a.effects[0].colorOnly) return null;
    return { effects: [p.effects[0], { ...a.effects[0], bind: b }, { ...g.effects[0], bind: b }], requirements: p.requirements, unsupported: [], supported: true };
  }
  // --- Invert the Skies: two "… until end of turn if {X} was spent to cast this spell" halves
  if ((m = s.match(/^(.+? until end of turn) if \{([WUBRG])\} was spent to cast this spell, and (.+? until end of turn) if \{([WUBRG])\} was spent to cast this spell\.?$/i))) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', { sourceName });
    const b = compileFn(m[3].charAt(0).toUpperCase() + m[3].slice(1) + '.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length) return null;
    if (a.effects[0].kind !== 'grant-keyword-each' || b.effects[0].kind !== 'grant-keyword-each') return null;
    return { effects: [{ kind: 'condition', test: 'b49-color-spent', color: m[2].toUpperCase(), skip: 1 }, a.effects[0], { kind: 'condition', test: 'b49-color-spent', color: m[4].toUpperCase(), skip: 1 }, b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // --- Balance of Power
  if (/^if target opponent has more cards in hand than you, draw cards equal to the difference\.?$/i.test(s))
    return { effects: [{ kind: 'b145B-balance', bind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }], unsupported: [], supported: true };
  // --- Avatar of Discord: "sacrifice it unless you discard N cards" = may discard; if you don't, sacrifice
  if ((m = s.match(/^sacrifice (it|this (?:creature|permanent)) unless you discard (two|three|\d+) cards\.?$/i)) && (NUM[m[2].toLowerCase()] || Number(m[2])) >= 2) {
    const r = compileFn(`You may discard ${m[2]} cards. If you don't, sacrifice this creature.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[1].kind !== 'discard' || r.effects[2].kind !== 'b118B-otherwise' || r.effects[2].then?.length !== 1 || r.effects[2].then[0].kind !== 'sacrifice' || r.effects[2].then[0].bind !== 'sourceId') return null;
    return r;
  }
  // --- Dystopia: "that player sacrifices a green or white permanent of their choice"
  if ((m = s.match(/^that player sacrifices an? (white|blue|black|red|green) or (white|blue|black|red|green) (permanent|creature|artifact|enchantment|land) of their choice\.?$/i))) {
    const r = compileFn('That player sacrifices a creature of their choice.', { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.filter !== 'creature' || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.filter !== 'creature') return null;
    const filter = `${m[3].toLowerCase()}|anycolor:${COLOR_LETTER[m[1].toLowerCase()]},${COLOR_LETTER[m[2].toLowerCase()]}`;
    return { effects: [{ ...e, filter }], requirements: [{ ...q, filter, label: `Choose a ${m[1].toLowerCase()} or ${m[2].toLowerCase()} ${m[3].toLowerCase()} to sacrifice` }], unsupported: [], supported: true };
  }
  // --- Lingering Death: the Aura's own trigger; "that creature" is the enchanted creature, "that player" its controller
  if (/^that player sacrifices that creature\.?$/i.test(s) && sourceName === 'Lingering Death')
    return { effects: [{ kind: 'sacrifice', bind: '__attached', soft: true }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function applyB145B(game, controllerId, effect, bindings, notes, emit) {
  const fx = (list, extra = {}) => H.applyEffectsUnsafe(game, controllerId, list, { ...bindings, ...extra });
  switch (effect.kind) {
    case 'b145B-balance': {
      const opp = playerById(game, bindings[effect.bind]), me = playerById(game, controllerId);
      if (!opp || !me) { notes.push('The target opponent is gone.'); return true; }
      const diff = (opp.deck?.hand || []).length - (me.deck?.hand || []).length;
      if (diff <= 0) { notes.push(`${opp.displayName} doesn't have more cards in hand, so nothing happens.`); return true; }
      notes.push(...fx([{ kind: 'draw', scope: 'you', amount: diff }]));
      return true;
    }
    default: return false;
  }
}
