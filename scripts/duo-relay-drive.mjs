import assert from 'node:assert/strict'
import { Duel, courses } from '../src/duo.js'
import { dist } from '../src/game.js'
import { exchange } from '../src/duo-street.js'
// Each seat must be able to win from its own starting lane with live traffic.
for (const d of courses) {
  for (const index of [0, 1]) {
    const m = new Duel(d, 'relay'),
      g = m.drivers[index],
      p = g.p
    const rides = []
    let still = 0
    const idle = new Set()
    for (let n = 0; n < 5000 && !m.result; n++) {
      const keys = new Set()
      const q = g.goal,
        dx = q.x - p.x,
        dy = q.y - p.y
      if (p.onFoot) {
        if (g.targetCar?.parked) m.use(index)
        else {
          keys.add('boost')
          if (Math.abs(dx) > 4) keys.add(dx > 0 ? 'right' : 'left')
          if (Math.abs(dy) > 4) keys.add(dy > 0 ? 'down' : 'up')
        }
      } else {
        const gap = dist(p, q)
        const a = Math.atan2(dx, -dy)
        const delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
        if (Math.abs(delta) > 0.032) keys.add(delta > 0 ? 'right' : 'left')
        const next = d.steps[g.score + 1]
        const corner =
          next &&
          !exchange(g) &&
          Math.abs(Math.cos(Math.atan2(next.x - q.x, q.y - next.y) - a)) < 0.88
        const cap =
          Math.abs(delta) > 0.42
            ? 96
            : corner
              ? Math.min(
                  295,
                  Math.sqrt(10000 + 750 * Math.max(0, gap - q.radius)),
                )
              : 296
        if (p.speed > cap + 12) keys.add('down')
        else if (p.speed < cap) keys.add('up')
      }
      const foot = p.onFoot
      m.step(1 / 90, index ? [idle, keys] : [keys, idle])
      if (foot && !p.onFoot) rides.push(p.style)
      still = !m.countdown && p.speed < 0.05 ? still + 1 : 0
      if (still > 150) break
    }
    console.log(
      d.name,
      'P' + (index + 1),
      g.score,
      'gates',
      rides,
      m.elapsed.toFixed(1) + 's',
    )
    assert.equal(m.result?.winner, index)
    assert.equal(g.score, d.steps.length)
    assert.deepEqual(rides, [3, 11, 13])
    assert.equal(g.parked.filter((car) => car.banked).length, 2)
  }
}
