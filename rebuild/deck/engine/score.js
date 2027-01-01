// ----- whole-deck evaluator -----
// Five scores out of 100, weighted into one: synergy 30, balance 25, card quality 20, win routes and resilience 15, mana
// and curve 10. Each part says what drove it. It judges a finished list; it does not choose cards. Raw measures are mapped
// to 0–100 by anchors fitted on ~6,700 real player decks (EV_ANCHOR: the raw value of a typical deck → 60, of a top-tenth
// deck → 85), so 60 means "like a typical real deck for its commander" and 85 "like the best tenth".
const EV_W = {synergy: 30, balance: 25, quality: 20, routes: 15, mana: 10};
let EV_ANCHOR = {
  synergy: [0.642, 0.793],
  balance: [0.818, 0.967],
  quality: [0.344, 0.401],
  routes: [0.675, 0.88],
  mana: [0.745, 0.824]
};
const FINISH_RE =
  /you win the game|(target player|each opponent|that player) loses the game|creatures you control get \+([2-9]|x)\/|(other )?creatures you control (gain|have) (double strike|trample|flying)|additional combat phase|takes? an extra turn|double (the )?(damage|power)|deals? (double|twice|triple) th|deals? (x|\d+|that much) damage to each opponent|each opponent loses (x|[2-9]|\d\d|that much|half)|(whenever|at the beginning)[^.]*,[^.]*each opponent loses \d+ life|\binfect\b/i;
const RECUR_RE =
  /return (target|up to (one|two)|a|all|each|it|that card)[^.]*from (your|a) graveyard to (the battlefield|your hand)|(cast|play) [^.]*from your graveyard|shuffle your graveyard into/i;
// Synergy, balance and mana are health checks: past "enough" (about the top quarter of real decks) more does not make a
// deck stronger, so they saturate. Card quality and win routes keep rising: among healthy decks they separate strong from weak.
let EV_SUFF = {synergy: 0.72, balance: 1, mana: 0.81};
function evScale(v, a) {
  const [mid, top] = a,
    s = top > mid ? (v - mid) / (top - mid) : 0;
  return Math.max(0, Math.min(100, 60 + 25 * s));
}
// Reanimation engines (owner, 18 Oct): a card that brings creatures back every turn (The Soul Stone once harnessed, Sheoldred) or
// all at once (Living Death, Rise of the Dark Realms) is recursion and a way to win.
const REANIM_EVERY =
    /(at the beginning of|whenever)[^.]*return (target|a|up to one target) creature card from your graveyard to the battlefield/i,
  REANIM_ALL =
    /(puts all cards they exiled this way|returns? all creature cards from (your|all|their) graveyards?|put all creature cards from all graveyards) (onto|to) the battlefield/i;
