// V4 Phase 10 browser checks: Improve a saved deck (directive s28; scenario 17: no destructive overwrite). ~2-3 min.
// Usage: PW=/opt/node-tools/node_modules/playwright [DCTEST=/home/user/dc-test/proto] [PORT=8790] [OUT=result.json] [STRICT=1] node ui.mjs
// Serves rebuild/ itself (python3 http.server) unless something already answers on PORT. Card data for the Deck Builder comes
// from $DCTEST/snapshot and $DCTEST/data2 (the prepared test-data copy), routed the way ui-quick.mjs does; the net is blocked.
// Status: PASS, FAIL (existing behaviour broken), GAP (V4 spec not met yet).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const PWP = [process.env.PW, '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright'].find(p => p && fs.existsSync(p));
const { chromium } = require(PWP);
const here = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(here, '../../../../..'), FXD = path.resolve(here, '../v4reg');   // rebuild/
const DC = process.env.DCTEST || '/home/user/dc-test/proto', SNAP = DC + '/snapshot', D2 = DC + '/data2', PORT = process.env.PORT || '8792';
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

const W = ms => new Promise(r => setTimeout(r, ms));
// a full saved deck: generate Edgar Markov at Mid and save it (the old one-tap save; the Confirm path has its own checks)
async function savedDeck(page){
  return page.evaluate(async () => { await startPlan('Edgar Markov', [], null, null, {fill: 'mid', mechChosen: true, aims: []}); await new Promise(r => setTimeout(r, 1500));
    const id = S.draft.id; handleAct('draft-save'); await new Promise(r => setTimeout(r, 600)); S.deckId = id; S.view = 'decks'; S.open = true; S.tab = null; $('#modal').hidden = true; render(); return id; });
}
const waitProposal = page => page.waitForFunction(() => S.im && !S.im.busy && S.im.P, null, {timeout: 120000});
const {ctx, page} = await mk({viewport: {width: 1300, height: 900}}, Object.assign({}, FX));
await page.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(page); await sleep(1200);
const id = await savedDeck(page); await sleep(800);
const s0 = sig(await savedDecks(page));
const op = await page.evaluate(async () => { const b = document.querySelector('.bar [data-act="im-open"]'); if (!b) return {btn: false}; b.click(); await new Promise(r => setTimeout(r, 400));
  const m = $('#modal'); return {btn: true, open: !m.hidden && /improve/i.test(m.innerText), goals: [...m.querySelectorAll('[data-act="im-goal"]')].map(x => x.innerText), weak: m.querySelectorAll('.imweak li').length + (/No clear weak spots/.test(m.innerText) ? 1 : 0), go: !!m.querySelector('[data-act="im-go"]')}; });
ok(op.btn && op.open && op.goals.length === 6 && op.weak >= 1 && op.go, 'IMU-01', 'a saved deck has Improve…, which opens the sheet: weak spots, six goals, Propose changes', JSON.stringify(op));
await page.evaluate(() => document.querySelector('#modal [data-act="im-go"]').click()); await waitProposal(page); await sleep(200);
const pr = await page.evaluate(() => { const m = $('#modal'); return {rows: m.querySelectorAll('.imsw').length, table: !!m.querySelector('.imcmp'), cmpRows: m.querySelectorAll('.imcmp tr').length, why: [...m.querySelectorAll('.imsw')].every(r => r.querySelectorAll('.why').length === 2 && [...r.querySelectorAll('.why')].every(w => w.innerText.trim())), apply: (m.querySelector('[data-act="im-apply"]') || {}).innerText, copy: !!m.querySelector('[data-act="im-copy"]')}; });
ok(pr.rows >= 1 && pr.table && pr.cmpRows >= 10 && pr.why && /Apply \d+ change/i.test(pr.apply) && pr.copy, 'IMU-02', 'Propose changes lists each swap with why in and why out, a now/proposed table, Apply and Save as a new deck', JSON.stringify(pr));
ok(sig(await savedDecks(page)) === s0, 'IMU-03', 'proposing changes saves nothing (S17)', '');
const tk = await page.evaluate(async () => { const n0 = S.im.P.swaps.length; document.querySelector('#modal [data-act="im-tick"]').click(); await new Promise(r => setTimeout(r, 300)); return {n0, apply: document.querySelector('#modal [data-act="im-apply"]').innerText, off: S.im.off.length}; });
ok(tk.off === 1 && new RegExp('Apply ' + (tk.n0 - 1) + ' change', 'i').test(tk.apply), 'IMU-04', 'unticking a swap leaves it out of Apply and the comparison', JSON.stringify(tk));
const kp = await page.evaluate(async () => { const b = document.querySelector('#modal [data-act="im-keep"]'), n = b.dataset.n; b.click(); return n; });
await waitProposal(page); await sleep(200);
const kp2 = await page.evaluate(n => ({n, cut: S.im.P.swaps.some(p => p.cut === n), kept: S.im.lock.includes(n), note: /Keeping:/.test($('#modal').innerText)}), kp);
ok(!kp2.cut && kp2.kept && kp2.note, 'IMU-05', 'Keep <card> takes that card off the proposal and says so', JSON.stringify(kp2));
ok(sig(await savedDecks(page)) === s0, 'IMU-06', 'still nothing saved before Apply', '');
const ap = await page.evaluate(async () => { const d = cur(), before = d.cards.map(e => e.n), L = S.im.P.swaps.filter(p => !S.im.off.includes(p.cut)), nv = (d.versions || []).length;
  document.querySelector('#modal [data-act="im-apply"]').click(); await new Promise(r => setTimeout(r, 800));
  const v = d.versions[d.versions.length - 1];
  return {n: L.length, inDeck: L.every(p => entryOf(d, p.add) && !entryOf(d, p.cut)), size: d.cards.reduce((s, e) => s + e.q, 0), ver: d.versions.length - nv, label: v && v.label, restoreHas: v && L.every(p => v.cards.some(x => x.n === p.cut)), now: JSON.stringify(d.cards.map(e => [e.n, e.q]).sort()), closed: $('#modal').hidden, sol: !!entryOf(d, 'Sol Ring') === before.includes('Sol Ring')}; });
