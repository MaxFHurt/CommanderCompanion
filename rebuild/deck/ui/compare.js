// ===== Compare window (owner, 2 Jan: "In the left it should recommend a card then it should show the deck list in a scrollable window
// underneath where you can select cards to compare and see the decks scores before and after and any affects removing a card and
// adding the proposed new one has on the deck") =====
// Opened from the Upgrades tab (Compare swaps, and Compare on every upgrade) and from a card's window in either card search.
// S.vs = {id: the deck, add: the card going in, out: the card coming out, q: the deck list's search, cuts: what cutsFor
// (ui/cards.js) made of the card going in, with cutsK: the deck and card it was made for, from: 'search' when it was opened from the
// top bar's Card Search}. Nothing in the deck changes until Swap is pressed (act want, the card window's own swap).
const vsSig = d => d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|');
const VS_MEMO = new Map(); // measured swaps, for the deck as it stands
// the deck's upgrade picks, best first, each with the card its row replaces
function vsRecs(d) {
  if (!isAimed(d) || (d.plan && d.plan.length)) return {L: []};
  const R = recsFor(d);
  if (R.pending || (R.pool && !R.poolDone)) return {wait: true, L: []};
  const seen = new Set();
  return {
    L: R.paths
      .map((L, i) => {
        const RC = rowCols(d, R, L, i),
          col = RC[lvlShown(RC, rowLv(d, L))],
          p = col && col.kind !== 'applied' && col.p;
        return p && !isBasic(p.add) && entryOf(d, L.cut) ? {add: p.add, cut: L.cut, g: p.dScore || 0} : null;
      })
      .filter(x => x && !hasCard(d, x.add))
      .sort((a, b) => b.g - a.g)
      .filter(x => !seen.has(x.add) && seen.add(x.add))
  };
}
function openVs(add, cut, from) {
  const d = cur(),
    c = add && find(add);
  if (!d) return;
  if (c && offColor(d, c)) return openCard(add); // it says which commanders would allow it
  if (!(S.pick && c && S.pick.n === c.n)) S.pick = null; // the printing picked in the card window goes in with it
  S.modalCard = null;
  S.deckPop = null;
  S.vs = {id: d.id, add: c ? c.n : null, out: cut || null, q: '', cuts: null, from: from || ''};
  $('#modal').hidden = true; // a new window, not the last one changed
  vsDraw();
  $('#modal').hidden = false;
}
const vsOn = () => !!(S.vs && !$('#modal').hidden && $('#vsbox') && cur() && cur().id === S.vs.id);
function vsSet(add, cut) {
  Object.assign(S.vs, {add, out: cut || null, cuts: null});
  S.pick = null;
  vsDraw();
}
// Both decks side by side: the deck as it is and with the swap made, each {A, e, H, pw}
function vsMeasure(d, out, add) {
  const e = d.format === 'commander' && analyze(d).size >= 90 ? evalFor(d) : null,
    k = [vsSig(d), out || '', add, e ? e.exact : '', !!apexFor(d)].join('>');
  if (VS_MEMO.has(k)) return VS_MEMO.get(k);
  const u = deckCopy(d);
  delete u.plan;
  if (out) cutCard(u, out, 1);
  addCard(u, add, 1);
  const lc = n => !!(n && find(n) && tags(find(n)).land),
    mana = lc(out) !== lc(add) || (lc(add) && multiNeed(d) > 0), // the mana itself changes: new practice games (as barGainFn)
    st = !!(e && e.str),
    e2 = e ? evaluateDeck(u, {games: 300, apex: apexFor(d), sim: mana ? undefined : e.sim, str: st, strRef: st ? strengthRef(d) : undefined}) : null,
    P = e ? powerOf(d, e) : {},
    side = (x, ev) => {
      const A = analyze(x),
        H = deckHealth(x, A, ev).filter(h => h.k !== 'Legal' && !(d.ignoreH || []).includes(h.k));
      H.forEach(h => (h.lv = hpLevel(h, x, A, ev)));
      return {A, e: ev, H, V: validateDeck(x).filter(v => v.key !== 'wrong_deck_size')};
    },
    b = side(d, e),
    a = side(u, e2);
  b.pw = P.pw != null ? P.pw : null;
  // the same number every swap button shows
  const g = out && st ? powGain(d, out, add, 1) : b.pw != null ? P.pct(e2.exact) - b.pw : null;
  a.pw = b.pw != null && g != null ? Math.min(100, b.pw + g) : null;
  const m = {b, a, g, d, u, out, add};
  if (VS_MEMO.size > 120) VS_MEMO.clear();
  VS_MEMO.set(k, m);
  return m;
}
// What the swap changes, in words: [{s: 1 better, -1 worse, 0 neither, t}]
function vsEffects(m) {
  const {b, a, d, u, out, add} = m,
    F = [],
    say = (s, t) => F.push({s: Math.sign(s), t}),
    LV = ['bad', 'okay', 'good', 'great'],
    some = L => L.slice(0, 3).join(', ') + (L.length > 3 ? ' and more' : '');
  a.V.filter(x => !b.V.some(y => y.key === x.key && y.card === x.card)).forEach(x => say(-1, validMsg(x)));
  b.V.filter(x => !a.V.some(y => y.key === x.key && y.card === x.card)).forEach(x => say(1, 'Fixes a deck rule: ' + validMsg(x)));
  const w = out && S.vs && S.vs.cuts && S.vs.cuts.cuts0.find(x => norm(x.n) === norm(out));
  if (w && w.shortJob && w.why[0]) say(-1, out + ': ' + w.why[0].charAt(0).toLowerCase() + w.why[0].slice(1));
  a.H.forEach(x => {
    const y = b.H.find(z => z.k === x.k);
    if (!y || x.k === 'Commander' || (x.t === y.t && x.lv === y.lv)) return;
    const have = z => (z.have != null ? z.have : z.pc ? z.pc.have : null),
      want = x.want != null ? x.want : x.pc ? x.pc.want : null,
      by = LV.indexOf(x.lv) - LV.indexOf(y.lv),
      n = have(x) - have(y);
    // on the way to the target is better; past it only counts once Health says there is too much
    const s = by || (want == null ? (x.k === 'Win routes' ? a.e.finishers.length - b.e.finishers.length || a.e.combos.win.length - b.e.combos.win.length : 0) : Math.min(have(x), have(y)) < want ? n : y.side === 'over' || x.side === 'over' ? -n : 0);
    if (x.k === 'Mana') return say(s, 'Stuck without a color: ' + Math.round(100 * b.e.sim.colourStuck) + '% → ' + Math.round(100 * a.e.sim.colourStuck) + '% of practice games');
    say(s, hpName(x.k) + ': ' + y.t + ' → ' + x.t + (by && x.lv && y.lv ? ' (' + HP_LV[y.lv].toLowerCase() + ' → ' + HP_LV[x.lv].toLowerCase() + ')' : ''));
  });
  const cr = A => A.creatures ?? A.types.Creature ?? 0; // no target for it, so only the number (engine/library.js analyze)
  if (cr(a.A) !== cr(b.A)) say(0, 'Creatures: ' + cr(b.A) + ' → ' + cr(a.A));
  if (a.e) {
    a.e.needs.forEach(x => {
      const y = b.e.needs.find(z => z.key === x.key),
        f = v => (x.share ? Math.round(v * 100) + '%' : v);
      if (y && f(y.have) !== f(x.have) && Math.min(y.have, x.have) < x.min) say(x.have - y.have, 'Commander wants ' + f(x.min) + '+ ' + x.label + ': ' + f(y.have) + ' → ' + f(x.have));
    });
    const key = x => x.names.map(norm).sort().join('|'),
      had = new Set(b.e.combos.all.map(key)),
      has = new Set(a.e.combos.all.map(key)),
      up = a.e.combos.all.filter(x => !had.has(key(x))),
      gone = b.e.combos.all.filter(x => !has.has(key(x)));
    if (up.length) say(1, 'Completes ' + (up.length === 1 ? 'a combo' : up.length + ' combos, one of them') + ': ' + up[0].names.join(' + '));
    if (gone.length) say(-1, 'Breaks ' + (gone.length === 1 ? 'a combo' : gone.length + ' combos, one of them') + ': ' + gone[0].names.join(' + '));
  }
  const W = (x, n) => worksWith(x, find(n), 99).map(z => z.n),
    w1 = W(u, add),
    w0 = out ? W(d, out) : [];
  if (w1.length) say(1, add + ' works with ' + w1.length + ' card' + (w1.length === 1 ? '' : 's') + ' here: ' + some(w1));
  if (w0.length) say(-1, 'You lose ' + out + ', which works with ' + w0.length + ' card' + (w0.length === 1 ? '' : 's') + ' here: ' + some(w0));
  return F.sort((x, y) => (y.s !== 0) - (x.s !== 0) || y.s - x.s);
}
const VS_PART = {synergy: 'Synergy', balance: 'Balance', quality: 'Card quality', routes: 'Win routes', mana: 'Mana and curve'};
function vsResHtml(d, think) {
  const V = S.vs,
    c = find(V.add);
  if (!c) return '<p class="note">' + (think ? 'Thinking… finding the best card for this deck' : 'Pick a card to add, then a card from your deck to compare it with.') + '</p>';
  const A = analyze(d),
    open = A.T.size - A.size,
    o = V.out && find(V.out);
  const pic = (x, lab, cls) =>
    '<figure class="' + cls + '"><figcaption>' + lab + '</figcaption>' + (x && x.id ? '<img alt="' + esc(x.n) + '" src="' + imgUrl('normal', lab === 'Put in' && S.pick && S.pick.n === x.n ? S.pick.id : pidOf(x, entryOf(d, x.n))) + '">' : '') + '<b>' + esc(x ? x.n : 'An open slot') + '</b></figure>';
  const pics = '<div class="vs-pics">' + pic(o, 'Take out', 'out') + '<span class="arrow" aria-hidden="true">→</span>' + pic(c, 'Put in', 'in') + '</div>';
  if (think || (!V.out && open <= 0))
    return (think ? '<p class="note think" role="status" style="margin:0">Thinking… ' + (tags(c).land ? 'playing practice games with this land in the deck' : 'scoring the deck with this swap made') + '</p>' : '<p class="note" style="margin:0">Pick a card from your deck to compare.</p>') + pics;
  let m = null;
  try {
    m = vsMeasure(d, V.out, c.n);
  } catch (err) {}
  if (!m) return '<p class="note">This swap could not be measured.</p>' + pics;
  const {b, a, g} = m,
    num = v => (Math.round(v * 10) / 10).toFixed(1),
    tone = g == null || Math.abs(g) < 0.05 ? '' : g > 0 ? ' good' : ' bad',
    part = (e, k) => (k === 'quality' && e.qShow ? e.qShow.pct : Math.round(e.parts[k])),
    delta = n => '<em class="' + (n > 0 ? 'good' : n < 0 ? 'bad' : '') + '">' + (n ? (n > 0 ? '+' : '−') + Math.abs(n) : 'same') + '</em>';
  const head =
    '<div class="vs-score' + tone + '"><span class="lab">' + (b.pw != null ? 'Deck power' : 'Deck score') + '</span>' +
    (b.pw != null || b.e
      ? '<b id="vs-ba">' + (b.pw != null ? num(b.pw) + ' → ' + num(a.pw) : num(b.e.exact) + ' → ' + num(a.e.exact)) + '</b>' + (g != null && b.pw != null ? strChip(g) : dsChip(a.e.exact - b.e.exact))
      : '<span class="note">Scores need a Commander deck with 90 cards or more.</span>') +
    '<small>' + (V.out ? esc(V.out) + ' out, ' : '') + esc(c.n) + ' in</small>' +
    '</div>';
  const acts =
    '<div class="row">' +
    (V.out
      ? '<button class="btn pri" data-act="want" data-n="' + esc(c.n) + '" data-v="' + esc(V.out) + '">Swap in</button>'
      : '<button class="btn pri" data-act="add-to-deck" data-n="' + esc(c.n) + '">Add to the open slot</button>') +
    upBuyBtn(d, c.n) + '</div>';
  const F = vsEffects(m),
    li = F.map(x => '<li class="' + (x.s > 0 ? 'pro' : x.s < 0 ? 'con' : '') + '"><i>' + (x.s > 0 ? '+' : x.s < 0 ? '–' : '·') + '</i>' + esc(x.t) + '</li>').join('');
  return (
    head + acts + pics +
    '<div class="tip"><b>What changes</b><ul id="vs-fx">' + (li || '<li><i>·</i>Nothing Health checks changes.</li>') + '</ul></div>' +
    (b.e
      ? '<div class="grp"><span class="lab">Scores before and after</span><div class="vs-parts">' +
        Object.keys(VS_PART).map(k => { const x = part(b.e, k), y = part(a.e, k); return '<span>' + VS_PART[k] + '</span><b>' + x + ' → ' + y + '</b>' + delta(y - x); }).join('') +
        '</div></div>'
      : '')
  );
}
// The deck list: the cards it can best spare first, then every card by type; each shows the swap's change in power once measured
function vsListHtml(d) {
  const V = S.vs,
    c = find(V.add),
    lq = V.q.toLowerCase().trim(),
    st = strengthOn(d) && d.format === 'commander' && V.cuts && V.cuts.e,
    G = st && c ? upGainFn(d) : null,
    M = G && G.ctx && G.ctx.memo,
    hit = (e, k) => !lq || e.n.toLowerCase().includes(lq) || printedName(d, e, k).toLowerCase().includes(lq) || (k && (k.t || '').toLowerCase().includes(lq)),
    row = (e, k) => {
      // only what is measured already: the list never stops to work one out
      const x = V.cuts && !M ? V.cuts.cuts0.find(z => z.n === e.n) : null, // no card strength: the change in deck score
        v = M && c ? M.get(e.n + '>' + c.n + '>1') : x ? x.dScore : null,
        on = V.out && norm(V.out) === norm(e.n);
      return (
        '<button class="vsrow' + (on ? ' on' : '') + '" data-act="vs-out" data-n="' + esc(e.n) + '" aria-pressed="' + !!on + '"' + (e.l ? ' disabled title="Locked in this deck"' : '') + '>' +
        (k ? '<img alt="" loading="lazy" src="' + artFor(k, e) + '">' : '<span></span>') +
        '<span>' + (e.q > 1 ? e.q + '× ' : '') + esc(printedName(d, e, k) || e.n) + '</span>' +
        (e.l ? '<em>Locked</em>' : v != null ? '<em class="' + (v >= 0.05 ? 'good' : v <= -0.05 ? 'bad' : '') + '">' + (Math.abs(v) < 0.05 ? 'same' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1)) + '</em>' : '<em></em>') +
        '</button>'
      );
    };
  const E = d.cards.map(e => [e, find(e.n)]).filter(([e, k]) => hit(e, k)),
    by = {};
  E.forEach(([e, k]) => {
    const t = k ? frontType(k) : '',
      g = !k ? 'Other' : /\bLand\b/.test(t) ? 'Land' : (GROUPS.find(x => new RegExp(x[0]).test(t)) || ['Artifact'])[0];
    (by[g] = by[g] || []).push([e, k]);
  });
  const best = !lq && V.cuts ? V.cuts.cuts.map(x => E.find(([e]) => norm(e.n) === norm(x.n))).filter(Boolean) : [],
    sec = (lab, L) => '<div class="gh"><span>' + lab + '</span></div>' + L.map(x => row(x[0], x[1])).join('');
  return (
    (best.length ? sec('Best to take out', best) : '') +
    GROUPS.concat([['Other', 'Not in the card data']])
      .filter(([k]) => by[k])
      .map(([k, l]) => sec(l, by[k].sort((x, y) => x[0].n.localeCompare(y[0].n))))
      .join('') +
    (E.length ? '' : '<p class="note">No card in this deck matches “' + esc(V.q) + '”.</p>')
  );
}
// Draws the window; what takes time (the cuts, the swap's scores) is worked out a moment later, so it opens at once
function vsDraw() {
  const d = cur(),
    V = S.vs;
  if (!d || !V) return;
  const R = vsRecs(d);
  let i = R.L.findIndex(x => V.add && norm(x.add) === norm(V.add));
  if (!V.add && R.L.length) {
    V.add = R.L[0].add;
    V.out = R.L[0].cut;
    i = 0;
  }
  const c = find(V.add),
    k = c && vsSig(d) + '>' + c.n,
    ready = !c || (V.cuts && V.cutsK === k),
    // the builds the deck is measured against may still be on their way from the background core
    hold = d.format === 'commander' && analyze(d).size >= 90 && DBINFO.complete && !evalFor(d, true);
  if (!ready) V.cuts = null;
  const think = !!(c ? !ready || hold || V.busy : R.wait);
  setModal(
    '<div class="panel vspanel" role="dialog" aria-label="Compare swaps"><div class="ph"><h2>Compare swaps</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
      '<div class="vs" id="vsbox"><div class="vs-l">' +
      '<div class="vs-add"><span class="lab">' + (i >= 0 ? 'Suggested card ' + (i + 1) + ' of ' + R.L.length : 'Card to add') + '</span>' +
      (c
        ? '<div class="vs-c"><img alt="" src="' + artFor(c) + '"><div><b>' + esc(c.n) + '</b><small>' + esc(c.t) + '</small><span>' + money(c) + ' ' + ownChip(c.n, d) + '</span></div></div>'
        : '<p class="note" style="margin:0">' + (R.wait ? funLine() : 'No suggestions for this deck right now. Search for a card below.') + '</p>') +
      (R.L.length
        ? '<div class="row"><button class="btn sm" data-act="vs-go" data-v="-1"' + (i > 0 ? '' : ' disabled') + '>‹ Previous</button><button class="btn sm" data-act="vs-go" data-v="1"' + (i + 1 < R.L.length ? '' : ' disabled') + '>' + (i < 0 ? 'See suggestions' : 'Next suggestion') + ' ›</button></div>'
        : '') +
      '<div class="dd"><input type="search" id="vs-add" placeholder="Or search for another card" aria-label="Search for a card to add" autocomplete="off"><div class="ddl" id="vs-addres" hidden></div></div></div>' +
      '<div class="vs-deck"><label class="lab" for="vs-q">Compare with a card in your deck</label><input type="search" id="vs-q" placeholder="Find a card in this deck" autocomplete="off" value="' + esc(V.q) + '">' +
      '<div class="scroll vs-list" id="vs-list">' + vsListHtml(d) + '</div></div></div>' +
      '<div class="vs-r" id="vs-res" aria-live="polite">' + vsResHtml(d, think) + '</div></div></div>'
  );
  clearTimeout(vsDraw.t);
  const late = !think && d.format === 'commander' && !apexFor(d) && apexFor.busy; // the Apex build is still being made: power comes with it
  if (!think && !late) return;
  vsDraw.t = setTimeout(
    () => {
      if (!vsOn() || S.vs !== V) return;
      if (think && c && !hold) {
        if (!ready) {
          S.rowCut = null;
          try {
            V.cuts = cutsFor(d, c, analyze(d));
          } catch (err) {
            V.cuts = {cuts: [], cuts0: []};
          }
          V.cutsK = k;
          if (!V.out && analyze(d).T.size - analyze(d).size <= 0 && V.cuts.cuts[0]) V.out = V.cuts.cuts[0].n;
        }
        if (V.out || analyze(d).T.size > analyze(d).size)
          try {
            vsMeasure(d, V.out, c.n);
          } catch (err) {}
        V.busy = false;
      }
      vsDraw();
    },
    think && c && !hold ? 40 : 600
  );
}
// Any deck the card could go in, for the top bar's Card Search (no deck is open there)
function vsDecksHtml(c) {
  if (S.view !== 'search') return '';
  const L = S.profile.decks.filter(d => d.cards.length && !hasCard(d, c.n) && !offColor(d, c) && legalIn(c, d.format));
  return L.length
    ? '<div class="grp"><label class="lab" for="vs-deck">Compare with a card in your deck</label><select id="vs-deck" data-act="vs-deck"><option value="">Choose a deck…</option>' +
        L.map(d => '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>').join('') + '</select></div>'
    : '';
}
const vsBtn = (n, cut, lab) => '<button class="btn sm" data-act="vs-open" data-n="' + esc(n) + '"' + (cut ? ' data-cut="' + esc(cut) + '"' : '') + '>' + (lab || 'Compare') + '</button>';
function vsAct(act, v, n, cut) {
  const d = cur();
  if (act === 'vs-open') return openVs(n, cut);
  if (act === 'vs-deck') {
    const add = S.modalCard;
    if (!v || !S.profile.decks.some(x => x.id === v)) return;
    S.deckId = v;
    S.view = 'decks';
    S.open = true;
    S.tab = 'up';
    render(); // the deck's own play data loads with its page
    return openVs(add, null, 'search');
  }
  if (!S.vs || !d) return;
  if (act === 'vs-go') {
    const L = vsRecs(d).L,
      i = L.findIndex(x => norm(x.add) === norm(S.vs.add || '')),
      x = L[Math.max(0, Math.min(L.length - 1, i + +v))];
    if (x) vsSet(x.add, x.cut);
  } else if (act === 'vs-add') {
    if (hasCard(d, n) && (entryOf(d, n) || {q: 1}).q >= copyLimit(d, find(n))) return toast(n + ' is already in this deck.');
    if (offColor(d, find(n))) return openCard(n);
    vsSet(n, null);
  } else if (act === 'vs-out') {
    S.vs.out = n;
    S.vs.busy = true;
    vsDraw();
    const r = $('#vs-res'),
      y = r && r.getBoundingClientRect();
    if (y && (y.top > innerHeight - 90 || y.bottom < 60)) r.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
}
// closed without a swap: back to the card search it was opened from
function vsClosed() {
  const V = S.vs;
  S.vs = null;
  if (!V || V.from !== 'search') return;
  S.view = 'search';
  S.open = false;
  render();
}
function vsInput(t) {
  if (t.id === 'vs-q' && S.vs && cur()) {
    S.vs.q = t.value;
    patchHtml($('#vs-list'), vsListHtml(cur()));
    return true;
  }
  if (t.id !== 'vs-add' || !cur()) return false;
  dropdown(t, $('#vs-addres'), {fmt: cur().format}, 'vs-add');
  return true;
}
// The Decklist tab's search also finds cards that are not in the deck yet (owner, 2 Jan: "When searching the deck list you should be
// able to find cards and add them just like the upgrades tab. If the card is already in the deck it should filter it down to that card")
function listExact(d, q) {
  const k = norm(String(q || '').trim());
  return k ? d.cards.find(e => norm(e.n) === k || norm(printedName(d, e, find(e.n))) === k) || null : null;
}
function listAddHtml(d, q) {
  q = String(q || '').trim();
  if (q.length < 2 || listExact(d, q)) return '';
  const r = searchCards(q, {fmt: d.format, within: d.format === 'standard' && ctxOf(d).ident.length ? ctxOf(d).ident : null}, 60),
    L = r.cards.filter(c => !hasCard(d, c.n)).slice(0, 8);
  return L.length
    ? '<div id="list-add"><div class="gh"><span>Not in this deck · tap to add</span></div>' +
        L.map(
          c =>
            '<button class="dl" data-act="pick-add" data-n="' + esc(c.n) + '"><img alt="" src="' + artFor(c) + '"><span class="q">+</span><span class="nm">' +
            (r.alt && r.alt.get(c._k) ? esc(r.alt.get(c._k)) + ' <small class="aka">(' + esc(c.n) + ')</small>' : esc(c.n)) +
            '</span><span class="cost">' + pips(c.m) + '</span><span class="lk"></span><span class="pr">' + money(c) + '</span></button>'
        ).join('') + '</div>'
    : '';
}
