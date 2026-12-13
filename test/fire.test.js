import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, route, dist } from '../src/game.js'
import { tickFires, soak, reach } from '../src/fire.js'
import {
  calls,
  offers,
  startCall,
  endCall,
  tickCall,
  tickResponders,
  canSignal,
} from '../src/medic.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { service } from '../src/service.js'

const spray = new Set(['brake']),
  idle = new Set(),
  dt = 1 / 90
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const resume = (g) => recover(save(g)).game
function crash() {
  const g = new Game()
  g.p.damage = 92
  g.strike(g.p.x, g.p.y, 300)
  assert.ok(g.p.blaze)
  return g
}
function tick(g) {
  g.clock += dt
  tickFires(g, dt, idle, constrain)
  tickResponders(g, dt, route, constrain)
}
test('leaving a disabled car keeps the fire with it and a responding crew can put it out across saves', () => {
  let g = crash()
  for (let i = 0; i < 80; i++) tick(g)
  assert.equal(g.responders[0].style, 14)
  g.useCar()
  assert.ok(g.p.onFoot && !g.p.blaze)
  assert.ok(g.parked[0].blaze)
  assert.notEqual(g.targetCar, g.parked[0])
  let saved = false
  for (let i = 0; i < 1400; i++) {
    tick(g)
    if (!saved && g.streams.length) {
      assert.ok(dist(g.streams[0].target, g.responders[0]) <= reach)
      g = resume(g)
      assert.ok(g.parked[0].blaze.water > 0)
      saved = true
    }
  }
  assert.ok(saved && !g.parked[0].blaze)
  assert.equal(g.responders.length, 0)
  assert.equal(g.parked[0].damage, 100)
  assert.equal(g.money, 0)
  assert.equal(g.firesOut, 0)
  assert.equal(g.targetCar, g.parked[0])
})
test('taking the fire engine lets the player put the fire out once without an ambient payout', () => {
  const g = crash()
  g.useCar()
  for (let i = 0; i < 83; i++) tick(g)
  const unit = g.responders[0]
  Object.assign(g.p, { x: unit.x + 17, y: unit.y })
  g.takeCar(unit)
  assert.equal(g.responders.length, 0)
  assert.ok(canSignal(g.p))
  const wreck = g.parked[0]
  Object.assign(g.p, { x: wreck.x - 85, y: wreck.y })
  for (let i = 0; i < 200; i++) tickFires(g, dt, spray, constrain)
  assert.ok(!wreck.blaze)
  assert.equal(g.firesOut, 1)
  assert.equal(g.money, 0)
})
test('waiting inside a burning car has a health cost and a tow removes the hazard', () => {
  let g = resume(crash())
  const health = g.vitals.health
  g.p.blaze.sent = true
  for (let i = 0; i < 1100; i++) tick(g)
  assert.equal(g.vitals.health, health - 25)
  assert.ok(service(g, 'tow'))
  assert.ok(!g.p.blaze)
  assert.equal(g.p.damage, 100)
  g.invincible = 0
  g.strike(g.p.x, g.p.y, 280)
  assert.ok(!g.p.blaze)
})
test('only stopping in range and holding the hose clears a fire. Calls survive saves and pay once', () => {
  for (let id = calls.length; id < offers.length; id++) {
    let g = new Game()
    assert.ok(startCall(g, id))
    assert.equal(g.p.style, 14)
    assert.ok(g.p.beacon)
    const job = offers[id]
    for (const [i, q] of job.stops.entries()) {
      assert.equal(g.goal, q)
      const p = { x: q.x, y: q.y, a: q.a }
      assert.ok(constrain(p) && dist(p, q) < 0.1)
      tickCall(g, soak, spray)
      assert.equal(g.rescue.hold, 0)
      Object.assign(g.p, { ...p, x: p.x - 78, speed: 30 })
      tickCall(g, soak, spray)
      assert.equal(g.rescue.hold, 0)
      g.p.speed = 0
      tickCall(g, 0.8, spray)
      g = resume(g)
      tickCall(g, 0.6, idle)
      assert.equal(g.rescue.step, i)
      assert.equal(g.rescue.hold, 0.8)
      tickCall(g, 1.2, spray)
      assert.equal(g.firesOut, i + 1)
    }
    assert.equal(g.rescue, null)
    assert.ok(!g.p.beacon)
    assert.equal(g.parked.length, 1)
    g = resume(g)
    g.step(dt, spray)
    assert.equal(g.money, job.pay)
    assert.equal(g.firesOut, job.stops.length)
  }
})
test('failure, cancellation, and exiting remove staged wrecks and preserve the original car', () => {
  const g = new Game()
  for (const stop of [
    () => endCall(g),
    () => tickCall(g, 70, spray),
    () => g.useCar(),
  ]) {
    assert.ok(startCall(g, calls.length))
    stop()
    assert.equal(g.rescue, null)
    assert.equal(g.parked.filter((c) => c.site != null).length, 0)
    assert.equal(g.money, 0)
    assert.equal(g.parked.filter((c) => !c.unitLoan).length, 1)
  }
})
test('invalid fires and incomplete job saves are rejected', () => {
  const g = new Game()
  startCall(g, calls.length)
  const data = save(g)
  data.world.parked.pop()
  assert.throws(() => recover(data))
  const other = save(crash())
  other.world.player.blaze.water = -1
  assert.throws(() => recover(other))
})
