import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const browser = await chromium.launch()
const film = process.env.FILM
mkdirSync('.cache/midtown-film', { recursive: true })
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
    await page.locator('#radar')[mobile ? 'tap' : 'click']()
    await page.waitForSelector('#destinations')
    await page.evaluate(() => {
      window.requestAnimationFrame = (f) => {
        window.advance = f
      }
    })
    await page.waitForFunction(() => window.advance != null, null, {
      polling: 100,
    })
    await page.selectOption('#destinations', {
      label: 'Seventh Ave · W 48th St',
    })
    for (let n = 0; n < 198; n++) {
      await page.evaluate((n) => window.advance(900000 + (n * 1000) / 18), n)
      if ((film && !mobile) || [1, 74, 98, 108, 124, 170, 197].includes(n))
        await page.screenshot({
          path:
            '.cache/midtown-film/' +
            (mobile ? 'mobile-' : '') +
            String(n).padStart(3, '0') +
            '.jpg',
          quality: 94,
          timeout: 14000,
        })
    }
    const task = await page.locator('#task').innerText()
    console.log(mobile ? 'touch' : 'desktop', task)
    assert.deepEqual(errors, [])
    assert.match(task, /Seventh Ave · W 48th St/)
    await page.locator('#radar')[mobile ? 'tap' : 'click']()
    await page.selectOption('#destinations', {
      label: 'Central Park West · W 79th St',
    })
    await page.evaluate(() => window.advance(912000))
    assert.match(
      await page.locator('#task').innerText(),
      /Central Park West · W 79th St/,
    )
    await page.screenshot({
      path: '.cache/midtown-film/' + (mobile ? 'mobile-' : '') + 'park.jpg',
      quality: 94,
    })
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
