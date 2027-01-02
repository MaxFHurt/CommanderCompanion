// ---------- views ----------
// The top bar never runs off the screen (owner's iPhone, 10 Nov: Profile was cut off sideways). Whatever the screen and its
// safe areas, if the buttons do not fit on one line the labels go and the icons stay (each button keeps its name for screen
// readers); if even the icons do not fit, the "Deck Builder" title goes too.
function fitNav() {
  const top = document.querySelector('header.top');
  if (!top) return;
  top.classList.remove('tight', 'tighter');
  const over = () => {
    const r = top.getBoundingClientRect(),
      vv = window.visualViewport,
      vw = Math.min(document.documentElement.clientWidth, vv ? vv.width : Infinity),
      bs = top.querySelectorAll('button');
    if (top.scrollWidth > top.clientWidth + 1 || r.right > vw + 1) return true;
    for (const x of bs) {
      const q = x.getBoundingClientRect();
      if (q.width && (q.right > Math.min(r.right, vw) + 1 || q.left < Math.max(r.left, 0) - 1)) return true;
    }
    // the logo / title must not run into the buttons either (iPad portrait: they overlapped though nothing left the screen)
    const br = top.querySelectorAll('.brand img, .brand b');
    for (const e of br) {
      const a = e.getBoundingClientRect();
      if (!a.width || !a.height) continue;
      for (const x of top.querySelectorAll('.nav button')) {
        const q = x.getBoundingClientRect();
        if (q.width && a.left < q.right - 1 && a.right > q.left + 1 && a.top < q.bottom - 1 && a.bottom > q.top + 1) return true;
      }
    }
    return false;
  };
  if (over()) top.classList.add('tight');
  if (over()) top.classList.add('tighter');
  // the home pill is as tall as the other buttons (its width follows from that height)
  const ob = top.querySelector('.nav button:not(.cc-home)'), oh = ob ? ob.getBoundingClientRect().height : 0;
  if (oh) top.style.setProperty('--nh', Math.round(oh) + 'px');
}
function navHtml() {
  const b = (v, label, name) =>
    '<button data-act="nav" data-v="' +
    v +
    '" aria-label="' +
    (name || label) +
    '"' +
    (S.view === v ? ' aria-current="page"' : '') +
    '>' +
    SVG[v] +
    '<span class="nl">' +
    label +
    '</span></button>';
  $('#nav-l').innerHTML =
    '<button data-act="cc-home" class="cc-home" aria-label="Commander Companion home"><img src="../assets/img/ui/home.webp" alt="Home"></button>' +
    // the app home's names; narrow screens drop only "a Deck" and "Card" (Phase 15: "Decks" and "Buy" read as other things)
    b('deck', 'Build<span class="xs-hide md-hide">&nbsp;a&nbsp;Deck</span>', 'Build a deck') +
    b('decks', 'My Decks', 'My decks') +   // may take two lines on an upright phone
    b('library', '<span class="nl-long">Collection</span>', 'Collection') +
    b('search', '<span class="xs-hide md-hide">Card&nbsp;</span>Search', 'Card search') +
    b('buy', 'Buy&nbsp;List', 'Buy list');
  $('#nav-r').innerHTML = b('profile', 'Profile');
  // The header plate (visual rebuild) carries the screen's live title; a long deck name is cut short there and is shown in
  // full as the tooltip and in the deck's name box.
  const d = S.view === 'decks' && S.open && cur(),
    title = d
      ? d.name || 'Deck'
      : {decks: 'My Decks', deck: 'Build a Deck', search: 'Card Search', buy: 'Buy List', library: 'Collection', profile: 'Profile & Backups'}[S.view] ||
        'Deck Builder',
    tb = $('.brand b');
  if (tb && tb.textContent !== title) tb.textContent = title;
  if (tb) tb.title = title;
  document.documentElement.dataset.route = d ? 'deck-' + (S.tab || 'list') : S.view;
  fitNav();
  let u = $('#undo-fab');
  if (!u) {
    u = document.createElement('button');
    u.id = 'undo-fab';
    u.dataset.act = 'undo';
    document.body.appendChild(u);
  }
  // in a deck the Undo button sits in the deck's bar, next to Save deck (owner, 19 Oct): the floating one is for the other screens
  const last = UNDO.stack[UNDO.stack.length - 1],
    inDeck = S.view === 'decks' && S.open && !!cur();
  u.hidden = !last || inDeck;
  document.body.classList.toggle('has-fab', !u.hidden);
  u.innerHTML = SVG.undo + '<span>Undo</span>';
  u.setAttribute('aria-label', last ? 'Undo: ' + (last.label || 'last change') : 'Undo');
  u.title = last ? 'Undo: ' + (last.label || 'last change') : '';
}
// Phones only (shown by the phone layout rules in index.html; hidden on iPad and desktop): one Continue card for the deck
// you last opened, at the top of My Decks.
function recentIds() {
  const L = lsGet('dc.recent');
  return Array.isArray(L) ? L : [];
}
function recentAdd(id) {
  if (!id) return;
  lsSet('dc.recent', [id].concat(recentIds().filter(x => x !== id)).slice(0, 8));
}
function continueHtml() {
  const D = S.profile.decks.filter(d => !d.example),
    ids = recentIds(),
    byId = new Map(D.map(d => [d.id, d]));
  const order = ids
    .map(i => byId.get(i))
    .filter(Boolean)
    .concat(D.filter(d => !ids.includes(d.id)));
  if (!order.length) return '';
  const d0 = order[0],
    c0 = find(d0.commander),
    A0 = analyze(d0),
    p0 = powRead(d0, A0); // its score (ui/deckscore.js)
  return (
    '<section class="continue phone-only"><button class="tile" data-act="open-deck" data-v="' +
    d0.id +
    '"><img alt="" src="' +
    artFor(c0 || {n: d0.name, t: 'Enchantment', o: '', ci: d0.colors || []}, c0 && d0.cmdPid ? {pid: d0.cmdPid} : undefined) +
    '"><div class="tb"><small class="lab" style="margin:0">Continue</small><h3>' +
    esc(d0.name) +
    '</h3><p>' +
    esc(d0.commander || (d0.format === 'standard' ? 'Standard' : 'No commander yet')) +
    ' · ' +
    A0.size +
    ' / ' +
    A0.T.size +
    (p0 && p0.p != null ? ' · Power ' + p0.p + '%' : '') +
    '</p></div></button>' +
    '</section>'
  );
}
// More… on a saved deck's bar (V4 Phase 11): Duplicate, Share link, Compare, History and Delete deck, in a small pop-up.
function deckMoreHtml(id) {
  let dk;
  const row = (act, label, note, cls) =>
    '<button class="btn' +
    (cls ? ' ' + cls : '') +
    '" data-act="' +
    act +
    '" data-v="' +
    esc(id) +
    '"><b>' +
    label +
    '</b><small>' +
    note +
    '</small></button>';
  const top = '<div class="panel" role="dialog" aria-label="Deck actions" id="deck-more"><div class="ph"><h2>Deck actions</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' + deckCodeHtml((S.profile.decks || []).concat(S.draft || []).find(x => x.id === id)) + '<div class="morelist">',
    exp = row('export-open', 'Export list', 'Copy or download the decklist as text, for other sites and apps');
  // an unsaved deck can be exported too (owner, 28 Dec: "i cant export until i save")
  if (S.draft && S.draft.id === id) return top + row('deck-rename', 'Rename', 'Change this deck’s name') + exp + row('draft-discard', 'Discard', 'Asks you first', 'danger') + '</div></div>';
  return (
    top +
    row('deck-rename', 'Rename', 'Change this deck’s name') +
    row('dup-deck', 'Duplicate', 'A copy of this deck to try changes on') +
    (UP.arch && (dk = (S.profile.decks || []).find(x => x.id === id)) && dk.format === 'commander' && dk.commander ? row('arch-again', 'Build another like this', 'A new deck from this one’s recipe, adjusted for your changes') : '') +
    exp + // moved from the Decklist tab (owner, 14 Dec)
    row('share-open', 'Share link', 'A link that opens this list on any device') +
    row('cmp-open', 'Compare', 'Side by side with another deck or an earlier version') +
    row('hist-open', 'Version history', 'Earlier versions of this deck; restore any of them') +
    row('del-deck', 'Delete deck', 'Asks you first', 'danger') +
    '</div></div>'
  );
}
function openDeckMore(id) {
  setModal(deckMoreHtml(id));
  $('#modal').hidden = false;
}
// How the Deck Builder works (the three steps from the retired Deck Builder home page, V4 Phase 11): folded under My Decks.
function howHtml() {
  return (
    '<details class="panel how"><summary><b>How the Deck Builder works</b></summary><ol class="steps"><li><b>Get a deck in.</b> Generate one, load a precon, or paste your own list.</li><li><b>Set the build.</b> Rank the mechanics that matter and pick your colors. For Commander, the deck follows what your commander does.</li><li><b>Follow the upgrade paths.</b> Every card shows its strongest upgrade (Apex) and cheaper cards that do the same job (Mid under $12, Budget under $3), and how far along it already is.</li></ol></details>'
  );
}
// Upgrades | Versions and Buy List | Collection: one tab each, with a two-way switch at the top (owner, 14 Dec, fewer tabs)
function deckSub(d, tab) {
  const sw = (a, b) =>
    '<div class="seg2" role="tablist" aria-label="Show">' +
    [a, b]
      .map(([k, l, note]) => '<button class="btn sm' + (tab === k ? ' pri' : '') + '" data-act="tab" data-v="' + k + '" role="tab" aria-selected="' + (tab === k) + '" title="' + esc(note) + '">' + l + '</button>')
      .join('') +
    '</div>';
  if ((tab === 'up' || tab === 'ver') && typeof versionsPanel === 'function' && verOk(d))
    return sw(['up', 'Card by card', 'Swap single cards for stronger ones'], ['ver', 'Whole-deck versions', 'Budget, Mid and Apex versions of the whole deck']);
  if (tab === 'buy' || tab === 'lib')
    return sw(['buy', 'Cards to buy', 'What this deck’s upgrades would cost'], ['lib', 'My collection' + (libCount() ? ' · ' + libCount().toLocaleString() : ''), 'Every card you own, shared by all your decks']);
  return '';
}
// One plain sentence at the top of each deck tab saying what it is for (owner, 14 Dec: "a bunch of unexplained functions, give
// them explanations and reorganize the workflow so that it makes sense")
function tabIntro(d, tab, A) {
  const open = Math.max(0, A.T.size - A.size),
    t = {
      list: 'Every card in this deck. Tap a card to see it, swap it or take it out.',
      find: open
        ? 'Find cards to add. Only cards that fit this deck’s colors are shown. ' + open + ' open slot' + (open === 1 ? '' : 's') + '.'
        : 'Find cards to add. Only cards that fit this deck’s colors are shown. The deck is full, so Swap in… asks which card to take out.',
      stats: 'How strong this deck is and why. Nothing on this tab changes the deck.',
      up: 'Stronger cards for this deck, one swap at a time, within the spending limits below. Nothing changes until you tap Swap.',
      buy: 'What you would buy for this deck’s upgrades: a few choices for each card. Cards you own are left out.'
    }[tab];
  return t ? '<p class="note tabintro">' + t + '</p>' : '';
}
// The last tile of the Decks grid: a new deck, through the Builder (generate, precon, import or empty).
const newTile = () =>
  '<div class="tilewrap"><button class="tile newdeck" data-act="nav" data-v="deck" aria-label="New deck"><span class="plus" aria-hidden="true">+</span><div class="tb"><h3>New deck</h3><p>Generate one, load a precon, import a list or start empty.</p></div></button></div>';
