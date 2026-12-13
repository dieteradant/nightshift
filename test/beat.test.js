import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { Duel, courses } from '../src/duo.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { stream } from '../src/avenues.js'
import { sights } from '../src/places.js'
import { phaseAt } from '../src/signals.js'
import { witness, canSwitch, switchTime } from '../src/search.js'
import { watchedTheft } from '../src/beat.js'
import { along, span } from '../src/island.js'

const dt = 1 / 90,
  idle = new Set()
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
const copy = (g) => recover(save(g)).game
const beats = (g) => g.traffic.filter((c) => c.style === 8)
const unit = (x, y, a = 0) => ({ x, y, a, style: 8, speed: 0 })
function pursue(g, n) {
  for (let i = 0; i < n; i++) {
    g.clock += dt
    g.pursuit(dt)
  }
}
test('cruisers cover both directions and restore their civilian lanes without changing older shifts', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'Financial District'))
  stream(g)
  const h = copy(g)
  for (const segment of [true, false]) {
    const list = (game) =>
      beats(game)
        .filter((c) => !!c.segment === segment)
        .map((c) => [c.spawnId, c.segment?.id, c.x, c.y, c.d])
    assert.deepEqual(list(h), list(g))
    for (const d of [-1, 1]) assert.ok(list(h).some((row) => row[4] === d))
  }
  assert.ok(
    beats(h).every((c) => c.crew == null && (c.segment || c.lane.includes(c))),
  )
  const old = new Game(null, false)
  assert.equal(beats(copy(old)).length, 0)
  const broken = save(g)
  broken.world.cars.find(
    ([id]) => g.traffic.find((c) => c.spawnId === id)?.diagonal,
  )[2] = true
  assert.throws(() => recover(broken))
})
test('a Pearl Street queue stops at red, then the witnessing cruiser responds in place and survives reload', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'Financial District'))
  stream(g)
  for (let i = 0; i < 1996; i++) {
    g.clock += dt
    g.trafficStep(dt)
  }
  const c = g.traffic.find(
    (c) => c.segment?.id === 5496 && c.style === 0 && witness(g, c),
  )
  const q = witness(g, c)
  assert.equal(c.speed, 0)
  assert.equal(q.speed, 0)
  assert.equal(phaseAt(q.turn.light, g.clock), 'red')
  assert.ok(!q.turn.committed && dist(c, q) > 50)
  g.relocate(
    { x: c.x - 20 * Math.cos(c.a), y: c.y - 20 * Math.sin(c.a), a: c.a },
    true,
  )
  assert.ok(g.targetCar === c && watchedTheft(g, c))
  g.useCar()
  g.step(dt, idle)
  assert.equal(g.heat, 1)
  assert.equal(g.police.length, 1)
  assert.ok(g.tracked && dist(q, g.police[0]) < 2 && !g.traffic.includes(q))
  const h = copy(g)
  assert.equal(h.police.length, 1)
  assert.ok(!h.police[0].turn && !h.police[0].segment)
  assert.ok(!beats(h).some((t) => dist(t, q) < 10))
})
test('a grid witness leaves the lane once, while a fully staffed pursuit receives only the sighting', () => {
  const g = new Game()
  const q = beats(g).find((c) => c.lane && c.y > 0)
  g.relocate({ x: q.x, y: q.y + 55 * q.d, a: q.a }, false)
  g.alertPolice()
  pursue(g, 1)
  assert.ok(g.tracked && g.police.length === 1)
  assert.ok(!q.lane.includes(q) && !g.traffic.includes(q))
  const far = g.police[0]
  Object.assign(far, { x: g.p.x, y: g.p.y + 550 })
  const second = unit(g.p.x, g.p.y + 65)
  g.traffic.push(second)
  pursue(g, 1)
  assert.ok(g.tracked && g.traffic.includes(second) && g.police.length === 1)
  assert.equal(g.search.at, g.clock)
})
test('sight checks respect travel direction, occluded corners and bridge levels', () => {
  const g = new Game()
  const c = unit(1220, 2320)
  g.traffic = [c]
  Object.assign(g.p, { x: 1220, y: 2220 })
  assert.ok(witness(g) === c)
  c.a = Math.PI
  assert.ok(!witness(g))
  g.p.y = 2260
  assert.ok(witness(g) === c)
  Object.assign(c, { x: 1266, y: 2240 })
  Object.assign(g.p, { x: 1356, y: 2185 })
  c.a = 0
  assert.ok(!witness(g))
  const bridge = along(span, span.len * 0.5)
  Object.assign(c, bridge, { deck: true })
  Object.assign(g.p, bridge, { deck: false })
  assert.ok(!witness(g))
})
test('unseen civilian theft is quiet, parked cars and street recoveries are exempt, cruising police cars report theft', () => {
  const g = new Game(null, false)
  const c = g.traffic.find((c) => c.style === 0 && c.lane)
  g.relocate({ x: c.x - 20, y: c.y, a: 0 }, true)
  assert.ok(!watchedTheft(g, c))
  g.takeCar(c)
  assert.equal(g.heat, 0)
  const q = unit(c.x, c.y + 50)
  g.traffic.push(q)
  assert.ok(!watchedTheft(g, { ...c, parked: true }))
  g.encounters.active = { car: q }
  assert.ok(!watchedTheft(g, q))
  g.encounters.active = null
  g.relocate({ x: q.x - 20, y: q.y, a: 0 }, true)
  g.takeCar(q)
  assert.equal(g.heat, 1)
  assert.equal(g.p.style, 8)
  assert.ok(!g.traffic.includes(q))
})
function hidden() {
  const g = new Game(null, false)
  g.relocate({ x: 1200, y: 4510, a: 0 }, false)
  g.alertPolice()
  g.alertPolice()
  g.relocate({ x: 1172, y: 3050, a: 0 }, true)
  g.parked.push({
    x: 1152,
    y: 3050,
    a: 0,
    speed: 0,
    parked: true,
    style: 3,
    damage: 0,
    fuel: 100,
  })
  pursue(g, 50)
  assert.ok(canSwitch(g, g.targetCar))
  return g
}
test('unseen switch is worth one star per sighting, survives reload and cannot be farmed by alternating cars', () => {
  const g = hidden()
  for (const style of [9, 8, 10, 14, 15, 16, 17, 18])
    assert.ok(!canSwitch(g, { style }))
  g.useCar()
  assert.equal(g.search.switchUntil, g.clock + switchTime)
  pursue(g, 90)
  const h = copy(g)
  assert.equal(h.search.switchUntil, g.search.switchUntil)
  pursue(h, 91)
  assert.equal(h.heat, 1)
  assert.ok(!h.search.switchUntil)
  h.useCar()
  assert.ok(!canSwitch(h, { style: 4 }))
})
test('a sighting, another incident or leaving the new vehicle cancels the bonus', () => {
  for (const why of ['spot', 'alert', 'leave']) {
    const g = hidden()
    g.useCar()
    if (why === 'spot') g.traffic.push(unit(g.p.x, g.p.y + 74))
    if (why === 'alert') g.alertPolice()
    if (why === 'leave') g.useCar()
    pursue(g, 1)
    assert.ok(!g.search.switchUntil)
    assert.ok(g.heat >= 2)
  }
})
test('invalid description or switch deadline is rejected', () => {
  const g = hidden()
  g.useCar()
  for (const fields of [
    { model: 3 },
    { model: -1 },
    { model: null },
    { switchUntil: g.clock },
    { switchUntil: g.clock + 10 },
  ]) {
    const data = save(g)
    Object.assign(data.world.search, fields)
    assert.throws(() => recover(data))
  }
})
test('split screen shares roaming units only with police enabled', () => {
  for (const [mode, setting] of [
    ['roam', 'patrol'],
    ['roam', 'off'],
    ['race', 6],
    ['relay', 4],
  ]) {
    const m = new Duel(courses[1], mode, undefined, setting)
    const [a, b] = m.drivers
    assert.ok(a.traffic === b.traffic)
    assert.equal(!!beats(a).length, setting === 'patrol')
  }
})
test('boarding a partner’s different car drops only the passenger’s star', () => {
  const m = new Duel(courses[0], 'roam', undefined, 'patrol')
  const [a, b] = m.drivers
  m.use(0)
  m.step(dt, [idle, idle])
  assert.equal(a.p.style, 3)
  b.relocate({ x: 1200, y: 4510, a: 0 }, false)
  b.p.style = 9
  b.alertPolice()
  b.relocate({ x: a.p.x + 24, y: a.p.y, a: 0 }, true)
  for (let n = 0; n < 40; n++) m.step(dt, [idle, idle])
  assert.ok(canSwitch(b, a.p))
  m.use(1)
  m.step(dt, [idle, idle])
  assert.ok(m.passenger === b && b.search.switchUntil)
  for (let n = 0; n < 185; n++) m.step(dt, [idle, idle])
  assert.equal(b.heat, 0)
  assert.equal(b.escapes, 1)
  assert.equal(a.escapes, 0)
  assert.equal(a.heat, 0)
  assert.equal(b.busts, 0)
})
