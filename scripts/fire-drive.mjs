import assert from 'node:assert/strict'
import { Game, dist, route } from '../src/game.js'
import { offers, calls, startCall } from '../src/medic.js'
for (let id = calls.length; id < offers.length; id++) {
  const g = new Game(),
    p = g.p
  assert.ok(startCall(g, id))
  let step, path
  for (let n = 0; n < 3600 && g.rescue; n++) {
    const keys = new Set()
    if (step !== g.rescue.step) {
      step = g.rescue.step
      const goal = g.goal
      path = route(p, goal).slice(1, -1)
      const road = goal.road
      const s = (goal.x - road.x) * road.dx + (goal.y - road.y) * road.dy
      path.push({
        x: road.x + road.dx * s - road.dy * 7,
        y: road.y + road.dy * s + road.dx * 7,
      })
    }
    if (path.length > 1 && dist(p, path[0]) < 64) path.shift()
    const q = path[0]
    const d = dist(q, p),
      end = dist(g.goal, p)
    let a = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    a = Math.atan2(Math.sin(a), Math.cos(a))
    if (end > 110 && Math.abs(a) > 0.03) keys.add(a > 0 ? 'right' : 'left')
    if (end < 96 + p.speed ** 2 / 875) keys.add(p.speed > 12 ? 'down' : 'brake')
    else if (p.speed < (Math.abs(a) > 0.36 ? 61 : Math.min(153, 64 + d * 0.35)))
      keys.add('up')
    g.step(1 / 90, keys)
  }
  console.log(
    offers[id].area,
    g.firesOut,
    g.money,
    g.clock.toFixed(1),
    p.damage,
    Math.round(p.x),
    Math.round(p.y),
  )
  assert.equal(g.money, offers[id].pay)
  assert.equal(g.firesOut, offers[id].stops.length)
}
