// Combining two copies of a player's save (owner, 13 Dec: "streamline cross save"). Instead of asking which device's
// profile to keep, the two copies are joined piece by piece, against the last copy both devices agreed on (`base`):
//   - a piece only one device changed takes that device's change (a deck deleted on one device stays deleted);
//   - a piece both changed: counters (games, wins, awards …) add both devices' new games; lists of plain values join;
//     lists of items with an id join item by item; anything else (a deck, a setting) takes the newer edit.
// Without a base (a device joining an account for the first time) nothing can be told apart as deleted: everything from
// both is kept, counters take the larger number, and the newer edit wins where both hold the same item.
// Pure: no storage, no network. Returns { merged, replaced } where `replaced` counts pieces of `local` that lost to
// `remote` (the caller keeps a backup copy of `local` first anyway).

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const time = v => (typeof v === 'number' ? v : Date.parse(v || '') || 0);

// Keys that never merge: the copy's own stamps, set again when it is written.
const SKIP = new Set(['exportedAt', 'saveRev']);
// Numbers that count things: each device's new games are added up.
const COUNTERS = new Set(['games', 'wins', 'selections']);
// Numbers that only grow (bests): the larger wins.
const BESTS = /^(best|max)/i;
// The id that names an item in a list, in the order they are tried.
const ID_KEYS = ['id', 'code', 'completionId'];
// Pieces that are one thing (a game in progress): never mixed field by field.
const ATOMIC = new Set(['currentGame', 'tableRuleDefaults']);
// Lists kept to their newest N (newest first by `at`).
const CAPS = { history: 50, onlineGames: 30, playDays: 30 };

function idKey(list) {
  const objs = list.filter(isObj);
  if (!objs.length || objs.length !== list.length) return null;
  return ID_KEYS.find(k => objs.every(o => o[k] != null && o[k] !== '')) || null;
}

/** An item's own edit time, when it has one. */
const stamp = o => (isObj(o) ? time(o.updatedAt) || time(o.savedAt) || time(o.lastPlayedAt) || time(o.at) : 0);

// One deck changed on both sides: the newer edit is the deck, and the other side's cards stay in its History, so they can be restored.
const cardList = d => JSON.stringify((d.cards || []).map(e => [e.n, e.q]));
function withVersion(won, lost) {
  if (!isObj(won) || !isObj(lost) || !Array.isArray(won.cards) || !Array.isArray(lost.cards) || !lost.cards.length) return won;
  const sig = cardList(lost), versions = won.versions || [];
  if (sig === cardList(won) || versions.some(v => cardList(v) === sig)) return won;
  const row = { at: time(lost.updatedAt) || Date.now(), cards: lost.cards.map(e => ({ n: e.n, q: e.q })), label: 'The copy from your other device' };
  return { ...won, versions: [...versions, row].slice(-25) };
}

export function mergeSaves(base, local, remote, { remoteNewer = true } = {}) {
  let replaced = 0;
  const pick = (l, r) => {   // both changed one piece that does not merge: the newer edit
    const tl = stamp(l), tr = stamp(r);
    const takeRemote = tl || tr ? tr > tl : remoteNewer;
    if (takeRemote && l !== undefined) replaced++;
    return withVersion(takeRemote ? r : l, takeRemote ? l : r);
  };

  function m(b, l, r, key, path) {
    if (same(l, r)) return l;
    if (b !== undefined && same(b, l)) return r;
    if (b !== undefined && same(b, r)) return l;
    if (l === undefined) return r;
    if (r === undefined) return l;
    if (typeof l === 'number' && typeof r === 'number') {
      if (COUNTERS.has(key) || path.includes('awards')) {
        return typeof b === 'number' ? r + (l - b) : Math.max(l, r);
      }
      if (BESTS.test(key)) return Math.max(l, r);
      return pick(l, r);
    }
    if (Array.isArray(l) && Array.isArray(r)) return mergeList(Array.isArray(b) ? b : undefined, l, r, key, path);
    if (isObj(l) && isObj(r)) {
      // An item with its own edit time (a deck, a game) is one piece: the newer edit wins whole.
      if (ATOMIC.has(key) || (path.length && (l.updatedAt != null || r.updatedAt != null) && 'id' in l) || l.savedAt != null) return pick(l, r);
      const out = {};
      const bo = isObj(b) ? b : undefined;
      for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
        if (SKIP.has(k)) { out[k] = r[k] !== undefined ? r[k] : l[k]; continue; }
        const v = m(bo ? bo[k] : undefined, l[k], r[k], k, [...path, key]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    return pick(l, r);
  }

  function mergeList(b, l, r, key, path) {
    const id = idKey([...l, ...r]);
    let out;
    if (id) {
      const bm = new Map((b || []).filter(isObj).map(x => [String(x[id]), x]));
      const lm = new Map(l.map(x => [String(x[id]), x]));
      const rm = new Map(r.map(x => [String(x[id]), x]));
      out = [];
      const seen = new Set();
      const add = k => {
        if (seen.has(k)) return;
        seen.add(k);
        const v = m(b ? bm.get(k) : undefined, lm.get(k), rm.get(k), k, [...path, key]);
        if (v !== undefined) out.push(v);
      };
      // remote's order, with this device's new items where they stood
      r.forEach(x => add(String(x[id])));
      l.forEach((x, i) => { const k = String(x[id]); if (!seen.has(k)) { const before = out.length; add(k); if (out.length > before && i < out.length - 1) out.splice(i, 0, out.pop()); } });
    } else if (l.every(x => !isObj(x) && !Array.isArray(x)) && r.every(x => !isObj(x) && !Array.isArray(x))) {
      // plain values: as a multiset, remote + what this device added − what this device removed
      const count = list => list.reduce((c, x) => c.set(JSON.stringify(x), (c.get(JSON.stringify(x)) || 0) + 1), new Map());
      const bc = count(b || []), lc = count(l), rc = count(r);
      out = [];
      for (const k of new Set([...rc.keys(), ...lc.keys()])) {
        const n = b ? (rc.get(k) || 0) + (lc.get(k) || 0) - (bc.get(k) || 0) : Math.max(rc.get(k) || 0, lc.get(k) || 0);
        for (let i = 0; i < n; i++) out.push(JSON.parse(k));
      }
      if (out.every(x => typeof x === 'string') && (key === 'playDays')) out.sort();
    } else {
      return pick(l, r);
    }
    if (key === 'history' || key === 'onlineGames') out.sort((x, y) => time(y.at) - time(x.at));
    if (CAPS[key] && out.length > CAPS[key]) out = key === 'playDays' ? out.slice(-CAPS[key]) : out.slice(0, CAPS[key]);
    return out;
  }

  const merged = m(base ?? undefined, local, remote, '', []);
  return { merged, replaced };
}
