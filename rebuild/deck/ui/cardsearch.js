// ---------- Card search filters (owner, 12 Dec 2026: "When I am searching for cards to add to a deck I should be able to do
// that in its own tab. Called card search ... filter my results based on card type, interaction/mechanics, colors and any
// other filter we can think of"). One filter panel serves two places:
//   the open deck's Card search tab (state S.dsearch, ids "ds-"): starts on cards that fit the deck (its colors and format),
//     every card has Add (or Swap in… when the deck is full) and says how many copies are in the deck;
//   the top bar's Card Search screen (state S.search, ids "s-"): the same filters, no deck.
// Filters: name/text, type (any of) + subtype, colors (includes / exactly / within), job (any of: the app's own role reading),
// keywords (all of), mechanic, What it does, mana value range, max price, rarity (any of), Game Changers, my Collection,
// new cards, hide cards in the deck; sorts from sortSearch (deck.js) plus mana value and name.
const CS_TYPES = ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Planeswalker', 'Land', 'Battle', 'Legendary'],
  CS_COLORS = [['W', 'White'], ['U', 'Blue'], ['B', 'Black'], ['R', 'Red'], ['G', 'Green'], ['C', 'Colorless']],
  CS_KW = ['Flying', 'Trample', 'Haste', 'Vigilance', 'Lifelink', 'Deathtouch', 'Menace', 'Reach', 'First strike', 'Double strike', 'Flash', 'Hexproof', 'Indestructible', 'Ward', 'Defender', 'Cascade'],
  CS_RAR = [['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare'], ['mythic', 'Mythic']],
  CS_PRICE = [['1', '≤ $1'], ['3', '≤ $3'], ['5', '≤ $5'], ['12', '≤ $12'], ['25', '≤ $25']],
  CS_STEP = 60;
// The keywords a card has itself (not ones it gives): its keyword lines, reminder text left out. "Flying, vigilance",
// "Ward {2}", "Ward—Pay 3 life.", "Hexproof from black" count; "Creatures you control have flying" does not.
function csKw(c) {
  if (c._kw) return c._kw;
  const S2 = new Set(),
    L = String(c.o || '').replace(/\([^)]*\)/g, '').split(/\n| \/\/ /);
  for (let ln of L) {
    ln = ln.trim();
    if (!ln || ln.includes(':')) continue;
    const dash = /^([A-Za-z ]+?)\s*—/.exec(ln);
    const items = ln.includes('.') && !dash ? [] : dash ? [dash[1]] : ln.split(/,|;/);
    for (const it of items) {
      const x = it.trim().toLowerCase();
      for (const k of CS_KW) {
        const kl = k.toLowerCase();
        if (x === kl || x.startsWith(kl + ' ')) S2.add(k);
      }
    }
  }
  return (c._kw = S2);
}
// Older saved state (one color, one type) still works: it becomes a one-chip filter.
function csState(f) {
  if (!f.types) f.types = f.type ? [f.type] : [];
  if (!f.colors) f.colors = f.color ? [f.color] : [];
  ['jobs', 'kw', 'rar', 'sets'].forEach(k => {
    if (!Array.isArray(f[k])) f[k] = [];
  });
  if (f.cmode == null) f.cmode = 'incl';
  if (f.q == null) f.q = '';
  if (!f.lim) f.lim = CS_STEP;
  return f;
}
function dsState() {
  if (!S.dsearch) S.dsearch = csState({q: '', fit: true, hideIn: true, sort: ''}); // starts on cards that could go in: fit the deck, not in it yet
  return csState(S.dsearch);
}
const csCount = (f, deck) =>
  f.types.length + (f.sub ? 1 : 0) + f.colors.length + (f.sets || []).length + f.jobs.length + f.kw.length + f.rar.length +
  ['theme', 'what', 'mv0', 'mv1', 'max', 'gc'].filter(k => f[k]).length + (f.own ? 1 : 0) + (f.isnew ? 1 : 0) +
  (deck ? 0 : f.fmt ? 1 : 0); // a deck's Fits / Hide in deck are its starting point, not extra filters
