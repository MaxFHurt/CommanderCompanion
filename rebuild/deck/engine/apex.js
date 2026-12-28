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
const GP_W = [0.6, 0.8, 1, 1.2, 1.45]; // softened 7 Dec from [0.4, 0.7, 1, 1.35, 1.8]: at 4, Korvold without play data lost 12 score points
const GP_T = [0.5, 0.75, 1, 1.25, 1.5];
const GP_K = {eff: 0.8, base: 5.5, tutor: 4, speed: 1, fast: 4, prot: 3, rec: 4, eng: 2};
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
  const e = geSig(d) + (d && d.planDepth ? '#p' + d.planDepth : ''); // planfit.js: the all-in variant weighs plan cards more
  if (!gpOn(d)) return e;
  const s = ARCH_PRIOS.map(p => gpLevel(d, p)).join('');
  return (s === '222222222222' ? '' : s) + e;
}
// Step 2a: colour emphasis. The Architect stores a level 0-4 per colour (0 = none); a spell gains by the mean
// level of its colours, so the deck leans toward the emphasised colours and its lands follow the spells (manaPlan reads the
// pips). Colourless cards and lands are not moved.
const GE_W = [0, 0.3, 0.6, 1, 1.5]; // (4 points at level 4 turned 9 blue spells into 40 of 63 in Atraxa, 7 Dec: far too strong)
function geSig(d) {
  const e = d && d.contract && d.contract.v === 2 && d.contract.emphasis;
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
// A land that always enters tapped
function gpTapped(c) {
  const o = c.o || '';
  return /enters (?:the battlefield )?tapped\.|onto the battlefield tapped/i.test(o) && !/enters (?:the battlefield )?tapped unless/i.test(o);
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
      if (gpTapped(c)) s -= b * GP_K.base;
      else if ((o.match(/\{[WUBRG]\}/g) || []).filter((x, i, a) => a.indexOf(x) === i).length >= 2 || /mana of any (?:one )?color/i.test(o)) s += b * GP_K.base * 0.5;
    }
    return s;
  }
  s += em;
  // the curve terms pull down only: below level 2 they let go a little (a quarter as far), they never reward expensive cards
  const mv = Math.min(8, c.cmc || 0),
    dn = p => (g(p) < 0 ? g(p) / 4 : g(p));
  // a card that ends the game is allowed its price: half the pull (7 Dec: Kozilek on the Budget preset lost 9 of 15 finishers)
  const fk = typeof isFinisher === 'function' && isFinisher(c) ? 0.5 : 1;
  s -= dn('manaEfficiency') * GP_K.eff * fk * Math.max(0, mv - 3);
  s += dn('speed') * GP_K.speed * (mv > 2.5 ? fk : 1) * (2.5 - Math.min(5, mv)) + (FAST_MANA.has(c._n) ? g('speed') * GP_K.fast : 0);
  if (tg.roles.has('tutor')) s += g('consistency') * GP_K.tutor;
  if (tg.roles.has('protect')) s += g('protection') * GP_K.prot;
  if (GP_REC_RE.test(o)) s += g('recovery') * GP_K.rec;
  if (ctx && ctx.engine) {
    const f = engineFit(c, ctx.engine);
    if (f && f.v) s += g('cmdSynergy') * GP_K.eng * f.v;
  }
  return s;
}
// The fill's pull toward a job's count (upgrades.js recommend, bonus): a few points, which a commander's play rates outweigh, so
// with play data a raised count was never reached (7 Dec: removal stayed 9 of 12). A slider above 2 pulls its job's missing
// cards in harder; below 2 it pushes cards past the count out harder. 0 at level 2.
const GP_JOB = {draw: 'cardAdvantage', removal: 'interaction', wipe: 'interaction', ramp: 'speed'},
  GP_PULL = 12; // points per slider step
