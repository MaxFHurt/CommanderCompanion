#!/usr/bin/env node
// Top functions of a V8 .cpuprofile (node --cpu-prof): self time and inclusive time per function, by file:line.
// usage: node prof-top.js <file.cpuprofile> [N=25]     (run the harness with NODE_OPTIONS="--cpu-prof --cpu-prof-dir=<dir>")
const p = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')), N = +(process.argv[3] || 25);
const by = new Map(p.nodes.map(n => [n.id, n])), dt = p.timeDeltas, self = new Map();
p.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0)));
const parent = new Map(); p.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
const key = n => { const c = n.callFrame; return (c.functionName || '(anon)') + ' ' + c.url.replace(/^.*\//, '').replace(/^evalmachine.*/, 'vm') + ':' + (c.lineNumber + 1); };
const S = new Map(), I = new Map(); let tot = 0;
for (const [id, t] of self) { tot += t; const n = by.get(id), k = key(n); S.set(k, (S.get(k) || 0) + t);
  const seen = new Set(); for (let x = id; x != null; x = parent.get(x)) { const kk = key(by.get(x)); if (!seen.has(kk)) { seen.add(kk); I.set(kk, (I.get(kk) || 0) + t); } } }
const show = (M, title) => { console.log('\n' + title + ' (total ' + (tot / 1e6).toFixed(1) + ' s)'); [...M].sort((a, b) => b[1] - a[1]).slice(0, N).forEach(([k, t]) => console.log((100 * t / tot).toFixed(1).padStart(5) + '%  ' + (t / 1e6).toFixed(2).padStart(6) + 's  ' + k)); };
show(S, 'SELF'); show(I, 'INCLUSIVE');
