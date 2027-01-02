// The score on each deck's box in My Decks (owner, 2 Jan: "On each decks display window on the selection screen each deck should get
// its score"): the same Power number the deck's own page shows (ui/upgrades.js powerOf), never a second way of scoring.
// A deck's number is kept in this browser with the cards and settings it was worked out from. The deck page keeps the one it shows
// (powKeep); a deck with none, or changed since, is measured from the list, one deck at a time, on the background core (powSoon).
// Drawing the list never works a score out. When only the data behind it is newer, the number stays up while it is measured again.
const POW_K = 'dc.pow',
  POW = {all: null, busy: '', tried: new Map(), t: 0};
function powAll() {
  return POW.all || (POW.all = lsGet(POW_K) || {});
}
// the cards and settings the number belongs to (a deck never opened gets the standard upgrade settings when it is)
function powSig(d) {
  return strHash(refPinKey(Object.assign({}, d, {upSet: Object.assign({}, d.upSet || UPSET_DEF, {spend: null, paid: null})})) + cardsSig(d) + (d.tier || ''));
}
// the engine and the card strength data it was worked out with
const powData = () => [window.ENG || window.BUILD || '', STRENGTH.date || '', EDH.state === 'ok' ? 1 : 0].join('|');
function powSet(d, pw) {
  const all = powAll(),
    s = powSig(d),
    g = powData(),
    o = all[d.id],
    p = Math.round(pw);
  if (o && o.s === s && o.p === p && o.g === g && Date.now() - o.at < 864e5) return;
  all[d.id] = {s, p, g, at: Date.now()};
  const ids = Object.keys(all);
  if (ids.length > 300) ids.sort((a, b) => all[a].at - all[b].at).slice(0, ids.length - 300).forEach(i => delete all[i]);
  lsSet(POW_K, all);
}
// the deck page's own number, once the play data and the commander's strength data behind it are in (ui/upgrades.js statsHtml)
function powKeep(d, pw) {
  const c = find(d.commander);
  if (pw == null || !c || EDH.key !== c.n || EDH.state === 'loading' || (d.aims || []).some(aimWaits) || !S.profile.decks.includes(d)) return;
  powSet(d, pw);
}
const powCan = d => d.format === 'commander' && !!find(d.commander) && !(d.plan && d.plan.length);
// {p: 0-100} | {wait: true} (on its way) | {none: why it has no score} | null (Standard decks have no score)
function powRead(d, A) {
  if (d.format !== 'commander') return null;
  if (!powCan(d) || A.size < 90) return {none: 'A deck gets its score once it has a commander and 90 or more cards'};
  const o = powAll()[d.id],
    s = powSig(d);
  if (o && o.s === s) return {p: o.p};
  return POW.tried.get(d.id) === s || !DBINFO.complete || !wkGet() ? {none: 'Open the deck to work out its score'} : {wait: true};
}
// the badge on a deck's box
function powBadge(d, A) {
  const r = powRead(d, A);
  if (!r) return '';
  if (r.p != null)
    return '<span class="powb" title="Deck power: 0 is the weakest version of this deck, 100% its strongest, the Apex build">Power <b>' + r.p + '%</b></span>';
  return r.wait ? '<span class="powb wait" title="Working out this deck’s score">Power <b>…</b></span>' : '<span class="powb none" title="' + r.none + '">No score yet</span>';
}
// the list is on screen and nothing else needs the play data slot or the background core
const powFree = () => S.view === 'decks' && !S.open && !GEN_BUSY && $('#modal').hidden && !document.hidden && DBINFO.complete && !S.syncRecs && !!wkGet();
function powNext() {
  const all = powAll(),
    old = o => o.g.split('|').slice(0, 2).join() !== powData().split('|').slice(0, 2).join() || o.g.slice(-1) !== '1' || Date.now() - o.at > 7 * 864e5,
    L = S.profile.decks.filter(d => powCan(d) && POW.tried.get(d.id) !== powSig(d) && analyze(d).size >= 90),
    none = d => !all[d.id] || all[d.id].s !== powSig(d);
  return L.find(none) || L.find(d => old(all[d.id]));
}
// called each time the list is drawn
function powSoon() {
  if (POW.busy) return;
  clearTimeout(POW.t);
  POW.t = setTimeout(powRun, 600);
}
async function powRun() {
  if (POW.busy || !powFree()) return;
  const d0 = powNext();
  if (!d0) return;
  POW.busy = d0.id;
  const s = powSig(d0);
  let done = false;
  try {
    const pw = await powMeasure(d0);
    if (pw !== undefined) {
      done = true;
      POW.tried.set(d0.id, s); // once a visit, whatever came of it
      if (pw != null && powSig(d0) === s) powSet(d0, pw);
    }
  } catch (e) {
    done = true;
    POW.tried.set(d0.id, s);
    console.error(e);
  }
  POW.busy = '';
  if (S.view === 'decks' && !S.open) done ? render() : powSoon();
}
// The number the deck's page would show, worked out the way it does: the commander's play data, the themes it would take, the builds it
// is measured against, then the deck itself. undefined: something else came first (a deck was opened), ask again later.
async function powMeasure(d0) {
  const d = deckCopy(d0),
    c = find(d.commander),
    here = () => powFree() && EDH.key === c.n && EDH.state !== 'loading';
  if (!d.upSet) d.upSet = Object.assign({}, UPSET_DEF);
  await loadStrength.wait;
  await loadStrengthCmd(c.n);
  if (!powFree()) return;
  await loadEdh(c.n);
  if (!here()) return;
  themeDefaults(d);
  await loadThemes(c.n, d.aims);
  if (!here()) return;
  // made on the background core, and kept for when the deck is opened
  for (let end = Date.now() + 300000; refsWait(d) || (!apexFor(d) && apexFor.busy); ) {
    await new Promise(r => setTimeout(r, 200));
    if (!here()) return;
    if (Date.now() > end) return null;
  }
  const ar = apexFor(d);
  if (!ar || (strengthOn(d) && !STR_REF.has(strRefAt(d).k))) return null; // never built on the page for the list
  const x = await wkSend({kind: 'score', d, ref: ar});
  if (!here()) return;
  return x && x.exact != null ? powerOf(d, x).pw : null;
}
document.addEventListener('visibilitychange', () => S.view === 'decks' && !S.open && powSoon());
