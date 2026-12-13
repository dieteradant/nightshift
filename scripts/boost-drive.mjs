import { specs } from '../src/models.js'
import assert from 'node:assert/strict'
import { Game, dist, route } from '../src/game.js'
import { startRaid, raids } from '../src/boost.js'

// Exercise all three runs against ordinary traffic with only driving inputs.
// On Water Street follow the turns in the HUD route, looking a car length
// or two past each node. On the avenues keep straight in the starting lane.
for (const [id, job] of raids.entries()) {
  const g = new Game()
  assert.ok(startRaid(g, id))
  g.useCar()
  const path = route(g.p, g.goal).slice(1)
  let parking = false
  for (let frame = 0; frame < 2400 && g.boostRun; frame++) {
    const p = g.p,
      keys = new Set()
    if (id === 2) {
      while (path.length > 1 && dist(p, path[0]) < 120) path.shift()
      const q = path[0]
      const delta = Math.atan2(q.x - p.x, p.y - q.y) - p.a
      if (Math.abs(delta) > 0.02) keys.add(delta > 0 ? 'right' : 'left')
    }
    // Include each model’s brakes and estimate drag over the stop.
    const decel = 490 * specs(p).brake + 0.17 * p.speed
    if (dist(job.drop, p) < p.speed ** 2 / (2 * decel) + (id === 2 ? 35 : 43))
      parking = true
    if (parking) keys.add(p.speed > 12 ? 'down' : 'brake')
    else {
      keys.add('up')
      if (frame < (id === 2 ? 100 : 230)) keys.add('boost')
    }
    g.step(1 / 90, keys)
  }
  assert.ok(
    !g.boostRun && g.money > 0 && g.p.onFoot && g.sales[id] === 1,
    job.name,
  )
  console.log(job.name, 'sold for $' + g.money, 'in', g.clock.toFixed(1), 's')
}
