// Every generated deck starts healthy (owner, 28 Dec: "Don't just patch this and limp along. Fix it"): builds decks the way the
// Generate window does (Architect contract, Apex price level, a total budget or none, a Stay on theme level) and reads every
// health check the Health tab shows. One JSON line a deck: h = the checks below Good, good = those that read Good, not Great; the last line
// counts the decks with any check below Good.
// Usage (from proto/tests): node v4/genhealth.js ../candidate <commander slug,…>
//   BUDGETS=0,100,250 (0 = none)   THEMES=0,1,2,3,4   PRESETS=balanced   NOEDH=1 (no play data)   UP='{"…":0}'   POWER=1   CARDS=1
//   OWN=<n> (the player owns every n-th of the 4,000 most played cards; they come first)   BRACKET=1-5
//   ONLY_OWN=1 (nothing but owned cards)   SETS=spm,mar (creatures only from these sets)
const path = require('path'), fs = require('fs'), zlib = require('zlib');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run, SD = path.join(__dirname, '../strength'), E = process.env;
const list = (v, d) => (v || d).split(',');
const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(SD + '/strength.json.gz')));
if (E.UP) { X.__up = JSON.parse(E.UP); run('Object.assign(UP, __up)'); }
// the Health tab's own levels (ui/health.js hpLevel): Good and Great are healthy, Okay and Bad are not
run(/^function hpLevel[\s\S]*?^}/m.exec(fs.readFileSync(path.join(path.resolve(process.argv[2] || '../candidate'), 'ui/health.js'), 'utf8'))[0]);
let n = 0, bad = 0;
for (const slug of process.argv[3].split(',')) {
  const sf = SD + '/strength/' + slug + '.json';
  blob.cmd = fs.existsSync(sf) ? {[slug]: JSON.parse(fs.readFileSync(sf, 'utf8'))} : {};
  X.__blob = blob;
  run('useStrength(__blob)');
  X.__slug = slug;
  const name = run(`(LIB.find(c => (c.t || '').includes('Legendary') && c.n.split(' // ')[0].toLowerCase().normalize('NFD').replace(/[^a-z0-9 -]/g, '').trim().replace(/\\s+/g, '-') === __slug) || {}).n`);
  run(`EDH = {key: '', map: null, decks: 0, state: 'fail'}`);
  if (!name) { console.log('SKIP', slug); continue; }
  if (!E.NOEDH) H.edh(name);
  for (const preset of list(E.PRESETS, 'balanced')) for (const bud of list(E.BUDGETS, '0,100,250')) for (const th of list(E.THEMES, '1,2,4')) {
    Object.assign(X, {__n: name, __p: preset, __b: +bud, __th: +th, __pw: !!E.POWER, __own: +E.OWN || 0, __br: +E.BRACKET || 0, __oo: !!E.ONLY_OWN, __sets: E.SETS ? E.SETS.split(',') : []});
    const t0 = Date.now(), r = JSON.parse(run(`(() => {
      const d = {id: 'g', name: 'g', format: 'commander', commander: '', tier: 'apex', aims: [], tribe: '', colors: [], aimLocked: false, cards: [], dismissed: [], auto: 'commander', src: 'generated'};
      setCommander(d, __n);
      const ea = (EDH.key === d.commander && EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug).filter(a => (EDH.tmap || {})[a.slice(4)]);
      if (ea.length) { d.aims = ea; d.aimAuto = true; }
      if (__th >= 1) d.themeFirst = true;
      d.upSet = Object.assign({}, UPSET_DEF, {theme: __th});
      const k = (d.contract = archNew(__p));
      k.commander = d.commander; k.combos = {mode: 'wanted', level: 3, auto: true}; k.budget.level = 'apex';
      Object.assign(k.budget, __b ? {limit: 'total', total: __b, adherence: 'flexible'} : {limit: 'unlimited', total: null});
      if (__br) k.bracket = __br;
      if (__oo) k.collection.level = 4;
      if (__sets.length) k.sources = [{types: ['creature'], sets: __sets, universes: [], by: 'set', level: 4}];
      const own = new Set(__own ? LIB.filter(c => c.r && c.r < 4000).filter((c, i) => i % __own === 0).map(c => c._n) : []);
      genDeck(d, [], __own ? own : null, own, 'apex');
      const rows = x => { const A = analyze(x), e = evaluateDeck(x); return deckHealth(x, A, e).map(y => Object.assign(y, {lv: hpLevel(y, x, A, e)})).filter(y => y.s !== 'good'); },
        read = x => rows(x).filter(y => (y.lv === 'okay' || y.lv === 'bad' || y.k === 'Legal') && (UP.hOver || y.side !== 'over')).filter(y => y.k !== 'Main plan' || UP.planFill).map(y => y.k + ' ' + y.t)
          .concat(UP.hUse ? cardUse(x).list.filter(y => !entryOf(x, y.n).l).map(y => 'Card use ' + y.n) : []),
        h0 = read(d), go = !__b && EDH.key === d.commander && EDH.state === 'ok' && EDH.decks > 0 && !__own;
      if (go) genFinish(d, 'apex', new Set(), own);
      return JSON.stringify({h0: go ? h0 : undefined, h: read(d), good: rows(d).filter(y => y.lv === 'good').map(y => y.k + ' ' + y.t), pw: __pw ? goalPower(d) : undefined, cost: deckCost(d, own), n: d.cards.reduce((s, y) => s + y.q, 0), core: [...CORE].filter(n => entryOf(d, n)).length, bad: validateDeck(d), fin: d.healthFin, cards: d.cards.map(y => y.n + '×' + y.q)}); })()`));
    if (!E.CARDS) delete r.cards;
    n++; if (r.h.length) bad++;
    console.log(JSON.stringify(Object.assign({cmd: slug, preset, bud: +bud, th: +th}, r, {s: Math.round((Date.now() - t0) / 1000)})));
  }
}
console.log('genhealth:', bad, 'of', n, 'unhealthy');
