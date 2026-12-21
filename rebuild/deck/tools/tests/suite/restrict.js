// Over-restriction check (thread "Add simple Basic mode"): builds each commander's Apex deck with default settings, then with one
// setting moved, and counts the strong cards (in >=40% of this commander's EDHREC decks, or top-strength staples) lost.
// node restrict.js <engineDir> [set]   VARIANTS=a,b  (default all)
const path = require('path'), which = process.argv[3] || 'test';
process.argv = [process.argv[0], 'x', path.resolve(process.argv[2]), 'g', which, '--quiet'];
const B = require('./bench.js'), H = B.H, X = H.ctx, run = H.run;
const V = {
  base: d => {},
  theme0: d => (d.upSet.theme = 0), theme2: d => (d.upSet.theme = 2), theme3: d => (d.upSet.theme = 3), theme4: d => (d.upSet.theme = 4),
  aimLead0: d => (d.lean = {aim: {[d.aims[0]]: 0}}), aimLead1: d => (d.lean = {aim: {[d.aims[0]]: 1}}), aimLead3: d => (d.lean = {aim: {[d.aims[0]]: 3}}), aimLead4: d => (d.lean = {aim: {[d.aims[0]]: 4}}),
  cre0: d => (d.lean = {t: {Creature: 0}}), cre1: d => (d.lean = {t: {Creature: 1}}), cre3: d => (d.lean = {t: {Creature: 3}}), cre4: d => (d.lean = {t: {Creature: 4}}),
  ench4: d => (d.lean = {t: {Enchantment: 4}}), inst0: d => (d.lean = {t: {Instant: 0}}),
  cv0: d => (d.lean = {cv: 0}), cv1: d => (d.lean = {cv: 1}), cv3: d => (d.lean = {cv: 3}), cv4: d => (d.lean = {cv: 4}),
  focus0: d => P(d, ['deckSynergy', 'cmdSynergy'], 0), focus1: d => P(d, ['deckSynergy', 'cmdSynergy'], 1), focus3: d => P(d, ['deckSynergy', 'cmdSynergy'], 3), focus4: d => P(d, ['deckSynergy', 'cmdSynergy'], 4),
  speed0: d => P(d, ['speed', 'manaEfficiency'], 0), speed4: d => P(d, ['speed', 'manaEfficiency'], 4),
  inter0: d => P(d, ['interaction', 'protection'], 0), inter1: d => P(d, ['interaction', 'protection'], 1), inter3: d => P(d, ['interaction', 'protection'], 3), inter4: d => P(d, ['interaction', 'protection'], 4),
  flow0: d => P(d, ['cardAdvantage', 'recovery'], 0), flow4: d => P(d, ['cardAdvantage', 'recovery'], 4),
  quality4: d => P(d, ['quality'], 4), maxAll: d => run('archMaximize')(d.contract),
  combosOff: d => (d.contract.combos = {mode: 'off', level: 0}), combosAllowed: d => (d.contract.combos = {mode: 'allowed', level: 0}),
  bracket2: d => { d.contract.bracket = 2; run('archComboAuto')(d.contract); }, bracket3: d => (d.contract.bracket = 3),
  stacked: d => { d.upSet.theme = 3; d.lean = {t: {Creature: 4}, cv: 1, aim: {[d.aims[0]]: 4}}; P(d, ['deckSynergy', 'cmdSynergy'], 4); P(d, ['interaction', 'protection'], 1); }
};
function P(d, ps, v) { ps.forEach(p => (d.contract.priorities[p] = v)); }
const want = process.env.VARIANTS ? process.env.VARIANTS.split(',') : Object.keys(V);
const out = {};
for (const [slug] of B.SETS[which]) {
  const pd = H.retail(slug); H.edh(pd.commander); X.__n = pd.commander; X.__pp = pd.partner || '';
  const E = run('EDH'), inc = n => { const r = E.map && E.map.get(run('norm')(n)); return r ? r.inc : 0; };
  const make = () => run(`(() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n); if (__pp) d.partner = __pp;
    const E = EDH, t = (E.tags || []).filter(x => E.tmap && E.tmap[x.slug]).slice(0, 3); if (t.length) d.aims = t.map(x => 'edh:' + x.slug);
    d.upSet = Object.assign({}, UPSET_DEF); d.contract = archNew('balanced'); d.contract.commander = d.commander; d.contract.collection.level = 0; return d; })()`);
  const gen = f => { const d = make(); V[f](d); X.__d = d; const t0 = Date.now(); run('genDeck(__d, [], null, new Set(), "apex")');
    const L = d.cards.filter(e => !run('tags')(run('find')(e.n)).land).map(e => e.n); return {L, ms: Date.now() - t0, aim: d.aims[0]}; };
  const b = gen('base'), bs = new Set(b.L), strong = b.L.filter(n => inc(n) >= 0.4);
  const mi = L => L.reduce((s, n) => s + inc(n), 0) / (L.length || 1);
  console.log('\n' + slug + ' (' + pd.commander + ', lead ' + b.aim + ') base ' + b.L.length + ' nonland, ' + strong.length + ' strong, mean inc ' + mi(b.L).toFixed(3) + ', ' + b.ms + ' ms');
  for (const f of want) { if (f === 'base') continue; const r = gen(f), s = new Set(r.L), lost = strong.filter(n => !s.has(n)), ch = b.L.filter(n => !s.has(n)).length;
    (out[f] = out[f] || []).push({ch, lost: lost.length, dinc: mi(r.L) - mi(b.L)});
    console.log('  ' + f.padEnd(14) + 'changed ' + String(ch).padStart(2) + '  strong lost ' + String(lost.length).padStart(2) + '  mean inc ' + (mi(r.L) - mi(b.L) >= 0 ? '+' : '') + (mi(r.L) - mi(b.L)).toFixed(3) + (lost.length ? '  ' + lost.slice(0, 5).join('; ') : '')); }
}
console.log('\nSUMMARY (mean over decks): variant, cards changed, strong cards lost, mean EDHREC inclusion change');
for (const f in out) { const a = out[f], m = k => a.reduce((s, x) => s + x[k], 0) / a.length; console.log(f.padEnd(14) + m('ch').toFixed(1).padStart(5) + m('lost').toFixed(1).padStart(6) + ((m('dinc') >= 0 ? ' +' : ' ') + m('dinc').toFixed(3))); }
