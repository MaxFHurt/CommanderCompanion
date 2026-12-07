// Power reading probe (ideas/powerread, 7 Dec 2026): per-deck power signals for the real decks with a declared bracket.
// Run from proto/tests after setup.sh:  node powerread/feat.js   -> powerread/feat.json (one row per deck)
// NODATA=1 hides the commander's EDHREC page (the signals the app has without play data).
const path = require('path'), fs = require('fs');
const L = require('../v4reg/lib.js')(path.resolve('../candidate')), H = L.H, run = L.run, X = L.X;
const FE = `(() => { const d = __d, A = analyze(d), ctx = A.ctx, sp = [];
  const strOn = !!(STRENGTH.cards), SX = strOn ? strCtx(d) : null;
  let cb = {full: []}; try { cb = COMBOS.list.length ? combosOf(d, ctx.ident) : cb; } catch (e) {}
  let fast = 0, fastx = 0; const COMMON = new Set(['Sol Ring', 'Arcane Signet', 'Fellwar Stone', 'Mind Stone'].map(norm));
  d.cards.forEach(en => { const c = find(en.n); if (c && FAST_MANA.has(c._n)) { fast += en.q; if (!COMMON.has(c._n)) fastx += en.q; } if (!c || tags(c).land) return; const t = tags(c), v = STRENGTH.cards && STRENGTH.cards.get(c._n), l = SX && SX.local.get(c._n), x = ctx.edh && edhOf(ctx.edh.map, c);
    for (let i = 0; i < en.q; i++) sp.push({r: c.r || 0, q: +(c.r ? Math.max(0, 1 - Math.log(c.r + 1) / Math.log(40000)) : 0.35).toFixed(3), g0: v ? v[0] : 0, g1: v ? v[1] : 0,
      loc: l ? +(l.num / SX.den).toFixed(3) : 0, keep: SX ? +SX.keep(c.n).toFixed(3) : 0, inc: x ? +(x.inc || 0).toFixed(3) : 0, syn: x ? x.syn : 0,
      cmc: c.cmc || 0, p: c.p || 0, tutor: t.roles.has('tutor') ? 1 : 0, ramp: t.roles.has('ramp') ? 1 : 0,
      draw: t.roles.has('draw') ? 1 : 0, rem: t.roles.has('removal') ? 1 : 0, ctr: t.roles.has('counterspell') || t.roles.has('counter') ? 1 : 0, wipe: t.roles.has('wipe') ? 1 : 0, stax: t.roles.has('stax') ? 1 : 0}); });
  return {gc: A.gc.length, mld: A.mld.length, turns: A.turns.length, combos: cb.full.length, price: Math.round(A.price), lands: A.lands, avg: +A.avg.toFixed(2), cheapRamp: A.cheapRamp, fast, fastx, bracketApp: ctx.bracket, sp}; })()`;
const OID = new Map(run('LIB').filter(c => c.oid).map(c => [c.oid, c])), out = [];
for (const dn of ['corpus', 'corpus2', 'corpus3', 'corpus4']) { const D = path.resolve('../../' + dn);
  for (const f of fs.readdirSync(D).filter(f => f.endsWith('.jsonl'))) {
    const decks = fs.readFileSync(path.join(D, f), 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(x => x.cards && x.cards.length >= 60 && x.bracket);
    const name = decks[0] && decks[0].cmd; if (!name) continue; X.__n = name; if (!run('!!find(__n)')) continue;
    if (process.env.NODATA) run(`EDH={key:'',map:null,decks:0,state:'fail'}`); else if (!H.edh(name)) { console.log('no page', name); continue; }
    let n = 0;
    for (const x of decks) { const cards = []; let cnt = 0;
      x.cards.forEach(([nm, qq, cats, uid]) => { if ((cats || []).some(c => /Commander|Maybeboard|Sideboard/.test(c))) return; const c = (uid && OID.get(uid)) || X.find(nm); if (!c || c.n === name) return; cards.push({n: c.n, q: qq || 1}); cnt += qq || 1; });
      if (cnt < 95 || cnt > 101) continue;
      const r = L.J(`(() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n); __c.forEach(e => addCard(d, e.n, e.q)); __d = d; return ${FE}; })()`, {__c: cards});
      out.push(Object.assign({cmd: name, id: x.id, bracket: x.bracket, theory: !!x.theory, views: x.views || 0}, r)); n++; }
    console.log(name, n); } }
fs.writeFileSync(path.join(__dirname, process.env.NODATA ? 'feat-nodata.json' : 'feat.json'), JSON.stringify(out));
