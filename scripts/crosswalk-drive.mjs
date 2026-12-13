import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { sights } from '../src/places.js'
import {
  stepCrosswalks,
  crossingPeople,
  crossingBusy,
} from '../src/crosswalks.js'
import { roads, along, onLand } from '../src/island.js'
import { wallContact } from '../src/lots.js'
import { phaseAt, signalAt } from '../src/signals.js'
import { stream } from '../src/avenues.js'
// Scan the sectors containing painted stop lines. Sample the latest
// permitted departure, when the time available on red is shortest.
const grid = new Map(),
  all = new Map()
for (const r of roads)
  for (const d of [1, -1]) {
    const light = signalAt(r, d)
    if (!light) continue
    const q = along(r, light.curb - 12 * d)
    const x = Math.round(q.x / 2800) * 2800,
      y = Math.round(q.y / 2800) * 2800
    grid.set(x + '/' + y, { x, y, onFoot: true })
  }
for (const p of grid.values()) {
  const g = { p, clock: 1, crosswalks: new Map() }
  stepCrosswalks(g, null, [], [])
  for (const [key, group] of g.crosswalks) all.set(key, group)
}
let checks = 0,
  walls = 0,
  wet = 0
for (const group of all.values()) {
  const { path } = group
  const { r, light, center } = path
  const view = { ...center, w: 200, h: 200 }
  const start = 2 * light.cycle - light.offset + 8.3
  group.start = start
  const map = new Map([[path.key, group]])
  for (let j = 0; j <= 10; j++) {
    const time = start + (path.duration * j) / 10
    assert.equal(phaseAt(light, time), 'red')
    crossingPeople(map, view, time, (x, y, a) => {
      const q = { x, y, a }
      if (wallContact(q, 3, 3)) walls++
      if (!onLand(q)) wet++
      const alongStripe = (x - center.x) * r.dx + (y - center.y) * r.dy
      assert.ok(Math.abs(alongStripe) < 10)
      checks++
    })
  }
}
console.log(
  all.size,
  'crossings',
  grid.size,
  'sectors',
  checks,
  'poses',
  walls,
  'walls',
  wet,
  'in water',
)
assert.ok(all.size > 7000 && walls === 0 && wet === 0)

// Run local traffic and record yield and restart decisions on live turns.
for (const name of ['Financial District', 'SoHo', 'Lower East Side']) {
  const g = new Game()
  g.visitCity(sights.find((q) => q.name === name))
  stream(g)
  const cars = g.traffic.filter((c) => c.segment)
  const held = new Set(),
    passed = new Set(),
    walks = new Set(),
    conflicts = new Set()
  const view = { ...g.p, w: 1750, h: 1750 }
  const dt = 1 / 45
  for (let n = 0; n < 45 * 48; n++) {
    g.clock += dt
    g.trafficStep(dt)
    for (const c of cars) {
      const t = c.turn
      if (
        !t?.light ||
        t.committed ||
        c.speed ||
        phaseAt(t.light, g.clock) !== 'green'
      )
        continue
      if (
        Math.abs(c.s - t.light.bar + 26 * c.d) < 0.2 &&
        crossingBusy(g.crosswalks, t, g.clock)
      )
        held.add(t)
    }
    for (const t of held) if (t.committed) passed.add(t)
    if (n % 3) continue
    crossingPeople(g.crosswalks, view, g.clock, (x, y, a, s, id) => {
      const key = (id - 1200000) >> 2
      const { path, start } = g.crosswalks.get(key)
      if (start == null) return
      assert.equal(phaseAt(path.light, g.clock), 'red')
      walks.add(key + '-' + start)
      for (const c of cars) {
        const dx = c.x - x,
          dy = c.y - y
        if (Math.abs(dx) > 30 || Math.abs(dy) > 30 || c.deck) continue
        const sn = Math.sin(c.a),
          cs = Math.cos(c.a)
        if (
          Math.abs(dx * sn - dy * cs) > 23 ||
          Math.abs(dx * cs + dy * sn) > 11
        )
          continue
        const k = key + '-' + c.segment.id
        if (!conflicts.has(k) && conflicts.size < 5)
          console.log(
            'overlap',
            key,
            path.r.name,
            g.clock.toFixed(2),
            c.segment.name,
            c.segment.id,
            c.turn?.next.id,
            c.speed,
            c.turn?.committed,
          )
        conflicts.add(k)
      }
    })
  }
  console.log(name, {
    cars: cars.length,
    waves: walks.size,
    held: held.size,
    resumed: passed.size,
    overlaps: conflicts.size,
  })
  assert.ok(walks.size > 20 && held.size > 4 && passed.size > held.size * 0.55)
  if (conflicts.size) process.exitCode = 1
}
