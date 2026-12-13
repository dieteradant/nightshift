import {
  H,
  W,
  north,
  south,
  broadwayPoint,
  onBroadway,
  half,
  diagonalDistance,
} from '../src/broadway.js'
import test from 'node:test'
import { precincts } from '../src/precincts.js'
import assert from 'node:assert/strict'
import {
  constrain,
  Game,
  dist,
  local,
  route,
  RX,
  RY,
  ENDX,
  ENDY,
  street,
} from '../src/game.js'
const tick = (game, controls, frames = 1) => {
  const keys = new Set(controls)
  for (let i = 0; i < frames; i++) game.step(1 / 90, keys)
}
test('starting in the correct lane collects the package', () => {
  const game = new Game()
  tick(game, ['up'], 140)
  assert.equal(game.stop, 1)
  assert.equal(game.phase, 'Reach the checkpoint')
  assert.equal(street(1), 'W 50th St')
})
test('nitro drains and recovers, handbrake slows the car', () => {
  const game = new Game()
  game.traffic = []
  tick(game, ['up', 'boost'], 145)
  const speed = game.p.speed,
    boost = game.p.boost
  assert.ok(speed > 400 && boost < 55)
  tick(game, ['brake'], 85)
  assert.ok(game.p.speed < 100 && game.p.boost > boost)
})
test('high-speed impact triggers patrol and stopping near a cruiser resets the run', () => {
  const g = new Game()
  g.traffic = []
  g.stop = 2
  g.money = 300
  g.strike(g.p.x, g.p.y, 210, true)
  tick(g, [], 1)
  assert.equal(g.heat, 1)
  assert.equal(g.police.length, 1)
  tick(g, [], 620)
  assert.equal(g.heat, 0)
  assert.equal(g.money, 100)
  assert.equal(g.stop, 0)
})
test('all three runs can be driven through traffic using only normal controls', () => {
  const game = new Game(),
    p = game.p
  let deliveries = 0,
    bay = null
  game.onEvent = (e) => {
    if (e === 'delivery') deliveries++
  }
  for (let i = 0; i < 90 * 230 && !game.done; i++) {
    const keys = []
    const q = route(p, game.goal)[1] || game.goal
    const a = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    const delta = Math.atan2(Math.sin(a), Math.cos(a))
    if (Math.abs(delta) > 0.035) keys.push(delta > 0 ? 'right' : 'left')
    if (Math.abs(delta) > 1.1 && p.speed > 72) keys.push('brake')
    else if (p.speed > Math.max(104, dist(p, q) * 1.12)) keys.push('down')
    else if (p.speed < 240) keys.push('up')
    tick(game, keys)
    // A booking ends on the sidewalk. Press F to pull out of the
    // marked curb bay before continuing the delivery.
    if (p.onFoot) {
      assert.ok(game.booking?.held)
      const precinct = precincts[game.booking.id]
      assert.ok(dist(p, precinct) < 0.1)
      game.useCar()
      assert.ok(!p.onFoot)
      bay = precinct.car
      assert.ok(dist(p, bay) < 0.1)
    }
    const { dx, dy } = local(p)
    const inLane = Math.abs(dx) < RX || Math.abs(dy) < RY || onBroadway(p)
    if (inLane) bay = null
    else
      assert.ok(bay && Math.abs(p.x - bay.x) < 16 && Math.abs(p.y - bay.y) < 36)
    assert.ok(p.x >= -RX && p.y >= -RY && p.x <= ENDX + RX && p.y <= ENDY + RY)
  }
  assert.equal(deliveries, 3)
  assert.equal(game.done, true)
  assert.equal(game.goal, null)
  assert.ok(game.money > 0)
})
test('both slanted sidewalks and the central pedestrian plaza are accessible', () => {
  for (const row of [north - 0.5, south + 0.5])
    for (const dir of [-1, 1]) {
      const p = broadwayPoint(row)
      p.x += dir * (half + 17)
      assert.ok(Math.abs(diagonalDistance(p)) > half)
      const target = { ...p }
      constrain(p)
      assert.deepEqual(p, target)
    }
  const p = broadwayPoint(north + 0.5)
  const target = { ...p }
  constrain(p)
  assert.deepEqual(p, target)
})
test('the car crosses the sidewalk and keeps going through walkers until it reaches the building', () => {
  const g = new Game()
  g.traffic = []
  Object.assign(g.p, { x: 2 * W, y: 6.5 * H, a: -Math.PI / 2 })
  tick(g, ['up'], 100)
  assert.ok(g.p.x < 2 * W - RX && g.p.speed > 180)
  assert.ok(g.contacts.size > 0)
  const hits = [...g.contacts.keys()]
  tick(g, ['up'], 90)
  assert.equal(g.p.x, 2 * W - 180 + 25)
  assert.ok(g.p.speed < 5)
  tick(g, ['brake'], 280)
  // Ordinary contacts expire after three seconds. Only the walker
  // assigned to a responding crew can remain at the scene longer.
  const active = hits.filter((id) => g.contacts.has(id))
  assert.equal(active.length, 1)
  assert.ok(g.responders.some((c) => c.key === active[0]))
  tick(g, ['brake'], 90 * 26)
  assert.ok(hits.every((id) => !g.contacts.has(id)))
})
test('traffic braking changes when the signal clears and reverse is distinct from braking', () => {
  const g = new Game()
  const c = g.traffic.find((c) => c.vertical && c.axis === 0 && c.d === 1)
  g.traffic = [c]
  c.lane = [c]
  c.y = 2 * H - 158
  c.speed = 80
  tick(g, [], 1)
  assert.equal(c.braking, true)
  g.clock = 10
  tick(g, [], 1)
  assert.equal(c.braking, false)
  tick(g, ['up'], 60)
  tick(g, ['down'], 1)
  assert.equal(g.p.braking, true)
  tick(g, ['down'], 60)
  assert.equal(g.p.braking, false)
})
test('routing crosses Times Square via Seventh between the Broadway approaches', () => {
  const a = broadwayPoint(2),
    b = broadwayPoint(10)
  const path = [
    a,
    broadwayPoint(3),
    broadwayPoint(north),
    { x: 2 * W, y: north * H },
    { x: 2 * W, y: south * H },
    broadwayPoint(south),
    b,
  ]
  assert.deepEqual(route(a, b), path)
  assert.deepEqual(route(b, a), path.reverse())
})
