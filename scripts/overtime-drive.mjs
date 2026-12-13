import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { profile, beginOvertime, settle } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { stages } from '../src/overtime.js'
import { activate } from '../src/powers.js'
let file = profile()
for (const job of stages) {
  let g = new Game(),
    shift = new Game()
  assert.ok(beginOvertime(g, file, job.stage))
  const route = [...job.chips.slice(0, job.line), job.steps[1]]
  let saved = false,
    index = 0
  for (let n = 0; !g.contract.result && n < 6000; n++) {
    let p = g.p,
      q = route[index],
      d = dist(p, q)
    if (d < 48 && index < route.length - 1) {
      if (process.env.DEBUG)
        console.log(
          n,
          index,
          ~~p.x,
          ~~p.y,
          ~~p.speed,
          g.heat,
          g.contract.overtime.score,
        )
      q = route[++index]
      d = dist(q, p)
    }
    const keys = new Set()
    const a = Math.atan2(q.x - p.x, p.y - q.y)
    const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
    if (Math.abs(delta) > 0.028) keys.add(delta > 0 ? 'right' : 'left')
    const corner = job.stage === 2 && (index === 5 || index === 6)
    const max =
      Math.abs(delta) > 0.4
        ? 85
        : corner
          ? Math.min(250, Math.sqrt(680 * Math.max(0, d - 50) + 6400))
          : 280
    if (p.speed > max + 12) keys.add('down')
    else if (p.speed < max) keys.add('up')
    if (job.stage === 0 && n === 155) assert.ok(activate(g))
    g.step(1 / 90, keys)
    if (!saved && g.contract.time > 3) {
      const state = recover(
        JSON.parse(JSON.stringify(snapshot(g, shift, file))),
      )
      assert.deepEqual(state.game.contract.overtime, g.contract.overtime)
      g = state.game
      shift = state.shift
      file = state.career
      saved = true
    }
  }
  const r = g.contract
  console.log(
    job.name,
    r.result?.reason || 'finish',
    index,
    ~~g.p.x,
    ~~g.p.y,
    ~~g.p.damage,
    r.time.toFixed(2),
    r.overtime,
  )
  assert.ok(saved && r.result?.success)
  settle(file, r)
  assert.equal(file.arcade[job.stage], r.overtime.score)
}
