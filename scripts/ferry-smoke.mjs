import { Game } from '../src/game.js'
import { boardFerry, tickFerry } from '../src/ferry.js'
import { underSpan } from '../src/island.js'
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
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
      offline: true,
    })
    const errors = []
    page.setDefaultTimeout(90000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/ferry' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) {
      await click('#pause')
      await click('#ferryMenu')
    } else await page.keyboard.press('i')
    await page.waitForSelector('#shuttle[open]')
    assert.equal(await page.locator('#shuttle article').count(), 6)
    await shot('-menu')
    await click('article[data-line="0"] [data-boat=ride]')
    await page.waitForSelector('#hud.passenger')
    await shot('-pier')
    await page.waitForFunction(
      () => document.getElementById('carAction').textContent === 'Request stop',
    )
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForFunction(
      () => document.getElementById('carAction').textContent === 'Stay aboard',
    )
    await shot('-ride')
    if (mobile) await click('#ferryOptions')
    else await page.keyboard.press('i')
    await click('[data-boat=helm]')
    await page.waitForSelector('#hud.on-ferry:not(.passenger)')
    await shot('-helm')
    await click('#objective')
    await click('[data-boat=quit]')
    await page.waitForSelector('#hud.walking:not(.on-ferry)')
    assert.equal(await page.locator('#carAction').textContent(), 'Board boat')
    await click('#ferryOptions')
    await click('article[data-line="1"] [data-boat=pilot]')
    await page.waitForSelector('#hud.on-ferry:not(.passenger)')
    await shot('-pilot')
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#hud.on-ferry:not(.passenger)')
    assert.match(await page.textContent('#run'), /^F2/)
    if (!mobile) {
      await click('#pause')
      const g = new Game()
      assert.ok(boardFerry(g, 1, true))
      for (let i = 0; i < 2400 && !underSpan(g.p); i++) {
        g.clock += 1 / 90
        tickFerry(g, 1 / 90, new Set())
      }
      assert.ok(underSpan(g.p))
      await page.evaluate(
        (data) => localStorage.setItem('nightshift.career.1', data),
        JSON.stringify(snapshot(g, null, profile())),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.passenger')
      await shot('-bridge')
      assert.match(await page.textContent('#street'), /Brooklyn Bridge/)
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
