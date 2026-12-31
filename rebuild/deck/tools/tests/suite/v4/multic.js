// Decks that need several colours at once (owner, 31 Dec): the commander's repeated action is read from its text, lands that make two or
// more of the colours are told from those that need help, and builds, land fixes and ramp lead with them. Usage: node v4/multic.js [engineDir]
const path = require('path'), H = require('../h.js')(path.resolve(process.argv[2] || path.join(__dirname, '../../candidate'))), {run} = H;
let bad = 0, n = 0;
const ok = (t, c, x) => { n++; if (!c) bad++; console.log((c ? 'pass ' : 'FAIL ') + t + (c ? '' : ' ' + (x || ''))); };
run("EDH={key:'',map:null,decks:0,state:'fail'}");
run(`var mk = (cmd, tier) => { const d = {id: 'm' + cmd, name: 'm', format: 'commander', commander: '', tier: tier || 'apex', aims: [], tribe: '', colors: [], cards: [], dismissed: []}; setCommander(d, cmd); return d; }`);
const act = c => JSON.parse(run(`JSON.stringify((keyActions(find(${JSON.stringify(c)}))[0]) || null)`));
const pp = act('Peter Parker // Amazing Spider-Man');
ok('MC-01 web-slinging is the key action: {G}{W}{U}, three mana', pp && pp.cost === '{G}{W}{U}' && pp.mv === 3 && pp.how === 'gives', JSON.stringify(pp));
const jo = act('Jodah, Archmage Eternal'), lg = act('The Locust God');
ok('MC-02 an alternative cost and an activated ability count too', jo && jo.cols.length === 5 && jo.how === 'instead' && lg && lg.cols.join('') === 'UR', JSON.stringify([jo, lg]));
ok('MC-03 one colour, or no action, asks for nothing', run(`multiNeed(mk('Zurgo Stormrender')) === 0 && multiNeed(mk('Ghalta, Primal Hunger')) === 0 && multiNeed(mk('Peter Parker // Amazing Spider-Man')) === 1`));
ok('MC-04 real duals count; lands that need help do not', run(`['Command Tower', 'Hallowed Fountain', 'Adarkar Wastes', 'Sunpetal Grove', 'Flooded Strand', 'Mana Confluence'].every(n => multiLand(find(n), ['W', 'U', 'G'])) && !["Survivors' Encampment", 'Spire of Industry', 'Hidden Grotto', 'Demolition Field', 'Plains', 'Otawara, Soaring City'].some(n => multiLand(find(n), ['W', 'U', 'G']))`));
for (const t of ['apex', 'budget']) {
  const r = JSON.parse(run(`(() => { const c = 'Peter Parker // Amazing Spider-Man', out = {}, k0 = UP.multiC;
    for (const k of [0, k0]) { UP.multiC = k; const d = mk(c, '${t}'); LIB.filter(x => !tags(x).land && x.cmd && x.r && x.r < 1500 && x.ci.length && x.ci.every(z => 'GWU'.includes(z))).slice(0, 64).forEach(x => addCard(d, x.n, 1));
      const L = manaBase(d, 35); out[k ? 'on' : 'off'] = {n: L.reduce((a, x) => a + x.q, 0), basics: L.filter(x => isBasic(x.n)).reduce((a, x) => a + x.q, 0), kinds: L.filter(x => isBasic(x.n)).length}; }
    UP.multiC = k0; return JSON.stringify(out); })()`));
  ok('MC-05 ' + t + ': fewer basics, one of each kept, the same number of lands', r.on.n === 35 && r.off.n === 35 && r.on.basics < r.off.basics && r.on.kinds === 3, JSON.stringify(r));
}
const f = JSON.parse(run(`(() => { const d = mk('Peter Parker // Amazing Spider-Man', 'budget'); LIB.filter(x => !tags(x).land && x.cmd && x.r && x.r < 2500 && x.ci.every(z => 'GWU'.includes(z))).slice(0, 73).forEach(x => addCard(d, x.n, 1)); addCard(d, 'Plains', 9); addCard(d, 'Island', 9); addCard(d, 'Forest', 8);
  const id = ctxOf(d).ident, P = landFixPlans(d, {}), o = P.plans[0], S = fixSwaps(d, 'landsUp', {n: 7, plan: true}), R = fixSwaps(d, 'ramp', {n: 4, plan: true});
  return JSON.stringify({plan: o.id, gap: P.gap, lands: o.lands.map(x => x.n), nb: o.nb, multi: o.lands.every(x => multiLand(find(x.n), id)), cheap: o.lands.every(x => (find(x.n).p || 0) < 3), pull: o.cuts.length, swaps: S.map(p => p.add), swapsOk: S.length === 7 && S.every(p => multiLand(find(p.add), id)), ramp: R.map(p => p.add), rampOk: R.filter(p => deckCols(find(p.add), id) >= 2).length >= 2, up: multiLandSwaps(d).map(x => x.cut + ' ' + x.adds.length)}); })()`));
ok('MC-06 short of lands: multicolor lands lead, within the deck\'s price level', f.plan === 'multi' && f.multi && f.cheap && f.lands.length + f.nb === f.gap && f.swapsOk, JSON.stringify(f));
ok('MC-07 ramp that makes two or more of the colours leads its fix', f.rampOk, JSON.stringify(f.ramp));
ok('MC-08 Upgrades: each basic the deck can spare has multicolour lands to take its place', f.up.length === 3 && f.up.every(x => +x.split(' ')[1] > 3), JSON.stringify(f.up));
console.log('multic ' + (n - bad) + '/' + n + (bad ? ' FAIL' : ''));
