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
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    await page.addInitScript(() =>
      localStorage.setItem(
        'nightshift.career.1',
        JSON.stringify({ cash: 750 }),
      ),
    )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const shop = () => (mobile ? click('#condition') : page.keyboard.press('r'))
    const close = () =>
      mobile ? click('[data-service="close"]') : page.keyboard.press('Escape')
    const shot = (n) =>
      page.screenshot({
        path: '.cache/service-' + (mobile ? 'm' : 'd') + n + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    await shot('hud')
    await shop()
    await page.waitForSelector('[data-service="route"]')
    await shot('route')
    await click('[data-service="route"]')
    await page.waitForFunction(
      () => document.querySelector('#run').textContent === 'Motor Works',
    )
    await click('#radar')
    await page.selectOption('#destinations', { label: 'Wall St · Service' })
    await page.waitForSelector('#menu', { state: 'hidden' })
    await page.waitForFunction(() =>
      document.querySelector('#condition').textContent.includes('Service'),
    )
    await shot('bay')
    await shop()
    await click('[data-tone="3"]')
    await shot('shop')
    await click('[data-service="paint"]')
    assert.equal(await page.textContent('.shop-head strong'), '$625')
    assert.ok(await page.isDisabled('[data-service="paint"]'))
    await close()
    await page.waitForSelector('#shop', { state: 'hidden' })
    await page.waitForFunction(
      () => document.querySelector('#cash').textContent === '625',
    )
    await shot('paint')
    await shop()
    assert.equal(await page.textContent('#finishName'), 'Lagoon')
    await close()
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
