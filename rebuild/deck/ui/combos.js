// ===== Combos and interactions on Build stats (owner, 22 Dec: "putting them in and explaining to the players how it works on the
// stats page. Show interactions that the player can use in a diagram style visual") =====
// Each combo is a diagram: its cards + its result, what must be true first, then the steps in play order with the part that
// repeats bracketed as a loop. The combos are engine/practice.js combosOf; the steps come from data/combo-steps/<shard>.json
// (tools/build-combo-steps.mjs, Commander Spellbook), only the files the deck's combos need. Below them, "How your cards work
// together" draws the deck's enabler -> payoff chains (engine/plans.js planOf). Shown only: no score or pick reads this file.
const CB_SHARDS = 64, // tools/build-combo-steps.mjs SHARDS
  CB_SHOW = 5,
  CB_FILES = new Map(); // shard -> its combos (null while it loads, {} when it could not)
const cbFront = n => String(n).split(' // ')[0];
const cbKey = x => x.names.map(n => cbFront(n).toLowerCase()).sort().join('|');
function cbShard(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h % CB_SHARDS;
}
// How a combo is played: {s: steps, p: needs, m: mana, z: start zones, r: results, c: must be the commander}, with its cards in
// the order the text counts them. null while the file loads, undefined when there are no steps for it.
function cbSteps(x) {
  const k = cbKey(x),
    f = cbShard(k);
  if (!CB_FILES.has(f)) {
    CB_FILES.set(f, null);
    const base = String(location.href).replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    fetch(base + 'data/combo-steps/' + f + '.json')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then(j => CB_FILES.set(f, j))
      .catch(() => {
        CB_FILES.set(f, {});
        setTimeout(() => CB_FILES.delete(f), 60000); // offline now: asked again on a later look
      })
      .then(cbRedraw);
  }
  const v = CB_FILES.get(f);
  return v === null ? null : v[k];
}
// one redraw once every file asked for has answered
function cbRedraw() {
  if ([...CB_FILES.values()].includes(null)) return;
  if (S.open && S.tab === 'stats' && $('#combo-view')) render();
}
// The deck's combos, best first: ones that win, then fewer cards, then the most played. A combo that only works with one of its
// cards as the commander is left out when that card is not (known once its steps have loaded). near: winning combos one card
// away, by the deck's own rules (colours, legal, theme and set rules, price level), none at brackets 1-2.
const CBM = {};
function deckCombos(d) {
  const sig = [d.id, d.commander, d.partner || '', d.tier, COMBOS.list.length, d.cards.map(e => e.n).join('|')].join('#');
  if (CBM.sig !== sig) {
    const r = combosOf(d, ctxOf(d).ident),
      rank = (a, b) => b.win - a.win || a.keys.length - b.keys.length || (b.decks || 0) - (a.decks || 0);
    CBM.sig = sig;
    CBM.full = r.full.slice().sort(rank);
    CBM.near = r.near.filter(y => y.x.win).sort((a, b) => rank(a.x, b.x));
  }
  const cmds = [d.commander, d.partner].filter(Boolean).map(n => cbFront(n).toLowerCase()),
    ok = x => {
      const s = CB_FILES.get(cbShard(cbKey(x))),
        v = s && s[cbKey(x)];
      return !v || v.c == null || cmds.includes(cbKey(x).split('|')[v.c]);
    },
    gb = typeof gbLimit === 'function' ? gbLimit(d) : null,
    dis = new Set((d.dismissed || []).map(keyOf)),
    miss = new Set(),
    near = [];
  if (!(gb && gb.b <= 2))
    for (const y of CBM.near) {
      const c = find(y.miss);
      if (!c || miss.has(c.n) || dis.has(c._k) || !legalIn(c, 'commander') || !mustOk(c, d) || !ok(y.x)) continue;
      if (ctxOf(d).cap !== Infinity && !underCap(c.p, d.tier || 'budget')) continue;
      miss.add(c.n); // each missing card once, with its best combo
      near.push(y);
      if (near.length >= 3) break;
    }
  return {full: CBM.full.filter(ok), near};
}
const CB_ZONE = {B: 'battlefield', H: 'hand', G: 'graveyard', E: 'exile', L: 'library', C: 'command zone'};
function cbZone(z) {
  const w = String(z || '').split('').map(k => CB_ZONE[k]).filter(Boolean);
  if (!w.length || w.length > 3) return '';
  return (w[0] === 'battlefield' ? 'On the ' : w[0] === 'exile' || w[0] === 'command zone' ? 'In ' : 'In your ') + w.join(w.length > 2 ? ' / ' : ' or ');
}
const cbPlain = t =>
  String(t || '')
    .replace(/\bETB\b/g, 'enters triggers')
    .replace(/\bLTB\b/g, 'leaves triggers')
    .replace(/\blifeloss\b/gi, 'life loss')
    .replace(/\blifegain\b/gi, 'life gain');
