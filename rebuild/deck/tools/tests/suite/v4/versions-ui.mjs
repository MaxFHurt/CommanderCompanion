// V4 Versions tab and cheaper picks (owner, 7 Dec): Budget / Mid / Apex versions of a deck, a card's cheaper options. ~3-5 min.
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
const {ctx, page} = await mk({viewport: {width: 1300, height: 900}}, Object.assign({}, FX));
await page.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(page); await sleep(1200);
const g = await page.evaluate(async () => { await startPlan("Atraxa, Praetors' Voice", [], null, null, {fill: 'apex', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500));
  const d = S.draft; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = null; $('#modal').hidden = true; render();
  return {cards: d.cards.reduce((s, e) => s + e.q, 0), alts: (d.tierAlts || []).length, tab: !!document.querySelector('[data-act="tab"][data-v="ver"]'), plan: !!d.plan}; });
ok(g.cards === 99 && g.alts > 10 && !g.plan, 'VER-01', 'a generated Apex deck keeps its slots’ Mid and Budget stand-ins (tierAlts), no plan left', JSON.stringify(g));
ok(g.tab, 'VER-02', 'the deck has a Versions tab', JSON.stringify(g));
// Versions tab: three tabs, Apex is this deck, Budget and Mid not built yet
const v0 = await page.evaluate(() => { document.querySelector('[data-act="tab"][data-v="ver"]').click(); return {tabs: [...document.querySelectorAll('[data-act="ver-tab"]')].map(b => b.textContent), on: (document.querySelector('[data-act="ver-tab"].on') || {}).dataset?.v, rows: document.querySelectorAll('.vlist li').length}; });
ok(v0.tabs.length === 3 && v0.on === 'apex' && /this deck/.test(v0.tabs[2]) && v0.rows > 50, 'VER-03', 'three version tabs, the deck’s own (Apex) open and listed', JSON.stringify(v0));
// build Budget and Mid
const built = {};
for (const t of ['budget', 'mid']) {
  const t0 = Date.now();
  await page.evaluate(t => { document.querySelector('[data-act="ver-tab"][data-v="' + t + '"]').click(); document.querySelector('[data-act="ver-build"]').click(); }, t);
  for (let i = 0; i < 600 && await page.evaluate(() => !!VER.busy); i++) await sleep(500);
  built[t] = await page.evaluate(t => { const d = cur(), v = (d.tierDecks || {})[t], own = ownSet(); if (!v) return null; const over = v.cards.filter(e => { const c = find(e.n); return c && !isBasic(c.n) && !own.has(c._n) && c.p != null && c.p >= TIERS[t].cap; }).map(e => e.n);
    return {n: v.cards.reduce((s, e) => s + e.q, 0), cost: verCost(v.cards), apex: verCost(d.cards), over, sol: v.cards.some(e => e.n === 'Sol Ring'), rows: document.querySelectorAll('.vlist li').length, save: !!document.querySelector('[data-act="ver-save"]')}; }, t);
  built[t] && (built[t].s = Math.round((Date.now() - t0) / 1000));
}
for (const t of ['budget', 'mid']) { const b = built[t];
  ok(b && b.n === 99 && b.rows > 50 && b.save, 'VER-04' + t[0], 'the ' + t + ' version builds as a whole 99-card deck and lists', JSON.stringify(b && Object.assign({}, b, {over: b.over.length})));
  ok(b && b.cost < b.apex && b.over.length <= 2 && b.sol, 'VER-05' + t[0], t + ' version is cheaper than Apex, keeps Sol Ring, cards under the cap', JSON.stringify(b)); }
ok(built.budget && built.mid && built.budget.cost <= built.mid.cost, 'VER-06', 'Budget costs no more than Mid', built.budget && built.mid ? built.budget.cost + ' <= ' + built.mid.cost : '');
// save as a new deck (draft unchanged)
const sv = await page.evaluate(() => { const d = cur(), before = JSON.stringify(d.cards), n0 = S.profile.decks.length; document.querySelector('[data-act="ver-tab"][data-v="budget"]').click(); document.querySelector('[data-act="ver-save"]').click();
  const nd = S.profile.decks[S.profile.decks.length - 1] && S.profile.decks.find(x => / \(Budget\)$/.test(x.name)); return {added: S.profile.decks.length - n0, name: nd && nd.name, tier: nd && nd.tier, same: nd && JSON.stringify(nd.cards) === JSON.stringify(d.tierDecks.budget.cards), mine: JSON.stringify(d.cards) === before, hasApex: !!(nd && nd.tierDecks && nd.tierDecks.apex)}; });
