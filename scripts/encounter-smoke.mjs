import { Game } from '../src/game.js'
import { visitScene } from '../src/encounters.js'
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
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.setDefaultTimeout(75000)
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/call-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    await page.selectOption('#destinations', { label: 'Eighth Avenue · $350' })
    await page.waitForSelector('#hud.street-call.walking')
    await shot('start')
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      const touchPoints = []
      for (const key of ['brake', 'up']) {
        const b = await page.locator('[data-key="' + key + '"]').boundingBox()
        touchPoints.push({
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          id: touchPoints.length + 1,
        })
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints,
        })
      }
      await page.waitForSelector('#keepBag:visible')
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    } else {
      await page.keyboard.down('Space')
      await page.keyboard.down('w')
      await page.waitForSelector('#keepBag:visible')
      await page.keyboard.up('w')
      await page.keyboard.up('Space')
    }
    await shot('choice')
    assert.equal((await read()).world.encounters.active.stage, 'return')
    if (mobile) {
      await click('#keepBag')
      await page.waitForFunction(
        () => document.querySelector('#cash').textContent === '650',
      )
      assert.equal((await read()).world.encounters.kept, 1)
      await shot('wanted')
    } else {
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#keepBag:visible')
      await page.keyboard.down('Space')
      await page.keyboard.down('s')
      await page.waitForFunction(
        () => document.querySelector('#cash').textContent === '350',
      )
      await page.keyboard.up('s')
      await page.keyboard.up('Space')
      assert.equal((await read()).world.encounters.returned, 1)
      await shot('return')
    }
    assert.equal((await read()).world.encounters.active, null)
    if (!mobile) {
      // Resume at the front of a stopped getaway car on Wall Street.
      await click('#pause')
      const g = new Game()
      assert.ok(visitScene(g, 2))
      const run = g.encounters.active
      for (let f = 0; f < 1250 && run.stage !== 'drive'; f++)
        g.step(1 / 90, new Set(['boost']))
      assert.equal(run.stage, 'drive')
      const car = run.car
      g.p.x = car.x + 35 * Math.sin(car.a)
      g.p.y = car.y - 35 * Math.cos(car.a)
      await page.evaluate(
        (data) => localStorage.setItem('nightshift.career.1', data),
        JSON.stringify(snapshot(g, null, profile())),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForFunction(
        () =>
          document.querySelector('#carAction').textContent === 'Intercept car',
      )
      await shot('intercept')
      await page.keyboard.press('f')
      await page.waitForSelector('#hud.carrying:not(.walking)')
      assert.equal((await read()).world.player.style, car.style)
      assert.equal((await read()).world.encounters.active.car, null)
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