// What the result means at the table, in one sentence
function cbMeans(x) {
  const w = x.what || '';
  if (/^win the game|loses the game/i.test(w)) return 'The game ends on the spot.';
  if (/turns/i.test(w)) return 'You keep taking turns, so your opponents never get another one.';
  if (/combat/i.test(w) && !/damage/i.test(w)) return 'You keep attacking until everyone is out.';
  if (/tokens with haste/i.test(w)) return 'Make as many attackers as you want and swing this turn.';
  if (/large creature/i.test(w)) return 'One creature grows as big as you want. Connect with it to win.';
  if (/mill/i.test(w)) return 'Empty your opponents’ libraries. They lose on their next draw.';
  if (/life ?loss|drain|damage/i.test(w)) return 'Every loop takes more life from your opponents, until they are at 0.';
  if (/^lock/i.test(w)) return 'Your opponents are locked out. Finish at your own pace.';
  if (/mana/i.test(w)) return 'Make as much mana as you want, then spend it on something that wins.';
  if (/draw/i.test(w)) return 'Draw as many cards as you want to find what wins.';
  return x.win ? 'Repeat it until the game is won.' : 'Repeat it as often as you want.';
}
// Mana combos need somewhere to spend it: the deck's X spells and X abilities
function cbSinks(d, x) {
  if (x.win || !/mana/i.test(x.what || '')) return [];
  return [d.commander, d.partner]
    .concat(d.cards.map(e => e.n))
    .filter(Boolean)
    .map(n => find(n))
    .filter(c => c && !x.keys.includes(c._k) && !tags(c).land && /\{X\}/.test((c.m || '') + (c.o || '')))
    .map(c => c.n)
    .slice(0, 4);
}
const cbArt = c => (c ? '<img alt="" loading="lazy" src="' + artFor(c, {pid: c.id}) + '">' : '');
function cbTile(n, sub, cls) {
  const c = find(n);
  return (
    '<button class="cbt' + (cls ? ' ' + cls : '') + '" data-act="card" data-n="' + esc(n) + '">' + cbArt(c) + '<b>' + esc(cbFront(n)) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>'
  );
}
const cbChips = (lab, L) =>
  '<div class="row"><span class="note">' + lab + '</span>' + L.map(n => '<button class="chip" data-act="card" data-n="' + esc(n) + '">' + esc(cbFront(n)) + '</button>').join('') + '</div>';
