import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { Game } from '../src/game.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { visitTheft } from '../src/encounters.js'
import { reportTheft } from '../src/street-response.js'
mkdirSync('.cache', { recursive: true })
const game = new Game()
visitTheft(game, 3)
const keys = new Set(['boost'])
const r = game.encounters.active
while (r.stage !== 'drive') game.step(1 / 90, keys)
const save = () => JSON.stringify(snapshot(game, null, profile()))
const theft = save()
reportTheft(game)
for (let i = 0; i < 480 && r.response.phase !== 'held'; i++)
  game.step(1 / 90, keys)
assert.equal(r.response.phase, 'held')
const c = r.car
Object.assign(game.p, {
  x: c.x + 24 * Math.cos(c.a),
  y: c.y + 24 * Math.sin(c.a),
})
assert.equal(game.targetCar, c)
const held = save()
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
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/response-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
        animations: 'disabled',
      })
    const use = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    async function load(data) {
      await click('#pause')
      await page.evaluate(
        (d) => localStorage.setItem('nightshift.career.1', d),
        data,
      )
      await page.reload()
      await click('[data-slot-action=play]')
    }
    await load(theft)

    await page.waitForSelector('#horn.report:visible')
    if (mobile) await click('#horn')
    else await page.keyboard.press('y')
    await page.locator('#run', { hasText: 'Patrol en route' }).waitFor()
    await shot('pursuit')
    await page.locator('#run', { hasText: 'Police stop' }).waitFor()
    await page.waitForTimeout(1400)
    await shot('stopped')
    await load(held)
    await page.locator('#carAction', { hasText: 'Recover car' }).waitFor()
    await use()
    await page.locator('#task', { hasText: 'mint ring' }).waitFor()
    await shot('recovered')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Keyboard passed')
    await page.close()
  }
} finally {
  await browser.close()
}
