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
        : { width: 1160, height: 720 },
      isMobile: mobile,
      hasTouch: mobile,
    })
    page.setDefaultTimeout(120000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 400))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (s) =>
      page.screenshot({
        path: '.cache/police' + (mobile ? '-m' : '') + s + '.jpg',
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
    const cdp = await page.context().newCDPSession(page)
    async function hold(action) {
      const touchPoints = await page
        .locator('[data-drive="' + action + '"]')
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
    }
    const release = () =>
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    async function use() {
      if (mobile) {
        await hold('use')
        await release()
      } else {
        await page.keyboard.press('f')
        await page.keyboard.press('Enter')
      }
    }
    await click('[data-mode=roam]')
    assert.equal(
      await page.getAttribute('[data-response=patrol]', 'aria-pressed'),
      'true',
    )
    await click('[data-response="6"]')
    await shot('-setup')
    await click('.duo-start')
    await page.waitForSelector('.duo-heat:visible')
    await use()
    await page.waitForSelector('.duo-pane.walking', { state: 'detached' })
    if (mobile) await hold('up')
    else {
      await page.keyboard.down('w')
      await page.keyboard.down('ArrowUp')
    }
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.duo-dash strong')].every(
        (e) => +e.textContent > 19,
      ),
    )
    assert.deepEqual(await page.locator('.duo-heat span').allTextContents(), [
      '★★★★★★',
      '★★★★★★',
    ])
    await shot('-chase')
    if (mobile) await release()
    else {
      await page.keyboard.up('w')
      await page.keyboard.up('ArrowUp')
    }
    await click('.duo-time')
    await page.locator('#duo h2', { hasText: 'Paused' }).waitFor()
    assert.match(await page.textContent('.duo-record'), /6★ getaway/)
    await click('.duo-start')
    await page.waitForSelector('.duo-change')
    assert.equal(await page.textContent('#duo h2'), 'Getaway failed')
    assert.match(await page.textContent('.duo-summary'), /busted/)
    await click('.duo-start')
    await page.waitForSelector('.duo-count:visible')
    await click('.duo-time')
    await click('.duo-change')
    await click('[data-response=off]')
    await click('.duo-start')
    await page.waitForSelector('.duo-info:visible')
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.duo-heat')].every((e) => e.hidden),
    )
    await click('.duo-time')
    assert.match(await page.textContent('.duo-record'), /Police off/)
    await click('.duo-exit')
    await page.waitForSelector('#hud:visible')
    assert.equal(await page.locator('#task').textContent(), before)
    assert.equal(await save(), saved)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'keyboard', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
