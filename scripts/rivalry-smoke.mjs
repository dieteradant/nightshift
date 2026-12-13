import { chromium } from 'playwright'
import { Game } from '../src/game.js'
import { profile, settle, contracts } from '../src/dispatch.js'
import { snapshot } from '../src/checkpoint.js'
import { bouts } from '../src/bouts.js'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

mkdirSync('.cache', { recursive: true })
const f = profile(),
  g = new Game()
for (let n = 0; n < 2; n++)
  settle(f, {
    i: 0,
    job: contracts[0],
    result: { success: true, elapsed: 580 },
  })
assert.equal(f.grudges[1], 2)
g.relocate({ ...bouts[2], a: 0 }, true)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 800 },
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.setDefaultTimeout(75000)
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('nightshift.career.1')))
  await page.addInitScript(
    (raw) => {
      if (!localStorage.getItem('nightshift.career.1'))
        localStorage.setItem('nightshift.career.1', raw)
    },
    JSON.stringify(snapshot(g, null, f)),
  )
  await page.goto(new URL('../Nightshift.html', import.meta.url).href)
  await page.click('[data-slot-action=play]')
  await page.waitForSelector('#turfInfo:text("Hostile")')
  await page.keyboard.down('w')
  await page.waitForSelector('#hud.fighting')
  await page.keyboard.up('w')
  await page.click('#pause')
  assert.equal((await read()).world.fight.team, 1)
  await page.reload()
  await page.click('[data-slot-action=play]')
  await page.waitForSelector('#hud.fighting')
  await page.keyboard.down('Space')
  await page.waitForFunction(
    () =>
      document.querySelector('#stamina').style.getPropertyValue('--energy') !==
      '100%',
  )
  await page.screenshot({ path: '.cache/bout-street.jpg', quality: 92 })
  await page.waitForSelector('#hud:not(.fighting)')
  await page.keyboard.up('Space')
  await page.click('#pause')
  const saved = await read()
  assert.equal(saved.cash, f.cash)
  assert.equal(saved.grudges[1], 1)
  assert.equal(saved.world.fight, null)
  await page.reload()
  await page.click('[data-slot-action=play]')
  await page.waitForSelector('#turfInfo:text("Wary")')
  assert.deepEqual(errors, [])
  console.log(
    'Hostile crew, save, reload, street encounter and reduced rivalry passed',
  )
} finally {
  await browser.close()
}