function csNewSince() {
  const t = new Date();
  t.setMonth(t.getMonth() - 12);
  return t.toISOString().slice(0, 7);
}
// Every card that passes the filters (name/text first, then by popularity), unsorted beyond that.
function csMatch(f, d) {
  const base = {fmt: d ? d.format : f.fmt, max: +f.max || 0, theme: f.theme};
  if (d && f.fit) {
    const id = ctxOf(d).ident;
    if (id.length || (d.format === 'commander' && find(d.commander))) base.within = id;
  } else if (!d) base.fmt = f.fmt;
  if (d && !f.fit) base.fmt = '';
  const r = searchCards(f.q, base, 1e6);
  const col = f.colors,
    cols = col.filter(x => x !== 'C'),
    mains = f.types.filter(x => x !== 'Legendary'),
    leg = f.types.includes('Legendary'),
    sub = String(f.sub || '').trim().toLowerCase(),
    jobs = f.jobs,
    kw = f.kw,
    rar = f.rar,
    mv0 = f.mv0 === '' || f.mv0 == null ? null : +f.mv0,
    mv1 = f.mv1 === '' || f.mv1 == null ? null : +f.mv1,
    what = f.what && WHAT_BY[f.what] ? WHAT_BY[f.what].f : null,
    own = f.own ? (d ? ownSet(d) : new Set(Object.keys(lib()).map(norm))) : null, // in a deck: only copies it can use
    since = f.isnew ? csNewSince() : '',
    // Set filter (ideas/cssetfilter, owner approved 13 Dec): every card printed in any chosen set, reprints included, from each
    // set's card list (Scryfall, cached; library.js loadSetCards). A list still loading lets nothing through until it arrives.
    sets = (f.sets || []).map(code => SETCARDS.get(code) || new Set()),
    setCodes = f.sets || [],
    inDeck = d && f.hideIn ? new Set(d.cards.map(e => norm(e.n)).concat([d.commander, d.partner].filter(Boolean).map(norm))) : null;
  const ok = c => {
    if (col.length) {
      const ci = c.ci;
      if (f.cmode === 'exact') {
        if (cols.length ? ci.length !== cols.length || !cols.every(x => ci.includes(x)) : ci.length) return false;
      } else if (f.cmode === 'within') {
        if (!ci.every(x => cols.includes(x))) return false; // colorless cards fit any colors
      } else if (cols.length ? !cols.every(x => ci.includes(x)) : ci.length) return false;
    }
    if (mains.length && !mains.some(t => new RegExp('\\b' + t + '\\b').test(c.t))) return false;
    if (leg && !/\bLegendary\b/.test(c.t)) return false;
    if (sub) {
      const st = (c.t.split('—')[1] || '').toLowerCase();
      if (!st.includes(sub)) return false;
    }
    if (mv0 != null && (c.cmc || 0) < mv0) return false;
    if (mv1 != null && (c.cmc || 0) > mv1) return false;
    if (rar.length && !rar.includes(c.rar)) return false;
    if (f.gc === 'only' && !c.gc) return false;
    if (f.gc === 'hide' && c.gc) return false;
    if (own && !own.has(c._n)) return false;
    if (since && !(c.nw && c.nw >= since)) return false;
    if (inDeck && inDeck.has(c._n)) return false;
    if (setCodes.length && !setCodes.some((code, i) => c.sc === code || sets[i].has(c._n))) return false;
    if (jobs.length) {
      const R = tags(c).roles;
      if (!jobs.some(j => R.has(j))) return false;
    }
    if (kw.length) {
      const K = csKw(c);
      if (!kw.every(k => K.has(k))) return false;
    }
    if (what && !what(c)) return false;
    return true;
  };
  const cards = r.cards.filter(ok);
  return {total: cards.length, cards, alt: r.alt};
}
// Sorted, then cut to what is shown (f.lim; "Show more" adds 60).
function csResults(f, d) {
  let r = csMatch(f, d);
  const lim = f.lim || CS_STEP;
  if (f.sort === 'mv' || f.sort === 'name') {
    const L = r.cards.slice();
    if (f.sort === 'mv') L.sort((a, b) => (a.cmc || 0) - (b.cmc || 0) || (a.r || 1e6) - (b.r || 1e6));
    else L.sort((a, b) => a.n.localeCompare(b.n));
    r = {total: r.total, cards: L, how: f.sort === 'mv' ? 'lowest mana value first' : 'A to Z', alt: r.alt};
  } else if (f.sort) {
    const alt = r.alt;
    r = sortSearch({total: r.total, cards: r.cards}, f.sort, 1e6);
    r.alt = alt;
  }
  return {total: r.total, cards: r.cards.slice(0, lim), how: r.how || '', alt: r.alt, more: r.total > lim};
}
// The filter panel. p = id prefix ("s-" or "ds-"); d = the open deck (deck tab) or null (top bar).
function csFiltersHtml(f, p, d) {
  const opt = (v, l, cur) => '<option value="' + v + '"' + (String(v) === String(cur || '') ? ' selected' : '') + '>' + l + '</option>',
    chip = (g, v, l, on, title) =>
      '<button class="btn sm cschip" data-act="cs-chip" data-v="' + g + '|' + esc(v) + '|' + p + '" aria-pressed="' + !!on + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + l + '</button>',
    grp = (lab, body) => '<div class="csg"><span class="lab">' + lab + '</span><div class="cschips">' + body + '</div></div>',
    n = csCount(f, d),
    open = !!f.open;
  const mvOpts = (cur, last) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map(x => opt(x, x === 7 && last ? '7+' : String(x), cur)).join('');
  let h =
    '<div class="row csbar"><input type="search" id="' + p + 'q" placeholder="Name, type or rules text" value="' + esc(f.q) + '" autocomplete="off" style="flex:1 1 190px;min-width:0;width:auto">' +
    '<button class="btn" data-act="cs-open" data-v="' + p + '" aria-expanded="' + open + '">Filters' + (n ? ' · ' + n : '') + '</button>' +
    (n ? '<button class="btn" data-act="cs-clear" data-v="' + p + '">Clear</button>' : '') +
    '<select id="' + p + 'sort" aria-label="Sort" style="flex:0 1 auto;width:auto">' +
    opt('', 'Sort: best match', f.sort) +
    opt('pop', 'Sort: most played', f.sort) +
    opt('cheap', 'Sort: cheapest', f.sort) +
    opt('dear', 'Sort: most expensive', f.sort) +
    opt('mv', 'Sort: mana value', f.sort) +
    opt('name', 'Sort: name', f.sort) +
    opt('role', 'Sort: by job', f.sort) +
    (sortDeck() ? opt('deck', 'Sort: best for ' + esc(sortDeck().name), f.sort) : '') +
    '</select>' +
    (d ? '' : '<select id="s-prints" aria-label="Printings" style="flex:0 1 auto;width:auto">' + opt('', 'One per card', f.prints ? '1' : '') + opt('1', 'Every printing', f.prints ? '1' : '') + '</select>') +
    '</div>';
  h += '<div class="csf"' + (open ? '' : ' hidden') + '>';
  if (d)
    h += grp(
      'This deck',
      chip('fit', '1', 'Fits this deck', f.fit, 'Only cards in ' + d.name + '’s colors and legal in ' + d.format) +
        chip('hideIn', '1', 'Hide cards in the deck', f.hideIn)
    );
  h += grp('Type <small>any of</small>', CS_TYPES.map(t => chip('types', t, t, f.types.includes(t))).join('') +
    '<input type="search" id="' + p + 'sub" placeholder="Subtype: Elf, Equipment…" value="' + esc(f.sub || '') + '" autocomplete="off" class="cssub">');
  h += grp(
    'Colors',
    CS_COLORS.map(([k, l]) => chip('colors', k, '<i class="pip p' + k + '" aria-hidden="true">' + k + '</i> ' + l, f.colors.includes(k))).join('') +
      '<select id="' + p + 'cmode" aria-label="Color match" class="csmode">' +
      opt('incl', 'Includes these', f.cmode) +
      opt('exact', 'Exactly these', f.cmode) +
      opt('within', 'Within these (commander)', f.cmode) +
      '</select>'
  );
  h += grp('Job <small>any of</small>', SEARCH_JOBS.map(j => chip('jobs', j, JOB_LAB[j][0].toUpperCase() + JOB_LAB[j].slice(1), f.jobs.includes(j))).join(''));
  h += grp('Keywords <small>all of</small>', CS_KW.map(k => chip('kw', k, k, f.kw.includes(k))).join(''));
  h += grp(
    'Mechanics',
    '<select id="' + p + 'theme" aria-label="Mechanic">' + opt('', 'Any mechanic', f.theme) +
      themeKeys().filter(k => k !== 'tribal').map(k => opt(k, THEMES[k].label, f.theme)).join('') + '</select>' +
      '<select id="' + p + 'what" aria-label="What it does">' + opt('', 'Does anything', f.what) + WHAT.map(([k, l]) => opt(k, l, f.what)).join('') + '</select>'
  );
  h += grp(
    'Mana value',
    '<select id="' + p + 'mv0" aria-label="Lowest mana value">' + opt('', 'From any', f.mv0) + mvOpts(f.mv0, true) + '</select>' +
      '<select id="' + p + 'mv1" aria-label="Highest mana value">' + opt('', 'To any', f.mv1) + mvOpts(f.mv1, false).replace(/<option value="7"[^<]*<\/option>/, '') + '</select>'
  );
  h += grp(
    'Price and rarity',
    '<select id="' + p + 'max" aria-label="Price">' + opt('', 'Any price', f.max) + CS_PRICE.map(([v, l]) => opt(v, l, f.max)).join('') + '</select>' +
      CS_RAR.map(([k, l]) => chip('rar', k, l, f.rar.includes(k))).join('')
  );
  // sets: chosen ones as chips with ×, the rest in a drop-down grouped by year (owner, 13 Dec: drop-downs outside deck generation)
  if (!S.setList && !S.setErr && !csFiltersHtml.wait)
    csFiltersHtml.wait = Promise.resolve(ensureSets()).then(() => {
      csFiltersHtml.wait = null;
      if (S.setList) csRedrawFilters(p);
    });
  h += grp(
    'Sets <small>any of, reprints included</small>',
    f.sets.map(code => '<button class="btn sm cschip" data-act="cs-chip" data-v="sets|' + esc(code) + '|' + p + '" aria-pressed="true">' + esc(setName(code)) + ' ×</button>').join('') +
      (S.setList
        ? '<select id="' + p + 'set" aria-label="Add a set"><option value="">+ Add a set…</option>' + setOptionsHtml(f.sets).replace(/value="[^"]*\(([A-Z0-9]+)\)"/g, (m, c) => 'value="' + c.toLowerCase() + '"') + '</select>'
        : '<span class="note">' + (S.setErr ? 'The set list could not be loaded.' : 'Loading the set list…') + '</span>') +
      (f.sets.some(code => !SETCARDS.has(code)) ? '<span class="note">Loading the set’s cards…</span>' : '')
  );
  h += grp(
    'More',
    (d ? '' : '<select id="' + p + 'fmt" aria-label="Format">' + opt('', 'Any format', f.fmt) + opt('commander', 'Commander', f.fmt) + opt('standard', 'Standard', f.fmt) + '</select>') +
      '<select id="' + p + 'gc" aria-label="Game Changers">' + opt('', 'Game Changers: any', f.gc) + opt('only', 'Game Changers only', f.gc) + opt('hide', 'No Game Changers', f.gc) + '</select>' +
      chip('own', '1', d ? 'I own, free to use' : 'In my Collection', f.own) +
      chip('isnew', '1', 'New cards', f.isnew, 'First printed in the last 12 months')
  );
  return h + '</div>';
}
// One result list: count line, then the cards. In a deck each card shows its copies and an Add / Swap in… button.
function csResultsHtml(f, d) {
  const r = csResults(f, d),
    altM = r.alt;
  const A = d ? analyze(d) : null,
    open = A ? A.T.size - A.size : 0;
  let h =
    '<p class="note" style="margin:0">' +
    // plain words (owner, 14 Dec): how many match and how many are shown; the tab's first line says the deck is full
    r.total.toLocaleString() + ' card' + (r.total === 1 ? '' : 's') + ' match' + (r.total === 1 ? 'es' : '') +
    (r.more ? ' · showing the first ' + r.cards.length : '') +
    (r.how ? ' · ' + esc(r.how) : '') +
    (DBINFO.source === 'starter' ? ' · from the starter card list only' : '') +
    (d && !f.fit ? ' · including cards outside this deck’s colors' : '') +
    '</p><div class="cards' + (d ? ' csres' : '') + '">';
  h += r.cards
    .map(c => {
      const ex = upBadge(c) + (altM && altM.get(c._k) ? '<span class="chip gold altnm" title="Found by this printed name">' + esc(altM.get(c._k)) + '</span>' : '') + colFindLine(c.n, d && d.id);
      if (!d) return cardHtml(c, true, null, ex);
      const en = entryOf(d, c.n),
        isCmd = [d.commander, d.partner].some(x => x && norm(x) === c._n),
        full = en && en.q >= copyLimit(d, c);
      const act = isCmd
        ? '<span class="chip good">Commander</span>'
        : full
          ? '<span class="chip good">In deck' + (en.q > 1 ? ' ×' + en.q : '') + '</span>'
          : (en ? '<span class="chip good">In deck ×' + en.q + '</span>' : '') +
            '<button class="btn sm' + (open > 0 ? ' pri' : '') + '" data-act="cs-add" data-n="' + esc(c.n) + '">' + (open > 0 ? '+ Add' : 'Swap in…') + '</button>';
      return '<div class="csw">' + cardHtml(c, true, null, ex) + '<div class="csact">' + act + '</div></div>';
    })
    .join('');
  h += '</div>';
  if (r.more) h += '<div class="row" style="justify-content:center"><button class="btn" data-act="cs-more" data-v="' + (d ? 'ds-' : 's-') + '">Show ' + Math.min(CS_STEP, r.total - r.cards.length) + ' more</button></div>';
  return h;
}
// The open deck's Card search tab.
function csDeckPanel(d) {
  const f = dsState();
  return (
    '<div class="scroll cspane" id="ds-scroll" data-keep>' + csFiltersHtml(f, 'ds-', d) +
    '<div id="ds-res" class="grp">' + csResultsHtml(f, d) + '</div></div>'
  );
}
const csOf = p => (p === 'ds-' ? dsState() : csState(S.search)),
  csDeckOf = p => (p === 'ds-' ? cur() : null);
