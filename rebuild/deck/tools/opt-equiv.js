#!/usr/bin/env node
// Equivalence harness for the optimisation work (ROADMAP 99: "every result identical"). See tools/OPT_PLAN.md.
//
//   node opt-equiv.js run <out.json> [--cand DIR] [--suite DIR] [--jobs N] [--only a,b] [--sections list] [--gen 0|1]
//   node opt-equiv.js cmp <a.json> <b.json> [--tol 1e-9]
//   node opt-equiv.js list
//
// run: loads the engine (data + engine files of files.json, as the page's worker does) in Node against the frozen test data, and
//   records, per deck (10 precons + the 5 workbook decks) and for a few generated decks, everything a speed change must not move:
//   score     deck score (total, exact, cmp, parts, contrib, raw, why), power (strengthPower), Apex/Mid/Budget reference scores
//             (strRefParts), analysis summary
//   upgrades  the whole Upgrades list as the page builds it: upgradePaths, scoreCheck, stickTheme, strengthPaths, then the
//             Highest-score search (poolScout, poolQueue, poolApply, poolPromote, stickTheme, strengthPaths): rows, tiers, picks,
//             chips (dScore, gain, sGain, bar), alternatives, why/cutWhy, package check, counts and costs
//   fix       the Fix menus (ramp, draw, removal, wipe, curve, wins via the power bar; Mana and Lands via fresh practice games;
//             the Lands/Ramp "ways to fix it" plans)
//   play      practice-game summaries: simulate(d, 300, 7) and practiceGames(d, 40, 7) (hash and the headline numbers)
//   gen       generated decks (genDeck) for 3 commanders at Apex and Mid: card list, tier, score
//   Timings go to .timings of the output, never into the compared data.
// cmp: diffs two runs; prints every differing path (first 40 per task) and exits 1 if any. Exact by default (strings and numbers
//   byte-identical); --tol N lets numbers differ by N (absolute, or relative for |x|>1) when a value is inherently noisy.
//   Nothing in these sections is noisy: the engine uses no Math.random and every practice game is keyed (checked: two runs of
//   the same build are byte-identical, so the default tolerance is 0).
// Needs the test layout: sh tools/tests/suite/setup.sh <folder> (SUITE defaults to $OPT_SUITE, else the newest
//   /home/user/dc-runs/*/proto/tests, else ../../../../dc-test/proto/tests). --cand DIR is the app folder to measure (default: the
//   candidate next to SUITE, i.e. <folder>/proto/candidate; use --cand <repo>/rebuild/deck to measure the working tree directly).
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };

const PRECONS = [['avengers-assemble', 'Captain_America'], ['doom-prevails', 'Doctor_Doom'], ['tramplesaurus-rex', 'Ghalta'], ['turtle-power', 'Leonardo'], ['wakanda-forever', 'TChalla'],
  ['calling-all-angels', 'Giada'], ['keen-engineering', 'Sai'], ['wretched-ranks', 'Ghoulcaller_Gisa'], ['reign-of-dragons', 'Lathliss'], ['fantastic-four', 'Invisible_Woman']].map(x => x[0]);
const WB = ['Avengers Assemble', 'Doom Prevails', 'Tramplesaurus Rex', 'Turtle Power', 'Wakanda Forever'];
const GENS = [['doom-prevails', 'apex'], ['doom-prevails', 'mid'], ['tramplesaurus-rex', 'apex'], ['tramplesaurus-rex', 'mid'], ['calling-all-angels', 'apex'], ['calling-all-angels', 'mid']];
const ALL = ['score', 'upgrades', 'fix', 'play'];
function tasks(only, withGen) {
  const t = [];
  PRECONS.forEach(s => t.push('deck:' + s)); WB.forEach(s => t.push('wb:' + s.toLowerCase().replace(/ /g, '-')));
  if (withGen) GENS.forEach(([s, tier]) => t.push('gen:' + s + ':' + tier));
  return only ? t.filter(x => only.some(o => x.includes(o))) : t;
}

