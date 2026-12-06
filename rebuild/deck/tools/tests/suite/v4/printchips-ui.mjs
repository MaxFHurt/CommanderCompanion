// V4 Phase 08 browser checks: printing chips on Review rows, the theme version in the card window, switching, the
// "all of Marvel" widening, the printing pick under a strict budget and the Confirm & Save read-out (directive 24-25,
// scenario 14 in the app). ~1 min. Usage: [PW=…] [DCTEST=/home/user/dc-test/proto] [PORT=8792] node printchips-ui.mjs
// Serves rebuild/ (so deck/data/*.json is the real universe data). Scryfall is stood in for by the real rows in
// fixtures/universe-cards.json (prices as of the data build); every other host is blocked.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const PWP = [process.env.PW, '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright', 'playwright'].find(p => { try { return p && (p === 'playwright' || fs.existsSync(p)); } catch { return false; } });
const { chromium } = require(PWP);
const here = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(here, '../../../../..');
const DC = process.env.DCTEST || '/home/user/dc-test/proto', SNAP = DC + '/snapshot', PORT = process.env.PORT || '8792', BASE = 'http://127.0.0.1:' + PORT + '/';
const F = JSON.parse(fs.readFileSync(here + '/fixtures/universe-cards.json', 'utf8'));
const results = []; const ok = (c, id, what, info) => { results.push(c); console.log((c ? 'PASS' : 'FAIL').padEnd(6), id.padEnd(8), what, c ? '' : '— ' + String(info || '').slice(0, 500)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let srv = null; const up = async () => { try { return (await fetch(BASE + 'deck/index.html')).ok; } catch { return false; } };
if (!(await up())) { srv = cp.spawn('python3', ['-m', 'http.server', PORT, '--bind', '127.0.0.1'], {cwd: ROOT, stdio: 'ignore'}); for (let i = 0; i < 40 && !(await up()); i++) await sleep(200); }
if (!fs.existsSync(SNAP + '/cards.json.gz')) { console.log('FAIL   PUI-0    needs card data (set DCTEST)'); process.exit(1); }
const cards = zlib.gunzipSync(fs.readFileSync(SNAP + '/cards.json.gz')).toString();

// Scryfall stand-in from real rows: /cards/collection by set + number, /cards/search by oracle id (all printings of a card)
const rows = new Map();
const sfo = (r, name) => ({object: 'card', id: r.id, name, set: r.set, set_name: r.sn, collector_number: r.cn, released_at: r.at, rarity: r.rar, flavor_name: r.fl, prices: {usd: r.usd == null ? null : (r.usd / 100).toFixed(2)}});
F.spidey.forEach(r => rows.set(r.set + '/' + r.cn, sfo(r, r.name)));
Object.entries(F.prints).forEach(([n, a]) => a.forEach(r => rows.set(r.set + '/' + r.cn, sfo(r, n))));
const byOid = new Map(F.cards.map(c => [c.oid, c.name]));
let posts = 0;
const route = async ctx => ctx.route('**/*', async rt => {
  const u = rt.request().url();
  if (u.startsWith('http://127.0.0.1')) return rt.continue();
  if (/api\.scryfall\.com\/cards\/collection/.test(u)) {
    posts++;
    const ids = JSON.parse(rt.request().postData()).identifiers, data = [], not_found = [];
    ids.forEach(x => { const o = rows.get(x.set + '/' + x.collector_number); o ? data.push(o) : not_found.push(x); });
    return rt.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({object: 'list', data, not_found})});
  }
  let m;
  if ((m = /api\.scryfall\.com\/cards\/search\?q=([^&]+)/.exec(u))) {
    const q = decodeURIComponent(m[1]), oid = (/oracleid:([0-9a-f-]+)/.exec(q) || [])[1], n = oid && byOid.get(oid);
    const list = n && F.prints[n] ? F.prints[n].map(r => sfo(r, n)) : [];
    return rt.fulfill({status: list.length ? 200 : 404, contentType: 'application/json', body: JSON.stringify({object: 'list', has_more: false, data: list})});
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return rt.fulfill({status: 200, contentType: 'text/css', body: ''});
  return rt.abort();
});
const browser = await chromium.launch(); const errs = [];
async function open(viewport) {
  const ctx = await browser.newContext({viewport}); await route(ctx); const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
  await page.goto(BASE + 'deck/manifest.json'); await page.evaluate(() => localStorage.setItem('cc.welcome.done', '1'));
  await page.goto(BASE + 'deck/index.html?dev=1'); await sleep(2500);
  await page.evaluate(raw => { const rows = []; for (const o of JSON.parse(raw)) { const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows) { const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); } useFull([...best.values()], '2026-10-06', true); S.noAsk = true; }, cards);
  return {ctx, page};
}
// an unsaved Peter Parker deck with Sol Ring, Arcane Signet, Command Tower and some Spider-Man cards, on its Review tab
const mkDeck = (page, contract) => page.evaluate(async k => {
  const names = ['Sol Ring', 'Arcane Signet', 'Command Tower', 'Lightning Greaves', 'Llanowar Elves', 'Spider-Man, Brooklyn Visionary', 'Mary Jane Watson', 'Aunt May', 'Forest', 'Island', 'Plains'];
  const d = {id: 'p08-' + Math.random().toString(36).slice(2, 7), name: 'Spidey', format: 'commander', commander: 'Peter Parker // Amazing Spider-Man', tier: 'mid', aims: [], tribe: '', colors: [], cards: names.filter(n => find(n)).map(n => ({n: find(n).n, q: 1})), dismissed: []};
  if (k) d.contract = k;
  S.draft = d; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'review'; $('#modal').hidden = true; render();
  for (let i = 0; i < 60 && !(typeof UNI_IX !== 'undefined' && UNI_IX && PRT.picks.get(d.id) && document.querySelector('#rvrows .chip.prt')); i++) { await new Promise(r => setTimeout(r, 200)); render(); }
  const chips = {};
  document.querySelectorAll('#rvrows .chip.prt').forEach(b => (chips[b.dataset.n] = (chips[b.dataset.n] || []).concat(b.textContent)));
  return {id: d.id, ix: !!UNI_IX, chips, has: d.cards.map(e => e.n)};
}, contract || null);

