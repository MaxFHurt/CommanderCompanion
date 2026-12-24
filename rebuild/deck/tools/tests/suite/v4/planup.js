// Upgrades fit the plan (owner, 24 Dec): the stock Turtle precon as the deck page opens it, with the snapshot's play data and the
// committed card strength data. Usage (from proto/tests): node v4/planup.js ../candidate
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run, SD = path.join(__dirname, '../strength');
let pass = 0, fail = 0;
const ok = (n, c, more) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c || more == null ? '' : ' :: ' + JSON.stringify(more).slice(0, 400))); };
const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(SD + '/strength.json.gz'))); blob.cmd = {};
blob.cmd['heroes-in-a-half-shell'] = JSON.parse(fs.readFileSync(SD + '/strength/heroes-in-a-half-shell.json', 'utf8'));
X.__blob = blob; run('useStrength(__blob)');
X.__d = H.retail('turtle-power'); H.edh(run('__d.commander'));
run('var __refs = new Map(); function apexFor(d) { const k = apexKey(d); if (!__refs.has(k)) __refs.set(k, apexRef(d)); return __refs.get(k); } __d.upSet = Object.assign({}, UPSET_DEF); __d.tier = "budget";');
const power = () => run(`(() => { const SR = strengthRef(__d), P = strRefParts(__d, SR); return 100 * (evaluateDeck(__d, {games: 300, str: true, strRef: SR}).exact - P.floor) / (P.apex - P.floor); })()`);
const p0 = power();
ok('PU-01 a stock precon reads well above 0 and below its Apex build', p0 > 30 && p0 < 95, p0);
ok('PU-02 Budget and Mid builds sit between the precon and Apex', run('(() => { const P = strRefParts(__d, strengthRef(__d)); return P.floor < P.budget && P.budget < P.apex; })()'));
ok('PU-03 a card that counts your colors fits a five-color deck, not a two-color one', run(`(() => { const c = find("Conqueror's Flail"); return onPlan(c, __d) && colourFit(c, __d) > 0 && !colourFit(c, {commander: 'Winota, Joiner of Forces', cards: [], aims: [], format: 'commander'}); })()`));
ok('PU-04 All Will Be One pays off a commander that puts counters', run(`paysCmd(find('All Will Be One'), __d)`));
ok('PU-05 a free counterspell may not replace a plan card', run(`!planSwapOk(find('The Ozolith'), find('Fierce Guardianship'), __d) && !planSwapOk(find('All Will Be One'), find('Swan Song'), __d) && planSwapOk(find('The Ozolith'), find('Sol Ring'), __d)`));
// an alternative the player chose stays its row's pick, whichever row and alternative it is
const HP = JSON.parse(run(`(() => { const U = upgradePaths(__d); strengthPaths(__d, U); const lost = []; let n = 0;
  for (const L of U.paths.slice(-6)) { const a = ((L.alts || {}).apex || []).slice(-1)[0]; if (!a || !L.opts.apex) continue; n++;
    __d.recP = {[norm(a.n)]: {t: 'apex', p: a.p, pair: {cut: L.cut, add: a.n, q: 1, t: 'apex'}, chosen: true}};
    const V = upgradePaths(__d); strengthPaths(__d, V); const M = V.paths.find(x => x.cut === L.cut); if (!M || !M.opts.apex || M.opts.apex.add !== a.n) lost.push(L.cut + ' > ' + a.n + ' +' + a.dScore); }
  delete __d.recP; return JSON.stringify({n, lost}); })()`));
ok('PU-11 a chosen alternative stays the pick for its slot', HP.n > 0 && !HP.lost.length, HP);
// follow the list until it is empty
const R = JSON.parse(run(`(() => { const out = {rounds: 0, low: [], off: [], recut: [], done: false}, added = new Set();
  for (let r = 0; r < 12; r++) { const U = upgradePaths(__d); strengthPaths(__d, U);
    U.paths.forEach(L => Object.values(L.opts).map(p => p.add + '|' + p.dScore).concat(...Object.values(L.alts || {}).map(A => A.map(a => a.n + '|' + a.dScore))).forEach(x => { const [n, g] = x.split('|');
      if (!(+g >= UP.upMin)) out.low.push(L.cut + ' > ' + x); if (!planSwapOk(find(L.cut), find(n), __d)) out.off.push(L.cut + ' > ' + n); }));
    const L = U.paths.map(l => [l.cut, tierPick(l, 'apex')]).filter(x => x[1]); if (!L.length) { out.done = true; break; } out.rounds++;
    L.forEach(([c]) => added.has(c) && out.recut.push(c));
    for (const [c, p] of L.slice(0, 5)) { if (!entryOf(__d, c) || entryOf(__d, p.add)) continue; cutCard(__d, c, 1); addCard(__d, p.add, 1); const e = entryOf(__d, p.add); if (e) e.hist = [{n: c, q: 1}]; added.add(p.add); } }
  return JSON.stringify(out); })()`));
const p1 = power();
ok('PU-06 every upgrade and alternative adds real power', !R.low.length, R.low);
ok('PU-07 every upgrade and alternative fits the plan', !R.off.length, R.off);
ok('PU-08 a card the app added is never offered as a cut', !R.recut.length, R.recut);
ok('PU-09 following the list ends: the deck is optimized', R.done, R.rounds);
ok('PU-10 the upgraded deck reads stronger (' + p0.toFixed(0) + ' to ' + p1.toFixed(0) + ')', p1 > p0 + 5, [p0, p1]);
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
