// V4 Phase 10 checks: improve an existing deck (engine/improve.js), directive scenario 17 (existing-deck optimization without
// destructive overwrite) and Aaron's staples rule. Usage (from proto/tests): node v4/improve.js ../candidate   ~2-4 min.
// One line per check, "N passed, M failed".
const path = require('path');
const L = require('../v4reg/lib.js')(path.resolve(process.argv[2] || '../candidate')), J = L.J;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
const legal = d => L.validate(d).length === 0;
const copy = d => JSON.parse(JSON.stringify(d));
const sig = d => JSON.stringify(d.cards.map(e => [e.n, e.q, !!e.l]).sort());
const plan = (d, o) => J('(() => { const o = Object.assign({}, __o || {}); if (o.own) o.own = new Set(o.own.map(norm)); return improvePlan(__d, o); })()', {__d: d, __o: o || null});
const check = (d, o) => J('improveCheck(__d, __o || {})', {__d: d, __o: o || null});
const cmp = (d, s) => J('(() => { const r = improveCompare(__d, __s); delete r.deck; return r; })()', {__d: d, __s: s});
const after = (d, s) => J('improveAfter(__d, __s)', {__d: d, __s: s});
const STAPLE = /^(sol ring|arcane signet|command tower)$/i;
const noStapleCut = P => P.swaps.every(p => !STAPLE.test(p.cut));
const reasons = P => P.swaps.every(p => p.why.length && p.cutWhy.length);

// ---------- a saved deck to improve: Edgar Markov, Mid price level, with a few weak spots made on purpose ----------
const g = L.gen('Edgar Markov', {tier: 'mid'}), d0 = g.d;
d0.id = 'imp'; d0.name = 'Edgar';
T('IM-00', 'the saved deck is a legal 100-card deck', L.count(d0) === 100 && legal(d0), L.count(d0));
const s0 = sig(d0);

// weaknesses: take out ramp and Sol Ring for weaker cards
const weak = copy(d0);
const ramp = weak.cards.filter(e => J('(() => { const c = find(__n); return !!c && !tags(c).land && tags(c).roles.has("ramp") && !/^sol ring$/i.test(c.n); })()', {__n: e.n})).slice(0, 4).map(e => e.n);
J('(() => { __r.concat(["Sol Ring"]).forEach(n => cutCard(__d, n, 1)); ["Grizzly Bears", "Hill Giant", "Gray Ogre", "Craw Wurm", "Fugitive Wizard"].slice(0, __r.length + 1).forEach(n => addCard(__d, n, 1)); return 1; })()', {__d: weak, __r: ramp});
Object.assign(weak, J('__d', {__d: weak}));
const W = check(weak);
T('IM-01', 'weaknesses: short ramp is found, with a fix category', W.items.some(x => x.key === 'ramp' && x.goal === 'fix' && x.kind === 'ramp'), JSON.stringify(W.items.map(x => x.key)));
T('IM-02', 'weaknesses: a missing Sol Ring is found', W.items.some(x => x.key === 'staples' && /Sol Ring/.test(x.text)), JSON.stringify(W.items.map(x => x.text)));
T('IM-03', 'weaknesses read the ways to win (winCheck)', W.win && Array.isArray(W.win.routes), JSON.stringify(W.win).slice(0, 120));

// ---------- scenario 17: a proposal never changes the deck ----------
const ws = sig(weak);
const Pf = plan(weak, {goal: 'fix', kind: 'ramp'});
T('S17-a', 'Improve a category (ramp) proposes swaps that add ramp', Pf.swaps.length >= 2 && Pf.swaps.every(p => J('tags(find(__n)).roles.has("ramp")', {__n: p.add})), JSON.stringify(Pf.swaps.map(p => p.add)));
T('S17-b', 'the saved deck is unchanged by any proposal', sig(weak) === ws);
T('S17-c', 'every proposed add and cut has a reason', reasons(Pf), JSON.stringify(Pf.swaps[0]));
const Ps = plan(weak, {goal: 'staples'});
T('IM-04', 'Restore staples brings Sol Ring back for the card the deck can best spare', Ps.swaps.some(p => p.add === 'Sol Ring') && noStapleCut(Ps), JSON.stringify(Ps.swaps));

