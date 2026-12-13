import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { Game } from '../src/game.js'
import { bays } from '../src/service.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

mkdirSync('.cache', { recursive: true })
const g = new Game()
g.money = 800
g.relocate({ x: 2400, y: 3520, a: 0 }, false)
for (let i = 0; i < 3; i++) g.alertPolice()
Object.assign(g.p, { x: bays[0].x, y: bays[0].y })
for (let i = 0; i < 40; i++) g.step(1 / 90, new Set())
const saved = JSON.stringify(snapshot(g, null, profile({ cash: g.money })))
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
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/search-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
        animations: 'disabled',
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#pause')
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      saved,
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#chase[data-mode=search]')
    await shot('radar')
    if (mobile) await click('#condition')
    else await page.keyboard.press('r')
    await page.waitForSelector('[data-service=escape]:enabled')
    assert.ok(await page.locator('[data-tone="0"]').isDisabled())
    await click('[data-tone="5"]')
    await shot('shop')
    await click('[data-service=escape]')
    await page.waitForFunction(
      () => document.querySelector('#chaseLabel').textContent === 'Stay unseen',
    )
    await shot('paint')
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    const bought = await read()
    assert.equal(bought.world.player.finish, 5)
    assert.equal(bought.cash, 550)
    assert.ok(bought.world.search.until > 0)
    await page.waitForSelector('#chase', { state: 'hidden' })
    assert.equal(await page.locator('#stars .hot').count(), 0)
    const done = await read()
    assert.ok(!done.world.search)
    assert.equal(done.cash, 550)
    assert.equal(done.world.player.finish, 5)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
