// ===== V4 Phase 09: Collection side: physical copies across decks, no duplicate purchases =====
// One physical copy can sit in only one deck at a time. copyNeeds counts, for every card the saved decks use, how many copies
// all of them need together against how many the player owns, so the Collection can show where decks share copies and the
// Buy List can say when a card is already owned (or already on another list) before it is bought twice. Read-only: nothing
// here changes a deck, the library or a list except "Got it" (the player's own tap: copies go into the Collection, the card
// leaves that list). Wording and layout picked under the roadmap rule.
function copyNeeds(decks, owned, o) {
  const opt = o || {},
    key = opt.key || (n => String(n || '').toLowerCase().trim()),
    basic = opt.basic || (() => false),
    have = new Map(),
    M = new Map();
  Object.keys(owned || {}).forEach(n => have.set(key(n), (have.get(key(n)) || 0) + (+owned[n] || 0)));
  (decks || []).forEach(d => {
    const per = new Map(),
      add = (n, q) => {
        if (!n || basic(n)) return;
        const k = key(n),
          x = per.get(k);
        per.set(k, {n: x ? x.n : n, q: (x ? x.q : 0) + (q || 1)});
      };
    add(d.commander, 1);
    add(d.partner, 1);
    (d.cards || []).forEach(e => add(e.n, e.q));
    per.forEach((x, k) => {
      const m = M.get(k) || {n: x.n, own: have.get(k) || 0, need: 0, decks: []};
      m.need += x.q;
      m.decks.push({id: d.id, name: d.name || '', q: x.q});
      M.set(k, m);
    });
  });
  M.forEach(m => (m.short = Math.max(0, m.need - m.own)));
  return M;
}
// Cards owned (at least one copy) that the decks together need more copies of: the "one copy, two decks" cases.
function copyShared(M) {
  return [...M.values()].filter(m => m.own > 0 && m.short > 0 && m.decks.length > 1).sort((a, b) => b.short - a.short || a.n.localeCompare(b.n));
}
// What a finished deck would add to the Collection (owner, 26 Dec: "when saving or closing a deck it should ask the player if they
// want to add to or update the library"; "count a copy in a deck as an individual copy ... Saving a deck that already exists should
// not add itself as multiple copies"). d.libIn = {key: copies of this deck the Collection already counts}, so a card in two decks is
// two copies and the same deck never adds a copy twice. Copies in the Collection that no deck counts yet (added by hand) are used
// first. Copies of one deck (Duplicate, a saved version: d.libOf = the first deck's id) are one paper deck: they count together.
// Not offered: basics, cards on its own Buy List (not bought yet), cards marked "I don't own this card" (o.not), and cards already
// asked about (d.libSeen = {key: copies}). o.all: the player's own Add deck, everything the deck still lacks.
// {need: {key: copies}, has: {key: copies counted, the free ones included}, add: [{n, q}]}
const libRoot = d => d.libOf || d.id;
function libOffer(d, decks, owned, o) {
  const free = new Map(),
    want = new Map(),
    not = (!o.all && o.not) || {},
    seen = (!o.all && d.libSeen) || {},
    groups = new Map([[libRoot(d), {}]]),
    need = {},
    has = {},
    add = [];
  Object.keys(owned || {}).forEach(n => free.set(o.key(n), (free.get(o.key(n)) || 0) + owned[n]));
  [d].concat(decks || []).forEach(x => {
    const r = libRoot(x),
      g = groups.get(r) || {};
    Object.entries(x.libIn || {}).forEach(([k, q]) => (g[k] = Math.max(g[k] || 0, q)));
    groups.set(r, g);
  });
  groups.forEach(g => Object.entries(g).forEach(([k, q]) => free.set(k, (free.get(k) || 0) - q)));
  if (!o.all) (d.want || []).forEach(w => want.set(o.key(w.n), (want.get(o.key(w.n)) || 0) + (w.q || 1)));
  const mine = groups.get(libRoot(d));
  copyNeeds([d], {}, o).forEach((m, k) => {
    const q = m.need - (want.get(k) || 0);
    if (q <= 0 || not[k]) return;
    need[k] = q;
    const cov = Math.min(q, mine[k] || 0),
      use = Math.min(q - cov, Math.max(0, free.get(k) || 0));
    if (cov + use) has[k] = cov + use;
    if (q > cov + use && q > (seen[k] || 0)) add.push({n: m.n, q: q - cov - use});
  });
  return {need, has, add};
}
// The saved deck this one is another copy of: the same commander and exactly the same cards.
function libTwin(d, decks, o) {
  const sig = x => JSON.stringify([...copyNeeds([x], {}, o)].map(([k, m]) => k + ':' + m.need).sort()),
    s = sig(d);
  return (decks || []).find(x => x !== d && x.id !== d.id && !x.example && libRoot(x) !== d.id && sig(x) === s) || null;
}
if (typeof module !== 'undefined' && module.exports) module.exports = {copyNeeds, copyShared, libOffer, libTwin};

