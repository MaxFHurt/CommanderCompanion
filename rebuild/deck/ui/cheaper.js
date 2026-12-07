// ----- Versions tab and cheaper picks (owner, 7 Dec: "we can't lose the neat tab system we had going for those versions",
// "offer the player cheaper options for cards like Lotus Petal") -----
// Every Commander deck has three ready versions, one per price level (Budget under $3 a card, Mid under $12, Apex any price),
// shown as tabs on the deck's Versions tab like a tiered precon list: each is a whole deck the generator built at that level
// from this deck's commander, mechanics and rules, to use instead of this deck or save as its own deck. The deck's own level
// is its current cards. Versions are built when first opened (one at a time, on the background core when there is one) and
// kept with the deck in d.tierDecks {budget|mid|apex: {cards, sig, at}}; a change to the deck's settings marks them out of date.
// A card's cheaper pick: the card window lists the cheapest same-job cards under $12 and $3 for a card that costs more; a
// generated deck's own Mid and Budget stand-ins (d.tierAlts, engine/generator.js) come first.

const VER = {busy: null};
// What a version depends on: the deck's commander, mechanics, colours, sets and rules (not its cards).
function verSig(d) {
  return JSON.stringify([d.format, d.commander, d.partner || '', d.aims || [], d.colors || [], d.sets || [], !!d.setsMust, d.contract || null, d.stick || false]);
}
function verOwn() {
  try {
    return ownSet();
  } catch (e) {
    return new Set();
  }
}
const verCost = cards => deckCost({cards, budget: {cmdOwned: true}}, verOwn());
const verOk = d => !!(d && d.format === 'commander' && d.commander && find(d.commander));
// the deck's own level: its cards as they are now
const verMine = d => (TIERS[d.tier] ? d.tier : 'apex');
function verOf(d, t) {
  if (t === verMine(d)) return {cards: d.cards, mine: true};
  const v = (d.tierDecks || {})[t];
  return v ? Object.assign({stale: v.sig !== verSig(d)}, v) : null;
}
// Build one version: a copy of the deck's settings, built empty at that price level (the same build the Generate window makes).
async function verBuild(d, t) {
  if (VER.busy) return;
  VER.busy = {id: d.id, t};
  render();
  try {
    const nd = JSON.parse(JSON.stringify(d));
    ['cards', 'plan', 'versions', 'tierDecks', 'tierAlts', 'review', 'recipe', 'regenUndo', 'base', 'refPin', 'want', 'lack', 'consider', 'buySnap', 'bought', 'archLast'].forEach(k => delete nd[k]);
    nd.cards = [];
    nd.tier = t;
    const co = nd.contract && nd.contract.collection,
      ownFirst = !!(co && co.level >= 2 && libCount() > 0);
    if (nd.contract && nd.contract.budget && nd.contract.budget.limit === 'total') delete nd.budget;
    await genRun(nd, [], ownFirst ? ownSet() : null, ownSet(), t);
    const live = S.profile.decks.find(x => x.id === d.id) || (S.draft && S.draft.id === d.id ? S.draft : null);
    if (live) {
      live.tierDecks = Object.assign({}, live.tierDecks, {[t]: {cards: nd.cards.map(e => ({n: e.n, q: e.q})), sig: verSig(live), at: Date.now()}});
      PROF.dirty = true;
      clearTimeout(saveT);
      saveT = setTimeout(persist, 300);
    }
  } catch (e) {
    console.warn('Version build failed:', e);
    toast('The ' + TIERS[t].label + ' version could not be built. Try again.');
  } finally {
    VER.busy = null;
    render();
  }
}
function verRows(cards, d) {
  const mine = new Set(d.cards.map(e => keyOf(e.n))),
    G = new Map();
  cards.forEach(e => {
    const c = find(e.n),
      ty = c ? (isBasic(c.n) ? 'Basic land' : mainType(c)) : 'Other';
    if (!G.has(ty)) G.set(ty, []);
    G.get(ty).push(e);
  });
  const own = verOwn();
  return [...G.entries()]
    .map(
      ([ty, L]) =>
        '<div class="vgrp"><b class="lab">' +
        esc(ty) +
        ' (' +
        L.reduce((s, e) => s + e.q, 0) +
        ')</b><ul class="vlist">' +
        L.sort((a, b) => a.n.localeCompare(b.n))
          .map(e => {
            const c = find(e.n);
            return (
              '<li><span class="nmb" role="button" tabindex="0" data-act="card" data-n="' +
              esc(e.n) +
              '">' +
              (e.q > 1 ? e.q + '× ' : '') +
              esc(e.n) +
              '</span>' +
              (mine.has(keyOf(e.n)) ? '' : ' <span class="chip gold">Not in your deck</span>') +
              (c && isBasic(c.n) ? '' : c && own.has(c._n) ? ' <span class="chip good">Owned</span>' : ' <small>' + money(c) + '</small>') +
              '</li>'
            );
          })
          .join('') +
        '</ul></div>'
    )
    .join('');
}
function versionsPanel(d) {
  if (!verOk(d)) return '<p class="note">Versions are for Commander decks with a commander.</p>';
  const t = TIERS[S.verT] ? S.verT : verMine(d),
    V = verOf(d, t),
    busy = VER.busy && VER.busy.id === d.id;
  const tab = k => {
    const v = verOf(d, k);
    return (
      '<button data-act="ver-tab" data-v="' +
      k +
      '" class="' +
      (k === t ? 'on' : '') +
      '" aria-pressed="' +
      (k === t) +
      '">' +
      TIERS[k].label +
      '<small>' +
      (v ? '$' + Math.round(verCost(v.cards)).toLocaleString() + (v.mine ? ' · this deck' : '') : busy && VER.busy.t === k ? 'building…' : 'not built yet') +
      '</small></button>'
    );
  };
  let h =
    '<p class="note" style="margin:0 0 8px">Three ready versions of this deck, one per price level, built from its commander, mechanics and rules. Use one instead of this deck, or save it as its own deck. Prices are what you would still buy (cards you own are free).</p>' +
    '<div class="seg" role="tablist" aria-label="Deck versions">' +
    TIER_KEYS.map(tab).join('') +
    '</div><p class="note">' +
    (t === 'apex' ? 'Apex: the strongest cards, at any price.' : t === 'mid' ? 'Mid: every card under $12.' : 'Budget: precon level, every card under $3.') +
    '</p>';
  if (!V) {
    const me = busy && VER.busy.t === t;
    return (
      h +
      '<div class="row"><button class="btn pri" data-act="ver-build" data-v="' +
      t +
      '"' +
      (busy ? ' disabled' : '') +
      '>' +
      (me ? 'Building the ' + TIERS[t].label + ' version…' : 'Build the ' + TIERS[t].label + ' version') +
      '</button></div>' +
      (busy && !me ? '<p class="note">The ' + TIERS[VER.busy.t].label + ' version is being built first.</p>' : '')
    );
  }
  if (V.mine) h += '<p class="note"><b>This is your deck as it is now</b> (its price level is ' + TIERS[t].label + ').</p>';
  else {
    const mine = new Set(d.cards.map(e => keyOf(e.n))),
      theirs = new Set(V.cards.map(e => keyOf(e.n))),
      diff = V.cards.filter(e => !mine.has(keyOf(e.n))).length,
      gone = d.cards.filter(e => !theirs.has(keyOf(e.n)));
    h +=
      (V.stale ? '<p class="note"><span class="chip warn">Out of date</span> Built before this deck’s settings changed. Rebuild it to follow them.</p>' : '') +
      '<p class="note"><b>' +
      diff +
      ' card' +
      (diff === 1 ? '' : 's') +
      ' differ from your deck</b> · $' +
      Math.round(verCost(V.cards)).toLocaleString() +
      ' to buy, against $' +
      Math.round(verCost(d.cards)).toLocaleString() +
      ' for your deck.</p>' +
      '<div class="row"><button class="btn pri" data-act="ver-save" data-v="' +
      t +
      '">Save as a new deck</button><button class="btn" data-act="ver-use" data-v="' +
      t +
      '">Use this version for this deck</button><button class="btn sm" data-act="ver-build" data-v="' +
      t +
      '"' +
      (busy ? ' disabled' : '') +
      '>Rebuild</button></div>' +
      (gone.length
        ? '<details><summary>Leaves out ' +
          gone.length +
          ' of your cards</summary><p class="note">' +
          gone.map(e => esc(e.n)).join(', ') +
          '</p></details>'
        : '');
  }
  return h + '<div class="scroll vrows" data-keep>' + verRows(V.cards, d) + '</div>';
}
function verAct(act, v, n, d) {
  if (!d || !/^ver-/.test(act)) return false;
  if (act === 'ver-tab') {
    S.verT = v;
    render();
    return true;
  }
  if (act === 'ver-build') {
    if (TIERS[v] && verOk(d)) verBuild(d, v);
    return true;
  }
  const V = TIERS[v] && verOf(d, v);
  if (act !== 'ver-use' && act !== 'ver-save') return false; // other ver- actions (History's ver-restore) are not this tab's
  if (!V || V.mine) return true;
  if (act === 'ver-use') {
    // the deck's current cards become its old level's version, so switching back costs nothing
    const old = verMine(d);
    d.tierDecks = Object.assign({}, d.tierDecks, {[old]: {cards: d.cards.map(e => ({n: e.n, q: e.q})), sig: verSig(d), at: Date.now()}});
    d.cards = V.cards.map(e => ({n: e.n, q: e.q}));
    d.tier = v;
    delete d.tierDecks[v];
    S.verT = v;
    recsFor.k = null;
    UNDO.label = 'Use the ' + TIERS[v].label + ' version';
    touch();
    render();
    toast('This deck now uses its ' + TIERS[v].label + ' version. Undo brings the old cards back.');
    return true;
  }
  if (act === 'ver-save') {
    const cp = JSON.parse(JSON.stringify(d));
    ['versions', 'review', 'regenUndo', 'base', 'refPin', 'buySnap', 'bought', 'plan'].forEach(k => delete cp[k]);
    cp.id = uid();
    cp.name = (d.name || 'Deck').replace(/ \((Budget|Mid|Apex)\)$/, '') + ' (' + TIERS[v].label + ')';
    cp.example = false;
    cp.cards = V.cards.map(e => ({n: e.n, q: e.q}));
    cp.tier = v;
    cp.tierDecks = Object.assign({}, d.tierDecks, {[verMine(d)]: {cards: d.cards.map(e => ({n: e.n, q: e.q})), sig: verSig(d), at: Date.now()}});
    delete cp.tierDecks[v];
    cp.updatedAt = Date.now();
    S.profile.decks.splice(Math.max(0, S.profile.decks.indexOf(d) + 1), 0, cp);
    touch();
    render();
    toast('Saved the ' + TIERS[v].label + ' version as “' + cp.name + '”. This deck is unchanged.');
    return true;
  }
  return false;
}
// ----- a card's cheaper picks -----
// The cheapest good stand-ins for a card that costs $3 or more: the generator's own Mid / Budget pick for its slot when the deck
// was generated (d.tierAlts), else the closest same-job card under that price (noHaveList, quick form). One per level.
function cheapPicks(d, n) {
  const c = find(n);
  if (!d || !c || c.p == null || c.p < TIERS.budget.cap || isBasic(c.n) || n === d.commander || n === d.partner) return [];
  const own = verOwn();
  if (own.has(c._n)) return [];
  const slot = (d.tierAlts || []).find(s => s.some(x => x && keyOf(x) === keyOf(n))),
    used = new Set(),
    out = [];
  ['mid', 'budget'].forEach(t => {
    const cap = TIERS[t].cap;
    if (c.p < cap) return;
    let pick = null;
    if (slot) {
      const p = planPick({a: slot[0], m: slot[1], b: slot[2]}, t),
        pc = find(p);
      if (pc && keyOf(p) !== keyOf(n) && !hasCard(d, p) && !used.has(pc._n) && (own.has(pc._n) || (pc.p != null && pc.p < cap)) && mustOk(pc, d)) pick = pc.n;
    }
    if (!pick)
      try {
        const L = noHaveList(d, n, {cap, min: t === 'mid' ? TIERS.budget.cap : null, light: true, skip: used});   // a Mid pick sits in the Mid band
        if (L.length) pick = L[0].n;
      } catch (e) {}
    if (pick) {
      used.add(norm(pick));
      out.push({t, n: pick});
    }
  });
  return out;
}
function cheapHtml(d, n) {
  let P = [];
  try {
    P = cheapPicks(d, n);
  } catch (e) {}
  if (!P.length) return '';
  return (
    '<div class="grp cheap"><span class="lab">Cheaper options</span>' +
    P.map(p => {
      const pc = find(p.n);
      return (
        '<div class="row"><span class="chip gold">' +
        TIERS[p.t].label +
        '</span><span class="nmb" role="button" tabindex="0" data-act="card" data-n="' +
        esc(p.n) +
        '">' +
        esc(p.n) +
        '</span><small>' +
        (pc && verOwn().has(pc._n) ? 'you own it' : money(pc)) +
        '</small><button class="btn sm" data-act="cheap-swap" data-v="' +
        esc(p.n) +
        '" data-n="' +
        esc(n) +
        '" style="margin-left:auto">Swap in</button></div>'
      );
    }).join('') +
    '<p class="note" style="margin:0">Cards that do the same job for less. More choices: I don’t have this card.</p></div>'
  );
}
function cheapAct(act, v, n, d) {
  if (act !== 'cheap-swap' || !d || !v || !n || !hasCard(d, n)) return false;
  const q = (entryOf(d, n) || {q: 1}).q;
  cutCard(d, n, q);
  addCard(d, v, q);
  UNDO.label = 'Swap ' + n + ' for ' + v;
  S.saveNow = true;
  touch();
  $('#modal').hidden = true;
  render();
  toast('Swapped ' + n + ' for ' + v + '.');
  return true;
}
