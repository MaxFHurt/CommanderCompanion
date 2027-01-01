// ===== Plan a deck in four steps (owner, 28 Dec: "Pick a main deck plan from a buffet of options and modify it by turning on mechanics. And
// if you pick something like token generation you should be able to pick what tokens"; "this should look like a state of the art deck
// builder"; "I want this to still have all the same controls") =====
// Main plan, Payoff, Mechanics, Build. Every step is in the window at once and only the open one shows, so a control keeps its place, its
// name and its handler: this file lays out what ui/architect.js, ui/deck.js and ui/plansum.js already drew. The deck preview is the real
// deck, built ahead in the background (GENP). S.gen.step: the open step; .win, .aimMain: how it wins, how many of the first plans are main.
const FLOW_STEPS = ['Main plan', 'Payoff', 'Mechanics', 'Build'];
// The card whose art stands for a plan
const FLOW_ART = {
  aggro: 'Hellrider', voltron: 'Colossus Hammer', saboteurs: 'Coastal Piracy', infect: 'Blightsteel Colossus', tokens: 'Avenger of Zendikar', etb: 'Panharmonicon', clones: 'Clone Legion', big: 'Ghalta, Primal Hunger',
  legends: "Jodah's Avenger", counters: 'Doubling Season', energy: 'Aetherworks Marvel', lifegain: 'Exquisite Blood', reanimator: 'Reanimate', sacrifice: 'Blood Artist', graveyard: 'Muldrotha, the Gravetide', annoy: 'Rhystic Study',
  discard: 'Tergrid, God of Fright', taxes: 'Winter Orb', control: 'Counterspell', milling: 'Bruvac the Grandiloquent', steal: 'Agent of Treachery', burn: 'Lightning Bolt', spells: 'Young Pyromancer', combo: "Thassa's Oracle",
  artifacts: 'Urza, Lord High Artificer', enchantments: "Sythis, Harvest's Hand", vehicles: "Smuggler's Copter", walkers: 'Nicol Bolas, Dragon-God', lands: 'Scute Swarm', richmana: 'Mana Crypt', wheels: 'Wheel of Fortune', exile: "Light Up the Stage",
  grouphug: 'Howling Mine', forced: 'Disrupt Decorum', safe: 'Propaganda', chaos: "Thieves' Auction"
}, WIN_ART = {drain: 'Exsanguinate', combat: 'Craterhoof Behemoth', combo: 'Demonic Tutor'};
const flowArt = n => { const c = n && find(n); return c ? '<img alt="" loading="lazy" decoding="async" src="' + artFor(c, {pid: c.id}) + '">' : '<i class="fl-noart"></i>'; };
const flowShort = s => String(s).replace(/ \(.*/, '');
// The first picked plan that has parts and payoffs of its own
const flowLead = g => (g.mech || []).find(isPackAim) || '';
// The cards of these colors for each payoff of a plan, best known first: {kind: {n, top}}
const PAYC = new Map();
function payCards(c, partner, id) {
  const p = partner && find(partner), ci = 'WUBRG'.split('').filter(x => c.ci.includes(x) || (p && p.ci.includes(x))), key = ci.join('') + '|' + id + '|' + LIB.length;
  if (PAYC.has(key)) return PAYC.get(key);
  const out = {}, ev = PAY_OF[id];
  if (ev) {
    const L = LIB.filter(x => x.r && legalIn(x, 'commander') && x.ci.every(z => ci.includes(z)) && !tags(x).land).sort((x, y) => x.r - y.r), used = new Set();
    for (const k in PAYS) {
      const X = L.filter(x => { const r = payRead(x, ev); return r.kinds.has(k) && (id !== 'reanimator' || r.watch.has(k) || packBody(x)); }), face = X.find(x => !used.has(x.n)) || X[0];
      if (face) used.add(face.n);
      out[k] = {n: X.length, top: face ? face.n : ''};
    }
  }
  if (PAYC.size > 24) PAYC.clear();
  PAYC.set(key, out);
  return out;
}
// How many cards of these colors make each kind of token, most first
const TOKC = new Map();
function tokCards(c, partner) {
  const p = partner && find(partner), ci = 'WUBRG'.split('').filter(x => c.ci.includes(x) || (p && p.ci.includes(x))), key = ci.join('') + '|' + LIB.length;
  if (!TOKC.has(key)) {
    const n = {};
    LIB.forEach(x => x.r && legalIn(x, 'commander') && x.ci.every(z => ci.includes(z)) && !tags(x).land && tokRead(x).forEach(k => (n[k] = (n[k] || 0) + 1)));
    TOKC.set(key, Object.entries(n).filter(x => x[1] >= 5).sort((a, b) => b[1] - a[1]));
  }
  return TOKC.get(key);
}
// A picture tile
function flowTile(o) {
  return '<button class="fl-tile' + (o.cls ? ' ' + o.cls : '') + (o.on ? ' on' : '') + (o.few ? ' few' : '') + '" data-act="' + o.act + '" data-v="' + esc(o.v) + '"' + (o.s ? ' data-s="' + esc(o.s) + '"' : '') + ' aria-pressed="' + !!o.on + '">' +
    flowArt(o.art) + '<span><b>' + esc(o.label) + '</b>' + (o.note ? '<small>' + esc(o.note) + '</small>' : '') + '</span></button>';
}
const planTile = (id, on, act, cls, note) => flowTile({act, v: 'pack:' + id, on, cls, art: FLOW_ART[id], label: flowShort(PACKS[id].label), note: note || sumRead('pack:' + id, '').does.replace(/^./, x => x.toUpperCase()) + '.', s: [packCore(id)].concat(stratTags(packCore(id)), STRAT_ALSO[packCore(id)] || [], packBrings('pack:' + id)).join(' ').replace(/-/g, ' ')});
// A question a pick asks: which tokens, what kind of chaos
function flowAsk(a, kind, c, partner) {
  const have = packOpt(a)[kind],
    all = kind === 'tok' ? tokCards(c, partner) : Object.keys(CHAOS_KINDS).map(k => [k]),
    L = kind === 'tok' ? all.slice(0, 14).concat(all.slice(14).filter(x => have.includes(x[0]))) : all,
    lab = k => (kind === 'tok' ? (k === 'copy' ? 'Copies of creatures' : k) : CHAOS_KINDS[k].label);
  return '<div class="fl-ask" role="group" aria-label="' + (kind === 'tok' ? 'Which tokens?' : 'What kind of chaos?') + '"><b>' + (kind === 'tok' ? 'Which tokens?' : 'What kind of chaos?') + '</b><div class="row">' +
    L.map(([k, n]) => '<button class="fl-chip' + (have.includes(k) ? ' on' : '') + '" data-act="fl-opt" data-v="' + esc(a + '|' + kind + '|' + k) + '" aria-pressed="' + have.includes(k) + '">' + esc(lab(k)) + (n ? ' <small>' + n + '</small>' : '') + '</button>').join('') +
    '</div><small class="note">' + (have.length ? '' : 'Pick none and the app chooses the best ones.') + (kind === 'tok' ? ' Numbers are cards in your colors.' : '') + '</small></div>';
}
// ----- Quick start: the plan and payoffs the commander's own players and text point to -----
function flowQuick(c, M) {
  const id = (M.find(x => isPackAim(x[0]) && PAY_OF[packId(x[0])]) || M.find(x => isPackAim(x[0])) || [''])[0];
  if (!id) return null;
  const P = PAY_OF[packId(id)] ? payCards(c, S.gen.partner, packId(id)) : {},
    o = (c.o || '').replace(/\([^)]*\)/g, ''),
    own = Object.keys(P).filter(k => P[k].n >= 20 && PAYS[k].re.test(o)).slice(0, 2),
    pay = own.length ? own : ['hurt', 'counters', 'draw'].filter(k => P[k] && P[k].n >= 20).slice(0, 1);
  return packAim(packId(id), {pay});
}
const PAY_SAY = {hurt: 'hurts opponents', heal: 'gains life', hand: 'attacks hands', board: 'destroys their board', chaos: 'causes chaos', counters: 'adds +1/+1 counters', tokens: 'makes tokens', draw: 'draws cards', mana: 'makes mana'},
  flowAnd = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]);
