// ===== The Health tab (owner, 28 Dec: "Once a deck is built it needs a health tab. Move all deck health items to this tab and
// guide the player through fixing the deck like a help section") =====
// One problem at a time, the most urgent first: what is wrong, why it matters, the fix (cheapest first), other ways around it.
// Every check is listed beside it (below it on a phone). The checks are engine/mana.js deckHealth; the fixes are the ones the old
// Health pop-up and the Upgrades tab showed (ui/upgrades.js popFixRows, fixPlansBlock, openHealthGuide; ui/deck.js openSlotsHtml,
// planShiftHtml). S.hs = {id, k: the check on screen, i: its place among the problems, done: the check just fixed (by the deck doneAt)}.
const HP_NAME = {Rules: 'Deck rules', Slots: 'Open slots', Draw: 'Card draw', Wipes: 'Board wipes', Mana: 'Colors', Curve: 'Mana curve', 'Win routes': 'Ways to win', 'Main plan': 'Main plan cards', Commander: 'Commander’s needs', Plan: 'Game plan', Cards: 'Card use'};
const hpEdh = () => (cur() || {}).format === 'commander',
  hpName = k => (k === 'Lands' && hpEdh() ? 'Lands and ramp' : HP_NAME[k] || k); // one check: the deck's mana (engine/mana.js manaRead)
