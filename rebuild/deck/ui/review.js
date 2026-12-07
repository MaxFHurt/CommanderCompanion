// ===== V4 Phases 06-07: the Review tab of an unsaved deck, Refill to 100 and the Confirm & Save sheet =====
// Engine side: engine/review.js (state on entries: e.rv, e.l; reviewOut, refillPlan, reviewSummary). handleAct passes every
// rv-* action here first (reviewAct). Wording and layout picked under the roadmap rule; results come from the engine.
(function rvStyle() {
  if (typeof document === 'undefined' || document.getElementById('rv-style')) return;
  const s = document.createElement('style');
  s.id = 'rv-style';
  s.textContent =
    '.rvhead{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}.rvhead .lab{flex:1 1 160px;margin:0}' +
    '.rvf{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.rvf .btn.on{outline:2px solid var(--violet,#8a5cf6);outline-offset:-2px}' +
    '#rvrows{flex-direction:column;flex-wrap:nowrap;align-items:stretch}.rvrow{box-sizing:border-box;width:100%;flex:0 0 auto;display:grid;grid-template-columns:44px 1fr;gap:4px 10px;padding:8px 4px;border-bottom:1px solid var(--line,#2a1f4a)}' +
    '.rvrow>*{min-width:0}.rvrow img{width:44px;height:32px;object-fit:cover;border-radius:4px;grid-row:span 2}.rvrow .nmb{cursor:pointer;font-weight:600;overflow-wrap:anywhere}' +
    '.rvrow .rvtop{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.rvrow .why{font-size:12px;opacity:.8;flex-basis:100%}' +
    '.rvrow .rvacts{grid-column:2;display:flex;flex-wrap:wrap;gap:6px}.rvrow .rvacts .btn{padding:4px 10px;min-height:32px}' +
    '.rvrow.ok{background:color-mix(in srgb,#1f7a4a 10%,transparent)}.rvrow.locked{background:color-mix(in srgb,#8a6a26 10%,transparent)}' +
    '.rvsum{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:6px 0 12px}.rvsum dt{opacity:.75}.rvsum dd{margin:0}' +
    '.rvsum ul{margin:0;padding-left:18px}';
  document.head.appendChild(s);
})();
// A saved deck the player kept as unfinished at Confirm & Save (short, not legal or with conflicts) and hasn't confirmed since.
const rvUnfinished = d => !!(d && d.review && d.review.state === 'unfinished');
const RV_FILTERS = [
  ['all', 'All'],
  ['todo', 'To review'],
  ['new', 'New'],
  ['ok', 'Accepted'],
  ['locked', 'Locked'],
  ['buy', 'Not owned']
];
// The owned cards for the review (free under the budget) and, when the build is owned only (Architect collection level 4),
// the only cards refill may add.
function rvOwnOnly(d) {
  const k = contractOf(d);
  return k && k.collection && k.collection.level === 4 ? ownSet() : null;
}
function rvRows(d) {
  const f = S.rvF || 'all',
    own = ownSet();
  return d.cards.filter(e => {
    const c = find(e.n);
    if (c && isBasic(c.n)) return f === 'all';
    if (f === 'all') return true;
    if (f === 'buy') return !(c && own.has(c._n));
    return reviewState(e) === f;
  });
}
function reviewPanel(d, A) {
  const C = reviewCounts(d),
    own = ownSet(),
    open = Math.max(0, A.T.size - A.size),
    rows = rvRows(d),
    R = reviewOf(d),
    notOwned = d.cards.filter(e => {
      const c = find(e.n);
      return c && !isBasic(c.n) && !own.has(c._n);
    }).length,
    num = {all: C.cards, todo: C.todo, new: C.new, ok: C.ok, locked: C.locked, buy: notOwned};
  const row = e => {
    const c = find(e.n),
      st = reviewState(e),
      owned = c && own.has(c._n),
      basic = c && isBasic(c.n),
      why = R.why[e.n];
    return (
      '<div class="rvrow ' +
      st +
      '">' +
      (c ? '<img alt="" src="' + artFor(c, e) + '">' : '<span></span>') +
      '<div class="rvtop"><span class="nmb" role="button" tabindex="0" data-act="card" data-n="' +
      esc(e.n) +
      '" title="Details and printings">' +
      (e.q > 1 ? e.q + '× ' : '') +
      esc(e.n) +
      '</span>' +
      (st === 'new' ? '<span class="chip gold">New suggestion</span>' : '') +
      (st === 'ok' ? '<span class="chip good">Accepted</span>' : '') +
      (st === 'locked' ? '<span class="chip gold">Locked</span>' : '') +
      (basic ? '' : owned ? '<span class="chip good">Owned</span>' : '<span class="chip">' + money(c) + '</span>') +
      (lacks(d, e.n) ? '<span class="chip warn">Buy List</span>' : '') +
      (typeof printChipsHtml === 'function' ? printChipsHtml(d, e) : '') + // Phase 08 printing chips (engine/universes.js, ui/printing.js)
      (why ? '<span class="why">' + esc(why) + '</span>' : '') +
      '</div>' +
      (basic
        ? ''
        : '<div class="rvacts">' +
          (e.l
            ? ''
            : '<button class="btn sm' +
              (st === 'ok' ? ' pri' : '') +
              '" data-act="rv-ok" data-n="' +
              esc(e.n) +
              '">' +
              (st === 'ok' ? 'Accepted ✓' : 'Accept') +
              '</button>') +
          '<button class="btn sm" data-act="rv-lock" data-n="' +
          esc(e.n) +
          '">' +
          (e.l ? 'Unlock' : 'Lock') +
          '</button>' +
          (e.l
            ? ''
            : '<button class="btn sm" data-act="no-have" data-n="' +
              esc(e.n) +
              '" title="Cards that do the same job, measured in your deck">Replace</button>' +
              (owned
                ? ''
                : '<button class="btn sm" data-act="rv-nohave" data-n="' +
                  esc(e.n) +
                  '">I don’t own this</button><button class="btn sm" data-act="rv-own" data-n="' +
                  esc(e.n) +
                  '">I own this</button>') +
              '<button class="btn sm danger" data-act="rv-out" data-n="' +
              esc(e.n) +
              '" title="Take it out; it won’t be suggested again for this deck">Remove</button>') +
          '</div>') +
      '</div>'
    );
  };
  return (
    '<div class="rvhead"><span class="lab">' +
    A.size +
    ' of ' +
    A.T.size +
    ' cards · ' +
    C.todo +
    ' to review · ' +
    (C.ok + C.locked) +
    ' kept' +
    (C.new ? ' · ' + C.new + ' new' : '') +
    '</span><button class="btn' +
    (open ? ' pri' : '') +
    '" data-act="rv-refill"' +
    (open ? '' : ' disabled') +
    ' title="Find cards for the open slots that restore what the removed cards did, inside your build’s rules and budget">Refill to ' +
    A.T.size +
    (open ? ' (' + open + ' open)' : '') +
    '</button><button class="btn' +
    (open ? '' : ' pri') +
    '" data-act="confirm-open">Confirm &amp; Save…</button></div>' +
    '<div class="rvf" role="group" aria-label="Show">' +
    RV_FILTERS.map(
      ([k, l]) =>
        '<button class="btn sm' + ((S.rvF || 'all') === k ? ' on' : '') + '" data-act="rv-filter" data-v="' + k + '">' + l + ' ' + num[k] + '</button>'
    ).join('') +
    '</div>' +
    (rows.length && (S.rvF || 'all') !== 'all'
      ? '<div class="row"><button class="btn sm" data-act="rv-bulk" data-v="ok">Accept all shown</button><button class="btn sm" data-act="rv-bulk" data-v="lock">Lock all shown</button><button class="btn sm" data-act="rv-bulk" data-v="todo">Back to review</button></div>'
      : '') +
    '<div class="scroll rows" id="rvrows" data-keep>' +
    (rows.length ? rows.map(row).join('') : '<p class="note">Nothing here.</p>') +
    '</div>'
  );
}
// "I don't own this": the four ways on (directive section 20).
function openRvNoHave(d, n) {
  $('#modal').innerHTML =
    '<div class="panel" role="dialog" aria-label="You don’t own ' +
    esc(n) +
    '"><div class="ph"><h2>You don’t own ' +
    esc(n.split(' // ')[0]) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<div class="col" style="display:grid;gap:8px">' +
    '<button class="btn" data-act="rv-nh" data-v="buy" data-n="' +
    esc(n) +
    '">Keep it and add it to the Buy List</button>' +
    '<button class="btn" data-act="no-have" data-n="' +
    esc(n) +
    '">Replace it with a cheaper card that does the same job</button>' +
    '<button class="btn" data-act="no-have" data-n="' +
    esc(n) +
    '">Replace it with a card you own (listed first)</button>' +
    '<button class="btn" data-act="rv-nh" data-v="later" data-n="' +
    esc(n) +
    '">Remove it and refill later</button></div></div>';
  $('#modal').hidden = false;
}
// After a refill that came up short: the conflict and the player's choices (never decided for them).
function openRvShort(d, P) {
  $('#modal').innerHTML =
    '<div class="panel" role="dialog" aria-label="Refill"><div class="ph"><h2>Refill to ' +
    (analyze(d).T.size || 100) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    (P.adds.length ? '<p class="note">Added ' + P.adds.reduce((s, a) => s + a.q, 0) + ' cards for review.</p>' : '') +
    P.conflicts
      .map(
        x =>
          '<p>' +
          esc(x.text) +
          '</p><div class="col" style="display:grid;gap:8px">' +
          x.choices.map(c => '<button class="btn" data-act="rv-choice" data-v="' + esc(c.id) + '">' + esc(c.label) + '</button>').join('') +
          '</div>'
      )
      .join('') +
    '</div>';
  $('#modal').hidden = false;
}
function rvRefill(d, o) {
  const k = d.contract && d.contract.v === 2,
    own0 = typeof ARCH_OWN !== 'undefined' ? ARCH_OWN : null;
  if (k) ARCH_OWN = ownSet();
  let P;
  try {
    P = refillPlan(d, Object.assign({own: ownSet(), ownOnly: rvOwnOnly(d)}, o || {}));
  } finally {
    if (k) ARCH_OWN = own0;
  }
  return P;
}
// The Confirm & Save sheet (directive section 22). A complete legal deck saves as confirmed; anything else can stay a draft
// or be saved as an unfinished deck, never as a finished Commander deck.
function openConfirm(d) {
  const X = reviewSummary(d, ownSet()),
    li = a => (a.length ? '<ul>' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<span class="note">None</span>'),
    $$ = x => '$' + (+x || 0).toFixed(2);
  const rules = X.rules.length
    ? li(X.rules.map(r => (r.level === 4 ? 'Required: ' : 'Preferred: ') + r.label + ' (' + r.types.join(', ') + ') ' + r.pass + ' of ' + r.of + ' cards' + (r.off.length && r.level === 4 ? ' · breaks it: ' + r.off.slice(0, 5).join(', ') : '')))
    : '<span class="note">No set or universe rules</span>';
  $('#modal').innerHTML =
    '<div class="panel" role="dialog" aria-label="Confirm and save" id="confirm-pop"><div class="ph"><h2>Confirm &amp; Save</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<dl class="rvsum">' +
    '<dt>Deck</dt><dd>' + esc(X.name || '') + '</dd>' +
    '<dt>Commander</dt><dd>' + esc(X.commander || '—') + '</dd>' +
    '<dt>Strategy</dt><dd>' + esc(X.strategy.join(' › ') || 'Not set') + '</dd>' +
    '<dt>Cards</dt><dd>' + X.count + ' of ' + X.size + (X.review.todo ? ' · ' + X.review.todo + ' not reviewed yet' : '') + (X.review.new ? ' · ' + X.review.new + ' new suggestions' : '') + '</dd>' +
    '<dt>Legality</dt><dd>' + (X.legal ? '<span class="chip good">Legal</span>' : '<span class="chip bad">Not legal</span>' + li(X.issues.slice(0, 6))) + '</dd>' +
    '<dt>Deck value</dt><dd>' + $$(X.value) + '</dd>' +
    '<dt>Cost to complete</dt><dd>' + $$(X.toBuy) + ' · ' + X.owned + ' owned, ' + X.missing + ' to buy</dd>' +
    '<dt>Budget</dt><dd>' + esc(X.budget.text) + (X.budget.set ? (X.budget.ok ? ' <span class="chip good">Within</span>' : ' <span class="chip bad">Over</span>') : '') + '</dd>' +
    '<dt>Sets and universes</dt><dd>' + rules + '</dd>' +
    '<dt>Printings</dt><dd class="note">' + esc(X.printings) + '</dd>' +
    '<dt>Ways to win</dt><dd>' + li(X.wins) + '</dd>' +
    '<dt>Weak spots</dt><dd>' + li(X.weak) + '</dd>' +
    '<dt>Unresolved</dt><dd>' + li(X.conflicts) + '</dd>' +
    '</dl><div class="row" style="justify-content:flex-end;gap:8px;flex-wrap:wrap">' +
    '<button class="btn" data-act="close">Keep reviewing</button>' +
    (X.ready
      ? '<button class="btn pri" data-act="rv-confirm" data-v="ok">Confirm &amp; Save</button>'
      : '<button class="btn" data-act="rv-confirm" data-v="unfinished" title="Saved to your decks, marked unfinished: not a complete legal Commander deck">Save as unfinished</button>') +
    '</div></div>';
  $('#modal').hidden = false;
}
// rv-* and confirm-* actions. Returns true when handled (handleAct then stops).
function reviewAct(act, v, n, d) {
  if (act === 'rv-finish' && v) {
    // a deck saved as unfinished: back to its Review tab (Refill to 100, Confirm)
    handleAct('open-deck', v);
    S.tab = 'review';
    S.rvF = 'all';
    render();
    return true;
  }
  if (act === 'confirm-open' && v) {
    // from the Decks page: open that unsaved deck first, then the sheet
    handleAct('draft-open', v);
    if (cur()) openConfirm(cur());
    return true;
  }
  if (!d) return false;
  const done = (msg, keepModal) => {
    touch();
    render();
    if (!keepModal) $('#modal').hidden = true;
    if (msg) toast(msg);
    return true;
  };
  switch (act) {
    case 'rv-filter':
      S.rvF = v || 'all';
      render();
      return true;
    case 'rv-ok': {
      const e = entryOf(d, n);
      if (!e) return true;
      if (e.rv === 'ok') delete e.rv;
      else e.rv = 'ok';
      return done();
    }
    case 'rv-lock': {
      const e = entryOf(d, n);
      if (!e) return true;
      e.l = !e.l;
      return done();
    }
    case 'rv-bulk': {
      const names = rvRows(d)
        .filter(e => !isBasic(e.n))
        .map(e => e.n);
      if (v === 'lock') reviewSet(d, names, 'lock');
      else if (v === 'ok') reviewSet(d, names.filter(x => !entryOf(d, x).l), 'ok');
      else {
        reviewSet(d, names, 'unlock');
        reviewSet(d, names, '');
      }
      return done((v === 'lock' ? 'Locked ' : v === 'ok' ? 'Accepted ' : 'Back to review: ') + names.length + ' cards.');
    }
    case 'rv-out':
      if (!reviewOut(d, n)) return true;
      return done('Removed ' + n + '. Refill to 100 replaces what it did.');
    case 'rv-own':
      libAdd(n, 1);
      return done(n + ' marked as owned (added to your collection).');
    case 'rv-nohave':
      openRvNoHave(d, n);
      return true;
    case 'rv-nh':
      if (v === 'buy') {
        $('#modal').hidden = true;
        handleAct('lack', '', n);
        return true;
      }
      reviewOut(d, n);
      return done('Removed ' + n + '. Refill to 100 replaces what it did.');
    case 'rv-refill': {
      const P = rvRefill(d);
      S.rvF = P.adds.length ? 'new' : S.rvF;
      touch();
      render();
      if (P.conflicts.length) openRvShort(d, P);
      else toast(P.adds.length ? 'Added ' + P.adds.reduce((s, a) => s + a.q, 0) + ' cards for review (shown as New).' : 'The deck is already full.');
      return true;
    }
    case 'rv-choice': {
      const k = d.contract && d.contract.v === 2 ? d.contract : null;
      if (v === 'basics') return done('Added ' + refillBasics(d) + ' basic lands.');
      if (v === 'allow-rejected') {
        const P = rvRefill(d, {allowRejected: true});
        touch();
        render();
        if (P.conflicts.length) openRvShort(d, P);
        else $('#modal').hidden = true;
        return true;
      }
      if (!k) return true;
      if (v === 'budget-up' && k.budget && k.budget.total) k.budget.total = Math.ceil(k.budget.total * 1.1);
      if (v === 'flex' && k.budget) k.budget.adherence = 'flexible';
      if (v === 'own-relax' && k.collection) k.collection.level = 3;
      if (v === 'relax') (k.sources || []).forEach(r => r.level === 4 && (r.level = 3));
      const P = rvRefill(d);
      touch();
      render();
      if (P.conflicts.length) openRvShort(d, P);
      else {
        $('#modal').hidden = true;
        toast('Build rule changed; added ' + P.adds.reduce((s, a) => s + a.q, 0) + ' cards for review.');
      }
      return true;
    }
    case 'confirm-open':
      openConfirm(d);
      return true;
    case 'rv-confirm': {
      const R = reviewOf(d);
      R.state = v === 'ok' ? 'confirmed' : 'unfinished';
      R.confirmedAt = Date.now();
      if (v === 'ok') d.cards.forEach(e => e.rv === 'new' && (e.rv = 'ok'));
      if (typeof prtFreeze === 'function') prtFreeze(d); // Phase 08: on-theme printings picked for the budget become the deck's own
      $('#modal').hidden = true;
      if (d === S.draft) handleAct('draft-save');
      else done(v === 'ok' ? 'Confirmed ' + d.name + '.' : '');
      return true;
    }
  }
  return false;
}