function gpJob(d, r, def) {
  if (!gpOn(d) || !GP_JOB[r] || !def) return 0;
  const l = gpLevel(d, GP_JOB[r]) - 2;
  if (r === 'ramp' && l < 0) return 0; // mana is needed at any speed
  return l > 0 && def > 0 ? GP_PULL * l : l < 0 && def < 0 ? GP_PULL * l : 0;
}
// The same pull for the ways to win and protection the fill keeps room for (competitive, protection sliders above 2)
function gpPull(d, p) {
  return gpOn(d) ? GP_PULL * Math.max(0, gpLevel(d, p) - 2) : 0;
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
const GP_FIN0 = 8,
  GP_PROT0 = 5;
function gpRoutes(d, RN) {
  if (!gpOn(d)) return RN;
  const fc = gpT(d, 'competitive'),
    pr = gpT(d, 'protection');
  if (!RN) {
    // without play-rate numbers a moved slider must not crowd out the ways to win: a floor the untouched build reaches on
    // its own (7 Dec: Korvold, Commander focused, fell from 12 finishers to 7 and from 5 protection pieces to 3)
    if (!gpSig(d).replace(/#e.*/, '')) return RN;
    RN = {fin: GP_FIN0, prot: GP_PROT0};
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
  const bl = gbLimit(d);
  if (bl && bl.b <= 2) return null; // brackets 1-2 play no two-card winning combo
  if (typeof COMBOS === 'undefined' || !COMBOS.list || !COMBOS.list.length) return null;
  const ctx = ctxOf(d),
    id = ctx.ident,
    cur = combosOf(d, id).full.filter(x => x.win);
  if (cur.length) return {names: cur[0].names.slice(), added: [], cut: []};
  const have = new Set(d.cards.map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf))),
    dis = new Set((d.dismissed || []).map(keyOf)),
    req = new Set((k.required || []).map(norm)),
    okPiece = c => !!c && legalIn(c, 'commander') && c.ci.every(z => id.includes(z)) && !dis.has(c._k) && !isBasic(c.n) && (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget')) && mustOk(c, d);
  const b = k.budget,
    own = b && b.measure === 'value' ? new Set() : typeof ARCH_OWN !== 'undefined' && ARCH_OWN ? ARCH_OWN : new Set(),
    tol = b && b.adherence === 'strict' ? 0 : b && b.tolerance != null ? +b.tolerance : 0.1,
    room = b && b.limit === 'total' && +b.total > 0 ? Math.max(0, +b.total * (1 + tol) - deckCost(Object.assign({}, d, {budget: {total: +b.total, cmdOwned: b.measure !== 'value' && !!b.commanderOwned}}), own)) : null;
  let best = null;
  for (const x of COMBOS.list) {
    if (!x.win || !x.ci.split('').every(z => z === 'C' || id.includes(z))) continue;
    const miss = x.keys.filter(q => !have.has(q));
    if (!miss.length || miss.length > GC_MAX) continue;
    if (best && (miss.length > best.miss.length || (miss.length === best.miss.length && (x.decks || 0) <= (best.x.decks || 0)))) continue;
    const cs = miss.map(q => find(x.names[x.keys.indexOf(q)]));
    if (!cs.every(okPiece)) continue;
    // a total budget: the pieces must fit in what is left of it (they replace the cheapest spells, so this is careful), never
    // leaving the budget step to cut a piece back out
    if (room != null && cs.reduce((a, c) => a + (own.has(c._n) ? 0 : c.p || 0), 0) > room) continue;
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
// Combos to steer a player toward (owner, 13 Dec: "We should also be aiming players towards combo effects"): the winning combos
// a commander can play, for Build a Deck's "Combos for ..." list. Fits the colours, every piece legal in Commander, at most
// COMBO_PICK_MAX cards besides the commanders; the commander's own combos first, then the most played. own: Set of card keys
// already in the deck (left out of the price; a deck that already holds every piece is left out). Each row: {x, cs (the
// pieces to add), usd (their price), own (commander combo), over (a piece over the price level's cap)}.
const COMBO_PICK_MAX = 4;
function comboChoices(cmd, partner, opts) {
  if (!cmd || typeof COMBOS === 'undefined' || !COMBOS.list || !COMBOS.list.length) return [];
  const o = opts || {},
    id = 'WUBRG'.split('').filter(z => cmd.ci.includes(z) || (partner && partner.ci.includes(z))),
    cmdK = new Set([cmd._k].concat(partner ? [partner._k] : [])),
    have = o.have || new Set(),
    tier = o.tier || 'apex',
    out = [];
  for (const x of COMBOS.list) {
    if (!x.win || !x.ci.split('').every(z => z === 'C' || id.includes(z))) continue;
    const rest = x.keys.filter(q => !cmdK.has(q));
    if (!rest.length || rest.length > COMBO_PICK_MAX) continue;
    const cs = x.names.filter((n, i) => !cmdK.has(x.keys[i]) && !have.has(x.keys[i])).map(n => find(n));
    if (!cs.length || cs.some(c => !c || !legalIn(c, 'commander'))) continue;
    out.push({
      x,
      cs,
      usd: cs.reduce((a, c) => a + (c.p || 0), 0),
      own: rest.length < x.keys.length,
      over: tier !== 'apex' && cs.some(c => !underCap(c.p, tier))
    });
  }
  out.sort((a, b) => b.own - a.own || (b.x.decks || 0) - (a.x.decks || 0) || a.cs.length - b.cs.length);
  return out.slice(0, o.n || 5);
}
// Two-card combo packages for a deck's Upgrades tab: winning combos the deck is two cards short of, with the commander's own
// first. Suggestions only (the player adds them). None when the deck's contract turns combos off or its bracket is 1-2; each
// piece passes the deck's own checks (colours, legal, price level, not dismissed, the contract's hard rules).
function comboPackages(d, n) {
  if (!d || d.format !== 'commander' || !d.commander) return [];
  const k = d.contract;
  if (k && k.combos && k.combos.mode === 'off') return [];
  const bl = gbLimit(d);
  if (bl && bl.b <= 2) return [];
  const ctx = ctxOf(d),
    dis = new Set((d.dismissed || []).map(keyOf)),
    have = new Set(d.cards.map(e => keyOf(e.n)));
  return comboChoices(find(d.commander), d.partner ? find(d.partner) : null, {have, tier: d.tier || 'apex', n: 40})
    .filter(r => r.cs.length === 2 && !r.over && r.cs.every(c => !dis.has(c._k) && !isBasic(c.n) && mustOk(c, d) && (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget'))))
    .slice(0, n || 2);
}
// Step 1b (UP.gPrio): the strength finish keeps what the sliders asked for. strFinish (strength.js) swaps a generated deck
// toward its strength build, which knows nothing of the sliders: measured on Korvold with play data (7 Dec), draw went
// 8 / 7 / 10 and removal 9 / 9 / 9 across levels 0 / 2 / 4, where the build itself had made 7 / 10 / 15 and 5 / 8 / 13.
// A swap is refused when it moves a job against its slider: a counted job (draw, removal, wipes, ramp) across its count, or a
// raised slider's cards (protection, tutors, recursion, cheap plays) out for cards without them.
function gpSwapOk(d, cut, add) {
  // the bracket holds too: the finish picks its swaps against the starting deck, so each is checked again as it lands
  if (gbLimit(d)) {
    const b0 = find(add),
      ck = keyOf(cut);
    if (b0 && !gbOk(b0, Object.assign({}, d, {cards: d.cards.filter(e => keyOf(e.n) !== ck)}))) return false;
  }
  if (!gpOn(d) || !gpSig(d).replace(/#e.*/, '')) return true;
  const a = find(cut),
    b = find(add);
  if (!a || !b) return true;
  if (tags(a).land || tags(b).land) return !(gpLevel(d, 'manaBase') > 2 && tags(b).land && gpTapped(b) && !(tags(a).land && gpTapped(a)));
  const A = analyze(d),
    ra = tags(a).roles,
    rb = tags(b).roles,
    lv = p => gpLevel(d, p);
  for (const r in GP_JOB) {
    const l = lv(GP_JOB[r]);
    if (l > 2 && ra.has(r) && !rb.has(r) && A.roles[r] - 1 < A.T[r]) return false;
    if (l < 2 && rb.has(r) && !ra.has(r) && A.roles[r] + 1 > A.T[r]) return false;
  }
  const prot = r => r.has('protect') || r.has('counter');
  if (lv('protection') > 2 && prot(ra) && !prot(rb)) return false;
  if (lv('consistency') > 2 && ra.has('tutor') && !rb.has('tutor')) return false;
  if (lv('recovery') > 2 && GP_REC_RE.test(a.o || '') && !GP_REC_RE.test(b.o || '')) return false;
  if (lv('competitive') > 2 && isFinisher(a) && !isFinisher(b)) return false;
  if (lv('competitive') < 2 && isFinisher(b) && !isFinisher(a)) return false;
  if ((lv('speed') > 2 || lv('manaEfficiency') > 2) && (b.cmc || 0) > (a.cmc || 0)) return false;
  return true;
}

// Step 3: the Architect's bracket is a hard rule (owner, 7 Dec: "Hard rule"). A deck set to bracket 1-3
// takes no more Game Changers and extra-turn cards than the bracket allows (core.js BRACKETS), no mass land denial, and at
// brackets 1-2 no card that completes a two-card winning combo. Brackets 4-5 limit nothing. The commanders count.
function gbLimit(d) {
  const k = d && d.contract,
    b = k && k.v === 2 && d.format !== 'standard' ? +k.bracket : 0;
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
// an owned-only deck's reference build depends on the cards owned: their count and a sum over their names, once per collection
const OWN_SIG = new WeakMap();
function ownSig(own) {
  if (!own) return '-';
  let v = OWN_SIG.get(own);
  if (v) return v;
  let h = 0;
  for (const n of own) {
    let x = 7;
    for (let i = 0; i < n.length; i++) x = (Math.imul(x, 31) + n.charCodeAt(i)) | 0;
    h = (h + x) | 0; // a sum: the order the cards were added in does not matter
  }
  OWN_SIG.set(own, (v = own.size + '.' + h));
  return v;
}
// What of an Architect contract a build depends on beyond the old deck fields: the reference-build cache key (score.js apexKey).
// Found 7 Dec: a bracket 4 deck built after a bracket 3 deck of the same commander took the bracket 3 reference build, since
// the key knew nothing of the contract. '' for a deck without an Architect contract, so old decks key exactly as before.
function apexSigK(d) {
  const k = d && d.contract;
  if (!k || k.v !== 2) return '';
  const lv = (k.collection || {}).level || 0;
  return JSON.stringify([k.sources || [], lv === 4 ? '4:' + ownSig(ARCH_OWN || (typeof ownSet === 'function' ? ownSet() : null)) : lv, (k.combos || {}).mode || '', (k.excluded || []).length ? k.excluded : 0, (k.required || []).length ? k.required : 0, gbLimit(d) ? k.bracket : 0, gpSig(d)]);
}

// ===== Steps 4-6 (UP.apexSearch, off): the Apex search (owner's choices, 7 Dec) =====
// An Apex build (Maximize All, or a preset marked build: 'apex') makes several complete decks, each on a different strategy,
// and keeps the strongest. Judge (decision 1, "Both"): the strategy-neutral reading below shortlists the best two, then
// practice games between them decide. A strategy the player picked themselves (decision 2) is always the draft: the others
// are built only to tell the player when one judged clearly stronger, and offer it.
// The engine part is here: which strategies to try (apexCandidates), one candidate's deck (apexBuild), the neutral reading
// (apexNeutral) and the shortlist (apexShortlist). The page runs the builds, the strength finish and the games (ui side);
// the same steps run in Node in tools/tests/suite/v4/apexsearch.js.
// UP.apexSearch: 0 off; N = the most strategies tried (4 in the design).
function apexWanted(d) {
  const k = d && d.contract;
  if (!UP.apexSearch || !k || k.v !== 2 || d.format !== 'commander' || d.archRef || d.apexCand) return false;
  return !!(k.maximize || k.search || (ARCH_PRESETS[k.preset] && ARCH_PRESETS[k.preset].build === 'apex')); // k.search: Advanced "Try other strategies" (Maximize All and the presets left the window, owner approved 20 Dec)
}
// The strategies worth a deck: the deck's own (the player's picks, or the lead the app chose), then each strong option of the
// commander's (Phase 03 strategyOptions, strength 3+) and each top theme its players build, leading the same deck, then the
// best two together. [{id, aims, kind: 'yours' | 'lead' | 'other', label}], at most UP.apexSearch.
function apexCandidates(d) {
  const c = find(d.commander),
    base = (d.aims || []).slice(),
    chosen = !!d.aimLocked,
    out = [],
    seen = new Set(),
    max = Math.max(1, +UP.apexSearch || 4);
  const add = (aims, kind) => {
    aims = aims.filter((a, i) => a && aims.indexOf(a) === i).slice(0, Math.max(3, base.length)); // never fewer plans than the player picked
    const key = aims.join('|');
    if ((!aims.length && out.length) || seen.has(key)) return;
    seen.add(key);
    out.push({id: out.length, aims, kind, fit: fitOf(aims[0]), label: aims.map(a => aimLabel(a, d.tribe || '')).join(' + ') || 'Good cards'});
  };
  // strong options first (strength 3+), then the themes this commander's players build (their pages loaded: the page loads
  // the top ones before a search), then its weaker options (strength 2, at most two) and the mechanics read from its text
  const so = c && typeof strategyOptions === 'function' ? strategyOptions(c) : [],
    E = typeof EDH !== 'undefined' && EDH && EDH.key === d.commander ? EDH : null,
    themes = E ? (E.tags || []).filter(x => E.tmap && E.tmap[x.slug]).slice(0, 3).map(x => 'edh:' + x.slug) : [],
    det = c && typeof detectStrategy === 'function' ? detectStrategy(c, {aims: [], format: 'commander'}).themes || [] : [],
    // how well a leading strategy fits this commander, 0-5: the Phase 03 option's strength; a theme its players build, by its
    // place on the commander's page (4, 3, 2); a mechanic only read from its text 1.5. The shortlist counts it (APEX_FIT).
    fitOf = a => {
      const o = so.find(x => x.key === a),
        ti = themes.indexOf(a),
        ei = E && /^edh:/.test(a || '') ? (E.tags || []).findIndex(x => 'edh:' + x.slug === a) : -1;
      return Math.max(o ? o.strength : 0, ti >= 0 ? 4 - ti : ei >= 0 ? Math.max(1, 4 - ei) : 0, det.includes(a) ? 1.5 : 0);
    },
    alts = so.filter(x => x.strength >= 3).map(x => x.key).concat(themes, so.filter(x => x.strength === 2).slice(0, 2).map(x => x.key), det).filter((a, i, l) => l.indexOf(a) === i && a !== base[0]);
  add(base, chosen ? 'yours' : 'lead');
  // planfit.js (UP.apexPlan): the player's own strategy built in more ways inside the blueprint
  if (typeof apexPlanVariants === 'function') apexPlanVariants(d, base).forEach(v => out.length < max - 1 && out.push(Object.assign(v, {id: out.length, fit: out[0].fit})));
  if (alts[0]) add([alts[0]].concat(base.filter(b => b !== alts[0])), 'other');
  if (alts[1]) add([alts[1]].concat(base.filter(b => b !== alts[1])), 'other');
  if (alts.length >= 2) add([alts[0], alts[1]].concat(base), 'other');
  alts.slice(2).forEach(a => add([a].concat(base.filter(b => b !== a)), 'other'));
  if (base.length > 1) add([base[0]], 'other'); // the lead alone: a narrower deck
  return out.slice(0, max);
}
// One candidate: the same deck settings and contract with that strategy leading, built as a Guided build (no search inside).
function apexBuild(nd, cand, seeds, ownOnly, ownAll, fill, plain) {
  const d = JSON.parse(JSON.stringify(nd));
  d.aims = cand.aims.slice();
  d.aimLocked = true; // the candidate's strategy is the brief: nothing re-reads the themes while it builds
  d.apexCand = cand.id + 1;
  d.cards = (nd.cards || []).map(e => Object.assign({}, e));
  if (typeof apexApplyCand === 'function') apexApplyCand(d, cand, plain);
  genDeck(d, seeds, ownOnly, ownAll, fill);
  d.aimLocked = !!nd.aimLocked;
  return d;
}
// The reading that does not depend on which strategy a deck chose: how strong its cards are (card strength with this
// commander's own numbers when loaded, else how widely played), how its mana runs in practice games, and its ways to win
// (Phase 03 winCheck). 0-100 each; total by APEX_W. The deck score's synergy and balance parts are left out on purpose: they
// measure a deck against its own strategy.
const APEX_W = {power: 0.5, mana: 0.3, routes: 0.2};
const APEX_ROUTES = [0, 55, 85, 100];
function apexNeutral(d) {
  const cs = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land),
    str = typeof strengthOn === 'function' && strengthOn(d);
  const power = cs.length ? (100 * cs.reduce((a, c) => a + (str ? cardStrength(c, d, false) : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.3), 0)) / cs.length : 0;
  let mana = 0,
    routes = 0,
    win = null;
  try {
    mana = 100 * manaPart(simulate(d, 300, 7), !!str);
  } catch (e) {}
  try {
    win = winCheck(d);
    routes = APEX_ROUTES[Math.min(3, win.routes.length)];
    if (win.routes.length === 1 && win.ok) routes = 70; // one route and the tutors to find it
  } catch (e) {}
  const total = APEX_W.power * power + APEX_W.mana * mana + APEX_W.routes * routes;
  const r = {total: +total.toFixed(2), power: +power.toFixed(1), mana: +mana.toFixed(1), routes, ways: win ? win.routes.map(r => r.kind) : []};
  return typeof apexPlanOn === 'function' && apexPlanOn() ? apexPlanTotal(d, r) : r;
}
// A candidate may stand only if it is a whole, rule-following deck: full size, no card against the contract's hard rules,
// inside a strict budget, the critical staples in (unless the deck's own rules exclude them), required cards in.
function apexValid(d, own) {
  const why = [],
    k = d.contract || {},
    size = 99 - (d.partner ? 1 : 0),
    n = d.cards.reduce((s, e) => s + (e.q || 1), 0);
  if (n !== size) why.push('size ' + n);
  const bad = d.cards.filter(e => {
    const c = find(e.n);
    return c && !isBasic(c.n) && !e.l && !mustOk(c, Object.assign({}, d, {cards: d.cards.filter(x => x !== e)}));
  });
  if (bad.length) why.push('rule: ' + bad.slice(0, 3).map(e => e.n).join(', '));
  const ctx = ctxOf(d);
  [...CORE].forEach(n => {
    const c = find(n);
    if (!c || d.cards.some(e => norm(e.n) === n) || !c.ci.every(z => ctx.ident.includes(z))) return;
    // as the generator's own rule: Command Tower belongs in two or more colours, a staple marked coloured in any coloured deck
    if (n === 'command tower' ? ctx.ident.length < 2 : !ctx.ident.length && STAPLES.some(([sn, col]) => col && norm(sn) === n)) return;
    if (!mustOk(c, d) || (ctx.cap !== Infinity && !underCap(c.p, d.tier || 'budget')) || (d.dismissed || []).some(x => norm(x) === n)) return;
    why.push('staple: ' + c.n);
  });
  (k.required || []).forEach(n => {
    if (!d.cards.some(e => norm(e.n) === norm(n)) && find(n) && legalIn(find(n), 'commander')) why.push('required: ' + n);
  });
  const b = d.archLast && d.archLast.budget;
  if (b && b.over && k.budget && k.budget.adherence === 'strict') why.push('budget');
  // the wider staple guard (generator.js stapleGuard, UP.sGuard) has already run inside each build and puts back at most
  // UP.sgMax; what it still lists is told, not a reason to drop the candidate
  let staples = [];
  if (typeof stapleMissing === 'function')
    try {
      staples = (stapleMissing(d, own) || []).map(c => c.n);
    } catch (e) {}
  return {ok: !why.length, why, staples};
}
// The best two valid candidates on the neutral reading (each row: {cand, d, neutral, valid}); a 'yours' candidate is always
// one of the two. Returns {a, b, rows} with rows sorted best first; b may be missing.
// The neutral reading cannot tell whether a strategy suits the commander: on Korvold without play data (7 Dec) a deck led by
// re-casting read 55.2 against 54.2 for its own sacrifice plan. So the fit of the leading strategy counts APEX_FIT points per
// step (0-5): another strategy must read clearly stronger to pass the commander's own.
const APEX_FIT = 0.5;
function apexShortlist(rows) {
  rows.forEach(r => (r.rank = +(r.neutral.total + APEX_FIT * (r.cand.fit || 0)).toFixed(2)));
  const ok = rows.filter(r => r.valid.ok).sort((x, y) => y.rank - x.rank || x.cand.id - y.cand.id),
    mine = ok.find(r => r.cand.kind === 'yours');
  if (!ok.length) return {a: null, b: null, rows: ok};
  const pv = mine && typeof apexPlanShortlist === 'function' ? apexPlanShortlist(ok) : null;
  if (pv) return pv;
  if (mine) return {a: mine, b: ok.find(r => r !== mine) || null, rows: ok};
  // Today's deck (the leading strategy) is the holder: it gives way only to a clear result in the games, never to a small
  // edge in the reading alone (7 Dec: the games gave no clear answer for 5 of 8 commanders, and the first-ranked deck then
  // won by default on margins under one point). A challenger must read at least as strong to get its games.
  const lead = ok.find(r => r.cand.kind === 'lead');
  // (play: false = the runner-up reads weaker: it is still offered to the player, but plays no games and cannot take over)
  if (lead) {
    const b = ok.find(r => r !== lead) || null;
    return {a: lead, b, play: !!b && b.rank >= lead.rank, rows: ok};
  }
  return {a: ok[0], b: ok[1] || null, rows: ok};
}
// Who wins the shortlist. A clear result in the games decides. Without one the holder (a) stays, unless the challenger reads
// stronger by APEX_EDGE points or more and suits the commander at least as well (7 Dec, with play data: Tatyova's "Lands
// Matter" deck read 51.5 against 47.6 for today's deck, and twelve games could not tell them apart). A strategy the player
// chose is never replaced: the other deck is offered instead (ui/apex.js). Returns 'a' | 'b'.
const APEX_EDGE = 2;
function apexDecide(S2, verdict) {
  if (!S2.b || S2.play === false || (S2.a.cand.kind === 'yours' && !S2.plan) || verdict === 'a') return 'a';
  if (verdict === 'b') return 'b';
  if (S2.plan) return 'a'; // planfit.js: another build of the player's strategy takes over only on a clear result in the games
  return S2.b.rank - S2.a.rank >= APEX_EDGE && (S2.b.cand.fit || 0) >= (S2.a.cand.fit || 0) ? 'b' : 'a';
}
// The games stage. Two shortlisted decks sit at one table (the page fills the other seats with built-in precons), seats
// rotating. A bot game often ends at the turn limit with nobody the winner, so each game is read as a pairing: which of the
// two did better. +1 the first, -1 the second, 0 even: the table's winner; else the one still in the game; else, both in, the
// one that dealt more damage (then more life); both out, the one that lasted longer.
// r: {winner (seat or -1), players: [{eliminated, outTurn, damage, life}]}; ia, ib: the two decks' seats.
function apexGamePoint(r, ia, ib) {
  if (r.winner === ia) return 1;
  if (r.winner === ib) return -1;
  const a = r.players[ia],
    b = r.players[ib];
  if (!a || !b) return 0;
  if (!!a.eliminated !== !!b.eliminated) return a.eliminated ? -1 : 1;
  if (a.eliminated) return Math.sign((a.outTurn || 0) - (b.outTurn || 0));
  return Math.sign((a.damage || 0) - (b.damage || 0)) || Math.sign((a.life || 0) - (b.life || 0));
}
// The games decide only when they are clear: one deck ahead in at least APEX_CLEAR of the decided pairings, and by two or
// more. Otherwise the shortlist's order stands. 'a' | 'b' | '' (no clear answer).
const APEX_CLEAR = 0.6;
function apexGamesVerdict(a, b) {
  const n = a + b;
  if (!n || Math.abs(a - b) < 2) return '';
  return a / n >= APEX_CLEAR ? 'a' : b / n >= APEX_CLEAR ? 'b' : '';
}
