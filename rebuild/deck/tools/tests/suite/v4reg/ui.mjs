// V4 browser regression specs S16, S20, S21 (navigation), S22 (incl. Test Deck), S23, S24. Baseline run: some GAP / FAIL lines are expected today.
// Usage: PW=/opt/node-tools/node_modules/playwright [DCTEST=/home/user/dc-test/proto] [PORT=8790] [OUT=result.json] [STRICT=1] node ui.mjs
// Serves rebuild/ itself (python3 http.server) unless something already answers on PORT. Card data for the Deck Builder comes
// from $DCTEST/snapshot and $DCTEST/data2 (the prepared test-data copy), routed the way ui-quick.mjs does; the net is blocked.
// Status: PASS, FAIL (existing behaviour broken), GAP (V4 spec not met yet).
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const PWP = [process.env.PW, '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright'].find(p => p && fs.existsSync(p));
const { chromium } = require(PWP);
const here = path.dirname(new URL(import.meta.url).pathname), ROOT = process.env.ROOT ? path.resolve(process.env.ROOT) : path.resolve(here, '../../../../..');   // rebuild/ (ROOT: another copy, for the branch gate)
const DC = process.env.DCTEST || '/home/user/dc-test/proto', SNAP = DC + '/snapshot', D2 = DC + '/data2', PORT = process.env.PORT || '8790';
const BASE = 'http://127.0.0.1:' + PORT + '/', FX = JSON.parse(fs.readFileSync(here + '/fixtures/profile-v0.json', 'utf8')).localStorage;
const results = []; const R = (status, id, what, info) => { results.push({status, id, what, info: info || ''}); console.log(status.padEnd(6), id.padEnd(7), what, info ? '— ' + info : ''); };
const ok = (c, id, what, info) => R(c ? 'PASS' : 'FAIL', id, what, info), gap = (c, id, what, info) => R(c ? 'PASS' : 'GAP', id, what, info);
// the home screen's Deck Builder button: data-act="decks" up to Build 126, "my-decks" (My Decks) from Build 127
const DBK = '[data-act="my-decks"], [data-act="decks"]';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- server
let srv = null; const up = async () => { try { return (await fetch(BASE + 'index.html')).ok; } catch { return false; } };
process.on('exit', () => { if (srv) srv.kill(); });   // also when a check crashes: a stale server would serve a deleted gate tree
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
const DECKS = '[data-act="my-decks"], [data-act="decks"]';   // the home screen's way into the Deck Builder (my-decks since the V4 home screen, Build 127)
const WELCOME = {'cc.welcome.done': '1'};   // skip the first-launch sign-up screen
const loadFull = page => page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); }
  useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; useTags(JSON.parse(tg)); }, [cards, tags]);
const stripT = (k, v) => (k === 'updatedAt' || k === 'saveRev' ? undefined : v);
const savedDecks = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('cc.deckProfile') || 'null'); } catch { return null; } });   // the saved deck list, as stored
const diff = (a, b) => { const o = []; for (const d of a.decks){ const x = b.decks.find(y => y.id === d.id); if (!x) { o.push(d.id + ' gone'); continue; } for (const k of new Set([...Object.keys(d), ...Object.keys(x)])) if (k !== 'updatedAt' && JSON.stringify(d[k]) !== JSON.stringify(x[k])) o.push(d.id + '.' + k); } return o.join(',') || 'no deck differs'; };
const FXIDS = JSON.parse(FX['cc.deckProfile']).decks.map(d => d.id), sigF = p => JSON.stringify(p && p.decks.filter(d => FXIDS.includes(d.id)), stripT) + (p && p.decks.length);   // fixture decks + count (a swapped draft saves itself and finishes its own bookkeeping later)
const sig = p => JSON.stringify(p && p.decks, stripT);

