// offline score-variant analysis. node ana3.js <ctx data|nodata> <variant-set file exporting V> [detail]
const C = require('./feat-corpus.json'), B = require('./feat-bench.json');
const spear = (a, b) => { const r = v => { const o = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), R = []; let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) R[o[k][1]] = (i + j) / 2; i = j + 1; } return R; }; const x = r(a), y = r(b), n = a.length, mx = (n - 1) / 2; let s = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { s += (x[i] - mx) * (y[i] - mx); sx += (x[i] - mx) ** 2; sy += (y[i] - mx) ** 2; } return s / Math.sqrt(sx * sy || 1); };
const qt = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const ctx = process.argv[2] || 'data', V = require(require('path').resolve(process.argv[3])), detail = process.argv[4];
const raw = (d, v) => mean(d.sp.map(V[v])), cmds = [...new Set(C.map(d => d.cmd))], A = {};
const sc = (x, a) => Math.max(0, Math.min(100, 60 + 25 * (x - a[0]) / (a[1] - a[0])));
const hows = ['data', 'cons', 'nodata', 'noold', 'good'], names = [...new Set(B.map(d => d.cmd))];
console.log('variant'.padEnd(12), 'anchors      | real decks (2,600, 26 commanders): rho bracket, rho price, rho agreement, cmds rho<0, spread | benchmark quality (total): ' + hows.join(' / ') + ' | rho(total, agreement)');
for (const v in V) { const r = C.map(d => raw(d, v)); A[v] = [qt(r, 0.5), qt(r, 0.9)]; if (!A.old) A.old = A[v];
  const sb = [], spz = [], sagr = [], stb = [];
  for (const c of cmds) { const D = C.filter(d => d.cmd === c && d.bracket); if (D.length < 15) continue; sb.push(spear(D.map(d => raw(d, v)), D.map(d => d.bracket))); spz.push(spear(D.map(d => raw(d, v)), D.map(d => Math.log(1 + d.price)))); sagr.push(spear(D.map(d => raw(d, v)), D.map(d => mean(d.sp.map(s => s[2])))));
    stb.push(spear(D.map(d => d.exact + 0.2 * (sc(raw(d, v), A[v]) - sc(d.raw.quality, A.old))), D.map(d => d.bracket))); }
  const meds = cmds.map(c => qt(C.filter(d => d.cmd === c).map(d => sc(raw(d, v), A[v])), 0.5)), mm = mean(meds), spread = Math.sqrt(mean(meds.map(x => (x - mm) ** 2)));
  const avg = {}; let ord = 0; const lines = [];
  for (const n of names) { const row = hows.map(h => { const d = B.find(x => x.cmd === n && x.how === h && x.ctx === ctx); const q = sc(raw(d, v), A[v]), q0 = sc(d.raw.quality, A.old), t = d.exact + 0.2 * (q - q0); (avg[h] = avg[h] || []).push([q, t]); return [q, t]; });
    ord += spear(row.map(r => r[1]), hows.map(h => mean(B.find(x => x.cmd === n && x.how === h && x.ctx === 'data').sp.map(s => s[2]))));
    lines.push('      ' + n.slice(0, 16).padEnd(17) + row.map((r, i) => hows[i] + ' ' + r[0].toFixed(0).padStart(3) + ' (' + r[1].toFixed(1) + ')').join('  ')); }
  console.log(v.padEnd(12), A[v].map(x => x.toFixed(3)).join('/'), '|', mean(sb).toFixed(3), mean(spz).toFixed(3), mean(sagr).toFixed(3), (sb.filter(x => x < 0).length + '/' + sb.length).padEnd(5), spread.toFixed(1).padStart(4), 'rhoTot', mean(stb).toFixed(3), '|', hows.map(h => mean(avg[h].map(x => x[0])).toFixed(0).padStart(3) + ' (' + mean(avg[h].map(x => x[1])).toFixed(1) + ')').join(' / '), '|', (ord / names.length).toFixed(2));
  if (detail && (detail === 'all' || detail.split(',').includes(v))) console.log(lines.join('\n')); }
