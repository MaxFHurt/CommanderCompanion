// V4 Phase 05 step 1 (UP.gPrio, engine/apex.js): the Deck Architect's priority sliders move the build.
// Usage (from proto/tests, after setup.sh): node v4/guided.js ../candidate      One line per check; "N passed, M failed".
//   EDHT=1 also runs the with-play-data builds (strength finish; about 4 minutes more)
const L = require('../v4reg/lib.js')(process.argv[2] || '../candidate'), run = L.run, X = L.X;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(7) + ' ' + what + (info ? ' — ' + String(info).slice(0, 400) : '')); };
const K = (prio, extra) => { const k = run("archNew('balanced')"); Object.assign(k.priorities, prio || {}); return Object.assign(k, extra || {}); };
const list = d => d.cards.map(e => e.n + 'x' + e.q).sort().join('|');
const up = o => { X.__up = o; run('Object.assign(UP, __up)'); };
const CORE3 = ['Sol Ring', 'Arcane Signet', 'Command Tower'];
// what the sliders are meant to move, read from a finished deck
const M = d => { X.__d0 = d; const f = L.facts(d), nl = f.filter(r => !r.land), n = k => nl.filter(r => r.roles.includes(k)).length;
  return {draw: n('draw'), removal: n('removal'), wipe: n('wipe'), ramp: n('ramp'), tutor: n('tutor'), protect: nl.filter(r => r.roles.includes('protect') || r.roles.includes('counter')).length,
    mv: +(nl.reduce((s, r) => s + (r.mv || 0), 0) / nl.length).toFixed(2), gc: f.filter(r => r.gc).length, fin: run(`__d0.cards.filter(e => { const c = find(e.n); return c && !tags(c).land && isFinisher(c); }).length`), lands: f.filter(r => r.land).reduce((s, r) => s + r.q, 0),
    tapped: X.__d = d, tappedN: run(`__d.cards.filter(e => { const c = find(e.n); return c && tags(c).land && !isBasic(c.n) && /enters (?:the battlefield )?tapped\\.|onto the battlefield tapped/i.test(c.o || '') && !/tapped unless/i.test(c.o || ''); }).length`),
    rec: run(`__d.cards.filter(e => { const c = find(e.n); return c && GP_REC_RE.test(c.o || ''); }).length`), core: CORE3.every(x => d.cards.some(e => e.n === x)), n: L.count(d)}; };
const show = m => ['draw', 'removal', 'wipe', 'ramp', 'tutor', 'protect', 'mv', 'gc', 'fin', 'lands', 'tappedN', 'rec'].map(k => k + ' ' + m[k]).join(', ');
const CMD = process.env.CMD || 'Korvold, Fae-Cursed King', EDHS = process.env.EDHT ? [false, true] : [false];
for (const edh of EDHS) {
  const tag = edh ? ' (play data)' : ' (no play data)', G = (prio, tier) => L.gen(CMD, {tier: tier || 'apex', edh, contract: K(prio)}).d;
  up({gPrio: 0});
  const base = G(), allFour = G(Object.fromEntries(run('ARCH_PRIOS').map(p => [p, 4])));
  T('GD-01', 'setting off: every slider at 4 builds the same deck as every slider at 2' + tag, list(base) === list(allFour));
  up({gPrio: 1});
  const two = G();
  T('GD-02', 'setting on: every slider at 2 builds the same deck as before' + tag, list(base) === list(two));
  const m0 = M(base); console.log('      base: ' + show(m0));
  const pair = (p, key, dir, id) => { const lo = M(G({[p]: 0})), hi = M(G({[p]: 4}));
    const ok = dir > 0 ? hi[key] > lo[key] && hi[key] >= m0[key] && lo[key] <= m0[key] : hi[key] < lo[key] && hi[key] <= m0[key] && lo[key] >= m0[key];
    T(id, p + ' 0 -> 4 moves ' + key + (dir > 0 ? ' up' : ' down') + tag, ok, key + ' ' + lo[key] + ' / ' + m0[key] + ' / ' + hi[key]);
    T(id + 's', p + ': 100 cards and the staples stay at both ends' + tag, lo.n === 100 && hi.n === 100 && lo.core && hi.core, 'n ' + lo.n + '/' + hi.n + ' core ' + lo.core + '/' + hi.core); };
  pair('cardAdvantage', 'draw', 1, 'GD-03');
  pair('interaction', 'removal', 1, 'GD-04');
  pair('speed', 'mv', -1, 'GD-05');
  pair('manaEfficiency', 'mv', -1, 'GD-06');
  pair('protection', 'protect', 1, 'GD-07');
  pair('consistency', 'tutor', 1, 'GD-08');
  pair('competitive', 'fin', 1, 'GD-09');
  pair('recovery', 'rec', 1, 'GD-10');
  pair('manaBase', 'tappedN', -1, 'GD-11');
}
up({gPrio: 0});
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exit(res.every(Boolean) ? 0 : 1);
