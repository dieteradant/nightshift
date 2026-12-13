import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { bays } from '../src/service.js'
import { profile } from '../src/dispatch.js'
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
        path: '.cache/power' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (selector) =>
      page.locator(selector)[mobile ? 'tap' : 'click']()
    const press = (key, button) =>
      mobile ? click(button) : page.keyboard.press(key)
    const waitText = (id, text) =>
      page.waitForFunction(
        ([id, text]) => document.getElementById(id).textContent.includes(text),
        [id, text],
      )
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await press('h', '#vitals')
    await click('[data-page=cars]')
    assert.equal(await page.locator('#sup-cars [data-track]').count(), 3)
    await shot('-menu')
    await click('[data-kind=jump]')
    await waitText('task', 'Drive over')
    await shot('-route')
    if (mobile) {
      const up = await page.locator('[data-key=up]').boundingBox()
      await page.mouse.move(up.x + 5, up.y + 5)
      await page.mouse.down()
    } else await page.keyboard.down('w')
    await page.waitForSelector('#power:not([hidden])')
    if (mobile) await page.mouse.up()
    else await page.keyboard.up('w')
    await press('x', '#power')
    await waitText('powerTime', '×2')
    await shot('-jump')
    await page.reload()
    await click('[data-slot-action=play]')
    await waitText('powerTime', '×2')
    console.log(
      mobile ? 'touch' : 'desktop',
      'street pickup, jump and reload OK',
    )
    const g = new Game()
    g.relocate(bays[0], false)
    const file = profile({ cash: 600 })
    await page.addInitScript(
      (s) => localStorage.setItem('nightshift.career.1', s),
      JSON.stringify(snapshot(g, null, file)),
    )
    await page.reload()
    await click('[data-slot-action=play]')
    await press('r', '#condition')
    await page.waitForSelector('[data-power=guard]')
    await shot('-shop')
    await click('[data-power=guard]')
    await waitText('cash', '350')
    await press('x', '#power')
    await page.waitForSelector('#power:disabled')
    await shot('-guard')
    await press('h', '#vitals')
    await click('[data-page=cars]')
    assert.equal(await page.locator('#sup-cars button:disabled').count(), 3)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'purchase and activation OK')
    await page.close()
  }
} finally {
  await browser.close()
}
