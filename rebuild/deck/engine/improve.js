// ===== V4 Phase 10: improve an existing deck (owner's directive, Part VIII section 28) =====
// A saved deck is never changed here. improveCheck reads its weaknesses; improvePlan proposes swaps (each with why the card
// goes in and why the card it replaces goes out) for one goal; improveCompare measures the deck before and after. The page
// (ui/improve.js) shows the proposal next to the current deck and changes the deck only when the player taps Apply, after the
// version before is kept in History (ui/storage.js versionMark).
// Every proposal reuses the shared engines: upgradePaths (stronger, Apex), fixSwaps (one category), sameJobAs (cheaper and
// on-theme alternatives), mustOk/archOk (the deck's own rules and Deck Architect contract), deckCost (out-of-pocket budget).
// Never cut: the commander, locked cards, cards the player locks for this proposal, the contract's required cards, and the
// staples (CORE: Sol Ring, Arcane Signet, Command Tower; owner 6 Dec: "we shouldn't be losing critical cards like sol ring ever").
// Never add: a card already in the deck, a card the player ruled out (d.dismissed) or excludes for this proposal.
// Apex hook: goal 'apex' uses upgradePaths' Apex picks with no price limit today; IMPROVE_APEX (null) lets a later, deeper
// Apex search (Phase 05 / a model switch) supply its own swaps through the same compare and apply path.
const IMPROVE_GOALS = {
  stronger: 'Make it stronger',
  fix: 'Improve a category',
  cheaper: 'Make it cheaper',
  theme: 'Make it more on theme',
  staples: 'Restore staples',
  apex: 'Apex optimize'
};
const IMPROVE_KINDS = ['ramp', 'draw', 'removal', 'wipe', 'landsUp', 'landsDown', 'rampDown', 'drawDown', 'removalDown', 'wipeDown', 'curve', 'wins', 'mana'];
let IMPROVE_APEX = null; // (d, guard) => [{cut, add, why, cutWhy}] from a deeper Apex search, when one exists
const IMPROVE_JOB = {ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'a board wipe', protect: 'protection', counter: 'a counterspell', tutor: 'a tutor'};

// The rules every proposal keeps. o: lock (names never cut), exclude (names never added), own (Set of owned normalised names,
// free for the budget), budget (a new out-of-pocket total; strict), ownOnly (only owned cards may come in).
function improveGuard(d, o) {
  o = o || {};
  const ctx = ctxOf(d),
    k = typeof contractOf === 'function' ? contractOf(d) : null,
    lock = new Set((o.lock || []).map(keyOf)),
    excl = new Set((o.exclude || []).map(keyOf)),
    req = new Set(((k && k.required) || []).map(keyOf)),
    dis = new Set((d.dismissed || []).map(keyOf)),
    own = o.own || new Set(),
    core = typeof CORE !== 'undefined' ? CORE : new Set(['sol ring', 'arcane signet', 'command tower']);
  const cmdK = [d.commander, d.partner].filter(Boolean).map(keyOf);
  const inDeck = c => cmdK.includes(c._k) || d.cards.some(e => keyOf(e.n) === c._k);
  const G = {
    ctx,
    own,
    lock,
    excl,
    // why a card may not be cut ('' when it may)
    keepWhy(n) {
      const e = entryOf(d, n),
        kk = keyOf(n);
      if (!e) return 'not in the deck';
      if (cmdK.includes(kk)) return 'your commander';
      if (e.l) return 'locked';
      if (lock.has(kk)) return 'locked for this proposal';
      if (core.has(norm(n))) return 'a staple';
      if (req.has(kk)) return 'required by your build';
      return '';
    },
    cutOk: n => !G.keepWhy(n),
    addOk(c) {
      if (!c || inDeck(c) || dis.has(c._k) || excl.has(c._k)) return false;
      if (!legalIn(c, d.format) || !c.ci.every(x => ctx.ident.includes(x)) || !mustOk(c, d)) return false;
      if (o.ownOnly && !isBasic(c.n) && !own.has(c._n)) return false;
      return true;
    },
    cost: c => (!c || isBasic(c.n) || own.has(c._n) ? 0 : c.p || 0)
  };
  return G;
}

