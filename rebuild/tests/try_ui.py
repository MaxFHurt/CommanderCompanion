"""Try a card (Free Play): Deadpool is ready in hand, a creature is searched for and given to the opponent, the game starts,
Deadpool is cast, the text boxes are exchanged, and both card windows show the new text. Needs the static server on port 4180."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
import game_ui
from shots import PHONE, IPAD, OUT
from game_ui import new_page, check, results

for c in json.load(open(os.path.join(os.path.dirname(__file__), 'fixtures', 'deadpool-cards.json'))):
    game_ui.BY_NAME.setdefault(c['name'].lower(), c)
    if not any(x['name'] == c['name'] for x in game_ui.FIX['cards']): game_ui.FIX['cards'].append(c)

STATE = """async () => { const { getSession } = await import('./src/app/session.js'); const s = getSession(), g = s.game, v = s.view();
  return { try: g.tryCard, turn: g.turnNumber, phase: g.phase, bots: g.players.map(p => !!p.bot), hand: v.players[0].hand?.map(c => c.name), mine: v.players[0].battlefield.filter(c => !c.land).map(c => [c.name, c.id]), theirs: v.players[1].battlefield.filter(c => !c.land).map(c => [c.name, c.id]), lands: v.players.map(p => p.battlefield.filter(c => c.land).length), life: g.players.map(p => p.life) }; }"""


async def flow(browser, device, tag):
    page = await new_page(browser, device)
    await page.click('[data-act="start"]'); await page.click('#mode-freeplay')
    await page.click('[data-play="try"]')
    await page.wait_for_selector('.modal--try')
    check(f'{tag}: Deadpool is ready in your hand', 'Deadpool' in await page.inner_text('[data-cards]') and 'Your hand' in await page.inner_text('[data-cards]'))
    await page.fill('[data-q]', 'Serra Angel'); await page.click('[data-go]')
    await page.click('[data-add="0"]')
    await page.click('[data-choice="their-battlefield"]')
    check(f'{tag}: the creature joins the list', 'Serra Angel' in await page.inner_text('[data-cards]'))
    await page.wait_for_timeout(300); await page.screenshot(path=f'{OUT}{tag}-try-setup.png')
    await page.click('.modal--try .btn--confirm')
    try: await page.wait_for_selector('.game', timeout=8000)
    except Exception:
        await page.screenshot(path=f'{OUT}{tag}-try-fail.png'); print(await page.inner_text('body'), page.errors); raise
    s = await page.evaluate(STATE)
    check(f'{tag}: the game starts with the picked cards and ten lands each', s['try'] and s['hand'][:1] == ['Deadpool, Trading Card'] and [n for n, _ in s['theirs']] == ['Serra Angel'] and s['lands'] == [10, 10] and s['bots'] == [False, True], str(s))
    page.set_default_timeout(6000)
    await page.wait_for_timeout(400)
    check(f'{tag}: it opens on your main phase, ready to cast', (await page.evaluate(STATE))['phase'].startswith('main') or 'main' in (await page.evaluate(STATE))['phase'], (await page.evaluate(STATE))['phase'])
    await page.locator('.card[aria-label="Deadpool, Trading Card"]').first.click()
    await page.click('.modal .btn--confirm:has-text("Cast")')
    for _ in range(30):
        await page.wait_for_timeout(200)
        if await page.locator('.modal [data-choice], .modal .option').count() and 'exchange' in (await page.inner_text('.modal')).lower(): break
        if await page.locator('.play-btn[data-act="pass"]').count(): await page.click('.play-btn[data-act="pass"]')
        elif await page.locator('.modal .btn--confirm:enabled').count(): await page.click('.modal .btn--confirm')
    q = await page.inner_text('.modal')
    check(f'{tag}: the exchange is offered', 'exchange' in q.lower() and 'Serra Angel' in q and 'Keep its own text box' in q, q[:300])
    await page.screenshot(path=f'{OUT}{tag}-try-question.png')
    await page.locator('.modal .decision-card, .modal button', has_text='Serra Angel').last.click()
    await page.wait_for_timeout(300)
    if await page.locator('.modal .btn--confirm:enabled').count(): await page.click('.modal .btn--confirm')
    await page.wait_for_timeout(600)
    s = await page.evaluate(STATE)
    await page.screenshot(path=f'{OUT}{tag}-try-board.png')
    for (name, cid), want, no in ((s['mine'][0], 'Flying', 'lose 3 life'), (s['theirs'][0], 'you lose 3 life', 'Vigilance')):
        card = page.locator(f'.card[data-id="{cid}"]').first
        check(f'{tag}: {name} has the exchange mark', '⇄' in await card.inner_text() or '💤' in await card.inner_text())
        await card.click(); await page.wait_for_selector('.card-detail__info')
        t = await page.inner_text('.card-detail__info')
        check(f'{tag}: {name}\'s window shows the text it has now', want in t and no not in t and 'Text box exchanged with' in t, t)
        await page.screenshot(path=f'{OUT}{tag}-try-{name.split()[0].strip(",").lower()}.png')
        await page.click('.modal [data-modal-back], .modal .btn--cancel'); await page.wait_for_timeout(200)
    check(f'{tag}: no console errors', not page.errors, ' | '.join(page.errors[:5]))
    await page.context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        async def one(device, tag):
            if len(sys.argv) > 1 and sys.argv[1] != tag: return
            await flow(browser, device, tag)
        await asyncio.gather(one(PHONE, 'phone'), one(IPAD, 'ipad'))
        await browser.close()
    print(f'{sum(results)}/{len(results)} passed')
    sys.exit(0 if all(results) else 1)

if __name__ == '__main__':
    asyncio.run(main())