// ---------- stronger / Apex ----------
const P1 = plan(d0, {goal: 'stronger'});
T('IM-05', 'Make it stronger proposes up to 10 swaps, each with a reason', P1.swaps.length > 0 && P1.swaps.length <= 10 && reasons(P1), P1.swaps.length + ' ' + JSON.stringify(P1.notes));
T('IM-06', 'no proposal cuts Sol Ring, Arcane Signet or Command Tower (Aaron, 6 Dec)', [P1, Pf, Ps].every(noStapleCut));
const A1 = after(d0, P1.swaps);
T('IM-07', 'the deck after the swaps is still a legal 100-card deck', L.count(A1) === 100 && legal(A1), L.count(A1) + ' ' + JSON.stringify(L.validate(A1)).slice(0, 200));
const lock = P1.swaps.slice(0, 2).map(p => p.cut), excl = P1.swaps.slice(0, 2).map(p => p.add);
const P2 = plan(d0, {goal: 'stronger', lock, exclude: excl});
T('IM-08', 'locked cards are never cut and excluded cards never added', P2.swaps.every(p => !lock.includes(p.cut) && !excl.includes(p.add)), JSON.stringify(P2.swaps.map(p => p.cut + '>' + p.add)));
const dl = copy(d0); dl.cards.forEach((e, i) => { if (P1.swaps.some(p => p.cut === e.n)) e.l = true; });
const P3 = plan(dl, {goal: 'stronger'});
T('IM-09', 'a card locked on the deck is never cut', P3.swaps.every(p => !P1.swaps.some(q => q.cut === p.cut)));
const dd = copy(d0); dd.dismissed = (dd.dismissed || []).concat(P1.swaps.slice(0, 3).map(p => p.add));
const P4 = plan(dd, {goal: 'stronger'});
T('IM-10', 'a card the player ruled out is never proposed', P4.swaps.every(p => !dd.dismissed.includes(p.add)));
const Pa = plan(d0, {goal: 'apex'});
T('IM-11', 'Apex optimize proposes swaps within the rules (staples kept, legal after)', Pa.swaps.length > 0 && noStapleCut(Pa) && legal(after(d0, Pa.swaps)), Pa.swaps.length);

// ---------- cheaper and a new budget ----------
const cost0 = L.cost(d0);
const budget = Math.round(cost0 * 0.7);
const Pc = plan(d0, {goal: 'cheaper', budget, n: 30});
const Ac = after(d0, Pc.swaps);
T('IM-12', 'Make it cheaper: every swap saves money and keeps the job', Pc.swaps.length > 0 && Pc.swaps.every(p => p.dp < 0 && /same job|same colours/.test(p.why[0])), JSON.stringify(Pc.swaps.slice(0, 2)));
T('IM-13', 'a new budget: the deck after costs less, and meets the budget or says why not', L.cost(Ac) < cost0 && (L.cost(Ac) <= budget || Pc.notes.some(x => /over/.test(x))), '$' + cost0 + ' -> $' + L.cost(Ac) + ' for $' + budget + ' ' + JSON.stringify(Pc.notes));
T('IM-14', 'the cheaper deck is legal and keeps its staples', legal(Ac) && ['Sol Ring', 'Arcane Signet'].every(n => Ac.cards.some(e => e.n === n) === d0.cards.some(e => e.n === n)));
const Pb = plan(d0, {goal: 'stronger', budget: cost0});
T('IM-15', 'with a budget, stronger swaps never take the deck over it', L.cost(after(d0, Pb.swaps)) <= cost0 + 0.01, L.cost(after(d0, Pb.swaps)) + ' vs ' + cost0);

// ---------- compare ----------
const C = cmp(d0, P1.swaps);
T('IM-16', 'compare shows before and after: cards, cost, owned/missing, lands, jobs, ways to win', C.before.size === 100 && C.after.size === 100 && C.before.cost != null && C.after.roles && C.after.wins != null && C.after.targets.lands > 0, JSON.stringify(C.after).slice(0, 200));

// ---------- theme: Peter Parker toward Marvel ----------
const gp = L.gen('Peter Parker // Amazing Spider-Man', {tier: 'mid'}), p0 = gp.d;
if (L.count(p0) === 100) {
  const Pt = plan(p0, {goal: 'theme', theme: {universes: ['marvel'], types: ['creature']}, n: 8});
  const onM = n => J('archRowOk(find(__n), {sets: [], universes: ["marvel"]}, {commander: __c})', {__n: n, __c: p0.commander});
  T('IM-17', 'Make it more on theme: Marvel creatures replace off-theme creatures', Pt.swaps.length > 0 && Pt.swaps.every(p => onM(p.add) && !onM(p.cut)), JSON.stringify(Pt.swaps.slice(0, 3)) + JSON.stringify(Pt.notes));
  T('IM-18', 'the on-theme deck stays legal', legal(after(p0, Pt.swaps)));
} else T('IM-17', 'Peter Parker deck generated', false, L.count(p0));

T('S17-z', 'after every check the original saved deck is byte for byte as generated', sig(d0) === s0);
const pass = res.filter(Boolean).length;
console.log(pass + ' passed, ' + (res.length - pass) + ' failed');
process.exit(res.length - pass ? 1 : 0);