// ---------- app side ----------
const COLX = {v: -1, M: null, sig: ''};
function colNeeds() {
  if (typeof S === 'undefined' || !S.profile) return new Map();
  const sig = (S.libV || 0) + '#' + S.profile.decks.map(d => d.id + ':' + (d.updatedAt || 0)).join(',') + '#' + Object.keys(lib()).length;
  if (COLX.sig !== sig || !COLX.M) {
    COLX.sig = sig;
    COLX.M = copyNeeds(S.profile.decks, lib(), {key: keyOf, basic: isBasic});
  }
  return COLX.M;
}
function colOwn(n) {
  const L = lib();
  if (colOwn.l !== L || colOwn.v !== S.libV || colOwn.c !== DBINFO.count) {
    Object.assign(colOwn, {l: L, v: S.libV, c: DBINFO.count, m: new Map()});
    Object.keys(L).forEach(x => colOwn.m.set(keyOf(x), (colOwn.m.get(keyOf(x)) || 0) + L[x]));
  }
  return colOwn.m.get(keyOf(n)) || 0;
}
const colDeckNames = m => m.decks.map(x => x.name + (x.q > 1 ? ' (' + x.q + ')' : '')).join(', ');
// The saved decks a card is in (owner, 26 Dec: "If I search for a card that I own it should show what decks it's featured in").
function colDecksOf(n, notId) {
  const m = colNeeds().get(keyOf(n));
  return m ? m.decks.filter(x => x.id !== notId) : [];
}
// Card search result: "Own 2 · In Atraxa, Kozilek", under the card. notId = the open deck, whose copies the result shows itself.
function colFindLine(n, notId) {
  if (isBasic(n)) return '';
  const own = colOwn(n),
    L = colDecksOf(n, notId);
  if (!own && !L.length) return '';
  return (
    '<span class="indk"' + (L.length ? ' title="' + esc(colDeckNames({decks: L})) + '"' : '') + '>' +
    (own ? '<b>Own ' + own + '</b>' : '') +
    (L.length
      ? (own ? ' · ' : '') + (notId ? 'Also in ' : 'In ') + L.slice(0, 2).map(x => esc(x.name)).join(', ') + (L.length > 2 ? ' +' + (L.length - 2) + ' more' : '')
      : notId ? '' : ' · In no deck') +
    '</span>'
  );
}
// Card window: every deck the card is in; a tap opens that deck.
function colDeckLinks(c) {
  const L = colDecksOf(c.n);
  if (!L.length) return colOwn(c.n) ? '<p class="note" style="margin:0">Not in any of your decks.</p>' : '';
  return (
    '<div class="row" id="indecks"><span class="note">In ' + L.length + ' deck' + (L.length === 1 ? '' : 's') + ':</span>' +
    L.map(x => '<button class="btn sm" data-act="open-deck" data-v="' + esc(x.id) + '">' + esc(x.name) + (x.q > 1 ? ' ×' + x.q : '') + '</button>').join('') +
    '</div>'
  );
}
// Saving or closing a finished deck asks whether its cards go into the Collection; nothing is added without a yes. Unsaved and
// unfinished decks and the example deck never ask. Every card is asked about once (d.libSeen); a no is remembered.
const libDeckDone = d => {
  if (!d || d.example || rvUnfinished(d)) return false;
  const A = analyze(d);
  return A.size >= A.T.size;
};
const libOpt = all => ({key: keyOf, basic: isBasic, not: S.profile.notOwned, all}),
  libDecks = () => S.profile.decks.concat(draftsOf(), S.draft ? [S.draft] : []);
