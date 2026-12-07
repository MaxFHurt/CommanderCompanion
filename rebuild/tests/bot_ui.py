"""A Guided Play game on one device against the practice bot (idea testbot): seat 2 switched to "Played by: Practice bot".
The bot keeps its hand, takes its turns and answers on its own; the screen stays with the person (no hand-off cover, the
bot's hand is never shown); "Act as" is not offered for the bot."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from shots import PHONE, IPAD, OUT
from game_ui import new_page, start_guided, continue_to_game, check, results, can_pass

STATE = """async () => {
  const { getSession } = await import('./src/app/session.js');
  const s = getSession(), g = s.game, v = s.view();
  return { turn: g.turnNumber, active: g.players.findIndex(p => p.playerId === g.activePlayerId), you: g.players.findIndex(p => p.playerId === v.you),
           bot: g.players.map(p => !!p.bot), botSpells: Number(g.players[1].stats?.spells || 0), botLands: g.players[1].deck.battlefield.length, status: g.status };
}"""


async def flow(browser, device, tag):
    page = await new_page(browser, device)
    await start_guided(page)
    await page.click('.setup__tab[data-seat="1"]')
    check(f'{tag}: a local Guided Play seat offers "Played by"', await page.locator('[data-seat-act="bot"]').count() == 1)
    await page.click('[data-seat-act="bot"]')
    check(f'{tag}: the seat switches to the practice bot', 'Practice bot' in await page.inner_text('[data-seat-act="bot"]'))
    await page.screenshot(path=f'{OUT}{tag}-bot-setup.png')
    await continue_to_game(page, first=0)
    await page.wait_for_selector('text=opening hand')
    await page.click('#keepHand')
    seen_you, curtains = set(), 0
    s = await page.evaluate(STATE)
    check(f'{tag}: only seat 2 is a bot', s['bot'] == [False, True], str(s['bot']))
    # Play a few rounds as the person: pass and end turns; the bot plays its own turns in between.
    for _ in range(160):
        await page.wait_for_timeout(200)
        if await page.locator('.curtain').count():
            curtains += 1
            await page.click('.curtain')
        s = await page.evaluate(STATE)
        seen_you.add(s['you'])
        if s['status'] == 'complete' or s['turn'] >= 7:
            break
        if await page.locator('#discardConfirm').count():   # down to hand size at the person's end step
            for c in await page.locator('.modal .card').all():
                if await page.locator('#discardConfirm').is_enabled(): break
                await c.click()
            await page.click('#discardConfirm')
        elif await page.locator('.modal .btn--confirm:enabled').count():
            await page.click('.modal .btn--confirm')          # End turn confirmation, or a question for the person
        elif s['active'] == 0 and await page.locator('.play-btn[data-act="end-turn"]').count():
            await page.click('.play-btn[data-act="end-turn"]')
        elif await can_pass(page):
            await page.click('.play-btn[data-act="pass"]')
    await page.screenshot(path=f'{OUT}{tag}-bot-game.png')
    check(f'{tag}: the game moves through the bot\'s turns (turn {s["turn"]})', s['turn'] >= 5 or s['status'] == 'complete', str(s))
    check(f'{tag}: the bot plays lands or spells', s['botLands'] > 0 or s['botSpells'] > 0, str(s))
    check(f'{tag}: the screen always shows the person, never the bot', seen_you == {0}, str(seen_you))
    check(f'{tag}: no hand-off cover in a game against the bot', curtains == 0, str(curtains))
    check(f'{tag}: no console errors', not page.errors, ' | '.join(page.errors[:5]))
    await page.context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for device, tag in ((PHONE, 'phone'), (IPAD, 'ipad')):
            if len(sys.argv) > 1 and sys.argv[1] != tag:
                continue
            await flow(browser, device, tag)
        await browser.close()
    print(f'{sum(results)}/{len(results)} passed')
    sys.exit(0 if all(results) else 1)

if __name__ == '__main__':
    asyncio.run(main())
