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
  if (!g.k || g.k.v !== 2) {
    g.k = archNew('balanced');
    // a new build starts from the last budget chosen; the first one at $250 (the old default, Mid at $12 a card, built decks
    // of about that cost; now every build is at the Apex level and the total budget governs)
    let bud = null;
    try {
      bud = localStorage.getItem(ARCH_BUD);
    } catch (e) {}
    if (bud !== 'none') Object.assign(g.k.budget, {limit: 'total', total: Math.max(1, +bud || 250), adherence: 'flexible'});
  }
  return g.k;
}
const ARCH_BUD = 'cc.gen.bud';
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
  if (k.collection.level < 2) k.collection.level = 2; // owned cards always first (owner, 22 Dec)
  if (!(k.bracket && k.bracket <= 2) && k.combos.mode !== 'wanted') k.combos = {mode: 'wanted', level: 3, auto: true}; // combos always in (owner, 22 Dec)
  g.tier = 'apex'; // the total budget governs a new build (Most per card left this window, owner approved 20 Dec)
  k.budget.level = 'apex';
  k.budget.measure = 'outOfPocket';
  k.budget.perCard = TIERS[k.budget.level] && isFinite(TIERS[k.budget.level].cap) ? TIERS[k.budget.level].cap : null;
  // the window's set filter is one rule for every card type until per-type rows are edited (chunk 5)
  const rows = (k.sources || []).filter(r => !r.fromSets);
  if ((g.sets || []).length || (g.unis || []).length)
    rows.unshift({types: g.setsCre ? ['creature'] : ARCH_TYPES.filter(t => t !== 'basic'), sets: (g.sets || []).slice(), universes: (g.unis || []).slice(), by: 'set', level: g.setsMust ? 4 : 2, fromSets: true});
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
// Basic and Advanced (owner approved 20 Dec, Basic mode proposal https://claude.ai/artifact/B2wQbVuqtgy8md9GUDoTqH): Basic asks
// six things (commander, plan, power, budget, my cards, on theme) and builds; Advanced is the full builder, its five-step sliders
// turned into on/off switches (measured: the middle notches changed about as many cards as the ends). Players who built before
// start in Advanced, new players in Basic; the last choice is remembered.
const ARCH_MODE = 'cc.gen.mode';
function archMode() {
  const g = S.gen;
  if (g.mode !== 'basic' && g.mode !== 'adv') {
    let m = null;
    try {
      m = localStorage.getItem(ARCH_MODE) || (localStorage.getItem(GEN_LAST) ? 'adv' : 'basic');
    } catch (e) {}
    g.mode = m === 'adv' ? 'adv' : 'basic';
  }
  return g.mode;
}
// an on/off switch (the same look as Unlimited and "I already own")
function archTog(act, on, label, v) {
  return (
    '<button class="chk' + (on ? ' on' : '') + '" data-act="' + act + '"' + (v != null ? ' data-v="' + esc(String(v)) + '"' : '') +
    ' role="checkbox" aria-checked="' + !!on + '"><i></i>' + esc(label) + '</button>'
  );
}
const ARCH_BUDS = [50, 100, 250, 500];
const ARCH_POWER = [
  ['casual', 'Casual'],
  ['focused', 'Focused'],
  ['max', 'Max']
];
function archPowerOf(k) {
  return k.bracket && k.bracket <= 2 ? 'casual' : k.bracket === 3 ? 'focused' : 'max';
}
function archBudSeg(b, unl) {
  const bv = unl ? 'none' : String(b.total),
    opts = ARCH_BUDS.map(v => [String(v), '$' + v]);
  if (!unl && !ARCH_BUDS.includes(+b.total)) opts.push([bv, '$' + b.total]);
  return archSeg('arch-bud', bv, opts.concat([['none', 'No limit']]), 'Budget');
}
// Every strategy, by category (owner, 26 Dec; engine/strats.js): a category's line names what is in it, open it reads like a menu,
// each strategy with what the deck then does. `on(x)` gives the key a strategy is picked under, or ''. Used by the Strategy list
// and by Or start from a theme (ui/deck.js).
// `count(x)`: how many of the open deck's cards do it, shown beside its name.
// The two lists a player picks from (owner, 28 Dec: a game plan "should group mechanics. Mechanics should also be able to be added separately
// to customize decks"): whole plans first (engine/packs.js), then every single mechanic. picks: what is picked now.
function planMenuHtml(id, act, cat, on, role, count, picks) {
  return (
    '<div class="planhd"><b>Game plans</b><small>Each one brings every kind of card it needs.</small></div>' + stratMenuHtml(id, act, packCatalog(), on, role, count, picks) +
    '<div class="planhd"><b>Single mechanics</b><small>Add these to customize the deck.</small></div>' + stratMenuHtml(id, act, cat, on, role, count, picks)
  );
}
function stratMenuHtml(id, act, cat, on, role, count, picks) {
  return cat
    .map(g => {
      const rows = g.items.map(x => Object.assign({sel: on(x)}, x)),
        n = rows.filter(x => x.sel).length;
      return (
        '<details class="setgrp stratgrp" id="' + id + '-' + g.id + '"><summary><b>' + esc(g.label) + '</b>' + (n ? ' <span class="chip gold">' + n + ' picked</span>' : '') +
        '<small class="note">' + esc(g.items.map(x => x.label.replace(/ \(.*/, '')).join(', ')) + '</small></summary><div class="stratlist">' +
        rows
          .map(x => {
            const does = sumRead(x.k, '').does,
              n = count ? count(x) : 0,
              pk = isPackAim(x.k),
              core = pk ? packCore(packId(x.k)) : x.k,
              more = pk ? 'Brings: ' + packBrings(x.k).join('; ') + '.' : packCovers(picks, x.k) ? 'Already part of ' + aimLabel(packCovers(picks, x.k)).replace(/ \(.*/, '') + '. Add it for more of these cards.' : '',
              also = [core].concat(stratTags(core), STRAT_ALSO[core] || []).join(' ').replace(/-/g, ' ');
            return (
              '<button class="stratopt' + (x.sel ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(x.sel || x.aim) + '" data-s="' + esc(also) + '" aria-pressed="' + !!x.sel + '"><b>' +
              esc((x.sel && role ? role(x.sel) : '') + x.label) + (x.sel ? ' ✓' : '') + '</b><small>' + esc(does.charAt(0).toUpperCase() + does.slice(1)) + '.</small>' + (more ? '<small class="stratb">' + esc(more) + '</small>' : '') + (n ? '<small class="stratn">' + n + (n === 1 ? ' card' : ' cards') + ' in this deck</small>' : '') + '</button>'
            );
          })
          .join('') +
        '</div></details>'
      );
    })
    .join('');
}
// A strategy is picked under the key it was tapped as: this commander's play data for it, or its text
const stratOn = (mech, x) => mech.find(a => a === x.aim || a === x.k || (isPick(x.k) && PICKS[x.k].base === a) || (isEdhAim(a) && stratTags(x.k).includes(a.slice(4)))) || '';
// Picked strategies hardly any card in the commander's colours does: said, not hidden (STRAT_FEW)
const STRAT_FEW = 20,
  STRATN = new Map();
function stratCount(k, c, partner) {
  const p = partner && find(partner),
    ci = c.ci.concat(p ? p.ci : []),
    key = k + '|' + 'WUBRG'.split('').filter(x => ci.includes(x)).join('') + '|' + LIB.length;
  if (!STRATN.has(key)) STRATN.set(key, LIB.filter(x => legalIn(x, 'commander') && x.ci.every(z => ci.includes(z)) && matchAim(x, k, '') >= 0.7).length);
  return STRATN.get(key);
}
// The cards of a picked strategy the chosen hard rules let in (Stay on theme: All keeps only the commander's own set and creature
// types, so it shut every Life drain card out of a Captain America deck and the pick was ignored without a word, found 26 Dec).
// The rules stay; the window says so and offers to switch off the one that shuts out the most.
function stratLeft(a, c, g, k, over) {
  const d = archNarrowDeck(c, k, g, over),
    ci = c.ci.concat((find(k.partner) || {}).ci || []);
  return LIB.filter(x => x.ci.every(z => ci.includes(z)) && matchAim(x, a, '') >= 0.7 && legalIn(x, 'commander') && mustOk(x, d)).length;
}
function stratShutHtml(a, c, g, k, tribe) {
  const n = stratCount(a, c, g.partner),
    left = archNarrowRules(k, g).length ? stratLeft(a, c, g, k) : n;
  if (left >= STRAT_FEW || left > n / 2) return '';
  let best = null;
  archNarrowRules(k, g).forEach(([id, lab, over]) => {
    const m = stratLeft(a, c, g, k, over);
    if (m > left && (!best || m > best.m)) best = {id, lab, m};
  });
  return (
    '<div class="note strat-shut" role="alert">⚠ Your settings let in ' + (left ? 'only ' + left : 'none') + ' of the ' + n + ' cards that do ' + esc(aimLabel(a, tribe)) + ', so the deck can hardly play it.' +
    (best ? ' <button class="btn sm" data-act="arch-loosen" data-v="' + best.id + '">Loosen: turn off ' + esc(best.lab) + '</button>' : '') + '</div>'
  );
}
function archStratRow(c, g, M, one) {
  const act = one ? 'arch-plan1' : 'arch-strat',
    role = a => (one ? '' : g.mech.indexOf(a) + 1 + ' · '),
    chip = (a, lab) => {
      const on = g.mech.includes(a);
      return '<button class="btn sm' + (on ? ' pri' : '') + '" data-act="' + act + '" data-v="' + esc(a) + '" aria-pressed="' + on + '">' + (on ? role(a) : '') + esc(lab) + '</button>';
    },
    tribe = detectStrategy(c).tribe,
    // picked from the full list below: shown up here with the others, where it can be tapped off again
    extra = g.mech.filter(a => !M.some(x => x[0] === a)),
    cat = stratCatalog(c),
    text = g.mech.filter(a => isPackAim(a) || isPick(a) || (THEMES[a] && THEMES[a].re)),
    shut = text.map(a => stratShutHtml(a, c, g, archSync(), tribe)),
    few = text.filter((a, i) => !shut[i] && stratCount(a, c, g.partner) < STRAT_FEW);
  return (
    '<span class="lab">' + (one ? 'Plan' : 'Strategy') + '</span><div class="row" id="strat-top" role="group" aria-label="' + (one ? 'Plan' : 'Strategy') + '">' +
    '<button class="btn sm' + (!g.mech.length ? ' pri' : '') + '" data-act="' + act + '" data-v="" aria-pressed="' + !g.mech.length + '">Let the engine choose</button>' +
    extra.map(a => chip(a, aimLabel(a, tribe))).join('') + '</div>' +
    (M.length ? '<span class="lab">Popular with ' + esc(c.n.split(',')[0]) + '</span><div class="row" id="strat-pop" role="group" aria-label="Popular strategies">' + M.map(x => chip(x[0], x[1])).join('') + '</div>' : '') +
    // under the chips, so what is being tapped never moves
    (!g.mech.length ? '<p class="note" style="margin:0">The engine picks the strongest plan' + archLeadNote(c) + '.</p>' : '') +
    few.map(a => '<p class="note" style="margin:0">⚠ Only ' + stratCount(a, c, g.partner) + ' cards in these colors do ' + esc(aimLabel(a, tribe)) + ', so the deck fills up with other good cards.</p>').join('') +
    shut.join('') +
    '<div class="stratall" id="strat-all"><span class="lab">All strategies</span>' + stratFindHtml('strat') + planMenuHtml('strat', act, cat, x => stratOn(g.mech, x), role, null, g.mech) + '</div>'
  );
}
function archHtml(c, st) {
  // universe rules and the universe list read the Phase 08 data: load it once, then redraw if the window is still open
  if (typeof loadUniverses === 'function' && !UNI_IX && !archHtml.wait)
    archHtml.wait = Promise.resolve(loadUniverses()).then(ix => ix && document.getElementById('arch') && openGenerate());
  // a strategy picked before this commander's play data came in is read from that data once it is here
  S.gen.mech = [...new Set((S.gen.mech || []).map(a => (isEdhAim(a) || isPlanAim(a) ? a : stratAim(a, c))))];
  const g = S.gen,
    k = archSync(),
    b = k.budget,
    M = genMechs(c, st),
    n = libCount(),
    mode = archMode(),
    tl = archThemeLv(g);
  // Phase 03 strategy options (strength 3 or more), when the strategy engine is in this build
  if (typeof strategyOptions === 'function')
    try {
      (strategyOptions(c) || [])
        .filter(o => o.strength >= 3 && !M.some(x => x[0] === o.key || sameStratLabel(x[1], o.label)))
        .forEach(o => M.unshift([o.key, o.label]));
    } catch (e) {}
  let h = '<div class="grp" id="arch" data-mode="' + mode + '">' + archSeg('arch-mode', mode, [['basic', 'Basic'], ['adv', 'Advanced']], 'Basic or Advanced');
  const unl = b.limit !== 'total';
  if (mode === 'basic') {
    // 1 commander (above), 2 plan, 3 power, 4 budget, 5 my cards, 6 on theme
    h += archStratRow(c, g, M, true);
    h += '<span class="lab">Power</span>' + archSeg('arch-power', archPowerOf(k), ARCH_POWER, 'Power');
    h += '<span class="lab">Budget</span>' + archBudSeg(b, unl);
    // cards you own always come first (owner, 22 Dec: no switch for what every player wants)
    if (themeCtx({commander: c.n, partner: g.partner || ''}).fam.size || themeCtx({commander: c.n, partner: g.partner || ''}).types.size)
      h += archThemeHtml(tl);
    const adv = archAdvInUse(k, g);
    if (adv) h += '<p class="note" style="margin:0"><button class="btn sm" data-act="arch-mode" data-v="adv">' + adv + ' Advanced setting' + (adv === 1 ? '' : 's') + ' in use</button></p>';
  } else {
    h += archRecipeHtml();
    h += archStratRow(c, g, M, false);
    // Stay on theme: on (every creature on theme) and Every card on theme (precon style)
    const themed = themeCtx({commander: c.n, partner: g.partner || ''});
    if (themed.fam.size || themed.types.size)
      h += archThemeHtml(tl);
    h += archMainHtml(k);
    if (UP.apexSearch) h += '<div class="row">' + archTog('arch-search', !!k.search, 'Try other strategies too (slower)') + '</div>';
    h += '<span class="lab">Bracket</span><div class="row"><select data-act="arch-br" aria-label="Bracket" style="width:auto"><option value="0"' + (k.bracket ? '' : ' selected') + '>Any</option>' +
      Object.keys(BRACKETS).map(x => '<option value="' + x + '"' + (+k.bracket === +x ? ' selected' : '') + '>' + x + ' · ' + esc(BRACKETS[x].label) + '</option>').join('') + '</select></div>';
    h += archComboHtml(c, k);
    // budget
    // budget: the same chips as Basic and a box for any other amount (owner, 22 Dec: the slider repeated the box)
    h += '<span class="lab">Budget</span>' + archBudSeg(b, unl);
    if (!unl)
      h +=
        '<div class="row"><label class="note" for="arch-usd">Other amount $</label><input type="number" id="arch-usd" min="1" step="1" inputmode="decimal" aria-label="Budget in dollars" style="max-width:6.5em" value="' + (+b.total || '') + '"></div>' +
        '<div class="row">' + archTog('arch-strict', b.adherence === 'strict', 'Never go over') + archTog('gen-cmdown', !!g.cmdOwned, 'I already own ' + c.n.split(',')[0]) + '</div>';
    // collection: owned cards always come first; Only cards I own is the one choice
    h += '<span class="lab">Cards you own</span><div class="row">' + archTog('arch-own4', k.collection.level === 4, 'Only cards I own') + '</div>';
    h += '<p class="note" style="margin:0">' + (n ? 'Your ' + n.toLocaleString() + ' cards come first' + archOwnFitText(k) + '.' : 'Your collection is empty.') + '</p>';
    // more settings: sets, must include, leave out, your presets
    h += '<details class="grp" id="arch-adv"' + (S.archAdv ? ' open' : '') + '><summary class="lab" data-act="arch-adv">More settings' + (archChanged(k) ? ' · ' + archChanged(k) + ' in use' : '') + '</summary>' + archAdvHtml(c, k) + '</details>';
  }
  h += archSumHtml(c, k, unl);
  return h + '</div>';
}
// Hard rules, open clashes and the too-narrow warning, under both modes
function archSumHtml(c, k, unl) {
  const b = k.budget,
    hard = ['Commander colors and legality'];
  if (!unl && b.adherence === 'strict') hard.push('Never over $' + b.total);
  if (k.collection.level === 4) hard.push('Cards you own only');
  (k.sources || []).filter(r => r.level === 4).forEach(r => hard.push('Only ' + (r.sets.concat(r.universes.map(u => (u === '@commander' ? 'the commander’s universe' : archUniLabel(u)))).join(', ') || 'chosen sets') + (r.types.length >= 8 ? '' : ' for ' + r.types.map(t => ARCH_TYPE_LAB[t].toLowerCase()).join(', '))));
  if (k.combos.mode === 'off') hard.push('No infinite combos');
  const C = archConflicts();
  return (
    '<div class="tip" id="arch-sum" style="display:block"><b><small>Hard rules</small></b>' +
    hard.map(x => '<div style="margin-top:4px">🔒 ' + esc(x) + '</div>').join('') +
    C.map(x => '<div role="alert" style="margin-top:8px"><b>' + esc(x.text) + '</b><div class="row">' + x.choices.map(ch => '<button class="btn sm" data-act="arch-fix" data-v="' + esc(x.id + '|' + ch.id) + '">' + esc(ch.label) + '</button>').join('') + '</div></div>').join('') +
    archNarrowHtml(c, k) +
    archCheaperHtml(k) +
    '</div>'
  );
}
// Advanced settings a Basic screen does not show, still in force (switching to Basic never drops them)
function archAdvInUse(k, g) {
  let n = archChanged(k);
  n += (g.mech || []).length > 1 ? 1 : 0;
  n += ARCH_MAIN.some(([, , ps]) => ps.some(p => k.priorities[p] !== 2)) ? 1 : 0;
  n += archThemeLv(g) >= 4 ? 1 : 0;
  n += k.collection.level === 4 ? 1 : 0;
  n += k.budget.limit === 'total' && k.budget.adherence === 'strict' ? 1 : 0;
  n += g.cmdOwned ? 1 : 0;
  n += k.bracket && ![2, 3].includes(+k.bracket) ? 1 : 0;
  return n;
}
// The guide to commanders the budget can afford (owner, 6 Dec 22:34), after "Show cheaper commanders with a similar plan".
function archCheaperHtml(k) {
  const g = S.gen.cheaper;
  if (!g || g.for !== k.commander) return '';
  const max = Math.max(1, (+k.budget.total || 0) * 0.25);
  return (
    '<div id="arch-cheaper" style="margin-top:8px"><b><small>Commanders in these colors (or one fewer) under $' +
    max.toFixed(2) +
    ' with a similar plan</small></b>' +
    (g.list.length
      ? '<div class="row">' +
        g.list.map(x => '<button class="btn sm" data-act="gen-pick" data-n="' + esc(x.n) + '">' + esc(x.n.split(' // ')[0]) + ' · $' + x.p.toFixed(2) + '</button>').join('') +
        '</div>'
      : '<div class="note">None in these colors shares its plan at that price. Raise the budget, or build the cheapest deck that follows the plan.</div>') +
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
    recipe: {id: d.id, from: r.from, kind: r.kind, notes: r.notes},
    mode: 'adv',
    setsCre: !!fs && fs.types.length === 1 && fs.types[0] === 'creature'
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
// Stay on theme as a slider with the levels that change a generated deck (owner, 26 Dec: "I also still want some sliders in
// the generator ... for keeping cards on theme. There should be levels to that"). The bottom stop is level 1, what the old
// switch's off stored: it moves no card in an Apex build (measured 20 and 26 Dec) and only breaks ties toward the theme in
// upgrades, so it is named Best build; Lean on theme is no stop of its own. A stored 0 shows on the same stop.
const ARCH_THEME_STOPS = [1, 2, 3, 4],
  THEME_BEST_LINE = 'The strongest cards for this deck; on-theme cards only win a tie.';
function archThemeHtml(tl) {
  return '<span class="lab">Stay on theme</span>' + themeLvHtml('arch-theme', tl);
}
// the slider and the chosen level's one line (Build a Deck and a deck's Build panel)
function themeLvHtml(act, tl) {
  const opts = ARCH_THEME_STOPS.map(v => [v, v === 1 ? 'Best build' : UPSET_THEME_LAB[v]]), cur = Math.max(1, themeStop(tl)),
    stop = THEME_STOPS.find(([v]) => v === cur);
  return archScale(act, cur, opts, 'Stay on theme') +
    '<p class="note" style="margin:0">' + esc(cur === 1 ? THEME_BEST_LINE : stop ? stop[2] : '') + '</p>';
}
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
      g.mech = packToggle(g.mech, v);
    }
    g.best = !g.mech.length;
  } else if (act === 'arch-unl') {
    if (k.budget.limit === 'total') k.budget.limit = 'unlimited';
    else {
      k.budget.limit = 'total';
      if (!(k.budget.total > 0)) k.budget.total = 100;
    }
    try {
      localStorage.setItem(ARCH_BUD, k.budget.limit === 'total' ? String(k.budget.total) : 'none');
    } catch (e) {}
    k.preset = 'custom';
  } else if (act === 'arch-mode') {
    g.mode = v === 'adv' ? 'adv' : 'basic';
    try {
      localStorage.setItem(ARCH_MODE, g.mode);
    } catch (e) {}
  } else if (act === 'arch-plan1') {
    g.mech = v ? (g.mech[0] === v && g.mech.length === 1 ? [] : [v]) : []; // Basic: one plan (more plans are an Advanced setting)
    g.best = !g.mech.length;
  } else if (act === 'arch-power') {
    // Casual = Bracket 2, no infinite combos; Focused = Bracket 3, combos it draws into; Max = no bracket limit, a combo built in
    if (v === 'casual') (k.bracket = 2), (k.combos = {mode: 'off', level: 0});
    else if (v === 'focused') (k.bracket = 3), (k.combos = {mode: 'wanted', level: 3, auto: true});
    else (k.bracket = null), (k.combos = {mode: 'wanted', level: 3, auto: true});
    k.preset = 'custom';
  } else if (act === 'arch-bud') {
    if (v === 'none') k.budget.limit = 'unlimited';
    else (k.budget.limit = 'total'), (k.budget.total = Math.max(1, +v || 100)), (k.budget.adherence = k.budget.adherence || 'flexible');
    try {
      localStorage.setItem(ARCH_BUD, v === 'none' ? 'none' : String(k.budget.total));
    } catch (e) {}
    k.preset = 'custom';
  } else if (act === 'arch-strict') (k.budget.adherence = k.budget.adherence === 'strict' ? 'flexible' : 'strict'), (k.preset = 'custom');
  else if (act === 'arch-own4') (k.collection.level = k.collection.level === 4 ? 2 : 4), (k.preset = 'custom');
  else if (act === 'arch-theme') {
    // Stay on theme slider (owner, 26 Dec: "There should be levels to that"): 1 Best build (the old switch's off), 2-4
    g.themeLv = Math.max(1, themeStop(v));
    g.theme = true;
    g.best = false;
    genRemember();
  } else if (act === 'arch-setscre') g.setsCre = !g.setsCre;
  else if (act === 'arch-search') (k.search = !k.search), (k.preset = 'custom');
  else if (act === 'arch-loosen') archLoosen(v, k, g);
  else if (act === 'arch-narrow-ok') g.narrowOk = v;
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
  if (t.id === 'arch-usd-r' || t.id === 'arch-usd') {
    const u = t.id === 'arch-usd-r' ? archToUsd(t.value) : Math.max(1, Math.round(+t.value || 0));
    S.gen.k.budget.total = u;
    S.gen.k.budget.limit = 'total';
    try {
      localStorage.setItem(ARCH_BUD, String(u));
    } catch (e) {}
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
  // no switch (owner, 22 Dec: "Players shouldn't be turning off combos we should be putting them in"): every build puts in a
  // winning combo when one fits the budget, sets and bracket; Bracket 1-2 leave them out, as the bracket rules say
  if (k.bracket && k.bracket <= 2) return '<p class="note" style="margin:0">Bracket ' + k.bracket + ' decks leave out infinite combos.</p>';
  let h = '<span class="lab">Infinite combos</span>';
  const R = archComboRows(c);
  h += '<p class="note" style="margin:0">The deck gets a winning combo when one fits your budget, sets and bracket.</p>';
  if (!R.length) return h + (COMBOS.list.length ? '<p class="note" style="margin:0">No winning combo of four cards or fewer fits these colors.</p>' : '');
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
  return (k.sources || []).length + (k.required || []).length + (k.excluded || []).length;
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
  let t = F.fit.toLocaleString() + ' ' + (F.fit === 1 ? F.noun.replace(/s(?= of|$)/, '') : F.noun) + ' in ' + who + '’s colors fit this rule';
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
  const g = S.gen;
  let h = '<span class="lab">Card sets and universes</span>' + setFilterHtml(g.sets || [], g.setsMust, 'gset', '', g.unis || []);
  if ((g.sets || []).length || (g.unis || []).length) h += '<div class="row">' + archTog('arch-setscre', !!g.setsCre, 'Only for creatures') + '</div>';
  (k.sources || []).forEach((r, i) => r.fromSets && (h += archFitHtml(k, r, i)));
  // rules by card type from before 1.0.14 (Build another like this, presets): kept and shown, removable
  const old = (k.sources || []).map((r, i) => [r, i]).filter(([r]) => !r.fromSets);
  if (old.length)
    h += '<div class="row">' + old.map(([r, i]) => '<button class="chip" data-act="arch-row-rm" data-v="' + i + '">' + esc((r.sets.concat(r.universes.map(u => (u === '@commander' ? 'the commander’s universe' : archUniLabel(u)))).join(', ') || 'Sets') + ' · ' + r.types.map(t => ARCH_TYPE_LAB[t].toLowerCase()).join(', ')) + ' ×</button>').join('') + '</div>';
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
  h += archMineHtml(k);
  return h;
}
// Advanced actions; returns false when nothing needs redrawing.
// The deck's shape on the main panel (owner 13 Dec: "the deck designer should have sliders for different things that affect
// the build"; design https://claude.ai/artifact/M99Sr2k95ibzptdkqHTHck): each slider sets two of the priorities under
// Advanced, which the build already reads (engine/apex.js, UP.gPrio); a pair set apart under Advanced shows their average.
const ARCH_MAIN = [
  ['focus', 'All-in on the plan', ['deckSynergy', 'cmdSynergy']],
  ['speed', 'Faster deck', ['speed', 'manaEfficiency']],
  ['interaction', 'Extra interaction', ['interaction', 'protection']],
  ['flow', 'Extra card draw', ['cardAdvantage', 'recovery']]
];
const ARCH_MAIN_ON = 3;
const archMainOn = (k, ps) => ps.reduce((a, p) => a + (k.priorities[p] == null ? 2 : k.priorities[p]), 0) / ps.length > 2.5;
function archMainHtml(k) {
  return '<span class="lab">Deck shape</span><div class="row">' + ARCH_MAIN.map(([id, lab, ps]) => archTog('arch-main', archMainOn(k, ps), lab, id)).join('') + '</div>';
}
function archAdvAct(act, v, n, k) {
  const sv = String(v == null ? '' : v),
    custom = () => (k.preset = 'custom');
  if (act === 'arch-row-rm') {
    k.sources.splice(+sv, 1);
    custom();
  } else if (act === 'arch-main') {
    const M = ARCH_MAIN.find(x => x[0] === sv);
    if (M) {
      const on = !archMainOn(k, M[2]);
      M[2].forEach(p => (k.priorities[p] = on ? ARCH_MAIN_ON : 2));
    }
    k.maximize = false;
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
  } else if (act === 'arch-br') {
    k.bracket = +sv || null;
    if (k.bracket && k.bracket <= 2) k.combos = {mode: 'off', level: 0}; // Bracket 1-2: no infinite combos
    else if (k.combos.mode === 'off') k.combos = {mode: 'wanted', level: 3, auto: true};
    archComboAuto(k);
    custom();
  } else if (act === 'arch-req-add' || act === 'arch-exc-add') {
    const key = act === 'arch-req-add' ? 'required' : 'excluded',
      c = find(n || sv);
    if (c && !(k[key] || []).includes(c.n)) k[key] = (k[key] || []).concat(c.n);
    custom();
  } else if (act === 'arch-req-rm') k.required = (k.required || []).filter(x => x !== sv);
  else if (act === 'arch-exc-rm') k.excluded = (k.excluded || []).filter(x => x !== sv);
  else return false;
  if (/^arch-(req|exc|row)-/.test(act)) S.archAdv = true; // a More settings change keeps that section open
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
    '<div class="row"><input id="arch-pname" maxlength="40" style="max-width:min(14em,100%)" aria-label="Preset name" placeholder="' +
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

// ---------- Too-narrow warning (owner approved 20 Dec, Basic mode proposal) ----------
// Before building: the cards most of this commander's players run (in 40% or more of its EDHREC decks) that the chosen hard
// rules would keep out (Stay on theme, sets only, owned only, bracket, cards to leave out). From 4 of them on, the window names
// them, with Keep (build as set) or Loosen (switch off the rule that keeps out the most of them).
const ARCH_NARROW = {inc: 0.4, warn: 4};
function archNarrowDeck(c, k, g, over) {
  const o = over || {},
    kk = Object.assign({}, k, o.k || {});
  return {
    format: 'commander',
    commander: c.n,
    partner: k.partner || '',
    aims: (g.mech || []).slice(),
    tribe: '',
    cards: [],
    upSet: Object.assign({}, UPSET_DEF, {theme: o.theme != null ? o.theme : archThemeLv(g), v: 2}),
    contract: kk
  };
}
function archNarrowCount(c, k, g, over) {
  if (!c || EDH.key !== c.n || EDH.state !== 'ok' || !EDH.map) return null;
  const d = archNarrowDeck(c, k, g, over),
    out = [];
  EDH.map.forEach((x, key) => {
    if (!x || x.inc < ARCH_NARROW.inc) return;
    const card = find(key);
    if (!card || card.n === c.n || card.n === d.partner || isBasic(card.n)) return;
    if (!mustOk(card, d)) out.push([card.n, x.inc]);
  });
  return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function archNarrowRules(k, g) {
  const R = [];
  if (archThemeLv(g) >= 2) R.push(['theme', 'Stay on theme', {theme: 1}]);
  if ((k.sources || []).some(r => r.level === 4)) R.push(['sets', 'Only these sets', {k: {sources: k.sources.map(r => Object.assign({}, r, {level: Math.min(3, r.level)}))}}]);
  if (k.collection && k.collection.level === 4) R.push(['owned', 'Only cards I own', {k: {collection: Object.assign({}, k.collection, {level: 2})}}]);
  if (k.bracket) R.push(['bracket', 'Bracket ' + k.bracket, {k: {bracket: null}}]);
  return R;
}
function archNarrowHtml(c, k) {
  const g = S.gen,
    L = archNarrowCount(c, k, g);
  if (!L || L.length < ARCH_NARROW.warn) return '';
  const sig = L.join('|');
  if (g.narrowOk === sig) return '';
  let best = null;
  archNarrowRules(k, g).forEach(([id, lab, over]) => {
    const n = (archNarrowCount(c, k, g, over) || []).length;
    if (!best || n < best.n) best = {id, lab, n};
  });
  const who = esc(c.n.split(',')[0]);
  return (
    '<div role="alert" id="arch-narrow" style="margin-top:8px"><b>These settings leave out ' + L.length + ' cards most ' + who + ' players run:</b> ' +
    esc(L.slice(0, 5).join(', ')) + (L.length > 5 ? ' and ' + (L.length - 5) + ' more' : '') + '.<div class="row">' +
    (best && best.n < L.length ? '<button class="btn sm" data-act="arch-loosen" data-v="' + best.id + '">Loosen: turn off ' + esc(best.lab) + '</button>' : '') +
    '<button class="btn sm" data-act="arch-narrow-ok" data-v="' + esc(sig) + '">Keep my settings</button></div></div>'
  );
}
function archLoosen(id, k, g) {
  if (id === 'theme') (g.themeLv = 1), genRemember();
  else if (id === 'sets') {
    g.setsMust = false;
    (k.sources || []).forEach(r => r.level === 4 && (r.level = 3));
  } else if (id === 'owned') k.collection.level = 2;
  else if (id === 'bracket') {
    k.bracket = null;
    if (k.combos.mode === 'off') k.combos = {mode: 'wanted', level: 3, auto: true};
  }
  k.preset = 'custom';
}
