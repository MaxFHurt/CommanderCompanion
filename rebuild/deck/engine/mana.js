// A land may replace another only if it makes every deck colour the old one made (Build 137): Thriving Isle (blue and one chosen
// colour) needs a land making blue and another colour; a basic needs its colour.
function landCovers(cut, add, ident) {
  if (!cut || !add) return false;
  const A = new Set([...landColors(add)].filter(z => ident.includes(z))),
    sc = simCard(cut, ident);
  if (sc.chosen) {
    const fx = (sc.fixed || []).filter(z => ident.includes(z));
    return fx.every(z => A.has(z)) && A.size >= fx.length + 1;
  }
  return [...landColors(cut)].filter(z => ident.includes(z)).every(z => A.has(z));
}
// Plan-aware Fix picks (owner, 13 Nov, roadmap 6b).
// A wipe is judged by what it hits: "all creatures" in a creature deck takes out the deck's own plan, so such wipes are offered
// only after the wipes that spare it (one-sided ones like Vandalblast, "creatures your opponents control", attackers only).
const FIX_OWN_HIT = {
  Creature: /\b(?:all|each|every) (?:other |nontoken |nonland )?creatures?\b|\bcreatures (?:get|gets|can't)|damage to each (?:other )?creature|\bnonland permanents?\b|\ball permanents\b/i,
  Artifact: /\b(?:all|each) (?:other |nonland |nontoken )?(?:artifacts?|permanents)\b|\bnonland permanents?\b/i,
  Enchantment: /\b(?:all|each) (?:other |nonland )?(?:enchantments?|permanents)\b|\bartifacts? and enchantments\b|\bnonland permanents?\b/i
};
function fixWipeHitsOwn(c, d) {
  const o = ((c && c.o) || '').replace(/\([^)]*\)/g, '').replace(/creatures? you control/g, ''),
    n = {Creature: 0, Artifact: 0, Enchantment: 0};
  let all = 0;
  d.cards.forEach(e => {
    const x = find(e.n);
    if (!x || e.l || tags(x).land) return;
    const q = e.q || 1,
      t = frontType(x);
    all += q;
    Object.keys(n).forEach(k => t.includes(k) && (n[k] += q));
  });
  if (!all || /attacking creatures|your opponents control|you don't control|target opponent's|each opponent's/i.test(o)) return false;
  return Object.keys(n).some(k => n[k] / all >= 0.4 && FIX_OWN_HIT[k].test(o));
}
function fixSpareWipes(list, d) {
  const hit = list.map(a => fixWipeHitsOwn(a.c, d));
  return list.filter((a, i) => !hit[i]).concat(list.filter((a, i) => hit[i]));
}
// "Gain life" only makes a win when the deck's plan uses life: a lifegain aim, or several cards that pay off gaining it.
function fixUsesLife(d) {
  if ((d.aims || []).some(a => /life/i.test(String(a)))) return true;
  const PAY = /whenever you gain life|if you would gain life|life you('ve| have)? gained/i;
  let k = 0;
  d.cards.forEach(e => {
    const x = find(e.n);
    if (x && PAY.test(x.o || '')) k += 1;
  });
  const cm = find(d.commander);
  return k + (cm && PAY.test(cm.o || '') ? 2 : 0) >= 3;
}
// Plan-aware Fix picks, batch B (roadmap 6b, design rebuild/roadmap/6b-design.md section 2). From the deck's
// chains (plans.js): a card that fills the thin side of a detected chain, a discard outlet in a deck that fills its hand, a
// sacrifice outlet in a deck of death triggers, or (Win routes) a death-trigger drain in a sacrifice deck is a plan pick
// (t 2) and leads its Fix menu when it does at least half as much for the deck as the best swap; a wipe that hits the deck's
// own main card type (t -1) comes after the others whatever its score; one that spares it is named so (t 1, order as before).
// p.pt: the tier; its reason is added to p.why.
const FIX_PLAN = new Map();
function fixPlanDeck(d) {
  const k = d.id + '#' + d.commander + '#' + d.cards.map(e => e.n + '×' + (e.q || 1)).join('|'),
    hit = FIX_PLAN.get(d.id);
  if (hit && hit.k === k) return hit.v;
  const P = planOf(d),
    rows = [];
  for (const n of [d.commander, d.partner].filter(Boolean)) {
    const c = find(n);
    if (c) rows.push({c, m: 3});
  }
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c && !tags(c).land) rows.push({c, m: e.q || 1});
  });
  // weight of cards doing it from their own text (not the type line): enablers of a full hand, death triggers
  const own = re => rows.reduce((s, r) => s + (chainOwn(r.c, re) ? chainSide(r.c, re) * r.m : 0), 0);
  const v = {
    P,
    // fills its hand (12+ repeatable draw, or 9+ and no maximum hand size), few ways to use it, and no plan to keep the cards
    // (hand-size payoffs)
    hand: (own(/^gdrm-1/) >= 12 || (own(/^ghs/) > 0 && own(/^gdrm-1/) >= 9)) && own(/^gdcm-1|^wdc[sm]/) < 3 && !P.chains.some(x => x.id === 'handsize'),
    dies: own(/^wdy[ma]|^wsc[ma]/) >= 4 && own(/^gscm.1/) < 3, // death triggers, few repeatable sacrifice outlets
    ar: P.chains.some(x => x.id === 'aristocrats') || own(/^wdy[ma]|^wsc[ma]/) >= 4,
    main: ''
  };
  // the deck's main card type (40%+ of its spells, as fixWipeHitsOwn counts), named in the wipe reasons
  {
    const n = {Creature: 0, Artifact: 0, Enchantment: 0};
    let all = 0;
    d.cards.forEach(e => {
      const x = find(e.n);
      if (!x || e.l || tags(x).land) return;
      all += e.q || 1;
      Object.keys(n).forEach(k => frontType(x).includes(k) && (n[k] += e.q || 1));
    });
    const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    if (all && n[k] / all >= 0.4) v.main = k.toLowerCase() + 's';
  }
  FIX_PLAN.set(d.id, {k, v});
  if (FIX_PLAN.size > 20) FIX_PLAN.delete(FIX_PLAN.keys().next().value);
  return v;
}
const FIX_DRAIN = /each opponent loses \d+ life|loses? \d+ life and you gain|deals? \d+ damage to each opponent|target (?:player|opponent) loses \d+ life/i;
function fixPlan(d, c, kind) {
  if (!c || !['ramp', 'draw', 'removal', 'wipe', 'wins'].includes(kind)) return {t: 0, w: ''};
  const F = fixPlanDeck(d);
  if (kind === 'wipe' && F.main) return fixWipeHitsOwn(c, d) ? {t: -1, w: 'also hits your ' + F.main} : {t: 1, w: 'spares your ' + F.main};
  for (const x of F.P.chains) {
    if (!x.thin) continue;
    const re = x.thin === 'enablers' ? x.ch.E : x.ch.P;
    if (chainOwn(c, re) && !x[x.thin === 'enablers' ? 'en' : 'pay'].includes(c.n))
      return {t: 2, w: 'thin side of your plan: ' + (x.thin === 'enablers' ? x.ch.en : x.ch.pay)};
  }
  if (F.hand && chainOwn(c, /^gdcm-1|^wdc[sm]/)) return {t: 2, w: 'a discard outlet for a deck that fills its hand'};
  if (F.dies && chainOwn(c, /^gscm.1/)) return {t: 2, w: 'a sacrifice outlet for your death triggers'};
  if (kind === 'wins' && F.ar && chainOwn(c, /^wdy[ma]/) && FIX_DRAIN.test(c.o || '')) return {t: 2, w: 'drains opponents as creatures die'};
  return {t: 0, w: ''};
}
// The Fix menu's order with the plan picks: plan picks first, then best score first.
function fixPlanSort(list) {
  const by = (a, b) => (b.dScore || 0) - (a.dScore || 0);
  const top = list.reduce((m, p) => Math.max(m, p.dScore || 0), 0),
    lead = p => (p.pt || 0) >= 2 && (p.dScore == null || top <= 0 || p.dScore >= top / 2);
  const rank = p => (lead(p) ? 0 : (p.pt || 0) < 0 ? 2 : 1);
  return list.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? (b.pt || 0) - (a.pt || 0) : 0) || by(a, b));
}
// What a surplus is traded for: the job furthest under its target, else a card that serves the deck's plan and adds to no job that is
// full. {is(card), w: in words}
function surplusWants(d, A, from, build) {
  const pc = build && !UP.planFill ? null : planJob(d); // the main plan's own cards first (strats.js); a build doesn't fill that count (owner)
  // never more of the same, nor more ramp for a deck with enough mana
  const again = c => tags(c).roles.has(from) || (tags(c).roles.has('ramp') && manaCount(A).off >= 0);
  if (pc && pc.have < pc.want) return {is: c => !tags(c).land && !again(c) && pc.did(c), w: pc.one};
  const T = A.T,
    gap = r => (T[r] ? (T[r] - (A.roles[r] || 0)) / T[r] : 0),
    r = ['draw', 'removal', 'wipe', 'ramp'].filter(x => x !== from && (x !== 'ramp' || manaCount(A).off < 0)).sort((a, b) => gap(b) - gap(a))[0];
  if (gap(r) > 0) return {is: c => !tags(c).land && !again(c) && tags(c).roles.has(r), w: FIX_KINDS[r].toLowerCase()};
  const full = c => ['ramp', 'draw', 'removal', 'wipe'].some(x => tags(c).roles.has(x) && (x === from || x === 'ramp' || (A.roles[x] || 0) >= (T[x] || 0) + jobRoom(T[x] || 0).ok)),
    plan = planGuard(d);
  return {is: c => !tags(c).land && !full(c) && (!plan || planCard(c, d)), w: plan ? 'a card of your plan' : 'a stronger card'};
}
function fixSwaps(d, kind, o) {
  o = o || {};
  if (d.format !== 'commander' || !find(d.commander)) return [];
  const ctx = ctxOf(d),
    A = analyze(d),
    T = A.T,
    val = o.val || (c => baseScore(c, d, ctx).s),
    n = o.n || 6;
  const inDeck = new Set(d.cards.map(e => keyOf(e.n)).concat([keyOf(d.commander)], d.partner ? [keyOf(d.partner)] : [])),
    dis = new Set((d.dismissed || []).map(keyOf));
  const priceOk = c => !d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier);
  const addOk = c =>
    c &&
    !inDeck.has(c._k) &&
    !dis.has(c._k) &&
    !isBasic(c.n) &&
    legalIn(c, d.format) &&
    c.ci.every(z => ctx.ident.includes(z)) &&
    mustOk(c, d) &&
    priceOk(c) &&
    (!o.only || o.only(c)) &&
    (!o.room || o.room(c)); // o.room: what the budget has left (engine/healthfill.js)
  const short = j => (o.plan && CUT_JOBS.includes(j) ? jobNeeded(A, j) : (A.roles[j] || 0) <= (T[j] || 0)); // a job at or below its target is not given up (the player's fixes count ramp with lands, as Health does)
  const spells = d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && !x.e.l && !tags(x.c).land)
    .map(x => ({n: x.e.n, c: x.c, v: val(x.c), roles: tags(x.c).roles}));
  // o.plan (the player's fixes, not the generator's): a card that serves the deck's plan is not the one to give up for a fix, unless
  // nothing else helps (keepsPlan, strength.js; owner's rule, 28 Dec: suggestions stay on plan)
  const cutsFor = keep => (o.plan ? worstFirst(cutsFor0(keep), d) : cutsFor0(keep));
  const cutsFor0 = keep =>
    spells
      .filter(x => ![...x.roles].some(r => ['ramp', 'draw', 'removal', 'wipe'].includes(r) && (r === keep || short(r))))
      .sort((a, b) => a.v - b.v),
    W = o.plan && UP.worst && strengthOn(d) ? cutWorth(d) : null;
  const evid = c => {
    const e = ctx.edh && edhOf(ctx.edh.map, c);
    return (e && e.inc >= 0.05) || (c.r && c.r < 3000);
  };
  const best0 = (f, k) =>
    LIB.filter(c => addOk(c) && f(c) && (o.only || evid(c)))
      .map(c => ({c, v: val(c)}))
      .sort((a, b) => b.v - a.v)
      .slice(0, k);
  // The best plan picks (fixPlan t 2) among the 60 strongest are tried after the usual cards (ext), so the usual
  // cards keep the cuts they get today
  const ext = [];
  const best = (f, k) => {
    const L = best0(f, Math.max(k, 60));
    L.forEach(a => (a.pf = fixPlan(d, a.c, kind)));
    ext.push(...L.slice(k).filter(a => a.pf.t >= 2).slice(0, 3));
    return L.slice(0, k);
  };
  // With o.score (the deck-score change of a swap), each fixing card is tried against the five cards the deck can best spare
  // and keeps the cut that leaves the deck strongest; the swaps are then listed best first.
  const pairUp = (adds, cuts, why, any) => {
    adds.forEach(a => (a.pf = a.pf || fixPlan(d, a.c, kind)));
    const X = ext.filter((a, i) => !adds.some(b => b.c._k === a.c._k) && ext.findIndex(b => b.c._k === a.c._k) === i);
    adds = o.score ? adds.slice(0, n + 4).concat(X) : adds.concat(X).map((a, i) => [a, i]).sort((x, y) => (y[0].pf.t >= 2) - (x[0].pf.t >= 2) || (x[0].pf.t < 0) - (y[0].pf.t < 0) || x[1] - y[1]).map(x => x[0]);
    const tag = (s, a) => (a.pf && a.pf.t ? Object.assign(s, {pt: a.pf.t, why: s.why + ' · ' + a.pf.w}) : s);
    if (!o.score) return adds.slice(0, Math.min(n, cuts.length)).map((a, i) => tag({cut: cuts[i].n, add: a.c.n, q: 1, kind, why}, a));
    const spare = o.spareLands && o.landScore && !adds.some(a => tags(a.c).land) ? spareLands(d) : [],
      uL = [];
    const used = new Set(),
      out = [];
    for (const [ai, a] of adds.entries()) {
      let b = null;
      let may = cuts.filter(x => !used.has(x.n) && (any || !o.plan || tags(x.c || find(x.n)).land || keepsPlan(x.c, a.c, d)));
      const fx = W ? may.filter(x => cutFixes(W[x.n], a.c, d, A)) : []; // a cut that mends another problem comes before the rest
      if (fx.length) may = fx;
      for (const cu of may.slice(0, 5)) {
        const v = o.score(cu.n, a.c.n);
        if (v != null && (!b || v > b.v)) b = {cu, v};
      }
      // a spare land (the deck runs more than its target) can go instead; land changes need fresh practice games to measure
      const ln = ai < 3 && spare.find((x, i) => !uL.includes(i));
      if (ln) {
        const v = o.landScore(ln, a.c.n);
        if (v != null && (!b || v > b.v)) b = {cu: {n: ln}, v, land: spare.findIndex((x, i) => x === ln && !uL.includes(i))};
      }
      if (b) {
        if (b.land != null) uL.push(b.land);
        else used.add(b.cu.n);
        out.push(tag({
          cut: b.cu.n,
          add: a.c.n,
          q: 1,
          kind,
          why: b.land != null ? why + ' · takes out a spare land' : why,
          dScore: b.v
        }, a));
      }
    }
    if (o.plan && !any && !out.some(p => p.dScore > 0)) return pairUp(adds, cuts, why, true);
    return fixPlanSort(out).slice(0, n);
  };
  if (['ramp', 'draw', 'removal', 'wipe'].includes(kind))
    return pairUp(
      kind === 'wipe'
        ? fixSpareWipes(best(c => !tags(c).land && tags(c).roles.has(kind), n + 8), d).slice(0, n)
        : kind === 'ramp' && multiNeed(d)
          ? multiFirst(best(c => !tags(c).land && tags(c).roles.has(kind), n + 14), d, a => a.c).slice(0, n + 4)
          : best(c => !tags(c).land && tags(c).roles.has(kind), n),
      cutsFor(kind),
      'Adds ' + FIX_KINDS[kind].toLowerCase()
    );
  if (kind === 'plan') {
    // cards that do the main plan's own job; mana past the ramp target goes first, then what the deck can best spare
    const pc = planJob(d);
    if (!pc) return [];
    const over = A.roles.ramp - T.ramp,
      L = cutsFor('').filter(x => !pc.did(x.c)),
      first = over > 0 ? L.filter(x => x.roles.has('ramp')).slice(0, over) : [];
    return pairUp(best(c => pc.did(c) && !tags(c).land, n), first.concat(L.filter(x => !first.includes(x))), 'Does what your main plan is about');
  }
  if (kind === 'landsUp') {
    const isL = c => tags(c).land && [...landColors(c)].some(z => ctx.ident.includes(z)) && landSpeed(c) !== 'tapped',
      two = multiNeed(d) ? best(c => isL(c) && multiLand(c, ctx.ident), n) : [],
      lands = two.length >= n ? two : two.concat(best(c => isL(c) && !two.some(x => x.c === c), n - two.length));
    const bas = splitBasics(Math.max(1, n - lands.length), ctx)
      .map(x => ({c: find(x.n), v: 0}))
      .filter(x => x.c);
    return pairUp(lands.concat(bas), cutsFor(''), 'Adds a land');
  }
  // too many of something (owner, 28 Dec): the surplus goes for what the deck is short of
  if (/Down$/.test(kind)) {
    const j = kind.slice(0, -4),
      L =
        j === 'lands'
          ? d.cards
              .map(e => ({e, c: find(e.n)}))
              .filter(x => x.c && !x.e.l && tags(x.c).land)
              .map(x => ({n: x.e.n, v: isBasic(x.c.n) ? -1 : val(x.c) - (landSpeed(x.c) === 'tapped' ? 5 : 0)}))
              .sort((a, b) => a.v - b.v)
          : // a card that also does another job the deck needs, or serves its plan, is not the spare one
            spells
              .filter(x => x.roles.has(j) && !CORE.has(x.c._n) && ![...x.roles].some(r => r !== j && JOBS.includes(r) && short(r)) && !(planGuard(d) && planCard(x.c, d)))
              .sort((a, b) => a.v - b.v),
      W = surplusWants(d, A, j, o.build);
    return pairUp(best(W.is, n), L, (j === 'lands' ? 'Swaps a spare land for ' : 'Swaps spare ' + FIX_KINDS[j].toLowerCase() + ' for ') + W.w);
  }
  if (kind === 'mana') {
    if (ctx.ident.length < 2) return []; // one-colour decks can't be stuck on a colour
    const cols = c => [...landColors(c)].filter(z => ctx.ident.includes(z)).length;
    // in: lands that make two or more of the deck's colours and can enter untapped. Out: lands that always enter tapped, then
    // spare basics (from the most common type). Other lands may do something besides make mana, so they are left alone.
    const adds = best(c => tags(c).land && cols(c) >= 2 && landSpeed(c) !== 'tapped', n + 3);
    const basicsBy = {};
    d.cards.forEach(e => {
      const c = find(e.n);
      if (c && isBasic(c.n)) basicsBy[c.n] = (basicsBy[c.n] || 0) + e.q;
    });
    const L = d.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(x => x.c && !x.e.l && tags(x.c).land && (landSpeed(x.c) === 'tapped' || isBasic(x.c.n)))
      .map(x => ({
        n: x.e.n,
        v:
          (landSpeed(x.c) === 'tapped' && !isBasic(x.c.n) ? 0 : 10) -
          (isBasic(x.c.n) ? basicsBy[x.c.n] || 0 : 0) * 0.1 +
          cols(x.c)
      }));
    const cuts = [];
    L.sort((a, b) => a.v - b.v).forEach(x => {
      if (isBasic(x.n)) {
        const k = cuts.filter(y => y.n === x.n).length;
        if (k < Math.min(3, (basicsBy[x.n] || 0) - 1)) for (let q = 0; q < 1; q++) cuts.push(x);
      } else cuts.push(x);
    });
    // a basic can be cut more than once: each pairing takes one copy
    const used = new Map(),
      out = [];
    for (const a of adds) {
      if (out.length >= n) break;
      const cu = cuts.find(
        x =>
          (used.get(x.n) || 0) < (isBasic(x.n) ? Math.min(3, (basicsBy[x.n] || 0) - 1) : 1) &&
          landCovers(find(x.n), a.c, ctx.ident)
      );
      if (!cu) continue;
      used.set(cu.n, (used.get(cu.n) || 0) + 1);
      const v = o.landScore ? o.landScore(cu.n, a.c.n) : undefined;
      out.push({
        cut: cu.n,
        add: a.c.n,
        q: 1,
        kind,
        why:
          landSpeed(find(cu.n)) === 'tapped'
            ? 'Replaces a land that enters tapped'
            : 'Replaces a basic with a land making more of your colors',
        dScore: v
      });
    }
    return out.filter(x => x.dScore == null || x.dScore >= -0.05).sort((a, b) => (b.dScore || 0) - (a.dScore || 0));
  }
  if (kind === 'curve') {
    const nFin = spells.filter(x => isFinisher(x.c)).length,
      hi = spells
      .filter(x => (x.c.cmc || 0) >= 5 && ![...x.roles].some(r => JOBS.includes(r) && short(r)) && (nFin > 5 || !isFinisher(x.c)))   // a way to win stays while the deck has few (Anje: the curve fix took Archon of Cruelty)   // a card with no job can go (it was always kept: short('x'))
      .sort((a, b) => a.v - (a.c.cmc || 0) - (b.v - (b.c.cmc || 0)));
    if (o.plan) hi.splice(0, hi.length, ...offPlanFirst(hi, d));
    const out = [];
    const used = new Set();
    for (const h of hi) {
      if (out.length >= n) break;
      const j = [...h.roles].find(r => JOBS.includes(r));
      const a = LIB.filter(
        c => addOk(c) && !used.has(c._k) && !tags(c).land && (c.cmc || 0) <= 2 && (!j || tags(c).roles.has(j)) && (j === 'ramp' || !tags(c).roles.has('ramp') || A.roles.ramp < T.ramp) && evid(c)   // past its ramp target a deck gets no more ramp for a curve swap (more ramp lowers its land target)
      )
        .map(c => ({c, v: val(c)}))
        .sort((x, y) => y.v - x.v)[0];
      if (a) {
        used.add(a.c._k);
        out.push({
          cut: h.n,
          add: a.c.n,
          q: 1,
          kind,
          why: 'Mana value ' + (h.c.cmc || 0) + ' → ' + (a.c.cmc || 0),
          dScore: o.score ? o.score(h.n, a.c.n) : undefined
        });
      }
    }
    return o.score ? out.sort((x, y) => (y.dScore || 0) - (x.dScore || 0)) : out;
  }
  if (kind === 'wins') {
    const cb = COMBOS.list.length ? combosOf(d, ctx.ident) : {near: []},
      seen = new Set();
    const life = fixUsesLife(d);
    const adds = cb.near
      .filter(x => x.x.win && (life || !/way to gain life/i.test(x.x.note || '')))
      .map(x => find(x.miss))
      .filter(c => addOk(c) && !seen.has(c._k) && seen.add(c._k))
      .map(c => ({c, v: val(c)}));
    const fin =
      adds.length >= n ? [] : best(c => !tags(c).land && isFinisher(c) && !adds.some(a => a.c._k === c._k), n - adds.length);
    // in a sacrifice deck, death-trigger drains (Blood Artist, Zulaport Cutthroat) are ways to win too
    if (fixPlanDeck(d).ar)
      ext.push(...best(c => !tags(c).land && !isFinisher(c) && FIX_DRAIN.test(c.o || '') && chainOwn(c, /^wdy[ma]/) && !adds.some(a => a.c._k === c._k), 2));
    return pairUp(adds.concat(fin), cutsFor(''), 'Adds a way to win');
  }
  return [];
}
// "I want this card in my deck": rank what the deck can best do without. A land replaces a land, a spell a spell.
// Cards that would leave ramp/draw/removal/wipes short, or identity cards making way for an off-theme card, are
// held back; a card with a similar mana cost is preferred so the curve stays put. Locked cards are never offered.
// Spare lands: when a deck runs more lands than its target, the extras may go for other cards (owner's rule). Lands that
// enter tapped first, then basics from the most common type; lands that do something besides make mana are kept. At most
// the surplus is offered (a basic can be named more than once, one copy each).
function spareLands(d) {
  const A = analyze(d),
    extra = A.lands - A.T.lands;
  if (extra <= 0) return [];
  const L = d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && !x.e.l && tags(x.c).land && (isBasic(x.c.n) || landSpeed(x.c) === 'tapped'));
  const out = [];
  L.filter(x => !isBasic(x.c.n)).forEach(x => out.push(x.e.n));
  L.filter(x => isBasic(x.c.n))
    .sort((a, b) => b.e.q - a.e.q)
    .forEach(x => {
      for (let i = 0; i < Math.max(0, x.e.q - 1); i++) out.push(x.e.n);
    });
  return out.slice(0, extra);
}
// A deck is short of lands when the Lands and ramp check says so: then a spell may make room for a land (owner, Build 138), if the deck
// score agrees. The Lands check says the same (28 Dec: it also read the practice games, so a deck at 35 of 35 lands was told that
// missing lands were its bigger problem).
function manaStarved(d) {
  const A = analyze(d);
  if (d.format !== 'commander') return A.lands < A.T.lands;
  const m = manaRead(A);
  return m.side === 'under' && m.key === 'Lands';
}
// The lands the Mana fix offers: untapped lands making two or more of the deck's colours, then (short of mana) any untapped land
// making a deck colour.
function manaAdds(d, n, starved) {
  const ctx = ctxOf(d),
    inDeck = new Set(d.cards.map(e => keyOf(e.n))),
    dis = new Set((d.dismissed || []).map(keyOf)),
    val = c => baseScore(c, d, ctx).s;
  const ok = c =>
    tags(c).land &&
    !isBasic(c.n) &&
    !monoJunkLand(c, ctx.ident) &&
    !inDeck.has(c._k) &&
    !dis.has(c._k) &&
    legalIn(c, d.format) &&
    c.ci.every(z => ctx.ident.includes(z)) &&
    mustOk(c, d) &&
    (!d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier)) &&
    landSpeed(c) !== 'tapped';
  const evid = c => {
      const e = ctx.edh && edhOf(ctx.edh.map, c);
      return (e && e.inc >= 0.05) || (c.r && c.r < 3000);
    },
    cols = c => [...landColors(c)].filter(z => ctx.ident.includes(z)).length;
  return LIB.filter(c => ok(c) && evid(c) && (ctx.ident.length < 2 ? cols(c) >= 1 : cols(c) >= 2 || (starved && cols(c) >= 1)))
    .map(c => ({c, v: val(c)}))
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map(x => x.c);
}
// Basics the deck can spare (past what its own cards look for) and the multicolour lands that could take their place, best first: the
// lands its players run lead, and none enters tapped every time. [{cut, adds: [card]}]
function multiLandSwaps(d) {
  const id = ctxOf(d).ident,
    B = d.cards.filter(e => isBasic(e.n) && !e.l && find(e.n)),
    n = B.reduce((a, e) => a + e.q, 0) - basicsKept(d);
  if (n <= 0) return [];
  const L = manaAdds(d, 60).filter(c => multiLand(c, id));
  return B.filter(e => e.q > 1)
    .sort((a, b) => b.q - a.q)
    .slice(0, n)
    .map(e => ({cut: e.n, adds: L.filter(c => landCovers(find(e.n), c, id))}));
}
// Which card should go for this one (owner, 29 Dec: "Suggestions for removal should consider a cards role")? The card's job decides
// before its power does, read with the Health tab's own counts and targets so the two agree:
//   0.5 its job is one Health says is a problem of too many, and the card coming in adds no problem: the swap mends the deck (owner, 31 Dec)
//   1 it does the same job as the card coming in (for a card with no counted job: the same protection, tutor or plan job)
//   2 its job is one Health says the deck has too many of, or it does no job and serves no plan
//   3 it is spare, but less clearly so: a job a card or two over its target, a finisher, a card of the plan
//   9 never offered: it does a job the deck still needs and the card coming in does not
// When the deck is short of the incoming card's own job, a swap inside that job fixes nothing, so tier 1 waits with tier 3.
const CUT_JOBS = ['ramp', 'draw', 'removal', 'wipe'];
// would the deck be under its target without one of its cards for this job? Ramp counts together with lands (manaCount)
function jobNeeded(A, r) {
  if (r === 'ramp') {
    const m = manaCount(A);
    return m.ramp <= 0 || m.off <= 0;
  }
  return (A.roles[r] || 0) <= (A.T[r] || 0);
}
// does Health say there are too many?
function jobTooMany(d, A, r) {
  if (r === 'ramp') {
    const m = manaCount(A);
    return m.ramp > 0 && m.off > MANA_ROOM.ok;
  }
  return jobOver(d, A, r) > jobRoom(A.T[r] || 0).ok;
}
// how many cards have to go before Health stops calling it a problem
function jobExcess(d, A, r) {
  return Math.max(0, r === 'ramp' ? Math.min(manaCount(A).off - MANA_ROOM.ok, manaCount(A).ramp) : jobOver(d, A, r) - jobRoom(A.T[r] || 0).ok);
}
// would one more be too many?
function jobFull(d, A, r) {
  return r === 'ramp' ? manaCount(A).off + 1 > MANA_ROOM.ok : (A.roles[r] || 0) + 1 - (A.T[r] || 0) > jobRoom(A.T[r] || 0).ok;
}
// is the deck so short of it that Health calls it a problem? One short, or within 15%, is fine (as hpLevel, ui/health.js)
function jobShort(A, r) {
  const t = A.T[r] || 0;
  if (r === 'ramp') return manaCount(A).ramp < 0 && manaRead(A).side === 'under' && ['okay', 'bad'].includes(manaRead(A).lv);
  return t - (A.roles[r] || 0) > Math.max(1, t * 0.15);
}
// does this swap take away a job the deck still needs?
function cutLosesJob(cut, add, A) {
  return !tags(cut).land && CUT_JOBS.some(r => tags(cut).roles.has(r) && !tags(add).roles.has(r) && jobNeeded(A, r));
}
// {tier, why} for one spell going out for another
function cutTier(c, add, d, A, ctx, short) {
  const has = (x, r) => tags(x).roles.has(r),
    jobs = CUT_JOBS.filter(r => has(c, r)),
    addJobs = CUT_JOBS.filter(r => has(add, r)),
    lost = jobs.filter(r => !addJobs.includes(r)),
    word = L => L.map(r => JOB_LABEL[r] || r).join(' and ');
  if (cutLosesJob(c, add, A)) return {tier: 9, why: 'Its ' + word(lost.filter(r => jobNeeded(A, r))) + ' job is still needed'};
  let same = jobs.filter(r => addJobs.includes(r)),
    w = same.length ? 'Same job: ' + word(same) : '';
  if (!addJobs.length && !lost.length) {
    const other = ['protect', 'counter', 'tutor'].filter(r => has(c, r) && has(add, r)),
      aims = other.length ? [] : (d.aims || []).filter(a => matchAim(c, a, ctx.tribe) >= 0.7 && matchAim(add, a, ctx.tribe) >= 0.7);
    if (other.length) w = 'Same job: ' + word(other);
    else if (aims.length) w = 'Same part of your plan: ' + aimLabel(aims[0], ctx.tribe);
  }
  const plan = planGuard(d) ? planCard(c, d) : baseScore(c, d, ctx).hit;
  if (UP.worst && lost.length && lost.length === jobs.length && !plan && lost.every(r => jobTooMany(d, A, r)) && !addJobs.some(r => jobFull(d, A, r)))
    return {tier: 0.5, why: 'Fixes a health problem: you have more ' + word(lost) + ' than you need'};
  if (w) return {tier: short ? 3 : 1, why: w};
  if (lost.length)
    return lost.every(r => jobTooMany(d, A, r)) && !plan
      ? {tier: 2, why: 'You have more ' + word(lost) + ' than you need'}
      : {tier: 3, why: 'You can spare its ' + word(lost) + ' job'};
  if (plan) return {tier: 3, why: 'Part of your plan, but no job the deck is short of'};
  if (isFinisher(c) || ['protect', 'counter', 'tutor'].some(r => has(c, r))) return {tier: 3, why: 'Not a job the deck is short of'};
  return {tier: 2, why: 'Not one of your ramp, draw, removal or plan cards'};
}
// The order of measured cuts inside one group: illegal or off-colour cards, then swaps that raise the deck, the worst card first, then
// the rest, least harmful first
function cutOrder(a, b) {
  const f = x => (x.s <= -80 ? 0 : x.dScore == null || x.dScore >= 0.05 ? 1 : 2),
    v = x => x.dScore ?? -1e9;
  return f(a) - f(b) || (f(a) === 1 && a.w != null && b.w != null ? a.w - b.w : v(b) - v(a));
}
const LAND_W = 0.3; // a spare land beside the spells' cutWorth: after the clearly bad cards, before the middling ones
function bestCuts(d, addName, k, o) {
  o = o || {};
  const add = find(addName);
  if (!add) return [];
  const A = analyze(d),
    ctx = A.ctx,
    T = A.T,
    top = (d.aims || [])[0],
    addLand = tags(add).land,
    roles = Object.assign({}, A.roles);
  if (!addLand)
    tags(add).roles.forEach(r => {
      if (r in roles) roles[r]++;
    });
  const isId = c => !!(top && matchAim(c, top, ctx.tribe) >= 0.7),
    addId = !addLand && isId(add),
    // Searched cards replace by function (owner, 1 Nov): a card sharing the incoming card's jobs is the natural cut, and a card
    // doing a job the deck is short of is never cut (counted with the incoming card in).
    addRoles = addLand ? [] : [...tags(add).roles].filter(r => r in A.roles),
    out = [];
  out.addShort = addRoles.some(r => (UP.worst && CUT_JOBS.includes(r) ? jobShort(A, r) : A.roles[r] < T[r]));
  for (const e of d.cards) {
    if (e.l || norm(e.n) === add._n) continue;
    const c = find(e.n);
    if (!c) continue;
    const land = tags(c).land;
    if (land !== addLand && !(addLand && o.starved && !land)) continue; // short of mana: a spell may go for a land (Build 138)
    if (land) {
      out.push(
        isBasic(c.n)
          ? {n: e.n, s: -e.q, why: ['You run ' + e.q + ' of these']}
          : {n: e.n, s: baseScore(c, d, ctx).s + 3, why: ['Least useful land']}
      );
      continue;
    }
    const b = baseScore(c, d, ctx);
    let s = b.s,
      why = addLand
        ? 'The deck runs short of lands: a weak spell can make room'
        : b.hit
          ? 'Weakest fit for the build'
          : "Doesn't serve the build";
    tags(c).roles.forEach(r => {
      if (r in roles) s += roles[r] - 1 < T[r] ? 2.5 : 0.6;
    });
    s += 0.2 * Math.abs(c.cmc - add.cmc);
    const same = addRoles.filter(r => tags(c).roles.has(r)),
      shortJob = !addLand && cutLosesJob(c, add, A);
    if (same.length && !shortJob && !addLand) s -= 3;
    if (isId(c) && !addId) s += 2;
    if (mainType(c) !== mainType(add)) s += 1.5;
    const J = addLand ? null : cutTier(c, add, d, A, ctx, out.addShort);
    if (J) why = J.why;
    if (!legalIn(c, d.format)) {
      s = -90;
      why = 'Not legal in ' + d.format;
    } else if (!c.ci.every(x => ctx.ident.includes(x))) {
      s = -80;
      why = 'Outside your colors';
    }
    out.push(addLand ? {n: e.n, s: s + 4, spell: true, why: [why], shortJob: cutLosesJob(c, add, A)} : {n: e.n, s, why: [why], same, tier: s <= -80 ? 0 : J.tier, shortJob: J.tier === 9});
  }
  if (!addLand)
    [...new Set(spareLands(d))].forEach(n =>
      out.push({n, s: 50, land: true, tier: manaCount(A).off > MANA_ROOM.ok ? (UP.worst && !addRoles.some(r => CUT_JOBS.includes(r) && jobFull(d, A, r)) ? 0.5 : 2) : 3, why: ['Spare land: ' + A.lands + ' lands, about ' + T.lands + ' needed']})
    );
  // the worst card first inside each group (owner, 31 Dec): power, plan and health together
  const W = !addLand && UP.worst && strengthOn(d) ? cutWorth(d) : null;
  if (W)
    out.forEach(x => {
      const k = find(x.n);
      if (x.land) x.w = LAND_W;
      if (x.land || x.s <= -80 || !k) return;
      if (!W[k.n]) return void (x.w = 1);
      x.w = W[k.n].w;
      const m = W[k.n].why.filter(y => !/than you need|no job/.test(y));
      if (m.length) x.why = [x.why[0] + '. ' + cutSay(m)];
    });
  const res = out.sort((a, b) => (a.tier || 0) - (b.tier || 0) || (a.w != null && b.w != null ? a.w - b.w : 0) || a.s - b.s).slice(0, k || 3);
  res.addShort = out.addShort;
  return res;
}
const JOB_WORD = {ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'a board wipe', protection: 'protection', tutor: 'a tutor'};
// Player tip for a card being added by hand: how well does it fit this deck, and why?
// sw (optional): the measured best swap for this card, {cut, dScore, gain}. The tip then leads with what the swap does to the
// deck score, and the card's own rating (play data, fit) is kept as a separate signal instead of contradicting it.
const IMPACT = [
  [2, 'Major upgrade', 'great'],
  [1, 'Strong upgrade', 'good'],
  [SCORE_MIN, 'Small upgrade', 'ok'],
  [-SCORE_MIN + 1e-9, 'No real change', 'ok'],
  [-Infinity, 'Lowers the deck score', 'poor']
];
const POWER_IMPACT = [
  [1.5, 'Major upgrade', 'great'],
  [0.75, 'Strong upgrade', 'good'],
  [0.05, 'Small upgrade', 'ok'],
  [-0.05, 'Power unchanged', 'ok'],
  [-Infinity, 'Lowers power', 'poor']
];
const PART_LABEL = {
  synergy: 'synergy',
  balance: 'balance (jobs and lands)',
  quality: 'card quality',
  routes: 'ways to win',
  mana: 'mana'
};
function evalFit(d, c, sw) {
  const A = analyze(d),
    ctx = A.ctx,
    T = A.T,
    tg = tags(c),
    b = baseScore(c, d, ctx),
    pros = [],
    cons = [],
    cmdName = ctx.cmd ? ctx.cmd.n.split(',')[0] : '';
  let pts = 0;
  if (!legalIn(c, d.format))
    return {
      level: 'bad',
      title: 'Not legal here',
      pros,
      cons: [
        c.n +
          ' is not legal in ' +
          (d.format === 'commander' ? 'Commander' : 'Standard') +
          ', so the deck could not be played with it.'
      ]
    };
  if (tg.land) {
    if (A.lands < T.lands) {
      pts += 2;
      pros.push('The deck has ' + A.lands + ' lands and wants about ' + T.lands + ', so another land helps.');
    } else
      cons.push(
        'The deck already has ' +
          A.lands +
          ' lands (target ' +
          T.lands +
          '), so it should replace one of them rather than a spell.'
      );
    if (!isBasic(c.n)) {
      if (c.r && c.r < 1500) {
        pts += 2;
        pros.push('A widely played land.');
      } else pts += 1;
    }
    if (/enters (the battlefield )?tapped/i.test(c.o || '')) cons.push('It enters tapped, which slows you down a turn.');
  } else {
    // Every mechanic of the build counts, not only the first: the main plan, the secondary plans, partial fits, the
    // commander's own strategy and the filters. A card that does a core job, or a staple, is never told it fits no plan.
    const aims = [],
      part = [],
      AL = (d.aims || []).map(a => aimLabel(a, ctx.tribe));
    (d.aims || []).forEach((a, i) => {
      const m = matchAim(c, a, ctx.tribe);
      const feed = m >= 0.7 ? '' : aimFeed(c, a); // an outlet that feeds the plan (strats.js; owner, 28 Dec)
      if (m >= 0.7 || feed) aims.push({i, l: AL[i], feed});
      else if (m >= 0.3) part.push(AL[i]);
    });
    const multi = aims.length >= 2,
      fb = filtBonus(c, d),
      jobby = ['ramp', 'draw', 'removal', 'wipe', 'protect', 'counter', 'tutor'].some(r => tg.roles.has(r)),
      staple = CORE.has(c._n) || (c.r && c.r < 250);
    const ft = foreignTribe(c),
      wrongTribe = ft && ft !== ctx.tribe && !(ctx.cmd && new RegExp('\\b' + ft + '\\b').test(ctx.cmd.t));
    if (wrongTribe) {
      pts -= 3;
      cons.push(
        'It rewards ' +
          ft +
          ' cards' +
          (ctx.tribe ? ', and this is a ' + ctx.tribe + ' deck' : ', which this deck is not built around') +
          ', so most of its text would do nothing.'
      );
    } else if (aims.length) {
      // Plans are weighted by rank but closely: the main plan 2, the second 1.75, the third 1.5, and each further plan a
      // card hits adds 1.25. A card that hits two secondary plans (3) outweighs one that only hits the main plan (2).
      const main = aims.find(x => x.i === 0),
        sub = aims.filter(x => x.i > 0).map(x => x.l),
        w = i => Math.max(1, 2 - 0.25 * i);
      const lead = aims.find(x => !x.feed) || aims[0];
      // plans past the fifth say less each, and so does feeding a plan instead of being one of its cards
      pts += w(lead.i) * (lead.feed ? 0.75 : 1) + aims.filter(x => x !== lead).reduce((n, x) => n + (x.i < 5 ? 1.25 : 0.75) * (x.feed ? 0.8 : 1), 0);
      pros.push(
        main
          ? 'Supports the deck’s main plan (' + main.l + ')' + (sub.length ? ' and also ' + sub.join(', ') : '') + '.'
          : 'Supports ' +
              (sub.length > 1
                ? ['two', 'three', 'four'][sub.length - 2] + ' of the deck’s secondary plans: ' + sub.slice(0, -1).join(', ') + ' and ' + sub[sub.length - 1]
                : 'a secondary plan of the deck: ' + sub[0]) +
              '.'
      );
      aims.filter(x => x.feed).forEach(x => pros.push('For ' + x.l + ', it ' + x.feed + '.'));
      if (swapWhy(c, d)) pros.push('It ' + swapWhy(c, d) + '.');
      if (aims.length >= 2 && AL.length >= 2) pros.push('It hits ' + aims.length + ' of the deck’s ' + AL.length + ' plans.');
    } else if (swapWhy(c, d)) {
      pts += 2;
      pros.push('It ' + swapWhy(c, d) + '.');   // engine/textswap.js
    } else if (ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1)) {
      pts += 2;
      pros.push('Works with ' + cmdName + '’s own strategy.');
    } else if (typeof paysCmd === 'function' && paysCmd(c, d)) {
      pts += 2;
      pros.push('It triggers on what ' + cmdName + ' does.');
    } else if (typeof colourFit === 'function' && colourFit(c, d)) {
      pts += 2;
      pros.push('It grows with the number of colors you play, and this deck has ' + (ctx.ident.length === 5 ? 'all five' : 'four') + '.');
    } else if (typeof onPlan === 'function' && ctx.edh && onPlan(c, d)) {
      pts += 1;
      pros.push('Players run it with ' + cmdName + ' far more than in other decks.');
    } else if (fb.why.length) {
      pts += 1;
      pros.push('Matches your filters: ' + fb.why.join(', ') + '.');
    } else if (part.length) {
      pros.push('Loosely ties into ' + part.join(', ') + ', though it isn’t a core piece.');
    } else if (jobby || staple) {
      /* a job card or a staple earns its slot without feeding a plan; its job is judged below */
    } else if (AL.length || ctx.cmdThemes.length) {
      pts -= 1;
      cons.push(
        'It doesn’t feed any of the deck’s plans' +
          (AL.length ? ' (' + AL.join(', ') + ')' : '') +
          (ctx.cmdThemes.length && cmdName ? ' or ' + cmdName + '’s own strategy' : '') +
          '.'
      );
    }
    if (d.goal) {
      // the goal the player confirmed (engine/cmdgoal.js)
      const bad = cgBad(c, d), w = cgWhy(c, d);
      if (bad) (pts -= 3), cons.push('It works against your goal: it ' + bad + '.');
      else if (w && !swapWhy(c, d)) (pts += 1), pros.push('For your goal, it ' + w + '.');
    }
    if (ctx.edh) {
      const x = edhOf(ctx.edh.map, c);
      if (x) {
        const pc = Math.round(x.inc * 100);
        if (x.inc >= 0.25) {
          pts += 2;
          pros.push('Played in ' + pc + '% of ' + cmdName + ' decks.');
        } else {
          pts += 1;
          pros.push(
            'Shows up in ' +
              Math.max(1, pc) +
              '% of ' +
              cmdName +
              ' decks' +
              (x.syn > 0.1 ? ', far more than in other decks' : '') +
              '.'
          );
        }
      } else if (ctx.edh.map.size > 80 && multi && d.aimAuto === false) {
        // plans the player chose: what most players of this commander build says little about a card that does two of them
        pros.push('Few ' + cmdName + ' players run it, but it suits the plans you picked.');
      } else if (ctx.edh.map.size > 80) {
        pts -= multi ? 0.5 : 1;
        cons.push(cmdName + ' players rarely run it.');
      }
    }
    const RN = {ramp: 'mana ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes'};
    let filled = false;
    for (const r in RN)
      if (tg.roles.has(r)) {
        if (A.roles[r] < T[r]) {
          if (!filled) pts += 2;
          filled = true;
          pros.push('The deck is short on ' + RN[r] + ' (' + A.roles[r] + ' of about ' + T[r] + ') and this adds one.');
        } else if (!sw) pros.push('Adds ' + RN[r] + '; the deck already has enough (' + A.roles[r] + ').');
      } // with a measured swap, the score line says what it adds
    if (CORE.has(c._n) || (c.r && c.r < 300)) {
      pts += 1;
      pros.push('A staple that is good in almost any deck.');
    }
    if (ctx.bracket && c.gc) {
      const nb = bracketOf(ctx.gcIn + 1, ctx.mldIn);
      cons.push(
        nb > ctx.bracket
          ? 'A Game Changer. Adding it moves the deck from Bracket ' + ctx.bracket + ' to Bracket ' + nb + '.'
          : 'A Game Changer: it would be number ' +
              (ctx.gcIn + 1) +
              (ctx.bracket === 3 ? ' of the 3 that Bracket 3 allows.' : ' in the deck.')
      );
    }
    if (ctx.bracket && ctx.bracket < 4 && BTAGS.mld.has(c._n))
      cons.push('Mass land denial. Adding it moves the deck from Bracket ' + ctx.bracket + ' to Bracket 4.');
    const big = A.curve[5] + A.curve[6],
      bigMax = Math.round(A.nonland * 0.18);
    if (c.cmc >= 5 && A.nonland >= 20 && big >= bigMax) {
      pts -= 1;
      cons.push('The deck already has ' + big + ' cards costing 5 or more; another expensive card makes slow hands more likely.');
    } else if (c.cmc <= 2 && A.avg > 3.4)
      pros.push('Cheap to cast, which helps a deck whose average cost is ' + A.avg.toFixed(1) + '.');
    const offF = c.ci.filter(x => !ctx.focus.includes(x) && ctx.ident.includes(x));
    if (offF.length)
      cons.push(
        'It needs ' +
          offF.map(k => ({W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green'})[k]).join(' and ') +
          ' mana, which is not one of your focus colors.'
      );
    // with card strength on, cards are ranked by the value the upgrade list picks with, so the tip and the list agree
    const sc = [],
      sv = typeof strengthOn === 'function' && strengthOn(d),
      rank = x => (sv ? strValue(x, d) : baseScore(x, d, ctx).s),
      mine = sv ? rank(c) : b.s;
    d.cards.forEach(en => {
      const x = find(en.n);
      if (x && !tags(x).land) sc.push(rank(x));
    });
    if (sc.length >= 10) {
      const below = sc.filter(v => v < mine).length,
        pc = below / sc.length;
      if (pc >= 0.6) {
        pts += 1;
        pros.push('By my scoring it beats ' + below + ' of the ' + sc.length + ' spells already in the deck.');
      }
      // that ranking already counts how rarely players run it, so a card hitting two or more plans isn't marked down twice
      else if (pc <= 0.15) {
        const up = sw && sw.dScore != null && sw.dScore >= SCORE_MIN,
          nw = newCard(c);
        if (!multi && !up && !nw) pts -= 1;
        cons.push(
          nw
            ? 'It is a new card (first printed ' +
                nw +
                '), so players have had little time to pick it up; on the play data so far it rates below most spells in the deck.'
            : up
            ? 'On play data and fit alone it rates below nearly every spell in the deck' +
                '; the score gain comes from the swap itself (see above).'
            : 'By my scoring it ranks below nearly every spell already in the deck.'
        );
      }
    }
  }
  const level = pts >= 4 ? 'great' : pts >= 2 ? 'good' : pts >= -1 ? 'ok' : 'poor';
  if (!pros.length && !cons.length) cons.push('Nothing in its text connects to the deck’s plan, but nothing clashes with it.');
  const fitT = {great: 'Great fit', good: 'Good fit', ok: 'Playable, not a natural fit', poor: 'Poor fit'}[level];
  if (sw && sw.dScore != null && !tags(c).land) {
    // with card strength on (sw.pw, the power change the Upgrades row shows) the verdict follows power, not the deck score
    const im = sw.pw != null ? POWER_IMPACT.find(x => sw.pw >= x[0]) : IMPACT.find(x => sw.dScore >= x[0]),
      g = Object.entries(sw.gain || {})
        .filter(([, v]) => Math.abs(v) >= 0.05)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const s = (sw.dScore >= 0 ? '+' : '−') + Math.abs(sw.dScore).toFixed(1);
    if (sw.pw == null) pros.unshift(
      'Swapping out ' +
        sw.cut +
        ' changes the deck score by ' +
        s +
        (g.length
          ? ': ' +
            g
              .slice(0, 3)
              .map(([k, v]) => PART_LABEL[k] + ' ' + (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1))
              .join(', ')
          : '') +
        '.'
    );
    return {level: im[2], title: im[1] + ' · ' + fitT.toLowerCase(), fit: level, impact: im[1], pros, cons};
  }
  return {level, title: fitT, fit: level, pros, cons};
}

// A card first printed in the last 12 months (owner, 26 Oct: The Mind Stone read as weak): its play data is still catching up,
// so the card window says so instead of marking it down. Returns the month it was printed, or ''.
function newCard(c) {
  if (!c.nw) return '';
  const [y, m] = c.nw.split('-').map(Number),
    now = new Date(),
    ago = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m;
  return ago >= 0 && ago <= 12 ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + ' ' + y : '';
}

// ---------- "short of lands" and "short of ramp": complete ways to fix, each with what to pull (owner, 22 Nov) ----------
// The Lands and Ramp fixes used to offer one specific card per swap, which fails a player who doesn't own it. These give
// several complete options: basics split by colour, ramp (the commander's own set first), a mix, each naming the cards to
// pull so the deck stays at 100. Advice only: nothing here changes a score or a card pick of the generator or the upgrade list.
const LFIX = {rampMax: 6}; // a cheap ramp piece stands in for LAND_RAMP of a land (library.js, the land formula's own share)
// The cards the commander's own set holds: the precon it leads (lists.js), else the precon list EDHREC gave for it.
function commanderSet(d) {
  const k = keyOf(d.commander || ''),
    names = new Set(),
    pcs = (typeof PRECONS === 'object' ? PRECONS : []).filter(p => keyOf(p.cmd) === k && typeof PRECON_LISTS === 'object' && PRECON_LISTS[p.name]);
  pcs.forEach(p =>
    PRECON_LISTS[p.name].split(';').forEach(x => {
      const m = /^(\d+) (.+?)(@.*)?$/.exec(x.split('@')[0]);
      const c = find(m ? m[2] : x.split('@')[0]);
      if (c) names.add(c._k || keyOf(c.n));
    })
  );
  const ctx = ctxOf(d),
    pre = ctx.edh && ctx.edh.pre && ctx.edh.pre.list;
  if (!pcs.length && pre) pre.forEach(n => names.add(keyOf(n)));
  return {names, label: pcs.length ? pcs[0].name : pre && pre.length ? (ctx.edh.pre.name || 'the commander’s precon') : ''};
}
// The cards the deck can best spare, weakest first, each with a reason. keep: roles still short are never given up.
function pullList(d, k, o) {
  o = o || {};
  const ctx = ctxOf(d),
    A = analyze(d),
    T = A.T,
    val = o.val || (c => baseScore(c, d, ctx).s),
    skip = new Set((o.skip || []).map(keyOf));
  const L = d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && !x.e.l && !tags(x.c).land && !skip.has(keyOf(x.e.n)))
    .map(x => ({n: x.e.n, c: x.c, v: val(x.c), roles: tags(x.c).roles}))
    .filter(x => !CUT_JOBS.some(r => x.roles.has(r) && jobNeeded(A, r)))
    .sort((a, b) => a.v - b.v);
  L.splice(0, L.length, ...offPlanFirst(worstFirst(L, d), d));
  const why = x => {
    const j = ['ramp', 'draw', 'removal', 'wipe'].filter(r => x.roles.has(r)),
      cm = Math.round(x.c.cmc || 0);
    return (cm >= 6 ? 'costs ' + cm + ' · ' : '') + (j.length ? 'its ' + j[0] + ' job is already covered' : 'no ramp, draw or removal job') + ' · among the ' + (UP.worst ? 'cards the deck can best spare' : 'lowest rated in the deck');
  };
  const all = L.map(x => ({n: x.n, why: why(x)}));
  return {cuts: all.slice(0, k), alt: all.slice(k, k + 3)};
}
// n basics split by what the deck's colours need: each goes to the colour furthest below its Karsten need (colour sources
// counted as manaPlan does), ties to the colour with more pips. Returns {Forest: 5, Island: 3}.
function basicSplit(d, n, lands) {
  const ctx = ctxOf(d),
    id = ctx.ident.filter(k => COLOR_BASIC[k]),
    req = colourDemand(d, ctx),
    src = {},
    out = {};
  id.forEach(k => (src[k] = 0));
  // (lands: others coming in with them)
  d.cards.concat((lands || []).map(x => ({n: x.n, q: 1}))).forEach(e => {
    const c = find(e.n);
    if (!c) return;
    if (tags(c).land) [...landColors(c)].forEach(k => k in src && (src[k] += e.q));
    else {
      const sm = simCard(c, ctx.ident);
      if (sm.mana) sm.cols.forEach(k => k in src && (src[k] += e.q * 0.75));
    }
  });
  const gap = k => (req[k] ? Math.max(0, 1 - src[k] / req[k]) : 0);
  for (let i = 0; i < n && id.length; i++) {
    const k = id.slice().sort((a, b) => gap(b) - gap(a) || req[b] - req[a])[0];
    out[COLOR_BASIC[k]] = (out[COLOR_BASIC[k]] || 0) + 1;
    src[k] += 1;
  }
  return out;
}
// Ramp to add: the commander's own set first, then general picks (cheap first); cards the player owns lead inside each group.
function rampPicks(d, k, o) {
  o = o || {};
  const ctx = ctxOf(d),
    val = o.val || (c => baseScore(c, d, ctx).s),
    own = o.own || new Set(),
    set = commanderSet(d),
    inDeck = new Set(d.cards.map(e => keyOf(e.n)).concat([keyOf(d.commander)], d.partner ? [keyOf(d.partner)] : [])),
    dis = new Set((d.dismissed || []).map(keyOf)),
    ok = c =>
      c &&
      tags(c).roles.has('ramp') &&
      !tags(c).land &&
      !inDeck.has(c._k) &&
      !dis.has(c._k) &&
      legalIn(c, d.format) &&
      c.ci.every(z => ctx.ident.includes(z)) &&
      mustOk(c, d) &&
      (!d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier)) &&
      (c.cmc || 0) <= 4;
  const pool = LIB.filter(ok).map(c => ({c, v: val(c) - Math.max(0, (c.cmc || 0) - 2) * 0.3, own: own.has(c._n), set: set.names.has(c._k)}));
  // several colours at once: ramp making two or more of them first (owned cards still lead)
  const mul = multiNeed(d) > 0,
    two = x => mul && deckCols(x.c, ctx.ident) >= 2,
    rank = (a, b) => b.own - a.own || two(b) - two(a) || b.v - a.v;
  const fromSet = pool.filter(x => x.set).sort(rank),
    general = pool.filter(x => !x.set).sort(rank),
    mine = pool.filter(x => x.own).sort(rank);
  const pick = (L, n) => L.slice(0, n).map(x => ({n: x.c.n, set: x.set, own: x.own}));
  return {set: set.label, fromSet: pick(fromSet, k), general: pick(general, k), mine: pick(mine, k), nSet: fromSet.length};
}
// Short of lands: complete options. o = {own: Set of owned card keys (norm), val}.
function landFixPlans(d, o) {
  o = o || {};
  if (d.format !== 'commander' || !find(d.commander)) return null;
  const A = analyze(d),
    gap = A.T.lands - A.lands,
    total = d.cards.reduce((s, e) => s + e.q, 0) + 1 + (d.partner ? 1 : 0),
    room = Math.max(0, 100 - total);
  if (gap <= 0) return null;
  const rampOver = A.roles.ramp >= A.T.ramp + 4;
  const mk = (id, title, nb, nr, rp, lands) => {
    lands = lands || [];
    const add = nb + nr + lands.length,
      pull = Math.max(0, add - room),
      P = pull ? pullList(d, pull, {val: o.val}) : {cuts: [], alt: []};
    return {
      id,
      title,
      lands,
      basics: nb ? basicSplit(d, nb, lands) : {},
      nb,
      ramp: nr ? rp.slice(0, nr) : [],
      nr,
      pull,
      room,
      cuts: P.cuts,
      alt: P.alt
    };
  };
  const plans = [];
  if (multiNeed(d)) {
    // the lands that make several of the deck's colours lead, owned ones first; basics only for what the deck's own cards look for
    const have = d.cards.reduce((s, e) => s + (isBasic(e.n) ? e.q : 0), 0),
      own = o.own || new Set(),
      nb = Math.min(gap, Math.max(0, basicsKept(d) - have)),
      L = manaAdds(d, 60).filter(c => multiLand(c, ctxOf(d).ident)),
      pick = L.filter(c => own.has(c._n)).concat(L.filter(c => !own.has(c._n))).slice(0, gap - nb).map(c => ({n: c.n, own: own.has(c._n)}));
    if (pick.length) plans.push(mk('multi', pick.length < gap ? 'Add multicolor lands and a few basics' : 'Add multicolor lands', gap - pick.length, 0, [], pick));
  }
  plans.push(mk('basics', 'Add basics', gap, 0));
  if (!rampOver && gap >= 2) {
    const rp = rampPicks(d, 12, {own: o.own, val: o.val}),
      lead = rp.fromSet.concat(rp.general.filter(g => !rp.fromSet.some(s => s.n === g.n))),
      own = rp.mine.filter(m => !rp.fromSet.slice(0, 4).some(s => s.n === m.n));
    const nr1 = Math.min(LFIX.rampMax, gap, lead.length),
      nr2 = gap >= 4 ? Math.min(3, Math.ceil(gap / 4), lead.length) : 0,
      cr = n => Math.round(n * LAND_RAMP);
    if (nr1 >= 2) plans.push(mk('ramp', 'Add ramp instead of some lands', gap - cr(nr1), nr1, lead));
    if (nr2 >= 2 && nr2 !== nr1) plans.push(mk('mix', 'Fewer basics plus cheap ramp', gap - cr(nr2), nr2, lead));
    plans.forEach(p => (p.setName = rp.set));
  }
  return {gap, lands: A.lands, target: A.T.lands, total, room, plans};
}
// Short of ramp: where to find it and what to pull. Options: the commander's own set, the best general ramp, ramp you own.
function rampFixPlans(d, o) {
  o = o || {};
  if (d.format !== 'commander' || !find(d.commander)) return null;
  const A = analyze(d),
    need = Math.max(1, A.T.ramp - A.roles.ramp),
    total = d.cards.reduce((s, e) => s + e.q, 0) + 1 + (d.partner ? 1 : 0),
    room = Math.max(0, 100 - total),
    rp = rampPicks(d, 8, {own: o.own, val: o.val}),
    n = Math.min(need, 5);
  const plans = [];
  const mk = (id, title, adds) => {
    adds = adds.slice(0, n);
    if (!adds.length) return;
    const pull = Math.max(0, adds.length - room),
      P = pull ? pullList(d, pull, {val: o.val}) : {cuts: [], alt: []};
    plans.push({id, title, ramp: adds, pull, room, cuts: P.cuts, alt: P.alt, nb: 0, nr: adds.length, basics: {}});
  };
  if (rp.fromSet.length) mk('set', 'From ' + (rp.set || 'the commander’s set'), rp.fromSet);
  mk('general', 'Best general ramp for this deck', rp.general);
  if (rp.mine.length) mk('own', 'Ramp you already own', rp.mine);
  return {need, have: A.roles.ramp, target: A.T.ramp, room, set: rp.set, plans};
}
const manaText = m => 'Stuck without a color a spell needs in ' + Math.round(m.colourStuck * 100) + '% of practice games';
// Deck health (the Build stats indicators and the Health pop-up): each indicator good, warn, bad or info. e: the deck's evaluation
// (evaluateDeck) when it has one. Shared with the generator's finish (owner, 7 Dec: "we should never generate any deck with a
// health problem") and the tests.
// ----- targets read both ways (owner, 28 Dec: "Health should indicate how close we are to a target not be a one way judge. If we have
// too many it should also call it out. Ramp should be counted with lands for a decks land generation amount") -----
const HB_JOBS = [['Ramp', 'ramp'], ['Draw', 'draw'], ['Removal', 'removal'], ['Wipes', 'wipe']];
// How far over its target a job may run: up to .ok still reads great, up to .most reads good, past that it is too many.
const jobRoom = want => ({ok: Math.max(2, Math.round(want * 0.25)), most: Math.max(4, Math.round(want * 0.5))});
// Cards over a job's target. A card that serves the deck's plan is never a spare one, however many jobs it does along the way (a deck
// of creatures that draw is not a deck with too much card draw), so only the others count.
function jobOver(d, A, r) {
  const extra = (A.roles[r] || 0) - (A.T[r] || 0);
  if (!A.T[r] || extra <= jobRoom(A.T[r]).ok) return Math.max(0, extra);
  const off = d.cards.reduce((n, x) => {
    const c = find(x.n);
    return n + (c && !tags(c).land && tags(c).roles.has(r) && !(planGuard(d) && planCard(c, d)) ? x.q || 1 : 0);
  }, 0);
  return Math.min(extra, off);
}
// Lands and ramp as one count: what the deck has, what it wants, and which of the two is furthest off. The land target already falls
// as cheap ramp goes in (library.js landTarget), so the two targets add up to one.
const MANA_ROOM = {ok: 2, most: 4, bad: 8}; // cards over the total: great, good, okay; past the last it is bad
function manaCount(A) {
  const have = A.mana != null ? A.mana : A.lands + (A.roles.ramp || 0),
    want = A.T.mana != null ? A.T.mana : A.T.lands + (A.T.ramp || 0);
  return {have, want, off: have - want, land: A.lands - A.T.lands, ramp: (A.roles.ramp || 0) - (A.T.ramp || 0)};
}
// {s, lv, side, n, key, kind}: side 'under' or 'over', n cards to change, key and kind the fix that does it
function manaRead(A) {
  const m = manaCount(A),
    out = (lv, side, n, key, kind) => Object.assign(m, {lv, s: lv === 'great' ? 'good' : lv === 'bad' ? 'bad' : 'warn', side, n, key, kind});
  // ramp stands in for a land or two, no more: a hand of rocks and no lands casts nothing. And lands don't make up for hardly any ramp
  if (m.land <= -3) return out(m.land <= -4 && m.off <= -4 ? 'bad' : m.land <= -6 ? 'bad' : 'okay', 'under', -m.land, 'Lands', 'landsUp');
  if (A.T.ramp && m.off <= MANA_ROOM.ok && m.ramp <= -3 && A.roles.ramp <= A.T.ramp * 0.5) return out(m.off <= -6 ? 'bad' : 'okay', 'under', -m.ramp, 'Ramp', 'ramp');
  if (m.off < 0) return m.land <= m.ramp ? out(m.off >= -2 ? 'good' : m.off > -6 ? 'okay' : 'bad', 'under', -m.off, 'Lands', 'landsUp') : out(m.off >= -2 ? 'good' : m.off > -6 ? 'okay' : 'bad', 'under', -m.off, 'Ramp', 'ramp');
  if (m.off <= MANA_ROOM.ok) return out('great', '', 0, 'Lands', 'landsUp');
  const lv = m.off <= MANA_ROOM.most ? 'good' : m.off <= MANA_ROOM.bad ? 'okay' : 'bad';
  return m.land > m.ramp ? out(lv, 'over', m.off, 'Lands', 'landsDown') : out(lv, 'over', m.off, 'Ramp', 'rampDown');
}
function deckHealth(d, A, e) {
  A = A || analyze(d);
  const T = A.T;
  const H = [],
    // owner, 8 Nov: "lighten up on the 'needs fixed now' health warnings. If a deck is 1 short on a subject that isn't severely
    // deficient": red only when 2 or more short and at half the target or less (1 of 3 wipes, 5 of 10 ramp); any other shortfall is
    // yellow. (It was red below 70% of the target, so 2 of 3 wipes was red.)
    st = (have, want) => (have >= want ? 'good' : want - have >= 2 && have <= want * 0.5 ? 'bad' : 'warn');
  const v = validateDeck(d),
    open = Math.max(0, T.size - A.size);
  H.push({
    k: 'Legal',
    s: v.length ? 'bad' : open ? 'warn' : 'good',
    t: v.length
      ? v.length + ' rule problem' + (v.length === 1 ? '' : 's')
      : open
        ? open + ' open slot' + (open === 1 ? '' : 's')
        : A.size + ' cards, legal'
  });
  // Lands and ramp are one check in Commander: the deck's mana. A 60-card deck has too little ramp to add up, so there it is lands alone
  const jobs = HB_JOBS.filter(([k]) => k !== 'Ramp' || d.format !== 'commander');
  if (T.lands && d.format === 'commander') {
    const m = manaRead(A);
    H.push({k: 'Lands', s: m.s, lv: m.lv, side: m.side, n: m.n, fix: m.key, kind: m.kind, have: m.have, want: m.want, t: m.have + ' / ' + m.want});
  } else if (T.lands) {
    const over = A.lands - T.lands;
    H.push({
      k: 'Lands',
      s: over >= 6 ? 'bad' : over >= 3 ? 'warn' : A.lands >= T.lands ? 'good' : T.lands - A.lands >= 4 ? 'bad' : 'warn',   // lands: red only 4+ short
      side: over >= 3 ? 'over' : over < 0 ? 'under' : '',
      n: Math.abs(over),
      kind: over > 0 ? 'landsDown' : 'landsUp',
      have: A.lands,
      want: T.lands,
      t: A.lands + ' / ' + T.lands
    });
  }
  jobs.forEach(([k, r]) => {
    const h = A.roles[r],
      w = T[r];
    if (!w) return;
    const over = h > w ? jobOver(d, A, r) : 0,
      R = jobRoom(w),
      x = {k, s: st(h, w), have: h, want: w, side: h < w ? 'under' : over > R.ok ? 'over' : '', n: h < w ? w - h : over, kind: r, t: h + ' / ' + w};
    if (x.side === 'over') Object.assign(x, {s: 'warn', kind: r + 'Down', lv: over <= R.most ? 'good' : 'okay'});
    H.push(x);
  });
  const pc = planJob(d); // the main plan's own job (strats.js PLAN_DOES)
  if (pc) H.push({k: 'Main plan', s: st(pc.have, pc.want), t: pc.have + ' / ' + pc.want, pc});
  // a commander that costs 7 or more is built around big spells (Kozilek, Eldrazi): its deck's curve may sit higher (owner, 7 Dec)
  const cv = ((A.ctx && A.ctx.cmd && A.ctx.cmd.cmc) || 0) >= 7 ? 1.2 : 0;
  H.push({k: 'Curve', s: A.avg <= 3.3 + cv ? 'good' : A.avg <= 3.7 + cv ? 'warn' : 'bad', t: 'avg ' + A.avg.toFixed(2)});
  if (e && e.sim) {
    // Colors only: stuck without one in more than 12% of games (bad past 22%). How many lands the deck needs is the Lands check's
    // question alone (28 Dec, owner: "a bunch of conflicting info"). This check used to fail as well when the games ran out of lands by
    // turn 5 in over 20% of them. One land moves that by about 2 points while the shuffles of 300 games move it by up to 5, and it
    // ignored the ramp the land target counts, so a deck at its land target could read rough, then smooth, for one card.
    const v = e.sim.colourStuck;
    H.push({k: 'Mana', s: v <= 0.12 ? 'good' : v <= 0.22 ? 'warn' : 'bad', t: manaText(e.sim)});
  }
  if (e) {
    const w = e.combos.win.length,
      f = e.finishers.length;
    H.push({
      k: 'Win routes',
      s: w || f >= 4 ? 'good' : f >= 2 ? 'warn' : 'bad',
      t: f + ' finisher' + (f === 1 ? '' : 's') + (w ? ' · ' + w + ' combo' + (w === 1 ? '' : 's') : '')
    });
    const un = e.needs.filter(x => x.have < x.min);
    if (e.needs.length)
      H.push({
        k: 'Commander',
        s: un.length ? 'warn' : 'good',
        t: un.length
          ? 'short on ' +
            un
              .map(x => x.label)
              .slice(0, 2)
              .join(', ')
          : 'its needs are met'
      });
  }
  return H;
}
// The health finish (owner, 7 Dec: "we should never generate any deck with a health problem"; "health problems should come
// from player modification or decks built solely by players"). After the app builds or changes a deck, each failing health
// check is repaired with a Fix swap (fixSwaps: within the deck's price level, its rules and colours), the strongest that keeps a
// total budget, until every check passes or no swap helps. Never cuts the staples (CORE), locked cards or the cards in o.keep.
// o.own (owned: free for the budget), o.keep (names), o.eval (also the checks that need practice games: mana, ways to win;
// slower), o.max (swaps, default 14), o.cutOnly (Set of normalised names: only these may go, e.g. a refill's new cards). Returns the swaps made [{cut, add, k}], with .left: the checks that still fail.
const HF_KIND = {Lands: 'landsUp', Ramp: 'ramp', Draw: 'draw', Removal: 'removal', Wipes: 'wipe', Curve: 'curve', Mana: 'mana', 'Win routes': 'wins', 'Main plan': 'plan'};
// The checks a build keeps: what the Health tab shows, less what the owner left to the tab alone. The main plan count (UP.planFill),
// and with UP.hOver 0 the "too many" readings and the one mana total: then lands and ramp are kept apart, as before 1.0.35.
function buildHealth(d, A, e) {
  A = A || analyze(d);
  const H = deckHealth(d, A, e).filter(x => x.k !== 'Main plan' || UP.planFill);
  if (UP.hOver || d.format !== 'commander') return H;
  const T = A.T,
    over = A.lands - T.lands,
    ramp = T.ramp - A.roles.ramp;
  return H.flatMap(x => {
    if (x.k !== 'Lands') return [x.side === 'over' ? {k: x.k, s: 'good', t: x.t} : x];
    return [
      {k: 'Lands', s: over >= 6 ? 'bad' : over >= 3 ? 'warn' : over >= 0 ? 'good' : over <= -4 ? 'bad' : 'warn', kind: over > 0 ? 'landsDown' : 'landsUp', t: A.lands + ' / ' + T.lands},
      ...(T.ramp ? [{k: 'Ramp', s: ramp <= 0 ? 'good' : ramp >= 2 && A.roles.ramp <= T.ramp * 0.5 ? 'bad' : 'warn', kind: 'ramp', t: A.roles.ramp + ' / ' + T.ramp}] : [])
    ];
  });
}
function healthFails(d, e) {
  return buildHealth(d, analyze(d), e).filter(x => (x.s === 'warn' || x.s === 'bad') && HF_KIND[x.k]).map(x => Object.assign(x, {kind: x.kind || HF_KIND[x.k]}));
}
// What a land gives this deck: the colours it really makes (a basic fetcher: the colours of the basics in the deck), weighted by how
// many of the deck's coloured pips need them, plus speed.
function landWorth(d) {
  const id = ctxOf(d).ident,
    pip = {};
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c && !tags(c).land) Object.entries(simCard(c, id).pips).forEach(([k, q]) => k.split('/').forEach(z => id.includes(z) && (pip[z] = (pip[z] || 0) + q * (e.q || 1))));
  });
  const tot = Object.values(pip).reduce((a, b) => a + b, 0) || 1,
    basicCols = () => new Set(d.cards.filter(e => isBasic(e.n)).flatMap(e => [...landColors(find(e.n))])),
    nBasic = () => d.cards.filter(e => isBasic(e.n)).reduce((a, e) => a + (e.q || 1), 0);
  const val = c => {
    const s = simCard(c, id);
    let cols = [...landColors(c)].filter(z => id.includes(z));
    if (s.fetch && s.fetchBasic) cols = nBasic() >= 6 ? cols.filter(z => basicCols().has(z)) : [];
    const w = cols.reduce((a, z) => a + (pip[z] || 0) / tot, 0);
    return w * 2 + Math.min(cols.length, 3) * 0.25 + (s.tapped ? 0 : s.cond ? 0.3 : 0.6);
  };
  return val;
}
// Mana base for 4-5 colour decks (idea manabase45, owner approved 7 Dec): one land at a time ran out of trades, and the
// generator's cheap stand-ins left fetch lands with nothing to fetch (Jodah at Mid: four basic-land fetchers and one basic).
// Each land is valued by landWorth; the weakest lands give way to the best lands the deck's price
// level allows, then practice games decide: the new mana base stays only if the deck is stuck on a colour less often.
function manaBaseFix(d, o) {
  o = o || {};
  const ctx = ctxOf(d),
    id = ctx.ident;
  if (id.length < 4 || d.format !== 'commander') return [];
  const own = o.own || new Set(),
    keep = o.keep || new Set(),
    val = landWorth(d);
  const priceOk = c => own.has(c._n) || !d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier);
  const inDeck = new Set(d.cards.map(e => keyOf(e.n))),
    dis = new Set((d.dismissed || []).map(keyOf));
  const pool = LIB.filter(
    c => tags(c).land && !isBasic(c.n) && !inDeck.has(c._k) && !dis.has(c._k) && legalIn(c, d.format) && c.ci.every(z => id.includes(z)) && mustOk(c, d) && priceOk(c) && [...landColors(c)].filter(z => id.includes(z)).length >= 2 && !simCard(c, id).fetch
  )
    .map(c => ({c, v: val(c)}))
    .sort((a, b) => b.v - a.v)
    .slice(0, 40);
  const mine = d.cards
    .filter(e => !e.l && !isBasic(e.n) && !keep.has(norm(e.n)) && !CORE.has(norm(e.n)))
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && tags(x.c).land && [...landColors(x.c)].some(z => id.includes(z)))
    .map(x => Object.assign(x, {v: val(x.c)}))
    .sort((a, b) => a.v - b.v);
  const before = simulate(d, 400, 11).colourStuck,
    saved = JSON.stringify(d.cards),
    out = [];
  // a total budget (the contract's, or a generated Budget deck's) is kept: a land that would pass it is skipped
  let B = null;
  try {
    B = o.cap > 0 ? {total: o.cap, limit: Math.max(o.cap, deckCost(d, own))} : typeof reviewBudget === 'function' ? reviewBudget(d, own) : null;
  } catch (e) {}
  const price = c => (!c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0);
  let i = 0;
  for (const x of mine) {
    while (pool[i] && B && B.total != null && price(pool[i].c) > price(x.c) && deckCost(d, own) - price(x.c) + price(pool[i].c) > B.limit + 0.005) i++;
    const b = pool[i];
    if (!b || out.length >= (o.max || 8) || b.v < x.v + 0.35) break;
    cutCard(d, x.e.n, 1);
    addCard(d, b.c.n, 1);
    out.push({cut: x.e.n, add: b.c.n, k: 'Mana'});
    i++;
  }
  if (!out.length) return [];
  const after = simulate(d, 400, 11).colourStuck;
  if (after >= before - 0.01) {
    d.cards = JSON.parse(saved);
    return [];
  }
  return out;
}
// a deck locked to its theme (Stay on theme, library.js themeLockOf) is fixed with on-theme cards first; a problem no on-theme
// card fixes is fixed with the best card from outside the theme, marked offTheme (owner's rules: a generated deck never starts
// with a health problem, and never loses Sol Ring)
function healthFinish(d, o) {
  let r = healthFinish0(d, o);
  if (r.left && r.left.length && !THEME_RELAX && themeLockOf(d)) {
    THEME_RELAX = true;
    try {
      const r2 = healthFinish0(d, o);
      r2.forEach(x => (x.offTheme = true));
      const left = r2.left;
      r = r.concat(r2);
      r.left = left;
    } finally {
      THEME_RELAX = false;
    }
  }
  return r;
}
function healthFinish0(d, o) {
  o = o || {};
  if (d.format !== 'commander' || !find(d.commander)) return [];
  const own = o.own || new Set(),
    keep = new Set([...CORE, ...(o.keep || []).map(norm), ...((d.contract && d.contract.required) || []).map(norm)]),
    out = [],
    tried = new Set(),
    max = o.max || 14;
  let B = null;
  try {
    B = typeof reviewBudget === 'function' ? reviewBudget(d, own) : null;
  } catch (e) {}
  const price = n => {
    const c = find(n);
    return !c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0;
  };
  for (let it = 0; it < max; it++) {
    const e = o.eval ? evaluateDeck(d) : null,
      F = healthFails(d, e).sort((a, b) => (b.s === 'bad') - (a.s === 'bad'));
    out.left = F.map(x => x.k);
    if (!F.length) break;
    const A = analyze(d);
    let did = false;
    for (const h of F) {
      const kind = h.kind;
      if (kind === 'mana' && ctxOf(d).ident.length < 2) continue;
      // 4-5 colours: the whole mana base at once (idea manabase45), once per finish
      if (kind === 'mana' && !tried.has('mb45') && ctxOf(d).ident.length >= 4) {
        tried.add('mb45');
        const mb = manaBaseFix(d, {own, keep});
        if (mb.length) {
          out.push(...mb);
          did = true;
          break;
        }
      }
      let L = [];
      try {
        L = fixSwaps(d, kind, {n: 10, build: true});
        // stuck on a colour with no land left to trade: one more land that makes the deck's colours, for a spell it can spare
        if (kind === 'mana' && !L.some(x => !tried.has(x.cut + '>' + x.add)) && A.lands <= A.T.lands + 2) L = fixSwaps(d, 'landsUp', {n: 6});
      } catch (err) {}
      const spent = B && B.total != null ? deckCost(d, own) : 0;
      const C = L.filter(
        x =>
          entryOf(d, x.cut) &&
          (isBasic(x.add) || !entryOf(d, x.add)) &&
          !keep.has(norm(x.cut)) &&
          (!o.cutOnly || o.cutOnly.has(norm(x.cut))) &&
          !(entryOf(d, x.cut) || {}).l &&
          !tried.has(x.cut + '>' + x.add) &&
          (!B || B.total == null || spent - price(x.cut) + price(x.add) <= B.limit + 0.005 || price(x.add) <= price(x.cut))
      );
      // the first swap (best first) that doesn't make more checks fail; one that does is taken back and the next one tried
      // (with practice games, measured again on the deck as swapped), at most four tries a check
      const before = healthFails(d, e).length;
      let p = null;
      for (const x of C.slice(0, 4)) {
        tried.add(x.cut + '>' + x.add);
        cutCard(d, x.cut, 1);
        addCard(d, x.add, 1);
        if (healthFails(d, o.eval ? evaluateDeck(d) : e).length <= before) {
          p = x;
          break;
        }
        cutCard(d, x.add, 1);
        addCard(d, x.cut, 1);
      }
      if (!p) continue;
      out.push({cut: p.cut, add: p.add, k: h.k});
      did = true;
      break;
    }
    if (!did) break;
  }
  return out;
}
