// Two commanders: which cards may share the command zone. Covers Partner, "Partner with", named partner variants
// (both cards must have the same one), Friends forever, Choose a Background and Doctor's companion.
function pairKind(c) {
  if (!c) return '';
  if (c._pk !== undefined) return c._pk;
  const o = c.o || '',
    t = c.t || '';
  let m,
    k = '';
  if ((m = /(^|\n)Partner with ([^\n(]+?)\s*(\(|\n|$)/.exec(o))) k = 'with:' + norm(m[2]);
  else if ((m = /(^|\n)Partner\s*[—–-]\s*([^\n(]+?)\s*(\(|\n|$)/.exec(o))) k = 'var:' + m[2].trim().toLowerCase();
  else if (/(^|\n)Partner\b/.test(o)) k = 'partner';
  else if (/(^|\n)Friends forever/i.test(o)) k = 'friends';
  else if (/Choose a Background/i.test(o)) k = 'bg';
  else if (/Doctor’s companion|Doctor's companion/i.test(o)) k = 'companion';
  else if (/Legendary/.test(t) && /\bBackground\b/.test(t)) k = 'isbg';
  else if (/Time Lord Doctor/.test(t)) k = 'doctor';
  return (c._pk = k);
}
function pairLabel(c) {
  const k = pairKind(c);
  return k === 'partner'
    ? 'Partner'
    : k.startsWith('var:')
      ? 'Partner—' + k.slice(4).replace(/^./, x => x.toUpperCase())
      : k.startsWith('with:')
        ? 'Partner with'
        : k === 'friends'
          ? 'Friends forever'
          : k === 'bg' || k === 'isbg'
            ? 'Choose a Background'
            : k
              ? 'Doctor’s companion'
              : '';
}
function canPair(a, b) {
  const x = pairKind(a),
    y = pairKind(b);
  if (!x || !y || a.n === b.n) return false;
  if (x.startsWith('with:') || y.startsWith('with:')) return x === 'with:' + b._n || y === 'with:' + a._n;
  if (x === 'bg' || y === 'bg') return x === 'isbg' || y === 'isbg';
  if (x === 'companion' || y === 'companion') return x === 'doctor' || y === 'doctor';
  if (x === 'isbg' || x === 'doctor' || y === 'isbg' || y === 'doctor') return false;
  return x === y;
}
// Make a card the deck's second commander if the rules allow the pairing; otherwise it stays an ordinary card.
function setPartner(d, name) {
  const c = find(name),
    cmd = find(d.commander);
  if (!c || !cmd || !canPair(cmd, c)) {
    if (name && norm(name) !== norm(d.commander || '')) addCard(d, c ? c.n : name, 1);
    return false;
  }
  d.partner = c.n;
  cutCard(d, c.n, 99);
  const st = detectStrategy(c, d);
  if (!d.aimLocked) {
    st.themes.forEach(a => {
      if (d.aims.length < 3 && !d.aims.includes(a)) d.aims.push(a);
    });
    if (!d.tribe) d.tribe = st.tribe || '';
    d.colors = ctxOf(d).ident.slice();
  }
  return true;
}
function canLead(c) {
  if (!c || !c.cmd) return false;
  const t = frontType(c);
  return (
    (/Legendary/.test(t) && (/Creature/.test(t) || (/\b(Vehicle|Spacecraft)\b/.test(t) && /\d|\*/.test(c.pt || '')))) ||
    /can be your commander/i.test(c.o || '') ||
    (/Legendary/.test(t) && /isn.t on the battlefield, it.s an? [^.]*\bcreature\b/i.test(c.o || ''))
  );
}
// Commander pairs that together cover a set of colors, ranked by fit.
function findPairs(d, colors, k) {
  const ctx = ctxOf(d),
    X = LIB.filter(c => c.cmd && pairKind(c)).map(c => ({
      c,
      s: baseScore(c, d, Object.assign({}, ctx, {focus: c.ci, ident: c.ci, edh: null})).s
    })),
    out = [];
  for (let i = 0; i < X.length; i++)
    for (let j = i + 1; j < X.length; j++) {
      const a = X[i],
        b = X[j];
      if (!canPair(a.c, b.c) || (!canLead(a.c) && !canLead(b.c))) continue;
      const ci = 'WUBRG'.split('').filter(z => a.c.ci.includes(z) || b.c.ci.includes(z));
      if (!colors.every(z => ci.includes(z))) continue;
      const lead = canLead(a.c) && (a.s >= b.s || !canLead(b.c)) ? a : b,
        other = lead === a ? b : a;
      out.push({n: lead.c.n, p: other.c.n, ci, s: a.s + b.s - 1.2 * (ci.length - colors.length)});
    }
  return out.sort((x, y) => y.s - x.s).slice(0, k || 4);
}
// Find a commander for an existing deck: legendary creatures that include the colors the player asks for, ranked by
// how well they fit the deck's build, how popular they are, and how few of the deck's cards they would strand.
function findCommanders(d, colors, k) {
  const ctx = ctxOf(d),
    out = [];
  for (const c of LIB) {
    if (!c.cmd || c.n === d.commander || !/Legendary/.test(c.t) || !/Creature/.test(frontType(c))) continue;
    if (!colors.every(x => c.ci.includes(x))) continue;
    const b = baseScore(c, d, Object.assign({}, ctx, {focus: c.ci, ident: c.ci, edh: null}));
    let outside = 0;
    d.cards.forEach(en => {
      const x = find(en.n);
      if (x && !x.ci.every(y => c.ci.includes(y))) outside += en.q;
    });
    out.push({n: c.n, s: b.s - 1.2 * (c.ci.length - colors.length) - 0.6 * outside, why: b.why.slice(0, 2), outside});
  }
  return out.sort((a, b) => b.s - a.s).slice(0, k || 12);
}
// Mana balance: split the deck's basic lands in proportion to the colored mana symbols its spells actually need.
// One blue card means a couple of Islands, not a third of the land base.
function manaPlan(d) {
  const ctx = ctxOf(d),
    pips = {W: 0, U: 0, B: 0, R: 0, G: 0},
    have = {W: 0, U: 0, B: 0, R: 0, G: 0};
  let basics = 0;
  const count = (c, w) =>
    (c.m.match(/\{[^}]+\}/g) || []).forEach(s => {
      for (const k of 'WUBRG') if (s.includes(k)) pips[k] += w;
    });
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c) return;
    if (tags(c).land) {
      if (BASICS[c.n]) {
        have[BASICS[c.n]] += e.q;
        basics += e.q;
      }
      return;
    }
    count(c, e.q);
  });
  const spell = Object.assign({}, pips); // what the 99 need, before the commander's own cost is weighed in
  if (ctx.cmd) count(ctx.cmd, 2);
  if (ctx.par) count(ctx.par, 2);
  const cols = 'WUBRG'.split('').filter(k => pips[k] > 0 && (d.format !== 'commander' || !ctx.cmd || ctx.ident.includes(k))),
    tot = cols.reduce((s, k) => s + pips[k], 0),
    want = {W: 0, U: 0, B: 0, R: 0, G: 0};
  // Commander (when no colour is short, a basic stays as it is): the basics are split the way the generator's mana base does it (manaBase): every colour source counts (nonbasic
  // lands fully, rocks and dorks at 0.75), each basic goes to the colour furthest below what its spells need (colourDemand).
  // Splitting basics by mana symbols alone ignored the other lands and told freshly built decks their colours had shifted.
  if (basics && tot && d.format === 'commander' && ctx.ident.length) {
    const id = ctx.ident,
      req = colourDemand(d, ctx),
      src = {};
    id.forEach(k => (src[k] = 0));
    d.cards.forEach(e => {
      const c = find(e.n);
      if (!c || isBasic(c.n)) return;
      if (tags(c).land)
        [...landColors(c)].forEach(k => {
          if (k in src) src[k] += e.q;
        });
      else {
        const sm = simCard(c, id);
        if (sm.mana)
          sm.cols.forEach(k => {
            if (k in src) src[k] += e.q * 0.75;
          });
      }
    });
    const gap = k => (req[k] ? Math.max(0, 1 - src[k] / req[k]) : 0);
    for (let i = 0; i < basics; i++) {
      const k = id
        .filter(x => COLOR_BASIC[x])
        .slice()
        .sort((a, b) => gap(b) - gap(a) || (want[b] < have[b]) - (want[a] < have[a]) || req[b] - req[a])[0];
      if (!k) break;
      want[k]++;
      src[k] += 1;
    }
  } else if (basics && tot) {
    const min = basics >= 20 && cols.length <= 4 ? 2 : 1,
      f = cols.map(k => (basics * pips[k]) / tot);
    cols.forEach((k, i) => (want[k] = Math.max(min, Math.floor(f[i]))));
    let left = basics - cols.reduce((s, k) => s + want[k], 0);
    cols
      .map((k, i) => [f[i] - Math.floor(f[i]), k])
      .sort((a, b) => b[0] - a[0])
      .forEach(([, k]) => {
        if (left > 0) {
          want[k]++;
          left--;
        }
      });
    while (left > 0) {
      const k = cols.slice().sort((a, b) => pips[b] - pips[a])[0];
      want[k]++;
      left--;
    }
    while (left < 0) {
      const k = cols.filter(x => want[x] > min).sort((a, b) => want[b] - want[a])[0];
      if (!k) break;
      want[k]--;
      left++;
    }
  }
  let changes =
      basics && tot
        ? 'WUBRG'
            .split('')
            .filter(k => want[k] !== have[k])
            .map(k => ({n: COLOR_BASIC[k], k, delta: want[k] - have[k]}))
        : [],
    stuck = null;
  // A suggested rebalance must prove itself on the generator's own measure: the colour sources short of what the spells need
  // (Karsten's tables, colourDemand) must drop by at least 2. Otherwise nothing is suggested. (The practice games barely react
  // to basic lands, so they cannot be the judge here.)
  if (changes.length && d.format === 'commander') {
    const id = ctx.ident,
      req = colourDemand(d, ctx),
      src = {};
    id.forEach(k => (src[k] = 0));
    d.cards.forEach(e => {
      const c = find(e.n);
      if (!c || isBasic(c.n)) return;
      if (tags(c).land)
        [...landColors(c)].forEach(k => {
          if (k in src) src[k] += e.q;
        });
      else {
        const sm = simCard(c, id);
        if (sm.mana)
          sm.cols.forEach(k => {
            if (k in src) src[k] += e.q * 0.75;
          });
      }
    });
    const short = b => id.reduce((t, k) => t + Math.max(0, (req[k] || 0) - src[k] - (b[k] || 0)), 0);
    stuck = [+short(have).toFixed(1), +short(want).toFixed(1)];
    if (!(stuck[1] <= stuck[0] - 2)) {
      changes = [];
      Object.assign(want, have);
    }
  }
  return {pips, spell, have, want, basics, changes, stuck, off: changes.reduce((s, x) => s + Math.max(0, x.delta), 0)};
}
function applyMana(d, plan) {
  plan.changes.forEach(x => {
    if (x.delta > 0) addCard(d, x.n, x.delta);
    else cutCard(d, x.n, -x.delta);
  });
}
function addCard(d, n, q) {
  const k = keyOf(n),
    e = d.cards.find(x => keyOf(x.n) === k);
  if (d.dismissed && d.dismissed.length) d.dismissed = d.dismissed.filter(x => keyOf(x) !== k);
  if (e) e.q += q;
  else d.cards.push({n, q, l: false});
}
function cutCard(d, n, q) {
  const k = keyOf(n),
    i = d.cards.findIndex(x => keyOf(x.n) === k);
  if (i < 0) return;
  d.cards[i].q -= q;
  if (d.cards[i].q <= 0) d.cards.splice(i, 1);
}
// ----- mana base for a generated deck (spells first, then lands) -----
// How many sources of a colour a 99-card deck needs to cast a spell with p pips of it on curve about 90% of the time
// (after Frank Karsten's Commander tables; multiplayer, so a card is drawn on turn 1). Rows: pips 1–3; columns: mana value 1–7.
const KARSTEN = {1: [19, 19, 18, 16, 15, 14, 13], 2: [30, 30, 28, 26, 24, 22, 21], 3: [36, 36, 36, 34, 31, 29, 27]};
function pipNeed(c) {
  const x = {};
  ((c.m || '').split(' // ')[0].match(/\{[^}]+\}/g) || []).forEach(p => {
    const k = p.slice(1, -1);
    if (/^[WUBRG]$/.test(k)) x[k] = (x[k] || 0) + 1;
  });
  return x;
}
// What each colour needs: the mean of its five most demanding spells (one odd card does not set the whole base), the
// commander counted twice since it is cast every game.
function colourDemand(d, ctx) {
  const by = {};
  ctx.ident.forEach(k => (by[k] = []));
  const add = (c, w) => {
    const p = pipNeed(c),
      mv = Math.max(1, Math.min(7, Math.round(c.cmc || 1)));
    for (const k in p) if (by[k]) for (let i = 0; i < w; i++) by[k].push(KARSTEN[Math.min(3, p[k])][mv - 1]);
  };
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c && !tags(c).land) add(c, 1);
  });
  [ctx.cmd, ctx.par].forEach(c => {
    if (c) add(c, 2);
  });
  const req = {};
  for (const k in by) {
    const v = by[k].sort((a, b) => b - a).slice(0, 5);
    req[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  }
  return req;
}
// Chooses n lands for the deck's spells. Each pick goes to the land that most helps the colours furthest below what they need
// (an untapped land counts fully, a sometimes-tapped one a bit less, an always-tapped one less again), plus how much this
// commander's players run it. Basics fill the rest, each to the colour furthest behind. Mana rocks and dorks count as sources.
// One-colour decks (rules, Build 141): a land whose only job is making a colour of your choice, or that hurts you or depends on an
// opponent's lands to do it (City of Brass, Mana Confluence, Exotic Orchard, Command Tower), is never better than a basic there.
function monoJunkLand(c, id) {
  if (id.length !== 1 || !c || isBasic(c.n)) return false;
  const o = (c.o || '').replace(/\([^)]*\)/g, '');
  if (!/any colou?r|could produce/i.test(o)) return false;
  if (/deals? \d+ damage to you|pay \d+ life|could produce|opponent creates/i.test(o)) return true;
  return !o.replace(/\{T\}[^.\n]*?:\s*Add [^.\n]*\.?/gi, '').trim();
}
// Bounce lands in landfall decks (idea landfallreplay, UP.lfRep): a bounce land (Simic Growth Chamber, the karoo lands: two
// mana, returns a land you control to your hand) lets a landfall deck play the returned land again, one more landfall trigger.
// In a landfall deck (the commander has landfall, or UP.lfRepN cards in the deck do) it counts as an untapped land, may take one
// of the Apex extra nonbasic slots like a tournament land, and gets UP.lfRep for the extra trigger. 0 = as before.
const isBounceLand = c =>
  !!c && tags(c).land && /return a land you control to its owner's hand/i.test(c.o || '') && /Add (?:\{[^}]+\}){2}/i.test(c.o || '');
