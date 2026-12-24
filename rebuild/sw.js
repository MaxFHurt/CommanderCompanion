// Service worker: works offline after the first launch.
//
// - The app's own files come from this release's cache first (1.0.2, owner 12 Dec "Optimize the app"): every file in
//   precache.json (written by tools/stamp.mjs) is cached as this service worker installs, so a launch reads the phone
//   instead of asking the server about each file. A release changes CACHE below, so the browser installs the new
//   worker (which downloads the new files) and update-check.js reloads once it has taken over. build.json and
//   version.json (how a running page learns of a release) still go to the network first.
// - Card images, symbols, fonts and the PeerJS / Tesseract scripts are kept once seen (cache first).
// - Card data and deck-site lookups (Scryfall, EDHREC, Commander Spellbook) go to the network first; the last answer
//   is kept for offline use. Saved decks keep their own card data on the device (card-cache.js).

const CACHE = 'commander-companion-v148';
const ASSETS = 'commander-companion-assets-v1';   // kept across releases
const DATA = 'commander-companion-data-v1';
// Skin art for the palettes not in precache.json (assets/skin/<palette>/): downloaded when that playmat is chosen and
// kept across releases, so a chosen palette keeps working offline after an update.
const SKIN = 'commander-companion-skin-v1';
const LAZY_SKIN = /\/assets\/skin\/(?!shared\/|amethyst\/)/;
const ASSET_HOSTS = /(^|\.)(cards\.scryfall\.io|svgs\.scryfall\.io|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com|cdn\.jsdelivr\.net)$/;
const DATA_HOSTS = /(^|\.)(api\.scryfall\.com|json\.edhrec\.com|json\.commanderspellbook\.com)$/;
const MAX_ASSETS = 4000;
// Release markers: a running page polls these to learn of a new release, so they must never come from the cache first.
const NETWORK_FIRST = /\/(build|version)\.json$/;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const list = await (await fetch(new URL('precache.json', self.registration.scope), { cache: 'no-cache' })).json();
      // Twelve at a time; a file that fails is fetched again the next time it is used. An install the device cut short (the
      // app closed, a slow connection) goes on where it stopped: this release's cache keeps what it already has.
      const have = new Set((await cache.keys()).map(r => r.url));
      const todo = list.map(path => new URL(path, self.registration.scope).href).filter(url => !have.has(url));
      const next = async () => {
        for (let url; (url = todo.shift()); ) {
          try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) await cache.put(url, r); } catch { /* offline now */ }
        }
      };
      await Promise.all(Array.from({ length: 12 }, next));
    } catch { /* no list: files are cached as they are used */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => ![CACHE, ASSETS, DATA, SKIN].includes(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const lazySkin = LAZY_SKIN.test(url.pathname);
      const cache = await caches.open(lazySkin ? SKIN : CACHE);
      if (!NETWORK_FIRST.test(url.pathname)) {
        // ?v=<build> on Deck Builder scripts only busts the browser's own cache; this cache is per release already.
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
      }
      try {
        const fresh = await fetch(request, { cache: 'no-cache' });
        if (fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      } catch (error) {
        // offline: this release's cache first, then any other this app keeps (a file cached by an earlier worker)
        const cached = (await cache.match(request, { ignoreSearch: true })) || (await caches.match(request, { ignoreSearch: true }));
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  if (ASSET_HOSTS.test(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSETS);
      const cached = await cache.match(request.url);
      if (cached) return cached;
      // Fetched with CORS (Scryfall images allow it) so the cached copy is a normal response, not an opaque one.
      let fresh;
      try { fresh = await fetch(request.url, { mode: 'cors', credentials: 'omit' }); } catch { fresh = await fetch(request); }
      if (fresh.ok) { cache.put(request.url, fresh.clone()); if (Math.random() < 0.02) trim(cache, MAX_ASSETS); }
      return fresh;
    })());
    return;
  }
  if (DATA_HOSTS.test(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(DATA);
      try {
        const fresh = await fetch(request);
        if (fresh.ok) { cache.put(request, fresh.clone()); if (Math.random() < 0.02) trim(cache, MAX_ASSETS); }
        return fresh;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
  }
});