// ---------- weaknesses ----------
// What the deck lacks, read the way the deck page reads it: jobs under their targets, lands off target, a heavy curve, too
// few ways to win, missing staples, cards that break the deck's own rules, a budget it is over, and legality problems.
// Each item: {key, text, goal, kind?, sev (2 a problem, 1 worth a look)}.
function improveCheck(d, o) {
  o = o || {};
  const out = [];
  if (!d || !d.commander || d.format !== 'commander') return {items: out, win: null};
  const A = analyze(d),
    T = A.T,
    G = improveGuard(d, o);
  const add = (key, text, goal, kind, sev) => out.push({key, text, goal, kind, sev});
  if (A.illegal.length) add('illegal', A.illegal.length + ' card' + (A.illegal.length === 1 ? ' is' : 's are') + ' not legal in Commander: ' + A.illegal.slice(0, 3).join(', '), 'legal', null, 2);
  if (A.offColor.length) add('offColor', A.offColor.length + ' card' + (A.offColor.length === 1 ? ' is' : 's are') + ' outside your commander’s colors: ' + A.offColor.slice(0, 3).join(', '), 'legal', null, 2);
  // the Health tab's own reading (mana.js deckHealth): lands and ramp as one count, and too many counts too
  const HL = deckHealth(d, A, null),
    m = HL.find(x => x.k === 'Lands');
  if (m && m.side && m.lv !== 'great')
    add(m.kind, (m.side === 'over' ? 'More lands and ramp than it needs: ' : 'Short on ' + (m.fix === 'Ramp' ? 'ramp' : 'lands') + ': ') + m.have + ' mana cards of about ' + m.want, 'fix', m.kind, m.lv === 'good' ? 1 : m.side === 'over' ? 1 : 2);
  HL.filter(x => x.side === 'over' && x.k !== 'Lands').forEach(x => add(x.kind, 'More ' + IMPROVE_JOB[x.kind.slice(0, -4)].replace(/^a board wipe$/, 'board wipes') + ' than it needs: ' + x.have + ' for about ' + x.want, 'fix', x.kind, 1));
  ['draw', 'removal', 'wipe'].forEach(r => {
    const have = A.roles[r] || 0,
      want = T[r] || 0;
    if (have < want) add(r, 'Short on ' + IMPROVE_JOB[r] + ': ' + have + ' of about ' + want, 'fix', r, have <= want - 3 ? 2 : 1);
  });
  if (A.avg > 3.6) add('curve', 'Heavy curve: average mana value ' + A.avg.toFixed(2), 'fix', 'curve', A.avg > 4 ? 2 : 1);
  let win = null;
  if (typeof winCheck === 'function') {
    try {
      win = winCheck(d);
    } catch (e) {
      win = null;
    }
    if (win && !win.ok) add('wins', win.routes.length ? 'Only one clear way to win' : 'No clear way to win yet', 'fix', 'wins', win.routes.length ? 1 : 2);
  }
  const missing = improveStaplesMissing(d, G);
  if (missing.length) add('staples', 'Missing ' + missing.join(' and ') + ' (a staple of almost every deck)', 'staples', null, 2);
  const k = d.contract && d.contract.v === 2 ? d.contract : null;
  if (k) {
    const bad = d.cards.filter(e => {
      const c = find(e.n);
      return c && !isBasic(c.n) && !archOk(c, Object.assign({}, d, {contract: Object.assign({}, k, {combos: {mode: 'allowed'}})}));
    });
    if (bad.length) add('rules', bad.length + ' card' + (bad.length === 1 ? ' breaks' : 's break') + ' your build rules: ' + bad.slice(0, 3).map(e => e.n).join(', '), 'theme', null, 2);
  }
  if (typeof reviewBudget === 'function') {
    const B = reviewBudget(d, G.own);
    if (B.total != null && B.left < 0) add('budget', 'Over budget: $' + B.spent.toFixed(2) + ' to complete against $' + B.total, 'cheaper', null, B.strict ? 2 : 1);
  }
  out.sort((a, b) => b.sev - a.sev);
  return {items: out, win};
}
function improveStaplesMissing(d, G) {
  if (d.format !== 'commander' || typeof STAPLES === 'undefined') return [];
  G = G || improveGuard(d);
  return STAPLES.filter(([n, needsColor]) => {
    const c = find(n);
    return c && !(needsColor && !G.ctx.ident.length) && !d.cards.some(e => keyOf(e.n) === c._k) && G.addOk(c);
  }).map(([n]) => n);
}

