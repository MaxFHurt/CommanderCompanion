// V4 mandatory regression scenarios (owner's directive, Part XII section 33), engine part. Each scenario prints one line per
// check: PASS, FAIL (an existing behaviour broke), GAP (the V4 spec is not met yet: expected until its phase lands), PENDING
// (the feature does not exist yet; the spec is in SCENARIOS.md) or INFO (a measurement with no agreed threshold yet).
// Usage (from proto/tests, after setup.sh):  node v4reg/run.js ../candidate [ids]     ids: 1,2,6 or all (default)
//   OUT=../out/v4reg-<label>.json writes every result and measurement; STRICT=1 makes GAP fail; DECKS=<file> caches the
//   generated decks (same engine copy only: delete the file after an engine change).
// Browser scenarios (16, 20, 22-24) are in ui.mjs; scenario 21 (gameplay unchanged) is gameplay.sh.
// Thresholds are the Phase 01 audit's proposals (owner decision 7, still open), the same as suite/v4/spiderman.js.
const path = require('path'), fs = require('fs');
const L = require('./lib.js')(process.argv[2] || '../candidate'), R = require('./lib.js').result;
const want = (process.argv[3] || 'all').split(','), on = n => want.includes('all') || want.includes(String(n));
const STRICT = !!process.env.STRICT, results = [], t0 = Date.now();
const out = r => { results.push(r); console.log(r.status.padEnd(8) + r.id.padEnd(8) + ' ' + r.what + (r.info ? ' — ' + r.info : '')); };
const ok = (id, scen, cond, what, info, data, miss) => out(R(id, scen, cond ? 'PASS' : (miss || 'FAIL'), what, info, data));

const PETER = 'Peter Parker // Amazing Spider-Man';
// Benchmark commanders: different mechanics, archetypes and colour identities (EDHREC pages in the frozen snapshot, except Peter).
const BENCH = [
  [PETER, 'recast / web-slinging, GWU, no play data'],
  ["Atraxa, Praetors' Voice", 'proliferate / counters, WUBG'],
  ['Wilhelt, the Rotcleaver', 'sacrifice / zombies, UB'],
  ['Edgar Markov', 'tribal vampires / tokens, RWB'],
  ['Ghalta, Primal Hunger', 'big creatures / stompy, mono G'],
  ['Urza, Chief Artificer', 'artifacts, WUB'],
  ['Anikthea, Hand of Erebos', 'enchantments / reanimation, WBG'],
  ['Kardur, Doomscourge', 'goad / politics, BR'],
  ['Hazel of the Rootbloom', 'tokens / copies, BG'],
];
const SPIDER_SETS = ['spm', 'spe']; // Spider-Man universe by set code until curated universe data exists (owner decision 8)
// Features that land in later phases are found by name, so the same suite runs on main (GAP / PENDING) and on a feature
// branch (real checks): the Deck Architect contract (Phase 04: archNew, per-type source rules, strict owned only, combos Off,
// excluded cards), the Buy List cart (cartOf, Build 126).
const has = fn => L.run('typeof ' + fn) === 'function', ARCH = has('archNew');
const K = (preset, extra) => Object.assign(L.J('archNew(' + JSON.stringify(preset || 'balanced') + ')'), extra || {});
const made = []; // every deck this run built or refilled, for the critical-staples check (25)

// ---- deck cache ----
const DF = process.env.DECKS, cache = DF && fs.existsSync(DF) ? JSON.parse(fs.readFileSync(DF, 'utf8')) : {};
function gen(name, opts){ const k = name + '|' + JSON.stringify(opts || {});
  if (!cache[k]){ cache[k] = L.gen(name, opts); console.log('        gen     ' + name + ' ' + JSON.stringify(opts || {}).slice(0, 120) + ' — ' + cache[k].ms + ' ms'); if (DF) fs.writeFileSync(DF, JSON.stringify(cache)); }
  const g = JSON.parse(JSON.stringify(cache[k])); made.push({label: name + ' ' + JSON.stringify(opts || {}).slice(0, 60), d: g.d, opts: opts || {}}); return g; }
const nonland = f => f.filter(x => !x.land);
const names = f => f.map(x => x.n).join(', ');
const legal = d => { const v = L.validate(d); return {v, ok: !v.length && L.count(d) === 100}; };

