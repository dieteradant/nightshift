import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { Duel } from '../src/duo.js'
import { fleet, borrowUnit } from '../src/fleet.js'
import { along, roads, gap, project } from '../src/island.js'
import { lane } from '../src/avenues.js'
import { honk } from '../src/reclaim.js'
import { phaseAt } from '../src/signals.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { random } from '../src/random.js'
const dt = 1 / 90
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
const reload = (g) => recover(save(g)).game
const road = fleet[0].road
function traffic(g, frames = 1) {
  for (let f = 0; f < frames; f++) {
    g.clock += dt
    g.trafficStep(dt)
  }
}
function canal() {
  const g = new Game()
  assert.ok(borrowUnit(g, 0))
  g.traffic = g.traffic.filter((c) => c.segment === road)
  Object.assign(g.p, { speed: 185, beacon: true })
  return g
}
test('all fleet starts clear a passage under throttle with a save midway', () => {
  for (const [index, entry] of fleet.entries()) {
    let g = new Game()
    assert.ok(borrowUnit(g, index))
    const gas = new Set(['up'])
    const seen = new Set()
    let closest = Infinity
    for (
      let n = 0;
      n < 255 && project(g.p, entry.road) < entry.road.len - 72;
      n++
    ) {
      if (n === 77) g = reload(g)
      g.step(dt, gas)
      for (const c of g.traffic)
        if (c.segment === entry.road) {
          closest = Math.min(closest, dist(g.p, c))
          if (c.yielding?.t > 0.65) seen.add(c.d)
        }
    }
    assert.ok(closest > 35 && closest < 50)
    assert.equal(seen.size, 2)
    assert.equal(g.heat, 0)
    assert.equal(g.p.damage, 0)
    assert.ok(g.p.beacon && g.p.unitLoan)
    assert.equal(g.p.style, entry.style)
    assert.equal(g.rescue, null)
  }
})
test('signal out, pass, merge and stop before the Canal Street red with continuous position and heading', () => {
  const g = canal(),
    car = g.traffic[0]
  // Arrive during the red phase of the 16-second Canal light.
  g.clock = 14.5
  let halfway = false,
    back = false,
    red = false
  const origin = car.segment
  for (let n = 0; n < 945 && car.segment === origin; n++) {
    const { x, y, a } = car
    Object.assign(g.p, along(road, 88 + 2.25 * n), { speed: 202.5 })
    traffic(g)
    const travel = Math.hypot(car.x - x, car.y - y)
    assert.ok(Math.abs(travel - dt * car.speed) < 0.01)
    assert.ok(Math.cos(car.a - a) > 0.998)
    if (car.yielding) {
      assert.ok(!car.turn.committed)
      if (car.indicator === 1 && gap(car, road) > 40) halfway = true
      if (car.indicator === -1 && halfway) back = true
      if (n < 180) assert.ok(car.speed >= 60 || n < 28)
    }
    if (
      !car.speed &&
      car.turn?.light &&
      phaseAt(car.turn.light, g.clock) === 'red'
    ) {
      assert.equal(car.yielding, undefined)
      assert.ok(Math.abs(car.s - car.turn.light.bar + 26) < 0.01)
      assert.ok(Math.abs(gap(car, road) - 18) < 0.01)
      red = true
    }
  }
  assert.ok(halfway && back && red)
  assert.notEqual(car.segment, origin)
})
test('the horn warns a nearby leader only, a siren covers oncoming cars too', () => {
  for (const type of ['silent', 'horn', 'siren', 'air', 'opposite']) {
    const g = canal()
    g.p.beacon = type !== 'horn' && type !== 'silent'
    if (type === 'air') g.p.air = 25
    if (type === 'opposite') g.p.a += Math.PI
    if (type === 'horn') assert.ok(honk(g))
    Object.assign(g.traffic[1], along(road, 364, -18), {
      a: road.a + Math.PI,
      s: 364,
    })
    traffic(g, 15)
    assert.equal(!!g.traffic[0].yielding, ['horn', 'siren'].includes(type))
    assert.equal(!!g.traffic[1].yielding, type === 'siren')
  }
})
test('no shoulder maneuver into an angled parked car, through a junction or on a narrow road', () => {
  for (const reason of ['parked', 'junction', 'narrow', 'marked', 'redQueue']) {
    const g = canal(),
      car = g.traffic[0]
    if (reason === 'parked')
      g.parked.push({ ...along(road, 328, 58), a: road.a + 1.4, speed: 0 })
    if (reason === 'junction')
      Object.assign(car, along(road, 452, 18), { s: 452 })
    if (reason === 'redQueue') car.speed = 0
    if (reason === 'marked') g.rescue = { kind: 'patrol', stage: 'trail', car }
    if (reason === 'narrow') {
      const r = roads.find(
        (r) => r.w === 35 && r.len > 570 && lane(r, 1) === 18,
      )
      Object.assign(car, along(r, 210, 18), { s: 210, segment: r })
      Object.assign(g.p, along(r, 88))
    }
    traffic(g)
    assert.ok(!car.yielding, reason)
  }
})
test('a mid-steer save restores the same cars and rejects corrupt steering progress', () => {
  const g = canal()
  traffic(g, 48)
  const h = reload(g)
  assert.deepEqual(h.traffic[0].yielding, g.traffic[0].yielding)
  for (let n = 0; n < 290; n++) {
    traffic(g)
    traffic(h)
    assert.ok(dist(g.traffic[0], h.traffic[0]) < 1e-6)
  }
  const other = canal()
  traffic(other, 20)
  const bad = save(other)
  bad.world.street[0][19][1] = 3
  assert.throws(() => recover(bad))
})
test('inner avenue traffic leaves space down the middle, restores, and returns before the crossing', () => {
  let g = new Game()
  const c = g.traffic.find(
    (c) =>
      c.vertical &&
      c.axis === 2400 &&
      c.d === -1 &&
      c.side === 22 &&
      !c.diagonal,
  )
  g.traffic = [c]
  c.lane.splice(0, c.lane.length, c)
  Object.assign(c, { x: 2422, y: 470, a: 0, speed: 90 })
  g.relocate({ x: 2400, y: 600, a: 0 }, false)
  Object.assign(g.p, { speed: 190, beacon: true, style: 10 })
  traffic(g, 46)
  assert.ok(c.x > 2430 && c.indicator === 1)
  g = reload(g)
  const q = g.traffic[0]
  assert.equal(q.x, c.x)
  assert.equal(q.indicator, 1)
  g.p.beacon = false
  g.p.x = 2300
  traffic(g, 235)
  assert.equal(q.x, 2422)
  assert.equal(q.a, 0)
  assert.ok(!q.yielding && !q.indicator)
})
test('free drive protects active jobs and keeps the original car on return', () => {
  const g = new Game(),
    start = { ...g.p }
  g.heat = 1
  assert.equal(borrowUnit(g, 0), false)
  g.heat = 0
  assert.ok(borrowUnit(g, 0))
  assert.ok(borrowUnit(g, 1))
  assert.ok(!g.parked.some((c) => c.unitLoan))
  const door = g.returnPoint
  g.visitPark()
  assert.ok(g.p.onFoot && dist(g.p, door) < 1)
  assert.ok(g.targetCar && dist(g.targetCar, start) < 1)
  assert.ok(g.parked.some((c) => dist(c, start) < 2 && !c.unitLoan))
  assert.equal(g.parked.filter((c) => c.unitLoan).length, 1)
})
test('either local driver can signal, passengers cannot change the driver’s siren', () => {
  const sound = []
  const m = new Duel(undefined, 'roam', (key) => sound.push(key))
  const [a, b] = m.drivers
  assert.ok(!m.signal(0))
  m.use(0)
  m.use(1)
  m.step(dt, [new Set(), new Set()])
  assert.ok(m.signal(0) && sound.includes('horn'))
  assert.ok(!m.signal(0))
  b.p.style = 8
  assert.ok(m.signal(1) && b.p.beacon && !a.p.beacon)
  const c = {
    ...along(road, 230, 18),
    d: 1,
    segment: road,
    s: 230,
    speed: 76,
    pace: 100,
    style: 0,
    choose: random(17),
  }
  Object.assign(b.p, along(road, 80), { speed: 196 })
  a.traffic.push(c)
  a.trafficStep(dt, b)
  assert.ok(c.yielding)
  m.passenger = b
  assert.ok(!m.signal(1))
  m.passenger = null
  assert.ok(m.signal(1) && !b.p.beacon)
})
test('a driver waits to merge when a passing vehicle switches off its siren alongside', () => {
  const g = canal(),
    c = g.traffic[0]
  for (let n = 0; n < 160 && c.yielding?.t !== 1; n++) {
    Object.assign(g.p, along(road, c.s - 90))
    traffic(g)
  }
  assert.equal(c.yielding.t, 1)
  g.p.beacon = false
  for (let n = 0; n < 175; n++) {
    Object.assign(g.p, along(road, c.s, 18))
    traffic(g)
    assert.equal(c.yielding.t, 1)
    assert.ok(dist(g.p, c) >= 25)
  }
  assert.ok(c.s < road.len - 125)
  Object.assign(g.p, along(road, road.len + 220))
  traffic(g, 220)
  assert.ok(!c.yielding)
})
