import assert from 'node:assert/strict'
import { Game, dist, route } from '../src/game.js'
import { startCall, calls } from '../src/medic.js'
for (let id = 0; id < calls.length; id++) {
  const g = new Game()
  startCall(g, id)
  const p = g.p

  let path, loaded
  for (let frame = 0; frame < 3000 && g.rescue; frame++) {
    const keys = new Set()
    if (loaded !== g.rescue.loaded) {
      loaded = g.rescue.loaded
      path = loaded && id ? route(p, g.goal).slice(1) : [g.goal]
    }
    while (path.length > 1 && dist(p, path[0]) < 76) path.shift()
    let q = path[0]

    let d = dist(q, p)
    let delta = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    if (d > 58 && Math.abs(delta) > 0.021)
      keys.add(delta > 0 ? 'right' : 'left')
    let end = dist(g.goal, p)
    if (end < 42 + p.speed ** 2 / 920) keys.add(p.speed > 12 ? 'down' : 'brake')
    else if (
      !id ||
      p.speed < (Math.abs(delta) > 0.42 ? 65 : Math.min(190, 64 + d * 0.4))
    )
      keys.add('up')
    g.step(1 / 90, keys)
  }
  assert.ok(!g.rescue && g.money > 0 && g.rescues === 1, calls[id].area)
  console.log(
    calls[id].area,
    'delivered for $' + g.money,
    'in',
    g.clock.toFixed(1),
    's',
  )
}
