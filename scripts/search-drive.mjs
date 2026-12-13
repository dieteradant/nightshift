import { Game, dist } from '../src/game.js'
import { bays, service, atBay } from '../src/service.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import assert from 'node:assert/strict'

// Approach Seventh Avenue in moving traffic. Brake and buy paint if the
// chase breaks. The curb route, countdown and new finish survive a reload.
for (const [x, start, brakeAt, outcome] of [
  [2400, 4510, 215, 'escaped'],
  [2355, 4120, 175, 'spotted'],
  [2342, 4120, 150, 'collision'],
]) {
  let g = new Game(),
    paid = false,
    seen = false,
    spotted = false,
    closest = Infinity
  const bay = bays[0]
  g.relocate({ x, y: start, a: 0 }, false)
  g.money = 800
  g.alertPolice()
  g.alertPolice()
  assert.ok(service(g, 'route'))
  assert.equal(g.bayRoute.at(-1), bay)
  const keys = new Set(['up', 'boost'])
  for (let n = 0; n < 1450 && g.heat; n++) {
    const p = g.p
    if (p.y < bay.y + brakeAt) {
      keys.clear()
      keys.add('brake')
    }
    g.step(1 / 90, keys)
    for (const c of g.police) closest = Math.min(closest, dist(g.p, c))
    if (g.tracked) {
      seen = true
      if (paid) spotted = true
    }
    if (!paid && atBay(g.p) && g.p.speed <= 12) {
      paid = service(g, 'escape', 3)
      if (paid)
        g = recover(
          JSON.parse(
            JSON.stringify(snapshot(g, null, profile({ cash: g.money }))),
          ),
        ).game
    }
  }
  if (outcome === 'collision') {
    assert.ok(!paid && seen && g.resetUntil > g.clock && g.p.damage > 0)
    assert.ok(!atBay(g.p))
    assert.equal(g.money, 600)
    console.log('Seventh Ave, stopped before the shop and arrested')
    continue
  }
  assert.ok(paid && seen)
  assert.equal(g.p.finish, 3)
  assert.equal(g.heat, 0)
  assert.equal(spotted, outcome === 'spotted')
  assert.equal(g.money, spotted ? 350 : 550)
  console.log(
    'Seventh Ave',
    spotted ? 'spotted and arrested' : 'escaped',
    g.money,
    Math.round(closest),
  )
}
