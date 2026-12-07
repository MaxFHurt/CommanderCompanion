// ===== Buy List price-jump flags (owner, 6 Dec: approved idea "pricewatch") =====
// Each buy-list entry remembers its price on the day it went on the list (wp dollars, wd day, wk what was priced: the pinned
// printing "set/cn", or '' for the card's cheapest printing). Entries added before this shipped start being tracked the first
// time the list is shown with a real price: no past price is made up. Prices are the daily market estimates the app already
// has: the card data's daily price file for the cheapest printing, Scryfall's daily price for a pinned printing (one batched
// request a day, kept with the printing chips' prices in ui/printing.js). A rise of 20% and at least $2 gets "Up $x since
// added" with a cheaper printing or the same-job list; a drop of the same size gets "Cheaper now". Choosing another printing
// starts that entry's tracking again from that printing's price. Wording and layout picked under the roadmap rule.
const PWATCH = {share: 0.2, min: 2};
const pwRound = x => Math.round(x * 100) / 100;
// The flag for one price change, or null when the change is too small to mention (both thresholds must be met).
function pwFlag(was, now) {
  if (was == null || now == null || !isFinite(was) || !isFinite(now) || was < 0 || now < 0) return null;
  const d = pwRound(now - was);
  if (Math.abs(d) < PWATCH.min - 1e-9) return null;
  if (was > 0 && Math.abs(d) / was < PWATCH.share - 1e-9) return null;
  return {kind: d > 0 ? 'up' : 'down', d: Math.abs(d), pct: was > 0 ? Math.round((Math.abs(d) / was) * 100) : null};
}
// The whole list's change since each card was added: rows {was, now, q}; rows without both prices are left out.
function pwTotal(rows) {
  let d = 0,
    n = 0,
    up = 0,
    down = 0;
  (rows || []).forEach(r => {
    if (r.was == null || r.now == null) return;
    n++;
    d += (r.now - r.was) * (r.q || 1);
    const f = pwFlag(r.was, r.now);
    if (f && f.kind === 'up') up++;
    if (f && f.kind === 'down') down++;
  });
  return {d: pwRound(d), n, up, down};
}
if (typeof module !== 'undefined' && module.exports) module.exports = {PWATCH, pwFlag, pwTotal};