// ---------- proposals ----------
// improvePlan(d, o): o.goal ('stronger' | 'fix' | 'cheaper' | 'theme' | 'staples' | 'apex'), o.kind (fix category), o.n (most
// swaps, default 10), o.theme ({sets, universes}: the theme to move toward; default the contract's theme rows, else the
// commander's own universe), plus improveGuard's options. Returns {goal, swaps: [{cut, add, q, why: [], cutWhy: [], dp, gain}],
// notes: [text], budget: {before, after, limit}}. dp: the out-of-pocket change of the swap (negative saves money).
function improvePlan(d, o) {
  o = o || {};
  const goal = IMPROVE_GOALS[o.goal] ? o.goal : 'stronger',
    n = o.n || 10,
    G = improveGuard(d, o),
    tmp = JSON.parse(JSON.stringify(d)),
    swaps = [],
    notes = [];
  delete tmp.plan;
  const limit = o.budget != null && +o.budget > 0 ? +o.budget : null;
  const before = deckCost(d, G.own);
  const usedAdd = new Set(),
    usedCut = new Set();
  // take one swap on the working copy; refused when it breaks a rule or (with a budget) leaves the deck over it while not
  // saving money
  const take = (cut, add, why, cutWhy, gain) => {
    const cc = find(cut),
      ca = find(add);
    if (!cc || !ca || usedCut.has(cc._k) || usedAdd.has(ca._k) || !G.cutOk(cut) || !G.addOk(ca)) return false;
    if (entryOf(tmp, add)) return false;
    const dp = Math.round((G.cost(ca) - G.cost(cc)) * 100) / 100;
    if (limit != null && dp > 0 && deckCost(tmp, G.own) + dp > limit) return false;
    const e = entryOf(tmp, cut);
    if (!e) return false;
    cutCard(tmp, e.n, 1);
    addCard(tmp, ca.n, 1);
    usedCut.add(cc._k);
    usedAdd.add(ca._k);
    swaps.push({cut: e.n, add: ca.n, q: 1, why: [].concat(why || []).filter(Boolean).slice(0, 3), cutWhy: [].concat(cutWhy || []).filter(Boolean).slice(0, 2), dp, gain: gain != null ? +(+gain).toFixed(2) : null});
    return true;
  };
  if (d.format !== 'commander' || !find(d.commander)) return {goal, swaps, notes: ['Improve works on Commander decks with a commander.'], budget: {before, after: before, limit}};

  if (goal === 'staples') {
    const miss = improveStaplesMissing(tmp, G);
    const cuts = improveSpare(tmp, G);
    miss.forEach(s => {
      const cu = cuts.find(x => !usedCut.has(keyOf(x.n)));
      if (cu) take(cu.n, s, ['A staple of almost every Commander deck'], ['The card the deck can best spare']);
    });
    if (!miss.length) notes.push('Sol Ring and Arcane Signet are already in the deck (or ruled out).');
  }

  if (goal === 'stronger' || goal === 'apex') {
    if (goal === 'apex' && typeof IMPROVE_APEX === 'function') {
      (IMPROVE_APEX(tmp, G) || []).slice(0, n).forEach(p => take(p.cut, p.add, p.why, p.cutWhy, p.gain));
    } else {
      const t = goal === 'apex' ? 'apex' : TIERS[d.tier] ? d.tier : 'apex';
      let R = null;
      try {
        R = upgradePaths(tmp);
      } catch (e) {
        notes.push('The upgrade search could not run on this deck.');
      }
      const rows = R ? R.paths.map(L => tierPick(L, t)).filter(Boolean) : [];
      rows.sort((a, b) => (b.dScore != null && a.dScore != null ? b.dScore - a.dScore : b.gain - a.gain));
      for (const p of rows) {
        if (swaps.length >= n) break;
        if (p.gain != null && p.gain <= 0) continue;
        take(p.cut, p.add, p.why, p.cutWhy, p.dScore != null ? p.dScore : p.gain);
      }
      if (goal === 'apex') notes.push('Apex picks the strongest card for each slot at any price, within your rules and budget.');
    }
  }

  if (goal === 'fix') {
    const kind = IMPROVE_KINDS.includes(o.kind) ? o.kind : 'ramp';
    let L = [];
    try {
      L = fixSwaps(tmp, kind, {n: Math.min(n, 8), only: c => G.addOk(c)});
    } catch (e) {
      notes.push('This category could not be searched on this deck.');
    }
    for (const p of L) take(p.cut, p.add, [p.why], ['The card the deck can best spare for this']);
    if (!L.length) notes.push('Nothing in your rules improves this category without hurting another.');
  }

  if (goal === 'cheaper') {
    // the priciest cards to buy first; each gives way to the strongest card that does the same job for at most 60% of its
    // price and saves at least $1. With a budget, stop once the deck fits it.
    const ctx = ctxOf(tmp),
      val = c => baseScore(c, tmp, ctx).s;
    const paid = tmp.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(x => x.c && !isBasic(x.c.n) && G.cost(x.c) >= 1.5 && G.cutOk(x.e.n))
      .sort((a, b) => G.cost(b.c) - G.cost(a.c));
    const pool = LIB.filter(c => !isBasic(c.n) && c.p != null && G.addOk(c));
    for (const x of paid) {
      if (swaps.length >= n || (limit != null && deckCost(tmp, G.own) <= limit)) break;
      const same = sameJobAs(x.c, tmp, ctx),
        top = G.cost(x.c);
      let best = null,
        bv = -1e9;
      for (const y of pool) {
        if (usedAdd.has(y._k) || entryOf(tmp, y.n)) continue;
        const cy = G.cost(y);
        if (cy > top * 0.6 || top - cy < 1 || !same(y)) continue;
        const v = val(y);
        if (v > bv) {
          bv = v;
          best = y;
        }
      }
      if (!best) continue;
      const job = tags(x.c).land ? 'land' : mainJob(x.c.n),
        save = top - G.cost(best);
      take(
        x.e.n,
        best.n,
        [(job === 'land' ? 'Makes the same colors' : 'Does the same job' + (job && IMPROVE_JOB[job] ? ' (' + IMPROVE_JOB[job] + ')' : '')) + ' for $' + save.toFixed(2) + ' less' + (G.own.has(best._n) ? ', and you own it' : '')],
        ['$' + top.toFixed(2) + ' to buy'],
        +(bv - val(x.c)).toFixed(2)
      );
    }
    if (limit != null && deckCost(tmp, G.own) > limit) notes.push('Still $' + (deckCost(tmp, G.own) - limit).toFixed(2) + ' over: no cheaper card does the same job for the rest.');
  }

  if (goal === 'theme') {
    const ctx = ctxOf(tmp),
      val = c => baseScore(c, tmp, ctx).s,
      kc = {commander: d.commander},
      rows = improveThemeRows(d, o);
    if (!rows.length) notes.push('This commander has no universe or set to theme toward. Pick one in the theme options.');
    const onTheme = c => rows.some(r => archTypesOf(c).some(t => r.types.includes(t)) && archRowOk(c, r, kc));
    const governed = c => rows.some(r => archTypesOf(c).some(t => r.types.includes(t)));
    const label = improveThemeLabel(rows, d);
    const off = tmp.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(x => x.c && !isBasic(x.c.n) && governed(x.c) && !onTheme(x.c) && G.cutOk(x.e.n))
      .map(x => Object.assign(x, {v: val(x.c)}))
      .sort((a, b) => a.v - b.v);
    const pool = LIB.filter(c => !isBasic(c.n) && governed(c) && onTheme(c) && G.addOk(c));
    for (const x of off) {
      if (swaps.length >= n) break;
      const same = sameJobAs(x.c, tmp, ctx, 2);
      let best = null,
        bv = -1e9;
      for (const y of pool) {
        if (usedAdd.has(y._k) || entryOf(tmp, y.n) || !same(y)) continue;
        const v = val(y);
        if (v > bv) {
          bv = v;
          best = y;
        }
      }
      if (!best) continue;
      const job = mainJob(x.c.n);
      take(x.e.n, best.n, ['On theme (' + label + ')' + (tags(x.c).land ? ', and makes the same colors' : job && IMPROVE_JOB[job] ? ', and does the same job (' + IMPROVE_JOB[job] + ')' : '')], ['Not from ' + label], +(bv - x.v).toFixed(2));
    }
    if (rows.length && !off.length) notes.push('Every card these theme rules cover is already on theme.');
    else if (rows.length && swaps.length < Math.min(n, off.length)) notes.push((Math.min(n, off.length) - swaps.length) + ' off-theme card' + (Math.min(n, off.length) - swaps.length === 1 ? ' has' : 's have') + ' no on-theme card that does the same job.');
  }

  // the app's proposals never leave the deck with a health problem it didn't have (owner, 7 Dec): the cards they bring in may
  // be traded again by the health finish (engine/mana.js), folded into the same swap
  if (swaps.length && typeof healthFinish === 'function') {
    const was = new Set(healthFails(d).map(x => x.k)),
      fresh = () => healthFails(tmp).filter(x => !was.has(x.k));
    if (fresh().length) {
      const hf = healthFinish(tmp, {own: G.own, cutOnly: new Set(swaps.map(x => norm(x.add))), max: 6});
      hf.forEach(x => {
        const sw = swaps.find(y => norm(y.add) === norm(x.cut));
        if (!sw) return;
        sw.add = x.add;
        sw.why = (sw.why || []).concat(['Keeps the deck healthy (' + x.k + ')']);
        const cc = find(sw.cut),
          ca = find(x.add);
        if (cc && ca) sw.dp = Math.round((G.cost(ca) - G.cost(cc)) * 100) / 100;
      });
      const still = fresh();
      if (still.length) notes.push('These changes would leave the deck short on ' + still.map(x => x.k.toLowerCase()).join(', ') + '; leave out the ones that take those cards.');
    }
  }
  return {goal, swaps, notes, budget: {before, after: deckCost(tmp, G.own), limit}};
}
// The cards the deck can best spare (lowest value, no job it is short of, never a kept card).
function improveSpare(d, G) {
  const ctx = ctxOf(d),
    A = analyze(d),
    T = A.T;
  const short = r => (A.roles[r] || 0) <= (T[r] || 0);
  return d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && !tags(x.c).land && G.cutOk(x.e.n) && ![...tags(x.c).roles].some(r => ['ramp', 'draw', 'removal', 'wipe'].includes(r) && short(r)))
    .map(x => ({n: x.e.n, v: baseScore(x.c, d, ctx).s}))
    .sort((a, b) => a.v - b.v);
}
// The theme rows to move toward: o.theme ({sets, universes, types}), else the deck's contract theme rows, else the commander's
// own universe for every card type but basics.
function improveThemeRows(d, o) {
  const types = ARCH_TYPES.filter(t => t !== 'basic'),
    th = o && o.theme;
  if (th && ((th.sets || []).length || (th.universes || []).length)) return [{types: (th.types || []).length ? th.types : types, sets: th.sets || [], universes: th.universes || [], level: 3}];
  const k = d.contract && d.contract.v === 2 ? d.contract : null,
    rows = k ? (k.sources || []).filter(r => r.level > 0 && ((r.sets || []).length || (r.universes || []).length)) : [];
  if (rows.length) return rows;
  return typeof universeOf === 'function' && universeOf(find(d.commander)) ? [{types, sets: [], universes: ['@commander'], level: 3}] : [];
}
function improveThemeLabel(rows, d) {
  const names = [];
  rows.forEach(r => {
    (r.universes || []).forEach(u => {
      if (u === '@commander') {
        const c = find(d.commander),
          U = c && Object.values(ARCH_UNIVERSES).find(x => x.sets.includes(c.sc));
        names.push(U ? U.label : 'your commander’s universe');
      } else names.push((ARCH_UNIVERSES[u] && ARCH_UNIVERSES[u].label) || u);
    });
    (r.sets || []).forEach(s => names.push(String(s).toUpperCase()));
  });
  return [...new Set(names)].slice(0, 3).join(', ') || 'your theme';
}

