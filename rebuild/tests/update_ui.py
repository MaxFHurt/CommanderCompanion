"""A new release reaches a Deck Builder page that is open (owner, 24 Dec: his iPad stayed on an old version). Serves a copy of the app,
then the same app one build newer: a quick download reloads the page by itself; one slower than the page waits (a minute, cut to 3 s
here) ends in the "New version ready" button instead of being given up; an install cut short goes on where it stopped.
Needs no server: it starts its own."""
import asyncio, functools, http.server, json, os, re, shutil, tempfile, threading, time
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PASS, FAIL = [], []
def check(name, ok, info=''):
    (PASS if ok else FAIL).append(name)
    print(('  ok  ' if ok else 'FAIL  ') + name + ('' if ok else f'  [{info}]'))

def edit(path, pat, new):
    s = open(path).read(); t, n = re.subn(pat, new, s); assert n == 1, (path, pat, n); open(path, 'w').write(t)

def releases(tmp):
    old, new = os.path.join(tmp, 'old'), os.path.join(tmp, 'new')
    want = json.load(open(f'{ROOT}/precache.json')) + ['precache.json', 'sw.js', 'build.json', 'deck/version.json']
    for f in want:
        if os.path.isfile(f'{ROOT}/{f}'):
            os.makedirs(os.path.dirname(f'{old}/{f}'), exist_ok=True); shutil.copy(f'{ROOT}/{f}', f'{old}/{f}')
    shutil.copytree(old, new)
    shutil.copytree(old, old + '-3s'); edit(f'{old}-3s/deck/index.html', r'fin\(false\); \}, 60000\)', 'fin(false); }, 3000)')
    edit(f'{new}/sw.js', r"commander-companion-v(\d+)'", r"commander-companion-v\g<1>9'")
    edit(f'{new}/deck/index.html', r'window\.BUILD = (\d+)', r'window.BUILD = \g<1>9')
    v = json.load(open(f'{new}/deck/version.json')); v['build'] = int(f"{v['build']}9"); json.dump(v, open(f'{new}/deck/version.json', 'w'))
    return old, new, v['build']

class Server:
    def __init__(self, root):
        me = self; self.root, self.lag, self.seen = root, 0, []
        class H(http.server.SimpleHTTPRequestHandler):
            def translate_path(self, path): self.directory = me.root; return super().translate_path(path)
            def do_GET(self):
                del self.headers['If-Modified-Since']   # both copies are written in the same second
                me.seen.append(self.path); time.sleep(me.lag); super().do_GET()
            def log_message(self, *a): pass
            def handle_one_request(self):
                try: super().handle_one_request()
                except (BrokenPipeError, ConnectionResetError): self.close_connection = True
        class S(http.server.ThreadingHTTPServer): request_queue_size = 256; daemon_threads = True
        self.s = S(('127.0.0.1', 0), H); threading.Thread(target=self.s.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.s.server_address[1]}/deck/index.html'

async def until(page, js, s):
    for _ in range(int(s * 4)):
        try:
            if await page.evaluate(js): return True
        except Exception: pass   # the page is reloading
        await asyncio.sleep(0.25)
    return False

async def opened(p, tmp, name, srv):
    ctx = await p.chromium.launch_persistent_context(os.path.join(tmp, name)); page = await ctx.new_page()
    await page.goto(srv.url)
    await until(page, "navigator.serviceWorker.getRegistration().then(r => !!(r && r.active && !r.installing && navigator.serviceWorker.controller))", 40)
    return ctx, page

async def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        old, new, N = releases(tmp)
        async with async_playwright() as p:
            async def quick():
                srv = Server(old); ctx, page = await opened(p, tmp, 'quick', srv); srv.root = new; await page.reload()
                check('a quick update loads by itself', await until(page, f'window.BUILD === {N}', 40)); await ctx.close()
            async def slow():
                srv = Server(old + '-3s'); ctx, page = await opened(p, tmp, 'slow', srv); srv.root, srv.lag = new, 0.15; await page.reload()
                check('a slow update ends in the "New version ready" button', await until(page, "!!document.querySelector('#upd-ready')", 60))
                srv.lag = 0
                if await page.locator('#upd-ready').count(): await page.click('#upd-ready')
                check('and the button opens the new version', await until(page, f'window.BUILD === {N}', 20)); await ctx.close()
            async def cut():
                srv = Server(old); ctx, page = await opened(p, tmp, 'cut', srv); srv.root, srv.lag, srv.seen = new, 0.15, []
                await page.reload(); await asyncio.sleep(6); await ctx.close(); first = set(x.split('?')[0] for x in srv.seen); srv.lag, srv.seen = 0, []
                ctx, page = await opened(p, tmp, 'cut', srv); ok = await until(page, f'window.BUILD === {N}', 40); want = len(json.load(open(f'{ROOT}/precache.json')))
                again = len(srv.seen); check('an install cut short goes on where it stopped', ok and len(first) > 40 and again < want - 20, f'{ok} {len(first)} then {again} of {want}'); await ctx.close()
            await asyncio.gather(quick(), slow(), cut())
    print(f'{len(PASS)} passed, {len(FAIL)} failed'); raise SystemExit(1 if FAIL else 0)

asyncio.run(main())
