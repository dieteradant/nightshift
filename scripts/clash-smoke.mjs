import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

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
        path: '.cache/clash-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
      })
    const keyboard = page.keyboard
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#radar')

    assert.equal(
      await page.locator('#destinations optgroup[label^=Crew] option').count(),
      6,
    )
    await page.selectOption('#destinations', { label: 'Times Square · Clash' })
    await page.waitForSelector('#crewChoice:visible')
    await page.waitForTimeout(1850)
    await shot('choice')
    if (mobile) await click('#backAway')
    else await keyboard.press('z')
    await page.waitForSelector('#stamina:visible')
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

    const advance = '#touch [data-key=up]',
      attack = '#touch [data-key=brake]'
    if (mobile) await hold(advance + ',' + attack)
    else {
      await keyboard.down('w')
      await keyboard.down('Space')
    }
    await page.waitForFunction(
      () =>
        parseFloat(
          document.getElementById('stamina').style.getPropertyValue('--energy'),
        ) < 100,
    )
    if (mobile) {
      await release()
      await hold(attack)
    } else await keyboard.up('w')
    await shot('fight')
    await page.waitForSelector('#stamina', { state: 'hidden', timeout: 17000 })
    const career = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nightshift.career.1')),
    )
    console.log({
      mobile,
      trust: career.trust,
      grudges: career.grudges,
      errors,
    })
    assert.equal(career.trust[mobile ? 2 : 1], 1)
    assert.equal(career.grudges[mobile ? 1 : 2], 1)
    assert.ok(!career.world.fight)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
