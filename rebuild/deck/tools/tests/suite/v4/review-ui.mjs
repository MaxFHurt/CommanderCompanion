// V4 Phases 06-07 browser checks: Review tab, Refill to 100, Confirm & Save (directive s19-22; scenario 16 path). ~1-2 min.
// Usage: PW=/opt/node-tools/node_modules/playwright [DCTEST=/home/user/dc-test/proto] [PORT=8790] [OUT=result.json] [STRICT=1] node ui.mjs
// Serves rebuild/ itself (python3 http.server) unless something already answers on PORT. Card data for the Deck Builder comes
// from $DCTEST/snapshot and $DCTEST/data2 (the prepared test-data copy), routed the way ui-quick.mjs does; the net is blocked.
// Status: PASS, FAIL (existing behaviour broken), GAP (V4 spec not met yet).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const PWP = [process.env.PW, '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright'].find(p => p && fs.existsSync(p));
const { chromium } = require(PWP);
const here = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(here, '../../../../..'), FXD = path.resolve(here, '../v4reg');   // rebuild/
const DC = process.env.DCTEST || '/home/user/dc-test/proto', SNAP = DC + '/snapshot', D2 = DC + '/data2', PORT = process.env.PORT || '8791';
const BASE = 'http://127.0.0.1:' + PORT + '/', FX = JSON.parse(fs.readFileSync(FXD + '/fixtures/profile-v0.json', 'utf8')).localStorage;
const results = []; const R = (status, id, what, info) => { results.push({status, id, what, info: info || ''}); console.log(status.padEnd(6), id.padEnd(7), what, info ? '— ' + info : ''); };
const ok = (c, id, what, info) => R(c ? 'PASS' : 'FAIL', id, what, info), gap = (c, id, what, info) => R(c ? 'PASS' : 'GAP', id, what, info);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- server
let srv = null; const up = async () => { try { return (await fetch(BASE + 'index.html')).ok; } catch { return false; } };
if (!(await up())){ srv = cp.spawn('python3', ['-m', 'http.server', PORT, '--bind', '127.0.0.1'], {cwd: ROOT, stdio: 'ignore'}); for (let i = 0; i < 30 && !(await up()); i++) await sleep(200); }

// ---- card data + network routing (as ui-quick.mjs)
const haveData = fs.existsSync(SNAP + '/cards.json.gz');
const cards = haveData ? zlib.gunzipSync(fs.readFileSync(SNAP + '/cards.json.gz')).toString() : '[]', tags = haveData ? fs.readFileSync(SNAP + '/tags.json', 'utf8') : '{}';
const routeNet = async ctx => ctx.route('**/*', route => { const u = route.request().url(); if (u.startsWith('http://127.0.0.1')) return route.continue(); let m;
  const send = (f, type) => fs.existsSync(f) ? route.fulfill({status:200, contentType:type || 'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:404, body:''});
  if ((m = /json\.edhrec\.com\/pages\/precon\/([a-z0-9-]+)\.json/.exec(u))) return send(SNAP + '/precon/' + m[1] + '.json');
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\/([a-z0-9-]+)\.json/.exec(u))) return send(D2 + '/themes/' + m[1] + '__' + m[2] + '.json');
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\.json/.exec(u))) return send(SNAP + '/edhrec/' + m[1] + '.json');
  if (/raw\.githubusercontent\.com\/MaxFHurt\/Deck-Companion\/card-data\/combos\.json\.gz/.test(u)) return send(D2 + '/spellbook/combos.json.gz', 'application/octet-stream');
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return route.fulfill({status:200, contentType:'text/css', body:''});
  return route.abort(); });

// ---- contexts, seeding
const browser = await chromium.launch(); const errs = [];
async function mk(opts, seed){ const ctx = await browser.newContext(opts); await routeNet(ctx); const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
  if (seed){ await page.goto(BASE + 'manifest.webmanifest'); await page.evaluate(o => { for (const k in o) localStorage.setItem(k, o[k]); }, seed); }   // same origin, before the app loads
  return {ctx, page}; }
const WELCOME = {'cc.welcome.done': '1'};   // skip the first-launch sign-up screen
const loadFull = page => page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); }
  useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; useTags(JSON.parse(tg)); }, [cards, tags]);
