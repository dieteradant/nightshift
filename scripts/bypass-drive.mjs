import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { roads, along } from '../src/island.js'
import { sights } from '../src/places.js'
import { profile } from '../src/dispatch.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { wallContact } from '../src/lots.js'
import { phaseAt } from '../src/signals.js'

const keys = new Set()
for (const [id, d, center] of [
  [487, 1, 411],
  [6189, -1, 1040],
  [961, 1, 400],
  [2479, 1, 430],
]) {
  let g = new Game(),
    r = roads[id],
    q = along(r, center, d * 18)
  const start =
    id === 487
      ? sights.find((q) => q.name === 'Sullivan St · SoHo')
      : { ...q, a: q.a + (d < 0 ? Math.PI : 0), name: r.name }
  g.visitCity(start)
  let c,
    min = Infinity,
    horns = 0,
    waiting = false,
    resumed = false,
    clear = false
  const listen = (e) => {
    if (e === 'trafficHorn') horns++
  }
  g.onEvent = listen
  for (let i = 0; i < 1180; i++) {
    const was = c?.turn?.committed,
      prev = c?.turn
    g.step(1 / 90, keys)
    if (!i) {
      c = g.traffic.find(
        (c) => c.segment === r && c.d === d && (center - c.s) * d > 0,
      )
      assert.ok(c)
    }
    if (prev?.light && !was && prev.committed)
      assert.notEqual(phaseAt(prev.light, g.clock), 'red')
    min = Math.min(min, dist(c, g.p))
    if (c.bypass) assert.ok(!wallContact(c, 11, 25))
    if (
      (!waiting && c.queued?.warned) ||
      (!resumed && c.bypass && (center - c.s) * d < 88)
    ) {
      const index = g.traffic.filter((o) => o.segment).indexOf(c)
      g = recover(JSON.parse(JSON.stringify(snapshot(g, null, profile())))).game
      g.onEvent = listen
      const copy = g.traffic.filter((o) => o.segment)[index]
      assert.ok(dist(copy, c) < 0.01)
      assert.equal(copy.a, c.a)
      assert.deepEqual(copy.bypass, c.bypass)
      if (c.bypass) resumed = true
      else waiting = true
      c = copy
    }
    if (!c.bypass && (c.s - center) * d > 136) {
      clear = true
      break
    }
  }
  console.log(r.name, {
    min,
    horns,
    waiting,
    resumed,
    clear,
    time: g.clock.toFixed(2),
  })
  assert.ok(waiting && resumed && clear && min > 27 && min < 30)
  assert.equal(horns, 1)
  assert.equal(g.p.damage, 0)
}
