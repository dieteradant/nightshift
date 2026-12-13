import { Game } from '../src/game.js'
import { startCall } from '../src/medic.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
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
    page.setDefaultTimeout(75000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const shot = (name) =>
      page.screenshot({
        path: '.cache/fire-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 90,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const act = (op) => click('[data-act=' + op + ']')
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    if (!mobile) await click('#audio')
    if (mobile) await click('#dispatchButton')
    else await page.keyboard.press('j')
    await act('rescue')
    assert.equal(await page.locator('.rescue-list button').count(), 4)
    await act('fire')
    await shot('offers')
    await act(mobile ? 'call7' : 'call5')
    await page.waitForSelector('#hud.fire-call')
    await shot('pickup')
    const toggle = () => (mobile ? click('#siren') : page.keyboard.press('l'))
    await toggle()
    await page.waitForSelector('#siren[aria-pressed=false]')
    await toggle()
    await page.waitForSelector('#siren[aria-pressed=true]')
    await click('#objective')
    await page.waitForSelector('[data-act=endCall]')
    await shot('status')
    if (!mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.fire-call')
      await page.keyboard.press('j')
    }
    await act('endCall')
    await page.waitForSelector('#hud:not(.on-call)')
    assert.equal(await page.innerText('#cash'), '0')

    // Resume in hose range of the last Orchard Street wreck.
    await click('#pause')
    const g = new Game()
    assert.ok(startCall(g, 4))
    g.firesOut = g.rescue.step = 1
    g.rescue.hold = 0.15
    const q = g.goal,
      road = q.road
    Object.assign(g.p, {
      x: q.x - road.dx * 94 + road.dy * 31,
      y: q.y - road.dy * 94 - road.dx * 31,
      a: q.a,
    })
    g.invincible = 2
    await page.evaluate(
      (raw) => localStorage.setItem('nightshift.career.1', raw),
      JSON.stringify(snapshot(g, null, profile())),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#hud.fire-call')
    const session = await page.context().newCDPSession(page)
    if (mobile) {
      const btn = page.locator('[data-key=brake]')
      assert.equal(await btn.innerText(), 'Spray')
      const b = await btn.boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }],
      })
    } else await page.keyboard.down('Space')
    await page.waitForFunction(() =>
      document.querySelector('#task').innerText.includes('Cooling'),
    )
    await shot('spray')
    await page.waitForFunction(
      () => document.querySelector('#cash')?.textContent === '420',
    )
    if (mobile)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    else await page.keyboard.up('Space')
    const data = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nightshift.career.1')),
    )
    assert.equal(data.cash, 420)
    assert.equal(data.world.firesOut, 2)
    assert.equal(data.world.rescue, null)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
  }
} finally {
  await browser.close()
}
