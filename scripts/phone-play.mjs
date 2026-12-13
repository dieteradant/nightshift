import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { beginPhone, profile, task, settle } from '../src/dispatch.js'
import { phones, localPhone } from '../src/phones.js'
export const file = profile()
for (let id = 0; id < 6; id++) {
  const g = new Game()
  const job = phones[id]
  g.visitCity(job.start)
  assert.equal(localPhone(g), job)
  assert.ok(g.p.onFoot)
  assert.ok(beginPhone(g, file, id))
  let stage = -1
  let prev = 0
  for (let n = 0; n < job.seconds * 91 && !g.contract.result; n++) {
    const q = task(g),
      p = g.p
    if (stage !== g.contract.step) {
      stage = g.contract.step
      prev = n
    }
    const keys = new Set()
    const dx = q.x - p.x,
      dy = q.y - p.y,
      d = Math.hypot(dx, dy)
    if (q.take || (q.inside && g.place === q.inside)) g.useCar()
    else if (q.foot || q.inside) {
      if (d > (q.hold ? 22 : 5)) {
        if (Math.abs(dx) > 3) keys.add(dx > 0 ? 'right' : 'left')
        if (Math.abs(dy) > 3) keys.add(dy > 0 ? 'down' : 'up')
        keys.add('boost')
      }
    } else if (!q.stop || d > 65 + (p.speed * p.speed) / 680) keys.add('up')
    else keys.add('brake')
    g.step(1 / 90, keys)
    if (n - prev > 1200) break
  }
  assert.ok(
    g.contract.result?.success,
    job.name + ' at ' + stage + ' (' + g.p.x + ',' + g.p.y + ')',
  )
  settle(file, g.contract)
  console.log(job.name, g.contract.result.elapsed / 100, 'seconds')
}
