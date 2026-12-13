import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

mkdirSync('.cache/cab-film', { recursive: true })
const browser = await chromium.launch()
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
      console.error(e.message, e.stack?.slice(0, 200))
    })
    page.setDefaultTimeout(7500)
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const op = (s) => click('[data-cab="' + s + '"]')
    const shot = (s) =>
      page.screenshot({
        path: '.cache/cab-film/' + (mobile ? 'mobile-' : '') + s + '.jpg',
        quality: 92,
        timeout: 14000,
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) {
      await click('#pause')
      await click('#taxiMenu')
    } else await page.keyboard.press('t')
    await op('ride')
    await shot('menu')
    await op('area/0')
    await shot('choices')
    const dest = await page.locator('[data-cab="ride/0"] b').innerText()
    await page.evaluate(() => {
      window.requestAnimationFrame = (f) => {
        window.advance = f
      }
    })
    await page.waitForFunction(() => window.advance != null, null, {
      polling: 100,
    })
    await op('ride/0')
    let boarded = false,
      arrived = 0
    for (let n = 0; n < 990; n++) {
      await page.evaluate((n) => window.advance(900000 + (n * 1000) / 18), n)
      if (errors.length) throw Error(errors[0])
      if ((process.env.FILM && !mobile) || [1, 26, 63, 148, 259].includes(n))
        await shot(String(n).padStart(3, '0'))
      if (n % 9) continue
      const [state, task, action] = await page.evaluate(() =>
        ['hud', 'task', 'carAction'].map((k) =>
          k === 'hud'
            ? document.getElementById(k).className
            : document.getElementById(k).textContent,
        ),
      )
      if (!n) console.log('pickup', state, task, action, dest)
      if (state.includes('bus-ride') && !boarded) {
        console.log('riding', n, task, action)
        assert.equal(task, dest)
        boarded = true
        if (mobile) {
          await click('#objective')
          await op('resume')
          await click('#useCar')
        }
      }
      if (boarded && !state.includes('bus-ride')) {
        if (!arrived) {
          arrived = n
          console.log('alighted', n, task, action)
          await shot('arrival')
        }
        if (n - arrived > 36) break
      }
    }
    assert.ok(boarded && arrived)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
