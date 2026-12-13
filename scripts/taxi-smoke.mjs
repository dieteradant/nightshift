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
        path: '.cache/taxi' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) {
      await click('#pause')
      await click('#taxiMenu')
    } else await page.keyboard.press('t')
    await page.waitForSelector('#taxi[open]', { timeout: 8000 })
    assert.equal(await page.locator('#taxi .fare').count(), 3)
    await shot('')
    await click(mobile ? '[data-cab="1"]' : '[data-cab="0"]')
    await page.waitForSelector('#hud.on-duty')
    await shot('-ride')
    assert.ok(await page.locator('#condition').isDisabled())
    if (!mobile) {
      await page.keyboard.press('c')
      await page.keyboard.press('r')
      assert.equal(await page.locator('#shop').isVisible(), false)
      await page.keyboard.press('Tab')
      assert.ok(await page.locator('#park').isDisabled())
      await page.keyboard.press('Escape')
      await page.keyboard.press('t')
    } else await click('#objective')
    await click('[data-cab="end"]')
    await page.waitForSelector('#hud:not(.on-duty)')
    await page.keyboard.press('t')
    await page.waitForSelector('#taxi[open]', { timeout: 8000 })
    assert.equal(await page.locator('#cab-title').textContent(), 'Local fares')
    await click('[data-cab="0"]')
    await page.waitForSelector('#hud.on-duty')
    await page.keyboard.press('f')
    await page.waitForSelector('#hud:not(.on-duty)')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'taxi OK')
    await page.close()
  }
} finally {
  await browser.close()
}
