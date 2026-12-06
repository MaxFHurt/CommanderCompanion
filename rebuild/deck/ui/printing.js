// ===== V4 Phase 08: printing chips, theme versions and printing picks =====
// Engine side: engine/universes.js (deckThemeOf, uniThemeKeys, printPick, printSummaryOf; data/universes.json and
// data/theme-prints.json through loadUniverses). Here: prices of the on-theme printings of the open deck's cards (Scryfall
// /cards/collection, 75 a request, kept for the day: Scryfall's daily market estimates), the pick for each card, the chips on
// review rows (printChipsHtml), the Confirm & Save read-out (printSummary) and the theme part of the card window's printings.
// Wording and layout picked under the roadmap rule. Nothing here changes which cards are in a deck.
const PRT = {px: new Map(), day: '', picks: new Map(), sig: new Map(), busy: new Set()};
(function prtStyle() {
  if (typeof document === 'undefined' || document.getElementById('prt-style')) return;
  const s = document.createElement('style');
  s.id = 'prt-style';
  s.textContent =
    'button.chip.prt{cursor:pointer;font:inherit;font-size:12px}.chip.prt.on{background:color-mix(in srgb,#8a5cf6 28%,transparent)}' +
    '.prthead{margin:0 0 6px;font-size:13px}.prts .on-th{outline:2px solid var(--violet,#8a5cf6);outline-offset:-2px}.prts small.th{display:block;color:var(--violet,#b89cff)}';
  document.head.appendChild(s);
})();
const prtToday = () => new Date().toISOString().slice(0, 10);
function prtCache() {
  if (PRT.day === prtToday()) return;
  PRT.day = prtToday();
  PRT.px = new Map();
  const c = typeof lsGet === 'function' ? lsGet('dc.prt1') : null;
  if (c && c.day === PRT.day && Array.isArray(c.rows)) c.rows.forEach(r => PRT.px.set(r[0], r[1]));
}
function prtSave() {
  if (typeof lsSet === 'function') lsSet('dc.prt1', {day: PRT.day, rows: [...PRT.px].slice(-3000)});
}
// The deck's printing preference (Deck Architect "Printings"): 'theme' picks on-theme printings within the slack and the
// budget; 'keep' (the default) and 'cheapest' keep today's printings and only explain them with chips.
function prtPrefer(d) {
  const k = typeof contractOf === 'function' ? contractOf(d) : null;
  return k && k.printing === 'theme' ? 'theme' : 'cheapest';
}
function prtThemeOf(d) {
  if (!d || d.format !== 'commander' || !UNI_IX) return null;
  const c = find(d.commander),
    th = deckThemeOf(UNI_IX, d, c && c.oid);
  return th.universes.length || th.sets.length ? th : null;
}
function prtRoom(d) {
  if (typeof reviewBudget !== 'function') return null;
  try {
    const B = reviewBudget(d, typeof ownSet === 'function' ? ownSet() : new Set());
    return B.strict && isFinite(B.left) ? Math.max(0, Math.round(B.left * 100)) : null;
  } catch (e) {
    return null;
  }
}
const prtCents = p => (p == null || isNaN(p) ? null : Math.round(p * 100));
// Prices for the on-theme printings of the deck's cards, then the picks. Runs once per deck and change; render() after.
async function prtEnsure(d) {
  if (!d || d.format !== 'commander' || PRT.busy.has(d.id)) return;
  PRT.busy.add(d.id);
  try {
    if (!UNI_IX && typeof loadUniverses === 'function') await loadUniverses();
    prtCache();
    const th = prtThemeOf(d);
    const need = new Set();
    if (th && UNI_TP)
      d.cards.forEach(e => {
        const c = find(e.n);
        if (c && c.oid && !isBasic(c.n)) uniThemeKeys(UNI_IX, UNI_TP[c.oid], th).forEach(k => PRT.px.has(k) || need.add(k));
      });
    const ids = [...need].map(k => ({set: k.slice(0, k.indexOf('/')), collector_number: k.slice(k.indexOf('/') + 1)}));
    for (let i = 0; i < ids.length; i += 75) {
      const r = await fetch('https://api.scryfall.com/cards/collection', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({identifiers: ids.slice(i, i + 75)})});
      if (!r.ok) break;
      const j = await r.json();
      (j.data || []).forEach(o => PRT.px.set(o.set + '/' + o.collector_number, {usd: prtCents(parseFloat((o.prices || {}).usd)), id: o.id, set: o.set_name || '', sc: o.set, cn: o.collector_number, rar: o.rarity || '', fn: o.flavor_name || ((o.card_faces || [])[0] || {}).flavor_name || ''}));
      // a printing Scryfall does not return stays unpriced (never picked), and is not asked for again today
      ids.slice(i, i + 75).forEach(x => PRT.px.has(x.set + '/' + x.collector_number) || PRT.px.set(x.set + '/' + x.collector_number, {usd: null}));
      if (i + 75 < ids.length) await sleep(120);
    }
    if (need.size) prtSave();
    prtCompute(d, th);
    if (typeof render === 'function') render();
  } catch (e) {
  } finally {
    PRT.busy.delete(d.id);
  }
}
function prtCompute(d, th) {
  const picks = {},
    room = prtRoom(d),
    prefer = th ? prtPrefer(d) : 'cheapest';
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c || isBasic(c.n)) return;
    const keys = th && UNI_TP && c.oid ? uniThemeKeys(UNI_IX, UNI_TP[c.oid], th) : [];
    const exact = e.psc && e.pcn ? {key: e.psc + '/' + e.pcn, usd: prtCents(e.pp)} : null;
    picks[e.n] = printPick({
      exact,
      cheapest: c.p != null ? {key: (c.sc || '') + '/' + (c.cn || ''), usd: prtCents(c.p)} : null,
      theme: keys.map(k => ({key: k, usd: (PRT.px.get(k) || {}).usd ?? null})),
      prefer: th ? prefer : 'none',
      room
    });
  });
  PRT.picks.set(d.id, picks);
  PRT.sig.set(d.id, prtSig(d));
}
const prtSig = d => [d.commander, d.theme && JSON.stringify(d.theme), d.themeWide ? 1 : 0, (d.sets || []).join(), prtPrefer(d), d.cards.map(e => e.n + (e.pcn || '')).join('|'), UNI_IX ? 1 : 0, PRT.day].join('#');
// The picks for a deck, kept fresh: a changed deck is recomputed from the prices already held, and missing prices are fetched.
function prtPicks(d) {
  if (!d || d.format !== 'commander') return null;
  if (PRT.sig.get(d.id) !== prtSig(d)) {
    if (UNI_IX) prtCompute(d, prtThemeOf(d));
    else PRT.sig.set(d.id, prtSig(d));
    setTimeout(() => prtEnsure(d), 0);
  }
  return PRT.picks.get(d.id) || null;
}
// Chips for a review row (ui/review.js calls this). Quiet chips (no known theme printing) stay off the row; they show in the
// card window and in the Confirm & Save count. Tapping a chip opens the card window at its printings.
function printChipsHtml(d, e) {
  const P = prtPicks(d),
    p = P && P[e.n];
  if (!p) return '';
  return p.chips
    .filter(x => !x.quiet)
    .map(x => '<button class="chip prt' + (x.kind === 'on-theme' ? ' on' : x.kind === 'theme-over' ? ' warn' : '') + '" data-act="card" data-n="' + esc(e.n) + '" title="' + esc(prtChipWhy(x)) + '">' + esc(x.text) + '</button>')
    .join('');
}
function prtChipWhy(x) {
  return {
    'on-theme': 'This printing shows the deck’s theme. Tap to see the other printings.',
    'off-theme': 'A printing that shows the deck’s theme exists' + (x.note ? ' (' + x.note + ')' : '') + '. Tap to compare and switch.',
    'theme-over': 'The theme version costs more than your budget allows here. Tap to compare and choose.',
    cheaper: 'You chose this printing; a cheaper one exists. Tap to compare.',
    'no-theme': 'No printing of this card shows the deck’s theme.'
  }[x.kind] || '';
}
// Confirm & Save (engine/review.js reviewSummary uses .text, keeps the rest).
function printSummary(d) {
  const P = prtPicks(d);
  if (!P) return {text: UNI_IX ? 'Checking printings…' : 'Printing data is loading…'};
  const th = prtThemeOf(d),
    s = printSummaryOf(P);
  if (!th) s.text = 'This deck has no universe or set theme. ' + s.text.replace(/^No printing notes\. ?/, '');
  else s.text = 'Theme: ' + prtThemeName(th) + '. ' + s.text;
  return s;
}
const prtThemeName = th => th.universes.map(u => UNI_IX.names[u] || u).concat(th.sets.map(x => x.toUpperCase())).join(', ');
// The card window's printing list (ui/base.js printsHtml calls these): a theme line with "Use theme version" and a tag on
// each on-theme printing. list rows are loadPrints' {id, set, sc, cn, p (dollars)}.
function prtListTag(x) {
  const d = cur(),
    th = prtThemeOf(d);
  if (!th || !x.sc) return '';
  const m = uniOnTheme(UNI_IX, {set: x.sc, cn: x.cn}, th);
  return m.universe || m.set ? '<small class="th">On theme</small>' : '';
}
function prtListHead(P) {
  const d = cur(),
    th = prtThemeOf(d);
  if (!th || !P || !P.list.length) return '';
  const onT = P.list.map((x, i) => ({x, i})).filter(({x}) => x.sc && (m => m.universe || m.set)(uniOnTheme(UNI_IX, {set: x.sc, cn: x.cn}, th)));
  const priced = onT.filter(({x}) => x.p != null).sort((a, b) => a.x.p - b.x.p),
    ch = P.list.filter(x => x.p != null).sort((a, b) => a.p - b.p)[0];
  const wide = d && !d.theme && deckThemeOf(UNI_IX, d, (find(d.commander) || {}).oid);
  const tog = wide && wide.widen ? ' <button class="btn sm" data-act="prt-wide" data-v="1">Use all of ' + esc(UNI_IX.names[wide.widen] || wide.widen) + '</button>' : wide && wide.narrow ? ' <button class="btn sm" data-act="prt-wide" data-v="0">Only ' + esc(UNI_IX.names[wide.narrow] || wide.narrow) + '</button>' : '';
  if (!onT.length) return '<p class="prthead note">No known printing shows ' + esc(prtThemeName(th)) + '.' + tog + '</p>';
  if (!priced.length) return '<p class="prthead note">' + onT.length + ' printing' + (onT.length === 1 ? '' : 's') + ' show ' + esc(prtThemeName(th)) + ', none with a price today.' + tog + '</p>';
  const b = priced[0],
    diff = ch ? b.x.p - ch.p : 0,
    room = prtRoom(d),
    over = room != null && diff * 100 > room;
  return (
    '<p class="prthead">' +
    '<button class="btn sm' + (S.pick && S.pick.id === b.x.id ? '' : ' pri') + '" data-act="print" data-v="' + b.i + '"' + (S.pick && S.pick.id === b.x.id ? ' disabled' : '') + '>' +
    (S.pick && S.pick.id === b.x.id ? 'Showing the theme version' : 'Use theme version') + ' · $' + b.x.p.toFixed(2) + (diff > 0.004 ? ' (+$' + diff.toFixed(2) + ')' : '') + '</button>' +
    (over ? ' <span class="chip warn">Over your budget by $' + (diff - room / 100).toFixed(2) + '</span>' : '') +
    tog +
    '<br><small class="note">Prices are daily market estimates (TCGplayer via Scryfall).</small></p>'
  );
}
// prt-* actions (ui/events.js handleAct passes them here first)
function prtAct(act, v) {
  const d = cur();
  if (act === 'prt-wide' && d) {
    if (v === '1') d.themeWide = true;
    else delete d.themeWide;
    if (typeof touch === 'function') touch();
    const c = S.modalCard && find(S.modalCard);
    if (c && $('#prints') && S.prints) $('#prints').innerHTML = printsHtml();
    prtEnsure(d);
    render();
    return true;
  }
  return false;
}
// The printing a deck entry is shown in when the deck prefers on-theme printings and no printing was chosen by hand
// (ui/base.js pidOf and shownPrint ask this first). Only the open deck, only picks made under the budget.
function prtShown(c, e) {
  const d = typeof cur === 'function' ? cur() : null;
  if (!d || !e || e.pid || !c || !d.cards.includes(e)) return null;
  const P = PRT.picks.get(d.id),
    p = P && P[e.n];
  if (!p || p.why !== 'theme' || !p.use) return null;
  const x = PRT.px.get(p.use.key);
  return x && x.id ? {id: x.id, set: x.set, rar: x.rar, fn: x.fn, sc: x.sc, cn: x.cn} : null;
}
