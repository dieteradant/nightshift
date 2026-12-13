import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, route, dist } from '../src/game.js'
import {
  raids,
  boostPay,
  startRaid,
  tickBoost,
  ownerOf,
  cancelBoost,
  payout,
} from '../src/boost.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { startGetaway } from '../src/pursuit.js'
import { taxiWarning } from '../src/taxi.js'
import { serviceOptions } from '../src/service.js'
import { sights } from '../src/places.js'
const copy = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile(g))))
const tick = (g, n) => {
  for (let i = 0; i < n; i++) tickBoost(g, 1 / 90, route, constrain)
}
const take = (i = 0) => {
  const game = new Game()
  assert.ok(startRaid(game, i))
  game.useCar()
  return game
}
test('all three pickup spots, getaway cars and drops are accessible', () => {
  for (const [i, spec] of raids.entries()) {
    const g = new Game()
    assert.equal(startRaid(g, i), true)
    assert.ok(g.p.onFoot && g.targetCar.boostTarget)
    assert.equal(g.goal, g.targetCar)
    assert.equal(g.targetCar.crew, ownerOf(i))
    for (const site of [spec.pickup, spec.drop, g.p]) {
      const point = { ...site }
      assert.ok(
        constrain(point, ...(site === g.p ? [4, 4] : [])) &&
          dist(point, site) < 0.01,
      )
    }
    const restored = recover(copy(g)).game
    restored.useCar()
    assert.ok(!restored.p.onFoot && restored.boostRun.taken)
    assert.equal(restored.goal, spec.drop)
    assert.ok(route(restored.p, restored.goal).length > 3)
    assert.ok(restored.boostRun.hunters.length)
    assert.ok(
      restored.boostRun.hunters.every((c) => c.crew === restored.p.crew),
    )
  }
})
test('real traffic on Water Street carries crew liveries across saves and offers nearby buyers', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'Financial District'))
  g.step(1 / 90, new Set())
  const cars = g.traffic.filter((c) => c.segment && c.crew != null)
  assert.ok(cars.length)
  const h = recover(copy(g)).game
  const tagged = h.traffic.filter((c) => c.segment && c.crew != null)
  assert.deepEqual(
    tagged.map((c) => c.crew),
    cars.map((c) => c.crew),
  )
  const car = tagged.find((c) => c.crew === 2)
  h.relocate(car, true)
  h.useCar(true)
  assert.equal(h.boostRun.buyer, 1)
  assert.ok(!h.traffic.includes(car))
  assert.ok(h.goal.road && dist(h.goal, h.p) > 2000)
  assert.equal(recover(copy(h)).game.goal, h.goal)
})
test('the owner can reclaim a stopped car, including after reload', () => {
  const g = take()
  tick(g, 210)
  const h = recover(copy(g)).game
  assert.equal(h.boostRun.seconds, g.boostRun.seconds)
  assert.deepEqual(
    h.boostRun.hunters.map((c) => c.x),
    g.boostRun.hunters.map((c) => c.x),
  )
  for (const run of [g, h]) {
    tick(run, 550)
    assert.equal(run.boostRun, null)
    assert.ok(run.p.onFoot)
    assert.equal(run.money, 0)
    assert.equal(run.heat, 0)
    assert.ok(!run.parked.some((c) => c.boostTarget))
  }
})
test('a hot sale preserves police pursuit, requires a stopped car and settles exactly once', () => {
  const g = take(1)
  g.trust[1] = 2
  g.trust[2] = 3
  g.stop = 1
  const drop = g.goal
  g.p.x = drop.x
  g.p.y = drop.y
  g.p.speed = 210
  tick(g, 280)
  assert.ok(g.boostRun.escaped)
  assert.equal(g.boostRun.hunters.length, 0)
  g.heat = 2
  g.p.damage = 30
  const price = Math.round(payout(750, 2, 30) * 0.75)
  assert.equal(boostPay(g), price)
  g.advance()
  assert.equal(g.stop, 1)
  g.p.speed = 0
  tick(g, 60)
  assert.ok(g.boostRun.hold > 0)
  g.p.speed = 60
  tick(g, 1)
  assert.equal(g.boostRun.hold, 0)
  g.p.speed = 0
  tick(g, 52)
  const { game: h, career } = recover(copy(g))
  tick(h, 120)
  assert.equal(h.boostRun, null)
  assert.equal(h.money, price)
  assert.ok(h.p.onFoot)
  assert.equal(h.heat, 2)
  assert.deepEqual(career.trust, [0, 3, 2])
  assert.deepEqual(career.sales, [0, 1, 0])
  assert.ok(!h.parked.some((c) => dist(c, drop) < 100))
})
test('no fast travel, repairs, fares or second job while carrying a crew car', () => {
  const g = take()
  const before = { ...g.p }
  g.visitPark()
  g.visitCity(sights[0])
  assert.deepEqual(g.p, before)
  assert.equal(startGetaway(g, 1), false)
  assert.equal(startRaid(g, 1), false)
  assert.ok(taxiWarning(g))
  assert.equal(serviceOptions(g), null)
  g.useCar()
  assert.equal(g.boostRun, null)
  assert.ok(g.p.onFoot)
  assert.equal(g.money, 0)
  g.useCar(true)
  assert.equal(g.boostRun, null)
})
test('reputation changes price and pursuit size, failures grant no credit', () => {
  const g = new Game()
  g.trust = [6, 4, 0]
  assert.ok(startRaid(g, 0))
  assert.equal(boostPay(g), 1120)
  g.useCar()
  assert.equal(g.boostRun.hunters.length, 1)
  g.boostRun.seconds = 0.001
  tick(g, 1)
  assert.equal(g.boostRun, null)
  assert.deepEqual(g.trust, [6, 4, 0])
  assert.equal(g.money, 0)
  const h = take()
  h.p.damage = 100
  tick(h, 1)
  assert.equal(h.boostRun, null)
  assert.equal(h.money, 0)
})
test('invalid run data is rejected and cancelling a pickup leaves no stray car', () => {
  const g = new Game()
  startRaid(g, 2)
  const bad = copy(g)
  bad.world.boostRun.buyer = 10
  assert.throws(() => recover(bad))
  cancelBoost(g)
  assert.ok(!g.parked.some((c) => c.boostTarget))
  assert.ok(!g.boostRun)
})