function findSuite() {
  const c = [flag('suite'), process.env.OPT_SUITE].filter(Boolean);
  try { const base = '/home/user/dc-runs'; fs.readdirSync(base).map(n => path.join(base, n, 'proto/tests')).filter(p => fs.existsSync(path.join(p, 'h.js')))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).forEach(p => c.push(p)); } catch (e) {}
  const s = c.find(p => fs.existsSync(path.join(p, 'h.js')));
  if (!s) { console.error('no test layout found: sh tools/tests/suite/setup.sh <folder>, then --suite <folder>/proto/tests'); process.exit(2); }
  return path.resolve(s);
}

// ---- canonical form: sorted keys, Map/Set as arrays, functions and timings dropped, NaN/undefined as null ----
// timings, and the lazy caches the engine hangs on shared card objects (_fin, _ft, _ix, _mt ...: they depend on what ran earlier in the process) and apexRef.eff (the qShow cache, filled lazily since package B)
const DROP = /^(ms|.*Ms|t0|at|checkMs|poolMs|barMs|_(?!dbg).*)$/;
function canon(v, depth, seen, pk) {
  if (v === undefined || typeof v === 'function') return undefined;
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
  if ((depth || 0) > 40) return '<deep>';
  seen = seen || new Set(); if (seen.has(v)) return '<cycle>'; seen.add(v);
  let out;
  if (v instanceof Map) out = [...v.entries()].map(([k, x]) => [canon(k, depth + 1, seen), canon(x, depth + 1, seen)]);
  else if (v instanceof Set) out = [...v].map(x => canon(x, depth + 1, seen));
  else if (Array.isArray(v)) out = v.map(x => { const c = canon(x, (depth || 0) + 1, seen); return c === undefined ? null : c; });
  else { out = {}; Object.keys(v).sort().forEach(k => { if (DROP.test(k) || (pk === 'apexRef' && k === 'eff')) return; const c = canon(v[k], (depth || 0) + 1, seen, k); if (c !== undefined) out[k] = c; }); }
  seen.delete(v); return out;
}
const hash = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12);

