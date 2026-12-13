import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/road-film', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1100, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(11000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const cdp = await page.context().newCDPSession(page)
    async function hold(key, down) {
      if (!mobile) return page.keyboard[down ? 'down' : 'up'](key)
      const q = await page.locator('#touch [data-key=up]').boundingBox()
      await cdp.send('Input.dispatchTouchEvent', {
        type: down ? 'touchStart' : 'touchEnd',
        touchPoints: down
          ? [{ x: q.x + q.width / 2, y: q.y + q.height / 2, id: 0 }]
          : [],
      })
    }
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    await page.evaluate(() => {
      window.requestAnimationFrame = (f) => {
        window.advance = f
      }
    })
    await page.waitForFunction(() => window.advance != null, null, {
      polling: 100,
    })
    await page.selectOption('#destinations', {
      label: 'William St · Rush hour',
    })
    await hold('w', true)
    const hud = () =>
      page.evaluate(() =>
        ['run', 'task', 'hud'].map((id) =>
          id === 'hud'
            ? document.getElementById(id).className
            : document.getElementById(id).textContent,
        ),
      )
    for (let n = 0; n < 144; n++) {
      await page.evaluate((i) => window.advance(900000 + (i * 1000) / 18), n)
      if (errors.length) throw Error(errors[0])
      if (
        (process.env.FILM && !mobile) ||
        [4, 14, 31, 49, 60, 78, 99, 128].includes(n)
      )
        await page.screenshot({
          path:
            '.cache/road-film/' +
            (mobile ? 'mobile-' : '') +
            String(n).padStart(3, '0') +
            '.jpg',
          quality: 94,
        })
      if (n === 11) {
        await hold('w', false)
        const [run, task] = await hud()
        console.log(mobile ? 'touch' : 'desktop', run, task)
        assert.match(run, /Angry driver/i)
      }
      if (n === 43) {
        if (mobile) await click('#horn')
        else await page.keyboard.press('f')
      }
      if (n === 55) {
        const [run, task, state] = await hud()
        console.log(run, task, state)
        if (mobile) assert.doesNotMatch(run, /Angry driver/i)
        else assert.match(state, /fighting/)
      }
      if (!mobile && n === 63) await hold('Space', true)
      if (!mobile && n === 104) await hold('Space', false)
    }
    const [run, task, state] = await hud()
    assert.doesNotMatch(state, /fighting|street-call/)
    assert.deepEqual(errors, [])
    console.log(run, task, state)
    await page.close()
  }
} finally {
  await browser.close()
}