// ---- 1-3: Amazing Spider-Man (web-slinging) ----
if (on(1) || on(2) || on(3)){
  const a = gen(PETER, {}), fa = L.facts(a.d), b = gen(PETER, {aims: ['plan:recast']}), fb = L.facts(b.d), cf = L.cmdFacts(PETER);
  if (on(1)){
    // Phase 03 grant fact: g gives, ak alt-cost keyword, m to your own, g legendary spells (gakmg); planAltCost names the keyword
    const alt = L.run('typeof planAltCost') === 'function' ? L.J('(planAltCost(find(__n)) || []).map(x => x.kw || "")', {__n: PETER}) : [];
    ok('S01-a', 1, cf.some(f => /^gakmg|^gth/.test(f)) && (L.run('typeof planAltCost') !== 'function' || alt.includes('web-slinging')), 'commander read as granting web-slinging to legendary spells (both faces read)', 'facts: ' + cf.join(' ') + (alt.length ? '; alt costs: ' + alt.join(',') : ''), {facts: cf}, 'GAP');
    const leg = nonland(fa).filter(x => x.leg).length;
    ok('S01-b', 1, leg >= 15, 'at least 15 legendary nonland cards (what web-slinging works on), own aims', leg + ' of ' + nonland(fa).length + ' nonland; aims ' + a.d.aims.join(','), {leg}, 'GAP');
    ok('S01-c', 1, legal(a.d).ok, 'the deck is a legal 100-card Commander deck', JSON.stringify(legal(a.d).v).slice(0, 120));
  }
  if (on(2)){
    const cheap = f => nonland(f).filter(x => x.cre && x.mv <= 3 && x.etb), cast = f => nonland(f).filter(x => x.castPay);
    ok('S02-a', 2, cheap(fa).length >= 12, 'at least 12 cheap (mana value <= 3) creatures with enter value, own aims', cheap(fa).length + ': ' + names(cheap(fa)), {n: cheap(fa).length}, 'GAP');
    ok('S02-b', 2, cheap(fb).length >= 12, 'the same when aimed at the re-cast plan', cheap(fb).length + ' found', {n: cheap(fb).length}, 'GAP');
    out(R('S02-c', 2, 'INFO', 'cast payoffs ("whenever you cast"), own aims / re-cast aim', cast(fa).length + ' / ' + cast(fb).length));
  }
  if (on(3)){
    const own = f => nonland(f).filter(x => x.own);
    ok('S03-a', 3, own(fa).length <= 3, 'at most 3 cards that return your own permanents, own aims', own(fa).length + ': ' + names(own(fa)), {n: own(fa).length}, 'GAP');
    ok('S03-b', 3, own(fb).length <= 3, 'at most 3 when aimed at the re-cast plan', own(fb).length + ': ' + names(own(fb)), {n: own(fb).length}, 'GAP');
  }
}

// ---- 4-5: Spider-Man universe creatures, unrestricted support (the closest existing setting: a set rule for the whole deck) ----
if (on(4) || on(5)){
  const s = gen(PETER, {sets: SPIDER_SETS, setsMust: true}), f = L.facts(s.d), cre = nonland(f).filter(x => x.cre), sup = nonland(f).filter(x => !x.cre);
  const offU = cre.filter(x => !SPIDER_SETS.includes(x.sc));
  if (on(4)){
    ok('S04-a', 4, cre.length && !offU.length, 'every creature from the Spider-Man universe (set rule spm, spe)', cre.length + ' creatures, ' + offU.length + ' outside: ' + names(offU), {cre: cre.length, off: offU.length});
    ok('S04-b', 4, legal(s.d).ok, 'still a legal 100-card deck under the rule', L.count(s.d) + ' cards; ' + JSON.stringify(legal(s.d).v).slice(0, 120));
    if (!ARCH) out(R('S04-c', 4, 'PENDING', 'a universe rule for creatures only (Deck Architect source rule by card type)', 'no per-card-type rule today (Phase 04)'));
  }
  if (ARCH){
    // the V4 setting: creatures must come from the Spider-Man sets, every other card from anywhere
    const a = gen(PETER, {contract: K('balanced', {sources: [{types: ['creature'], sets: SPIDER_SETS, universes: [], by: 'set', level: 4}]})});
    const fa = L.facts(a.d), ca = nonland(fa).filter(x => x.cre), oa = ca.filter(x => !SPIDER_SETS.includes(x.sc)), sa = nonland(fa).filter(x => !x.cre), fr = sa.filter(x => !SPIDER_SETS.includes(x.sc));
    const short = (a.d.archLast || {}).short || 0;
    if (on(4)){
      ok('S04-c', 4, ca.length && !oa.length, 'Architect rule "creatures from the Spider-Man sets": every creature complies', ca.length + ' creatures, outside: ' + (names(oa) || 'none'));
      ok('S04-d', 4, legal(a.d).ok || (short > 0 && L.count(a.d) === 100 - short), 'the deck is legal, or the shortfall is reported', L.count(a.d) + ' cards, short ' + short);
    }
    if (on(5)) ok('S05-c', 5, fr.length > 0, 'the same rule leaves support cards free to come from any set', fr.length + ' of ' + sa.length + ' noncreature spells from outside the Spider-Man sets');
  }
  if (on(5)){
    const free = sup.filter(x => !SPIDER_SETS.includes(x.sc));
    ok('S05-a', 5, ARCH || free.length > 0, 'support spells, artifacts and lands may come from any legal set under a creatures-only rule', free.length + ' of ' + sup.length + ' noncreature spells from outside the universe (today the only rule restricts the whole deck)', {free: free.length, sup: sup.length}, 'GAP');
    const lands = f.filter(x => x.land && !x.basic), lfree = lands.filter(x => !SPIDER_SETS.includes(x.sc));
    out(R('S05-b', 5, 'INFO', 'nonbasic lands from outside the universe', lfree.length + ' of ' + lands.length));
  }
}

