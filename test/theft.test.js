import { phaseAt } from '../src/signals.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { honk } from '../src/reclaim.js'
import { carCalls, theftPay } from '../src/car-calls.js'
import { visitTheft, keepBag, endScene } from '../src/encounters.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const tick = (g, n, ...actions) => {
  const keys = new Set(actions)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
function grid() {
  const g = new Game(),
    c = g.traffic.find((c) => c.spawnId === 29)
  g.relocate({ x: c.x - 20, y: c.y, a: 0 }, true)
  g.takeCar(c)
  assert.equal(g.reclaim?.car, c)
  assert.ok(!c.lane.includes(c))
  return g
}
function call(id = 0) {
  const g = new Game()
  assert.ok(visitTheft(g, id))
  return g
}
function steal() {
  const g = call()
  tick(g, 283, 'boost')
  const r = g.encounters.active
  assert.equal(r.stage, 'drive')
  const c = r.car
  Object.assign(g.p, {
    x: c.x + 35 * Math.sin(c.a),
    y: c.y - 35 * Math.cos(c.a),
  })
  assert.equal(g.targetCar, c)
  g.useCar()
  assert.equal(r.stage, 'return')
  assert.ok(!g.traffic.includes(c))
  return g
}
test('returning driver rejoins the same traffic lane exactly once after a save', () => {
  let g = grid()
  tick(g, 93)
  g = recover(save(g)).game
  const c = g.reclaim.car
  assert.equal(g.reclaim.driver, g.encounters.drivers[0])
  tick(g, 220)
  assert.ok(g.p.onFoot)
  assert.equal(g.parked.length, 0)
  assert.equal(g.traffic.filter((v) => v.spawnId === c.spawnId).length, 1)
  assert.equal(c.lane.filter((v) => v === c).length, 1)
  assert.equal(g.encounters.drivers.length, 0)
  assert.ok(!honk(g))
})
test('curved street driver reclaims a detached road car on the same road', () => {
  let g = call()
  const car = g.encounters.active.car
  endScene(g)
  g.takeCar(car)
  assert.equal(g.reclaim.car, car)
  g = recover(save(g)).game
  const c = g.reclaim.car
  tick(g, 310)
  assert.ok(g.p.onFoot)
  assert.ok(g.traffic.includes(c))
  assert.equal(c.segment, car.segment)
})
test('driving off or honking prevents a driver from taking back the car', () => {
  for (const escape of ['drive', 'horn']) {
    const g = grid()
    if (escape === 'horn') {
      assert.ok(honk(g))
      assert.ok(!honk(g))
      assert.ok(g.encounters.drivers[0].fleeing)
    } else tick(g, 20, 'up')
    assert.ok(!g.reclaim)
    tick(g, 300)
    assert.ok(!g.p.onFoot)
    assert.ok(!g.traffic.some((c) => c.spawnId === 29))
  }
})
test('stationary horn moves nearby Broadway pedestrians, with a cooldown', () => {
  const g = new Game()
  assert.equal(g.runners.size, 0)
  assert.ok(honk(g))
  assert.ok(g.runners.size > 0)
  assert.ok(!honk(g))
  tick(g, 65)
  assert.ok(honk(g))
})
test('map call waits for movement and can be stopped on foot at the door', () => {
  let g = call()
  tick(g, 10)
  assert.equal(g.encounters.active.elapsed, 0)
  tick(g, 153, 'boost')
  g = recover(save(g)).game
  const r = g.encounters.active
  assert.equal(r.stage, 'door')
  assert.equal(r.car.speed, 0)
  assert.ok(g.traffic.includes(r.car))
  Object.assign(g.p, { x: r.runner.x, y: r.runner.y })
  tick(g, 5, 'brake')
  assert.equal(g.money, 325)
  assert.equal(g.encounters.prevented, 1)
  assert.equal(g.encounters.active, null)
  assert.equal(g.heat, 0)
})
test('taking the owner’s car before the thief is a theft, not a recovery', () => {
  const g = call()
  g.takeCar(g.encounters.active.car)
  assert.equal(g.encounters.active, null)
  assert.equal(g.heat, 1)
  assert.equal(g.money, 0)
})
test('keeping a recovered car earns a single wanted star and no fee', () => {
  const g = recover(save(steal())).game
  assert.ok(keepBag(g))
  assert.ok(!keepBag(g))
  assert.equal(g.heat, 1)
  assert.equal(g.money, 0)
  assert.ok(!g.p.onFoot)
})
test('return requires one second at rest and damage lowers the reward', () => {
  const g = steal()
  const site = carCalls[0]
  Object.assign(g.p, {
    x: site.drop.x,
    y: site.drop.y,
    speed: 0,
    vx: 0,
    vy: 0,
    damage: 50,
  })
  assert.equal(theftPay(g), 455)
  tick(g, 60, 'brake')
  assert.equal(g.money, 0)
  tick(g, 42, 'brake')
  assert.equal(g.money, 455)
  assert.equal(g.encounters.recovered, 1)
  assert.equal(g.encounters.active, null)
  assert.ok(g.p.onFoot)
  assert.equal(g.heat, 0)
})
test('invalid saved car and driver references are rejected, older shifts still load', () => {
  const a = save(grid())
  a.world.reclaim.driver = 20
  assert.throws(() => recover(a))
  const b = save(call())
  b.world.encounters.active.car = null
  assert.throws(() => recover(b))
  const old = save(new Game())
  delete old.world.encounters.recovered
  delete old.world.encounters.prevented
  const e = recover(old).game.encounters
  assert.equal(e.recovered, 0)
  assert.equal(e.prevented, 0)
})
test('leaving the car ends a recovery and keeping it past the deadline alerts police', () => {
  const g = steal()
  g.useCar()
  assert.ok(g.p.onFoot)
  assert.equal(g.money, 0)
  assert.equal(g.encounters.active, null)
  const h = steal()
  h.encounters.active.elapsed = h.encounters.active.limit - 0.001
  tick(h, 1)
  assert.equal(h.heat, 1)
  assert.equal(h.encounters.active, null)
})
test('a horn from another car can interrupt a theft before departure', () => {
  const g = call()
  tick(g, 150, 'boost')
  const q = carCalls[0]
  const c = { ...q.drop, parked: true, style: 1, speed: 0 }
  g.parked.push(c)
  g.takeCar(c)
  assert.ok(honk(g))
  tick(g, 1)
  assert.equal(g.encounters.prevented, 1)
  assert.equal(g.heat, 0)
})
test('a Wall Street getaway queues at red, resumes on green and curves onto William Street after a reload', () => {
  let g = call()
  tick(g, 560, 'boost')
  g = recover(save(g)).game
  const r = g.encounters.active,
    c = r.car
  assert.equal(r.stage, 'drive')
  assert.equal(c.speed, 0)
  assert.equal(phaseAt(c.turn.light, g.clock), 'red')
  assert.ok(Math.abs(c.s - c.turn.light.bar + 26) < 0.1)
  assert.equal(c.turn.indicator, 1)
  let committed = false
  const origin = c.segment
  const keys = new Set()
  for (let n = 0; n < 1150 && c.segment === origin; n++) {
    const { x, y, a } = c
    g.step(1 / 90, keys)
    if (c.turn?.committed && !committed) {
      assert.equal(phaseAt(c.turn.light, g.clock), 'green')
      committed = true
    }
    assert.ok(Math.hypot(c.x - x, c.y - y) < 1.3)
    assert.ok(Math.cos(c.a - a) > 0.995)
  }
  assert.ok(committed)
  assert.equal(c.segment.name, 'William St')
  assert.ok(c.speed > 0)
})
