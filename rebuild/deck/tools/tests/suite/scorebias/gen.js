// generate the benchmark decks once (with and without the commander's play data) and save them
const path = require('path'), fs = require('fs');
const L = require('../v4reg/lib.js')(path.resolve(process.argv[2] || '../../candidate')); if (process.env.UP) { L.X.__up = JSON.parse(process.env.UP); L.run('Object.assign(UP, __up)'); }
const B = ['Peter Parker // Amazing Spider-Man','Korvold, Fae-Cursed King','Oloro, Ageless Ascetic','Tatyova, Benthic Druid','Anje Falkenrath',"Atraxa, Praetors' Voice",'Kozilek, the Great Distortion','Jodah, the Unifier'];
const out = process.argv[3] || 'decks.json', only = (process.argv[4] || '').toLowerCase();
const R = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {};
for (const n of B) { if (only && !n.toLowerCase().includes(only)) continue;
  for (const edh of [true, false]) { const k = n + '|' + (edh ? 'data' : 'nodata'); if (R[k]) continue;
    const g = L.gen(n, {edh}); R[k] = {d: g.d, ms: g.ms, fin: g.fin}; fs.writeFileSync(out, JSON.stringify(R)); console.log(k, g.ms, L.count(g.d)); } }
