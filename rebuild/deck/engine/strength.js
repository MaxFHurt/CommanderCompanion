// Card strength and deck power by it (roadmap 6.1, "smarter deck score"; owner, 8 Nov).
//
// A card's strength is how often decks that could play it do, across every commander and bracket on EDHREC, weighted toward
// the strong brackets (the card-data job writes it: strength.json). Two ratings per card: with cEDH decks (picks for Apex) and
// without (picks for Budget and Mid). A commander's own optimized and cEDH decks can raise a card for that commander (plan
// cards they keep), never lower it; a card in the commander's precon counts only by how much more than precon owners keep it.
// Cards first printed in the last two months with no rating yet are new, not weak: their strength is the engine's own
// reading of them until play data arrives.
//
// A card's value for a deck: ((1 - fit weight) * strength + fit weight * fit)^curve, fit being the commander's EDHREC synergy.
// Deck power: 0 = replacement level (the deck's lands and median playable spells), 100 = this deck's Apex build, both on the
// same values. The Apex, Mid and Budget builds start from the deck, keep its core (on-plan cards its stronger decks keep), and
// swap its weakest slot for the strongest card allowed (no price cap / $12 / $3) while that gains, never dropping a job below
// what the deck covers.
let STRENGTH = {cards: null, date: '', cmd: new Map()};
// commanders are keyed by their EDHREC page name ("T'Challa, the Black Panther" -> tchalla-the-black-panther)
function strSlug(n) {
  return String(n || '')
    .split(' // ')[0]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}
function useStrength(blob) {
  if (!blob || !blob.cards) return;
  STRENGTH.cards = new Map(Object.entries(blob.cards).map(([n, v]) => [norm(n), v]));
  STRENGTH.date = blob.date || '';
  if (blob.cmd) for (const [n, v] of Object.entries(blob.cmd)) STRENGTH.cmd.set(n, v);
  STR_C.clear();
}
function useStrengthCmd(slug, data) {
  if (slug && data) STRENGTH.cmd.set(slug, data);
  STR_C.clear();
}
function strengthOn(d) {
  return !!(STRENGTH.cards && d && d.format === 'commander' && find(d.commander));
}
const STR_C = new Map(); // per deck settings: the strengths worked out once
function strMonths(a, b) {
  const [ya, ma] = String(a).split('-').map(Number),
    [yb, mb] = String(b).split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}
