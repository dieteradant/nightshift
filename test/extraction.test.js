import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain } from '../src/game.js'
import { tickFires, ignite, remainingFire, dangerRadius } from '../src/fire.js'
import { extractions, accident, pullTime } from '../src/extraction.js'
import { visitExtraction, tickScene } from '../src/encounters.js'
import { towable } from '../src/tow.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { bridges } from '../src/terrain.js'

const save = (g) =>
  JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
const idle = new Set(),
  pull = new Set(['brake'])
function advance(g, dt, keys = idle) {
  g.clock += dt
  tickScene(g, dt, keys, constrain)
  tickFires(g, dt, keys, constrain)
}
function incident() {
  const g = new Game()
  assert.ok(visitExtraction(g, 0))
  return g
}
test('the map waits for input, a partial pull resets on release and the deadline survives a reload', () => {
  let g = incident()
  for (let n = 0; n < 18; n++) advance(g, 1)
  const q = extractions[0]
  assert.equal(remainingFire(g, accident(g)), q.seconds)
  Object.assign(g.p, { x: q.door.x, y: q.door.y })
  advance(g, 0.5, pull)
  assert.equal(g.encounters.active.hold, 0.5)
  advance(g, 0.1)
  assert.equal(g.encounters.active.hold, 0)
  advance(g, 0.7, pull)
  g = recover(save(g)).game
  assert.equal(g.encounters.active.hold, 0.7)
  advance(g, pullTime - 0.7, pull)
  assert.equal(g.goal, q.safe)
  g = recover(save(g)).game
  Object.assign(g.p, { x: q.safe.x, y: q.safe.y })
  advance(g, 0.01)
  advance(g, 8)
  assert.equal(g.encounters.saved, 1)
  assert.equal(g.money, q.pay)
  assert.equal(g.vitals.health, 100)
  assert.ok(!accident(g) && g.bursts.length === 1)
  assert.equal(recover(save(g)).game.money, q.pay)
})
test('missing the deadline closes the rescue and the ring damages armor only once', () => {
  let g = incident()
  const c = accident(g)
  Object.assign(g.p, { x: c.x + 21, y: c.y })
  g.vitals.armor = 25
  advance(g, 9, new Set(['left']))
  assert.equal(g.encounters.active, null)
  assert.equal(g.vitals.armor, 0)
  assert.equal(g.vitals.health, 77)
  assert.equal(g.money, 0)
  assert.ok(!c.blaze && towable(c))
  g = recover(save(g)).game
  advance(g, 0.1)
  assert.equal(g.vitals.health, 77)
  assert.equal(g.bursts.length, 1)
  advance(g, 27)
  assert.equal(g.bursts.length, 0)
})
test('cancel frees the car after the fire and repeating the call does not duplicate it', () => {
  const g = incident()
  g.useCar()
  assert.ok(!accident(g))
  assert.equal(g.money, 0)
  assert.ok(visitExtraction(g, 0))
  assert.equal(g.parked.length, 2)
  assert.equal(g.encounters.active.stage, 'trapped')
  const bad = save(g)
  bad.world.encounters.active.limit = 90
  assert.throws(() => recover(bad))
  const lost = save(g)
  lost.world.parked.pop()
  assert.throws(() => recover(lost))
})
test('an unattended engine fire burns out once and clears only an unclaimed distant wreck', () => {
  const g = new Game()
  const c = {
    x: g.p.x + dangerRadius + 1,
    y: g.p.y,
    a: 0,
    parked: true,
    damage: 100,
    style: 0,
    speed: 0,
    wreckSince: g.clock,
  }
  g.parked.push(c)
  ignite(g, c, 90, 330)
  c.blaze.sent = true
  advance(g, 14.9)
  assert.ok(c.blaze)
  advance(g, 0.1)
  assert.ok(!c.blaze && g.bursts.length === 1)
  assert.equal(g.vitals.health, 100)
  advance(g, 40)
  assert.ok(g.parked.includes(c))
  g.p.x += 2300
  g.towed = c
  advance(g, 1)
  assert.ok(g.parked.includes(c))
  g.towed = null
  const personal = { ...c }
  delete personal.wreckSince
  g.parked.push(personal)
  advance(g, 1)
  assert.deepEqual(g.parked, [personal])
})
test('a fire under a Central Park bridge cannot damage the driver on top', () => {
  const g = new Game(),
    bridge = bridges[0]
  Object.assign(g.p, { x: bridge.x, y: bridge.y, bridge, under: false })
  const c = {
    x: bridge.x,
    y: bridge.y,
    a: 0,
    parked: true,
    bridge,
    under: true,
    damage: 100,
    style: 1,
    speed: 0,
  }
  g.parked.push(c)
  ignite(g, c, 92, 510)
  advance(g, 6)
  assert.equal(g.bursts.length, 1)
  assert.equal(g.vitals.health, 100)
  assert.equal(g.p.damage, 0)
})
function collision(speed) {
  const g = new Game()
  g.playing = true
  const car = g.traffic.find(
    (c) => c.vertical && c.axis === 1200 && c.d === -1 && c.side === 66,
  )
  Object.assign(car, { x: 1266, y: 1760, speed: 0 })
  Object.assign(g.p, { x: 1266, y: 1799, a: 0, speed, vy: -speed, vx: 0 })
  g.trafficStep(1 / 90)
  return { g, car }
}
test('minor contact with an undamaged civilian preserves its lane and driver', () => {
  const { g, car } = collision(51)
  assert.ok(g.traffic.includes(car) && car.lane.includes(car))
  assert.equal(g.parked.length, 0)
})
test('a severe collision leaves one burning wreck, removes the traffic car and lets the driver flee', () => {
  const { g, car } = collision(515)
  assert.ok(!g.traffic.includes(car) && !car.lane.includes(car))
  assert.equal(g.parked.length, 1)
  assert.ok(g.encounters.drivers.some((o) => o.fleeing))
  const wreck = g.parked[0]
  assert.ok(wreck.blaze && !towable(wreck))
  assert.equal(wreck.style, car.style)
  assert.equal(wreck.damage, 100)
  const back = recover(save(g)).game
  assert.ok(!back.traffic.some((c) => c.spawnId === car.spawnId))
  assert.equal(back.parked.length, 1)
  assert.equal(remainingFire(back, back.parked[0]), 6)
})
