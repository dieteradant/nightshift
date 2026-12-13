import { Game } from '../src/game.js'
import { jumps, approach } from '../src/jumps.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import assert from 'node:assert/strict'
const gas = new Set(['up']),
  nitro = new Set(['up', 'boost'])
const resume = (g) =>
  recover(
    JSON.parse(
      JSON.stringify(snapshot(g, null, profile({ ...g, cash: g.money }))),
    ),
  ).game
for (const [id, s] of jumps.entries()) {
  let g = new Game()
  g.visitCity(s.start)
  assert.equal(approach(g).id, id)
  const seen = new Set()
  for (let n = 0; n < 455 && !g.jumpResult; n++) {
    g.step(1 / 90, s.precise && n < 90 ? gas : nitro)
    const phase = g.jump?.phase
    if (phase && !seen.has(phase)) {
      seen.add(phase)
      g = resume(g)
      assert.equal(g.jump.phase, phase)
    }
  }
  console.log(s.street, g.jumpResult?.caption, g.p.damage, g.heat)
  assert.deepEqual([...seen], ['climb', 'flight', 'rollout'])
  assert.equal(g.jumpResult.rank, 3)
  assert.equal(g.p.damage, 0)
  assert.equal(g.heat, 0)
  assert.equal(g.money, s.pay)
  const restored = resume(g)
  assert.deepEqual(restored.jumps, g.jumps)
  assert.equal(restored.money, s.pay)
  assert.equal(restored.trust[s.team], 1)
}
