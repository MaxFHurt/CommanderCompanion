// V4 "on theme" by universe (owner decision 8, 6 Dec 2026): lookups over data/universes.json, built by tools/build-universes.mjs.
// Two definitions, never mixed up: by SET (the deck's chosen set codes) and by UNIVERSE (a fictional world such as Spider-Man,
// which spans many products, while one product can hold several worlds). Data only: nothing here changes which card is picked.
// Not wired into files.json yet (Phase 04/08 does that); tests: tools/tests/suite/v4/universes.js.

// Index the data once: printing key "set/cn", set code and oracle id -> universe ids (a universe includes its sub-universes).
function uniIndex(data) {
  const bySet = new Map(),
    byPrint = new Map(),
    byCard = new Map(),
    names = {},
    put = (m, k, id) => {
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(id);
    };
  Object.entries((data && data.universes) || {}).forEach(([id, u]) => {
    names[id] = u.name;
    (u.sets || []).forEach(s => put(bySet, s, id));
    (u.printings || []).forEach(k => put(byPrint, k, id));
    Object.keys(u.cards || {}).forEach(o => put(byCard, o, id));
  });
  const ownSets = id => ((data.universes[id] || {}).sets || []).length > 0;
  return {v: data && data.v, ownSets, bySet, byPrint, byCard, names, parent: id => (data.universes[id] || {}).parent || null, flavor: id => (data.universes[id] || {}).flavor || {}};
}
const uniKey = (set, cn) => String(set || '').toLowerCase() + '/' + String(cn || '');
// Universes a printing shows (by its set, or as a single printing in a mixed product such as a Secret Lair).
function printUniverses(ix, set, cn) {
  const a = ix.bySet.get(String(set || '').toLowerCase()),
    b = ix.byPrint.get(uniKey(set, cn));
  return [...new Set([...(a || []), ...(b || [])])];
}
// Universes a card belongs to as a card (gameplay identity: first printed there), whatever printing is in hand.
function cardUniverses(ix, oid) {
  return [...(ix.byCard.get(oid) || [])];
}
// A deck's default theme from its commander (owner, 6 Dec): the narrowest universe the commander belongs to that has a set of
// its own (Spider-Man: Marvel's Spider-Man), else the broadest it belongs to (Captain America: Marvel). widen = the parent,
// offered as one tap. A commander from no universe: null.
function themeDefault(ix, oid) {
  const us = cardUniverses(ix, oid);
  if (!us.length) return null;
  const depth = id => (ix.parent(id) ? 1 + depth(ix.parent(id)) : 0);
  const byDeep = us.slice().sort((a, b) => depth(b) - depth(a) || a.localeCompare(b));
  const pick = byDeep.find(id => ix.ownSets(id)) || byDeep[byDeep.length - 1];
  return {universes: [pick], widen: ix.parent(pick) || null};
}
// Is this printing on theme for a deck theme {sets: [codes], universes: [ids]}? Says which definition matched, so a chip
// can name it; {set: false, universe: null} when neither did.
function uniOnTheme(ix, p, theme) {
  const sets = new Set(((theme && theme.sets) || []).map(s => String(s).toLowerCase())),
    us = (theme && theme.universes) || [];
  const set = sets.has(String(p.set || '').toLowerCase());
  const pu = printUniverses(ix, p.set, p.cn);
  return {set, universe: us.find(u => pu.includes(u)) || null};
}
// Restrictions by card type ("every creature from the Spider-Man universe; everything else from any legal set"). rules maps a
// card type to {universes: [ids]} and/or {sets: [codes]}. A card with several types must pass the rule of every type it has
// that carries one (an Artifact Creature meets the Creature rule), so a required restriction is never slipped past by a
// second type. A universe rule is met by the card itself (cardUniverses), not by one of its printings showing someone else.
const UNI_TYPES = ['Creature', 'Planeswalker', 'Artifact', 'Enchantment', 'Instant', 'Sorcery', 'Battle', 'Land'];
function uniTypesOf(typeLine) {
  const front = String(typeLine || '').split(' // ')[0].split('—')[0];
  const ts = UNI_TYPES.filter(t => new RegExp('\\b' + t + '\\b').test(front));
  if (ts.includes('Land')) ts.splice(ts.indexOf('Land'), 1, /\bBasic\b/.test(front) ? 'Basic Land' : 'Nonbasic Land');
  return ts;
}
function typeRuleCheck(ix, rules, card) {
  const fails = [];
  uniTypesOf(card.tl).forEach(t => {
    const r = rules && rules[t];
    if (!r) return;
    const okU = !r.universes || !r.universes.length || cardUniverses(ix, card.oid).some(u => r.universes.includes(u));
    const okS = !r.sets || !r.sets.length || (card.sets || []).some(s => r.sets.includes(s));
    if (!(okU && okS)) fails.push(t);
  });
  return {ok: !fails.length, fails};
}
// Cheapest printing against the cheapest on-theme printing (printing-design.md section 5). prints: [{set, cn, usd (cents or
// null), promo?}] for ONE card, from real data only. A printing without a price is never chosen. Returns the two printings and
// a chip when the theme version costs more than the slack (the larger of 50 cents and 25 percent) over the cheapest, or more
// than the budget room left (room, cents; null = no cap). No on-theme printing: no chip (themeKnown false), never a claim.
const THEME_SLACK = {cents: 50, share: 0.25};
function themePick(ix, prints, theme, room, slack) {
  const S = slack || THEME_SLACK,
    priced = (prints || []).filter(p => Number.isInteger(p.usd)),
    best = a => a.slice().sort((x, y) => x.usd - y.usd || !!x.promo - !!y.promo || uniKey(x.set, x.cn).localeCompare(uniKey(y.set, y.cn)))[0] || null;
  const cheapest = best(priced);
  const themed = priced.map(p => Object.assign({}, p, {match: uniOnTheme(ix, p, theme)})).filter(p => p.match.set || p.match.universe);
  const th = best(themed);
  const out = {cheapest, theme: th, themeKnown: !!th, chip: null};
  if (!th || !cheapest || th === cheapest || th.usd === cheapest.usd) return out;
  const diff = th.usd - cheapest.usd,
    over = diff > Math.max(S.cents, Math.round(cheapest.usd * S.share)) || (room != null && th.usd > room);
  if (over) out.chip = {kind: 'theme-over-budget', diff, text: 'Theme version +$' + (diff / 100).toFixed(2)};
  return out;
}

