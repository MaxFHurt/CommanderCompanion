// ---------- V4 Phase 05: Guided and Apex generation (design https://claude.ai/artifact/2R2Ak8ejyKuGfZSqtx9hA6) ----------
// Step 1 (UP.gPrio, off): the Deck Architect's twelve priority sliders move the build. Each slider scales a weight or a count
// the generator already has; level 2 is today's value, so a contract with every slider at 2 builds the same deck as before,
// and with UP.gPrio off nothing here is read at all.
//   quality          play rank, staples, tournament staples                    (card score)
//   cmdSynergy       this commander's players' synergy, its themes and engine  (card score)
//   deckSynergy      the deck's chosen strategies                              (card score)
//   manaEfficiency   expensive cards cost more                                 (card score)
//   manaBase         tapped lands cost more, lands making 2+ colours gain      (card score, lands)
//   consistency      tutors                                                    (card score)
//   speed            fast mana and cheap plays; ramp count                     (card score, targets)
//   cardAdvantage    draw count                                                (targets)
//   interaction      removal and board wipe counts                             (targets)
//   protection       protection count and value                               (targets, card score)
//   recovery         cards that bring things back                              (card score)
//   competitive      Game Changers, finishers                                  (card score, targets)
// GP_W: how much a weight moves per level; GP_T: how much a count moves; GP_K: the size of the added terms (score points per
// step of GP_W). All to be set by measurement on the 32-deck benchmark before UP.gPrio is proposed.
const GP_W = [0.4, 0.7, 1, 1.35, 1.8];
const GP_T = [0.5, 0.75, 1, 1.25, 1.5];
const GP_K = {eff: 1.2, base: 3, tutor: 4, speed: 1, fast: 4, prot: 3, rec: 4, eng: 3};
const GP_REC_RE = /return (?:target|up to \w+ target|all|each|a|an|two|three|it|that card|them)\b[^.]*\bfrom (?:your|a|any|their) graveyard to (?:the battlefield|your hand)|\bfrom your graveyard to the battlefield/i;
function gpOn(d) {
  return !!(UP.gPrio && d && d.contract && d.contract.v === 2 && d.contract.priorities);
}
function gpLevel(d, p) {
  const l = d.contract.priorities[p];
  return Number.isInteger(l) && l >= 0 && l <= 4 ? l : 2;
}
// The factor a slider puts on a weight (1 at level 2, and always 1 with the setting off or no Architect contract).
function gpF(d, p) {
  return gpOn(d) ? GP_W[gpLevel(d, p)] : 1;
}
// The same for a count (role targets).
function gpT(d, p) {
  return gpOn(d) ? GP_T[gpLevel(d, p)] : 1;
}
// What of the sliders the memoised card score depends on (upgrades.js baseScore key): '' when nothing is moved.
function gpSig(d) {
  const e = geSig(d);
  if (!gpOn(d)) return e;
  const s = ARCH_PRIOS.map(p => gpLevel(d, p)).join('');
  return (s === '222222222222' ? '' : s) + e;
}
// Step 2a (UP.gEmph, off): colour emphasis. The Architect stores a level 0-4 per colour (0 = none); a spell gains by the mean
// level of its colours, so the deck leans toward the emphasised colours and its lands follow the spells (manaPlan reads the
// pips). Colourless cards and lands are not moved.
const GE_W = [0, 0.3, 0.6, 1, 1.5]; // (4 points at level 4 turned 9 blue spells into 40 of 63 in Atraxa, 7 Dec: far too strong)
function geSig(d) {
  const e = UP.gEmph && d && d.contract && d.contract.v === 2 && d.contract.emphasis;
  if (!e) return '';
  const s = ['W', 'U', 'B', 'R', 'G'].map(x => (Number.isInteger(e[x]) && e[x] > 0 && e[x] <= 4 ? e[x] : 0)).join('');
  return s === '00000' ? '' : '#e' + s;
}
function geCard(c, d) {
  const s = geSig(d);
  if (!s || !c.ci || !c.ci.length || tags(c).land) return 0;
  const col = (c.c && c.c.length ? c.c : c.ci).filter(x => 'WUBRG'.includes(x));
  if (!col.length) return 0;
  return col.reduce((a, x) => a + GE_W[+s['WUBRG'.indexOf(x) + 2]], 0) / col.length;
}
// The terms a slider adds to a card's score that no existing weight carries (0 for every slider at 2).
function gpCard(c, d, ctx) {
  const em = geCard(c, d);
  if (!gpOn(d) || gpSig(d) === geSig(d)) return em;
  const tg = tags(c),
    o = c.o || '',
    g = p => GP_W[gpLevel(d, p)] - 1;
  let s = 0;
  if (tg.land) {
    const b = g('manaBase');
    if (b && !isBasic(c.n)) {
      if (/enters (?:the battlefield )?tapped\.|onto the battlefield tapped/i.test(o) && !/enters (?:the battlefield )?tapped unless/i.test(o)) s -= b * GP_K.base;
      else if ((o.match(/\{[WUBRG]\}/g) || []).filter((x, i, a) => a.indexOf(x) === i).length >= 2 || /mana of any (?:one )?color/i.test(o)) s += b * GP_K.base * 0.5;
    }
    return s;
  }
  s += em;
  // the curve terms pull down only: below level 2 they let go a little (a quarter as far), they never reward expensive cards
  const mv = Math.min(8, c.cmc || 0),
    dn = p => (g(p) < 0 ? g(p) / 4 : g(p));
  s -= dn('manaEfficiency') * GP_K.eff * Math.max(0, mv - 3);
  s += dn('speed') * GP_K.speed * (2.5 - Math.min(5, mv)) + (FAST_MANA.has(c._n) ? g('speed') * GP_K.fast : 0);
  if (tg.roles.has('tutor')) s += g('consistency') * GP_K.tutor;
  if (tg.roles.has('protect')) s += g('protection') * GP_K.prot;
  if (GP_REC_RE.test(o)) s += g('recovery') * GP_K.rec;
  if (ctx && ctx.engine) {
    const f = engineFit(c, ctx.engine);
    if (f && f.v) s += g('cmdSynergy') * GP_K.eng * f.v;
  }
  return s;
}
// Role counts under the sliders (library.js targetsOf, Commander): draw by card advantage, removal and wipes by interaction,
// ramp by speed (half as far: mana is needed at any speed). Kept inside the limits the play-rate targets use.
function gpTargets(d, T) {
  if (!gpOn(d)) return T;
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  T.draw = cl(T.draw * gpT(d, 'cardAdvantage'), 3, 22);
  T.removal = cl(T.removal * gpT(d, 'interaction'), 2, 14);
  T.wipe = cl(T.wipe * gpT(d, 'interaction'), 0, 6);
  T.ramp = cl(T.ramp * (1 + (gpT(d, 'speed') - 1) / 2), 4, 22);
  return T;
}
// Finishers and protection the fill keeps room for (upgrades.js recommend RN), under the sliders. With a slider above 2 and no
// play-rate numbers, the fixed starting counts (UP.rnFin, UP.rnProt) are the base.
function gpRoutes(d, RN) {
  if (!gpOn(d)) return RN;
  const fc = gpT(d, 'competitive'),
    pr = gpT(d, 'protection');
  if (!RN) {
    if (fc <= 1 && pr <= 1) return RN;
    RN = {fin: fc > 1 ? UP.rnFin : 0, prot: pr > 1 ? UP.rnProt : 0};
  }
  return {fin: Math.max(0, Math.min(16, Math.round(RN.fin * fc))), prot: Math.max(0, Math.min(12, Math.round(RN.prot * pr)))};
}
// Step 2b (UP.gCombo, off): Combos Wanted. A finished build with no complete winning combo takes the best one its rules allow:
// the fewest cards to add, then the combo most decks play. Every piece passes the deck's own checks (legal, colours, price
// level, excluded cards, the contract's hard rules). The pieces replace the deck's weakest spells that may give up a slot:
// never a locked or required card, a critical staple, a land, or a job (ramp, draw, removal, wipes) at or under its count.
// Returns {names, added, cut} for the explanation, or null when nothing was wanted or nothing fits.
const GC_MAX = 3; // most cards a wanted combo may add
function gcWanted(d) {
  const k = d.contract;
  if (!UP.gCombo || !k || k.v !== 2 || !k.combos || k.combos.mode !== 'wanted' || d.format !== 'commander') return null;
  if (typeof COMBOS === 'undefined' || !COMBOS.list || !COMBOS.list.length) return null;
  const ctx = ctxOf(d),
    id = ctx.ident,
    cur = combosOf(d, id).full.filter(x => x.win);
  if (cur.length) return {names: cur[0].names.slice(), added: [], cut: []};
  const have = new Set(d.cards.map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf))),
    dis = new Set((d.dismissed || []).map(keyOf)),
    req = new Set((k.required || []).map(norm)),
    okPiece = c => !!c && legalIn(c, 'commander') && c.ci.every(z => id.includes(z)) && !dis.has(c._k) && !isBasic(c.n) && (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget')) && mustOk(c, d);
  let best = null;
  for (const x of COMBOS.list) {
    if (!x.win || !x.ci.split('').every(z => z === 'C' || id.includes(z))) continue;
    const miss = x.keys.filter(q => !have.has(q));
    if (!miss.length || miss.length > GC_MAX) continue;
    if (best && (miss.length > best.miss.length || (miss.length === best.miss.length && (x.decks || 0) <= (best.x.decks || 0)))) continue;
    const cs = miss.map(q => find(x.names[x.keys.indexOf(q)]));
    if (!cs.every(okPiece)) continue;
    best = {x, miss, cs};
  }
  if (!best) return null;
  // room: the weakest spells that may go
  const A = analyze(d),
    piece = new Set(best.x.keys),
    spare = {};
  for (const r in A.roles) spare[r] = A.roles[r] - A.T[r];
  const rows = d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(r => r.c && !tags(r.c).land && !r.e.l && !req.has(r.c._n) && !CORE.has(r.c._n) && !piece.has(r.c._k))
    .map(r => ({e: r.e, c: r.c, s: baseScore(r.c, d, ctx).s}))
    .sort((a, b) => a.s - b.s);
  const cut = [];
  for (const r of rows) {
    if (cut.length >= best.cs.length) break;
    const jobs = [...tags(r.c).roles].filter(j => j in spare);
    if (jobs.some(j => spare[j] <= 0)) continue;
    jobs.forEach(j => spare[j]--);
    cut.push(r.e.n);
  }
  if (cut.length < best.cs.length) return null;
  cut.forEach(n => cutCard(d, n, 1));
  best.cs.forEach(c => addCard(d, c.n, 1));
  return {names: best.x.names.slice(), added: best.cs.map(c => c.n), cut};
}
// Step 1b (UP.gPrio): the strength finish keeps what the sliders asked for. strFinish (strength.js) swaps a generated deck
// toward its strength build, which knows nothing of the sliders: measured on Korvold with play data (7 Dec), draw went
// 8 / 7 / 10 and removal 9 / 9 / 9 across levels 0 / 2 / 4, where the build itself had made 7 / 10 / 15 and 5 / 8 / 13.
// A swap is refused when it moves a job against its slider: a counted job (draw, removal, wipes, ramp) across its count, or a
// raised slider's cards (protection, tutors, recursion, cheap plays) out for cards without them.
function gpSwapOk(d, cut, add) {
  if (!gpOn(d) || !gpSig(d).replace(/#e.*/, '')) return true;
  const a = find(cut),
    b = find(add);
  if (!a || !b || tags(a).land || tags(b).land) return true;
  const A = analyze(d),
    ra = tags(a).roles,
    rb = tags(b).roles,
    lv = p => gpLevel(d, p),
    JOB = {draw: 'cardAdvantage', removal: 'interaction', wipe: 'interaction', ramp: 'speed'};
  for (const r in JOB) {
    const l = lv(JOB[r]);
    if (l > 2 && ra.has(r) && !rb.has(r) && A.roles[r] - 1 < A.T[r]) return false;
    if (l < 2 && rb.has(r) && !ra.has(r) && A.roles[r] + 1 > A.T[r]) return false;
  }
  const prot = r => r.has('protect') || r.has('counter');
  if (lv('protection') > 2 && prot(ra) && !prot(rb)) return false;
  if (lv('consistency') > 2 && ra.has('tutor') && !rb.has('tutor')) return false;
  if (lv('recovery') > 2 && GP_REC_RE.test(a.o || '') && !GP_REC_RE.test(b.o || '')) return false;
  if ((lv('speed') > 2 || lv('manaEfficiency') > 2) && (b.cmc || 0) > (a.cmc || 0)) return false;
  return true;
}

// Step 3 (UP.gBracket, off): the Architect's bracket is a hard rule (owner, 7 Dec: "Hard rule"). A deck set to bracket 1-3
// takes no more Game Changers and extra-turn cards than the bracket allows (core.js BRACKETS), no mass land denial, and at
// brackets 1-2 no card that completes a two-card winning combo. Brackets 4-5 limit nothing. The commanders count.
function gbLimit(d) {
  const k = d && d.contract,
    b = UP.gBracket && k && k.v === 2 && d.format !== 'standard' ? +k.bracket : 0;
  return b >= 1 && b <= 3 && BRACKETS[b] ? Object.assign({b}, BRACKETS[b]) : null;
}
function gbTwoCard(c, d) {
  const L = typeof COMBOS !== 'undefined' && COMBOS.by ? COMBOS.by.get(c._k) : null;
  if (!L || !L.length) return false;
  const have = new Set((d.cards || []).map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf)));
  return L.some(x => x.win && x.keys.length <= 2 && x.keys.every(q => q === c._k || have.has(q)));
}
// May this card join the deck under its bracket? (contract.js archOk; the card itself is not counted if already in)
function gbOk(c, d) {
  const B = gbLimit(d);
  if (!B || !c || isBasic(c.n)) return true;
  const turn = BTAGS.turns.has(c._n);
  if (!B.mld && BTAGS.mld.has(c._n)) return false;
  if (c.gc || turn) {
    let gc = 0,
      tn = 0;
    (d.cards || [])
      .map(e => find(e.n))
      .concat([d.commander, d.partner].filter(Boolean).map(find))
      .forEach(x => {
        if (!x || x._k === c._k) return;
        if (x.gc) gc++;
        if (BTAGS.turns.has(x._n)) tn++;
      });
    if (c.gc && gc + 1 > B.gc) return false;
    if (turn && tn + 1 > B.turns) return false;
  }
  if (B.b <= 2 && gbTwoCard(c, d)) return false;
  return true;
}
// A finished deck brought under its bracket: while it is over, the weakest card over the limit goes (never locked, required
// or a critical staple) and the deck is refilled under the same rule. Returns the names cut.
function gbEnforce(d) {
  const B = gbLimit(d),
    out = [];
  if (!B) return out;
  const k = d.contract,
    req = new Set((k.required || []).map(norm)),
    ctx = ctxOf(d);
  for (let i = 0; i < 40; i++) {
    const bad = d.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(r => r.c && !isBasic(r.c.n) && !r.e.l && !req.has(r.c._n) && !CORE.has(r.c._n) && !gbOk(r.c, d))
      .sort((x, y) => baseScore(x.c, d, ctx).s - baseScore(y.c, d, ctx).s)[0];
    if (!bad) break;
    cutCard(d, bad.e.n, bad.e.q || 1);
    out.push(bad.e.n);
  }
  if (out.length) fillDeck(d);
  return out;
}
// What of an Architect contract a build depends on beyond the old deck fields: the reference-build cache key (score.js apexKey).
// Found 7 Dec: a bracket 4 deck built after a bracket 3 deck of the same commander took the bracket 3 reference build, since
// the key knew nothing of the contract. '' for a deck without an Architect contract, so old decks key exactly as before.
function apexSigK(d) {
  const k = d && d.contract;
  if (!k || k.v !== 2) return '';
  return JSON.stringify([k.sources || [], (k.collection || {}).level || 0, (k.combos || {}).mode || '', (k.excluded || []).length ? k.excluded : 0, (k.required || []).length ? k.required : 0, gbLimit(d) ? k.bracket : 0, gpSig(d)]);
}
