// Buy List price-jump flags (ui/pricewatch.js pwFlag, pwTotal): a rise or drop is flagged only at 20% and at least $2;
// the whole list's change counts only cards with both prices. Offline.
// Usage: node v4/pricewatch.js        Prints one line per check and "N passed, M failed"; exits 1 on any failure.
const path = require('path');
const W = require(process.argv[2] ? path.resolve(process.argv[2], 'ui/pricewatch.js') : path.resolve(__dirname, '../../../../ui/pricewatch.js'));
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(8) + ' ' + what + (ok ? '' : ' — ' + JSON.stringify(info))); };
const f = (a, b) => W.pwFlag(a, b);
T('PW-01', '$10 -> $12.50 (+25%, +$2.50): up', JSON.stringify(f(10, 12.5)) === JSON.stringify({kind: 'up', d: 2.5, pct: 25}), f(10, 12.5));
T('PW-02', '$10 -> $11.90 (+19%): no flag', f(10, 11.9) === null, f(10, 11.9));
T('PW-03', '$4 -> $5.60 (+40% but only $1.60): no flag', f(4, 5.6) === null, f(4, 5.6));
T('PW-04', 'exactly 20% and $2 ($10 -> $12): up', (f(10, 12) || {}).kind === 'up', f(10, 12));
T('PW-05', '$30 -> $22 (−27%, −$8): cheaper now', JSON.stringify(f(30, 22)) === JSON.stringify({kind: 'down', d: 8, pct: 27}), f(30, 22));
T('PW-06', '$50 -> $45 (−$5 but −10%): no flag', f(50, 45) === null, f(50, 45));
T('PW-07', 'no price recorded yet: nothing (no past price made up)', f(null, 12) === null && f(undefined, 12) === null, f(null, 12));
T('PW-08', 'no price today: nothing', f(10, null) === null);
T('PW-09', '$0 -> $3: up, no percentage', JSON.stringify(f(0, 3)) === JSON.stringify({kind: 'up', d: 3, pct: null}), f(0, 3));
const t = W.pwTotal([{was: 10, now: 12.5, q: 2}, {was: 30, now: 22, q: 1}, {was: null, now: 5, q: 1}, {was: 4, now: 4.2, q: 1}]);
T('PW-10', 'whole-list change: 2×(+2.50) − 8 + 0.20 = −$2.80, three cards tracked, one up and one down', JSON.stringify(t) === JSON.stringify({d: -2.8, n: 3, up: 1, down: 1}), t);
T('PW-11', 'empty list: nothing tracked', JSON.stringify(W.pwTotal([])) === JSON.stringify({d: 0, n: 0, up: 0, down: 0}));
const n = res.filter(Boolean).length; console.log(n + ' passed, ' + (res.length - n) + ' failed'); process.exit(res.length - n ? 1 : 0);
