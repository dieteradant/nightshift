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
        path: '.cache/yard-' + (mobile ? 'm' : 'd') + n + '.jpg',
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
    await act('yard')
    const use = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    const hitch = () => (mobile ? click('#hitch') : page.keyboard.press('z'))
    const ready = () => page.waitForSelector('#hitch.ready')
    const attached = () =>
      page.waitForFunction(
        () => document.querySelector('#hitchAction').textContent === 'Unhitch',
      )
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Enter truck',
    )
    await shot('foot')
    await use()
    await page.waitForSelector('#hitch:visible')
    await shot('cab')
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
    await hold(
      'down',
      () =>
        document.querySelector('#hitch.ready') &&
        Number(document.querySelector('#digits').dataset.speed) === 0,
    )
    await shot('pin')
    await hitch()
    await attached()
    await shot('rig')
    if (!mobile) {
      await page.reload()
      await click('[data-slot-action="play"]')
      await attached()
    }
    await hitch()
    await ready()
    await use()
    await page.waitForSelector('#hitch', { state: 'hidden' })
    await use()
    await ready()
    await hitch()
    await attached()
    await hold(
      'up',
      () => Number(document.querySelector('#digits').dataset.speed) > 18,
    )
    await shot('move')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'free haul OK')
    await page.close()
  }
} finally {
  await browser.close()
}
