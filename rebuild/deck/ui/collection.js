// ===== V4 Phase 09: Collection side: physical copies across decks, no duplicate purchases =====
// One physical copy can sit in only one deck at a time. copyNeeds counts, for every card the saved decks use, how many copies
// all of them need together against how many the player owns, so the Collection can show where decks share copies and the
// Buy List can say when a card is already owned (or already on another list) before it is bought twice. Read-only: nothing
// here changes a deck, the library or a list except "Got it" (the player's own tap: copies go into the Collection, the card
// leaves that list). Wording and layout picked under the roadmap rule.
function copyNeeds(decks, owned, o) {
  const opt = o || {},
    key = opt.key || (n => String(n || '').toLowerCase().trim()),
    basic = opt.basic || (() => false),
    have = new Map(),
    M = new Map();
  Object.keys(owned || {}).forEach(n => have.set(key(n), (have.get(key(n)) || 0) + (+owned[n] || 0)));
  (decks || []).forEach(d => {
    const per = new Map(),
      add = (n, q) => {
        if (!n || basic(n)) return;
        const k = key(n),
          x = per.get(k);
        per.set(k, {n: x ? x.n : n, q: (x ? x.q : 0) + (q || 1)});
      };
    add(d.commander, 1);
    add(d.partner, 1);
    (d.cards || []).forEach(e => add(e.n, e.q));
    per.forEach((x, k) => {
      const m = M.get(k) || {n: x.n, own: have.get(k) || 0, need: 0, decks: []};
      m.need += x.q;
      m.decks.push({id: d.id, name: d.name || '', q: x.q});
      M.set(k, m);
    });
  });
  M.forEach(m => (m.short = Math.max(0, m.need - m.own)));
  return M;
}
// Cards owned (at least one copy) that the decks together need more copies of: the "one copy, two decks" cases.
function copyShared(M) {
  return [...M.values()].filter(m => m.own > 0 && m.short > 0 && m.decks.length > 1).sort((a, b) => b.short - a.short || a.n.localeCompare(b.n));
}
if (typeof module !== 'undefined' && module.exports) module.exports = {copyNeeds, copyShared};

