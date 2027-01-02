function viewProfile() {
  const P = S.profile;
  return (
    // V4 Phase 11 (owner, 6 Dec): one Profile & Backups page; the player profile itself (name, avatar, achievements) is the
    // game's, opened from here; this device's Deck Builder settings are named so they aren't mixed up with the game's Settings
    '<section class="panel"><div class="ph"><h2>Profile &amp; Backups</h2><small>' +
    'Saved in this browser' +
    '</small><button class="btn sm" data-act="settings" style="margin-left:auto">Deck Builder settings</button></div>' +
    ccRecordHtml() +
    '<div class="grp" style="max-width:420px"><label class="lab" for="p-name">Player name</label><input type="text" id="p-name" value="' +
    esc(P.name) +
    '" maxlength="40"' +
    (ccName() ? ' readonly title="Your name is set in your player profile"' : '') +
    '></div>' +
    playersHtml() +
    '</section>' +
    backupPanel()
  );
}
// Settings (owner, 10 Nov: "any irrelevant data needs to go off the profile page"): the upgrade engine and the card data are
// about this device, not the player, so they sit in a pop-up opened from the Profile header. The saved-decks list left the
// page too: the Decks page lists, opens and deletes decks.
function settingsHtml() {
  return (
    '<div class="panel" role="dialog" aria-label="Deck Builder settings" id="settings-pop"><div class="ph"><h2>Deck Builder settings</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    // owner, 24 Oct ("is it possible to recover where we were?"): the engine from before the engine change (0.9.3) stays
    // selectable on this device; every version is also kept in the project history
    '<section class="grp"><div class="ph"><h3>Upgrade engine</h3><small>This device</small></div><p class="note" style="margin:0;max-width:75ch">Which engine picks your upgrades and builds generated decks. <b>Current</b> reads every card’s rules and knows more deck plans. <b>Classic</b> picks the way the app did before the engine change. Your decks are not changed; the upgrade lists are worked out again.</p><div class="row">' +
    [
      ['new', 'Current'],
      ['old', 'Classic']
    ]
      .map(
        ([k, label]) =>
          '<button class="btn' +
          (engineMode() === k ? ' pri' : '') +
          '" data-act="engine-mode" data-v="' +
          k +
          '" aria-pressed="' +
          (engineMode() === k) +
          '">' +
          label +
          '</button>'
      )
      .join('') +
    '</div></section>' +
    '<section class="grp"><div class="ph"><h3>Card database</h3><small>' +
    (DBINFO.source === 'full'
      ? DBINFO.count.toLocaleString() +
        ' cards · Scryfall data from ' +
        esc(DBINFO.when) +
        (priceStamp() ? ' · prices ' + esc(priceStamp()) : '')
      : DBINFO.count + '-card starter library') +
    '</small></div>' +
    cardLogHtml() +
    '<p class="note" style="margin:0;max-width:75ch">' +
    (DBINFO.source === 'full'
      ? 'Card text, prices, legality and artwork come from Scryfall. Once a day the app checks Magic’s release calendar and downloads fresh card data only when a new set or Secret Lair drop has released' +
        ((lsGet('dc.relSig') || {}).name
          ? ' (latest seen: ' + esc(lsGet('dc.relSig').name) + ', ' + esc(lsGet('dc.relSig').latest) + ')'
          : '') +
        '. Prices come from tcgplayer.com and update every day at 4:00 a.m. Eastern' +
        (priceStamp() ? ' (these were taken ' + esc(priceStamp()) + ')' : '') +
        '.'
      : 'The app downloads the full card list from Scryfall the first time it opens, then refreshes it whenever a new set or Secret Lair drop releases. Until that finishes it uses a small built-in starter library with estimated prices.') +
    (DBINFO.err ? ' <span class="unk">The last update failed (' + esc(DBINFO.err) + ').</span>' : '') +
    '</p>' +
    '<div class="row"><button class="btn pri" data-act="db-update">Update card data now</button></div>' +
    '<p class="note" style="margin:0">If the automatic update keeps failing, download <b>Oracle Cards</b> from <a href="https://scryfall.com/docs/api/bulk-data" target="_blank" rel="noopener">scryfall.com/docs/api/bulk-data</a> and load the file here:</p><div class="row"><input type="file" id="db-file" accept=".json,application/json" style="max-width:340px"></div></section></div>'
  );
}
function openSettings() {
  S.settingsOpen = true;
  setModal(settingsHtml());
  $('#modal').hidden = false;
}
// The deck editor fills what is left of the screen, and its panes scroll inside themselves.
// One-pane (tabbed) layout for phones in portrait and narrow tablets in portrait; two panes whenever there is room side by side.
// counterspells and protection in a deck, from both card readings (jobsShown); worked out only when the stats are drawn
function shownJobs(d) {
  const out = {counter: 0, protect: 0};
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c) return;
    const js = jobsShown(c);
    for (const r in out) if (js.has(r)) out[r] += e.q;
  });
  return out;
}
function isNarrow() {
  const w = innerWidth,
    h = innerHeight;
  return w < 700 || (h > w && w < 900) || (w > h && h < 560);
} // phones held sideways too
// sideways phones: the page scrolls (fitWork leaves the work area its natural height), not boxes inside it
const phoneLand = () => innerWidth > innerHeight && innerHeight < 560;
// A phone held upright (owner's iPhone, 18 Oct): the deck panel's buttons left the card list little or no room in a fixed-height
// box (none at all with large text), so the page scrolls instead, as on a phone held sideways. iPad and desktop keep the box.
const phoneTall = () => innerWidth < 500 && innerHeight > innerWidth;
function safeBottom() {
  // the home bar's height on iPad and iPhone (0 elsewhere), read from a probe
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(p);
  const b = parseFloat(getComputedStyle(p).paddingBottom) || 0;
  p.remove();
  return b;
}
function fitWork() {
  const w = document.querySelector('.work'),
    app = document.querySelector('.app');
  if (!w) return;
  if (phoneLand()) {
    w.style.height = '';
    return;
  }
  if (app) app.classList.toggle('flow', phoneTall());
  if (phoneTall()) {
    w.style.height = '';
    return;
  }
  const vh = Math.min(innerHeight, (window.visualViewport && visualViewport.height) || innerHeight);
  // the work area ends above the iPad's home bar (safe area), so its frame's lower edge stays on the screen
  w.style.height =
    Math.max(vh < 480 ? 300 : 200, Math.round(vh - w.getBoundingClientRect().top - scrollY - (vh < 520 ? 6 : 12) - safeBottom())) + 'px';
}
// Online profile (owner, 2 Nov; 13 Dec): putting the app away saves the edits to the online copy, and opening the
// Deck Builder or coming back to it pulls the other devices' changes in (combined with this device's when both changed;
// see src/app/sync-merge.js). Only when this device is linked (signed in, or a profile key in Settings).
let deckWasOpen = false;
const linkedOnline = () => {
  try {
    return !!localStorage.getItem('cc-online-profile');
  } catch (e) {
    return false;
  }
};
async function takeSynced(state) {
  if (!['loaded', 'merged', 'loaded-game'].includes(state)) return;
  let p = lsGet(PROF.key);
  const rec = await profDb('readonly', st => st.get('profile')).catch(() => null);
  if (rec && rec.profile && Array.isArray(rec.profile.decks) && (rec.rev || 0) > ((p && p.saveRev) || 0)) p = Object.assign(rec.profile, {saveRev: rec.rev}); // no room in local storage
  if (!p || !Array.isArray(p.decks) || (p.saveRev || 0) <= PROF.rev) return; // an edit made meanwhile is saved already, with the synced decks under it
  const kept = () => undoSnap().replace(/"saveRev":\d+/, ''),
    was = kept(); // prices are left out (undoSnap): a price from the other device is no news
  if (PROF.dirty) {
    // edits made while the sync ran: keep them on top of the synced decks, and save them with the next sync
    mergeProfile(p);
    persist();
    render();
  } else adoptProfile(p);
  if (kept() !== was) toast('Updated from your other device.');
}
function pushDeckEdits() {
  if (!linkedOnline()) return pricesFree();
  persist()
    .then(() => import(new URL('../src/app/online-profile.js', location.href).href))
    .then(m => m.pushProfileNow())
    .then(takeSynced)
    .catch(() => {}) // offline: it saves next time
    .then(pricesFree);
}
// This device's prices join the save once the other devices' have come in (storage.js priceShare).
function pricesFree() {
  if (!SHARE.hold) return;
  SHARE.hold = false;
  priceSoon();
}
setTimeout(pricesFree, 20000);
let syncAwayAt = 0;
// opening the Deck Builder, or coming back to it after half a minute away: pull, then save
function syncDeckPage() {
  if (!linkedOnline() || (syncAwayAt && Date.now() - syncAwayAt < 30000)) return;
  syncAwayAt = 0;
  pushDeckEdits();
}
// Two devices open at once (owner, 26 Dec: "I need flawless sync across devices"): an edit goes up a few seconds after it is
// made, and a deck being worked on takes the other device's changes about once a minute, so neither goes on from an old copy.
// Nothing happens over a running build, an open window or a box being typed in.
const LIVE = {t: 0, at: 0, tap: 0};
function liveSync() {
  if (document.hidden || !linkedOnline()) return;
  if (window.deckBusy && window.deckBusy()) return void liveSoon(10000);
  if (textBox(document.activeElement)) return void liveSoon(10000);
  LIVE.at = Date.now();
  pushDeckEdits();
}
function liveSoon(ms) {
  clearTimeout(LIVE.t);
  LIVE.t = setTimeout(liveSync, ms);
}
addEventListener('pointerdown', () => (LIVE.tap = Date.now()), {passive: true, capture: true});
setInterval(() => {
  // only while the player is here: a page left open on a table does not download the save every minute
  if (Date.now() - LIVE.tap < 180000 && Date.now() - LIVE.at > 60000) liveSync();
}, 15000);
// A text box the player types in (not a button, checkbox or slider), inside the page or a window
function textBox(a) {
  return !!(a && a.closest && a.closest('#main') && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|file|color|image|hidden)$/i.test(a.type || ''))));
}
// which box had focus, by a description that survives the redraw (id, else its kind and place among the page's boxes)
function focusSnap() {
  const a = document.activeElement;
  if (!textBox(a)) return null;
  const all = [...document.querySelectorAll('#main input, #main textarea')].filter(textBox),
    sig = x => [x.tagName, x.id, x.name, x.dataset.act || '', x.dataset.k || '', x.placeholder || ''].join('|');
  const s = sig(a);
  const dl = a.closest('.dd') && a.closest('.dd').querySelector('.ddl');
  return {id: a.id, sig: s, nth: all.filter(x => sig(x) === s).indexOf(a), v: a.value, s0: a.selectionStart, s1: a.selectionEnd, open: !!(dl && !dl.hidden)};
}
function focusBack(f) {
  if (!f) return;
  const all = [...document.querySelectorAll('#main input, #main textarea')].filter(textBox),
    sig = x => [x.tagName, x.id, x.name, x.dataset.act || '', x.dataset.k || '', x.placeholder || ''].join('|');
  const el = (f.id && document.getElementById(f.id)) || all.filter(x => sig(x) === f.sig)[f.nth];
  if (!el) return;
  if (el !== document.activeElement) {
    if (el.value !== f.v) el.value = f.v; // what the player typed stays, even if the page had not stored it yet
    try {
      el.focus({preventScroll: true});
      if (f.s0 != null) el.setSelectionRange(f.s0, f.s1);
    } catch (e) {}
  }
  // a search box whose list was open opens it again
  if (f.v && f.open && el.closest('.dd')) el.dispatchEvent(new Event('input', {bubbles: true}));
}
document.addEventListener('keydown', () => (render.key = Date.now()), true);
document.addEventListener('input', () => (render.key = Date.now()), true);
function render() {
  // A redraw from work finishing in the background (upgrades measured, health fixes found, prices) waits while a search's
  // list of cards is open: redrawing then closed the list under the finger, so a tapped card was missed or the tap landed
  // on what was underneath (owner, 8 Nov, iPhone and iPad). A redraw from a tap or a key goes ahead at once.
  // Owner, 10 Nov: the same for typing: "entered text boxes closing while I'm typing and you have to reselect the box". A
  // background redraw waits while a text box has focus and a key was pressed in the last 3 s (up to 15 s), and any redraw puts
  // the box back as it was: focused, with its text and the cursor where it was (renderFocusKeep).
  clearTimeout(render.wait);
  const ddl = [...document.querySelectorAll('#main .ddl')].some(x => !x.hidden),
    typing = textBox(document.activeElement) && Date.now() - (render.key || 0) < 3000;
  if (!window.event && (ddl || typing)) {
    render.since = render.since || Date.now();
    if (Date.now() - render.since < 15000) {
      render.wait = setTimeout(render, 400);
      return;
    }
  }
  render.since = 0;
  const fk = focusSnap();
  if (deckWasOpen && !S.open) pushDeckEdits();
  libAskClosed(); // a finished deck that was closed: add its cards to the Collection? (ui/collection.js)
  if (S.open && cur()) {
    repairPrecPrints(cur());
    if (!PIN_SEEN.has(cur().id)) {
      PIN_SEEN.add(cur().id);
      pinPrints(cur()).then(pinPrices);
    }
  }
  deckWasOpen = !!S.open;
  // Scroll positions survive a redraw. If the list is briefly shorter (still being worked out), the wanted position is
  // carried for a few redraws until the full list is back.
  const keep = {},
    wn = {};
  document.querySelectorAll('[data-keep]').forEach(el => {
    const w = +el.dataset.want || 0,
      n = +el.dataset.wn || 0;
    keep[el.id] = w && n < 4 ? Math.max(w, el.scrollTop) : el.scrollTop;
    wn[el.id] = w && n < 4 ? n + 1 : 0;
  });
  if (UNDO.base == null) UNDO.base = undoSnap();
  S.profile.decks.forEach(d => {
    if (!VLAST.has(d.id)) VLAST.set(d.id, cardsSig(d));
  });
  if (S.view === 'home') S.view = 'decks'; // V4 Phase 11: the Deck Builder's own home page is retired; the app home replaces it
  if (typeof recsRenew === 'function') recsRenew(cur(), !!(cur() && S.view === 'decks' && S.open && S.tab === 'up')); // a new visit to Upgrades: a list from the deck as it is now (ui/library.js)
  navHtml();
  const m = $('#main');
  document.querySelector('.top').classList.toggle('home', S.view === 'home');
  document.querySelector('.app').classList.toggle('home', S.view === 'home');
  // card pictures load as they come into view (owner, 12 Nov: "the card images in the deck list are taking forever to load"):
  // a 100-card list asked for every picture at once (about 15 MB of art crops on a phone), so the rows on screen waited behind
  // the rest, and each redraw while data arrives started the queue again
  // pictures already on screen are kept: the old <img> nodes (loaded and decoded) are put back in place of the new ones with the same
  // address, so a redraw does not make the phone decode or ask for them again
  let html = (
    S.view === 'decks'
        ? viewDecks()
        : S.view === 'search'
          ? viewSearch()
          : S.view === 'profile'
            ? viewProfile()
            : S.view === 'buy'
              ? viewBuy()
              : S.view === 'library'
                ? viewLibrary()
                : viewDeck()
  ).replace(/<img (?![^>]*\bloading=)/g, '<img loading="lazy" decoding="async" ');
  // a Back button on every page (owner, 1 Nov); an open deck has its own "All decks"
  if (S.view !== 'home' && !(S.view === 'decks' && S.open && cur()))
    html = '<div class="row backrow"><button class="btn sm" data-act="go-back">← Back</button></div>' + html;
  // the same page again changes in place, with the screen held still (ui/redraw.js); another page or tab is written fresh
  const spot = [S.view, S.view === 'decks' && S.open && cur() ? cur().id + '|' + (S.tab || '') : '', isNarrow()].join('|'),
    same = render.spot === spot && m.firstElementChild,
    held = same && rdHold(m);
  render.spot = spot;
  if (same) patchHtml(m, html);
  else {
    const oldImgs = new Map();
    m.querySelectorAll('img[src]').forEach(im => {
      if (!im.complete || !im.naturalWidth) return;
      const k = im.getAttribute('src');
      (oldImgs.get(k) || oldImgs.set(k, []).get(k)).push(im);
    });
    m.innerHTML = html;
    rdStamp(m);
    if (oldImgs.size)
      m.querySelectorAll('img[src]').forEach(im => {
        const q = oldImgs.get(im.getAttribute('src'));
        if (!q || !q.length) return;
        const o = q.shift();
        for (const at of [...o.attributes]) if (!im.hasAttribute(at.name)) o.removeAttribute(at.name);
        for (const at of [...im.attributes]) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
        im.replaceWith(o);
      });
  }
  trackSpot();
  m.style.display = 'flex';
  m.style.flexDirection = 'column';
  m.style.gap = S.view === 'home' ? '10px' : '16px';
  document.querySelector('.app').classList.toggle('narrow', isNarrow());
  document.querySelector('.app').classList.toggle('editing', S.view === 'decks' && S.open && !!cur());
  fitWork();
  for (const id in keep) {
    const el = document.getElementById(id);
    if (el && keep[id]) {
      el.scrollTop = keep[id];
      if (el.scrollTop < keep[id] - 2) {
        el.dataset.want = keep[id];
        el.dataset.wn = wn[id];
      }
    }
  }
  pagePlace(); // the upgrade page you were on (ui/upgrades.js)
  loadPop(); // what is still being worked out (ui/base.js)
  healthFill(); // the Health tab's fixes (ui/health.js)
  focusBack(fk);
  if (held) held();
  // the Settings pop-up shows live card-data progress: draw it again with the page (the file box keeps a chosen file)
  if (S.settingsOpen && !$('#modal').hidden && $('#settings-pop') && !(document.activeElement && document.activeElement.id === 'db-file'))
    setModal(settingsHtml());
  else if (S.settingsOpen && $('#modal').hidden) S.settingsOpen = false;
  // the setup pop-up for a new empty deck follows the deck's choices (not while typing in its search, or over another pop-up)
  if (S.setup) {
    const sd = cur(), ae = document.activeElement;
    if (!sd || sd.id !== S.setup.id || S.view !== 'decks' || !S.open) S.setup = null;
    else if ($('#modal').hidden || $('#setup-pop')) { if (!(ae && ae.id === 'su-q' && $('#setup-pop'))) openSetup(); }
  }
  watchSoon();
  ensureTheme();
  ensureEdh();
  ensureSetCards(S.view === 'decks' && S.open ? cur() : null);
}
// "I don't have this card" (owner, 18 Oct): the cards that do the same job (the alternatives' rule, at any price your deck's
// level allows; cards you own always count), each measured in this deck with the card swapped out; the ones you own are listed
// first. Owner, 10 Nov: they are this card's own variations, "other variations of the same mechanic with similar mana costs":
// ranked by how alike they are (engine likeness: what the card does and hits, its speed and mana value), then by the deck score,
// so each card gets its own list. It thinks first and shows the list once, complete.
// o.cap: a price limit of its own (ui/cheaper.js); o.light: no measuring in the deck (quick, for a whole-deck version)
function noHaveList(d, n, o) {
  o = o || {};
  const c = find(n);
  if (!c) return [];
  const ctx = ctxOf(d),
    same = sameJobAs(c, d, ctx),
    own = ownSet(),
    dis = new Set((d.dismissed || []).map(norm)),
    e = o.light ? null : evalFor(d),
    ar = o.light ? null : apexFor(d),
    q = (entryOf(d, n) || {q: 1}).q;
  // the price limit: the deck's upgrade settings when it has them (12 Dec: the deck's price level never limits), else its level
  const US = typeof upSetOf === 'function' ? upSetOf(d) : null,
    cap = o.cap != null ? o.cap : US ? (US.max != null ? US.max : Infinity) : TIERS[d.tier] && isFinite(TIERS[d.tier].cap) ? TIERS[d.tier].cap : Infinity,
    land = !!tags(c).land;
  // a land you don't have (owner, 12 Dec: "a land that offered the same color should be shown to the player, even if they are
  // not as good of a land"): any land making at least one of its colours in this deck counts, basics included, most colours
  // shared first
  const lcols = land ? [...landColors(c)].filter(k => ctx.ident.includes(k)) : [],
    share = x => (lcols.length ? lcols.filter(k => landColors(x).has(k)).length : landColors(x).size ? 0 : 1),
    landOk = x => !!tags(x).land && share(x) > 0;
  const P = LIB.filter(
    x =>
      x._n !== c._n &&
      (!isBasic(x.n) || (land && landOk(x))) &&
      legalIn(x, d.format) &&
      x.ci.every(k => ctx.ident.includes(k) || !ctx.ident.length) &&
      mustOk(x, d) &&
      !dis.has(x._n) &&
      (!hasCard(d, x.n) || (land && isBasic(x.n))) &&
      !(o.skip && o.skip.has(x._n)) &&
      (o.min == null || own.has(x._n) || (x.p != null && x.p >= o.min)) &&
      x.n !== d.commander &&
      x.n !== d.partner &&
      (own.has(x._n) || isBasic(x.n) || (x.p != null && x.p < cap)) &&
      (land ? landOk(x) : same(x))
  )
    .map(x => {
      const r = ctx.edh && edhOf(ctx.edh.map, x);
      return {
        c: x,
        like: land ? share(x) / Math.max(1, lcols.length) : likeness(c, x),
        g:
          (own.has(x._n) ? 5 : 0) +
          (r ? 10 * r.inc + 4 * Math.max(0, r.syn) : 0) +
          (x.r ? Math.max(0, 1 - Math.log(x.r + 1) / Math.log(40000)) : 0) +
          0.2 * baseScore(x, d, ctx).s
      };
    })
    .filter(y => land || y.like > 0)
    // the closest variations first; among equally close cards, the ones players run and the deck likes
    .sort((a, b) => b.like + 0.04 * b.g - (a.like + 0.04 * a.g))
    .slice(0, 30);
  const fd = land && e && e.exact != null ? freshDelta(d, ar) : null;
  return P.map(y => ({
    n: y.c.n,
    p: y.c.p,
    own: own.has(y.c._n),
    q,
    dScore: e && e.exact != null ? (land ? fd(n, y.c.n) : swapScore(d, e, ar, n, y.c.n, q)) : null,
    g: y.g,
    like: y.like
  })).sort((a, b) =>
    land
      ? b.like - a.like || (b.dScore ?? -1e9) - (a.dScore ?? -1e9) || b.g - a.g
      : b.like + 0.3 * Math.tanh(2 * (b.dScore || 0)) - (a.like + 0.3 * Math.tanh(2 * (a.dScore || 0)))
  );
}
function openNoHave(n) {
  const d = cur(),
    c = find(n);
  if (!d || !c) return;
  S.modalCard = null;
  S.noHave = n;
  const job = mainJob(n);
  const head =
    '<div class="panel" role="dialog" aria-label="Without ' +
    esc(n) +
    '"><div class="ph"><h2>Without ' +
    esc(n) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>';
  setModal(
    head + '<p class="note think" role="status">Thinking… measuring every card that does the same job in your deck</p></div>');
  $('#modal').hidden = false;
  setTimeout(() => {
    if (cur() !== d || $('#modal').hidden || S.noHave !== n) return;
    let L = [];
    try {
      L = noHaveList(d, n);
    } catch (err) {
      console.error(err);
    }
    if (S.noHave !== n || $('#modal').hidden) return;
    const mine = L.filter(a => a.own).slice(0, 3),
      rest = L.filter(a => !mine.includes(a)).slice(0, 8),
      lab = job
        ? JOB_LABEL[job] || job
        : tags(c).land
          ? 'a land making the same colors'
          : 'a ' + mainType(c).toLowerCase() + ' for the same part of your plan';
    const row = a => {
      const ac = find(a.n);
      return (
        '<div class="opt alt"><button class="sw in" data-act="card" data-n="' +
        esc(a.n) +
        '">' +
        (ac ? '<img alt="" src="' + artFor(ac, {pid: ac.id}) + '">' : '<span></span>') +
        '<span>' +
        (a.q > 1 ? a.q + '× ' : '') +
        esc(a.n) +
        printTag(ac) +
        '</span><em>' +
        money(ac) +
        '</em></button><div class="row">' +
        (a.dScore != null ? scoreChip(a.dScore) : '') +
        ownChip(a.n, d) +
        (ac && ac.gc ? '<span class="chip gc">GC</span>' : '') +
        '</div><div class="row">' +
        (a.own ? '' : upBuyBtn(d, a.n)) +
        '<button class="btn pri sm" data-act="nh-swap" data-v="' +
        esc(n) +
        '" data-n="' +
        esc(a.n) +
        '" style="margin-left:auto">Swap in</button></div></div>'
      );
    };
    const cap =
      TIERS[d.tier] && isFinite(TIERS[d.tier].cap)
        ? ' under your ' + TIERS[d.tier].label + ' limit ($' + TIERS[d.tier].cap + ')'
        : '';
    setModal(
      head +
      '<p class="note" style="margin:0 0 8px">Cards that do the same job as ' +
      esc(n.split(' // ')[0]) +
      ' (' +
      esc(lab) +
      ')' +
      cap +
      ', each measured in your deck in its place, best first. Cards you own count at any price.</p>' +
      (mine.length
        ? '<div class="grp"><span class="lab">In your collection</span><div class="alts">' + mine.map(row).join('') + '</div></div>'
        : '') +
      (rest.length
        ? '<div class="grp"><span class="lab">Best replacements</span><div class="alts">' +
          rest.map(row).join('') +
          '</div></div>'
        : '') +
      (!mine.length && !rest.length
        ? '<p class="note" style="margin:0">No other card' + cap + ' does the same job in this deck’s colors.</p>'
        : '') +
      '</div>');
  }, 40);
}
function ctlHtml(n) {
  const d = cur(),
    e = d && d.cards.find(x => x.n === n);
  if (!e) return '';
  return (
    '<span class="lab">In this deck</span><div class="row"><span class="qty"><button data-act="dec" data-n="' +
    esc(n) +
    '" aria-label="Remove one copy">−</button><span>' +
    e.q +
    '</span><button data-act="inc" data-n="' +
    esc(n) +
    '" aria-label="Add one copy"' +
    (e.q >= copyLimit(d, find(n)) ? ' disabled style="opacity:.35"' : '') +
    '>+</button></span>' +
    '<button class="btn' +
    (e.l ? ' gold' : '') +
    '" data-act="lock" data-n="' +
    esc(n) +
    '" title="A locked card is never suggested as a cut" aria-pressed="' +
    !!e.l +
    '">' +
    (e.l ? 'Locked · tap to unlock' : 'Lock card') +
    '</button><button class="btn danger" data-act="rm" data-n="' +
    esc(n) +
    '">Remove from deck</button>' +
    (isBasic(n) || d.commander === n || d.partner === n
      ? ''
      : !colAvail(n, d)
        ? '<button class="btn" data-act="no-have" data-n="' + esc(n) + '">Find a replacement</button>'
        : '') +
    '</div>' +
    (isBasic(n) ? '' : '<div class="row">' + ownTog(n) + '</div>') +
    (typeof cheapHtml === 'function' ? cheapHtml(d, n) : '') // cheaper picks for a pricey card (ui/cheaper.js)
  );
}
function switchCommander(d, n) {
  const old = d.commander;
  delete d.cmdPid;
  delete d.cmdPn;
  delete d.cmdSet;
  delete d.cmdCn;
  const keepAims = d.aims.slice(),
    keepTribe = d.tribe;
  setCommander(d, n);
  d.aims = keepAims.length ? keepAims : d.aims;
  if (keepTribe) d.tribe = keepTribe;
  const nc = find(n);
  if (nc) d.colors = nc.ci.slice();
  if (old && old !== n) d.prevCmd = old;
  return old;
}
function offColor(d, c) {
  const cmd = d.format === 'commander' ? find(d.commander) : null,
    id = cmd ? ctxOf(d).ident : [];
  return !!(cmd && c && !c.ci.every(x => id.includes(x)));
}
// A card outside the commander's colors can't simply be added: show which commanders would allow it.
function recolorHtml(d, c) {
  const cmd = find(d.commander),
    id = ctxOf(d).ident,
    missing = c.ci.filter(x => !id.includes(x)),
    need = 'WUBRG'.split('').filter(x => id.includes(x) || c.ci.includes(x)),
    res = findCommanders(d, need, 6);
  const pars =
    pairKind(cmd) && !d.partner
      ? LIB.filter(p => p.cmd && canPair(cmd, p) && missing.every(k => p.ci.includes(k)))
          .map(p => ({p, s: baseScore(p, d, Object.assign({}, ctxOf(d), {focus: p.ci, ident: p.ci, edh: null})).s}))
          .sort((a, b) => b.s - a.s)
          .slice(0, 4)
      : [];
  return (
    '<div class="grp"><span class="lab">Put this card in ' +
    esc(d.name) +
    '</span><div class="gate"><b>This card is outside your commander’s colors</b>' +
    esc(c.n) +
    ' needs ' +
    missing.map(k => COLOR_NAME[k]).join(' and ') +
    ', and ' +
    esc(cmd.n) +
    ' doesn’t allow it. To run it, the deck needs a commander that includes ' +
    need.map(k => '<i class="pip p' + k + '">' + k + '</i>').join('') +
    '. Pick one and I will switch commanders; ' +
    esc(cmd.n.split(',')[0]) +
    ' then becomes an ordinary card you can add back.</div>' +
    (pars.length
      ? '<span class="lab">Or keep ' +
        esc(cmd.n.split(',')[0]) +
        ' and add a second commander</span><p class="note" style="margin:0">' +
        esc(cmd.n.split(',')[0]) +
        ' has ' +
        esc(pairLabel(cmd)) +
        ', so a second commander can bring the missing color. Nothing else in the deck changes.</p>' +
        pars
          .map(
            x =>
              '<div class="pre"><img alt="" src="' +
              artFor(x.p) +
              '"><div style="min-width:0"><b>' +
              esc(x.p.n) +
              '</b> ' +
              x.p.ci.map(z => '<i class="pip p' + z + '">' + z + '</i>').join('') +
              '<div class="why"><span class="chip good">Second commander · ' +
              esc(pairLabel(cmd)) +
              '</span></div></div><div class="acts"><button class="btn pri sm" data-act="partner-set" data-n="' +
              esc(x.p.n) +
              '">Add</button></div></div>'
          )
          .join('') +
        '<span class="lab">Or switch to a different commander</span>'
      : '') +
    (res.length
      ? res
          .map(x => {
            const k = find(x.n);
            return (
              '<div class="pre"><img alt="" src="' +
              artFor(k) +
              '"><div style="min-width:0"><b>' +
              esc(k.n) +
              '</b> ' +
              k.ci.map(z => '<i class="pip p' + z + '">' + z + '</i>').join('') +
              '<div class="why">' +
              x.why.map(w => '<span class="chip">' + esc(w) + '</span>').join('') +
              (x.outside
                ? '<span class="chip warn">' + x.outside + ' of your cards would fall outside its colors</span>'
                : '<span class="chip good">Every card in the deck stays legal</span>') +
              '</div></div><div class="acts"><button class="btn pri sm" data-act="cmd-switch" data-n="' +
              esc(k.n) +
              '" data-v="' +
              esc(c.n) +
              '">Switch</button></div></div>'
            );
          })
          .join('')
      : '<p class="note" style="margin:0">No commander in the card data covers all of those colors' +
        (DBINFO.complete ? '.' : ' yet. More appear when the card download finishes.') +
        '</p>') +
    '<div class="row"><button class="btn" data-act="close">Cancel</button></div></div>'
  );
}
function tipHtml(d, c, sw) {
  const f = evalFit(d, c, sw);
  if (ownSet(d).has(c._n)) f.pros.unshift('You already own this card, so it costs nothing to add.');
  else if (colBusyText(c.n, d)) f.cons.unshift(colBusyText(c.n, d) + ', so this deck needs another copy.');
  const li = (xs, k, m) => xs.map(x => '<li class="' + k + '"><i>' + m + '</i>' + esc(x) + '</li>').join('');
  return (
    '<div class="tip ' +
    f.level +
    '"><b><small>Tip</small>' +
    esc(f.title) +
    '</b><ul>' +
    li(f.pros, 'pro', '+') +
    li(f.cons, 'con', '–') +
    '</ul></div>'
  );
}
// A swap's deck score change measured with fresh practice games (needed when a land comes out or goes in); the deck's own
// score on those games is kept per deck version so it is worked out once.
const FRESH = new Map();
function freshDelta(d, ar) {
  const k = d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|') + '#' + !!ar;
  let b0 = FRESH.get(k);
  // each measured swap is kept (Build 138), so the Mana fix list and the card window show the same number for the same swap
  const cv = cmpOf; // swaps compare past the parts' maximum (Build 139)
  return (cut, add) => {
    const mk = k + '|' + cut + '>' + add;
    if (FRESH.has(mk)) return FRESH.get(mk);
    try {
      if (b0 == null) {
        b0 = cv(evaluateDeck(d, {apex: ar, games: 200}));
        FRESH.clear();
        FRESH.set(k, b0);
      }
      const u = deckCopy(d);
      delete u.plan;
      cutCard(u, cut, 1);
      addCard(u, add, 1);
      const v = +(cv(evaluateDeck(u, {apex: ar, games: 200})) - b0).toFixed(2);
      FRESH.set(mk, v);
      return v;
    } catch (err) {
      return null;
    }
  };
}
// Where a land should go in (Build 138): one method for the card window and the Mana fix list, so both always agree. The lands it
// could replace that keep every colour they made (best few by the quick guess), plus, when the deck runs short of mana, the
// weakest spells; each measured with fresh practice games (lands change the mana), best first.
const LAND_CUTS = 6,
  LAND_SPELLS = 3;
