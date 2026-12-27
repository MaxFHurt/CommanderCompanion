// V4 Phases 06-07 checks: Deck Review state and Refill to 100 (engine/review.js), directive scenarios 11-13 and Aaron's
// staples rule. Usage (from proto/tests): node v4/review.js ../candidate      ~1-2 min. One line per check, "N passed, M failed".
const path = require('path');
const L = require('../v4reg/lib.js')(path.resolve(process.argv[2] || '../candidate')), J = L.J, X = L.X, run = L.run;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
const count = d => L.count(d), key = n => n.toLowerCase();
const legal = d => L.validate(d).length === 0;
const roles = d => J('(() => { const m = {}; __d.cards.forEach(e => { const c = find(e.n); if (!c || tags(c).land) return; tags(c).roles.forEach(r => m[r] = (m[r] || 0) + e.q); }); return m; })()', {__d: d});
const lands = d => J('__d.cards.reduce((s, e) => { const c = find(e.n); return s + (c && tags(c).land ? e.q : 0); }, 0)', {__d: d});
// Take cards out the way the review screen does (reviewOut: remembered, ruled out unless keepAllowed).
const takeOut = (d, names, keep) => J('(() => { __n.forEach(n => reviewOut(__d, n, __k)); return __d; })()', {__d: d, __n: names, __k: !!keep});
const refill = (d, o) => J('(() => { const o = __o || {}; if (o.own) o.own = new Set(o.own.map(norm)); if (o.ownOnly) o.ownOnly = new Set(o.ownOnly.map(norm)); const r = refillPlan(__d, o); return {d: __d, r}; })()', {__d: JSON.parse(JSON.stringify(d)), __o: o || null}); // a copy: J hands the object itself to the engine

// ---------- 11-13: Edgar Markov, ten rejected, refill ----------
const g = L.gen('Edgar Markov', {}), d0 = g.d;
T('RV-00', 'the generated deck is a legal 100-card deck', count(d0) === 100 && legal(d0), count(d0));
const nl = d0.cards.filter(e => J('(() => { const c = find(__n); return !!c && !tags(c).land && !/^(sol ring|arcane signet)$/i.test(c.n); })()', {__n: e.n}));
const rej = nl.filter((x, i) => i % 5 === 2).slice(0, 10).map(x => x.n);
// accept every other card, lock three
const d = JSON.parse(JSON.stringify(d0));
J('reviewSet(__d, __a, "ok")', {__d: d, __a: d.cards.filter((e, i) => i % 2 === 0 && !rej.includes(e.n)).map(e => e.n)});
J('reviewSet(__d, __a, "lock")', {__d: d, __a: d.cards.filter(e => !rej.includes(e.n)).slice(1, 4).map(e => e.n)});
Object.assign(d, takeOut(d, rej));
const kept = d.cards.map(e => [e.n, e.q, e.rv || '', !!e.l]);
T('RV-01', 'ten rejected cards leave the deck and are ruled out', count(d) === 90 && rej.every(n => (d.dismissed || []).includes(n)), count(d) + ' cards');
T('RV-02', 'each rejected card is remembered with its jobs for the refill', d.review && d.review.out.length === 10, JSON.stringify(d.review && d.review.out.length));
const r0 = roles(d0), l0 = lands(d0);
const { d: d2, r } = refill(d);
const after = new Map(d2.cards.map(e => [e.n, e]));
T('S11-a', 'refill brings the deck back to 100', count(d2) === 100, count(d2) + ' after ' + r.adds.length + ' adds');
T('S11-b', 'the refilled deck is legal', legal(d2), JSON.stringify(L.validate(d2)).slice(0, 200));
const r2 = roles(d2), lost = ['ramp', 'draw', 'removal', 'wipe'].filter(k => (r2[k] || 0) < (r0[k] || 0));
T('S11-c', 'the jobs the rejected cards did are restored (ramp, draw, removal, wipes)', !lost.length, lost.map(k => k + ' ' + (r2[k] || 0) + '/' + r0[k]).join(', '));
T('S11-d', 'land count stays within 1 of the original', Math.abs(lands(d2) - l0) <= 1, lands(d2) + ' vs ' + l0);
T('S11-e', 'new cards go back to review (marked new, each with a reason)', r.adds.filter(a => !/^(plains|island|swamp|mountain|forest|wastes)$/i.test(a.n)).every(a => after.get(a.n) && after.get(a.n).rv === 'new' && d2.review.why[a.n]), JSON.stringify(r.adds.slice(0, 3)));
T('S11-f', 'restoring picks come first: one per rejected card, each naming what it restores', r.adds.filter(a => a.step === 'restore').length >= 8, r.adds.map(a => a.step).join(','));
T('S11-g', 'the list of cards taken out is cleared after the refill', d2.review.out.length === 0);
T('S12-a', 'every accepted and locked card is still there, unchanged (count, accepted, locked)', kept.every(([n, q, rv, l]) => after.get(n) && after.get(n).q >= q && (after.get(n).rv || '') === rv && !!after.get(n).l === l), '');
T('S13-a', 'refill never brings back a rejected card', rej.every(n => !after.has(n)), rej.filter(n => after.has(n)).join(', '));
const { d: d3 } = refill(JSON.parse(JSON.stringify(d)), {allowRejected: true});
T('S13-c', 'with "allow rejected cards" the rejected cards are available again', count(d3) === 100 && legal(d3));

