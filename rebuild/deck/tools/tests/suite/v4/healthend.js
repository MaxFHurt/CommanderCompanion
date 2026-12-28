// The last health check on generated decks (UP.hEnd, engine/goal.js genFinish): builds each deck once, then finishes it with the
// check off and on, and compares health, power, staples, price and the cards that differ.
// Usage (from proto/tests): node v4/healthend.js ../candidate <commander slug,…>   TIERS=apex,mid,budget THEMES=1,4
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run, SD = path.join(__dirname, '../strength');
const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(SD + '/strength.json.gz')));
blob.cmd = {};
for (const slug of process.argv[3].split(',')) {
  blob.cmd[slug] = JSON.parse(fs.readFileSync(SD + '/strength/' + slug + '.json', 'utf8'));
  X.__blob = blob;
  run('useStrength(__blob)');
  X.__slug = slug;
  const name = run(`(LIB.find(c => (c.t || '').includes('Legendary') && c.n.split(' // ')[0].toLowerCase().normalize('NFD').replace(/[^a-z0-9 -]/g, '').trim().replace(/\\s+/g, '-') === __slug) || {}).n`);
  if (!name || !H.edh(name)) { console.log('SKIP', slug, name); continue; }
  for (const tier of (process.env.TIERS || 'apex,mid,budget').split(',')) for (const th of (process.env.THEMES || '1,4').split(',')) {
    Object.assign(X, {__n: name, __t: tier, __th: +th});
    const t0 = Date.now(), r = JSON.parse(run(`(() => {
      const d = {id: 'g', name: 'g', format: 'commander', commander: '', tier: __t, aims: [], tribe: '', colors: [], aimLocked: false, cards: [], dismissed: [], auto: 'commander', themeFirst: __th > 1};
      setCommander(d, __n); if (__th === 4) d.stick = true;
      genDeck(d, [], false, new Set(), __t);
      const one = on => { UP.hEnd = on; const x = JSON.parse(JSON.stringify(d)), t1 = Date.now(); genFinish(x, __t, new Set(), new Set()); const ms = Date.now() - t1;
        const h = deckHealth(x, analyze(x), evaluateDeck(x)).filter(y => y.s === 'warn' || y.s === 'bad').map(y => y.k + ' ' + y.t);
        return {h, ms, pw: goalPower(x), cost: deckCost(x, new Set()), n: x.cards.reduce((s, y) => s + y.q, 0), core: [...CORE].filter(n => entryOf(x, n)).length, legal: !validateDeck(x).length, cards: x.cards.map(y => y.n + '×' + y.q)}; };
      const a = one(0), b = one(1), A = new Set(a.cards), B = new Set(b.cards);
      return JSON.stringify({a: Object.assign(a, {cards: 0}), b: Object.assign(b, {cards: 0}), out: [...A].filter(y => !B.has(y)), in: [...B].filter(y => !A.has(y))}); })()`));
    console.log(JSON.stringify(Object.assign({cmd: slug, tier, th}, r, {s: Math.round((Date.now() - t0) / 1000)})));
  }
}
