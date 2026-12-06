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
function onTheme(ix, p, theme) {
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
  const themed = priced.map(p => Object.assign({}, p, {match: onTheme(ix, p, theme)})).filter(p => p.match.set || p.match.universe);
  const th = best(themed);
  const out = {cheapest, theme: th, themeKnown: !!th, chip: null};
  if (!th || !cheapest || th === cheapest || th.usd === cheapest.usd) return out;
  const diff = th.usd - cheapest.usd,
    over = diff > Math.max(S.cents, Math.round(cheapest.usd * S.share)) || (room != null && th.usd > room);
  if (over) out.chip = {kind: 'theme-over-budget', diff, text: 'Theme version +$' + (diff / 100).toFixed(2)};
  return out;
}
if (typeof module !== 'undefined') module.exports = {uniIndex, uniKey, printUniverses, cardUniverses, onTheme, themeDefault, uniTypesOf, typeRuleCheck, themePick, THEME_SLACK};
