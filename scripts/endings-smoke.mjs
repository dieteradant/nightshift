import { chromium } from 'playwright'
import { Game } from '../src/game.js'
import { beginPhone, profile, tickContract } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import { chooseDeal, phones } from '../src/phones.js'
import { docks } from '../src/places.js'

// A saved arrival at the last pier lets the browser verify the actual
// receipt and the career that gets written back to free drive.
function arrival() {
  const g = new Game(),
    shift = new Game(),
    file = profile({ phones: Array(6).fill(1000), trust: [4, 3, 2] })
  shift.visitCity(phones[8].start)
  beginPhone(g, file, 8)
  Object.assign(g.p, { x: docks[5].x, y: docks[5].y })
  tickContract(g, 1)
  chooseDeal(g, 1)
  g.useCar()
  for (const step of g.contract.job.steps.slice(g.contract.step, -1)) {
    Object.assign(g.p, { x: step.x, y: step.y })
    tickContract(g, 4)
  }
  Object.assign(g.p, docks[10].boat)
  return JSON.stringify(snapshot(g, shift, file))
}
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
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 320))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (s) =>
      page.screenshot({
        path: '.cache/lines-' + (mobile ? 'mobile-' : '') + s + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const wait = (s) => page.waitForSelector(s)
    await page.addInitScript(() => {
      const key = 'nightshift.career.1'
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({
            phones: [1100, 1450, 900, 1650, 1400, 950],
            trust: [4, 3, 2],
          }),
        )
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await wait('#task:not(:empty)')
    if (mobile) {
      await click('#pause')
      await click('#phoneMenu')
    } else await page.keyboard.press('p')
    await click('[data-page=finales]')
    assert.equal(await page.locator('#phones article').count(), 3)
    await shot('directory')
    const id = mobile ? 8 : 7
    await click('[data-phone="' + id + '"]')
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Answer phone',
    )
    await click('#useCar')
    await click('[data-phone="' + id + '"]')
    await wait('#hud.in-job')
    await page.keyboard.down('w')
    if (!mobile) {
      await page.waitForFunction(() =>
        document.getElementById('carAction').textContent.includes('Enter'),
      )
      await page.keyboard.up('w')
      await page.keyboard.press('f')
    } else {
      await page.waitForFunction(
        () => document.getElementById('carAction').textContent === 'Board boat',
      )
      await page.keyboard.up('w')
    }
    await wait('#offers[open]')
    await shot('choice')
    const before = await page.innerText('#offers')
    assert.ok(
      await page
        .locator('#offers')
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
    )
    if (!mobile) {
      await page.keyboard.press('k')
      await click('[data-slot-action="save"][data-index="0"]')
      await click('#shiftBook .corner')
      await wait('#offers[open]')
      assert.equal(await page.innerText('#offers'), before)
    }
    await click('.offer-menu')
    await click('[data-act=resume]')
    await wait('#offers[open]')
    assert.equal(await page.innerText('#offers'), before)
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#offers[open]')
    assert.equal(await page.innerText('#offers'), before)
    if (mobile) await click('[data-deal="0"]')
    else await page.keyboard.press('x')
    await page.waitForFunction(() => !document.getElementById('offers').open)
    await shot('chosen')
    assert.match(await page.innerText('#task'), mobile ? /Launch/ : /Wall St/)
    await page.reload()
    await click('[data-slot-action=play]')
    await wait('#hud.in-job')
    assert.match(await page.innerText('#task'), mobile ? /Launch/ : /Wall St/)
    await click('#pause')
    await click('[data-act=phone]')
    await wait('#hud.in-job')
    assert.match(await page.innerText('#task'), mobile ? /crate/ : /Canal St/)
    if (!mobile) {
      await page.evaluate(
        (raw) => localStorage.setItem('nightshift.career.1', raw),
        arrival(),
      )
      await page.reload()
      await click('[data-slot-action=play]')
      await wait('#hud.in-job')
      await page.keyboard.press('f')
      await wait('[data-act=leave]')
      const receipt = await page.innerText('#dispatch')
      assert.match(receipt, /3,600/)
      assert.match(receipt, /Flywheel \+1 trust/)
      assert.match(receipt, /Breakwater −1 trust/)
      assert.match(receipt, /1\/6 endings/i)
      await shot('paid')
      await click('[data-act=leave]')
      await page.keyboard.press('p')
      await click('[data-page=finales]')
      const info = await page.locator('#phones article').last().innerText()
      assert.match(info, /2,600/)
      assert.match(info, /1,800/)
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
