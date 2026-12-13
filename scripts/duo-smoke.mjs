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
        : { width: 1400, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
    })
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 400))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (s) =>
      page.screenshot({
        path: '.cache/duo' + (mobile ? '-m' : '') + s + '.jpg',
        quality: 94,
      })
    const save = () => page.evaluate(() => JSON.stringify(localStorage))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const before = await page.locator('#task').textContent()
    if (mobile) {
      await click('#pause')
      await click('#duoMenu')
    } else await page.keyboard.press('2')
    await page.waitForSelector('.duo-setup:visible')
    const saved = await save()
    await shot('-setup')
    await page.selectOption('#duo select', '1')
    await click('.duo-start')
    await page.waitForSelector('.duo-count:empty', { state: 'attached' })
    const cdp = await page.context().newCDPSession(page)
    if (mobile) {
      const touchPoints = await page
        .locator('[data-drive="up"]')
        .evaluateAll((bs) =>
          bs.map((b, id) => {
            const { x, y, width, height } = b.getBoundingClientRect()
            return { x: x + width / 2, y: y + height / 2, id }
          }),
        )
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints,
      })
    } else {
      await page.keyboard.down('w')
      await page.keyboard.down('ArrowUp')
      await page.keyboard.down('ShiftLeft')
    }
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.duo-dash strong')].every(
        (e) => Number(e.textContent) > 15,
      ),
    )
    if (mobile)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    else {
      await page.keyboard.up('ArrowUp')
      await page.keyboard.down('ArrowLeft')
      await page.waitForFunction(
        () =>
          Number(document.querySelector('.duo-dash strong').textContent) > 48,
      )
    }
    await shot('-drive')
    if (!mobile)
      for (const k of ['ShiftLeft', 'ArrowLeft', 'w']) await page.keyboard.up(k)
    await click('.duo-time')
    await page.waitForSelector('.duo-change')
    assert.equal(await page.locator('#duo h2').textContent(), 'Paused')
    assert.ok((await save()) === saved)
    await click('.duo-change')
    await click('[data-mode="cargo"]')
    await click('.duo-start')
    await page.waitForFunction(() =>
      document
        .querySelector('.duo-info strong')
        .textContent.includes('Collect'),
    )
    await click('.duo-time')
    await click('.duo-exit')
    await page.waitForSelector('#hud:visible')
    assert.equal(await page.locator('#task').textContent(), before)
    assert.ok((await save()) === saved)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'keyboard', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