// ---- 6: strict $100 budget ----
if (on(6)){
  for (const n of ["Atraxa, Praetors' Voice", 'Edgar Markov', 'Ghalta, Primal Hunger']){
    const g = gen(n, {tier: 'budget', budget: 100}), c = L.cost(g.d);
    ok('S06-' + n.split(/[ ,]/)[0].slice(0, 3).toLowerCase(), 6, c <= 100 && legal(g.d).ok, n + ': Budget deck with a $100 budget costs <= $100 and is legal', '$' + c + ', ' + L.count(g.d) + ' cards');
  }
  const m = gen("Atraxa, Praetors' Voice", {tier: 'mid', budget: 100}), mc = L.cost(m.d);
  ok('S06-mid', 6, mc <= 100, 'a $100 budget is kept at every price level (Mid), never exceeded silently', '$' + mc + ' (the budget is applied to Budget decks only today)', {cost: mc}, 'GAP');
  if (has('archBudget')) for (const tier of ['mid', 'apex']){ // Phase 04 chunk 3: the contract budget at every price level
    const b = gen("Atraxa, Praetors' Voice", {tier, contract: K('balanced', {budget: {limit: 'total', total: 100, adherence: 'strict', measure: 'outOfPocket', tolerance: 0}})}), bc = L.cost(b.d), rep = (b.d.archLast || {}).budget || {};
    ok('S06-c' + tier[0], 6, bc <= 100 && legal(b.d).ok, 'Architect strict $100 budget holds at ' + tier, '$' + bc + ' (engine says $' + rep.cost + '), ' + L.count(b.d) + ' cards');
  }
  out(R('S06-pd', 6, 'PENDING', 'performance per dollar: spending more on one card only when it beats spending it elsewhere', 'needs the Phase 03 strategy measure'));
}

// ---- 7, 9, 10, 19 and the benchmark: unlimited Apex decks for every benchmark commander ----
const apex = {};
if (on(7) || on(9) || on(10) || on(19) || on('bench')) for (const [n] of BENCH) apex[n] = gen(n, {});
if (on(7)) for (const [n] of BENCH){ const g = apex[n], f = L.facts(g.d), c = L.cost(g.d), top = Math.max(...f.map(x => x.p || 0));
  ok('S07-' + n.split(/[ ,]/)[0].slice(0, 3).toLowerCase(), 7, legal(g.d).ok && !g.d.budget, n + ': unlimited Apex deck is legal, no budget applied', '$' + c + ', priciest card $' + top + ', strength finish swaps ' + g.fin + ', play data ' + (g.edh ? 'yes' : 'no'), {cost: c, top, fin: g.fin}); }
