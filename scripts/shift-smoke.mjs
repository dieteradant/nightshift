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
    page.setDefaultTimeout(75000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
    const shot = (n) =>
      page.screenshot({
        path: '.cache/shifts-' + (mobile ? 'm' : 'd') + n + '.jpg',
        quality: 92,
        animations: 'disabled',
      })
    const slot = (op) => click('[data-slot-action="' + op + '"]')
    const job = (op) => click('[data-act="' + op + '"]')
    const visit = async (label) => {
      await click('#radar')
      await page.selectOption('#destinations', { label })
      await page.waitForSelector('#menu', { state: 'hidden' })
    }
    await visit('Financial District')
    await page.waitForFunction(
      () =>
        document.querySelector('#district').textContent ===
        'Financial District',
    )
    if (mobile) {
      await click('#pause')
      await click('#openSaves')
    } else await page.keyboard.press('k')
    await click('[data-slot-action="save"][data-index="0"]')
    await page.waitForSelector('#slotMap0')
    await click('#shiftBook .corner')
    if (mobile) await click('#resume')
    await visit('Broadway Diner')
    await click('#useCar')
    await page.waitForFunction(
      () => document.querySelector('#run').textContent === 'Interior',
    )
    await page.reload()
    await page.waitForSelector('[data-slot-action="play"]')
    await shot('welcome')
    assert.equal(await page.textContent('#task'), 'Broadway Diner')
    await slot('slots')
    await click('[data-slot-action="save"][data-index="1"]')
    await page.waitForSelector('#slotMap1')
    await shot('book')
    await click('[data-slot-action="load"][data-index="0"]')
    await slot('confirm')
    await slot('play')
    await page.waitForFunction(
      () =>
        document.querySelector('#district').textContent ===
        'Financial District',
    )
    await click('#dispatchButton')
    await job('crew1')
    await job('play')
    if (mobile) await click('#useCar')
    else await page.keyboard.press('f')
    await page.waitForFunction(() =>
      document.querySelector('#task').textContent.includes('Drive north'),
    )
    await page.reload()
    await page.waitForSelector('[data-slot-action="play"]')
    await shot('job')
    assert.match(await page.textContent('#task'), /Drive north/)
    const timer = await page.textContent('#run')
    await slot('slots')
    await click('#shiftBook .corner')
    assert.equal(await page.textContent('#run'), timer)
    await slot('play')
    await click('#pause')
    await job('files')
    await click('[data-slot-action="save"][data-index="2"]')
    await page.waitForSelector('#slotMap2')
    await shot('jobsaved')
    await click('[data-slot-action="save"][data-index="0"]')
    await slot('back')
    await click('#shiftBook .corner')
    await job('leave')
    await page.waitForFunction(
      () =>
        document.querySelector('#district').textContent ===
        'Financial District',
    )
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch saves passed' : 'Desktop saves passed')
    await page.close()
  }
} finally {
  await browser.close()
}
