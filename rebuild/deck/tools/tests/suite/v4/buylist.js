// V4 Buy List checks (owner, 6 Dec): Compare Options vs Export Confirmed Purchases (cartOf, engine/contract.js), TCGplayer
// Mass Entry lines "N Name [SET] number". Usage (from proto/tests): node v4/buylist.js ../candidate
const path = require('path');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
if (run('typeof cartOf') !== 'function') { console.log('FAIL BUY-00   cartOf is missing'); console.log('0 passed, 1 failed'); process.exit(1); }
const cart = (decks, owned, o) => { X.__a = decks; X.__b = owned; X.__o = o; return JSON.parse(JSON.stringify(run('cartOf(__a, __b, __o)'))); };
const deck = (id, cards, want, extra) => Object.assign({id, name: id, cards: cards.map(n => typeof n === 'string' ? {n, q: 1} : n), want}, extra || {});
// Owner's acceptance test: two decks each need one Sol Ring, one owned; a slot has two swap options, only one confirmed
const A = deck('A', ['Sol Ring', 'Llanowar Elves'], [{n: 'Sol Ring', q: 1, from: 'lack'}]);
const B = deck('B', ['Sol Ring', 'Elvish Mystic'], [{n: 'Sol Ring', q: 1, from: 'lack'}, {n: 'Arcane Signet', q: 1, pid: 'x', ps: 'Commander Masters', psc: 'cmm', pcn: '378'}],
  {buySnap: {at: '2026-12-06', groups: [{cut: 'Elvish Mystic', opts: [{n: 'Arcane Signet', q: 1, t: 'mid'}, {n: 'Mind Stone', q: 1, t: 'budget'}]}]}});
const r = cart([A, B], {'Sol Ring': 1});
const L = n => r.lines.find(x => x.n === n);
T('BUY-ACC', 'acceptance: exactly one Sol Ring and one chosen swap, printing kept, unchosen swap absent',
  r.lines.length === 2 && L('Sol Ring') && L('Sol Ring').q === 1 && L('Arcane Signet') && L('Arcane Signet').q === 1 && !L('Mind Stone') &&
  r.text.split('\n').includes('1 Arcane Signet [CMM] 378') && r.text.split('\n').includes('1 Sol Ring'), r.text + ' | ' + JSON.stringify(r.lines));
T('BUY-01', 'one deck alone: its own need minus owned (owned 1, needs 1: nothing)', cart([A], {'Sol Ring': 1}).lines.length === 0, JSON.stringify(cart([A], {'Sol Ring': 1})));
T('BUY-02', 'owning none: two decks need two', (cart([A, B], {}).lines.find(x => x.n === 'Sol Ring') || {}).q === 2);
T('BUY-03', 'owned copies are subtracted once, not per deck', (cart([A, B, deck('C', ['Sol Ring'], [{n: 'Sol Ring', q: 1}])], {'Sol Ring': 1}).lines.find(x => x.n === 'Sol Ring') || {}).q === 2);
T('BUY-04', 'cards in a deck but never confirmed are not in the cart', !cart([A, B], {}).lines.some(x => x.n === 'Llanowar Elves' || x.n === 'Elvish Mystic'));
T('BUY-05', 'cards marked bought are left out', !cart([Object.assign({}, B, {bought: ['Arcane Signet']})], {}).lines.some(x => x.n === 'Arcane Signet'));
T('BUY-06', 'basic lands are never in the cart', cart([deck('D', ['Forest'], [{n: 'Forest', q: 5}])], {}).lines.length === 0);
const t = cart([A, B], {}).text.split('\n');
T('BUY-07', 'every line is Mass Entry form "N Name" or "N Name [SET] number"', t.every(s => /^\d+ [^\[\]]+?( \[[A-Z0-9]+\]( [0-9A-Za-z★-]+)?)?$/.test(s)), t.join(' | '));
const f1 = cart([deck('E', [], [{n: 'Arcane Signet', q: 1, pid: 'y', ps: 'Some Set'}])], {}).lines[0];
T('BUY-08', 'a chosen printing without a set code is flagged, not replaced', f1 && f1.flag && !f1.set, JSON.stringify(f1));
const f2 = cart([deck('F', [], [{n: 'Sol Ring', q: 1, pid: 'z', ps: 'Secret Lair', psc: 'sld', pcn: '1011★'}])], {}).lines[0];
T('BUY-09', 'a special collector number is kept and flagged', f2 && f2.set === 'SLD' && f2.cn === '1011★' && /check/.test(f2.flag), JSON.stringify(f2));
const f3 = cart([deck('G', [], [{n: 'Sol Ring', q: 1, pid: 'p', ps: 'Promo', psc: 'pf24', pcn: '3'}])], {}).lines[0];
T('BUY-10', 'a promo set code is flagged', f3 && /promo/.test(f3.flag), JSON.stringify(f3));
const f4 = cart([deck('H', [], [{n: 'Sol Ring', q: 1, pid: 'f', ps: 'Commander Masters', psc: 'cmm', pcn: '410', f: 'foil'}])], {}).lines[0];
T('BUY-11', 'a foil choice is flagged (Mass Entry has no finish)', f4 && /foil/.test(f4.flag) && f4.set === 'CMM', JSON.stringify(f4));
const f5 = cart([deck('I', [], [{n: 'Arcane Signet', q: 1}])], {}).lines[0];
T('BUY-12', 'no printing chosen: name only, no flag', f5 && !f5.set && !f5.flag && cart([deck('I', [], [{n: 'Arcane Signet', q: 1}])], {}).text === '1 Arcane Signet', JSON.stringify(f5));
const o = cart([], {'Sol Ring': 0}, {other: [{n: 'Mana Crypt', q: 2}]});
T('BUY-13', 'cards for no deck count their own quantity', o.lines.length === 1 && o.lines[0].q === 2, JSON.stringify(o));
X.__w = [{n: 'Sol Ring', q: 1}]; const before = JSON.stringify(X.__w); run('cartOf([{cards:[],want:__w}], {})');
T('BUY-14', 'the cart reads the lists and never changes them', JSON.stringify(X.__w) === before);
const ok = res.filter(Boolean).length; console.log(ok + ' passed, ' + (res.length - ok) + ' failed'); process.exit(res.length - ok ? 1 : 0);
