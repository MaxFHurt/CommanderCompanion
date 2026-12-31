// ---------- storage ----------
// Saving (0.9.23). The decks are saved under Commander Companion's own names (cc.deckProfile, cc.deckDraft), not the old
// Deck Companion's (dc.profile, dc.draft): both apps sit on one site and share its storage, and an old Deck Companion page
// left open saved its stale copy over the new one whenever it was hidden. The old names are read once, to move decks
// saved before this build, and never written again.
// - Every save carries a number (saveRev, from the clock) and is also kept in this app's own IndexedDB, which survives
//   Safari clearing local storage and has room when local storage is full. Loading takes the newer copy.
// - A window saves only what it changed, and never over a newer save from another window: it takes the other window's
//   decks first, keeping its own newer ones.
// - If local storage is full, the app's caches (saved upgrade lists) are cleared to make room; a save that fails
//   everywhere says so on screen instead of failing silently.
let saveT = 0;
const PROF = {
  key: 'cc.deckProfile',
  draftKey: 'cc.deckDraft',
  revKey: 'cc.deckRev',
  legacy: 'dc.profile',
  legacyDraft: 'dc.draft',
  db: 'cc-deck-builder',
  rev: 0,
  at: Date.now(), // when this window last saved or took a save
  dirty: false,
  warned: 0,
  fail: false, // the last save reached neither copy: said in the deck's bar (saveNote) and tried again
  gone: new Set() // decks deleted in this window, so a merge with another window's save does not bring them back
};
const nextRev = () => Math.max(Date.now(), (PROF.rev || 0) + 1);
function loadLocal() {
  let p = lsGet(PROF.key),
    moved = false;
  if (!(p && Array.isArray(p.decks))) {
    p = lsGet(PROF.legacy);
    moved = !!(p && Array.isArray(p.decks));
  }
  if (p && Array.isArray(p.decks)) {
    migrateProfile(p); // profile versions (engine/contract.js): adds fields only, saved with the next change
    S.profile = p;
    PROF.rev = p.saveRev || 0;
  }
  let dr = lsGet(PROF.draftKey);
  if (!dr && moved) dr = lsGet(PROF.legacyDraft);
  // the open one among the unsaved decks: the profile holds it too, and its copy there may be newer (a sync since)
  const settled = {};
  S.draft = settleDrafts(S.profile, dr, settled);
  // the save number is written last: an older one means the unsaved deck (or the number) did not fit, so the device copy's is used
  PROF.short = !!(p && p.saveRev) && ((lsGet(PROF.revKey) || {}).rev || 0) < p.saveRev;
  // where this visit starts: the first change of a visit has an Undo step and a History version too
  undoMark();
  versionMark();
  stampDecks(false);
  baseMark();
  if ((moved || settled.changed) && !S.profile.example) {
    PROF.dirty = true;
    persist();
  }
}
// The IndexedDB copy, after the first screen is drawn: when it is newer (local storage was cleared, or was full), it wins.
async function loadDurable() {
  let rec = null;
  try {
    rec = await profDb('readonly', st => st.get('profile'));
  } catch (e) {
    return;
  }
  if (!rec || !rec.profile || !Array.isArray(rec.profile.decks) || (rec.rev || 0) <= (PROF.rev || 0)) {
    let back = false;
    if (rec && rec.profile && Array.isArray(rec.profile.decks) && !rec.profile.example) {
      if (PROF.short && !S.draft && rec.draft && Array.isArray(rec.draft.cards)) {
        S.draft = settleDrafts(S.profile, rec.draft, {});
        back = true;
      }
      // a deck whose later edits are only in the device copy (an older online copy was put over it before 26 Dec's fix)
      rec.profile.decks.forEach(t => {
        const m = t && S.profile.decks.find(x => x.id === t.id);
        if (!m || !((t.updatedAt || 0) > (m.updatedAt || 0)) || cardsSig(t) === cardsSig(m)) return;
        keepOther(t, m);
        become(m, t);
        back = true;
      });
    }
    if (back) {
      S.libV = (S.libV || 0) + 1;
      recsFor.k = null;
      PROF.dirty = true;
      await persist();
      render();
      toast('Your latest deck changes were brought back from this device’s saved copy.');
    } else if (!S.profile.example && (!rec || (rec.rev || 0) < (PROF.rev || 0))) durableSave(); // the copy is missing or older
    return;
  }
  if (PROF.dirty) {
    mergeProfile(rec.profile); // edited while the copy was being read
    render();
  } else {
    adoptProfile(rec.profile, rec.draft);
    PROF.dirty = true; // and back into local storage, now that a save makes room there
  }
  persist();
  toast('Your decks were brought back from this device’s saved copy.');
}
function profDb(mode, fn) {
  return new Promise((res, rej) => {
    let rq;
    const late = setTimeout(() => rej(new Error('IndexedDB did not answer')), 5000); // Safari can leave it hanging after a pause
    try {
      rq = indexedDB.open(PROF.db, 1);
    } catch (e) {
      clearTimeout(late);
      return rej(e);
    }
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onerror = () => {
      clearTimeout(late);
      rej(rq.error);
    };
    rq.onsuccess = () => {
      clearTimeout(late);
      const db = rq.result,
        tx = db.transaction('kv', mode),
        r = fn(tx.objectStore('kv'));
      tx.oncomplete = () => {
        db.close();
        res(r && r.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        rej(tx.error);
      };
    };
  });
}
function durableSave() {
  const rec = {rev: PROF.rev, at: Date.now(), profile: storedProfile(), draft: S.draft || null};
  // never over a newer copy (a sync that finished meanwhile)
  const put = JSON.parse(JSON.stringify(rec));
  return profDb('readwrite', st => {
    const g = st.get('profile');
    g.onsuccess = () => {
      if (!g.result || (g.result.rev || 0) <= put.rev) st.put(put, 'profile');
    };
  }).then(
    () => true,
    () => false
  );
}
// Take a profile saved elsewhere (another window, the IndexedDB copy) as this window's own.
// The decks already open here stay the same objects and take the new contents: a build or a window still working on one goes on
// working on the real deck (its result was lost before, when the deck was swapped for a new object under it).
function become(d, t) {
  if (d === t) return d;
  Object.keys(d).forEach(k => k in t || delete d[k]);
  return Object.assign(d, t);
}
// The cards of the copy that was not taken stay in the deck's History.
function keepOther(d, lost) {
  if (!lost.cards || !lost.cards.length || cardsSig(lost) === cardsSig(d)) return;
  const sig = cardsSig(lost);
  if ((d.versions || []).some(v => cardsSig(v) === sig)) return;
  (d.versions = d.versions || []).push({at: Date.now(), cards: lost.cards.map(e => ({n: e.n, q: e.q})), label: 'The copy from your other device or window'});
  if (d.versions.length > 25) d.versions.shift();
}
// The unsaved deck being worked on is part of the save (owner, 28 Dec: a build "Not saved yet" on the iPad was nowhere on the
// iPhone). In memory the open one is S.draft and profile.drafts holds the parked ones; in every saved copy, and so online and
// in backups, profile.drafts holds them all, the open one first. cc.deckDraft only says which one this device has open.
// profile.draftsGone: ids of the ones discarded, so a device that still has one open knows it was discarded and not just
// missing from a copy an older release wrote.
const openDraftOk = () => !!(S.draft && Array.isArray(S.draft.cards));
function storedProfile() {
  const parked = (S.profile.drafts || []).filter(x => x && !(S.draft && x.id === S.draft.id)),
    drafts = openDraftOk() ? [S.draft].concat(parked) : parked,
    has = new Set(drafts.map(x => x.id)),
    p = Object.assign({}, S.profile, {drafts});
  if (p.draftsGone) p.draftsGone = p.draftsGone.filter(id => !has.has(id));
  return p;
}
function draftGone(id) {
  S.profile.draftsGone = (S.profile.draftsGone || []).filter(x => x !== id).concat(id).slice(-60);
}
// A saved copy (p, all unsaved decks in p.drafts) as this window holds it: `dr`, the deck open here, is taken out of p.drafts
// and returned (null when it was saved or discarded elsewhere). A deck both saved and still unsaved is the saved one, with the
// newer of the two edits. `out.changed` says p no longer matches the copy it came from.
function settleDrafts(p, dr, out) {
  const ids = new Set(),
    newer = (a, b) => (a.updatedAt || 0) > (b.updatedAt || 0);
  p.drafts = (Array.isArray(p.drafts) ? p.drafts : []).filter(x => x && Array.isArray(x.cards) && !ids.has(x.id) && ids.add(x.id));
  // two copies of one deck into the object `into`: the newer edit is the deck, the other one's cards go to its History
  const join = (into, won, lost) => {
    const w = Object.assign({}, won),
      l = Object.assign({}, lost);
    become(into, w);
    keepOther(into, l);
    return into;
  };
  if (dr && Array.isArray(dr.cards)) {
    const t = p.drafts.find(x => x.id === dr.id);
    if (t) {
      p.drafts = p.drafts.filter(x => x !== t);
      if (newer(dr, t)) {
        out.changed = true;
        join(dr, dr, t);
      } else if (t !== dr) join(dr, t, dr);
    }
    const i = p.decks.findIndex(x => x && x.id === dr.id);
    if (i >= 0) {
      const d = p.decks[i];
      if (newer(dr, d)) out.changed = true;
      p.decks[i] = newer(dr, d) ? join(dr, dr, d) : join(dr, d, dr); // the same object: a build still working on it goes on
      if (t) out.changed = true;
      dr = null;
    } else if (!t) {
      if ((p.draftsGone || []).includes(dr.id)) dr = null;
      else out.changed = true; // from a release that did not save it with the rest
    }
  } else dr = null;
  p.drafts = p.drafts.filter(x => {
    const d = p.decks.find(y => y && y.id === x.id);
    if (!d) return true;
    out.changed = true;
    if (newer(x, d)) join(d, x, d);
    else keepOther(d, x);
    return false;
  });
  return dr;
}
// The decks already open here stay the same objects (see become), whether saved or parked.
function keepObjects(p) {
  const live = new Map(S.profile.decks.concat(S.profile.drafts || []).filter(Boolean).map(d => [d.id, d]));
  const same = t => {
    const d = t && live.get(t.id);
    if (!d) return t;
    live.delete(t.id);
    return become(d, t);
  };
  p.decks = p.decks.map(same);
  if (Array.isArray(p.drafts)) p.drafts = p.drafts.map(same);
}
// The open deck is not here any more (deleted, or its build discarded, elsewhere).
function deckStillOpen() {
  if (S.deckId && !S.profile.decks.some(x => x.id === S.deckId) && !(S.draft && S.draft.id === S.deckId)) {
    S.deckId = (S.profile.decks[0] || {}).id || null;
    S.open = false;
  }
}
// The save this window last wrote or took: what tells apart its own edits from another device's when both are joined.
let BASE = null;
const baseMark = () => (BASE = JSON.stringify(storedProfile()));
// The three-way join the online save uses (src/app/sync-merge.js), so both sides of the app join copies the same way.
let joinSaves = null;
import(new URL('../src/app/sync-merge.js', location.href).href).then(
  m => (joinSaves = m.mergeSaves),
  () => {}
);
// `draft`: the unsaved deck kept beside that copy (cc.deckDraft), which a release before 28 Dec left out of the copy itself.
function adoptProfile(p, draft) {
  migrateProfile(p);
  keepObjects(p);
  if (draft && Array.isArray(draft.cards)) {
    const known = [S.draft].concat(p.drafts || [], p.decks).some(x => x && x.id === draft.id);
    if (!known && !(p.draftsGone || []).includes(draft.id)) (p.drafts = p.drafts || []).push(draft);
  }
  const open = S.draft || (draft && (p.drafts || []).find(x => x && x.id === draft.id)) || null,
    out = {};
  S.draft = settleDrafts(p, open, out);
  S.profile = p;
  S.libV = (S.libV || 0) + 1;
  PROF.rev = p.saveRev || 0;
  PROF.at = Date.now();
  PROF.dirty = false;
  baseMark();
  versionCarry();
  UNDO.base = null;
  undoMark();
  versionMark();
  stampDecks(false);
  recsFor.k = null;
  deckStillOpen();
  priceSoon();
  if (out.changed) {
    PROF.dirty = true;
    clearTimeout(saveT);
    saveT = setTimeout(persist, 250);
  }
  render();
}
// Another window or device saved first: its copy, with what was changed here since the last save on top. Everything in the
// save is joined, not just the decks (28 Dec: the other device's Collection, buy lists and unsaved decks were left out).
function mergeProfile(theirs) {
  const list = (theirs.decks || []).filter(t => t && !PROF.gone.has(t.id));
  if (joinSaves && BASE) {
    const mine = JSON.parse(JSON.stringify(storedProfile())),
      p = joinSaves(JSON.parse(BASE), mine, Object.assign({}, theirs, {decks: list}), {remoteNewer: false}).merged;
    migrateProfile(p);
    keepObjects(p);
    const dr = S.draft && (p.drafts || []).find(x => x && x.id === S.draft.id);
    if (dr) become(S.draft, dr);
    S.draft = settleDrafts(p, S.draft, {});
    S.profile = p;
    S.libV = (S.libV || 0) + 1;
    recsFor.k = null;
  } else {
    // the join is not loaded yet (the first moments after opening): deck by deck
    const mine = new Map(S.profile.decks.map(d => [d.id, d])),
      seen = new Set(),
      out = [];
    list.forEach(t => {
      const m = mine.get(t.id);
      seen.add(t.id);
      if (!m) out.push(t);
      else if ((m.updatedAt || 0) >= (t.updatedAt || 0)) {
        if ((t.updatedAt || 0) > PROF.at) keepOther(m, t); // changed on both sides
        out.push(m);
      } else out.push(become(m, t)); // this window's cards stay in its History (versionCarry)
    });
    S.profile.decks.forEach((d, i) => {
      if (!seen.has(d.id)) out.splice(Math.min(i, out.length), 0, d);
    });
    S.profile.decks = out;
    const have = new Set((S.profile.drafts || []).concat(S.draft || []).map(x => x && x.id)),
      gone = S.profile.draftsGone || [];
    S.profile.drafts = (S.profile.drafts || []).concat((theirs.drafts || []).filter(x => x && !have.has(x.id) && !gone.includes(x.id)));
    S.draft = settleDrafts(S.profile, S.draft, {});
  }
  versionCarry();
  versionMark();
  stampDecks(false);
  UNDO.base = undoSnap(); // the next Undo step takes back the next edit, not what came in here
  deckStillOpen();
  priceSoon();
}
// A newer save than this window's (made while it was in the background or kept in the browser's memory): take it before
// anything is edited here, so an old copy of a deck is never what the next edit saves.
function takeNewer() {
  const r = (lsGet(PROF.revKey) || {}).rev || 0;
  if (r <= PROF.rev) return;
  const p = lsGet(PROF.key);
  if (!p || !Array.isArray(p.decks) || (p.saveRev || 0) !== r) return;
  if (PROF.dirty) {
    mergeProfile(p);
    persist();
    render();
  } else adoptProfile(p, lsGet(PROF.draftKey));
}
addEventListener('pageshow', ev => ev.persisted && takeNewer());
// Other windows of this app: take their saves as they happen (when this one has nothing waiting to be saved).
addEventListener('storage', ev => {
  if (ev.key !== PROF.revKey || !ev.newValue) return;
  const r = (JSON.parse(ev.newValue) || {}).rev || 0;
  if (r <= PROF.rev || PROF.dirty) return;
  const p = lsGet(PROF.key);
  if (p && Array.isArray(p.decks) && (p.saveRev || 0) === r) adoptProfile(p, lsGet(PROF.draftKey));
});
// Undo (main screen): every change to your decks, buy lists or library is recorded when it is saved, one step per action, so
// the Undo button puts back the state before the last action, whatever it was. Kept for this visit only (the last 30 steps).
const UNDO = {stack: [], base: null, seq: 0, at: -1, label: ''};
const undoSnap = () => JSON.stringify({p: S.profile, dr: S.draft || null}, (k, v) => (k === 'updatedAt' || k === 'px' ? undefined : v));
function undoMark() {
  const cur = undoSnap();
  if (UNDO.base == null) {
    UNDO.base = cur;
    return;
  }
  if (cur === UNDO.base) return;
  if (UNDO.at !== UNDO.seq) {
    UNDO.stack.push({s: UNDO.base, label: UNDO.label});
    if (UNDO.stack.length > 30) UNDO.stack.shift();
    UNDO.at = UNDO.seq;
  }
  UNDO.base = cur;
}
function undoLast() {
  const u = UNDO.stack.pop();
  if (!u) return;
  const o = JSON.parse(u.s),
    was = new Map(S.profile.decks.map(d => [d.id, d])),
    plain = d => JSON.stringify(d, (k, v) => (k === 'updatedAt' ? undefined : v));
  // the steps are kept without edit times: a deck without one lost to any other copy at the next sync
  o.p.decks.forEach(d => {
    const w = was.get(d.id);
    d.updatedAt = w && plain(w) === plain(d) ? w.updatedAt : Date.now();
  });
  S.profile = Object.assign(o.p, {updatedAt: Date.now(), px: S.profile.px});
  S.draft = o.dr || null;
  if (S.deckId && !S.profile.decks.some(x => x.id === S.deckId) && !(S.draft && S.draft.id === S.deckId)) {
    S.deckId = (S.profile.decks[0] || {}).id || null;
    if (!S.deckId) S.open = false;
  }
  S.libV = (S.libV || 0) + 1; // the Collection may be the older one now
  stampDecks(false);
  UNDO.base = undoSnap();
  UNDO.seq++;
  UNDO.at = UNDO.seq;
  recsFor.k = null;
  clearTimeout(saveT);
  saveT = setTimeout(persist, 300);
  PROF.dirty = true;
  $('#modal').hidden = true;
  render();
  toast('Undid: ' + (u.label || 'last change') + '.');
}
// Deck history: every saved change to a deck's cards keeps the version before it (the last 25, with when and what was done),
// so any earlier version can be looked at and restored. Kept with the deck, so it is in backups too.
const VLAST = new Map(),
  cardsSig = d => JSON.stringify(d.cards.map(e => [e.n, e.q]));
// A card put into a deck while it is on that deck's buy list: ask whether to take it off (never silently; other decks untouched).
function wantInstalled(d, prev) {
  if (S.noAsk || !(d.want || []).length) return;
  const was = new Map(prev.map(([n, q]) => [keyOf(n), q])),
    got = [];
  d.cards.forEach(e => {
    const k = keyOf(e.n),
      add = e.q - (was.get(k) || 0);
    if (add > 0 && d.want.some(x => keyOf(x.n) === k)) got.push(e.n);
  });
  if (got.length) setTimeout(() => askConfirm('want-installed', d.id, got.join('|')), 0);
}
// A change that arrives from another window or device (adoptProfile, mergeProfile): the deck's cards from before it are kept
// as a version too, unless that window or device already kept the same one.
// (an unsaved deck keeps its history too, and takes it along when it is saved: 26 Dec)
const versionDecks = () => (S.draft && Array.isArray(S.draft.cards) ? S.profile.decks.concat(S.draft) : S.profile.decks);
function versionCarry() {
  versionDecks().forEach(d => {
    const old = VLAST.get(d.id);
    if (old == null || old === cardsSig(d)) return;
    const V = d.versions || [],
      last = V[V.length - 1];
    if (last && JSON.stringify(last.cards.map(e => [e.n, e.q])) === old) return;
    (d.versions = V).push({at: Date.now(), cards: JSON.parse(old).map(([n, q]) => ({n, q})), label: 'Before a change from another device or window'});
    if (d.versions.length > 25) d.versions.shift();
  });
  VLAST.clear();
}
function versionMark() {
  versionDecks().forEach(d => {
    const sig = cardsSig(d),
      old = VLAST.get(d.id);
    if (old == null) {
      VLAST.set(d.id, sig);
      return;
    }
    if (old === sig) return;
    if (d !== S.draft) wantInstalled(d, JSON.parse(old));
    const prev = JSON.parse(old);
    (d.versions = d.versions || []).push({at: Date.now(), cards: prev.map(([n, q]) => ({n, q})), label: UNDO.label || ''});
    if (d.versions.length > 25) d.versions.shift();
    VLAST.set(d.id, sig);
  });
}
// Edit times: the decks whose contents changed since the last look, whichever deck is open (a card added to another deck from
// Card search left that deck's old time on it, and the edit could lose to another device's copy). What the app notes down by
// itself does not count as an edit.
const DSIG = new Map(),
  OWN_NOTES = ['updatedAt', 'versions', 'base', 'planSeen', 'goal', 'buySnap', 'pinTried', 'tierDecks', 'recP', 'libIn', 'libOf', 'libSeen'];
function stampDecks(edited) {
  const now = Date.now();
  versionDecks()
    .concat(S.profile.drafts || [])
    .forEach(d => {
      if (!d || !d.id) return;
      const c = Object.assign({}, d);
      OWN_NOTES.forEach(k => delete c[k]);
      const sig = JSON.stringify(c),
        old = DSIG.get(d.id);
      if (edited && old !== sig) d.updatedAt = now;
      DSIG.set(d.id, sig);
    });
}
function touch() {
  undoMark();
  versionMark();
  stampDecks(true);
  HOLD.fresh = false; // which deck has each owned copy (ui/collection.js)
  S.profile.updatedAt = Date.now();
  S.profile.example = false;
  PROF.dirty = true;
  clearTimeout(saveT);
  // a swap is saved at once (owner, 31 Oct: "every swap should trigger a save"); other edits a moment later, together
  if (S.saveNow) {
    S.saveNow = false;
    persist();
  } else saveT = setTimeout(persist, 250);
  liveSoon(5000); // and online (ui/cards.js)
}
// Local storage is full: clear what can be worked out or downloaded again, a step at a time: saved upgrade lists; EDHREC play
// data, set lists and printings (they filled the space and no deck could be saved: owner, 26 Dec); price history and the old
// app's copy. The same first steps are in src/data/room.js.
const ROOM = [
  /^dc\.(rec\.|recIdx$|upx\.)/,
  /^dc\.(edh\.|edht\.|edhtag\.|setcards\.|theme3\.|prt1$|preidx$)/,
  /^dc\.(ph|profile|draft)$/
];
function freeRoom(step) {
  try {
    Object.keys(localStorage).forEach(k => ROOM[step].test(k) && localStorage.removeItem(k)); // the list first: removing moves the others
  } catch (e) {}
}
function lsPut(k, text) {
  try {
    localStorage.setItem(k, text);
    return true;
  } catch (e) {}
  for (let i = 0; i < ROOM.length; i++) {
    freeRoom(i);
    try {
      localStorage.setItem(k, text);
      return true;
    } catch (e) {}
  }
  return false;
}
async function persist() {
  clearTimeout(saveT);
  if (!PROF.dirty) return; // nothing changed here: never write this window's copy over a newer one
  const there = lsGet(PROF.revKey);
  if (there && (there.rev || 0) > PROF.rev) {
    const p = lsGet(PROF.key);
    if (p && Array.isArray(p.decks) && (p.saveRev || 0) === there.rev) mergeProfile(p);
    PROF.rev = Math.max(PROF.rev, there.rev || 0);
  }
  PROF.rev = nextRev();
  PROF.at = Date.now();
  S.profile.saveRev = PROF.rev;
  PROF.dirty = false;
  const text = JSON.stringify(storedProfile());
  const ok =
    lsPut(PROF.key, text) &&
    lsPut(PROF.draftKey, JSON.stringify(S.draft || null)) &&
    lsPut(PROF.revKey, JSON.stringify({rev: PROF.rev}));
  if (ok) BASE = text;
  const kept = await durableSave();
  const failed = !ok && !kept;
  if (!ok && kept) BASE = text;
  if (failed) {
    PROF.dirty = true; // still waiting: tried again
    clearTimeout(saveT);
    saveT = setTimeout(persist, 5000);
    if (Date.now() - PROF.warned > 15000) {
      PROF.warned = Date.now();
      toast('Not saved: this browser is out of room or is blocking storage. Save a backup from Profile now.');
    }
  }
  if (failed !== PROF.fail) {
    PROF.fail = failed;
    saveNoteShow();
  }
  if (S.autoBackup) writeLinked();
}
// What the deck's bar says about saving, true at that moment: on this device, and online (what the last sync did, src/app/online-profile.js).
function saveNote() {
  if (PROF.fail) return '<span class="chip warn">Not saved: this device is out of room. Trying again…</span>';
  const st = lsGet('cc.sync.status') || {},
    build = !!S.draft && S.draft.id === S.deckId; // an unsaved deck: kept like the others, but not one of My Decks yet
  if (st.state === 'error') return '<span class="chip warn">Saved on this device, but the online save failed. It tries again when you reopen the app.</span>';
  if (st.state === 'offline') return 'Saved on this device · online save waits for a connection';
  return build ? 'Kept' + (linkedOnline() ? ' and synced' : '') + ' as you go, but not in My Decks until you save it' : 'Saved · changes save as you go';
}
// Its place in the bar. Phones and small iPads hide the bar's notes for room, but a save that failed is always shown.
function saveNoteBox() {
  const h = saveNote();
  return '<span id="save-note"' + (/chip warn/.test(h) ? '' : ' class="note"') + ' style="flex:1">' + h + '</span>';
}
// Do two devices hold the same deck? A short code made from its cards and their printings: the same code is the same deck
// (owner, 28 Dec: the way to tell was to export both lists).
function deckCode(d) {
  const L = d.cards.map(e => [norm(e.n), e.q, pinKey(e)].join('|')).sort(),
    abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = 2166136261;
  for (const ch of [norm(d.commander || ''), pinKey(cmdPin(d)), norm(d.partner || '')].concat(L).join('\n')) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  h ^= h >>> 15;
  return [0, 5, 10, 15].map(i => abc[(h >>> i) & 31]).join('');
}
function deckCodeHtml(d) {
  if (!d || !Array.isArray(d.cards)) return '';
  const st = lsGet('cc.sync.status') || {},
    ok = linkedOnline() && !PROF.dirty && ['saved', 'same', 'loaded', 'loaded-game', 'merged'].includes(st.state) && Date.parse(st.at) >= (d.updatedAt || 0);
  return (
    '<p class="note deckcode">Deck code <b>' + deckCode(d) + '</b>' +
    (ok ? ' · synced ' + new Date(st.at).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) : linkedOnline() ? ' · not synced yet' : '') +
    '. The same code on another device means the same cards and printings.</p>'
  );
}
function saveNoteShow() {
  const el = $('#save-note');
  if (el) el.outerHTML = saveNoteBox();
}
addEventListener('cc-sync', saveNoteShow);
function idb(mode, fn) {
  return new Promise((res, rej) => {
    let rq;
    try {
      rq = indexedDB.open('deck-companion', 1);
    } catch (e) {
      return rej(e);
    }
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => {
      // what is thrown in here reached nobody: the promise never settled, and whoever waited for it waited forever (28 Dec)
      try {
        const tx = rq.result.transaction('kv', mode),
          r = fn(tx.objectStore('kv'));
        tx.oncomplete = () => res(r && r.result);
        tx.onerror = tx.onabort = () => rej(tx.error);
      } catch (e) {
        rej(e);
      }
    };
  });
}
function cardLogHtml() {
  const P = S.profile,
    cd = P && P.cardData,
    log = (P && P.cardLog) || [],
    fmt = t => new Date(t).toLocaleString([], {dateStyle: 'medium', timeStyle: 'short'});
  if (!cd)
    return '<div class="grp"><span class="lab">Last rewrite</span><p class="note" style="margin:0">No download has been recorded in this profile yet. The next one will be listed here.</p></div>';
  return (
    '<div class="grp"><span class="lab">Last rewrite · saved in your profile</span><div class="row"><span class="chip good">' +
    esc(fmt(cd.at)) +
    '</span><span class="chip">' +
    (cd.n || 0).toLocaleString() +
    ' cards</span><span class="chip">' +
    esc(cd.why || '') +
    '</span></div>' +
    (log.length > 1
      ? '<div class="allrows">' +
        log
          .slice(1)
          .map(
            x =>
              '<div class="note">' +
              esc(fmt(x.at)) +
              ' · ' +
              (x.n || 0).toLocaleString() +
              ' cards · ' +
              esc(x.why || '') +
              '</div>'
          )
          .join('') +
        '</div>'
      : '') +
    '<p class="note" style="margin:0">This record is part of your profile, so it is also in your backup file. If Safari clears this site’s storage, restoring the backup brings the record back; the card data itself has to be downloaded once more.</p></div>'
  );
}
// Combos: Commander Spellbook's list, trimmed by the weekly card-data job (tools/build-combos.mjs) and served from the repo's
// card-data branch. Saved in this browser and refreshed after a week. Without it, everything works; decks just don't
// show combos or finishing routes.
// Card strength (roadmap 6.1): what every EDHREC bracket of ~950 commanders plays (tools/strength), served from the
// card-data branch and kept in this browser for a week.
const STRENGTH_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/strength.json.gz';
async function loadStrength(force) {
  if (typeof useStrength !== 'function') return;
  try {
    let v = await idb('readonly', st => st.get('strength'));
    if (v && v.j) useStrength(v.j);
    if (!force && v && Date.now() - v.ts < 7 * 864e5) return;
    if (typeof DecompressionStream === 'undefined') return;
    const r = await fetch(STRENGTH_URL, {cache: 'no-cache'});
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if (!j || !j.cards) throw new Error('empty');
    useStrength(j);
    idb('readwrite', st => st.put({j, ts: Date.now()}, 'strength')).catch(() => {});
    render();
  } catch (e) {}
}
// one commander's bracket data (strength/<EDHREC page name>.json, about 6 KB), when a deck with that commander is opened
const STR_CMD_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/strength/';
async function loadStrengthCmd(name) {
  if (typeof useStrengthCmd !== 'function' || !name) return;
  const slug = strSlug(name);
  if (!slug || STRENGTH.cmd.has(slug)) return;
  try {
    const v = await idb('readonly', st => st.get('str:' + slug));
    if (v && v.j) useStrengthCmd(slug, v.j);
    if (v && Date.now() - v.ts < 7 * 864e5) return render();
    const r = await fetch(STR_CMD_URL + encodeURIComponent(slug) + '.json', {cache: 'no-cache'});
    if (!r.ok) return; // a commander without enough decks: the ratings across all commanders still apply
    const j = await r.json();
    useStrengthCmd(slug, j);
    idb('readwrite', st => st.put({j, ts: Date.now()}, 'str:' + slug)).catch(() => {});
    render();
  } catch (e) {}
}
const COMBO_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/combos.json.gz';
let COMBO_RAW = null;
async function loadCombos(force) {
  try {
    if (!COMBO_RAW) {
      const v = await idb('readonly', st => st.get('combos'));
      if (v && v.j) COMBO_RAW = v;
    }
    if (COMBO_RAW && LIB.length) useCombos(COMBO_RAW.j);
    if (!force && COMBO_RAW && Date.now() - COMBO_RAW.ts < 7 * 864e5) return;
    if (typeof DecompressionStream === 'undefined') {
      if (!COMBOS.list.length) COMBOS.state = 'unsupported';
      return;
    }
    COMBOS.state = COMBOS.list.length ? COMBOS.state : 'loading';
    const r = await fetch(COMBO_URL, {cache: 'no-cache'});
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if (!j || !Array.isArray(j.combos) || !j.combos.length) throw new Error('empty');
    COMBO_RAW = {j, ts: Date.now()};
    try {
      await idb('readwrite', st => st.put(COMBO_RAW, 'combos'));
    } catch (e) {}
    if (LIB.length) useCombos(j);
    render();
  } catch (e) {
    if (!COMBOS.list.length) COMBOS.state = 'fail';
  }
}
async function loadSavedLibrary() {
  let complete = false,
    hadRows = false;
  loadPop.cards = true;
  loadPop();
  try {
    const v = await idb('readonly', s => s.get('cards'));
    if (v && v.rows && v.rows.length) {
      hadRows = true;
      complete =
        !!v.ts && v.rows.some(r => r.sc) && v.rows.some(r => r.rar) && v.rows.some(r => 'gc' in r) && v.rows.some(r => 'cn' in r);
      useFull(cleanRows(v.rows), v.when, complete, v.ts); // (stores made before 28 Dec carry old readings)
      render();
    }
  } catch (e) {}
  loadPop.cards = false;
  loadPop();
  // Ask the browser to keep the saved card data, so it is not cleared (and downloaded again) when storage runs low.
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {}
  // The profile keeps a record of each card-data download. After the browser's storage is cleared and a backup is
  // restored, that record brings back when the data was last rewritten and which release it covered.
  {
    const cd = S.profile && S.profile.cardData;
    if (cd && cd.at) {
      if (!lsGet('dc.dlAt')) lsSet('dc.dlAt', cd.at);
      if (!lsGet('dc.relSig') && cd.sig) lsSet('dc.relSig', cd.sig);
    }
  }
  if (!complete)
    autoUpdate(null, hadRows ? 'Saved card data was from an older version of the app' : 'No card data was saved in this browser');
  else checkReleases();
  loadCombos();
  loadStrength.wait = loadStrength();
  loadPrices();
  pinPrices();
  loadAltNames();
  bracketTags();
}
// Printed names (owner, 8 Nov: "The search function can't find newly renamed printings"): the card-data job's alt.json lists
// every printed (flavor) name with its real card; downloaded once a day and kept in this browser, the names the built-in list
// lacks are added (library.js addAltNames), so search, imports and decklists know a reskin printed after this build.
const ALT_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/alt.json';
async function loadAltNames() {
  try {
    const kept = lsGet('dc.alt');
    if (kept && kept.m && addAltNames(kept.m)) render();
    if (kept && Date.now() - (kept.at || 0) < 24 * 3600e3) return;
    if (Date.now() - (lsGet('dc.altCheck') || 0) < 3600e3) return;
    lsSet('dc.altCheck', Date.now());
    const r = await fetch(ALT_URL, {cache: 'no-cache'});
    if (!r.ok) throw new Error('status ' + r.status);
    const m = await r.json();
    if (!m || typeof m !== 'object') return;
    lsSet('dc.alt', {at: Date.now(), m});
    if (addAltNames(m)) render();
  } catch (e) {}
}
// Prices: every day at 4:00 a.m. New York time the card-data job saves each card's cheapest TCGplayer price
// (prices.json.gz on the Deck-Companion card-data branch; see tools/fetch-card-data.mjs there). The app downloads that one
// small file once a day, keeps it in this browser and puts its prices on the cards, so prices are at most a day old
// without downloading the whole card list again. Card data downloaded later than the file keeps its own (newer) prices.
const PRICE_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/prices.json.gz';
let PX = null; // {at: ISO time the prices were taken, source: 'tcgplayer.com', p: {card name: US dollars}}
// Prices read from Scryfall since the day's file, by the card window (it lists every printing with its price today): card name ->
// [when, dollars]. The card then costs that everywhere, so one card never shows two prices (owner, 28 Dec: $0.27 beside $0.28).
const NEWPX = new Map();
// a printing's price read just now
function pinRead(id, p) {
  PINPX.set(id, p);
  if (PINS.at) PINS.at.set(id, [Date.now(), p]);
  priceSoon();
}
function newerPrices(c, list) {
  if (!c || DBINFO.source !== 'full') return false;
  let ch = false;
  // printings the decks use
  list.forEach(x => {
    if (x.p != null && PINPX.has(x.id)) {
      ch = ch || PINPX.get(x.id) !== x.p;
      pinRead(x.id, x.p);
    }
  });
  const L = list.filter(x => x.p != null);
  if (!L.length || list.length >= 700) return ch; // a list cut short may miss the cheapest
  const p = Math.min(...L.map(x => x.p));
  NEWPX.set(c.n, [Date.now(), p]);
  priceSoon();
  if (c.p !== p) (c.p = p), (ch = true);
  return ch;
}
// One price a card on every device (owner, 28 Dec: the same deck read $327 on the iPhone and $333 on the iPad). Each device reads
// prices at its own times, so the same cards could add up differently. The prices of the cards in decks and buy lists are kept in
// the save too, S.profile.px: {printing id, "set/number" or "n:" + card name -> {savedAt: when it was read, p: dollars}}. The
// newest reading of a card is the price on every device (sync-merge.js picks by savedAt). It is no edit: no deck's time moves and
// Undo leaves it alone.
const SHARE = {t: 0, hold: true};
const nameKey = n => 'n:' + n;
function priceSoon() {
  clearTimeout(SHARE.t);
  SHARE.t = setTimeout(priceShare, 300);
}
// what this device itself last read for a card with no printing of its own: [when, dollars]
function ownPrice(c) {
  const day = DBINFO.px && PX && typeof PX.p[c.n] === 'number' ? Date.parse(PX.at) : DBINFO.ts || 0,
    nw = NEWPX.get(c.n);
  return nw && nw[0] > day ? nw : [day, c.p];
}
function priceShare() {
  const P = S.profile;
  if (!P || P.example || DBINFO.source !== 'full' || !PINS.at) return;
  const now = Date.now(),
    next = Object.assign({}, P.px),
    used = new Set();
  let wrote = false,
    drew = false;
  const settle = (k, own, shown, put) => {
    used.add(k);
    const t = next[k] && next[k].savedAt <= now + 864e5 ? next[k] : null, // a clock set wrong must not hold a price for ever
      mine = own && own[0] && own[1] != null && (!t || own[0] > t.savedAt);
    if (mine && (!t || t.p !== own[1])) {
      next[k] = {savedAt: own[0], p: own[1]};
      wrote = true;
    }
    const v = next[k] && (mine || t) ? next[k] : null;
    if (v && v.p !== shown) {
      put(v);
      drew = true;
    }
  };
  pinsNeeded().forEach((_, k) => settle(k, PINS.at.get(k), PINPX.get(k), v => PINPX.set(k, v.p)));
  priceNames().forEach(c => settle(nameKey(c.n), ownPrice(c), c.p, v => ((c.p = v.p), NEWPX.set(c.n, [v.savedAt, v.p]))));
  for (const k in next)
    if (!used.has(k) && !(next[k].savedAt > now - 7 * 864e5)) {
      delete next[k];
      wrote = true;
    }
  if (drew) render();
  if (!wrote || SHARE.hold) return; // the other devices' prices come in first when the page opens (cards.js syncDeckPage)
  P.px = next;
  PROF.dirty = true;
  clearTimeout(saveT);
  saveT = setTimeout(persist, 250);
  liveSoon(5000);
}
// The cards in decks and buy lists that are shown at their cheapest printing's price.
function priceNames() {
  const out = new Set(),
    P = S.profile,
    add = (n, e) => {
      const c = n && !(e && entryPrice(e) != null) && find(n);
      if (c) out.add(c);
    };
  for (const d of P.decks.concat(P.drafts || [], S.draft || [])) {
    add(d.commander, cmdPin(d));
    add(d.partner);
    d.cards.concat(d.want || []).forEach(e => add(e.n, e));
  }
  (P.want || []).forEach(e => add(e.n, e));
  return out;
}
function applyPrices() {
  DBINFO.px = '';
  if (!PX || !PX.p || !LIB.length || DBINFO.source !== 'full') return false;
  if (DBINFO.ts && Date.parse(PX.at) < DBINFO.ts) return false;
  for (const c of LIB) {
    if (c.src !== 'full') continue;
    const v = PX.p[c.n],
      nw = NEWPX.get(c.n);
    if (nw && nw[0] > Date.parse(PX.at)) c.p = nw[1];
    else if (typeof v === 'number') c.p = v;
  }
  DBINFO.px = PX.at;
  priceSoon();
  return true;
}
async function loadPrices() {
  try {
    if (!PX) {
      const v = await idb('readonly', s => s.get('prices'));
      if (v && v.p && v.at) {
        PX = v;
        if (applyPrices()) render();
      }
    }
    // A new file is published once a day; look for it when ours is over a day old, at most once an hour.
    if (PX && Date.now() - Date.parse(PX.at) < 24 * 3600e3) return;
    if (Date.now() - (lsGet('dc.pxCheck') || 0) < 3600e3 || typeof DecompressionStream === 'undefined') return;
    lsSet('dc.pxCheck', Date.now());
    const r = await fetch(PRICE_URL, {cache: 'no-cache'});
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if (!j || !j.p || !j.at || (PX && Date.parse(j.at) <= Date.parse(PX.at))) return;
    PX = j;
    try {
      await idb('readwrite', s => s.put(PX, 'prices'));
    } catch (e) {}
    if (applyPrices()) {
      if (DBINFO.complete) recordPrices(PX.at);
      render();
    }
  } catch (e) {}
}
// Prices of the printings the player's decks and buy lists use (a precon's own, or one picked by hand). They were saved with
// the card when the printing was set and never moved again. Now read once a day, 75 a request, and kept on this device only:
// writing them into the decks would mark every deck as edited each day.
const PINS = {at: null, busy: false, tried: 0};
function pinsNeeded() {
  const need = new Map(),
    add = e => {
      const k = pinKey(e);
      if (k && !need.has(k)) need.set(k, e.pid ? {id: e.pid} : {set: e.psc, collector_number: String(e.pcn)});
    },
    P = S.profile || {};
  for (const d of (P.decks || []).concat(P.drafts || [], S.draft || [])) {
    add(cmdPin(d));
    d.cards.concat(d.want || []).forEach(add);
  }
  (P.want || []).forEach(add);
  return need;
}
async function pinPrices() {
  if (PINS.busy) return;
  PINS.busy = true;
  let ch = false;
  try {
    if (!PINS.at) {
      let v = null;
      try {
        v = await idb('readonly', s => s.get('pinpx'));
      } catch (e) {}
      PINS.at = new Map((v && v.rows) || []); // key -> [when read, dollars or null]
      PINS.at.forEach((r, k) => r[1] != null && PINPX.set(k, r[1]));
      ch = PINPX.size > 0;
    }
    const need = pinsNeeded(),
      due = [...need].filter(([k]) => !(Date.now() - (PINS.at.get(k) || [0])[0] < 24 * 3600e3));
    if (due.length && Date.now() - PINS.tried > 10 * 60e3) {
      for (let i = 0; i < due.length; i += 75) {
        const part = due.slice(i, i + 75),
          r = await fetch('https://api.scryfall.com/cards/collection', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({identifiers: part.map(x => x[1])})
          });
        if (!r.ok) throw new Error('status ' + r.status);
        const got = new Map();
        for (const o of (await r.json()).data || []) {
          got.set(o.id, priceOf(o));
          got.set(o.set + '/' + o.collector_number, priceOf(o));
        }
        for (const [k] of part) {
          const p = got.has(k) ? got.get(k) : null;
          PINS.at.set(k, [Date.now(), p]);
          if (p != null) PINPX.set(k, p);
          else PINPX.delete(k);
        }
        ch = true;
        if (i + 75 < due.length) await new Promise(z => setTimeout(z, 120));
      }
      PINS.at.forEach((r, k) => need.has(k) || PINS.at.delete(k));
      await idb('readwrite', s => s.put({rows: [...PINS.at]}, 'pinpx'));
    }
  } catch (e) {
    PINS.tried = Date.now(); // offline or refused: the last prices stay, and it is asked again later
  } finally {
    PINS.busy = false;
  }
  priceSoon();
  if (ch) render();
}
// Where and when the prices shown were taken: "at tcgplayer.com at 04:00 EST", with the date when it was not today
// (New York time). Prices from a card download made after the daily file carry that download's time.
function priceStamp(c) {
  if (DBINFO.source !== 'full') return '';
  const nw = c && NEWPX.get(c.n);
  if (nw && Date.now() - nw[0] < 3600e3) return 'at tcgplayer.com, checked just now';
  const at = Math.max(DBINFO.px ? Date.parse(DBINFO.px) : DBINFO.ts, nw ? nw[0] : 0);
  if (!at) return '';
  const src = (DBINFO.px && PX && PX.source) || 'tcgplayer.com',
    tz = 'America/New_York',
    d = new Date(at),
    day = x => x.toLocaleDateString('en-US', {timeZone: tz}),
    time = d.toLocaleTimeString('en-US', {timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short'}),
    date = day(d) === day(new Date()) ? '' : ' on ' + d.toLocaleDateString('en-US', {timeZone: tz, month: 'short', day: 'numeric'});
  return 'at ' + src + date + ' at ' + time;
}
// Bracket card lists from Scryfall's card tags: mass land denial and extra turns. Kept for a week, then refreshed, so
// new cards join the lists without an app update. (Game Changers come with the card data itself.)
function useTags(t) {
  BTAGS = {mld: new Set((t.mld || []).map(norm)), turns: new Set((t.turns || []).map(norm)), v: (BTAGS.v || 0) + 1};
}
async function bracketTags() {
  const saved = lsGet('dc.btags');
  if (saved && saved.mld) useTags(saved);
  if (saved && Date.now() - saved.ts < 7 * 864e5) return;
  try {
    const names = async q => {
      const out = [];
      let url = 'https://api.scryfall.com/cards/search?q=' + encodeURIComponent(q + ' game:paper') + '&unique=cards';
      while (url) {
        const r = await sfetch(url);
        if (r.status === 404) break;
        if (!r.ok) throw new Error('status ' + r.status);
        const j = await r.json();
        (j.data || []).forEach(c => out.push(c.name));
        url = j.has_more ? j.next_page : null;
      }
      return out;
    };
    const t = {ts: Date.now(), mld: await names('otag:mass-land-denial'), turns: await names('otag:extra-turn')};
    if (t.mld.length || t.turns.length) {
      lsSet('dc.btags', t);
      useTags(t);
      render();
    }
  } catch (e) {}
}
function useFull(rows, when, complete, ts) {
  buildIndex(mergeLibrary(STARTER, rows));
  DBINFO = {source: 'full', count: LIB.length, when, complete: !!complete, ts: ts || 0};
  ART.clear();
  warmTags();
  const px = applyPrices();
  priceSoon();
  if (complete) {
    recordPrices(px ? PX.at : when);
    clearTimeout(wkWarm.t);
    wkWarm.done = false;
    wkWarm.t = setTimeout(wkWarm, 5000);
  }
}
// Reading every card's text for its jobs and themes (tags, kept on each card) takes a few seconds the first time; the first
// deck opened after loading used to wait for it. It is done here in small slices while the app is idle, so the screen never
// stalls. Same results as reading on first use: the engine settings are fixed before card data loads.
// Readings kept from the last launch (roadmap 6.2; engine readPack/readApply) are put back first, in the same small slices;
// only cards with no stored reading are read, and the store is written again when the complete card data had new ones.
function warmTags() {
  warmTags.done = false; // recsFor waits for it (ui/library.js recsHold); warmTags.at: how far it is, for the loading message
  warmTags.at = 0;
  const gen = (warmTags.gen = (warmTags.gen || 0) + 1),
    list = LIB,
    t0 = performance.now();
  let i = 0,
    j = 0,
    fresh = 0,
    P = null,
    sig = '',
    same = false;
  const step = () => {
    if (warmTags.gen !== gen) return;
    const end = performance.now() + 12;
    while (P && j < list.length && performance.now() < end) {
      READS.used += readApply(P, sig, same, j, j + 500);
      j += 500;
    }
    while (i < list.length && performance.now() < end) {
      const c = list[i++];
      if (!c._t) fresh++;
      tags(c);
    }
    warmTags.at = i / Math.max(1, list.length);
    if (i < list.length) setTimeout(step, 4);
    else {
      warmTags.done = true;
      if (S.view === 'decks' && S.open) setTimeout(render, 0); // the deck waiting for it
      READS.ms = Math.round(performance.now() - t0);
      READS.fresh = Math.max(fresh, list.length - READS.used); // read here, whether by this or by a deck opened meanwhile
      if (READS.fresh && DBINFO.complete) readsSave();
    }
  };
  READS.used = 0;
  readsLoad().then(
    x => {
      if (x && x.sig === (sig = readSigNow())) {
        P = x;
        same = !!x.data && x.data === readsData();
      }
      setTimeout(step, 400);
    },
    () => setTimeout(step, 400)
  );
}
const READS = {used: 0, fresh: 0, ms: 0, saved: 0};
// what the stored readings must match: the engine that made them (its fingerprint, tools/build.sh), so an update that leaves the
// engine alone does not make a phone read all the cards again; with ?dev=1 the build number
const readSigNow = () => readSig(window.ENG || window.BUILD);
// the card data the readings were made from: the same file means the same card texts
function readsData() {
  return [DBINFO.source, DBINFO.count, DBINFO.when, DBINFO.ts || 0].join('|');
}
function readsLoad() {
  if (S.noReads || typeof indexedDB === 'undefined') return Promise.resolve(null);
  return idb('readonly', st => st.get('reads')).catch(() => null);
}
function readsSave() {
  if (S.noReads || typeof indexedDB === 'undefined') return;
  try {
    const P = readPack(readSigNow());
    P.data = readsData();
    idb('readwrite', st => st.put(P, 'reads')).then(
      () => (READS.saved = Object.keys(P.rows).length),
      () => {}
    );
  } catch (e) {}
}
// Price history: each time complete card data arrives, the prices of the cards you care about (your decks, library, buy
// lists and cards you have opened) are kept by the data's date, so history starts when this shipped and grows over time.
// Kept small for phones: a new point only when a price changes, up to 60 per card and 3,000 cards, oldest dropped first.
const PH_KEY = 'dc.ph';
function phLoad() {
  const v = lsGet(PH_KEY);
  return v && v.m ? v : {m: {}};
}
function phTracked() {
  const P = S.profile,
    out = new Set();
  const add = n => {
    if (n) out.add(norm(n));
  };
  P.decks.concat(S.draft ? [S.draft] : []).forEach(d => {
    d.cards.forEach(e => add(e.n));
    add(d.commander);
    add(d.partner);
    (d.want || []).forEach(x => add(x.n));
    Object.keys(d.recP || {}).forEach(add);
  });
  Object.keys(lib()).forEach(add);
  myWant().forEach(x => add(x.n));
  (phLoad().seen || []).forEach(add);
  return out;
}
function recordPrices(when) {
  const day = String(when || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const H = phLoad(),
    T = phTracked();
  T.forEach(k => {
    const c = IDX.get(k);
    if (!c || c.p == null || isBasic(c.n)) return;
    const L = H.m[k] || (H.m[k] = []),
      last = L[L.length - 1];
    if (last && last[0] === day) last[1] = c.p;
    else if (!last || (last[0] < day && last[1] !== c.p)) L.push([day, c.p]);
    if (L.length > 60) L.splice(0, L.length - 60);
  }); // a point only when the price changes
  const keys = Object.keys(H.m);
  if (keys.length > 3000) {
    keys
      .sort((a, b) => (H.m[a][H.m[a].length - 1][0] < H.m[b][H.m[b].length - 1][0] ? -1 : 1))
      .slice(0, keys.length - 3000)
      .forEach(k => delete H.m[k]);
  }
  H.at = day;
  lsSet(PH_KEY, H);
}
function phOf(c) {
  const L = c && phLoad().m[c._n];
  return L && L.length ? L : null;
}
function phSeen(c) {
  if (!c) return;
  const H = phLoad();
  H.seen = (H.seen || [])
    .filter(k => k !== c._n)
    .concat([c._n])
    .slice(-200);
  if (!H.m[c._n] && c.p != null && DBINFO.complete && DBINFO.when) H.m[c._n] = [[String(DBINFO.when).slice(0, 10), c.p]];
  lsSet(PH_KEY, H);
}
function phHtml(c) {
  let L = phOf(c);
  if (!L) return '';
  const nw = NEWPX.get(c.n), // read a moment ago: the history ends at the price shown above it
    day = nw && new Date(nw[0]).toLocaleDateString('en-CA', {timeZone: 'America/New_York'});
  if (nw && L[L.length - 1][1] !== nw[1]) L = L.filter(x => x[0] < day).concat([[day, nw[1]]]);
  const f = L[0],
    l = L[L.length - 1],
    // a few cents either way is no news: 1 cent on a 27-cent card read as an orange +4% (owner, 28 Dec)
    ch = f[1] && Math.abs(l[1] - f[1]) >= 0.095 ? (l[1] - f[1]) / f[1] : 0,
    fmt = x => '$' + x.toFixed(2);
  if (L.length < 2)
    return (
      '<dt>Price history</dt><dd><span class="note">Tracking since ' +
      esc(f[0]) +
      ' (' +
      fmt(f[1]) +
      '). The history grows each day as the morning prices arrive.</span></dd>'
    );
  const lo = Math.min(...L.map(x => x[1])),
    hi = Math.max(...L.map(x => x[1])),
    W = 120,
    Hh = 28,
    pts = L.map(
      (x, i) =>
        ((i * W) / (L.length - 1)).toFixed(1) + ',' + (hi - lo < 0.095 ? Hh / 2 : Hh - ((x[1] - lo) / (hi - lo)) * Hh).toFixed(1)
    ).join(' ');
  return (
    '<dt>Price history</dt><dd><svg class="spark" viewBox="0 0 ' +
    W +
    ' ' +
    Hh +
    '" width="' +
    W +
    '" height="' +
    Hh +
    '" role="img" aria-label="Price from ' +
    fmt(f[1]) +
    ' to ' +
    fmt(l[1]) +
    '"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' +
    pts +
    '"/></svg> ' +
    fmt(f[1]) +
    ' on ' +
    esc(f[0]) +
    ' → ' +
    fmt(l[1]) +
    ' on ' +
    esc(l[0]) +
    ' <span class="chip ' +
    (ch > 0.02 ? 'warn' : ch < -0.02 ? 'good' : '') +
    '">' +
    (Math.abs(ch) <= 0.02 ? 'Steady' : (ch > 0 ? '▲ +' : '▼ −') + Math.abs(ch * 100).toFixed(0) + '%') +
    '</span> · low ' +
    fmt(lo) +
    ', high ' +
    fmt(hi) +
    '</dd>'
  );
}
function setStatus(t) {
  // the Building window shows the deck-building steps only (not the card-data download's messages)
  const gb = $('#genbuild-msg');
  if (gb && t && /^(Thinking|Reading)/.test(t)) gb.textContent = t;
  const el = $('#status');
  if (el) {
    const was = el.hidden;
    el.textContent = t;
    el.hidden = !t;
    if (was !== el.hidden) fitWork();
  }
}
// Building a deck takes a few seconds (longer on a phone: the build is polished until no upgrade is left). The status line says
// the app is thinking, with the spinner, and is drawn before the work starts so the screen never looks frozen (owner: wait
// rather than shift; "it's okay to tell the user the app is thinking").
async function thinkThen(msg, fn) {
  if (thinkThen.busy) {
    toast('Still building the last deck. It will open when it is ready.');
    return;
  }
  thinkThen.busy = true;
  const el = $('#status');
  setStatus(msg);
  if (el) el.classList.add('think');
  await new Promise(r => setTimeout(r, 60));
  try {
    return await fn();
  } finally {
    thinkThen.busy = false;
    if (el) el.classList.remove('think');
    setStatus('');
  }
}
// Background building (Build 143): a generated deck is built by work.js on another core, with the same engine and the same
// data the page has, so the page stays responsive and the thinking animation keeps moving. Without a worker, or if the
// worker fails, the page builds the deck itself (genDeck), as before. The deck comes out the same either way.
const WK = {w: null, ok: true, seq: 0, cb: new Map(), sig: {}};
// Helper cores (Build 144): as many as the device reports beyond the page's own, up to 5. Each takes a share of every batch of
// swaps the score check measures, holding only the cards it needs (about 12 MB each). Past 5 they would sit idle: a batch is
// rarely big enough to give more cores a useful share. S.cores sets the number (tests).
function wkCores() {
  const n = S.cores != null ? S.cores : (navigator.hardwareConcurrency || 4) - 1;
  return Math.max(0, Math.min(5, n | 0));
}
function wkGet() {
  if (!WK.ok || S.noWorker || typeof Worker === 'undefined') return null;
  if (WK.w) return WK.w;
  try {
    const v = 'work.js?v=' + (window.BUILD || '') + (window.DEV ? '&dev=1' : ''), // the worker loads what the page loaded
      w = new Worker(v);
    w.onmessage = ev => {
      const m = ev.data || {},
        f = WK.cb.get(m.id);
      if (f) {
        WK.cb.delete(m.id);
        f(m);
      }
    };
    w.onerror = () => {
      WK.ok = false;
      WK.w = null;
      WK.cb.forEach(f => f({err: 'worker failed'}));
      WK.cb.clear();
      try {
        w.terminate();
      } catch (e) {}
      wkHelpersStop();
    };
    WK.w = w;
    WK.sig = {};
    // the helpers talk to the builder directly, each over its own channel
    try {
      const ports = [];
      WK.helpers = [];
      for (let i = 0; i < wkCores(); i++) {
        const h = new Worker(v + '&role=help'),
          ch = new MessageChannel();
        h.postMessage({kind: 'port'}, [ch.port2]);
        ports.push(ch.port1);
        WK.helpers.push(h);
      }
      if (ports.length) w.postMessage({kind: 'helpers', id: 0}, ports);
    } catch (e) {
      wkHelpersStop();
    }
    return w;
  } catch (e) {
    WK.ok = false;
    return null;
  }
}
function wkHelpersStop() {
  (WK.helpers || []).forEach(h => {
    try {
      h.terminate();
    } catch (e) {}
  });
  WK.helpers = [];
}
// Start over with a different number of helper cores (tests and the speed check).
function wkRestart() {
  if (WK.w)
    try {
      WK.w.terminate();
    } catch (e) {}
  wkHelpersStop();
  WK.w = null;
  WK.ok = true;
  WK.cb.forEach(f => f({err: 'restarted'}));
  WK.cb.clear();
  WK.sig = {};
  wkWarm.done = false;
  genPrefetch.k = null;
}
// The page's own state, sent only when it changed since the worker last had it.
function wkState() {
  const m = {},
    s = WK.sig,
    clean = c => {
      const x = {};
      for (const k in c) if (k[0] !== '_') x[k] = c[k];
      return x;
    };
  const lib = [DBINFO.source, DBINFO.count, DBINFO.when, DBINFO.px || '', LIB.length].join('|');
  if (s.lib !== lib) {
    m.lib = {sig: lib, rows: LIB.map(clean)};
    s.lib = lib;
    s.combosObj = null;
  }
  // the page's own combo list as it stands (Build 145), not the raw file: the worker then uses exactly the combos the page does
  if (s.combosObj !== COMBOS) {
    m.combos = {sig: COMBOS.at + '|' + COMBOS.list.length, v: COMBOS};
    s.combosObj = COMBOS;
  }
  const ed = [
    EDH.key,
    EDH.state,
    EDH.decks,
    EDH.map ? EDH.map.size : 0,
    Object.keys(EDH.tmap || {})
      .sort()
      .join(','),
    EDH.pre ? 1 : 0,
    EDH.lands || 0,
    (EDH.fall || []).map(f => f.slug).join(',')
  ].join('|');
  if (s.edh !== ed) {
    const v = {};
    for (const k in EDH) if (k !== 'wait' && k[0] !== '_' && typeof EDH[k] !== 'function') v[k] = EDH[k];
    m.edh = {sig: ed, v};
    s.edh = ed;
  }
  if (s.bt !== BTAGS.v) {
    m.btags = BTAGS;
    s.bt = BTAGS.v;
  }
  const st = [...SETCARDS].map(([k, v]) => k + ':' + v.size).join();
  if (s.sets !== st) {
    m.sets = SETCARDS;
    s.sets = st;
  }
  // the owned cards, for a deck of owned cards only (engine/contract.js archOk): without them the background core found no card
  // that deck may hold and made an empty reference build (28 Dec)
  const own = ownSet();
  if (s.own !== own) {
    m.owned = own;
    s.own = own;
  }
  // the card strength data (engine/strength.js): the score's card quality, the staples guard and the judge read it, so a deck
  // built there without it was not the deck the page builds
  const sg = strSig();
  if (s.str !== sg) {
    m.str = STRENGTH;
    s.str = sg;
  }
  m.up = UP;
  return m;
}
// what the worker's copy of the card strength data must match (whole-card file and the commanders' files loaded so far)
function strSig() {
  return typeof STRENGTH === 'undefined' || !STRENGTH.cards ? '' : [STRENGTH.date, STRENGTH.cards.size, [...STRENGTH.cmd.keys()].join(',')].join('|');
}
function wkSend(m, ms) {
  const w = wkGet();
  if (!w) return Promise.resolve({err: 'no worker'});
  const id = ++WK.seq;
  const p = new Promise(res => {
    const t = setTimeout(() => {
      if (WK.cb.has(id)) {
        WK.cb.delete(id);
        res({err: 'timeout'});
      }
    }, ms || 300000);
    WK.cb.set(id, r => {
      clearTimeout(t);
      res(r);
    });
    try {
      w.postMessage(Object.assign(wkState(), m, {id}));
    } catch (e) {
      WK.cb.delete(id);
      clearTimeout(t);
      WK.sig = {};
      res({err: String(e)});
    }
  });
  p.id = id;
  return p;
}
// Build a deck from its plan (engine genDeck), in the worker when there is one. The reference build it made is kept here too,
// so opening the deck doesn't have to design it again.
// A build job, and the key that says two jobs build the same deck: the deck's settings (not its id, name or player), the cards
// and options it starts from, and the data the worker builds with.
const ND_SKIP = new Set(['id', 'name', 'player']);
function genJob(nd, seeds, ownOnly, ownAll, fill) {
  return {
    nd: JSON.parse(JSON.stringify(nd)),
    seeds: (seeds || []).map(c => c.n),
    ownOnly: ownOnly ? [...ownOnly] : null,
    ownAll: [...(ownAll || [])],
    fill: fill || null
  };
}
function genKey(j) {
  return JSON.stringify([
    JSON.stringify(j.nd, (k, v) => (ND_SKIP.has(k) ? undefined : v)),
    j.seeds,
    j.ownOnly,
    j.ownAll,
    j.fill,
    DBINFO.source,
    DBINFO.count,
    DBINFO.when,
    DBINFO.px || '',
    LIB.length,
    EDH.key,
    EDH.state,
    EDH.decks,
    EDH.map ? EDH.map.size : 0,
    Object.keys(EDH.tmap || {}).sort(),
    (EDH.fall || []).map(f => f.slug),
    COMBOS.list.length,
    COMBOS.at,
    BTAGS.v,
    strSig(),
    [...SETCARDS].map(([k, v]) => k + ':' + v.size),
    UP
  ]);
}
function genRun(nd, seeds, ownOnly, ownAll, fill) {
  return genHold(() => genRun1(nd, seeds, ownOnly, ownAll, fill));
}
// What a build needs in place before it starts (the strength file, the commander's page, the deck's themes and lead aims).
// Returns whether the strength finish follows. The deck built ahead runs it too, so both builds ask for the same deck.
async function genReady(nd, ownOnly, fill) {
  // the card strength file is read once at launch: a deck generated before it arrives waits for it (up to 20 s)
  if (fill && !STRENGTH.cards && loadStrength.wait) await Promise.race([loadStrength.wait, new Promise(r => setTimeout(r, 20000))]);
  // a deck generated at a price level is finished on the strength scale its power is measured on (strFinish); not for decks
  // of owned cards only or with a dollar budget, whose limits the strength picks don't know (Theme first keeps its theme there).
  // The Architect's total budget lives in the contract, not nd.budget: the finish ran over it (found 25 Dec: a $100 Krenko deck
  // came out at $1,660 while the message still said $97.89)
  const usd = (nd.budget && nd.budget.total) || (nd.contract && nd.contract.budget && nd.contract.budget.limit === 'total');
  const fin = fill && TIERS[fill] && UP.strGen !== 0 && !ownOnly && !usd && typeof strFinish === 'function' && STRENGTH.cards && nd.format === 'commander';
  // the scale moves with the commander's page and the deck's themes (an automatic deck takes the page's top themes when it
  // arrives), so both are in place before the deck is built and finished, not swapped in afterwards
  // card strength leans on what a commander's players run, so a commander without play data of its own (built from its
  // creature type's and theme's pages) is not finished: it would only bring in staples. Decided before anything waits, so a
  // page set up for this build is the one it reads.
  const playData = () => genPlayData(nd);
  let go = fin;
  if (go)
    try {
      for (let i = 0; i < 3 && !(EDH.key === nd.commander && EDH.state); i++) await loadEdh(nd.commander); // another deck's page may take the slot meanwhile
      if (!playData()) go = false;
      else {
        if (themeDefaults(nd)) nd.aimAuto = true;
        if ((nd.aims || []).some(aimWaits)) await loadThemes(nd.commander, nd.aims);
      }
    } catch (e) {
      go = false;
    }
  return go;
}
// this commander's own page is loaded, with decks behind it
const genPlayData = nd => EDH.key === nd.commander && EDH.state === 'ok' && EDH.map && EDH.map.size && EDH.decks > 0 && !(EDH.fall || []).length;
async function genRun1(nd, seeds, ownOnly, ownAll, fill) {
  const go = await genReady(nd, ownOnly, fill),
    playData = () => genPlayData(nd);
  // the finished deck shown on the Generate window for exactly these settings (GENP, genPrefetch): the player gets that deck
  if (GENP.key && fill && GENP.key === genKey(genJob(nd, seeds, ownOnly, ownAll, fill))) {
    const x = JSON.parse(JSON.stringify(GENP.nd));
    ND_SKIP.forEach(k => {
      if (k in nd) x[k] = nd[k];
      else delete x[k];
    });
    Object.keys(nd).forEach(k => delete nd[k]);
    Object.assign(nd, x);
    genRun.str = GENP.str;
    genRun.last = genRun0.last = Object.assign({}, GENP.last, {ms: 0, early: true, shown: true});
    return Object.assign({}, GENP.G);
  }
  const G = await genRun0(nd, seeds, ownOnly, ownAll, fill);
  if (G && go)
    try {
      for (let i = 0; i < 3 && EDH.key !== nd.commander; i++) await loadEdh(nd.commander); // a deck left open may have taken the one EDHREC slot while this one was built
      await loadThemes(nd.commander, nd.aims);
      await loadStrengthCmd(nd.commander);
      if (!playData()) return G;
      const keep = new Set((seeds || []).map(x => keyOf(typeof x === 'string' ? x : x.n)));
      genRun.str = genFinish(nd, fill, keep, ownAll); // engine/goal.js
    } catch (e) {
      console.warn('Strength finish failed:', e);
    }
  return G;
}
// The reference builds the background core made are kept here too, so opening the deck doesn't design them again
function genTakeRefs(r) {
  if (r && r.refs) {
    apexRef.cache = apexRef.cache || new Map();
    r.refs.forEach(([k, v]) => {
      if (!apexRef.cache.has(k)) apexRef.cache.set(k, v);
    });
    while (apexRef.cache.size > 4) apexRef.cache.delete(apexRef.cache.keys().next().value);
  }
}
async function genRun0(nd, seeds, ownOnly, ownAll, fill) {
  const local = () => genDeck(nd, seeds, ownOnly, ownAll, fill);
  if (!wkGet()) return local();
  const job = genJob(nd, seeds, ownOnly, ownAll, fill),
    key = genKey(job),
    t0 = Date.now();
  let r = null,
    early = false;
  // the same deck already built (or being built) while the player was choosing: use it
  if (WK.spec && WK.spec.key === key) {
    r = await WK.spec.p;
    early = !!(r && r.nd);
    if (!early) r = null;
  } else genCancel();
  if (!r) r = await wkSend({kind: 'gen', job: Object.assign(job, {refs: apexRef.cache ? [...apexRef.cache] : []})});
  if (!r || r.err || !r.nd) {
    if (r && r.err && r.err !== 'no worker') console.warn('Background build failed, building here instead:', r.err);
    return local();
  }
  r.nd = Object.assign({}, r.nd);
  ND_SKIP.forEach(k => {
    if (k in nd) r.nd[k] = nd[k];
    else delete r.nd[k];
  });
  Object.keys(nd).forEach(k => {
    if (!(k in r.nd)) delete nd[k];
  });
  Object.assign(nd, r.nd);
  genTakeRefs(r);
  genRun.last = genRun0.last = {ms: Date.now() - t0, work: r.ms, worker: true, early, helpers: r.helpers || 0, stat: r.stat || null};
  return {n: r.n, k: r.k};
}
// Stop a build made ahead that is no longer wanted (the worker stops it at its next step).
function genCancel() {
  const s = WK.spec;
  WK.spec = null;
  if (s && s.p.id && WK.w)
    try {
      WK.w.postMessage({kind: 'cancel', job: s.p.id});
    } catch (e) {}
}
// While the player is still choosing in Generate (Build 143), the background core builds the whole deck for the settings shown,
// exactly as pressing Build would ask for it (Build 144; since 25 Dec with the Architect's settings too, which it never matched).
// Its key cards, price, power and speed are shown above the button (ui/plansum.js), and pressing Build opens that very deck.
// Changed settings build again. GENP: {key, nd, read, G, str, last} the finished deck; want: the key being built;
// fresh: it is the deck for the settings shown; off: why there is none.
const GENP = {key: '', nd: null, read: null, G: null, str: null, last: null, want: '', off: '', fresh: false};
function genPrefetchSoon() {
  // another step of the same settings (ui/planflow.js): the deck shown is still the one they ask for
  const same = genPrefetchSoon.same;
  genPrefetchSoon.same = false;
  if (same && GENP.fresh) return;
  GENP.fresh = false; // until the settings are read again: the box shows the last deck dimmed
  clearTimeout(genPrefetch.t);
  genPrefetch.t = setTimeout(() => genPrefetch().catch(() => {}), 700);
}
function genPrefetchOff(why) {
  GENP.want = '';
  GENP.off = why;
  genCancel();
  genAheadShow();
}
async function genPrefetch() {
  const g = S.gen,
    c = find(g.cmd),
    sets = (g.sets || []).slice(),
    my = (genPrefetch.seq = (genPrefetch.seq || 0) + 1),
    // the window makes S.gen anew each time it is drawn, so it is the commander that is compared: a redraw while the deck was being
    // built (combos or play data coming in, 28 Dec) threw the finished deck away and the box said Choosing the cards for good
    here = () => S.gen && S.gen.cmd === (c && c.n) && !$('#modal').hidden && !!$('#gen-q') && !thinkThen.busy;
  if (!c || !here()) return;
  if (!DBINFO.complete || !wkGet()) return genPrefetchOff('data');
  if (UP.arch && archConflicts().length) return genPrefetchOff('clash');
  if (sets.length && !(await loadSetCards(sets))) return genPrefetchOff('sets');
  let aims = await genAimsOf(g, c);
  // the one EDHREC slot may have been taken by the deck open behind Generate while this waited: read this commander's page again
  if (EDH.key !== c.n && here()) aims = await genAimsOf(g, c);
  // the commander's card strength is part of what the build is keyed by: when it arrived after this, the deck built ahead was
  // thrown away and pressing Build began again (at most 5 s: without it the build uses the ratings across all commanders)
  await Promise.race([loadStrengthCmd(c.n), new Promise(r => setTimeout(r, 5000))]);
  if (!here() || EDH.key !== c.n) return;
  const p = find(g.partner),
    opts = genOptsOf(g, aims),
    nd = planDeck(c.n, null, p && canPair(c, p) ? p.n : null, opts);
  if (!nd) return;
  const ownOnly = genPrep(nd, opts) ? ownSet(nd) : null;
  if (typeof apexRun === 'function' && apexWanted(nd)) return genPrefetchOff('search'); // several decks are built and compared after pressing Build
  const go = await genReady(nd, ownOnly, opts.fill);
  if (my !== genPrefetch.seq || !here() || EDH.key !== c.n) return; // a newer look at the settings is on its way
  const k = apexKey(nd);
  if (genPrefetch.k !== k) {
    genPrefetch.k = k;
    wkSend({kind: 'ref', nd: JSON.parse(JSON.stringify(nd))});
  }
  const job = genJob(nd, [], ownOnly, ownSet(nd), opts.fill),
    key = genKey(job);
  GENP.off = '';
  if (GENP.key === key || (GENP.want === key && WK.spec && WK.spec.key === key)) {
    if (GENP.key === key) (GENP.want = ''), (GENP.fresh = true);
    return genAheadShow();
  }
  genCancel();
  GENP.want = key;
  const spec = (WK.spec = {key, p: wkSend({kind: 'gen', job: Object.assign(job, {refs: apexRef.cache ? [...apexRef.cache] : []})})});
  genAheadShow();
  const r = await spec.p;
  if (WK.spec !== spec || GENP.want !== key || !here()) return;
  if (!r || r.err || !r.nd) return genPrefetchOff('data');
  genTakeRefs(r);
  // finished as Build would finish it, and read for the window (engine/goal.js), on the background core so the page stays free
  const f = await wkSend({kind: 'finish', nd: r.nd, fill: opts.fill, go: !!go, own: [...ownSet(nd)]});
  if (GENP.want !== key || !here()) return;
  if (!f || f.err || !f.nd) {
    console.warn('The deck built ahead could not be finished:', f && f.err);
    return genPrefetchOff('data');
  }
  Object.assign(GENP, {key, nd: f.nd, read: f.read, G: {n: r.n, k: r.k}, str: f.str, fresh: true, last: {ms: 0, work: (r.ms || 0) + (f.ms || 0), worker: true, helpers: r.helpers || 0, stat: r.stat || null}, want: '', off: ''});
  genAheadShow();
}
// Warm the worker while the app is idle: it gets the card data and reads every card once, so the first deck is not slower.
function wkWarm() {
  if (wkWarm.done || !DBINFO.complete || !wkGet()) return;
  clearTimeout(wkWarm.t);
  wkWarm.done = true;
  wkWarm.p = wkSend({kind: 'warm', rsig: S.noReads ? '' : readSigNow(), rdata: readsData()}).then(r => {
    WK.warm = r;
    if (r && r.err) wkWarm.done = false;
  });
}
async function ingest(stream, size, when) {
  const rows = [];
  let buf = '',
    read = 0,
    lines = 0;
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  const take = line => {
    line = line.trim();
    if (line.endsWith(',')) line = line.slice(0, -1);
    if (line.length < 3) return;
    lines++;
    try {
      const c = fromScryfall(JSON.parse(line));
      if (c) rows.push(c);
    } catch (e) {}
  };
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    read += value.length;
    buf += value;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      take(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
    setStatus(
      'Updating card data… ' + Math.min(99, Math.round((read / size) * 100)) + '% · ' + rows.length.toLocaleString() + ' cards'
    );
  }
  if (lines <= 1 && buf.length > 2) {
    const arr = JSON.parse(buf);
    (arr.data || arr).forEach(o => {
      const c = fromScryfall(o);
      if (c) rows.push(c);
    });
  } else take(buf);
  if (rows.length < 100) throw new Error('no cards in file');
  return finalize(rows, when, Date.now());
}
async function finalize(rows, when, ts) {
  const best = new Map();
  for (const c of rows) {
    const k = norm(c.n),
      o = best.get(k);
    if (!o || (o.p == null && c.p != null)) best.set(k, c);
  }
  const list = [...best.values()];
  useFull(list, when, !!ts, ts);
  if (COMBO_RAW) useCombos(COMBO_RAW.j);
  try {
    await idb('readwrite', s =>
      s.put(
        {
          rows: cleanRows(list),
          when,
          ts
        },
        'cards'
      )
    );
  } catch (e) {}
  return list.length;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Every Scryfall API call goes through one queue, spaced out to stay well inside Scryfall's rate limits.
let sfQ = Promise.resolve();
function sfetch(url) {
  const run = sfQ.then(() => fetch(url));
  sfQ = run.catch(() => {}).then(() => sleep(550));
  return run;
}
// Wait, but wake early when the phone comes back online or the tab is shown again.
function sleepOrWake(ms) {
  return new Promise(res => {
    let t;
    const done = () => {
        clearTimeout(t);
        removeEventListener('online', done);
        document.removeEventListener('visibilitychange', vis);
        res();
      },
      vis = () => {
        if (!document.hidden) done();
      };
    t = setTimeout(done, ms);
    addEventListener('online', done);
    document.addEventListener('visibilitychange', vis);
  });
}
// A card as it is stored: its data only. Everything the engine keeps on a card (names starting with _) is worked out again: some
// of it holds functions, which cannot be stored (a card download that finished while Generate was open was never saved, 28 Dec),
// and the rest would go on being used after an update that reads cards differently.
const cleanRows = rows =>
  rows.map(c => {
    const x = {};
    for (const k in c) if (k[0] !== '_') x[k] = c[k];
    return x;
  });
// Card data from the daily snapshot (owner, 7 Nov: no Scryfall download in the app). The card-data job (Deck-Companion
// .github/workflows/card-data.yml, 4 a.m. New York time) saves every Commander- or Standard-legal card, cheapest printing,
// as cards.json.gz on the card-data branch. The app downloads that one file (about 5 MB) instead of about 185 pages of
// Scryfall's search, and looks once a day at meta.json (a few hundred bytes) for new cards. The paged search below is
// only the fallback when the file cannot be reached.
const CARDS_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/cards.json.gz',
  META_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/meta.json';
async function snapMeta() {
  const r = await fetch(META_URL, {cache: 'no-cache'});
  if (!r.ok) throw new Error('card data index ' + r.status);
  const m = await r.json();
  return m && m.cardsAt && m.cards ? {cards: m.cards, at: m.cardsAt} : null;
}
async function snapshotUpdate() {
  if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot unpack the card file');
  setStatus('Downloading card data…');
  const r = await fetch(CARDS_URL, {cache: 'no-cache'});
  if (!r.ok) throw new Error('card file ' + r.status);
  const size = +r.headers.get('content-length') || 0;
  let got = 0;
  const counted = r.body.pipeThrough(
    new TransformStream({
      transform(ch, ctl) {
        got += ch.byteLength;
        if (size) setStatus('Downloading card data… ' + Math.min(99, Math.round((got * 100) / size)) + '%');
        ctl.enqueue(ch);
      }
    })
  );
  const arr = await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).json(),
    rows = [];
  for (const o of arr || []) {
    const c = fromScryfall(o);
    if (c) rows.push(c);
  }
  if (rows.length < 10000) throw new Error('the card file had only ' + rows.length + ' cards');
  let m = null;
  try {
    m = await snapMeta();
  } catch (e) {}
  const at = (m && Date.parse(m.at)) || Date.now();
  if (m) lsSet('dc.snapMeta', m);
  return finalize(rows, new Date(at).toISOString().slice(0, 10), at);
}
async function pagedUpdate() {
  // Scryfall's search service, 175 cards a page, most-played first. Progress is saved as it goes, so a dropped
  // connection, a closed tab or a reload picks up where it stopped instead of starting over. It keeps retrying until done.
  const base =
    'https://api.scryfall.com/cards/search?q=' +
    encodeURIComponent('(legal:commander or legal:standard) game:paper prefer:usd-low') +
    '&unique=cards&order=edhrec';
  let st = null;
  try {
    st = await idb('readonly', s => s.get('partial'));
  } catch (e) {}
  const resume = st && st.url && /usd-low/.test(decodeURIComponent(st.url)) && st.rows && Date.now() - st.ts < 12 * 3600e3;
  let rows = resume ? cleanRows(st.rows) : [],
    url = resume ? st.url : base,
    page = resume ? st.page : 0,
    total = resume ? st.total : 0,
    fails = 0;
  const when = new Date().toISOString().slice(0, 10),
    first = !(DBINFO.source === 'full' && DBINFO.count > 5000);
  if (resume && first) {
    useFull(rows.slice(), when);
    render();
  }
  while (url) {
    let j;
    try {
      const r = await sfetch(url);
      if (r.status === 429 || r.status >= 500) throw {wait: (+r.headers.get('retry-after') || 0) * 1000};
      if (!r.ok) throw new Error('card search returned ' + r.status);
      j = await r.json();
    } catch (e) {
      if (e instanceof Error && /returned 4/.test(e.message)) throw e;
      fails++;
      setStatus('Connection to Scryfall dropped. Retrying… ' + rows.length.toLocaleString() + ' cards so far');
      await sleepOrWake(Math.min(60000, Math.max(e.wait || 0, e.wait !== undefined ? 15000 * fails : 3000 * fails)));
      continue;
    }
    fails = 0;
    page++;
    total = j.total_cards || total;
    (j.data || []).forEach(o => {
      const c = fromScryfall(o);
      if (c) rows.push(c);
    });
    setStatus(
      'Downloading cards from Scryfall… ' +
        (total ? Math.min(99, Math.round((rows.length / total) * 100)) + '% · ' : '') +
        rows.length.toLocaleString() +
        ' cards'
    );
    url = j.has_more ? j.next_page : null;
    if (first && (page === 1 || page % 20 === 0)) {
      useFull(rows.slice(), when);
      if (page === 1) render();
    }
    if (url && page % 15 === 0)
      try {
        await idb('readwrite', s => s.put({rows: cleanRows(rows), url, page, total, ts: Date.now()}, 'partial'));
      } catch (e) {}
  }
  if (rows.length < 100) throw new Error('card search returned no cards');
  const n = await finalize(rows, when, Date.now());
  try {
    await idb('readwrite', s => s.delete('partial'));
  } catch (e) {}
  return n;
}
async function loadBulk(file) {
  try {
    const n = await ingest(file.stream(), file.size, new Date().toISOString().slice(0, 10));
    toast(n.toLocaleString() + ' cards loaded.');
  } catch (e) {
    toast('That file could not be read. Use the "Oracle Cards" file from Scryfall bulk data.');
  }
  setStatus('');
  render();
}
// Releases: one small request lists every set with its release date and size. A newer release date, or more cards in
// released sets (how Secret Lair drops show up), means there is something new to download.
function lsGet(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch (e) {
    return null;
  }
}
function lsSet(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
}
async function releaseSignature() {
  const j = await (await sfetch('https://api.scryfall.com/sets')).json(),
    today = new Date().toISOString().slice(0, 10);
  // Only real releases count: a new set people play with, or new Secret Lair cards. Scryfall adds promos, tokens and
  // other odds and ends to old sets almost daily, and those must not set off a full download.
  const REL =
    /^(core|expansion|masters|commander|draft_innovation|eternal|funny|starter|duel_deck|planechase|archenemy|premium_deck|from_the_vault|spellbook|arsenal|box)$/;
  let latest = '',
    name = '',
    count = 0;
  const fam = {};
  (j.data || []).forEach(s => {
    if (s.parent_set_code) fam[s.code] = s.parent_set_code;
  });
  lsSet('dc.sets', fam);
  for (const s of j.data || []) {
    if (s.digital || !s.released_at || s.released_at > today) continue;
    if (s.code === 'sld') count = s.card_count || 0;
    if (!REL.test(s.set_type || '') || s.code === 'sld') continue;
    if (s.released_at > latest) {
      latest = s.released_at;
      name = s.name;
    }
  }
  if (!latest) throw new Error('no sets');
  return {latest, name, sld: count, v: 2};
}
async function checkReleases() {
  try {
    if (Date.now() - (lsGet('dc.relCheck') || 0) < 20 * 3600e3) return;
    // The daily snapshot: download again when it is newer and holds a different number of cards (new cards).
    try {
      const m = await snapMeta(),
        sv = lsGet('dc.snapMeta');
      if (m && !sv) lsSet('dc.snapMeta', m);
      else if (m && Date.parse(m.at) > Date.parse(sv.at) && m.cards !== sv.cards) {
        lsSet('dc.relCheck', Date.now());
        return autoUpdate(null, 'New cards in the daily card data (' + m.cards.toLocaleString() + ' cards)');
      }
    } catch (e) {}
    const sig = await releaseSignature(),
      saved = lsGet('dc.relSig');
    lsSet('dc.relCheck', Date.now());
    // Download again only for a newly released set, for new Secret Lair cards (at most once a week), or when the saved
    // data is over a month old. A signature saved by an older build is replaced without downloading anything.
    const age = Date.now() - (lsGet('dc.dlAt') || 0),
      week = 7 * 864e5;
    if (!saved || saved.v !== 2) {
      lsSet('dc.relSig', sig);
      if (!lsGet('dc.dlAt')) lsSet('dc.dlAt', Date.now());
      return;
    }
    const newSet = sig.latest > saved.latest,
      newLair = sig.sld > saved.sld + 3 && age > week,
      stale = age > 30 * 864e5;
    if (newSet || newLair || stale)
      autoUpdate(
        sig,
        newSet ? 'New set released: ' + sig.name : newLair ? 'New Secret Lair cards' : 'Card data was over 30 days old'
      );
  } catch (e) {}
}
async function autoUpdate(sig, reason) {
  if (autoUpdate.busy) return;
  autoUpdate.busy = true;
  DBINFO.err = '';
  let n = 0,
    why = [];
  setStatus('Checking for card updates…');
  // The daily snapshot first (one file); Scryfall's paged card search only when the snapshot cannot be reached.
  try {
    n = await snapshotUpdate();
  } catch (e) {
    why.push('card data file: ' + ((e && e.message) || e));
  }
  if (!n)
    try {
      n = await pagedUpdate();
    } catch (e) {
      why.push('card search: ' + ((e && e.message) || e));
    }
  if (n) {
    toast(n.toLocaleString() + ' cards updated.');
    lsSet('dc.dlAt', Date.now());
    try {
      lsSet('dc.relSig', sig && sig.latest ? sig : await releaseSignature());
      lsSet('dc.relCheck', Date.now());
    } catch (e) {}
    // Record the rewrite in the profile (and so in the backup file).
    try {
      const P = S.profile,
        rec = {at: Date.now(), n, data: DBINFO.when || '', why: reason || 'Automatic update', sig: lsGet('dc.relSig')};
      P.cardData = rec;
      P.cardLog = [{at: rec.at, n, why: rec.why}].concat(P.cardLog || []).slice(0, 12);
      PROF.dirty = true;
      persist();
    } catch (e) {}
  } else toast('The card data could not be downloaded. Open Profile for details.');
  DBINFO.err = n ? '' : why.join(' · ');
  autoUpdate.busy = false;
  if (n && COMBO_RAW) useCombos(COMBO_RAW.j);
  setStatus('');
  render();
  if (!$('#modal').hidden && $('#gen-q')) openGenerate();
}

// ---------- backup file ----------
let backupHandle = null;
const backupJson = () =>
  JSON.stringify({app: 'deck-companion', version: 1, savedAt: new Date().toISOString(), profile: storedProfile()}, null, 1);
function markBackup() {
  try {
    localStorage.setItem('dc.lastBackup', String(Date.now()));
  } catch (e) {}
}
function lastBackup() {
  try {
    return +localStorage.getItem('dc.lastBackup') || 0;
  } catch (e) {
    return 0;
  }
}
// Save profile (owner, 13 Dec): the same as Settings → Your save on the start screen. After the player confirms the warning
// (backupPanel shows it), this device's whole save goes to a file and overwrites the online save; the online save it replaces
// is kept as a backup copy first. The old Deck Builder-only file is the fallback if the start screen's code cannot load.
function downloadBackup() {
  const mod = f => import(new URL('../src/' + f, location.href).href);
  S.confirmSave = false;
  render();
  persist()
    .then(() => Promise.all(['data/profile.js', 'data/deck-store.js', 'data/playmats.js', 'data/profile-backup.js', 'app/online-profile.js'].map(mod)))
    .then(([pr, ds, pm, pb, op]) =>
      Promise.allSettled([pr.initProfileStore(), ds.initDeckStore(), pm.initPlaymats()]).then(() =>
        pb.saveProfileBackupFile().catch(() => '').then(name =>
          op.overwriteOnline().then(
            () => toast('Saved online' + (name ? ' and to ' + name : '') + '.'),
            () => toast((name ? 'Saved to ' + name + '. ' : '') + 'Could not reach the online save; it saves by itself when you are back online.')
          )
        )
      )
    )
    .then(markBackup)
    .catch(() => {
      const a = document.createElement('a'),
        url = URL.createObjectURL(new Blob([backupJson()], {type: 'application/json'}));
      a.href = url;
      a.download = 'deck-companion-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      markBackup();
      toast('Copy saved to your downloads.');
    });
}
async function writeLinked() {
  if (!backupHandle) return false;
  try {
    if ((await backupHandle.queryPermission({mode: 'readwrite'})) !== 'granted') return false;
    const w = await backupHandle.createWritable();
    await w.write(backupJson());
    await w.close();
    markBackup();
    return true;
  } catch (e) {
    return false;
  }
}
async function linkBackup() {
  try {
    backupHandle = await window.showSaveFilePicker({
      suggestedName: 'deck-companion-backup.json',
      types: [{description: 'Deck Builder backup', accept: {'application/json': ['.json']}}]
    });
    try {
      await idb('readwrite', s => s.put(backupHandle, 'backupHandle'));
    } catch (e) {}
    S.autoBackup = await writeLinked();
    toast(
      S.autoBackup ? 'Auto-backup is on. That file now updates whenever your decks change.' : 'Could not write to that file.'
    );
  } catch (e) {}
  render();
}
async function resumeBackup() {
  try {
    if ((await backupHandle.requestPermission({mode: 'readwrite'})) === 'granted') S.autoBackup = await writeLinked();
  } catch (e) {}
  render();
}
async function initBackup() {
  try {
    const h = await idb('readonly', s => s.get('backupHandle'));
    if (h && h.queryPermission) {
      backupHandle = h;
      S.autoBackup = (await h.queryPermission({mode: 'readwrite'})) === 'granted';
      if (S.view === 'profile') render();
    }
  } catch (e) {}
}
function readBackup(text) {
  let p = null,
    when = '';
  try {
    const j = JSON.parse(text);
    // a whole-app copy (Save local copy) carries the Deck Builder's profile inside; older Deck Builder files are the profile
    p = j.format === 'commander-companion-profile' ? j.deckBuilder : j.profile || j;
    when = j.savedAt || j.exportedAt || '';
  } catch (e) {}
  if (!p || !Array.isArray(p.decks)) {
    toast('That is not a Deck Builder backup file.');
    return;
  }
  p.decks = p.decks
    .filter(d => d && Array.isArray(d.cards))
    .map(d =>
      Object.assign(
        {
          id: uid(),
          name: 'Deck',
          format: 'commander',
          commander: '',
          tier: 'budget',
          aims: [],
          tribe: '',
          colors: [],
          dismissed: []
        },
        d,
        {tier: TIERS[d.tier] ? d.tier : 'budget', aims: (d.aims || []).filter(a => THEMES[a] || isPick(a) || isEdhAim(a) || isPlanAim(a) || isPackAim(a))}
      )
    );
  S.pendingRestore = {p, when};
  render();
}
// Your save (owner, 13 Dec: one plain explanation, saving is automatic, one optional Save local copy). The old backup-file
// panel (save, restore, auto-backup to a picked file) is gone; a file linked before keeps updating quietly (writeLinked).
function backupPanel() {
  const mine = S.profile.decks.filter(d => !d.example).length,
    R = S.pendingRestore;
  let across = false;
  try {
    across = !!localStorage.getItem('cc-online-profile');
  } catch (e) {}
  let h =
    '<section class="panel"><div class="ph"><h2>Your save</h2></div>' +
    '<p class="note" style="margin:0;max-width:75ch">' +
    'Your profile and decks save on this device and are backed up online by themselves, every time you open or close the app.' +
    (across ? '' : ' Online backup starts the next time this device is online.') +
    ' To use them on another device, or sign in, open Settings → Your save on the start screen.' +
    '</p>' +
    (S.confirmSave
      ? '<div class="gate"><b>Save profile</b>This saves everything on this device (profile, decks, collection and stats) and overwrites your online save and the saved file. Your other devices take this save the next time they open. The online save it replaces is kept as a backup copy on this device.<div class="row" style="margin-top:10px"><button class="btn danger" data-act="backup-go">Overwrite and save</button><button class="btn" data-act="backup-cancel">Cancel</button></div></div>'
      : '') +
    '<div class="row"><button class="btn pri" data-act="backup-save">Save profile</button><label class="btn sm" for="restore-file" style="cursor:pointer">Restore a copy…</label><input type="file" id="restore-file" accept=".ccsave,.json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></div>';
  if (R)
    h +=
      '<div class="gate"><b>Restore ' +
      R.p.decks.length +
      ' deck' +
      (R.p.decks.length === 1 ? '' : 's') +
      (R.when ? ' saved ' + esc(new Date(R.when).toLocaleString()) : '') +
      '?</b>' +
      (mine
        ? 'You have ' +
          mine +
          ' deck' +
          (mine === 1 ? '' : 's') +
          ' here now. Replace them, or keep them and add the backup’s decks alongside.'
        : 'This puts the backup’s decks into your profile.') +
      '<div class="row" style="margin-top:10px"><button class="btn pri" data-act="restore-replace">' +
      (mine ? 'Replace my decks' : 'Restore') +
      '</button>' +
      (mine ? '<button class="btn" data-act="restore-merge">Keep mine and add these</button>' : '') +
      '<button class="btn" data-act="restore-cancel">Cancel</button></div></div>';
  return h + '</section>';
}

// ---------- deck helpers ----------
// later: the deck is not opened yet (a generated deck opens once it is built, so a half-built deck is never shown)
function newDeck(o, later) {
  const d = Object.assign(
    {
      id: uid(),
      name: 'New deck',
      format: 'commander',
      commander: '',
      tier: 'budget',
      aims: [],
      tribe: '',
      colors: [],
      aimLocked: false,
      cards: [],
      dismissed: []
    },
    o
  );
  if (d.src === 'import') ccMark('deckImported');
  else if (d.src === 'scratch' || d.src === 'generated') ccMark('deckBuilt');
  if (!later) openDraft(d);
  return d;
}
// V4 (owner, 6 Dec 2026): a generated deck is a proposal until the player saves it. Opening another new deck no longer
// replaces (or, from Regenerate, saves) the one being worked on: that one is parked with the profile's other unsaved decks
// (profile.drafts, never listed by the game side), from where it can be opened, saved or discarded.
function draftsOf() {
  if (!Array.isArray(S.profile.drafts)) S.profile.drafts = [];
  return S.profile.drafts;
}
function parkDraft() {
  const dr = S.draft;
  if (!dr) return;
  S.draft = null;
  if (!Array.isArray(dr.cards)) return;
  const L = draftsOf().filter(x => x && x.id !== dr.id);
  L.unshift(dr);
  S.profile.drafts = L.slice(0, 40); // was 12: a night of new builds quietly dropped the oldest unsaved deck
  PROF.dirty = true;
}
// The unsaved deck with this id (the open one or a parked one) becomes the open draft.
function takeDraft(id) {
  if (S.draft && S.draft.id === id) return S.draft;
  const dr = draftsOf().find(x => x && x.id === id);
  if (!dr) return null;
  S.profile.drafts = draftsOf().filter(x => x !== dr);
  parkDraft();
  S.draft = dr;
  PROF.dirty = true;
  return dr;
}
function openDraft(d) {
  if (S.draft && S.draft !== d && S.draft.id !== d.id) parkDraft();
  S.draft = d;
  S.deckId = d.id;
  S.view = 'decks';
  S.open = true;
  S.pathShow = 0;
  S.tab = null;
  S.deckQ = '';
}
function makeShell(p) {
  const d = newDeck({
    name: p.name + ' starter',
    format: 'commander',
    aims: p.aims.slice(),
    tribe: p.tribe || '',
    src: 'generated'
  });
  setCommander(d, p.cmd);
  if (p.tribe) d.tribe = p.tribe;
  fillDeck(d);
  return d;
}
function exampleDeck() {
  ccQuiet = true;
  const d = makeShell(PRECONS.find(p => p.name === 'Elven Empire'));
  ccQuiet = false;
  d.name = 'Example deck: Lathril Elves (auto-built)';
  d.example = true;
  d.tier = 'mid';
  S.draft = null;
  S.profile.decks.unshift(d);
  return d;
}
// Every swap remembers what it replaced: the new card carries the slot's history, so nothing is lost and any swap can be undone.
// A swap that would add a Game Changer past the deck's bracket is refused (several tiers' picks taken together could).
function gcBlocked() {
  return false;
} // brackets never refuse a swap
function gcBlockMsg() {
  return '';
}
function doSwap(d, p, step) {
  ccMark('upgradeApplied');
  S.saveNow = true; // a swap is saved at once (touch)
  delete d.regenUndo; // once you start upgrading, the rebuild can no longer be undone as a whole (each swap has its own Undo)
  const old = d.cards.find(x => x.n === p.cut),
    keep = step ? Math.max(step, (old && old.step) || 0) : (old && old.step) || 0;
  const hist = old
    ? (old.hist || []).concat({
        n: old.n,
        q: p.q || 1,
        step: old.step || 0,
        pid: old.pid,
        ps: old.ps,
        pr: old.pr,
        pp: old.pp,
        l: !!old.l
      })
    : [];
  cutCard(d, p.cut, p.q);
  addCard(d, p.add, p.q);
  const en = d.cards.find(x => x.n === p.add);
  if (en) {
    if (keep) en.step = keep;
    if (hist.length) en.hist = hist.slice(-8);
  }
  if (d.upSet && d.upSet.spend != null) d.upSet = Object.assign({}, d.upSet, {paid: Object.assign({}, d.upSet.paid, {[p.add]: swapCost(p)})}); // money left on Upgrades (ui/upgrades.js spentOf)
  if (old && !isBasic(p.cut) && !d.cards.some(x => x.n === p.cut)) ruleOut(d, p.cut);
}
function ruleOut(d, n) {
  const k = keyOf(n);
  d.dismissed = (d.dismissed || [])
    .filter(x => keyOf(x) !== k)
    .concat(n)
    .slice(-80);
} // the latest 80 are kept
function undoSwap(d, n) {
  const en = d.cards.find(x => x.n === n),
    hh = en && en.hist && en.hist[en.hist.length - 1];
  if (!hh) return false;
  if (d.cards.some(x => x.n === hh.n) && copyLimit(d, find(hh.n)) <= 1) {
    toast(hh.n + ' is already back in the deck.');
    delete en.hist;
    return true;
  }
  const rest = en.hist.slice(0, -1);
  cutCard(d, n, hh.q || 1);
  addCard(d, hh.n, hh.q || 1);
  const b = d.cards.find(x => x.n === hh.n);
  if (b) {
    b.step = hh.step || 0;
    if (hh.pid) {
      b.pid = hh.pid;
      b.ps = hh.ps;
      b.pr = hh.pr;
      if (hh.pp != null) b.pp = hh.pp;
    }
    b.l = !!hh.l;
    if (rest.length) b.hist = rest;
    else delete b.hist;
  }
  toast('Put ' + hh.n + ' back in place of ' + n + '.');
  return true;
}
function histHtml(en) {
  if (!en || !en.hist || !en.hist.length) return '<div></div>';
  const prev = en.hist[en.hist.length - 1];
  return (
    '<div class="hist"><span><small>History</small>' +
    en.hist.map(x => '<button data-act="card" data-n="' + esc(x.n) + '">' + esc(x.n) + '</button> → ').join('') +
    '<b>' +
    esc(en.n) +
    '</b></span><button class="btn sm" data-act="undo-card" data-n="' +
    esc(en.n) +
    '">Undo · bring back ' +
    esc(prev.n) +
    '</button></div>'
  );
}
