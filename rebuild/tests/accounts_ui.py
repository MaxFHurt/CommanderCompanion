"""Accounts (owner, 13 Nov): first-launch welcome, sign up / sign in with an emailed code, the profile joined to the account,
and above all that no player loses data. Supabase Auth and the profile_recovery table are faked with page.route(); the
Worker runs locally (cloud/dev-server.mjs) like online_ui.py. Needs the static server (CC_STATIC, default port 4180)."""
import asyncio, json, os, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from shots import PHONE, IPAD, OUT, URL
from game_ui import mock_scryfall, check, results

PORT = int(os.environ.get('CC_WORKER_PORT', '8796'))
Q = f'?online=http://127.0.0.1:{PORT}'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SB = 'https://wdngytwilqxcdoqtefgg.supabase.co/**'
CODE = '123456'


def start_worker():
    proc = subprocess.Popen(['node', 'cloud/dev-server.mjs', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL)
    for _ in range(50):
        try: urllib.request.urlopen(f'http://127.0.0.1:{PORT}/'); return proc
        except Exception: time.sleep(0.1)
    raise RuntimeError('test Worker did not start')


def online_copy(key):
    with urllib.request.urlopen(f'http://127.0.0.1:{PORT}/profiles/{key}') as r: return json.load(r)


class FakeSupabase:
    """Users are emails. Code 123456 always works. Tokens: access 'tok:<email>:<n>', refresh 'ref:<email>:<n>'."""
    def __init__(self): self.users = set(); self.rows = {}; self.otp = []; self.refreshed = []; self.logouts = []; self.n = 0

    def tokens(self, email):
        self.n += 1
        return {'access_token': f'tok:{email}:{self.n}', 'refresh_token': f'ref:{email}:{self.n}', 'expires_in': 3600,
                'token_type': 'bearer', 'user': {'id': email, 'email': email}}

    async def handle(self, route):
        req = route.request; url = req.url; m = req.method
        cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
        def reply(status, body=None):
            return route.fulfill(status=status, content_type='application/json', body=json.dumps(body if body is not None else {}), headers=cors)
        if m == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
        auth = req.headers.get('authorization', '').replace('Bearer ', '')
        uid = auth.split(':')[1] if auth.startswith('tok:') else None
        body = json.loads(req.post_data) if req.post_data else {}
        if '/auth/v1/otp' in url:
            self.otp.append(body)
            if body['email'] not in self.users:
                if not body.get('create_user'): return await reply(422, {'msg': 'Signups not allowed for otp', 'error_code': 'otp_disabled'})
                self.users.add(body['email'])
            return await reply(200)
        if '/auth/v1/verify' in url:
            if body.get('token') != CODE or body.get('type') != 'email' or body['email'] not in self.users:
                return await reply(403, {'msg': 'Token has expired or is invalid'})
            return await reply(200, self.tokens(body['email']))
        if '/auth/v1/token' in url:
            ref = body.get('refresh_token', ''); self.refreshed.append(ref)
            if not ref.startswith('ref:'): return await reply(400, {'msg': 'Invalid Refresh Token'})
            return await reply(200, self.tokens(ref.split(':')[1]))
        if '/auth/v1/logout' in url: self.logouts.append(uid); return await reply(204)
        if '/auth/v1/user' in url: return await reply(200, {'id': uid, 'email': uid}) if uid else await reply(401)
        if '/rest/v1/profile_recovery' in url:
            if not uid: return await reply(401, {'message': 'no token'})
            if m == 'POST':
                if any(k == body['profile_key'] and u != uid for u, k in self.rows.items()):
                    return await reply(409, {'code': '23505', 'message': 'duplicate key value violates unique constraint'})
                self.rows[body['user_id']] = body['profile_key']; return await reply(201)
            if m == 'GET': return await reply(200, [{'profile_key': self.rows[uid]}] if uid in self.rows else [])
        return await reply(404)


async def device(browser, sb, dev=IPAD, welcome=True, query=Q):
    ctx = await browser.new_context(**dev, welcome=welcome, accept_downloads=True)
    await ctx.route(SB, sb.handle)
    page = await ctx.new_page(); page.errors = []
    page.on('pageerror', lambda e: page.errors.append('PAGEERROR ' + str(e)))
    page.on('console', lambda m: page.errors.append(m.text) if m.type == 'error' and 'status of 4' not in m.text and 'ERR_' not in m.text else None)
    await mock_scryfall(page)
    await page.goto(URL + query); await page.wait_for_function('window.__ccReady === true', timeout=15000)
    return page


async def set_name(page, name):
    await page.evaluate("async n => { const m = await import('./src/data/profile.js'); await m.saveAccountProfile({ displayName: n }); }", name)


async def add_deck(page, did, name):
    await page.evaluate("""([id, n]) => { const k = 'cc.deckProfile'; const p = JSON.parse(localStorage.getItem(k) || 'null') || { name: '', decks: [] };
      p.decks = [...(p.decks || []), { id, name: n, updatedAt: Date.now(), commander: '', cards: [] }]; p.updatedAt = Date.now(); p.example = false;
      const rev = Date.now(); localStorage.setItem(k, JSON.stringify({ ...p, saveRev: rev })); localStorage.setItem('cc.deckRev', JSON.stringify({ rev })); }""", [did, name])


async def decks_of(page):
    return await page.evaluate("(JSON.parse(localStorage.getItem('cc.deckProfile') || '{}').decks || []).map(d => d.name)")


async def name_of(page):
    return await page.evaluate("async () => { const m = await import('./src/data/profile.js'); await m.initProfileStore(); return m.loadProfile().account?.displayName || ''; }")


def ls(page, key):
    return page.evaluate(f"JSON.parse(localStorage.getItem('{key}') || 'null')")


async def toast_has(page, part, timeout=10000):
    await page.wait_for_function("t => document.getElementById('toast')?.textContent.includes(t)", arg=part, timeout=timeout)


async def enter(page, email, sb, mode='across'):
    """The email + code form, wherever it is drawn. One button for new and returning players: the code request may create."""
    await page.fill('[data-auth-email]', email); await page.click('[data-auth="send"]')
    await page.wait_for_selector('[data-auth-code]')
    check(f'{mode}: the code request says create_user=True', sb.otp[-1] == {'email': email, 'create_user': True}, str(sb.otp[-1]))
    await page.fill('[data-auth-code]', CODE); await page.click('[data-auth="verify"]')


async def from_settings(page, act='across'):
    await page.click('[data-act="settings"]'); await page.click('[data-save="signin"]')
    await page.click('[data-signin="email"]'); await page.wait_for_selector('[data-auth-email]')


async def main():
    worker = start_worker(); sb = FakeSupabase()
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch()

            # 1. A new player (owner, 13 Dec): the first-launch screen explains the save (backed up online by itself) and offers
            #    sign-in (email here; Google only once switched on) or Not now, which says what that means.
            a = await device(browser, sb)
            check('first launch explains the save', await a.locator('.welcome').count() == 1 and 'backed up online' in await a.locator('[data-welcome-intro]').text_content())
            check('first launch: email sign-in, link and Not now; no Google until it is switched on', await a.locator('[data-signin="email"]').count() == 1 and await a.locator('[data-signin="google"]').count() == 0 and await a.locator('[data-welcome="link"]').count() == 1 and await a.locator('[data-signin="cancel"]').count() == 1)
            await a.screenshot(path=f'{OUT}accounts-welcome.png')
            await a.click('[data-signin="cancel"]')
            check('Not now: says the save stays on this device and what that means', 'lost' in await a.locator('[data-welcome-local]').text_content())
            await a.click('[data-welcome="back"]'); await a.click('[data-signin="email"]')
            await a.fill('[data-auth-email]', 'nope'); await a.click('[data-auth="send"]')
            check('a bad email is refused', 'valid email' in await a.locator('[data-auth-error]').text_content())
            await a.fill('[data-auth-email]', 'new@example.com'); await a.click('[data-auth="send"]')
            await a.wait_for_selector('[data-auth-code]')
            check('one email sign-in for new and returning players (create_user)', sb.otp[-1] == {'email': 'new@example.com', 'create_user': True}, str(sb.otp[-1]))
            await a.fill('[data-auth-code]', '999999'); await a.click('[data-auth="verify"]')
            await a.wait_for_function("document.querySelector('[data-auth-error]')?.textContent.includes('wrong')")
            check('a wrong code says so', True)
            await a.fill('[data-auth-code]', '12345'); await a.click('[data-auth="verify"]')
            check('a 5-digit code is refused before sending', '6 to 8' in await a.locator('[data-auth-error]').text_content())
            await a.screenshot(path=f'{OUT}accounts-code.png')
            await a.fill('[data-auth-code]', CODE); await a.click('[data-auth="verify"]')
            await a.wait_for_selector('.landing', timeout=15000)
            key_a = sb.rows.get('new@example.com')
            link = await ls(a, 'cc-online-profile')
            check('sign-in: a key kept by the account and this device', bool(key_a) and link and link['key'] == key_a, f'{sb.rows} {link}')
            check('the profile is online under it', online_copy(key_a)['rev'] >= 1)
            auth = await ls(a, 'cc.auth')
            check('the session is kept on the device (refresh token)', auth and auth['refresh'].startswith('ref:new@example.com') and auth['email'] == 'new@example.com', str(auth))
            await a.click('[data-act="settings"]')
            check('Your save shows the email', (await a.locator('[data-account-email]').text_content()) == 'new@example.com')
            check('Your save: Save profile, Link another device, Restore, Sign out; no old controls', await a.locator('[data-save="profile"]').count() == 1 and await a.locator('[data-save="link"]').count() == 1 and await a.locator('[data-save="restore"]').count() == 1 and await a.locator('[data-save="signout"]').count() == 1 and await a.locator('[data-save="signin"], [data-backup], [data-account]').count() == 0)
            check('no key is shown in Settings', key_a not in await a.locator('.modal').inner_text())
            await a.screenshot(path=f'{OUT}accounts-settings.png')
            await a.click('[data-modal-back]')

            # 2. Refresh token kept across a reload.
            before = len(sb.refreshed)
            await a.reload(); await a.wait_for_function('window.__ccReady === true')
            await a.wait_for_function(f"JSON.parse(localStorage.getItem('cc.auth')).refresh !== '{auth['refresh']}'", timeout=10000)
            check('after a reload: no first-launch screen, the session is refreshed with the stored token', await a.locator('.welcome').count() == 0 and sb.refreshed[before:] == [auth['refresh']], str(sb.refreshed))

            # 3. No account at all: the save is backed up online by itself (owner, 13 Dec: "cross save out of the box").
            s = await device(browser, sb, PHONE, welcome=False)
            await set_name(s, 'Skipper')
            await s.wait_for_function("!!localStorage.getItem('cc-online-profile')", timeout=15000)
            k0 = (await ls(s, 'cc-online-profile'))['key']
            await s.wait_for_function(f"fetch('http://127.0.0.1:{PORT}/profiles/{k0}').then(r => r.ok)", timeout=10000)
            check('no account: an online backup is made by itself', online_copy(k0)['rev'] >= 1)
            await s.click('[data-act="settings"]')
            check('Your save explains it and offers Sign in', 'backed up online' in await s.locator('[data-save-explain]').text_content() and await s.locator('[data-save="signin"]').count() == 1)
            await s.screenshot(path=f'{OUT}accounts-yoursave.png')
            await s.click('[data-save="signin"]'); await s.click('[data-signin="email"]'); await s.wait_for_selector('[data-auth-email]')
            await enter(s, 'skip@example.com', sb)
            await toast_has(s, 'Saving across devices is on')
            k = sb.rows.get('skip@example.com')
            check('sign in later: the local profile stays', await name_of(s) == 'Skipper')
            check('sign in later: the device\'s own online backup becomes the account\'s', k == k0 and online_copy(k)['backup']['profile']['account']['displayName'] == 'Skipper', f'{k} {k0}')

            # 4. Save profile: a warning first, then a file and the online save overwritten; Undo puts the old online save back.
            await s.click('[data-act="settings"]'); await s.click('[data-save="profile"]')
            check('Save profile warns that it overwrites the online save and the file', 'overwrites your online save' in await s.locator('.modal').last.inner_text())
            await set_name(s, 'Skipper 2')
            async with s.expect_download() as dl:
                await s.click('.modal .btn--danger:text-is("Overwrite and save")')
            check('Save profile saves a file', (await dl.value).suggested_filename.endswith('.ccsave'))
            await toast_has(s, 'Saved online')
            check('Save profile overwrites the online save', online_copy(k)['backup']['profile']['account']['displayName'] == 'Skipper 2')
            check('Save profile offers Undo (the old online save was kept)', await s.locator('#toast .toast__action').count() == 1)
            await s.click('#toast .toast__action'); await toast_has(s, 'Undone')
            check('Undo: the earlier save is back here and online', await name_of(s) == 'Skipper' and online_copy(k)['backup']['profile']['account']['displayName'] == 'Skipper')

            # 4b. Link another device with the code: a new device (nothing on it) takes the save; no account needed.
            l1 = await device(browser, sb, welcome=False)
            await set_name(l1, 'Linker'); await l1.wait_for_function("!!localStorage.getItem('cc-online-profile')", timeout=15000)
            await l1.click('[data-act="settings"]'); await l1.click('[data-save="link"]')
            code = (await l1.locator('[data-link-code]').text_content()).strip()
            check('Link another device shows a QR code and a 12-letter code', await l1.locator('[data-link-qr] svg').count() == 1 and len(code.replace('-', '')) == 12, code)
            await l1.screenshot(path=f'{OUT}accounts-link.png')
            l2 = await device(browser, sb, PHONE, welcome=False)
            await l2.click('[data-act="settings"]'); await l2.click('[data-save="link"]')
            await l2.fill('[data-link-key]', code.lower()); await l2.click('[data-link="type"]')
            await l2.click('.modal .btn--confirm:text-is("Link")')
            await toast_has(l2, 'Linked')
            check('typing the code links the other device to the same save', (await ls(l2, 'cc-online-profile'))['key'] == code.replace('-', '') and await name_of(l2) == 'Linker')
            l3 = await device(browser, sb, welcome=False, query=Q + '&link=' + code.replace('-', ''))
            await l3.wait_for_selector('.modal .btn--confirm:text-is("Link")'); await l3.click('.modal .btn--confirm:text-is("Link")')
            await toast_has(l3, 'Linked')
            check('the QR code\'s link (opened with the camera) links too', (await ls(l3, 'cc-online-profile'))['key'] == code.replace('-', ''))

            # 4c. An established player with a device key signs in: the account keeps that key.
            e = await device(browser, sb, welcome=False)
            await set_name(e, 'Max')
            key_e = await e.evaluate("async () => (await (await import('./src/app/online-profile.js')).saveProfileOnline()).key")
            await from_settings(e); await enter(e, 'max@example.com', sb)
            await toast_has(e, 'Saving across devices is on', timeout=15000)
            check('established player: the same key is kept by the account', sb.rows.get('max@example.com') == key_e, f'{sb.rows} {key_e}')
            check('established player: the device keeps its key and profile', (await ls(e, 'cc-online-profile'))['key'] == key_e and await name_of(e) == 'Max')
            check('established player: online copy intact', online_copy(key_e)['backup']['profile']['account']['displayName'] == 'Max')

            # 5. Device B (nothing on it) signs in: gets A's profile; an unknown email cannot sign in.
            b = await device(browser, sb, PHONE, welcome=False)
            await from_settings(b); await enter(b, 'max@example.com', sb)
            await toast_has(b, 'Saving across devices is on', timeout=15000)
            check('device B gets the account profile', await name_of(b) == 'Max')
            check('device B is linked to the same key with no key typed', (await ls(b, 'cc-online-profile'))['key'] == key_e)
            check('device B was not asked which profile to keep', await b.locator('[data-keep]').count() == 0)

            # 6. A device with its own different profile signs in (owner, 13 Dec: combine, never ask): a backup copy first, then
            #    both profiles are joined; the notice offers Undo.
            c = await device(browser, sb, welcome=False)
            await set_name(c, 'Other'); await add_deck(c, 'cdeck', 'C deck')
            await from_settings(c); await enter(c, 'max@example.com', sb)
            await toast_has(c, 'are combined', timeout=15000)
            check('combine: nobody is asked which profile to keep', await c.locator('[data-keep]').count() == 0)
            check('combine: the notice offers Undo', await c.locator('#toast .toast__action').count() == 1)
            copies = await ls(c, 'cc.backups')
            check('combine: this device\'s profile is kept as a backup copy first', copies and copies[0]['name'] == 'Other', str(copies))
            stored = await c.evaluate("async id => (await (await import('./src/app/online-profile.js')).readBackupCopy(id))?.profile?.account?.displayName", copies[0]['id'])
            check('the backup copy holds the device profile (IndexedDB)', stored == 'Other', stored)
            check('combine: the device keeps its deck and newer name', await name_of(c) == 'Other' and 'C deck' in await decks_of(c))
            online = online_copy(key_e)['backup']
            check('combine: the account now holds the combined profile', online['profile']['account']['displayName'] == 'Other' and 'C deck' in [x['name'] for x in online['deckBuilder']['decks']], str(online['deckBuilder']['decks']))
            check('combine: linked to the account key', (await ls(c, 'cc-online-profile'))['key'] == key_e)
            await c.click('[data-act="settings"]')
            line = await c.locator('[data-sync-status]').text_content()
            check('Settings shows the sync status line', 'Combined' in line or 'saved' in line.lower(), line)
            await c.click('[data-modal-back]')

            # 7. Another device with its own deck: combined with C's; Undo puts its own profile back (and online).
            d = await device(browser, sb, welcome=False)
            await set_name(d, 'Delta'); await add_deck(d, 'ddeck', 'D deck')
            await from_settings(d); await enter(d, 'max@example.com', sb)
            await toast_has(d, 'are combined', timeout=15000)
            ds = await decks_of(d)
            check('combine: decks from both devices are on this one', 'C deck' in ds and 'D deck' in ds, str(ds))
            check('combine: and online', {'C deck', 'D deck'} <= {x['name'] for x in online_copy(key_e)['backup']['deckBuilder']['decks']})
            await d.click('#toast .toast__action')
            await toast_has(d, 'Undone')
            ds = await decks_of(d)
            check('Undo: this device\'s own profile is back', await name_of(d) == 'Delta' and 'C deck' not in ds and 'D deck' in ds, str(ds))
            check('Undo: and it is the account\'s now', online_copy(key_e)['backup']['profile']['account']['displayName'] == 'Delta')
            await d.click('[data-act="settings"]'); await d.click('[data-save="restore"]')
            check('Restore a copy lists the backup copies kept on this device', await d.locator('[data-copies] [data-restore-copy]').count() >= 2)
            check('Restore a copy shows no profile key', await d.locator('[data-profile-key]').count() == 0)
            await d.click('.modal button:has-text("Close")')

            # 8. Both devices change while linked: combined on open, nothing overwritten.
            await set_name(c, 'Other'); await add_deck(c, 'cdeck2', 'C deck 2')
            await c.evaluate("async () => (await import('./src/app/online-profile.js')).syncNow()")
            await c.reload(); await c.wait_for_function('window.__ccReady === true')
            await c.wait_for_function("() => JSON.parse(localStorage.getItem('cc.sync.status') || '{}').state", timeout=10000)
            cs = await decks_of(c)
            check('both changed: opening the app combines (D deck from the other device, C deck 2 kept)', 'D deck' in cs and 'C deck 2' in cs, str(cs))
            check('both changed: no question', await c.locator('[data-keep]').count() == 0)
            f = c

            # 9. The email held a link instead of a code: tapping it still signs in (fallback).
            g = await device(browser, sb, PHONE)
            await g.goto(f'{URL}{Q}&auth=1#access_token=tok:max@example.com:900&refresh_token=ref:max@example.com:900&expires_in=3600&token_type=bearer&type=magiclink')
            await g.wait_for_function('window.__ccReady === true')
            await toast_has(g, 'Saving across devices is on')
            check('link fallback: address cleaned, session kept, no welcome', await g.evaluate("!location.hash && !location.search.includes('auth')") and (await ls(g, 'cc.auth'))['email'] == 'max@example.com' and await g.locator('.welcome').count() == 0)
            want = online_copy(key_e)['backup']['profile']['account']['displayName']   # 'Delta': the restore on D was saved online
            await g.wait_for_function("n => JSON.parse(localStorage.getItem('ccv07-profile') || '{}').account?.displayName === n", arg=want, timeout=10000)
            check('link fallback: the account profile is loaded', await name_of(g) == want, want)

            # 10. Sign out: session gone, device stops saving online, its profile stays.
            await e.click('[data-act="settings"]'); await e.click('[data-save="signout"]'); await e.click('.modal .btn--confirm:text-is("Sign out")')
            await toast_has(e, 'Signed out')
            check('sign out clears the session', await ls(e, 'cc.auth') is None)
            check('sign out keeps the profile on the device', await name_of(e) == 'Max')
            await e.wait_for_function("!!localStorage.getItem('cc-online-profile')", timeout=10000)
            check('signed out: the device keeps an online backup of its own', (await ls(e, 'cc-online-profile'))['key'] != key_e)
            check('Your save offers Sign in again', await e.locator('[data-save="signin"]').count() == 1)

            for pg in (a, s, e, b, c, d, f, g, l1, l2, l3):
                check('no page errors', not pg.errors, str(pg.errors))
            await browser.close()
    finally:
        worker.terminate()
    bad = results.count(False)
    print(f'{len(results) - bad}/{len(results)} passed')
    sys.exit(1 if bad else 0)

os.makedirs(OUT, exist_ok=True)
asyncio.run(main())