await sleep(800);
ok(ap.n >= 1 && ap.inDeck && ap.size === 99 && ap.closed && ap.sol, 'IMU-07', 'Apply makes exactly the ticked swaps; the deck stays 100 cards; Sol Ring untouched', JSON.stringify(ap));
ok(ap.ver === 1 && /^Improve: \d+ change/.test(ap.label) && ap.restoreHas, 'IMU-08', 'the deck before Apply is kept in History, labelled Improve (recoverable)', JSON.stringify(ap));
const p1 = await savedDecks(page), dd = p1 && p1.decks.find(x => x.id === id);
ok(dd && JSON.stringify(dd.cards.map(e => [e.n, e.q]).sort()) === ap.now, 'IMU-09', 'the applied deck is saved as shown', dd ? dd.cards.length + ' entries' : 'missing');
// Save as a new deck: the original stays as it is
const s1 = await page.evaluate(() => JSON.stringify(cur().cards));
await page.evaluate(() => { handleAct('im-open'); S.im.goal = 'cheaper'; document.querySelector('#modal [data-act="im-go"]').click(); }); await waitProposal(page); await sleep(200);
const cpy = await page.evaluate(async () => { const n0 = S.profile.decks.length, src = cur(), name = src.name, L = S.im.P.swaps.length; const b = document.querySelector('#modal [data-act="im-copy"]'); if (!b) return {none: true, notes: S.im.P.notes};
  b.click(); await new Promise(r => setTimeout(r, 800)); const nd = cur();
  return {L, n: S.profile.decks.length - n0, newName: nd.name, other: nd.id !== src.id, size: nd.cards.reduce((s, e) => s + e.q, 0), orig: JSON.stringify(src.cards), name}; });
ok(cpy.L >= 1 && cpy.n === 1 && cpy.other && / \(improved\)$/.test(cpy.newName) && cpy.size === 99 && cpy.orig === s1, 'IMU-10', 'Save as a new deck makes "(improved)" with the changes and leaves the original exactly as it was', JSON.stringify(Object.assign({}, cpy, {orig: cpy.orig === s1})));
await ctx.close();
// layouts: the sheet fits iPhone portrait and iPad landscape with no sideways scroll
for (const [tid, label, o] of [['IMU-11', 'iPhone portrait 393x852', {viewport: {width: 393, height: 852}, isMobile: true, hasTouch: true}], ['IMU-12', 'iPad landscape 1180x820', {viewport: {width: 1180, height: 820}, isMobile: true, hasTouch: true}]]) {
  const {ctx: c2, page: p} = await mk(o, Object.assign({}, FX));
  await p.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(p); await sleep(1000);
  await savedDeck(p); await sleep(500);
  await p.evaluate(() => { handleAct('im-open'); document.querySelector('#modal [data-act="im-go"]').click(); }); await waitProposal(p); await sleep(300);
  const r = await p.evaluate(() => { const w = document.documentElement.clientWidth, pn = document.querySelector('#modal .panel'), over = [...document.querySelectorAll('#modal .panel *')].filter(x => x.getBoundingClientRect().right > w + 1 && x.getClientRects().length);
    const btn = document.querySelector('.bar [data-act="im-open"]'), b = btn && btn.getBoundingClientRect();
    return {rows: document.querySelectorAll('#modal .imsw').length, over: over.length, what: over.slice(0, 3).map(x => x.tagName + '.' + x.className + ':' + Math.round(x.getBoundingClientRect().right)), w, panel: pn ? Math.round(pn.getBoundingClientRect().width) : 0, btnH: b ? Math.round(b.height) : 0, actH: Math.round((document.querySelector('#modal .imsw .acts .btn') || {getBoundingClientRect: () => ({height: 0})}).getBoundingClientRect().height)}; });
  await p.screenshot({path: (process.env.SHOTS || '/tmp') + '/' + tid + '.png'});
  ok(r.rows >= 1 && !r.over && r.btnH >= 28 && r.actH >= 28, tid, label + ': the Improve sheet fits the screen, buttons tappable', JSON.stringify(r));
  await c2.close();
}
ok(!errs.length, 'IMU-13', 'no page errors', errs.slice(0, 3).join(' | '));
await browser.close(); if (srv) srv.kill();
const nf = results.filter(r => r.status !== 'PASS').length;
console.log(`${results.length - nf} passed, ${nf} failed`);
process.exit(nf ? 1 : 0);