function viewDecks() {
  const P = S.profile,
    od = S.open ? cur() : null;
  if (od) {
    const A = analyze(od),
      isDraft = od === S.draft,
      narrow = isNarrow();
    let tab = S.tab || (narrow && !isAimed(od) ? 'build' : 'list');
    if (!narrow && tab === 'build') tab = 'list';
    // the per-card Review tab is gone (owner, 12 Dec: "Reviewing each card sucks. Remove that function"); a new deck opens on
    // its Decklist and Confirm & Save saves it as it is
    const canReview = false;
    if (tab === 'review') tab = 'list';
    if (tab === 'health' && !healthOn(od)) tab = S.tab = 'list'; // nothing to check yet
    // every Commander deck on this page has upgrade settings (engine/strength.js upSetOf), set in its Build panel
    // a deck from before them starts at the default, Lean on theme, which weighs fit as upgrades did before the slider (its picks stay the same)
    if (od.format === 'commander' && od.commander && !od.upSet && typeof UPSET_DEF !== 'undefined') od.upSet = Object.assign({}, UPSET_DEF, {theme: UPSET_DEF.theme});
    const hasPlan = od.plan && od.plan.length,
      R = isAimed(od) && !hasPlan ? recsFor(od) : null,
      // no number while the page still says "Thinking…" (score check or whole-card search running): it lists no card yet
      nUp = hasPlan ? od.plan.length : R && !R.pending && !(R.pool && !R.poolDone) ? upCardCount(R, od) : 0;
    const build = aimPanel(od, A.ctx)
      .replace('<section class="panel aimp">', '<section class="panel aimp"><div class="scroll" id="bscroll" data-keep>')
      .replace(/<\/section>$/, upSetHtml(od, 'build') + '</div>' + buildFoot(od) + '</section>');
    const tb = (k, label, cls) =>
      '<button class="tab' +
      (tab === k || (k === 'up' && tab === 'ver') ? ' on' : '') +
      (cls || '') +
      '" data-act="tab" data-v="' +
      k +
      '" role="tab" aria-selected="' +
      (tab === k || (k === 'up' && tab === 'ver') || (k === 'buy' && tab === 'lib')) +
      '">' +
      label +
      '</button>';
    return (
      '<div class="row bar"><button class="btn" data-act="deck-back" title="Back to all your decks">← My Decks</button>' +
      (isDraft
        ? '<span class="chip warn">Not in My Decks yet</span>' + saveNoteBox() + '<button class="btn pri" data-act="confirm-open">Confirm &amp; Save…</button>' +
          undoBtn() +
          '<button class="btn" data-act="deck-more" data-v="' +
          esc(od.id) +
          '" aria-haspopup="dialog">More…</button>'
        : saveNoteBox() +
          (rvUnfinished(od) ? '<span class="chip warn">Unfinished</span><button class="btn pri" data-act="confirm-open">Confirm…</button>' : '') +
          undoBtn() +
          '<button class="btn pri" data-act="test-deck" data-v="' +
          od.id +
          '" title="Play a game with this deck against the practice bot">Test Deck</button>' +
          '<button class="btn" data-act="im-open" title="Find weak spots and propose changes to compare before applying">Improve…</button>' +
          // V4 Phase 11 (owner, 6 Dec): the less used deck actions sit in one More menu (openDeckMore)
          '<button class="btn" data-act="deck-more" data-v="' +
          od.id +
          '" aria-haspopup="dialog">More…</button>') +
      '</div>' +
      // notes never sit inside the button bar: it is one row that doesn't wrap on a phone (owner, 27 Dec)
      (isDraft && typeof archOverHtml === 'function' ? archOverHtml(od) : '') +
      manaWarnHtml(od, A) +
      '<div class="work">' +
      (narrow ? '' : build) +
      '<section class="panel pane"><div class="tabs" role="tablist">' +
      (narrow ? tb('build', 'Build') : '') +
      (canReview ? tb('review', 'Review' + (reviewCounts(od).todo + reviewCounts(od).new ? ' <em>' + (reviewCounts(od).todo + reviewCounts(od).new) + '</em>' : '')) : '') +
      tb('list', 'Decklist <em>' + A.size + '</em>') +
      tb('find', 'Card search') + // owner, 12 Dec 2026: finding cards to add has its own tab (ui/cardsearch.js)
      tb('stats', 'Build stats') +
      (healthOn(od) ? tb('health', healthTabLabel(od, A)) : '') + // owner, 28 Dec 2026: every health check and its fixes (ui/health.js)
      tb(
        'up',
        'Upgrades' +
          (nUp
            ? ' <em title="' +
              nUp +
              (hasPlan ? ' cards to add' : ' card' + (nUp === 1 ? '' : 's') + ' in this deck with a suggested replacement') +
              '">' +
              nUp +
              (hasPlan ? '' : ' card' + (nUp === 1 ? '' : 's')) +
              '</em>'
            : '')
      ) +
      // owner, 14 Dec ("All three": fewer tabs): Versions sits inside Upgrades and Collection inside Buy List, each behind a
      // two-way switch at the top of the tab (deckSub); S.tab 'ver' and 'lib' still open them
      tb('buy', 'Buy List', tab === 'lib' ? ' on' : '') +
      tb('hist', 'Version history') + // owner, 26 Dec 2026: its own tab, not only a row in More… (ui/history.js)
      '</div>' +
      deckSub(od, tab) +
      (tab === 'review'
        ? reviewPanel(od, A)
        : tab === 'build'
        ? build.replace('<section class="panel aimp">', '<div class="inpane">').replace(/<\/section>$/, '</div>')
        : tab === 'find'
          ? csDeckPanel(od)
        : tab === 'health'
          ? healthPanel(od, A)
        : tab === 'hist'
          ? historyPanel(od, isDraft)
        : tab === 'ver' && typeof versionsPanel === 'function'
          ? '<div class="inpane vpane">' + versionsPanel(od) + '</div>'
        : tab === 'up'
          ? upPanel(od, A)
          : tab === 'stats'
            ? upPanel(od, A, 'stats')
            : tab === 'buy'
              ? buyPanel(od)
              : tab === 'lib'
                ? libPanel(od)
                : listPanel(od, A)) +
      '</section></div>'
    );
  }
  const owners = [...new Set(players().concat(P.decks.map(playerOf).filter(Boolean)))];
  // a filter for a player who is no longer on the list (or has no decks) would hide every deck with no way back: reset it
  if (S.deckPlayer && S.deckPlayer !== '*' && !owners.includes(S.deckPlayer)) S.deckPlayer = '*';
  if (S.deckFolder && S.deckFolder !== '*' && !folders().includes(S.deckFolder)) S.deckFolder = '*';
  if (S.deckTag && !allTags().includes(S.deckTag)) S.deckTag = '';
  const fp = S.deckPlayer;
  const ff = S.deckFolder == null ? '*' : S.deckFolder,
    ft = S.deckTag || '',
    FL = folders(),
    TG = allTags();
  const shown = P.decks.filter(
    d =>
      (fp == null || fp === '*' || playerOf(d) === fp) &&
      (ff === '*' || (d.folder || '').trim() === ff) &&
      (!ft || (d.dtags || []).includes(ft))
  );
  const orgBar =
    FL.length || TG.length
      ? '<div class="row"><label class="lab" for="deck-filter-folder" style="margin:0">Folder</label><select id="deck-filter-folder" style="width:auto"><option value="*"' +
        (ff === '*' ? ' selected' : '') +
        '>All folders</option>' +
        FL.map(f => '<option value="' + esc(f) + '"' + (ff === f ? ' selected' : '') + '>' + esc(f) + '</option>').join('') +
        '<option value=""' +
        (ff === '' ? ' selected' : '') +
        '>No folder</option></select>' +
        (TG.length
          ? '<label class="lab" for="deck-filter-tag" style="margin:0">Tag</label><select id="deck-filter-tag" style="width:auto"><option value="">Any tag</option>' +
            TG.map(t => '<option value="' + esc(t) + '"' + (ft === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') +
            '</select>'
          : '') +
        (ff && ff !== '*' && FL.includes(ff)
          ? '<input type="text" id="folder-new" value="' +
            esc(ff) +
            '" maxlength="40" aria-label="New folder name" style="width:auto;flex:0 1 160px"><button class="btn sm" data-act="folder-rename" data-n="' +
            esc(ff) +
            '">Rename folder</button><button class="btn sm danger" data-act="folder-del" data-n="' +
            esc(ff) +
            '">Delete folder</button>'
          : '') +
        '</div>'
      : '';
  powSoon(); // the scores still missing (ui/deckscore.js)
  const tiles = shown
    .map(d => {
      const A = analyze(d),
        c = find(d.commander) || find((d.cards.find(e => find(e.n) && !tags(find(e.n)).land) || {}).n);
      return (
        '<div class="tilewrap"><button class="tile" data-act="open-deck" data-v="' +
        d.id +
        '"><img alt="" src="' +
        artFor(c || {n: d.name, t: 'Enchantment', o: '', ci: d.colors || []}, c && d.cmdPid && c.n === (find(d.commander) || {}).n ? {pid: d.cmdPid} : undefined) +
        '">' +
        powBadge(d, A) +
        '<div class="tb"><h3>' +
        esc(d.name) +
        (d.player ? ' <span class="chip gold">' + esc(d.player) + '</span>' : '') +
        '</h3>' +
        ((d.folder || '').trim() || (d.dtags || []).length
          ? '<div class="row" style="gap:4px">' +
            ((d.folder || '').trim() ? '<span class="chip">Folder: ' + esc(d.folder.trim()) + '</span>' : '') +
            (d.dtags || []).map(t => tagChip(t)).join('') +
            '</div>'
          : '') +
        '<p>' +
        (d.format === 'commander'
          ? esc(d.commander || 'No commander yet') + (d.partner ? ' + ' + esc(d.partner) : '')
          : 'Standard · ' + (d.colors || []).map(x => '<i class="pip p' + x + '">' + x + '</i>').join('')) +
        '</p><div class="row">' +
        priceChip(A) +
        '<span class="chip">' +
        d.format +
        '</span><span class="chip ' +
        (A.size === A.T.size ? 'good' : 'warn') +
        '">' +
        A.size +
        ' / ' +
        A.T.size +
        '</span>' +
        (d.plan && d.plan.length ? '<span class="chip warn">Build in progress</span>' : '') +
        (d.example ? '<span class="chip">Example</span>' : '') +
        (rvUnfinished(d) ? '<span class="chip warn" title="Saved before it was a complete legal deck">Unfinished</span>' : '') +
        '</div></div></button>' +
        (rvUnfinished(d) ? '<button class="btn sm pri" data-act="rv-finish" data-v="' + d.id + '">Finish deck</button>' : '') +
        '<button class="btn sm danger" data-act="del-deck" data-v="' +
        d.id +
        '">' +
        (S.confirmDel === d.id ? 'Confirm delete' : 'Delete') +
        '</button></div>'
      );
    })
    .join('');
  return (
    // phones: one Continue card for the deck you last opened (moved here from the retired Deck Builder home page)
    continueHtml() +
    '<section class="panel"><div class="ph"><h2>' +
    esc(P.name) +
    '’s decks</h2><small>' +
    P.decks.length +
    ' saved</small></div>' +
    orgBar +
    (owners.length
      ? '<div class="row"><label class="lab" for="deck-filter-player" style="margin:0">Show decks for</label><select id="deck-filter-player" style="width:auto"><option value="*"' +
        (fp == null || fp === '*' ? ' selected' : '') +
        '>Everyone</option><option value=""' +
        (fp === '' ? ' selected' : '') +
        '>' +
        esc(P.name || 'Me') +
        ' (me)</option>' +
        owners.map(n => '<option value="' + esc(n) + '"' + (fp === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') +
        '</select></div>'
      : '') +
    // every unsaved deck (V4: generated decks are proposals until saved): the open one first, then the parked ones
    [S.draft]
      .concat(draftsOf())
      .filter(x => x && Array.isArray(x.cards))
      .map(
        x =>
          '<div class="gate"><b>Unsaved deck: ' +
          esc(x.name) +
          '</b>' +
          (x.plan && x.plan.length ? '<span class="chip warn">Build in progress</span> ' : '') +
          (linkedOnline() ? 'Kept and synced as you go.' : 'Kept as you go on this device.') +
          ' Confirm &amp; Save adds it to your decks.<div class="row" style="margin-top:10px"><button class="btn" data-act="draft-open" data-v="' +
          esc(x.id) +
          '">Review</button><button class="btn pri" data-act="confirm-open" data-v="' +
          esc(x.id) +
          '">Confirm &amp; Save…</button><button class="btn danger" data-act="draft-discard" data-v="' +
          esc(x.id) +
          '">Discard</button></div></div>'
      )
      .join('') +
    (tiles
      ? '<p class="note" style="margin:0">Tap a deck to edit it and see its upgrade paths.</p><div class="tiles">' +
        tiles +
        newTile() +
        '</div>'
      : '<p class="note">No decks yet. Tap Build a Deck to make one.</p><div class="tiles">' + newTile() + '</div>') +
    '</section>' +
    myWantHtml() +
    howHtml()
  );
}
// Plain-English descriptions of every mechanic, shown in the mechanic picker and when you tap a mechanic already in the build.
const MECH_DESC = {
  tokens:
    'Make lots of creature tokens and win by going wide: token makers, cards that pump your whole team, and payoffs that care how many creatures you have.',
  counters:
    'Put +1/+1 counters on your creatures and grow them: counter makers, proliferate, and cards that reward creatures with counters.',
  graveyard:
    'Use your graveyard as a second hand: fill it (mill, discard), then bring creatures and spells back (reanimation, flashback).',
  sacrifice:
    'Sacrifice your own creatures for value: free sacrifice outlets, creatures that come back or leave tokens, and payoffs when creatures die (aristocrats).',
  spells:
    'Cast lots of instants and sorceries: cheap spells, copy effects, and creatures or enchantments that trigger whenever you cast one.',
  artifacts:
    'Fill the board with artifacts and the cards that reward them: artifact creatures, Treasure and other artifact tokens, and artifact payoffs.',
  enchantments:
    'Build around enchantments and auras: enchantment creatures, constellation, and cards that draw or grow when enchantments enter.',
  lifegain:
    'Gain life and turn it into an advantage: lifelink, life-gain triggers, and drain effects that make opponents lose life.',
  lands:
    'Play extra lands and reward each one: landfall triggers, ramp that puts lands onto the battlefield, and getting lands back from the graveyard.',
  voltron: 'Make one creature (often the commander) huge with equipment and auras, protect it, and win with commander damage.',
  blink:
    'Get value from creatures entering the battlefield: enter-the-battlefield effects, and blink cards that exile and return them to use those effects again.',
  burn: 'Deal damage directly to opponents and their creatures: burn spells, pingers and damage triggers.',
  aggro: 'Attack early and often: efficient creatures, haste, extra combat and team pumps that end the game in combat.',
  control: 'Answer what opponents do: counterspells, removal and board wipes, then win late.',
  draw: 'Out-draw everyone: card draw engines and payoffs for drawing extra cards.',
  tribal:
    'Build around one creature type: lords that pump the type, cards that reward casting it, and as many good creatures of that type as possible.'
};
function mechDesc(a, ctx) {
  if (isEdhAim(a)) {
    const t = (EDH.tags || []).find(x => 'edh:' + x.slug === a),
      m = EDH.tmap && EDH.tmap[a.slice(4)],
      cmd = ctx.cmd ? ctx.cmd.n.split(',')[0] : 'this commander';
    const top = m
      ? [...m.entries()]
          .filter(([, v]) => v.syn > 0.15)
          .sort((x, y) => y[1].syn - x[1].syn)
          .slice(0, 4)
          .map(([k]) => (find(k) || {n: k}).n)
      : [];
    return (
      'How ' +
      (t ? t.count.toLocaleString() : 'many') +
      ' ' +
      esc(cmd) +
      ' players build the deck (EDHREC). Suggestions lean toward cards those ' +
      esc(aimLabel(a)) +
      ' decks play far more than other ' +
      esc(cmd) +
      ' decks.' +
      (top.length ? ' Cards that define it: ' + top.map(esc).join(', ') + '.' : '')
    );
  }
  if (isPlanAim(a)) return planDesc(a);
  if (isPackAim(a)) return esc(sumRead(a, '').does.replace(/^./, x => x.toUpperCase()) + '. Brings: ' + packBrings(a).join('; ') + '.');
  if (a === 'tribal') return MECH_DESC.tribal + (ctx.tribe ? ' This build uses ' + esc(ctx.tribe) + '.' : '');
  if (MECH_DESC[a]) return MECH_DESC[a];
  const does = sumRead(a, '').does;
  return esc(does.charAt(0).toUpperCase() + does.slice(1)) + '.';
}
function openMech(a) {
  const d = cur();
  if (!d) return;
  const ctx = ctxOf(d),
    i = d.aims.indexOf(a),
    lock = d.aimLocked;
  setModal(
    '<div class="panel" role="dialog" aria-label="Mechanic"><div class="ph"><h2>' +
    esc(a === 'tribal' ? (ctx.tribe || 'Creature type') + ' tribal' : aimLabel(a, ctx.tribe)) +
    '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p style="margin:0">' +
    mechDesc(a, ctx) +
    '</p>' +
    (i >= 0
      ? '<p class="note" style="margin:0">In your build at priority ' +
        (i + 1) +
        ' of ' +
        d.aims.length +
        (ctx.cmdThemes.includes(a) ? '; it is also what your commander does' : '') +
        '.</p>'
      : '') +
    '<div class="row">' +
    (i < 0 && !lock && d.aims.length < 5
      ? '<button class="btn pri" data-act="mech-add" data-v="' + esc(a) + '">Add to my build</button>'
      : '') +
    '<button class="btn" data-act="mech-list">All mechanics</button><button class="btn" data-act="close">Close</button></div></div>');
  $('#modal').hidden = false;
}
function openMechList() {
  const d = cur();
  if (!d) return;
  const ctx = ctxOf(d),
    lock = d.aimLocked,
    own = ctx.cmd && EDH.key === ctx.cmd.n ? (EDH.tags || []).slice(0, 12) : [];
  const row = (a, label, extra) => {
    const i = d.aims.indexOf(a);
    return (
      '<div class="mrow"><button class="mname" data-act="mech-info" data-v="' +
      esc(a) +
      '"><b>' +
      esc(label) +
      '</b>' +
      (extra ? ' <small>' + extra + '</small>' : '') +
      '<span class="note">' +
      mechDesc(a, ctx) +
      '</span></button>' +
      (i >= 0
        ? '<span class="chip gold">In your build · ' + (i + 1) + '</span>'
        : planHas(d.aims, a)
          ? '<span class="chip">Part of ' + esc(flowShort(aimLabel(planHas(d.aims, a)))) + '</span>'
          : lock
          ? ''
          : '<button class="btn sm" data-act="mech-add" data-v="' + esc(a) + '">Add</button>') +
      '</div>'
    );
  };
  setModal(
    '<div class="panel" role="dialog" aria-label="Mechanics"><div class="ph"><h2>Mechanics</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><p class="note" style="margin:0">Tap any mechanic to read what it means. Your build can rank as many as you like.</p><div class="mscroll">' +
    (own.length
      ? '<span class="lab">' +
        esc(ctx.cmd.n.split(',')[0]) +
        '’s mechanics (how players build it)</span>' +
        own.map(t => row('edh:' + t.slug, tagLabel(t), t.count.toLocaleString() + ' decks')).join('')
      : '') +
    // UP.planList: the deck's strong game plans (plans.js planList), and any plan already in the build
    ((pl => (pl.length ? '<span class="lab">Game plans in your cards</span>' + pl.map(a => row(a, aimLabel(a), '')).join('') : ''))(
      [...new Set(planList(d).map(x => 'plan:' + x.id).concat(d.aims.filter(isPlanAim)))]
    )) +
    packCatalog().concat(stratCatalog(null))
      .map(g => '<span class="lab">' + (g.id.startsWith('p-') ? 'Game plans: ' : '') + esc(g.label) + '</span>' + g.items.map(x => row(x.k, x.label, '')).join(''))
      .join('') +
    row('tribal', THEMES.tribal.label, '') +
    '</div></div>');
  $('#modal').hidden = false;
}
// Player, folder and tags fold into one line so the Build panel fits the screen; open, they are exactly as before.
function metaBox(d) {
  return (
    '<details class="grp dmeta" id="dmeta"' +
    (S.dmetaOpen ? ' open' : '') +
    '><summary><span class="lab" style="margin:0">Player, folder and tags</span></summary>' +
    playerSel('deck-player', playerOf(d)) +
    orgBox(d) +
    '</details>'
  );
}
// Regenerate upgrades sits at the foot of the Build panel (it rebuilds the suggestions from these settings; the deck's cards stay).
// The best decks with every new card under $3 and $12 sit here too (owner, 25 Oct: moved from the Upgrades tab).
// (12 Dec: the best decks under $3 and $12 gave way to the upgrade settings' price slider, upSetHtml.)
function buildFoot(d) {
  if (d.plan && d.plan.length) return '';
  // nothing built yet: generate it for the first time (the set-up's Design step, setupGo)
  if (!d.cards.length)
    return isAimed(d) || (d.format === 'commander' && find(d.commander))
      ? '<div class="bfoot"><button class="btn pri" data-act="deck-gen-first" title="Choose every card from these settings">Generate this deck</button></div>'
      : '';
  if (!isAimed(d)) return '';
  return (
    '<div class="bfoot">' +
    // the two ways to start again, each with a warning first (owner, 12 Dec)
    '<button class="btn pri" data-act="regen" title="Weigh every upgrade again from these settings; the cards in your deck stay as they are">New upgrade picks</button>' +
    (d.format === 'commander' && find(d.commander)
      ? '<button class="btn" data-act="deck-regen" title="Build a whole new deck from these settings; this deck stays as it is">Rebuild whole deck</button>'
      : '') +
    '</div>'
  );
}
// Customised Build panel sections fold into one-line headers that always show their settings (Build 133); a section that still
// needs input starts open, and each remembers being opened or closed.
// Aiming filter sliders (UP.aimLean; engine/library.js leanOf): one 5-notch scale per lean, act 'lean' with "kind|key|level"
const LEAN_AIM_LABS = ['Low', 'Light', 'Normal', 'High', 'Max'],
  LEAN_TYPE_LABS = ['Few', 'Fewer', 'Normal', 'More', 'Lots'],
  LEAN_PULL_LABS = [null, 'Light', 'Normal', 'Strong', 'Must'],
  LEAN_CURVE_LABS = ['Very low', 'Low', 'Normal', 'High', 'Big'];
const leanPl = t => (t === 'Sorcery' ? 'Sorceries' : t + 's');
function leanScale(kind, key, lv, labs, aria) {
  const opts = labs.map((l, i) => (l ? [kind + '|' + key + '|' + i, l] : null)).filter(Boolean);
  return archScale('lean', kind + '|' + key + '|' + lv, opts, aria);
}
function leanSet(d, v) {
  const p = String(v).split('|'),
    kind = p[0],
    key = p.slice(1, -1).join('|'),
    lv = Math.max(0, Math.min(4, +p[p.length - 1] || 0)),
    L = (d.lean = d.lean || {});
  if (kind === 't') (L.t = L.t || {})[key] = lv;
  else if (kind === 'cv') L.cv = lv;
  else if (kind === 'aim') (L.aim = L.aim || {})[key] = lv;
  else if (kind === 'ty' || kind === 'ky') {
    const must = kind === 'ty' ? 'typesMust' : 'keysMust';
    d[must] = lv >= 4;
    if (lv < 4) L[kind] = Math.max(1, lv);
  }
}
// owner approved 20 Dec, Basic mode proposal: the lean sliders became on/off chips (on = level 3, off = neutral 2)
const chkBtn = (act, v, on, label) =>
  '<button class="chk' + (on ? ' on' : '') + '" data-act="' + act + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + ' role="checkbox" aria-checked="' + !!on + '"><i></i>' + label + '</button>';
const LEAN_MORE = [['Creature', 'More creatures', ['Creature']], ['Artifact', 'More artifacts', ['Artifact']], ['Enchantment', 'More enchantments', ['Enchantment']], ['Spell', 'More instants and sorceries', ['Instant', 'Sorcery']]];
const leanMoreOn = (d, ts) => ts.some(t => d.lean && d.lean.t && d.lean.t[t] > 2);
function leanMoreSet(d, key) {
  const e = LEAN_MORE.find(x => x[0] === key);
  if (!e) return;
  const L = (d.lean = d.lean || {}), on = !leanMoreOn(d, e[2]);
  L.t = L.t || {};
  e[2].forEach(t => { if (on) L.t[t] = 3; else delete L.t[t]; });
}
function leanLowCurveSet(d) {
  const L = (d.lean = d.lean || {});
  if (L.cv != null && L.cv < 2) delete L.cv; else L.cv = 1;
}
function leanPullOff(d, kind) { if (d.lean) delete d.lean[kind]; } // Normal pull
function bsec(key, lab, sum, def) {
  const S0 = S.bsec || (S.bsec = {}),
    op = key in S0 ? S0[key] : def;
  return (
    '<details class="grp bsec" id="bs-' +
    key +
    '"' +
    (op ? ' open' : '') +
    '><summary><span class="lab" style="margin:0">' +
    lab +
    '</span><span class="bsum" title="' +
    String(sum).replace(/<[^>]*>/g, '').replace(/"/g, '&quot;') +
    '">' +
    sum +
    '</span></summary>'
  );
}
function aimPanel(d, ctx) {
  // (owner, 12 Dec: "Once generated all of the deck's modifiers should be on the left side of the screen and they should be
  // editable"): every deck shows the full Build panel; this short summary is kept only for a deck with no commander page
  if (d.auto && !d.custom && isAimed(d) && d.format !== 'commander') {
    return (
      '<section class="panel aimp"><div class="ph"><h2>Build</h2><small>' +
      (d.auto === 'precon' ? 'Precon theme' : 'Set from the commander') +
      '</small></div>' +
      '<div class="grp"><label class="lab" for="deck-name">Deck name</label><input type="text" id="deck-name" value="' +
      esc(d.name) +
      '" maxlength="60"></div>' +
      metaBox(d) +
      (ctx.cmd
        ? '<div class="cmdbox"><img alt="" src="' +
          artFor(ctx.cmd, {pid: d.cmdPid}) +
          '"><div><b>' +
          cmdNameHtml(d, ctx.cmd) +
          '</b><span>' +
          pips(ctx.cmd.m) +
          '</span><div class="row" style="margin-top:4px"><button class="btn sm" data-act="card" data-n="' +
          esc(ctx.cmd.n) +
          '">View</button><button class="btn sm" data-act="cmd-find">Find a commander</button></div></div></div>' +
          partnerBox(d, false)
        : '') +
      '<div class="grp"><span class="lab">This deck is built around</span><div class="row">' +
      d.aims
        .map(
          (a, i) =>
            '<button class="chip gold" data-act="mech-info" data-v="' +
            esc(a) +
            '" title="What this mechanic means">' +
            (i + 1) +
            ' · ' +
            esc(aimLabel(a, ctx.tribe)) +
            '</button>'
        )
        .join('') +
      '</div></div>' +
      '<p class="note" style="margin:0">' +
      (d.auto === 'precon'
        ? 'This precon already has a theme, so its upgrade paths are ready below.'
        : 'The build was set from what this commander does, so its upgrade paths are ready below.') +
      ' Change them any time: the upgrades follow at once.</p>' +
      // changing a generated deck's mechanics is one obvious button (owner, 12 Dec: "Changing a deck's mechanics should be easy after
      // you have generated a deck")
      '<div class="row"><button class="btn pri" data-act="build-custom">Change mechanics</button></div></section>'
    );
  }
  const lock = d.aimLocked,
    dis = lock ? ' disabled' : '',
    aimed = isAimed(d);
  let h =
    '<section class="panel aimp"><div class="ph"><h2>Build</h2><button class="ico' +
    (lock ? ' on' : '') +
    '" data-act="lock-aim" title="' +
    (lock ? 'Unlock the build settings' : 'Lock the build settings') +
    '" aria-pressed="' +
    lock +
    '">' +
    SVG.lock +
    '</button></div>';
  // the deck's name, player, folder and tags are on its Decklist tab (deckInfoHtml): this panel only builds the deck (owner, 13 Dec)
  h +=
    bsec('fmt', 'Format', d.format === 'commander' ? 'Commander' : 'Standard', false) +
    '<div class="seg">' +
    ['commander', 'standard']
      .map(
        f =>
          '<button data-act="fmt" data-v="' + f + '" class="' + (d.format === f ? 'on' : '') + '"' + dis + '>' + f + '</button>'
      )
      .join('') +
    '</div></details>';
  if (d.format === 'commander') {
    h += '<div class="grp"><span class="lab">Commander</span>';
    if (ctx.cmd) {
      h +=
        '<div class="cmdbox"><img alt="" src="' +
        artFor(ctx.cmd, {pid: d.cmdPid}) +
        '"><div><b>' +
        cmdNameHtml(d, ctx.cmd) +
        '</b><span>' +
        pips(ctx.cmd.m) +
        '</span><div class="row" style="margin-top:4px"><button class="btn sm" data-act="card" data-n="' +
        esc(ctx.cmd.n) +
        '">View</button>' +
        (lock
          ? ''
          : '<button class="btn sm" data-act="clear-cmd">Change</button><button class="btn sm" data-act="cmd-find">Find a commander</button>') +
        '</div></div></div>' +
        partnerBox(d, lock) +
        (d.companion
          ? '<div class="row"><span class="chip gold">Companion</span> <button class="btn sm" data-act="card" data-n="' + esc(d.companion) + '">' + esc(d.companion) + '</button>' +
            (lock ? '' : '<button class="btn sm" data-act="set-companion" data-n="">Remove</button>') +
            '<span class="note">Outside the 100: in a game, put it into your hand once for {3}.</span></div>'
          : '');
      h +=
        (ctx.cmdThemes.length ? '<span class="lab">What this commander does</span>' : '') +
        '<div class="row">' +
        (ctx.cmdThemes.length
          ? ctx.cmdThemes
              .map(k => '<span class="chip gold">' + esc(aimLabel(k, ctx.cmdTribe)) + '</span>')
              .join('')
          : '<span class="note">No built-in strategy detected. Your aims decide the direction.</span>') +
        '</div>';
    } else {
      const leg = d.cards
        .map(e => find(e.n))
        .filter(c => c && /Legendary/.test(c.t) && /Creature/.test(frontType(c)))
        .slice(0, 6);
      h +=
        (d.commander
          ? '<p class="note" style="margin:0"><span class="unk">' +
            esc(d.commander) +
            '</span> is not in the card library. Load the full card database in Profile &amp; Backups → Deck Builder settings, or pick another.</p>'
          : '') +
        '<div class="dd"><input type="search" id="cmd-q" placeholder="Search commanders" autocomplete="off"><div class="ddl" id="cmd-res" hidden></div></div>' +
        (leg.length
          ? '<div class="row"><span class="note">From your list:</span>' +
            leg
              .map(c => '<button class="btn sm" data-act="set-cmd" data-n="' + esc(c.n) + '">' + esc(c.n) + '</button>')
              .join('') +
            '</div>'
          : '');
    }
    h += '</div>';
  }
  h += bsec(
    'mech',
    'Game plan, in order',
    d.aims.length
      ? d.aims
          .map(
            (a, i) =>
              i +
              1 +
              ' ' +
              esc(a === 'tribal' ? (ctx.tribe || 'Creature type') + ' tribal' : aimLabel(a, ctx.tribe).split(' / ')[0].replace(/ \(.*/, ''))
          )
          .join(' · ')
      : 'None yet: add one',
    !d.aims.length || (d.aims.includes('tribal') && !ctx.tribe)
  );
  h += d.aims
    .map(
      (a, i) =>
        '<div class="aim"><span class="n">' +
        (i + 1) +
        '</span><button class="t" data-act="mech-info" data-v="' +
        esc(a) +
        '" title="What this mechanic means">' +
        (a === 'tribal' ? esc(ctx.tribe || 'Pick a creature type') + ' tribal' : esc(aimLabel(a, ctx.tribe))) +
        (ctx.cmdThemes.includes(a) ? '<small>Commander strategy</small>' : '') +
        '</button><span class="row" style="gap:3px">' +
        (lock
          ? ''
          : '<button class="ico" data-act="aim-up" data-v="' +
            i +
            '" title="Raise priority"' +
            (i ? '' : ' disabled') +
            '>↑</button><button class="ico" data-act="aim-down" data-v="' +
            i +
            '" title="Lower priority"' +
            (i < d.aims.length - 1 ? '' : ' disabled') +
            '>↓</button><button class="ico" data-act="aim-rm" data-v="' +
            i +
            '" title="Remove">×</button>') +
        '</span></div>' +
        '' // no per-mechanic slider (owner approved 20 Dec, Basic mode proposal); d.lean.aim is still read by the engine
    )
    .join('');
  // always here, also on a deck whose build settings are locked (every deck generated from picked strategies is)
  h += '<button class="btn' + (d.aims.length ? '' : ' pri') + '" data-act="gp-open">' + (d.aims.length ? 'Change game plan' : 'Choose a game plan') + '</button>';
  {
    const own =
      ctx.cmd && EDH.key === ctx.cmd.n ? (EDH.tags || []).filter(t => !d.aims.includes('edh:' + t.slug)).slice(0, 12) : [];
    // after generation the left panel adds mechanics from a drop-down (owner, 13 Dec: "The chips to tap for sets and modifiers
    // should only be seen during deck generation other times they should be in a dropdown in the left window"); the full list
    // with what each one means is one tap away
    if (!lock) {
      const opt = (a, lab) => (d.aims.includes(a) || planHas(d.aims, a) ? '' : '<option value="' + esc(a) + '">' + esc(lab) + '</option>'),
        grp = (lab, o) => (o ? '<optgroup label="' + esc(lab) + '">' + o + '</optgroup>' : ''),
        pl = typeof planList === 'function' ? planList(d).map(x => 'plan:' + x.id) : [];
      h +=
        '<div class="row"><select id="aim-add" aria-label="Add a mechanic" style="flex:1 1 160px;min-width:0;width:auto"><option value="">+ Add a mechanic…</option>' +
        grp(ctx.cmd ? ctx.cmd.n.split(',')[0] + '’s (how players build it)' : '', (ctx.cmd && EDH.key === ctx.cmd.n ? (EDH.tags || []).slice(0, 12) : []).map(t => opt('edh:' + t.slug, tagLabel(t))).join('')) +
        grp('Game plans in your cards', pl.map(a => opt(a, aimLabel(a))).join('')) +
        packCatalog().map(g => grp('Game plans: ' + g.label, g.items.map(x => opt(x.k, x.label)).join(''))).join('') +
        opt('tribal', THEMES.tribal.label) +
        stratCatalog(null).map(g => grp(g.label, g.items.map(x => opt(x.k, x.label)).join(''))).join('') +
        '</select><button class="btn sm" data-act="mech-list">What they mean</button></div>';
    }
    if (d.aims.some(isEdhAim))
      h +=
        '<p class="note" style="margin:0">' +
        (d.aimAuto
          ? 'Set from what players build ' + esc(ctx.cmd ? ctx.cmd.n.split(',')[0] : 'this commander') + ' around. '
          : '') +
        'Recommendations lean toward the cards players of each mechanic run, the first mechanic most. Reorder them to steer the build.</p>';
  }
  if (d.aims.includes('tribal'))
    h +=
      '<select id="tribe" aria-label="Creature type"' +
      dis +
      '><option value="">Creature type…</option>' +
      TRIBES.slice()
        .sort()
        .map(t => '<option' + (t === ctx.tribe ? ' selected' : '') + '>' + t + '</option>')
        .join('') +
      '</select>';
  h += '</details>';
  {
    const ty = d.types || [],
      ky = d.keys || [],
      tog = (act, on, a, b) =>
        '<button class="btn sm' +
        (on ? ' pri' : '') +
        '" data-act="' +
        act +
        '"' +
        dis +
        ' title="Switch between a preference and a rule">' +
        (on ? b : a) +
        '</button>';
    const fs = [
      ty.length ? 'Types: ' + ty.map(esc).join(', ') + (d.typesMust ? ' (rule)' : '') : '',
      ky.length
        ? 'Keywords: ' + ky.map(k => esc((KEYWORDS[k] || {label: k}).label)).join(', ') + (d.keysMust ? ' (rule)' : '')
        : '',
      (d.sets || []).length ? 'Sets: ' + d.sets.map(x => esc(setName(x))).join(', ') + (d.setsMust ? ' (rule)' : '') : ''
    ].filter(Boolean);
    if (UP.aimLean && d.lean && (d.lean.sig || []).length) fs.unshift('Built around ' + d.lean.sig.map(esc).join(', '));
    if (UP.aimLean && d.lean && d.lean.cv != null && d.lean.cv < 2) fs.unshift('Faster deck');
    if (UP.aimLean && d.lean)
      fs.unshift(...LEAN_MORE.filter(e => leanMoreOn(d, e[2])).map(e => e[1]));
    h +=
      bsec('filt', 'Filters · optional', fs.length ? fs.join(' · ') : 'None', false) +
      (UP.aimLean && !lock
        ? '<span class="lab">Card types</span>' +
          '<div class="row">' + LEAN_MORE.map(e => chkBtn('lean-more', e[0], leanMoreOn(d, e[2]), e[1])).join('') + '</div>' +
          '<span class="lab">Mana curve</span>' +
          '<div class="row">' + chkBtn('lean-lowcurve', null, d.lean && d.lean.cv != null && d.lean.cv < 2, 'Faster deck') + '</div>' +
          '<span class="lab">Signature cards</span>' +
          '<div class="row">' +
          ((d.lean && d.lean.sig) || []).map(n => '<button class="chip gold" data-act="lean-sig-rm" data-n="' + esc(n) + '">' + esc(n) + ' ×</button>').join('') +
          '</div>' +
          (((d.lean && d.lean.sig) || []).length < LEAN_SIG_MAX
            ? '<div class="dd"><input type="search" id="sig-q" placeholder="+ A card to build around (up to 5)" autocomplete="off"><div class="ddl" id="sig-res" hidden></div></div>'
            : '') +
          '<p class="note" style="margin:0">The deck keeps your signature cards and leans toward the cards that work with them.</p>' +
          '<span class="lab">Creature types and keywords</span>'
        : '') +
      '<div class="row">' +
      ty
        .map((t, i) => '<button class="chip gold" data-act="type-rm" data-v="' + i + '"' + dis + '>' + esc(t) + ' ×</button>')
        .join('') +
      (lock
        ? ''
        : '<select id="type-add" aria-label="Add a creature type" style="flex:1 1 130px;min-width:0;width:auto"><option value="">+ Creature type…</option>' +
          creatureTypes()
            .filter(t => !ty.includes(t))
            .map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>')
            .join('') +
          '</select>') +
      (ty.length ? (tog('types-must', d.typesMust, 'Preferred', 'Creatures must match')) : '') +
      '</div>' +
      '<div class="row">' +
      ky
        .map(
          (k, i) =>
            '<button class="chip gold" data-act="key-rm" data-v="' +
            i +
            '"' +
            dis +
            '>' +
            esc((KEYWORDS[k] || {label: k}).label) +
            ' ×</button>'
        )
        .join('') +
      (lock
        ? ''
        : '<select id="key-add" aria-label="Add a keyword" style="flex:1 1 130px;min-width:0;width:auto"><option value="">+ Keyword or effect…</option>' +
          Object.keys(KEYWORDS)
            .filter(k => !ky.includes(k))
            .map(k => '<option value="' + k + '">' + KEYWORDS[k].label + '</option>')
            .join('') +
          '</select>') +
      (ky.length ? (tog('keys-must', d.keysMust, 'Preferred', 'Theme cards must match')) : '') +
      '</div>' +
      setFilterHtml(d.sets || [], d.setsMust, 'dset', lock ? dis : '') +
      '<p class="note" style="margin:0">' +
      ((d.sets || []).length && d.setsMust
        ? 'Only cards printed in ' + d.sets.map(setName).join(', ') + ' (and basic lands) are suggested. '
        : '') +
      (d.typesMust || d.keysMust
        ? 'A rule narrows the choices: ' +
          (d.typesMust ? 'every creature must be one of your types' : '') +
          (d.typesMust && d.keysMust ? ', and ' : '') +
          (d.keysMust ? 'every theme card must have one of your keywords' : '') +
          '. Lands, ramp, card draw and removal are still chosen freely.'
        : 'Preferred filters push matching cards up the list. Switch one to a rule to allow only matching cards.') +
      '</p></details>';
  }
  const pool = d.format === 'commander' ? ctx.ident : ['W', 'U', 'B', 'R', 'G'];
  h += bsec(
    'col',
    'Land colors to focus on',
    pool.length
      ? (ctx.focus.length ? ctx.focus.join(' ') : 'None') +
          (d.format === 'commander' && ctx.ident.length ? ' · ' + ctx.focus.length + ' of ' + ctx.ident.length : '')
      : 'Set by the commander',
    !pool.length || !ctx.focus.length
  );
  if (!pool.length)
    h +=
      '<p class="note" style="margin:0">' +
      (d.format === 'commander'
        ? ctx.cmd
          ? 'Colorless commander: the deck uses Wastes and colorless cards.'
          : 'Pick a commander to set the colors.'
        : '') +
      '</p>';
  else
    h +=
      '<div class="row">' +
      pool
        .map(
          c =>
            '<button class="pip p' +
            c +
            ((d.colors || []).includes(c) ? ' on' : '') +
            '" data-act="color" data-v="' +
            c +
            '" aria-pressed="' +
            (d.colors || []).includes(c) +
            '"' +
            dis +
            '>' +
            c +
            '</button>'
        )
        .join('') +
      '</div><p class="note" style="margin:0">' +
      (d.format === 'commander'
        ? 'Focus colors get most of the basic lands and first pick of upgrades. The rest become a light splash.'
        : 'Pick one to three colors. Every card must fit inside them.') +
      '</p>';
  h += '</details>';
  // Generate a new build moved to the foot of the panel as Regenerate whole deck (buildFoot), with a warning first (12 Dec)
  h +=
    // only when something is missing (owner, 15 Dec: labels, not sentences): the old "Deck is aimed" chip is gone
    (aimed ? '' : '<div class="row"><span class="chip warn">Pick mechanics or colors first</span></div>') +
    '</section>';
  return h;
}
// Theme first on an existing deck: its upgrades and builds put the commander's own set and creature types first.
function themeFirstToggle(d, dis) {
  const T = themeCtx(d);
  if (!T.fam.size && !T.types.size) return '';
  return (
    '<div class="row"><button class="chk' +
    (d.themeFirst ? ' on' : '') +
    '" data-act="theme-first" role="switch" aria-checked="' +
    !!d.themeFirst +
    '"' +
    (dis || '') +
    '><i></i>Theme first</button><span class="note">Cards from ' +
    esc([...T.fam, ...[...T.types].slice(0, 2)].join(', ')) +
    ' are preferred, a little below the strongest cards from any set.</span></div>'
  );
}
const GROUPS = [
  ['Creature', 'Creatures'],
  ['Planeswalker', 'Planeswalkers'],
  ['Instant', 'Instants'],
  ['Sorcery', 'Sorceries'],
  ['Artifact', 'Artifacts'],
  ['Enchantment', 'Enchantments'],
  ['Land', 'Lands']
];
// The name printed on the player's copy when it differs from the card's own name (a reskinned reprint: the TMNT precon's
// "Humongous Fungus" is Corpsejack Menace). Kept from the list the deck came from; for precon decks saved before Build 119, read
// from the precon's own list (EDHREC, already loaded for the open deck).
// The commander under the name its printing carries (a reskin: "Miku, Song of the People" for Trostani; owner, 8 Nov: the Miku precon
// showed Trostani's name and art), then its own name, as the decklist shows other reskins.
function cmdNameHtml(d, c) {
  return d.cmdPn && norm(d.cmdPn) !== norm(c.n) ? esc(d.cmdPn) + ' <span class="pnm" title="The card’s own name (this printing carries another name)">' + esc(c.n) + '</span>' : esc(c.n);
}
function printedName(d, e, c) {
  if (e.pn) return e.pn;
  // the name printed on the printing the picture shows (a generated deck shows the commander's set: Vigor is pictured as
  // Heralds of the Shredder in a Turtles deck, owner 12 Nov), the same choice as pidOf / shownPrint
  const sfn = c ? (shownPrint(c, e) || {}).fn : '';
  if (sfn && norm(sfn) !== c._n) return sfn;
  if (!c || d.src !== 'precon' || !EDH.pre || !EDH.pre.list || EDH.key !== d.commander) return '';
  if (printedName.pre !== EDH.pre) {
    printedName.pre = EDH.pre;
    printedName.m = new Map();
    EDH.pre.list.forEach(x => {
      const r = find(x);
      if (r && norm(x) !== r._n && altName(x)) printedName.m.set(r._k, x);
    });
  }
  return printedName.m.get(c._k) || '';
}
function listRows(d, q) {
  const buckets = {},
    unknown = [],
    lq = String(q || '')
      .toLowerCase()
      .trim(),
    byCol = listGroupOf() === 'color',
    only = listExact(d, q); // the whole name of a card in the deck: just that card (ui/compare.js)
  let shown = 0;
  const lr = S.listRole || '';
  for (const e of d.cards) {
    const c = find(e.n);
    if (only && e !== only) continue;
    if (
      lq &&
      !only &&
      !(
        e.n.toLowerCase().includes(lq) ||
        printedName(d, e, c).toLowerCase().includes(lq) ||
        (c && ((c.t || '').toLowerCase().includes(lq) || (c.o || '').toLowerCase().includes(lq)))
      )
    )
      continue;
    if (lr && !(c && (lr === 'gc' ? c.gc : jobsOf(c.n).includes(lr)))) continue;
    shown++;
    if (!c) {
      unknown.push(e);
      continue;
    }
    const t = frontType(c),
      g = byCol ? colGroup(c) : /\bLand\b/.test(t) ? 'Land' : (GROUPS.find(x => new RegExp(x[0]).test(t)) || ['Artifact'])[0];
    (buckets[g] = buckets[g] || []).push([e, c]);
  }
  const rowH = (e, c) =>
    '<button class="dl" data-act="card" data-n="' +
    esc(e.n) +
    '">' +
    (c ? '<img alt="" src="' + artFor(c, e) + '">' : '<span></span>') +
    '<span class="q">' +
    e.q +
    '×</span>' +
    '<span class="nm' +
    (c ? '' : ' unk') +
    '">' +
    (printedName(d, e, c)
      ? esc(printedName(d, e, c)) +
        ' <span class="pnm" title="The card’s own name (this printing carries another name)">' +
        esc(e.n) +
        '</span>'
      : esc(e.n)) +
    (lacks(d, e.n) ? ' <span class="chip warn" title="You added this card to the buy list">On buy list</span>' : '') +
    (c && c.gc && d.format === 'commander' ? ' <span class="chip gc" title="On Wizards’ Game Changer list">GC</span>' : '') +
    '</span><span class="cost">' +
    (c ? pips(c.m) : '') +
    '</span><span class="lk">' +
    (e.l ? SVG.lock : '') +
    '</span>' +
    '<span class="pr">' +
    rowPrice(e, c) +
    '</span></button>';
  let h = '';
  // The commander (and partner) lead the list with a Commander chip; they are not part of the 99.
  if (d.format === 'commander') {
    const cm = [d.commander, d.partner]
      .filter(Boolean)
      .map(n => find(n) || {n})
      .filter(
        c =>
          !(only && norm(c.n) !== norm(q)) && (!lq ||
          c.n.toLowerCase().includes(lq) ||
          (c.t || '').toLowerCase().includes(lq) ||
          (c.o || '').toLowerCase().includes(lq))
      );
    if (cm.length)
      h +=
        '<div class="cmdgrp"><div class="gh"><span>Commander' +
        (cm.length > 1 ? 's' : '') +
        '</span><span>' +
        cm.length +
        '</span></div>' +
        cm
          .map(
            c =>
              '<button class="dl cmdrow" data-act="card" data-n="' +
              esc(c.n) +
              '">' +
              (c.id ? '<img alt="" src="' + artFor(c, c.n === (find(d.commander) || {}).n && d.cmdPid ? {pid: d.cmdPid} : {}) + '">' : '<span></span>') +
              '<span class="q">1×</span><span class="nm">' +
              (c.n === (find(d.commander) || {}).n ? cmdNameHtml(d, c) : esc(c.n)) +
              ' <span class="chip gold">Commander</span></span><span class="cost">' +
              (c.m ? pips(c.m) : '') +
              '</span><span class="lk"></span><span class="pr">' +
              (c.id ? rowPrice(c.n === (find(d.commander) || {}).n ? cmdPin(d) : null, c) : money(null)) +
              '</span></button>'
          )
          .join('') +
        '</div>';
  }
  if (!d.cards.length)
    h +=
      '<p class="note">This deck is empty. Add cards from the Upgrades tab, or set the build and fill the open slots there.</p>';
  else if ((lq || lr) && !shown)
    h +=
      '<p class="note">No card in this deck matches' +
      (lq ? ' “' + esc(q) + '”' : '') +
      (lr ? (lq ? ' and' : '') + ' the ' + esc(LIST_ROLE[lr].toLowerCase()) + ' filter' : '') +
      '.</p>';
  for (const [k, label] of byCol ? BUY_GROUPS.map(([g, l]) => [g, l === 'Land' ? 'Lands' : l]) : GROUPS) {
    const b = buckets[k];
    if (!b) continue;
    const so = S.listSort || 'name',
      pr = x => entryPrice(x[0], x[1]) ?? -1;
    b.sort(
      (x, y) =>
        (so === 'mv' ? x[1].cmc - y[1].cmc : so === 'price' ? pr(y) - pr(x) : 0) ||
        (printedName(d, x[0], x[1]) || x[1].n).localeCompare(printedName(d, y[0], y[1]) || y[1].n)
    );
    h +=
      '<div><div class="gh"><span>' +
      label +
      '</span><span>' +
      b.reduce((s, x) => s + x[0].q, 0) +
      '</span></div>' +
      b.map(x => rowH(x[0], x[1])).join('') +
      '</div>';
  }
  if (unknown.length)
    h +=
      '<div><div class="gh"><span class="unk">Not in the card data yet</span><span>' +
      unknown.reduce((s, e) => s + e.q, 0) +
      '</span></div><p class="note" style="margin:6px 0">These stay in your list but can’t be analyzed until the full card data has loaded.</p>' +
      unknown.map(e => rowH(e, null)).join('') +
      '</div>';
  // Tokens the deck makes (owner, 8 Nov): at the very bottom, one per card that makes each kind, not counted in the deck's size.
  const tk = lq || lr ? [] : deckTokens(d);
  if (tk.length)
    h +=
      '<div class="tokgrp"><div class="gh"><span>Tokens <small class="note">not counted in the ' +
      (d.format === 'commander' ? '100' : 'deck') +
      '</small></span><span>' +
      tk.reduce((n, x) => n + x.q, 0) +
      '</span></div>' +
      tk
        .map(
          x =>
            '<div class="dl tok" title="Made by ' +
            esc(x.from.join(', ')) +
            '"><span></span><span class="q">' +
            x.q +
            '×</span><span class="nm">' +
            esc(x.n) +
            ' <small class="note">' +
            esc(x.from.slice(0, 3).join(', ') + (x.from.length > 3 ? ' +' + (x.from.length - 3) : '')) +
            '</small></span><span class="cost"></span><span class="lk"></span><span class="pr"></span></div>'
        )
        .join('') +
      '</div>';
  return h;
}
// A card's colour group (the buy list's rule): its colour identity, one colour or Multicolor; colourless; lands on their own.
const listGroupOf = () => {
  if (S.listGroup == null) {
    let v = null;
    try {
      v = localStorage.getItem('dc.listGroup');
    } catch (e) {}
    S.listGroup = v === 'color' ? 'color' : 'type';
  }
  return S.listGroup;
};
const colGroup = c => (!c ? 'C' : tags(c).land ? 'L' : c.ci.length > 1 ? 'M' : c.ci[0] || 'C');
const deckStat = (d, A) =>
  A.size +
  ' / ' +
  A.T.size +
  ' cards · ' +
  // owner, 2 Jan: "we are not counting creatures in decks. Maybe the most vital component in magic"
  A.creatures +
  (A.creatures === 1 ? ' creature · ' : ' creatures · ') +
  (A.price ? (DBINFO.source === 'starter' ? '~' : '') + '$' + Math.round(A.price).toLocaleString() + (A.priced ? '' : '+') : '$0');
// A card's price in the printing the deck or buy list shows.
const rowPrice = (e, c) => (pinKey(e) && entryPrice(e, c) != null ? '$' + entryPrice(e, c).toFixed(2) : money(c));
// Decklist sort and role filter: cards stay grouped by type; inside each group they sort A–Z (default), by mana value or by
// price, and the role filter shows only the cards doing that job.
const LIST_SORT = {name: 'A–Z', mv: 'Mana value', price: 'Price'},
  LIST_ROLE = {
    '': 'All',
    ramp: 'Ramp',
    draw: 'Card draw',
    removal: 'Removal',
    wipe: 'Board wipes',
    protect: 'Protection',
    counter: 'Counterspells',
    tutor: 'Tutors',
    gc: 'Game Changers'
  };
function listBar(d) {
  // owner, 14 Dec ("too many functions jumbled together that don't explain what they do"): Group, Sort and Show are three
  // labelled drop-downs on one row (they were three rows of chips); the role counts stay in the Show list
  const so = S.listSort || 'name',
    lr = S.listRole || '',
    cnt = k =>
      d.cards.reduce((a, e) => {
        const c = find(e.n);
        return a + (c && (k === 'gc' ? c.gc : jobsOf(c.n).includes(k)) ? e.q : 0);
      }, 0);
  const gb = listGroupOf(),
    opt = (v, l, on) => '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + l + '</option>',
    sel = (act, lab, aria, body) =>
      '<label class="lctl"><span class="lab">' + lab + '</span><select data-act="' + act + '" aria-label="' + aria + '">' + body + '</select></label>';
  return (
    '<div class="listctl" role="group" aria-label="Arrange the decklist">' +
    sel('listgroup', 'Group by', 'Group the cards by', opt('type', 'Card type', gb === 'type') + opt('color', 'Color', gb === 'color')) +
    sel('listsort', 'Sort by', 'Sort the cards by', Object.keys(LIST_SORT).map(k => opt(k, LIST_SORT[k], so === k)).join('')) +
    sel(
      'listrole',
      'Show',
      'Show only the cards that do one job',
      Object.keys(LIST_ROLE)
        .filter(k => !k || cnt(k) || lr === k)
        .map(k => opt(k, k ? LIST_ROLE[k] + ' (' + cnt(k) + ')' : 'All cards', lr === k))
        .join('')
    ) +
    '</div>'
  );
}
// Considering: cards the player is thinking about for this deck. They are kept with the deck but are not in it: they don't
// count toward its 100 cards, its score or its upgrades. Each can be moved into the deck or taken off the list.
const considerOf = d => d.consider || (d.consider = []);
function libBox(c) {
  if (!c || isBasic(c.n)) return '';
  const q = (Object.entries(lib()).find(([k]) => norm(k) === c._n) || [])[1] || 0;
  return (
    '<div class="grp" id="libbox"><span class="lab">Your collection</span><div class="row">' +
    (q
      ? '<span class="chip' + (colAvail(c.n, cur()) > 0 ? ' good' : '') + '">In your collection · ' +
        q +
        (colDecksOf(c.n).length ? ' · ' + (colAvail(c.n, null) || 'none') + ' free' : '') +
        '</span><button class="btn sm" data-act="lib-add-card" data-n="' +
        esc(c.n) +
        '">Add another</button>'
      : '<button class="btn sm" data-act="lib-add-card" data-n="' + esc(c.n) + '">Add to collection</button>') +
    '</div>' +
    (typeof colDeckLinks === 'function' ? colDeckLinks(c) : '') + // the decks it is in (ui/collection.js)
    ((q || colDecksOf(c.n).length) && !(cur() && entryOf(cur(), c.n)) ? '<div class="row">' + ownTog(c.n) + '</div>' : '') +
    (typeof colLibBoxPrints === 'function' ? colLibBoxPrints(c) : '') + // printings you own (ui/collection.js)
    '</div>'
  );
}
function considerBox(c) {
  const d = cur();
  if (!d || !c || (S.view !== 'decks' && S.view !== 'deck')) return '';
  const on = considerOf(d).some(x => keyOf(x.n) === c._k),
    f = wantFit(d, c);
  if (f || entryOf(d, c.n)) return '';
  return (
    '<div class="grp" id="considerbox"><span class="lab">Considering</span><div class="row">' +
    (on
      ? '<span class="chip gold">On ' +
        esc(d.name) +
        '’s Considering list</span><button class="btn sm" data-act="consider-rm" data-n="' +
        esc(c.n) +
        '">Take off the list</button>'
      : '<button class="btn sm" data-act="consider-add" data-n="' + esc(c.n) + '">Consider for ' + esc(d.name) + '</button>') +
    '</div><p class="note" style="margin:0">Considering keeps a card with this deck without putting it in: it doesn’t count toward the deck or its score.</p></div>'
  );
}
function considerHtml(d) {
  const L = considerOf(d);
  if (!L.length) return '';
  return (
    '<div><div class="gh"><span>Considering · not in the deck</span><span>' +
    L.length +
    '</span></div>' +
    L.map(x => {
      const c = find(x.n);
      return (
        '<div class="row" style="flex-wrap:nowrap;gap:6px"><div style="flex:1;min-width:0"><button class="dl" data-act="card" data-n="' +
        esc(x.n) +
        '">' +
        (c ? '<img alt="" src="' + artFor(c, {}) + '">' : '<span></span>') +
        '<span class="q">1×</span><span class="nm">' +
        esc(x.n) +
        '</span><span class="cost">' +
        (c ? pips(c.m) : '') +
        '</span><span class="lk"></span><span class="pr">' +
        money(c) +
        '</span></button></div><button class="btn sm" data-act="consider-in" data-n="' +
        esc(x.n) +
        '">Add to deck</button><button class="ico" data-act="consider-rm" data-n="' +
        esc(x.n) +
        '" aria-label="Take ' +
        esc(x.n) +
        ' off the Considering list">×</button></div>'
      );
    }).join('') +
    '</div>'
  );
}
// Compare two decks: the cards only in each, how many they share, and their size, price, score and bracket side by side.
function openCompare(otherId) {
  const d = cur();
  if (!d) return;
  const others = S.profile.decks.filter(x => x.id !== d.id);
  if (!others.length) {
    toast('Save another deck to compare with.');
    return;
  }
  const o = others.find(x => x.id === otherId) || others.find(x => x.id === S.cmpWith) || others[0];
  S.cmpWith = o.id;
  const set = x => new Map(x.cards.map(e => [keyOf(e.n), e])),
    A = set(d),
    B = set(o),
    onlyA = [...A].filter(([k]) => !B.has(k)).map(([, e]) => e),
    onlyB = [...B].filter(([k]) => !A.has(k)).map(([, e]) => e),
    both = [...A.keys()].filter(k => B.has(k)).length;
  const sc = x => {
    if (x.format !== 'commander' || analyze(x).size < 90 || !DBINFO.complete) return '—';
    const e = evalFor(x);
    return e ? e.total + '/100' : '…';
  };
  const col = (x, L) => {
    const Ax = analyze(x);
    return (
      '<div style="flex:1 1 260px;min-width:0"><b>' +
      esc(x.name) +
      '</b><p class="note" style="margin:2px 0 6px">' +
      esc(x.commander || x.format) +
      ' · ' +
      Ax.size +
      ' cards · $' +
      (Ax.price || 0).toFixed(0) +
      ' · score ' +
      sc(x) +
      (Ax.ctx.bracket ? ' · bracket ' + Ax.ctx.bracket : '') +
      '</p><span class="lab">Only in this deck · ' +
      L.reduce((a, e) => a + e.q, 0) +
      '</span>' +
      L.slice()
        .sort((a, b) => a.n.localeCompare(b.n))
        .map(e => {
          const c = find(e.n);
          return (
            '<button class="dl" data-act="card" data-n="' +
            esc(e.n) +
            '">' +
            (c ? '<img alt="" src="' + artFor(c, e) + '">' : '<span></span>') +
            '<span class="q">' +
            e.q +
            '×</span><span class="nm">' +
            esc(e.n) +
            '</span><span class="cost">' +
            (c ? pips(c.m) : '') +
            '</span><span class="lk"></span><span class="pr">' +
            money(c) +
            '</span></button>'
          );
        })
        .join('') +
      '</div>'
    );
  };
  setModal(
    '<div class="panel" role="dialog" aria-label="Compare decks"><div class="ph"><h2>Compare decks</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<div class="row"><label class="lab" for="cmp-with" style="margin:0">Compare ' +
    esc(d.name) +
    ' with</label><select id="cmp-with" style="flex:1 1 200px;min-width:0;width:auto">' +
    others
      .map(x => '<option value="' + esc(x.id) + '"' + (x.id === o.id ? ' selected' : '') + '>' + esc(x.name) + '</option>')
      .join('') +
    '</select></div>' +
    '<p class="note" style="margin:0">' +
    both +
    ' card' +
    (both === 1 ? '' : 's') +
    ' in both decks.</p><div class="row" style="align-items:flex-start;gap:12px">' +
    col(d, onlyA) +
    col(o, onlyB) +
    '</div></div>');
  $('#modal').hidden = false;
}
// How many cards in the deck have an upgrade (each card once, however many options it has), plus cards to fix or drop.
// Never suggest a card the deck already has (Commander allows one copy): a last check on every pick, alternative and fix shown.
function hasCard(d, n) {
  if (!d || !n) return false;
  const k = keyOf(n),
    c = find(n),
    k2 = c ? keyOf(c.n) : k;
  return (
    d.cards.some(e => {
      const x = keyOf(e.n);
      if (x === k || x === k2) return true;
      const ec = find(e.n);
      return !!ec && !!c && ec._k === c._k;
    }) || [d.commander, d.partner].some(x => x && (keyOf(x) === k || keyOf(x) === k2))
  );
}
// The Upgrades tab's number: how many cards are recommended to swap out at this deck's own price level (owner, 30 Oct), each
// copy counted, so it matches that level's "Upgrades left" chip; plus any fixes or cards to drop that aren't already counted.
function upCardCount(R, d) {
  const t = d && TIERS[d.tier] ? d.tier : 'apex',
    seen = new Set();
  let n = 0;
  // every card the list suggests replacing, at any price level: the Upgrades page walks through all of them ("Upgrade 1 of N"),
  // so the tab counts the same cards (owner, 12 Nov: it counted only the deck's own price level and never matched)
  R.paths.forEach(L => {
    const p = tierPick(L, t) || tierPick(L, 'apex') || tierPick(L, 'mid') || tierPick(L, 'budget');
    if (!p || (d && !entryOf(d, p.cut)) || seen.has(keyOf(p.cut))) return;
    seen.add(keyOf(p.cut));
    n += p.q || 1;
  });
  (R.fixes || []).forEach(p => {
    if (!seen.has(keyOf(p.cut))) (seen.add(keyOf(p.cut)), n++);
  });
  (R.drops || []).forEach(p => {
    if (!seen.has(keyOf(p.n))) (seen.add(keyOf(p.n)), n++);
  });
  return n;
}
// the deck's name, player, folder and tags (moved from the Build panel, owner 13 Dec: the left panel is only about building)
function deckInfoHtml(d, A) {
  return (
    // owner, 14 Dec ("In the actual deck list we need to be able to edit the decks name"): the name box is always shown at the top
    // of the Decklist tab (it was folded away); the header title follows as you type (events.js 'input'); More… > Rename jumps here
    '<div class="row dname"><label class="lab" for="deck-name" style="margin:0;white-space:nowrap">Deck name</label><input type="text" id="deck-name" value="' +
    esc(d.name) +
    '" maxlength="60" enterkeyhint="done" autocomplete="off" style="flex:1 1 200px;min-width:0;width:auto"><span class="lab dstat">' +
    deckStat(d, A) +
    '</span></div>' +
    gamePlanLine(d) + // a phone's way to the game plan (ui/gameplan.js)
    // what can be read about the deck, folded, side by side where there is room; the cards come first (owner, 27 Dec)
    '<div class="dfolds"><details class="grp dmeta" id="dinfo"' + (S.dinfoOpen ? ' open' : '') + '><summary><span class="lab" style="margin:0">Player, folder and tags</span></summary>' +
    playerSel('deck-player', playerOf(d)) +
    orgBox(d) +
    '</details>' +
    goalHtml(d) + // Does it match? (ui/plansum.js)
    (d === S.draft && typeof apexHtml === 'function' ? apexHtml(d) : '') + // Strategies compared (ui/apex.js)
    '</div>'
  );
}
// the decklist's rows, cards to add that match the search (ui/compare.js), and Considering
const listBody = d => listRows(d, S.deckQ) + listAddHtml(d, S.deckQ) + considerHtml(d);
function listFind() {
  const el = $('#rows'),
    d = cur();
  if (el && d) patchHtml(el, listBody(d));
}
function listPanel(d, A) {
  return (
    deckInfoHtml(d, A) +
    // owner, 14 Dec: no buttons here (Add to buy list removed as confusing; Export list moved to the More… menu); View all (the same list again in a pop-up) is gone; search, then the Group/Sort/Show drop-downs
    '<div class="dfind"><input type="search" id="deck-q" placeholder="Search this deck by name, type or rules text" autocomplete="off" value="' +
    esc(S.deckQ || '') +
    '">' +
    listBar(d) +
    '</div><div class="scroll rows" id="rows" data-keep>' +
    listBody(d) +
    '</div>'
  );
}
// Buy list: grouped by the card being replaced. Each group lists every card that could take its place,
// weakest to strongest. Groups are ordered by the replaced card's color, then A–Z.
const BUY_GROUPS = [
  ['W', 'White'],
  ['U', 'Blue'],
  ['B', 'Black'],
  ['R', 'Red'],
  ['G', 'Green'],
  ['M', 'Multicolor'],
  ['C', 'Colorless'],
  ['L', 'Land']
];
// Cards the player chose to buy for a deck (from card search or any card's details). Kept with the deck, so they are saved,
// backed up and restored with it. They are not part of the decklist until the player adds them.
const wantOf = d => d.want || (d.want = []);
// Where a deck came from. Decks built from scratch (generated, or started empty) get an "I don't have this" button on their
// recommendations; precons and imported lists do not. Decks saved before this was recorded: generated and precon decks are
// recognised, anything else counts as imported (no button).
const srcOf = d =>
  d.src ||
  (d.auto === 'precon'
    ? 'precon'
    : d.plan || d.auto === 'commander' || / \(generated\)$/.test(d.name || '')
      ? 'generated'
      : 'import');
const fromScratch = d => !!d && (srcOf(d) === 'scratch' || srcOf(d) === 'generated');
// "I don't have this": the card goes on the deck's buy list and is marked wherever it is shown; nothing is hidden.
const lacks = (d, n) => !!d && (d.lack || []).some(x => keyOf(x) === keyOf(n));
function lackBtn(d, n) {
  if (!fromScratch(d) || !n) return '';
  const on = lacks(d, n) || wantOf(d).some(x => keyOf(x.n) === keyOf(n));
  return on
    ? '<span class="chip good">On the buy list</span>'
    : '<button class="btn sm" data-act="lack" data-n="' +
        esc(n) +
        '" aria-label="Add ' +
        esc(n) +
        ' to the buy list">Add to buy list</button>';
}
// Add to Buy List on an upgrade row: puts the suggested card on this deck's buy list (any deck); the deck itself is unchanged.
function upBuyBtn(d, n) {
  if (!d || !n) return '';
  return wantOf(d).some(x => keyOf(x.n) === keyOf(n)) || lacks(d, n)
    ? '<span class="chip good">On the Buy List</span>'
    : '<button class="btn sm" data-act="up-buy" data-n="' +
        esc(n) +
        '" aria-label="Add ' +
        esc(n) +
        ' to the buy list">Add to Buy List</button>';
}
function wantFit(d, c) {
  if (!c) return 'not in the card data';
  if (d.format === 'commander' && find(d.commander) && !c.ci.every(z => ctxOf(d).ident.includes(z))) return 'outside its colors';
  if (!legalIn(c, d.format)) return 'not legal in ' + (d.format === 'commander' ? 'Commander' : 'Standard');
  return '';
}
// The printing chosen in the card window (set and price), kept with a buy-list entry; exports still use the card's own name.
function pickPrint(c) {
  return c && S.modalCard === c.n && S.pick && S.pick.set && S.pick.id
    ? Object.assign({pid: S.pick.id, ps: S.pick.set, pp: S.pick.p != null ? S.pick.p : undefined}, S.pick.sc ? {psc: S.pick.sc, pcn: S.pick.cn || ''} : {})
    : {};
}
function addWant(d, name, pr) {
  const c = find(name),
    n = c ? c.n : name,
    old = wantOf(d).find(x => keyOf(x.n) === keyOf(n));
  if (old) {
    if (pr && pr.pid) Object.assign(old, pr);
    return false;
  }
  const w = Object.assign({n, q: 1, at: Date.now()}, pr || {});
  if (typeof pwStamp === 'function') pwStamp(w); // the price on the day it went on the list (ui/pricewatch.js)
  wantOf(d).push(w);
  return true;
}
function buyData(d) {
  const hasPlan = d.plan && d.plan.length,
    R = hasPlan ? {paths: [], fixes: []} : recsFor(d),
    grp = c => (!c ? 'C' : tags(c).land ? 'L' : c.ci.length > 1 ? 'M' : c.ci[0] || 'C'),
    order = BUY_GROUPS.map(g => g[0]);
  const item = (p, t) => {
    const c = find(p.add);
    return {n: p.add, q: p.q, p: c ? c.p : null, t, gain: p.gain || 0};
  };
  // the suggestions are worked out once and kept with the deck (owner, 24 Oct: cards already bought vanished when the engine
  // changed); a card that went into the deck, or whose card it replaces left, drops out; Refresh works them out again
  const snap = hasPlan ? null : buySnap(d, R),
    bought = new Set((d.bought || []).map(keyOf));
  const groups = (snap ? snap.groups : [])
    .filter(G => entryOf(d, G.cut))
    .map(G => ({
      cut: G.cut,
      g: grp(find(G.cut)),
      opts: G.opts
        .filter(o => !hasCard(d, o.n) || isBasic(o.n))
        .map(o => Object.assign(item({add: o.n, q: o.q, gain: o.gain}, o.t), {got: bought.has(keyOf(o.n))}))
    }))
    .filter(G => G.opts.length)
    .sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g) || a.cut.localeCompare(b.cut));
  const fixes = R.fixes
    .filter(p => !isBasic(p.add))
    .map(p => ({cut: p.cut, why: p.fix ? p.cutWhy[0] : p.why[0], opts: [item(p, '')]}));
  if (hasPlan)
    d.plan
      .filter(x => !x.own && !x.basic)
      .forEach(x => {
        const mk = (n, gain) => {
          const c = find(n);
          return {n, q: x.q, p: c ? c.p : null, t: tierOfPrice(c), gain};
        };
        groups.push({
          cut: x.a,
          slot: true,
          g: grp(find(x.a)),
          opts: [x.b && mk(x.b, 1), x.m && mk(x.m, 2), mk(x.a, 3)].filter(o => o && !isBasic(o.n))
        });
      });
  if (hasPlan) groups.sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g) || a.cut.localeCompare(b.cut));
  const want = (d.want || []).map(x => {
    const c = find(x.n);
    return {
      n: x.n,
      q: x.q,
      p: entryPrice(x, c),
      ps: x.ps,
      inDeck: !!entryOf(d, x.n),
      lack: x.from === 'lack'
    };
  });
  const count = groups.reduce((s, G) => s + G.opts.length, 0) + fixes.length + want.length;
  return {groups, fixes, want, count};
}
function buySnap(d, R) {
  if (d.buySnap && d.buySnap.groups) return d.buySnap;
  if (!R || R.pending || (R.pool && !R.poolDone) || !R.paths.length) return null;
  d.buySnap = {
    at: new Date().toISOString().slice(0, 10),
    // the same columns the upgrade list shows (tierCols): the slot's best card is its Apex card, whatever it costs
    groups: R.paths.map(L => {
      const C = tierCols(L.opts, p => p.beaten);
      return {
        cut: L.cut,
        opts: TIER_KEYS.filter(t => C[t])
          .map(t => ({n: C[t].add, q: C[t].q, t, gain: C[t].gain || 0}))
          .sort((a, b) => a.gain - b.gain)
      };
    })
  };
  persistSoon();
  return d.buySnap;
}
function buyText(d) {
  const B = buyData(d),
    L = [
      '// ' + d.name + ' · Compare Options (not a cart list)',
      '// Grouped by the card each one replaces. Options run weakest to strongest; choose one per group. For a cart, use Export Confirmed Purchases.'
    ];
  if (!B.count) L.push('// nothing to buy right now');
  if (B.want.length) {
    L.push('', '// Added by you');
    B.want.forEach(x => L.push(x.q + ' ' + x.n));
  }
  B.fixes.forEach(G => {
    L.push('', '// Fix: replaces ' + G.cut);
    G.opts.forEach(x => L.push(x.q + ' ' + x.n));
  });
  B.groups.forEach(G => {
    L.push('', G.slot ? '// For the ' + G.cut + ' slot' : '// Replaces ' + G.cut);
    G.opts.forEach(x => L.push(x.q + ' ' + x.n));
  });
  return L.join('\n') + '\n';
}
function buyHtml(d) {
  const B = buyData(d),
    est = DBINFO.source === 'starter' ? '~' : '';
  const row = x =>
    '<button class="dl buy" data-act="card" data-n="' +
    esc(x.n) +
    '"><span class="q">' +
    x.q +
    '×</span><span class="nm">' +
    esc(x.n) +
    printTag(find(x.n)) +
    '</span>' +
    (x.t
      ? '<span class="chip gold"' +
        (driftOf(d, x.n, x.t) ? ' title="$' + driftOf(d, x.n, x.t).p.toFixed(2) + ' when it was picked"' : '') +
        '>' +
        TIERS[x.t].label +
        (driftOf(d, x.n, x.t) ? ' · was $' + driftOf(d, x.n, x.t).p.toFixed(2) : '') +
        '</span>'
      : '<span></span>') +
    '<span class="pr">' +
    money(find(x.n)) +
    '</span></button>';
  const box = (G, fix) => {
    const c = find(G.cut);
    return (
      '<div class="buygrp"><button class="sw out" data-act="card" data-n="' +
      esc(G.cut) +
      '">' +
      (c ? '<img alt="" src="' + artFor(c) + '">' : '<span></span>') +
      '<span><small>' +
      (fix ? esc(G.why || 'Needs replacing') : G.slot ? 'Open slot · built for' : 'Replaces') +
      '</small>' +
      esc(G.cut) +
      '</span><em>' +
      (G.opts.length > 1 ? G.opts.length + ' options' : '1 option') +
      '</em></button>' +
      G.opts
        .map(
          x =>
            '<div class="row" style="flex-wrap:nowrap;gap:6px"><div style="flex:1;min-width:0">' +
            row(x) +
            '</div><button class="btn sm' +
            (x.got ? ' pri' : '') +
            '" data-act="buy-got" data-n="' +
            esc(x.n) +
            '" aria-pressed="' +
            !!x.got +
            '" title="Mark that you have bought this card">' +
            (x.got ? 'Bought ✓' : 'Bought?') +
            '</button></div>'
        )
        .join('') +
      '</div>'
    );
  };
  const wantHtml = B.want.length
    ? '<div class="grp"><span class="lab">Added by you · ' +
      B.want.length +
      ' card' +
      (B.want.length === 1 ? '' : 's') +
      (B.want.some(x => x.p != null) ? ' · ' + est + '$' + B.want.reduce((a, x) => a + (x.p || 0) * x.q, 0).toFixed(2) : '') +
      (typeof prtBuyNote === 'function' ? prtBuyNote(d) : '') + // V4 printing choice (ui/printing.js)
      (typeof pwListNote === 'function' ? pwListNote(d.want) : '') + // price change since added (ui/pricewatch.js)
      '</span>' +
      (typeof prtPrefHtml === 'function' ? prtPrefHtml(d) : '') + // On-theme printings switch (moved here from Build a Deck, owner approved 20 Dec)
      B.want
        .map(
          (x, i) =>
            '<div class="row" style="flex-wrap:wrap;gap:6px"><div style="flex:1 1 200px;min-width:0">' +
            row(x) +
            '</div>' +
            (x.lack
              ? '<span class="chip warn" title="Added to the buy list from a recommendation">From a suggestion</span>'
              : '') +
            (x.inDeck ? '<span class="chip good">In the deck</span>' : '') +
            (typeof pwChip === 'function' ? pwChip(d.want[i]) + pwOffer(d, i) : '') +
            (typeof colBuyChips === 'function' ? colBuyChips(d.want[i], d.id) + colGotBtn(d.id, i, d.want[i]) : '') + // owned / other lists / Got it (ui/collection.js)
            (typeof prtBuyHtml === 'function' ? prtBuyHtml(d, i) : '') +
            '<button class="ico" data-act="want-rm" data-v="' +
            i +
            '" aria-label="Remove ' +
            esc(x.n) +
            ' from the buy list" title="Remove from the buy list">×</button></div>'
        )
        .join('') +
      '</div>'
    : '';
  if (B.count === B.want.length && B.want.length)
    return (
      wantHtml +
      '<p class="note" style="margin:0">No upgrades to suggest beyond the cards you added' +
      (isAimed(d) ? '.' : ': set up the build to see suggested upgrades too.') +
      '</p>'
    );
  if (!B.count)
    return (
      '<p class="note" style="margin:0">Nothing to buy right now: no card in this deck has a worthwhile upgrade' +
      (DBINFO.complete ? '.' : ' yet. Card data is still downloading, so this list will grow.') +
      '</p>'
    );
  return (
    wantHtml +
    '<p class="note" style="margin:0">Grouped by the card being replaced. Each group lists the cards that could take its place, weakest to strongest, so you only need one per group.' +
    (d.buySnap && d.buySnap.at
      ? ' Suggestions as worked out on ' +
        d.buySnap.at +
        '; they stay put until you refresh them. <button class="btn sm" data-act="buy-refresh">Refresh suggestions</button>'
      : '') +
    (DBINFO.complete ? '' : ' Card data is still downloading, so this list will grow.') +
    '</p>' +
    (B.fixes.length
      ? '<div class="grp"><span class="lab">Fixes this deck needs</span>' + B.fixes.map(G => box(G, true)).join('') + '</div>'
      : '') +
    BUY_GROUPS.map(([k, label]) => {
      const gs = B.groups.filter(G => G.g === k);
      return gs.length ? '<div class="grp"><span class="lab">' + label + '</span>' + gs.map(G => box(G)).join('') + '</div>' : '';
    }).join('')
  );
}
// Deck value chip: the total price of the cards in the deck ("+" when some cards have no price yet).
function priceChip(A) {
  return A.price > 0
    ? '<span class="chip gold" title="Total price of the cards in this deck">' +
        (DBINFO.source === 'starter' ? '~' : '') +
        '$' +
        Math.round(A.price).toLocaleString() +
        (A.priced ? '' : '+') +
        '</span>'
    : '';
}
// Export Confirmed Purchases (owner, 6 Dec): the cart for TCGplayer Mass Entry, from cartOf (engine/contract.js). `decks` are the
// decks kept built at the same time; owned copies are subtracted once across them. Cards whose printing it cannot pin are listed.
function cartFor(decks, other) {
  // copies that sit in decks not being bought for are in use: only the free ones and these decks' own are taken off the list
  const own = {},
    roots = new Set(decks.map(libRoot));
  colHold().H.forEach((h, k) => h.held.forEach((q, r) => roots.has(r) || (own[k] = (own[k] || 0) + q)));
  const mine = {};
  Object.entries(lib()).forEach(([n, q]) => {
    const k = keyOf(n),
      away = Math.min(q, own[k] || 0);
    own[k] = (own[k] || 0) - away;
    if (q > away) mine[n] = q - away;
  });
  return cartOf(decks, mine, {other: other || []});
}
function cartRow(decks, where, other) {
  const C = cartFor(decks, other),
    n = C.lines.reduce((a, L) => a + L.q, 0);
  return (
    '<div class="row"><span style="flex:1 1 100%"><span class="lab" style="margin:0">Confirmed Purchases: ' +
    n +
    ' card' +
    (n === 1 ? '' : 's') +
    ' (minus cards you own)</span></span><button class="btn pri sm" data-act="cart-export" data-v="' +
    where +
    '"' +
    (n ? '' : ' disabled') +
    '>Export Confirmed Purchases</button></div>' +
    (C.flagged.length
      ? '<p class="note">Pick these versions by hand on TCGplayer: ' +
        C.flagged.map(L => '<b>' + esc(L.n) + '</b> (' + esc(L.flag) + ')').join(', ') +
        '</p>'
      : '')
  );
}
function cartText(C) {
  return C.text ? C.text + '\n' : '';
}
function buyPanel(d) {
  if (!isAimed(d) && !(d.want || []).length)
    return '<div class="scroll"><div class="gate"><b>Set up the build first</b>The buy list comes from the deck’s upgrade paths, which need the build to be set. You can also add any card from Card search.</div></div>';
  return (
    '<div class="row"><span class="lab" style="flex:1 1 100%;margin:0">Compare Options (choices per card)</span><button class="btn sm" data-act="buy-copy" title="Copy this list as text">Copy</button><button class="btn sm" data-act="buy-save" title="Download this list as a text file">Save as text</button><button class="btn sm" data-act="nav" data-v="buy" title="Every deck’s Buy List together, with one cart for the decks you keep built">All decks’ lists</button></div>' +
    cartRow([d], 'deck') +
    '<div class="scroll" id="buyscroll" data-keep>' +
    buyHtml(d) +
    '</div>'
  );
}
// Export: the decklist (or, for a build in progress, the full build at a tier) as text or a spreadsheet file.
function exportRows(d, what) {
  const rows = d.cards.map(x => ({n: x.n, q: x.q}));
  if (what !== 'deck' && d.plan)
    d.plan.forEach(x => {
      const n = x.own || x.seed || x.basic ? x.a : planPick(x, what),
        r = rows.find(y => y.n === n);
      if (r) r.q += x.q;
      else rows.push({n, q: x.q});
    });
  return rows;
}
// Regenerate: drop the held picks, refresh the commander's play data, and weigh every option again. Reports what changed.
function picksOf(d) {
  const o = [];
  recsFor(d).paths.forEach(L =>
    TIER_KEYS.forEach(t => {
      const p = L.opts[t];
      if (p && !p.beaten) o.push({cut: L.cut, t, n: p.add});
    })
  );
  return o;
}
function openRegen() {
  const d = cur();
  if (!d) return;
  S.modalCard = null;
  const n = Object.keys(d.recP || {}).length;
  setModal(
    '<div class="panel" role="dialog" aria-label="Regenerate upgrades"><div class="ph"><h2>Get new upgrade picks?</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0"><b>The upgrade list is worked out again</b> from the settings on the left. This fetches the latest data and builds the list again from scratch' +
    (n ? ', and releases the ' + n + ' alternative' + (n === 1 ? '' : 's') + ' you chose' : '') +
    '. Cards in your deck, your collection, cards you ruled out and your swap history stay as they are. You can undo it.</p>' +
    '<div class="row"><button class="btn pri" data-act="regen-go">Yes, get new picks</button><button class="btn" data-act="close">Cancel</button></div></div>');
  $('#modal').hidden = false;
}
async function doRegen() {
  S.upOrd = null; // the new list is sorted afresh

  const d = cur();
  if (!d) return;
  const before = picksOf(d),
    c = d.format === 'commander' ? find(d.commander) : null;
  setModal(
    '<div class="panel" role="dialog" aria-label="Regenerate picks"><div class="ph"><h2>Regenerating…</h2><small>' +
    esc(d.name) +
    '</small></div><p class="note think" role="status" style="margin:0">Fetching the latest data and weighing every option again. This can take a minute on a phone.</p></div>');
  $('#modal').hidden = false;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); // the message is on screen before the work starts
  d.recPrev = d.recP || {};
  d.recP = {};
  d.regenAt = new Date().toISOString().slice(0, 10);
  refUnpin(d); // the power bar's reference builds are worked out again from the deck as it is now
  recDrop(d); // the saved list is not used again
  let fresh = false;
  if (c) {
    const slug = edhSlug(c.n),
      old = lsGet('dc.edh.' + slug);
    try {
      lsSet('dc.edh.' + slug, null);
      EDH = {key: '', map: null, decks: 0, state: ''};
      await loadEdh(c.n);
      fresh = EDH.state === 'ok';
    } catch (err) {}
    if (!fresh && old) {
      lsSet('dc.edh.' + slug, old);
      EDH = {key: '', map: null, decks: 0, state: ''};
      try {
        await loadEdh(c.n);
      } catch (err) {}
    }
    // the theme pages the mechanics rely on come back before anything is weighed, or the new picks would be built without them
    if (EDH.key === c.n && EDH.state === 'ok') {
      try {
        await loadThemes(c.n, d.aims);
      } catch (err) {}
    }
    for (let i = 0; i < 80 && !apexFor(d) && analyze(d).size >= 90; i++) await new Promise(r => setTimeout(r, 100));
  }
  touch();
  render();
  await recsReady(d);
  render();
  const after = picksOf(d),
    key = x => x.cut + '|' + x.t + '|' + x.n,
    B = new Set(before.map(key)),
    A = new Set(after.map(key));
  const added = after.filter(x => !B.has(key(x))),
    gone = before.filter(x => !A.has(key(x))),
    same = after.length - added.length;
  const line = (x, lab) =>
    '<button class="dl buy" data-act="card" data-n="' +
    esc(x.n) +
    '"><span class="q">' +
    lab +
    '</span><span class="nm">' +
    esc(x.n) +
    '</span><span class="chip gold">' +
    TIERS[x.t].label +
    '</span><span class="pr">for ' +
    esc(x.cut) +
    '</span></button>';
  setModal(
    '<div class="panel" role="dialog" aria-label="Regenerate picks"><div class="ph"><h2>Picks regenerated</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">' +
    same +
    ' pick' +
    (same === 1 ? '' : 's') +
    ' unchanged · ' +
    added.length +
    ' new · ' +
    gone.length +
    ' no longer suggested.' +
    (c && !fresh ? ' The latest play data could not be fetched, so this used the data already on this device.' : '') +
    '</p>' +
    '<div class="mscroll">' +
    (added.length ? '<div class="grp"><span class="lab">New</span>' + added.map(x => line(x, '+')).join('') + '</div>' : '') +
    (gone.length
      ? '<div class="grp"><span class="lab">No longer suggested</span>' + gone.map(x => line(x, '−')).join('') + '</div>'
      : '') +
    '</div>' +
    '<div class="row"><button class="btn pri" data-act="close">Keep the new picks</button><button class="btn" data-act="regen-undo">Undo</button></div></div>');
  $('#modal').hidden = false;
}

// Upgrade settings (owner, 12 Dec: "Turning on and off these settings needs to be obvious and builds should only have one area
// for adjustment"; "we should have sliders for this stuff"; "if a player wants to put $50 into their deck. It should tell them
// where the most efficient $50 would be"): sliders at the top of the deck's Build panel on the left, with every other modifier of the deck; the Upgrades tab shows what they buy. Each says in words what its position does. Engine side: engine/strength.js upSetOf / strW / upMaxOk.
const UPSET_PRICES = [1, 2, 3, 5, 8, 12, 20, 30, 50, 100, null],
  UPSET_SPEND = [0, 10, 25, 50, 75, 100, 150, 200, 300, 500, 1000, null],
  UPSET_POP_LAB = ['Card strength only', 'Mostly card strength', 'Half and half', 'Mostly what players run', 'What players run'],
  UPSET_THEME_LAB = ['Best build', 'Lean on theme', 'Creatures on theme', 'Mostly on theme', 'All on theme'], // ends renamed (owner, 14 Dec)
  // Stay on theme, five notches (owner, 13 Dec: three named stops, "Put 5 notches on the slider"): the level stored in
  // d.upSet.theme (0-4) and what each one does; the rules are engine/library.js themeLockOf
  THEME_STOPS = [
    [0, 'Best build', 'The strongest cards for this deck; the theme is ignored.'],
    [1, 'Lean on theme', 'On-theme cards are preferred, a little below the strongest cards from any set.'],
    [2, 'Creatures on theme', 'Every creature fits the commander’s theme; the other cards are the strongest for the deck.'],
    [3, 'Mostly on theme', 'Every card fits the theme except ramp, card draw, removal and board wipes, which can be the strongest from any set.'],
    [4, 'All on theme', 'Every card fits the theme, like a packaged precon: the best on-theme version of this deck rather than the most competitive one.']
  ];
const THEME_KEEP = ' Lands, Sol Ring and Arcane Signet always stay, and a health problem no on-theme card fixes is fixed with the best card from outside the theme.';
const themeStop = v => Math.max(0, Math.min(4, Math.round(+v || 0)));
// the two ends of a slider, named under it (owner, 14 Dec)
const slEnds = (a, b) => '<div class="slends" aria-hidden="true"><span>← ' + esc(a) + '</span><span>' + esc(b) + ' →</span></div>';
function upSetPricePos(max) {
  if (max == null) return UPSET_PRICES.length - 1;
  let i = UPSET_PRICES.findIndex(v => v != null && v >= max);
  return i < 0 ? UPSET_PRICES.length - 1 : i;
}
// the slider stop nearest above a typed amount
const spendPos = v => {
  const i = UPSET_SPEND.findIndex(x => x != null && x >= v);
  return i < 0 ? UPSET_SPEND.length - 2 : i;
};
// part 'up' (the Upgrades tab): what to spend and the most a new card may cost; part 'build' (the Build panel on the left, owner,
// 13 Dec: "I want the left panel in the deck editor to always be about regenerating or generating a deck for the first time"):
// Stay on theme, which steers both the builds and the upgrades
function upSetHtml(d, part) {
  const u = typeof upSetOf === 'function' && upSetOf(d);
  if (!u || d.format !== 'commander' || (d.plan && d.plan.length)) return '';
  const pos = upSetPricePos(u.max),
    spos = u.spend == null ? UPSET_SPEND.length - 1 : spendPos(u.spend),
    // compact (fits an iPad with the other sections folded): the label and its value on one line, the slider under it; what
    // each one does is in the ? pop-up, and the note only when the setting is not the default
    // owner, 14 Dec ("Sliders ... should show clear ... on theme should say all on theme on one side and best build on the other
    // side"): both ends of every slider are named under it
    slider = (id, label, val, max, text, note, ends) =>
      '<div class="upset-row"><div class="row" style="justify-content:space-between;gap:6px"><label class="lab" for="' + id + '" style="margin:0">' + label + '</label>' +
      '<output for="' + id + '" class="upset-val">' + esc(text) + '</output></div>' +
      '<input type="range" id="' + id + '" min="0" max="' + max + '" step="1" value="' + val + '" aria-valuetext="' + esc(text) + '" style="width:100%;accent-color:var(--pal-primary)">' +
      (ends ? slEnds(ends[0], ends[1]) : '') +
      (note ? '<p class="note" style="margin:0">' + note + '</p>' : '') + '</div>';
  // short (owner, 12 Dec: "All panels are to be simplified with each function having deeper explanation in a pop up"): one line
  // under each slider, the rest behind the ? button (ui/upgrades.js EXPLAIN.upset)
  if (part === 'build')
    return (
      '<div class="grp upset" id="upset-build" role="group" aria-label="Stay on theme">' +
      (themeCtx(d).fam.size || themeCtx(d).types.size
        ? themeLvHtml('theme-lv', u.theme).replace('<input ', '<input id="upset-theme" ') // a slider again (owner, 26 Dec: "There should be levels to that"), the same four levels as Build a Deck
        : '<p class="note" style="margin:0">Stay on theme: no theme for this commander</p>') +
      '</div>'
    );
  const defU = u.max == null && u.spend == null;
  return (
    '<div class="grp upset" id="upset" role="group" aria-label="Money to spend on upgrades"><div class="row spendrow"><label class="lab" for="upset-amt">Money to spend</label>' +
    (typeof explainBtn === 'function' ? explainBtn('upset') : '') +
    // the exact amount can be typed (owner, 28 Dec: "say they have 50 dollars to spend or whatever the amount is"); empty = no limit
    '<span class="spendamt">$<input type="number" id="upset-amt" min="0" step="any" inputmode="decimal" enterkeyhint="done" placeholder="No limit" value="' + (u.spend == null ? '' : u.spend) + '" aria-label="Dollars to spend on upgrades"></span></div>' +
    '<input type="range" id="upset-spend" min="0" max="' + (UPSET_SPEND.length - 1) + '" step="1" value="' + spos + '" aria-label="Money to spend on upgrades" aria-valuetext="' + (u.spend == null ? 'No limit' : '$' + u.spend) + '" style="width:100%;accent-color:var(--pal-primary)">' +
    slEnds('$0', 'No limit') +
    // one price control (owner, 22 Dec: no sliders too similar to others): the per-card slider is gone; a cap set before stays
    // until it is taken off here
    (u.max != null ? '<div class="row"><button class="chip" data-act="upset-max-clear">Most per card $' + u.max + ' ×</button></div>' : '') +
    (defU ? '' : '<div class="row"><button class="btn sm" data-act="upset-reset">Reset to defaults</button></div>') +
    '</div>'
  );
}
// a slider moved: store it on the deck and work the upgrades out again
function upSetChange(d, id, v) {
  if (!d || typeof upSetOf !== 'function') return;
  const u = Object.assign({}, UPSET_DEF, d.upSet || {}),
    i = Math.max(0, Math.round(+v || 0));
  if (id === 'upset-max') u.max = UPSET_PRICES[Math.min(UPSET_PRICES.length - 1, i)];
  else if (id === 'upset-spend' || id === 'upset-amt') {
    const n = parseFloat(v);
    u.spend = id === 'upset-spend' ? UPSET_SPEND[Math.min(UPSET_SPEND.length - 1, i)] : isFinite(n) ? Math.min(99999, Math.max(0, Math.round(n * 100) / 100)) : null;
    delete u.paid; // a new amount is money in hand now: what was spent before is not taken off it
  }
  else if (id === 'upset-pop') u.pop = Math.min(4, i);
  else if (id === 'upset-theme') u.theme = themeStop(i);
  d.upSet = u;
  d.stick = u.theme === 4; // the old "Stick to the theme" switch is the slider's last position
  u.v = 2;
  if (id === 'upset-theme') d.themeFirst = u.theme >= 1; // and Theme first is Lean on theme and up, so builds follow it too
  touch();
  render();
}
// while a slider moves, its words follow it (the upgrades are worked out again when it is let go)
function upSetLive(t) {
  const out = t.parentNode && t.parentNode.querySelector('output'),
    i = Math.max(0, Math.round(+t.value || 0));
  if (t.id === 'upset-amt') return;
  if (t.id === 'upset-spend') {
    const box = $('#upset-amt');
    if (box) box.value = UPSET_SPEND[i] == null ? '' : UPSET_SPEND[i];
    t.setAttribute('aria-valuetext', UPSET_SPEND[i] == null ? 'No limit' : '$' + UPSET_SPEND[i]);
    return;
  }
  if (!out) return;
  const txt = t.id === 'upset-max' ? (UPSET_PRICES[i] == null ? 'Any price' : 'Up to $' + UPSET_PRICES[i]) : t.id === 'upset-pop' ? UPSET_POP_LAB[i] : THEME_STOPS[themeStop(i)][1];
  out.textContent = txt;
  t.setAttribute('aria-valuetext', txt);
}
// the settings in one line, for the Upgrades tab
function upSetSummary(d) {
  const u = upSetOf(d);
  return u ? [u.spend == null ? 'no spending limit' : 'spend $' + u.spend, u.max == null ? 'any price a card' : 'up to $' + u.max + ' a card', 'theme: ' + UPSET_THEME_LAB[u.theme].toLowerCase()].join(' · ') : '';
}
// Regenerate whole deck: a clear warning first (owner, 12 Dec), then a new deck from the Build panel's settings
function openDeckRegen() {
  const d = cur();
  if (!d) return;
  S.modalCard = null;
  setModal(
    '<div class="panel" role="dialog" aria-label="Regenerate whole deck"><div class="ph"><h2>Rebuild the whole deck?</h2><small>' +
    esc(d.name) +
    '</small><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0"><b>Every card is chosen again</b> from the settings on the left (commander, mechanics, filters, colors). The new deck opens as a new, unsaved deck; <b>this deck stays exactly as it is</b> and you can come back to it. Cards you locked are kept.</p>' +
    '<div class="row"><button class="btn pri" data-act="deck-regen-go">Yes, rebuild the whole deck</button><button class="btn" data-act="close">Cancel</button></div></div>');
  $('#modal').hidden = false;
}
