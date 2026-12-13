// ===== Plan function in the Apex search (owner, 13 Dec: "the player is the architect ... the engine fulfills them by finding
// the best cards to do the job"; design https://claude.ai/artifact/M99Sr2k95ibzptdkqHTHck, approved "plan scoring first") =====
// UP.apexPlan (0 = off, as before). When on:
//  - planFit(d) reads how well a build does its own plan, 0-100: density (the share of spells that serve the plan, counted by
//    how good each card is), both sides of the plan stocked (plans.js chainFull), signature payoffs (strong plan cards on the
//    payoff side), engines (plan cards that repeat). apexNeutral adds it as a fourth part (APEX_WP).
//  - a strategy the player chose is built in more than one way inside the blueprint (apexPlanVariants): the plan as set, the
//    plan all-in (its mechanics weigh PF_DEPTH x in the picks), and, when the player allows combos and the bracket permits, the
//    plan with a winning combo added. The plain build holds; a variant takes over only on a clear result in the test games
//    (apexDecide; the reading alone never replaces it) and never with more protected staples left out (apexPlanShortlist). The
//    player's strategy itself is never replaced.
// Nothing here touches the Apex reference build or the deck score's scale: plan function only chooses between builds.
const APEX_WP = {power: 0.35, mana: 0.2, routes: 0.15, plan: 0.3};
const PF_W = {den: 0.4, full: 0.25, pay: 0.2, eng: 0.15};
const PF_DEN = 0.45, // density at which the part reads 100 (about 28 of 63 spells fully on plan)
  PF_PAY = 4, // signature payoffs wanted
  PF_ENG = 4, // repeating plan engines wanted
  PF_TOP = 16, // a signature payoff is among the deck's this many strongest spells
  PF_DEPTH = 1.5; // the all-in variant: the plan's weight in the picks
const PF_REPEAT = /\bwhenever\b|\bat the beginning of\b|^[^.]*\{T\}[^.]*:|\b(?:\{\d\}|\{[WUBRGC]\})[^.:]*:/im;
// How good a card is, 0-1: card strength with this commander's numbers when loaded, else how widely played (as apexNeutral).
function pfQual(c, d, str) {
  try {
    if (str) return Math.max(0, Math.min(1, cardStrength(c, d, false)));
  } catch (e) {}
  return c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.3;
}
// How much a card serves the deck's plan, 0-1: its best strategy match, later strategies counting less (AIM_W).
function pfMatch(c, d, tribe) {
  let m = 0;
  (d.aims || []).forEach((a, i) => {
    const w = (AIM_W[i] || 1) / AIM_W[0];
    let x = 0;
    try {
      x = matchAim(c, a, tribe) || 0;
    } catch (e) {}
    m = Math.max(m, Math.min(1, x) * w);
  });
  return m;
}
// The reading. null when the deck has no strategy to measure (then the search reads as before).
function planFit(d) {
  if (!d || !(d.aims || []).length) return null;
  const ctx = ctxOf(d),
    str = typeof strengthOn === 'function' && strengthOn(d),
    spells = [];
  for (const e of d.cards || []) {
    const c = find(e.n);
    if (c && !tags(c).land) for (let i = 0; i < (e.q || 1); i++) spells.push(c);
  }
  if (!spells.length) return null;
  let den = 0;
  const plan = [],
    qs = [];
  for (const c of spells) {
    const m = pfMatch(c, d, ctx.tribe),
      q = pfQual(c, d, str);
    den += m * (0.5 + 0.5 * q);
    qs.push(q);
    if (m >= 0.7) plan.push({c, q});
  }
  qs.sort((a, b) => b - a);
  const qTop = qs[Math.min(qs.length, PF_TOP) - 1];
  den /= spells.length;
  let full = 0,
    chainSet = null;
  try {
    const f = chainFull(d, spells);
    full = f.v || 0;
    if (f.x) chainSet = new Set(f.x.en.concat(f.x.pay));
  } catch (e) {}
  // signature cards: plan cards among the deck's strongest spells that the plan's best chain names (either side), so a generic
  // staple that only matches a broad strategy word does not count; without a chain reading (a creature type), any plan card
  const pays = plan.filter(r => r.q >= qTop && (!chainSet || chainSet.has(r.c.n))).sort((a, b) => b.q - a.q),
    engs = plan.filter(r => PF_REPEAT.test(r.c.o || ''));
  const part = {
    den: Math.min(100, (100 * den) / PF_DEN),
    full: 100 * full,
    pay: Math.min(100, (100 * pays.length) / PF_PAY),
    eng: Math.min(100, (100 * engs.length) / PF_ENG)
  };
  const total = PF_W.den * part.den + PF_W.full * part.full + PF_W.pay * part.pay + PF_W.eng * part.eng;
  return {
    total: +total.toFixed(2),
    den: +part.den.toFixed(1),
    full: +part.full.toFixed(1),
    pay: pays.length,
    eng: engs.length,
    signature: pays.slice(0, 3).map(r => r.c.n)
  };
}
function apexPlanOn() {
  return !!UP.apexPlan;
}
// The neutral reading with plan function added (called by apexNeutral when the setting is on). r = apexNeutral's own result.
function apexPlanTotal(d, r) {
  const pf = planFit(d);
  if (!pf) return r;
  r.plan = pf.total;
  r.planParts = pf;
  r.total = +(APEX_WP.power * r.power + APEX_WP.mana * r.mana + APEX_WP.routes * r.routes + APEX_WP.plan * pf.total).toFixed(2);
  return r;
}
// The builds of the player's own strategy worth trying (cand rows as apexCandidates makes them, kind 'yours', with mod).
function apexPlanVariants(d, base) {
  if (!apexPlanOn() || !d.aimLocked || !base.length) return [];
  const k = d.contract || {},
    lab = base.map(a => aimLabel(a, d.tribe || '')).join(' + '),
    out = [{aims: base.slice(), kind: 'yours', mod: {depth: PF_DEPTH}, label: lab + ', all-in'}];
  const cb = k.combos || {},
    br = k.bracket || 0;
  if (UP.gCombo && cb.mode === 'allowed' && (!br || br >= 3)) out.push({aims: base.slice(), kind: 'yours', mod: {combo: true}, label: lab + ' with a combo'});
  return out;
}
// The plain build's plan core: the cards a variant of the same strategy must keep (its strongest plan cards and the heads of the
// plan's best chain), so going all-in or adding a combo builds on the plan instead of trading its best pieces away (13 Dec
// first run: Korvold all-in dropped Goblin Bombardment and The Meathook Massacre; with a combo it dropped Yawgmoth).
const PF_CORE = 12,
  PF_CHAIN = 3;