// ===================== S16: no automatic deck saving before confirmation =====================
if (haveData){
  const {ctx, page} = await mk({viewport: {width: 1300, height: 900}}, Object.assign({}, FX));
  await page.goto(BASE + 'deck/index.html'); await sleep(1500); await loadFull(page); await sleep(1200);
  const p0 = await savedDecks(page), s0 = sig(p0), n0 = p0 ? p0.decks.length : -1;
  ok(n0 === 3, 'S16-0', 'Fixture profile with 3 saved decks is loaded in the Deck Builder', 'saved decks: ' + n0);
  // a) generate a deck (the Generate flow): it must stay a draft
  const gen = await page.evaluate(async () => { try { await startPlan("Atraxa, Praetors' Voice", [], null, null, {fill: 'apex', mechChosen: true, aims: []}); } catch (e) { return {err: String(e)}; }
    await new Promise(r => setTimeout(r, 1500)); return {draft: !!S.draft, cards: S.draft ? S.draft.cards.length : 0, mem: S.profile.decks.length, id: S.draft && S.draft.id}; });
  const p1 = await savedDecks(page);
  ok(gen.draft && gen.cards > 90, 'S16-a0', 'Generate builds a draft deck to review', JSON.stringify(gen));
  gap(sig(p1) === s0 && gen.mem === 3, 'S16-a', 'Generating a deck does not change the saved deck list', 'saved decks ' + (p1 ? p1.decks.length : '?') + ', in memory ' + gen.mem);
  // b) a swap on the unsaved draft must not turn it into a saved deck
  const sw = await page.evaluate(async () => { const d = S.draft; if (!d) return {none: 'no draft'}; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.syncRecs = true; $('#modal').hidden = true; recsFor.k = null; render();
    try { await recsReady(d); } catch (e) {}
    for (let i = 0; i < 300 && !document.querySelector('.paths [data-act="swap"]'); i++) await new Promise(r => setTimeout(r, 100));
    const b = document.querySelector('.paths [data-act="swap"]'); if (!b) return {none: 'no Swap button within 30 s'}; const before = JSON.stringify(d.cards); b.click(); await new Promise(r => setTimeout(r, 1500));
    return {changed: JSON.stringify((S.draft || S.profile.decks.find(x => x.id === d.id) || d).cards) !== before, stillDraft: !!S.draft, mem: S.profile.decks.length}; });
  const p2 = await savedDecks(page);
  if (sw.none) R('GAP', 'S16-b', 'Swapping a card on an unsaved deck does not save it', 'not exercised: ' + sw.none);
  else gap(sw.stillDraft && sig(p2) === s0, 'S16-b', 'Swapping a card on an unsaved deck does not save it', JSON.stringify(sw) + ', saved decks ' + (p2 ? p2.decks.length : '?') + ' (events.js "a swap on a draft makes it one of your decks")');
  // c) an unsaved deck (a precon, loaded for review) stays out of the list until Save deck is pressed; Save adds it
  const base = (await savedDecks(page)), sb = sig(base);
  await page.evaluate(async () => { S.draft = null; await loadPreconLive('wakanda-forever', 'Wakanda Forever'); S.view = 'decks'; S.open = true; S.tab = 'list'; render(); await new Promise(r => setTimeout(r, 1500)); });
  const pc = await savedDecks(page), isDraft = await page.evaluate(() => !!S.draft);
  gap(isDraft && sigF(pc) === sigF(base), 'S16-c0', 'Loading a precon for review does not change the saved deck list', 'draft ' + isDraft + ', saved decks ' + base.decks.length + ' -> ' + pc.decks.length + ' ' + diff(base, pc));
  // the page re-renders while the deck is worked out, so a found button can go stale: click through a locator, retrying
  { const L = page.locator('[data-act="draft-save"]').first(); let done = false;
    for (let i = 0; i < 3 && !done; i++) { try { if (await L.count()) { await L.click({timeout: 5000}); done = true; } else break; } catch (e) { await sleep(500); } }
    if (!done) await page.evaluate(() => handleAct('draft-save')); }
  // the save is written a moment later (touch: 700 ms) and a busy machine can hold it up: wait up to 8 s for it
  let p3 = await savedDecks(page);
  for (let i = 0; i < 16 && p3.decks.length !== base.decks.length + 1; i++) { await sleep(500); p3 = await savedDecks(page); }
  ok(p3.decks.length === base.decks.length + 1, 'S16-c', 'Pressing Save deck adds the deck to the saved list', 'saved decks ' + base.decks.length + ' -> ' + p3.decks.length);
  // d) start a new deck: nothing is saved until Save
  const s3 = sig(p3), nd = await page.evaluate(async () => { handleAct('new-deck', 'commander'); await new Promise(r => setTimeout(r, 1500)); return {draft: !!S.draft, mem: S.profile.decks.length, setup: !!S.setup}; });
  const p4 = await savedDecks(page);
  gap(sigF(p4) === sigF(p3), 'S16-d', 'Starting a new deck does not change the saved deck list until Save', JSON.stringify(nd) + ', saved decks ' + p3.decks.length + ' -> ' + p4.decks.length + (sigF(p4) === sigF(p3) ? '' : ', deck list differs'));
  await ctx.close();
} else R('GAP', 'S16-0', 'S16 needs card data', 'no ' + SNAP + '/cards.json.gz (set DCTEST)');

