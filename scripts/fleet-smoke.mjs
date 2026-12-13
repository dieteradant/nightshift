import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fleet } from '../src/fleet.js'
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
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/fleet-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    const keyboard = page.keyboard
    const siren = () => (mobile ? click('#siren') : keyboard.press('l'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    assert.equal(
      await page
        .locator('#destinations optgroup[label^=Emergency] option')
        .count(),
      3,
    )
    await page.selectOption('#destinations', { label: fleet[0].name })
    await page.waitForSelector('#siren[aria-pressed=true]:visible')
    const cdp = await page.context().newCDPSession(page)
    const hold = async (selector) => {
      const touchPoints = await page.locator(selector).evaluateAll((bs) =>
        bs.map((b, id) => {
          const { x, y, width, height } = b.getBoundingClientRect()
          return { x: x + width / 2, y: y + height / 2, id }
        }),
      )
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints,
      })
    }
    const release = () =>
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    if (mobile) await hold('#touch [data-key=up]')
    else await keyboard.down('w')
    await page.waitForFunction(
      () => Number(document.getElementById('digits').textContent) > 55,
    )
    await shot('pass')
    if (mobile) await release()
    else await keyboard.up('w')
    await siren()
    await page.waitForSelector('#siren[aria-pressed=false]')
    await click('#pause')
    await click('#duoMenu')
    await click('[data-mode=roam]')
    await click('.duo-start')
    await page.waitForSelector('.duo-pane.walking')
    if (mobile) {
      await hold('[data-drive=use]')
      await release()
    } else {
      await keyboard.press('f')
      await keyboard.press('Enter')
    }
    await page.waitForSelector('.duo-pane.walking', { state: 'detached' })
    if (mobile) {
      await hold('[data-drive=signal]')
      await release()
    } else {
      await keyboard.press('h')
      await keyboard.press('l')
    }
    await page.waitForFunction(
      () => document.querySelectorAll('.duo-signal.on').length === 2,
    )
    await shot('horn')
    if (mobile)
      assert.ok(
        await page.evaluate(() =>
          [...document.querySelectorAll('.duo-pane')].every((p) => {
            const a = p.querySelector('.duo-signal').getBoundingClientRect()
            return [
              ...p.querySelectorAll('.duo-dash,.duo-use,.duo-controls button'),
            ].every((b) => {
              const box = b.getBoundingClientRect()
              return (
                a.right <= box.left ||
                a.left >= box.right ||
                a.bottom <= box.top ||
                a.top >= box.bottom
              )
            })
          }),
        ),
      )
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Keyboard passed')
    await page.close()
  }
} finally {
  await browser.close()
}
