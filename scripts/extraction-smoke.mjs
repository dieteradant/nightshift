import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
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
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.setDefaultTimeout(75000)
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/aid-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    await page.selectOption('#destinations', { label: 'Eighth Ave · $425' })
    await page.waitForSelector('#hud.street-call.walking')
    await shot('start')
    const finish = async () => {
      await page.waitForSelector('#hud.extract.carrying')
      await shot('carry')
      await page.waitForFunction(
        () => document.querySelector('#cash').textContent === '425',
      )
    }
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      const touchPoints = []
      for (const key of ['brake', 'up']) {
        const b = await page.locator('[data-key="' + key + '"]').boundingBox()
        touchPoints.push({
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          id: touchPoints.length + 1,
        })
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints,
        })
      }
      await finish()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    } else {
      await page.keyboard.down('Space')
      await page.keyboard.down('w')
      await finish()
      await page.keyboard.up('w')
      await page.keyboard.up('Space')
    }
    await shot('safe')
    assert.equal((await read()).world.encounters.saved, 1)
    assert.equal((await read()).world.encounters.active, null)
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem('nightshift.career.1')).world.bursts
          ?.length,
    )
    await shot('burst')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'rescue and fire OK')
    await page.close()
  }
} finally {
  await browser.close()
}