// ---------- compare ----------
// The deck before and after a list of swaps (the chosen ones): the deck after, and side by side: cards, cost to complete, total
// value, owned and missing cards, lands, average mana value, jobs against their targets, ways to win, rule breakers.
function improveAfter(d, swaps) {
  const t = JSON.parse(JSON.stringify(d));
  (swaps || []).forEach(p => {
    const e = entryOf(t, p.cut);
    if (!e || entryOf(t, p.add)) return;
    cutCard(t, e.n, p.q || 1);
    addCard(t, p.add, p.q || 1);
  });
  return t;
}
function improveCompare(d, swaps, o) {
  o = o || {};
  const own = o.own || new Set(),
    after = improveAfter(d, swaps);
  const side = x => {
    const A = analyze(x),
      missing = x.cards.filter(e => {
        const c = find(e.n);
        return c && !isBasic(c.n) && !own.has(c._n);
      }).length;
    let win = null;
    try {
      win = typeof winCheck === 'function' ? winCheck(x) : null;
    } catch (e) {}
    return {
      size: A.size,
      value: Math.round(A.price * 100) / 100,
      cost: deckCost(x, own),
      missing,
      owned: x.cards.filter(e => !isBasic(e.n)).length - missing,
      lands: A.lands,
      avg: Math.round(A.avg * 100) / 100,
      roles: Object.assign({}, A.roles),
      targets: {ramp: A.T.ramp, draw: A.T.draw, removal: A.T.removal, wipe: A.T.wipe, lands: A.T.lands},
      wins: win ? win.routes.length : null,
      winOk: win ? win.ok : null,
      legal: !A.illegal.length && !A.offColor.length && !A.dupes.length
    };
  };
  return {before: side(d), after: side(after), deck: after};
}
