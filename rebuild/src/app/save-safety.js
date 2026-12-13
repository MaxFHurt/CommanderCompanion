// Keeping a device-only save safe (owner, 13 Dec: "Does a player risk losing their save in any way?").
// - Ask the browser to keep this app's storage (Safari and others may clear an unused site's data otherwise).
// - Players who have not signed in get a gentle reminder at most every 14 days (none after a Save profile in that time):
//   their save is backed up online, but only a sign-in finds it again if this device is lost or its data cleared.
// - In a Safari tab on iPhone or iPad (not the Home Screen app), a one-time tip to add it to the Home Screen.

import { session } from './account.js';
import { localSnapshot, hasLocalData } from './online-profile.js';

const NUDGE_KEY = 'cc.save.nudgedAt', COPY_KEY = 'cc.save.localCopyAt', TIP_KEY = 'cc.save.homeTip';
const DAYS14 = 14 * 864e5;
const num = k => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* optional */ } };

export function keepStorage() {
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not supported */ }
}
export const markLocalCopy = () => put(COPY_KEY, Date.now());

const iosTab = () => /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document
  && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;

/** What to tell this player now, if anything: { kind: 'home' | 'device' } or null. Records that it was shown. */
export async function saveReminder(now = Date.now()) {
  if (session()) return null;
  if (!hasLocalData(await localSnapshot().catch(() => null))) return null;
  if (iosTab() && !num(TIP_KEY)) { put(TIP_KEY, now); put(NUDGE_KEY, now); return { kind: 'home' }; }
  if (now - num(NUDGE_KEY) < DAYS14 || now - num(COPY_KEY) < DAYS14) return null;
  if (!num(NUDGE_KEY)) { put(NUDGE_KEY, now); return null; }   // never on the very first visit with a save: start the clock
  put(NUDGE_KEY, now);
  return { kind: 'device' };
}
