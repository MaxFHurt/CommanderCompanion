// Online profile: this device's profile, decks, playmats and online games list (the same backup as Save Profile),
// plus the game in progress when it is played on this one device, kept online under a private 12-letter key.
// Sync (owner 13 Dec, replaces build 53's): a linked device pulls the online copy when the app opens or comes back,
// and saves when it is put away or closed (and every minute while open). If both devices changed, the two are combined
// piece by piece (sync-merge.js) after a backup copy of this device's profile is kept; nobody is asked to choose.
// A game carried from another device is offered, never swapped in silently.
// Hosted and joined games (room codes) do not travel: their host device runs them (see PROGRESS.md).

import { buildProfileBackup, restoreProfileBackup } from '../data/profile-backup.js';
import { hydrateBuilder } from '../data/deck-builder.js';
import { putLocal } from '../data/room.js';
import { fetchOnlineProfile, saveOnlineProfile, isTestServer } from '../net/online.js';
import { loadRecord, saveRecord } from '../data/store.js';
import { durableGet, durableSet } from '../data/userdata-db.js';
import { GAME_SAVE_KEY } from '../game/save-keys.js';
import { confirmDialog } from '../ui/modal.js';
import { initProfileStore } from '../data/profile.js';
import { initDeckStore } from '../data/deck-store.js';
import { initPlaymats } from '../data/playmats.js';
import { applyPalette } from './theme.js';
import { mergeSaves } from './sync-merge.js';

/** After a restore: the stores read the new profile, decks and playmats (they keep a copy in memory). */
async function restoreAndReload(backup, options) {
  const done = await restoreProfileBackup(backup, options);
  await Promise.allSettled([initProfileStore(), initDeckStore(), initPlaymats()]);
  applyPalette();
  return done;
}

const LINK_KEY = 'cc-online-profile';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function onlineProfileLink() {
  try { return JSON.parse(localStorage.getItem(LINK_KEY) || 'null'); } catch { return null; }
}
function setLink(link) {
  try { link ? putLocal(LINK_KEY, JSON.stringify(link)) : localStorage.removeItem(LINK_KEY); } catch { /* optional */ }
}
export function unlinkOnlineProfile() { setLink(null); }
/** Point this device at a key (the account's) without loading it; the next save is based on `rev`. */
export function linkDeviceTo(key, rev = 0) { setLink({ key, rev, savedAt: new Date().toISOString(), print: '' }); }

/** "ABCD-EFGH-JKLM" for showing; keys are stored without dashes. */
export const formatKey = key => String(key || '').replace(/(.{4})(?=.)/g, '$1-');
export const cleanKey = text => String(text || '').toUpperCase().replace(/[^A-Z]/g, '');

