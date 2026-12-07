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
const CMD = process.env.CMD || 'Korvold, Fae-Cursed King', EDHS = process.env.EDHT === 'only' ? [true] : process.env.EDHT ? [false, true] : [false], SEC = process.env.SEC || '';
for (const edh of SEC === 'rest' ? [] : EDHS) {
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
// ----- steps 2-3: colour emphasis, Combos Wanted, bracket (SEC=rest runs only these; SEC=sliders only the ones above) -----
if (SEC !== 'sliders') {
  const gen = (n, k, o) => L.gen(n, Object.assign({tier: 'apex', contract: k}, o || {})).d;
  const col = (d, x) => { X.__d0 = d; X.__x = x; return run(`__d0.cards.filter(e => { const c = find(e.n); return c && !tags(c).land && c.ci.includes(__x); }).length`); };
  const gcs = d => { X.__d0 = d; return run(`__d0.cards.filter(e => { const c = find(e.n); return c && c.gc; }).length`); };
  const mld = d => { X.__d0 = d; return run(`__d0.cards.filter(e => { const c = find(e.n); return c && BTAGS.mld.has(c._n); }).length`); };
  // GD-20 colour emphasis (Atraxa, no play data): blue at 4 brings more blue spells; off or 0 = the same deck
  { const A = "Atraxa, Praetors' Voice", k0 = K(), k4 = K(null, {emphasis: {U: 4}});
    up({gEmph: 0}); const base = gen(A, k0, {edh: false}), off = gen(A, k4, {edh: false});
    up({gEmph: 1}); const zero = gen(A, K(null, {emphasis: {U: 0}}), {edh: false}), hi = gen(A, k4, {edh: false});
    T('GD-20', 'colour emphasis: setting off, or level 0, builds the same deck', list(base) === list(off) && list(base) === list(zero));
    T('GD-20b', 'colour emphasis: blue at 4 brings more blue spells; 100 cards, staples kept', col(hi, 'U') > col(base, 'U') && L.count(hi) === 100 && CORE3.every(x => hi.cards.some(e => e.n === x)), 'blue spells ' + col(base, 'U') + ' -> ' + col(hi, 'U'));
    up({gEmph: 0}); }
  // GD-21 Combos Wanted (Korvold): a complete winning combo is in the deck and named; Off stays a hard rule
  for (const edh of EDHS) { const C = 'Korvold, Fae-Cursed King', kw = K(null, {combos: {mode: 'wanted', level: 4}}), tag = edh ? ' (play data)' : ' (no play data)';
    up({gCombo: 0}); const off = gen(C, kw, {edh}), a0 = gen(C, K(), {edh});
    up({gCombo: 1}); const on = gen(C, kw, {edh}), al = gen(C, K(), {edh});
    const w = d => L.combos(d).full.filter(x => x.win);
    T('GD-21', 'Combos Wanted: setting off builds as Allowed; setting on leaves Allowed alone' + tag, list(off) === list(a0) && list(al) === list(a0));
    T('GD-21b', 'Combos Wanted: the deck holds a complete winning combo, 100 cards, staples kept' + tag, w(on).length > 0 && L.count(on) === 100 && CORE3.every(x => on.cards.some(e => e.n === x)),
      'winning combos ' + w(off).length + ' -> ' + w(on).length + '; ' + JSON.stringify(on.archLast && on.archLast.combo));
    up({gCombo: 0}); }
  // GD-22 bracket (Korvold): a hard rule at 1-3, nothing at 4; off = ignored
  for (const edh of EDHS) { const C = 'Korvold, Fae-Cursed King', tag = edh ? ' (play data)' : ' (no play data)';
    up({gBracket: 0}); const off = gen(C, K(null, {bracket: 2}), {edh}), a0 = gen(C, K(), {edh});
    T('GD-22', 'bracket: setting off, the build ignores it' + tag, list(off) === list(a0), 'Game Changers ' + gcs(a0));
    up({gBracket: 1});
    const b2 = gen(C, K(null, {bracket: 2}), {edh}), b3 = gen(C, K(null, {bracket: 3}), {edh}), b4 = gen(C, K(null, {bracket: 4}), {edh});
    const two = d => L.combos(d).full.filter(x => x.win && x.keys.length <= 2).length;
    T('GD-22b', 'bracket 2: no Game Changers, no mass land denial, no two-card winning combo; 100 cards, staples kept' + tag, gcs(b2) === 0 && mld(b2) === 0 && two(b2) === 0 && L.count(b2) === 100 && CORE3.every(x => b2.cards.some(e => e.n === x)), 'gc ' + gcs(b2) + ' mld ' + mld(b2) + ' two-card ' + two(b2));
    T('GD-22c', 'bracket 3: at most 3 Game Changers, no mass land denial; 100 cards' + tag, gcs(b3) <= 3 && mld(b3) === 0 && L.count(b3) === 100, 'gc ' + gcs(b3));
    T('GD-22d', 'bracket 4 limits nothing: the same deck as no bracket' + tag, list(b4) === list(a0));
    up({gBracket: 0}); }
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exit(res.every(Boolean) ? 0 : 1);
