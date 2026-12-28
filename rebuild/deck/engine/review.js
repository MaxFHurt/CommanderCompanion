// ===== V4 Phases 06-07: Deck Review and Refill to 100 (owner's directive, Part VI sections 19-22) =====
// A generated deck is a proposal (a draft) until the player confirms it. Review state lives on the deck's own entries, so it
// travels with the deck through drafts, undo and backups and old apps ignore it:
//   e.rv  'ok'  accepted by the player · 'new'  a refill suggestion not looked at yet · absent  proposed, not reviewed
//   e.l   locked (already the app's lock: refill, Fix and budget swaps never touch it)
// d.review {out: [{n, roles, aims, land, mv}], why: {name: reason}, at}: what the player took out since the last refill (so
// refill knows which jobs to restore) and why each suggestion was made. Rejected cards go on d.dismissed (ruleOut), which
// every pool already leaves out.
const REVIEW_JOBS = ['ramp', 'draw', 'removal', 'wipe', 'protect', 'counter'];
const REVIEW_JOB_LABEL = {ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'a board wipe', protect: 'protection', counter: 'a counterspell', fin: 'a way to win', land: 'a land'};
function reviewOf(d) {
  if (!d.review || typeof d.review !== 'object') d.review = {out: [], why: {}};
  if (!Array.isArray(d.review.out)) d.review.out = [];
  if (!d.review.why || typeof d.review.why !== 'object') d.review.why = {};
  return d.review;
}
// The jobs a card does for this deck: its roles, a way to win, and the deck's aims it serves.
function reviewJobs(c, d) {
  if (!c) return {roles: [], aims: [], land: false, mv: 0};
  const t = tags(c),
    roles = REVIEW_JOBS.filter(r => t.roles.has(r));
  if (!t.land && typeof isFinisher === 'function' && isFinisher(c)) roles.push('fin');
  const aims = (d.aims || []).filter(a => {
    try {
      return matchAim(c, a, d.tribe) >= 0.7;
    } catch (e) {
      return false;
    }
  });
  return {roles, aims, land: !!t.land, mv: c.cmc || 0};
}
// The player takes a card out during review: remembered (so refill restores its jobs) and, unless `keepAllowed`, ruled out
// so no later refill or generation brings it back. Locked cards are never taken out here.
function reviewOut(d, n, keepAllowed) {
  const e = entryOf(d, n);
  if (!e || e.l) return false;
  const c = find(e.n),
    R = reviewOf(d),
    q = e.q || 1;
  if (c && !isBasic(c.n)) for (let i = 0; i < q; i++) R.out.push(Object.assign({n: c.n}, reviewJobs(c, d)));
  cutCard(d, e.n, q);
  delete R.why[e.n];
  if (!keepAllowed && !isBasic(e.n)) ruleOutCard(d, e.n);
  return true;
}
// d.dismissed holds the latest 80 rejected cards (the same rule as the page's ruleOut).
function ruleOutCard(d, n) {
  const k = keyOf(n);
  d.dismissed = (d.dismissed || []).filter(x => keyOf(x) !== k).concat(n).slice(-80);
}
function reviewSet(d, names, state) {
  let k = 0;
  (names || []).forEach(n => {
    const e = entryOf(d, n);
    if (!e) return;
    if (state === 'lock') e.l = true;
    else if (state === 'unlock') e.l = false;
    else if (state) e.rv = state;
    else delete e.rv;
    k++;
  });
  return k;
}
// What the review screen counts. A locked card counts as accepted.
function reviewState(e) {
  return e.l ? 'locked' : e.rv === 'ok' ? 'ok' : e.rv === 'new' ? 'new' : 'todo';
}
function reviewCounts(d) {
  const o = {todo: 0, ok: 0, locked: 0, new: 0, cards: 0};
  d.cards.forEach(e => {
    o[reviewState(e)] += e.q || 1;
    o.cards += e.q || 1;
  });
  return o;
}

