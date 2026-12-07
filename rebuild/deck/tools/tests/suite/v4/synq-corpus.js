// Idea synquality (7 Dec): scores real players' decks (corpus*, about 2,600 with a declared bracket) under several settings,
// with the commander's play data and without it, plain and as the page shows the score. One JSON line per deck and context;
// v4/synq-report.py reads it (per-commander rank correlation of the score with declared bracket, price, players' agreement).
// Usage (from proto/tests): STRDIR=<strength folder> node v4/synq-corpus.js ../candidate out.jsonl   VARS=...  ONLY=<file part>  NU=30  CTX=data,nodata  PART=i/n
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2])), X = H.ctx, run = H.run;
const OUT = process.argv[3], only = (process.env.ONLY || '').toLowerCase(), NU = +(process.env.NU || 30), CTX = (process.env.CTX || 'data,nodata').split(',');
const [pi, pn] = (process.env.PART || '0/1').split('/').map(Number);
X.__vars = JSON.parse(process.env.VARS || '{"base":{},"q50":{"synQ":0.5},"q100":{"synQ":1}}');
const SD = process.env.STRDIR, blob0 = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz'))));
const blobY = Object.assign({}, blob0, {cmd: {}}); for (const f of fs.readdirSync(path.join(SD, 'strength'))) blobY.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(SD, 'strength', f), 'utf8'));
const blobN = Object.assign({}, blob0, {cmd: {}});
const OID = new Map(run('LIB').filter(c => c.oid).map(c => [c.oid, c]));
const blank = `{id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}`;
const files = []; for (const dn of ['corpus', 'corpus2', 'corpus3', 'corpus4']) { const D = path.resolve(__dirname, '../../../' + dn); for (const f of fs.readdirSync(D).filter(f => f.endsWith('.jsonl')).sort()) files.push(path.join(D, f)); }
files.forEach((f, fi) => {
  if (fi % pn !== pi || (only && !f.toLowerCase().includes(only))) return;
  const decks = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(x => x.cards && x.cards.length >= 60);
  if (!decks.length) return;
  const name = decks[0].cmd; X.__n = name; if (!run('!!find(__n)')) return;
  const br = decks.filter(x => x.bracket), nb = decks.filter(x => !x.bracket), pick = br.concat(nb.filter((x, i) => i % Math.max(1, Math.floor(nb.length / NU)) === 0).slice(0, NU));
  const lists = [];
  for (const x of pick) { const cards = []; let cnt = 0; x.cards.forEach(([nm, qq, cats, uid]) => { if ((cats || []).some(c => /Commander|Maybeboard|Sideboard/.test(c))) return; const c = (uid && OID.get(uid)) || X.find(nm); if (!c || c.n === name) return; cards.push({n: c.n, q: qq || 1}); cnt += qq || 1; });
    if (cnt >= 95 && cnt <= 101) lists.push({id: x.id, bracket: x.bracket || 0, views: x.views || 0, cards}); }
  for (const ctx of CTX) {
    const t0 = Date.now();
    if (ctx === 'data') { X.__blob = blobY; run('useStrength(__blob)'); if (!H.edh(name)) { console.log('no page', name); continue; } }
    else { X.__blob = blobN; run('useStrength(__blob)'); run(`EDH={key:'',map:null,decks:0,state:'fail'}`); }
    // the aims the app would give the deck: the first three EDHREC themes with play data, the generator's own plan without
    X.__ctx = ctx;
    const aims = JSON.parse(run(`(() => { const d = ${blank}; setCommander(d, __n); if (__ctx === 'data') { const t = (EDH.tags || []).filter(x => EDH.tmap && EDH.tmap[x.slug]).slice(0, 3); if (t.length) d.aims = t.map(x => 'edh:' + x.slug); } else genDeck(d, [], false, new Set(), 'apex'); return JSON.stringify(d.aims); })()`));
    X.__aims = aims;
    for (const L of lists) { X.__c = L.cards;
      const r = JSON.parse(run(`(() => { const d = ${blank}; setCommander(d, __n); d.aims = __aims.slice(); __c.forEach(e => addCard(d, e.n, e.q));
        const sp = []; d.cards.forEach(e => { const c = find(e.n); if (c && !tags(c).land) sp.push(c); });
        const S = simulate(d, 100, 7), AR = apexRef(d), str = strengthOn(d), o = {}, sv = Object.assign({}, UP);
        for (const v in __vars) { Object.assign(UP, sv, __vars[v]);
          const p = evaluateDeck(d, {sim: S}), s = evaluateDeck(d, {sim: S, apex: AR, str});
          o[v] = [+(+p.exact).toFixed(2), +p.raw.synergy.toFixed(4), +(+s.exact).toFixed(2), +s.raw.synergy.toFixed(4), p.parts.synergy, s.parts.synergy]; }
        Object.assign(UP, sv);
        return JSON.stringify({sc: o, price: Math.round(d.cards.reduce((a, e) => a + (find(e.n).p || 0) * e.q, 0)), staples: sp.filter(c => c.r && c.r < 400).length,
          rankq: +(sp.reduce((a, c) => a + (CORE.has(c._n) ? 1 : c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35), 0) / Math.max(1, sp.length)).toFixed(4),
          inc: EDH && EDH.map ? +(sp.reduce((a, c) => { const x = edhOf(EDH.map, c); return a + (x ? x.inc : 0); }, 0) / Math.max(1, sp.length)).toFixed(4) : null}); })()`));
      fs.appendFileSync(OUT, JSON.stringify(Object.assign({cmd: name, ctx, id: L.id, bracket: L.bracket, views: L.views}, r)) + '\n'); }
    console.log(name, ctx, lists.length, 'decks', Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(aims));
  }
});