function cbFlow(x, v, names) {
  const text = s => pips(s).replace(/@(\d)/g, (m, i) => (names[i] ? '<b>' + esc(cbFront(names[i])) + '</b>' : '')),
    step = (s, i) => {
      const m = /@(\d)/.exec(s),
        c = m && names[m[1]] ? find(names[m[1]]) : null;
      return '<li><em>' + (i + 1) + '</em>' + (c ? cbArt(c) : '<i class="cbno"></i>') + '<span>' + text(s) + '</span></li>';
    },
    r = v.s.findIndex(s => /^repeat\b/i.test(s)),
    from = r < 0 ? -1 : Math.min(r, Math.max(0, +((/^repeat (?:from )?steps? (\d+)/i.exec(v.s[r]) || [])[1] || 1) - 1)),
    list = (a, at) => (a.length ? '<ol class="cbs">' + a.map((s, i) => step(s, at + i)).join('') + '</ol>' : '');
  if (r < 1) return list(v.s, 0);
  return (
    list(v.s.slice(0, from), 0) +
    '<div class="cbloop">' +
    list(v.s.slice(from, r), from) +
    '<p class="cbrep"><span aria-hidden="true">↻</span> ' +
    text(v.s[r]) +
    '</p></div>' +
    list(v.s.slice(r + 1), r + 1)
  );
}
function cbHtml(d, x, open, miss) {
  const k = cbKey(x),
    isOpen = (S.cbOpen || {})[k] != null ? S.cbOpen[k] : open,
    names = k.split('|').map(f => x.names.find(n => cbFront(n).toLowerCase() === f) || f),
    what = cbPlain(x.what);
  let h =
    '<details class="cb' + (miss ? ' near' : '') + '" data-combo="' + esc(k) + '"' + (isOpen ? ' open' : '') + '><summary>' +
    (miss ? '<span>Add <b>' + esc(cbFront(miss)) + '</b> ' + money(find(miss)) + '</span>' : '<span>' + names.map(n => '<b>' + esc(cbFront(n)) + '</b>').join(' + ') + '</span>') +
    '<span class="chip' + (x.win ? ' gold' : '') + '">' + esc(what) + '</span></summary>';
  if (!isOpen) return h + '</details>';
  const v = cbSteps(x),
    needs = v ? (v.p || []).slice() : x.note ? [x.note] : [],
    sinks = cbSinks(d, x);
  h +=
    '<div class="cbp">' +
    names.map((n, i) => cbTile(n, miss === n ? 'Not in your deck' : v ? cbZone(v.z[i]) : '', miss === n ? 'miss' : '')).join('<i class="cbop" aria-hidden="true">+</i>') +
    '</div>';
  if (v && v.m) needs.push('You have ' + v.m + ' to spend.');
  if (needs.length)
    h += '<div class="cbneed"><span class="lab">Before you start</span><ul>' + needs.map(s => '<li>' + pips(s).replace(/@(\d)/g, (m, i) => (names[i] ? '<b>' + esc(cbFront(names[i])) + '</b>' : '')) + '</li>').join('') + '</ul></div>';
  if (needs.some(s => /way to gain life/i.test(s))) {
    const L = d.cards.map(e => find(e.n)).filter(c => c && !x.keys.includes(c._k) && !tags(c).land && planFacts(c).some(f => f.src !== 'y' && /^glgm/.test(f.code)));
    if (L.length) h += cbChips('Start it with', L.slice(0, 4).map(c => c.n));
  }
  h += v
    ? cbFlow(x, v, names)
    : '<p class="note' + (v === null ? ' think' : '') + '" style="margin:0">' + (v === null ? 'Loading the steps…' : 'The steps for this combo are not available right now. Tap a card to read what it does.') + '</p>';
  h +=
    '<div class="cbres"><i aria-hidden="true">' + (x.win ? '★' : '∞') + '</i><span><b>' + esc(what) + '</b>' + esc(cbMeans(x)) + '</span></div>' +
    (!x.win && /mana/i.test(x.what || '')
      ? sinks.length
        ? cbChips('Spend it on', sinks)
        : '<p class="note" style="margin:0">This deck has no X spell or X ability to spend it on yet.</p>'
      : '');
  return h + '</details>';
}
function combosHtml(d) {
  if (d.format !== 'commander' || !d.commander || !find(d.commander) || d.cards.length < 20) return '';
  let h = '<section class="grp" id="combo-view"><span class="lab">Your combos';
  if (!COMBOS.list.length)
    return h + '</span><p class="note" style="margin:0">' + (COMBOS.state === 'fail' ? 'Combo data could not be downloaded, so combos are not shown.' : COMBOS.state === 'unsupported' ? 'This browser cannot read the combo data.' : 'Loading combo data…') + '</p></section>';
  const {full, near} = deckCombos(d),
    all = (S.cbAll || {})[d.id],
    L = all ? full : full.slice(0, CB_SHOW);
  h += (full.length ? ' · ' + full.length : '') + '</span>';
  h += full.length
    ? L.map((x, i) => cbHtml(d, x, !i)).join('') +
      (full.length > CB_SHOW ? '<button class="btn sm" data-act="cb-all">' + (all ? 'Show fewer' : 'Show all ' + full.length + ' combos') + '</button>' : '')
    : '<p class="note" style="margin:0">No complete combo in this deck yet.</p>';
  if (near.length) h += '<span class="lab">One card away</span>' + near.map(y => cbHtml(d, y.x, false, y.miss)).join('');
  return h + '<p class="note" style="margin:0">Combos and steps from Commander Spellbook.</p></section>';
}
// The deck's chains as diagrams. ev: what happens in the middle; tip: how to play it.
const CHAIN_SAY = {
  recast: ['Cast it again', 'Return your creatures to hand, then cast them again to reuse what they do.'],
  blink: ['It comes back', 'Blink a creature: it leaves and returns, so its enters trigger happens again.'],
  discard: ['You discard', 'Keep your hand full, then discard to cards that reward you for it.'],
  handsize: ['Full hand', 'Hold on to your cards. The more in hand, the stronger the cards on the right.'],
  aristocrats: ['A creature dies', 'Sacrifice small creatures. Each death sets off cards on the right.'],
  tokens: ['A creature enters', 'Each creature or token you make sets off cards on the right.'],
  spells: ['You cast a spell', 'Have a card on the right in play first, then cast your spells.'],
  landfall: ['A land enters', 'Extra lands mean extra landfall triggers. Play the right side first.'],
  counters: ['+1/+1 counters', 'Put counters on creatures, then use the cards that grow or reward them.'],
  lifegain: ['You gain life', 'Gaining life, even 1, sets off cards on the right.'],
  graveyard: ['Into the graveyard', 'Fill your graveyard early, then use it as a second hand.'],
  drawpunish: ['An opponent draws', 'Make opponents draw while a card on the right is in play.'],
  legendary: ['A legend is cast', 'Your commander makes legendary spells cheaper or better. Cast it first.']
};
const FLOW_N = 4;
function flowHtml(d, x) {
  const [ev, tip] = CHAIN_SAY[x.id] || ['Then', ''],
    all = (S.flowAll || {})[d.id + x.id],
    cmd = new Set([d.commander, d.partner].filter(Boolean).map(keyOf)),
    // a card on both sides is drawn on the side with fewer cards, so the same card does not face itself
    small = x.pay.length <= x.en.length ? x.pay : x.en,
    en = small === x.en ? x.en : x.en.filter(n => !x.pay.includes(n)),
    pay = small === x.pay ? x.pay : x.pay.filter(n => !x.en.includes(n)),
    E = en.length ? en : x.en,
    P = pay.length ? pay : x.pay,
    col = L => (all ? L : L.slice(0, FLOW_N)).map(n => cbTile(n, cmd.has(keyOf(n)) ? 'Commander' : '', cmd.has(keyOf(n)) ? 'cmd' : '')).join('') + (!all && L.length > FLOW_N ? '<span class="note">+' + (L.length - FLOW_N) + ' more</span>' : '');
  return (
    '<div class="chain" data-chain="' + x.id + '"><b class="fname">' + esc(x.label) + '</b><p class="note" style="margin:0">' + esc(tip) + '</p>' +
    '<div class="cflow"><div class="fcol l">' + col(E) + '</div><div class="fhub"><i aria-hidden="true">➜</i><b>' + esc(ev) + '</b></div><div class="fcol r">' + col(P) + '</div></div>' +
    '<div class="row">' +
    (E.length > FLOW_N || P.length > FLOW_N ? '<button class="btn sm" data-act="flow-all" data-v="' + x.id + '">' + (all ? 'Show fewer' : 'Show all cards') + '</button>' : '') +
    (x.thin ? '<span class="chip warn">More cards on the ' + (x.thin === 'enablers' ? 'left' : 'right') + ' would help</span>' : '') +
    '</div></div>'
  );
}
// Game plan read-out (roadmap 6b, batch A), as diagrams: the deck's enabler -> payoff chains, read from what the cards do in a game
function chainsHtml(d) {
  if (!d.cards || d.cards.length < 20 || typeof planOf !== 'function') return '';
  let P;
  try {
    P = planOf(d);
  } catch (e) {
    return '';
  }
  const L = P.chains;
  return (
    '<details class="grp" id="plan-chains"' + (S.chainsOpen === false ? '' : ' open') + '><summary class="lab" style="cursor:pointer">How your cards work together' + (L.length ? ' · ' + L.length : '') + '</summary>' +
    (L.length ? L.map(x => flowHtml(d, x)).join('') : '<p class="note" style="margin:0">No group of cards here sets off another group’s triggers yet.</p>') +
    '</details>'
  );
}
document.addEventListener(
  'toggle',
  ev => {
    const t = ev.target;
    if (!t || !t.classList || !t.classList.contains('cb')) return;
    const m = S.cbOpen || (S.cbOpen = {}),
      k = t.dataset.combo;
    if (m[k] === t.open || (m[k] == null && !!t.querySelector('.cbp') === t.open)) return; // drawn that way, not tapped
    m[k] = t.open;
    if (t.open && !t.querySelector('.cbp')) render();
  },
  true
);