// ===================== S20: existing user-data preservation =====================
const raw0 = FX['cc.deckProfile'], P0 = JSON.parse(raw0), G0 = JSON.parse(FX['ccv07-profile']);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const [tag, url] of [['main', 'index.html'], ['deck', 'deck/index.html']]){
  const {ctx, page} = await mk({viewport: {width: 1300, height: 900}}, Object.assign({}, FX));
  const read = () => page.evaluate(() => ({view: (typeof S === 'object' && S ? (S.view = 'decks', S.open = false, render(), 1) : 0), prof: localStorage.getItem('cc.deckProfile'), game: localStorage.getItem('ccv07-profile'), text: document.body.innerText}));
  await page.goto(BASE + url); await sleep(2500); const a = await read(); await page.reload(); await sleep(2500); const b = await read(); await page.goto(BASE + url); await sleep(1500); const c = await read();
  const keep = s => { let p; try { p = JSON.parse(s); } catch { return {why: 'unreadable'}; } if (!p || !Array.isArray(p.decks)) return {why: 'no decks'};
    const lost = []; for (const d of P0.decks){ const x = p.decks.find(y => y.id === d.id); if (!x) lost.push('deck ' + d.id); else { if (!same(x.cards, d.cards)) lost.push('cards of ' + d.id); if (x.commander !== d.commander || x.name !== d.name) lost.push('name/commander of ' + d.id); if (!same(x.want, d.want)) lost.push('buy list of ' + d.id); } }
    if (!same(p.library, P0.library)) lost.push('collection'); if (!same(p.want, P0.want)) lost.push('buy list'); return {lost}; };
  const results3 = [a, b, c].map(x => keep(x.prof)), lostAll = results3.flatMap(x => x.lost || [x.why]);
  ok(!lostAll.length, 'S20-' + tag + '-a', `${url}: every saved deck, card, collection and buy-list entry survives load, reload and a second visit`, lostAll.length ? 'lost: ' + [...new Set(lostAll)].join(', ') : 'identical bytes after load: ' + (a.prof === raw0) + ', after reload: ' + (b.prof === raw0));
  const g = s => { try { const p = JSON.parse(s); return p.account && p.account.displayName === G0.account.displayName && same(p.account.preferredPlayerNames, G0.account.preferredPlayerNames); } catch { return false; } };
  ok(g(c.game), 'S20-' + tag + '-b', `${url}: game-side profile (player name and saved player names) survives`, c.game ? c.game.slice(0, 80) : 'missing');
  if (tag === 'deck') ok(P0.decks.every(d => /./.test(d.name) && c.text.toUpperCase().includes(d.name.toUpperCase().slice(0, 12))) || /3 deck/i.test(c.text), 'S20-deck-c', 'Deck Builder screen lists the saved decks by name', c.text.replace(/\s+/g, ' ').slice(0, 120));
  await ctx.close();
}