// The deck in one sentence: plan, payoffs, extras, how it wins
function flowSay(g, tribe) {
  const M = g.mech || [];
  if (!M.length) return '';
  const nm = a => flowShort(gpLabel(a, tribe)) + (isPackAim(a) && packOpt(a).tok.length && !packOpt(a).pay.includes('tokens') ? ' (' + flowAnd(packOpt(a).tok.map(k => (k === 'copy' ? 'copies' : k))) + ')' : ''),
    o = isPackAim(M[0]) ? packOpt(M[0]) : {pay: [], tok: []},
    pay = o.pay.map(k => (k === 'tokens' && o.tok.length ? 'makes ' + flowAnd(o.tok.map(x => (x === 'copy' ? 'copy' : x))) + ' tokens' : PAY_SAY[k]));
  return '<b>' + esc(nm(M[0])) + '</b>' + (pay.length ? ' that ' + esc(flowAnd(pay)) : '') + (M.length > 1 ? ', plus ' + esc(flowAnd(M.slice(1).map(nm))) : '') + '.' + (g.win && WINS[g.win] ? ' Wins by ' + esc(WINS[g.win].label.toLowerCase()) + '.' : '');
}
// ----- Fits together? -----
// Plans and mechanics that pull against each other, by key
const FLOW_CLASH = [['handsize', 'hellbent'], ['handsize', 'wheels'], ['creatureless', 'tokens'], ['creatureless', 'reanimator'], ['creatureless', 'etb'], ['creatureless', 'sacrifice'], ['creatureless', 'aggro'], ['creatureless', 'big'], ['grouphug', 'taxes'], ['grouphug', 'discard'], ['safe', 'forced']];
function flowFit(c, g, k) {
  const M = g.mech || [], w = [], ok = [], lead = flowLead(g), mains = Math.min(M.length, g.aimMain || 1);
  if (!M.length) return '';
  if (lead && packOpt(lead).pay.length) {
    const P = payCards(c, g.partner, packId(lead)), good = [];
    packOpt(lead).pay.forEach(x => (P[x].n < 20 ? w.push(PAYS[x].label + ': ' + (P[x].n ? 'only ' + P[x].n + (P[x].n === 1 ? ' card' : ' cards') : 'no cards') + ' in your colors.') : good.push(PAYS[x].label.replace(/^[A-Z]/, y => y.toLowerCase()) + ' ' + P[x].n)));
    if (good.length) ok.push('Plenty of cards in your colors: ' + flowAnd(good) + '.');
    if (packOpt(lead).pay.length > 5) w.push(packOpt(lead).pay.length + ' payoffs leave few cards for each.');
  }
  M.filter(a => isPick(a) || (THEMES[a] && THEMES[a].re)).forEach(a => { const n = stratCount(a, c, g.partner); if (n < STRAT_FEW) w.push('Only ' + n + ' cards in your colors do ' + flowShort(aimLabel(a)) + '.'); });
  const ids = M.map(a => (isPackAim(a) ? packCore(packId(a)) : aimKey(a))), at = x => ids.indexOf(x);
  FLOW_CLASH.forEach(([x, y]) => at(x) >= 0 && at(y) >= 0 && w.push(flowShort(aimLabel(M[at(x)])) + ' and ' + flowShort(aimLabel(M[at(y)])) + ' work against each other.'));
  if (mains > 2) w.push(mains + ' main plans share the deck. Make one of them support.');
  if (M.length > 6) w.push(M.length - 1 + ' extras spread the deck thin.');
  if (g.win === 'combo' && k && k.bracket && k.bracket <= 2) w.push('Bracket ' + k.bracket + ' leaves out infinite combos. Pick another way to win or a higher power.');
  if (!w.length) ok.push('None of your picks work against each other.');
  return '<div class="fl-fit" id="fl-fit"><b>Fits together?</b>' + w.map(x => '<p class="w">' + esc(x) + '</p>').join('') + ok.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>';
}
// ----- What the commander does best (owner, 1 Jan: "When selecting a commander you should show the player what that commander does best and
// what the top 5 or so cards played with that commander are") -----
// In words: what its own text is an engine for, then what most of its players build. The cards: the most played ones that say something
// about it: a card that other decks of its colors run as often (Sol Ring) does not. With no play data: well-known cards that do the same.
const BEST_N = 5, BEST_FEW = 100;
function cmdBest(c, partner) {
  const E = EDH.key === c.n ? EDH : null, st = detectStrategy(c), data = !!E && E.state === 'ok' && !!E.map && E.map.size > 0,
    own = strategyOptions(c).filter(x => x.strength >= 3).map(x => x.key), pop = data ? (E.tags || []).slice(0, 4).map(t => 'edh:' + t.slug) : [], does = [], seen = new Set();
  own.slice(0, 1).concat(pop, own.slice(1), data && pop.length ? [] : st.themes).forEach(a => {
    const r = sumRead(a, st.tribe);
    if (does.length < 3 && (r.key || !does.length) && !seen.has(r.id) && !seen.has(r.key)) does.push(Object.assign({a}, r)), seen.add(r.id), seen.add(r.key);
  });
  let cards = [];
  if (data) {
    const L = [];
    E.map.forEach((x, k) => { const y = IDX.get(k); if (y && y._n !== c._n && !tags(y).land && legalIn(y, 'commander')) L.push({n: y.n, inc: x.inc || 0, syn: x.syn || 0}); });
    L.sort((x, y) => y.inc - x.inc);
    const mine = L.filter(x => x.syn >= 0.15 && x.inc >= 0.1);
    cards = mine.concat(L.filter(x => x.syn < 0.15 && x.syn >= 0.05)).slice(0, BEST_N).sort((x, y) => y.inc - x.inc);
  }
  const played = cards.length >= 3;
  if (!played && E && E.state !== 'loading') {
    const p = partner && find(partner), A = does.map(x => x.a), ok = x => x.r && x._n !== c._n && !tags(x).land && x.ci.every(z => c.ci.includes(z) || (p && p.ci.includes(z))) && legalIn(x, 'commander');
    cards = A.length ? LIB.filter(x => ok(x) && A.some(a => matchAim(x, a, st.tribe) >= 1)).sort((x, y) => x.r - y.r).slice(0, BEST_N).map(x => ({n: x.n})) : [];
  }
  return {does, cards, played, decks: data ? E.decks : 0, wait: !E || E.state === 'loading'};
}
// Its best strategies as the chips a player picks from (owner, 1 Jan: "Show the player the chips it will do best with for visual recognition"):
// the same picture and name everywhere, and "Best fit" on each of them among the choices. bestId: one name for a plan, its mechanic and its theme.
const bestId = a => { const k = /^plan:/.test(a) && PLAN_TWIN[a.slice(5)] ? PLAN_TWIN[a.slice(5)] : a; return packOf(k) || (isPackAim(k) ? 'pack:' + packId(k) : aimKey(k) || k); },
  bestAims = (c, partner) => { const L = cmdBest(c, partner).does.map(x => (x.a === 'tribal' ? x.a : packOf(bestId(x.a)) || x.a)); return L.filter((a, i) => L.findIndex(y => bestId(y) === bestId(a)) === i); };
