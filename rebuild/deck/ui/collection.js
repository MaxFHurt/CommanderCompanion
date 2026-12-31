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
// A deleted deck's copies stay in the Collection and are free: they are used before any copy is added, whatever printing they are
// (owner, 28 Dec). A copy counts as a deck's only while that deck still plays the card.
// {need: {key: copies}, has: {key: copies counted, the free ones included}, add: [{n, q}], reused: free copies this deck now takes}
const libRoot = d => d.libOf || d.id;
// The copies the Collection counts for a deck: {key: copies}, never more than it plays.
function libClaims(x, o) {
  const out = {},
    I = {};
  // counted before the full card data had arrived ("n:name"): the same card's key now
  Object.entries(x.libIn || {}).forEach(([k, q]) => {
    const y = /^[nu]:/.test(k) ? o.key(k.slice(2)) : k;
    I[y] = Math.max(I[y] || 0, q);
  });
  if (Object.keys(I).length) copyNeeds([x], {}, o).forEach((m, k) => I[k] > 0 && (out[k] = Math.min(I[k], m.need)));
  return out;
}
const wantQ = (d, o) => {
  const w = new Map();
  (d.want || []).forEach(x => w.set(o.key(x.n), (w.get(o.key(x.n)) || 0) + (x.q || 1)));
  return w;
};
// Copies in the Collection that no deck uses: Map key -> copies. decks = saved decks (what they play, less what is still on their
// Buy List); drafts = unsaved decks (only the copies already counted for them). Copies of one deck count together.
function libFree(decks, drafts, owned, o) {
  const free = new Map(),
    groups = new Map(),
    use = (x, k, q) => {
      const g = groups.get(libRoot(x)) || new Map();
      g.set(k, Math.max(g.get(k) || 0, q));
      groups.set(libRoot(x), g);
    };
  Object.keys(owned || {}).forEach(n => free.set(o.key(n), (free.get(o.key(n)) || 0) + owned[n]));
  (decks || []).forEach(x => {
    const w = wantQ(x, o);
    if (!x.example) copyNeeds([x], {}, o).forEach((m, k) => use(x, k, m.need - (w.get(k) || 0)));
  });
  (decks || []).concat(drafts || []).forEach(x => Object.entries(libClaims(x, o)).forEach(([k, q]) => use(x, k, q)));
  groups.forEach(g => g.forEach((q, k) => q > 0 && free.has(k) && free.set(k, free.get(k) - q)));
  free.forEach((q, k) => q <= 0 && free.delete(k));
  return free;
}
// Which deck has each copy (owner, 31 Dec: "Owned cards in a deck need to not be advertised to a player like they are available for
// use"). Copies already counted for a deck go to it; the rest go to the saved decks that play the card, those that had it last time
// first (prev), then the oldest deck. {key: {left: copies no deck uses, held: Map deck root -> copies, who: Map deck root -> deck}}
function libHold(decks, drafts, owned, o, prev) {
  const out = new Map(),
    names = new Map(),
    claims = new Map(),
    needs = new Map(),
    top = (M, r, k, q) => {
      const g = M.get(r) || new Map();
      g.set(k, Math.max(g.get(k) || 0, q));
      M.set(r, g);
    },
    give = (r, k, q) => {
      const h = out.get(k),
        n = h ? Math.min(h.left, q - (h.held.get(r) || 0)) : 0;
      if (n > 0) h.held.set(r, (h.held.get(r) || 0) + n), (h.left -= n);
    };
  Object.keys(owned || {}).forEach(n => {
    const k = o.key(n),
      h = out.get(k) || {left: 0, held: new Map()};
    h.left += +owned[n] || 0;
    out.set(k, h);
  });
  // new decks are put first in the list, so the oldest comes last
  const old = (decks || []).slice().reverse();
  old.concat(drafts || []).forEach(x => {
    if (!names.has(libRoot(x)) || x.id === libRoot(x)) names.set(libRoot(x), x);
    Object.entries(libClaims(x, o)).forEach(([k, q]) => top(claims, libRoot(x), k, q));
  });
  old.forEach(x => {
    if (x.example) return;
    const w = wantQ(x, o);
    copyNeeds([x], {}, o).forEach((m, k) => out.has(k) && top(needs, libRoot(x), k, m.need - (w.get(k) || 0)));
  });
  claims.forEach((g, r) => g.forEach((q, k) => give(r, k, q)));
  if (prev) needs.forEach((g, r) => g.forEach((q, k) => prev.has(k) && prev.get(k).held.has(r) && give(r, k, q)));
  needs.forEach((g, r) => g.forEach((q, k) => give(r, k, q)));
  out.forEach(h => (h.who = names));
  return out;
}
function libOffer(d, decks, owned, o) {
  const free = new Map(),
    want = o.all ? new Map() : wantQ(d, o),
    not = (!o.all && o.not) || {},
    seen = (!o.all && d.libSeen) || {},
    groups = new Map(),
    need = {},
    has = {},
    add = [];
  let reused = 0;
  Object.keys(owned || {}).forEach(n => free.set(o.key(n), (free.get(o.key(n)) || 0) + owned[n]));
  [d].concat(decks || []).forEach(x => {
    const r = libRoot(x),
      g = groups.get(r) || {};
    Object.entries(libClaims(x, o)).forEach(([k, q]) => (g[k] = Math.max(g[k] || 0, q)));
    groups.set(r, g);
  });
  const mine = groups.get(libRoot(d));
  groups.forEach(g => g !== mine && Object.entries(g).forEach(([k, q]) => free.set(k, (free.get(k) || 0) - q))); // left for this deck
  copyNeeds([d], {}, o).forEach((m, k) => {
    const q = m.need - (want.get(k) || 0);
    if (q <= 0 || not[k]) return;
    need[k] = q;
    const got = Math.min(q, Math.max(0, free.get(k) || 0));
    if (got) has[k] = got;
    reused += Math.max(0, got - (mine[k] || 0));
    if (q > got && q > (seen[k] || 0)) add.push({n: m.n, q: q - got});
  });
  return {need, has, add, reused};
}
// The saved deck this one is another copy of: the same commander and exactly the same cards.
function libTwin(d, decks, o) {
  const sig = x => JSON.stringify([...copyNeeds([x], {}, o)].map(([k, m]) => k + ':' + m.need).sort()),
    s = sig(d);
  return (decks || []).find(x => x !== d && x.id !== d.id && !x.example && libRoot(x) !== d.id && sig(x) === s) || null;
}
if (typeof module !== 'undefined' && module.exports) module.exports = {copyNeeds, copyShared, libOffer, libFree, libHold, libTwin};

