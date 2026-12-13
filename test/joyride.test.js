import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, constrain } from '../src/game.js'
import { visitRide, tickScene, endScene } from '../src/encounters.js'
import { carCalls } from '../src/car-calls.js'
import { beginRide, driveAway } from '../src/joyride.js'
import { reportTheft, assistTick } from '../src/street-response.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { driveSegment, lane } from '../src/avenues.js'
import { phaseAt, signalAt } from '../src/signals.js'
import { along } from '../src/island.js'

const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const reload = (g) => recover(save(g)).game
const dt = 1 / 90,
  keys = new Set(['boost'])
function call(i = 0) {
  const g = new Game()
  assert.ok(visitRide(g, i))
  return g
}
function run(g, until, n = 500) {
  for (let f = 0; f < n && !until(); f++) g.step(dt, keys)
  assert.ok(until())
}
function parked() {
  const q = carCalls[2],
    g = new Game()
  g.relocate(q.end, false)
  Object.assign(g.p, { style: 3, finish: 2, damage: 16, boost: 42 })
  g.useCar()
  Object.assign(g.p, along(q.road, q.s - 110, q.road.w + 10))
  return g
}
test('a passerby takes the actual street car after a player exits and walks away, keeping paint, damage and boost through reload and recovery', () => {
  let g = parked()
  g.clock = 2.2
  tickScene(g, dt, keys, constrain)
  const r = g.encounters.active
  assert.ok(r.ride && Number.isSafeInteger(r.pedestrian))
  assert.equal(r.car, g.parked.at(-1))
  g = reload(g)
  run(g, () => g.encounters.active.stage === 'drive')
  const c = g.encounters.active.car
  assert.ok(!g.parked.length && g.traffic.includes(c) && c.merge)
  g = reload(g)
  const target = g.encounters.active.car
  assert.ok(target.merge)
  Object.assign(g.p, {
    x: target.x + 21 * Math.cos(target.a),
    y: target.y + 21 * Math.sin(target.a),
  })
  assert.equal(g.targetCar, target)
  g.useCar()
  assert.deepEqual(
    [g.p.style, g.p.finish, g.p.damage, g.p.boost],
    [3, 2, 16, 42],
  )
  assert.ok(!g.p.onFoot && !g.encounters.active && !g.reclaim)
  assert.equal(g.heat, 0)
  assert.equal(g.money, 0)
  assert.ok(!g.traffic.includes(target))
})
test('registered, work, special and unsafe cars stay put, as do cars near their driver and cars left for a long time', () => {
  const g = parked(),
    c = g.parked[0]
  for (const patch of [
    { space: 0 },
    { cabId: 0 },
    { loan: true },
    { crewLoan: 0 },
    { style: 9 },
    { style: 8 },
    { style: 13 },
    { damage: 100 },
    { deck: true },
    { a: c.a + 0.6 },
    { leftAt: -50 },
    { unitLoan: true },
    { courtesy: true },
  ]) {
    g.parked = [{ ...c, ...patch }]
    g.clock = 2.2
    delete g.encounters.nextRide
    tickScene(g, dt, keys, constrain)
    assert.ok(!g.encounters.active)
  }
  g.parked = [c]
  delete g.encounters.nextRide
  Object.assign(g.p, { x: c.x + 24, y: c.y })
  tickScene(g, dt, keys, constrain)
  assert.ok(!g.encounters.active)
})
test('map approaches wait for input and can be foiled at the door or by taking the car before the thief', () => {
  for (let i = 0; i < carCalls.length; i++) {
    let g = call(i)
    tickScene(g, dt, new Set(), constrain)
    assert.equal(g.encounters.active.elapsed, 0)
    for (let j = 0; j < 210 && g.encounters.active.stage === 'run'; j++)
      tickScene(g, dt, keys, constrain)
    assert.equal(g.encounters.active.stage, 'door')
    g = reload(g)
    const { runner, car } = g.encounters.active
    Object.assign(g.p, { x: runner.x, y: runner.y })
    if (i % 2) g.useCar()
    else tickScene(g, dt, new Set(['brake']), constrain)
    assert.equal(g.encounters.active, null)
    assert.equal(g.parked.includes(car), i % 2 === 0)
    assert.ok(g.encounters.drivers.at(-1).fleeing)
    assert.equal(g.heat + g.money, 0)
  }
})
test('an angled curb departure in either direction waits for space, merges continuously, stops on red and follows the next turn', () => {
  const q = carCalls[0],
    road = q.road
  for (const d of [1, -1]) {
    const g = new Game(),
      s = d === 1 ? q.s : 215
    const c = {
      ...along(road, s, lane(road, d) + d * 9),
      style: 4,
      speed: 0,
      parked: true,
    }
    c.a += (d < 0 ? Math.PI : 0) + 0.15
    g.parked = [c]
    beginRide(g, c, q.runner)
    const blocker = along(road, s - 40 * d, lane(road, d))
    g.traffic = [blocker]
    assert.ok(!driveAway(g, g.encounters.active))
    assert.ok(g.parked.includes(c))
    g.traffic = []
    assert.ok(driveAway(g, g.encounters.active))
    const light = signalAt(road, d)
    assert.ok(light)
    const green = (light.cycle - (light.offset % light.cycle)) % light.cycle
    const red = green + 7
    let stopped = false,
      turned = false
    for (let j = 0; j < 950 && c.segment === road; j++) {
      const time = j < 420 ? red + j * dt : green + (j - 420) * dt
      const { x, y, a } = c
      driveSegment(c, dt, g.p, time, [c])
      assert.ok(dist(c, { x, y }) < 1.6 && Math.cos(c.a - a) > 0.998)
      if (j < 420) {
        assert.equal(phaseAt(light, time), 'red')
        assert.ok(!c.turn?.committed)
        if (c.speed === 0 && Math.abs(c.s - light.bar + 26 * d) < 0.01)
          stopped = true
      }
      if (c.turn?.distance) turned = true
    }
    assert.ok(stopped && turned && !c.merge && c.segment !== road)
  }
})
test('police stop the stolen car and leave it parked once, with no report payout', () => {
  let g = call(3)
  run(g, () => g.encounters.active.stage === 'drive')
  assert.ok(reportTheft(g))
  run(g, () => g.encounters.active.response?.phase === 'held', 650)
  g = reload(g)
  const r = g.encounters.active,
    unit = r.response.unit
  r.response.time = 11.999
  assistTick(g, r, dt, endScene)
  assert.ok(!unit.beacon && !g.encounters.active)
  assert.equal(g.money, 0)
  assert.ok(!g.traffic.includes(r.car))
  const car = g.parked.at(-1)
  assert.equal(dist(car, r.car), 0)
  assert.ok(car.parked && car.finish === 4 && car.fuel === 74)
  assert.equal(reload(g).parked.length, g.parked.length)
})
test('saves reject an invalid parked reference and an invalid lateral merge', () => {
  const g = call()
  const data = save(g)
  data.world.encounters.active.car.parked = 500
  assert.throws(() => recover(data))
  const r = g.encounters.active
  assert.ok(driveAway(g, r))
  r.stage = 'drive'
  r.started = true
  const world = save(g)
  world.world.street[world.world.encounters.active.car.index][22][2].side = 250
  assert.throws(() => recover(world))
})
