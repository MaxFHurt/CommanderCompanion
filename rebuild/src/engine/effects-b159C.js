// Phase 15 batch 49 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Day of the Dragons: "Exile all creatures you control. Then create that many 5/5 red Dragon creature tokens with flying." (the exile links the
//    cards to the source, the token count is the number exiled, tokens included) and "Sacrifice all Dragons you control. Then return the exiled
//    cards to the battlefield under your control." (sacrifice every Dragon you control, then the ordinary linked return).
//  - Hired Giant: "Each other player may search their library for a land card and put that card onto the battlefield. Then each player who searched
//    their library this way shuffles." (their-search for every other player, any land card; a player who declines does not search or shuffle).
//  - Necromancer's Stockpile / Transwarp Hub: small readers in effects-b110.js (discarded Zombie card) and effects-catalog.js ("up to two" cards
//    from among the milled cards).
import { CREATURE_TYPES } from '../data/creature-types.js';
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB159C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Day of the Dragons: exile all your creatures, then that many tokens ----
  if ((m = s.match(/^exile all creatures you control\. then create that many (.+)$/i))) {
    const ex = compileFn('Exile all creatures you control.', { sourceName }), tk = compileFn(`Create that many ${m[1]}`, { sourceName });
    if (!ok(ex) || !ok(tk) || ex.requirements.length || tk.requirements.length || ex.effects.length !== 1 || ex.effects[0].kind !== 'zone-each' || ex.effects[0].to !== 'exile') return null;
    if (tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.effects[0].amount?.bind !== 'thatMany') return null;
    return done([ex.effects[0], { ...tk.effects[0], amount: { kind: 'binding', bind: 'movedThisWay' } }]);   // zone-each counts the cards it moved in bindings.movedThisWay
  }
  // ---- Day of the Dragons: sacrifice every Dragon, then return the exiled cards ----
  if ((m = s.match(/^sacrifice all ([a-z]+)s you control\. then return the exiled cards to the battlefield under your control\.?$/i))) {
    m[1] = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    if (!CREATURE_TYPES.includes(m[1])) return null;
    const back = compileFn('Return the exiled cards to the battlefield under your control.', { sourceName });
    if (!ok(back) || back.requirements.length || back.effects.length !== 1 || back.effects[0].kind !== 'linked-move' || back.effects[0].select !== 'all' || back.effects[0].owner) return null;
    return done([{ kind: 'zone-each', scope: 'you', filter: `creature|anysub:${m[1]}`, to: 'graveyard', sacrifice: true }, back.effects[0]]);
  }
  // ---- Hired Giant ----
  if (/^each (?:other player|opponent) may search their library for a land card and put (?:that card|it) onto the battlefield\. then each player who searched their library this way shuffles\.?$/i.test(s))
    return done([{ kind: 'their-search', each: true, others: true, filter: 'land', tapped: false, optional: true, b159Cdecline: true }]);
  return null;
}

/** Apply hook for b159C-* effect kinds (none yet: everything above reuses existing kinds). */
export function applyB159C() { return false; }
