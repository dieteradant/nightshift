import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Run a full round and rematch with the Canvas fallback.
const browser = await chromium.launch({ args: ['--disable-webgl'] })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 980, height: 600 },
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    let time = performance.now()
    window.requestAnimationFrame = (callback) =>
      request(() => callback((time += 80)))
  })
  await page.goto(new URL('../Nightshift.html', import.meta.url).href)
  await page.waitForSelector('#task:not(:empty)')
  await page.keyboard.press('2')
  await page.click('[data-mode="cargo"]')
  await page.selectOption('#duo select', '1')
  await page.click('.duo-start')
  await page.keyboard.down('w')
  await page.waitForFunction(
    () =>
      document.querySelector('.duo-info strong').textContent.includes('Keep'),
    null,
    { timeout: 45000 },
  )
  await page.keyboard.up('w')
  await page.waitForSelector('.duo-change', { timeout: 60000 })
  assert.equal(await page.locator('#duo h2').textContent(), 'Player 1 wins')
  assert.match(await page.locator('.duo-summary').textContent(), /20\.0 s/)
  assert.match(await page.locator('.duo-record').textContent(), /1 – 0/)
  await page.click('.duo-start')
  await page.waitForFunction(() =>
    document.querySelector('.duo-info strong').textContent.includes('Collect'),
  )
  await page.keyboard.press('Escape')
  await page.waitForSelector('.duo-change')
  assert.match(await page.locator('.duo-summary').textContent(), /P1 +0\.0 s/)
  await page.click('.duo-exit')
  await page.waitForSelector('#hud:visible')
  assert.deepEqual(errors, [])
  console.log('Offline Hot Cargo win, scoring, rematch and return passed')
} finally {
  await browser.close()
}
