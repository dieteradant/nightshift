import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { lines, visitStop, previousStop } from '../src/shuttle.js'
import { phaseAt } from '../src/signals.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const keys = new Set()
for (const [line, route] of lines.entries()) {
  let g = new Game()
  assert.ok(visitStop(g, line))
  let c = g.traffic.find((c) => c.localBus)
  const stops = new Set()
  let red = 0,
    turns = 0,
    saved = false
  for (let n = 0; n < 15000 && stops.size < 4; n++) {
    const t = c.turn,
      was = t?.committed,
      old = c.localBus.next,
      at = { x: c.x, y: c.y }
    g.step(1 / 90, keys)
    if (t?.light && !was && t.committed)
      assert.notEqual(phaseAt(t.light, g.clock), 'red')
    if (
      t?.light &&
      !c.speed &&
      !c.localBus.hold &&
      phaseAt(t.light, g.clock) === 'red'
    )
      red++
    assert.ok(dist(at, c) < 1.2)
    if (t && t !== c.turn && t.indicator) turns++
    if (c.localBus.next !== old) {
      const q = previousStop(c.localBus)
      assert.ok(dist(q, c) < 0.1 && !c.speed && c.localBus.hold > 0)
      stops.add(q)
    }
    if (!saved && c.turn?.distance > 12) {
      const state = snapshot(g, null, profile())
      g = recover(JSON.parse(JSON.stringify(state))).game
      const buses = g.traffic.filter((o) => o.localBus?.line === line)
      assert.equal(buses.length, 1)
      assert.equal(buses[0].turn.distance, c.turn.distance)
      assert.deepEqual(buses[0].localBus, c.localBus)
      c = buses[0]
      saved = true
    }
  }
  console.log(route.code, {
    stops: [...stops].map((q) => q.name),
    red,
    turns,
    saved,
    time: Math.round(g.clock),
    segment: c.segment.id,
    s: c.s,
  })
  assert.equal(stops.size, 4)
  assert.ok(red && turns >= 3 && saved)
}
