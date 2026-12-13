import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const shot = (name) =>
      page.screenshot({
        path: '.cache/jumps' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    const wait = (s) => page.waitForSelector(s)
    const open = async () => {
      if (mobile) {
        await click('#pause')
        await click('#reelMenu')
      } else await page.keyboard.press('v')
      await wait('#reels[open]')
    }
    const save = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await wait('#task:not(:empty)')
    await open()
    assert.ok(await page.isDisabled('[data-trial]'))
    await click('[data-jumps]')
    assert.equal(await page.locator('[data-jump]').count(), 9)
    await shot('-board')
    await click('[data-reels]')
    await click('[data-jumps]')
    await click('[data-jump="0"]')
    await wait('#jumpHud[data-phase=approach]')
    await shot('-start')
    const cdp = await page.context().newCDPSession(page)
    if (!mobile) {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
    } else {
      const touchPoints = []
      for (const key of ['up', 'boost']) {
        const q = await page.locator('[data-key="' + key + '"]').boundingBox()
        touchPoints.push({
          x: q.x + q.width / 2,
          y: q.y + q.height / 2,
          id: touchPoints.length,
        })
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints,
      })
    }
    await wait('#jumpHud:is([data-phase=climb],[data-phase=flight])')
    await shot('-air')
    await wait('#jumpHud[data-phase=result]')
    if (mobile)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    else {
      await page.keyboard.up('Shift')
      await page.keyboard.up('w')
    }
    console.log(
      mobile ? 'touch' : 'desktop',
      await page.locator('#jumpInfo').textContent(),
    )
    await shot('-result')
    const data = await save()
    assert.ok(data.jumps[0] >= 450)
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#task:not(:empty)')
    await open()
    await click('[data-jumps]')
    assert.equal(await page.locator('[data-jump="0"]').textContent(), 'Retry')
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
