import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { obstructed } from '../src/lots.js'
import { seesPlayer, searching, sprayPrice, sprayTime } from '../src/search.js'
import { service, serviceOptions, bays } from '../src/service.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { startGetaway, getaways } from '../src/pursuit.js'
const dt = 1 / 90
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const copy = (g) => recover(save(g)).game
const unit = (x, y, a = 0) => ({ x, y, a, speed: 0, style: 8 })
function advance(g, n) {
  for (let i = 0; i < n; i++) {
    g.clock += dt
    g.pursuit(dt)
  }
}
function hidden() {
  const g = new Game()
  g.relocate({ x: 2400, y: 3850, a: 0 }, false)
  g.money = 600
  g.alertPolice()
  g.alertPolice()
  g.police.push(unit(2400, 4050), unit(2400, 4350))
  Object.assign(g.p, { x: bays[0].x, y: bays[0].y })
  advance(g, 51)
  assert.ok(searching(g))
  return g
}
test('both grid and surveyed corners block sight despite short range', () => {
  for (const [x, y] of [
    [1220, 2320],
    [6100, 37100],
  ]) {
    const g = new Game(),
      c = unit(x, y)
    Object.assign(g.p, { x: x + 143, y: y - 142 })
    assert.ok(dist(g.p, c) < 235)
    assert.ok(obstructed(c, g.p))
    assert.ok(obstructed(g.p, c))
    assert.ok(!seesPlayer(g, c))
    g.p.x = x
    assert.ok(seesPlayer(g, c))
    g.support = { mark: c }
    assert.ok(!seesPlayer(g, c))
  }
})
test('unseen player movements do not steer cruisers or the helicopter', () => {
  const g = hidden()
  g.alertPolice()
  g.alertPolice()
  const h = copy(g)
  g.p.y = 4600
  h.p.y = 5800
  advance(g, 128)
  advance(h, 128)
  assert.deepEqual(g.police, h.police)
  assert.deepEqual(g.airUnit, h.airUnit)
  assert.equal(g.search.y, bays[0].y)
  assert.equal(h.search.y, g.search.y)
  assert.ok(!g.airUnit.locked)
})
test('searching patrols fan out and reacquire a player on a nearby street', () => {
  const g = hidden()
  advance(g, 250)
  assert.ok(g.search.sweep > 0)
  const h = copy(g)
  advance(g, 24)
  advance(h, 24)
  assert.deepEqual(h.police, g.police)
  const c = g.police[0]
  Object.assign(g.p, { x: c.x, y: c.y + 89 })
  advance(g, 1)
  assert.ok(g.tracked)
  assert.equal(g.search.y, g.p.y)
  assert.equal(g.search.sweep, undefined)
  const now = g.cooldown
  advance(g, 1)
  assert.equal(g.cooldown, now)
})
test('oncoming cruiser and player cannot move through one another', () => {
  const g = new Game()
  g.relocate({ x: 2400, y: 2600, a: 0 }, false)
  const c = unit(2400, 2552, Math.PI)
  g.police.push(c)
  g.alertPolice()
  g.p.speed = 180
  g.p.vy = -180
  g.move(dt, new Set(['up']))
  assert.equal(g.p.y, 2600)
  assert.equal(g.p.speed, 0)
  advance(g, 8)
  assert.ok(dist(c, g.p) >= 47)
})
test('only stopped, unseen, working civilian cars can buy a different color', () => {
  const g = hidden(),
    p = g.p
  p.finish = 3
  for (const n of [0, 3, -1, 2.4, 50, null]) assert.ok(!service(g, 'escape', n))
  for (const fields of [
    { style: 8 },
    { style: 10 },
    { style: 14 },
    { style: 15 },
    { damage: 100 },
    { speed: 22 },
    { air: 12 },
    { deck: true },
    { onFoot: true },
    { y: 3900 },
  ]) {
    const prev = { ...p }
    Object.assign(p, fields)
    assert.ok(!service(g, 'escape', 1))
    Object.assign(p, prev)
  }
  g.money = sprayPrice - 1
  assert.ok(!service(g, 'escape', 1))
  g.money = 600
  assert.ok(!service(g, 'paint', 1))
  assert.ok(!service(g, 'repair'))
  g.police[0] = unit(p.x, p.y + 105)
  assert.match(serviceOptions(g).escape.warning, /see you/)
  assert.ok(!service(g, 'escape', 1))
  assert.equal(g.money, 600)
  assert.equal(p.finish, 3)
})
test('respray retains damage, saves the countdown, clears all heat and pays the getaway once', () => {
  const g = new Game()
  assert.ok(startGetaway(g, 1))
  g.money = 600
  g.p.damage = 21
  Object.assign(g.p, { x: bays[0].x, y: bays[0].y })
  advance(g, 50)
  assert.ok(service(g, 'escape', 4))
  assert.ok(!service(g, 'escape', 5))
  assert.equal(g.p.damage, 21)
  assert.equal(g.money, 600 - sprayPrice)
  advance(g, 90)
  const h = copy(g)
  assert.equal(h.p.finish, 4)
  assert.equal(h.search.until, g.search.until)
  advance(h, 178)
  assert.equal(h.heat, 3)
  advance(h, 4)
  assert.equal(h.heat, 0)
  assert.equal(h.search, null)
  assert.equal(h.police.length, 0)
  assert.equal(h.getaway, null)
  assert.equal(h.money, 600 - sprayPrice + getaways[1].pay)
  const done = copy(h)
  advance(done, 120)
  assert.equal(done.money, h.money)
})
test('a fresh sighting, another incident or leaving the car cancels a respray escape', () => {
  for (const cause of ['sight', 'alert', 'walk']) {
    const g = hidden()
    assert.ok(service(g, 'escape', 5))
    if (cause === 'alert') g.alertPolice()
    if (cause === 'walk') g.useCar()
    if (cause === 'sight') g.police[0] = unit(g.p.x, g.p.y + 116)
    advance(g, 1)
    assert.ok(!g.search.until)
    assert.equal(g.money, 600 - sprayPrice)
    if (cause !== 'walk') assert.equal(g.p.finish, 5)
    else assert.equal(g.parked.at(-1).finish, 5)
    assert.ok(g.heat >= 2)
  }
})
test('invalid search saves are rejected while older pursuits still resume', () => {
  const g = hidden()
  assert.ok(service(g, 'escape', 3))
  for (const fields of [
    { at: 1000 },
    { until: g.clock + sprayTime + 1 },
    { x: 1e10 },
    { deck: '0' },
    { sweep: -1 },
  ]) {
    const s = save(g)
    Object.assign(s.world.search, fields)
    assert.throws(() => recover(s))
  }
  const s = save(g)
  delete s.world.search
  const restored = recover(s).game
  advance(restored, 1)
  assert.equal(restored.search.x, restored.p.x)
})
