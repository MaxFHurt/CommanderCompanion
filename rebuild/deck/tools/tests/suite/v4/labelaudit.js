// Label audit (owner, 13 Dec: "Make sure cards are labeled correctly ... avoid situations where players miss cards that could
// be key to a strategy by filtering them out incorrectly"). For each strategy the app offers, EDHREC's tag page for it
// (json.edhrec.com/pages/tags/<slug>.json, TAG_OF) lists the cards decks of that strategy play, with synergy (how much more
// they play it than other decks). Key cards: synergy >= KEY (default 0.15). Staples: synergy <= 0.02 and in at least 15% of
// those decks (played everywhere, not for the strategy). For each strategy:
//   found   key cards our label gives the strategy (matchAim >= 0.7, or its game-plan twin planAim >= 0.7), as filters would
//   strict  only when engine/planfit.js has pfLoose (a tighter reading tried 13 Dec and dropped: it hid 109 real key cards); else = found
//   false   staples our label gives the strategy (they would show up under a filter for it)
// Missed key cards are listed, so each can be checked by hand.
// Usage (from proto/tests): TAGS=<folder of tag pages> node v4/labelaudit.js ../candidate [theme] > report.txt
//   ALL=1 keeps lands, mana producers (left out by default: their synergy is the colours')   KEY=0.15   STRICT=0.4   LIST=12 (missed cards shown per strategy)
const path = require('path'), fs = require('fs');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const TAGS = process.env.TAGS || path.resolve(__dirname, '../../data2/tags'), KEY = +process.env.KEY || 0.15, ST = +process.env.STRICT || 0.4, LIST = +(process.env.LIST || 12);
const only = process.argv[3] || '';
if (process.env.UP) { X.__up = JSON.parse(process.env.UP); run('Object.assign(UP, __up)'); }   // e.g. UP='{"labFix":1}'
const TAG_OF = JSON.parse(run('JSON.stringify(TAG_OF)')), TWIN = JSON.parse(run('JSON.stringify(PLAN_TWIN)'));
run(`EDH={key:'',map:null,decks:0,state:'fail'}`);
const tot = {key: 0, found: 0, strict: 0, staples: 0, fals: 0, falsS: 0};
console.log('strategy        key  found  strict | staples false strict | missed key cards');
for (const k of Object.keys(TAG_OF)) {
  if (only && k !== only) continue;
  const f = path.join(TAGS, TAG_OF[k] + '.json');
  if (!fs.existsSync(f)) continue;
  const J = JSON.parse(fs.readFileSync(f, 'utf8')), seen = new Map();
  // the strategy's commanders are left out (they lead it, they are not cards in the 99), and so are lands and mana producers:
  // their synergy comes from the colours these decks share, not from the strategy (Watery Grave for control)
  const cmdrs = new Set();
  for (const l of J.container.json_dict.cardlists) if (/commanders/.test(l.tag)) for (const c of l.cardviews) cmdrs.add(c.name);
  for (const l of J.container.json_dict.cardlists)
    if (!/commanders/.test(l.tag)) for (const c of l.cardviews) if (c.potential_decks && !cmdrs.has(c.name)) seen.set(c.name, {syn: c.synergy || 0, inc: c.num_decks / c.potential_decks});
  const key = [...seen].filter(([, v]) => v.syn >= KEY).map(([n]) => n),
    stap = [...seen].filter(([, v]) => v.syn <= 0.02 && v.inc >= 0.15).map(([n]) => n);
  const plan = Object.keys(TWIN).find(p => TWIN[p] === k);
  X.__k = k; X.process_all = !!process.env.ALL; X.__plan = plan ? 'plan:' + plan : ''; X.__key = key; X.__stap = stap; X.__st = ST;
  const R = JSON.parse(run(`(() => {
    const lab = (c, strict) => { let m = matchAim(c, __k, '') || 0; if (strict && m && typeof pfLoose === 'function' && pfLoose(c, __k)) m *= __st; const p = __plan ? planAim(c, __plan) || 0 : 0; return Math.max(m, p) >= 0.7; };
    const cs = L => L.map(n => find(n)).filter(c => c && !isBasic(c.n) && (process_all || (!tags(c).land && !tags(c).roles.has('ramp'))));
    const K = cs(__key), S = cs(__stap);
    return JSON.stringify({key: K.length, found: K.filter(c => lab(c, 0)).length, strict: K.filter(c => lab(c, 1)).length, missed: K.filter(c => !lab(c, 0)).map(c => c.n), lost: K.filter(c => lab(c, 0) && !lab(c, 1)).map(c => c.n),
      staples: S.length, fals: S.filter(c => lab(c, 0)).map(c => c.n), falsS: S.filter(c => lab(c, 1)).map(c => c.n)});
  })()`));
  const pc = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-');
  console.log(k.padEnd(14), String(R.key).padStart(4), pc(R.found, R.key).padStart(6), pc(R.strict, R.key).padStart(7), '|', String(R.staples).padStart(6), String(R.fals.length).padStart(5), String(R.falsS.length).padStart(6), '|', R.missed.slice(0, LIST).join(', '));
  if (R.lost.length) console.log('   strict reading loses:', R.lost.join(', '));
  if (R.fals.length) console.log('   staples labelled ' + k + ':', R.fals.join(', ') + (R.falsS.length < R.fals.length ? '  (strict keeps: ' + (R.falsS.join(', ') || 'none') + ')' : ''));
  tot.key += R.key; tot.found += R.found; tot.strict += R.strict; tot.staples += R.staples; tot.fals += R.fals.length; tot.falsS += R.falsS.length;
}
console.log('\nALL key cards', tot.key, 'found', tot.found, '(' + Math.round((100 * tot.found) / tot.key) + '%) strict', tot.strict, '| staples', tot.staples, 'labelled', tot.fals, 'strict', tot.falsS);
