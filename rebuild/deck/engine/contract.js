// ===== V4 build contract and profile versions (V4 Phase 02, owner 6 Dec 2026) =====
// The build contract is the one record of what the player asked for: strategy, budget, colours, sets, creature types,
// required and excluded cards. In Phase 02 it is only READ from the deck's existing fields (contractOf), so nothing the
// generator, upgrades or Fix menus do changes; later phases move them onto it. A deck may carry `d.contract` (written by the
// Deck Architect, Phase 04): its parts override what the old fields say.
//
// Profile versions: `profile.v` says which migrations a saved profile has had. migrateProfile runs the missing steps in
// order, each one only ADDING fields, so an older app reading a newer profile still finds everything it knows. The game
// side (src/data/deck-builder.js) reads only profile.decks, which no step removes or reshapes.
const PROFILE_V = 1;
const PROFILE_STEPS = [
  // 0 -> 1 (V4 Phase 02): unsaved generated decks kept side by side (`drafts`), outside `decks` so the game side never lists
  // them in player setup. Nothing else changes.
  p => {
    if (!Array.isArray(p.drafts)) p.drafts = [];
  }
];
// Bring a saved profile up to PROFILE_V in place; returns the number of steps run. A profile from a newer app is left as it is.
function migrateProfile(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.decks)) return 0;
  const from = Number.isInteger(p.v) && p.v > 0 ? p.v : 0;
  if (from >= PROFILE_V) {
    if (!Array.isArray(p.drafts)) p.drafts = []; // a newer profile written without drafts: still give the field its shape
    return 0;
  }
  for (let i = from; i < PROFILE_V; i++) PROFILE_STEPS[i](p);
  p.v = PROFILE_V;
  return PROFILE_V - from;
}
const CONTRACT_V = 1;
// The deck's build contract, read from its fields (and d.contract where set). A pure read: the deck is not changed.
function contractOf(d) {
  if (!d) return null;
  const cap = typeof TIERS !== 'undefined' && TIERS[d.tier] ? TIERS[d.tier].cap : null,
    b = d.budget && typeof d.budget === 'object' ? d.budget : null,
    total = b && +b.total > 0 ? +b.total : null,
    mode = (list, must) => (!(list || []).length ? 'any' : must ? 'only' : 'prefer');
  const k = {
    v: CONTRACT_V,
    format: d.format || 'commander',
    commander: d.commander || '',
    partner: d.partner || '',
    strategy: {
      aims: (d.aims || []).slice(),
      chosen: !!d.aimLocked, // the player picked them; otherwise the app did (EDHREC themes or detected mechanics)
      themeFirst: !!d.themeFirst,
      tribe: d.tribe || ''
    },
    budget: {
      level: d.tier || 'budget',
      perCard: cap != null && isFinite(cap) ? cap : null,
      total,
      unlimited: total == null && !(cap != null && isFinite(cap)),
      strict: false, // Phase 04 adds strict budgets; until then a total is a target (fitBudget says when it is missed)
      commanderOwned: !!(b && b.cmdOwned)
    },
    colors: (d.colors || []).slice(),
    sets: {codes: (d.sets || []).slice(), mode: mode(d.sets, d.setsMust)},
    creatureTypes: {types: (d.types || []).slice(), mode: mode(d.types, d.typesMust)},
    keywords: {keys: (d.keys || []).slice(), mode: mode(d.keys, d.keysMust)},
    required: (d.cards || []).filter(e => e && e.l).map(e => e.n),
    excluded: (d.dismissed || []).slice(),
    player: d.player || ''
  };
  const o = d.contract && typeof d.contract === 'object' ? d.contract : null;
  if (o)
    for (const key of Object.keys(o)) {
      if (key === 'v') continue;
      const x = o[key];
      k[key] = x && typeof x === 'object' && !Array.isArray(x) && k[key] && typeof k[key] === 'object' && !Array.isArray(k[key]) ? Object.assign({}, k[key], x) : x;
    }
  return k;
}