function csRefresh(p, keepLim) {
  const f = csOf(p);
  if (!keepLim) f.lim = CS_STEP;
  const el = $('#' + p + 'res');
  if (!el) return;
  patchHtml(el, p === 's-' ? searchResults() : csResultsHtml(f, csDeckOf(p)));
}
// Redraws the filter panel in place (chip and Clear changes), keeping focus out of the text boxes.
function csRedrawFilters(p) {
  const f = csOf(p),
    box = $('#' + p + 'q');
  if (!box) return;
  const bar = box.closest('.csbar'),
    panel = bar && bar.nextElementSibling;
  if (!bar || !panel || !panel.classList.contains('csf')) return;
  const t = document.createElement('div');
  patchHtml(t, csFiltersHtml(f, p, csDeckOf(p)));
  bar.replaceWith(t.children[0]);
  panel.replaceWith(t.children[0]);
}
function csAct(act, v, n) {
  if (act === 'cs-chip') {
    const [g, val, p] = String(v).split('|'),
      f = csOf(p);
    if (['fit', 'hideIn', 'own', 'isnew'].includes(g)) f[g] = !f[g];
    else {
      const L = f[g],
        i = L.indexOf(val);
      if (i < 0) L.push(val);
      else L.splice(i, 1);
      if (g === 'types') f.type = '';
      if (g === 'colors') f.color = '';
    }
    csRedrawFilters(p);
    csRefresh(p);
    return true;
  }
  if (act === 'cs-open') {
    const f = csOf(v);
    f.open = !f.open;
    csRedrawFilters(v);
    return true;
  }
  if (act === 'cs-clear') {
    const f = csOf(v);
    Object.assign(f, {sets: [], types: [], sub: '', colors: [], cmode: 'incl', jobs: [], kw: [], rar: [], theme: '', what: '', mv0: '', mv1: '', max: '', gc: '', own: false, isnew: false, type: '', color: ''});
    if (v === 's-') f.fmt = '';
    else Object.assign(f, {fit: true, hideIn: true});
    csRedrawFilters(v);
    csRefresh(v);
    return true;
  }
  if (act === 'cs-more') {
    const f = csOf(v);
    f.lim = (f.lim || CS_STEP) + CS_STEP;
    csRefresh(v, true);
    return true;
  }
  if (act === 'cs-add') {
    const d = cur(),
      c = find(n);
    if (!d || !c) return true;
    const A = analyze(d);
    // off-color, not legal, or no open slot: the card's details explain it and offer the swaps
    if (offColor(d, c) || !legalIn(c, d.format) || A.T.size - A.size <= 0) {
      openCard(n);
      return true;
    }
    return false; // the rest is the card's own Add to deck (events.js 'add-to-deck')
  }
  return false;
}
// Text and select changes for either panel; returns true when it handled the event.
function csInput(t) {
  const m = /^(ds-|s-)(q|sub)$/.exec(t.id || '');
  if (!m) return false;
  const f = csOf(m[1]);
  f[m[2]] = t.value;
  clearTimeout(csInput.t);
  csInput.t = setTimeout(() => csRefresh(m[1]), 160);
  return true;
}
function csChange(t) {
  const sm = /^(ds-|s-)set$/.exec(t.id || '');
  if (sm) {
    const f = csOf(sm[1]),
      code = t.value;
    if (code && !f.sets.includes(code)) {
      f.sets.push(code);
      Promise.resolve(loadSetCards([code])).then(() => {
        csRedrawFilters(sm[1]);
        csRefresh(sm[1]);
      });
    }
    csRedrawFilters(sm[1]);
    csRefresh(sm[1]);
    return true;
  }
  const m = /^(ds-|s-)(sort|cmode|theme|what|mv0|mv1|max|gc|fmt)$/.exec(t.id || '');
  if (!m) return false;
  csOf(m[1])[m[2]] = t.value;
  csRefresh(m[1]);
  return true;
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, {csKw, csMatch, csState});