// Cheap fingerprint of the backup, to skip saving when nothing changed. Times alone are not a change (leaving the
// Profile screen saves the profile again with a new updatedAt), so another device is not told about one.
const TIMES = new Set(['exportedAt', 'updatedAt']);
function fingerprint(backup) {
  const text = JSON.stringify(backup, (k, v) => (TIMES.has(k) ? undefined : v));
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

/** The game in progress, when it is played on this one device (hosted and joined games stay on their devices). */
async function travellingGame() {
  const game = await loadRecord(GAME_SAVE_KEY).catch(() => null);
  return game && game.status !== 'complete' && !game.roomCode ? game : null;
}
async function syncBackup() { await hydrateBuilder(); return { ...buildProfileBackup(), currentGame: await travellingGame() }; }
/** This device's profile as the online copy would hold it. */
export const localSnapshot = syncBackup;
/** Same profile (times aside)? */
export const sameBackup = (a, b) => !!a && !!b && fingerprint({ ...a, currentGame: a.currentGame || null }) === fingerprint({ ...b, currentGame: b.currentGame || null });

/** Does this device hold anything of the player's own? Errs towards yes: a yes only means a backup copy and a question. */
export function hasLocalData(b) {
  if (!b) return false;
  const p = b.profile || {}, builder = b.deckBuilder;
  return !!(p.games || p.wins || p.history?.length || Object.keys(p.players || {}).length || Object.keys(p.decks || {}).length
    || p.account?.displayName || b.decks?.length || (builder && !builder.example) || builder?.decks?.some?.(d => !d.example)
    || b.playmats?.length || b.onlineGames?.length || b.currentGame);
}

// Backup copies kept on this device before anything replaces a profile (owner, 13 Nov: "existing users don't lose their
// data"). IndexedDB 'cc.backup.<time>', listed in localStorage 'cc.backups'; localStorage holds the copy only if IndexedDB fails.
const COPIES = 'cc.backups';
export function listBackupCopies() { try { return JSON.parse(localStorage.getItem(COPIES) || '[]'); } catch { return []; } }
export async function keepBackupCopy(backup, label) {
  const print = fingerprint({ ...backup, currentGame: backup.currentGame || null });
  const last = listBackupCopies()[0];
  if (last?.print === print) return last.id;   // the same profile was just kept
  const at = new Date().toISOString(), id = `cc.backup.${at.replace(/[:.]/g, '-')}`;
  const copy = { ...structuredClone(backup), exportedAt: at };
  let where = 'db';
  try { await durableSet(id, copy); }
  catch { localStorage.setItem(id, JSON.stringify(copy)); where = 'local'; }   // throws if neither works: nothing is replaced then
  const name = copy.profile?.account?.displayName || '';
  putLocal(COPIES, JSON.stringify([{ id, at, label, name, where, print }, ...listBackupCopies()].slice(0, 20)));
  return id;
}
export async function readBackupCopy(id) {
  const row = listBackupCopies().find(r => r.id === id);
  if (!row) return null;
  return row.where === 'local' ? JSON.parse(localStorage.getItem(id) || 'null') : durableGet(id);
}
/** Put a backup copy back on this device (the device keeps its link; the next save sends it online). */
export async function restoreBackupCopy(id) {
  const copy = await readBackupCopy(id);
  if (!copy) throw new Error('That backup copy is gone.');
  await keepBackupCopy(await syncBackup(), 'This device, before restoring a copy');
  await restoreAndReload(copy);
}

/** A game carried from another device: offered, never swapped in silently. True when the player took it. */
async function offerGame(theirs) {
  if (!theirs || theirs.status === 'complete') return false;
  const mine = await loadRecord(GAME_SAVE_KEY).catch(() => null);
  if (mine && JSON.stringify(mine) === JSON.stringify(theirs)) return false;
  if (mine && Date.parse(mine.savedAt || 0) >= Date.parse(theirs.savedAt || 0)) return false;
  const when = theirs.savedAt ? new Date(theirs.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'recently';
  const ok = await confirmDialog({ title: 'Continue your game?', message: `A game from your other device (last played ${when}) is in your online profile. Continue it on this device?${mine && mine.status !== 'complete' ? ' The unfinished game saved on this device is replaced.' : ''}`, confirmLabel: 'Continue here', cancelLabel: 'Not now' });
  if (ok) await saveRecord(GAME_SAVE_KEY, theirs);
  return ok;
}

// One sync at a time: opening, putting away and the timer wait their turn.
let queue = Promise.resolve();
const once = fn => (...args) => (queue = queue.catch(() => {}).then(() => fn(...args)));
/** Run `fn` with no sync running alongside (sign-in joins). */
export const runExclusive = fn => once(fn)();

// The last copy this device and the online copy agreed on: the base that tells what each side changed since.
const BASE_KEY = 'cc.sync.base';
async function keepBase(backup, print) { try { await durableSet(BASE_KEY, { print, backup: structuredClone(backup) }); } catch { /* without a base, a later combine keeps everything */ } }
async function readBase(link) {
  const kept = await durableGet(BASE_KEY).catch(() => null);
  if (kept?.backup) return link?.print && kept.print === link.print ? kept.backup : null;
  const base = kept;   // kept by an older version
  return base && link?.print && fingerprint({ ...base, currentGame: base.currentGame || null }) === link.print ? base : null;
}

// What the last sync did, for Settings → Account and the start screen (event 'cc-sync' on window).
const STATUS_KEY = 'cc.sync.status';
export function syncStatus() { try { return JSON.parse(localStorage.getItem(STATUS_KEY) || 'null'); } catch { return null; } }
function setStatus(state) {
  const prev = syncStatus() || {};
  const ok = ['saved', 'same', 'loaded', 'loaded-game', 'merged'].includes(state);
  const row = { state, at: new Date().toISOString(), okAt: ok ? new Date().toISOString() : prev.okAt || null };
  putLocal(STATUS_KEY, JSON.stringify(row));
  try { dispatchEvent(new CustomEvent('cc-sync', { detail: row })); } catch { /* not in a page */ }
  return state;
}

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map(b => LETTERS[b % LETTERS.length]).join('');
}
// `backup` is this device's copy; `game` (optional) a newer game in progress from the other device, which stays online
// until this device takes it (the device's own copy, not the sent one, is what the next sync compares against).
async function upload(key, baseRev, backup, game) {
  const send = game && Date.parse(game.savedAt || 0) > Date.parse(backup.currentGame?.savedAt || 0) ? { ...backup, currentGame: game } : backup;
  const done = await saveOnlineProfile(key, baseRev, send);
  setLink({ key, rev: done.rev, savedAt: new Date().toISOString(), print: fingerprint(backup) });
  await keepBase(send, fingerprint(backup));
  return onlineProfileLink();
}

/** Save now. Creates a new key the first time. Throws OnlineError (status 409: another device saved first). */
export async function saveProfileOnline({ force = false } = {}) {
  const link = onlineProfileLink() || { key: newKey(), rev: 0 };
  let base = link.rev;
  if (force) base = (await fetchOnlineProfile(link.key).catch(() => ({ rev: 0 }))).rev || 0;
  return upload(link.key, base, await syncBackup());
}

/** Replace this device's profile with the online one, and link this device to that key. */
export async function loadProfileOnline(key) {
  const data = await fetchOnlineProfile(key);
  const mine = await syncBackup();
  if (hasLocalData(mine) && !sameBackup(mine, data.backup)) await keepBackupCopy(mine, 'This device, before loading the online profile');
  await takeRemote(key, data, mine);
  await offerGame(data.backup?.currentGame);
  return data;
}

// `local` is this device's copy as it was compared: a deck edited while the online copy is being put in place is kept on top of
// it, and the link gets no fingerprint, so the next sync sends that edit up.
async function takeRemote(key, remote, local) {
  const done = await restoreAndReload(remote.backup, { since: local.deckBuilder || null });
  const now = await syncBackup();
  const edited = done.late || (done.builderRev && now.deckBuilder?.saveRev !== done.builderRev);
  setLink({ key, rev: remote.rev, savedAt: new Date(remote.updatedAt || Date.now()).toISOString(), print: edited ? '' : fingerprint(now) });
  await keepBase(remote.backup, edited ? '' : fingerprint(now));
}

/**
 * Combine this device's profile with the online copy (both changed). This device's copy is kept as a backup first;
 * nothing is ever lost (see sync-merge.js). `base` null = no common copy (first sign-in): everything from both is kept.
 * Returns the id of the backup copy of this device's profile.
 */
async function combine(key, remote, local, base, label = 'This device, before combining with your other device') {
  const copy = await keepBackupCopy(local, label);
  const localAt = Math.max(Date.parse(local.profile?.token?.updatedAt || 0) || 0, Number(local.deckBuilder?.updatedAt) || 0);
  const { merged } = mergeSaves(base, local, remote.backup, { remoteNewer: Date.parse(remote.updatedAt || 0) >= localAt });
  await restoreAndReload({ ...merged, currentGame: undefined }, { since: local.deckBuilder || null });
  // the game in progress is never swapped in silently: a newer one from the other device stays online and is offered
  await upload(key, remote.rev || 0, await syncBackup(), remote.backup?.currentGame);
  return copy;
}

// A game carried from another device is offered only while the app is on screen (a sync as the app is put away must not
// leave a question behind); it stays in the online copy, so the next sync on screen offers it. Asked once per game save.
const ASKED_KEY = 'cc.sync.gameAsked';
async function offerIfShown(remote) {
  const game = remote?.backup?.currentGame;
  if (!game || typeof document === 'undefined' || document.visibilityState !== 'visible') return false;
  if (localStorage.getItem(ASKED_KEY) === String(game.savedAt || '')) return false;
  const took = await offerGame(game);
  if (!took) try { localStorage.setItem(ASKED_KEY, String(game.savedAt || '')); } catch { /* optional */ }
  return took;
}

/**
 * The one sync step (owner, 13 Dec: "online updates when the app is opened and saves when the app is closed"):
 * fetch the online copy; take it if only it changed, send this device's if only this one changed, combine the two if both
 * did. Never asks. Returns 'off', 'offline', 'same', 'saved', 'loaded', 'loaded-game' or 'merged'.
 */
export const syncNow = once(async () => {
  const link = onlineProfileLink();
  if (!link) return 'off';
  for (let tries = 0; tries < 3; tries++) {
    let remote;
    try { remote = await fetchOnlineProfile(link.key); }
    catch (error) {
      if (error.status !== 404) return setStatus('offline');
      remote = { rev: 0, backup: null };   // the online copy is gone (2 years unused): this device's becomes it
    }
    const local = await syncBackup();
    const cur = onlineProfileLink() || link;
    const changed = fingerprint(local) !== cur.print;
    try {
      if (!remote.backup) { await upload(cur.key, 0, local); return setStatus('saved'); }
      if ((remote.rev || 0) <= (cur.rev || 0)) {
        if (!changed) return setStatus(await offerIfShown(remote) ? 'loaded-game' : 'same');
        await upload(cur.key, cur.rev || 0, local);
        return setStatus('saved');
      }
      if (!changed || sameBackup(local, remote.backup)) {
        await takeRemote(cur.key, remote, local);
        return setStatus(await offerIfShown(remote) ? 'loaded-game' : 'loaded');
      }
      await combine(cur.key, remote, local, await readBase(cur));
      await offerIfShown(remote);
      return setStatus('merged');
    } catch (error) {
      if (error.status === 409) continue;   // another device saved in between: read again and combine with that
      return setStatus(error.status ? 'error' : 'offline');
    }
  }
  return setStatus('error');
});

/** Quiet save when the app is put away: sends this device's changes, or combines if another device saved first. */
export const autoSaveProfile = () => {
  const link = onlineProfileLink();
  if (!link) return Promise.resolve('off');
  return syncBackup().then(b => (fingerprint(b) === link.print ? 'same' : syncNow()));
};
/** When the app opens: the same step. Kept under its old name for the start screen. */
export const syncProfileOnOpen = syncNow;

/** First join of this device to an account whose profile differs (sign-in): combine both, keeping a backup copy. */
export async function combineWithAccount(key) {
  const remote = await fetchOnlineProfile(key);
  const local = await syncBackup();
  linkDeviceTo(key, remote.rev || 0);
  const copy = await combine(key, remote, local, null, 'This device, before joining your account');
  setStatus('merged');
  return copy;
}

/** Undo a combine: put this device's own profile back, and make it the online copy (the combined one is kept as a copy). */
export async function undoCombine(copyId) {
  await restoreBackupCopy(copyId);
  return saveProfileOnline({ force: true });
}

/** From the Deck Builder page: read the stores (that page has not loaded them), then sync. */
export async function pushProfileNow() {
  if (!onlineProfileLink()) return 'off';
  await Promise.allSettled([initProfileStore(), initDeckStore(), initPlaymats()]);
  applyPalette();
  return syncNow();
}

// Every save is backed up online from the first launch (owner, 13 Dec: "make it cross save out of the box"): a device with
// no online copy yet gets one under a new private key, with no account and no question. Sign-in, or linking with a code,
// only joins devices to the same copy.
export const ensureOnlineBackup = once(async () => {
  if (onlineProfileLink()) return 'linked';
  if (navigator.webdriver && !isTestServer()) return 'off';   // automated test runs never write to the live service
  try { await saveProfileOnline(); setStatus('saved'); return 'created'; }
  catch { setStatus('offline'); return 'offline'; }
});

/**
 * Link this device to another device's save (the code or QR from its Settings → Your save → Link another device).
 * A device with nothing of its own takes that save; one with its own is combined with it (backup copy first).
 * Returns { state: 'same' | 'loaded' | 'combined', copy? }. Throws OnlineError 404 when the code is unknown.
 */
export function linkToKey(key) {
  return runExclusive(async () => {
    if (onlineProfileLink()?.key === key) return { state: 'same' };
    const remote = await fetchOnlineProfile(key);
    const local = await syncBackup();
    if (!hasLocalData(local) || sameBackup(local, remote.backup)) { await loadProfileOnline(key); setStatus('loaded'); return { state: 'loaded' }; }
    linkDeviceTo(key, remote.rev || 0);
    const copy = await combine(key, remote, local, null, 'This device, before linking to your other device');
    setStatus('merged');
    return { state: 'combined', copy };
  });
}

/**
 * Save profile (owner, 13 Dec: "should save to the cloud and locally as a manual overwrite of all save data"): this
 * device's whole save replaces the online copy (other devices take it when they next open), after a backup copy of the
 * online one is kept on this device. Returns the id of that copy (for Undo), or null if there was no online copy.
 */
export function overwriteOnline() {
  return runExclusive(async () => {
    const link = onlineProfileLink();
    let copy = null;
    if (link) {
      const remote = await fetchOnlineProfile(link.key).catch(error => { if (error.status === 404) return null; throw error; });
      if (remote?.backup && !sameBackup(remote.backup, await syncBackup())) copy = await keepBackupCopy(remote.backup, 'Online save, before Save profile');
    }
    await saveProfileOnline({ force: true });
    setStatus('saved');
    return copy;
  });
}

// Pull again when the app comes back after this long away (a quick look at another app does not fetch again).
const AWAY_MS = 30000;
let hiddenAt = 0;
/** Sync on its own: when the app is put away or closed (save), when it comes back (pull), when it is back online. */
export function startProfileSync() {
  const away = () => { hiddenAt = Date.now(); autoSaveProfile(); };
  const back = () => { if (Date.now() - hiddenAt > AWAY_MS) syncNow(); };
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? away() : back()));
  addEventListener('pagehide', away);   // iPhone and iPad home-screen apps: unload does not fire, pagehide does
  addEventListener('pageshow', e => { if (e.persisted) back(); });
  addEventListener('online', () => (onlineProfileLink() ? syncNow() : ensureOnlineBackup()));
  // after the first screen has settled: whichever screen it is, edits the Deck Builder saved as it closed go up now
  setTimeout(() => (onlineProfileLink() ? autoSaveProfile() : ensureOnlineBackup()), 3000);
  setInterval(() => { if (document.visibilityState === 'visible') autoSaveProfile(); }, 60000);
}