function isReanimEngine(c) {
  const o = (c && c.o) || '';
  return REANIM_EVERY.test(o) || REANIM_ALL.test(o);
}
// Score blind spots (owner's plan of 18 Oct): a creature that is a finisher only for its size counts UP.bsF of one that closes
// the game by what it does, and a card costing UP.bsP or more is not counted as protection (it can't be held up).
function finByText(c) {
  const o = c.o || '';
  return (FINISH_RE.test(o) && !/^Extort/m.test(o)) || isReanimEngine(c);
}
function isFinisher(c) {
  if (c._fin !== undefined) return c._fin;
  const o = c.o || '',
    t = frontType(c),
    pw = parseInt(String(c.pt || '').split('/')[0], 10) || 0;
  return (c._fin =
    (FINISH_RE.test(o) && !/^Extort/m.test(o)) ||
    (/Creature/.test(t) && pw >= 6 && /flying|trample|can't be blocked|haste|menace/i.test(o)) ||
    (/Creature/.test(t) && pw >= 8) ||
    isReanimEngine(c));
}
// Card quality against the Apex build. The Apex build for this deck (same commander or pair, mechanics in order, filters,
// colours) is the 100% mark; a deck of random playable cards in its colours is 0%. A card's value is the one generation and
// upgrades use (baseScore: what this commander's players run, its fit with the mechanics, how proven it is). Spells only:
// lands are judged under mana and curve. Also the best build with every card under $12 and under $3 (Mid and Budget), so
// a budget deck is measured against what its price limit allows. The reference depends on the build settings, not on the
// deck's cards, so it is worked out once per settings (apexKey) and reused while cards change.
// (LIB.full: a helper core holds only a slice of the library and is told the whole library's size, so its keys match; Build 144)
// how the reference builds are made: a new number leaves the copies saved in browsers behind (2: 28 Dec, apexRef0)
const APEX_REF_V = 3;
function apexKey(d) {
  return JSON.stringify([
    APEX_REF_V,
    d.commander,
    d.partner || '',
    d.aims,
    d.tribe || '',
    d.colors,
    d.types || [],
    d.keys || [],
    d.typesMust,
    d.keysMust,
    d.sets || [],
    d.setsMust,
    ...(cgKey(d) ? [cgKey(d)] : []),
    EDH.key,
    EDH.state,
    Object.keys(EDH.tmap || {}).length,
    LIB.full || LIB.length,
    typeof apexSigK === 'function' ? apexSigK(d) : '' // V4 Phase 05: an Architect contract's rules and sliders (a reference built under other rules is another build)
  ]);
}
// A spell's value for card quality: baseScore, with the commander's play rates counted among players who changed the deck
// (untouched precon copies taken out, preDeflate), so a precon card is not "great" merely because the precon ships with it.
// How much raw card power (how widely played across all of Commander) adds to a card's quality value. 40 orders real decks
// by declared power bracket and by price (checked on ~280 bracket-labelled decks); without it typical-for-the-commander wins.
let QPOW = 40;
// UP.qCmd (ideas/scorebias, 6 Dec; off): "proven" by this commander's players too. The plain score's card quality counts how
// widely a spell is played across all of Commander, so a commander whose best cards are played nowhere else (Anje's madness
// cards) scored its own players' decks as poor. With qCmd, and the commander's play data loaded, a spell counts the best of:
// its play across all of Commander (as before), its strength in strong decks (strength.js cardStrength), and UP.qCmd x how
// many of this commander's players run it (precon copies taken out; full at UP.qCmdK of them). Nothing is taken away from a
// widely played card, and the critical staples (CORE) keep full credit. Without play data the score is unchanged: on 49
// commanders nothing read from the cards told their play rates better than overall popularity (15 of the top 60 either way).
// Anchors (QC_ANCHOR: the typical real deck -> 60, the top tenth -> 85) refitted on 2,600 real decks of 26 commanders.
const QC_ANCHOR = {0.4: [0.416, 0.484], 0.5: [0.455, 0.517]};
function qcOn(E) {
  return !!(UP.qCmd && E && E.map && E.map.size >= 40);
}
function qcVal(c, d, E) {
  if (CORE.has(c._n)) return 1;
  const q = c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35,
    x = edhOf(E.map, c),
    inc = x ? Math.max(0, Math.min(1, preDeflate(E).inc(c, x.inc))) : 0,
    s = typeof strengthOn === 'function' && strengthOn(d) ? cardStrength(c, d, false) : 0;
  return Math.max(q, s, UP.qCmd * Math.min(1, inc / (UP.qCmdK || 0.3)));
}
function qcAnchor() {
  const a = QC_ANCHOR[0.4],
    b = QC_ANCHOR[0.5],
    t = (UP.qCmd - 0.4) / 0.1;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}
function qualVal(c, d, ctx) {
  let v = baseScore(c, d, ctx).s;
  const E = ctx.edh,
    x = E && edhOf(E.map, c);
  if (x) {
    const D = preDeflate(E);
    v += W_INC * (D.inc(c, x.inc) - x.inc);
  }
  if (QPOW) v += QPOW * (qcOn(E) ? qcVal(c, d, E) : CORE.has(c._n) ? 1 : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35);
  // roadmap 6.1: mana speed and the cost of an answer (strength.js strSpeed, strTempo) on the swap scale too, at QPOW x the
  // weight (the card-power term's own range); 0 = the score before
  if (UP.qSpd || UP.qInt) v += QPOW * ((UP.qSpd || 0) * strSpeed(c) + (UP.qInt || 0) * strTempo(c));
  return v;
}
function spellMean(cards, d, ctx, vf) {
  let t = 0,
    n = 0;
  cards.forEach(e => {
    const c = typeof e === 'string' ? find(e) : find(e.n),
      q = typeof e === 'string' ? 1 : e.q;
    if (!c || (tags(c).land && tourneyOf(c, d) !== 'land')) return;
    t += (vf ? vf(c) : qualVal(c, d, ctx)) * q;
    n += q;
  });
  return n ? t / n : 0;
}
function apexRef(d) {
  if (d.format !== 'commander' || !find(d.commander)) return null;
  // the same settings give the same reference build: kept for the last few (polishing asks for it again; Build 141)
  // (Build 145) everything the build reads goes in the key: the settings, combos, bracket lists, set lists and fallback pages too
  const ck = apexRefKey(d);
  apexRef.cache = apexRef.cache || new Map();
  if (apexRef.cache.has(ck)) return apexRef.cache.get(ck);
  const out = apexRef0(d);
  apexRef.cache.set(ck, out);
  if (apexRef.cache.size > 4) apexRef.cache.delete(apexRef.cache.keys().next().value);
  return out;
}
function apexRefKey(d) {
  return (
    apexKey(d) +
    '|' +
    LIB.length +
    '|' +
    ((EDH && EDH.key) || '') +
    '|' +
    ((EDH && EDH.map && EDH.map.size) || 0) +
    '|' +
    Object.keys((EDH && EDH.tmap) || {}).join(',') +
    '|' +
    ((EDH && EDH.fall) || []).map(f => f.slug).join(',') +
    '|' +
    COMBOS.list.length +
    '|' +
    COMBOS.at +
    '|' +
    BTAGS.v +
    '|' +
    [...SETCARDS].map(([k, v]) => k + ':' + v.size).join() +
    '|' +
    ((STRENGTH.cards && STRENGTH.date) || '') +
    '|' +
    JSON.stringify(UP)
  );
}
function apexRef0(d) {
  const nd = deckCopy(d);
  nd.cards = [];
  nd.tier = 'apex';
  // The build is kept and shared by every deck with the same key (apexRefKey, and apexFor's saved copy), so it may read nothing
  // the key leaves out: the cards this one deck ruled out (or a build set aside for a moment), its aiming filters, its price
  // level while planning. Decks generated later came out with other cards, depending on which deck had asked first (28 Dec).
  // Cards an Architect contract leaves out are in the key and still hold (archOk).
  ['dismissed', 'lean', 'planTier', '_fill', 'stratKeep', 'healthFin'].forEach(k => delete nd[k]);
  // the Apex build is always the Apex build (owner, 12 Dec): the deck's price level, total budget, Theme first, upgrade settings
  // and its Architect contract's budget never shape it (its hard rules, such as owned-only or left-out cards, still do)
  ['themeFirst', 'budget', 'stick', 'upSet', 'archLast', 'recipe'].forEach(k => delete nd[k]); // the confirmed goal stays, as the plans do: it is in the key
  if (nd.contract && nd.contract.budget) nd.contract.budget = Object.assign({}, nd.contract.budget, {limit: 'unlimited'});
  delete nd.plan;
  nd.recP = {};
  const was = buildPlan.inRef;
  buildPlan.inRef = true;
  let plan;
  try {
    plan = buildPlan(nd, [], null, new Set());
  } finally {
    buildPlan.inRef = was;
  } // the reference build is never polished
  const ctx = ctxOf(nd),
    pick = t => plan.map(x => ({n: planPick(x, t), q: x.q}));
  const pool = LIB.filter(
      c =>
        !tags(c).land &&
        c.r &&
        legalIn(c, 'commander') &&
        c.ci.every(z => ctx.ident.includes(z)) &&
        mustOk(c, nd) &&
        c.n !== d.commander &&
        c.n !== d.partner
    ),
    r = rng32(7),
    sample = [];
  for (let i = 0; i < Math.min(400, pool.length); i++) sample.push(pool[Math.floor(r() * pool.length)].n);
  return {
    key: apexKey(d),
    cards: {apex: pick('apex'), mid: pick('mid'), budget: pick('budget'), floor: sample.map(n => ({n, q: 1}))}
  };
}
// Deck power of the reference builds: the Budget, Mid and Apex builds for this deck's settings, each scored as a whole deck by
// evaluateDeck (the same score the player's deck gets). Apex progress places the player's deck on this scale, Apex = 100.
// The mana part from practice games (0-1). With card strength (str), short of mana counts mana rocks and creatures as sources
// (shortT5); the strength finish's mana guard reads the same measure as the score players see.
function manaShort(S, str) {
  return str && S.shortT5 != null ? S.shortT5 : S.screwT5;
}
function manaPart(S, str) {
  return Math.max(0, Math.min(1, 0.3 * Math.min(1, S.manaUsedBy6 / 19) + 0.15 * S.cmdByT6 + 0.55 * (1 - 0.6 * S.colourStuck - 1.5 * manaShort(S, str) - S.floodT8)));
}
function refScores(d, AR) {
  if (!AR || !AR.cards) return null;
  const out = {parts: {}}; // each build's parts too: what a deck lacks against the next level (owner, 25 Oct)
  for (const t of ['budget', 'mid', 'apex']) {
    const u = deckCopy(d);
    delete u.plan;
    u.tier = t;
    u.cards = AR.cards[t].filter(x => x && x.n).map(x => ({n: x.n, q: x.q, l: false}));
    try {
      const e = evaluateDeck(u, {apex: AR, games: 100});
      out[t] = +e.exact.toFixed(2);
      out.parts[t] = e.parts;
    } catch (e) {
      return null;
    }
  }
  return out;
}
// The reference means for a deck, with a value function (the deck's own upgrade values when given).
// The reference builds' card values depend only on the deck's settings and the card values used, never on the deck's own cards,
// so they are kept per reference build and settings (Build 142, speed): a swap being measured reuses them. Same numbers, less work.
function apexMeans(AR, d, ctx, vf) {
  const C = apexMeans.C || (apexMeans.C = new WeakMap());
  let M = C.get(AR);
  if (!M) {
    M = new Map();
    C.set(AR, M);
  }
  const vid = vf ? vf.__id || (vf.__id = ++apexMeans.n) : 0,
    k = JSON.stringify([
      vid,
      d.format,
      d.tier,
      d.aims,
      d.types,
      d.keys,
      d.typesMust,
      d.keysMust,
      leanKey(d),
      d.sets,
      d.setsMust,
      d.themeFirst,
      d.prevCmd,
      d.commander,
      d.partner,
      ctx.tribe,
      ctx.cmdTribe,
      ctx.focus,
      ctx.ident,
      ctx.cmdThemes,
      ctx.edh ? [ctx.edh.key, ctx.edh.decks, ctx.edh.map && ctx.edh.map.size, Object.keys(ctx.edh.tmap || {})] : 0,
      UP,
      W_INC,
      W_SYN,
      POP_K,
      AIM_K,
      STAPLE_K,
      QPOW
    ]);
  if (M.has(k)) return M.get(k);
  const m = L => spellMean(L, d, ctx, vf),
    out = {apex: m(AR.cards.apex), mid: m(AR.cards.mid), budget: m(AR.cards.budget), floor: m(AR.cards.floor)};
  if (M.size > 50) M.clear();
  M.set(k, out);
  return out;
}
apexMeans.n = 0;
// Share of the way from the floor (random playable cards) to a reference build, 0–100.
function qualityPct(mean, ref, floor) {
  return ref > floor ? Math.max(0, Math.min(100, Math.round((100 * (mean - floor)) / (ref - floor)))) : 0;
}
function evaluateDeck(d, opt) {
  return upHold(() => evaluateDeck0(d, opt));
}
function evaluateDeck0(d, opt) {
  opt = opt || {};
  const A = analyze(d),
    ctx = A.ctx,
    E = ctx.edh,
    why = {},
    spells = [];
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c && !tags(c).land) for (let i = 0; i < e.q; i++) spells.push(c);
  });
  const n = Math.max(1, spells.length);
  // Synergy: how much this commander's players (and, for chosen EDHREC themes, that theme's players) run each spell, plus
  // EDHREC's synergy (how much more than in other decks). Without play data: share of spells that fit a chosen mechanic.
  let syn = 0;
  const aims = (d.aims || [])
    .filter(aimSlug)
    .map((a, i) => ({m: E && aimPage(a, E), w: aimAt(AIM_W, i)}))
    .filter(x => x.m);
  const pre = E && E.pre && E.pre.list && E.pre.list.length ? E.pre : null,
    PD = preDeflate(E),
    u = PD.u,
    preK = PD.preK; // see preDeflate
  const preCut = new Map(pre ? pre.cut.map((n, i) => [keyOf(n), i]) : []);
  const incOf = c => {
    const x = edhOf(E.map, c);
    if (!x) return null;
    const pc = preK.has(c._k);
    let inc = pc ? Math.max(0, x.inc - u) / (1 - u) : Math.min(1, x.inc / (1 - u)),
      sy = pc ? x.syn - u : x.syn;
    if (preCut.has(c._k)) inc *= 0.5 + (0.5 * preCut.get(c._k)) / Math.max(1, preCut.size);
    return {inc, syn: sy};
  };
  // Per spell: the best of (a) it does one of the chosen mechanics (first counts most) or the commander's own strategy, and
  // (b) EDHREC synergy, how much more this commander's players run it than other decks of its colours. Popularity alone
  // is not synergy: a precon card is "popular" because the precon ships with it.
  const AWv = [1, 0.85, 0.7, 0.6, 0.5],
    aimL = d.aims || [],
    hasE = !!(E && E.map && E.map.size >= 40);
  const fitOf = c => {
    let f = 0;
    aimL.forEach((a, i) => {
      if (matchAim(c, a, ctx.tribe) >= 0.7) f = Math.max(f, aimAt(AWv, i));
    });
    if (d.goal && cgFit(c, d) >= 0.5 * UP.cmdGoal) f = Math.max(f, 0.85);   // engine/cmdgoal.js
    if (hasE && swapFit(c, d) >= 0.5) f = Math.max(f, 0.7);   // engine/textswap.js
    if (!f && ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1)) f = 0.7;
    // UP.s2Syn (idea scoresubject, 7 Dec): without play data, a card in the class the commander's own text names (Auras for
    // Light-Paws, cheap spells that target your creature for Feather; engine/strat2.js s2Fit) fits like a first-aim card, and
    // counts at least UP.s2Syn of a full match however rarely it is played elsewhere (such cards are niche by nature)
    if (UP.s2Syn && !hasE && ctx.cmd && typeof s2Fit === 'function') {
      const x = s2Fit(ctx.cmd, c);
      if (x && x.v >= 0.7) return Math.max(f * synQOf(c), AWv[0] * Math.max(synQOf(c), UP.s2Syn));
    }
    return f * synQOf(c);
  };
  // UP.synQ (idea synquality, 7 Dec; on, owner 7 Dec): a card that fits the plan counts for synergy by how good it is, not for matching alone
  // (the score review: Jodah without play data gained 14 points while giving up 21 staples; weak filler that matched lifted the
  // score as much as a strong card). That share of a plan match (fitOf, and the game-plan chains' chainSyn) is scaled by the card's
  // standing: the best of how widely it is played across Commander (the card-quality measure, full at UP.synQF), how much this
  // commander's players run it (full at UP.synQI of them) and, with card strength, its strength against the strongest build's average
  // spell (full at UP.synQS). What players of the commander really run still counts as before (EDHREC synergy, themes, strength).
  const sqW = UP.synQ || 0,
    sqM = new Map(),
    synQOf = c => {
      if (!sqW) return 1;
      let q = sqM.get(c);
      if (q !== undefined) return q;
      q = (CORE.has(c._n) ? 1 : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35) / (UP.synQF || 0.45);
      if (q < 1 && hasE) {
        const x = incOf(c);
        if (x) q = Math.max(q, x.inc / (UP.synQI || 0.15));
      }
      if (q < 1 && topS > 0) q = Math.max(q, strSyn(c) / (UP.synQS || 0.5));
      q = 1 - sqW + sqW * Math.min(1, q);
      sqM.set(c, q);
      return q;
    };
  // Owner, 12 Nov ("make the score match the strongest version of the deck"): with card strength (opt.str, the score players see),
  // a spell also counts by how strong it is for this deck, against the average spell of its strongest build (engine/strength.js),
  // so the staples strong decks run (Sol Ring, tutors) no longer lower the score of a deck that plays them
  const SRx = opt.str && typeof strengthOn === 'function' && strengthOn(d) ? opt.strRef || strengthRef(d) : null,
    topS = SRx ? strTopSpell(d, SRx) : 0,
    strSyn = c => (topS > 0 ? Math.min(1, strValue(c, d, false, true, true) / topS) : 0);
  // UP.chainSyn (roadmap 6b batch E): that share of a spell's synergy comes from the deck's game-plan chains when they give it
  // more (plans.js chainSyn: the card does a chain and the chain's other side is there), so a deck that does the thing scores
  // above one that only has the keywords; 0 = the score before
  const synOf1 = c => Math.max(synOf0(c), strSyn(c)),
    PLd = {P: null},   // the deck's chains read once for all its spells (chainSyn would compare the deck card by card for each spell)
    synOf = UP.chainSyn && typeof chainSyn === 'function' ? c => { const b = synOf1(c); return b + UP.chainSyn * Math.max(0, chainSyn(d, c, PLd.P || (PLd.P = planOf(d))) * synQOf(c) - b); } : synOf1;
  const synOf0 = c => {
    const x = hasE ? incOf(c) : null,
      l = x ? Math.max(0, Math.min(1, 3 * x.syn + 0.25 * x.inc)) : 0;
    let t = 0;
    if (aims.length) {
      let tw = 0,
        tv = 0;
      aims.forEach(a => {
        const y = edhOf(a.m, c);
        tw += a.w;
        tv += a.w * (y ? Math.min(1, y.inc * 1.5) : 0);
      });
      t = tv / tw;
    }
    return Math.max(fitOf(c), l, t);
  };
  // (with UP.synQ, deck mode): the game plan's completeness counts each side's cards by how good they are too: a chain
  // side's weight is scaled by its cards' mean standing (synQOf, weighted by what each adds to the side), so a side filled with
  // weak cards is not "full" at 8
  function synFullQ() {
    if (UP.synMode === 1) return chainFull(d, spells);
    const P = PLd.P || (PLd.P = planOf(d)), F = UP.synFull || 8;
    let v = 0, x = null;
    for (const y of P.chains) {
      let e = 0, eq = 0, p = 0, pq = 0;
      for (const c of spells) {
        const we = ledSide(P.lg, y, c, 'E'), wp = ledSide(P.lg, y, c, 'P'), q = synQOf(c);
        e += we; eq += we * q; p += wp; pq += wp * q;
      }
      const f = Math.min(1, (y.E * (e ? eq / e : 1)) / F) * Math.min(1, (y.P * (p ? pq / p : 1)) / F);
      if (f > v) (v = f), (x = y);
    }
    return {v, x};
  }
  spells.forEach(c => (syn += synOf(c)));
  if (opt.synDbg) opt.synDbg.rows = spells.map(c => [c.n, +synOf(c).toFixed(3), +synOf0(c).toFixed(3), +strSyn(c).toFixed(3), +synQOf(c).toFixed(3), c.r || 0]); // test tools: each spell's synergy and where it comes from
  syn /= n;
  // Synergy cap (owner approved fixing it, 22 Nov): most decks reach the 0.72 saturation, so "has the keywords" and "the plan
  // really works" both showed 100. UP.synCap: saturate later instead (0 = EV_SUFF.synergy). UP.synPlan: that share of the
  // synergy part is how far the game plan works (plans.js chainFull: chain sides full), the rest the saturating measure
  // above; 0 = the score before.
  const synW = UP.synPlan && typeof chainFull === 'function' ? UP.synPlan : 0,
    synF = synW ? (sqW && typeof ledSide === 'function' ? synFullQ() : chainFull(d, spells)) : null;
  why.synergy =
    spells.filter(c => synOf(c) >= 0.5).length +
    ' of ' +
    n +
    ' spells work with ' +
    (ctx.cmd ? ctx.cmd.n.split(',')[0] : 'the deck') +
    '’s plan' +
    (aimL.length
      ? ' (' +
        aimL
          .slice(0, 3)
          .map(a => aimLabel(a, ctx.tribe))
          .join(', ') +
        ')'
      : '');
  if (synW)
    why.synergy +=
      synF.x
        ? '; game plan ' + Math.round(100 * synF.v) + '% complete (' + synF.x.label.toLowerCase() + ')'
        : '; game plan ' + Math.round(100 * synF.v) + '% connected';
  // Balance: the deck's jobs against what this commander's players run (roleNeeds), and lands against the target. A short
  // role costs per missing card; an overfull one costs a little (those slots could do something else).
  const short = [],
    over = [];
  let pen = 0;
  // Targets are what this commander's players run, so one card either side is normal; past that, each missing card costs.
  // The targets are what this commander's players run, with untouched precon copies taken out (roleNeeds with UP.rdef on):
  // judged by the players who changed the deck. The upgrade engine keeps its own targets (rdef off measured better there).
  const T = Object.assign({}, A.T);
  if (hasE && d.format === 'commander') {
    const sv = UP.rdef;
    UP.rdef = 1;
    upMoved();
    try {
      const N = roleNeeds(E);
      if (N) ['ramp', 'draw', 'removal', 'wipe'].forEach(r => (T[r] = N[r]));
    } finally {
      UP.rdef = sv;
      upMoved();
    }
  }
  ['ramp', 'draw', 'removal', 'wipe'].forEach(r => {
    const have = A.roles[r],
      want = T[r],
      tol = r === 'wipe' ? 0 : 1;
    if (have < want - tol) {
      pen += ((want - tol - have) / Math.max(3, want)) * (r === 'wipe' ? 0.6 : 1);
      short.push(ROLE_LABEL[r] + ' ' + have + '/' + want);
    } else if (have > want * 1.8 + 2) {
      pen += 0.1;
      over.push(ROLE_LABEL[r] + ' ' + have);
    }
  });
  const ramp = A.roles.ramp - T.ramp,
    ld = A.lands - T.lands + (ramp > 2 ? Math.min(2, (ramp - 2) / 3) : 0); // extra ramp stands in for a land or two
  // UP.rld 2 (Build 143): extra ramp makes up for missing lands, but does not count as flood: whether ramp floods the deck is
  // what the mana part's practice games measure, and counting it here too marked down the cheap ramp players add
  if (ld < -1) pen += (-ld - 1) * 0.15;
  // with card strength (opt.str): lands over the curve's target are not marked here; whether they flood the deck is what the mana
  // part's practice games measure (as UP.rld 2 does for ramp). Strength picks are cheaper spells, so the target falls while the
  // deck keeps the generator's land count on purpose (owner, 12 Nov: fix the mana first). Too few lands still count.
  else if (!SRx && (UP.rld === 2 ? A.lands - T.lands : ld) > 2) pen += ((UP.rld === 2 ? A.lands - T.lands : ld) - 2) * 0.06;
  const inter = spells.filter(c => {
    const r = tags(c).roles;
    return r.has('removal') || r.has('wipe') || r.has('counter');
  }).length;
  if (inter < 8) pen += (8 - inter) * 0.03;
  // Cards whose condition the deck barely meets (Divine Visitation without creature tokens, a Dinosaur lord with few Dinosaurs).
  // with card strength: a card this commander's strong decks play at least half as much as the strongest build's average spell
  // is supported by the deck, whatever its text asks for (the text check misses how strong decks enable it)
  const weak = weakHere(d).filter(w => !(SRx && find(w.n) && strSyn(find(w.n)) >= 0.5)),
    dead = [...new Set(weak.map(w => w.n))];
  pen += Math.min(0.4, dead.length * 0.06);
  const bal = Math.max(0, 1 - pen / 2.5);
  why.balance =
    (short.length ? 'Short against what players who changed the deck run: ' + short.join(', ') : 'Every job covered') +
    (over.length ? '; heavy: ' + over.join(', ') : '') +
    '; lands ' +
    A.lands +
    '/' +
    T.lands +
    (dead.length ? '; ' + dead.length + ' card' + (dead.length > 1 ? 's' : '') + ' the deck barely supports' : '');
  // Card quality: how widely each spell is played across all of Commander (EDHREC rank), staples counting fully.
  const qcE = qcOn(E),
    q = c => (qcE ? qcVal(c, d, E) : CORE.has(c._n) ? 1 : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35),
    ANC = k => (k === 'routes' ? UP.ra : k === 'quality' && qcE ? qcAnchor() : EV_ANCHOR[k]);
  let qual = spells.reduce((a, c) => a + q(c), 0) / n,
    qPct = null,
    qExact = null,
    qTier = null,
    qOver = 0;
  why.quality = qcE
    ? spells.filter(c => q(c) >= 0.4).length + ' proven cards (staples across Commander, strong-deck cards, or cards many of this commander’s players run)'
    : spells.filter(c => c.r && c.r < 400).length + ' proven staples (top 400 cards in Commander)';
  // With the Apex reference: card quality is how far the spells are from random playable cards (0%) to the Apex build (100%).
  const AR = opt.apex && opt.apex.key === apexKey(d) ? opt.apex : null;
  if (AR) {
    const vf = opt.valOf || null,
      M = apexMeans(AR, d, ctx, vf),
      m = spellMean(d.cards, d, ctx, vf);
    Object.assign(AR, {apex: M.apex, mid: M.mid, budget: M.budget, floor: M.floor});
    qPct = qualityPct(m, AR.apex, AR.floor);
    qExact = AR.apex > AR.floor ? Math.max(0, Math.min(100, (100 * (m - AR.floor)) / (AR.apex - AR.floor))) : 0;
    qOver = AR.apex > AR.floor ? Math.max(0, (100 * (m - AR.floor)) / (AR.apex - AR.floor) - 100) : 0;
    why.quality = qPct + '% of the way from random playable cards to the Apex build (the best cards for this deck at any price)';
    if (d.tier === 'budget' || d.tier === 'mid') {
      const ref = d.tier === 'budget' ? AR.budget : AR.mid;
      qTier = {tier: d.tier, pct: qualityPct(m, ref, AR.floor)};
      why.quality += '; ' + qTier.pct + '% of the best build with every card under $' + (d.tier === 'budget' ? 3 : 12);
    }
  }
  // with card strength (opt.str): card quality is the deck's power, from replacement level (0) to its strongest build (100)
  if (SRx) {
    const pw = SRx.top > SRx.floor ? (100 * (strMean(d, strSlots(d)) - SRx.floor)) / (SRx.top - SRx.floor) : null;
    if (pw != null) {
      qExact = Math.max(0, Math.min(100, pw));
      qOver = Math.max(0, pw - 100);
      qPct = Math.round(qExact);
      qTier = null;
      why.quality = qPct + '% of the way from replacement level to this deck’s strongest build (card strength, half how often strong decks that could play each card do and half how often this commander’s players run it)';
      // a Budget or Mid deck also reads against the strongest build at its price level, on the same scale
      const TB = (d.tier === 'budget' || d.tier === 'mid') && SRx[d.tier] && SRx[d.tier].list ? (100 * (strMean(d, SRx[d.tier].list) - SRx.floor)) / (SRx.top - SRx.floor) : null;
      if (TB != null && TB > 0) {
        qTier = {tier: d.tier, pct: Math.round(Math.max(0, Math.min(100, (100 * pw) / TB)))};
        why.quality += '; ' + qTier.pct + '% of the best build with every card under $' + (d.tier === 'budget' ? 3 : 12);
      }
    }
  }
  // Win routes and resilience: complete combos that win, cards that close a game, ways to protect or rebuild, card flow.
  const cb = COMBOS.list.length ? combosOf(d, ctx.ident) : {full: [], near: []},
    wins = cb.full.filter(x => x.win),
    fin = spells.filter(isFinisher),
    prot = spells.filter(
      c => (tags(c).roles.has('protect') || tags(c).roles.has('counter')) && !(c.cmc >= UP.bsP)
    ).length,
    rec = spells.filter(c => RECUR_RE.test(c.o || '') || REANIM_ALL.test(c.o || '')).length,
    tut = spells.filter(c => tags(c).roles.has('tutor')).length;
  // Smarter deck score, stage 2: ways to win rise smoothly, so one card can't swing the score more than it is worth. Each
  // finisher adds less than the one before (1 - e^(-n/UP.rfn)), and winning combos count by how many there are (the first 60% of UP.rc).
  const finN = fin.reduce((a, c) => a + (finByText(c) ? 1 : UP.bsF), 0),
    finV = 1 - Math.exp(-finN / UP.rfn),
    cbV = wins.length
      ? UP.rc * (0.6 + 0.4 * Math.min(1, (wins.length - 1) / 3))
      : cb.full.length
        ? UP.rc * 0.5
        : 0;
  const routes = Math.min(
    1,
    UP.rf * finV +
      cbV +
      0.15 * Math.min(1, prot / 5) +
      0.1 * Math.min(1, rec / 3) +
      0.05 * Math.min(1, tut / 2) +
      0.1 * Math.min(1, A.roles.draw / Math.max(6, T.draw))
  );
  why.routes =
    fin.length +
    ' finishers' +
    (wins.length
      ? ', ' +
        wins.length +
        ' winning combo' +
        (wins.length > 1 ? 's' : '') +
        ' (' +
        wins
          .slice(0, 2)
          .map(x => x.names.join(' + '))
          .join('; ') +
        ')'
      : '') +
    ', ' +
    prot +
    ' protection/counters, ' +
    rec +
    ' recursion';
  // Mana and curve: goldfish games (seeded, so the same deck always gets the same score).
  // An unfinished deck (opt.partial) is not played out: practice games with a part of a deck say nothing about its mana.
  const S = opt.partial ? null : opt.sim || simulate(d, opt.games || 300, opt.seed || 7);
  // Running short of lands and drawing too many cost the same; mana spent counts up to about a land a turn plus a little ramp.
  // with card strength: short of mana counts mana rocks and creatures as sources from the turn after they are cast (practice.js
  // shortT5), so rocks that stand in for land ramp are not read as missing mana; fewer than 3 lands on turn 5 is still short
  const scr = S ? manaShort(S, !!SRx) : 0;
  let mana = 0;
  if (S) {
    mana = manaPart(S, !!SRx);
    why.mana =
      'commander out by turn ' +
      S.cmdMedianTurn +
      ' (median), ' +
      S.manaUsedBy6 +
      ' mana used by turn 6, stuck on color ' +
      Math.round(100 * S.colourStuck) +
      (SRx && S.shortT5 != null ? '%, short of mana ' : '%, short of lands ') +
      Math.round(100 * scr) +
      '%, flooded ' +
      Math.round(100 * S.floodT8) +
      '%';
  } else why.mana = 'available once the deck has its full 100 cards';
  // the parts' weights and where a part stops rising (UP.evW / UP.evSuff override them: score experiments, 25 Oct)
  const EVW = UP.evW || EV_W,
    SU0 = UP.evSuff || EV_SUFF,
    SU = UP.synCap ? Object.assign({}, SU0, {synergy: UP.synCap}) : SU0;
  // the synergy part on its 0-100 scale: the saturating measure, and with UP.synPlan that share from the game plan working
  const synPe = () => (1 - synW) * 100 * Math.min(1, syn / SU.synergy) + (synW ? synW * 100 * synF.v : 0);
  const raw = {synergy: syn, balance: bal, quality: qual, routes, mana},
    parts = {};
  let total = 0;
  // parts are shown as whole numbers; exact keeps the unrounded parts, so a small real gain (a better card) is not lost to rounding
  // Comparing swaps (Build 139, UP.unc): the shown parts stop at their maximum, but a deck already at the maximum can still get
  // better; cmp lets each part keep rising past its maximum at UP.unc of the rate, so a stronger, on-theme card still scores
  // above a weak one in a strong deck. Only differences in cmp are used (swap gains); the score shown is unchanged.
  let cmp = 0;
  const pastMax = k => {
    if (!UP.unc || (UP.uncK && UP.uncK !== k)) return 0;
    if (k === 'quality') return qOver;
    if (SU[k]) return Math.max(0, raw[k] / SU[k] - 1) * 100 * (k === 'synergy' ? 1 - synW : 1);
    const a = ANC(k),
      top = a[1] > a[0] ? 60 + (25 * (raw[k] - a[0])) / (a[1] - a[0]) : 0;
    return Math.max(0, top - 100);
  };
  // Card quality by what the cards do (owner, 8 Nov: "Card quality is an odd metric … even budget style cards can provide a huge
  // boost … maybe measured by the deck's current rating vs Apex"; UP.qEff): the deck's rating on the other parts (synergy, balance,
  // win routes, mana and curve) placed between the same rating for random playable cards (0%) and for the Apex build (100%), both
  // worked out once per Apex reference. Not how widely a card is played.
  const peOf = k =>
    k === 'synergy' && SU[k] ? synPe() : SU[k] ? 100 * Math.min(1, raw[k] / SU[k]) : evScale(raw[k], ANC(k));
  let other = 0, ow = 0;
  for (const k in EVW) if (k !== 'quality' && !(k === 'mana' && !S)) { other += peOf(k) * EVW[k]; ow += EVW[k]; }
  other = ow ? other / ow : 0;
  // Shown, not scored (owner, 8 Nov, after the benchmark: ranking upgrades this way lowered agreement with expert lists from
  // 0.280/0.317/0.334 to 0.221/0.203/0.287): the Card quality the player sees is this; the deck score and the swap gains keep
  // the card-value measure below. UP.qEff 1 would score it too.
  // Display only (UP.qEff 0): worked out on first read (the result's enumerable `qShow` getter), so swap scoring, the generator and the
  // pool search never score the two reference decks. The deck is snapshotted; UP.qEff 1 scores it, so then it is eager.
  const qShowOn = !opt.noQEff && opt.apex && opt.apex.cards && opt.apex.key === apexKey(d);
  const qEffOf = d => {
    const AR = opt.apex, lands = d.cards.filter(e => { const c = find(e.n); return c && tags(c).land; }), sig = lands.map(e => e.n + e.q).join('|') + '#' + !!S;
    if (!AR.eff || AR.eff.sig !== sig) {
      // the Apex build is a whole deck (its lands included); random playable cards: this deck's lands and as many spells from the
      // random sample as the deck has, so both are compared at the deck's own size
      const apexList = (AR.cards.apex || []).some(e => { const c = find(e.n); return c && tags(c).land; }) ? AR.cards.apex : lands.concat(AR.cards.apex || []),
        nSpells = d.cards.reduce((n, e) => { const c = find(e.n); return n + (c && !tags(c).land ? e.q : 0); }, 0),
        floorList = lands.concat((AR.cards.floor || []).slice(0, nSpells)), g = opt.games, sd = opt.seed, partial = !S,
        dSnap = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))});
      const as = list => evaluateDeck(Object.assign({}, dSnap, {cards: list}), {apex: null, noQEff: true, partial, games: g, seed: sd}).other;
      let apexV, floorV;
      AR.eff = {sig, get apex() { if (apexV === undefined) apexV = as(apexList); return apexV; }, get floor() { if (floorV === undefined) floorV = as(floorList); return floorV; }};
    }
    return AR.eff;
  };
  const qCalc = (eff, other) => {
    let qShow = null;
    const lo = eff.floor, hi = eff.apex;
    if (hi > lo) {
      const ex = Math.max(0, Math.min(100, (100 * (other - lo)) / (hi - lo)));
      qShow = {pct: Math.round(ex), why: Math.round(ex) + '% of the way from random playable cards to the Apex build, by what the cards do (synergy, balance, ways to win, mana and curve), not how popular they are'};
      if (UP.qEff) {
        qExact = ex;
        qOver = Math.max(0, (100 * (other - lo)) / (hi - lo) - 100);
        qPct = Math.round(ex);
        why.quality = qShow.why;
      }
    }
    return qShow;
  };
  let qShow = null, qLazy = false, qEff = null;
  if (qShowOn) {
    qEff = qEffOf(d);
    if (UP.qEff) qShow = qCalc(qEff, other);
    else qLazy = true;
  }
  const otherSnap = other;
  let wsum = 0,
    exact = 0;
  const contrib = {};
  for (const k in EVW) {
    if (k === 'mana' && !S) {
      parts[k] = null;
      continue;
    }
    const pe =
      k === 'quality' && qExact != null
        ? qExact
        : k === 'synergy' && SU[k]
          ? synPe()
          : SU[k]
          ? 100 * Math.min(1, raw[k] / SU[k])
          : evScale(raw[k], ANC(k));
    cmp += ((pe + UP.unc * pastMax(k)) * EVW[k]) / 100; // stage 2: the smoother ways-to-win, shifted so a typical deck keeps its score
    parts[k] = k === 'quality' && qPct != null ? qPct : Math.round(pe);
    total += (parts[k] * EVW[k]) / 100;
    exact += (pe * EVW[k]) / 100;
    contrib[k] = (pe * EVW[k]) / 100;
    wsum += EVW[k];
  }
  if (wsum && wsum < 100) {
    total = (total * 100) / wsum;
    exact = (exact * 100) / wsum;
    cmp = (cmp * 100) / wsum;
    for (const k in contrib) contrib[k] *= 100 / wsum;
  } // the parts that could be judged, weighted as usual
  const onPlan = spells.filter(
    c => (d.aims || []).some(a => matchAim(c, a, ctx.tribe) >= 0.7) || ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1)
  ).length;
  const feat = {
    lands: A.lands,
    tLands: T.lands,
    avg: +A.avg.toFixed(2),
    ramp: A.roles.ramp,
    draw: A.roles.draw,
    removal: A.roles.removal,
    wipe: A.roles.wipe,
    tRamp: T.ramp,
    tDraw: T.draw,
    tRem: T.removal,
    tWipe: T.wipe,
    inter,
    fin: fin.length,
    prot,
    rec,
    tut,
    wins: wins.length,
    combos: cb.full.length,
    onPlan: onPlan / n,
    synPos:
      E && E.map
        ? spells.filter(c => {
            const x = incOf(c);
            return x && x.syn >= 0.1;
          }).length / n
        : 0,
    cheap: spells.filter(c => c.cmc <= 2).length,
    big: spells.filter(c => c.cmc >= 6).length,
    gc: A.gc.length,
    weak: dead.length
  };
  const prof = profileOf(ctx.cmd),
    needs = prof
      ? prof.needs.map(k =>
          Object.assign({key: k, label: k.startsWith('tribe:') ? k.slice(6) + ' creatures' : NEEDS[k].label}, supportOf(d, k))
        )
      : [];
  return {
    total: Math.round(total),
    str: !!SRx, // measured with card strength (the score players see); swaps are measured on the plain scale (plainBase)
    get qShow() {
      if (qLazy) { qLazy = false; qShow = qCalc(qEff, otherSnap); }
      return qShow;
    },
    other: +other.toFixed(3),
    exact: +exact.toFixed(3),
    cmp: +cmp.toFixed(3),
    parts,
    contrib,
    raw,
    why,
    sim: S,
    u,
    feat,
    weak,
    profile: prof,
    needs,
    quality: {
      vsApex: qPct,
      tier: qTier,
      pending: qPct == null,
      marks:
        AR && AR.apex != null
          ? {budget: qualityPct(AR.budget, AR.apex, AR.floor), mid: qualityPct(AR.mid, AR.apex, AR.floor)}
          : null
    },
    combos: {win: wins, all: cb.full, near: cb.near.slice(0, 5)},
    finishers: fin.map(c => c.n)
  };
}
function parsePrecon(j) {
  const jd = (j && j.container && j.container.json_dict) || {},
    dk = (j && j.deck) || {},
    L = t => ((jd.cardlists || []).find(x => x.tag === t) || {}).cardviews || [];
  const list = [];
  Object.values(dk.cards || {}).forEach(a =>
    (a || []).forEach(t => {
      if (t && t[0]) list.push(t[0]);
    })
  );
  return {
    name: dk.name || (jd.card && jd.card.precon) || '',
    decks: (jd.card && jd.card.num_decks) || 0,
    list,
    cut: L('cardstocut')
      .map(v => v.name)
      .filter(Boolean),
    lcut: L('landstocut')
      .map(v => v.name)
      .filter(Boolean),
    add: L('cardstoadd')
      .concat(L('landstoadd'))
      .filter(v => v.name && v.potential_decks)
      .map(v => [v.name, Math.min(1, v.num_decks / v.potential_decks), +(v.synergy || 0)])
  };
}
