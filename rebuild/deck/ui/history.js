// The deck page's Version history tab (owner, 26 Dec 2026: "That should be its own tab next to deck list, card search, build
// stats"): the deck now, then its earlier versions, newest first, each with what restoring it would change and a Restore
// button. The versions themselves are kept by versionMark and versionCarry in ui/storage.js (d.versions, the last 25).
const verCount = L => L.reduce((a, e) => a + e.q, 0),
  verName = (n, q) => esc(n) + (q > 1 ? ' ×' + q : '');
// What restoring version v does to deck d: copies that come back and copies that go, by card (a changed count shows too).
function verDiff(d, v) {
  const now = new Map(),
    then = new Map(),
    put = (m, e) => {
      const k = keyOf(e.n),
        x = m.get(k);
      if (x) x.q += e.q;
      else m.set(k, {n: e.n, q: e.q});
    };
  d.cards.forEach(e => put(now, e));
  v.cards.forEach(e => put(then, e));
  const more = (a, b) =>
    [...a]
      .map(([k, e]) => ({n: e.n, q: e.q - ((b.get(k) || {}).q || 0)}))
      .filter(e => e.q > 0)
      .sort((x, y) => x.n.localeCompare(y.n));
  return {back: more(then, now), out: more(now, then)};
}
function verLine(label, L) {
  if (!L.length) return '';
  const top = L.slice(0, 6);
  return '<p class="vh-diff"><b>' + label + '</b> ' + top.map(e => verName(e.n, e.q)).join(', ') + (L.length > 6 ? ' and ' + (L.length - 6) + ' more' : '') + '</p>';
}
function historyPanel(d, isDraft) {
  const V = d.versions || [],
    size = analyze(d).size, // as on the Decklist tab: the commander counts too, though it is kept outside d.cards
    extra = size - verCount(d.cards),
    row = (v, i) => {
      const x = verDiff(d, v),
        when = new Date(v.at).toLocaleString([], {dateStyle: 'medium', timeStyle: 'short'}),
        same = !x.back.length && !x.out.length,
        // most labels name the change made next; a copy kept by syncing already says what it is
        why = !v.label ? '' : /^(before|the copy) /i.test(v.label) ? v.label : 'Before: ' + v.label;
      return (
        '<li class="vh-row"><div class="vh-head"><span><b>' +
        esc(when) +
        '</b> <small>' +
        (verCount(v.cards) + extra) +
        ' cards</small></span>' +
        (same
          ? '<span class="chip">Same as now</span>'
          : '<button class="btn sm" data-act="ver-restore" data-v="' + i + '" aria-label="Restore the version from ' + esc(when) + '">Restore</button>') +
        '</div>' +
        (why ? '<p class="note">' + esc(why) + '</p>' : '') +
        verLine('Brings back:', x.back) +
        verLine('Takes out:', x.out) +
        '<details class="vh-all"><summary>See all cards</summary><p>' +
        v.cards
          .slice()
          .sort((a, b) => a.n.localeCompare(b.n))
          .map(e => verName(e.n, e.q))
          .join('<br>') +
        '</p></details></li>'
      );
    };
  return (
    '<div class="inpane vh"><ol class="vh-list"><li class="vh-row now"><div class="vh-head"><span><b>This deck now</b> <small>' +
    size +
    ' cards</small></span></div></li>' +
    V.map(row).reverse().join('') +
    '</ol>' +
    (V.length ? '' : '<p class="note">' + (isDraft ? 'Save this deck to start its version history.' : 'No earlier versions yet. Each card change adds one here.') + '</p>') +
    '</div>'
  );
}
