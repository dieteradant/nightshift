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
    page.setDefaultTimeout(25000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/phone' + (mobile ? '-m' : '') + name + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const directory = async () => {
      if (mobile) {
        await click('#pause')
        await click('#phoneMenu')
      } else await page.keyboard.press('p')
      await page.waitForSelector('#phones[open]')
    }
    const answer = async () => {
      await page.waitForFunction(
        () =>
          document.querySelector('#carAction').textContent === 'Answer phone',
      )
      if (mobile) await click('#useCar')
      else await page.keyboard.press('f')
      await page.waitForSelector('#phones[open]')
    }
    await directory()
    assert.equal(await page.locator('#phones article').count(), 6)
    assert.equal(await page.locator('#phones button:disabled').count(), 3)
    await shot('')
    await click('[data-phone="0"]')
    await page.waitForTimeout(1000)
    await shot('-world')
    await answer()
    await shot('-call')
    await click('#phones .hang')
    await answer()
    await click('[data-phone="0"]')
    await page.waitForSelector('#hud.in-job')
    await page.waitForFunction(() =>
      document.getElementById('task').textContent.includes('Run north'),
    )
    if (!mobile) {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForSelector('[data-act=leave]', { timeout: 50000 })
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      assert.match(await page.locator('#dispatch').innerText(), /550/)
      await shot('-paid')
      await click('[data-act=leave]')
      await directory()
      assert.equal(await page.locator('[data-phone="1"]').isEnabled(), true)
      await click('[data-phone="1"]')
      await answer()
      await click('[data-phone="1"]')
      await page.waitForSelector('#hud.in-job')
      await page.keyboard.press('f')
      await page.waitForFunction(() =>
        document.querySelector('#task').textContent.includes('pit one'),
      )
      await page.keyboard.press('j')
    } else await click('#pause')
    await click('[data-act=phone]')
    await page.waitForSelector('#hud.in-job')
    await click('#pause')
    await click('[data-act=leave]')
    await page.waitForSelector('#hud:not(.in-job)')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'touch' : 'desktop', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
