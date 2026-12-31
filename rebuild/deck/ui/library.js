// ---------- library: the cards the player owns ----------
function lib() {
  const P = S.profile;
  if (!P.library || typeof P.library !== 'object') P.library = {};
  return P.library;
}
// The owned cards a deck can use: at least one copy is its own or in no deck (owner, 31 Dec; ui/collection.js colHold). A card whose
// copies are all in other decks is not in it, so it is priced and shown as a card to buy. d: the deck (left out: the open one; null
// or a new deck: only copies no deck uses).
function ownSet(d) {
  return colOwnSet(d === undefined ? cur() : d).s;
}
function libAdd(name, q) {
  const c = find(name),
    n = c ? c.n : String(name || '').trim();
  if (!n || isBasic(n)) return 0;
  const L = lib(),
    k = Object.keys(L).find(x => norm(x) === norm(n)) || n;
  if (q > 0 && S.profile.notOwned) delete S.profile.notOwned[keyOf(n)]; // "I don't own this card" (ui/collection.js)
  L[k] = Math.max(0, (L[k] || 0) + q);
  if (!L[k]) {
    delete L[k];
    delete libPrints()[k];
    libUncount(k);
    if (typeof ownForget === 'function') ownForget(k); // recorded printings (ui/collection.js)
  }
  S.libV = (S.libV || 0) + 1;
  return 1;
}
function libCount() {
  return Object.keys(lib()).length;
}
async function ensureSets() {
  if (S.setList || ensureSets.busy) return;
  ensureSets.busy = true;
  try {
    const j = await (await sfetch('https://api.scryfall.com/sets')).json(),
      today = new Date().toISOString().slice(0, 10);
    S.setList = (j.data || [])
      .filter(
        s =>
          !s.digital &&
          s.card_count &&
          s.released_at &&
          s.released_at <= today &&
          !/^(token|memorabilia|minigame|vanguard)$/.test(s.set_type)
      )
      .map(s => ({code: s.code, name: s.name, yr: s.released_at.slice(0, 4), n: s.card_count}));
    const st = $('#lib-set');
    if (st) st.placeholder = 'Set name or code, e.g. Bloomburrow';
  } catch (err) {
    S.setList = null;
    S.setErr = true;
    const st = $('#lib-set');
    if (st) st.placeholder = 'Set list unavailable · type a set code, e.g. blb';
  }
  ensureSets.busy = false;
}
function setDrop(input, box) {
  const q = input.value.trim().toLowerCase();
  if (q.length < 2 || !S.setList) {
    box.hidden = true;
    return;
  }
  const hit = S.setList
    .filter(s => s.code === q)
    .concat(
      S.setList.filter(s => s.code !== q && s.name.toLowerCase().startsWith(q)),
      S.setList.filter(s => s.code !== q && !s.name.toLowerCase().startsWith(q) && s.name.toLowerCase().includes(q))
    )
    .slice(0, 8);
  box.innerHTML =
    hit
      .map(
        s =>
          '<button style="grid-template-columns:1fr auto" data-act="lib-set-pick" data-v="' +
          esc(s.name + ' (' + s.code.toUpperCase() + ')') +
          '"><span>' +
          esc(s.name) +
          '<small>' +
          s.yr +
          ' · ' +
          s.n +
          ' cards</small></span><span class="chip">' +
          esc(s.code.toUpperCase()) +
          '</span></button>'
      )
      .join('') || '<p class="note" style="margin:8px">No set matches that.</p>';
  box.hidden = false;
}
// A set from what the player typed: "Name (CODE)", a code, or a name.
function resolveSet(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const m = /\(([A-Za-z0-9]{2,6})\)\s*$/.exec(t),
    list = S.setList || [];
  return m
    ? list.find(x => x.code === m[1].toLowerCase()) || {code: m[1].toLowerCase(), name: m[1].toUpperCase()}
    : list.find(x => x.code === t.toLowerCase()) ||
        list.find(x => x.name.toLowerCase() === t.toLowerCase()) ||
        list.find(x => x.name.toLowerCase().includes(t.toLowerCase())) ||
        (/^[A-Za-z0-9]{2,6}$/.test(t) ? {code: t.toLowerCase(), name: t.toUpperCase()} : null);
}
const setName = code => ((S.setList || []).find(x => x.code === code) || {name: code.toUpperCase()}).name;
// Card sets as a build filter: every card printed in each chosen set, read from Scryfall once and kept in this browser.
async function loadSetCards(codes) {
  const miss = (codes || []).filter(c => !SETCARDS.has(c));
  if (!miss.length) return true;
  let ok = true;
  for (const code of miss) {
    const cached = lsGet('dc.setcards.' + code);
    if (cached && cached.length) {
      SETCARDS.set(code, new Set(cached));
      continue;
    }
    const names = new Set();
    try {
      await scry('e:' + code, '', 20, o => {
        names.add(norm(o.name));
        (o.card_faces || []).length && names.add(norm(String(o.name).split(' // ')[0]));
      });
    } catch (e) {
      ok = false;
      continue;
    }
    SETCARDS.set(code, names);
    lsSet('dc.setcards.' + code, [...names]);
  }
  return ok;
}
// A set list that could not be read is not asked for again until the browser comes back online or the set is added again.
const SETFAIL = new Set();
addEventListener('online', () => {
  if (SETFAIL.size) {
    SETFAIL.clear();
    render();
  }
});
function ensureSetCards(d) {
  if (!d || !(d.sets || []).length || ensureSetCards.busy) return;
  const miss = d.sets.filter(c => !SETCARDS.has(c) && !SETFAIL.has(c));
  if (!miss.length) return;
  ensureSetCards.busy = true;
  loadSetCards(miss).then(ok => {
    ensureSetCards.busy = false;
    miss.forEach(c => {
      if (!SETCARDS.has(c)) SETFAIL.add(c);
    });
    if (!ok) toast('Some set lists could not be read from Scryfall; those sets match only by each card’s shown printing.');
    render();
  });
}
// The deck's card sets after it is built (its Build panel and the upgrade questions): chosen sets as chips, and every other set
// in a drop-down grouped by year, newest first, with no cap on how many (owner, 13 Dec: "Once the deck is generated, the set
// selection should happen from a drop-down and we should not cap how many sets can be added"). Build a Deck has the same drop-down
// (owner, 27 Dec: "This years are taking too much space. Just use a sets drop down"), with the universes (Marvel, Middle-earth ...)
// first in it when unis is given. Acts: <pre>-rm (a set), <pre>-urm (a universe), <pre>-must; picks: the <pre>-add change in events.js.
function setOptionsHtml(skip) {
  const by = new Map();
  (S.setList || []).forEach(x => {
    if (skip.includes(x.code)) return;
    if (!by.has(x.yr)) by.set(x.yr, []);
    by.get(x.yr).push(x);
  });
  return [...by.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map(yr => '<optgroup label="' + esc(yr) + '">' + by.get(yr).map(x => '<option value="' + esc(x.name + ' (' + x.code.toUpperCase() + ')') + '">' + esc(x.name) + '</option>').join('') + '</optgroup>')
    .join('');
}
function uniOptionsHtml(skip) {
  const U = (typeof archUniList === 'function' ? archUniList() : []).filter(u => !skip.includes(u.id));
  return U.length ? '<optgroup label="Universes">' + U.map(u => '<option value="uni:' + esc(u.id) + '">' + esc(u.label) + '</option>').join('') + '</optgroup>' : '';
}
function setFilterHtml(sets, must, actPre, dis, unis) {
  if (!S.setList && !S.setErr && !setFilterHtml.wait)
    setFilterHtml.wait = Promise.resolve(ensureSets()).then(() => {
      setFilterHtml.wait = null;
      if (S.setList) $('#modal').hidden ? render() : actPre === 'gset' ? openGenerate() : render();
    });
  return (
    '<div class="row">' +
    sets
      .map(
        (c, i) =>
          '<button class="chip gold" data-act="' +
          actPre +
          '-rm" data-v="' +
          i +
          '"' +
          (dis || '') +
          '>' +
          esc(setName(c)) +
          ' ×</button>'
      )
      .join('') +
    (unis || []).map((u, i) => '<button class="chip gold" data-act="' + actPre + '-urm" data-v="' + i + '">' + esc(archUniLabel(u)) + ' ×</button>').join('') +
    (dis
      ? ''
      : S.setList
        ? '<select id="' +
          actPre +
          '-add" aria-label="Add a card set" style="flex:1 1 ' +
          (unis ? '100%' : '160px') +
          ';min-width:0;width:auto"><option value="">+ Add a card set' + (unis ? ' or universe' : '') + '…</option>' +
          (unis ? uniOptionsHtml(unis) : '') +
          setOptionsHtml(sets) +
          '</select>'
        : '<input type="search" id="' +
          actPre +
          '-add" placeholder="' +
          (S.setErr ? 'Set list unavailable · type a set code' : 'Loading the set list…') +
          '" autocomplete="off" style="flex:1 1 130px;min-width:0;width:auto">') +
    (sets.length || (unis || []).length
      ? '<button class="btn sm' +
        (must ? ' pri' : '') +
        '" data-act="' +
        actPre +
        '-must"' +
        (dis || '') +
        ' title="Switch between a preference and a rule">' +
        (must ? ((unis || []).length ? 'Only these' : 'Only these sets') : 'Preferred') +
        '</button>'
      : '') +
    '</div>'
  );
}
async function libAddSet(text) {
  const t = String(text || '').trim();
  if (!t) return;
  const m = /\(([A-Za-z0-9]{2,6})\)\s*$/.exec(t),
    list = S.setList || [];
  const s = m
    ? list.find(x => x.code === m[1].toLowerCase()) || {code: m[1].toLowerCase(), name: m[1].toUpperCase()}
    : list.find(x => x.code === t.toLowerCase()) ||
      list.find(x => x.name.toLowerCase() === t.toLowerCase()) ||
      list.find(x => x.name.toLowerCase().includes(t.toLowerCase())) ||
      (/^[A-Za-z0-9]{2,6}$/.test(t) ? {code: t.toLowerCase(), name: t.toUpperCase()} : null);
  if (!s) {
    toast('No set matches “' + t + '”.');
    return;
  }
  if (S.libBusy) return;
  S.libBusy = s.name;
  render();
  const names = new Set(),
    at = new Map();
  try {
    await scry('e:' + s.code, '', 12, o => {
      names.add(o.name);
      if (!at.has(o.name) && o.collector_number) at.set(o.name, o.collector_number);
    });
  } catch (err) {
    S.libBusy = '';
    render();
    toast('Could not load ' + s.name + ' from Scryfall. Try again.');
    return;
  }
  let k = 0;
  names.forEach(n => {
    const c = find(n);
    if (!lib()[c ? c.n : n] && libAdd(n, 1)) {
      k++;
      if (typeof ownNote === 'function' && at.has(n)) ownNote(n, s.code, at.get(n), 1); // the set's printing (ui/collection.js)
    }
  });
  S.libBusy = '';
  touch();
  render();
  toast(
    names.size
      ? 'Added ' +
          k +
          ' new card' +
          (k === 1 ? '' : 's') +
          ' from ' +
          s.name +
          ' (' +
          (names.size - k) +
          ' already owned or basic lands).'
      : 'No cards found for ' + s.name + '.'
  );
}
function libAddList(cards, cmd) {
  let k = 0;
  if (cmd) k += libAdd(cmd, 1);
  cards.forEach(x => {
    k += libAdd(x.n, x.q || 1);
    if (x.psc && x.pcn) libNotePrint(x.n, x.psc, x.pcn);
    if (x.psc && x.pcn && typeof ownNote === 'function') ownNote(x.n, x.psc, x.pcn, x.q || 1); // "(SET) 123" line: those copies' printing
  });
  return k;
}
// The printing of each owned card, when it is known (owner, 7 Nov): a library list with "(SET) 123" lines, or a deck added
// with its printings. pinPrints shows that printing for a deck card with no printing of its own and no printed name.
function libPrints() {
  const P = S.profile;
  if (!P.libPrint || typeof P.libPrint !== 'object') P.libPrint = {};
  return P.libPrint;
}
function libNotePrint(name, psc, pcn) {
  const c = find(name),
    n = c ? c.n : String(name || '').trim(),
    k = Object.keys(lib()).find(x => norm(x) === norm(n));
  if (k && !libPrints()[k]) libPrints()[k] = {psc: String(psc).toLowerCase(), pcn: String(pcn)};
}
function libPrintOf(name) {
  const c = find(name),
    n = c ? c.n : name,
    k = Object.keys(libPrints()).find(x => norm(x) === norm(n));
  return k ? libPrints()[k] : null;
}
function libRows(q) {
  const L = lib(),
    f = norm(q || ''),
    d = cur(),
    inDeck = new Set(d ? d.cards.map(x => norm(x.n)).concat(norm(d.commander || '')) : []);
  const names = Object.keys(L)
    .filter(n => !f || norm(n).includes(f))
    .sort((a, b) => a.localeCompare(b));
  if (!names.length)
    return (
      '<p class="note" style="margin:0">' +
      (Object.keys(L).length
        ? 'No owned card matches that search.'
        : 'Your collection is empty. Add the cards you own above: single cards, a whole deck, or a whole set.') +
      '</p>'
    );
  return (
    names
      .slice(0, 150)
      .map(n => {
        const c = find(n);
        return (
          '<div class="dl libr"><button class="nm" data-act="card" data-n="' +
          esc(n) +
          '">' +
          esc(n) +
          (inDeck.has(norm(n)) ? ' <span class="chip">In this deck</span>' : '') +
          (typeof colRowChips === 'function' ? colRowChips(n) + colPrintNote(n) : '') + // copies across decks, printings (ui/collection.js)
          (c ? '' : ' <span class="chip warn">Not in card data</span>') +
          '</button><span class="pr">' +
          money(c) +
          '</span><span class="qty"><button class="ico" data-act="lib-dec" data-n="' +
          esc(n) +
          '" aria-label="Own one fewer">−</button><b>' +
          L[n] +
          '</b><button class="ico" data-act="lib-inc" data-n="' +
          esc(n) +
          '" aria-label="Own one more">+</button></span></div>'
        );
      })
      .join('') +
    (names.length > 150
      ? '<p class="note" style="margin:6px 0 0">Showing 150 of ' +
        names.length.toLocaleString() +
        '. Search to narrow the list.</p>'
      : '')
  );
}
// Collection value and stats: what the cards you own are worth (card-data prices, so estimates), by colour and type, the
// most valuable ones, and how many of them are in your decks.
function libStats() {
  const L = lib(),
    inDecks = new Set(
      S.profile.decks.flatMap(x =>
        x.cards.map(e => norm(e.n)).concat(x.commander ? [norm(x.commander)] : [], x.partner ? [norm(x.partner)] : [])
      )
    );
  const out = {total: 0, copies: 0, cards: 0, unpriced: 0, col: {}, type: {}, top: [], used: 0, usedVal: 0};
  const COL = {W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green'},
    add = (o, k, v, q) => {
      const x = o[k] || (o[k] = {v: 0, n: 0});
      x.v += v;
      x.n += q;
    };
  for (const [n, q] of Object.entries(L)) {
    const c = find(n);
    out.cards++;
    out.copies += q;
    if (!c || c.p == null) {
      out.unpriced++;
      continue;
    }
    const v = c.p * q;
    out.total += v;
    add(out.col, c.ci.length > 1 ? 'Multicolor' : c.ci.length ? COL[c.ci[0]] : 'Colorless', v, q);
    add(out.type, mainType(c), v, q);
    out.top.push({n: c.n, p: c.p, q});
    if (inDecks.has(c._n)) {
      out.used++;
      out.usedVal += v;
    }
  }
  out.top.sort((a, b) => b.p - a.p);
  out.top = out.top.slice(0, 10);
  return out;
}
function libStatsHtml() {
  if (!libCount()) return '';
  const st = libStats(),
    $$ = v => '$' + v.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const bars = o =>
    Object.entries(o)
      .sort((a, b) => b[1].v - a[1].v)
      .map(
        ([k, x]) =>
          '<dt>' + esc(k) + '</dt><dd>' + $$(x.v) + ' · ' + x.n.toLocaleString() + ' card' + (x.n === 1 ? '' : 's') + '</dd>'
      )
      .join('');
  return (
    '<details class="grp libstats" id="libstats"' +
    (S.libStatsOpen ? ' open' : '') +
    '><summary class="lab">Collection value · ' +
    $$(st.total) +
    '</summary>' +
    '<p class="note" style="margin:0">' +
    st.copies.toLocaleString() +
    ' copies of ' +
    st.cards.toLocaleString() +
    ' cards. Prices are estimates from the card data' +
    (priceStamp() ? ', ' + esc(priceStamp()) : DBINFO.when ? ' (' + esc(String(DBINFO.when)) + ')' : '') +
    (st.unpriced
      ? '; ' + st.unpriced + ' card' + (st.unpriced === 1 ? ' has' : 's have') + ' no price and are not counted'
      : '') +
    '. ' +
    st.used.toLocaleString() +
    ' of your cards are in your decks (' +
    $$(st.usedVal) +
    ').</p>' +
    '<div class="row" style="align-items:flex-start;gap:18px"><div style="flex:1 1 200px"><span class="lab">By color</span><dl class="kv">' +
    bars(st.col) +
    '</dl></div><div style="flex:1 1 200px"><span class="lab">By type</span><dl class="kv">' +
    bars(st.type) +
    '</dl></div></div>' +
    (st.top.length
      ? '<span class="lab">Most valuable</span><div class="allrows">' +
        st.top
          .map(
            x =>
              '<div class="dl libr"><button class="nm" data-act="card" data-n="' +
              esc(x.n) +
              '">' +
              esc(x.n) +
              '</button><span>' +
              (x.q > 1 ? x.q + '× ' : '') +
              '</span><span>$' +
              x.p.toFixed(2) +
              '</span></div>'
          )
          .join('') +
        '</div>'
      : '') +
    '</details>'
  );
}
// ---------- Buy list and Library pages (top navigation) ----------
// Every buy list in one place: one group per deck plus Other (cards for no deck). Each group keeps its own quantities; the export
// adds up the chosen groups into a plain decklist, one "N Card Name" line per card, by the card's own name.
function buyGroups() {
  const G = S.profile.decks.filter(d => (d.want || []).length).map(d => ({id: d.id, name: d.name, deck: d, list: d.want}));
  if (myWant().length) G.push({id: 'other', name: 'Other (not for a deck)', list: myWant()});
  return G;
}
function buyChosenDecks() {
  const sel = buySel();
  return buyGroups()
    .filter(g => g.deck && sel.has(g.id))
    .map(g => g.deck);
}
function buySel() {
  if (!S.buySel) S.buySel = new Set(buyGroups().map(g => g.id));
  return S.buySel;
}
function buyAllText() {
  const sel = buySel(),
    m = new Map();
  buyGroups()
    .filter(g => sel.has(g.id))
    .forEach(g =>
      g.list.forEach(x => {
        const c = find(x.n),
          k = keyOf(x.n),
          o = m.get(k);
        if (o) o.q += x.q || 1;
        else m.set(k, {n: c ? c.n : x.n, q: x.q || 1});
      })
    );
  return [...m.values()]
    .sort((a, b) => a.n.localeCompare(b.n))
    .map(x => x.q + ' ' + x.n)
    .join('\n');
}
function viewBuy() {
  const G = buyGroups(),
    sel = buySel(),
    price = L =>
      L.reduce((a, x) => {
        const c = find(x.n),
          p = entryPrice(x, c);
        return a + (p != null ? p * (x.q || 1) : 0);
      }, 0),
    est = DBINFO.source === 'starter' ? '~' : '';
  const row = x => {
    const c = find(x.n);
    return (
      '<button class="dl" data-act="card" data-n="' +
      esc(c ? c.n : x.n) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c) + '">' : '<span></span>') +
      '<span class="q">' +
      (x.q || 1) +
      '×</span><span class="nm">' +
      esc(c ? c.n : x.n) +
      (x.ps ? ' <span class="pnm" title="The printing you chose">' + esc(x.ps) + '</span>' : '') +
      (typeof pwChip === 'function' ? ' ' + pwChip(x) : '') + // price change since added (ui/pricewatch.js)
      (typeof colBuyChips === 'function' ? ' ' + colBuyChips(x, row.gid) : '') + // owned / on another list (ui/collection.js)
      '</span><span class="cost">' +
      (c ? pips(c.m) : '') +
      '</span><span class="lk"></span><span class="pr">' +
      rowPrice(x, c) +
      '</span></button>'
    );
  };
  const n = G.filter(g => sel.has(g.id)).reduce((a, g) => a + g.list.reduce((b, x) => b + (x.q || 1), 0), 0);
  return (
    '<section class="panel"><div class="ph"><h2>Buy List</h2><small>' +
    G.length +
    ' list' +
    (G.length === 1 ? '' : 's') +
    '</small></div>' +
    (!G.length
      ? '<p class="note" style="margin:0">Nothing to buy yet. Add cards from a deck’s Upgrades, its decklist (Add all to buy list) or Card search.</p>'
      : '<div class="row"><button class="btn sm" data-act="buy-all">Choose all</button><button class="btn sm" data-act="buy-none">Choose none</button><span class="note" style="flex:1">' +
        n +
        ' card' +
        (n === 1 ? '' : 's') +
        ' chosen (decks kept built at the same time)</span><button class="btn sm" data-act="buy-copy-all" title="Every card on the chosen lists, added up; not checked against your collection">Copy Compare Options</button></div>' +
        cartRow(buyChosenDecks(), 'all', buySel().has('other') ? myWant() : []) +
        G.map(
          g =>
            '<div class="grp"><div class="row"><button class="chk' +
            (sel.has(g.id) ? ' on' : '') +
            '" data-act="buy-sel" data-v="' +
            esc(g.id) +
            '" role="checkbox" aria-checked="' +
            sel.has(g.id) +
            '" aria-label="Include ' +
            esc(g.name) +
            ' in the export"></button><b style="flex:1;min-width:0">' +
            esc(g.name) +
            '</b><span class="chip">' +
            g.list.reduce((a, x) => a + (x.q || 1), 0) +
            ' cards · ' +
            est +
            '$' +
            price(g.list).toFixed(2) +
            (typeof pwListNote === 'function' ? pwListNote(g.list) : '') +
            '</span>' +
            (g.deck ? '<button class="btn sm" data-act="open-deck" data-n="buy" data-v="' + esc(g.id) + '" title="This deck’s Buy List: the options for each slot">Open in deck</button>' : '') +
            '</div>' +
            '<details open><summary class="note">Cards</summary>' +
            g.list
              .map((x, i) => {
                row.gid = g.id;
                return typeof colGotBtn === 'function'
                  ? '<div class="row" style="flex-wrap:wrap;gap:6px"><div style="flex:1 1 200px;min-width:0">' + row(x) + '</div>' + colGotBtn(g.id, i, x) + '</div>'
                  : row(x);
              })
              .join('') +
            '</details></div>'
        ).join('')) +
    '</section>'
  );
}
function viewLibrary() {
  const d = cur() || S.profile.decks[0];
  if (!d)
    return '<section class="panel"><div class="ph"><h2>Collection</h2></div><p class="note" style="margin:0">Make or load a deck first; then add the cards you own here.</p></section>';
  return (
    '<section class="panel"><div class="ph"><h2>Collection</h2><small>Every card you own, shared by all your decks</small></div>' +
    libPanel(d) +
    '</section>'
  );
}
// Add all to buy list: every card in the deck with its quantity, the commanders and nonbasic lands too, basic lands left out
// (Snow-Covered and Wastes included, by type line). Only what is missing is added, so pressing it twice adds nothing.
function addAllPlan(d) {
  const need = new Map(),
    add = (n, q) => {
      if (!n) return;
      const c = find(n);
      if (isBasic(n) || (c && /\bBasic\b/.test(frontType(c)) && /\bLand\b/.test(frontType(c)))) return;
      const k = keyOf(n),
        o = need.get(k);
      if (o) o.q += q;
      else need.set(k, {n: c ? c.n : n, q});
    };
  add(d.commander, 1);
  add(d.partner, 1);
  d.cards.forEach(e => add(e.n, e.q));
  return [...need.entries()]
    .filter(([k, x]) => {
      const w = (d.want || []).find(y => keyOf(y.n) === k);
      return !w || (w.q || 1) < x.q;
    })
    .map(([, x]) => x);
}
function libPanel(d) {
  const P = S.profile,
    n = libCount(),
    tot = Object.values(lib()).reduce((s, x) => s + x, 0);
  ensureSets();
  const deckOpts = P.decks
    .concat(S.draft && !P.decks.includes(S.draft) ? [S.draft] : [])
    .map(x => '<option value="d:' + esc(x.id) + '"' + (x.id === d.id ? ' selected' : '') + '>' + esc(x.name) + '</option>')
    .join('');
  const preOpts =
    typeof PRECON_LISTS === 'object'
      ? Object.keys(PRECON_LISTS)
          .sort()
          .map(k => '<option value="p:' + esc(k) + '">' + esc(k) + '</option>')
          .join('')
      : '';
  return (
    '<div class="scroll" id="libscroll" data-keep>' +
    '<div class="grp"><span class="lab">Add single cards</span><div class="dd"><input type="search" id="lib-q" placeholder="Search for a card you own" autocomplete="off"><div class="ddl" id="lib-res" hidden></div></div></div>' +
    '<div class="grp"><span class="lab">Add a deck</span><div class="row"><select id="lib-deck" style="flex:1 1 180px;min-width:0"><optgroup label="Your decks">' +
    deckOpts +
    '</optgroup>' +
    (preOpts ? '<optgroup label="Precons">' + preOpts + '</optgroup>' : '') +
    '</select><button class="btn" data-act="lib-add-deck">Add deck</button><button class="btn" data-act="lib-paste">Paste a list</button></div></div>' +
    '<div class="grp"><span class="lab">Add a set</span><div class="row"><div class="dd" style="flex:1 1 180px;min-width:0"><input type="search" id="lib-set" placeholder="' +
    (S.setList
      ? 'Set name or code, e.g. Bloomburrow'
      : S.setErr
        ? 'Set list unavailable · type a set code, e.g. blb'
        : 'Loading the list of sets…') +
    '" autocomplete="off"><div class="ddl" id="set-res" hidden></div></div><button class="btn" data-act="lib-add-set"' +
    (S.libBusy ? ' disabled' : '') +
    '>' +
    (S.libBusy ? 'Adding ' + esc(S.libBusy) + '…' : 'Add set') +
    '</button></div><p class="note" style="margin:0">Adds one copy of every card in the set.</p></div>' +
    libStatsHtml() +
    (typeof colSharedHtml === 'function' ? colSharedHtml() : '') + // owned cards your decks share (ui/collection.js)
    '<div class="grp"><div class="row"><span class="lab" style="flex:1 1 200px">Cards you own · ' +
    n.toLocaleString() +
    (tot !== n ? ' (' + tot.toLocaleString() + ' copies)' : '') +
    (n && colFreeSum() ? ' · ' + colFreeSum().toLocaleString() + ' free' : '') + // copies no deck uses (ui/collection.js)
    '</span>' +
    (n ? '<button class="btn sm" data-act="dycb-open">Decks you can build</button>' : '') +
    (n
      ? '<button class="btn sm danger" data-act="lib-clear">' +
        (S.confirmLib ? 'Confirm: empty the collection' : 'Empty collection') +
        '</button>'
      : '') +
    '</div>' +
    (n
      ? '<input type="search" id="lib-f" placeholder="Search your library" value="' + esc(S.libF || '') + '" autocomplete="off">'
      : '') +
    '<div id="librows">' +
    libRows(S.libF) +
    '</div></div></div>'
  );
}
function openLibPaste() {
  S.modalCard = null;
  setModal(
    '<div class="panel" role="dialog" aria-label="Add a list to your collection"><div class="ph"><h2>Add a list to your collection</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><p class="note" style="margin:0">Paste a decklist or any list of cards you own, one per line, like “1 Sol Ring”.</p><textarea id="lib-text" placeholder="1 Sol Ring&#10;1 Cultivate&#10;2 Llanowar Elves"></textarea><div class="row"><button class="btn pri" data-act="lib-paste-go">Add to collection</button><button class="btn" data-act="close">Cancel</button></div></div>');
  $('#modal').hidden = false;
}
// "Best deck with every new card under $X" (per card; owned cards are free): its own engine run, cached like recsFor.
function capFor(d, t) {
  const cap = TIERS[t].cap,
    key = JSON.stringify([
      t,
      d,
      [...SETCARDS.keys()].join(),
      COMBOS.list.length,
      DBINFO.count,
      EDH.key,
      EDH.state,
      Object.keys(EDH.tmap || {}).length,
      colOwnSet(d).busy,
      S.libV || 0,
      libCount(),
      BTAGS.v
    ]);
  capFor.c = capFor.c || {};
  if (!capFor.c[t] || capFor.c[t].k !== key) {
    upgradePaths.own = ownSet(d);
    capFor.c[t] = {k: key, v: upgradePaths(d, {cap})};
    try {
      const b = d.format === 'commander' && DBINFO.complete && analyze(d).size >= 90 ? evalFor(d) : null;
      if (b) scoreCheck(d, capFor.c[t].v, {apex: apexFor(d), base: b, refill: false, theme: false});
    } catch (e) {}
  }
  return capFor.c[t].v;
}
function capList(d, t) {
  return capFor(d, t)
    .paths.map(L => L.opts.apex)
    .filter(p => p && entryOf(d, p.cut) && !entryOf(d, p.add));
}
// What the upgrade list depends on. The buy list, Considering, ignored alerts, the player and the name don't change any
// suggestion, so editing them doesn't rework the list (which used to jump the page back to the top). Nor do the deck's version
// snapshots (one is added on a change, such as putting a card on the buy list; found 20 Oct) or a generated deck's budget.
const RECS_SKIP = new Set([
  'want',
  'lack',
  'consider',
  'ignoreH',
  'keepU',
  'player',
  'name',
  'folder',
  'dtags',
  'versions',
  'budget',
  'buySnap',
  'bought',
  'updatedAt',
  'saveRev',
  'refPin',
  'tierAlts',
  'tierDecks',
  'healthFin',
  'libSeen',
  'libIn',
  'libOf',
  'spend', // the money to spend on upgrades (d.upSet) and what was spent of it only choose from the list, they never change it
  'paid'
]);
function recsKey(d) {
  return JSON.stringify([
    // (no held picks is the same as none yet: the empty list appears after the first check, and a saved list never matched again)
    JSON.stringify(d, (k, v) => (RECS_SKIP.has(k) || (k === 'recP' && v && !Object.keys(v).length) ? undefined : v)),
    S.swaps,
    !!apexFor(d),
    [...SETCARDS.keys()].join(),
    COMBOS.list.length,
    DBINFO.count,
    EDH.key,
    EDH.state,
    Object.keys(EDH.tmap || {}).length,
    S.libV || 0,
    colOwnSet(d).busy, // owned cards that are in other decks
    libCount(),
    typeof STRENGTH !== 'undefined' ? [STRENGTH.date, STRENGTH.cmd.size] : 0,
    BTAGS.v
  ]);
}
// Held picks are gone (owner, 24 Oct): a pick the app showed is not kept once shown; only an alternative the player chose is.
function dropHolds(d) {
  for (const k in d.recP || {}) if (!d.recP[k] || !d.recP[k].chosen) delete d.recP[k];
}
// After a swap the upgrade list is kept (owner, 8 Nov, replacing 31 Oct's "all upgrades should be regenerated"): "Apex suggestions
// should not change based on an upgrade I made of a mid or budget quality … It should just update to the current card while
// still showing the old cards with a red big replaced chip." The row you swapped on keeps its higher tiers, now replacing the card
// you put in; its own card is shown as the one in the deck; the card you took out is shown, marked Replaced. The other rows stay
// as they were (a card now in the deck is no longer offered elsewhere). The list is worked out again only when asked
// (Regenerate) or when the deck or its settings change some other way.
// The power bar's reference builds are kept until Regenerate (owner, 22 Nov: "Fix it until Regenerate"): d.refPin
// holds the cards they are worked out from (engine/strength.js strBasis). A swap made with any swap button (keepRecs) keeps
// it; a new commander, other settings (themes, colours, filters) or cards changed by hand set it again from the deck as it
// is, as they make a new upgrade list. Undo brings the deck's old pin back with its cards.
const PIN_SWAP = new Set(); // decks whose last card change was a swap
function refPinKey(d) {
  return JSON.stringify([d.commander, d.partner || '', d.aims || [], d.tribe || '', d.colors || [], d.types || [], d.keys || [], !!d.typesMust, !!d.keysMust, leanKey(d), d.sets || [], !!d.setsMust, d.upSet || null]);
}
function refPinFor(d) {
  if (!d || d.format !== 'commander' || !d.commander) return;
  const k = refPinKey(d),
    sig = cardsSig(d),
    P = d.refPin;
  if (P && P.k === k && P.cmd === d.commander + '|' + (d.partner || '')) {
    if (P.seen === sig) return PIN_SWAP.delete(d.id), undefined;
    if (PIN_SWAP.has(d.id)) {
      PIN_SWAP.delete(d.id);
      P.seen = sig;
      return;
    }
  }
  PIN_SWAP.delete(d.id);
  d.refPin = {k, cmd: d.commander + '|' + (d.partner || ''), cards: d.cards.map(e => [e.n, e.q]), seen: sig};
}
function refUnpin(d) {
  if (d) delete d.refPin;
  if (d) PIN_SWAP.delete(d.id);
}
function keepRecs(d, p, t, i) {
  refPinFor(d); // the pin as it stands before the swap (a deck seen for the first time is pinned to its cards now)
  PIN_SWAP.add(d.id);
  // prevKey: the list is carried only into the refresh this swap causes; a Regenerate (or any forced refresh) in between drops it.
  // Several swaps made at once (a Fix menu's top swaps, Make every swap) are carried together.
  const R = recsFor.v && !recsFor.v.pending ? recsFor.v : null,
    sw = {cut: p.cut, add: p.add, t: t || 'apex', i},
    cy = recsFor.carry;
  if (cy && R && cy.id === d.id && cy.R === R && cy.prevKey === recsFor.k) cy.list.push(sw);
  else recsFor.carry = R ? {id: d.id, R, list: [sw], prevKey: recsFor.k} : null;
  if (!recsFor.carry) recDrop(d);
}
// The tier a swap made outside the row's own buttons counts as (the card pop-up, the Fix menus): the row's tier whose pick or
// alternative it is, else the price level the card fits (Budget under $3, Mid under $12, else Apex), so a cheap card put in by
// hand still leaves the dearer picks on its row
function swapTier(d, L, add) {
  const k = norm(add);
  if (L) {
    for (const t of ['apex', 'mid', 'budget']) if (L.opts[t] && norm(L.opts[t].add) === k) return t;
    for (const t of ['apex', 'mid', 'budget']) if (((L.alts && L.alts[t]) || []).some(a => norm(a.n) === k)) return t;
  }
  const c = find(add),
    pr = c && c.p != null && !ownSet().has(c._n) ? c.p : 0;
  return pr < TIERS.budget.cap ? 'budget' : pr < TIERS.mid.cap ? 'mid' : 'apex';
}
// keepRecs for a swap from anywhere: finds the row that replaces the card going out, if there is one
function keepRecsAny(d, p) {
  const R = recsFor.v && !recsFor.v.pending ? recsFor.v : null,
    i = R ? R.paths.findIndex(L => !L.applied && norm(L.cut) === norm(p.cut)) : -1;
  keepRecs(d, p, swapTier(d, i >= 0 ? R.paths[i] : null, p.add), i);
}
// Without card strength data (it could not be loaded) the older list stands in: it keeps to the deck's plan too
function planListOnly(d, R) {
  const ok = (L, n) => planSwapOk(find(L.cut), find(n), d);
  for (const L of R.paths || []) {
    if (!find(L.cut)) continue;
    for (const t of Object.keys(L.opts)) if (L.opts[t] && find(L.opts[t].add) && !ok(L, L.opts[t].add)) delete L.opts[t];
    for (const t of Object.keys(L.alts || {})) L.alts[t] = (L.alts[t] || []).filter(a => !find(a.n) || ok(L, a.n));
    if (L.top && L.top.n && find(L.top.n) && !ok(L, L.top.n)) L.top = null;
  }
  R.paths = (R.paths || []).filter(L => L.applied || Object.values(L.opts).some(Boolean));
}
// Is the list on screen one that was kept after a swap? Opening the Upgrades tab again makes a new one from the deck as it is.
// up: the id of the deck whose Upgrades tab is being drawn, or null for any other screen.
function recsRenew(d, up) {
  const was = recsRenew.on;
  recsRenew.on = up ? d.id : null;
  if (!up || was === d.id || !recsFor.v || recsFor.v.carried !== d.id) return;
  recsFor.k = null;
  recsFor.carry = null;
}
function carryRecs(d, key) {
  const cy = recsFor.carry;
  recsFor.carry = null;
  if (!cy || cy.id !== d.id || cy.R !== recsFor.v || !cy.prevKey || recsFor.k !== cy.prevKey) return null;
  const R = cy.R,
    rank = t => ['budget', 'mid', 'apex'].indexOf(t),
    rows = new Set();
  for (const sw of cy.list) {
    const row =
      Number.isInteger(+sw.i) && R.paths[+sw.i] && norm(R.paths[+sw.i].cut) === norm(sw.cut)
        ? R.paths[+sw.i]
        : R.paths.find(L => norm(L.cut) === norm(sw.cut));
    if (row && !entryOf(d, row.cut)) {
      // the row you swapped on: what was there is kept (Replaced), the card you put in is now the row's card, and the tiers above
      // the one you used still offer to replace it
      row.orig = row.orig || row.cut;
      row.applied = {t: sw.t, n: sw.add, opt: row.opts[sw.t] && norm(row.opts[sw.t].add) === norm(sw.add) ? row.opts[sw.t] : {add: sw.add, cut: sw.cut, q: 1}};
      row.cut = sw.add;
      for (const t of Object.keys(row.opts)) {
        const o = row.opts[t];
        if (!o || norm(o.add) === norm(sw.add) || rank(t) <= rank(sw.t)) delete row.opts[t];
        else o.cut = sw.add;
      }
      delete row.top; // its "Highest score" was measured against the old card
      rows.add(row);
    }
    R.paths = R.paths.filter(L => rows.has(L) || norm(L.cut) !== norm(sw.cut) || entryOf(d, L.cut));
    R.paths.forEach(L => {
      if (rows.has(L) && norm(L.cut) === norm(sw.add)) return;
      for (const t of Object.keys(L.opts)) {
        const o = L.opts[t];
        if (o && norm(o.add) === norm(sw.add) && !isBasic(o.add) && hasCard(d, o.add)) delete L.opts[t];
      }
    });
  }
  R.paths = R.paths.filter(L => L.applied || Object.values(L.opts).some(Boolean));
  // one measure (UP.oneM): the picks still offered are measured again on the deck as it now is (engine barRecheck)
  if (UP.oneM && R.str && typeof barRecheck === 'function')
    try {
      barRecheck(d, R, upGainFn(d));
    } catch (e) {}
  // the fixes and cuts listed with it: only those still possible in the deck as it now stands
  if (R.fixes) R.fixes = R.fixes.filter(p => entryOf(d, p.cut) && (isBasic(p.add) || !hasCard(d, p.add)));
  if (R.drops) R.drops = R.drops.filter(c => entryOf(d, c.n));
  ROWC.k = null;
  recsFor.k = key;
  recsFor.done(d);
  // kept for this visit only (owner, 28 Dec: "Upgrades should generate from a decks current status"): the next time the Upgrades
  // tab is opened the list is made from the cards the deck has now (recsRenew), so a kept list is not saved
  R.carried = d.id;
  return R;
}
// A finished upgrade list is saved with the deck's inputs (owner, 24 Oct: "it needs to be checked one time"): opening the deck
// again with nothing changed shows the same list at once instead of thinking again. Anything the list depends on (the deck,
// its settings, the app build, the engine, the card data and its prices, the commander's play data) changes the key, and then
// the list is worked out again. Regenerate drops the saved list. The last 12 decks' lists are kept.
const REC_KEEP = 12,
  recSig = (d, key) => strHash(JSON.stringify([key, window.BUILD || 0, engineMode(), DBINFO.when || '', DBINFO.px || '', EDH.decks || 0])),
  REC_FIELDS = [
    'paths',
    'fixes',
    'drops',
    'fills',
    'count',
    'cost',
    'shift',
    'conflicts',
    'scored',
    'base',
    'apexR',
    'pack',
    'trimN',
    'bracket',
    'gcIn',
    'mldIn',
    'gcCap',
    'cap',
    'smart',
    'thin',
    'poolMs'
  ];
