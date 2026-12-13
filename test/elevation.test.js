import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  elevation,
  grade,
  resetHeight,
  suspension,
  terrainHeight,
} from '../src/terrain.js'
import { sights } from '../src/places.js'
import { along, roads, span } from '../src/island.js'
import { terrainView } from '../src/relief.js'

test('survey follows Manhattan from the Battery to the uptown ridge and both rivers', () => {
  // Control samples from the smoothed 3DEP raster, in meters.
  for (const [x, y, m] of [
    [5340, 40050, 2],
    [2007, 2635, 15],
    [0, -16800, 34.5],
    [-2000, -9600, 20],
    [8000, -16800, 19],
    [9000, -16800, 11],
    [-5200, 0, 0],
    [14600, 13800, 0],
  ])
    assert.ok(Math.abs(elevation(x, y) / 9 - m) < 1.5, `${x},${y}`)
  for (const r of roads) {
    const q = along(r, r.len / 2)
    const z = elevation(q.x, q.y)
    assert.ok(Number.isFinite(z) && z >= 0 && z < 400, r.name)
  }
})
test('the mapped climbs affect driving, camera height, walking and the parked car', () => {
  const results = []
  for (const [label, dir] of [
    ['West 61st St · Uphill', 1],
    ['East 92nd St · Downhill', -1],
  ]) {
    const g = new Game()
    g.visitCity(sights.find((s) => s.name === label))
    const { p } = g,
      start = p.ground
    assert.ok(grade(p) * dir > 0.08)
    g.useCar()
    assert.ok(p.onFoot && p.ground === elevation(p.x, p.y))
    g.useCar()
    assert.ok(!p.onFoot && p.ground === start)
    const keys = new Set(['up'])
    for (let i = 1; i <= 270; i++) {
      g.step(1 / 90, keys)
      if (i === 90) results.push(p.speed)
      const camera = terrainView({ x: p.x, y: p.y, w: 1000, h: 700 }, p)
      assert.equal(camera.level, terrainHeight(p) + p.air * 0.2)
      assert.ok(p.air < 1)
    }
    assert.ok((p.ground - start) * dir > 8 * 9)
    assert.equal(g.heat, 0)
  }
  assert.ok(results[1] - results[0] > 25)
})
test('survey joins the park avenues smoothly and clears the bridge ramp feet', () => {
  for (const x of [1200, 4800]) {
    for (let y = -23600; y < -5600; y += 50) {
      for (const d of [-1, 1])
        assert.ok(Math.abs(elevation(x, y) - elevation(x + d, y)) < 0.55)
    }
  }
  for (const t of [0, span.len]) {
    const p = along(span, t)
    assert.equal(terrainHeight(p), 0)
    assert.equal(elevation(p.x, p.y), 0)
  }
})

test('West 57th sends the car over the junction and lands it once with traffic enabled', () => {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === 'West 57th St · Jump'))
  const { p } = g
  const keys = new Set(['up', 'boost'])
  let peak = 0,
    flight = 0,
    landings = 0
  for (let i = 0; i < 350; i++) {
    const above = p.air > 0
    const vx = p.vx
    g.step(1 / 90, keys)
    if (above && !p.air) {
      landings++
      assert.ok(p.landing > 0)
    }
    if (above && p.air) assert.equal(p.vx, vx)
    flight = Math.max(flight, p.airtime)
    peak = Math.max(peak, p.air)
  }
  assert.ok(peak > 27 && flight > 0.9)
  assert.equal(landings, 1)
  assert.equal(p.air, 0)
  assert.equal(g.heat, 0)
})

test('street crests respond to speed and approach direction throughout Manhattan', () => {
  function pass(x, y, a, speed, distance) {
    const vx = speed * Math.sin(a),
      vy = -speed * Math.cos(a)
    const p = { x, y, a, vx, vy, speed }
    resetHeight(p)
    let peak = 0
    for (let i = 0; i < distance; i += speed / 90) {
      p.x += vx / 90
      p.y += vy / 90
      suspension(p, 1 / 90)
      peak = Math.max(peak, p.air)
    }
    assert.equal(p.air, 0)
    return peak
  }
  for (const [x, y, a, length] of [
    [4800, -8650, 0, 1800], // Fifth Avenue
    [-1750, 14339, -Math.PI / 2 - 0.005, 1400], // West 24th
    [4800, 33090, Math.PI / 2 + 0.04, 1300], // Murray Street
  ]) {
    assert.equal(pass(x, y, a, 220, length), 0)
    const normal = pass(x, y, a, 365, length)
    assert.ok(normal > 10)
    assert.ok(pass(x, y, a, 540, length) > normal)
  }
  assert.equal(pass(7805, -17550, Math.PI / 2, 540, 1050), 0)
  assert.equal(pass(-2240, -6287, Math.PI / 2, 540, 700), 0)
})
