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
        path: '.cache/metro-' + (mobile ? 'm' : 'd') + n + '.jpg',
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

    assert.equal(await page.locator('#cabTrains option').count(), 3)
    const press = async (key) => {
      if (!mobile) return page.keyboard.down(key === 'up' ? 'w' : 's')
      const b = await page
        .locator('#touch [data-key=' + key + ']')
        .boundingBox()
      await page.mouse.move(b.x + 18, b.y + 18)
      await page.mouse.down()
    }
    const release = async (key) => {
      if (!mobile) return page.keyboard.up(key === 'up' ? 'w' : 's')
      await page.mouse.up()
    }
    await page.selectOption('#train', 'cab/2/1')
    await page.waitForSelector('#hud.driving-train #cabDash:visible')
    if (mobile) await click('#objective')
    else await click('#cabLine')
    await page.waitForSelector('#menu.rail-map')
    await click('#railStops [data-stop="2"]')
    await click('#resume')
    await shot('depart')
    await press('up')
    await page.waitForFunction(
      () => Number(document.getElementById('cabSpeed').textContent) > 40,
    )
    await shot('run')
    await page.waitForSelector('#cabDash[data-state=brake]')
    await release('up')
    await press('down')
    await shot('brake')
    await page.waitForSelector('#hud.driving-train #useCar:enabled', {
      timeout: 11000,
    })
    await release('down')
    await shot('stop')
    await use()
    await page.waitForFunction(
      () => Number(document.getElementById('cash').textContent) >= 165,
    )
    await shot('doors')
    await use()
    await page.waitForSelector('#train:visible')
    assert.equal(await page.locator('#touch [data-key=up]').textContent(), '↑')
    assert.equal(await page.locator('#task').innerText(), '23 St · Flatiron')
    if (!mobile) {
      await page.selectOption('#train', 'local/2/1')
      await page.keyboard.down('Shift')
      await page.keyboard.down('d')
      await page.waitForSelector('#takeCab:visible')
      await page.keyboard.up('d')
      await page.keyboard.up('Shift')
      await shot('cab')
      await page.keyboard.press('z')
      await page.waitForSelector('#hud.driving-train')
      await page.keyboard.press('Tab')
      await page.reload()
      await click('[data-slot-action="play"]')
      await page.waitForSelector('#hud.driving-train')
      await page.keyboard.press('x')
      await page.waitForSelector('#train:visible')
      assert.equal(
        await page.locator('#task').innerText(),
        '14 St · Union Square',
      )
    }
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
