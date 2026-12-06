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

// ---------- V4 Buy List: the cart (owner, 6 Dec: "Export Confirmed Purchases" for TCGplayer Mass Entry) ----------
// Only cards the player confirmed (each deck's `want` list, which the player fills; the upgrade options per slot are the
// separate Compare Options list and never reach the cart). Across the decks kept built at the same time, copies needed are
// added up and the owned copies subtracted once. Cards marked bought are left out. TCGplayer Mass Entry reads one card per
// line, "1 Lightning Bolt [SLD] 84": set code plus collector number pins the printing. A chosen printing the export cannot
// pin for certain is kept as far as known and flagged for the player to pick by hand, never swapped for another version.
const CART_RISKY_SET = /^(?:p[a-z0-9]{3}|plst|plist|sld[a-z0-9]+|mb[0-9]|ulst|wc[0-9]{2}|ced|cei|30a)$/;
function cartOf(decks, owned, opts) {
  const o = opts || {},
    have = new Map(),
    need = new Map();
  Object.keys(owned || {}).forEach(n => {
    const k = keyOf(n);
    have.set(k, (have.get(k) || 0) + (+owned[n] || 0));
  });
  const bought = new Set();
  (decks || []).forEach(d => (d.bought || []).forEach(n => bought.add(keyOf(n))));
  (o.other || []).concat(...(decks || []).map(d => d.want || [])).forEach(x => {
    if (x && x.n && !isBasic(x.n) && !bought.has(keyOf(x.n))) need.has(keyOf(x.n)) || need.set(keyOf(x.n), {n: (find(x.n) || {n: x.n}).n, q: 0, pr: []});
  });
  // copies needed: per deck, the larger of the copies it runs and the copies the player asked for; cards for no deck add theirs
  (decks || []).forEach(d => {
    const per = new Map();
    (d.cards || []).forEach(e => {
      const k = keyOf(e.n);
      if (need.has(k)) per.set(k, Math.max(per.get(k) || 0, 0) + (e.q || 1));
    });
    (d.want || []).forEach(x => {
      const k = keyOf(x.n);
      if (need.has(k)) per.set(k, Math.max(per.get(k) || 0, x.q || 1));
    });
    per.forEach((q, k) => (need.get(k).q += q));
    (d.want || []).concat((d.cards || []).filter(e => e.psc)).forEach(x => need.has(keyOf(x.n)) && need.get(keyOf(x.n)).pr.push(x));
  });
  (o.other || []).forEach(x => {
    const k = keyOf(x.n);
    if (need.has(k)) {
      need.get(k).q += x.q || 1;
      need.get(k).pr.push(x);
    }
  });
  const lines = [];
  need.forEach((v, k) => {
    const q = v.q - (have.get(k) || 0);
    if (q <= 0) return;
    // the printing: a chosen one on a buy-list entry first, then one recorded on a deck entry
    const P = v.pr.filter(x => x.psc || x.pid || x.ps),
      sel = P.find(x => x.pid || x.ps) || P[0],
      L = {n: v.n, q, set: '', cn: '', flag: ''};
    if (sel) {
      L.set = String(sel.psc || '').toUpperCase();
      L.cn = String(sel.pcn || '');
      const codes = new Set(P.filter(x => x.psc).map(x => x.psc.toLowerCase() + ' ' + (x.pcn || '')));
      if (!L.set) L.flag = 'printing chosen (' + (sel.ps || 'a printing') + ') but its set code is not known';
      else if (!L.cn) L.flag = 'set known, card number not known';
      else if (CART_RISKY_SET.test(L.set.toLowerCase()) || !/^[0-9]+[a-z]?$/i.test(L.cn)) L.flag = 'promo or special set: check the version on TCGplayer';
      else if (codes.size > 1) L.flag = 'your decks chose different printings';
      if (sel.f && sel.f !== 'nonfoil') L.flag = (L.flag ? L.flag + '; ' : '') + sel.f + ': Mass Entry cannot ask for a finish';
    }
    lines.push(L);
  });
  lines.sort((a, b) => a.n.localeCompare(b.n));
  const text = lines.map(L => L.q + ' ' + L.n + (L.set ? ' [' + L.set + ']' + (L.cn ? ' ' + L.cn : '') : '')).join('\n');
  return {lines, text, flagged: lines.filter(L => L.flag)};
}
