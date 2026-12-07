// "Build another like this" (owner, 6 Dec 22:31): a saved deck's recipe (contract.js archRecipe / archInfer / archCloseness).
// Usage (from proto/tests, after setup.sh): node v4/recipe.js ../candidate      One line per check; "N passed, M failed".
const L = require('../v4reg/lib.js')(process.argv[2] || '../candidate'), run = L.run, X = L.X;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(8) + ' ' + what + (info ? ' — ' + String(info).slice(0, 400) : '')); };
const K = (preset, extra) => Object.assign(run('archNew(' + JSON.stringify(preset || 'balanced') + ')'), extra || {});
const recipe = (d, own) => { X.__d = d; X.__own = own || []; return run('archRecipe(__d, {own: new Set(__own.map(norm))})'); };
const close = (a, b) => { X.__a = a; X.__b = b; return run('archCloseness(__a, __b)'); };
const names = d => d.cards.filter(e => !run('isBasic(' + JSON.stringify(e.n) + ')')).map(e => e.n);
const PETER = 'Peter Parker // Amazing Spider-Man';
// REC-01/02: an Architect deck, unchanged: its own contract, and building it again gives the same deck
{
  const k = K('balanced', {sources: [{types: ['creature'], sets: [], universes: ['marvel'], by: 'set', level: 4}], budget: Object.assign(K().budget, {limit: 'total', total: 300, adherence: 'strict'})});
  const g = L.gen(PETER, {tier: 'apex', contract: k}), d = g.d;
  d.recipe = {cards: names(d)};
  const r = recipe(d);
  T('REC-01', 'an unchanged Architect deck gives its own settings back', r && r.kind === 'exact' && JSON.stringify(r.k.sources) === JSON.stringify(k.sources) && r.k.budget.total === 300 && r.k.budget.adherence === 'strict', r && r.kind + ' ' + JSON.stringify(r.k.sources));
  const g2 = L.gen(PETER, {tier: 'apex', contract: r.k}), c = close(d, g2.d);
  T('REC-02', 'building that recipe again comes back the same deck', c.pct >= 95, c.shared + ' of ' + c.of + ' (' + c.pct + '%)');
  // REC-03/04: edited by hand: added cards required, removed cards left out, and the new build keeps both
  const e = JSON.parse(JSON.stringify(d)), gone = names(e).slice(5, 8), add = ['Lightning Greaves', 'Swiftfoot Boots'].filter(n => !names(e).includes(n));
  e.cards = e.cards.filter(x => !gone.includes(x.n)).concat(add.map(n => ({n, q: 1})));
  const r2 = recipe(e);
  T('REC-03', 'an edited Architect deck: cards added by hand are required, cards taken out are left out', r2.kind === 'edited' && add.every(n => r2.k.required.includes(n)) && gone.every(n => r2.k.excluded.includes(n)), r2.kind + ' ' + r2.notes.join(' '));
  const g3 = L.gen(PETER, {tier: 'apex', contract: r2.k}), n3 = names(g3.d), c3 = close(e, g3.d);
  T('REC-04', 'the rebuild keeps the hand-added cards, leaves out the removed ones and stays close', add.every(n => n3.includes(n)) && !gone.some(n => n3.includes(n)) && c3.pct >= 85, c3.shared + ' of ' + c3.of + ' (' + c3.pct + '%)');
}
// REC-05/06: a deck with no settings (a retail precon, entered by hand): settings inferred from its cards
{
  const pd = L.H.retail('avengers-assemble');
  const d = {name: 'Avengers precon', format: 'commander', commander: pd.commander, partner: pd.partner || '', cards: pd.cards.map(e => ({n: e.n, q: e.q || 1})), aims: []};
  const own = pd.cards.map(e => e.n);
  const r = recipe(d, own), k = r.k, uni = (k.sources || []).find(s => s.universes.includes('marvel') && s.types.includes('creature') && s.level >= 3);
  X.__d = d; const val = run('deckCost(Object.assign({}, __d, {budget: {cmdOwned: false}}), new Set())');
  T('REC-05', 'a hand-built deck: a strong Marvel creature rule, whole-deck budget, owned-only and the reasons read from its cards', r.kind === 'inferred' && uni && uni.level >= 3 && k.budget.total >= val && k.budget.total <= val * 1.3 + 5 && k.budget.measure === 'value' && k.collection.level === 4 && r.notes.length >= 3, JSON.stringify({level: k.budget.level, total: k.budget.total, val, uni, coll: k.collection, combos: k.combos, notes: r.notes}));
  const g = L.gen(pd.commander, {tier: k.budget.level, own, contract: k}), c = close(d, g.d);
  T('REC-06', 'the rebuild from inferred settings: legal size, rules kept, closeness reported', L.count(g.d) === 100 - (g.d.archLast ? g.d.archLast.short : 0) && c.of > 0, c.shared + ' of ' + c.of + ' (' + c.pct + '%); ' + L.count(g.d) + ' cards, short ' + (g.d.archLast || {}).short);
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
