// V4 Phase 09 Collection side (ui/collection.js copyNeeds, copyShared): physical copies across saved decks against the
// copies owned. Offline. Usage: node v4/collection.js   Prints one line per check and "N passed, M failed"; exits 1 on any failure.
const path = require('path');
const C = require(path.resolve(__dirname, '../../../../ui/collection.js'));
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
const n = res.filter(Boolean).length; console.log(n + ' passed, ' + (res.length - n) + ' failed'); process.exit(res.length - n ? 1 : 0);
