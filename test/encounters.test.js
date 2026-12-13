import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, constrain } from '../src/game.js'
import { visitScene, keepBag, scenes, tickScene } from '../src/encounters.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { clearance } from '../src/access.js'
const dt = 1 / 90
const idle = new Set()
function state(g) {
  return JSON.parse(
    JSON.stringify(snapshot(g, null, profile({ cash: g.money }))),
  )
}
const reload = (g) => recover(state(g)).game
function run(g, keys, limit, until) {
  const input = new Set(keys)
  for (let f = 0; f < limit && !until(); f++) g.step(dt, input)
  assert.ok(until())
}
test('a displaced driver clears the door, persists on save, and never duplicates on re-entry', () => {
  let g = new Game()
  const car = g.traffic.find(
    (c) => c.vertical && c.axis === 1200 && !c.crew && c.y > 0 && c.y < 3700,
  )
  g.relocate({ x: car.x - 20, y: car.y, a: 0 }, true)
  g.takeCar(car)
  assert.equal(g.encounters.drivers.length, 1)
  const before = { ...g.encounters.drivers[0] }
  assert.ok(clearance(before.x, before.y, g.p) > 4)
  assert.ok(!car.lane.includes(car))
  g = reload(g)
  const o = g.encounters.drivers[0]
  for (let i = 0; i < 50; i++) tickScene(g, dt, idle, constrain)
  assert.ok(dist(before, o) > 8 && o.stride > 8)
  g.useCar()
  g.useCar()
  assert.equal(g.encounters.drivers.length, 1)
  for (let i = 0; i < 440; i++) tickScene(g, dt, idle, constrain)
  assert.equal(g.encounters.drivers.length, 0)
})
test('incident starts on foot in free roam and the return only pays once across a reload', () => {
  let g = new Game()
  g.relocate(scenes[0].start, true)
  g.step(dt, new Set(['up']))
  assert.equal(g.encounters.active.id, 0)
  run(g, ['up', 'brake'], 250, () => g.encounters.active?.stage === 'return')
  g = reload(g)
  assert.equal(g.goal, g.encounters.active.owner)
  run(g, ['down', 'brake'], 190, () => !g.encounters.active)
  assert.equal(g.money, 350)
  assert.equal(g.encounters.returned, 1)
  assert.equal(g.heat, 0)
  g = reload(g)
  assert.equal(keepBag(g), false)
  g.relocate(scenes[0].start, true)
  g.step(dt, new Set(['up']))
  assert.equal(g.encounters.active, null)
  assert.equal(g.money, 350)
})
test('keeping a bag gives one payout and alerts the police', () => {
  let g = new Game()
  assert.ok(visitScene(g, 1))
  run(g, ['down', 'brake'], 300, () => g.encounters.active?.stage === 'return')
  assert.ok(keepBag(g))
  assert.equal(g.money, 700)
  assert.equal(g.heat, 1)
  g = reload(g)
  assert.equal(g.encounters.kept, 1)
  assert.equal(g.heat, 1)
  assert.ok(!keepBag(g))
  assert.ok(!visitScene(g, 0))
  assert.equal(g.money, 700)
})
test('a Wall Street thief boards real traffic, survives reload and can be intercepted at the door', () => {
  let g = new Game()
  assert.ok(visitScene(g, 2))
  run(g, ['boost'], 1050, () => g.encounters.active?.stage === 'door')
  const car = g.encounters.active.car
  assert.ok(car.segment)
  assert.equal(car.speed, 0)
  const pos = { x: car.x, y: car.y }
  const corrupt = state(g)
  corrupt.world.encounters.active.car.index = 99999
  assert.throws(() => recover(corrupt))
  g = reload(g)
  const r = g.encounters.active
  assert.ok(g.traffic.includes(r.car))
  assert.ok(dist(r.car, pos) < 0.001)
  run(g, [], 165, () => r.stage === 'drive')
  assert.equal(g.encounters.drivers.length, 1)
  run(g, [], 180, () => dist(r.car, pos) > 10)
  g = reload(g)
  const getaway = g.encounters.active.car
  assert.ok(g.traffic.includes(getaway))
  Object.assign(g.p, {
    x: getaway.x + 18 * Math.cos(getaway.a),
    y: getaway.y + 18 * Math.sin(getaway.a),
  })
  assert.equal(g.targetCar, getaway)
  g.useCar()
  assert.equal(g.p.onFoot, false)
  assert.equal(g.encounters.active.stage, 'return')
  assert.equal(g.encounters.active.car, null)
  assert.ok(!g.traffic.includes(getaway))
  assert.equal(g.p.style, getaway.style)
  assert.equal(g.money, 0)
  assert.equal(reload(g).encounters.active.stage, 'return')
})
test('stepping into an escape car early releases the lane and leaves the bag with the runner', () => {
  const g = new Game()
  visitScene(g, 0)
  run(g, ['boost'], 760, () => g.encounters.active?.stage === 'door')
  const r = g.encounters.active
  const car = r.car
  assert.ok(car.lane.includes(car))
  Object.assign(g.p, { x: car.x + 18, y: car.y })
  g.useCar()
  assert.equal(g.p.onFoot, false)
  assert.ok(!car.lane.includes(car))
  assert.equal(r.stage, 'run')
  assert.equal(r.car, null)
  assert.equal(g.money, 0)
})
test('losing a thief, traveling away and old saves all leave the shift intact', () => {
  let g = new Game()
  visitScene(g, 1)
  run(g, ['boost'], 820, () => !g.encounters.active)
  assert.equal(g.money, 0)
  assert.equal(g.stop, 0)
  visitScene(g, 0)
  g.visitPark()
  assert.equal(g.encounters.active, null)
  const saved = state(g)
  delete saved.world.encounters
  g = recover(saved).game
  assert.equal(g.encounters.active, null)
  assert.equal(g.encounters.kept, 0)
})
