// reference decks per benchmark commander, on the app build's lands: CONS = the spells most of this commander's players run;
// GOOD = the most played spells across all of Commander that the colours allow (generic good stuff)
const path = require('path'), fs = require('fs'); process.env.EDHX = 'data3/edhrec';
const L = require('../v4reg/lib.js')(path.resolve('../../candidate')), H = L.H;
const R = JSON.parse(fs.readFileSync('decks.json')), O = {};
for (const k in R) { const [name, how] = k.split('|'); if (how !== 'data') continue; H.edh(name);
  const r = L.J(`(() => { const d = __d, ctx = ctxOf(d), lands = d.cards.filter(e => tags(find(e.n)).land), ns = d.cards.filter(e => !tags(find(e.n)).land).reduce((a, e) => a + e.q, 0);
    const pool = LIB.filter(c => legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && c.n !== d.commander && !isBasic(c.n) && !tags(c).land);
    const mk = f => Object.assign({}, d, {cards: lands.concat([...pool].sort((a, b) => f(b) - f(a)).slice(0, ns).map(c => ({n: c.n, q: 1, l: false})))});
    return {cons: mk(c => strInc(c, d)), good: mk(c => c.r ? -c.r : -1e9)}; })()`, {__d: R[k].d});
  O[name + '|data'] = R[k]; O[name + '|nodata'] = R[name + '|nodata']; O[name + '|cons'] = {d: r.cons}; O[name + '|good'] = {d: r.good}; }
fs.writeFileSync('decks4.json', JSON.stringify(O));
