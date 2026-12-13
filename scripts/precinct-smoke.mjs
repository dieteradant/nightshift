import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.cache/station', { recursive: true })
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1100, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(11000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (s) =>
      page.screenshot({
        path: '.cache/station/' + (mobile ? 'mobile-' : '') + s + '.jpg',
        quality: 94,
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')
    const select = async (i) => {
      const options = await page
        .locator('#getawayRuns option')
        .evaluateAll((nodes) => nodes.map((n) => n.value))
      await page.selectOption('#destinations', options[i])
    }
    await page.evaluate(() => {
      window.requestAnimationFrame = (f) => {
        window.advance = f
      }
    })
    await page.waitForFunction(() => window.advance != null, null, {
      polling: 100,
    })
    let n = 0
    async function step(count) {
      for (let i = 0; i < count; i++) {
        await page.evaluate(
          (i) => window.advance(900000 + (i * 1000) / 15),
          n++,
        )
        if (process.env.FILM && !mobile)
          await shot(String(n - 1).padStart(3, '0'))
        if (errors.length) throw Error(errors[0])
      }
    }
    await select(mobile ? 1 : 2)
    await step(80)
    await shot('booked')
    assert.equal(await page.locator('#booking').isVisible(), true)
    assert.ok(
      await page
        .locator('#booking')
        .evaluate(
          (c) =>
            c.scrollWidth === c.clientWidth &&
            c.scrollHeight === c.clientHeight,
        ),
    )
    assert.match(await page.textContent('#carAction'), /Collect car/)
    assert.equal((await page.textContent('#bookStars')).length, mobile ? 3 : 5)
    console.log(
      mobile ? 'touch' : 'desktop',
      await page.textContent('#booking'),
    )
    await step(34)
    await click('#radar')
    const bay = page.locator('#impoundBays option:enabled')
    assert.equal(await bay.count(), 1)
    await page.selectOption('#destinations', await bay.getAttribute('value'))
    await step(2)
    await click('#useCar')
    await step(4)
    assert.equal(await page.locator('#hud.walking').count(), 0)
    await click('#radar')
    assert.equal(await bay.count(), 0)
    await select(0)
    await step(1)
    await click('#vitals')
    await shot('supplies')
    await click('[data-kind=amnesty]')
    await step(2)
    assert.match(await page.textContent('#run'), /Amnesty star/)
    await shot('route')
    if (!mobile) {
      await page.keyboard.down('ShiftLeft')
      await page.keyboard.down('w')
      await step(75)
      await shot('star')
      await step(22)
      await page.keyboard.up('w')
      await page.keyboard.up('ShiftLeft')
      await shot('clear')
      assert.equal(await page.textContent('#cash'), '350')
      assert.equal(await page.locator('#stars .hot').count(), 0)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
