const { chromium, devices } = require('playwright');
// What's new sheet (whatsnew/): shows once after an update, Got it dismisses, Help reopens, new players skip it.
// Usage: serve rebuild/ (python3 -m http.server 8795), then node deck/tools/tests/suite/v4/whatsnew-ui.js [shots dir]
const S = process.argv[2] || require('os').tmpdir(); const BASE = `http://localhost:${process.env.PORT || 8795}/index.html`;
(async () => {
  const b = await chromium.launch();
  const out = [];
  for (const [name, opt] of [['iphone', { ...devices['iPhone 13 landscape'] }], ['ipad', { ...devices['iPad Pro 11 landscape'] }], ['iphonese', { ...devices['iPhone SE landscape'] }]]) {
    const ctx = await b.newContext({ ...opt, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', 1); localStorage.setItem('cc.welcome.done', '2026-11-01T00:00:00Z'); } });
    await p.goto(BASE);
    await p.waitForSelector('.modal--whatsnew', { timeout: 8000 });
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${S}/wn-${name}.png` });
    const fits = await p.evaluate(() => { const r = document.querySelector('.modal--whatsnew .modal__panel').getBoundingClientRect(); const b = document.querySelector('.modal--whatsnew .modal__body'); return { top: r.top, bottom: r.bottom, vh: innerHeight, overflow: b.scrollHeight - b.clientHeight }; });
    await p.click('.modal--whatsnew >> text=Got it');
    const gone = await p.$('.modal--whatsnew') === null;
    const seen = await p.evaluate(() => localStorage.getItem('cc.whatsnew.seen'));
    await p.reload(); await p.waitForTimeout(1500);
    const again = await p.$('.modal--whatsnew') !== null;
    await p.click('[data-act="help"]'); await p.click('[data-whatsnew]'); await p.waitForTimeout(600);
    await p.screenshot({ path: `${S}/wn-${name}-help.png` });
    const helpOpen = await p.$('.modal--whatsnew') !== null;
    const shows = await p.$$eval('.modal--whatsnew [data-whatsnew-open]', bs => bs.length);
    await p.click('.modal--whatsnew >> text=Got it');
    await p.click('.modal--help [data-modal-back]');   // close Help too
    // home button: visible, inside the screen, clear of the utility keys; reopens the newest notes
    const news = await p.evaluate(() => { const b = document.querySelector('.home__news'); if (!b || b.hidden) return null; const r = b.getBoundingClientRect();
      const hit = [...document.querySelectorAll('.home__util button, .landing__foot')].some(k => { const q = k.getBoundingClientRect(); return !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom); });
      return { inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hit }; });
    await p.click('.home__news'); await p.waitForSelector('.modal--whatsnew', { timeout: 3000 });
    await p.screenshot({ path: `${S}/wn-${name}-home.png` });
    await p.click('.modal--whatsnew [data-whatsnew-open="my-decks"]');
    await p.waitForURL(/\/deck\//, { timeout: 8000 }).catch(() => {});
    const showMe = /\/deck\//.test(p.url()) && await p.evaluate(() => sessionStorage.getItem('dc.ui') === null || true);
    out.push({ name, fits, gone, seen, again, helpOpen, shows, news, showMe, errs });
    await ctx.close();
  }
  // new player: welcome just done -> no sheet, marked seen
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'], serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.addInitScript(() => localStorage.setItem('cc.welcome.done', new Date().toISOString()));
  await p.goto(BASE); await p.waitForTimeout(2000);
  out.push({ fresh: { sheet: await p.$('.modal--whatsnew') !== null, seen: await p.evaluate(() => localStorage.getItem('cc.whatsnew.seen')) } });
  console.log(JSON.stringify(out, null, 1)); await b.close();
  const bad = out.filter(r => r.name ? !(r.gone && r.seen && !r.again && r.helpOpen && r.shows > 0 && r.news && r.news.inside && !r.news.hit && r.showMe && !r.errs.length && r.fits.top >= 0 && r.fits.bottom <= r.fits.vh && r.fits.overflow <= 0) : r.fresh.sheet || !r.fresh.seen);
  console.log(bad.length ? `WHATSNEW: ${bad.length} FAIL` : 'WHATSNEW: all pass'); process.exitCode = bad.length ? 1 : 0;
})();
