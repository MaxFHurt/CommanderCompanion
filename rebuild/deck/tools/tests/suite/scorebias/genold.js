const path = require('path'), fs = require('fs');
const L = require('../v4reg/lib.js')(path.resolve('../../candidate'));
L.run('Object.assign(UP, {ledger: 0, stratOpt: 0, stratPayN: 0, rampFloor: 0})');
const R = JSON.parse(fs.readFileSync('decks4.json'));
for (const k of Object.keys(R)) { const [n, how] = k.split('|'); if (how !== 'data') continue; const g = L.gen(n, {edh: false}); R[n + '|noold'] = {d: g.d}; console.log(n, g.ms, g.d.aims.join(',')); }
fs.writeFileSync('decks5.json', JSON.stringify(R));
