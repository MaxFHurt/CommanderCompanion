// V4 Phase 05 steps 4-6 (UP.apexSearch, off): the Apex search on the page (engine side: engine/apex.js; design
// https://claude.ai/artifact/2R2Ak8ejyKuGfZSqtx9hA6). An Apex build makes one whole deck per strategy worth trying (each a
// normal build: background cores, strength finish), reads them on the strategy-neutral measure, lets the best two play
// practice games (the game's own engine through match-worker.js, two precons filling the table) and keeps the stronger.
// A strategy the player picked stays the draft: another one judged clearly stronger is offered, never swapped in.
// The draft says what was tried and why, and holds the runner-up as a one-tap alternative. Nothing is saved before
// Confirm & Save, as with every generated deck.
const APEXUI = {workers: [], run: 0};
const APEX_GAMES = 12; // practice games between the shortlisted two
const APEX_GAME_MS = 240000; // the games may take this long at most; what was played by then counts
function apexStop() {
  APEXUI.workers.forEach(w => {
    try {
      w.terminate();
    } catch (e) {}
  });
  APEXUI.workers = [];
}
// The practice games between two finished decks. Resolves {a, b, tie, n} (pairings won, engine apexGamePoint); n = 0 when
// this browser cannot run them.
function apexGames(A, B, games) {
  return new Promise(resolve => {
    apexStop();
    const out = {a: 0, b: 0, tie: 0, n: 0},
      cm = d => [d.commander, d.partner].filter(Boolean),
      pre = realDefaults(A)
        .slice(0, 2)
        .map(v => PRECONS.find(x => x.name === v.slice(2)))
        .filter(p => p && PRECON_LISTS[p.name])
        .map(p => realDeck(p.name, [p.cmd], PRECON_LISTS[p.name].split(';').map(preconEntry))),
      mine = realDeck('A', cm(A), A.cards),
      opps = [realDeck('B', cm(B), B.cards)].concat(pre),
      L = 1 + opps.length,
      n = Math.max(1, Math.min(3, wkCores() || 1));
    let live = 0,
      done = false;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      apexStop();
      resolve(out);
    };
    const timer = setTimeout(end, APEX_GAME_MS);
    for (let k = 0; k < n; k++) {
      const list = [];
      for (let g = k; g < games; g += n) list.push(g);
      if (!list.length) continue;
      let w;
      try {
        w = new Worker('match-worker.js?v=' + (window.BUILD || ''), {type: 'module'});
      } catch (e) {
        break;
      }
      live++;
      const stop = () => {
        try {
          w.terminate();
        } catch (e) {}
        APEXUI.workers = APEXUI.workers.filter(x => x !== w);
        if (--live <= 0) end();
      };
      w.onmessage = ev => {
        const m = ev.data || {};
        if (m.kind === 'game' && m.row) {
          const r = m.row,
            ia = r.me,
            ib = (1 - (m.g % L) + L) % L, // seat of the second deck: the seats move round by the game number (match-worker.js)
            pt = apexGamePoint({winner: r.winner, players: r.players.map(p => ({eliminated: p.eliminated, outTurn: p.outTurn, damage: +((p.stats || {}).damage || 0), life: p.life}))}, ia, ib);
          out.n++;
          out[pt > 0 ? 'a' : pt < 0 ? 'b' : 'tie']++;
        } else stop();
      };
      w.onerror = stop;
      w.postMessage({deck: mine, opponents: opps, games: list, seed: 1, maxRounds: 12});
      APEXUI.workers.push(w);
    }
    if (!live) end();
  });
}
const APEX_KEEP = new Set(['id', 'name', 'player', 'apexCand', 'aimLocked', 'contract']);
// The search. nd is filled with the deck kept (as genRun fills it); returns genRun's result for that deck.
async function apexRun(nd, seeds, ownOnly, ownAll, fill) {
  const run = ++APEXUI.run,
    say = t => {
      if (run === APEXUI.run) toast(t);
    };
  // the themes this commander's players build are strategies to try: their pages come before the list is made
  try {
    for (let i = 0; i < 3 && !(EDH.key === nd.commander && EDH.state); i++) await loadEdh(nd.commander);
    if (EDH.key === nd.commander && EDH.state === 'ok' && (EDH.tags || []).length)
      await loadThemes(nd.commander, (nd.aims || []).concat(EDH.tags.slice(0, 3).map(x => 'edh:' + x.slug)));
  } catch (e) {}
  const cands = apexCandidates(nd);
  if (cands.length < 2) return genRun(nd, seeds, ownOnly, ownAll, fill);
  const rows = [];
  for (const cand of cands) {
    say('Apex search: building strategy ' + (cand.id + 1) + ' of ' + cands.length + ' (' + cand.label + ')…');
    const x = JSON.parse(JSON.stringify(nd));
    x.aims = cand.aims.slice();
    x.aimLocked = true;
    x.apexCand = cand.id + 1;
    if (typeof apexApplyCand === 'function') apexApplyCand(x, cand, rows[0] && rows[0].cand.kind === 'yours' && !rows[0].cand.mod ? rows[0].d : null);
    let G = null;
    try {
      G = await genRun(x, seeds, ownOnly, ownAll, fill);
    } catch (e) {
      console.warn('Apex search: a strategy failed to build', cand.label, e);
    }
    if (!G) continue;
    try {
      rows.push({cand, d: x, G, neutral: apexNeutral(x), valid: apexValid(x, ownAll)});
    } catch (e) {
      console.warn('Apex search: a strategy could not be read', cand.label, e);
    }
  }
  const S2 = apexShortlist(rows);
  if (!S2.a) {
    // nothing stood (every strategy broke a rule or failed): the plain build, which says what it could not do
    return genRun(nd, seeds, ownOnly, ownAll, fill);
  }
  let games = null,
    verdict = '';
  if (S2.play === false) {
    // the runner-up reads weaker than today's deck: no games, it is only offered
  } else if (S2.b && UP.apexJudge && typeof judgeGames === 'function') {
    // idea practicejudge (engine/judge.js): the two decks play UP.apexJudge quick solo games each on the same shuffles
    say('Apex search: comparing ' + S2.a.cand.label + ' and ' + S2.b.cand.label + ' over ' + UP.apexJudge + ' test games…');
    try {
      const jv = judgeVerdict(judgeGames(S2.a.d, UP.apexJudge, 1), judgeGames(S2.b.d, UP.apexJudge, 1));
      verdict = jv.verdict || '';
      games = {n: UP.apexJudge, a: jv.wonA, b: jv.wonB, tie: jv.tie, judge: true};
    } catch (e) {
      games = null;
    }
  } else if (S2.b) {
    say('Apex search: ' + S2.a.cand.label + ' and ' + S2.b.cand.label + ' are playing ' + APEX_GAMES + ' practice games…');
    try {
      games = await apexGames(S2.a.d, S2.b.d, APEX_GAMES);
      verdict = apexGamesVerdict(games.a, games.b);
    } catch (e) {
      games = null;
    }
  }
  const mine = S2.a.cand.kind === 'yours',
    win = apexDecide(S2, verdict) === 'b' ? S2.b : S2.a,
    other = win === S2.a ? S2.b : S2.a,
    stronger = mine && other && verdict === 'b' && !S2.plan; // the player's strategy stays; the other one is offered (S2.plan: both are builds of the player's strategy)
  for (const k in win.d) if (!APEX_KEEP.has(k)) nd[k] = win.d[k];
  for (const k in nd) if (!(k in win.d) && !APEX_KEEP.has(k) && k !== 'apex') delete nd[k];
  delete nd.planDepth; // the all-in weighting chose this build's cards; later upgrades weigh the deck as the player set it
  const brief = r => ({label: r.cand.label, kind: r.cand.kind, fit: r.cand.fit, rank: r.rank, total: r.neutral.total, power: r.neutral.power, mana: r.neutral.mana, ways: r.neutral.ways.length});
  nd.apex = {
    kept: win.cand.label,
    mine,
    stronger: !!stronger,
    tried: rows.map(r => Object.assign(brief(r), {ok: r.valid.ok, why: r.valid.ok ? '' : r.valid.why.join('; '), kept: r === win})),
    games: games && games.n ? {n: games.n, kept: win === S2.a ? games.a : games.b, other: win === S2.a ? games.b : games.a, tie: games.tie, clear: !!verdict, judge: !!games.judge} : null,
    alt: other ? {label: other.cand.label, aims: other.d.aims.slice(), cards: other.d.cards.map(e => ({n: e.n, q: e.q})), total: other.neutral.total} : null
  };
  return win.G;
}
// One sentence for the build's message.
function apexNote(d) {
  const A = d && d.apex;
  if (!A) return '';
  return ' Apex search tried ' + A.tried.length + ' strategies and kept ' + A.kept + (A.stronger ? '; another one judged stronger, see Strategies compared.' : '.');
}
// The read-out on the draft: a folded line on the Decklist (owner, 27 Dec: the page was "a mess" with it open above the deck).
// Opened: each strategy tried with its strength, what the test games said, and the runner-up one tap away.
function apexHtml(d) {
  const A = d && d.apex;
  if (!A || !A.tried) return '';
  const row = t =>
    '<li' + (t.kept ? ' class="ok"' : '') + '><span>' + esc(t.label) + (t.ok ? '' : '<small class="note">Left out: ' + esc(t.why) + '</small>') + '</span>' +
    (t.kept ? '<span class="chip good">This deck</span>' : '') +
    '<b>' + (t.ok ? Math.round(t.total) : '–') + '</b></li>';
  const G = A.games,
    g = !G
      ? ''
      : !G.clear
        ? 'Too close to call in ' + G.n + ' test games.'
        : 'In ' + G.n + ' test games, this deck did better in ' + G.kept + ' and the runner-up in ' + G.other + '.';
  return (
    '<details class="grp goal apexn" id="apex-note"' + (S.apexOpen ? ' open' : '') + '><summary><span class="lab" style="margin:0">Strategies compared</span>' +
    (A.stronger && A.alt ? '<span class="chip warn">Another tested stronger</span>' : '<span class="chip good">' + (A.mine ? 'Your pick kept' : 'Best of ' + A.tried.length) + '</span>') +
    '</summary><div class="apexh lab"><span>Strategy</span><span>Strength</span></div><ul>' +
    A.tried.map(row).join('') +
    '</ul>' +
    (g ? '<p class="note">' + g + '</p>' : '') +
    (A.alt ? '<button class="btn sm" data-act="apex-alt">Switch to ' + esc(A.alt.label) + '</button>' : '') +
    '</details>'
  );
}
document.addEventListener('toggle', ev => ev.target && ev.target.id === 'apex-note' && (S.apexOpen = ev.target.open), true);
// Switch the draft to the runner-up (and back): the two decks trade places.
function apexAct(act) {
  const d = S.draft;
  if (act !== 'apex-alt' || !d || !d.apex || !d.apex.alt) return false;
  const A = d.apex,
    alt = A.alt,
    cur = {label: A.kept, aims: (d.aims || []).slice(), cards: d.cards.map(e => ({n: e.n, q: e.q})), total: (A.tried.find(t => t.kept) || {}).total};
  d.cards = alt.cards.map(e => ({n: e.n, q: e.q}));
  d.aims = alt.aims.slice();
  delete d.refPin;
  delete d.plan;
  if (d.recipe) d.recipe = {cards: d.cards.filter(e => !isBasic(e.n)).map(e => e.n)};
  A.tried.forEach(t => (t.kept = t.label === alt.label));
  if (A.games) A.games = Object.assign({}, A.games, {kept: A.games.other, other: A.games.kept});
  A.kept = alt.label;
  A.stronger = false;
  A.alt = cur;
  toast('Switched to ' + alt.label + '. Nothing is saved until Confirm & Save.');
  render();
  return true;
}
