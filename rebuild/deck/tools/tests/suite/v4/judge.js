// Idea practicejudge (engine/judge.js): does the goldfish judge tell builds apart the right way round?
// Plays judgeGames on the Apex and Budget build of each benchmark commander (the score-review baseline decks, with and without
// play data) and prints judgeVerdict for each pair: Apex should win or tie, never Budget. With CANDS=<apexsearch.js out.jsonl>
// it also compares each Apex search candidate with today's deck (candidate 0).
// Usage (from proto/tests):  STRDIR=<strength files> node v4/judge.js ../candidate
//   BASE=<folder with on_no/on_edh.jsonl.gz, default /mnt/project-files/scorereview>  G=<games, 300>  SEED=<1>  JO='{"grow":1.4}'
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const SD = process.env.STRDIR, BASE = process.env.BASE || '/mnt/project-files/scorereview';
if (SD) { const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz')))); blob.cmd = {};
  for (const f of fs.readdirSync(path.join(SD, 'strength'))) blob.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(SD, 'strength', f), 'utf8'));
  X.__blob = blob; run('useStrength(__blob)'); }
X.__jo = JSON.parse(process.env.JO || '{}'); X.__g = +process.env.G || 300; X.__seed = +process.env.SEED || 1;
const judge = (cmd, cards) => { X.__d = {id: 'j', name: 'j', format: 'commander', commander: '', tier: 'apex', aims: [], tribe: '', colors: [], cards, dismissed: []}; X.__c = cmd;
  run('(() => { const d = __d, cs = d.cards; setCommander(d, __c); d.cards = cs.filter(e => find(e.n) && e.n !== __c); __J = judgeGames(d, __g, __seed, __jo); })()'); return X.__J; };
const verdict = (a, b) => { X.__a = a; X.__b = b; return run('judgeVerdict(__a, __b)'); };
const T = {apex: 0, budget: 0, none: 0};
const rows = [].concat(...['on_no', 'on_edh'].map(f => zlib.gunzipSync(fs.readFileSync(path.join(BASE, f + '.jsonl.gz'))).toString().trim().split('\n').map(JSON.parse)));
const by = {}; rows.forEach(r => { (by[r.cmd + (r.noedh ? ' (no data)' : ' (data)')] = by[r.cmd + (r.noedh ? ' (no data)' : ' (data)')] || {})[r.tier] = r; });
for (const k of Object.keys(by)) { const A = by[k].apex, B = by[k].budget; if (!A || !B) continue;
  const ja = judge(A.cmd, A.eng.rows.map(e => ({n: e.n, q: e.q}))), jb = judge(B.cmd, B.eng.rows.map(e => ({n: e.n, q: e.q}))), v = verdict(ja, jb);
  T[v.verdict === 'a' ? 'apex' : v.verdict === 'b' ? 'budget' : 'none']++;
  console.log(k.padEnd(48) + ' Apex ' + ja.mean + ' (win ' + ja.winRate + ', lost ' + ja.lost + ', combos ' + ja.combos + ')  Budget ' + jb.mean + ' (win ' + jb.winRate + ', lost ' + jb.lost + ')  verdict ' + (v.verdict || '-') + ' diff ' + v.diff + ' se ' + v.se); }
console.log('Apex vs Budget: ' + JSON.stringify(T) + (T.budget ? '  FAIL: Budget judged stronger' : '  ok'));
if (process.env.CANDS) for (const R of fs.readFileSync(process.env.CANDS, 'utf8').trim().split('\n').map(JSON.parse)) {
  const js = R.rows.map(r => judge(R.cmd, r.cards.filter(([n]) => n !== R.cmd).map(([n, q]) => ({n, q}))));
  console.log(R.cmd + (R.noedh ? ' (no data)' : ' (data)') + ': ' + R.rows.map((r, i) => r.cand.id + ' ' + js[i].mean + (i ? ' ' + (verdict(js[0], js[i]).verdict || '-') : '')).join(' | ')); }
if (T.budget) process.exitCode = 1;
