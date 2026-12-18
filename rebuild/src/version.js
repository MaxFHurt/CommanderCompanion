// The single build stamp. Shown on the landing screen and used by the service worker
// to tell one release from the next. Change it once per release, then run `node tools/stamp.mjs` so build.json (which devices check for updates) matches.
export const VERSION = '1.0.0-rebuild.141';
// What every screen shows (owner, 6-7 Dec: exactly "1.0"; build numbers stay internal, never on screen). Version updates
// after 1.0 change only this (1.0.1 fixes, 1.1 features).
export const SHOWN_VERSION = '1.0.12';
export const BUILD_DATE = '2026-12-18';
