import { Game } from '../src/game.js'
import { bays } from '../src/service.js'
import { profile } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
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
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.setDefaultTimeout(75000)
    const shot = (name) =>
      page.screenshot({
        path: '.cache/salvage-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const g = new Game(),
      f = profile({
        cash: 180,
        salvage: mobile ? [1, 1, 1, 0, 1, 1, 1, 1] : [],
      })
    g.traffic.length = 0
    g.relocate(bays[0], false)
    g.p.style = 3
    await page.addInitScript(
      (data) => {
        if (!localStorage.getItem('nightshift.career.1'))
          localStorage.setItem('nightshift.career.1', data)
      },
      JSON.stringify(snapshot(g, null, f)),
    )
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    const shop = () => (mobile ? click('#condition') : page.keyboard.press('r'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await click('[data-slot-action=play]')
    await shop()
    await click('[data-service=salvage]')
    await shot('offer')
    await click('[data-service=recycle]')
    await page.waitForSelector('.paid-car')
    assert.equal((await read()).cash, 620)
    assert.equal((await read()).salvage[3], 1)
    assert.equal((await read()).world.player.onFoot, true)
    await shot('unlocked')
    await click('[data-search="0"]')
    await page.waitForSelector('#hud.walking')
    assert.equal((await read()).world.scout, 0)
    await shop()
    await click('[data-search="0"]')
    assert.equal((await read()).world.scout, null)
    await shop()
    const style = mobile ? 13 : 11
    await click('[data-claim="' + style + '"]')
    await page.waitForSelector('#hud:not(.walking)')
    await shot('ride')
    assert.equal((await read()).world.player.style, style)
    await page.reload()
    await click('[data-slot-action=play]')
    await shop()
    assert.equal(
      await page.textContent('.spec-line strong'),
      mobile ? 'Solstice' : 'Kestrel',
    )
    await shot('custom')
    await click('[data-service=salvage]')
    assert.equal(await page.locator('[data-service=recycle]').count(), 0)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
