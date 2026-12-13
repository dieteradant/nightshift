import { Duel, courses } from '../src/duo.js'
import { dist } from '../src/game.js'
import assert from 'node:assert/strict'
for (const d of courses)
  for (const index of [0, 1]) {
    const m = new Duel(d),
      g = m.drivers[index],
      p = g.p,
      run = g.contract
    let last
    for (let frame = 0; frame < 4800 && !m.result; frame++) {
      const keys = new Set()
      const q = d.steps[run.step],
        gap = dist(p, q)
      const next = d.steps[run.step + 1]
      if (process.env.DEBUG && last !== q)
        console.log(
          q.label,
          ~~p.x,
          ~~p.y,
          Math.round(p.speed),
          g.clock.toFixed(1),
        )
      last = q
      const a = Math.atan2(q.x - p.x, p.y - q.y)
      const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
      if (Math.abs(delta) > 0.032) keys.add(delta > 0 ? 'right' : 'left')
      const corner =
        next &&
        Math.abs(Math.cos(Math.atan2(next.x - q.x, q.y - next.y) - a)) < 0.88
      const max =
        Math.abs(delta) > 0.42
          ? 96
          : corner
            ? Math.min(
                295,
                Math.sqrt(10000 + 750 * Math.max(0, gap - q.radius)),
              )
            : 296
      if (p.speed > max + 12) keys.add('down')
      else if (p.speed < max) keys.add('up')

      m.step(1 / 90, index ? [new Set(), keys] : [keys, new Set()])
    }
    console.log(d.name, index, run.step, ~~p.x, ~~p.y, m.result, 90 - m.seconds)
    if (m.result?.winner !== index) process.exitCode = 1
  }
assert.equal(process.exitCode, undefined)