// ---------- budget left (contract) ----------
// The money still free under the deck's budget: out of pocket (owned cards, basics and an owned commander are free, as
// deckCost). Strict: the total; flexible: the total plus its tolerance (Architect default 10%). No budget: Infinity.
function reviewBudget(d, own) {
  const k = typeof contractOf === 'function' ? contractOf(d) : null,
    b = k && k.budget,
    total = b && b.total != null && +b.total > 0 ? +b.total : null;
  if (total == null) return {limit: Infinity, total: null, spent: deckCost(d, own), left: Infinity, strict: false};
  const strict = b.adherence === 'strict' || b.strict === true,
    limit = strict ? total : total * (1 + (+b.tolerance || 0)),
    spent = deckCost(d, own);
  return {limit, total, spent, left: Math.round((limit - spent) * 100) / 100, strict};
}

// ---------- Refill to 100 ----------
// Fills the open slots without touching a card already in the deck (accepted, locked or still to review). Order:
//  1. required cards of the contract that are missing, then the staples (Sol Ring, Arcane Signet; owner: never lose them)
//     unless the player rejected them;
//  2. one card for each card the player took out, doing the same jobs (roles, aims, a land for a land) at a similar mana
//     value, so the functions lost are restored rather than the next best cards taken;
//  3. the rest as Fill does (recommend: lands to the deck's target, then role gaps, ways to win and protection).
// Every pick passes the same rules as generation (mustOk: sets, types, Architect hard rules, owned only), the deck's colours
// and price level, the money left under the budget, and never a rejected card (opts.allowRejected lifts that). New cards
// are marked 'new' and go back to review. When the deck cannot reach its size, the plan says why and offers choices.
// opts: own (Set of owned normalised names: free for the budget), ownOnly (Set: only these), allowRejected, apply (default
// true). Returns {adds: [{n, q, why, step}], short, conflicts: [{id, text, choices}], budget}.
function refillPlan(d, opts) {
  const o = opts || {},
    own = o.own || new Set(),
    tmp = JSON.parse(JSON.stringify(d)),
    ctx = ctxOf(tmp),
    size = (analyze(tmp).T || {}).size || (d.format === 'commander' ? 100 : 60),
    used = () => (tmp.commander ? 1 : 0) + (tmp.partner ? 1 : 0) + tmp.cards.reduce((s, e) => s + (e.q || 1), 0),
    R = reviewOf(tmp),
    adds = [],
    conflicts = [],
    rejected = new Set((d.dismissed || []).map(keyOf)),
    k = typeof contractOf === 'function' ? contractOf(d) : null;
  if (o.allowRejected) tmp.dismissed = [];
  const B = reviewBudget(tmp, own);
  let left = B.left;
  const cost = c => (!c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0),
    inDeck = c => tmp.cards.some(e => keyOf(e.n) === c._k) || c._k === keyOf(tmp.commander) || (tmp.partner && c._k === keyOf(tmp.partner)),
    okCard = c =>
      c &&
      legalIn(c, tmp.format) &&
      c.ci.every(x => ctx.ident.includes(x)) &&
      mustOk(c, tmp) &&
      (ctx.cap === Infinity || own.has(c._n) || underCap(c.p, tmp.tier || 'budget')) &&
      (!o.ownOnly || isBasic(c.n) || o.ownOnly.has(c._n)) &&
      (o.allowRejected || !rejected.has(c._k)) &&
      !inDeck(c),
    take = (c, why, step) => {
      addCard(tmp, c.n, 1);
      const e = entryOf(tmp, c.n);
      if (e) e.rv = 'new';
      left -= cost(c);
      adds.push({n: c.n, q: 1, why, step});
    };
  // 1. required cards, then staples
  const req = ((k && k.required) || []).map(find).filter(Boolean);
  for (const c of req) if (used() < size && !inDeck(c) && okCard(c) && cost(c) <= left) take(c, 'Required by your build', 'required');
  if (tmp.format === 'commander' && typeof STAPLES !== 'undefined' && (typeof UP === 'undefined' || UP.staples))
    for (const [n, needsColor] of STAPLES) {
      const c = find(n);
      if (!c || used() >= size || (needsColor && !ctx.ident.length) || !okCard(c) || cost(c) > left) continue;
      take(c, 'A staple of almost every Commander deck', 'staple');
    }
  // 2. restore the jobs of each card taken out
  const outs = R.out.slice().sort((a, b) => b.roles.length - a.roles.length);
  if (outs.length && used() < size) {
    const pool = LIB.filter(c => !isBasic(c.n) && okCard(c)).map(c => ({c, j: reviewJobs(c, tmp), s: baseScore(c, tmp, ctx).s}));
    // Jobs still owed (7 Dec, regression check S11-c): a card that did two jobs (ramp and card draw) is replaced by one card
    // that may do only one of them. The job left over is owed: a later replacement that also does it scores higher, and a
    // card taken out that did no job gives its slot to an owed job first (a card doing it that also serves the same aims
    // when there is one), so the deck never comes back short of a job it had.
    const owed = new Map(),
      owedN = r => owed.get(r) || 0;
    outs.forEach(x => x.roles.forEach(r => owed.set(r, owedN(r) + 1)));
    const later = new Map(); // jobs of the cards still to be replaced: their own replacement restores those
    outs.forEach(x => x.roles.forEach(r => later.set(r, (later.get(r) || 0) + 1)));
    for (const x of outs) {
      if (used() >= size) break;
      x.roles.forEach(r => later.set(r, later.get(r) - 1));
      // owed beyond what the cards still to come will restore themselves
      const extra = r => owedN(r) - (later.get(r) || 0) - (x.roles.includes(r) ? 1 : 0),
        debt = x.land ? [] : [...owed.keys()].filter(r => extra(r) > 0);
      let best = null,
        bs = -1e9,
        bd = false;
      for (const p of pool) {
        if (p.used || p.j.land !== x.land || inDeck(p.c) || cost(p.c) > left) continue;
        // a card that did a job (ramp, draw, removal …) gives way only to one doing the same job; otherwise to one serving
        // the same aims, or to one doing a job still owed
        const rs = x.roles.filter(r => p.j.roles.includes(r)).length,
          as = x.aims.filter(a => p.j.aims.includes(a)).length,
          ds = debt.filter(r => p.j.roles.includes(r)).length;
        if (x.roles.length ? !rs : !ds && x.aims.length && !as) continue;
        const pd = !x.roles.length && ds > 0; // a slot with no job of its own pays a debt first
        const s = p.s + 4 * rs + 4 * ds + 2 * as - (x.land ? 0 : 0.6 * Math.abs((p.c.cmc || 0) - x.mv));
        if (pd !== bd ? pd : s > bs) {
          bs = s;
          best = p;
          bd = pd;
        }
      }
      if (!best) continue;
      best.used = true;
      const job = x.roles.find(r => best.j.roles.includes(r)),
        aim = x.aims.find(a => best.j.aims.includes(a)),
        dj = job ? null : debt.find(r => best.j.roles.includes(r));
      best.j.roles.forEach(r => { if (owedN(r) > 0) owed.set(r, owedN(r) - 1); });
      take(
        best.c,
        x.land
          ? 'Replaces ' + x.n + ' in your mana base'
          : dj
            ? 'Restores ' + REVIEW_JOB_LABEL[dj] + ' the deck lost (takes the slot of ' + x.n + ')'
            : 'Restores ' + (job ? REVIEW_JOB_LABEL[job] : aim ? aimLabel(aim, tmp.tribe).toLowerCase() : 'the slot') + ' lost with ' + x.n,
        'restore'
      );
    }
  }
  // the main plan's own cards first: Fill's usual mix left a reanimator deck with three cards that return a creature (28 Dec)
  if (UP.planFill) {
    const pc = planJob(tmp),
      L = pc && pc.have < pc.want ? LIB.filter(c => pc.did(c) && okCard(c) && c.r && c.r < 6000).map(c => ({c, s: baseScore(c, tmp, ctx).s})).sort((a, b) => b.s - a.s) : [],
      open = size - used() - Math.max(0, analyze(tmp).T.lands - analyze(tmp).lands); // lands still to come keep their slots
    let n = pc ? Math.min(pc.want - pc.have, open) : 0;
    for (const x of L) {
      if (n <= 0 || used() >= size) break;
      if (cost(x.c) > left) continue;
      take(x.c, 'Does what your main plan is about', 'plan');
      n--;
    }
  }
  // 3. the rest as Fill does, inside the money left
  for (let round = 0; round < 6 && used() < size; round++) {
    const ok0 = recommend.ok;
    recommend.ok = c => okCard(c) && cost(c) <= left;
    let r;
    try {
      r = recommend(tmp, 0, true);
    } finally {
      recommend.ok = ok0;
    }
    let got = 0;
    for (const a of r.adds) {
      const c = find(a.n);
      if (!c) continue;
      const q = isBasic(c.n) ? Math.min(a.q, size - used()) : 1;
      if (q <= 0 || cost(c) * q > left || (!isBasic(c.n) && inDeck(c))) continue;
      addCard(tmp, c.n, q);
      const e = entryOf(tmp, c.n);
      if (e && !isBasic(c.n)) e.rv = 'new';
      left -= cost(c) * q;
      adds.push({n: c.n, q, why: (a.why || [])[0] || 'Fills an open slot', step: 'fill'});
      got += q;
    }
    if (!got) break;
  }
  const short = Math.max(0, size - used());
  if (short) {
    const ch = [['basics', 'Fill the rest with basic lands']];
    if (B.total != null) ch.push(['budget-up', 'Raise the budget'], B.strict ? ['flex', 'Make the budget flexible'] : null);
    if (rejected.size && !o.allowRejected) ch.push(['allow-rejected', 'Allow cards you rejected']);
    if (k && k.collection && k.collection.level === 4) ch.push(['own-relax', 'Allow cards you don’t own']);
    if (k && (k.sources || []).some(r => r.level === 4)) ch.push(['relax', 'Lower required set or universe rules to Strongly preferred']);
    conflicts.push({
      id: 'short',
      text:
        short +
        ' slot' +
        (short === 1 ? '' : 's') +
        ' could not be filled: no card left passes your rules' +
        (B.total != null ? ' within the $' + Math.max(0, Math.round(left)) + ' still free in your budget' : '') +
        '.',
      choices: ch.filter(Boolean).map(([id, label]) => ({id, label}))
    });
  }
  if (o.apply !== false) {
    d.cards = tmp.cards;
    if (o.allowRejected) d.dismissed = (d.dismissed || []).filter(n => !adds.some(a => keyOf(a.n) === keyOf(n)));
    const RD = reviewOf(d);
    RD.out = [];
    adds.forEach(a => {
      if (!isBasic(a.n)) RD.why[a.n] = a.why;
    });
    RD.at = Date.now();
    // the cards the app put in leave the deck healthy (owner, 7 Dec): only they may be swapped by the health finish
    if (typeof healthFinish === 'function' && adds.length) {
      const only = new Set(adds.map(a => norm(a.n))),
        hf = healthFinish(d, {own, cutOnly: only, max: 8});
      hf.forEach(x => {
        if (!isBasic(x.add)) RD.why[x.add] = 'Keeps the deck healthy: ' + x.k;
        const e = entryOf(d, x.add);
        if (e && typeof reviewState === 'function') e.rv = 'new';
      });
    }
  }
  return {adds, short, conflicts, budget: Object.assign({}, B, {left: Math.round(left * 100) / 100})};
}
// Fill whatever is still open with basics in the deck's colours (the "basics" choice after a refill came up short).
function refillBasics(d) {
  const ctx = ctxOf(d),
    size = (analyze(d).T || {}).size || 100,
    n = size - ((d.commander ? 1 : 0) + (d.partner ? 1 : 0) + d.cards.reduce((s, e) => s + (e.q || 1), 0));
  if (n <= 0) return 0;
  splitBasics(n, ctx).forEach(b => addCard(d, b.n, b.q));
  return n;
}

