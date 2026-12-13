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
        path: '.cache/curb' + (mobile ? '-m' : '') + name + '.jpg',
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
    await shot('-menu')
    const action = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    const label = (name) =>
      page.waitForFunction(
        (name) => document.querySelector('#carAction').textContent === name,
        name,
      )
    await click('[data-bus="curb"][data-line="0"]')
    await page.waitForSelector('#hud.walking')
    await label('Wait for N1')
    await action()
    await page.waitForSelector('#hud.bus-ride')
    await action()
    await page.waitForSelector('#hud.walking')
    await label('Board N1')
    await action()
    await label('Request stop')
    await action()
    await label('Stay aboard')
    await shot('-ride')
    await click('#pause')
    await page.reload()
    await click('[data-slot-action=play]')
    await label('Stay aboard')
    await page.waitForSelector('#hud.walking')
    await label('Board N1')
    await shot('-pine')
    await label('Wait for N1')
    await action()
    await label('Stop waiting')
    await action()
    await label('Wait for N1')
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      'wait, board, step off, reboard, save, request and cancel OK',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