// ---------- app side ----------
const pwDay = () => new Date().toISOString().slice(0, 10);
const pwKey = x => (x && x.psc && x.pcn ? x.psc + '/' + x.pcn : '');
// Today's price of what an entry will buy, or null when the app has no daily price for it.
function pwNow(x) {
  if (!x || typeof find !== 'function') return null;
  const k = pwKey(x);
  if (k) {
    if (typeof PRT === 'undefined') return null;
    if (typeof prtCache === 'function') prtCache();
    const r = PRT.px.get(k);
    return r && Number.isInteger(r.usd) ? r.usd / 100 : null;
  }
  if (x.pid) return null; // a printing chosen without its set and number: no daily price to follow
  const c = find(x.n);
  return c && c.p != null && typeof DBINFO !== 'undefined' && DBINFO.source === 'full' ? c.p : null;
}
// Remember the price now for an entry that has none yet (or whose printing changed). True when something was written.
function pwStamp(x) {
  if (!x) return false;
  const k = pwKey(x);
  if (x.wp != null && (x.wk || '') === k) return false;
  const p = pwNow(x);
  if (p == null) {
    if (x.wp == null) return false;
    ['wp', 'wd', 'wk'].forEach(f => delete x[f]); // the printing changed and has no price yet: wait for it
    return true;
  }
  Object.assign(x, {wp: p, wd: pwDay(), wk: k});
  return true;
}
function pwLists() {
  const P = typeof S !== 'undefined' && S.profile;
  if (!P) return [];
  const L = (P.decks || []).map(d => d.want || []);
  if (S.draft && !(P.decks || []).includes(S.draft)) L.push(S.draft.want || []);
  L.push(P.want || []);
  return L;
}
// Prices for pinned printings on any buy list (once a day, batched), then stamp entries that have none yet.
const PWS = {busy: false, asked: ''};
async function pwEnsure() {
  if (PWS.busy) return;
  PWS.busy = true;
  try {
    if (typeof PRT !== 'undefined' && typeof prtCache === 'function') {
      prtCache();
      const need = new Set();
      pwLists().forEach(L => L.forEach(x => pwKey(x) && !PRT.px.has(pwKey(x)) && need.add(pwKey(x))));
      const sig = PRT.day + '#' + [...need].sort().join();
      if (need.size && PWS.asked !== sig) {
        PWS.asked = sig;
        const ids = [...need].map(k => ({set: k.slice(0, k.indexOf('/')), collector_number: k.slice(k.indexOf('/') + 1)}));
        for (let i = 0; i < ids.length; i += 75) {
          const r = await fetch('https://api.scryfall.com/cards/collection', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({identifiers: ids.slice(i, i + 75)})});
          if (!r.ok) break;
          const j = await r.json();
          (j.data || []).forEach(o => PRT.px.set(o.set + '/' + o.collector_number, {usd: prtCents(parseFloat((o.prices || {}).usd)), id: o.id, set: o.set_name || '', sc: o.set, cn: o.collector_number, rar: o.rarity || '', fn: o.flavor_name || ''}));
          ids.slice(i, i + 75).forEach(x => PRT.px.has(x.set + '/' + x.collector_number) || PRT.px.set(x.set + '/' + x.collector_number, {usd: null}));
        }
        prtSave();
      }
    }
    let ch = false;
    pwLists().forEach(L => L.forEach(x => (ch = pwStamp(x) || ch)));
    if (ch && typeof persistSoon === 'function') persistSoon();
    if (ch || PWS.asked) PWS.fresh = true;
  } catch (e) {
  } finally {
    PWS.busy = false;
  }
}
let pwT = 0;
function pwSoon() {
  clearTimeout(pwT);
  pwT = setTimeout(async () => {
    const before = PWS.fresh;
    PWS.fresh = false;
    await pwEnsure();
    if (PWS.fresh && !before && typeof render === 'function') render();
  }, 50);
}
(function pwStyle() {
  if (typeof document === 'undefined' || document.getElementById('pw-style')) return;
  const s = document.createElement('style');
  s.id = 'pw-style';
  s.textContent = '.chip.pw{white-space:nowrap}';
  document.head.appendChild(s);
})();
const pwMoney = x => '$' + x.toFixed(2);
// The flag chip for one entry ('' when nothing to say). Stamps the entry if it has no price yet.
function pwChip(x) {
  if (!x) return '';
  if (pwStamp(x) && typeof persistSoon === 'function') persistSoon();
  const f = pwFlag(x.wp, pwNow(x));
  if (!f) return '';
  const t = 'Price when you added it: ' + pwMoney(x.wp) + ' (' + (x.wd || '') + '). Prices are daily market estimates.';
  return f.kind === 'up'
    ? '<span class="chip warn pw" title="' + esc(t) + '">Up ' + pwMoney(f.d) + (f.pct != null ? ' (+' + f.pct + '%)' : '') + ' since added</span>'
    : '<span class="chip good pw" title="' + esc(t) + '">Cheaper now −' + pwMoney(f.d) + '</span>';
}
// What to do about a rise, on a deck's Buy tab: the cheapest printing when a dearer one is pinned, and the cards that do the
// same job in this deck.
function pwOffer(d, i) {
  const x = d && (d.want || [])[i];
  if (!x) return '';
  const f = pwFlag(x.wp, pwNow(x));
  if (!f || f.kind !== 'up') return '';
  const c = typeof find === 'function' && find(x.n),
    pin = pwKey(x),
    cheaper = pin && c && c.p != null && pwNow(x) - c.p >= 0.01;
  return (
    (cheaper ? '<button class="btn sm" data-act="pw-cheap" data-v="' + i + '" title="Buy the cheapest printing instead">Cheapest ' + pwMoney(c.p) + '</button>' : '') +
    '<button class="btn sm" data-act="no-have" data-n="' + esc(x.n) + '" title="Cards that do the same job in this deck">Same job</button>'
  );
}
// " · up $x since added" for a list heading (whole-list change; nothing when under a dollar either way).
function pwListNote(list) {
  pwSoon();
  const T = pwTotal((list || []).map(x => ({was: x.wp, now: pwNow(x), q: x.q})));
  if (!T.n || Math.abs(T.d) < 1) return '';
  return ' · <span class="pw ' + (T.d > 0 ? 'warn' : 'good') + '" title="Change in the daily market estimates since each card was added (' + T.n + ' card' + (T.n === 1 ? '' : 's') + ' tracked)">' + (T.d > 0 ? 'up ' : 'down ') + pwMoney(Math.abs(T.d)) + ' since added</span>';
}
// pw-* actions (ui/events.js handleAct passes them here first)
function pwAct(act, v) {
  if (act !== 'pw-cheap') return false;
  const d = typeof cur === 'function' && cur(),
    x = d && (d.want || [])[+v];
  if (!x) return true;
  ['pid', 'ps', 'pr', 'pp', 'pn', 'psc', 'pcn'].forEach(k => delete x[k]);
  x.choice = 'cheapest';
  if (typeof touch === 'function') touch();
  render();
  return true;
}