const {ctx, page} = await open({width: 1300, height: 900});
const a = await mkDeck(page);
ok(a.ix, 'PUI-01', 'the universe data loads in the page', JSON.stringify(a));
const sol = (a.chips['Sol Ring'] || []).join();
const spSol = F.prints['Sol Ring'].filter(r => r.set === 'sld' && (r.cn === '1988' || r.cn === '1993')).map(r => r.usd), chSol = Math.round((await page.evaluate(() => find('Sol Ring').p)) * 100);   // the app's cheapest-printing estimate (its card data)
ok(sol === 'Theme version +$' + ((Math.min(...spSol) - chSol) / 100).toFixed(2), 'PUI-02', 'Sol Ring row: "Theme version +$x" from real prices (scenario 14)', JSON.stringify(a.chips));
const sp = ['Spider-Man, Brooklyn Visionary', 'Mary Jane Watson', 'Aunt May'].filter(n => a.has.includes(n));
ok(sp.length === 3 && sp.every(n => (a.chips[n] || []).join() === 'On theme'), 'PUI-03', 'Spider-Man cards in their cheapest printing: "On theme" (Aunt May\'s is from Marvel Super Heroes Commander)', JSON.stringify(a.chips));
ok(!a.chips['Llanowar Elves'] && !a.chips['Forest'], 'PUI-04', 'no chip where nothing is to be said (no theme printing; basics)', JSON.stringify(a.chips));
ok(posts > 0 && posts <= 2, 'PUI-05', 'prices come in one or two batched requests, not one per card', posts);
// tap the chip: the card window opens with the theme version
const w = await page.evaluate(async () => { document.querySelector('#rvrows .chip.prt[data-n="Sol Ring"]').click(); for (let i = 0; i < 30 && !document.querySelector('#prints .prthead'); i++) await new Promise(r => setTimeout(r, 150));
  const h = document.querySelector('#prints .prthead'); return {open: !$('#modal').hidden && S.modalCard === 'Sol Ring', head: h ? h.textContent : '', tags: document.querySelectorAll('#prints small.th').length}; });
ok(w.open && /Use theme version · \$\d+\.\d\d \(\+\$\d+\.\d\d\)/.test(w.head) && /daily market estimates/.test(w.head) && w.tags === 2, 'PUI-06', 'tapping it opens the card window: "Use theme version · $x (+$y)", both Spider-Man printings tagged, prices labelled', JSON.stringify(w));
const sw = await page.evaluate(async () => { document.querySelector('#prints .prthead [data-act="print"]').click(); await new Promise(r => setTimeout(r, 300)); const e = S.draft.cards.find(x => x.n === 'Sol Ring');
  $('#modal').hidden = true; render(); await new Promise(r => setTimeout(r, 300)); prtPicks(S.draft); render();
  return {psc: e.psc, pcn: e.pcn, chips: [...document.querySelectorAll('#rvrows .chip.prt[data-n="Sol Ring"]')].map(b => b.textContent)}; });
ok(sw.psc === 'sld' && ['1988', '1993'].includes(sw.pcn) && sw.chips[0] === 'On theme' && /^Cheaper printing −\$/.test(sw.chips[1] || ''), 'PUI-07', 'switching to it keeps the exact printing; the row says "On theme" and "Cheaper printing −$x"', JSON.stringify(sw));
// widen to all of Marvel from the card window
const wd = await page.evaluate(async () => { openCard('Arcane Signet'); for (let i = 0; i < 30 && !document.querySelector('#prints .prthead'); i++) await new Promise(r => setTimeout(r, 150));
  const b = document.querySelector('#prints [data-act="prt-wide"][data-v="1"]'); const had = b ? b.textContent : ''; if (b) b.click(); await new Promise(r => setTimeout(r, 300));
  for (let i = 0; i < 30 && !(PRT.picks.get(S.draft.id) || {})['Arcane Signet']?.chips.some(c => c.kind === 'on-theme' || c.kind === 'off-theme'); i++) await new Promise(r => setTimeout(r, 200));
  const back = document.querySelector('#prints [data-act="prt-wide"][data-v="0"]');
  return {had, wide: !!S.draft.themeWide, back: back ? back.textContent : '', sig: (PRT.picks.get(S.draft.id) || {})['Arcane Signet']}; });
