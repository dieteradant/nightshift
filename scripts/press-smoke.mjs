import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/press', { recursive: true })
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
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    const shot = (name) =>
      page.screenshot({
        path: '.cache/press/' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    const action = () => (mobile ? click('#hitch') : page.keyboard.press('z'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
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
    await page.selectOption('#destinations', {
      label: 'Hudson Yards · W 35 St · Press',
    })
    await step(13)
    await shot('start')
    assert.match(await page.textContent('#hitchAction'), /Recycle.*346/)
    await action()
    await step(24)
    await shot('lift')
    assert.equal((await read()).world.presses[0].job.style, 3)
    if (mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await manual()
    }
    await step(22)
    await shot('crush')
    await step(26)
    await shot('belt')
    await step(24)
    await shot('bin')
    assert.equal(await page.textContent('#cash'), '346')
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      const b = await page.locator('[data-key="right"]').boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }],
      })
      await step(36)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    } else {
      await page.keyboard.down('d')
      await step(36)
      await page.keyboard.up('d')
    }
    await shot('collect')
    assert.match(await page.textContent('#hitchAction'), /Collect Jump kit/)
    await action()
    await step(16)
    await shot('done')
    const final = await read()
    assert.equal(final.world.presses[0].job, null)
    assert.equal(final.world.power.type, 'jump')
    assert.equal(final.salvage[3], 1)
    assert.equal(final.cash, 346)
    console.log(mobile ? 'touch' : 'desktop', n, 'frames, $346 with jump kit')
    if (!mobile && !process.env.FILM) {
      for (const label of [
        'West Village · West St',
        'Lower East Side · Grand St',
        'DUMBO · Plymouth St',
      ]) {
        await click('#radar')
        await page.selectOption('#destinations', { label: label + ' · Press' })
        await step(8)
        await shot(label.split(' ')[0])
        assert.match(await page.textContent('#hitchAction'), /Recycle/)
      }
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
