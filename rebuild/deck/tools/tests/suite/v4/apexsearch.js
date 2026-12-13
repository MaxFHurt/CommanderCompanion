// V4 Phase 05 steps 4-6 (UP.apexSearch, engine/apex.js): the Apex search, run in Node the way the page runs it.
// For each benchmark commander: the strategies tried (apexCandidates), each built (apexBuild) and, with play data, finished on
// the strength scale (strFinish, as ui/storage.js genRun1 does); the strategy-neutral reading (apexNeutral), the score players
// see, validity; the shortlist; and with GAMES=n the practice games between the shortlisted two (the game's own
// practice-match.js, read-only, with two built-in precons filling the table; seats rotate).
// Usage (from proto/tests):  STRDIR=<strength files> node v4/apexsearch.js ../candidate out.jsonl
//   NOEDH=1   ONLY=<name part>   N=<strategies, default 4>   GAMES=<n>   SRC=<rebuild folder with src/ and tests/fixtures>
//   PRESET=<Architect preset, default apex>   UP='{"gPrio":1}'   CHOSEN=1 (the deck's own strategy counts as the player's pick)
const path = require('path'), fs = require('fs'), zlib = require('zlib'), url = require('url');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const OUT = process.argv[3], only = (process.env.ONLY || '').toLowerCase(), NOEDH = !!process.env.NOEDH, GAMES = +process.env.GAMES || 0;
const SRC = process.env.SRC || '/home/user/commandercompanion/rebuild';
X.__up = Object.assign({apexSearch: +process.env.N || 4}, process.env.UP ? JSON.parse(process.env.UP) : {}); run('Object.assign(UP, __up)');
const SD = process.env.STRDIR;
if (SD) { const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz')))); blob.cmd = {};
  if (!NOEDH) for (const f of fs.readdirSync(path.join(SD, 'strength'))) blob.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(SD, 'strength', f), 'utf8'));
  X.__blob = blob; run('useStrength(__blob)'); }
