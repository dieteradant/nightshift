import { Game } from '../src/game.js'
import { districts } from '../src/turf.js'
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
        path: '.cache/partner-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 90,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const g = new Game()
    g.trust[0] = 2
    g.visitCity(districts[1].pit)
    await page.addInitScript(
      (raw) => {
        const key = 'nightshift.career.1'
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
      },
      JSON.stringify(snapshot(g, null, profile(g))),
    )
    const car = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    const call = () =>
      mobile ? click('#backupCall') : page.keyboard.press('q')
    const expect = (label) =>
      page.waitForFunction(
        (label) =>
          document.querySelector('#helpLabel').innerText === label &&
          !document.querySelector('#backupCall').hidden,
        label,
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await click('[data-slot-action=play]')
    await car()
    await expect('Recruit Jules')
    await call()
    await expect('Dismiss Jules')
    await page.waitForFunction(
      () => !document.querySelector('#message').textContent,
    )
    await shot('walk')
    await car()
    await expect('Jules aboard')
    assert.ok(await page.locator('#backupCall').isDisabled())
    await page.reload()
    await click('[data-slot-action=play]')
    await expect('Jules aboard')
    await car()
    await expect('Dismiss Jules')
    await call()
    await expect('Recruit Jules')
    assert.ok(await page.locator('#backupCall').isDisabled())
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
  }
} finally {
  await browser.close()
}
