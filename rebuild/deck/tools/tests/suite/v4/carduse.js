// Health's Card use check (engine/carduse.js; owner, 28 Dec: "Playtesting should also looks for cards that don't get used or conflict a
// gameplan and flag them as health issues"). node v4/carduse.js ../candidate
const path = require('path');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
let bad = 0;
const T = (id, ok, info) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + (info ? ' · ' + info : '')); };
// a new deck of the commander with a plan the player picked; then the reading with cards put in for basic lands
const deck = (cmd, aims) => {
  H.edh(cmd);
  Object.assign(X, {__c: cmd, __a: aims});
  run(`globalThis.__d = (() => { const d = {id: 'u', name: 'u', format: 'commander', commander: '', tier: 'apex', aims: [], tribe: '', colors: [], cards: [], dismissed: [], src: 'generated'};
    setCommander(d, __c); d.aims = __a; d.aimAuto = false; genDeck(d, [], null, new Set(), 'apex'); return d; })()`);
};
const read = (add, seed) => {
  Object.assign(X, {__add: add || [], __s: seed || 11});
  return JSON.parse(run(`(() => { const u = JSON.parse(JSON.stringify(__d)), s0 = CU.seed; __add.forEach(n => { if (!entryOf(u, n)) { const b = u.cards.filter(e => isBasic(e.n)).sort((a, b) => b.q - a.q)[0]; cutCard(u, b.n, 1); addCard(u, n, 1); } });
    CU.seed = __s; try { return JSON.stringify(Object.assign(cardUse0(u), {names: u.cards.map(e => e.n)})); } finally { CU.seed = s0; } })()`));
};
const has = (r, n) => r.list.find(x => x.n === n);
deck('Ghoulcaller Gisa', ['reanimator', 'sacrifice']);
const a0 = read(), dud = ['Goblin Chieftain', "Ajani's Pridemate", "Enchantress's Presence", 'Rest in Peace', "Grafdigger's Cage"],
  // held on purpose, a staple, a conflict only you decide, and lines the games can't follow
  fine = ['Hero\'s Downfall', 'Toxic Deluge', 'Sol Ring', 'Imp\'s Mischief', 'Relic of Progenitus', 'Animate Dead', 'Village Rites', 'Rhystic Study'];
const a = read(dud.concat(fine));
T('CARDUSE-01 a card with nothing to work with is flagged, with what it needs', ['Goblin Chieftain', "Ajani's Pridemate", "Enchantress's Presence"].every(n => has(a, n) && has(a, n).why === 'need' && has(a, n).say && has(a, n).rate >= 0.5), a.list.map(x => x.n + ' ' + x.why + ' ' + x.rate.toFixed(2)).join('; '));
T('CARDUSE-02 a card that shuts off the picked plan is a conflict', ['Rest in Peace', "Grafdigger's Cage"].every(n => has(a, n) && has(a, n).why === 'clash' && /\d/.test(has(a, n).say)));
T('CARDUSE-03 removal, wipes, staples, tricks and cards that work here are not flagged', !fine.some(n => has(a, n)), fine.filter(n => has(a, n)).join());
T('CARDUSE-04 the new deck itself has none', !a0.list.length && a0.read > 0, a0.list.map(x => x.n).join() + ' judged ' + a0.read + ', held ' + a0.hold + ', not followed ' + a0.open);
const rates = L => { const r = read(L).rate; return Object.keys(r).sort().map(n => n + r[n]).join(); };
const s = [11, 12, 13].map(k => read(dud, k)), spread = Math.max(...Object.keys(s[0].rate).map(n => { const L = s.map(r => r.rate[n]); return Math.max(...L) - Math.min(...L); }));
T('CARDUSE-05 other shuffles say the same; the same deck in another order reads the same', new Set(s.map(r => r.list.map(x => x.n).sort().join())).size === 1 && spread <= 0.15 && rates(dud) === rates(dud.slice().reverse()), 'widest ' + spread.toFixed(2));
run('__d.aims = ["edh:zombies"]');
T('CARDUSE-06 no conflict without the plan it would shut off', !['Rest in Peace', "Grafdigger's Cage"].some(n => (has(read(dud), n) || {}).why === 'clash'));
// (with UP.hUse on) the last step of a build takes such a card out for one of the plan, every other check as it was
run('__d.aims = ["reanimator", "sacrifice"]');
const f = JSON.parse(run(`(() => { UP.hUse = 1; const d = JSON.parse(JSON.stringify(__d)), off = d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land && !tags(find(e.n)).roles.size && !planCard(find(e.n), d))[0] || d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land)[0]; cutCard(d, off.n, 1); addCard(d, "Grafdigger's Cage", 1);
  const G = healthGap(d), n0 = analyze(d).size, L = useFix(d, {own: new Set(), cap: deckCost(d) + 1}); return JSON.stringify({L, ok: gapHolds(G, healthGap(d)) && analyze(d).size === n0, left: cardUse0(d).list.length, on: L.every(x => planCard(find(x.add), d))}); })()`));
T('CARDUSE-07 a build swaps it for a card of the plan', f.L.length === 1 && f.L[0].cut === "Grafdigger's Cage" && f.ok && !f.left && f.on, JSON.stringify(f));
// cards that only exile opponents' creatures stand in the way of taking them from graveyards; a card that gives back what it exiles is
// one of the plan's own (owner, 28 Dec: "The darkness crystal is perfect for this deck")
const rob = ['Supper for Spiders', 'Shark Shredder, Killer Clone'], ley = 'Leyline of the Void', back = ['The Darkness Crystal', 'Dauthi Voidwalker', 'Gisa, Glorious Resurrector'];
const r8 = read([ley].concat(rob, back));
T('CARDUSE-08 only exiling opponents\u2019 creatures is a conflict when two cards need their graveyards; giving them back never is', has(r8, ley) && !back.some(n => has(r8, n)) && !has(read([ley, 'Reanimate', 'Animate Dead', 'Necromancy']), ley), r8.list.map(x => x.n).join('; '));
console.log('carduse:', bad ? bad + ' FAILED' : 'all pass');
