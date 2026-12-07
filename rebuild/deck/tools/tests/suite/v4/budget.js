// Realistic budgets (owner, 6 Dec 22:34: "minimum deck cost should be realistic. If a player can't afford the deck guide them to
// one they can or offer them the choice to generate the cheapest possible deck according to the gameplan").
// Usage (from proto/tests): node v4/budget.js ../candidate      One line per check; "N passed, M failed".
const L = require('../v4reg/lib.js')(process.argv[2] || '../candidate'), run = L.run, X = L.X;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(8) + ' ' + what + (info ? ' — ' + String(info).slice(0, 500) : '')); };
const KB = (total) => { const k = run('archNew("balanced")'); Object.assign(k.budget, {limit: 'total', total, adherence: 'strict'}); return k; };
const CORE = ['Sol Ring', 'Arcane Signet', 'Command Tower'];
const floor = run('ARCH_FLOOR'), rows = [];
let okAll = true;
for (const n of ["Atraxa, Praetors' Voice", 'Ghalta, Primal Hunger', 'Edgar Markov', 'Peter Parker // Amazing Spider-Man', 'Urza, Lord High Artificer']) {
  const cp = run('find(' + JSON.stringify(n) + ').p'), g = L.gen(n, {tier: 'apex', contract: KB(1)}), B = g.d.archLast.budget;
  const rest = Math.round((B.cost - cp) * 100) / 100, lost = CORE.filter(x => !g.d.cards.some(e => e.n === x));
  X.__k = Object.assign(KB(1), {commander: n}); const min = run('archMinCost(__k)');
  rows.push(n.split(',')[0] + ': $' + B.cost.toFixed(2) + ' (commander $' + cp + ', rest $' + rest + ', estimate $' + min.toFixed(2) + ', over $' + B.over + ', lost ' + (lost.join('/') || 'none') + ', ' + L.count(g.d) + ' cards)');
  if (!(B.over > 0 && rest >= floor - 2 && rest <= floor + 5 && !lost.length && L.count(g.d) === 100)) okAll = false;
}
T('BUD-01', 'an impossible strict budget builds the cheapest deck that follows the plan, the other cards cost close to the estimate (never full price); staples kept', okAll, rows.join('; '));
{
  X.__k = Object.assign(KB(15), {commander: "Atraxa, Praetors' Voice"});
  const ch = run('archCheaper(__k, 5)'), atr = run('find("Atraxa, Praetors\' Voice").ci.slice().sort().join("")');
  X.__n = ch.map(x => x.n);
  const bad = run('__n.filter(n => { const c = find(n); return !canLead(c) || c.p > 3.75 || !c.ci.every(x => ' + JSON.stringify(atr) + '.includes(x)) || c.ci.length < 3; })');
  T('BUD-02', 'cheaper commanders for Atraxa at $15: same colours or all but one, at most a quarter of the budget, sharing a plan', ch.length > 0 && !bad.length, JSON.stringify(ch));
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
