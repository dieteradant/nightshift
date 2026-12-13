import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, route, constrain } from '../src/game.js'
import {
  ranks,
  hire,
  offers,
  quote,
  tip,
  isCab,
  tickTaxi,
  endTaxi,
  radius,
  taxiGoal,
} from '../src/taxi.js'
import { roads } from '../src/island.js'
import { service } from '../src/service.js'
import { snapshot, recover } from '../src/checkpoint.js'

function stopAt(g, q) {
  Object.assign(g.p, { x: q.x, y: q.y, a: q.a, vx: 0, vy: 0, speed: 0 })
}
function wait(g, seconds) {
  for (let i = 0; i < Math.round(90 * seconds); i++) tickTaxi(g, 1 / 90, route)
}
test('all available pickup points fit a cab on land', () => {
  let count = 0
  for (let key = -32; key < roads.length; key++) {
    const q = taxiGoal({ from: key })
    if (!q) continue
    const p = { ...q }
    assert.ok(constrain(p) && dist(p, q) < 0.01, q.name)
    count++
  }
  assert.ok(count > 3000)
  for (const stand of ranks) {
    const g = new Game()
    assert.ok(hire(g, stand, route))
    const p = { ...g.p }
    assert.ok(constrain(p) && dist(p, g.p) < 0.01)
    const { from, to } = quote(stand, route)
    assert.ok(route(from, to).length > 2)
  }
})
test('all three original cab styles can take fares without moving the player or advancing a courier run', () => {
  for (const style of [0, 1, 7]) {
    const g = new Game()
    g.p.style = style
    g.stop = 1
    const start = { ...g.p }
    assert.equal(offers(g).length, 3)
    assert.ok(hire(g, offers(g)[0], route))
    g.visitCity({ name: 'Jump', x: 2000, y: 0, a: 0 })
    g.visitPark()
    assert.equal(dist(g.p, start), 0)
    assert.equal(service(g, 'route'), false)
    for (let i = 0; i < 20; i++) g.step(1 / 90, new Set())
    assert.equal(g.elapsed, 0)
    assert.equal(g.stop, 1)
    g.useCar()
    assert.ok(g.p.onFoot)
    assert.equal(g.taxi, null)
    assert.equal(g.money, 0)
  }
})
test('boarding requires a stop and no pursuit, and an in-progress fare survives a reload and pays only once', () => {
  const g = new Game()
  g.heat = 1
  assert.equal(hire(g, ranks[1], route), false)
  g.heat = 0
  assert.ok(hire(g, ranks[1], route))
  stopAt(g, g.goal)
  g.p.speed = 50
  wait(g, 1.5)
  assert.equal(g.taxi.wait, 0)
  g.p.speed = 0
  g.heat = 2
  wait(g, 1.5)
  assert.equal(g.taxi.wait, 0)
  g.heat = 0
  wait(g, 0.5)
  assert.ok(!g.taxi.riding)
  wait(g, 0.6)
  assert.ok(g.taxi.riding)
  const t = g.taxi
  const full = tip(t)
  g.invincible = 0
  g.strike(g.p.x, g.p.y, 110)
  assert.equal(tip(t), full - 15)
  wait(g, t.limit + 2)
  const extra = tip(t)
  assert.ok(extra > 0 && extra < full - 15)
  const data = JSON.parse(JSON.stringify(snapshot(g, null, { cash: 0 })))
  const restored = recover(data).game
  assert.deepEqual(restored.taxi, t)
  assert.equal(restored.goal.name, 'Pearl St')
  stopAt(restored, restored.goal)
  wait(restored, 1.2)
  assert.equal(restored.trips, 1)
  assert.equal(restored.money, t.base + tip({ ...t, time: t.time + 1.01 }))
  assert.equal(restored.money, restored.fares)
  assert.ok(!restored.taxi.riding)
  wait(restored, 2)
  assert.equal(restored.trips, 1)
  data.world.taxi.to = 999999
  assert.throws(() => recover(data))
})
test('returning from the stand leaves the loaner and original car separately parked, without duplicates', () => {
  const g = new Game()
  assert.ok(hire(g, ranks[0], route))
  assert.ok(isCab(g.p))
  endTaxi(g)
  g.visitPark()
  assert.ok(g.p.onFoot)
  assert.equal(g.parked.length, 2)
  g.useCar(true)
  assert.equal(g.p.style, 9)
  assert.ok(hire(g, ranks[1], route))
  assert.equal(g.parked.length, 1)
  g.p.damage = 100
  g.step(1 / 90, new Set())
  assert.equal(g.taxi, null)
  assert.equal(g.trips, 0)
})
test('arrest cancels the rider before a pending payout', () => {
  const g = new Game()
  hire(g, ranks[1], route)
  g.taxi.riding = true
  stopAt(g, g.goal)
  g.taxi.wait = 0.999
  g.arrest = 2.499
  g.heat = 1
  g.police.push({ x: g.p.x + 30, y: g.p.y, a: 0, speed: 0, style: 8 })
  g.step(1 / 90, new Set())
  assert.ok(g.resetUntil > g.clock)
  assert.equal(g.trips, 0)
  assert.equal(g.taxi, null)
})
test('drive the Wall Street fare through the turns to Pearl Street with downtown traffic running', () => {
  const g = new Game(),
    p = g.p
  assert.ok(hire(g, ranks[1], route))
  for (let i = 0; i < 90 * 46 && g.taxi && !g.trips; i++) {
    const q = route(p, g.goal)[1],
      angle = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
    const keys = new Set()
    if (dist(p, g.goal) < radius - 5) keys.add('brake')
    else {
      if (Math.abs(delta) > 0.05) keys.add(delta > 0 ? 'right' : 'left')
      if (p.speed > 55 && Math.abs(delta) > 1) keys.add('brake')
      else if (p.speed < 70) keys.add('up')
    }
    g.step(1 / 90, keys)
  }
  assert.equal(g.trips, 1)
  assert.ok(g.money >= 105)
  assert.ok(g.taxi && !g.taxi.riding)
  assert.equal(g.departure.q.name, 'Pearl St')
})
