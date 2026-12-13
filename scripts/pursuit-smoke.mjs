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
      hasTouch: mobile,
      isMobile: mobile,
      offline: true,
    })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    await page.waitForSelector('#task:not(:empty)')
    await click('#audio')
    await click('#radar')
    const selector = '#destinations optgroup[label^=Getaway] option'
    const options = await page
      .locator(selector)
      .evaluateAll((list) => list.map((x) => x.value))
    assert.equal(options.length, 4)
    await page.selectOption('#destinations', options[mobile ? 0 : 2])
    await page.waitForSelector('#chase')
    assert.equal(await page.locator('#stars .hot').count(), mobile ? 1 : 5)
    assert.match(await page.textContent('#run'), /Getaway/)
    await page.waitForFunction(
      (text) => document.querySelector('#chaseLabel').textContent === text,
      mobile ? 'Foot pursuit' : 'Spotlight',
    )
    await page.screenshot({
      path: '.cache/' + (mobile ? 'foot' : 'air') + '.jpg',
      quality: 94,
      animations: 'disabled',
    })
    await page.waitForSelector('#chase[data-mode=danger]')
    await page.screenshot({
      path: '.cache/' + (mobile ? 'arrest' : 'bridge') + '.jpg',
      quality: 94,
      animations: 'disabled',
    })
    await page.waitForSelector('#chase', { state: 'hidden' })
    assert.match(await page.textContent('#message'), /Busted/)
    assert.equal(await page.locator('#stars .hot').count(), 0)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'pursuit passed')
    await page.close()
  }
} finally {
  await browser.close()
}
