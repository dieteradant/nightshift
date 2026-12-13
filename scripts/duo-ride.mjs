import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Check both seats with ordinary input on the Canvas fallback.
const browser = await chromium.launch({ args: ['--disable-webgl'] })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 980, height: 600 },
  })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('../Nightshift.html', import.meta.url).href)
  await page.waitForSelector('#task:not(:empty)')
  await page.keyboard.press('2')
  await page.click('[data-mode=roam]')
  await page.click('.duo-start')
  const info = page.locator('.duo-info')
  const p1 = info.nth(0),
    p2 = info.nth(1)
  await p1.getByText('F · Take Vela').waitFor()
  await page.keyboard.press('f')
  await p1.getByText(/Vela · P2/).waitFor()
  await page.keyboard.down('ArrowRight')
  await p2.getByText(/Ride with P1/).waitFor()
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Enter')
  await p1.getByText('Driving together').waitFor()
  await p2.getByText('Passenger').waitFor()
  await page.keyboard.down('w')
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.duo-dash strong')].every(
      (e) => Number(e.textContent) > 15,
    ),
  )
  await page.keyboard.up('w')
  await page.keyboard.press('f')
  await p2.getByText('You’re driving').waitFor()
  assert.equal(await page.locator('.duo-pane.walking').count(), 1)
  await page.keyboard.down('ArrowUp')
  await page.waitForFunction(
    () =>
      Number(document.querySelectorAll('.duo-dash strong')[1].textContent) > 15,
  )
  await page.keyboard.up('ArrowUp')
  await page.keyboard.press('Escape')
  await page.click('.duo-exit')
  await page.waitForSelector('#hud:visible')
  assert.deepEqual(errors, [])
  console.log(
    'Free roam passenger pickup, handover at speed and P2 drive passed',
  )
} finally {
  await browser.close()
}
