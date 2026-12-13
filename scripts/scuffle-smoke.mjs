import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/scuffle', { recursive: true })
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
        path: '.cache/scuffle/' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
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
    await page.selectOption('#destinations', { label: 'Broadway · W 42nd St' })
    await step(8)
    await shot('corner')
    const button = page.locator('[data-key=brake]')
    assert.equal(await button.textContent(), 'Punch')
    const session = mobile && (await page.context().newCDPSession(page))
    async function hold(down) {
      if (!mobile) return page.keyboard[down ? 'down' : 'up']('Space')
      const b = await button.boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: down ? 'touchStart' : 'touchEnd',
        touchPoints: down
          ? [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }]
          : [],
      })
    }
    await hold(true)
    await step(2)
    await shot('hit')
    const first = (await read()).world
    assert.ok(first.fight?.walker)
    assert.equal(first.fight.actors[0].health, 38)
    assert.ok(first.runners.length)
    await hold(false)
    await step(5)
    await shot('fight')
    if (mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await manual()
      await step(1)
      assert.ok(await page.locator('#stamina').isVisible())
    }
    await hold(true)
    await step(14)
    await hold(false)
    await shot('down')
    await step(16)
    await shot('police')
    const state = (await read()).world
    assert.equal(state.fight, null)
    assert.ok(state.responders.length)
    await step(25)
    await shot('arrival')
    await step(32)
    await shot('medic')
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      n,
      'frames,',
      first.runners.length,
      'bystanders, fight, police and ambulance',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
