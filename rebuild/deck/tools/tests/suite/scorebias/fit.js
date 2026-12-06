const o = require('./proxy.json');
// card row: [inc, S0, fit, fit2, base, eng, rank]
const ev = (set, f) => { let ov = 0, mi = 0; for (const r of set) { const top = new Set([...r.cards].sort((a, b) => b[0] - a[0]).slice(0, 60)); const t = [...r.cards].sort((a, b) => f(b) - f(a)).slice(0, 60); ov += t.filter(x => top.has(x)).length; mi += t.reduce((a, x) => a + x[0], 0) / 60; } return [ov / set.length, mi / set.length]; };
const tr = o.filter((r, i) => i % 2 === 0), te = o.filter((r, i) => i % 2 === 1);
const res = [];
for (const b of [0, 0.25, 0.5, 1, 2, 4]) for (const c of [0, 0.5, 1, 2, 4]) for (const s of [0, 0.5, 1]) for (const form of ['mul', 'add']) {
  const f = form === 'mul' ? x => (x[6] + s * x[1]) * (1 + b * x[2] + c * x[5]) : x => x[6] + s * x[1] + b * x[2] + c * x[5];
  const a = ev(tr, f); res.push({form, b, c, s, tr: a, f}); }
res.sort((x, y) => y.tr[1] - x.tr[1]);
for (const r of res.slice(0, 8)) { const t = ev(te, r.f); console.log(r.form, 'fit', r.b, 'eng', r.c, 'S0', r.s, 'train', r.tr.map(v => v.toFixed(3)).join('/'), 'test', t.map(v => v.toFixed(3)).join('/')); }
const base = x => x[6]; console.log('rank only: train', ev(tr, base).map(v => v.toFixed(3)).join('/'), 'test', ev(te, base).map(v => v.toFixed(3)).join('/'));
console.log('base score: all', ev(o, x => x[4]).map(v => v.toFixed(3)).join('/'), ' best possible mean inc', ev(o, x => x[0])[1].toFixed(3));
const best = res[0].f, B8 = /peter|korvold|oloro|tatyova|anje|atraxa|kozilek-the|jodah/;
for (const r of o) if (B8.test(r.slug)) console.log(r.slug.padEnd(30), 'rank', ev([r], base).map(v => v.toFixed(2)).join('/'), 'best', ev([r], best).map(v => v.toFixed(2)).join('/'), 'ideal', ev([r], x => x[0])[1].toFixed(2));