// ---------- app side ----------
const COLX = {v: -1, M: null, sig: ''};
function colNeeds() {
  if (typeof S === 'undefined' || !S.profile) return new Map();
  const sig = (S.libV || 0) + '#' + DBINFO.count + '#' + S.profile.decks.map(d => d.id + ':' + (d.updatedAt || 0)).join(',') + '#' + Object.keys(lib()).length;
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
// Copies no deck uses (ui: "Free" in the Collection, "Use yours" on a deck's Buy List).
function colFree() {
  const M = colNeeds();
  if (colFree.m !== M) {
    colFree.m = M; // worked out again whenever the decks or the Collection change
    colFree.f = libFree(S.profile.decks, libDecks().filter(d => !S.profile.decks.includes(d)), lib(), libOpt());
  }
  return colFree.f;
}
// The copies as they are placed now. Looked at once per piece of work: a card check asks for it thousands of times.
const HOLD = {fresh: false, sig: '', H: null, lv: -1, v: 0, sets: new Map()};
function colHold() {
  if (HOLD.fresh && HOLD.lv === S.libV) return HOLD;
  HOLD.fresh = true;
  HOLD.lv = S.libV;
  Promise.resolve().then(() => (HOLD.fresh = false));
  const D = S.profile.decks,
    X = libDecks().filter(d => !D.includes(d)),
    sig = (S.libV || 0) + '#' + DBINFO.count + '#' + D.map(d => d.id + ':' + (d.updatedAt || 0) + ':' + (d.libOf || '')).join() + '#' + X.map(d => d.id).join() + '#' + Object.keys(lib()).length + '#' + (HOLD.claim || 0);
  if (HOLD.sig !== sig || !HOLD.H) {
    HOLD.prev = HOLD.n === DBINFO.count ? HOLD.H : null; // card keys change when the full data arrives
    HOLD.n = DBINFO.count;
    HOLD.sig = sig;
    HOLD.H = libHold(D, X, lib(), libOpt(), HOLD.prev);
    HOLD.v++;
  }
  return HOLD;
}
// Copies of a card this deck can use: its own and the ones no deck uses. No deck (null): only the ones no deck uses.
function colAvail(n, d) {
  const h = colHold().H.get(keyOf(n));
  return h ? h.left + ((d && h.held.get(libRoot(d))) || 0) : 0;
}
// {s: the owned cards (names as ownSet has them) with a copy this deck can use, busy: the others, as one text}. The same object as
// long as it holds the same cards, so nothing that was worked out from it is thrown away for nothing.
function colOwnSet(d) {
  const H = colHold(),
    r = (d && libRoot(d)) || '',
    was = H.sets.get(r);
  if (was && was.v === H.v) return was;
  const s = new Set(),
    busy = [];
  Object.keys(lib()).forEach(n => {
    const h = H.H.get(keyOf(n));
    if (h && h.left + (h.held.get(r) || 0) > 0) s.add(norm(n));
    else busy.push(norm(n));
  });
  const b = busy.sort().join('|'),
    same = was && was.busy === b && was.s.size === s.size && [...s].every(n => was.s.has(n)),
    x = same ? was : {s, busy: b};
  x.v = H.v;
  H.sets.set(r, x);
  return x;
}
// "Yours is in Kozilek": an owned card whose copies are all in other decks. '' when there is a copy to use, or none owned.
function colBusyText(n, d) {
  if (isBasic(n) || !colOwn(n) || colAvail(n, d) > 0) return '';
  const h = colHold().H.get(keyOf(n)),
    L = h ? [...h.held.keys()].map(r => (h.who.get(r) || {}).name || 'another deck') : [];
  return L.length ? (colOwn(n) > 1 ? 'Yours are in ' : 'Yours is in ') + L.slice(0, 2).join(', ') + (L.length > 2 ? ' +' + (L.length - 2) + ' more' : '') : '';
}
function colBusyChip(n, d) {
  const t = colBusyText(n, d);
  return t ? '<span class="chip colbusy" title="Every copy you own is in another deck, so this deck needs one more">' + esc(t) + '</span>' : '';
}
// The owned mark on a suggested card: yours to use, or where your copy is.
const ownChip = (n, d) => (colAvail(n, d) > 0 && !isBasic(n) ? '<span class="chip good">You own this</span>' : colBusyChip(n, d));
const colFreeSum = () => [...colFree().values()].reduce((a, q) => a + q, 0);
// How many copies come free when this deck is deleted.
function colFreedBy(id) {
  const rest = S.profile.decks.filter(d => d.id !== id),
    after = libFree(rest, libDecks().filter(d => !S.profile.decks.includes(d)), lib(), libOpt());
  return [...after.values()].reduce((a, q) => a + q, 0) - colFreeSum();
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
    fr = own ? colAvail(n, null) : 0,
    L = colDecksOf(n, notId);
  if (!own && !L.length) return '';
  return (
    '<span class="indk"' + (L.length ? ' title="' + esc(colDeckNames({decks: L})) + '"' : '') + '>' +
    (own ? '<b>Own ' + own + (L.length ? (fr ? ', ' + fr + ' free' : ', none free') : '') + '</b>' : '') +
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
    HOLD.claim = (HOLD.claim || 0) + 1;
    HOLD.fresh = false;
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
// Waits for the full card data: without it the copies counted for the decks can't be matched to their cards.
function libAskFor(id, next) {
  const d = S.profile.decks.find(x => x.id === id);
  if (S.noAsk || askConfirm.pending || DBINFO.source === 'starter' || !libDeckDone(d)) return false;
  const first = !d.libSeen && !d.libIn,
    O = libCheck(d);
  libAskFor.reused = O.reused;
  if (!O.add.length) {
    if (first && O.reused) toast(d.name + ' uses ' + O.reused + ' free ' + (O.reused === 1 ? 'copy' : 'copies') + ' from your Collection.');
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
  const m = colNeeds().get(keyOf(n)),
    fr = colFree().get(keyOf(n)) || 0,
    free = fr ? ' <span class="chip good colfree" title="No deck uses ' + (fr === 1 ? 'this copy' : 'these copies') + '. Your next deck takes ' + (fr === 1 ? 'it' : 'them') + ' before new ones are added.">' + (m || fr > 1 ? fr + ' free' : 'Free') + '</span>' : '';
  if (!m) return free;
  return free + (m.short > 0
    ? ' <span class="chip warn" title="Your decks use ' + m.need + ' copies together: ' + esc(colDeckNames(m)) + '">Short ' + m.short + ' for ' + m.decks.length + ' deck' + (m.decks.length === 1 ? '' : 's') + '</span>'
    : ' <span class="chip" title="' + esc(colDeckNames(m)) + '">In ' + (m.decks.length > 2 ? m.decks.length + ' decks' : m.decks.map(x => esc(x.name)).join(', ')) + '</span>');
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
  const at = S.profile.decks.find(d => d.id === listId) || null,
    busy = colBusyChip(x.n, at);
  if (busy) out.push(busy);
  else if (own > 0) {
    const enough = colAvail(x.n, at) >= (x.q || 1);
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
  if (act !== 'col-got' && act !== 'col-use') return false;
  const [lid, i] = String(v).split('|'),
    g = (typeof buyGroups === 'function' ? buyGroups() : []).find(x => x.id === lid) || (cur() && lid === cur().id ? {list: cur().want || [], deck: cur()} : null),
    w = g && g.list[+i];
  if (!w) return true;
  if (act === 'col-use') {
    // a copy no deck uses is already in the Collection: it becomes this deck's, and none is added
    const k = keyOf(w.n);
    if (hasCard(g.deck, w.n)) (g.deck.libIn = g.deck.libIn || {})[k] = (g.deck.libIn[k] || 0) + (w.q || 1);
    g.list.splice(+i, 1);
    toast('Using your free ' + w.n + '. It is off this deck’s Buy List.');
    touch();
    render();
    return true;
  }
  if (g.deck && hasCard(g.deck, w.n)) libTake(g.deck, [{n: w.n, q: w.q || 1}]); // bought for this deck: its own copy
  else libAdd(w.n, w.q || 1);
  g.list.splice(+i, 1);
  if (typeof toast === 'function') toast((w.q || 1) + '× ' + w.n + ' added to your Collection and taken off this list.');
  if (typeof touch === 'function') touch();
  render();
  return true;
}
function colGotBtn(listId, i, x) {
  if (S.profile.decks.some(d => d.id === listId) && (colFree().get(keyOf(x.n)) || 0) >= (x.q || 1))
    return '<button class="btn sm" data-act="col-use" data-v="' + esc(listId) + '|' + i + '" title="No deck uses your copy: use it here instead of buying another">Use yours</button>';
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
