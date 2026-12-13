import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { broadwayRed, verticalRed, H, W } from '../src/broadway.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { streetViews } from '../src/places.js'

const dt = 1 / 90
const views = streetViews.filter((o) => o.name.startsWith('Broadway ·'))
let g = new Game()
let merged = 0,
  restarts = 0,
  stops = 0,
  red = 0,
  contacts = 0,
  entries = 0,
  peakError = 0,
  minGap = Infinity
const previous = new Map()
const exits = new Set()
for (let n = 0; n < 95 * 90; n++) {
  if (n === 0 || n === 45 * 90) g.visitCity(views[n === 0 ? 0 : 1])
  g.clock += dt
  g.trafficStep(dt)
  // Restore a populated shift while the first car is on the bend.
  if (n === 285 || n === 4500)
    g = recover(JSON.parse(JSON.stringify(snapshot(g, null, profile())))).game
  const fleet = g.traffic.filter((c) => c.vertical != null || c.diagonal)
  for (const c of fleet) {
    if (!c.diagonal) continue
    const old = previous.get(c.spawnId)
    const onStreet = c.vertical === false
    if (old && old.s <= c.progress) {
      const travel = dist(c, old)
      if (c.speed > 0)
        peakError = Math.max(peakError, Math.abs(travel - c.speed * dt))
      assert.ok(Math.cos(c.a - old.a) > 0.9997)
      if (!old.street) {
        if (old.s <= c.run - 135 && c.progress > c.run - 135) {
          entries++
          if (broadwayRed(g.clock, c.end / H)) red++
        }
        if (onStreet) {
          exits.add(c.end / H)
          merged++
          assert.ok(
            c.lane === g.lanes.get([false, c.end / H, -c.dir, 54].join('/')),
          )
        }
      } else {
        const cross = Math.round(old.x / W)
        const line = W * cross - c.d * 168
        if (
          (old.x - line) * c.d <= 0 &&
          (c.x - line) * c.d > 0 &&
          !verticalRed(g.clock, cross, c.axis / H)
        )
          red++
        if (!c.speed && old.speed && Math.abs(c.x - line) < 0.01) stops++
        if (c.speed && !old.speed && Math.abs(old.x - line) < 0.01) restarts++
      }
    }
    previous.set(c.spawnId, {
      s: c.progress,
      street: onStreet,
      x: c.x,
      y: c.y,
      a: c.a,
      speed: c.speed,
    })
    // Check the whole route against the same paired bumper discs as play.
    for (const o of fleet) {
      if (c === o || Math.abs(c.x - o.x) > 60 || Math.abs(c.y - o.y) > 60)
        continue
      let gap = Infinity
      for (const u of [-11, 11])
        for (const v of [-11, 11])
          gap = Math.min(
            gap,
            Math.hypot(
              c.x - o.x + u * Math.sin(c.a) - v * Math.sin(o.a),
              c.y - o.y - u * Math.cos(c.a) + v * Math.cos(o.a),
            ),
          )
      minGap = Math.min(minGap, gap)
      if (gap < 21 && contacts++ === 0)
        console.log(
          'First contact',
          n,
          c.spawnId,
          o.spawnId,
          c.x,
          c.y,
          o.x,
          o.y,
        )
    }
  }
}
console.log({
  entries,
  merged,
  stops,
  restarts,
  red,
  contacts,
  minGap,
  peakError,
})
assert.equal(red, 0)
assert.equal(contacts, 0)
assert.equal(exits.size, 2)
assert.ok(entries >= 20 && merged >= 20 && stops >= 10 && restarts >= 10)
assert.ok(peakError < 0.005)
