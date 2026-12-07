// how well can a card's play rate with a commander be told without its play data? features read in the no-data context,
// checked against the real (precon-deflated) play rate of ~50 commanders with saved pages
const path = require('path'), fs = require('fs'); process.env.EDHX = 'data3/edhrec';
const L = require('../v4reg/lib.js')(path.resolve('../../candidate')), H = L.H, run = L.run, X = L.X;
const dirs = ['../../snapshot/edhrec', '../../data2/edhrec', '../../data3/edhrec'].map(d => path.resolve(__dirname, d));
const names = new Map();
for (const dn of dirs) for (const f of fs.readdirSync(dn)) { if (/\.(budget|expensive)\.json$/.test(f) || !f.endsWith('.json')) continue; try { const j = JSON.parse(fs.readFileSync(path.join(dn, f))); const n = j.container.json_dict.card.name; if (n) names.set(f.slice(0, -5), n); } catch (e) {} }
const only = (process.argv[2] || '').toLowerCase(), out = [];
for (const [slug, n0] of names) { if (only && !slug.includes(only)) continue;
  X.__n = n0; if (!run('!!find(__n)')) continue;
  run(`EDH={key:'',map:null,decks:0,state:'fail'}`);
  const A = JSON.parse(run(`(() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
    const sl = strSlug(d.commander), keep = STRENGTH.cmd.get(sl); STRENGTH.cmd.delete(sl); __keep = [sl, keep];
    const ctx = ctxOf(d), AWv = [1, 0.85, 0.7, 0.6, 0.5], aimL = (d.aims || []).slice(0, 5);
    const pool = LIB.filter(c => legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && c.n !== d.commander && !isBasic(c.n) && !tags(c).land);
    const o = {}; pool.forEach(c => { let f = 0, f2 = 0; aimL.forEach((a, i) => { const m = matchAim(c, a, ctx.tribe); if (m >= 0.7) f = Math.max(f, AWv[i]); f2 = Math.max(f2, AWv[i] * m); });
      if (!f && ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1)) f = 0.7;
      o[c._n] = [+cardStrength(c, d, false).toFixed(3), f, +f2.toFixed(3), +baseScore(c, d, ctx).s.toFixed(2), ctx.engine ? +engineFit(c, ctx.engine).v.toFixed(2) : 0, c.r || 0]; });
    if (keep) STRENGTH.cmd.set(sl, keep);
    return JSON.stringify({d, o}); })()`));
  H.edh(n0);
  const INC = JSON.parse(run(`(() => { const d = __d0, o = {}; let n = 0; LIB.forEach(c => { const v = strInc(c, d); if (v > 0 && !tags(c).land) { o[c._n] = +v.toFixed(3); n++; } }); return JSON.stringify({o, decks: EDH.decks}); })()`.replace('__d0', JSON.stringify(A.d))));
  const keys = Object.keys(A.o), inc = k => INC.o[k] || 0;
  const q = r => r ? Math.max(0, 1 - Math.log(r + 1) / Math.log(40000)) : 0.35;
  const P = { S0: k => A.o[k][0], fit: k => A.o[k][1] + 0.001 * A.o[k][0], base: k => A.o[k][3], rank: k => q(A.o[k][5]),
    'S0+fit': k => 0.5 * A.o[k][0] + 0.5 * A.o[k][1], 'S0*fit': k => A.o[k][0] * (0.3 + A.o[k][1]), 'rank*fit': k => q(A.o[k][5]) * (0.3 + A.o[k][1]), 'rank+fit': k => 0.5 * q(A.o[k][5]) + 0.5 * A.o[k][1], 'eng': k => A.o[k][4] + 0.5 * A.o[k][1] + 0.3 * q(A.o[k][5]) };
  const top = [...keys].sort((a, b) => inc(b) - inc(a)).slice(0, 60), topS = new Set(top), row = {slug, decks: INC.decks, aims: A.d.aims.join(',')};
  for (const p in P) { const t = [...keys].sort((a, b) => P[p](b) - P[p](a)).slice(0, 60); row[p] = t.filter(k => topS.has(k)).length; row[p + '_inc'] = +(t.reduce((a, k) => a + inc(k), 0) / 60).toFixed(3); }
  row.best_inc = +(top.reduce((a, k) => a + inc(k), 0) / 60).toFixed(3);
  row.cards = keys.filter(k => inc(k) > 0 || A.o[k][1] > 0 || A.o[k][2] > 0 || A.o[k][4] > 0 || (A.o[k][5] && A.o[k][5] < 4000) || A.o[k][0] > 0.05).map(k => [inc(k), A.o[k][0], A.o[k][1], A.o[k][2], A.o[k][3], A.o[k][4], +q(A.o[k][5]).toFixed(3)]);
  out.push(row);
}
const m = k => (out.reduce((a, r) => a + r[k], 0) / out.length).toFixed(3);
console.log('MEAN over', out.length, Object.keys(out[0]).filter(k => typeof out[0][k] === 'number' && k !== 'decks').map(k => k + ' ' + m(k)).join(' | '));
fs.writeFileSync('proxy.json', JSON.stringify(out));
