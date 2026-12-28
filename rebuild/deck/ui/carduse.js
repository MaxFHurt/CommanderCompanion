// ===== The Health tab's Card use check (owner, 28 Dec: "Playtesting should also look for cards that don't get used or conflict a
// gameplan and flag them as health issues") =====
// The reading is engine/carduse.js cardUse. It plays 300 practice games, so it runs on the background core and the check reads
// "checking" until it is here. A card the player wants anyway (Keep it, or locked) is not flagged again: d.keepU.
const USEQ = new Set(); // decks (cuKey) being read
const useGot = d => CU_M.get(cuKey(d)) || null;
function useAsk(d) {
  const k = cuKey(d);
  if (CU_M.has(k) || USEQ.has(k)) return;
  USEQ.add(k);
  const u = deckCopy(d);
  wkSend({kind: 'use', d: u}, 60000).then(x => {
    const here = () => S.view === 'decks' && S.open && cur() === d && cuKey(d) === k,
      done = v => {
        if (v) CU_M.set(k, v);
        USEQ.delete(k);
        if (here()) render();
      };
    if (x && x.r) return done(x.r);
    // no background core: read it here, once the page is free
    setTimeout(() => {
      let v = null;
      if (here())
        try {
          v = cardUse(u);
        } catch (err) {
          v = {list: [], open: 0, hold: 0, read: 0, games: 0}; // not asked for again
        }
      done(v);
    }, 60);
  });
}
const useKept = d => new Set((d.keepU || []).concat(d.cards.filter(e => e.l).map(e => e.n)));
// the check as a row of the tab (ui/health.js healthRead)
function useRow(d) {
  const U = useGot(d);
  if (!U) {
    useAsk(d);
    return {k: 'Cards', s: 'wait', t: 'checking…'};
  }
  const keep = useKept(d),
    list = U.list.filter(x => !keep.has(x.n)),
    n = list.length;
  return {k: 'Cards', s: n ? 'warn' : 'good', lv: n ? 'okay' : 'great', t: n ? n + ' to look at' : 'all useful', n, list, U};
}
const useTitle = x => (x.n === 1 ? 'Swap out a card that isn’t helping' : 'Swap out ' + x.n + ' cards that aren’t helping');
function useWhat(x) {
  const U = x.U;
  if (x.n) return 'I played ' + U.games + ' practice games with your deck. ' + (x.n === 1 ? 'This card' : 'These ' + x.n + ' cards') + ' sat unused in most of them, or work against your game plan.';
  if (!U.games) return '';
  return (
    'I played ' + U.games + ' practice games with your deck. No card I could follow sat unused, and none works against your game plan.' +
    (U.open + U.hold ? ' ' + (U.open + U.hold) + ' cards aren’t judged: you hold them for the right moment, or they do things practice games can’t play out.' : '')
  );
}
function useWhy(x) {
  const pc = Math.round(x.rate * 100) + '% of practice games';
  if (x.why === 'clash') return x.say;
  if (x.why === 'cost') return 'You couldn’t afford it by turn ' + CU.to + ' in ' + pc + '.';
  if (x.why === 'color') return 'You didn’t have the colors for it by turn ' + CU.to + ' in ' + pc + '.';
  return 'It did nothing in ' + pc + '. It needs ' + x.say + ', and your deck has few.';
}
// ----- the swaps: each flagged card for a card that serves the plan and does get used here -----
function useSwaps(d, list) {
  const own = ownSet(),
    cx = ctxOf(d),
    US = typeof upSetOf === 'function' ? upSetOf(d) : null,
    cap = US ? (US.max != null ? US.max : Infinity) : TIERS[d.tier] && isFinite(TIERS[d.tier].cap) ? TIERS[d.tier].cap : Infinity,
    dis = new Set((d.dismissed || []).map(norm)),
    str = strengthOn(d),
    val = c => (str ? strValue(c, d, false) : baseScore(c, d, cx).s),
    P = LIB.filter(
      c =>
        c.r && c.r < 12000 && !tags(c).land && legalIn(c, 'commander') && (c.ci || []).every(z => cx.ident.includes(z)) && !hasCard(d, c.n) && !dis.has(c._n) && mustOk(c, d) &&
        c.n !== d.commander && c.n !== d.partner && (own.has(c._n) || (c.p != null && c.p < cap)) && planCard(c, d) && !cardClash(c, d)
    )
      .map(c => ({c, v: val(c)}))
      .sort((a, b) => b.v - a.v),
    // the strongest, and the strongest that cost little or nothing
    pool = [...new Set(P.slice(0, 10).concat(P.filter(x => own.has(x.c._n) || x.c.p < 2).slice(0, 8)))],
    out = [],
    used = new Set();
  // the pool is tried in this deck at once: a card that would sit unused too is no fix
  const t = deckCopy(d);
  list.forEach(x => cutCard(t, x.n, 1));
  pool.forEach(x => addCard(t, x.c.n, 1));
  const bad = new Set(cardUse0(t).list.map(x => x.n));
  for (const x of list) {
    const L = fixQuiet(
        d,
        pool.filter(y => !bad.has(y.c.n) && !used.has(y.c.n)).map(y => ({cut: x.n, add: y.c.n, q: 1, dScore: powGain(d, x.n, y.c.n, 1), str: true})).filter(p => p.dScore == null || p.dScore >= 0)
      ),
      best = fixOrder(L.map((p, i) => ({p, i})), own, d);
    // the cheapest, and the one that does the most
    [best[0], best.length > 1 ? best[best.length - 1] : null].filter(Boolean).forEach(o => {
      used.add(o.p.add);
      out.push(Object.assign(o.p, {role: o.role, over: o.over}));
    });
  }
  return out;
}
function useRowsHtml(d, x) {
  const g = POPFIX.sig === popSig(d) && POPFIX.G.get('Cards'),
    own = ownSet();
  return x.list
    .map(o => {
      const L = g ? g.L.map((p, i) => ({p, i})).filter(y => y.p.cut === o.n) : [];
      return (
        '<div class="huse"><div class="hopt"><span class="hsx"><button class="lnk" data-act="card" data-n="' + esc(o.n) + '"><b>' + esc(o.n) + '</b></button><small class="why">' + esc(useWhy(o)) + '</small></span>' +
        '<button class="btn sm" data-act="use-keep" data-n="' + esc(o.n) + '" title="Leave it in the deck and stop flagging it">Keep it</button></div>' +
        (!g
          ? '<p class="note think" role="status" style="margin:0">Finding a card that fits your plan…</p>'
          : L.length
            ? L.map(({p, i}, j) => {
                const a = find(p.add);
                return (
                  '<div class="hopt' + (j ? '' : ' best') + '"><span class="hl">' + (j ? 'Stronger · costs more' : own.has(norm(p.add)) ? 'Swap for · you own it' : 'Swap for · cheapest') + '</span><span class="hsx">' +
                  '<button class="lnk" data-act="card" data-n="' + esc(p.add) + '"><b>' + esc(p.add) + '</b></button> <em>' + money(a) + '</em>' + fixOverTag(p) + (p.dScore != null ? ' ' + fixChip(p) : '') + '</span>' +
                  '<button class="btn ' + (j ? '' : 'pri ') + 'sm" data-act="pfix-swap" data-v="Cards|' + i + '">Swap</button></div>'
                );
              }).join('')
            : '<p class="note" style="margin:0">No swap on your plan raises the deck’s power for this one.</p>') +
        '</div>'
      );
    })
    .join('');
}
// cards the player kept: shown, so a choice can be taken back
function useKeptHtml(d, x) {
  const keep = new Set(d.keepU || []),
    L = x.U ? x.U.list.filter(o => keep.has(o.n)) : [];
  return L.length
    ? '<div class="hppart"><span class="lab">Kept on purpose</span>' +
        L.map(o => '<div class="hopt"><span class="hsx"><button class="lnk" data-act="card" data-n="' + esc(o.n) + '"><b>' + esc(o.n) + '</b></button><small class="why">' + esc(useWhy(o)) + '</small></span><button class="btn sm" data-act="use-keep" data-n="' + esc(o.n) + '">Flag it again</button></div>').join('') +
        '</div>'
    : '';
}
function useKeep(d, n) {
  const had = (d.keepU || []).includes(n);
  d.keepU = (d.keepU || []).filter(x => x !== n).concat(had ? [] : n);
  toast(had ? n + ' is checked again.' : n + ' stays. It won’t be flagged for this deck again.');
}
// after the page is drawn (ui/health.js healthFill): the swaps for the cards on screen
function useFill(d) {
  if (!$('#healthscroll .huses')) return;
  const sig = popSig(d);
  if (POPFIX.sig !== sig) {
    POPFIX.sig = sig;
    POPFIX.G = new Map();
  }
  if (POPFIX.G.has('Cards')) return;
  setTimeout(() => {
    const el = $('#healthscroll .huses');
    if (!el || cur() !== d || popSig(d) !== sig || POPFIX.G.has('Cards')) return;
    const x = useRow(d);
    if (!x.n) return;
    let L = [];
    try {
      L = useSwaps(d, x.list);
    } catch (err) {}
    POPFIX.G.set('Cards', {L, now: null});
    el.innerHTML = useRowsHtml(d, x);
  }, 60);
}
