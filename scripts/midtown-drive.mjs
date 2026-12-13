import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { streetViews } from '../src/places.js'
import { verticalRed } from '../src/broadway.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const dt = 1 / 90
const seventh = streetViews.find((s) => s.name === 'Seventh Ave · W 48th St')
const locations = [
  seventh,
  { name: 'Sixth Ave', x: 3705, y: 3590, a: 0, kind: 'corner' },
  { name: 'Central Park West', x: 1095, y: -13910, a: 0, kind: 'corner' },
  { name: 'Eighth Ave', x: 1305, y: 1490, a: 0, kind: 'corner' },
]
// Use the game's bumper discs. Count actual turn entries and sample
// the whole arc, including the frame that changes the lane membership.
function gap(c, o) {
  let d = Infinity
  for (const a of [-11, 11])
    for (const b of [-11, 11]) {
      d = Math.min(
        d,
        Math.hypot(
          c.x - o.x + a * Math.sin(c.a) - b * Math.sin(o.a),
          c.y - o.y - a * Math.cos(c.a) + b * Math.cos(o.a),
        ),
      )
    }
  return d
}
for (const spot of locations) {
  let g = new Game()
  g.visitCity(spot)
  assert.ok(g.p.onFoot && dist(g.p, spot) < 1)
  let left = 0,
    right = 0,
    done = 0,
    red = 0,
    nearest = Infinity,
    simultaneous = false,
    restored = false
  const active = new Map()
  for (let n = 0; n < 3420; n++) {
    g.clock += dt
    g.trafficStep(dt)
    const grid = g.traffic.filter((c) => c.vertical != null)
    for (const c of grid) {
      const prev = active.get(c.spawnId)
      const b = c.corner
      if (!prev && !b) continue
      if (prev) {
        assert.ok(
          Math.abs(dist(prev, c) - dt * c.speed) < 0.001,
          'distance along curve',
        )
        assert.ok(Math.cos(c.a - prev.a) > 0.9997, 'continuous steering')
      } else {
        const { node, route } = b
        if (verticalRed(g.clock, node.x / 1200, node.y / 700) === c.vertical)
          red++
        if (route.turn > 0) right++
        else left++
        assert.equal(c.indicator, route.turn)
      }
      if (!b) {
        assert.notEqual(c.vertical, prev.vertical)
        assert.equal(c.indicator, 0)
        assert.ok(c.lane.includes(c))
        active.delete(c.spawnId)
        done++
      } else {
        active.set(c.spawnId, { x: c.x, y: c.y, a: c.a, vertical: c.vertical })
        if (
          b.node.x === 2400 &&
          b.node.y === 2100 &&
          grid.some(
            (o) => o.corner?.node === b.node && o.indicator === -c.indicator,
          )
        )
          simultaneous = true
      }
      for (const o of grid) {
        if (c === o || Math.abs(c.x - o.x) > 58 || Math.abs(c.y - o.y) > 58)
          continue
        const d = gap(c, o)
        nearest = Math.min(nearest, d)
        assert.ok(
          d >= 21,
          spot.name +
            ' frame ' +
            n +
            ' cars ' +
            c.spawnId +
            '/' +
            o.spawnId +
            ' bumper gap ' +
            d,
        )
      }
    }
    if (!restored && n > 420 && active.size) {
      g = recover(JSON.parse(JSON.stringify(snapshot(g, null, profile())))).game
      restored = true
    }
  }
  console.log(spot.name, { left, right, done, red, nearest, restored })
  assert.ok(restored && done > 10 && left && right)
  assert.equal(red, 0)
  if (spot === seventh) assert.ok(simultaneous)
}