function bestMark(c, partner) {
  const ids = c ? bestAims(c, partner).map(bestId) : [];
  if (ids.length) document.querySelectorAll('#modal :is(.fl-tile, .stratopt, .fl-chip)[data-v]').forEach(b => {
    if (!/^(?:arch-plan1|arch-strat|gp-main|gp-tog)$/.test(b.dataset.act) || !b.dataset.v || b.querySelector('.fl-bf') || !ids.includes(bestId(b.dataset.v))) return;
    b.classList.add('best');
    (b.querySelector('b') || b).insertAdjacentHTML(b.querySelector('b') ? 'beforebegin' : 'beforeend', '<em class="fl-bf">★ Best fit</em>');
  });
}
function flowBest(c, g) {
  const b = cmdBest(c, g.partner), nm = esc(c.n.split(',')[0]), lead = (g.mech || [])[0] || '', st = detectStrategy(c),
    chips = bestAims(c, g.partner).map(a => flowTile({act: 'arch-plan1', v: a, on: !!lead && bestId(a) === bestId(lead), cls: 'chip1', art: isPackAim(a) ? FLOW_ART[packId(a)] : flowFace(a, c, g.partner, st.tribe), label: flowShort(aimLabel(a, st.tribe))})).join('');
  return '<section class="fl-best" id="fl-best" aria-label="What ' + nm + ' does best"><h3 class="fl-h">What ' + nm + ' does best</h3>' +
    '<p>' + (b.does.length ? esc(flowAnd(b.does.slice(0, 2).map(x => x.does)).replace(/^./, x => x.toUpperCase())) + '.' : 'Play strong cards in its colors. Its text does not point to one plan.') + '</p>' +
    (chips ? '<div class="fl-grid" id="fl-bestfit" role="group" aria-label="Best strategies for ' + nm + '">' + chips + '</div>' : '') +
    (b.cards.length
      ? '<small>' + (b.played ? (b.decks >= BEST_FEW ? 'Most played in ' + b.decks.toLocaleString() + ' ' + nm + ' decks, besides cards every deck runs' : 'Played with ' + nm + ' in the few decks so far') : 'No play data for ' + nm + ' right now. Well-known cards that do the same:') + '</small><div class="fl-top5">' +
        b.cards.map(x => '<button class="cbt" data-act="card" data-n="' + esc(x.n) + '">' + flowArt(x.n) + '<b>' + esc(sumFront(x.n)) + '</b>' + (b.played ? '<small>' + Math.round(100 * x.inc) + '% of decks</small>' : '') + '</button>').join('') + '</div>'
      : b.wait ? '<small>Looking up its most played cards…</small><div class="fl-top5" aria-hidden="true">' + '<span class="cbt"><i class="fl-noart"></i><b>&nbsp;</b><small>&nbsp;</small></span>'.repeat(BEST_N) + '</div>' : '') + '</section>';
}
// ----- The steps -----
function flowPlan(c, g, M, tribe) {
  const lead = (g.mech || [])[0] || '',
    is = a => !!lead && (a === lead || (isPackAim(a) && isPackAim(lead) && packId(a) === packId(lead))),
    q = flowQuick(c, M),
    known = lead && (M.some(x => is(x[0])) || isPackAim(lead)),
    tile = x => (isPackAim(x[0]) ? planTile(packId(x[0]), is(x[0]), 'arch-plan1') : flowTile({act: 'arch-plan1', v: x[0], on: is(x[0]), art: c.n, label: x[1], note: sumRead(x[0], tribe).does.replace(/^./, y => y.toUpperCase()) + '.'}));
  return flowBest(c, g) + (q
    ? '<div class="fl-quick"><span><small>Quick start</small><b>' + flowSay({mech: [q]}, tribe) + '</b></span><button class="btn pri" data-act="fl-quick" data-v="' + esc(q) + '">Use this</button></div>'
    : '') +
    '<div class="fl-grid" id="strat-top" role="group" aria-label="Plan">' + flowTile({act: 'arch-plan1', v: '', on: !lead, art: c.n, label: 'Let the engine choose', note: 'The strongest plan for ' + c.n.split(',')[0] + archLeadNote(c) + '.'}) +
    (lead && !known ? tile([lead, aimLabel(lead, tribe)]) : '') + '</div>' +
    (M.length ? '<h3 class="fl-h">Popular with ' + esc(c.n.split(',')[0]) + '</h3><div class="fl-grid" id="strat-pop" role="group" aria-label="Popular strategies">' + M.map(tile).join('') + '</div>' : '') +
    flowPlans(is, 'arch-plan1');
}
// Every plan by group, with the search; note(id): a line in place of what the plan does
function flowPlans(is, act, note) {
  return '<h3 class="fl-h">All plans</h3>' + stratFindHtml('strat') + '<p class="note fl-else" hidden>Found under Mechanics. <button class="btn sm" data-act="fl-step" data-v="3">Go there</button></p>' +
    PACK_GROUPS.map(([id, label]) => {
      const L = Object.keys(PACKS).filter(k => PACKS[k].group === id), on = L.some(k => is('pack:' + k));
      return '<details class="stratgrp fl-grp" id="strat-p-' + id + '"><summary><b>' + esc(label) + '</b>' + (on ? ' <span class="chip gold">Picked</span>' : '') + '<small class="note">' + esc(L.map(k => flowShort(PACKS[k].label)).join(', ')) + '</small></summary><div class="fl-grid">' + L.map(k => planTile(k, is('pack:' + k), act, 'stratopt', note && note(k))).join('') + '</div></details>';
    }).join('');
}
const FLOW_Q = {enter: 'What should happen when creatures enter or die?', dies: 'What should happen when creatures die?', life: 'What should gaining life do for you?', land: 'What should playing lands do for you?', cast: 'What should casting spells do for you?', counter: 'What should your counters do for you?', attack: 'What should attacking do for you?', discard: 'What should happen when cards are discarded?', draw: 'What should happen when cards are drawn or discarded?', artifact: 'What should your artifacts do for you?', enchant: 'What should your enchantments do for you?'};
function flowPay(c, g) {
  const a = flowLead(g),
    win = '<div><h3 class="fl-h">How should it win?</h3></div><div class="fl-grid" id="fl-win" role="group" aria-label="How it wins">' +
      [['', 'Let the app decide']].concat(Object.keys(WINS).map(k => [k, WINS[k].label])).map(([k, l]) => flowTile({act: 'fl-win', v: k, on: (g.win || '') === k, art: WIN_ART[k] || c.n, label: l, cls: 'slim'})).join('') + '</div>';
  if (!a) return '<p class="note">' + ((g.mech || []).length ? 'This plan has no payoffs to choose.' : 'The engine picks the plan and what it does for you. Pick a main plan to choose yourself.') + '</p>' + ((g.mech || []).length ? win : '');
  const id = packId(a), o = packOpt(a), P = PAY_OF[id] ? payCards(c, g.partner, id) : null;
  return (id === 'tokens' ? flowAsk(a, 'tok', c, g.partner) : '') + (id === 'chaos' ? flowAsk(a, 'cha', c, g.partner) : '') +
    (P
      ? '<div><h3 class="fl-h">' + (id === 'reanimator' ? 'What should creatures do when they come back?' : FLOW_Q[PAY_OF[id]]) + '</h3><p class="note">Pick any you like. The deck holds a share of cards for each.</p></div><div class="fl-grid" id="fl-pay" role="group" aria-label="Payoffs">' +
        Object.keys(PAYS).filter(k => P[k].n || o.pay.includes(k)).sort((x, y) => (P[y].n >= 20) - (P[x].n >= 20)).map(k => flowTile({act: 'fl-pay', v: k, on: o.pay.includes(k), few: P[k].n < 20, art: P[k].top, label: PAYS[k].label, note: (P[k].n < 20 ? 'Only ' : '') + P[k].n + (P[k].n === 1 ? ' card' : ' cards')})).join('') + '</div>' +
        (o.pay.includes('tokens') && id !== 'tokens' ? flowAsk(a, 'tok', c, g.partner) : '') + (o.pay.includes('chaos') && id !== 'chaos' ? flowAsk(a, 'cha', c, g.partner) : '')
      : '<p class="note">' + esc(flowShort(PACKS[id].label)) + ' is its own reward, so there is no payoff to choose.</p>') +
    win;
}
// What goes well with a plan: the mechanics it leans on and the plans beside it in its players' decks
const FLOW_WITH = {reanimator: ['pack:annoy', 'pack:lifegain', 'pack:clones', 'pack:sacrifice', 'discard', 'treasure'], etb: ['pack:counters', 'pack:tokens', 'pack:clones', 'proliferate', 'triggers', 'manaramp'], sacrifice: ['pack:tokens', 'pack:reanimator', 'pack:lifegain', 'treasure', 'food', 'draw'], tokens: ['anthems', 'pack:sacrifice', 'pack:etb', 'treasure', 'extracombats', 'proliferate'], counters: ['proliferate', 'pack:etb', 'pack:tokens', 'unblocked', 'fight', 'draw']},
  FLOW_WITH0 = ['pack:tokens', 'pack:lifegain', 'manaramp', 'draw', 'treasure', 'extracombats'];
