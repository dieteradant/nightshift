import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { Game } from '../src/game.js'
import { profile, settle, contracts } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import { bouts } from '../src/bouts.js'
import assert from 'node:assert/strict'
mkdirSync('.cache', { recursive: true })
const f = profile(),
  g = new Game()
for (const i of [0, 1])
  settle(f, { i, job: contracts[i], result: { success: true, elapsed: 940 } })
g.trust = f.trust
g.grudges = f.grudges
g.money = f.cash
g.turf = f.turf
g.radio = f.radio
g.relocate({ ...bouts[2], a: 0 }, false)
const up = new Set(['up'])
for (let n = 0; n < 185; n++) g.step(1 / 90, up)
assert.equal(g.tail.team, 1)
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
    page.setDefaultTimeout(75000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await page.addInitScript(
      (raw) => {
        if (!localStorage.getItem('nightshift.career.1'))
          localStorage.setItem('nightshift.career.1', raw)
      },
      JSON.stringify(snapshot(g, null, f)),
    )
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    const shot = (name) =>
      page.screenshot({
        path: '.cache/crew-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await click('[data-slot-action=play]')
    await page.waitForSelector('#backupCall:enabled')
    await shot('tail')
    if (mobile) await click('#backupCall')
    else await page.keyboard.press('q')
    await page.waitForSelector('#backupCall:disabled')
    await page.waitForSelector('#helpLabel:text("Drawing one away")')
    await shot('backup')
    await click('#pause')
    const saved = await read()
    assert.deepEqual(saved.world.drivers.backup.mark, [0, 0])
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#helpLabel:text("Drawing one away")')
    await page.waitForSelector('#rivalDrive', { state: 'hidden' })
    await click('#pause')
    const after = await read()
    assert.equal(after.world.drivers.tail, null)
    assert.equal(after.cash, f.cash)
    assert.ok(after.world.drivers.backupReady > 89)
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      'crew chase, backup, reload and escape passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
