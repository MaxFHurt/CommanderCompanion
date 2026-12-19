// Phase 14 batch 32 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "You may sacrifice a token or a land. If you do, …" (West Wind Avatar): a two-type sacrifice choice
//  - "Create a tapped and attacking 1/1 red Devil creature token with "…"" (Pugnacious Pugilist, Maestros Diabolist), also behind
//    "if you don't control a Devil token,"
//  - "<Self> gets +2/+1 until end of turn. If you control three or more artifacts, it also gains first strike …" (Toolcraft Exemplar)
//  - "<effect> unless there are four or more card types among cards in your graveyard" (Mindwrack Demon)
//  - "sacrifice this X unless you sacrifice N Ys" (Cosmic Larva, Mold Demon, Primeval Force, Rathi Dragon, Hecatomb, Jokulmorder)
//  - Regent's Authority ("instead put a +1/+1 counter on it and it gets +1/+1" when the target is an enchantment/legendary creature)
//  - Tezzeret, Master of Metal (−8: gain control of all artifacts and creatures target opponent controls)
//  - Grim Contest / The Great Aerie (each of those creatures deals damage equal to its toughness to the other)
//  - Flamebreak ("creatures dealt damage this way can't be regenerated this turn")
//  - Thomil, the Destroyer (the Lord of the Pit token)
//  - Spectral Bears / Spectral Force (if defending player controls no black permanents, it doesn't untap during your next untap step)
import { locateCardInGame, moveCard, cardMatchesFilter } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this|that) (?:creature|permanent|artifact|enchantment|spell)$/i.test(name) || name === full || name === short || name === 'it'); };
const SAC_TYPES = new Set(['land', 'artifact', 'creature', 'enchantment']);
const BASIC_LAND_TYPES = new Set(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']);

export function wholeB142B(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/^Delirium — /, '');
  if (!compileFn || !s) return null;
  let m;
  // West Wind Avatar: "You may sacrifice a token or a land. If you do, you gain 3 life." One sacrifice of either kind.
  if ((m = s.match(/^(you may )?sacrifice an? (token|land|artifact|creature|enchantment) or an? (token|land|artifact|creature|enchantment)\. (if you do, .+)$/i)) && m[2].toLowerCase() !== m[3].toLowerCase()) {
    const r = compileFn(`${m[1] || ''}Sacrifice a land. ${m[4]}`, { sourceName });
    const filter = `${m[2].toLowerCase()} or ${m[3].toLowerCase()}`;
    const sac = (r.effects || []).filter(e => e.kind === 'sacrifice-many');
    if (!ok(r) || sac.length !== 1 || sac[0].filter !== 'land' || !(r.requirements || []).some(q => q.kind === 'card-selection' && q.bind === sac[0].bind && q.filter === 'land')) return null;
    return { effects: r.effects.map(e => (e === sac[0] ? { ...e, filter } : e)), requirements: r.requirements.map(q => (q.kind === 'card-selection' && q.bind === sac[0].bind ? { ...q, filter, label: `a ${m[2].toLowerCase()} or ${m[3].toLowerCase()} to sacrifice` } : q.kind === 'yes-no' ? { ...q, label: `sacrifice a ${m[2].toLowerCase()} or ${m[3].toLowerCase()}?` } : q)), unsupported: [], supported: true };
  }
  // Pugnacious Pugilist / Maestros Diabolist: a tapped and attacking token that carries a quoted ability.
  if ((m = s.match(/^(?:if you don't control an? ([A-Z][A-Za-z]+) token, )?create (an? |one )?tapped and attacking (\d+\/\d+ [a-z, ]+? creature token) with "([^"]+)"\.?$/i))) {
    const r = compileFn(`Create ${m[2] || 'a '}${m[3]} with "${m[4]}".`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].oracleText !== m[4] || r.requirements.length) return null;
    const token = { ...r.effects[0], attacking: true, tapped: true };
    if (!m[1]) return { effects: [token], requirements: [], unsupported: [], supported: true };
    const g = compileFn(`If you don't control a ${m[1]} token, draw a card.`, { sourceName });
    if (!ok(g) || g.effects[0].kind !== 'condition' || g.effects[0].test !== 'b114-control' || g.effects.length !== 2) return null;
    return { effects: [{ ...g.effects[0], skip: 1 }, token], requirements: [], unsupported: [], supported: true };
  }
  // Toolcraft Exemplar: "[if you control an artifact,] this creature gets +2/+1 until end of turn. If you control three or more artifacts, it also gains first strike until end of turn."
  if ((m = s.match(/^(?:if (you control [^,]+), )?([A-Z][\w'’ ,-]*?|this creature) gets ([+-]\d+\/[+-]\d+) until end of turn\. if (you control [^,]+), it also gains ([a-z ]+) until end of turn\.?$/i)) && isSelfName(m[2], sourceName)) {
    const a = compileFn(`${m[1] ? `If ${m[1]}, t` : 'T'}his creature gets ${m[3]} until end of turn.`, { sourceName }), b = compileFn(`If ${m[4]}, this creature gains ${m[5]} until end of turn.`, { sourceName });
    const pump = (a.effects || []).filter(e => e.kind === 'pump');
    if (!ok(a) || pump.length !== 1 || pump[0].bind !== 'sourceId' || a.effects.length !== (m[1] ? 2 : 1) || a.requirements.length) return null;
    if (!ok(b) || b.effects.length !== 2 || b.effects[0].kind !== 'condition' || b.effects[1].kind !== 'grant-keyword' || b.effects[1].bind !== 'sourceId' || b.requirements.length) return null;
    return { effects: [...a.effects, ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Mindwrack Demon (Delirium): "<effect> unless there are four or more card types among cards in your graveyard."
  if ((m = s.match(/^(.+?) unless there are (\w+) or more card types among cards in your graveyard\.?$/i)) && num(m[2]) != null) {
    const inner = compileFn(`${cap(m[1])}.`, { sourceName });
    const g = compileFn(`If there are ${m[2]} or more card types among cards in your graveyard, draw a card.`, { sourceName });
    if (!ok(inner) || inner.requirements.length || inner.effects.length !== 1 || !ok(g) || g.effects[0].test !== 'b110-gy-types') return null;
    return { effects: [{ ...g.effects[0], negate: true, skip: 1 }, ...inner.effects], requirements: [], unsupported: [], supported: true };
  }
  // Cosmic Larva family: "sacrifice this creature unless you sacrifice two lands" (the plain "a land" is read by effects-b49.js).
  if ((m = s.match(/^sacrifice ([A-Za-z][\w'’ ,-]*?) unless you sacrifice (two|three|four|five|six|seven|\d+) ([A-Za-z]+?)s?\.?$/i)) && num(m[2]) > 1) {
    const subjWord = (m[1].match(/^(?:this|that) (creature|enchantment|artifact|permanent)$/i) || [])[1];
    if (!(subjWord || /^it$/i.test(m[1]) || isSelfName(m[1], sourceName))) return null;
    const w = m[3], lw = w.toLowerCase();
    let filter;
    if (SAC_TYPES.has(lw)) filter = lw; else if (BASIC_LAND_TYPES.has(cap(w))) filter = lw; else return null;
    if (subjWord && subjWord.toLowerCase() === filter) return null;   // "sacrifice this creature unless you sacrifice two creatures" may count itself: by hand
    const n = num(m[2]);
    return { effects: [{ kind: 'b142B-sac-unless', yn: 'sacUnlessYes', cards: 'sacUnlessCards', amount: n, filter }],
      requirements: [{ kind: 'yes-no', bind: 'sacUnlessYes', label: `sacrifice ${n} ${filter}s instead of ${sourceName || 'this permanent'}?` }, { kind: 'card-selection', bind: 'sacUnlessCards', scope: 'you', filter, amount: n, notSource: true, label: `${filter}s to sacrifice` }], unsupported: [], supported: true };
  }
  // Regent's Authority
  if ((m = s.match(/^target creature gets (\+\d+)\/(\+\d+) until end of turn\. if it'?s an? (.+?), instead put a \+1\/\+1 counter on it and it gets \+1\/\+1 until end of turn\.?$/i))) {
    const a = compileFn(`Target creature gets ${m[1]}/${m[2]} until end of turn.`, { sourceName }), g = compileFn(`If it's a ${m[3]}, draw a card.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'pump' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    if (!ok(g) || g.effects.length !== 2 || g.effects[0].test !== 'b113-ref-is') return null;
    const bind = a.effects[0].bind, gate = { ...g.effects[0], bind };
    return { effects: [{ ...gate, not: !gate.not, skip: 1 }, a.effects[0], { ...gate, skip: 2 }, { kind: 'counter', bind, counter: '+1/+1', amount: 1 }, { kind: 'pump', bind, power: 1, toughness: 1, expires: 'cleanup' }], requirements: a.requirements, unsupported: [], supported: true };
  }
  // Tezzeret, Master of Metal (−8)
  if (/^gain control of all artifacts and creatures target opponent controls\.?$/i.test(s)) {
    const r = compileFn('Gain control of all artifacts target opponent controls.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b134C-steal-all' || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], filter: 'artifact|creature' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Grim Contest / The Great Aerie: a one-way fight in which each creature deals damage equal to its toughness.
  if (/^choose target creature you control and target creature an opponent controls\. each of those creatures deals damage equal to its toughness to the other\.?$/i.test(s)) {
    const r = compileFn('Target creature you control fights target creature an opponent controls.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'fight' || r.requirements.length !== 2) return null;
    return { effects: [{ ...r.effects[0], useToughness: true }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Flamebreak: only the creatures that were actually dealt damage lose regeneration.
  if ((m = s.match(/^(.+?)\. creatures dealt damage this way can'?t be regenerated this turn\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-each' || !r.effects[0].creatures || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], noRegenDealt: true }], requirements: [], unsupported: [], supported: true };
  }
  // Thomil, the Destroyer: the token is the Lord of the Pit card as a token. Its text is the card's, so the reader that knows "this creature" runs it.
  if (/^create a lord of the pit token\.?$/i.test(s)) {
    const r = compileFn('Create a 7/7 black Demon creature token with flying and trample.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return { effects: [{ ...r.effects[0], name: 'Lord of the Pit', oracleText: 'At the beginning of your upkeep, sacrifice another creature. If you can\'t, this creature deals 7 damage to you.' }], requirements: [], unsupported: [], supported: true };
  }
  // Spectral Bears / Spectral Force
  if ((m = s.match(/^if (defending player controls no [^,]+), (?:it|this creature) doesn'?t untap during your next untap step\.?$/i))) {
    const g = compileFn(`If ${m[1]}, draw a card.`, { sourceName });
    if (!ok(g) || g.effects.length !== 2 || g.effects[0].test !== 'b114-opp-control' || g.effects[0].who !== 'defending') return null;
    return { effects: [{ ...g.effects[0], skip: 1 }, { kind: 'skip-untap', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  }
  // Sudden Disappearance: "Exile all nonland permanents target player controls. Return the exiled cards to the battlefield under their owner's control at the beginning of the next end step."
  if ((m = s.match(/^(exile (?:all|each) [^.]+)\. return the exiled cards to the battlefield under their owner'?s? control at the beginning of the next end step\.?$/i))) {
    const r = compileFn(`${m[1]}. Return those cards to the battlefield under their owner's control at the beginning of the next end step.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'zone-each' || r.effects[0].to !== 'exile' || r.effects[1].kind !== 'delay') return null;
    return r;
  }
  // Lightning Coils: "if this artifact has five or more charge counters on it, remove all of them from it and create that many … tokens. Exile them at the beginning of the next end step."
  if ((m = s.match(/^if this (artifact|creature|enchantment|permanent) has (\w+) or more ([a-z]+) counters on it, remove all of them from it and create that many ([^.]+? tokens?(?: with [a-z, ]+)?)\. exile them at the beginning of the next end step\.?$/i)) && num(m[2]) != null) {
    const g = compileFn(`If this ${m[1]} has ${m[2]} or more ${m[3]} counters on it, draw a card.`, { sourceName });
    const r = compileFn(`Remove all ${m[3]} counters from this ${m[1]}. Create that many ${m[4]}. Exile them at the beginning of the next end step.`, { sourceName });
    if (!ok(g) || g.effects.length !== 2 || g.effects[0].test !== 'b49-self-counters') return null;
    if (!ok(r) || r.requirements.length || r.effects.length !== 4 || r.effects[0].kind !== 'remove-counter' || r.effects[1].kind !== 'set-x' || r.effects[2].kind !== 'create-token' || r.effects[2].amount !== 'X' || r.effects[3].kind !== 'delay') return null;
    return { effects: [{ ...g.effects[0], skip: r.effects.length }, ...r.effects], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

export function applyB142B(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b142B-sac-unless') {
    const src = bindings.sourceId;
    let done = false;
    if (bindings[effect.yn] === true) {
      const ids = [...new Set([].concat(bindings[effect.cards] || []))];
      const legal = ids.filter(id => {
        const h = locateCardInGame(game, id);
        return h && h.zone === 'battlefield' && id !== src && (h.card.controllerId || h.player?.playerId) === controllerId && cardMatchesFilter(game, h.card, effect.filter);
      });
      if (legal.length >= effect.amount) {
        for (const id of legal.slice(0, effect.amount)) moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${effect.amount} ${effect.filter}s are sacrificed instead.`);
        done = true;
      }
    }
    if (!done) {
      const h = src && locateCardInGame(game, src);
      if (h && h.zone === 'battlefield') { moveCard(game, src, 'graveyard', { moveReason: 'sacrifice', onEvent: emit }); notes.push('It is sacrificed.'); }
    }
    return true;
  }
  return false;
}
