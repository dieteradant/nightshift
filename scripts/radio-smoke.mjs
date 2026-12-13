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
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    page.setDefaultTimeout(75000)
    const shot = (name) =>
      page.screenshot({
        path: '.cache/radio-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const act = (op) => click('[data-act="' + op + '"]')
    const read = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('nightshift.career.1')),
      )
    if (mobile)
      await page.addInitScript(() => {
        if (!localStorage.getItem('nightshift.career.1'))
          localStorage.setItem(
            'nightshift.career.1',
            JSON.stringify({
              cash: 2500,
              radio: { score: 8500, best: [2222], multiplier: 3 },
            }),
          )
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    await click('#audio')
    await click('#dispatchButton')
    if (!mobile) {
      await act('radio')
      assert.equal(await page.locator('[data-act=episode]').count(), 0)
      await act('jobs')
      await act('play')
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForSelector('.payout')
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      assert.equal((await read()).radio.score, 800)
      await act('browse')
    }
    await act('radio')
    await shot('menu')
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector('#dispatch').scrollWidth <= window.innerWidth,
      ),
    )
    if (mobile) {
      await act('mix')
      assert.equal((await read()).radio.muted, true)
      await act('mix')
    }
    await act('episode')
    await page.waitForSelector('#hud.in-job')
    await click('#useCar')
    await page.waitForFunction(() =>
      /North on Sixth|gold ring/.test(
        document.querySelector('#task').textContent,
      ),
    )
    await shot('mission')
    await click('#pause')
    await page.waitForSelector('[data-act=resume]')
    assert.equal((await read()).world.run.episode, Number(mobile))
    await page.reload()
    await click('[data-slot-action=play]')
    await page.waitForSelector('#hud.in-job')
    if (mobile) {
      await page.keyboard.down('w')
      await page.waitForFunction(() =>
        document.querySelector('#task').textContent.includes('Exit Orchard'),
      )
      await page.keyboard.up('w')
    }
    await click('#pause')
    await act('leave')
    assert.equal((await read()).radio.score, mobile ? 8500 : 800)
    assert.equal(await page.textContent('#chain'), mobile ? '×3' : '×2')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Desktop passed')
    await page.close()
  }
} finally {
  await browser.close()
}