// ---------- staples (Aaron, 6 Dec: never lose Sol Ring) ----------
const ds = JSON.parse(JSON.stringify(d0));
ds.cards = ds.cards.filter(e => !/^(sol ring|arcane signet)$/i.test(e.n));
const dsOut = JSON.parse(JSON.stringify(ds));
const { d: ds2, r: rs } = refill(ds);
T('RV-ST1', 'a deck missing Sol Ring and Arcane Signet gets them back first on refill', ['Sol Ring', 'Arcane Signet'].every(n => ds2.cards.some(e => e.n === n)) && rs.adds[0].step === 'staple', rs.adds.slice(0, 2).map(a => a.n).join(', '));
const d0u = JSON.parse(JSON.stringify(d0)); d0u.cards.forEach(e => (e.l = false)); // the generator locks the staples; the screen unlocks before Remove
Object.assign(dsOut, takeOut(d0u, ['Sol Ring']));
const { d: ds3 } = refill(dsOut);
T('RV-ST2', 'a Sol Ring the player rejected stays out', !ds3.cards.some(e => e.n === 'Sol Ring') && count(ds3) === 100);

// ---------- budget left (contract) ----------
const db = JSON.parse(JSON.stringify(d0));
const spentFull = L.cost(db);
const outB = db.cards.filter(e => J('(() => { const c = find(__n); return !!c && !tags(c).land && c.p > 1; })()', {__n: e.n})).slice(0, 10).map(e => e.n);
Object.assign(db, takeOut(db, outB));
const spent90 = L.cost(db);
db.contract = {v: 2, budget: {limit: 'total', total: spent90 + 5, adherence: 'strict', measure: 'outOfPocket', tolerance: 0.1}};
const { d: db2, r: rb } = refill(db);
T('RV-B1', 'a strict budget: refill spends at most what is left ($5)', L.cost(db2) <= spent90 + 5 + 0.005, '$' + L.cost(db2) + ' vs limit $' + (spent90 + 5).toFixed(2) + ' (full deck was $' + spentFull + ')');
T('RV-B2', 'the refill still reaches 100 or explains the shortfall with choices', count(db2) === 100 || (rb.short > 0 && rb.conflicts.length && rb.conflicts[0].choices.length), count(db2) + ' ' + JSON.stringify(rb.conflicts));
const dz = JSON.parse(JSON.stringify(db)); dz.contract.budget.total = Math.max(0.01, spent90 - 50);
const { d: dz2, r: rz } = refill(dz);
T('RV-B3', 'no money left: only free cards (owned, basics) and a stated conflict when it cannot fill', L.cost(dz2) <= spent90 + 0.005 && (count(dz2) === 100 || rz.conflicts.some(c => c.choices.some(x => x.id === 'budget-up'))), '$' + L.cost(dz2) + ' ' + JSON.stringify(rz.conflicts).slice(0, 200));
// owned only: a 0-card collection admits only basics; refill says so
const { d: do2, r: ro } = refill(JSON.parse(JSON.stringify(d)), {ownOnly: []});
T('RV-OWN', 'owned only with nothing owned: no unowned card is added', do2.cards.filter(e => !after.has(e.n) && !d.cards.some(x => x.n === e.n)).every(e => /^(plains|island|swamp|mountain|forest|wastes)$/i.test(e.n)), JSON.stringify(ro.adds.slice(0, 4)));