if (on(9) || on(10)){
  let tot = 0, bad = [];
  for (const [n] of BENCH){ const cb = L.combos(apex[n].d), ci = new Set(L.card(n).ci), have = new Set(apex[n].d.cards.map(e => e.n.toLowerCase()).concat([n.toLowerCase()]));
    tot += cb.full.length;
    cb.full.forEach(x => { if (!x.ci.split('').every(z => z === 'C' || ci.has(z))) bad.push(n + ': ' + x.names.join('+') + ' outside identity'); });
    if (cb.full.length) out(R('S09-' + n.split(/[ ,]/)[0].slice(0, 3).toLowerCase(), 9, 'INFO', n + ': complete combos in the Apex deck', cb.full.map(x => x.names.join(' + ')).join(' | ').slice(0, 300))); }
  if (on(9) && ARCH){ // combos Off on every benchmark deck that has combos without the rule
    const withC = BENCH.filter(([n]) => L.combos(apex[n].d).full.length), seen = [];
    let left = 0;
    for (const [n] of withC){ const g = gen(n, {contract: K('balanced', {combos: {mode: 'off', level: 0}})}), c = L.combos(g.d).full.length; left += c; seen.push(n.split(',')[0] + ' ' + L.combos(apex[n].d).full.length + '->' + c + (legal(g.d).ok ? '' : ' (' + L.count(g.d) + ' cards)')); }
    ok('S09-a', 9, withC.length && !left, 'combos Off: no complete combo in the Apex decks that have combos otherwise', seen.join('; '));
  } else if (on(9)){ out(R('S09-a', 9, 'PENDING', 'a "no infinite combos" setting keeps every complete combo out', 'no such setting today; baseline: ' + tot + ' complete combos across ' + BENCH.length + ' Apex decks', {combos: tot}));
    out(R('S09-b', 9, 'PENDING', 'two-card combos split across the deck are found as well (not only combos listed as complete)', 'needs the combo setting')); }
  if (on(10)){ ok('S10-a', 10, !bad.length, 'every combo the engine counts as complete is inside the colour identity', bad.join('; ') || tot + ' combos checked');
    out(R('S10-b', 10, 'PENDING', 'a "combos allowed" setting, each combo shown with its pieces, steps and how it wins', 'no setting today; the deck page lists combos (Commander Spellbook data)')); }
}

// ---- 8: owned cards only ----
if (on(8)){
  const own = []; for (const f of ['avengers-assemble', 'doom-prevails', 'tramplesaurus-rex', 'turtle-power', 'wakanda-forever']) { const pd = L.H.retail(f); pd.cards.forEach(e => own.push(e.n)); [pd.commander, pd.partner].filter(Boolean).forEach(n => own.push(n)); }
  const ownSet = new Set(own.map(x => x.toLowerCase())), g = gen('Captain America, Team Leader', {tier: 'apex', ownOnly: true, own}), f = L.facts(g.d);
  const notOwned = f.filter(x => !x.basic && !ownSet.has(x.n.toLowerCase()));
  // the existing option is "Generate a deck with cards I already own: uses your library first, then fills the gaps" (by design),
  // so a card from outside the collection is a GAP against the V4 owned-only rule, not a broken behaviour
  ok('S08-a', 8, ARCH || !notOwned.length, 'owned-only: every nonbasic card comes from the collection (5 precons)', notOwned.length + ' not owned: ' + names(notOwned).slice(0, 200) + ' (today\'s option fills gaps with unowned cards by design)', {notOwned: notOwned.length}, 'GAP');
  ok('S08-b', 8, legal(g.d).ok, 'owned-only deck is a legal 100-card deck', L.count(g.d) + ' cards, ' + f.filter(x => x.basic).reduce((s, x) => s + x.q, 0) + ' basic lands');
  out(R('S08-c', 8, 'INFO', 'cost to complete (should be $0)', '$' + L.cost(g.d, own)));
  if (ARCH){ // the V4 strict rule: Architect collection level 4 (Required)
    const s = gen('Captain America, Team Leader', {tier: 'apex', own, contract: K('collection')}), fs = L.facts(s.d), no = fs.filter(x => !x.basic && !ownSet.has(x.n.toLowerCase())), short = (s.d.archLast || {}).short || 0;
    ok('S08-d', 8, !no.length, 'strict owned only (Architect): every nonbasic card comes from the collection', no.length + ' not owned: ' + names(no).slice(0, 200));
    ok('S08-e', 8, legal(s.d).ok || (short > 0 && L.count(s.d) === 100 - short), 'strict owned only: a full legal deck, or the shortfall is reported (never filled with unowned cards)', L.count(s.d) + ' cards, short ' + short);
  } else out(R('S08-d', 8, 'PENDING', 'strict owned-only rule', 'Deck Architect collection rule (Phase 04)'));
}