// ---- worker: one engine, a queue of tasks ----
function worker() {
  const SUITE = flag('suite'), CAND = flag('cand'), SEC = (flag('sections') || ALL.join(',')).split(',');
  const H = require(path.join(SUITE, 'h.js'))(CAND), X = H.ctx, run = H.run;
  // card strength as the app uses it (same loading as bench.js)
  { const SD = path.join(SUITE, 'strength'), blob = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz')))); blob.cmd = {};
    if (fs.existsSync(path.join(SD, 'strength'))) for (const f of fs.readdirSync(path.join(SD, 'strength')).filter(f => f.endsWith('.json'))) blob.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(SD, 'strength', f), 'utf8'));
    X.__blob = blob; run('useStrength(__blob)'); }
  const WBJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'tests/workbook.json'), 'utf8'));
  const timeIt = (T, k, f) => { const t = Date.now(); const r = f(); T[k] = (T[k] || 0) + Date.now() - t; return r; };

  function loadDeck(id) {
    if (id.startsWith('deck:')) { const d = H.retail(id.slice(5)); H.edh(d.commander); return d; }
    const name = WB.find(n => n.toLowerCase().replace(/ /g, '-') === id.slice(3)), w = WBJ[name];
    X.__t = 'Commander\n1 ' + w.commander + '\n\nDeck\n' + w.deck.map(x => x[0] + ' ' + x[1]).join('\n');
    X.__x = {dismissed: w.removed};
    const d = run(`(()=>{const r=parseDeckText(__t),d=Object.assign({id:'t',name:'t',format:'commander',commander:'',tier:'budget',aims:[],tribe:'',colors:[],cards:r.cards,dismissed:[]},__x);setCommander(d,r.commander);if(r.partner)setPartner(d,r.partner);return d;})()`);
    H.edh(d.commander); return d;
  }
  function doDeck(id, T) {
    const d = loadDeck(id), out = {}; X.__d = d;
    timeIt(T, 'apexRef', () => run('globalThis.__ar = apexRef(__d)'));
    timeIt(T, 'evalDeck', () => run('globalThis.__st = strengthOn(__d); globalThis.__e = evaluateDeck(__d, {games: 300, apex: __ar, str: __st})'));
    if (SEC.includes('score')) timeIt(T, 'score', () => {
      out.score = canon(run(`(()=>{ const e = __e, SR = strengthRef(__d), tot = e.str ? strRefParts(__d, SR) : refScores(__d, __ar), SP = strengthPower(__d), A = analyze(__d);
        return {e, ref: tot, refTotal: refScores(__d, __ar), power: SP, powerPct: tot && tot.apex > 0 ? 100 * e.exact / tot.apex : null, apexRef: __ar,
          A: {lands: A.lands, roles: A.roles, T: A.T, avg: A.avg, size: A.size, unknown: A.unknown}}; })()`));
    });
    if (SEC.includes('upgrades')) timeIt(T, 'upgrades', () => {
      const t = Date.now(), lap = k => { T['up.' + k] = (T['up.' + k] || 0) + Date.now() - t0; t0 = Date.now(); }; let t0 = Date.now();
      run('globalThis.__R = upgradePaths(__d)'); lap('upgradePaths');
      run('scoreCheck(__d, __R, {apex: __ar, base: __e})'); lap('scoreCheck');
      run('stickTheme(__d, __R); if (strengthOn(__d)) strengthPaths(__d, __R)'); lap('strengthPaths');
      // the Highest-score search (ui/library.js poolRun, on the page's own cores replaced by measureBatch)
      run(`(()=>{ const R = __R, d = __d; const S0 = poolScout(d, R);
        if (S0 && S0.keys.length) poolScoutApply(R, S0, measureBatch({kind: 'swap', d, base: R.base, apex: R.apexR || null, keys: S0.keys}));
        const Q = poolQueue(d, R); if (Q && Q.total) { R.pool = Q; poolApply(Q, measureBatch({kind: 'swap', d, base: R.base, apex: R.apexR || null, keys: poolKeys(Q)})); poolPromote(Q, d);
          stickTheme(d, R); if (R.str) strengthPaths(d, R); R.poolDone = true; } })()`); lap('pool');
      out.upgrades = canon(run(`(()=>{ const R = __R, o = {}; for (const k of Object.keys(R)) { if (['dOf', 'valOf', 'trimOf'].includes(k)) continue; o[k] = R[k]; }
        if (R.pool) o.pool = {total: R.pool.total, rows: R.pool.rows && R.pool.rows.length}; return o; })()`));
    });
    if (SEC.includes('fix')) timeIt(T, 'fix', () => {
      out.fix = canon(run(`(()=>{
        const d = __d, e = __e, ar = __ar, res = {}, hasCard = (d, n) => d.cards.some(x => keyOf(x.n) === keyOf(n)), cas = d.tier === 'mid' || d.tier === 'budget', G0 = strGainFn(d), GB = barGainFn(d, null, e);
        for (const kind of ['ramp', 'draw', 'removal', 'wipe', 'curve', 'wins']) {
          const L = fixSwaps(d, kind, {n: 6, val: c => strValue(c, d, cas), score: (cut, add) => G0(cut, add, 1)}).filter(p => !hasCard(d, p.add))
            .map(p => Object.assign(p, {sGain: G0(p.cut, p.add, p.q || 1), dScore: GB(p.cut, p.add, p.q || 1), str: true})).filter(p => p.dScore != null && p.dScore >= SCORE_MIN);
          res[kind] = fixPlanSort(L).slice(0, 5);
        }
        let b0 = null; const landScore = (cut, add) => { try { if (b0 == null) b0 = cmpOf(evaluateDeck(d, {apex: ar, games: 200}));
          const u = JSON.parse(JSON.stringify(d)); delete u.plan; cutCard(u, cut, 1); addCard(u, add, 1); return +(cmpOf(evaluateDeck(u, {apex: ar, games: 200})) - b0).toFixed(2); } catch (x) { return null; } };
        const A0 = analyze(d);
        res.landsUp = fixSwaps(d, A0.lands > A0.T.lands ? 'landsDown' : 'landsUp', {n: 5, val: null, score: (cut, add) => swapScore(d, e, ar, cut, add, 1)}).filter(p => !hasCard(d, p.add))
          .map(p => Object.assign(p, {dScore: landScore(p.cut, p.add)})).filter(p => p.dScore != null && p.dScore >= SCORE_MIN).sort((a, b) => b.dScore - a.dScore);
        res.manaAdds = manaAdds(d, 5, manaStarved(d, e)).map(c => c.n);
        res.landPlans = landFixPlans(d, {own: new Set()}); res.rampPlans = rampFixPlans(d, {own: new Set()});
        return res; })()`));
    });
    if (SEC.includes('play')) timeIt(T, 'play', () => {
      const S = run('simulate(__d, 300, 7)'), P = run('practiceGames(__d, 40, 7)');
      out.play = {sim: canon(S), simHash: hash(canon(S)), games: hash(canon(P)), gamesKeys: P && typeof P === 'object' ? Object.keys(P).sort() : null, gamesHead: canon(P && P.length ? P.slice(0, 1) : P && P.summary)};
    });
    return out;
  }
  function doGen(id, T) {
    const [, slug, tier] = id.split(':'), pd = H.retail(slug), cmd = pd.commander; H.edh(cmd);
    X.__n = cmd; X.__pp = pd.partner || ''; X.__f = tier;
    run(`globalThis.__g = (() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n); if (__pp) d.partner = __pp; return d; })()`);
    const E = run('EDH'), th = (E.tags || []).filter(x => E.tmap[x.slug]).slice(0, 3); if (th.length) run(`__g.aims = ${JSON.stringify(th.map(x => 'edh:' + x.slug))}`);
    timeIt(T, 'gen', () => run('genDeck(__g, [], null, new Set(), __f)'));
    // then what the page's genRun1 does for a deck made at a price level: the strength finish (ui/storage.js), when the commander has play data
    timeIt(T, 'strFinish', () => run(`(() => { const nd = __g; if (typeof strFinish === 'function' && UP.str && UP.strGen !== 0 && EDH.key === nd.commander && EDH.state === 'ok' && EDH.map && EDH.map.size && EDH.decks > 0 && !(EDH.fall || []).length) strFinish(nd, __f, new Set()); })()`));
    return {gen: canon(run(`(()=>{ const d = __g, e = evaluateDeck(d, {games: 300, apex: apexRef(d), str: strengthOn(d)}); return {tier: d.tier, aims: d.aims, tribe: d.tribe, cards: d.cards.map(c => c.n + 'x' + c.q).sort(), commander: d.commander, partner: d.partner || null, exact: e.exact, total: e.total, parts: e.parts}; })()`))};
  }
  process.on('message', m => {
    if (m.stop) process.exit(0);
    const T = {}, t0 = Date.now(); let r, err = null;
    try { r = m.id.startsWith('gen:') ? doGen(m.id, T) : doDeck(m.id, T); } catch (e) { err = String(e && e.stack || e).slice(0, 800); }
    process.send({id: m.id, data: r, err, ms: Date.now() - t0, T});
  });
  process.send({ready: true});
}

