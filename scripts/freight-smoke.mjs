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
      offline: true,
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    const shot = (n) =>
      page.screenshot({
        path: '.cache/haul-' + (mobile ? 'm' : 'd') + n + '.jpg',
        quality: 94,
      })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const act = (id) => click('[data-act="' + id + '"]')
    const open = () =>
      mobile ? click('#dispatchButton') : page.keyboard.press('j')
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await open()
    await act('freight')
    await shot('menu')
    assert.equal(await page.locator('.manifest .ticket').count(), 3)
    await act('load0')
    await page.waitForFunction(() =>
      document.querySelector('#task').textContent.includes('hitch'),
    )
    await shot('0')
    async function hold(key, until) {
      if (mobile) {
        const rect = await page
          .locator('[data-key="' + key + '"]')
          .boundingBox()
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [
            { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
          ],
        })
      } else await page.keyboard.down(key === 'down' ? 's' : 'w')
      await page.waitForFunction(until)
      if (mobile)
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      else await page.keyboard.up(key === 'down' ? 's' : 'w')
    }
    const session = await page.context().newCDPSession(page)
    await hold('down', () =>
      document.querySelector('#task').textContent.includes('Sixth'),
    )
    await hold(
      'up',
      () => Number(document.querySelector('#digits').dataset.speed) > 24,
    )
    await shot('1')
    await open()
    await page.waitForSelector('[data-act="resume"]')
    if (!mobile) {
      await act('resume')
      await page.reload()
      await click('[data-slot-action="play"]')
      await page.waitForFunction(() =>
        document.querySelector('#run').textContent.includes('Freight'),
      )
      await open()
    }
    await act('load0')
    await page.waitForFunction(() =>
      document.querySelector('#task').textContent.includes('hitch'),
    )
    await open()
    await act('leave')
    assert.ok(!(await page.locator('#run').textContent()).includes('Freight'))
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'freight OK')
    await page.close()
  }
} finally {
  await browser.close()
}