// ===================== S22 (and S21 navigation): game and Deck Builder routes from the home screen =====================
{ const {ctx, page} = await mk({viewport: {width: 1180, height: 820}, hasTouch: true}, Object.assign({}, FX)); const e0 = errs.length;
  const txt = () => page.evaluate(() => document.body.innerText), step = async (sel) => { try { await page.click(sel, {timeout: 5000}); await sleep(700); return true; } catch { return false; } };
  await page.goto(BASE + 'index.html'); await sleep(2000);
  ok(await page.isVisible('[data-act="start"]') && await page.isVisible(DECKS), 'S22-a', 'Home screen shows Play Game and My Decks (Deck Builder)', (await txt()).replace(/\s+/g, ' ').slice(0, 80));
  const s1 = await step('[data-act="start"]'), modes = await page.$$eval('[data-mode]', e => e.map(x => x.dataset.mode));
  ok(s1 && modes.length >= 3, 'S22-b', 'Start Game opens the game-mode screen with its modes', modes.join(','));
  const s2 = await step('#mode-fully-tracked'), plays = await page.$$eval('[data-play]', e => e.map(x => x.dataset.play));
  ok(s2 && plays.includes('local'), 'S22-c', 'Guided Play offers One device', plays.join(','));
  const s3 = await step('[data-play="local"]'), t3 = await txt();
  ok(s3 && /Player Setup/i.test(t3) && /Add player/i.test(t3) && await page.isVisible('text=Saved decks'), 'S22-d', 'One device opens Player Setup (players, deck choice, Add player)', t3.replace(/\s+/g, ' ').slice(0, 70));
  await page.goto(BASE + 'index.html'); await sleep(1500); await page.click(DECKS); await sleep(2500);
  const t5 = await page.evaluate(() => ({url: location.pathname, S: typeof S, nav: document.querySelectorAll('[data-act="nav"]').length, brand: /DECK BUILDER/i.test(document.body.innerText) || (!!document.querySelector(".brand") && /Deck Builder/.test(document.title)), view: S.view}));
  ok(t5.url === '/deck/' && t5.S === 'object' && t5.nav > 0 && t5.brand && t5.view === 'decks', 'S22-e', 'My Decks button opens the Deck Builder with its navigation', JSON.stringify(t5));
  const home = await page.$('.cc-home'); let back = false; if (home){ await home.click(); await sleep(1800); back = !(await page.evaluate(() => location.pathname)).startsWith('/deck/'); }
  ok(back, 'S21-nav', 'The Deck Builder has a way back to the Commander Companion home screen', home ? 'url ' + page.url() : 'no .cc-home button');
  ok(errs.length === e0, 'S22-f', 'No page errors on these routes', errs.slice(e0).join(' | '));
  await ctx.close(); }