// ---- 11-13: ten rejected cards, refill to 100, accepted cards kept, rejected cards excluded ----
if (on(11) || on(12) || on(13)){
  const N = 'Edgar Markov', g = gen(N, {}), f0 = L.facts(g.d);
  // reject ten nonland cards spread through the list (every 5th), the way a player would
  const nl = nonland(f0), rej = nl.filter((x, i) => i % 5 === 2).slice(0, 10).map(x => x.n), rs = new Set(rej);
  const d = JSON.parse(JSON.stringify(g.d)); d.cards = d.cards.filter(e => !rs.has(e.n)); d.dismissed = (d.dismissed || []).concat(rej);
  const kept = JSON.stringify(d.cards.map(e => [e.n, e.q]).sort());
  // V4 Phase 07: Refill to 100 (refillPlan) on the review screen's path: the ten taken out with reviewOut, then refilled
  const r = typeof L.refill === 'function' && L.run('typeof refillPlan') === 'function' ? L.refill(g.d, rej) : L.recommendFill(d), d2 = r.d, f2 = L.facts(d2), after = new Map(d2.cards.map(e => [e.n, e.q]));
  made.push({label: N + ' refilled after 10 rejected', d: d2, opts: {}});
  if (on(11)){
    ok('S11-a', 11, L.count(d2) === 100, 'refill brings a 90-card deck back to 100', L.count(d2) + ' cards after adding ' + r.k);
    ok('S11-b', 11, legal(d2).ok, 'the refilled deck is legal', JSON.stringify(legal(d2).v).slice(0, 120));
    const roles = fs => { const m = {}; nonland(fs).forEach(x => x.roles.forEach(k => m[k] = (m[k] || 0) + x.q)); return m; };
    const r0 = roles(f0), r2 = roles(f2), lost = ['ramp', 'draw', 'removal', 'wipe'].filter(k => (r2[k] || 0) < (r0[k] || 0));
    ok('S11-c', 11, !lost.length, 'the jobs the rejected cards did are restored (ramp, draw, removal, wipes)', lost.length ? 'still short: ' + lost.map(k => k + ' ' + (r2[k] || 0) + '/' + r0[k]).join(', ') : 'all restored', {before: r0, after: r2}, 'GAP');
    ok('S11-d', 11, Math.abs(f2.filter(x => x.land).reduce((s, x) => s + x.q, 0) - f0.filter(x => x.land).reduce((s, x) => s + x.q, 0)) <= 1, 'land count stays within 1 of the original', '');
    if (!r.r) out(R('S11-e', 11, 'PENDING', 'refill respects the build contract (budget left, sets, strategy packages) and returns to review', 'build contract (Phase 02) and review state (Phase 06) not in place'));
    else ok('S11-e', 11, r.r.adds.filter(a => !/^(plains|island|swamp|mountain|forest|wastes)$/i.test(a.n)).every(a => (d2.cards.find(e => e.n === a.n) || {}).rv === 'new'), 'refill respects the build contract and returns to review (new cards marked for review; budget and set rules: suite/v4/review.js)', r.r.adds.length + ' adds, ' + r.r.adds.filter(a => a.step === 'restore').length + ' restoring lost jobs');
  }
  if (on(12)) ok('S12-a', 12, d.cards.every(e => after.get(e.n) >= e.q), 'every accepted card is still in the deck after refill', 'kept ' + d.cards.filter(e => after.get(e.n) >= e.q).length + ' of ' + d.cards.length);
  if (on(13)){
    const back = rej.filter(n => after.has(n));
    ok('S13-a', 13, !back.length, 'refill never brings back a rejected card', back.join(', ') || 'none returned');
    const g3 = gen(N, {dismissed: rej}), again = g3.d.cards.filter(e => rs.has(e.n)).map(e => e.n);
    ok('S13-b', 13, !again.length, 'a new generation with the ten cards excluded leaves them out', again.join(', ') || 'none returned');
    if (ARCH){ const ex = ['Sol Ring', 'Arcane Signet', rej[0]], g4 = gen(N, {contract: K('balanced', {excluded: ex})}), hit = g4.d.cards.filter(e => ex.includes(e.n)).map(e => e.n);
      ok('S13-c', 13, !hit.length && L.count(g4.d) === 100, 'Architect excluded cards stay out, staples included (the player\'s exclusion wins over rule 25)', (hit.join(', ') || 'none returned') + ', ' + L.count(g4.d) + ' cards'); }
  }
}

