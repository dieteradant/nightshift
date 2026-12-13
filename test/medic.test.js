import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, route } from '../src/game.js'
import {
  calls,
  startCall,
  tickCall,
  tickResponders,
  reward,
  endCall,
} from '../src/medic.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { serviceOptions } from '../src/service.js'
import { boostAllowed } from '../src/boost.js'
import { taxiWarning } from '../src/taxi.js'
const keys = new Set()
function resume(g) {
  return recover(JSON.parse(JSON.stringify(snapshot(g, null, profile())))).game
}
function incident() {
  const g = new Game()
  g.traffic = []
  Object.assign(g.p, { x: 2340, y: 2860, a: Math.PI + 0.19 })
  const gas = new Set(['up'])
  for (let n = 0; n < 165; n++) g.step(1 / 90, gas)
  assert.equal(g.heat, 1)
  assert.equal(g.responders.length, 1)
  return g
}
test('a medic reaches a fallen walker, resumes care from a save and departs without paying the driver', () => {
  let g = incident()
  const phases = new Set()
  for (let n = 0; n < 2000 && g.responders.length; n++) {
    g.clock += 1 / 90
    tickResponders(g, 1 / 90, route, constrain)
    const c = g.responders[0]
    if (!c || phases.has(c.phase)) continue
    phases.add(c.phase)
    g = resume(g)
    assert.equal(g.responders[0].phase, c.phase)
    if (c.phase === 'carry') assert.ok(g.contacts.get(c.key).aided)
  }
  assert.deepEqual([...phases], ['approach', 'walk', 'aid', 'carry', 'depart'])
  assert.equal(g.responders.length, 0)
  g.p.onFoot = true
  g.step(1 / 90, keys)
  assert.equal(g.contacts.size, 0)
  assert.equal(g.money, 0)
})
test('taking a responding ambulance releases the patient and transfers one vehicle', () => {
  const g = incident(),
    c = g.responders[0]
  Object.assign(g.p, { x: c.x + 15, y: c.y, onFoot: true })
  assert.equal(g.targetCar, c)
  g.useCar()
  assert.equal(g.p.style, 10)
  assert.equal(g.p.beacon, false)
  assert.equal(g.responders.length, 0)
  assert.ok(g.contacts.get(c.key).until <= g.clock + 0.5)
})
test('four mapped ambulance calls require a full stop twice and pay once', () => {
  for (const [id, job] of calls.entries()) {
    let g = new Game()
    g.stop = 1
    assert.ok(startCall(g, id))
    assert.equal(g.p.style, 10)
    assert.ok(g.p.beacon)
    assert.equal(g.goal, job.pickup)
    assert.equal(serviceOptions(g), null)
    assert.ok(taxiWarning(g))
    assert.equal(boostAllowed(g), false)
    assert.ok(route(g.goal, job.clinic).length > 2)
    const park = () => {
      const { x, y, a } = g.goal
      Object.assign(g.p, { x, y, a, speed: 0 })
      assert.ok(constrain(g.p))
    }
    park()
    tickCall(g, 1)
    g.p.speed = 50
    tickCall(g, 1)
    assert.equal(g.rescue.hold, 0)
    g.p.speed = 0
    tickCall(g, 1.51)
    assert.ok(g.rescue.loaded)
    assert.equal(g.goal, job.clinic)
    g.invincible = 0
    g.strike(g.p.x, g.p.y, 85)
    assert.equal(reward(g.rescue), Math.round(0.9 * job.pay))
    park()
    tickCall(g, 0.8)
    const seconds = g.rescue.seconds
    g = resume(g)
    assert.ok(g.p.beacon)
    assert.equal(g.rescue.seconds, seconds)
    assert.equal(g.rescue.hold, 0.8)
    tickCall(g, 0.71)
    assert.equal(g.stop, 1)
    assert.equal(g.rescue, null)
    assert.equal(g.rescues, 1)
    assert.equal(g.p.beacon, false)
    assert.equal(g.money, Math.round(0.9 * job.pay))
    assert.equal(resume(g).rescues, 1)
  }
})
test('timing out, parking or abandoning a call keeps one loaner and no payout', () => {
  const g = new Game()
  assert.ok(startCall(g, 1))
  tickCall(g, 55)
  assert.equal(g.rescue, null)
  assert.ok(startCall(g, 2))
  g.useCar()
  assert.ok(g.p.onFoot)
  assert.equal(g.rescue, null)
  assert.ok(startCall(g, 0))
  endCall(g)
  assert.equal(g.parked.filter((c) => c.unitLoan).length, 0)
  assert.equal(g.money, 0)
})
test('old saves have no crew, and malformed rescue state is rejected', () => {
  const g = new Game()
  let data = JSON.parse(JSON.stringify(snapshot(g, null, profile())))
  for (const key of ['responders', 'rescues', 'rescue']) delete data.world[key]
  assert.deepEqual(recover(data).game.responders, [])
  startCall(g, 1)
  data = JSON.parse(JSON.stringify(snapshot(g, null, profile())))
  data.world.rescue.id = 99
  assert.throws(() => recover(data))
})