const stripT = (k, v) => (k === 'updatedAt' || k === 'saveRev' ? undefined : v);
const savedDecks = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('cc.deckProfile') || 'null'); } catch { return null; } });   // the saved deck list, as stored
const diff = (a, b) => { const o = []; for (const d of a.decks){ const x = b.decks.find(y => y.id === d.id); if (!x) { o.push(d.id + ' gone'); continue; } for (const k of new Set([...Object.keys(d), ...Object.keys(x)])) if (k !== 'updatedAt' && JSON.stringify(d[k]) !== JSON.stringify(x[k])) o.push(d.id + '.' + k); } return o.join(',') || 'no deck differs'; };
const FXIDS = JSON.parse(FX['cc.deckProfile']).decks.map(d => d.id), sigF = p => JSON.stringify(p && p.decks.filter(d => FXIDS.includes(d.id)), stripT) + (p && p.decks.length);   // fixture decks + count (a swapped draft saves itself and finishes its own bookkeeping later)
const sig = p => JSON.stringify(p && p.decks, stripT);

if (!haveData) { R('FAIL', 'RVU-0', 'needs card data', 'no ' + SNAP + '/cards.json.gz (set DCTEST)'); process.exit(1); }
const {ctx, page} = await mk({viewport: {width: 1300, height: 900}}, Object.assign({}, FX));
await page.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(page); await sleep(1200);
const s0 = sig(await savedDecks(page));
const g = await page.evaluate(async () => { await startPlan("Atraxa, Praetors' Voice", [], null, null, {fill: 'apex', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500));
  const d = S.draft; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = null; $('#modal').hidden = true; render();
  return {cards: d.cards.reduce((s, e) => s + e.q, 0), tab: !!document.querySelector('[data-act="tab"][data-v="review"].on'), rows: document.querySelectorAll('#rvrows .rvrow').length, bar: !!document.querySelector('.bar [data-act="confirm-open"]'), oldSave: !!document.querySelector('.bar [data-act="draft-save"]')}; });
ok(g.cards === 99 && g.tab && g.rows > 50, 'RVU-01', 'a generated deck opens on the Review tab with a row per card', JSON.stringify(g));
ok(g.bar && !g.oldSave, 'RVU-02', 'the unsaved deck bar offers Confirm & Save… (no one-tap save)', JSON.stringify(g));
// remove three nonland cards with the row buttons
const rm = await page.evaluate(async () => { const out = []; for (let i = 0; i < 3; i++) { const b = [...document.querySelectorAll('#rvrows [data-act="rv-out"]')].find(x => { const c = find(x.dataset.n); return c && !tags(c).land; }); if (!b) break; out.push(b.dataset.n); b.click(); await new Promise(r => setTimeout(r, 300)); }
  const d = S.draft; return {out, cards: d.cards.reduce((s, e) => s + e.q, 0), ruled: out.every(n => (d.dismissed || []).includes(n)), remembered: (d.review && d.review.out.length) || 0, refillOn: !!document.querySelector('[data-act="rv-refill"]:not([disabled])')}; });
ok(rm.out.length === 3 && rm.cards === 96 && rm.ruled && rm.remembered === 3 && rm.refillOn, 'RVU-03', 'Remove takes a card out, rules it out and enables Refill to 100', JSON.stringify(rm));
// accept and lock with row buttons
const al = await page.evaluate(async () => { const rows = [...document.querySelectorAll('#rvrows [data-act="rv-ok"]')]; const a = rows[0].dataset.n; rows[0].click(); await new Promise(r => setTimeout(r, 200));
  const lb = [...document.querySelectorAll('#rvrows [data-act="rv-lock"]')].find(x => !entryOf(S.draft, x.dataset.n).l && x.dataset.n !== a), l = lb.dataset.n; lb.click(); await new Promise(r => setTimeout(r, 200));
  const d = S.draft; return {a, l, aOk: entryOf(d, a).rv === 'ok', lOk: !!entryOf(d, l).l}; });
ok(al.aOk && al.lOk, 'RVU-04', 'Accept and Lock buttons set the card’s review state', JSON.stringify(al));
const rf = await page.evaluate(async () => { document.querySelector('[data-act="rv-refill"]').click(); await new Promise(r => setTimeout(r, 1500)); const d = S.draft;
  return {cards: d.cards.reduce((s, e) => s + e.q, 0), back: (d.dismissed || []).filter(n => entryOf(d, n)), nw: d.cards.filter(e => e.rv === 'new').map(e => e.n), filter: S.rvF, chips: document.querySelectorAll('#rvrows .chip.gold').length, why: document.querySelectorAll('#rvrows .why').length, modal: !$('#modal').hidden}; });