function strIsNew(c) {
  return !!(c && c.nw && STRENGTH.date && !STRENGTH.cards.has(c._n) && strMonths(c.nw, STRENGTH.date.slice(0, 7)) <= 2);
}
function strCtx(d) {
  const E0 = typeof EDH !== 'undefined' ? EDH : null,
    k = d.commander + '|' + (d.partner || '') + '|' + STRENGTH.date + '|' + STRENGTH.cmd.size + '|' + (E0 ? E0.key + ':' + (E0.map ? E0.map.size : 0) : '');
  let X = STR_C.get(k);
  if (X) return X;
  const C = STRENGTH.cmd.get(strSlug(d.commander)) || {},
    pre = EDH && EDH.pre && EDH.pre.list ? new Set(EDH.pre.list.map(norm)) : new Set(d.cards.map(e => norm(e.n)));
  // precon bias per bracket: the 5th-percentile keep rate of the precon's cards is the share of unmodified precons
  const U = {};
  for (const b of ['o', 'c']) {
    const x = C[b];
    if (!x) continue;
    const v = [...pre].map(n => (x[1][n] || 0) / 100).filter(p => p > 0).sort((a, b) => a - b);
    U[b] = v.length >= 20 ? Math.min(0.6, v[Math.floor(v.length * 0.05)]) : 0;
  }
  const local = new Map(),
    keep = new Map();
  for (const b of ['o', 'c']) {
    const x = C[b];
    if (!x) continue;
    for (const [n0, p0] of Object.entries(x[1])) {
      const n = norm(n0);
      let p = p0 / 100;
      if (pre.has(n) && U[b]) p = Math.max(0, p - U[b]) / (1 - U[b]);
      const o = local.get(n) || {num: 0};
      o.num += x[0] * p;
      local.set(n, o);
    }
  }
  const den = 20 + ['o', 'c'].reduce((a, b) => a + ((C[b] && C[b][0]) || 0), 0);
  for (const [b, w] of [['u', 1], ['o', 2]]) {
    const x = C[b];
    if (!x) continue;
    for (const [n0, p] of Object.entries(x[1])) {
      const n = norm(n0),
        o = keep.get(n) || 0;
      keep.set(n, o + w * x[0] * (p / 100));
    }
  }
  const kw = [['u', 1], ['o', 2]].reduce((a, [b, w]) => a + w * ((C[b] && C[b][0]) || 0), 0);
  const E = ctxOf(d).edh;
  X = {local, den, keep: n => (kw ? (keep.get(norm(n)) || 0) / kw : 0), E, vals: new Map()};
  STR_C.set(k, X);
  return X;
}
// strength 0..1 of a card for this deck; casual: the rating without cEDH decks (Budget and Mid picks)
function cardStrength(c, d, casual) {
  if (!c) return 0;
  const v = STRENGTH.cards.get(c._n),
    X = strCtx(d),
    g = v ? v[casual ? 1 : 0] / 100 : strIsNew(c) ? Math.min(0.5, baseScore(c, d, ctxOf(d)).s / 60) : 0,
    l = X.local.get(c._n);
  return Math.min(1, Math.max(g, l ? (0.8 * l.num) / X.den : 0));
}
// fit with the commander's plan: EDHREC synergy on its page, or with the deck's chosen themes (their EDHREC theme pages; the
// first theme counts most, so reordering them steers the picks)
const STR_AIM_W = [1, 0.8, 0.6, 0.5, 0.4];
// how much the deck's themes count: UP.strAim for the commander's own (automatic) themes, UP.strAimSet once the player has
// chosen or reordered them (they asked for those themes to steer the picks)
function strAimW(d) {
  return d.aimAuto === false ? UP.strAimSet : UP.strAim;
}
// how many of the deck's theme pages are loaded (they arrive after the commander's page)
function strTm(d) {
  const E = strCtx(d).E;
  return E && E.tmap ? (d.aims || []).filter(a => aimPage(a, E)).length : 0;
}
// UP.colFit: a card that grows with the number of colours among your permanents (Conqueror's Flail) or basic land types (domain)
// is at full size in a deck of four or five colours, whose commander alone brings them all, and small elsewhere, so how often all
// decks play it says little about it here
const COLOUR_SCALE = /\bfor each color among\b|\bnumber of colors among\b|\bfor each basic land type among\b|\bnumber of basic land types among\b|\bdomain\b/i;
function colourFit(c, d) {
  if (!UP.colFit) return 0;
  if (c._cscl === undefined) c._cscl = COLOUR_SCALE.test(c.o || '');
  const n = c._cscl ? ctxOf(d).ident.length : 0;
  return n >= 5 ? UP.colFit : n === 4 ? 0.8 * UP.colFit : 0;
}
// UP.payFit: a card that triggers on the very thing the commander does (All Will Be One for a commander that puts +1/+1 counters
// on its team) pays the commander off every time, however few players own it. Card draw is left out: every deck draws.
function paysCmd(c, d) {
  const cmd = find(d.commander);
  if (!cmd || !c || c.n === cmd.n || tags(c).land) return false;
  const w = ixOf(c).wants;
  return w.size > 0 && [...ixOf(cmd).gives].some(k => k !== 'draw' && w.has(k));
}
const payFit = (c, d) => (UP.payFit && paysCmd(c, d) ? UP.payFit : 0);
// Does a card serve this deck's plan (owner, 24 Dec: "The card I'm suggesting as upgrades should fit the decks plan")? It does one
// of the deck's mechanics or the commander's own strategy, fits by this commander's play data, or fills one of its game-plan chains.
function onPlan(c, d) {
  const cx = ctxOf(d);
  return (
    strFit(c, d) >= UP.planFit ||
    paysCmd(c, d) ||
    swapFit(c, d) >= 0.5 ||
    (!!d.goal && cgFit(c, d) >= 0.5 * UP.cmdGoal) ||
    (d.aims || []).some(a => matchAim(c, a, cx.tribe || d.tribe) >= 0.7) ||
    cx.cmdThemes.some(a => matchAim(c, a, cx.cmdTribe) >= 1) ||
    askedFor(c, d)
  );
}
// what the player asked for on the Build panel is part of the plan too: a card type set to More, a creature type or keyword, a
// signature card
function askedFor(c, d) {
  const L = leanOf(d);
  return (
    (d.types || []).some(t => hasCType(c, t)) ||
    (d.keys || []).some(k => hasKey(c, k)) ||
    (!!L && (typeLeanOf(c, d) > 0 || (L.sig || []).includes(c.n)))
  );
}
// onPlan, each card read once per deck plan
function onPlanFn(d) {
  const V = strCtx(d).plan || (strCtx(d).plan = new Map()),
    key = (d.aims || []).join(',') + '|' + (d.tribe || '') + '|' + strTm(d) + '|' + strAimW(d) + '|' + (d.types || []).join(',') + '|' + (d.keys || []).join(',') + '|' + leanKey(d) + '|';
  return c => {
    let v = V.get(key + c._n);
    if (v === undefined) V.set(key + c._n, (v = onPlan(c, d)));
    return v;
  };
}
// The cards a fix may ask the player to give up (28 Dec: a land fix took out Spider-Verse and Along the Crooked Way, a Chaos card and
// a Reanimator card, both picked plans). A card that serves the plan, or feeds it (aimFeed), leaves only as planSwapOk lets it; for a
// land it stays. offPlanFirst: a list weakest first, with the cards that serve no plan ahead of those that do.
const planGuard = d => !!(UP.planUp && d.format === 'commander' && find(d.commander) && strengthOn(d));
const planCard = (c, d) => onPlanFn(d)(c) || (d.aims || []).some(a => aimFeed(c, a));
function keepsPlan(cut, add, d) {
  if (!planGuard(d) || !planCard(cut, d)) return true;
  return !tags(add).land && planCard(add, d);
}
function offPlanFirst(L, d) {
  if (!planGuard(d)) return L;
  const on = new Map(L.map(x => [x, planCard(x.c, d)]));
  return L.filter(x => !on.get(x)).concat(L.filter(x => on.get(x)));
}
// May this card take that card's place (UP.planUp)? A plan card leaves only for another plan card. An off-plan slot takes a plan
// card, or a card doing the same job (ramp, draw, removal, wipe) that this commander's players really run. The format's core
// staples (Sol Ring, Arcane Signet) always may come in. It holds at every Stay on theme stop (owner, 28 Dec: "must alway remain on
// plan"): that slider says how strongly themes are favoured, not whether a card may leave the plan.
function planSwapOk(cut, add, d) {
  if (!UP.planUp || !upSetOf(d) || CORE.has(add._n) || tags(add).land) return true;
  const on = onPlanFn(d);
  if (on(add)) return true;
  // a new Apex deck still takes the format's strongest staples (the best tutors, free interaction) over its weakest plan cards
  if (d.__fin && cardStrength(add, d) >= UP.stapleKeep) return true;
  const job = r => tags(add).roles.has(r);
  // a spare land gives its slot to a plan card, or to a job card this commander's players really run
  if (tags(cut).land) return STR_ROLES.some(job) && strInc(add, d) >= UP.planInc;
  if (on(cut)) return false;
  // a card for a job the deck is short of may take the slot of a job it has too much of: that mends the deck (owner, 31 Dec)
  if (UP.worst && !d.__fin && !d.__ref && strInc(add, d) >= UP.planInc) {
    const A = analyze(d),
      L = STR_ROLES.filter(r => tags(cut).roles.has(r));
    if (L.length && L.every(r => jobTooMany(d, A, r)) && STR_ROLES.some(r => job(r) && jobShort(A, r))) return true;
  }
  return STR_ROLES.some(r => job(r) && tags(cut).roles.has(r)) && strInc(add, d) >= UP.planInc;
}
// A card the app swapped in stays: it is not offered as a cut while it still serves the plan (owner, 24 Dec: "at some point there
// has to be a best version of a deck"). Undo on its row brings the old card back. Nor is a card that triggers on what the commander
// does and that its players run (UP.payKeep): it is the deck's engine; nor one of the format's strongest staples (UP.stapleKeep; owner,
// 6 Dec: critical staples are never lost).
function strKept(d) {
  if (!UP.planUp || !upSetOf(d)) return [];
  return d.cards
    .map(e => [e, find(e.n)])
    .filter(([e, c]) => c && ((e.hist && e.hist.length && onPlan(c, d)) || (UP.payKeep && paysCmd(c, d) && strInc(c, d) >= UP.planInc) || (UP.stapleKeep && !tags(c).land && cardStrength(c, d) >= UP.stapleKeep)))
    .map(x => x[1].n);
}
// the least power a swap has to add to be offered; below it the deck is as good as optimized
function upMinOf(d) {
  return upSetOf(d) ? Math.max(SCORE_MIN, UP.upMin) : UP.oneMin != null ? UP.oneMin : SCORE_MIN;
}
// Why a card is suggested, or may go, in the player's terms: the plan it serves or the job it does, and how many of this
// commander's players run it
const cutSay = L => L.join(', ').replace(/^./, x => x.toUpperCase());
function planWhy(n, d, cut, runsOnly) {
  const c = find(n);
  if (!c) return [];
  const cx = ctxOf(d),
    name = cx.cmd ? cx.cmd.n.split(' // ')[0].split(',')[0] : 'this commander',
    aims = (d.aims || []).filter(a => matchAim(c, a, cx.tribe || d.tribe) >= 0.7).slice(0, 2).map(a => aimLabel(a, cx.tribe)),
    job = STR_ROLES.filter(r => tags(c).roles.has(r)).map(r => JOB_WORD[r]),
    E = strCtx(d).E,
    x = E && E.map && edhOf(E.map, c),
    runs = x ? 'in ' + Math.max(1, Math.round(100 * x.inc)) + '% of ' + name + ' decks' : '',
    fits = aims.length ? 'Fits your plan: ' + aims.join(', ') : onPlan(c, d) ? 'Fits ' + name + '’s plan' : job.length ? 'Does a job the deck needs: ' + job[0] : '';
  if (runsOnly) return runs ? [runs] : [];
  if (cut) return [(onPlan(c, d) ? 'On plan, but its replacement does more for it' : 'Doesn’t serve the deck’s plan') + (runs ? '; ' + runs : '')];
  return [[fits, runs].filter(Boolean).join(' · ') || (strIsNew(c) ? 'New card: too new for play data; read by what it does' : 'A strong card for these colors')];
}
function strFit(c, d, lean) {
  const E = strCtx(d).E,
    x = E && E.map && edhOf(E.map, c),
    // UP.strPre (owner, 24 Dec: "it tells me these two cards are bad for my deck. They are not"): a precon card's synergy is high
    // because the precon ships with it, so the share of untouched precons comes off it, as the deck score's synergy already does
    // (score.js incOf); without this every precon card read as a perfect fit and the cards players add on purpose did not
    PD = UP.strPre && E ? preDeflate(E) : null,
    off = PD && PD.preK.has(c._k) ? UP.strPre * PD.u : 0,
    f0 = Math.max(x ? Math.max(0, Math.min(1, 3 * (x.syn - off))) : 0, colourFit(c, d), payFit(c, d), swapFit(c, d), cgFit(c, d));
  const w = strAimW(d);
  if (!w || !(d.aims || []).length) return f0;
  let f = f0;
  (d.aims || []).forEach((a, i) => {
    const m = E && aimPage(a, E),
      y = m && edhOf(m, c);
    const lw = lean ? aimLeanMul(d, a) : 1; // aiming filters (UP.aimLean): the player's lean on this mechanic
    if (y) f = Math.max(f, Math.min(1, lw * w * aimAt(STR_AIM_W, i) * Math.max(0, Math.min(1, 3 * (y.syn - off)))));
    // a mechanic the card does (or a theme whose page isn't loaded) counts too, a little less
    else if (matchAim(c, a, d.tribe) >= 0.7) f = Math.max(f, Math.min(1, lw * w * aimAt(STR_AIM_W, i) * 0.5));
  });
  return f;
}
function strInc(c, d) {
  const E = strCtx(d).E,
    x = E && E.map && edhOf(E.map, c);
  const D = preDeflate(E),
    // UP.incAim (24 Dec): players of this commander who build the deck's own themes count as well as all of its players
    tm = UP.incAim && E && E.tmap ? (d.aims || []).slice(0, 3).map(a => aimPage(a, E)).filter(Boolean) : [],
    raw = Math.max(x ? x.inc : 0, ...tm.map(m => (edhOf(m, c) || {inc: 0}).inc));
  if (!raw) return 0;
  // UP.addUp: a precon card is run because it came in the box, any other card because a player went and got it, so with a precon
  // an added card's play rate says more than the same rate on a kept one
  return Math.max(0, Math.min(1, D.inc(c, raw) * (D.u && !D.preK.has(c._k) ? UP.addUp || 1 : 1)));
}
// Roadmap 6.1 (smarter deck score), read from the card's text and the practice games' reading, no card lists:
// strSpeed: how much mana a card gives over the first four turns, against playing a land (-1..1): Sol Ring, Mana Vault, the
// Moxen and Ancient Tomb high; a two-mana Signet a little; a three-mana rock, Cultivate and lands that enter tapped below zero.
function strSpeed(c) {
  if (c._spd !== undefined) return c._spd;
  const o = (c.o || '').split(' // ')[0],
    t = frontType(c),
    land = tags(c).land;
  let g = 0;
  if (land) {
    // a land: more than one mana a turn (Ancient Tomb), or entering tapped (a turn without its mana)
    const m = /\{T\}(?:, Pay \d+ life)?: Add ((?:\{[WUBRGC]\})+)(?:\.| or )/i.exec(o),
      n = m && !/ or /.test(m[0]) ? (m[1].match(/\{/g) || []).length : 1;
    g = (Math.max(1, n) - 1) * 4 - (landSpeed(c) === 'tapped' ? 1 : 0);
  } else {
    const x = simCard(c),
      cmc = c.cmc || 0;
    let mana = x.mana || 0;
    // the reading misses some sources it cannot follow (Chrome Mox's imprint): the text's own tap ability counts as one mana
    if (!mana && /^\{T\}: Add /im.test(o) && !/sacrifice ~|sacrifice this/i.test(o) && /Artifact|Creature/.test(t)) mana = 1;
    if (mana) {
      const s = Math.max(1, Math.ceil(cmc)) + (x.sick || x.tappedRock ? 1 : 0),
        uses = /doesn['’]t untap during your untap step/i.test(o) ? Math.min(2, 5 - s) : 5 - s;
      g = mana * Math.max(0, uses) - cmc;
    } else if (x.ramp) {
      const tp = /onto the battlefield tapped|put (it|them|that card|those cards) onto the battlefield tapped/i.test(o) ? 1 : 0,
        s = Math.max(1, Math.ceil(cmc)) + tp;
      g = x.ramp * Math.max(0, 5 - s) - cmc;
    } else if (/^(Instant|Sorcery)/.test(t) || /\{T\}, Sacrifice|Sacrifice ~|Sacrifice this/i.test(o)) {
      // a one-shot: Dark Ritual, Lotus Petal
      const m = /Add ((?:\{[WUBRGC]\})+|one mana)/i.exec(o);
      if (m && tags(c).roles.has('ramp')) g = (m[1].match(/\{/g) || [1]).length - cmc;
    }
  }
  return (c._spd = Math.max(-1, Math.min(1, g / 6)));
}
// strTempo: what one answer costs (-1..1): free (an alternative cost, phyrexian or no mana) 1, one mana 0.5, two 0, three -0.5;
// instants and sorceries that remove or counter only; a counter the opponent can pay through counts half a step lower.
function strTempo(c) {
  if (c._tmp !== undefined) return c._tmp;
  const r = tags(c).roles,
    o = (c.o || '').split(' // ')[0];
  let v = 0;
  if (/^(Instant|Sorcery)/.test(frontType(c)) && (r.has('removal') || r.has('counter'))) {
    const pips = (c.m || '').match(/\{[^}]+\}/g) || [],
      eff = /rather than pay this spell['’]s mana cost|without paying (its|this spell['’]s) mana cost|If it['’]s not your turn, you may/i.test(o)
        ? 0
        : pips.reduce((a, p) => a + (/\/P\}/.test(p) ? 0 : /^\{\d+\}$/.test(p) ? +p.slice(1, -1) : /^\{X\}$/.test(p) ? 0 : 1), 0);
    v = (2 - eff) / 2 - (r.has('counter') && /unless its controller pays/i.test(o) ? 0.5 : 0);
  }
  return (c._tmp = Math.max(-1, Math.min(1, v)));
}
// Upgrade settings (owner, 12 Dec: "we should have sliders for this stuff"; upgrades are "a failed system"): a deck the player
// opened on the deck page carries d.upSet {pop, theme, max, spend}, set with the sliders at the top of its Upgrades tab. pop 0-4: how much the
// picks follow what this commander's players already run (0 = card strength alone, 4 = the old 70% blend); theme 0-4: how
// much fit with the commander's themes counts (4 also keeps every pick on theme, d.stick); max: the most one new card may
// cost (null = any price; never the deck's own cost or price level). A deck without upSet (the generator's new decks) keeps
// the UP values.
const UPSET_POP = [0, 0.2, 0.4, 0.55, 0.7],
  UPSET_INC = [0, 0.15, 0.3, 0.45, 0.55],
  // Stay on theme's five notches (1.0.4): Lean on theme (1, the default) weighs fit as the 1.0.3 default did, so a deck nobody
  // touched builds as before; 2-4 also lock cards to the theme (library.js themeLockOf)
  UPSET_FIT = [0.05, 0.35, 0.4, 0.5, 0.65],
  UPSET_DEF = {pop: 0, theme: 1, max: null, spend: null, v: 2};
function upSetOf(d) {
  const u = d && d.upSet;
  if (!u) return null;
  const n = (v, def) => (v == null || !isFinite(+v) ? def : Math.max(0, Math.min(4, Math.round(+v))));
  // settings saved by 1.0.3 (no v) used the old five steps, Ignore … On-theme only: Ignore stays Best overall, On-theme only stays
  // On theme, the steps between read as Lean on theme
  const th = u.v ? n(u.theme, UPSET_DEF.theme) : u.theme == null ? UPSET_DEF.theme : +u.theme <= 0 ? 0 : +u.theme >= 4 ? 4 : 1;
  return {pop: UP.upPop, theme: th, max: u.max != null && +u.max > 0 ? +u.max : null, spend: u.spend != null && +u.spend >= 0 ? +u.spend : null};
}
// the fixed Apex measure (owner, 12 Dec: "The Apex build should always be the Apex build, no matter what the player chooses"):
// card strength with fit to the commander's plan, never the deck's own settings or price level
const STR_REF_W = () => ({fit: UP.strFit, pop: UP.refPop, inc: UP.strInc});
function strW(d) {
  if (d && (d.__ref || d.__fin)) return STR_REF_W();
  const u = upSetOf(d);
  return u ? {fit: UPSET_FIT[u.theme], pop: UPSET_POP[u.pop], inc: UPSET_INC[u.pop]} : {fit: UP.strFit, pop: UP.strPopW, inc: UP.strInc};
}
// a new card's price within the deck's upgrade settings (cards the player owns cost nothing)
function upMaxOk(d, c) {
  const u = upSetOf(d);
  return !u || u.max == null || !c || (c.p != null && c.p <= u.max) || (typeof ownSet === 'function' && ownSet(d).has(c._n));
}
function strValue(c, d, casual, raw, sc) {
  if (!c || isBasic(c.n)) return 0;
  const V = strCtx(d).vals,
    W = sc && upSetOf(d) ? STR_REF_W() : strW(d), // the score's reading never follows the deck's own settings
    k = c._n + (casual ? '|c' : '') + '|' + W.fit + '|' + UP.strExp + '|' + UP.strLand + '|' + W.inc + '|' + W.pop + '|' + strAimW(d) + '|' + (strAimW(d) ? (d.aims || []).join(',') + ':' + strTm(d) : '') + (!casual && (sc || UP.sPick) && (UP.sPow || UP.sSpd || UP.sInt) ? '|' + UP.sPow + ':' + UP.sSpd + ':' + UP.sInt : '') + (!sc && leanOf(d) ? '|L' + leanKey(d) : '') + (d.goal ? '|G' + cgKey(d) : '');
  let v = V.get(k);
  if (v === undefined) {
    const w = W.fit;
    // Budget and Mid picks also weigh what this commander's players run (EDHREC play rate, precon bias removed): players
    // upgrading at those prices add the commander's popular cards, not what strong decks of every commander play
    // UP.strPopW (owner, 21 Nov: the 50/50 blend): the card's strength is blended with what this commander's players run
    // (EDHREC play rate, precon bias removed); 0 = strength alone (option A). Only the strength part is blended: fit with the
    // deck's themes keeps its weight, so the chosen themes still steer the picks. The sweep (tools/tests/suite/apex*.js) kept
    // the strength builds' gain (generated Apex power 100) while upgrade picks stayed close to what players add.
    const pw = W.pop || 0,
      inc = (casual && W.inc) || pw ? strInc(c, d) : 0,
      S0 = cardStrength(c, d, casual),
      S1 = pw ? (1 - pw) * S0 + pw * inc : S0,
      fit = strFit(c, d, !sc),
      b2 = casual && W.inc ? (1 - w - W.inc) * S1 + w * fit + W.inc * inc : (1 - w) * S1 + w * fit;
    // Roadmap 6.1, the strongest version of the deck (not Budget and Mid picks): UP.sPow, a card much more powerful than its play
    // rate here says is not buried by it (owner: "cards that fit the deck better should be the clear winner unless the other card is
    // meaningfully more powerful"): its value is at least sPow x its strength; UP.sSpd, mana speed (strSpeed); UP.sInt, the cost of
    // an answer (strTempo). 0 = the values before.
    // sc: the score's reading of the deck (strMean, strTopSpell, the score's synergy) only; the picks (strength builds, the finish,
    // upgrade rows) do not read them (sweep 22 Nov: sPow in the picks dropped the upgrade benchmark 0.167 -> 0.076)
    let b3 = b2;
    if (!casual && sc && (UP.sPow || UP.sSpd || UP.sInt)) {
      if (UP.sPow) b3 = Math.max(b3, UP.sPow * S0);
      if (UP.sSpd) b3 += UP.sSpd * strSpeed(c);
      if (UP.sInt) b3 += UP.sInt * strTempo(c);
      b3 = Math.max(0, b3);
    }
    v = Math.pow(b3, UP.strExp) * (tags(c).land ? UP.strLand : 1);
    if (d.goal && cgBad(c, d)) v *= 0.3; // works against the confirmed goal (engine/cmdgoal.js)
    if (!sc && leanOf(d)) {
      v *= leanStrMul(c, d); // aiming filters steer the picks only; the score's reading is unchanged
      if (leanSig(d, c)) v = Math.max(v, 1); // a signature card rates as the strongest card, even one strong decks never play
    }
    V.set(k, v);
  }
  // UP.chain (roadmap 6b batch D): a spell that fills the thin side of one of the deck's game-plan chains (plans.js
  // chainBonus) adds UP.chain to its blend, as fit does; joining a full side adds nothing. raw: the value without it (the
  // deck score's synergy part, which batch E covers)
  if (UP.chain && !raw && !tags(c).land) {
    const f = chainBonus(d, c);
    if (f) v = Math.pow(Math.pow(v, 1 / UP.strExp) + UP.chain * f, UP.strExp);
  }
  return v;
}
// the deck's core: on-plan cards (not general staples, not ramp) that at least half of this commander's upgraded and
// optimized decks keep; at most 12
function deckCore(d) {
  const X = strCtx(d);
  return new Set(
    d.cards
      .map(e => find(e.n))
      .filter(c => c && !tags(c).land && c.n !== d.commander && c.n !== d.partner && !tags(c).roles.has('ramp'))
      .filter(c => ((STRENGTH.cards.get(c._n) || [0])[0] || 0) < 50 && strFit(c, d) >= 0.3 && X.keep(c.n) >= 0.5)
      .sort((a, b) => X.keep(b.n) - X.keep(a.n))
      .slice(0, 12)
      .map(c => c.n)
  );
}
// ===== The worst card in a deck (owner, 31 Dec: "Upgrades shouldn't replace the lowest powered card. It should replace the worst card
// with power, gameplan, and health considered") =====
// Every spell gets a worth (low goes first): 45% power, 40% plan, 15% health.
//   power   where its strength value stands among the deck's spells
//   plan    does the main plan's work, pays the commander off, or holds a combo or game-plan chain together 1; serves a picked plan 0.75;
//           else up to 0.4 by how well it fits the commander
//   health  does a job Health says the deck needs 1, a spare one 0.6, no job 0.4, one there is too much of 0.1; less for an expensive
//           card in a deck whose curve is too high. A card the practice games never use, or that works against the plan, drops further
// Health leads only when it mends something (owner, 31 Dec: "change priority based on if it fixes a health issue or just slightly makes
// it better ... a slight health gain shouldn't outweigh a good ramp spell replacing a poor one"). fix names the jobs Health calls a
// problem of too many that taking this card out helps: the worst such cards off the plan, as many as are over. cutFixes says whether a
// swap mends it; those go before every other card. A job a card or two over is not a problem, and moves only the 15%.
// play: read the practice games now (the background core does); otherwise they count only when they are already known.
// Returns {name: {w, p, g, h, fix, why}}.
const CUT_PLAY = typeof document === 'undefined'; // the page itself never plays the games (owner, 27 Dec: "the app is lagging")
const CUT_W = new Map();
function cutWorth(d, play) {
  const U = d.cards.length ? (play ? cardUse(d) : CU_M.get(cuKey(d))) : null,
    kept = new Set((d.keepU || []).map(norm)),
    key = cuKey(d) + '|' + JSON.stringify([strW(d), strAimW(d), strTm(d), STRENGTH.date, STRENGTH.cmd.size, leanKey(d), COMBOS.list.length, [...kept]]) + (U ? '|U' : '');
  if (CUT_W.has(key)) return CUT_W.get(key);
  const A = analyze(d),
    pc = planJob(d),
    L = [...new Set(strSlots(d))].filter(c => !tags(c).land),
    v = new Map(L.map(c => [c, strValue(c, d, false)])),
    order = L.slice().sort((a, b) => v.get(a) - v.get(b) || (a.n < b.n ? -1 : 1)),
    last = Math.max(1, L.length - 1),
    combo = new Set(COMBOS.list.length ? combosOf(d, ctxOf(d).ident).full.filter(x => x.win).flatMap(x => x.keys) : []),
    nFin = L.filter(isFinisher).length,
    dear = (((A.ctx && A.ctx.cmd && A.ctx.cmd.cmc) || 0) >= 7 ? 4.5 : 3.3) < A.avg,
    idle = new Map(((U && U.list) || []).filter(x => !kept.has(norm(x.n))).map(x => [x.n, x])),
    out = {};
  order.forEach((c, i) => {
    const p = i / last,
      jobs = STR_ROLES.filter(r => tags(c).roles.has(r)),
      need = jobs.filter(r => jobNeeded(A, r)),
      over = jobs.length > 0 && jobs.every(r => jobTooMany(d, A, r)),
      x = idle.get(c.n),
      piece = combo.has(c._k) || combo.has(c._n),
      on = planCard(c, d),
      main = piece || (pc && pc.did(c)) || paysCmd(c, d) || !chainCutOk(d, c.n),
      why = [];
    let g = main ? 1 : on ? 0.75 : 0.4 * Math.max(0, Math.min(1, strFit(c, d))),
      h = need.length || piece || (isFinisher(c) && nFin <= 4) || (pc && pc.did(c) && pc.have <= pc.want) ? 1 : over ? 0.1 : jobs.length ? 0.6 : 0.4;
    if (dear && (c.cmc || 0) >= 6 && !need.length) h = Math.max(0, h - 0.3);
    if (x) (h = 0), x.why === 'clash' && (g = 0);
    if (p <= 0.34) why.push('low power for this deck');
    if (x) why.push(x.why === 'clash' ? 'works against your plan' : 'sat unused in most practice games');
    else if (g < 0.5) why.push('not part of your plan');
    if (!x && over) why.push('more ' + jobs.map(r => JOB_LABEL[r]).join(' and ') + ' than you need');
    else if (!x && !jobs.length && h <= 0.4) why.push('no job the deck is short of');
    out[c.n] = {w: 0.45 * p + 0.4 * g + 0.15 * h - (x ? 0.25 : 0), p, g, h, fix: [], why, spare: over && !main && !on && !kept.has(norm(c.n)) ? jobs : []};
  });
  const rank = Object.keys(out).sort((a, b) => out[a].w - out[b].w);
  STR_ROLES.forEach(r => {
    if (jobTooMany(d, A, r)) rank.filter(n => out[n].spare.includes(r)).slice(0, jobExcess(d, A, r)).forEach(n => out[n].fix.push(r));
  });
  CUT_W.set(key, out);
  if (CUT_W.size > 20) CUT_W.delete(CUT_W.keys().next().value);
  return out;
}
// does this swap mend a job Health says there is too much of? Not when the card coming in does the same job, or tips another one over
function cutFixes(x, add, d, A) {
  return !!(x && x.fix.length) && !x.fix.some(r => tags(add).roles.has(r)) && !STR_ROLES.some(r => tags(add).roles.has(r) && jobFull(d, A, r));
}
// The player's fixes and "take these out" lists: the worst card first, L = [{n, c, v}]; add (optional): the job coming in
function worstFirst(L, d) {
  if (!UP.worst || !strengthOn(d)) return L;
  const W = cutWorth(d),
    w = x => (W[x.n] ? W[x.n].w : 1),
    f = x => (W[x.n] && W[x.n].fix.length ? 0 : 1);
  return L.slice().sort((a, b) => f(a) - f(b) || w(a) - w(b) || a.v - b.v);
}
const STR_ROLES = ['ramp', 'draw', 'removal', 'wipe'];
function strSlots(d) {
  return d.cards.flatMap(e => {
    const c = find(e.n);
    return c && c.n !== d.commander && c.n !== d.partner ? Array(e.q).fill(c) : [];
  });
}
// a build from the deck: the weakest slot swapped for the strongest card allowed while it gains (cap: price limit or null)
// worth (cutWorth): the upgrade list's own builds give up the worst card first; without it (the reference builds, new decks) the weakest
function strBuild(d, cap, casual, pool, core, worth) {
  const ident = ctxOf(d).ident,
    isL = c => tags(c).land,
    A0 = analyze(d),
    // the deck's own counts are the floor (not only the formula's targets): a 9-mana commander needs more ramp than
    // the minimum, and the deck's finishers and protection are how it wins (owner, 12 Nov: fix the mana first)
    // (worth: what Health says is too many of a job may go)
    need = Object.fromEntries(STR_ROLES.map(r => [r, A0.roles[r] - (worth && jobTooMany(d, A0, r) ? jobExcess(d, A0, r) : 0)])),
    winJob = c => isFinisher(c) || tags(c).roles.has('protect'),
    // a spell comes in only if the deck's lands are enough sources for its coloured pips at its mana value (Karsten's
    // table, as the generator's mana base uses it, 2 short allowed), unless it asks no more than the card it replaces
    src = (() => {
      const o = {};
      strSlots(d).forEach(c => {
        if (tags(c).land) landColors(c).forEach(k => (o[k] = (o[k] || 0) + 1));
      });
      return o;
    })(),
    pipsOk = (cut, add) => {
      if (tags(add).land) return true;
      const p = pipNeed(add),
        pc = pipNeed(cut),
        mv = Math.max(1, Math.min(7, Math.round(add.cmc || 1)));
      return Object.keys(p).every(k => p[k] <= (pc[k] || 0) || KARSTEN[Math.min(3, p[k])][mv - 1] <= (src[k] || 0) + 2);
    },
    vv = c => strValue(c, d, casual),
    list = strSlots(d),
    done = [];
  const cand = pool.filter(c => cap == null || (c.p != null && c.p <= cap)).map(c => [c, vv(c)]).sort((a, b) => b[1] - a[1]);
  for (let k = 0; k < 99; k++) {
    const have = new Set(list.map(c => c.n)),
      rc = Object.fromEntries(STR_ROLES.map(r => [r, list.filter(c => tags(c).roles.has(r)).length]));
    let best = null;
    const wo = c => (worth[c.n] ? worth[c.n].w : 1 + vv(c)), // a card this build brought in goes last
      open = [...new Set(list)].filter(c => !core.has(c.n)).sort(worth ? (a, b) => wo(a) - wo(b) || vv(a) - vv(b) : (a, b) => vv(a) - vv(b)),
      cutsOf = {true: open.filter(isL), false: open.filter(c => !isL(c))}, // sorted once per pass, weakest first
      mends = worth && open.some(c => worth[c.n] && worth[c.n].fix.length),
      cutsFor = add => {
        const L = cutsOf[isL(add)];
        if (!mends || isL(add)) return L;
        const fx = L.filter(c => cutFixes(worth[c.n], add, d, A0) && worth[c.n].fix.some(r => rc[r] > need[r]));
        return fx.length ? fx.concat(L.filter(c => !fx.includes(c))) : L;
      };
    for (const [add, vin] of cand) {
      if (have.has(add.n)) continue;
      if (best && vin <= best.g) break;
      for (const cut of cutsFor(add)) {
        const g = vin - vv(cut);
        if (g <= 1e-4) {
          if (worth) continue;
          break;
        }
        // a land only replaces a land whose deck colours it also makes (the Fix menus' rule, Build 137): strong decks of other
        // colours run Polluted Delta and Reliquary Tower, but in a mono-red deck they would take the place of its Mountains
        if (isL(add)) continue;
        if (STR_ROLES.some(r => tags(cut).roles.has(r) && !tags(add).roles.has(r) && rc[r] - 1 < need[r])) continue;
        if (winJob(cut) && !winJob(add)) continue;
        if (!pipsOk(cut, add)) continue;
        if (!planSwapOk(cut, add, d)) continue;
        if (!best || g > best.g) best = {add, cut, g};
        break;
      }
    }
    if (!best) break;
    const at = list.indexOf(best.cut);
    list[at] = best.add;
    done.push({cut: best.cut.n, add: best.add.n, i: at});
  }
  return {list, done};
}
// A strength build with every swap checked on the deck score: its swaps in the build's order, each kept only when the
// deck with it scores higher (the deck's own practice games, card strength against the reference R); a swap that doesn't is
// replaced by the next strongest card for that slot (price cap, same rules as the build) that does, else the slot stays.
function strChecked(d, B, R, pool, core, cap, casual) {
  const orig = strSlots(d),
    first = new Map();
  B.done.forEach((s, k) => s.i != null && !first.has(s.i) && first.set(s.i, k));
  const idx = B.list.map((c, i) => i).filter(i => orig[i] && B.list[i] !== orig[i] && B.list[i].n !== orig[i].n).sort((a, b) => (first.has(a) ? first.get(a) : 1e6) - (first.has(b) ? first.get(b) : 1e6));
  const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))});
  delete u.plan;
  delete u.refPin;
  const sim = strBasisSim(d, R),
    sc = x => evaluateDeck(x, {sim, str: true, strRef: R}).exact,
    A0 = analyze(d),
    vv = c => strValue(c, d, casual),
    need = Object.fromEntries(STR_ROLES.map(r => [r, A0.roles[r]])),
    winJob = c => isFinisher(c) || tags(c).roles.has('protect');
  let cur = sc(u);
  const list = orig.slice(),
    done = [],
    K = UP.oneRefK == null ? 3 : UP.oneRefK;
  for (const i of idx) {
    const cut = orig[i],
      have = new Set(list.map(c => c.n)),
      rc = Object.fromEntries(STR_ROLES.map(r => [r, list.filter(c => tags(c).roles.has(r)).length])),
      fits = c =>
        !have.has(c.n) && !!tags(c).land === !!tags(cut).land && (cap == null || (c.p != null && c.p <= cap)) && vv(c) > vv(cut) &&
        !STR_ROLES.some(r => tags(cut).roles.has(r) && !tags(c).roles.has(r) && rc[r] - 1 < need[r]) && !(winJob(cut) && !winJob(c));
    const cands = [B.list[i]].concat(K ? pool.filter(c => c !== B.list[i] && fits(c)).sort((a, b) => vv(b) - vv(a)).slice(0, K) : []);
    for (const c of cands) {
      if (have.has(c.n)) continue;
      const w = Object.assign({}, u, {cards: u.cards.map(e => Object.assign({}, e))});
      cutCard(w, cut.n, 1);
      addCard(w, c.n, 1);
      const v = sc(w);
      if (v - cur >= SCORE_MIN) {
        u.cards = w.cards;
        cur = v;
        list[i] = c;
        done.push({cut: cut.n, add: c.n, i});
        break;
      }
    }
  }
  return {list, done, checked: true};
}
// The lowest deck of this plan, the bottom of the graded scale: basic lands only and the weakest cards under $3 that do the
// commander's own mechanics (any playable cards when the plan has too few). Owner, 27 Dec ("Still reading 0's"): it had the tuned
// Budget build's lands and better cards, so a real deck short on lands, board wipes and colour fixing still landed at or under it.
function strFloorCards(d, budget, legal) {
  const cx = ctxOf(d),
    nL = budget.filter(c => tags(c).land).length,
    n = budget.length - nL,
    basics = cx.ident.map(z => find(BASIC_OF[z])).filter(Boolean),
    lands = Array.from({length: nL}, (_, i) => basics[i % (basics.length || 1)] || find('Wastes')).filter(Boolean),
    themes = [...new Set(cx.cmdThemes.concat((d.aims || []).filter(a => !isEdhAim(a) && !isPlanAim(a) && !isPackAim(a))))],
    vals = new Map(),
    v = c => vals.get(c) ?? (vals.set(c, strValue(c, d, false, false, true)), vals.get(c)),
    cheap = LIB.filter(c => !tags(c).land && c.r && c.p != null && c.p <= 3 && legal(c)),
    on = cheap.filter(c => themes.some(a => matchAim(c, a, cx.cmdTribe || cx.tribe) >= 0.7)),
    L = (on.length >= 2 * n ? on : cheap).sort((a, b) => v(a) - v(b) || (a.n < b.n ? -1 : 1)),
    q = new Map();
  lands.concat(L.slice(0, n)).forEach(c => q.set(c.n, (q.get(c.n) || 0) + 1));
  return [...q];
}
// Deck power, 0-100, from a deck score: POW_LOW at the plan's lowest deck (lo), 100 at its Apex build, one straight line between.
// Under the lowest deck it falls towards 0 with the score instead of stopping there, so no working deck reads 0 and every fix to a
// weak deck still moves the number (owner, 27 Dec). lo 0 (no card strength): the plain share of the Apex build's score.
const POW_LOW = 5;
function powerAt(v, lo, apex) {
  if (!(apex > lo)) return null;
  const p = !(lo > 0) ? (100 * v) / apex : v < lo ? (POW_LOW * v) / lo : POW_LOW + ((100 - POW_LOW) * (v - lo)) / (apex - lo);
  return Math.max(0, Math.min(100, p));
}
const STR_REF = new Map();
// The three builds and the replacement level for a deck (kept per deck settings and card data).
// Owner, 22 Nov ("Fix it until Regenerate"): the builds the power bar measures against are worked out once, from the
// cards the deck had then (d.refPin, set by the app when the upgrade list is made: ui/library.js refPinFor), and kept while
// swaps are made, so a swap moves the bar only by what the card does. Regenerate, a commander change or any other change the
// upgrade list counts as new (settings, cards changed by hand) sets the pin again. Without a pin (the generator, the tests'
// engine runs) the builds follow the deck's own cards, as before.
// A deck with upgrade settings (opened on the deck page) is measured against one fixed Apex build: the reference build made from
// the commander and its plan alone (ui/upgrades.js apexFor, engine/score.js apexRef), never from the deck's own cards, price
// level, budget or settings. Until that build is ready the pinned basis below stands in.
function strFixedRef(d) {
  if (!upSetOf(d)) return null;
  let ar = null;
  try {
    ar = typeof apexFor === 'function' ? apexFor(d) : goalPower.ref; // on the background core: the build goalPower measures against (engine/goal.js)
  } catch (e) {}
  if (!ar || !ar.cards || !(ar.cards.apex || []).length) return null;
  const mk = L => {
    const u = Object.assign({}, d, {cards: (L || []).filter(x => x && x.n && find(x.n)).map(x => ({n: x.n, q: x.q || 1, l: false}))});
    ['refPin', 'upSet', 'stick', 'plan', 'recP', 'dismissed'].forEach(k => delete u[k]);
    u.__ref = true;
    return u;
  };
  return {apex: mk(ar.cards.apex), mid: mk(ar.cards.mid || ar.cards.apex), budget: mk(ar.cards.budget || ar.cards.mid || ar.cards.apex)};
}
function strBasis(d) {
  const F = strFixedRef(d);
  // a deck built at the Apex price level that is already stronger than the fixed Apex build (a freshly generated Apex deck) is
  // the better place to climb from: the Apex build is the strongest build we know, so the deck never reads above it (owner, 12
  // Dec: "The Apex build should always be the Apex build")
  if (F && d.tier === 'apex') {
    const sm = u => strMean(u, strSlots(u));
    if (sm(d) > sm(F.apex)) return Object.assign({}, F.apex, {cards: d.cards.map(e => ({n: e.n, q: e.q, l: false}))});
  }
  if (F) return F.apex;
  const P = d.refPin && Array.isArray(d.refPin.cards) && d.refPin.cmd === d.commander + '|' + (d.partner || '') ? d.refPin : null;
  if (!P) return d;
  const u = Object.assign({}, d, {cards: P.cards.map(([n, q]) => ({n, q, l: false}))});
  delete u.refPin;
  return u;
}
function strengthRef(d0) {
  return upHold(() => strengthRef0(d0));
}
// the deck the builds are worked out from, and the key they are kept under
function strRefAt(d0) {
  if (leanOf(d0)) {
    // aiming filters steer the picks (strPicks), never the reference builds the power bar measures against
    d0 = Object.assign({}, d0);
    delete d0.lean;
  }
  const d = strBasis(d0);
  const k = apexKey(d) + '|' + STRENGTH.date + '|' + STRENGTH.cmd.size + '|' + JSON.stringify([strW(d), UP.strExp, UP.strLand, strAimW(d), strTm(d), UP.chain || 0, UP.sPow || 0, UP.sSpd || 0, UP.sInt || 0, 1, UP.oneM || 0, UP.oneRefK || 0]) + '|' + JSON.stringify(d.cards.map(e => [e.n, e.q])) + (d.__ref ? '|F' : ''); // measured against the fixed Apex build (with a floor), or not: never the same entry
  return {d, k};
}
function strengthRef0(d0) {
  if (!strengthOn(d0)) return null;
  const {d, k} = strRefAt(d0),
    ctx = ctxOf(d);
  if (STR_REF.has(k)) return STR_REF.get(k);
  const legal = c => legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && c.n !== d.commander && c.n !== d.partner && !isBasic(c.n),
    pool = LIB.filter(legal)
      .map(c => [c, Math.max(strValue(c, d, false), strValue(c, d, true))])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 600)
      .map(x => x[0]),
    core = deckCore(d);
  const F = d.__ref ? strFixedRef(d0) : null,
    dM = F ? F.mid : d,
    dB = F ? F.budget : d;
  const apex = strBuild(d, null, false, pool, core),
    mid = strBuild(dM, 12, true, pool, core),
    budget = strBuild(dB, 3, true, pool, core);
  const sp = LIB.filter(c => !tags(c).land && legal(c))
      .map(c => strValue(c, d, false))
      .sort((a, b) => a - b),
    r0 = sp.length ? sp[Math.floor(sp.length / 2)] : 0,
    slots = strSlots(d),
    nS = slots.filter(c => !tags(c).land).length,
    floor = slots.length ? (nS * r0) / slots.length : 0;
  const R = {key: k, core, pool, apex, mid, budget, floor, top: strMean(d, apex.list), basis: JSON.stringify(d.cards.map(e => [e.n, e.q]))};
  // the graded scale's 0 (owner, 12 Dec: "The lowest score possible should be our lowest budget deck made within these
  // mechanics").
  // Owner, 24 Dec ("it tell me my deck score is 0, but i used the app to upgrade the precon this started as"): that Budget build is
  // tuned, so nearly every real deck sat below it and read 0. The bottom is now the lowest deck of the plan (strFloorCards, powerAt).
  if (F) R.floorCards = strFloorCards(d, budget.list, legal);
  // UP.oneRef (owner, 23 Nov: "Yes, rebuild Apex"): the Apex, Mid and Budget builds the bar measures against are made with the
  // one measure too: each of the strength build's swaps goes in only when it raises the deck score (else the next strongest
  // card for that slot that does, up to UP.oneRefK tried), as the upgrade list and the generator's finish take them. The
  // score's own anchors (quality's 100 = the strength build's mean, the synergy reading) stay the strength build's.
  if (UP.oneM) {
    strTopSpell(d, R);
    const t0 = Date.now();
    R.apex = strChecked(d, apex, R, pool, core, null, false);
    R.mid = strChecked(dM, mid, R, pool, core, 12, true);
    R.budget = strChecked(dB, budget, R, pool, core, 3, true);
    R.checkMs = Date.now() - t0;
  }
  STR_REF.set(k, R);
  if (STR_REF.size > 6) STR_REF.delete(STR_REF.keys().next().value);
  return R;
}
// The builds made on a background core (work.js 'strref') and handed to the page: cards travel as their keys, sets as lists, and
// the page puts its own cards back. Null when a card is not in this library.
function strRefPack(R) {
  return JSON.stringify(R, (k, v) => (v instanceof Set ? {$s: [...v]} : v && typeof v === 'object' && v._k && v.n ? {$c: v._k} : v));
}
function strUnpack(text) {
  const K = KEYMAP();
  let ok = true;
  const R = JSON.parse(text, (k, v) => {
    if (!v || typeof v !== 'object') return v;
    if (v.$s) return new Set(v.$s);
    if (!v.$c) return v;
    const c = K.get(v.$c);
    if (!c) ok = false;
    return c;
  });
  return ok ? R : null;
}
function strRefTake(text) {
  const R = strUnpack(text);
  if (!R) return null;
  STR_REF.set(R.key, R);
  if (STR_REF.size > 6) STR_REF.delete(STR_REF.keys().next().value);
  return R;
}
// the average strength value of the spells in a deck's strongest build (the scale the score's synergy part reads strength on)
function strTopSpell(d, SR) {
  if (SR.topS == null) {
    const sp = SR.apex.list.filter(c => !tags(c).land);
    SR.topS = sp.length ? sp.reduce((a, c) => a + strValue(c, d, false, true, true), 0) / sp.length : 0;
  }
  return SR.topS;
}
// the strength builds scored as players see the score (opt.str), for "What keeps it below the next level"
function strRefParts(d, SR) {
  if (SR.parts) return SR.parts;
  const out = {parts: {}};
  for (const t of ['budget', 'mid', 'apex']) {
    const u = deckCopy(d),
      cnt = new Map();
    SR[t].list.forEach(c => cnt.set(c.n, (cnt.get(c.n) || 0) + 1));
    delete u.plan;
    u.tier = t;
    u.cards = [...cnt].map(([n, q]) => ({n, q, l: false}));
    // On the reference deck's own practice games, as the builds were checked (so the Apex build never scores below
    // the deck it was made from)
    const e = evaluateDeck(u, SR.apex && SR.apex.checked ? {sim: strBasisSim(d, SR), str: true, strRef: SR} : {games: 100, str: true, strRef: SR});
    out[t] = +e.exact.toFixed(2);
    out.parts[t] = e.parts;
  }
  if (SR.floorCards) {
    const u = deckCopy(d);
    delete u.plan;
    u.tier = 'budget';
    u.cards = SR.floorCards.map(([n, q]) => ({n, q, l: false}));
    const e = evaluateDeck(u, {games: 100, str: true, strRef: SR}); // on its own practice games: its mana is part of what makes it weak
    out.floor = Math.min(+e.exact.toFixed(2), out.budget);
  }
  return (SR.parts = out);
}
function strBasisSim(d, SR) {
  if (!SR.bsim) {
    const cnt = new Map();
    JSON.parse(SR.basis).forEach(([n, q]) => cnt.set(n, q));
    const u = Object.assign({}, d, {cards: [...cnt].map(([n, q]) => ({n, q, l: false}))});
    delete u.plan;
    delete u.refPin;
    SR.bsim = simulate(u, 300, 7);
  }
  return SR.bsim;
}
function strMean(d, list) {
  return list.length ? list.reduce((a, c) => a + strValue(c, d, false, false, true), 0) / list.length : 0;
}
// Deck power 0..100+ on the strength scale, with the Budget and Mid builds marked the same way; null when off.
function strengthPower(d) {
  const R = strengthRef(d);
  if (!R || R.top <= R.floor) return null;
  const P = list => (100 * (strMean(d, list) - R.floor)) / (R.top - R.floor);
  return {power: P(strSlots(d)), budget: P(R.budget.list), mid: P(R.mid.list), apex: 100, core: [...R.core]};
}
// What one swap does to deck power on this scale (cut -> add, q copies).
function strengthGain(d, cut, add, q) {
  const R = strengthRef(d);
  if (!R || R.top <= R.floor) return null;
  const n = strSlots(d).length || 1,
    dv = (strValue(find(add), d, false) - strValue(find(cut), d, false)) * (q || 1);
  return (100 * (dv / n)) / (R.top - R.floor);
}
// The swaps a build makes, against the deck as it stands: slot by slot, what went out and what is there now (a card a build
// put in and later replaced again is not a swap).
function strNet(d, B) {
  const orig = strSlots(d),
    first = new Map(); // slot -> when the build first changed it (its biggest swaps come first)
  B.done.forEach((s, k) => s.i != null && !first.has(s.i) && first.set(s.i, k));
  const out = [];
  B.list.forEach((c, i) => {
    if (orig[i] && c !== orig[i] && c.n !== orig[i].n) out.push({cut: orig[i].n, add: c.n, k: first.has(i) ? first.get(i) : 1e6});
  });
  return out.sort((a, b) => a.k - b.k);
}
// What an upgrade pick may be for this deck: legal, in its colours, not a basic, not already in it (any printing), not ruled
// out by the player (excluded), and inside its own rules (card sets, creature types, keywords marked as must).
function strOk(d) {
  const ctx = ctxOf(d),
    dis = new Set((d.dismissed || []).map(keyOf)),
    inD = new Set(
      d.cards
        .map(e => keyOf(e.n))
        .concat(d.cards.map(e => find(e.n)).filter(Boolean).map(c => keyOf(c.n)), [keyOf(d.commander)], d.partner ? [keyOf(d.partner)] : [])
    );
  return c =>
    !!c && legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && !isBasic(c.n) && !dis.has(c._k) && !dis.has(keyOf(c.n)) && !inD.has(c._k) && !inD.has(keyOf(c.n)) && mustOk(c, d);
}
// The pick builds: the reference builds when nothing rules a card out, else the same builds from the allowed cards only
// (the power scale stays the reference builds').
function strPicks(d, SR) {
  const ok = strOk(d),
    k = SR.key + '|' + JSON.stringify([d.dismissed || [], d.sets || [], !!d.setsMust, d.types || [], !!d.typesMust, d.keys || [], !!d.keysMust, themeLockOf(d), THEME_RELAX, leanKey(d), !!d.__fin, UP.worst || 0, d.keepU || [], d.cards.filter(e => e.l).map(e => e.n)]) + '|' + (SR.basis === JSON.stringify(d.cards.map(e => [e.n, e.q])) ? '' : JSON.stringify(d.cards.map(e => [e.n, e.q])));
  if (SR.picks && SR.picks.k === k) return SR.picks;
  const L = leanOf(d),
    pool = SR.pool.filter(ok).concat(L && L.sig ? L.sig.map(find).filter(c => c && ok(c) && !SR.pool.includes(c)) : []), // signature cards join the pool
    same = !leanOf(d) && pool.length === SR.pool.length && SR.basis === JSON.stringify(d.cards.map(e => [e.n, e.q])); // a pinned reference from other cards: the picks are the builds from the deck as it is now
  const W = UP.worst && upSetOf(d) && !d.__fin && !d.__ref ? cutWorth(d, CUT_PLAY) : null,
    B = same && !W
    ? {apex: SR.apex, mid: SR.mid, budget: SR.budget}
    : (() => {
        const core = new Set([...(SR.basis === JSON.stringify(d.cards.map(e => [e.n, e.q])) ? SR.core : deckCore(d)), ...strKept(d), ...(W ? d.cards.filter(e => e.l).map(e => (find(e.n) || e).n) : [])]); // a locked card stays
        return {apex: strBuild(d, null, false, pool, core, W), mid: strBuild(d, 12, true, pool, core, W), budget: strBuild(d, 3, true, pool, core, W)};
      })();
  SR.picks = {k, light: !!W && !CUT_PLAY, pool, worth: W, apex: strNet(d, B.apex), mid: strNet(d, B.mid), budget: strNet(d, B.budget)};
  return SR.picks;
}
// A generated deck finished on the strength scale (owner, 12 Nov: "I generated an apex deck with heroes in a half shell. It says
// it's deck power 66 with 28 cards on the upgrade page"): deck power and the upgrade list measure a deck against its strength
// builds, so a deck generated at a price level takes that level's strength build's swaps (the same rule-following picks the
// upgrade list shows), again until the build finds nothing more. An Apex deck is then its own Apex build (power 100, no Apex
// rows); Mid and Budget are their builds. Cards in keep (the player's own picks) and locked cards stay. Returns the swaps made.
function strFinish(d, tier, keep) {
  if (!strengthOn(d) || !TIERS[tier]) return 0;
  // an Apex deck is finished by the values its power is read with (UP.finRef), so a new Apex deck reads near the top of the scale;
  // Mid and Budget decks keep following what this commander's players run
  if (!UP.finRef || tier !== 'apex' || d.__fin) return strFinish0(d, tier, keep);
  d.__fin = true;
  try {
    return strFinish0(d, tier, keep);
  } finally {
    delete d.__fin;
  }
}
function strFinish0(d, tier, keep) {
  delete d.refPin; // the finished deck is new: the app pins its reference again from the finished cards
  // Theme first: the theme stays ahead of strength, so an on-theme card is only ever replaced by another on-theme card
  const TH = d.themeFirst ? themeCtx(d) : null,
    onT = c => !!c && themeOf(c, TH),
    themeOk = (cut, add) => !TH || !onT(find(cut)) || onT(find(add));
  // the pieces of the deck's winning combos stay: a combo is a finisher spread over two or three cards, and
  // each piece alone rates low on strength, so the finish broke them (Winota 5 winning combos -> 1, tournament match 75.0% -> 74.7%)
  if (COMBOS.list.length) {
    keep = new Set(keep || []);
    combosOf(d, ctxOf(d).ident).full.filter(x => x.win).forEach(x => x.keys.forEach(k => keep.add(k)));
  }
  const casual = tier !== 'apex',
    cap = TIERS[tier].cap,
    kept = n => keep && keep.has(keyOf(n));
  // practice-game mana (the score's mana part), to check the finished deck against the deck as generated
  const manaOf = () => {
    const S = simulate(d, 200, 7);
    return manaPart(S, true); // the score players see reads mana with card strength (rocks count as sources)
  };
  const mana0 = manaOf();
  let n = 0;
  // the generator's land count is the floor: strength picks are cheaper spells, so the land formula would cut
  // lands, and practice games then came up short of lands more often (Krenko 35 -> 33 lands, mana 100 -> 89)
  const lands0 = analyze(d).lands;
  for (let round = 0; round < 8; round++) {
    const SR = strengthRef(d);
    if (!SR || SR.top <= SR.floor) break;
    const P = strPicks(d, SR),
      L = (P[tier] || []).filter(s => !kept(s.cut) && themeOk(s.cut, s.add));
    let k = 0;
    // One measure (UP.oneM): a swap goes in only when it raises the deck score (the measure the power bar shows: card strength,
    // this round's reference builds, the deck's practice games at the round's start). 1: the build's own pick, else none;
    // 2: the pick or the next UP.oneK strongest cards that fit the slot at the tier's price, whichever raises the score most.
    const OM = UP.oneM ? {sim: simulate(d, 300, 7)} : null;
    if (OM) OM.cur = evaluateDeck(d, {sim: OM.sim, str: true, strRef: SR}).exact;
    const omScore = (cut, add) => {
      const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))});
      delete u.plan;
      cutCard(u, cut, 1);
      addCard(u, add, 1);
      return evaluateDeck(u, {sim: OM.sim, str: true, strRef: SR}).exact;
    };
    const omCands = s => {
      if (UP.oneM !== 2 && !(d.__fin && UP.finRef === 2)) return [s.add];
      const cutC = find(s.cut),
        ok = strOk(d),
        A0 = analyze(d),
        vv = c => strValue(c, d, casual),
        cv = vv(cutC),
        fit = c =>
          ok(c) && !!tags(c).land === !!tags(cutC).land && !tags(c).land && (cap === Infinity || (c.p != null && c.p <= cap)) && themeOk(s.cut, c.n) && vv(c) > cv &&
          !STR_ROLES.some(r => tags(cutC).roles.has(r) && !tags(c).roles.has(r) && A0.roles[r] - 1 < Math.min(A0.T[r], A0.roles[r]));
      return [s.add].concat(SR.pool.filter(c => c.n !== s.add && fit(c)).sort((a, b) => vv(b) - vv(a)).slice(0, UP.oneK || 6).map(c => c.n));
    };
    for (const s of L) {
      const e = entryOf(d, s.cut);
      if (typeof gpSwapOk === 'function' && !gpSwapOk(d, s.cut, s.add)) continue; // V4 Phase 05 (UP.gPrio): the Architect's sliders hold through the finish
      if (!e || e.l || entryOf(d, s.add) || !chainCutOk(d, e.n, s.add)) continue; // UP.chainGen: no kept game-plan chain loses its last cards
      let add = s.add;
      if (OM) {
        let best = null;
        for (const n of omCands(s)) {
          if (entryOf(d, n) || !chainCutOk(d, e.n, n)) continue;
          const v = omScore(e.n, n);
          if (v - OM.cur >= SCORE_MIN && (!best || v > best.v)) best = {n, v};
        }
        if (!best) continue;
        add = best.n;
        OM.cur = best.v;
      }
      // UP.hFill: no swap takes a job, a way to win or the curve below its health check. The stronger card then goes in for another
      // card on the list instead, one whose job the deck can spare
      let out = e.n;
      if (UP.hFill) {
        const G0 = healthGap(d);
        if (!healthHolds(d, out, add, G0))
          out = L.map(x => x.cut)
            .filter(n => n !== e.n && entryOf(d, n) && !entryOf(d, n).l && themeOk(n, add) && tags(find(n)).land === tags(find(add)).land && strValue(find(add), d, casual) > strValue(find(n), d, casual))
            .slice(0, 8)
            .find(n => chainCutOk(d, n, add) && (typeof gpSwapOk !== 'function' || gpSwapOk(d, n, add)) && healthHolds(d, n, add, G0));
        if (!out) continue;
      }
      cutCard(d, out, 1);
      addCard(d, add, 1);
      k++;
    }
    // the swaps change the spells, so the land count follows the deck's own land formula again (the generator's rule): spare
    // basics give way to the strongest spells allowed, or the weakest spells (not the deck's core, not a job it is short of)
    // to basics, whose colours are then split by what the spells need
    const A = analyze(d),
      diff = A.lands - Math.max(A.T.lands, lands0);
    if (Math.abs(diff) > 1) {
      const ok = strOk(d),
        vv = c => strValue(c, d, casual);
      if (diff > 1) {
        const adds = SR.pool.filter(c => ok(c) && !tags(c).land && (!TH || onT(c)) && (cap === Infinity || (c.p != null && c.p <= cap))).sort((a, b) => vv(b) - vv(a));
        for (let i = 0; i < diff - 1 && adds[i]; i++) {
          // a spare basic first; a deck without basics (five colours) loses its weakest land instead
          const b =
            d.cards.filter(e => BASICS[e.n] && !e.l).sort((x, y) => y.q - x.q)[0] ||
            d.cards
              .filter(e => !e.l && !kept(e.n) && find(e.n) && tags(find(e.n)).land)
              .sort((x, y) => vv(find(x.n)) - vv(find(y.n)))[0];
          if (!b) break;
          cutCard(d, b.n, 1);
          addCard(d, adds[i].n, 1);
          k++;
        }
      } else {
        const A2 = analyze(d),
          need = r => Math.min(A2.T[r], A2.roles[r]),
          cuts = strSlots(d)
            .filter((c, i, a) => a.indexOf(c) === i && !tags(c).land && !SR.core.has(c.n) && !kept(c.n) && !(TH && onT(c)) && !(entryOf(d, c.n) || {}).l)
            .sort((a, b) => vv(a) - vv(b));
        let left = -diff - 1;
        for (const c of cuts) {
          if (!left) break;
          if (STR_ROLES.some(r => tags(c).roles.has(r) && A2.roles[r] - 1 < need(r)) || !chainCutOk(d, c.n)) continue;
          cutCard(d, c.n, 1);
          addCard(d, BASIC_OF[(ctxOf(d).ident || [])[0]] || 'Wastes', 1);
          left--;
          k++;
        }
      }
      try {
        const mp = manaPlan(d);
        if (mp.changes.reduce((a, x) => a + x.delta, 0) === 0) applyMana(d, mp);
      } catch (e) {}
    }
    n += k;
    if (!k) break;
  }
  // mana guard (owner, 12 Nov: "Fix the mana first"): while the finished deck's practice games run worse on mana than the deck as
  // generated did, its weakest spell (not its core, not a job it needs) gives way to a land of the colour its spells need most,
  // kept only when the games get better; at most three lands
  if (n) {
    const SR = strengthRef(d);
    let m = manaOf();
    for (let i = 0; i < 3 && SR && m < mana0 - 0.005; i++) {
      const A2 = analyze(d),
        vv = c => strValue(c, d, casual),
        cut = strSlots(d)
          .filter((c, j, a) => a.indexOf(c) === j && !tags(c).land && !SR.core.has(c.n) && !kept(c.n) && !(TH && onT(c)) && !(entryOf(d, c.n) || {}).l)
          .filter(c => !STR_ROLES.some(r => tags(c).roles.has(r) && A2.roles[r] - 1 < Math.min(A2.T[r], A2.roles[r])) && chainCutOk(d, c.n))
          .sort((a, b) => vv(a) - vv(b))[0];
      if (!cut) break;
      const mp = manaPlan(d),
        idn = ctxOf(d).ident || [],
        // the deck's own colours, the most needed first; when one land does not help, the next colour is tried. Before, the sort
        // ran over all five colours, so when every colour's want equals what it has it kept W first and put a Plains in decks
        // without white (V4 regression S19: Wilhelt, Kardur)
        cols = Object.keys(mp.want || {})
          .filter(k => idn.includes(k))
          .sort((a, b) => (mp.want[b] || 0) - (mp.have[b] || 0) - ((mp.want[a] || 0) - (mp.have[a] || 0))),
        lands = cols.length ? cols.map(k => BASIC_OF[k]) : [BASIC_OF[idn[0]] || 'Wastes'],
        snap = JSON.stringify(d.cards);
      let m2 = m;
      for (const land of lands) {
        cutCard(d, cut.n, 1);
        addCard(d, land, 1);
        m2 = manaOf();
        if (m2 > m) break;
        d.cards = JSON.parse(snap);
      }
      if (m2 <= m) break;
      m = m2;
      n++;
    }
  }
  // the basics' colours follow what the new spells need (the generator's split was for its own spells)
  // (only a re-split: a plan that would also change how many lands there are is left out)
  if (n)
    try {
      const mp = manaPlan(d);
      if (mp.changes.length && mp.changes.reduce((a, x) => a + x.delta, 0) === 0) applyMana(d, mp);
    } catch (e) {}
  return n;
}
// A swap's change in power on the strength scale (strengthGain), with each card's value worked out once: for lists that
// measure many swaps (the upgrade list, the Fix menus, See alternatives). Null when strength is off.
function strGainFn(d, SR) {
  SR = SR || strengthRef(d);
  if (!SR || SR.top <= SR.floor) return null;
  const VA = new Map(),
    va = n => {
      let v = VA.get(n);
      if (v === undefined) VA.set(n, (v = strValue(find(n), d, false)));
      return v;
    },
    gk = 100 / ((strSlots(d).length || 1) * (SR.top - SR.floor));
  return (cut, add, q) => (va(add) - va(cut)) * gk * (q || 1);
}
// One measure (UP.oneM; owner, 22 Nov: "If a card tells me it's an upgrade, it should be an upgrade to everything"): a swap's
// change to the power bar. The deck is scored with the swap (the score players see: card strength, against the deck's own
// reference builds, on the deck's own practice games, so no games are replayed) less the deck's score, as a share of the Apex
// build's score, which is what the bar shows. Each swap is measured once per deck state. base: the deck's score when the
// caller has it (the app's evalFor). Null when strength is off.
function barGainFn(d, SR, base) {
  SR = SR || strengthRef(d);
  if (!SR || SR.top <= SR.floor) return null;
  const sig = JSON.stringify(d.cards.map(e => [e.n, e.q]));
  let C = SR.barC;
  if (!C || C.sig !== sig + (upSetOf(d) ? '|g' : '')) {
    const b = base && base.sim && base.exact != null ? base : evaluateDeck(d, {games: 300, str: true, strRef: SR}),
      RP = strRefParts(d, SR),
      // the bar's graded scale (ui/upgrades.js powerOf): a deck with upgrade settings reads POW_LOW at the plan's lowest deck, 100 at Apex
      ap = upSetOf(d) && RP.floor != null && RP.floor < RP.apex ? (RP.apex - RP.floor) / (RP.floor > 0 ? 1 - POW_LOW / 100 : 1) : RP.apex;
    C = SR.barC = {mul: multiNeed(d) > 0, sig: sig + (upSetOf(d) ? '|g' : ''), base: b, apex: ap > 0 ? ap : 100, memo: new Map(), n: 0, ms: 0};
  }
  const f = (cut, add, q) => {
    q = q || 1;
    const k = cut + '>' + add + '>' + q;
    let g = C.memo.get(k);
    if (g === undefined) {
      const t0 = Date.now(),
        u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))});
      delete u.plan;
      delete u.refPin;
      cutCard(u, cut, q);
      addCard(u, add, q);
      try {
        // a swap that changes the land count changes the mana itself: its practice games are played (the same seed)
        const lc = n => !!(find(n) && tags(find(n)).land),
          sim = lc(cut) !== lc(add) || (lc(add) && C.mul) ? undefined : C.base.sim; // (a deck that needs its colours together: which land it is matters too)
        g = (100 * (evaluateDeck(u, {sim, games: 300, str: true, strRef: SR}).exact - C.base.exact)) / C.apex;
      } catch (e) {
        g = null;
      }
      C.memo.set(k, g);
      C.n++;
      C.ms += Date.now() - t0;
    }
    return g;
  };
  f.ctx = C;
  return f;
}
// A kept upgrade list after a swap (UP.oneM): every pick still offered is measured again on the deck as it now is, so a pick
// the swap made worse (two cards doing the same thing, a part already full) is not still shown as an upgrade: it gives way to
// the first of its alternatives that still raises the bar (2: the one that raises it most), else its tier is left out.
function barRecheck(d, R, G) {
  if (!R || !G || !R.paths) return R;
  const strWhy = n => planWhy(n, d),
    MIN = upMinOf(d),
    minOf = n => (askedFor(find(n), d) ? SCORE_MIN : MIN), // as strengthPaths
    JA = analyze(d),
    jobOk = (cut, n) => !find(cut) || !find(n) || !cutLosesJob(find(cut), find(n), JA); // a swap made since may have used up the spare
  for (const L of R.paths) {
    for (const t of Object.keys(L.opts)) {
      const o = L.opts[t];
      if (!o || !o.add || !o.bar) continue;
      const g = G(o.cut || L.cut, o.add, o.q || 1);
      if (g != null && g >= (o.held ? SCORE_MIN : o.lv ? UP.lvMin : L.multi ? UP.multiMin : minOf(o.add)) && (o.held || jobOk(o.cut || L.cut, o.add))) {
        o.dScore = o.gain = g;
        continue;
      }
      const m = ((L.alts && L.alts[t]) || [])
        .filter(a => !hasCard(d, a.n) && jobOk(o.cut || L.cut, a.n))
        .map(a => ({a, g: G(o.cut || L.cut, a.n, 1)}))
        .filter(x => x.g != null && x.g >= minOf(x.a.n));
      if (UP.oneM === 2 || UP.oneBest === 1 || (UP.oneBest === 3 && t === 'apex')) m.sort((x, y) => y.g - x.g);
      if (m[0]) {
        L.opts[t] = Object.assign({}, o, {add: m[0].a.n, dScore: m[0].g, gain: m[0].g, held: false, why: strWhy(m[0].a.n), q: 1});
        L.alts[t] = L.alts[t].filter(a => a.n !== m[0].a.n);
      } else delete L.opts[t];
    }
    // a cheaper level's small option (UP.lvMin) goes with the pick that earned the row its place
    if (!L.applied && Object.values(L.opts).every(o => !o || o.lv)) L.opts = {};
    // UP.oneBest: Apex >= Mid >= Budget in bar gain as the deck now is; a cheaper pick that now beats a dearer tier's becomes
    // that tier's pick too (the row shows it once); that tier's alternatives keep at least half its gain
    if (UP.oneM === 1 && UP.oneBest && !L.applied) {
      const up = (hi, lo) => {
        const h = L.opts[hi],
          l = L.opts[lo];
        if (!l || l.lv || (h && (h.held || l.dScore <= h.dScore))) return; // a cheaper level's small option stays at its level: the row's own pick is not swapped for it
        if (L.alts && L.alts[hi]) L.alts[hi] = L.alts[hi].filter(a => a.n !== l.add && a.dScore >= 0.5 * l.dScore - 1e-9);
        L.opts[hi] = Object.assign({}, l, {t: hi});
      };
      up('mid', 'budget');
      up('apex', 'mid');
      up('apex', 'budget');
      if (L.opts.mid && L.opts.apex && L.opts.mid.add === L.opts.apex.add && !L.opts.mid.held) delete L.opts.mid;
      if (L.opts.budget && [L.opts.apex, L.opts.mid].some(x => x && x.add === L.opts.budget.add) && !L.opts.budget.held) delete L.opts.budget;
    }
    if (L.top && L.top.n && !L.applied) {
      const g = hasCard(d, L.top.n) ? null : G(L.cut, L.top.n, 1);
      if (g == null || g < minOf(L.top.n)) L.top = null;
      else L.top.dScore = g;
    }
  }
  R.paths = R.paths.filter(L => L.applied || Object.values(L.opts).some(Boolean));
  return R;
}
// The upgrade list from the strength builds: one row per card the Apex build replaces, biggest gain first (at most
// UP.strRows), each with that row's Apex pick and, where the Mid and Budget builds replace the same card, their picks.
// The Apex pick is the strongest of the row's picks, Mid the stronger of Mid and Budget; no card is picked on two rows (the
// next best card for the slot takes its place); held picks (a chosen alternative) are kept; each tier lists up to three
// alternatives that keep at least half its pick's gain. A pick's dScore is its change in deck power on this scale, so the
// chips and sheets read it as power. Spare-land rows from the regular list stay, measured the same way.
function strengthPaths(d, R) {
  return upHold(() => {
    const g = strengthPathsG(d, R);
    let x;
    do x = g.next();
    while (!x.done);
    return x.value;
  });
}
// the same, yielding after each row, so the page can do it a few milliseconds at a time (ui/library.js strengthPathsSoon)
function* strengthPathsG(d, R) {
  const SR = strengthRef(d);
  if (!SR || !R) return R;
  const P = strPicks(d, SR),
    ok = strOk(d),
    A0 = analyze(d),
    E = strCtx(d).E;
  const gain = strGainFn(d, SR);
  const inc = c => {
    const x = E && E.map && edhOf(E.map, c);
    return x ? +x.inc.toFixed(3) : 0;
  };
  const priceOk = (c, t) => (t === 'apex' || (c.p != null && underCap(c.p, t))) && upMaxOk(d, c);
  // a card may take a slot if it is a land for a land, and it doesn't drop a job (ramp, draw, removal, wipes) below what the
  // deck needs
  const fits = (cutC, c) => {
    if (!cutC || !c || !!tags(cutC).land !== !!tags(c).land) return false;
    if (tags(c).land) return false;
    if (!planSwapOk(cutC, c, d)) return false;
    return !cutLosesJob(cutC, c, A0);
  };
  const pick = (cut, add, t, held) => {
    const g = gain(cut, add);
    return {
      cut,
      add,
      q: 1,
      t,
      gain: g,
      dScore: g,
      str: true,
      held: !!held,
      why: planWhy(add, d),
      cutWhy: P.worth && P.worth[cut] && P.worth[cut].why.length ? [cutSay(cutFixes(P.worth[cut], find(add), d, A0) ? ['fixes a health problem: ' + P.worth[cut].why.slice(-1)[0]].concat(P.worth[cut].why.slice(0, -1)) : P.worth[cut].why)].concat(planWhy(cut, d, true, true)) : planWhy(cut, d, true),
      gc: !!(find(add) || {}).gc,
      gcOut: !!(find(cut) || {}).gc,
      own: false,
      smart: true
    };
  };
  // held picks: a chosen alternative stays that tier's pick while its slot card is in the deck and it may still go in
  const held = new Map();
  for (const k in d.recP || {}) {
    const r = d.recP[k],
      p = r && r.pair;
    if (!p || !TIERS[r.t] || !entryOf(d, p.cut) || !ok(find(p.add))) continue;
    const cut = entryOf(d, p.cut).n;
    if (!held.has(cut)) held.set(cut, {});
    held.get(cut)[r.t] = p.add;
  }
  const by = L => new Map(L.map(s => [s.cut, s.add])),
    T = {apex: by(P.apex), mid: by(P.mid), budget: by(P.budget)};
  // a row for every card any of the three builds replaces (and every held pick's slot)
  // a deck over its land target keeps the regular list's spare-land rows: they claim their land before any strength row
  const spareCut = new Set((R.paths || []).filter(L => L.spare).map(L => L.cut));
  const cuts = [...new Set(P.apex.concat(P.mid, P.budget).map(s => s.cut).concat([...held.keys()]))].filter(c => !spareCut.has(c) || held.has(c));
  let rows = [];
  const cutRow = cut => {
    const H = held.get(cut) || {},
      o = {};
    for (const t of ['apex', 'mid', 'budget']) {
      const n = H[t] || T[t].get(cut);
      if (!n || !find(n)) continue;
      const p = pick(cut, n, t, !!H[t]);
      if (p.held || (!(p.dScore <= 0) && upMaxOk(d, find(n)))) o[t] = p; // a pick that lowers power on the strength scale is not an upgrade; none over the upgrade settings' price
    }
    // Apex is the row's strongest pick, Mid the stronger of Mid and Budget (each within its price)
    const best = (ts, t) => ts.map(x => o[x]).filter(p => p && priceOk(find(p.add), t)).sort((a, b) => b.dScore - a.dScore)[0];
    if (!H.apex) {
      const b = best(['apex', 'mid', 'budget'], 'apex');
      if (b) o.apex = Object.assign({}, b, {t: 'apex'});
    }
    if (!H.mid) {
      const b = best(['mid', 'budget'], 'mid');
      if (b) o.mid = Object.assign({}, b, {t: 'mid'});
    }
    return {cut, opts: o, none: false, gain: o.apex ? o.apex.dScore : 0, str: true, ranked: true};
  };
  for (const cut of cuts) {
    rows.push(cutRow(cut));
    yield;
  }
  rows = rows.filter(L => L.opts.apex || L.opts.mid || L.opts.budget);
  // each tier ranks rows by its own pick's gain as that tier values cards (Mid and Budget: the casual rating with this
  // commander's play rate), so a Mid deck's list leads with the Mid build's biggest swaps; the deck's own tier sets the order
  const tierOf = t => (TIERS[t] ? t : 'apex'),
    showP = (L, t) => tierPick(L, t), // the card the row shows at that tier
    ord = {},
    keyT = (L, t) => {
      // the build's own order first (its biggest swaps lead), then any other row by its gain
      const p = showP(L, t);
      if (!p) return -1e9;
      const k = ord[t].get(L.cut + '>' + p.add);
      return k != null ? 1000 - k : t === 'apex' ? p.dScore : strValue(find(p.add), d, true) - strValue(find(p.cut), d, true);
    },
    dt = upSetOf(d) ? 'apex' : tierOf(d.tier); // upgrade settings: the best card first, never the deck's price level
  for (const t of ['apex', 'mid', 'budget']) ord[t] = new Map(P[t].map((x, k) => [x.cut + '>' + x.add, k]));
  rows.sort((a, b) => keyT(b, dt) - keyT(a, dt));
  // no card on two rows: a row whose pick is already on a stronger row takes the next best card for its slot instead
  const used = new Map(); // card -> its row
  rows.forEach(L => Object.values(L.opts).forEach(p => p.held && used.set(p.add, L))); // a held pick keeps its card
  const nextFor = (L, t, avoid) => {
    const cutC = find(L.cut);
    let b = null;
    for (const c of P.pool) {
      if (avoid.has(c.n) || (used.has(c.n) && used.get(c.n) !== L) || !priceOk(c, t) || !fits(cutC, c)) continue;
      const g = gain(L.cut, c.n);
      if (g > SCORE_MIN && (!b || g > b.g)) b = {c, g};
    }
    return b && pick(L.cut, b.c.n, t);
  };
  const tOrder = [dt].concat(['apex', 'mid', 'budget'].filter(t => t !== dt));
  // tier by tier, the deck's own tier first: every row keeps its pick at that tier before the other tiers claim cards
  for (const t of tOrder)
    rows.forEach(L => {
      const p = L.opts[t];
      if (!p) return;
      if (!p.held && used.has(p.add) && used.get(p.add) !== L) {
        const r = nextFor(L, t, new Set([p.add]));
        if (r) L.opts[t] = r;
        else delete L.opts[t];
      }
      if (L.opts[t]) used.set(L.opts[t].add, L);
    });
  const tidyRow = L => {
    // one card per row: a cheaper tier showing the Apex card falls back to it (the row shows each card once); a pick that
    // would lower power on this scale (a casual pick can) takes the next best card or leaves the tier to the one above
    for (const t of ['mid', 'budget']) {
      const p = L.opts[t];
      if (!p || p.held) continue;
      if (p.dScore < SCORE_MIN && !UP.strKeepNeg) {
        const r = nextFor(L, t, new Set(Object.values(L.opts).map(x => x.add)));
        if (r) L.opts[t] = r;
        else delete L.opts[t];
      }
    }
    // Apex stays the strongest after every replacement
    for (const t of ['mid', 'budget']) {
      const p = L.opts[t],
        ap = L.opts.apex;
      if (p && (!ap || (!ap.held && p.dScore > ap.dScore))) L.opts.apex = Object.assign({}, p, {t: 'apex'});
    }
    if (L.opts.mid && L.opts.apex && L.opts.mid.add === L.opts.apex.add && !L.opts.mid.held) delete L.opts.mid;
    if (L.opts.budget && [L.opts.apex, L.opts.mid].some(x => x && x.add === L.opts.budget.add) && !L.opts.budget.held) delete L.opts.budget;
    for (const t of ['apex', 'mid', 'budget']) if (L.opts[t]) used.set(L.opts[t].add, L);
    L.gain = L.opts.apex ? L.opts.apex.dScore : Math.max(...Object.values(L.opts).map(p => p.dScore));
  };
  for (const L of rows) {
    tidyRow(L);
    yield;
  }
  rows = rows.filter(L => L.opts.apex || L.opts.mid || L.opts.budget);
  // the list: each tier's strongest UP.strRows rows, in the deck's own tier order
  {
    const keep = new Set();
    for (const t of ['apex', 'mid', 'budget'])
      rows
        .filter(L => showP(L, t))
        .sort((a, b) => keyT(b, t) - keyT(a, t))
        .slice(0, UP.strRows)
        .forEach(L => keep.add(L));
    const chosen = L => Object.values(L.opts).some(p => p.held); // an alternative the player chose keeps its row, however it ranks
    rows = rows.filter(L => keep.has(L) || chosen(L));
    rows.forEach(L => (L.rk = {apex: keyT(L, 'apex'), mid: keyT(L, 'mid'), budget: keyT(L, 'budget')}));
    rows.sort((a, b) => b.rk[dt] - a.rk[dt]);
  }
  const TC = d.stick && typeof themeCtx === 'function' ? themeCtx(d) : null,
    aimsT = (d.aims || []).filter(a => a !== 'tribal'),
    tribe = ctxOf(d).tribe,
    onTheme = c => !!TC && (!!themeOf(c, TC) || aimsT.some(a => matchAim(c, a, tribe) >= 0.7) || (!!tribe && matchAim(c, 'tribal', tribe) >= 0.7));
  // every on-theme card the deck allows (not only the strongest cards), worked out once
  let TP = null;
  const themePool = () => TP || (TP = LIB.filter(c => ok(c) && onTheme(c)));
  // alternatives: the next strongest cards for the slot at each tier's price, up to three, each keeping at least half the
  // pick's gain; the strongest card measured for the slot is the row's Highest score card
  const altRow = L => {
    const cutC = find(L.cut),
      names = new Set(Object.values(L.opts).map(p => p.add)),
      C = P.pool
        .filter(c => fits(cutC, c))
        .map(c => ({c, g: gain(L.cut, c.n)}))
        .filter(x => x.g > SCORE_MIN)
        .sort((a, b) => b.g - a.g);
    L.alts = {apex: [], mid: [], budget: []};
    for (const t of ['apex', 'mid', 'budget']) {
      const tp = L.opts[t] || L.opts.mid || L.opts.apex;
      if (!tp) continue;
      L.alts[t] = C.filter(x => !names.has(x.c.n) && priceOk(x.c, t) && x.g >= 0.5 * tp.dScore && x.g <= tp.dScore + 1e-9)
        .slice(0, 3)
        .map(x => ({n: x.c.n, p: x.c.p, dScore: x.g, inc: inc(x.c), vs: tp.add, vsScore: tp.dScore, str: true}));
    }
    const top = C.find(x => upMaxOk(d, x.c));
    L.top = top ? {n: top.c.n, p: top.c.p, dScore: top.g, inc: inc(top.c)} : null;
    if (UP.oneM) L._C = C;
    // Stick to the theme: the slot's strongest on-theme cards, for stickTheme to choose from
    if (d.stick)
      L.finds = themePool()
        .filter(c => fits(cutC, c))
        .map(c => ({c, g: gain(L.cut, c.n)}))
        .filter(x => x.g > SCORE_MIN)
        .sort((a, b) => b.g - a.g)
        .slice(0, 4)
        .map(x => ({n: x.c.n, dScore: x.g}));
  };
  for (const L of rows) {
    altRow(L);
    yield;
  }
  // One measure (UP.oneM): every pick, alternative and Highest score card is measured on the power bar (barGainFn); only swaps
  // that raise it are offered, and the chip is that change.
  //   1 (check): the strength builds still choose; a pick that doesn't raise the bar gives way to the next of its alternatives
  //     (strength order) that does, else the tier is left out
  //   2 (score ranks): the strength builds shortlist the cards for each slot (the pick, its alternatives and the next UP.oneK
  //     strongest that fit at the tier's price); the one that raises the bar most is the pick, and rows are ordered by it
  const BG = UP.oneM ? barGainFn(d, SR) : null,
    MIN = upMinOf(d),
    minOf = n => (askedFor(find(n), d) ? SCORE_MIN : MIN); // a card of a kind the player asked for only has to make the deck better
  if (BG) {
    const bg = (cut, add) => BG(cut, add, 1),
      taken = new Map(); // card -> its row, as the picks stand after this pass
    rows.forEach(L => Object.values(L.opts).forEach(p => p.held && taken.set(p.add, L)));
    const free = (L, n) => !taken.has(n) || taken.get(n) === L,
      // a build's own swap can cut a job another of its swaps made up for; on its row it would leave the deck short
      jobOk = (cut, n) => !find(cut) || !cutLosesJob(find(cut), find(n), A0);
    // UP.oneBest (owner, 23 Nov: "Apex = biggest gain"): each tier's shortlist (its pick, its alternatives and the next UP.oneK
    // strongest cards for the slot at its price) is taken before any tier is re-picked; a tier chooses among its own and every
    // cheaper tier's shortlist (the price ranges nest), so Apex >= Mid >= Budget in bar gain on every row
    // 2 (lift only): the strength pick stays unless a cheaper tier's pick on the row raises the bar more (it then shows there too)
    // 3 (owner, 23 Nov: "(b) for Apex only"): Mid and Budget are picked as 2 (strength picks, lifted only by a cheaper tier's);
    // Apex takes the card of every tier's shortlist at its price that raises the bar most: on an Apex deck in the pick pass (it
    // picks first, as 1), on a Mid or Budget deck after the others, so each row's Mid and Budget keep the card they show (their
    // own pick, else the cheap Apex strength pick they fall back to) and Apex takes no card from another row
    const LIFT = UP.oneM === 1 && !!UP.oneBest,
      BEST = LIFT && UP.oneBest !== 2,
      APEX3 = LIFT && UP.oneBest === 3 && dt !== 'apex',
      bestT = t => BEST && (UP.oneBest !== 3 || (t === 'apex' && dt === 'apex')),
      tierS = ['apex', 'mid', 'budget'];
    // UP.agPop: the slot's cards this commander's players run most (that fit and raise power on the strength scale) join each
    // tier's shortlist, so a popular card that also raises the bar can win
    const popOf = n => inc(find(n)),
      popC = (C, t) => (UP.agPop ? C.filter(x => priceOk(x.c, t) && popOf(x.c.n) > 0).sort((a, b) => popOf(b.c.n) - popOf(a.c.n) || b.g - a.g).slice(0, UP.agPop).map(x => x.c.n) : []);
    if (BEST)
      rows.forEach(L => {
        const C = L._C || [];
        L._S = {};
        for (const t of tierS)
          L._S[t] = (L.opts[t] ? [L.opts[t].add] : []).concat((L.alts[t] || []).map(a => a.n), C.filter(x => priceOk(x.c, t)).slice(0, UP.oneK || 6).map(x => x.c.n), popC(C, t));
      });
    for (const t of tOrder) {
      const barRow = L => {
        const p = L.opts[t];
        if (!p) return;
        if (p.held) {
          // an alternative the player chose stays while it still makes the deck better; one that would now make it worse gives way
          // (owner, 24 Dec: "Cards shouldn't ever be suggested as upgrades if they make a deck worse")
          const g = bg(L.cut, p.add);
          if (g != null && g >= SCORE_MIN) {
            p.sGain = p.dScore;
            p.dScore = p.gain = g;
            p.bar = true;
            return;
          }
          p.held = false;
          if (taken.get(p.add) === L) taken.delete(p.add);
        }
        const C = L._C || [];
        let names = [p.add].concat(UP.oneSub === 0 && UP.oneM === 1 ? [] : (L.alts[t] || []).map(a => a.n));
        if (UP.oneM === 2) names = names.concat(C.filter(x => priceOk(x.c, t)).slice(0, UP.oneK || 6).map(x => x.c.n));
        if (bestT(t)) names = [].concat(...tierS.slice(tierS.indexOf(t)).map(x => L._S[x]));
        names = [...new Set(names)].filter(n => free(L, n) && find(n) && priceOk(find(n), t) && jobOk(L.cut, n));
        const m = names.map(n => ({n, g: bg(L.cut, n), s: gain(L.cut, n)})).filter(x => x.g != null && x.g >= minOf(x.n));
        if (UP.oneM === 2 || bestT(t)) m.sort((a, b) => b.g - a.g);
        const b = m[0];
        if (!b) {
          delete L.opts[t];
          return;
        }
        L.opts[t] = Object.assign(pick(L.cut, b.n, t), {dScore: b.g, gain: b.g, sGain: b.s, bar: true});
        taken.set(b.n, L);
        L.alts[t] = m
          .filter(x => x !== b && x.g >= 0.5 * b.g)
          .slice(0, 3)
          .map(x => ({n: x.n, p: find(x.n).p, dScore: x.g, inc: inc(find(x.n)), vs: b.n, vsScore: b.g, str: true, bar: true}));
      };
      for (const L of rows) {
        barRow(L);
        yield;
      }
    }
    if (APEX3) {
      const apexRow = L => {
        if (L.opts.apex && L.opts.apex.held) return;
        // Mid and Budget as the row shows them now (tierPick), Mid lifted to Budget's card when that raises the bar more
        for (const t of ['mid', 'budget']) {
          const p = L.opts[t] && L.opts[t].held ? null : tierPick(L, t);
          if (p && p !== L.opts[t]) L.opts[t] = Object.assign({}, p, {t});
        }
        const mp = L.opts.mid,
          bp = L.opts.budget;
        if (bp && (!mp || !mp.held) && priceOk(find(bp.add), 'mid') && (!mp || bp.dScore > mp.dScore)) L.opts.mid = Object.assign({}, bp, {t: 'mid'});
        const own = new Set(Object.values(L.opts).map(p => p.add)),
          names = [...new Set([...own].concat(...tierS.map(x => (L._S && L._S[x]) || [])))].filter(n => (own.has(n) || free(L, n)) && find(n) && priceOk(find(n), 'apex') && jobOk(L.cut, n)),
          m = names
            .map(n => ({n, g: bg(L.cut, n), s: gain(L.cut, n)}))
            .filter(x => x.g != null && x.g >= minOf(x.n))
            .sort((a, b) => b.g - a.g),
          b = m[0];
        if (!b) return;
        if (L.opts.apex && L.opts.apex.add !== b.n && ![L.opts.mid, L.opts.budget].some(x => x && x.add === L.opts.apex.add)) taken.delete(L.opts.apex.add);
        L.opts.apex = Object.assign(pick(L.cut, b.n, 'apex'), {dScore: b.g, gain: b.g, sGain: b.s, bar: true});
        taken.set(b.n, L);
        L.alts.apex = m
          .filter(x => x !== b && !own.has(x.n) && x.g >= 0.5 * b.g)
          .slice(0, 3)
          .map(x => ({n: x.n, p: find(x.n).p, dScore: x.g, inc: inc(find(x.n)), vs: b.n, vsScore: b.g, str: true, bar: true}));
      };
      for (const L of rows) {
        apexRow(L);
        yield;
      }
    }
    const lastRow = L => {
      // Apex stays the row's best on this measure (2) / strongest pick (1); each card once on a row
      for (const t of ['mid', 'budget']) {
        const p = L.opts[t],
          ap = L.opts.apex;
        if (p && (!ap || (!ap.held && (UP.oneM === 2 || LIFT ? p.dScore > ap.dScore : p.sGain > ap.sGain)))) L.opts.apex = Object.assign({}, p, {t: 'apex'});
      }
      // BEST: each tier shows the row's biggest gain at its price: a dearer tier's pick that fits a cheaper tier's price and
      // raises the bar more is that tier's card too (shown once, below); a held pick stays
      // 3: Mid and Budget take only a cheaper tier's pick (Mid Budget's), so they keep their own strength picks otherwise
      if (LIFT)
        for (const t of ['mid', 'budget']) {
          const p = L.opts[t];
          if (p && p.held) continue;
          const b = (UP.oneBest === 3 ? tierS.slice(tierS.indexOf(t) + 1).map(x => L.opts[x]).filter(Boolean) : Object.values(L.opts))
            .filter(x => x !== p && priceOk(find(x.add), t) && (!p || x.dScore > p.dScore))
            .sort((x, y) => y.dScore - x.dScore)[0];
          if (b) L.opts[t] = Object.assign({}, b, {t});
        }
      if (L.opts.mid && L.opts.apex && L.opts.mid.add === L.opts.apex.add && !L.opts.mid.held) delete L.opts.mid;
      if (L.opts.budget && [L.opts.apex, L.opts.mid].some(x => x && x.add === L.opts.budget.add) && !L.opts.budget.held) delete L.opts.budget;
      // 3: a card at Budget price the row shows for Budget (its own pick, else a cheap Apex card) that raises the bar more than
      // Mid's pick is Mid's card too, so Mid >= Budget
      if (UP.oneBest === 3 && LIFT && !(L.opts.mid && L.opts.mid.held)) {
        const bp = tierPick(L, 'budget'),
          mp = tierPick(L, 'mid');
        if (bp && mp && bp.dScore > mp.dScore) {
          if (L.opts.apex && L.opts.apex.add === bp.add) delete L.opts.mid;
          else {
            L.opts.mid = Object.assign({}, bp, {t: 'mid'});
            if (L.opts.budget && L.opts.budget.add === bp.add && !L.opts.budget.held) delete L.opts.budget;
          }
        }
      }
      // Alternatives follow the picks as they now stand (a tier's pick may have moved up to Apex or been dropped as a repeat, which
      // leaves its alternatives measured against a pick that is no longer shown): each is measured again on the bar against the pick
      // its tier now shows (its own, else the Mid or Apex one), keeps at least half its gain, and is no card the row picks.
      {
        const used = new Set(Object.values(L.opts).map(p => p.add));
        for (const t of ['apex', 'mid', 'budget']) {
          const tp = L.opts[t] || L.opts.mid || L.opts.apex;
          L.alts[t] = !tp
            ? []
            : (L.alts[t] || [])
                .filter(a => !used.has(a.n))
                .map(a => ({a, g: bg(L.cut, a.n)}))
                .filter(x => x.g != null && x.g >= minOf(x.a.n) && x.g >= 0.5 * tp.dScore - 1e-9)
                .map(x => Object.assign(x.a, {dScore: x.g, vs: tp.add, vsScore: tp.dScore, bar: true}));
        }
      }
      // Budget and Mid on every upgrade (owner, 27 Dec: "The app also no longer shows budget and mid options for upgrades"): a row
      // with an Apex pick and no card of its own at a cheaper level (none at that price, or the Apex card itself costs under it) takes
      // the best other card at that price that fits the plan and makes the deck better (at least UP.lvMin; the row itself still
      // earned its place with UP.upMin). tierPick (Apply all) still takes the row's strongest card at the price.
      if (UP.lvMin && L.opts.apex)
        for (const t of ['mid', 'budget']) {
          if (L.opts[t]) continue;
          // _C holds only cards that fit the slot and the plan, strongest first: UP.lvK of them are measured, fewer once a full-size
          // upgrade (UP.upMin) is among the first four, as each one costs the page a measurement
          const C = (L._C || []).filter(x => priceOk(x.c, t) && !taken.has(x.c.n) && !Object.values(L.opts).some(p => p.add === x.c.n)).slice(0, UP.lvK);
          const top = (t === 'budget' && L.opts.mid) || L.opts.apex; // never above the dearer level's own pick
          let b = null;
          for (let i = 0; i < C.length && !(i >= 4 && b && b.g >= MIN); i++) {
            const g = bg(L.cut, C[i].c.n);
            if (g != null && g >= UP.lvMin && g <= top.dScore + 1e-9 && (!b || g > b.g)) b = {n: C[i].c.n, s: C[i].g, g};
          }
          if (!b) continue;
          L.opts[t] = Object.assign(pick(L.cut, b.n, t), {dScore: b.g, gain: b.g, sGain: b.s, bar: true, lv: true});
          taken.set(b.n, L);
          // it is no alternative any more, and this level's alternatives stand against it
          for (const k of Object.keys(L.alts)) L.alts[k] = (L.alts[k] || []).filter(a => a.n !== b.n);
          L.alts[t].forEach(a => ((a.vs = b.n), (a.vsScore = b.g)));
        }
      const ps = Object.values(L.opts);
      L.gain = L.opts.apex ? L.opts.apex.dScore : ps.length ? Math.max(...ps.map(p => p.dScore)) : 0;
      // Highest score: the measured card that raises the bar most
      const all = ps.map(p => ({n: p.add, g: p.dScore})).concat(...Object.values(L.alts).map(A => A.map(a => ({n: a.n, g: a.dScore})))),
        tp = all.sort((a, b) => b.g - a.g)[0];
      L.top = tp ? {n: tp.n, p: find(tp.n).p, dScore: tp.g, inc: inc(find(tp.n))} : null;
      if (UP.dbgC) {
        // measurement only (bench probes): every card measured on the bar for this row
        L._dbg = [];
        for (const [k, g] of BG.ctx.memo) {
          const [c, n, q] = k.split('>');
          if (c === L.cut && q === '1' && g != null) L._dbg.push({n, g, s: gain(L.cut, n)});
        }
        L._dbg.sort((a, b) => b.g - a.g);
      }
      delete L._C;
      delete L._S;
    };
    for (const L of rows) {
      lastRow(L);
      yield;
    }
    rows = rows.filter(L => L.opts.apex || L.opts.mid || L.opts.budget);
    if (UP.oneM === 2) {
      rows.forEach(L => (L.rk = {apex: (tierPick(L, 'apex') || {}).dScore || -1e9, mid: (tierPick(L, 'mid') || {}).dScore || -1e9, budget: (tierPick(L, 'budget') || {}).dScore || -1e9}));
      rows.sort((a, b) => b.rk[dt] - a.rk[dt]);
    }
    // the picks as they now stand (a pick that gave way to an alternative took that card): spare-land rows below must not repeat them
    used.clear();
    rows.forEach(L => Object.values(L.opts).forEach(p => used.set(p.add, L)));
    R.barMs = BG.ctx.ms;
    R.barN = BG.ctx.n;
  }
  // spare lands (a deck over its land target) come from the regular list, measured on this scale
  // a spare basic for a row whose tapped land no spell beats: a basic the deck runs more than one of (spareLands' rule) that no
  // other row cuts
  const spareBasic = () => {
    const cutN = new Map();
    rows.concat((R.paths || []).filter(L => L.spare)).forEach(L => isBasic(L.cut) && cutN.set(L.cut, (cutN.get(L.cut) || 0) + 1));
    const e = d.cards
      .filter(x => !x.l && isBasic(x.n))
      .sort((a, b) => b.q - a.q)
      .find(x => x.q > 1 && !cutN.has(x.n)); // one row per card cut (rows are keyed by their cut)
    return e ? e.n : null;
  };
  const spare = (R.paths || [])
    .filter(L => L.spare && !rows.some(x => x.cut === L.cut))
    .map(L => {
      Object.values(L.opts).forEach(p => {
        p.dScore = gain(p.cut || L.cut, p.add);
        p.str = true;
      });
      return L;
    })
    .filter(L => {
      // a card already picked on another row, or one that doesn't raise power, is not offered here
      const fill = (cut, O0) => {
        const O = {};
        for (const t of Object.keys(O0)) {
          const p = Object.assign({}, O0[t], {cut, dScore: gain(cut, O0[t].add), str: true});
          if (!used.has(p.add) && p.dScore >= SCORE_MIN && planSwapOk(find(cut), find(p.add), d) && (!BG || BG(cut, p.add, 1) >= minOf(p.add))) {
            O[t] = p;
            continue;
          }
          // its card went to another row (or doesn't raise power): the strongest spell that fits the plan for the spare land at that
          // tier's price; on the power bar, the best of the strongest few (one alone was often too small there and the row was lost)
          const M = P.pool
            .filter(c => !tags(c).land && !used.has(c.n) && !Object.values(O).some(x => x.add === c.n) && (t === 'apex' || (c.p != null && underCap(c.p, t))))
            .map(c => ({c, g: gain(cut, c.n)}))
            .filter(x => x.g >= SCORE_MIN && planSwapOk(find(cut), x.c, d))
            .sort((x, y) => y.g - x.g);
          let b = M[0];
          if (BG)
            b = M.slice(0, UP.lvK)
              .map(x => ({c: x.c, g: x.g, w: BG(cut, x.c.n, 1)}))
              .filter(x => x.w != null && x.w >= minOf(x.c.n))
              .sort((x, y) => y.w - x.w)[0];
          if (b) O[t] = Object.assign({}, p, {add: b.c.n, dScore: b.g, gain: b.g, why: ['Card strength: uses a spare land'], str: true});
        }
        return O;
      };
      let O = fill(L.cut, L.opts);
      // owner, 22 Nov (option a): a spare tapped land this commander's players often run can be worth about as much as any
      // spell on this scale; the row then cuts one of the deck's spare basics instead (still one row per extra land, tapped
      // lands first), so a deck over its land target is still offered its best spell
      if (!Object.keys(O).length && !isBasic(L.cut)) {
        const b = spareBasic();
        if (b) {
          O = fill(b, L.opts);
          if (Object.keys(O).length) {
            const cw = 'Spare land (' + A0.lands + ' lands, about ' + A0.T.lands + ' needed)';
            Object.values(O).forEach(p => (p.cutWhy = [cw]));
            L.cut = b;
          }
        }
      }
      L.opts = O;
      const ps = Object.values(L.opts);
      ps.forEach(p => used.set(p.add, L));
      return ps.length > 0;
    });
  if (BG)
    spare.forEach(L => {
      for (const t of Object.keys(L.opts)) {
        const p = L.opts[t],
          g = BG(p.cut || L.cut, p.add, 1);
        if (g == null || g < minOf(p.add)) delete L.opts[t];
        else Object.assign(p, {sGain: p.dScore, dScore: g, gain: g, bar: true});
      }
    });
  R.paths = rows.concat(spare.filter(L => Object.keys(L.opts).length));
  // a deck that needs several colours at once (generator.js multiNeed): its spare basics may each give way to a land making two or more
  // of them, one row per basic, when the practice games agree (owner, 31 Dec)
  if (BG && multiNeed(d))
    multiLandSwaps(d).forEach(({cut, adds}) => {
      if (R.paths.some(L => L.cut === cut)) return;
      const free = adds.filter(c => !used.has(c.n) && ok(c)),
        M = [...new Set(free.slice(0, 4).concat(free.filter(c => priceOk(c, 'budget')).slice(0, 3)))].map(c => ({c, g: BG(cut, c.n, 1)})).filter(x => x.g != null && x.g >= UP.multiMin).sort((a, b) => b.g - a.g),
        O = {};
      for (const t of ['apex', 'mid', 'budget']) {
        const m = M.find(x => priceOk(x.c, t));
        if (m && !Object.values(O).some(p => p.add === m.c.n)) O[t] = Object.assign(pick(cut, m.c.n, t), {gain: m.g, dScore: m.g, bar: true, mana: true, why: ['Makes two or more of your colors'], cutWhy: ['Makes only one color']});
      }
      const top = O.apex || O.mid || O.budget;
      if (!top) return;
      Object.values(O).forEach(p => used.set(p.add, 1));
      const L = {cut, opts: O, none: false, gain: top.dScore, str: true, ranked: true, multi: true},
        i = R.paths.findIndex(x => !x.spare && ((x.opts.apex || x.opts.mid || x.opts.budget || {}).dScore || 0) < top.dScore);
      R.paths.splice(i < 0 ? R.paths.length : i, 0, L);
    });
  // every other swap the list shows (health-alert fixes, alternatives) is measured on the same scale; one that would lower
  // deck power is not offered as an upgrade (fixes the deck needs anyway, like an illegal card, stay)
  const seenObj = new Set(),
    walk = o => {
      if (!o || typeof o !== 'object' || seenObj.has(o)) return;
      seenObj.add(o);
      if (typeof o.cut === 'string' && typeof o.add === 'string' && !o.str) {
        o.dScore = BG ? BG(o.cut, o.add, o.q || 1) : gain(o.cut, o.add) * (o.q || 1);
        o.str = true;
        if (BG) o.bar = true;
      }
      for (const v of Array.isArray(o) ? o : Object.values(o)) walk(v);
    };
  for (const k of ['fixes', 'fills', 'drops', 'smart']) walk(R[k]);
  for (const k of ['fills', 'smart']) if (Array.isArray(R[k])) R[k] = R[k].filter(p => !p || typeof p.dScore !== 'number' || p.dScore >= 0);
  // Stick to the theme (a deck setting): each row's pick becomes its strongest on-theme card that still raises power
  if (d.stick && typeof stickTheme === 'function')
    try {
      stickTheme(d, R);
      // a row with no on-theme card that raises power leaves the list while the setting is on (spare-land rows stay)
      R.paths = R.paths.filter(L => {
        // a spare-land row keeps only its on-theme picks
        if (L.spare) for (const t of Object.keys(L.opts)) if (!onTheme(find(L.opts[t].add))) delete L.opts[t];
        return Object.values(L.opts).some(p => p && onTheme(find(p.add)));
      });
    } catch (e) {}
  R.str = true;
  return R;
}
