import { Game, dist } from '../src/game.js'
import { profile, beginCut, settle } from '../src/dispatch.js'
import { cuts, reels } from '../src/reels.js'
import { snapshot, recover } from '../src/checkpoint.js'
import assert from 'node:assert/strict'
const dt = 1 / 90
const file = profile()
const city = new Game()
city.album = file.album
city.radio = file.radio
for (const q of reels) {
  const g = city
  g.visitCity(q.start)
  if (q.place || q.boat) g.useCar()
  let gap = Infinity
  for (let n = 0; n < 450 && !g.album.found.includes(q.key); n++) {
    const p = g.room?.actor ?? g.p
    gap = dist(q, p)
    const keys = new Set(['boost'])
    if (q.boat) keys.add('up')
    else {
      if (Math.abs(q.x - p.x) > 2) keys.add(q.x < p.x ? 'left' : 'right')
      if (Math.abs(q.y - p.y) > 2) keys.add(q.y < p.y ? 'up' : 'down')
    }
    g.step(dt, keys)
  }
  if (!g.album.found.includes(q.key)) {
    console.log('Miss', q.key, g.room?.actor || [g.p.x, g.p.y], gap)
    process.exitCode = 1
  }
}
console.log(file.album.found.length, 'reels collected')
assert.equal(city.money, 6000)
file.cash = city.money
for (const job of cuts) {
  let g = new Game(),
    f = profile(file)
  assert.ok(beginCut(g, f, job.cut))
  for (let n = 0; n < job.seconds * 90 && !g.contract.result; n++) {
    const p = g.p,
      run = g.contract,
      q = g.goal
    const gap = dist(p, q)
    const keys = new Set()
    const a = Math.atan2(q.x - p.x, p.y - q.y)
    const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
    if (p.onFoot) {
      keys.add('boost')
      keys.add(q.y > p.y ? 'down' : 'up')
    } else {
      if (Math.abs(delta) > 0.028) keys.add(delta > 0 ? 'right' : 'left')
      if (p.boat) {
        keys.add('up')
        if (Math.abs(delta) < 0.25) keys.add('boost')
      } else {
        const max =
          Math.abs(delta) > 0.48
            ? 96
            : !job.steps[run.step + 1]
              ? 320
              : Math.min(
                  295,
                  Math.sqrt(10000 + 750 * Math.max(0, gap - q.radius)),
                )
        if (p.speed > max + 12) keys.add('down')
        else if (p.speed < max) keys.add('up')
      }
    }
    if (process.env.DEBUG && n % 180 === 0)
      console.log(run.step, ~~p.x, ~~p.y, ~~p.speed)
    g.step(dt, keys)
    if (n === 365) {
      const data = JSON.parse(JSON.stringify(snapshot(g, new Game(), f)))
      const restored = recover(data)
      g = restored.game
      f = restored.career
    }
  }
  const r = g.contract
  console.log(job.name, r.step, ~~g.p.x, ~~g.p.y, r.result, r.time.toFixed(2))
  if (!r.result?.success) {
    process.exitCode = 1
    continue
  }
  settle(f, r)
  assert.ok(profile(f).album.best[job.cut])
  Object.assign(file, profile(f))
}
assert.equal(file.album.found.length, 24)