ok(rf.cards === 99 && !rf.back.length && rf.nw.length >= 1 && rf.filter === 'new' && rf.why >= 1, 'RVU-05', 'Refill to 100 fills the slots, shows the new cards with reasons, brings no removed card back', JSON.stringify(rf));
const ka = await page.evaluate((x) => { const d = S.draft; return {a: entryOf(d, x.a) && entryOf(d, x.a).rv === 'ok', l: entryOf(d, x.l) && entryOf(d, x.l).l}; }, al);
ok(ka.a && ka.l, 'RVU-06', 'the accepted and locked cards are untouched by the refill', JSON.stringify(ka));
const bk = await page.evaluate(async () => { document.querySelector('[data-act="rv-bulk"][data-v="ok"]').click(); await new Promise(r => setTimeout(r, 300)); return S.draft.cards.filter(e => e.rv === 'new').length; });
ok(bk === 0, 'RVU-07', 'Accept all shown accepts every new suggestion', 'still new: ' + bk);
const s1 = sig(await savedDecks(page));
ok(s1 === s0, 'RVU-08', 'nothing was saved while reviewing (S16)', '');
const cf = await page.evaluate(async () => { document.querySelector('.bar [data-act="confirm-open"]').click(); await new Promise(r => setTimeout(r, 400)); const m = $('#confirm-pop'); const t = m ? m.innerText : '';
  return {open: !!m, legal: /\blegal\b/i.test(t) && !/not legal/i.test(t), have: ['Commander', 'Strategy', 'Cards', 'Deck value', 'Cost to complete', 'Budget', 'Sets and universes', 'Printings', 'Ways to win', 'Weak spots', 'Unresolved'].filter(k => !t.includes(k)), btn: !!document.querySelector('#confirm-pop [data-act="rv-confirm"][data-v="ok"]')}; });
ok(cf.open && cf.legal && !cf.have.length && cf.btn, 'RVU-09', 'Confirm & Save… shows the section 22 summary and a Confirm & Save button', JSON.stringify(cf));
ok(sig(await savedDecks(page)) === s0, 'RVU-10', 'opening the sheet saves nothing', '');
const sv = await page.evaluate(async () => { const id = S.draft.id; document.querySelector('#confirm-pop [data-act="rv-confirm"]').click(); await new Promise(r => setTimeout(r, 1500)); const d = S.profile.decks.find(x => x.id === id); return {saved: !!d, draft: !!S.draft, state: d && d.review && d.review.state}; });
await sleep(800);
const p2 = await savedDecks(page);
ok(sv.saved && !sv.draft && sv.state === 'confirmed' && p2.decks.length === JSON.parse(s0 === 'null' ? '[]' : FX['cc.deckProfile']).decks.length + 1, 'RVU-11', 'Confirm & Save saves the deck once, marked confirmed', JSON.stringify(sv) + ' saved decks ' + p2.decks.length);
const rv = await page.evaluate(() => { render(); return {review: !!document.querySelector('[data-act="tab"][data-v="review"]'), bar: !!document.querySelector('.bar [data-act="confirm-open"]')}; });
ok(!rv.review && !rv.bar, 'RVU-12', 'a saved deck shows no Review tab or Confirm button', JSON.stringify(rv));
// an incomplete proposal: cannot be confirmed as a finished deck
const inc = await page.evaluate(async () => { await startPlan('Edgar Markov', [], null, null, {fill: 'apex', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500)); const d = S.draft; S.deckId = d.id; S.open = true; S.tab = 'review'; render();
  d.cards.slice(0, 5).filter(e => !e.l).forEach(e => reviewOut(d, e.n)); render(); handleAct('confirm-open'); await new Promise(r => setTimeout(r, 300));
  return {ok: !!document.querySelector('#confirm-pop [data-act="rv-confirm"][data-v="ok"]'), unf: !!document.querySelector('#confirm-pop [data-act="rv-confirm"][data-v="unfinished"]'), notLegal: /not legal/i.test($('#confirm-pop').innerText)}; });