function flowMech(c, g, tribe) {
  const act = g.deck ? 'gp-tog' : 'arch-strat', M = g.mech || [], n = Math.max(1, g.aimMain || 1), lead = M[0] && isPackAim(M[0]) ? packId(M[0]) : '',
    cat = stratCatalog(g.deck ? null : c),
    count = g.deck ? x => gpCards(g.deck, x.k, tribe).length : null,
    has = a => M.some(x => x === a || aimKey(x) === aimKey(a) || (isPackAim(x) && isPackAim(a) && packId(x) === packId(a))) || !!planHas(M, a),
    // what the plan already does: named, not offered again
    inn = [...new Map(packCatalog().concat(stratCatalog(null)).flatMap(x => x.items).filter(x => !stratOn(M, x) && !M.includes(packOf(x.k)) && planHas(M, x.k)).map(x => [flowShort(x.label), x])).values()],
    row = (a, i) => {
      const lab = esc(flowShort(gpLabel(a, tribe))), tok = isPackAim(a) && packId(a) === 'tokens', cha = isPackAim(a) && packId(a) === 'chaos';
      return '<div class="fl-mech"><div class="row"><b>' + lab + '</b><span class="seg2 fl-role" role="group" aria-label="' + lab + '">' +
        [['main', 'Main', i < n], ['sup', 'Support', i >= n]].map(([v, l, on]) => '<button class="btn sm' + (on ? ' pri' : '') + '" data-act="fl-role" data-v="' + esc(i + '|' + v) + '" aria-pressed="' + on + '">' + l + '</button>').join('') + '</span>' +
        '<button class="ico" data-act="fl-up" data-v="' + i + '" title="Move up" aria-label="Move ' + lab + ' up">↑</button><button class="ico" data-act="' + act + '" data-v="' + esc(a) + '" aria-label="Remove ' + lab + '">×</button></div>' +
        (a === 'tribal' && g.deck ? gpTribeHtml(g) : '') + (tok ? flowAsk(a, 'tok', c, g.partner) : '') + (cha ? flowAsk(a, 'cha', c, g.partner) : '') + '</div>';
    },
    sug = (FLOW_WITH[lead] || FLOW_WITH0).filter(a => a !== 'pack:' + lead && !has(a) && (isPackAim(a) || isPick(a) || THEMES[a]));
  return '<div><h3 class="fl-h">Add mechanics</h3><p class="note">' + (lead ? esc(flowShort(PACKS[lead].label)) + ' already brings every kind of card it needs. Add more to make the deck yours.' : 'Add as many as you like.') + '</p></div>' +
    (M.length > 1 ? '<div class="fl-mechs" id="fl-extra">' + M.map((a, i) => (i ? row(a, i) : '')).join('') + '<small class="note">Main gets a full share of the deck. Support gets a smaller one.</small></div>' : '') +
    (g.deck && !has('tribal') ? '<div class="row"><button class="fl-chip" data-act="gp-tog" data-v="tribal">+ Creature type (tribal)</button></div>' : '') +
    (sug.length ? '<div class="row" id="fl-with" role="group" aria-label="Goes well with your plan">' + sug.map(a => '<button class="fl-chip" data-act="' + act + '" data-v="' + esc(a) + '">+ ' + esc(flowShort(aimLabel(a, tribe))) + '</button>').join('') + '</div>' : '') +
    (inn.length ? '<details class="note fl-in" id="fl-in"><summary>Already in your plan: ' + inn.length + (inn.length === 1 ? ' strategy' : ' strategies') + '</summary>' + inn.map(x => '<span data-s="' + esc([x.k].concat(stratTags(x.k), STRAT_ALSO[x.k] || []).join(' ').replace(/-/g, ' ')) + '">' + esc(flowShort(x.label)) + '</span>').join(', ') + '.</details>' : '') +
    '<input type="search" class="stratq" id="strat-q2" placeholder="Find a mechanic, such as proliferate" aria-label="Find a mechanic" autocomplete="off">' +
    stratMenuHtml('strat-w', act, [{id: 'all', label: 'Whole plans', items: packCatalog().flatMap(x => x.items)}], x => stratOn(M, x), null, count, M) +
    stratMenuHtml('strat', act, cat, x => stratOn(M, x), null, count, M);
}
// Small cards of the deck built ahead, its power and price: above the buttons on a phone, where the full preview is on the last step
function flowLive() {
  const r = aheadNow(), wait = !r || !GENP.fresh;
  if (GENP.off) return '<div id="fl-live" hidden></div>';
  return '<button id="fl-live" class="' + (wait ? 'wait' : '') + '" data-act="fl-step" data-v="4" aria-label="See the deck so far">' + (r ? r.keys.slice(0, 5).map(n => flowArt(n)).join('') : '<i class="fl-noart"></i>'.repeat(5)) +
    '<span>' + (wait ? 'Choosing cards…' : (r.power != null ? 'Power ' + Math.round(r.power) : '') + '<small>' + usdS(r.price) + '</small>') + '</span></button>';
}
function flowNav(g, tribe) {
  const step = flowAt(g), lead = (g.mech || [])[0], P = flowLead(g) ? packOpt(flowLead(g)).pay.length : 0,
    sub = [lead ? flowShort(gpLabel(lead, tribe)) : g.deck ? 'None' : 'Engine picks', P ? P + ' picked' : 'Any', (g.mech || []).length > 1 ? g.mech.length - 1 + ' added' : 'None', 'Review'];
  return '<nav class="fl-nav" aria-label="Steps"' + (g.deck ? ' style="grid-template-columns:repeat(3,minmax(0,1fr))"' : '') + '>' + FLOW_STEPS.slice(0, g.deck ? 3 : 4).map((l, i) => '<button data-act="fl-step" data-v="' + (i + 1) + '" class="' + (step === i + 1 ? 'on' : step > i + 1 ? 'done' : '') + '"' + (step === i + 1 ? ' aria-current="step"' : '') + '><b>' + l + '</b><small>' + esc(sub[i]) + '</small></button>').join('') + '</nav>';
}
// ----- The plan as a picture, above the choices on every step (owner, 1 Jan: "a visual representation of the current plan above the choices
// that stays no matter which tab your on and adjust as you select key words") -----
// One art card for each thing picked, in the order the deck follows them; a tap goes to the step it is chosen on. What is still open is a
// dashed card, so the picture fills in as the plan does.
function flowPic(c, g, tribe) {
  const M = g.mech || [], lead = flowLead(g), n = Math.max(1, g.aimMain || 1), o = lead ? packOpt(lead) : {pay: [], tok: []}, P = lead && o.pay.length ? payCards(c, g.partner, packId(lead)) : {},
    cell = (key, step, cls, kind, label, art) => '<button class="fl-pc ' + cls + '" data-k="' + esc(key) + '" data-act="fl-step" data-v="' + step + '" aria-label="' + esc(kind + ': ' + label) + '">' + (art ? flowArt(art) : '') + '<span><small>' + esc(kind) + '</small><b>' + esc(label) + '</b></span></button>',
    artOf = a => { if (isPackAim(a)) return FLOW_ART[packId(a)]; const p = packOf(a), x = g.deck && gpCards(g.deck, a, tribe)[0]; return p ? FLOW_ART[packId(p)] : x ? x.n : flowFace(a, c, g.partner, tribe); },
    tok = L => flowAnd(L.map(x => (x === 'copy' ? 'Copy' : x))) + ' tokens',
    mech = (a, i) => cell(isPackAim(a) ? 'pack:' + packId(a) : a, i ? 3 : 1, i < n ? 'main' : 'sup', i < n ? 'Main plan' : 'Support', isPackAim(a) && packId(a) === 'tokens' && packOpt(a).tok.length ? tok(packOpt(a).tok) : flowShort(gpLabel(a, tribe)), artOf(a)),
    pay = o.pay.map(k => cell('pay:' + k, 2, 'pay', 'Payoff', k === 'tokens' && o.tok.length ? tok(o.tok) : PAYS[k].label, P[k] && P[k].top)),
    open = (step, kind, label) => cell('open:' + kind, step, 'open', kind, label);
  return '<div class="fl-pic" id="fl-pic" role="group" aria-label="Your plan so far">' +
    (M.length ? mech(M[0], 0) : cell('none', 1, 'main', 'Main plan', g.deck ? 'None yet' : 'Engine picks', c.n)) +
    (pay.length ? pay.join('') : M.length && lead && !PAY_OF[packId(lead)] ? '' : open(2, 'Payoff', 'Any')) +
    (M.length > 1 ? M.slice(1).map((a, i) => mech(a, i + 1)).join('') : open(3, 'Mechanics', 'None')) +
    (g.win && WINS[g.win] ? cell('win:' + g.win, 2, 'win', 'Wins by', WINS[g.win].label, WIN_ART[g.win]) : open(2, 'Wins by', 'Any')) + '</div>';
}
// A well-known card of these colors that does mechanic a, for its art
const FACES = new Map();
function flowFace(a, c, partner, tribe) {
  const key = a + '|' + c.n + '|' + (partner || '') + '|' + (tribe || '') + '|' + LIB.length, p = partner && find(partner);
  if (!FACES.has(key)) {
    let best = null;
    LIB.forEach(x => { if (x.r && (!best || x.r < best.r) && !tags(x).land && legalIn(x, 'commander') && x.ci.every(z => c.ci.includes(z) || (p && p.ci.includes(z))) && matchAim(x, a, tribe || '') >= 1) best = x; });
    if (FACES.size > 200) FACES.clear();
    FACES.set(key, best ? best.n : c.n);
  }
  return FACES.get(key);
}
const flowTop = (c, g, tribe) => '<div class="fl-top">' + flowPic(c, g, tribe) + flowGoal(c, g) + flowNav(g, tribe) + '</div>' + (g.goalOpen ? flowGoalPick(c, g) : '');
// ----- The commander's goal (engine/cmdgoal.js; owner, 1 Jan 2027: "Goal reader needs built") -----
// One line under the picture of the plan: what the app read as worth doing again and again. It counts only once the player says yes;
// Change opens every goal the commander's text points at, the other kinds, and what the deck should keep away from. g.goal: as d.goal.
const flowGoalOf = (c, g) => (g.goal && g.goal.c === c.n ? g.goal : null),
  GOAL_MORE = ['enter', 'tap', 'attack', 'dies', 'arrive', 'cast.is', 'cast.creature', 'cast.artifact', 'cast.enchantment', 'land', 'mana', 'counters', 'life', 'draw', 'theydraw', 'discard', 'grave'];
