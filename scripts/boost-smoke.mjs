import { Game } from '../src/game.js'
import { startRaid } from '../src/boost.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.cache', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(75000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const shot = (name) =>
      page.screenshot({
        path: '.cache/boost-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 90,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const act = (op) => click('[data-act=' + op + ']')
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) await click('#dispatchButton')
    else await page.keyboard.press('j')
    await act('boosts')
    assert.equal(await page.locator('.boost-list button').count(), 3)
    await shot('offers')
    await act(mobile ? 'raid2' : 'raid0')
    await page.waitForSelector('#hud.boosting-car.walking')
    await shot('pickup')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForSelector('#hud.boosting-car:not(.walking)')
    await shot('chase')
    await click('#boostStatus')
    await page.waitForSelector('[data-act=abandon]')
    await shot('status')
    if (!mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.boosting-car:not(.walking)')
      await page.keyboard.press('j')
    }
    await act('abandon')
    await page.waitForSelector('#boostStatus', { state: 'hidden' })
    assert.equal(await page.innerText('#cash'), '0')
    if (!mobile) {
      // Resume at the buyer to check handoff, the career ledger and autosave.
      const g = new Game()
      startRaid(g, 0)
      g.useCar()
      g.boostRun.escaped = true
      g.boostRun.hunters = []
      g.p.x = g.goal.x
      g.p.y = g.goal.y
      g.invincible = 2
      await page.addInitScript(
        (raw) => localStorage.setItem('nightshift.career.1', raw),
        JSON.stringify(snapshot(g, null, profile())),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.walking:not(.boosting-car)')
      assert.equal(await page.innerText('#cash'), '700')
      await shot('sold')
      await page.keyboard.press('j')
      await act('boosts')
      assert.match(await page.textContent('[data-act=raid0]'), /1 sold/)
      assert.match(await page.textContent('[data-act=raid0]'), /\$770/)
      const data = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
      assert.equal(data.cash, 700)
      assert.equal(data.world.boostRun, null)
      assert.deepEqual(data.trust, [1, 0, 0])
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
  }
} finally {
  await browser.close()
}
