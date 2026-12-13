import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist, route } from '../src/game.js'
import { powers, activate, loadPower, powered } from '../src/powers.js'
import {
  nearestSite,
  collect,
  available,
  allSites,
  roadItems,
} from '../src/recovery.js'
import { profile, begin } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { service, bays } from '../src/service.js'

const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
const dt = 1 / 90
const gas = new Set(['up'])
const idle = new Set()

test('every power-up clears buildings, other power-ups and water and supports routing', () => {
  assert.equal(new Set(allSites.map((s) => s.key)).size, allSites.length)
  const g = new Game()
  for (const type of Object.keys(powers))
    assert.equal(roadItems.filter((s) => s.supply === type).length, 23)
  for (const s of roadItems) {
    const q = { ...s }
    assert.ok(constrain(q) && dist(q, s) < 0.01, s.key)
    assert.ok(roadItems.every((other) => s === other || dist(s, other) > 64))
    g.relocate(s, false)
    assert.equal(nearestSite(g, s.supply), s)
    const start = {
      ...s,
      x: s.x - 20 * Math.sin(s.a),
      y: s.y + 20 * Math.cos(s.a),
    }
    const line = route(start, s)
    assert.ok(line.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))
    assert.ok(dist(line.at(-1), s) < 1)
  }
})
test('pickup needs wheels on the road, protects a held kit and honors a deliberate swap', () => {
  const g = new Game(),
    s = nearestSite(g, 'jump')
  g.vitals.track = s.key
  g.relocate(s, true)
  collect(g)
  assert.equal(g.power, null)
  g.relocate(s, false)
  g.p.air = 10
  collect(g)
  assert.equal(g.power, null)
  g.p.air = 0
  collect(g)
  assert.equal(g.vitals.track, null)
  assert.equal(g.power.left, 3)
  assert.ok(!available(g, s))
  const r = nearestSite(g, 'guard')
  g.relocate(r, false)
  collect(g)
  assert.equal(g.power.type, 'jump')
  g.vitals.track = r.key
  collect(g)
  assert.equal(g.power.type, 'guard')
  assert.equal(g.vitals.track, null)
  g.clock = 90
  assert.ok(available(g, s))
})
test('Broadway kit launches with momentum and saves in midair, no repeat launch before landing', () => {
  const g = new Game()
  for (let n = 0; n < 220 && !g.power; n++) g.step(dt, gas)
  assert.equal(g.power.type, 'jump')
  assert.equal(g.stop, 1)
  const { vx, vy } = g.p
  assert.ok(activate(g))
  g.step(dt, gas)
  assert.equal(g.p.vx, vx)
  assert.equal(g.p.vy, vy)
  for (let i = 0; i < 36; i++) g.step(dt, gas)
  assert.ok(g.p.air > 25)
  assert.ok(!activate(g))
  const h = recover(save(g)).game
  assert.equal(h.power.left, 2)
  assert.equal(h.p.air, g.p.air)
  for (const game of [g, h]) {
    for (let i = 0; i < 135 && !game.p.landing; i++) game.step(dt, idle)
    assert.ok(game.p.landing)
    assert.equal(game.p.air, 0)
    assert.ok(!activate(game))
  }
  assert.ok(dist(g.p, h.p) < 0.1)
})
test('jump kit costs one charge per successful jump and leaves pedestrians, bridges and jobs alone', () => {
  const g = new Game()
  loadPower(g, 'jump')
  assert.ok(!activate(g))
  g.p.speed = g.p.vx = 100
  for (const prop of ['under', 'onFoot', 'boat']) {
    g.p[prop] = true
    assert.ok(!activate(g))
    g.p[prop] = false
  }
  assert.equal(g.power.left, 3)
  for (let n = 0; n < 3; n++) {
    assert.ok(activate(g))
    for (let i = 0; i < 150; i++) g.step(dt, idle)
    g.p.speed = g.p.vx = 100
  }
  assert.equal(g.power, null)
  assert.ok(!activate(g))
  const run = new Game()
  begin(run, profile(), 0)
  const q = roadItems[0]
  run.relocate(q, false)
  collect(run)
  assert.equal(run.power, null)
})
test('crash guard absorbs damage but keeps the collision and alert, then expires on game time', () => {
  const g = new Game()
  loadPower(g, 'guard')
  assert.ok(activate(g))
  assert.ok(!activate(g))
  g.strike(g.p.x, g.p.y, 480, true)
  assert.equal(g.p.damage, 0)
  assert.equal(g.vitals.health, 100)
  assert.ok(g.heat)
  g.clock = 17.99
  const h = recover(save(g)).game
  assert.ok(powered(h, 'guard'))
  h.step(dt, idle)
  assert.equal(h.power, null)
  h.invincible = 0
  h.strike(h.p.x, h.p.y, 480, true)
  assert.ok(h.p.damage > 0)
  assert.ok(h.vitals.health < 100)
})
test('overdrive cannot bypass engine failure and stops supplying nitro on expiry or arrest', () => {
  const g = new Game()
  g.p.boost = 0
  loadPower(g, 'rush')
  g.p.damage = 70
  assert.ok(!activate(g))
  g.p.damage = 0
  assert.ok(activate(g))
  const keys = new Set(['up', 'boost'])
  for (let n = 0; n < 60; n++) g.step(dt, keys)
  assert.ok(g.p.boosting)
  assert.equal(g.p.boost, 100)
  g.clock = 14.999
  g.step(dt, keys)
  assert.equal(g.power, null)
  assert.ok(g.p.boost < 100)
  loadPower(g, 'rush')
  g.resetUntil = g.clock + 2
  g.step(dt, idle)
  assert.equal(g.power, null)
})
test('shop requires a free slot, cash, a stopped car and a clear bay, and rejects invalid saves', () => {
  const g = new Game()
  g.money = 300
  assert.ok(!service(g, 'power', 'jump'))
  g.relocate(bays[0], false)
  g.money = 100
  assert.ok(!service(g, 'power', 'jump'))
  g.money = 300
  assert.ok(service(g, 'power', 'jump'))
  assert.equal(g.money, 100)
  assert.ok(!service(g, 'power', 'guard'))
  const s = save(g)
  for (const bad of [
    { type: 'jump', left: 4 },
    { type: 'rush', until: 20 },
    { type: 'guard', until: Infinity },
    { type: 'constructor', until: 0 },
  ]) {
    s.world.power = bad
    assert.throws(() => recover(s))
  }
  delete s.world.power
  assert.equal(recover(s).game.power, null)
})
test('a clean jump over live traffic scores once, even across a mid-flight reload', () => {
  const g = new Game()
  // A slight left turn on Broadway puts the Relay above an oncoming car.
  const steer = new Set(['up', 'left'])
  for (let n = 0; n <= 192; n++) g.step(dt, n >= 189 ? steer : gas)
  assert.ok(activate(g))
  for (let i = 0; i < 110 && !g.trick?.clearance; i++) g.step(dt, gas)
  assert.ok(g.trick?.clearance && g.p.air > 14)
  const h = recover(save(g)).game
  assert.ok(h.trick.clearance)
  for (const run of [g, h]) {
    for (let i = 0; i < 45; i++) run.step(dt, gas)
    assert.equal(run.radio.score, 450)
    assert.equal(run.scoreFlash.label, '4 m over traffic')
    assert.equal(run.p.damage, 0)
  }
})
