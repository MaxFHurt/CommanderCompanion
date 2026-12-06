// ===== V4 Deck Architect (Phase 04, owner approved the design 6 Dec 2026) =====
// The Build a Deck settings, written into the deck's build contract (engine/contract.js). Common settings stay in view;
// the rest sit under Advanced. Behind UP.arch until the screen is complete; with it off the Generate window is as before.
// Reuses the Generate window's commander search, partner, player, mechanics (as strategy cards), price levels and sets.
const ARCH_USD = {min: 25, max: 2000};
// the budget slider: 0-1000 on a log scale, rounded to $5 under $100, $25 to $500, $100 above (owner approved design)
function archToUsd(pos) {
  const v = ARCH_USD.min * Math.pow(ARCH_USD.max / ARCH_USD.min, Math.max(0, Math.min(1000, +pos || 0)) / 1000),
    st = v < 100 ? 5 : v < 500 ? 25 : 100;
  return Math.round(v / st) * st;
}
function archToPos(usd) {
  const u = Math.max(ARCH_USD.min, Math.min(ARCH_USD.max, +usd || ARCH_USD.min));
  return Math.round((1000 * Math.log(u / ARCH_USD.min)) / Math.log(ARCH_USD.max / ARCH_USD.min));
}
// The contract being edited (kept with the other Generate settings in S.gen).
function archK() {
  const g = S.gen;
  if (!g.k || g.k.v !== 2) g.k = archNew('balanced');
  return g.k;
}
// Bring what the rest of the window holds (commander, partner, mechanics, sets, owned commander) into the contract.
function archSync() {
  const g = S.gen,
    k = archK(),
    c = find(g.cmd),
    p = find(g.partner);
  k.commander = c ? c.n : '';
  k.partner = c && p && canPair(c, p) ? p.n : '';
  k.format = 'commander';
  k.strategy = {id: (g.mech || [])[0] || '', aims: (g.mech || []).slice(), chosen: !!(g.mech || []).length, secondary: (g.mech || []).slice(1)};
  k.budget.commanderOwned = !!g.cmdOwned;
  k.budget.level = g.tier || 'apex';
  k.budget.perCard = TIERS[k.budget.level] && isFinite(TIERS[k.budget.level].cap) ? TIERS[k.budget.level].cap : null;
  // the window's set filter is one rule for every card type until per-type rows are edited (chunk 5)
  const rows = (k.sources || []).filter(r => !r.fromSets);
  if ((g.sets || []).length) rows.unshift({types: ARCH_TYPES.filter(t => t !== 'basic'), sets: g.sets.slice(), universes: [], by: 'set', level: g.setsMust ? 4 : 2, fromSets: true});
  k.sources = rows;
  return k;
}
function archLib() {
  const o = {};
  try {
    const L = lib();
    for (const n in L) o[n] = L[n];
  } catch (e) {}
  return o;
}
// Conflicts still open (the player's chosen ways out are remembered in k.ack).
function archConflicts() {
  const k = archSync();
  if (!k.commander) return [];
  return contractCheck(k, {owned: archLib()}).conflicts.filter(x => !(k.ack || []).includes(x.id));
}
// A row of five-step buttons (the 0-4 scale) or any short list of choices.
function archSeg(act, cur, opts, aria) {
  return (
    '<div class="row" role="group" aria-label="' +
    esc(aria) +
    '">' +
    opts
      .map(
        ([v, lab]) =>
          '<button class="btn sm' +
          (String(cur) === String(v) ? ' pri' : '') +
          '" data-act="' +
          act +
          '" data-v="' +
          esc(String(v)) +
          '" aria-pressed="' +
          (String(cur) === String(v)) +
          '">' +
          esc(lab) +
          '</button>'
      )
      .join('') +
    '</div>'
  );
}
const ARCH_COLL = ['Ignore what I own', 'Owned a little first', 'Owned first, then the rest', 'Owned strongly first', 'Owned cards only'];
function archHtml(c, st) {
  const g = S.gen,
    k = archSync(),
    b = k.budget,
    M = genMechs(c, st),
    n = libCount();
  // Phase 03 strategy options (strength 3 or more), when the strategy engine is in this build
  if (typeof strategyOptions === 'function')
    try {
      (strategyOptions(c) || [])
        .filter(o => o.strength >= 3 && !M.some(x => x[0] === o.key))
        .forEach(o => M.unshift([o.key, o.label]));
    } catch (e) {}
  let h = '<div class="grp" id="arch"><span class="lab">Start from</span>';
  h += archSeg('arch-preset', k.preset, Object.keys(ARCH_PRESETS).map(id => [id, ARCH_PRESETS[id].label]).concat([['custom', 'Custom']]), 'Presets');
  // strategy
  h += '<span class="lab">Strategy</span><div class="row" role="group" aria-label="Strategy">';
  h +=
    '<button class="btn sm' +
    (!g.mech.length ? ' pri' : '') +
    '" data-act="arch-strat" data-v="" aria-pressed="' +
    !g.mech.length +
    '">Let the engine choose</button>';
  h += M.map(([a, lab]) => {
    const i = g.mech.indexOf(a);
    return (
      '<button class="btn sm' +
      (i >= 0 ? ' pri' : '') +
      '" data-act="arch-strat" data-v="' +
      esc(a) +
      '" aria-pressed="' +
      (i >= 0) +
      '">' +
      (i === 0 ? 'Primary · ' : i > 0 ? 'Secondary · ' : '') +
      esc(lab) +
      '</button>'
    );
  }).join('');
  h +=
    '</div><p class="note" style="margin:0">' +
    (g.mech.length ? 'The first one you pick leads; up to two more support it.' : 'The engine picks the strongest plan for this commander.') +
    '</p>';
  // budget
  const unl = b.limit !== 'total';
  h +=
    '<span class="lab">Budget</span><div class="row"><button class="chk' +
    (unl ? ' on' : '') +
    '" data-act="arch-unl" role="checkbox" aria-checked="' +
    unl +
    '"><i></i>Unlimited</button></div>';
  if (!unl)
    h +=
      '<div class="row"><input type="range" id="arch-usd-r" min="0" max="1000" step="1" aria-label="Budget" style="flex:1;accent-color:var(--pal-primary)" value="' +
      archToPos(b.total) +
      '"><span>$</span><input type="number" id="arch-usd" min="1" step="1" inputmode="decimal" aria-label="Budget in dollars" style="max-width:6.5em" value="' +
      (+b.total || '') +
      '"></div>' +
      archSeg('arch-adh', b.adherence, [['strict', 'Strict: never over'], ['flexible', 'Flexible: up to ' + Math.round((b.tolerance == null ? 0.1 : b.tolerance) * 100) + '% over']], 'Budget adherence') +
      archSeg('arch-meas', b.measure, [['outOfPocket', 'Out of pocket'], ['value', 'Deck value']], 'What the budget counts') +
      '<div class="row"><button class="chk' +
      (g.cmdOwned ? ' on' : '') +
      '" data-act="gen-cmdown" role="checkbox" aria-checked="' +
      !!g.cmdOwned +
      '"><i></i>I already own ' +
      esc(c.n.split(',')[0]) +
      '</button></div><p class="note" style="margin:0">' +
      (b.measure === 'value'
        ? 'Every card counts at its price, owned or not.'
        : 'Only what you still need to buy counts: cards you own and basic lands are free' + (g.cmdOwned ? ', and so is your commander.' : '; your commander counts unless you own it.')) +
      ' Prices are daily market estimates.</p>';
  // collection
  h += '<span class="lab">Cards you own</span>';
  h += archSeg('arch-coll', k.collection.level, [0, 1, 2, 3, 4].map(i => [i, i + ' · ' + ARCH_COLL[i]]), 'Cards you own');
  h +=
    '<p class="note" style="margin:0">' +
    (n ? 'Your library has ' + n.toLocaleString() + ' cards.' : 'Your library is empty. Add the cards you own on a deck’s Library tab.') +
    (k.collection.level === 4 ? ' Owned only never adds a card you don’t own; if your cards run short, you choose what fills the gap.' : '') +
    '</p>';
  // advanced (chunk 4: price level, theme first, best overall, sets; chunk 5 adds the rest)
  h +=
    '<details class="grp" id="arch-adv"' +
    (S.archAdv ? ' open' : '') +
    '><summary class="lab" data-act="arch-adv">Advanced</summary>' +
    '<span class="lab">Most per card</span>' +
    archSeg('gen-tier', g.tier, TIER_KEYS.slice().reverse().map(t => [t, t === 'apex' ? 'No cap' : TIERS[t].label + ' · under $' + TIERS[t].cap]), 'Most per card') +
    '<span class="lab">Card sets</span>' +
    setFilterHtml(g.sets || [], g.setsMust, 'gset') +
    '</details>';
  // summary: hard rules and conflicts
  const hard = [];
  hard.push('Commander colours and legality');
  if (!unl && b.adherence === 'strict') hard.push('Never over $' + b.total + (b.measure === 'value' ? ' (deck value)' : ' out of pocket'));
  if (k.collection.level === 4) hard.push('Cards you own only');
  (k.sources || []).filter(r => r.level === 4).forEach(r => hard.push('Only ' + (r.sets.concat(r.universes.map(u => (ARCH_UNIVERSES[u] || {label: u}).label)).join(', ') || 'chosen sets') + (r.types.length >= 8 ? '' : ' for ' + r.types.join(', '))));
  if (k.combos.mode === 'off') hard.push('No infinite combos');
  const C = archConflicts();
  h +=
    '<div class="tip" id="arch-sum" style="display:block"><b><small>Hard rules</small></b>' +
    hard.map(x => '<div style="margin-top:4px">🔒 ' + esc(x) + '</div>').join('') +
    C.map(
      x =>
        '<div role="alert" style="margin-top:8px"><b>' +
        esc(x.text) +
        '</b><div class="row">' +
        x.choices.map(ch => '<button class="btn sm" data-act="arch-fix" data-v="' + esc(x.id + '|' + ch.id) + '">' + esc(ch.label) + '</button>').join('') +
        '</div></div>'
    ).join('') +
    '</div></div>';
  return h;
}
// Resolve a conflict the way the player chose (owner, V4 s11: the player chooses how conflicts are resolved).
function archFix(id, how) {
  const g = S.gen,
    k = archK(),
    ack = () => (k.ack = (k.ack || []).concat(id));
  const req = id.split(':').slice(1).join(':');
  if (how === 'drop-req') k.required = (k.required || []).filter(n => n !== req);
  else if (how === 'drop-exc') k.excluded = (k.excluded || []).filter(n => n !== req);
  else if (how === 'budget-up') {
    const c = find(k.commander),
      p = find(k.partner),
      need = ((c && c.p) || 0) + ((p && p.p) || 0) + (/^req-cost/.test(id) ? (find(req) || {}).p || 0 : 0);
    k.budget.total = Math.max(k.budget.total, Math.ceil((need + 50) / 25) * 25);
  } else if (how === 'cmd-own') g.cmdOwned = true;
  else if (how === 'flex') k.budget.adherence = 'flexible';
  else if (how === 'relax') {
    if (/^src:/.test(id)) {
      const r = (k.sources || [])[+req];
      if (r) r.level = 3;
      if (r && r.fromSets) g.setsMust = false;
    } else (k.sources || []).forEach(r => r.level === 4 && (r.level = 3));
  } else if (how === 'edit') S.archAdv = true;
  else if (how === 'fewer') ack();
  else if (how === 'basics' || how === 'allow' || how === 'short') {
    k.collection.short = how;
    ack();
  } else if (how === 'bracket-up') k.bracket = 3;
  else if (how === 'combos-allowed') k.combos = {mode: 'allowed', level: 0};
  k.preset = 'custom';
}
function archAct(act, v) {
  const g = S.gen,
    k = archK();
  if (act === 'arch-preset') {
    if (v !== 'custom') {
      g.k = archNew(v);
      g.k.preset = v;
    }
  } else if (act === 'arch-strat') {
    if (!v) g.mech = [];
    else {
      const i = g.mech.indexOf(v);
      if (i >= 0) g.mech.splice(i, 1);
      else if (g.mech.length < 3) g.mech.push(v);
      else toast('Up to three: tap one you picked to remove it first.');
    }
    g.best = !g.mech.length;
  } else if (act === 'arch-unl') {
    if (k.budget.limit === 'total') k.budget.limit = 'unlimited';
    else {
      k.budget.limit = 'total';
      if (!(k.budget.total > 0)) k.budget.total = 100;
    }
    k.preset = 'custom';
  } else if (act === 'arch-adh') (k.budget.adherence = v), (k.preset = 'custom');
  else if (act === 'arch-meas') (k.budget.measure = v), (k.preset = 'custom');
  else if (act === 'arch-coll') (k.collection.level = +v), (k.preset = 'custom');
  else if (act === 'arch-fix') {
    const [id, how] = String(v).split('|');
    archFix(id, how);
  } else if (act === 'arch-adv') {
    S.archAdv = !S.archAdv;
    return;
  }
  openGenerate();
}
// the budget slider and the dollar box move together; the window is redrawn when the player lets go
document.addEventListener('input', ev => {
  const t = ev.target;
  if (!t || !UP.arch) return;
  if (t.id === 'arch-usd-r') {
    const u = archToUsd(t.value),
      box = $('#arch-usd');
    if (box) box.value = u;
  }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (!t || !UP.arch || !S.gen || !S.gen.k) return;
  if (t.id === 'arch-usd-r' || t.id === 'arch-usd') {
    const u = t.id === 'arch-usd-r' ? archToUsd(t.value) : Math.max(1, Math.round(+t.value || 0));
    S.gen.k.budget.total = u;
    S.gen.k.budget.limit = 'total';
    S.gen.k.preset = 'custom';
    openGenerate();
  }
});