// ----- Phase 08: which printing a deck entry uses, and the chips that explain it -----
// The deck's theme: its own choice (d.theme = {universes, sets}) or the commander's default (themeDefault), widened to the
// parent universe when the player tapped "all of Marvel" (d.themeWide). sets: the deck's preferred sets (set definition).
function deckThemeOf(ix, d, cmdOid) {
  const own = d && d.theme && ((d.theme.universes || []).length || (d.theme.sets || []).length) ? d.theme : null;
  const def = ix && cmdOid ? themeDefault(ix, cmdOid) : null;
  let us = own ? (own.universes || []).slice() : def ? def.universes.slice() : [];
  if (!own && def && d && d.themeWide && def.widen) us = [def.widen];
  const sets = ((own && own.sets) || (d && d.sets) || []).map(x => String(x).toLowerCase());
  return {universes: us, sets, widen: !own && def && !(d && d.themeWide) ? def.widen : null, narrow: !own && def && d && d.themeWide ? def.universes[0] : null};
}
// A card's printings that are on theme for the deck, from data/theme-prints.json (keys only, prices come later). keys:
// "set/cn set/cn" string or array. Printings of a theme set are on theme too, whether or not they show a universe.
function uniThemeKeys(ix, keys, theme) {
  const ks = Array.isArray(keys) ? keys : String(keys || '').split(' ').filter(Boolean);
  return ks.filter(k => {
    const [set, cn] = k.split('/');
    const m = uniOnTheme(ix, {set, cn}, theme);
    return m.set || m.universe;
  });
}
// The printing a deck entry should use and its chips. o: {exact: {key, usd}|null (the player's own pick), cheapest: {key, usd}|null
// (lowest market estimate of any printing, cents), theme: [{key, usd}] (on-theme printings, usd null when unpriced), room:
// cents left under a strict budget or null, prefer: 'theme' (a themed deck) or 'cheapest', slack}. usd values are Scryfall's
// daily market estimates. The pick never goes over the room: a theme version that would is left as a chip to tap.
function printPick(o) {
  const S = o.slack || THEME_SLACK,
    chips = [],
    lim = c => Math.max(S.cents, Math.round(c * S.share)),
    priced = (o.theme || []).filter(p => Number.isInteger(p.usd)).sort((a, b) => a.usd - b.usd || a.key.localeCompare(b.key)),
    th = priced[0] || null,
    known = (o.theme || []).length > 0,
    ch = o.cheapest && Number.isInteger(o.cheapest.usd) ? o.cheapest : null,
    onT = k => (o.theme || []).some(p => p.key === k);
  let use = null,
    why = '';
  if (o.exact) {
    use = o.exact;
    why = 'exact';
  } else if (o.prefer === 'theme' && th && (!ch || th.usd - ch.usd <= lim(ch.usd)) && (o.room == null || th.usd - (ch ? ch.usd : 0) <= o.room)) {
    use = th;
    why = 'theme';
  } else {
    use = ch;
    why = 'cheapest';
  }
  const diff = th && ch ? th.usd - ch.usd : null;
  if (use && onT(use.key)) chips.push({kind: 'on-theme', text: 'On theme'});
  else if (th && use && th.key !== use.key) {
    const over = (ch && diff > lim(ch.usd)) || (o.room != null && diff > o.room);
    chips.push(over ? {kind: 'theme-over', text: 'Theme version +$' + (diff / 100).toFixed(2), diff} : {kind: 'off-theme', text: 'Off-theme printing', diff});
  } else if (known && !th) chips.push({kind: 'off-theme', text: 'Off-theme printing', note: 'the theme version has no price today'});
  else if (!known && o.prefer && o.prefer !== 'none') chips.push({kind: 'no-theme', text: 'No known theme printing', quiet: true});
  if (why === 'exact' && ch && Number.isInteger(use.usd) && use.key !== ch.key && use.usd - ch.usd > lim(ch.usd))
    chips.push({kind: 'cheaper', text: 'Cheaper printing −$' + ((use.usd - ch.usd) / 100).toFixed(2), diff: use.usd - ch.usd});
  return {use, why, theme: th, cheapest: ch, chips};
}
// Deck-level read-out for Confirm & Save: picks are printPick results by card name.
function printSummaryOf(picks) {
  const v = Object.values(picks || {}),
    n = k => v.filter(p => p.chips.some(c => c.kind === k)).length,
    extra = v.reduce((a, p) => a + (p.why !== 'cheapest' && p.use && p.cheapest && Number.isInteger(p.use.usd) ? Math.max(0, p.use.usd - p.cheapest.usd) : 0), 0),
    over = v.filter(p => p.chips.some(c => c.kind === 'theme-over')),
    overCost = over.reduce((a, p) => a + p.chips.find(c => c.kind === 'theme-over').diff, 0);
  const onT = n('on-theme'), off = n('off-theme') + over.length, none = n('no-theme');
  const parts = [];
  if (onT) parts.push(onT + ' on theme' + (extra ? ' (+$' + (extra / 100).toFixed(2) + ' over the cheapest printings)' : ''));
  if (off) parts.push(off + ' off-theme printing' + (off === 1 ? '' : 's') + (over.length ? ', ' + over.length + ' because the theme version is over budget (+$' + (overCost / 100).toFixed(2) + ' for all)' : ''));
  if (none) parts.push(none + ' with no known theme printing');
  if (n('cheaper')) parts.push(n('cheaper') + ' with a cheaper printing available');
  return {uniOnTheme: onT, off, overBudget: over.length, overCost, noTheme: none, cheaper: n('cheaper'), extra, text: parts.length ? parts.join('; ') + '. Prices are daily market estimates.' : 'No printing notes.'};
}

// The data, for the page and the worker: UNI_IX stays null until data/universes.json has loaded (then every lookup works);
// UNI_TP holds data/theme-prints.json (oracle id -> theme printing keys). Never loads under node (the tests pass the data in).
let UNI_IX = null,
  UNI_TP = null,
  UNI_LOAD = null;
function loadUniverses() {
  if (UNI_LOAD || typeof fetch !== 'function' || typeof location === 'undefined') return UNI_LOAD;
  const base = String(location.href).replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  UNI_LOAD = Promise.all(['universes', 'theme-prints'].map(f => fetch(base + 'data/' + f + '.json').then(r => (r.ok ? r.json() : null))))
    .then(([u, t]) => {
      if (u && u.universes) UNI_IX = uniIndex(u);
      if (t && t.cards) UNI_TP = t.cards;
      return UNI_IX;
    })
    .catch(() => (UNI_LOAD = null));
  return UNI_LOAD;
}
if (typeof module !== 'undefined') module.exports = {uniIndex, uniKey, printUniverses, cardUniverses, uniOnTheme, themeDefault, uniTypesOf, typeRuleCheck, themePick, THEME_SLACK, deckThemeOf, uniThemeKeys, printPick, printSummaryOf};