function flowGoal(c, g) {
  if (!UP.cmdGoal) return '';
  const on = flowGoalOf(c, g), L = cgFinds(c), k = on ? on.k : L.length ? L[0].k : '',
    no = on && (on.no || []).length ? '<small> · no ' + esc(flowAnd(on.no.map(x => GOAL_NO[x].toLowerCase()))) + '</small>' : '',
    btn = (v, label, cls) => '<button class="btn sm' + (cls || '') + '" data-act="fl-goal" data-v="' + v + '">' + label + '</button>';
  return '<div class="fl-goal' + (on ? ' on' : '') + '" id="fl-goal"><span>' + (on ? '<b>Goal set:</b> ' + esc(cgSay(k, c)) + no : k ? '<b>Goal?</b> ' + esc(cgSay(k, c)) : '<b>Goal:</b> none found for ' + esc(c.n.split(',')[0])) + '</span>' +
    (on || !k ? '' : btn('yes', 'Yes', ' pri')) + btn('open', g.goalOpen ? 'Close' : k ? 'Change' : 'Pick') + '</div>';
}
function flowGoalPick(c, g) {
  const on = flowGoalOf(c, g), L = cgFinds(c).map(x => x.k), no = on ? on.no || [] : cgAvoid(c, L[0]),
    chip = k => '<button class="fl-chip' + (on && on.k === k ? ' on' : '') + '" data-act="fl-goal" data-v="k:' + esc(k) + '" aria-pressed="' + !!(on && on.k === k) + '">' + esc(cgSay(k, c)) + '</button>',
    row = (h, ks) => (ks.length ? '<h3 class="fl-h">' + h + '</h3><div class="fl-goals">' + ks.map(chip).join('') + '</div>' : '');
  return '<section class="fl-goalp" id="fl-goalp" aria-label="Goal"><p class="note">Upgrades, cuts and Health follow the goal you set. Cards that work against it are not suggested.</p>' +
    row('What its text points at', L) +
    (on && on.k !== 'none' ? '<h3 class="fl-h">Keep away from</h3><div class="fl-goals">' + Object.keys(GOAL_NO).map(x => '<button class="fl-chip' + (no.includes(x) ? ' on' : '') + '" data-act="fl-goal" data-v="no:' + x + '" aria-pressed="' + no.includes(x) + '">' + GOAL_NO[x] + '</button>').join('') + '</div>' : '') +
    row('Other goals', GOAL_MORE.filter(k => !L.includes(k)).concat('none')) + '</section>';
}
function flowGoalAct(g, v) {
  const c = find(g.deck ? g.deck.commander : g.cmd), on = c && flowGoalOf(c, g), set = k => (g.goal = {c: c.n, k, no: k === 'none' ? [] : cgAvoid(c, k)});
  if (!c) return;
  if (v === 'open') g.goalOpen = !g.goalOpen;
  else if (v === 'yes') cgFinds(c).length && set(cgFinds(c)[0].k);
  else if (/^k:/.test(v)) set(v.slice(2));
  else if (on && /^no:/.test(v)) g.goal = Object.assign({}, on, {no: (on.no || []).includes(v.slice(3)) ? on.no.filter(x => x !== v.slice(3)) : (on.no || []).concat(v.slice(3))});
}
// Picks a plan covers are set aside (planFold), and said
function flowFold(g, quiet) {
  const L = planFold(g);
  if (L.length && !quiet && !$('#modal').hidden) toast(L.map(a => flowShort(gpLabel(a, g.tribe)) + ' is now part of ' + flowShort(gpLabel(planHas(g.mech, a), g.tribe))).join('. ') + '.');
  return L;
}
// The window was drawn again: the picture stays where it was scrolled to, and moves to the card that is new
function flowPicSettle(c, partner) {
  bestMark(c, partner);
  const box = $('#fl-pic');
  if (!box) return;
  const was = flowPicSettle.v, L = [...box.children], keys = L.map(x => x.dataset.k), fresh = was && was.keys.length ? L.filter(x => !was.keys.includes(x.dataset.k) && !x.classList.contains('open')) : [];
  box.scrollLeft = was ? was.x : 0;
  if (fresh.length && fresh.length < L.length) {
    fresh.forEach(x => x.classList.add('new'));
    const x = fresh[fresh.length - 1];
    box.scrollLeft = Math.max(0, x.offsetLeft - box.offsetLeft - (box.clientWidth - x.offsetWidth) / 2);
  }
  const keep = () => (flowPicSettle.v = {keys, x: box.scrollLeft});
  keep();
  box.addEventListener('scroll', keep, {passive: true});
}
const flowAt = g => Math.min(g.deck ? 3 : 4, Math.max(1, g.step || 1)),
  flowPane = (g, i, h) => '<section class="fl-step" data-step="' + i + '" aria-label="' + FLOW_STEPS[i - 1] + '"' + (flowAt(g) === i ? '' : ' hidden') + '>' + h + '</section>';
