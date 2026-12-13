import { Game } from '../src/game.js'
import { takePatrol } from '../src/medic.js'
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
        path: '.cache/patrol-' + (mobile ? 'mobile-' : '') + name + '.jpg',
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
    await act('patrol')
    assert.equal(await page.locator('.rescue-list button').count(), 4)
    assert.ok(await page.locator('[data-act=beat3]').isDisabled())
    await shot('offers')
    await act(mobile ? 'beat1' : 'beat0')
    await page.waitForSelector('#hud.on-patrol')
    await page.waitForSelector('#siren[aria-pressed=' + !mobile + ']')
    assert.match(await page.textContent('#task'), mobile ? /Vela/ : /Sterling/)
    await shot('follow')
    const toggle = () => (mobile ? click('#siren') : page.keyboard.press('l'))
    await toggle()
    await page.waitForSelector('#siren[aria-pressed=' + mobile + ']')
    assert.match(await page.textContent('#task'), /siren/i)
    await toggle()
    await click('#objective')
    await page.waitForSelector('[data-act=endCall]')
    await shot('status')
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#hud.on-patrol')
    await click('#objective')
    await act('endCall')
    await page.waitForSelector('#hud:not(.on-call)')
    assert.equal(await page.innerText('#cash'), '0')
    await click('#dispatchButton')
    await page.waitForSelector('[data-act=beat3]')
    await act('close')
    if (!mobile) {
      const g = new Game()
      takePatrol(g, 0)
      const c = g.rescue.car
      Object.assign(g.p, {
        x: c.x - 95 * Math.sin(c.a),
        y: c.y + 95 * Math.cos(c.a),
      })
      g.rescue.stage = 'stop'
      c.speed = 0
      await page.addInitScript(
        (raw) => localStorage.setItem('nightshift.career.1', raw),
        JSON.stringify(snapshot(g, null, profile())),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.on-patrol')
      await shot('check')
      await page.waitForFunction(
        () => document.querySelector('#cash')?.textContent === '570',
      )
      const data = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
      assert.equal(data.cash, 570)
      assert.equal(data.world.patrolStops, 1)
      assert.equal(data.world.rescue, null)
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
  }
} finally {
  await browser.close()
}