// ---------- final confirmation (section 22) ----------
// Everything the Confirm & Save sheet shows. own: Set of owned normalised names. `ready` is true only for a complete legal
// deck; anything else can be kept as a draft but never saved as a finished Commander deck.
function reviewSummary(d, own) {
  own = own || new Set();
  const k = typeof contractOf === 'function' ? contractOf(d) : null,
    v = validateDeck(d),
    count = (d.commander ? 1 : 0) + (d.partner ? 1 : 0) + d.cards.reduce((s, e) => s + (e.q || 1), 0),
    size = d.format === 'commander' ? 100 : 60,
    value = Math.round(deckPrice(d).price * 100) / 100,
    toBuy = deckCost(d, own),
    rows = d.cards.map(e => ({e, c: find(e.n)})),
    nb = rows.filter(x => x.c && !isBasic(x.c.n)),
    owned = nb.filter(x => own.has(x.c._n)).reduce((s, x) => s + (x.e.q || 1), 0),
    missing = nb.reduce((s, x) => s + (x.e.q || 1), 0) - owned,
    B = reviewBudget(d, own),
    counts = reviewCounts(d);
  // set and universe rules: hard rows must hold for every card; preferred rows are reported as a share
  const rules = [];
  ((k && k.sources) || []).forEach(row => {
    if (!row || !(row.level > 0)) return;
    const kk = {sources: k.sources, commander: k.commander || d.commander},
      gov = nb.filter(x => typeof archTypesOf === 'function' && row.types.some(t => archTypesOf(x.c).includes(t))),
      pass = gov.filter(x => typeof archRowOk !== 'function' || archRowOk(x.c, row, kk));
    rules.push({label: (row.sets || []).concat((row.universes || []).map(u => (u === '@commander' ? 'commander’s universe' : (ARCH_UNIVERSES[u] || {}).label || u))).join(', ') || 'theme', types: row.types, level: row.level, pass: pass.length, of: gov.length, off: gov.filter(x => !pass.includes(x)).map(x => x.c.n)});
  });
  if (!rules.length && (d.sets || []).length) {
    const pass = nb.filter(x => inSets(x.c, d));
    rules.push({label: d.sets.join(', '), types: ['all'], level: d.setsMust ? 4 : 2, pass: pass.length, of: nb.length, off: nb.filter(x => !pass.includes(x)).map(x => x.c.n)});
  }
  // ways to win: the Phase 03 read-out where present, else the finishers in the deck
  let wins = [];
  if (typeof winCheck === 'function') {
    try {
      const w = winCheck(d);
      wins = (w.routes || []).map(r => r.text || r.label || r.kind).filter(Boolean);
    } catch (e) {}
  }
  if (!wins.length) wins = rows.filter(x => x.c && !tags(x.c).land && isFinisher(x.c)).map(x => x.c.n).slice(0, 6);
  // weaknesses: jobs below the deck's own targets, few ways to win, unreviewed cards
  const A = analyze(d),
    weak = [];
  ['ramp', 'draw', 'removal', 'wipe'].forEach(r => {
    if (A.T[r] && A.roles[r] < A.T[r] - 1) weak.push(ROLE_LABEL[r] + ': ' + A.roles[r] + ' of about ' + A.T[r]);
  });
  if (A.T.lands && Math.abs(A.lands - A.T.lands) > 2) weak.push('Lands: ' + A.lands + ' (this deck wants about ' + A.T.lands + ')');
  if (d.format === 'commander' && wins.length < 2) weak.push('Few clear ways to win');
  const conflicts = [];
  if (k && typeof contractCheck === 'function' && k.v === 2)
    try {
      (contractCheck(k).conflicts || []).forEach(x => conflicts.push(x.text));
    } catch (e) {}
  if (B.total != null && B.spent > B.limit + 0.005) conflicts.push('Over your ' + (B.strict ? 'strict ' : '') + 'budget by $' + (B.spent - B.limit).toFixed(2) + '.');
  rules.filter(r => r.level === 4 && r.off.length).forEach(r => conflicts.push(r.off.length + ' card' + (r.off.length === 1 ? '' : 's') + ' break the required ' + r.label + ' rule.'));
  const legal = !v.length,
    ready = legal && count === size && !conflicts.length;
  return {
    name: d.name,
    commander: [d.commander, d.partner].filter(Boolean).join(' + '),
    strategy: (d.aims || []).map(a => aimLabel(a, d.tribe)),
    count,
    size,
    legal,
    issues: v.map(x => x.key.replace(/_/g, ' ') + (x.card ? ': ' + x.card : '') + (x.note ? ' (' + x.note + ')' : '')),
    value,
    toBuy,
    owned,
    missing,
    rules,
    printings: typeof printSummary === 'function' ? (printSummary(d) || {}).text || '' : 'Printings are checked once printing data arrives (Phase 08).',
    printInfo: typeof printSummary === 'function' ? printSummary(d) : null, // Phase 08: {text, onTheme, off, overBudget, noTheme, extra}
    budget: B.total == null ? {set: false, text: 'No budget set'} : {set: true, ok: B.spent <= B.limit + 0.005, text: '$' + B.spent.toFixed(2) + ' of $' + B.total.toFixed(2) + (B.strict ? ' (strict)' : ' (flexible)')},
    conflicts,
    wins,
    weak,
    review: counts,
    ready
  };
}
