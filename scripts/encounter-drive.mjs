import { Game, dist } from '../src/game.js'
import { scenes, visitScene } from '../src/encounters.js'
import assert from 'node:assert/strict'
// Eight-way keyboard steering. Follow the runner along the pavement;
// alternate straight and diagonal strides on the surveyed streets.
for (const [id, site] of scenes.entries()) {
  const g = new Game()
  assert.ok(visitScene(g, id))
  const run = g.encounters.active
  for (let f = 0; f < 90 * 26 && g.encounters.active; f++) {
    const keys = new Set(['brake'])
    const q = g.goal,
      dx = q.x - g.p.x,
      dy = q.y - g.p.y
    const tolerance = Math.abs(Math.sin(site.start.a * 2)) > 0.65 ? 0.42 : 0.13
    if (Math.abs(dx) > Math.abs(dy) * tolerance)
      keys.add(dx > 0 ? 'right' : 'left')
    if (Math.abs(dy) > Math.abs(dx) * tolerance)
      keys.add(dy > 0 ? 'down' : 'up')
    g.step(1 / 90, keys)
  }
  console.log(site.name, g.money, g.clock.toFixed(2), run.stage)
  assert.equal(g.money, site.pay)
  assert.ok(!g.encounters.active && g.encounters.returned === 1)
  assert.ok(dist(g.p, run.owner) <= 31)
}
