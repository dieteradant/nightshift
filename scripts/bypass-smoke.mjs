import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const browser = await chromium.launch()
const film = process.env.FILM
mkdirSync('.cache/sullivan', { recursive: true })
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1100, height: 720 },
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    await click('#audio')
    await click('#radar')
    await page.waitForSelector('#destinations')
    // Advance the actual renderer at fixed intervals even on a slow GPU.
    await page.evaluate(() => {
      const ramp = AudioParam.prototype.linearRampToValueAtTime
      window.tones = []
      AudioParam.prototype.linearRampToValueAtTime = function (hz, t) {
        if (this.defaultValue === 440) window.tones.push(hz)
        return ramp.call(this, hz, t)
      }
      window.requestAnimationFrame = (f) => {
        window.advance = f
      }
    })
    await page.waitForFunction(() => window.advance != null, null, {
      polling: 100,
    })
    await page.selectOption('#destinations', { label: 'Sullivan St · SoHo' })
    for (let n = 0; n < 192; n++) {
      await page.evaluate((n) => window.advance(900000 + (n * 1000) / 18), n)
      if ((film && !mobile) || [31, 90, 110, 156].includes(n))
        await page.screenshot({
          path:
            '.cache/sullivan/' +
            (mobile ? 'mobile-' : '') +
            String(n).padStart(3, '0') +
            '.jpg',
          quality: 92,
          timeout: 14000,
        })
    }
    const tones = await page.evaluate(() => window.tones)
    console.log(
      mobile ? 'touch' : 'desktop',
      tones.filter((f) => f === 290 || f === 362.5),
    )
    assert.deepEqual(errors, [])
    assert.ok(tones.includes(290) && tones.includes(362.5))
    await page.close()
  }
} finally {
  await browser.close()
}
