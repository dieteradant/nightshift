import { Game, dist } from '../src/game.js'
import { settle, beginChapter, task } from '../src/dispatch.js'
import { chapters, shiftRewards, cycleTarget } from '../src/lights.js'
import { file } from './phone-play.mjs'
import assert from 'node:assert/strict'
// Importing the phone playthrough earns the six local wins on a fresh save.
for (const j of chapters) {
  const g = new Game(),
    p = g.p
  assert.ok(beginChapter(g, file, j.chapter))
  const r = g.contract
  let prior = -1
  for (let n = 0; n < 8000 && !r.result; n++) {
    const keys = new Set()
    if (prior !== r.step) {
      if (j.chapter === 1 && r.step < 6) cycleTarget(g, r.step)
      if (process.env.DEBUG)
        console.log(
          r.step,
          Math.round(p.x),
          Math.round(p.y),
          Math.round(p.speed / 4),
          p.damage,
          r.time.toFixed(2),
        )
      prior = r.step
    }
    const q = task(g)
    if (j.chapter === 0) keys.add('up')
    if (j.chapter === 1) {
      const target = q
      const a = Math.atan2(target.x - p.x, p.y - target.y)
      const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
      if (Math.abs(delta) > 0.035) keys.add(delta > 0 ? 'right' : 'left')
      const gap = dist(p, target)
      const next = j.steps[r.step + 1]
      const corner =
        next &&
        Math.abs(Math.cos(Math.atan2(next.x - q.x, q.y - next.y) - a)) < 0.88
      const max =
        Math.abs(delta) > 0.42
          ? 96
          : corner
            ? Math.min(295, Math.sqrt(10000 + 750 * Math.max(0, gap - 110)))
            : 296
      if (p.speed > max + 12) keys.add('down')
      else if (p.speed < max) keys.add('up')
    }
    if (j.chapter === 2) {
      const mph = p.speed / 4
      if (q.high && mph > q.high - 2) keys.add('down')
      else if (mph < q.low + 6) {
        keys.add('up')
        if (q.low > 80) keys.add('boost')
      }
    }
    g.step(1 / 90, keys)
  }
  console.log(
    j.name,
    r.time.toFixed(2),
    r.result?.reason || r.result?.success,
    Math.round(p.x),
    Math.round(p.y),
    r.lights,
    Math.round(p.damage),
    g.heat,
  )
  assert.ok(r.result?.success)
  settle(file, r)
}
const next = new Game()
shiftRewards(next, file)
assert.equal(next.vitals.armor, 50)
assert.equal(next.vitals.lives, 4)
assert.equal(next.power.left, 3)
