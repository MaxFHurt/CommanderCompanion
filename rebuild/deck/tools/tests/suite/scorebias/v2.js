const g = (s, K) => Math.min(1, s[2] / K), fit = s => Math.max(0, Math.min(1, 3 * s[6]));
const shown = (pw, sp, ex) => s => { const S1 = (1 - pw) * s[5] + pw * s[2], b2 = 0.65 * S1 + 0.35 * fit(s); return Math.pow(Math.max(b2, sp * s[5]), ex); };
module.exports = { old: s => s[1] ? 1 : s[0],
  S0: s => s[5], 'q|S0': s => s[1] ? 1 : Math.max(s[0], s[5]), 'q+S0': s => s[1] ? 1 : 0.5 * s[0] + 0.5 * s[5],
  'shown(now)': shown(0.7, 0.7, 2), 'shown^1': shown(0.7, 0.7, 1), 'shown pw.5': shown(0.5, 0.7, 2), 'shown pw0': shown(0, 0.7, 2), 'shown sp0': shown(0.7, 0, 2), 'shown sp1': shown(0.7, 1, 2),
  'q.5+inc.25+S0.25': s => s[1] ? 1 : 0.5 * s[0] + 0.25 * g(s, 0.5) + 0.25 * s[5],
  'q.7+inc.3': s => s[1] ? 1 : 0.7 * s[0] + 0.3 * g(s, 0.5), 'q.85+inc.15': s => s[1] ? 1 : 0.85 * s[0] + 0.15 * g(s, 0.5) };
