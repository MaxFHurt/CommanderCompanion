// Text box exchange (engine/textswap.js, UP.swap): Deadpool decks built with it off and on, read on both settings.
// Usage (from proto/tests): node v4/swap.js ../candidate <mode auto|his|none> <budget> [commander name]   One JSON line.
//   auto = the commander's own EDHREC themes; his = Reanimator + annoy + life gain picked (the owner's plans); none = no play data
//   SWKEY=swapSac compares that setting off and on instead
//   EDHX=<folder> adds EDHREC pages (h.js)
const path = require('path'), fs = require('fs'), zlib = require('zlib'), cp = require('child_process'), os = require('os');
const [, , dir, mode, bud, cmd = 'Deadpool, Trading Card'] = process.argv;
const H = require('../h.js')(path.resolve(dir || '../candidate')), X = H.ctx, run = H.run;
X.__blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../strength/strength.json.gz')))); X.__blob.cmd = {};
run('useStrength(__blob)'); run(`EDH = {key: '', map: null, decks: 0, state: 'fail'}`);
if (mode !== 'none') H.edh(cmd);
Object.assign(X, {__k: process.env.SWKEY || 'swap', __n: cmd, __b: +bud, __m: mode});
const build = sw => JSON.parse(run(`(() => { UP[__k] = ${sw};
  const d = {id: 'g', name: 'g', format: 'commander', commander: '', tier: 'apex', aims: [], tribe: '', colors: [], aimLocked: false, cards: [], dismissed: [], auto: 'commander', src: 'generated'};
  setCommander(d, __n);
  const ea = (EDH.key === d.commander && EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug).filter(a => (EDH.tmap || {})[a.slice(4)]);
  if (__m === 'his') { d.aims = ['pack:reanimator:pay=hurt.heal', 'pack:annoy', 'pack:lifegain']; d.aimAuto = false; d.aimLocked = true; d.aimMain = 1; }
  else if (ea.length) { d.aims = ea; d.aimAuto = true; }
  d.themeFirst = true; d.upSet = Object.assign({}, UPSET_DEF, {theme: 2});
  const k = (d.contract = archNew('balanced'));
  k.commander = d.commander; k.combos = {mode: 'wanted', level: 3, auto: true}; k.budget.level = 'apex';
  Object.assign(k.budget, __b ? {limit: 'total', total: __b, adherence: 'flexible'} : {limit: 'unlimited', total: null});
  genDeck(d, [], null, new Set(), 'apex');
  if (!__b && EDH.key === d.commander && EDH.state === 'ok' && EDH.decks > 0) genFinish(d, 'apex', new Set(), new Set());
  return JSON.stringify({d, themes: ctxOf(d).cmdThemes, aims: d.aims, roles: d.cards.map(e => [e.n].concat(swapRole(find(e.n)))).filter(x => x[1] >= 0.5)}); })()`));
const read = (d, sw) => { X.__d = JSON.parse(JSON.stringify(d)); return JSON.parse(run(`(() => { UP[__k] = ${sw}; const d = __d, A = analyze(d), e = evaluateDeck(d); return JSON.stringify({power: +goalPower(d).toFixed(1), score: +(e.total != null ? e.total : e.score).toFixed(1), bad: deckHealth(d, A, e).filter(y => y.s !== 'good').map(y => y.k + ' ' + y.t), cost: Math.round(deckCost(d, new Set()))}); })()`)); };
// Each build and each reading runs in its own process: the engine keeps card values between readings
if (process.env.STEP) { const [what, sw, f] = process.env.STEP.split('|'); fs.writeFileSync(process.env.OUT, JSON.stringify(what === 'build' ? build(+sw) : read(JSON.parse(fs.readFileSync(f)).d, +sw))); process.exit(0); }
const step = (st, i) => new Promise((ok, no) => { const o = path.join(os.tmpdir(), 'swap-' + process.pid + '-' + i); cp.execFile(process.execPath, process.argv.slice(1), {env: Object.assign({}, process.env, {STEP: st, OUT: o})}, (e, out, err) => (e ? no(new Error(err)) : ok(o))); });
const find1 = n => JSON.parse(run(`JSON.stringify(find(${JSON.stringify(n)}))`));
(async () => {
const [fa, fb] = await Promise.all([step('build|0', 0), step('build|1', 1)]), J = f => JSON.parse(fs.readFileSync(f)), a = J(fa), b = J(fb), N = x => new Set(x.d.cards.map(e => e.n)), A = N(a), B = N(b);
const R = (await Promise.all([step('read|0|' + fa, 2), step('read|1|' + fa, 3), step('read|0|' + fb, 4), step('read|1|' + fb, 5)])).map(J);
if (mode === 'none') H.edh(cmd);
const page = x => JSON.parse(run(`JSON.stringify(${JSON.stringify([...x])}.map(n => EDH.map && edhOf(EDH.map, find(n))).reduce((a, e) => (e && e.syn >= 0.1 ? [a[0] + 1, a[1] + e.syn] : a), [0, 0]).map(v => +v.toFixed(1)))`));   // the commander's signature cards on its EDHREC page, and their synergy
if (process.env.LISTS) fs.writeFileSync(process.env.LISTS, JSON.stringify({before: a.d.cards.map(e => [e.q, e.n, (find1(e.n) || {}).p]), after: b.d.cards.map(e => [e.q, e.n, (find1(e.n) || {}).p])}));
console.log(JSON.stringify({cmd, page: [page(A), page(B)], mode, bud: +bud, themes: [a.themes, b.themes], aims: [a.aims, b.aims], before: {old: R[0], new: R[1], n: a.roles.length}, after: {old: R[2], new: R[3], n: b.roles.length},
  out: [...A].filter(n => !B.has(n)), in: [...B].filter(n => !A.has(n)).map(n => { const r = b.roles.find(x => x[0] === n); return r ? n + ' [' + r[1] + ']' : n; })}));
})();
