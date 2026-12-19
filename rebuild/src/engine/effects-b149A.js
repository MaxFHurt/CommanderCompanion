// Batch 39 (agent A), second pass over the popular by-hand cards. All code here; effects.js has only hook lines.
//  - Token copies with riders: "Create a token that's a copy of target X, except it has haste and "At the beginning of the end step, sacrifice this token."" (Electroduplicate, Heat Shimmer),
//    "except the token has flying and it isn't legendary" (Irenicus's Vile Duplication), "except it's a 1/1 red Balloon creature in addition to its other colors and types and it has flying and haste"
//    (The Jolly Balloon Man), "except it's a 4/4 Hero in addition to its other types" (Ember Island Production), "except it's a 1/1 green Frog" (Croaking Counterpart),
//    "except it enters with an additional +1/+1 counter on it" (Littjara Mirrorlake). Each rider is read by itself; any rider not understood leaves the card by hand.
//  - "Until end of turn, target creature has base power and toughness 4/4, gains all creature types, and gains flying." (Wings of Velis Vel, Glamer Gifter)
import { definitionFor, locateCardInGame, cardMatchesFilter, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { withOverlay } from './overlay.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/[’‘]/g, "'");
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const KW = ['flying', 'haste', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'first strike', 'menace', 'reach', 'indestructible', 'hexproof'];
const KWRX = `(?:${KW.join('|')})`;
const kwList = s => String(s || '').toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean);
const kwOk = list => list.length > 0 && list.every(k => KW.includes(k));
const kwCap = k => k.split(' ').map(cap).join(' ');
const SORC = '(?: activate only as a sorcery\\.?)?';
const END_STEP = { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true } };

