// per-deck features for the score experiments: the plain score's parts and, per spell, [rankQ, core, inc, fit, engine, S0, synergyRate]
// node feat.js bench|corpus [ctx data|nodata]
const path = require('path'), fs = require('fs'); process.env.EDHX = 'data3/edhrec';
const L = require('../v4reg/lib.js')(path.resolve('../../candidate')), H = L.H, run = L.run, X = L.X;
const mode = process.argv[2], ctxs = (process.argv[3] || 'data').split(','), NU = +(process.env.NU || 30);
const FE = `(() => { const d = __d, ctx = ctxOf(d), AWv = [1, 0.85, 0.7, 0.6, 0.5], aimL = (d.aims || []).slice(0, 5), E = EDH && EDH.map ? EDH : null;
  const e = evaluateDeck(d, {games: 100, seed: 7});
  const sp = []; d.cards.forEach(en => { const c = find(en.n); if (!c || tags(c).land) return; let f = 0; aimL.forEach((a, i) => { if (matchAim(c, a, ctx.tribe) >= 0.7) f = Math.max(f, AWv[i]); });
    if (!f && ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1)) f = 0.7;
    const x = E && edhOf(E.map, c);
    for (let i = 0; i < en.q; i++) sp.push([+(c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35).toFixed(3), CORE.has(c._n) ? 1 : 0, +strInc(c, d).toFixed(3), f, ctx.engine ? +engineFit(c, ctx.engine).v.toFixed(2) : 0, +cardStrength(c, d, false).toFixed(3), x ? x.syn : 0, tags(c).roles.has('ramp') ? 1 : 0]); });
  return {total: e.total, exact: +e.exact.toFixed(2), parts: e.parts, raw: e.raw, price: analyze(d).price, n: d.cards.reduce((a, x) => a + x.q, 0), sp}; })()`;
const out = [];
if (mode === 'bench') { const R = JSON.parse(fs.readFileSync('decks5.json'));
  for (const k in R) { const [name, how] = k.split('|'); for (const c of ctxs) { if (c === 'data') H.edh(name); else run(`EDH={key:'',map:null,decks:0,state:'fail'}`); const r = L.J(FE, {__d: R[k].d}); out.push(Object.assign({cmd: name, how, ctx: c}, r)); } console.log(k); }
  fs.writeFileSync('feat-bench.json', JSON.stringify(out)); }
else { const OID = new Map(run('LIB').filter(c => c.oid).map(c => [c.oid, c]));
  for (const dn of ['corpus', 'corpus2', 'corpus3', 'corpus4']) { const D = path.resolve(__dirname, '../../../' + dn); for (const f of fs.readdirSync(D).filter(f => f.endsWith('.jsonl'))) {
    let decks = fs.readFileSync(path.join(D, f), 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(x => x.cards && x.cards.length >= 60);
    const name = decks[0].cmd; X.__n = name; if (!run('!!find(__n)')) continue; if (!H.edh(name)) { console.log('no page', name); continue; }
    const br = decks.filter(x => x.bracket), nb = decks.filter(x => !x.bracket), pick = br.concat(nb.filter((x, i) => i % Math.max(1, Math.floor(nb.length / NU)) === 0).slice(0, NU)); let n = 0;
    for (const x of pick) { const cards = []; let cnt = 0; x.cards.forEach(([nm, qq, cats, uid]) => { if ((cats || []).some(c => /Commander|Maybeboard|Sideboard/.test(c))) return; const c = (uid && OID.get(uid)) || X.find(nm); if (!c || c.n === name) return; cards.push({n: c.n, q: qq || 1, l: false}); cnt += qq || 1; });
      if (cnt < 95 || cnt > 101) continue;
      const r = L.J(`(() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n); const t = (EDH.tags || []).filter(x => EDH.tmap && EDH.tmap[x.slug]).slice(0, 3); if (t.length) d.aims = t.map(x => 'edh:' + x.slug); __c.forEach(e => addCard(d, e.n, e.q)); __d = d; return ${FE}; })()`, {__c: cards});
      out.push(Object.assign({cmd: name, how: 'real', ctx: 'data', bracket: x.bracket || 0, views: x.views || 0}, r)); n++; }
    console.log(name, n); fs.writeFileSync('feat-corpus.json', JSON.stringify(out)); } } }