const HP_WHY = {
  Rules: 'Other players can refuse a deck that breaks the rules.',
  Slots: 'A Commander deck is exactly 100 cards, and a short deck reads as short on everything else too.',
  Lands: FIX_WHY.landsUp,
  Mana: FIX_WHY.mana,
  Ramp: FIX_WHY.ramp,
  Draw: FIX_WHY.draw,
  Removal: FIX_WHY.removal,
  Wipes: FIX_WHY.wipe,
  Curve: FIX_WHY.curve,
  'Win routes': FIX_WHY.wins,
  'Main plan': FIX_WHY.plan,
  Commander: 'Your commander does little without enough of the cards it works with.',
  Creatures: 'They attack, block, and set off many of your other cards. How many you need depends on your plan, so there is no set number to reach.',
  Interaction: 'They stop others from undoing your plan. There is no set number to reach.',
  Cards: 'A card that sits in your hand, or stops your own cards, is a card fewer in every game.',
  Plan: 'Upgrades follow the plan the deck is set to.'
};
// Four levels (owner, 28 Dec: "Not everything below perfect should be poor health. There should be different health statuses like
// bad, okay, good, great"): great = at its target; good = a little under it, fine as it is; okay = short enough to notice in play;
// bad = the deck doesn't work until it is fixed. Too many counts as off target as well (28 Dec: "not be a one way judge"), read by deckHealth. The deck is as healthy as its weakest check. Only okay and bad are problems, with a
// step in the guide ("Upgrades are to make it better from where it is even when in good health"). Power already counts all of these.
const HP_LV = {great: 'Great', good: 'Good', okay: 'Okay', bad: 'Bad'};
const HP_SAY = {great: 'Every check is on target.', good: 'It plays well. Upgrades can still make it better.', okay: 'It plays, with weak spots worth fixing.', bad: 'Fix this first, so the deck works.'};
const hpProb = x => !x.off && (x.lv === 'okay' || x.lv === 'bad');
function hpLevel(x, d, A, e) {
  if (x.lv && !x.off) return x.lv; // deckHealth says it itself: lands and ramp, and a job with too many
  if (x.s === 'good') return 'great';
  if (x.s !== 'warn') return x.s === 'bad' ? 'bad' : null; // still being checked, or for reading only
  const T = A.T,
    near = (have, want) => want - have <= Math.max(1, want * 0.15), // one short, or within 15% (12 of 14 ramp)
    j = {Ramp: 'ramp', Draw: 'draw', Removal: 'removal', Wipes: 'wipe'}[x.k],
    ok = c => (c ? 'good' : 'okay');
  if (j) return ok(near(A.roles[j] || 0, T[j]));
  if (x.k === 'Main plan') return ok(near(x.pc.have, x.pc.want));
  if (x.k === 'Lands') return ok(A.lands > T.lands ? A.lands - T.lands <= 3 : T.lands - A.lands <= 1);
  if (x.k === 'Mana') return ok(!!(e && e.sim) && e.sim.colourStuck <= 0.138); // within 15% of deckHealth's 12%
  if (x.k === 'Curve') return ok(A.avg <= (((A.ctx && A.ctx.cmd && A.ctx.cmd.cmc) || 0) >= 7 ? 4.7 : 3.5)); // deckHealth's lines are 3.3 and 3.7, 1.2 higher for a big commander
  if (x.k === 'Win routes') return ok(e && e.finishers.length >= 3);
  if (x.k === 'Commander') return ok(e && e.needs.every(n => n.have >= n.min * 0.8));
  return 'okay';
}
// the deck can be checked: it has cards, and is not a build plan still waiting to be installed
const healthOn = d => !!(d && d.cards.length && !(d.plan && d.plan.length));
const hpFull = (d, A) => d.format === 'commander' && A.size >= 90 && !!A.ctx.cmd && DBINFO.complete;
// the evaluation the page already has for these cards; never works one out (for the number on the tab)
function evalPeek(d) {
  const o = EVC.get(d.id);
  return o && o.v && o.base.endsWith('#' + d.cards.map(e => e.n + '×' + e.q).sort().join('|')) ? o.v : null;
}
// every check: {k, s: good | warn | bad | wait | info, t}, and what still needs fixing, in the order the guide takes it
function healthRead(d, A, peek) {
  const full = hpFull(d, A),
    e = full ? (peek ? evalPeek(d) : evalFor(d, true)) : null,
    ign = new Set(d.ignoreH || []),
    V = validateDeck(d).filter(x => x.key !== 'wrong_deck_size'),
    open = Math.max(0, A.T.size - A.size),
    over = d.format === 'commander' ? Math.max(0, A.size - A.T.size) : 0, // too many cards
    nR = V.length + (over ? 1 : 0),
    I = [{k: 'Rules', s: nR ? 'bad' : 'good', t: nR ? nR + ' problem' + (nR === 1 ? '' : 's') : 'legal'}];
  if (A.T.size) I.push({k: 'Slots', s: open ? 'bad' : 'good', t: open ? open + ' to fill' : 'none'});
  const H = deckHealth(d, A, e).filter(x => x.k !== 'Legal'),
    at = k => H.find(x => x.k === k);
  // for reading only, no target (owner, 2 Jan: "we are not counting creatures in decks. Maybe the most vital component in magic")
  if (!peek) I.push({k: 'Creatures', s: 'info', t: String(A.creatures)});
  ['Main plan', 'Lands', 'Mana', 'Ramp', 'Draw', 'Removal', 'Wipes', 'Curve', 'Win routes', 'Commander'].forEach(k => {
    if (at(k)) I.push(at(k));
    else if (full && !e && (k === 'Mana' || k === 'Win routes')) I.push({k, s: 'wait', t: 'checking…'});
  });
  if (e) I.push(useRow(d)); // cards that don't get used or fight the plan (ui/carduse.js)
  else if (full) I.push({k: 'Cards', s: 'wait', t: 'checking…'});
  if (!peek && d.format === 'commander') {
    const J = shownJobs(d); // for reading only: no target
    I.push({k: 'Interaction', s: 'info', t: J.counter + J.protect + (J.counter + J.protect === 1 ? ' card' : ' cards'), j: J});
  }
  const P = d.format === 'commander' && !peek ? planShift(d) : null;
  if (P) I.push({k: 'Plan', s: P.fade.length ? 'warn' : 'info', t: P.fade.length ? 'fading' : 'changing'});
  I.forEach(x => (x.off = ign.has(x.k) || ((x.k === 'Rules' || x.k === 'Slots') && ign.has('Legal'))));
  I.forEach(x => (x.lv = x.k === 'Plan' ? null : hpLevel(x, d, A, e))); // the game plan is a choice, not a level: only a step
  const need = I.filter(hpProb),
    on = I.filter(x => !x.off && x.lv),
    lv = ['bad', 'okay', 'good'].find(l => on.some(x => x.lv === l)) || 'great',
    first = x => (x.k === 'Rules' ? 0 : x.k === 'Slots' ? 1 : x.k === 'Plan' ? 4 : x.lv === 'bad' ? 2 : 3),
    steps = need.concat(I.filter(x => !x.off && x.k === 'Plan')).map((x, i) => ({x, i})).sort((a, b) => first(a.x) - first(b.x) || a.i - b.i).map(o => o.x);
  return {e, full, I, need, lv, steps, open, over, V, P, wait: I.some(x => x.s === 'wait')};
}
// the tab's label: the deck's level
function healthTabLabel(d, A) {
  let R = null;
  try {
    R = healthRead(d, A, true);
  } catch (err) {}
  if (!R) return 'Health';
  const n = R.need.length;
  if (R.wait && !n) return 'Health'; // mana and ways to win are still being checked
  return 'Health <em class="hb ' + R.lv + '" title="' + (n ? n + ' problem' + (n === 1 ? '' : 's') + ' to fix' : HP_SAY[R.lv]) + '">' + HP_LV[R.lv] + '</em>';
}
// Too much mana is said on the deck's own page, on every tab but Health, so a new deck shows it without a look at Health (owner, 28 Dec:
// "I don't want new decks mana capped. Just clearly warned"). Read as Health reads it: from the level that asks for a fix
function manaWarnHtml(d, A) {
  if (!d || d.format !== 'commander' || S.tab === 'health' || !healthOn(d) || !hpFull(d, A) || (d.ignoreH || []).includes('Lands')) return '';
  const m = manaRead(A);
  if (m.side !== 'over' || (m.lv !== 'okay' && m.lv !== 'bad')) return '';
  return (
    '<div class="tip" id="mana-over" role="alert"><span><b>Too much mana: ' + m.off + ' cards over.</b> This deck runs ' + A.lands + ' lands and ' + (A.roles.ramp || 0) + ' ramp cards, ' + m.have + ' together. It wants about ' + m.want + '.</span>' +
    '<span class="row"><button class="btn pri sm" data-act="health-go" data-v="Lands">Trim it</button><button class="btn sm" data-act="h-ignore" data-v="Lands" title="Leave this deck’s mana as it is">Ignore</button></span></div>'
  );
}
function goHealth(k) {
  const d = cur();
  if (!d) return;
  S.hs = {id: d.id, k: (k === 'Ramp' && d.format === 'commander' ? 'Lands' : k) || null, i: 0};
  S.tab = healthOn(d) ? 'health' : 'list';
  S.deckPop = S.fixKeys = null;
  $('#modal').hidden = true;
  render();
  const sc = $('#healthscroll');
  if (sc) sc.scrollTop = 0;
  // held upright the whole page scrolls: the step starts at the top of the screen
  const st = $('#healthscroll .hpstep'),
    y = st ? st.getBoundingClientRect().top : 0;
  if (st && (y < 0 || y > innerHeight * 0.6)) st.scrollIntoView({block: 'start'});
}
// which check is on screen: the one picked, else the next problem; a problem that was just fixed hands over to the one after it
function healthAt(d, R) {
  if (!S.hs || S.hs.id !== d.id) S.hs = {id: d.id, k: null, i: 0};
  const h = S.hs,
    x = h.k && R.I.find(o => o.k === h.k);
  if (h.k && (!x || (h.prob && !R.steps.includes(x) && x.s !== 'wait'))) {
    if ((!x && h.k === 'Plan') || (x && !x.off)) (h.done = h.k), (h.doneAt = popSig(d));
    h.k = null;
  }
  const at = h.k ? R.I.find(o => o.k === h.k) : R.steps[Math.min(h.i || 0, R.steps.length - 1)] || null;
  if (at) {
    h.k = at.k;
    const i = R.steps.indexOf(at);
    if (i >= 0) h.i = i;
    if (at.s !== 'wait') h.prob = i >= 0;
  }
  return at;
}
const hpNum = (n, one, many) => n + ' ' + (n === 1 ? one : many);
function hpTitle(d, A, x, R) {
  const T = A.T,
    j = {Ramp: ['ramp', 'ramp card', 'ramp cards', 'spare ramp cards'], Draw: ['draw', 'card that draws', 'cards that draw', 'spare cards that draw'], Removal: ['removal', 'removal card', 'removal cards', 'spare removal cards'], Wipes: ['wipe', 'board wipe', 'board wipes', 'spare board wipes']}[x.k];
  if (x.k !== 'Plan' && !hpProb(x)) return hpName(x.k);
  if (x.k === 'Cards') return useTitle(x);
  if (x.side === 'over') return x.k === 'Lands' ? 'Swap out ' + hpNum(x.n, x.fix === 'Ramp' ? 'ramp card' : 'extra land', x.fix === 'Ramp' ? 'ramp cards' : 'extra lands') : 'Trade ' + hpNum(x.n, 'spare ' + j[1], j[3]);
  if (j) return 'Add ' + hpNum(Math.max(1, T[j[0]] - (A.roles[j[0]] || 0)), j[1], j[2]);
  if (x.k === 'Lands') return 'Add ' + (x.fix === 'Ramp' ? hpNum(x.n, 'ramp card', 'ramp cards') : hpNum(x.n || Math.max(1, T.lands - A.lands), 'land', 'lands'));
  return {
    Rules: 'Make the deck legal',
    Slots: 'Fill ' + hpNum(R.open, 'open slot', 'open slots'),
    Mana: 'Get your colors more often',
    Curve: 'Lower the mana curve',
    'Win routes': 'Add ways to win',
    'Main plan': x.pc && 'Add ' + hpNum(Math.max(1, x.pc.want - x.pc.have), x.pc.one, x.pc.many),
    Commander: 'Give your commander what it needs',
    Plan: R.P && R.P.em ? 'Pick your game plan' : 'Keep your game plan'
  }[x.k];
}
// how far from the target, in words
const hpOff = (have, want) => (have === want ? ', so it is on target' : ', so it is ' + Math.abs(have - want) + (have > want ? ' over' : ' short'));
// The same as a picture: the target in the middle of the line, the deck's own count left of it (short) or right of it (over)
function hpGauge(x) {
  if (x.have == null || !x.want || x.off) return '';
  const p = Math.max(0, Math.min(1, x.have / (2 * x.want)));
  return '<div class="hpga" role="img" aria-label="' + x.have + ', target about ' + x.want + '"><i></i><b style="left:' + (p * 100).toFixed(1) + '%"></b><span>too few</span><span>target ' + x.want + '</span><span>too many</span></div>';
}
// a card that is no creature but makes creature tokens for you (Pongify gives its token to someone else)
const hpTokens = c => !!c && mainType(c) !== 'Creature' && effectsOf(c).effects.some(x => x.kind === 'token' && x.creature && x.mine);
function hpWhat(d, A, x, R) {
  const T = A.T,
    j = {Ramp: ['ramp', 'ramp cards'], Draw: ['draw', 'cards that draw'], Removal: ['removal', 'removal cards'], Wipes: ['wipe', 'board wipes']}[x.k];
  if (x.s === 'wait') return 'Playing practice games to check this…';
  if (x.k === 'Cards') return useWhat(x);
  if (j) {
    const have = A.roles[j[0]] || 0,
      want = T[j[0]],
      onPlan = have - want - (x.n || 0);
    return (
      'You have ' + have + ' ' + j[1] + '. This deck wants about ' + want + hpOff(have, want) + '.' +
      (have > want && x.side !== 'over' ? ' That is close enough, or the extras serve your plan.' : x.side === 'over' && onPlan > 0 ? ' ' + onPlan + ' of the extras also serve' + (onPlan === 1 ? 's' : '') + ' your plan, so ' + x.n + ' can go.' : '')
    );
  }
  if (x.k === 'Lands')
    return (
      (x.want != null && d.format === 'commander'
        ? 'You have ' + A.lands + ' lands and ' + (A.roles.ramp || 0) + ' ramp cards, ' + x.have + ' mana cards together. This deck wants about ' + x.want + ' (' + T.lands + ' lands, ' + T.ramp + ' ramp)' + hpOff(x.have, x.want) + '.'
        : 'You have ' + A.lands + ' lands. This deck wants ' + T.lands + hpOff(A.lands, T.lands) + '.') +
      // the practice games' own count, so it never reads as a second opinion on the target (Build stats shows it too)
      (x.s === 'good' && R.e && R.e.sim && R.e.sim.screwT5 >= 0.08 ? ' It still draws too few by turn 5 in ' + Math.round(R.e.sim.screwT5 * 100) + '% of practice games. That is the luck of the draw.' : '')
    );
  if (x.k === 'Curve') return 'Your spells cost ' + A.avg.toFixed(2) + ' mana on average. ' + (x.s === 'good' ? 'That plays smoothly.' : 'Under 3.3 plays smoothly.');
  if (x.k === 'Rules') return x.s === 'good' ? 'Every card is allowed in this deck.' : 'These have to change before the deck can be played.';
  if (x.k === 'Slots') return R.open ? 'The deck has ' + A.size + ' of ' + T.size + ' cards.' : 'The deck has all ' + T.size + ' of its cards.';
  if (x.k === 'Mana') return x.s === 'good' ? 'In practice games the deck has the colors it needs.' : manaWhy(d);
  if (x.k === 'Commander') {
    const U = R.e ? R.e.needs : [];
    return U.map(n => n.label[0].toUpperCase() + n.label.slice(1) + ': ' + (n.share ? Math.round(n.have * 100) + '% of the deck' : n.have) + (n.have >= n.min ? ', enough' : ', wants ' + (n.share ? Math.round(n.min * 100) + '%' : n.min))).join('. ') + '.';
  }
  if (x.k === 'Creatures') {
    const cmd = [A.ctx.cmd, A.ctx.par].filter(c => c && /\bCreature\b/.test(frontType(c))).length,
      tok = d.cards.reduce((n, e) => n + (hpTokens(find(e.n)) ? e.q : 0), 0);
    return 'You have ' + hpNum(A.creatures, 'creature', 'creatures') + (cmd ? ', plus your ' + (cmd > 1 ? 'two commanders' : 'commander') : '') + '.' + (tok ? ' ' + hpNum(tok, 'other card makes', 'other cards make') + ' creature tokens.' : '');
  }
  if (x.k === 'Interaction') return 'You have ' + hpNum(x.j.counter, 'counterspell', 'counterspells') + ' and ' + hpNum(x.j.protect, 'card', 'cards') + ' that protect what you have.';
  if (x.k === 'Main plan') return 'Your main plan is ' + aimLabel(x.pc.a, d.tribe) + '. You have ' + hpNum(x.pc.have, x.pc.one, x.pc.many) + ', and this deck wants ' + x.pc.want + ' or more. Cards that only help the plan are not counted here.';
  if (x.k === 'Win routes') return 'The deck has ' + x.t.replace(' · ', ' and ') + '.' + (x.s === 'good' ? '' : ' Four finishers, or one combo, is enough.');
  return '';
}
// ----- the fixes -----
// A commander's unmet needs: swaps that add a card it works with for the weakest card that isn't one
function needFix(d) {
  const e = evalFor(d, true),
    U = e ? e.needs.filter(x => x.have < x.min) : [];
  if (!U.length) return null;
  const is = c => U.some(u => (u.key.startsWith('tribe:') ? hasCType(c, u.key.slice(6)) : NEEDS[u.key] && (NEEDS[u.key].count(c) || 0) > 0));
  return {U, is};
}
function needSwaps(d) {
  const P = fixPool(d, 'need').slice(0, 40),
    cuts = fixCuts(d, 'need').slice(0, 3),
    own = ownSet(),
    // the strongest few, and the strongest few that cost little or nothing
    L = [...new Set(P.slice(0, 6).concat(P.filter(x => own.has(x.c._n) || (x.c.p != null && x.c.p < 2)).slice(0, 4)))];
  if (!cuts.length) return [];
  return L.map((x, i) => {
    const cut = cuts[i % cuts.length];
    return {cut, add: x.c.n, q: 1, dScore: powGain(d, cut, x.c.n, 1), str: true};
  })
    .filter(p => p.dScore == null || p.dScore >= 0)
    .sort((a, b) => (b.dScore || 0) - (a.dScore || 0))
    .slice(0, 5);
}
// A fix shouldn't start another problem (a card for the curve that leaves the deck a land over): the swaps that make a check
// fail that passes now are left out while there are others. The practice-game checks (colors, ways to win) are not run again here.
function fixQuiet(d, L) {
  const fails = u => new Set(deckHealth(u, analyze(u), null).filter(x => x.s === 'warn' || x.s === 'bad').map(x => x.k)),
    was = fails(d);
  const ok = L.filter(p => {
    const u = deckCopy(d);
    delete u.plan;
    cutCard(u, p.cut, p.q || 1);
    addCard(u, p.add, p.q || 1);
    return [...fails(u)].every(k => was.has(k));
  });
  return ok.length ? ok : L;
}
// what the page already knows of a check's fixes (worked out by popFixFill once the tab is on screen, kept until the deck changes)
function hswInner(d, k) {
  const g = POPFIX.sig === popSig(d) && POPFIX.G.get(k);
  return g && g.now !== undefined ? popFixRows(d, k, g) : '<p class="note think" role="status" style="margin:0">Finding the cheapest fix…</p>';
}
function hpRulesHtml(d, R) {
  const cardless = new Set(['commander_missing', 'commander_ineligible', 'commander_pair_invalid']);
  let h = R.V.map(x => {
    const inDeck = x.card && !cardless.has(x.key) && entryOf(d, x.card);
    return (
      '<div class="hopt"><span class="hsx">' +
      (x.card ? '<button class="lnk" data-act="card" data-n="' + esc(x.card) + '"><b>' + esc(x.card) + '</b></button> ' : '') +
      esc(x.card ? validMsg(x).replace(x.card + ': ', '') : validMsg(x)) + '</span><span class="row">' +
      (inDeck
        ? (find(x.card) && x.key !== 'singleton_conflict' ? '<button class="btn pri sm" data-act="no-have" data-n="' + esc(x.card) + '">Replace</button>' : '') +
          '<button class="btn sm" data-act="health-out" data-v="' + (x.key === 'singleton_conflict' && !/also/.test(x.note) ? 'extra' : 'all') + '" data-n="' + esc(x.card) + '">Take out</button>'
        : cardless.has(x.key) || !x.card || x.card === d.commander
          ? '<button class="btn pri sm" data-act="cmd-find">Find a commander</button>'
          : '') +
      '</span></div>'
    );
  }).join('');
  // the cards above leave first; only what is still over after them needs a cut
  const gone = R.V.reduce((k, x) => k + (x.card && !cardless.has(x.key) && entryOf(d, x.card) ? (x.key === 'singleton_conflict' ? 1 : entryOf(d, x.card).q) : 0), 0),
    over = Math.max(0, R.over - gone);
  if (over) {
    let L = [];
    try {
      L = pullList(d, over).cuts;
    } catch (err) {}
    h +=
      '<p class="note" style="margin:0"><b>' + hpNum(over, 'card', 'cards') + ' too many.</b> The deck can best spare ' + (L.length === 1 ? 'this one' : 'these') + ':</p>' +
      L.map(x => '<div class="hopt"><span class="hsx"><button class="lnk" data-act="card" data-n="' + esc(x.n) + '"><b>' + esc(x.n) + '</b></button></span><button class="btn sm" data-act="health-out" data-v="one" data-n="' + esc(x.n) + '">Take out</button></div>').join('');
  }
  return h;
}
function hpFixHtml(d, A, x, R) {
  if (x.k === 'Rules') return hpRulesHtml(d, R);
  if (x.k === 'Slots')
    return (
      (d.format === 'commander' ? openSlotsHtml(d, A) : '<div class="row"><button class="btn pri sm" data-act="tab" data-v="find">Find cards</button></div>') +
      (R.open > 1 && isAimed(d) ? '<div class="row"><button class="btn sm" data-act="fill" title="Add a card to every open slot, chosen from the deck’s build settings">Fill all ' + R.open + ' from my build</button></div>' : '')
    );
  if (x.k === 'Plan') return planShiftHtml(d);
  if (x.k === 'Cards') return '<div class="huses">' + useRowsHtml(d, x) + '</div>';
  if (!FIX_OF[x.k] && x.k !== 'Commander') return '';
  const over = x.side === 'over',
    fk = x.fix || x.k, // lands and ramp are one check; its fix is whichever of the two is further off
    mp = x.k === 'Mana' ? manaPlan(d) : null;
  return (
    (R.open
      ? '<div class="row hpfirst"><span class="note" style="flex:1 1 160px;margin:0">Fill the open slots first. That may fix this too.</span><button class="btn pri sm" data-act="health-go" data-v="Slots">Open slots</button></div>'
      : '') +
    (mp && mp.changes.length
      ? '<div class="hopt best"><span class="hl">Free</span><span class="hsx">Rebalance your basic lands: ' + esc(planText(mp)) + '</span><button class="btn pri sm" data-act="mana-apply">Do it</button></div>'
      : '') +
    '<div class="hsw" data-k="' + esc(fk) + '">' + hswInner(d, fk) + '</div>' +
    '<div class="row hpmore">' +
    (FIX_OF[x.k] ? '<button class="btn sm" data-act="h-fix" data-v="' + esc(fk) + '" title="More swaps, and several at once">Fix several at once</button>' : '') +
    ((x.k === 'Lands' || x.k === 'Mana') && d.format === 'commander' && find(d.commander) ? '<button class="btn sm" data-act="lands-open">Lands helper</button>' : '') +
    '</div>'
  );
}
// The deck's own cards behind a check, whatever its level (owner, 28 Dec: "we should show cards that apply to that category on its page.
// So if I'm looking at ramp I see my ramp cards"). Counted the way the check counts them, so the numbers agree:
// [{k, t: what they are, n, L: [{c, q}]}]
function hpHave(d, A, x, R) {
  const E = d.cards.map(e => ({c: find(e.n), q: e.q})).filter(y => y.c),
    grp = (k, t, is) => {
      const L = E.filter(y => is(y.c)).sort((a, b) => isBasic(a.c.n) - isBasic(b.c.n) || (a.c.cmc || 0) - (b.c.cmc || 0) || a.c.n.localeCompare(b.c.n));
      return {k, t, L, n: L.reduce((n, y) => n + y.q, 0)};
    },
    land = c => tags(c).land,
    role = r => c => !land(c) && tags(c).roles.has(r),
    ramp = () => grp('ramp', 'Your ramp cards', role('ramp')),
    lands = () => grp('lands', 'Your lands', land);
  let G = [];
  if (x.k === 'Lands') G = d.format === 'commander' ? [ramp(), lands()] : [lands()];
  else if (x.k === 'Ramp') G = [ramp()];
  else if (x.k === 'Draw') G = [grp('draw', 'Your cards that draw', role('draw'))];
  else if (x.k === 'Removal') G = [grp('removal', 'Your removal cards', role('removal'))];
  else if (x.k === 'Wipes') G = [grp('wipe', 'Your board wipes', role('wipe'))];
  else if (x.k === 'Main plan') G = [grp('plan', 'Your cards that do the main plan', x.pc.did)];
  else if (x.k === 'Curve') {
    G = [grp('curve', 'Your spells that cost 5 or more', c => !land(c) && (c.cmc || 0) >= 5)];
    G[0].L.reverse(); // the dearest first
  } else if (x.k === 'Mana') G = [grp('colors', 'Your lands that make two or more of your colors', c => land(c) && [...landColors(c)].filter(z => A.ctx.ident.includes(z)).length >= 2)];
  else if (x.k === 'Creatures') G = [grp('creatures', 'Your creatures', c => mainType(c) === 'Creature'), grp('tokens', 'Your other cards that make creature tokens', hpTokens)];
  else if (x.k === 'Interaction') G = [grp('counter', 'Your counterspells', c => jobsShown(c).has('counter')), grp('protect', 'Your cards that protect what you have', c => jobsShown(c).has('protect'))];
  else if (x.k === 'Win routes' && R.e) {
    const fin = new Set(R.e.finishers.map(norm)),
      cmb = new Set(R.e.combos.win.flatMap(w => w.names.map(norm)));
    G = [grp('fin', 'Your finishers', c => fin.has(c._n)), grp('combo', 'Your combo cards', c => cmb.has(c._n))];
  } else if (x.k === 'Commander' && R.e)
    G = R.e.needs.map(u => grp('need-' + u.key, 'Your cards for this: ' + u.label, c => (u.key.startsWith('tribe:') ? hasCType(c, u.key.slice(6)) : !!NEEDS[u.key] && (NEEDS[u.key].count(c) || 0) > 0)));
  return G.filter(g => g.n);
}
const hpHaveHtml = G =>
  G.map(
    g =>
      '<div class="hppart hphave"><span class="lab">' + esc(g.t) + ' · ' + g.n + '</span>' +
      fxCarousel('have-' + g.k, g.L.map(y => '<div class="fxc">' + cardHtml(y.c, true) + (y.q > 1 ? '<span class="fxch"><span class="chip">' + y.q + ' copies</span></span>' : '') + '</div>'), '', g.t) +
      '</div>'
  ).join('');