// ===================== S22 Test Deck (Phase 12): a saved deck opens the game's Player Setup with that deck =====================
// openDeck: the Deck Builder with one saved deck open (no card data needed for the bar)
const openDeck = (page, id) => page.evaluate(id => { S.deckId = id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); }, id);
const setupSeat = page => page.evaluate(() => { const t = document.body.innerText; return {path: location.pathname, setup: /Player Setup/i.test(t), guided: /Guided Play/i.test(t),
  tabs: [...document.querySelectorAll('[data-act="tab"][data-seat]')].map(b => b.innerText.replace(/\s+/g, ' ').trim()),
  cmd: (document.querySelector('[data-field="commander1"]') || {}).value || '', ret: sessionStorage.getItem('cc.return')}; });
{ const {ctx, page} = await mk({viewport: {width: 1180, height: 820}, hasTouch: true}, Object.assign({}, FX)); const e0 = errs.length;
  await page.goto(BASE + 'deck/index.html'); await sleep(2500); await openDeck(page, 'fx1'); await sleep(600);
  const btn = await page.$('[data-act="test-deck"]');
  ok(!!btn && await btn.isVisible(), 'S22-g', 'A saved deck shows a Test Deck button', btn ? await btn.innerText() : 'no button');
  if (btn){ await btn.click(); await page.waitForURL(u => !new URL(u).pathname.startsWith('/deck/'), {timeout: 8000}).catch(() => {}); await sleep(2000); }
  const s = await setupSeat(page);
  ok(s.path === '/' || s.path === '/index.html', 'S22-h', 'Test Deck leaves the Deck Builder for the game', s.path);
  ok(s.setup && s.guided && s.tabs.length === 2, 'S22-i', 'It opens Guided Play Player Setup with two seats', JSON.stringify(s.tabs));
  ok(/✓ Atraxa Counters/.test(s.tabs[0] || '') && s.cmd === "Atraxa, Praetors' Voice", 'S22-j', 'Seat 1 has the tested deck and its commander filled in', (s.tabs[0] || '') + ' / ' + s.cmd);
  // idea testbot: seat 2 is the practice bot with the deck's first practice-game opponent (an empty seat for a person when there is none)
  ok(/^Practice bot\b.*✓ \S/.test(s.tabs[1] || '') || /Needs a deck/.test(s.tabs[1] || ''), 'S22-k', 'Seat 2 is the practice bot with a precon (or waits for an opponent deck)', s.tabs[1] || '');
  ok(s.ret === null, 'S22-l', 'The hand-off is used once (cc.return cleared)', String(s.ret));
  // the deck that reaches the game is the saved list: commander first, every card of the deck, nothing else
  const want = JSON.parse(FX['cc.deckProfile']).decks.find(d => d.id === 'fx1'), wantN = 1 + want.cards.filter(e => e.n !== want.commander).reduce((n, e) => n + e.q, 0);
  await page.click('[data-act="tab"][data-seat="1"]').catch(() => {}); await sleep(300); await page.click('[data-act="tab"][data-seat="0"]').catch(() => {}); await sleep(300);
  const back = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^(Back|← Back|Cancel)$/i.test(x.innerText.trim())); return !!b; });
  ok(back, 'S22-m', 'Player Setup keeps its own way back', back ? 'back button present' : 'none');
  // a draft (generated, not confirmed) has no Test Deck: Save first
  await page.goto(BASE + 'deck/index.html'); await sleep(2500);
  const dr = await page.evaluate(() => { const d = JSON.parse(JSON.stringify(S.profile.decks.find(x => x.id === 'fx2'))); d.id = 'draft-x'; S.draft = d; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
    const b = document.querySelector('[data-act="test-deck"]'); const r = {btn: !!b, ok: ccTestDeck(d)}; S.draft = null; return r; });
  ok(!dr.btn && dr.ok === false, 'S22-n', 'An unsaved draft has no Test Deck (save it first)', JSON.stringify(dr));
  const nc = await page.evaluate(() => ccTestBlock(S.profile.decks.find(x => x.id === 'fx3')));
  ok(/Commander/.test(nc), 'S22-o', 'A non-Commander deck is refused with a reason', nc);
  const gd = await page.evaluate(() => { const g = ccGameDeck(S.profile.decks.find(x => x.id === 'fx1')); return {id: g.id, lines: g.deckList.split('\n'), n: g.deckList.split('\n').reduce((n, l) => n + parseInt(l), 0)}; });
  ok(gd.id === 'fx1' && gd.lines[0] === "1 Atraxa, Praetors' Voice" && gd.n === wantN, 'S22-p', 'The game gets the saved list: commander first, then every card', 'cards ' + gd.n + ' of ' + wantN);
  // idea testbot: with a practice-game opponent, seat 2 is the practice bot with that deck, commander first
  const bs = await page.evaluate(() => { const keep = window.realOpponents; window.realOpponents = () => [{name: 'Elven Empire', cmds: ['Lathril, Blade of the Elves'], entries: [{n: 'Lathril, Blade of the Elves', q: 1}, {n: 'Forest', q: 98}, {n: 'Sol Ring', q: 1}]}];
    try { return ccTestSeats(S.profile.decks.find(x => x.id === 'fx1'))[1]; } finally { window.realOpponents = keep; } });
  ok(bs && bs.bot === true && bs.name === 'Practice bot' && bs.deckName === 'Elven Empire' && bs.commander1 === 'Lathril, Blade of the Elves' && bs.deckList.split('\n')[0] === '1 Lathril, Blade of the Elves' && bs.deckList.split('\n').reduce((n, l) => n + parseInt(l), 0) === 100,
    'S22-r', 'Seat 2 is the practice bot with the deck\'s practice-game opponent', JSON.stringify(bs && {bot: bs.bot, name: bs.name, deck: bs.deckName, cmd: bs.commander1}));
  ok(errs.length === e0, 'S22-q', 'No page errors on the Test Deck route', errs.slice(e0).join(' | '));
  await ctx.close(); }

