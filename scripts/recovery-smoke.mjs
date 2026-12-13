import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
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
    page.setDefaultTimeout(60000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const shot = (name) =>
      page.screenshot({
        path: '.cache/health' + (mobile ? '-mobile' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    // Keep the driver's door clear for the input test, independent of frame rate.
    const start = new Game()
    start.playing = true
    start.traffic = start.traffic.filter((c) => !c.diagonal)
    await page.addInitScript(
      (s) => {
        if (!localStorage.getItem('nightshift.career.1'))
          localStorage.setItem('nightshift.career.1', s)
      },
      JSON.stringify(snapshot(start, null, profile())),
    )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await click('[data-slot-action=play]')
    await page.waitForSelector('#task:not(:empty)')
    await shot('-hud')
    if (mobile) await click('#vitals')
    else await page.keyboard.press('h')
    await page.waitForSelector('#supplies[open]')
    await shot('-finder')
    await click('[data-kind=armor]')
    await page.waitForFunction(() =>
      document.querySelector('#run').textContent.includes('Body armor'),
    )
    await shot('')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForSelector('#hud.walking')
    await page.keyboard.down('a')
    await page.waitForFunction(
      () => Number(document.querySelector('#v-armor').textContent) > 0,
    )
    await page.keyboard.up('a')
    assert.equal(await page.textContent('#v-armor'), '50')
    await shot('-collected')
    if (!mobile) {
      const game = new Game()
      game.vitals.lives = game.vitals.health = 0
      game.playing = true
      const save = snapshot(game, null, profile({ cash: 250 }))
      await page.addInitScript(
        (s) => localStorage.setItem('nightshift.career.1', s),
        JSON.stringify(save),
      )
      await page.reload()
      await page.waitForSelector('#freshShift')
      await page.keyboard.press('Escape')
      await click('#recoverShift')
      await click('button.corner[data-slot-action=close]')
      await click('#freshShift')
      await page.waitForFunction(
        () => document.querySelector('#v-life').textContent === '3',
      )
      assert.equal(await page.textContent('#cash'), '250')
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