ok(!inc.ok && inc.unf && inc.notLegal, 'RVU-13', 'a short deck can only be saved as unfinished, and the sheet says it is not legal', JSON.stringify(inc));
// saved as unfinished: the tile says so and Finish review leads back to Review, Refill and Confirm
const un = await page.evaluate(async () => { const id = S.draft.id; document.querySelector('#confirm-pop [data-act="rv-confirm"][data-v="unfinished"]').click(); await new Promise(r => setTimeout(r, 1200));
  S.open = false; S.view = 'decks'; render(); await new Promise(r => setTimeout(r, 200));
  const fin = document.querySelector('[data-act="rv-finish"][data-v="' + id + '"]'), chip = !!fin && /Unfinished/i.test(fin.closest('.tilewrap').innerText);
  const others = document.querySelectorAll('[data-act="rv-finish"]').length;
  if (fin) fin.click(); await new Promise(r => setTimeout(r, 300));
  const onReview = !!document.querySelector('[data-act="tab"][data-v="review"].on'), barConfirm = !!document.querySelector('.bar [data-act="confirm-open"]');
  document.querySelector('[data-act="rv-refill"]').click(); await new Promise(r => setTimeout(r, 1500)); $('#modal').hidden = true;
  const d = S.profile.decks.find(x => x.id === id), n = d.cards.reduce((s, e) => s + e.q, 0);
  handleAct('confirm-open'); await new Promise(r => setTimeout(r, 300)); const okb = document.querySelector('#confirm-pop [data-act="rv-confirm"][data-v="ok"]'); if (okb) okb.click(); await new Promise(r => setTimeout(r, 600));
  S.open = false; S.view = 'decks'; render(); await new Promise(r => setTimeout(r, 200));
  return {saved: !!d, chip, others, onReview, barConfirm, n, state: d.review.state, tileAfter: !!document.querySelector('[data-act="rv-finish"][data-v="' + id + '"]')}; });
ok(un.saved && un.chip && un.others === 1 && un.onReview && un.barConfirm, 'RVU-18', 'a deck saved as unfinished shows an Unfinished chip and Finish review on its tile, which opens its Review tab', JSON.stringify(un));
ok(un.n === 99 && un.state === 'confirmed' && !un.tileAfter, 'RVU-19', 'Refill then Confirm on it marks it confirmed and the tile chip goes', JSON.stringify(un));
await page.evaluate(async () => { await startPlan('Edgar Markov', [], null, null, {fill: 'apex', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500)); const d = S.draft; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'review'; render(); });
// the "I don't own this" choices
const nh = await page.evaluate(async () => { $('#modal').hidden = true; S.rvF = 'buy'; render(); const b = document.querySelector('#rvrows [data-act="rv-nohave"]'); if (!b) return {none: 1}; b.click(); await new Promise(r => setTimeout(r, 200));
  return {n: [...document.querySelectorAll('#modal [data-act="rv-nh"], #modal [data-act="no-have"]')].map(x => x.innerText)}; });
ok(nh.n && nh.n.length === 4, 'RVU-14', '"I don’t own this" offers keep and buy, cheaper card, owned card, remove and refill later', JSON.stringify(nh));
await ctx.close();
// layouts: no sideways scroll on the Review tab
for (const [id, label, o] of [['RVU-15', 'iPhone portrait 393x852', {viewport: {width: 393, height: 852}, isMobile: true, hasTouch: true}], ['RVU-16', 'iPad landscape 1180x820', {viewport: {width: 1180, height: 820}, isMobile: true, hasTouch: true}]]) {
  const {ctx: c2, page: p} = await mk(o, Object.assign({}, FX));
  await p.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(p); await sleep(1000);
  const r = await p.evaluate(async () => { await startPlan('Edgar Markov', [], null, null, {fill: 'apex', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500)); const d = S.draft; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'review'; $('#modal').hidden = true; render(); await new Promise(r => setTimeout(r, 300));
    const row = document.querySelector('#rvrows .rvrow'), w = document.documentElement.clientWidth, overEl = [...document.querySelectorAll('#rvrows .rvrow, #rvrows .rvrow *, .rvhead, .rvf')].filter(x => x.getBoundingClientRect().right > w + 1), over = overEl.length, what = overEl.slice(0, 3).map(x => x.className + ':' + Math.round(x.getBoundingClientRect().right));
    return {rows: document.querySelectorAll('#rvrows .rvrow').length, over, what, w, sx: document.documentElement.scrollWidth > w + 1, btnH: row ? Math.round(row.querySelector('.rvacts .btn').getBoundingClientRect().height) : 0}; });
  await p.screenshot({path: (process.env.SHOTS || '/tmp') + '/' + id + '.png'});
  ok(r.rows > 50 && !r.over && !r.sx && r.btnH >= 30, id, label + ': Review rows fit the screen, buttons tappable', JSON.stringify(r));
  await c2.close();
}
ok(!errs.length, 'RVU-17', 'no page errors', errs.slice(0, 3).join(' | '));
await browser.close(); if (srv) srv.kill();
const nf = results.filter(r => r.status !== 'PASS').length;
console.log(`${results.length - nf} passed, ${nf} failed`);
process.exit(nf ? 1 : 0);
