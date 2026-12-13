import test from 'node:test'
import assert from 'node:assert/strict'
import { Duel, courses, colors } from '../src/duo.js'
import { rideAvailable } from '../src/duo-street.js'
import { dist, constrain } from '../src/game.js'
import { clearance } from '../src/access.js'
const idle = new Set(),
  gas = new Set(['up']),
  dt = 1 / 90
function run(m, n = 1, keys = [idle, idle]) {
  for (let i = 0; i < n; i++) m.step(dt, keys)
}
test('all six districts have two accessible cars per start and exchange, with synchronized starts', () => {
  for (const course of courses) {
    const m = new Duel(course, 'relay')
    const [a, b] = m.drivers
    assert.equal(a.parked, b.parked)
    assert.equal(a.parked.length, 6)
    assert.notEqual(a.targetCar, b.targetCar)
    assert.equal(a.targetCar.style, b.targetCar.style)
    for (const car of a.parked) {
      const q = { ...car }
      assert.ok(constrain(q))
      assert.ok(dist(q, car) < 0.001)
      assert.ok(!a.traffic.some((c) => dist(car, c) < 44))
    }
    m.use(0)
    m.use(1)
    run(m, 270, [gas, gas])
    assert.ok(a.p.onFoot && b.p.onFoot)
    run(m, 1, [gas, gas])
    assert.equal(a.parked.length, 4)
    // Cross slopes differ slightly between lanes on the same road.
    assert.ok(a.p.speed > 0 && b.p.speed > 0)
    assert.equal(a.clock, b.clock)
    assert.equal(a.p.style, b.p.style)
    assert.equal(a.p.boost, b.p.boost)
  }
})
test('contested car claims use distance rather than player order and preserve an exact tie', () => {
  const m = new Duel(courses[0], 'roam'),
    [a, b] = m.drivers
  const car = a.parked[0]
  Object.assign(b.p, { x: car.x, y: car.y + 38 })
  m.use(0)
  m.use(1)
  run(m)
  assert.ok(a.p.onFoot && b.p.onFoot)
  b.p.y -= 3
  m.use(0)
  m.use(1)
  run(m)
  assert.ok(a.p.onFoot && !b.p.onFoot)
  assert.equal(a.parked.length, 1)
  assert.equal(b.p.finish, car.finish)
  assert.equal(b.p.driverColor, colors[1])
})
test('each player can board, request a stop and take over the same moving car', () => {
  for (const owner of [0, 1]) {
    const m = new Duel(courses[0], 'roam')
    const g = m.drivers[owner],
      rider = m.drivers[1 - owner]
    m.use(owner)
    run(m)
    Object.assign(rider.p, { x: g.p.x + (owner ? -1 : 1) * 24, y: g.p.y })
    assert.ok(rideAvailable(rider))
    m.use(1 - owner)
    run(m)
    assert.equal(m.passenger, rider)
    const controls = [idle, idle]
    controls[1 - owner] = gas
    run(m, 10, controls)
    assert.equal(g.p.speed, 0)
    run(m, 65, controls.reverse())
    assert.ok(g.p.speed > 70)
    assert.equal(dist(g.p, rider.p), 0)
    m.reset(owner)
    assert.equal(g.freeze, 0)
    m.use(owner)
    run(m, 210)
    assert.equal(m.passenger, null)
    assert.ok(g.p.onFoot && !rider.p.onFoot)
    assert.equal(rider.p.finish, owner ? 2 : 3)
    assert.equal(g.parked.length, 1)
    assert.ok(rideAvailable(g))
    m.use(owner)
    run(m)
    assert.equal(m.passenger, g)
    m.use(owner)
    run(m)
    assert.ok(g.p.onFoot && !rider.p.onFoot)
    assert.equal(m.passenger, null)
    assert.equal(g.parked.length, 1)
  }
})
test('a moving traffic car leaves the shared lane once, then parks and changes hands', () => {
  const m = new Duel(courses[0], 'roam'),
    [a, b] = m.drivers
  const car = a.traffic.find(
    (c) => c.lane && c.speed > 0 && c.style < 8 && c.x >= 0 && c.y >= 0,
  )
  assert.ok(car)
  Object.assign(b.p, {
    x: car.x + 20 * Math.cos(car.a),
    y: car.y + 20 * Math.sin(car.a),
  })
  assert.equal(b.targetCar, car)
  m.use(1)
  run(m)
  assert.ok(!a.traffic.includes(car) && !car.lane.includes(car))
  assert.equal(b.p.style, car.style)
  assert.equal(b.encounters.drivers, a.encounters.drivers)
  m.use(1)
  run(m)
  assert.ok(b.p.onFoot)
  const parked = b.parked.at(-1)
  Object.assign(a.p, { x: b.p.x, y: b.p.y })
  assert.equal(a.targetCar, parked)
  m.use(0)
  run(m)
  assert.equal(a.p.style, car.style)
  assert.ok(!b.parked.includes(parked))
  assert.equal(a.heat + b.heat, 0)
})
test('opposing feet block a car and cannot walk through its body', () => {
  const m = new Duel(courses[0], 'roam'),
    [a, b] = m.drivers
  m.use(0)
  run(m)
  Object.assign(b.p, { x: a.p.x, y: a.p.y - 90 })
  run(m, 105, [gas, idle])
  assert.ok(clearance(b.p.x, b.p.y, a.p) >= 5)
  assert.equal(a.p.speed, 0)
  run(m, 40, [idle, new Set(['down'])])
  assert.ok(clearance(b.p.x, b.p.y, a.p) >= 5)
})
test('relay gates need wheels, parked deliveries are spent and reset cannot skip the next leg', () => {
  const m = new Duel(courses[1], 'relay'),
    [a, b] = m.drivers
  m.countdown = 0
  const start = { ...a.p }
  Object.assign(a.p, courses[1].steps[0])
  run(m)
  assert.equal(a.score, 0)
  Object.assign(a.p, start)
  m.use(0)
  run(m)
  Object.assign(a.p, a.goal)
  run(m)
  assert.equal(a.score, 1)
  assert.ok(a.p.onFoot)
  const parked = b.parked.at(-1)
  assert.equal(parked.banked, 1)
  assert.notEqual(a.targetCar, parked)
  m.reset(0)
  assert.ok(a.p.onFoot && a.freeze > 0)
  assert.equal(a.score, 1)
  assert.equal(a.parked, b.parked)
  m.seconds = dt
  run(m)
  assert.equal(m.result.winner, 0)
})
