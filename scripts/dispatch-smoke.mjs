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
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(75000)
    const act = (op) =>
      page.locator('[data-act="' + op + '"]')[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/dispatch-' + (mobile ? 'm' : 'd') + name + '.jpg',
        quality: 90,
      })
    const ready = () => page.waitForSelector('#task:not(:empty)')
    const jump = async (reward) => {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForSelector('.payout')
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      assert.equal(await page.textContent('.payout'), reward)
    }

    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await ready()
    if (mobile) await page.tap('#dispatchButton')
    else await page.keyboard.press('j')
    await shot('board')
    await act('job1')
    assert.ok(await page.isVisible('#dispatch .closed'))
    await act('job0')
    await act('play')
    await page.waitForSelector('.in-job')
    if (mobile) {
      await page.tap('#pause')
      await act('leave')
      await page.tap('#dispatchButton')
      await act('crew2')
      await act('play')
      await page.waitForSelector('.boating')
      await shot('boat')
      await page.tap('#pause')
      await act('leave')
    } else {
      await jump('+$800')
      await shot('paid')
      await act('browse')
      assert.equal(await page.textContent('.chosen.ticket b'), 'Neon Circuit')
      await act('garage')
      assert.ok(await page.isDisabled('[data-act="buy0"]'))
      await act('close')
      await page.reload()
      await ready()
      assert.equal(await page.textContent('#cash'), '800')
      await page.keyboard.press('j')
      await act('play')
      await jump('+$400')
      await act('browse')
      await act('garage')
      await act('buy0')
      await shot('garage')
      await act('close')
      await page.reload()
      await ready()
      assert.equal(await page.textContent('#cash'), '0')
      await page.keyboard.press('j')
      await act('garage')
      assert.equal(await page.textContent('.workshop strong'), 'Installed ✓')
      await act('jobs')
      await act('crew1')
      await act('play')
      await page.keyboard.press('f')
      await page.waitForFunction(() =>
        document.querySelector('#task').textContent.includes('Drive north'),
      )
      await page.keyboard.press('Escape')
      await act('leave')
    }
    await page.waitForFunction(
      () =>
        document.querySelector('#task').textContent === 'Pick up the package',
    )
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch Dispatch passed' : 'Desktop Dispatch passed')
    await page.close()
  }
} finally {
  await browser.close()
}
