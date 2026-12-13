import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { streetViews } from '../src/places.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { visitScene } from '../src/encounters.js'
import { canPunch } from '../src/scuffle.js'

const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
function tick(g, n, ...k) {
  const keys = new Set(k)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
function corner() {
  const g = new Game()
  g.visitCity(streetViews[2])
  tick(g, 40)
  assert.ok(g.punchTarget)
  return g
}
function west() {
  const g = new Game()
  g.useCar()
  tick(g, 130, 'left')
  assert.ok(g.punchTarget)
  return g
}
test('a swing requires a fresh input, a facing direction and a clear path to one walker', () => {
  const g = west()
  const target = g.punchTarget
  g.p.a += Math.PI
  assert.notEqual(g.punchTarget?.key, target.key)
  g.p.a -= Math.PI
  g.parked.push({ ...target, style: 1, parked: true })
  assert.equal(g.punchTarget, undefined)
  assert.ok(g.punch())
  assert.equal(g.contacts.size, 0)
  assert.equal(g.runners.size, 0)
  assert.equal(g.heat, 0)
  g.parked.pop()
  assert.ok(!g.punch())
  tick(g, 50, 'brake')
  assert.equal(g.contacts.size, 0)
  assert.equal(g.heat, 0)
})
test('a fleeing walker keeps their appearance, bystanders scatter and the block returns to normal', () => {
  let g = west()
  const target = g.punchTarget
  assert.ok(g.punch())
  assert.ok(g.runners.size >= 2)
  assert.equal(g.contacts.size, 1)
  assert.equal(g.fight, null)
  assert.equal(g.heat, 0)
  assert.equal(g.encounters.drivers[0].id, target.id)
  assert.ok(!g.runners.has(target.key))
  g = recover(save(g)).game
  assert.ok(!g.punch())
  tick(g, 70)
  assert.ok(dist(g.encounters.drivers[0], target) > 20)
  tick(g, 455)
  assert.equal(g.encounters.drivers.length, 0)
  assert.equal(g.contacts.size, 0)
  assert.equal(g.runners.size, 0)
})
test('a pedestrian can fight back and disengage without changing crew standing', () => {
  const g = corner()
  const target = g.punchTarget
  const before = [...g.grudges]
  assert.ok(g.punch())
  const f = g.fight
  assert.equal(f.walker.key, target.key)
  assert.equal(f.actors[0].health, 38)
  assert.ok(g.contacts.get(target.key).aided)
  assert.ok(!g.punch())
  tick(g, 25)
  assert.ok(dist(g.p, f.actors[0]) >= 21.9)
  tick(g, 69)
  assert.ok(g.vitals.health < 100)
  tick(g, 420, 'down', 'boost')
  assert.equal(g.fight, null)
  assert.equal(g.heat, 0)
  assert.equal(g.money, 0)
  assert.deepEqual(g.grudges, before)
  assert.equal(g.encounters.drivers[0].id, target.id)
})
test('saved fights resume the same actor, then a knockdown brings police and a single medic', () => {
  const g = corner()
  g.punch()
  tick(g, 22)
  const resumed = recover(save(g)).game
  assert.deepEqual(resumed.fight, g.fight)
  for (const h of [resumed, g]) {
    const { key, id } = h.fight.walker
    tick(h, 95, 'brake')
    assert.equal(h.fight, null)
    assert.equal(h.heat, 1)
    assert.equal(h.contacts.get(key).id, id)
    assert.equal(h.police.length, 1)
    assert.equal(h.responders.filter((c) => c.key === key).length, 1)
    assert.equal(h.money, 0)
    const saved = recover(save(h)).game
    tick(saved, 30, 'brake')
    assert.equal(saved.heat, 1)
    assert.equal(saved.responders.filter((c) => c.key === key).length, 1)
  }
})
test('a patrol or a second incident in eight seconds interrupts a new confrontation', () => {
  const g = corner()
  g.traffic.push({ x: g.p.x + 55, y: g.p.y, a: 0, style: 8 })
  assert.ok(g.punch())
  assert.equal(g.fight, null)
  assert.equal(g.heat, 1)
  const a = west()
  a.punch()
  const b = recover(save(a)).game
  b.visitCity(streetViews[2])
  tick(b, 40)
  assert.ok(b.punchTarget)
  assert.ok(b.punch())
  assert.equal(b.heat, 1)
  assert.equal(b.fight, null)
})
test('a street call, handbrake, interior or organized match cannot trigger an ambient fight', () => {
  const g = new Game()
  assert.ok(!g.punch())
  visitScene(g, 0)
  assert.ok(g.encounters.active)
  assert.ok(!g.punch())
  assert.equal(g.contacts.size, 0)
  const h = corner()
  for (const k of [
    'match',
    'contract',
    'room',
    'clash',
    'rescue',
    'shuttle',
    'dispute',
    'waitingBus',
    'tail',
    'taxi',
    'getaway',
    'boostRun',
  ]) {
    const old = h[k]
    h[k] = {}
    assert.equal(canPunch(h), false, k)
    h[k] = old
  }
  assert.equal(h.contacts.size, 0)
})
test('shift validation rejects orphaned crowd actors, forged crews and impossible cooldowns', () => {
  const g = corner()
  g.punch()
  for (const change of [
    (w) => (w.contacts = []),
    (w) => (w.fight.team = 1),
    (w) => (w.fight.actors = []),
    (w) => (w.fight.walker.scale = 9),
    (w) => (w.encounters.reportUntil = 200),
    (w) => (w.encounters.swingUntil = -1),
  ]) {
    const file = save(g)
    change(file.world)
    assert.throws(() => recover(file), /Incompatible/)
  }
})