// The deck's offer, with the copies already in the Collection put down as this deck's.
function libCheck(d, all) {
  if (!d.libIn && !d.libOf) {
    const t = libTwin(d, S.profile.decks, libOpt());
    if (t) d.libOf = libRoot(t);
  }
  const O = libOffer(d, libDecks(), lib(), libOpt(all));
  if (JSON.stringify(d.libIn || {}) !== JSON.stringify(O.has)) {
    d.libIn = O.has;
    PROF.dirty = true;
  }
  return O;
}
// Put the offered copies [{n, q}] in the Collection as this deck's copies. Returns how many.
function libTake(d, L) {
  L.forEach(x => {
    libAdd(x.n, x.q);
    const e = entryOf(d, x.n);
    if (e && e.psc && e.pcn) {
      libNotePrint(x.n, e.psc, e.pcn); // the printing the deck shows
      ownNote(x.n, e.psc, e.pcn, x.q);
    }
    (d.libIn = d.libIn || {})[keyOf(x.n)] = (d.libIn[keyOf(x.n)] || 0) + x.q;
  });
  return L.reduce((a, x) => a + x.q, 0);
}
// The card left the Collection: no deck counts a copy of it any more.
function libUncount(n) {
  const k = keyOf(n);
  libDecks().forEach(d => d.libIn && delete d.libIn[k]);
}
function libAskFor(id, next) {
  const d = S.profile.decks.find(x => x.id === id);
  if (S.noAsk || askConfirm.pending || !libDeckDone(d)) return false;
  const O = libCheck(d);
  if (!O.add.length) {
    persist(); // writes only when something changed
    return false;
  }
  askConfirm('lib-take', id, JSON.stringify(O.add));
  d.libSeen = O.need;
  askConfirm.after = () => {
    PROF.dirty = true;
    persist(); // the answer is kept, a no too
    if (next) next();
  };
  return true;
}
// Called by render: the deck that was open is not open any more.
function libAskClosed() {
  const was = libAskClosed.id,
    now = S.open && cur() ? cur().id : null;
  libAskClosed.id = now;
  if (was && was !== now) setTimeout(() => libAskFor(was), 0);
}
// "I don't own this card": on when no copy is in the Collection. On takes the card out and keeps it out of every later question; off
// puts it back.
function ownTog(n) {
  return isBasic(n) ? '' : archTog('own-not', !colOwn(n), 'I don’t own this card').replace('data-act="own-not"', 'data-act="own-not" data-n="' + esc(n) + '"');
}
function ownNotSet(n, on) {
  const L = lib(),
    P = S.profile,
    k = keyOf(n);
  if (on) {
    Object.keys(L).filter(x => keyOf(x) === k).forEach(x => {
      delete L[x];
      delete libPrints()[x];
      ownForget(x);
    });
    libUncount(n);
    (P.notOwned = P.notOwned || {})[k] = 1;
    S.libV = (S.libV || 0) + 1;
  } else {
    const e = cur() && entryOf(cur(), n);
    if (e) libTake(cur(), [{n, q: e.q || 1}]);
    else libAdd(n, 1); // either takes the mark off too
  }
  toast(on ? n + ' is marked as not owned.' : n + ' is in your Collection.');
}
// Collection row: which decks use the card and whether there are copies enough for all of them.
function colRowChips(n) {
  const m = colNeeds().get(keyOf(n));
  if (!m) return '';
  return m.short > 0
    ? ' <span class="chip warn" title="Your decks use ' + m.need + ' copies together: ' + esc(colDeckNames(m)) + '">Short ' + m.short + ' for ' + m.decks.length + ' deck' + (m.decks.length === 1 ? '' : 's') + '</span>'
    : ' <span class="chip" title="' + esc(colDeckNames(m)) + '">In ' + (m.decks.length > 2 ? m.decks.length + ' decks' : m.decks.map(x => esc(x.name)).join(', ')) + '</span>';
}
// Collection: the cards you own that your decks share and need more copies of.
function colSharedHtml() {
  const L = copyShared(colNeeds());
  if (!L.length) return '';
  const copies = L.reduce((a, m) => a + m.short, 0);
  return (
    '<div class="grp" id="colshared"><details><summary class="lab">Shared between decks · ' +
    L.length +
    ' card' +
    (L.length === 1 ? '' : 's') +
    ' short ' +
    copies +
    ' cop' +
    (copies === 1 ? 'y' : 'ies') +
    '</summary><p class="note" style="margin:4px 0">You own these, but not enough copies for every deck that uses them at once.</p>' +
    L.slice(0, 60)
      .map(
        m =>
          '<div class="dl libr"><button class="nm" data-act="card" data-n="' +
          esc(m.n) +
          '">' +
          esc(m.n) +
          ' <span class="note">' +
          esc(colDeckNames(m)) +
          '</span></button><span class="pr">own ' +
          m.own +
          ' / need ' +
          m.need +
          '</span></div>'
      )
      .join('') +
    '</details></div>'
  );
}
// Review row: a card you own whose copies your other decks use too ("Copy also in Deck B"). Only when the copies run out.
function colReviewChip(d, e) {
  if (!d || !e || typeof S === 'undefined' || isBasic(e.n)) return '';
  const own = colOwn(e.n);
  if (!own) return '';
  const m = colNeeds().get(keyOf(e.n)),
    others = m ? m.decks.filter(x => x.id !== d.id) : [];
  const used = others.reduce((a, x) => a + x.q, 0);
  if (!others.length || used + (e.q || 1) <= own) return '';
  return '<span class="chip warn colrv" title="You own ' + own + '; ' + esc(colDeckNames({decks: others})) + ' use' + (others.length === 1 ? 's' : '') + ' ' + used + '">Copy also in ' + (others.length === 1 ? esc(others[0].name) : others.length + ' decks') + '</span>';
}
// Buy List row (any list): already owned, or already on another list. x = the list entry; listId = the list it is on.
function colBuyChips(x, listId) {
  if (!x || !x.n || typeof S === 'undefined') return '';
  const own = colOwn(x.n),
    m = colNeeds().get(keyOf(x.n)),
    need = Math.max(m ? m.need : 0, x.q || 1),
    out = [];
  if (own > 0) {
    const enough = own >= need;
    out.push(
      '<span class="chip ' + (enough ? 'warn' : '') + ' colown" title="Copies in your Collection' + (m ? '; your decks use ' + m.need + ' together' : '') + '">' +
        (enough ? 'You own ' + own + ': enough' : 'You own ' + own + ' of ' + need) +
        '</span>'
    );
  }
  const also = (typeof buyGroups === 'function' ? buyGroups() : []).filter(g => g.id !== listId && g.list.some(y => keyOf(y.n) === keyOf(x.n)));
  if (also.length) out.push('<span class="chip colalso" title="' + esc(also.map(g => g.name).join(', ')) + '">Also on ' + (also.length === 1 ? esc(also[0].name) : also.length + ' lists') + '</span>');
  return out.join('');
}
// "Got it": the copies go into the Collection and the card leaves this list (other lists keep theirs).
function colAct(act, v, n) {
  if (act === 'col-mine') {
    colMine(n);
    return true;
  }
  if (act !== 'col-got') return false;
  const [lid, i] = String(v).split('|'),
    g = (typeof buyGroups === 'function' ? buyGroups() : []).find(x => x.id === lid) || (cur() && lid === cur().id ? {list: cur().want || [], deck: cur()} : null),
    w = g && g.list[+i];
  if (!w) return true;
  if (g.deck && hasCard(g.deck, w.n)) libTake(g.deck, [{n: w.n, q: w.q || 1}]); // bought for this deck: its own copy
  else libAdd(w.n, w.q || 1);
  g.list.splice(+i, 1);
  if (typeof toast === 'function') toast((w.q || 1) + '× ' + w.n + ' added to your Collection and taken off this list.');
  if (typeof touch === 'function') touch();
  render();
  return true;
}
function colGotBtn(listId, i, x) {
  return '<button class="btn sm" data-act="col-got" data-v="' + esc(listId) + '|' + i + '" title="You bought it: add ' + (x.q || 1) + ' to your Collection and take it off this list">Got it</button>';
}

