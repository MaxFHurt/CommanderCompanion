// score the saved decks as the page does (apex reference + card strength), with the commander's play data loaded and without
const path = require('path'), fs = require('fs');
const L = require('../v4reg/lib.js')(path.resolve(process.argv[2] || '../../candidate')), H = L.H, run = L.run, X = L.X;
if (process.env.UP) { X.__up = JSON.parse(process.env.UP); run('Object.assign(UP, __up)'); }
const R = JSON.parse(fs.readFileSync(process.argv[3] || 'decks.json')), only = (process.argv[4] || '').toLowerCase();
const CTX = (process.env.CTX || 'data,nodata').split(',');
function players(name) { const f = [path.resolve(__dirname, '../../snapshot/edhrec/' + H.slug(name) + '.json'), path.resolve(__dirname, '../../data2/edhrec/' + H.slug(name) + '.json'), path.resolve(__dirname, '../../data3/edhrec/' + H.slug(name) + '.json')].find(fs.existsSync); if (!f) return null;
  const j = JSON.parse(fs.readFileSync(f)), m = new Map(); ((j.container && j.container.json_dict && j.container.json_dict.cardlists) || []).forEach(l => (l.cardviews || []).forEach(v => { if (v.name && v.potential_decks) m.set(v.name, Math.max(m.get(v.name) || 0, v.num_decks / v.potential_decks)); })); return m; }
const rows = [];
for (const k in R) { const [name, how] = k.split('|'); if (only && !k.toLowerCase().includes(only)) continue;
  const pm = players(name);
  for (const c of CTX) {
    if (c === 'data') H.edh(name); else run(`EDH={key:'',map:null,decks:0,state:'fail'}`);
    const r = L.J(`(() => { const d = JSON.parse(JSON.stringify(__d)); const ar = apexRef(d), st = strengthOn(d); const e = evaluateDeck(d, {games: 300, apex: ar, str: st, seed: 7});
      const p = evaluateDeck(d, {games: 300, seed: 7}); const pa = evaluateDeck(d, {games: 300, apex: ar, seed: 7});
      const sp = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land);
      const m = f => sp.reduce((a, c) => a + f(c), 0) / sp.length;
      const SR = st ? strengthRef(d) : null;
      return {total: e.total, exact: +e.exact.toFixed(2), parts: e.parts, plain: +p.exact.toFixed(2), pq: p.parts.quality, pa: +pa.exact.toFixed(2), paq: pa.parts.quality, S0: +m(c => cardStrength(c, d, false)).toFixed(3), inc: +m(c => strInc(c, d)).toFixed(3), fit: +m(c => strFit(c, d)).toFixed(3), sv: +m(c => strValue(c, d, false, false, true)).toFixed(3), top: SR && +SR.top.toFixed(3), floor: SR && +SR.floor.toFixed(3), ex: process_extra(d, sp)}; })()`.replace('process_extra(d, sp)', process.env.EXTRA || 'null'), {__d: R[k].d});
    const sp = L.facts(R[k].d).filter(x => !x.land), v = sp.map(x => pm ? pm.get(x.n) || pm.get(String(x.n).split(' // ')[0]) || 0 : 0);
    r.agr = +(v.reduce((a, x) => a + x, 0) / v.length).toFixed(3);
    rows.push(Object.assign({k, ctx: c}, r));
    const P = r.parts; console.log((name.slice(0, 14) + ' ' + how).padEnd(22), 'scored:' + c.padEnd(7), 'total', String(r.total).padEnd(5), 'syn', P.synergy, 'bal', P.balance, 'qual', P.quality, 'rt', P.routes, 'mana', P.mana, '| plain', r.plain, 'pq', r.pq, 'plainApex', r.pa, 'q', r.paq, '| agr', r.agr, 'S0', r.S0, 'inc', r.inc, 'fit', r.fit, 'sv', r.sv, 'top', r.top, 'fl', r.floor, r.ex ? JSON.stringify(r.ex) : '');
  } }
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows));