function landRank(d, addName, ar) {
  const add = find(addName),
    id = ctxOf(d).ident,
    starved = manaStarved(d),
    fd = freshDelta(d, ar);
  const all = bestCuts(d, addName, 999, {starved}),
    lands = all.filter(x => !x.spell && landCovers(find(x.n), add, id)).slice(0, LAND_CUTS),
    spells = offPlanFirst(all.filter(x => x.spell && !x.shortJob).map(x => Object.assign(x, {c: find(x.n)})), d).slice(0, LAND_SPELLS); // a card of the deck's plan last
  const out = lands
    .concat(spells)
    .map(x => Object.assign({}, x, {dScore: fd(x.n, addName)}))
    .filter(x => x.dScore != null)
    .sort((a, b) => b.dScore - a.dScore);
  out.starved = starved;
  out.pool = lands.length + spells.length;
  return out;
}
// One swap in the card window: with card strength on, only its change in power (the same number as the Upgrades row); with
// strength off, the deck score change. Tiny changes read as unchanged.
function wantChip(v, cut, add) {
  const d = cur(),
    pw = cut && add && d && typeof strengthOn === 'function' && strengthOn(d) ? powGain(d, cut, add, 1) : null;
  return pw != null ? strChip(pw) : dsChip(v);
}
function dsChip(v) {
  return v == null
    ? ''
    : Math.abs(v) < SCORE_MIN
      ? '<span class="chip" title="Change to the deck score if you make this swap">Deck score unchanged</span>'
      : '<span class="chip ' +
        (v > 0 ? 'good' : 'warn') +
        '" title="Change to the deck score if you make this swap">Deck score ' +
        (v >= 0 ? '+' : '−') +
        Math.abs(v).toFixed(1) +
        '</span>';
}
// Which parts of the deck score a swap moves (practice games reused, as swapScore does; land swaps are not split).
function swapGain(d, e, ar, b, c) {
  if (b.land || !e || !e.contrib) return null;
  try {
    const u = deckCopy(d);
    delete u.plan;
    cutCard(u, b.n, 1);
    addCard(u, c.n, 1);
    const a = evaluateDeck(u, {apex: ar, sim: e.sim}),
      g = {};
    for (const k in e.contrib) if (a.contrib && a.contrib[k] != null) g[k] = a.contrib[k] - e.contrib[k];
    return g;
  } catch (err) {
    return null;
  }
}
// The cards an incoming card could replace, best first: {cuts (up to three), cuts0 (every one weighed), pool, landIn, e, ar}. One answer for
// the card window and the compare window (ui/compare.js).
function cutsFor(d, c, A) {
  // Weigh this card against every card it could plausibly replace: the deck score with each swap made, best first. Both cards
  // can be weak for the deck and the swap still be a gain, so the player sees the +/- on each one.
  const e = d.format === 'commander' && A.size >= 90 ? evalFor(d) : null,
    ar = e && e.exact != null ? apexFor(d) : null;
  let cuts = bestCuts(d, c.n, e && e.exact != null ? 999 : 3);
  let pool = cuts.length;
  const cuts0 = cuts.slice(),
    landIn = tags(c).land && e && e.exact != null;
  if (landIn) {
    const r = landRank(d, c.n, ar);
    pool = r.pool;
    cuts = r.slice(0, 3);
    cuts.starved = r.starved;
  } else if (e && e.exact != null) {
    // UP.oneM: the card it replaces is chosen by the power bar, the measure its chip shows; spare lands too (29 Dec: they were
    // ranked by the deck score, so the list could disagree with its own numbers)
    const GB = UP.oneM ? upGainFn(d) : null,
      ls = !GB && cuts.some(x => x.land) ? freshDelta(d, ar) : null;
    cuts.forEach(x => {
      x.dScore = GB ? GB(x.n, c.n, 1) : x.land ? ls(x.n, c.n) : swapScore(d, e, ar, x.n, c.n, 1);
    });
    // by job first, power second (owner, 1 Nov and 29 Dec; bestCuts' tiers, engine/mana.js cutTier): the best of the cards doing the
    // incoming card's job, else of what the deck has too much of or no use for; never a card doing a job the deck still needs
    const forced = cuts.filter(x => x.s <= -80),
      ok = cuts.filter(x => x.s > -80 && !x.shortJob),
      first = Math.min(...ok.map(x => x.tier));
    cuts = forced.concat(ok.filter(x => x.tier === first));
    cuts = cuts
      .map((x, i) => [x, i])
      // inside the group the worst card overall goes first (owner, 31 Dec: power, plan and health together; engine/strength.js cutWorth),
      // but a swap that would weaken the deck waits behind those that don't
      .sort((a, b) => cutOrder(a[0], b[0]) || a[1] - b[1])
      .map(x => x[0])
      .slice(0, 3);
  }
  // opened from an upgrade row (owner, 2 Nov): that row's swap leads, measured the same way; the other cuts follow
  const rc = S.rowCut && d.cards.find(x => norm(x.n) === norm(S.rowCut));
  if (rc) {
    const x0 = cuts0.find(y => norm(y.n) === norm(rc.n)) || cuts.find(y => norm(y.n) === norm(rc.n)) || {n: rc.n, s: 0};
    const x = Object.assign({why: ['Chosen for this upgrade']}, x0, {row: true});
    if (x.dScore == null && e && e.exact != null) x.dScore = swapScore(d, e, ar, x.n, c.n, 1);
    cuts = [x].concat(cuts.filter(y => norm(y.n) !== norm(x.n))).slice(0, 3);
  }
  return {cuts, cuts0, pool, landIn, e, ar};
}
function wantHtml(d, c) {
  if (offColor(d, c)) return recolorHtml(d, c);
  const A = analyze(d),
    open = A.T.size - A.size,
    warn = !legalIn(c, d.format)
      ? 'Not legal in ' + d.format
      : (A.ctx.ident.length || A.ctx.cmd) && !c.ci.every(x => A.ctx.ident.includes(x))
        ? 'Outside this deck’s colors'
        : '';
  // Order (owner's layout): the best swap first, the card coming out on the left and this card on the right; then how well
  // it fits; the other cards it could replace come last, after the card's details (wantMore, added at the bottom).
  S.wantMore = '';
  const lab = '<div class="grp"><span class="lab">Put this card in ' + esc(d.name) + overCap(d, c) + '</span>';
  if (open > 0)
    return (
      lab +
      '<div class="row"><button class="btn pri" data-act="add-to-deck" data-n="' +
      esc(c.n) +
      '">Add it · ' +
      open +
      ' open slot' +
      (open === 1 ? '' : 's') +
      '</button>' + vsBtn(c.n, '', 'Compare swaps') + '</div>' +
      tipHtml(d, c) +
      '</div>'
    );
  const {cuts, cuts0, pool, landIn, e, ar} = cutsFor(d, c, A);
  if (!cuts.length)
    return (
      lab +
      '<p class="note" style="margin:0">Every card it could replace is locked or does a job the deck still needs.</p><div class="row"><button class="btn" data-act="add-to-deck" data-n="' +
      esc(c.n) +
      '">Add anyway</button>' + vsBtn(c.n, '', 'Compare swaps') + '</div>' +
      tipHtml(d, c) +
      '</div>'
    );
  const side = (n, cls, small) => {
    const k = find(n);
    return (
      '<button class="sw ' +
      cls +
      '" data-act="card" data-n="' +
      esc(n) +
      '">' +
      (k ? '<img alt="" src="' + artFor(k) + '">' : '<span></span>') +
      '<span><small>' +
      small +
      '</small>' +
      esc(n) +
      '</span><em>' +
      money(k) +
      '</em></button>'
    );
  };
  const b = cuts[0],
    // "Best swap" only for a swap that makes the deck better (owner, 24 Dec); otherwise the window says the card is no upgrade
    pwB = b.dScore != null && strengthOn(d) ? powGain(d, b.n, c.n, 1) : null,
    better = pwB != null ? pwB >= 0.05 : b.dScore == null || b.dScore >= SCORE_MIN,
    note =
      b.dScore != null
        ? '<p class="note" style="margin:0">' +
          (landIn
            ? 'Weighed against the ' +
              pool +
              ' cards it could best replace (lands that keep your colors' +
              (cuts.starved ? ', and weak spells: the deck runs short of lands' : '') +
              ') with fresh practice games. '
            : 'Weighed against all ' +
              pool +
              ' ' +
              (cuts0.some(x => x.land) ? 'spells and spare lands' : 'spells') +
              ' it could replace. ') +
          (() => {
            const P = strengthOn(d) ? powGain(d, b.n, c.n, 1) : null,
              v = P != null ? P : b.dScore,
              m = P != null ? 0.05 : SCORE_MIN,
              w = P != null ? 'the deck’s power' : 'the deck score';
            return v >= m
              ? (b.w != null ? 'The card the deck can best spare is first, by power, plan and health. ' : '') + 'Each swap shows how ' + w + ' would change.'
              : 'Every swap would ' + (v <= -m ? 'lower' : 'barely change') + ' ' + w + '; the least harmful one is first.';
          })() +
          '</p>'
        : '';
  let h =
    lab +
    note +
    (b.row ? '<p class="note swapwhy" style="margin:0">The swap this upgrade suggests</p>' : '') +
    '<div class="swaphero">' +
    side(b.n, 'out', 'Take out') +
    '<span class="arrow" aria-hidden="true">→</span>' +
    side(c.n, 'in', 'Put in') +
    '</div>' +
    '<div class="row"><span class="chip ' + (better ? 'good' : 'warn') + '">' +
    (!better ? 'Not an upgrade for this deck' : b.row ? 'This upgrade’s swap' : 'Best swap') +
    '</span>' +
    wantChip(b.dScore, b.n, c.n) +
    '<span class="chip">' +
    esc(b.why[0]) +
    '</span><button class="btn pri sm" data-act="want" data-n="' +
    esc(c.n) +
    '" data-v="' +
    esc(b.n) +
    '" style="margin-left:auto">Swap in</button></div>' +
    '<div class="row">' + vsBtn(c.n, b.n, 'Compare · choose the card it replaces') + '</div>' +
    tipHtml(d, c, b.dScore != null ? {cut: b.n, dScore: b.dScore, gain: swapGain(d, e, ar, b, c), pw: strengthOn(d) ? powGain(d, b.n, c.n, 1) : null} : null) +
    '</div>';
  S.wantMore =
    '<div class="grp"><span class="lab">Or take out instead</span>' +
    cuts
      .slice(1)
      .map(
        x =>
          '<div class="path">' +
          side(x.n, 'out', 'Take out') +
          '<div class="row">' +
          wantChip(x.dScore, x.n, c.n) +
          '<span class="chip">' +
          esc(x.why[0]) +
          '</span><button class="btn sm" data-act="want" data-n="' +
          esc(c.n) +
          '" data-v="' +
          esc(x.n) +
          '" style="margin-left:auto">Swap in</button></div></div>'
      )
      .join('') +
    '<div class="row"><button class="btn sm" data-act="add-to-deck" data-n="' +
    esc(c.n) +
    '">Add without removing anything</button></div></div>';
  return h;
}
function openEntry(n) {
  S.modalCard = n;
  S.prints = null;
  S.pick = null;
  setModal(
    '<div class="panel" role="dialog" aria-label="' +
    esc(n) +
    '"><div class="ph"><h2>' +
    esc(n) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><p class="note" style="margin:0">This card isn’t in the card data yet, so there are no details to show. It stays in your list.</p><div class="grp" id="ctl">' +
    ctlHtml(n) +
    '</div></div>');
  $('#modal').hidden = false;
}
// Analyze this build: for a deck built by hand (or any deck), read what its cards are doing, score it as it stands, and say
// what it needs. Nothing changes in the deck unless the player presses one of the buttons.
// Plain words for a rules problem from validateDeck.
function validMsg(x) {
  const c = x.card ? x.card + ': ' : '';
  return (
    {
      commander_missing: 'No commander chosen yet.',
      commander_ineligible: c + 'can’t be a commander.',
      commander_pair_invalid: c + 'can’t share the command zone with your commander.',
      format_not_legal: c + 'not legal in this format.',
      off_color_identity: c + 'outside your commander’s colors.',
      singleton_conflict: c + 'more copies than the format allows.',
      wrong_deck_size: 'The deck doesn’t have the right number of cards yet.',
      unresolved_identity: c + 'not found in the card data.',
      land_type_color_invalid: c + 'a land type outside your colors.'
    }[x.key] || c + x.key.replace(/_/g, ' ')
  );
}
// Analysis items open to a plain-English explanation when tapped.
const SCORE_DESC = {
  synergy:
    'How well the cards work with your mechanics and with each other: cards that feed the plan, minus cards your deck can’t support. 30% of the score.',
  balance:
    'Whether the deck has enough of each job: lands, ramp, card draw, removal, board wipes and protection, measured against a typical Commander deck. 25% of the score.',
  quality:
    'How far your deck is from random playable cards (0%) to the best possible build for this commander (the Apex build = 100%), judged by what the cards do for this deck (synergy, balance, ways to win, mana), not by how popular they are. 20% of the score.',
  routes: 'How the deck wins: finishers (cards that end a game quickly) and complete combos. 15% of the score.',
  mana: 'From 300 practice games the app plays out alone: how often the deck has the right colors and enough lands on time, and how smoothly it spends its mana. 10% of the score.'
};
const HEALTH_DESC = {
  'Lands and ramp': 'Lands, mana rocks, mana creatures and land search together: all the cards that make your mana. Too few and you can’t cast your spells, too many and you draw mana when you need a spell.',
  Lands: 'Lands in the deck. Fewer than the target means missed land drops, more means flooding.',
  Ramp: 'Cards that make extra mana or put lands onto the battlefield (mana rocks, mana creatures, land ramp). They let you cast big spells early.',
  'Card draw': 'Cards that draw extra cards or give repeated card advantage, so you do not run out of things to do.',
  Removal: 'Cards that deal with a single threat: destroy, exile, bounce or neutralise one permanent.',
  'Board wipes': 'Cards that clear many creatures or permanents at once, to recover when you are behind.'
};
function tapInfo(sum, desc) {
  return desc
    ? '<details class="tapi"><summary>' + sum + '</summary><p class="note" style="margin:2px 0 6px">' + desc + '</p></details>'
    : sum;
}
async function openAnalysis() {
  const d = cur();
  if (!d) return;
  S.modalCard = null;
  setModal(
    '<div class="panel" role="dialog" aria-label="Build analysis"><div class="ph"><h2>Build analysis</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><p class="note" style="margin:0">Reading your deck…</p></div>');
  $('#modal').hidden = false;
  const c = d.format === 'commander' ? find(d.commander) : null;
  if (c) {
    await loadEdh(c.n);
    if (EDH.key === c.n && EDH.state === 'ok')
      await loadThemes(
        c.n,
        (EDH.tags || []).slice(0, 10).map(t => 'edh:' + t.slug)
      );
  }
  if (cur() !== d || $('#modal').hidden) return;
  const A = analyze(d),
    ctx = A.ctx,
    T = A.T,
    B = buildThemes(d),
    v = validateDeck(d),
    open = Math.max(0, T.size - A.size);
  const label = k =>
    isEdhAim(k) || isPlanAim(k)
      ? aimLabel(k)
      : k === 'tribal'
        ? (B.tribe || ctx.tribe || 'Creature type') + ' tribal'
        : (THEMES[k] || {label: k}).label;
  let h =
    '<div class="panel" role="dialog" aria-label="Build analysis"><div class="ph"><h2>Build analysis</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>';
  h +=
    '<p class="note" style="margin:0">' +
    A.size +
    ' of ' +
    T.size +
    ' cards' +
    (open ? ' · ' + open + ' open slot' + (open === 1 ? '' : 's') : '') +
    ' · ' +
    A.lands +
    ' lands, ' +
    A.nonland +
    ' spells · average mana value ' +
    A.avg.toFixed(2) +
    '</p>';
  // 1. commander
  if (d.format === 'commander' && !c) {
    const cols = deckCardColors(d),
      sug = cols.length ? findCommanders(d, cols, 5) : [];
    h +=
      '<div class="grp"><span class="lab">Commander</span><p class="note" style="margin:0">No commander yet.' +
      (cols.length
        ? ' Your spells use ' + cols.join('') + '. These commanders cover those colors and fit your cards:'
        : ' Add some cards first, or pick one.') +
      '</p>' +
      (sug.length
        ? '<div class="row">' +
          sug
            .map(
              x =>
                '<button class="btn sm" data-act="set-cmd" data-n="' +
                esc(x.n) +
                '">' +
                esc(x.n) +
                (x.outside ? ' · ' + x.outside + ' off-color' : '') +
                '</button>'
            )
            .join('') +
          '</div>'
        : '') +
      '</div>';
  }
  // 2. what the cards are doing
  const row = x =>
    tapInfo(
      '<span class="row" style="justify-content:space-between;display:flex"><span>' +
        esc(x.label) +
        '</span><span class="chip">' +
        x.n +
        ' card' +
        (x.n === 1 ? '' : 's') +
        '</span></span>',
      mechDesc(x.key, Object.assign({}, ctx, {tribe: x.tribe || ctx.tribe})) +
        (x.cards && x.cards.length
          ? ' <b>Your cards:</b> ' + x.cards.slice(0, 8).map(esc).join(', ') + (x.cards.length > 8 ? '…' : '')
          : '')
    );
  h +=
    '<div class="grp"><span class="lab">What your cards are doing</span>' +
    (!B.edh.length && !B.gen.length
      ? '<p class="note" style="margin:0">Not enough spells yet to see a plan.</p>'
      : (B.edh.length
          ? '<p class="note" style="margin:0">' +
            esc(c.n.split(',')[0]) +
            '’s themes (what players build it around):</p>' +
            B.edh.slice(0, 5).map(row).join('')
          : '') +
        // UP.planList: the strong game plans read from the cards (enablers and payoffs that set each other off)
        ((B.plans || []).length
          ? '<p class="note" style="margin:0">Game plans in your cards' +
            (B.thinData || !c ? '' : ' (' + esc(c.n.split(',')[0]) + '’s themes lead the suggested build)') +
            ':</p>' +
            B.plans.slice(0, 3).map(row).join('')
          : '') +
        (B.gen.length
          ? '<p class="note" style="margin:0">' +
            (B.edh.length ? 'General mechanics:' : 'Mechanics in your cards:') +
            '</p>' +
            B.gen.slice(0, 5).map(row).join('')
          : '') +
        (B.suggest.length
          ? '<p class="note" style="margin:0">Suggested build, in order: <b>' +
            B.suggest.map(k => esc(label(k))).join(' › ') +
            '</b>' +
            (JSON.stringify(B.suggest) === JSON.stringify(d.aims)
              ? ' (already set).'
              : '. Your build is set to: ' +
                (d.aims.length ? d.aims.map(k => esc(aimLabel(k, ctx.tribe))).join(' › ') : 'nothing yet') +
                '.') +
            '</p>' +
            (JSON.stringify(B.suggest) !== JSON.stringify(d.aims) && !d.aimLocked
              ? '<div class="row"><button class="btn pri sm" data-act="an-apply">Use the suggested build</button></div>'
              : '')
          : '')) +
    '</div>';
  // 3. rules
  h +=
    '<div class="grp"><span class="lab">Rules check</span>' +
    (v.length
      ? v
          .slice(0, 8)
          .map(x =>
            tapInfo(
              '<span class="note">' + esc(validMsg(x)) + '</span>',
              'Commander rules: 100 cards including the commander, one copy of each card except basic lands, every card inside the commander’s color identity, and no banned cards. Fix this before playing the deck.'
            )
          )
          .join('')
      : '<p class="note" style="margin:0">' +
        (open
          ? 'Legal so far; it needs ' + open + ' more card' + (open === 1 ? '' : 's') + '.'
          : 'A legal ' + (d.format === 'commander' ? 'Commander' : 'Standard') + ' deck.') +
        '</p>') +
    '</div>';
  // 4. score and health (the deck score panel, scored as the deck stands)
  if (d.format === 'commander' && c) {
    let e = null;
    try {
      // Complete decks use the one shared evaluation (evalFor), so the score matches the power bar and Build stats (owner, 23 Nov)
      e = A.size < 90 ? evaluateDeck(d, {games: 300, apex: apexFor(d), partial: true, str: typeof strengthOn === 'function' && strengthOn(d)}) : evalFor(d);
    } catch (err) {}
    if (e) {
      const L = {synergy: 'Synergy', balance: 'Balance', quality: 'Card quality', routes: 'Win routes', mana: 'Mana and curve'};
      h +=
        '<div class="grp"><span class="lab">Deck score as it stands · ' +
        e.total +
        ' of 100</span>' +
        (open
          ? '<p class="note" style="margin:0">Scored as the ' +
            A.size +
            ' cards so far; missing lands and jobs count against it.' +
            (A.size < 90 ? ' Mana and curve is left out until the deck is complete.' : '') +
            '</p>'
          : '') +
        Object.keys(L)
          .map(k => {
            const x = k === 'quality' && e.qShow ? e.qShow.pct : e.parts[k];   // card quality as shown: by what the cards do (owner, 8 Nov)
            if (x == null) return '<p class="note" style="margin:0"><b>' + L[k] + ':</b> ' + esc(e.why[k]) + '.</p>';
            const cls = x >= 75 ? 'good' : x >= 50 ? 'warn' : 'bad';
            return (
              tapInfo(
                '<span class="meter ' +
                  cls +
                  '"><span>' +
                  L[k] +
                  '</span><i><b style="width:' +
                  x +
                  '%"></b></i><span>' +
                  x +
                  '</span></span>',
                SCORE_DESC[k]
              ) +
              '<p class="note" style="margin:-2px 0 4px">' +
              esc(k === 'quality' && e.qShow ? e.qShow.why : e.why[k]) +
              '</p>'
            );
          })
          .join('') +
        tapInfo(
          e.finishers.length
            ? '<span class="note"><b>Finishers:</b> ' + e.finishers.slice(0, 8).map(esc).join(', ') + '</span>'
            : '<span class="note"><b>No clear finisher yet.</b></span>',
          'A finisher ends a game quickly: a mass pump, extra combats, a big drain, or a large evasive threat. Most decks want three or more so they can actually close games.'
        ) +
        (e.combos.win.length
          ? '<p class="note" style="margin:0"><b>Combo:</b> ' +
            e.combos.win
              .slice(0, 2)
              .map(x => esc(x.names.join(' + ') + ' · ' + x.what.toLowerCase()))
              .join('; ') +
            '</p>'
          : '') +
        (e.weak.length
          ? tapInfo(
              '<span class="note"><b>Barely supported:</b> ' +
                [...new Set(e.weak.map(w => w.n + ' (needs ' + w.label + ')'))].slice(0, 4).map(esc).join('; ') +
                '</span>',
              'These cards need something your deck has too little of (for example a lord with few creatures of its type, or a payoff with few enablers), so they often do little. Add more of what they need, or replace them.'
            )
          : '') +
        '</div>';
    }
  }
  const HL = deckHealth(d, A, null);
  h +=
    '<div class="grp"><span class="lab">Deck health</span>' +
    [
      ...(d.format === 'commander' ? [['Lands and ramp', A.mana, T.mana, 'Lands']] : [['Lands', A.lands, T.lands, 'Lands'], ['Ramp', A.roles.ramp, T.ramp, 'Ramp']]),
      ['Card draw', A.roles.draw, T.draw, 'Draw'],
      ['Removal', A.roles.removal, T.removal, 'Removal'],
      ['Board wipes', A.roles.wipe, T.wipe, 'Wipes']
    ]
      .map(([n, have, want, k]) => {
        const row = HL.find(x => x.k === k), // as the Health tab reads it, too many included
          cls = row ? row.s : 'good';
        return want
          ? tapInfo(
              '<span class="meter ' +
                cls +
                '"><span>' +
                n +
                '</span><i><b style="width:' +
                Math.min(100, (have / want) * 100) +
                '%"></b></i><span>' +
                have +
                ' / ' +
                want +
                '</span></span>',
              HEALTH_DESC[n] + ' This deck has ' + have + '; the target is about ' + want + '.'
            )
          : '';
      })
      .join('') +
    (Sh =>
      '<p class="note" style="margin:4px 0 0">Also in the deck: ' +
      A.creatures +
      ' creature' +
      (A.creatures === 1 ? '' : 's') +
      ' · ' +
      Sh.counter +
      ' counterspell' +
      (Sh.counter === 1 ? '' : 's') +
      ' · ' +
      Sh.protect +
      ' card' +
      (Sh.protect === 1 ? '' : 's') +
      ' that protect your creatures or permanents.</p>')(shownJobs(d)) +
    '</div>';
  // 5. what to add next and the weakest cards
  if (A.nonland) {
    let adds = [];
    try {
      const tmp = deckCopy(d);
      if (!tmp.aims.length) tmp.aims = B.suggest.slice();
      adds = recommend(tmp, 0, true)
        .adds.filter(a => a.kind === 'spell')
        .slice(0, 8);
    } catch (err) {}
    const sc = d.cards
      .map(x => find(x.n))
      .filter(x => x && !tags(x).land)
      .map(x => ({c: x, s: baseScore(x, d, ctx).s}))
      .sort((a, b) => a.s - b.s)
      .slice(0, 5);
    if (adds.length)
      h +=
        '<div class="grp"><span class="lab">' +
        (open ? 'Best cards to add next' : 'Cards that would fit') +
        '</span><div class="row">' +
        adds
          .map(
            a =>
              '<button class="chip" data-act="card" data-n="' +
              esc(a.n) +
              '" title="' +
              esc(a.why.join(' · ')) +
              '">' +
              esc(a.n) +
              '</button>'
          )
          .join('') +
        '</div><p class="note" style="margin:0">Tap one to see why it fits and add it.</p></div>';
    if (sc.length >= 5 && A.nonland >= 20)
      h +=
        '<div class="grp"><span class="lab">Weakest fits in the deck</span><div class="row">' +
        sc.map(x => '<button class="chip" data-act="card" data-n="' + esc(x.c.n) + '">' + esc(x.c.n) + '</button>').join('') +
        '</div><p class="note" style="margin:0">The cards that do least for this build; the Upgrades tab says what to replace them with.</p></div>';
  }
  setModal(h + '</div>');
  $('#modal').hidden = false;
}
// Card details: add the card to one of the player's buy lists. The deck it upgrades (or the open deck) is chosen first; decks it
// cannot go in are listed with the reason and cannot be picked.
function wantBox(c) {
  const decks = S.profile.decks.concat(S.draft ? [S.draft] : []),
    fit = d => wantFit(d, c),
    up = upFor(c).map(x => x.id),
    cd = cur(),
    mineOn = myWant().some(x => keyOf(x.n) === (c && c._k));
  let sel =
    S.wantDeck === MINE || (S.wantDeck && decks.some(d => d.id === S.wantDeck && !fit(d)))
      ? S.wantDeck
      : up.find(id => decks.some(d => d.id === id && !fit(d))) || (cd && !fit(cd) ? cd.id : MINE);
  const d = decks.find(x => x.id === sel),
    on = sel === MINE ? mineOn : d && wantOf(d).some(x => keyOf(x.n) === c._k),
    inDeck = d && entryOf(d, c.n);
  return (
    '<div class="grp" id="wantbox"><span class="lab">Add to a buy list</span><div class="row"><select id="want-deck" aria-label="Buy list" style="flex:1 1 180px;min-width:0;width:auto">' +
    '<option value="' +
    MINE +
    '"' +
    (sel === MINE ? ' selected' : '') +
    '>My buy list · not for a deck</option>' +
    decks
      .map(x => {
        const f = fit(x);
        return (
          '<option value="' +
          esc(x.id) +
          '"' +
          (x.id === sel ? ' selected' : '') +
          (f ? ' disabled' : '') +
          '>' +
          esc(x.name) +
          (up.includes(x.id) ? ' · upgrade' : '') +
          (f ? ' (' + esc(f) + ')' : '') +
          '</option>'
        );
      })
      .join('') +
    '</select>' +
    (on
      ? '<button class="btn sm" data-act="want-undo" data-n="' + esc(c.n) + '">On the buy list · remove</button>'
      : '<button class="btn pri sm" data-act="want-add" data-n="' + esc(c.n) + '">Add to buy list</button>') +
    '</div>' +
    '<p class="note" style="margin:0">' +
    (sel === MINE
      ? 'Your own buy list keeps cards you want without putting them in any deck. It is on the My decks page.'
      : 'Added to ' + esc(d.name) + '’s buy list only; the deck itself does not change.') +
    (inDeck
      ? ' ' + esc(d.name) + ' already has this card.'
      : colAvail(c.n, d) > 0
        ? ' You already own this card (it’s in your collection).'
        : colBusyText(c.n, d)
          ? ' ' + esc(colBusyText(c.n, d)) + '.'
          : '') +
    '</p></div>'
  );
}
// My buy list: cards the player wants that belong to no deck. Saved with the profile (and so in backup files).
const MINE = '__mine';
function myWant() {
  return S.profile.want || (S.profile.want = []);
}
function myWantHtml() {
  const W = myWant();
  if (!W.length) return '';
  const tot = W.reduce((a, x) => {
    const c = find(x.n);
    return a + ((c && c.p) || 0) * x.q;
  }, 0);
  return (
    '<section class="panel" id="mywant"><div class="ph"><h2>My buy list</h2><small>' +
    W.length +
    ' card' +
    (W.length === 1 ? '' : 's') +
    ' · ' +
    (DBINFO.source === 'starter' ? '~' : '') +
    '$' +
    tot.toFixed(2) +
    '</small></div><p class="note" style="margin:0">Cards you want that are not tied to a deck. Add more from any card’s details.</p><div class="rows">' +
    W.map(
      (x, i) =>
        '<div class="row" style="flex-wrap:nowrap;gap:6px"><div style="flex:1;min-width:0"><button class="dl buy" data-act="card" data-n="' +
        esc(x.n) +
        '"><span class="q">' +
        x.q +
        '×</span><span class="nm">' +
        esc(x.n) +
        '</span><span></span><span class="pr">' +
        money(find(x.n)) +
        '</span></button></div><button class="ico" data-act="mywant-rm" data-v="' +
        i +
        '" aria-label="Remove ' +
        esc(x.n) +
        ' from my buy list" title="Remove from my buy list">×</button></div>'
    ).join('') +
    '</div><div class="row"><button class="btn pri sm" data-act="mywant-copy">Copy as text</button></div></section>'
  );
}
// Over the open deck's price limit (owner, 18 Oct): said plainly in the card window, e.g. "Over your Budget limit ($3)".
function overCap(d, c) {
  const t = d && TIERS[d.tier];
  return t && isFinite(t.cap) && c.p != null && c.p >= t.cap
    ? ' <span class="chip warn over-cap">Over your ' + t.label + ' limit ($' + t.cap + ')</span>'
    : '';
}
function openCard(name, pid) {
  S.wantMore = '';
  const c = find(name);
  if (!c) {
    if (cur() && cur().cards.some(e => e.n === name)) openEntry(name);
    return;
  }
  phSeen(c);
  const d = cur(),
    tg = tags(c),
    th = themeKeys()
      .filter(k => tg.th[k] === 1)
      .map(k => THEMES[k].label),
    inDeck = d && d.cards.find(e => norm(e.n) === c._n);
  const legend = canLead(c),
    isCmd = d && d.format === 'commander' && (d.commander === c.n || d.partner === c.n),
    wantOn = !inDeck && d && !isCmd && S.view === 'decks' && S.open,
    wantLater = wantOn && !offColor(d, c) && tags(c).land && d.format === 'commander', // a land is measured with fresh practice games (a few seconds): the window opens at once and says it is thinking
    // a spell going into a full Commander deck is weighed against every card it could replace (about half a second, more on a
    // phone): the window opens at once too, and the swaps fill in as soon as they are measured (roadmap known limit, 8 Nov)
    wantSoon = wantOn && !wantLater && !offColor(d, c) && d.format === 'commander' && (() => { const A = analyze(d); return A.size >= 90 && A.T.size - A.size <= 0; })();
  S.modalCard = c.n;
  if (wantLater || wantSoon) S.wantMore = ''; // filled when the deferred swaps are measured, never left over from another card
  S.prints = null;
  S.face = 0;
  S.pick = c.id ? {n: c.n, id: pid || (isCmd && d.cmdPid) || pidOf(c, inDeck)} : null;
  // a card not in the deck (an upgrade pick) shown in a printing with another name says so too (owner, 25 Oct)
  const sfn = !inDeck ? (shownPrint(c, pid ? {pid} : null) || {}).fn : '',
    pnm = isCmd && d.commander === c.n && d.cmdPn && norm(d.cmdPn) !== c._n ? d.cmdPn : inDeck ? printedName(d, inDeck, c) : sfn && norm(sfn) !== c._n ? sfn : '';   // the commander's printed name too (Miku)
  setModal(
    '<div class="panel" role="dialog" aria-label="' +
    esc(c.n) +
    '"><div class="ph"><h2>' +
    esc(pnm || c.n) +
    (pnm ? ' <span class="pnm" title="The card’s own name (this printing carries another name)">' + esc(c.n) + '</span>' : '') +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    // the card itself comes first, large (owner, 27 Dec: "Why doesn't this just show the card?"); what you can do with it is
    // under it on a phone held upright and beside it on anything wider
    '<div class="cardview">' +
    cardHtml(c, false, S.pick).replace('loading="lazy" ', '') +
    '<div class="cvside"><p class="note" id="pic-note" style="margin:0">' +
    picNote(c) +
    '</p>' +
    (c.df && c.fc ? '<p class="note" id="face-note" style="margin:0">' + faceNote(c) + '</p>' : '') +
    (inDeck
      ? '<div class="grp" id="ctl">' + ctlHtml(inDeck.n) + '</div>'
      : wantOn
        ? wantLater || wantSoon
          ? '<div class="grp" id="want-think"><span class="lab">Put this card in ' +
            esc(d.name) +
            overCap(d, c) +
            '</span><p class="note think" role="status" style="margin:0">' +
            (wantLater ? 'Thinking… playing practice games with this land in each place it could go' : 'Thinking… weighing it against every card it could replace') +
            '</p></div>'
          : wantHtml(d, c)
        : vsDecksHtml(c)) + // the top bar's Card Search (ui/compare.js)
    '<div class="grp" id="card-info"><dl class="kv">' +
    '<dt>Mana value</dt><dd>' +
    c.cmc +
    ' &nbsp;' +
    pips(c.m) +
    '</dd><dt>Color identity</dt><dd>' +
    (c.ci.length ? c.ci.map(x => symImg(x)).join('') : 'Colorless') +
    '</dd>' +
    '<dt>Price</dt><dd><span id="card-px">' +
    cardPxHtml(c) +
    '</span> · ' +
    (c.p == null
      ? 'no tier data'
      : c.p < TIERS.budget.cap
        ? 'fits Budget, Mid and Apex'
        : c.p < TIERS.mid.cap
          ? 'fits Mid and Apex'
          : 'Apex only') +
    (wantOn && !offColor(d, c) ? '' : overCap(d, c)) +
    '</dd>' +
    '<div id="card-ph" style="display:contents">' +
    phHtml(c) +
    '</div>' +
    '<dt>Legal in</dt><dd>' +
    [c.cmd ? 'Commander' : '', c.std ? 'Standard' : ''].filter(Boolean).join(', ') +
    '</dd>' +
    (c.gc || BTAGS.mld.has(c._n) || BTAGS.turns.has(c._n)
      ? '<dt>Brackets</dt><dd>' +
        [
          c.gc ? '<span class="chip gc">Game Changer</span> Bracket 3 allows up to three; 4 and 5 any' : '',
          BTAGS.mld.has(c._n) ? 'Mass land denial (Bracket 4 and up)' : '',
          BTAGS.turns.has(c._n) ? 'Extra turn (a few at most below Bracket 4)' : ''
        ]
          .filter(Boolean)
          .join('; ') +
        '</dd>'
      : '') +
    (c.pt
      ? '<dt>' +
        (/Loyalty/.test(c.pt) ? 'Loyalty' : 'Power / toughness') +
        '</dt><dd>' +
        esc(c.pt.replace('Loyalty ', '')) +
        '</dd>'
      : '') +
    (c.r ? '<dt>EDHREC rank</dt><dd>#' + c.r.toLocaleString() + '</dd>' : '') +
    (c.set || c.rar ? '<dt>Printing</dt><dd id="pr-info">' + pickHtml(c) + '</dd>' : '') +
    '<dt>Does</dt><dd>' +
    ([...jobsShown(c)]
      .map(r => ROLE_LABEL[r] || {counter: 'Counterspell', tutor: 'Tutor', protect: 'Protection'}[r])
      .concat(tg.land ? ['Land'] : [], feeds(c).sac ? ['Sacrifice outlet'] : [], feeds(c).dis ? ['Discard outlet'] : [])
      .join(', ') || 'Threat / synergy piece') +
    '</dd>' +
    (upFor(c).length
      ? '<dt>Upgrade for</dt><dd>' +
        upFor(c)
          .map(
            x =>
              '<button class="btn sm" data-act="open-deck" data-v="' +
              esc(x.id) +
              '">' +
              esc(x.name) +
              '</button> replaces ' +
              esc(x.cut) +
              ' <span class="chip">' +
              {apex: 'Apex', mid: 'Mid', budget: 'Budget'}[x.t] +
              '</span>'
          )
          .join('<br>') +
        '</dd>'
      : '') +
    (() => {
      // what this card feeds or is fed by in the open deck (roadmap 5.2)
      const w = d && d.cards && d.cards.length ? worksWith(d, c, 8) : [];
      return w.length
        ? '<dt>Works with</dt><dd>' +
            w.map(x => '<button class="btn sm" data-act="card" data-n="' + esc(x.n) + '">' + esc(x.n) + '</button> <small class="note">' + esc(x.why.join(', ')) + '</small>').join('<br>') +
            '</dd>'
        : '';
    })() +
    '<dt>Fits</dt><dd>' +
    (th.join(', ') || 'No specific mechanic') +
    '</dd><dt>Source</dt><dd>' +
    (c.src === 'starter' ? 'Starter library' : 'Card data, ' + DBINFO.when) +
    '</dd></dl>' +
    considerBox(c) +
    wantBox(c) +
    libBox(c) +
    '<div class="row">' +
    (d && d.format === 'commander' && legend && !d.aimLocked
      ? '<button class="btn" data-act="set-cmd" data-n="' + esc(c.n) + '">Make commander</button>'
      : '') +
    (d && d.format === 'commander' && /(?:^|\n)\s*Companion\s*[—-]/.test(c.o || '') && d.companion !== c.n
      ? '<button class="btn" data-act="set-companion" data-n="' + esc(c.n) + '">Make companion</button>'
      : '') +
    '<a class="btn" href="https://scryfall.com/search?q=' +
    encodeURIComponent('!"' + c.n + '"') +
    '" target="_blank" rel="noopener">Scryfall page</a></div></div></div></div></div>');
  $('#modal').hidden = false;
  if (c.id) {
    const p = $('#modal .panel'),
      mine = inDeck || isCmd,
      box =
        '<div class="grp"><span class="lab">' +
        (mine ? 'Printing in this deck · tap another to switch' : 'Printings · tap one, then add it') +
        '</span><div id="prints"><p class="note" style="margin:0">Loading printings…</p></div></div>';
    const anchor = mine ? $('#modal #card-info') : null;
    if (anchor) anchor.insertAdjacentHTML('beforebegin', box);
    else p.insertAdjacentHTML('beforeend', box);
    loadPrints(c);
  }
  // the other cards it could replace come last, after the card details and its printings
  if (!inDeck && S.wantMore && d && !isCmd && S.view === 'decks' && S.open)
    $('#modal .panel').insertAdjacentHTML('beforeend', S.wantMore);
  cardPxDraw(c);
  if (wantLater || wantSoon)
    setTimeout(() => {
      const el = $('#want-think');
      if (!el || S.modalCard !== c.n || $('#modal').hidden) return;
      const h = wantHtml(d, c);
      if (!$('#want-think') || S.modalCard !== c.n) return;
      $('#want-think').outerHTML = h;
      if (S.wantMore) $('#modal .panel').insertAdjacentHTML('beforeend', S.wantMore);
    }, 40);
}
// The card window's prices, each said once: under the picture, the printing shown; in the Price line, that printing and, when it is
// a dearer one, the cheapest too. Drawn again once the printings and today's prices are in, and when another printing is picked.
function shownPx(c) {
  if (S.pick && S.pick.n === c.n && S.pick.set) return S.pick.p;
  const d = S.view === 'decks' && S.open ? cur() : null,
    en = d && d.cards.find(e => e.n === c.n);
  return en && S.pick && S.pick.id === en.pid ? entryPrice(en, c) : c.p;
}
function cardPxHtml(c) {
  const p = shownPx(c),
    st = priceStamp(c),
    own = p != null && c.p != null && p > c.p + 0.004;
  return (own ? '$' + p.toFixed(2) + ' for this printing, cheapest ' : '') + money(c) + (c.src === 'starter' ? ' <span class="note">(estimate)</span>' : c.p != null && st ? ' ' + esc(st) : '');
}
function cardPxDraw(c) {
  const a = $('#card-px'),
    h = $('#card-ph'),
    f = $('#modal .cardview .card.real .ft span:last-child'),
    p = shownPx(c);
  if (a) a.innerHTML = cardPxHtml(c);
  if (h) h.innerHTML = phHtml(c);
  if (f) f.textContent = (p != null ? (c.src === 'starter' ? '~' : '') + '$' + p.toFixed(2) : '—') + (c.std ? ' · STD' : '');
}
function openImport(preset) {
  const d = cur();
  setModal(
    '<div class="panel" role="dialog" aria-label="Import a deck list"><div class="ph"><h2>Import a text list</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">One card per line, like <code>1 Sol Ring</code> or <code>4x Llanowar Elves</code>. Lists exported from Arena, Moxfield, Archidekt and MTGO work, including a “Commander” heading. Sideboards are skipped.</p>' +
    '<div class="row"><input type="file" id="imp-file" accept=".txt,.dek,.dec,text/plain" style="max-width:300px"><select id="imp-fmt" style="width:auto" aria-label="Format"><option value="commander">Commander</option><option value="standard"' +
    (preset && preset.format === 'standard' ? ' selected' : '') +
    '>Standard</option></select></div>' +
    playerSel('imp-player', S.impPlayer || '') +
    '<input type="text" id="imp-name" placeholder="Deck name" value="' +
    esc((preset && preset.name) || '') +
    '" maxlength="60"><textarea id="imp-text" placeholder="Commander&#10;1 Lathril, Blade of the Elves&#10;&#10;Deck&#10;1 Sol Ring&#10;1 Elvish Archdruid&#10;12 Forest"></textarea>' +
    '<div class="row"><button class="btn pri" data-act="import-go" data-v="new">Import as a new deck</button></div></div>');
  $('#modal').hidden = false;
  openImport.preset = preset || null;
}
function dropdown(input, box, filter, act) {
  const q = input.value.trim();
  if (q.length < 2) {
    box.hidden = true;
    return;
  }
  const r = searchCards(q, filter, 8),
    win = box.closest('#modal > .panel'),
    top = win && win.getBoundingClientRect().top;
  box.innerHTML =
    r.cards
      .map(
        c =>
          '<button data-act="' +
          act +
          '" data-n="' +
          esc(c.n) +
          '"><img alt="" src="' +
          artFor(c) +
          '"><span>' +
          (r.alt && r.alt.get(c._k) ? esc(r.alt.get(c._k)) + ' <small class="aka">(' + esc(c.n) + ')</small>' : nameHtml(c)) +   // found by its printed name
          '<small>' +
          esc(c.t) +
          '</small></span><span>' +
          pips(c.m) +
          '</span></button>'
      )
      .join('') ||
    '<p class="note" style="margin:8px">No match in the ' +
      (DBINFO.source === 'starter' ? 'starter library' : 'database') +
      '.</p>';
  box.hidden = false;
  if (win) showResults(box, top);
}
async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch (e) {
    setModal(
      '<div class="panel"><div class="ph"><h2>Copy this text</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><textarea id="copy-box" readonly></textarea></div>');
    $('#modal').hidden = false;
    const t = $('#copy-box');
    t.value = text;
    t.select();
  }
}
