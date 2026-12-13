import { Game } from '../src/game.js'
import { visitTheft } from '../src/encounters.js'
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
        path: '.cache/theft-' + (mobile ? 'mobile-' : '') + name + '.jpg',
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
    await page.selectOption('#destinations', { label: 'Wall St · $650' })
    await page.waitForSelector('#hud.auto-call.walking')
    await shot('start')
    const restore = async (g) => {
      await click('#pause')
      await page.evaluate(
        (data) => localStorage.setItem('nightshift.career.1', data),
        JSON.stringify(snapshot(g, null, profile())),
      )
      await page.reload()
      await click('[data-slot-action=play]')
    }
    const g = new Game()
    assert.ok(visitTheft(g, 0))
    const r = g.encounters.active
    for (let n = 0; n < 450 && r.stage !== 'drive'; n++)
      g.step(1 / 90, new Set(['boost']))
    assert.equal(r.stage, 'drive')
    g.p.x = r.car.x + 35 * Math.sin(r.car.a)
    g.p.y = r.car.y - 35 * Math.cos(r.car.a)
    await restore(g)
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Recover car',
    )
    await shot('intercept')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForSelector('#hud.auto-call.carrying:not(.walking)')
    await shot('choice')
    assert.equal((await read()).world.encounters.active.stage, 'return')
    if (mobile) await click('#keepBag')
    else await page.keyboard.press('b')
    await page.waitForSelector('#hud:not(.street-call)')
    assert.equal((await read()).world.encounters.active, null)
    const h = new Game()
    const c = h.traffic.find((c) => c.spawnId === 29)
    h.relocate({ x: c.x - 20, y: c.y, a: 0 }, true)
    h.takeCar(c)
    assert.ok(h.reclaim)
    await restore(h)
    await page.waitForSelector('#horn:visible')
    if (mobile) await click('#horn')
    else {
      await page.keyboard.press('m')
      await page.keyboard.press('y')
    }
    await page.waitForSelector('#hud:not(.street-call):not(.walking)')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