function flowSteps(c, g, M, tribe, k, settings) {
  const step = flowAt(g), pane = (i, h) => flowPane(g, i, h), say = flowSay(g, tribe);
  return flowTop(c, g, tribe) +
    '<div class="fl-body"><div class="fl-main stratall" id="strat-all">' + pane(1, flowPlan(c, g, M, tribe)) + pane(2, step === 2 ? flowPay(c, g) : '') + pane(3, flowMech(c, g, tribe)) + pane(4, settings) + '</div>' +
    '<aside class="fl-side' + (step === 4 ? ' show' : '') + '" aria-label="Your deck">' + '<h3 class="fl-h">Your deck</h3>' + (say ? '<p class="fl-say">' + say + '</p>' : '') + planSumHtml(c, detectStrategy(c)) + flowFit(c, g, k) + '</aside></div>';
}
function flowFoot(g, can) {
  const step = flowAt(g);
  return '<div class="fl-foot">' + flowLive() + '<div class="row">' + (step > 1 ? '<button class="btn" data-act="fl-step" data-v="' + (step - 1) + '">Back</button>' : '') +
    '<button class="btn' + (step === 4 ? ' pri' : '') + '" data-act="gen-go"' + (can ? '' : ' disabled') + '>' + (step === 4 ? 'Generate this deck' : 'Build now') + '</button>' +
    (step < 4 ? '<button class="btn pri" data-act="fl-step" data-v="' + (step + 1) + '">Next</button>' : '') + '</div></div>';
}
// The main plan is replaced, what was added beside it stays; tapped again it is let go
function flowMain(aims, v) {
  if (!v) return [];
  const same = a => a === v || (isPackAim(a) && isPackAim(v) && packId(a) === packId(v));
  if (aims.length && same(aims[0])) return aims.slice(1);
  // one that was added beside the main plan changes places with it, so nothing picked is lost
  const j = aims.findIndex(same);
  if (j > 0) return [aims[j]].concat(aims.filter((a, i) => i !== j));
  return [v].concat(aims.slice(1).filter(a => !same(a)));
}
function flowAct(act, v) {
  if (!/^fl-/.test(act)) return false;
  const deck = !!$('#gameplan') && !$('#modal').hidden && !!gpDeck(), g = deck ? S.gp : S.gen, q = $('#strat-q') ? $('#strat-q').value : '';
  g.mech = g.mech || [];
  const top = act === 'fl-step' || act === 'fl-quick';
  genPrefetchSoon.same = act === 'fl-step' || act === 'fl-find' || (act === 'fl-goal' && v === 'open');
  if (act === 'fl-step') (g.step = +v || 1), (g.goalOpen = false);
  else if (act === 'fl-goal') flowGoalAct(deck ? Object.assign(g, {deck: gpDeck()}) : g, String(v)), deck && delete g.deck;
  else if (act === 'fl-find') g.find = !g.find;
  else if (act === 'fl-quick') (g.mech = flowMain([''].concat(g.mech.slice(1)), v)), (g.best = false), (g.step = 2);
  else if (act === 'fl-pay') {
    const a = flowLead(g), o = packOpt(a);
    if (a) g.mech[g.mech.indexOf(a)] = packAim(packId(a), Object.assign({}, o, {pay: o.pay.includes(v) ? o.pay.filter(x => x !== v) : o.pay.concat(v)}));
  } else if (act === 'fl-opt') {
    const [a, kind, k] = String(v).split('|'), i = g.mech.indexOf(a), o = i >= 0 && packOpt(a);
    if (o) g.mech[i] = packAim(packId(a), Object.assign({}, o, {[kind]: o[kind].includes(k) ? o[kind].filter(x => x !== k) : o[kind].concat(k)}));
  } else if (act === 'fl-win') g.win = v;
  else if (act === 'fl-role') {
    // the main plans are the first ones of the list: a plan made main moves up beside them, one made support moves just behind
    const [i, to] = String(v).split('|'), n = Math.min(g.mech.length, Math.max(1, g.aimMain || 1)), x = g.mech[+i];
    if (to === 'main' && +i >= n) g.mech.splice(+i, 1), g.mech.splice(n, 0, x), (g.aimMain = n + 1);
    else if (to === 'sup' && +i && +i < n) g.mech.splice(+i, 1), g.mech.splice(n - 1, 0, x), (g.aimMain = n - 1);
  } else if (act === 'fl-up' && +v > 0) {
    const to = +v - 1;
    g.mech.splice(to, 0, g.mech.splice(+v, 1)[0]);
  }
  deck ? openGamePlan() : openGenerate();
  // a word typed under Main plan that names a mechanic goes along to Mechanics
  if (act === 'fl-step' && +v === 3 && q && $('#strat-q2')) ($('#strat-q2').value = q), stratFind($('#strat-q2'));
  if (act === 'fl-find' && g.find) $('#gen-q').focus();
  if (top) { const b = $('#modal .mbody') || $('#modal .panel'); if (b) b.scrollTop = 0; }
  return true;
}