function runMain() {
  const outF = argv[1], SUITE = findSuite();
  const CAND = path.resolve(flag('cand') || path.join(SUITE, '../candidate'));
  const only = flag('only') ? flag('only').split(',') : null, jobs = +(flag('jobs') || 3), list = tasks(only, flag('gen', '1') !== '0');
  const sections = flag('sections') || ALL.join(',');
  const res = {meta: {cand: CAND, build: (() => { try { return require(path.join(CAND, 'version.json')).build; } catch (e) { return null; } })(), sections, tasks: list.length}, tasks: {}, timings: {}};
  const queue = list.slice().sort((a, b) => (b.startsWith('gen:') ? 1 : 0) - (a.startsWith('gen:') ? 1 : 0)), t0 = Date.now(); let live = 0;
  console.error('suite', SUITE, '\ncand ', CAND, '\ntasks', list.length, 'jobs', jobs);
  for (let i = 0; i < Math.min(jobs, list.length); i++) {
    const w = cp.fork(__filename, ['--worker', '--suite', SUITE, '--cand', CAND, '--sections', sections], {execArgv: ['--max-old-space-size=3000']}); live++;
    const next = () => { const id = queue.shift(); if (id) w.send({id}); else { w.send({stop: 1}); } };
    w.on('message', m => { if (m.ready) return next();
      if (m.err) console.error('ERROR', m.id, m.err); else console.error('done ', m.id.padEnd(32), (m.ms / 1000).toFixed(1) + 's');
      res.tasks[m.id] = m.err ? {error: m.err} : m.data; res.timings[m.id] = Object.assign({total: m.ms}, m.T); next(); });
    w.on('exit', () => { if (--live === 0) { res.timings._wall = Date.now() - t0;
      const sorted = {}; Object.keys(res.tasks).sort().forEach(k => sorted[k] = res.tasks[k]); res.tasks = sorted;
      fs.writeFileSync(outF, JSON.stringify(res)); console.error('wrote', outF, ((Date.now() - t0) / 1000).toFixed(0) + 's'); } });
  }
}

