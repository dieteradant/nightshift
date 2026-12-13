import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { startGetaway, clearPatrols, arrestTime } from '../src/pursuit.js'
import { available, nearestSite } from '../src/recovery.js'
import {
  precincts,
  passes,
  collectPass,
  release,
  heldCar,
  visitBay,
} from '../src/precincts.js'
import { driveSegment, lane } from '../src/avenues.js'
import { along } from '../src/island.js'
import { sights } from '../src/places.js'

const dt = 1 / 90,
  idle = new Set()
function save(g) {
  const file = profile({ cash: g.money, radio: g.radio })
  file.lockup = g.lockup
  return JSON.parse(JSON.stringify(snapshot(g, null, file)))
}
function caught(g) {
  g.alertPolice()
  g.arrest = arrestTime - dt / 2
  g.police.push({ x: g.p.x + 30, y: g.p.y, a: g.p.a, speed: 0, style: 8 })
  g.step(dt, idle)
  assert.ok(g.booking)
}
test('all 23 precinct doors, lots and pickups are reachable and the player gets the same vehicle after reload', () => {
  assert.equal(precincts.length, 23)
  for (const q of precincts) {
    for (const pos of [q, q.pass, q.car]) {
      const t = { ...pos }
      assert.ok(pos === q ? constrain(t, 5, 5) : constrain(t), q.name)
      assert.ok(!t.deck && dist(t, pos) < 0.1, q.name)
    }
    const g = new Game()
    g.relocate(q.car, false)
    Object.assign(g.p, { damage: 34, finish: 3, boost: 65 })
    release(g, { fine: 0, stars: 2 })
    assert.equal(g.booking.id, q.id)
    const h = recover(save(g)).game
    h.step(dt, idle)
    assert.equal(h.targetCar, heldCar(h, q.id))
    h.useCar()
    assert.ok(!h.p.onFoot && !heldCar(h, q.id))
    assert.deepEqual(
      [h.p.style, h.p.damage, h.p.finish, h.p.boost],
      [9, 34, 3, 65],
    )
  }
})
test('booking charges once, resets the courier run and preserves a registered car without a second copy', () => {
  let g = new Game()
  g.money = 425
  g.lockup.cars[0] = { style: 9, damage: 14, finish: 5, fuel: 57 }
  Object.assign(g.p, { space: 0, damage: 14, finish: 5, boost: 57 })
  g.stop = 1
  g.power = { type: 'jump', left: 2 }
  caught(g)
  const id = g.booking.id
  assert.equal(g.heat, 0)
  assert.equal(g.money, 225)
  assert.equal(g.stop, 0)
  assert.equal(g.power, null)
  assert.equal(g.p.space, undefined)
  assert.equal(heldCar(g, id).space, 0)
  g = recover(save(g)).game
  assert.equal(g.booking.fine, 200)
  for (let i = 0; i < 206; i++) g.step(dt, idle)
  g.visitCity(sights[2])
  assert.ok(visitBay(g, id))
  g.useCar()
  assert.equal(g.money, 225)
  assert.equal(g.p.space, 0)
  assert.ok(!visitBay(g, id))
  assert.equal(recover(save(g)).game.p.finish, 5)
})
test('a real bridge pursuit releases on dry land and a foot arrest leaves the parked car behind', () => {
  for (const index of [0, 2]) {
    let g = new Game()
    g.money = 43
    assert.ok(startGetaway(g, index))
    const point = { ...g.returnPoint }
    const original = g.parked[0]
    for (let n = 0; n < 900 && g.heat; n++) g.step(dt, idle)
    assert.ok(g.booking && g.p.onFoot && !g.p.deck && !g.p.bridge)
    assert.equal(g.booking.held, index === 2)
    assert.equal(g.money, 0)
    assert.deepEqual(g.returnPoint, point)
    assert.equal(g.getaway, null)
    assert.equal(g.parked.length, 1)
    if (!index) assert.equal(g.parked[0], original)
    g = recover(save(g)).game
    assert.equal(g.booking.fine, 43)
    assert.ok(!g.airUnit && !g.blockade && !g.police.length)
  }
})
test('occupied bays are skipped, repeat arrests use different sites and a burning car stays behind', () => {
  const g = new Game()
  g.relocate(precincts[0].car, false)
  release(g, { stars: 2, fine: 0 })
  const first = g.booking.id
  const c = heldCar(g, first)
  g.relocate(precincts[0].car, false)
  release(g, { stars: 3, fine: 0 })
  assert.notEqual(g.booking.id, first)
  assert.equal(heldCar(g, first), c)
  assert.equal(g.parked.length, 2)
  const f = new Game()
  const q = { ...f.p }
  f.p.damage = 100
  f.p.blaze = { started: 0, water: 0, incident: 0 }
  release(f, { stars: 1, fine: 0 })
  assert.equal(f.booking.held, false)
  assert.ok(f.parked[0].blaze && !f.p.blaze)
  assert.equal(dist(f.parked[0], q), 0)
})
test('sprint to the Eighth Avenue amnesty star to end a live getaway and collect once', () => {
  let g = new Game()
  assert.ok(startGetaway(g, 0))
  const q = nearestSite(g, 'amnesty')
  assert.equal(q.name, 'Eighth Ave')
  g.vitals.track = q.key
  const sprint = new Set(['up', 'boost'])
  for (let n = 0; n < 670 && g.heat; n++) {
    if (n === 238) g = recover(save(g)).game
    g.step(dt, sprint)
  }
  assert.ok(g.passFlash && g.clock < 7)
  assert.ok(!g.getaway && !g.heat && !g.search && !g.vitals.track)
  assert.equal(g.money, 350)
  g = recover(save(g)).game
  g.alertPolice()
  assert.equal(available(g, q), false)
  assert.ok(!collectPass(g))
  assert.equal(g.money, 350)
  g.clock += 91
  assert.equal(available(g, q), true)
})
test('blue stars remove one level during a sighting and release roadblocks or air support at the threshold', () => {
  for (const stars of [4, 6]) {
    const g = new Game()
    const q = passes[0]
    g.relocate(q, false)
    for (let i = 0; i < stars; i++) g.alertPolice()
    g.police.push({ x: q.x + 40, y: q.y, a: 0, style: 8, speed: 0 })
    g.cooldown = 0
    g.pursuit(dt)
    assert.equal(g.heat, stars - 1)
    assert.equal(g.blockade, null)
    assert.equal(!!g.airUnit, stars === 6)
    assert.equal(g.cooldown, 2.5)
    assert.equal(g.vitals.ready[q.key], 90)
    g.pursuit(dt)
    assert.equal(g.heat, stars - 1)
    assert.equal(recover(save(g)).game.heat, stars - 1)
    clearPatrols(g)
  }
})
test('arrest wins a tie with a star and missions, split screen and elevated players cannot collect', () => {
  const g = new Game()
  g.relocate(passes[0], false)
  g.alertPolice()
  for (const state of [
    { contract: {} },
    { match: {} },
    { room: {} },
    { p: { ...g.p, air: 12 } },
    { p: { ...g.p, deck: true } },
  ])
    assert.ok(!collectPass({ ...g, ...state }))
  caught(g)
  assert.equal(g.vitals.ready[passes[0].key], undefined)
})
test('malformed bay and arrest records cannot add a second car to a space', () => {
  const g = new Game()
  caught(g)
  for (const mutate of [
    (w) => w.parked.push(w.parked[0]),
    (w) => (w.parked[0].x += 60),
    (w) => (w.booking.fine = -1),
    (w) => (w.booking.stars = 9),
    (w) => (w.booking.id = 300),
  ]) {
    const data = save(g)
    mutate(data.world)
    assert.throws(() => recover(data))
  }
  const old = save(new Game())
  delete old.world.booking
  assert.ok(!recover(old).game.booking)
})

test('traffic passes occupied precinct bays on every mapped approach without braking to a stop', () => {
  for (const q of precincts) {
    const segment = q.pass.road
    if (!segment) continue
    const mid = segment.len / 2
    const s = mid - 120
    const car = {
      ...along(segment, s, lane(segment, 1)),
      s,
      segment,
      d: 1,
      speed: 74,
      pace: 105,
      choose: () => 0.3,
    }
    const parked = [{ ...q.car, speed: 0, parked: true }]
    for (let i = 0; i < 270 && car.s < mid + 40; i++) {
      driveSegment(car, dt, q, i * dt, [car], parked)
      assert.ok(dist(car, q.car) > 26, q.name)
    }
    assert.ok(car.s >= mid + 40, q.name)
  }
})
