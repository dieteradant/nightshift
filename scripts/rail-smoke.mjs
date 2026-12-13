import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.cache', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      offline: true,
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    const shot = (n) =>
      page.screenshot({
        path: '.cache/rail-' + (mobile ? 'm' : 'd') + n + '.jpg',
        quality: 94,
      })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const use = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    await page.selectOption('#destinations', { label: 'Times Square' })
    await page.waitForSelector('#menu', { state: 'hidden' })
    await use()
    await page.waitForSelector('#train:visible')
    assert.equal(await page.locator('#localTrains option').count(), 3)
    await page.selectOption('#train', 'local/0/1')
    await page.waitForSelector('#hud.on-rail #useCar:enabled')
    await shot('1')
    if (mobile) await click('#objective')
    else await page.keyboard.press('Tab')
    await page.waitForSelector('#menu.rail-map #railStops')
    const stop = '#railStops [data-stop="4"]'
    await click(stop)
    assert.equal(await page.locator(stop).getAttribute('aria-pressed'), 'true')
    await shot('map')
    await click('#resume')
    await use()
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Hand over',
    )
    if (!mobile) {
      await page.reload()
      await click('[data-slot-action="play"]')
      await page.waitForSelector('#hud.on-rail')
      assert.equal(await page.locator('#carAction').innerText(), 'Hand over')
    }
    await shot('2')
    const right = page.locator('[data-key="right"]')
    const bounds = await right.boundingBox()
    if (mobile) await page.mouse.move(bounds.x + 16, bounds.y + 16)
    if (mobile) await page.mouse.down()
    else await page.keyboard.down('d')
    if (!mobile) {
      await page.waitForTimeout(3350)
      await shot('ride')
    }
    await page.waitForSelector('#hud.on-rail #useCar:enabled', {
      timeout: 14000,
    })
    if (mobile) await page.mouse.up()
    else await page.keyboard.up('d')
    await use()
    await page.waitForFunction(
      () => document.querySelector('#cash').textContent === '130',
    )
    await shot('3')
    await use()
    await page.waitForFunction(
      () => document.querySelector('#carAction').textContent === 'Stay aboard',
    )
    await page.waitForSelector('#train:visible')
    assert.equal(
      await page.locator('#task').innerText(),
      '34 St · Penn Station',
    )
    await page.selectOption('#train', '8')
    await page.waitForFunction(
      () =>
        document.querySelector('#task').textContent === 'Delancey St · Essex',
    )
    await use()
    await page.waitForSelector('#hud:not(.inside)')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