// ---------- Collection by printing (Phase 09) ----------
// profile.owned = {library name: [{p: "set/cn", q}]}: which printing some of the owned copies are. The library's count stays
// the one total (every existing reader keeps working); copies with no row are "printing not recorded". Rows are only written
// by the player's own word: an import line "1 Sol Ring (SLD) 1988", a whole set added, or "This printing is one of mine" in
// the card window. A row never adds copies the total doesn't have: rows are trimmed to the total when read. Nothing guesses
// a printing. Older apps ignore the field; the profile version does not change.
function ownTidy(total, rows) {
  const m = new Map();
  (rows || []).forEach(r => {
    if (r && r.p && r.q > 0) m.set(r.p, (m.get(r.p) || 0) + Math.floor(r.q));
  });
  let left = Math.max(0, Math.floor(total) || 0);
  const out = [];
  for (const [p, q] of m) {
    const k = Math.min(q, left);
    if (k > 0) {
      out.push({p, q: k});
      left -= k;
    }
  }
  return {rows: out, unknown: left};
}
// Record up to q of the unrecorded copies as printing p. Returns {rows, took}.
function ownMark(total, rows, p, q) {
  const t = ownTidy(total, rows),
    took = Math.min(Math.max(0, q | 0), t.unknown),
    r = t.rows.slice();
  if (took) {
    const i = r.findIndex(x => x.p === p);
    if (i >= 0) r[i] = {p, q: r[i].q + took};
    else r.push({p, q: took});
  }
  return {rows: r, took};
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, {ownTidy, ownMark});