const B = ['Peter Parker // Amazing Spider-Man', 'Korvold, Fae-Cursed King', 'Oloro, Ageless Ascetic', 'Tatyova, Benthic Druid', 'Anje Falkenrath', "Atraxa, Praetors' Voice", 'Kozilek, the Great Distortion', 'Jodah, the Unifier'];
const names = d => new Set(d.cards.map(e => e.n));
(async () => {
  let PM = null, PC = null, PRE = null;
  if (GAMES) { PM = await import(url.pathToFileURL(path.join(SRC, 'src/game/practice-match.js'))); PC = await import(url.pathToFileURL(path.join(SRC, 'src/game/practice-cards.js')));
    PRE = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC, 'tests/fixtures/precon-decks.json.gz')))); }
  const row = c => { if (!c) return null; const x = {}; for (const k in c) if (k[0] !== '_') x[k] = c[k]; return x; };
  const gameDeck = (name, cmds, cards) => ({name, commanders: cmds, cards: cmds.map(n => ({n, q: 1})).concat(cards).map(e => { const c = e.c || row(X.find(e.n));
    return {card: c ? PC.scryfallFromCompact(c) : PC.basicLand(e.n), quantity: e.q || 1}; })});
  for (const n of B) {
    if (only && !n.toLowerCase().includes(only)) continue;
    if (NOEDH) run(`EDH={key:'',map:null,decks:0,state:'fail'}`); else H.edh(n);
    X.__n = n; X.__noedh = NOEDH; X.__preset = process.env.PRESET || 'apex'; X.__chosen = !!process.env.CHOSEN;
    const t0 = Date.now();
    const R = JSON.parse(run(`(() => {
      const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
      d.contract = archNew(__preset); if (__chosen) d.aimLocked = true;
      const want = apexWanted(d), cands = apexCandidates(d), rows = [];
      for (const cand of cands) { const t = Date.now(), x = apexBuild(d, cand, [], false, new Set(), 'apex', rows[0] && rows[0].cand.kind === 'yours' && !rows[0].cand.mod ? rows[0].d : null); let fin = null;
        if (!__noedh) { try { fin = strFinish(x, 'apex', new Set()); } catch (e) { fin = 'ERR ' + e; } }
        let seen = null; try { seen = evaluateDeck(x, {games: 300, apex: apexRef(x), str: strengthOn(x)}).total; } catch (e) { seen = 'ERR ' + e; }
        rows.push({cand, d: x, fin, seen, neutral: apexNeutral(x), valid: apexValid(x, null), ms: Date.now() - t}); }
      const S = apexShortlist(rows);
      return JSON.stringify({want, rows, plan: !!S.plan, a: S.a ? S.a.cand.id : null, b: S.b && S.play !== false ? S.b.cand.id : null}); })()`));
    console.log('\n' + n + (NOEDH ? ' (no play data)' : ' (play data)') + '  wanted ' + R.want + '  ' + Math.round((Date.now() - t0) / 1000) + ' s');
    const base = R.rows[0];
    R.rows.forEach(r => console.log('  ' + String(r.cand.id) + (r.cand.id === R.a ? ' A' : r.cand.id === R.b ? ' B' : '  ') + ' ' + r.cand.kind.padEnd(5) + ' ' + r.cand.label.slice(0, 46).padEnd(46) + ' fit ' + r.cand.fit + ' rank ' + String(r.rank).padStart(6) + ' neutral ' + String(r.neutral.total).padStart(6) +
      ' (power ' + r.neutral.power + ', mana ' + r.neutral.mana + ', ways ' + r.neutral.ways.join('/') + ')  shown ' + r.seen + '  cards differ ' + [...names(r.d)].filter(x => !names(base.d).has(x)).length +
      (r.valid.ok ? '' : '  INVALID ' + r.valid.why.join('; ')) + (r.valid.staples && r.valid.staples.length ? '  staples out ' + r.valid.staples.length : '')));
    let games = null;
    if (GAMES && R.a != null && R.b != null) {
      const A = R.rows.find(r => r.cand.id === R.a), Bq = R.rows.find(r => r.cand.id === R.b);
      const pre = Object.values(PRE).filter(p => !p.commanders.includes(n)).slice(0, 2).map(p => ({name: p.name, commanders: p.commanders, cards: p.cards.map(e => ({card: e.c ? PC.scryfallFromCompact(e.c) : PC.basicLand(e.n), quantity: e.q}))}));
      const seats = [gameDeck('A', [A.d.commander], A.d.cards), gameDeck('B', [Bq.d.commander], Bq.d.cards)].concat(pre), tally = {A: 0, B: 0, other: 0, none: 0}, pair = {A: 0, B: 0, tie: 0}, t1 = Date.now();
      for (let g = 0; g < GAMES; g++) { const sh = g % seats.length, order = seats.slice(sh).concat(seats.slice(0, sh));
        const r = PM.playMatch({decks: order, seed: 1 + g * 7919, maxRounds: 12}), w = r.winner >= 0 ? order[r.winner].name : null;
        tally[w === 'A' ? 'A' : w === 'B' ? 'B' : w ? 'other' : 'none']++;
        // the pairing inside the game (engine apexGamePoint): which of the two did better, whoever won the table
        X.__r = {winner: r.winner, players: r.players.map(p => ({eliminated: p.eliminated, outTurn: p.outTurn, damage: +(p.stats && p.stats.damage) || 0, life: p.life}))}; X.__ia = order.indexOf(seats[0]); X.__ib = order.indexOf(seats[1]);
        const pt = run('apexGamePoint(__r, __ia, __ib)'); pair[pt > 0 ? 'A' : pt < 0 ? 'B' : 'tie']++; }
      X.__pair = pair; const verdict = run('apexGamesVerdict(__pair.A, __pair.B)');
      games = Object.assign({n: GAMES, s: Math.round((Date.now() - t1) / 1000)}, tally, {pairA: pair.A, pairB: pair.B, tie: pair.tie, verdict});
      console.log('  games A vs B (+2 precons): ' + JSON.stringify(games));
    }
    if (process.env.JUDGE && R.a != null && R.b != null) { X.__a = R.rows.find(r => r.cand.id === R.a).d; X.__b = R.rows.find(r => r.cand.id === R.b).d; X.__g = +process.env.JUDGE;
      const jv = JSON.parse(run('JSON.stringify((v => ({verdict: v.verdict, wonA: v.wonA, wonB: v.wonB, tie: v.tie, diff: v.diff}))(judgeVerdict(judgeGames(__a, __g, 1), judgeGames(__b, __g, 1))))'));
      games = Object.assign({n: X.__g, judge: true}, jv); console.log('  judge A vs B: ' + JSON.stringify(games)); }
    if (R.a != null) { const pick = r => r && {rank: r.rank, cand: r.cand}; X.__s2 = {a: pick(R.rows.find(r => r.cand.id === R.a)), b: pick(R.rows.find(r => r.cand.id === R.b)), plan: R.plan}; X.__v = games ? games.verdict : '';
      const w = run('apexDecide(__s2, __v)'), k = X.__s2[w]; R.kept = k.cand.id;
      console.log('  kept: ' + k.cand.id + ' ' + k.cand.label + (k.cand.id === 0 ? '  (today\'s deck)' : '  (replaces today\'s deck)')); }
    if (OUT) fs.appendFileSync(OUT, JSON.stringify({cmd: n, noedh: NOEDH, want: R.want, a: R.a, b: R.b, kept: R.kept, games, rows: R.rows.map(r => ({cand: r.cand, fin: r.fin, seen: r.seen, neutral: r.neutral, valid: r.valid, ms: r.ms, cards: r.d.cards.map(e => [e.n, e.q])}))}) + '\n');
  }
})().catch(e => { console.error(e); process.exit(1); });