// ---- 14-15: printings (needs every printing with its price) ----
if (on(14)) out(R('S14-a', 14, 'PENDING', 'theme printing over budget: an off-theme printing is chosen and a chip says the theme version is over budget', 'the card data holds one printing per card (no per-printing prices); Phase 08'));
if (on(15)){
  if (has('cartOf')){ // Build 126: the Buy List cart keeps a chosen printing and leaves out swaps that were never confirmed
    const c = L.J(`cartOf([{id:'A', name:'A', cards:[{n:'Sol Ring', q:1}, {n:'Llanowar Elves', q:1}], want:[{n:'Arcane Signet', q:1, pid:'x', ps:'Commander Masters', psc:'cmm', pcn:'378'}],
      buySnap:{at:'2026-12-06', groups:[{cut:'Llanowar Elves', opts:[{n:'Mind Stone', q:1, t:'budget'}]}]}}], {})`);
    const lines = (c.text || '').split('\n');
    ok('S15-b', 15, lines.includes('1 Arcane Signet [CMM] 378'), 'Buy List export keeps the exact printing the player chose', lines.join(' | '));
    ok('S15-c', 15, !(c.lines || []).some(x => x.n === 'Mind Stone'), 'pending (unconfirmed) swap options stay out of confirmed purchases', (c.lines || []).map(x => x.n).join(', '));
  }
  out(R('S15-a', 15, 'PENDING', 'Buy List: cheapest vs on-theme printing per card, with the extra cost of the theme printing shown', 'Phase 08-09'));
}

// ---- 17: existing-deck optimisation is not destructive ----
if (on(17)){
  const pd = L.H.retail('avengers-assemble'); L.H.edh(pd.commander);
  const u = L.upgrades(pd);
  ok('S17-a', 17, u.same && !u.err, 'working out upgrades for a saved deck leaves its cards untouched', (u.err ? 'error ' + u.err : u.n + ' upgrade paths worked out, plus suggested swaps'));
  if (L.run('typeof improvePlan') === 'function'){   // Phase 10 (engine/improve.js); the Apply / History path is checked in suite/v4/improve-ui.mjs
    const before = JSON.stringify(pd.cards), r = L.J('(() => { const P = improvePlan(__d, {goal: "stronger"}), C = improveCompare(__d, P.swaps); return {n: P.swaps.length, why: P.swaps.every(p => p.why.length && p.cutWhy.length), staples: P.swaps.every(p => !/^(sol ring|arcane signet|command tower)$/i.test(p.cut)), cmp: !!(C.before && C.after && C.after.size === C.before.size)}; })()', {__d: pd});
    ok('S17-b', 17, JSON.stringify(pd.cards) === before && r.n > 0 && r.why && r.staples && r.cmp, 'an optimised deck is a proposal: compared with the current deck, every swap explained, the deck untouched until Apply', r.n + ' swaps proposed; deck unchanged: ' + (JSON.stringify(pd.cards) === before));
  } else out(R('S17-b', 17, 'PENDING', 'an optimised deck is a proposal: compared with the current deck, saved only on explicit approval, old version kept', 'Phase 10 (Phase 02 adds profile drafts)'));
}

// ---- 18: conflicting or impossible requirements ----
if (on(18)){
  const g = gen("Atraxa, Praetors' Voice", {tier: 'budget', budget: 15}), c = L.cost(g.d);
  ok('S18-a', 18, c <= 15 || (g.d.conflicts && g.d.conflicts.length), 'an impossible $15 budget is either kept or reported as a conflict, never exceeded silently', '$' + c + ', ' + L.count(g.d) + ' cards, conflict report: ' + (g.d.conflicts ? 'yes' : 'none'), {cost: c}, 'GAP');
  if (has('archBudget')){ const b = gen("Atraxa, Praetors' Voice", {contract: K('balanced', {budget: {limit: 'total', total: 15, adherence: 'strict', measure: 'outOfPocket', tolerance: 0}})}), bc = L.cost(b.d), rep = (b.d.archLast || {}).budget || {};
    ok('S18-d', 18, bc <= 15 || rep.over > 0, 'Architect strict $15 budget: kept, or the overrun is reported (never silent)', '$' + bc + ', reported over $' + (rep.over || 0)); }
  const s = gen('Ghalta, Primal Hunger', {sets: ['spm'], setsMust: true}), f = L.facts(s.d), off = f.filter(x => !x.basic && x.sc !== 'spm');
  ok('S18-b', 18, !off.length, 'a set rule that cannot fill the deck is never broken silently (Ghalta, Spider-Man set only)', off.length + ' cards outside the set: ' + names(off).slice(0, 160), {off: off.length});
  const basics = f.filter(x => x.basic).reduce((s, x) => s + x.q, 0);
  ok('S18-c', 18, (s.d.conflicts && s.d.conflicts.length) || basics <= 45, 'when the rule cannot fill the deck the player is told (not handed a pile of basic lands)', basics + ' basic lands, conflict report: ' + (s.d.conflicts ? 'yes' : 'none'), {basics}, 'GAP');
}

