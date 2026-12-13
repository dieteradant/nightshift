import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { startGetaway, getaways } from '../src/pursuit.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { across, alongBlock } from '../src/roadblock.js'
import { atlas } from '../src/models.js'

// Start from the Explore NYC menu's position, steer to the first gap
// and lose the patrols before reaching Central Park.
let g = new Game()
assert.ok(startGetaway(g, 3))
let gate,
  passed = false
for (let n = 0; n < 4500 && g.heat; n++) {
  const p = g.p
  const keys = new Set(p.y < -3000 ? ['brake'] : ['up', 'boost'])
  if (gate) {
    const want = Math.atan2(gate.x - p.x, 140)
    if (Math.abs(want - p.a) > 0.012) keys.add(want > p.a ? 'right' : 'left')
  }
  g.step(1 / 90, keys)
  if (!n) gate = across(g.blockade, g.blockade.opening)
  if (n === 96) {
    g = recover(
      JSON.parse(JSON.stringify(snapshot(g, null, { cash: g.money }))),
    ).game
    assert.ok(g.blockade)
    assert.equal(g.police.filter((c) => c.holding).length, 2)
  }
  if (!passed && alongBlock(gate, g.p) < -90) {
    assert.ok(!g.blockade)
    assert.ok(Math.abs(g.p.x - gate.x) < 10)
    assert.ok(g.police.some((c) => c.style === atlas && c.speed > 0))
    passed = true
  }
}
assert.ok(passed)
assert.equal(g.heat, 0)
assert.equal(g.money, getaways[3].pay)
assert.equal(g.getaway, null)
assert.equal(g.police.length, 0)
console.log(
  'Reloaded, cleared the roadblock and earned $' +
    g.money +
    ' in ' +
    g.clock.toFixed(1) +
    's',
)
