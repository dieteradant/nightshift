import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/parking', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: !process.env.GAME_URL,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1100, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/parking/' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    await page.goto(
      process.env.GAME_URL ||
        new URL('../Nightshift.html', import.meta.url).href,
    )
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    const manual = async () => {
      await page.evaluate(() => {
        window.requestAnimationFrame = (f) => {
          window.advance = f
        }
      })
      await page.waitForFunction(() => window.advance != null, null, {
        polling: 100,
      })
    }
    await manual()
    let n = 0
    async function step(count) {
      for (let i = 0; i < count; i++) {
        await page.evaluate(
          (n) => window.advance(900000 + (n * 1000) / 15),
          n++,
        )
        if (!mobile && process.env.FILM)
          await shot(String(n - 1).padStart(3, '0'))
        assert.deepEqual(errors, [])
      }
    }
    const options = page.locator(
      'optgroup[label="Street views · On foot"] option',
    )
    assert.equal(
      (await options.allTextContents()).filter((t) =>
        t.includes('Curb parking'),
      ).length,
      3,
    )
    const street = mobile ? 'Gold St' : 'E Broadway'
    await page.selectOption('#destinations', {
      label: street + ' · Curb parking',
    })
    await step(8)
    await shot('approach')
    await step(35)
    await shot('entering')
    await step(25)
    await shot('parked')
    await step(44)
    await shot('walking')
    console.log(street, await page.locator('#carAction').textContent())
    assert.ok(await page.locator('#useCar').isVisible())
    if (mobile) {
      await click('#useCar')
      await step(10)
      await shot('taken')
      assert.equal(await page.locator('#carAction').textContent(), 'Exit car')
    } else {
      await step(54)
      await shot('returning')
      await step(16)
      await shot('boarding')
      await step(23)
      await shot('leaving')
      await step(37)
      await shot('traffic')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
