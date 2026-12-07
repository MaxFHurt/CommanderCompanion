// Strategy second pass (idea strategy2, 7 Dec): an outside check of how the engine reads a commander WITHOUT its play data.
// For every commander that has an EDHREC page in the test data (snapshot/edhrec, data2/edhrec, data3/edhrec), build the deck with
// the page withheld (as for a commander nobody has data for) and measure the result against the page: how many of the cards its
// players single out (EDHREC synergy) the deck found. The page is never shown to the engine, so a change cannot grade itself.
// Usage (from proto/tests):  node v4/strat2.js ../candidate out.jsonl     UP='{"strat2":1}'  TIERS=apex  ONLY=<name part>  PART=i/n  PAGES=<folders of pages, from proto/tests/v4>
//   compare two runs: node v4/strat2.js cmp a.jsonl b.jsonl [-v]
const path = require('path'), fs = require('fs');
if (process.argv[2] === 'cmp') { cmp(process.argv[3], process.argv[4], process.argv.includes('-v')); return; }
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const OUT = process.argv[3], TIERS = (process.env.TIERS || 'apex').split(','), only = (process.env.ONLY || '').toLowerCase();
if (process.env.UP) { X.__up = JSON.parse(process.env.UP); run('Object.assign(UP, __up)'); }
if (process.env.STRDIR) { const blob = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(process.env.STRDIR, 'strength.json.gz')))); blob.cmd = {}; X.__blob = blob; run('useStrength(__blob)'); }   // overall card strength only: no commander file, as without play data
const DIRS = (process.env.PAGES ? process.env.PAGES.split(',') : ['../../snapshot/edhrec', '../../data2/edhrec', '../../data3/edhrec']).map(p => path.resolve(__dirname, p)).filter(fs.existsSync);
const pages = new Map();
for (const dir of DIRS) for (const f of fs.readdirSync(dir)) if (/^[^.]+\.json$/.test(f) && !pages.has(f)) pages.set(f, path.join(dir, f));
let list = [...pages.keys()].sort();
if (process.env.PART) { const [i, n] = process.env.PART.split('/').map(Number); list = list.filter((_, k) => k % n === i); }
run(`EDH={key:'',map:null,decks:0,state:'fail'}`);
for (const f of list) {
  const j = JSON.parse(fs.readFileSync(pages.get(f))), jd = j.container && j.container.json_dict, name = jd && jd.card && jd.card.name;
  if (!name || (only && !name.toLowerCase().includes(only))) continue;
  const pm = new Map();
  (jd.cardlists || []).forEach(L => (L.cardviews || []).forEach(v => { if (v.name && v.potential_decks) { const o = pm.get(v.name); const inc = v.num_decks / v.potential_decks; if (!o || inc > o.inc) pm.set(v.name, {inc, syn: v.synergy || 0}); } }));
  const tags = ((j.panels || {}).taglinks || []).slice(0, 5).map(t => t.value);
  for (const tier of TIERS) {
    X.__n = name; X.__tier = tier;
    let r;
    try { r = JSON.parse(run(`(() => { const c0 = find(__n); if (!c0) return JSON.stringify({miss: 1});
      const d = {id:'g', name:'g', format:'commander', commander:'', tier:__tier, aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
      const a0 = d.aims.slice(), t0 = Date.now(); genDeck(d, [], false, new Set(), __tier); const ms = Date.now() - t0;
      const rows = d.cards.map(e => { const c = find(e.n), tg = tags(c); return {n: e.n, q: e.q || 1, land: !!tg.land, fin: !tg.land && isFinisher(c)}; });
      let ev = null; try { const e = evaluateDeck(d, {games: 300, apex: apexRef(d), str: strengthOn(d)}); ev = e.total; } catch (err) { ev = String(err).slice(0, 80); }
      let wc = null; try { const w = winCheck(d); wc = {ok: w.ok, kinds: w.routes.map(r => r.kind)}; } catch (err) {}
      const P = planOf(d);
      return JSON.stringify({a0, aims: d.aims, tribe: d.tribe, ms, rows, ev, wc, facts: planFacts(c0).filter(f => f.src !== 'y').map(f => f.code),
        so: strategyOptions(c0).map(x => x.key.slice(5) + ':' + x.strength), chains: P.chains.slice(0, 3).map(x => x.id + (x.thin ? '(thin ' + x.thin + ')' : '') + ' E' + x.E.toFixed(0) + '/P' + x.P.toFixed(0))}); })()`)); }
    catch (err) { r = {err: String(err).slice(0, 200)}; }
    if (r.miss || r.err) { console.log(name, r.miss ? 'not in card data' : r.err); continue; }
    const sp = r.rows.filter(x => !x.land), g = n => pm.get(n) || pm.get(String(n).split(' // ')[0]) || {inc: 0, syn: 0};
    const top = [...pm.entries()].filter(([, v]) => v.syn >= 0.1).sort((a, b) => b[1].syn - a[1].syn).slice(0, 40).map(x => x[0]);
    const have = new Set(r.rows.flatMap(x => [x.n, String(x.n).split(' // ')[0]]));
    const m = {incl: +(sp.reduce((a, x) => a + g(x.n).inc, 0) / Math.max(1, sp.length)).toFixed(3), n20: sp.filter(x => g(x.n).inc >= 0.2).length,
      syn: +sp.reduce((a, x) => a + Math.max(0, g(x.n).syn), 0).toFixed(2), top: top.filter(n => have.has(n)).length, topN: top.length};
    const core = ['Sol Ring', 'Arcane Signet'].filter(n => !have.has(n));
    fs.appendFileSync(OUT, JSON.stringify(Object.assign({cmd: name, tier, tags, m, core, missTop: top.filter(n => !have.has(n)).slice(0, 12)}, r)) + '\n');
    console.log(name, tier, 'aims', r.aims.join(','), r.tribe || '', '| top', m.top + '/' + m.topN, 'syn', m.syn, 'incl', m.incl, 'score', r.ev, core.length ? 'MISSING ' + core : '');
  }
}
function cmp(a, b, v) {
  const L = f => new Map(fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l)).map(j => [j.cmd + '|' + j.tier, j]));
  const A = L(a), B = L(b), S = {top: [0, 0], syn: [0, 0], incl: [0, 0], ev: [0, 0]}; let n = 0, up = 0, dn = 0;
  for (const [k, x] of A) { const y = B.get(k); if (!y) continue; n++;
    for (const q of ['top', 'syn', 'incl']) { S[q][0] += x.m[q]; S[q][1] += y.m[q]; } S.ev[0] += +x.ev || 0; S.ev[1] += +y.ev || 0;
    const dt = y.m.top - x.m.top; if (dt > 0) up++; if (dt < 0) dn++;
    const sx = new Set(x.rows.map(r => r.n)), sy = new Set(y.rows.map(r => r.n)), ch = [...sy].filter(q => !sx.has(q)).length;
    if (ch || v) console.log(k.padEnd(48), 'top', x.m.top, '>', y.m.top, ' syn', x.m.syn, '>', y.m.syn, ' incl', x.m.incl, '>', y.m.incl, ' score', x.ev, '>', y.ev, ' cards changed', ch, x.aims.join(',') === y.aims.join(',') ? '' : ' aims ' + x.aims.join(',') + ' > ' + y.aims.join(','), y.core.length ? ' MISSING ' + y.core : ''); }
  console.log(n + ' decks. mean top-synergy cards found ' + (S.top[0] / n).toFixed(2) + ' > ' + (S.top[1] / n).toFixed(2) + ', synergy sum ' + (S.syn[0] / n).toFixed(2) + ' > ' + (S.syn[1] / n).toFixed(2) + ', inclusion ' + (S.incl[0] / n).toFixed(3) + ' > ' + (S.incl[1] / n).toFixed(3) + ', shown score ' + (S.ev[0] / n).toFixed(2) + ' > ' + (S.ev[1] / n).toFixed(2) + '; better on ' + up + ', worse on ' + dn);
}
