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
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    page.setDefaultTimeout(75000)
    const shot = (name) =>
      page.screenshot({
        path: '.cache/bout-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const act = (op) => click('[data-act="' + op + '"]')
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) await click('#turfBadge')
    else await page.keyboard.press('g')
    await act('circuit')
    await act('zone2')
    await shot('menu')
    await act('bout')
    await page.waitForSelector('#hud.in-bout')
    await shot('start')
    const session = await page.context().newCDPSession(page)
    const hold = async () => {
      if (!mobile) return page.keyboard.down('Space')
      const btn = page.locator('[data-key=brake]')
      assert.equal(await btn.innerText(), 'Punch')
      const b = await btn.boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }],
      })
    }
    await hold()
    await page.waitForFunction(() =>
      document.querySelector('#run')?.textContent.includes('2/2'),
    )
    await shot('round')
    if (!mobile) {
      await page.keyboard.up('Space')
      await page.keyboard.press('j')
      await page.waitForSelector('[data-act=resume]')
      assert.equal((await read()).world.run.step, 1)
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.in-bout')
      await hold()
    }
    await page.waitForSelector('.payout')
    if (mobile)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    else await page.keyboard.up('Space')
    assert.equal(await page.textContent('.payout'), '+$600')
    await shot('win')
    await act('leave')
    await page.waitForSelector('#hud:not(.in-job)')
    assert.equal((await read()).cash, 600)
    assert.ok((await read()).bouts[2] > 0)
    assert.equal((await read()).trust[1], 1)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
