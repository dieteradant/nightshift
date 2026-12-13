import { Game } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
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
    const shot = (name) =>
      page.screenshot({
        path: '.cache/lockup-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const g = new Game(),
      f = profile({
        cash: 2500,
        lockup: {
          capacity: 2,
          cars: [null, { style: 5, finish: 1, fuel: 100, damage: 0 }],
        },
      })
    g.lockup = f.lockup
    g.playing = true
    g.p.style = 3
    g.p.damage = 12
    g.p.boost = 50
    await page.addInitScript(
      (data) => {
        if (!localStorage.getItem('nightshift.career.1'))
          localStorage.setItem('nightshift.career.1', data)
      },
      JSON.stringify(snapshot(g, null, f)),
    )
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    const shop = () => (mobile ? click('#condition') : page.keyboard.press('r'))
    const service = (op) => click('[data-service="' + op + '"]')
    const start = () => click('[data-slot-action=play]')
    const menu = (op) => click('[data-act="' + op + '"]')
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await start()
    await click('#dispatchButton')
    await menu('garage')
    await shot('dispatch')
    await menu('works')
    await shop()
    await click('[data-tone="3"]')
    await service('paint')
    await service('garage')
    await service('store')
    await page.waitForSelector('#hud.in-garage')
    await shop()
    await click('[data-space="2"]')
    await service('expand')
    assert.equal((await read()).cash, 875)
    await click('[data-space="0"]')
    await service('starter')
    await shot('panel')
    await service('close')
    await page.reload()
    await start()
    await page.waitForSelector('#hud.in-garage')
    await shot('floor')
    const session = await page.context().newCDPSession(page)
    if (mobile) {
      const b = await page.locator('[data-key=up]').boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }],
      })
    } else await page.keyboard.down('w')
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Drive Vela',
    )
    if (mobile)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    else await page.keyboard.up('w')
    await shot('walk')
    await click('#useCar')
    await page.waitForSelector('#hud:not(.walking)')
    await click('#pause')
    const data = await read()
    assert.equal(data.lockup.starter, 0)
    assert.equal(data.lockup.cars[0].finish, 3)
    assert.equal(data.world.player.space, 0)
    assert.equal(data.world.player.style, 3)
    await click('#restart')
    await shop()
    assert.equal(await page.textContent('.spec-line strong'), 'Vela')
    await service('garage')
    assert.match(await page.textContent('.lot-detail'), /Lagoon · 88%/)
    assert.equal(
      await page.locator('[data-space="0"] span').textContent(),
      'Driving',
    )
    await service('close')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
