import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { visitPickup, localPickup, hail, cabGoal } from '../src/cab-rides.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { phaseAt } from '../src/signals.js'

const idle = new Set()
function pickup(i = 0) {
  const g = new Game()
  assert.ok(visitPickup(g, i, constrain))
  assert.ok(g.p.onFoot)
  assert.equal(g.parked.length, 1)
  return g
}
function save(g) {
  return JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
}
function until(g, condition, limit = 4500) {
  for (let i = 0; i < limit && !condition(); i++) g.step(1 / 90, idle)
  assert.ok(condition())
}
test('passenger cancels at the curb or walks off without being charged', () => {
  const g = pickup(),
    { c } = localPickup(g)
  assert.ok(hail(g, 0))
  assert.equal(g.shuttle.incoming, c)
  assert.ok(g.traffic.includes(c))
  g.useCar()
  assert.equal(g.shuttle, null)
  assert.equal(c.stopAt, undefined)
  assert.equal(c.servicePath, undefined)
  assert.ok(hail(g, 1))
  g.p.x += 30
  g.step(1 / 90, idle)
  assert.equal(g.shuttle, null)
  assert.equal(g.cabTrips, 0)
  assert.ok(g.p.onFoot)
})
test('paid rides debit once on boarding and can stop early', () => {
  let g = pickup()
  g.cabTrips = 1
  const price = localPickup(g).choices[0].cost
  assert.ok(price > 0)
  assert.equal(hail(g, 0), false)
  g.money = price + 20
  assert.ok(hail(g, 0))
  assert.equal(g.money, price + 20)
  g = recover(save(g)).game
  assert.ok(g.traffic.includes(g.shuttle.incoming))
  until(g, () => g.shuttle?.car && g.p.speed > 12)
  assert.equal(g.money, 20)
  assert.equal(g.cabTrips, 2)
  g.useCar()
  assert.ok(g.shuttle.requested)
  g.useCar()
  assert.ok(!g.shuttle.requested)
  g.useCar()
  until(g, () => g.shuttle?.early)
  const early = cabGoal(g.shuttle)
  g = recover(save(g)).game
  const c = g.shuttle.car
  until(g, () => !g.shuttle)
  assert.ok(g.p.onFoot && dist(g.p, early) < 40)
  assert.equal(g.money, 20)
  assert.deepEqual(
    g.traffic.filter((o) => o === c),
    [c],
  )
  assert.equal(g.parked.length, 1)
})
test('SoHo taxi waits for green, reloads through a curve and rejoins traffic', () => {
  let g = pickup()
  const { choices } = localPickup(g)
  assert.ok(hail(g, 0))
  let red = false,
    turn = false,
    hold = false
  for (let n = 0; n < 4500 && g.shuttle; n++) {
    const c = g.shuttle.car,
      prev = c?.turn,
      entered = prev?.committed
    g.step(1 / 90, idle)
    if (prev?.light && !entered && prev.committed)
      assert.notEqual(phaseAt(prev.light, g.clock), 'red')
    if (!c) continue
    if (
      !c.speed &&
      prev?.light &&
      phaseAt(prev.light, g.clock) === 'red' &&
      !g.shuttle?.hold
    )
      red = true
    if ((!turn && c.turn?.distance > 12) || (!hold && g.shuttle?.hold)) {
      if (g.shuttle.hold) hold = true
      else turn = true
      g = recover(save(g)).game
      assert.equal(g.shuttle.car.x, c.x)
      assert.equal(g.shuttle.car.y, c.y)
      assert.ok(!g.traffic.includes(g.shuttle.car))
    }
  }
  assert.ok(red && turn && hold)
  assert.equal(g.shuttle, null)
  assert.ok(g.p.onFoot && dist(g.p, choices[0].goal) < 40)
  assert.equal(g.cabTrips, 1)
  assert.equal(g.money, 0)
  assert.equal(g.parked.length, 1)
})
test('invalid reservations cannot redirect another driver or invent fares', () => {
  const g = pickup()
  assert.ok(hail(g, 0))
  for (const patch of [
    { incoming: -1 },
    { ids: [1, 1] },
    { price: -1 },
    { pickup: 0 },
    { ids: [2, 1299] },
    { hold: 1 },
  ]) {
    const state = save(g)
    Object.assign(state.world.shuttle, patch)
    assert.throws(() => recover(state))
  }
  g.useCar()
  const old = save(g)
  delete old.world.cabTrips
  assert.equal(recover(old).game.cabTrips, 0)
})
