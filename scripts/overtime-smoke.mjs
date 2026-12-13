import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { profile, beginOvertime, tickContract } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'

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
        path: '.cache/ot' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    const act = (id) => click('[data-act="' + id + '"]')
    const wait = (selector) => page.waitForSelector(selector)
    const guide = () => (mobile ? click('#overtime') : page.keyboard.press('z'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await wait('#task:not(:empty)')
    if (mobile) await click('#dispatchButton')
    else await page.keyboard.press('j')
    await act('arcade')
    await wait('.ot-stage')
    assert.equal(await page.locator('.ot-stage button:disabled').count(), 2)
    await shot('-board')
    await act('stage0')
    await wait('#overtime')
    assert.match(await page.textContent('#task'), /Accelerate/)
    const distance = await page.textContent('#distance')
    await guide()
    await page.waitForFunction(
      (d) => document.querySelector('#distance').textContent !== d,
      distance,
    )
    await shot('-start')
    if (mobile) {
      const accelerator = await page.locator('[data-key=up]').boundingBox()
      await page.mouse.move(accelerator.x + 20, accelerator.y + 20)
      await page.mouse.down()
    } else await page.keyboard.down('w')
    await page.waitForFunction(
      () => !document.querySelector('#otScore').textContent.startsWith('0 /'),
    )
    if (mobile) await page.mouse.up()
    else await page.keyboard.up('w')
    await shot('-running')
    await click('#pause')
    await wait('.ot-result')
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#overtime')
    assert.doesNotMatch(await page.textContent('#otScore'), /^0 /)
    await click('#pause')
    await act('stage0')
    await wait('#overtime')
    assert.match(await page.textContent('#otScore'), /^0 /)
    await click('#pause')
    await act('leave')
    await wait('#hud:not(.in-job)')
    const file = profile(),
      g = new Game(),
      shift = new Game()
    assert.ok(beginOvertime(g, file, 0))
    for (const q of g.contract.job.chips.slice(0, 6)) {
      Object.assign(g.p, { x: q.x, y: q.y, speed: 200 })
      tickContract(g, 0.1)
    }
    assert.equal(g.contract.step, 1)
    const exit = g.contract.job.steps[1]
    Object.assign(g.p, { x: exit.x, y: exit.y, speed: 0 })
    shift.playing = true
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(snapshot(g, shift, file)),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('.ot-result')
    await shot('-success')
    await act('stage1')
    await wait('#overtime')
    assert.match(await page.textContent('#otScore'), /2,600/)
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      'stage, guide, score, resume, replay, payout and unlock OK',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
