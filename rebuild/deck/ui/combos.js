// ===== Combos and interactions on Build stats (owner, 22 Dec: "putting them in and explaining to the players how it works on the
// stats page. Show interactions that the player can use in a diagram style visual") =====
// The shape follows the interaction (owner, 23 Dec: "Any reanimate or recast should show a circle. Direct interactions should be one
// straight arrow"): what comes back round is a circle (ringHtml) with the cause and effect of every step, a one-way effect a
// straight arrow. Combos also say why they work, from the line of each card that does the job (cbWhy). The combos are
// engine/practice.js combosOf; the steps are combo-steps/<shard>.json (tools/build-combo-steps.mjs, Commander Spellbook), only the files
// the deck's combos need: the card-data job makes them every week together with the combo list, data/combo-steps/ is the
// backup copy. Below them, "How your cards work together" draws the deck's enabler -> payoff chains (engine/plans.js planOf). Shown only: no score or pick reads this file.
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
// One file of steps: the copy kept in this browser for a week (or until a newer combo list arrives, so the two match), else this week's, else an older kept copy, else the one that came
// with the app.
const CB_URL = 'https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/combo-steps/';
async function cbLoad(f) {
  const get = async (u, o) => {
    const r = await fetch(u, o);
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json();
    if (!j || typeof j !== 'object' || !Object.keys(j).length) throw new Error('empty');
    return j;
  };
  const v = await idb('readonly', st => st.get('cbs:' + f)).catch(() => null);
  if (v && v.j && Date.now() - v.ts < 7 * 864e5 && !(COMBO_RAW && COMBO_RAW.ts > v.ts)) return v.j;
  const stop = new AbortController(),
    late = setTimeout(() => stop.abort(), 8000);
  try {
    const j = await get(CB_URL + f + '.json', {cache: 'no-cache', signal: stop.signal});
    idb('readwrite', st => st.put({j, ts: Date.now()}, 'cbs:' + f)).catch(() => {});
    return j;
  } catch (e) {
    if (v && v.j) return v.j;
    return get(String(location.href).replace(/[?#].*$/, '').replace(/[^/]*$/, '') + 'data/combo-steps/' + f + '.json');
  } finally {
    clearTimeout(late);
  }
}
// How a combo is played: {s: steps, p: needs, m: mana, z: start zones, r: results, c: must be the commander}, with its cards in
// the order the text counts them. null while the file loads, undefined when there are no steps for it.
function cbSteps(x) {
  const k = cbKey(x),
    f = cbShard(k);
  if (!CB_FILES.has(f)) {
    CB_FILES.set(f, null);
    cbLoad(f)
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
// ----- cause and effect -----
// A step reads "Activate Basalt Monolith by paying {3}, untapping it.": what you do (or what triggers) is the cause, what follows
// the comma the effect, shown as "untap it". Costs after a comma (tapping, sacrificing …) stay with the cause.
const CB_VERB = {
  causing: 'cause', untapping: 'untap', returning: 'return', creating: 'create', adding: 'add', drawing: 'draw', dealing: 'deal', giving: 'give', putting: 'put', making: 'make',
  getting: 'get', gaining: 'gain', exiling: 'exile', triggering: 'trigger', bringing: 'bring', reducing: 'reduce', letting: 'let', copying: 'copy', allowing: 'allow', winning: 'win',
  milling: 'mill', casting: 'cast', removing: 'remove', reanimating: 'reanimate', blinking: 'blink', doubling: 'double', destroying: 'destroy', preventing: 'prevent', placing: 'place', forcing: 'force', scrying: 'scry', losing: 'lose', netting: 'net', generating: 'generate', attaching: 'attach', searching: 'search', bouncing: 'bounce', flickering: 'blink', granting: 'grant', turning: 'turn', becoming: 'become', having: 'have', entering: 'enter', taking: 'take', transforming: 'transform', shuffling: 'shuffle', revealing: 'reveal', cloning: 'clone'
};
const CB_ING = Object.keys(CB_VERB).join('|'),
  CB_CUT = new RegExp(',\\s+(?:and )?(?:thus |also |then |thereby |therefore )*(?=(?:' + CB_ING + ')\\b)', 'i'),
  cbCap = s => s.replace(/^[a-z]/, z => z.toUpperCase());
function cbSplit(s) {
  const t = String(s).trim().replace(/\.$/, '');
  let m = CB_CUT.exec(t);
  if (m) {
    const e = t
      .slice(m.index + m[0].length)
      .replace(/^(?:causing|forcing|allowing) (.+?) to (\w+)/i, (q, who, v) =>
        who + ' ' + (/^(?:you|they|it and .*|all .*|both .*|your .*s|.*\b(?:opponents|creatures|players|lands|permanents|tokens|artifacts))$/i.test(who) ? v : v === 'be' ? 'is' : v === 'have' ? 'has' : v + (/(?:s|sh|ch|x|go|do)$/.test(v) ? 'es' : 's'))
      )
      .replace(new RegExp('(^|, |,? and |,? then )(' + CB_ING + ')\\b', 'gi'), (q, a, v) => a + CB_VERB[v.toLowerCase()]);
    return [t.slice(0, m.index), cbCap(e)];
  }
  m = /^(When(?:ever)? [^,]+), (.+)$/i.exec(t);
  return m ? [m[1], cbCap(m[2])] : [t, ''];
}
// The line of a card's rules text that does the job: the one sharing the most words with want (a list of texts), or matching a pattern
const cbLines = c =>
  String((c && c.o) || '')
    .replace(/\([^)]*\)/g, '')
    .split(/\n| \/\/ /)
    .map(x => x.trim())
    .filter(Boolean);
const cbWords = t => new Set((String(t).toLowerCase().match(/[a-z]{4,}|\{[^}]+\}/g) || []).map(w => w.replace(/(?:ing|es|s|ed)$/, '')));
function cbRule(c, want) {
  const L = cbLines(c);
  if (want instanceof RegExp) return L.find(x => want.test(x)) || '';
  const W = cbWords(want);
  let best = '', b = 0;
  for (const x of L) {
    let n = 0;
    cbWords(x).forEach(w => W.has(w) && n++);
    if (n && /^when|^at |:/i.test(x)) n += 0.5;
    if (n > b) (b = n), (best = x);
  }
  return best;
}
// ----- the circle: anything that comes back round -----
// nodes: [{n: number shown, c: card, head: html (cause), eff: html (effect), more: html}]. The first sits on top, the next go down the right side, across
// the bottom and back up the left; every arrow points into the node it leads to.
function ringHtml(nodes, mid) {
  const n = nodes.length,
    side = Math.floor((n - 1) / 2), // pairs down the sides
    foot = n > 1 && n % 2 === 0, // an even count has one at the bottom
    cell = (x, cls, row) =>
      '<li class="rn ' + cls + '" style="grid-row:' + row + '"><div class="rb"><span class="ra" aria-hidden="true"></span>' +
      '<div class="rh"><em>' + x.n + '</em>' + (x.c ? '<button data-act="card" data-n="' + esc(x.c.n) + '" aria-label="' + esc(x.c.n) + '">' + cbArt(x.c) + '</button>' : '') + '</div>' +
      '<p>' + x.head + '</p>' + (x.eff ? '<p class="re"><span aria-label="so">→</span> ' + x.eff + '</p>' : '') + (x.more || '') + '</div></li>';
  let h = '<div class="ring' + (foot ? '' : ' open') + '"><i class="rc" aria-hidden="true"></i><ol>' + cell(nodes[0], 'rtop', 1) + '<li class="rm"><b aria-hidden="true">↻</b>' + mid + '</li>';
  for (let i = 1; i <= side; i++) h += cell(nodes[i], 'rt', i + 2);
  if (foot) h += cell(nodes[side + 1], 'rbot', side + 3);
  for (let i = side + 1 + (foot ? 1 : 0), row = side + 2; i < n; i++, row--) h += cell(nodes[i], 'lf' + (row === side + 2 ? ' low' : ''), row);
  return h + '</ol></div>';
}
function cbFlow(x, v, names) {
  const text = s => pips(s).replace(/@(\d)/g, (m, i) => (names[i] ? '<b>' + esc(cbFront(names[i])) + '</b>' : '')),
    card = s => {
      const m = /@(\d)/.exec(s);
      return m && names[m[1]] ? find(names[m[1]]) : null;
    },
    node = (s, i) => {
      const [a, b] = cbSplit(s);
      return {n: i + 1, c: card(s), head: text(a), eff: b ? text(b) : ''};
    },
    line = (a, at) =>
      a.length
        ? '<ol class="cbs">' +
          a.map((s, i) => {
            const y = node(s, at + i);
            return '<li><em>' + y.n + '</em>' + (y.c ? cbArt(y.c) : '<i class="cbno"></i>') + '<span>' + y.head + (y.eff ? '<span class="re"><span aria-label="so">→</span> ' + y.eff + '</span>' : '') + '</span></li>';
          }).join('') +
          '</ol>'
        : '',
    [from, r] = cbLoop(v);
  if (r < 1) return line(v.s, 0);
  return (
    (from ? '<span class="lab">To start</span>' + line(v.s.slice(0, from), 0) + '<span class="lab">Then it goes round</span>' : '') +
    ringHtml(v.s.slice(from, r).map((s, i) => node(s, from + i)), text(v.s[r].replace(/\.$/, ''))) +
    line(v.s.slice(r + 1), r + 1)
  );
}
// the part of a combo that repeats: [its first step, the "Repeat" line] (-1 when nothing repeats)
function cbLoop(v) {
  const r = v.s.findIndex(s => /^repeat\b/i.test(s));
  return r < 1 ? [-1, -1] : [Math.min(r - 1, Math.max(0, +((/^repeat (?:from )?steps? (\d+)/i.exec(v.s[r]) || [])[1] || 1) - 1)), r];
}
// Why it works: the line of each card that does the job, and what closes the circle
function cbWhy(x, v, names) {
  const plain = s => pips(s).replace(/@(\d)/g, (m, i) => (names[i] ? '<b>' + esc(cbFront(names[i])) + '</b>' : '')),
    [from, r] = cbLoop(v),
    rows = names
      .map((n, i) => {
        const t = cbRule(find(n), v.s.filter(s => s.includes('@' + i)).join(' '));
        return t ? '<li><b>' + esc(cbFront(n)) + ':</b> ' + pips(t) + '</li>' : '';
      })
      .join('');
  let end = '';
  if (r > 0) {
    const last = cbSplit(v.s[r - 1]),
      a = last[1] || last[0];
    end =
      r - from > 1
        ? 'Step ' + r + ' leads straight back to step ' + (from + 1) + ': <q>' + plain(a) + '</q> sets up <q>' + plain(cbSplit(v.s[from])[0]) + '</q> again.' + (/^infinite/i.test(x.what || '') ? ' You can go round as many times as you like.' : '')
        : 'The same step sets itself up again.';
  }
  return rows || end ? '<div class="cbwhy"><span class="lab">Why it works</span>' + (rows ? '<ul>' + rows + '</ul>' : '') + (end ? '<p>' + end + '</p>' : '') + '</div>' : '';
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
    ? cbFlow(x, v, names) + cbWhy(x, v, names)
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
// ----- the deck's chains (engine/plans.js planOf) -----
// One-way effects: [what you do, what happens, tip, the cause's rules line, the effect's rules line]. Drawn as one straight arrow.
// (what a trigger watches for stands before its first comma)
const DIES_RE = /when[^,]*(?:\bdies?\b|you sacrifice|is sacrificed|put into (?:a|your|their) graveyard)/i,
  ENTERS_RE = /when[^,]*enters/i,
  // watches for others entering, not the card's own arrival
  OTHERS_RE = /whenever (?!this creature (?:enters|attacks))[^,]*\b(?:another|an?|one or more|creatures?|tokens?)\b[^,]*\benters?\b|tokens? would be created/i,
  // puts cards in your graveyard (a sacrificed Food or Clue does not count)
  FILL_RE = /\bmills?\b|\bsurveil|\bdiscard|into your graveyard|\bsacrifice (?:a|an|another|one|two|x|any number of) (?:other |nontoken )?(?:creature|permanent|artifact|enchantment|land)/i;
const CHAIN_SAY = {
  recast: ['Return a creature to hand', 'Cast it again', 'Return your creatures to hand, then cast them again to reuse what they do.', /return.*hand/i, /when.*(?:enters|you cast)/i],
  blink: ['Blink a permanent', 'It enters again', 'It leaves and comes back, so its enters trigger happens again.', /exile.*return|return.*exiled/i, ENTERS_RE],
  discard: ['Fill your hand', 'Discard for value', 'Keep your hand full, then discard to cards that reward you for it.', /draw/i, /discard/i],
  handsize: ['Fill your hand', 'These grow with it', 'The more cards you hold, the stronger these get.', /draw/i, /cards? in (?:your )?hand|hand size/i],
  aristocrats: ['A creature dies', 'These trigger', 'Sacrifice small creatures. Each death sets off the cards that watch for it.', /sacrifice|create/i, DIES_RE],
  tokens: ['A creature enters', 'These trigger', 'Each creature or token you make sets these off.', /create|enters/i, OTHERS_RE],
  spells: ['You cast a spell', 'These trigger', 'Get one of these into play first, then cast your spells.', null, /when[^,]*cast|magecraft|prowess/i],
  landfall: ['A land enters', 'Landfall triggers', 'Play these first, then your extra lands.', /land/i, /landfall|when[^,]*land[^,]*enters/i],
  counters: ['Put +1/+1 counters', 'These reward them', 'Counters go on first, then these make them count.', /\+1\/\+1 counter/i, /counter/i],
  lifegain: ['You gain life', 'These trigger', 'Gaining life, even 1, sets these off.', /gain|lifelink/i, /when[^,]*gain[^,]*life/i],
  graveyard: ['Fill your graveyard', 'Use it as a second hand', 'Get cards into your graveyard early, then use them from there.', FILL_RE, /graveyard/i],
  drawpunish: ['An opponent draws', 'These punish it', 'Have one of these in play first.', /draw/i, /when[^,]*draw/i],
  legendary: ['Cast a legend', 'Your commander rewards it', 'Cast your commander first.', null, /legendary/i]
};
const FLOW_N = 4;
const RE_BACK = /return[^.]*from (?:your|a|their) graveyard|from (?:your|a) graveyard (?:to|onto) (?:the battlefield|your hand)|(?:cast|play)[^.]*from your graveyard|put[^.]*from (?:a|your) graveyard onto the battlefield|\b(?:flashback|escape|unearth|disturb|embalm|eternalize|encore|persist|undying)\b/i;
// a creature that comes back by itself (Reassembling Skeleton, Gravecrawler)
const selfBack = c =>
  isCre(c) &&
  cbLines(c).some(x => {
    const nm = cbFront(c.n).split(',')[0];
    return /\b(?:persist|undying|escape)\b/i.test(x) || (/graveyard/i.test(x) && (/(?:return|cast) (?:this card|this creature|it) from your graveyard/i.test(x) || x.includes('Return ' + nm + ' from your graveyard') || x.includes('cast ' + nm + ' from your graveyard')));
  });
const HAND_KW = c => (/\bweb-slinging\b/i.test((c && c.o) || '') ? 'web-slinging' : /\bninjutsu\b/i.test((c && c.o) || '') ? 'ninjutsu' : '');
// The chains that come back round, as circle nodes: [{c, head, eff, L: the cards that can do this step}], or null for a one-way effect
function chainRing(d, x) {
  const cards = L => L.map(n => find(n)).filter(Boolean),
    en = cards(x.en),
    pay = cards(x.pay),
    name = c => '<b>' + esc(cbFront(c.n)) + '</b>',
    enters = cards(x.pay).filter(c => !tags(c).land && planFacts(c).some(f => f.src !== 'y' && /^wens/.test(f.code)) && cbRule(c, ENTERS_RE)).sort((a, b) => /^When [^,]*enters/.test(cbRule(b, ENTERS_RE)) - /^When [^,]*enters/.test(cbRule(a, ENTERS_RE))), // the plain "When this enters" cards first
    says = (c, re) => pips(cbRule(c, re));
  if (x.id === 'recast') {
    const all = [d.commander, d.partner].concat(d.cards.map(e => e.n)).filter(Boolean).map(n => find(n)).filter(Boolean),
      kwOf = new Map(all.map(c => [c, HAND_KW(c)]).filter(y => y[1])),
      kw = [...kwOf.keys()],
      back = kw.length ? kw.concat(en.filter(c => !kwOf.has(c))) : en,
      T = enters.filter(c => c !== back[0] && isCre(c)),
      t = T[0];
    if (!t || !back.length) return null;
    const how = kwOf.get(back[0]);
    return [
      {c: t, L: T, head: 'Cast ' + name(t), eff: 'It enters the battlefield'},
      {c: t, L: T, head: 'Its enters ability triggers', eff: says(t, ENTERS_RE)},
      how === 'web-slinging'
        ? {c: back[0], L: back, head: 'Cast a spell for its <b>web-slinging</b> cost (' + name(back[0]) + ')', eff: 'The cost returns a tapped creature to your hand. Pick ' + name(t) + ' after it attacks'}
        : how === 'ninjutsu'
          ? {c: back[0], L: back, head: 'Attack, then use <b>ninjutsu</b> (' + name(back[0]) + ')', eff: 'The unblocked attacker returns to your hand: pick ' + name(t)}
          : {c: back[0], L: back, head: 'Use ' + name(back[0]) + ' on ' + name(t), eff: 'It returns to your hand'},
      {c: t, L: T, head: name(t) + ' is in your hand again', eff: 'Cast it again for the same effect'}
    ];
  }
  if (x.id === 'blink') {
    const T = enters.filter(c => c !== en[0]),
      t = T[0];
    if (!t || !en.length) return null;
    return [
      {c: en[0], L: en, head: name(en[0]) + ' blinks ' + name(t), eff: name(t) + ' is exiled'},
      {c: t, L: T, head: name(t) + ' comes back', eff: 'It enters the battlefield again'},
      {c: t, L: T, head: 'Its enters ability triggers', eff: says(t, ENTERS_RE) + ' It is ready to be blinked again'}
    ];
  }
  if (x.id === 'graveyard') {
    const B = pay.filter(c => RE_BACK.test(String(c.o || '').replace(/\([^)]*\)/g, ''))),
      F = en.filter(c => c !== B[0]).sort((a, b) => !!cbRule(b, FILL_RE) - !!cbRule(a, FILL_RE)); // the cards whose text says it first
    if (!B.length || !F.length) return null;
    const self = selfBack(B[0]) || /\b(?:flashback|escape|unearth|disturb|embalm|eternalize|encore|persist|undying)\b/i.test(B[0].o || '');
    return [
      {c: F[0], L: F, head: name(F[0]) + ' fills your graveyard', eff: says(F[0], FILL_RE) || 'Cards go to your graveyard'},
      {c: B[0], L: B, head: (self ? name(B[0]) + ' comes back from the graveyard' : name(B[0]) + ' brings a card back'), eff: says(B[0], RE_BACK)},
      {c: null, L: [], head: 'Use the card you got back', eff: 'When it goes to the graveyard, bring it back again'}
    ];
  }
  if (x.id === 'aristocrats') {
    const S0 = d.cards.map(e => find(e.n)).filter(c => c && selfBack(c)),
      out = en.filter(c => !S0.includes(c) && /\bsacrifice (?:a|an|another|one|two|x|any number of)\b/i.test(c.o || '')).sort((a, b) => /sacrifice [^.:]*:/i.test(b.o) - /sacrifice [^.:]*:/i.test(a.o)), // outlets you can use whenever you like first
      P = pay.filter(c => !S0.includes(c) && cbRule(c, DIES_RE));
    if (!S0.length || !out.length || !P.length) return null;
    const p = P.find(c => c !== out[0]) || P[0];
    return [
      {c: out[0], L: out, head: name(out[0]) + ' sacrifices ' + name(S0[0]), eff: name(S0[0]) + ' dies'},
      {c: p, L: P, head: name(p) + ' sees it happen', eff: says(p, DIES_RE)},
      {c: S0[0], L: S0, head: name(S0[0]) + ' comes back', eff: says(S0[0], /graveyard|persist|undying|escape/i) + ' Then sacrifice it again'}
    ];
  }
  return null;
}
function flowHtml(d, x) {
  const say = CHAIN_SAY[x.id] || ['This happens', 'These follow', '', null, null],
    all = (S.flowAll || {})[d.id + x.id],
    cmd = new Set([d.commander, d.partner].filter(Boolean).map(keyOf)),
    ring = chainRing(d, x),
    head = '<div class="chain" data-chain="' + x.id + '"><b class="fname">' + esc(x.label) + '</b>',
    thin = x.thin ? '<span class="chip warn">More ' + (x.thin === 'enablers' ? 'cards that start this' : 'cards that pay it off') + ' would help</span>' : '',
    foot = more => (more || thin ? '<div class="row">' + (more ? '<button class="btn sm" data-act="flow-all" data-v="' + x.id + '">' + (all ? 'Show fewer' : 'Show all cards') + '</button>' : '') + thin + '</div>' : '');
  if (ring) {
    // each step's other cards, named once: the same list is not repeated on the next node
    const told = new Set();
    let more = false;
    const nodes = ring.map((y, i) => {
      const L = y.L.filter(c => c !== y.c),
        show = L.length && !told.has(y.L),
        few = all ? L : L.slice(0, 2);
      told.add(y.L);
      if (show && L.length > 2) more = true;
      return Object.assign({n: i + 1}, y, {more: show ? '<p class="ro">Also: ' + few.map(c => '<button class="lnk" data-act="card" data-n="' + esc(c.n) + '">' + esc(cbFront(c.n)) + '</button>').join(' · ') + (L.length > few.length ? ' +' + (L.length - few.length) : '') + '</p>' : ''});
    });
    return head + ringHtml(nodes, 'Round again') + foot(more) + '</div>';
  }
  // a card on both sides is drawn on the side with fewer cards, so the same card does not face itself
  const small = x.pay.length <= x.en.length ? x.pay : x.en,
    en = small === x.en ? x.en : x.en.filter(n => !x.pay.includes(n)),
    pay = small === x.pay ? x.pay : x.pay.filter(n => !x.en.includes(n)),
    E = en.length ? en : x.en,
    P = pay.length ? pay : x.pay,
    row = (n, re) => {
      const c = find(n),
        t = re ? cbRule(c, re) : '';
      return '<button class="fr' + (cmd.has(keyOf(n)) ? ' cmd' : '') + '" data-act="card" data-n="' + esc(n) + '">' + cbArt(c) + '<span><b>' + esc(cbFront(n)) + '</b>' + (t ? '<small>' + pips(t) + '</small>' : '') + '</span></button>';
    },
    col = (L, lab, t, re, cls) =>
      '<div class="fcol ' + cls + '"><span class="lab">' + lab + '</span><b>' + esc(t) + '</b>' + (all ? L : L.slice(0, FLOW_N)).map(n => row(n, re)).join('') + (!all && L.length > FLOW_N ? '<span class="note">+' + (L.length - FLOW_N) + ' more</span>' : '') + '</div>';
  return (
    head + '<p class="note" style="margin:0">' + esc(say[2]) + '</p>' +
    '<div class="cflow">' + col(E, 'Cause', say[0], say[3], 'l') + '<i class="farr" aria-hidden="true"></i>' + col(P, 'Effect', say[1], say[4], 'r') + '</div>' +
    foot(E.length > FLOW_N || P.length > FLOW_N) + '</div>'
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
  const L = P.chains.slice().sort((a, b) => !!chainRing(d, b) - !!chainRing(d, a)); // the circles first
  return (
    '<details class="grp" id="plan-chains"' + (S.chainsOpen === false ? '' : ' open') + '><summary class="lab" style="cursor:pointer">How your cards work together' + (L.length ? ' · ' + L.length : '') + '</summary>' +
    (L.length ? L.map(x => flowHtml(d, x)).join('') : '<p class="note" style="margin:0">No group of cards here sets off another group’s triggers yet.</p>') +
    '</details>'
  );
}
// A tap is remembered at once: the browser tells of the opening a moment later ('toggle'), and a redraw in between (step files
// arriving) would lose it.
document.addEventListener(
  'click',
  ev => {
    const t = ev.target && ev.target.closest && ev.target.closest('details.cb > summary');
    if (t) (S.cbOpen || (S.cbOpen = {}))[t.parentNode.dataset.combo] = !t.parentNode.open;
  },
  true
);
document.addEventListener(
  'toggle',
  ev => {
    const t = ev.target;
    if (!t || !t.classList || !t.classList.contains('cb')) return;
    const m = S.cbOpen || (S.cbOpen = {}),
      k = t.dataset.combo;
    if (m[k] != null || !!t.querySelector('.cbp') !== t.open) m[k] = t.open; // else drawn that way, not tapped
    if (t.open && !t.querySelector('.cbp')) render();
  },
  true
);
