// Which card an upgrade replaces (owner, 31 Dec): the worst one by power, plan and health together, and health leads only when the
// swap mends a real problem. Usage (from proto/tests): node v4/worstcut.js ../candidate [deck] ; SHOW=1 lists the rows
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run, SD = path.join(__dirname, '../strength'), slug = process.argv[3] || 'wakanda-forever';
let pass = 0, fail = 0;
const ok = (n, c, more) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c || more == null ? '' : ' :: ' + JSON.stringify(more).slice(0, 600))); };
X.__blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(SD + '/strength.json.gz'))); X.__blob.cmd = X.__blob.cmd || {}; run('useStrength(__blob)');
X.__d = H.retail(slug); H.edh(run('__d.commander'));
run(`var __refs = new Map(); function apexFor(d) { const k = apexKey(d); if (!__refs.has(k)) __refs.set(k, apexRef(d)); return __refs.get(k); }
__d.upSet = Object.assign({}, UPSET_DEF); __d.tier = 'apex';
var rowsOf = (d, w) => { UP.worst = w; const U = upgradePaths(d); strengthPaths(d, U); const W = cutWorth(d, true), A = analyze(d), all = Object.keys(W).sort((a, b) => W[a].w - W[b].w); UP.worst = 1;
  return U.paths.map(l => { const p = l.opts.apex || l.opts.mid || l.opts.budget; return {cut: l.cut, add: p.add, g: p.dScore, rank: all.indexOf(l.cut), w: W[l.cut] && W[l.cut].w, fix: !!W[l.cut] && cutFixes(W[l.cut], find(p.add), d, A), why: p.cutWhy}; }); };
// the owner's case: short of ramp, too much removal
var sick = JSON.parse(JSON.stringify(__d)); sick.id = 'sick';
{ const id = ctxOf(sick).ident, J = c => STR_ROLES.filter(r => tags(c).roles.has(r)), free = (r, bad) => LIB.filter(c => c.r && c.r < 6000 && J(c).join() === r && !tags(c).land && !c.gc && c.ci.every(z => id.includes(z)) && !entryOf(sick, c.n) && legalIn(c, 'commander') && !planCard(c, sick)).sort((a, b) => bad ? b.r - a.r : a.r - b.r);
  const rem = free('removal').filter((c, i) => i % 6 === 0).slice(0, 9), out = sick.cards.map(e => find(e.n)).filter(c => J(c).join() === 'ramp').slice(0, 7).concat(sick.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !J(c).length && planCard(c, sick)).slice(0, 2));
  out.forEach((c, i) => { cutCard(sick, c.n, 1); addCard(sick, rem[i].n, 1); }); }
var ramp = LIB.filter(c => c.r && STR_ROLES.filter(r => tags(c).roles.has(r)).join() === 'ramp' && !tags(c).land && c.ci.every(z => ctxOf(sick).ident.includes(z)) && !entryOf(sick, c.n) && !entryOf(__d, c.n)).sort((a, b) => a.r - b.r)[0].n;`);
const show = (t, L) => process.env.SHOW && console.log(t + '\n' + L.map(r => '  #' + (r.rank + 1) + (r.fix ? ' FIX ' : ' ') + r.cut + ' ' + (r.w || 0).toFixed(2) + ' > ' + r.add + ' +' + (+r.g).toFixed(1) + '  ' + (r.why || [])[0]).join('\n'));
const mean = L => L.reduce((a, r) => a + r.rank, 0) / Math.max(1, L.length), g = (e) => JSON.parse(run('JSON.stringify(' + e + ')'));
const n0 = g('rowsOf(__d, 0)'), n1 = g('rowsOf(__d, 1)'); show('before', n0); show('after', n1);
ok('WC-01 upgrades take out worse cards than the weakest-card rule did', n1.length >= n0.length * 0.7 && mean(n1) <= mean(n0) + 1, [mean(n0), mean(n1), n0.length, n1.length]);
ok('WC-02 every row still adds power', n1.every(r => r.g > 0), n1);
const s = g('(() => { const A = analyze(sick); return {rem: [A.roles.removal, A.T.removal], ramp: [manaCount(A)], over: jobTooMany(sick, A, "removal"), short: jobShort(A, "ramp"), add: ramp, many: STR_ROLES.filter(r => jobTooMany(sick, A, r))}; })()');
ok('WC-03 the sample deck is short of ramp and has too much removal', s.over && s.short, s);
const c = g('(() => { const W = cutWorth(sick); return bestCuts(sick, ramp, 5).map(x => [x.n, x.tier, x.w, STR_ROLES.filter(r => tags(find(x.n)).roles.has(r)).join(), x.why[0]]); })()'); if (process.env.SHOW) console.log(s, c);
ok('WC-04 adding ramp there takes out the worst removal spell', c.length > 1 && c.every(x => x[1] === 0.5 && x[3].split(',').every(r => s.many.includes(r))) && c.some(x => /removal/.test(x[3])) && c.every((x, i) => !i || x[2] >= c[i - 1][2]), c);
const s0 = g('rowsOf(sick, 0)'), s1 = g('rowsOf(sick, 1)'); show('sick before', s0); show('sick after', s1);
ok('WC-05 its upgrades mend the surplus', s1.some(r => r.fix) && s1.filter(r => r.fix).length >= s0.filter(r => r.fix).length, [s0, s1]);
// a healthy deck: a job a card or two over is no reason to keep a poor ramp card
const r = g(`(() => { const d = JSON.parse(JSON.stringify(__d)); d.id = 'slight'; const A = analyze(d); return {mild: STR_ROLES.filter(x => jobOver(d, A, x) > 0 && !jobTooMany(d, A, x)), many: STR_ROLES.filter(x => jobTooMany(d, A, x)), short: jobShort(A, 'ramp'), cuts: bestCuts(d, ramp, 3).map(x => [x.n, x.tier, tags(find(x.n)).roles.has('ramp')])}; })()`); if (process.env.SHOW) console.log(r);
ok('WC-06 with nothing wrong, good ramp replaces poor ramp', r.many.length || r.short || r.cuts.every(x => x[2]), r);
ok('WC-07 a locked card and one the player keeps are never replaced', run(`(() => { const d = JSON.parse(JSON.stringify(__d)); d.id = 'lock'; const L = rowsOf(d, 1).map(x => x.cut).slice(0, 2); L.forEach(n => (entryOf(d, n).l = true)); return !rowsOf(d, 1).some(x => L.includes(x.cut)); })()`));
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
