// ===== Healthy by construction (UP.hFill; owner, 28 Dec: "Don't just patch this and limp along. Fix it") =====
// A generated deck passes every check on its Health tab. The checks are read as numbers (healthGap: how far each is from passing),
// every step of a build that swaps cards asks healthHolds first (the budget fit and spend, contract.js and generator.js; the strength
// finish, strength.js), and what the plan itself left short is filled by jobsFill: the job's best cards within the deck's rules and
// budget, each for the card the deck can best spare. The older healthFinish (mana.js) still serves refills and Improve, which may only
// touch some cards.
const HG_ROLES = ['ramp', 'draw', 'removal', 'wipe'];
const HG_CURVE = 0.04; // average mana value over the line, per swap needed: a six for a two moves it about this much
const HG_STAPLE = 120; // the most played cards (EDHREC rank)
const HG_STR = 25; // card strength (strValue, mostly 0 to 0.5) beside baseScore when the best card for a job is picked
const HG_LAND = 8; // what a spare land counts for against a spell's baseScore (most spells in a deck read 10 to 15)
// How far each health check is from passing, in cards: {ramp: 2, wins: 1, curve: 1.5, ...}; only the failing ones. The same reading as
// deckHealth (mana.js), the practice-game check (manaGap) and the deck's size aside.
function healthGap(d) {
  const A = analyze(d),
    T = A.T,
    G = {},
    put = (k, v) => {
      if (v > 1e-9) G[k] = v;
    };
  if (T.lands) {
    put('landsUp', T.lands - A.lands);
    put('landsDown', A.lands - T.lands - 2);
  }
  HG_ROLES.forEach(r => T[r] && put(r, T[r] - A.roles[r]));
  // too many counts as well (owner, 28 Dec: "If we have too many it should also call it out"): lands and ramp as one total, the other
  // jobs past the room deckHealth gives them (jobOver leaves out the cards that serve the plan)
  if (UP.hOver) {
    if (T.lands) put('manaDown', manaCount(A).off - MANA_ROOM.ok);
    HG_ROLES.forEach(r => r !== 'ramp' && T[r] && A.roles[r] > T[r] && put(r + 'Down', jobOver(d, A, r) - jobRoom(T[r]).ok));
  }
  const line = 3.3 + (((A.ctx && A.ctx.cmd && A.ctx.cmd.cmc) || 0) >= 7 ? 1.2 : 0);
  put('curve', (A.avg - line) / HG_CURVE);
  const fin = d.cards.reduce((n, e) => {
    const c = find(e.n);
    return n + (c && !tags(c).land && isFinisher(c) ? 1 : 0);
  }, 0);
  if (fin < 4 && !combosOf(d, A.ctx.ident).full.some(x => x.win)) put('wins', 4 - fin);
  const pc = UP.planFill ? planJob(d) : null;
  if (pc) put('plan', pc.want - pc.have); // cards that do the main plan's own job
  const prof = A.ctx.cmd && profileOf(A.ctx.cmd);
  if (prof)
    prof.needs.forEach(k => {
      const s = supportOf(d, k);
      if (s.have < s.min) put('need:' + k, s.share ? (s.min - s.have) * 60 : s.min - s.have);
    });
  return G;
}
const gapSum = G => Object.keys(G).reduce((a, k) => a + G[k], 0);
// no check fails that passed, and none fails by more than it did
const gapHolds = (G0, G1) => Object.keys(G1).every(k => G1[k] <= (G0[k] || 0) + 1e-9);
const withSwap = (d, cut, add, q) => {
  const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))});
  cutCard(u, cut, q || 1);
  addCard(u, add, q || 1);
  return u;
};
// May this swap go in? G0: the deck's healthGap when the caller has it.
function healthHolds(d, cut, add, G0) {
  if (!packHolds(d, cut, add)) return false;
  if (!UP.hFill || d.format !== 'commander' || !find(d.commander)) return true;
  return gapHolds(G0 || healthGap(d), healthGap(withSwap(d, cut, add)));
}
// The practice-game check (deckHealth's Mana): percent of games over its two limits, with a little to spare when room is true.
function manaGap(d, room) {
  const m = simulate(d, 300, 7),
    r = room ? 0.01 : 0;
  return 100 * (Math.max(0, m.colourStuck - 0.12 + r) + Math.max(0, m.screwT5 - 0.2 + r));
}
// Fills every job a finished deck is short of. o.own: owned cards (free for the budget); o.keep: names that stay; o.cap: the most the
// deck may cost (a deck already over may not get dearer). Returns the swaps [{cut, add, k}] with .left: the checks still failing.
function jobsFill(d, o) {
  o = o || {};
  const out = [],
    keep = new Set([...CORE, ...(o.keep || []).map(norm), ...((d.contract && d.contract.required) || []).map(norm), ...(d.stratKeep || []).map(norm)]),
    left = () => Object.keys(healthGap(d)).concat(manaGap(d) > 0 ? ['mana'] : []);
  if (d.format !== 'commander' || !find(d.commander)) return Object.assign(out, {left: []});
  // the strict pass first; then a kept plan chain may lend a card; then a theme lock lets in a card from outside the theme, and cards
  // few people play count too (owner's rule: a generated deck never starts with a health problem)
  for (const lv of [0, 1, 2]) {
    const r0 = THEME_RELAX;
    if (lv === 2) THEME_RELAX = true;
    try {
      for (let i = 0; i < 3; i++) {
        const n = out.length;
        fillJobs(d, o, keep, lv, out);
        fillMana(d, o, keep, lv, out);
        if (out.length === n) break;
      }
    } finally {
      THEME_RELAX = r0;
    }
    if (!left().length) break;
  }
  out.left = left();
  return out;
}
function fillJobs(d, o, keep, lv, out) {
  let G = healthGap(d);
  if (!gapSum(G)) return;
  const own = o.own || new Set(),
    cap = o.cap > 0 ? o.cap : Infinity,
    ctx = ctxOf(d),
    vm = new Map(),
    val = c => {
      if (!vm.has(c._k)) vm.set(c._k, baseScore(c, d, ctx).s + (str ? HG_STR * strValue(c, d, false) : 0));
      return vm.get(c._k);
    },
    // what cutting a card costs: a card nearly every deck of its colours runs (Swords to Plowshares, Skullclamp) is not one to spare
    // for a small gain
    worth = c => val(c) + (c.r && c.r <= HG_STAPLE && !isBasic(c.n) ? 6 : 0),
    str = strengthOn(d),
    price = c => (!c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0),
    evid = c => {
      const e = ctx.edh && edhOf(ctx.edh.map, c);
      return lv >= 2 || own.has(c._n) || (e && e.inc >= 0.05) || (c.r && c.r < 3000);
    },
    dis = new Set((d.dismissed || []).map(keyOf)),
    pool = LIB.filter(
      c =>
        !isBasic(c.n) &&
        legalIn(c, d.format) &&
        c.ci.every(z => ctx.ident.includes(z)) &&
        !dis.has(c._k) &&
        (own.has(c._n) || !d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier)) &&
        (cap === Infinity || own.has(c._n) || (c.p != null && c.p <= cap)) &&
        evid(c) &&
        mustOk(c, d)
    ),
    lands = pool.filter(c => tags(c).land && [...landColors(c)].some(z => ctx.ident.includes(z)) && landSpeed(c) !== 'tapped'),
    spells = pool.filter(c => !tags(c).land),
    // the cards that fill a check, best first; a cheap one of each is always among them, so a full budget still finds one
    core = planJob(d),
    fits = k => {
      const need = k.startsWith('need:') ? k.slice(5) : '',
        L =
          k === 'landsUp'
            ? lands
            : k === 'landsDown'
              ? spells
              : /Down$/.test(k)
                ? spells.filter(surplusWants(d, analyze(d), k === 'manaDown' ? 'ramp' : k.slice(0, -4), true).is)
              : k === 'curve'
                ? spells.filter(c => (c.cmc || 0) <= 2)
                : k === 'plan'
                  ? spells.filter(c => core && core.did(c))
                : k === 'wins'
                  ? spells.filter(isFinisher)
                  : need
                    ? spells.filter(c => (need.startsWith('tribe:') ? hasCType(c, need.slice(6)) : NEEDS[need] && (NEEDS[need].count(c) || 0) >= 1))
                    : spells.filter(c => tags(c).roles.has(k));
      return k === 'landsUp' || k === 'ramp' ? multiFirst(L.slice().sort((a, b) => val(b) - val(a)), d) : L.slice().sort((a, b) => val(b) - val(a));
    },
    fitM = new Map(),
    roles = c => HG_ROLES.filter(r => tags(c).roles.has(r));
  for (let it = 0; it < 30 && gapSum(G); it++) {
    const cost = deckCost(d, own),
      room = Math.max(cap - cost, 0),
      inD = new Set(d.cards.map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf))),
      A = analyze(d),
      spare = r => A.roles[r] - (A.T[r] || 0),
      cards = d.cards.map(e => ({e, c: find(e.n)})).filter(x => x.c && !x.e.l && !keep.has(norm(x.e.n)));
    // a land over the target may go for any job (owner's rule for spare lands): the first spareLands offers
    const sp = A.lands > A.T.lands ? spareLands(d).find(n => cards.some(x => x.e.n === n)) : '',
      extra = sp && cards.find(x => x.e.n === sp);
    let best = null;
    // six cards to spare are weighed for each candidate; every one when none of those works out. What the budget has left is shared
    // over the cards still to come, so the first doesn't take it all; a dearer card only when nothing else is found
    const share = cap === Infinity ? Infinity : (1.5 * room) / Math.max(1, Math.ceil(gapSum(G))) + 0.01;
    for (const [most, extraMax] of [[6, share], [99, share], [99, Infinity]]) for (const k of best ? [] : Object.keys(G)) {
      if (!fitM.has(k) || /Down$/.test(k)) fitM.set(k, fits(k)); // what a surplus goes for changes as the jobs fill
      const cuts = cards
          .filter(x => (tags(x.c).land ? k === 'landsDown' || (extra && x === extra) : k !== 'landsDown' && (k !== 'curve' || (x.c.cmc || 0) >= 4)))
          // too many of a job: one of its own cards goes
          .filter(x => !/Down$/.test(k) || tags(x.c).land || tags(x.c).roles.has(k === 'manaDown' ? 'ramp' : k.slice(0, -4)))
          // a card whose job is at or below its target can only go for a card that does the job too
          .map(x => ({x, tight: roles(x.c).filter(r => spare(r) <= 0), v: x === extra || isBasic(x.c.n) ? -1 : worth(x.c) - (k === 'curve' ? (x.c.cmc || 0) * 1.5 : 0)}))
          .sort((a, b) => a.v - b.v),
        open = fitM.get(k).filter(c => !inD.has(c._k)),
        adds = open.slice(0, 12).concat(cap === Infinity ? [] : open.filter(c => price(c) <= Math.min(room / 2 + 0.3, share)).slice(0, 12));
      if (k === 'landsUp') splitBasics(3, ctx).forEach(x => find(x.n) && adds.push(find(x.n)));
      for (const a of new Set(adds)) {
        let tries = 0;
        for (const {x, tight} of cuts) {
          if (tries >= most) break;
          if (tight.some(r => !tags(a).roles.has(r)) || cost - price(x.c) + price(a) > Math.max(cap, cost) + 0.005 || price(a) - price(x.c) > extraMax) continue;
          tries++;
          // what it costs the deck in card value, against the checks it moves; the quick test before the full reading
          const loss = (tags(x.c).land && k !== 'landsDown' ? HG_LAND : isBasic(x.c.n) ? 0 : worth(x.c)) - (isBasic(a.n) ? 0 : val(a));
          if (best && 2.5 - loss / 8 <= best.s) continue;
          const G1 = healthGap(withSwap(d, x.e.n, a.n)),
            g = gapSum(G) - gapSum(G1);
          if (g < Math.min(0.05, gapSum(G) / 2) || Object.keys(G1).some(z => !(z in G))) continue;
          const s = Math.min(g, 2.5) - loss / 8;
          if ((best && s <= best.s) || (lv === 0 && !chainCutOk(d, x.e.n, a.n)) || (typeof gbOk === 'function' && !gbOk(a, d))) continue;
          best = {cut: x.e.n, add: a.n, k, s, G: G1};
        }
      }
    }
    if (!best) break;
    cutCard(d, best.cut, 1);
    addCard(d, best.add, 1);
    out.push({cut: best.cut, add: best.add, k: best.k, lv});
    G = best.G;
  }
}
// The practice games: too often stuck on a colour or out of lands. First the basics follow what the spells need, then the trade that
// helps most: a land for a better one, or a spell the deck can spare for a land; no other check may suffer.
function fillMana(d, o, keep, lv, out) {
  let m = manaGap(d);
  if (!m) return;
  const own = o.own || new Set(),
    cap = o.cap > 0 ? o.cap : Infinity,
    price = n => {
      const c = find(n);
      return !c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0;
    },
    G0 = healthGap(d),
    take = u => {
      d.cards = u.cards;
    };
  try {
    const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))}),
      mp = manaPlan(u);
    if (mp.changes.length && mp.changes.reduce((a, x) => a + x.delta, 0) === 0) {
      applyMana(u, mp);
      const m1 = manaGap(u);
      if (m1 < m && gapHolds(G0, healthGap(u))) {
        take(u);
        m = m1;
      }
    }
  } catch (e) {}
  const landTrades = () => {
    const id = ctxOf(d).ident,
      dis = new Set((d.dismissed || []).map(keyOf)),
      cols = c => [...landColors(c)].filter(z => id.includes(z)).length,
      pool = LIB.filter(
        c =>
          tags(c).land &&
          !isBasic(c.n) &&
          cols(c) >= Math.min(2, id.length) &&
          landSpeed(c) !== 'tapped' &&
          !dis.has(c._k) &&
          legalIn(c, d.format) &&
          c.ci.every(z => id.includes(z)) &&
          mustOk(c, d) &&
          (own.has(c._n) || cap === Infinity || c.p != null) &&
          (own.has(c._n) || !d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier))
      );
    for (let it = 0; it < 12 && m > 0; it++) {
      const cost = deckCost(d, own),
        G = healthGap(d),
        worth = landWorth(d),
        inD = new Set(d.cards.map(e => keyOf(e.n))),
        mine = d.cards
          .filter(e => !e.l && !keep.has(norm(e.n)) && find(e.n) && tags(find(e.n)).land)
          .map(e => ({n: e.n, v: worth(find(e.n))}))
          .sort((a, b) => a.v - b.v)
          .slice(0, 6),
        room = c => price(c.n) <= Math.max(0, cap - cost) + (mine.length ? Math.max(...mine.map(x => price(x.n))) : 0),
        adds = pool
          .filter(c => !inD.has(c._k) && room(c))
          .map(c => ({n: c.n, v: worth(c)}))
          .sort((a, b) => b.v - a.v)
          .slice(0, 8),
        L = [];
      adds.forEach(a => mine.forEach(x => a.v > x.v && L.push({cut: x.n, add: a.n})));
      // short of lands: a spell the deck can spare gives way to a land
      try {
        L.push(...fixSwaps(d, 'landsUp', {n: 8, room: c => own.has(c._n) || (c.p != null && c.p <= Math.max(0, cap - cost) + 1) || cap === Infinity}));
      } catch (e) {}
      let best = null;
      for (const x of L) {
        if (keep.has(norm(x.cut)) || (entryOf(d, x.cut) || {l: 1}).l || (!isBasic(x.add) && entryOf(d, x.add))) continue;
        const cc = find(x.cut);
        if (lv < 2 && !tags(cc).land && cc.r && cc.r <= HG_STAPLE) continue;
        if (cost - price(x.cut) + price(x.add) > Math.max(cap, cost) + 0.005 || (lv === 0 && !chainCutOk(d, x.cut, x.add))) continue;
        const u = withSwap(d, x.cut, x.add),
          m1 = manaGap(u);
        if (m1 >= (best ? best.m : m) - Math.min(0.2, m / 2) || !gapHolds(G, healthGap(u))) continue;
        best = {x, u, m: m1};
      }
      if (!best) break;
      take(best.u);
      out.push({cut: best.x.cut, add: best.x.add, k: 'mana', lv});
      m = best.m;
    }
  };
  landTrades();
  if (ctxOf(d).ident.length >= 4 && m) {
    // four or five colours with no single trade left: the mana base at once (mana.js manaBaseFix)
    const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))}),
      mb = manaBaseFix(u, {own, keep, cap: o.cap}),
      m1 = mb.length ? manaGap(u) : m;
    if (m1 < m && gapHolds(G0, healthGap(u)) && deckCost(u, own) <= Math.max(cap, deckCost(d, own)) + 0.005) {
      take(u);
      out.push(...mb);
      m = m1;
      landTrades();
    }
  }
}
