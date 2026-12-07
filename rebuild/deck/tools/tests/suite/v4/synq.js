// Idea synquality (7 Dec): re-scores saved benchmark decks (the jsonl runs of v4/scorereview.js) under several settings, without
// building them again, and prints yardsticks that do not come from the score: staples (top 400), mean overall-rank quality, and
// how much this commander's players run the spells (measured with the play data even for decks built without it).
// Usage (from proto/tests): STRDIR=<strength folder> node v4/synq.js ../candidate out.jsonl label=run.jsonl[.gz] ...
//   VARS='{"base":{},"q1":{"synQ":1}}'   ONLY=<name part>   NOEDH=1|0 (default: both)
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2])), X = H.ctx, run = H.run;
const OUT = process.argv[3], only = (process.env.ONLY || '').toLowerCase();
const VARS = JSON.parse(process.env.VARS || '{"base":{},"q50":{"synQ":0.5},"q75":{"synQ":0.75},"q100":{"synQ":1}}');
const SD = process.env.STRDIR;
const rd = f => (f.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(f)).toString() : fs.readFileSync(f, 'utf8')).trim().split('\n').map(l => JSON.parse(l));
const blob0 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz'))));
const cmdS = {}; for (const f of fs.readdirSync(path.join(SD, 'strength'))) cmdS[f.slice(0, -5)] = path.join(SD, 'strength', f);
const jobs = [];
for (const a of process.argv.slice(4)) { const [label, f] = a.split('='); for (const r of rd(f)) jobs.push({label, r}); }
// group by commander + data mode so play data and strength load once
const groups = {};
for (const j of jobs) { if (only && !j.r.cmd.toLowerCase().includes(only)) continue; if (process.env.NOEDH != null && !!+process.env.NOEDH !== !!j.r.noedh) continue; (groups[j.r.cmd + '|' + (j.r.noedh ? 1 : 0)] = groups[j.r.cmd + '|' + (j.r.noedh ? 1 : 0)] || []).push(j); }
X.__vars = VARS;
for (const k of Object.keys(groups)) {
  const [n, ne] = k.split('|'), NOEDH = ne === '1';
  for (const j of groups[k]) {
    const e = j.r.app || j.r.eng;
    X.__n = n; X.__tier = j.r.tier; X.__aims = j.r.aims; X.__cards = e.rows.map(x => ({n: x.n, q: x.q}));
    // yardsticks with the play data loaded, whatever the deck was built with
    const blobY = Object.assign({}, blob0, {cmd: {}}); for (const s in cmdS) blobY.cmd[s] = JSON.parse(fs.readFileSync(cmdS[s], 'utf8'));
    X.__blob = blobY; run('useStrength(__blob)'); H.edh(n);
    const mk = `const d = {id:'g', name:'g', format:'commander', commander:'', tier:__tier, aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n); d.aims = __aims.slice(); d.cards = __cards.map(e => Object.assign({}, e));`;
    const y = JSON.parse(run(`(() => { ${mk}
      const sp = []; d.cards.forEach(e => { const c = find(e.n); if (c && !tags(c).land) sp.push(c); });
      const E = EDH, n = Math.max(1, sp.length), inc = sp.reduce((a, c) => { const x = E && E.map ? edhOf(E.map, c) : null; return a + (x ? x.inc : 0); }, 0) / n;
      let sv = 0; try { sv = sp.reduce((a, c) => a + strValue(c, d, false, true, true), 0) / n; } catch (e) {}
      return JSON.stringify({spells: sp.length, staples: sp.filter(c => c.r && c.r < 400).length, rankq: +(sp.reduce((a, c) => a + (CORE.has(c._n) ? 1 : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35), 0) / n).toFixed(4), inc: +inc.toFixed(4), sv: +sv.toFixed(4), price: +d.cards.reduce((a, e) => a + (find(e.n).p || 0) * e.q, 0).toFixed(0)}); })()`));
    // scores in the deck's own data mode
    if (NOEDH) { X.__blob = Object.assign({}, blob0, {cmd: {}}); run('useStrength(__blob)'); run(`EDH={key:'',map:null,decks:0,state:'fail'}`); }
    const t0 = Date.now();
    const sc = JSON.parse(run(`(() => { ${mk}
      const S = simulate(d, 300, 7), AR = apexRef(d), str = strengthOn(d), SR = str ? strengthRef(d) : null, o = {}, sv = Object.assign({}, UP);
      for (const v in __vars) { Object.assign(UP, sv, __vars[v]);
        try { const p = evaluateDeck(d, {sim: S}), s = evaluateDeck(d, {sim: S, games: 300, apex: AR, str, strRef: SR || undefined});
          o[v] = {plain: +(+p.exact).toFixed(2), pSyn: p.parts.synergy, pRaw: +p.raw.synergy.toFixed(4), seen: +(+s.exact).toFixed(2), sSyn: s.parts.synergy, sRaw: +s.raw.synergy.toFixed(4), seenT: s.total, plainT: p.total}; } catch (err) { o[v] = {err: String(err && err.stack || err).slice(0, 300)}; } }
      Object.assign(UP, sv); return JSON.stringify(o); })()`));
    const row = {cmd: n, tier: j.r.tier, noedh: NOEDH, label: j.label, y, sc, saved: {plain: e.plain.total, seen: e.seen.total}};
    fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
    console.log(n.slice(0, 12), j.r.tier, NOEDH ? 'no' : 'edh', j.label, Math.round((Date.now() - t0) / 1000) + 's', 'saved', e.plain.total, e.seen.total, 'base', sc.base && sc.base.plainT, sc.base && sc.base.seenT, JSON.stringify(sc.q100 || sc));
  }
}
