// V4 Phase 09 Collection side (ui/collection.js copyNeeds, copyShared): physical copies across saved decks against the
// copies owned. Offline. Usage: node v4/collection.js   Prints one line per check and "N passed, M failed"; exits 1 on any failure.
const path = require('path');
const C = require(process.argv[2] ? path.resolve(process.argv[2], 'ui/collection.js') : path.resolve(__dirname, '../../../../ui/collection.js'));
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(8) + ' ' + what + (ok ? '' : ' — ' + JSON.stringify(info))); };
const basic = n => /^(Forest|Island|Plains|Swamp|Mountain)$/.test(n);
const A = {id: 'a', name: 'Atraxa', commander: 'Atraxa, Praetors\' Voice', cards: [{n: 'Sol Ring', q: 1}, {n: 'Arcane Signet', q: 1}, {n: 'Forest', q: 10}]};
const B = {id: 'b', name: 'Kozilek', commander: 'Kozilek, the Great Distortion', cards: [{n: 'Sol Ring', q: 1}, {n: 'Arcane Signet', q: 1}, {n: 'Thought Vessel', q: 1}]};
const R = {id: 'r', name: 'Rats', commander: 'Marrow-Gnawer', cards: [{n: 'Relentless Rats', q: 30}, {n: 'Sol Ring', q: 1}]};
const M = C.copyNeeds([A, B, R], {'Sol Ring': 1, 'arcane signet': 2, 'Relentless Rats': 12}, {basic});
const sol = M.get('sol ring');
T('COL-01', 'Sol Ring in three decks, one owned: needs 3, short 2, all three decks named', sol.need === 3 && sol.own === 1 && sol.short === 2 && sol.decks.map(d => d.id).join() === 'a,b,r', sol);
T('COL-02', 'owned names match whatever their case (2 Arcane Signet cover both decks)', M.get('arcane signet').own === 2 && M.get('arcane signet').short === 0, M.get('arcane signet'));
T('COL-03', 'copies within one deck add up (30 Relentless Rats, own 12: short 18)', M.get('relentless rats').need === 30 && M.get('relentless rats').short === 18, M.get('relentless rats'));
T('COL-04', 'commanders count as a copy; basics are left out', M.get('kozilek, the great distortion').need === 1 && !M.has('forest'), [...M.keys()]);
T('COL-05', 'a card no one owns is short but not "shared"', M.get('thought vessel').short === 1 && !C.copyShared(M).some(m => m.n === 'Thought Vessel'));
const sh = C.copyShared(M).map(m => m.n);
T('COL-06', 'shared list: owned cards more decks need than you have copies of (Sol Ring), not single-deck shortfalls (Rats) or covered cards (Signet)', sh.join() === 'Sol Ring', sh);
T('COL-07', 'no decks: nothing needed', C.copyNeeds([], {'Sol Ring': 1}).size === 0);
T('COL-08', 'reading counts changes nothing in the decks', JSON.stringify(A.cards) === JSON.stringify([{n: 'Sol Ring', q: 1}, {n: 'Arcane Signet', q: 1}, {n: 'Forest', q: 10}]));
// Collection by printing: rows say which printing some copies are; the library total stays the one count
const td = C.ownTidy(3, [{p: 'sld/1988', q: 2}, {p: 'sld/1988', q: 1}, {p: 'c21/263', q: 1}]);
T('COL-09', 'rows are merged and trimmed to the copies owned (3 owned: SLD 1988 ×3, nothing left for C21)', JSON.stringify(td) === JSON.stringify({rows: [{p: 'sld/1988', q: 3}], unknown: 0}), td);
const t2 = C.ownTidy(4, [{p: 'sld/1988', q: 1}]);
T('COL-10', 'copies without a row are "not recorded" (4 owned, 1 recorded: 3 unknown)', t2.unknown === 3 && t2.rows.length === 1, t2);
const m1 = C.ownMark(2, [{p: 'sld/1988', q: 1}], 'c21/263', 5);
T('COL-11', 'recording takes only unrecorded copies, never adds copies (asked 5, 1 free: took 1)', m1.took === 1 && JSON.stringify(m1.rows) === JSON.stringify([{p: 'sld/1988', q: 1}, {p: 'c21/263', q: 1}]), m1);
const m2 = C.ownMark(1, [{p: 'sld/1988', q: 1}], 'c21/263', 1);
T('COL-12', 'with every copy recorded, nothing changes', m2.took === 0 && m2.rows.length === 1, m2);
T('COL-13', 'one fewer copy owned: the unrecorded copy goes first', JSON.stringify(C.ownTidy(1, [{p: 'sld/1988', q: 1}]).rows) === JSON.stringify([{p: 'sld/1988', q: 1}]) && C.ownTidy(1, [{p: 'sld/1988', q: 1}]).unknown === 0);
T('COL-14', 'bad rows are ignored (no printing, zero or negative copies)', JSON.stringify(C.ownTidy(2, [{p: '', q: 1}, {p: 'a/1', q: 0}, {p: 'b/2', q: -1}, null])) === JSON.stringify({rows: [], unknown: 2}));
// What a finished deck offers to the Collection when it is saved or closed (owner, 26 Dec): libOffer
{ const o = {key: n => String(n).toLowerCase(), basic, not: {vault: 1}}, qs = x => x.add.map(a => a.n + ':' + a.q).join();
  const yes = (d, all, L) => { const a = C.libOffer(d, all, L, o); d.libSeen = a.need; d.libIn = a.has; a.add.forEach(x => { L[x.n] = (L[x.n] || 0) + x.q; d.libIn[o.key(x.n)] = (d.libIn[o.key(x.n)] || 0) + x.q; }); return qs(a); };
  const no = (d, all, L) => { const a = C.libOffer(d, all, L, o); d.libSeen = a.need; d.libIn = a.has; return qs(a); };
  const mk = (id, c) => ({id, name: id, commander: 'Cmdr ' + id, cards: c.map(([n, q]) => ({n, q}))});
  const L = {'Sol Ring': 1, Rats: 12}, d = mk('d', [['Sol Ring', 1], ['Rats', 30], ['Forest', 9], ['Crypt', 1], ['Vault', 1]]); d.want = [{n: 'crypt', q: 1}];
  const all = [d];
  T('COL-15', 'offers the commander and the copies short (18 Rats); a copy added by hand is used first; not basics, Buy List cards or cards marked not owned', no(d, all, L) === 'Cmdr d:1,Rats:18', d.libIn);
  T('COL-16', 'after a no, the same cards are not offered again', no(d, all, L) === '');
  d.cards.push({n: 'New', q: 1}); T('COL-17', 'a card that joins later is offered alone', yes(d, all, L) === 'New:1', L);
  d.libSeen = {}; yes(d, all, L); d.libSeen = {}; T('COL-18', 'saving the same deck again adds nothing', yes(d, all, L) === '' && L.Rats === 30 && L['Sol Ring'] === 1, L);
  const e = mk('e', [['Sol Ring', 1], ['New', 1]]); all.push(e);
  T('COL-19', 'the same cards in a second deck are their own copies', yes(e, all, L) === 'Cmdr e:1,Sol Ring:1,New:1' && L['Sol Ring'] === 2 && L.New === 2, L);
  const f = JSON.parse(JSON.stringify(e)); f.id = 'f'; f.libOf = 'e'; f.libSeen = {}; f.cards.push({n: 'Extra', q: 1}); all.push(f);
  T('COL-20', 'a duplicate of a deck adds only what the original lacks', yes(f, all, L) === 'Extra:1' && L['Sol Ring'] === 2, L);
  e.cards.push({n: 'Extra', q: 1}); T('COL-21', 'and the original then uses the duplicate’s copy', yes(e, all, L) === '' && L.Extra === 1, L);
  d.cards = d.cards.filter(x => x.n !== 'New'); yes(d, all, L); const g = mk('g', [['New', 1]]); all.push(g); T('COL-22', 'a card cut from one deck is free for the next', yes(g, all, L) === 'Cmdr g:1' && L.New === 2, L);
  T('COL-23', 'the same list saved again is found as the same deck; another list is not', C.libTwin(Object.assign(mk('d2', [['New', 1]]), {commander: 'Cmdr g'}), all, o) === g && !C.libTwin(mk('h', [['New', 1]]), all, o)); }
const n = res.filter(Boolean).length; console.log(n + ' passed, ' + (res.length - n) + ' failed'); process.exit(res.length - n ? 1 : 0);