function planCore(d, n) {
  if (!d || !(d.aims || []).length) return [];
  const ctx = ctxOf(d),
    str = typeof strengthOn === 'function' && strengthOn(d),
    out = new Set();
  const rows = (d.cards || [])
    .map(e => find(e.n))
    .filter(c => c && !tags(c).land && !isBasic(c.n))
    .map(c => ({c, m: pfMatch(c, {aims: d.aims.slice(0, 1)}, ctx.tribe), q: pfQual(c, d, str)})) // the lead strategy only: a broad second one (combat) matches staples such as Swiftfoot Boots
    .filter(r => r.m >= 0.7)
    .sort((a, b) => b.q - a.q);
  rows.slice(0, n || PF_CORE).forEach(r => out.add(r.c.n));
  try {
    const y = planOf(d).chains[0],
      inDeck = new Set((d.cards || []).map(e => e.n));
    if (y) y.en.slice(0, PF_CHAIN).concat(y.pay.slice(0, PF_CHAIN)).forEach(n => inDeck.has(n) && out.add(n));
  } catch (e) {}
  return [...out];
}
// A candidate's changes to the deck it is built from (the page and apexBuild call this after setting the aims). plain: the
// plain build of the player's strategy, when it is already built (its plan core becomes required for this build only; the
// deck keeps the player's own contract, ui/apex.js APEX_KEEP).
function apexApplyCand(x, cand, plain) {
  delete x.planDepth;
  const m = cand && cand.mod;
  if (!m) return x;
  if (plain && x.contract) {
    const core = planCore(plain),
      req = (x.contract.required || []).slice();
    core.forEach(n => !req.some(r => norm(r) === norm(n)) && req.push(n));
    x.contract = Object.assign({}, x.contract, {required: req});
  }
  if (m.depth) x.planDepth = m.depth;
  if (m.combo && x.contract) x.contract = Object.assign({}, x.contract, {combos: Object.assign({}, x.contract.combos || {}, {mode: 'wanted', level: Math.max(2, (x.contract.combos || {}).level || 0)})});
  return x;
}
// The shortlist when the player's strategy was built in more than one way: the plain build holds, the best-reading other build
// of the same strategy challenges (it plays only when it reads at least as strong). null: not this case.
function apexPlanShortlist(ok) {
  if (!apexPlanOn()) return null;
  const plain = ok.find(r => r.cand.kind === 'yours' && !r.cand.mod),
    vars = ok.filter(r => r.cand.kind === 'yours' && r.cand.mod);
  if (!plain || !vars.length) return null;
  // a build that leaves out more protected staples than the plain one cannot challenge it (Aaron's staples rule)
  const n0 = (plain.valid.staples || []).length,
    b = vars.find(r => (r.valid.staples || []).length <= n0); // ok is sorted best first
  if (!b) return {a: plain, b: null, plan: true, rows: ok};
  return {a: plain, b, play: b.rank >= plain.rank, plan: true, rows: ok};
}
