import { surveyedHeight } from '../src/survey.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, route } from '../src/game.js'
import { W, H, parkTop, parkBottom, diagonalX } from '../src/broadway.js'
import {
  parkRoads,
  parkStops,
  parkEntry,
  bankContact,
  alongRoad,
} from '../src/park.js'
import {
  bridges,
  bridgeLevel,
  terrainHeight,
  suspension,
  resetHeight,
  tavern,
  hardscape,
} from '../src/terrain.js'

test('Midtown connects continuously to Central Park and all park roads stay clear of water', () => {
  for (let y = parkBottom + 145; y < 4 * H; y += 15) {
    const p = { x: diagonalX(y), y, a: -0.086 }
    const target = { ...p }
    constrain(p)
    assert.deepEqual(p, target)
  }
  for (const r of parkRoads)
    for (let s = 0; s < r.length; s += 12) {
      assert.ok(!bankContact(alongRoad(r, s), 11, 25))
    }
  for (const stop of parkStops) {
    const p = { ...stop }
    constrain(p)
    assert.deepEqual(p, stop)
    const path = route(p, new Game().p)
    assert.ok(path.length > 2)
    assert.ok(
      path.some((q) => q.y === parkBottom || q.x === W || q.x === 4 * W),
    )
  }
  assert.ok(bankContact({ x: 3050, y: parkTop + 6800 }, 11, 25))
  assert.ok(hardscape(tavern, 11, 25))
})
test('exploration holds delivery progress and returns to the departure point', () => {
  const g = new Game()
  g.stop = 1
  const original = { ...g.p }
  const goal = g.goal
  g.visitPark()
  assert.equal(g.goal, null)
  assert.equal(g.p.y, parkEntry.y)
  g.step(1 / 90, new Set())
  assert.equal(g.elapsed, 0)
  g.visitPark(1)
  assert.equal(g.p.x, parkStops[1].x)
  g.visitPark()
  assert.equal(g.p.x, original.x)
  assert.equal(g.p.y, original.y)
  assert.deepEqual(g.goal, goal)
  g.heat = 1
  g.visitPark()
  assert.equal(g.p.y, original.y)
})
test('a high speed crest launches and lands the car, a slow pass stays grounded', () => {
  const g = new Game()
  g.visitPark()
  const keys = new Set(['up', 'boost'])
  let max = 0,
    land = false
  for (let i = 0; i < 330; i++) {
    g.step(1 / 90, keys)
    if (g.p.landing > 0) land = true
    max = Math.max(max, g.p.air)
  }
  assert.ok(max > 48 && max < 160)
  assert.ok(land)
  assert.equal(g.p.air, 0)
  const p = { ...parkEntry }
  resetHeight(p)
  for (let i = 0; i < 900; i++) {
    p.y -= 1
    suspension(p, 1 / 90)
    assert.equal(p.air, 0)
    assert.ok(terrainHeight(p) - surveyedHeight(p.x, p.y) < 140)
  }
})
test('eight bridges keep the transverse and upper drive separate in both directions', () => {
  assert.equal(bridges.length, 8)
  for (const b of bridges)
    for (const road of [b.cut, b.drive])
      for (const dir of [-1, 1]) {
        const at = road.points.find((q) => q.x === b.x && q.y === b.y).s
        const p = {}
        let frames = 0
        for (let delta = -190; delta <= 190; delta += 5) {
          Object.assign(p, alongRoad(road, at + delta * dir, 19 * dir))
          bridgeLevel(p)
          if (!p.bridge) continue
          frames++
          assert.equal(p.under, road.cross)
        }
        assert.ok(frames > 20)
      }
})

test('turning into the parapet keeps the car on its original level', () => {
  for (const b of bridges)
    for (const road of [b.cut, b.drive]) {
      const at = road.points.find((q) => q.x === b.x && q.y === b.y).s
      const p = alongRoad(road, at)
      bridgeLevel(p)
      Object.assign(p, alongRoad(road, at + 10, road.cross ? 40 : 50))
      p.a += Math.PI / 2
      assert.ok(hardscape(p, 11, 25))
      assert.ok(constrain(p))
      bridgeLevel(p)
      assert.equal(p.under, road.cross)
      assert.ok(!hardscape(p, 11, 25))
    }
})
