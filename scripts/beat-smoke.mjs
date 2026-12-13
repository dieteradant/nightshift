import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { Game } from '../src/game.js'
import { snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { sights } from '../src/places.js'
import { stream } from '../src/avenues.js'
import { witness } from '../src/search.js'

mkdirSync('.cache', { recursive: true })
const saved = (g) => JSON.stringify(snapshot(g, null, profile()))
function pearlStreet() {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'Financial District'))
  stream(g)
  // Wait for a civilian to queue behind an on-duty cruiser at a real red.
  for (let i = 0; i < 1996; i++) {
    g.clock += 1 / 90
    g.trafficStep(1 / 90)
  }
  const c = g.traffic.find(
    (c) => c.segment?.id === 5496 && c.style === 0 && witness(g, c),
  )
  assert.equal(c.speed, 0)
  g.relocate(
    { x: c.x - 20 * Math.cos(c.a), y: c.y - 20 * Math.sin(c.a), a: c.a },
    true,
  )
  assert.ok(g.targetCar === c)
  return saved(g)
}
function switchAtCurb() {
  const g = new Game()
  g.relocate({ x: 4800, y: 4510, a: 0 }, false)
  g.alertPolice()
  g.parked.push({
    x: 4752,
    y: 3050,
    a: 0,
    speed: 0,
    parked: true,
    style: 3,
    damage: 0,
    fuel: 100,
  })
  g.relocate({ x: 4772, y: 3050, a: 0 }, true)
  const idle = new Set()
  for (let n = 0; n < 45; n++) g.step(1 / 90, idle)
  return saved(g)
}
const theft = pearlStreet(),
  swap = switchAtCurb()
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
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    const click = (s) => page.locator(s)[mobile ? 'tap' : 'click']()
    const shot = (name) =>
      page.screenshot({
        path: '.cache/beat-' + (mobile ? 'mobile-' : '') + name + '.jpg',
        quality: 94,
        animations: 'disabled',
      })
    const use = () => (mobile ? click('#useCar') : page.keyboard.press('f'))
    await page.goto(new URL('../Nightshift.html', import.meta.url).href)
    await page.waitForSelector('#task:not(:empty)')
    async function load(data) {
      await click('#pause')
      await page.evaluate(
        (d) => localStorage.setItem('nightshift.career.1', d),
        data,
      )
      await page.reload()
      await click('[data-slot-action=play]')
    }
    await load(theft)
    await page.waitForSelector('#useCar.watched:visible')
    assert.match(await page.textContent('#carAction'), /★/)
    await shot('witness')
    await use()
    await page.waitForSelector('#chase:visible')
    assert.equal(await page.locator('#stars .hot').count(), 1)
    await shot('pursuit')
    await load(swap)
    await page.locator('#carAction', { hasText: 'Switch' }).waitFor()
    await use()
    await page.locator('#chaseLabel', { hasText: 'Car switch' }).waitFor()
    await shot('switch')
    await page.waitForSelector('#chase', { state: 'hidden' })
    const done = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nightshift.career.1')),
    )
    assert.equal(done.world.player.style, 3)
    assert.equal(done.world.police.length, 0)
    assert.ok(!done.world.search)
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch passed' : 'Keyboard passed')
    await page.close()
  }
} finally {
  await browser.close()
}
