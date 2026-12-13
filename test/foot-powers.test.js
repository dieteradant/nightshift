import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { footPowers, useFootPower, footActive } from '../src/foot-powers.js'
import {
  collect,
  hurt,
  nearestSite,
  available,
  allSites,
  footItems,
} from '../src/recovery.js'
import { loadPower } from '../src/powers.js'
import { startGetaway } from '../src/pursuit.js'
import { seesPlayer, witness } from '../src/search.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
function run(g, n, ...buttons) {
  const keys = new Set(buttons)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
function equipped(type) {
  const g = new Game()
  g.relocate(nearestSite(g, type), true)
  collect(g)
  assert.deepEqual(g.footPower, { type, until: 0 })
  return g
}
test('all 69 foot markers have space to walk up and require a pedestrian', () => {
  const g = new Game()
  assert.equal(new Set(footItems.map((s) => s.key)).size, 69)
  for (const type of Object.keys(footPowers)) {
    assert.equal(footItems.filter((s) => s.supply === type).length, 23)
  }
  for (const s of footItems) {
    const q = { ...s }
    assert.ok(constrain(q, 6, 6) && dist(q, s) < 0.01, s.key)
    assert.ok(
      allSites.every((o) => o === s || dist(s, o) > 72),
      s.key,
    )
    g.relocate(s, false)
    g.footPower = null
    g.vitals.track = s.key
    assert.equal(g.goal, s)
    collect(g)
    assert.equal(g.footPower, null)
    g.p.onFoot = true
    collect(g)
    assert.equal(g.footPower.type, s.supply)
    assert.equal(g.vitals.track, null)
    assert.ok(!available(g, s))
  }
})
test('running north from the starting car finds Quickstep and boosts normal and diagonal movement', () => {
  const g = new Game()
  g.vitals.track = nearestSite(g, 'dash').key
  g.useCar()
  run(g, 318, 'up', 'boost')
  assert.equal(g.footPower.type, 'dash')
  assert.ok(Math.abs(g.p.speed - 86) < 0.001)
  assert.ok(useFootPower(g))
  assert.ok(!useFootPower(g))
  run(g, 5, 'down')
  assert.ok(Math.abs(g.p.speed - 44 * 1.65) < 0.001)
  run(g, 5, 'down', 'left', 'boost')
  assert.ok(Math.abs(g.p.speed - 86 * 1.65) < 0.001)
  g.clock = g.footPower.until - 0.005
  run(g, 1, 'down', 'boost')
  assert.ok(Math.abs(g.p.speed - 86) < 0.001)
  assert.equal(g.footPower, null)
})
test('a stored car upgrade survives a foot pickup, a deliberate swap and returning to a car', () => {
  const g = equipped('bubble')
  loadPower(g, 'jump')
  const site = nearestSite(g, 'cloak')
  g.relocate(site, true)
  collect(g)
  assert.equal(g.footPower.type, 'bubble')
  g.vitals.track = site.key
  collect(g)
  assert.deepEqual(g.footPower, { type: 'cloak', until: 0 })
  assert.ok(useFootPower(g))
  const other = nearestSite(g, 'dash')
  g.relocate(other, true)
  g.vitals.track = other.key
  collect(g)
  assert.ok(available(g, other))
  assert.ok(footActive(g, 'cloak'))
  g.relocate(other, false)
  assert.ok(!footActive(g, 'cloak'))
  assert.deepEqual(g.power, { type: 'jump', left: 3 })
  g.clock += 6.1
  run(g, 1)
  assert.equal(g.footPower, null)
  g.clock = 89.999
  assert.ok(!available(g, site))
  g.clock = 90
  assert.ok(available(g, site))
})
test('Force field protects health and armor through traffic impacts, but ends on time and never protects drivers', () => {
  const g = equipped('bubble')
  g.vitals.armor = 12
  assert.ok(useFootPower(g))
  function hit() {
    g.invincible = 0
    g.p.speed = 86
    const c = { x: g.p.x - 16.5, y: g.p.y + 20, a: 0, speed: 100 }
    g.traffic = [c]
    g.trafficStep(1 / 90)
    assert.equal(c.speed, 0)
  }
  hit()
  assert.equal(g.vitals.armor, 12)
  assert.equal(g.vitals.health, 100)
  g.p.onFoot = false
  hurt(g, 10)
  assert.equal(g.vitals.armor, 2)
  g.p.onFoot = true
  g.clock = 12
  hit()
  assert.equal(g.vitals.armor, 0)
  assert.equal(g.vitals.health, 77)
})
test('Ghost breaks pursuit on foot without erasing heat or granting protection in a car', () => {
  let g = new Game()
  assert.ok(startGetaway(g, 0))
  run(g, 205)
  const unit = g.police[0]
  assert.ok(unit.officer && g.tracked)
  const beat = { x: g.p.x + 30, y: g.p.y, a: 0, style: 8 }
  assert.equal(witness({ ...g, traffic: [beat] }), beat)
  g.footPower = { type: 'cloak', until: 0 }
  assert.ok(useFootPower(g))
  assert.ok(!seesPlayer(g, unit))
  assert.equal(witness({ ...g, traffic: [beat] }), undefined)
  const was = g.cooldown
  run(g, 40, 'down', 'boost')
  assert.equal(g.tracked, false)
  assert.ok(g.cooldown < was)
  assert.equal(g.heat, 1)
  g = recover(save(g)).game
  assert.ok(footActive(g, 'cloak'))
  assert.ok(!seesPlayer(g, { ...g.p }))
  g.p.onFoot = false
  assert.ok(seesPlayer(g, { ...g.p }))
  g.p.onFoot = true
  g.clock = g.footPower.until
  assert.ok(seesPlayer(g, { ...g.p }))
})
test('Ghost also works under a moving searchlight', () => {
  const g = new Game()
  startGetaway(g, 2)
  run(g, 120)
  assert.ok(g.airUnit.locked)
  g.useCar()
  assert.ok(g.p.onFoot)
  g.footPower = { type: 'cloak', until: 0 }
  assert.ok(useFootPower(g))
  run(g, 10)
  assert.ok(!g.airUnit.locked && !g.tracked)
  assert.equal(g.heat, 5)
})
test('active and stored items survive saves, old saves load and illegal expiry times fail', () => {
  for (const [type, def] of Object.entries(footPowers)) {
    const g = equipped(type)
    loadPower(g, 'guard')
    g.clock = 7
    const packed = recover(save(g)).game
    assert.equal(packed.footPower.type, type)
    assert.ok(useFootPower(packed))
    const file = save(packed)
    const loaded = recover(file).game
    assert.equal(loaded.footPower.until, 7 + def.duration)
    assert.equal(loaded.power.type, 'guard')
    for (const forged of [
      { type: 'guard' },
      { type: 'constructor' },
      { until: 7 },
      { until: 7.1 + def.duration },
    ]) {
      const bad = structuredClone(file)
      Object.assign(bad.world.footPower, forged)
      assert.throws(() => recover(bad), /Incompatible/)
    }
    delete file.world.footPower
    assert.equal(recover(file).game.footPower, null)
  }
})
test('arrest and losing a life both remove the stored item', () => {
  const g = new Game()
  startGetaway(g, 0)
  g.footPower = { type: 'dash', until: 0 }
  run(g, 510)
  assert.ok(g.booking)
  assert.equal(g.footPower, null)
  const h = equipped('bubble')
  hurt(h, 100)
  run(h, 1)
  assert.equal(h.vitals.lives, 2)
  assert.equal(h.footPower, null)
})
