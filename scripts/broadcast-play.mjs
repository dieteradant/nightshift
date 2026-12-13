import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { broadcasts } from '../src/dial.js'
const server = await preview({
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 680 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (resp) => {
    if (resp.status() >= 400) errors.push(resp.url())
  })
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.records = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 50)
        window.records.push({
          time: this.context.currentTime,
          when: args[0],
          offset: args[1],
          duration: this.buffer.duration,
        })
      return start.apply(this, args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#task:not(:empty)')
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.records.length === 1)
  await page.keyboard.press('n')
  await page.waitForSelector('#tuner[open]')
  const [a, b] = broadcasts[1].songs
  assert.equal(await page.textContent('#track'), a.title)
  await page.waitForFunction(
    (title) => document.querySelector('#track').textContent === title,
    b.title,
    { timeout: 85000 },
  )
  const records = await page.evaluate(() => window.records)
  assert.equal(records.length, 2)
  const [first, second] = records
  assert.ok(Math.abs(first.offset - first.when) < 0.01)
  assert.ok(Math.abs(first.duration - a.length) < 0.06)
  assert.ok(Math.abs(second.duration - b.length) < 0.06)
  assert.ok(
    second.time < second.when && Math.abs(second.when - a.length) < 0.01,
  )
  console.log(
    a.title,
    '→',
    b.title,
    'cued',
    (second.when - second.time).toFixed(2),
    'seconds before the switch',
  )
  await page.keyboard.press('n')
  await page.waitForFunction(
    (title) => document.querySelector('#stationTrack').textContent === title,
    b.title,
  )
  assert.equal(await page.evaluate(() => window.records.length), 2)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
