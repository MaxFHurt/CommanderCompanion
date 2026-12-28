// ===== The deck's goal (owner, 25 Dec: "Add them all"): what the Generate window promises before a build, and the "Does it match?"
// check on the finished deck. Both read a real deck with goalRead, so the promise is the deck the button opens (ui/storage.js
// genPrefetch builds it ahead) and the check compares like with like. Runs on the background core (work.js, kind 'finish').
// Shown by ui/plansum.js. =====

// A generated deck's strength finish and the health check after it (moved from ui/storage.js genRun1 so the background core can run
// it for the deck built ahead). keep: the player's own cards (keys). Returns what strFinish returned.
function genFinish(nd, fill, keep, ownAll) {
  // the player's must-include cards stay through the finish too
  keep = new Set(keep || []);
  ((nd.contract && nd.contract.required) || []).forEach(n => keep.add(keyOf(n)));
  (nd.stratKeep || []).forEach(n => keep.add(keyOf(n))); // a picked strategy's share (engine/strats.js stratFloor)
  const str = strFinish(nd, fill, keep);
  // the strength finish swaps cards too: the deck is checked for health again after it (owner, 7 Dec; engine/mana.js)
  const ho = {own: ownAll || new Set(), keep: [...keep].concat((nd.archLast && nd.archLast.combo && nd.archLast.combo.names) || [])}, // + the wanted combo's pieces
    // the role, land and curve checks only: practice games would hold the page up (the build's own finish already ran them)
    h1 = healthFinish(nd, ho);
  if (h1.length) nd.healthFin = {swaps: ((nd.healthFin || {}).swaps || 0) + h1.length, left: h1.left || []};
  // then the checks practice games measure (mana, ways to win): the strength finish can take out a finisher the build's own check
  // had counted, and nothing looked again (UP.hEnd)
  if (UP.hEnd) {
    const was = nd.cards.map(e => Object.assign({}, e)),
      n0 = healthFails(nd, evaluateDeck(nd)).length,
      h2 = n0 ? healthFinish(nd, Object.assign({eval: true, max: 6}, ho)) : [];
    // swaps that leave as many checks failing are taken back
    if (h2.length && healthFails(nd, evaluateDeck(nd)).length >= n0) {
      nd.cards = was;
      h2.length = 0;
    }
    if (h2.length || (h2.left || []).length) nd.healthFin = {swaps: ((nd.healthFin || {}).swaps || 0) + h2.length, left: h2.left || []};
  }
  return str;
}
// Deck power, 0-100: the deck's score between this plan's weakest cheap deck and its Apex build (ui/upgrades.js powerOf reads it too)
function refOrder(T) {
  return T && {budget: T.budget, mid: Math.max(T.mid, T.budget), apex: Math.max(T.apex, T.mid, T.budget)};
}
function goalPower(d0) {
  const d = JSON.parse(JSON.stringify(d0));
  d.refPin = {cmd: d.commander + '|' + (d.partner || ''), cards: d.cards.map(e => [e.n, e.q])}; // as the page pins a deck it sees for the first time
  const str = strengthOn(d),
    ar = apexRef(d);
  goalPower.ref = ar; // strengthRef reads it where the page would ask apexFor
  try {
    const e = evaluateDeck(d, {games: 300, apex: ar, str});
    let T0r = null;
    if (e.str)
      try {
        T0r = strRefParts(d, strengthRef(d));
      } catch (x) {}
    if (!T0r) T0r = refScores(d, ar);
    const T0 = refOrder(T0r);
    if (!T0 || !(T0.apex > 0)) return null;
    const lo = T0r.floor != null && T0r.floor < T0.apex ? T0r.floor : 0;
    return powerAt(e.exact, lo, T0.apex); // engine/strength.js
  } finally {
    goalPower.ref = null;
  }
}
const GOAL_GAMES = 200; // seeded test games for the speed: the same deck always reads the same
// The cards of one mechanic: how many the deck runs, and how many the average deck its players build for that theme runs (the sum of
// their play rates on its page), 0 when there is no page to count from.
const GOAL_FIT = 0.7;
function goalCount(d, a) {
  let have = 0;
  const names = [];
  (d.cards || []).forEach(e => {
    const c = find(e.n);
    if (!c || tags(c).land || matchAim(c, a, d.tribe) < GOAL_FIT) return;
    have += e.q || 1;
    names.push(c.n);
  });
  let want = 0;
  const m = isEdhAim(a) && EDH.key === d.commander && EDH.tmap && EDH.tmap[a.slice(4)];
  if (m)
    m.forEach((x, k) => {
      const c = IDX.get(k);
      if (c && !tags(c).land && matchAim(c, a, d.tribe) >= GOAL_FIT) want += Math.min(1, x.inc);
    });
  return {a, have, want: Math.round(want), names};
}
// The cards the deck is built around: the strongest plan cards that are the plan's own (played far more in that theme than in the
// commander's other decks), one for each mechanic and two for the first, then the next best. No staples, no plain mana. The
// player's must-includes come first.
const GOAL_KEYS = 4;
// Cards ranked for one mechanic: how well they fit it, how good they are, and how much more its players run them.
function goalRank(d, a, cards) {
  const m = isEdhAim(a) && EDH.tmap && EDH.tmap[a.slice(4)],
    str = strengthOn(d),
    ctx = ctxOf(d);
  return cards
    .map(c => {
      const x = m && edhOf(m, c);
      // a card whose own text does the mechanic comes before one its players merely run a lot; removal, counterspells and tutors every deck
      // plays (Swords to Plowshares in an infect deck) are not what a deck is built around
      const edh = isEdhAim(a),
        own = !edh || ownAim(c, a.slice(4), ctx),
        f = Math.max(matchAim(c, a, d.tribe), edh && own ? GOAL_FIT : 0), // a theme page lists only the most played cards
        job = !own && ['removal', 'wipe', 'counter', 'tutor'].some(k => tags(c).roles.has(k));
      return {c, v: f < GOAL_FIT || job ? 0 : (own ? 1 : 0.35) * f * (0.3 + pfQual(c, d, str)) * (m ? (x ? 0.3 + Math.max(0, Math.min(1, x.syn)) + x.inc : 0.2) : 1)};
    })
    .filter(r => r.v > 0)
    .sort((p, q) => q.v - p.v)
    .map(r => r.c);
}
const goalPlain = c => tags(c).land || isBasic(c.n) || CORE.has(c._n) || tags(c).roles.has('ramp'); // never a card a deck is built around
function goalKeys(d, aims) {
  const req = new Set(((d.contract && d.contract.required) || []).map(norm)),
    all = (d.cards || []).map(e => find(e.n)).filter(Boolean),
    rows = all.filter(c => !goalPlain(c)),
    out = [],
    add = c => c && out.length < GOAL_KEYS && !out.includes(c.n) && out.push(c.n);
  all.filter(c => req.has(c._n)).forEach(add);
  const L = (aims || []).map(a => goalRank(d, a, rows)),
    next = l => add(l.find(c => !out.includes(c.n)));
  if (L[0] && L.length < GOAL_KEYS) next(L[0]);
  for (let i = 0; i < GOAL_KEYS && out.length < GOAL_KEYS; i++) L.forEach(next);
  return out;
}
// Other cards for a key card's place: the best of the same mechanic the deck does not run, legal, inside the player's rules, and no
// dearer than the card it replaces plus what the budget has left (o.room; Infinity without one). At most n.
function goalSwaps(d, name, n, o) {
  const c0 = find(name),
    aims = (d.aims || []).slice(0, AIM_PICK_MAX),
    a = aims.find(x => matchAim(c0, x, d.tribe) >= GOAL_FIT) || aims[0],
    inD = new Set((d.cards || []).map(e => (find(e.n) || {})._n).concat([d.commander, d.partner].filter(Boolean).map(norm))),
    ident = ctxOf(d).ident,
    own = o.own,
    price = c => (own.has(c._n) ? 0 : c.p == null ? Infinity : c.p),
    cap = o.room === Infinity ? Infinity : price(c0) + Math.max(0, o.room);
  if (!a) return [];
  const pool = new Map(),
    take = m => m && m.forEach((x, k) => (c => c && pool.set(c._n, c))(IDX.get(k)));
  if (isEdhAim(a)) take(EDH.tmap && EDH.tmap[a.slice(4)]);
  take(EDH.map);
  const ok = c => !inD.has(c._n) && !goalPlain(c) && legalIn(c, 'commander') && c.ci.every(z => ident.includes(z)) && mustOk(c, d) && (cap === Infinity || price(c) <= cap);
  let L = goalRank(d, a, [...pool.values()].filter(ok));
  // little play data (a new commander): look through every card
  if (L.length < n) L = L.concat(goalRank(d, a, LIB.filter(c => !pool.has(c._n) && ok(c))));
  return L.slice(0, n).map(c => c.n);
}
// How far two themes of one commander go together, 0-1: how often decks built for one also run the other's 25 most typical cards,
// both ways round (their EDHREC theme pages, A and B). Measured 25 Dec: Atraxa infect + proliferate 0.84, infect + planeswalkers
// 0.30; Korvold aristocrats + tokens 0.91, aristocrats + lands 0.45; Heroes in a Half Shell's themes all 0.65 and up.
const GOAL_GOOD = 0.75,
  GOAL_APART = 0.55;
