import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { profile, beginCut, settle } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import { reels } from '../src/reels.js'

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
        path: '.cache/reel' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    const act = (id) => click('[data-act="' + id + '"]')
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
    await shot('-album')
    assert.ok(await page.isDisabled('[data-trial]'))
    await click('[data-scout=booth]')
    await wait('#footMode:visible')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await wait('#hud.inside')
    await shot('-inside')
    const drive = async (...buttons) => {
      if (!mobile) for (const key of buttons) await page.keyboard.down(key)
      else {
        const cdp = await page.context().newCDPSession(page)
        const touchPoints = []
        for (const [id, key] of buttons.entries()) {
          const q = await page
            .locator(
              '[data-key="' +
                { w: 'up', d: 'right', s: 'down', Shift: 'boost' }[key] +
                '"]',
            )
            .boundingBox()
          touchPoints.push({ x: q.x + q.width / 2, y: q.y + q.height / 2, id })
        }
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints,
        })
        return () =>
          cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          })
      }
      return async () => {
        for (const key of buttons) await page.keyboard.up(key)
      }
    }
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await wait('#hud:not(.inside)')
    await open()
    await click('[data-scout=eighth]')
    let release = await drive('w', 'Shift')
    await page.waitForFunction(() =>
      JSON.parse(
        localStorage.getItem('nightshift.career.1'),
      ).album.found.includes('eighth'),
    )
    await release()
    assert.equal((await save()).cash, 150)
    await open()
    assert.equal(await page.locator('.developed').count(), 1)
    await click('#reels [data-close]')
    const file = profile({ album: { found: reels.map((q) => q.key) } })
    const runner = new Game()
    assert.ok(beginCut(runner, file, 1))
    for (let i = 0; i < 1800 && !runner.contract.result; i++)
      runner.step(
        1 / 90,
        new Set(['boost', runner.contract.step < 2 ? 'down' : 'up']),
      )
    assert.ok(runner.contract.result.success)
    settle(file, runner.contract)
    const g = new Game()
    assert.ok(beginCut(g, file, 1))
    const shift = new Game()
    for (let n = 0; n < 38; n++) shift.step(1 / 90, new Set(['up']))
    const data = snapshot(g, shift, file)
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(data),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#hud.in-job')
    release = await drive('s')
    await page.waitForFunction(() =>
      document.querySelector('#run').textContent.startsWith('21 s'),
    )
    await shot('-ghost')
    await release()
    await click('#pause')
    await wait('[data-act=cut]')
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#hud.in-job')
    assert.match(await page.textContent('#run'), /Best/)
    await click('#pause')
    await act('cut')
    await wait('#hud.in-job')
    await click('#pause')
    await act('leave')
    await open()
    await click('[data-tab="1"]')
    await shot('-ready')
    await click('[data-trial="1"]')
    await wait('#hud.in-job')
    assert.match(await page.textContent('#task'), /Columbus/)
    // Resume a real run in its final stretch and cross the line.
    for (let n = 0; n < 1040; n++)
      g.step(1 / 90, new Set(['boost', g.contract.step < 2 ? 'down' : 'up']))
    assert.equal(g.contract.step, 2)
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(snapshot(g, shift, file)),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#hud.in-job')
    release = await drive('w', 'Shift')
    await wait('.receipt .payout')
    await release()
    assert.equal((await save()).cash, 2400)
    const saved = await save()
    assert.equal(saved.world.run, undefined)
    assert.equal(saved.world.player.x, shift.p.x)
    assert.equal(saved.world.player.y, shift.p.y)
    await act('cut')
    await wait('#hud.in-job')
    assert.match(await page.textContent('#run'), /Best/)
    await click('#pause')
    await act('leave')
    assert.equal((await save()).cash, 2400)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'keyboard', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
