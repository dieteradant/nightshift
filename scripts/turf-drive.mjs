import { Game, dist } from '../src/game.js'
import { districts, beginRace } from '../src/turf.js'
import { profile, settle } from '../src/dispatch.js'
import assert from 'node:assert/strict'
// Each race uses the same keys, map and traffic as a player. Turn slightly
// before the gate to carry speed onto the next block.
for (const [id, d] of districts.entries()) {
  const file = profile({ trust: [2, 2, 2] })
  const g = new Game(),
    p = g.p
  const team = (d.owner + 1) % 3
  assert.ok(beginRace(g, file, id, team))
  const run = g.contract
  let last
  for (let frame = 0; frame < 4800 && !run.result; frame++) {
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
          ? Math.min(295, Math.sqrt(10000 + 750 * Math.max(0, gap - q.radius)))
          : 296
    if (p.speed > max + 12) keys.add('down')
    else if (p.speed < max) keys.add('up')
    g.step(1 / 90, keys)
  }
  console.log(
    d.name,
    run.result?.reason || run.result?.success,
    run.step,
    ~~p.x,
    ~~p.y,
    Math.round(p.damage),
    run.time.toFixed(1),
    Math.round((100 * g.rival.s) / d.line.at(-1).s) + '%',
  )
  if (!run.result?.success) process.exitCode = 1
  else {
    settle(file, run)
    assert.equal(file.turf.owners[id], team)
    assert.equal(file.cash, d.pay)
  }
}
