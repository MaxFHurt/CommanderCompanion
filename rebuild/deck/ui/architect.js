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
  if ((g.sets || []).length || (g.unis || []).length)
    rows.unshift({types: ARCH_TYPES.filter(t => t !== 'basic'), sets: (g.sets || []).slice(), universes: (g.unis || []).slice(), by: 'set', level: g.setsMust ? 4 : 2, fromSets: true});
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
// An ordered setting (0-4 levels, brackets) as a slider (owner, 12 Dec: "we should have sliders for this stuff"): drag it, or
// tap a level's name under it; the chosen level is named in words beside the slider.
function archScale(act, cur, opts, aria) {
  const i = Math.max(0, opts.findIndex(([v]) => String(v) === String(cur))),
    vals = esc(JSON.stringify(opts.map(([v]) => String(v)))),
    labs = esc(JSON.stringify(opts.map(([, l]) => String(l))));
  return (
    '<div class="archscale" role="group" aria-label="' + esc(aria) + '"><div class="row"><input type="range" class="archsl" min="0" max="' + (opts.length - 1) + '" step="1" value="' + i +
    '" data-act="' + act + '" data-vals="' + vals + '" data-labs="' + labs + '" aria-label="' + esc(aria) + '" aria-valuetext="' + esc(opts[i][1]) +
    '" style="flex:1;accent-color:var(--pal-primary)"><output class="upset-val">' + esc(opts[i][1]) + '</output></div>' +
    '<div class="ticks">' +
    opts.map(([v, lab]) => '<button class="tick' + (String(cur) === String(v) ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(String(v)) + '" aria-pressed="' + (String(cur) === String(v)) + '" tabindex="-1">' + esc(String(lab).replace(/^\d+ · /, '')) + '</button>').join('') +
    '</div></div>'
  );
}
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
// "Let the engine choose" names the plans it starts from (owner, 13 Dec): the top themes its players build, as Generate reads
// them (edhAimsFor), once this commander's play data is in
function archLeadNote(c) {
  if (!c || EDH.key !== c.n || EDH.state !== 'ok') return '';
  const t = (EDH.tags || []).slice(0, 3).filter(x => EDH.tmap && EDH.tmap[x.slug]);
  return t.length ? ', starting from how its players build it: ' + t.map(x => esc(aimLabel('edh:' + x.slug, detectStrategy(c).tribe))).join(', ') : '';
}
function archHtml(c, st) {
  // universe rules and the universe list read the Phase 08 data: load it once, then redraw if the window is still open
  if (typeof loadUniverses === 'function' && !UNI_IX && !archHtml.wait)
    archHtml.wait = Promise.resolve(loadUniverses()).then(ix => ix && document.getElementById('arch') && openGenerate());
  const g = S.gen,
    k = archSync(),
    b = k.budget,
    M = genMechs(c, st),
    n = libCount();
  // Phase 03 strategy options (strength 3 or more), when the strategy engine is in this build
  if (typeof strategyOptions === 'function')
    try {
      (strategyOptions(c) || [])
        .filter(o => o.strength >= 3 && !M.some(x => x[0] === o.key || sameStratLabel(x[1], o.label)))
        .forEach(o => M.unshift([o.key, o.label]));
    } catch (e) {}
  // simplified (owner, 12 Dec: "I want our deck builder pop up to be simplified with clear controls"): presets fold away; the
  // main controls are strategy, budget and owned cards, each one row
  let h = '<div class="grp" id="arch">' + archRecipeHtml() + '<details class="grp" id="arch-presets"' + (S.archPre ? ' open' : '') + '><summary class="lab" data-act="arch-pre">Presets · ' + esc((ARCH_PRESETS[k.preset] || {label: 'Custom'}).label) + '</summary>';
  h += archSeg('arch-preset', k.preset, Object.keys(ARCH_PRESETS).map(id => [id, ARCH_PRESETS[id].label]).concat([['custom', 'Custom']]), 'Presets');
  h += archMineHtml(k) + '</details>';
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
    (g.mech.length ? 'The first one you pick leads; up to four more support it.' : 'The engine picks the strongest plan for this commander' + archLeadNote(c) + '.') +
    '</p>';
  // stay on theme (owner, 12 Dec: "The on theme toggle should steer upgrades and decks"): the same slider as the deck's upgrade
  // settings; the new deck keeps it, so its upgrades follow the same choice
  const tl = archThemeLv(g);
  h +=
    '<span class="lab">Stay on theme</span>' +
    archScale('arch-theme', tl, THEME_STOPS.map(([v, l]) => [v, l]), 'Stay on theme') +
    '<p class="note" style="margin:0">' +
    (THEME_STOPS.find(x => x[0] === tl) || THEME_STOPS[0])[2] +
    (tl >= 2 ? THEME_KEEP : '') +
    ' The deck’s upgrades follow the same setting.</p>';
  h += archMainHtml(k);
  h += archComboHtml(c, k);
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
      (typeof slEnds === 'function' ? slEnds('$' + ARCH_USD.min, '$' + ARCH_USD.max.toLocaleString()) : '') + // both ends named (owner, 14 Dec)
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
  h += archScale('arch-coll', k.collection.level, [0, 1, 2, 3, 4].map(i => [i, i + ' · ' + ARCH_COLL[i]]), 'Cards you own');
  h +=
    '<p class="note" style="margin:0">' +
    (n ? 'Your collection has ' + n.toLocaleString() + ' cards' + archOwnFitText(k) + '.' : 'Your collection is empty. Add the cards you own on a deck’s Collection tab.') +
    (k.collection.level === 4 ? ' Owned only never adds a card you don’t own; if your cards run short, you choose what fills the gap.' : '') +
    '</p>';
  // advanced: everything else the contract holds (progressive disclosure, owner V4 s4)
  h +=
    '<details class="grp" id="arch-adv"' +
    (S.archAdv ? ' open' : '') +
    '><summary class="lab" data-act="arch-adv">Advanced' +
    (archChanged(k) ? ' · ' + archChanged(k) + ' changed' : '') +
    '</summary>' +
    archAdvHtml(c, k) +
    '</details>';
  // summary: hard rules and conflicts
  const hard = [];
  hard.push('Commander colours and legality');
  if (!unl && b.adherence === 'strict') hard.push('Never over $' + b.total + (b.measure === 'value' ? ' (deck value)' : ' out of pocket'));
  if (k.collection.level === 4) hard.push('Cards you own only');
  (k.sources || []).filter(r => r.level === 4).forEach(r => hard.push('Only ' + (r.sets.concat(r.universes.map(u => (u === '@commander' ? 'the commander’s universe' : archUniLabel(u)))).join(', ') || 'chosen sets') + (r.types.length >= 8 ? '' : ' for ' + r.types.join(', '))));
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
    archCheaperHtml(k) +
    '</div></div>';
  return h;
}
// The guide to commanders the budget can afford (owner, 6 Dec 22:34), after "Show cheaper commanders with a similar plan".
function archCheaperHtml(k) {
  const g = S.gen.cheaper;
  if (!g || g.for !== k.commander) return '';
  const max = Math.max(1, (+k.budget.total || 0) * 0.25);
  return (
    '<div id="arch-cheaper" style="margin-top:8px"><b><small>Commanders in these colours (or one fewer) under $' +
    max.toFixed(2) +
    ' with a similar plan</small></b>' +
    (g.list.length
      ? '<div class="row">' +
        g.list.map(x => '<button class="btn sm" data-act="gen-pick" data-n="' + esc(x.n) + '">' + esc(x.n.split(' // ')[0]) + ' · $' + x.p.toFixed(2) + '</button>').join('') +
        '</div>'
      : '<div class="note">None in these colours shares its plan at that price. Raise the budget, or build the cheapest deck that follows the plan.</div>') +
    '</div>'
  );
}
// A built draft over its budget (owner, 6 Dec 22:34): never handed back quietly. Says it is the cheapest deck found that follows
// the plan and by how much it is over, and offers to raise the budget to what it costs or to look at cheaper commanders.
function archOverHtml(d) {
  const B = d && d.archLast && d.archLast.budget;
  if (!B || !(B.over > 0) || !d.contract) return '';
  const c = find(d.commander),
    cc = d.contract.budget.commanderOwned ? 0 : ((c && c.p) || 0) + ((find(d.partner) || {}).p || 0);
  return (
    '<div class="tip" id="arch-over" role="alert" style="display:block;flex-basis:100%"><b>Over your budget.</b> This is the cheapest deck found that follows ' +
    esc((c ? c.n : d.commander).split(',')[0]) +
    '’s plan: $' +
    B.cost.toFixed(2) +
    ', $' +
    B.over.toFixed(2) +
    ' over your ' +
    (B.strict ? 'strict ' : '') +
    '$' +
    B.total +
    ' budget' +
    (cc > B.cap ? ' (the commander alone costs $' + cc.toFixed(2) + ')' : '') +
    '.<div class="row"><button class="btn sm" data-act="arch-over-raise">Raise my budget to $' +
    Math.ceil(B.cost) +
    ' and keep it</button><button class="btn sm" data-act="arch-over-cheaper">Show cheaper commanders with a similar plan</button></div></div>'
  );
}
function archOverAct(act) {
  const d = S.draft;
  if (!d || !d.contract || !d.archLast || !d.archLast.budget) return;
  const B = d.archLast.budget;
  if (act === 'arch-over-raise') {
    d.contract.budget.total = Math.ceil(B.cost);
    d.archLast.budget = Object.assign({}, B, {total: d.contract.budget.total, cap: d.contract.budget.total, over: 0});
    if (d.budget) d.budget.total = d.contract.budget.total;
    toast('Budget raised to $' + d.contract.budget.total + '. Save the deck to keep it.');
    render();
    return;
  }
  const k = JSON.parse(JSON.stringify(d.contract));
  delete k.ack;
  S.gen = Object.assign(genDefaults(), S.gen || {}, {cmd: d.commander, partner: d.partner || '', k});
  S.gen.cheaper = {for: d.commander, list: archCheaper(k, 5)};
  openGenerate();
}
// Build another like this (owner, 6 Dec 22:31): open the Generate window with a saved deck's recipe loaded (archRecipe), to
// change or remove anything before building. The new deck says how close it came to the original (ui/upgrades.js).
function archAgain(id) {
  const d = (S.profile.decks || []).find(x => x.id === id);
  if (!d) return;
  const r = archRecipe(d, {own: ownSet()});
  if (!r) return;
  const k = r.k,
    fs = (k.sources || []).find(x => x.fromSets); // the whole-deck sets and universes row goes back into the chips
  S.gen = Object.assign(genDefaults(), {
    cmd: k.commander,
    partner: k.partner || '',
    mech: ((k.strategy && k.strategy.aims) || []).slice(),
    tier: (k.budget && TIERS[k.budget.level] && k.budget.level) || 'apex',
    sets: fs ? fs.sets.slice() : [],
    unis: fs ? (fs.universes || []).slice() : [],
    setsMust: !!fs && fs.level === 4,
    cmdOwned: !!(k.budget && k.budget.commanderOwned),
    k,
    recipe: {id: d.id, from: r.from, kind: r.kind, notes: r.notes}
  });
  S.archAdv = true; // the recipe's rules sit under Advanced: show them
  openGenerate();
  if (k.commander) loadEdh(k.commander).then(() => !$('#modal').hidden && $('#arch') && S.gen.recipe && openGenerate());
}
const ARCH_RECIPE_KIND = {
  exact: 'the settings it was built with',
  edited: 'the settings it was built with, adjusted for the changes you made to it',
  inferred: 'settings read from its cards (it was built by hand or before these settings existed)'
};
function archRecipeHtml() {
  const R = S.gen.recipe;
  if (!R) return '';
  return (
    '<div class="tip" id="arch-recipe" style="display:block;margin-bottom:8px"><b>Recipe from ' +
    esc(R.from) +
    '</b>: ' +
    esc(ARCH_RECIPE_KIND[R.kind] || '') +
    '. ' +
    esc((R.notes || []).join(' ')) +
    ' Change or remove anything you like before you build.<div class="row"><button class="btn sm" data-act="arch-recipe-off">Start fresh instead</button></div></div>'
  );
}
// Resolve a conflict the way the player chose (owner, V4 s11: the player chooses how conflicts are resolved).
function archFix(id, how) {
  const g = S.gen,
    k = archK(),
    ack = () => (k.ack = (k.ack || []).concat(id));
  const req = id.split(':').slice(1).join(':');
  if (how === 'drop-req') k.required = (k.required || []).filter(n => n !== req);
  else if (how === 'drop-exc') k.excluded = (k.excluded || []).filter(n => n !== req);
  else if (how === 'cheapest') {
    k.budget.cheapest = true; // the player chose the cheapest deck that follows the plan, knowing it lands over
    ack();
  } else if (how === 'cmd-cheaper') g.cheaper = {for: k.commander, list: archCheaper(k, 5)};
  else if (how === 'budget-up' && /^budget-cmd/.test(id)) k.budget.total = Math.max(k.budget.total, archMinUp(k));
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
// the Stay on theme level for a new build (0-4, the upgrade settings' scale): the player's last choice, else Theme first's
function archThemeLv(g) {
  const v = g && g.themeLv != null && isFinite(+g.themeLv) ? Math.max(0, Math.min(4, +g.themeLv)) : g && g.theme && !g.best ? UPSET_DEF.theme : 0;
  return Math.round(v);
}
function archAct(act, v, n) {
  if (act === 'arch-over-raise' || act === 'arch-over-cheaper') return archOverAct(act);
  if (act === 'arch-again') return archAgain(v);
  if (act === 'arch-recipe-off') {
    S.gen.recipe = null;
    S.gen.k = null;
    return openGenerate();
  }
  const g = S.gen,
    k = archK();
  if (act === 'arch-preset') {
    if (String(v).startsWith('u:')) {
      const P = archMine().find(x => 'u:' + x.id === v);
      if (P) g.k = archFromPreset(P);
    } else if (v !== 'custom') {
      g.k = archNew(v);
      g.k.preset = v;
    }
  } else if (act === 'arch-psave' || act === 'arch-pdup' || act === 'arch-pren' || act === 'arch-pdel') {
    if (archMineAct(act, k) === false) return;
  } else if (act === 'arch-strat') {
    if (!v) g.mech = [];
    else {
      const i = g.mech.indexOf(v);
      if (i >= 0) g.mech.splice(i, 1);
      else if (g.mech.length < AIM_PICK_MAX) g.mech.push(v);
      else toast('Up to five: tap one you picked to remove it first.');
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
  else if (act === 'arch-theme') {
    g.themeLv = Math.max(0, Math.min(4, +v || 0));
    g.theme = g.themeLv >= 1;
    if (g.theme) g.best = false;
    genRemember();
  }
  else if (act === 'arch-fix') {
    const [id, how] = String(v).split('|');
    archFix(id, how);
  } else if (act === 'arch-adv') {
    S.archAdv = !S.archAdv;
    return;
  } else if (act === 'arch-pre') {
    S.archPre = !S.archPre;
    return;
  } else if (archAdvAct(act, v, n, k) === false) return;
  openGenerate();
}
// the budget slider and the dollar box move together; the window is redrawn when the player lets go
document.addEventListener('input', ev => {
  const t = ev.target;
  if (!t || !UP.arch) return;
  if (t.id === 'arch-req-q' || t.id === 'arch-exc-q') {
    const c = find(S.gen.cmd);
    dropdown(t, $('#' + t.id.slice(0, 8) + '-res'), {fmt: 'commander', within: c ? c.ci : null}, t.id === 'arch-req-q' ? 'arch-req-add' : 'arch-exc-add');
    return;
  }
  if (t.id === 'arch-usd-r') {
    const u = archToUsd(t.value),
      box = $('#arch-usd');
    if (box) box.value = u;
  }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (!t || !UP.arch || !S.gen || !S.gen.k) return;
  if (/^arch-row-(sets|uni)-\d+$/.test(t.id)) {
    const [, , kind, i] = t.id.split('-'),
      r = (S.gen.k.sources || [])[+i];
    if (!r) return;
    if (kind === 'sets')
      r.sets = String(t.value || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    else r.universes = t.value ? [t.value] : [];
    S.gen.k.preset = 'custom';
    openGenerate();
    return;
  }
  if (t.id === 'arch-usd-r' || t.id === 'arch-usd') {
    const u = t.id === 'arch-usd-r' ? archToUsd(t.value) : Math.max(1, Math.round(+t.value || 0));
    S.gen.k.budget.total = u;
    S.gen.k.budget.limit = 'total';
    S.gen.k.preset = 'custom';
    openGenerate();
  }
});

// ---------- Advanced (chunk 5) ----------
const ARCH_TYPE_LAB = {creature: 'Creatures', planeswalker: 'Planeswalkers', artifact: 'Artifacts', enchantment: 'Enchantments', instant: 'Instants', sorcery: 'Sorceries', battle: 'Battles', land: 'Nonbasic lands', basic: 'Basic lands'};
const ARCH_PRIO_LAB = {
  quality: 'Card quality',
  cmdSynergy: 'Commander synergy',
  deckSynergy: 'Synergy inside the deck',
  manaEfficiency: 'Mana efficiency',
  manaBase: 'Mana base quality',
  consistency: 'Consistency',
  speed: 'Speed',
  cardAdvantage: 'Card advantage',
  interaction: 'Interaction',
  protection: 'Protection',
  recovery: 'Recovery',
  competitive: 'Competitive strength'
};
const ARCH_LV = [0, 1, 2, 3, 4].map(i => [i, i + ' · ' + ARCH_LEVELS[i]]);
// Combos (owner, 13 Dec: "We should also be aiming players towards combo effects"): the Off / Allowed / Wanted switch sits with
// the main controls, and under it the winning combos this commander can play (engine/apex.js comboChoices). "Build around
// this" requires the combo's pieces and sets combos to Wanted; the budget, price level and bracket checks still apply
// (archConflicts lists any clash), nothing is changed silently.
function archComboRows(c) {
  const g = S.gen,
    p = g.partner && find(g.partner);
  return comboChoices(c, p && canPair(c, p) ? p : null, {tier: g.tier || 'apex', n: 5});
}
function archComboHtml(c, k) {
  if (typeof loadCombos === 'function' && !COMBOS.list.length && !archComboHtml.wait)
    archComboHtml.wait = Promise.resolve(loadCombos()).then(() => COMBOS.list.length && document.getElementById('arch') && openGenerate());
  let h = '<span class="lab">Infinite combos</span>' + archSeg('arch-combo', k.combos.mode, [['off', 'Off: none'], ['allowed', 'Allowed'], ['wanted', 'Wanted']], 'Infinite combos');
  if (k.combos.mode === 'off') return h + '<p class="note" style="margin:0">The deck will leave out every complete infinite combo.</p>';
  if (k.bracket && k.bracket <= 2) return h + '<p class="note" style="margin:0">Bracket ' + k.bracket + ' decks don’t play infinite combos.</p>';
  const R = archComboRows(c);
  h +=
    '<p class="note" style="margin:0">' +
    (k.combos.mode === 'wanted' ? 'The deck gets a complete winning combo when one fits your budget and rules.' : 'Combos the deck happens to draw in are kept. Choose Wanted, or one below, to build one in.') +
    '</p>';
  if (!R.length) return h + (COMBOS.list.length ? '<p class="note" style="margin:0">No winning combo of four cards or fewer fits these colours.</p>' : '');
  const req = new Set((k.required || []).map(norm)),
    cmdN = c.n.split(',')[0];
  h += '<span class="lab">Combos for ' + esc(cmdN) + '</span>';
  R.forEach((r, i) => {
    const on = r.cs.every(x => req.has(x._n));
    h +=
      '<div class="row arch-combo"><span style="flex:1;min-width:12em"><b>' +
      esc(r.x.names.map(n => n.split(',')[0]).join(' + ')) +
      '</b><br><small>' +
      esc(r.x.what || 'Wins the game') +
      ' · ' +
      (r.own ? 'uses ' + esc(cmdN) + ' · ' : '') +
      r.cs.length +
      ' card' +
      (r.cs.length > 1 ? 's' : '') +
      ' to add, about $' +
      r.usd.toFixed(2) +
      (r.over ? ' · a piece is over your price level' : '') +
      (r.x.decks ? ' · in ' + r.x.decks.toLocaleString() + ' decks' : '') +
      '</small></span><button class="btn sm' +
      (on ? ' pri' : '') +
      '" data-act="arch-cpick" data-v="' +
      i +
      '" aria-pressed="' +
      on +
      '">' +
      (on ? 'Building around it ✓' : 'Build around this') +
      '</button></div>';
  });
  return h;
}
// how many Advanced settings differ from a fresh Balanced contract (shown on the folded heading)
function archChanged(k) {
  const z = archNew('balanced');
  let n = 0;
  ARCH_PRIOS.forEach(p => (n += k.priorities[p] !== z.priorities[p] ? 1 : 0));
  n += (k.sources || []).length + (k.required || []).length + (k.excluded || []).length;
  n += k.bracket ? 1 : 0;
  n += k.emphasis && Object.values(k.emphasis).some(v => v) ? 1 : 0;
  n += k.printing !== 'keep' ? 1 : 0;
  n += k.clash !== 'ask' ? 1 : 0;
  return n;
}
// Live count for one rule (ideas/archcount, owner approved 6 Dec 22:33): how many cards in the commander's colours meet it,
// redrawn with every change, and a warning as soon as it is too narrow for its card types (Required: the deck can't be
// built from it as asked; lower levels: too few to make it Required). Nothing until the card data has loaded.
function archFitHtml(k, r, i) {
  if (!k.commander || !LIB.length) return '';
  const F = archRowFit(k, r),
    open = !(r.sets || []).length && !(r.universes || []).length,
    short = F.need && F.fit < F.need,
    who = esc(k.commander.split(',')[0].split(' // ')[0]);
  let t = F.fit.toLocaleString() + ' ' + (F.fit === 1 ? F.noun.replace(/s(?= of|$)/, '') : F.noun) + ' in ' + who + '’s colours fit this rule';
  if (open) t = 'No set or universe chosen yet: all ' + t.replace(' fit this rule', '') + ' count';
  else if (short && r.level === 4) t = 'Only ' + t + '. A deck usually wants ' + F.need + ' or more: lower it, widen it, or build with fewer';
  else if (short) t = 'Only ' + t + ': too few to make it Required (' + F.need + ' or more)';
  return (
    '<p class="note" style="margin:4px 0 0" data-arch-fit="' +
    i +
    '" data-fit="' +
    F.fit +
    '" role="status">' +
    (short ? '<span class="chip warn">Too narrow</span> ' : '') +
    t +
    '.</p>'
  );
}
function archOwnFitText(k) {
  if (!k.commander || !LIB.length) return '';
  const f = archOwnedFit(k, archLib());
  return ': ' + f.toLocaleString() + ' of them fit ' + esc(k.commander.split(',')[0].split(' // ')[0]) + (k.collection.level === 4 && f < ARCH_MIN.owned ? ' (an owned-only deck needs about ' + ARCH_MIN.owned + ')' : '');
}
function archAdvHtml(c, k) {
  const g = S.gen,
    ident = 'WUBRG'.split('').filter(x => c.ci.includes(x) || (find(g.partner) && find(g.partner).ci.includes(x)));
  let h = '';
  // theme rows: sets and universes by card type
  h += '<span class="lab">Sets and universes by card type</span>';
  (k.sources || []).forEach((r, i) => {
    if (r.fromSets) return; // the Card sets box below is this row
    h +=
      '<div class="tip" style="display:block;margin:6px 0"><div class="row" role="group" aria-label="Card types">' +
      ARCH_TYPES.map(
        t =>
          '<button class="btn sm' +
          (r.types.includes(t) ? ' pri' : '') +
          '" data-act="arch-row-type" data-v="' +
          i +
          '|' +
          t +
          '" aria-pressed="' +
          r.types.includes(t) +
          '">' +
          ARCH_TYPE_LAB[t] +
          '</button>'
      ).join('') +
      '</div><div class="row"><label class="note" for="arch-row-uni-' +
      i +
      '">Universe</label><select id="arch-row-uni-' +
      i +
      '"><option value="">None</option><option value="@commander"' +
      (r.universes[0] === '@commander' ? ' selected' : '') +
      '>The commander’s own</option>' +
      archUniList().map(u => '<option value="' + u.id + '"' + (archUniId(r.universes[0] || '') === u.id ? ' selected' : '') + '>' + esc(u.label) + '</option>').join('') +
      '</select><label class="note" for="arch-row-sets-' +
      i +
      '">Set codes</label><input id="arch-row-sets-' +
      i +
      '" style="max-width:9em" placeholder="e.g. spm, spe" value="' +
      esc(r.sets.join(', ')) +
      '"></div>' +
      archScale('arch-row-lv', i + '|' + r.level, ARCH_LV.map(([v, l]) => [i + '|' + v, l]), 'How strict') +
      archFitHtml(k, r, i) +
      '<div class="row"><button class="btn sm" data-act="arch-row-rm" data-v="' +
      i +
      '">Remove this rule</button></div><p class="note" style="margin:0">Universes match by their sets until we add character data.</p></div>';
  });
  h += '<div class="row"><button class="btn sm" data-act="arch-row-add">Add a rule</button></div>';
  h += '<span class="lab">Card sets and universes for the whole deck</span>' + setChipsHtml(g.sets || [], g.unis || [], g.setsMust, 'gset');
  (k.sources || []).forEach((r, i) => r.fromSets && (h += archFitHtml(k, r, i)));
  // colours
  if (ident.length > 1) {
    h += '<span class="lab">Colour emphasis</span>';
    ident.forEach(x => {
      h += '<div class="row"><i class="pip p' + x + '">' + x + '</i></div>' + archScale('arch-col', x + ((k.emphasis || {})[x] || 0), ARCH_LV.map(([v, l]) => [x + v, l]), 'Emphasis on ' + x);
    });
    h += '<p class="note" style="margin:0">Only your commander’s colours. Equal levels mean no emphasis.</p>';
  }
  // priorities
  h += '<span class="lab">Priorities</span><div class="row"><button class="btn sm' + (k.maximize ? ' pri' : '') + '" data-act="arch-max" aria-pressed="' + !!k.maximize + '">Maximize All</button></div>';
  h += '<p class="note" style="margin:0">Maximize All raises every priority to 4 and never changes your budget, owned-only or set rules.</p>';
  ARCH_PRIOS.forEach(p => {
    h += '<div class="row"><span class="note">' + ARCH_PRIO_LAB[p] + '</span></div>' + archScale('arch-prio', p + ':' + k.priorities[p], ARCH_LV.map(([v, l]) => [p + ':' + v, l]), ARCH_PRIO_LAB[p]);
  });
  // combos, bracket, price level, printing, clashes
  h += '<span class="lab">Bracket</span>' + archScale('arch-br', k.bracket || 0, [[0, 'Any']].concat(Object.keys(BRACKETS).map(b => [b, b + ' · ' + BRACKETS[b].label])), 'Bracket');
  h += '<span class="lab">Most per card</span>' + archSeg('gen-tier', g.tier, TIER_KEYS.slice().reverse().map(t => [t, t === 'apex' ? 'No cap' : 'Under $' + TIERS[t].cap]), 'Most per card');
  h += '<span class="lab">Printings</span>' + archSeg('arch-print', k.printing, [['keep', 'Keep the usual'], ['cheapest', 'Cheapest'], ['theme', 'On theme']], 'Printings');
  // required and excluded cards
  const list = (key, act) =>
    (k[key] || []).length
      ? '<div class="row">' + k[key].map(n => '<button class="chip" data-act="' + act + '" data-v="' + esc(n) + '" aria-label="Remove ' + esc(n) + '">' + esc(n) + ' ×</button>').join('') + '</div>'
      : '';
  h +=
    '<span class="lab">Cards it must include</span><div class="dd"><input type="search" id="arch-req-q" placeholder="Search cards" autocomplete="off"><div class="ddl" id="arch-req-res" hidden></div></div>' +
    list('required', 'arch-req-rm');
  h +=
    '<span class="lab">Cards to leave out</span><div class="dd"><input type="search" id="arch-exc-q" placeholder="Search cards" autocomplete="off"><div class="ddl" id="arch-exc-res" hidden></div></div>' +
    list('excluded', 'arch-exc-rm');
  return h;
}
// Advanced actions; returns false when nothing needs redrawing.
// The deck's shape on the main panel (owner 13 Dec: "the deck designer should have sliders for different things that affect
// the build"; design https://claude.ai/artifact/M99Sr2k95ibzptdkqHTHck): each slider sets two of the priorities under
// Advanced, which the build already reads (engine/apex.js, UP.gPrio); a pair set apart under Advanced shows their average.
const ARCH_MAIN = [
  ['focus', 'Plan focus', ['deckSynergy', 'cmdSynergy'], 'How much of the deck serves your strategy and commander.'],
  ['speed', 'Speed', ['speed', 'manaEfficiency'], 'Cheaper spells and fast mana.'],
  ['interaction', 'Interaction', ['interaction', 'protection'], 'Removal, wipes, counterspells and protection.'],
  ['flow', 'Card flow', ['cardAdvantage', 'recovery'], 'Card draw and getting cards back.']
];
const ARCH_MAIN_LV = ['Low', 'Light', 'Normal', 'High', 'Maximum'];
function archMainHtml(k) {
  let h = '<span class="lab">Deck shape</span>';
  ARCH_MAIN.forEach(([id, lab, ps, note]) => {
    const lv = Math.round(ps.reduce((a, p) => a + (k.priorities[p] == null ? 2 : k.priorities[p]), 0) / ps.length);
    h +=
      '<div class="row"><span class="note">' + lab + '</span></div>' +
      archScale('arch-main', id + ':' + lv, ARCH_MAIN_LV.map((l, i) => [id + ':' + i, i + ' · ' + l]), lab) +
      '<p class="note" style="margin:0">' + note + '</p>';
  });
  return h;
}
function archAdvAct(act, v, n, k) {
  const sv = String(v == null ? '' : v),
    custom = () => (k.preset = 'custom');
  if (act === 'arch-row-add') {
    k.sources = (k.sources || []).concat({types: ['creature'], sets: [], universes: ['@commander'], by: 'set', level: 4});
    custom();
  } else if (act === 'arch-row-rm') {
    k.sources.splice(+sv, 1);
    custom();
  } else if (act === 'arch-row-type') {
    const [i, t] = sv.split('|'),
      r = k.sources[+i];
    if (r) r.types = r.types.includes(t) ? r.types.filter(x => x !== t) : r.types.concat(t);
    custom();
  } else if (act === 'arch-row-lv') {
    const [i, l] = sv.split('|');
    if (k.sources[+i]) k.sources[+i].level = +l;
    custom();
  } else if (act === 'arch-col') {
    k.emphasis = Object.assign({}, k.emphasis || {});
    k.emphasis[sv[0]] = +sv.slice(1);
    custom();
  } else if (act === 'arch-main') {
    const [id, l] = sv.split(':'),
      M = ARCH_MAIN.find(x => x[0] === id);
    if (M) M[2].forEach(p => (k.priorities[p] = +l));
    k.maximize = ARCH_PRIOS.every(x => k.priorities[x] === 4);
    custom();
  } else if (act === 'arch-prio') {
    const [p, l] = sv.split(':');
    k.priorities[p] = +l;
    k.maximize = ARCH_PRIOS.every(x => k.priorities[x] === 4);
    custom();
  } else if (act === 'arch-max') {
    if (k.maximize) {
      ARCH_PRIOS.forEach(p => (k.priorities[p] = 2));
      k.maximize = false;
    } else archMaximize(k);
    custom();
  } else if (act === 'arch-cpick') {
    const r = archComboRows(find(S.gen.cmd))[+v];
    if (r) {
      const names = r.cs.map(x => x.n),
        req = new Set((k.required || []).map(norm));
      if (r.cs.every(x => req.has(x._n))) k.required = (k.required || []).filter(n => !names.some(m => norm(m) === norm(n)));
      else {
        k.required = (k.required || []).concat(names.filter(n => !req.has(norm(n))));
        k.combos = {mode: 'wanted', level: 4};
      }
      custom();
    }
  } else if (act === 'arch-combo') {
    k.combos = {mode: sv, level: sv === 'wanted' ? 4 : 0};
    custom();
  } else if (act === 'arch-br') {
    k.bracket = +sv || null;
    archComboAuto(k); // the default Wanted follows the bracket (Allowed at 1-2); a player's own combo choice stays
    custom();
  } else if (act === 'arch-print') k.printing = sv;
  else if (act === 'arch-clash') k.clash = sv;
  else if (act === 'arch-req-add' || act === 'arch-exc-add') {
    const key = act === 'arch-req-add' ? 'required' : 'excluded',
      c = find(n || sv);
    if (c && !(k[key] || []).includes(c.n)) k[key] = (k[key] || []).concat(c.n);
    custom();
  } else if (act === 'arch-req-rm') k.required = (k.required || []).filter(x => x !== sv);
  else if (act === 'arch-exc-rm') k.excluded = (k.excluded || []).filter(x => x !== sv);
  else return false;
  S.archAdv = true;
  return true;
}

// ---------- The player's own presets (chunk 6; owner V4 s15: save, duplicate and reuse configurations) ----------
// Kept in the profile (profile.presets, profile version 2), so they travel with backups and other devices. A preset holds the
// contract's settings, never the commander or the cards it must include or leave out (those belong to one deck).
const ARCH_KEEP_OUT = ['commander', 'partner', 'required', 'excluded', 'strategy', 'ack', 'format', 'player'];
function archMine() {
  const P = S.profile;
  if (!Array.isArray(P.presets)) P.presets = [];
  return P.presets;
}
function archFromPreset(P) {
  const k = archNew('balanced');
  Object.keys(P.k || {}).forEach(f => {
    if (!ARCH_KEEP_OUT.includes(f)) k[f] = JSON.parse(JSON.stringify(P.k[f]));
  });
  k.v = 2;
  k.preset = 'u:' + P.id;
  return k;
}
function archMineHtml(k) {
  const L = archMine(),
    sel = String(k.preset).startsWith('u:') ? L.find(x => 'u:' + x.id === k.preset) : null;
  let h = '';
  if (L.length) h += '<span class="lab">Your presets</span>' + archSeg('arch-preset', k.preset, L.map(x => ['u:' + x.id, x.name]), 'Your presets');
  h +=
    '<div class="row"><input id="arch-pname" maxlength="40" style="max-width:14em" aria-label="Preset name" placeholder="' +
    (sel ? esc(sel.name) : 'Name these settings') +
    '"><button class="btn sm" data-act="arch-psave">Save as preset</button>' +
    (sel
      ? '<button class="btn sm" data-act="arch-pren">Rename</button><button class="btn sm" data-act="arch-pdup">Duplicate</button><button class="btn sm" data-act="arch-pdel">Delete</button>'
      : '') +
    '</div>';
  return h;
}
function archMineAct(act, k) {
  const L = archMine(),
    inp = $('#arch-pname'),
    name = ((inp && inp.value) || '').trim(),
    sel = L.find(x => 'u:' + x.id === k.preset),
    keep = () => {
      const o = {};
      Object.keys(k).forEach(f => ARCH_KEEP_OUT.includes(f) || f === 'preset' || (o[f] = JSON.parse(JSON.stringify(k[f]))));
      return o;
    },
    id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (act === 'arch-psave') {
    const nm = name || (sel ? sel.name : 'My settings ' + (L.length + 1));
    const same = L.find(x => x.name === nm);
    if (same) (same.k = keep()), (same.at = Date.now()), (k.preset = 'u:' + same.id);
    else {
      const P = {id: id(), name: nm, k: keep(), at: Date.now()};
      L.push(P);
      k.preset = 'u:' + P.id;
    }
    toast('Saved “' + nm + '”. It is in Your presets on every deck you build.');
  } else if (!sel) return false;
  else if (act === 'arch-pren') {
    if (!name) {
      toast('Type the new name first.');
      return false;
    }
    sel.name = name;
  } else if (act === 'arch-pdup') {
    const P = {id: id(), name: sel.name + ' (copy)', k: JSON.parse(JSON.stringify(sel.k)), at: Date.now()};
    L.push(P);
    k.preset = 'u:' + P.id;
  } else if (act === 'arch-pdel') {
    S.profile.presets = L.filter(x => x !== sel);
    k.preset = 'custom';
  }
  touch();
  return true;
}