function goalFit(A, B) {
  if (!A || !B || !A.size || !B.size) return null;
  const side = (x, y) => {
    const L = [...x]
      .filter(([k, v]) => v.inc >= 0.2 && !CORE.has(k) && (c => !!c && !tags(c).land && !tags(c).roles.has('ramp'))(IDX.get(k)))
      .sort((p, q) => q[1].inc + Math.max(0, q[1].syn) - p[1].inc - Math.max(0, p[1].syn))
      .slice(0, 25);
    const all = L.reduce((t, r) => t + r[1].inc, 0);
    return L.length < 8 ? null : L.reduce((t, [k, v]) => t + Math.min(v.inc, (y.get(k) || {inc: 0}).inc), 0) / all;
  };
  const p = side(A, B),
    q = side(B, A);
  return p == null || q == null ? null : (p + q) / 2;
}
// Everything the window promises, read from a whole deck. own: the player's cards (free).
function goalRead(d, own, o) {
  o = o || {};
  const aims = (d.aims || []).slice(0, AIM_PICK_MAX),
    ident = ctxOf(d).ident,
    price = n => {
      const c = find(n);
      return !c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0;
    },
    lands = d.cards.filter(e => {
      const c = find(e.n);
      return c && tags(c).land;
    }),
    spells = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land),
    J = judgeGames(d, GOAL_GAMES, 1),
    W = winCheck(d),
    sim = simulate(d, 300, 7);
  return {
    v: 1,
    aims,
    price: deckCost(d, own),
    landUsd: Math.round(lands.reduce((a, e) => a + price(e.n) * (e.q || 1), 0) * 100) / 100,
    power: o.power === false ? null : goalPower(d),
    turn: J.median,
    win: W.routes.map(r => ({kind: r.kind, cards: r.cards.slice(0, 3)})),
    keys: goalKeys(d, aims),
    mech: aims.map(a => goalCount(d, a)).map(x => ({a: x.a, have: x.have, want: x.want})),
    colors: ident.length,
    stuck: sim.colourStuck,
    cmc: spells.length ? Math.round((10 * spells.reduce((a, c) => a + (c.cmc || 0), 0)) / spells.length) / 10 : 0
  };
}
