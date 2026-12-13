import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { profile, beginChapter } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import { span, along } from '../src/island.js'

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
        path: '.cache/lights' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    const act = (id) => click('[data-act="' + id + '"]')
    const open = async () => {
      if (mobile) await click('#turfBadge')
      else await page.keyboard.press('g')
      await act('lights')
    }
    const wait = async (s) => page.waitForSelector(s)
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await wait('#task:not(:empty)')
    await open()
    assert.equal(
      await page.locator('.nightcards button.go:disabled').count(),
      3,
    )
    await act('district0')
    await wait('.bout-menu')
    await act('close')
    const file = profile({ phones: Array(6).fill(1000), lights: [3300, 4300] })
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(file),
    )
    await page.reload()
    await wait('#task:not(:empty)')
    await open()
    await shot('-board')
    await act('chapter1')
    await wait('#lightPanel')
    await shot('-switch')
    const task = await page.textContent('#task')
    await click('[data-light="3"]')
    assert.match(await page.textContent('#task'), /51st/)
    await click('[data-light="0"]')
    assert.equal(await page.textContent('#task'), task)
    if (mobile) await click('#lightPanel')
    else await page.keyboard.press('x')
    assert.notEqual(await page.textContent('#task'), task)
    const changed = await page.textContent('#task')
    await click('#pause')
    await wait('.lights-receipt')
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#lightPanel')
    assert.equal(await page.textContent('#task'), changed)
    await click('#pause')
    await act('chapter1')
    await wait('#lightPanel')
    assert.equal(await page.textContent('#task'), task)
    await click('#pause')
    await act('leave')
    await wait('#hud:not(.in-job)')
    console.log(mobile ? 'touch' : 'desktop', 'routing, save, retry OK')
    const g = new Game(),
      shift = new Game()
    assert.ok(beginChapter(g, file, 2))
    Object.assign(g.p, along(span, span.len - 425, 50), {
      vx: span.dx * 295,
      vy: span.dy * 295,
      speed: 295,
    })
    g.contract.step = 6
    g.contract.time = 27
    g.contract.started = true
    shift.playing = true
    await page.evaluate(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(snapshot(g, shift, file)),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#lightPanel')
    await shot('-bridge')
    await wait('.lights-receipt')
    assert.match(
      await page.locator('.lights-receipt').innerText(),
      /city lights complete/i,
    )
    await shot('-complete')
    await act('lightsBrowse')
    await wait('.nightcards')
    assert.match(
      await page.locator('.nighthead').innerText(),
      /all chapters complete/i,
    )
    await act('close')
    await click('#pause')
    await click('#restart')
    await wait('#power:not([hidden])')
    assert.equal(await page.textContent('#v-armor'), '50')
    assert.equal(await page.textContent('#v-life'), '4')
    assert.deepEqual(errors, [])
    console.log(
      mobile ? 'touch' : 'desktop',
      'campaign result and starting perks OK',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
