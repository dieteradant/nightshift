import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/joyride', { recursive: true })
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
        path: '.cache/joyride/' + (mobile ? 'mobile-' : '') + name + '.jpg',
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
    const run = () => page.locator('#run').textContent()
    assert.equal(
      await page
        .locator('optgroup[label="Street calls · Your car"] option')
        .count(),
      5,
    )
    const street = mobile ? 'Canal St' : 'Wall St'
    await page.selectOption('#destinations', {
      label: street + ' · Protect your car',
    })
    await step(4)
    assert.match(await run(), /Protect your car/)
    await shot('start')
    const touch = mobile && (await page.context().newCDPSession(page))
    async function hold(down) {
      if (!mobile) return page.keyboard[down ? 'down' : 'up']('Shift')
      const b = await page.locator('[data-key=boost]').boundingBox()
      await touch.send('Input.dispatchTouchEvent', {
        type: down ? 'touchStart' : 'touchEnd',
        touchPoints: down
          ? [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }]
          : [],
      })
    }
    await hold(true)
    await step(3)
    await hold(false)
    await step(26)
    await shot('door')
    await step(20)
    await shot('merge')
    console.log(street, await run(), await page.locator('#task').textContent())
    assert.match(await run(), /Car stolen|Patrol en route|Police stop/)
    if (await page.locator('#horn.report').isVisible()) {
      if (mobile) await click('#horn')
      else await page.keyboard.press('y')
    }
    await step(10)
    await shot('report')
    assert.match(await run(), /Reported|Patrol en route|Police stop/)
    await step(20)
    await shot('chase')
    console.log(street, await run())
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
