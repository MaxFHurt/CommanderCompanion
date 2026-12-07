const g = (s, K) => Math.min(1, s[2] / K);
module.exports = { old: s => s[1] ? 1 : s[0],
  'mx.5': s => s[1] ? 1 : Math.max(s[0], 0.5 * g(s, 0.5)),
  'mx.5+S0': s => s[1] ? 1 : Math.max(s[0], s[5], 0.5 * g(s, 0.5)),
  'mx.6+S0': s => s[1] ? 1 : Math.max(s[0], s[5], 0.6 * g(s, 0.5)),
  'mx.5/.3+S0': s => s[1] ? 1 : Math.max(s[0], s[5], 0.5 * g(s, 0.3)),
  'mx.4/.3+S0': s => s[1] ? 1 : Math.max(s[0], s[5], 0.4 * g(s, 0.3)),
  'q.85+inc.15': s => s[1] ? 1 : 0.85 * s[0] + 0.15 * g(s, 0.5),
  'nd q.85+fit.15': s => s[1] ? 1 : 0.85 * s[0] + 0.15 * s[3],
  'nd q.7+fit.3': s => s[1] ? 1 : 0.7 * s[0] + 0.3 * s[3],
  'nd mx fit.5': s => s[1] ? 1 : Math.max(s[0], 0.5 * s[3]),
  'nd mx eng.5': s => s[1] ? 1 : Math.max(s[0], 0.5 * Math.max(s[3], s[4])) };
