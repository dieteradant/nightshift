import { Game } from '../src/game.js'
import { boardBus, lines } from '../src/shuttle.js'
import { phaseAt } from '../src/signals.js'
import assert from 'node:assert/strict'
const keys = new Set()
for (const [i, line] of lines.entries()) {
  const g = new Game()
  assert.ok(boardBus(g, i, true))
  const c = g.shuttle.car
  let count = 0,
    red = 0,
    turns = 0,
    n = 0
  for (; n < 90 * 160 && count < 4; n++) {
    const before = c.turn,
      was = c.turn?.committed,
      old = g.shuttle.next,
      x = c.x,
      y = c.y
    g.step(1 / 90, keys)
    assert.ok(Math.hypot(x - c.x, y - c.y) < 1.2)
    if (before && !was && before.committed && before.light)
      assert.notEqual(phaseAt(before.light, g.clock), 'red')
    if (
      c.turn?.light &&
      !c.speed &&
      !c.turn.committed &&
      phaseAt(c.turn.light, g.clock) === 'red' &&
      !g.shuttle.hold
    )
      red++
    if (before && before !== c.turn && before.indicator) turns++
    if (old !== g.shuttle.next) {
      assert.equal(g.p.speed, 0)
      count++
    }
  }
  console.log(line.name, {
    count,
    red,
    turns,
    time: Math.round(n / 90),
    road: c.segment.name,
  })
  assert.equal(count, 4)
  assert.ok(turns >= 3 && red > 0)
}