// ---- 19: Commander legality ----
if (on(19)){
  const bad = BENCH.filter(([n]) => !legal(apex[n].d).ok);
  ok('S19-a', 19, !bad.length, 'every generated benchmark deck passes the independent validator (100 cards, identity, singleton, legality)', bad.map(([n]) => n + ' ' + JSON.stringify(legal(apex[n].d).v).slice(0, 80)).join('; ') || BENCH.length + ' decks');
  const base = apex['Edgar Markov'].d, mk = f => { const d = JSON.parse(JSON.stringify(base)); f(d); return L.validate(d).map(v => v.key); };
  const nb = base.cards.find(e => !/^(Plains|Island|Swamp|Mountain|Forest)$/.test(e.n)).n;
  const cases = [
    ['off-colour card', d => { d.cards.pop(); d.cards.push({n: 'Llanowar Elves', q: 1}); }, 'off_color_identity'],
    ['two copies of a nonbasic', d => { d.cards.pop(); d.cards.push({n: nb, q: 1}); }, 'singleton_conflict'],
    ['card not legal in Commander', d => { d.cards.pop(); d.cards.push({n: 'Mana Crypt', q: 1}); }, null],
    ['99 cards', d => { d.cards.pop(); }, 'wrong_deck_size'],
    ['non-legendary commander', d => { d.commander = 'Llanowar Elves'; }, 'commander_ineligible'],
  ];
  for (const [what, f, key] of cases){ const v = mk(f); ok('S19-' + what.split(' ')[0].slice(0, 4), 19, key ? v.includes(key) : v.length > 0, 'the validator catches: ' + what, [...new Set(v)].join(',') || 'nothing flagged'); }
}