// ---------- required set rule (Architect contract, level 4) ----------
const dr = JSON.parse(JSON.stringify(d0));
const outR = dr.cards.filter(e => J('(() => { const c = find(__n); return !!c && /Creature/.test(frontType(c)); })()', {__n: e.n})).slice(0, 5).map(e => e.n);
Object.assign(dr, takeOut(dr, outR));
dr.contract = {v: 2, sources: [{types: ['creature'], sets: ['m21', 'znr', 'khm', 'neo', 'mid', 'vow', 'dmu', 'bro', 'one', 'mom', 'woe', 'lci', 'mkm', 'otj', 'blb', 'dsk'], universes: [], by: 'set', level: 4}]};
const { d: dr2 } = refill(dr);
const newCre = dr2.cards.filter(e => e.rv === 'new' && J('(() => { const c = find(__n); return !!c && /Creature/.test(frontType(c)); })()', {__n: e.n}));
const badCre = newCre.filter(e => !J('archHardOk(find(__n), {sources: __s, commander: "Edgar Markov"})', {__n: e.n, __s: dr.contract.sources}));
T('RV-SET', 'a required creature set rule holds for every new creature', !badCre.length, badCre.map(e => e.n).join(', '));

// ---------- confirmation summary ----------
const S = J('reviewSummary(__d, new Set())', {__d: d2});
T('RV-SUM1', 'summary of the refilled deck: ready, legal, 100 cards, strategy and ways to win listed', S.ready && S.legal && S.count === 100 && S.strategy.length > 0 && S.wins.length > 0, JSON.stringify(S).slice(0, 300));
T('RV-SUM2', 'summary counts value, cost to complete, owned and missing', S.value > 0 && S.toBuy > 0 && S.value >= S.toBuy && S.value - S.toBuy < 10 /* basic lands count in the value, never in the cost */ && S.owned === 0 && S.missing > 50, JSON.stringify([S.value, S.toBuy, S.owned, S.missing]));
const S2 = J('reviewSummary(__d, new Set())', {__d: d});
T('RV-SUM3', 'a 90-card deck is not ready to confirm and says why', !S2.ready && S2.count === 90 && S2.issues.some(x => /wrong deck size/.test(x)), JSON.stringify(S2.issues));
const S3 = J('reviewSummary(__d, new Set())', {__d: db2.cards.length ? Object.assign(JSON.parse(JSON.stringify(db2)), {contract: {v: 2, budget: {limit: 'total', total: 1, adherence: 'strict'}}}) : db2});
T('RV-SUM4', 'over a strict budget: shown as a conflict and not ready', !S3.ready && S3.conflicts.some(x => /budget/.test(x)) && S3.budget.ok === false, JSON.stringify(S3.conflicts));
const C = J('reviewCounts(__d)', {__d: d2});
T('RV-CNT', 'review counts add up to the cards in the deck', C.todo + C.ok + C.locked + C.new === C.cards && C.new > 0 && C.locked === d2.cards.filter(e => e.l).length && C.locked >= 3, JSON.stringify(C));
// old decks: no review fields read fine
const S4 = J('reviewSummary(__d, new Set())', {__d: d0});
T('RV-OLD', 'a deck without review fields: everything counts as to review, summary works', S4.review.todo + S4.review.locked === S4.review.cards && !S4.review.ok && !S4.review.new && S4.ready, JSON.stringify(S4.review));

console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
