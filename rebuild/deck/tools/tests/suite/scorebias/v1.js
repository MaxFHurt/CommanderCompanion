const g = (s, K) => Math.min(1, s[2] / K); const V = { old: s => s[1] ? 1 : s[0] };
for (const a of [0.5, 0.65, 0.8, 1]) for (const K of [0.3, 0.5]) V['mx' + a + '/' + K] = s => s[1] ? 1 : Math.max(s[0], a * g(s, K));
for (const a of [0.2, 0.4]) V['ad' + a] = s => s[1] ? 1 : Math.min(1, s[0] + a * g(s, 0.5));
module.exports = V;
