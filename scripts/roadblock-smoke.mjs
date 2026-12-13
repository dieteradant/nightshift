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
    await page.selectOption('#destinations', options[3])
    await page.waitForSelector('#blockWarning')
    assert.equal(await page.locator('#stars .hot').count(), 6)
    assert.match(await page.textContent('#blockWarning'), /Roadblock/)
    await page.reload()
    await click('[data-slot-action="play"]')
    await page.waitForSelector('#blockWarning')
    if (mobile) {
      const pos = await page.locator('[data-key="up"]').boundingBox()
      await page.mouse.move(pos.x + pos.width / 2, pos.y + pos.height / 2)
      await page.mouse.down()
    } else await page.keyboard.down('w')
    await page.waitForFunction(
      () =>
        parseInt(
          document.querySelector('#blockWarning').textContent.split('·')[1],
        ) < 26,
    )
    await page.screenshot({
      path: '.cache/block-' + (mobile ? 'm' : 'd') + '.jpg',
      quality: 94,
      animations: 'disabled',
    })
    if (mobile) await page.mouse.up()
    else await page.keyboard.up('w')
    await page.waitForSelector('#blockWarning', { state: 'hidden' })
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'blockade and reload passed')
    await page.close()
  }
} finally {
  await browser.close()
}