function ownedMap() {
  const P = S.profile;
  if (!P.owned || typeof P.owned !== 'object') P.owned = {};
  return P.owned;
}
const colLibKey = n => Object.keys(lib()).find(x => norm(x) === norm(n));
function ownOf(n) {
  const k = colLibKey(n);
  return k ? ownTidy(lib()[k], ownedMap()[k]) : {rows: [], unknown: 0};
}
// Record q owned copies of a card as one printing (only copies already counted; returns how many were recorded).
function ownNote(n, psc, pcn, q) {
  if (!n || !psc || !pcn) return 0;
  const k = colLibKey((find(n) || {n}).n);
  if (!k) return 0;
  const m = ownMark(lib()[k], ownedMap()[k], String(psc).toLowerCase() + '/' + String(pcn), q || 1);
  if (m.took) ownedMap()[k] = m.rows;
  return m.took;
}
// A card left the library: its rows go too.
function ownForget(k) {
  if (S.profile.owned) delete S.profile.owned[k];
}
const colPrintName = p => p.slice(0, p.indexOf('/')).toUpperCase() + ' ' + p.slice(p.indexOf('/') + 1);
// Collection row: "SLD 1988 ×2 · 1 not recorded" when any printing is recorded.
function colPrintNote(n) {
  const o = ownOf(n);
  if (!o.rows.length) return '';
  return ' <span class="note colprint">' + o.rows.map(r => esc(colPrintName(r.p)) + (r.q > 1 ? ' ×' + r.q : '')).join(', ') + (o.unknown ? ' · ' + o.unknown + ' not recorded' : '') + '</span>';
}
// Card window, under "Your library": the recorded printings and a way to say the printing shown is one of yours.
function colLibBoxPrints(c) {
  const o = ownOf(c.n),
    tot = o.unknown + o.rows.reduce((a, r) => a + r.q, 0);
  return (
    '<p class="note" style="margin:4px 0 0">' +
    (o.rows.length ? 'Printings: ' + o.rows.map(r => esc(colPrintName(r.p)) + (r.q > 1 ? ' ×' + r.q : '')).join(', ') + (o.unknown ? '; ' + o.unknown + ' not recorded' : '') + '. ' : tot ? 'Printing not recorded. ' : '') +
    '</p><div class="row"><button class="btn sm" data-act="col-mine" data-n="' + esc(c.n) + '" title="Pick a printing above, then tap: one of your copies is recorded as that printing (or one is added)">The printing shown is one of mine</button></div>'
  );
}
// "In your library" count of one printing (card window list).
function ownPrintQ(n, sc, cn) {
  const p = String(sc || '').toLowerCase() + '/' + String(cn || ''),
    r = ownOf(n).rows.find(x => x.p === p);
  return r ? r.q : 0;
}
function colMine(n) {
  const c = find(n),
    pk = S.pick && S.pick.sc && S.pick.cn ? S.pick : null;
  if (!c) return;
  if (!pk) {
    toast('Pick a printing in the list above first.');
    return;
  }
  if (!ownOf(c.n).unknown) libAdd(c.n, 1);
  const took = ownNote(c.n, pk.sc, pk.cn, 1);
  toast(took ? 'Recorded: one ' + c.n + ' is ' + colPrintName(String(pk.sc).toLowerCase() + '/' + pk.cn) + '.' : 'Could not record that printing.');
  touch();
  const b = $('#libbox');
  if (b) b.outerHTML = libBox(c);
  if ($('#prints') && S.prints) $('#prints').innerHTML = printsHtml();
  render();
}