// what the guide's steps add up to: the problems, and the game plan step, which is a choice and not a problem
function hpToDo(R) {
  const n = R.need.length,
    plan = R.steps.length > n;
  return (n ? hpNum(n, 'problem', 'problems') + ' to fix' : '') + (plan ? (n ? ', and your game plan to look at' : 'Your game plan is worth a look') : '') + (n || plan ? '.' : '');
}
function healthPanel(d, A) {
  const R = healthRead(d, A),
    x = healthAt(d, R),
    n = R.need.length,
    live = R.I.filter(o => !o.off && (o.lv || o.s === 'wait')),
    ok = live.filter(o => o.lv === 'great' || o.lv === 'good').length,
    i = x ? R.steps.indexOf(x) : -1,
    done = S.hs.doneAt === popSig(d) ? S.hs.done : null, // said once: the next change to the deck clears it
    top = R.wait && !n ? 'wait' : R.lv;
  const head =
    '<div class="hptop ' + top + '"><div class="hpsum"><h3>' +
    (top === 'wait' ? 'Checking your deck…' : 'Deck health: <em class="hplv">' + HP_LV[top] + '</em>') +
    ' ' + explainBtn('health') + '</h3><span>' + (top === 'wait' ? '' : HP_SAY[top] + ' ') + hpToDo(R) + '</span></div>' +
    '<button class="btn" data-act="analyze" title="Read what your cards are doing, score the deck as it stands, and see what it needs">Check my deck</button>' +
    '<div class="hpbar" role="img" aria-label="' + ok + ' of ' + live.length + ' checks are good or great"><i style="width:' + Math.round((ok / live.length) * 100) + '%"></i></div></div>';
  const MARK = {great: '✓', good: '✓', okay: '!', bad: '!', wait: '…', info: 'i'},
    cls = o => (o.off ? 'off' : o.lv || (o.k === 'Plan' ? 'info' : o.s));
  const list =
    '<nav class="hplist" aria-label="Health checks"><span class="lab">All checks</span>' +
    R.I.map(
      o =>
        '<button class="hpck ' + cls(o) + (x && o.k === x.k ? ' on' : '') + '" data-act="health-go" data-v="' + esc(o.k) + '"' + (x && o.k === x.k ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (o.off ? '–' : MARK[cls(o)]) + '</i><b>' +
        esc(hpName(o.k)) + '</b><span>' + esc(o.off ? 'ignored' : o.k === 'Mana' && o.s !== 'wait' ? (o.s === 'good' ? 'smooth' : 'rough') : o.k === 'Commander' ? (o.s === 'good' ? 'met' : 'short') : o.k === 'Win routes' ? o.t.split(' · ')[0] : o.t) + (!o.off && o.side === 'over' ? ' · ' + o.n + ' over' : '') + (!o.off && o.lv ? ' <em>' + HP_LV[o.lv] + '</em>' : '') + '</span></button>'
    ).join('') +
    (d.format === 'commander' && A.size < 90 ? '<p class="note">Colors and ways to win are checked from 90 cards on.</p>' : '') +
    '</nav>';
  const banner = done
    ? '<div class="hpdone" role="status"><b>✓ ' + esc(hpName(done)) + (done === 'Slots' ? ' filled' : ' fixed') + '.</b> ' + (i >= 0 ? 'Next: ' + esc(hpName(x.k)) + '.' : 'That was the last problem.') + '</div>'
    : '';
  let step;
  if (!x)
    step =
      '<section class="hpstep good">' + banner +
      (R.wait
        ? '<p class="note think" role="status">Playing practice games to check your colors and ways to win…</p>'
        : '<h3>Nothing to fix</h3><p>' + HP_SAY[R.lv] + '</p><div class="row"><button class="btn pri" data-act="tab" data-v="up">Go to Upgrades</button></div>') +
      '</section>';
  else {
    const prob = i >= 0 && x.k !== 'Plan',
      part = (l, t) => (t ? '<div class="hppart"><span class="lab">' + l + '</span>' + t + '</div>' : ''),
      kind = x.k === 'Commander' ? 'need' : x.side === 'over' ? '' : FIX_OF[x.fix || x.k],
      fk = x.fix || x.k,
      plans = !x.off && i >= 0 && x.side !== 'over' && ((fk === 'Lands' && A.T.lands - A.lands >= 2) || (fk === 'Ramp' && A.T.ramp - (A.roles.ramp || 0) >= 2)) && !R.open ? '<div class="hplans" data-k="' + fk + '">' + (HPLANS.k === popSig(d) + fk ? HPLANS.h : '') + '</div>' : '';
    step =
      '<section class="hpstep ' + cls(x) + '">' + banner +
      '<div class="hphead"><small>' + (i >= 0 ? 'Step ' + (i + 1) + ' of ' + R.steps.length : x.off ? 'Ignored' : x.s === 'wait' ? 'Checking' : HP_LV[x.lv] || 'For reading') + '</small><h3>' + esc(hpTitle(d, A, x, R)) + '</h3></div>' +
      part(i >= 0 ? 'What’s wrong' : 'Now', hpWhat(d, A, x, R) ? '<p>' + esc(hpWhat(d, A, x, R)) + '</p>' + hpGauge(x) : '') +
      part('Why it matters', '<p>' + esc(x.k === 'Slots' && d.format !== 'commander' ? 'A deck under ' + A.T.size + ' cards can’t be played.' : x.side === 'over' ? (x.k === 'Lands' ? 'Too much mana means drawing a land or a rock when you need a spell.' : 'Every spare card for one job takes a slot from your plan.') : HP_WHY[x.fix || x.k] || '') + '</p>') +
      (i >= 0 ? part('Fix it', hpFixHtml(d, A, x, R) + plans) : '') +
      (x.k === 'Cards' && !x.off ? useKeptHtml(d, x) : '') +
      (!x.off && x.lv === 'good' ? '<p class="note" style="margin:0">' + (x.side === 'over' ? 'A little over is fine.' : 'A little under is fine.') + ' Upgrades can close the gap.</p><div class="row"><button class="btn sm" data-act="tab" data-v="up">Go to Upgrades</button></div>' : '') +
      (prob && FIX_ALT[kind] ? '<details class="hppart hpalt"><summary>Other ways around it</summary><ul class="galt">' + FIX_ALT[kind].map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></details>' : '') +
      '<div class="row hpnav">' +
      (x.off ? '<button class="btn sm" data-act="h-unignore" data-v="' + (['Rules', 'Slots'].includes(x.k) ? 'Legal' : esc(x.k)) + '">Stop ignoring</button>' : '') +
      (prob && !['Rules', 'Slots'].includes(x.k) ? '<button class="btn sm" data-act="h-ignore" data-v="' + esc(x.k) + '" title="Leave this as it is: it no longer counts as a problem for this deck">Ignore this</button>' : '') +
      (i > 0 ? '<button class="btn sm" data-act="health-go" data-v="' + esc(R.steps[i - 1].k) + '">← Back</button>' : '') +
      (i >= 0 && i < R.steps.length - 1
        ? '<button class="btn sm hpnext" data-act="health-go" data-v="' + esc(R.steps[i + 1].k) + '">Next: ' + esc(hpName(R.steps[i + 1].k)) + ' →</button>'
        : i < 0 && R.steps.length
          ? '<button class="btn sm hpnext" data-act="health-go" data-v="' + esc(R.steps[0].k) + '">Fix: ' + esc(hpName(R.steps[0].k)) + ' →</button>'
          : '') +
      '</div>' + hpHaveHtml(hpHave(d, A, x, R)) + '</section>';
  }
  return '<div class="scroll hpane" id="healthscroll" data-keep>' + head + '<div class="hpgrid">' + step + list + '</div></div>';
}
// after the page is drawn: the check on screen gets its fixes (ui/upgrades.js popFixFill), one piece of work at a time
const HPLANS = {k: '', h: ''};
function healthFill() {
  const d = cur();
  if (S.view !== 'decks' || !S.open || S.tab !== 'health' || !d || !$('#healthscroll')) return;
  // while the builds the deck is measured against are being made, wait: the page is drawn again when they are here
  if (hpFull(d, analyze(d)) && !evalFor(d, true)) return;
  fxPlace();
  popFixFill(d);
  useFill(d);
  const el = $('#healthscroll .hplans'),
    k = el && popSig(d) + el.dataset.k;
  if (el && HPLANS.k !== k)
    setTimeout(() => {
      const b = $('#healthscroll .hplans');
      if (!b || cur() !== d || popSig(d) + b.dataset.k !== k) return;
      const h = fixPlansBlock(d, b.dataset.k === 'Ramp' ? 'ramp' : 'lands');
      HPLANS.k = k;
      HPLANS.h = h ? '<details class="hpalt"><summary>Or fix it all in one go</summary>' + h + '</details>' : '';
      b.innerHTML = HPLANS.h;
    }, 60);
}