// ===================== S23 iPhone / S24 iPad: layout =====================
const DEV = [
  ['S23', 'iPhone portrait 393x852', {viewport: {width: 393, height: 852}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, true],
  ['S23', 'iPhone landscape 852x393', {viewport: {width: 852, height: 393}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, false],
  ['S24', 'iPad landscape 1180x820', {viewport: {width: 1180, height: 820}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, false]];
const GEOM = ks => { const W = innerWidth, se = document.scrollingElement; const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const bad = []; for (const k of ks){ const e = [...document.querySelectorAll(k)].find(vis); if (!e) bad.push(k + ' missing'); else { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1) bad.push(k + ' outside x ' + Math.round(r.left) + '..' + Math.round(r.right)); } }
  const gate = document.getElementById('rotateGate'), gv = !!gate && getComputedStyle(gate).display !== 'none';
  return {sw: se.scrollWidth, iw: W, over: se.scrollWidth > W + 1, bad, gate: gv}; };
for (const [sid, label, o, portrait] of DEV){
  const {ctx, page} = await mk(o, Object.assign({}, FX)); const e0 = errs.length, G = async keys => page.evaluate(GEOM, keys);
  const rep = (id, what, g, extra) => ok(!g.over && !g.bad.length, id, `${label}: ${what} has no sideways overflow and its key buttons are visible inside the screen`, `scrollWidth ${g.sw} vs ${g.iw}${g.bad.length ? '; ' + g.bad.join(', ') : ''}${extra || ''}`);
  const tag = sid + (o.viewport.width === 393 ? 'p' : o.viewport.width === 852 ? 'l' : 'i');
  // main app: home and game setup (landscape only app: in portrait the "rotate your device" screen must cover it and still not overflow)
  await page.goto(BASE + 'index.html'); await sleep(2000);
  if (portrait){ const g = await G([]); ok(!g.over && g.gate, tag + '-home', `${label}: home shows the rotate-to-landscape screen (landscape-only app), no sideways overflow`, JSON.stringify(g)); }
  else { rep(tag + '-home', 'home screen', await G(['[data-act="start"]', DECKS, '[data-act="profile"]', '[data-act="settings"]']));
    await page.click('[data-act="start"]'); await sleep(600); await page.click('#mode-fully-tracked'); await sleep(600); await page.click('[data-play="local"]'); await sleep(1000);
    rep(tag + '-setup', 'game setup (Player Setup)', await G(['button'])); }
  // Deck Builder: main screens (needs no card data)
  await page.goto(BASE + 'deck/index.html'); await sleep(2500);
  for (const v of ['home', 'decks', 'deck', 'buy', 'library', 'profile']){
    const clicked = await page.evaluate(v => { const b = [...document.querySelectorAll('[data-act="nav"]')].find(x => x.dataset.v === v && x.getBoundingClientRect().width > 0); if (b){ b.click(); return true; } return false; }, v);
    if (!clicked) await page.evaluate(v => { S.view = v; S.open = false; render(); }, v); await sleep(700);
    rep(tag + '-db-' + v, 'Deck Builder ' + v + ' screen', await G([v === 'home' ? '[data-act="nav"]' : '.nav [data-act="nav"]']), clicked ? '' : ' (opened by code, no nav button)'); }
  // Test Deck: the button sits inside the screen on the open deck, and the setup it opens fits (landscape: the game is landscape only)
  await openDeck(page, 'fx1'); await sleep(700);
  rep(tag + '-db-test', 'open deck with Test Deck', await G(['[data-act="test-deck"]']));
  if (!portrait){ await page.click('[data-act="test-deck"]'); await page.waitForURL(u => !new URL(u).pathname.startsWith('/deck/'), {timeout: 8000}).catch(() => {}); await sleep(2000);
    const g = await G(['[data-act="tab"][data-seat="0"]', '[data-act="tab"][data-seat="1"]']), t = await page.evaluate(() => document.body.innerText);
    if (!/✓ Atraxa Counters/.test(t)) g.bad.push('deck not in seat 1');
    rep(tag + '-testsetup', 'Player Setup opened by Test Deck', g); }
  ok(errs.length === e0, tag + '-err', `${label}: no page errors`, errs.slice(e0).join(' | '));
  await ctx.close();
}

await browser.close(); if (srv) srv.kill();
const n = s => results.filter(r => r.status === s).length, nf = n('FAIL'), ng = n('GAP');
console.log(`${n('PASS')} passed, ${nf} failed, ${ng} gaps`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({passed: n('PASS'), failed: nf, gaps: ng, results}, null, 1));
process.exit(nf || (process.env.STRICT === '1' && ng) ? 1 : 0);
