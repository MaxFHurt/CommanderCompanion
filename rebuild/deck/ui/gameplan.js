// ===== Game plan of a deck you already have (owner, 28 Dec: "We need to have gameplan selections as part of deck building ... I can't
// select all the categories") =====
// A deck you made or pasted in took its plan from what other players build its commander around, two free places were left in a folded
// list, and at five the list went away. This window is the same menu as Build a Deck, for the open deck: what its own cards do comes
// first, every plan by category with how many of its cards do it, as many as wanted picked in order. Nothing changes until Use this game plan.
// S.gp: {id (the deck), mech, tribe, win, aimMain, step}, read by the same steps as Build a Deck (ui/planflow.js)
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
// The plans a pasted deck starts with (owner, 30 Dec, idea "Read a pasted deck's plan from its own cards"): up to three its cards show, as whole
// plans (or a single mechanic the deck is clearly full of), a creature type first when the deck is built on one. [] when the cards show none: then the commander's popular themes, as before.
// Qualities good cards share: never what a pasted deck starts on (the Game plan window still offers them)
const GP_TRAIT = new Set(['indestructible', 'haste', 'deathtouch', 'selfdamage', 'upkeep', 'smalls']);
function ownPlans(d) {
  const cs = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land), cr = cs.filter(c => /Creature/.test(frontType(c))), cnt = {}, out = [];
  if (cs.length < 15) return {aims: out, tribe: ''};
  cr.forEach(c => subtypes(c).forEach(t => { if (TRIBE_SET.has(t) && t !== 'Human') cnt[t] = (cnt[t] || 0) + 1; }));
  const [tribe, n] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || ['', 0], kin = n >= 10 && n >= cr.length * 0.4;
  if (kin) out.push('tribal');
  gpFound(d, 12).filter(x => x.z >= (packOf(x.k) ? 2 : 6) && !GP_TRAIT.has(x.k)).forEach(x => { const a = packOf(x.k) || x.k; if (out.length < 3 && !out.includes(a) && !packCovers(out, a)) out.push(a); });
  return {aims: out, tribe: kin ? tribe : ''};
}
// Put them on the deck. d.aimOwn: the app read them from the cards, so the commander's popular themes do not replace them (themeDefaults)
function setOwnPlans(d) {
  const p = d.format === 'commander' && !d.aimLocked && d.aimAuto !== false ? ownPlans(d) : {aims: []};
  if (!p.aims.length) return false;
  d.aims = p.aims;
  if (p.tribe) d.tribe = p.tribe;
  d.aimAuto = d.aimOwn = true;
  return true;
}
const gpLabel = (a, tribe) => (a === 'tribal' ? (tribe || 'Creature type') + ' tribal' : aimLabel(a, tribe));
// the plans in one line: all of them up to five, else the first four and how many more
const gpShort = (L, tribe) => { const s = L.map(a => gpLabel(a, tribe).replace(/ \(.*/, '')); return s.length > 5 ? s.slice(0, 4).concat(s.length - 4 + ' more') : s; };
const gpTribeHtml = g => '<select id="gp-tribe" aria-label="Creature type"><option value="">Creature type…</option>' + TRIBES.slice().sort().map(t => '<option' + (t === g.tribe ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>';
// The same steps as Build a Deck, with what the deck's own cards do: Main plan, Payoff, Mechanics
function openGamePlan(fresh) {
  const d = cur();
  if (!d) return;
  // single mechanics picked before come up as the plans they are the heart of; the deck changes only with Use this game plan
  if (fresh || !gpDeck()) S.gp = {id: d.id, mech: packGroup(d.aims), tribe: d.tribe || '', win: d.win || '', aimMain: d.aimMain || 1, goal: d.goal || null, step: 1};
  S.modalCard = null;
  flowFold(S.gp, fresh);
  const body = $('#gameplan .mbody'), top = !fresh && body ? body.scrollTop : 0, open = fresh ? [] : [...document.querySelectorAll('#gameplan details[open]')].map(x => x.id),
    g = S.gp,
    c = find(d.commander),
    v = Object.assign({}, g, {deck: d, partner: d.partner}),
    M = g.mech,
    tribe = g.tribe || ctxOf(d).tribe,
    same = (a, b) => a === b || (isPackAim(a) && isPackAim(b) && packId(a) === packId(b)),
    is = a => !!M.length && same(a, M[0]),
    has = a => M.some(x => same(x, a)),
    said = (n, a) => (n == null ? '' : n + ' of your cards') + (has(a) && !is(a) ? (n == null ? 'Added' : ' · Added') : ''),
    tile = (a, label, n) => (isPackAim(a) ? planTile(packId(a), is(a), 'gp-main', '', said(n, a)) : flowTile({act: 'gp-main', v: a, on: is(a), art: n && gpCards(d, a, tribe).length ? gpCards(d, a, tribe)[0].n : c.n, label: flowShort(label), note: said(n, a)})),
    found = gpFound(d, 12).map(x => (packOf(x.k) ? {k: packOf(x.k), label: aimLabel(packOf(x.k)), n: gpCards(d, packOf(x.k)).length} : x))
      .filter((x, i, L) => L.findIndex(y => y.k === x.k) === i && !(packCovers(M, x.k) && !has(x.k))).slice(0, 8),
    chains = [...new Set((typeof planList === 'function' ? planList(d).map(x => 'plan:' + x.id) : []).concat(M.filter(isPlanAim)))],
    known = a => found.some(x => same(x.k, a)) || chains.includes(a),
    pop = (c && EDH.key === c.n ? (EDH.tags || []).slice(0, 12) : []).map(t => (p => ({a: p || 'edh:' + t.slug, label: p ? aimLabel(p) : tagLabel(t)}))(packOf('edh:' + t.slug)))
      .filter((x, i, L) => L.findIndex(y => same(y.a, x.a)) === i && !known(x.a) && !(packCovers(M, x.a) && !has(x.a))),
    lead = M[0] && !known(M[0]) && !pop.some(x => same(x.a, M[0])),
    // what a picked plan brings, with how many of the deck's cards do each part
    cs = d.cards.map(e => find(e.n)).filter(Boolean),
    parts = a => '<div class="gpown"><b>' + esc(flowShort(gpLabel(a, tribe))) + '</b><ul class="gpsub">' + packBrings(a).map((p, i) => '<li><span>' + esc(p) + '</span><b>' + cs.filter(x => packDoes(x, a).includes(i)).length + '</b></li>').join('') + '</ul></div>',
    folded = d.aims.filter(a => !has(a) && !(packOf(a) && has(packOf(a))) && planHas(M, a)),
    say = flowSay(v, tribe),
    step = flowAt(v),
    side = '<aside class="fl-side' + (step === 3 ? ' show' : '') + '" aria-label="Your deck"><h3 class="fl-h">Your deck</h3>' + (say ? '<p class="fl-say">' + say + '</p>' : '<p class="note">Nothing picked yet.</p>') +
      (folded.length ? '<p class="note" id="gp-folded" style="margin:0">' + folded.map(a => esc(flowShort(gpLabel(a))) + ' is now part of ' + esc(flowShort(gpLabel(planHas(M, a))))).join('. ') + '.</p>' : '') +
      (M.some(isPackAim) ? '<div id="gp-parts"><b>Cards you have for it</b>' + M.filter(isPackAim).map(parts).join('') + '</div>' : '') + flowFit(c, v, null) + '</aside>',
    one = (id, label, L) => (L.length ? '<h3 class="fl-h">' + label + '</h3><div class="fl-grid" id="' + id + '" role="group" aria-label="' + label + '">' + L.join('') + '</div>' : '');
  setModal(
    '<div class="panel" id="gameplan" role="dialog" aria-label="Game plan"><div class="ph"><h2>Game plan</h2><button class="ico" data-act="close" aria-label="Close">×</button></div><div class="mbody">' +
    '<div class="fl-hero sm"><img alt="" src="' + artFor(c) + '"><div><b>' + esc(c.n) + '</b><span class="row">Your cards stay. Upgrades and rebuilds follow the plan.</span></div></div>' +
    flowTop(c, v, tribe) + '<div class="fl-body"><div class="fl-main stratall" id="gp-all">' +
    flowPane(v, 1, one('gp-found', 'What your cards do', (lead ? [tile(M[0], gpLabel(M[0], tribe), gpCards(d, M[0], tribe).length)] : []).concat(found.map(x => tile(x.k, x.label, x.n)), chains.map(a => tile(a, aimLabel(a))))) +
      one('gp-pop', 'Popular with ' + esc(c.n.split(',')[0]), pop.map(t => tile(t.a, t.label))) +
      flowPlans(a => is(a), 'gp-main', k => said(gpCards(d, 'pack:' + k, tribe).length, 'pack:' + k))) +
    flowPane(v, 2, step === 2 ? (M.length ? flowPay(c, v) : '<p class="note">Pick a main plan first.</p>') : '') +
    flowPane(v, 3, (M[0] === 'tribal' ? gpTribeHtml(g) : '') + flowMech(c, v, tribe)) + '</div>' + side + '</div></div>' +
    '<div class="fl-foot"><div class="row">' + (step > 1 ? '<button class="btn" data-act="fl-step" data-v="' + (step - 1) + '">Back</button>' : '<button class="btn" data-act="close">Cancel</button>') +
    '<button class="btn' + (step === 3 ? ' pri' : '') + '" data-act="gp-go">Use this plan</button>' + (step < 3 ? '<button class="btn pri" data-act="fl-step" data-v="' + (step + 1) + '">Next</button>' : '') + '</div></div></div>');
  open.forEach(id => { const x = id && document.getElementById(id); if (x) x.open = true; });
  $('#modal').hidden = false;
  flowPicSettle(c, d.partner);
  if (top) $('#gameplan .mbody').scrollTop = top;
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
  if (!/^gp-(tog|main|go)$/.test(act)) return false;
  const d = gpDeck(), g = S.gp;
  if (!d) return true;
  if (act === 'gp-go') {
    if (g.mech.includes('tribal') && !g.tribe) {
      toast('Choose the creature type first.');
      return true;
    }
    $('#modal').hidden = true;
    const main = Math.min(g.mech.length, g.aimMain || 1) || 1,
      same = JSON.stringify([g.mech, g.tribe, g.win, main]) === JSON.stringify([d.aims, d.tribe || '', d.win || '', d.aimMain || 1]),
      asWas = JSON.stringify([g.mech, g.tribe, g.win, main]) === JSON.stringify([packGroup(d.aims), d.tribe || '', d.win || '', d.aimMain || 1]),
      goal = JSON.stringify(g.goal || null) !== JSON.stringify(d.goal || null);
    S.gp = null;
    // the commander's goal, once the player said yes to it (engine/cmdgoal.js)
    if (goal) g.goal ? (d.goal = g.goal) : delete d.goal;
    // only the goal was touched: plans shown grouped (packGroup) go back on the deck as they were
    if (goal && (same || asWas)) {
      aimsChanged(d);
      touch();
      render();
      toast(d.goal ? 'Goal: ' + cgSay(d.goal.k, find(d.commander)) + '.' : 'Goal cleared.');
    }
    if (same || (goal && asWas)) return true;
    aimsChanged(d);
    // a plan the player picked: the commander's popular themes no longer replace it, on a locked deck too (this window is the ask)
    d.aims = g.mech.slice();
    d.tribe = g.tribe;
    // how it wins, and how many of the first plans are main ones; kept off a deck that never asked
    g.win ? (d.win = g.win) : delete d.win;
    main > 1 ? (d.aimMain = main) : delete d.aimMain;
    d.aimAuto = false;
    d.custom = true;
    touch();
    render();
    ensureEdh();
    toast(d.aims.length ? 'Game plan: ' + gpShort(d.aims, d.tribe).join(', ') + '.' : 'Game plan cleared.');
    return true;
  }
  g.mech = act === 'gp-main' ? flowMain(g.mech, v) : packToggle(g.mech, v);
  openGamePlan();
  return true;
}
// Type a word to find a plan: its name, what it does, and the names players use for it (blink, aristocrats, mill …)
function stratFindHtml(id) {
  return '<input type="search" class="stratq" id="' + id + '-q" placeholder="Find a plan, such as chaos or lifegain" aria-label="Find a plan" autocomplete="off">';
}
function stratFind(box) {
  const q = box.value.trim().toLowerCase(), all = box.closest('.fl-step') || box.closest('.stratall'),
    hit = b => !q || (b.textContent + ' ' + (b.dataset.s || '')).toLowerCase().includes(q);
  let n = 0;
  all.querySelectorAll('.stratgrp').forEach(g => {
    let m = 0;
    g.querySelectorAll('.stratopt').forEach(b => {
      b.hidden = !hit(b);
      if (!b.hidden) m++;
    });
    g.hidden = !m;
    g.open = !!q && !!m;
    n += m;
  });
  let e = all.querySelector('.stratnone');
  if (!e) box.insertAdjacentHTML('afterend', '<p class="note stratnone" role="status" style="margin:0" hidden>Nothing by that name. Try another word.</p>'), (e = all.querySelector('.stratnone'));
  // a word that only a single mechanic answers to: that is the third step (ui/planflow.js)
  const o = all.querySelector('.fl-else'), there = o && !!q && [...all.closest('.stratall').querySelectorAll('.fl-step[data-step="3"] .stratopt')].filter(b => !isPackAim(b.dataset.v)).some(hit);
  if (o) o.hidden = !there;
  // a word for something the picked plan already does is not in the list any more: say where it is
  const inn = !n && q && [...all.querySelectorAll('.fl-in > span')].find(hit);
  e.textContent = inn ? inn.textContent + ' is already in your plan.' : 'Nothing by that name. Try another word.';
  e.hidden = !!n || !!there;
}
// One line on the Decklist tab of a phone, where the Build panel is a tab of its own
function gamePlanLine(d) {
  if (d.format !== 'commander' || !isNarrow() || !d.cards.length) return '';
  return '<div class="row gpline"><span class="lab" style="margin:0">Game plan</span><span class="gptxt">' + (d.aims.length ? gpShort(d.aims, ctxOf(d).tribe).map(esc).join(' · ') : 'None picked') +
    '</span><button class="btn sm" data-act="gp-open">Change</button></div>';
}
