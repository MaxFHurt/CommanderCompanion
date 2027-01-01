// ---------- price watch ----------
// A pick keeps the tier it was first recommended in (the price it had that day is saved with the deck). Later price moves are
// shown, never acted on silently: a big jump, or an installed card that stops being legal, raises one pop-up with choices.
const PRICE_JUMP = 1.5;
function driftOf(d, n, t) {
  const r = d && d.recP && d.recP[norm(n)],
    c = find(n);
  return r && r.t === t && c && c.p != null && TIERS[t] && c.p > TIERS[t].cap ? r : null;
}
function driftChip(d, n, t) {
  const r = driftOf(d, n, t),
    c = r && find(n);
  return r
    ? '<span class="chip warn" title="The price it had when it was first recommended for this deck, and now">Was $' +
        r.p.toFixed(2) +
        ' when picked · now $' +
        c.p.toFixed(2) +
        (c.p > r.p ? ' ▲' : c.p < r.p ? ' ▼' : '') +
        '</span>'
    : '';
}
function watchAlerts(d) {
  if (!d || !isAimed(d) || (d.plan && d.plan.length) || !DBINFO.complete || DBINFO.source === 'starter') return [];
  {
    const c0 = d.format === 'commander' ? find(d.commander) : null;
    if (c0 && (EDH.key !== c0.n || EDH.state === 'loading' || !EDH.state)) return []; // wait for the play data before holding any pick
    if (
      c0 &&
      EDH.state === 'ok' &&
      (d.aims.some(aimWaits) || (analyze(d).size >= 90 && !apexFor(d)))
    )
      return [];
  } // and for the theme pages and the Apex reference the score check uses
  const R = recsFor(d),
    out = [];
  let ch = false;
  if (R.pending || (R.pool && !R.poolDone)) return [];
  if (!d.recP) d.recP = {}; // picks are held once shown: after the whole-card search (0.9.3)
  (R.unlock || []).forEach(k => {
    if (d.recP[k]) {
      delete d.recP[k];
      ch = true;
    }
  }); // a clearly better card took the slot
  R.paths.forEach(L =>
    ['apex', 'mid', 'budget'].forEach(t => {
      const p = L.opts[t];
      if (!p || p.beaten) return;
      const c = find(p.add);
      if (!c) return;
      const k = norm(p.add),
        cap = TIERS[t].cap,
        r = d.recP[k];
      if (!r) return; // picks are no longer held once shown (owner, 24 Oct: held picks blocked swaps); only a chosen alternative is kept
      if (!r.pair && r.t === t) {
        r.pair = JSON.parse(JSON.stringify(p));
        ch = true;
      }
      if (t !== 'apex' && r.t === t && c.p != null && c.p > cap * PRICE_JUMP && !r.ack)
        out.push({kind: 'price', n: p.add, t, was: r.p, now: c.p, cut: L.cut});
    })
  );
  const ok = new Set((d.okIllegal || []).map(norm));
  d.cards.forEach(en => {
    const c = find(en.n);
    if (c && !legalIn(c, d.format) && !ok.has(norm(en.n))) out.push({kind: 'legal', n: en.n});
  });
  if (ch) persistSoon();
  return out;
}
function watchHtml(d, L) {
  const fmt = d.format === 'commander' ? 'Commander' : 'Standard',
    up = t => (t === 'budget' ? 'Mid or Apex' : 'Apex');
  let h =
    '<div class="panel" role="dialog" aria-label="Cards that need a decision"><div class="ph"><h2>' +
    (L.length === 1 ? 'One card needs a decision' : L.length + ' cards need a decision') +
    '</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div><div class="mscroll">';
  L.forEach(a => {
    const c = find(a.n);
    h +=
      '<div class="buygrp"><button class="sw out" data-act="card" data-n="' +
      esc(a.n) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c) + '">' : '<span></span>') +
      '<span><small>' +
      (a.kind === 'price' ? TIERS[a.t].label + ' pick · replaces ' + esc(a.cut) : 'In your deck') +
      '</small>' +
      nameHtml(c, null, a.n) +
      '</span><em>' +
      (a.kind === 'price' ? 'was $' + a.was.toFixed(2) + ' · now $' + a.now.toFixed(2) : 'not legal') +
      '</em></button>' +
      (a.kind === 'price'
        ? '<p class="note" style="margin:6px 0">Its price has risen well past the ' +
          TIERS[a.t].label +
          ' line of $' +
          TIERS[a.t].cap +
          ' since it was recommended.</p><div class="row"><button class="btn pri sm" data-act="watch-keep" data-n="' +
          esc(a.n) +
          '">Keep it in ' +
          TIERS[a.t].label +
          '</button><button class="btn sm" data-act="watch-move" data-n="' +
          esc(a.n) +
          '" title="It becomes a ' +
          up(a.t) +
          ' option if it earns the place, and a cheaper card is suggested for ' +
          TIERS[a.t].label +
          '">Move it up, find another for ' +
          TIERS[a.t].label +
          '</button><button class="btn sm" data-act="watch-drop" data-n="' +
          esc(a.n) +
          '">Drop it</button></div>'
        : '<p class="note" style="margin:6px 0">This card is no longer legal in ' +
          fmt +
          '.</p><div class="row"><button class="btn pri sm" data-act="watch-fix">Show replacements</button><button class="btn sm" data-act="watch-ok" data-n="' +
          esc(a.n) +
          '">Keep it anyway</button></div>') +
      '</div>';
  });
  return h + '</div></div>';
}
function watchRun() {
  const d = cur();
  if (!d || !((S.view === 'decks' && S.open) || S.view === 'deck')) return;
  S.watchOpen = !$('#modal').hidden && !!$('#modal [aria-label="Cards that need a decision"]');
  if (!$('#modal').hidden && !S.watchOpen) return;
  const L = watchAlerts(d);
  watchRun.seen = watchRun.seen || new Set();
  const key = a => d.id + '|' + a.kind + '|' + norm(a.n);
  if (!L.length) {
    if (S.watchOpen) {
      $('#modal').hidden = true;
      S.watchOpen = false;
    }
    return;
  }
  if (!S.watchOpen && !L.some(a => !watchRun.seen.has(key(a)))) return;
  L.forEach(a => watchRun.seen.add(key(a)));
  S.modalCard = null;
  setModal(watchHtml(d, L));
  $('#modal').hidden = false;
  S.watchOpen = true;
}
function watchSoon() {
  clearTimeout(watchSoon.t);
  watchSoon.t = setTimeout(() => {
    try {
      watchRun();
    } catch (err) {}
  }, 500);
}
function persistSoon() {
  clearTimeout(saveT);
  saveT = setTimeout(persist, 700);
}
function printOf(d, n) {
  const c = find(n),
    en = d.cards.find(x => x.n === n);
  if (n === d.commander && d.cmdSet) return {sc: d.cmdSet, cn: d.cmdCn || ''};
  if (en && en.psc) return {sc: en.psc, cn: en.pcn || ''};
  return c && c.sc ? {sc: c.sc, cn: c.cn || ''} : null;
}
function exportText(d, what) {
  const pr = S.expPrint !== false,
    ln = (q, n) => {
      const p = pr && !isBasic(n) ? printOf(d, n) : null;
      return q + ' ' + n + (p ? ' (' + p.sc.toUpperCase() + ')' + (p.cn ? ' ' + p.cn : '') : '');
    };
  const L = [];
  if (d.format === 'commander' && d.commander) {
    L.push('Commander', ln(1, d.commander));
    if (d.partner) L.push(ln(1, d.partner));
    L.push('', 'Deck');
  }
  exportRows(d, what).forEach(x => L.push(ln(x.q, x.n)));
  return L.join('\n') + '\n';
}
function exportCsv(d, what) {
  const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"',
    line = (role, n, k) => {
      const c = find(n),
        e = role === 'Deck' ? entryOf(d, n) : n === d.commander ? cmdPin(d) : null,
        p = entryPrice(e, c),
        i = (e && e.ps && {set: e.ps, rar: e.pr}) || printInfo(c) || {};
      return [k, q(n), role, q(c ? c.t : ''), q(i.set || ''), q(i.rar || ''), p != null ? p.toFixed(2) : ''].join(',');
    };
  const L = ['Quantity,Name,Role,Type,Set,Rarity,Price (USD)'];
  if (d.format === 'commander' && d.commander) {
    L.push(line('Commander', d.commander, 1));
    if (d.partner) L.push(line('Commander', d.partner, 1));
  }
  exportRows(d, what).forEach(x => L.push(line('Deck', x.n, x.q)));
  return L.join('\n') + '\n';
}
function exportName(d) {
  return (
    (d.name
      .replace(/[^\w -]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase() || 'deck') + (S.exp && S.exp !== 'deck' ? '-' + S.exp : '')
  );
}
// Share link: the deck is packed into the link itself (compressed), so nothing is stored online and no account is needed.
// Opening the link on any device shows the deck with Save to my decks.
const SHARE_KEYS = [
  'name',
  'format',
  'commander',
  'partner',
  'tier',
  'aims',
  'tribe',
  'colors',
  'types',
  'keys',
  'sets',
  'setsMust',
  'themeFirst',
  'typesMust',
  'keysMust',
  'lean'
];
const b64u = {
  enc: b => {
    let s = '';
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec: t => {
    const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
};
async function zipBytes(b, how) {
  const st = new Blob([b])
    .stream()
    .pipeThrough(how === 'z' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
async function shareCode(d) {
  const o = {v: 1};
  SHARE_KEYS.forEach(k => {
    const x = d[k];
    if (x != null && x !== '' && !(Array.isArray(x) && !x.length) && x !== false) o[k] = x;
  });
  // each card's printing goes with it (set + number), so the copy shows the same printings
  o.cards = d.cards.map(e => (e.psc && e.pcn ? [e.n, e.q, e.psc, e.pcn] : e.q > 1 ? [e.n, e.q] : e.n));
  if (d.cmdSet && d.cmdCn) Object.assign(o, {cmdSet: d.cmdSet, cmdCn: d.cmdCn});
  const raw = new TextEncoder().encode(JSON.stringify(o));
  if (window.CompressionStream) {
    try {
      return 'z' + b64u.enc(await zipBytes(raw, 'z'));
    } catch (e) {}
  }
  return 'j' + b64u.enc(raw);
}
async function shareRead(code) {
  const t = String(code || ''),
    b = b64u.dec(t.slice(1)),
    raw = t[0] === 'z' ? await zipBytes(b, 'u') : b;
  const o = JSON.parse(new TextDecoder().decode(raw));
  if (!o || o.v !== 1 || !Array.isArray(o.cards)) throw new Error('bad');
  return o;
}
function shareUrl(code) {
  return location.origin + location.pathname + '#share=' + code;
}
async function openShare() {
  const d = cur();
  if (!d) return;
  const url = shareUrl(await shareCode(d));
  setModal(
    '<div class="panel" role="dialog" aria-label="Share link"><div class="ph"><h2>Share link</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">Anyone who opens this link sees the deck (commander, cards and build settings) and can save a copy to their own decks. The deck is packed into the link itself: nothing is uploaded, and later changes to your deck are not included.</p>' +
    '<input type="text" id="share-url" readonly value="' +
    esc(url) +
    '" aria-label="Share link"><p class="note" style="margin:0">' +
    url.length.toLocaleString() +
    ' characters</p>' +
    '<div class="row"><button class="btn pri" data-act="share-copy">Copy link</button>' +
    (navigator.share ? '<button class="btn" data-act="share-send">Share…</button>' : '') +
    '</div></div>');
  $('#modal').hidden = false;
  S.shareUrl = url;
}
// An opened share link: show the deck and offer to save it.
async function checkShareLink() {
  const m = /^#share=([A-Za-z0-9_-]+)$/.exec(location.hash || '');
  if (!m) return;
  let o;
  try {
    o = await shareRead(m[1]);
  } catch (e) {
    toast('That share link is damaged or incomplete.');
    history.replaceState(null, '', location.pathname + location.search);
    return;
  }
  S.shareIn = o;
  history.replaceState(null, '', location.pathname + location.search);
  showShareIn();
}
function showShareIn() {
  const o = S.shareIn;
  if (!o) return;
  const cards = o.cards.map(x => (Array.isArray(x) ? {n: x[0], q: x[1]} : {n: x, q: 1})),
    tot = cards.reduce((a, x) => a + x.q, 0) + (o.commander ? 1 : 0) + (o.partner ? 1 : 0),
    unknown = DBINFO.complete ? cards.filter(x => !find(x.n)).length : 0;
  setModal(
    '<div class="panel" role="dialog" aria-label="Shared deck"><div class="ph"><h2>Shared deck: ' +
    esc(o.name || 'Deck') +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">' +
    (o.commander ? 'Commander: <b>' + esc(o.commander) + (o.partner ? ' + ' + esc(o.partner) : '') + '</b> · ' : '') +
    tot +
    ' cards · ' +
    esc(o.format === 'standard' ? 'Standard' : 'Commander') +
    (unknown ? ' · ' + unknown + ' card' + (unknown === 1 ? '' : 's') + ' not in the card data yet (kept by name)' : '') +
    '</p>' +
    '<div class="allrows" style="max-height:40vh;overflow:auto">' +
    cards.map(x => '<div class="dl libr"><span class="nm">' + (x.q > 1 ? x.q + '× ' : '') + esc(x.n) + '</span></div>').join('') +
    '</div>' +
    '<div class="row"><button class="btn pri" data-act="share-save">Save to my decks</button><button class="btn" data-act="close">Not now</button></div></div>');
  $('#modal').hidden = false;
}
function saveShared() {
  const o = S.shareIn;
  if (!o) return null;
  const d = newDeck({name: o.name || 'Shared deck', format: o.format || 'commander', src: 'import'});
  if (o.commander) setCommander(d, o.commander);
  SHARE_KEYS.forEach(k => {
    if (k !== 'name' && k !== 'format' && k !== 'commander' && o[k] != null) d[k] = JSON.parse(JSON.stringify(o[k]));
  });
  d.cards = [];
  o.cards.forEach(x => {
    const n = Array.isArray(x) ? x[0] : x,
      q = Array.isArray(x) ? x[1] : 1,
      c = find(n);
    addCard(d, c ? c.n : n, q);
    if (Array.isArray(x) && x[2] && x[3]) {
      const e = entryOf(d, c ? c.n : n);
      if (e) Object.assign(e, {psc: String(x[2]), pcn: String(x[3])});
    }
  });
  if (o.cmdSet && o.cmdCn) Object.assign(d, {cmdSet: o.cmdSet, cmdCn: o.cmdCn});
  pinPrints(d);
  d.custom = true;
  S.profile.decks.unshift(d);
  parkDraft(); // the build being worked on stays among the unsaved decks
  S.deckId = d.id;
  S.view = 'decks';
  S.open = true;
  S.tab = 'list';
  S.shareIn = null;
  touch();
  return d;
}
// Card lists by job: for the open deck, the best cards that do each job, ranked by the value its upgrades are chosen by,
// with price, how often this commander's players run them, and the deck score change against the card they'd best replace.
const JOB_TABS = [
  ['ramp', 'Ramp'],
  ['draw', 'Card draw'],
  ['removal', 'Removal'],
  ['wipe', 'Board wipes'],
  ['protect', 'Protection']
];
function jobList(d, job, k) {
  const R = recsFor(d),
    ctx = ctxOf(d),
    id = ctx.ident,
    dis = new Set((d.dismissed || []).map(norm));
  if (!R || !R.valOf) return [];
  return LIB.filter(
    c =>
      !tags(c).land &&
      tags(c).roles.has(job) &&
      c.ci.every(x => id.includes(x)) &&
      legalIn(c, d.format) &&
      !hasCard(d, c.n) &&
      !dis.has(c._n) &&
      !isBasic(c.n)
  )
    .map(c => ({c, v: R.valOf(c)}))
    .sort((a, b) => b.v - a.v || (a.c.r || 1e6) - (b.c.r || 1e6))
    .slice(0, k || 12);
}
function openJobs(job) {
  const d = cur();
  if (!d) return;
  S.jobTab = job = job || S.jobTab || 'ramp';
  const A = analyze(d),
    have = A.roles[job],
    want = A.T[job];
  const e = d.format === 'commander' && A.size >= 90 ? evalFor(d) : null,
    ar = e && e.exact != null ? apexFor(d) : null,
    cmdN = (find(d.commander) || {n: ''}).n.split(',')[0];
  const L = jobList(d, job, 12);
  const rows = L.map(({c}) => {
    let ds = null;
    if (e && e.exact != null) {
      const cu = bestCuts(d, c.n, 1)[0];
      if (cu && !cu.land) ds = swapScore(d, e, ar, cu.n, c.n, 1);
    }
    const x = ctxOf(d).edh && edhOf(ctxOf(d).edh.map, c),
      own = ownSet().has(c._n);
    return (
      '<div class="opt"><button class="sw in" data-act="card" data-n="' +
      esc(c.n) +
      '"><img alt="" src="' +
      artFor(c, {pid: c.id}) +
      '"><span>' +
      esc(c.n) +
      '</span><em>' +
      money(c) +
      '</em></button><div class="row">' +
      (ds != null ? scoreChip(ds) : '') +
      (x ? '<span class="chip">In ' + Math.max(1, Math.round(x.inc * 100)) + '% of ' + esc(cmdN) + ' decks</span>' : '') +
      (c.gc ? '<span class="chip gc">Game Changer</span>' : '') +
      ownChip(c.n, d) +
      (own ? '' : upBuyBtn(d, c.n)) +
      '</div></div>'
    );
  }).join('');
  setModal(
    '<div class="panel" role="dialog" aria-label="Best by job"><div class="ph"><h2>Best by job</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<div class="row seg">' +
    JOB_TABS.map(
      ([k, l]) =>
        '<button class="btn sm' + (k === job ? ' pri' : '') + '" data-act="jobs-tab" data-v="' + k + '">' + l + '</button>'
    ).join('') +
    '</div>' +
    '<p class="note" style="margin:0">' +
    (want ? 'The deck has ' + have + ' of about ' + want + '. ' : '') +
    'The strongest cards for this job in your colors that aren’t in the deck, ranked the way its upgrades are chosen. The score shows the change if each replaced the card the deck can best spare. Tap a card to put it in.</p>' +
    (rows
      ? '<div class="paths">' + rows + '</div>'
      : '<p class="note" style="margin:0">' +
        (DBINFO.complete ? 'No cards found for this job.' : 'Card data is still downloading.') +
        '</p>') +
    '</div>');
  $('#modal').hidden = false;
}
// Decks you can build: the commanders the cards you own fit best. A quick ranking first (owned cards in the commander's
// colours, counting double those that fit its plan, plus those from its own set; a commander you own counts extra), then, for the top three, a full
// build that prefers your cards (one at a time in the background) to show how much you own and what the rest would cost.
function dycbRank(k) {
  const own = Object.keys(lib())
      .map(find)
      .filter(c => c && !isBasic(c.n) && ownSet(null).has(c._n)), // copies in your decks can't build another one
    spells = own.filter(c => !tags(c).land),
    ownSetN = ownSet(null);
  if (!own.length) return [];
  const leads = LIB.filter(c => canLead(c) && legalIn(c, 'commander'));
  // the 300 most played commanders, any you own, and the legendary creatures from the sets most of your cards come from
  const sets = {};
  (own.forEach(c => {
    if (c.sc) sets[c.sc] = (sets[c.sc] || 0) + 1;
  }),
    (mainSets = new Set(
      Object.entries(sets)
        .filter(([, k]) => k >= 5)
        .map(([sc]) => sc)
    )));
  const pool = leads
    .slice()
    .sort((a, b) => (a.r || 1e6) - (b.r || 1e6))
    .slice(0, 300);
  leads.forEach(c => {
    if ((ownSetN.has(c._n) || mainSets.has(c.sc)) && !pool.includes(c)) pool.push(c);
  });
  return pool
    .map(c => {
      const st = detectStrategy(c),
        id = c.ci,
        inC = spells.filter(x => x._n !== c._n && x.ci.every(z => id.includes(z)));
      const onT = inC.filter(x => st.themes.some(t => matchAim(x, t, st.tribe) >= 0.7)).length,
        sameSet = c.sc ? inC.filter(x => x.sc === c.sc).length : 0;
      // owning many cards from a commander's own set (its precon or its set's theme) counts, as the app prefers on-theme cards
      const s = onT * 2 + inC.length * 0.25 + sameSet * 1.5 + (ownSetN.has(c._n) ? 12 : 0) - id.length * 0.5;
      return {c, s, inC: inC.length, onT, own: ownSetN.has(c._n)};
    })
    .filter(x => x.inC >= 5)
    .sort((a, b) => b.s - a.s)
    .slice(0, k || 10);
}
function dycbCost(c) {
  const own = ownSet(null),
    d = {
      id: 'dycb',
      name: 'dycb',
      format: 'commander',
      commander: '',
      tier: 'apex',
      aims: [],
      tribe: '',
      colors: [],
      aimLocked: false,
      cards: [],
      dismissed: []
    };
  setCommander(d, c.n);
  const was = buildPlan.inRef;
  buildPlan.inRef = true;
  let P;
  try {
    P = buildPlan(d, [], own, own);
  } finally {
    buildPlan.inRef = was;
  } // a cost estimate for many commanders: no polishing
  let have = own.has(c._n) ? 1 : 0,
    total = 1,
    cost = 0,
    missing = 0;
  P.forEach(sl => {
    const x = find(sl.a);
    total += sl.q;
    if (x && (own.has(x._n) || isBasic(x.n))) have += sl.q;
    else {
      missing += sl.q;
      cost += ((x && x.p) || 0) * sl.q;
    }
  });
  if (!own.has(c._n)) cost += c.p || 0;
  return {have, total, cost, missing};
}
function openDycb() {
  const sig = Object.keys(lib()).length + ':' + S.libV + ':' + DBINFO.count + ':' + colOwnSet(null).busy;
  if (!S.dycb || S.dycb.sig !== sig) S.dycb = {sig, rows: dycbRank(10).map(r => Object.assign(r, {cost: null})), i: 0};
  const D = S.dycb,
    cmdOf = r => r.c.n;
  setModal(
    '<div class="panel" role="dialog" aria-label="Decks you can build"><div class="ph"><h2>Decks you can build</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    (!libCount()
      ? '<p class="note" style="margin:0">Your collection is empty. Add the cards you own on any deck’s Collection tab, then come back.</p>'
      : !D.rows.length
        ? '<p class="note" style="margin:0">' +
          (DBINFO.complete ? 'No commander fits enough of your free cards yet. Cards in your decks are left out.' : 'Card data is still downloading.') +
          '</p>'
        : '<p class="note" style="margin:0">Commanders your free cards fit best (cards in your decks are left out), from the 300 most played, any you own, and those from the sets most of your cards come from. The top three are built from your cards to show how much you already own and what the rest would cost.</p><div class="allrows">' +
          D.rows
            .map(
              (r, i) =>
                '<div class="opt"><button class="sw in" data-act="card" data-n="' +
                esc(r.c.n) +
                '"><img alt="" src="' +
                artFor(r.c, {pid: r.c.id}) +
                '"><span>' +
                esc(r.c.n) +
                '</span><em>' +
                money(r.c) +
                '</em></button><div class="row">' +
                (r.own ? '<span class="chip good">You own this commander</span>' : '') +
                '<span class="chip">' +
                r.inC +
                ' of your cards fit its colors · ' +
                r.onT +
                ' on its plan</span>' +
                (r.cost
                  ? '<span class="chip gold">You own ' +
                    r.cost.have +
                    ' of ' +
                    r.cost.total +
                    ' · the rest ≈ $' +
                    r.cost.cost.toFixed(0) +
                    '</span>'
                  : i < 3
                    ? '<span class="chip">Working out the cost…</span>'
                    : '') +
                '<button class="btn pri sm" data-act="dycb-gen" data-n="' +
                esc(cmdOf(r)) +
                '" style="margin-left:auto">Generate from my cards</button></div></div>'
            )
            .join('') +
          '</div>') +
    '</div>');
  $('#modal').hidden = false;
  const next = D.rows.findIndex((r, i) => i < 3 && !r.cost);
  if (next >= 0 && !D.busy) {
    D.busy = true;
    setTimeout(() => {
      try {
        D.rows[next].cost = dycbCost(D.rows[next].c);
      } catch (e) {
        D.rows[next].cost = {have: 0, total: 100, cost: 0};
      }
      D.busy = false;
      if (!$('#modal').hidden && document.querySelector('#modal [aria-label="Decks you can build"]')) openDycb();
    }, 30);
  }
}
// Lands helper: how many lands, how many sources of each colour the spells need (Frank Karsten's tables, as the deck builder
// uses) against what the deck has (lands, plus mana rocks and creatures that make that colour), the popular lands for this
// commander the deck doesn't run, and the land swaps from the Show menus (measured with fresh practice games).
function landHelp(d) {
  const A = analyze(d),
    ctx = ctxOf(d),
    need = colourDemand(d, ctx),
    src = {},
    tapped = [];
  ctx.ident.forEach(k => (src[k] = {lands: 0, other: 0}));
  d.cards.forEach(e => {
    const c = find(e.n);
    if (!c) return;
    const L = landColors(c),
      land = tags(c).land;
    L.forEach(k => {
      if (src[k]) src[k][land ? 'lands' : 'other'] += e.q;
    });
    if (land && landSpeed(c) === 'tapped') tapped.push(e.n);
  });
  const edh = ctx.edh && ctx.edh.map,
    pop = edh
      ? LIB.filter(
          c => tags(c).land && !isBasic(c.n) && !hasCard(d, c.n) && c.ci.every(k => ctx.ident.includes(k)) && legalIn(c, d.format)
        )
          .map(c => ({c, x: edhOf(edh, c)}))
          .filter(o => o.x && o.x.inc >= 0.2)
          .sort((a, b) => b.x.inc - a.x.inc)
          .slice(0, 8)
      : [];
  return {A, need, src, tapped, pop, mp: manaPlan(d)};
}
function openLands() {
  const d = cur();
  if (!d) return;
  const H = landHelp(d),
    A = H.A,
    over = A.lands - A.T.lands,
    cmdN = (find(d.commander) || {n: ''}).n.split(',')[0],
    CN = {W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green'};
  const rows = Object.keys(H.src)
    .map(k => {
      const n = Math.round(H.need[k] || 0),
        h = H.src[k].lands + H.src[k].other,
        short = Math.max(0, n - h);
      return (
        '<dt><i class="pip p' +
        k +
        '">' +
        k +
        '</i> ' +
        CN[k] +
        '</dt><dd>' +
        (n
          ? 'needs about ' +
            n +
            ' sources · has ' +
            h +
            ' (' +
            H.src[k].lands +
            ' lands' +
            (H.src[k].other ? ', ' + H.src[k].other + ' other' : '') +
            ')' +
            (short ? ' <span class="chip warn">' + short + ' short</span>' : ' <span class="chip good">enough</span>')
          : 'no spells need it') +
        '</dd>'
      );
    })
    .join('');
  setModal(
    '<div class="panel" role="dialog" aria-label="Lands helper"><div class="ph"><h2>Lands helper</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0"><b>' +
    A.lands +
    ' lands</b>, about ' +
    A.T.lands +
    ' needed' +
    (over > 2
      ? ': ' + over + ' more than needed, so up to ' + over + ' can go for other cards.'
      : over < 0
        ? ': ' + -over + ' short.'
        : '.') +
    (H.tapped.length ? ' ' + H.tapped.length + ' enter tapped.' : '') +
    '</p>' +
    (over < 0 ? fixPlansBlock(d, 'lands') : '') +
    '<span class="lab">Color sources</span><p class="note" style="margin:0">How many sources of each color the spells need to be cast on time about 90% of the time (Frank Karsten’s tables, the commander counted twice), and what the deck has.</p><dl class="kv">' +
    rows +
    '</dl>' +
    '<div class="row">' +
    '<button class="btn pri sm" data-act="h-fix" data-v="Mana">Show land swaps</button>' +
    (over > 0 || A.lands < A.T.lands
      ? '<button class="btn sm" data-act="h-fix" data-v="Lands">' +
        (over > 0 ? 'Show spare-land swaps' : 'Show swaps that add lands') +
        '</button>'
      : '') +
    (H.mp.changes.length
      ? '<button class="btn sm" data-act="mana-apply">Rebalance basics: ' + esc(planText(H.mp)) + '</button>'
      : '') +
    '</div>' +
    (H.pop.length
      ? '<span class="lab">Lands ' +
        esc(cmdN) +
        ' decks often run that this one doesn’t</span><div class="allrows">' +
        H.pop
          .map(
            o =>
              '<div class="opt"><button class="sw in" data-act="card" data-n="' +
              esc(o.c.n) +
              '"><img alt="" src="' +
              artFor(o.c, {pid: o.c.id}) +
              '"><span>' +
              esc(o.c.n) +
              '</span><em>' +
              money(o.c) +
              '</em></button><div class="row"><span class="chip">In ' +
              Math.round(o.x.inc * 100) +
              '% of ' +
              esc(cmdN) +
              ' decks</span>' +
              ownChip(o.c.n, d) +
              (ownSet(d).has(o.c._n) ? '' : upBuyBtn(d, o.c.n)) +
              '</div></div>'
          )
          .join('') +
        '</div><p class="note" style="margin:0">Tap one to see what it would replace and how the deck score changes.</p>'
      : '') +
    '</div>');
  $('#modal').hidden = false;
}
function openExport() {
  const d = cur();
  if (!d) return;
  S.modalCard = null;
  const hasPlan = d.plan && d.plan.length;
  if (!hasPlan || !S.exp) S.exp = 'deck';
  const rows = exportRows(d, S.exp),
    n = rows.reduce((s, x) => s + x.q, 0) + (d.format === 'commander' && d.commander ? 1 : 0) + (d.partner ? 1 : 0);
  const opts = [['deck', 'Cards in the deck now']].concat(
    hasPlan ? TIER_KEYS.map(t => [t, 'Full build · ' + TIERS[t].label]) : []
  );
  setModal(
    '<div class="panel" role="dialog" aria-label="Export deck"><div class="ph"><h2>Export</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    (hasPlan
      ? '<div class="grp"><span class="lab">What to export</span><div class="seg">' +
        opts
          .map(
            o =>
              '<button data-act="export-what" data-v="' +
              o[0] +
              '" class="' +
              (S.exp === o[0] ? 'on' : '') +
              '">' +
              o[1] +
              '</button>'
          )
          .join('') +
        '</div><p class="note" style="margin:0">This deck is still a build in progress. A full build includes the cards not yet added, at the tier you choose.</p></div>'
      : '') +
    '<div class="grp"><span class="lab">' +
    n +
    ' cards · plain text</span><div class="seg"><button data-act="export-print" data-v="1" class="' +
    (S.expPrint !== false ? 'on' : '') +
    '">With printings<small>1 Sol Ring (C21) 263</small></button><button data-act="export-print" data-v="0" class="' +
    (S.expPrint === false ? 'on' : '') +
    '">Names only<small>1 Sol Ring</small></button></div><p class="note" style="margin:0">' +
    (S.expPrint !== false
      ? 'Each line carries its set code and collector number: the printing you chose for a card in this deck, or the cheapest printing when you haven’t chosen one. Moxfield, Archidekt and this app’s Import read it and keep those printings.'
      : 'One card per line with a Commander section. Every deck site accepts this; printings are left for the site to pick.') +
    '</p><textarea id="exp-box" readonly style="min-height:180px">' +
    esc(exportText(d, S.exp)) +
    '</textarea>' +
    '<div class="row"><button class="btn pri" data-act="export-copy">Copy text</button><button class="btn" data-act="export-txt">Save .txt file</button>' +
    (navigator.share ? '<button class="btn" data-act="export-share">Share…</button>' : '') +
    '</div></div>' +
    '<div class="grp"><span class="lab">Spreadsheet</span><p class="note" style="margin:0">A .csv file with quantity, name, type, set, rarity and price for each card. Opens in Numbers, Excel or Google Sheets.</p><div class="row"><button class="btn" data-act="export-csv">Save .csv file</button></div></div></div>');
  $('#modal').hidden = false;
}
function saveText(name, text) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(new Blob([text], {type: 'text/plain'}));
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
// every colour in the deck, its commander and lands included (for Find a commander). Was named deckColors, which clashed
// with engine/reading.js deckColors (spells only) in the shared page: renamed, behaviour unchanged (V4 name-clash check)
function deckCardColors(d) {
  const s = new Set();
  const c0 = find(d.commander);
  if (c0) c0.ci.forEach(x => s.add(x));
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c) c.ci.forEach(x => s.add(x));
  });
  return 'WUBRG'.split('').filter(x => s.has(x));
}
function openFindCmd() {
  const d = cur();
  if (!d) return;
  S.modalCard = null;
  if (!S.fc || S.fc.id !== d.id) S.fc = {id: d.id, colors: deckCardColors(d)};
  const cols = S.fc.colors,
    res = findCommanders(d, cols, 12),
    now = find(d.commander);
  setModal(
    '<div class="panel" role="dialog" aria-label="Find a commander"><div class="ph"><h2>Find a commander</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">Steer this deck toward a different commander. Pick the colors the commander must have: the deck’s current colors are selected, so add one to open the deck up to new cards. Results are ranked by how well they fit this deck’s build.</p>' +
    '<div class="grp"><span class="lab">Commander must include</span><div class="row">' +
    'WUBRG'
      .split('')
      .map(
        c =>
          '<button class="pip p' +
          c +
          (cols.includes(c) ? ' on' : '') +
          '" data-act="fc-color" data-v="' +
          c +
          '" aria-pressed="' +
          cols.includes(c) +
          '">' +
          c +
          '</button>'
      )
      .join('') +
    '</div>' +
    (now
      ? '<p class="note" style="margin:0">Current commander: ' +
        esc(now.n) +
        ' ' +
        now.ci.map(x => '<i class="pip p' + x + '">' + x + '</i>').join('') +
        '</p>'
      : '') +
    '</div>' +
    '<div class="grp">' +
    (res.length
      ? res
          .map(x => {
            const c = find(x.n);
            return (
              '<div class="pre"><img alt="" src="' +
              artFor(c) +
              '"><div style="min-width:0"><button class="nm" data-act="card" data-n="' +
              esc(c.n) +
              '" style="background:none;border:0;padding:0;color:inherit;font:inherit;font-weight:700;text-align:left">' +
              nameHtml(c) +
              '</button> ' +
              c.ci.map(k => '<i class="pip p' + k + '">' + k + '</i>').join('') +
              '<div class="why">' +
              x.why.map(w => '<span class="chip">' + esc(w) + '</span>').join('') +
              (x.outside
                ? '<span class="chip warn">' + x.outside + ' of your cards would fall outside its colors</span>'
                : '<span class="chip good">Every card in the deck stays legal</span>') +
              '</div></div><div class="acts"><button class="btn pri sm" data-act="fc-pick" data-n="' +
              esc(c.n) +
              '">Use</button></div></div>'
            );
          })
          .join('')
      : '<p class="note">No legendary creature in the card data has all of those colors' +
        (DBINFO.complete ? '.' : ' yet. More appear when the card download finishes.') +
        '</p>') +
    '</div>' +
    (DBINFO.complete ? '' : '<p class="note" style="margin:0">Card data is still downloading, so this list is incomplete.</p>') +
    '</div>');
  $('#modal').hidden = false;
}
function openList() {
  const d = cur();
  if (!d) return;
  const A = analyze(d);
  S.modalCard = null;
  S.listOpen = true;
  setModal(
    '<div class="panel" role="dialog" aria-label="Full decklist"><div class="ph"><h2>' +
    esc(d.name) +
    '</h2><small>' +
    deckStat(d, A) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div><div class="allrows">' +
    listRows(d) +
    '</div></div>');
  $('#modal').hidden = false;
}
const TIER_KEYS = ['budget', 'mid', 'apex'];
// Build plan (generated decks): every card is a recommendation until the player installs it.
function tierOfPrice(c) {
  return priceBand(c ? c.p : null);
}
// Card-type filter for the upgrade list and the build plan: shows only the slots that suggest a card of that type. It
// changes what is listed, not the picks; the tier buttons (Add all / Apply all) still cover the whole deck.
function upT() {
  return S.upType && S.upType.id === S.deckId ? S.upType.t : '';
} // the filter belongs to the deck it was set on
// Upgrade kind: what a suggested card brings (its job, whether it fills a gap in the deck's balance, fits the mechanics,
// is a Game Changer or a land). Filters the upgrade list like the card-type filter, and the two combine.
const KIND_LAB = {
  ramp: 'Ramp',
  draw: 'Card draw',
  removal: 'Removal',
  wipe: 'Board wipes',
  protect: 'Protection',
  counter: 'Counterspells',
  tutor: 'Tutors',
  balance: 'Fills a gap',
  synergy: 'Synergy',
  gc: 'Game Changers',
  land: 'Lands',
  power: 'Strongest cards' // owner, 23 Nov: "power" only ever means the deck's overall power (the bar's scale)
};
function upK() {
  return S.upKind && S.upKind.id === S.deckId ? S.upKind.k : '';
}
function slotKinds(d, ps) {
  const k = new Set(),
    ctx = ctxOf(d);
  ps.forEach(p => {
    const c = p && find(p.add);
    if (!c) return;
    if (tags(c).land) {
      k.add('land');
      return;
    }
    jobsOf(c.n).forEach(j => {
      if (KIND_LAB[j]) k.add(j);
    });
    if (c.gc) k.add('gc');
    if ((p.why || []).some(w => /^Adds /.test(w))) k.add('balance');
    if (
      (d.aims || []).some(a => matchAim(c, a, ctx.tribe) >= 0.7) ||
      ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1) ||
      p.theme
    )
      k.add('synergy');
    if (![...k].some(x => x !== 'gc')) k.add('power');
  });
  return k;
}
const SORT_LAB = {impact: 'Biggest impact', engine: 'Recommended order', price: 'Cheapest first'};
// With card strength on, a Mid or Budget deck's default order is its own build's (what players at that price add first), not
// the Apex-scale gain the chips show, so it says so.
function sortLab(k) {
  const d = cur(),
    R = recsFor.v;
  return k === 'impact' && d && R && R.str && !(typeof upSetOf === 'function' && upSetOf(d)) && (d.tier === 'mid' || d.tier === 'budget') ? 'Best for ' + TIERS[d.tier].label : SORT_LAB[k];
}
// Upgrade sheets (the default view): one upgrade at a time as four cards side by side, your card, Budget, Mid and Apex, each with
// its picture, its effect on the deck score and its price. Tapping a card shows its details and actions below (the same row the
// list view shows, narrowed to that card); the arrows move between upgrades. List shows every upgrade as before.
function sheetSel(d, R, L, i) {
  const RC = rowCols(d, R, L, i),
    ok = t => t === 'cut' || !!(RC[t] && RC[t].p);
  if (S.sheetSel && ok(S.sheetSel)) return S.sheetSel;
  return ['apex', 'mid', 'budget'].find(ok) || 'cut';
}
function sheetHead(d, R, L, i, si, n, sel) {
  const RC = rowCols(d, R, L, i),
    en = d.cards.find(x => x.n === L.cut);
  const slot = (k, lab, name, chip, price) => {
    const c = name && find(name),
      e = k === 'cut' ? en : null; // your card in the printing you chose
    return (
      '<button class="s4' +
      (sel === k ? ' on' : '') +
      (name ? '' : ' empty') +
      '" data-act="sheet-pick" data-v="' +
      k +
      (name ? '" data-n="' + esc(name) + (k !== 'cut' && L.cut ? '" data-cut="' + esc(L.cut) : '') : '') +
      '" aria-pressed="' +
      (sel === k) +
      '"><small>' +
      lab +
      '</small>' +
      (c ? '<img alt="" src="' + artFor(c, e) + '">' : '<span class="noimg"></span>') +
      (c && k !== 'cut' ? cardBadges(cur(), name) : '') +
      '<b>' +
      (c ? nameHtml(c, e, name) : esc(name || 'No pick')) +
      '</b><span class="r">' +
      chip +
      '</span><span class="p">' +
      price +
      '</span></button>'
    );
  };
  const sc = p =>
    p.dScore == null
      ? 'Not measured'
      : Math.abs(p.dScore) < SCORE_MIN
        ? 'Score unchanged'
        : gainTxt(p.dScore);
  return (
    '<div class="row sheethead"><button class="btn shnav" data-act="sheet-go" data-v="' +
    (si - 1) +
    '"' +
    (si ? '' : ' disabled') +
    ' aria-label="Previous upgrade">‹ Prev<span class="xs-hide">ious</span></button><span class="lab" style="flex:1;text-align:center;margin:0">Upgrade ' +
    (si + 1) +
    ' of ' +
    n +
    '</span><button class="btn pri shnav" data-act="sheet-go" data-v="' +
    (si + 1) +
    '"' +
    (si + 1 < n ? '' : ' disabled') +
    ' aria-label="Next upgrade">Next ›</button></div>' +
    '<div class="sheet4">' +
    (L.orig
      ? slot('cut', 'Your card', L.orig, '<span class="chip bad replaced">Replaced</span>', money(find(L.orig))).replace('class="s4', 'class="s4 was')
      : slot('cut', 'Your card', L.cut, 'In the deck', en && pinKey(en) && entryPrice(en) != null ? '$' + entryPrice(en).toFixed(2) : money(find(L.cut)))) +
    ['budget', 'mid', 'apex']
      .map(t => {
        const p = RC[t] && RC[t].p;
        if (p && RC[t].kind === 'applied') return slot(t, TIERS[t].label, p.add, '<span class="chip good">In your deck</span>', money(find(p.add)));
        return slot(t, TIERS[t].label, p ? p.add : '', p ? sc(p) : (RC[t] && RC[t].note) || 'None for this slot', p ? money(find(p.add)) : '');
      })
      .join('') +
    '</div>'
  );
}
// While upgrades load (owner, 24 Dec: "make it say something funny"): a joke that changes every few seconds, picked by the clock
// so a redraw does not restart it. The plain line about what is being checked stays small under it, for progress.
const FUN_LINES = [
  'Asking your commander what they’d like for their birthday…',
  'Telling Storm Crow it didn’t make the cut. Again.',
  'Do you pay the one? Checking anyway…',
  'Untap, upkeep, upgrade…',
  'Shuffling 30,000 cards. No, you may not cut.',
  'Explaining to your worst card that it’s not them, it’s you…',
  'Counting your lands. Then counting them again, sadly…',
  'Holding priority while we think…',
  'Convincing the table this is “like a 7”…',
  'Tutoring for something better…',
  'Reading the card. It explains the card.',
  'Sleeving the good ones, side-eyeing the rest…',
  'Bribing the Rhystic Study player…',
  'Mulliganing these suggestions down to the keepers…',
  'Hiding the price tags from your wallet…',
  'Attacking the player who said “I’m not the threat”…'
];
const FUN_MS = 4000;
function funText() {
  return FUN_LINES[Math.floor(Date.now() / FUN_MS) % FUN_LINES.length];
}
function funLine() {
  if (!funLine.t)
    funLine.t = setInterval(() => {
      const el = document.querySelector('.funny');
      if (el) el.textContent = funText();
      else {
        clearInterval(funLine.t);
        funLine.t = 0;
      }
    }, FUN_MS);
  return '<b class="funny" aria-hidden="true">' + funText() + '</b>';
}
// Upgrade pages (owner, 24 Dec: "upgrades being recommended in scrollable left to right pages ... reduce vertical scrolling"): a
// deck with upgrade settings shows one swap per page, the card going out beside the card coming in with its alternatives in a row
// under them. Swipe or use the arrows; View: List still shows every row. The page you are on (S.upPg) is kept through redraws
// and starts again at the first when the list is sorted or filtered another way.
function upPageAt(d, n) {
  const u = upSetOf(d),
    k = d.id + '|' + (S.upSort || 'impact') + '|' + upT() + '|' + upK() + '|' + (u && u.spend); // another amount puts other upgrades first
  if (!S.upPg || S.upPg.k !== k) S.upPg = {k, i: 0};
  return (S.upPg.i = Math.max(0, Math.min(n - 1, S.upPg.i)));
}
function pageHead(i, n) {
  return (
    '<div class="row sheethead pghead"><button class="btn shnav" data-act="page-go" data-v="-1"' +
    (i ? '' : ' disabled') +
    ' aria-label="Previous upgrade">‹ Prev<span class="xs-hide">ious</span></button><span class="lab" id="pg-at" role="status">' +
    pageAtTxt(i, n) +
    '</span><button class="btn pri shnav" data-act="page-go" data-v="1"' +
    (i + 1 < n ? '' : ' disabled') +
    ' aria-label="Next upgrade">Next ›</button></div>'
  );
}
function pageAtTxt(i, n) {
  return 'Upgrade ' + (i + 1) + ' of ' + n;
}
// the counter and arrows follow the page on screen
function pageMark(i) {
  const st = $('#uppages'),
    at = $('#pg-at');
  if (!st || !at) return;
  const n = st.children.length,
    t = pageAtTxt(i, n);
  if (at.textContent !== t) at.textContent = t;
  pageFit(st, i);
  document.querySelectorAll('.pghead [data-act="page-go"]').forEach(b => (b.disabled = b.dataset.v === '1' ? i + 1 >= n : i <= 0));
}
// after a redraw: back to the same page, with no animation
function pagePlace() {
  const st = $('#uppages');
  if (!st || !S.upPg) return;
  pageFit(st, S.upPg.i);
  st.scrollLeft = S.upPg.i * st.clientWidth;
}
// the strip is as tall as the page on screen, so a short page leaves no empty space under it
function pageFit(st, i) {
  const p = st.children[i];
  if (p && p.offsetHeight) st.style.height = p.offsetHeight + 'px';
}
window.addEventListener('resize', () => requestAnimationFrame(pagePlace));
function pageGo(by) {
  const st = $('#uppages');
  if (!st || !S.upPg) return;
  const i = Math.max(0, Math.min(st.children.length - 1, S.upPg.i + by));
  S.upPg.i = i;
  S.upPg.until = Date.now() + 700; // while it glides there, the pages passed on the way don't count
  pageMark(i);
  st.scrollTo({left: i * st.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
function pageScrolled(st) {
  if (!S.upPg || !st.clientWidth) return;
  const i = Math.round(st.scrollLeft / st.clientWidth);
  if (S.upPg.until > Date.now() && i !== S.upPg.i) return;
  S.upPg.until = 0;
  S.upPg.i = i;
  pageMark(i);
}
document.addEventListener('scroll', ev => ev.target && ev.target.id === 'uppages' && pageScrolled(ev.target), {capture: true, passive: true});
// a section of the Upgrades tab that stays folded until it is wanted, remembered while the app is open
function upFold(id, lab, sum, body) {
  return (
    '<details class="grp dmeta upfold" id="' + id + '"' + ((S.upFolds || {})[id] ? ' open' : '') + '><summary><span class="lab" style="margin:0">' + lab + '</span>' +
    (sum ? '<span class="bsum">' + esc(sum) + '</span>' : '') +
    '</summary><div class="grp">' + body + '</div></details>'
  );
}
const usd = v => '$' + (Number.isInteger(+v) ? +v : (+v).toFixed(2));
// what a swap costs to buy: nothing for a card you own or a basic land; Infinity when its price is not known
function swapCost(p) {
  const c = find(p.add);
  return p.own || isBasic(p.add) || (c && ownSet().has(c._n)) ? 0 : c && c.p != null ? c.p * (p.q || 1) : Infinity;
}
// what the swaps made since the amount was set have cost (d.upSet.paid, written by doSwap), for the cards still in the deck
function spentOf(d) {
  const P = (d.upSet && d.upSet.paid) || {};
  return Object.keys(P).reduce((s, n) => s + (entryOf(d, n) && isFinite(P[n]) ? +P[n] || 0 : 0), 0);
}
// What the money buys: at most one card per upgrade row, at any of its levels, for the most power together within what is left
// (a knapsack over the rows, each cost rounded up to 1/4000 of the money, so the plan can never cost more than it).
// A card or a cut two rows share is used once: the row where it adds more keeps it.
function spendPlanOf(d, R, PV) {
  const spend = upSetOf(d).spend,
    spent = spentOf(d),
    left = Math.max(0, spend - spent),
    U = 4000,
    ban = new Set(),
    rows = PV.map(([L, i]) => {
      const RC = rowCols(d, R, L, i),
        seen = new Set(),
        o = [];
      [['free', L.opts.free]].concat(TIER_KEYS.map(t => [t, RC[t] && RC[t].kind !== 'applied' && RC[t].p])).forEach(([t, p]) => {
        if (!p || p.pc || !(p.dScore > 0) || seen.has(norm(p.add)) || !entryOf(d, p.cut) || (entryOf(d, p.add) && !isBasic(p.add))) return;
        const c = swapCost(p);
        if (c > left + 1e-9) return;
        seen.add(norm(p.add));
        o.push({L, t, p, c, g: p.dScore, w: c > 0 ? Math.min(U, Math.ceil((c / left) * U - 1e-6)) : 0});
      });
      return o;
    }).filter(o => o.length);
  const solve = () => {
    let best = new Float64Array(U + 1);
    const took = rows.map(o => {
      const nx = best.slice(),
        tk = new Int8Array(U + 1).fill(-1);
      o.forEach((x, j) => {
        if (ban.has(x)) return;
        const g = x.g - x.c * 1e-6; // the same power: the cheaper card
        for (let w = x.w; w <= U; w++)
          if (best[w - x.w] + g > nx[w]) {
            nx[w] = best[w - x.w] + g;
            tk[w] = j;
          }
      });
      best = nx;
      return tk;
    });
    const out = [];
    for (let k = rows.length - 1, w = U; k >= 0; k--) {
      const j = took[k][w];
      if (j >= 0) {
        out.push(rows[k][j]);
        w -= rows[k][j].w;
      }
    }
    return out;
  };
  let picks = [];
  for (let n = 0; n < 40; n++) {
    picks = solve();
    const by = new Map();
    let clash = false;
    picks.forEach(x =>
      ['+' + norm(x.p.add), '-' + norm(x.p.cut)].forEach(k => {
        const y = by.get(k);
        if (y && y !== x) {
          ban.add(y.g >= x.g ? x : y);
          clash = true;
        } else by.set(k, x);
      })
    );
    if (!clash) break;
    picks = picks.filter(x => !ban.has(x));
  }
  picks.sort((a, b) => b.g - a.g);
  return {spent, left, picks, cost: picks.reduce((s, x) => s + x.c, 0)};
}
// the power after the plan is worked out just after the page is drawn (it scores the whole deck once)
function spendPlanHtml(d, US, SP) {
  const n = SP.picks.length,
    P0 = powerOf(d, evalFor(d, true)),
    ps = SP.picks.map(x => x.p),
    reach = n && P0.pw != null ? spendReach(d, ps, P0, true) : null,
    after = SP.left - SP.cost;
  if (reach === undefined) {
    clearTimeout(spendPlanHtml.t);
    spendPlanHtml.t = setTimeout(() => {
      if (cur() !== d || S.tab !== 'up') return;
      spendReach(d, ps, P0);
      render();
    }, 60);
  }
  return (
    '<div class="tip good spendplan" id="spend-plan" style="display:block"><b><small>Your ' + usd(US.spend) + ' plan ' + explainBtn('spend') + '</small>' +
    (n
      ? n + ' upgrade' + (n === 1 ? '' : 's') + ' for $' + SP.cost.toFixed(2) + (reach != null && reach > P0.pw ? ': power ' + Math.round(P0.pw) + ' → about ' + Math.round(reach) : '')
      : SP.spent > 0 ? 'Nothing else here fits what is left.' : 'No upgrade here fits ' + usd(US.spend) + '.') + '</b>' +
    '<p class="note" id="spend-left" style="margin:4px 0 0">' +
    (SP.spent > 0 ? '$' + SP.spent.toFixed(2) + ' of ' + usd(US.spend) + ' already spent on swaps. ' : '') +
    '$' + after.toFixed(2) + ' left' + (n ? ' after this' : '') + '.' + (n ? '' : ' A higher amount opens up more.') + '</p>' +
    (n
      ? '<ul class="spendlist">' +
        SP.picks.map(x => '<li><button data-act="card" data-n="' + esc(x.p.add) + '" data-cut="' + esc(x.p.cut) + '"><b>' + esc(x.p.add.split(' // ')[0]) + '</b><small>for ' + esc(x.p.cut.split(' // ')[0]) + '</small><em>' + (x.c ? '$' + x.c.toFixed(2) : swapCost(x.p) === 0 && !isBasic(x.p.add) ? 'Owned' : '$0') + '</em></button></li>').join('') +
        '</ul><div class="row" style="margin-top:8px"><button class="btn pri sm" data-act="spend-apply">Apply ' + (n === 1 ? 'this upgrade' : 'these ' + n + ' upgrades') + '</button></div>'
      : '') +
    '</div>'
  );
}
// an optimized deck has no list to spend on, but an amount set before can still be changed
function setHNone(d) {
  const u = upSetOf(d);
  return u && u.spend != null ? upSetHtml(d, 'up') : '';
}
function upOptsSum(d) {
  return [sortLab(S.upSort || 'impact'), upT(), upK() && KIND_LAB[upK()]].filter(Boolean).join(' · ');
}
// The upgrade filters as one row of drop-downs: view, sort, card type and kind (owner's layout, Build 131).
function filterBar(PT, shown, PK) {
  const sel = (act, lab, opts, v) =>
    '<label class="fsel"><span class="lab">' +
    lab +
    '</span><select data-act="' +
    act +
    '" aria-label="' +
    lab +
    '">' +
    opts.map(([k, t]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') +
    '</select></label>';
  const cT = {},
    cK = {};
  PT.forEach(s => s.forEach(t => (cT[t] = (cT[t] || 0) + 1)));
  PK.forEach(s => s.forEach(k => (cK[k] = (cK[k] || 0) + 1)));
  const ts = TYPE_ORDER.filter(t => cT[t]),
    ks = Object.keys(KIND_LAB).filter(k => cK[k]);
  return (
    '<div class="row fbar">' +
    sel(
      'upview',
      'View',
      [
        ['sheet', 'Pages'],
        ['list', 'List']
      ],
      S.upView || 'sheet'
    ) +
    sel(
      'upsort',
      'Sort',
      Object.keys(SORT_LAB).map(k => [k, sortLab(k)]),
      S.upSort || 'impact'
    ) +
    (ts.length >= 2 || upT()
      ? sel('uptype', 'Card type', [['', 'All · ' + PT.length]].concat(ts.map(t => [t, t + ' · ' + cT[t]])), upT() || '')
      : '') +
    (ks.length >= 2 || upK()
      ? sel('upkind', 'Kind', [['', 'All']].concat(ks.map(k => [k, KIND_LAB[k] + ' · ' + cK[k]])), upK() || '')
      : '') +
    '</div>' +
    (upT() && !shown ? '<p class="note" style="margin:0">No ' + esc(upT().toLowerCase()) + ' suggestions right now.</p>' : '')
  );
}
function slotTypes(names) {
  const s = new Set();
  names.forEach(n => {
    const c = n && find(n);
    if (c) s.add(mainType(c));
  });
  return s;
}
function typeBar(sets, shown) {
  const cnt = {};
  sets.forEach(s => s.forEach(t => (cnt[t] = (cnt[t] || 0) + 1)));
  const ts = TYPE_ORDER.filter(t => cnt[t]);
  if (ts.length < 2 && !upT()) return '';
  const b = (v, l) =>
    '<button class="btn sm' +
    ((upT() || '') === v ? ' pri' : '') +
    '" data-act="uptype" data-v="' +
    v +
    '" aria-pressed="' +
    ((upT() || '') === v) +
    '">' +
    l +
    '</button>';
  return (
    '<div class="row typebar" role="group" aria-label="Filter by card type"><span class="lab" style="margin:0">Card type</span>' +
    b('', 'All · ' + sets.length) +
    ts.map(t => b(t, t + ' · ' + cnt[t])).join('') +
    '</div>' +
    (upT() && !shown ? '<p class="note" style="margin:0">No ' + esc(upT().toLowerCase()) + ' suggestions right now.</p>' : '')
  );
}
// The slots Add all would fill: best picks first (your picks, cards you own, spells, lands, basics), only as many as there is room for.
function planFill(d) {
  let room = planNeed(d) - d.cards.reduce((a, e) => a + e.q, 0);
  const rk = x => (x.seed ? 0 : x.own ? 1 : x.basic ? 4 : x.land ? 3 : 2);
  return (d.plan || [])
    .slice()
    .sort((a, b) => rk(a) - rk(b) || a.id - b.id)
    .filter(x => {
      if (room <= 0 || x.q > room) return false;
      room -= x.q;
      return true;
    });
}
function planCost(d, t) {
  let s = 0;
  planFill(d).forEach(x => {
    if (x.own || x.basic) return;
    const c = find(planPick(x, t));
    s += ((c && c.p) || 0) * x.q;
  });
  return s;
}
// A card that reaches the deck by any route (the Add a card box, a card's own Add to deck button, the Library) fills the plan
// slot that suggested it, so the slot is not counted twice. Basic lands are left to their own box.
function planSlotFor(d, n) {
  const k = keyOf(n);
  return (d.plan || []).find(x => !x.basic && [x.a, x.m, x.b].some(y => y && keyOf(y) === k));
}
// Regenerate a generated build around the cards already in the deck: they all stay, and the open slots are designed again
// for them (the same generator, with your cards as fixed picks). Cards you added yourself shape the rest of the plan.
async function regenPlan(d) {
  const seeds = d.cards
      .filter(e => !isBasic(e.n))
      .map(e => find(e.n))
      .filter(Boolean),
    have = new Map(d.cards.map(e => [keyOf(e.n), e.q]));
  const tmp = deckCopy(d);
  await genRun(tmp, seeds, S.gen.own ? ownSet(d) : null, ownSet(d), null);
  let P = tmp.plan
    .filter(x => !have.has(keyOf(x.a)) || x.basic)
    .map(x => (x.basic && have.get(keyOf(x.a)) ? Object.assign({}, x, {q: x.q - have.get(keyOf(x.a))}) : x))
    .filter(x => x.q > 0);
  // never more than the open slots: basics give way first, then the lowest-ranked picks
  let over = P.reduce((a, x) => a + x.q, 0) - Math.max(0, planNeed(d) - d.cards.reduce((a, e) => a + e.q, 0));
  for (const x of P.filter(y => y.basic)) {
    if (over <= 0) break;
    const k = Math.min(over, x.q);
    x.q -= k;
    over -= k;
  }
  P = P.filter(x => x.q > 0);
  while (over > 0 && P.length) {
    const i = P.map(x => (x.basic ? -1 : x.own ? 0 : x.land ? 1 : 2)).lastIndexOf(2);
    const j = i >= 0 ? i : P.length - 1;
    over -= P[j].q;
    P.splice(j, 1);
  }
  // Your cards are the starting point (the lowest tier): they stay, the open slots are filled with each slot's cheapest pick,
  // and from then on every suggestion is an upgrade from where the deck is. Undo puts the cards and the old plan back.
  d.regenUndo = {
    cards: JSON.parse(JSON.stringify(d.cards)),
    plan: d.plan ? JSON.parse(JSON.stringify(d.plan)) : null,
    recP: d.recP || {}
  };
  d.cards.forEach(e => {
    if (!isBasic(e.n)) e.step = 0;
  });
  let n = 0;
  P.forEach(x => {
    const pick = x.basic ? x.a : x.b || x.m || x.a,
      c = find(pick);
    addCard(d, pick, x.q);
    n += x.q;
    const en = d.cards.find(y => y.n === (c ? c.n : pick));
    if (en && !x.basic) en.step = x.b || x.m ? 1 : 0;
  });
  delete d.plan;
  delete d.planPrev;
  d.recP = {};
  S.planShow = 0;
  S.pathShow = 0;
  return n;
}
function planHtml(d) {
  const side = (kind, n, q) => {
    const c = find(n);
    return (
      '<button class="sw in" data-act="card" data-n="' +
      esc(n) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c, {pid: c.id}) + '">' : '<span></span>') +
      cardBadges(d, n) +
      '<span><small>Add</small>' +
      (q > 1 ? q + '× ' : '') +
      esc(n) +
      printTag(c) +
      '</span><em>' +
      money(c) +
      '</em></button>'
    );
  };
  const P = d.plan,
    total = P.reduce((s, x) => s + x.q, 0),
    done = d.cards.reduce((s, x) => s + x.q, 0),
    need = planNeed(d),
    room = Math.max(0, need - done),
    extra = Math.max(0, total - room),
    nOwn = P.filter(x => x.own).length,
    est = DBINFO.source === 'starter' ? '~' : '';
  const rank = x => (x.seed ? 0 : x.own ? 1 : x.land ? 3 : 2),
    basics = P.filter(x => x.basic),
    slots = P.filter(x => !x.basic).sort((a, b) => rank(a) - rank(b) || a.id - b.id),
    show = S.planShow || 16;
  const short = Math.max(0, need - done - total),
    must = d.typesMust || d.keysMust,
    vis = slots.filter(x => !upT() || slotTypes([x.a, x.m, x.b]).has(upT()));
  const opt = (x, key, t, n) =>
    '<div class="opt"><span class="chip gold">' +
    TIERS[t].label +
    '</span>' +
    side('in', n, x.q) +
    '<div class="row">' +
    altBtn('plan|' + x.id + '|' + key) +
    lackBtn(d, n) +
    '<button class="btn pri sm" data-act="plan-add" data-v="' +
    x.id +
    '|' +
    key +
    '" style="margin-left:auto">Add to deck</button></div></div>';
  const one = (x, label, cls) =>
    '<div class="opt"><span class="chip ' +
    cls +
    '">' +
    label +
    '</span>' +
    side('in', x.a, x.q) +
    '<div class="row">' +
    (x.own && !x.basic
      ? '<button class="btn sm" data-act="lib-not-own" data-n="' + esc(x.a) + '">Add to buy list</button>'
      : '') +
    (!x.basic ? altBtn('plan|' + x.id + '|a') : '') +
    (!x.own && !x.basic ? lackBtn(d, x.a) : '') +
    '<button class="btn pri sm" data-act="plan-add" data-v="' +
    x.id +
    '|a" style="margin-left:auto">Add to deck</button></div></div><div></div><div></div>';
  return (
    '<div class="tip good"><b><small>Build in progress</small>' +
    done +
    ' of ' +
    need +
    ' cards in the deck</b>' +
    (extra
      ? '<p class="note" style="margin:4px 0 0">' +
        room +
        ' slot' +
        (room === 1 ? '' : 's') +
        ' left and ' +
        total +
        ' suggested cards: you added ' +
        extra +
        ' card' +
        (extra === 1 ? '' : 's') +
        ' of your own, so pick the ones you want. Add all fills only the open slots, best picks first.</p>'
      : '') +
    '<ul><li class="pro"><i>+</i>This deck was designed as its strongest version first. Each expensive card also has a Mid and a Budget stand-in that does the same job.</li><li class="pro"><i>+</i>Nothing is in the decklist until you add it. Add cards one at a time, or finish the whole deck at one tier below.</li></ul></div>' +
    '<div class="tiers">' +
    TIER_KEYS.map(
      t =>
        '<div class="tierbox"><b>' +
        TIERS[t].label +
        '</b><span>Finish the deck</span><span>' +
        est +
        '$' +
        planCost(d, t).toFixed(0) +
        '</span><button class="btn sm" data-act="plan-all" data-v="' +
        t +
        '">Add all</button><em>' +
        (t === 'apex' ? 'the strongest build' : t === 'mid' ? 'nothing over $12' : 'nothing over $3') +
        (nOwn ? ', plus cards you own' : '') +
        '</em></div>'
    ).join('') +
    '</div>' +
    (nOwn
      ? '<div class="row"><button class="btn sm" data-act="plan-all" data-v="own">Add the ' +
        nOwn +
        ' card' +
        (nOwn === 1 ? '' : 's') +
        ' you already own</button></div>'
      : '') +
    (short
      ? '<div class="gate"><b>' +
        short +
        ' slot' +
        (short === 1 ? '' : 's') +
        ' could not be filled</b>' +
        (must
          ? 'Your filter rules leave too few cards to choose from. Switch a filter back to Preferred, or add cards yourself.'
          : 'There were not enough suitable cards. You can add cards yourself.') +
        '</div>'
      : '') +
    '<div class="grp"><span class="lab">Cards to add · ' +
    slots.length +
    ' slots</span>' +
    typeBar(
      slots.map(x => slotTypes([x.a, x.m, x.b])),
      vis.length
    ) +
    '<div class="paths plan">' +
    vis
      .slice(0, show)
      .map(x => {
        const c = find(x.a);
        return (
          '<div class="path">' +
          (x.basic
            ? one(x, 'Basic land', '')
            : x.seed
              ? one(x, x.own ? 'Your pick · you own this' : 'Your pick', 'good')
              : x.own
                ? one(x, 'Free · you own this', 'good')
                : !x.b && !x.m
                  ? one(
                      x,
                      tierOfPrice(c) === 'budget'
                        ? 'Best pick at every tier'
                        : TIERS[tierOfPrice(c)].label + ' · no cheaper stand-in found',
                      'gold'
                    )
                  : (x.b
                      ? opt(x, 'b', 'budget', x.b)
                      : '<div class="opt none"><span class="chip">Budget</span><p>No stand-in under $3</p></div>') +
                    (x.m
                      ? opt(x, 'm', 'mid', x.m)
                      : tierOfPrice(c) === 'mid'
                        ? opt(x, 'a', 'mid', x.a)
                        : '<div class="opt none"><span class="chip">Mid</span><p>Same as Budget</p></div>') +
                    (tierOfPrice(c) === 'apex'
                      ? opt(x, 'a', 'apex', x.a)
                      : '<div class="opt none"><span class="chip">Apex</span><p>Same as Mid</p></div>')) +
          '</div>'
        );
      })
      .join('') +
    '</div>' +
    (vis.length > show
      ? '<div class="row"><button class="btn" data-act="plan-more">Show ' +
        Math.min(24, vis.length - show) +
        ' more</button></div>'
      : '') +
    '</div>' +
    basicsBox(
      basics.map(x => ({n: x.a, q: x.q})),
      'plan-basics',
      'Add all basic lands',
      ''
    )
  );
}
// The deck is being built toward its Apex version. The best card found for a slot is that slot's Apex card, whatever it
// costs: when no stronger card exists above a pick, that pick stands for every tier above it.
// A weak upgrade is shown as an option but does not count: the slot's card for a tier is the best substantial pick.
// Each tier's package uses, for every slot, the Apex card when it already costs less than that tier's limit, otherwise the
// tier's own cheaper card (tierPick in engine.js). A card you own costs nothing.
// The best-under-$X package is a second full search, so it is worked out when you ask for it (it is then kept for this deck).
// The pick shown for a tier: its own pick; else the Apex card when it already costs under the tier's price; else, for a higher
// tier, the best cheaper pick (no stronger card was found, so it is the best at every tier above it).
// The upgrade table's three slots for one row. The best card is always in the Apex slot. A cheaper slot whose pick would just
// repeat a card already shown above it gets the next worthwhile card instead: one doing the same job, under that slot's
// price, raising the deck score by at least half as much as the best card (the alternatives rule). Only when there is none
// does the slot repeat the card, marked as the best at that price too.
const ROWC = {k: null, m: new Map()};
function rowCols(d, R, L, i) {
  if (ROWC.k !== R) {
    ROWC.k = R;
    ROWC.m = new Map();
  }
  if (ROWC.m.has(i)) return ROWC.m.get(i);
  // The score check ranks every slot (engine scoreCheck): Apex is the card that raises the deck score most, Mid and Budget the
  // best of the rest under $12 and $3, and each card appears once. Before the check finishes the engine's picks are shown.
  const O = L.opts,
    out = {},
    shown = new Set();
  // strongest first (tierCols): Apex the best card on the row, Mid and Budget the best of the rest at their price, each card once,
  // so a cheaper column never scores above a dearer one (owner, 24 Oct)
  const cols = tierCols(O, p => (d.format === 'commander' && hasCard(d, p.add)) || (typeof upMaxOk === 'function' && !upMaxOk(d, find(p.add))));
  for (const t of ['apex', 'mid', 'budget']) {
    const p = cols[t];
    if (p) {
      const src = p === O.apex ? 'apex' : p === O.mid ? 'mid' : 'budget';
      out[t] = {p, src, kind: src === t ? 'own' : 'moved'};
      shown.add(norm(p.add));
    } else
      out[t] = {
        p: null,
        note: (() => {
          // a stronger card above already costs under this price: it is this tier's pick too (Apply all uses it)
          const up = ['apex', 'mid'].find(u => u !== t && out[u] && out[u].p && tierFits(out[u].p, t));
          return up
            ? 'The ' +
                TIERS[up].label +
                ' card already costs under $' +
                TIERS[t].cap +
                ', so it is the ' +
                TIERS[t].label +
                ' pick too.'
            : (L.none && L.none[t]) ||
                (O.apex
                  ? 'No card under $' + TIERS[t].cap + ' that does this job raises the deck score after the cards above it.'
                  : '');
        })()
      };
  }
  // A row you already upgraded on (owner, 8 Nov): the tier you used shows the card you put in, marked as in your deck; the tiers
  // below it are passed; the ones above still offer to replace it.
  if (L.applied) {
    const at = ['budget', 'mid', 'apex'].indexOf(L.applied.t);
    ['budget', 'mid', 'apex'].forEach((t, k) => {
      if (k === at) out[t] = {p: L.applied.opt, src: t, kind: 'applied'};
      else if (k < at) out[t] = {p: null, note: 'You upgraded past ' + TIERS[t].label + ' on this slot.'};
    });
    shown.add(norm(L.applied.n));
  }
  out.shown = shown;
  ROWC.m.set(i, out);
  return out;
}
// The price level whose card each upgrade shows in full (the player's last tap, kept while the app is open); Apex until they choose.
const upLv = () => (TIER_KEYS.includes(S.upLv) ? S.upLv : 'apex');
// The level a row opens on: the player's tap, else the level the spend plan buys on this row, else Apex
function rowLv(d, L) {
  const P = !TIER_KEYS.includes(S.upLv) && S.spendPlan && S.spendPlan.id === d.id && S.spendPlan.picks.find(x => x.cut === L.cut);
  return P && P.t !== 'free' ? P.t : upLv();
}
// The column a level's card sits in on this row: its own, or a dearer level's when that card already costs under its price (the
// stronger card is its pick too, rowCols); its own empty column when the row has nothing at that price.
function lvlShown(RC, t) {
  if (RC[t] && RC[t].p) return t;
  return ['apex', 'mid'].find(u => u !== t && RC[u] && RC[u].p && RC[u].kind !== 'applied' && tierFits(RC[u].p, t)) || t;
}
// Budget, Mid and Apex side by side on an upgrade (owner, 27 Dec: "The app also no longer shows budget and mid options for
// upgrades"): each level's card, its price and what it adds. Tapping one shows that level on every upgrade.
function lvlHtml(d, R, L, i) {
  const RC = rowCols(d, R, L, i),
    on = rowLv(d, L);
  return (
    '<div class="lvls" role="group" aria-label="Upgrade options">' +
    TIER_KEYS.map(t => {
      const col = RC[lvlShown(RC, t)],
        p = col && col.p,
        c = p && find(p.add);
      return (
        '<button class="lvl' + (on === t ? ' on' : '') + (p ? '' : ' empty') + '" data-act="up-lv" data-v="' + t + '" aria-pressed="' + (on === t) + '"><small>' + TIERS[t].label + '</small><b>' +
        (p ? esc(p.add.split(' // ')[0]) : 'No card at this price') + '</b>' +
        (p
          ? '<span>' + (p.own ? 'You own this' : money(c)) +
            (col.kind === 'applied' ? ' · in your deck' : p.dScore != null && p.dScore >= SCORE_MIN ? ' · <i>' + gainTxt(p.dScore) + '</i>' : '') + '</span>'
          : '') +
        '</button>'
      );
    }).join('') +
    '</div>'
  );
}
// Alternatives: cards that raise the deck score but lose to their own price tier's pick (at least half its gain), best three,
// worked out with the ranking in the score check.
function alt3Html(d, R, rowShown, p, i, t) {
  const L = R.paths[i],
    A = ((L && L.alts && L.alts[t]) || []).filter(a => !(d.format === 'commander' && hasCard(d, a.n)));
  if (!p || p.own || !A.length) return '';
  return (
    '<div class="alt3"><small class="lab" style="margin:0">Alternatives</small>' +
    A.map(a => {
      const c = find(a.n);
      return (
        '<div class="a3"><button class="sw in" data-act="card" data-n="' +
        esc(a.n) +
        (L && L.cut ? '" data-cut="' + esc(L.cut) : '') +
        '">' +
        (c ? '<img alt="" src="' + artFor(c, {pid: c.id}) + '">' : '<span></span>') +
        cardBadges(cur(), a.n) +
        '<span>' +
        esc(a.n) +
        (a.theme ? ' <span class="chip gold">' + esc(a.theme) + '</span>' : '') +
        (c && c.gc ? ' <span class="chip gc">GC</span>' : '') +
        '</span><em>' +
        money(c) +
        '</em></button>' +
        '<div class="row">' +
        (a.onTheme
          ? '<span class="chip gold" title="On theme for this deck and nearly as strong as the pick above">On theme alternative</span>'
          : '') +
        (a.most
          ? '<span class="chip gold" title="The card this commander’s players choose here; the pick above raises the deck score more">Popular pick' +
            (a.inc ? ' · in ' + Math.round(a.inc * 100) + '% of decks' : '') +
            '</span>'
          : '') +
        (a.pc ? pcChip(a) : scoreChip(a.dScore)) +
        (a.unpop
          ? '<button class="chip warn" data-act="unpop" data-v="' +
            i +
            '|' +
            t +
            '" data-n="' +
            esc(a.n) +
            '" title="Tap for why">Unpopular pick ⓘ</button>'
          : '') +
        '<button class="btn sm" data-act="swap-a3" data-v="' +
        i +
        '|' +
        t +
        '" data-n="' +
        esc(a.n) +
        '" style="margin-left:auto">Swap</button></div></div>'
      );
    }).join('') +
    '</div>'
  );
}
function capBox(d, t) {
  const cap = TIERS[t].cap;
  if (!(S.capOpen && S.capOpen[d.id + t]))
    return (
      '<div class="capbox cb0" style="margin-top:8px;border-top:1px solid var(--line,#8884);padding-top:8px"><button class="btn sm" data-act="cap-show" data-v="' +
      t +
      '" title="Best deck with every card under $' +
      cap +
      '">Best deck under $' +
      cap +
      '</button></div>'
    );
  const L = capList(d, t);
  if (!L.length)
    return '<p class="note" style="margin:6px 0 0">Best deck with every new card under $' + cap + ': no worthwhile swaps.</p>';
  const cost = L.reduce((s, p) => {
    const a = find(p.add),
      c = find(p.cut);
    return s + ((p.own ? 0 : (a && a.p) || 0) - ((c && c.p) || 0)) * p.q;
  }, 0);
  return (
    '<div class="capbox" style="margin-top:8px;border-top:1px solid var(--line,#8884);padding-top:8px"><b style="font-size:.9em">Or: best deck with every new card under $' +
    cap +
    '</b><span>' +
    L.length +
    ' swap' +
    (L.length === 1 ? '' : 's') +
    ' · ' +
    (cost >= 0 ? '+' : '−') +
    '$' +
    Math.abs(cost).toFixed(0) +
    '</span>' +
    '<button class="btn sm" data-act="swap-cap" data-v="' +
    t +
    '">Apply all</button><em>the strongest upgrades using only cards under $' +
    cap +
    ' each; they need not match the Apex card’s job</em>' +
    '<details><summary>See the ' +
    L.length +
    ' swap' +
    (L.length === 1 ? '' : 's') +
    '</summary><ul style="margin:4px 0 0;padding-left:18px">' +
    L.map(
      p =>
        '<li>' +
        esc(p.cut) +
        ' → <b>' +
        esc(p.add) +
        '</b>' +
        (p.own ? ' (you own it)' : ' ($' + ((find(p.add) || {}).p || 0).toFixed(2) + ')') +
        (p.why && p.why[0] ? ' · ' + esc(p.why[0]) : '') +
        '</li>'
    ).join('') +
    '</ul></details></div>'
  );
}
// A tier's swaps: how many, what the new cards cost to buy (cards you own are free; the cards taken out are not subtracted,
// owner 24 Oct: "−$3" for eleven new cards made no sense), and which cards (to tell when two tiers make the same swaps).
function tierSum(d, R, t) {
  let n = 0,
    cost = 0;
  const keys = [];
  R.paths.forEach(L => {
    const p = tierPick(L, t);
    if (!p || !entryOf(d, p.cut)) return;
    n += p.q;
    const a = find(p.add);
    cost += (p.own ? 0 : (a && a.p) || 0) * p.q;
    keys.push(p.cut + '>' + p.add);
  });
  return {n, cost, keys: keys.join('|')};
}
// How big a step a pick is over the card it replaces, from the app's upgrade score. Words rather than percentages: a weak
// current card scores near zero, so a percentage would mislead.
// The size of an upgrade is what it does to the deck score (scoreCheck), measured on the whole deck; a swap that would not
// raise the score is never shown. Before the deck can be scored (fewer than 90 cards) no size is claimed.
// Players' choice (Build 143): many of this commander's players run the card, and the deck score sees the swap as about even.
function pcChip(p) {
  const inc = p.pcInc != null ? p.pcInc : p.inc;
  return (
    '<span class="chip gold" title="' +
    Math.round((inc || 0) * 100) +
    '% of this commander’s decks run this card. ' +
    (p.dScore != null && p.dScore >= SCORE_MIN
      ? 'The deck score rates it below the cards above it'
      : 'The deck score sees this swap as about even (' +
        (p.dScore > 0 ? '+' : '') +
        (p.dScore || 0).toFixed(2) +
        ', within the practice games’ margin)') +
    ', so it is listed on the players’ word.">Players’ choice · in ' +
    Math.round((inc || 0) * 100) +
    '% of decks</span>' +
    (p.dScore != null && p.dScore >= SCORE_MIN
      ? scoreChip(p.dScore)
      : '<span class="chip" title="Change to the deck score if you make this swap: about even, within the practice games’ margin">Score about even</span>')
  );
}
// Swap gains in power, not raw score points (owner, 1 Nov): the same mapping as the power bar (power = score as a share of this
// deck's Apex build), so the swaps visibly add up to the next build. Falls back to score before the Apex build is scored.
function gainTxt(v) {
  // gains are already in power on the strength scale
  if (typeof strengthOn === 'function' && strengthOn(cur())) {
    const a = Math.abs(v);
    return (v >= 0 ? '+' : '−') + (a >= 10 ? Math.round(a) : a.toFixed(1)) + ' power';
  }
  const d = cur(),
    T = d && (apexFor(d) || {}).tot,
    p = T && T.apex > 0 ? (100 * v) / T.apex : null,
    a = Math.abs(p != null ? p : v);
  return (v >= 0 ? '+' : '−') + (a >= 10 ? Math.round(a) : a.toFixed(1)) + (p != null ? ' power' : ' score');
}
// A fix's chip: its change in deck power, or, for a land or mana fix measured in practice games while card strength is on, what
// it was measured on (its deck-score change is not on the power scale)
function fixChip(p) {
  return p && p.mana
    ? '<span class="chip good" title="Measured with fresh practice games: fewer games short of lands or stuck without a color">Better mana · tested in practice games</span>'
    : scoreChip(p && p.dScore);
}
function scoreChip(v) {
  return v == null
    ? ''
    : v >= 0 && v < SCORE_MIN
      ? '<span class="chip" title="This swap keeps the deck score the same; it can still suit your plan or budget better">Score unchanged</span>'
      : '<span class="chip ' +
        (v > 0 ? 'good' : 'warn') +
        '" title="Change to the deck’s power if you make this swap">' +
        (v >= 2 ? 'Major upgrade · ' : v >= 1 ? 'Strong upgrade · ' : v > 0 ? 'Small upgrade · ' : '') +
        gainTxt(v) +
        '</span>';
}
function upChip(L, t) {
  const p = L.opts[t],
    d = cur();
  if (p && d && typeof strengthOn === 'function' && strengthOn(d)) return strChip(powGain(d, p.cut, p.add, p.q));
  return p ? scoreChip(p.dScore) : '';
}
// The one measure a swap is shown with (UP.oneM, owner, 22 Nov: "If a card tells me it's an upgrade, it should be an upgrade
// to everything"): its change to the power bar (engine barGainFn, the deck scored with the swap against the deck's reference
// builds), measured once per deck state; card strength alone with UP.oneM 0. Null when strength is off.
function upGainFn(d) {
  if (!d || typeof strengthOn !== 'function' || !strengthOn(d)) return null;
  if (UP.oneM && typeof barGainFn === 'function') {
    const e = evalFor(d);
    if (e && e.str) return barGainFn(d, null, e);
  }
  return strGainFn(d);
}
function powGain(d, cut, add, q) {
  const G = upGainFn(d);
  return G ? G(cut, add, q || 1) : null;
}
// a swap's change in deck power on the strength scale (engine/strength.js)
function strChip(v) {
  if (v == null) return '';
  const a = Math.abs(v),
    txt = (v >= 0 ? '+' : '−') + (a >= 10 ? Math.round(a) : a.toFixed(1)) + ' power';
  return a < 0.05
    ? '<span class="chip" title="This swap keeps the deck’s power the same; it can still suit your plan or budget better">Power unchanged</span>'
    : '<span class="chip ' + (v > 0 ? 'good' : 'warn') + '" title="' + (UP.oneM ? 'Change to the deck’s power (the power bar) if you make this swap' : 'Change to the deck’s power if you make this swap (card strength)') + '">' + (v >= 1.5 ? 'Major upgrade · ' : v >= 0.75 ? 'Strong upgrade · ' : v > 0 ? 'Small upgrade · ' : '') + txt + '</span>';
}
// What applying a whole tier does to the deck's jobs and curve (from the engine's package check).
function packLine(R, t, n) {
  const k = R.pack && R.pack[t];
  if (!k || !n) return '';
  const lab = {ramp: 'Ramp', draw: 'Draw', removal: 'Removal', wipe: 'Wipes'};
  const ch = Object.keys(lab)
    .filter(j => k.jobs[j][0] !== k.jobs[j][1])
    .map(j => lab[j] + ' ' + k.jobs[j][0] + '→' + k.jobs[j][1]);
  return (
    '<em>' +
    (ch.length ? ch.join(' · ') : 'Ramp, draw and removal unchanged') +
    ' · avg cost ' +
    k.avg[0].toFixed(2) +
    '→' +
    k.avg[1].toFixed(2) +
    (k.removed ? ' · ' + k.removed + ' swap' + (k.removed === 1 ? '' : 's') + ' dropped by the package check' : '') +
    '</em>'
  );
}
// Basic lands are shown together in one box, by color: every player has them, so they are never priced or put on a buy list.
function basicsBox(rows, act, btn, note) {
  if (!rows.length) return '';
  const by = new Map();
  rows.forEach(r => by.set(r.n, (by.get(r.n) || 0) + r.q));
  const col = n => Object.keys(COLOR_BASIC).find(k => COLOR_BASIC[k] === n) || 'C',
    order = 'WUBRGC',
    L = [...by.entries()].sort((a, b) => order.indexOf(col(a[0])) - order.indexOf(col(b[0]))),
    tot = L.reduce((s, x) => s + x[1], 0);
  return (
    '<div class="grp"><span class="lab">Basic lands · ' +
    tot +
    '</span><div class="buygrp"><div class="row">' +
    L.map(
      ([n, q]) => '<span class="chip"><i class="pip p' + col(n) + '">' + col(n) + '</i> ' + q + ' × ' + esc(n) + '</span>'
    ).join('') +
    '<button class="btn pri sm" data-act="' +
    act +
    '" style="margin-left:auto">' +
    btn +
    '</button></div>' +
    (note
      ? '<p class="note" style="margin:6px 0 0">' + note + '</p>'
      : '<p class="note" style="margin:6px 0 0">Basic lands are treated as cards you already have. They are not priced and never appear on the buy list.</p>') +
    '</div></div>'
  );
}
// See alternatives: when you don't have a recommended card, cards close enough to fill its slot. Same job, same price band
// (Budget under $3, Mid under $12, Apex otherwise and at most twice the pick's price), strongest for this deck first (altsFor).
function altSrc(d, v) {
  const [k, a, b] = String(v || '').split('|');
  if (k === 'plan') {
    const x = (d.plan || []).find(y => y.id === +a),
      n = x && (b === 'b' ? x.b : b === 'm' ? x.m : x.a);
    return n ? {kind: 'plan', x, key: b, n, q: x.q} : null;
  }
  if (k === 'up') {
    const L = recsFor(d).paths[+a],
      p = L && L.opts[b];
    return p ? {kind: 'up', t: b, n: p.add, q: p.q, cut: p.cut, dScore: p.dScore} : null;
  }
  return null;
}
// Highest score: the card that raises the deck score most for this slot, of the cards measured, shown under the tier picks
// (popular picks still lead). Shown when it is not already one of the picks and beats the Apex pick by a real margin.
function topHtml(d, R, L, i) {
  return '<div class="topslot" data-i="' + i + '">' + topInner(d, R, L, i) + '</div>';
} // always one block, so every row keeps the same rows and lines up
function topInner(d, R, L, i) {
  if (R.pool && !R.poolDone && R.pool.rows.some(x => x.L === L))
    return '<p class="note think" style="margin:0">Thinking… searching every card for a higher score</p>'; // results wait until the search is done (owner)
  const tp = L.top;
  if (!tp || tp.dScore < SCORE_MIN || hasCard(d, tp.n)) return '';
  const cols = rowCols(d, R, L, i),
    picks = TIER_KEYS.map(t => cols[t] && cols[t].p).filter(Boolean),
    same = picks.find(p => keyOf(p.add) === keyOf(tp.n)),
    ap = cols.apex && cols.apex.p;
  if (same)
    return (
      '<p class="note" style="margin:0"><span class="chip good">Highest score</span> ' +
      esc(tp.n) +
      ' (shown above) raises the deck score the most of the cards measured for this slot.</p>'
    );
  if (ap && ap.dScore != null && tp.dScore < ap.dScore + 0.1) return '';
  return (
    '<div class="opt top"><span class="chip good">Highest score</span><button class="sw in" data-act="card" data-n="' +
    esc(tp.n) +
    '">' +
    (find(tp.n) ? '<img alt="" src="' + artFor(find(tp.n), {pid: find(tp.n).id}) + '">' : '<span></span>') +
    cardBadges(cur(), tp.n) +
    '<span><small>Add</small>' +
    esc(tp.n) +
    printTag(find(tp.n)) +
    '</span><em>' +
    money(find(tp.n)) +
    '</em></button>' +
    '<div class="row">' +
    scoreChip(tp.dScore) +
    (tp.inc < UP.unpop ? '<span class="chip warn" title="Few players of this commander run it">Few players run it</span>' : '') +
    '</div><div class="row">' +
    upBuyBtn(d, tp.n) +
    '<button class="btn pri sm" data-act="swap-top" data-v="' +
    i +
    '" data-n="' +
    esc(tp.n) +
    '" style="margin-left:auto">Swap</button></div></div>'
  );
}
function altBtn(v) {
  return '<button class="btn sm" data-act="alts" data-v="' + v + '">See alternatives</button>';
}
// Alternatives are never worse than the card now in the slot: each must raise the deck score, and by at least half of what the
// suggested card does, so it is almost as good. Cards from the commander's set and on-theme cards come first.
function altList(d, s) {
  if (s.kind === 'plan') {
    const P = d.plan || [],
      deck = d.cards.map(e => ({n: e.n, q: e.q})).concat(P.map(y => ({n: y.a, q: y.q})));
    return altsFor(d, s.n, {deck, skip: P.flatMap(y => [y.a, y.m, y.b]).filter(Boolean)});
  }
  const R = recsFor(d),
    G = R.str && typeof strGainFn === 'function' ? upGainFn(d) : null,
    // card strength: candidates ranked by strength at the pick's tier, each measured on the power scale as the pick is
    val = G ? c => 50 * strValue(c, d, s.t === 'mid' || s.t === 'budget') : R.valOf, // on altsFor's scale (its type and job bonuses)
    skip = R.paths.flatMap(L => Object.values(L.opts).map(o => o.add)),
    L0 = altsFor(d, s.n, {cut: s.cut, val, skip, n: 14, all: !!G}),
    // either job (owner, 9 Nov): cards doing the job of the suggested card, or of the card going out, in the pick's price band
    pc = find(s.n),
    L1 = s.cut && find(s.cut) && !tags(find(s.cut)).land === !tags(pc || {}).land ? altsFor(d, s.cut, {cut: s.cut, val, skip: skip.concat([s.n]), n: 14, all: !!G, band: priceBand(pc && pc.p), refP: pc && pc.p}) : [],
    L = L0.concat(L1.filter(a => !L0.some(b => b.n === a.n)).map(a => Object.assign(a, {forCut: true})));
  if (G) {
    // the strength list's own alternatives for the slot (strengthPaths: the next strongest cards that fit it), which the job
    // search above can miss once card values also weigh this commander's play rate (the 50/50 blend, 21 Nov)
    const row = R.paths.find(x => x.cut === s.cut);
    ((row && row.alts && row.alts[s.t]) || []).forEach(a => {
      if (!L.some(b => b.n === a.n) && priceBand(a.p) === priceBand(pc && pc.p)) L.push({n: a.n, p: a.p}); // same price band as the pick
    });
    // as good as half the pick by the measure its tier picks with (Apex: power; Mid and Budget: the casual rating with this
    // commander's play rate), and never worse than the card in the slot (it adds power)
    const cas = s.t === 'mid' || s.t === 'budget',
      cv = n => strValue(find(n), d, true),
      tg = n => (cas ? cv(n) - cv(s.cut) : G(s.cut, n, s.q)),
      need = Math.max(cas ? 1e-4 : SCORE_MIN, 0.5 * tg(s.n)),
      cutC = find(s.cut),
      JA = analyze(d);
    return L.filter(a => !(d.format === 'commander' && hasCard(d, a.n)))
      .map(a => Object.assign(a, {dScore: G(s.cut, a.n, s.q), str: true}))
      .filter(a => a.dScore >= SCORE_MIN && tg(a.n) >= need && planSwapOk(cutC, find(a.n), d) && !cutLosesJob(cutC, find(a.n), JA))
      .sort((a, b) => !!b.theme - !!a.theme || b.dScore - a.dScore) // on-theme cards first, as always
      .slice(0, 6);
  }
  if (!R.dOf) return L.slice(0, 6);
  const need = Math.max(SCORE_MIN, s.dScore != null ? 0.5 * s.dScore : SCORE_MIN);
  return L.filter(a => !(d.format === 'commander' && hasCard(d, a.n)))
    .map(a => Object.assign(a, {dScore: R.dOf(s.cut, a.n, s.q)}))
    .filter(a => a.dScore != null && a.dScore >= need)
    .slice(0, 6);
}
function openAlts(v) {
  const d = cur(),
    s = d && altSrc(d, v);
  if (!s) return;
  S.modalCard = null;
  const c = find(s.n),
    band = tierOfPrice(c),
    job = mainJob(s.n),
    head =
      '<div class="panel" role="dialog" aria-label="Alternatives"><div class="ph"><h2>Alternatives to ' +
      esc(s.n) +
      '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>';
  setModal(head + '<p class="note" style="margin:0">Finding cards that do the same job…</p></div>');
  $('#modal').hidden = false;
  setTimeout(() => {
    if (cur() !== d || $('#modal').hidden) return;
    let L = [];
    try {
      L = altList(d, s);
    } catch (e) {
      console.error(e);
    }
    const tl = s.kind === 'up' ? TIERS[s.t] && TIERS[s.t].label : {a: 'Apex', m: 'Mid', b: 'Budget'}[s.key];
    const rule =
      (job
        ? 'Each one is ' + (JOB_LABEL[job] || job)
        : tags(c || {}).land
          ? 'Each one is a land making the same colors'
          : 'Each one is a ' + mainType(c).toLowerCase() + ' that fits the same part of your plan') +
      (s.cut ? ' (or does the job of ' + esc(s.cut.split(' // ')[0]) + ', the card going out)' : '') +
      ', in the same price band as ' +
      esc(s.n.split(' // ')[0]) +
      ' (' +
      (band === 'budget'
        ? 'Budget: under $3'
        : band === 'mid'
          ? 'Mid: $3 to under $12'
          : 'Apex: $12 or more, and no more than twice its price') +
      ')' +
      (s.cut
        ? ', raises the deck score over ' +
          esc(s.cut.split(' // ')[0]) +
          ' by at least half as much as ' +
          esc(s.n.split(' // ')[0]) +
          ' does'
        : '') +
      '. Cards from your commander’s set and on-theme cards first, then the strongest.';
    const cur0 =
      s.kind === 'up' && s.dScore != null
        ? '<p class="note" style="margin:0 0 8px">Suggested now: <b>' + esc(s.n) + '</b> ' + scoreChip(s.dScore) + '</p>'
        : '';
    setModal(
      head +
      '<p class="note" style="margin:0 0 8px">' +
      rule +
      '</p>' +
      cur0 +
      (L.length
        ? '<div class="alts">' +
          L.map(a => {
            const ac = find(a.n);
            return (
              '<div class="opt alt"><button class="sw in" data-act="card" data-n="' +
              esc(a.n) +
              '">' +
              (ac ? '<img alt="" src="' + artFor(ac, {pid: ac.id}) + '">' : '<span></span>') +
              '<span>' +
              (s.q > 1 ? s.q + '× ' : '') +
              esc(a.n) +
              printTag(ac) +
              '</span><em>' +
              money(ac) +
              '</em></button><div class="row">' +
              scoreChip(a.dScore) +
              (a.theme ? '<span class="chip gold">' + esc(a.theme) + '</span>' : '') +
              ownChip(a.n, d) +
              (ac && ownSet(d).has(ac._n) ? '' : lackBtn(d, a.n)) +
              '<button class="btn pri sm" data-act="alt-use" data-v="' +
              esc(v) +
              '" data-n="' +
              esc(a.n) +
              '" style="margin-left:auto">Make this the ' +
              esc(tl || '') +
              ' pick</button></div></div>'
            );
          }).join('') +
          '</div>'
        : '<p class="note" style="margin:0">No other card in this price band does the same job and is close enough to ' +
          esc(s.n.split(' // ')[0]) +
          (s.cut ? ' while improving on ' + esc(s.cut.split(' // ')[0]) : '') +
          '.</p>') +
      '</div>');
  }, 30);
}
// Choosing an alternative does not add it to the deck: it becomes this slot's suggestion for that tier (held in place like any
// pick you have been shown), and you add it when you are ready, like any other suggestion.
function useAlt(d, v, n) {
  const s = altSrc(d, v),
    c = find(n);
  if (!s || !c) return false;
  if (s.kind === 'plan') {
    const k = s.key === 'b' ? 'b' : s.key === 'm' ? 'm' : 'a';
    s.x[k] = c.n;
    toast(c.n + ' is now the ' + {a: 'Apex', m: 'Mid', b: 'Budget'}[k] + ' pick for this slot.');
    return true;
  }
  if (!d.recP) d.recP = {};
  delete d.recP[norm(s.n)];
  d.recP[norm(c.n)] = {
    t: s.t,
    p: c.p,
    at: new Date().toISOString().slice(0, 10),
    pair: {cut: s.cut, add: c.n, q: s.q, t: s.t},
    chosen: true
  };
  toast(c.n + ' is now the ' + TIERS[s.t].label + ' pick for ' + s.cut + '.');
  return true;
}
// The commander's top EDHREC themes as build aims, with their theme pages loaded (none when the data can't be read).
function edhAimsFor(c) {
  return genHold(() => edhAimsFor0(c));
}
async function edhAimsFor0(c) {
  try {
    await loadEdh(c.n);
    if (EDH.key !== c.n || EDH.state !== 'ok' || !(EDH.tags || []).length) return [];
    const aims = EDH.tags.slice(0, 3).map(t => 'edh:' + t.slug);
    await loadThemes(c.n, aims);
    return aims.filter(a => EDH.tmap[a.slice(4)]);
  } catch (e) {
    return [];
  }
}
// Start a generated deck as a build plan.
// The new deck a generation starts from: commander, partner, mechanics and options, not yet opened or built.
function planDeck(cmdName, extraAims, partner, opts) {
  const c = find(cmdName);
  if (!c) return null;
  const nd = newDeck(
    Object.assign(
      {name: c.n.split(',')[0] + ' (generated)', format: 'commander', tier: 'apex', auto: 'commander', src: 'generated'},
      opts && opts.sets && opts.sets.length ? {sets: opts.sets.slice(), setsMust: !!opts.setsMust} : {}
    ),
    true
  );
  setCommander(nd, c.n);
  {
    const p = partner && find(partner);
    if (p && canPair(c, p)) {
      nd.partner = p.n;
      nd.name = c.n.split(',')[0] + ' & ' + p.n.split(',')[0] + ' (generated)';
      nd.colors = ctxOf(nd).ident.slice();
      ctxOf(nd).cmdThemes.forEach(a => {
        if (nd.aims.length < 3 && !nd.aims.includes(a)) nd.aims.push(a);
      });
    }
  }
  // Apex generation builds around what players build this commander around (EDHREC's top themes, with their theme pages
  // loaded): measured against the strongest real decks (bracket 4–5) it matches them more closely than the detected mechanics.
  if (opts && opts.aims && opts.aims.length) {
    nd.aims = opts.mechChosen ? opts.aims.slice() : opts.aims.slice(0, 3);
    nd.aimAuto = !opts.mechChosen;
    if (opts.mechChosen) nd.aimLocked = true;
  }
  if (opts && opts.win) nd.win = opts.win; // how it wins, and how many of the first plans are main ones (ui/planflow.js)
  if (opts && opts.aimMain > 1) nd.aimMain = opts.aimMain;
  if (opts && opts.goal && opts.goal.c === c.n) nd.goal = JSON.parse(JSON.stringify(opts.goal)); // the goal the player said yes to (engine/cmdgoal.js)
  if (opts && opts.themeFirst) nd.themeFirst = true;
  if (opts && opts.tribe) {
    nd.tribe = opts.tribe;
    nd.aimLocked = true;
  } // Build by theme: the chosen creature type
  if (opts && opts.player) nd.player = opts.player;
  if (opts && opts.budget) nd.budget = Object.assign({}, opts.budget);
  // the graded scale (owner, 12 Dec): a deck is built with the same card values its upgrades and its Apex build use (engine/
  // strength.js strW), so a deck generated at Apex reads at the top of the scale and a Mid deck between Budget and Apex
  if (typeof UPSET_DEF !== 'undefined') nd.upSet = Object.assign({}, UPSET_DEF, opts && opts.upSet);
  (extraAims || []).forEach(a => {
    if (nd.aims.length < 3 && !nd.aims.includes(a)) nd.aims.push(a);
  });
  return nd;
}
// What the Generate window's settings ask for, read in one place so the deck built ahead (storage.js genPrefetch) and the deck the
// button builds are the same deck. genAimsOf: the picked mechanics whose play data could be read, else the plans its players
// build; genOptsOf: startPlan's options; genPrep: the Architect's contract put on the new deck, true when owned cards come first.
async function genAimsOf(g, c) {
  if (!g.mech.length) return edhAimsFor(c);
  await loadEdh(c.n);
  const ed = g.mech.filter(aimSlug);
  if (ed.length) await loadThemes(c.n, ed);
  return g.mech.filter(a => !isEdhAim(a) || (EDH.tmap || {})[a.slice(4)]);
}
function genOptsOf(g, aims) {
  const sets = (g.sets || []).slice();
  return Object.assign(
    {
      fill: g.tier || 'apex',
      themeFirst: !!g.theme && !g.best,
      mechChosen: !!g.mech.length,
      win: g.mech.length ? g.win || '' : '',
      aimMain: g.aimMain || 1,
      goal: g.goal || null,
      player: g.player || '',
      budget: genBudget(!!g.cmdOwned)
    },
    UP.arch ? {contract: archSync(), recipeFrom: g.recipe ? g.recipe.id : '', themeFirst: archThemeLv(g) >= 1, upSet: {theme: archThemeLv(g)}} : {},
    sets.length ? {sets, setsMust: !!g.setsMust} : {},
    aims.length ? {aims} : {}
  );
}
function genPrep(nd, opts) {
  // V4 Deck Architect: the contract travels with the deck; owned cards come first from level 2, only from level 4
  if (!opts.contract) return S.gen.own;
  nd.contract = JSON.parse(JSON.stringify(opts.contract));
  delete nd.contract.ack;
  const co = nd.contract.collection;
  if (co.level === 4 && co.short === 'allow') co.level = 3; // the player allowed the suggested unowned cards
  if (nd.contract.budget.limit === 'total') delete nd.budget; // the contract's budget, applied at every price level
  return co.level >= 2 && libCount() > 0;
}
// Every way of generating builds the whole deck list (owner, 24 Oct: "I don't want to manually add all the cards"). With no price
// level chosen the deck is built like a precon: at Budget (every card under $3), the level nearest a retail precon (Turtle
// Power's precon scores 80 against the best Budget build's 87). A commander with no strategy of its own is built on what its
// players build (EDHREC themes) or, with none, on card strength and jobs alone, like a precon.
function startPlan(cmdName, seeds, extraAims, partner, opts) {
  return genHold(() => startPlan0(cmdName, seeds, extraAims, partner, opts));
}
async function startPlan0(cmdName, seeds, extraAims, partner, opts) {
  opts = Object.assign({}, opts);
  const preconLike = !opts.fill;
  if (preconLike) opts.fill = 'budget';
  const c = find(cmdName),
    nd = planDeck(cmdName, extraAims, partner, opts);
  if (!nd) return null;
  const ownFirst = genPrep(nd, opts);
  if (!nd.aims.length)
    try {
      const ea = await edhAimsFor(c);
      if (ea.length) nd.aims = ea;
    } catch (e) {}
  // V4 Phase 05 (UP.apexSearch): an Apex build tries several strategies and keeps the strongest (ui/apex.js)
  const G =
    typeof apexRun === 'function' && apexWanted(nd)
      ? await apexRun(nd, seeds || [], ownFirst ? ownSet(nd) : null, ownSet(nd), opts.fill)
      : await genRun(nd, seeds || [], ownFirst ? ownSet(nd) : null, ownSet(nd), opts.fill);
  // Build another like this: the cards as built, so a later recipe can tell the player's own changes (contract.js archRecipe),
  // and how close the new deck came to the one it was built from
  let near = '';
  if (nd.contract) {
    nd.recipe = {cards: nd.cards.filter(e => !isBasic(e.n)).map(e => e.n)};
    const src = opts.recipeFrom && (S.profile.decks || []).find(x => x.id === opts.recipeFrom);
    if (src) {
      const cl = archCloseness(src, nd);
      near = ' It shares ' + cl.shared + ' of ' + cl.of + ' cards (' + cl.pct + '%) with ' + (src.name || 'the deck it was built from') + '.';
    }
  }
  if (S.gen && S.gen.recipe) S.gen.recipe = null;
  if (nd.contract) goalKeep(nd); // what the window promised, for "Does it match?" (ui/plansum.js)
  openDraft(nd);
  S.tab = 'up';
  S.planShow = 0;
  {
    const n = G.n,
      want = 100 - 1 - (nd.partner ? 1 : 0),
      short =
        n < want
          ? ' Only ' +
            n +
            ' of ' +
            want +
            ' slots could be filled' +
            ((nd.sets || []).length && nd.setsMust ? ' from the chosen sets' : '') +
            '; the rest stay open.'
          : '';
    // The deck is built straight into the decklist at the chosen price level; the stronger picks stay as its upgrades.
    {
      const k = G.k;
      S.tab = 'list';
      toast(
        'Built ' +
          k +
          ' cards for ' +
          c.n.split(',')[0] +
          ' at ' +
          TIERS[opts.fill].label +
          '.' +
          short +
          (preconLike ? ' No price level was chosen, so it is built like a precon (Budget: every card under $3).' : '') +
          (!nd.aims.length ? ' This commander has no strategy of its own, so the deck is built on card strength and jobs.' : '') +
          (opts.fill === 'apex' ? '' : ' The Upgrades tab shows the steps up.') +
          (nd.archLast ? archNote(nd) : '') +
          (nd.apex && typeof apexNote === 'function' ? apexNote(nd) : '') +
          near +
          (!nd.archLast && nd.budget && nd.budget.total && nd.budget.cost != null
            ? nd.budget.cost <= nd.budget.total
              ? ' It costs $' + nd.budget.cost.toFixed(2) + ' of your $' + (+nd.budget.total).toFixed(2) + ' budget.'
              : ' It could not get under your $' +
                (+nd.budget.total).toFixed(2) +
                ' budget: the cheapest build found costs $' +
                nd.budget.cost.toFixed(2) +
                '.'
            : '')
      );
    }
  }
  return nd;
}
// The total budget for a generated Budget or Mid deck (owner, 7 Dec: Mid keeps it too), or null (no total, or Apex)
function genBudget(cmdOwned) {
  const g = S.gen;
  return (g.tier === 'budget' || g.tier === 'mid') && g.budget > 0 ? {total: +g.budget, cmdOwned: !!cmdOwned} : null;
}
function ownToggle(kind) {
  const n = libCount();
  return (
    '<div class="row"><button class="chk' +
    (S.gen.own && n ? ' on' : '') +
    '" data-act="gen-own" data-v="' +
    kind +
    '"' +
    (n ? '' : ' disabled') +
    ' role="checkbox" aria-checked="' +
    !!(S.gen.own && n) +
    '"><i></i>Generate a deck with cards I already own</button>' +
    (n
      ? '<span class="note">Uses the ' + ownSet(null).size.toLocaleString() + ' owned cards that are in no deck first, then fills the gaps.</span>'
      : '<span class="note">Your collection is empty. Add the cards you own on a deck’s Collection tab.</span>') +
    '</div>'
  );
}
// Commander Brackets: the deck's target bracket, its Game Changers, and anything the bracket leaves out.
function bracketHtml(d, A) {
  const b = A.ctx.bracket,
    gc = A.gc.length,
    mld = A.mld.length,
    turns = A.turns.length;
  const track =
    '<div class="prog" style="grid-template-columns:repeat(5,1fr)" role="img" aria-label="Bracket ' +
    b +
    ' of 5">' +
    Object.keys(BRACKETS)
      .map(
        k =>
          '<span class="' +
          (+k <= b ? 'done' : '') +
          (+k === b ? ' here' : '') +
          '"><i></i>' +
          k +
          ' · ' +
          BRACKETS[k].label +
          '</span>'
      )
      .join('') +
    '</div>';
  let bar, note;
  if (b === 2) {
    bar = '<div class="meter good"><span>Game Changers</span><i><b style="width:0%"></b></i><span>0</span></div>';
    note = 'No Game Changers, so the deck sits in Bracket 2. The first Game Changer you add moves it to Bracket 3.';
  } else if (b === 3) {
    bar =
      '<div class="meter ' +
      (gc >= 3 ? 'warn' : 'good') +
      '"><span>Game Changers</span><i><b style="width:' +
      Math.min(100, (gc / 3) * 100) +
      '%"></b></i><span>' +
      gc +
      ' / 3</span></div>';
    note =
      gc >= 3
        ? 'The deck is at the top of Bracket 3. One more Game Changer moves it to Bracket 4.'
        : 'Room for ' + (3 - gc) + ' more Game Changer' + (3 - gc === 1 ? '' : 's') + ' before the deck moves to Bracket 4.';
  } else {
    bar = '<div class="meter good"><span>Game Changers</span><i><b style="width:100%"></b></i><span>' + gc + '</span></div>';
    note =
      (mld && gc <= 3 ? 'Mass land denial puts the deck in Bracket 4. ' : gc + ' Game Changers put the deck in Bracket 4. ') +
      'There is no limit from here up.';
  }
  const chips = A.gc
    .map(n => '<button class="chip gc" data-act="card" data-n="' + esc(n) + '">' + esc(n) + '</button>')
    .concat(
      A.mld.map(n => '<button class="chip warn" data-act="card" data-n="' + esc(n) + '">Land denial · ' + esc(n) + '</button>'),
      turns
        ? [
            '<span class="chip">' +
              turns +
              ' extra-turn card' +
              (turns === 1 ? '' : 's') +
              (b < 4 && turns > 2 ? ' · Brackets 2 and 3 expect only a few' : '') +
              '</span>'
          ]
        : []
    );
  return (
    '<div class="grp"><span class="lab">Commander bracket · ' +
    b +
    ' · ' +
    BRACKETS[b].label +
    '</span>' +
    track +
    bar +
    (chips.length ? '<div class="row">' + chips.join('') + '</div>' : '') +
    '<p class="note" style="margin:0">' +
    note +
    ' This is a label showing where the deck stands, not a limit: nothing is blocked, and upgrades that would move the deck up a bracket are marked. Brackets 1 and 5 depend on how you intend to play, so the app does not assign them.</p></div>'
  );
}
// Badges on an upgrade's card image (owner, 2 Nov): GC for every Game Changer; a green + when the card helps a health alert
// the deck has now (ramp, card draw, removal, board wipes, lands when it runs short, curve, mana, win routes), named in its tooltip.
// Build 77: the + follows the same rule as the alert's Fix menu, so a card marked + is one that menu could offer: no lands that
// always enter tapped (the Fix menus take those out), lands only when they make a deck colour, and for Win routes also the
// card that completes a winning combo the deck is one card short of.
const HFIX = new Map();
const HROLE = {Ramp: 'ramp', Draw: 'draw', Removal: 'removal', Wipes: 'wipe'};
function cardBadges(d, n) {
  const c = find(n);
  if (!c) return '';
  const t = tags(c),
    ks = HFIX.get(d.id) || new Set(),
    fix = [...ks].filter(k => (HROLE[k] && !t.land && t.roles.has(HROLE[k])) || fixesMore(d, k, c, t));
  return (
    (c.gc ? '<span class="bdg gc" title="Game Changer">GC</span>' : '') +
    (fix.length ? '<span class="bdg fix" title="Helps deck health: ' + esc(fix.join(', ')) + '">+</span>' : '')
  );
}
// Lands: an untapped land making a deck colour, while the deck runs short of lands (as the Lands fix adds). Curve: a cheap
// spell (2 mana or less). Win routes: a finisher, or the missing card of a winning combo (as the Win routes fix adds). Mana:
// an untapped land making two or more of the deck's colours (one in a single-colour deck); when the deck is short of mana
// (manaStarved, as the Mana fix decides), any untapped land making a deck colour.
function fixesMore(d, k, c, t) {
  if (k === 'Curve') return !t.land && c.cmc <= 2 && !/\{X\}/.test(c.m || '');   // an X spell costs more than its 0
  if (k === 'Win routes') return !t.land && (isFinisher(c) || comboWins(d).has(c._k || keyOf(c.n)));
  if ((k !== 'Mana' && k !== 'Lands') || !t.land || landSpeed(c) === 'tapped') return false;
  const id = ctxOf(d).ident,
    n = [...landColors(c)].filter(z => id.includes(z)).length;
  if (k === 'Lands') {
    const A = analyze(d);
    return manaStarved(d) && (n >= 1 || !id.length);
  }
  if (isBasic(c.n) || monoJunkLand(c, id)) return false;
  if (n >= Math.min(2, id.length)) return true;
  return n >= 1 && manaStarved(d);
}
// The cards that would complete a winning combo the deck is one card short of, kept until the deck changes.
const CWIN = new Map();
function comboWins(d) {
  const sig = d.cards.map(e => e.n + '×' + e.q).join('|') + '#' + d.commander + '#' + (d.partner || '') + '#' + COMBOS.list.length,
    h = CWIN.get(d.id);
  if (h && h.sig === sig) return h.set;
  let set = new Set();
  try {
    if (COMBOS.list.length) set = new Set(combosOf(d, ctxOf(d).ident).near.filter(x => x.x.win).map(x => keyOf(x.miss)));
  } catch (e) {}
  CWIN.set(d.id, {sig, set});
  return set;
}
// Label for a Game Changer upgrade: where it leaves the deck.
function gcChip(p, R) {
  if (!p.gc) return '';
  const after = R.gcIn + (p.gcOut ? 0 : p.q),
    nb = bracketOf(after, R.mldIn || 0);
  return (
    '<span class="chip gc" title="On Wizards’ Game Changer list: among the cards that most change games. They are often what moves a deck up a tier.">Game Changer' +
    (p.gcOut
      ? ' · replaces one'
      : nb > R.bracket
        ? ' · moves deck to Bracket ' + nb
        : R.bracket === 3
          ? ' · ' + after + ' of 3 in Bracket 3'
          : '') +
    '</span>'
  );
}
// Deck score: the whole-deck evaluator (engine evaluateDeck), cached until the deck, its build or the data behind it changes.
const EVC = new Map(),
  APX = new Map();
// The Apex reference for a deck's build settings (engine apexRef): designed once in the background, then saved in this browser.
function apexFor(d) {
  if (
    d.format !== 'commander' ||
    !find(d.commander) ||
    !DBINFO.complete ||
    (EDH.key === find(d.commander).n && EDH.state === 'loading')
  )
    return null;
  const k = apexKey(d),
    lk = 'dc.apx.' + strHash(k);
  const withTot = v => {
    if (v && (!v.tot || !v.tot.parts) && !apexFor.tbusy) {
      apexFor.tbusy = true;
      setTimeout(function go() {
        if (GEN_BUSY) return void setTimeout(go, 250); // not while a deck is being generated: the page stays free meanwhile
        try {
          v.tot = refScores(d, v);
          lsSet(lk, v);
        } catch (e) {}
        apexFor.tbusy = false;
        render();
      }, 80);
    }
    return v;
  }; // references saved before Build 123 get their deck power
  if (APX.has(k)) return withTot(APX.get(k));
  const c = lsGet(lk);
  if (c && c.key === k) {
    APX.set(k, c);
    return withTot(c);
  }
  if (!apexFor.busy) {
    apexFor.busy = true;
    // the deck behind Generate waits while a deck is being generated (the build runs on another core; this would hold up the page)
    setTimeout(async function go() {
      if (GEN_BUSY) return void setTimeout(go, 250);
      let r = null;
      // on a background core (owner, 27 Dec: "the app is lagging"): this builds a whole deck, and the page answered no tap for
      // several seconds while it did. The page does it itself only when there is no such core, or it fails.
      if (wkGet()) {
        // the background core gets the stored card readings first; without them it would read every card for this build
        wkWarm();
        if (wkWarm.p) await wkWarm.p;
        const ck = apexRefKey(d),
          x = await wkSend({kind: 'ref', nd: deckCopy(d), tot: true});
        if (apexRefKey(d) !== ck) {
          // the settings or the data changed meanwhile: the next drawing asks again
          apexFor.busy = false;
          return void render();
        }
        if (x && x.ok && x.r) (r = x.r), (apexRef.cache = apexRef.cache || new Map()).set(ck, r);
      }
      if (!r)
        try {
          r = apexRef(d);
          if (r) r.tot = refScores(d, r);
        } catch (e) {}
      apexFor.busy = false;
      APX.set(k, r);
      if (r) lsSet(lk, r);
      render();
    }, 60);
  }
  return null;
}
// The builds a deck's power is measured against take seconds to make, and the page made them in the middle of drawing itself
// (owner, 27 Dec: "the app is lagging"): opening a deck or choosing another strategy stopped it until they were done. Now a
// background core makes them (work.js 'ref' and 'strref'). True while they are on their way; the page is drawn again when they
// arrive. Without a background core, or if it fails, the page makes them itself as before.
const SRW = {key: '', bad: new Set()};
function refsWait(d) {
  if (S.syncRecs || !DBINFO.complete || !wkGet() || !strengthOn(d) || !find(d.commander)) return false;
  refPinFor(d);
  const ar = apexFor(d);
  if (!ar && apexFor.busy) return true;
  const k = strRefAt(d).k;
  if (STR_REF.has(k) || SRW.bad.has(k)) return false;
  if (SRW.key) return true; // one at a time: this deck's own are asked for when that one is in
  SRW.key = k;
  const ck = apexRefKey(d);
  wkSend({kind: 'strref', d: deckCopy(d), ref: ar}).then(x => {
    SRW.key = '';
    // made with other data than the page has now: asked for again
    if (apexRefKey(d) === ck) {
      let R = null;
      try {
        R = x && x.r && strRefTake(x.r);
      } catch (e) {}
      if (!R || R.key !== k) SRW.bad.add(k);
    }
    render();
  });
  return true;
}
// soft: for drawing the page; null while the builds it is measured against are being made (refsWait)
function evalFor(d, soft) {
  if (typeof refPinFor === 'function') refPinFor(d);
  const key = [
    d.commander,
    d.partner || '',
    (d.aims || []).join(','),
    d.tribe || '',
    EDH.key,
    EDH.state,
    Object.keys(EDH.tmap || {}).length,
    DBINFO.count,
    [...SETCARDS.keys()].join(),
    COMBOS.list.length,
    d.cards
      .map(e => e.n + '×' + e.q)
      .sort()
      .join('|')
  ].join('#');
  const ar = apexFor(d),
    st = typeof strengthOn === 'function' && strengthOn(d),
    k2 = key + '#' + (ar ? 'apex' : 'pending') + (st ? '#str' + STRENGTH.date + ':' + STRENGTH.cmd.size : '') + (d.refPin ? '#pin' + strHash(JSON.stringify(d.refPin.cards)) : '');
  const old = EVC.get(d.id);
  if (old && old.key === k2) return old.v;
  if (soft && refsWait(d)) return null;
  const sim = old && old.base === key && old.v ? old.v.sim : undefined; // same cards: the practice games need not be replayed
  let v = null;
  try {
    v = evaluateDeck(d, {games: 300, apex: ar, sim, str: st}); // the score players see measures against the strongest build (owner, 12 Nov)
  } catch (e) {}
  EVC.set(d.id, {key: k2, base: key, v});
  return v;
}
// The game plan (owner, 25 Oct: "Gameplans and upgrade plans should all be on the upgrades tab"): how the commander works (its
// needs) and how the deck wins (combos, finishers, a combo one card away), on the Upgrades tab.
function gamePlanHtml(d, A) {
  if (d.format !== 'commander' || !A.ctx.cmd || A.size < 90 || !DBINFO.complete) return '';
  const e = evalFor(d, true);
  if (!e) return '';
  const pr = e.profile,
    cmdN = esc(A.ctx.cmd.n.split(',')[0]),
    wins = e.combos.win,
    near = e.combos.near.filter(x => x.x.win).slice(0, 3);
  let more = '';
  if (pr && (pr.plan || e.needs.length))
    more +=
      '<span class="lab">How ' +
      cmdN +
      ' works</span>' +
      (pr.plan ? '<p class="note" style="margin:0">' + esc(pr.plan) + '</p>' : '') +
      (e.needs.length
        ? '<div class="row">' +
          e.needs
            .map(
              x =>
                '<span class="chip ' +
                (x.have >= x.min ? 'good' : 'warn') +
                '">' +
                esc(x.label) +
                ' · ' +
                (x.share ? Math.round(x.have * 100) + '%' : x.have) +
                (x.have >= x.min ? '' : ' (wants ' + (x.share ? Math.round(x.min * 100) + '%' : x.min) + '+)') +
                '</span>'
            )
            .join('') +
          '</div>'
        : '') +
      (pr.reviewed ? '' : '<p class="note" style="margin:0">Read from the commander’s text; not a reviewed profile.</p>');
  more +=
    '<span class="lab">How it wins</span>' +
    (wins.length
      ? wins
          .slice(0, 3)
          .map(
            x =>
              '<p class="note" style="margin:0"><b>Combo:</b> ' +
              esc(x.names.join(' + ')) +
              ' · ' +
              esc(x.what.toLowerCase()) +
              '</p>'
          )
          .join('') + '<div class="row"><button class="btn sm" data-act="combo-show">See how the combos work</button></div>'
      : '') +
    (e.finishers.length
      ? '<div class="row">' +
        e.finishers
          .slice(0, 10)
          .map(n => '<button class="chip" data-act="card" data-n="' + esc(n) + '">' + esc(n) + '</button>')
          .join('') +
        '</div>'
      : '<p class="note" style="margin:0">No clear finisher: nothing that ends a game quickly (a mass pump, extra combat, drain, or big evasive threat).</p>') +
    (near.length
      ? near
          .map(
            x =>
              '<p class="note" style="margin:0">One card from a combo: add <b>' +
              esc(x.miss) +
              '</b> to ' +
              esc(x.x.names.filter(n => n !== x.miss).join(' + ')) +
              ' · ' +
              esc(x.x.what.toLowerCase()) +
              '</p>'
          )
          .join('')
      : '') +
    (!wins.length && typeof comboPackages === 'function'
      ? comboPackages(d, 2)
          .map(
            r =>
              '<p class="note" style="margin:0">Two cards from a combo: add ' +
              r.cs.map(c => '<button class="chip" data-act="card" data-n="' + esc(c.n) + '">' + esc(c.n) + '</button>').join(' + ') +
              ' (about $' +
              r.usd.toFixed(2) +
              ') · ' +
              esc((r.x.what || 'wins the game').toLowerCase()) +
              '</p>'
          )
          .join('')
      : '') +
    (COMBOS.state === 'fail'
      ? '<p class="note" style="margin:0">Combo data could not be downloaded, so combos are not shown.</p>'
      : COMBOS.state === 'loading'
        ? '<p class="note" style="margin:0">Loading combo data…</p>'
        : '') +
    (COMBOS.list.length ? '<p class="note" style="margin:0">Combos from Commander Spellbook.</p>' : '');
  return (
    '<details class="more grp" id="plan-more"' +
    (S.planOpen ? ' open' : '') +
    '><summary><span class="lab" style="margin:0">Game plan: how ' +
    cmdN +
    ' works and how the deck wins</span></summary><div class="grp" style="margin-top:8px">' +
    more +
    '</div></details>'
  );
}
function scoreHtml(d, A) {
  if (d.format !== 'commander' || !A.ctx.cmd || A.size < 90 || !DBINFO.complete) return '';
  const e = evalFor(d, true);
  if (!e) return '';
  const L = {synergy: 'Synergy', balance: 'Balance', quality: 'Card quality', routes: 'Win routes', mana: 'Mana and curve'};
  // Card quality as shown (owner, 8 Nov): the deck's rating against the Apex build by what the cards do (e.qShow), not popularity
  const shownPart = k => (k === 'quality' && e.qShow ? e.qShow.pct : e.parts[k]),
    shownWhy = k => (k === 'quality' && e.qShow ? e.qShow.why : e.why[k]);
  const bar = k => {
    const v = shownPart(k),
      cls = v >= 75 ? 'good' : v >= 50 ? 'warn' : 'bad';
    return (
      '<div class="meter ' +
      cls +
      '"><span>' +
      L[k] +
      '</span><i><b style="width:' +
      v +
      '%"></b></i><span>' +
      v +
      '</span></div>'
    );
  };
  const pr = e.profile,
    cmdN = esc(A.ctx.cmd.n.split(',')[0]),
    wins = e.combos.win,
    near = e.combos.near.filter(x => x.x.win).slice(0, 3);
  let more =
    '<p class="note" style="margin:0">' +
    Object.keys(L)
      .map(k => '<b>' + L[k] + '</b> (' + EV_W[k] + '% of the score): ' + esc(shownWhy(k)))
      .join('<br>') +
    '</p>' +
    '<p class="note" style="margin:0">60 is like a typical real deck for its commander; 85 is like the best tenth. Mana and curve come from ' +
    e.sim.games +
    ' practice games played out by the app (no opponents). The score judges how the deck is built, not how a game will go.</p>';
  if (e.weak.length) {
    const by = new Map();
    e.weak.forEach(w => {
      if (!by.has(w.n)) by.set(w.n, w);
    });
    more +=
      '<span class="lab">Cards this deck barely supports</span>' +
      [...by.values()]
        .slice(0, 6)
        .map(
          w =>
            '<p class="note" style="margin:0"><b>' +
            esc(w.n) +
            '</b> needs ' +
            esc(w.label) +
            ': the deck has ' +
            (w.share ? Math.round(w.have * 100) + '%' : w.have) +
            ' (usually ' +
            (w.share ? Math.round(w.min * 100) + '%' : w.min) +
            ' or more).</p>'
        )
        .join('');
  }
  const qq = e.quality || {},
    qLine = qq.pending
      ? '<p class="note think" style="margin:-2px 0 4px">Thinking… measuring card quality against this deck’s Apex build</p>'
      : e.qShow
        ? '<p class="note" style="margin:-2px 0 4px">Card quality: ' + e.qShow.pct + '% of the way to the Apex build, by what the cards do for this deck (synergy, balance, ways to win, mana), not how popular they are' +
          (qq.tier ? ' · ' + qq.tier.pct + '% of the best build with every card under $' + (qq.tier.tier === 'budget' ? 3 : 12) : '') +
          '</p>'
      : '<p class="note" style="margin:-2px 0 4px">Card quality: ' +
        qq.vsApex +
        '% of the Apex build (the best cards for this deck at any price)' +
        (qq.tier
          ? ' · ' + qq.tier.pct + '% of the best build with every card under $' + (qq.tier.tier === 'budget' ? 3 : 12)
          : '') +
        '</p>';
  return (
    // the breakdown says how it makes the power number (powerOf), so Build stats and the power bar never show two scores
    (() => {
      const P = powerOf(d, e);
      return P.pw != null
        ? '<div class="grp"><span class="lab">Power ' +
            Math.round(P.pw) +
            ' · what makes it up ' + explainBtn('power') + '</span><p class="note" style="margin:0">Power places the deck score (' +
            e.exact.toFixed(1) +
            ') between ' + (P.lo > 0 ? 'the weakest deck we could make for this plan (' + P.lo.toFixed(1) + ' = power ' + POW_LOW : 'nothing (0 = power 0') + ') and its Apex build (' +
            P.T0.apex.toFixed(1) +
            ' = power 100). The parts below make up the deck score.</p>'
        : '<div class="grp"><span class="lab">Deck score · ' + e.total + ' of 100</span>';
    })() +
    Object.keys(L)
      .map(k => bar(k) + (k === 'quality' ? qLine : ''))
      .join('') +
    '<details class="more" id="score-more"' +
    (S.scoreOpen ? ' open' : '') +
    '><summary>Why each part scores as it does</summary><div class="grp" style="margin-top:8px">' +
    more +
    '</div></details></div>'
  );
}
// Running stats at the top of Upgrades: strength, where the cards sit between Budget and Apex, what the upgrades have cost
// and what is left, and the deck's health. Recomputed on every change, with the change since you started and since the
// last change. The start point is taken the first time the deck is scored and kept with the deck (Reset sets it again).
const STATL = new Map();
function statDelta(v, ref, unit) {
  if (ref == null || v == null || v === ref) return '';
  const x = v - ref;
  return '<em class="' + (x > 0 ? 'up' : 'dn') + '">' + (x > 0 ? '+' : '−') + Math.abs(x) + (unit || '') + '</em>';
}
// Tier-meter labels: marks closer than 22 points share one label so they never overlap on a phone.
// Apex progress bar (Build 131): zoomed to the range that matters (from a little below the lower of your deck and the Budget
// build up to Apex), with Budget, Mid and Apex each marked in their own colour and labelled with their power score in a legend
// row under the bar (labels never overlap).
// The reference builds are scored by practice games, so a cheaper one can land a hair above a dearer one: the marks are kept in
// order (a build allowed every card under $12 can always match the under-$3 one; Apex can match both) (owner, 24 Oct).
// (refOrder is in engine/goal.js)
// What keeps a deck below the next level (owner's choice B): each part of its score against that level's build, the biggest
// weighted gaps first, with the part's own explanation (which jobs are short, how many finishers).
const SCORE_PART = {synergy: 'Synergy', balance: 'Balance', quality: 'Card quality', routes: 'Win routes', mana: 'Mana'},
  PART_FIX = {
    synergy: 'more cards that fit the deck’s plans',
    balance: 'cover the jobs players run (ramp, draw, removal, wipes, lands)',
    quality: 'stronger cards',
    routes: 'more ways to win: finishers, combos, protection, recursion',
    mana: 'smoother mana: lands, colors, curve'
  };
function gapHtml(e, T0r, lvl) {
  const next = lvl === 'Starter' ? 'budget' : lvl === 'Budget' ? 'mid' : lvl === 'Mid' ? 'apex' : null,
    P = next && T0r && T0r.parts && T0r.parts[next];
  if (!P || !e || !e.parts) return '';
  const W = typeof EV_W !== 'undefined' ? EV_W : {},
    gaps = Object.keys(P)
      .filter(k => e.parts[k] != null && P[k] != null && P[k] - e.parts[k] >= 3)
      .map(k => ({k, d: P[k] - e.parts[k], w: (P[k] - e.parts[k]) * (W[k] || 10)}))
      .sort((a, b) => b.w - a.w);
  const ahead = Object.keys(P).filter(k => e.parts[k] != null && P[k] != null && e.parts[k] - P[k] >= 3);
  if (!gaps.length) return '';
  return (
    '<div class="gapbox"><p class="note" style="margin:0"><b>To reach ' +
    TIERS[next].label +
    '</b> (this deck’s ' +
    TIERS[next].label +
    ' build, part by part):</p><ul class="gaps">' +
    gaps
      .map(
        g =>
          '<li><b>' +
          SCORE_PART[g.k] +
          ' ' +
          e.parts[g.k] +
          ' vs ' +
          P[g.k] +
          '</b>: ' +
          PART_FIX[g.k] +
          (e.why && e.why[g.k] ? ' <small class="note">(' + esc(e.why[g.k]) + ')</small>' : '') +
          '</li>'
      )
      .join('') +
    '</ul>' +
    (ahead.length
      ? '<p class="note" style="margin:0">Already ahead of it on ' +
        ahead.map(k => SCORE_PART[k].toLowerCase()).join(', ') +
        '.</p>'
      : '') +
    '</div>'
  );
}
function tmeterHtml(qp, mk, lvl, sc, power) {
  // Deck power (owner, 28 Dec: "show the decks power vs other versions of this deck. Weakest being low, strongest being 100%"):
  // the whole bar, from this deck's weakest version to its strongest, to scale. Card quality alone keeps the zoomed bar.
  const lo = mk && !power ? Math.max(0, Math.floor(Math.min(qp, mk.budget) - 8)) : 0,
    x = v => Math.max(0, Math.min(100, (100 * (v - lo)) / Math.max(1, 100 - lo)));
  const mark = (k, v, t) => '<u class="tk ' + k + '" style="left:' + x(v).toFixed(1) + '%" title="' + t + '"></u>',
    lab = (k, name, v) => '<span class="tml ' + k + '"><i></i>' + name + ' <b>' + v + '</b></span>';
  return (
    '<div class="tmeter" ' + (power ? 'data-act="deck-pop" role="button" tabindex="0" style="cursor:pointer" ' : 'role="img" ') + 'aria-label="' +
    (power ? 'Deck power ' + qp + '%, between the weakest and the strongest version of this deck; ' : 'Card quality ' + qp + '% of the Apex build; ') +
    lvlName(lvl) +
    ' level' + (power ? ' (tap for the deck score and the Apex build’s score)' : '') + '"><i><b style="width:' +
    x(qp).toFixed(1) +
    '%"></b>' +
    (mk
      ? (sc && sc.weak ? mark('tw', sc.weak, 'Weakest version of this deck') : '') + mark('tb', mk.budget, 'Best build with every card under $3') + mark('tm', mk.mid, 'Best build with every card under $12')
      : '') +
    mark('ta', 100, power ? 'Apex: the strongest version of this deck' : 'Apex build') +
    '</i>' +
    '<div class="tm-leg">' +
    (sc && sc.weak ? lab('tw', 'Weakest', sc.weak + '%') : '') +
    lab('ty', 'You', sc ? sc.you + '%' : qp + '%') +
    (mk ? lab('tb', 'Budget', sc ? sc.budget + '%' : mk.budget + '%') + lab('tm', 'Mid', sc ? sc.mid + '%' : mk.mid + '%') : '') +
    lab('ta', power ? 'Strongest · Apex' : 'Apex', '100%') +
    '</div></div>'
  );
}
// Deck power, worked out in one place (owner, 12 Dec: "Build stats and the power bar in the upgrades page still are different"):
// the deck score as a share of this deck's Apex build's score (Apex = 100). Returns {pw, T0, T0r} (pw null until the Apex build
// is scored).
function powerOf(d, e) {
  const SRP =
      e && e.str
        ? (() => {
            try {
              return strRefParts(d, strengthRef(d));
            } catch (x) {
              return null;
            }
          })()
        : null,
    T0r = SRP || (apexFor(d) || {}).tot,
    T0 = refOrder(T0r),
    // UP.oneRef (owner, 23 Nov): the Apex build is made with the same measure, so 100 is the ceiling; a deck past it after swaps
    // (a different practice-game draw, a card from outside the list) reads 100, Apex level
    // the graded scale (owner, 12 Dec: "A deck's score should be rated vs the apex version of the deck. The lowest score possible
    // should be our lowest budget deck made within these mechanics"): the bottom = this plan's lowest deck, 100 = its Apex build
    // (owner, 24 Dec: an upgraded precon read 0) the tuned Budget build sits above most real decks, so it is no longer the bottom: that is
    // the lowest deck of this plan (engine/strength.js strFloorCards); without card strength the deck score's own 0
    lo = T0 && T0r && T0r.floor != null && T0r.floor < T0.apex ? T0r.floor : 0,
    pct = v => (T0 ? powerAt(v, lo, T0.apex) : null), // engine/strength.js
    pw = e && T0 && T0.apex > 0 ? pct(e.exact) : null;
  return {pw, T0, T0r, pct, lo};
}
// which cards a deck holds, whatever their order
function cardSig(d) {
  return strHash(d.cards.map(x => x.n + x.q).sort().join('|'));
}
function statsHtml(d, A, R, mode) {
  // mode "compact" (Upgrades tab): deck score and Apex progress only
  if (d.format !== 'commander') return '';
  const T = A.T,
    e = A.size >= 90 && A.ctx.cmd && DBINFO.complete ? evalFor(d, true) : null,
    q = (e && e.quality) || {},
    val = n => {
      const c = find(n);
      return c && c.p != null && !isBasic(c.n) ? c.p : 0;
    };
  // the same cards measured again (card strength or play data arrived after the first look) is a better reading, not a change to
  // the deck: no "-6" beside a new deck's power (27 Dec), and the count starts from the better reading
  const sig = cardSig(d);
  if (e && !q.pending && (!d.base || (d.base.sig === sig && d.base.score !== e.total))) {
    d.base = {score: e.total, q: q.vsApex, at: (d.base || {}).at || new Date().toISOString().slice(0, 10), sig};
    persistSoon();
  }
  const L = STATL.get(d.id) || {};
  if (e && !q.pending && (L.score !== e.total || L.q !== q.vsApex)) {
    STATL.set(d.id, {score: e.total, q: q.vsApex, sig, prev: L.score != null && L.sig !== sig ? {score: L.score, q: L.q} : L.prev || null});
  }
  const prev = (STATL.get(d.id) || {}).prev,
    B = d.base;
  // the health alerts (shown on the Health tab, ui/health.js): the Path to Apex tips and the + on upgrades that help one
  const ign = new Set(d.ignoreH || []),
    HA = deckHealth(d, A, e).filter(x => !ign.has(x.k));
  HFIX.set(d.id, new Set(HA.filter(x => (x.s === 'bad' || x.s === 'warn') && x.side !== 'over').map(x => x.fix || x.k)));
  // upgrade totals
  const sw = d.cards.filter(x => x.hist && x.hist.length),
    nSw = sw.reduce((a, x) => a + x.hist.length, 0),
    own = ownSet();
  const spent = sw.reduce((a, x) => {
      const c = find(x.n);
      return a + (c && !own.has(c._n) ? val(x.n) * x.q : 0);
    }, 0),
    worth = d.cards.reduce((a, x) => a + val(x.n) * x.q, 0);
  const left = R && !R.pending ? TIER_KEYS.map(t => ({t, s: tierSum(d, R, t)})) : [],
    want = wantOf(d),
    wCost = want.reduce((a, x) => a + val(x.n) * (x.q || 1), 0);
  // tier meter: the deck's cards between random playable cards (0) and the Apex build (100), with the best Budget and Mid builds marked
  // Apex progress is deck power: the deck's whole score against the Budget, Mid and Apex reference builds scored the same way
  // (Apex = 100). Card quality alone could put a strong deck below Budget. Before the references are scored, card quality stands in.
  // Roadmap 6.1: power by card strength, from replacement level (0) to this deck's Apex build (100), with its own
  // Budget and Mid builds marked (engine/strength.js)
  // (Owner, 13 Nov: the bar is the deck score against the Apex build's score, so it always agrees with Build stats; strengthPower still drives picks and gains, not this bar.)
  // with card strength the deck score counts it (evalFor, opt.str): the builds it is measured against are the strength builds
  // scored the same way, so the bar still reads deck score as a share of the Apex build's score on one scale (owner, 12-13 Nov)
  // one calculation for the deck's power (powerOf): the power bar, the strip, Build stats and the score's breakdown all read it
  const PWo = powerOf(d, e),
    T0r = PWo.T0r,
    GR = T0r,
    T0 = PWo.T0,
    pw = PWo.pw,
    pwr = pw,
    pctOf = v => PWo.pct(v),
    pc = v => Math.max(0, Math.min(100, Math.round(v)));
  const mk = pw != null ? {budget: pctOf(T0.budget), mid: pctOf(T0.mid)} : q.marks,
    qp = pw != null ? pc(pwr) : null;   // until the Apex reference is scored: the pending note (as the stats page waits)
  // the level compares unrounded scores (0.9.3 fix: 95.6% of Apex and a Budget mark at 95.74% both rounded to 96 read as Budget)
  const lvl =
    qp == null || !mk
      ? ''
      : pw != null
        ? pw >= 99.5
          ? 'Apex'
          : e.exact >= T0.mid
            ? 'Mid'
            : e.exact >= T0.budget
              ? 'Budget'
              : 'Starter'
        : qp >= 97
          ? 'Apex'
          : qp >= mk.mid
            ? 'Mid'
            : qp >= mk.budget
              ? 'Budget'
              : 'Starter';
  const tierMeter =
    qp == null
      ? '<p class="note' +
        (e || (A.size >= 90 && DBINFO.complete) ? ' think' : '') +
        '" style="margin:0">' +
        (e || (A.size >= 90 && DBINFO.complete)
          ? 'Thinking… measuring against this deck’s Apex build'
          : A.size < 90
            ? 'The tier meter appears once the deck has 90 or more cards.'
            : 'The tier meter appears once the card data has finished downloading.') +
        '</p>'
      : tmeterHtml(
          qp,
          mk,
          lvl,
          pw != null ? {weak: PWo.lo > 0 ? Math.round(pctOf(PWo.lo)) : 0, you: Math.round(pwr), budget: Math.round(pctOf(T0.budget)), mid: Math.round(pctOf(T0.mid)), apex: 100} : null,
          pw != null
        ) +
        (pw != null
          ? ''   // the lead line, Path to Apex and the health list are in Show all details (owner, 2 Nov)
          : '<p class="note" style="margin:0">Your cards are at <b>' +
            lvlName(lvl) +
            '</b> level: ' +
            qp +
            '% of the way from random playable cards to the Apex build' +
            statDelta(qp, B && B.q, ' pts') +
            (B && B.q != null && B.q !== qp ? ' since ' + B.at : '') +
            '. The marks show where the best all-under-$3 and all-under-$12 builds land.</p>');
  // everything else about where the deck stands, in the Show all details pop-up (owner, 1 Nov: one line on the page, the
  // full picture a tap away)
  const popTop =
    pw != null
      ? '<p class="note" style="margin:0">Power <b>' +
            Math.round(pwr) +
            '</b>% ' + explainBtn('power') + ' of the strongest version of this deck, its Apex build (deck score ' +
            e.exact.toFixed(1) +
            ' of ' +
            T0.apex.toFixed(1) +
            '). The best all-under-$3 build reaches ' +
            Math.round(pctOf(T0.budget)) +
            ', all-under-$12 ' +
            Math.round(pctOf(T0.mid)) +
            '.</p>' +
            gapHtml(e, GR, lvl)
      : '';
  // Show all details (owner, 2 Nov): where the deck stands, led by the next build, Lands helper, Path to Apex. Health has its own
  // tab (ui/health.js; owner, 28 Dec)
  DECKPOP.set(
    d.id,
    (pw != null ? leadLine(lvl, pwr, mk.budget, mk.mid) : '') +
      popTop +
      (d.format === 'commander' && find(d.commander)
        ? '<div class="row"><button class="btn sm" data-act="lands-open">Lands helper</button></div>'
        : '') +
      (mode === 'compact' ? apexTips(d, A, R, e, HA, lvl, true) : '')
  );
  const strip =
    '<div class="statbar" role="status" aria-live="polite"><span' + (pwr != null ? ' title="Low = the weakest version of this deck, 100% = its strongest, the Apex build"' : '') + '>' +
    (pwr != null
      ? 'Power <b>' +
        Math.round(pwr) +
        '%</b>' +
        (prev && prev.score != null ? statDelta(Math.round(pwr), Math.round(pctOf(prev.score))) : '')
      : '<b>' + (e ? e.total : '—') + '</b>/100' + (e ? statDelta(e.total, prev && prev.score) : '')) +
    '</span>' +
    (lvl ? '<span>Tier <b>' + lvlName(lvl) + '</b></span>' : '') +
    // the price level is a rule on what the deck may cost, shown apart from the power tier (owner, 20 Oct); a generated deck
    // with a total budget shows what is left to buy against it
    (d.format === 'commander' && TIERS[d.tier]
      ? '<span>Price <b>' +
        TIERS[d.tier].label +
        '</b>' +
        (d.budget && d.budget.total > 0 ? ' · $' + Math.round(deckCost(d, own)) + ' of $' + Math.round(d.budget.total) : '') +
        '</span>'
      : '') +
    (A.ctx.bracket ? '<span>Bracket <b>' + A.ctx.bracket + '</b></span>' : '') +
    '<span>Swaps <b>' +
    nSw +
    '</b></span>' +
    (edhNote(A.ctx.cmd)
      ? '<span class="sb-edh" title="' + esc(edhNote(A.ctx.cmd).replace(/<[^>]+>/g, '')) + '">' + edhNote(A.ctx.cmd) + '</span>'
      : '') +
    '</div>'; // the play-data chip sits at the bar's right end (owner, 19 Oct)
  const open1 = S.statsOpen !== false;
  // Upgrades tab (owner, 25 Oct: "the path to apex ... needs to be on the upgrades tab ... under the progress bar"; "Gameplans and
  // upgrade plans should all be on the upgrades tab"): the bar, where the deck stands and what keeps it below the next level, the
  // Path to Apex, the upgrades left at each level and how the commander works and wins. Build stats keeps the stats.
  const oneUp = typeof upSetOf === 'function' && !!upSetOf(d),
    apexLeft = left.find(x => x.t === 'apex');
  const leftHtml = oneUp && apexLeft
    ? '<div class="grp"><span class="lab">Upgrades left</span><div class="row"><span class="chip' + (apexLeft.s.n ? '' : ' good') + '">' +
      (apexLeft.s.n ? apexLeft.s.n + ' upgrade' + (apexLeft.s.n === 1 ? '' : 's') + ' within your settings · $' + apexLeft.s.cost.toFixed(0) + ' to buy' : 'None within your settings') +
      '</span></div></div>'
    : left.length
    ? '<div class="grp"><span class="lab">Upgrades left</span><div class="row">' +
      left
        .map(
          x =>
            '<span class="chip' +
            (x.s.n ? '' : ' good') +
            '">' +
            TIERS[x.t].label +
            ' · ' +
            (x.s.n ? x.s.n + ' swap' + (x.s.n === 1 ? '' : 's') + ' · $' + x.s.cost.toFixed(0) + ' to buy' : 'done') +
            '</span>'
        )
        .join('') +
      '</div></div>'
    : '';
  if (mode === 'compact')
    return (
      strip +
      '<div class="grp">' +
      tierMeter +
      '<div class="row leadrow">' +
      '<button class="btn sm" data-act="deck-pop" title="Score and the path to the strongest build, in full">All details</button></div></div>' +
      (oneUp && (S.upView || 'sheet') === 'sheet' ? '' : leftHtml) // on the pages "Upgrade 1 of N" and Apply all upgrades say it; the game plan follows the upgrades (upPanel)
    );
  return (
    strip +
    '<details class="stats grp" id="stats-more"' +
    (open1 ? ' open' : '') +
    '><summary><span class="lab" style="margin:0">Build stats</span></summary>' +
    // one number (12 Dec): the power the bar shows, not a second deck score beside it
    '<div class="sgrid"><div><small>Power</small><b>' +
    (qp == null ? '—' : qp) +
    (qp == null && A.size >= 90 && A.ctx.cmd && DBINFO.complete
      ? '</b><span class="note think">Thinking… measuring against this deck’s Apex build</span>'
      : '</b><span class="note">of 100 · the same number as the power bar</span>') +
    (qp != null && B && B.score != null && T0 && T0.apex > 0 && B.score !== e.total ? statDelta(qp, pc(pctOf(B.score))) + '<span class="note"> since ' + B.at + '</span>' : '') +
    '</div>' +
    '<div><small>Tier</small><b>' + (lvl ? lvlName(lvl) : '—') + '</b><span class="note">by power</span></div>' +
    '<div><small>Bracket</small><b>' +
    (A.ctx.bracket || '—') +
    '</b><span class="note">' +
    (A.ctx.bracket ? esc(BRACKETS[A.ctx.bracket].label) : '') +
    '</span></div>' +
    '<div><small>Deck value</small><b>$' +
    worth.toFixed(0) +
    '</b><span class="note">excluding basics</span></div>' +
    '<div><small>Swaps made</small><b>' +
    nSw +
    '</b></div>' +
    '<div><small>Buy list</small><b>' +
    want.length +
    '</b><span class="note">$' +
    wCost.toFixed(0) +
    '</span></div></div>' +
    (B
      ? '<div class="row"><span class="note">Counting swaps since ' +
        B.at +
        (qp != null && T0 && T0.apex > 0 ? ' (power ' + pc(pctOf(B.score)) + ')' : ' (score ' + B.score + ')') +
        '</span><button class="btn sm" data-act="stats-reset" style="margin-left:auto" title="Count swaps and power change from today">Reset count</button></div>'
      : '') +
    '</details>'
  );
}
// Health alerts: each one that isn't good can be fixed (a menu of direct swaps that remedy it, each with its effect on the
// deck score) or ignored for this deck. Show all opens the same menu for every alert at once.
const FIX_OF = {
  Lands: 'landsUp',
  Ramp: 'ramp',
  Draw: 'draw',
  Removal: 'removal',
  Wipes: 'wipe',
  Curve: 'curve',
  'Win routes': 'wins',
  'Main plan': 'plan',
  Mana: 'mana'
};
// The kind of swap a check needs as the deck stands: more of it, or fewer (deckHealth reads both ways). Lands and ramp are one check, and
// each of the two has its own swaps.
function fixKindOf(d, key) {
  const kind = FIX_OF[key];
  if (!kind || ['curve', 'wins', 'plan'].includes(kind)) return kind;
  if (kind === 'mana') return ctxOf(d).ident.length < 2 ? 'landsUp' : kind; // one colour can't be stuck on another
  const A = analyze(d);
  if (d.format === 'commander' && (key === 'Lands' || key === 'Ramp')) {
    const over = manaCount(A).off > 0 && (key === 'Lands' ? A.lands > A.T.lands : A.roles.ramp > A.T.ramp);
    return key === 'Lands' ? (over ? 'landsDown' : 'landsUp') : over ? 'rampDown' : 'ramp';
  }
  const x = deckHealth(d, A, null).find(y => y.k === key);
  return x && x.side === 'over' && x.kind ? x.kind : kind;
}
const fixDown = kind => /Down$/.test(kind || '');
const FIX_WHY = {
  landsUp: 'More lands mean fewer missed land drops.',
  mana: 'Lands that make more of your colors and enter untapped mean fewer games stuck without the right color.',
  ramp: 'Ramp gets the deck’s big plays out turns earlier.',
  draw: 'Card draw keeps your hand full so the deck doesn’t run out of gas.',
  removal: 'Removal answers the threats that would beat you.',
  wipe: 'Board wipes reset the game when you fall behind.',
  curve: 'Cheaper cards let you do more each turn.',
  wins: 'A deck needs a clear way to finish the game.',
  plan: 'With too few of these you draw everything around your plan, but not the plan.'
};
// Path to Apex: the few steps that would move this deck furthest toward its Apex build, from the deck's own numbers:
// its biggest score gains, how it compares with the Apex build on Game Changers, tutors and fast mana, its health alerts,
// combos it is one card away from, and mana trouble. Each tip has a button that does or shows it.
const isTutor = c => tags(c).roles.has('tutor'),
  isFast = c => typeof FAST_MANA !== 'undefined' && FAST_MANA.has(c._n);
function apexTips(d, A, R, e, HA, lvl, noHealth) {   // noHealth: in Show all details, whose Health part follows
  if (!e || !R || R.pending || (lvl === 'Apex' && !HA.some(x => x.s === 'bad')))
    return lvl === 'Apex' ? '<div class="tip good"><b><small>Path to Apex</small>This deck is at Apex level</b></div>' : '';
  const T = [],
    ar = apexFor(d),
    cnt = (L, f) =>
      L.reduce((a, x) => {
        const c = find(x.n);
        return a + (c && f(c) ? x.q : 0);
      }, 0);
  const top = R.paths
    .map(L => L.opts.apex)
    .filter(p => p && p.dScore != null && p.dScore > 0)
    .sort((a, b) => b.dScore - a.dScore)
    .slice(0, 3);
  if (top.length)
    T.push({
      w: top.reduce((s, p) => s + p.dScore, 0),
      h:
        '<b>Biggest gains:</b> ' +
        top.map(p => esc(p.add.split(' // ')[0]) + ' for ' + esc(p.cut.split(' // ')[0])).join('; ') +
        ' · together about ' +
        gainTxt(top.reduce((s, p) => s + p.dScore, 0)),
      b: '<button class="btn sm" data-act="upsort" data-v="impact">Show by impact</button>'
    });
  if (ar && ar.cards) {
    const mine = d.cards,
      ap = ar.cards.apex;
    const kinds = R.paths.map(L => slotKinds(d, Object.values(L.opts)));
    [
      ['Game Changers', c => c.gc, 'gc'],
      ['tutors', isTutor, 'tutor'],
      ['fast mana', isFast, '']
    ].forEach(([lab, f, k]) => {
      const a = cnt(ap, f),
        m = cnt(mine, f),
        rows = k ? kinds.filter(x => x.has(k)).length : 0;
      if (a - m >= 2)
        T.push({
          w: 1.2 * (a - m),
          h:
            '<b>' +
            lab[0].toUpperCase() +
            lab.slice(1) +
            ':</b> the Apex build for this commander runs ' +
            a +
            ', this deck runs ' +
            m +
            '.' +
            (k === 'gc' ? ' Game Changers are often what moves a deck up a tier.' : '') +
            (k && !rows && d.tier && d.tier !== 'apex'
              ? ' Most cost more than this deck’s ' + TIERS[d.tier].label + ' price level.'
              : ''),
          b: rows ? '<button class="btn sm" data-act="upkind" data-v="' + k + '">Show ' + rows + ' ' + lab + '</button>' : ''
        });
    });
  }
  const hb = HA.filter(x => x.s !== 'good' && FIX_OF[x.k]);
  if (hb.length && !noHealth)
    T.push({
      w: 1.5 * hb.length,
      h: '<b>Health:</b> ' + hb.map(x => x.k).join(', ') + (hb.length === 1 ? ' needs' : ' need') + ' attention.',
      b:
        '<button class="btn sm" data-act="h-fix" data-v="' +
        (hb.length === 1 ? esc(hb[0].k) : '*' + esc(hb.map(x => x.k).join('|'))) +
        '">' +
        (hb.length === 1 ? 'Show' : 'Show all') +
        '</button>'
    });
  const near = (e.combos.near || []).filter(x => x.x.win && find(x.miss) && !entryOf(d, x.miss)).slice(0, 1);
  // same for a Win routes problem: the Health list's Fix menu offers the combo's missing card
  if (near.length && !e.combos.win.length && !(noHealth && HA.some(x => x.k === 'Win routes' && x.s !== 'good' && x.s !== 'info')))
    T.push({
      w: 2,
      h: '<b>Win route:</b> one card from a combo (' + esc(near[0].x.what.toLowerCase()) + '): add ' + esc(near[0].miss) + '.',
      b: '<button class="btn sm" data-act="card" data-n="' + esc(near[0].miss) + '">View card</button>'
    });
  // no combo and none one card away: point the player at a two-card combo (owner, 13 Dec: "aiming players towards combo effects")
  if (!near.length && !e.combos.win.length && typeof comboPackages === 'function') {
    const pk = comboPackages(d, 1)[0];
    if (pk)
      T.push({
        w: 1.5,
        h: '<b>Combo:</b> two cards make a winning combo (' + esc((pk.x.what || 'wins the game').toLowerCase()) + '): ' + esc(pk.cs.map(c => c.n).join(' + ')) + ', about $' + pk.usd.toFixed(2) + '.',
        b: pk.cs.map(c => '<button class="btn sm" data-act="card" data-n="' + esc(c.n) + '">' + esc(c.n.split(',')[0]) + '</button>').join(' ')
      });
  }
  // in Show all details the Health list below already names a Mana problem, with its own Fix button: say it once there
  if (e.sim && e.sim.colourStuck > 0.15 && !(noHealth && HA.some(x => x.k === 'Mana' && x.s !== 'good' && x.s !== 'info')))
    T.push({
      w: 2 * e.sim.colourStuck * 5,
      h:
        '<b>Mana:</b> in ' +
        Math.round(e.sim.colourStuck * 100) +
        '% of practice games a color was missing. Better lands fix this.',
      b: '<button class="btn sm" data-act="h-fix" data-v="Mana">Show</button>'
    });
  if (!T.length) return '';
  return (
    '<div class="tip ok apextips"><b><small>Path to Apex</small>' +
    (lvl ? 'At ' + lvlName(lvl) + ' level · ' : '') +
    'what would help this deck most</b><ul>' +
    T.sort((a, b) => b.w - a.w)
      .slice(0, 4)
      .map(
        t =>
          '<li class="pro"><i>→</i><span>' +
          t.h +
          (t.b ? '<span class="row" style="margin-top:4px">' + t.b + '</span>' : '') +
          '</span></li>'
      )
      .join('') +
    '</ul></div>'
  );
}
// The level names shown to the player. Below the Budget build is "Foundation" (owner, 1 Nov: a neutral name, not "Starter").
const lvlName = l => (l === 'Starter' ? 'Foundation' : l);
// One positive line under the bar (owner, 1 Nov): what the deck has passed first, then the next build and how far to it.
function leadLine(lvl, pwr, budget, mid) {
  const p = Math.round(pwr),
    to = v => Math.max(1, Math.ceil(v - pwr)) + ' power to go';
  const t =
    lvl === 'Apex'
      ? 'As strong as this deck’s Apex build: power <b>' + p + '</b>.'
      : lvl === 'Mid'
        ? 'Stronger than this deck’s Mid build (power <b>' + p + '</b>). Next: <b>Apex</b>, ' + to(100) + '.'
        : lvl === 'Budget'
          ? 'Stronger than this deck’s Budget build (power <b>' + p + '</b>). Next: <b>Mid</b>, ' + to(mid) + '.'
          : 'Power <b>' + p + '</b>. Next: <b>Budget</b>, ' + to(budget) + '.';
  return '<p class="note lead" style="margin:0">' + t + '</p>';
}
// What the Show all details pop-up holds for each deck (filled as the stats are drawn).
const DECKPOP = new Map();
function openDeckPop(focus) {
  const d = cur();
  if (!d) return;
  if (focus === 'health') return goHealth();
  const body = DECKPOP.get(d.id);
  if (!body) return toast('The details appear once the deck has been measured.');
  S.fixKeys = null;
  S.deckPop = d.id;
  setModal(
    '<div class="panel deckpop" role="dialog" aria-label="Deck details"><div class="ph"><h2>Deck details</h2>' +
    '<button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<div class="scroll">' + body + '</div></div>');
  $('#modal').hidden = false;
}
// The Health tab's fixes (owner, 8 Nov), worked out once the check is on screen. The lists are the Upgrades tab's own health fixes (UPFIX) when it has them for this deck as it
// stands, else fixList's. Kept until the deck changes.
const POPFIX = {sig: '', G: new Map(), tok: 0};
const popSig = d => d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|') + '#' + (S.libV || 0) + colOwnSet(d).busy;
// A "for now" card: one the player owns (else one under $1) that does the same job. Not as good as the best fix, but it makes
// the deck better until the player gets that card; it is only offered when the best fix's card is not already owned.
function fixStandIn(d, key, L) {
  const kind = fixKindOf(d, key);
  if (!kind || !L.length) return null;
  const own = ownSet(),
    best = L[0];
  const bc = find(best.add);
  if (own.has(norm(best.add)) || !bc || (bc.p != null && bc.p <= 1)) return null;
  const taken = new Set(L.map(p => norm(p.add)));
  const e = evalFor(d),
    ar = apexFor(d),
    R = recsFor(d),
    G = typeof strengthOn === 'function' && strengthOn(d) && STR_FIX.includes(kind) ? (UP.oneM ? upGainFn(d) : strGainFn(d)) : null,
    score = G
      ? (cut, add) => G(cut, add, 1)
      : e && e.exact != null && !['landsUp', 'landsDown', 'mana'].includes(kind)
        ? (cut, add) => swapScore(d, e, ar, cut, add, 1)
        : null;
  const tryWith = (only, how) => {
    try {
      const S2 = fixSwaps(d, kind, {n: 3, plan: true, val: G ? c => strValue(c, d, d.tier === 'mid' || d.tier === 'budget') : R && R.valOf, score, only: c => !taken.has(norm(c.n)) && only(c)}).filter(
        p => !hasCard(d, p.add) && (p.dScore == null || p.dScore > 0)
      );
      if (G) S2.forEach(p => (p.dScore = G(p.cut, p.add, p.q || 1)));
      const ok2 = S2.filter(p => !G || p.dScore >= SCORE_MIN);
      return ok2.length ? Object.assign(ok2[0], {now: how, str: !!G, mana: !G && typeof strengthOn === 'function' && strengthOn(d)}) : null;
    } catch (err) {
      return null;
    }
  };
  return (own.size ? tryWith(c => own.has(norm(c.n)), 'own') : null) || tryWith(c => c.p != null && c.p <= 1, 'cheap');
}
// a fix worth showing: it doesn't lower the deck score, and its cut is still in the deck and its card not yet
const helps = d => p => (p.dScore == null || p.dScore >= 0) && entryOf(d, p.cut) && !entryOf(d, p.add);
function popFixFill(d) {
  const box = () => [...document.querySelectorAll('#healthscroll .hsw[data-k]')];
  if (!box().length) return;
  const sig = popSig(d);
  if (POPFIX.sig !== sig) {
    POPFIX.sig = sig;
    POPFIX.G = new Map();
  }
  // the Upgrades tab's lists for the same deck are reused as they are
  if (UPFIX.sig && UPFIX.sig.startsWith(sig + '#'))
    UPFIX.G.forEach(g => {
      if (!POPFIX.G.has(g.k)) POPFIX.G.set(g.k, {L: fixQuiet(d, g.L.filter(helps(d))), now: undefined});
    });
  const tok = ++POPFIX.tok;
  const alive = () => tok === POPFIX.tok && S.tab === 'health' && !!box().length && cur() === d && popSig(d) === sig;
  const draw = k => {
    const el = box().find(x => x.dataset.k === k),
      g = POPFIX.G.get(k);
    if (el && g) (el.innerHTML = popFixRows(d, k, g)), fxPlace();
  };
  const todo = box().map(x => x.dataset.k);
  const step = () => {
    if (!alive()) return;
    const k = todo.find(x => !POPFIX.G.has(x) || POPFIX.G.get(x).now === undefined);
    if (!k) return;
    let g = POPFIX.G.get(k);
    if (!g) {
      let L = [];
      try {
        L = (k === 'Commander' ? needSwaps(d) : fixList(d, k)).filter(helps(d));
        L = fixQuiet(d, L);
      } catch (err) {}
      g = {L, now: undefined};
      POPFIX.G.set(k, g);
    }
    g.now = fixStandIn(d, k, g.L);
    draw(k);
    setTimeout(step, 0);
  };
  setTimeout(step, 30);
}
// Cheapest fix first (owner, 7 Dec: "fixing deck health issues should be offered at the lowest cost fix possible with more
// expensive options offered as meaningful upgrade suggestions"): of the fixes found (cands [{p, i}]), the one that costs least to
// get (a card you own costs nothing) leads; a dearer fix is kept only when it does more than every cheaper one shown, as an upgrade.
function fixCost(p, own) {
  const a = find(p.add);
  return own.has(norm(p.add)) ? 0 : a && a.p != null ? a.p : 1e6;
}
// The deck's budget (owner, 7 Dec: "health fixes should respect the deck's budget"): the per-card price level is already kept by
// fixSwaps (d.tier); a total budget (contract or generated Budget deck) is checked here: x.over = dollars past it after the swap.
function fixOrder(cands, own, d) {
  const C = cands.filter(x => x.p && (x.p.dScore == null || x.p.dScore >= 0)).map(x => Object.assign({c: fixCost(x.p, own)}, x));
  if (!C.length) return [];
  let B = null;
  try {
    B = d && typeof reviewBudget === 'function' ? reviewBudget(d, own) : null;
  } catch (e) {}
  C.forEach(x => {
    const cut = find(x.p.cut),
      after = B && B.total != null ? B.spent + x.c - (cut && !own.has(cut._n) && cut.p != null ? cut.p : 0) : null;
    x.over = after != null && after > B.limit + 0.005 && x.c > 0 ? Math.round((after - B.limit) * 100) / 100 : 0;
  });
  const sc = x => (x.p.dScore == null ? -1e9 : x.p.dScore);
  // the recommended fix: the cheapest that keeps the deck in its budget (the cheapest of all when none does)
  C.sort((a, b) => !!a.over - !!b.over || a.c - b.c || sc(b) - sc(a));
  const out = [Object.assign(C[0], {role: 'cheap'})];
  let top = sc(C[0]);
  C.slice(1)
    .filter(x => x.c > out[0].c)
    .sort((a, b) => a.c - b.c)
    .forEach(x => {
      if (sc(x) > top + 0.005) {
        out.push(Object.assign(x, {role: 'up'}));
        top = sc(x);
      }
    });
  return out;
}
const fixOverTag = x => (x.over ? ' <span class="chip warn">$' + x.over.toFixed(2) + ' over your budget</span>' : '');
// One check's fixes as cards (owner, 28 Dec: "show the cards themselves in a carousel that works with arrows like upgrades. Offer 7 options
// on the main page and the 8th slot should be more"; "Each page should contain 4 cards like upgrades"): the cheapest fix first, the
// others by the power they add, then More, which opens every card that does the job (openHealthGuide).
const FX_MAX = 7,
  FX_PAGE = 4;
// up to seven swaps [{p, i}] for the check: the measured fixes, then more cards that do the job, each for a card the deck can spare
function fixOptions(d, k, g) {
  const own = ownSet(),
    P = g.L.slice(0, 12);
  if (g.now) P.push(g.now);
  const kind = fixKindOf(d, k) || 'need';
  if (P.length < FX_MAX && !['landsUp', 'landsDown', 'mana'].includes(kind) && typeof strengthOn === 'function' && strengthOn(d)) {
    // land swaps are only offered once practice games have measured them (fixList); the others by their change to deck power
    try {
      const cuts = fixCuts(d, kind).slice(0, 3),
        have = new Set(P.map(p => norm(p.add))),
        ok = c => !have.has(c._n) && (own.has(c._n) || !d.tier || d.tier === 'apex' || c.p == null || underCap(c.p, d.tier));
      for (const x of fixPool(d, kind).filter(x => ok(x.c)).slice(0, 30)) {
        if (P.length >= FX_MAX) break;
        let best = null;
        for (const cut of cuts) {
          const v = keepsPlan(find(cut), x.c, d) ? powGain(d, cut, x.c.n, 1) : null;
          if (v != null && v >= 0 && (!best || v > best.dScore)) best = {cut, add: x.c.n, q: 1, dScore: v, str: true};
        }
        if (best && fixQuiet(d, [best, best]).length) P.push(best);
      }
    } catch (err) {}
  }
  const O = fixOrder(P.map((p, i) => ({p, i})), own, d); // sets x.over and finds the cheapest
  if (!O.length) return [];
  const rest = P.filter(p => p !== O[0].p && (p.dScore == null || p.dScore >= 0)).sort((a, b) => (b.dScore || 0) - (a.dScore || 0));
  return [O[0].p, ...rest.slice(0, FX_MAX - 1)];
}
function fxCard(d, k, p, i, own) {
  const a = find(p.add),
    x = fixOrder([{p, i}], own, d)[0] || {};
  return (
    '<div class="fxc' + (i ? '' : ' best') + '"><span class="hl">' + (i ? '' : own.has(norm(p.add)) ? 'Recommended · you own it' : 'Recommended · cheapest') + '</span>' +
    (a ? cardHtml(a, true) : '') +
    '<small class="fxout">Replaces <button class="lnk" data-act="card" data-n="' + esc(p.cut) + '">' + esc(p.cut) + '</button></small>' +
    '<span class="fxch">' + (p.mana ? '<span class="chip good" title="Measured with fresh practice games">Better mana</span>' : fxPow(p.dScore)) + ownChip(p.add, d) + fixOverTag(x) + '</span>' +
    '<button class="btn ' + (i ? '' : 'pri ') + 'sm" data-act="pfix-swap" data-v="' + esc(k) + '|' + i + '" aria-label="Swap ' + esc(p.cut) + ' for ' + esc(p.add) + '">Swap</button></div>'
  );
}
const fxPow = v => (v == null ? '' : Math.abs(v) < 0.05 ? '<span class="chip">Same power</span>' : '<span class="chip ' + (v > 0 ? 'good' : 'warn') + '">' + (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' power</span>');
// The carousel itself, for any list of cards: k names it, cards = the tiles' html, more = the last tile, say = what it holds, for a
// screen reader. Pages of four, arrows and swipe. A check has two of them: its fixes, and the deck's own cards (ui/health.js hpHaveHtml).
function fxCarousel(k, cards, more, say) {
  const T = cards.concat(more ? [more] : []),
    n = Math.ceil(T.length / FX_PAGE),
    pages = [];
  for (let i = 0; i < T.length; i += FX_PAGE) pages.push('<div class="fxpage">' + T.slice(i, i + FX_PAGE).join('') + '</div>');
  const at = Math.min(fxAt(k).i, n - 1);
  return (
    '<div class="fxcar" data-k="' + esc(k) + '">' +
    (n > 1
      ? '<div class="row sheethead pghead fxhead"><button class="btn shnav" data-act="fx-go" data-v="-1"' + (at ? '' : ' disabled') + ' aria-label="Previous cards">‹ Prev<span class="xs-hide">ious</span></button><span class="lab fxat" role="status">' + fxTxt(at, n) + '</span>' +
        '<button class="btn pri shnav" data-act="fx-go" data-v="1"' + (at + 1 < n ? '' : ' disabled') + ' aria-label="Next cards">Next ›</button></div>'
      : '') +
    '<div class="fxpages" role="group" aria-label="' + esc(say || 'Cards that fix this') + ', four per page" tabindex="0">' + pages.join('') + '</div></div>'
  );
}
const FXPG = new Map(); // the page each carousel is on: name -> {sig, i, until}
const fxTxt = (i, n) => 'Page ' + (i + 1) + ' of ' + n;
// another card in the deck starts them again at the first page
function fxAt(k) {
  const sig = cur() ? popSig(cur()) : '';
  let g = FXPG.get(k);
  if (!g || g.sig !== sig) FXPG.set(k, (g = {sig, i: 0, until: 0}));
  return g;
}
function fxMark(st) {
  const n = st.children.length,
    car = st.closest('.fxcar'),
    i = fxAt(car.dataset.k).i,
    at = car.querySelector('.fxat');
  if (at && at.textContent !== fxTxt(i, n)) at.textContent = fxTxt(i, n);
  car.querySelectorAll('[data-act="fx-go"]').forEach(b => (b.disabled = b.dataset.v === '1' ? i + 1 >= n : i <= 0));
}
function fxPlace() {
  document.querySelectorAll('.fxcar .fxpages').forEach(st => {
    st.scrollLeft = Math.min(fxAt(st.parentNode.dataset.k).i, st.children.length - 1) * st.clientWidth;
    fxMark(st);
  });
}
function fxGo(car, by) {
  const st = car && car.querySelector('.fxpages');
  if (!st) return;
  const g = fxAt(car.dataset.k);
  g.i = Math.max(0, Math.min(st.children.length - 1, g.i + by));
  g.until = Date.now() + 700; // while it glides there, the pages passed on the way don't count
  fxMark(st);
  st.scrollTo({left: g.i * st.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
document.addEventListener(
  'scroll',
  ev => {
    const st = ev.target;
    if (!st || !st.classList || !st.classList.contains('fxpages') || !st.clientWidth) return;
    const i = Math.round(st.scrollLeft / st.clientWidth),
      g = fxAt(st.parentNode.dataset.k);
    if (g.until > Date.now() && i !== g.i) return;
    g.until = 0;
    g.i = i;
    fxMark(st);
  },
  {capture: true, passive: true}
);
window.addEventListener('resize', () => requestAnimationFrame(fxPlace));
function popFixRows(d, k, g) {
  const own = ownSet(),
    O = g.O || (g.O = fixOptions(d, k, g)),
    n = g.n != null ? g.n : (g.n = fixPool(d, fixKindOf(d, k) || 'need').length),
    more = n
      ? '<button class="fxc fxmore" data-act="h-guide" data-v="' + esc(k) + '"><b>More</b><span>See all ' + n + ' cards that do this job</span></button>'
      : '';
  return (
    (O.length ? '' : '<p class="note" style="margin:0">No swap raises the deck score for this right now.</p>') +
    (O.length || more ? fxCarousel(k, O.map((p, i) => fxCard(d, k, p, i, own)), more) : '') +
    (O.length ? '<small class="why">The first card is the lowest-cost fix' + (O.length > 1 ? '. The others add the most power first' : '') + '.</small>' : '')
  );
}
// The swaps that fix one alert, best for the deck score first. Worked out when the menu opens.
// With card strength on, the Fix menus for spells (ramp, draw, removal, wipes, curve, ways to win) choose and rank
// their swaps by card strength, each shown with its change in deck power, as the upgrade list does; land and mana fixes are
// still measured with fresh practice games (strength can't see colours or land drops) and marked as such (p.mana).
const STR_FIX = ['ramp', 'draw', 'removal', 'wipe', 'curve', 'wins', 'plan', 'rampDown', 'drawDown', 'removalDown', 'wipeDown'];
function fixList(d, key) {
  const kind = fixKindOf(d, key),
    on = typeof strengthOn === 'function' && strengthOn(d);
  if (on && STR_FIX.includes(kind)) {
    const G0 = strGainFn(d),
      // UP.oneM: each swap shown with its change to the power bar, and only swaps that raise it (2: also chosen by it)
      GB = UP.oneM ? upGainFn(d) : G0,
      G = UP.oneM === 2 ? GB : G0;
    if (G && GB) {
      const cas = d.tier === 'mid' || d.tier === 'budget';
      try {
        const L = fixSwaps(d, kind, {n: 10, plan: true, val: c => strValue(c, d, cas), score: (cut, add) => G(cut, add, 1)})
          .filter(p => !hasCard(d, p.add))
          .map(p => Object.assign(p, {sGain: G0(p.cut, p.add, p.q || 1), dScore: GB(p.cut, p.add, p.q || 1), str: true}))
          .filter(p => p.dScore != null && p.dScore >= (kind === 'plan' ? -2 : SCORE_MIN)); // power doesn't count this check: a small loss is shown, not hidden
        // plan picks lead when they do at least half as much as the best swap (mana.js fixPlanSort)
        return fixPlanSort(L).slice(0, 8);
      } catch (err) {
        return [];
      }
    }
  }
  const L = fixListGames(d, key);
  if (on) L.forEach(p => (p.mana = true));
  return L;
}
function fixListGames(d, key) {
  const kind = fixKindOf(d, key);
  if (!kind) return [];
  const e = evalFor(d),
    ar = apexFor(d),
    R = recsFor(d);
  const score = e && e.exact != null ? (cut, add) => swapScore(d, e, ar, cut, add, 1) : null;
  // land swaps change the mana, so they are measured with fresh practice games (same seed for the deck before and after)
  const landScore =
    FIX_OF[key] === 'mana' || key === 'Lands' || ['ramp', 'draw', 'removal', 'wipe'].includes(kind)
      ? (() => {
          let b0 = null;
          return (cut, add) => {
            try {
              if (b0 == null) b0 = cmpOf(evaluateDeck(d, {apex: ar, games: 200}));
              const u = deckCopy(d);
              delete u.plan;
              cutCard(u, cut, 1);
              addCard(u, add, 1);
              return +(cmpOf(evaluateDeck(u, {apex: ar, games: 200})) - b0).toFixed(2);
            } catch (e) {
              return null;
            }
          };
        })()
      : null;
  // The Mana alert covers two problems: games stuck without a colour, and games short of lands by turn 5. So it offers both
  // kinds of swap (better lands for worse ones, and a land for the spell the deck can best spare), each measured with fresh
  // practice games, and keeps only the ones that raise the deck score, best first.
  // Build 138: each land the fix offers goes where the card window would put it (landRank), so the two always agree; the swaps
  // that raise the score most are taken first, each card once.
  if (FIX_OF[key] === 'mana' && e && e.exact != null) {
    try {
      return manaPick(manaAdds(d, 5, manaStarved(d)).map(c => ({c, r: landRank(d, c.n, ar)})));
    } catch (err) {
      return [];
    }
  }
  // adding or cutting lands changes the mana, which only fresh practice games measure; keep the swaps that raise the score
  if (key === 'Lands') {
    try {
      return fixSwaps(d, kind, {n: 7, plan: true, val: R && R.valOf, score})
        .filter(p => !hasCard(d, p.add))
        .map(p => Object.assign(p, {dScore: landScore(p.cut, p.add)}))
        .filter(p => p.dScore != null && p.dScore >= SCORE_MIN)
        .sort((a, b) => b.dScore - a.dScore);
    } catch (err) {
      return [];
    }
  }
  try {
    return fixSwaps(d, kind, {n: 5, plan: true, val: R && R.valOf, score, landScore, spareLands: true}).filter(p => !hasCard(d, p.add));
  } catch (err) {
    return [];
  }
}
// The Mana fix's list from the lands measured so far: the swaps that raise the score most are taken first, each card going out once.
function manaPick(ranks) {
  const used = new Set(),
    out = [];
  ranks = ranks.filter(x => x.r.length).sort((a, b) => b.r[0].dScore - a.r[0].dScore);
  for (const x of ranks) {
    if (out.length >= 5) break;
    const b = x.r.find(y => !used.has(y.n) && y.dScore >= SCORE_MIN);
    if (!b) continue;
    used.add(b.n);
    out.push({
      cut: b.n,
      add: x.c.n,
      q: 1,
      kind: 'mana',
      dScore: b.dScore,
      mana: typeof strengthOn === 'function' && !!cur() && strengthOn(cur()),
      best: b === x.r[0],
      why: b.spell
        ? 'A land for a weak spell: the deck runs short of lands'
        : landSpeed(find(b.n)) === 'tapped'
          ? 'Replaces a land that enters tapped'
          : isBasic(b.n)
            ? 'Replaces a basic with a land making more of your colors'
            : 'A better land for the same colors'
    });
  }
  return out.sort((a, b) => b.dScore - a.dScore);
}
// The Mana fix plays fresh practice games for every land swap it weighs (a few seconds on a phone): the window opens at once with a
// note, and the swaps appear when they are ready (Build 138).
function openFixSoon(keys) {
  if (!keys.includes('Mana')) return openFix(keys);
  const t = keys.length > 1 ? 'Fix all alerts' : 'Fix: ' + keys[0];
  setModal(
    '<div class="panel" role="dialog" aria-label="Fix deck health"><div class="ph"><h2>' +
    esc(t) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><p class="note think" role="status">Thinking… checking land swaps with fresh practice games</p></div>');
  $('#modal').hidden = false;
  setTimeout(() => {
    if (!$('#modal').hidden) openFix(keys);
  }, 40);
}
// "Ways to fix it" (owner, 22 Nov): a Lands or Ramp problem is a list of complete options (basics split by colour, ramp from the
// commander's own set, a mix), each saying what to pull so the deck stays at 100. Shown in the Lands helper and in the Fix window.
function fixOwnKeys() {
  return typeof ownSet === 'function' ? ownSet() : new Set();
}
function fixPlansFor(d, kind) {
  try {
    return kind === 'ramp' ? rampFixPlans(d, {own: fixOwnKeys()}) : landFixPlans(d, {own: fixOwnKeys()});
  } catch (err) {
    return null;
  }
}
function fixPlanHtml(d, kind, P) {
  if (!P || !P.plans.length) return '';
  const cl = n => {
    return '<button class="chip" data-act="card" data-n="' + esc(n) + '">' + esc(n) + '</button>';
  };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const opts = P.plans
    .map((o, i) => {
      const adds = Object.keys(o.basics)
        .map(k => '+' + o.basics[k] + ' ' + k)
        .join(', ');
      return (
        '<div class="opt fplan"><b>' +
        'Option ' +
        (i + 1) +
        ': ' +
        esc(o.title) +
        '</b>' +
        (o.lands && o.lands.length
          ? '<p class="note" style="margin:4px 0 0">Add ' + plural(o.lands.length, 'land') + ' that ' + (o.lands.length === 1 ? 'makes' : 'make') + ' two or more of your colors. This deck often needs them at the same time:</p><div class="row">' +
            o.lands.map(x => cl(x.n) + (x.own ? '<span class="chip good">You own this</span>' : '')).join('') +
            '</div>'
          : '') +
        (o.nb ? '<p class="note" style="margin:4px 0 0">Add ' + esc(adds) + (o.nb ? ' (split by the colors your spells need)' : '') + '.</p>' : '') +
        (o.nr
          ? '<p class="note" style="margin:4px 0 0">Add ' +
            plural(o.nr, 'ramp card') +
            (o.setName && o.ramp.some(x => x.set) ? ' (cards from ' + esc(o.setName) + ' first)' : '') +
            ':</p><div class="row">' +
            o.ramp.map(x => cl(x.n) + ownChip(x.n, d) + (!x.own && x.set ? '<span class="chip">' + esc(P.set || o.setName || 'commander’s set') + '</span>' : '')).join('') +
            '</div>'
          : '') +
        (o.pull
          ? '<p class="note" style="margin:4px 0 0">Pull ' + plural(o.pull, 'card') + ' to stay at 100' + (o.room ? ' (the deck has ' + (100 - o.room) + ' cards, so ' + Math.min(o.room, o.nb + o.nr + (o.lands || []).length) + ' fit without pulling)' : '') + ':</p><div class="paths">' +
            o.cuts.map(x => '<div class="row">' + cl(x.n) + '<span class="chip">' + esc(x.why) + '</span></div>').join('') +
            '</div>' +
            (o.alt.length ? '<p class="note" style="margin:4px 0 0">Or pull instead: ' + o.alt.map(x => esc(x.n)).join(', ') + '.</p>' : '')
          : '<p class="note" style="margin:4px 0 0">Nothing needs to be pulled: the deck has ' + (100 - o.room) + ' cards, so there is room.</p>') +
        '<div class="row"><button class="btn sm" data-act="plan-apply" data-v="' +
        kind +
        '|' +
        o.id +
        '">Make this change</button></div></div>'
      );
    })
    .join('');
  return opts;
}
function fixPlansBlock(d, kind) {
  const P = fixPlansFor(d, kind);
  if (!P || !P.plans.length) return '';
  const head =
    kind === 'ramp'
      ? 'The deck has ' + P.have + ' ramp cards and about ' + P.target + ' are needed: ' + P.need + ' short. Pick one way to add it, and pull the cards listed.'
      : 'The deck has ' + P.lands + ' lands and about ' + P.target + ' are needed: ' + P.gap + ' short. Pick one way to fix it. Adding basics needs no particular card; ramp cards you own are listed first.';
  return '<span class="lab">Ways to fix ' + (kind === 'ramp' ? 'ramp' : 'lands') + '</span><p class="note" style="margin:0">' + head + '</p><div class="paths">' + fixPlanHtml(d, kind, P) + '</div>';
}
// Version 0.9.2 (owner's choice 4c): the Mana fix measures one land at a time and shows each land's best swap as soon as it is
// measured, so the first answer comes in about a second (0.6-1.3 s on a desktop); a note says how many lands are still being checked. The run pauses
// while a Swap is being confirmed, and stops when the window closes or the deck changes.
const MFIX = {tok: 0};
function openFix(keys) {
  const d = cur();
  if (!d) return;
  S.fixKeys = keys;
  const ign = new Set(d.ignoreH || []),
    tok = ++MFIX.tok;
  const mk = k => {
    if (FIX_OF[k] !== 'mana') return {k, L: fixList(d, k)};
    const e = evalFor(d);
    if (!e || e.exact == null) return {k, L: fixList(d, k)};
    let adds = [];
    try {
      adds = manaAdds(d, 5, manaStarved(d));
    } catch (err) {}
    return {k, L: [], busy: {adds, ranks: [], i: 0}};
  };
  const G = keys.filter(k => !ign.has(k)).map(mk);
  S.fixG = G;
  fixDraw(d, keys, G);
  const g = G.find(x => x.busy);
  if (!g) return;
  const ar = apexFor(d),
    sig = d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|');
  const step = () => {
    if (
      tok !== MFIX.tok ||
      $('#modal').hidden ||
      !$('#modal [aria-label="Fix deck health"]') ||
      cur() !== d ||
      d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|') !== sig
    )
      return;
    if ($('#confirm') && !$('#confirm').hidden) return setTimeout(step, 150);
    const B = g.busy;
    if (B.i < B.adds.length) {
      const c = B.adds[B.i++];
      try {
        B.ranks.push({c, r: landRank(d, c.n, ar)});
      } catch (err) {}
      g.L = manaPick(B.ranks);
    }
    if (B.i >= B.adds.length) g.busy = null;
    fixDraw(d, keys, G);
    if (g.busy) setTimeout(step, 0);
  };
  setTimeout(step, 0);
}
// Every Fix swap names what to pull and, owner (22 Nov), other cards that could go instead: the next-weakest spells the deck can
// spare (worked out once per deck state). Not shown for a swap that cuts a land.
function fixAltCuts(d, p) {
  const c = find(p.cut);
  if (!c || tags(c).land || p.kind === 'mana' || fixDown(p.kind)) return '';
  const sig = d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|');
  if (fixAltCuts.sig !== sig) {
    fixAltCuts.sig = sig;
    try {
      fixAltCuts.L = pullList(d, 8).cuts;
    } catch (err) {
      fixAltCuts.L = [];
    }
  }
  const L = fixAltCuts.L.filter(x => norm(x.n) !== norm(p.cut)).slice(0, 2);
  return L.length ? '<p class="note" style="margin:4px 0 0">Or pull instead: ' + L.map(x => esc(x.n)).join(', ') + '.</p>' : '';
}
function fixDraw(d, keys, G) {
  const A = analyze(d),
    sc = $('#modal .mscroll'),
    top = sc ? sc.scrollTop : 0;
  const tgt = {
    Lands: [A.lands, A.T.lands],
    Ramp: [A.roles.ramp, A.T.ramp],
    Draw: [A.roles.draw, A.T.draw],
    Removal: [A.roles.removal, A.T.removal],
    Wipes: [A.roles.wipe, A.T.wipe]
  };
  const need = k => (tgt[k] ? Math.max(1, Math.abs(tgt[k][1] - tgt[k][0])) : 1),
    over = k => fixDown(fixKindOf(d, k));
  const sw = (g, p, i) => {
    const a = find(p.add),
      c = find(p.cut);
    return (
      '<div class="opt fixsw"><button class="sw out" data-act="card" data-n="' +
      esc(p.cut) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c, {pid: c.id}) + '">' : '<span></span>') +
      '<span><small>Cut</small>' +
      esc(p.cut) +
      '</span><em>' +
      money(c) +
      '</em></button><button class="sw in" data-act="card" data-n="' +
      esc(p.add) +
      '">' +
      (a ? '<img alt="" src="' + artFor(a, {pid: a.id}) + '">' : '') +
      cardBadges(cur(), p.add) +
      '<span><small>Add</small>' +
      esc(p.add) +
      '</span><em>' +
      money(a) +
      '</em></button>' +
      '<div class="row">' +
      fixChip(p) +
      (a && a.gc ? '<span class="chip gc">Game Changer</span>' : '') +
      '<span class="chip">' +
      esc(p.why) +
      '</span>' +
      ownChip(p.add, d) +
      '<button class="btn pri sm" data-act="fix-swap" data-v="' +
      esc(g.k) +
      '|' +
      i +
      '" style="margin-left:auto">Swap</button></div>' +
      fixAltCuts(d, p) +
      '</div>'
    );
  };
  let h =
    '<div class="panel" role="dialog" aria-label="Fix deck health"><div class="ph"><h2>' +
    (keys.length > 1 ? 'Fix all alerts' : 'Fix: ' + esc(keys[0])) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><div class="mscroll">' +
    '<p class="note" style="margin:0">The lowest-cost swaps for each alert come first. Each cuts a card the deck can spare; no card appears twice, and every swap can be undone.</p>';
  if (!G.length) h += '<p class="note">Nothing to fix: every alert here is ignored.</p>';
  // Owner (30 Oct: "extremely repetitive"): one card is offered once in the whole window (the first alert it fixes keeps it),
  // only swaps that don't lower the deck score, and two or three per alert.
  const usedCut = new Set(),
    usedAdd = new Set();
  G.forEach(g => {
    const n = need(g.k),
      cap = Math.min(3, Math.max(2, n)),
      own0 = ownSet(),
      // the lowest-cost fixes first (owner, 7 Dec), from the strongest few found; dearer ones follow as upgrades
      shown = g.L.map((p, i) => ({p, i}))
        .filter(x => (x.p.dScore == null || x.p.dScore >= 0) && !usedCut.has(norm(x.p.cut)) && !usedAdd.has(norm(x.p.add)))
        .slice(0, cap + 2)
        .sort((a, b) => fixCost(a.p, own0) - fixCost(b.p, own0))
        .slice(0, cap);
    shown.forEach(x => {
      usedCut.add(norm(x.p.cut));
      usedAdd.add(norm(x.p.add));
    });
    g.S = shown.map(x => x.p);
    const good = g.busy ? [] : g.S,
      wait = g.busy
        ? '<p class="note think" role="status">Checking land ' +
          Math.min(g.busy.i + 1, g.busy.adds.length) +
          ' of ' +
          g.busy.adds.length +
          ' with fresh practice games… ' +
          (g.L.length ? 'more swaps may appear' : 'the first swaps appear here') +
          '</p>'
        : '';
    h +=
      '<div class="grp"><span class="lab">' +
      esc(g.k) +
      (tgt[g.k] ? ' · ' + tgt[g.k][0] + ' of ' + tgt[g.k][1] : '') +
      '</span><p class="note" style="margin:0">' +
      esc(
        FIX_OF[g.k] === 'mana'
          ? manaWhy(d)
          : over(g.k)
            ? g.k === 'Lands'
              ? 'The deck runs more lands than it needs, so some can go for cards that do a job the deck is short of. Each swap was tested in fresh practice games and raises the deck score.'
              : 'The deck has more of these than it needs. Each swap takes out a spare one for what the deck is short of, or for a card of your plan.'
            : FIX_WHY[FIX_OF[g.k]] || ''
      ) +
      (tgt[g.k] && (over(g.k) || tgt[g.k][0] < tgt[g.k][1]) ? ' ' + n + (over(g.k) ? ' fewer' : ' more') + ' would reach the target.' : '') +
      '</p>' +
      (g.k === 'Lands' && tgt.Lands[0] < tgt.Lands[1] ? fixPlansBlock(d, 'lands') : '') +
      (g.k === 'Ramp' && !over('Ramp') && tgt.Ramp[0] < tgt.Ramp[1] ? fixPlansBlock(d, 'ramp') : '') +
      (shown.length
        ? (g.k === 'Lands' || g.k === 'Ramp' ? '<span class="lab">Or swap in one card</span>' : '') + '<div class="paths">' + shown.map(x => sw(g, x.p, x.i)).join('') + '</div>' + wait
        : g.L.some(p => p.dScore == null || p.dScore >= 0) && !wait
          ? '<p class="note" style="margin:0">The swaps for this alert are already offered above.</p>'
        : wait
          ? wait
          : FIX_OF[g.k] === 'mana'
            ? manaNone(d)
            : '<p class="note" style="margin:0">No swap found that fixes this without weakening something the deck needs.</p>') +
      '<div class="row">' +
      (good.length
        ? '<button class="btn sm" data-act="fix-top" data-v="' +
          esc(g.k) +
          '">Make the top ' +
          Math.min(n, good.length) +
          ' swap' +
          (Math.min(n, good.length) === 1 ? '' : 's') +
          '</button>'
        : '') +
      '<button class="btn sm" data-act="h-ignore" data-v="' +
      esc(g.k === 'Ramp' && d.format === 'commander' ? 'Lands' : g.k) +
      '">Ignore this alert</button></div></div>';
  });
  h += '</div></div>';
  setModal(h);
  $('#modal').hidden = false;
  const sc2 = $('#modal .mscroll');
  if (sc2 && top) sc2.scrollTop = top;
}
// The Mana alert's line, from the practice games. Colors only: the Lands check answers for the number of lands.
function manaWhy(d) {
  const e = evalFor(d),
    m = e && e.sim;
  if (!m) return FIX_WHY.mana;
  // One short line (owner, 30 Oct: health advice "extremely repetitive and needs to be simplified").
  return 'In ' + Math.round(m.colourStuck * 100) + '% of practice games you had spells but not the colors to cast them.' + (deckHealth(d, analyze(d), e).some(x => x.k === 'Mana' && x.s !== 'good') ? ' Under 12% plays smoothly.' : '');
}
function manaNone(d) {
  const mp = manaPlan(d);
  return (
    '<p class="note" style="margin:0">No land swap raised the deck score in fresh practice games, so none is suggested. ' +
    (mp.changes.length
      ? 'Rebalancing your basic lands to match the colors your spells need may still help:'
      : 'Your lands already match what your spells need; the alert reflects normal variance for this deck, so ignoring it is reasonable.') +
    '</p>' +
    (mp.changes.length
      ? '<div class="row"><button class="btn pri sm" data-act="mana-apply">Rebalance basics: ' +
        esc(planText(mp)) +
        '</button></div>'
      : '')
  );
}
// Health fixes (owner, 8 Nov: "Why are deck health fixes not shown as upgrades?"): each active alert's (yellow or red, not
// ignored) best swaps from its Fix menu, worked out in the background one alert at a time while Upgrades is open and kept until
// the deck changes. Owner, 10 Nov: they belong in the Health pop-up, not on the Upgrades page: the page no longer shows them
// (ui/deck.js drops this html) and the pop-up reuses these lists (popFixFill), so it opens with them already filled in.
const UPFIX = {sig: '', G: [], busy: false, t: null};
function upFixHtml(d) {
  if (!d || d.format !== 'commander' || !d.cards.length) return '';
  const ign = new Set(d.ignoreH || []),
    keys = [...(HFIX.get(d.id) || [])].filter(k => FIX_OF[k] && !ign.has(k));
  if (!keys.length) return '';
  const sig = d.id + '#' + d.cards.map(e => e.n + '×' + e.q).join('|') + '#' + keys.join(',');
  // Build 199: worked out only while this deck's Upgrades tab is open, its list is finished and its Apex reference made, and
  // stopped the moment that changes. (Run for another deck, fixList's recsFor/apexFor replaced the one list and reference the
  // rest of the page uses: generating a deck and See alternatives went wrong — UI-B81-02, UI-ALT-01.)
  const here = () => cur() === d && S.view === 'decks' && S.open && S.tab === 'up' && recsFor.v && !recsFor.v.pending && recsFor.k === recsKey(d) && !!apexFor(d);
  if (UPFIX.sig !== sig && !here()) return '';
  if (UPFIX.sig !== sig) {
    UPFIX.sig = sig;
    UPFIX.G = [];
    UPFIX.busy = true;
    clearTimeout(UPFIX.t);
    const todo = keys.slice(),
      step = () => {
        if (UPFIX.sig !== sig) return;
        if (!here()) { UPFIX.sig = ''; UPFIX.busy = false; return; }   // left the tab or the list changed: start again next time
        const k = todo.shift();
        if (k) {
          try {
            UPFIX.G.push({k, L: fixList(d, k)});
          } catch (e) {}
          UPFIX.t = setTimeout(step, 0);
        } else {
          UPFIX.busy = false;
        }
      };
    UPFIX.t = setTimeout(step, 40);
  }
  const usedCut = new Set(),
    usedAdd = new Set(),
    rows = [];
  const own0 = ownSet();
  UPFIX.G.forEach(g => {
    // the cheapest fix first, then a dearer one only if it does more (fixOrder)
    fixOrder(
      g.L.slice(0, 4)
        .map((p, i) => ({p, i}))
        .filter(x => !usedCut.has(norm(x.p.cut)) && !usedAdd.has(norm(x.p.add)) && entryOf(d, x.p.cut) && !entryOf(d, x.p.add)),
      own0,
      d
    )
      .slice(0, 2)
      .forEach(x => {
        usedCut.add(norm(x.p.cut));
        usedAdd.add(norm(x.p.add));
        rows.push({g, p: x.p, i: x.i, role: x.role, over: x.over});
      });
  });
  const sw = ({g, p, i, role, over}) => {
    const a = find(p.add),
      c = find(p.cut);
    return (
      '<div class="opt fixsw"><span class="chip warn">Fixes ' +
      esc(g.k) +
      (role === 'up' ? ' · stronger, costs more' : ' · recommended') +
      '</span>' +
      fixOverTag({over}) +
      '<button class="sw out" data-act="card" data-n="' +
      esc(p.cut) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c, entryOf(d, p.cut)) + '">' : '<span></span>') +
      '<span><small>Cut</small>' +
      esc(p.cut) +
      '</span><em>' +
      money(c) +
      '</em></button><button class="sw in" data-act="card" data-n="' +
      esc(p.add) +
      '">' +
      (a ? '<img alt="" src="' + artFor(a, {pid: a.id}) + '">' : '') +
      cardBadges(d, p.add) +
      '<span><small>Add</small>' +
      esc(p.add) +
      '</span><em>' +
      money(a) +
      '</em></button><div class="row">' +
      fixChip(p) +
      (p.why ? '<span class="chip">' + esc(p.why) + '</span>' : '') +
      '<button class="btn pri sm" data-act="upfix-swap" data-v="' +
      esc(g.k) +
      '|' +
      i +
      '" style="margin-left:auto">Swap</button></div></div>'
    );
  };
  return (
    '<div class="grp upfix"><span class="lab">Fixes for health alerts</span>' +
    (rows.length
      ? rows.map(sw).join('')
      : '<p class="note' + (UPFIX.busy ? ' think' : '') + '" style="margin:0">' + (UPFIX.busy ? 'Thinking… finding the best swaps for ' + keys.join(', ') : 'No swap raises the deck score for ' + keys.join(', ') + ' right now.') + '</p>') +
    (UPFIX.busy && rows.length ? '<p class="note think" style="margin:0">Thinking… more alerts to check</p>' : '') +
    '</div>'
  );
}
function fixApply(d, list) {
  let k = 0;
  list.forEach(p => {
    if (entryOf(d, p.cut) && !entryOf(d, p.add)) {
      keepRecsAny(d, p); // the upgrade list is kept (owner, 8 Nov), as for a swap on its own rows
      doSwap(d, {cut: p.cut, add: p.add, q: 1}, 0);
      k++;
    }
  });
  return k;
}
// Deck health as a formula (owner, 12 Dec: "When a player has a deficiency in a deck you should offer intelligent feedback ...
// show them all the cards that remedy this for this deck ... Each item should have a very detailed fix with several options or
// ways to work around the issue. Smart deck stabilization like it's a formula"). For one alert: what is short and by how much,
// the fix as a rule (take out one of these, put in one of these), every card in the deck's colours that does the job grouped by
// how easy it is to get (cards you own, under $2, under $10, any price; a low price usually means many printings, so the card is
// easy to find), each with a Swap button, and other ways around the problem when no card fits.
const FIX_GOAL = {need: 'card it works with', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes', landsUp: 'lands', mana: 'dual lands', curve: 'cheap spells', wins: 'ways to win', plan: 'main plan'};
const FIX_ALT = {
  need: [
    'Cards that make the same kind of token or permanent every turn count for more than one.',
    'Cards that do a job and also fit your commander fix two problems at once.',
    'If the deck wins another way, ignore this check.'
  ],
  wipe: [
    'Play two more single-target removal spells instead: you answer threats one at a time rather than all at once.',
    'Count “each creature gets −X/−X”, mass bounce (return all creatures) and sacrifice-each-player effects: they work like wipes.',
    'Protection buys the same turns: Heroic Intervention, Teferi’s Protection, Fog effects and blockers that stop an attack.',
    'Keep a few threats in hand instead of all on the board, so others’ wipes cost you less and you need fewer of your own.'
  ],
  removal: [
    'Counterspells answer a threat before it lands (blue decks).',
    'Creatures with “when this enters, destroy / exile / return target …” remove a threat and stay as a body.',
    'Fight and bite effects (green) use your creatures as removal.',
    'Board wipes cover several threats at once when you are behind.'
  ],
  draw: [
    'Cards that draw every turn (engines) are worth more than one-off draw spells.',
    'Card advantage counts too: cards that make two creatures, return cards from the graveyard, or let you play cards from the top of your library.',
    'A commander that draws or makes value each turn can stand in for two or three draw spells.',
    'Lower the curve: cheaper cards mean you run out of things to do later.'
  ],
  ramp: [
    'Mana rocks (artifacts that tap for mana) work in every color; two-mana rocks are the usual choice.',
    'Land search spells (green) also fix your colors.',
    'Play one or two more lands instead: slower, but it never misses.',
    'Lower the curve: a deck of cheaper cards needs less ramp.'
  ],
  landsUp: [
    'Take out your most expensive spell for a land: missing land drops loses more games than one big spell wins.',
    'Cheap card draw (one or two mana) helps you find lands.',
    'Ramp that searches for lands counts as half a land each.'
  ],
  mana: [
    'Lands that make two or more of your colors and enter untapped fix the most.',
    'Swap a basic of your most common color for a basic of the color you are short of.',
    'Mana rocks that make any color (Arcane Signet, Commander’s Sphere) fix colors too.',
    'Fewer cards that need two pips of one color (like {W}{W}) make the mana easier.'
  ],
  curve: [
    'Take out your two most expensive spells that don’t win the game or do a job the deck is short of.',
    'More ramp lets the deck cast its expensive cards on time instead.',
    'Cards with a cheap mode (cycling, adventure, kicker) count as cheap.'
  ],
  plan: [
    'Search cards (tutors) that can find one of these count as another copy.',
    'Extra card draw helps you find the ones you have.',
    'If another plan leads the deck now, put it first in Change game plan.'
  ],
  wins: [
    'Big creatures with evasion (flying, trample) or effects that pump your whole team end games.',
    'Cards that drain each opponent add up over several turns.',
    'Two-card combos win at once; ask the card search for combos with your commander.',
    'Commander damage counts: equipment and auras on a strong commander.'
  ]
};
// the cards that do the job, in the deck's colours, not in the deck
function fixPool(d, kind) {
  const ctx = ctxOf(d),
    inDeck = new Set(d.cards.map(e => keyOf(e.n)).concat([keyOf(d.commander)], d.partner ? [keyOf(d.partner)] : [])),
    dis = new Set((d.dismissed || []).map(keyOf)),
    ok = c => c && !inDeck.has(c._k) && !dis.has(c._k) && legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && (!d.sets || !d.setsMust || inSets(c, d)),
    cols = c => [...landColors(c)].filter(z => ctx.ident.includes(z)).length,
    core = kind === 'plan' ? planJob(d) : null,
    nf = kind === 'need' ? needFix(d) : null, // a commander's unmet needs (ui/health.js)
    want = fixDown(kind) ? surplusWants(d, analyze(d), kind.slice(0, -4)) : null, // too many: what the spare ones go for
    job = want
      ? want.is
      : kind === 'need'
        ? c => !tags(c).land && !!nf && nf.is(c)
        : kind === 'landsUp'
        ? c => tags(c).land && !isBasic(c.n) && cols(c) >= 1
        : kind === 'mana'
          ? c => tags(c).land && cols(c) >= 2 && landSpeed(c) !== 'tapped'
          : kind === 'curve'
            ? c => !tags(c).land && c.cmc <= 2 && ['ramp', 'draw', 'removal', 'wipe'].some(r => tags(c).roles.has(r))
            : kind === 'plan'
              ? c => !!core && core.did(c)
            : kind === 'wins'
              ? c => !tags(c).land && isFinisher(c)
              : c => !tags(c).land && tags(c).roles.has(kind);
  const S0 = typeof strengthOn === 'function' && strengthOn(d),
    val = c => (S0 ? strValue(c, d, false) : baseScore(c, d, ctx).s),
    // well-played cards only (EDHREC rank or this commander's play rate), so the list holds real options, not every printed card
    edh = c => {
      const e = ctx.edh && edhOf(ctx.edh.map, c);
      return (e && e.inc >= 0.02) || (c.r && c.r < 8000);
    };
  return LIB.filter(c => ok(c) && job(c) && edh(c))
    .map(c => ({c, v: val(c)}))
    .sort((a, b) => b.v - a.v);
}
// the cards the deck can best spare for this fix: the weakest spells that do no job the deck is short of (lands for land fixes)
function fixCuts(d, kind) {
  const A = analyze(d),
    T = A.T,
    short = j => (A.roles[j] || 0) <= (T[j] || 0),
    S0 = typeof strengthOn === 'function' && strengthOn(d),
    val = c => (S0 ? strValue(c, d, false) : baseScore(c, d, ctxOf(d)).s),
    nf = kind === 'need' ? needFix(d) : null,
    core = kind === 'plan' ? planJob(d) : null,
    lands = kind === 'mana' || kind === 'landsDown',
    down = fixDown(kind) && !lands ? kind.slice(0, -4) : ''; // too many of a job: its own spare cards
  const L = d.cards
    .map(e => ({e, c: find(e.n)}))
    .filter(x => x.c && !x.e.l && (lands ? tags(x.c).land && (landSpeed(x.c) === 'tapped' || isBasic(x.c.n)) : !tags(x.c).land))
    .filter(x => lands || ![...tags(x.c).roles].some(r => ['ramp', 'draw', 'removal', 'wipe'].includes(r) && (r === kind || short(r))))
    .filter(x => !down || (tags(x.c).roles.has(down) && !CORE.has(x.c._n) && !(planGuard(d) && planCard(x.c, d))))
    .filter(x => kind !== 'curve' || x.c.cmc >= 5)
    .filter(x => (!nf || !nf.is(x.c)) && (!core || !core.did(x.c)))
    .map(x => ({n: x.e.n, c: x.c, v: val(x.c) - (lands && landSpeed(x.c) === 'tapped' ? 5 : 0)}))
    .sort((a, b) => a.v - b.v);
  return (lands ? L : offPlanFirst(worstFirst(L, d), d))
    .slice(0, 6)
    .map(x => x.n);
}
// how far the deck is from the target, in words and as a count
function fixNeed(d, key, kind) {
  const A = analyze(d),
    T = A.T;
  if (['ramp', 'draw', 'removal', 'wipe'].includes(kind)) {
    const have = A.roles[kind] || 0,
      want = T[kind] || 0;
    return {n: Math.max(1, want - have), t: 'You have ' + have + ' ' + FIX_GOAL[kind] + ' card' + (have === 1 ? '' : 's') + '; this deck wants about ' + want + '.'};
  }
  if (kind === 'plan') {
    const pc = planJob(d);
    return pc ? {n: Math.max(1, pc.want - pc.have), t: 'You have ' + pc.have + ' ' + (pc.have === 1 ? pc.one : pc.many) + '; this deck wants ' + pc.want + ' or more.'} : {n: 1, t: ''};
  }
  if (fixDown(kind)) {
    const m = ['Lands', 'Ramp'].includes(key) && d.format === 'commander' ? manaRead(A) : deckHealth(d, A, null).find(x => x.k === key) || {n: 1, have: 0, want: 0};
    return {n: Math.max(1, m.n), t: 'You have ' + m.have + ' ' + ('land' in m ? 'lands and ramp cards' : FIX_GOAL[kind.slice(0, -4)] + ' cards') + '; this deck wants about ' + m.want + '.', w: surplusWants(d, A, kind.slice(0, -4)).w};
  }
  if (kind === 'landsUp') return {n: Math.max(1, T.lands - A.lands), t: 'You have ' + A.lands + ' lands; this deck wants ' + T.lands + '.'};
  if (kind === 'curve') return {n: 2, t: 'The average mana value of your spells is ' + A.avg.toFixed(2) + '; under 3.3 plays smoothly.'};
  const H = (deckHealth(d, A, evalFor(d)) || []).find(x => x.k === key);
  return {n: kind === 'wins' ? 2 : 1, t: H ? key + ': ' + H.t + '.' : ''};
}
const GUIDE_TIERS = [
  {k: 'own', lab: 'Cards you own', note: 'Free: already in your collection.'},
  {k: 'cheap', lab: 'Under $2', note: 'Cheap and easy to find: cards at this price are usually printed often.'},
  {k: 'mid', lab: '$2 to $10', note: 'Good value.'},
  {k: 'top', lab: 'Over $10', note: 'The strongest choices; worth it only if you plan to keep the deck long.'}
];
function openHealthGuide(key) {
  const d = cur();
  if (!d || (!FIX_OF[key] && key !== 'Commander')) return;
  const kind = fixKindOf(d, key) || 'need',
    down = fixDown(kind);
  const own = ownSet(),
    P = fixPool(d, kind),
    cuts = fixCuts(d, kind),
    need = fixNeed(d, key, kind),
    tierOfC = c => (own.has(c._n) ? 'own' : c.p == null ? 'top' : c.p < 2 ? 'cheap' : c.p <= 10 ? 'mid' : 'top'),
    G = {};
  P.forEach(x => (G[tierOfC(x.c)] = G[tierOfC(x.c)] || []).push(x.c));
  S.guide = {key, cut: cuts[0] || null, cuts};
  // every card with its picture; what each does for this deck's power, swapped for the card to take out, is filled in after (guideGains)
  const row = c =>
    '<div class="gopt">' + cardHtml(c, true) + '<span class="fxch">' + ownChip(c.n, d) + '<span class="gpow" data-n="' + esc(c.n) + '"></span></span>' +
    (cuts.length ? '<button class="btn sm" data-act="guide-swap" data-n="' + esc(c.n) + '" aria-label="Swap in ' + esc(c.n) + '">Swap in</button>' : '') +
    '</div>';
  const group = t => {
    const L = G[t.k] || [];
    if (!L.length) return '';
    return (
      '<div class="grp gtier"><span class="lab">' + t.lab + ' · ' + L.length + '</span><small class="note">' + t.note + '</small>' +
      '<div class="ggrid">' + L.slice(0, 60).map(row).join('') + '</div>' +
      (L.length > 60 ? '<small class="note">The strongest 60 of ' + L.length + ' are shown.</small>' : '') +
      '</div>'
    );
  };
  const cutTxt = cuts.length
    ? '<p class="note" style="margin:4px 0 0">Take out, weakest first: ' +
      cuts.map((n, i) => '<button class="chip' + (i === 0 ? ' gold' : '') + '" data-act="guide-cut" data-n="' + esc(n) + '">' + esc(n) + '</button>').join(' ') +
      '<br>Swap in replaces the highlighted card; tap another to choose it.</p>'
    : '<p class="note" style="margin:4px 0 0">Every card in the deck already does a job it is short of, so add these in place of a card you like least.</p>';
  setModal(
    '<div class="panel full guide" role="dialog" aria-label="Fix ' + esc(key) + '"><div class="ph"><h2>Fix: ' + esc(key) + '</h2>' +
    '<button class="ico" data-act="close" aria-label="Close">×</button></div><div class="scroll">' +
    '<div class="tip warn" style="display:block"><b>' + esc(need.t) + '</b>' +
    '<p class="note" style="margin:4px 0 0">' +
    (down
      ? 'The fix: trade ' + need.n + ' of them for ' + esc(need.w) + '.'
      : 'The fix: add ' + need.n + ' ' + (FIX_GOAL[kind] || 'card') + (need.n === 1 ? ' card' : ' cards') + ', each in place of a card the deck can spare. ' + (FIX_WHY[kind] || '')) +
    '</p>' +
    cutTxt + '</div>' +
    (P.length
      ? '<p class="note">' + P.length + ' card' + (P.length === 1 ? '' : 's') + ' in your colors do this job. Any of them works; the strongest for this deck come first in each group.</p>' +
        GUIDE_TIERS.map(group).join('')
      : '<p class="note">No card in your colors does this job.</p>') +
    (FIX_ALT[kind] ? '<div class="grp"><span class="lab">Other ways around it</span><ul class="galt">' + FIX_ALT[kind].map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' : '') +
    '<div class="row"><button class="btn" data-act="guide-back">Back to Health</button></div>' +
    '</div></div>');
  $('#modal').hidden = false;
  guideGains(d);
}
// the power change of every card in the gallery for the card picked to go, a few at a time so the page stays quick
function guideGains(d) {
  const g = S.guide,
    tok = (guideGains.t = (guideGains.t || 0) + 1);
  if (!g || !g.cut || !(typeof strengthOn === 'function' && strengthOn(d)) || tags(find(g.cut)).land) return;
  const L = [...document.querySelectorAll('#modal .gpow')],
    cut = g.cut;
  const step = () => {
    if (tok !== guideGains.t || $('#modal').hidden || S.guide !== g || cur() !== d) return;
    for (const t0 = performance.now(); L.length && performance.now() - t0 < 12; ) {
      const el = L.shift();
      try {
        el.innerHTML = fxPow(powGain(d, cut, el.dataset.n, 1));
      } catch (e) {}
    }
    if (L.length) setTimeout(step, 0);
  };
  step();
}
// short panels, the deeper explanation one tap away (owner, 12 Dec: "each function having deeper explanation in a pop up")
const EXPLAIN = {
  power: ['Power', 'Power compares your deck with other versions of the same deck, made for your commander and plan. The weakest version sits near the bottom (5%) and the strongest, the Apex build, is 100%. The strongest version ignores price, so 100% always means the best this deck can be, but it keeps to your colors, sets, bracket and left-out cards. The number moves when your cards change. The Budget and Mid marks show the best builds at those prices.'],
  upset: ['Upgrade settings', 'These sliders only change which upgrades are suggested, never the deck itself or how it is scored. Stay on theme sits in the Build panel on the left because it also steers the deck when you generate or regenerate it. Money to spend on upgrades: type what you have or move the slider, and the upgrades that buy the most power for it are listed first, with one button to make them all. It is separate from the budget the deck was built with, and you can change it any time. Most a new card may cost: no suggestion costs more (cards you own always count as free). Stay on theme: from “strongest cards” (left) to “only cards that fit the deck’s plan” (right). Change a slider and the list updates; nothing in your deck changes until you press Swap or Apply.'],
  spend: ['Spend plan', 'The plan looks at the Budget, Mid and Apex card of every upgrade and picks the set that adds the most power without costing more than you have. Cards you own cost nothing. Each swap you make is taken off your money until you undo it; type a new amount to start again. “Apply these upgrades” makes exactly those swaps; you can also make them one at a time from the list.'],
  health: ['Health', 'Health checks the jobs every Commander deck needs: enough lands, ramp, card draw, removal and board wipes, a playable curve, mana that makes your colors on time, and ways to win. Each count is read against its target both ways: too many is off target too. Lands and ramp count together, as your mana. Extra cards that serve your plan are never counted as too many. Great is on target. Good is a little off it and fine as it is. Okay is far enough off to notice when you play. Bad means the deck doesn’t work yet. Your deck is as healthy as its weakest check. Fixing problems raises power too. “More” shows all the cards in your colors that solve it, the ones you own first and then the cheapest, plus other ways around the problem.']
};
function explainBtn(k) {
  return '<button class="ico explain" data-act="explain" data-v="' + k + '" aria-label="What is ' + esc(EXPLAIN[k][0]) + '?" title="What is this?">?</button>';
}
function openExplain(k) {
  const x = EXPLAIN[k];
  if (!x) return;
  const back = !$('#modal').hidden && S.deckPop ? '<button class="btn" data-act="explain-back">Back</button>' : '';
  S.explainBack = !!back;
  setModal(
    '<div class="panel" role="dialog" aria-label="' + esc(x[0]) + '"><div class="ph"><h2>' + esc(x[0]) + '</h2>' +
    '<button class="ico" data-act="close" aria-label="Close">×</button></div><div class="scroll"><p>' + esc(x[1]) + '</p>' +
    '<div class="row">' + (back || '<button class="btn pri" data-act="close">Got it</button>') + '</div></div></div>');
  $('#modal').hidden = false;
}
