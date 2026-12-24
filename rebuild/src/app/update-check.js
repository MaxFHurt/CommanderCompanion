// Keeps the app on the newest published build. build.json sits next to index.html and holds the
// release number; whenever the app is opened, brought back to the front, or left open for a while,
// it is compared with the build that is running and the page reloads if they differ.

import { VERSION } from '../version.js';
import { getSession } from './session.js';
import { toast } from '../ui/toast.js';

const CHECK_EVERY_MS = 60 * 1000;
const RELOADED_FOR = 'cc-reloaded-for';
const RESUME_FLAG = 'cc-resume-after-update';
let pending = null;
let roomsOpen = 0;

/** A Table Tracker room is open on this device (hosting or joined): wait with updates until it closes. Returns a release function. */
export function holdUpdates() {
  roomsOpen += 1;
  let released = false;
  return () => { if (!released) { released = true; roomsOpen -= 1; } };
}

async function latestVersion() {
  try {
    const res = await fetch(`build.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return String((await res.json()).version || '') || null;
  } catch {
    return null; // offline: keep using what we have
  }
}

// The service worker serves the app from the running release's cache (sw.js), so a reload only shows the new release once
// the new worker has installed it and taken over. Ask it to check now and wait for that (or for a minute at most).
function newWorkerReady() {
  const sw = navigator.serviceWorker;
  if (!sw || !sw.controller) return Promise.resolve(true);
  return new Promise(resolve => {
    const done = ok => { clearTimeout(timer); sw.removeEventListener('controllerchange', onChange); resolve(ok); };
    const onChange = () => done(true);
    const timer = setTimeout(() => done(false), 60 * 1000);
    sw.addEventListener('controllerchange', onChange);
    sw.getRegistration()
      .then(async reg => {
        if (!reg) return done(true);
        await reg.update();
        // No new worker on its way: the one in charge already serves the newest release.
        if (!reg.installing && !reg.waiting) done(true);
      })
      .catch(() => done(true));
  });
}

let waiting = false;
async function reloadNow(version) {
  if (waiting) return;
  waiting = true;
  const ready = await newWorkerReady();
  waiting = false;
  if (!ready) return; // still downloading: the next check tries again
  // Never reload twice for the same build, so a mismatched stamp cannot cause a loop.
  try {
    if (sessionStorage.getItem(RELOADED_FOR) === version) return;
    sessionStorage.setItem(RELOADED_FOR, version);
  } catch { /* storage unavailable: reload once anyway */ }
  location.reload();
}

async function check() {
  const latest = await latestVersion();
  if (!latest || latest === VERSION) return;
  const session = getSession();
  if (!session && roomsOpen) {
    if (pending !== latest) { pending = latest; toast('An update is ready. It will load when you leave this table.', { ms: 5000 }); }
    return;
  }
  if (!session) return reloadNow(latest);
  if (session.role === 'local') {
    // A game on this device is saved first and reopened after the reload.
    session.saveNow?.();
    try { sessionStorage.setItem(RESUME_FLAG, '1'); } catch { /* optional */ }
    setTimeout(() => reloadNow(latest), 900);
    return;
  }
  // Hosting or joined to a room: reloading would drop the connection, so wait until the game is left.
  if (pending !== latest) {
    pending = latest;
    toast('An update is ready. It will load when you leave this game.', { ms: 5000 });
  }
}

/** True once, right after an automatic update reload that interrupted a local game. */
export function shouldResumeAfterUpdate() {
  try {
    const flag = sessionStorage.getItem(RESUME_FLAG) === '1';
    sessionStorage.removeItem(RESUME_FLAG);
    return flag;
  } catch { return false; }
}

export function startUpdateChecks() {
  // A new release's worker took over, however long its download took: a reload shows it now, even if one was tried too early.
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    try { sessionStorage.removeItem(RELOADED_FOR); } catch { /* optional */ }
    if (!waiting) check();
  });
  check();
  setInterval(check, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
  window.addEventListener('online', check);
}
