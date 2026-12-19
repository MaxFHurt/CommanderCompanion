// Batch 39 (agent A), second pass over the popular by-hand cards. All code here; effects.js has only hook lines.
//  - Token copies with riders: "Create a token that's a copy of target X, except it has haste and "At the beginning of the end step, sacrifice this token."" (Electroduplicate, Heat Shimmer),
//    "except the token has flying and it isn't legendary" (Irenicus's Vile Duplication), "except it's a 1/1 red Balloon creature in addition to its other colors and types and it has flying and haste"
//    (The Jolly Balloon Man), "except it's a 4/4 Hero in addition to its other types" (Ember Island Production), "except it's a 1/1 green Frog" (Croaking Counterpart),
//    "except it enters with an additional +1/+1 counter on it" (Littjara Mirrorlake). Each rider is read by itself; any rider not understood leaves the card by hand.
//  - "Until end of turn, target creature has base power and toughness 4/4, gains all creature types, and gains flying." (Wings of Velis Vel, Glamer Gifter)
import { definitionFor, locateCardInGame, cardMatchesFilter, moveCard } from './effects.js';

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
  // --- Wings of Velis Vel / Glamer Gifter
  if ((m = s.match(new RegExp(`^(?:until end of turn, )?(target creature|that creature) has base power and toughness (\\d+)\\/(\\d+),? (?:and )?gains all creature types(?:,? and gains (${KWRX}(?:(?:, | and |, and )${KWRX})*))?(?: until end of turn)?\\.?$`, 'i')))) {
    const r = compileFn(`${cap(m[1])} has base power and toughness ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    const kws = m[4] ? kwList(m[4]) : [];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.effects[0].power == null || (m[4] && !kwOk(kws))) return null;
    return { effects: [{ ...r.effects[0], keywords: ['Changeling', ...kws.map(kwCap)] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

export function applyB149A(game, controllerId, effect, bindings, notes, emit, run) {
  if (effect.kind === 'b149A-set-name') {
    const h = locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'battlefield') return true;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: null, toughness: null, setName: effect.name }];
    return true;
  }
  return false;
}
