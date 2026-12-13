import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { Game } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import assert from 'node:assert/strict'
mkdirSync('.cache/pockets', { recursive: true })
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
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/pockets/' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const g = new Game()
    g.money = 980
    await page.evaluate(
      (data) => localStorage.setItem('nightshift.career.1', data),
      JSON.stringify(snapshot(g, null, profile({ cash: g.money }))),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await click('#radar')
    let n = 0
    const pauseFrames = async () => {
      await page.evaluate(() => {
        window.requestAnimationFrame = (f) => {
          window.advance = f
        }
      })
      await page.waitForFunction(() => window.advance != null, null, {
        polling: 100,
      })
    }
    const step = async (count) => {
      for (let i = 0; i < count; i++) {
        await page.evaluate(
          (n) => window.advance(900000 + (n * 1000) / 15),
          n++,
        )
        if (process.env.FILM && !mobile)
          await shot(String(n - 1).padStart(3, '0'))
        assert.deepEqual(errors, [])
      }
    }
    await pauseFrames()
    const session = await page.context().newCDPSession(page)
    const hold = async (keys) => {
      if (!mobile) {
        for (const k of keys) await page.keyboard.down(k)
        return
      }
      const points = []
      for (const k of keys) {
        const sel = { w: 'up', Space: 'brake', ShiftLeft: 'boost' }[k]
        const b = await page.locator('[data-key="' + sel + '"]').boundingBox()
        assert.ok(b, sel)
        points.push({
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          id: points.length + 1,
        })
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: points,
        })
      }
    }
    const lift = async () => {
      if (!mobile) {
        for (const key of ['w', 'Space', 'ShiftLeft'])
          await page.keyboard.up(key)
        return
      }
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    await page.selectOption('#destinations', {
      label: 'Eighth Avenue · Wallet',
    })
    await step(9)
    await shot('warning')
    assert.match(await page.textContent('#task'), /guard/i)
    await hold(['ShiftLeft'])
    await step(2)
    await lift()
    await step(42)
    assert.equal(await page.textContent('#cash'), '882')
    assert.equal((await read()).world.encounters.active.amount, 98)
    await shot('snatch')
    if (mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await pauseFrames()
      await step(2)
      assert.equal(await page.textContent('#cash'), '882')
    }
    await hold(['w', 'Space'])
    await step(58)
    await lift()
    await step(6)
    await shot('recovered')
    assert.equal(await page.textContent('#cash'), '980')
    assert.equal((await read()).world.encounters.active, null)
    assert.equal((await read()).world.encounters.refunded, 98)
    await click('#radar')
    await page.selectOption('#destinations', { label: 'Times Square · Wallet' })
    await step(3)
    await hold(['Space'])
    await step(26)
    await lift()
    await step(5)
    await shot('safe')
    assert.equal(await page.textContent('#cash'), '980')
    assert.equal((await read()).world.encounters.active, null)
    assert.match(await page.textContent('#message'), /safe/)
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      n,
      'frames, $98 recovered and next theft guarded',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
