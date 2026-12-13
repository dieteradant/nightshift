import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { roads, nearest, along, span, underSpan } from '../src/island.js'
import { startGetaway, getaways } from '../src/pursuit.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { wallContact } from '../src/lots.js'

const dt = 1 / 90
function run(game, n, ...buttons) {
  const keys = new Set(buttons)
  for (let i = 0; i < n; i++) game.step(dt, keys)
}
function copy(g) {
  return recover(
    JSON.parse(JSON.stringify(snapshot(g, null, { cash: g.money }))),
  ).game
}
function start(i) {
  const g = new Game()
  assert.ok(startGetaway(g, i))
  assert.equal(g.heat, getaways[i].stars)
  assert.ok(!startGetaway(g, (i + 1) % 3))
  return g
}
test('a foot patrol has to get out and catch up, then it can arrest a stationary runner', () => {
  const g = start(0)
  g.money = 350
  assert.ok(g.p.onFoot)
  run(g, 180)
  const car = g.police[0]
  assert.ok(car.officer)
  assert.equal(car.speed, 0)
  assert.equal(g.arrest, 0)
  const gap = dist(g.p, car.officer)
  const restored = copy(g)
  for (const game of [restored, g]) run(game, 105)
  assert.deepEqual(restored.police[0].officer, car.officer)
  assert.ok(dist(g.p, car.officer) < gap)
  run(g, 245)
  assert.equal(g.heat, 0)
  assert.equal(g.getaway, null)
  assert.equal(g.money, 150)
  assert.equal(g.police.length, 0)
  assert.ok(g.resetUntil > g.clock)
})
test('an officer returns to the parked cruiser before resuming the car chase', () => {
  const g = start(0)
  run(g, 215)
  const c = g.police[0]
  assert.ok(c.officer)
  g.useCar(true)
  assert.ok(!g.p.onFoot)
  run(g, 1, 'up')
  assert.ok(c.officer?.returning)
  assert.equal(c.speed, 0)
  run(g, 145, 'up')
  assert.ok(!c.officer)
  assert.ok(c.speed > 0)
})
test('sprint up Eighth Avenue to outrun the foot patrol and earn a single payout', () => {
  const g = start(0)
  run(g, 1250, 'up', 'boost')
  assert.equal(g.heat, 0)
  assert.equal(g.money, 350)
  assert.equal(g.getaway, null)
  assert.ok(g.p.onFoot)
  const restored = copy(g)
  run(restored, 120)
  assert.equal(restored.money, 350)
})
test('a patrol follows the bends from Pearl Street through Maiden Lane to Wall Street', () => {
  const g = new Game()
  Object.assign(g.p, { x: 7215, y: 37095 })
  const car = { x: 7945, y: 35412, a: 0, style: 8, speed: 0 }
  g.police.push(car)
  g.alertPolice()
  const streets = new Set()
  for (let n = 0; n < 1150 && g.heat; n++) {
    const prev = { ...car }
    g.clock += dt
    g.pursuit(dt)
    assert.ok(dist(prev, car) < 3.2)
    assert.ok(!wallContact(car, 9, 21))
    streets.add(nearest(car)?.name)
  }
  assert.ok(streets.has('Maiden Ln'))
  assert.ok(streets.has('Wall St'))
  assert.ok(g.resetUntil > g.clock)
})
test('a route can enter the patrol routing radius partway through a street segment', () => {
  const g = new Game()
  Object.assign(g.p, { x: 6414, y: 36954 })
  const c = { x: 7945, y: 35412, a: 0, style: 8, speed: 0 }
  g.police.push(c)
  g.alertPolice()
  for (let i = 0; i < 1500 && g.heat; i++) {
    g.clock += dt
    g.pursuit(dt)
  }
  assert.ok(g.resetUntil > g.clock)
  assert.ok(dist(c, g.p) < 70)
})
test('patrols on the raised deck cannot arrest the player on the street below', () => {
  const g = new Game()
  g.visitCity({ ...along(span, 1920), deck: false, a: Math.PI })
  assert.ok(underSpan(g.p))
  const c = { ...along(span, 1920), style: 8, speed: 0 }
  g.police.push(c)
  g.alertPolice()
  for (let i = 0; i < 60; i++) g.pursuit(dt)
  assert.equal(g.arrest, 0)
  assert.ok(c.deck)
  assert.ok(!g.tracked)
})
test('West Street getaway can be completed in traffic by steering through the bends', () => {
  const g = start(1),
    p = g.p
  const west = [
    2551, 523, 361, 2835, 1237, 969, 1071, 3384, 2629, 2876, 1200, 2355,
  ].map((i) => roads[i])
  let i = 0
  for (let n = 0; n < 90 * 18 && g.heat; n++) {
    if (p.y < west[i].v + 130 && i < west.length - 1) i++
    const q = along(west[i], west[i].len, 49)
    const a = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    const err = Math.atan2(Math.sin(a), Math.cos(a))
    const keys = new Set(['up'])
    if (g.clock > 3.8) keys.add('boost')
    if (Math.abs(err) > 0.018) keys.add(err > 0 ? 'right' : 'left')
    g.step(dt, keys)
  }
  assert.equal(g.heat, 0)
  assert.equal(g.money, 900)
  assert.equal(g.getaway, null)
})
test('a five-star searchlight holds heat and survives saving and reloading the chase', () => {
  const g = start(2)
  run(g, 120)
  assert.equal(g.police.length, 4)
  assert.ok(g.airUnit.locked)
  const h = copy(g),
    before = g.cooldown
  for (const game of [g, h]) run(game, 40)
  assert.equal(g.cooldown, before)
  assert.deepEqual(h.airUnit, g.airUnit)
  assert.deepEqual(h.getaway, g.getaway)
  assert.deepEqual(h.police, g.police)
  run(h, 330)
  assert.equal(h.heat, 0)
  assert.equal(h.airUnit, null)
  assert.equal(h.money, 0)
})
test('nitro on the Brooklyn Bridge clears all five stars and pays the reward', () => {
  const g = start(2),
    ranks = new Set()
  for (let i = 0; i < 2000 && g.heat; i++) {
    ranks.add(g.heat)
    run(g, 1, 'up', 'boost')
    if (g.heat < 4) assert.equal(g.airUnit, null)
  }
  assert.deepEqual([...ranks], [5, 4, 3, 2, 1])
  assert.equal(g.money, 1600)
  assert.equal(g.police.length, 0)
  assert.equal(g.getaway, null)
  assert.ok(g.p.deck)
})
