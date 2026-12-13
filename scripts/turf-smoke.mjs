import { Game } from '../src/game.js'
import { beginRace, districts } from '../src/turf.js'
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
        path: '.cache/turf-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const act = (op) => click('[data-act="' + op + '"]')
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    if (mobile) await click('#turfBadge')
    else {
      await page.keyboard.press('j')
      await act('turf')
    }
    assert.equal(await page.locator('.districts button').count(), 6)
    await shot('board')
    await act('zone4')
    assert.ok(await page.isDisabled('[data-act=race0]'))
    await act('zone2')
    await act('race0')
    await page.waitForSelector('#hud.in-job')
    await shot('race')
    if (mobile) await click('#pause')
    else await page.keyboard.press('g')
    await page.waitForSelector('.race-receipt')
    if (!mobile) {
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('#hud.in-job')
      await page.keyboard.press('j')
    }
    await act('leave')
    await page.waitForSelector('#hud:not(.in-job)')
    if (!mobile) {
      const f = profile(),
        g = new Game(),
        shift = new Game()
      shift.p.damage = 31
      shift.p.boost = 50
      shift.playing = true
      assert.ok(beginRace(g, f, 2, 0))
      const r = g.contract
      r.started = true
      r.step = r.job.steps.length - 1
      r.time = 25
      Object.assign(g.p, { x: g.goal.x, y: g.goal.y })
      await page.addInitScript(
        (raw) => localStorage.setItem('nightshift.career.1', raw),
        JSON.stringify(snapshot(g, shift, f)),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForSelector('.payout')
      assert.equal(await page.textContent('.payout'), '+$900')
      await shot('won')
      await act('turfBrowse')
      assert.equal(await page.textContent('[data-act=zone2] small'), 'Flywheel')
      await act('visitPit')
      await page.waitForFunction(() =>
        document.querySelector('#condition span').textContent.includes('94%'),
      )
      await shot('pit')
      const save = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
      assert.equal(save.cash, 900)
      assert.equal(save.turf.owners[2], 0)
      assert.equal(save.world.player.damage, 6)
    } else {
      const g = new Game()
      g.traffic = []
      g.relocate(districts[2].pit, true)
      const f = profile({ trust: [0, 4, 0] })
      await page.addInitScript(
        (raw) => localStorage.setItem('nightshift.career.1', raw),
        JSON.stringify(snapshot(g, null, f)),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await page.waitForFunction(
        () =>
          document.querySelector('#carAction').textContent ===
          'Borrow crew car',
      )
      await click('#useCar')
      await page.waitForSelector('#hud:not(.walking)')
      await shot('loaner')
      await click('#pause')
      const data = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
      assert.equal(data.world.player.crewLoan, 1)
      assert.equal(data.world.boostRun, null)
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
