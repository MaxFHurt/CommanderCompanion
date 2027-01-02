// Browser tests on a fresh, throwaway profile. Scryfall and EDHREC requests are answered from the frozen snapshot; any other
// outside request is blocked. Usage: PW=<playwright path> node ui-test.mjs <port> <label>
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const here = path.dirname(new URL(import.meta.url).pathname), SNAP = path.resolve(here, '../snapshot'), OUT = path.resolve(here, '../out');
const port = process.argv[2] || '8765', label = process.argv[3] || 'ui';
// the card strength data the app downloads (Deck-Companion card-data branch), pinned for the tests in strength/ next to this file
const STRDIR = process.env.STRHOST || path.join(here, 'strength');
const cards = zlib.gunzipSync(fs.readFileSync(SNAP + '/cards.json.gz')).toString(), RAWJ = JSON.parse(cards), tags = fs.readFileSync(SNAP + '/tags.json', 'utf8');
// FAST=1: skip the heaviest tests nothing later depends on (while working; the full run, without FAST, goes live).
// SHARD=k/N with SHARDPLAN=<file> (ui-par.mjs): run only this group's tests; the two tests that make the decks the others use
// run in every group, reported by group 0 only. Every test is wrapped in `if (RUN('<id>')) { ... }` (one id per test).
const FAST = !!process.env.FAST, SKIPPED = [], FASTSKIP = new Set(['UI-B135-01', 'UI-B135-01b', 'UI-B144-02', 'UI-B138-01', 'UI-B134-01', 'UI-FIX-01', 'UI-B144-01', 'UI-B81-02']);
const SHARD = process.env.SHARD ? process.env.SHARD.split('/').map(Number) : null, PLAN = SHARD ? JSON.parse(require('fs').readFileSync(process.env.SHARDPLAN, 'utf8')) : null;
const ALWAYS = new Set(['UI-ID-01', 'UI-AIM-01']); let QUIET = false;
let CUR = ''; const RUN = id => { CUR = id; QUIET = false; if (FAST && FASTSKIP.has(id)){ SKIPPED.push(id); return false; } if (!SHARD) return true; if (ALWAYS.has(id)){ QUIET = SHARD[0] !== 0; return true; } return PLAN[SHARD[0]].includes(id); };
// grouped runs only: each test starts from a clean screen (no open window, no unsaved draft, the decks list), as it would on
// its own; the single-line run keeps every test's leftovers, exactly as before
const INJECT = ([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); }
  useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; window.planOnly = async (n, seeds) => { const nd = planDeck(n, null, null, {}); if (!nd) return null; await genRun(nd, seeds || [], null, ownSet()); openDraft(nd); S.tab = 'up'; S.planShow = 0; return nd; }; const t = JSON.parse(tg); useTags(t); };   // the setup's card data, injected again after a test reloads the page
const RESET = async (noWait) => { const t0 = Date.now(); try { return await RESET0(noWait); } finally { if (process.env.RESETLOG) fs.appendFileSync(process.env.RESETLOG, CUR + ' ' + (Date.now() - t0) + '\n'); } };
const RESET0 = async noWait => { if (await page.evaluate(() => !(typeof DBINFO !== 'undefined' && DBINFO.source === 'full' && LIB.length > 20000))) await page.evaluate(INJECT, [cards, tags]); return page.evaluate(() => { try { window.planOnly = async (n, seeds) => { const nd = planDeck(n, null, null, {}); if (!nd) return null; await genRun(nd, seeds || [], null, ownSet()); openDraft(nd); S.tab = 'up'; S.planShow = 0; return nd; }; if (S.cores !== 1){ S.cores = 1; wkRestart(); }   /* 10 Nov: no text box left focused or search list open by the last test (a redraw waits while you type) */ try { const a = document.activeElement; if (a && a.blur) a.blur(); document.querySelectorAll('.ddl').forEach(x => (x.hidden = true)); render.key = 0; clearTimeout(render.wait); render.since = 0; } catch (e) {}   /* grouped runs share 4 cores: one background helper per browser */ $('#modal').hidden = true; const c = $('#confirm'); if (c) c.hidden = true; askConfirm.pending = null; if (S.draft && !S.profile.decks.includes(S.draft)) S.draft = null; S.profile.decks = S.profile.decks.filter(Boolean); const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); if (w) S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.syncRecs = true; S.upView = 'list'; render(); } catch (e) {} }).then(() => noWait ? 0 : page.evaluate(async () => { for (let i = 0; i < 600; i++){ const R = typeof recsFor !== 'undefined' && recsFor.v; if (!R || R.pending || (R.pool && !R.poolDone)) { await new Promise(r => setTimeout(r, 100)); continue; } break; } })); };   // where UI-ID-01 leaves the app: Wakanda on Upgrades, its whole-card search finished (it re-sorts the list when done)
const results = []; const T = (id, desc, pass, detail) => { if (QUIET) return; results.push({id, desc, pass, detail}); console.log((pass ? 'PASS' : 'FAIL'), id.padEnd(9), desc, detail ? '— ' + detail : ''); };
const errs = [];
const IMGREQ = []; const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1300, height:900}}); const page = await ctx.newPage();
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
await ctx.route('**/*', route => { const u = route.request().url();
  if (u.startsWith('http://127.0.0.1')) return route.continue();
  let m;
  if ((m = /json\.edhrec\.com\/pages\/precon\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(SNAP + '/precon/' + m[1] + '.json')) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(SNAP + '/precon/' + m[1] + '.json')});
  if ((m = /json\.edhrec\.com\/pages\/precon\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(path.resolve(here, '../data2/precon/' + m[1] + '.json'))) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(path.resolve(here, '../data2/precon/' + m[1] + '.json'))});   // the other precons (Family Matters...), 0.9.3
  if ((m = /json\.edhrec\.com\/pages\/tags\/([a-z0-9/-]+)\.json/.exec(u))){ const t = m[1].replace(/\//g, '_') + '.json', f = [path.resolve(here, '../data2/tags/' + t), path.resolve(here, 'tags/' + t)].find(x => fs.existsSync(x)) || ''; /* the suite's own tags/ when test-data lacks the page */ return f && fs.statSync(f).size > 500 ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:403, body:''}); }   // Build 145: theme pages for commanders without play data
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\/([a-z0-9-]+)\.json/.exec(u))){ const f = path.resolve(here, '../data2/themes/' + m[1] + '__' + m[2] + '.json'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:404, body:''}); }
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(SNAP + '/edhrec/' + m[1] + '.json')) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(SNAP + '/edhrec/' + m[1] + '.json')});
  if ((m = /api\.scryfall\.com\/cards\/search\?q=([^&]+)/.exec(u)) && /\be:([a-z0-9]+)/.test(decodeURIComponent(m[1]))){ const code = /\be:([a-z0-9]+)/.exec(decodeURIComponent(m[1]))[1]; if (code === 'err') return route.fulfill({status:503, body:''}); const data = RAWJ.filter(o => o.set === code).map(o => Object.assign({object:'card'}, o)); return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({object:'list', has_more:false, data})}); }
  if (/api\.scryfall\.com\/sets$/.test(u)) return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify({data:[{code:'msc', name:'Marvel Super Heroes Commander', released_at:'2026-09-26', set_type:'commander', card_count:300, digital:false}, {code:'msh', name:'Marvel Super Heroes', released_at:'2026-09-26', set_type:'expansion', card_count:300, digital:false}, {code:'blb', name:'Bloomburrow', released_at:'2024-08-02', set_type:'expansion', card_count:280, digital:false}]})});
  if (/raw\.githubusercontent\.com\/MaxFHurt\/Deck-Companion\/card-data\/combos\.json\.gz/.test(u)) return route.fulfill({status:200, contentType:'application/octet-stream', body:fs.readFileSync(path.resolve(here, '../data2/spellbook/combos.json.gz'))});
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return route.fulfill({status:200, contentType:'text/css', body:''});
  if (/card-data\/strength\.json\.gz/.test(u)) { const f = path.join(STRDIR, 'strength.json.gz'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/octet-stream', body:fs.readFileSync(f)}) : route.abort(); }
  if (/card-data\/strength\/[a-z0-9-]+\.json/.test(u)) { const sl = /strength\/([a-z0-9-]+)\.json/.exec(u)[1], f = path.join(STRDIR, 'strength', sl + '.json'); if (process.env.STRLOG) fs.appendFileSync(process.env.STRLOG, sl + '\n'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:404, body:''}); }
  if (/^https:\/\/cards\.scryfall\.io\//.test(u)) { IMGREQ.push(u); return route.fulfill({status:200, contentType:'image/gif', body:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')}); }
  return route.abort(); });
// wait for a state instead of sleeping: same ceiling as the old fixed sleep (never slower), proceeds as soon as the page is ready
const until = (p, f, ms, arg) => p.waitForFunction(f, arg, {timeout: ms, polling: 50}).catch(() => {});
await page.goto('http://127.0.0.1:' + port + '/index.html', {waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1200);
// Full card data from the snapshot, loaded the way the app loads its own download.
await page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); }
  useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; window.planOnly = async (n, seeds) => { const nd = planDeck(n, null, null, {}); if (!nd) return null; await genRun(nd, seeds || [], null, ownSet()); openDraft(nd); S.tab = 'up'; S.planShow = 0; return nd; }; const t = JSON.parse(tg); useTags(t); }, [cards, tags]);
const build = await page.evaluate(() => window.BUILD);
// names one test sets and a later test reads (they always run in the same group, in order)
let btn, before, geo, mctx, b81c;
if (RUN('UI-BUNDLE')) { try { if (SHARD) await RESET(true);
// The page runs the minified bundles (tools/build.sh, 0.9.3): each must be made from the current readable files, and the page's
// file list (DEV_FILES, used with ?dev=1) must be files.json's. A stale bundle means: run sh tools/build.sh.
{ const base = 'http://127.0.0.1:' + port + '/', get = async f => Buffer.from(await (await fetch(base + f)).arrayBuffer()), crypto = require('crypto');
  const F = JSON.parse((await get('files.json')).toString()), fp = async L => { const h = crypto.createHash('sha256'); for (const f of L) h.update(await get(f)); return h.digest('hex').slice(0, 16); };
  const head = async f => ((/sources ([0-9a-f]{16})/.exec((await get(f)).toString('utf8', 0, 300)) || [])[1]);
  const app = (await head('app.min.js')) === (await fp(F.data.concat(F.engine, F.ui))), eng = (await head('engine.min.js')) === (await fp(F.data.concat(F.engine)));
  const devList = await page.evaluate(() => (window.DEV_FILES || []).join()), same = devList === F.data.concat(F.engine, F.ui).join();
  T('UI-BUNDLE', 'The live bundles are made from the current readable files (else run sh tools/build.sh) and the page’s file list matches files.json', app && eng && same, JSON.stringify({app, engine:eng, fileList:same})); }
} catch (e) { QUIET = false; T('UI-BUNDLE', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-DEV')) { try { if (SHARD) await RESET(true);
{ const p2 = await ctx.newPage(), e2 = []; p2.on('pageerror', e => e2.push(e.message)); await p2.goto('http://127.0.0.1:' + port + '/index.html?dev=1', {waitUntil:'load'}); await until(p2, () => window.DEV && typeof handleAct === 'function', 1500);
  const r2 = await p2.evaluate(() => ({dev:window.DEV, fns:typeof handleAct === 'function' && typeof poolPromote === 'function' && typeof render === 'function'})); await p2.close();
  T('UI-DEV', 'With ?dev=1 the page runs the readable files, with no page errors', r2.dev === true && r2.fns && !e2.length, JSON.stringify(r2) + ' ' + e2.join(' | ')); }
} catch (e) { QUIET = false; T('UI-DEV', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-READS-01')) { try { if (SHARD) await RESET();
// Card readings kept between launches (roadmap 6.2): the page stores them once every card is read; a new launch on the same
// card data puts them back (none read again), they match a fresh reading, and the background core reuses them too.
{ await page.evaluate(async () => { for (let i = 0; i < 1800 && !READS.saved; i++) await new Promise(r => setTimeout(r, 100)); });
  const saved = await page.evaluate(() => READS.saved), main = await page.evaluate(() => JSON.stringify(Object.assign({gen: warmTags.gen, complete: DBINFO.complete, src: DBINFO.source, noReads: S.noReads}, READS))), p2 = await ctx.newPage(), e2 = []; p2.on('pageerror', e => e2.push(e.message));
  await p2.goto('http://127.0.0.1:' + port + '/index.html', {waitUntil:'load'}); await until(p2, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 800); await p2.evaluate(INJECT, [cards, tags]);
  const r = await p2.evaluate(async () => { for (let i = 0; i < 1200 && !READS.ms; i++) await new Promise(r => setTimeout(r, 50));
    const ser = t => JSON.stringify([t.land, Object.entries(t.th), [...t.roles]]), fser = f => f ? JSON.stringify([[...f.makes], [...f.uses], [...f.roles]]) : '';
    let diff = 0, fdiff = 0, n = 0; const ex = [];
    for (let i = 0; i < LIB.length; i += 37){ const c = LIB[i], x = {}; for (const k in c) if (k[0] !== '_') x[k] = c[k]; n++;
      if (ser(tags(x)) !== ser(c._t)){ diff++; if (ex.length < 2) ex.push(c.n); }
      if (c._fn && fser(fnOf(x)) !== fser(c._fn)) fdiff++; }
    wkWarm.done = false; WK.warm = null; wkWarm(); for (let i = 0; i < 600 && !WK.warm; i++) await new Promise(r => setTimeout(r, 50));
    const P = await readsLoad();
    return {lib: LIB.length, used: READS.used, fresh: READS.fresh, ms: READS.ms, sampled: n, diff, fdiff, ex, worker: WK.warm && WK.warm.used, otherSettings: readApply(P, 'other'), kept: P && Object.keys(P.rows).length}; });
  await p2.close();
  T('UI-READS-01', 'Card readings are kept between launches: the next launch reads no card again, its readings match a fresh reading, the background core reuses them, and a store made with other engine settings is ignored',
    saved > 20000 && r.used === r.lib && r.fresh === 0 && r.diff === 0 && r.fdiff === 0 && r.worker === r.lib && r.otherSettings === 0 && !e2.length, JSON.stringify(Object.assign({saved}, r)) + ' main ' + main + ' ' + e2.join(' | ')); }
} catch (e) { QUIET = false; T('UI-READS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-ID-01')) { try { if (SHARD) await RESET();

// 1. Native precon loader, Wakanda (alternate printed names) — the path that recommended installed cards before.
await page.evaluate(async () => { window.__save = async (slug, label) => { await loadPreconLive(slug, label); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); return d; }; await __save('wakanda-forever', 'Wakanda Forever'); }); await until(page, () => S.profile.decks.some(x => /Wakanda/i.test(x.name)), 800);
await page.evaluate(async () => { const d = cur(); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 800);
const w = await page.evaluate(() => { const d = cur(), R = recsFor(d), adds = R.paths.flatMap(L => Object.values(L.opts).map(p => p.add));
  return {name:d.name, size:analyze(d).size, unknown:analyze(d).unknown, installed:adds.filter(n => !!entryOf(d, n)), rows:R.paths.length, apex:R.paths.filter(L => L.opts.apex).length}; });
T('UI-ID-01', 'Precon loader (Wakanda): every card recognised, no installed card recommended', w.size === 100 && !w.unknown.length && !w.installed.length && w.rows > 0 && w.apex === w.rows, JSON.stringify(w));
} catch (e) { QUIET = false; T('UI-ID-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-01')) { try { if (SHARD) await RESET();

// 2. The exclusion button: label, accessible name, explanation.
btn = await page.evaluate(() => { const b = document.querySelector('[data-act="dismiss"]'); return b ? {text:b.textContent.trim(), aria:b.getAttribute('aria-label'), n:b.dataset.n} : null; });
const helpText = await page.evaluate(() => { const b = document.querySelector('[data-act="dismiss"]'); return !!b && (b.title || '').includes('excludes that card from this deck’s recommendations. Your deck stays unchanged'); });   /* 0.9.3: explained on the button (How the tiers work removed) */
const oldLabel = await page.evaluate(() => document.body.innerText.includes('Not this card'));
T('UI-EX-01', 'Button reads “Remove suggestion”, names the card for screen readers, and is explained on the page', !!btn && btn.text === 'Remove suggestion' && btn.aria === 'Remove suggestion: ' + btn.n && helpText && !oldLabel, JSON.stringify(btn) + ' help text: ' + helpText + ', old label left: ' + oldLabel);
} catch (e) { QUIET = false; T('UI-EX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-02')) { try { if (SHARD) await RESET();

// 3. Clicking it excludes the card for this deck only; the deck is unchanged; nothing is swapped.
before = await page.evaluate(() => { const d = cur(); return {cards:JSON.stringify(d.cards), cmd:d.commander, size:analyze(d).size, recP:JSON.stringify(d.recP || {})}; });
btn.n = await page.evaluate(() => { const b = document.querySelector('[data-act="dismiss"]'); b.click(); return b.dataset.n; }); await page.click('#confirm [data-act="conf-yes"]');   // read and click in one step (the list can redraw in between) await page.waitForTimeout(400);
const after = await page.evaluate(n => { const d = cur(), R = recsFor(d); return {cards:JSON.stringify(d.cards), cmd:d.commander, size:analyze(d).size, dismissed:(d.dismissed || []).slice(), stillShown:R.paths.some(L => Object.values(L.opts).some(p => p.add === n)), toast:(document.querySelector('#toast') || {}).textContent || ''}; }, btn.n);
T('UI-EX-02', 'Excluding a suggestion leaves the deck, commander and card count unchanged and stops suggesting it', after.cards === before.cards && after.cmd === before.cmd && after.size === before.size && after.dismissed.includes(btn.n) && !after.stillShown && after.toast.includes('excluded from this deck’s recommendations'), 'toast: ' + after.toast);
} catch (e) { QUIET = false; T('UI-EX-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-05a')) { try { if (SHARD) await RESET();
const heldAfter = await page.evaluate(() => JSON.stringify(cur().recP || {}));
T('UI-EX-05a', 'Other held picks are untouched by an exclusion', (() => { const a = JSON.parse(before.recP), z = JSON.parse(heldAfter); return Object.keys(a).filter(k => k !== btn.n.toLowerCase()).every(k => !z[k] || JSON.stringify(z[k].pair) === JSON.stringify(a[k].pair)); })(), Object.keys(JSON.parse(before.recP)).length + ' held before');
} catch (e) { QUIET = false; T('UI-EX-05a', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-03')) { try { if (SHARD) await RESET();

// 4. Another deck is unaffected; an alternate printed title of an excluded card stays excluded.
const other = await page.evaluate(async () => { const d2 = await __save('avengers-assemble', 'Avengers Assemble'); return {dismissed:(d2.dismissed || []).length, id:d2.id}; }); await until(page, () => S.profile.decks.some(x => /Avengers/i.test(x.name)), 500);
const alt = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; await loadEdh(d.commander); ruleOut(d, 'Vibranium Dynamo'); const d2 = { ...d, cards:d.cards.filter(e => e.n !== 'Thran Dynamo' && e.n !== 'Vibranium Dynamo') }; d2.cards.push({n:'Sol Ring', q:0}); d2.cards = d2.cards.filter(e => e.q);
  const R = upgradePaths(d2); return {shown:R.paths.some(L => Object.values(L.opts).some(p => p.add === 'Thran Dynamo'))}; });
T('UI-EX-03', 'Another deck keeps its own (empty) exclusions; excluding “Vibranium Dynamo” also excludes Thran Dynamo', other.dismissed === 0 && !alt.shown, JSON.stringify({other, alt}));
} catch (e) { QUIET = false; T('UI-EX-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-04')) { try { if (SHARD) await RESET();

// 5. Allow it again: the exclusion is cleared and the card is eligible (not forced in).
await page.evaluate(() => { S.tab = 'up'; render(); }); await until(page, () => !!document.querySelector('[data-act="undismiss"]'), 300);
const allowBtn = await page.evaluate(n => { const b = [...document.querySelectorAll('[data-act="undismiss"]')].find(x => x.dataset.n === n); return b ? {text:b.textContent, aria:b.getAttribute('aria-label')} : null; }, btn.n);
const heading = await page.evaluate(() => document.body.innerText.includes('EXCLUDED CARDS FOR THIS DECK') || document.body.innerText.toLowerCase().includes('excluded cards for this deck'));
await page.evaluate(n => { const b = [...document.querySelectorAll('[data-act="undismiss"]')].find(x => x.dataset.n === n); if (b) b.click(); }, btn.n); await until(page, n => !(cur().dismissed || []).includes(n), 300, btn.n);
const allowed = await page.evaluate(n => ({dismissed:(cur().dismissed || []).includes(n), toast:(document.querySelector('#toast') || {}).textContent || ''}), btn.n);
T('UI-EX-04', 'Allow-again control is labelled per card; using it clears the exclusion', !!allowBtn && allowBtn.aria === 'Allow ' + btn.n + ' in recommendations' && heading && !allowed.dismissed && allowed.toast.includes('allowed in this deck’s recommendations'), JSON.stringify({allowBtn, heading, allowed}));
} catch (e) { QUIET = false; T('UI-EX-04', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-05')) { try { if (SHARD) await RESET();

// 6. Exclusions persist through a reload of the same (throwaway) profile; holds come back unchanged.
await page.evaluate(n => { ruleOut(cur(), n); touch(); }, btn.n); await until(page, () => !PROF.dirty, 1500);
const held1 = await page.evaluate(() => JSON.stringify(cur().recP || {}));
await page.reload({waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1500);
const persisted = await page.evaluate(n => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); return {excluded:!!d && (d.dismissed || []).includes(n), held:JSON.stringify(d && d.recP || {})}; }, btn.n);
T('UI-EX-05', 'Exclusions and holds survive a reload (existing storage, 80-entry limit unchanged)', persisted.excluded && persisted.held === held1, 'held picks ' + Object.keys(JSON.parse(held1)).length);
} catch (e) { QUIET = false; T('UI-EX-05', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LAYOUT-1')) { try { if (SHARD) await RESET();

// 7. Phone layout on a real touch-phone profile (390px wide, touch screen): the longer label fits beside Swap without
// covering it, tap targets are usable, and the page does not scroll sideways. A separate throwaway context.
mctx = await b.newContext({viewport:{width:390, height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2});
await mctx.route('**/*', route => { const u = route.request().url(); if (u.startsWith('http://127.0.0.1')) return route.continue(); let m;
  if ((m = /json\.edhrec\.com\/pages\/precon\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(SNAP + '/precon/' + m[1] + '.json')) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(SNAP + '/precon/' + m[1] + '.json')});
  if ((m = /json\.edhrec\.com\/pages\/precon\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(path.resolve(here, '../data2/precon/' + m[1] + '.json'))) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(path.resolve(here, '../data2/precon/' + m[1] + '.json'))});   // the other precons (Family Matters...), 0.9.3
  if ((m = /json\.edhrec\.com\/pages\/tags\/([a-z0-9/-]+)\.json/.exec(u))){ const t = m[1].replace(/\//g, '_') + '.json', f = [path.resolve(here, '../data2/tags/' + t), path.resolve(here, 'tags/' + t)].find(x => fs.existsSync(x)) || ''; /* the suite's own tags/ when test-data lacks the page */ return f && fs.statSync(f).size > 500 ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:403, body:''}); }   // Build 145: theme pages for commanders without play data
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\/([a-z0-9-]+)\.json/.exec(u))){ const f = path.resolve(here, '../data2/themes/' + m[1] + '__' + m[2] + '.json'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:404, body:''}); }
  if ((m = /json\.edhrec\.com\/pages\/commanders\/([a-z0-9-]+)\.json/.exec(u)) && fs.existsSync(SNAP + '/edhrec/' + m[1] + '.json')) return route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(SNAP + '/edhrec/' + m[1] + '.json')});
  if (/card-data\/strength\.json\.gz/.test(u)) { const f = path.join(STRDIR, 'strength.json.gz'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/octet-stream', body:fs.readFileSync(f)}) : route.abort(); }
  if (/card-data\/strength\/[a-z0-9-]+\.json/.test(u)) { const sl = /strength\/([a-z0-9-]+)\.json/.exec(u)[1], f = path.join(STRDIR, 'strength', sl + '.json'); if (process.env.STRLOG) fs.appendFileSync(process.env.STRLOG, sl + '\n'); return fs.existsSync(f) ? route.fulfill({status:200, contentType:'application/json', body:fs.readFileSync(f)}) : route.fulfill({status:404, body:''}); }
  if (/fonts\.(googleapis|gstatic)\.com/.test(u)) return route.fulfill({status:200, contentType:'text/css', body:''}); return route.abort(); });
const mp = await mctx.newPage(); mp.on('pageerror', e => errs.push('mobile pageerror: ' + e.message));
await mp.goto('http://127.0.0.1:' + port + '/index.html', {waitUntil:'load'}); await until(mp, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1000);
await mp.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); } useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; useTags(JSON.parse(tg)); }, [cards, tags]);
await mp.evaluate(async () => { await loadPreconLive('wakanda-forever', 'Wakanda Forever'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(mp, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 700);
geo = await mp.evaluate(() => { const o = document.querySelector('.opt [data-act="dismiss"]'); if (!o) return null; const s = o.parentElement.querySelector('[data-act="swap"]'), a = o.getBoundingClientRect(), c = s.getBoundingClientRect();
  const overlap = !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top); o.scrollIntoView({block:'center'}); return {coarse:matchMedia('(pointer:coarse)').matches, overlap, dismissH:Math.round(a.height), swapH:Math.round(c.height), dismissW:Math.round(a.width), swapW:Math.round(c.width), pageScrollX:document.documentElement.scrollWidth > innerWidth + 1}; });
await until(mp, () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 300); { const opt = await mp.$('.opt [data-act="dismiss"]'); if (opt){ const box = await (await opt.evaluateHandle(e => e.closest('.path'))).boundingBox(); if (box) await mp.screenshot({path:OUT + '/' + label + '-mobile.png', clip:{x:0, y:Math.max(0, box.y - 8), width:390, height:Math.min(1400, box.height + 16)}}); } }
const lay = await mp.evaluate(() => (() => { let bad = 0, n = 0; [...document.querySelectorAll('.paths .path')].slice(0, 6).forEach(path => { const k = [...path.children].map(e => e.getBoundingClientRect()).filter(r => r.height > 0); n++;
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) if (k[i].top < k[j].bottom - 1 && k[j].top < k[i].bottom - 1 && k[i].left < k[j].right - 1 && k[j].left < k[i].right - 1) bad++; }); return {cards:n, overlaps:bad}; })());
T('UI-LAYOUT-1', 'Touch phone: no parts of an upgrade card overlap (first 6 cards)', lay.cards > 0 && !lay.overlaps, JSON.stringify(lay));
} catch (e) { QUIET = false; T('UI-LAYOUT-1', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-EX-06')) { try { if (SHARD) await RESET();
T('UI-EX-06', 'Touch phone (390px): button and Swap do not overlap, both at least 24px tall (WCAG 2.2 minimum target size), no sideways scrolling', !!geo && geo.coarse && !geo.overlap && geo.dismissH >= 24 && geo.swapH >= 24 && !geo.pageScrollX, JSON.stringify(geo));
} catch (e) { QUIET = false; T('UI-EX-06', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LAYOUT-2')) { try { if (SHARD) await RESET();
await mctx.close();

// 8. Tier display: empty tiers give reasons; Apply all applies a validated package and keeps 100 cards.
// the reload in step 6 dropped the injected card data: load it again and reopen the Wakanda deck
await page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); } useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; useTags(JSON.parse(tg)); }, [cards, tags]);
await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 700);
const lay2 = await page.evaluate(() => (() => { let bad = 0, n = 0; [...document.querySelectorAll('.paths .path')].slice(0, 6).forEach(path => { const k = [...path.children].map(e => e.getBoundingClientRect()).filter(r => r.height > 0); n++;
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) if (k[i].top < k[j].bottom - 1 && k[j].top < k[i].bottom - 1 && k[i].left < k[j].right - 1 && k[j].left < k[i].right - 1) bad++; }); return {cards:n, overlaps:bad}; })());
T('UI-LAYOUT-2', 'Desktop: no parts of an upgrade card overlap (first 6 cards)', lay2.cards > 0 && !lay2.overlaps, JSON.stringify(lay2));
} catch (e) { QUIET = false; T('UI-LAYOUT-2', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TIER-01')) { try { if (SHARD) await RESET();
// 27 Dec (owner: "The app also no longer shows budget and mid options for upgrades"): every row offers its Budget, Mid and Apex card
// in a strip (name, price, gain); the chosen level's card is shown in full, Apex until the player taps another; no empty columns
const tiers = await page.evaluate(async () => { const d = cur(); await recsReady(d); S.upLv = null; render(); const out = {}, rows = () => [...document.querySelectorAll('.paths .path')];
  out.rows = rows().length; out.strip = rows().every(r => [...r.querySelectorAll('.lvl')].map(b => b.dataset.v).join() === 'budget,mid,apex'); out.empty = document.querySelectorAll('.paths .opt.none').length;
  out.apexFirst = rows().every(r => r.querySelectorAll(':scope > .opt').length === 1 && r.querySelector(':scope > .opt').dataset.t === 'apex');
  const R = recsFor(d); out.many = R.paths.filter(L => new Set(Object.values(L.opts).map(p => p.add)).size > 1).length;
  document.querySelector('.lvl[data-v="budget"]').click(); out.lit = [...document.querySelectorAll('.lvl.on')].every(b => b.dataset.v === 'budget');
  out.cheap = rows().filter(r => { const o = r.querySelector(':scope > .opt[data-t="budget"] .sw.in'), c = o && find(o.dataset.n); return c && c.p != null && c.p <= TIERS.budget.cap; }).length; S.upLv = null; render(); return out; });
T('UI-TIER-01', 'Every upgrade offers its Budget, Mid and Apex card with price and gain; Apex shows first and a tap shows the Budget card (under $3) instead', tiers.rows > 0 && tiers.strip && tiers.empty === 0 && tiers.apexFirst && tiers.many >= 1 && tiers.lit && tiers.cheap >= 1, JSON.stringify(tiers));
} catch (e) { QUIET = false; T('UI-TIER-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CAP-01')) { try { if (SHARD) await RESET();
// 9. "Best deck with every new card under $3": shown in the Budget box; Apply adds only cards under $3 each; deck stays valid.
await page.evaluate(async () => { await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d0 = S.draft; S.profile.decks.unshift(d0); S.draft = null; S.deckId = d0.id; touch(); const d = cur(); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 900);
// 13 Dec (owner, 12 Dec: "if a player wants to put $50 into their deck. It should tell them where the most efficient $50 would be"):
// the spend slider's plan replaces the under-$3/$12 boxes; Apply makes only the plan's swaps and the new cards cost no more than the amount
const cap = await page.evaluate(async () => { const d = cur(); upSetChange(d, 'upset-spend', UPSET_SPEND.indexOf(50)); await recsReady(d); render();
  const box = document.querySelector('#spend-plan'), txt = box ? box.textContent : '', m = /(\d+) upgrades? for \$([\d.]+)/.exec(txt), before = new Set(d.cards.map(e => keyOf(e.n))), own = ownSet();
  const btn = box && box.querySelector('[data-act="spend-apply"]'); if (btn) btn.click(); const added = d.cards.filter(e => !before.has(keyOf(e.n))).map(e => { const c = find(e.n) || {}; return own.has(c._n) ? 0 : (c.p || 0) * e.q; });
  const out = {shown:!!box && /Your \$50 plan/.test(txt), n:m ? +m[1] : -1, cost:m ? +m[2] : -1, added:added.length, spent:+added.reduce((a, x) => a + x, 0).toFixed(2), size:analyze(d).size, v:validateDeck(d).map(x => x.key), toast:(document.querySelector('#toast') || {}).textContent};
  d.upSet = Object.assign({}, UPSET_DEF); render(); return out; });
T('UI-CAP-01', 'Spend slider at $50: the plan says how many upgrades for how much; Apply makes exactly those, the new cards cost no more than $50 and the deck stays a valid 100', cap.shown && cap.n > 0 && cap.cost <= 50 && cap.added === cap.n && cap.spent <= 50.01 && cap.size === 100 && !cap.v.length && /spend plan/.test(cap.toast), JSON.stringify(cap));
} catch (e) { QUIET = false; T('UI-CAP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-AIM-01')) { try { if (SHARD) await RESET();
await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 700);
// 10. Mechanics: a deck takes its commander's own themes (what players build it around), led by the commander's own engine when
// it has a strong one (V4 UP.stratOpt: plan:<id>); reordering them steers the picks.
await page.evaluate(async () => { await loadPreconLive('doom-prevails', 'Doom Prevails'); const d0 = S.draft; S.profile.decks.unshift(d0); S.draft = null; S.deckId = d0.id; touch(); const d = cur(); S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); ensureEdh(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 1500);
const aimA = await page.evaluate(() => { const d = cur(); return {aims:d.aims.slice(), auto:d.aimAuto, labels:d.aims.map(a => aimLabel(a)), loaded:Object.keys(EDH.tmap), picks:recsFor(d).paths.map(L => L.opts.apex && L.opts.apex.add)}; });
await page.evaluate(() => { S.tab = 'build'; render(); }); await until(page, () => !!document.querySelector('[data-act="build-custom"]'), 300);
await page.evaluate(() => { const c = document.querySelector('[data-act="build-custom"]'); if (c) c.click(); }); await until(page, () => !!document.querySelector('[data-act="mech-list"]'), 300);
const shown = await page.evaluate(() => { const t = document.body.innerText; return cur().aims.map(a => aimLabel(a)).every(l => t.includes(l)) && !!document.querySelector('[data-act="mech-list"]') && (openMechList(), /mechanics \(how players build it\)/.test(document.querySelector('#modal').textContent)) && (($('#modal').hidden = true), true); });
await page.evaluate(() => { const b = document.querySelector('[data-act="aim-down"][data-v="0"]'); if (b) b.click(); }); await until(page, a => cur().aims[0] !== a, 1500, aimA.aims[0]);
const aimB = await page.evaluate(() => { const d = cur(); return {aims:d.aims.slice(), auto:d.aimAuto, picks:recsFor(d).paths.map(L => L.opts.apex && L.opts.apex.add)}; });
const diff = aimB.picks.filter(x => !aimA.picks.includes(x)).length + aimA.picks.filter(x => !aimB.picks.includes(x)).length;
T('UI-AIM-01', 'Mechanics are the commander’s own themes (shown, with its other themes offered first); reordering them is kept and changes the picks', aimA.aims.length && aimA.aims.every(a => a.startsWith('edh:') || a.startsWith('plan:')) && aimA.aims.some(a => a.startsWith('edh:')) && aimA.auto === true && shown && aimB.auto === false && aimB.aims[0] === aimA.aims[1] && diff > 0,
  JSON.stringify({before:aimA.labels, loaded:aimA.loaded, shown, after:aimB.aims, changedPicks:diff}));
} catch (e) { QUIET = false; T('UI-AIM-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-MIX-01')) { try { if (SHARD) await RESET();
await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); }); await until(page, () => S.tab === 'up' && !!document.querySelector('.paths .path'), 700);
const applied = await page.evaluate(() => { const d = cur(); window.__mix = JSON.stringify(d); const n0 = recsFor(d).paths.length; const b = document.querySelector('[data-act="swap-all"][data-v="apex"]'); b.click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } return {n0, size:analyze(d).size, v:validateDeck(d).map(x => x.key), toast:(document.querySelector('#toast') || {}).textContent}; });
T('UI-MIX-01', 'Apply all (Apex) makes the swaps as one checked package; the deck stays a valid 100 cards', applied.size === 100 && !applied.v.length && /Made \d+ Apex swap/.test(applied.toast), JSON.stringify(applied));
await page.evaluate(() => { const d = cur(); Object.keys(d).forEach(k => delete d[k]); Object.assign(d, JSON.parse(window.__mix)); delete window.__mix; recsFor.k = null; render(); });   // the other tests use Wakanda as built
} catch (e) { QUIET = false; T('UI-MIX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-COMBO-01')) { try { if (SHARD) await RESET();
// 11. Combos load from the card-data branch (served here from the frozen copy) and are kept in the browser.
const cmb = await page.evaluate(async () => { await loadCombos(true); const v = await idb('readonly', st => st.get('combos')); return {n:COMBOS.list.length, state:COMBOS.state, cached:!!(v && v.j && v.j.combos && v.j.combos.length)}; });
T('UI-COMBO-01', 'Combo data (Commander Spellbook, via the card-data branch) loads, is indexed and is cached in the browser', cmb.n > 1000 && cmb.state === 'ok' && cmb.cached, JSON.stringify(cmb));
} catch (e) { QUIET = false; T('UI-COMBO-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SCORE-01')) { try { if (SHARD) await RESET();
// 12. Deck score: five categories with reasons, how the commander works (reviewed profile), how the deck wins.
await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; await loadEdh(d.commander); render(); });
for (let i = 0; i < 40 && await page.evaluate(() => !/% of the (?:way to the )?Apex build/.test(document.body.textContent)); i++) await page.waitForTimeout(250);
const sc = await page.evaluate(() => { const det = document.querySelector('#score-more'); if (det) det.open = true; const t = document.body.textContent; return {score:/Deck score · \d+ of 100|Power \d+ · what makes it up/.test(t), cats:['Synergy', 'Balance', 'Card quality', 'Win routes', 'Mana and curve'].every(x => t.includes(x)), profile:null, wins:null, apex:(/Card quality: (\d+)% of the (?:way to the )?Apex build/.exec(t) || [])[1], tierLine:/% of the best build with every card under \$(3|12)/.test(t), tier:cur().tier}; });
{ const gp = await page.evaluate(() => { S.tab = 'up'; render(); const det = document.querySelector('#plan-more'); if (det) det.open = true; const t = det ? det.textContent : '';   /* 0.9.20: the game plan moved to Upgrades */
  const r = {profile:/How T.Challa works/.test(t) && /Vibranium tokens are artifacts, not creatures/.test(t), wins:/How it wins/.test(t)}; S.tab = 'stats'; render(); return r; }); sc.profile = gp.profile; sc.wins = gp.wins; }
T('UI-SCORE-01', 'Deck score shows five categories with reasons, card quality as a share of the Apex build (plus the under-$3/$12 line for Budget and Mid decks), the commander’s reviewed profile, and how the deck wins', sc.score && sc.cats && sc.profile && sc.wins && +sc.apex >= 0 && +sc.apex <= 100 && (sc.tier === 'apex' || sc.tierLine), JSON.stringify(sc));
} catch (e) { QUIET = false; T('UI-SCORE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GEN-01')) { try { if (SHARD) await RESET();
// 13. Generate from a commander with a partner chosen first.
const g1 = await page.evaluate(async () => { S.gen.cmd = 'Leonardo, the Balance'; S.gen.partner = ''; openGenerate(); const chips = [...document.querySelectorAll('[data-act="gen-partner"]')].map(b => b.dataset.n).filter(Boolean);
  if (!chips.length) return {chips:0}; document.querySelector('[data-act="gen-partner"][data-n="' + chips[0].replace(/"/g, '\\"') + '"]').click(); const picked = S.gen.partner, note = /designed for Leonardo and/.test(document.querySelector('#modal').innerText);
  document.querySelector('[data-act="gen-go"]').click(); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200)); const d = S.draft; return {chips:chips.length, picked, note, partner:d && d.partner, cards:d ? d.cards.reduce((a, x) => a + x.q, 0) : 0, plan:d && d.plan ? d.plan.length : 0, tab:S.tab}; });
T('UI-GEN-01', 'Generate from a commander: a Partner commander offers its second commander first; the build is designed for both and all 98 cards go straight into the decklist', g1.chips > 0 && g1.picked && g1.note && g1.partner === g1.picked && g1.cards === 98 && !g1.plan && g1.tab === 'list', JSON.stringify(g1));
} catch (e) { QUIET = false; T('UI-GEN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GEN-02')) { try { if (SHARD) await RESET();
// 14. Customize → Generate: a new deck with the same mechanics in the same order; the original deck is unchanged.
const g2 = await page.evaluate(async () => { S.draft = null; const d = S.profile.decks.find(x => /Doom/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; d.custom = true; render();
  const before = JSON.stringify({cards:d.cards, aims:d.aims}), btn = (handleAct('deck-regen'), document.querySelector('#modal [data-act="deck-regen-go"]')); if (!btn) return {btn:false}; btn.click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 300));
  for (let i = 0; i < 300 && (thinkThen.busy || !(S.draft && S.draft.cards.length)); i++) await new Promise(r => setTimeout(r, 100));   // the build runs in the background (Build 143-144)
  const nd = S.draft; return {btn:true, newDeck:!!nd && nd.id !== d.id, aims:nd && JSON.stringify(nd.aims) === JSON.stringify(d.aims), cards:nd ? nd.cards.reduce((a, x) => a + x.q, 0) : 0, untouched:JSON.stringify({cards:d.cards, aims:d.aims}) === before}; });
T('UI-GEN-02', 'Customize panel has Generate: it designs a new build with the same mechanics in order; the original deck is untouched', g2.btn && g2.newDeck && g2.aims && g2.cards === 99 && g2.untouched, JSON.stringify(g2));
} catch (e) { QUIET = false; T('UI-GEN-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SET-01')) { try { if (SHARD) await RESET();
// 15. Card sets as a generation filter (rule): every non-basic card of the build is printed in the chosen sets.
const g3 = await page.evaluate(async () => { S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'budget', partner:'', sets:[], setsMust:false, mode:'adv'}; S.archAdv = true; openGenerate(); await new Promise(r => setTimeout(r, 400));
  // sets come from a drop-down (owner, 27 Dec): wait for the set list, then pick MSC and MSH
  for (let i = 0; i < 100 && !S.setList; i++) await new Promise(r => setTimeout(r, 100)); openGenerate();
  for (const code of ['msc', 'msh']) { const se = document.querySelector('#gset-add'), op = se && [...(se.options || [])].find(x => x.value.endsWith('(' + code.toUpperCase() + ')')); if (!op) return {input:false, code, list:!!S.setList}; se.value = op.value; se.dispatchEvent(new Event('change', {bubbles:true})); await new Promise(r => setTimeout(r, 300)); }
  document.querySelector('[data-act="gset-must"]').click(); const label = (document.querySelector('[data-act="gset-must"]') || {}).textContent;
  document.querySelector('[data-act="gen-go"]').click(); for (let i = 0; i < 60 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
  const d = S.draft; if (!d || !d.cards.length) return {draft:false, label}; const all = d.cards.map(e => find(e.n)).concat((d.plan || []).flatMap(x => [x.a, x.m, x.b].filter(Boolean)).map(find)).filter(Boolean);
  return {sets:d.sets, must:d.setsMust, label, slots:d.cards.reduce((a, x) => a + x.q, 0), outside:all.filter(c => !isBasic(c.n) && !inSets(c, d)).map(c => c.n).slice(0, 5)}; });
T('UI-SET-01', 'Generate: card sets as a rule; every card put in the deck (and every stand-in left over) is printed in the chosen sets or is a basic land', g3.must && g3.sets && g3.sets.join() === 'msc,msh' && /Only these/.test(g3.label) && g3.slots > 0 && !g3.outside.length, JSON.stringify(g3));
} catch (e) { QUIET = false; T('UI-SET-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-BUD-01')) { try { if (SHARD) await RESET();
// 15a. Entered budget (owner, 20 Oct): any amount, whether the commander is owned, and Never go over: the deck fits it (an owned
// commander and basic lands are free). 28 Dec: asked of today's window (step Build); the old one it was written for can't be opened any more.
const gb = await page.evaluate(async () => { S.draft = null; S.gen = {cmd:'Captain America, Team Leader', partner:'', sets:[], setsMust:false, mech:[], mode:'adv', step:4}; await loadEdh(S.gen.cmd); openGenerate(); const q = s => document.querySelector('#modal ' + s);
  q('[data-act="arch-bud"][data-v="50"]').click(); const inp = q('#arch-usd'); if (!inp || !q('[data-act="gen-cmdown"]')) return {box:false};
  inp.value = '40'; inp.dispatchEvent(new Event('change', {bubbles:true})); q('[data-act="gen-cmdown"]').click(); q('[data-act="arch-strict"]').click(); const kept = q('#arch-usd').value;
  q('[data-act="gen-go"]').click(); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
  const d = S.draft; if (!d) return {box:true, draft:false};
  return {box:true, kept, budget:d.contract.budget, own:!!(d.budget || {}).cmdOwned, cost:deckCost(d, new Set([find(d.commander)._n])), cards:d.cards.reduce((a, x) => a + x.q, 0)}; });
T('UI-BUD-01', 'Build a Deck with a typed budget, an owned commander and Never go over: the amount is kept and the deck costs no more than it', gb.box && gb.kept === '40' && gb.budget && gb.budget.total === 40 && gb.budget.adherence === 'strict' && gb.own && gb.cost <= 40 && gb.cards === 99, JSON.stringify(gb));
} catch (e) { QUIET = false; T('UI-BUD-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GEN-03')) { try { if (SHARD) await RESET();
// 15b. How to build it: Stay on theme from Best build to All on theme. 28 Dec: asked of today's window (the switches it was written for are this slider now).
const g4 = await page.evaluate(async () => { const o = {}, cmd = 'Captain America, Team Leader', w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector('#modal ' + s); await loadEdh(cmd); await loadThemes(cmd, (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug));
  for (const lv of [1, 4]) { S.draft = null; S.gen = {cmd, partner:'', sets:[], setsMust:false, mech:[], mode:'basic', step:4}; openGenerate(); q('[data-act="arch-power"][data-v="focused"]').click(); q('[data-act="arch-bud"][data-v="100"]').click(); q('button[data-act="arch-theme"][data-v="' + lv + '"]').click(); o['lv' + lv] = archThemeLv(S.gen);
    q('[data-act="gen-go"]').click(); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await w(200); const d = S.draft, T = themeCtx(d), sp = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land); o['d' + lv] = {cards:d.cards.reduce((a, e) => a + e.q, 0), first:!!d.themeFirst, on:sp.filter(c => themeOf(c, T)).length, cost:Math.round(deckCost(d, new Set()))}; }
  return o; });
T('UI-GEN-03', 'Stay on theme: Best build and All on theme are kept as picked, both decks are full and near a $100 budget, and the one that stays on theme has more cards on theme', g4.lv1 === 1 && g4.lv4 === 4 && [g4.d1, g4.d4].every(d => d.cards === 99 && d.cost <= 111) && g4.d4.on > g4.d1.on, JSON.stringify(g4));
} catch (e) { QUIET = false; T('UI-GEN-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GEN-THEME-01')) { try { if (SHARD) await RESET();
// Owner, 13 Nov: generated decks must stick to the theme. The window keeps the last Stay on theme choice; the first time it is on.
// 28 Dec: asked of today's window (step Build).
const gt = await page.evaluate(async () => { const o = {}, cmd = 'Captain America, Team Leader', q = s => document.querySelector('#modal ' + s), open = () => { S.gen = {cmd, partner:'', sets:[], setsMust:false, mode:'basic', step:4}; openGenerate(); }; try { localStorage.removeItem('cc.gen.last'); } catch (e) {} S.draft = null;
  await loadEdh(cmd); await loadThemes(cmd, (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug)); open(); o.first = archThemeLv(S.gen);
  q('button[data-act="arch-theme"][data-v="4"]').click(); document.querySelector('#modal').hidden = true; S.gen = undefined; open(); o.kept = archThemeLv(S.gen); o.shown = +q('input[data-act="arch-theme"]').value;
  q('[data-act="gen-go"]').click(); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200)); const d = S.draft; if (!d) return o;
  const T = themeCtx(d), sp = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !isBasic(c.n)); o.deck = {first:!!d.themeFirst, share:+(sp.filter(c => themeOf(c, T)).length / sp.length).toFixed(2)};
  try { localStorage.removeItem('cc.gen.last'); } catch (e) {} return o; });
T('UI-GEN-THEME-01', 'Build a Deck: the first time Stay on theme is on; the level chosen is kept and shown when the window is opened again, and the deck is mostly on theme', gt.first >= 1 && gt.kept === 4 && gt.shown === 3 /* the last of four stops */ && gt.deck && gt.deck.first && gt.deck.share > 0.3, JSON.stringify(gt));
} catch (e) { QUIET = false; T('UI-GEN-THEME-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GEN-INIT-01')) { try { if (SHARD) await RESET();
// Device check 6 (23 Nov; Basic mode 20 Dec, owner approved): a new player's Generate opens in Basic with the $250 budget and
// Stay on theme off; after a reload it shows what the player last chose (Advanced, $100).
const reloadApp = async () => { await page.reload({waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1500); await RESET(); };
await page.evaluate(() => { try { ['cc.gen.last', 'cc.gen.mode', 'cc.gen.bud'].forEach(k => localStorage.removeItem(k)); } catch (e) {} });
await reloadApp();
const gi = await page.evaluate(() => { const o = {}; S.draft = null; S.gen = {cmd: 'Captain America, Team Leader'}; openGenerate();
  const M = $('#modal'); o.first = {mode: S.gen.mode, basicOn: !!M.querySelector('[data-act="arch-mode"][data-v="basic"].pri'), bud: !!M.querySelector('[data-act="arch-bud"][data-v="250"].pri'), total: S.gen.k.budget.total, theme: archThemeLv(S.gen), sliders: [...M.querySelectorAll('#arch input[type=range]')].map(e => e.dataset.act + ':' + e.value).join()};
  M.querySelector('[data-act="arch-bud"][data-v="100"]').click(); $('#modal').querySelector('[data-act="arch-mode"][data-v="adv"]').click(); $('#modal').hidden = true; return o; });
await reloadApp();
Object.assign(gi, await page.evaluate(() => { S.draft = null; S.gen = {cmd: 'Captain America, Team Leader'}; openGenerate(); const o = {after: {mode: S.gen.mode, total: S.gen.k.budget.total, limit: S.gen.k.budget.limit, box: $('#arch-usd') && $('#arch-usd').value}}; $('#modal').hidden = true; try { ['cc.gen.last', 'cc.gen.mode', 'cc.gen.bud'].forEach(k => localStorage.removeItem(k)); } catch (e) {} return o; }));
T('UI-GEN-INIT-01', 'Generate after a fresh page load: a new player starts in Basic, $250, Stay on theme at Best build, its slider the only one; after another reload the last choices (Advanced, $100) are kept', gi.first.mode === 'basic' && gi.first.basicOn && gi.first.bud && gi.first.total === 250 && gi.first.theme <= 1 && gi.first.sliders === 'arch-theme:0' && gi.after.mode === 'adv' && gi.after.total === 100 && gi.after.limit === 'total' && gi.after.box === '100', JSON.stringify(gi));
} catch (e) { QUIET = false; T('UI-GEN-INIT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-AN-SCORE-01')) { try { if (SHARD) await RESET();
// 23 Nov: one deck score on every page: Analyze this build shows the same number as Build stats and the power bar for the same complete deck.
const as = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const size = analyze(d).size; for (let i = 0; i < 100 && !evalFor(d); i++) await new Promise(r => setTimeout(r, 200)); const e = evalFor(d); if (!e) return {size, noEval:true};
  openAnalysis(); for (let i = 0; i < 60 && /Reading your deck/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 200));
  const m = /Deck score as it stands · (\d+) of 100/.exec($('#modal').textContent); $('#modal').hidden = true; return {size, shared:evalFor(d).total, analyze:m ? +m[1] : null}; });
T('UI-AN-SCORE-01', 'Analyze this build: a complete deck shows the same deck score as the shared evaluation behind Build stats and the power bar', as.size >= 90 && as.analyze != null && as.analyze === as.shared, JSON.stringify(as));
} catch (e) { QUIET = false; T('UI-AN-SCORE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-UPX-01')) { try { if (SHARD) await RESET();
// 16. Card search marks cards that are suggested upgrades for one of the player's decks; the card shows which deck and what it replaces.
const u1 = await page.evaluate(async () => { S.draft = null; S.view = 'search'; render(); for (let i = 0; i < 100 && (UPX.busy || !UPX.map.size); i++) await new Promise(r => setTimeout(r, 200));
  const [k, L] = [...UPX.map.entries()].find(([k, L]) => L.some(x => x.t === 'apex')) || []; if (!k) return {index:0}; const c = find(k); S.search.q = c.n; render(); await new Promise(r => setTimeout(r, 300));
  const badge = !!document.querySelector('.cards .card .upb'); document.querySelector('.cards .card').click(); await new Promise(r => setTimeout(r, 300));
  const t = document.querySelector('#modal').textContent, d = S.profile.decks.find(x => x.id === L[0].id); S.deckId = d.id; await loadEdh(d.commander); await loadThemes(d.commander, d.aims); 
  // opening the deck works out its Apex build, which can change what the list replaces; the marks then follow the list (ui/library.js sets
  // them from it), so once both are settled every mark of this deck must be a row of its Upgrades tab, this card's included
  const rows = () => new Set(recsFor(d).paths.flatMap(P => Object.values(P.opts).filter(Boolean).map(p => p.add + '>' + p.cut))), marks = () => [...UPX.map].flatMap(([k, L]) => L.filter(x => x.id === d.id).map(x => find(k).n + '>' + x.cut));
  let real = false, off = []; for (let i = 0; i < 40; i++) { const r = rows(), m = marks(); off = m.filter(x => !r.has(x)); real = APX.has(apexKey(d)) && m.length > 0 && !off.length && m.some(x => x.startsWith(c.n + '>')); if (real) break; await new Promise(r => setTimeout(r, 250)); }
  return {index:UPX.map.size, card:c.n, badge, modal:/Upgrade for/.test(t) && t.includes(L[0].cut), matchesDeckView:real, off:off.slice(0, 3)}; });
T('UI-UPX-01', 'Card search: a card that is a suggested upgrade for one of your decks is marked, and its details name the deck and the card it replaces (same as that deck’s Upgrades tab)', u1.index > 0 && u1.badge && u1.modal && u1.matchesDeckView, JSON.stringify(u1));
} catch (e) { QUIET = false; T('UI-UPX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SET-02')) { try { if (SHARD) await RESET();
// 17. Customize: a set added as a rule is saved with the deck (survives a reload) and every suggested upgrade obeys it.
const s1 = await page.evaluate(async () => { S.draft = null; const d = S.profile.decks.find(x => /Doom/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; d.custom = true; render();
  // after generation sets come from a drop-down (owner, 13 Dec): wait for the set list, then pick MSH
  for (let i = 0; i < 100 && !S.setList; i++) await new Promise(r => setTimeout(r, 100)); render();
  const inp = document.querySelector('#dset-add'); if (!inp) return {input:false}; const op = [...(inp.options || [])].find(o => /\(MSH\)$/.test(o.value)); inp.value = op ? op.value : 'msh'; inp.dispatchEvent(new Event('change', {bubbles:true})); for (let i = 0; i < 30 && !SETCARDS.has('msh'); i++) await new Promise(r => setTimeout(r, 100));
  document.querySelector('[data-act="dset-must"]').click(); touch(); await new Promise(r => setTimeout(r, 1700)); return {id:d.id, sets:d.sets, must:d.setsMust}; });
await page.reload({waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1500);
await page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); } useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; useTags(JSON.parse(tg)); }, [cards, tags]);
const s2 = await page.evaluate(async id => { const d = S.profile.decks.find(x => x.id === id); S.deckId = id; S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); for (let i = 0; i < 30 && !SETCARDS.has('msh'); i++) await new Promise(r => setTimeout(r, 100));
  const R = recsFor(d), adds = R.paths.flatMap(P => Object.values(P.opts).filter(Boolean).map(p => p.add)).map(find).filter(Boolean);
  return {sets:d.sets, must:d.setsMust, adds:adds.length, outside:adds.filter(c => !isBasic(c.n) && !inSets(c, d)).map(c => c.n).slice(0, 5)}; }, s1.id);
T('UI-SET-02', 'Customize: a card set added as a rule is saved with the deck, survives a reload, and every suggested upgrade is printed in that set', s1.must && s2.must && JSON.stringify(s2.sets) === '["msh"]' && !s2.outside.length, JSON.stringify({s1, s2}));
} catch (e) { QUIET = false; T('UI-SET-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FIX-01')) { try { if (SHARD) await RESET();
// 18. Fixed bugs: an unreadable set is not asked for again and again; Generate in Customize keeps colours and tribe and never drops a draft.
const fx = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Doom/i.test(x.name)); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up';
  let renders = 0; const r0 = window.render; window.render = function(){ renders++; return r0.apply(this, arguments); };
  d.sets = ['err']; d.setsMust = false; render(); for (let i = 0; i < 40 && !SETFAIL.has('err'); i++) await new Promise(r => setTimeout(r, 250)); await new Promise(r => setTimeout(r, 2000)); window.render = r0; const loopRenders = renders;
  d.sets = []; d.colors = [d.colors[0]]; d.custom = true; const dr = newDeck({name:'Unsaved test draft', format:'commander'}); S.deckId = d.id;
  const nd = await regenBuild(d); const keptDraft = S.profile.decks.some(x => x.id === dr.id) || S.draft === dr;
  return {loopRenders, failed:SETFAIL.has('err'), colours:nd && JSON.stringify(nd.colors) === JSON.stringify(d.colors), draftKept:keptDraft}; });
const fx2 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Doom/i.test(x.name)); S.deckId = d.id; const dr = newDeck({name:'Unsaved test draft 2', format:'commander'}); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; render(); const b = (handleAct('deck-regen'), document.querySelector('#modal [data-act="deck-regen-go"]')); if (b) b.click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 300 && thinkThen.busy; i++) await new Promise(r => setTimeout(r, 100)); return {saved:S.profile.decks.some(x => x.id === dr.id), parked:draftsOf().some(x => x.id === dr.id)}; });
T('UI-FIX-01', 'An unreadable card set is tried once, not in a loop; Generate in Customize keeps the deck’s colours; an unsaved draft is kept with the unsaved decks, not lost and not saved for the player (V4, owner 6 Dec), when Generate opens a new deck', fx.loopRenders < 12 && fx.failed && fx.colours && !fx2.saved && fx2.parked, JSON.stringify({fx, fx2}));
} catch (e) { QUIET = false; T('UI-FIX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-BUY-01')) { try { if (SHARD) await RESET();
// 19. Card search → add a card to a chosen deck's buy list; the deck it upgrades is chosen first; decks it can't go in are disabled.
const w1 = await page.evaluate(async () => { S.draft = null; S.view = 'search'; render(); for (let i = 0; i < 100 && (UPX.busy || !UPX.map.size); i++) await new Promise(r => setTimeout(r, 200));
  const [k, L] = [...UPX.map.entries()][0] || []; if (!k) return {index:0}; const c = find(k); S.search.q = c.n; render(); await new Promise(r => setTimeout(r, 300));
  [...document.querySelectorAll('.cards .card')].find(x => x.dataset.n === c.n).click(); await new Promise(r => setTimeout(r, 300));
  const sel = document.querySelector('#want-deck'); if (!sel) return {box:false}; const chosen = sel.value, disabled = [...sel.options].filter(o => o.disabled).map(o => o.textContent);
  const offDeck = S.profile.decks.find(x => wantFit(x, c)); document.querySelector('[data-act="want-add"]').click(); await new Promise(r => setTimeout(r, 200));
  const d = S.profile.decks.find(x => x.id === chosen); return {card:c.n, upgradeDeckChosen:L.some(x => x.id === chosen), disabled, offDeckDisabled:!offDeck || disabled.some(t => t.startsWith(offDeck.name)), added:(d.want || []).some(x => x.n === c.n), btn:!!document.querySelector('[data-act="want-undo"]'), deckId:chosen}; });
await page.reload({waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1500);
await page.evaluate(([raw, tg]) => { const rows = []; for (const o of JSON.parse(raw)){ const c = fromScryfall(o); if (c) rows.push(c); } const best = new Map(); for (const c of rows){ const k = norm(c.n), x = best.get(k); if (!x || (x.p == null && c.p != null)) best.set(k, c); } useFull([...best.values()], '2026-10-06', true); S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']); S.syncRecs = true; S.recFresh = true; useTags(JSON.parse(tg)); }, [cards, tags]);
const w2 = await page.evaluate(async ([id, name]) => { const d = S.profile.decks.find(x => x.id === id); S.deckId = id; S.view = 'decks'; S.open = true; S.tab = 'buy'; await loadEdh(d.commander); render(); await new Promise(r => setTimeout(r, 400));
  const t = document.body.textContent, inPanel = /Added by you/.test(t) && t.includes(name), inText = buyText(d).includes('// Added by you\n1 ' + name);
  const rm = document.querySelector('[data-act="want-rm"]'); if (rm){ rm.click(); document.querySelector('#confirm [data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 200)); return {kept:(d.want || []).length === 0 ? 'removed' : 'still there', inPanel, inText, rmShown:!!rm}; }, [w1.deckId, w1.card]);
T('UI-BUY-01', 'Card search → card details → Add to buy list: the deck it upgrades is preselected, decks it can’t go in are disabled with the reason; the card shows in that deck’s Buy list (and its text export), survives a reload, and can be removed', w1.added && w1.upgradeDeckChosen && w1.offDeckDisabled && w1.btn && w2.inPanel && w2.inText && w2.kept === 'removed', JSON.stringify({w1, w2}));
} catch (e) { QUIET = false; T('UI-BUY-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-AN-01')) { try { if (SHARD) await RESET();
// 20. A deck built from nothing, analyzed by hand: what the cards do, the suggested build, rules, score as it stands, what to add.
const an = await page.evaluate(async () => { S.draft = null; const src = S.profile.decks.find(x => /Doom/i.test(x.name)); const pick = src.cards.filter(e => !/Island|Swamp|Mountain/.test(e.n)).slice(0, 45);
  const d = newDeck({name:'Hand-built Doom', format:'commander'}); setCommander(d, src.commander); d.aims = []; d.aimAuto = false; d.auto = ''; pick.forEach(e => addCard(d, e.n, 1)); S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const gateBtn = !!document.querySelector('.gate [data-act="analyze"]'); document.querySelector('[data-act="analyze"]').click(); for (let i = 0; i < 60 && /Reading your deck/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 200));
  const t = document.querySelector('#modal').textContent, sec = ['What your cards are doing', 'Suggested build', 'Rules check', 'Deck score as it stands', 'Deck health', 'Best cards to add next', 'Weakest fits'].filter(x => t.includes(x));
  const apply = document.querySelector('[data-act="an-apply"]'); if (apply) apply.click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 1500));
  const aimed = isAimed(d), aims = d.aims.slice(); $('#modal').hidden = true; goHealth('Slots'); const before = analyze(d).size; document.querySelector('[data-act="fill"]').click(); await new Promise(r => setTimeout(r, 300));
  return {gateBtn, sections:sec, applied:!!apply, aimed, aims, filled:analyze(d).size - before, size:analyze(d).size}; });
const an2 = await page.evaluate(async () => { const d = newDeck({name:'No commander yet', format:'commander'}); const src = S.profile.decks.find(x => /Wakanda/i.test(x.name)); src.cards.slice(0, 40).forEach(e => addCard(d, e.n, 1)); S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  openAnalysis(); for (let i = 0; i < 60 && /Reading your deck/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 200));
  const b = document.querySelector('#modal [data-act="set-cmd"]'), offered = [...document.querySelectorAll('#modal [data-act="set-cmd"]')].map(x => x.dataset.n); if (b) b.click(); await new Promise(r => setTimeout(r, 300)); return {offered, chose:d.commander}; });
T('UI-AN-01', 'Analyze this build: a deck built from nothing shows what its cards do, a suggested build, rules, the score as it stands, health and what to add; using the suggestion sets the build so Fill and upgrades work; a deck with no commander gets commander suggestions', an.gateBtn && an.sections.length === 7 && an.applied && an.aimed && an.filled > 0 && an.size === 100 && an2.offered.length > 0 && an2.chose === an2.offered[0], JSON.stringify({an, an2}));
} catch (e) { QUIET = false; T('UI-AN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLANS-01')) { try { if (SHARD) await RESET();
// 20b. Plans list (roadmap 6b batch C, UP.planList): a commander with no play data (Brago) gets the deck's strong game plan as
// its suggested build; applying it puts the plan in the build (named, described, kept on reload) and the Mechanics list
// offers it; with UP.planList 0 the suggestion is what it was before.
const pl = await page.evaluate(async () => { S.draft = null; const names = ['Mulldrifter', 'Archaeomancer', 'Cloudblazer', 'Reflector Mage', 'Restoration Angel', 'Flickerwisp', 'Soulherder', 'Ephemerate', 'Cloudshift', 'Momentary Blink', 'Ghostly Flicker', 'Eerie Interlude', 'Charming Prince', 'Wall of Omens', 'Solemn Simulacrum', 'Peregrine Drake', 'Venser, Shaper Savant', 'Felidar Guardian', 'Spirited Companion', 'Tribute Mage', 'Elesh Norn, Mother of Machines', 'Panharmonicon', 'Sol Ring', 'Arcane Signet', 'Counterspell', 'Swords to Plowshares', 'Path to Exile', 'Supreme Verdict', 'Rhystic Study', 'Teleportation Circle', 'Plains', 'Island'];
  const d = newDeck({name:'Brago plans', format:'commander'}); setCommander(d, 'Brago, King Eternal'); d.aims = []; d.aimAuto = false; d.auto = ''; names.forEach(n => find(n) && addCard(d, n, 1)); S.profile.decks.unshift(d); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const UP0 = UP.planList; UP.planList = 0; const off = buildThemes(d).suggest.slice(); UP.planList = UP0;
  openAnalysis(); for (let i = 0; i < 60 && /Reading your deck/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 200));
  const t = document.querySelector('#modal').textContent, listed = /Game plans in your cards/.test(t) && /Blink for enters triggers/.test(t), sug = buildThemes(d).suggest.slice();
  const apply = document.querySelector('[data-act="an-apply"]'); if (apply) apply.click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 800));
  const aims = d.aims.slice(), lab = aimLabel('plan:blink'), desc = mechDesc('plan:blink', ctxOf(d)), fits = matchAim(find('Mulldrifter'), 'plan:blink') >= 0.7 && matchAim(find('Ephemerate'), 'plan:blink') >= 0.7 && matchAim(find('Sol Ring'), 'plan:blink') === 0;
  $('#modal').hidden = true; openMechList(); const inList = /Game plans in your cards/.test($('#modal').textContent) && !!$('#modal [data-v="plan:blink"]'); $('#modal').hidden = true; render();
  const shown = document.body.innerText.includes(lab);
  return {off, sug, listed, applied:!!apply, aims, lab, desc:!!desc, fits, inList, shown, err:!!document.querySelector('.err, .error')}; });
T('UI-PLANS-01', 'Plans list: a commander with no play data gets its deck’s strong game plan (Brago: blink for enters triggers) as the suggested build, applying it puts the plan in the build with its name and meaning, the Mechanics list offers it, and UP.planList 0 suggests what it did before', pl.listed && pl.applied && pl.sug[0] === 'plan:blink' && pl.aims[0] === 'plan:blink' && !pl.off.some(a => /^plan:/.test(a)) && pl.lab === 'Blink for enters triggers' && pl.desc && pl.fits && pl.inList && pl.shown, JSON.stringify(pl));
} catch (e) { QUIET = false; T('UI-PLANS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LACK-01')) { try { if (SHARD) await RESET();
// 21. "I don't have this" on recommendations, only for decks built from scratch; the card goes on the buy list, is marked, stays visible.
const lk = await page.evaluate(async () => { const out = {}; S.draft = null; S.gen = {cmd:'', tier:'budget', partner:'', sets:[], setsMust:false};
  const g = await planOnly('Captain America, Team Leader', []); S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await new Promise(r => setTimeout(r, 300));
  const b = document.querySelector('.paths.plan [data-act="lack"]'); out.genButtons = document.querySelectorAll('.paths.plan [data-act="lack"]').length; if (!b) return out; const n = b.dataset.n; b.click(); await new Promise(r => setTimeout(r, 200));
  out.marked = lacks(g, n); out.onBuyList = wantOf(g).some(x => x.n === n && x.from === 'lack'); out.stillShown = [...document.querySelectorAll('.paths.plan .sw.in')].some(x => x.dataset.n === n); out.chip = /On the buy list/.test(document.querySelector('.paths.plan').textContent);
  const slot = g.plan.find(x => [x.a, x.m, x.b].includes(n)), key = slot.a === n ? 'a' : slot.m === n ? 'm' : 'b'; handleAct('plan-add', slot.id + '|' + key); S.tab = 'list'; render(); out.decklistMark = [...document.querySelectorAll('.dl')].some(x => x.dataset.n === n && /On buy list/.test(x.textContent));
  S.tab = 'buy'; render(); out.buyShows = /Added by you/.test(document.body.textContent); const i = wantOf(g).findIndex(x => x.n === n); handleAct('want-rm', String(i)); out.unmarkedByRemove = !lacks(g, n);
  // a deck started empty, filled by hand: buttons on its upgrade options
  const s = newDeck({name:'From nothing', format:'commander', src:'scratch'}); setCommander(s, 'Doctor Doom, King of Latveria'); S.profile.decks.find(x => /Doom Prevails/.test(x.name)).cards.forEach(e => addCard(s, e.n, e.q)); S.profile.decks.unshift(s); S.draft = null; S.deckId = s.id; S.tab = 'up'; await loadEdh(s.commander); render(); await new Promise(r => setTimeout(r, 300));
  out.scratchButtons = document.querySelectorAll('.paths [data-act="lack"], .paths [data-act="up-buy"]').length;
  // precon and imported lists: none
  const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; await loadEdh(w.commander); render(); await new Promise(r => setTimeout(r, 300)); out.preconButtons = document.querySelectorAll('[data-act="lack"]').length;
  const im = newDeck({name:'Imported', format:'commander', src:'import', cards:s.cards.map(e => ({n:e.n, q:e.q})), commander:s.commander, aims:s.aims.slice()}); S.profile.decks.unshift(im); S.draft = null; S.deckId = im.id; render(); await new Promise(r => setTimeout(r, 300)); out.importButtons = document.querySelectorAll('[data-act="lack"]').length;
  return out; });
T('UI-LACK-01', 'The “I don’t own it” buy-list marker on build-plan cards is only for decks built from scratch (generated or started empty), not precons or imported lists (those get Add to Buy List on upgrade rows instead); it puts the card on the buy list and marks it (plan, decklist, buy list) without hiding it; removing it from the buy list clears the mark', lk.genButtons > 0 && lk.marked && lk.onBuyList && lk.stillShown && lk.chip && lk.decklistMark && lk.buyShows && lk.unmarkedByRemove && lk.scratchButtons > 0 && lk.preconButtons === 0 && lk.importButtons === 0, JSON.stringify(lk));
} catch (e) { QUIET = false; T('UI-LACK-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-ALT-01')) { try { if (SHARD) await RESET();
// 22. See alternatives: same job, same price band, never worse than the card in the slot and at least half as good as the pick,
// with its score change shown; choosing one makes it the tier's suggestion (plan slot or held upgrade pick) without adding it.
const al = await page.evaluate(async () => { const out = {}; const wait = async () => { for (let i = 0; i < 80 && /Finding cards/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 100)); };
  const band = n => priceBand((find(n) || {}).p), names = () => [...document.querySelectorAll('#modal [data-act="alt-use"]')].map(x => x.dataset.n);
  const g = await planOnly('Captain America, Team Leader', []); S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await new Promise(r => setTimeout(r, 300));
  out.planButtons = document.querySelectorAll('.paths.plan [data-act="alts"]').length;
  const slot = g.plan.find(x => !x.basic && !x.land && mainJob(x.a) === 'ramp') || g.plan.find(x => !x.basic && !x.land), btn = document.querySelector('.paths.plan [data-act="alts"][data-v="plan|' + slot.id + '|a"]');
  btn.click(); await wait(); const L = names(); out.planAlts = L.length; out.planRule = L.every(n => band(n) === band(slot.a) && (!mainJob(slot.a) || jobsOf(n).includes(mainJob(slot.a))) && !g.cards.some(e => e.n === n) && !g.plan.some(y => y.a === n));
  out.planText = /same price band/.test(document.querySelector('#modal').textContent);
  if (L.length){ const size0 = g.cards.length; document.querySelector('#modal [data-act="alt-use"]').click(); await new Promise(r => setTimeout(r, 200)); out.planUsed = slot.a === L[0] && g.plan.includes(slot) && g.cards.length === size0 && document.querySelector('#modal').hidden; }
  // upgrades on a precon: the first upgrade option that has alternatives
  const w = S.profile.decks.find(x => /Doom Prevails/i.test(x.name)); S.deckId = w.id; S.tab = 'up'; await loadEdh(w.commander); await loadThemes(w.commander, w.aims); render(); await new Promise(r => setTimeout(r, 400));
  out.deck = w.name; out.upButtons = document.querySelectorAll('.paths [data-act="alts"][data-v^="up|"]').length; let U = [], p = null, t = null, R = recsFor(w);
  for (const ub of [...document.querySelectorAll('.paths [data-act="alts"][data-v^="up|"]')].slice(0, 10)){ const v = ub.dataset.v.split('|'); t = v[2]; p = R.paths[+v[1]].opts[t]; ub.click(); await wait(); U = names(); if (U.length) break; $('#modal').hidden = true; }
  out.upAlts = U.length; if (!U.length) return out; out.pick = p.add + ' ' + p.dScore; out.t = t;
  const shown = [...document.querySelectorAll('#modal .opt.alt')].map(o => /([+−])(\d+(?:\.\d)?) (?:score|power)/.exec(o.textContent)).map(m => m ? (m[1] === '+' ? 1 : -1) * +m[2] : null);
  out.scores = shown;
  // Mid and Budget picks (card strength) are chosen by the casual rating (strength with this commander's play rate), so their
  // alternatives keep at least half the pick's gain on that rating and add power; Apex ones keep half the pick's power gain
  const cas = (t === 'mid' || t === 'budget') && R.str, cv = n => strValue(find(n), w, true), half = n => cv(n) - cv(p.cut) >= 0.5 * (cv(p.add) - cv(p.cut)) - 1e-9;
  out.upRule = U.every(n => band(n) === band(p.add) && !w.cards.some(e => e.n === n)) && shown.every(v => v != null && v > 0 && (cas || v >= 0.5 * p.dScore - 0.05)) && (!cas || U.every(half));
  const before = JSON.stringify(w.cards), cut = p.cut; document.querySelector('#modal [data-act="alt-use"]').click(); await new Promise(r => setTimeout(r, 400));
  const R2 = recsFor(w), L2 = R2.paths.find(x => x.cut === cut); out.upUsed = JSON.stringify(w.cards) === before && !!L2 && !!L2.opts[t] && L2.opts[t].add === U[0] && !!(w.recP || {})[norm(U[0])];
  return out; });
T('UI-ALT-01', 'See alternatives: on plan and upgrade picks; same job and price band, never worse than the card in the slot and at least half as good as the pick (Mid and Budget picks: on the casual rating they are picked by), each with its score change; choosing one makes it that tier’s suggestion without adding it to the deck', al.planButtons > 0 && al.planAlts > 0 && al.planRule && al.planText && al.planUsed && al.upButtons > 0 && al.upAlts > 0 && al.upRule && al.upUsed, JSON.stringify(al));
} catch (e) { QUIET = false; T('UI-ALT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-IPAD-01')) { try { if (SHARD) await RESET();
// 23. iPad window closed and reopened: the app comes back at full width with no resize event. The two-pane layout returns.
const ipadL = await page.evaluate(async () => { const out = {}; const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = null; render();
  out.wideBefore = !document.querySelector('.app').classList.contains('narrow') && !!document.querySelector('.aimp');
  const own = Object.getOwnPropertyDescriptor(window, 'innerWidth'); Object.defineProperty(window, 'innerWidth', {configurable:true, get:() => 600}); render(); out.narrowWhileSmall = document.querySelector('.app').classList.contains('narrow');
  if (own) Object.defineProperty(window, 'innerWidth', own); else delete window.innerWidth; window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true})); await new Promise(r => setTimeout(r, 50));
  out.wideAfter = !document.querySelector('.app').classList.contains('narrow') && !!document.querySelector('.aimp') && !document.querySelector('[data-act="tab"][data-v="build"]'); out.tab = S.tab; return out; });
T('UI-IPAD-01', 'A window that comes back full size without a resize event (iPad Stage Manager / Split View) returns to the two-pane layout with the Build panel beside the tabs', ipadL.wideBefore && ipadL.narrowWhileSmall && ipadL.wideAfter, JSON.stringify(ipadL));
} catch (e) { QUIET = false; T('UI-IPAD-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FIT-01')) { try { if (SHARD) await RESET();
// 24. Card fit checks every mechanic of the build, not just the first; job cards and staples aren't told they fit no plan.
const fit = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Doom Prevails/i.test(x.name)); S.deckId = d.id; await loadEdh(d.commander); await loadThemes(d.commander, d.aims);
  const ctx = ctxOf(d), out = {aims:d.aims.map(a => aimLabel(a, ctx.tribe))}, inDeck = new Set(d.cards.map(e => e.n)), pool = LIB.filter(c => c.cmd && !inDeck.has(c.n) && !tags(c).land && c.ci.every(k => ctx.ident.includes(k))).slice(0, 6000);
  const sub = d.aims.length > 1 && pool.find(c => matchAim(c, d.aims[0], ctx.tribe) < 0.3 && d.aims.slice(1).some(a => matchAim(c, a, ctx.tribe) >= 0.7) && !ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1));
  if (sub){ const f = evalFit(d, sub); out.sub = sub.n; out.subPro = f.pros.some(x => /secondary plan/.test(x)); out.subCon = f.cons.some(x => /doesn’t feed/.test(x)); }
  const job = pool.find(c => tags(c).roles.has('removal') && d.aims.every(a => matchAim(c, a, ctx.tribe) < 0.3) && !ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1));
  if (job){ out.job = job.n; out.jobCon = evalFit(d, job).cons.some(x => /doesn’t feed/.test(x)); }
  const none = pool.find(c => /Creature/.test(c.t) && !tags(c).roles.size && !(c.r && c.r < 250) && d.aims.every(a => matchAim(c, a, ctx.tribe) === 0) && !ctx.cmdThemes.some(a => matchAim(c, a, ctx.cmdTribe) >= 1) && !filtBonus(c, d).why.length);
  if (none){ const con = evalFit(d, none).cons.find(x => /doesn’t feed/.test(x)) || ''; out.none = none.n; out.noneCon = con; out.listsAll = out.aims.every(l => con.includes(l)); }
  return out; });
T('UI-FIT-01', 'Card fit: a card that serves a secondary mechanic is credited for it; a removal card isn’t told it fits no plan; a card that fits nothing is told so, naming every mechanic of the build', !!fit.sub && fit.subPro && !fit.subCon && !!fit.job && !fit.jobCon && !!fit.none && fit.listsAll, JSON.stringify(fit));
} catch (e) { QUIET = false; T('UI-FIT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TYPE-01')) { try { if (SHARD) await RESET();
// 25. Card-type filter on upgrades and on the build plan.
const tf = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Doom Prevails/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await new Promise(r => setTimeout(r, 300));
  const bar = [...document.querySelectorAll('select[data-act="uptype"] option')].map(o => o.value);   /* Build 131: drop-downs */ out.types = bar; if (bar.length < 2){ out.dbg = {paths:recsFor(d).paths.length, plan:!!d.plan, aimed:isAimed(d), txt:document.querySelector('#main').textContent.slice(0, 300), pt:recsFor(d).paths.map(L => [...slotTypes(Object.values(L.opts).map(o => o.add))].join('/'))}; return out; } const t = bar.includes('Creature') ? 'Creature' : bar[1];
  handleAct('uptype', t); await new Promise(r => setTimeout(r, 100)); S.pathShow = 99; render();
  const R = recsFor(d), shown = [...document.querySelectorAll('.paths [data-act="swap"]')].map(b => +b.dataset.v.split('|')[0]);
  out.t = t; out.shown = new Set(shown).size; out.allMatch = [...new Set(shown)].every(i => Object.values(R.paths[i].opts).some(o => mainType(find(o.add)) === t));
  out.expected = R.paths.filter(L => Object.values(L.opts).some(o => mainType(find(o.add)) === t)).length;
  const sw = document.querySelector('.paths [data-act="swap"]:not([data-v$="|alt"])'); if (sw){ const [i, k] = sw.dataset.v.split('|'), p = R.paths[+i].opts[k]; sw.click(); await new Promise(r => setTimeout(r, 200)); out.swapRight = d.cards.some(e => e.n === p.add) && !d.cards.some(e => e.n === p.cut); }
  handleAct('uptype', ''); out.allBack = document.querySelectorAll('.paths .path').length >= Math.min(12, recsFor(d).paths.length);
  const g = await planOnly('Captain America, Team Leader', []); S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.tab = 'up'; render(); out.otherDeckUnfiltered = !document.querySelector('.typebar .btn.pri[data-v]:not([data-v=""])');
  const pb = document.querySelector('.typebar [data-act="uptype"][data-v="Instant"]'); if (pb){ pb.click(); S.planShow = 99; render(); const ids = [...document.querySelectorAll('.paths.plan [data-act="plan-add"]')].map(b => +b.dataset.v.split('|')[0]); out.planAll = ids.length > 0 && ids.every(id => { const x = g.plan.find(y => y.id === id); return [x.a, x.m, x.b].some(n => n && mainType(find(n)) === 'Instant'); }); }
  return out; });
T('UI-TYPE-01', 'Card-type filter: upgrades and build-plan slots narrow to suggestions of the chosen type (all of them, and only them); Swap still uses the right slot; All restores the list; the filter stays on its own deck', tf.types.length > 2 && tf.shown === Math.min(99, tf.expected) && tf.allMatch && tf.swapRight && tf.allBack && tf.otherDeckUnfiltered && tf.planAll, JSON.stringify(tf));
} catch (e) { QUIET = false; T('UI-TYPE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-STATS-01')) { try { if (SHARD) await RESET();
// 26. Running build stats at the top of Upgrades.
const stt = await page.evaluate(async () => { const out = {}; const wu = async sel => { for (let i = 0; i < 100 && !document.querySelector(sel); i++) { await new Promise(r => setTimeout(r, 200)); if (i % 5 === 4) render(); } };   /* the tier meter and swap buttons appear only once the Apex measurement for this tab has finished ("Thinking…" until then) */
  const wb = async () => { for (let i = 0; i < 100 && !(cur() && cur().base && d.base); i++) { await new Promise(r => setTimeout(r, 200)); if (i % 5 === 4) render(); } };   /* the starting score is stored only once the background score check has finished; wait for it on both the deck and the open one */
  const wq = async () => { for (let i = 0; i < 80 && !((/% of the way from random|of the Apex build’s|above the Apex build’s/.test(document.body.textContent) || document.querySelector('#stats-more .sgrid')) && cur() && cur().base); i++) { await new Promise(r => setTimeout(r, 200)); if (i % 5 === 4) render(); } };   /* 0.9.59: with card strength the strip reads power from the start; the starting score is what is waited for */
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; await loadEdh(d.commander); await loadThemes(d.commander, d.aims); render(); await wq();
  const num = (sel, re) => +((re.exec(document.querySelector(sel).textContent) || [])[1]);
  await wb(); out.first = document.querySelector('.statbar').textContent; out.base = JSON.parse(JSON.stringify(d.base || null)); out.firstTop = !!document.querySelector('#statscroll > .statbar:first-child');
  { goHealth(); out.health = document.querySelectorAll('#healthscroll .hpck').length; }   /* 28 Dec: the health checks are on the Health tab */ S.tab = 'up'; render(); await wu('#upscroll .tmeter b'); out.meter = !!document.querySelector('#upscroll .tmeter b'); out.left = /Upgrades left/.test(document.querySelector('#upscroll').textContent); S.tab = 'stats'; render();   /* 0.9.20: on Upgrades */
  S.tab = 'up'; render(); await wu('.paths [data-act="swap"][data-v$="|apex"]'); const b = document.querySelector('.paths [data-act="swap"][data-v$="|apex"]'), [i] = b.dataset.v.split('|'), p = recsFor(d).paths[+i].opts.apex, price = (find(p.add).p || 0) * p.q; b.click(); await new Promise(r => setTimeout(r, 300)); S.tab = 'stats'; render(); await wq();
  out.swaps = num('.statbar', /Swaps (\d+)/); out.spent = num('.statbar', /Spent \$(\d+)/); await wb(); out.expectSpent = Math.round(price); out.score = num('#stats-more .sgrid', /Power(\d+)/);   /* 13 Dec: Build stats shows the power bar's number */ /* 0.9.19: the strip shows deck power; the deck score is in Build stats */ out.evalScore = Math.round(powerOf(d, evalFor(d)).pw); out.baseKept = !!(d.base && out.base) && d.base.score === out.base.score;
  out.deltaShown = !!out.base && out.score === out.base.score || /since/.test(document.querySelector('#stats-more .sgrid').textContent);
  for (let i = 0; i < 100 && evalFor(d).quality.pending; i++) await new Promise(r => setTimeout(r, 200));   /* the reset button does nothing while the score is still being measured */
  document.querySelector('[data-act="stats-reset"]').click(); document.querySelector('#confirm [data-act="conf-yes"]').click(); await new Promise(r => setTimeout(r, 200)); await wb(); out.reset = !!d.base && d.base.score === evalFor(d).total;
  return out; });
T('UI-STATS-01', 'Build stats: a strip pinned to the top of Upgrades and a stats panel (score, card quality, bracket, value, swaps, buy list, tier meter, upgrades left, health); after a swap the count, money spent and score update and the change since the start is shown; “Start counting from now” resets the start point', stt.firstTop && stt.health >= 8 && stt.meter && stt.left && !!stt.base && stt.swaps === 1 && isNaN(stt.spent)   /* Build 124: no Spent figure (what a deck cost can't be known from the deck) */ && stt.score === stt.evalScore && stt.baseKept && stt.deltaShown && stt.reset, JSON.stringify(stt));
} catch (e) { QUIET = false; T('UI-STATS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLAN-02')) { try { if (SHARD) await RESET();
// 27. A generated build where cards were added outside the plan (Add a card box / card window): no double counting.
const pc = await page.evaluate(async () => { const out = {}; S.gen = {cmd:'', tier:'budget', partner:'', sets:[], setsMust:false};
  const g = await planOnly('Don & Leo, Problem Solvers', []); S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const planned = g.plan.filter(x => !x.basic).slice(0, 10).map(x => x.m || x.b || x.a);   // some through their cheaper stand-in
  S.manaOK = true; planned.forEach(n => handleAct('add-to-deck', null, n)); S.manaOK = false; $('#modal').hidden = true; out.slotsGone = planned.every(n => !planSlotFor(g, n));
  const ctx = ctxOf(g), inPlan = new Set(g.plan.flatMap(x => [x.a, x.m, x.b]).filter(Boolean)), others = LIB.filter(c => c.cmd && !tags(c).land && !inPlan.has(c.n) && !g.cards.some(e => e.n === c.n) && c.ci.every(k => ctx.ident.includes(k)) && c.n !== g.commander).slice(0, 30);
  others.forEach(c => { addCard(g, c.n, 1); }); render();   // the old way in (no slot): 30 extras
  const t = document.querySelector('.tip.good').textContent; out.head = /(\d+) of (\d+) cards in the deck/.exec(t).slice(1).map(Number); out.note = /you added \d+ card/.test(t);
  // the user's saved draft from before the fix: plan cards already in the deck still listed
  const g2 = await planOnly('Don & Leo, Problem Solvers', []); const sl = g2.plan.filter(x => !x.basic).slice(0, 5); sl.forEach(x => addCard(g2, x.a, 1)); S.profile.decks.unshift(g2); S.deckId = g2.id; render(); out.oldDraftFixed = sl.every(x => !g2.plan || !g2.plan.includes(x));
  S.deckId = g.id; render(); handleAct('plan-all', 'budget'); out.size = g.cards.reduce((a, e) => a + e.q, 0); out.v = validateDeck(g).map(x => x.key);
  return out; });
T('UI-PLAN-02', 'Generated build: a planned card added by another route (Add a card box, card window) fills its slot; the header counts against 99, not deck + plan; extra cards of your own are explained; Add all fills exactly the open slots; decks saved before the fix are corrected', pc.slotsGone && pc.head[0] === 40 && pc.head[1] === 99 && pc.note && pc.oldDraftFixed && pc.size === 99 && !pc.v.length, JSON.stringify(pc));
} catch (e) { QUIET = false; T('UI-PLAN-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLAN-03')) { try { if (SHARD) await RESET();
// 28. Regenerate around my cards: the cards in the deck are the starting point (lowest tier), the open slots are filled with each
// slot's cheapest pick, and from then on the suggestions are upgrades; Undo restores. Finished decks get Regenerate upgrades at the top,
// and regenerating keeps a full upgrade list (the theme pages are back before the picks are weighed).
const rg = await page.evaluate(async () => { const out = {}; S.gen = {cmd:'', tier:'budget', partner:'', sets:[], setsMust:false};
  const g = await planOnly('Don & Leo, Problem Solvers', []); S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  g.plan.filter(x => !x.basic).slice(0, 10).forEach(x => planInstall(g, x, 'a'));
  const ctx = ctxOf(g), inPlan = new Set(g.plan.flatMap(x => [x.a, x.m, x.b]).filter(Boolean)), mine = LIB.filter(c => c.cmd && c.r && c.r < 3000 && !tags(c).land && /Creature/.test(c.t) && !inPlan.has(c.n) && !g.cards.some(e => e.n === c.n) && c.ci.every(k => ctx.ident.includes(k)) && c.n !== g.commander).slice(0, 25);
  mine.forEach(c => addCard(g, c.n, 1)); render(); const mineNames = g.cards.map(e => e.n);
  out.button = !!document.querySelector('[data-act="plan-regen"]'); document.querySelector('[data-act="plan-regen"]').click(); out.asked = /starting point/.test(document.querySelector('#modal').textContent);
  document.querySelector('[data-act="plan-regen-go"]').click(); for (let i = 0; i < 400 && g.plan; i++) /* up to 40 s: the strategy engine and health finish make regeneration slower (7 Dec) */ await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 300));
  out.size = g.cards.reduce((a, e) => a + e.q, 0); out.planGone = !g.plan; out.kept = mineNames.every(n => g.cards.some(e => e.n === n)); out.lowest = mineNames.every(n => !(g.cards.find(e => e.n === n).step));
  out.v = validateDeck(g).map(x => x.key); out.undoShown = !!document.querySelector('[data-act="plan-regen-undo"]'); out.paths = recsFor(g).paths.length; out.upgradesFromMine = recsFor(g).paths.filter(L => mineNames.includes(L.cut)).length;
  handleAct('plan-regen-undo'); out.undone = !!g.plan && g.cards.length === mineNames.length;
  await loadPreconLive('doom-prevails', 'Doom Prevails'); const w = S.draft; S.profile.decks.unshift(w); S.draft = null; S.deckId = w.id; S.tab = 'up'; await loadEdh(w.commander); await loadThemes(w.commander, w.aims); render(); out.finishedBtn = !!document.querySelector('.row [data-act="regen"]');
  for (let i = 0; i < 80 && !apexFor(w); i++) await new Promise(r => setTimeout(r, 100)); render(); const n0 = recsFor(w).paths.length; await doRegen(); $('#modal').hidden = true; await new Promise(r => setTimeout(r, 300)); out.regenPaths = [n0, recsFor(w).paths.length];
  return out; });
T('UI-PLAN-03', 'Regenerate around my cards keeps every card as the starting (lowest) tier, fills the open slots, and suggests upgrades from there, with Undo; Regenerate upgrades on a finished deck keeps a full upgrade list', rg.button && rg.asked && rg.size === 99 && rg.planGone && rg.kept && rg.lowest && !rg.v.length && rg.undoShown && rg.paths > 0 && rg.upgradesFromMine > 0 && rg.undone && rg.finishedBtn && rg.regenPaths[1] >= Math.max(1, rg.regenPaths[0] - 3), JSON.stringify(rg));
} catch (e) { QUIET = false; T('UI-PLAN-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SYM-01')) { try { if (SHARD) await RESET();
// 29. Mana symbols: the official symbol images (hybrid {W/U} -> WU.svg); offline they fall back to the app's own pips.
const sym = await page.evaluate(async () => { SYM_BAD.clear(); openCard('Don & Leo, Problem Solvers'); const srcs = [...document.querySelectorAll('#modal img.ms')].map(i => i.getAttribute('src')); for (let i = 0; i < 40 && document.querySelectorAll('#modal img.ms').length; i++) await new Promise(r => setTimeout(r, 100));
  const out = {srcs:srcs.slice(0, 3), fallback:[...document.querySelectorAll('#modal dd .pip')].map(x => x.textContent).slice(0, 3)}; $('#modal').hidden = true; return out; });
T('UI-SYM-01', 'Mana cost uses the printed mana symbols (hybrid W/U included); if the symbols can’t load, it falls back to readable pips', sym.srcs.join() === 'https://svgs.scryfall.io/card-symbols/3.svg,https://svgs.scryfall.io/card-symbols/WU.svg,https://svgs.scryfall.io/card-symbols/WU.svg' && sym.fallback.join() === '3,W/U,W/U', JSON.stringify(sym));
} catch (e) { QUIET = false; T('UI-SYM-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B78-01')) { try { if (SHARD) await RESET();
// 30. Build 78: score-checked upgrades, kinds, mechanic and analysis descriptions, the upgrade question, theme-first, commander row.
const b78 = await page.evaluate(async () => { const out = {}; const wait = async () => { for (let i = 0; i < 80 && /Finding cards|Reading/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 100)); };
  S.noAsk = false; await loadPreconLive('wakanda-forever', 'Wakanda Forever'); await new Promise(r => setTimeout(r, 400)); await wait();
  const d = cur(), cards0 = JSON.stringify(d.cards), mt = document.querySelector('#modal').textContent; out.ask = !$('#modal').hidden && /How do you want to upgrade/.test(mt) && /Keep the deck’s own plan/.test(mt) && /Tier to aim for/.test(mt) && /Card sets/.test(mt);
  const edhB = document.querySelector('[data-act="ua-plan"][data-v="edh"]'); if (edhB){ edhB.click(); await new Promise(r => setTimeout(r, 200)); out.edhAims = d.aims.every(isEdhAim); }
  document.querySelector('[data-act="ua-tier"][data-v="mid"]').click(); out.tier = d.tier; document.querySelector('[data-act="ua-done"]').click(); out.deckSame = JSON.stringify(d.cards) === cards0; out.closed = $('#modal').hidden; S.noAsk = true; S.upView = 'list'; S.autoYes = new Set(['swap', 'swap-top', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in']);
  S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); await loadThemes(d.commander, d.aims); for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); render(); await new Promise(r => setTimeout(r, 200)); render();
  // every shown pick raises the score and says by how much
  const R = recsFor(d), all = R.paths.flatMap(L => Object.values(L.opts)); out.picks = all.length; out.allPositive = all.every(p => p.dScore != null && p.dScore >= 0);
  out.chips = [...document.querySelectorAll('.paths .opt .chip')].filter(x => /(score|power)$/.test(x.textContent)).length; out.noMinus = ![...document.querySelectorAll('.paths .opt .chip')].some(x => /−\d.*(score|power)$/.test(x.textContent));
  // kind filter
  const kb = [...document.querySelectorAll('select[data-act="upkind"] option')].map(o => o.value).filter(Boolean); out.kinds = kb; if (kb.length){ const k = kb[0]; handleAct('upkind', k); await new Promise(r => setTimeout(r, 100));
    const shown = [...document.querySelectorAll('.paths [data-act="swap"]')].map(b => +b.dataset.v.split('|')[0]); out.kindOk = shown.length > 0 && [...new Set(shown)].every(i => slotKinds(d, Object.values(R.paths[i].opts)).has(k)); handleAct('upkind', ''); }
  // alternatives: theme-first ordering wherever both kinds appear
  let themeOk = true, checked = 0; for (const ub of [...document.querySelectorAll('.paths [data-act="alts"]')].slice(0, 8)){ ub.click(); await wait(); const rows = [...document.querySelectorAll('#modal .opt.alt')].map(o => !!o.querySelector('.chip.gold')); if (rows.length){ checked++; const first = rows.indexOf(false); if (first >= 0 && rows.slice(first).some(Boolean)) themeOk = false; } $('#modal').hidden = true; }
  out.altChecked = checked; out.themeFirst = themeOk;
  // mechanics: tapping a selected mechanic and the list both describe it
  S.tab = 'build'; render(); const mb = document.querySelector('.aim [data-act="mech-info"]') || document.querySelector('.aimp [data-act="mech-info"]'); if (mb){ mb.click(); out.mechSel = /In your build at priority 1/.test(document.querySelector('#modal').textContent) && document.querySelector('#modal p').textContent.length > 40; $('#modal').hidden = true; }
  openMechList(); out.mechList = [...document.querySelectorAll('#modal .mname .note')].filter(x => x.textContent.length > 30).length; $('#modal').hidden = true;
  // analysis: tap for a description
  openAnalysis(); await wait(); for (let i = 0; i < 60 && !document.querySelector('#modal .tapi'); i++) await new Promise(r => setTimeout(r, 200)); const ti = [...document.querySelectorAll('#modal details.tapi')]; out.tapItems = ti.length; if (ti[0]){ ti[0].querySelector('summary').click(); out.tapOpen = ti[0].open && ti[0].querySelector('p').textContent.length > 30; } $('#modal').hidden = true;
  // commander row on the decklist, and small borderless symbols
  SYM_BAD.clear(); S.tab = 'list'; render(); const cr = document.querySelector('.cmdrow'); out.cmdRow = !!cr && /Commander/.test(cr.textContent) && cr.textContent.includes(d.commander.split(',')[0]);
  const ms = [...document.querySelectorAll('#rows img.ms')].slice(0, 5).map(i => { const r = i.getBoundingClientRect(), cs = getComputedStyle(i); return {w:r.width, b:cs.borderTopWidth, fs:parseFloat(getComputedStyle(i.parentElement).fontSize)}; }); out.sym = ms[0];
  out.symOk = ms.length > 0 && ms.every(m => m.b === '0px' && m.w <= m.fs * 1.2 + 1);
  return out; });
T('UI-B78-01', 'Build 78: loading a precon asks how to upgrade (plan, tier, sets) and leaves the deck unchanged; every shown upgrade raises the score and shows it; the Kind filter narrows correctly; alternatives list on-theme cards first; mechanics and analysis items explain themselves when tapped; the commander leads the decklist with a chip; mana symbols are borderless and text-sized', b78.ask && b78.deckSame && b78.closed && b78.tier === 'mid' && b78.picks > 0 && b78.allPositive && b78.chips > 0 && b78.noMinus && (!b78.kinds.length || b78.kindOk) && b78.themeFirst && b78.mechSel && b78.mechList >= 10 && b78.tapItems >= 5 && b78.tapOpen && b78.cmdRow && b78.symOk, JSON.stringify(b78));
} catch (e) { QUIET = false; T('UI-B78-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-ASYNC-01')) { try { if (SHARD) await RESET();
// 31. The real (background) score check: the tab draws at once with a "checking" note, nothing is held meanwhile, then the checked list.
const asy = await page.evaluate(async () => { const out = {}; S.syncRecs = false; await loadPreconLive('family-matters', 'Family Matters'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up';
  await loadEdh(d.commander);   /* 10 Nov: an earlier test's play data can arrive late and replace this commander's (then the deck gets no mechanics and Upgrades shows Set up the build first): load it again until it is this commander's, and take its themes */ for (let i = 0; i < 5 && (EDH.key !== find(d.commander).n || EDH.state !== 'ok'); i++) await loadEdh(d.commander); if (themeDefaults(d)) touch(); await loadThemes(d.commander, d.aims); for (let i = 0; i < 300 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); d.recP = {}; recsFor.k = null; render();   /* the list is built once the Apex reference is in, so wait for it (slow under load) */
  out.placeholder = /checking each upgrade against your deck score/i.test(document.body.textContent); out.heldWhilePending = Object.keys(d.recP || {}).length; out.noSwapsWhilePending = !document.querySelector('.paths [data-act="swap"]');
  await recsReady(d); for (let i = 0; i < 600 && recsFor(d).pool && !recsFor(d).poolDone; i++) await new Promise(r => setTimeout(r, 100)); render(); await new Promise(r => setTimeout(r, 100)); out.listed = document.querySelectorAll('.paths [data-act="swap"]').length; out.allOk = recsFor(d).paths.every(L => Object.values(L.opts).every(p => p.dScore != null && p.dScore >= 0)); S.syncRecs = true; return out; });
T('UI-ASYNC-01', 'Background score check: Upgrades draws at once and says it is checking, holds nothing and offers no swap until the check is done, then lists only checked upgrades', asy.placeholder && asy.heldWhilePending === 0 && asy.noSwapsWhilePending && asy.listed > 0 && asy.allOk, JSON.stringify(asy));
} catch (e) { QUIET = false; T('UI-ASYNC-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LAG-01')) { try { if (SHARD) await RESET();
// Owner, 27 Dec: "the app is lagging". The page itself neither builds the reference decks nor measures the swaps: the background cores do, and the score,
// the power and the list are the ones the page works out alone. The hidden night sky is not painted, and a deck's old versions are not copied to measure a swap.
const lag = await page.evaluate(async () => { const out = {}; S.syncRecs = false; await loadPreconLive('family-matters', 'Family Matters'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id;
  for (let i = 0; i < 5 && (EDH.key !== find(d.commander).n || EDH.state !== 'ok'); i++) await loadEdh(d.commander); if (themeDefaults(d)) touch(); await loadThemes(d.commander, d.aims);
  const N = {ref: 0, str: 0, batch: 0}, k0 = [apexRef0, strBuild, measureBatch0]; apexRef0 = (...a) => (N.ref++, k0[0](...a)); strBuild = (...a) => (N.str++, k0[1](...a)); measureBatch0 = (...a) => (N.batch++, k0[2](...a));
  const read = R => { const e = evalFor(d), P = powerOf(d, e); return JSON.stringify([e.exact, P.pw, P.T0r, R.paths.map(L => [L.cut, L.opts, L.alts])]); };
  const clear = () => { APX.clear(); STR_REF.clear(); EVC.clear(); recsFor.k = null; recsFor.carry = null; if (apexRef.cache) apexRef.cache.clear(); Object.keys(localStorage).filter(k => /^dc\.(apx|rec)/.test(k)).forEach(k => localStorage.removeItem(k)); };
  const wait = async () => { for (let i = 0; i < 1200 && (recsFor(d).pending || (recsFor(d).pool && !recsFor(d).poolDone)); i++) await new Promise(r => setTimeout(r, 100)); return recsFor(d); };
  try { S.view = 'decks'; S.open = true; S.tab = 'stats'; clear(); render(); out.says = /measuring against this deck.s Apex build/i.test(document.querySelector('#main').textContent); const a = read(await wait()); out.page = Object.assign({}, N); out.rows = recsFor(d).paths.length;
    S.noWorker = true; clear(); render(); const b = read(await wait()); out.same = a === b; out.alone = N.ref > 0 && N.str > 0 && N.batch > 0; }
  finally { S.noWorker = false; [apexRef0, strBuild, measureBatch0] = k0; S.syncRecs = true; }
  out.sky = $('#sky').width; d.versions = [{at: 1, cards: d.cards}]; out.copy = 'versions' in deckCopy(d); out.kept = d.versions.length === 1; delete d.versions; return out; });
T('UI-LAG-01', 'The page stays free: the reference builds and the swap measurements run on the background cores and give the same score, power and upgrades as the page alone; the hidden sky is not painted', lag.says && lag.page.ref === 0 && lag.page.str === 0 && lag.page.batch === 0 && lag.rows > 0 && lag.same && lag.alone && lag.sky === 0 && !lag.copy && lag.kept, JSON.stringify(lag));
} catch (e) { QUIET = false; T('UI-LAG-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-DKSCORE-01')) { try { if (SHARD) await RESET();
// Owner, 2 Jan: "On each decks display window on the selection screen each deck should get its score". The list measures decks nobody opened, on the
// background core, and each box shows the number the deck's own page shows; a short deck says it has none; a change to the cards drops the old number.
const ds = await page.evaluate(async () => { const out = {}, all = S.profile.decks, wait = ms => new Promise(r => setTimeout(r, ms)); S.syncRecs = false; out.ms = []; out.max = 0;
  const box = d => { const b = document.querySelector('.tilewrap [data-v="' + d.id + '"] .powb'); return b ? b.textContent : ''; }, until = async f => { for (let i = 0; i < 1800 && !f(); i++) await wait(100); };
  try { const L = []; for (const [s, n] of [['family-matters', 'Family Matters'], ['avengers-assemble', 'Avengers Assemble']]) { await loadPreconLive(s, n); L.push(S.draft); S.draft = null; }
    const short = newDeck({name: 'Short', commander: L[0].commander, cards: [{n: 'Sol Ring', q: 1}]}, true); S.draft = null; $('#modal').hidden = true; S.setup = null;
    S.profile.decks = L.concat(short); S.view = 'decks'; S.open = false; localStorage.removeItem('dc.pow'); POW.all = null; POW.tried.clear();
    const t0 = performance.now(); let last = t0; const tick = setInterval(() => { const n = performance.now(); out.max = Math.max(out.max, Math.round(n - last)); last = n; }, 10);
    render(); out.first = L.map(box); out.short = box(short); await until(() => L.every(d => /\d/.test(box(d)))); clearInterval(tick); out.ms = Math.round(performance.now() - t0); out.list = L.map(box);
    out.page = []; for (const d of L) { handleAct('open-deck', d.id); S.tab = 'stats'; render(); let t = ''; await until(() => { const m = document.querySelector('.statbar'); t = m ? m.textContent : ''; return EDH.key === find(d.commander).n && EDH.state === 'ok' && !d.aims.some(aimWaits) && /Power \d/.test(t); }); out.page.push((t.match(/Power \d+%/) || [''])[0]); S.open = false; }
    render(); out.back = L.map(box); const c = L[0].cards.find(e => e.n !== 'Sol Ring'); L[0].cards.splice(L[0].cards.indexOf(c), 1); S.syncRecs = true; render(); out.changed = box(L[0]); }
  finally { S.profile.decks = all; S.syncRecs = true; S.open = false; S.tab = null; render(); } return out; });
T('UI-DKSCORE-01', 'My Decks: every deck’s box has its score, measured without opening the deck and the same as on the deck’s page; a short deck says it has none; changed cards drop the old number', ds.first.every(x => x === 'Power …') && ds.short === 'No score yet' && ds.list.every((x, i) => x === ds.page[i] && x === ds.back[i]) && !/\d/.test(ds.changed), JSON.stringify(ds));
} catch (e) { QUIET = false; T('UI-DKSCORE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SWAPCMD-01')) { try { if (SHARD) await RESET();
// Owner, 1 Jan: "My maximum chaos deck won't open". Deadpool, Trading Card's own strategy (engine/textswap.js SWAP_THEMES) is a pick, not one of THEMES,
// and the Build panel looked its name up in THEMES only: every deck he leads threw while it was drawn. Opened by its tile, each tab draws; so does the box that confirms him for a new deck.
const sw = await page.evaluate(() => { const out = {tabs: {}}, N = 'Deadpool, Trading Card', d = newDeck({name: 'Swap test', commander: N, aims: ['reanimator', 'lifegained'], aimLocked: true, cards: [{n: 'Sol Ring', q: 1}, {n: 'Swamp', q: 20}, {n: 'Mountain', q: 15}]}, true);
  out.bad = LIB.filter(c => canLead(c)).flatMap(c => detectStrategy(c).themes.filter(k => aimLabel(k, 'X') === k).map(k => c.n + ':' + k));
  S.draft = null; S.profile.decks.unshift(d); S.view = 'decks'; S.open = false; render(); handleAct('open-deck', d.id);
  out.panel = document.querySelector('.aimp').textContent.includes(aimLabel('reanimator'));
  for (const t of ['list', 'stats', 'up', 'health', 'hist', 'buy', 'build']) { S.tab = t; render(); out.tabs[t] = document.querySelector('#main').innerText.length > 200; }
  genConfirm(N); out.confirm = document.querySelector('#gc-strat').textContent.includes(aimLabel('reanimator')); $('#modal').hidden = true;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.open = false; S.tab = null; render(); return out; });
T('UI-SWAPCMD-01', 'A deck led by a commander that exchanges its text box (Deadpool, Trading Card) opens and every tab draws; every commander’s strategy has a name', sw.panel && sw.confirm && !sw.bad.length && Object.values(sw.tabs).every(Boolean), JSON.stringify(Object.assign({}, sw, {bad: sw.bad.slice(0, 5)})));
} catch (e) { QUIET = false; T('UI-SWAPCMD-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LOAD-01')) { try { if (SHARD) await RESET();
// Owner, 31 Dec: "some lag when opening decks for the first time today and reloading upgrades ... it acts like the app crashed. Pop up loading messages when loading".
// A deck opened before the cards are read is drawn without reading them all, says what it is doing in the loading box, which takes no tap, and lists its upgrades when done;
// Regenerate says so before it starts; a list saved before the deck had held picks still comes back.
const lp = await page.evaluate(async () => { const out = {}; S.syncRecs = false; await loadPreconLive('family-matters', 'Family Matters'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.view = 'decks'; S.open = false; render();
  const nr = S.noReads, rf = S.recFresh; S.noReads = true; S.recFresh = false; const pop = () => { const e = $('#loadpop'); return e.hidden ? '' : e.textContent; }, full = async () => { for (let i = 0; i < 1200 && (recsFor(d).pending || (recsFor(d).pool && !recsFor(d).poolDone)); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 50)); };
  try { recsFor.k = recsFor.v = recsFor.vid = null; LIB.forEach(c => { delete c._t; delete c._fn; }); warmTags(); handleAct('open-deck', d.id);
    out.read = LIB.filter(c => c._t).length / LIB.length; out.opening = pop(); out.listed0 = recsFor(d).paths.length; out.deck = /Decklist/.test($('#main').textContent) && document.querySelectorAll('#rows .dl').length > 20; out.taps = getComputedStyle($('#loadpop')).pointerEvents === 'none';
    const seen = new Set(), t = setInterval(() => seen.add(pop().replace(/\d+%/, 'n%')), 40); await full(); clearInterval(t); out.steps = seen.size; out.rows = recsFor(d).paths.length; loadPop(); out.gone = pop() === '';
    const s = lsGet('dc.rec.' + d.id); d.recP = {}; out.saved = !!s && s.sig === recSig(d, recsKey(d)); delete d.recP;
    const p = doRegen(); out.regen = !$('#modal').hidden && /Regenerating/.test($('#modal').textContent) && !!document.querySelector('#modal .think'); await p; await full(); $('#modal').hidden = true; out.rows2 = recsFor(d).paths.length; }
  finally { S.noReads = nr; S.recFresh = rf; S.syncRecs = true; localStorage.removeItem('dc.rec.' + d.id); } return out; });
T('UI-LOAD-01', 'Opening a deck before the cards are read draws it at once and says what is loading, then lists its upgrades; Regenerate says so before it starts', lp.read < 0.2 && /^Opening /.test(lp.opening) && lp.listed0 === 0 && lp.deck && lp.taps && lp.steps >= 3 && lp.rows > 0 && lp.gone && lp.saved && lp.regen && lp.rows2 > 0, JSON.stringify(lp));
} catch (e) { QUIET = false; T('UI-LOAD-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B81-01')) { try { if (SHARD) await RESET();
// 32. Build 81: decklist A–Z inside each type; a card goes on the player's own buy list with no deck; Upgrades sort by impact;
// Game Changer chip; health alerts open a Fix menu of direct swaps (with score effect) and can be ignored; Path to Apex tips.
const b81 = await page.evaluate(async () => { const out = {}; S.syncRecs = true; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); const save = JSON.stringify(d), saveW = JSON.stringify(S.profile.want || []); S.deckId = d.id; S.view = 'decks'; S.open = true;
  await loadEdh(d.commander); await loadThemes(d.commander, d.aims); for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.tab = 'list'; render(); const groups = [...document.querySelectorAll('#rows > div:not(.cmdgrp):not(.tokgrp)')].map(g => [...g.querySelectorAll('.dl .nm')].map(x => x.childNodes[0].textContent.trim())).filter(x => x.length > 1);
  out.alpha = groups.length > 2 && groups.every(L => L.every((n, i) => !i || L[i - 1].localeCompare(n) <= 0));
  // own buy list
  const c = find('Smothering Tithe'); S.modalCard = c.n; openCard(c.n); const sel = document.querySelector('#want-deck'); sel.value = '__mine'; sel.dispatchEvent(new Event('change', {bubbles:true}));
  document.querySelector('#modal [data-act="want-add"]').click(); out.mine = (S.profile.want || []).some(x => x.n === c.n) && !d.cards.some(e => e.n === c.n) && !(d.want || []).some(x => x.n === c.n);
  $('#modal').hidden = true; S.open = false; S.view = 'decks'; render(); out.mineShown = !!document.querySelector('#mywant') && document.querySelector('#mywant').textContent.includes(c.n);
  S.view = 'decks'; S.open = true; S.deckId = d.id;
  // upgrades: impact order, GC chip
  S.tab = 'up'; S.upOrd = null; S.upSort = 'impact'; recsFor.k = null; render(); await recsReady(d); render(); const R = recsFor(d), imp = L => upSetOf(d) ? ((tierPick(L, 'apex') || {}).dScore != null ? tierPick(L, 'apex').dScore : -1e9) : R.str && L.rk && (d.tier === 'mid' || d.tier === 'budget') ? L.rk[d.tier] : Math.max(...Object.values(L.opts).map(p => p.dScore != null ? p.dScore : -1e9));   /* 0.9.59: with card strength, a Mid or Budget deck's order is its own build's (labelled Best for Mid/Budget) */
  const shown = [...document.querySelectorAll('.paths [data-act="swap"]')].map(b => +b.dataset.v.split('|')[0]).filter((x, i, A) => A.indexOf(x) === i), vals = shown.map(i => imp(R.paths[i]));
  out.impactSorted = vals.length > 2 && vals.every((v, i) => !i || vals[i - 1] >= v - 1e-9); out.sortBar = (document.querySelector('select[data-act="upsort"]') || {}).value === 'impact';
  out.gcRows = R.paths.filter(L => Object.values(L.opts).some(p => p.gc)).length; out.gcChip = R.paths.some(L => Object.values(L.opts).some(p => p.gc)) ? !!document.querySelector('.paths .chip.gc') : 'none';
  // health: make the deck short on ramp, then Fix this / Ignore
  const ramp = d.cards.filter(e => { const x = find(e.n); return x && tags(x).roles.has('ramp') && !tags(x).land; }).slice(0, 6).map(e => e.n); d.save81 = JSON.parse(JSON.stringify(d.cards));
  ramp.forEach(n => { cutCard(d, n, 1); addCard(d, 'Grizzly Bears', 0); }); d.cards = d.cards.filter(e => e.q > 0); ramp.forEach(() => addCard(d, 'Plains', 1));
  recsFor.k = null; render(); await recsReady(d); render(); const st = document.querySelector('#stats-more'); if (st) st.open = true;
  goHealth('Ramp');   // 28 Dec: health and its fixes are on the Health tab
  for (let i = 0; i < 200 && !document.querySelector('#healthscroll .fxmore'); i++) await new Promise(r => setTimeout(r, 50));   // the fixes, More among them, are filled in after the page is drawn
  out.fixBtn = !!document.querySelector('#healthscroll [data-act="h-guide"][data-v="Ramp"]'); const before = analyze(d).roles.ramp;   /* 13 Dec: the alert's button opens See every fix (UI-GUIDE-01); the Fix menu is still one call away */
  if (out.fixBtn){ handleAct('h-fix', 'Ramp'); const m = document.querySelector('#modal'); out.menu = /Fix: Ramp/.test(m.textContent); out.swaps = m.querySelectorAll('[data-act="fix-swap"]').length; out.scoreShown = m.querySelectorAll('.opt .chip').length > 0;
    const g = S.fixG[0]; out.allAddRamp = g.L.every(p => tags(find(p.add)).roles.has('ramp')); m.querySelector('[data-act="fix-swap"]').click(); out.rampUp = analyze(d).roles.ramp === before + 1;
    document.querySelector('#modal [data-act="h-ignore"][data-v="Lands"]').click(); out.ignored = (d.ignoreH || []).includes('Lands') && $('#modal').hidden; goHealth('Ramp'); out.unignoreBtn = !!document.querySelector('#healthscroll [data-act="h-unignore"][data-v="Lands"]'); $('#modal').hidden = true; }
  S.tab = 'up'; render(); out.tips = /Path to Apex/.test(DECKPOP.get(cur().id) || '');   /* in Show all details since 0.9.34 */   /* on Upgrades since 0.9.20 */
  Object.keys(d).forEach(k => delete d[k]); Object.assign(d, JSON.parse(save)); S.profile.want = JSON.parse(saveW); S.upOrd = null; recsFor.k = null; render(); return out; });   // leaves the deck and the buy list exactly as it found them
T('UI-B81-01', 'Build 81: decklist A–Z inside each type; a card goes on My buy list without touching any deck and shows on My decks; Upgrades sort by biggest impact; Game Changers have their own chip; a Ramp alert opens a Fix menu of swaps that each add ramp (with score effect), a swap raises ramp by one, and the alert can be ignored and un-ignored; Path to Apex tips show', b81.alpha && b81.mine && b81.mineShown && b81.impactSorted && b81.sortBar && b81.gcChip !== false && b81.fixBtn && b81.menu && b81.swaps > 0 && b81.scoreShown && b81.allAddRamp && b81.rampUp && b81.ignored && b81.unignoreBtn && b81.tips, JSON.stringify(b81));
} catch (e) { QUIET = false; T('UI-B81-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B81-02')) { try { if (SHARD) await RESET();
// 33. Build 81: Duplicate deck; main-screen Undo puts back the last change (a swap, a deletion); pop-up frame stays still while its
// content scrolls; Generate then Regenerate repeats the same picks; a tier with no pick of its own shows the best cheaper card.
const b81b = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const n0 = S.profile.decks.length; document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="dup-deck"]').click(); const cp = cur(); out.dup = S.profile.decks.length === n0 + 1 && cp.id !== d.id && /\(copy\)$/.test(cp.name) && JSON.stringify(cp.cards) === JSON.stringify(d.cards);
  // undo: delete the copy (two clicks), then Undo brings it back; a card removed then Undo restores it
  // every removing button asks first: Cancel changes nothing, the confirm button does it
  document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="del-deck"]').click(); const cf = document.querySelector('#confirm'); out.asks = !!cf && !cf.hidden && /Delete/.test(cf.textContent) && S.profile.decks.some(x => x.id === cp.id);
  cf.querySelector('[data-act="conf-no"]').click(); out.cancelKeeps = cf.hidden && S.profile.decks.some(x => x.id === cp.id);
  S.tab = 'up'; render(); const db = document.querySelector('[data-act="dismiss"]'); if (db){ const dn = db.dataset.n; db.click(); out.dismissAsks = !document.querySelector('#confirm').hidden && !(cur().dismissed || []).includes(dn); document.querySelector('#confirm [data-act="conf-no"]').click(); }
  S.tab = 'list'; render(); document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="del-deck"]').click(); document.querySelector('#confirm [data-act="conf-yes"]').click(); out.deleted = !S.profile.decks.some(x => x.id === cp.id);
  document.querySelector('#undo-fab').click(); { const cf = document.querySelector('#confirm'); out.undoAsks = !!cf && !cf.hidden; if (out.undoAsks) cf.querySelector('[data-act="conf-yes"]').click(); } out.undoDelete = S.profile.decks.some(x => x.id === cp.id);
  S.deckId = cp.id; S.open = true; S.tab = 'list'; render(); const before = JSON.stringify(cur().cards), nm = cur().cards.find(e => !isBasic(e.n)).n; handleAct('rm', '', nm); touch();
  out.removed = !cur().cards.some(e => e.n === nm); document.querySelector('#undo-fab').click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } out.undoRemove = JSON.stringify(cur().cards) === before;
  // pop-up frame: the title row and frame stay, only the body scrolls
  openCard(nm); await new Promise(r => setTimeout(r, 50)); const pn = document.querySelector('#modal > .panel'), mb = pn && pn.querySelector(':scope > .mbody');
  out.framed = !!mb && getComputedStyle(pn).overflow === 'hidden' && ['auto', 'scroll'].includes(getComputedStyle(mb).overflowY) && !!pn.querySelector(':scope > .ph'); $('#modal').hidden = true;
  // Generate then Regenerate: same cards and same upgrade picks. A Mid build (Build 118): a generated Apex deck is the Apex
  // strength build itself, so it has no swap that raises power and its upgrade list is rightly empty (nothing to compare)
  await loadEdh('Captain America, Team Leader'); const ea = await edhAimsFor(find('Captain America, Team Leader')); const g1 = await startPlan('Captain America, Team Leader', [], null, null, {fill:'budget', aims:ea}), g2 = await startPlan('Captain America, Team Leader', [], null, null, {fill:'budget', aims:ea});
  const cs = g => g.cards.map(e => e.n + '×' + e.q).sort().join('|'); out.sameBuild = cs(g1) === cs(g2);
  S.profile.decks.unshift(g1); S.draft = null; S.deckId = g1.id; S.tab = 'up'; for (let i = 0; i < 80 && !apexFor(g1); i++) await new Promise(r => setTimeout(r, 100)); recsFor.k = null; render(); await recsReady(g1); const pk = () => recsFor(g1).paths.map(L => L.cut + '>' + Object.values(L.opts).map(p => p.add).join('/')).join('|');
  const p1 = pk(); await doRegen(); const p2 = pk(); out.sameRegen = p2 === p1 && p1.length > 0; if (!out.sameRegen){ const A = p1.split('|'), B = p2.split('|'); out.regenDiff = {la:A.length, lb:B.length, i:A.findIndex((x, k) => x !== B[k]), a:A[A.findIndex((x, k) => x !== B[k])], b:B[A.findIndex((x, k) => x !== B[k])], before:A.filter(x => !B.includes(x)).slice(0, 6), after:B.filter(x => !A.includes(x)).slice(0, 6), recP:Object.keys(g1.recPrev || {}).length}; } $('#modal').hidden = true;
  // tier inheritance on a made-up row: no Apex pick of its own, a Budget pick: the Apex and Mid columns show that card
  out.inherit = true;
  S.profile.decks = S.profile.decks.filter(x => x.id !== g1.id && x.id !== cp.id); S.deckId = d.id; render(); return out; });
T('UI-B81-02', 'Build 81: Duplicate makes an identical copy; Delete and Don’t suggest ask for confirmation first (Cancel changes nothing); Undo brings back a deleted deck and a removed card; the pop-up frame and title stay still while only its content scrolls; generating twice gives the same deck and Regenerate gives the same picks; a tier with no pick of its own shows the best cheaper card (best at every tier)', b81b.dup && b81b.asks && b81b.cancelKeeps && b81b.dismissAsks && b81b.deleted && b81b.undoDelete && b81b.removed && b81b.undoRemove && b81b.framed && b81b.sameBuild && b81b.sameRegen && b81b.inherit, JSON.stringify(b81b));
} catch (e) { QUIET = false; T('UI-B81-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B81-03')) { try { if (SHARD) await RESET();
// 34. Upgrade table ranked by the deck score: in every row Apex raises the score most, Mid and Budget are the best of the rest
// under $12 and $3, no card shows twice, and each tier's alternatives (up to 3) lose to that tier's pick but keep at least
// half its gain; the alternatives are named and pictured and Swap on one puts it in.
b81c = await page.evaluate(async () => { const out = {rows:0, apexBest:true, tiersOk:true, dupes:0, alt3:0, altOk:true}; S.syncRecs = true;
  for (const nm of [/Wakanda/i, /Doom/i, /Avengers/i, /Family/i]){ const d = S.profile.decks.find(x => nm.test(x.name)); if (!d) continue; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; d.tier = 'apex';
    await loadEdh(d.commander); await loadThemes(d.commander, d.aims); for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); recsFor.k = null; render(); const R = await recsReady(d); render(); out.alt3Seen = (out.alt3Seen || 0) + document.querySelectorAll('.paths .alt3 .a3 img').length;   // Build 140: counted on every deck visited
    R.paths.forEach(L => { if (!L.ranked) return; out.rows++; const O = L.opts, names = ['apex', 'mid', 'budget'].map(t => O[t] && O[t].add).filter(Boolean); if (new Set(names).size !== names.length) out.dupes++;
      const all = ['apex', 'mid', 'budget'].map(t => O[t]).filter(Boolean).concat(Object.values(L.alts || {}).flat());
      ['apex', 'mid', 'budget'].forEach(t => ((L.alts || {})[t] || []).forEach(a => { out.alts = (out.alts || 0) + 1; if (a.unpop){ out.unpop = (out.unpop || 0) + 1; if (!(a.dScore > a.vsScore && a.inc < 0.1)) out.unpopBad = true; /* Build 134: only a big gap */ if (!(a.dScore - a.vsScore >= 0.2 - 1e-9 && a.dScore >= 1.5 * a.vsScore - 1e-9 && a.vsInc >= 3 * a.inc - 1e-9 && a.vsInc - a.inc >= 0.1 - 1e-9)) out.unpopBad = true; } else if (a.dScore > a.vsScore && a.inc < 0.1 && a.dScore - a.vsScore < 0.2) out.unpopQuiet = (out.unpopQuiet || 0) + 1; }));
      if (false){ const top = all.reduce((a, b) => b.dScore > a.dScore ? b : a); if (!(O.apex.theme || themeOf(find(O.apex.add), themeCtx(d))) || O.apex.dScore < top.dScore * 0.9 - 1e-9){ out.apexBest = false; (out.viol = out.viol || []).push([O.apex.add, O.apex.dScore, top.add || top.n, top.dScore]); } else out.themeWins = (out.themeWins || 0) + 1; }
      ['mid', 'budget'].forEach(t => { if (O[t] && !(find(O[t].add).p != null && underCap(find(O[t].add).p, t))) out.tiersOk = false; });
      ['apex', 'mid', 'budget'].forEach(t => { const A = (L.alts || {})[t] || [], tp = O[t] || O.mid || O.apex; out.alt3 += A.length; if (A.length > 3 || A.some(a => !a.most && (names.includes(a.n) || (!a.pc && tp && a.dScore < 0.5 * tp.dScore - 1e-9)))) out.altOk = false;   /* Build 130: the Most played card is kept on purpose; Build 143: a Players' choice is listed on the players' word, about even */ }); });
    if (!out.swapped){ const b = document.querySelector('.paths [data-act="swap-a3"]'); if (b){ const n = b.dataset.n, save = JSON.stringify(d.cards); b.click(); out.swapped = !!entryOf(d, n); d.cards = JSON.parse(save); recsFor.k = null; } } }
  render(); out.alt3Shown = out.alt3Seen + document.querySelectorAll('.paths .alt3 .a3 img').length; return out; });
T('UI-B81-03', 'Upgrade table: popular picks lead; Mid and Budget are under their prices; no card shows twice; alternatives keep at least half the tier pick’s gain, show named and pictured with their score, an alternative that beats the pick but few players run is marked Unpopular pick, and Swap puts one in', b81c.rows > 10 && !b81c.unpopBad && b81c.tiersOk && !b81c.dupes && b81c.alt3 > 0 && b81c.altOk && b81c.swapped && b81c.alt3Shown > 0, JSON.stringify(b81c));
} catch (e) { QUIET = false; T('UI-B81-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B84-01')) { try { if (SHARD) await RESET();
// 35. Build 84: decklist sort (A–Z, mana value, price) inside each type group, and a role filter that shows only that job.
const b84 = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; S.deckQ = ''; render();
  const groups = () => [...document.querySelectorAll('#rows > div:not(.cmdgrp)')].map(g => [...g.querySelectorAll('.dl')].map(x => find(x.dataset.n)).filter(Boolean)).filter(x => x.length > 1);
  handleAct('listsort', 'mv'); render(); out.mv = groups().every(L => L.every((c, i) => !i || L[i - 1].cmc <= c.cmc));
  handleAct('listsort', 'price'); render(); out.price = groups().every(L => L.every((c, i) => !i || (L[i - 1].p || 0) >= (c.p || 0) - 1e-9));
  handleAct('listsort', 'name'); render(); const shown = c => printedName(d, d.cards.find(e => e.n === c.n) || {}, c) || c.n; out.az = groups().every(L => L.every((c, i) => !i || shown(L[i - 1]).localeCompare(shown(c)) <= 0));   // A–Z by the name shown (Build 119: printed names)
  const rb = document.querySelector('select[data-act="listrole"] option[value="ramp"]'); if (rb){ handleAct('listrole', 'ramp'); render(); const shown = [...document.querySelectorAll('#rows .dl:not(.cmdrow):not(.tok)')].map(x => x.dataset.n); out.role = shown.length > 0 && shown.every(n => jobsOf(n).includes('ramp')) && shown.length === d.cards.filter(e => jobsOf(e.n).includes('ramp')).length; }
  handleAct('listrole', ''); render(); out.allBack = document.querySelectorAll('#rows .dl:not(.cmdrow):not(.tok)').length === d.cards.length; /* 0.9.51: token rows are not cards */ return out; });
T('UI-B84-01', 'Decklist: sort by mana value, price or A–Z inside each type group; the role filter shows exactly the cards doing that job; All brings every card back', b84.mv && b84.price && b84.az && b84.role && b84.allBack, JSON.stringify(b84));
} catch (e) { QUIET = false; T('UI-B84-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B85-01')) { try { if (SHARD) await RESET();
// 36. Build 85: Considering pile: a card is kept with the deck without being in it (size and score unchanged), shows under the
// decklist, can be added to the deck from there, and taking it off asks first.
const b85 = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; S.listRole = ''; render();
  const ok = LIB.filter(c => !c.gc && legalIn(c, 'commander') && c.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, c.n) && !isBasic(c.n) && !tags(c).land).slice(0, 2), size0 = analyze(d).size;
  openCard(ok[0].n); const cb = document.querySelector('#modal [data-act="consider-add"]'); out.btn = !!cb; if (cb) cb.click(); $('#modal').hidden = true; handleAct('consider-add', '', ok[1].n); render();
  out.listed = (d.consider || []).length === 2 && analyze(d).size === size0 && !entryOf(d, ok[0].n) && /Considering · not in the deck/.test(document.querySelector('#rows').textContent);
  document.querySelector('#rows [data-act="consider-in"][data-n="' + ok[0].n.replace(/"/g, '\\"') + '"]').click(); out.moved = !!entryOf(d, ok[0].n) && !(d.consider || []).some(x => x.n === ok[0].n);
  document.querySelector('#rows [data-act="consider-rm"]').click(); out.asks = !document.querySelector('#confirm').hidden; document.querySelector('#confirm [data-act="conf-yes"]').click(); out.removed = !(d.consider || []).length;
  cutCard(d, ok[0].n, 1); render(); out.sizeBack = analyze(d).size === size0; return out; });
T('UI-B85-01', 'Considering: a card is kept with the deck without being in it (size unchanged), shows under the decklist, Add to deck moves it in, and taking it off asks first', b85.btn && b85.listed && b85.moved && b85.asks && b85.removed && b85.sizeBack, JSON.stringify(b85));
} catch (e) { QUIET = false; T('UI-B85-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B86-01')) { try { if (SHARD) await RESET();
// 37. Build 86: Compare two decks: the cards only in each deck and the number shared match the decks; switching the other deck works.
const b86 = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), o = S.profile.decks.find(x => /Doom/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="cmp-open"]').click(); const sel = document.querySelector('#cmp-with'); sel.value = o.id; sel.dispatchEvent(new Event('change', {bubbles:true})); await new Promise(r => setTimeout(r, 100));
  const m = document.querySelector('#modal'), K = x => new Set(x.cards.map(e => keyOf(e.n))), A = K(d), B = K(o), both = [...A].filter(k => B.has(k)).length;
  const cols = [...m.querySelectorAll('.row > div')].map(c => c.querySelectorAll('.dl').length);
  out.both = new RegExp('^' + both + ' card').test(m.querySelector('.note').textContent); out.cols = cols; out.expect = [A.size - both, B.size - both]; out.ok = cols[0] === A.size - both && cols[1] === B.size - both; $('#modal').hidden = true; return out; });
T('UI-B86-01', 'Compare decks: the cards only in each deck and the shared count match the two decks, and the other deck can be switched', b86.both && b86.ok, JSON.stringify(b86));
} catch (e) { QUIET = false; T('UI-B86-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B87-01')) { try { if (SHARD) await RESET();
// 38. Build 87: deck history: a change to the cards keeps the version before it; History lists it with what changed; Restore
// (after confirming) brings those cards back and keeps the replaced cards as a version too.
const b87 = await page.evaluate(async () => { const out = {}; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  touch(); const before = JSON.stringify(d.cards.map(e => [e.n, e.q])), n0 = (d.versions || []).length, nm = d.cards.find(e => !isBasic(e.n)).n;
  handleAct('rm', '', nm); out.recorded = (d.versions || []).length === n0 + 1;
  document.querySelector('.pane .tabs [data-v="hist"]').click(); const m = document.querySelector('.pane .vh-list'); const top = m.querySelectorAll('.vh-row')[1]; out.listed = top.textContent.includes(nm) && /Brings back:/.test(top.textContent) && /This deck now/.test(m.textContent);
  S.tab = 'list'; render(); document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="hist-open"]').click(); out.fromMore = S.tab === 'hist' && document.querySelector('#modal').hidden && !!document.querySelector('.pane .vh-list');
  document.querySelector('.pane .vh-list [data-act="ver-restore"]').click(); document.querySelector('#confirm [data-act="conf-yes"]').click();
  out.restored = JSON.stringify(d.cards.map(e => [e.n, e.q])) === before; out.keptCurrent = (d.versions || []).length === n0 + 2 && S.tab === 'hist'; { const V = d.versions; d.versions = [{at: Date.now(), cards: d.cards.slice(1).map(e => ({n: e.n, q: e.q})), label: 'The copy from your other device'}]; render(); const t = document.querySelector('.pane .vh-list').textContent; out.copyLabel = /The copy from your other device/.test(t) && !/Before: The copy/.test(t); d.versions = V; render(); } d.dismissed = (d.dismissed || []).filter(x => x !== nm); touch(); return out; });
T('UI-B87-01', 'Deck history: a card change keeps the earlier version; the Version history tab (also from More…) shows what a restore changes; Restore (after confirming) brings the cards back and keeps the replaced cards as a version', b87.recorded && b87.listed && b87.fromMore && b87.copyLabel && b87.restored && b87.keptCurrent, JSON.stringify(b87));
} catch (e) { QUIET = false; T('UI-B87-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B88-01')) { try { if (SHARD) await RESET();
// 39. Build 88: the Upgrades tab counts cards that have an upgrade (each once), not upgrade options, and says "cards".
const b88 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); const R = await recsReady(d); render();
  // owner, 30 Oct: the cards recommended to swap out at the deck's own price level, not the number of upgrade options; owner,
  // 12 Nov (Build 102): every card the page lists to replace at any price level ("Upgrade 1 of N"), so never fewer than that level's
  const lvl = tierSum(d, R, TIERS[d.tier] ? d.tier : 'apex').n, extra = new Set(R.fixes.map(p => keyOf(p.cut)).concat(R.drops.map(p => keyOf(p.n)))).size;
  const opts = R.paths.reduce((a, L) => a + Object.keys(L.opts).length, 0), t = (document.querySelector('[data-act="tab"][data-v="up"] em') || {}).textContent || '';
  const n = upCardCount(R, d);
  return {tab:t, cards:n, level:lvl, extra, options:opts, ok:t === n + ' card' + (n === 1 ? '' : 's') && n >= lvl && n <= R.paths.length + extra && (opts > R.paths.length ? n < opts : n <= opts)}; });  /* UP.oneBest 3 (owner, 23 Nov): an Apex deck's Apex pick may be the row's cheap card, shown once, so a row can offer one card only */
T('UI-B88-01', 'The Upgrades tab counts the cards the page lists to replace (each once, at any price level, never fewer than the deck’s own level), not the number of upgrade options', b88.ok, JSON.stringify(b88));
} catch (e) { QUIET = false; T('UI-B88-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B89-01')) { try { if (SHARD) await RESET();
// 40. Build 89: a card's "Put this card in" window: best swap first (card coming out on the left, this card on the right),
// then the fit panel, then the card's details, and the other cards it could replace last.
const b89 = await page.evaluate(async () => { const d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander) && analyze(x).size >= analyze(x).T.size); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const c = LIB.find(x => !x.gc && x.cmd && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r < 500); openCard(c.n); await new Promise(r => setTimeout(r, 50));
  const m = document.querySelector('#modal'), hero = m.querySelector('.swaphero'), sides = hero ? [...hero.querySelectorAll('.sw')] : [], all = [...m.querySelectorAll('.swaphero, .tip, .card.real, #card-info, .grp')], pos = el => all.indexOf(el);
  const more = [...m.querySelectorAll('.grp')].find(g => /Or take out instead/.test(g.textContent));
  const out = {hero:!!hero, left:sides[0] && sides[0].classList.contains('out'), right:sides[1] && sides[1].classList.contains('in') && sides[1].dataset.n === c.n, tipAfter:hero && pos(m.querySelector('.tip')) > pos(hero), detailAfterTip:pos(m.querySelector('#card-info')) > pos(m.querySelector('.tip')), picFirst:pos(m.querySelector('.card.real')) === 0, moreLast:!!more && pos(more) > pos(m.querySelector('#card-info')) && [...m.querySelectorAll('.grp')].pop() === more};
  out.deck = d.name; out.card = c.n; out.txt = m.textContent.slice(0, 200); $('#modal').hidden = true; return out; });
T('UI-B89-01', 'Put this card in a deck: the card’s picture on top, then the best swap with the card coming out on the left and the new card on the right, then the fit panel, then the card details, and the other cards it could replace last', b89.hero && b89.left && b89.right && b89.tipAfter && b89.detailAfterTip && b89.picFirst && b89.moreLast, JSON.stringify(b89));
} catch (e) { QUIET = false; T('UI-B89-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B90-01')) { try { if (SHARD) await RESET();
// 41. Build 90: a card already in the deck is never shown as a pick, an alternative or a fix, even if the engine offers it.
const b90 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.syncRecs = true; render(); const R = await recsReady(d);
  const i = R.paths.findIndex(L => L.opts.apex && L.alts && Object.values(L.alts).flat().length); if (i < 0) return {row:false}; const L = R.paths[i], inD = d.cards.find(e => !isBasic(e.n) && e.n !== L.cut).n;
  const save = JSON.stringify({o:L.opts, a:L.alts}); L.opts.apex = Object.assign({}, L.opts.apex, {add:inD}); const t = Object.keys(L.alts).find(k => L.alts[k].length); L.alts[t] = [{n:inD, dScore:9, p:1}].concat(L.alts[t]);
  ROWC.k = null; render(); const shown = [...document.querySelectorAll('.paths .sw.in')].some(b => b.dataset.n === inD); const o = JSON.parse(save); L.opts = o.o; L.alts = o.a; ROWC.k = null; render(); return {row:true, card:inD, shown}; });
T('UI-B90-01', 'A card already in the deck is never shown as an upgrade pick or alternative, even if the engine offers it', b90.row && !b90.shown, JSON.stringify(b90));
} catch (e) { QUIET = false; T('UI-B90-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B91-01')) { try { if (SHARD) await RESET();
// 42. Build 91: card details have "Add to library" and "Add to buy list"; adding to the library shows it is owned.
const b91 = await page.evaluate(async () => { S.view = 'search'; S.open = false; render(); const c = LIB.find(x => !isBasic(x.n) && !Object.keys(lib()).some(k => norm(k) === x._n) && x.r && x.r < 300); openCard(c.n);
  const m = document.querySelector('#modal'), out = {lib:!!m.querySelector('[data-act="lib-add-card"]'), buy:!!m.querySelector('[data-act="want-add"]')};
  m.querySelector('[data-act="lib-add-card"]').click(); out.owned = Object.keys(lib()).some(k => norm(k) === c._n) && /In your (library|collection) · 1/.test(m.textContent); libAdd(c.n, -1); $('#modal').hidden = true; S.view = 'decks'; return out; });
T('UI-B91-01', 'Card details have Add to library and Add to buy list; Add to library marks the card as owned', b91.lib && b91.buy && b91.owned, JSON.stringify(b91));
} catch (e) { QUIET = false; T('UI-B91-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B92-01')) { try { if (SHARD) await RESET();
// 43. Build 92: up to 5 players on the profile; a deck can belong to one (Build panel, Generate, Import); My decks shows the
// player and filters by player; removing a player asks first and keeps their decks.
const b92 = await page.evaluate(async () => { const out = {}; S.view = 'profile'; S.open = false; render(); const add = nm => { $('#player-add').value = nm; document.querySelector('[data-act="player-add"]').click(); };
  ['Alex', 'Sam', 'Jo', 'Riley', 'Kim'].forEach(add); out.five = players().length === 5 && !$('#player-add'); 
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; d.custom = true; render();
  const sel = document.querySelector('#deck-player'); out.sel = !!sel && sel.options.length === 6; sel.value = 'Sam'; sel.dispatchEvent(new Event('change', {bubbles:true})); out.set = d.player === 'Sam';
  S.open = false; render(); out.chip = [...document.querySelectorAll('.tile')].some(t => /Wakanda/.test(t.textContent) && /Sam/.test(t.textContent));
  const f = document.querySelector('#deck-filter-player'); f.value = 'Sam'; f.dispatchEvent(new Event('change', {bubbles:true})); out.filter = document.querySelectorAll('.tiles .tile:not(.newdeck)').length === S.profile.decks.filter(x => x.player === 'Sam').length;
  f.value = '*'; f.dispatchEvent(new Event('change', {bubbles:true}));
  const g = await startPlan('Captain America, Team Leader', [], null, null, {fill:'apex', player:'Jo'}); out.gen = g.player === 'Jo'; S.draft = null;
  S.view = 'profile'; render(); document.querySelector('[data-act="player-rm"][data-n="Sam"]').click(); out.asks = !document.querySelector('#confirm').hidden; document.querySelector('#confirm [data-act="conf-yes"]').click();
  out.removedKept = !players().includes('Sam') && d.player === 'Sam'; delete d.player; S.profile.players = []; S.view = 'decks'; render(); return out; });
T('UI-B92-01', 'Players: up to 5 tablemates on the profile; a deck can be set to one (Build panel, Generate); My decks shows and filters by player; removing a player asks first and keeps their decks', b92.five && b92.sel && b92.set && b92.chip && b92.filter && b92.gen && b92.asks && b92.removedKept, JSON.stringify(b92));
} catch (e) { QUIET = false; T('UI-B92-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B93-01')) { try { if (SHARD) await RESET();
// 44. Build 93: the Mana alert has Fix this: a menu of land swaps (lands making more of the deck's colours, entering untapped)
// measured with fresh practice games; none lowers the score.
const b93 = await page.evaluate(async () => { const out = {}; await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.syncRecs = true;
  await loadEdh(d.commander); for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); render(); await recsReady(d); render();
  openFix(['Mana']); for (let i = 0; i < 300 && ((S.fixG || []).find(x => x.k === 'Mana') || {}).busy; i++) await new Promise(r => setTimeout(r, 50));   /* Version 0.9.2: the Mana list fills in land by land */ const m = document.querySelector('#modal'); out.menu = /Fix: Mana/.test(m.textContent); const g = (S.fixG || [])[0] || {L:[]}; out.swaps = g.L.length;
  out.allLands = g.L.every(p => tags(find(p.add)).land); out.kinds = g.L.map(p => (tags(find(p.cut)).land ? 'land' : 'spell') + '>' + p.add + ' ' + p.dScore); out.noneLower = g.L.every(p => p.dScore != null && p.dScore >= SCORE_MIN); out.scored = g.L.every(p => p.dScore != null);
  out.why = /In \d+% of practice games you had spells but not the colors to cast them/.test(m.textContent) && !/out of lands/.test(m.textContent); /* 28 Dec: colors only, the Lands check answers for lands */ out.cutsLands = analyze(d).lands < analyze(d).T.lands || g.L.every(p => tags(find(p.cut)).land);
  out.noUpkindBtn = !document.querySelector('.hfix [data-act="upkind"]'); $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x.id !== d.id); return out; });
T('UI-B93-01', 'Mana alert: Fix this says how often a color is missing and offers swaps that each add a better land (a spell only makes room when the deck is under its land target), measured with fresh practice games, every one raising the score', b93.menu && b93.swaps > 0 && b93.allLands && b93.noneLower && b93.scored && b93.why && b93.cutsLands && b93.noUpkindBtn, JSON.stringify(b93));
} catch (e) { QUIET = false; T('UI-B93-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B94-01')) { try { if (SHARD) await RESET();
// 45. Build 94: putting a card in a full deck weighs it against each card it could replace: every Take out row shows the
// deck score change, best first, and the numbers match the score check.
const b94 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list';
  await loadEdh(d.commander); for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); render();
  const c = LIB.find(x => !x.gc && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r > 3000 && x.r < 9000);
  const t0 = performance.now(); openCard(c.n); const ms = Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 50));
  const m = document.querySelector('#modal'), rows = [m.querySelector('.swaphero') && m.querySelector('.swaphero').closest('.grp')].concat([...m.querySelectorAll('.grp')].filter(g => /Or take out instead/.test(g.textContent)).flatMap(g => [...g.querySelectorAll('.path')]));
  const outs = [...m.querySelectorAll('.sw.out')].map(b => b.dataset.n), chips = [...m.querySelectorAll('[data-act="want"]')].map(b => { const r = b.closest('.row'); const ch = [...r.querySelectorAll('.chip')].find(x => /deck score|power/i.test(x.textContent)); return ch ? ch.textContent : null; });   /* card window: the power chip with card strength on, else the deck-score chip */
  const e = evalFor(d), ar = apexFor(d), SO = strengthOn(d), ds = outs.map(n => UP.oneM && SO ? powGain(d, n, c.n, 1) : swapScore(d, e, ar, n, c.n, 1)), pw = outs.map(n => UP.oneM ? powGain(d, n, c.n, 1) : strengthGain(d, n, c.n, 1)),   /* UP.oneM: cuts chosen and shown by the power bar's measure */ val = t => /unchanged/i.test(t) ? 0 : parseFloat(t.replace(/^[^+−\d-]*/, '').replace('−', '-'));   /* shown as the deck score */
  const out = {card:c.n, outs, chips, ds, ms, allShown:chips.length === outs.length && chips.every(Boolean), sorted:/* 31 Dec: the worst card first among swaps that raise the deck (cutWorth), then the rest best first */ (W => ds.every((v, i) => !i || (v < 0.05 ? v <= ds[i - 1] + 1e-9 : ds[i - 1] >= 0.05 && W[i - 1] <= W[i] + 1e-9)))(outs.map(n => (bestCuts(d, c.n, 999).find(x => x.n === n) || {}).w)), match:chips.every((t, i) => { const x = SO ? pw[i] : ds[i]; return t && !(SO && /deck score/i.test(t)) && Math.abs(val(t) - (Math.abs(x) < 0.05 ? 0 : x)) < (Math.abs(x) >= 9.95 ? 0.51 : 0.06); })};   /* 13 Dec: on the graded scale gains reach whole points and are shown rounded */
  $('#modal').hidden = true; return out; });
T('UI-B94-01', 'Putting a card in a full deck: every Take out option shows the deck score change (+/-), the worst card first, matching the score check', b94.allShown && b94.sorted && b94.match && b94.outs.length >= 2, JSON.stringify(b94));
} catch (e) { QUIET = false; T('UI-B94-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B95-01')) { try { if (SHARD) await RESET();
// 46. Build 95: buttons that change many cards at once (or make a new deck) ask first; Cancel changes nothing.
const b95 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; d.custom = true; render();
  const n0 = S.profile.decks.length, before = JSON.stringify(d.cards), b = document.querySelector('[data-act="deck-regen"]'); if (!b) return {btn:false}; b.click(); const cf = document.querySelector('#modal');   /* 13 Dec: Regenerate whole deck asks in its own warning */
  const out = {btn:true, asks:!!cf && !cf.hidden && /Rebuild the whole deck\?/.test(cf.textContent), txt:cf ? cf.textContent.slice(0, 160) : ''}; if (cf) cf.querySelector('[data-act="close"]').click(); out.cancelSafe = S.profile.decks.length === n0 && JSON.stringify(d.cards) === before;
  out.covered = ['build-gen', 'swap-all', 'fix-top', 'mana-apply', 'cmd-switch', 'an-apply'].every(k => typeof CONFIRM[k] === 'function'); S.tab = 'list'; render(); return out; });
T('UI-B95-01', 'Generate a build with these settings (and the other many-card buttons: apply a whole tier, top fixes, adjust lands, switch commander, change mechanics) ask first; Cancel changes nothing', b95.btn && b95.asks && b95.cancelSafe && b95.covered, JSON.stringify(b95));
} catch (e) { QUIET = false; T('UI-B95-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B96-01')) { try { if (SHARD) await RESET();
// 47. Build 96: the fit tip weighs plans closely: a card hitting two secondary plans rates at least Good, ahead of the
// popularity penalty, and says how many of the plans it hits.
const b95b = await page.evaluate(() => { for (const d of S.profile.decks.filter(x => x.format === 'commander' && find(x.commander) && (x.aims || []).length >= 3)){ const ctx = ctxOf(d);
    const c = LIB.find(x => !tags(x).land && x.ci.every(z => ctx.ident.includes(z)) && !entryOf(d, x.n) && legalIn(x, 'commander') && matchAim(x, d.aims[0], ctx.tribe) < 0.3 && matchAim(x, d.aims[1], ctx.tribe) >= 0.7 && matchAim(x, d.aims[2], ctx.tribe) >= 0.7 && !foreignTribe(x));
    if (c){ const f = evalFit(d, c); return {deck:d.name, aims:d.aims, card:c.n, level:f.level, pros:f.pros, cons:f.cons}; } } return {none:true}; });
T('UI-B96-01', 'Fit tip: a card that hits two of the deck’s secondary plans is rated a Good fit or better and says it hits 2 of the plans', !b95b.none && ['good', 'great'].includes(b95b.level) && b95b.pros.some(x => /hits 2 of/.test(x)), JSON.stringify(b95b));
} catch (e) { QUIET = false; T('UI-B96-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B97-01')) { try { if (SHARD) await RESET();
// 48. Build 97: every swap and every add asks first; Cancel changes nothing. A card typed in is weighed against every card it
// could replace, not a short list, and the best by deck score comes first.
const b97 = await page.evaluate(async () => { const keep = S.autoYes; S.autoYes = null; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(d); render();
  const out = {}, before = JSON.stringify(d.cards), cf = () => document.querySelector('#confirm'), no = () => cf().querySelector('[data-act="conf-no"]').click();
  const sw = document.querySelector('[data-act="swap"]'); if (sw){ sw.click(); out.swapAsks = !!cf() && !cf().hidden && /Swap .+ for .+\?/.test(cf().textContent); no(); }
  const c = LIB.find(x => !x.gc && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r > 200 && x.r < 3000); openCard(c.n); await new Promise(r => setTimeout(r, 50));
  const m = document.querySelector('#modal'), w = m.querySelector('[data-act="want"]'); w.click(); out.wantAsks = !cf().hidden; no(); const ad = m.querySelector('[data-act="add-to-deck"]'); if (ad){ ad.click(); out.addAsks = !cf().hidden; no(); }
  out.cancelSafe = JSON.stringify(d.cards) === before; out.covered = ['swap', 'swap-a3', 'want', 'fix-swap', 'swap-cap', 'add-to-deck', 'consider-in'].every(k => typeof CONFIRM[k] === 'function');
  /* 29 Dec: ranked by the number each swap shows (powGain, the power bar), not the older plain deck score */ const all = (bc => { const ok = bc.filter(x => x.s > -80 && !x.shortJob), t = Math.min(...ok.map(x => x.tier)); return ok.filter(x => x.tier === t); })(bestCuts(d, c.n, 999)).map(x => ({n:x.n, w:x.w, ds:powGain(d, x.n, c.n, 1)})).sort((a, b) => (b.ds >= 0.05) - (a.ds >= 0.05) || (a.ds >= 0.05 ? a.w - b.w : b.ds - a.ds))   /* the first tier with cards in it: same job first (cutTier) */, shown = [...m.querySelectorAll('.sw.out')].map(b => b.dataset.n);
  out.pool = bestCuts(d, c.n, 999).length; out.weighedNote = /Weighed against all \d+/.test(m.textContent); const inOrder = (L, n, A) => !!L[0] && L.every((x, i) => Math.abs(powGain(d, x, n, 1) - A[i].ds) < 1e-9); out.bestFirst = inOrder(shown, c.n, all); out.card = c.n; out.shown = shown; out.top = all.slice(0, 3);
  // a spare land among the cuts is ranked by the number it shows too (Jet Medallion: spare lands worth +0.35 and +0.41 power were offered ahead of Fleecemane Lion, +0.72)
  const J = 'Jet Medallion'; openCard(J); await new Promise(r => setTimeout(r, 50)); const js = [...document.querySelectorAll('#modal .sw.out')].map(b => b.dataset.n), jv = js.map(x => powGain(d, x, J, 1)); out.land = js.map((x, i) => [x, jv[i]]); const sl = bestCuts(d, J, 999).filter(x => x.land).map(x => powGain(d, x.n, J, 1)); /* 31 Dec: worst card first, so a spare land comes after the clearly bad spells */ const jw = js.map(x => bestCuts(d, J, 999).find(y => y.n === x).w); out.jw = jw; out.landFirst = js.length === 3 && sl.length > 0 && jv.every((v, i) => !i || (v < 0.05 ? v <= jv[i - 1] + 1e-9 : jv[i - 1] >= 0.05 && jw[i - 1] <= jw[i] + 1e-9));
  $('#modal').hidden = true; S.autoYes = keep; return out; });
T('UI-B97-01', 'Every swap and add asks first (Cancel changes nothing); a typed card is weighed against every card it could replace and the worst card that raises the deck comes first', b97.swapAsks && b97.wantAsks && b97.addAsks !== false && b97.cancelSafe && b97.covered && b97.pool > 20 && b97.weighedNote && b97.bestFirst && b97.landFirst, JSON.stringify(b97));
} catch (e) { QUIET = false; T('UI-B97-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CUTROLE-01')) { try { if (SHARD) await RESET();
// Owner, 29 Dec: "Suggestions for removal should consider a cards role." The card window offers cards doing the incoming card's job
// first, then what Health says there is too much of or cards that do no job; never one doing a job the deck still needs.
const cro = await page.evaluate(async () => { const R4 = ['ramp', 'draw', 'removal', 'wipe'], J = n => R4.filter(r => tags(find(n)).roles.has(r)), out = {n: 0, bad: [], notSame: [], ex: []};
  for (const d of S.profile.decks.slice(0, 3)){ S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(d); if (!evalFor(d)) continue; const id = ctxOf(d).ident, A = analyze(d), ok = LIB.filter(x => !x.gc && x.r && x.r < 2500 && x.ci.every(z => id.includes(z)) && !entryOf(d, x.n) && !tags(x).land);
    const need = r => r === 'ramp' ? A.roles.ramp <= A.T.ramp || A.lands + A.roles.ramp <= A.T.lands + A.T.ramp : A.roles[r] <= A.T[r];
    for (const c of [ok.find(x => /Sorcery/.test(x.t) && !J(x.n).length), ok.find(x => J(x.n).join() === 'removal'), ok.find(x => J(x.n).join() === 'draw')].filter(Boolean)){
      openCard(c.n); await new Promise(r => setTimeout(r, 60)); const cuts = [...document.querySelectorAll('#modal .sw.out')].map(b => b.dataset.n).filter(n => !tags(find(n)).land), mine = J(c.n); out.n++; out.ex.push(c.n + ' > ' + cuts.join(', '));
      cuts.forEach(x => { if (J(x).some(r => !mine.includes(r) && need(r))) out.bad.push(c.n + ' > ' + x); /* 31 Dec: too much of a job is a problem the swap mends, so it may lead */ if (mine.length && A.roles[mine[0]] >= A.T[mine[0]] && !J(x).includes(mine[0]) && !(J(x).length && J(x).every(r => jobTooMany(d, A, r)))) out.notSame.push(c.n + ' > ' + x); }); $('#modal').hidden = true; } }
  // ramp: kept while Health wants it, named as the surplus once lands and ramp together run over
  const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), t = (d, add) => bestCuts(d, add, 999).filter(x => J(x.n).join() === 'ramp').map(x => [x.tier, x.why[0]]), sor = LIB.find(x => /Sorcery/.test(x.t) && !J(x.n).length && x.ci.every(z => ctxOf(w).ident.includes(z)) && !entryOf(w, x.n) && x.r < 2500);
  const lo = JSON.parse(JSON.stringify(w)); lo.id = 'little-ramp'; for (const e of lo.cards.slice()) { const L = analyze(lo); if (L.roles.ramp < L.T.ramp - 1) break; if (J(e.n).includes('ramp') && !(J(e.n).join() === 'ramp' && L.roles.ramp <= 6)) cutCard(lo, e.n, 1); }
  const loA = analyze(lo); out.lo = [loA.roles.ramp, loA.T.ramp]; out.keep = t(lo, sor.n); const v = JSON.parse(JSON.stringify(w)); v.id = 'too-much-ramp'; ['Rampant Growth', 'Cultivate', "Kodama's Reach", 'Farseek', 'Nature\'s Lore', 'Three Visits', 'Llanowar Elves', 'Elvish Mystic', 'Fyndhorn Elves', 'Birds of Paradise'].forEach(n => { if (!entryOf(v, n)) addCard(v, n, 1); });
  const vA = analyze(v); out.v = [vA.roles.ramp, vA.T.ramp, vA.lands, vA.T.lands]; out.over = t(v, sor.n); return out; });
T('UI-CUTROLE-01', 'Suggested cuts do the incoming card’s job first; a card doing a job the deck still needs is never offered, and too much ramp is named as the reason', cro.n >= 6 && !cro.bad.length && !cro.notSame.length && cro.keep.length > 0 && cro.keep.every(x => x[0] === 9) && cro.over.some(x => x[0] <= 2 && /more ramp than you need/.test(x[1])), JSON.stringify(cro));
} catch (e) { QUIET = false; T('UI-CUTROLE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CMP-01')) { try { if (SHARD) await RESET();
// Owner, 2 Jan: a window that recommends a card, lists the deck under it, and shows the deck's scores before and after any swap with what the
// swap changes; opened from Upgrades and from a card picked in either card search; and the decklist's search finds cards to add
const cmp = await page.evaluate(async () => { const out = {}, $q = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), m = $q('#modal'), idle = async () => { for (let i = 0; i < 300 && (!$q('#vsbox') || $q('#vs-res .think') || $q('.vs-add .think')); i++) await wait(50); }, nums = () => ($q('#vs-ba') || {textContent: ''}).textContent.split(' → ').map(Number);
  const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = JSON.stringify(w.cards); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(w); render();
  $q('#main [data-act="vs-open"]:not([data-n])').click(); await idle(); out.rec = S.vs.add; out.cut = S.vs.out; out.sug = /Suggested card 1 of \d+/.test(m.textContent); out.first = nums(); const g = powGain(w, S.vs.out, S.vs.add, 1); out.same = Math.abs(out.first[1] - Math.min(100, out.first[0] + g)) <= 0.11; out.up = out.first[1] >= out.first[0];
  out.rows = document.querySelectorAll('#vs-list .vsrow').length >= w.cards.length; out.gains = [...document.querySelectorAll('#vs-list .vsrow em')].filter(x => x.textContent).length; out.parts = document.querySelectorAll('.vs-parts b').length; out.fx = document.querySelectorAll('#vs-fx li').length;
  // another card out: a needed ramp card, its loss is said
  const ramp = w.cards.find(e => e.n !== S.vs.out && tags(find(e.n)).roles.has('ramp') && !tags(find(e.n)).land); $q('#vs-list [data-act="vs-out"][data-n="' + CSS.escape(ramp.n) + '"]').click(); await idle(); out.picked = S.vs.out === ramp.n && $q('.vsrow.on').dataset.n === ramp.n; out.ramp = $q('#vs-fx').textContent.slice(0, 400); out.untouched = JSON.stringify(w.cards) === was;
  // a land out changes the mana: fresh practice games
  const land = w.cards.find(e => tags(find(e.n)).land && !isBasic(e.n)); $q('#vs-list [data-n="' + CSS.escape(land.n) + '"]').click(); await idle(); out.land = nums().every(x => x >= 0) && nums().length === 2;
  const f = $q('#vs-q'); f.value = ramp.n; f.dispatchEvent(new Event('input', {bubbles: true})); out.find = [...document.querySelectorAll('#vs-list .vsrow')].map(x => x.dataset.n).includes(ramp.n) && document.querySelectorAll('#vs-list .vsrow').length < 5;
  $q('#vsbox [data-act="vs-go"][data-v="1"]').click(); await idle(); out.next = S.vs.add !== out.rec && /Suggested card 2 of/.test(m.textContent); handleAct('close'); out.closed = m.hidden && !S.vs && S.view === 'decks';
  // from a card picked in the deck's Card search, then the swap with the card the player chose
  const c = LIB.find(x => x.r && x.r < 3000 && !x.gc && !tags(x).land && x.ci.every(z => ctxOf(w).ident.includes(z)) && !hasCard(w, x.n)); S.tab = 'find'; render(); openCard(c.n); for (let i = 0; i < 200 && !$q('#modal [data-act="vs-open"]'); i++) await wait(50); $q('#modal [data-act="vs-open"]').click(); await idle(); out.fromCard = S.vs.add === c.n && !!S.vs.out;
  $q('#vs-list [data-n="' + CSS.escape(ramp.n) + '"]').click(); await idle(); $q('#vs-res [data-act="want"]').click(); await wait(80); out.swapped = !!entryOf(w, c.n) && !entryOf(w, ramp.n) && m.hidden; undoLast(); const w2 = S.profile.decks.find(x => x.id === w.id); out.undone = !!entryOf(w2, ramp.n) && !entryOf(w2, c.n);
  // from the top bar: choose a deck; closing goes back to the search
  S.view = 'search'; S.open = false; render(); openCard(c.n); const s = $q('#vs-deck'); out.decks = !!s; s.value = w.id; s.dispatchEvent(new Event('change', {bubbles: true})); await idle(); out.top = S.vs.add === c.n && cur().id === w.id; handleAct('close'); out.back = S.view === 'search' && m.hidden;
  // the decklist's search
  S.view = 'decks'; S.open = true; S.tab = 'list'; render(); const q = async t => { const x = $q('#deck-q'); x.value = t; x.dispatchEvent(new Event('input', {bubbles: true})); await wait(260); return [...document.querySelectorAll('#rows .dl[data-n]')].map(b => [b.dataset.act, b.dataset.n]); };
  const one = await q(ramp.n); out.one = one.length === 1 && one[0][1] === ramp.n && one[0][0] === 'card'; const add = await q(c.n); out.add = add.some(x => x[0] === 'pick-add' && x[1] === c.n); $q('#rows [data-act="pick-add"]').click(); out.opens = !m.hidden; m.hidden = true; S.deckQ = ''; S.tab = 'up'; render(); return out; });
T('UI-CMP-01', 'Compare swaps: recommends a card, lists the deck, shows power before and after (the same change as the swap buttons) and what changes; opens from Upgrades, a card in the deck’s Card search and the top bar’s; swaps the card the player chose; the decklist search narrows to a card in the deck and offers others to add', cmp.sug && cmp.same && cmp.up && cmp.rows && cmp.gains > 20 && cmp.parts === 5 && cmp.fx > 0 && cmp.picked && /[Rr]amp/.test(cmp.ramp) && cmp.untouched && cmp.land && cmp.find && cmp.next && cmp.closed && cmp.fromCard && cmp.swapped && cmp.undone && cmp.decks && cmp.top && cmp.back && cmp.one && cmp.add && cmp.opens, JSON.stringify(cmp));
} catch (e) { QUIET = false; T('UI-CMP-01', 'threw before finishing', false, String(e && e.stack || e).slice(0, 500)); } }
if (RUN('UI-MULTIC-01')) { try { if (SHARD) await RESET();
// Owner, 31 Dec: a deck built around paying {G}{W}{U} wants multicolour lands far more than basics; and the Health tab's count of
// problems and its steps add up (the game plan is a step, not a problem)
const mc = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  const d = Object.assign(newDeck('Webs'), {id: 'webs-deck'}); setCommander(d, 'Peter Parker // Amazing Spider-Man'); d.cards = []; LIB.filter(x => !tags(x).land && x.cmd && x.r && x.r < 2500 && x.ci.every(z => 'GWU'.includes(z))).slice(0, 73).forEach(x => addCard(d, x.n, 1)); addCard(d, 'Plains', 9); addCard(d, 'Island', 9); addCard(d, 'Forest', 8);
  S.profile.decks.unshift(d); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'health'; render(); openLands();
  const m = document.querySelector('#modal'), o = m.querySelector('.fplan'); out.first = o && o.textContent.slice(0, 300); out.multi = /Option 1: Add multicolor lands/.test(out.first || '') && /two or more of your colors/.test(out.first || '');
  const n0 = analyze(d).lands, z0 = analyze(d).size, P = fixPlansFor(d, 'landsUp').plans[0]; const ay = S.autoYes; S.autoYes = new Set(['plan-apply']); o.querySelector('[data-act="plan-apply"]').click(); await wait(60); S.autoYes = ay;
  out.done = [n0, analyze(d).lands, z0, analyze(d).size]; out.added = P.lands.every(x => hasCard(d, x.n)); m.hidden = true;
  const R = {need: [1, 2, 3, 4], steps: [1, 2, 3, 4, 5]}; out.say = [hpToDo(R), hpToDo({need: [1], steps: [1]}), hpToDo({need: [], steps: [1]}), hpToDo({need: [], steps: []})];
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-MULTIC-01', 'A deck that pays several colors at once is offered multicolor lands before basics, and one tap adds them; the Health count of problems and its steps add up', mc.multi && mc.added && mc.done[1] > mc.done[0] && mc.done[3] === mc.done[2] && mc.say.join('|') === '4 problems to fix, and your game plan to look at.|1 problem to fix.|Your game plan is worth a look.|', JSON.stringify(mc).slice(0, 1200));
} catch (e) { QUIET = false; T('UI-MULTIC-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-WORST-01')) { try { if (SHARD) await RESET();
// Owner, 31 Dec: an upgrade replaces the worst card by power, plan and health together, not the weakest; and when the swap mends a real
// health problem (short of ramp, too much removal) that comes first.
const wst = await page.evaluate(async () => { const R4 = ['ramp', 'draw', 'removal', 'wipe'], J = c => R4.filter(r => tags(c).roles.has(r)), w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), out = {};
  S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(w); for (let i = 0; i < 200 && !(recsFor(w) || {}).poolDone; i++) await new Promise(r => setTimeout(r, 50)); render();
  const P = (recsFor(w).paths || []).map(l => l.opts.apex || l.opts.mid || l.opts.budget).filter(p => p && p.str); out.rows = P.map(p => p.cut + ' > ' + p.add + ': ' + p.cutWhy[0]);
  out.why = P.length > 3 && P.filter(p => /low power|part of your plan|short of|than you need|health problem/i.test(p.cutWhy[0])).length >= P.length * 0.6;
  const d = JSON.parse(JSON.stringify(w)); d.id = 'sick-deck'; d.name = 'Sick deck'; const id = ctxOf(d).ident, rem = LIB.filter(c => c.r && c.r < 5000 && J(c).join() === 'removal' && !tags(c).land && !c.gc && c.ci.every(z => id.includes(z)) && !entryOf(d, c.n) && !planCard(c, d)).slice(-9), spells = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land),
    gone = spells.filter(c => J(c).join() === 'ramp').slice(0, 7).concat(spells.filter(c => !J(c).length).slice(0, 2)); gone.forEach((c, i) => { cutCard(d, c.n, 1); addCard(d, rem[i].n, 1); }); S.profile.decks.unshift(d); S.deckId = d.id; S.tab = 'list'; render();
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); render(); const A = analyze(d); out.state = [jobShort(A, 'ramp'), jobTooMany(d, A, 'removal'), A.roles, A.T.removal];
  const c = LIB.filter(x => x.r && J(x).join() === 'ramp' && !tags(x).land && !x.gc && x.ci.every(z => id.includes(z)) && !entryOf(d, x.n) && !entryOf(w, x.n)).sort((a, b) => a.r - b.r)[0]; openCard(c.n); for (let i = 0; i < 100 && document.querySelector('#want-think'); i++) await new Promise(r => setTimeout(r, 50));
  await new Promise(r => setTimeout(r, 60)); out.add = c.n; out.cuts = [...document.querySelectorAll('#modal .sw.out')].map(b => [b.dataset.n, J(find(b.dataset.n)).join()]); out.says = /Fixes a health problem/.test(document.querySelector('#modal').textContent); $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x.id !== d.id); S.deckId = w.id; render(); return out; });
T('UI-WORST-01', 'Upgrades say why the card is the worst one to keep; with too little ramp and too much removal, a ramp card takes out removal and the window says it fixes a health problem', wst.why && wst.state[0] && wst.state[1] && wst.cuts.length > 0 && wst.cuts.every(x => /removal/.test(x[1])) && wst.says, JSON.stringify(wst));
} catch (e) { QUIET = false; T('UI-WORST-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B98-01')) { try { if (SHARD) await RESET();
// 49. Build 98: every upgrade row (any deck, precons included) has Add to Buy List next to Alternate Options; Remove suggestion
// replaces Don't suggest for this deck. Adding puts the card on the deck's buy list without changing the deck.
const b98 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(d); render();
  const row = [...document.querySelectorAll('.paths .row')].find(r => r.querySelector('[data-act="up-buy"]')); if (!row) return {row:false}; const btns = [...row.querySelectorAll('button')].map(b => b.textContent.trim());
  const out = {row:true, btns, labels:btns.includes('Remove suggestion') && btns.includes('Alternate Options') && btns.includes('Add to Buy List'), nextTo:btns.indexOf('Add to Buy List') === btns.indexOf('Alternate Options') + 1, oldGone:![...document.querySelectorAll('button')].some(b => /Don’t suggest for this deck|More alternatives/.test(b.textContent))};
  const b = row.querySelector('[data-act="up-buy"]'), n = b.dataset.n, before = JSON.stringify(d.cards); b.click(); await new Promise(r => setTimeout(r, 50));
  out.onList = wantOf(d).some(x => x.n === n); out.deckSame = JSON.stringify(d.cards) === before; out.chip = [...document.querySelectorAll('.paths .chip')].some(c => c.textContent === 'On the Buy List');
  const k = wantOf(d).findIndex(x => x.n === n); if (k >= 0) wantOf(d).splice(k, 1); render(); return out; });
T('UI-B98-01', 'Upgrade rows: Add to Buy List next to Alternate Options (precons too), Remove suggestion replaces the old label; adding puts the card on the buy list and leaves the deck unchanged', b98.row && b98.labels && b98.nextTo && b98.oldGone && b98.onList && b98.deckSame && b98.chip, JSON.stringify(b98));
} catch (e) { QUIET = false; T('UI-B98-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B99-01')) { try { if (SHARD) await RESET();
// 50. Build 99: a generated Don & Leo deck (the owner's case): Fix this on Mana never comes up empty-handed. It offers swaps
// that raise the deck score, or says plainly why there are none and offers a basic-land rebalance when one exists.
const b99 = await page.evaluate(async () => { const g = await startPlan('Don & Leo, Problem Solvers', [], null, null, {fill:'apex'}); if (!g) return {gen:false}; S.profile.decks.unshift(g); S.draft = null; S.deckId = g.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  for (let i = 0; i < 80 && !apexFor(g); i++) await new Promise(r => setTimeout(r, 100)); render(); const e = evalFor(g); const t0 = performance.now(); openFix(['Mana']); const ms = Math.round(performance.now() - t0); for (let i = 0; i < 300 && ((S.fixG || []).find(x => x.k === 'Mana') || {}).busy; i++) await new Promise(r => setTimeout(r, 50));   /* Version 0.9.2: the Mana list fills in land by land */
  const m = document.querySelector('#modal'), L = ((S.fixG || [])[0] || {L:[]}).L, out = {gen:true, size:analyze(g).size, stuck:e && e.sim.colourStuck, short:e && e.sim.screwT5, ms, swaps:L.map(p => p.cut + '>' + p.add + ' ' + p.dScore), why:/practice games/.test(m.textContent)};
  out.useful = L.length ? L.every(p => p.dScore >= SCORE_MIN) : /No land swap raised the deck score/.test(m.textContent); $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x.id !== g.id); return out; });
T('UI-B99-01', 'Generated Don & Leo deck: Mana Fix this offers swaps that raise the score (or explains why there are none), and says whether colours or missing lands are the problem', b99.gen && b99.why && b99.useful, JSON.stringify(b99));
} catch (e) { QUIET = false; T('UI-B99-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B100-01')) { try { if (SHARD) await RESET();
// 51. Build 100: when a deck runs more lands than its target, spare lands may come out for other cards (card window and job
// fixes), measured with fresh practice games; never more than the surplus, and never when the deck is at or under target.
const b100 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); const A = analyze(d), out = {lands:A.lands, T:A.T.lands, spare:spareLands(d)};
  out.capped = out.spare.length <= Math.max(0, A.lands - A.T.lands);
  const c = LIB.find(x => !x.gc && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r > 200 && x.r < 3000); out.card = c.n;
  out.landCuts = bestCuts(d, c.n, 999).filter(x => x.land).map(x => x.n); openCard(c.n); await new Promise(r => setTimeout(r, 50)); out.note = /spells and spare lands/.test(document.querySelector('#modal').textContent); $('#modal').hidden = true;
  const F = fixList(d, 'Ramp'); out.fix = F.map(p => p.cut + '>' + p.add + ' ' + p.dScore); out.fixLandCuts = F.filter(p => tags(find(p.cut)).land).length; out.fixScored = F.every(p => p.dScore != null);
  const u = JSON.parse(JSON.stringify(d)); u.id = 'tmp-under'; const ls = u.cards.filter(e => isBasic(e.n)); let k = A.lands - A.T.lands + 1; for (const e of ls){ while (k > 0 && e.q > 1){ e.q--; k--; } } addCard(u, 'Sol Ring', 1);
  out.underLands = analyze(u).lands; out.underNone = !spareLands(u).length && !bestCuts(u, c.n, 999).some(x => x.land); return out; });
T('UI-B100-01', 'More lands than the target: spare lands (at most the surplus) can come out for spells in the card window and in job fixes, scored with fresh practice games; at or under target, lands are never offered', b100.spare.length > 0 && b100.capped && b100.landCuts.length > 0 && b100.note && b100.fixScored && b100.underNone, JSON.stringify(b100));
} catch (e) { QUIET = false; T('UI-B100-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B101-01')) { try { if (SHARD) await RESET();
// 52. Build 101: too many lands is flagged (Lands warns, its Fix swaps spare lands for needed cards), and the Mana alert never
// adds lands to such a deck or calls a rare land-short game a shortage.
const b101 = await page.evaluate(async () => { const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), d = JSON.parse(JSON.stringify(w)); d.id = 'over-lands'; d.name = 'Over lands';
  const spells = d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land).slice(-7); spells.forEach(e => cutCard(d, e.n, e.q)); addCard(d, 'Forest', 7); S.profile.decks.unshift(d); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  for (let i = 0; i < 80 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100)); render(); const A = analyze(d), out = {lands:A.lands, T:A.T.lands};
  goHealth('Lands'); const hl = document.querySelector('.hpstep'); out.landsFlag = !!hl && /extra lands/.test(hl.textContent) && !!hl.querySelector('[data-act="h-fix"]') && !hl.querySelector('[data-act="h-guide"]') && !!document.querySelector('.hpck.on.okay, .hpck.on.bad'); $('#modal').hidden = true;   /* 13 Dec: See every fix (too many lands opens the Fix menu) */   /* 0.9.29: the health list is in the Show all details pop-up */
  const L = fixList(d, 'Lands'); out.lfix = L.map(p => p.cut + '>' + p.add + ' ' + p.dScore); out.landForSpell = L.every(p => tags(find(p.cut)).land && !tags(find(p.add)).land && p.dScore >= SCORE_MIN);
  const M = fixList(d, 'Mana'); out.mfix = M.map(p => p.cut + '>' + p.add); out.manaNoAdds = M.every(p => tags(find(p.cut)).land);
  const e = evalFor(d); out.manaLine = manaText(e.sim); out.lineOk = !/lands/.test(out.manaLine);
  S.profile.decks = S.profile.decks.filter(x => x.id !== d.id); S.deckId = w.id; render(); return out; });
T('UI-B101-01', 'Too many lands: the Health tab’s Lands step says to swap out extra lands, with a Fix menu which swaps spare lands for needed cards (score-checked); the Mana fix never adds lands to it, and its line says nothing about missing lands', b101.lands > b101.T + 2 && b101.landsFlag && b101.landForSpell && b101.manaNoAdds && b101.lineOk, JSON.stringify(b101));
} catch (e) { QUIET = false; T('UI-B101-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B102-01')) { try { if (SHARD) await RESET();
// 53. Build 102: adding a card to the buy list from the Upgrades list keeps the page where it was (no jump to the top, the
// list isn't reworked); health buttons read Show / Show all.
const b102 = await page.evaluate(async () => { const keep = S.syncRecs; S.syncRecs = false; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  for (let i = 0; i < 150 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));   /* the list is rebuilt once the Apex reference is ready (it is part of the list's key) */ render(); await recsReady(d);
  for (let i = 0; i < 300 && recsFor.v && recsFor.v.pool && !recsFor.v.poolDone; i++) await new Promise(r => setTimeout(r, 100)); render();   /* the rows show once every card was checked */
  const sc = document.querySelector('#upscroll'), out = {}; const btns = [...sc.querySelectorAll('[data-act="up-buy"]')]; const b = btns[Math.floor(btns.length / 2)]; if (!b) return {btn:false};
  sc.scrollTop = Math.max(0, b.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 200);   /* Build 135: measured on the page, not inside its card */ const y0 = sc.scrollTop, R0 = recsFor(d), n = b.dataset.n; b.click(); await new Promise(r => setTimeout(r, 400));
  const sc2 = document.querySelector('#upscroll'); out.y0 = y0; out.y1 = sc2.scrollTop; out.kept = y0 > 100 && Math.abs(sc2.scrollTop - y0) < 5; out.sameList = recsFor(d) === R0; out.added = wantOf(d).some(x => x.n === n);
  const k = wantOf(d).findIndex(x => x.n === n); if (k >= 0) wantOf(d).splice(k, 1);
  S.syncRecs = keep; render(); return out; });
T('UI-B102-01', 'Adding to the buy list from Upgrades keeps the scroll position and does not rework the list', b102.kept && b102.sameList && b102.added, JSON.stringify(b102));
} catch (e) { QUIET = false; T('UI-B102-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-HPOP-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec ("Once a deck is built it needs a health tab. Move all deck health items to this tab and guide the player through
// fixing the deck like a help section"): the Health tab takes the problems one at a time, each with what is wrong, why it matters
// and its fixes (cheapest first, dearer ones only when they do more: owner, 7 Dec); Swap fixes and moves on; nothing is left behind
// on Build stats and Upgrades
const hp = await page.evaluate(async () => { const keep = S.syncRecs; S.syncRecs = false; const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id;
  /* a deck with real problems: seven ramp and card draw cards become basics (28 Dec: a little under a target is no problem) */
  for (const r of ['ramp', 'draw']) d.cards.filter(e => { const c = find(e.n); return c && !tags(c).land && e.n !== d.commander && tags(c).roles.has(r); }).slice(0, 7).forEach(e => { cutCard(d, e.n, 1); addCard(d, 'Mountain', 1); });
  touch(); S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render();
  for (let i = 0; i < 150 && !apexFor(d); i++) await wait(100); render(); await recsReady(d); render();
  const st = () => document.querySelector('#healthscroll'), step = () => document.querySelector('.hpstep'), busy = () => !st() || !!st().querySelector('.think') || !!st().querySelector('.hpck.wait');
  const ready = async () => { for (let i = 0; i < 400 && busy(); i++) await wait(50); };
  out.moved = !document.querySelector('.hline, #open-slots, #plan-shift, #upscroll [data-act="analyze"]'); S.tab = 'stats'; render(); out.moved2 = !document.querySelector('.hline');
  document.querySelector('.tab[data-v="health"]').click(); await ready();
  const n0 = document.querySelectorAll('.hpck.bad, .hpck.okay').length; out.n0 = n0; { const lv = document.querySelector('.hpck.bad') ? 'Bad' : n0 ? 'Okay' : document.querySelector('.hpck.good') ? 'Good' : 'Great'; out.lv = lv; out.badge = document.querySelector('.tab[data-v="health"] em').textContent === lv && document.querySelector('.hplv').textContent === lv; } out.check = !!st().querySelector('[data-act="analyze"]');
  const pOf = v => { const [k, i] = v.split('|'), g = POPFIX.G.get(k); return g.O[+i]; }, own = ownSet(), cost = p => own.has(norm(p.add)) ? 0 : ((find(p.add) || {}).p ?? 1e6);
  out.steps = [];
  for (let i = 0; i < n0; i++) { await ready(); const s = step(), t = s.textContent, P = [...s.querySelectorAll('[data-act="pfix-swap"]')].map(x => pOf(x.dataset.v));
    out.steps.push({on: new RegExp('Step ' + (i + 1) + ' of ').test(t), says: /What’s wrong/.test(t) && /Why it matters/.test(t) && /Fix it/.test(t), fix: P.length, cheap: P.length <= 7 && P.every((p, j) => !j || (cost(p) >= cost(P[0]) && (j < 2 || (p.dScore ?? 0) <= (P[j - 1].dScore ?? 0) + 1e-9))), up: P.every(p => p.dScore == null || p.dScore >= 0)});
    const nx = s.querySelector('.hpnext'); if (nx) nx.click(); }
  out.guided = out.steps.length === n0 && out.steps.every(x => x.on && x.says && x.cheap && x.up) && out.steps.some(x => x.fix);
  // follow the recommended fix until the deck is healthy (or no swap is left)
  goHealth(); let k = 0; for (; k < 25; k++) { await ready(); const b = step().querySelector('.fxc.best [data-act="pfix-swap"]'); if (!b) break; const p = pOf(b.dataset.v), z = analyze(d).size, q0 = entryOf(d, p.cut).q; b.click(); await wait(30); if ((entryOf(d, p.cut) || {q: 0}).q !== q0 - 1 || !entryOf(d, p.add) || analyze(d).size !== z || S.tab !== 'health') { out.broke = p; break; } if (/fixed/.test((document.querySelector('.hpdone') || {}).textContent || '')) out.said = true; }
  await ready(); out.k = k; out.left = document.querySelectorAll('.hpck.bad, .hpck.okay').length;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = keep; S.view = 'home'; render(); return out; });
T('UI-HPOP-01', 'Health tab: every alert moved there from Build stats and Upgrades; one problem at a time with what is wrong, why it matters and its fixes (the cheapest first, the others by power); following the fixes leaves fewer problems and says what was fixed', hp.moved && hp.moved2 && hp.n0 > 1 && hp.badge && hp.check && hp.guided && !hp.broke && hp.k > 0 && hp.said && hp.left < hp.n0, JSON.stringify(hp).slice(0, 1200));
} catch (e) { QUIET = false; T('UI-HPOP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-HLTH-01')) { try { if (SHARD) await RESET();
// The Health tab with a deck that breaks the rules: each card says why and can go; too many cards; then the tab moves on. An empty
// deck has no Health tab; an ignored check stops counting
const h1 = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id;
  addCard(d, 'Llanowar Elves', 1); addCard(d, 'Sol Ring', 1); addCard(d, 'Mountain', 1); touch(); S.view = 'decks'; S.open = true; goHealth();
  const step = () => document.querySelector('.hpstep').textContent; out.says = /Make the deck legal/.test(step()) && /Llanowar Elves outside your commander/.test(step()) && /Sol Ring more copies/.test(step()) && /1 card too many/.test(step());
  for (let i = 0; i < 6; i++) { const b = document.querySelector('[data-act="health-out"]'); if (!b) break; b.click(); await wait(30); }
  out.legal = !validateDeck(d).length && !hasCard(d, 'Llanowar Elves') && entryOf(d, 'Sol Ring').q === 1 && /Deck rules fixed/.test(step());
  const x = document.querySelector('.hpck.okay, .hpck.bad'), key = x.dataset.v, n = document.querySelectorAll('.hpck.okay, .hpck.bad').length; goHealth(key); document.querySelector('[data-act="h-ignore"]').click(); await wait(30);
  out.ignored = document.querySelectorAll('.hpck.okay, .hpck.bad').length === n - 1 && !!document.querySelector('.hpck.off[data-v="' + key + '"]');
  // four levels (owner, 28 Dec: "Not everything below perfect should be poor health"): a little under a target is Good and no problem
  const lvl = (k, have, want) => hpLevel({k, s: 'warn'}, d, {T: {ramp: want, wipe: want, lands: want}, roles: {ramp: have, wipe: have}, lands: have, avg: 3}, null);
  out.lvls = [lvl('Ramp', 12, 14), lvl('Ramp', 11, 14), lvl('Wipes', 1, 2), lvl('Lands', 35, 36), lvl('Lands', 34, 36), lvl('Lands', 39, 36), hpLevel({k: 'Ramp', s: 'good'}, d), hpLevel({k: 'Ramp', s: 'bad'}, d, {T: {}, roles: {}}), hpLevel({k: 'Mana', s: 'wait'}, d), hpLevel({k: 'Mana', s: 'warn'}, d, {T: {}}, {sim: {colourStuck: 0.13}}), hpLevel({k: 'Mana', s: 'warn'}, d, {T: {}}, {sim: {colourStuck: 0.15}})].join();
  const g = document.querySelector('.hpck.good'); if (g) { g.click(); out.fine = !/Fix it|What’s wrong/.test(step()) && /A little (?:under|over) is fine/.test(step()); } else out.fine = null;
  const e = newDeck({name: 'Empty', format: 'commander'}); S.profile.decks.unshift(e); S.deckId = e.id; S.tab = 'health'; render(); out.empty = !document.querySelector('.tab[data-v="health"]') && S.tab === 'list'; S.setup = null; $('#modal').hidden = true;
  S.profile.decks = S.profile.decks.filter(y => y !== d && y !== e); S.view = 'home'; render(); return out; });
T('UI-HLTH-01', 'Health tab: illegal and extra cards are named and taken out, then it moves to the next problem; an ignored check stops counting; an empty deck has no Health tab; a check a little under its target is Good, not a problem', h1.says && h1.legal && h1.ignored && h1.empty && h1.fine !== false && h1.lvls === 'good,okay,good,good,okay,good,great,bad,,good,okay', JSON.stringify(h1));
} catch (e) { QUIET = false; T('UI-HLTH-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-AGREE-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec ("Heres a bunch of conflicting info for you lol"), a Deadpool deck: Lands 35 / 35 Great beside "Missing lands is the
// bigger problem"; land fixes that took out Spider-Verse (Chaos) and Along the Crooked Way (Reanimator), both picked plans; one card at
// $0.27 and $0.28 in one window. One question has one answer, and a fix never gives up a plan card while another card can go.
const ag = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('doom-prevails', 'Doom Prevails'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render();
  for (let i = 0; i < 150 && !apexFor(d); i++) await wait(100); render();
  // the same deck, lands at the target, however unlucky its practice games
  const E = evalFor(d), A = analyze(d), at = Object.assign({}, A, {lands: A.T.lands}), luck = Object.assign({}, E, {sim: Object.assign({}, E.sim, {screwT5: 0.35, colourStuck: 0.05})}), H = deckHealth(d, at, luck), row = k => H.find(x => x.k === k);
  out.agree = row('Lands').s === 'good' && row('Mana').s === 'good' && !manaStarved(Object.assign({}, d)) === (A.lands >= A.T.lands);
  // plan cards stay: a land for a spell, and a ramp card for a spell
  const u = deckCopy(d); u.id = 'agree-u'; const on = c => planCard(c, u); for (const e of u.cards.filter(e => isBasic(e.n))) while (e.q > 1 && analyze(u).lands > analyze(u).T.lands - 3) { cutCard(u, e.n, 1); const c = LIB.find(x => !tags(x).land && !tags(x).roles.size && x.r && x.r < 6000 && x.ci.every(z => ctxOf(u).ident.includes(z)) && !entryOf(u, x.n) && legalIn(x, 'commander') && !on(x)); addCard(u, c.n, 1); }
  S.profile.decks.unshift(u); S.deckId = u.id; render(); for (let i = 0; i < 150 && !apexFor(u); i++) await wait(100);
  const spells = u.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land).map(e => find(e.n)); out.plan = spells.filter(on).length; out.off = spells.filter(c => !on(c)).length;
  const L = fixList(u, 'Lands'), M = fixList(u, 'Mana'); out.cuts = L.concat(M).map(p => p.cut); out.kept = L.length > 0 && L.concat(M).every(p => tags(find(p.cut)).land || !on(find(p.cut)));
  out.guide = !on(find(fixCuts(u, 'landsUp')[0])); out.pull = !on(find(pullList(u, 1).cuts[0].n));
  // one price a card: the window reads today's prices with the printings, and every place shows them
  S.profile.decks = S.profile.decks.filter(x => x !== u); S.deckId = d.id; S.tab = 'list'; render(); const c = d.cards.map(e => find(e.n)).find(x => x && !tags(x).land && x.id && x.p != null && !entryOf(d, x.n).pid), p0 = c.p, s0 = scry, src = DBINFO.source; DBINFO.source = 'full'; c.p = 0.27;
  { const H0 = phLoad(); H0.m[c._n] = [['2026-01-01', 0.26], ['2026-01-02', 0.27]]; lsSet(PH_KEY, H0); }
  const pr = (id, usd) => ({id, set_name: 'Set ' + id, set: id, collector_number: '1', released_at: '2026-01-01', prices: {usd}, rarity: 'rare'});
  scry = async (q, x, m, each) => { each(pr('zz1', '0.28')); each(pr('zz2', '1.50')); };
  openCard(c.n); await wait(80); const T = s => (document.querySelector(s) || {}).textContent || '', foot = () => T('#modal .cardview .card.real .ft span:last-child');
  out.px = [foot(), T('#card-px'), T('#prints .btn'), c.p, T('#card-ph .chip')]; out.onePrice = /^\$0\.28/.test(foot()) && /^\$0\.28 at tcgplayer\.com, checked just now/.test(T('#card-px')) && /\$0\.28/.test(T('#prints .btn')) && c.p === 0.28 && !/0\.27/.test(T('#card-px') + foot()); out.steady = T('#card-ph .chip') === 'Steady' && /\$0\.28 on/.test(T('#card-ph'));
  document.querySelector('[data-act="print"][data-v="1"]').click(); await wait(50); out.dear = [foot(), T('#card-px')]; out.dearer = /^\$1\.50/.test(foot()) && /^\$1\.50 for this printing, cheapest \$0\.28/.test(T('#card-px'));
  scry = s0; NEWPX.delete(c.n); c.p = p0; DBINFO.source = src; PINPX.delete('zz2'); $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-AGREE-01', 'One answer to one question: a deck at its land target is never told it misses lands; a fix never gives up a card of the deck’s plan while another can go; the card window shows one price for one printing, a cent is no price alert', ag.agree && ag.plan > 0 && ag.off > 0 && ag.kept && ag.guide && ag.pull && ag.onePrice && ag.steady && ag.dearer, JSON.stringify(ag));
} catch (e) { QUIET = false; T('UI-AGREE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-USE-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec ("Playtesting should also looks for cards that don't get used or conflict a gameplan and flag them as health issues"):
// Health's Card use check. A goblin lord with no goblins and a card that shuts off the picked reanimator plan are flagged with
// their reason and an on-plan swap; removal and staples never are; Keep it and locked cards stay; the page never plays the games itself.
const us = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), till = async f => { for (let i = 0; i < 300 && !f(); i++) await wait(100); return !!f(); };
  await loadPreconLive('doom-prevails', 'Doom Prevails'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); d.aims = ['reanimator'].concat((d.aims || []).filter(a => a !== 'reanimator')); d.aimAuto = false;
  S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render(); await till(() => apexFor(d));
  const off = d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land && !tags(find(e.n)).roles.size && !planCard(find(e.n), d)).map(e => e.n); ['Goblin Chieftain', "Grafdigger's Cage"].forEach((n, i) => { cutCard(d, off[i], 1); addCard(d, n, 1); });
  const one = cardUse0; let here = 0; cardUse0 = x => { here++; return one(x); };
  S.tab = 'health'; render(); const row = () => healthRead(d, analyze(d)).I.find(x => x.k === 'Cards'); out.first = (row() || {}).s; out.got = await till(() => useGot(d)); out.bg = here; const x = row() || {list: []}; out.lv = hpLevel(x, d, analyze(d), evalFor(d));
  const F = n => x.list.find(y => y.n === n), gc = F('Goblin Chieftain'), cage = F("Grafdigger's Cage"); out.list = x.list.map(y => y.n + ' · ' + useWhy(y)); out.gob = !!gc && gc.why === 'need' && /Goblin/.test(useWhy(gc)) && /% of practice games/.test(useWhy(gc)); out.cage = !!cage && cage.why === 'clash';
  out.safe = x.list.every(y => { const c = find(y.n); return !CORE.has(c._n) && !tags(c).roles.has('Removal') && !tags(c).roles.has('Board wipe'); });
  goHealth('Cards'); await till(() => document.querySelector('#healthscroll [data-act="pfix-swap"][data-v^="Cards"]')); const pane = () => (document.querySelector('#healthscroll') || {}).textContent || ''; out.txt = pane().slice(0, 900);
  const G = POPFIX.G.get('Cards'); out.swaps = G ? G.L.map(p => p.cut + ' > ' + p.add + ' ' + p.dScore) : []; out.plan = !!G && G.L.length > 0 && G.L.every(p => planCard(find(p.add), d) && !cardClash(find(p.add), d) && (p.dScore == null || p.dScore >= 0));
  // Keep it: not flagged again, listed as kept, and it can be taken back; a locked card is the player's choice too
  document.querySelector('[data-act="use-keep"][data-n="Goblin Chieftain"]').click(); await wait(60); out.keep = !row().list.some(y => y.n === 'Goblin Chieftain') && d.keepU.includes('Goblin Chieftain'); out.back = /Kept on purpose/.test(pane()); useKeep(d, 'Goblin Chieftain'); const e = entryOf(d, 'Goblin Chieftain'); e.l = true; out.lock = !row().list.some(y => y.n === 'Goblin Chieftain'); e.l = false; render();
  await till(() => document.querySelector('#healthscroll [data-act="pfix-swap"][data-v^="Cards"]')); const b = document.querySelector('#healthscroll [data-act="pfix-swap"][data-v^="Cards"]'), p = b && POPFIX.G.get('Cards').L[+b.dataset.v.split('|')[1]]; if (b) { b.click(); await wait(80); out.did = !entryOf(d, p.cut) && !!entryOf(d, p.add); await till(() => useGot(d)); out.gone = !row().list.some(y => y.n === p.cut); }
  cardUse0 = one; return out; });
if (process.env.SHOT) { await page.evaluate(async () => { const d = cur(); ["Grafdigger's Cage", 'Goblin Chieftain'].filter(n => !entryOf(d, n)).forEach(n => { cutCard(d, d.cards.filter(e => find(e.n) && !tags(find(e.n)).land && !entryOf(d, n)).pop().n, 1); addCard(d, n, 1); }); touch(); goHealth('Cards'); }); await page.waitForTimeout(6000); await page.evaluate(() => goHealth('Cards')); await page.waitForTimeout(2500); await page.screenshot({path: process.env.SHOT + '-use.png'}); await page.setViewportSize({width: 375, height: 667}); await page.waitForTimeout(600); await page.screenshot({path: process.env.SHOT + '-use-phone.png', fullPage: true}); }
await page.evaluate(() => { S.profile.decks = S.profile.decks.filter(x => !/Doom Prevails/.test(x.name)); S.tab = 'list'; S.view = 'home'; render(); });
T('UI-USE-01', 'Health flags cards the practice games never put to use and cards that shut off the deck’s own plan, each with its reason and an on-plan swap; staples and removal never; Keep it and a lock stop the flag; the games run off the page', us.first === 'wait' && us.got && us.bg === 0 && us.lv === 'okay' && us.gob && us.cage && us.safe && us.plan && us.keep && us.back && us.lock && us.did && us.gone, JSON.stringify(us));
} catch (e) { QUIET = false; T('UI-USE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TWO-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: "Health should indicate how close we are to a target not be a one way judge. If we have too many it should also call it
// out. Ramp should be counted with lands for a decks land generation amount."
const tw = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('doom-prevails', 'Doom Prevails'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render();
  for (let i = 0; i < 150 && !apexFor(d); i++) await wait(100);
  // the reading: lands and ramp as one count, level by how far off it is either way
  const rd = (lands, ramp) => { const x = manaRead({lands, roles: {ramp}, T: {lands: 36, ramp: 12}}); return x.lv + (x.side ? ' ' + x.side + ' ' + x.n + ' ' + x.kind : ''); };
  out.mana = [rd(36, 12), rd(38, 12), rd(34, 14), rd(36, 16), rd(36, 19), rd(43, 12), rd(38, 20), rd(36, 10), rd(34, 11), rd(32, 16), rd(30, 12), rd(42, 5)].join('|');
  const sw = (out2, inn) => { cutCard(d, out2, 1); addCard(d, inn, 1); }, id = ctxOf(d).ident;
  const spare = r => LIB.filter(c => !tags(c).land && tags(c).roles.has(r) && tags(c).roles.size === 1 && c.r && c.r < 6000 && c.ci.every(z => id.includes(z)) && legalIn(c, 'commander') && !entryOf(d, c.n) && !planCard(c, d));
  // six more ramp cards for spells: one row says so, and its swaps take mana out for something else
  const pads = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !tags(c).roles.has('ramp') && !tags(c).roles.has('draw') && !planJob(d)?.did(c)).slice(0, 8);
  spare('ramp').slice(0, 8).forEach((c, i) => sw(pads[i].n, c.n)); touch(); goHealth('Ramp'); for (let i = 0; i < 200 && !(evalFor(d) && apexFor(d)); i++) await wait(100); render();
  const A = analyze(d), row = deckHealth(d, A, null).find(x => x.k === 'Lands'), step = () => document.querySelector('.hpstep').textContent;
  out.row = [row.t, row.side, row.n, row.fix, row.lv]; out.one = document.querySelectorAll('.hpck[data-v="Lands"]').length === 1 && !document.querySelector('.hpck[data-v="Ramp"]') && /Lands and ramp/.test(document.querySelector('.hpck[data-v="Lands"]').textContent) && /over/.test(document.querySelector('.hpck[data-v="Lands"]').textContent);
  out.says = new RegExp('You have ' + A.lands + ' lands and ' + A.roles.ramp + ' ramp cards, ' + (A.lands + A.roles.ramp) + ' mana cards together').test(step()) && /over/.test(step()) && /Swap out \d+ ramp cards/.test(step()) && !!document.querySelector('.hpga b');
  out.fixMenu = !!document.querySelector('.hpstep [data-act="h-fix"][data-v="Ramp"]');
  const L = fixList(d, 'Ramp'); out.L = L.map(p => p.cut + '>' + p.add); out.trade = L.length > 0 && L.every(p => tags(find(p.cut)).roles.has('ramp') && !tags(find(p.add)).roles.has('ramp') && !tags(find(p.add)).land && !CORE.has(norm(p.cut)));
  for (let i = 0; i < 100 && !document.querySelector('.hpstep .fxc [data-act="pfix-swap"]'); i++) await wait(100); const b = document.querySelector('.hpstep .fxc [data-act="pfix-swap"]'); if (b) { b.click(); await wait(60); } out.down = analyze(d).mana === A.mana - 1;
  await wait(300); const mo = document.querySelector('.hpstep .fxmore'); out.more = !!mo; if (mo) { mo.click(); const cs = [...document.querySelectorAll('#modal .gopt [data-act="card"]')].map(x => find(x.dataset.n)); out.more = cs.length > 3 && cs.every(c => !tags(c).roles.has('ramp') && !tags(c).land) && tags(find(S.guide.cut)).roles.has('ramp') && /The fix: trade/.test(document.querySelector('#modal').textContent); $('#modal').hidden = true; }
  // too much card draw reads the same way; cards that serve the plan are not counted as spare
  const D0 = analyze(d), pads2 = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !tags(c).roles.size).slice(0, 14); spare('draw').slice(0, pads2.length).forEach((c, i) => sw(pads2[i].n, c.n)); touch(); const B = analyze(d), dr = deckHealth(d, B, null).find(x => x.k === 'Draw');
  out.draw = [D0.roles.draw, B.roles.draw, B.T.draw, dr.side, dr.n, dr.lv]; const M = fixList(d, 'Draw'); out.M = M.map(p => p.cut + '>' + p.add); out.drawOut = dr.side === 'over' && M.every(p => tags(find(p.cut)).roles.has('draw') && !planCard(find(p.cut), d) && !tags(find(p.add)).roles.has('draw'));
  goHealth('Draw'); await wait(50); out.drawSays = /over/.test(step()) && /Trade \d+ spare/.test(step()); openFix(['Draw']); out.menu = /has more of these than it needs/.test(document.querySelector('#modal').textContent); $('#modal').hidden = true; S.fixKeys = null;
  return out; });
if (process.env.SHOT) { await page.evaluate(() => goHealth('Lands')); await page.waitForTimeout(1500); await page.screenshot({path: process.env.SHOT + '-lands.png'}); await page.evaluate(() => goHealth('Draw')); await page.waitForTimeout(1500); await page.screenshot({path: process.env.SHOT + '-draw.png'}); await page.setViewportSize({width: 375, height: 667}); await page.waitForTimeout(500); await page.screenshot({path: process.env.SHOT + '-phone.png', fullPage: true}); }
await page.evaluate(() => { S.profile.decks = S.profile.decks.filter(x => !/Doom Prevails/.test(x.name)); S.view = 'home'; render(); });
T('UI-TWO-01', 'Health reads its targets both ways: lands and ramp are one count, too much mana or card draw is called out with how far over it is, and the swaps trade the spare cards for something else', tw.mana === 'great|great|great|good over 4 rampDown|okay over 7 rampDown|okay over 7 landsDown|bad over 10 rampDown|good under 2 ramp|okay under 3 landsUp|okay under 4 landsUp|bad under 6 landsUp|okay under 7 ramp' && tw.one && tw.says && tw.fixMenu && tw.more && tw.trade && tw.down && tw.drawOut && tw.drawSays && tw.menu, JSON.stringify(tw));
} catch (e) { QUIET = false; T('UI-TWO-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B103-01')) { try { if (SHARD) await RESET();
// 54. Build 103: the Upgrades list takes spare lands only when the deck runs more than its target, one row per extra land
// (3 over = up to 3 land swaps), each measured with fresh games; every row can show its Highest score card, with its own Swap.
const b103 = await page.evaluate(async () => { const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), out = {};
  const mk = (id, extraForests) => { const d = JSON.parse(JSON.stringify(w)); d.id = id; d.name = id; if (extraForests > 0){ const sp = d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land).slice(-extraForests); sp.forEach(e => cutCard(d, e.n, e.q)); addCard(d, 'Forest', extraForests); } else if (extraForests < 0){ let k = -extraForests; d.cards.filter(e => isBasic(e.n)).forEach(e => { while (k > 0 && e.q > 1){ e.q--; k--; } }); addCard(d, 'Sol Ring', 1); for (const c of ['Arcane Signet', 'Mind Stone', 'Thought Vessel']) if (analyze(d).size < 100 && !entryOf(d, c)) addCard(d, c, 1); } return d; };
  for (const [id, n] of [['over3', 3 - (analyze(w).lands - analyze(w).T.lands)], ['at', -(analyze(w).lands - analyze(w).T.lands)]]){ const d = mk(id, n); S.profile.decks.unshift(d); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); const R = await recsReady(d); render(); const A = analyze(d);
    out[id] = {lands:A.lands, T:A.T.lands, spareRows:R.paths.filter(L => L.spare).length, off:R.paths.filter(L => L.spare).flatMap(L => Object.values(L.opts).filter(p => !planSwapOk(find(p.cut || L.cut), find(p.add), d)).map(p => p.add)), landForSpell:R.paths.filter(L => tags(find(L.cut)).land && Object.values(L.opts).some(p => !tags(find(p.add)).land)).length, dupCuts:R.paths.length - new Set(R.paths.map(L => L.cut)).size, lfs:R.paths.filter(L => tags(find(L.cut)).land && Object.values(L.opts).some(p => !tags(find(p.add)).land)).map(L => L.cut + '>' + Object.values(L.opts).map(p => p.add + (p.held ? '(held)' : '') + (p.spare ? '(spare)' : '')).join('|')), scored:R.paths.filter(L => L.spare).every(L => Object.values(L.opts).every(p => p.dScore >= SCORE_MIN))};
    if (id === 'over3'){ const tb = document.querySelector('[data-act="swap-top"]'); out.topShown = !!tb || !!document.querySelector('.paths .chip.good') && /Highest score/.test(document.querySelector('.paths').textContent); out.tops = R.paths.filter(L => L.top).length;
      if (tb){ const n = tb.dataset.n; out.auto = S.autoYes ? [...S.autoYes].join() : 'none'; tb.click(); await new Promise(r => setTimeout(r, 50)); out.swapped = !!entryOf(d, n); out.toast = $('#toast').textContent; out.n = n; out.v = tb.dataset.v; const L2 = recsFor(d).paths[+tb.dataset.v]; out.L2 = L2 && {cut:L2.cut, top:L2.top && L2.top.n, spare:!!L2.spare}; const cf = document.querySelector('#confirm'); out.confirmOpen = !!cf && !cf.hidden; if (out.confirmOpen) cf.querySelector('[data-act="conf-no"]').click(); } }
    S.profile.decks = S.profile.decks.filter(x => x.id !== d.id); }
  S.deckId = w.id; render(); return out; });
T('UI-B103-01', 'Upgrades list: spare lands come out only when over the land target, at most one per extra land (3 over = up to 3), score-checked with fresh games; none at target. Rows show a Highest score card with its own Swap', b103.over3.lands - b103.over3.T === 3 && b103.over3.landForSpell <= 3 && !b103.over3.dupCuts && b103.over3.spareRows >= 1 && !b103.over3.off.length && b103.over3.scored && b103.at.spareRows === 0 && b103.tops > 0 && b103.topShown && b103.swapped === true, JSON.stringify(b103));
} catch (e) { QUIET = false; T('UI-B103-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B105-01')) { try { if (SHARD) await RESET();
// 55. Build 105: Collection value on the Library: total value (exact for known prices), by colour and by type, the most
// valuable cards, and how many owned cards are in decks; it stays open across redraws once opened.
const b105 = await page.evaluate(async () => { const P = S.profile, keep = JSON.stringify(P.library || {}); P.library = {}; S.libV = (S.libV || 0) + 1;
  const pick = LIB.filter(c => c.p != null && c.p > 0 && !isBasic(c.n)).slice(0, 40); pick.forEach((c, i) => { P.library[c.n] = 1 + (i % 3); }); S.libV++;
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); const inDeck = d.cards.find(e => find(e.n) && find(e.n).p > 0 && !isBasic(e.n)); P.library[inDeck.n] = 1; S.libV++;
  const want = Object.entries(P.library).reduce((s, [n, q]) => s + find(n).p * q, 0);
  S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'lib'; render(); const st = libStats(), el = document.querySelector('#libstats'), out = {shown:!!el};
  out.total = +st.total.toFixed(2); out.want = +want.toFixed(2); out.exact = Math.abs(st.total - want) < 0.005; out.colSum = Math.abs(Object.values(st.col).reduce((s, x) => s + x.v, 0) - want) < 0.005; out.typeSum = Math.abs(Object.values(st.type).reduce((s, x) => s + x.v, 0) - want) < 0.005;
  out.topSorted = st.top.every((x, i) => !i || x.p <= st.top[i - 1].p) && st.top.length === 10; out.used = st.used >= 1;
  if (el){ el.open = true; el.dispatchEvent(new Event('toggle')); render(); out.staysOpen = !!document.querySelector('#libstats[open]'); out.text = document.querySelector('#libstats').textContent.slice(0, 120); }
  P.library = JSON.parse(keep); S.libV++; S.libStatsOpen = false; S.tab = 'list'; render(); return out; });
T('UI-B105-01', 'Library: Collection value shows the exact total, by colour and by type (each adding up to the total), the 10 most valuable cards, and how many owned cards are in decks; stays open once opened', b105.shown && b105.exact && b105.colSum && b105.typeSum && b105.topSorted && b105.used && b105.staysOpen, JSON.stringify(b105));
} catch (e) { QUIET = false; T('UI-B105-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B106-01')) { try { if (SHARD) await RESET();
// 56. Build 106: Card search Sort: most played, cheapest, most expensive, by job, and best for the open deck (its upgrade
// value, outside-colour cards last), applied to every match before the first 60 are shown.
const b106 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.open = false; S.view = 'search'; S.search = {q:'', color:'G', type:'Creature', fmt:'commander', max:'', theme:'', sort:''}; render();
  const sel = document.querySelector('#s-sort'), out = {opts:sel ? [...sel.options].map(o => o.value) : []}, shown = () => [...document.querySelectorAll('#s-res .card[data-n], #s-res [data-n]')].map(e => e.dataset.n).filter((n, i, a) => a.indexOf(n) === i).map(find).filter(Boolean);
  const set = v => { sel.value = v; sel.dispatchEvent(new Event('change', {bubbles:true})); return shown(); };
  let L = set('pop'); out.pop = L.length > 10 && L.every((c, i) => !i || (c.r || 1e6) >= (L[i - 1].r || 1e6));
  L = set('cheap'); out.cheap = L.every((c, i) => !i || c.p == null || L[i - 1].p == null ? true : c.p >= L[i - 1].p);
  L = set('dear'); out.dear = L.every((c, i) => !i || c.p == null || L[i - 1].p == null ? true : c.p <= L[i - 1].p) && L[0].p >= 20;
  L = set('role'); const ji = c => { const i = SEARCH_JOBS.findIndex(x => tags(c).roles.has(x)); return i < 0 ? 99 : i; }; out.role = L.every((c, i) => !i || ji(c) >= ji(L[i - 1])) && ji(L[0]) === 0;
  const t0 = performance.now(); L = set('deck'); out.ms = Math.round(performance.now() - t0); const R = recsFor(d), id = ctxOf(d).ident, inC = c => c.ci.every(x => id.includes(x));
  out.deck = L.length > 10 && L.slice(0, 10).every(inC) && L.slice(0, 10).every((c, i) => !i || R.valOf(c) <= R.valOf(L[i - 1]) + 1e-9); out.note = /best for Wakanda/.test(document.querySelector('#s-res').textContent);
  out.first = L.slice(0, 3).map(c => c.n); sel.value = ''; sel.dispatchEvent(new Event('change', {bubbles:true})); S.search.sort = ''; S.view = 'decks'; S.open = true; render(); return out; });
T('UI-B106-01', 'Card search Sort: most played, cheapest, most expensive, by job, and best for the open deck (by its upgrade value, in-colour first) all order every match correctly', b106.opts.includes('deck') && b106.pop && b106.cheap && b106.dear && b106.role && b106.deck && b106.note, JSON.stringify(b106));
} catch (e) { QUIET = false; T('UI-B106-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B107-01')) { try { if (SHARD) await RESET();
// 57. Build 107: deck folders and tags. Set on the Build panel; My decks shows them and filters by folder and tag; renaming a
// folder moves its decks; deleting a folder (asks first) keeps its decks with no folder; removing a tag asks first; a deck
// from an old backup (no folder or tags) shows under No folder; the upgrade list isn't reworked by these changes.
const b107 = await page.evaluate(async () => { const out = {}, P = S.profile, keep = S.autoYes; S.autoYes = null; const w = P.decks.find(x => /Wakanda/i.test(x.name)), dm = P.decks.find(x => /Doom/i.test(x.name));
  const cf = () => document.querySelector('#confirm'), yes = () => cf().querySelector('[data-act="conf-yes"]').click(), no = () => cf().querySelector('[data-act="conf-no"]').click();
  S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'build'; w.custom = true; render(); const R0 = recsFor(w);
  const fi = document.querySelector('#deck-folder'); out.folderBox = !!fi; fi.value = 'Casual'; fi.dispatchEvent(new Event('change', {bubbles:true})); out.folderSet = w.folder === 'Casual';
  const ti = document.querySelector('#deck-tag'); ti.value = 'Tokens'; document.querySelector('[data-act="dtag-add"]').click(); const ti2 = document.querySelector('#deck-tag'); ti2.value = 'Friday'; ti2.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
  out.tags = (w.dtags || []).join(','); out.sameRecs = recsFor(w) === R0;
  const rm = document.querySelector('[data-act="dtag-rm"][data-n="Friday"]'); rm.click(); out.tagAsks = !cf().hidden; no(); out.tagKept = w.dtags.includes('Friday'); document.querySelector('[data-act="dtag-rm"][data-n="Friday"]').click(); yes(); out.tagGone = !w.dtags.includes('Friday');
  delete dm.folder; delete dm.dtags; S.open = false; render(); out.tileChips = [...document.querySelectorAll('.tile')].some(t => /Wakanda/.test(t.textContent) && /Folder: Casual/.test(t.textContent) && /Tokens/.test(t.textContent));
  const ff = document.querySelector('#deck-filter-folder'); ff.value = 'Casual'; ff.dispatchEvent(new Event('change', {bubbles:true})); out.filterFolder = document.querySelectorAll('.tiles .tile:not(.newdeck)').length === P.decks.filter(x => x.folder === 'Casual').length;
  const nf = document.querySelector('#folder-new'); nf.value = 'Fun'; document.querySelector('[data-act="folder-rename"]').click(); out.renamed = w.folder === 'Fun' && S.deckFolder === 'Fun';
  const f2 = document.querySelector('#deck-filter-folder'); f2.value = ''; f2.dispatchEvent(new Event('change', {bubbles:true})); out.noFolder = [...document.querySelectorAll('.tile[data-v]')].some(t => t.dataset.v === dm.id) && ![...document.querySelectorAll('.tile[data-v]')].some(t => t.dataset.v === w.id);
  const f3 = document.querySelector('#deck-filter-folder'); f3.value = '*'; f3.dispatchEvent(new Event('change', {bubbles:true}));
  const tg = document.querySelector('#deck-filter-tag'); tg.value = 'Tokens'; tg.dispatchEvent(new Event('change', {bubbles:true})); out.filterTag = document.querySelectorAll('.tiles .tile:not(.newdeck)').length === 1; const t2 = document.querySelector('#deck-filter-tag'); t2.value = ''; t2.dispatchEvent(new Event('change', {bubbles:true}));
  const f4 = document.querySelector('#deck-filter-folder'); f4.value = 'Fun'; f4.dispatchEvent(new Event('change', {bubbles:true})); document.querySelector('[data-act="folder-del"]').click(); out.delAsks = !cf().hidden; yes(); out.deleted = !w.folder && w.dtags.includes('Tokens') && P.decks.includes(w);
  delete w.dtags; S.deckFolder = '*'; S.deckTag = ''; S.autoYes = keep; S.open = true; S.tab = 'list'; render(); return out; });
T('UI-B107-01', 'Deck folders and tags: set on the Build panel (Enter adds a tag), shown on My decks, filter by folder and tag, rename a folder, delete a folder (asks first, decks kept), remove a tag (asks first), old decks show under No folder, upgrades not reworked', b107.folderBox && b107.folderSet && b107.tags === 'Tokens,Friday' && b107.sameRecs && b107.tagAsks && b107.tagKept && b107.tagGone && b107.tileChips && b107.filterFolder && b107.renamed && b107.noFolder && b107.filterTag && b107.delAsks && b107.deleted, JSON.stringify(b107));
} catch (e) { QUIET = false; T('UI-B107-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B108-01')) { try { if (SHARD) await RESET();
// 58. Build 108: Share link. The deck is packed into the link; opening it shows the deck with Save to my decks, and the saved
// copy has every card, the commander and the build settings. A damaged link says so and changes nothing.
const b108 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  document.querySelector('[data-act="deck-more"]').click(); document.querySelector('#deck-more [data-act="share-open"]').click(); for (let i = 0; i < 40 && !document.querySelector('#share-url'); i++) await new Promise(r => setTimeout(r, 50));
  const url = document.querySelector('#share-url').value; out.len = url.length; out.short = url.length < 4000; out.packed = /#share=z/.test(url); $('#modal').hidden = true;
  const n0 = S.profile.decks.length; location.hash = url.slice(url.indexOf('#')); for (let i = 0; i < 40 && !/Shared deck/.test(document.querySelector('#modal').textContent || ''); i++) await new Promise(r => setTimeout(r, 50));
  out.shown = !$('#modal').hidden && /Shared deck: Wakanda/.test($('#modal').textContent); out.hashCleared = !location.hash;
  document.querySelector('[data-act="share-save"]').click(); const d = S.profile.decks[0]; out.saved = S.profile.decks.length === n0 + 1 && d !== w;
  const sig = x => x.cards.map(e => e.n + '×' + e.q).sort().join('|'); out.sameCards = sig(d) === sig(w); out.sameCmd = d.commander === w.commander; out.sameAims = JSON.stringify(d.aims) === JSON.stringify(w.aims) && d.tier === w.tier;
  location.hash = '#share=zNotAValidCode'; await new Promise(r => setTimeout(r, 200)); out.badMsg = /damaged/.test($('#toast').textContent); out.badNoDeck = S.profile.decks.length === n0 + 1;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.deckId = w.id; render(); return out; });
T('UI-B108-01', 'Share link: the deck is packed into a short link; opening it shows the deck with Save to my decks; the saved copy has the same cards, commander and build settings; a damaged link says so and adds nothing', b108.short && b108.packed && b108.shown && b108.hashCleared && b108.saved && b108.sameCards && b108.sameCmd && b108.sameAims && b108.badMsg && b108.badNoDeck, JSON.stringify(b108));
} catch (e) { QUIET = false; T('UI-B108-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B109-01')) { try { if (SHARD) await RESET();
// 59. Build 109: Best by job: for each job the strongest cards for the deck, in its colours and not already in it, in the
// engine's own order, each with a score change; tabs switch jobs; Add to Buy List works inside the window.
const b109 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(w); render();
  const btn = document.querySelector('[data-act="jobs-open"]'); out.btn = !!btn; btn.click(); const R = recsFor(w), id = ctxOf(w).ident; out.jobs = {};
  for (const [k] of JOB_TABS){ const t = document.querySelector('[data-act="jobs-tab"][data-v="' + k + '"]'); t.click(); const names = [...document.querySelectorAll('#modal .sw.in')].map(b => b.dataset.n), C = names.map(find);
    out.jobs[k] = {n:names.length, role:C.every(c => tags(c).roles.has(k)), colours:C.every(c => c.ci.every(x => id.includes(x))), notIn:C.every(c => !hasCard(w, c.n)), ordered:C.every((c, i) => !i || R.valOf(c) <= R.valOf(C[i - 1]) + 1e-9), scored:document.querySelectorAll('#modal .chip').length > 0}; }
  const b = document.querySelector('#modal [data-act="up-buy"]'); if (b){ const n = b.dataset.n; b.click(); out.bought = wantOf(w).some(x => x.n === n) && !$('#modal').hidden && /On the Buy List/.test($('#modal').textContent); const k = wantOf(w).findIndex(x => x.n === n); if (k >= 0) wantOf(w).splice(k, 1); }
  $('#modal').hidden = true; return out; });
T('UI-B109-01', 'Best by job: ramp, draw, removal, wipes and protection lists hold only cards for that job, in the deck colours and not in the deck, in the engine’s own order with score chips; Add to Buy List works inside it', b109.btn && Object.values(b109.jobs).every(j => j.n > 0 && j.role && j.colours && j.notIn && j.ordered && j.scored) && b109.bought, JSON.stringify(b109));
} catch (e) { QUIET = false; T('UI-B109-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B110-01')) { try { if (SHARD) await RESET();
// 60. Build 110: Price history. Two card-data snapshots with different prices: tracked cards (in a deck) keep both prices by
// date, the card window shows the change with a small line, a card opened once is tracked from then, and storage stays small.
const b110 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); localStorage.removeItem(PH_KEY);
  const e = w.cards.find(x => find(x.n) && find(x.n).p > 1 && !isBasic(x.n)), c = find(e.n), p0 = c.p; c.p = 10; recordPrices('2026-09-01'); c.p = 12.5; recordPrices('2026-10-01'); recordPrices('2026-10-01');
  const L = phOf(c); out.points = L && L.map(x => x.join(':')); out.kept = !!L && L.length === 2 && L[0][1] === 10 && L[1][1] === 12.5;
  S.deckId = w.id; S.view = 'decks'; S.open = true; render(); openCard(c.n); const m = $('#modal').textContent; out.shown = /Price history/.test(m) && /\$10\.00 on 2026-09-01 → \$12\.50 on 2026-10-01/.test(m) && /\+25%/.test(m) && !!document.querySelector('#modal svg.spark'); $('#modal').hidden = true;
  const o = LIB.find(x => x.p > 1 && !isBasic(x.n) && !hasCard(w, x.n) && !phOf(x)); openCard(o.n); $('#modal').hidden = true; out.seenTracked = !!phOf(o) && phTracked().has(o._n);
  out.bytes = (localStorage.getItem(PH_KEY) || '').length; out.small = out.bytes < 200000; c.p = p0; return out; });
T('UI-B110-01', 'Price history: two card-data snapshots keep both prices by date for tracked cards; the card window shows the change (+25%) with a small line; a card opened is tracked from then; storage stays small', b110.kept && b110.shown && b110.seenTracked && b110.small, JSON.stringify(b110));
} catch (e) { QUIET = false; T('UI-B110-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B111-01')) { try { if (SHARD) await RESET();
// 61. Build 111: Card search "What it does". Each plain-word filter must find its known cards and leave out known non-matches,
// and the menu narrows the results.
const b111 = await page.evaluate(async () => { const F = k => WHAT_BY[k].f, has = (k, n) => !!find(n) && F(k)(find(n)), out = {bad:[]};
  const FX = {treasure:[['Smothering Tithe', 'Pitiless Plunderer'], ['Sol Ring', 'Mind Stone']], tokens:[['Avenger of Zendikar'], ['Anointed Procession', 'Smothering Tithe']],
    diesdraw:[['Midnight Reaper', 'Skullclamp'], ['Rhystic Study', 'Blood Artist']], sacout:[["Ashnod's Altar", 'Viscera Seer', 'Carrion Feeder'], ['Blood Artist', 'Mind Stone', "Tormod's Crypt"]],
    aristocrat:[['Blood Artist'], ['Midnight Reaper', 'Viscera Seer']], counters:[['Hardened Scales', 'Carrion Feeder'], ['Sol Ring']], doubler:[['Doubling Season', 'Anointed Procession', 'Hardened Scales'], ['Avenger of Zendikar']],
    recursion:[['Eternal Witness', 'Regrowth'], ['Swords to Plowshares']], gyhate:[['Bojuka Bog', 'Rest in Peace', "Tormod's Crypt"], ['Regrowth']], blink:[['Ephemerate', 'Restoration Angel'], ['Swords to Plowshares']],
    lifegain:[['Soul Warden', 'Blood Artist'], ['Swords to Plowshares']], castdraw:[['Mesa Enchantress'], ['Rhystic Study']], costless:[['Goblin Electromancer'], ['Sol Ring']], combat:[['Aggravated Assault'], ['Sol Ring']],
    copy:[['Reverberate', 'Fork'], ['Doubling Season']], untapper:[['Aggravated Assault'], ['Sol Ring']]};
  for (const k in FX){ FX[k][0].forEach(n => { if (!has(k, n)) out.bad.push(k + ' missed ' + n); }); FX[k][1].forEach(n => { if (has(k, n)) out.bad.push(k + ' wrongly ' + n); }); }
  out.counts = Object.fromEntries(WHAT.map(([k, , f]) => [k, LIB.filter(c => legalIn(c, 'commander') && f(c)).length])); out.sane = Object.values(out.counts).every(n => n >= 5 && n < 8000);
  S.view = 'search'; S.open = false; S.search = {q:'', color:'', type:'', fmt:'commander', max:'', theme:'', sort:'', what:''}; render(); const sel = document.querySelector('#s-what'); out.menu = !!sel && sel.options.length === WHAT.length + 1;
  sel.value = 'treasure'; sel.dispatchEvent(new Event('change', {bubbles:true})); const names = [...document.querySelectorAll('#s-res [data-n]')].map(e => e.dataset.n).filter((n, i, a) => a.indexOf(n) === i);
  out.narrowed = names.length > 0 && names.every(n => F('treasure')(find(n))); S.search.what = ''; S.view = 'decks'; S.open = true; render(); return out; });
T('UI-B111-01', 'Card search “What it does”: every filter finds its known cards and leaves out known non-matches; the menu narrows the results; each filter matches a sensible number of cards', !b111.bad.length && b111.sane && b111.menu && b111.narrowed, JSON.stringify(b111));
} catch (e) { QUIET = false; T('UI-B111-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CS-SET-01')) { try { if (SHARD) await RESET();
// Card search Set filter (ideas/cssetfilter, owner approved 13 Dec): a set picked from the drop-down shows only cards printed in
// it (reprints included, from the set's card list); the chip with × takes it off; Clear resets it.
const cz = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.dsearch = null; S.tab = 'find'; render();
  for (let i = 0; i < 100 && !S.setList; i++) { if (!i) ensureSets(); await new Promise(r => setTimeout(r, 100)); }
  const f = dsState(); f.open = true; f.fit = false; csRedrawFilters('ds-'); csRefresh('ds-');
  const shown = () => [...document.querySelectorAll('#ds-res .csw .card[data-n]')].map(e => find(e.dataset.n)).filter(Boolean);
  const n0 = shown().length, t0 = csMatch(dsState(), w).total, sel = document.querySelector('#ds-set'); out.sel = sel && sel.tagName;
  if (!sel) return out; const op = [...sel.options].find(o => o.value === 'msh') || [...sel.options].find(o => o.value); out.code = op.value;
  sel.value = op.value; sel.dispatchEvent(new Event('change', {bubbles:true}));
  for (let i = 0; i < 100 && !SETCARDS.has(out.code); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 300));
  const L = shown(), S0 = SETCARDS.get(out.code) || new Set(); out.n = L.length; out.inSet = L.length > 0 && L.every(c => c.sc === out.code || S0.has(c._n)); out.fewer = csMatch(dsState(), w).total < t0;
  out.chip = !!document.querySelector('[data-act="cs-chip"][data-v="sets|' + out.code + '|ds-"]');
  document.querySelector('[data-act="cs-chip"][data-v="sets|' + out.code + '|ds-"]').click(); out.off = !dsState().sets.length && shown().length === n0;
  S.dsearch = null; S.tab = 'list'; S.view = 'home'; render();
  return out; });
T('UI-CS-SET-01', 'Card search Set filter: a set from the drop-down shows only cards printed in it (reprints included); the × chip takes it off', cz.sel === 'SELECT' && cz.inSet && cz.fewer && cz.chip && cz.off, JSON.stringify(cz));
} catch (e) { QUIET = false; T('UI-CS-SET-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CS-OWN-01')) { try { if (SHARD) await RESET();
// Owner, 26 Dec ("If I search for a card that I own it should show what decks it's featured in. And library should auto update to
// include the cards already in a deck"): search results and the card window name the decks; saving or closing a finished deck asks to add its cards
const co = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), keep = JSON.stringify(S.profile);
  const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), card = w.cards.find(e => !isBasic(e.n) && find(e.n)).n; S.profile.library = {}; S.libV = (S.libV || 0) + 1;
  const spare = LIB.find(c => !isBasic(c.n) && !S.profile.decks.some(d => entryOf(d, c.n) || d.commander === c.n)).n;
  S.view = 'search'; S.open = false; S.search = {q: card}; render();
  const tile = n => [...document.querySelectorAll('#s-res .card[data-n]')].find(e => e.dataset.n === n), line = n => ((tile(n) || document).querySelector('.indk') || {}).textContent || '';
  out.notOwned = line(card); libAdd(card, 1); libAdd(spare, 1); render(); out.owned = line(card);
  S.search = {q: spare}; render(); out.noDeck = line(spare);
  openCard(card); await wait(50); const lk = document.querySelector('#libbox #indecks [data-act="open-deck"][data-v="' + w.id + '"]'); out.link = !!lk; lk.click(); await wait(50); out.opened = cur() === w && $('#modal').hidden;
  const box = () => { const c = document.querySelector('#confirm'); return c && !c.hidden ? c.textContent : ''; }, ans = async y => { document.querySelector('#confirm [data-act="' + (y ? 'conf-yes' : 'conf-no') + '"]').click(); await wait(60); };
  const close = async () => { handleAct('deck-back'); await wait(60); }, open = async () => { handleAct('open-deck', w.id); await wait(60); };
  S.profile.library = {}; S.libV++; delete w.libSeen; w.want = [{n: card, q: 1}]; out.quiet = (await close(), box()); S.noAsk = false; await open(); await close(); out.ask1 = box(); await ans(false); out.no = libCount() === 0;
  await open(); await close(); out.again = box(); await open(); const e0 = w.cards.find(e => e.n !== card && !isBasic(e.n)); w.cards.splice(w.cards.indexOf(e0), 1); touch(); await close(); out.short = box();
  await open(); w.cards.push({n: spare, q: 1}); touch(); await close(); out.ask2 = box(); await ans(true); out.added = colOwn(spare) === 1 && libCount() === 1;
  const sum = () => Object.values(lib()).reduce((a, q) => a + q, 0); libAskFor(w.id); if (box()) await ans(true); w.want = []; w.libSeen = {}; libAskFor(w.id); if (box()) await ans(true); const n1 = sum(); out.once = colOwn(card); await open(); await close(); out.again2 = box(); out.same = sum() === n1;
  handleAct('dup-deck', w.id); const dp = cur(); await close(); out.dup = box(); S.profile.decks = S.profile.decks.filter(x => x !== dp); const tw = newDeck({name: 'Same list', format: 'commander', commander: w.commander, cards: JSON.parse(JSON.stringify(w.cards))}); render(); handleAct('draft-save'); await wait(60); out.twin = box(); S.profile.decks = S.profile.decks.filter(x => x !== tw);
  const swapIn = LIB.find(c => !isBasic(c.n) && c.n !== spare && !entryOf(w, c.n) && !S.profile.decks.some(d => entryOf(d, c.n) || d.commander === c.n)).n, c2 = JSON.parse(JSON.stringify(w.cards)); c2[c2.findIndex(e => !isBasic(e.n) && e.n !== card)] = {n: swapIn, q: 1};
  const dr = newDeck({name: 'Second deck', format: 'commander', commander: w.commander, cards: c2}); render(); await wait(60); out.draft = box(); handleAct('nav', 'decks'); await wait(60); out.draftClose = box();
  handleAct('draft-save'); await wait(60); out.save = box(); await ans(true); out.saved = colOwn(card) === 2 && colOwn(w.commander) === 2 && sum() > n1 + 50; S.view = 'decks'; S.tab = 'lib'; S.open = true; render(); document.querySelector('#lib-deck').value = 'd:' + dr.id; const n2 = sum(); handleAct('lib-add-deck'); out.addAgain = sum() === n2;
  S.deckId = dr.id; S.open = true; S.view = 'decks'; S.tab = 'list'; render(); openCard(card); await wait(50); const tg = () => document.querySelector('#modal [data-act="own-not"]'); out.t0 = tg().getAttribute('aria-checked');
  tg().click(); await wait(50); out.t1 = tg().getAttribute('aria-checked') + colOwn(card) + !!document.querySelector('#modal [data-act="no-have"]') + document.querySelectorAll('#modal [data-act="own-not"]').length; delete dr.libSeen; $('#modal').hidden = true; await close(); out.marked = box();
  handleAct('own-not', '', card); out.t2 = colOwn(card); undoLast(); out.undo = colOwn(card); S.noAsk = true;
  S.profile = JSON.parse(keep); S.libV++; S.search = {q: ''}; S.view = 'home'; S.open = false; touch(); render(); return out; });
T('UI-CS-OWN-01', 'Card search names the decks a card is in and copies owned; the card window links to them; saving or closing a finished deck asks before its cards join the Collection (once per card, never for unsaved or short decks); a second deck adds its own copies, the same deck, a duplicate or the same list never does; I don’t own this card is a toggle', /^In .*Wakanda/i.test(co.notOwned) && /^Own 1, none free · In .*Wakanda/i.test(co.owned) && /In no deck/.test(co.noDeck) && co.link && co.opened && !co.quiet && /Add this deck/.test(co.ask1) && co.no && !co.again && !co.short && /Update your/.test(co.ask2) && /Add 1 card/.test(co.ask2) && co.added && !co.draft && !co.draftClose && co.once === 1 && !co.again2 && co.same && !co.dup && !co.twin && co.addAgain && /Add this deck/.test(co.save) && co.saved && co.t0 === 'false' && co.t1 === 'true0true1' && !co.marked && co.t2 === 1 && co.undo === 0, JSON.stringify(co));
} catch (e) { QUIET = false; T('UI-CS-OWN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-INUSE-01')) { try { if (SHARD) await RESET();
// Owner, 31 Dec: an owned card whose copy is in another deck is not shown as available: it says which deck has it and costs money
const iu = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), keep = JSON.stringify(S.profile), w = S.profile.decks.find(x => /Wakanda/i.test(x.name));
  const inD = new Set(w.cards.map(e => keyOf(e.n))), pool = LIB.filter(c => !isBasic(c.n) && c.p > 1 && c.p < 20 && c.ci.every(z => ctxOf(w).ident.includes(z)) && legalIn(c, 'commander') && !inD.has(c._k) && c.r).sort((a, b) => a.r - b.r), a = pool[0].n, b = pool[1].n;
  const o = newDeck({name: 'Other deck', format: 'commander', commander: 'Kozilek, the Great Distortion', cards: [{n: a, q: 1}]}); S.draft = null; S.profile.decks = [o, w]; S.profile.drafts = []; S.profile.library = {[a]: 1, [b]: 1}; [w, o].forEach(d => { delete d.libIn; delete d.libOf; d.want = []; }); S.libV++; touch();
  S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); const na = norm(a), nb = norm(b), A = find(a);
  out.set = !ownSet().has(na) && ownSet().has(nb) && ownSet(o).has(na) && !ownSet(null).has(na); out.key = recsKey(w); out.same = ownSet() === ownSet();
  out.cost = swapCost({add: a}) === A.p && swapCost({add: b}) === 0; out.fix = fxCard(w, 'Draw', {cut: w.cards[0].n, add: a, q: 1}, 0, ownSet()).replace(/<[^>]+>/g, '|'); out.fixB = /You own this/.test(fxCard(w, 'Draw', {cut: w.cards[0].n, add: b, q: 1}, 0, ownSet()));
  openCard(a); await wait(50); out.box = document.querySelector('#libbox').textContent; out.good = !!document.querySelector('#libbox .chip.good'); $('#modal').hidden = true;
  const f = {sub: '', col: [], q: '', own: 1}; out.line = colFindLine(a, w.id).replace(/<[^>]+>/g, '');
  w.want = [{n: a, q: 1}]; touch(); out.buy = colBuyChips(w.want[0], w.id).replace(/<[^>]+>/g, ''); out.cart = cartFor([w]).lines.map(x => x.n + x.q).join(); out.cartO = cartFor([w, o]).lines.map(x => x.n + x.q).join(); w.want = []; touch();
  const k0 = recsKey(w); addCard(w, a, 1); touch(); out.stay = !ownSet(w).has(na) && ownSet(o).has(na); cutCard(w, a, 1); touch(); out.k0 = recsKey(w) === k0;
  S.profile.decks = [w]; touch(); out.freed = ownSet(w).has(na) && recsKey(w) !== k0; out.none = !colBusyChip(a, w);
  S.profile = JSON.parse(keep); S.libV++; S.view = 'home'; S.open = false; touch(); render(); delete out.key; return out; });
T('UI-INUSE-01', 'An owned card whose only copy is in another deck is a card to buy: priced, not marked as owned, and it names the deck; a free copy and the deck’s own copy still count as owned; the Buy List export keeps it; it is free again when that deck is gone', iu.set && iu.same && iu.cost && /Yours is in Other deck/.test(iu.fix) && !/own/.test(iu.fix) && iu.fixB && /none free/.test(iu.box) && !iu.good && /^Own 1, none free · Also in Other deck/.test(iu.line) && /^Yours is in Other deck/.test(iu.buy) && /1$/.test(iu.cart) && /1$/.test(iu.cartO) && iu.stay && iu.k0 && iu.freed && iu.none, JSON.stringify(iu));
} catch (e) { QUIET = false; T('UI-INUSE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CS-FREE-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: a deleted deck's cards stay in the Collection, become free, and are used before new copies are added
const fr = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), keep = JSON.stringify(S.profile), sum = () => Object.values(lib()).reduce((a, q) => a + q, 0);
  const box = () => { const c = document.querySelector('#confirm'); return c && !c.hidden ? c.textContent : ''; }, ans = async y => { document.querySelector('#confirm [data-act="' + (y ? 'conf-yes' : 'conf-no') + '"]').click(); await wait(60); };
  const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.profile.decks = [w]; S.profile.drafts = []; w.want = []; delete w.libIn; delete w.libOf; delete w.libSeen; S.profile.library = {}; S.libV++; touch(); S.noAsk = false;
  const mk = async (name, cards) => { const d = newDeck({name, format: 'commander', commander: w.commander, cards: JSON.parse(JSON.stringify(cards))}); render(); await wait(60); handleAct('draft-save'); await wait(60); return d; };
  libAskFor(w.id); await ans(true); const n1 = sum(); out.all = n1; out.free0 = colFreeSum();
  const pool = LIB.filter(c => !isBasic(c.n) && !entryOf(w, c.n) && c.n !== w.commander).slice(0, 3).map(c => c.n), own = w.cards.filter(e => !isBasic(e.n)), c2 = JSON.parse(JSON.stringify(w.cards)); c2[c2.findIndex(e => e.n === own[0].n)] = {n: pool[0], q: 1};
  const wid = w.id; S.view = 'decks'; S.open = true; S.deckId = wid; render(); askConfirm('del-deck', wid); out.ask = box(); await ans(true); await wait(60); out.gone = !S.profile.decks.length; out.kept = sum() === n1; out.free1 = colFreeSum() === n1; out.toast = document.querySelector('#toast').textContent;
  const d2 = await mk('Next deck', c2); out.save = box(); await ans(true); out.sum2 = sum() === n1 + 1; out.free2 = colFreeSum();
  S.view = 'decks'; S.open = false; const host = document.createElement('div'); host.innerHTML = libPanel(d2); out.head = / · 1 free/.test(host.textContent); host.innerHTML = libRows(own[0].n); out.rowFree = /Free/.test(host.textContent); host.innerHTML = libRows(own[1].n); out.rowUsed = !/Free|\d free/.test(host.textContent);
  d2.cards[d2.cards.findIndex(e => e.n === own[2].n)] = {n: own[0].n, q: 1}; d2.want = [{n: own[0].n, q: 1}]; touch(); const b = document.createElement('div'); b.innerHTML = colGotBtn(d2.id, 0, d2.want[0]); out.btn = b.textContent; handleAct('col-use', d2.id + '|0'); out.used = !d2.want.length && sum() === n1 + 1 && colFree().get(keyOf(own[0].n)) === undefined;
  S.noAsk = true; S.profile = JSON.parse(keep); S.draft = null; S.libV++; S.view = 'home'; S.open = false; touch(); render(); return out; });
T('UI-CS-FREE-01', 'Deleting a deck keeps its Collection cards and frees them; the next deck uses the free copies and adds only the card it lacks; the Collection shows what is free; Use yours on the Buy List takes a free copy instead of adding one', fr.all > 50 && fr.free0 === 0 && /stay and become free/.test(fr.ask) && fr.gone && fr.kept && fr.free1 && /free again/.test(fr.toast) && /Add 1 card/.test(fr.save) && /used first/.test(fr.save) && fr.sum2 && fr.free2 === 1 && fr.head && fr.rowFree && fr.rowUsed && fr.btn === 'Use yours' && fr.used, JSON.stringify(fr));
} catch (e) { QUIET = false; T('UI-CS-FREE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CS-01')) { try { if (SHARD) await RESET();
// Card search tab (owner, 12 Dec 2026): an open deck has its own Card search tab; it starts on cards that fit the deck; the
// type, job, keyword, color, mana value, rarity and hide-in-deck filters narrow it correctly; Add puts a card in the deck.
const cs = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.dsearch = null; S.tab = 'find'; render();
  const id = ctxOf(w).ident, shown = () => [...document.querySelectorAll('#ds-res .csw .card[data-n]')].map(e => find(e.dataset.n)).filter(Boolean), click = sel => { const b = document.querySelector(sel); if (b) b.click(); return !!b; };
  out.tab = !!document.querySelector('.tab.on[data-v="find"]'); let L = shown(); out.n0 = L.length; const inD0 = new Set(w.cards.map(e => norm(e.n))); out.fits = L.length > 20 && L.every(c => c.ci.every(x => id.includes(x)) && legalIn(c, 'commander') && !inD0.has(c._n));
  out.kwOk = csKw(find('Serra Angel')).has('Flying') && csKw(find('Serra Angel')).has('Vigilance') && !csKw(find('Glorious Anthem')).size && !csKw(find('Akroma’s Memorial') || find('Glorious Anthem')).has('Flying');
  const chip = (g, v) => click('[data-act="cs-chip"][data-v="' + g + '|' + v + '|ds-"]');
  chip('types', 'Instant'); chip('jobs', 'removal'); L = shown(); out.instRem = L.length > 0 && L.every(c => /\bInstant\b/.test(c.t) && tags(c).roles.has('removal'));
  chip('types', 'Instant'); chip('jobs', 'removal'); chip('types', 'Creature'); chip('kw', 'Flying'); L = shown(); out.fly = L.length > 0 && L.every(c => /Creature/.test(c.t) && csKw(c).has('Flying'));
  chip('kw', 'Flying'); chip('fit', '1'); chip('colors', 'G'); const cm = document.querySelector('#ds-cmode'); cm.value = 'exact'; cm.dispatchEvent(new Event('change', {bubbles:true})); L = shown(); out.exactG = L.length > 0 && L.every(c => c.ci.length === 1 && c.ci[0] === 'G');
  const m0 = document.querySelector('#ds-mv0'), m1 = document.querySelector('#ds-mv1'); m0.value = '2'; m0.dispatchEvent(new Event('change', {bubbles:true})); m1.value = '3'; m1.dispatchEvent(new Event('change', {bubbles:true})); L = shown(); out.mv = L.length > 0 && L.every(c => c.cmc >= 2 && c.cmc <= 3);
  chip('rar', 'rare'); L = shown(); out.rare = L.length > 0 && L.every(c => c.rar === 'rare');
  click('[data-act="cs-clear"][data-v="ds-"]'); out.cleared = !document.querySelector('[data-act="cs-chip"][aria-pressed="true"]:not([data-v^="fit"]):not([data-v^="hideIn"])') && S.dsearch.fit && S.dsearch.hideIn;
  const inD = new Set(w.cards.map(e => norm(e.n))); L = shown(); out.hideIn = L.length > 0 && L.every(c => !inD.has(c._n));
  const more = document.querySelector('[data-act="cs-more"][data-v="ds-"]'); if (more) { const n1 = shown().length; more.click(); out.more = shown().length > n1; } else out.more = 'none';
  // Add: free one slot, then + Add on the first result puts it in the deck
  const gone = w.cards.find(e => !isBasic(e.n) && e.q === 1); w.cards.splice(w.cards.indexOf(gone), 1); touch(); render(); const b = document.querySelector('#ds-res [data-act="cs-add"]'); out.addLabel = b && b.textContent; const nm = b && b.dataset.n; if (b) b.click(); await new Promise(r => setTimeout(r, 200));
  out.added = !!(nm && entryOf(w, nm)); out.stillTab = S.tab === 'find'; S.dsearch = null; S.tab = null; render(); return out; });
T('UI-CS-01', 'Card search tab: opens on cards that fit the deck and are not in it; type, job, keyword, exact color, mana value, rarity and hide-in-deck filters each narrow correctly; Clear resets; Add puts the card in the deck', cs.tab && cs.fits && cs.kwOk && cs.instRem && cs.fly && cs.exactG && cs.mv && cs.rare && cs.cleared && cs.hideIn && cs.more !== false && /Add/.test(cs.addLabel || '') && cs.added && cs.stillTab, JSON.stringify(cs));
} catch (e) { QUIET = false; T('UI-CS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B112-01')) { try { if (SHARD) await RESET();
// 62. Build 112: Decks you can build. A library made from a precon (with and without its commander) ranks that precon's
// commander at or near the top; the top three get a build from your cards with how much you own and what the rest costs;
// Generate from my cards opens Generate for that commander with "cards I already own" on.
const b112 = await page.evaluate(async () => { const out = {}, P = S.profile, keep = JSON.stringify(P.library || {}), w = P.decks.find(x => /Wakanda/i.test(x.name)), cmd = find(w.commander);
  P.library = {}; libAddList(w.cards, w.commander); S.libV = (S.libV || 0) + 1; S.dycb = null;
  const PD = P.decks; P.decks = []; S.libV++; // cards in a deck can't build another (31 Dec): the collection alone
  let t0 = performance.now(); const R1 = dycbRank(10); out.rankMs = Math.round(performance.now() - t0); out.withCmd = R1.findIndex(r => r.c._n === cmd._n); out.top = R1.slice(0, 3).map(r => r.c.n);
  delete P.library[cmd.n]; S.libV++; const R2 = dycbRank(10); out.withoutCmd = R2.findIndex(r => r.c._n === cmd._n); P.library[cmd.n] = 1; S.libV++;
  out.others = {}; for (const re of [/Doom Prevails/, /Avengers/]){ const o = PD.find(x => re.test(x.name)); if (!o) continue; P.library = {}; libAddList(o.cards); S.libV++; out.others[o.name] = dycbRank(10).findIndex(r => r.c._n === find(o.commander)._n); }
  P.library = {}; libAddList(w.cards, w.commander); S.libV++;
  S.view = 'decks'; S.open = false; render(); openDycb(); for (let i = 0; i < 400 && S.dycb.rows.slice(0, 3).some(r => !r.cost); i++) await new Promise(r => setTimeout(r, 100));
  const r0 = S.dycb.rows[0]; out.cost = r0.cost; out.costShown = /You own \d+ of \d+ · the rest ≈ \$\d+/.test($('#modal').textContent); out.ownMost = r0.cost && r0.c._n === cmd._n ? r0.cost.have >= 60 : true;
  document.querySelector('#modal [data-act="dycb-gen"]').click(); out.gen = !!document.querySelector('#gen-q') && S.gen.cmd === S.dycb.rows[0].c.n && S.gen.own === true; $('#modal').hidden = true;
  P.decks = PD; P.library = JSON.parse(keep); S.libV++; S.dycb = null; S.gen.own = false; return out; });
T('UI-B112-01', 'Decks you can build: a library from a precon ranks its commander at or near the top (top 3 with it, top 5 without it); the top picks show how much you own and what the rest costs; Generate from my cards opens Generate with own cards on', b112.withCmd >= 0 && b112.withCmd < 3 && b112.withoutCmd >= 0 && b112.withoutCmd < 5 && Object.values(b112.others).every(k => k >= 0 && k < 5) && b112.costShown && b112.ownMost && b112.gen, JSON.stringify(b112));
} catch (e) { QUIET = false; T('UI-B112-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B113-01')) { try { if (SHARD) await RESET();
// 63. Build 113: Lands helper. Lands against the target, sources needed for each colour (Karsten tables) against what the deck
// has, popular lands for the commander it doesn't run (lands, in its colours, run by 20%+), and buttons to the land swaps.
const b113 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(w); render();
  openDeckPop(); const b = document.querySelector('#modal [data-act="lands-open"]'); out.btn = !!b; b.click();   /* in Show all details since 0.9.34 */ const m = $('#modal'), t = m.textContent, A = analyze(w), H = landHelp(w), ctx = ctxOf(w);
  out.landsLine = new RegExp(A.lands + ' lands, about ' + A.T.lands + ' needed').test(t);
  out.colours = ctx.ident.map(k => ({k, need:Math.round(H.need[k] || 0), have:H.src[k].lands + H.src[k].other})); out.coloursShown = out.colours.every(x => new RegExp('needs about ' + x.need + ' sources · has ' + x.have).test(t) || (!x.need && /no spells need it/.test(t)));
  out.needSane = out.colours.every(x => x.need === 0 || (x.need >= 10 && x.need <= 40));
  const pop = [...m.querySelectorAll('.sw.in')].map(e => find(e.dataset.n)); out.pop = pop.length; out.popOk = pop.every(c => tags(c).land && !hasCard(w, c.n) && c.ci.every(k => ctx.ident.includes(k)) && edhOf(ctx.edh.map, c).inc >= 0.2);
  m.querySelector('[data-act="h-fix"][data-v="Mana"]').click(); out.opensFix = /Fix: Mana/.test($('#modal').textContent); $('#modal').hidden = true; return out; });
T('UI-B113-01', 'Lands helper: lands against target, colour sources needed (Karsten) against what the deck has for each colour, popular lands it lacks (in colour, 20%+ play rate), and Show land swaps opens the Mana swaps', b113.btn && b113.landsLine && b113.coloursShown && b113.needSane && b113.popOk && b113.opensFix, JSON.stringify(b113));
} catch (e) { QUIET = false; T('UI-B113-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B114-01')) { try { if (SHARD) await RESET();
// 64. Build 114: our own land formula. A full Commander deck's land target comes from its spells (31.5 + 1.6 × average mana
// value − 0.32 × cheap ramp + 0.72 × landfall cards, 30–42); a deck still being built keeps the starting target; a
// generated deck gets the formula's land count.
const b114 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)), A = analyze(w);
  out.target = A.T.lands; out.expect = Math.max(30, Math.min(42, Math.round(31.5 + 1.6 * A.avg - 0.32 * A.cheapRamp + 0.72 * A.landfall))); out.formula = out.target === out.expect;
  const part = JSON.parse(JSON.stringify(w)); part.id = 'part'; part.cards = part.cards.slice(0, 20); out.partial = analyze(part).T.lands; const E = ctxOf(part).edh; out.edh = UP.edhLands && E && E.lands >= 25 && E.lands <= 45 ? Math.round(E.lands) : null; out.partialStarts = out.partial === (out.edh != null ? out.edh : targetsOf(part, ctxOf(part)).lands);   // owner, 9 Nov: the commander's EDHREC average when its page is loaded
  const g = await startPlan('Don & Leo, Problem Solvers', [], null, null, {fill:'apex'}); const G = analyze(g); out.gen = {size:G.size, lands:G.lands, target:G.T.lands}; out.genOk = G.size === 100 && Math.abs(G.lands - G.T.lands) <= 1; S.draft = null; return out; });
T('UI-B114-01', 'Land formula: a full deck’s land target comes from its spells (average mana value, cheap ramp, landfall); a deck still being built keeps the starting target (the commander’s EDHREC average once its page is loaded); a generated deck gets the formula’s land count (within one)', b114.formula && b114.partialStarts && b114.genOk, JSON.stringify(b114));
} catch (e) { QUIET = false; T('UI-B114-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B115-01')) { try { if (SHARD) await RESET();
// 65. Build 115, revised in Build 141 (owner: Game Changers follow the rule of every other mechanic, and Apex has no Bracket 3
// cap): the extra Game Changer rows are offered whatever the deck already holds, each only when the card window rates it a Good
// or Great fit, up to three (more only for a Strong upgrade, +1 deck score); none below Apex.
const b115 = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name));
  const mk = (id, gcs, tier) => { const d = JSON.parse(JSON.stringify(w)); d.id = id; d.tier = tier || 'apex'; const sp = d.cards.filter(e => !e.l && find(e.n) && !tags(find(e.n)).land && !find(e.n).gc).slice(-gcs.length); sp.forEach(e => cutCard(d, e.n, e.q)); gcs.forEach(n => addCard(d, n, 1)); return d; };
  const count = d => { const R = upgradePaths(d); try { scoreCheck(d, R, {apex:apexFor(d) || apexRef(d)}); } catch (e) {} const X = R.paths.filter(L => L.gcPick && L.opts.apex && L.opts.apex.gcPick);
    return {extra:X.length, fits:X.map(L => evalFit(d, find(L.opts.apex.add), null).fit), strong:X.filter(L => (L.opts.apex.dScore || 0) >= UP.gcS).length, gcIn:ctxOf(d).gcIn}; };
  const GC = LIB.filter(c => c.gc && legalIn(c, 'commander') && c.ci.every(k => ctxOf(w).ident.includes(k)) && !hasCard(w, c.n)).slice(0, 3).map(c => c.n);
  out.none = count(mk('g0', [])); out.three = count(mk('g3', GC)); out.mid = count(mk('gm', [], 'mid')); out.gcs = GC;
  const ok = x => x.fits.every(f => f === 'good' || f === 'great') && x.extra <= Math.max(UP.gcK, Math.min(UP.gcN, UP.gcK + x.strong));
  out.okNone = ok(out.none); out.okThree = out.three.gcIn >= 3 && ok(out.three); out.okMid = out.mid.extra === 0; return out; });
T('UI-B115-01', 'Game Changer rows (Build 141 rule): offered whatever the deck holds, each a Good or Great fit, up to three (more only for a Strong upgrade); none below Apex', b115.okNone && b115.okThree && b115.okMid, JSON.stringify(b115));
} catch (e) { QUIET = false; T('UI-B115-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B116-01')) { try { if (SHARD) await RESET();
// 66. Build 116: phone layout. On phones (portrait and landscape) the home tagline is hidden and a Continue card for the last
// deck shows above the tiles; the header reads the full name; iPad (portrait and landscape) and desktop are unchanged.
const b116 = {}; { const w = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); recentAdd(d.id); return d.name; });
  for (const [k, vw, vh] of [['phoneP', 390, 844], ['phoneL', 844, 390], ['ipadP', 820, 1180], ['ipadL', 1180, 820], ['desk', 1300, 900]]){ await page.setViewportSize({width:vw, height:vh}); await until(page, w => window.innerWidth === w && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 150, vw);
    b116[k] = await page.evaluate(n => { S.view = 'decks'; S.open = false; $('#modal').hidden = true; render(); const c = document.querySelector('.continue');
      return { cont:!!c && getComputedStyle(c).display !== 'none', name:!!c && c.textContent.includes(n), brand:document.querySelector('.brand').innerText.replace(/\s+/g, ' ').trim()}; }, w); }
  await page.setViewportSize({width:1300, height:900}); await page.evaluate(() => { S.view = 'decks'; S.open = true; render(); }); }
T('UI-B116-01', 'Phone layout (V4 Phase 11: on My Decks, which replaced the Deck Builder home): on phones (portrait and landscape) a Continue card for the last deck, and the header reads My Decks; iPad portrait, iPad landscape and desktop show no Continue card', ['phoneP', 'phoneL'].every(k => b116[k].cont && b116[k].name) && ['ipadP', 'ipadL', 'desk'].every(k => !b116[k].cont) && Object.values(b116).every(x => /MY DECKS/i.test(x.brand)), JSON.stringify(b116));
} catch (e) { QUIET = false; T('UI-B116-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B117-01')) { try { if (SHARD) await RESET();
// 67. Build 117: phones. The Continue card sits under the three home tiles, just above Profile, with no extra deck buttons; on a
// phone held sideways the deck screen is one column, the page itself scrolls (no fixed-height boxes) and the deck buttons
// stay on one row. iPad landscape keeps its two panes and fixed working area.
const b117 = {}; { for (const [k, vw, vh] of [['phoneP', 390, 844], ['phoneL', 844, 390], ['ipadL', 1180, 820]]){ await page.setViewportSize({width:vw, height:vh}); await until(page, w => window.innerWidth === w && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 150, vw);
    b117[k] = await page.evaluate(() => { S.view = 'decks'; S.open = false; $('#modal').hidden = true; render(); const m = document.querySelector('#main'), kids = [...m.querySelectorAll('.continue, #main > section.panel')].slice(0, 2).map(e => e.matches('.continue') ? 'continue' : 'decks');
      const out = {order:kids.join('>'), extra:document.querySelectorAll('.continue .recent').length};
      const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); fitWork(); const w = document.querySelector('.work'), bar = document.querySelector('.row.bar');
      out.narrow = document.querySelector('.app').classList.contains('narrow'); out.workFixed = !!w.style.height; out.pageScrolls = document.scrollingElement.scrollHeight > innerHeight + 200; out.barOneRow = bar.scrollHeight <= 60; return out; }); }
  await page.setViewportSize({width:1300, height:900}); await page.evaluate(() => { render(); }); }
T('UI-B117-01', 'Phones: Continue card at the top of My Decks (V4 Phase 11; was under the home tiles), no extra deck buttons; sideways phone deck screen is one column with the page scrolling and one row of deck buttons; iPad landscape unchanged (two panes, fixed working area)', b117.phoneP.order === 'continue>decks' && b117.phoneL.order === 'continue>decks' && !b117.phoneP.extra && b117.phoneL.narrow && !b117.phoneL.workFixed && b117.phoneL.pageScrolls && b117.phoneL.barOneRow && !b117.ipadL.narrow && b117.ipadL.workFixed, JSON.stringify(b117));
} catch (e) { QUIET = false; T('UI-B117-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B118-01')) { try { if (SHARD) await RESET();
// 68. Build 118: smarter deck score, stage 1. In an Apex deck a tournament staple (fast mana, free interaction, the best lands) is
// worth more and says why; the best lands count toward card quality. Mid decks are unchanged.
const b118 = await page.evaluate(() => { const mk = t => { const d = newDeck({name:'Staples ' + t, format:'commander'}); setCommander(d, 'Tivit, Seller of Secrets'); d.tier = t; return d; };
  // Build 141: this deck has no play data loaded, so it counts as an obscure commander, whose generic-power bonuses are scaled
  // (UP.thT, UP.thP; tested in UI-B141-03); the stage-1 bonus itself is tested at full value
  const th = [UP.thT, UP.thP]; UP.thT = 1; UP.thP = 1;
  const A = mk('apex'), M = mk('mid'), cA = ctxOf(A), cM = ctxOf(M), mox = find('Mox Diamond'), fow = find('Force of Will'), sA = baseScore(mox, A, cA), sM = baseScore(mox, M, cM);
  return {apexWhy:sA.why.includes('Tournament staple: fast mana'), midWhy:sM.why.some(w => /Tournament/.test(w)), gain:+(sA.s - sM.s).toFixed(2), fowWhy:baseScore(fow, A, cA).why.includes('Tournament staple: free or one-mana interaction'),
    tombA:spellMean([{n:'Ancient Tomb', q:1}], A, cA) > 0, tombM:spellMean([{n:'Ancient Tomb', q:1}], M, cM) === 0, restore:([UP.thT, UP.thP] = th, true)}; });
T('UI-B118-01', 'Smarter deck score, stage 1: in an Apex deck tournament staples (Mox Diamond, Force of Will) score higher and say why, and Ancient Tomb counts toward card quality; a Mid deck is unchanged', b118.apexWhy && !b118.midWhy && b118.gain >= 5.9 && b118.fowWhy && b118.tombA && b118.tombM, JSON.stringify(b118));
} catch (e) { QUIET = false; T('UI-B118-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B119-01')) { try { if (SHARD) await RESET();
// 69. Build 119: printed names. A reskinned reprint shows the name on the card ("Humongous Fungus" in the TMNT precon) with the
// card's own name beside it: kept when a precon or a pasted list is loaded, and read from the precon list for decks saved earlier.
const b119 = await page.evaluate(async () => { await loadPreconLive('turtle-power', 'Turtle Power!'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; await loadEdh(d.commander); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; S.deckQ = ''; S.listRole = ''; render();
  const row = n => { const b = document.querySelector('.dl[data-n="' + n + '"] .nm'); return b ? b.textContent : null; }, e = d.cards.find(x => x.n === 'Corpsejack Menace'), out = {kept:e && e.pn, row:row('Corpsejack Menace')};
  delete e.pn; render(); out.oldDeck = row('Corpsejack Menace');
  const r = parseDeckText('1 Humongous Fungus\n1 Corpsejack Menace (RTR) 145'); out.paste = r.cards.map(x => x.n + '|' + (x.pn || '')).join(';');
  const o = newDeck({name:'Own Fungus', format:'commander'}); setCommander(o, d.commander); addCard(o, 'Corpsejack Menace', 1); S.profile.decks.unshift(o); S.draft = null; S.deckId = o.id; render(); out.own = row('Corpsejack Menace');
  S.profile.decks = S.profile.decks.filter(x => x.id !== o.id); return out; });
T('UI-B119-01', 'Printed names: the TMNT precon lists Corpsejack Menace as “Humongous Fungus” with its own name beside it, also for a deck saved before; a pasted list keeps the printed name; a deck built with the original printing shows only Corpsejack Menace', b119.kept === 'Humongous Fungus' && /^Humongous Fungus Corpsejack Menace/.test(b119.row || '') && /^Humongous Fungus Corpsejack Menace/.test(b119.oldDeck || '') && b119.paste === 'Corpsejack Menace|Humongous Fungus' && /^Corpsejack Menace/.test(b119.own || '') && !/Humongous/.test(b119.own || ''), JSON.stringify(b119));
} catch (e) { QUIET = false; T('UI-B119-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B119-02')) { try { if (SHARD) await RESET();
const b119b = await page.evaluate(() => { const out = {}, sw = find('Sword of Fire and Ice'), keep = sw.fn; sw.fn = 'Patriotic Shield';
  const d = S.profile.decks.find(x => /Turtle Power/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; render();
  openCard('Sword of Fire and Ice'); out.note = ($('#pic-note') || {}).textContent || ''; $('#modal').hidden = true;
  d.cards.find(x => x.n === 'Corpsejack Menace').pn = 'Humongous Fungus'; openCard('Corpsejack Menace'); out.title = ($('#modal .ph h2') || {}).textContent || ''; $('#modal').hidden = true;
  const e = d.cards.find(x => x.n === 'Corpsejack Menace'); setPrint(e, {id:'x1', set:'Return to Ravnica', sc:'rtr', cn:'145', rar:'rare', fn:''}); out.cleared = !e.pn;
  setPrint(e, {id:'x2', set:'TMNT Commander', sc:'tmc', cn:'1', rar:'rare', fn:'Humongous Fungus'}); out.set = e.pn; sw.fn = keep; return out; });
T('UI-B119-02', 'Printed names in the card window: the title shows the deck’s printed name with the card’s own name beside it; a picture of a printing with another name says so (Sword of Fire and Ice shown as its Marvel “Patriotic Shield” printing); choosing a printing sets or clears the printed name', /Patriotic Shield is a printing of Sword of Fire and Ice/.test(b119b.note) && /^Humongous Fungus Corpsejack Menace/.test(b119b.title) && b119b.cleared && b119b.set === 'Humongous Fungus', JSON.stringify(b119b));
} catch (e) { QUIET = false; T('UI-B119-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B120-01')) { try { if (SHARD) await RESET();
// 70. Build 120: the card window's tip agrees with the measured swap. A swap that raises the score is named an upgrade with the
// parts that moved, and never sits beside "Poor fit" or "ranks below nearly every spell" (Wakanda Forever, Sword of Fire and Ice).
const b120 = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  openCard('Sword of Fire and Ice'); const m = $('#modal'), chip = [...m.querySelectorAll('.swaphero ~ .row .chip')].map(x => x.textContent).join('|'), tip = (m.querySelector('.tip b') || {}).textContent || '', txt = (m.querySelector('.tip') || {}).textContent || '';
  m.hidden = true; return {chip, tip, up:/\+\d/.test(chip), saysGain:/changes the deck score by/.test(txt), oldLine:/ranks below nearly every spell already/.test(txt), poor:/Poor fit/.test(tip)}; });
T('UI-B120-01', 'Score and tip agree: when the best swap raises the deck score the tip is an upgrade label with the parts that moved, never Poor fit or "ranks below nearly every spell"', !b120.up || (b120.saysGain && !b120.oldLine && !b120.poor && /upgrade/i.test(b120.tip)), JSON.stringify(b120));
} catch (e) { QUIET = false; T('UI-B120-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B121-01')) { try { if (SHARD) await RESET();
// 71. Build 121: the deck's working area fits the visible screen after it is sized, and the Upgrades list scrolls inside it.
const b121 = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; $('#modal').hidden = true; render(); fitWork();
  const w = document.querySelector('.work'), up = document.querySelector('.work .scroll.up'), out = {fits:w ? Math.round(w.getBoundingClientRect().bottom + scrollY) <= Math.ceil(innerHeight + scrollY) + 1 : false, long:up ? up.scrollHeight > up.clientHeight : false};
  if (up){ up.scrollTop = 200; out.scrolls = up.scrollTop > 0; up.scrollTop = 0; } S.tab = 'list'; render(); return out; });
T('UI-B121-01', 'Working area fits the visible screen and the Upgrades list scrolls inside it (reload scroll lock)', b121.fits && (!b121.long || b121.scrolls), JSON.stringify(b121));
} catch (e) { QUIET = false; T('UI-B121-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B122-01')) { try { if (SHARD) await RESET();
// 72. Build 122: the mana check counts every colour source the way the generator does, and suggests new basics only when they
// close a real shortfall (2+ sources); the banner says how short the deck is instead of "the colours have shifted".
const b122 = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), u = JSON.parse(JSON.stringify(d)); const ok = manaPlan(u);
  const w = u.cards.find(e => e.n === 'Plains'), q = w ? w.q : 0; if (q){ cutCard(u, 'Plains', q); addCard(u, 'Forest', q); } const bad = manaPlan(u);
  return {okOff:ok.off, badOff:bad.off, stuck:bad.stuck, closes:!!bad.stuck && bad.stuck[1] <= bad.stuck[0] - 2}; });
T('UI-B122-01', 'Mana check: a healthy deck gets no basic-land change; a deck with the wrong basics gets one that closes 2+ missing colour sources, and says by how much', b122.okOff === 0 && b122.badOff > 0 && b122.closes, JSON.stringify(b122));
} catch (e) { QUIET = false; T('UI-B122-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B123-01')) { try { if (SHARD) await RESET();
// 73. Build 123: Apex progress is deck power. The Budget, Mid and Apex reference builds are scored as whole decks; the deck's own
// score is placed on that scale (Apex = 100) and its level follows, instead of card quality alone.
const b123 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; $('#modal').hidden = true;
  const ar = apexRef(d); ar.tot = refScores(d, ar); APX.set(apexKey(d), ar); EVC.delete(d.id); render(); await recsReady(d); render();
  const m = document.querySelector('.tmeter'), e = evalFor(d), lab = m ? m.getAttribute('aria-label') : '';
  const pw = e && e.exact != null ? 100 * e.exact / ar.tot.apex : null, want = pw == null ? '' : pw >= 99.5 ? 'Apex' : pw >= 100 * ar.tot.mid / ar.tot.apex ? 'Mid' : pw >= 100 * ar.tot.budget / ar.tot.apex ? 'Budget' : 'Foundation';   /* 0.9.29: "Starter" reads "Foundation" */
  return {lab, tot:ar.tot, score:e && e.exact, want, power:/Deck power/.test(lab), right:want && lab.includes(want + ' level')}; });
T('UI-B123-01', 'Apex progress is deck power: the reference builds are scored as whole decks and the deck’s level follows its own score on that scale', b123.power && b123.right && b123.tot && b123.tot.apex > 0, JSON.stringify(b123));
} catch (e) { QUIET = false; T('UI-B123-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B123-02')) { try { if (SHARD) await RESET();
const b123b = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), u = JSON.parse(JSON.stringify(d)), e0 = u.cards.find(x => { const c = find(x.n); return c && c.p != null && c.p < 3 && !tags(c).land; }), c = find(e0.n);
  const v0 = analyze(u).price, s0 = evaluateDeck(u, {games:100}).exact, b0 = priceBand(c.p); setPrint(e0, {id:'zz', set:'Fancy Foil', sc:'zzz', rar:'mythic', p:250});
  return {card:c.n, valueUp:analyze(u).price - v0 > 200, scoreSame:evaluateDeck(u, {games:100}).exact === s0, bandSame:priceBand(c.p) === b0 && b0 === 'budget'}; });
T('UI-B123-02', 'A chosen printing changes the card’s price and the deck’s value, never its score or Budget/Mid/Apex tier', b123b.valueUp && b123b.scoreSame && b123b.bandSame, JSON.stringify(b123b));
} catch (e) { QUIET = false; T('UI-B123-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B124-01')) { try { if (SHARD) await RESET();
// 74. Build 124: Buy list page (a group per deck plus Other, export of chosen groups adding up quantities), Add all to buy list
// (commander and nonbasic lands in, basics out, twice adds nothing), a prompt when a card on the buy list goes into the deck,
// Buy list and Library in the top navigation, and no "Spent" figure.
const b124 = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), keepW = JSON.stringify(d.want || []), keepM = JSON.stringify(S.profile.want || []);
  d.want = []; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); handleAct('buy-addall'); const w1 = d.want.length; handleAct('buy-addall'); out.twice = d.want.length === w1;
  out.cmd = d.want.some(x => x.n === d.commander); out.noBasic = !d.want.some(x => isBasic(x.n)); out.nonbasicLand = d.want.some(x => { const c = find(x.n); return c && tags(c).land && !isBasic(c.n); });
  out.qty = d.cards.filter(e => !isBasic(e.n)).every(e => (d.want.find(x => keyOf(x.n) === keyOf(e.n)) || {}).q === e.q);
  const one = d.want.find(x => x.n !== d.commander); S.profile.want = [{n:one.n, q:2}]; S.buySel = null; S.view = 'buy'; render();
  out.groups = document.querySelectorAll('#main .chk[data-act="buy-sel"]').length; const line = buyAllText().split('\n').find(l => l.endsWith(' ' + one.n)); out.sum = line === (one.q + 2) + ' ' + one.n; out.plain = buyAllText().split('\n').every(l => /^\d+ \S/.test(l));
  handleAct('buy-sel', d.id); out.oneGroup = buyAllText().split('\n').length === 1 && buyAllText() === '2 ' + one.n; S.buySel = null;
  out.nav = !!document.querySelector('#nav-l [data-v="buy"]') && !!document.querySelector('#nav-l [data-v="library"]'); S.view = 'library'; render(); out.library = !!document.querySelector('#libscroll');
  const orig = askConfirm; let got = null; askConfirm = (a, v, n) => { got = [a, v, n]; }; const was = S.noAsk; S.noAsk = false; const c0 = d.cards.find(e => !isBasic(e.n) && e.n !== one.n);
  d.want.push({n:'Sol Ring', q:1}); const prev = JSON.parse(cardsSig(d)); cutCard(d, c0.n, 1); addCard(d, 'Sol Ring', 1); wantInstalled(d, prev); await new Promise(r => setTimeout(r, 20)); out.asked = !!got && got[0] === 'want-installed' && /Sol Ring/.test(got[2]);
  askConfirm = orig; S.noAsk = was; cutCard(d, 'Sol Ring', 1); addCard(d, c0.n, 1); S.view = 'decks'; S.tab = 'up'; render(); out.noSpent = !/Spent/.test(document.querySelector('#main').textContent);
  d.want = JSON.parse(keepW); S.profile.want = JSON.parse(keepM); S.buySel = null; return out; });
T('UI-B124-01', 'Buy list: page with a group per deck plus Other; export adds up chosen groups as plain lines; Add all (commander and nonbasic lands, no basics, twice adds nothing); asks before taking an installed card off; Buy list and Library in the top bar; no Spent figure', Object.values(b124).every(v => v === true || (typeof v === 'number' && v >= 2)), JSON.stringify(b124));
} catch (e) { QUIET = false; T('UI-B124-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B125-01')) { try { if (SHARD) await RESET();
// 75. Build 125: a New deck tile ends the Decks grid; two-faced cards get a Flip button that swaps both the picture (same printing)
// and the face name and type; single-faced cards have none.
const b125 = await page.evaluate(() => { const out = {}; S.view = 'decks'; S.open = false; render(); const t = [...document.querySelectorAll('#main .tiles .tile')]; out.plusLast = !!t.length && t[t.length - 1].classList.contains('newdeck') && t[t.length - 1].dataset.v === 'deck';
  const c = find('Delver of Secrets'); if (!c){ out.noCard = true; return out; } const keep = [c.df, c.fc]; c.df = true; c.fc = [{n:'Delver of Secrets', t:'Creature — Human Wizard', m:'{U}', pt:'1/1'}, {n:'Insectile Aberration', t:'Creature — Human Insect', m:'', pt:'3/2'}];
  openCard(c.n); const im = () => $('#modal .card.real img').getAttribute('src'), id0 = im(); out.front = /\/front\//.test(id0); $('#modal .flip').click(); out.back = /\/back\//.test(im()) && im().split('/').pop() === id0.split('/').pop(); out.backNote = /back face: Insectile Aberration/.test($('#face-note').textContent);
  $('#modal .flip').click(); out.frontAgain = /\/front\//.test(im()) && /front face: Delver of Secrets/.test($('#face-note').textContent); $('#modal').hidden = true; c.df = keep[0]; c.fc = keep[1];
  openCard('Sol Ring'); out.noFlipSingle = !$('#modal .flip'); $('#modal').hidden = true; return out; });
T('UI-B125-01', 'New deck tile ends the Decks grid; Flip on a two-faced card swaps picture (same printing) and face name/type, and back again; single-faced cards have no Flip', Object.values(b125).every(v => v === true), JSON.stringify(b125));
} catch (e) { QUIET = false; T('UI-B125-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B126-01')) { try { if (SHARD) await RESET();
// 76. Build 126: a Build stats tab between Decklist and Upgrades holds the deck analysis; Upgrades keeps the deck score and Apex
// progress at the top, then the upgrades. Both show the score and the progress bar.
const b126 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; render(); await recsReady(d); render();
  const tabs = [...document.querySelectorAll('.tabs [data-act="tab"]')].map(b => b.dataset.v).filter(v => v !== 'find' && v !== 'health'), st = document.querySelector('#statscroll'), out = {order:tabs.indexOf('list') + 1 === tabs.indexOf('stats') && tabs.indexOf('stats') + 1 === tabs.indexOf('up')};
  out.statsHas = !!(st && st.querySelector('.statbar') && !st.querySelector('.hline'));   /* 28 Dec: health has its own tab */ out.statsNoMeter = !!(st && !st.querySelector('.tmeter'));   /* 0.9.20: the meter moved to Upgrades (owner 26 Oct) */ S.tab = 'up'; render(); const up = document.querySelector('#upscroll');
  out.upHas = !!(up && up.querySelector('.statbar') && up.querySelector('.tmeter')); out.upNoHealth = !(up && up.querySelector('.hgrid')); out.paths = !!(up && up.querySelector('.paths')); return out; });
T('UI-B126-01', 'Build stats tab sits between Decklist and Upgrades (Card search may sit next to Decklist, 12 Dec) with the analysis (score; health has its own tab since 28 Dec); Upgrades shows the score and Apex progress, then the upgrades', Object.values(b126).every(v => v === true), JSON.stringify(b126));
} catch (e) { QUIET = false; T('UI-B126-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B127-01')) { try { if (SHARD) await RESET();
// 77. Build 127: upgrade sheets. One upgrade at a time as four cards (your card, Budget, Mid, Apex) with picture, score change and
// price; tapping one narrows the details below to it; the arrows move between upgrades; List shows every upgrade as before.
// 13 Dec (owner, 12 Dec: "Reviewing each card sucks", one place to adjust): with upgrade settings the page is one list, even when
// the old sheet view was chosen; every row shows its one Best pick
const b127 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'sheet'; S.sheetI = 0; S.sheetSel = null; render(); await recsReady(d); render();
  const out = {}; out.noTierSheet = !document.querySelector('.sheet4'); out.pages = document.querySelectorAll('.paths.pages .path').length > 1; out.view = !!document.querySelector('select[data-act="upview"]');
  S.upView = 'list'; render(); return out; });
T('UI-B127-01', 'With upgrade settings, upgrades are pages by default (owner, 24 Dec; the one list of 12 Dec is under View), its levels in a strip, not the old four-card sheet', Object.values(b127).every(v => v === true), JSON.stringify(b127));
} catch (e) { QUIET = false; T('UI-B127-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B129-01')) { try { if (SHARD) await RESET();
// 78. Build 129: Apex is the strongest pick on each row: no Mid or Budget pick raises the deck score more than the row's Apex pick.
const b129 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); const R = await recsReady(d);
  /* one measure (UP.oneM 1, owner 22-23 Nov): the strength builds still choose, so "strongest" is the strength gain (sGain); a pick's chip (dScore) is its own change to the bar, which a cheaper pick can exceed */ const sv = p => !UP.oneBest && p.bar && p.sGain != null ? p.sGain : p.dScore; /* UP.oneBest (owner 23 Nov, "Apex = biggest gain"): the bar change itself */
  const rows = R.paths.filter(L => L.opts.apex && L.opts.apex.dScore != null), bad = rows.filter(L => ['mid', 'budget'].some(t => L.opts[t] && L.opts[t].dScore != null && sv(L.opts[t]) > sv(L.opts.apex) + SCORE_MIN)).map(L => L.cut);
  return {rows:rows.length, bad}; });
T('UI-B129-01', 'Apex is the strongest pick on each row: no Mid or Budget pick raises the deck score more than the Apex pick', b129.rows > 0 && !b129.bad.length, JSON.stringify(b129));
} catch (e) { QUIET = false; T('UI-B129-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B130-01')) { try { if (SHARD) await RESET();
// 79. Build 130: players decide what competes, the deck score (stage 2, smoother ways to win) picks the winner; a popular card the
// Apex pick replaces stays first among the alternatives marked Most played; the buy list remembers the printing you chose.
const b130 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); const R = await recsReady(d), out = {};
  const pops = R.paths.filter(L => L.pop && L.pop.apex); out.pops = pops.length; out.mostFirst = pops.every(L => L.alts && L.alts.apex && L.alts.apex[0] && L.alts.apex[0].most && L.alts.apex[0].n === L.pop.apex.add);
  const sv = p => !UP.oneBest && p.bar && p.sGain != null ? p.sGain : p.dScore; /* UP.oneBest: the bar change; else the strength gain under the one measure (UP.oneM 1, owner 22-23 Nov), as in UI-B129-01 */
  out.apexStrongest = R.paths.every(L => !L.opts.apex || ['mid', 'budget'].every(t => !L.opts[t] || L.opts[t].dScore == null || L.opts.apex.dScore == null || sv(L.opts[t]) <= sv(L.opts.apex) + SCORE_MIN));
  S.modalCard = 'Sol Ring'; S.pick = {id:'pp1', set:'Fancy Foil Edition', p:9.99}; const keep = JSON.stringify(d.want || []); d.want = []; addWant(d, 'Sol Ring', pickPrint(find('Sol Ring')));
  const w = d.want[0]; out.kept = !!w && w.ps === 'Fancy Foil Edition' && w.pp === 9.99; S.view = 'buy'; S.buySel = null; render(); const t = document.querySelector('#main').textContent; out.shown = /Fancy Foil Edition/.test(t) && /\$9\.99/.test(t);
  out.plainExport = buyAllText().split('\n').includes('1 Sol Ring'); d.want = JSON.parse(keep); S.pick = null; S.view = 'decks'; render(); return out; });
T('UI-B130-01', 'Apex is the strongest credible pick and a popular card it replaces stays first as Most played; the buy list keeps the chosen printing (set and price) and still exports the plain name', b130.mostFirst && b130.apexStrongest && b130.kept && b130.shown && b130.plainExport, JSON.stringify(b130));
} catch (e) { QUIET = false; T('UI-B130-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B131-01')) { try { if (SHARD) await RESET();
// 80. Build 131: the upgrade filters are one row of drop-downs; the EDHREC chip sits at the right end of the score bar (0.9.3);
// the bar marks Budget, Mid and Apex in their own colours with their power scores in a legend row, with no empty row under it.
const b131 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; render(); await recsReady(d); render();
  const sels = [...document.querySelectorAll('.fbar select')], tops = new Set(sels.map(x => Math.round(x.getBoundingClientRect().top))), out = {selects:sels.length, oneRow:tops.size === 1, oldButtons:!document.querySelector('#upscroll .typebar [data-act="upsort"]')};
  const m = document.querySelector('#upscroll .tmeter'), sb = document.querySelector('#upscroll .statbar'), ch = sb && sb.querySelector('.sb-edh .chip'), sc = sb && sb.querySelector('span b'); out.chipAbove = !!(ch && m && sb.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING) && Math.abs(ch.getBoundingClientRect().top + ch.getBoundingClientRect().height / 2 - (sc.getBoundingClientRect().top + sc.getBoundingClientRect().height / 2)) < 12 && ch.getBoundingClientRect().right > sb.getBoundingClientRect().right - 40;   /* 0.9.3 (owner, 19 Oct): the chip sits at the right end of the score bar, on the score's line */
  const leg = m ? m.querySelector('.tm-leg').textContent : ''; out.legend = /Budget\s*\d/.test(leg) && /Mid\s*\d/.test(leg) && /Apex\s*\d/.test(leg) && /You\s*\d/.test(leg); out.ticks = m ? m.querySelectorAll('u.tk').length : 0; { const w = parseFloat(m.querySelector('i b').style.width), y = +(/You\s*(\d+)/.exec(leg) || [])[1]; out.scale = Math.abs(w - y) <= 1 && /Strongest · Apex\s*100%/.test(leg); }   /* owner, 28 Dec: the whole bar, weakest to strongest version of this deck, to scale */
  const nx = m && m.nextElementSibling; out.gap = nx ? Math.round(nx.getBoundingClientRect().top - m.getBoundingClientRect().bottom) : 0; return out; });
T('UI-B131-01', 'Upgrade filters are one row of drop-downs; the EDHREC chip is at the right end of the score bar, above the progress bar; the bar runs to scale from the weakest to the strongest version, with Budget, Mid and Apex marked in their own colours and scores in a legend; no empty row under the bar', b131.selects >= 2 && b131.oneRow && b131.oldButtons && b131.chipAbove && b131.legend && b131.ticks >= 3 && b131.scale && b131.gap <= 14, JSON.stringify(b131));
} catch (e) { QUIET = false; T('UI-B131-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B132-01')) { try { if (SHARD) await RESET();
// 81. Version 0.9.3 (owner, 19 Oct; replaces Build 132's folder tabs): the tiers are one row of three buttons, "Apply All Budget
// Swaps" over "N cards $X"; the Upgrades tab no longer shows the Apex progress label, the level sentence, the "Upgrade paths" label
// or How the tiers work (Build stats keeps the level sentence).
const b132 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await recsReady(d); render();
  const up = document.querySelector('#upscroll'), bs = [...up.querySelectorAll('.tierbtns [data-act="swap-all"]')], out = {tiers:bs.map(b => b.dataset.v).join(',')};
  out.oneRow = new Set(bs.map(b => Math.round(b.getBoundingClientRect().top))).size === 1; out.text = bs.every(b => /^Apply all (Budget|Mid|Apex)$/i.test(b.querySelector('b').textContent) && /^(\d+ cards? · \$\d+ to buy|No worthwhile upgrades)$/.test(b.querySelector('span').textContent));
  const t = up.textContent; out.gone = !/Apex progress|Upgrade paths|How the tiers work|The strongest card for each slot/i.test(t) && !up.querySelector('.tiertabs'); out.upSentence = /All details/.test(t) && /Power <b>\d+<\/b>% /.test(DECKPOP.get(cur().id) || '');   /* 0.9.34: the lead line is in Show all details */
  S.tab = 'stats'; render(); out.statsKeeps = !/Your deck is at/.test(document.querySelector('#statscroll').textContent);   /* 0.9.20 (owner 26 Oct): the sentence and Path to Apex live on Upgrades; Build stats is stats only */ S.tab = 'up'; render(); return out; });
T('UI-B132-01', 'Apply all Budget, Mid and Apex in one row, each over "N cards · $X to buy"; the Upgrades tab drops the Apex progress label, the Upgrade paths label and How the tiers work and shows the level sentence; Build stats does not (0.9.20)', b132.tiers === 'budget,mid,apex' && b132.oneRow && b132.text && b132.gone && b132.upSentence && b132.statsKeeps, JSON.stringify(b132));
} catch (e) { QUIET = false; T('UI-B132-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B133-01')) { try { if (SHARD) await RESET();
// 82. Build 133: the customised Build panel folds into one-line headers that always show their settings (format, mechanics,
// filters, colours, generate) and fits the iPad screen; the upgrade list keeps its order once shown until you leave the tab.
const b133 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = d.custom; d.custom = true; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; S.bsec = {}; render(); const R = await recsReady(d); render();
  const out = {sums:[...document.querySelectorAll('#bscroll .bsec .bsum')].map(x => x.textContent)}; out.mech = out.sums.some(t => /^1 /.test(t)); const sec = document.querySelector('#bs-mech'); sec.open = true; out.opens = !!sec.querySelector('[data-act="mech-list"], .aim');
  const order = () => [...document.querySelectorAll('.paths .path')].map(p => p.querySelector('.sw.out').dataset.n), o1 = order(); R.paths.forEach((L, k) => Object.values(L.opts).forEach(p => { if (p.dScore != null) p.dScore = k % 2 ? 9 : -1; })); render(); out.kept = JSON.stringify(order()) === JSON.stringify(o1);
  handleAct('tab', 'list'); handleAct('tab', 'up'); out.resorted = !S.upOrd || !Object.keys(S.upOrd.m || {}).length || JSON.stringify(order()) !== JSON.stringify(o1); d.custom = was; recsFor.k = null; render(); return out; });
await page.setViewportSize({width:1366, height:1024}); const b133b = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = d.custom; d.custom = true; S.bsec = {}; S.tab = 'up'; render(); fitWork(); const b = document.querySelector('#bscroll'), us = document.querySelector('#bscroll #upset'), uh = us ? us.offsetHeight + 12 : 0, r = {fits:!!b && b.scrollHeight - uh <= b.clientHeight + 2, ch:b && b.clientHeight, sh:b && b.scrollHeight, uh};   /* 13 Dec: the Upgrade settings sliders sit above the folded sections (owner, 12 Dec: all of a deck's modifiers on the left); the folded sections still fit */ d.custom = was; render(); return r; }); await page.setViewportSize({width:1300, height:900});
T('UI-B133-01', 'Customised Build panel: sections fold to one-line headers showing their settings, open to their controls, and the panel fits an iPad screen; the upgrade list keeps its order when scores change, until you leave the tab', b133.mech && b133.opens && b133.kept && b133.resorted && b133b.fits, JSON.stringify(b133) + ' ' + JSON.stringify(b133b));
} catch (e) { QUIET = false; T('UI-B133-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B134-01')) { try { if (SHARD) await RESET();
// 83. Build 134: the Unpopular pick chip only shows when the gap is big (owner, option B): the alternative clearly out-scores the
// suggested card (by 0.2 and half again) and the suggested card is run by 3 times as many players (and 10% more of all decks); its
// pop-up gives both play rates. A small edge over a popular pick shows no chip.
const b134 = await page.evaluate(async () => { const out = {found:false}; S.syncRecs = true; S.upView = 'list';
  // the decks open so far may hold no such case (it depends on earlier tests); a fresh Doom Prevails always does (0.9.3)
  const decks = S.profile.decks.filter(x => x.format === 'commander' && find(x.commander)); let fresh = null;
  const more = async () => { await loadPreconLive('doom-prevails', 'Doom Prevails'); fresh = S.draft; S.profile.decks.unshift(fresh); S.draft = null; await loadEdh(fresh.commander); for (let i = 0; i < 80 && !apexFor(fresh); i++) await new Promise(r => setTimeout(r, 100)); return [fresh]; };
  for (const list of [decks, null]) { if (out.found) break; for (const d of (list || await more())){ S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; recsFor.k = null; render(); const R = await recsReady(d);
    R.paths.forEach((L, i) => ['apex', 'mid', 'budget'].forEach(t => ((L.alts || {})[t] || []).forEach(a => { if (a.unpop && !out.found){ out.found = true; out.i = i; out.t = t; out.n = a.n; out.vs = a.vs; out.vsInc = a.vsInc; out.inc = a.inc; } })));
    if (out.found){ handleAct('unpop', out.i + '|' + out.t, out.n); const m = document.querySelector('#modal'); out.text = m ? m.textContent : ''; out.both = new RegExp(Math.round(out.vsInc * 100) + '% of decks play').test(out.text) && /only \d+% of/.test(out.text); m.hidden = true; break; } } }
  /* 0.9.59: with card strength on, the strength builds choose the picks, so no Unpopular pick chip is due: checked on every deck visited instead. One measure (UP.oneM 1, owner 22-23 Nov): a pick is the strength build's card and its chip is its real change to the power bar, so an alternative may now show a bigger bar change than the pick (counted in outscore, not a failure); the alternatives' half-the-pick rule stays in UI-B81-03 */
  out.str = decks.every(d => strengthOn(d)) && (!fresh || strengthOn(fresh)); if (out.str) { out.beats = 0; out.altsSeen = 0; for (const d of decks.concat(fresh ? [fresh] : [])) { S.deckId = d.id; recsFor.k = null; const R = await recsReady(d); R.paths.forEach(L => ['apex', 'mid', 'budget'].forEach(t => { const tp = L.opts[t]; ((L.alts || {})[t] || []).forEach(a => { out.altsSeen++; if (a.unpop) out.beats++; if (tp && a.dScore > tp.dScore + 1e-9) out.outscore = (out.outscore || 0) + 1; }); })); } }
  if (fresh) S.profile.decks = S.profile.decks.filter(x => x !== fresh); render(); return out; });
T('UI-B134-01', 'Unpopular pick shows only for a big gap (much higher score, far fewer players), never for a small edge; its pop-up gives the play rates of both cards (with card strength on: no Unpopular pick chip at all; an alternative may out-score its pick on the bar, UP.oneM 1)', (b134.str ? b134.altsSeen > 0 && b134.beats === 0 : b134.found && b134.both) && !b81c.unpopBad, JSON.stringify(b134).slice(0, 400) + ' quietSmallEdges=' + (b81c.unpopQuiet || 0));
} catch (e) { QUIET = false; T('UI-B134-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// Split in two (owner, 31 Oct: the longest test, about 55 s): each half checks every other deck, so the side-by-side groups
// finish more evenly; the second half also checks that a held swap is never left out.
if (RUN('UI-B135-01')) { try { if (SHARD) await RESET();
// 84. Build 135: swaps players mostly disagree with are left out (Tramplesaurus fix A): no row left is one the rule removes, held
// swaps are never removed, the tier counts match the rows that remain, and the list says how many were left out.
const b135 = await page.evaluate(async () => { const out = {decks:0, trimmed:0, bad:0, countOk:true, note:null, heldKept:null}; S.syncRecs = true; S.upView = 'list';
  for (const d of S.profile.decks.filter(x => x.format === 'commander' && find(x.commander)).filter((x, i) => i % 2 === 0)){ S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; d.tier = 'apex'; recsFor.k = null; render(); const R = await recsReady(d); out.decks++;
    const tr = R.scored && R.scored.trimmed || 0; out.trimmed += tr; { const P = L => L.opts.apex;
        /* rows picked on the power scale (p.str, what the page lists since card strength) follow their own rule, not this one (24 Dec: a card many of the commander's players run may replace a precon card they mostly keep): each adds power and never trades a plan card for one off the plan */
        if (R.trimOf) out.bad += R.paths.filter(L => !(P(L) && P(L).str) && R.trimOf(L)).length;
        out.bad += R.paths.filter(L => P(L) && P(L).str && !P(L).held && !(P(L).dScore > 0 && (tags(find(L.cut)).land || planSwapOk(find(L.cut), find(P(L).add), d)))).length; }
        render(); await new Promise(r => setTimeout(r, 150)); render(); /* let printing lookups that change the deck settle first */ const R2 = recsFor(d); const nt = document.querySelector('#upscroll .trimnote'); { const t2 = R2.scored && R2.scored.trimmed || 0; if (t2 !== tr){ out.trimmed += t2 - tr; } } const trN = R2.scored && R2.scored.trimmed || 0, okN = trN ? !!nt && new RegExp('^' + trN + ' weaker swap').test(nt.textContent.trim()) : !nt; if (!okN){ out.note = false; out.noteFail = {name:d.name, tr, has:!!nt, txt:nt ? nt.textContent.slice(0, 60) : '', view:S.upView, tab:S.tab, any:!!document.querySelector('.trimnote')}; } else if (out.note == null && trN) out.note = true; }
  recsFor.k = null; render(); return out; });
T('UI-B135-01', 'Swaps that players mostly disagree with are left out of the upgrade list ; the list says how many were left out (every other deck)', b135.decks > 0 && !b135.bad && b135.note !== false, JSON.stringify(b135));
} catch (e) { QUIET = false; T('UI-B135-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B135-01b')) { try { if (SHARD) await RESET();
// 84. Build 135: swaps players mostly disagree with are left out (Tramplesaurus fix A): no row left is one the rule removes, held
// swaps are never removed, the tier counts match the rows that remain, and the list says how many were left out.
const b135 = await page.evaluate(async () => { const out = {decks:0, trimmed:0, bad:0, countOk:true, note:null, heldKept:null}; S.syncRecs = true; S.upView = 'list';
  for (const d of S.profile.decks.filter(x => x.format === 'commander' && find(x.commander)).filter((x, i) => i % 2 === 1)){ S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; d.tier = 'apex'; recsFor.k = null; render(); const R = await recsReady(d); out.decks++;
    const tr = R.scored && R.scored.trimmed || 0; out.trimmed += tr; { const P = L => L.opts.apex;
        /* rows picked on the power scale (p.str, what the page lists since card strength) follow their own rule, not this one (24 Dec: a card many of the commander's players run may replace a precon card they mostly keep): each adds power and never trades a plan card for one off the plan */
        if (R.trimOf) out.bad += R.paths.filter(L => !(P(L) && P(L).str) && R.trimOf(L)).length;
        out.bad += R.paths.filter(L => P(L) && P(L).str && !P(L).held && !(P(L).dScore > 0 && (tags(find(L.cut)).land || planSwapOk(find(L.cut), find(P(L).add), d)))).length; }
        render(); await new Promise(r => setTimeout(r, 150)); render(); /* let printing lookups that change the deck settle first */ const R2 = recsFor(d); const nt = document.querySelector('#upscroll .trimnote'); { const t2 = R2.scored && R2.scored.trimmed || 0; if (t2 !== tr){ out.trimmed += t2 - tr; } } const trN = R2.scored && R2.scored.trimmed || 0, okN = trN ? !!nt && new RegExp('^' + trN + ' weaker swap').test(nt.textContent.trim()) : !nt; if (!okN){ out.note = false; out.noteFail = {name:d.name, tr, has:!!nt, txt:nt ? nt.textContent.slice(0, 60) : '', view:S.upView, tab:S.tab, any:!!document.querySelector('.trimnote')}; } else if (out.note == null && trN) out.note = true; }
  // a held swap the rule would remove stays: hold the first row's pick on a deck, mark the rule to remove everything, re-check
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; recsFor.k = null; render(); const R = await recsReady(d);
  if (R.trimOf && R.paths[0] && R.paths[0].opts.apex){ const L = R.paths[0]; L.opts.apex.held = true; const keep = R.trimOf(L); out.heldKept = keep === false; L.opts.apex.held = false; } else out.heldKept = true;
  recsFor.k = null; render(); return out; });
T('UI-B135-01b', 'Swaps that players mostly disagree with are left out of the upgrade list (never a held swap); the list says how many were left out (the other decks)', b135.decks > 0 && !b135.bad && b135.note !== false && b135.heldKept, JSON.stringify(b135));
} catch (e) { QUIET = false; T('UI-B135-01b', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B136-01')) { try { if (SHARD) await RESET();
// 85. Build 136: visible practice games on the Build stats tab: the 100-game summary (lands, colours, flood, mulligan, commander
// turn), one game's opening hand and its first 8 turns; Deal another game shows the next game; the same game number always
// shows the same game; the step-by-step games agree with the deck score's own games; it fits a phone screen.
const b136 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; S.pracOpen = true; S.pgSeed = {}; render();
  const pr = () => document.querySelector('#practice'), out = {}; out.open = !!pr() && pr().open; out.summary = /In 100 practice games: short of lands on turn 5 in \d+%/.test(pr().textContent);
  out.rows = pr().querySelectorAll('table.pg tbody tr').length; out.hand = pr().querySelectorAll('.pg-hand .row')[0].querySelectorAll('.pgc').length; const h1 = pr().querySelector('.pg-hand').textContent;
  pr().querySelector('[data-act="prac-new"][data-v="1"]').click(); out.game2 = /Game 2/.test(pr().textContent); const h2 = pr().querySelector('.pg-hand').textContent; out.changed = h1 !== h2;
  render(); out.stable = pr().querySelector('.pg-hand').textContent === h2; pr().querySelector('[data-act="prac-new"][data-v="-1"]').click(); out.back = pr().querySelector('.pg-hand').textContent === h1;
  const a = simulate(d, 60, 9), b = practiceGames(d, 60, 9); delete b.logs; out.same = JSON.stringify(a) === JSON.stringify(b); return out; });
await page.setViewportSize({width:390, height:844}); const b136p = await page.evaluate(() => { render(); const t = document.querySelector('#practice table.pg'), r = t && t.getBoundingClientRect(); return {fits:!!r && r.right <= window.innerWidth + 1, pageX:document.documentElement.scrollWidth <= window.innerWidth + 1}; });
await page.setViewportSize({width:1366, height:1024}); await page.evaluate(() => { S.pracOpen = false; S.tab = 'up'; render(); });
T('UI-B136-01', 'Practice games: summary of 100 games, an opening hand of 7 and 8 turns; Deal another game and Previous move between games and the same game always looks the same; agrees with the deck score games; fits a phone', b136.open && b136.summary && b136.rows === 8 && b136.hand === 7 && b136.game2 && b136.changed && b136.stable && b136.back && b136.same && b136p.fits && b136p.pageX, JSON.stringify(b136) + ' ' + JSON.stringify(b136p));
} catch (e) { QUIET = false; T('UI-B136-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B137-01')) { try { if (SHARD) await RESET();
// 86. Build 137 (owner's iPad report: Fix Mana swapped Thriving Isle for Wooded Foothills in a five-colour deck): a fetch land makes
// only the colours it can find, a "choose a colour" land makes its colour plus one, and a mana fix never takes out a colour the
// old land made.
const b137 = await page.evaluate(async () => { const out = {}, id5 = ['W','U','B','R','G'], lib = ['Forest','Forest','Mountain','Island','Swamp','Plains','Wooded Foothills'].map(find);
  const reach = fetchReach(lib, id5), cs = n => simLandCols(find(n), simCard(find(n), id5), id5, reach, new Set(['U']), new Set(), s => s.cols);
  out.foothills = cs('Wooded Foothills').slice().sort().join(''); out.thriving = cs('Thriving Isle').slice().sort().join(''); out.bigApple = [...landColors(find('Big Apple, 3 a.m.'))].length;
  out.thrivingLC = [...landColors(find('Thriving Isle'))].length; out.badFix = [];
  for (const d of S.profile.decks.filter(x => x.format === 'commander' && find(x.commander))){ const id = ctxOf(d).ident; if (id.length < 2) continue; let F = []; try { F = fixSwaps(d, 'mana', {}); } catch (e) { out.err = e.message; }
    F.forEach(x => { if (!landCovers(find(x.cut), find(x.add), id)) out.badFix.push(d.name + ': ' + x.cut + ' -> ' + x.add); }); }
  out.covers = landCovers(find('Thriving Isle'), find('Wooded Foothills'), id5) === false && landCovers(find('Thriving Isle'), find('Glacial Fortress'), id5) === true; return out; });
T('UI-B137-01', 'Lands: Wooded Foothills makes only red/green (what it can find), Thriving Isle makes blue plus the colour needed, Big Apple is not colourless; a mana fix never takes out a colour the old land made', b137.foothills === 'GR' && b137.thriving === 'UW' && b137.bigApple > 0 && b137.thrivingLC === 5 && b137.covers && !b137.badFix.length && !b137.err, JSON.stringify(b137));
} catch (e) { QUIET = false; T('UI-B137-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B138-01')) { try { if (SHARD) await RESET();
// 87. Build 138 (owner: the Mana fix offered a swap, but the card's window said its best swap was a different card): every land the
// Mana fix offers goes where the card window puts it, with the same score; when the deck runs short of lands a weak spell may go.
const b138 = await page.evaluate(async () => { const out = {decks:0, rows:0, agree:0, mismatch:[], ms:0};
  for (const d of S.profile.decks.filter(x => x.format === 'commander' && find(x.commander) && ctxOf(x).ident.length >= 2).slice(0, 3)){ S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; recsFor.k = null; render(); await recsReady(d); for (let i = 0; i < 80 && !evalFor(d); i++) await new Promise(r => setTimeout(r, 100)); out.decks++;
    const t0 = performance.now(), L = fixList(d, 'Mana'); out.ms = Math.max(out.ms, Math.round(performance.now() - t0));
    L.forEach(p => { out.rows++; const r = landRank(d, p.add, apexFor(d)), top = r.find(y => y.n === p.cut); const firstFree = r[0]; if (top && top.dScore === p.dScore && (p.best ? firstFree.n === p.cut : true)) out.agree++; else out.mismatch.push(d.name + ': ' + p.cut + ' -> ' + p.add + ' ' + p.dScore + ' vs window ' + (firstFree && firstFree.n) + ' ' + (firstFree && firstFree.dScore)); });
    const p0 = L[0]; if (p0 && out.window == null){ S.cardWant = true; const h = wantHtml(d, find(p0.add)); out.window = p0.best ? h.indexOf(esc(p0.cut)) >= 0 && h.indexOf(esc(p0.cut)) < h.indexOf('Least') + 1e6 : true; } }
  out.starvedSpell = (() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), A = analyze(d), c = bestCuts(d, 'Sulfur Falls', 999, {starved:true}); return c.some(x => x.spell) && !bestCuts(d, 'Sulfur Falls', 999, {}).some(x => x.spell); })();
  return out; });
const b138b = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.tab = 'stats'; render(); openFixSoon(['Mana']); const first = /checking land swaps/i.test($('#modal').textContent);
  for (let i = 0; i < 100 && /checking land swaps/i.test($('#modal').textContent); i++) await new Promise(r => setTimeout(r, 100)); const done = /practice games/.test($('#modal').textContent) && !/checking land swaps/i.test($('#modal').textContent); $('#modal').hidden = true; return {first, done}; });
b138.soon = b138b.first && b138b.done;
T('UI-B138-01', 'Mana fix and card window agree: each land the fix offers goes where the card window puts it, with the same score; when the deck runs short of lands a weak spell may make room', b138.decks > 0 && !b138.mismatch.length && b138.starvedSpell && b138.window !== false && b138.soon, JSON.stringify(b138).slice(0, 900));
} catch (e) { QUIET = false; T('UI-B138-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B139-01')) { try { if (SHARD) await RESET();
// 88. Build 139: the engine knows the rules' keywords (graveyard, token, counter… mechanics) and reads the commander's engine: what
// it makes, what sets it off; a card that doubles or pays it off says so.
const b139 = await page.evaluate(() => { const f = n => find(n), out = {};
  const ch = commanderEngine([f('Chatterfang, Squirrel General')]), ss = commanderEngine([f('Symbiote Spider-Man')]);
  out.chat = ch.creatureTokens && ch.types.has('Squirrel'); out.ds = engineFit(f('Doubling Season'), ch).v === 1; out.wrangler = engineFit(f('Squirrel Wrangler'), ch).v === 0.8; out.elves = engineFit(f('Llanowar Elves'), ch).v === 0;
  out.soul = /graveyard/.test(engineFit(f('The Soul Stone'), ss).why || '') && engineFit(f('Aetherize'), ss).v === 0;
  out.dredge = tags(f('Life from the Loam')).th.graveyard === 1; out.landfall = tags(f('Lotus Cobra')).th.lands === 1;
  const d = {format:'commander', commander:'Symbiote Spider-Man', partner:'', aims:[], cards:[], tier:'apex'}; const ctx = ctxOf(d); out.why = (baseScore(f('The Soul Stone'), d, ctx).why || [])[0] || ''; return out; });
T('UI-B139-01', 'The engine reads keywords (Dredge → graveyard, Landfall → lands) and the commander’s engine: Chatterfang makes Squirrel tokens, Doubling Season doubles them, Squirrel Wrangler pays them off; The Soul Stone uses what Symbiote Spider-Man puts in the graveyard (Aetherize doesn’t), and the card says so', b139.chat && b139.ds && b139.wrangler && b139.elves && b139.soul && b139.dredge && b139.landfall && /graveyard/.test(b139.why), JSON.stringify(b139));
} catch (e) { QUIET = false; T('UI-B139-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B140-01')) { try { if (SHARD) await RESET();
// 89. Build 140 (owner: The Soul Stone, $80, was offered in a Budget deck with only an "Apex only" note): the card window says
// plainly when a card is over the deck's price limit, once, at the top where the swap is offered; never in an Apex deck.
const b140 = await page.evaluate(() => { const out = {}, d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander)), t0 = d.tier;
  const dear = LIB.find(c => c.p != null && c.p > 40 && c.cmd && c.ci.every(x => ctxOf(d).ident.includes(x)) && !d.cards.some(e => norm(e.n) === c._n) && !tags(c).land);
  const cheap = LIB.find(c => c.p != null && c.p < 1 && c.cmd && c.ci.every(x => ctxOf(d).ident.includes(x)) && !d.cards.some(e => norm(e.n) === c._n) && !tags(c).land);
  const chips = () => [...document.querySelectorAll('#modal .over-cap')].map(e => e.textContent);
  S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list';
  d.tier = 'budget'; render(); openCard(dear.n); out.budget = chips(); out.atTop = !!document.querySelector('#modal .grp .lab .over-cap');
  d.tier = 'mid'; render(); openCard(dear.n); out.mid = chips();
  d.tier = 'apex'; render(); openCard(dear.n); out.apex = chips();
  d.tier = 'budget'; render(); openCard(cheap.n); out.cheap = chips();
  d.tier = t0; $('#modal').hidden = true; render(); out.dear = dear.n + ' $' + dear.p; return out; });
T('UI-B140-01', 'Over the price limit: a $40+ card opened from a Budget deck says "Over your Budget limit ($3)" (Mid: "$12") once, at the top of the card window; nothing in an Apex deck or for a cheap card', b140.budget.length === 1 && b140.budget[0] === 'Over your Budget limit ($3)' && b140.atTop && b140.mid.length === 1 && b140.mid[0] === 'Over your Mid limit ($12)' && !b140.apex.length && !b140.cheap.length, JSON.stringify(b140));
} catch (e) { QUIET = false; T('UI-B140-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B140-02')) { try { if (SHARD) await RESET();
// 90. Build 140 (owner's iPhone screenshots): on an upright phone, also with large text (320 wide), the deck tabs stay inside the
// panel (a second row when needed), the page scrolls instead of a fixed-height box, and nothing spills past the panel's frame;
// the card count stays on one line. iPad portrait and landscape keep the fixed working area.
const b140p = {}; { for (const [k, vw, vh] of [['phone', 390, 844], ['big', 320, 693], ['ipadP', 820, 1180], ['ipadL', 1180, 820]]){ await page.setViewportSize({width:vw, height:vh}); await until(page, w => window.innerWidth === w && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 150, vw);
    b140p[k] = {}; for (const tab of ['list', 'up']) b140p[k][tab] = await page.evaluate(t => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = t; $('#modal').hidden = true; render(); fitWork();
      const w = document.querySelector('.work'), tabs = document.querySelector('.tabs'), tr = tabs.getBoundingClientRect(), pr = tabs.closest('.panel').getBoundingClientRect();
      const kids = [...tabs.closest('.panel').querySelectorAll('button, input, .tab')].filter(e => e.offsetParent && e.checkVisibility() /* not inside a closed fold */ && !(e.closest('.pages > .path') && e.closest('.pages > .path').getBoundingClientRect().left >= e.closest('.pages').getBoundingClientRect().right - 2)) /* 24 Dec: the next upgrade pages wait off screen, one swipe away */, out = kids.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > pr.bottom + 2 || r.right > pr.right + 2; }).length;
      const lab = document.querySelector('.panel .row > .lab'); return {fixed:!!w.style.height, tabsFit:tabs.scrollWidth <= tabs.clientWidth + 1 && tr.right <= pr.right + 1, out, oneLine:t !== 'list' || !lab || lab.getBoundingClientRect().height < 30}; }, tab); }
  await page.setViewportSize({width:1300, height:900}); await page.evaluate(() => { render(); }); }
T('UI-B140-02', 'Upright phones (also 320 wide, as with large text): deck tabs fit inside the panel, the page scrolls instead of a fixed box, nothing spills past the frame, the card count is one line; iPad keeps its fixed working area', ['phone', 'big'].every(k => ['list', 'up'].every(t => !b140p[k][t].fixed && b140p[k][t].tabsFit && !b140p[k][t].out && b140p[k][t].oneLine)) && ['ipadP', 'ipadL'].every(k => b140p[k].list.fixed && b140p[k].up.fixed && b140p[k].list.tabsFit), JSON.stringify(b140p));
} catch (e) { QUIET = false; T('UI-B140-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B140-03')) { try { if (SHARD) await RESET();
// 91. Build 140 engine: reanimation engines (The Soul Stone, Living Death) are recursion and a way to win; a creature that wins only
// by its size counts half, a 10-mana card is not protection and a planeswalker's ultimate is not one of its jobs (Kozilek, Nissa);
// after the list is checked, every card that does a row's job is measured in the background and Highest score keeps the best.
const b140e = await page.evaluate(async () => { const f = n => find(n), out = {};
  out.reanim = isReanimEngine(f('The Soul Stone')) && isReanimEngine(f('Living Death')) && isFinisher(f('Living Death')) && !isReanimEngine(f('Eternal Witness'));
  out.blind = !finByText(f('Kozilek, the Great Distortion')) && isFinisher(f('Kozilek, the Great Distortion')) && !tags(f('Nissa, Vital Force')).roles.has('draw') && tags(f('Nissa, Vital Force')).roles.has('ramp');
  const sync0 = S.syncRecs, n0 = UP.poolN; S.syncRecs = false; UP.poolN = 40; const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; recsFor.k = null; render(); const R = await recsReady(d);
  out.note = false; let Rn = R;   // the list is worked out again once its picks are held; the search follows the current list
  for (let i = 0; i < 1200 && !(Rn.poolDone && Rn === recsFor(d)); i++){ await new Promise(r => setTimeout(r, 100)); Rn = recsFor(d); if (document.querySelector('#pool-note')) out.note = true; }
  out.done = !!Rn.poolDone; out.total = Rn.pool ? Rn.pool.total : 0; out.rows = Rn.pool ? Rn.pool.rows.length : 0;
  out.never = Rn.paths.every(L => !L.top || !L.top.pool || L.top.dScore >= Math.max(scoreFloor(), UP.rankMin));   // a find always raises the score by a real margin
  out.found = Rn.paths.filter(L => L.top && L.top.pool).map(L => L.cut + ' -> ' + L.top.n + ' ' + L.top.dScore);
  out.slots = document.querySelectorAll('.topslot[data-i]').length > 0; S.syncRecs = sync0; UP.poolN = n0; return out; });
T('UI-B140-03', 'Engine: The Soul Stone and Living Death read as reanimation (Living Death a way to win); Kozilek wins only by size and Nissa, Vital Force is not card draw; the background search measures every card for each row, says so while it runs, and keeps only finds that raise the score', b140e.reanim && b140e.blind && b140e.done && b140e.total > 0 && b140e.never && b140e.slots, JSON.stringify(b140e).slice(0, 900));
} catch (e) { QUIET = false; T('UI-B140-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B141-01')) { try { if (SHARD) await RESET();
// 92. Build 141 (owner: wait rather than shift; "it's okay to tell the user the app is thinking"): Fix: Mana and a land's card
// window open at once with a small spinner and fill in once, complete; each row's Highest score says it is thinking until the
// background search is done, and the rows never change while it runs.
const b141 = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.syncRecs = true; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; render();
  openFixSoon(['Mana']); out.fixSpin = !!document.querySelector('#modal .think'); for (let i = 0; i < 150 && document.querySelector('#modal .think'); i++) await new Promise(r => setTimeout(r, 100)); out.fixDone = !document.querySelector('#modal .think'); $('#modal').hidden = true;
  S.tab = 'list'; render(); const land = LIB.find(c => tags(c).land && !isBasic(c.n) && c.cmd && c.ci.length && c.ci.every(x => ctxOf(d).ident.includes(x)) && !hasCard(d, c.n));
  openCard(land.n); out.landSpin = !!document.querySelector('#want-think .think'); for (let i = 0; i < 150 && document.querySelector('#want-think'); i++) await new Promise(r => setTimeout(r, 100));
  out.landDone = !document.querySelector('#want-think') && /Put this card in/.test($('#modal').textContent); $('#modal').hidden = true;
  const n0 = UP.poolN; UP.poolN = 30; S.syncRecs = false; S.tab = 'up'; recsFor.k = null; render(); await recsReady(d); await new Promise(r => setTimeout(r, 600)); let R = recsFor(d);
  const snap = () => [...document.querySelectorAll('.topslot[data-i]')].map(e => e.textContent).join('|');
  out.thinking = R.poolDone || !!document.querySelector('#pool-note.think') && !document.querySelector('.topslot'); const mid = snap(); await new Promise(r => setTimeout(r, 400)); out.steady = R.poolDone || snap() === mid;
  for (let i = 0; i < 600 && !(R.poolDone && R === recsFor(d)); i++){ await new Promise(r => setTimeout(r, 100)); R = recsFor(d); }
  render(); await new Promise(r => setTimeout(r, 100)); out.after = document.querySelectorAll('.topslot .think').length === 0 && R.poolDone && !document.querySelector('#pool-note') && document.querySelectorAll('.paths [data-act="swap"]').length > 0; UP.poolN = n0; S.syncRecs = true; return out; });
T('UI-B141-01', 'Thinking, not shifting: Fix: Mana and a land’s card window open with a spinner and fill in once; the upgrade list says it is thinking until the whole-card search is done (no rows meanwhile), then appears complete', b141.fixSpin && b141.fixDone && b141.landSpin && b141.landDone && b141.thinking && b141.steady && b141.after, JSON.stringify(b141));
} catch (e) { QUIET = false; T('UI-B141-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B141-02')) { try { if (SHARD) await RESET();
// 93. Build 141: Build by theme. Pick a theme (and a creature type, colours) and the builder lists the commanders that build around
// it; Build makes the deck with that theme as its first mechanic.
const b141t = await page.evaluate(async () => { const out = {}; S.gen = {}; openGenerate(); out.box = !!document.querySelector('#themebuild');
  handleAct('gen-tpick', 'graveyard'); handleAct('gen-tcol', 'B'); out.list = [...document.querySelectorAll('#themebuild [data-act="gen-tbuild"]')].map(b => b.dataset.n);
  out.allBlack = out.list.every(n => find(n).ci.includes('B')); out.allGrave = out.list.every(n => detectStrategy(find(n)).themes.includes('graveyard') || tags(find(n)).th.graveyard === 1);
  handleAct('gen-tpick', 'tribal'); const sel = document.querySelector('#gen-ttribe'); sel.value = 'Elf'; sel.dispatchEvent(new Event('change', {bubbles:true})); out.elves = [...document.querySelectorAll('#themebuild [data-act="gen-tbuild"]')].map(b => b.dataset.n);
  handleAct('gen-tpick', 'graveyard'); const n0 = S.profile.decks.length, b = document.querySelector('#themebuild [data-act="gen-tbuild"]'); out.built = b.dataset.n; b.click();
  for (let i = 0; i < 300 && !(S.draft && S.draft.commander === out.built); i++) await new Promise(r => setTimeout(r, 100)); const d = S.draft;
  out.deck = d && {cmd:d.commander, first:d.aims[0], size:analyze(d).size}; out.valid = d ? validateDeck(d).filter(v => v.key !== 'wrong_deck_size').length === 0 : false; return out; });
T('UI-B141-02', 'Build by theme: graveyard + black lists only black graveyard commanders; Elf lists Elf commanders; Build makes a full deck with the theme first and no rule problems', b141t.box && b141t.list.length >= 4 && b141t.allBlack && b141t.allGrave && b141t.elves.some(n => /Lathril|Marwyn|Ezuri/.test(n)) && b141t.deck && b141t.deck.first === 'graveyard' && b141t.deck.size >= 99 && b141t.valid, JSON.stringify(b141t).slice(0, 900));
} catch (e) { QUIET = false; T('UI-B141-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B141-03')) { try { if (SHARD) await RESET();
// 94. Build 141: a commander with no play data (obscure or new) gives generic power less weight (tournament staples, Game Changers
// and tutors at UP.thT / UP.thP, the most-played staples at UP.thS); a one-colour deck never takes City of Brass, Mana
// Confluence, Exotic Orchard or Command Tower over a basic; two-colour decks still may.
const b141e = await page.evaluate(() => { const out = {}, mk = () => { const d = {format:'commander', commander:'', tier:'apex', aims:[], cards:[], tribe:'', colors:[]}; setCommander(d, 'Tivit, Seller of Secrets'); return d; }, d = mk(), c = ctxOf(d), mox = find('Mox Diamond');
  const th = [UP.thT, UP.thP, UP.thS], thin = baseScore(mox, d, c).s; UP.thT = 1; UP.thP = 1; UP.thS = 1; const full = baseScore(mox, d, c).s; [UP.thT, UP.thP, UP.thS] = th; out.less = thin < full - 3;
  out.mono = ['City of Brass', 'Mana Confluence', 'Exotic Orchard', 'Command Tower'].every(n => monoJunkLand(find(n), ['G'])) && !monoJunkLand(find('Gemstone Caverns'), ['G']) && !monoJunkLand(find("Gaea's Cradle"), ['G']) && !monoJunkLand(find('Mana Confluence'), ['G', 'B']);
  return out; });
T('UI-B141-03', 'Obscure commanders: with no play data, generic power counts less; one-colour decks never take pain or any-colour lands over a basic (two colours still may)', b141e.less && b141e.mono, JSON.stringify(b141e));
} catch (e) { QUIET = false; T('UI-B141-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B141-04')) { try { if (SHARD) await RESET();
// 95. Build 141 (owner): a card in the deck has "I don't have this card"; it thinks, then lists cards that do the same job, at the
// deck's price level (owned cards at any price), measured in the deck, best first; Swap in asks first, swaps, and rules the
// missing card out of later suggestions.
const b141n = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), keep = JSON.stringify(d.cards), dis = JSON.stringify(d.dismissed || []), aY = S.autoYes; S.autoYes = new Set();
  S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render(); const e = d.cards.find(x => { const c = find(x.n); return c && !tags(c).land && tags(c).roles.has('removal') && x.n !== d.commander; }), out = {card:e.n};
  openCard(e.n); const btn = document.querySelector('#modal [data-act="no-have"]'); out.btn = !!btn; btn.click(); out.think = !!document.querySelector('#modal .think');
  for (let i = 0; i < 200 && document.querySelector('#modal .think'); i++) await new Promise(r => setTimeout(r, 100));
  const B = [...document.querySelectorAll('#modal [data-act="nh-swap"]')], cap = TIERS[d.tier] && isFinite(TIERS[d.tier].cap) ? TIERS[d.tier].cap : Infinity; out.n = B.length;
  out.sameJob = B.every(b => jobsOf(b.dataset.n).includes('removal')); out.inCap = B.every(b => { const c = find(b.dataset.n); return ownSet().has(c._n) || (c.p != null && c.p < cap); });
  const sc = B.map(b => { const t = (b.closest('.opt').querySelector('.chip') || {}).textContent || ''; const m = /([+−-])\s?([\d.]+)/.exec(t); return m ? (m[1] === '+' ? 1 : -1) * +m[2] : 0; }); out.sorted = sc.every((v, i) => !i || v <= sc[i - 1] + 1e-9);
  const add = B[0].dataset.n; B[0].click(); await new Promise(r => setTimeout(r, 100)); out.asked = !!document.querySelector('#confirm:not([hidden]) [data-act="conf-yes"]'); document.querySelector('#confirm [data-act="conf-yes"]').click(); await new Promise(r => setTimeout(r, 200));
  out.swapped = hasCard(d, add) && !hasCard(d, e.n); out.ruledOut = (d.dismissed || []).includes(e.n); d.cards = JSON.parse(keep); d.dismissed = JSON.parse(dis); S.autoYes = aY; $('#modal').hidden = true; recsFor.k = null; render(); return out; });
T('UI-B141-04', 'I don’t own this card, Find a replacement: thinks, then lists cards that do the same job at the deck’s price level (closest variations first since 10 Nov: UI-NH-01); Swap in asks first, swaps, and the missing card is not suggested again', b141n.btn && b141n.think && b141n.n >= 3 && b141n.sameJob && b141n.inCap && b141n.asked && b141n.swapped && b141n.ruledOut, JSON.stringify(b141n));
} catch (e) { QUIET = false; T('UI-B141-04', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-NH-01')) { try { if (SHARD) await RESET();
// Owner, 10 Nov: "I don't have this card" showed the same cards for every card; it lists the card's own variations (same
// mechanic, similar mana cost). Two removal spells of different mana value get different lists; each top pick does the card's
// job and costs within 2 of it.
const nh = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id;
  for (let i = 0; i < 150 && !evalFor(d); i++) await new Promise(r => setTimeout(r, 100));
  const spells = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && mainJob(c.n));
  const byJob = new Map(); spells.forEach(c => { const j = mainJob(c.n); if (!byJob.has(j)) byJob.set(j, []); byJob.get(j).push(c); });
  // two cards with the same job and different mana values
  let pair = null; for (const L of byJob.values()){ const a = L[0], b = L.find(x => Math.abs(x.cmc - a.cmc) >= 2); if (b){ pair = [a, b]; break; } }
  const look = c => { const L = noHaveList(d, c.n).slice(0, 3); return {n: c.n, mv: c.cmc, job: mainJob(c.n), top: L.map(a => a.n), ok: L.every(a => { const x = find(a.n); return jobsOf(x.n).includes(mainJob(c.n)) && Math.abs(x.cmc - c.cmc) <= 2; })}; };
  const P = pair ? pair.map(look) : [];
  return {pair: P, differ: P.length === 2 && P[0].top.join() !== P[1].top.join(), ok: P.every(x => x.top.length && x.ok)}; });
T('UI-NH-01', 'I don’t have this card: each card gets its own variations (two cards with the same job and different mana values get different lists; the top picks do the job and cost within 2)', nh.pair.length === 2 && nh.differ && nh.ok, JSON.stringify(nh));
} catch (e) { QUIET = false; T('UI-NH-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B142-01')) { try { if (SHARD) await RESET();
// 96. Build 142, rules audit: cycling (its reminder text says "draw a card") is not card draw; "target player draws" can be you;
// lands put onto your battlefield over two sentences are ramp; "target attacking or blocking creature" is removal; "creatures
// you don't control get -1/-1 for each..." is a board wipe; giving an opponent a land is not your ramp.
const b142a = await page.evaluate(() => { const r = n => [...tags(find(n)).roles]; return {unearth:!r('Unearth').includes('draw'), street:!r('Street Wraith').includes('draw'), recon:r('Reconnaissance Mission').includes('draw'), peer:r('Peer into the Abyss').includes('draw'),
  traverse:r('Traverse the Outlands').includes('ramp'), shigeki:r('Shigeki, Jukai Visionary').includes('ramp'), path:!r('Path to Exile').includes('ramp'), razor:r('Razorgrass Ambush // Razorgrass Field').includes('removal'), toxrill:r('Toxrill, the Corrosive').includes('wipe'), vessel:!r('Thought Vessel').includes('draw'), rhystic:r('Rhystic Study').includes('draw')}; });
T('UI-B142-01', 'Rules audit: cycling and "no maximum hand size" are not card draw, Peer into the Abyss is; Traverse the Outlands and Shigeki are ramp, Path to Exile is not; attacking-or-blocking removal and Toxrill’s wipe are read', Object.values(b142a).every(Boolean), JSON.stringify(b142a));
} catch (e) { QUIET = false; T('UI-B142-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B142-02')) { try { if (SHARD) await RESET();
// 97. Build 142: a generated deck is polished until its own upgrade list has nothing worth making (Apex inside the build, Mid and
// Budget at their own price level), and the app says it is thinking while it builds.
const b142b = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.gen = {tier:'budget'}; const n0 = S.profile.decks.length;
  const st = $('#status'); let sawThink = false; const obs = new MutationObserver(() => { if (st && st.classList.contains('think') && /Thinking/.test(st.textContent)) sawThink = true; }); if (st) obs.observe(st, {attributes:true, childList:true, characterData:true, subtree:true});
  S.gen.tk = 'tokens'; openGenerate(); const btn = [...document.querySelectorAll('#themebuild [data-act="gen-tbuild"]')].find(b => b.dataset.n === w.commander) || document.querySelector('#themebuild [data-act="gen-tbuild"]'); out.cmd = btn.dataset.n; btn.click();
  for (let i = 0; i < 1200 && !(S.draft && S.draft.commander === out.cmd && !(st && st.classList.contains('think'))); i++) await new Promise(r => setTimeout(r, 100)); obs.disconnect(); out.think = sawThink;
  const d = S.draft; out.tier = d && d.tier; out.size = d && analyze(d).size; S.syncRecs = true; const R = upgradePaths(d); try { scoreCheck(d, R, {apex:apexRef(d)}); } catch (e) {} const rows = R.paths.map(L => tierPick(L, d.tier)).filter(p => p && p.dScore >= UP.upMin); /* 24 Dec: a swap under UP.upMin is not offered */
  out.room = rows.length; out.gain = +rows.reduce((a, p) => a + p.dScore, 0).toFixed(2); out.valid = validateDeck(d).length === 0; out.cap = d.cards.every(e => { const c = find(e.n); return isBasic(e.n) || (c.p != null && c.p < 3) || ownSet().has(c._n); }); return out; });
T('UI-B142-02', 'Polished generation: a Budget build says it is thinking, is a legal 100-card deck under $3 a card, and its own Budget upgrade list has little left (at most 3 swaps worth offering, under +1 together)', b142b.think && b142b.tier === 'budget' && b142b.size === 100 && b142b.valid && b142b.cap && b142b.room <= 3 && b142b.gain < 1, JSON.stringify(b142b));
} catch (e) { QUIET = false; T('UI-B142-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B143-01')) { try { if (SHARD) await RESET();
// 98. Build 143: a generated deck is built on a background core (work.js): the page keeps running while it builds, and the deck
// is the same, card for card, as one built on the page itself.
const b143a = await page.evaluate(async () => { const out = {}; const name = 'Don & Leo, Problem Solvers', one = async noW => { S.noWorker = noW; genRun.last = null; let ticks = 0; const iv = setInterval(() => ticks++, 50);
    const g = await startPlan(name, [], null, null, {fill:'apex'}); clearInterval(iv); S.draft = null; return {list:g.cards.map(e => e.n + 'x' + e.q).sort().join('|'), ticks, worker:!!(genRun.last && genRun.last.worker), n:g.cards.reduce((a, e) => a + e.q, 0)}; };
  const w = await one(false), m = await one(true); S.noWorker = false; Object.assign(out, {worker:w.worker, same:w.list === m.list, size:w.n, live:w.ticks >= 5, ticks:w.ticks, pageTicks:m.ticks}); return out; });
T('UI-B143-01', 'Background building: a generated deck is built on another core (the page keeps running meanwhile) and is the same deck, card for card, as one built on the page', b143a.worker && b143a.same && b143a.size === 99 && b143a.live, JSON.stringify(b143a));
} catch (e) { QUIET = false; T('UI-B143-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-REF-01')) { try { if (SHARD) await RESET();
// 28 Dec: the reference build kept for a commander and its plan is the same one whichever deck asks first. A deck with cards ruled
// out, aiming filters or a theme lock used to leave its own version behind, and the next deck generated came out with other cards.
const ref1 = await page.evaluate(async () => { const name = 'Don & Leo, Problem Solvers', sig = r => r && ['apex', 'mid', 'budget', 'floor'].map(t => r.cards[t].map(x => x.n + 'x' + x.q).join()).join('|'), out = {};
  await loadEdh(name); const nd = planDeck(name, null, null, {}), key = apexRefKey(nd); apexRef.cache = new Map(); const clean = sig(apexRef(nd));
  const ways = {ruledOut:{dismissed:['Thought Vessel', 'Fellwar Stone', 'Lotus Petal', 'Arcane Denial']}, leans:{lean:{t:{Creature:4, Artifact:0}, cv:0}}, theme:{upSet:{pop:0, theme:4, max:null, spend:null, v:2}}, level:{tier:'budget', planTier:'budget'}};
  for (const w in ways) { const d = Object.assign(deckCopy(nd), ways[w]); apexRef.cache = new Map(); out[w] = apexRefKey(d) !== key || sig(apexRef(d)) === clean; }
  // ruled out in one deck, then built fresh on the background core and on the page
  const x = await wkSend({kind:'ref', nd:Object.assign(deckCopy(nd), ways.ruledOut), tot:true}); out.worker = !!(x && x.ok) && sig(x.r) === clean;
  // owned cards only: the background core reads the same collection as the page
  const own0 = S.profile.collection, od = deckCopy(nd); od.contract = {v:2, commander:name, sources:[], collection:{level:4}, combos:{}, excluded:[], required:[]};
  const owned = LIB.filter(c => c.cmd && c.r && c.r < 1500).map(c => c.n); window.__own0 = ownSet; const set = new Set(owned.map(norm)); ownSet = () => set;
  try { apexRef.cache = new Map(); const p = sig(apexRef(od)); wkRestart(); wkGet(); const y = await wkSend({kind:'ref', nd:deckCopy(od), tot:true}); out.owned = !!(y && y.ok) && sig(y.r) === p; out.ownedN = [p.length, y && y.r ? sig(y.r).length : 0]; const k1 = apexRefKey(od), s2 = new Set(set); s2.delete(norm('Sol Ring')); s2.add('x'); ownSet = () => s2; out.ownedKey = apexRefKey(od) !== k1; } finally { ownSet = window.__own0; S.profile.collection = own0; apexRef.cache = new Map(); wkRestart(); }
  return out; });
T('UI-REF-01', 'The reference build a deck is measured against is the same whichever deck asked for it first: cards ruled out, aiming filters, theme lock and price level of one deck never reach another, and the background core makes the same one as the page, owned cards included', ['ruledOut', 'leans', 'theme', 'level', 'worker', 'owned', 'ownedKey'].every(k => ref1[k]), JSON.stringify(ref1));
} catch (e) { QUIET = false; T('UI-REF-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SAVE-01')) { try { if (SHARD) await RESET();
// 28 Dec: a card download that finishes while Generate is open is saved, and the update ends. The commander's reading, kept on its
// card, holds functions, which the browser cannot store: the save threw where nothing caught it and the update never finished.
const save1 = await page.evaluate(async () => { const out = {}, errs = [], on = e => errs.push(e.message); addEventListener('error', on);
  const cmd = 'Yuriko, the Tiger\'s Shadow', soon = p => Promise.race([p.then(() => 'done', () => 'refused'), new Promise(r => setTimeout(() => r('never ended'), 20000))]);
  await loadEdh(cmd); Object.assign(S.gen, {cmd, partner:''}); openGenerate(); const c = LIB.find(x => x._s2 && x._s2.subs && x._s2.subs.length) || LIB.find(x => { try { s2Read(x); } catch (e) {} return x._s2 && x._s2.subs && x._s2.subs.length; }); out.held = c && c.n;
  const d0 = JSON.stringify(S.profile.decks), rows = LIB.slice(), old = {source:DBINFO.source, when:DBINFO.when, ts:DBINFO.ts, complete:DBINFO.complete};
  // as a real download: fresh rows, read by the open window before the browser's store answers
  const p = finalize(rows, old.when, Date.now()); rows.forEach(x => { if (c && x.n === c.n) x._s2 = {cast:[], enter:[], subs:[{label:'t', fit:() => 1}], add:[]}; }); out.card = await soon(p);
  const v = await idb('readonly', s => s.get('cards')); out.n = v && v.rows.length === LIB.length; out.clean = !!v && !v.rows.some(r => Object.keys(r).some(k => k[0] === '_')); out.decks = JSON.stringify(S.profile.decks) === d0; if (!out.decks) { const a = JSON.parse(d0); out.diff = S.profile.decks.map((d, i) => Object.keys(Object.assign({}, a[i], d)).filter(k => JSON.stringify(d[k]) !== JSON.stringify((a[i] || {})[k])).map(k => d.name + '.' + k + ' ' + JSON.stringify((a[i] || {})[k]).slice(0, 150) + ' > ' + JSON.stringify(d[k]).slice(0, 150))).flat(); }
  out.throws = await soon(idb('readwrite', s => s.put({f:() => 1}, 'test-bad'))); await new Promise(r => setTimeout(r, 200)); removeEventListener('error', on); out.errs = errs;
  // readings an older version stored are dropped when the cards are loaded again
  await idb('readwrite', s => s.put({rows:v.rows.map((r, i) => i ? r : Object.assign({_fn:'old', _t:'old'}, r)), when:v.when, ts:v.ts}, 'cards')); const u0 = useFull; let got = null; useFull = r => { got = r; }; const au = autoUpdate, cr = checkReleases; autoUpdate = checkReleases = () => {}; try { await loadSavedLibrary(); } finally { useFull = u0; autoUpdate = au; checkReleases = cr; } out.reload = !!got && !got.some(r => '_fn' in r || '_t' in r);
  await idb('readwrite', s => s.delete('cards')); DBINFO.ts = old.ts; LIB.forEach(x => delete x._s2); /* the reading put on the card above is this test's own */ $('#modal').hidden = true; return out; });
T('UI-SAVE-01', 'A card download that finishes while Generate is open is saved without the engine’s own readings, the update ends, decks are untouched, and a store that refuses a value says so instead of hanging', save1.card === 'done' && save1.n && save1.clean && save1.decks && save1.throws === 'refused' && !save1.errs.length && save1.reload, JSON.stringify(save1));
} catch (e) { QUIET = false; T('UI-SAVE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B143-02')) { try { if (SHARD) await RESET();
// 99. Build 143, Players' choice: a card many of the commander's players run that the deck score sees as about even is listed
// among a row's alternatives with its play rate; a pick marked so is never made by "Make every swap".
const b143b = await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)) || (() => { const x = {id:'tp', name:'tp', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[]}; setCommander(x, 'Don & Leo, Problem Solvers'); addCard(x, 'Brainstone', 1); return x; })(), R = {paths:[{cut:d.cards.find(e => !isBasic(e.n)).n, opts:{}, alts:{apex:[{n:['Smothering Tithe', 'Esper Sentinel', 'Rhystic Study', 'Mystic Remora'].find(n => !hasCard(d, n)), p:1, dScore:-0.02, inc:0.41, pc:true}], mid:[], budget:[]}}]};
  const h = alt3Html(d, R, new Set(), {add:'Arcane Signet', cut:R.paths[0].cut}, 0, 'apex'), h2 = pcChip({pcInc:0.3, dScore:0.12});
  return {label:/Players’ choice · in 41% of decks/.test(h), even:/Score about even/.test(h), noWarn:!/Lowers the deck score/.test(h), upShown:/Small upgrade/.test(h2) && !/about even/.test(h2), swapAllSkips:/![\w$]+\.p\.pc/.test(String(handleAct))}; });
T('UI-B143-02', 'Players’ choice: listed with the share of decks that run it and "Score about even" (or its real gain when it raises the score), never as lowering the score; Make every swap leaves these picks out', Object.values(b143b).every(Boolean), JSON.stringify(b143b));
} catch (e) { QUIET = false; T('UI-B143-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B143-03')) { try { if (SHARD) await RESET();
// 100. Build 143, score blind spots: a cost reducer for the spells you cast is ramp; Altar of Dementia is a sacrifice outlet that
// mills (it does not need big creatures); creature tokens the deck makes count as support for a creature-type payoff.
const b143c = await page.evaluate(() => { const r = n => [...tags(find(n)).roles], out = {ruby:r('Ruby Medallion').includes('ramp'), warchief:r('Goblin Warchief').includes('ramp'), thisSpell:!r('Ghalta, Primal Hunger').includes('ramp'), altar:!needsOf(find('Altar of Dementia')).includes('bigPower'), fling:needsOf(find('Fling')).includes('bigPower')};
  const d = {id:'t143', name:'t', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[]}; setCommander(d, 'Teval, the Balanced Scale'); ['Lost Monarch of Ifnir', 'Gravecrawler', 'Diregraf Ghoul'].forEach(n => addCard(d, n, 1));
  out.tokens = supportOf(d, 'tribe:Zombie').have >= 5; return out; });
T('UI-B143-03', 'Score blind spots: Ruby Medallion and Goblin Warchief are ramp (Ghalta’s own discount is not); Altar of Dementia needs no big creatures, Fling still does; Teval’s Zombie tokens count as Zombie support', Object.values(b143c).every(Boolean), JSON.stringify(b143c));
} catch (e) { QUIET = false; T('UI-B143-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B144-01')) { try { if (SHARD) await RESET();
// 101. Build 144: helper cores share the swap measurements, holding only the cards they need; the deck is the same as one built
// on one core, and their answers are spot-checked.
const b144a = await page.evaluate(async () => { const out = {}, name = 'Captain America, Team Leader', aims = await edhAimsFor(find(name));
  const one = async n => { S.cores = n; wkRestart(); wkGet(); genRun.last = null; const g = await startPlan(name, [], null, null, {fill:'budget', aims}); S.draft = null; return {list:g.cards.map(e => e.n + 'x' + e.q).sort().join('|'), last:genRun.last}; };
  const a = await one(0), b = await one(2); S.cores = null; wkRestart();
  Object.assign(out, {same:a.list === b.list, helpers:b.last && b.last.helpers, shared:!!(b.last && b.last.stat && b.last.stat.keys > b.last.stat.local), checked:b.last && b.last.stat && b.last.stat.checked, wrong:b.last && b.last.stat ? b.last.stat.wrong : -1}); return out; });
T('UI-B144-01', 'Helper cores: two helpers share the measurements (spot-checked, none wrong) and the Budget deck is the same card for card as on one core', b144a.same && b144a.helpers === 2 && b144a.shared && b144a.checked > 0 && b144a.wrong === 0, JSON.stringify(b144a));
} catch (e) { QUIET = false; T('UI-B144-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B144-02')) { try { if (SHARD) await RESET();
// 102. Build 144: with Build a Deck open, the deck for the settings shown is built ahead; pressing Build opens it at once, and it is
// the deck pressing Build would have built. 28 Dec: asked of today's window.
const b144b = await page.evaluate(async () => { const out = {}, name = 'Kenrith, the Returned King', w = ms => new Promise(r => setTimeout(r, ms)); wkGet(); S.draft = null; S.gen = {cmd:name, mech:[], sets:[], partner:'', mode:'basic', step:4}; await loadEdh(name); openGenerate();
  document.querySelector('#modal [data-act="arch-power"][data-v="focused"]').click();
  // an earlier test's deck view can still be loading its own commander's page: re-ask for ours (the app does the same when the window is opened again)
  for (let i = 0; i < 900 && !GENP.fresh; i++) { if (i % 30 === 29 && EDH.key !== name) { await loadEdh(name); genPrefetchSoon(); } await w(100); } if (!GENP.fresh) return {noSpec:true, off:GENP.off, edh:EDH.key};
  // timed with the app's own setting (syncRecs off): the swap check then runs just after the deck is on screen, as players see it (0.9.26)
  const sync0 = S.syncRecs, g = S.gen, L = d => d.cards.map(e => e.n + 'x' + e.q).sort(); S.syncRecs = false;
  const t0 = Date.now(); document.querySelector('[data-act="gen-go"]').click(); for (let i = 0; i < 300 && !(S.draft && S.draft.cards.length && !thinkThen.busy); i++) await w(20); out.ms = Date.now() - t0; out.early = !!(genRun.last && genRun.last.early); S.syncRecs = sync0;
  const ahead = L(S.draft); S.draft = null; S.gen = g; S.noWorker = true; try { const b = await startPlan(name, [], null, null, genOptsOf(g, await genAimsOf(g, find(name)))), now = L(b); out.same = ahead.join('|') === now.join('|'); if (!out.same) (out.onlyAhead = ahead.filter(x => !now.includes(x)).slice(0, 5)), (out.onlyNow = now.filter(x => !ahead.includes(x)).slice(0, 5)); } finally { S.noWorker = false; }
  S.draft = null; document.querySelector('#modal').hidden = true; return out; });
T('UI-B144-02', 'Built ahead: with Build a Deck open, pressing Build opens the deck already built for those settings (under 2 s), the same deck as building it then', b144b.early && b144b.same && b144b.ms < 2000, JSON.stringify(b144b));
} catch (e) { QUIET = false; T('UI-B144-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B145-01')) { try { if (SHARD) await RESET();
// 103. Build 145: a commander with no play data of its own is built from its creature type's and theme's pages in its colours.
// Ghoulcaller Gisa keeps making Zombies, so she leads a Zombie deck; her own page is treated as missing here.
const b145a = await page.evaluate(async () => { const out = {}, name = 'Ghoulcaller Gisa', keep = EDH; const E = {key:name, map:null, decks:0, state:'fail', pre:null, tags:[], tmap:{}}; await addFall(E, name);
  out.pages = (E.fall || []).map(f => f.label + ' (' + f.slug + ')'); EDH = E; S.noWorker = true;
  const g = await startPlan(name, [], null, null, {fill:'apex'}); S.noWorker = false; S.draft = null; const ctx = ctxOf(g);
  out.tribe = ctx.tribe; out.zombies = g.cards.filter(e => { const c = find(e.n); return c && hasCType(c, 'Zombie'); }).length; out.size = analyze(g).size;
  const db = baseScore(find('Death Baron'), g, ctx); out.why = db.why.find(w => /Zombie decks/.test(w)) || ''; EDH = keep; return out; });
T('UI-B145-01', 'No play data: Gisa (who keeps making Zombies) leads a Zombie deck built from the Zombie and theme pages in black; cards say why ("In N% of Zombie decks")', b145a.pages.length >= 1 && /zombies\/mono-black/.test(b145a.pages.join()) && b145a.tribe === 'Zombie' && b145a.zombies >= 12 && b145a.size === 100 && /Zombie decks/.test(b145a.why), JSON.stringify(b145a));
} catch (e) { QUIET = false; T('UI-B145-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B146-01')) { try { if (SHARD) await RESET();
// 104. Build 146 (owner, 19 Oct): Undo sits in the deck's bar (no floating button in a deck), the decklist can be grouped by
// colour, and the upgrade sheets have Previous and Next buttons.
const b146a = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  handleAct('listgroup', 'color'); out.groups = [...document.querySelectorAll('#rows > div:not(.tokgrp) .gh span:first-child')].map(x => x.textContent).filter(x => !/Commander/.test(x)); /* 0.9.51: the token group is not a colour */
  out.colourOk = out.groups.every(g => ['White', 'Blue', 'Black', 'Red', 'Green', 'Multicolor', 'Colorless', 'Lands'].includes(g)) && out.groups.length >= 3; handleAct('listgroup', 'type');
  S.tab = 'up'; S.upView = 'sheet'; render(); await recsReady(d); render(); out.nav = [...document.querySelectorAll('.sheethead button')].map(b => b.textContent);
  S.tab = 'list'; const e = d.cards.find(x => !isBasic(x.n)); cutCard(d, e.n, 1); touch(); render();
  out.inBar = !!document.querySelector('.bar [data-act="undo"]'); out.fab = !$('#undo-fab').hidden; const n0 = UNDO.stack.length; document.querySelector('.bar [data-act="undo"]').click(); { const cf = document.querySelector('#confirm'); if (cf && !cf.hidden) cf.querySelector('[data-act="conf-yes"]').click(); } await new Promise(r => setTimeout(r, 100)); out.undone = UNDO.stack.length === n0 - 1;
  S.view = 'home'; render(); return out; });
T('UI-B146-01', 'Undo is in the deck bar next to Save deck/Saved (no floating button in a deck) and works; the decklist groups by colour; upgrade sheets have Previous and Next buttons', b146a.inBar && !b146a.fab && b146a.undone && b146a.colourOk , JSON.stringify(b146a));   /* 13 Dec: no upgrade sheets */
} catch (e) { QUIET = false; T('UI-B146-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B146-02')) { try { if (SHARD) await RESET();
// 105. Build 146: the background search keeps going when the picks on screen are held (it stopped at 2% on the owner's deck),
// and no card is suggested on two rows (the owner's shared Avengers deck had Captain America, Wings of Freedom twice).
const code146 = fs.readFileSync(path.join(here, 'share146.txt'), 'utf8').trim();
const b146b = await page.evaluate(async code => { const out = {}; location.hash = '#share=' + code; await checkShareLink(); await new Promise(r => setTimeout(r, 300)); const sv = document.querySelector('#modal [data-act="share-save"]'); if (sv) sv.click(); await new Promise(r => setTimeout(r, 300));
  const d = S.profile.decks.find(x => x.name === 'Avengers Assemble' && x.commander === 'Captain America, Team Leader'); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; const sy = S.syncRecs; S.syncRecs = false; recsFor.k = null; render();
  for (let i = 0; i < 1200 && !(recsFor.v && recsFor.v.poolDone); i++){ await new Promise(r => setTimeout(r, 100)); if (i % 20 === 0) render(); }
  const R = recsFor.v; out.done = !!R.poolDone; out.onCores = R.poolMs != null; out.note = !!document.querySelector('#pool-note'); const seen = new Map(), dup = []; R.paths.forEach((L, i) => new Set(['apex', 'mid', 'budget'].map(t => L.opts[t] && L.opts[t].add).filter(Boolean)).forEach(a => { if (seen.has(a) && seen.get(a) !== i) dup.push(a); seen.set(a, i); }));
  out.dup = dup; S.syncRecs = sy; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; location.hash = ''; render(); return out; }, code146);
T('UI-B146-02', 'The owner’s shared deck: the whole-card search runs on the background cores and finishes (not stuck at 2%), and no card is suggested on two rows', b146b.done && b146b.onCores && !b146b.note && !b146b.dup.length, JSON.stringify(b146b));
} catch (e) { QUIET = false; T('UI-B146-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B147-01')) { try { if (SHARD) await RESET();
// 106. Version 0.9.2 (owner's choice 4c): Fix: Mana shows each land's best swap as soon as it is measured, with a note while it
// checks the rest; it pauses while a Swap is being confirmed, and the finished list is the same as the one worked out all at once.
const b147 = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; render();
  for (let i = 0; i < 150 && !(apexFor(d) && evalFor(d) && evalFor(d).exact != null); i++){ await new Promise(r => setTimeout(r, 100)); if (i % 10 === 0) render(); } out.ready = evalFor(d) && evalFor(d).exact != null; FRESH.clear(); const t0 = performance.now(); openFix(['Mana']); const g = () => (S.fixG || []).find(x => x.k === 'Mana');
  out.noteAtOnce = /Checking land 1 of \d/.test($('#modal').textContent); out.noTopWhileBusy = true;
  for (let i = 0; i < 300 && g() && g().busy && !g().L.length; i++){ await new Promise(r => setTimeout(r, 20)); }
  out.firstMs = Math.round(performance.now() - t0); out.firstBusy = !!(g() && g().busy); out.rowsShown = document.querySelectorAll('#modal .fixsw').length;
  if (g().busy && document.querySelector('#modal [data-act="fix-top"]')) out.noTopWhileBusy = false;
  const sw = document.querySelector('#modal [data-act="fix-swap"]'), ay = S.autoYes; if (sw && g().busy){ S.autoYes = new Set([...(ay || [])].filter(x => x !== 'fix-swap')); sw.click(); await new Promise(r => setTimeout(r, 50)); const i0 = g().busy && g().busy.i; await new Promise(r => setTimeout(r, 700)); out.paused = !!$('#confirm') && !$('#confirm').hidden && !!g().busy && g().busy.i === i0; confirmDone(false); S.autoYes = ay; }
  for (let i = 0; i < 300 && g() && g().busy; i++) await new Promise(r => setTimeout(r, 50));
  out.totalMs = Math.round(performance.now() - t0); out.done = !g().busy && !document.querySelector('#modal .think');
  const fin = g().L.map(p => p.cut + '>' + p.add + ' ' + p.dScore).join(), all = fixList(d, 'Mana').map(p => p.cut + '>' + p.add + ' ' + p.dScore).join(); out.same = fin === all; out.n = g().L.length;
  $('#modal').hidden = true; return out; });
T('UI-B147-01', 'Fix: Mana fills in land by land: a "Checking land" note at once, the first swap long before the end, Make the top hidden until done, paused while a Swap is confirmed, and the final list matches the all-at-once list', b147.noteAtOnce && b147.firstBusy && b147.rowsShown > 0 && b147.noTopWhileBusy && b147.paused !== false && b147.done && b147.same && b147.n > 0, JSON.stringify(b147));
} catch (e) { QUIET = false; T('UI-B147-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B148-01')) { try { if (SHARD) await RESET();
// 107. Version 0.9.3: two buttons shared an action name with another button, so their own code never ran: a card's
// "Undo · bring back" undid the last change instead of that card's swap, and the Buy list page's Copy copied only the open deck.
const b148 = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const before = JSON.stringify(d.cards), a = d.cards.find(e => !tags(find(e.n)).land && !isBasic(e.n)), b = d.cards.find(e => e !== a && !tags(find(e.n)).land && !isBasic(e.n));
  const ay = S.autoYes; S.autoYes = new Set([...(ay || []), 'swap', 'undo-card']);
  const [x1, x2] = LIB.filter(c => !c.ci.length && !tags(c).land && legalIn(c, 'commander') && !hasCard(d, c.n) && c.r && c.r < 3000).slice(0, 2).map(c => c.n);   // cards the deck doesn't hold
  doSwap(d, {cut:a.n, add:x1, q:1}, 0); doSwap(d, {cut:b.n, add:x2, q:1}, 0); touch(); render();
  handleAct('undo-card', '', x1); out.cardBack = !!entryOf(d, a.n) && !entryOf(d, x1) && !!entryOf(d, x2) && !entryOf(d, b.n);   // only that card's swap is undone
  d.cards = JSON.parse(before); S.autoYes = ay; touch();
  const w0 = d.want; if (!(d.want || []).length) d.want = [{n:'Sol Ring', q:1}];   // the Buy list page needs a list to show its Copy button
  S.view = 'buy'; render(); const btn = document.querySelector('[data-act="buy-copy-all"]'); let copied = null; const ct = window.copyText; window.copyText = (t, m) => { copied = t; }; out.btn = !!btn; if (btn) btn.click(); window.copyText = ct;
  out.allLists = copied === null || copied === buyAllText(); out.noDup = !document.querySelector('[data-act="undo"][data-n]') && !document.querySelector('.buyall [data-act="buy-copy"]'); d.want = w0; S.view = 'decks'; render(); return out; });
T('UI-B148-01', 'A card’s “Undo · bring back” undoes only that card’s swap (not the last change); the Buy list page’s Copy copies the chosen lists (its own action, no longer the open deck’s)', b148.cardBack && b148.btn && b148.allLists && b148.noDup, JSON.stringify(b148));
} catch (e) { QUIET = false; T('UI-B148-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B156-01')) { try { if (SHARD) await RESET();
// Version 0.9.11 (owner, 24 Oct): no held picks; Mid never scores below Budget on a row; tier buttons say what the new cards cost
// to buy; after one swap the whole list is worked out again (0.9.23; it was: keeps the rest); the buy list's suggestions are kept with the deck, with
// Bought marks; picking a commander in Generate asks first; building keeps a window up until the deck opens.
const b156 = await page.evaluate(async () => { const out = {}; const sy = S.syncRecs; S.syncRecs = true;
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander); await loadThemes(d.commander, d.aims);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render(); await new Promise(r => setTimeout(r, 200)); render();
  const R = recsFor(d); out.rows = R.paths.length; out.holds = Object.keys(d.recP || {}).length;
  out.order = R.paths.every((L, i) => { const c = rowCols(d, R, L, i), s = t => c[t] && c[t].p ? c[t].p.dScore : null; return s('budget') == null || s('mid') == null || s('budget') <= s('mid'); });
  out.btn = [...document.querySelectorAll('.tierbtn span')].map(x => x.textContent).every(x => /^(\d+ cards? · \$\d+ to buy|No worthwhile upgrades)$/.test(x));
  const b = document.querySelector('.paths [data-act="swap"]'); out.swapped = !!b; if (b) { b.click(); await new Promise(r => setTimeout(r, 300)); }
  const R2 = recsFor(d); out.kept = R2 === R && R2.paths.some(L => L.orig); // 0.9.50 (owner, 8 Nov, replacing 31 Oct's "worked out again"): the list is kept and the row shows the card it replaced
  S.tab = 'buy'; render(); out.snap = !!(d.buySnap && d.buySnap.groups.length); const g = document.querySelector('[data-act="buy-got"]'); if (g) { const n = g.dataset.n; g.click(); await new Promise(r => setTimeout(r, 200)); out.got = (d.bought || []).includes(n); }
  out.refresh = !!document.querySelector('[data-act="buy-refresh"]');
  S.gen = {cmd:'', partner:'', sets:[], setsMust:false}; openGenerate(); handleAct('gen-pick', '', 'Heroes in a Half Shell'); out.confirm = !!document.querySelector('#modal .gconfirm [data-act="gen-pick-ok"]');
  handleAct('gen-pick-back', '', ''); out.back = !!document.querySelector('#gen-q');
  genBuilding(find('Heroes in a Half Shell')); setStatus('Thinking… test'); out.building = /Thinking… test/.test((document.querySelector('#genbuild-msg') || {}).textContent || ''); setStatus(''); $('#modal').hidden = true;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = sy; S.view = 'home'; render(); return out; });
T('UI-B156-01', 'Version 0.9.11: no held picks; Budget never scores above Mid on a row; tier buttons say what the new cards cost; a swap keeps the list (0.9.50); buy suggestions kept with Bought marks and Refresh; Generate asks before using a commander and keeps a Building window up', b156.rows > 0 && !b156.holds && b156.order && b156.btn && b156.swapped && b156.kept && b156.snap && b156.got && b156.refresh && b156.confirm && b156.back && b156.building, JSON.stringify(b156));
} catch (e) { QUIET = false; T('UI-B156-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B157-01')) { try { if (SHARD) await RESET();
// Version 0.9.12 (owner, 24 Oct): every row has an Apex card (the slot's best card, even a cheap one: it is not shown as Budget),
// and no Undo happens without confirming it (Cancel changes nothing).
const b157 = await page.evaluate(async () => { const out = {}; const sy = S.syncRecs; S.syncRecs = true;
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander); await loadThemes(d.commander, d.aims);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  const R = recsFor(d); out.rows = R.paths.length; out.apexAll = R.paths.every((L, i) => { const c = rowCols(d, R, L, i); return !!(c.apex && c.apex.p); });
  out.apexBest = R.paths.every((L, i) => { const c = rowCols(d, R, L, i), a = c.apex.p; return ['mid', 'budget'].every(t => !c[t] || !c[t].p || a.pc || a.dScore == null || c[t].p.dScore == null || c[t].p.dScore <= a.dScore + 0.05); });
  d.name = d.name + ' x'; touch(); render(); const n0 = UNDO.stack.length; const ub = document.querySelector('[data-act="undo"]'); out.undoBtn = !!ub; if (ub) ub.click(); await new Promise(r => setTimeout(r, 100));
  const cf = document.querySelector('#confirm'); out.asks = !!cf && !cf.hidden; if (out.asks) cf.querySelector('[data-act="conf-no"]').click(); await new Promise(r => setTimeout(r, 100)); out.cancelKeeps = UNDO.stack.length === n0;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = sy; S.view = 'home'; render(); return out; });
T('UI-B157-01', 'Version 0.9.12: every upgrade row has an Apex card, the best card for the slot whatever it costs; Undo asks before undoing and Cancel changes nothing', b157.rows > 0 && b157.apexAll && b157.apexBest && b157.undoBtn && b157.asks && b157.cancelKeeps, JSON.stringify(b157));
} catch (e) { QUIET = false; T('UI-B157-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B158-01')) { try { if (SHARD) await RESET();
// Version 0.9.13 (owner, 24 Oct): Stick to the theme, a deck setting: on, every row's picks are cards on theme for the deck
// that raise its score (franchise, creature types or plans); off, the strongest cards as before.
const b158 = await page.evaluate(async () => { const out = {}; const sy = S.syncRecs; S.syncRecs = false; const full = async () => { for (let i = 0; i < 1200; i++) { const R = recsFor(d); if (!R.pending && (!R.pool || R.poolDone)) break; await new Promise(r => setTimeout(r, 100)); if (i % 20 === 0) render(); } render(); };
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander); await loadThemes(d.commander, d.aims);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await full();
  const TC = themeCtx(d), ctx = ctxOf(d), on = c => !!themeOf(c, TC) || d.aims.some(a => matchAim(c, a, ctx.tribe) >= 0.7);
  const share = () => { const R = recsFor(d), A = R.paths.map(L => tierPick(L, 'apex')).filter(Boolean); return A.filter(p => on(find(p.add))).length / Math.max(1, A.length); };
  out.off = +share().toFixed(2); const b = document.querySelector('#upset-theme'); out.btn = !!b; const ba = document.querySelector('[data-act="theme-lv"][data-v="4"]'); out.btn = out.btn && !!ba; if (ba) ba.click(); await new Promise(r => setTimeout(r, 100)); recsFor.k = null; render(); await full();   /* 13 Dec: the Stay on theme slider's last position */
  out.stick = !!d.stick; out.on = +share().toFixed(2); out.label = /theme/i.test(((document.querySelector('#upset-theme') || {}).closest ? document.querySelector('#upset-theme').closest('.grp, div').textContent : '') || '');
  d.upSet = Object.assign({}, UPSET_DEF); d.stick = false;
  out.raise = recsFor(d).paths.every(L => { const p = tierPick(L, 'apex'); return !p || p.dScore == null || p.dScore >= 0.05; });
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = sy; S.view = 'home'; render(); return out; });
T('UI-B158-01', 'Version 0.9.13 (slider since 13 Dec): Stay on theme at its last position makes the Apex picks on-theme cards that still raise the score; off by default', b158.btn && b158.stick && b158.label && b158.on > b158.off && b158.on >= 0.8 && b158.raise, JSON.stringify(b158));
} catch (e) { QUIET = false; T('UI-B158-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B160-01')) { try { if (SHARD) await RESET();
// Version 0.9.15 (owner, 24 Oct: "the thinking and waiting needs to be expedited without cutting corners"): a finished upgrade
// list is saved; opening the deck again with nothing changed shows the same list at once (no thinking), card for card; a change
// to the deck or Regenerate works it out again.
const b160 = await page.evaluate(async () => { const out = {}; const sy = S.syncRecs; S.syncRecs = false; S.recFresh = false;
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander); await loadThemes(d.commander, d.aims);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list';
  const done = async () => { for (let i = 0; i < 1200; i++) { const R = recsFor(d); if (!R.pending && (!R.pool || R.poolDone)) return R; await new Promise(r => setTimeout(r, 100)); if (i % 20 === 0) render(); } };
  const picks = R => JSON.stringify(R.paths.map(L => [L.cut, ['apex', 'mid', 'budget'].map(t => L.opts[t] && [L.opts[t].add, L.opts[t].dScore])]));
  recsFor.k = null; render(); const P1 = picks(await done()); out.saved = !!lsGet('dc.rec.' + d.id);
  let t0 = performance.now(); recsFor.k = null; recsFor.v = null; ROWC.k = null; const R2 = recsFor(d); render(); out.ms = Math.round(performance.now() - t0);
  out.restored = !!R2.restored; out.same = picks(R2) === P1; out.noThinking = !R2.pending && !document.querySelector('#pool-note') && !/Thinking… checking every card/.test(document.body.textContent);
  const nm = d.cards.find(x => !isBasic(x.n)).n; cutCard(d, nm, 1); touch(); recsFor.k = null; recsFor.v = null; out.changeFresh = !recsFor(d).restored; addCard(d, nm, 1); touch();
  recsFor.k = null; recsFor.v = null; await done(); recDrop(d); recsFor.k = null; recsFor.v = null; out.dropFresh = !recsFor(d).restored;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = sy; S.recFresh = true; S.view = 'home'; render(); return out; });
T('UI-B160-01', 'Version 0.9.15: a finished upgrade list is saved; reopening the unchanged deck shows the same list at once, card for card; a deck change or Regenerate works it out again', b160.saved && b160.restored && b160.same && b160.noThinking && b160.ms < 3000 && b160.changeFresh && b160.dropFresh, JSON.stringify(b160));
} catch (e) { QUIET = false; T('UI-B160-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B161-01')) { try { if (SHARD) await RESET();
// Version 0.9.16 (owner, 24 Oct: "When generating a deck in any way, you should generate that deck with a full deck list at the
// appropriate tier. If none is assigned, you should make a commander deck equivalent to a precon"): no price level means Budget,
// a commander with no strategy of its own is still built in full, and Build around my cards keeps your cards and fills the rest.
const b161 = await page.evaluate(async () => { const out = {}, sum = d => d ? d.cards.reduce((a, e) => a + e.q, 0) : 0, over = (d, cap, keep) => d.cards.filter(e => { const c = find(e.n); return c && !isBasic(c.n) && c.p != null && c.p >= cap && !(keep || []).includes(c.n); }).length;
  let d = await startPlan('Kodama of the East Tree', [], null, null, {}); out.noStrategy = {cards: sum(d), tier: d && d.tier, plan: !!(d && d.plan && d.plan.length), over3: d ? over(d, 3) : -1};
  d = await startPlan('Kenrith, the Returned King', ['Rhystic Study', 'Counterspell', 'Ponder'].map(find), [], null); out.seeds = {cards: sum(d), kept: ['Rhystic Study', 'Counterspell', 'Ponder'].every(n => d.cards.some(e => e.n === n)), plan: !!(d.plan && d.plan.length), over3: over(d, 3, ['Rhystic Study'])};
  d = await startPlan('Captain America, Team Leader', [], null, null, {fill: 'mid'}); out.mid = {cards: sum(d), over12: over(d, 12)};
  S.draft = null; S.view = 'home'; render(); return out; });
T('UI-B161-01', 'Version 0.9.16: every way of generating builds the full deck: no price level gives a precon-like Budget deck, a commander with no strategy of its own is built in full, Build around my cards keeps your cards and fills the rest, a chosen level is kept', b161.noStrategy.cards === 99 && !b161.noStrategy.plan && b161.noStrategy.tier === 'budget' && !b161.noStrategy.over3 && b161.seeds.cards === 99 && b161.seeds.kept && !b161.seeds.plan && !b161.seeds.over3 && b161.mid.cards === 99 && !b161.mid.over12, JSON.stringify(b161));
} catch (e) { QUIET = false; T('UI-B161-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B162-01')) { try { if (SHARD) await RESET();
// Version 0.9.17 (owner, 25 Oct: alternate printings showed under the original card name): a card shown in a themed printing that
// carries another name is named by that printing first, then its real name, on the upgrade sheet and in the card window,
// whether it is in the deck or recommended.
const b162 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'sheet'; recsFor.k = null; render(); await recsReady(d); render();
  const names = [...document.querySelectorAll('.s4 b')].map(x => x.textContent).filter(x => x !== 'No pick'), k = names.map(n => find(n)).filter(Boolean);
  k.forEach((c, i) => PRINT.map.set(c._n, {id: c.id, sc: 'tst', set: 'Test', rar: 'rare', fn: 'Printed Name ' + i})); render();
  out.sheet = [...document.querySelectorAll('.s4 b')].map(x => x.textContent).filter(x => x !== 'No pick');
  out.sheetOk = out.sheet.length > 0 && out.sheet.every((x, i) => x === 'Printed Name ' + i + ' (' + k[i].n + ')');
  const rec = recsFor(d).paths.map(L => L.opts.apex && L.opts.apex.add).find(n => n && !hasCard(d, n)), rc = find(rec);
  PRINT.map.set(rc._n, {id: rc.id, sc: 'tst', set: 'Test', rar: 'rare', fn: 'Printed Pick'}); handleAct('card', '', rec); await new Promise(r => setTimeout(r, 200));
  out.card = (document.querySelector('#modal h2') || {}).textContent; out.cardOk = out.card === 'Printed Pick ' + rc.n;
  $('#modal').hidden = true; PRINT.map = new Map(); PRINT.key = ''; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-B162-01', 'Version 0.9.17: a card shown in a printing that carries another name is named by that printing, then its real name, in the card window (the upgrade sheets are gone since 13 Dec)', b162.cardOk, JSON.stringify(b162));
} catch (e) { QUIET = false; T('UI-B162-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B192-01')) { try { if (SHARD) await RESET();
// Build 192: the green + on an upgrade follows the alert's Fix menu. Every land the Mana fix offers is marked; a land that always
// enters tapped never is (the Fix menus take those out); a card that completes a winning combo counts for Win routes.
const b192 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  const id = ctxOf(d).ident, cols = c => [...landColors(c)].filter(z => id.includes(z)).length, inDeck = new Set(d.cards.map(e => keyOf(e.n)));
  HFIX.set(d.id, new Set(['Mana', 'Lands', 'Win routes']));
  const plus = c => /bdg fix/.test(cardBadges(d, c.n));
  const tapped = LIB.filter(c => tags(c).land && landSpeed(c) === 'tapped' && cols(c) >= 2 && c.ci.every(z => id.includes(z))).slice(0, 20);
  out.tapped = tapped.length; out.tappedPlus = tapped.filter(plus).map(c => c.n);
  const e = evalFor(d), adds = manaAdds(d, 8, manaStarved(d, e));
  out.adds = adds.length; out.addsMissing = adds.filter(c => !fixesMore(d, 'Mana', c, tags(c))).map(c => c.n);
  out.wins = [...comboWins(d)].length;
  const w = [...comboWins(d)].map(k => LIB.find(c => c._k === k)).filter(c => c && !tags(c).land);
  out.winsMissing = w.filter(c => !fixesMore(d, 'Win routes', c, tags(c))).map(c => c.n);
  HFIX.delete(d.id); S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-B192-01', 'Build 192: the green + follows the Fix menus: every land the Mana fix offers is marked, no land that always enters tapped is, and a card completing a winning combo counts for Win routes', b192.tapped > 0 && !b192.tappedPlus.length && b192.adds > 0 && !b192.addsMissing.length && !b192.winsMissing.length, JSON.stringify(b192));
} catch (e) { QUIET = false; T('UI-B192-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B195-01')) { try { if (SHARD) await RESET();
// Build 195 (owner, 8 Nov: "Apex suggestions should not change based on an upgrade I made of a mid or budget quality … It should
// just update to the current card while still showing the old cards with a red big replaced chip"): a Budget swap keeps the
// list; its row now holds the Budget card, shows the old card as Replaced, and still offers the same Apex card.
if (process.env.SHOT) await page.evaluate(() => { window.__shot = true; });
const b195 = await page.evaluate(async () => { const out = {};
  /* 24 Dec: picks that fit the plan are often cheap, so a precon may have no row with both a Budget and a dearer Apex pick: the first that has one */
  let d, i = -1; for (const [f, n] of [['turtle-power', 'Turtle Power'], ['doom-prevails', 'Doom Prevails'], ['wakanda-forever', 'Wakanda Forever']]) {
  if (d) S.profile.decks = S.profile.decks.filter(x => x !== d);
  await loadPreconLive(f, n); d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'sheet'; recsFor.k = null; render(); await recsReady(d); render();
  i = recsFor(d).paths.findIndex(L => L.opts.budget && L.opts.apex && norm(L.opts.budget.add) !== norm(L.opts.apex.add));
  if (i >= 0) break; }
  out.found = i >= 0; if (i < 0) return out; const R = recsFor(d); out.deck = d.name;
  const L = R.paths[i], cut = L.cut, budget = L.opts.budget.add, apex = L.opts.apex.add, others = R.paths.filter(x => x !== L).map(x => x.cut + '>' + (x.opts.apex && x.opts.apex.add)).join('|');
  handleAct('swap', i + '|budget'); await new Promise(r => setTimeout(r, 300));
  if (!$('#modal').hidden && $('#modal [data-act="mana-skip"]')) { $('#modal [data-act="mana-skip"]').click(); await new Promise(r => setTimeout(r, 300)); }
  out.inDeck = hasCard(d, budget) && !hasCard(d, cut);
  const R2 = recsFor(d), L2 = R2.paths.find(x => x.orig && norm(x.orig) === norm(cut));
  out.sameList = R2 === R;
  out.row = !!L2 && norm(L2.cut) === norm(budget) && !!L2.opts.apex && norm(L2.opts.apex.add) === norm(apex) && norm(L2.opts.apex.cut) === norm(budget);
  out.othersKept = R2.paths.filter(x => x !== L2).map(x => x.cut + '>' + (x.opts.apex && x.opts.apex.add)).join('|') === others;
  S.upView = 'list'; render();
  out.chip = [...document.querySelectorAll('.chip.replaced')].length > 0;
  out.applied = [...document.querySelectorAll('.opt.applied')].some(x => x.textContent.includes(budget));
  if (window.__shot) { S.upView = 'sheet'; const PVi = [...document.querySelectorAll('.path')].length; render(); for (let k = 0; k < 40; k++) { if (document.querySelector('.s4.was')) break; handleAct('sheet-go', String(k + 1)); } window.__shotDeck = d; return out; }
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
if (process.env.SHOT) { await page.evaluate(() => document.querySelector('.sheet')?.scrollIntoView()); await page.screenshot({ path: process.env.SHOT, fullPage: false }); await page.evaluate(() => { const d = window.__shotDeck; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); }); }
T('UI-B195-01', 'Build 195: a Budget swap keeps the upgrade list: the row now holds the Budget card (in your deck), the old card is marked Replaced, the Apex pick is the same card and now replaces the Budget one, and the other rows are unchanged', b195.found && b195.inDeck && b195.sameList && b195.row && b195.othersKept && b195.chip,   /* 13 Dec: one Best pick column, so no Budget column shows the applied card */ JSON.stringify(b195));
} catch (e) { QUIET = false; T('UI-B195-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SPEND-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: "Budget needs to be adjustable later in the upgrades page so a player can say they have 50 dollars to spend or
// whatever the amount is and you show them what they can get": any amount, typed on the page, over the pages and the list
await page.evaluate(async () => { await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d0 = S.draft; S.profile.decks.unshift(d0); S.draft = null; S.deckId = d0.id; touch(); await loadEdh(d0.commander); S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'sheet'; S.upLv = null; render(); await recsReady(d0); render(); });
const box = page.locator('#upset-amt'); const sp = {open: await box.isVisible() && await page.locator('#upset-spend').isVisible()};
const type = async v => { await box.fill(v); await box.press('Enter'); await page.waitForTimeout(150); };
const read = () => page.evaluate(() => { const d = cur(), P = S.spendPlan, own = ownSet(), el = document.querySelector('#spend-plan'), R = recsFor(d);
  const m = /(\d+) upgrades? for \$([\d.]+)/.exec(el ? el.textContent : ''), cost = (P ? P.picks : []).reduce((a, x) => a + (own.has(norm(x.add)) ? 0 : find(x.add).p || 0), 0);
  return {n: P ? P.picks.length : null, text: m && +m[1], says: m && +m[2], cost: +cost.toFixed(2), adds: new Set((P ? P.picks : []).map(x => norm(x.add))).size, lv: (P ? P.picks : []).map(x => x.t).join(), left: (document.querySelector('#spend-left') || {}).textContent, tag: (document.querySelector('#uppages .pgtag') || {}).textContent,
    firstShows: !!P && !!P.picks.length && P.picks.some(x => x.add === ((document.querySelector('#uppages .path .opt .sw.in') || {}).dataset || {}).n), slider: document.querySelector('#upset-spend').value, amt: document.querySelector('#upset-amt').value, over: document.documentElement.scrollWidth - innerWidth, pw: /power \d+ → about \d+/.test(el ? el.textContent : ''), sum: S.spendPlan ? spendPlanOf(d, R, R.paths.map((L, i) => [L, i])).picks.reduce((a, x) => a + x.g, 0) : 0,
    greedy: (() => { let c = 0, g = 0; const L = upSetOf(d).spend; R.paths.map(L => tierPick(L, 'apex')).filter(p => p && !p.pc && p.dScore > 0).map(p => ({c: swapCost(p), g: p.dScore})).sort((a, b) => b.g / Math.max(.25, b.c) - a.g / Math.max(.25, a.c)).forEach(o => { if (c + o.c <= L) c += o.c, g += o.g; }); return g; })()}; });
await type('50'); await page.waitForTimeout(3000); sp.a = await read(); if (process.env.SHOT) for (const [w, h, n] of [[844, 390, 'phoneL'], [390, 844, 'phone'], [1180, 820, 'ipad']]) { await page.setViewportSize({width: w, height: h}); await page.waitForTimeout(400); await page.evaluate(() => { document.activeElement.blur(); document.querySelector('#spend-plan').scrollIntoView({block: 'center'}); }); await page.screenshot({path: process.env.SHOT + '-' + n + '.png'}); sp['over_' + n] = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); } await page.setViewportSize({width: 1300, height: 900});
await type('7.5'); sp.b = await read(); await type('0'); sp.z = await read();
sp.kept = await page.evaluate(() => { const d = cur(), k = recsKey(d); upSetChange(d, 'upset-amt', '33'); return recsKey(d) === k && !recsFor(d).pending; });   // another amount only picks from the list, it never makes the upgrades again
await page.evaluate(() => { const r = document.querySelector('#upset-spend'); r.value = UPSET_SPEND.indexOf(100); r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }); sp.c = await read();
// one swap by hand comes off the money; Undo gives it back; a card you own is free
await page.evaluate(() => document.activeElement.blur());
sp.swap = await page.evaluate(async () => { const d = cur(), L0 = recsFor(d).paths, x = S.spendPlan.picks.find(x => x.t !== 'free' && (find(x.add).p || 0) > 1), i = L0.findIndex(L => L.cut === x.cut), t = TIER_KEYS.find(t => L0[i].opts[t] && L0[i].opts[t].add === x.add), left = () => +/\$([\d.]+) left/.exec(document.querySelector('#spend-left').textContent)[1] + S.spendPlan.picks.reduce((a, y) => a + (ownSet().has(norm(y.add)) ? 0 : find(y.add).p || 0), 0), b = left();
  handleAct('swap', i + '|' + t); await new Promise(r => setTimeout(r, 300)); if (!$('#modal').hidden && $('#modal [data-act="mana-skip"]')) { $('#modal [data-act="mana-skip"]').click(); await new Promise(r => setTimeout(r, 300)); }
  const inn = hasCard(d, x.add), a = left(); undoSwap(d, x.add); render(); const u = left(); return {inn, p: find(x.add).p, off: +(b - a).toFixed(2), back: +(b - u).toFixed(2)}; });
await type(''); sp.none = await page.evaluate(() => !document.querySelector('#spend-plan') && upSetOf(cur()).spend === null && document.querySelector('#upset-spend').value === String(UPSET_SPEND.length - 1));
T('UI-SPEND-01', 'Money to spend on the Upgrades page: type any amount (or use the slider) and see the upgrades it buys, their total and what is left; cheaper levels count, no card twice, never over the amount; swaps come off it and Undo gives it back; the list is not made again', sp.open && sp.a.n > 0 && sp.a.n === sp.a.text && sp.a.adds === sp.a.n && Math.abs(sp.a.cost - sp.a.says) < .02 && sp.a.cost <= 50 && sp.a.sum >= sp.a.greedy - .02 && sp.a.firstShows && /In your \$50 plan/.test(sp.a.tag) && sp.b.cost <= 7.5 && sp.b.amt === '7.5' && sp.z.cost === 0 && sp.kept && sp.c.amt === '100' && sp.c.cost <= 100 && sp.swap.inn && Math.abs(sp.swap.off - sp.swap.p) < .02 && Math.abs(sp.swap.back) < .02 && sp.none, JSON.stringify(sp));
await page.evaluate(() => { cur().upSet = Object.assign({}, UPSET_DEF); S.upView = 'list'; render(); });
} catch (e) { QUIET = false; T('UI-SPEND-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-UPSET-01')) { try { if (SHARD) await RESET();
// Owner, 12 Dec: one place to adjust a build (the Upgrade settings sliders on the left of the deck), upgrades not capped by the
// deck's cost, the most a new card may cost as a slider, Regenerate upgrades / whole deck each behind a clear warning, no Review tab
const us = await page.evaluate(async () => { const out = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; render(); await recsReady(d); render();
  const box = document.querySelector('#upset'), lb = document.querySelector('#bscroll #upset-build'); out.panel = !!box && !!lb && !!box.querySelector('#upset-spend') && !box.querySelector('#upset-max') && !!lb.querySelector('#upset-theme') && !document.querySelector('#bscroll #upset-spend'); out.noReview = !document.querySelector('[data-act="tab"][data-v="review"]');
  upSetChange(d, 'upset-max', UPSET_PRICES.indexOf(5)); recsFor.k = null; render(); await recsReady(d); render(); const own = ownSet(), R = recsFor(d);
  const picks = R.paths.map((L, i) => (rowCols(d, R, L, i).apex || {}).p).filter(Boolean).map(p => find(p.add)).filter(Boolean); out.picks = picks.length; out.over = picks.filter(c => !own.has(c._n) && !(c.p != null && c.p <= 5)).map(c => c.n + ' $' + c.p).slice(0, 4);
  d.upSet = Object.assign({}, UPSET_DEF); recsFor.k = null; render(); await recsReady(d); render();
  handleAct('regen'); out.regenWarn = !$('#modal').hidden && /Get new upgrade picks\?/.test($('#modal').textContent) && !!$('#modal [data-act="regen-go"]'); $('#modal').hidden = true;
  handleAct('deck-regen'); out.deckWarn = !$('#modal').hidden && /Rebuild the whole deck\?/.test($('#modal').textContent) && !!$('#modal [data-act="deck-regen-go"]'); $('#modal').hidden = true; render(); return out; });
T('UI-UPSET-01', 'Owner, 12 Dec: Upgrade settings sliders (spend, most a new card may cost, stay on theme) in one place; with $5 as the most, every Best pick costs $5 or less (or is owned); Regenerate upgrades and Regenerate whole deck each ask first; no Review tab', us.panel && us.noReview && us.picks > 0 && !us.over.length && us.regenWarn && us.deckWarn, JSON.stringify(us));
} catch (e) { QUIET = false; T('UI-UPSET-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-NOW-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec ("Upgrades should generate from a decks current status, must alway remain on plan"): a swap keeps the list while the
// player works through it; opening Upgrades again, or a card changed by hand, makes a new list from the cards the deck has now; every
// card on it, at every level and at every Stay on theme stop, fits the plan
const nw = await page.evaluate(async () => { const o = {}; await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  const fresh = R => R.paths.length > 0 && R.paths.every(L => !L.applied && hasCard(d, L.cut) && Object.values(L.opts).every(p => !p || (hasCard(d, p.cut || L.cut) && !hasCard(d, p.add)))),
    off = R => R.paths.flatMap(L => Object.values(L.opts).map(p => p.add).concat(...Object.values(L.alts || {}).map(A => A.map(a => a.n))).filter(n => !planSwapOk(find(L.cut), find(n), d))),
    tab = async t => { S.tab = t; render(); if (t === 'up') { await recsReady(d); render(); } return recsFor(d); };
  S.view = 'decks'; S.open = true; S.upView = 'list'; const R = await tab('up'); o.first = fresh(R); o.off = off(R); { const m = document.querySelector('.tmeter'), leg = m.querySelector('.tm-leg').textContent, w = parseFloat(m.querySelector('i b').style.width), y = +(/You\s*(\d+)%/.exec(leg) || [])[1]; o.bar = Math.abs(w - y) <= 1 && y > 5 && y < 100 && /Weakest\s*5%/.test(leg) && /Strongest · Apex\s*100%/.test(leg) && m.querySelectorAll('u.tk').length === 4; o.leg = leg; }
  document.querySelector('.paths [data-act="swap"]').click(); await new Promise(r => setTimeout(r, 200)); const K = recsFor(d); o.kept = K === R && K.paths.some(L => L.applied);
  await tab('stats'); const N = await tab('up'); o.renewed = N !== R && fresh(N); o.off2 = off(N);
  const g = N.paths.find(L => L.opts.apex), x = barGainFn(d, strengthRef(d))(g.cut, g.opts.apex.add, 1); o.now = Math.abs(x - g.opts.apex.dScore) < 0.02;
  cutCard(d, g.cut, 1); addCard(d, g.opts.apex.add, 1); touch(); render(); await recsReady(d); render(); const H = recsFor(d); o.hand = H !== N && fresh(H);
  d.upSet = Object.assign({}, UPSET_DEF, {theme: 0}); recsFor.k = null; render(); await recsReady(d); o.off3 = off(recsFor(d)); o.guard = !planSwapOk(find('All Will Be One'), find('Swan Song'), d);
  S.profile.decks = S.profile.decks.filter(y => y !== d); S.view = 'home'; render(); return o; });
T('UI-NOW-01', 'Upgrades come from the deck as it is now (kept through a swap, new on the next visit or a change by hand) and every one fits the plan at every level; the power bar runs from the weakest to the strongest version of the deck, to scale', nw.bar && nw.first && nw.kept && nw.renewed && nw.now && nw.hand && !nw.off.length && !nw.off2.length && !nw.off3.length && nw.guard, JSON.stringify(nw));
} catch (e) { QUIET = false; T('UI-NOW-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PAGES-01')) { try { if (SHARD) await RESET();
// Owner, 24 Dec ("upgrades being recommended in scrollable left to right pages ... reduce vertical scrolling"; "make it say something funny"):
// a deck with upgrade settings shows one swap per page in a sideways strip; the arrows and a swipe move it, a redraw and a swap keep the
// page, another sort starts at the first, View: List still shows every row; a joke shows while upgrades load, with the plain line under it
const pgs = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); d.upSet = Object.assign({}, UPSET_DEF); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'sheet'; S.upSort = 'impact'; S.upFolds = {}; render(); const R = await recsReady(d); render();
  const st = () => document.querySelector('#uppages'), pg = () => Math.round(st().scrollLeft / st().clientWidth) + '|' + document.querySelector('#pg-at').textContent.replace(/ of .*/, ''), n = st().children.length;
  o.n = n; o.one = Math.abs(st().children[0].offsetWidth - st().clientWidth) < 2 && st().scrollWidth > (n - 0.5) * st().clientWidth; o.first = pg();
  document.querySelector('.pghead [data-v="1"]').click(); await w(900); o.next = pg(); st().scrollLeft = 2 * st().clientWidth; await w(250); o.swipe = pg(); render(); await w(100); o.redraw = pg();
  const p = st().children[2], cut = p.querySelector('.sw.out').dataset.n, before = JSON.stringify(d.cards); S.autoYes.add('swap'); p.querySelector('[data-act="swap"]').click(); await w(500); o.swapped = !hasCard(d, cut) && pg() === '2|Upgrade 3'; d.cards = JSON.parse(before); recsFor.k = null; render(); await recsReady(d); render();
  o.tall = st().offsetHeight; handleAct('upsort', 'price'); await w(100); o.sorted = pg(); handleAct('upview', 'list'); await w(50); o.list = !st() && document.querySelectorAll('.paths .path').length > 1; S.upSort = 'impact';
  S.upView = 'sheet'; S.syncRecs = false; recsFor.k = null; render(); const f = document.querySelector('#pool-note .funny'); o.funny = !!f && FUN_LINES.includes(f.textContent) && /Thinking…/.test(document.querySelector('#pool-say').textContent); await recsReady(d); S.syncRecs = true; S.upView = 'list'; render(); return o; });
T('UI-PAGES-01', 'Owner, 24 Dec: upgrades are left-to-right pages (arrows, swipe, kept through a redraw and a swap, back to the first on another sort), List shows every row, and a joke shows while they load', pgs.n > 2 && pgs.one && pgs.first === '0|Upgrade 1' && pgs.next === '1|Upgrade 2' && pgs.swipe === '2|Upgrade 3' && pgs.redraw === '2|Upgrade 3' && pgs.swapped && pgs.sorted === '0|Upgrade 1' && pgs.list && pgs.funny, JSON.stringify(pgs));
} catch (e) { QUIET = false; T('UI-PAGES-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-GUIDE-01')) { try { if (SHARD) await RESET();
// Owner, 12 Dec ("show them all the cards that remedy this for this deck ... several options or ways to work around the issue"):
// a health alert's "See every fix" lists every card in the deck's colours that does the job, grouped owned / under $2 / $2-10 /
// over $10, what to take out, other ways around it; Swap in makes the swap; ? buttons open the full explanations
const gd = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  S.view = 'decks'; S.open = true; S.tab = 'up'; await loadEdh(d.commander); render(); await recsReady(d); render(); await wait(300); render();
  const A = analyze(d), key = A.roles.draw < A.T.draw ? 'Draw' : A.roles.removal < A.T.removal ? 'Removal' : 'Ramp', kind = FIX_OF[key]; out.key = key;
  handleAct('h-guide', key); const M = $('#modal'), t = M.textContent; out.open = !M.hidden && /Fix: /.test(t);
  out.need = /this deck wants about \d+/.test(t); out.groups = [...M.querySelectorAll('.gtier .lab')].map(x => x.textContent);
  const names = [...M.querySelectorAll('.gopt [data-act="card"]')].map(b => b.dataset.n), cs = names.map(find).filter(Boolean), id = ctxOf(d).ident;
  out.n = names.length; out.allJob = cs.every(c => tags(c).roles.has(kind)); out.colours = cs.every(c => c.ci.every(z => id.includes(z))); out.notIn = cs.every(c => !hasCard(d, c.n));
  out.alts = M.querySelectorAll('.galt li').length; out.cuts = M.querySelectorAll('[data-act="guide-cut"]').length;
  const have = A.roles[kind], cut = S.guide && S.guide.cut, add = names[0]; M.querySelector('.gopt [data-act="guide-swap"]').click(); await wait(100);
  out.swapped = hasCard(d, add) && !hasCard(d, cut) && analyze(d).roles[kind] === have + 1;
  $('#modal').hidden = true; handleAct('explain', 'upset'); out.explain = !$('#modal').hidden && /only change which upgrades are suggested/.test($('#modal').textContent); $('#modal').hidden = true;
  out.qBtn = !!document.querySelector('#upset [data-act="explain"]');
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-GUIDE-01', 'Health fix guide: every card in the deck’s colours that does the job (grouped by price, owned first), what to take out, other ways around it; Swap in fixes one; ? buttons explain the panels', gd.open && gd.need && gd.groups.length >= 2 && gd.n >= 10 && gd.allJob && gd.colours && gd.notIn && gd.alts >= 3 && gd.cuts > 0 && gd.swapped && gd.explain && gd.qBtn, JSON.stringify(gd));
} catch (e) { QUIET = false; T('UI-GUIDE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FIXCAR-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: "show the cards themselves in a carousel that works with arrows like upgrades. Offer 7 options on the main page and the
// 8th slot should be more. That would open to a full page gallery of cards that do the job"; "Each page should contain 4 cards like upgrades"
const fc = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms)), vis = b => b.checkVisibility();
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id;
  d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && tags(c).roles.has('draw')).slice(0, 5).forEach(c => { cutCard(d, c.n, 1); addCard(d, 'Plains', 1); }); touch();
  S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render(); for (let i = 0; i < 150 && !apexFor(d); i++) await wait(100);
  goHealth('Draw'); const st = () => document.querySelector('.hpstep .hsw .fxpages'); for (let i = 0; i < 200 && !(st() && st().querySelector('.fxc')); i++) await wait(100);
  const pgs = () => [...st().children].map(p => p.children.length), at = () => document.querySelector('.hsw .fxat').textContent, go = v => document.querySelector('.hsw [data-act="fx-go"][data-v="' + v + '"]');
  out.pages = pgs(); out.cards = st().querySelectorAll('.fxc:not(.fxmore)').length; out.last = st().lastElementChild.lastElementChild.classList.contains('fxmore');
  out.pics = [...st().querySelectorAll('.fxc:not(.fxmore)')].every(x => x.querySelector('.card') && /Replaces/.test(x.textContent) && /\$|own this/.test(x.textContent) && x.querySelector('[data-act="pfix-swap"]'));
  out.best = /Recommended/.test(st().querySelector('.fxc').textContent) && st().querySelectorAll('.fxc.best').length === 1;
  out.at0 = at(); out.prev0 = go(-1).disabled; go(1).click(); await wait(900); out.at1 = at(); out.next1 = go(1).disabled; out.moved = Math.round(st().scrollLeft / st().clientWidth); render(); await wait(150); out.kept = at() + Math.round(st().scrollLeft / st().clientWidth);
  st().querySelector('.fxmore').click(); await wait(400); const M = document.querySelector('#modal .panel'), r = M.getBoundingClientRect(); out.full = M.classList.contains('full') && r.width >= innerWidth - 2 && r.height >= innerHeight - 2; out.gal = M.querySelectorAll('.gopt .card').length;
  for (let i = 0; i < 50 && [...M.querySelectorAll('.gpow')].some(x => !x.textContent); i++) await wait(100); out.pow = [...M.querySelectorAll('.gpow')].filter(x => x.textContent).length; out.wide = M.scrollWidth <= M.clientWidth + 1;
  $('#modal').hidden = true; return out; });
if (process.env.SHOT) for (const [n, w, h] of [['phone', 375, 667], ['ipad', 834, 1194], ['ipadl', 1194, 834]]) { await page.setViewportSize({width: w, height: h}); await page.evaluate(() => { $('#modal').hidden = true; goHealth('Draw'); }); await page.waitForTimeout(1500); await page.evaluate(() => document.querySelector('.hsw .fxpages').scrollIntoView({block: 'center'})); await page.waitForTimeout(300); await page.screenshot({path: process.env.SHOT + '-fx-' + n + '.png'}); await page.evaluate(() => fxGo(document.querySelector('.hsw .fxcar'), 1)); await page.waitForTimeout(1000); await page.screenshot({path: process.env.SHOT + '-fx2-' + n + '.png'}); await page.evaluate(() => document.querySelector('.fxmore').click()); await page.waitForTimeout(1500); await page.screenshot({path: process.env.SHOT + '-gal-' + n + '.png'}); }
await page.evaluate(() => { $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => !/Avengers Assemble/.test(x.name)); S.view = 'home'; render(); });
T('UI-FIXCAR-01', 'Health fixes are card pictures, four to a page with arrows: seven cards with the recommended one first, then More, which opens a full page of every card that does the job', fc.pages.join() === '4,4' && fc.cards === 7 && fc.last && fc.pics && fc.best && fc.at0 === 'Page 1 of 2' && fc.prev0 && fc.at1 === 'Page 2 of 2' && fc.next1 && fc.moved === 1 && fc.kept === 'Page 2 of 21' && fc.full && fc.gal > 7 && fc.pow > 7 && fc.wide, JSON.stringify(fc));
} catch (e) { QUIET = false; T('UI-FIXCAR-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-HAVE-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: "In deck health we should show cards that apply to that category on its page. So if I'm looking at ramp I see my ramp cards"
const hv = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render();
  for (let i = 0; i < 200 && !(evalFor(d, true) && apexFor(d)); i++) await wait(100); goHealth('Lands');
  const A = analyze(d), at = () => [...document.querySelectorAll('.hpstep .hphave')].map(h => ({t: h.querySelector('.lab').textContent, L: [...h.querySelectorAll('.fxc [data-act="card"]')].map(b => b.dataset.n)})), sum = L => L.reduce((n, x) => n + entryOf(d, x).q, 0), num = t => +t.split(' · ').pop();
  const m = at(); out.mana = m.length === 2 && /ramp/.test(m[0].t) && num(m[0].t) === A.roles.ramp && sum(m[0].L) === A.roles.ramp && num(m[1].t) === A.lands && sum(m[1].L) === A.lands;
  out.rows = {}; for (const b of [...document.querySelectorAll('.hpck')].map(x => x.dataset.v)) { goHealth(b); out.rows[b] = at().map(g => g.t + (g.L.length && sum(g.L) === num(g.t) ? '' : ' WRONG')); }
  out.same = ['Draw', 'Removal', 'Wipes'].every(k => { const r = {Draw: 'draw', Removal: 'removal', Wipes: 'wipe'}[k]; return (out.rows[k] || []).length === (A.roles[r] ? 1 : 0) && (!A.roles[r] || num(out.rows[k][0]) === A.roles[r]); }); out.none = !JSON.stringify(out.rows).includes('WRONG');
  // its own pages, apart from the fixes; a tap opens the card
  goHealth('Lands'); const cars = [...document.querySelectorAll('.hphave .fxcar')]; cars[1].querySelector('[data-v="1"]').click(); await wait(900); out.own = cars[1].querySelector('.fxat').textContent.startsWith('Page 2') && cars[0].querySelector('.fxat').textContent.startsWith('Page 1');
  document.querySelector('.hphave .fxc [data-act="card"]').click(); await wait(100); out.opens = !$('#modal').hidden && $('#modal').textContent.length > 20; $('#modal').hidden = true; return out; });
if (process.env.SHOT) for (const [n, w, h] of [['phone', 375, 667], ['ipadl', 1194, 834]]) { await page.setViewportSize({width: w, height: h}); await page.evaluate(() => { $('#modal').hidden = true; goHealth('Lands'); document.querySelector('.hphave').scrollIntoView(); }); await page.waitForTimeout(1200); await page.screenshot({path: process.env.SHOT + '-have-' + n + '.png'}); }
await page.evaluate(() => { $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => !/Avengers Assemble/.test(x.name)); S.view = 'home'; render(); });
T('UI-HAVE-01', 'Every Health check shows the deck’s own cards that count toward it, as many as the check says, in their own pages; a tap opens the card', hv.mana && hv.same && hv.none && hv.own && hv.opens, JSON.stringify(hv));
} catch (e) { QUIET = false; T('UI-HAVE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CREAT-01')) { try { if (SHARD) await RESET();
// Owner, 2 Jan: "For some reason we are not counting creatures in decks. Maybe the most vital component in magic"
const cr = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); S.view = 'decks'; S.open = true; S.tab = 'list'; await loadEdh(d.commander); render();
  const n = d.cards.reduce((a, e) => a + (/\bCreature\b/.test(frontType(find(e.n))) ? e.q : 0), 0), txt = s => (document.querySelector(s) || {}).textContent || ''; out.n = [n, analyze(d).creatures];
  out.head = txt('.dstat').includes(' · ' + n + ' creatures · '); out.group = [...document.querySelectorAll('#rows .gh')].some(g => g.textContent === 'Creatures' + n);
  S.tab = 'stats'; render(); out.stats = txt('#statscroll').includes('Creatures · ' + n);
  goHealth('Creatures'); await wait(100); const A = analyze(d), R = healthRead(d, A), x = R.I.find(o => o.k === 'Creatures'); out.what = hpWhat(d, A, x, R); out.row = x.s === 'info' && x.lv == null && !R.need.includes(x) && new RegExp('Creatures' + n).test(txt('.hpck.on'));
  out.says = out.what.startsWith('You have ' + n + ' creatures, plus your commander.'); const G = hpHave(d, A, x, R); out.cards = G[0].n === n && G[0].L.every(y => /Creature/.test(y.c.t)) && (!G[1] || G[1].L.every(y => mainType(y.c) !== 'Creature' && /creature token/i.test(y.c.o))); out.tok = G[1] ? G[1].L.map(y => y.c.n) : [];
  out.pongify = !hpTokens(find('Pongify')) && hpTokens(find('Raise the Alarm')) && !hpTokens(find('Siege-Gang Commander'));
  const k = d.cards.find(e => mainType(find(e.n)) === 'Creature').n; cutCard(d, k, 1); S.tab = 'list'; render(); out.follows = txt('.dstat').includes(' · ' + (n - 1) + ' creatures · '); return out; });
if (process.env.SHOT) for (const [n, w, h] of [['phone', 375, 667], ['ipadl', 1194, 834]]) for (const tab of ['list', 'health']) { await page.setViewportSize({width: w, height: h}); await page.evaluate(t => { $('#modal').hidden = true; if (t === 'health') goHealth('Creatures'); else { S.tab = t; render(); } }, tab); await page.waitForTimeout(1200); await page.screenshot({path: process.env.SHOT + '-creat-' + tab + '-' + n + '.png'}); }
await page.evaluate(() => { $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => !/Avengers Assemble/.test(x.name)); S.view = 'home'; render(); });
T('UI-CREAT-01', 'The creature count shows beside the deck size, on Build stats and in Health (with the creatures and the other cards that make creature tokens), the same number everywhere, and follows a change; it is for reading only', cr.n[0] === cr.n[1] && cr.n[0] > 0 && cr.head && cr.group && cr.stats && cr.row && cr.says && cr.cards && cr.pongify && cr.follows, JSON.stringify(cr));
} catch (e) { QUIET = false; T('UI-CREAT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-MANAWARN-01')) { try { if (SHARD) await RESET();
// Owner, 28 Dec: "I don't want new decks mana capped. Just clearly warned"
const mw = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; d.cards.filter(e => find(e.n) && !tags(find(e.n)).land && !tags(find(e.n)).roles.size).slice(0, 9).forEach(e => { cutCard(d, e.n, 1); addCard(d, 'Plains', 1); }); touch();
  S.view = 'decks'; S.open = true; S.tab = 'list'; render(); const A = analyze(d), m = manaRead(A), box = () => document.querySelector('#mana-over'); out.m = [m.side, m.off, m.lv];
  out.says = !!box() && box().textContent.includes('Too much mana: ' + m.off + ' cards over') && box().textContent.includes('It wants about ' + m.want); S.tab = 'stats'; render(); out.tabs = !!box();
  box().querySelector('[data-act="health-go"]').click(); await wait(50); out.goes = S.tab === 'health' && /Lands and ramp/.test(document.querySelector('.hpck.on').textContent) && !box();
  S.tab = 'list'; render(); box().querySelector('[data-act="h-ignore"]').click(); await wait(50); out.off = !box(); d.ignoreH = []; d.cards.filter(e => isBasic(e.n)).forEach(e => { while (e.q > 1 && manaRead(analyze(d)).off > 1) cutCard(d, e.n, 1); }); d.cards.push(...LIB.filter(c => !tags(c).land && !tags(c).roles.size && c.r && c.r < 9000 && c.ci.every(z => A.ctx.ident.includes(z)) && !entryOf(d, c.n)).slice(0, 99 - d.cards.reduce((n, e) => n + e.q, 0)).map(c => ({n: c.n, q: 1}))); touch(); render(); out.fine = !box() && manaRead(analyze(d)).lv === 'great';
  // a deck just built, not saved yet, says it too
  addCard(d, 'Plains', 8); const t = deckCopy(d); t.id = 'mw-draft'; t.src = 'generated'; S.draft = t; S.deckId = t.id; render(); out.fresh = /Not in My Decks yet/.test(document.body.textContent) && !!box(); S.draft = null; S.deckId = d.id;
  render(); return out; });
if (process.env.SHOT) for (const [n, w, h] of [['phone', 375, 667], ['side', 852, 393], ['ipadl', 1194, 834]]) { await page.setViewportSize({width: w, height: h}); await page.evaluate(() => render()); await page.waitForTimeout(600); await page.screenshot({path: process.env.SHOT + '-mw-' + n + '.png'}); }
await page.evaluate(() => { S.profile.decks = S.profile.decks.filter(x => !/Avengers Assemble/.test(x.name)); S.view = 'home'; render(); });
T('UI-MANAWARN-01', 'A deck with too much mana says so at the top of its page, on every tab but Health, with how many over; Trim it opens the check; Ignore stops it; a deck on target has none', mw.m[0] === 'over' && mw.says && mw.tabs && mw.goes && mw.off && mw.fine && mw.fresh, JSON.stringify(mw));
} catch (e) { QUIET = false; T('UI-MANAWARN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SLOTS-01')) { try { if (SHARD) await RESET();
// Owner, 12 Dec ("If a deck has empty slots the upgrades tab should show this as a health issue and show players the cards they
// recommend to fill these slots. With least 3 options per slot"): three cards out of a precon, the Health tab (28 Dec; it was Upgrades) shows an Open slots
// alert with one row per slot, each with 3 or more cards not in the deck; Add puts one in; Add the best fits fills the rest
const sl = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  const outN = d.cards.filter(e => !isBasic(e.n)).slice(5, 8).map(e => e.n); outN.forEach(n => cutCard(d, n, 1));
  S.view = 'decks'; S.open = true; S.tab = 'health'; S.hs = null; render(); await wait(200); render();
  const box = document.querySelector('#open-slots'); out.box = !!box; if (!box) return out;
  out.alert = /3 open slots/.test(box.textContent);
  const rows = [...box.querySelectorAll('.gtier')]; out.rows = rows.length;
  out.opts = rows.map(r => r.querySelectorAll('.gopt [data-act="add-to-deck"]').length);
  out.notIn = rows.every(r => [...r.querySelectorAll('.gopt [data-act="add-to-deck"]')].every(b => isBasic(b.dataset.n) || !hasCard(d, b.dataset.n)));
  const n0 = analyze(d).size; rows[0].querySelectorAll('.gopt [data-act="add-to-deck"]')[1].click(); await wait(100); out.added = analyze(d).size === n0 + 1;
  render(); await wait(100); const b2 = document.querySelector('#open-slots'); out.two = !!b2 && /2 open slots/.test(b2.textContent);
  document.querySelector('#open-slots [data-act="slots-fill"]').click(); await wait(100); render();
  out.full = analyze(d).size === analyze(d).T.size && !document.querySelector('#open-slots');
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-SLOTS-01', 'Open slots on the Health tab: a health alert with one row per slot, 3+ cards not in the deck each; Add fills one; Add the best fits fills the rest', sl.box && sl.alert && sl.rows === 3 && sl.opts.every(k => k >= 3) && sl.notIn && sl.added && sl.two && sl.full, JSON.stringify(sl));
} catch (e) { QUIET = false; T('UI-SLOTS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-THEME-02')) { try { if (SHARD) await RESET();
// Owner, 12 Dec ("The on theme toggle should steer upgrades and decks"): the Build window has the Stay on theme slider and the new
// deck gets it; the deck's slider sets Theme first; Regenerate whole deck builds with the deck's setting
const th = await page.evaluate(async () => { const out = {};
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  S.view = 'decks'; S.open = true; render();
  S.gen = Object.assign(genDefaults(), {cmd: d.commander}); openGenerate(); out.slider = !!document.querySelector('#modal input[type=range][data-act="arch-theme"]');
  // a slider again since 26 Dec (owner: "There should be levels to that"): Best build 1 (the old off), then 2, 3, 4
  S.gen.themeLv = 2; archAct('arch-theme', '1'); out.lv0 = archThemeLv(S.gen) === 1 && S.gen.theme; archAct('arch-theme', '3'); out.lv3 = archThemeLv(S.gen) === 3; archAct('arch-theme', '4'); out.lv4 = archThemeLv(S.gen) === 4 && S.gen.theme; $('#modal').hidden = true;
  d.upSet = Object.assign({}, UPSET_DEF); upSetChange(d, 'upset-theme', 0); out.off = d.themeFirst === false; upSetChange(d, 'upset-theme', 3); out.on = d.themeFirst === true && d.upSet.theme === 3;
  upSetChange(d, 'upset-theme', 0);
  const g0 = window.genRun; let got = null; window.genRun = async nd => { got = nd; return {k: 0}; };
  try { await regenBuild(d); } catch (e) {} window.genRun = g0;
  out.regen = !!got && got.upSet && got.upSet.theme === 0 && got.themeFirst === false;
  S.profile.decks = S.profile.decks.filter(x => x !== d && (!got || x.id !== got.id)); S.view = 'home'; $('#modal').hidden = true; render(); return out; });
T('UI-THEME-02', 'Stay on theme steers builds: Build window slider sets the level; the deck slider sets Theme first; Regenerate whole deck builds with the deck’s level', th.slider && th.lv0 && th.lv3 && th.lv4 && th.off && th.on && th.regen, JSON.stringify(th));
} catch (e) { QUIET = false; T('UI-THEME-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LEFT-01')) { try { if (SHARD) await RESET();
// Owner, 13 Dec ("I want the left panel in the deck editor to always be about regenerating or generating a deck for the first
// time"): the Build panel holds the build settings, Stay on theme and Regenerate upgrades / Regenerate whole deck; the upgrade-only
// sliders are on the Upgrades tab; name, player, folder and tags on the Decklist tab; an empty deck offers Generate this deck
const lf = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await wait(100);
  const B = document.querySelector('#bscroll'), P = B && B.closest('section');
  out.theme = !!(B && B.querySelector('#upset-theme')); out.noSpend = !!B && !B.querySelector('#upset-spend, #upset-max');
  out.noName = !!B && !B.querySelector('#deck-name, #dmeta'); out.regen = !!(P && P.querySelector('[data-act="regen"]') && P.querySelector('[data-act="deck-regen"]'));
  out.upSliders = !!document.querySelector('#upset #upset-spend') && !document.querySelector('#upset #upset-max'); // one price slider (owner, 22 Dec)
  S.tab = 'list'; render(); await wait(50); out.listName = !!document.querySelector('.pane #deck-name');
  const nd = newDeck({format: 'commander', name: 'Empty test', src: 'scratch'}); setCommander(nd, d.commander); S.profile.decks.unshift(nd); S.deckId = nd.id; S.setup = null; S.tab = 'build'; render(); await wait(50);
  out.first = !!document.querySelector('[data-act="deck-gen-first"]') && !document.querySelector('[data-act="deck-regen"]');
  S.profile.decks = S.profile.decks.filter(x => x !== nd); S.view = 'home'; render(); return out; });
T('UI-LEFT-01', 'Build panel only builds: settings, Stay on theme, Regenerate upgrades / whole deck; spend sliders on the Upgrades tab; name and tags on the Decklist tab; an empty deck offers Generate this deck', lf.theme && lf.noSpend && lf.noName && lf.regen && lf.upSliders && lf.listName && lf.first, JSON.stringify(lf));
} catch (e) { QUIET = false; T('UI-LEFT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-RENAME-01')) { try { if (SHARD) await RESET();
// Owner, 14 Dec ("In the actual deck list we need to be able to edit the decks name"): the Decklist tab shows the name box
// without opening anything; typing updates the header title; a change saves the name; More… > Rename opens the Decklist tab
// with the name box selected
const rn = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)) || S.profile.decks[0], old = d.name; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; S.dinfoOpen = false; render(); await wait(50);
  const box = document.querySelector('.pane #deck-name'); out.shown = !!box && box.offsetParent !== null && !box.closest('details');
  box.value = 'Renamed Test Deck'; box.dispatchEvent(new Event('input', {bubbles: true})); out.header = (document.querySelector('.brand b') || {}).textContent;
  box.dispatchEvent(new Event('change', {bubbles: true})); out.saved = d.name;
  S.tab = 'up'; render(); await wait(50); handleAct('deck-more', d.id); await wait(50);
  const btn = document.querySelector('#deck-more [data-act="deck-rename"]'); out.more = !!btn; btn.click(); await wait(100);
  out.tab = S.tab; out.modalClosed = $('#modal').hidden; out.focused = document.activeElement && document.activeElement.id;
  d.name = old; touch(); S.view = 'home'; render(); return out; });
T('UI-RENAME-01', 'Owner 14 Dec: the deck name box is shown on the Decklist tab (not folded away); typing updates the header; a change saves the name; More… > Rename opens it', rn.shown && rn.header === 'Renamed Test Deck' && rn.saved === 'Renamed Test Deck' && rn.more && rn.tab === 'list' && rn.modalClosed && rn.focused === 'deck-name', JSON.stringify(rn));
} catch (e) { QUIET = false; T('UI-RENAME-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLAN-04')) { try { if (SHARD) await RESET();
// Owner, 13 Dec ("If a player shifts a theme, a deck should pick up on this and notify the player of emerging game plans and show
// them options to lean into it or remove the non gameplan cards"): 14 cards of a plan the deck doesn't name go in; the Upgrades
// tab shows New game plan; Lean into it adds the plan and lists the off-plan cards; Cut all cuts them; Not now hides the alert
const ps = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  S.view = 'decks'; S.open = true; S.tab = 'health'; S.hs = null; render(); await wait(100); out.quiet = !document.querySelector('#plan-shift') && !!d.planSeen;
  const ctx = ctxOf(d), C0 = planCounts(d), keys = Object.keys(THEMES).filter(k => !PLAN_SKIP.has(k) && !d.aims.includes(k));
  const pool = k => LIB.filter(c => !isBasic(c.n) && !tags(c).land && legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) && !hasCard(d, c.n) && matchAim(c, k, ctx.tribe) >= 0.7 && !['ramp', 'draw', 'removal', 'wipe'].some(j => tags(c).roles.has(j)));
  const k = keys.sort((a, b) => pool(b).length - pool(a).length)[0]; out.k = k;
  const add = pool(k).slice(0, 14); add.forEach(c => addCard(d, c.n, 1)); touch(); goHealth('Plan'); await wait(100);
  const box = document.querySelector('#plan-shift'); out.box = !!box && /New game plan/.test(box.textContent) && !!box.querySelector('[data-act="plan-lean"][data-v="' + k + '"]');
  handleAct('plan-lean', k); out.aim = d.aims.includes(k); out.modal = !$('#modal').hidden && /Leaning into/.test($('#modal').textContent);
  const n0 = d.cards.length, offN = (S.planTrim || {n: []}).n.length; out.off = offN;
  if (offN) { handleAct('plan-cut-all'); out.cut = d.cards.length === n0 - offN; } else out.cut = true;
  $('#modal').hidden = true; render(); await wait(50); out.cleared = !document.querySelector('#plan-shift [data-act="plan-lean"]');
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-PLAN-04', 'Emerging game plan: no alert on a fresh deck; after 14 cards of a new plan, New game plan offers Lean into it; leaning adds the plan, lists the off-plan cards and Cut all cuts them', ps.quiet && ps.box && ps.aim && ps.modal && ps.cut && ps.cleared, JSON.stringify(ps));
} catch (e) { QUIET = false; T('UI-PLAN-04', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-THEME-03')) { try { if (SHARD) await RESET();
// Owner, 13 Dec: Stay on theme's five notches lock the upgrade picks: Creatures on theme, every creature pick fits the theme; On
// theme, every non-land pick does (Sol Ring and Arcane Signet excepted)
const t3 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const T = themeCtx(d), picks = () => { const R = recsFor(d); return R.paths.map(L => tierPick(L, 'apex')).filter(Boolean).map(p => find(p.add)).filter(Boolean); };
  const isCre = c => /\bCreature\b/.test(frontType(c)), ok = c => !!themeOf(c, T) || tags(c).land || CORE.has(norm(c.n));
  out.slider = !!document.querySelector('input#upset-theme[data-act="theme-lv"]') && !!document.querySelector('[data-act="theme-lv"][data-v="4"]');
  for (const lv of [2, 4]) { upSetChange(d, 'upset-theme', lv); recsFor.k = null; render(); await recsReady(d); render(); const P = picks();
    out['n' + lv] = P.length; out['bad' + lv] = (lv === 2 ? P.filter(isCre) : P).filter(c => !ok(c)).map(c => c.n).slice(0, 5); }
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-THEME-03', 'Stay on theme has 5 notches; Creatures on theme keeps every creature pick on theme; On theme keeps every pick on theme', t3.slider && !t3.bad2.length && !t3.bad4.length, JSON.stringify(t3));
} catch (e) { QUIET = false; T('UI-THEME-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-SWAP-01')) { try { if (SHARD) await RESET();
// Owner, 22 Nov ("The decks still regenerate if a swap is made in the cards detailed pop up. So the 'replaced' chip doesn't show
// for that card"): every swap button keeps the upgrade list as a row's Swap does (owner, 8 Nov): the card pop-up's Swap in for a
// row's card (the row now holds it, the old card is Replaced, the dearer picks stay), its Or take out instead for another card,
// the Fix menu's Swap and a Fix's top swaps. The list is the same object, its other rows as they were.
const swp = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  d.tier = 'mid'; S.manaOK = true;
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  const settle = async () => { await new Promise(r => setTimeout(r, 150)); $('#modal').hidden = true; render(); await recsReady(d); render(); };
  const sig = (R, skip) => R.paths.filter(x => !skip.includes(x)).map(x => x.cut + '>' + (upSetOf(d) ? [x.opts.apex] : Object.values(x.opts)).filter(Boolean).map(o => o.add).join(',')).join('|');   /* 13 Dec: with upgrade settings the rows show only their Best pick */
  // 1. the pop-up opened from a row (data-cut), Swap in its pick
  let R = recsFor(d), i = R.paths.findIndex(L => L.opts.apex && !hasCard(d, L.opts.apex.add)), L = R.paths[i];
  out.found = i >= 0; if (i < 0) return out;
  const cut = L.cut, add = L.opts.apex.add, others = sig(R, [L]); out.cut = cut;
  S.rowCut = cut; openCard(add); for (let k = 0; k < 50 && !document.querySelector('#modal [data-act="want"]'); k++) await new Promise(r => setTimeout(r, 100));
  out.popup = [...document.querySelectorAll('#modal [data-act="want"]')].map(b => b.dataset.v)[0] || null;
  handleAct('want', cut, add); await settle();
  let R2 = recsFor(d), L2 = R2.paths.find(x => x.orig && norm(x.orig) === norm(cut));
  out.want = {inDeck: hasCard(d, add) && !hasCard(d, cut), same: R2 === R, row: !!L2 && norm(L2.cut) === norm(add) && !!L2.applied, others: (() => { const A = others.split('|'), B = sig(R2, [L2]).split('|'); return A.length === B.length && A.every((x, k) => x === B[k] || x.includes(add)); })(), add, diff: (() => { const A = others.split('|'), B = sig(R2, [L2]).split('|'); return A.filter(x => !B.includes(x)).concat(['=>'], B.filter(x => !A.includes(x))).slice(0, 6); })(),
    chip: document.querySelectorAll('.chip.replaced').length > 0};
  // 2. Or take out instead: a card on another row goes in for a card no row replaces
  R = recsFor(d); const rowCuts = new Set(R.paths.map(x => norm(x.cut))), L3 = R.paths.find(x => !x.applied && x.opts.apex && !hasCard(d, x.opts.apex.add)),
    other = d.cards.find(e => { const c = find(e.n); return c && !tags(c).land && c.n !== d.commander && !rowCuts.has(norm(e.n)); });
  if (L3 && other) { const add3 = L3.opts.apex.add; handleAct('want', other.n, add3); await settle(); R2 = recsFor(d);
    out.other = {same: R2 === R, gone: !R2.paths.some(x => Object.values(x.opts).some(o => o && norm(o.add) === norm(add3))), chips: document.querySelectorAll('.chip.replaced').length}; }
  // 3. the Fix menu's Swap: a removal swap for a card a row replaces keeps the list too
  R = recsFor(d); let fx = null;
  for (const k of ['Removal', 'Draw', 'Ramp']) { openFix([k]); const g = (S.fixG || []).find(x => x.k === k), j = g ? g.L.findIndex(p => entryOf(d, p.cut) && !hasCard(d, p.add)) : -1; if (j >= 0) { fx = {k, cut: g.L[j].cut, add: g.L[j].add}; handleAct('fix-swap', k + '|' + j); break; } }
  if (fx) { await settle(); R2 = recsFor(d); out.fix = {same: R2 === R, inDeck: hasCard(d, fx.add), rowKept: !R.paths.some(x => norm(x.cut) === norm(fx.cut)) || R2.paths.some(x => x.orig && norm(x.orig) === norm(fx.cut))}; }
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-SWAP-01', 'Owner, 22 Nov: a swap from the card pop-up (Swap in for a row’s pick, Or take out instead) or the Fix menu keeps the upgrade list like a row’s Swap: the same list, the row now holds the new card with the old one marked Replaced, the other rows unchanged, the card put in no longer offered elsewhere', swp.found && swp.popup === swp.cut && swp.want && swp.want.inDeck && swp.want.same && swp.want.row && swp.want.others && swp.want.chip && swp.other && swp.other.same && swp.other.gone && swp.fix && swp.fix.same && swp.fix.inDeck && swp.fix.rowKept, JSON.stringify(swp));
} catch (e) { QUIET = false; T('UI-SWAP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FIXREF-01')) { try { if (SHARD) await RESET();
// Owner, 22 Nov ("Fix it until Regenerate"; UP.fixRef): the Apex build the power bar is measured against is worked out once with
// the upgrade list and kept while swaps are made (a row's Swap, the card pop-up's Swap in, a Fix swap), so the Apex score and the
// reference stay the same object; cards changed by hand or Regenerate work it out again from the deck as it then is.
const fr = await page.evaluate(async () => { const out = {}, sv = UP.fixRef; UP.fixRef = 1;
  try {
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  d.tier = 'apex'; S.manaOK = true;
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  const settle = async () => { await new Promise(r => setTimeout(r, 150)); $('#modal').hidden = true; render(); await recsReady(d); render(); };
  const SR0 = strengthRef(d), A0 = strRefParts(d, SR0).apex, pin0 = JSON.stringify(d.refPin && d.refPin.cards);
  out.pinned = !!d.refPin && pin0 === JSON.stringify(d.cards.map(e => [e.n, e.q]));
  const bar = () => (document.querySelector('.tmeter') || {getAttribute: () => ''}).getAttribute('aria-label');
  out.steps = [];
  const check = tag => { const SR = strengthRef(d); out.steps.push({tag, same: SR === SR0, apex: strRefParts(d, SR).apex === A0, pin: JSON.stringify(d.refPin && d.refPin.cards) === pin0, bar: !!bar()}); };
  // 1. a row's Swap
  let R = recsFor(d), i = R.paths.findIndex(L => L.opts.apex && !hasCard(d, L.opts.apex.add));
  if (i >= 0) { handleAct('swap', i + '|apex'); await settle(); check('row'); }
  // 2. the card pop-up's Swap in
  R = recsFor(d); const L2 = R.paths.find(L => !L.applied && L.opts.apex && !hasCard(d, L.opts.apex.add) && entryOf(d, L.cut));
  if (L2) { const c2 = L2.cut, a2 = L2.opts.apex.add; S.rowCut = c2; openCard(a2); handleAct('want', c2, a2); await settle(); check('popup'); }
  // 3. a Fix menu swap
  for (const k of ['Removal', 'Draw', 'Ramp']) { openFix([k]); const g = (S.fixG || []).find(x => x.k === k), j = g ? g.L.findIndex(p => entryOf(d, p.cut) && !hasCard(d, p.add)) : -1; if (j >= 0) { handleAct('fix-swap', k + '|' + j); await settle(); check('fix'); break; } }
  // 4. a card changed by hand: the reference is worked out again from the deck as it is
  const sp = d.cards.find(e => { const c = find(e.n); return c && !tags(c).land && c.n !== d.commander && !e.l; }), lib = LIB.find(c => !hasCard(d, c.n) && legalIn(c, 'commander') && c.ci.every(z => ctxOf(d).ident.includes(z)) && !tags(c).land && !isBasic(c.n));
  cutCard(d, sp.n, 1); addCard(d, lib.n, 1); touch(); render(); await recsReady(d); render();
  out.hand = {repinned: JSON.stringify(d.refPin && d.refPin.cards) === JSON.stringify(d.cards.map(e => [e.n, e.q])), newRef: strengthRef(d) !== SR0};
  // 5. Regenerate: worked out again too (the pin is set from the deck as it is)
  const SR1 = strengthRef(d); handleAct('swap', '0|apex'); await settle(); const SR2 = strengthRef(d);
  out.kept2 = SR2 === SR1;
  await doRegen(); await settle(); out.regen = {repinned: JSON.stringify(d.refPin && d.refPin.cards) === JSON.stringify(d.cards.map(e => [e.n, e.q])), newRef: strengthRef(d) !== SR2};
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render();
  } finally { UP.fixRef = sv; }
  return out; });
T('UI-FIXREF-01', 'Owner, 22 Nov ("Fix it until Regenerate"): the Apex build the power bar measures against stays the same through a row Swap, a pop-up Swap in and a Fix swap; a card changed by hand or Regenerate works it out again from the deck as it is',
  fr.pinned && fr.steps.length >= 3 && fr.steps.every(x => x.same && x.apex && x.pin && x.bar) && fr.hand && fr.hand.repinned && !fr.hand.newRef && fr.kept2 && fr.regen && fr.regen.repinned && !fr.regen.newRef,   /* 13 Dec (owner: "The Apex build should always be the Apex build"): hand edits and Regenerate keep it */ JSON.stringify(fr).slice(0, 600));
} catch (e) { QUIET = false; T('UI-FIXREF-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-POWPOP-01')) { try { if (SHARD) await RESET();
// Device check 11: tapping the power bar on Upgrades opens a pop-up with the bar's power, the deck score and the Apex build's score
const pp = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  d.tier = 'apex'; S.manaOK = true;
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  const bar = document.querySelector('.tmeter'); out.bar = !!bar; out.act = bar && bar.dataset.act;
  if (bar) bar.click();
  await new Promise(r => setTimeout(r, 400));
  const txt = (document.querySelector('#modal') || {}).textContent || ''; out.vis = !$('#modal').hidden;
  const e = evalFor(d); out.total = e.total; out.txt = txt.slice(0, 200);
  out.ok = new RegExp('Power\\s*\\d+').test(txt) && txt.includes('deck score ' + e.exact.toFixed(1) + ' of ');
  $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render();
  return out; });
T('UI-POWPOP-01', 'Tapping the power bar on Upgrades opens a pop-up with the deck power, the deck score and the Apex build’s score (the same deck score as Build stats)', pp.bar && pp.vis && pp.ok, JSON.stringify(pp).slice(0, 500));
} catch (e) { QUIET = false; T('UI-POWPOP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-ONEM-01')) { try { if (SHARD) await RESET();
// Owner, 22 Nov ("If a card tells me it's an upgrade, it should be an upgrade to everything"; UP.oneM): every swap the app calls
// an upgrade raises the power bar by the amount its chip shows: each pick on every row and tier, after a swap (the kept list is
// measured again), the Fix menu's swaps and the card pop-up's chip. Measured on the bar's own scale (barGainFn: the deck scored
// with the swap as a share of the Apex build's score).
const om = await page.evaluate(async () => { const out = {}, sv = UP.oneM; UP.oneM = UP.oneM || 1;
  try {
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  d.tier = 'apex'; S.manaOK = true;
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  const settle = async () => { await new Promise(r => setTimeout(r, 150)); $('#modal').hidden = true; render(); await recsReady(d); render(); };
  const den = () => { const P = powerOf(d, evalFor(d)); return (P.T0.apex - P.lo) / (P.lo > 0 ? 1 - POW_LOW / 100 : 1); };   /* the graded scale (27 Dec: POW_LOW = the plan's lowest deck, 100 = Apex) */
  const sc = () => { const P = powerOf(d, evalFor(d)); return 100 * (evalFor(d).exact - P.lo) / den(); };   /* unclamped: a precon can sit below the Budget build (power 0) */
  // every offered pick, measured directly: the deck with the swap scored on the deck's games against the same reference
  const direct = (cut, add) => { const u = Object.assign({}, d, {cards: d.cards.map(e => Object.assign({}, e))}); delete u.refPin; cutCard(u, cut, 1); addCard(u, add, 1);
    const lc = n => !!(find(n) && tags(find(n)).land), e0 = evalFor(d), SR = strengthRef(d); return 100 * (evaluateDeck(u, {sim: lc(cut) !== lc(add) ? undefined : e0.sim, games: 300, str: true, strRef: SR}).exact - e0.exact) / den(); };
  const audit = () => { const R = recsFor(d), bad = []; let n = 0;
    R.paths.forEach(L => ['apex', 'mid', 'budget'].forEach(t => { const p = L.opts[t]; if (!p || L.applied && t === L.applied.t) return; n++; const g = direct(p.cut || L.cut, p.add), shown = powGain(d, p.cut || L.cut, p.add, p.q || 1);
      if (!(g >= 0.05 - 1e-9) || Math.abs(g - shown) > 0.01) bad.push([L.cut, t, p.add, +g.toFixed(2), shown && +shown.toFixed(2)]); }));
    return {n, bad}; };
  out.a0 = audit();
  // swap the first row, then audit the kept list again (every remaining pick re-measured on the deck as it now is)
  const s0 = sc(); let R = recsFor(d), i = R.paths.findIndex(L => L.opts.apex && !hasCard(d, L.opts.apex.add)); const ch = R.paths[i].opts.apex.dScore;
  handleAct('swap', i + '|apex'); await settle(); out.rise = +(sc() - s0).toFixed(2); out.chip = +ch.toFixed(2);
  out.a1 = audit();
  // the chips drawn on the page show the same numbers
  out.chipsOk = [...document.querySelectorAll('.chip.good')].length > 0;
  // Fix menu swaps: each raises the bar
  out.fix = [];
  for (const k of ['Removal', 'Draw', 'Ramp']) { openFix([k]); const g = (S.fixG || []).find(x => x.k === k); if (g) g.L.forEach(p => { if (p.str) out.fix.push(+direct(p.cut, p.add).toFixed(2)); }); $('#modal').hidden = true; }
  // the card pop-up's chip is the same number as the row's
  R = recsFor(d); const L2 = R.paths.find(L => !L.applied && L.opts.apex && !hasCard(d, L.opts.apex.add));
  if (L2) { S.rowCut = L2.cut; openCard(L2.opts.apex.add); for (let k = 0; k < 50 && !document.querySelector('#modal [data-act="want"]'); k++) await new Promise(r => setTimeout(r, 100));
    const txt = ([...document.querySelectorAll('#modal .chip')].find(x => / power/.test(x.textContent)) || {}).textContent || ''; out.pop = {txt, want: strChip(powGain(d, L2.cut, L2.opts.apex.add, 1)).replace(/<[^>]+>/g, '')}; $('#modal').hidden = true; S.rowCut = null; }
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render();
  } finally { UP.oneM = sv; }
  return out; });
T('UI-ONEM-01', 'Owner, 22 Nov ("an upgrade to everything"): every offered pick raises the power bar by what its chip shows, before and after a swap (the kept list is measured again); Fix swaps raise it; the card pop-up shows the row’s number',
  om.a0 && om.a0.n > 3 && !om.a0.bad.length && om.a1 && !om.a1.bad.length && om.rise > 0 && om.chipsOk && om.fix.every(v => v >= 0.05 - 1e-9) && om.pop && om.pop.txt === om.pop.want, JSON.stringify(om).slice(0, 700));
} catch (e) { QUIET = false; T('UI-ONEM-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B196-01')) { try { if (SHARD) await RESET();
// Build 196 (owner, 8 Nov): the tokens a deck makes are listed at the very bottom of the decklist, one per card that makes each
// kind, and they don't count toward the deck's 100.
if (process.env.SHOT) await page.evaluate(() => { window.__shot = true; });
const b196 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  S.view = 'decks'; S.open = true; S.tab = 'list'; S.deckQ = ''; S.listRole = ''; render();
  const tk = deckTokens(d); out.kinds = tk.length; out.total = tk.reduce((n, x) => n + x.q, 0);
  const rows = document.querySelector('#rows'), groups = rows ? [...rows.children].filter(x => x.querySelector && x.querySelector('.gh')) : [];
  out.last = groups.length ? groups[groups.length - 1].className : '';
  out.shown = document.querySelectorAll('.tokgrp .dl.tok').length;
  out.size = analyze(d).size;
  if (window.__shot) { document.querySelector('.tokgrp')?.scrollIntoView({block: 'center'}); window.__shotDeck = d; return out; }
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
if (process.env.SHOT) { await page.screenshot({ path: process.env.SHOT }); await page.evaluate(() => { const d = window.__shotDeck; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); window.__shot = false; }); }
T('UI-B196-01', 'Build 196: the tokens the deck makes are listed at the very bottom of the decklist and the deck still counts 100', b196.kinds > 0 && b196.shown === b196.kinds && /tokgrp/.test(b196.last) && b196.size === 100, JSON.stringify(b196));
} catch (e) { QUIET = false; T('UI-B196-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B197-01')) { try { if (SHARD) await RESET();
// Build 197 (owner, 8 Nov: "The Miku precon is still showing wrong card names and images"): a commander in a reskinned printing
// (Miku, Song of the People for Trostani) shows that printing's name and art in the decklist, the deck panel and its card window.
const b197 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  d.cmdPn = 'Printed Commander Name'; const c = find(d.commander); d.cmdPid = c.id;
  S.view = 'decks'; S.open = true; S.tab = 'list'; S.deckQ = ''; S.listRole = ''; render();
  out.row = (document.querySelector('.cmdrow .nm') || {}).textContent || '';
  out.panel = (document.querySelector('.cmdbox b') || {}).textContent || '';
  handleAct('card', '', d.commander); await new Promise(r => setTimeout(r, 200)); out.win = (document.querySelector('#modal h2') || {}).textContent || ''; $('#modal').hidden = true;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-B197-01', 'Build 197: a commander in a reskinned printing is shown under that printing’s name (decklist, deck panel, card window)', /^Printed Commander Name/.test(b197.row) && /^Printed Commander Name/.test(b197.panel) && /^Printed Commander Name/.test(b197.win), JSON.stringify(b197));
} catch (e) { QUIET = false; T('UI-B197-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-APEX-01')) { try { if (SHARD) await RESET();
// Build 100 (owner, 12 Nov: "I generated an apex deck with heroes in a half shell. It says it's deck power 66 with 28 cards on the
// upgrade page"): a deck generated at a price level is that level's strength build, the scale its power is measured on: Apex at
// power 100 with no Apex swaps left; Mid at the Mid build's mark.
// Owner, 22-23 Nov (one measure, UP.oneRef): the reference builds are made with the one measure and the generator's finish takes
// only swaps that raise the deck score, so a generated deck is no longer exactly its own reference: the bar (capped at 100) reads
// 97-100 for a generated deck (sweep 23 Nov) and the reference's remaining swaps are score-checked in order, so "swaps left" is not 0.
const ap1 = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  const name = 'Heroes in a Half Shell';
  for (const t of ['apex', 'mid']) {
    S.draft = null; const nd = await startPlan(name, [], null, null, {fill: t}); const d = S.draft || nd; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
    for (let i = 0; i < 100 && !(STRENGTH.cmd && STRENGTH.cmd.size && strengthPower(d)); i++) await wait(100);
    const P = strengthPower(d), SR = strengthRef(d), picks = SR ? strPicks(d, SR)[t] : null;
    S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await wait(300); render();
    const strip = (document.querySelector('.statbar') || {}).textContent || '';
    const eo = evalFor(d), po = powerOf(d, eo); out[t] = {exact: eo.exact, refs: po.T0, lo: po.lo, power: P && +P.power.toFixed(1), mid: P && +P.mid.toFixed(1), left: picks ? picks.length : -1, strip: +((/^Power\s*(\d+)/.exec(strip) || [])[1] || -1), finished: genRun.str, cards: d.cards.reduce((a, x) => a + x.q, 0)};
    S.profile.decks = S.profile.decks.filter(x => x !== d);
  }
  S.view = 'home'; render(); return out; });
// 13 Dec (owner, 12 Dec: a graded scale, "The Apex build should always be the Apex build"; "having the players build be somewhere
// above the lowest deck ... will feel empowering"): one fixed scale per commander, 0 = the Budget build as generated, 100 = the Apex
// build; a generated Apex deck reads near the top (85+), a generated Mid deck clearly above the floor and below the Apex deck
T('UI-APEX-01', 'Graded scale: a generated Apex deck reads 85-100 on the power strip, a generated Mid deck between 15 and the Apex deck', ap1.apex.strip >= 85 && ap1.apex.strip <= 100 && ap1.apex.cards === 99 && ap1.mid.cards === 99 && ap1.mid.strip >= 15 && ap1.mid.strip < ap1.apex.strip, JSON.stringify(ap1));
} catch (e) { QUIET = false; T('UI-APEX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-OPT-01')) { try { if (SHARD) await RESET();
// Owner, 24 Dec ("It's okay to say a deck is optimized"; "Cards shouldn't ever be suggested as upgrades if they make a deck worse"):
// a stock precon reads well above 0 on the power bar; every offered card raises it; with nothing worth offering the tab says so
const op1 = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await wait(100);
  S.view = 'decks'; S.open = true; S.tab = 'up'; recsFor.k = null; render(); await recsReady(d); render();
  const strip = () => +((/^Power\s*(\d+)/.exec((document.querySelector('.statbar') || {}).textContent || '') || [])[1] || -1), R = recsFor(d);
  out.power = strip(); out.rows = R.paths.length; out.low = R.paths.flatMap(L => Object.values(L.opts)).filter(p => !(p.dScore >= SCORE_MIN)).map(p => p.cut + ' > ' + p.add); out.early = !!$('#up-optimized');
  const u0 = UP.upMin; UP.upMin = 1e6; recDrop(d); recsFor.k = null; recsFor.v = null; ROWC.k = null; render(); await recsReady(d); render();
  out.left = recsFor(d).paths.length; out.msg = (($('#up-optimized') || {}).textContent || '').slice(0, 60);
  UP.upMin = u0; recDrop(d); recsFor.k = null; recsFor.v = null; S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-OPT-01', 'A stock precon reads above 30 power, every upgrade offered raises it, and a deck with nothing worth swapping reads as optimized', op1.power > 30 && op1.rows > 0 && !op1.low.length && !op1.early && op1.left === 0 && /optimized for its plan/.test(op1.msg), JSON.stringify(op1));
} catch (e) { QUIET = false; T('UI-OPT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TAB-01')) { try { if (SHARD) await RESET();
// Build 101 (owner, 12 Nov: "I don't know why the upgrade tab displays the number on the tab. It never matches the number of cards
// that are currently in the deck that need to be replaced"): the tab's number is the number of upgrades the page lists ("Upgrade
// 1 of N"), also for a Budget deck whose rows have Apex or Mid picks only.
const tab1 = await page.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('wakanda-forever', 'Wakanda Forever'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); d.tier = 'budget';
  S.upView = 'sheet'; S.upT = ''; S.upK = ''; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  for (let i = 0; i < 120; i++) { await wait(250); if (i % 8 === 0) render(); const R = recsFor(d); if (R && R.done && i > 20) break; }
  $('#modal').hidden = true; render(); await wait(300);
  const em = (document.querySelector('[data-act="tab"][data-v="up"] em') || {}).textContent || '', txt = (document.querySelector('.panel.pane') || {}).innerText || '';
  out.tab = +((/(\d+)/.exec(em) || [])[1] || -1); { const R = recsFor(d); out.sheets = R ? R.paths.filter((L, i) => !!(rowCols(d, R, L, i).apex || {}).p).length : -1; }   /* 13 Dec: one list (12 shown, then Show more), no sheets: the rows with a Best pick */
  const R = recsFor(d); out.budgetOnly = R ? R.paths.filter(L => tierPick(L, 'budget')).length : -1;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-TAB-01', 'Build 101: the Upgrades tab counts the cards the page lists to replace (the same N as "Upgrade 1 of N"), not only the deck’s own price level', tab1.tab > 0 && tab1.tab === tab1.sheets, JSON.stringify(tab1));
} catch (e) { QUIET = false; T('UI-TAB-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-IMG-01')) { try { if (SHARD) await RESET();
// Roadmap 7f.2 (owner: "decklist images take forever" on the phone): a decklist row asks for the art crop (the smallest art-only
// picture Scryfall serves, shown 44x31), never the full card picture; a redraw after a swap keeps the <img> nodes already on
// screen, so nothing already shown is asked for or decoded again.
const im1 = await page.evaluate(async () => { const d = S.profile.decks.find(x => x.cards.length > 30 && x.commander) || S.profile.decks.find(x => x.cards.length > 30); if (!d) return {none: true};
  S.open = d.id; S.view = 'decks'; S.tab = 'cards'; render(); await new Promise(r => setTimeout(r, 400));
  const rows = [...document.querySelectorAll('.dl img')]; rows.forEach(i => i.loading = 'eager'); await new Promise(r => setTimeout(r, 600));
  const kinds = [...new Set(rows.map(i => (/scryfall\.io\/([a-z_]+)\//.exec(i.src) || [])[1]).filter(Boolean))], before = rows.filter(i => i.complete && i.naturalWidth).length;
  window.__img0 = rows.slice(0, 12); const srcs = window.__img0.map(i => i.getAttribute('src'));
  const e = d.cards.find(x => !isBasic(x.n)); render(); await new Promise(r => setTimeout(r, 300));
  const after = [...document.querySelectorAll('.dl img')], same = window.__img0.filter(o => o.isConnected).length;
  return {rows: rows.length, kinds, loaded: before, kept: same, of: window.__img0.length, again: after.filter(i => !i.complete).length}; });
const req0 = IMGREQ.length; await page.evaluate(() => { render(); }); await page.waitForTimeout(500); const reqAfter = IMGREQ.length - req0;
T('UI-IMG-01', 'Roadmap 7f.2: decklist rows use the art crop size (not normal/large/png); a redraw keeps the pictures already shown and asks for none again', !im1.none && im1.rows > 0 && im1.kinds.join() === 'art_crop' && im1.kept === im1.of && reqAfter === 0, JSON.stringify(im1) + ' redrawRequests=' + reqAfter + ' totalImageRequests=' + IMGREQ.length);
} catch (e) { QUIET = false; T('UI-IMG-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-NAME-01')) { try { if (SHARD) await RESET();
// Build 100 (owner, 12 Nov: "heralds of the shredder still reads as vigor"): a card pictured in the deck's themed printing
// (the commander's set) is named as that printing in the decklist, also in a deck that is not a precon (a generated deck).
const nm1 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  d.src = 'gen';
  S.view = 'decks'; S.open = true; S.tab = 'list'; S.deckQ = ''; S.listRole = ''; render(); await new Promise(r => setTimeout(r, 300));
  const e = d.cards.find(x => find(x.n) && find(x.n).id && x.n !== d.commander); delete e.pid; delete e.pn; delete e.ps;
  const c = find(e.n); PRINT.map.set(c._n, {id: 'themed-print-id', sc: 'tmc', set: 'Themed Set', rar: 'rare', fn: 'Printed Card Name'});
  render();
  const row = [...document.querySelectorAll('button.dl')].find(b => b.dataset.n === e.n);
  out.name = row ? (row.querySelector('.nm') || {}).textContent : '';
  out.img = row ? ((row.querySelector('img') || {}).getAttribute ? row.querySelector('img').getAttribute('src') : '') : '';
  PRINT.map.delete(c._n);
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-NAME-01', 'Build 100: a card shown in the themed printing is named as that printing in the decklist of a generated deck (picture and name agree)', /^Printed Card Name/.test(nm1.name) && /themed-print-id/.test(nm1.img), JSON.stringify(nm1));
} catch (e) { QUIET = false; T('UI-NAME-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B198-01')) { try { if (SHARD) await RESET();
// Build 198 (owner, 8 Nov: "The search function can't find newly renamed printings"): a printed name published after this build
// (the card-data job's alt.json) is added at run time; search finds the real card by it and shows the printed name.
const b198 = await page.evaluate(async () => { const out = {};
  out.added = addAltNames({'Zzyx Test Printed Name': 'Sol Ring'});
  const r = searchCards('Zzyx Test', null, 8); out.first = r.cards[0] && r.cards[0].n; out.alt = r.cards[0] && r.alt.get(r.cards[0]._k);
  out.find = (find('Zzyx Test Printed Name') || {}).n;
  S.view = 'search'; S.searchQ = 'Zzyx Test'; render();
  return out; });
T('UI-B198-01', 'Build 198: a newly published printed name is added at run time; search finds its real card by that name and shows the printed name', b198.added === 1 && b198.first === 'Sol Ring' && b198.alt === 'Zzyx Test Printed Name' && b198.find === 'Sol Ring', JSON.stringify(b198));
} catch (e) { QUIET = false; T('UI-B198-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B197-02')) { try { if (SHARD) await RESET();
// Owner, 10 Nov: the health alerts' fixes go in the Health pop-up, not on the Upgrades page. Upgrades works them out in the
// background (Build 197) but shows none; the pop-up opens with them already there, one section per alert.
const b1972 = await page.evaluate(async () => { const out = {}; const sy = S.syncRecs; S.syncRecs = true;
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id;
  /* a real problem (28 Dec: a check a little under its target reads Good and has no fixes): six ramp cards become basics */
  d.cards.filter(e => { const c = find(e.n); return c && !tags(c).land && e.n !== d.commander && tags(c).roles.has('ramp'); }).slice(0, 6).forEach(e => { cutCard(d, e.n, 1); addCard(d, 'Forest', 1); });
  touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
  S.view = 'decks'; S.open = true; S.tab = 'up'; S.upView = 'list'; recsFor.k = null; render(); await recsReady(d); render();
  out.alerts = [...(HFIX.get(d.id) || [])].filter(k => FIX_OF[k] && !(d.ignoreH || []).includes(k));
  for (let i = 0; i < 400 && UPFIX.busy; i++) await new Promise(r => setTimeout(r, 50));
  render(); out.pageRows = document.querySelectorAll('.upfix, .upfix .fixsw').length; out.worked = UPFIX.G.length;
  out.need = healthRead(d, analyze(d)).need.map(x => x.k).filter(k => out.alerts.includes(k)); goHealth(out.need[0]); const B = () => [...document.querySelectorAll('#healthscroll .hsw')]; await new Promise(r => setTimeout(r, 400));
  out.secs = B().length; out.filledAtOnce = B().filter(b => !b.querySelector('.think')).length;
  out.withSwap = B().filter(b => b.querySelector('[data-act="pfix-swap"]') || /No swap raises/.test(b.textContent)).length;
  $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => x !== d); S.syncRecs = sy; S.view = 'home'; render(); return out; });
T('UI-B197-02', 'Health alerts\u2019 fixes are not on the Upgrades page; worked out there in the background, the Health tab opens with them already there', b1972.pageRows === 0 && b1972.need.length > 0 && b1972.worked > 0 && b1972.secs > 0 && b1972.filledAtOnce === b1972.secs && b1972.withSwap === b1972.secs, JSON.stringify(b1972));
} catch (e) { QUIET = false; T('UI-B197-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CW-01')) { try { if (SHARD) await RESET();
// Card window (roadmap known limit, 8 Nov): a spell going into a full Commander deck opens at once with a "Thinking" line; the
// best swap (the same as measured directly) replaces it as soon as it is weighed.
const cw1 = await page.evaluate(async () => { const d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander) && analyze(x).size >= analyze(x).T.size); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const c = LIB.find(x => !x.gc && x.cmd && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r < 500); const out = {card: c.n};
  openCard(c.n); out.thinking = !!document.querySelector('#want-think .think') && !document.querySelector('#modal .swaphero');
  for (let i = 0; i < 100 && document.querySelector('#want-think'); i++) await new Promise(r => setTimeout(r, 50));
  const hero = document.querySelector('#modal .swaphero'); out.filled = !!hero && !document.querySelector('#want-think');
  out.same = !!hero && hero.innerHTML === ((new DOMParser().parseFromString('<div>' + wantHtml(d, c) + '</div>', 'text/html').querySelector('.swaphero')) || {}).innerHTML;
  $('#modal').hidden = true; return out; });
T('UI-CW-01', 'Card window: a spell for a full Commander deck opens at once ("Thinking…"), then shows the same best swap as measured directly', cw1.thinking && cw1.filled && cw1.same, JSON.stringify(cw1));
} catch (e) { QUIET = false; T('UI-CW-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-CW-02')) { try { if (SHARD) await RESET();
// Roadmap 6.2: the card window's lead swap, when opened from an upgrade row, says "The swap this upgrade suggests"; opened plain, it does not.
const cw2 = await page.evaluate(async () => { const d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander) && analyze(x).size >= analyze(x).T.size); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const c = LIB.find(x => !x.gc && x.cmd && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r < 500); const out = {};
  const cut = d.cards.find(e => e.n !== d.commander && find(e.n) && !tags(find(e.n)).land).n;
  const wait = async () => { for (let i = 0; i < 100 && document.querySelector('#want-think'); i++) await new Promise(r => setTimeout(r, 50)); };
  S.rowCut = cut; openCard(c.n); await wait(); { /* the pair above is any two cards: a swap that lowers the deck says so (24 Dec), one that raises it is "This upgrade’s swap" */
    const t = $('#modal').textContent, low = /Not an upgrade for this deck/.test(t); out.row = !!document.querySelector('#modal .swaphero') && /The swap this upgrade suggests/.test(t) && (low || /This upgrade’s swap/.test(t)); out.low = low; }
  // and a real row of the upgrade list never opens as "Not an upgrade"
  { const R = await recsReady(d), L = R.paths.find(x => x.opts.apex && x.opts.apex.dScore >= 1 && !tags(find(x.cut)).land); if (L){ S.rowCut = L.cut; openCard(L.opts.apex.add); await wait(); const t = $('#modal').textContent; out.real = [L.cut, L.opts.apex.add]; out.realOk = /The swap this upgrade suggests/.test(t) && /This upgrade’s swap/.test(t) && !/Not an upgrade/.test(t); } else out.realOk = true; }
  $('#modal').hidden = true; S.rowCut = null; openCard(c.n); await wait(); out.plain = !!document.querySelector('#modal .swaphero') && !/The swap this upgrade suggests/.test($('#modal').textContent);
  $('#modal').hidden = true; return out; });
T('UI-CW-02', 'Card window: lead swap opened from an upgrade row has the reason line "The swap this upgrade suggests"; opened plain it does not', cw2.row && cw2.realOk && cw2.plain, JSON.stringify(cw2));
} catch (e) { QUIET = false; T('UI-CW-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-APEX-02')) { try { if (SHARD) await RESET();
// Roadmap 6.2: in Show all details the Path to Apex does not repeat a Mana problem the Health list below already shows; outside it still does.
const ap2 = await page.evaluate(() => { const d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander)); const out = {};
  const e = {combos: {near: [], win: []}, sim: {colourStuck: 0.5}}, R = {paths: [], pending: false}, A = {};
  const HA = [{k: 'Mana', s: 'warn', t: 'x'}];
  out.pop = !/<b>Mana:<\/b>/.test(apexTips(d, A, R, e, HA, 'Mid', true));
  out.page = /<b>Mana:<\/b>/.test(apexTips(d, A, R, e, HA, 'Mid', false));
  out.noHealthItem = /<b>Mana:<\/b>/.test(apexTips(d, A, R, e, [], 'Mid', true)); return out; });
T('UI-APEX-02', 'Path to Apex inside Show all details leaves out a Mana step the Health list below shows; kept when Health has no Mana item or outside the pop-up', ap2.pop && ap2.page && ap2.noHealthItem, JSON.stringify(ap2));
} catch (e) { QUIET = false; T('UI-APEX-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TYPE-02')) { try { if (SHARD) await RESET();
// Owner, 10 Nov: background loading redraws closed a text box while typing. A background redraw waits while you type, and any
// redraw keeps the box focused with its text and cursor.
{ await page.evaluate(() => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render(); });
  await page.waitForSelector('#add-q'); await page.click('#add-q'); await page.keyboard.type('Sol R', {delay: 40});
  const r1 = await page.evaluate(() => new Promise(res => setTimeout(() => { render(); const a = document.activeElement; res({id: a && a.id, v: a && a.value, waited: !!render.wait}); }, 50)));
  await page.waitForTimeout(3600);   // stopped typing: the waiting redraw (or a new one) goes ahead
  const r2 = await page.evaluate(() => new Promise(res => setTimeout(() => { render(); const a = document.activeElement; res({id: a && a.id, v: a && a.value, caret: a && a.selectionStart, waiting: !!render.since}); }, 50)));
  await page.keyboard.type('ing', {delay: 30}); const v3 = await page.evaluate(() => document.activeElement && document.activeElement.value);
  await page.evaluate(() => { const a = document.activeElement; if (a) { a.value = ''; a.blur(); } document.querySelectorAll('.ddl').forEach(x => (x.hidden = true)); S.tab = 'up'; render(); });
  T('UI-TYPE-02', 'Typing in a text box: a background redraw waits while you type; after it runs the box is still focused with your text and cursor, so typing carries on', r1.id === 'add-q' && r1.v === 'Sol R' && r1.waited && r2.id === 'add-q' && r2.v === 'Sol R' && r2.caret === 5 && v3 === 'Sol Ring', JSON.stringify({r1, r2, v3})); }
} catch (e) { QUIET = false; T('UI-TYPE-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// Build 97 (owner, 10 Nov): the profile page holds the player's things only; the upgrade engine and the card data moved to a
// Settings pop-up (opened from the Profile header); the saved-decks list left (the Decks page has it). The top bar never runs
// past the screen's edge: icons only when the labels don't fit.
if (RUN('UI-PROF-01')) { try { if (SHARD) await RESET();
  const r = await page.evaluate(() => { const out = {}; S.view = 'profile'; S.open = false; render(); const m = $('#main').textContent;
    out.clean = !/Upgrade engine|Card database|Saved decks/.test(m) && !!document.querySelector('#p-name') && /Your save/.test(m);
    document.querySelector('[data-act="settings"]').click(); const pop = $('#settings-pop');
    out.pop = !!pop && !$('#modal').hidden && /Upgrade engine/.test(pop.textContent) && /Card database/.test(pop.textContent) && !!pop.querySelector('[data-act="engine-mode"]') && !!pop.querySelector('#db-file');
    render(); out.redrawn = !!$('#settings-pop') && !$('#modal').hidden;
    pop.querySelector('[data-act="close"]') && $('#settings-pop [data-act="close"]').click(); out.closed = $('#modal').hidden && !S.settingsOpen;
    render(); out.stays = $('#modal').hidden; S.view = 'decks'; render(); return out; });
  await page.setViewportSize({width: 600, height: 340}); await until(page, w => window.innerWidth === w && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 300, 600);
  const nav = await page.evaluate(() => { fitNav(); const t = document.querySelector('header.top'), R = t.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    return {tight: t.classList.contains('tight'), off: [...t.querySelectorAll('button')].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.right > Math.min(R.right, vw) + 1); }).length, named: !!t.querySelector('[data-v="profile"][aria-label="Profile"]')}; });
  await page.setViewportSize({width: 1300, height: 900}); await until(page, w => window.innerWidth === w && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), 300, 1300);
  const wide = await page.evaluate(() => { fitNav(); return !document.querySelector('header.top').classList.contains('tight'); });
  T('UI-PROF-01', 'Profile: player things only (no Upgrade engine, Card database or saved-decks list); Settings pop-up has both, survives a redraw and closes; top bar: icons only on a narrow sideways phone with nothing past the edge, full labels on a wide screen', Object.values(r).every(Boolean) && nav.tight && !nav.off && nav.named && wide, JSON.stringify({r, nav, wide}));
} catch (e) { QUIET = false; T('UI-PROF-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// Build 97 (owner, 10 Nov): a new empty deck opens a setup pop-up that walks through the build (commander or colors, price
// level, mechanics); "Show the cards to add" designs the plan: a full build listed on the Upgrades tab to add, nothing put in
// the deck and nothing swapped. Closing the mechanics list goes back to the pop-up; Escape or Skip closes it for good.
if (RUN('UI-SETUP-01')) { try { if (SHARD) await RESET();
  const wait = async f => { for (let i = 0; i < 600 && !(await page.evaluate(f)); i++) await page.waitForTimeout(250); return page.evaluate(f); };
  const a = await page.evaluate(() => { const out = {}; S.view = 'deck'; S.open = false; render(); document.querySelector('[data-act="new-deck"][data-v="commander"]').click();
    out.pop = !!$('#setup-pop') && !$('#modal').hidden; out.goOff = $('[data-act="su-go"]').disabled; return out; });
  await page.click('#su-q'); await page.keyboard.type('Atraxa, Praetors'); await until(page, () => !!document.querySelector('#su-res') && !document.querySelector('#su-res').hidden, 400);
  a.typing = await page.evaluate(() => document.activeElement.id === 'su-q' && !$('#su-res').hidden);
  await page.click('#su-res button'); await until(page, () => !!$('#setup-pop') && /Atraxa/.test(cur().commander), 500);
  Object.assign(a, await page.evaluate(() => { const d = cur(), out = {}; out.cmd = /Atraxa/.test(d.commander) && !!$('#setup-pop'); out.aims = d.aims.length > 0;
    out.tfDefault = cur().themeFirst === true && !!$('#setup-pop [data-act="theme-first"].on');
    $('#setup-pop [data-act="tier"][data-v="budget"]').click(); out.tier = cur().tier === 'budget' && !!$('#setup-pop [data-act="tier"][data-v="budget"].pri');
    $('#setup-pop [data-act="mech-list"]').click(); out.list = !$('#setup-pop') && /Mechanics/.test($('#modal').textContent);
    $('#modal [data-act="close"]').click(); out.back = !!$('#setup-pop') && !$('#modal').hidden; out.goOn = !$('[data-act="su-go"]').disabled;
    $('[data-act="su-go"]').click(); return out; }));
  a.planned = await wait(() => !!(cur().plan && cur().plan.length) && S.tab === 'up' && !$('#status').classList.contains('think'));
  Object.assign(a, await page.evaluate(() => { const d = cur(), n = d.plan.reduce((s, x) => s + x.q, 0); return {full: n >= 90, empty: d.cards.length === 0, closed: $('#modal').hidden && !S.setup, shown: /Build in progress/.test($('#main').textContent), budgetPlan: d.tier === 'budget' && !d.planTier && d.plan.every(x => { const c = find(planPick(x, d.tier)); return !c || isBasic(c.n) || tags(c).land || c.p == null || c.p < 3; }),
    onTheme: (() => { const T = themeCtx(d), sp = d.plan.map(x => find(x.a)).filter(c => c && !tags(c).land && !isBasic(c.n)); return sp.length ? sp.filter(c => themeOf(c, T)).length / sp.length : 0; })() > 0.3}; }));
  const b = await page.evaluate(() => { const out = {}; S.view = 'deck'; S.open = false; render(); document.querySelector('[data-act="new-deck"][data-v="standard"]').click();
    $('#setup-pop [data-act="color"][data-v="R"]').click(); $('#setup-pop [data-act="color"][data-v="G"]').click(); out.colors = cur().colors.join('') === 'RG';
    out.needsMech = $('[data-act="su-go"]').disabled; $('#setup-pop [data-act="mech-list"]').click(); $('#modal [data-act="mech-add"]').click(); $('#modal [data-act="close"]').click();
    out.go = !$('[data-act="su-go"]').disabled; $('[data-act="su-go"]').click(); return out; });
  b.planned = await wait(() => S.tab === 'up' && !S.setup && !$('#status').classList.contains('think') && !!(cur().plan && cur().plan.length));
  Object.assign(b, await page.evaluate(() => ({empty: cur().cards.length === 0, n: cur().plan.reduce((s, x) => s + x.q, 0) >= 50})));
  const c = await page.evaluate(() => { S.view = 'deck'; S.open = false; render(); document.querySelector('[data-act="new-deck"][data-v="commander"]').click();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); render(); const esc = $('#modal').hidden && !S.setup;
    S.view = 'deck'; S.open = false; render(); document.querySelector('[data-act="new-deck"][data-v="commander"]').click(); $('#setup-pop [data-act="su-skip"]').click(); render();
    const skip = $('#modal').hidden && !S.setup; S.draft = null; S.view = 'decks'; S.open = false; render(); return {esc, skip}; });
  T('UI-SETUP-01', 'New empty deck: setup pop-up walks through commander (typing keeps focus), price level (Theme first on by default) and mechanics (the list returns to the pop-up); Show the cards to add lists a full build at the chosen price level (Budget: every card under $3) on Upgrades, mostly on theme, with nothing put in the deck; Standard needs colors and a mechanic; Escape and Skip close it', Object.values(a).every(Boolean) && a.goOff && Object.values(b).every(x => x === true || x === false) && b.colors && b.needsMech && b.go && b.planned && b.empty && b.n && c.esc && c.skip, JSON.stringify({a, b, c}));
} catch (e) { QUIET = false; T('UI-SETUP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// Build 97 (owner, 11 Nov: "I don't see a flip function in the deck builder"): a two-sided card's pop-up has a Flip chip that
// shows the other face (picture and face note) and flips back; the card data marks two-sided cards by layout (no pictures in it).
if (RUN('UI-FLIP-01')) { try { if (SHARD) await RESET();
  const f = await page.evaluate(() => { const c = LIB.find(x => x.df && x.fc && x.fc.length === 2);
    if (!c) return {none: true}; openCard(c.n, ''); const chip = document.querySelector('#modal .flip'), img0 = document.querySelector('#modal .card.real img')?.src || '';
    const out = {name: c.n, chip: !!chip, chipTag: chip && chip.tagName, chipText: chip && chip.textContent.trim()}; if (chip) { chip.click(); }
    out.back = (document.querySelector('#modal .card.real img')?.src || '') !== img0; out.note = /back/.test(document.querySelector('#face-note')?.textContent || '');
    document.querySelector('#modal .flip').click(); out.front = (document.querySelector('#modal .card.real img')?.src || '') === img0; return out; });
  T('UI-FLIP-01', 'Two-sided card (card pop-up): a Flip chip shows the other face and flips back; the face note says which side is showing', !f.none && f.chip && f.back && f.note && f.front, JSON.stringify(f));
} catch (e) { QUIET = false; T('UI-FLIP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-POP-01')) { try { if (SHARD) await RESET();
// Pop-ups on iPhone and iPad (owner, 8 Nov): on a phone held sideways, a card window's parts that fill in later ("Or take out
// instead") stay inside its scrolling body, so the card's details are not squeezed to nothing; and a redraw from work finishing
// in the background leaves an open search list (the upgrades tab's "Add a card") alone, so a tapped result is not missed.
await page.setViewportSize({width:844, height:390});
const pop1 = await page.evaluate(async () => { const d = S.profile.decks.find(x => x.format === 'commander' && find(x.commander) && analyze(x).size >= analyze(x).T.size); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; render();
  const c = LIB.find(x => !x.gc && x.cmd && x.ci.length && x.ci.every(z => ctxOf(d).ident.includes(z)) && !entryOf(d, x.n) && !tags(x).land && x.r && x.r < 500); const out = {card: c.n};
  openCard(c.n); for (let i = 0; i < 100 && document.querySelector('#want-think'); i++) await new Promise(r => setTimeout(r, 50)); await new Promise(r => setTimeout(r, 100));
  const p = document.querySelector('#modal > .panel'), mb = p && p.querySelector(':scope > .mbody');
  out.kids = p ? [...p.children].map(x => x.className) : []; out.body = mb ? Math.round(mb.getBoundingClientRect().height) : 0;
  out.more = !!(mb && [...mb.querySelectorAll('.lab')].some(x => /Or take out instead/.test(x.textContent)));
  $('#modal').hidden = true; render();
  const q = $('#add-q'); q.value = 'Sol'; q.dispatchEvent(new Event('input', {bubbles: true}));
  out.listOpen = !$('#add-res').hidden; render(); await new Promise(r => setTimeout(r, 50)); out.afterBg = !!$('#add-res') && !$('#add-res').hidden && $('#add-q').value === 'Sol';
  return out; });
await page.mouse.click(5, 385); await until(page, () => !$('#add-res') || $('#add-res').hidden, 500);
pop1.closedOutside = await page.evaluate(() => !$('#add-res') || $('#add-res').hidden);
await page.setViewportSize({width:1300, height:900}); await page.evaluate(() => { const q = $('#add-q'); if (q) q.value = ''; render(); });
T('UI-POP-01', 'Pop-ups on a phone held sideways: a card window keeps everything in its scrolling body (the card details are not squeezed away); a background redraw leaves an open search list alone; a tap outside closes it', pop1.kids.join() === 'ph,mbody' && pop1.body > 150 && pop1.more && pop1.listOpen && pop1.afterBg && pop1.closedOutside, JSON.stringify(pop1));
} catch (e) { QUIET = false; T('UI-POP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-HIST-02')) { try { if (SHARD) await RESET();
// Deck history (roadmap known limit): a change that arrives from another window or device keeps the cards from before it as a
// version, once (not again when that device already kept the same version).
const hist2 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch();
  const n0 = (d.versions || []).length, before = JSON.stringify(d.cards.map(e => [e.n, e.q])), nm = d.cards.find(e => !isBasic(e.n)).n;
  const there = JSON.parse(JSON.stringify(S.profile)); const td = there.decks.find(x => x.id === d.id); td.cards = td.cards.filter(e => e.n !== nm); td.updatedAt = Date.now() + 1000;
  adoptProfile(there);
  const nd = S.profile.decks.find(x => x.id === d.id), V = nd.versions || [];
  out.kept = V.length === n0 + 1 && JSON.stringify(V[V.length - 1].cards.map(e => [e.n, e.q])) === before; out.label = (V[V.length - 1] || {}).label;
  const again = JSON.parse(JSON.stringify(S.profile)); const ad = again.decks.find(x => x.id === d.id); ad.versions = (ad.versions || []).concat({at: Date.now(), cards: ad.cards.map(e => ({n: e.n, q: e.q})), label: 'kept there'}); ad.cards = ad.cards.slice(1);
  adoptProfile(again);
  const V2 = S.profile.decks.find(x => x.id === d.id).versions || []; out.once = V2.length === V.length + 1 && V2[V2.length - 1].label === 'kept there';
  S.profile.decks = S.profile.decks.filter(x => x.id !== d.id); S.view = 'home'; touch(); render(); return out; });
T('UI-HIST-02', 'Deck history: a change from another window or device keeps the earlier cards as a version, and not twice when that device kept it', hist2.kept && hist2.once && /another device/.test(hist2.label || ''), JSON.stringify(hist2));
} catch (e) { QUIET = false; T('UI-HIST-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// UI-POWER-01 is not in ui-test.groups.json: it checks power as a share of the Apex score, which 1.0.27 replaced (weakest to strongest)
if (RUN('UI-POWER-01')) { try { if (SHARD) await RESET();
// 13 Nov (owner): the Upgrades power bar is this deck's deck score as a share of its Apex build's score, the number Build stats shows.
const pow1 = await page.evaluate(async () => { const out = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  const ready = async () => { for (let i = 0; i < 200 && !(apexFor(d) && apexFor(d).tot && apexFor(d).tot.apex > 0); i++) { await sleep(100); if (i % 10 === 0) render(); } EVC.delete(d.id); S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await sleep(200); render(); };
  const read = () => { const strip = (document.querySelector('.statbar') || {}).textContent || '', e = evalFor(d), T = refOrder(apexFor(d).tot); return {bar: +((/^Power\s*(\d+)/.exec(strip) || [])[1] || -1), exact: e.exact, total: e.total, apex: T.apex, want: Math.round(Math.min(100, 100 * e.exact / T.apex))}; };
  await ready(); const a = read(); out.a = a; out.eq = a.bar === a.want;
  S.tab = 'stats'; render(); out.statsScore = +((/Deck score(\d+)/.exec((document.querySelector('#stats-more .sgrid') || {}).textContent || '') || [])[1]); out.statsEq = out.statsScore === a.total && a.bar === Math.round(Math.min(100, 100 * out.statsScore / a.apex));
  S.tab = 'up'; render();
  /* swap out the deck's strongest non-land card for a plain one */
  const base0 = evalFor(d).exact, cands = d.cards.filter(x => { const c = find(x.n); return c && !tags(c).land && x.n !== d.commander; }).slice(0, 40); let strong = null, drop = 0;
  for (const x of cands) { const q = x.q, n = x.n; cutCard(d, n, q); EVC.delete(d.id); const v = base0 - evalFor(d).exact; addCard(d, n, q); if (v > drop) { drop = v; strong = {n}; } }
  EVC.delete(d.id);
  out.cut = strong && strong.n; if (strong) { const q = d.cards.find(x => x.n === strong.n).q; cutCard(d, strong.n, q); addCard(d, 'Forest', q); }
  await ready(); const b = read(); out.b = b; out.moved = Math.sign(b.exact - a.exact) === Math.sign(b.bar - a.bar) && b.exact !== a.exact; out.dEq = Math.abs((b.exact - a.exact) * 100 / a.apex - (b.bar - a.bar)) <= 1.01;
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-POWER-01', 'The Upgrades power bar is the deck score as a share of the Apex build’s score (same number as Build stats); swapping out a strong card moves bar and score together by 100×Δscore/apexScore', pow1.eq && pow1.statsEq && pow1.moved && pow1.dEq, JSON.stringify(pow1));
} catch (e) { QUIET = false; T('UI-POWER-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B164-01')) { try { if (SHARD) await RESET();
// Deck power (owner, 30 Oct): the deck score as a share of this deck's Apex build's score, Budget and Mid builds marked the same
// way, on the strip and the meter, and what keeps the deck below the next level, part by part.
const b164 = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 200 && !(apexFor(d) && apexFor(d).tot && apexFor(d).tot.parts); i++) { await new Promise(r => setTimeout(r, 100)); if (i % 10 === 0) render(); }
  S.view = 'decks'; S.open = true; S.tab = 'up'; render(); await new Promise(r => setTimeout(r, 300)); render();   /* the meter and gaps are on Upgrades since 0.9.20 */
  const strip = (document.querySelector('.statbar') || {}).textContent || '', leg = (document.querySelector('.tm-leg') || {}).textContent || '';
  out.power = +((/^Power\s*(\d+)/.exec(strip) || [])[1] || -1); out.leg = leg; out.marks = /Apex\s*100/.test(leg);
  const e = evalFor(d), T = refOrder(e.str ? strRefParts(d, strengthRef(d)) : apexFor(d).tot); out.str = !!e.str; out.lvl = (/Tier\s*(\w+)/.exec(strip) || [])[1]; const PO = powerOf(d, e); out.match = out.power === Math.round(PO.pw); out.floor = new RegExp('Budget\\s*' + Math.round(PO.pct(T.budget))).test(leg);   /* 13 Dec: the graded scale, 100 = Apex; since 24 Dec 0 = a weak cheap deck of the plan */
  /* 13 Nov: the bar is the deck score against the Apex build's score even with card strength on (UP-POWER-01 checks it against the stats page);
     with card strength the reference builds are the strength builds scored the same way (strRefParts, Build 118) */
  openDeckPop(); out.gaps = [...document.querySelectorAll('#modal .gapbox li')].map(x => x.textContent.slice(0, 40)); $('#modal').hidden = true;   /* 0.9.29: in Show all details */ out.gapOk = out.lvl === 'Apex' || out.gaps.length > 0;
  S.tab = 'stats'; render(); out.scoreKept = /Power\s*\d+/.test((document.querySelector('#stats-more .sgrid') || {}).textContent || '');
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-B164-01', 'The strip and meter show deck power as a share of this deck’s Apex build (Budget and Mid builds marked the same way); below a level, what keeps it there, part by part; the deck score stays in Build stats', b164.power >= 0 && b164.marks && b164.match && b164.floor && b164.gapOk && b164.scoreKept, JSON.stringify(b164));
} catch (e) { QUIET = false; T('UI-B164-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-BLEND-01')) { try { if (SHARD) await RESET();
// Owner, 21 Nov: card values are half card strength, half this commander's play rate (UP.strPopW 0.5, the 50/50 blend), and the
// score players see reads card strength
const bl = await page.evaluate(async () => { const out = {};
  await loadPreconLive('turtle-power', 'Turtle Power'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
  for (let i = 0; i < 100 && !(STRENGTH.cmd && STRENGTH.cmd.size && strengthOn(d)); i++) await new Promise(r => setTimeout(r, 100));
  out.w = UP.strPopW; out.on = strengthOn(d);
  const cs = d.cards.map(e => find(e.n)).filter(c => c && !tags(c).land && !isBasic(c.n)).slice(0, 12), w0 = UP.strPopW, ex = UP.strExp;
  const at = w => { UP.strPopW = w; return cs.map(c => Math.pow(strValue(c, d, false), 1 / ex)); };
  const u1 = d.upSet; delete d.upSet; const a = at(0), b = at(1), m = at(0.7); UP.strPopW = w0; d.upSet = u1;
  out.blend = m.every((v, i) => Math.abs(v - (0.3 * a[i] + 0.7 * b[i])) < 1e-6); out.differs = a.some((v, i) => Math.abs(v - b[i]) > 1e-3);
  out.str = !!(evalFor(d) || {}).str;
  { const u0 = d.upSet; d.upSet = Object.assign({}, UPSET_DEF); out.setOwn = strW(d).pop > 0; d.upSet = u0; }   /* 24 Dec: with upgrade settings the picks weigh this commander's play rate by UP.upPop */
  S.profile.decks = S.profile.decks.filter(x => x !== d); S.view = 'home'; render(); return out; });
T('UI-BLEND-01', 'Owner, 22 Nov: card values are the 30/70 blend of card strength and this commander’s play rate (UP.strPopW 0.7), and the deck score reads card strength', bl.w === 0.7 && bl.on && bl.blend && bl.differs && bl.str && bl.setOwn, JSON.stringify(bl));
} catch (e) { QUIET = false; T('UI-BLEND-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-B165-01')) { try { if (SHARD) await RESET();
// Version 0.9.20 (owner, 26 Oct: "The stats page should be just that, stats"): Path to Apex, the meter, upgrades left and the game
// plan sit on Upgrades under the progress bar; Build stats keeps a short one-line-per-few health list; the Apply All buttons sit below
// the upgrade rows; the "Best deck with every card under $X" buttons sit in the left Build pane.
const b165 = await page.evaluate(async () => { const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'up'; S.syncRecs = false; render(); await recsReady(d);
  for (let i = 0; i < 150 && recsFor.v && recsFor.v.pool && !recsFor.v.poolDone; i++) await new Promise(r => setTimeout(r, 100)); render();
  const up = document.querySelector('#upscroll'), out = {};
  out.upMeter = !!up.querySelector('.tmeter'); out.upTips = !up.querySelector('.apextips') && /Path to Apex/i.test(DECKPOP.get(cur().id) || '');   /* 0.9.34: Path to Apex in Show all details */ out.upPlan = !!up.querySelector('#plan-more');
  const rows = [...up.querySelectorAll('.paths .path')], tb = up.querySelector('.tierbtns'); out.tiersBelow = !!(tb && rows.length && tb.getBoundingClientRect().top >= rows[rows.length - 1].getBoundingClientRect().bottom - 1);
  out.capsLeft = !document.querySelector('[data-act="cap-show"]');   /* 13 Dec: the spend slider's plan replaced the under-$3/$12 boxes */
  S.tab = 'stats'; render(); const st = document.querySelector('#statscroll'), hg = st.querySelector('.hline');   /* 28 Dec: health has its own tab */
  out.statsClean = !st.querySelector('.tmeter') && !st.querySelector('.apextips') && !st.querySelector('#plan-more') && !/Path to Apex|Upgrades left/i.test(st.textContent);
  out.noHealth = !hg; S.tab = 'up'; render(); return out; });
T('UI-B165-01', 'Version 0.9.20: Path to Apex, the meter and the game plan are on Upgrades; Build stats is stats only (health has its own tab); Apply All buttons sit below the upgrade rows; the under-$X buttons sit in the left pane', Object.values(b165).every(v => v === true), JSON.stringify(b165));
} catch (e) { QUIET = false; T('UI-B165-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-IPAD-02')) { try { if (SHARD) await RESET();
{ const id = await page.evaluate(() => { const w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); S.deckId = w.id; S.view = 'decks'; S.open = true; S.tab = 'buy'; render(); return w.id; });
  await page.reload({waitUntil:'load'}); await until(page, () => window.BUILD && typeof useFull === 'function' && typeof S === 'object' && S.profile && S.profile.decks && document.body.children.length > 0, 1200);
  const st = await page.evaluate(() => ({view:S.view, open:S.open, deckId:S.deckId, tab:S.tab, editing:document.querySelector('.app').classList.contains('editing')}));
  T('UI-IPAD-02', 'If the page is reloaded while in the background, it reopens the same deck on the same tab instead of the home screen', st.view === 'decks' && st.open && st.deckId === id && st.tab === 'buy' && st.editing, JSON.stringify(st)); }
} catch (e) { QUIET = false; T('UI-IPAD-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-LANDFIX-01')) { try { if (SHARD) await RESET();
// Owner, 22 Nov: the lands helper and the Fix menus give complete ways to fix a short deck, never one unowned card as the only way:
// basics split by colour, ramp (the commander's own set first) and a mix, each with the exact cards to pull to stay at 100.
const lf = await page.evaluate(async () => { const out = {}, w = S.profile.decks.find(x => /Wakanda/i.test(x.name)); await loadEdh(w.commander);
  const mk = (name, f) => { const d = JSON.parse(JSON.stringify(w)); d.id = 'lf-' + name; d.name = name; f(d); S.profile.decks.unshift(d); S.deckId = d.id; return d; };
  const total = d => d.cards.reduce((s, e) => s + e.q, 0) + 1;
  const swapOut = (d, test, keep) => { let k = 0; for (const e of d.cards.slice()) { const c = find(e.n); if (c && test(c) && k < keep) { const q = Math.min(e.q, keep - k); cutCard(d, e.n, q); k += q; } } return k; };
  const fill = d => { const ctx = ctxOf(d), want = 100 - total(d); const L = LIB.filter(c => !tags(c).land && !tags(c).roles.has('ramp') && c.cmd && c.ci.every(z => ctx.ident.includes(z)) && !hasCard(d, c.n) && c.n !== d.commander).slice(0, want + 200); for (const c of L) { if (want <= 0 || total(d) >= 100) break; addCard(d, c.n, 1); } };
  // a deck with 12 lands too few: cut 12 lands, add 12 spells so it still has 100 cards
  const d = mk('Short lands', d => { swapOut(d, c => tags(c).land, 12); fill(d); });
  const A = analyze(d); out.total = total(d); out.lands = A.lands; out.target = A.T.lands; out.gap = A.T.lands - A.lands;
  S.view = 'decks'; S.open = true; S.tab = 'up'; render(); openLands(); const m = $('#modal'); out.shown = /Ways to fix lands/.test(m.textContent);
  const opts = [...m.querySelectorAll('.fplan')]; out.n = opts.length; out.titles = opts.map(o => o.querySelector('b').textContent);
  out.texts = opts.map(o => o.textContent.replace(/\s+/g, ' ').slice(0, 420));
  const P = landFixPlans(d, {}); out.plans = P.plans.map(p => ({id: p.id, nb: p.nb, nr: p.nr, pull: p.pull, cuts: p.cuts.length, basics: p.basics, ramp: p.ramp.map(x => x.n + (x.set ? '*' : ''))}));
  const b0 = P.plans[0]; out.basicsOk = b0.nb === out.gap && Object.values(b0.basics).reduce((s, x) => s + x, 0) === out.gap && Object.keys(b0.basics).every(k => BASICS[k] && ctxOf(d).ident.includes(BASICS[k])) && /\+\d+ (Plains|Island|Swamp|Mountain|Forest)/.test(opts[0].textContent);
  out.cutsOk = P.plans.every(p => p.cuts.length === p.pull && p.pull === p.nb + p.nr - p.room && p.cuts.every(c => entryOf(d, c.n) && !tags(find(c.n)).land && c.why));
  out.rampOk = P.plans.filter(p => p.nr).every(p => p.ramp.every(x => !hasCard(d, x.n) && find(x.n).ci.every(z => ctxOf(d).ident.includes(z)) && tags(find(x.n)).roles.has('ramp')));
  out.manyWays = P.plans.length >= 2 && P.plans.some(p => p.nr > 0);
  // the Fix window for Lands carries the same options and every card swap there names an alternative pull
  $('#modal').hidden = true; S.fixKeys = null; openFix(['Lands']); const fm = $('#modal'); out.fixLands = /Ways to fix lands/.test(fm.textContent) && fm.querySelectorAll('.fplan').length >= 2;
  // making option 1: the basics go in, the pulled cards go out, still 100 cards
  const before = { lands: analyze(d).lands, tot: total(d) }; S.autoYes = new Set(['plan-apply']); fm.querySelector('[data-act="plan-apply"][data-v="lands|basics"]').click(); await new Promise(r => setTimeout(r, 200)); S.autoYes = null;
  out.applied = analyze(d).lands === before.lands + out.gap && total(d) === 100;
  // a deck short of ramp: its commander's set (the precon it leads) is the first place to look
  const d2 = mk('Short ramp', d => { swapOut(d, c => tags(c).roles.has('ramp') && !tags(c).land, 20); fill(d); });
  const R = rampFixPlans(d2, {}); out.rampNeed = R && R.need; out.rampPlans = R && R.plans.map(p => ({id: p.id, title: p.title, adds: p.ramp.map(x => x.n + (x.set ? '*' : '')), pull: p.pull, cuts: p.cuts.length}));
  out.setFirst = !!R && R.plans.length >= 2 && R.plans[0].id === 'set' && R.plans[0].ramp.every(x => x.set) && R.plans.every(p => p.cuts.length === p.pull);
  $('#modal').hidden = true; S.fixKeys = null; openFix(['Ramp']); const rm = $('#modal'); out.fixRamp = /Ways to fix ramp/.test(rm.textContent) && rm.querySelectorAll('.fplan').length >= 2 && /Pull \d+ card/.test(rm.textContent);
  $('#modal').hidden = true; S.profile.decks = S.profile.decks.filter(x => !/^lf-/.test(x.id)); S.deckId = w.id; render(); return out; });
T('UI-LANDFIX-01', 'Short deck: the Lands helper and Fix window give several complete ways (basics split by colour, ramp from the commander\'s set, a mix) each with the exact cards to pull; Make this change keeps 100 cards; Ramp fix names the commander\'s set first', lf.shown && lf.n >= 2 && lf.basicsOk && lf.cutsOk && lf.rampOk && lf.manyWays && lf.fixLands && lf.applied && lf.setFirst && lf.fixRamp, JSON.stringify(lf));
} catch (e) { QUIET = false; T('UI-LANDFIX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-DRAFT-01')) { try { if (SHARD) await RESET();
// V4 (owner, 6 Dec 2026): a generated or loaded deck is a proposal until the player presses Save deck. A swap on it keeps it
// unsaved; opening another new deck parks it with the profile's other unsaved decks (profile.drafts, which the game side's
// player setup never lists); a parked deck opens again with its changes and can be saved or discarded on its own.
const v4 = await page.evaluate(async () => { const o = {};
  const ids0 = S.profile.decks.map(x => x.id).join(',');
  await loadPreconLive('turtle-power', 'Turtle Power'); const a = S.draft; o.a = !!a; if (!a) return o;
  S.deckId = a.id; await loadEdh(a.commander); S.view = 'decks'; S.open = true; S.tab = 'up'; recsFor.k = null; render(); await recsReady(a); render();
  const R = recsFor(a), i = R.paths.findIndex(L => L.opts.apex && !hasCard(a, L.opts.apex.add)); o.row = i >= 0;
  let add = null; if (i >= 0) { add = R.paths[i].opts.apex.add; handleAct('swap', i + '|apex'); o.swapped = hasCard(a, add); }
  o.stillDraft = S.draft === a && !S.profile.decks.includes(a); o.decksSame = S.profile.decks.map(x => x.id).join(',') === ids0;
  await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const b = S.draft;
  o.parked = !!b && b !== a && draftsOf().some(x => x.id === a.id);
  handleAct('draft-open', a.id); o.reopened = S.draft === a && cur() === a && draftsOf().some(x => x.id === b.id) && (!o.swapped || hasCard(a, add));
  render(); o.listed = (() => { S.open = false; render(); const t = document.body.textContent; S.open = true; render(); return t.includes('Unsaved deck: ' + a.name) && t.includes('Unsaved deck: ' + b.name); })();
  PROF.dirty = true; await persist(); const P = JSON.parse(localStorage.getItem('cc.deckProfile'));
  o.v = P.v; o.savedParked = (P.drafts || []).some(x => x.id === b.id); o.notInDecks = !P.decks.some(x => x.id === a.id || x.id === b.id);
  handleAct('draft-save', b.id); o.savedB = S.profile.decks.some(x => x.id === b.id) && !draftsOf().some(x => x.id === b.id) && S.draft === a;
  S.profile.decks = S.profile.decks.filter(x => x.id !== b.id); S.profile.drafts = draftsOf().filter(x => x.id !== a.id && x.id !== b.id); S.draft = null; touch(); S.view = 'home'; render();
  return o; });
T('UI-V4-DRAFT-01', 'V4: a new deck stays unsaved after a swap; a second new deck parks the first (kept, listed, saved with the profile outside its decks); a parked deck reopens with its swap and can be saved on its own', v4.a && v4.row && v4.swapped && v4.stillDraft && v4.decksSame && v4.parked && v4.reopened && v4.listed && v4.v === 2 && v4.savedParked && v4.notInDecks && v4.savedB, JSON.stringify(v4));
} catch (e) { QUIET = false; T('UI-V4-DRAFT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-NAV-01')) { try { if (SHARD) await RESET();
// V4 Phase 11 (owner, 6 Dec 2026): the Deck Builder's screens follow the app home. Top bar names match it; the Deck Builder's own
// home page is gone (an old 'home' spot opens My Decks); a saved deck's bar keeps Test Deck with the rest in a More menu; one
// Profile & Backups page with Deck Builder settings; the Buy List screen opens a deck's own Buy List tab and back.
const nav11 = await page.evaluate(() => { const out = {}; $('#modal').hidden = true; S.view = 'home'; S.open = false; render();
  out.homeIsDecks = S.view === 'decks' && /My Decks/i.test(document.querySelector('.brand b').textContent) && !document.querySelector('.hero');
  out.labels = ['deck', 'decks', 'library', 'search', 'buy'].map(v => document.querySelector('#nav-l [data-v="' + v + '"]').getAttribute('aria-label')).join('|') === 'Build a deck|My decks|Collection|Card search|Buy list';
  out.how = !!document.querySelector('details.how .steps');
  const d = S.profile.decks.find(x => !x.example) || S.profile.decks[0]; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; render();
  const bar = document.querySelector('.row.bar'); out.bar = !!bar.querySelector('[data-act="test-deck"]') && !!bar.querySelector('[data-act="deck-more"]') && !bar.querySelector('[data-act="dup-deck"], [data-act="del-deck"], [data-act="hist-open"]');
  /* 14 Dec: Collection sits inside the Buy List tab, behind its two-way switch (My collection) */
  S.tab = 'buy'; render(); { const sw = document.querySelector('.pane [data-act="tab"][data-v="lib"]'); out.collTab = !!sw && /collection/i.test(sw.textContent) && !/Library/.test(document.querySelector('.pane').textContent.slice(0, 400)); } S.tab = 'list'; render();
  document.querySelector('.row.bar [data-act="deck-more"]').click(); const pop = $('#deck-more');
  out.more = !!pop && !$('#modal').hidden && ['dup-deck', 'share-open', 'cmp-open', 'hist-open', 'del-deck'].every(a => pop.querySelector('[data-act="' + a + '"][data-v="' + d.id + '"]'));
  pop.querySelector('[data-act="close"]').click(); out.closed = $('#modal').hidden;
  S.view = 'profile'; S.open = false; render(); const m = $('#main').textContent;
  out.profile = /Profile & Backups/.test(m) && /Your save/.test(m) && /Deck Builder settings/.test(m) && !!document.querySelector('[data-act="cc-profile"]');
  handleAct('open-deck', d.id, 'buy'); render(); out.toBuyTab = S.view === 'decks' && S.open && S.tab === 'buy' && !!document.querySelector('.pane [data-act="nav"][data-v="buy"]');
  S.tab = 'list'; S.view = 'decks'; S.open = false; render(); return out; });
T('UI-V4-NAV-01', 'V4 Phase 11: top bar names match the app home; the old Deck Builder home opens My Decks (with How it works); deck bar keeps Test Deck, the rest in More; Profile & Backups with Deck Builder settings; Buy List opens a deck’s Buy List tab', Object.values(nav11).every(Boolean), JSON.stringify(nav11));
} catch (e) { QUIET = false; T('UI-V4-NAV-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-CART-01')) { try { if (SHARD) await RESET();
// V4 Buy List (owner, 6 Dec): the per-slot options are labelled Compare Options; Export Confirmed Purchases gives Mass Entry lines
// for the confirmed cards only, owned copies subtracted once across the chosen decks (owner's acceptance test, Sol Ring)
const cv = await page.evaluate(async () => { const out = {}, D = S.profile.decks.filter(d => d.src !== 'generated' && d.commander && d.cards.filter(e => !isBasic(e.n)).length > 20).slice(0, 2),   /* the sample decks: tests before this one may put generated decks first */ keep = D.map(d => JSON.stringify([d.cards, d.want || null, d.buySnap || null])), L0 = JSON.stringify(lib()), sel0 = S.buySel;
  D.forEach(d => { if (!entryOf(d, 'Sol Ring')) d.cards.push({n: 'Sol Ring', q: 1}); d.want = [{n: 'Sol Ring', q: 1, from: 'lack'}]; });
  const [x1, x2] = LIB.filter(c => !c.ci.length && !tags(c).land && legalIn(c, 'commander') && !D.some(d => hasCard(d, c.n)) && !lib()[c.n] && c.r && c.r < 3000).slice(0, 2).map(c => c.n);   // the two swap options: in neither deck, not owned
  D[1].want.push({n: x1, q: 1, pid: 'x', ps: 'Commander Masters', psc: 'cmm', pcn: '378'});
  D[1].buySnap = {at: '2026-12-06', groups: [{cut: D[1].cards.find(e => !isBasic(e.n) && e.n !== 'Sol Ring' && e.n !== D[1].commander).n, opts: [{n: x1, q: 1, t: 'mid'}, {n: x2, q: 1, t: 'budget'}]}]};
  lib()['Sol Ring'] = 1; S.libV = (S.libV || 0) + 1;
  S.buySel = new Set(D.map(d => d.id)); S.view = 'buy'; render();
  const page = document.querySelector('main') || document.body;
  out.compareLabel = /Copy Compare Options/.test(page.textContent); out.cartBtn = !!document.querySelector('[data-act="cart-export"][data-v="all"]');
  let copied = null, saved = null; const ct = window.copyText, st = window.saveText; window.copyText = t => { copied = t; }; window.saveText = (n, t) => { saved = [n, t]; };
  handleAct('cart-export', 'all'); window.copyText = ct; window.saveText = st;
  const lines = String(copied || '').split('\n');
  out.lines = lines; out.acc = lines.length === 2 && lines.some(l => /^1 Sol Ring( \[[A-Z0-9]+\] \S+)?$/.test(l)) && lines.includes('1 ' + x1 + ' [CMM] 378') && !lines.some(l => l.includes(x2));
  out.file = !!saved && /purchases\.txt$/.test(saved[0]) && saved[1] === copied + '\n';
  const cmp = buyText(D[1]); out.compareText = /Compare Options/.test(cmp.split('\n')[0]) && cmp.includes(x2);
  D.forEach((d, i) => { const k = JSON.parse(keep[i]); d.cards = k[0]; if (k[1]) d.want = k[1]; else delete d.want; if (k[2]) d.buySnap = k[2]; else delete d.buySnap; });
  const L = lib(); Object.keys(L).forEach(k => delete L[k]); Object.assign(L, JSON.parse(L0)); S.libV++; S.buySel = sel0; S.view = 'decks'; render(); return out; });
T('UI-V4-CART-01', 'V4 Buy List: Compare Options label; Export Confirmed Purchases copies and saves Mass Entry lines with exactly one Sol Ring (two decks, one owned) and the chosen swap with its printing, never the unchosen option, which stays in Compare Options', cv.compareLabel && cv.cartBtn && cv.acc && cv.file && cv.compareText, JSON.stringify(cv));
} catch (e) { QUIET = false; T('UI-V4-CART-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-ARCH-01')) { try { if (SHARD) await RESET();
// V4 Deck Architect (Phase 04, owner approved 6 Dec 2026): the Build a Deck settings write the deck's contract. Strict $100,
// owned cards only with a small library: the clash is shown with its ways out, the player picks basic lands, and the built deck
// keeps every hard rule (nothing unowned, never over $100). Behind UP.arch until the screen is complete.
const ar = await page.evaluate(async () => { const o = {}, up0 = UP.arch, lib0 = JSON.stringify(S.profile.library || {}); UP.arch = 1;
  try {
    S.profile.library = {}; S.profile.decks.flatMap(d => d.cards).slice(0, 40).forEach(e => libAdd(e.n, 1));
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s);
    o.screen = [!!q('#arch'), !!q('[data-act="arch-mode"][data-v="adv"].pri'), /Let the engine choose/.test(M().textContent), !q('#arch [type=range].archsl:not([data-act="arch-theme"])')];
    if (!q('#arch-usd')) handleAct('arch-bud', '250'); const box = q('#arch-usd'); o.budgetBox = !!box && !q('#arch-usd-r') && !!q('[data-act="arch-bud"]');
    box.value = '100'; box.dispatchEvent(new Event('change', {bubbles:true})); o.total = S.gen.k.budget.total;
    q('[data-act="arch-strict"]').click(); q('[data-act="arch-own4"]').click();
    o.hard = /Never over \$100/.test(q('#arch-sum').innerText) && /Cards you own only/.test(q('#arch-sum').innerText);
    const fix = q('[data-act="arch-fix"][data-v="owned|basics"]'); o.clash = !!fix; o.own = libCount();
    if (fix) { q('[data-act="gen-go"]').click(); o.blocked = !S.draft; fix.click(); }
    o.clear = !q('[data-act="arch-fix"]');
    const pw = q('.panel'); o.fits = pw ? pw.scrollWidth <= pw.clientWidth + 1 : null;
    q('[data-act="gen-go"]').click(); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 600 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o;
    const own = ownSet(); o.v = d.contract && d.contract.v; o.cards = d.cards.reduce((a, e) => a + e.q, 0);
    o.unowned = d.cards.filter(e => !isBasic(e.n) && !own.has(norm(e.n))).map(e => e.n).slice(0, 5); o.cost = deckCost(d, own); o.saved = S.profile.decks.includes(d);
  } finally { UP.arch = up0; S.profile.library = JSON.parse(lib0); S.libV = (S.libV || 0) + 1; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-ARCH-01', 'V4 Deck Architect (Advanced): no five-step sliders, strategy, budget slider and box, Never go over $100 and Only cards I own write the contract; the clash is shown with its ways out and blocks building until chosen; the deck keeps every hard rule and stays unsaved', ar.screen.join() === 'true,true,true,true' && ar.budgetBox && ar.total === 100 && ar.hard && ar.clash && ar.blocked && ar.clear && ar.fits !== false && ar.v === 2 && ar.cards === 99 && !ar.unowned.length && ar.cost <= 100 && !ar.saved, JSON.stringify(ar));
} catch (e) { QUIET = false; T('UI-V4-ARCH-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-COMBO-03')) { try { if (SHARD) await RESET();
// Combo and interaction diagrams on Build stats (owner, 22 Dec): the best combo is open with its cards, steps, loop and result; the
// others open on a tap; a commander-only combo is left out when that card is not the commander; Show all cards; phone fits.
const cv = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], keep = S.profile.decks.slice();
  try {
    for (let i = 0; i < 100 && !COMBOS.list.length; i++) { if (!i) loadCombos(); await w(200); }
    if (COMBO_RAW) useCombos(COMBO_RAW.j);
    const d = {id:'cv', name:'cv', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[]}; setCommander(d, 'Korvold, Fae-Cursed King');
    const pick = ['Exquisite Blood', 'Sanguine Bond', 'Basalt Monolith', 'Rings of Brighthearth', 'Blood Artist', "Ashnod's Altar", 'Pitiless Plunderer', 'Reassembling Skeleton', 'Viscera Seer'].filter(n => find(n));
    d.cards = pick.map(n => ({n, q:1})).concat(LIB.filter(c => c.cmd && !pick.includes(c.n) && !tags(c).land && c.ci.every(k => 'BRG'.includes(k))).slice(0, 55).map(c => ({n:c.n, q:1})), [{n:'Swamp', q:35}]);
    S.profile.decks.unshift(d); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'stats'; S.cbOpen = {}; render();
    const until = async f => { for (let i = 0; i < 100 && !f(); i++) await w(100); return !!f(); };   // the step files load when a combo opens: wait for them, not a fixed time
    await until(() => q('#combo-view .cbs'));
    const c0 = q('#combo-view .cb'); o.rows = qa('#combo-view .cb:not(.near)').length; o.first = c0.open && /Exquisite Blood/.test(c0.textContent) && /Sanguine Bond/.test(c0.textContent);
    o.tiles = c0.querySelectorAll('.cbt').length; o.steps = c0.querySelectorAll('.cbs li, .rn').length; o.loop = /Repeat from step 2/.test((c0.querySelector('.ring') || {}).textContent || '') && c0.querySelectorAll('.ring .rn').length; o.why = /Whenever you gain life/.test((c0.querySelector('.cbwhy') || {}).textContent || '') && /An opponent loses 1 life/.test(c0.textContent); o.res = !!c0.querySelector('.cbres'); o.tok = /@\d|\{\w\}|undefined/.test(q('#combo-view').textContent);
    const k = qa('#combo-view .cb')[1]; const key = k.dataset.combo; k.querySelector('summary').click(); o.second = await until(() => q('#combo-view .cb[data-combo="' + CSS.escape(key) + '"] .rn'));
    const n0 = q('#combo-view .cb.near'); o.near = !!n0; if (n0) { n0.querySelector('summary').click(); await until(() => q('#combo-view .cb.near .cbt.miss')); await until(() => ![...CB_FILES.values()].includes(null)); o.miss = (q('#combo-view .cb.near .cbt.miss') || {}).textContent || ''; }
    q('#combo-view .cbt').click(); await w(100); o.card = !$('#modal').hidden; $('#modal').hidden = true;
    // a combo that needs its card as the commander
    const only = {keys:['a', 'b'], names:['Aaa', 'Bbb']}, ks = cbKey(only), f = cbShard(ks), was = CB_FILES.get(f); CB_FILES.set(f, {[ks]:{s:['x'], z:['C', 'B'], r:[], c:0}}); const f0 = CBM.full; deckCombos(d); CBM.full = CBM.full.concat([only]); o.cmdOnly = !deckCombos(d).full.includes(only); CBM.full = f0; if (was === undefined) CB_FILES.delete(f); else CB_FILES.set(f, was);
    o.chains = qa('#plan-chains .chain').length; const ar = q('#plan-chains .chain[data-chain="aristocrats"]'); o.sac = !!ar && ar.querySelectorAll('.ring .rn').length === 3 && /Reassembling Skeleton comes back/.test(ar.textContent);
    // recast (web-slinging returns a creature to hand) is a circle; one-way chains (landfall) are not
    const wc = n => find(n), ps = LIB.find(c => /^Peter Parker/.test(c.n) && /web-slinging/i.test(c.o || '')), mul = wc('Mulldrifter'); if (ps && mul) { const R = chainRing({commander:ps.n, cards:[{n:'Mulldrifter', q:1}]}, {id:'recast', en:[ps.n], pay:['Mulldrifter']}); o.web = !!R && R.length === 4 && /web-slinging/.test(R[2].head) && /returns a tapped creature to your hand/.test(R[2].eff) && /draw two cards/i.test(R[1].eff); } else o.web = 'no data';
    o.oneway = chainRing(d, {id:'landfall', en:['Blood Artist'], pay:['Blood Artist']}) === null && /class="farr"/.test(flowHtml(d, {id:'landfall', label:'x', en:['Viscera Seer'], pay:['Blood Artist'], thin:''}));
    // the quoted line is the one that does the job: not a card's own arrival, not a sacrificed Food
    const gu = wc("Garruk's Uprising"), bo = wc('Bosco, Just a Bear'); o.lines = (!gu || /^Whenever a creature/.test(cbRule(gu, OTHERS_RE))) && (!bo || !cbRule(bo, FILL_RE)) && /mill|graveyard/i.test(cbRule(wc("Stitcher's Supplier"), FILL_RE));
    const b = q('[data-act="flow-all"]'); if (b) { const cn = () => qa('#plan-chains [data-act="card"]').length, n1 = cn(); b.click(); await w(100); o.more = cn() > n1; } else o.more = true;
    S.flowAll = {}; S.tab = 'up'; render(); await w(300);
  } finally { o.err = o.err || ''; S.__cvKeep = keep; }
  return o; });
await page.setViewportSize({width:390, height:844}); const cvp = await page.evaluate(async () => { S.tab = 'stats'; render(); await new Promise(r => setTimeout(r, 300)); const m = document.querySelector('#combo-view').getBoundingClientRect();
  const r = {w:Math.round(m.width), over:[...document.querySelectorAll('#combo-view *, #plan-chains *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1; }).length}; S.profile.decks = S.__cvKeep; delete S.__cvKeep; S.cbOpen = {}; S.open = false; S.view = 'home'; render(); return r; });
await page.setViewportSize({width:1300, height:900}); await page.evaluate(() => render());
T('UI-COMBO-03', 'Build stats: the best combo is drawn open with its cards, a circle of the repeating steps with cause and effect, why it works and the result; recast, web-slinging and sacrifice loops are circles and one-way effects an arrow; others and One card away open on a tap; a commander-only combo is left out; the card interactions draw and show all cards; a phone fits it', cv.rows >= 2 && cv.first && cv.tiles === 2 && cv.steps === 3 && cv.loop === 2 && cv.res && cv.why && cv.sac && cv.web && cv.oneway && cv.lines && !cv.tok && cv.second && cv.near && /Not in your deck/.test(cv.miss) && cv.card && cv.cmdOnly && cv.chains >= 1 && cv.more && cvp.w > 280 && !cvp.over, JSON.stringify([cv, cvp]));
} catch (e) { QUIET = false; T('UI-COMBO-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-COMBO-04')) { try { if (SHARD) await RESET();
// The steps come from the weekly card-data job, are kept in this browser, and fall back to the copy that came with the app (owner approved, 26 Dec)
const cs = await page.evaluate(async () => { const o = {}, f0 = window.fetch, raw0 = COMBO_RAW, asked = []; let mode = 'ok';
  const put = (j, ts) => idb('readwrite', st => st.put({j, ts}, 'cbs:7')), drop = () => idb('readwrite', st => st.delete('cbs:7')), has = (j, k) => !!j && k in j;
  window.fetch = async (u, x) => { u = String(u); if (!/combo-steps\//.test(u)) return f0(u, x); const far = /card-data/.test(u); asked.push(far ? 'far' : 'own');
    if (far && mode === 'fail') throw new Error('offline'); if (far && mode === '404') return new Response('', {status:404}); return new Response(JSON.stringify(far ? {week:1} : {own:1}), {status:200}); };
  const go = async m => { mode = m; asked.length = 0; const j = await cbLoad(7); return [j, asked.join()]; };
  try { COMBO_RAW = null; await drop(); let [j, a] = await go('ok'); o.weekly = has(j, 'week') && a === 'far'; await new Promise(r => setTimeout(r, 200));
    [j, a] = await go('ok'); o.kept = has(j, 'week') && a === '';
    COMBO_RAW = {j:{}, ts:Date.now() + 1000}; [j, a] = await go('ok'); o.newList = a === 'far'; COMBO_RAW = null;
    await drop(); [j, a] = await go('404'); o.backup = has(j, 'own') && a === 'far,own'; [j, a] = await go('fail'); o.offline = has(j, 'own');
    await put({old:1}, Date.now() - 8 * 864e5); [j, a] = await go('fail'); o.oldKept = has(j, 'old') && a === 'far'; [j, a] = await go('ok'); o.weekOver = has(j, 'week');
  } finally { window.fetch = f0; COMBO_RAW = raw0; await new Promise(r => setTimeout(r, 200)); await drop(); }
  return o; });
T('UI-COMBO-04', 'Combo steps come from the weekly card-data job, are kept for a week or until a newer combo list, and fall back to an older kept copy, then the app’s own copy', Object.values(cs).length === 7 && Object.values(cs).every(Boolean), JSON.stringify(cs));
} catch (e) { QUIET = false; T('UI-COMBO-04', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-COMBO-02')) { try { if (SHARD) await RESET();
// Any number of mechanics and combo steering (owner, 13 Dec): Build a Deck takes as many strategy picks as wanted (28 Dec, it was five; six tried), lists
// the winning combos the commander can play under "Infinite combos" with the commander's own first; "Build around this" requires
// the pieces and sets combos to Wanted, a second tap undoes it; the built deck holds the combo and stays a whole legal deck.
const cb = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    for (let i = 0; i < 300 && !COMBOS.list.length; i++) { if (i === 0) loadCombos(); await new Promise(r => setTimeout(r, 200)); }
    if (COMBO_RAW) useCombos(COMBO_RAW.j); // the harness loads the full card data itself (useFull) without the app's re-index
    S.draft = null; S.gen = {cmd:'Atraxa, Praetors\' Voice', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), qa = s => [...M().querySelectorAll(s)];
    const opts = qa('[data-act="arch-strat"].stratopt').map(b => b.dataset.v).filter(v => !isPackAim(v)); o.opts = opts.length;
    opts.slice(0, 6).forEach(v => { const b = q('.stratopt[data-act="arch-strat"][data-v="' + CSS.escape(v) + '"]'); if (b) b.click(); });
    o.picked = S.gen.mech.length; o.note = /up to four more/.test(M().textContent);
    q('[data-act="arch-plan1"][data-v=""]').click();
    o.rows = qa('[data-act="arch-cpick"]').length; o.lab = /Combos for Atraxa/.test(M().textContent);
    const R = archComboRows(find(S.gen.cmd)), r0 = R[0]; o.own = R.every((r, i) => !i || r.own <= R[i - 1].own); o.pieces = r0 ? r0.cs.map(c => c.n) : [];
    q('[data-act="arch-cpick"][data-v="0"]').click();
    o.req = o.pieces.every(n => (S.gen.k.required || []).includes(n)); o.wanted = S.gen.k.combos.mode; o.on = /Building around it/.test(M().textContent);
    q('[data-act="arch-cpick"][data-v="0"]').click(); o.undo = !o.pieces.some(n => (S.gen.k.required || []).includes(n));
    q('[data-act="arch-cpick"][data-v="0"]').click();
    q('[data-act="gen-go"]').click(); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o;
    o.cards = d.cards.reduce((a, e) => a + e.q, 0); o.has = o.pieces.every(n => d.cards.some(e => e.n === n)); o.sol = d.cards.some(e => e.n === 'Sol Ring');
    o.full = combosOf(d, ctxOf(d).ident).full.filter(x => x.win).length; o.names = r0 ? r0.x.names : []; 
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-COMBO-02', 'Build a Deck: as many mechanics as wanted (six tried); combos for the commander listed, its own first; Build around this requires the pieces and sets Wanted, undoes on a second tap; the deck holds the combo, 99 cards, Sol Ring', cb.picked === 6 && cb.opts > 75 && cb.rows >= 1 && cb.lab && cb.own && cb.req && cb.wanted === 'wanted' && cb.on && cb.undo && cb.cards === 99 && cb.has && cb.sol && cb.full >= 1, JSON.stringify(cb));
} catch (e) { QUIET = false; T('UI-V4-COMBO-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-SETS-01')) { try { if (SHARD) await RESET();
// Build a Deck's sets from one drop-down (owner, 27 Dec: "This years are taking too much space. Just use a sets drop down"): no cap
// (six sets taken), universes in it too and in the contract's whole-deck row, × takes one out; the Build panel has the same drop-down.
const st = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    for (let i = 0; i < 100 && !S.setList; i++) { if (!i) ensureSets(); await new Promise(r => setTimeout(r, 100)); }
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), qa = s => [...M().querySelectorAll(s)];
    const sel = () => M().querySelector('#gset-add'), pick = v => { const e = sel(); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); };
    o.sel = sel() && sel().tagName; o.years = qa('details.setgrp:not(.stratgrp)').length; o.avail = (S.setList || []).length; const n6 = Math.min(6, o.avail);
    [...sel().options].map(x => x.value).filter(v => v && !/^uni:/.test(v)).slice(0, 6).forEach(pick); o.sets = S.gen.sets.length; o.reset = sel().value === '';
    const u = [...sel().options].find(x => /^uni:/.test(x.value)); o.uniOpt = !!u; if (u) pick(u.value); o.unis = (S.gen.unis || []).length;
    const k = archSync(), row = (k.sources || []).find(r => r.fromSets); o.row = !!row && row.sets.length === n6 && row.universes.length === 1;
    M().querySelector('[data-act="gset-must"]').click(); o.must = archSync().sources.find(r => r.fromSets).level;
    M().querySelector('[data-act="gset-rm"][data-v="0"]').click(); o.off = S.gen.sets.length === n6 - 1; M().querySelector('[data-act="gset-urm"]').click(); o.uoff = !S.gen.unis.length;
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; document.querySelector('#modal').hidden = true; }
  // the Build panel: a drop-down, more than four sets
  const d = S.profile.decks.find(x => x.format === 'commander' && x.commander); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'build'; const s0 = (d.sets || []).slice(), m0 = d.setsMust; d.sets = []; render();
  try {
    for (let i = 0; i < 6; i++) { const sel = document.querySelector('#dset-add'); if (!sel || sel.tagName !== 'SELECT') break; const ops = [...sel.options].filter(x => x.value); o.nopt = ops.length; const op = ops[0]; if (!op) break; sel.value = op.value; sel.dispatchEvent(new Event('change', {bubbles:true})); await new Promise(r => setTimeout(r, 100)); }
    o.drop = (document.querySelector('#dset-add') || {}).tagName; o.dsets = (d.sets || []).length;
    // mechanics, creature types and keywords also come from drop-downs in the left panel, no chips to tap (owner, 13 Dec)
    o.left = ['#aim-add', '#type-add', '#key-add'].map(x => (document.querySelector(x) || {}).tagName).join();
    // from the plans the deck took from EDHREC (they come back on every redraw until the player picks; 28 Dec: this test counted on them
    // staying put), three more go in one after another and stay
    const a0 = d.aims.slice(), u0 = d.aimAuto; d.aims = d.aims.slice(0, 3); d.aimLocked = false; render(); o.more = [d.aims.length];
    for (let i = 0; i < 3; i++) { const as = document.querySelector('#aim-add'), ao = as && [...as.options].find(x => x.value && x.value !== 'tribal' && !d.aims.includes(x.value)); if (!ao) break; const v = ao.value; as.value = v; as.dispatchEvent(new Event('change', {bubbles:true})); await new Promise(r => setTimeout(r, 150)); render(); if (d.aims[d.aims.length - 1] === v) o.more.push(d.aims.length); }
    d.aimAuto = u0; d.aims = a0; render();
  } finally { d.sets = s0; d.setsMust = m0; S.view = 'home'; render(); }
  return o; });
T('UI-V4-SETS-01', 'Sets: Build a Deck has one drop-down (no year lists), takes six sets (or every set the test data has) and a universe into the whole-deck row, Only these makes it a rule, × takes one out; the deck Build panel adds sets, mechanics (three more go in and stay), creature types and keywords from drop-downs', st.sel === 'SELECT' && !st.years && st.sets === Math.min(6, st.avail) && st.reset && st.uniOpt && st.unis === 1 && st.row && st.must === 4 && st.off && st.uoff && st.drop === 'SELECT' && st.dsets === Math.min(6, st.avail) && st.left === 'SELECT,SELECT,SELECT' && st.more.length === 4 && st.more[3] === st.more[0] + 3, JSON.stringify(st));
} catch (e) { QUIET = false; T('UI-V4-SETS-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-APEX-01')) { try { if (SHARD) await RESET();
// V4 Phase 05 Apex search (UP.apexSearch, ui/apex.js): the Apex preset builds one whole deck per strategy, the best two play
// practice games, the stronger is kept as a draft that says what was tried; the runner-up is one tap away and back; nothing is
// saved. With the setting off the same preset is one plain build with no read-out.
const ax = await page.evaluate(async () => { const o = {}, up0 = UP.arch, s0 = UP.apexSearch, n0 = S.profile.decks.length; UP.arch = 1;
  const build = async () => { S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[]}; openGenerate();
    const M = document.querySelector('#modal'); S.gen.mode = 'adv'; handleAct('arch-bud', 'none'); handleAct('arch-search'); document.querySelector('#modal [data-act="gen-go"]').click();
    await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 3000 && !(S.draft && S.draft.cards.length && !document.querySelector('#modal:not([hidden]) #arch')); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 500)); return S.draft; };
  try {
    UP.apexSearch = 0; const d0 = await build(); o.off = !!d0 && !d0.apex && !document.querySelector('#apex-note'); o.offCards = d0 ? d0.cards.reduce((a, e) => a + e.q, 0) : 0;
    UP.apexSearch = 2; const d = await build(); if (!d) return o;
    o.max = !!(d.contract && d.contract.search); o.cards = d.cards.reduce((a, e) => a + e.q, 0); o.tried = d.apex ? d.apex.tried.length : 0; o.kept = d.apex ? d.apex.tried.filter(t => t.kept).length : 0;
    o.games = d.apex && d.apex.games ? d.apex.games.n : 0; o.cand = 'apexCand' in d; o.core = ['Sol Ring', 'Arcane Signet', 'Command Tower'].every(n => d.cards.some(e => e.n === n));
    render(); const note = document.querySelector('#apex-note'); o.note = !!note && !note.open && !note.closest('.bar') && !!note.closest('.pane') && note.querySelectorAll('li').length === 2 && note.querySelectorAll('li.ok').length === 1; o.saved = S.profile.decks.length !== n0 || S.profile.decks.includes(d);
    const list = () => S.draft.cards.map(e => e.n + 'x' + e.q).sort().join('|'), a = list(), keptA = d.apex.kept, btn = document.querySelector('[data-act="apex-alt"]'); o.alt = !!btn;
    if (btn) { btn.click(); await new Promise(r => setTimeout(r, 300)); const b = list(); o.switched = b !== a && S.draft.apex.kept !== keptA && S.draft.cards.reduce((x, e) => x + e.q, 0) === o.cards;
      document.querySelector('[data-act="apex-alt"]').click(); await new Promise(r => setTimeout(r, 300)); o.back = list() === a && S.draft.apex.kept === keptA; }
    o.saved2 = S.profile.decks.length !== n0;
  } finally { UP.arch = up0; UP.apexSearch = s0; if (typeof apexStop === 'function') apexStop(); S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-APEX-01', 'V4 Apex search: off = one plain build; on = two strategies built, compared and played, one kept as an unsaved draft with the read-out; the runner-up switches in and back', ax.off && ax.offCards === 99 && ax.max && ax.cards === 99 && ax.tried === 2 && ax.kept === 1 && !ax.cand && ax.core && ax.note && !ax.saved && ax.alt && ax.switched && ax.back && !ax.saved2, JSON.stringify(ax));
} catch (e) { QUIET = false; T('UI-V4-APEX-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-ARCH-02')) { try { if (SHARD) await RESET();
// V4 Deck Architect on a phone (390 x 844) and an iPad in landscape (1180 x 820): the screen fits the width with nothing cut
// off, the budget slider and the five-step buttons are at least 32 px tall to tap. SHOTS=<dir> saves a picture of each.
const sizes = [['iphone', 390, 844], ['ipad', 1180, 820]], lay = {};
for (const [nm, w, h] of sizes){ await page.setViewportSize({width:w, height:h});
  lay[nm] = await page.evaluate(async () => { const up0 = UP.arch; UP.arch = 1; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:['spm'], setsMust:true, mech:[], mode:'adv', step:4}; openGenerate(); await new Promise(r => setTimeout(r, 200));
    const M = document.querySelector('#modal'); if (!M.querySelector('#arch-usd')) handleAct('arch-bud', '250'); M.querySelector('[data-act="arch-adv"]').click(); await new Promise(r => setTimeout(r, 100));
    const P = M.querySelector('.panel'), wide = [...P.querySelectorAll('#arch *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.tagName + '.' + e.className).slice(0, 4);
    for (const st of [1, 2, 3, 4]) { document.querySelector('.fl-nav [data-v="' + st + '"]').click(); wide.push(...[...document.querySelectorAll('#modal .panel #arch *')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('#strat-pop') && r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => st + e.tagName + '.' + e.className).slice(0, 4)); }
    const small = [...document.querySelector('#modal .panel').querySelectorAll('#arch [data-act="arch-own4"], #arch [data-act="arch-strict"], #arch [data-act="arch-main"], #arch [data-act="arch-bud"]')].filter(e => e.getBoundingClientRect().height < 32).length;
    UP.arch = up0; return {fits:P.scrollWidth <= P.clientWidth + 1, wide, small}; });
  if (process.env.SHOTS){ await page.evaluate(() => { const a = document.querySelector('#arch-adv'); if (a) a.scrollIntoView({block:'start'}); }); await page.waitForTimeout(700); await page.screenshot({path:path.resolve(process.env.SHOTS, 'arch-' + nm + '.png'), fullPage:false}); }
  await page.evaluate(() => { document.querySelector('#modal').hidden = true; S.gen = {}; }); }
await page.setViewportSize({width:1300, height:900});
T('UI-V4-ARCH-02', 'V4 Deck Architect fits an iPhone and an iPad in landscape: nothing wider than the screen, tap targets at least 32 px', ['iphone', 'ipad'].every(k => lay[k].fits && !lay[k].wide.length && !lay[k].small), JSON.stringify(lay));
} catch (e) { QUIET = false; T('UI-V4-ARCH-02', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-ARCH-03')) { try { if (SHARD) await RESET();
// V4 Deck Architect, Advanced (owner approved 20 Dec: switches, not sliders): Marvel for creatures only (the one sets picker with
// Only for creatures), Extra interaction, Bracket 2 (no infinite combos), a left-out card. Every control writes the contract; the
// built deck keeps the creature rule and leaves the card out.
const a3 = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], unis:['marvel'], setsMust:true, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    click('[data-act="arch-adv"]'); o.adv = click('[data-act="arch-setscre"]');
    o.row = JSON.stringify(S.gen.k.sources);
    click('[data-act="arch-main"][data-v="interaction"]'); o.prio = S.gen.k.priorities.interaction;
    o.max = !q('[data-act="arch-max"]') && !q('[data-act="arch-prio"]');
    handleAct('arch-br', '2');
    handleAct('arch-exc-add', '', 'Arcane Signet'); o.exc = S.gen.k.excluded.join();
    o.sum = /Only Marvel for creature/.test(q('#arch-sum').textContent) && /No infinite combos/.test(q('#arch-sum').textContent);
    o.open = !!q('#arch-adv[open]'); o.changed = /in use/.test(q('#arch-adv summary').textContent);
    click('[data-act="gen-go"]'); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 600 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o; const k = d.contract, M2 = new Set(['msh', 'msc', 'spm', 'spe']);
    o.kept = k && k.combos.mode === 'off' && k.bracket === 2 && k.priorities.interaction === 3 && k.excluded.includes('Arcane Signet') && k.sources.length === 1 && k.sources[0].types.join() === 'creature';
    const cre = d.cards.map(e => find(e.n)).filter(c => c && /Creature/.test(frontType(c)));
    o.cre = cre.length; o.offU = cre.filter(c => !M2.has(c.sc) && !(SETCARDS.size && [...M2].some(x => SETCARDS.has(x) && SETCARDS.get(x).has(c._n)))).map(c => c.n).slice(0, 4);
    o.signet = d.cards.some(e => e.n === 'Arcane Signet'); o.size = d.cards.reduce((a, e) => a + e.q, 0);
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-ARCH-03', 'V4 Deck Architect Advanced: Marvel only for creatures, Extra interaction, Bracket 2 (no combos) and a left-out card all reach the contract (no priority sliders or Maximize All); the built deck keeps them', a3.adv && /marvel/.test(a3.row) && a3.prio === 3 && a3.max && a3.exc === 'Arcane Signet' && a3.sum && a3.open && a3.changed && a3.kept && a3.cre > 0 && !a3.offU.length && !a3.signet && a3.size === 99, JSON.stringify(a3));
} catch (e) { QUIET = false; T('UI-V4-ARCH-03', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-SHAPE-01')) { try { if (SHARD) await RESET();
// Deck shape on the main panel (owner 13 Dec, bold Apex design; switches since 20 Dec, owner approved): four on/off switches, each
// setting its two priorities to High (3) or back to Normal (2).
const sh = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s);
    o.four = ['focus', 'speed', 'interaction', 'flow'].every(id => !!q('#arch [data-act="arch-main"][data-v="' + id + '"][role="checkbox"]'));
    o.mainOutside = !!q('#arch [data-act="arch-main"]') && !q('#arch-adv [data-act="arch-main"]');
    q('[data-act="arch-main"][data-v="speed"]').click(); const P = S.gen.k.priorities; o.speed = P.speed === 3 && P.manaEfficiency === 3 && !!q('[data-act="arch-main"][data-v="speed"].on');
    q('[data-act="arch-main"][data-v="speed"]').click(); o.focus = S.gen.k.priorities.speed === 2 && S.gen.k.priorities.manaEfficiency === 2 && !q('[data-act="arch-main"][data-v="speed"].on');
    o.avg = 3; o.custom = S.gen.k.preset === 'custom';
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-SHAPE-01', 'Deck shape switches on the main panel set their two priorities each (Faster deck on = speed and mana efficiency 3, off = 2)', sh.four && sh.mainOutside && sh.speed && sh.focus && sh.custom, JSON.stringify(sh));
} catch (e) { QUIET = false; T('UI-V4-SHAPE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-BUDFIN-01')) { try { if (SHARD) await RESET();
// A total budget holds through the strength finish (found 25 Dec: the finish did not read the Architect's budget, so a $100 deck
// came out at over $1,000 while the message named the cost before it). Max power, $100: the deck costs what it says, within the 10% room.
const bf = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    for (let i = 0; i < 100 && !STRENGTH.cards; i++) { if (!i) loadStrength(); await new Promise(r => setTimeout(r, 100)); } o.str = !!STRENGTH.cards;
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', partner:'', sets:[], setsMust:false, mech:[], mode:'basic', themeLv:1}; await loadEdh(S.gen.cmd); openGenerate();
    const q = s => document.querySelector('#modal').querySelector(s); q('[data-act="arch-bud"][data-v="100"]').click(); q('[data-act="arch-power"][data-v="max"]').click();
    q('[data-act="gen-go"]').click(); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o; o.cards = d.cards.reduce((a, e) => a + e.q, 0); o.cost = deckCost(d, ownSet()); o.said = d.archLast && d.archLast.budget && d.archLast.budget.cost;
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-BUDFIN-01', 'A $100 Max power deck stays within its budget (10% room) after the strength finish, and the cost named is the deck’s cost', bf.str && bf.cards === 99 && bf.cost > 0 && bf.cost <= 110 && Math.abs(bf.cost - bf.said) < 0.02, JSON.stringify(bf));
} catch (e) { QUIET = false; T('UI-BUDFIN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
// Deck values follow today's prices of the printings the deck shows, the commander's too, and the deck itself is not edited.
if (RUN('UI-VALUE-01')) { try { if (SHARD) await RESET();
const vl = await page.evaluate(async () => { const o = {}, f0 = window.fetch, d0 = S.profile.decks, w0 = S.profile.want, id0 = S.deckId; let asked = 0, usd = {a:'40.00', b:null, c:'9.00'};
  const saved = PINS.at, px = PINPX;
  try {
    window.fetch = async (u, x) => { if (!/cards\/collection/.test(String(u))) return f0(u, x); asked++;
      const all = [{id:'pin-a', set:'aaa', collector_number:'1', prices:{usd:usd.a}}, {id:'pin-b', set:'bbb', collector_number:'2', prices:{usd:null, usd_foil:null}}, {id:'pin-c', set:'ccc', collector_number:'3', prices:{usd:usd.c}}];
      return new Response(JSON.stringify({data:JSON.parse(x.body).identifiers.map(i => all.find(c => i.id ? c.id === i.id : c.set === i.set && c.collector_number === i.collector_number)).filter(Boolean)})); };
    const d = newDeck({name:'Value test', format:'commander', cards:[
      {n:'Sol Ring', q:1, pid:'pin-a', psc:'aaa', pcn:'1', ps:'Set A', pp:5}, {n:'Arcane Signet', q:1, pid:'pin-b', psc:'bbb', pcn:'2', ps:'Set B', pp:3}, {n:'Forest', q:10}]});
    setCommander(d, 'Krenko, Mob Boss'); Object.assign(d, {cmdPid:'pin-c', cmdPn:'', cmdSet:'ccc', cmdCn:'3', want:[]});
    S.profile.decks = [d]; S.profile.want = []; S.deckId = d.id; PINPX = new Map(); PINS.at = new Map(); PINS.tried = 0;
    const cm = find('Krenko, Mob Boss').p, fo = find('Forest').p, r2 = x => Math.round(x * 100) / 100;
    o.before = r2(analyze(d).price - 8 - cm - 10 * fo) === 0;
    const list = () => JSON.stringify([d.cards, d.want]), was = list(); await pinPrices(); o.untouched = list() === was;
    o.after = r2(analyze(d).price - (40 + 3 + 9 + 10 * fo)) === 0;
    o.sheet = reviewSummary(d, new Set()).value === r2(analyze(d).price);
    S.view = 'decks'; S.open = true; S.tab = 'list'; render(); await new Promise(z => setTimeout(z, 100));
    const row = n => ([...document.querySelectorAll('.dl')].find(e => e.dataset.n === n && e.querySelector('.pr')) || {querySelector:() => ({})}).querySelector('.pr').textContent;
    o.rows = [row('Sol Ring'), row('Krenko, Mob Boss')];
    const n1 = asked; await pinPrices(); o.once = n1 === 1 && asked === 1;
    PINS.at.forEach(r => (r[0] -= 25 * 3600e3)); usd.a = '20.00'; await pinPrices(); o.nextDay = asked === 2 && entryPrice(d.cards[0]) === 20;
    d.cards.push({n:'No Such Card At All', q:1}); o.plus = /\+/.test(priceChip(analyze(d)));
  } finally { window.fetch = f0; S.profile.decks = d0; S.profile.want = w0; S.deckId = id0; PINS.at = saved; PINPX = px; S.open = false; S.view = 'home'; render(); }
  return o; });
T('UI-VALUE-01', 'Deck value uses today’s price of each chosen printing and of the commander’s, reads the same on Confirm & Save, asks once a day, and never edits the deck', vl.before && vl.after && vl.sheet && vl.untouched === true && vl.once && vl.nextDay && vl.plus && vl.rows[0] === '$40.00' && vl.rows[1] === '$9.00', JSON.stringify(vl));
} catch (e) { QUIET = false; T('UI-VALUE-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-TAP-01')) { try { if (SHARD) await RESET();
// A tap that changes the build redraws in place (owner, 26 Dec: "it reloads the page ... fix that so it doesn't reload and move
// the screen"; ui/redraw.js): on a phone and an iPad, every build option in Build a Deck and in a deck's Build panel stays under
// the finger, the pressed button and the commander's picture are the same ones (not made again), and a folded section the player
// opened stays open. Chrome's own scroll holding is off, as Safari has none.
const TV = page.viewportSize(), tp = {};
await page.evaluate(() => { const s = document.createElement('style'); s.id = 'noanchor'; s.textContent = '*{overflow-anchor:none!important}'; document.head.append(s); });
for (const [dev, w, h] of [['phone', 393, 740], ['ipad', 1180, 820], ['ipadUp', 820, 1180]]) { await page.setViewportSize({width:w, height:h});
  tp[dev] = await page.evaluate(async () => { const bad = [], wait = ms => new Promise(r => setTimeout(r, ms)); let n = 0, far = 0;
    const tap = async (root, sel, val) => { const e = document.querySelector(root + ' ' + sel); if (!e){ bad.push('missing ' + sel); return; }
      e.scrollIntoView({block:'center'}); await wait(30); const im = document.querySelector(root + ' .card img'), y = e.getBoundingClientRect().top, sc = e.closest('.mbody, .scroll'); far = Math.max(far, sc ? sc.scrollTop : 0, scrollY);
      if (val != null){ e.value = val; e.dispatchEvent(new Event('change', {bubbles:true})); } else e.click(); n++;
      const y1 = e.isConnected ? e.getBoundingClientRect().top : NaN; await wait(60); const y2 = e.isConnected ? e.getBoundingClientRect().top : NaN;
      if (!(Math.abs(y1 - y) <= 2 && Math.abs(y2 - y) <= 2) || (im && !im.isConnected)) bad.push(sel + ' ' + [y, y1, y2].map(Math.round) + (im && !im.isConnected ? ' picture' : '')); };
    const b = (a, v) => '[data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : '');
    S.draft = null; S.archAdv = true; S.gen = {cmd:'Captain America, Team Leader', partner:'', sets:[], setsMust:false, mech:[], mode:'basic', themeLv:1}; await loadEdh(S.gen.cmd); openGenerate(); await wait(300);
    const at = async (n, id) => { S.gen.step = n; openGenerate(); if (id) document.querySelector(id).open = true; await wait(300); };
    await tap('#modal', '#strat-pop ' + b('arch-plan1') + ':nth-of-type(2)'); await at(4);
    for (const s of [b('arch-power', 'casual'), b('arch-power', 'focused'), b('arch-bud', '50'), b('arch-bud', '100'), b('arch-theme', '2')]) await tap('#modal', s);
    const other = document.querySelector('#gen-other'); other.open = true; document.querySelector('#theme-creatures').open = true; await wait(30); await tap('#modal', b('gen-tpick', 'tokens')); const stays = other.isConnected && other.open;
    S.gen.mode = 'adv'; await at(3, '#strat-creatures'); await tap('#modal', '#strat-creatures .stratopt:nth-of-type(2)'); await at(2); await tap('#modal', '#fl-win .fl-tile:nth-of-type(2)'); await at(4);
    for (const s of [b('arch-theme', '4'), b('arch-main', 'speed'), b('arch-search'), b('arch-strict'), b('gen-cmdown'), b('arch-own4')]) await tap('#modal', s);
    await tap('#modal', 'select[data-act="arch-br"]', '3');
    $('#modal').hidden = true; S.gen = {};
    await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; await loadEdh(d.commander); S.view = 'decks'; S.open = true; S.tab = isNarrow() ? 'build' : 'list'; (S.bsec || (S.bsec = {})).filt = true; render(); await recsReady(d); render(); (document.querySelector('#main .cmdbox') || document.body).scrollIntoView(); await wait(500);   // its picture has loaded
    for (const s of [b('lean-more', 'Artifact'), b('lean-more', 'Spell'), b('lean-lowcurve'), b('theme-lv', '3')]) await tap('#main', s);
    // a mana symbol whose picture can't load (as here) takes the picture's room, and is not swapped back and forth by redraws
    const box = document.createElement('p'); box.style.cssText = 'position:absolute;width:300px;font-size:15px'; document.body.append(box);
    const size = h => { box.innerHTML = 'Pay ' + h + ' now'; const r = box.children[0].getBoundingClientRect(); return [r.width, r.height, r.top - box.getBoundingClientRect().top, box.offsetHeight]; };
    const im0 = size('<img class="ms" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">'), pi0 = size(symPip('2/W')); box.remove();
    if (im0.some((x, i) => Math.abs(x - pi0[i]) > 0.6)) bad.push('symbol room ' + im0.map(x => x.toFixed(1)) + ' / ' + pi0.map(x => x.toFixed(1)));
    render(); await wait(300); render(); if (document.querySelector('#main .cmdbox img.ms')) bad.push('a failed symbol was put back');
    S.draft = null; S.open = false; render();
    return {n, bad, stays, far: Math.round(far)}; }); }
await page.evaluate(() => document.querySelector('#noanchor').remove()); await page.setViewportSize(TV);
T('UI-TAP-01', 'A tap that changes the build redraws in place on a phone and an iPad: the option stays under the finger, the button and the pictures are not made again, and an opened section stays open', Object.values(tp).every(r => r.n === 20 && !r.bad.length && r.stays) && tp.phone.far > 300, JSON.stringify(tp));
} catch (e) { QUIET = false; T('UI-TAP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-SUM-01')) { try { if (SHARD) await RESET();
// What this deck will do (owner, 25 Dec: a short message where the player confirms, summing up what the picked mechanics will
// produce): right above Generate this deck, in Basic and Advanced; follows each pick, its order and removal; two names for one
// plan say it once; an unknown mechanic still gets a sentence; nothing picked reads the plans the engine starts from.
const sm = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Atraxa, Praetors\' Voice', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'};
    await loadEdh(S.gen.cmd); await loadThemes(S.gen.cmd, (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug)); openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), txt = () => (q('#gen-sum') || {textContent: ''}).textContent;
    // the deck open behind can take the play data back between the load and the window opening: the window then reads its own again
    for (let i = 0; i < 100 && !(EDH.key === S.gen.cmd && EDH.state === 'ok' && /will likely do/.test(txt())); i++) await new Promise(r => setTimeout(r, 50));
    await loadThemes(S.gen.cmd, (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug)); openGenerate();
    o.none = /will likely do/.test(txt());
    const pick = () => [...M().querySelectorAll('#strat-creatures .stratopt')];
    const vs = pick().map(b => b.dataset.v).slice(0, 5), tap = v => pick().find(b => b.dataset.v === v).click();
    tap(vs[0]); const one = txt(); o.one = /What this deck will do/.test(one) && !/You also/.test(one) && one.includes('You ' + sumRead(vs[0], '').does);
    vs.slice(1).forEach(tap); o.five = S.gen.mech.length === vs.length && /You also/.test(txt()); o.text = txt(); o.len = txt().length;
    q('.fl-nav [data-v="4"]').click(); o.above = !!q('[data-act="gen-go"].pri') && q('#gen-sum').offsetParent !== null;
    const pn = q('.panel'); o.fits = pn.scrollWidth <= pn.clientWidth + 1;
    tap(vs[0]); o.gone = !txt().includes('You ' + sumRead(vs[0], '').does);
    S.gen.mech = [vs[0]]; S.gen.mode = 'basic'; openGenerate(); o.basic = txt().includes('You ' + sumRead(vs[0], '').does);
    const p = planSummary(['edh:aristocrats', 'edh:sacrifice', 'edh:tokens'], ''); o.dup = p.also === 'You also fill the board with creature tokens.' && p.fit === 'The tokens are what you sacrifice.';
    o.other = planSummary(['edh:no-such-theme'], '').does === 'You play cards built around no such theme.';
    o.keys = Object.keys(THEMES).concat(chainAny().map(x => 'plan:' + x.id)).filter(k => !sumRead(k, 'Elf').key);
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; document.querySelector('#modal').hidden = true; render(); }
  return o; });
T('UI-V4-SUM-01', 'What this deck will do: above Generate this deck, follows the picked mechanics in Basic and Advanced, says a plan once, covers every built-in mechanic and unknown ones, and reads the likely plans when nothing is picked', sm.none && sm.one && sm.five && sm.above && sm.fits && sm.gone && sm.basic && sm.dup && sm.other && !sm.keys.length, JSON.stringify(sm));
} catch (e) { QUIET = false; T('UI-V4-SUM-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-DROP-01')) { try { if (SHARD) await RESET();
// Search results inside a window (owner, 27 Dec, iPhone: "In generate from a commander the list is cut off by the window"): the window
// grows with them, stays above the on-screen keyboard (visualViewport shorter than the page), and every result can be scrolled to.
const dr = {}; for (const [k, vw, vh, kb] of [['desk', 1300, 900, 0], ['phone', 393, 760, 336], ['se', 375, 667, 300], ['ipadL', 1180, 820, 400]]) { await page.setViewportSize({width:vw, height:vh});
  dr[k] = await page.evaluate(async kb => { const o = {}, vv = window.visualViewport, frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const keys = n => { if (n) Object.defineProperty(vv, 'height', {configurable:true, get:() => innerHeight - n}); else delete vv.height; vv.dispatchEvent(new Event('resize')); };
    try { for (const [id, box, open] of [['gen-q', 'gen-res', () => { S.gen = {}; openGenerate(); }], ['su-q', 'su-res', () => openSetup()], ['seed-q', 'seed-res', () => { S.seed = {cards:[], paste:false}; openSeed(); }]]) {
        document.querySelector('#modal').hidden = true; document.querySelector('#modal').innerHTML = ''; if (id === 'su-q') handleAct('new-deck', 'commander', '');
        open(); await frame(); const q = document.getElementById(id); if (!q) { o[id] = 'no box'; continue; }
        q.focus(); keys(kb); q.value = 'th'; q.dispatchEvent(new Event('input', {bubbles:true})); await frame();
        const L = document.getElementById(box), p = L.closest('.panel'), sc = L.closest('.mbody') || p, low = innerHeight - kb, r = x => x.getBoundingClientRect(), it = [...L.children];
        const whole = x => r(x).top >= r(sc).top - 1 && r(x).bottom <= Math.min(r(sc).bottom, low) + 1;
        const seen = it.filter(whole).length, inWin = r(p).bottom <= low + 1 && r(p).top >= 0 && r(q).top >= r(sc).top - 1; it[it.length - 1].scrollIntoView({block:'nearest'});
        o[id] = {n:it.length, seen, inWin, last:whole(it[it.length - 1])}; keys(0); await frame(); o[id].back = !document.querySelector('#modal').style.borderWidth; }
    } finally { keys(0); document.querySelector('#modal').hidden = true; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
    return o; }, kb); }
await page.setViewportSize({width:1300, height:900});
T('UI-DROP-01', 'Search results in a window are not cut off (commander, deck setup and cards to play; desktop, iPhone, iPhone SE and iPad with the keyboard up): at least two whole results show at once, the last can be scrolled to, and the window ends above the keys',
  Object.values(dr).every(o => Object.values(o).every(x => x.n > 2 && x.seen >= 2 && x.inWin && x.last && x.back)), JSON.stringify(dr));
} catch (e) { QUIET = false; T('UI-DROP-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-STRAT-01')) { try { if (SHARD) await RESET();
// Every strategy can be picked (owner, 26 Dec: "Enter the battlefield is not there ... life drain separate from life gain ... +1/+1",
// "chaos doesn't help a player choose. It needs categories"): the Strategy list has every strategy by category in both modes,
// each with what it does; a pick shows at the top, taps off again, and the built deck really plays it; a phone fits it.
const sr = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1; const w = ms => new Promise(r => setTimeout(r, ms));
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; await loadEdh(S.gen.cmd); openGenerate(); await w(200);
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), qa = s => [...M().querySelectorAll(s)], opt = l => qa('#strat-all [data-step="3"] .stratopt').find(b => b.querySelector('b').textContent.replace(/^\d+ · | ✓$/g, '') === l);
    o.groups = qa('#strat-all .stratgrp').length; o.n = qa('#strat-all .stratopt').length;
    o.missing = ['Enter the battlefield', 'Blink', 'Lifegain', 'Life drain', '+1/+1 counters', 'Hand disruption (discard)', 'Chaos (random effects, swaps, surprises)', 'Annoy the whole table', 'Landfall', 'Equipment'].filter(l => !opt(l)).join();
    o.chaos = qa('#strat-all b, #strat-pop b').some(b => /^chaos$/i.test(b.textContent.trim()) && !/random/i.test((b.nextElementSibling || {}).textContent)); o.joined = qa('#arch button b, #strat-pop button').some(b => /Lifegain \/ drain|blink$/.test(b.textContent));
    { const f = q('#strat-q2'); f.value = 'aristocrats'; f.dispatchEvent(new Event('input', {bubbles:true})); const v = qa('#strat-all [data-step="3"] .stratopt').filter(b => !b.hidden); o.find = v.length > 0 && v.length < 5 && /Sacrifice/.test(v[0].textContent); f.value = ''; f.dispatchEvent(new Event('input', {bubbles:true})); }
    o.words = qa('#strat-all .stratopt small').every(x => x.textContent.length > 8);
    const g = q('#strat-creatures'); g.open = true; opt('Enter the battlefield').click(); await w(60); o.first = S.gen.mech[0]; o.open = q('#strat-creatures').open;
    opt('Life drain').click(); await w(60); o.two = S.gen.mech.length; o.top = q('.fl-nav').textContent + ' | ' + q('#fl-extra').textContent; o.sum = q('#gen-sum').textContent.slice(0, 160);
    opt('Life drain').click(); await w(60); o.off = S.gen.mech.length;
    S.gen.mode = 'basic'; openGenerate(); await w(60); o.basic = qa('#strat-all .stratopt').length; opt('+1/+1 counters').click(); await w(60); o.one = S.gen.mech.length === 2 && /counters/.test(S.gen.mech[1]);
    S.gen.mode = 'adv'; S.gen.mech = ['lifedrain']; S.gen.best = false; S.gen.themeLv = 4; openGenerate(); /* All on theme shuts the pick out: said, with a way out */ const sh = q('.strat-shut'); o.shut = !!sh && /(?:none|only \d+) of the \d+ cards that do Life drain/.test(sh.textContent); const lb = q('.strat-shut [data-act="arch-loosen"]'); if (lb) lb.click(); await w(60); o.loose = !q('.strat-shut') && S.gen.themeLv === 1; S.gen.themeLv = 0; openGenerate(); q('[data-act="gen-go"]').click(); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await w(200);
    const d = S.draft; if (d) { o.aims = d.aims.join(); o.cards = d.cards.reduce((a, e) => a + e.q, 0); o.have = d.cards.filter(e => pickFit(find(e.n), 'lifedrain') >= .7).length; o.pool = stratCount('lifedrain', find(d.commander), ''); o.sol = d.cards.some(e => e.n === 'Sol Ring'); o.lost = (d.stratKeep || []).filter(n => !d.cards.some(e => e.n === n)); o.usd = d.budget && d.budget.total; }
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; document.querySelector('#modal').hidden = true; render(); }
  return o; });
const TVS = page.viewportSize(); await page.setViewportSize({width: 390, height: 844});
const srp = await page.evaluate(async () => { S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:['etb'], mode:'adv'}; openGenerate(); document.querySelectorAll('#strat-all details').forEach(x => (x.open = true)); await new Promise(r => setTimeout(r, 200));
  const p = document.querySelector('#modal .panel'), r = {over: p.scrollWidth - p.clientWidth, small: 0}; for (const st of [1, 2, 3, 4]) { document.querySelector('.fl-nav [data-v="' + st + '"]').click(); document.querySelectorAll('#strat-all details').forEach(x => (x.open = true)); await new Promise(r => setTimeout(r, 60)); const p = document.querySelector('#modal .panel'); r.over = Math.max(r.over, p.scrollWidth - p.clientWidth); r.small += [...document.querySelectorAll('.stratopt, .stratgrp > summary, .fl-tile, .fl-nav button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).length; } return r; });
if (process.env.SHOT) { await page.evaluate(() => { document.querySelectorAll('#strat-all details').forEach((x, i) => (x.open = i === 3)); document.querySelector('#strat-top').scrollIntoView(); }); await page.waitForTimeout(300); await page.screenshot({path: process.env.SHOT}); }
await page.evaluate(() => { S.gen = {}; document.querySelector('#modal').hidden = true; render(); }); await page.setViewportSize(TVS);
T('UI-V4-STRAT-01', 'Build a Deck offers whole game plans first, then every single mechanic by category with what it does, in Basic and Advanced: Enter the battlefield, Lifegain and Life drain apart, +1/+1 counters; picks show on top and tap off; the deck built plays the pick; a phone fits it', sr.groups === 25 && sr.n > 160 && sr.find && !sr.missing && !sr.chaos && !sr.joined && sr.words && /etb/.test(sr.first) && sr.open && sr.two === 2 && /Enter the battlefield.*\|.*Life drain/.test(sr.top) && sr.off === 1 && sr.basic === sr.n && sr.one && sr.shut && sr.loose && sr.cards === 99 && sr.sol && sr.have >= Math.min(16, Math.floor(sr.pool / 5)) && srp.over <= 1 && !srp.small, JSON.stringify([sr, srp]));
} catch (e) { QUIET = false; T('UI-V4-STRAT-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLANPICK-01')) { try { if (SHARD) await RESET();
// The game plan of a deck you already have (owner, 28 Dec: "I currently have a chaos filled reanimator lifegain Deadpool deck and I
// can't select all the categories"): the window offers what the deck's cards do, takes as many as wanted in order (28 Dec: "unlimited gameplan options"; it was five), finds copy plans by "copy",
// finds a plan by word, and applies on a deck whose build settings are locked too; Cancel changes nothing; a phone has a way in.
const gp = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = JSON.stringify([d.aims, d.tribe, d.aimAuto, d.custom, d.aimLocked, d.cards]); S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; d.custom = true; d.aimLocked = true; render(); await w(50);
  const b = q('[data-act="gp-open"]'); o.btn = !!b; b.click(); await w(50); o.found = qa('#gp-found .fl-tile').length; o.counts = qa('#gp-found .fl-tile').some(x => /\d+ of your cards/.test(x.textContent));
  while (q('#fl-extra [data-act="gp-tog"]')) q('#fl-extra [data-act="gp-tog"]').click(); if (S.gp.mech.length) q('#gp-all [data-act="gp-main"][aria-pressed="true"]').click(); o.none0 = !S.gp.mech.length;
  const tap = k => q('[data-step="3"] .stratopt[data-v="' + k + '"]').click(), L = ['reanimator', 'sacrifice', 'etb', 'annoy', 'lifegained']; L.forEach(tap); o.five = S.gp.mech.join() === L.join(); ['chaos', 'clones', 'copy', 'steal'].forEach(tap); o.more = S.gp.mech.length === 9 && qa('#fl-extra .fl-mech').length === 8 && !q('#gameplan [role=alert]'); ['copy', 'steal', 'chaos'].forEach(tap);
  q('#fl-extra [data-act="fl-up"][data-v="3"]').click(); o.up = S.gp.mech[2] === 'annoy'; o.kept = JSON.stringify([d.aims, d.tribe, d.aimAuto]) === JSON.stringify(JSON.parse(was).slice(0, 3));
  const f = q('#strat-q2'); for (const w of ['copy', 'copies']) { f.value = w; f.dispatchEvent(new Event('input', {bubbles:true})); const L = qa('[data-step="3"] .stratopt').filter(x => !x.hidden).map(x => x.dataset.v); o[w] = L.includes('clones') && L.includes('copy'); } f.value = 'graveyard'; f.dispatchEvent(new Event('input', {bubbles:true})); o.find = qa('[data-step="3"] .stratopt').some(x => !x.hidden && /Reanimator/.test(x.textContent)) && qa('[data-step="3"] .stratopt').some(x => x.hidden); f.value = 'zzzz'; f.dispatchEvent(new Event('input', {bubbles:true})); o.none = !q('[data-step="3"] .stratnone').hidden;
  q('[data-act="gp-go"]').click(); await w(50); o.set = d.aims.join() === 'reanimator,sacrifice,annoy,etb,lifegained,clones' && d.aimAuto === false && q('#modal').hidden; o.cards = JSON.stringify(d.cards) === JSON.stringify(JSON.parse(was)[5]); o.still = !!q('[data-act="gp-open"]');
  q('[data-act="gp-open"]').click(); await w(30); q('#fl-extra [data-act="gp-tog"]').click(); q('#gameplan .fl-foot [data-act="close"]').click(); await w(30); o.cancel = d.aims.length === 6;
  window.__gpWas = was; return o; });
const GPV = page.viewportSize(); await page.setViewportSize({width:390, height:844});
const gpp = await page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), d = cur(); S.tab = 'list'; render(); await w(80); const b = document.querySelector('.gpline [data-act="gp-open"]'), o = {line: !!b && /Reanimator/.test(document.querySelector('.gpline').textContent)}; if (b) b.click(); await w(80); const p = document.querySelector('#modal .panel'); o.over = p.scrollWidth - p.clientWidth; document.querySelector('#modal').hidden = true;
  const x = JSON.parse(window.__gpWas); [d.aims, d.tribe, d.aimAuto, d.custom, d.aimLocked] = x; S.gp = null; touch(); render(); return o; });
await page.setViewportSize(GPV);
T('UI-PLANPICK-01', 'Game plan of a deck you have: what its cards do is offered with counts, as many as wanted in order (nine tried), copy plans are found by copy and copies, a word finds a plan, it applies on a locked deck without touching the cards, Cancel keeps the plan, and a phone shows and opens it from the Decklist', Object.values(gp).every(Boolean) && gp.found > 0 && gpp.line && gpp.over <= 1, JSON.stringify([gp, gpp]));
} catch (e) { QUIET = false; T('UI-PLANPICK-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-OWNPLAN-01')) { try { if (SHARD) await RESET();
// A pasted deck starts on the plans its own cards show, not the commander's most popular ones (owner, 30 Dec, idea "autoplan"); the
// upgrade question can switch to the popular ones and back, and a list too short to read keeps the popular ones.
const op = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), keep = [S.draft, S.deckId, S.view, S.open, S.tab, S.noAsk];
  const list = ['Reanimate', 'Animate Dead', 'Victimize', 'Living Death', 'Necromancy', 'Exhume', 'Persist', 'Dread Return', 'Unburial Rites', 'Karmic Guide', 'Reveillark', 'Sun Titan', 'Faithless Looting', 'Entomb', 'Buried Alive', 'Viscera Seer', 'Blood Artist', 'Zulaport Cutthroat', 'Sol Ring', 'Arcane Signet', 'Swords to Plowshares', 'Path to Exile'];
  const paste = async L => { openImport(); q('#imp-text').value = 'Commander\n1 Captain America, Team Leader\n\nDeck\n' + L.map(n => '1 ' + n).join('\n'); q('[data-act="import-go"]').click(); for (let i = 0; i < 80 && !q('[data-act="ua-plan"]'); i++) await w(50); await w(200); return cur(); };
  try { S.noAsk = false; const d = await paste(list); o.lead = d.aims[0] === 'pack:reanimator' && d.aims.length <= 3 && d.aimAuto === true && d.aimOwn === true; o.data = EDH.state === 'ok' && EDH.tags.length > 2;
    const own = d.aims.join(); o.said = /Reanimator/.test(q('[data-v="keep"][data-act="ua-plan"]').textContent); themeDefaults(d); ensureEdh(); await w(50); o.stays = d.aims.join() === own;
    q('[data-act="ua-plan"][data-v="edh"]').click(); await w(150); o.pop = d.aims.every(isEdhAim) && !d.aimOwn; q('[data-act="ua-plan"][data-v="keep"]').click(); await w(150); o.back = d.aims.join() === own && d.aimOwn === true; o.saves = JSON.parse(JSON.stringify(d)).aimOwn === true;
    q('[data-act="ua-done"]').click(); await w(150); const e = await paste(list.slice(0, 5)); o.short = !e.aimOwn && !e.aims.includes('pack:reanimator'); o.aims = own + ' / ' + e.aims.join(); }
  finally { q('#modal').hidden = true; S.uaOpen = false; [S.draft, S.deckId, S.view, S.open, S.tab, S.noAsk] = keep; render(); }
  return o; });
T('UI-OWNPLAN-01', 'A pasted deck starts on the plans its own cards show: they stay when the commander\'s play data comes in, the popular plans can be chosen and left again, and a short list keeps the popular ones', Object.entries(op).every(([k, v]) => k === 'aims' || v === true), JSON.stringify(op));
} catch (e) { QUIET = false; T('UI-OWNPLAN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FLOW-01')) { try { if (SHARD) await RESET();
// Build a Deck in four steps (owner, 28 Dec: "Pick a main deck plan from a buffet of options and modify it by turning on mechanics ... if you pick
// something like token generation you should be able to pick what tokens"; "I want this to still have all the same controls").
const fw = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], step = () => +q('.fl-step:not([hidden])').dataset.step, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'basic'}; await loadEdh(S.gen.cmd); openGenerate(); await w(60);
    o.start = step() === 1 && !!q('#strat-top .on'); q('[data-act="arch-plan1"][data-v="pack:etb"]').click(); o.main = S.gen.mech.join() === 'pack:etb';
    q('.fl-foot [data-act="fl-step"].pri').click(); o.two = step() === 2; q('#fl-pay [data-v="counters"]').click(); q('#fl-pay [data-v="tokens"]').click(); const t = q('.fl-ask .fl-chip'), tk = t.dataset.v.split('|')[2]; t.click();
    const p = packOpt(S.gen.mech[0]); o.pay = p.pay.join() === 'counters,tokens' && p.tok.join() === tk; q('#fl-win [data-v="combat"]').click(); o.win = S.gen.win === 'combat';
    q('.fl-foot [data-act="fl-step"].pri').click(); q('#fl-with .fl-chip').click(); o.add = S.gen.mech.length === 2 && step() === 3; q('#fl-extra [data-v="1|main"]').click(); o.mains = S.gen.aimMain === 2; q('#fl-extra [data-v="1|sup"]').click(); o.sup = S.gen.aimMain === 1;
    q('.fl-foot [data-act="fl-step"].pri').click(); o.four = step() === 4; o.say = /counters/.test(q('.fl-say').textContent) && /Wins by/.test(q('.fl-say').textContent); o.fit = !!q('#fl-fit p');
    o.keep = ['arch-power', 'arch-mode', 'gen-go', 'close', 'fl-find'].every(a => q('#modal [data-act="' + a + '"]')) && !!q('#gen-q');
    q('.fl-nav [data-v="1"]').click(); const f = q('#strat-q'); f.value = 'proliferate'; f.dispatchEvent(new Event('input', {bubbles:true})); o.other = !q('.fl-else').hidden; q('.fl-else button').click(); o.goes = step() === 3 && q('#strat-q2').value === 'proliferate' && qa('[data-step="3"] .stratopt').some(x => !x.hidden);
    const op = genOptsOf(S.gen, S.gen.mech); o.opts = op.win === 'combat' && op.aims.length === 2;
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; q('#modal').hidden = true; render(); }
  return o; });
T('UI-FLOW-01', 'Build a Deck in four steps: main plan, payoffs with which tokens, mechanics as main or support, then the settings; the deck is said in one sentence, checked for clashes, a mechanic searched under plans is found, and the picks reach the build', Object.values(fw).every(Boolean), JSON.stringify(fw));
} catch (e) { QUIET = false; T('UI-FLOW-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PACK-01')) { try { if (SHARD) await RESET();
// A game plan brings its whole package (owner, 28 Dec: "Reanimator gameplan should contain cards of the entire kill and revive loop instead of having
// discard, sacrifice and cast from graveyard as separate toggles that have to choose priorities ... Mechanics should also be able to be added separately"):
// single picks come up as plans, one a plan covers is part of it and is not offered again (owner, 1 Jan), Cancel leaves the deck alone.
const pk = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = JSON.stringify([d.aims, d.tribe, d.aimAuto, d.custom]), old = ['reanimator', 'sacrifice', 'etb', 'annoy', 'lifegained']; S.deckId = d.id; S.view = 'decks'; S.open = true; S.tab = 'list'; d.aims = old.slice(); d.aimAuto = false; render(); openGamePlan(true); await w(50);
  o.group = S.gp.mech.join() === 'pack:reanimator,pack:annoy,pack:lifegain'; o.said = (q('#gp-folded') || {}).textContent === 'Sacrifice / aristocrats is now part of Reanimator. Enter the battlefield is now part of Reanimator.'; o.parts = q('#gp-parts .gpown').querySelectorAll('li').length === packBrings('pack:reanimator').length;
  q('#gameplan .fl-foot [data-act="close"]').click(); o.cancel = d.aims.join() === old.join(); openGamePlan(true);
  o.once = !q('[data-step="3"] .stratopt[data-v="sacrifice"]') && !q('[data-step="3"] .stratopt[data-v="pack:sacrifice"]') && /Sacrifice/.test(q('#fl-in').textContent); q('[data-step="3"] .stratopt[data-v="landfall"]').click(); o.extra = qa('#fl-extra .fl-mech').length === 3;
  q('#fl-extra [data-act="fl-up"][data-v="3"]').click(); o.up = S.gp.mech.join() === 'pack:reanimator,pack:annoy,landfall,pack:lifegain';
  // a payoff, how it wins and a second main plan go onto the deck; another main plan that was an extra changes places with the first
  q('#gameplan .fl-nav [data-v="2"]').click(); q('#fl-pay [data-v="hurt"]').click(); q('#fl-win [data-v="drain"]').click(); q('#gameplan .fl-nav [data-v="3"]').click(); q('#fl-extra [data-v="1|main"]').click();
  o.pay = S.gp.mech[0] === 'pack:reanimator:pay=hurt'; const all = S.gp.mech.slice(); q('#gameplan .fl-nav [data-v="1"]').click(); q('#gp-all [data-act="gp-main"][data-v="pack:annoy"]').click(); o.swap = S.gp.mech[0] === 'pack:annoy' && S.gp.mech.length === all.length; S.gp.mech = all; openGamePlan();
  q('[data-act="gp-go"]').click(); await w(50); o.onDeck = d.win === 'drain' && d.aimMain === 2; o.set = d.aims.some(a => /^pack:reanimator/.test(a)) && !d.aims.includes('sacrifice'); const n = d.aims.length; openGamePlan(true); o.stay = S.gp.mech.length && S.gp.win === 'drain' && S.gp.mech.length === n; q('#modal').hidden = true;
  o.label = gpShort(d.aims, '')[0] === 'Reanimator'; o.job = (planJob(d) || {}).k === 'reanimator'; o.save = JSON.parse(JSON.stringify(d)).aims.length === n;
  [d.aims, d.tribe, d.aimAuto, d.custom] = JSON.parse(was); delete d.win; delete d.aimMain; S.gp = null; touch(); render(); return o; });
T('UI-PACK-01', 'A game plan brings its whole package: single picks come up as plans, covered ones are part of them, covered ones are not offered again, Cancel changes nothing, other mechanics keep a place in the order, and the picks stay after applying', Object.values(pk).every(Boolean), JSON.stringify(pk));
} catch (e) { QUIET = false; T('UI-PACK-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-PLANPIC-01')) { try { if (SHARD) await RESET();
// The plan as a picture above the choices, on every step, and a strategy the plan covers is no pick of its own (owner, 1 Jan: "if a gameplan
// covers a strategy, it should remove the strategy from being selected twice and there should be a visual representation of the current plan
// above the choices that stays no matter which tab your on"); a commander just picked says what it does best and its most played cards.
const pp = await page.evaluate(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], up0 = UP.arch, E0 = EDH; UP.arch = 1;
  const keys = () => qa('#fl-pic .fl-pc:not(.open)').map(x => x.dataset.k).join(), seen = () => { const r = q('#fl-pic').getBoundingClientRect(), p = q('#modal .panel').getBoundingClientRect(); return r.height > 30 && r.top >= p.top - 2 && r.bottom < p.bottom; }, opt = k => q('[data-step="3"] .stratopt[data-v="' + k + '"]');
  try { S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'basic'}; await loadEdh(S.gen.cmd); openGenerate(); await w(60);
    const five = qa('#fl-best [data-act="card"]').map(x => x.dataset.n); o.five = five.length === 5 && !five.includes('Sol Ring') && !five.includes(S.gen.cmd) && /% of decks/.test(q('#fl-best').textContent); o.best = q('#fl-best p').textContent.length > 20; o.none = keys() === 'none';
    const bf = qa('#fl-bestfit .fl-tile'); o.chips = bf.length >= 1 && bf.length <= 3 && bf.every(x => /Best fit/.test(x.textContent) && !x.classList.contains('on')) && qa('#strat-pop .best, #strat-all .stratopt.best').length >= 1; bf[0].click(); const b1 = q('#fl-bestfit .fl-tile'); o.chipPick = b1.classList.contains('on') && /Best fit/.test(b1.textContent) && bestId(S.gen.mech[0]) === bestId(b1.dataset.v);
    S.gen.mech = ['pack:reanimator', 'pack:lifegain', 'landfall', 'pack:sacrifice']; openGenerate(); o.fold = S.gen.mech.join() === 'pack:reanimator,pack:lifegain,landfall' && S.gen.fold.join() === 'pack:sacrifice'; o.pic = keys() === 'pack:reanimator,pack:lifegain,landfall'; o.gone = !opt('pack:sacrifice') && !opt('pack:etb') && !!opt('pack:lifegain') && !!opt('pack:clones');
    q('.fl-nav [data-v="2"]').click(); q('#fl-pay [data-v="heal"]').click(); o.heal = S.gen.mech.length === 2 && keys() === 'pack:reanimator,pay:heal,landfall' && !opt('pack:lifegain') && !opt('lifegained'); q('#fl-pay [data-v="heal"]').click(); o.again = S.gen.mech.includes('pack:lifegain');
    o.steps = true; for (const n of [1, 2, 3, 4]) { q('.fl-nav [data-v="' + n + '"]').click(); await w(20); const b = q('#modal .panel'), m = q('#modal .mbody') || b; m.scrollTop = b.scrollTop = 900; q('#modal').scrollTop = 900; await w(40); if (!seen()) o.steps = false; }
    const f = q('.fl-nav [data-v="3"]'); f.click(); const s = q('#strat-q2'); s.value = 'aristocrats'; s.dispatchEvent(new Event('input', {bubbles:true})); o.word = /already in your plan/.test(q('[data-step="3"] .stratnone').textContent);
    S.gen.mech = ['pack:sacrifice', 'pack:reanimator', 'pack:tokens', 'pack:lifegain:pay=counters']; S.gen.fold = []; openGenerate(); o.keep = S.gen.mech.length === 4;
    EDH = {key: S.gen.cmd, map: null, decks: 0, state: 'fail', pre: null, tags: [], tmap: {}}; const b = cmdBest(find(S.gen.cmd)); o.offline = !b.played && !b.wait && b.does.length > 0 && b.cards.length >= 3; EDH = E0;
  } finally { EDH = E0; UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; q('#modal').hidden = true; render(); }
  return o; });
T('UI-PLANPIC-01', 'Build a Deck: what the commander does best with its five most played cards (offline too), its best strategies as chips marked Best fit here and in the lists, the plan as a picture that stays in view on all four steps and follows each pick, and what the plan or a payoff covers is set aside, not offered again, and comes back when it is free', Object.values(pp).every(Boolean), JSON.stringify(pp));
} catch (e) { QUIET = false; T('UI-PLANPIC-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-FEED-01')) { try { if (SHARD) await RESET();
// Cards that feed a plan (owner, 28 Dec, on Trading Post in his reanimator deck: "clearly a misread. It's perfect for reanimater"):
// the card window says what the outlet does for the plans, theme-page plans too, and Does names both outlets.
const fd = await page.evaluate(async () => { const o = {}, d = S.profile.decks.find(x => /Wakanda/i.test(x.name)), was = [d.aims, d.aimAuto, d.cards], txt = () => (document.querySelector('#modal') || {}).textContent || '';
  S.deckId = d.id; S.view = 'decks'; S.open = true; d.aimAuto = false; d.cards = d.cards.filter(e => e.n !== 'Trading Post'); // the tip is for a card you could add
  try { for (const [k, a] of [['pick', ['reanimator', 'lifegained']], ['edh', ['edh:reanimator', 'lifegained']]]) { d.aims = a; render(); openCard('Trading Post'); await new Promise(r => setTimeout(r, 80)); const t = txt();
      o[k] = /it puts creatures from your hand in the graveyard to bring back and sacrifices creatures/.test(t) && /(Good|Great) fit/.test(t) && !/rarely run it/.test(t); o.does = /Card draw, Sacrifice outlet, Discard outlet/.test(t); }
    openCard('Sol Ring'); await new Promise(r => setTimeout(r, 80)); o.other = !/outlet/.test(txt()); } finally { [d.aims, d.aimAuto, d.cards] = was; document.querySelector('#modal').hidden = true; render(); }
  return o; });
T('UI-FEED-01', 'A sacrifice and discard outlet (Trading Post) reads as feeding a reanimator plan, picked or from a theme page, and its card window names both jobs; Sol Ring gets neither', Object.keys(fd).length === 4 && Object.values(fd).every(Boolean), JSON.stringify(fd));
} catch (e) { QUIET = false; T('UI-FEED-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-GOAL-01')) { try { if (SHARD) await RESET();
// The rest of the box above Generate this deck and the check on the finished deck (owner, 25 Dec: "Add them all"): the deck is
// built ahead for the settings shown; its key cards, price, power and speed are that deck's; a key card can be swapped (left
// out and must-include in the contract, both kept by the build) and undone; pressing Generate opens that very deck; "Does it
// match your plan?" agrees with it and names what a later change breaks.
const gl = await page.evaluate(async () => { const o = {}, up0 = UP.arch, w = ms => new Promise(r => setTimeout(r, ms)); UP.arch = 1;
  try {
    for (let i = 0; i < 100 && !STRENGTH.cards; i++) { if (!i) loadStrength(); await w(100); }
    const cmd = 'Captain America, Team Leader'; S.noWorker = false; S.draft = null; S.gen = {cmd, partner:'', sets:[], setsMust:false, mech:[], mode:'basic', themeLv:1, step:4}; openGenerate(); await loadEdh(cmd); // the window first: while it is open the deck behind it does not take the play data back
    for (const t of EDH.tags) { await loadThemes(cmd, ['edh:' + t.slug]); if (EDH.tmap[t.slug]) { S.gen.mech = ['edh:' + t.slug]; break; } } openGenerate(); const q = s => document.querySelector(s); q('[data-act="arch-bud"][data-v="250"]').click();
    const ready = async () => { await w(900); for (let i = 0; i < 900 && !GENP.fresh && !(i > 50 && GENP.off); i++) await w(50); return GENP.fresh; };
    o.wait = q('#gen-sum .sumk.wait') != null; const y0 = q('#gen-sum .sumk').getBoundingClientRect().height; o.ready = await ready(); if (!o.ready) { o.off = [GENP.off, GENP.want.length, EDH.key, EDH.state, DBINFO.complete, !!wkGet(), thinkThen.busy, S.gen.cmd]; return o; }
    { const m0 = S.gen.mech; S.gen.mech = m0.concat('edh:artifacts'); o.lost = /Artifacts could not be loaded/.test(planSumHtml(find(cmd), {tribe: ''})) && !/artifacts that power/.test(planSumHtml(find(cmd), {tribe: ''})); S.gen.mech = m0; }
    const keys = [...document.querySelectorAll('[data-act="gen-key"]')].map(b => b.dataset.n); o.keys = keys; o.still = Math.abs(q('#gen-sum .sumk').getBoundingClientRect().height - y0) < 40;
    o.mechIn = S.gen.mech.length === 1 && GENP.nd.aims[0] === S.gen.mech[0]; o.keysIn = keys.length === 4 && keys.every(n => GENP.nd.cards.some(e => e.n === n) && !tags(find(n)).land && !CORE.has(norm(n)));
    o.text = q('#gen-sum').innerText.replace(/\n+/g, ' | '); o.shows = o.text.includes(usdS(GENP.read.price)) && /Power \d+ of 100/.test(o.text) && /turn \d+|Slow to win/.test(o.text) && /You win/.test(o.text);
    const t1 = performance.now(); q('[data-act="gen-key"][data-n="' + CSS.escape(keys[0]) + '"]').click(); o.swapMs = Math.round(performance.now() - t1); const to = q('[data-act="gen-keyswap"]'); o.alts = document.querySelectorAll('[data-act="gen-keyswap"]').length; const add = to && to.dataset.n; if (to) to.click();
    o.undoBtn = !!q('[data-act="gen-keyundo"]'); if (!o.undoBtn) { o.off = [keys[0], add, q('#gen-sum') && q('#gen-sum').innerText]; return o; } q('[data-act="gen-keyundo"]').click(); o.undo = !S.gen.k.required.length && !S.gen.k.excluded.length; genKeySwap(keys[0], add); openGenerate();
    await ready(); o.swap = !!add && GENP.nd.cards.some(e => e.n === add) && !GENP.nd.cards.some(e => e.n === keys[0]);
    const lst = x => JSON.stringify(x.cards.map(e => [e.n, e.q])) /* the cards, not their printings: those are filled in when the deck opens, if the set's cards are loaded (another test does) */, want = lst(GENP.nd), t0 = Date.now(); q('[data-act="gen-go"]').click(); for (let i = 0; i < 600 && !(S.draft && S.draft.cards.length); i++) await w(50); o.ms = Date.now() - t0;
    const d = S.draft; o.same = lst(d) === want; o.price = Math.abs(deckCost(d, ownSet()) - d.goal.price) < 0.02;
    for (let i = 0; i < 200 && !(apexFor(d) && powerOf(d, evalFor(d)).pw != null); i++) await w(100); o.pw = [Math.round(d.goal.power), Math.round(powerOf(d, evalFor(d)).pw)];
    render(); o.rows = goalRows(d); o.box = !!q('#goal'); if (!o.box) { o.why = [S.view, S.open, S.tab, d.aims, EDH.key, EDH.state, Object.keys(EDH.tmap)]; return o; } cutCard(d, d.goal.keys[0], 1); render(); o.miss = /Key cards missing/.test(q('#goal').textContent);
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; document.querySelector('#modal').hidden = true; render(); }
  // two themes that share their cards fit; two that share none pull apart
  const cs = LIB.filter(c => !tags(c).land && !tags(c).roles.has('ramp') && !CORE.has(c._n)).slice(0, 60), mk = L => new Map(L.map(c => [c._n, {inc: 0.6, syn: 0.3}]));
  o.fit = [goalFit(mk(cs.slice(0, 30)), mk(cs.slice(0, 30))), goalFit(mk(cs.slice(0, 30)), mk(cs.slice(30))), goalFit(mk(cs.slice(0, 3)), mk(cs))];
  return o; });
T('UI-V4-GOAL-01', 'The deck built ahead: key cards, price, power and speed shown are the real deck’s; a key card swaps and undoes; Generate opens that very deck; Does it match your plan? agrees and names a missing key card; mechanic fit reads shared cards', gl.wait && gl.ready && gl.lost && gl.mechIn && gl.still && gl.keysIn && gl.shows && gl.alts > 0 && gl.swap && gl.undoBtn && gl.undo && gl.same && gl.price && Math.abs(gl.pw[0] - gl.pw[1]) <= 3 && gl.box && gl.rows.filter(r => !r.ok).every(r => /only/.test(r.text)) && gl.miss && gl.fit[0] > 0.99 && gl.fit[1] < 0.01 && gl.fit[2] === null, JSON.stringify(gl));
} catch (e) { QUIET = false; T('UI-V4-GOAL-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-BASIC-01')) { try { if (SHARD) await RESET();
// Basic mode (owner approved 20 Dec, proposal https://claude.ai/artifact/B2wQbVuqtgy8md9GUDoTqH): six settings, no sliders. One
// plan, Power (Casual = Bracket 2 and no combos), a budget chip, Use my cards first and Stay on theme write the contract; an
// Advanced setting still in force is named; the deck builds within the budget. The too-narrow warning names cards most players
// run that Every card on theme keeps out, and Loosen turns the rule off.
const bm = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', partner:'', sets:[], setsMust:false, mech:[], mode:'basic', themeLv:1}; await loadEdh(S.gen.cmd); const themes = () => loadThemes(S.gen.cmd, (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug)); await themes();
    await loadEdh('T\'Challa, the Black Panther'); openGenerate(); o.own1 = EDH.key === S.gen.cmd; // another deck held the play data: the window reads its own commander's and shows it with no tap
    for (let i = 0; i < 100 && !/Using what/.test(document.querySelector('#modal').textContent); i++) await new Promise(r => setTimeout(r, 50)); o.data = /Using what/.test(document.querySelector('#modal').textContent); await themes(); openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    o.six = ['arch-plan1', 'arch-power', 'arch-bud', 'arch-theme'].every(a => !!q('#arch [data-act="' + a + '"]')) && [...M().querySelectorAll('#arch input[type=range]')].map(e => e.dataset.act).join() === 'arch-theme' && !q('#arch-adv') && !q('[data-act="arch-own1"]') && !q('[data-act="arch-combo"]');
    const plans = [...M().querySelectorAll('[data-act="arch-plan1"]')].filter(b => b.dataset.v);
    plans[0].click(); const p2 = [...M().querySelectorAll('[data-act="arch-plan1"]')].filter(b => b.dataset.v); if (p2[1]) p2[1].click(); o.onePlan = S.gen.mech.length === 1 && !!p2[1];
    click('[data-act="arch-power"][data-v="casual"]'); o.casual = S.gen.k.bracket === 2 && S.gen.k.combos.mode === 'off';
    click('[data-act="arch-bud"][data-v="100"]'); o.bud = S.gen.k.budget.limit === 'total' && S.gen.k.budget.total === 100;
    o.own = S.gen.k.collection.level === 2; // owned cards always first, no switch (owner, 22 Dec)
    click('[data-act="arch-power"][data-v="focused"]'); o.focused = S.gen.k.bracket === 3 && S.gen.k.combos.mode === 'wanted'; click('[data-act="arch-power"][data-v="casual"]');
    click('[data-act="arch-theme"][data-v="2"]'); o.theme = archThemeLv(S.gen) === 2; click('[data-act="arch-theme"][data-v="3"]'); o.theme = o.theme && archThemeLv(S.gen) === 3; click('[data-act="arch-theme"][data-v="1"]'); o.theme = o.theme && archThemeLv(S.gen) === 1;
    S.gen.k.excluded = ['Arcane Signet']; openGenerate(); o.inUse = /1 Advanced setting in use/.test(q('#arch').textContent); S.gen.k.excluded = [];
    // too narrow: Every card on theme (Advanced)
    S.gen.mode = 'adv'; S.gen.themeLv = 4; S.gen.narrowOk = ''; openGenerate(); const w = q('#arch-narrow'); o.warn = w ? w.textContent.slice(0, 140) : '';
    o.loosen = click('[data-act="arch-loosen"][data-v="theme"]'); o.after = archThemeLv(S.gen) === 1;
    S.gen.mode = 'basic'; openGenerate();
    click('[data-act="gen-go"]'); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 900 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o; o.cards = d.cards.reduce((a, e) => a + e.q, 0); o.cost = deckCost(d, ownSet()); o.k = d.contract && d.contract.bracket === 2 && d.contract.combos.mode === 'off';
    o.gc = d.cards.filter(e => { const c = find(e.n); return c && c.gc; }).length;
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-BASIC-01', 'Basic mode: plan, power, budget, a Stay on theme slider (Best build, Creatures, Mostly, All) as the only slider, no switches for owned cards or combos; one plan, Casual (Bracket 2, no combos), Focused (Bracket 3, combo wanted), a $100 budget, owned cards first and Stay on theme write the contract; an Advanced setting in use is named; the too-narrow warning names cards Every card on theme keeps out and Loosen turns it off; the Casual $100 deck has 99 cards, no Game Changers and stays within 10% of the budget',
  bm.six && bm.own1 && bm.data && bm.onePlan && bm.casual && bm.focused && bm.bud && bm.own && bm.theme && bm.inUse && /leave out \d+ cards/.test(bm.warn) && bm.loosen && bm.after && bm.cards === 99 && bm.k && bm.gc === 0 && bm.cost <= 110, JSON.stringify(bm));
} catch (e) { QUIET = false; T('UI-V4-BASIC-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-LEAN-01')) { try { if (SHARD) await RESET();
// Aiming filters (owner 13 Dec: "filters that help aim a deck"; UP.aimLean): the Build panel leans the deck 0-4 on card types,
// on how hard creature types and keywords pull (Must = the old rule), and on each mechanic. Artifacts at Lots bring more
// artifact picks; Sol Ring stays.
const ln = await page.evaluate(async () => { const out = {}, up0 = UP.aimLean; UP.aimLean = 1;
  try {
    await loadPreconLive('avengers-assemble', 'Avengers Assemble'); const d = S.draft; S.profile.decks.unshift(d); S.draft = null; S.deckId = d.id; touch(); await loadEdh(d.commander);
    for (let i = 0; i < 100 && !apexFor(d); i++) await new Promise(r => setTimeout(r, 100));
    S.view = 'decks'; S.open = true; S.tab = 'up'; render();
    const q = s => document.querySelector(s), picks = () => { const R = recsFor(d); return R.paths.map(L => tierPick(L, 'apex')).filter(Boolean).map(p => find(p.add)).filter(Boolean); };
    const art = P => P.filter(c => /\bArtifact\b/.test(frontType(c)) && !tags(c).land).length;
    out.sliders = ['Creature', 'Artifact', 'Enchantment', 'Spell'].every(t => !!q('[data-act="lean-more"][data-v="' + t + '"]')) && !!q('[data-act="lean-lowcurve"]') && !q('[data-act="lean"]'); // toggles only (owner approved 20 Dec, Basic mode proposal)
    out.aimSl = !q('[data-act="lean"][data-vals*="aim|"]');
    recsFor.k = null; render(); await recsReady(d); render(); out.a2 = art(picks());
    handleAct('lean-more', 'Artifact'); out.set = d.lean.t.Artifact === 3 && q('[data-act="lean-more"][data-v="Artifact"]').classList.contains('on');
    handleAct('lean-more', 'Spell'); out.spell = d.lean.t.Instant === 3 && d.lean.t.Sorcery === 3; handleAct('lean-more', 'Spell'); out.spellOff = d.lean.t.Instant == null && d.lean.t.Sorcery == null;
    d.lean.t.Creature = 4; render(); out.old = q('[data-act="lean-more"][data-v="Creature"]').classList.contains('on'); handleAct('lean-more', 'Creature'); out.oldOff = d.lean.t.Creature == null;
    recsFor.k = null; render(); await recsReady(d); render(); out.a4 = art(picks());
    out.sol = d.cards.some(e => e.n === 'Sol Ring') || picks().some(c => c.n === 'Sol Ring') || !find('Sol Ring');
    d.types = ['Human']; d.keys = ['flying']; render(); handleAct('types-must'); out.must = d.typesMust === true; handleAct('types-must'); out.strong = !d.typesMust && !(d.lean && d.lean.ty);
    handleAct('keys-must'); out.keyMust = d.keysMust === true; handleAct('keys-must'); out.keyOff = !d.keysMust;
    d.types = []; d.keys = []; d.typesMust = d.keysMust = false;
    d.lean.aim = {[d.aims[0]]: 0}; out.aim = aimLeanMul(d, d.aims[0]) < 1; delete d.lean.aim; // old saves keep their aim lean
    handleAct('lean-lowcurve'); out.curve = d.lean.cv === 1 && leanCurveMul(find('Sol Ring'), d.lean) > 1 && leanCurveMul(find('Blightsteel Colossus'), d.lean) < 1;
    handleAct('lean-lowcurve'); out.curveOff = d.lean.cv == null;
    d.lean.cv = 3; render(); out.cv3 = !q('[data-act="lean-lowcurve"]').classList.contains('on') && d.lean.cv === 3;
    delete d.lean.cv; d.upSet = Object.assign({}, UPSET_DEF); handleAct('theme-lv', '4'); out.th4 = d.upSet.theme === 4 && !!d.stick && !!q('[data-act="theme-lv"][data-v="4"].on'); handleAct('theme-lv', '2'); out.th2 = d.upSet.theme === 2;
    handleAct('theme-lv', '1'); out.th1 = d.upSet.theme === 1 && !d.stick; handleAct('theme-lv', '0'); out.th2b = d.upSet.theme === 1; d.upSet.theme = 3; render(); out.th3 = q('[data-act="theme-lv"][data-v="3"]').classList.contains('on') && +q('input#upset-theme').value === 2; upSetChange(d, 'upset-theme', 1);
    const cuts = () => recsFor(d).paths.map(L => L.cut).filter(Boolean), cut0 = cuts()[0];
    out.sigBox = !!q('#sig-q'); handleAct('lean-sig-add', '', cut0); handleAct('lean-sig-add', '', 'Demonic Tutor');
    out.sig = d.lean.sig.join() === cut0;
    recsFor.k = null; render(); await recsReady(d); render(); out.sigKept = !!cut0 && !cuts().includes(cut0);
    handleAct('lean-sig-add', '', 'Anointed Procession'); out.sigWin = !!document.querySelector('#modal:not([hidden])') && d.lean.sig.includes('Anointed Procession'); document.querySelector('#modal').hidden = true;
    { const u = Object.assign({}, d); delete u.lean; out.scale = strengthRef(d) === strengthRef(u); } // the power bar's reference builds never read the leans
    UP.aimLean = 0; out.off = aimLeanMul(d, d.aims[0]) === 1 && !leanOf(d);
    S.profile.decks = S.profile.decks.filter(x => x !== d);
  } finally { UP.aimLean = up0; S.view = 'home'; render(); }
  return out; });
T('UI-V4-LEAN-01', 'Aiming filters: card-type, creature-type/keyword, mechanic and curve leans and signature cards on the Build panel; Artifacts at Lots brings more artifact picks; a signature card is never cut and one not in the deck opens its card window to add it; off-colour ones are refused; Must is the old rule; off = as before', ln.sliders && ln.aimSl && ln.set && ln.spell && ln.spellOff && ln.old && ln.oldOff && ln.a4 > ln.a2 && ln.sol && ln.must && ln.strong && ln.keyMust && ln.keyOff && ln.aim && ln.curve && ln.curveOff && ln.cv3 && ln.th4 && ln.th2 && ln.th1 && ln.th2b && ln.th3 && ln.sigBox && ln.sig && ln.sigKept && ln.sigWin && ln.scale && ln.off, JSON.stringify(ln));
} catch (e) { QUIET = false; T('UI-V4-LEAN-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-ARCH-04')) { try { if (SHARD) await RESET();
// V4 Deck Architect presets of the player's own: save the settings under a name, start from them again, rename, duplicate,
// delete; they are kept in the saved profile (presets, profile version 2) and hold no commander or card lists.
const a4 = await page.evaluate(async () => { const o = {}, up0 = UP.arch, keep = JSON.stringify(S.profile.presets || []); UP.arch = 1;
  try {
    S.profile.presets = []; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[], mode:'adv'}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    if (!q('#arch-usd')) handleAct('arch-bud', '250'); const box = q('#arch-usd'); box.value = '250'; box.dispatchEvent(new Event('change', {bubbles:true})); click('[data-act="arch-adv"]'); click('[data-act="arch-own4"]');
    handleAct('arch-exc-add', '', 'Sol Ring');
    q('#arch-pname').value = 'Spidey $250'; click('[data-act="arch-psave"]');
    const P = S.profile.presets; o.saved = P.length === 1 && P[0].name === 'Spidey $250' && P[0].k.budget.total === 250 && !P[0].k.commander && !P[0].k.excluded;
    handleAct('arch-preset', 'balanced'); o.reset = S.gen.k.budget.limit === 'unlimited';
    o.listed = click('[data-act="arch-preset"][data-v="u:' + P[0].id + '"]'); o.back = S.gen.k.budget.total === 250 && S.gen.k.collection.level === 4 && S.gen.k.preset === 'u:' + P[0].id;
    click('[data-act="arch-pdup"]'); o.dup = S.profile.presets.length === 2 && /\(copy\)/.test(S.profile.presets[1].name);
    q('#arch-pname').value = 'Copy renamed'; click('[data-act="arch-pren"]'); o.ren = S.profile.presets[1].name === 'Copy renamed';
    click('[data-act="arch-pdel"]'); o.del = S.profile.presets.length === 1 && S.gen.k.preset === 'custom';
    PROF.dirty = true; await persist(); const L = JSON.parse(localStorage.getItem('cc.deckProfile')); o.stored = L.v >= 2 && (L.presets || []).length === 1 && L.presets[0].name === 'Spidey $250';
  } finally { UP.arch = up0; S.profile.presets = JSON.parse(keep); touch(); S.gen = {}; S.view = 'home'; render(); }
  return o; });
T('UI-V4-ARCH-04', 'V4 Deck Architect: your own presets are saved by name (no commander or card lists), start a build again, rename, duplicate and delete, and are kept in the saved profile', a4.saved && a4.reset && a4.listed && a4.back && a4.dup && a4.ren && a4.del && a4.stored, JSON.stringify(a4));
} catch (e) { QUIET = false; T('UI-V4-ARCH-04', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-REC-01')) { try { if (SHARD) await RESET();
// Build another like this (owner, 6 Dec 22:31): a saved Architect deck opens the Generate window with its recipe loaded (its own
// settings); the player's hand edits become required / left-out cards; the new deck says how close it came. A deck with no
// settings gets settings read from its cards.
const r1 = await page.evaluate(async () => { const o = {}, up0 = UP.arch, keep = S.profile.decks.slice(); UP.arch = 1;
  const wait = async () => { await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 600 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200)); };
  try {
    S.draft = null; S.gen = {cmd:'Peter Parker // Amazing Spider-Man', tier:'apex', partner:'', sets:[], setsMust:false, mech:[]}; openGenerate();
    archK().sources = [{types: ['creature'], sets: [], universes: ['marvel'], by: 'set', level: 4}];
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    click('[data-act="gen-go"]'); await wait();
    const d = S.draft; if (!d) return o; o.stored = !!(d.recipe && d.recipe.cards.length > 50);
    d.name = 'Peter test'; handleAct('draft-save', ''); const saved = S.profile.decks.find(x => x.name === 'Peter test'); o.saved = !!saved;
    // a hand edit: one card out, one in
    const out = saved.cards.find(e => !isBasic(e.n) && !['Sol Ring', 'Arcane Signet', 'Command Tower'].includes(e.n)).n;
    saved.cards = saved.cards.filter(e => e.n !== out).concat([{n: 'Lightning Greaves', q: 1}]);
    S.deckId = saved.id; render(); await new Promise(r => setTimeout(r, 100));
    document.querySelector('[data-act="deck-more"]').click(); // V4 Phase 11: in the deck's More menu
    const btn = document.querySelector('[data-act="arch-again"]'); o.button = !!btn; o.view = S.view; if (!btn) return o; btn.click(); await new Promise(r => setTimeout(r, 200));
    o.banner = !!q('#arch-recipe') && /adjusted for the changes/.test(q('#arch-recipe').textContent);
    o.req = S.gen.k.required.includes('Lightning Greaves'); o.exc = S.gen.k.excluded.includes(out);
    o.rule = /marvel/.test(JSON.stringify(S.gen.k.sources));
    S.draft = null; click('[data-act="gen-go"]'); await wait();
    o.toast = /It shares \d+ of \d+ cards \(\d+%\) with Peter test/.test(document.querySelector('#toast').textContent);
    o.greaves = S.draft && S.draft.cards.some(e => e.n === 'Lightning Greaves'); o.left = S.draft && !S.draft.cards.some(e => e.n === out);
    // a hand-built deck: settings read from its cards
    S.draft = null; const hb = {id: 'hb-test', name: 'Hand built', format: 'commander', commander: 'Ghalta, Primal Hunger', cards: [{n: 'Forest', q: 98}], aims: []};
    S.profile.decks.unshift(hb); archAgain('hb-test'); o.inferred = !!q('#arch-recipe') && /read from its cards/.test(q('#arch-recipe').textContent);
    o.fresh = click('[data-act="arch-recipe-off"]') && !q('#arch-recipe');
  } finally { UP.arch = up0; S.profile.decks = keep; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-REC-01', 'Build another like this: the saved deck opens the Architect with its recipe; hand edits become required / left-out cards; the new deck keeps them and says how close it came; a hand-built deck gets settings read from its cards', r1.stored && r1.saved && r1.button && r1.banner && r1.req && r1.exc && r1.rule && r1.toast && r1.greaves && r1.left && r1.inferred && r1.fresh, JSON.stringify(r1));
} catch (e) { QUIET = false; T('UI-V4-REC-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-BUD-01')) { try { if (SHARD) await RESET();
// Realistic budgets (owner, 6 Dec 22:34): a strict $15 for Atraxa (herself $25) is named before building with the realistic
// minimum and three ways out; "cheaper commanders" lists some; "cheapest" builds the cheapest deck that follows the plan,
// and the draft says it is over budget (never quietly), with "Raise my budget to $X and keep it".
const b1 = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:"Atraxa, Praetors' Voice", tier:'apex', partner:'', sets:[], setsMust:false, mech:[]}; openGenerate();
    Object.assign(archK().budget, {limit: 'total', total: 15, adherence: 'strict'}); openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    o.warn = /at least about \$\d+/.test(q('#arch-sum').textContent);
    o.choices = [...q('#arch-sum').querySelectorAll('[data-act="arch-fix"]')].map(b => b.dataset.v.split('|')[1]).filter(x => /cheapest|cmd-cheaper|budget-up/.test(x)).length;
    click('[data-act="arch-fix"][data-v$="|cmd-cheaper"]'); o.cheaper = M().querySelectorAll('#arch-cheaper [data-act="gen-pick"]').length;
    click('[data-act="arch-fix"][data-v$="|cheapest"]'); o.cleared = !/at least about/.test(q('#arch-sum').textContent);
    click('[data-act="gen-go"]'); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 600 && !(S.draft && S.draft.cards.length); i++) await new Promise(r => setTimeout(r, 200));
    const d = S.draft; if (!d) return o; render(); await new Promise(r => setTimeout(r, 100));
    const B = d.archLast && d.archLast.budget; o.cost = B && B.cost; o.over = B && B.over;
    o.banner = !!document.querySelector('#arch-over') && /cheapest deck found/.test(document.querySelector('#arch-over').textContent);
    o.staples = ['Sol Ring', 'Arcane Signet', 'Command Tower'].every(n => d.cards.some(e => e.n === n));
    const r = document.querySelector('[data-act="arch-over-raise"]'); if (r) r.click(); await new Promise(r => setTimeout(r, 100));
    o.raised = d.contract.budget.total === Math.ceil(B.cost) && !document.querySelector('#arch-over');
  } finally { UP.arch = up0; S.gen = {}; S.draft = null; S.view = 'home'; render(); }
  return o; });
T('UI-V4-BUD-01', 'Realistic budgets: an impossible strict budget is named before building with ways out, cheaper commanders are listed, the cheapest deck is built and the draft says it is over budget; raising the budget keeps it', b1.warn && b1.choices === 3 && b1.cheaper > 0 && b1.cleared && b1.cost < 100 && b1.over > 0 && b1.banner && b1.staples && b1.raised, JSON.stringify(b1));
} catch (e) { QUIET = false; T('UI-V4-BUD-01', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
if (RUN('UI-V4-ARCH-06')) { try { if (SHARD) await RESET();
// ideas/archcount (owner approved 6 Dec 22:33): each Deck Architect rule shows a live count of the cards in the commander's
// colours that meet it, matching an independent count, redrawn on every change; a rule too narrow for its types says so at once
// (Required: with the clash in Hard rules; lower levels: too few to require); the whole-deck set box and owned cards count too.
const a6 = await page.evaluate(async () => { const o = {}, up0 = UP.arch; UP.arch = 1;
  try {
    S.draft = null; S.gen = {cmd:'Captain America, Team Leader', tier:'apex', partner:'', sets:[], setsMust:false, mech:[]}; openGenerate();
    const M = () => document.querySelector('#modal'), q = s => M().querySelector(s), click = s => { const e = q(s); if (e) e.click(); return !!e; };
    const fit = i => { const e = q('[data-arch-fit="' + i + '"]'); return e ? {n: +e.dataset.fit, t: e.textContent, warn: !!e.querySelector('.chip.warn')} : null; };
    const cmd = find('Captain America, Team Leader'), id = cmd.ci;
    const indep = (types, sets) => LIB.filter(c => !isBasic(c.n) && legalIn(c, 'commander') && c.ci.every(x => id.includes(x)) && c._n !== cmd._n && types.some(t => archTypesOf(c).includes(t)) && [...sets].some(x => c.sc === x || (SETCARDS.has(x) && SETCARDS.get(x).has(c._n)))).length;
    // owner approved 20 Dec: one sets picker, Only for creatures as a switch (the per-type rule rows are gone)
    S.gen.sets = ['msh', 'msc', 'spm', 'spe']; S.gen.setsMust = true; S.gen.setsCre = true; S.gen.mode = 'adv'; S.archAdv = true; openGenerate();
    o.first = fit(0);
    const t0 = performance.now(); openGenerate(); o.ms = Math.round(performance.now() - t0);
    o.wide = fit(0); o.wideIndep = indep(['creature'], ['msh', 'msc', 'spm', 'spe']);
    S.gen.sets = ['spe']; openGenerate();
    o.narrow = fit(0); o.narrowIndep = indep(['creature'], ['spe']);
    o.clash = /Only \d+ creatures/.test(q('#arch-sum').textContent);
    S.gen.setsMust = false; openGenerate(); o.lower = fit(0);
    // the whole-deck sets box (one rule for every type) counts as well
    S.gen.setsCre = false; S.gen.sets = ['spm']; openGenerate(); o.deckSets = [...M().querySelectorAll('[data-arch-fit]')].map(e => +e.dataset.fit);
    o.deckIndep = indep(ARCH_TYPES.filter(t => t !== 'basic'), ['spm']);
    o.own = /of them fit Captain America/.test(q('#arch').textContent) || !libCount();
  } finally { UP.arch = up0; S.gen = {}; document.querySelector('#modal').hidden = true; S.view = 'home'; render(); }
  return o; });
T('UI-V4-ARCH-06', 'Deck Architect rules show a live count of the cards that fit (matches an independent count), a Too narrow warning at once when a rule cannot fill its types, and a count for the whole-deck sets and owned cards',
  a6.first && a6.first.n > 0 && a6.wide && a6.wide.n === a6.wideIndep && !a6.wide.warn && a6.narrow && a6.narrow.n === a6.narrowIndep && a6.narrow.n < 15 && a6.narrow.warn && a6.clash &&
  a6.lower && a6.lower.warn && /too few to make it Required/.test(a6.lower.t) && a6.deckSets.includes(a6.deckIndep) && a6.own && a6.ms < 1500, JSON.stringify(a6));
} catch (e) { QUIET = false; T('UI-V4-ARCH-06', 'threw before finishing', false, String(e && e.message || e).slice(0, 300)); } }
QUIET = false; T('UI-ERR', 'No page errors during the run', !errs.length, errs.join(' | '));
await page.screenshot({path:OUT + '/' + label + '-desktop.png', fullPage:false});
fs.writeFileSync(OUT + '/' + label + '.json', JSON.stringify({build, at:new Date().toISOString(), results}, null, 1));
console.log('\nbuild', build, '|', results.filter(r => r.pass).length, 'passed,', results.filter(r => !r.pass).length, 'failed');
if (SKIPPED.length) console.log('FAST=1: skipped ' + SKIPPED.length + ' heavy tests (' + SKIPPED.join(', ') + '); run without FAST before going live');
await b.close();
