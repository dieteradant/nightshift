import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { takePatrol } from '../src/medic.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { patrols, localPatrol } from '../src/traffic-patrol.js'

// Follow the actual driver, including red lights and turns, using the
// normal steering, pedal and siren inputs. Reload during each phase.
for (const [id, job] of patrols.entries()) {
  let g = new Game()
  if (id === localPatrol) {
    g.visitCity({ name: 'Sixth Avenue', x: 3622, y: 5150, a: 0 })
    g.p.style = 8
  }
  assert.ok(takePatrol(g, id))
  const reloads = new Set(),
    streets = new Set()
  let crossings = 0
  for (let n = 0; n < job.limit * 90 + 1 && g.rescue; n++) {
    const c = g.rescue.car,
      p = g.p,
      d = dist(p, c),
      keys = new Set()
    const r = g.rescue
    if (r.stage === 'follow' && !p.beacon) p.beacon = true
    if (c.segment) streets.add(c.segment.name)
    crossings = r.seen
    const a = Math.atan2(c.x - p.x, p.y - c.y),
      delta = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
    if (Math.abs(delta) > 0.02 && d > 55) keys.add(delta > 0 ? 'right' : 'left')
    const want = Math.max(
      0,
      Math.min(
        196,
        c.speed + (d - 88) * 1.25,
        Math.abs(delta) > 0.3 ? 75 : 210,
      ),
    )
    if (p.speed < want - 2) keys.add('up')
    else if (p.speed > want + 4) keys.add(p.speed > 12 ? 'down' : 'brake')
    if (
      !reloads.has(r.stage) &&
      (r.hold > 0.86 ||
        (r.stage === 'trail' && c.turn?.distance > 0) ||
        r.stage === 'clear')
    ) {
      reloads.add(r.stage)
      g = recover(
        JSON.parse(JSON.stringify(snapshot(g, null, { cash: g.money }))),
      ).game
      assert.ok(g.traffic.includes(g.rescue.car))
      assert.equal(g.rescue.car.x, c.x)
    }
    g.step(1 / 90, keys)
  }
  console.log(
    job.area,
    [...streets],
    crossings,
    'crossings',
    reloads.size,
    'reloads',
    g.clock.toFixed(1) + 's',
    '$' + g.money,
  )
  assert.equal(crossings, job.turns)
  assert.ok(reloads.has('follow') && reloads.has('stop'))
  assert.equal(g.patrolStops, 1)
  assert.equal(g.money, job.pay + 150)
  assert.equal(g.rescue, null)
}