/** The riders after "except": [{kind, ...}] or null when any part is not understood. */
function readRiders(text) {
  let s = String(text || '').trim().replace(/\.$/, '');
  let end = null;
  const q = s.match(/\s*(?:and )?"At the beginning of the end step, (sacrifice|exile) this token\.?"$/i);
  if (q) { end = q[1].toLowerCase(); s = s.slice(0, q.index).replace(/,?\s*(?:and)?\s*$/i, '').trim(); }
  const out = { keywords: [], nonlegendary: false, power: null, toughness: null, addTypes: [], subtypes: [], addColors: [], colors: null, replaceSubtypes: false, counters: 0, name: null, end };
  if (!s) return end ? out : null;
  for (const part of s.split(/,? and (?=(?:it|the token)\b)/i)) {
    const p = part.trim();
    let m;
    if ((m = p.match(new RegExp(`^(?:it|the token) has (${KWRX}(?:(?:, | and |, and )${KWRX})*)$`, 'i')))) {
      const l = kwList(m[1]); if (!kwOk(l)) return null; out.keywords.push(...l.map(kwCap));
    } else if (/^(?:it|the token) (?:isn'?t|is not) legendary$|^it'?s not legendary$/i.test(p)) out.nonlegendary = true;
    else if ((m = p.match(/^its name is ([A-Z][A-Za-z' -]*[A-Za-z])$/))) out.name = m[1];
    else if ((m = p.match(/^it enters with an additional \+1\/\+1 counter on it$/i))) out.counters += 1;
    else if ((m = p.match(new RegExp(`^(?:it'?s|the token is) an? (\\d+)\\/(\\d+) ((?:(?:white|blue|black|red|green) )*)([A-Z][a-z]+)((?: artifact| enchantment)*)( creature)?(?: with (${KWRX}(?:(?:, | and |, and )${KWRX})*))? in addition to its other (colors and )?types$`, 'i'))))
      out.power = m[1], out.toughness = m[2], rider3(out, m);
    else if ((m = p.match(/^it'?s an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+)$/i)) && !/^(?:artifact|enchantment|creature)$/i.test(m[4])) {
      out.power = m[1]; out.toughness = m[2]; out.colors = [COLOR[m[3].toLowerCase()]]; out.subtypes = [m[4]]; out.replaceSubtypes = true;
    } else return null;
    if (out.bad) return null;
  }
  return out;
}
function rider3(out, m) {
  const cols = (m[3].match(/\b(?:white|blue|black|red|green)\b/gi) || []).map(w => COLOR[w.toLowerCase()]);
  if (cols.length && !m[8]) { out.bad = true; return; }   // a colour without "colors and" would replace the colours: not read
  out.addColors.push(...cols);
  out.subtypes.push(m[4]);
  for (const t of (m[5] || '').trim().split(/\s+/).filter(Boolean)) out.addTypes.push(cap(t.toLowerCase()));
  if (m[6]) out.addTypes.push('Creature');
  if (m[7]) { const l = kwList(m[7]); if (!kwOk(l)) { out.bad = true; return; } out.keywords.push(...l.map(kwCap)); }
}


// ---------------------------------------------------------------------------------------------------------------------------------
// One clause (compileSingleClauseRaw hook). reqCount numbers the binds of new requirements.
export const QUICK_B149A = /^(?:destroy target artifact, target creature, target enchantment, and target land$|return up to two target instant and\/or sorcery cards from your graveyard to your hand$|for each opponent, (?:you )?create |draw a card for each creature you control with (?:toughness greater than its power|power greater than its toughness)$|you gain life equal to the number of \w+ on the battlefield plus the number of \w+ on the battlefield$|tap all lands target player controls and that player loses all unspent mana$|draw cards equal to the number of cards in target opponent's hand$|put a \+1\/\+1 counter on target creature you control, then it deals damage equal to its power to target |(?:it|this creature|[A-Z][\w' ,-]*?) deals \w+ damage to target [^,]+? and \w+ damage to (?:up to one )?target |destroy up to one target creature and target player mills \w+ cards?$|earthbend \w+, then earthbend \w+$|(?:it|this creature|[A-Z][\w' ,-]*?) deals \w+ damage to target creature and X damage to that creature's controller, where X is the number of \w+ you control$)/i;

const COMMA_B149A = /^(?:for each opponent, (?:you )?create |put a \+1\/\+1 counter on target creature you control, then it deals damage equal to its power to target |earthbend \w+, then earthbend \w+$|destroy up to one target creature and target player mills |(?:it|this creature|[A-Z][\w' ,-]*?) deals \w+ damage to target creature and X damage to that creature's controller, where X is )/i;
const shift = (r, off) => {
  if (!off) return r;
  const bump = b => b.replace(/\d+$/, n => String(Number(n) + off));
  return JSON.parse(JSON.stringify(r).replace(/"((?:target|player|multi|dig|stack|graveMulti)\d+)"/g, (_, b) => `"${bump(b)}"`).replace(/"controllerOf((?:target|player)\d+)"/g, (_, b) => `"controllerOf${bump(b)}"`));
};
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
/** Two clauses that each read on their own (one requirement or none each) become one, the second one's binds moved past the first's. */
function mergeTwo(compileFn, sourceName, reqCount, a, b) {
  const r1 = compileFn(a, { sourceName }), r2 = compileFn(b, { sourceName });
  if (!ok(r1) || !ok(r2) || r1.requirements.length > 1 || r2.requirements.length > 1) return null;
  const s1 = shift(r1, reqCount), s2 = shift(r2, reqCount + r1.requirements.length);
  return { effects: [...s1.effects, ...s2.effects], requirements: [...s1.requirements, ...s2.requirements] };
}

export function compileB149A(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  // --- Decimate: four separate targets, each destroyed (a missing one does not stop the others)
  if (/^destroy target artifact, target creature, target enchantment, and target land$/i.test(t)) {
    const kinds = ['artifact', 'creature', 'enchantment', 'land'];
    return { effects: kinds.map((k, i) => ({ kind: 'destroy', bind: `target${reqCount + i}` })), requirements: kinds.map((k, i) => ({ kind: 'target', bind: `target${reqCount + i}`, scope: `target ${k}`, label: `target ${k}` })) };
  }
  // --- Scholar of the Ages: "instant and/or sorcery" is "instant or sorcery"
  if (compileFn && /^return up to two target instant and\/or sorcery cards from your graveyard to your hand$/i.test(t)) {
    const r = compileFn('Return up to two target instant or sorcery cards from your graveyard to your hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1) return null;
    return { effects: shift(r, reqCount).effects, requirements: shift(r, reqCount).requirements };
  }
  // --- Endless Ranks of HYDRA: "For each opponent, you create a 2/1 black Villain creature token with menace."
  if (compileFn && (m = t.match(/^for each opponent, (?:you )?create (an? \d+\/\d+ [^.,]+? creature tokens?(?: with [a-z, ]+)?)$/i)) && !/\b(?:unless|tapped|attacking|copy|for each|that)\b/i.test(m[1])) {
    const r = compileFn(`Create ${m[1]} for each opponent you have.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount?.kind !== 'opponents' || r.requirements.length) return null;
    return { effects: r.effects, requirements: [] };
  }
  // --- Plagon: a count of my creatures by a comparison of their own toughness and power
  if ((m = t.match(/^draw a card for each creature you control with (toughness greater than its power|power greater than its toughness)$/i)))
    return { effects: [{ kind: 'b149A-draw-cmp', mode: /^toughness/i.test(m[1]) ? 'toughness>power' : 'power>toughness' }], requirements: [] };
  // --- War Report: two counts of permanents on the battlefield, added
  if ((m = t.match(/^you gain life equal to the number of (creatures|artifacts|lands|enchantments) on the battlefield plus the number of (creatures|artifacts|lands|enchantments) on the battlefield$/i)))
    return { effects: [{ kind: 'b149A-life-sum', filters: [m[1].toLowerCase().replace(/s$/, ''), m[2].toLowerCase().replace(/s$/, '')] }], requirements: [] };
  // --- Mana Short
  if (compileFn && /^tap all lands target player controls and that player loses all unspent mana$/i.test(t)) {
    const r = compileFn('Tap all lands target player controls.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap-each' || r.requirements.length !== 1) return null;
    const s = shift(r, reqCount);
    return { effects: [...s.effects, { kind: 'b149A-empty-pool', playerBind: s.effects[0].playerBind }], requirements: s.requirements };
  }
  // --- Recurring Insight: the number of cards in the chosen opponent's hand
  if (compileFn && /^draw cards equal to the number of cards in target opponent's hand$/i.test(t)) {
    const r = compileFn("Target opponent loses life equal to the number of cards in their hand.", { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'life' || r.requirements.length !== 1) return null;
    const s = shift(r, reqCount);
    return { effects: [s.effects[0], { kind: 'draw', scope: 'you', amount: 'X' }], requirements: s.requirements };
  }
  // --- Knockout Maneuver: the +1/+1 counter first, then its (new) power is the damage
  if (compileFn && (m = t.match(/^(put a \+1\/\+1 counter on target creature you control), then it deals damage equal to its power to (target creature an opponent controls)$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`It deals damage equal to its power to ${m[2]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'damage-from-selected-creature' || b.requirements.length !== 1) return null;
    const s1 = shift(a, reqCount), s2 = shift(b, reqCount + 1);
    return { effects: [s1.effects[0], { ...s2.effects[0], sourceBind: s1.effects[0].bind }], requirements: [...s1.requirements, ...s2.requirements] };
  }
  // --- Burning Sun's Avatar: "it deals 3 damage to target opponent or planeswalker and 3 damage to up to one target creature"
  if (compileFn && (m = t.match(/^(it|this creature|[A-Z][\w' ,-]*?) deals (\w+) damage to (target [^,]+?) and (\w+) damage to ((?:up to one )?target .+)$/)) && !/\bthat\b/i.test(m[3] + m[5]) && num(m[2]) && num(m[4])) {
    const who = /^it$/i.test(m[1]) ? 'This creature' : m[1];
    return mergeTwo(compileFn, sourceName, reqCount, `${who} deals ${m[2]} damage to ${m[3]}.`, `${who} deals ${m[4]} damage to ${m[5]}.`);
  }
  // --- Necron Deathmark
  if (compileFn && (m = t.match(/^(destroy up to one target creature) and (target player mills \w+ cards?)$/i)))
    return mergeTwo(compileFn, sourceName, reqCount, `${cap(m[1])}.`, `${cap(m[2])}.`);
  // --- Dai Li Agents / Cracked Earth Technique: two earthbends, each on its own land
  if (compileFn && (m = t.match(/^earthbend (\w+), then earthbend (\w+)$/i)) && num(m[1]) && num(m[2]))
    return mergeTwo(compileFn, sourceName, reqCount, `Earthbend ${m[1]}.`, `Then earthbend ${m[2]}.`);
  // --- Judgment Bolt / Chandra: "N damage to target creature and X damage to that creature's controller, where X is the number of Equipment you control"
  if (compileFn && (m = t.match(/^(it|this creature|[A-Z][\w' ,-]*?) deals (\w+) damage to target creature and X damage to that creature's controller, where X is (the number of \w+ you control)$/)) && num(m[2])) {
    const who = /^it$/i.test(m[1]) ? 'This creature' : m[1];
    const a = compileFn(`${who} deals ${m[2]} damage to target creature and 1 damage to that creature's controller.`, { sourceName });
    const cnt = compileFn(`You gain life equal to ${m[3]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 3 || a.effects[2].kind !== 'damage' || a.effects[2].amount !== 1 || a.effects[0].kind !== 'remember-controller' || !ok(cnt) || cnt.effects.length !== 1 || cnt.effects[0].kind !== 'life') return null;
    const s = shift(a, reqCount);
    return { effects: [s.effects[0], s.effects[1], { ...s.effects[2], amount: cnt.effects[0].amount }], requirements: s.requirements };
  }
  return null;
}

/** Whole text (compileEffectText hook). */
export function wholeB149A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Token copies with riders
  if ((m = s.match(new RegExp(`^create a token that's a copy of (target [^,.]+?|another target [^,.]+?), except (.+?)\\.?((?: it gains haste until end of turn\\.)?)((?: sacrifice it at the beginning of the next end step\\.?)?)${SORC}$`, 'i')))) {
    const rid = readRiders(m[2].replace(/\.$/, ''));
    if (!rid) return null;
    const gainsHaste = !!m[3], afterSac = /sacrifice it/i.test(m[4] || '');
    if (afterSac && rid.end) return null;
    if (!rid.end && !rid.power && !rid.name && !rid.counters && !rid.colors && !rid.addColors.length && !rid.subtypes.length && rid.keywords.every(k => k === 'Haste') && !gainsHaste) return null;   // haste / not legendary alone: the older reading (Kiki-Jiki) stays
    const base = compileFn(`Create a token that's a copy of ${m[1]}.`, { sourceName });
    if (!ok(base) || base.effects.length !== 1 || base.effects[0].kind !== 'copy-token' || base.requirements.length !== 1 || base.requirements[0].kind !== 'target') return null;
    const copy = { ...base.effects[0] };
    const ex = {};
    if (rid.nonlegendary) ex.nonlegendary = true;
    if (rid.keywords.includes('Haste')) ex.haste = true;
    if (Object.keys(ex).length) copy.except = ex;
    const fx = [copy];
    if (rid.power != null || rid.keywords.length || rid.addTypes.length || rid.subtypes.length || rid.addColors.length || rid.colors)
      fx.push({ kind: 'animate', bind: '__lastMade', power: rid.power, toughness: rid.toughness, addTypes: rid.addTypes, subtypes: rid.subtypes, ...(rid.replaceSubtypes ? { replaceSubtypes: true } : {}), keywords: rid.keywords, colors: rid.colors, ...(rid.addColors.length ? { addColors: rid.addColors } : {}), expires: null });
    if (rid.name) fx.push({ kind: 'b149A-set-name', bind: '__lastMade', name: rid.name });
    if (gainsHaste) fx.push({ kind: 'grant-keyword', bind: '__lastMade', keyword: 'haste', enabled: true, expires: 'cleanup' });
    if (rid.counters) fx.push({ kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: rid.counters });
    const end = rid.end || (afterSac ? 'sacrifice' : null);
    if (end) fx.push({ ...END_STEP, effects: [{ kind: end === 'sacrifice' ? 'sacrifice-ids' : 'exile-ids', fromBind: '__recent' }], requirements: [] });
    return { effects: fx, requirements: base.requirements, unsupported: [], supported: true };
  }

  // --- Clauses with a comma ("For each opponent, …", "…, then …", "…, where X is …") are cut apart before the clause readers see them: read here as the first sentence.
  if (!/"/.test(s) && (m = s.match(/^(.+?\.)(?: (.+))?$/)) && COMMA_B149A.test(m[1].replace(/\.$/, ''))) {
    const first = compileB149A(m[1], 0, sourceName, compileFn);
    if (!first) return null;
    if (!m[2]) return { ...first, unsupported: [], supported: true };
    if (/\b(?:it|its|that|those|them|they|their)\b/i.test(m[2])) return null;   // a pronoun in the rest could point at the first sentence's targets
    const rest = compileFn(m[2], { sourceName });
    if (!ok(rest) || (rest.requirements || []).some(r => /^(?:target|player|multi|graveMulti|dig|stack)/.test(String(r.bind || '')))) return null;
    return { effects: [...first.effects, ...rest.effects], requirements: [...first.requirements, ...rest.requirements], unsupported: [], supported: true };
  }
  // --- Wings of Velis Vel / Glamer Gifter
  if ((m = s.match(new RegExp(`^(?:until end of turn, )?(target creature|that creature) has base power and toughness (\\d+)\\/(\\d+),? (?:and )?gains all creature types(?:,? and gains (${KWRX}(?:(?:, | and |, and )${KWRX})*))?(?: until end of turn)?\\.?$`, 'i')))) {
    const r = compileFn(`${cap(m[1])} has base power and toughness ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    const kws = m[4] ? kwList(m[4]) : [];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.effects[0].power == null || (m[4] && !kwOk(kws))) return null;
    return { effects: [{ ...r.effects[0], keywords: ['Changeling', ...kws.map(kwCap)] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

const onBattlefield = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, pid: c.controllerId || p.playerId })));

export function applyB149A(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b149A-draw-cmp') {
    const n = onBattlefield(game).filter(({ c, pid }) => {
      if (pid !== controllerId) return false;
      const d = withOverlay(c, definitionFor(game, c));
      if (!/\bCreature\b/.test(String(d?.typeLine || ''))) return false;
      const p = effectivePower(c, d, game), t = effectiveToughness(c, d, game);
      return effect.mode === 'toughness>power' ? t > p : p > t;
    }).length;
    notes.push(`${n} creature${n === 1 ? '' : 's'} you control ${n === 1 ? 'has' : 'have'} ${effect.mode === 'toughness>power' ? 'toughness greater than power' : 'power greater than toughness'}.`);
    if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  if (effect.kind === 'b149A-life-sum') {
    const bf = onBattlefield(game);
    const n = effect.filters.reduce((a, f) => a + bf.filter(({ c }) => cardMatchesFilter(game, c, f)).length, 0);
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
    notes.push(`${n} permanent${n === 1 ? '' : 's'} counted.`);
    return true;
  }
  if (effect.kind === 'b149A-empty-pool') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) return true;
    p.mana = p.mana || {};
    p.mana.floating = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    notes.push(`${p.displayName} loses all unspent mana.`);
    return true;
  }
  if (effect.kind === 'b149A-set-name') {
    const h = locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'battlefield') return true;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: null, toughness: null, setName: effect.name }];
    return true;
  }
  return false;
}