function landfallDeck(d) {
  const lf = c => !!c && OWN_RE.landfall.test(c.o || '');
  if (lf(find(d.commander || '')) || (d.partner && lf(find(d.partner)))) return true;
  return d.cards.reduce((a, e) => a + (!tags(find(e.n) || {}).land && lf(find(e.n)) ? e.q : 0), 0) >= (UP.lfRepN || 6);
}
// ----- a deck that needs several colours at once (owner, 31 Dec: "I will want lands in lots of each color once. The deck should want
// multicolored mana way more than basic lands") -----
// The action a commander is built around, when it has a price of its own: a cost it gives other cards (web-slinging {G}{W}{U}), an
// alternative cost, a payment on a trigger, or an activated ability used again and again. {cost, mv, cols, how}, dearest in colours first.
const KA_GRANT = /\b(?:has|have|gains?) (?:[a-z]+[- ]){0,2}?[a-z]+(?:-[a-z]+)? ?[—-]?((?:\{[^}]+\})+)/gi,
  KA_ALT = /\bpay ((?:\{[^}]+\})+) rather than pay\b/gi,
  KA_PAY = /\b(?:when|whenever|at the beginning)\b[^.\n]*,[^.\n]*\byou may pay ((?:\{[^}]+\})+)/gi,
  KA_ACT = /(?:^|\n)((?:\{[^}]+\})+)(?:, [^:\n"]*)?: ([^\n]*)/g;
function keyActions(c) {
  if (!c) return [];
  if (c._ka && c._ka.o === c.o) return c._ka.v;
  const o = (c.o || '').replace(/\([^)]*\)/g, '').replace(/ \/\/ /g, '\n'),
    v = [],
    put = (cost, how) => {
      const P = cost.match(/\{[^}]+\}/g) || [];
      if (P.some(p => p === '{T}' || p === '{Q}') && P.length === 1) return;
      v.push({cost, how, mv: P.reduce((a, p) => a + (/^\{\d+\}$/.test(p) ? +p.slice(1, -1) : /^\{[TQXYZ]\}$/.test(p) ? 0 : 1), 0), cols: [...new Set(P.map(p => p.slice(1, -1)).filter(k => /^[WUBRG]$/.test(k)))]});
    };
  for (const m of o.matchAll(KA_GRANT)) put(m[1], 'gives');
  for (const m of o.matchAll(KA_ALT)) put(m[1], 'instead');
  for (const m of o.matchAll(KA_PAY)) put(m[1], 'pays');
  // turning the card over, or an ability used once, is not what the deck does every turn; mana abilities pay for themselves
  for (const m of o.matchAll(KA_ACT)) if (!/^(?:transform|convert|add|level up)\b/i.test(m[2]) && !/activate only once\b(?! each turn)/i.test(m[2])) put(m[1], 'ability');
  v.sort((a, b) => b.cols.length - a.cols.length || a.mv - b.mv);
  c._ka = {o: c.o, v};
  return v;
}
// 0 to 1: how much this deck needs two or more of its colours together. The commander's key action says so at once; otherwise the
// share of the deck's spells that ask for several colours does (from a third of them).
function multiNeed(d) {
  if (!UP.multiC || !d || d.format !== 'commander') return 0;
  const ctx = ctxOf(d),
    id = ctx.ident;
  if (id.length < 2) return 0;
  const most = [ctx.cmd, ctx.par].reduce((a, c) => Math.max(a, ...keyActions(c).map(x => x.cols.filter(k => id.includes(k)).length)), 0);
  if (most >= 2) return Math.min(1, 0.5 + 0.25 * (most - 1) + (most === id.length ? 0.25 : 0));
  let n = 0,
    m = 0;
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c || tags(c).land) return;
    n += e.q || 1;
    if (Object.keys(pipNeed(c)).length >= 2) m += e.q || 1;
  });
  return n >= 20 && m / n >= 0.33 ? Math.min(1, (1.5 * m) / n) : 0;
}
// how many of the deck's colours a land or a mana card makes
const deckCols = (c, id) => (tags(c).land ? [...landColors(c)] : simCard(c, id).mana ? simCard(c, id).cols || [] : []).filter(k => id.includes(k)).length;
// a land that makes two or more of them without help: not one that taps a creature, wants an artifact, or turns {1} into a colour
// (Survivors' Encampment, Spire of Industry, Hidden Grotto), nor one whose colours come back only after it is sacrificed (Demolition Field)
function multiLand(c, id) {
  if (!c || !tags(c).land || isBasic(c.n)) return false;
  if (!c._ml || c._ml.o !== c.o) {
    const o = ((c.o || '').split(' // ')[0] || '').replace(/\([^)]*\)/g, ''),
      out = new Set(),
      t = frontType(c);
    Object.keys(LTYPE).forEach(k => new RegExp('\\b' + k + '\\b').test(t) && out.add(LTYPE[k]));
    for (const l of o.split('\n')) {
      const m = /^((?:\{[^}]+\}, )?\{T\}(?:, Pay \d+ life)?): Add ([^.]*)\.?(.*)$/i.exec(l);
      if (!m || /activate only if|spend this mana only/i.test(m[3])) continue;
      const any = /any (?:one )?colou?r|any type|chosen colou?r|commander's colou?r identity/i.test(m[2]);
      if (any && /^\{[^T]/.test(m[1])) continue;
      if (any) 'WUBRG'.split('').forEach(k => out.add(k));
      else (m[2].match(/\{([WUBRG])\}/g) || []).forEach(k => out.add(k[1]));
    }
    // a fetch land finds what it names; one that costs mana first (Myriad Landscape) or needs a trade (Demolition Field) does not count
    if (/^\{T\}, (?:Pay 1 life, )?Sacrifice [^:]*: Search your library for/im.test(o) || /enters[^.]*, sacrifice it\.[^\n]*search your library/i.test(o)) landColors(c).forEach(k => out.add(k));
    c._ml = {o: c.o, v: out};
  }
  return [...c._ml.v].filter(k => id.includes(k)).length >= 2;
}
// the basics a deck keeps for its own cards to find: a few, and more for each card that searches for basic lands
const FETCH_DUAL = /Sacrifice [^:]*: Search your library for an? (?:Plains|Island|Swamp|Mountain|Forest) or /i;
const FINDS_BASIC = /search(?:es)? (?:your|their) library for [^.]*\bbasic\b/i;
function basicsKept(d) {
  const n = d.cards.reduce((a, e) => a + (FINDS_BASIC.test((find(e.n) || {}).o || '') ? e.q || 1 : 0), 0);
  return Math.min(9, Math.max([0, 0, 6, 6, 5, 5][ctxOf(d).ident.length], Math.round(3 + 0.6 * n)));
}
// for a deck that needs its colours together: the cards making two or more of them first, the order kept otherwise
function multiFirst(L, d, of) {
  if (!multiNeed(d)) return L;
  const id = ctxOf(d).ident,
    good = x => {
      const c = of ? of(x) : x;
      return tags(c).land ? multiLand(c, id) && landSpeed(c) !== 'tapped' : deckCols(c, id) >= 2;
    };
  return L.filter(good).concat(L.filter(x => !good(x)));
}
function manaBase(d, n, keep) {
  const ctx = ctxOf(d),
    id = ctx.ident.length ? ctx.ident : [],
    req = colourDemand(d, ctx),
    src = {};
  id.forEach(k => (src[k] = 0));
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c) return;
    const s = simCard(c, id);
    if (!s.land && s.mana)
      s.cols.forEach(k => {
        if (k in src) src[k] += e.q * 0.75;
      });
  });
  (keep || []).forEach(e => {
    const c = find(e.n);
    if (c)
      [...landColors(c)].forEach(k => {
        if (k in src) src[k] += e.q;
      });
  });
  const out = [],
    used = new Set(d.cards.map(e => keyOf(e.n)).concat((keep || []).map(e => keyOf(e.n))));
  used.add(keyOf(d.commander || ''));
  if (d.partner) used.add(keyOf(d.partner));
  if (!id.length) {
    if (n > 0) out.push({n: 'Wastes', q: n});
    return out;
  }
  const gap = k => (req[k] ? Math.max(0, 1 - src[k] / req[k]) : 0),
    mul = multiNeed(d), // several colours at once: multicolour lands past the usual room, down to the basics the deck's own cards look for
    room0 = Math.min(n, [0, 8, 14, 20, 23, 24][id.length]),
    kept = mul ? basicsKept(d) : 0,
    room = mul ? Math.max(room0, n - kept) : room0,
    lfRep = !!UP.lfRep && d.format === 'commander' && landfallDeck(d);
  const pool = LIB.filter(
    c =>
      tags(c).land &&
      !isBasic(c.n) &&
      !monoJunkLand(c, id) &&
      legalIn(c, d.format) &&
      c.ci.every(x => id.includes(x)) &&
      !used.has(c._k) &&
      mustOk(c, d) &&
      !(d.dismissed || []).some(x => keyOf(x) === c._k)
  ).map(c => {
    const cols = [...landColors(c)].filter(k => id.includes(k)),
      sp = landSpeed(c),
      rep = lfRep && isBounceLand(c);
    return {
      c,
      cols,
      sp,
      v: baseScore(c, d, ctx).s + (rep ? UP.lfRep : 0),
      spd: rep || sp === 'untapped' ? 1 : sp === 'cond' ? 0.85 : 0.6,
      t: rep || !!tourneyOf(c, d)
    };
  });
  // Apex: the best lands (tournament staples) may come in past the usual room for nonbasics, up to UP.tr more
  let nb = 0,
    nT = 0,
    dual = 0, // lands with two basic land types: what a fetch land of the wrong colour finds
    nF = 0;
  const roomT = mul ? room : Math.min(n, room + (UP.ts ? UP.tr : 0));
  while (nb < roomT) {
    let best = null,
      bs = -1e9;
    for (const p of pool) {
      if (p.used || (nb >= room && !p.t)) continue;
      // (each land that itself looks for a basic keeps most of a basic in the deck)
      if (mul && FINDS_BASIC.test(p.c.o || '') && nb >= room - Math.ceil(0.6 * (nF + 1))) continue;
      const fix = p.cols.reduce((a, k) => a + gap(k), 0) * p.spd,
        more = mul && (multiLand(p.c, id) || (dual >= 2 && FETCH_DUAL.test(p.c.o || ''))) && p.c.r && p.c.r < 6000 && (p.sp !== 'tapped' || nT < UP.multiT) ? UP.multiC * mul * Math.max(1, p.cols.length - 1) * p.spd : 0,
        s = more + 6 * fix + 0.35 * p.v - (p.cols.length ? 0 : 2 + (id.length - 1) * 1.5);
      if (s > bs) {
        bs = s;
        best = p;
      }
    }
    // a basic of the neediest colour is worth 6 × its gap; a nonbasic must beat that
    const kb = id.slice().sort((a, b) => gap(b) - gap(a))[0],
      basicV = 6 * gap(kb) + 0.35 * 3;
    if (!best || bs <= basicV) break;
    best.used = true;
    nb++;
    if (best.sp === 'tapped') nT++;
    if ((frontType(best.c).match(/\b(?:Plains|Island|Swamp|Mountain|Forest)\b/g) || []).filter(k => id.includes(LTYPE[k])).length >= 2) dual++;
    if (FINDS_BASIC.test(best.c.o || '')) nF++;
    out.push({n: best.c.n, q: 1});
    best.cols.forEach(k => (src[k] += best.sp === 'tapped' ? 0.9 : 1));
  }
  const basics = {};
  // one basic of each colour first, for the lands and spells that look for them
  const each = mul && n - nb >= id.length ? id.filter(k => COLOR_BASIC[k]) : [];
  for (let i = nb; i < n; i++) {
    const k = each.shift() || id.slice().sort((a, b) => gap(b) - gap(a) || req[b] - req[a])[0];
    basics[k] = (basics[k] || 0) + 1;
    src[k] += 1;
  }
  for (const k in basics) out.push({n: COLOR_BASIC[k], q: basics[k]});
  return out;
}
// A generated deck starts as a plan, not a decklist. The plan is the strongest (Apex) build, one slot per card; each
// expensive slot also gets a Mid (up to $12) and Budget (up to $3) stand-in that does the same job. Nothing is in the
// deck until the player installs it. Owned cards are marked so they cost nothing.
function buildPlan(d, seeds, ownOnly, ownAll) {
  return runSync(buildPlanG(d, seeds, ownOnly, ownAll));
}
// [name, needs a colour] (Arcane Signet makes nothing for a colourless commander)
const STAPLES = [
  ['Sol Ring', false],
  ['Arcane Signet', true]
];
// Strong staples guard (idea stapleguard2, owner approved 6 Dec; extends the 6 Dec rule that critical staples are never lost):
// in an Apex build at any price, the top-strength cards (card strength UP.sGuard or more across the strong decks of every
// commander: tutors, free counterspells, fast mana, original dual lands) are protected. A card may take such a card's slot only
// if this commander's players run it (play rate UP.sgInc or more) or it is strong itself (strength UP.sgStr or more).
// Off (no check) for Budget and Mid, a total budget, other formats, or without the strength data. UP.sGuard 0 = as before.
function sgStr(c) {
  const v = c && typeof STRENGTH !== 'undefined' && STRENGTH.cards ? STRENGTH.cards.get(c._n) : null;
  return v ? v[0] / 100 : 0;
}
function sgOn(d) {
  return !!(
    UP.sGuard &&
    d &&
    d.format === 'commander' &&
    (d.tier || 'apex') === 'apex' &&
    !(d.budget && typeof d.budget === 'object' && +d.budget.total > 0) &&
    typeof STRENGTH !== 'undefined' &&
    STRENGTH.cards &&
    find(d.commander)
  );
}
// The protected staples a deck lacks that its rules allow (legal, colours, set and other filters, not ruled out; own: only
// these cards, when building from the collection), strongest first. [] where the guard is off. Also for the Apex search
// (Phase 05), to drop or repair a candidate deck.
function stapleMissing(d, own) {
  if (!sgOn(d)) return [];
  const ctx = ctxOf(d),
    have = new Set(d.cards.map(e => norm(e.n)).concat([norm(d.commander)], d.partner ? [norm(d.partner)] : [])),
    dis = new Set((d.dismissed || []).map(norm));
  return LIB.filter(
    c =>
      !isBasic(c.n) &&
      sgStr(c) >= UP.sGuard &&
      !have.has(c._n) &&
      !dis.has(c._n) &&
      legalIn(c, d.format) &&
      c.ci.every(k => ctx.ident.includes(k)) &&
      mustOk(c, d) &&
      !(own && own.size && !own.has(c._n))
  ).sort((a, b) => sgStr(b) - sgStr(a));
}
// May card c give up its slot to a protected staple? Not when this commander's players run it, it is strong itself, or it is
// protected too.
function sgWeak(c, d, incMax, st) {
  const s = sgStr(c);
  if (s >= UP.sgStr || s >= UP.sGuard) return false;
  if (UP.lfRep && isBounceLand(c) && landfallDeck(d)) return false; // a landfall deck's bounce land (UP.lfRep) keeps its slot
  let inc = 0;
  try {
    inc = strInc(c, d);
  } catch (e) {}
  if (inc < (incMax || UP.sgInc)) return true;
  // UP.sgW (idea staplecuts, owner approved 7 Dec): past the fixed play-rate bar, the staple st is weighed against the card:
  // it may take the slot when UP.sgW x (staple's strength - card's strength) is more than (card's play rate - staple's play
  // rate) with this commander, unless the card completes a short combo in the deck. 0 = the fixed bar alone (as before).
  if (!UP.sgW || !st) return false;
  let si = 0;
  try {
    si = strInc(st, d);
  } catch (e) {}
  return UP.sgW * (sgStr(st) - s) > inc - si && !sgCombo(c, d);
}
// Does card c complete a combo of four cards or fewer whose other pieces are all in deck d (or its commanders)?
function sgCombo(c, d) {
  if (typeof COMBOS === 'undefined' || !COMBOS.list || !COMBOS.list.length) return false;
  const have = new Set(d.cards.map(e => keyOf(e.n)).concat([keyOf(d.commander || '')], d.partner ? [keyOf(d.partner)] : []));
  return (COMBOS.by.get(c._k) || []).some(x => x.keys.length <= 4 && x.keys.every(k => k === c._k || have.has(k)));
}
// Puts the missing protected staples back, each in place of the weakest card of its kind (spell for a spell, nonbasic land
// for a land) that may give up its slot (sgWeak) and is not a seed, an owned card, a locked card or another staple, whose cut
// takes no job below its target (unless the staple does that job) and breaks no kept game-plan chain. keep: names never cut.
// Returns the swaps made.
function stapleGuard(d, own, keep) {
  const out = [];
  if (!sgOn(d)) return out;
  let extra =
    UP.lfRep && UP.sgInc2 > UP.sgInc && landfallDeck(d) ? d.cards.reduce((a, e) => a + (isBounceLand(find(e.n)) ? e.q : 0), 0) : 0;
  for (const s of stapleMissing(d, own)) {
    if (UP.sgMax && out.length >= UP.sgMax) break;
    if (d.cards.some(e => norm(e.n) === s._n)) continue;
    const land = !!tags(s).land,
      sr = tags(s).roles,
      A = analyze(d),
      cx = ctxOf(d);
    // UP.sgInc2 (idea landfallreplay, owner 7 Dec "keep Lotus Petal too"): a landfall deck's bounce land (UP.lfRep) can cost the
    // guard one of its cuts, so there the guard may make up to one cut per bounce land among cards under this higher play rate
    // once no card under sgInc may go; 0 = as before
    const cand = incMax => d.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(
        ({e, c}) =>
          c &&
          !e.l &&
          !!tags(c).land === land &&
          !isBasic(c.n) &&
          !CORE.has(c._n) &&
          !(keep && keep.has(c._n)) &&
          sgWeak(c, d, incMax, s) &&
          ![...tags(c).roles].some(r => !sr.has(r) && A.roles[r] != null && A.T[r] != null && A.roles[r] <= A.T[r]) &&
          chainCutOk(d, c.n, s.n)
      )
      .map(x => ({n: x.e.n, v: baseScore(x.c, d, cx).s}))
      .sort((a, b) => a.v - b.v);
    let ws = cand(0),
      x2 = false;
    if (!ws.length && extra > 0) (ws = cand(UP.sgInc2)), (x2 = true);
    if (!ws.length) continue;
    if (x2) extra--;
    cutCard(d, ws[0].n, 1);
    addCard(d, s.n, 1);
    out.push({cut: ws[0].n, add: s.n});
  }
  return out;
}
function* buildPlanG(d, seeds, ownOnly, ownAll) {
  const tmp = JSON.parse(JSON.stringify(d));
  tmp.tier = d.planTier || 'apex'; // the setup pop-up plans at the deck's own price level; everything else at Apex
  delete tmp.planTier;
  tmp.cards = [];
  delete tmp.plan;
  const cmd = find(d.commander),
    id0 = ctxOf(d).ident,
    okC = c => !cmd || c.ci.every(k => id0.includes(k));
  (seeds || []).forEach(c => {
    if (c.n !== d.commander && c.n !== d.partner && okC(c)) addCard(tmp, c.n, 1);
  });
  // Staples (owner, 31 Oct: "you dont include sol ring or arcane signet. This are in like every deck"): they go in every
  // generated Commander deck like the player's own seeds, as long as the deck's rules allow them (legal, colours, set and
  // other filters, owned when building from the collection, not ruled out). Before, only play data put them in, so a
  // commander without an EDHREC page (or a failed download) got neither. UP.staples (0: off).
  const stapleOk = [];   // the staples this deck's rules allow (kept to the end, see the staples guard below)
  if (UP.staples && d.format === 'commander') {
    const dis = new Set((d.dismissed || []).map(norm));
    STAPLES.forEach(([n, needsColor]) => {
      const c = find(n);
      if (!c || (needsColor && !id0.length) || dis.has(c._n) || tmp.cards.some(x => norm(x.n) === c._n)) return;
      if (!legalIn(c, d.format) || !okC(c) || !mustOk(c, d) || (ownOnly && ownOnly.size && !ownOnly.has(c._n))) return;
      addCard(tmp, c.n, 1);
      stapleOk.push(c.n);
    });
  }
  // Reanimation engines in a reanimator deck (owner, 31 Oct: "yes" to requiring them): a deck aimed at the graveyard or at
  // reanimation always gets its UP.planCore best engines (cards that bring creatures back every turn or all at once: The
  // Soul Stone, Living Death), by its value for this deck, under the same rules as the staples. Mid and Budget builds
  // take cheaper cards for those slots from the Apex plan as usual.
  if (UP.planCore && d.format === 'commander' && (d.aims || []).some(a => /^(graveyard|edh:(reanimator|graveyard))$/.test(a))) {
    const dis = new Set((d.dismissed || []).map(norm)),
      ctxR = ctxOf(tmp),
      have = new Set(tmp.cards.map(x => norm(x.n)));
    LIB.filter(
      c =>
        isReanimEngine(c) &&
        !have.has(c._n) &&
        !dis.has(c._n) &&
        legalIn(c, d.format) &&
        okC(c) &&
        mustOk(c, d) &&
        !(ownOnly && ownOnly.size && !ownOnly.has(c._n))
    )
      .map(c => ({c, v: baseScore(c, tmp, ctxR).s}))
      .sort((a, b) => b.v - a.v)
      .slice(0, UP.planCore)
      .forEach(x => addCard(tmp, x.c.n, 1));
  }
  const seedSet = new Set(tmp.cards.map(x => norm(x.n)));
  if (ownOnly && ownOnly.size) {
    recommend.own = ownOnly;
    try {
      recommend(tmp, 0, true).adds.forEach(a => {
        if (!isBasic(a.n)) addCard(tmp, a.n, a.q);
      });
    } finally {
      recommend.own = null;
    }
  }
  fillDeck(tmp);
  // A card whose condition the finished deck barely meets (a lord with few of its type, a payoff without enablers) is swapped
  // for the next best card. The player's own seeds stay.
  if (d.format === 'commander')
    for (let i = 0; i < 8; i++) {
      const w = weakHere(tmp).filter(x => !seedSet.has(norm(x.n)) && chainCutOk(tmp, x.n));
      if (!w.length) break;
      const ctx0 = ctxOf(tmp),
        worst = [...new Set(w.map(x => x.n))].map(n => ({n, s: baseScore(find(n), tmp, ctx0).s})).sort((a, b) => a.s - b.s)[0];
      cutCard(tmp, worst.n, 1);
      (tmp.dismissed = tmp.dismissed || []).push(worst.n);
      if (!fillDeck(tmp)) break;
    }
  // On theme, at all times: a spell that is not from the commander's set family or of its theme creature types gives way to
  // one that is, when that card does the same job, sits in the same price band and scores within 10% of it for this deck.
  if (UP.theme && d.format === 'commander') {
    const ctxT = ctxOf(tmp),
      T = themeCtx(tmp),
      inDeck = () => new Set(tmp.cards.map(x => norm(x.n)).concat(norm(d.commander), d.partner ? norm(d.partner) : ''));
    const TP = LIB.filter(
      c =>
        !tags(c).land &&
        !isBasic(c.n) &&
        legalIn(c, d.format) &&
        c.ci.every(k => ctxT.ident.includes(k)) &&
        mustOk(c, d) &&
        themeOf(c, T) &&
        !(tmp.dismissed || []).some(n => norm(n) === c._n)
    );
    // "within reason" is measured on the whole deck: a theme swap may cost at most 0.3 deck-score points
    let simT = null,
      cur = null;
    const ev = () => {
      try {
        if (!simT) simT = simulate(tmp, 150, 7);
        return evaluateDeck(tmp, {sim: simT}).exact;
      } catch (err) {
        return null;
      }
    };
    if (TP.length)
      for (const e of tmp.cards.slice()) {
        const c = find(e.n);
        if (!c || tags(c).land || seedSet.has(c._n) || (ownOnly && ownOnly.has(c._n)) || themeOf(c, T)) continue;
        const sc = baseScore(c, tmp, ctxT).s,
          need = sc - Math.abs(sc) * (d.themeFirst ? UP.tfDrop : 0.1),
          band = priceBand(c.p),
          same = sameJobAs(c, tmp, ctxT),
          used = inDeck();
        let best = null,
          bs = -1e9;
        for (const x of TP) {
          if (used.has(x._n) || priceBand(x.p) !== band || !same(x)) continue;
          const xs = baseScore(x, tmp, ctxT).s;
          if (xs >= need && xs > bs) {
            best = x;
            bs = xs;
          }
        }
        if (best && chainCutOk(tmp, e.n, best.n)) {
          if (cur == null) cur = ev();
          cutCard(tmp, e.n, 1);
          addCard(tmp, best.n, 1);
          const nx = ev();
          if (cur != null && nx != null && nx < cur - (d.themeFirst ? UP.tfEval : 0.3)) {
            cutCard(tmp, best.n, 1);
            addCard(tmp, e.n, 1);
          } else if (nx != null) cur = nx;
        }
      }
  }
  // Thin side (UP.chainGen, roadmap 6b batch E): a kept game-plan chain short of payoffs (or enablers) gets up to UP.chainGen
  // cards that do that side from their own text, each for the weakest spell whose cut breaks no chain, when the card scores
  // within 10% of it for this deck and the whole deck scores no more than 0.3 lower (the theme swap's rule). Seeds and owned
  // cards stay; the price level, the deck's rules and the player's exclusions hold.
  if (UP.chainGen && d.format === 'commander' && typeof chainThin === 'function') {
    const tried = new Set(),
      dis = () => new Set((tmp.dismissed || []).map(norm));
    let left = UP.chainGen,
      simC = null,
      cur = null;
    const ev = () => {
      try {
        if (!simC) simC = simulate(tmp, 150, 7);
        return evaluateDeck(tmp, {sim: simC}).exact;
      } catch (err) {
        return null;
      }
    };
    while (left > 0) {
      const t = chainThin(tmp).find(y => !tried.has(y.x.id));
      if (!t) break;
      const ctxC = ctxOf(tmp),
        TC = d.themeFirst ? themeCtx(tmp) : null,
        used = new Set(tmp.cards.map(x => norm(x.n)).concat(norm(d.commander), d.partner ? norm(d.partner) : '')),
        no = dis();
      let best = null,
        bs = -1e9;
      for (const c of LIB) {
        if (tags(c).land && t.x.id !== 'landfall') continue;
        if (isBasic(c.n) || used.has(c._n) || no.has(c._n)) continue;
        if (t.fit ? !t.fit(c) || !planFacts(c).some(f => t.re.test(f.code)) : !planFacts(c).some(f => f.src !== 'y' && t.re.test(f.code))) continue;   // V4 ledger: t.fit (the legendary side is a type fact)
        if (!legalIn(c, d.format) || !c.ci.every(k => ctxC.ident.includes(k)) || !mustOk(c, d)) continue;
        if (ownOnly && ownOnly.size && !ownOnly.has(c._n)) continue;
        if (tmp.tier && tmp.tier !== 'apex' && !(c.p != null && underCap(c.p, tmp.tier))) continue;
        const v = baseScore(c, tmp, ctxC).s;
        if (v > bs) (bs = v), (best = c);
      }
      const worst = best
        ? tmp.cards
            .map(e => ({e, c: find(e.n)}))
            .filter(x => x.c && !tags(x.c).land && !x.e.l && !seedSet.has(x.c._n) && !(ownOnly && ownOnly.has(x.c._n)) && !(TC && themeOf(x.c, TC)))
            .map(x => ({n: x.e.n, s: baseScore(x.c, tmp, ctxC).s}))
            .sort((a, b) => a.s - b.s)
            .find(x => chainCutOk(tmp, x.n, best.n))
        : null;
      if (!worst || bs < worst.s - Math.abs(worst.s) * 0.1) {
        tried.add(t.x.id);
        continue;
      }
      if (cur == null) cur = ev();
      cutCard(tmp, worst.n, 1);
      addCard(tmp, best.n, 1);
      const nx = ev();
      if (cur != null && nx != null && nx < cur - 0.3) {
        cutCard(tmp, best.n, 1);
        addCard(tmp, worst.n, 1);
        (tmp.dismissed = tmp.dismissed || []).push(best.n); // not offered again in this build
        tried.add(t.x.id);
        continue;
      }
      if (nx != null) cur = nx;
      left--;
    }
  }
  // Mana base v2: the spells are chosen, so the lands are rebuilt for them. The player's own lands (seeds, owned) stay.
  if (d.format === 'commander') {
    const keepL = [],
      drop = [];
    tmp.cards.forEach(e => {
      const c = find(e.n);
      if (!c || !tags(c).land) return;
      (seedSet.has(c._n) || (ownOnly && ownOnly.has(c._n)) ? keepL : drop).push(e);
    });
    let nL = drop.reduce((a, e) => a + e.q, 0);
    const keepN = keepL.reduce((a, e) => a + e.q, 0),
      t0 = landTarget(analyze(tmp), tmp);
    drop.forEach(e => cutCard(tmp, e.n, e.q));
    // the land count follows the land formula for the spells chosen: extra spells (the next best) or fewer (the weakest go)
    if (t0 != null) {
      const want = Math.max(0, t0 - keepN),
        diff = want - nL,
        ctxL = ctxOf(tmp);
      if (diff > 0) {
        tmp.cards
          .map(e => ({e, c: find(e.n)}))
          .filter(x => x.c && !tags(x.c).land && !x.e.l && !seedSet.has(x.c._n) && !(ownOnly && ownOnly.has(x.c._n)))
          .map(x => ({n: x.e.n, s: baseScore(x.c, tmp, ctxL).s}))
          .sort((a, b) => a.s - b.s)
          .reduce((k, x) => (k < diff && chainCutOk(tmp, x.n) ? (cutCard(tmp, x.n, 1), k + 1) : k), 0); // the weakest go, one by one, but not a kept chain's last cards (UP.chainGen)
        nL = want;
      } else if (diff < 0) {
        const used = new Set(
            tmp.cards.map(e => norm(e.n)).concat([norm(tmp.commander || '')], tmp.partner ? [norm(tmp.partner)] : [])
          ),
          dis = new Set((tmp.dismissed || []).map(norm));
        const add = LIB.filter(
          c =>
            !tags(c).land &&
            !isBasic(c.n) &&
            legalIn(c, tmp.format) &&
            c.ci.every(k => ctxL.ident.includes(k)) &&
            mustOk(c, tmp) &&
            !used.has(c._n) &&
            !dis.has(c._n) &&
            (!tmp.tier || tmp.tier === 'apex' || (c.p != null && underCap(c.p, tmp.tier))) &&
            (!ownOnly || ownOnly.has(c._n))
        )
          .map(c => ({c, s: baseScore(c, tmp, ctxL).s}))
          .sort((a, b) => b.s - a.s)
          .slice(0, -diff);
        add.forEach(x => addCard(tmp, x.c.n, 1));
        nL -= add.length;
      }
    }
    manaBase(tmp, nL, keepL).forEach(x => addCard(tmp, x.n, x.q));
  }
  // Ramp cap (owner, 18 Oct; UP.rcap): no more than UP.rcap ramp cards over the target, so extra fast mana doesn't push out
  // on-theme cards. The weakest card that only makes mana (not on theme, not a seed or owned) gives way to the best spell that
  // makes no mana.
  if (UP.rcap && d.format === 'commander')
    for (let i = 0; i < 12; i++) {
      const A = analyze(tmp);
      if (A.roles.ramp <= A.T.ramp + UP.rcap) break;
      const ctxR = ctxOf(tmp),
        TR = themeCtx(tmp),
        pure = tmp.cards
          .map(e => find(e.n))
          .filter(
            c =>
              c &&
              !tags(c).land &&
              !seedSet.has(c._n) &&
              !(ownOnly && ownOnly.has(c._n)) &&
              tags(c).roles.size === 1 &&
              tags(c).roles.has('ramp') &&
              !themeOf(c, TR) &&
              chainCutOk(tmp, c.n)
          );
      if (!pure.length) break;
      const worst = pure.map(c => ({c, s: baseScore(c, tmp, ctxR).s})).sort((a, b) => a.s - b.s)[0];
      const used = new Set(
          tmp.cards.map(e => norm(e.n)).concat([norm(tmp.commander || '')], tmp.partner ? [norm(tmp.partner)] : [])
        ),
        dis = new Set((tmp.dismissed || []).map(norm));
      let best = null,
        bs = -1e9;
      for (const c of LIB) {
        if (
          tags(c).land ||
          tags(c).roles.has('ramp') ||
          isBasic(c.n) ||
          used.has(c._n) ||
          dis.has(c._n) ||
          !legalIn(c, tmp.format) ||
          !c.ci.every(k => ctxR.ident.includes(k)) ||
          !mustOk(c, tmp)
        )
          continue;
        const v = baseScore(c, tmp, ctxR).s;
        if (v > bs) {
          bs = v;
          best = c;
        }
      }
      if (!best) break;
      cutCard(tmp, worst.c.n, 1);
      (tmp.dismissed = tmp.dismissed || []).push(worst.c.n);
      addCard(tmp, best.n, 1);
    }
  // Polish (UP.polish rounds; Build 141): the finished Apex build is run through the upgrade engine itself, and every swap it
  // finds that raises the deck score is made, strongest first, until it finds none (or UP.polish rounds), so a generated deck
  // leaves no Apex upgrade on the table. The player's own seeds and owned cards stay. Not inside the Apex reference build.
  if (UP.polish && d.format === 'commander' && !buildPlan.inRef && tmp.cards.reduce((a, e) => a + e.q, 0) >= 90) {
    const ar = apexRef(tmp);
    for (let r = 0; r < UP.polish; r++) {
      let R;
      try {
        const e = evaluateDeck(tmp, {apex: ar, games: 300});
        R = upgradePaths(tmp);
        yield* scoreCheckG(tmp, R, {apex: ar, base: e});
      } catch (err) {
        break;
      }
      const P = R.paths
        .map(L => L.opts.apex)
        .filter(
          p =>
            p &&
            p.dScore != null &&
            p.dScore >= Math.max(scoreFloor(), UP.polishMin) &&
            !seedSet.has(norm(p.cut)) &&
            !(ownOnly && ownOnly.has(norm(p.cut)))
        )
        .sort((a, b) => b.dScore - a.dScore);
      const cutU = new Set(),
        addU = new Set();
      let k = 0;
      for (const p of P) {
        if (
          k >= UP.polishK ||
          cutU.has(norm(p.cut)) ||
          addU.has(norm(p.add)) ||
          !entryOf(tmp, p.cut) ||
          tmp.cards.some(e => keyOf(e.n) === keyOf(p.add)) ||
          !chainCutOk(tmp, p.cut, p.add)
        )
          continue;
        cutCard(tmp, p.cut, p.q || 1);
        addCard(tmp, p.add, p.q || 1);
        cutU.add(norm(p.cut));
        addU.add(norm(p.add));
        k++;
      }
      if (!k) break;
    }
  }
  // (the guards run before the stand-in pool below is built, so a card they add is never also picked as a stand-in)
  // Staples guard (owner, 6 Dec: "we shouldnt be losing critical cards like sol ring ever"): no later pass (role targets, aims,
  // ledger, chain cuts, swaps) may leave out a staple the deck's rules allow. One that went missing comes back in place of the
  // weakest spell that is not a staple and not ramp. Changes nothing where every staple is still in.
  stapleOk.forEach(n => {
    if (tmp.cards.some(x => norm(x.n) === norm(n))) return;
    const ws = tmp.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !stapleOk.includes(c.n) && !tags(c).roles.has('ramp') && !seedSet.has(c._n))
      .map(c => ({c, v: (() => { try { return strValue(c, tmp, false); } catch (e) { return 0; } })()})).sort((a, b) => a.v - b.v);
    if (ws.length) cutCard(tmp, ws[0].c.n, 1);
    addCard(tmp, n, 1);
  });
  // Strong staples guard (idea stapleguard2): a protected staple a plan card pushed out comes back (stapleGuard above). The
  // player's seeds, owned cards and the core staples stay.
  // only when the deck asked for is an Apex deck (genDeck's fill, else the setup pop-up's level; the Apex reference build always):
  // Budget and Mid decks take stand-ins from this plan and stay as they were
  const sgHere = !!UP.sGuard && d.format === 'commander' && (buildPlan.inRef || (d._fill || d.planTier || 'apex') === 'apex') && sgOn(tmp);
  if (sgHere) {
    const keep = new Set([...seedSet].concat(stapleOk.map(norm), ownOnly ? [...ownOnly] : []));
    stapleGuard(tmp, ownOnly && ownOnly.size ? ownOnly : null, keep);
  }
  // Ramp floor (V4 Phase 03; owner, 6 Dec: critical cards and core ramp are never traded away): a Commander deck
  // keeps at least its ramp target. Below it, the weakest spell that is not ramp, a staple or a seed gives way to the best ramp
  // card the deck's rules allow.
  if (d.format === 'commander')
    for (let i = 0; i < 12; i++) {
      const A = analyze(tmp);
      if (A.roles.ramp >= A.T.ramp) break;
      const ctxR = ctxOf(tmp),
        used = new Set(tmp.cards.map(e => norm(e.n)).concat([norm(tmp.commander || '')], tmp.partner ? [norm(tmp.partner)] : [])),
        dis = new Set((tmp.dismissed || []).map(norm));
      let best = null,
        bs = -1e9;
      for (const c of LIB) {
        if (tags(c).land || !tags(c).roles.has('ramp') || used.has(c._n) || dis.has(c._n) || !legalIn(c, tmp.format) ||
          !c.ci.every(k => ctxR.ident.includes(k)) || !mustOk(c, tmp) || (ownOnly && ownOnly.size && !ownOnly.has(c._n))) continue;
        const v = baseScore(c, tmp, ctxR).s;
        if (v > bs) { bs = v; best = c; }
      }
      const ws = tmp.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !tags(c).roles.has('ramp') && !stapleOk.includes(c.n) &&
        !seedSet.has(c._n) && !(sgHere && sgStr(c) >= UP.sGuard) && chainCutOk(tmp, c.n)).map(c => ({c, s: baseScore(c, tmp, ctxR).s})).sort((a, b) => a.s - b.s);
      if (!best || !ws.length) break;
      cutCard(tmp, ws[0].c.n, 1);
      addCard(tmp, best.n, 1);
    }
  // Re-cast targets floor (UP.rcMin, 7 Dec; v4reg S02-b): a deck aimed at the re-cast plan lives on cheap creatures worth replaying
  // (mana value 3 or less, an enters or cast trigger of its own, net of its cost at least -1: plans.js recastNet). Below the
  // floor, the weakest spell that is not ramp, a staple, a seed or such a target gives way to the best one the rules allow.
  if (UP.rcMin && UP.ledger && d.format === 'commander' && (tmp.aims || []).includes('plan:recast') && typeof recastNet === 'function') {
    const isT = c => /\bCreature\b/.test(frontType(c)) && (c.cmc || 0) <= 3 && planFacts(c).some(x => x.src !== 'y' && /^wens|^wcam[c-]/.test(x.code)) && recastNet(c) >= -1;
    for (let i = 0; i < UP.rcMin; i++) {
      const cs = tmp.cards.map(e => find(e.n)).filter(Boolean);
      if (cs.filter(isT).length >= UP.rcMin) break;
      const ctxR = ctxOf(tmp),
        used = new Set(tmp.cards.map(e => norm(e.n)).concat([norm(tmp.commander || '')], tmp.partner ? [norm(tmp.partner)] : [])),
        dis = new Set((tmp.dismissed || []).map(norm));
      let best = null,
        bs = -1e9;
      for (const c of LIB) {
        if (tags(c).land || !isT(c) || used.has(c._n) || dis.has(c._n) || !legalIn(c, tmp.format) ||
          !c.ci.every(k => ctxR.ident.includes(k)) || !mustOk(c, tmp) || (ownOnly && ownOnly.size && !ownOnly.has(c._n))) continue;
        const v = baseScore(c, tmp, ctxR).s;
        if (v > bs) { bs = v; best = c; }
      }
      const ws = cs.filter(c => !tags(c).land && !tags(c).roles.has('ramp') && !isT(c) && !stapleOk.includes(c.n) &&
        !seedSet.has(c._n) && !(sgHere && sgStr(c) >= UP.sGuard) && chainCutOk(tmp, c.n)).map(c => ({c, s: baseScore(c, tmp, ctxR).s})).sort((a, b) => a.s - b.s);
      if (!best || !ws.length) break;
      cutCard(tmp, ws[0].c.n, 1);
      addCard(tmp, best.n, 1);
    }
  }
  const ctx = ctxOf(tmp),
    TH = themeCtx(tmp),
    used = new Set(tmp.cards.map(x => norm(x.n)));
  used.add(norm(d.commander));
  if (d.partner) used.add(norm(d.partner));
  // cards the player ruled out never come back as a cheaper stand-in (V4 regression S13: Edgar Markov got 2 of 10 back)
  (d.dismissed || []).forEach(n => used.add(norm(n)));
  const pool = LIB.filter(
    c =>
      c.p != null &&
      c.p < 12 &&
      legalIn(c, d.format) &&
      c.ci.every(x => ctx.ident.includes(x)) &&
      !used.has(c._n) &&
      !isBasic(c.n) &&
      mustOk(c, d)
  ).map(c => ({c, s: baseScore(c, tmp, ctx).s, land: tags(c).land, ty: mainType(c), th: !!themeOf(c, TH)}));
  // A stand-in is strictly under the tier's price and does the same job as the card it stands in for (its main job; for a
  // card with no job, the same card type), the same rule as upgrade alternatives.
  // loose (owner, 25 Oct: "it is okay to recommend another card that may not be quite as useful to the deck but provides value
  // to the slot rather than just filling it with anything"): when no card does the same job, the best card under the price that
  // still serves the slot: it shares a job with the Apex card or fits one of the deck's plans the Apex card is there for.
  const KEPT = UP.chainGen && typeof chainKept === 'function' ? planOf(tmp).chains.filter(chainKept).flatMap(x => [x.ch.E, x.ch.P]) : null;
  const AIMS = new Map(),
    aimsOf = y => {
      if (!AIMS.has(y._k)) AIMS.set(y._k, new Set((tmp.aims || []).filter(a => matchAim(y, a, ctx.tribe) >= 0.7)));
      return AIMS.get(y._k);
    },
    alt = (x, cap, loose) => {
      const tx = tags(x),
        ty = mainType(x),
        j = mainJob(x.n),
        xa = loose ? aimsOf(x) : null,
        // UP.chainGen: the kept game-plan chain sides the card is on; a stand-in on the same side is preferred, so a cheaper
        // build keeps the chain the Apex build has
        xs = KEPT ? KEPT.filter(re => chainSide(x, re)) : [];
      let best = null,
        bs = -1e9;
      for (const p of pool) {
        if (p.used || !(p.c.p < cap) || !(x.p == null || p.c.p < x.p) || p.land !== tx.land) continue;
        if (!p.land && tx.roles.has('ramp') && !tags(p.c).roles.has('ramp')) continue;   // a ramp card's stand-in makes mana too
        if (loose) {
          if (p.land) continue;
          const roles = tags(p.c).roles;
          if (![...tx.roles].some(r => roles.has(r)) && ![...aimsOf(p.c)].some(a => xa.has(a))) continue;
        } else if (!p.land && (j ? !jobsOf(p.c.n).includes(j) : p.ty !== ty || jobsOf(p.c.n).some(r => JOBS.includes(r))))
          continue;
        if (p.land && ![...landColors(x)].filter(k => ctx.ident.includes(k)).every(k => landColors(p.c).has(k))) continue;
        let s = p.s + (p.ty === ty ? 3 : 0) + (p.th ? 2 : 0),
          share = 0;
        tags(p.c).roles.forEach(r => {
          if (tx.roles.has(r)) share++;
        });
        s += share * 2;
        if (xs.length && xs.some(re => chainSide(p.c, re))) s += 2;
        if (s > bs) {
          bs = s;
          best = p;
        }
      }
      if (best) best.used = true;
      return best ? best.c.n : null;
    };
  const basic = (splitBasics(1, ctx)[0] || {}).n || null,
    own = ownAll || new Set();
  const out = tmp.cards.map((en, i) => {
    const c = find(en.n),
      S0 = {id: i + 1, a: en.n, q: en.q};
    if (!c) return S0;
    if (isBasic(c.n)) {
      S0.basic = true;
      S0.land = true;
      return S0;
    }
    if (tags(c).land) S0.land = true;
    if (seedSet.has(c._n)) {
      S0.seed = true;
      if (own.has(c._n)) S0.own = true;
      return S0;
    }
    if (own.has(c._n)) {
      S0.own = true;
      return S0;
    }
    if (c.p == null || c.p < 3) return S0;
    if (c.p >= 12) {
      const m = alt(c, 12),
        mc = m && find(m);
      if (mc && mc.p < 3) S0.b = m;
      else {
        if (m) S0.m = m;
        S0.b = alt(c, 3);
      }
    } else S0.b = alt(c, 3);
    // no card under the price does the same job: the closest card that still serves the slot (loose), marked so
    if (c.p >= 12 && !S0.m && !S0.b) {
      S0.m = alt(c, 12, true);
      if (S0.m) S0.mx = true;
    }
    if (!S0.b && !S0.land) {
      S0.b = alt(c, 3, true);
      if (S0.b) S0.bx = true;
    }
    if (!S0.b && S0.land && basic) S0.b = basic;
    if (!S0.b) delete S0.b;
    return S0;
  });
  // The Apex build is the strongest one: where a slot's cheaper stand-in makes the whole Apex deck score higher, it becomes the
  // Apex card (and the cheaper tiers use it when it fits their price). Measured with the deck's own practice games.
  if (d.format === 'commander' && tmp.cards.length >= 90) {
    try {
      const S1 = simulate(tmp, 150, 7);
      let base = evaluateDeck(tmp, {sim: S1}).exact;
      for (const S0 of out) {
        if (S0.seed || S0.own || S0.land || S0.basic) continue;
        for (const k of ['m', 'b']) {
          const alt = S0[k];
          if (!alt || !chainCutOk(tmp, S0.a, alt)) continue;
          // stapleguard2: a protected staple keeps its slot unless the stand-in may take it (players run it or it is strong)
          if (sgHere && sgStr(find(S0.a)) >= UP.sGuard && sgWeak(find(alt), tmp)) continue;
          // a stand-in that makes no mana may not take a ramp card's slot when ramp is at its target
          if (find(S0.a) && tags(find(S0.a)).roles.has('ramp') && !(find(alt) && tags(find(alt)).roles.has('ramp'))) {
            const A = analyze(tmp);
            if (A.roles.ramp <= A.T.ramp) continue;
          }
          const u = JSON.parse(JSON.stringify(tmp));
          cutCard(u, S0.a, 1);
          addCard(u, alt, 1);
          const v = evaluateDeck(u, {sim: S1}).exact;
          if (v > base + SCORE_MIN) {
            cutCard(tmp, S0.a, 1);
            addCard(tmp, alt, 1);
            S0.a = alt;
            base = v;
            const ac = find(alt);
            if (ac && ac.p != null && ac.p < 12) delete S0.m;
            if (ac && ac.p != null && ac.p < 3) delete S0.b;
            break;
          }
        }
      }
    } catch (e) {}
  }
  return out;
}
// Polish a finished deck at its own price level (Build 141): the upgrade engine is run on it and every swap it finds for that
// level that raises the deck score is made, strongest first, round after round until none is left (UP.polish rounds). Locked
// cards stay. Used after a Mid or Budget build is filled (the Apex build is polished inside buildPlan).
function polishDeck(d, rounds, o) {
  return runSync(polishDeckG(d, rounds, o));
}
function* polishDeckG(d, rounds, o) {
  // o.health: a swap may not make a health check fail that passed (the practice-game Mana check aside)
  const hKeys = () => new Set(healthFails(d, evaluateDeck(d, {partial: true})).map(x => x.k + ':' + x.s));
  if (!UP.polish || d.format !== 'commander' || !find(d.commander)) return 0;
  let h0 = o && o.health ? hKeys() : null,
    c0 = o && o.cap ? deckCost(d, o.own) : 0;
  const t = d.tier || 'apex',
    ar = apexRef(d);
  let n = 0;
  for (let r = 0; r < (rounds || UP.polish); r++) {
    let R, e;
    try {
      e = evaluateDeck(d, {apex: ar, games: 300});
      R = upgradePaths(d);
      yield* scoreCheckG(d, R, {apex: ar, base: e});
    } catch (err) {
      break;
    }
    const keep = new Set(d.cards.filter(x => x.l).map(x => norm(x.n))),
      P = R.paths
        .map(L => tierPick(L, t))
        .filter(
          p =>
            p &&
            p.dScore != null &&
            p.dScore >= Math.max(scoreFloor(), UP.polishMin) &&
            !keep.has(norm(p.cut))
        )
        .sort((a, b) => b.dScore - a.dScore);
    const cutU = new Set(),
      addU = new Set();
    let k = 0;
    for (const p of P) {
      if (
        k >= UP.polishK ||
        cutU.has(norm(p.cut)) ||
        addU.has(norm(p.add)) ||
        !entryOf(d, p.cut) ||
        d.cards.some(x => keyOf(x.n) === keyOf(p.add)) ||
        keyOf(p.add) === keyOf(d.commander) ||
        (d.partner && keyOf(p.add) === keyOf(d.partner)) ||
        !chainCutOk(d, p.cut, p.add) ||
        (find(p.cut) && CORE.has(find(p.cut)._n))   // owner, 6 Dec: critical staples are never cut
      )
        continue;
      // a swap may not take ramp below its target
      if (find(p.cut) && tags(find(p.cut)).roles.has('ramp') && !(find(p.add) && tags(find(p.add)).roles.has('ramp'))) {
        const A = analyze(d);
        if (A.roles.ramp <= A.T.ramp) continue;
      }
      cutCard(d, p.cut, p.q || 1);
      addCard(d, p.add, p.q || 1);
      // o.cap: nor take the deck past its total budget ({cap, own}; a deck already over may not get dearer)
      if (o && o.cap) {
        const c1 = deckCost(d, o.own);
        if (c1 > Math.max(o.cap.cap, c0) + 0.005) {
          cutCard(d, p.add, p.q || 1);
          addCard(d, p.cut, p.q || 1);
          continue;
        }
        c0 = c1;
      }
      if (h0) {
        const h1 = hKeys();
        if ([...h1].some(k => !h0.has(k))) {
          cutCard(d, p.add, p.q || 1);
          addCard(d, p.cut, p.q || 1);
          continue;
        }
        h0 = h1;
      }
      cutU.add(norm(p.cut));
      addU.add(norm(p.add));
      k++;
    }
    n += k;
    if (!k) break;
  }
  return n;
}
// Price band by the owner's rule: Budget strictly under $3, Mid strictly under $12, Apex anything else (or unknown).
function priceBand(p) {
  return p == null ? 'apex' : p < 3 ? 'budget' : p < 12 ? 'mid' : 'apex';
}
// "See alternatives": cards that fill the same slot as a recommended card when the player doesn't have it. Each one does the
// same job (the stand-in rule above: its main job, or for a card with no job the same type and part of the deck's plan),
// sits in the same price band, and is among the strongest such cards for this deck: in the top ALT_TOP of every same-job,
// same-band card it could play. The pick itself was chosen as the best, so closeness is measured against that field, not
// against the pick's own score. Same card type and shared roles rank first. For an upgrade (o.cut) every alternative must
// still beat the card it replaces. An Apex-band alternative costs at most twice the pick, so it is no big step up in price.
const ALT_TOP = 0.2;
// Does card x do the same job as card c in this deck? Its main job; for a card with no job, the same card type and a shared
// part of the deck's plan; a land must make every deck colour the other land makes.
function sameJobAs(c, ref, ctx, lv) {
  const sx = lv != null ? lv : UP.sjx,
    land = !!tags(c).land,
    ty = mainType(c),
    j = mainJob(c.n);
  const aimSet = x => {
      const s = new Set();
      (ref.aims || []).forEach(a => {
        if (matchAim(x, a, ctx.tribe) >= 0.7) s.add(a);
      });
      return s;
    },
    aims = aimSet(c);
  return x => {
    const t = tags(x);
    if (!!t.land !== land) return false;
    if (land) return [...landColors(c)].filter(k => ctx.ident.includes(k)).every(k => landColors(x).has(k));
    if (j) return jobsOf(x.n).includes(j);
    if (mainType(x) !== ty || (sx < 1 && jobsOf(x.n).some(r => JOBS.includes(r)))) return false;
    return sx >= 2 || !aims.size || [...aimSet(x)].some(a => aims.has(a));
  };
}
// How alike two cards are (owner, 10 Nov: "I don't have this card" should show "other variations of the same mechanic with
// similar mana costs", not the same strong cards for every card). Each card is read into weighted features: what it does (destroy,
// exile, bounce, -X/-X, damage, fight, edict, counter, tutor, land search, mana, draw, tokens, equipment, auras, protection
// words…), what it hits (creature, artifact, permanent…, one target or all), its speed, type, jobs and themes. likeness() is the
// weighted share of features the two share (0 to 1) times how close their mana values are (same 1, one apart 0.75, two 0.45, 0
// from three apart).
const LIKE_VERBS = [
  ['destroy', /\bdestroy\b/],
  ['exile', /\bexile (target|each|all|up to|another|it|that)\b/],
  ['bounce', /\breturn[^.]*\bto (its|their) owner'?s'? hands?\b/],
  ['shrink', /\bgets? -\d+\/-\d+|\bget -x\/-x|-\d+\/-\d+ until/],
  ['damage', /\bdeals? (\d+|x|that much|damage equal)[^.]* damage\b/],
  ['fight', /\bfights?\b/],
  ['edict', /\b(each|target) (player|opponent)s? sacrifices?\b/],
  ['counter', /\bcounter target\b/],
  ['tutor', /\bsearch your library for (a|an|up to \w+) (?![^.]*\bbasic land\b)(?![^.]*\bland cards?\b)/],
  ['landsearch', /\bsearch your library for [^.]*\blands?\b/],
  ['mana', /\badd \{|\badd (one|two|three) mana\b|\badd mana\b/],
  ['draw', /\bdraws? (a|two|three|x|\w+) cards?\b/],
  ['token', /\bcreates? [^.]*\btokens?\b/],
  ['life', /\bgain \d+ life|\bgains? life\b|\bgain life equal\b/],
  ['tap', /\btap target\b/],
  ['untap', /\buntap (target|all|each|up to)\b/],
  ['equip', /\bequipped creature\b/],
  ['aura', /\benchanted creature\b/],
  ['hexproof', /\bhexproof\b/],
  ['indestructible', /\bindestructible\b/],
  ['shroud', /\bshroud\b/],
  ['protection', /\bprotection from\b/],
  ['recur', /\breturn[^.]*\bfrom your graveyard\b/],
  ['reanimate', /\breturn[^.]*\bfrom (your|a) graveyard to the battlefield\b/],
  ['counters', /\b\+1\/\+1 counters?\b/],
  ['copy', /\bcopy (of )?target\b|\bcopies? of\b/],
  ['steal', /\bgain control of\b/],
  ['discard', /\bdiscards?\b/],
  ['mill', /\bmills?\b/],
  ['extra-combat', /\badditional combat\b/],
  ['cost', /\bcosts? \{\d+\} less\b/],
  ['flicker', /\bexile[^.]*\breturn (it|that card|them) to the battlefield\b/]
];
const LIKE_NOUN = /(nonland permanent|nontoken creature|noncreature|creature|artifact|enchantment|planeswalker|land|permanent|spell|player|opponent)/;
function likeFeatures(c) {
  if (c._lf) return c._lf;
  const F = new Map(),
    put = (k, w) => F.set(k, Math.max(F.get(k) || 0, w)),
    o = String(c.o || '').split(' // ')[0].toLowerCase().replace(/\([^()]*\)/g, ''),
    t = tags(c);
  put('type:' + mainType(c), 1);
  if (/Instant/.test(c.t || '') || /\bflash\b/.test(o)) put('speed:instant', 0.75);
  LIKE_VERBS.forEach(([k, re]) => re.test(o) && put('do:' + k, 2));
  for (const m of o.matchAll(/\btarget ([a-z ,-]{0,40})/g)) {
    const n = LIKE_NOUN.exec(m[1]);
    if (n) put('hits:' + n[1], 1.5);
  }
  for (const m of o.matchAll(/\b(each|all) (other )?([a-z ,-]{0,30})/g)) {
    const n = LIKE_NOUN.exec(m[3]);
    if (n && /destroy|exile|return|damage|-\d|sacrifice/.test(o)) put('all:' + n[1], 1.5);
  }
  t.roles.forEach(r => put('job:' + r, 1.5));
  if (typeof fnOf === 'function')
    try {
      const f = fnOf(c);
      f.makes.forEach(k => put('makes:' + k, 1));
      f.uses.forEach(k => put('uses:' + k, 1));
      f.roles.forEach(k => put('job:' + k, 1.5));
    } catch (e) {}
  for (const k in t.th) if (t.th[k] > 0) put('theme:' + k, 0.5);
  return (c._lf = F);
}
function likeness(c, x) {
  const A = likeFeatures(c),
    B = likeFeatures(x);
  let both = 0,
    any = 0;
  for (const [k, w] of A) {
    const v = B.get(k) || 0;
    both += Math.min(w, v);
    any += Math.max(w, v);
  }
  for (const [k, w] of B) if (!A.has(k)) any += w;
  const dv = Math.abs((c.cmc || 0) - (x.cmc || 0)),
    mv = dv < 0.5 ? 1 : dv < 1.5 ? 0.75 : dv < 2.5 ? 0.45 : 0;
  return any ? (both / any) * mv : 0;
}
function altsFor(d, name, o) {
  o = o || {};
  const c = find(name);
  if (!c) return [];
  const ref = JSON.parse(JSON.stringify(d));
  delete ref.plan;
  if (o.deck) ref.cards = o.deck.map(x => ({n: x.n, q: x.q}));
  const ctx = ctxOf(ref),
    val = o.val || (x => baseScore(x, ref, ctx).s),
    band = o.band || priceBand(c.p), // o.band: another card's price band (alternatives matched to the card going out)
    tc = tags(c),
    land = !!tc.land,
    ty = mainType(c),
    j = mainJob(c.n);
  const used = new Set(ref.cards.map(x => norm(x.n)));
  used.add(norm(d.commander));
  if (d.partner) used.add(norm(d.partner));
  used.add(c._n);
  (o.skip || []).forEach(n => used.add(norm(n)));
  const dis = new Set((d.dismissed || []).map(norm));
  const same = sameJobAs(c, ref, ctx);
  const vcut = o.cut && find(o.cut) ? val(find(o.cut)) : null;
  // The deck's playable pool (format, colours, filter rules) is the same for every search on this deck, so it is kept.
  const pk = [
    d.format,
    ctx.ident.join(''),
    JSON.stringify([d.setsMust && d.sets, d.typesMust && d.types, d.keysMust && d.keys]),
    LIB.length,
    SETCARDS.size
  ].join('|');
  if (!altsFor.pool || altsFor.pool.k !== pk)
    altsFor.pool = {
      k: pk,
      L: LIB.filter(x => !isBasic(x.n) && legalIn(x, d.format) && x.ci.every(k => ctx.ident.includes(k)) && mustOk(x, d))
    };
  const vm = o.vmemo || new Map(),
    V = x => {
      if (!vm.has(x._k)) vm.set(x._k, val(x));
      return vm.get(x._k);
    };
  const C = altsFor.pool.L.filter(
    x =>
      !used.has(x._n) &&
      !dis.has(x._n) &&
      (x.p != null || band === 'apex') &&
      priceBand(x.p) === band &&
      (band !== 'apex' || (o.band ? o.refP : c.p) == null || x.p == null || x.p <= 2 * (o.band ? o.refP : c.p)) &&
      same(x)
  ).map(x => {
    let share = 0;
    tags(x).roles.forEach(r => {
      if (tc.roles.has(r)) share++;
    });
    const v = V(x);
    return {c: x, v, fit: v + (mainType(x) === ty ? 3 : 0) + 2 * share};
  });
  if (!C.length) return [];
  // Cards from the commander's own set (or franchise) and cards of its theme creature types come first, always; they need
  // half of the pick's gain over the card in the slot, where the rest need the top-of-field floor.
  const T = themeCtx(ref),
    vc = val(c),
    half = vcut != null ? vcut + 0.5 * (vc - vcut) : vc - Math.abs(vc) * 0.25;
  C.forEach(y => {
    y.theme = themeOf(y.c, T);
  });
  const vs = C.map(y => y.v).sort((a, b) => b - a),
    floor = vs[Math.min(vs.length - 1, Math.floor(vs.length * ALT_TOP))];
  const ok = C.filter(y => (vcut == null || y.v > vcut) && (o.all || y.v >= floor || (y.theme && y.v >= half)));
  return ok
    .sort((a, b) => !!b.theme - !!a.theme || b.fit - a.fit || (a.c.p || 0) - (b.c.p || 0))
    .slice(0, o.all ? 400 : o.n || 6)
    .map(y => ({n: y.c.n, p: y.c.p, v: +y.v.toFixed(2), band, job: j || '', type: mainType(y.c), theme: y.theme}));
}
// On theme: the commander's own set family (a Universes Beyond franchise counts as one: every Marvel set is Marvel), or a
// creature type the commander or the deck's tribe is built on. Class types every set uses (Human, Warrior, Wizard…) don't count.
const GENERIC_TYPES = new Set(
  'Human Warrior Soldier Wizard Cleric Rogue Shaman Knight Noble Advisor Artificer Scout Citizen Peasant Monk Druid Assassin Berserker Archer Scientist Detective Spellshaper Mercenary Coward Performer Rebel Pilot Spirit Construct Avatar'.split(
    ' '
  )
);
function franchiseOf(c) {
  const s = (c && c.set) || '';
  if (/^Marvel/.test(s)) return 'Marvel';
  return s.replace(/\s+(Commander|Eternal|Jumpstart.*|Art Series|Alchemy.*|Promos|Tokens)$/, '').trim();
}
function subtypesOf(c) {
  const t = c ? frontType(c) : '';
  return /Creature|Kindred|Tribal/.test(t) && t.includes('—') ? t.split('—')[1].trim().split(/\s+/) : [];
}
function themeCtx(d) {
  const cs = [find(d.commander), d.partner && find(d.partner)].filter(Boolean),
    fam = new Set(),
    types = new Set();
  cs.forEach(c => {
    const f = franchiseOf(c);
    if (f) fam.add(f);
    subtypesOf(c).forEach(t => {
      if (!GENERIC_TYPES.has(t)) types.add(t);
    });
  });
  if (d.tribe) types.add(d.tribe);
  return {fam, types};
}
function themeCtxC(d) {
  const k = [d.commander, d.partner || '', d.tribe || ''].join('|');
  if (themeCtxC.k !== k) {
    themeCtxC.k = k;
    themeCtxC.v = themeCtx(d);
  }
  return themeCtxC.v;
}
function themeOf(c, T) {
  if (!c || !T) return '';
  const f = franchiseOf(c);
  if (f && T.fam.has(f)) return 'From ' + f;
  const st = subtypesOf(c).find(x => T.types.has(x));
  return st ? 'Fits the ' + st + ' theme' : '';
}
function syncPlan(d) {
  if (!d.plan) return false;
  const inDeck = new Set(d.cards.filter(e => !isBasic(e.n)).map(e => keyOf(e.n))),
    n0 = d.plan.length;
  d.plan = d.plan.filter(x => x.basic || ![x.a, x.m, x.b].some(y => y && inDeck.has(keyOf(y))));
  if (!d.plan.length) delete d.plan;
  return (d.plan ? d.plan.length : 0) !== n0;
}
function planNeed(d) {
  return analyze(d).T.size - (d.format === 'commander' && d.commander ? 1 : 0) - (d.partner ? 1 : 0);
}
// Add every plan slot at one price level (or only the cards you own), best picks first, as many as there is room for.
function planAll(d, v) {
  let k = 0,
    room = planNeed(d) - d.cards.reduce((a, e) => a + e.q, 0);
  const rk = x => (x.seed ? 0 : x.own ? 1 : x.basic ? 4 : x.land ? 3 : 2);
  // Mid and Budget are strict price levels: a slot whose only pick is over the price (no same-job stand-in) is left open,
  // and the open slots are filled by the generator at that price level instead.
  const over = n => {
    const c = find(n);
    return (v === 'mid' || v === 'budget') && c && c.p != null && !underCap(c.p, v);
  };
  (d.plan || [])
    .slice()
    .sort((a, b) => rk(a) - rk(b) || a.id - b.id)
    .forEach(x => {
      if (room <= 0 || (v === 'own' && !x.own)) return;
      if (x.q > room) {
        if (x.basic) {
          addCard(d, x.a, room);
          x.q -= room;
          k += room;
          room = 0;
        }
        return;
      }
      if (v === 'own') {
        room -= x.q;
        if (planInstall(d, x, 'a')) k += x.q;
        return;
      }
      const n = x.own || x.seed || x.basic ? x.a : planPick(x, v);
      if (!x.own && !x.seed && over(n)) return;
      room -= x.q;
      if (planInstall(d, x, n === x.b ? 'b' : n === x.m ? 'm' : 'a')) k += x.q;
    });
  if ((v === 'mid' || v === 'budget') && room > 0) {
    const t0 = d.tier,
      n0 = d.cards.reduce((a, e) => a + e.q, 0);
    d.tier = v;
    try {
      fillDeck(d);
    } finally {
      d.tier = t0;
    }
    k += d.cards.reduce((a, e) => a + e.q, 0) - n0;
    syncPlan(d);
  }
  return k;
}
function planInstall(d, x, key) {
  const n = key === 'b' ? x.b : key === 'm' ? x.m : x.a;
  if (!n) return false;
  addCard(d, n, x.q);
  const en = d.cards.find(y => y.n === n);
  if (en && !x.basic) {
    en.step = key === 'b' ? 1 : key === 'm' ? 2 : 3;
    if (x.seed) en.l = true;
  }
  d.plan = d.plan.filter(y => y !== x);
  if (!d.plan.length) delete d.plan;
  return true;
}
// Fill a new deck from its generated plan (Build 143): the plan is designed, then, when a price level is chosen, the deck is built
// straight from it and polished at that level. The same function runs in the background worker (work.js) and on the page, so
// a deck comes out the same wherever it was built. ownAll: the player's owned cards; ownOnly: build from them first.
function genDeck(nd, seeds, ownOnly, ownAll, fill) {
  return runSync(genDeckG(nd, seeds, ownOnly, ownAll, fill));
}
function* genDeckG(nd, seeds, ownOnly, ownAll, fill) {
  const own0 = upgradePaths.own,
    arch = nd.contract && nd.contract.v === 2 && typeof archEnforce === 'function',
    archOwn0 = arch ? ARCH_OWN : null;
  upgradePaths.own = ownAll || new Set();
  if (arch) ARCH_OWN = ownAll || new Set(); // V4 Architect: owned only reads the library this build was given
  try {
    // a required rule on some card types keeps the deck's usual count of them (owner, 6 Dec): learn it from a build without
    let want = null;
    // the Architect's required cards go in like the player's own seeds (legal and in the deck's colours; buildPlanG checks)
    if (arch && (nd.contract.required || []).length) {
      const have = new Set((seeds || []).map(c => c._n));
      seeds = (seeds || []).concat(nd.contract.required.map(n => find(n)).filter(c => c && !have.has(c._n) && legalIn(c, nd.format || 'commander')));
    }
    const gov = arch && !nd.archRef ? archGoverned(nd.contract) : [];
    if (gov.length) {
      const ref = JSON.parse(JSON.stringify(nd));
      ref.archRef = true;
      ref.contract.sources = ref.contract.sources.filter(r => !(r.level === 4 && r.types.length < ARCH_TYPES.length - 1));
      ref.contract.budget = Object.assign({}, ref.contract.budget, {limit: 'unlimited'});
      yield* genDeckG(ref, seeds, ownOnly, ownAll, fill);
      ARCH_OWN = ownAll || new Set();
      want = archTypeCounts(ref, gov);
    }
    if (fill) nd._fill = fill;   // the level asked for (stapleguard2 guards Apex decks only)
    try {
      nd.plan = yield* buildPlanG(nd, seeds || [], ownOnly, ownAll || new Set());
    } finally {
      delete nd._fill;
    }
    const n = nd.plan.reduce((s, x) => s + x.q, 0);
    let k = 0;
    if (fill) {
      // the plan's three price levels stay with the deck (owner, 7 Dec: the cheaper versions must still show): each slot's
      // Apex card with its Mid and Budget stand-ins, read by ui/cheaper.js (Cheaper versions, a card's cheaper pick)
      nd.tierAlts = nd.plan.filter(x => !x.basic && x.a && ((x.m && x.m !== x.a) || (x.b && x.b !== x.a))).map(x => [x.a, x.m || '', x.b || '']);
      k = planAll(nd, fill);
      delete nd.plan;
      nd.tier = fill;
      if (fill !== 'apex') yield* polishDeckG(nd, 0);
      // a total budget is kept at every price level, not only Budget (owner, 7 Dec: v4reg S06-mid "Fix as proposed")
      if (!arch && nd.budget && nd.budget.total > 0) fitBudget(nd, nd.budget.total, ownAll || new Set());
    }
    // a strategy the player picked holds its share of the deck (engine/strats.js stratFloor)
    if (fill && !nd.archRef) {
      const sk = stratFloor(nd, ownOnly, (seeds || []).map(c => (typeof c === 'string' ? c : c.n)));
      if (sk.length) nd.stratKeep = sk;
      else delete nd.stratKeep;
    }
    // V4 Phase 05 (UP.gCombo): Combos Wanted takes a complete winning combo before the hard rules are checked on the result
    const combo = arch && fill && typeof gcWanted === 'function' ? gcWanted(nd) : null;
    const overB = arch && fill && typeof gbEnforce === 'function' ? gbEnforce(nd) : []; // V4 Phase 05
    if (arch) {
      nd.archLast = archEnforce(nd); // hard rules checked on the finished deck; what was cut and any shortfall
      if (combo) nd.archLast.combo = combo;
      if (overB.length) nd.archLast.bracket = overB;
      if (want) nd.archLast.floor = archTypeFloor(nd, want);
      nd.archLast.budget = archBudget(nd, ownAll || new Set()); // the contract's budget, at every price level
    }
    // a generated deck starts healthy (owner, 7 Dec): Fix swaps until every health check passes
    if (fill && !nd.archRef && UP.hFill) yield* genHealthG(nd, seeds, ownAll || new Set(), combo);
    else if (fill && !nd.archRef && typeof healthFinish === 'function') {
      const ho = {own: ownAll || new Set(), keep: (seeds || []).map(c => (typeof c === 'string' ? c : c.n)).concat(combo ? combo.names : [], nd.stratKeep || [])}, // + the wanted combo's pieces (V4 Phase 05)
        hf = healthFinish(nd, ho),
        // then the checks practice games measure (being stuck on a colour, ways to win), a few swaps
        hg = healthFinish(nd, Object.assign({eval: true, max: 10}, ho));
      if (hf.length || hg.length || (hg.left || []).length) nd.healthFin = {swaps: hf.length + hg.length, left: hg.left || []};
      if (arch && hf.length + hg.length) nd.archLast.budget = archBudget(nd, ownAll || new Set()); // the report matches the deck as finished
      // the health finish's swaps are made for health, not score; a Mid or Budget deck is polished again around them
      if (fill !== 'apex' && hf.length + hg.length) {
        // the deck's total budget holds through it: the Architect contract's (strict or with its tolerance) or the deck's own
        const cb = arch && nd.contract && nd.contract.budget,
          cap = cb && cb.limit === 'total' && +cb.total > 0
            ? {cap: +cb.total * (1 + (cb.adherence === 'strict' ? 0 : cb.tolerance == null ? 0.1 : +cb.tolerance)), own: cb.measure === 'value' ? new Set() : ownAll || new Set()}
            : !arch && nd.budget && nd.budget.total > 0 ? {cap: nd.budget.total, own: ownAll || new Set()} : null;
        yield* polishDeckG(nd, 0, {health: true, cap: cap && {cap: cap.cap}, own: cap && cap.own});
        if (arch) nd.archLast.budget = archBudget(nd, ownAll || new Set()); // the report matches the deck as finished
      }
    }
    return {n, k};
  } finally {
    upgradePaths.own = own0;
    if (arch) ARCH_OWN = archOwn0;
  }
}
// The most a build may spend: {fit: the total the player set, cap: with its tolerance, own: the cards that cost nothing}, or null.
function genCap(nd, own) {
  const b = nd.contract && nd.contract.v === 2 && nd.contract.budget;
  if (b)
    return b.limit === 'total' && +b.total > 0
      ? {fit: +b.total, cap: +b.total * (1 + (b.adherence === 'strict' ? 0 : b.tolerance == null ? 0.1 : +b.tolerance)), own: b.measure === 'value' ? new Set() : own}
      : null;
  return nd.budget && nd.budget.total > 0 ? {fit: nd.budget.total, cap: nd.budget.total, own} : null;
}
// The last step of a build (UP.hFill, engine/healthfill.js): every job the plan or the budget left short is filled within the total,
// what is left of the total is spent without undoing that, and only a check that still fails may use the budget's tolerance.
function* genHealthG(nd, seeds, own, combo) {
  const arch = !!(nd.contract && nd.contract.v === 2 && typeof archBudget === 'function'),
    B = genCap(nd, own),
    ho = {own: B ? B.own : own, keep: (seeds || []).map(c => (typeof c === 'string' ? c : c.n)).concat(combo ? combo.names : []), cap: B ? B.fit : 0};
  let r = jobsFill(nd, ho),
    n = r.length;
  if (nd.tier !== 'apex' && n) yield* polishDeckG(nd, 0, {health: true, cap: B && {cap: B.fit}, own: B && B.own});
  if (arch) nd.archLast.budget = archBudget(nd, own); // spends what is left; its swaps keep the checks passing
  // a commander that eats the budget alone: the deck is over it already, so its jobs are filled with cards for cents (a tenth of the
  // total more, two tenths if that isn't enough), not left as ten spare lands
  const caps = !B ? [0] : deckCost(nd, B.own) > B.fit + 0.005 ? [B.fit, B.cap, deckCost(nd, B.own) + B.fit * 0.1, deckCost(nd, B.own) + B.fit * 0.2] : [B.fit, B.cap];
  for (const cap of caps) {
    r = jobsFill(nd, Object.assign({}, ho, {cap}));
    n += r.length;
    if (!r.left.length) break;
  }
  n += useFix(nd, Object.assign({}, ho, {cap: B ? B.fit : 0})).length;
  const cost = B ? deckCost(nd, B.own) : 0;
  if (B && nd.budget) nd.budget.cost = cost;
  if (arch && nd.archLast.budget) Object.assign(nd.archLast.budget, {cost, over: Math.max(0, Math.round((cost - nd.archLast.budget.cap) * 100) / 100)});
  if (n || r.left.length) nd.healthFin = {swaps: n, left: r.left};
  else delete nd.healthFin;
}
// A generated Budget deck with a total budget (owner, 20 Oct) fits it. Owned cards and basic lands cost nothing, and so does the
// commander when the player owns it. deckCost is what the player would still have to buy.
function deckCost(d, own) {
  own = own || new Set();
  let t = 0;
  const price = n => {
    if (!n || isBasic(n) || own.has(norm(n))) return 0;
    const c = find(n);
    return (c && c.p) || 0;
  };
  for (const e of d.cards) t += price(e.n) * (e.q || 1);
  if (!(d.budget && d.budget.cmdOwned)) t += price(d.commander) + price(d.partner);
  return Math.round(t * 100) / 100;
}
// While the deck costs more than the budget, one paid card gives way to the strongest card that does the same job for less
// (an owned card is free; nothing new costs $3 or more): of the eight priciest cards, the swap that loses the least strength per
// dollar saved. With no cheaper stand-in left, the priciest card gives way to a basic land (ten at most, so the deck is not
// gutted to reach an impossible total). The player's own seeds stay.
const BASIC_OF = {W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest'};
function fitBudget(d, total, own, steps) {
  own = own || new Set();
  const ctx = ctxOf(d),
    vm = new Map(),
    val = x => {
      if (!vm.has(x._k)) vm.set(x._k, baseScore(x, d, ctx).s);
      return vm.get(x._k);
    },
    cost = x => (own.has(x._n) ? 0 : x.p),
    used = new Set(d.cards.map(e => norm(e.n)).concat([norm(d.commander), norm(d.partner || '')])),
    dis = new Set((d.dismissed || []).map(norm)),
    pool = LIB.filter(
      x => !isBasic(x.n) && legalIn(x, d.format) && x.ci.every(k => ctx.ident.includes(k)) && mustOk(x, d) && !dis.has(x._n)
    );
  // the commander alone over the budget: nothing in the 99 can fix that, so the deck is left as built
  const cmdOnly = deckCost({cards: [], commander: d.commander, partner: d.partner, budget: d.budget}, own);
  let left = deckCost(d, own),
    guard = steps || 150,
    lands = 10;
  // each card's cheaper stand-ins, found once: [card, its price, its strength]
  const subs = new Map(),
    subsOf = c => {
      if (!subs.has(c._k)) {
        const same = sameJobAs(c, d, ctx);
        subs.set(
          c._k,
          pool
            .filter(y => {
              const py = cost(y);
              return py != null && py < c.p && (py === 0 || py < TIERS.budget.cap) && y._n !== c._n && same(y);
            })
            .map(y => [y, cost(y), val(y)])
        );
      }
      return subs.get(c._k);
    };
  // Deck Architect builds never give up Sol Ring, Arcane Signet or Command Tower to the budget (owner's rule, 6 Dec: "we
  // shouldnt be losing critical cards like sol ring ever"); the old Budget path is unchanged here
  const keepCore = !!(d.contract && d.contract.v === 2),
    keepReq = new Set(((keepCore && d.contract.required) || []).concat((d.stratKeep || []).filter(n => ((find(n) || {}).p || 0) <= total / 25)).map(norm)); // + a picked strategy's share (strats.js), unless a card alone eats the budget
  while (left > total && cmdOnly < total && guard-- > 0) {
    const paid = d.cards
      .filter(e => !e.l && !isBasic(e.n) && !own.has(norm(e.n)) && !(keepCore && (CORE.has(norm(e.n)) || keepReq.has(norm(e.n)))))
      .map(e => ({e, c: find(e.n)}))
      .filter(x => x.c && x.c.p > 0)
      .sort((a, b) => b.c.p - a.c.p)
      .slice(0, 8);
    if (!paid.length) break;
    let best = null;
    for (const x of paid) {
      const vx = val(x.c);
      for (const [y, py, vy] of subsOf(x.c)) {
        if (used.has(y._n)) continue;
        const loss = (vx - vy) / (x.c.p - py);
        if ((!best || loss < best.loss) && packHolds(d, x.e.n, y.n)) best = {x, y, loss};
      }
    }
    if (best) {
      cutCard(d, best.x.e.n, 1);
      addCard(d, best.y.n, 1);
      used.add(best.y._n);
    } else if (lands-- > 0) {
      cutCard(d, paid[0].e.n, 1);
      addCard(d, BASIC_OF[ctx.ident[0]] || 'Wastes', 1);
    } else break;
    left = deckCost(d, own);
  }
  d.budget = Object.assign({}, d.budget, {cost: left});
  return left;
}
// A slot's card at a price level: its own card for that level, else (Mid) the Apex card when it already fits, else a cheaper
// level's card (a Budget card is under $12 too; owner, 25 Oct: Mid had left such slots open).
function planPick(s, t) {
  if (t === 'apex') return s.a;
  if (t === 'mid') return s.m || (underCap((find(s.a) || {}).p, 'mid') ? s.a : s.b || s.a);
  return s.b || s.m || s.a;
}
function fillDeck(d) {
  const r = recommend(d, 0, true);
  r.adds.forEach(a => addCard(d, a.n, a.q));
  return r.adds.reduce((s, a) => s + a.q, 0);
}
// V4 (UP.stratOpt): a new deck's mechanics, with the commander's own engine leading (up to two options of strength 3+, read
// from its text on every face), then the themes given (read from its text, or its players' EDHREC themes once they load)
function leadAims(c, themes) {
  let a = (themes || []).slice(0, 3);
  if (c && UP.stratOpt && typeof strategyOptions === 'function') {
    const so = strategyOptions(c).filter(x => x.strength >= 3).slice(0, 2).map(x => x.key);
    if (so.length) {
      const twin = new Set(so.flatMap(k => [PLAN_TWIN[k.slice(5)], 'edh:' + k.slice(5), PLAN_TWIN[k.slice(5)] && 'edh:' + PLAN_TWIN[k.slice(5)]]).filter(Boolean));   // the same idea as a theme or an EDHREC theme
      a = so.concat(a.filter(k => !so.includes(k) && !twin.has(k))).slice(0, 3);
    }
  }
  return a;
}
function setCommander(d, name) {
  const c = find(name),
    old = d.commander,
    fromDeck = !!entryOf(d, name),
    next = c ? c.n : name;
  if (old && keyOf(old) !== keyOf(next) && fromDeck) addCard(d, old, 1);
  d.commander = next;
  cutCard(d, next, 1);
  if (d.partner) {
    const p = find(d.partner);
    if (!p || !c || !canPair(c, p)) delete d.partner;
  }
  if (c && !d.aimLocked) {
    const st = detectStrategy(c, d);
    d.tribe = st.tribe || d.tribe || '';
    // mechanics already set (by the player or a copied build) stay; filled here they are automatic (EDHREC themes replace them)
    if (!d.aims.length) {
      d.aims = leadAims(c, st.themes.slice(0, 3));
      if (UP.stratOpt && d.aimAuto !== false) d.aimAuto = true;
    }
    d.colors = c.ci.slice();
  }
}
// ----- independent deck validator -----
// Checks a deck against the Commander construction rules and the app's own rules. It shares nothing with the
// recommendation scoring: a high score can never make an invalid deck pass. Returns [{key, card, note}].
function validateDeck(d) {
  const v = [],
    push = (key, card, note) => v.push({key, card: card || '', note: note || ''});
  if (d.format !== 'commander') {
    return v;
  }
  const cmd = find(d.commander),
    par = d.partner ? find(d.partner) : null;
  if (!d.commander) push('commander_missing');
  else if (!cmd) push('unresolved_identity', d.commander);
  else {
    if (!cmd.cmd) push('format_not_legal', cmd.n);
    if (!canLead(cmd)) push('commander_ineligible', cmd.n);
  }
  if (d.partner) {
    if (!par) push('unresolved_identity', d.partner);
    else if (!cmd || !canPair(cmd, par)) push('commander_pair_invalid', par.n);
  }
  const ident = new Set((cmd ? cmd.ci : []).concat(par ? par.ci : [])),
    BT = {Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G'};
  let total = (d.commander ? 1 : 0) + (d.partner ? 1 : 0);
  const seen = new Map();
  for (const e of d.cards) {
    total += e.q;
    const c = find(e.n);
    if (!c) {
      push('unresolved_identity', e.n);
      continue;
    }
    if (!c.cmd) push('format_not_legal', c.n);
    if (!c.ci.every(x => ident.has(x))) push('off_color_identity', c.n);
    (frontType(c).split('—')[1] || '')
      .trim()
      .split(/\s+/)
      .forEach(t => {
        if (BT[t] && !ident.has(BT[t])) push('land_type_color_invalid', c.n, t);
      });
    seen.set(c._k, (seen.get(c._k) || 0) + e.q);
    if (seen.get(c._k) > copyLimit(d, c)) push('singleton_conflict', c.n);
  }
  [cmd, par].forEach(c => {
    if (c && seen.has(c._k)) push('singleton_conflict', c.n, 'also in the deck');
  });
  if (total !== 100) push('wrong_deck_size', '', total + ' cards');
  return v;
}
// A package of swaps applied to a copy of the deck: every cut must be in the deck, no addition may already be there (under
// any name or printing), held picks must be the ones the player holds, and the result must still be a valid deck.
function validatePackage(d, pairs) {
  const v = [],
    copy = JSON.parse(JSON.stringify(d));
  for (const p of pairs) {
    if (!entryOf(copy, p.cut)) {
      v.push({key: 'cut_absent', card: p.cut});
      continue;
    }
    if (entryOf(copy, p.add) && !isBasic(p.add)) v.push({key: 'installed_addition', card: p.add});
    cutCard(copy, p.cut, p.q || 1);
    addCard(copy, p.add, p.q || 1);
  }
  // Only active holds count, the same ones upgradePaths keeps: a hold whose card was excluded, installed, or whose cut card
  // has left the deck is not active (allowing an excluded card again brings its hold back).
  const dis = new Set((d.dismissed || []).map(keyOf));
  for (const k in d.recP || {}) {
    const r = d.recP[k];
    if (!r || !r.pair || dis.has(keyOf(r.pair.add)) || entryOf(d, r.pair.add) || !entryOf(d, r.pair.cut)) continue;
    const P = pairs.find(p => keyOf(p.cut) === keyOf(r.pair.cut));
    if (P && keyOf(P.add) !== keyOf(r.pair.add) && P.t === r.t) v.push({key: 'held_pick_changed', card: r.pair.add});
  }
  const before = new Set(validateDeck(d).map(x => x.key + '|' + x.card));
  validateDeck(copy).forEach(x => {
    if (!before.has(x.key + '|' + x.card)) v.push(x);
  });
  return v;
}
function searchCards(q, f, limit) {
  const nq = norm(q || ''),
    lq = (q || '').toLowerCase().trim(),
    res = [];
  for (const c of LIB) {
    let rank = 3;
    if (nq) {
      if (c._n.startsWith(nq)) rank = 0;
      else if (c._n.includes(nq)) rank = 1;
      else if (lq.length >= 3 && ((c.o || '').toLowerCase().includes(lq) || (c.t || '').toLowerCase().includes(lq))) rank = 2;
      else continue;
    }
    if (f) {
      if (f.fmt && !legalIn(c, f.fmt)) continue;
      if (f.color && (f.color === 'C' ? c.ci.length : !c.ci.includes(f.color))) continue;
      if (f.within && !c.ci.every(x => f.within.includes(x))) continue;
      if (f.type && !new RegExp('\\b' + f.type + '\\b').test(c.t)) continue;
      if (f.legend && !canLead(c)) continue; // anything that may be a commander: legendary creatures, "can be your commander" cards, legendary vehicles with power
      if (f.max && !(c.p != null && c.p <= f.max)) continue;
      if (f.theme && !(matchAim(c, f.theme, f.tribe) >= 0.7)) continue;
    }
    res.push([rank, c]);
  }
  // a printed name (a reskin: "Miku, Song of the People", "Spock, Completely Logical") finds its real card, said under that name
  const alt = new Map();
  if (nq && typeof ALT_NAMES !== 'undefined') {
    if (!searchCards.alt) searchCards.alt = Object.keys(ALT_NAMES).map(a => [norm(a), a, find(ALT_NAMES[a])]).filter(x => x[0] && x[2]);
    const have = new Map(res.map(x => [x[1], x]));
    for (const [k, a, c] of searchCards.alt) {
      const r = k.startsWith(nq) ? 0 : k.includes(nq) ? 1 : -1;
      if (r < 0 || ALT_CLASH.includes(a)) continue;
      const was = have.get(c);
      if (was) { if (r < was[0]) was[0] = r; if (r <= 1 && !alt.has(c._k)) alt.set(c._k, a); continue; }
      if (f && ((f.fmt && !legalIn(c, f.fmt)) || (f.color && (f.color === 'C' ? c.ci.length : !c.ci.includes(f.color))) || (f.within && !c.ci.every(x => f.within.includes(x))) || (f.type && !new RegExp('\\b' + f.type + '\\b').test(c.t)) || (f.legend && !canLead(c)) || (f.max && !(c.p != null && c.p <= f.max)) || (f.theme && !(matchAim(c, f.theme, f.tribe) >= 0.7)))) continue;
      const row = [r, c];
      res.push(row);
      have.set(c, row);
      alt.set(c._k, a);
    }
  }
  res.sort((a, b) => a[0] - b[0] || (a[1].r || 1e6) - (b[1].r || 1e6) || a[1].n.localeCompare(b[1].n));
  return {total: res.length, cards: res.slice(0, limit || 60).map(x => x[1]), alt};
}