function recSave(d, R) {
  if (S.recFresh || !d || !d.id || !R || R.pending || (R.pool && !R.poolDone) || !S.profile.decks.some(x => x.id === d.id))
    return;
  try {
    const v = {};
    REC_FIELDS.forEach(k => {
      if (R[k] !== undefined) v[k] = R[k];
    });
    lsSet('dc.rec.' + d.id, {sig: recSig(d, recsFor.k), at: Date.now(), v});
    const idx = (lsGet('dc.recIdx') || []).filter(x => x !== d.id).concat(d.id);
    while (idx.length > REC_KEEP) localStorage.removeItem('dc.rec.' + idx.shift());
    lsSet('dc.recIdx', idx);
  } catch (e) {}
}
function recDrop(d) {
  try {
    if (d && d.id) localStorage.removeItem('dc.rec.' + d.id);
  } catch (e) {}
}
function recRestore(d, key) {
  if (S.recFresh || !d || !d.id || d.format !== 'commander' || !DBINFO.complete) return null;
  const s = lsGet('dc.rec.' + d.id);
  if (!s || !s.v || s.sig !== recSig(d, key)) return null;
  upgradePaths.own = ownSet(d);
  const R = upgradePaths(d); // the quick first step, for the helpers the screens use (card values, trims)
  REC_FIELDS.forEach(k => {
    if (s.v[k] !== undefined) R[k] = s.v[k];
  });
  R.pending = false;
  R.pool = null;
  R.poolDone = true;
  R.restored = s.at;
  // a swap's score for the card window's alternatives, against this deck's score (worked out when first asked)
  R.dOf = (cut, add, q) => {
    const b = evalFor(d);
    return b ? swapScore(d, b, apexFor(d), cut, add, q) : 0;
  };
  return R;
}
// Opening a deck built its upgrade list again each time a piece of data arrived (play data, the deck's themes, the Apex
// reference, theme pages: 9 builds for a precon; owner, 10 Nov: "How do we make this instant?"). While that data is still
// arriving, the list the deck already has stays (its cards unchanged), and the list is built once it has all
// arrived (at most 4 s later; a wait for the real list, recsReady, is never held). Then a deck seen before matches its saved, checked list again and opens without the check.
function recsSettling(d) {
  // off unless S.settle = true (as in Build 96). With it on, full UI-suite runs still fail one check side by side (UI-ASYNC-01:
  // no swaps drawn; UI-B197-02: a Health pop-up section not filled at once); not found yet: see PROGRESS.md.
  if (!S.settle || S.syncRecs || recsFor.now || d.format !== 'commander' || !DBINFO.complete) return false;
  const c = find(d.commander);
  return !!c && ((EDH.key === c.n && EDH.state === 'loading') || !apexFor(d));
}
// how each card fits this deck, worked out a few milliseconds at a time; true while it runs
function fitAhead(d, c) {
  const k = [d.id, c.n, EDH.key, EDH.state, Object.keys(EDH.tmap || {}).length].join('|');
  if (fitAhead.k === k) return !fitAhead.done;
  fitAhead.k = k;
  fitAhead.done = false;
  const g = upFitAhead(d),
    step = () => {
      if (fitAhead.k !== k) return;
      const end = performance.now() + 12;
      let r;
      try {
        r = upHold(() => {
          let x;
          do x = g.next();
          while (!x.done && performance.now() < end);
          return x;
        });
      } catch (e) {
        r = {done: true};
      }
      if (!r.done) return void setTimeout(step, 4);
      fitAhead.done = true;
      if (cur() === d) render();
    };
  setTimeout(step, 0);
  return true;
}
// The first open after a launch (owner, 31 Dec: "some lag when opening decks for the first time today ... it acts like the app
// crashed"): the list looks at every card in the game, so a deck opened before the cards were read (ui/storage.js warmTags) read all
// of them in one go, with the page frozen (9 s on a fast computer), and then again when the commander's play data came in. The list now
// waits, empty and pending, until the cards are read and, for a deck opened just now, the play data is in (at most 4 s) and
// the Apex build is made. The deck itself is on screen meanwhile and taps work. Null when nothing is waited for.
function recsHold(d) {
  if (S.syncRecs) return null;
  const c = find(d.commander),
    H = recsFor.v && recsFor.v.hold === d.id ? recsFor.v : null;
  let wait = warmTags.done === false;
  if (!wait && !recsFor.now && d.format === 'commander' && c && DBINFO.complete && (H || recsFor.vid !== d.id)) {
    const at = H ? H.at : Date.now();
    wait = (EDH.key !== c.n || EDH.state === 'loading') && Date.now() - at < 4000;
    if (wait) {
      clearTimeout(recsFor.wt);
      recsFor.wt = setTimeout(() => cur() === d && render(), 4050 - (Date.now() - at));
    } else {
      const ahead = fitAhead(d, c);
      wait = (!apexFor(d) && apexFor.busy && !!wkGet()) || ahead;
    }
  }
  if (!wait) return null;
  if (H) return H;
  checkStop();
  recsFor.k = null;
  recsFor.vid = d.id;
  const t0 = () => ({free: 0, budget: 0, mid: 0, apex: 0});
  return (recsFor.v = {
    hold: d.id,
    at: Date.now(),
    pending: true,
    paths: [],
    fixes: [],
    drops: [],
    fills: 0,
    count: t0(),
    cost: t0(),
    shift: {free: {}, budget: {}, mid: {}, apex: {}},
    unlock: [],
    conflicts: [],
    smart: true,
    A: analyze(d)
  });
}
function recsFor(d) {
  dropHolds(d);
  refPinFor(d);
  const H = recsHold(d);
  if (H) return H;
  const key = recsKey(d);
  if (recsFor.k !== key && carryRecs(d, key)) return recsFor.v;
  // held only when it is a finished, checked list for the very cards the deck has now (only the data around it is changing); it
  // stays usable: nothing on it is wrong for this deck, it is just about to be refreshed
  if (recsFor.k !== key && recsFor.v && !recsFor.v.pending && recsFor.vid === d.id && recsFor.vsig === cardsSig(d) && recsSettling(d)) {
    const w = (recsFor.wait = recsFor.wait && recsFor.wait.id === d.id ? recsFor.wait : {id: d.id, at: Date.now()});
    if (Date.now() - w.at < 4000) {
      clearTimeout(recsFor.wt);
      recsFor.wt = setTimeout(() => cur() === d && render(), 500);
      return recsFor.v;
    }
  }
  if (recsFor.k !== key) {
    recsFor.wait = null;
    recsFor.vsig = cardsSig(d);
  }
  recsFor.vid = d.id;
  if (recsFor.k !== key) {
    const R0 = recRestore(d, key);
    if (R0) {
      recsFor.k = key;
      recsFor.v = R0;
      ROWC.k = null;
      recsFor.done(d);
      return R0;
    }
  }
  if (recsFor.k !== key) {
    recsFor.k = key;
    upgradePaths.own = ownSet(d);
    recsFor.v = upgradePaths(d);
    // Every swap is checked against the deck score before it is shown. The check runs just after the screen is drawn, so the
    // app stays responsive; until it finishes the list says so and nothing is held or offered.
    if (d.format === 'commander' && DBINFO.complete && analyze(d).size >= 90) {
      const R = recsFor.v,
        k = key,
        finish = () => {
          R.pending = false;
          if (!S.syncRecs) poolRun(d, R, k);
          if (!R.pool) recSave(d, R);
        };
      checkStop(); // the check and search of the list this one replaces
      if (S.syncRecs) {
        try {
          const b = evalFor(d);
          if (b) scoreCheck(d, R, {apex: apexFor(d), base: b});
        } catch (e) {
          console.error(e);
        }
        try {
          stickTheme(d, R);
          if (typeof strengthOn === 'function' && strengthOn(d)) strengthPaths(d, R); // the rows from the strength builds
          else planListOnly(d, R);
        } catch (e) {
          console.error(e);
        }
        finish();
      } else {
        R.pending = true;
        clearTimeout(recsFor.t);
        recsFor.t = setTimeout(async function go() {
          if (recsFor.k !== k || !R.pending) return;
          if (GEN_BUSY) return void (recsFor.t = setTimeout(go, 250)); // after a generation, which keeps the page free
          const here = () => recsFor.v === R && recsFor.k === k && R.pending;
          // the builds it is measured against are being made on a background core; this waits for them (ui/upgrades.js refsWait)
          if (refsWait(d)) return void (recsFor.t = setTimeout(go, 150));
          try {
            const b = evalFor(d);
            if (b && !(await scoreCheckSoon(d, R, {apex: apexFor(d), base: b}, here))) return;
          } catch (e) {
            console.error(e);
          }
          if (here()) await picksSoon(d);
          if (!here()) return;
          try {
            stickTheme(d, R);
            if (typeof strengthOn === 'function' && strengthOn(d)) await strengthPathsSoon(d, R, here); // the rows from the strength builds
            else planListOnly(d, R);
          } catch (e) {
            console.error(e);
          }
          if (!here()) return;
          // changed while it was measured, and not drawn since: the next drawing starts the new list's own check
          if (recsKey(d) !== k) return void (cur() === d && render());
          finish();
          recsFor.done(d);
          render();
        }, 30);
      }
    }
    if (!recsFor.v.pending) recsFor.done(d);
  }
  return recsFor.v;
}
// The picks from the strength builds for the cards the deck has now, made on a background core and put where strengthPaths looks
// for them (strPicks keeps them under a key, and makes them itself when these are not the ones it needs; those are light: made without
// the practice games, so the background core's take their place).
async function picksSoon(d) {
  const SR = wkGet() && strengthOn(d) ? strengthRef(d) : null;
  if (!SR) return;
  const x = await wkSend({kind: 'strpicks', d: deckCopy(d), ref: apexFor(d)});
  try {
    const P = x && x.r && strUnpack(x.r);
    if (P && P.key === SR.key && !(SR.picks && SR.picks.k === P.picks.k && !SR.picks.light)) SR.picks = P.picks;
  } catch (e) {}
}
// The score check without holding the page (owner, 27 Dec: "the app is lagging"): it ran here in one piece after every change, and
// no tap was answered until it ended. Its batches of swaps are measured on the background cores, like the whole-card search
// (poolRun), and a few milliseconds at a time here when there are none; the measurements are the same ones either way
// (engine measureBatch). here(): is this list still wanted? Returns false when it stopped being so.
async function scoreCheckSoon(d, R, o, here) {
  const g = scoreCheckG(d, R, o),
    step = f => {
      // with helper cores the rows' candidates go out as one batch (engine scoreCheckG)
      const par = measureBatch.par;
      measureBatch.par = wkGet() ? wkCores() + 1 : 0;
      try {
        return upHold(f);
      } finally {
        measureBatch.par = par;
      }
    };
  let r = step(() => g.next());
  while (!r.done) {
    let v,
      err = null;
    try {
      v = await measureSoon(r.value, here);
    } catch (e) {
      err = e;
    }
    if (!here()) return false;
    r = step(() => (err ? g.throw(err) : g.next(v)));
  }
  return true;
}
// engine strengthPaths a few milliseconds at a time (it measures some hundred swaps); false when the list stopped being wanted
async function strengthPathsSoon(d, R, here) {
  const g = strengthPathsG(d, R);
  for (;;) {
    const end = performance.now() + 12,
      x = upHold(() => {
        let r;
        do r = g.next();
        while (!r.done && performance.now() < end);
        return r;
      });
    if (x.done) return true;
    await new Promise(r => setTimeout(r, 4));
    if (!here()) return false;
  }
}
async function measureSoon(b, here) {
  if (wkGet()) {
    const p = wkSend({kind: 'measure', b: Object.assign({}, b, {d: deckCopy(b.d)})}, 600000);
    measureSoon.job = p.id;
    const r = await p;
    if (!here() || (r && r.vals && r.vals.length === b.keys.length)) return r && r.vals;
  }
  const out = [];
  while (out.length < b.keys.length && here()) {
    const t0 = Date.now();
    while (out.length < b.keys.length && Date.now() - t0 < 12) out.push(measureBatch(Object.assign({}, b, {keys: [b.keys[out.length]]}))[0]);
    await new Promise(res => setTimeout(res, 8));
  }
  return out;
}
// A list that is no longer wanted gives the background cores back, so the next one does not wait for it.
function checkStop() {
  for (const f of [measureSoon, poolRun]) {
    if (f.job && WK.w)
      try {
        WK.w.postMessage({kind: 'cancel', job: f.job});
      } catch (e) {}
    f.job = 0;
  }
}
// The card-search upgrade index reuses the checked result, so a deck the player has looked at costs nothing to index.
recsFor.done = d => {
  try {
    const c = find(d.commander);
    if (
      d.format === 'commander' &&
      c &&
      EDH.key === c.n &&
      EDH.state === 'ok' &&
      !(d.plan && d.plan.length) &&
      S.profile.decks.some(x => x.id === d.id)
    ) {
      lsSet('dc.upx.' + d.id, {
        sig: deckSig(d),
        rows: recsFor.v.paths.flatMap(L =>
          Object.entries(L.opts)
            .filter(([, p]) => p && p.add)
            .map(([t, p]) => [p.add, p.cut, t])
        )
      });
      UPX.sig = '';
    }
  } catch (e) {}
};
// Whole-pool search (owner, 18 Oct): once the list is checked, every card that does the same job is measured in the background,
// a few milliseconds at a time. Each row's Highest score says the app is thinking until the search is done, then all of them
// appear at once (owner: wait rather than shift). It stops when the list changes (another deck, a swap, a new list).
function poolRun(d, R, k) {
  // first the scouting for the strongest cards whatever their job (poolScout, UP.poolX), on the background cores when there are any
  let S0 = null;
  try {
    S0 = poolScout(d, R);
  } catch (e) {}
  if (!S0 || !S0.keys.length) return poolGo(d, R, k);
  R.pool = {rows: [], r: 0, done: 0, total: S0.keys.length * 15, scout: true}; // the list waits for the search (about 1/15 of it)
  const done = vals => {
    if (recsFor.v !== R) return;
    try {
      poolScoutApply(R, S0, vals);
    } catch (e) {}
    poolGo(d, R, k);
  };
  if (wkGet() && R.base) {
    const p = wkSend(
      {kind: 'measure', b: {kind: 'swap', d: deckCopy(d), base: R.base, apex: R.apexR || null, keys: S0.keys}},
      600000
    );
    poolRun.job = p.id;
    p.then(r => {
      if (r && r.vals && r.vals.length === S0.keys.length) done(r.vals.map(x => (x && x[0] != null ? x[0] : null)));
      else poolScoutSlices(S0, R, done);
    });
    return;
  }
  poolScoutSlices(S0, R, done);
}
// the scouting on this page, a few milliseconds at a time (no background cores)
function poolScoutSlices(S0, R, done) {
  const vals = [];
  const tick = () => {
    if (recsFor.v !== R) return;
    const t0 = Date.now();
    while (vals.length < S0.keys.length && Date.now() - t0 < 12) {
      const [c, a, q] = S0.keys[vals.length];
      let v = null;
      try {
        v = R.dOf(c, a, q);
      } catch (e) {}
      vals.push(v);
    }
    if (R.pool && R.pool.scout) R.pool.done = vals.length;
    if (vals.length < S0.keys.length) setTimeout(tick, 8);
    else done(vals);
  };
  setTimeout(tick, 0);
}
function poolGo(d, R, k) {
  let Q = null;
  try {
    Q = poolQueue(d, R);
  } catch (e) {
    return;
  }
  if (!Q || !Q.total) {
    if (R.pool) {
      // only the scouting ran: the list is final as it is
      R.poolDone = true;
      recSave(d, R);
      render();
    }
    return;
  }
  R.pool = Q;
  // Build 146 (owner: wait until it's done, on the extra cores): the whole search goes to the background cores as one batch, and
  // the list appears once it is back. Without them (or if they fail), the page searches in slices as before.
  if (wkGet() && R.base) {
    if (poolRun.job)
      try {
        WK.w.postMessage({kind: 'cancel', job: poolRun.job});
      } catch (e) {}
    const p = wkSend(
      {
        kind: 'measure',
        b: {kind: 'swap', d: deckCopy(d), base: R.base, apex: R.apexR || null, keys: poolKeys(Q)}
      },
      600000
    );
    poolRun.job = p.id;
    p.then(async r => {
      if (recsFor.v !== R) return;
      if (r && r.vals && r.vals.length === Q.total) {
        poolApply(Q, r.vals);
        poolFree(d, poolPromote(Q, d));
        stickTheme(d, R);
        if (!(await poolStr(d, R))) return; // the strength list stays the list: the search's finds don't replace its picks
        ROWC.k = null;
        R.poolDone = true;
        R.poolMs = r.ms;
        recSave(d, R);
        render();
      } else poolSlices(d, R, Q);
    });
    return;
  }
  poolSlices(d, R, Q);
}
// the strength list again once the search is in; false when another list took its place meanwhile
async function poolStr(d, R) {
  if (R.str)
    try {
      await strengthPathsSoon(d, R, () => recsFor.v === R);
    } catch (e) {
      console.error(e);
    }
  return recsFor.v === R;
}
function poolSlices(d, R, Q) {
  // the search belongs to this list: holding the picks on screen re-keys the same list (recsFor.k), which must not stop it (Build 146)
  const tick = async () => {
    if (recsFor.v !== R) return;
    let ch;
    try {
      ch = poolStep(Q, 12);
    } catch (e) {
      Q.r = Q.rows.length;
    }
    const n = document.querySelector('#pool-note'),
      say = document.querySelector('#pool-say'),
      done = Q.r >= Q.rows.length;
    if (n) {
      if (say && !done) say.textContent = poolNote(Q);
      if (done) n.remove();
    }
    if (!done) {
      setTimeout(tick, 8);
      return;
    }
    // every row's Highest score appears at once, when the search is done: nothing shifts while it runs
    poolFree(d, poolPromote(Q, d));
    stickTheme(d, R);
    if (!(await poolStr(d, R))) return; // the strength list stays the list: the search's finds don't replace its picks
    ROWC.k = null;
    R.poolDone = true;
    recSave(d, R);
    render();
  }; // the whole list appears now, the best card of each slot as its Apex pick (0.9.3)
  setTimeout(tick, 400);
}
// A held pick that a better card replaced (0.9.3) is no longer held; the picks now shown are held instead (watchAlerts).
function poolFree(d, keys) {
  if (!d.recP) return;
  let ch = false;
  (keys || []).forEach(k => {
    if (d.recP[k]) {
      delete d.recP[k];
      ch = true;
    }
  });
  if (ch) persistSoon();
}
function poolNote(Q) {
  return (
    'Thinking… checking every card that could fill these slots for a higher score: ' +
    Math.floor((100 * Q.done) / Math.max(1, Q.total)) +
    '%'
  );
}
// Waits for the score check of the current list (Regenerate and the tests use it).
async function recsReady(d) {
  const ready = () => {
    recsFor.now = true;
    try {
      return recsFor(d);
    } finally {
      recsFor.now = false;
    }
  };
  // (a minute: the check runs beside the page now, so the clock runs while it works)
  for (const t0 = Date.now(); ready().pending && Date.now() - t0 < 60000; ) await new Promise(r => setTimeout(r, 50));
  return ready();
}

// The Undo button for the deck bar (shown once there is something to undo).
function undoBtn() {
  const last = UNDO.stack[UNDO.stack.length - 1];
  if (!last) return '';
  const t = 'Undo: ' + (last.label || 'last change');
  return (
    '<button class="btn undo-in" data-act="undo" title="' +
    esc(t) +
    '" aria-label="' +
    esc(t) +
    '">' +
    SVG.undo +
    '<span>Undo</span></button>'
  );
}
