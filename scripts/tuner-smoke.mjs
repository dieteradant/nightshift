import { chromium } from 'playwright'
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
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const press = (key) => page.keyboard.press(key)
    const shot = (label) =>
      page.screenshot({
        path: '.cache/tuner-' + (mobile ? 'mobile-' : '') + label + '.jpg',
        quality: 90,
      })
    const read = () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('nightshift.career.1')).radio,
      )
    // Measure only the tuner bus. Horn and engine events bypass this analyser.
    await page.addInitScript((mobile) => {
      if (mobile && !localStorage.getItem('nightshift.career.1'))
        localStorage.setItem(
          'nightshift.career.1',
          JSON.stringify({ radio: { score: 8500, best: [1220, 2080] } }),
        )
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (node, ...rest) {
        if (
          this instanceof BiquadFilterNode &&
          node instanceof StereoPannerNode &&
          !window.meter
        ) {
          const a = (window.meter = this.context.createAnalyser())
          connect.call(this, a)
          window.energy = () => {
            const data = new Float32Array(a.fftSize)
            a.getFloatTimeDomainData(data)
            return data.reduce((n, x) => n + x * x, 0) / data.length
          }
        }
        return connect.call(this, node, ...rest)
      }
    }, mobile)
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    assert.ok(await page.locator('#station').isHidden())
    if (mobile) await click('#audio')
    else await press('m')
    await page.waitForSelector('#station')
    await page.waitForFunction(() => window.energy?.() > 0.00001)
    await shot('drive')
    if (mobile) await click('#station')
    else await press('n')
    await page.waitForSelector('#tuner[open]')
    assert.equal(await page.locator('[data-station="2"]').isDisabled(), !mobile)
    await click('[data-station="0"]')
    await page.waitForFunction(
      () => document.querySelector('#track').textContent === 'Amber Windows',
    )
    await click('[data-vol="1"]')
    await page.waitForFunction(() => window.energy() > 0.00001)
    await shot('dial')
    assert.equal((await read()).presets[9], 0)
    assert.equal((await read()).volume, 1)
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector('#tuner').scrollWidth <=
          document.querySelector('#tuner').clientWidth,
      ),
    )
    await click('[data-vol="0"]')
    await page.waitForFunction(() => window.energy() < 1e-10)
    assert.equal((await read()).muted, true)
    await click('[data-station="3"]')
    await page.waitForFunction(() => window.energy() > 0.00001)
    await click('#tuner [data-close]')
    await page.waitForFunction(
      () =>
        document.querySelector('#stationTrack').textContent ===
        'West Side Wire',
    )
    await click('#dispatchButton')
    await click('[data-act=radio]')
    await shot('board')
    await click('[data-act=tuner]')
    await page.waitForSelector('#tuner[open]')
    if (mobile) {
      await click('[data-station="2"]')
      await page.waitForFunction(
        () => document.querySelector('#track').textContent === 'Drums + bass',
      )
      await page.waitForFunction(() => window.energy() > 0.00001)
      await click('#tuner [data-close]')
    } else {
      await press('[')
      assert.equal((await read()).presets[9], 1)
      await press('Escape')
    }
    await page.waitForSelector('#dispatch:not([hidden])')
    await click('[data-act=close]')
    await page.waitForSelector('#station')
    if (!mobile) {
      await press(']')
      assert.equal((await read()).presets[9], 3)
    }
    await page.reload()
    await page.waitForSelector('#task:not(:empty)')
    if (await page.locator('[data-slot-action=play]').isVisible())
      await click('[data-slot-action=play]')
    await click('#audio')
    await page.waitForSelector('#station')
    assert.equal(
      await page.getAttribute('#station', 'data-station'),
      mobile ? '96.4' : '101.7',
    )
    await (mobile ? click('#useCar') : press('f'))
    await page.waitForSelector('#station', { state: 'hidden' })
    await (mobile ? click('#useCar') : press('f'))
    await page.waitForSelector('#station')
    await click('#audio')
    await page.waitForFunction(() => window.energy() < 1e-10)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
  }
} finally {
  await browser.close()
}
