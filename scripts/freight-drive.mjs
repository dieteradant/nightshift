import { Game, dist } from '../src/game.js'
import { profile, beginFreight, settle } from '../src/dispatch.js'
import { loads } from '../src/freight.js'
import { snapshot, recover } from '../src/checkpoint.js'
import assert from 'node:assert/strict'
for (const [id, job] of loads.entries()) {
  let file = profile(),
    g = new Game(),
    shift = new Game()
  assert.ok(beginFreight(g, file, id))
  let last,
    restored = false
  for (let frame = 0; frame < 10000 && !g.contract.result; frame++) {
    const r = g.contract,
      p = g.p
    const keys = new Set()
    const q = job.steps[r.step],
      gap = dist(p, q)
    if (last !== q || frame % 180 === 0) {
      if (process.env.DEBUG)
        console.log(
          frame,
          r.step,
          ~~p.x,
          ~~p.y,
          ~~p.speed,
          p.a.toFixed(2),
          r.trailer.a.toFixed(2),
          r.hits,
        )
      last = q
    }
    if (!r.step) keys.add('down')
    else {
      const a = Math.atan2(q.x - p.x, p.y - q.y)
      const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
      const final = q === job.steps.at(-1)
      if (final && gap < 24) keys.add('brake')
      else {
        if (Math.abs(delta) > 0.021) keys.add(delta > 0 ? 'right' : 'left')
        let max =
          Math.abs(delta) > 0.41
            ? 85
            : Math.min(
                id === 0 ? 186 : 185,
                Math.sqrt(
                  (final ? 0 : 10000) +
                    620 * Math.max(0, gap - (final ? 21 : 88)),
                ),
              )
        for (const c of g.traffic) {
          const x = c.x - p.x,
            y = c.y - p.y,
            d = x * Math.sin(p.a) - y * Math.cos(p.a)
          if (
            d > 0 &&
            d < 140 &&
            Math.abs(x * Math.cos(p.a) + y * Math.sin(p.a)) < 22 &&
            Math.cos(p.a - c.a) > 0.7
          ) {
            max = Math.min(
              max,
              Math.sqrt(c.speed ** 2 + 600 * Math.max(0, d - 64)),
            )
          }
        }
        if (p.speed > max + 7) keys.add('down')
        else if (p.speed < max) keys.add('up')
      }
    }

    g.step(1 / 90, keys)
    if (
      !restored &&
      (id === 0 ? frame > 350 : Math.abs(p.a - r.trailer.a) > 0.46)
    ) {
      const back = recover(JSON.parse(JSON.stringify(snapshot(g, shift, file))))
      g = back.game
      shift = back.shift
      file = back.career
      restored = true
    }
  }
  const r = g.contract
  settle(file, r)
  console.log(
    job.name,
    r.time.toFixed(2) + 's',
    r.result?.reason || r.result?.reward,
  )
  assert.ok(restored && r.result?.success && file.freight[id])
}