ok(/Use all of Marvel/.test(wd.had) && wd.wide && /Only Spider-Man/.test(wd.back), 'PUI-08', '"Use all of Marvel" widens the deck\'s theme, and "Only Spider-Man" is offered back', JSON.stringify(wd).slice(0, 300));
// Buy List (scenario 15): cheapest or on-theme version per card; the cart pins the theme version, names the cheapest only
const by = await page.evaluate(async () => { const d = S.draft; d.themeWide = false; delete d.themeWide; d.want = [{n: 'Lightning Greaves', q: 1, at: 1}];
  await prtEnsure(d); const box = document.createElement('div'); box.id = 'p08buy'; document.body.appendChild(box);
  const draw = () => { box.innerHTML = buyPanel(d); return [...box.querySelectorAll('[data-act="prt-buy"]')].map(b => b.textContent + (b.classList.contains('pri') ? '*' : '')); };
  const before = draw(), cart0 = cartOf([{id: 'x', cards: [], want: d.want}], {}).text;
  box.querySelector('[data-act="prt-buy"][data-v="0|theme"]').click(); await new Promise(r => setTimeout(r, 200));
  const after = draw(), w = Object.assign({}, d.want[0]), cart1 = cartOf([{id: 'x', cards: [], want: d.want}], {}), head = box.querySelector('.grp .lab').textContent;
  box.querySelector('[data-act="prt-buy"][data-v="0|cheapest"]').click(); await new Promise(r => setTimeout(r, 200));
  const back = draw(), cart2 = cartOf([{id: 'x', cards: [], want: d.want}], {}).text; box.remove();
  return {before, after, back, w, cart0, cart1: cart1.text, flag: (cart1.lines[0] || {}).flag || '', cart2, head}; });
ok(by.before.length === 2 && /^Cheapest \$[\d.]+\*$/.test(by.before[0]) && /^On theme \$[\d.]+ \(\+\$[\d.]+\)$/.test(by.before[1]), 'PUI-13', 'Buy List row offers "Cheapest $x" (chosen) and "On theme $y (+$z)"', JSON.stringify(by.before));
ok(by.w.choice === 'theme' && by.w.psc && by.w.pcn && by.cart0 === '1 Lightning Greaves' && by.cart1 === '1 Lightning Greaves [' + by.w.psc.toUpperCase() + '] ' + by.w.pcn && /on-theme printings add \$/.test(by.head),
  'PUI-14', 'choosing the theme version pins it in the cart ([SET] number) and the heading shows the extra cost', JSON.stringify(by).slice(0, 600));
ok(by.cart2 === '1 Lightning Greaves' && /\*$/.test(by.back[0]), 'PUI-15', 'back to cheapest: the cart line is the name alone again', JSON.stringify(by.back) + ' ' + by.cart2);
await ctx.close();

// strict budget + "On theme" preference: theme versions within the slack are shown; the over-budget one is not
const {ctx: c2, page: p2} = await open({width: 390, height: 844});
const b = await mkDeck(p2, {v: 2, printing: 'theme', budget: {total: 30, strict: true, adherence: 'strict'}});
const pk = await p2.evaluate(id => { const P = PRT.picks.get(id), e = S.draft.cards.find(x => x.n === 'Sol Ring'); return {sol: P['Sol Ring'].why, solChip: P['Sol Ring'].chips.map(c => c.text), pid: pidOf(find('Sol Ring'), e) === find('Sol Ring').id, sum: printSummary(S.draft).text, w: document.documentElement.scrollWidth}; }, b.id);
ok(pk.sol === 'cheapest' && /^Theme version/.test(pk.solChip[0]) && pk.pid, 'PUI-09', 'under the "On theme" preference the $15 Spider-Man Sol Ring is still not picked; the chip explains', JSON.stringify(pk));
ok(/^Theme: Spider-Man\./.test(pk.sum) && /daily market estimates/.test(pk.sum), 'PUI-10', 'Confirm & Save read-out names the theme and labels prices', pk.sum);
ok(pk.w <= 392, 'PUI-11', 'iPhone width: chips do not widen the page', pk.w);
await c2.close();
ok(!errs.length, 'PUI-12', 'no page errors', errs.join(' | '));
await browser.close(); if (srv) srv.kill();
const n = results.filter(Boolean).length; console.log(n + ' passed, ' + (results.length - n) + ' failed'); process.exit(results.length - n ? 1 : 0);
