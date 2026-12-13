import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain } from '../src/game.js'
import {
  parkRoads,
  parkPaths,
  parkStops,
  lakes,
  alongRoad,
  bankContact,
  parkEntry,
} from '../src/park.js'
import { buildings, nearbyProps, propContact } from '../src/park-objects.js'
import { elevation, grade, hardscape, resetHeight } from '../src/terrain.js'

test('the car cannot cross any shoreline at full nitro speed, even at an angle', () => {
  for (const lake of lakes) {
    let approaches = 0
    for (const [i, p] of lake.entries()) {
      const b = lake[(i + 1) % lake.length],
        dx = b.x - p.x,
        dy = b.y - p.y,
        length = Math.hypot(dx, dy)
      for (const sign of [-1, 1])
        for (let s = 5; s < length; s += 37) {
          const nx = (sign * dy) / length,
            ny = (-sign * dx) / length,
            x = p.x + (dx * s) / length,
            y = p.y + (dy * s) / length
          for (const rot of [0, 0.5, 1.57]) {
            const car = {
              x: x + nx * 45,
              y: y + ny * 45,
              a: Math.atan2(-nx, ny) + rot,
            }
            if (bankContact(car, 11, 25) || hardscape(car, 11, 25)) continue
            approaches++
            // 540 world units/s at 90 simulation steps/s. Keep pressing
            // into the bank to check corners as well as a single contact.
            for (let j = 0; j < 20; j++) {
              const start = { ...car }
              car.x -= nx * 6
              car.y -= ny * 6
              if (!constrain(car)) Object.assign(car, start)
              assert.ok(!bankContact(car, 11, 25))
            }
          }
        }
    }
    assert.ok(approaches > 50)
  }
})
test('real park props have collision volumes while both lanes of every drive remain clear', () => {
  const found = new Set()
  nearbyProps(3000, -15000, 4000, 11000, (p) => {
    if (found.has(p.kind)) return
    assert.ok(propContact({ x: p.x, y: p.y - 20, a: 0 }, 11, 25))
    found.add(p.kind)
  })
  assert.deepEqual(found, new Set(['lamp', 'tree', 'rock']))
  for (const b of buildings) assert.ok(hardscape(b, 11, 25))
  for (const road of parkRoads)
    for (let s = 95; s < road.length - 95; s += 7)
      for (const d of [0, 20, -20]) {
        const p = alongRoad(road, s, d)
        assert.ok(!hardscape(p, 11, 25) && !bankContact(p, 11, 25))
      }
})
test('grade affects acceleration in both directions and the reservoir stays level', () => {
  const car = new Game()
  const speeds = []
  for (const dir of [1, -1]) {
    const p = car.p
    Object.assign(p, parkEntry, {
      y: parkEntry.y - 300,
      a: dir === 1 ? 0 : Math.PI,
      vx: 0,
      vy: -dir * 180,
      speed: 180,
    })
    resetHeight(p)
    assert.ok(grade(p) * dir > 0.2)
    car.move(1 / 90, new Set(['up']))
    speeds.push(p.speed)
  }
  assert.ok(speeds[1] > speeds[0])
  const level = elevation(2150, -17000)
  assert.ok(Math.abs(level / 9 - 36.75) < 0.1)
  for (let x = 2150; x < 4100; x += 50)
    assert.equal(elevation(x, -17000), level)
})

test('rock outcrops stay on dry land and clear of footpaths and jump landings', () => {
  const paths = [...parkPaths]
  for (const p of [parkStops[0], parkStops[3]]) {
    paths.push([
      p,
      { x: p.x + 1650 * Math.sin(p.a), y: p.y - 1650 * Math.cos(p.a) },
    ])
  }
  let count = 0
  nearbyProps(3000, -15000, 4000, 10000, (p) => {
    if (p.kind !== 'rock') return
    count++
    assert.ok(!bankContact(p, p.r, p.r))
    for (const path of paths)
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i],
          dx = b.x - a.x,
          dy = b.y - a.y
        const t = Math.max(
          0,
          Math.min(
            1,
            ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy),
          ),
        )
        const clearance =
          Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - p.r
        assert.ok(clearance >= (parkPaths.includes(path) ? 10 : 25))
      }
  })
  assert.ok(count > 0)
})
