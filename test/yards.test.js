import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import {
  findTruck,
  freeTruck,
  yards,
  stageYards,
  nearestCargo,
  readyToHitch,
  useHitch,
  passYard,
  destination,
} from '../src/yards.js'
import { profile, beginFreight } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { offset, hauler } from '../src/freight.js'
import { activate, loadPower } from '../src/powers.js'
import { nearbyCar, clearance } from '../src/access.js'
const down = new Set(['down'])
const save = (g) =>
  JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
function arrive(id = 0) {
  const g = new Game()
  if (!id) findTruck(g, constrain)
  else g.visitCity(yards[id])
  assert.ok(!g.contract)
  assert.ok(g.p.onFoot)
  assert.equal(g.targetCar?.cabId, id)
  g.useCar()
  assert.ok(freeTruck(g))
  return g
}
function hook(g) {
  const t = nearestCargo(g)
  assert.ok(t)
  assert.ok(!useHitch(g, constrain))
  for (let i = 0; i < 140; i++) g.step(1 / 90, down)
  assert.ok(readyToHitch(g.p, t))
  assert.equal(g.heat, 0)
  assert.equal(g.p.damage, 0)
  assert.ok(useHitch(g, constrain))
  assert.equal(t, g.hitched)
  assert.equal(g.goal, destination(t).bay)
  return t
}
test('Each freight stop stages one physical rig and a safe pickup on foot', () => {
  for (const y of yards) {
    const g = arrive(y.id)
    const t = hook(g)
    for (let i = 0; i < 3; i++) stageYards(g)
    assert.equal(g.parked.filter((c) => c.cargoId != null).length, 1)
    assert.equal(g.parked.filter((c) => c.cabId != null).length, 0)
    assert.equal(t.cargoId, y.id)
    assert.equal(t.origin, y.id)
    assert.equal(t.style, hauler)
  }
})
test('Steering into a turn survives a reload and resuming a dispatch detour', () => {
  const g = arrive()
  hook(g)
  for (let i = 0; i < 50; i++) g.move(1 / 90, new Set(['up', 'left']))
  assert.ok(Math.abs(g.p.a - g.hitched.a) > 0.1)
  assert.ok(!useHitch(g, constrain))
  const job = new Game()
  beginFreight(job, profile(), 1)
  const { shift } = recover(
    JSON.parse(JSON.stringify(snapshot(job, g, profile()))),
  )
  assert.equal(shift.hitched.a, g.hitched.a)
  assert.equal(
    shift.hitched,
    shift.parked.find((c) => c.cargoId === 0),
  )
  for (let i = 0; i < 25; i++) {
    const keys = new Set(['up'])
    shift.move(1 / 90, keys)
    g.move(1 / 90, keys)
  }
  assert.ok(dist(shift.hitched, g.hitched) < 0.001)
})
test('Exiting parks a detached solid trailer and lets another cab collect it', () => {
  let g = arrive()
  const old = hook(g)
  g.useCar()
  assert.ok(g.p.onFoot && !g.hitched)
  assert.equal(g.parked.filter((c) => c.cabId === 0).length, 1)
  Object.assign(g.p, offset(old, -38))
  assert.notEqual(nearbyCar(g), old)
  assert.equal(clearance(old.x, old.y + 35, old), 3)
  g.visitCity(yards[1])
  g.useCar()
  assert.equal(g.p.cabId, 1)
  g = recover(save(g)).game
  const t = g.parked.find((c) => c.cargoId === 0)
  // Park the first cab elsewhere and put the other cab in front of this load.
  g.parked.find((c) => c.cabId === 0).y += 400
  Object.assign(g.p, offset(t, 62))
  assert.ok(useHitch(g, constrain))
  assert.equal(g.hitched, t)
  assert.equal(recover(save(g)).game.p.cabId, 1)
})
test('Dropping off the trailer pays once, advances its route and preserves the courier run', () => {
  let g = arrive()
  const t = hook(g)
  const q = g.goal
  Object.assign(t, q)
  Object.assign(g.p, offset(q, 56))
  const prev = g.stop
  g.advance()
  assert.equal(prev, g.stop)
  assert.ok(useHitch(g, constrain))
  assert.equal(g.money, 450)
  assert.equal(t.origin, 1)
  assert.equal(g.radio.score, 450)
  g = recover(save(g)).game
  assert.ok(useHitch(g, constrain))
  assert.equal(g.goal, yards[2].bay)
  assert.ok(useHitch(g, constrain))
  assert.equal(g.money, 450)
})
test('Power-ups and fast travel cannot carry a coupled trailer across the city', () => {
  const g = arrive()
  const t = hook(g)
  loadPower(g, 'jump')
  g.p.vy = -90
  assert.ok(!activate(g))
  assert.equal(g.power.left, 3)
  const { x, y } = t
  g.visitCity({ name: 'Sixth', x: 3600, y: 1200, a: 0 })
  assert.ok(!g.hitched)
  assert.deepEqual([t.x, t.y], [x, y])
  assert.equal(recover(save(g)).game.p.cabId, 0)
})
test('Disconnected hitch and duplicated trailer saves are rejected', () => {
  const g = arrive()
  hook(g)
  for (const change of [
    (w) => (w.hitched = 2),
    (w) => (w.player.x += 50),
    (w) => w.parked.push(w.parked.find((c) => c.cargoId === 0)),
    (w) => (w.parked.find((c) => c.cargoId === 0).origin = -1),
  ]) {
    const s = save(g)
    change(s.world)
    assert.throws(() => recover(s), /Incompatible/)
  }
})
test('The outer traffic lane clears each freight stop and follows the curve tangent', () => {
  for (const y of yards) {
    const c = { axis: y.cab.x - 75, side: 66 }
    for (let i = -225; i <= 550; i++) {
      c.y = y.y + i
      passYard(c)
      const before = { ...c, y: c.y + 0.01 }
      passYard(before)
      assert.ok(Math.abs(Math.atan2(c.x - before.x, 0.01) - c.a) < 0.001)
      assert.ok(c.x >= c.axis + 48)
      for (const part of [y.cab, y.cargo, y.bay])
        assert.ok(clearance(c.x, c.y, part) > 11)
    }
  }
})