function cmpMain() {
  const A = JSON.parse(fs.readFileSync(argv[1], 'utf8')), B = JSON.parse(fs.readFileSync(argv[2], 'utf8')), tol = +(flag('tol') || 0);
  let total = 0; const out = [];
  const diff = (a, b, p, acc) => {
    if (a === b || /\.apexRef\.eff$/.test(p)) return;   // apexRef.eff: lazy qShow cache, not a result (old baselines hold it)
    if (typeof a === 'number' && typeof b === 'number') { const m = Math.max(1, Math.abs(a), Math.abs(b)); if (tol > 0 && Math.abs(a - b) <= tol * m) return; acc.push(p + ': ' + a + ' -> ' + b); return; }
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
      if (Array.isArray(a) && a.length !== b.length) acc.push(p + ': length ' + a.length + ' -> ' + b.length);
      for (const k of ks) diff(a[k], b[k], p + (Array.isArray(a) ? '[' + k + ']' : '.' + k), acc);
      return;
    }
    acc.push(p + ': ' + String(JSON.stringify(a)).slice(0, 80) + ' -> ' + String(JSON.stringify(b)).slice(0, 80));
  };
  const ids = new Set([...Object.keys(A.tasks), ...Object.keys(B.tasks)]);
  for (const id of [...ids].sort()) {
    if (!(id in A.tasks) || !(id in B.tasks)) { if (argv.includes('--partial')) continue; out.push(id + ': only in ' + (id in A.tasks ? 'A' : 'B')); total++; continue; }
    const acc = []; diff(A.tasks[id], B.tasks[id], '', acc); total += acc.length;
    if (acc.length) { out.push(id + ': ' + acc.length + ' differences'); acc.slice(0, 40).forEach(x => out.push('   ' + x)); } }
  const secs = id => Object.keys(A.timings[id] || {}).filter(k => k !== 'total' && !k.startsWith('up.'));
  console.log(out.join('\n') || 'IDENTICAL: ' + ids.size + ' tasks' + (tol ? ' (tol ' + tol + ')' : ' (exact)'));
  const ta = Object.values(A.timings).reduce((s, t) => s + (t.total || 0), 0), tb = Object.values(B.timings).reduce((s, t) => s + (t.total || 0), 0);
  console.log('cpu time (all tasks): A ' + (ta / 1000).toFixed(0) + 's, B ' + (tb / 1000).toFixed(0) + 's (' + (100 * (tb - ta) / (ta || 1)).toFixed(1) + '%)');
  process.exit(total ? 1 : 0);
}

if (argv.includes('--worker')) worker();
else if (argv[0] === 'run') runMain();
else if (argv[0] === 'cmp') cmpMain();
else if (argv[0] === 'list') console.log(tasks(null, true).join('\n'));
else { console.error('usage: node opt-equiv.js run <out.json> | cmp <a.json> <b.json> | list'); process.exit(2); }
