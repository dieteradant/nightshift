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
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/shuttle' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) {
      await click('#pause')
      await click('#shuttleMenu')
    } else await page.keyboard.press('u')
    await page.waitForSelector('#shuttle[open]')
    assert.equal(await page.locator('#shuttle article').count(), 3)
    await shot('')
    if (!mobile) {
      await page.keyboard.press('u')
      assert.equal(await page.locator('#shuttle').isVisible(), false)
      await page.keyboard.press('u')
    }
    await click('[data-bus="ride"][data-line="0"]')
    await page.waitForSelector('#hud.bus-duty')
    await shot('-ride')
    await page.waitForFunction(
      () => document.getElementById('carAction').textContent === 'Request stop',
    )
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForFunction(
      () => document.getElementById('carAction').textContent === 'Stay aboard',
    )
    if (mobile) await click('#objective')
    else await page.keyboard.press('u')
    await click('[data-bus="change"]')
    await page.waitForFunction(
      () => document.getElementById('carAction').textContent === 'Exit car',
    )
    await shot('-drive')
    await click('#objective')
    await click('[data-bus="change"]')
    await page.waitForSelector('#hud:not(.bus-duty)')
    await page.keyboard.press('u')
    await click('[data-bus="drive"][data-line="2"]')
    await page.waitForSelector('#hud.bus-duty')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForSelector('#hud:not(.bus-duty)')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'bus OK')
    await page.close()
  }
} finally {
  await browser.close()
}
