import { Game } from '../src/game.js'
import { startGetaway } from '../src/pursuit.js'
import { nearestSite } from '../src/recovery.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/runner', { recursive: true })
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
        path: '.cache/runner/' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
        animations: 'disabled',
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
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
    const press = (key, id) => (mobile ? click(id) : page.keyboard.press(key))
    await press('h', '#vitals')
    await click('[data-page=foot]')
    await shot('menu')
    assert.equal(await page.locator('#sup-foot [data-track]').count(), 3)
    await manual()
    await click('#sup-foot [data-kind=dash]')
    await step(8)
    await shot('route')
    await press('f', '#useCar')
    await step(6)
    const session = mobile && (await page.context().newCDPSession(page))
    async function run(dir) {
      if (mobile) {
        const points = []
        for (const key of dir ? ['boost', dir] : []) {
          const b = await page.locator('[data-key=' + key + ']').boundingBox()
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
        if (!dir)
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          })
      } else if (dir) {
        await page.keyboard.down('Shift')
        await page.keyboard.down('Arrow' + dir[0].toUpperCase() + dir.slice(1))
      } else {
        for (const k of ['Shift', 'ArrowUp', 'ArrowDown'])
          await page.keyboard.up(k)
      }
    }
    await run('up')
    await step(32)
    await shot('approach')
    await step(25)
    await run()
    await step(6)
    await shot('taken')
    assert.ok(await page.locator('#power').isVisible())
    assert.equal((await read()).world.footPower.type, 'dash')
    await press('x', '#power')
    await step(5)
    assert.ok(await page.locator('#power').isDisabled())
    await run('down')
    await step(19)
    await shot('dash')
    await step(10)
    await run()
    await step(5)
    const saved = await read()
    assert.ok(saved.world.footPower.until > 0)
    assert.equal(saved.world.vitals.track, null)
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#power:disabled')
    assert.equal(await page.textContent('#powerName'), 'Quickstep')
    await shot('reload')
    if (!mobile) {
      // Start the other two shots from reproducible checkpoints. The shield
      // is on Seventh Avenue. The getaway begins with Ghost already packed.
      for (const type of ['bubble', 'cloak']) {
        const g = new Game()
        const stealth = type === 'cloak'
        if (stealth) {
          assert.ok(startGetaway(g, 0))
          g.footPower = { type, until: 0 }
          for (let i = 0; i < 170; i++) g.step(1 / 90, new Set())
        } else {
          const site = nearestSite(g, type)
          g.relocate({ ...site, y: site.y + 60 }, true)
          g.vitals.track = site.key
        }
        const setup = await page.addInitScript(
          (state) => localStorage.setItem('nightshift.career.1', state),
          JSON.stringify(snapshot(g, null, profile())),
        )
        await page.reload()
        await setup.dispose()
        await click('[data-slot-action=play]')
        await manual()
        if (!stealth) await run('up')
        await step(stealth ? 9 : 15)
        assert.equal(
          await page.locator('#power').getAttribute('data-kind'),
          type,
        )
        await press('x', '#power')
        if (stealth) await run('down')
        await step(19)
        await shot(type)
        assert.ok(await page.locator('#power').isDisabled())
        assert.equal((await read()).world.footPower.type, type)
        await step(stealth ? 32 : 17)
        await run()
      }
    }
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      n,
      'frames, route, pickup, activation and resume passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
