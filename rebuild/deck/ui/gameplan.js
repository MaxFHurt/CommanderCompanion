// ===== Game plan of a deck you already have (owner, 28 Dec: "We need to have gameplan selections as part of deck building ... I can't
// select all the categories") =====
// A deck you made or pasted in took its plan from what other players build its commander around, two free places were left in a folded
// list, and at five the list went away. This window is the same menu as Build a Deck, for the open deck: what its own cards do comes
// first, every plan by category with how many of its cards do it, as many as wanted picked in order. Nothing changes until Use this game plan.
// S.gp: {id (the deck), aims, tribe}
const gpDeck = () => { const d = cur(); return d && S.gp && S.gp.id === d.id ? d : null; };
// Kinds of cards every deck runs: shown with their count in the list, never offered as what this deck is about
const GP_PLAIN = new Set(['removal', 'control', 'draw', 'combo', 'manaramp', 'richmana', 'aggro', 'midrange', 'creatureless', 'modified', 'triggers', 'activated']);
// The cards of the deck that do strategy k (no lands, unless the strategy is about lands)
function gpCards(d, k, tribe) {
  return [d.commander, d.partner].concat(d.cards.map(e => e.n)).filter(Boolean).map(find)
    .filter((c, i, L) => c && L.indexOf(c) === i && (!tags(c).land || (isPick(k) && PICKS[k].land && !/Basic/.test(c.t))) && matchAim(c, k, tribe || '') >= 0.7);
}
// What the deck's own cards say its plans are: strategies it has clearly more cards of than any pile of cards would (STRAT_SHARE,
// strat-cards.js), most telling first; one that is nearly the same cards as one before it is left out.
function gpFound(d, n) {
  const all = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land).length;
  if (all < 15) return [];
  const rows = stratCatalog(null).flatMap(g => g.items).filter(x => !GP_PLAIN.has(x.k)).map(x => {
    const cs = gpCards(d, x.k), base = Math.max(0.004, STRAT_SHARE[x.k] || 0) * all;
    return {k: x.k, label: x.label, n: cs.length, cs, z: (cs.length - base) / Math.sqrt(base + 1)};
  }).filter(x => x.n >= 4 && x.z >= 1).sort((a, b) => b.z - a.z);
  const out = [];
  for (const x of rows) {
    if (out.some(y => x.cs.filter(c => y.cs.includes(c)).length >= 0.75 * Math.min(x.n, y.n))) continue;
    out.push(x);
    if (out.length === n) break;
  }
  return out;
}
const gpLabel = (a, tribe) => (a === 'tribal' ? (tribe || 'Creature type') + ' tribal' : aimLabel(a, tribe));
// the plans in one line: all of them up to five, else the first four and how many more
const gpShort = (L, tribe) => { const s = L.map(a => gpLabel(a, tribe).replace(/ \(.*/, '')); return s.length > 5 ? s.slice(0, 4).concat(s.length - 4 + ' more') : s; };
const gpCount = n => n + (n === 1 ? ' card' : ' cards');
function openGamePlan(fresh) {
  const d = cur();
  if (!d) return;
  // single mechanics picked before come up as the plans they are the heart of; the deck changes only with Use this game plan
  if (fresh || !gpDeck()) S.gp = {id: d.id, aims: packGroup(d.aims), tribe: d.tribe || ''};
  S.modalCard = null;
  const g = S.gp,
    c = find(d.commander),
    ctx = ctxOf(d),
    on = x => stratOn(g.aims, x),
    chip = (a, lab, n) => {
      const sel = g.aims.includes(a);
      return '<button class="btn sm' + (sel ? ' pri' : '') + '" data-act="gp-tog" data-v="' + esc(a) + '" aria-pressed="' + sel + '">' + esc(lab) + (n != null ? ' · ' + n : '') + (sel ? ' ✓' : '') + '</button>';
    },
    key = x => on(x) || x.k,
    found = gpFound(d, 12).map(x => (packOf(x.k) ? {k: packOf(x.k), label: aimLabel(packOf(x.k)), n: gpCards(d, packOf(x.k)).length} : x))
      .filter((x, i, L) => L.findIndex(y => y.k === x.k) === i && !(packCovers(g.aims, x.k) && !on(x))).slice(0, 8),
    chains = [...new Set((typeof planList === 'function' ? planList(d).map(x => 'plan:' + x.id) : []).concat(g.aims.filter(isPlanAim)))],
    known = a => found.some(x => key(x) === a) || chains.includes(a),
    pop = (c && EDH.key === c.n ? (EDH.tags || []).slice(0, 12) : []).map(t => (p => ({a: p || 'edh:' + t.slug, label: p ? aimLabel(p) : tagLabel(t)}))(packOf('edh:' + t.slug)))
      .filter((x, i, L) => L.findIndex(y => y.a === x.a) === i && !known(x.a) && !(packCovers(g.aims, x.a) && !g.aims.includes(x.a))),
    // what a picked plan brings, with how many of the deck's cards do each part; an extra says which plan has it already
    under = a => {
      if (!isPackAim(a)) return '';
      const cs = d.cards.map(e => find(e.n)).filter(Boolean);
      return '<ul class="gpsub">' + packBrings(a).map((p, i) => '<li><span>' + esc(p) + '</span><b>' + cs.filter(x => packDoes(x, a).includes(i)).length + '</b></li>').join('') + '</ul>' +
        g.aims.filter(x => packCovers(g.aims, x) === a).map(x => '<button class="btn sm" data-act="gp-tog" data-v="' + esc(x) + '" aria-label="Remove extra: ' + esc(gpLabel(x, g.tribe)) + '">Extra: ' + esc(gpLabel(x, g.tribe).replace(/ \(.*/, '')) + ' ×</button>').join(' ');
    };
  // a single mechanic that a picked plan has already is an extra under that plan, not a place in the order
  const mains = g.aims.filter(a => !packCovers(g.aims, a)),
    folded = d.aims.filter(a => !g.aims.includes(a) && !g.aims.includes(packOf(a)) && packCovers(g.aims, a));
  const picked = g.aims.length
    ? '<div class="gppick" id="gp-picked">' +
      mains.map((a, i) =>
        '<div class="aim"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(gpLabel(a, g.tribe)) + under(a) + '</span><span class="row" style="gap:3px">' +
        (i ? '<button class="ico" data-act="gp-up" data-v="' + g.aims.indexOf(a) + '" title="Move up" aria-label="Move ' + esc(gpLabel(a, g.tribe)) + ' up">↑</button>' : '') +
        '<button class="ico" data-act="gp-tog" data-v="' + esc(a) + '" title="Remove" aria-label="Remove ' + esc(gpLabel(a, g.tribe)) + '">×</button></span></div>').join('') + '</div>'
    : '<p class="note" style="margin:0">Nothing picked yet.</p>';
  setModal(
    '<div class="panel" id="gameplan" role="dialog" aria-label="Game plan"><div class="ph"><h2>Game plan</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0">Pick a plan and it brings every kind of card it needs. Add single mechanics to customize. Most important first. Your cards stay as they are; upgrades and rebuilds follow the plan.</p>' +
    '<div class="grp"><span class="lab">Picked · ' + mains.length + '</span>' + picked +
    (folded.length ? '<p class="note" id="gp-folded" style="margin:0">' + folded.map(a => esc(gpLabel(a).replace(/ \(.*/, '')) + ' is now part of ' + esc(gpLabel(packCovers(g.aims, a)).replace(/ \(.*/, ''))).join('. ') + '.</p>' : '') +
    (g.aims.includes('tribal')
      ? '<select id="gp-tribe" aria-label="Creature type"><option value="">Creature type…</option>' + TRIBES.slice().sort().map(t => '<option' + (t === g.tribe ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>'
      : '') + '</div>' +
    (found.length || chains.length
      ? '<div class="grp"><span class="lab">What your cards do</span><div class="row" id="gp-found" role="group" aria-label="What your cards do">' + found.map(x => chip(key(x), x.label.replace(/ \(.*/, ''), gpCount(x.n))).join('') + chains.map(a => chip(a, aimLabel(a))).join('') + '</div></div>'
      : '') +
    (pop.length
      ? '<div class="grp"><span class="lab">Popular with ' + esc(c.n.split(',')[0]) + '</span><div class="row" id="gp-pop" role="group" aria-label="Popular plans">' + pop.map(t => chip(t.a, t.label.replace(/ \(.*/, ''))).join('') + '</div></div>'
      : '') +
    '<div class="stratall" id="gp-all"><span class="lab">All game plans</span>' + stratFindHtml('gp') +
    '<div class="row">' + chip('tribal', 'Creature type (tribal)') + '</div>' +
    planMenuHtml('gp', 'gp-tog', stratCatalog(null), on, null, x => gpCards(d, x.k, ctx.tribe).length, g.aims) + '</div>' +
    '<div class="row foot"><button class="btn pri" data-act="gp-go">Use this game plan</button><button class="btn" data-act="close">Cancel</button></div></div>');
  $('#modal').hidden = false;
}
// The window's buttons; true when the act was one of them
function gamePlanAct(act, v) {
  if (act === 'gp-open') {
    openGamePlan(true);
    const d = cur(), c = d && find(d.commander);
    // the plans popular with this commander join when its play data comes in
    if (c && EDH.key !== c.n) Promise.resolve(loadEdh(c.n)).then(() => gpDeck() === d && $('#gameplan') && !$('#modal').hidden && openGamePlan(), () => {});
    return true;
  }
  if (!/^gp-(tog|up|go)$/.test(act)) return false;
  const d = gpDeck(), g = S.gp;
  if (!d) return true;
  if (act === 'gp-go') {
    if (g.aims.includes('tribal') && !g.tribe) {
      toast('Choose the creature type first.');
      return true;
    }
    $('#modal').hidden = true;
    const same = JSON.stringify([g.aims, g.tribe]) === JSON.stringify([d.aims, d.tribe || '']);
    S.gp = null;
    if (same) return true;
    aimsChanged(d);
    // a plan the player picked: the commander's popular themes no longer replace it, on a locked deck too (this window is the ask)
    d.aims = g.aims.slice();
    d.tribe = g.tribe;
    d.aimAuto = false;
    d.custom = true;
    touch();
    render();
    ensureEdh();
    toast(d.aims.length ? 'Game plan: ' + gpShort(d.aims, d.tribe).join(', ') + '.' : 'Game plan cleared.');
    return true;
  }
  if (act === 'gp-up') {
    let to = +v - 1;
    while (to > 0 && packCovers(g.aims, g.aims[to])) to--;
    g.aims.splice(Math.max(0, to), 0, g.aims.splice(+v, 1)[0]);
  }
  else {
    g.aims = packToggle(g.aims, v);
  }
  openGamePlan();
  return true;
}
// Type a word to find a plan: its name, what it does, and the names players use for it (blink, aristocrats, mill …)
function stratFindHtml(id) {
  return '<input type="search" class="stratq" id="' + id + '-q" placeholder="Find a plan, such as chaos or lifegain" aria-label="Find a plan" autocomplete="off">';
}
function stratFind(box) {
  const q = box.value.trim().toLowerCase(), all = box.closest('.stratall');
  let n = 0;
  all.querySelectorAll('.stratgrp').forEach(g => {
    let m = 0;
    g.querySelectorAll('.stratopt').forEach(b => {
      const hit = !q || (b.textContent + ' ' + (b.dataset.s || '')).toLowerCase().includes(q);
      b.hidden = !hit;
      if (hit) m++;
    });
    g.hidden = !m;
    g.open = !!q && !!m;
    n += m;
  });
  let e = all.querySelector('.stratnone');
  if (!e) box.insertAdjacentHTML('afterend', '<p class="note stratnone" role="status" style="margin:0" hidden>No plan by that name. Try another word.</p>'), (e = all.querySelector('.stratnone'));
  e.hidden = !!n;
}
// One line on the Decklist tab of a phone, where the Build panel is a tab of its own
function gamePlanLine(d) {
  if (d.format !== 'commander' || !isNarrow() || !d.cards.length) return '';
  return '<div class="row gpline"><span class="lab" style="margin:0">Game plan</span><span class="gptxt">' + (d.aims.length ? gpShort(d.aims, ctxOf(d).tribe).map(esc).join(' · ') : 'None picked') +
    '</span><button class="btn sm" data-act="gp-open">Change</button></div>';
}
