import { Game, dist } from '../src/game.js'
import { bouts, beginBout } from '../src/bouts.js'
import { profile, settle } from '../src/dispatch.js'
import assert from 'node:assert/strict'
const f = profile()
for (const [id, job] of bouts.entries()) {
  const g = new Game()
  assert.ok(beginBout(g, f, id))
  for (let n = 0; n < job.seconds * 90 + 1 && !g.contract.result; n++) {
    const keys = new Set()
    const living = g.fight.actors
      .filter((o) => o.health)
      .sort((a, b) => dist(g.p, a) - dist(g.p, b))
    const nearest = living[0]
    if (
      !g.contract.started ||
      (nearest && (!nearest.guard || (nearest.wind > 0 && nearest.wind < 0.24)))
    )
      keys.add('brake')
    if (
      living.length === 2 &&
      living[1].wind > 0 &&
      living[1].wind < 0.14 &&
      g.fight.energy >= 38
    )
      keys.add('boost')
    g.step(1 / 90, keys)
  }
  console.log(job.name, g.contract.result, g.vitals.health, g.contract.hits)
  assert.ok(g.contract.result.success)
  settle(f, g.contract)
}
assert.equal(
  f.cash,
  bouts.reduce((total, j) => total + j.pay, 0),
)
