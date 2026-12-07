// Score review (V4, 6 Dec): builds each benchmark deck the way the app does (genDeck, then strFinish when the commander has play
// data, as ui/storage.js genRun1 does) and scores it both ways: plain (evaluateDeck(d), what v4/strategy.js prints) and as players
// see it (apex reference + card strength, as ui/upgrades.js evalFor does). The two can move in opposite directions: on 6 Dec
// Spider-Man without play data read 90 -> 84 plain and 79 -> 81 as shown. One JSON line per deck with every card (price, rank,
// roles, strength value), both scores and their parts; v4/scorediff.py compares two runs card by card.
// Usage (from proto/tests):  STRDIR=<folder with strength.json.gz and strength/<slug>.json> node v4/scorereview.js ../candidate out.jsonl
//   PRESET=<Architect preset id> puts archNew(preset) on each deck (V4 Phase 05); PRIO='{"speed":4}' sets sliders on top
//   NOEDH=1 (no play data; the commander's strength file is left out too)   UP='{"ledger":0}' (settings)   TIERS=apex,budget   ONLY=<name part>
// Play-data pages missing from the test data: curl https://json.edhrec.com/pages/commanders/<slug>.json into proto/data2/edhrec/.
// Each deck with play data takes about 4 minutes (two reference builds); four runs side by side worked on 4 cores.
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const OUT = process.argv[3], TIERS = (process.env.TIERS || 'apex,budget').split(','), only = (process.env.ONLY || '').toLowerCase(), NOEDH = !!process.env.NOEDH;
if (process.env.UP) { X.__up = JSON.parse(process.env.UP); run('Object.assign(UP, __up)'); }
const SD = process.env.STRDIR;
const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz')))); blob.cmd = {};
if (!NOEDH) for (const f of fs.readdirSync(path.join(SD, 'strength'))) blob.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(SD, 'strength', f), 'utf8'));
X.__blob = blob; run('useStrength(__blob)');
const B = ['Peter Parker // Amazing Spider-Man', 'Korvold, Fae-Cursed King', 'Oloro, Ageless Ascetic', 'Tatyova, Benthic Druid', 'Anje Falkenrath', "Atraxa, Praetors' Voice", 'Kozilek, the Great Distortion', 'Jodah, the Unifier'];
for (const n of B) {
  if (only && !n.toLowerCase().includes(only)) continue;
  if (NOEDH) run(`EDH={key:'',map:null,decks:0,state:'fail'}`); else H.edh(n);
  for (const tier of TIERS) {
    X.__n = n; X.__tier = tier; X.__noedh = NOEDH; X.__preset = process.env.PRESET || ''; X.__prio = process.env.PRIO ? JSON.parse(process.env.PRIO) : null;
    const r = JSON.parse(run(`(() => {
      const d = {id:'g', name:'g', format:'commander', commander:'', tier:__tier, aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
      if (__preset) { d.contract = archNew(__preset); if (__prio) Object.assign(d.contract.priorities, __prio); } // V4 Phase 05: an Architect contract on the deck (PRESET, PRIO)
      const t0 = Date.now(); genDeck(d, [], false, new Set(), __tier); const ms = Date.now() - t0;
      const rows = dd => dd.cards.map(e => { const c = find(e.n), tg = tags(c); let sv = null; try { sv = +strValue(c, dd, false, true, true).toFixed(3); } catch (e) {}
        return {n: e.n, q: e.q || 1, land: !!tg.land, t: frontType(c), mv: c.cmc, p: c.p, r: c.r || null, roles: [...tg.roles], sv, fin: !tg.land && isFinisher(c)}; });
      const ev = (dd, seen) => { try { const e = seen ? evaluateDeck(dd, {games: 300, apex: apexRef(dd), str: strengthOn(dd)}) : evaluateDeck(dd); return {total: e.total, exact: +(+e.exact).toFixed(2), parts: e.parts, why: e.why}; } catch (err) { return {err: String(err && err.stack || err).slice(0, 300)}; } };
      const pw = dd => { try { const p = strengthPower(dd); return p ? +p.power.toFixed(1) : null; } catch (e) { return null; } };
      const A = analyze(d), P = planOf(d);
      const o = {aims: d.aims.slice(), ms, eng: {rows: rows(d), plain: ev(d, false), seen: ev(d, true), power: pw(d), roles: A.roles, T: A.T, lands: A.lands,
        chains: P.chains.slice(0, 4).map(x => x.id + (x.thin ? '(thin ' + x.thin + ')' : '') + ' E' + x.E.toFixed(1) + '/P' + x.P.toFixed(1))}};
      if (!__noedh) { const f = JSON.parse(JSON.stringify(d)); let k = null; try { k = strFinish(f, __tier, new Set()); } catch (err) { k = 'ERR ' + err; }
        const A2 = analyze(f); o.app = {fin: k, rows: rows(f), plain: ev(f, false), seen: ev(f, true), power: pw(f), roles: A2.roles, T: A2.T, lands: A2.lands}; }
      return JSON.stringify(o); })()`));
    fs.appendFileSync(OUT, JSON.stringify(Object.assign({cmd: n, tier, noedh: NOEDH}, r)) + '\n');
    console.log(n, tier, NOEDH ? 'noedh' : 'edh', r.ms, 'plain', r.eng.plain.total, 'seen', r.eng.seen.total || r.eng.seen.err, r.app ? 'app seen ' + (r.app.seen.total || r.app.seen.err) + ' fin ' + JSON.stringify(r.app.fin).slice(0, 60) : '');
  }
}