ok(sv.added === 1 && sv.tier === 'budget' && sv.same && sv.mine && sv.hasApex, 'VER-07', 'Save as a new deck adds the Budget version as its own deck; this deck unchanged; the copy keeps the Apex version', JSON.stringify(sv));
// use the Mid version for this deck, then undo
const us = await page.evaluate(async () => { const d = cur(), before = JSON.stringify(d.cards.map(e => e.n)); document.querySelector('[data-act="ver-tab"][data-v="mid"]').click(); document.querySelector('[data-act="ver-use"]').click(); await new Promise(r => setTimeout(r, 300));
  const d2 = cur(), r = {tier: d2.tier, changed: JSON.stringify(d2.cards.map(e => e.n)) !== before, apexKept: !!(d2.tierDecks || {}).apex, midGone: !(d2.tierDecks || {}).mid, on: document.querySelector('[data-act="ver-tab"].on').dataset.v};
  undoLast(); await new Promise(r => setTimeout(r, 300)); const d3 = cur(); r.undone = JSON.stringify(d3.cards.map(e => e.n)) === before && d3.tier === 'apex'; return r; });
ok(us.tier === 'mid' && us.changed && us.apexKept && us.midGone && us.undone, 'VER-08', 'Use this version swaps the deck to Mid, keeps the old cards as the Apex version; Undo brings them back', JSON.stringify(us));
// cheaper picks in the card window for the priciest card
const ch = await page.evaluate(async () => { const d = cur(), own = ownSet(); const top = d.cards.map(e => find(e.n)).filter(c => c && !isBasic(c.n) && !own.has(c._n) && c.p >= 12).sort((a, b) => b.p - a.p)[0];
  if (!top) return {none: true}; openCard(top.n); await new Promise(r => setTimeout(r, 400)); const box = document.querySelector('#modal .cheap'); const picks = box ? [...box.querySelectorAll('[data-act="cheap-swap"]')].map(b => [b.dataset.v, find(b.dataset.v).p]) : [];
  const out = {card: top.n, p: top.p, picks, labels: box ? [...box.querySelectorAll('.chip')].map(x => x.textContent) : []};
  if (box) { box.querySelector('[data-act="cheap-swap"]').click(); await new Promise(r => setTimeout(r, 300)); out.swapped = !hasCard(cur(), top.n) && hasCard(cur(), picks[0][0]); }
  const cheapC = cur().cards.map(e => find(e.n)).find(c => c && !isBasic(c.n) && c.p != null && c.p < 3); if (cheapC) { openCard(cheapC.n); await new Promise(r => setTimeout(r, 300)); out.noneForCheap = !document.querySelector('#modal .cheap'); }
  return out; });
ok(ch.picks && ch.picks.length === 2 && ch.picks[0][1] < 12 && ch.picks[1][1] < 3 && ch.swapped, 'VER-09', 'a pricey card’s window offers a Mid and a Budget pick and Swap in works', JSON.stringify(ch));
ok(ch.noneForCheap, 'VER-10', 'a card under $3 shows no cheaper options', JSON.stringify(ch.noneForCheap));
// a deck on its Budget version still shows upgrade paths (owner, 7 Dec: "all generated decks should show upgrade paths")
await page.evaluate(async () => { $('#modal').hidden = true; S.tab = 'ver'; S.verT = 'budget'; render(); document.querySelector('[data-act="ver-use"]').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-act="tab"][data-v="up"]').click(); });
let upn = null; for (let i = 0; i < 240 && !upn; i++) { await sleep(500); upn = await page.evaluate(() => { const d = cur(), R = recsFor(d); return R && !R.pending && !(R.pool && !R.poolDone) ? {n: upCardCount(R, d), tier: d.tier, apexOpt: R.paths.filter(L => L.opts.apex).length} : null; }); }
ok(upn && upn.tier === 'budget' && upn.n > 5 && upn.apexOpt > 5, 'VER-12', 'the deck on its Budget version lists upgrade paths with Apex picks', JSON.stringify(upn));
if (process.env.SHOT) { await page.evaluate(() => { $('#modal').hidden = true; S.tab = 'ver'; S.verT = 'apex'; render(); }); await page.screenshot({path: process.env.SHOT + '-desk.png'});
  await page.setViewportSize({width: 390, height: 844}); await page.evaluate(() => render()); await sleep(300); await page.screenshot({path: process.env.SHOT + '-phone.png'}); }
ok(!errs.length, 'VER-11', 'no page errors', errs.slice(0, 3).join(' | '));
await browser.close(); if (srv) srv.kill();
const f = results.filter(r => r.status !== 'PASS').length; console.log('versions-ui:', results.length - f, 'of', results.length, 'pass');
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(results, null, 1));
process.exit(f ? 1 : 0);
