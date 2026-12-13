import { reels } from '../src/reels.js'
import { Game, dist } from '../src/game.js'
import { boardFerry, bonus } from '../src/ferry.js'
import { ferries } from '../src/harbor.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import assert from 'node:assert/strict'
for (const [id, line] of ferries.entries()) {
  if (process.argv[2] && line.code !== process.argv[2]) continue
  let g = new Game(),
    idle = 0
  // Isolate service income from one-time water pickups.
  g.album.found = reels.map((q) => q.key)
  assert.ok(boardFerry(g, id, false))
  const expected = bonus + line.legs.reduce((s, l) => s + l.pay, 0)
  let stamp = ''
  for (let n = 0; g.ferry && n < 42000; n++) {
    const f = g.ferry,
      p = g.p,
      q = g.goal
    const gap = dist(p, q)
    const angle = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    const error = Math.atan2(Math.sin(angle), Math.cos(angle))
    const keys = new Set()
    const stop = q.berth && gap < 42 + p.speed / 7
    if (!stop && Math.abs(error) > 0.016) keys.add(error > 0 ? 'right' : 'left')
    if (stop || Math.abs(error) > 0.35) keys.add('brake')
    else {
      keys.add('up')
      if (gap > 320) keys.add('boost')
    }
    if (stamp !== f.leg + '-' + f.gate) {
      stamp = f.leg + '-' + f.gate
      if (process.env.DEBUG)
        console.log(stamp, ~~p.x, ~~p.y, 'to', ~~q.x, ~~q.y)
    }
    g.step(1 / 90, keys)
    if (n === 230 || (f.loading > 0.6 && f.loading < 0.6111 && f.leg === 0))
      g = recover(
        JSON.parse(
          JSON.stringify(
            snapshot(
              g,
              null,
              profile({ cash: g.money, album: g.album, radio: g.radio }),
            ),
          ),
        ),
      ).game
    if (p.speed < 1) idle++
    else idle = 0
    if (idle > 320) {
      console.log('blocked', stamp, ~~p.x, ~~p.y, ~~gap, f.loading)
      break
    }
  }
  console.log(line.code, ~~g.clock, g.crossings, g.money, expected)
  if (!g.p.onFoot || g.crossings !== line.legs.length || g.money !== expected)
    process.exitCode = 1
}
