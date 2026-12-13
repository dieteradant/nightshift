import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { honk } from '../src/reclaim.js'
import { phaseAt } from '../src/signals.js'
import { sights } from '../src/places.js'
import { protest, tickDispute } from '../src/roadside.js'

const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const idle = new Set(),
  up = new Set(['up'])
function tick(g, n, ...actions) {
  const keys = new Set(actions)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
function rush() {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'William St · Rush hour'))
  const c = g.traffic.find((c) => c.segment?.id === 4101)
  assert.equal(c.speed, 0)
  for (let i = 0; !g.dispute && i < 90; i++) g.step(1 / 90, up)
  assert.equal(g.dispute?.source, c)
  assert.equal(g.heat, 0)
  assert.ok(!g.traffic.includes(c) && g.parked.includes(g.dispute.car))
  assert.equal(g.dispute.phase, 'approach')
  tick(g, 98)
  assert.ok(dist(g.dispute.driver, g.p) < 34)
  return g
}
test('a driver returns after a honk, waits for green and takes the saved turn', () => {
  let g = rush()
  const next = g.dispute.source.turn.next
  assert.ok(honk(g))
  tick(g, 14)
  assert.equal(g.dispute.phase, 'return')
  g = recover(save(g)).game
  const { car, source } = g.dispute
  tick(g, 97)
  assert.ok(!g.dispute && !g.parked.includes(car))
  assert.equal(g.traffic.filter((c) => c === source).length, 1)
  assert.equal(source.damage, car.damage)
  assert.equal(source.speed, 0)
  assert.equal(source.turn.next, next)
  assert.equal(phaseAt(source.turn.light, g.clock), 'red')
  for (let i = 0; i < 1650 && source.segment !== next; i++) {
    const t = source.turn,
      committed = t.committed,
      x = source.x,
      y = source.y
    g.step(1 / 90, idle)
    if (!committed && t.committed)
      assert.notEqual(phaseAt(t.light, g.clock), 'red')
    assert.ok(Math.hypot(source.x - x, source.y - y) < 1.55)
  }
  assert.equal(source.segment, next)
})
test('on foot, a driver confrontation survives saving and has no crew reward', () => {
  let g = rush()
  g.useCar()
  tick(g, 14)
  assert.ok(g.fight?.roadside)
  const data = save(g)
  g = recover(data).game
  assert.equal(g.dispute.driver, g.fight.actors[0])
  const grudges = [...g.grudges],
    { car, source } = g.dispute
  tick(g, 192, 'brake')
  assert.ok(!g.dispute && !g.fight && g.p.onFoot)
  assert.equal(g.money, 0)
  assert.deepEqual(g.grudges, grudges)
  assert.ok(g.parked.includes(car) && !g.traffic.includes(source))
  g.takeCar(car)
  assert.equal(g.p.style, source.style)
  assert.equal(g.p.damage, source.damage)
  assert.equal(g.parked.length, 1)
  assert.ok(!recover(save(g)).game.dispute)
})
test('running away de-escalates, and taking a vacant vehicle cannot duplicate it', () => {
  for (const escape of [true, false]) {
    const g = rush(),
      { source, car } = g.dispute
    g.useCar()
    tick(g, 25)
    if (!escape) g.takeCar(car)
    tick(g, 390, 'down', 'boost')
    assert.ok(!g.fight && !g.dispute)
    assert.equal(g.traffic.includes(source), escape)
    assert.ok(!g.parked.includes(car))
  }
})
test('a grid driver returns to its indexed lane exactly once, across a reload', () => {
  let g = new Game()
  const c = g.traffic[29]
  g.relocate({ x: c.x, y: c.y + 42, a: 0 }, false)
  g.p.speed = 86
  c.damage = 1
  assert.equal(protest(g, c, 85), true)
  tickDispute(g, 1 / 90, constrain)
  assert.ok(g.dispute && !c.lane.includes(c))
  g = recover(save(g)).game
  const { source } = g.dispute
  honk(g)
  tick(g, 46)
  assert.ok(!g.dispute)
  assert.equal(source.lane.filter((o) => o === source).length, 1)
  assert.equal(g.traffic.filter((o) => o.spawnId === 29).length, 1)
})
test('drivers stay in vehicles during duties, police chases and unsafe turns', () => {
  const g = new Game(),
    c = g.traffic[29]
  c.damage = 1
  g.p.speed = 90
  for (const patch of [
    { crew: 0 },
    { style: 8 },
    { style: 15 },
    { deck: true },
    { turn: { committed: true } },
    { corner: {} },
    { yielding: {} },
    { damage: 100 },
  ])
    assert.equal(protest(g, { ...c, ...patch }, 92), false)
  for (const patch of [
    { taxi: {} },
    { heat: 1 },
    { shuttle: {} },
    { contract: {} },
    { match: {} },
    { disputeReady: g.clock + 1 },
  ])
    assert.equal(protest({ ...g, ...patch }, c, 92), false)
  assert.equal(protest(g, c, 42), false)
})
test('a shift cannot invent a driver, duplicate a parked car or lose the fight actor', () => {
  const g = rush()
  for (const patch of [
    { car: 9 },
    { side: 0 },
    { time: 999 },
    { phase: 'fight' },
    { source: [29, []] },
  ]) {
    const data = save(g)
    Object.assign(data.world.dispute, patch)
    assert.throws(() => recover(data))
  }
  g.useCar()
  tick(g, 6)
  const data = save(g)
  delete data.world.dispute
  assert.throws(() => recover(data))
  g.visitCity(sights[2])
  assert.ok(!g.fight && !g.dispute)
  const legacy = save(g)
  delete legacy.world.disputeReady
  assert.equal(recover(legacy).game.disputeReady, 0)
})
test('the bumper rebounds without a teleport and backing away returns the driver to traffic', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.queue === 4101))
  for (let i = 0; i < 70 && !g.dispute; i++) g.step(1 / 90, up)
  const { car, source } = g.dispute
  const initial = dist(g.p, car)
  assert.ok(initial < 42)
  tick(g, 42)
  assert.ok(dist(g.p, car) > initial + 4)
  // Release reverse once clear, before backing into cross traffic.
  tick(g, 61, 'down')
  tick(g, 145)
  assert.ok(!g.dispute && !g.fight && g.traffic.includes(source))
  assert.ok(!protest(g, source, 90))
  assert.equal(g.heat, 0)
})
test('a higher-speed collision still alerts the police', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.queue === 4101))
  tick(g, 50, 'up', 'boost')
  assert.ok(g.heat > 0)
  assert.ok(!g.dispute)
})
