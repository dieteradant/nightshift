import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, route } from '../src/game.js'
import { takePatrol, endCall, tickCall, startCall } from '../src/medic.js'
import {
  savePatrol,
  localPatrol,
  patrols,
  patrolPay,
  observeTurn,
  nearbyDriver,
} from '../src/traffic-patrol.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { atlas } from '../src/models.js'
import { along } from '../src/island.js'
import { stream } from '../src/avenues.js'
const dt = 1 / 90,
  keys = new Set()
function start(id = 0) {
  const g = new Game()
  assert.ok(takePatrol(g, id))
  assert.equal(g.rescue.kind, 'patrol')
  assert.ok(g.traffic.includes(g.rescue.car))
  return g
}
function behind(g, d = 92) {
  const c = g.rescue.car
  Object.assign(g.p, {
    x: c.x - d * Math.sin(c.a),
    y: c.y + d * Math.cos(c.a),
    a: c.a,
    speed: 0,
  })
}
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, { cash: g.money })))
test('each assignment loans one police unit and leaves the original car in the world', () => {
  for (let id = 0; id < localPatrol; id++) {
    const g = start(id),
      job = patrols[id]
    assert.equal(g.p.style, job.unit)
    assert.ok(g.p.unitLoan)
    assert.equal(g.p.beacon, !job.turns)
    assert.equal(g.parked.length, 1)
    assert.equal(g.goal.name, ['Sterling', 'Vela', 'Empire'][id])
    assert.ok(!takePatrol(g, 1))
    assert.ok(!startCall(g, 0))
    const p = { ...g.p }
    g.visitPark()
    assert.equal(dist(p, g.p), 0)
    endCall(g)
    assert.equal(g.money, 0)
    assert.equal(g.p.beacon, false)
    g.visitPark()
    assert.ok(g.p.onFoot)
    assert.equal(g.parked.filter((c) => c.unitLoan).length, 1)
  }
})
test('an acquired patrol vehicle keeps its damage, fuel and identity on a mapped assignment', () => {
  const g = new Game()
  Object.assign(g.p, { style: atlas, damage: 26, boost: 58 })
  assert.ok(takePatrol(g, 0))
  assert.equal(g.p.style, atlas)
  assert.ok(!g.p.unitLoan)
  assert.equal(g.p.damage, 26)
  assert.equal(g.p.boost, 58)
  assert.equal(g.parked.length, 0)
})
test('local duty follows a real grid or surveyed driver without moving the player', () => {
  for (const grid of [true, false]) {
    const g = new Game()
    const q = grid ? { x: 3622, y: 5150, a: 0 } : along(patrols[1].road, 95, 18)
    g.visitCity({ ...q, name: 'Start' })
    stream(g)
    assert.ok(!takePatrol(g, localPatrol))
    g.p.style = 8
    const c = nearbyDriver(g)
    assert.ok(c)
    const count = g.traffic.length
    assert.ok(takePatrol(g, localPatrol))
    assert.equal(g.rescue.car, c)
    assert.equal(!!c.segment, !grid)
    assert.equal(g.traffic.length, count)
    assert.ok(dist(g.p, q) < 0.1)
    const restored = recover(save(g)).game
    assert.ok(restored.traffic.includes(restored.rescue.car))
    assert.equal(restored.rescue.car.x, c.x)
    assert.equal(restored.rescue.car.y, c.y)
    const path = route(restored.p, restored.goal)
    assert.equal(path.at(-1).x, c.x)
  }
})
test('crossings require a nearby unit with the siren off, facing the driver', () => {
  const g = start(2),
    r = g.rescue,
    c = r.car
  const turn = { junction: c.segment.end }
  behind(g, 430)
  observeTurn(g, c, turn)
  behind(g)
  g.p.beacon = true
  observeTurn(g, c, turn)
  g.p.beacon = false
  g.p.a += Math.PI
  observeTurn(g, c, turn)
  behind(g)
  observeTurn(g, c, { junction: null })
  assert.equal(r.seen, 0)
  observeTurn(g, c, turn)
  assert.equal(r.seen, 1)
  const restored = recover(save(g)).game
  assert.equal(restored.rescue.seen, 1)
  observeTurn(restored, restored.rescue.car, turn)
  assert.equal(restored.rescue.stage, 'follow')
  assert.equal(restored.rescue.hold, 0)
})
test('a stop takes a continuous siren signal, an open stretch and two stationary cars', () => {
  const g = start(),
    r = g.rescue,
    c = r.car
  behind(g)
  tickCall(g, 1)
  assert.equal(r.hold, 1)
  for (const change of [
    { beacon: false },
    { a: c.a + Math.PI },
    { air: 43 },
    { x: c.x - 500 },
  ]) {
    behind(g)
    Object.assign(g.p, { beacon: true, air: 0 }, change)
    tickCall(g, dt)
    assert.equal(r.hold, 0)
  }
  behind(g)
  c.turn = { committed: true, distance: 0 }
  tickCall(g, 2)
  assert.equal(r.stage, 'clear')
  c.turn = null
  tickCall(g, dt)
  assert.equal(r.stage, 'stop')
  tickCall(g, 2)
  assert.equal(g.money, 0)
  c.speed = 0
  g.p.speed = 21
  tickCall(g, 2)
  assert.equal(g.money, 0)
  g.p.speed = 0
  tickCall(g, 0.7)
  const restored = recover(save(g)).game
  restored.step(dt, keys)
  assert.equal(restored.rescue.stage, 'stop')
  for (let n = 0; n < 85; n++) restored.step(dt, keys)
  assert.equal(restored.patrolStops, 1)
  assert.equal(restored.money, patrols[0].pay + 150)
  assert.equal(restored.radio.multiplier, 2)
  assert.equal(restored.rescue, null)
  assert.ok(!restored.p.beacon)
  const again = recover(save(restored)).game
  assert.equal(again.patrolStops, 1)
  assert.equal(again.money, restored.money)
})
test('an impact removes the clean bonus and cancellation releases stopped traffic', () => {
  const g = start(),
    c = g.rescue.car
  g.invincible = 0
  g.strike(g.p.x, g.p.y, 82)
  assert.equal(patrolPay(g.rescue), patrols[0].pay)
  g.rescue.stage = 'stop'
  c.speed = 0
  const startY = c.y
  g.step(dt, keys)
  assert.equal(c.y, startY)
  endCall(g)
  for (let i = 0; i < 36; i++) g.step(dt, keys)
  assert.ok(c.speed > 0 && c.y < startY)
  assert.equal(g.money, 0)
})
test('losing the target, timeout, heat, leaving or disabling the unit ends the call', () => {
  for (const fail of [
    (g) => (g.rescue.seconds = 0.001),
    (g) => g.alertPolice(),
    (g) => g.useCar(),
    (g) => (g.p.damage = 100),
    (g) => (g.rescue.car.x += 1900),
    (g) => g.traffic.splice(g.traffic.indexOf(g.rescue.car), 1),
  ]) {
    const g = start()
    fail(g)
    if (g.rescue) tickCall(g, dt)
    assert.equal(g.rescue, null)
    assert.equal(g.money, 0)
    assert.equal(g.patrolStops, 0)
  }
})
test('corrupt patrol data cannot create a missing driver or skip the crossing count', () => {
  const g = start(1)
  assert.equal(typeof savePatrol(g).car, 'number')
  const data = save(g)
  for (const change of [
    { car: -1 },
    { seconds: Infinity },
    { stage: 'stop' },
    { seen: 1 },
    { id: '1' },
    { hold: 1 },
    { street: false },
    { clean: 1 },
  ]) {
    const bad = structuredClone(data)
    Object.assign(bad.world.rescue, change)
    assert.throws(() => recover(bad))
  }
})