// ---- 25: critical staples are never lost (owner, 6 Dec: "we shouldnt be losing critical cards like sol ring ever") ----
// Critical: the generator's own staples (STAPLES: Sol Ring; Arcane Signet in a coloured deck) and Command Tower in a deck of
// two or more colours. Each one must be in every deck this run built or refilled, unless the deck's own rules rule it out
// (not legal, outside the colours, a set / universe / owned-only rule, the player excluded it).
if (on(25)){
  if (on(25) && !want.includes('all')) for (const [n] of BENCH) gen(n, {});
  const crit = d => L.J(`(() => { const d = __d, id = ctxOf(d).ident || [], dis = new Set((d.dismissed || []).map(norm)), own = __own;
    const list = STAPLES.filter(([n, col]) => !col || id.length).map(([n]) => n).concat(id.length >= 2 ? ['Command Tower'] : []);
    return list.map(n => { const c = find(n), allowed = !!c && legalIn(c, d.format) && c.ci.every(k => id.includes(k)) && mustOk(c, d) && !dis.has(c._n) && (!own || own.includes(c._n));
      return {n, allowed, in: d.cards.some(e => norm(e.n) === norm(n))}; }); })()`, {__d: d, __own: null});
  const miss = [], ruled = [];
  for (const m of made){ const own = m.opts.ownOnly ? new Set((m.opts.own || []).map(x => x.toLowerCase())) : null;
    for (const x of crit(m.d)){ const allowed = x.allowed && (!own || own.has(x.n.toLowerCase()));
      if (allowed && !x.in) miss.push(m.label + ': ' + x.n); else if (!allowed) ruled.push(m.label.split(' {')[0] + ': ' + x.n); } }
  ok('S25-a', 25, !miss.length, 'critical staples (Sol Ring, Arcane Signet, Command Tower) are in every deck built or refilled unless its rules exclude them', (miss.join('; ') || made.length + ' decks checked') + (ruled.length ? '; ruled out by the deck\'s own rules: ' + [...new Set(ruled)].slice(0, 6).join(', ') : ''));
  // a forced-role or quota setting (Phase 03: UP.ledger, UP.stratOpt, UP.stratPayN) must keep them too
  const P3 = ['ledger', 'stratOpt', 'stratPayN'].filter(k => L.run('typeof UP.' + k) !== 'undefined');
  if (P3.length){
    const keep = L.J('JSON.stringify({ledger: UP.ledger, stratOpt: UP.stratOpt, stratPayN: UP.stratPayN})'), lost = [];
    L.run('Object.assign(UP, {ledger: 1, stratOpt: 1, stratPayN: 3})');
    try { for (const [n] of BENCH){ const g = L.gen(n, {}); for (const x of crit(g.d)) if (x.allowed && !x.in) lost.push(n + ': ' + x.n); } }
    finally { L.run('Object.assign(UP, ' + keep + ')'); }
    ok('S25-b', 25, !lost.length, 'with the Phase 03 strategy settings on (' + P3.join(', ') + '), every benchmark deck keeps its critical staples', lost.join('; ') || BENCH.length + ' decks');
  } else out(R('S25-b', 25, 'PENDING', 'forced-role / quota settings keep critical staples', 'Phase 03 settings not on this branch'));
  // how close each staple sits to a weakest-first cut (any quota that swaps out the lowest-rated cards would take it first)
  if (L.run('typeof strValue') === 'function'){
    const risk = [];
    for (const [n] of BENCH){ L.H.edh(n); const r = L.J(`(() => { const d = __d, sp = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land), v = sp.map(c => [c.n, strValue(c, d, false)]).sort((a, b) => a[1] - b[1]);
        return ['Sol Ring', 'Arcane Signet'].map(x => [x, v.findIndex(y => y[0] === x), v.length]).filter(x => x[1] >= 0 && x[1] < x[2] / 4); })()`, {__d: apex[n] ? apex[n].d : gen(n, {}).d});
      r.forEach(([x, i, t]) => risk.push(n.split(',')[0] + ': ' + x + ' ' + (i + 1) + '/' + t)); }
    out(R('S25-c', 25, 'INFO', 'staples in the bottom quarter of the card-strength ranking (a weakest-first cut would drop them)', risk.join('; ') || 'none'));
  }
}

// ---- benchmark measurements: cost-versus-payoff of each mechanic (no thresholds agreed yet: INFO) ----
if (on('bench')){
  const RX = {sacOut: /\bsacrifice an(?:other)? (?:creature|artifact|permanent)\b/i, fodder: /\bcreate\b[^.]*\btoken/i,
    landfall: /\blandfall\b|whenever a land (?:you control )?enters/i, extraLand: /play an additional land|put (?:a|up to \w+) land cards? [^.]*onto the battlefield/i,
    gain: /\byou gain \d+ life|\bgain life\b/i, gainPay: /whenever you gain life/i, discard: /\bdiscard (?:a|two|x|that|any)/i,
    discPay: /\bmadness\b|whenever you discard|\bflashback\b|from your graveyard/i, prolif: /\bproliferate\b/i, counters: /\+1\/\+1 counter|\bcounters? on\b|loyalty/i};
  const rows = [];
  for (const [n, kind] of BENCH){ const d = apex[n].d; const o = L.J('__d.cards.map(e => [e.q, (find(e.n) || {}).o || ""])', {__d: d});
    const m = {}; for (const k in RX) m[k] = o.reduce((s, [q, t]) => s + (RX[k].test(t) ? q : 0), 0);
    const f = L.facts(d); m.ownBounce = nonland(f).filter(x => x.own).length; m.lands = f.filter(x => x.land).reduce((s, x) => s + x.q, 0); m.cost = L.cost(d);
    rows.push({n, kind, m});
    out(R('BENCH', 'bench', 'INFO', n + ' (' + kind + ')', Object.entries(m).map(([k, v]) => k + ' ' + v).join(', '), m)); }
}

const cnt = s => results.filter(r => r.status === s).length;
console.log(`${cnt('PASS')} passed, ${cnt('FAIL')} failed, ${cnt('GAP')} gaps, ${cnt('PENDING')} pending, ${cnt('INFO')} info — ${Math.round((Date.now() - t0) / 1000)} s`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({at: new Date().toISOString(), engine: path.resolve(process.argv[2] || '../candidate'), results}, null, 1));
process.exitCode = cnt('FAIL') || (STRICT && cnt('GAP')) ? 1 : 0;