// ---------- app side ----------
const COLX = {v: -1, M: null, sig: ''};
function colNeeds() {
  if (typeof S === 'undefined' || !S.profile) return new Map();
  const sig = (S.libV || 0) + '#' + S.profile.decks.map(d => d.id + ':' + (d.updatedAt || 0)).join(',') + '#' + Object.keys(lib()).length;
  if (COLX.sig !== sig || !COLX.M) {
    COLX.sig = sig;
    COLX.M = copyNeeds(S.profile.decks, lib(), {key: keyOf, basic: isBasic});
  }
  return COLX.M;
}
const colOwn = n => {
  const L = lib(),
    k = Object.keys(L).find(x => keyOf(x) === keyOf(n));
  return k ? L[k] : 0;
};
const colDeckNames = m => m.decks.map(x => x.name + (x.q > 1 ? ' (' + x.q + ')' : '')).join(', ');
// Collection row: which decks use the card and whether there are copies enough for all of them.
function colRowChips(n) {
  const m = colNeeds().get(keyOf(n));
  if (!m) return '';
  return m.short > 0
    ? ' <span class="chip warn" title="Your decks use ' + m.need + ' copies together: ' + esc(colDeckNames(m)) + '">Short ' + m.short + ' for ' + m.decks.length + ' deck' + (m.decks.length === 1 ? '' : 's') + '</span>'
    : ' <span class="chip" title="' + esc(colDeckNames(m)) + '">In ' + m.decks.length + ' deck' + (m.decks.length === 1 ? '' : 's') + '</span>';
}
// Collection: the cards you own that your decks share and need more copies of.
function colSharedHtml() {
  const L = copyShared(colNeeds());
  if (!L.length) return '';
  const copies = L.reduce((a, m) => a + m.short, 0);
  return (
    '<div class="grp" id="colshared"><details><summary class="lab">Shared between decks · ' +
    L.length +
    ' card' +
    (L.length === 1 ? '' : 's') +
    ' short ' +
    copies +
    ' cop' +
    (copies === 1 ? 'y' : 'ies') +
    '</summary><p class="note" style="margin:4px 0">You own these, but not enough copies for every deck that uses them at once.</p>' +
    L.slice(0, 60)
      .map(
        m =>
          '<div class="dl libr"><button class="nm" data-act="card" data-n="' +
          esc(m.n) +
          '">' +
          esc(m.n) +
          ' <span class="note">' +
          esc(colDeckNames(m)) +
          '</span></button><span class="pr">own ' +
          m.own +
          ' / need ' +
          m.need +
          '</span></div>'
      )
      .join('') +
    '</details></div>'
  );
}
// Review row: a card you own whose copies your other decks use too ("Copy also in Deck B"). Only when the copies run out.
function colReviewChip(d, e) {
  if (!d || !e || typeof S === 'undefined' || isBasic(e.n)) return '';
  const own = colOwn(e.n);
  if (!own) return '';
  const m = colNeeds().get(keyOf(e.n)),
    others = m ? m.decks.filter(x => x.id !== d.id) : [];
  const used = others.reduce((a, x) => a + x.q, 0);
  if (!others.length || used + (e.q || 1) <= own) return '';
  return '<span class="chip warn colrv" title="You own ' + own + '; ' + esc(colDeckNames({decks: others})) + ' use' + (others.length === 1 ? 's' : '') + ' ' + used + '">Copy also in ' + (others.length === 1 ? esc(others[0].name) : others.length + ' decks') + '</span>';
}
// Buy List row (any list): already owned, or already on another list. x = the list entry; listId = the list it is on.
function colBuyChips(x, listId) {
  if (!x || !x.n || typeof S === 'undefined') return '';
  const own = colOwn(x.n),
    m = colNeeds().get(keyOf(x.n)),
    need = Math.max(m ? m.need : 0, x.q || 1),
    out = [];
  if (own > 0) {
    const enough = own >= need;
    out.push(
      '<span class="chip ' + (enough ? 'warn' : '') + ' colown" title="Copies in your Collection' + (m ? '; your decks use ' + m.need + ' together' : '') + '">' +
        (enough ? 'You own ' + own + ': enough' : 'You own ' + own + ' of ' + need) +
        '</span>'
    );
  }
  const also = (typeof buyGroups === 'function' ? buyGroups() : []).filter(g => g.id !== listId && g.list.some(y => keyOf(y.n) === keyOf(x.n)));
  if (also.length) out.push('<span class="chip colalso" title="' + esc(also.map(g => g.name).join(', ')) + '">Also on ' + (also.length === 1 ? esc(also[0].name) : also.length + ' lists') + '</span>');
  return out.join('');
}
// "Got it": the copies go into the Collection and the card leaves this list (other lists keep theirs).
function colAct(act, v, n) {
  if (act !== 'col-got') return false;
  const [lid, i] = String(v).split('|'),
    g = (typeof buyGroups === 'function' ? buyGroups() : []).find(x => x.id === lid) || (cur() && lid === cur().id ? {list: cur().want || [], deck: cur()} : null),
    w = g && g.list[+i];
  if (!w) return true;
  libAdd(w.n, w.q || 1);
  g.list.splice(+i, 1);
  if (typeof toast === 'function') toast((w.q || 1) + '× ' + w.n + ' added to your Collection and taken off this list.');
  if (typeof touch === 'function') touch();
  render();
  return true;
}
function colGotBtn(listId, i, x) {
  return '<button class="btn sm" data-act="col-got" data-v="' + esc(listId) + '|' + i + '" title="You bought it: add ' + (x.q || 1) + ' to your Collection and take it off this list">Got it</button>';
}
