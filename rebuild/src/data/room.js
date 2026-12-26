// Room in local storage (26 Dec: "I keep losing progress on my decks"). Saves share a small space (about 5 MB) with what the
// Deck Builder downloads or can work out again. A save that does not fit clears those first, oldest use first, so a full
// space never stops a save. The Deck Builder page has the same list in deck/ui/storage.js (freeRoom): keep them alike.
const STAGES = [
  /^dc\.(rec\.|recIdx$|upx\.)/,                                      // saved upgrade lists
  /^dc\.(edh\.|edht\.|edhtag\.|setcards\.|theme3\.|prt1$|preidx$)/    // downloaded play data, set lists and printings
];

/** Save under a key, clearing caches when there is no room. False when it still does not fit. */
export function putLocal(key, text, storage = globalThis.localStorage) {
  for (let i = -1; i < STAGES.length; i++) {
    try {
      if (i >= 0) {
        const keys = [];
        for (let k = 0; k < storage.length; k++) keys.push(storage.key(k));
        keys.filter(k => STAGES[i].test(k)).forEach(k => storage.removeItem(k));
      }
      storage.setItem(key, text);
      return true;
    } catch { /* no room yet */ }
  }
  return false;
}
