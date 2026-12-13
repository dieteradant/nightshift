import { Game, dist } from '../src/game.js'
import { along, project } from '../src/island.js'
import { carCalls, theftPay } from '../src/car-calls.js'
import { visitTheft } from '../src/encounters.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import assert from 'node:assert/strict'
const dt = 1 / 90
const reload = (g) =>
  recover(
    JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money })))),
  ).game
for (const [id, q] of carCalls.entries()) {
  for (const prevent of [true, false]) {
    let g = new Game()
    assert.ok(visitTheft(g, id))
    let taken = false
    let top = 0,
      expected = Math.ceil(q.pay / 2)
    for (let n = 0; n < 1500 && g.encounters.active; n++) {
      const r = g.encounters.active,
        p = g.p
      let keys = new Set()
      if (p.onFoot) {
        keys.add(prevent ? 'brake' : 'boost')
        const target = prevent
          ? project(p, q.road) < q.s - 18
            ? along(q.road, project(p, q.road) + 28, q.road.w + 12)
            : r.runner
          : q.end
        if (Math.abs(target.x - p.x) > 3)
          keys.add(target.x > p.x ? 'right' : 'left')
        if (Math.abs(target.y - p.y) > 3)
          keys.add(target.y > p.y ? 'down' : 'up')
        if (r.car) top = Math.max(top, r.car.speed)
        if (
          !prevent &&
          r.stage === 'drive' &&
          r.car.speed > 10 &&
          r.car === g.targetCar
        ) {
          g.useCar()
          taken = true
          keys.clear()
        }
      } else {
        expected = theftPay(g)
        const gap = dist(q.drop, p)
        if (gap > 37) keys.add('down')
        else keys.add('brake')
      }
      if (process.env.DEBUG && n % 90 === 0)
        console.log(
          q.name,
          n,
          r.stage,
          ~~p.x,
          ~~p.y,
          ~~dist(p, g.goal),
          ~~p.speed,
        )
      g.step(dt, keys)
      if (n === 143 || n === 267 || n === 344) g = reload(g)
    }
    const ok = prevent
      ? g.encounters.prevented === 1
      : g.encounters.recovered === 1 && taken
    console.log(
      q.name,
      prevent ? 'stop' : 'recover',
      ok,
      g.money,
      ~~top,
      g.encounters.active?.stage,
    )
    if (!ok || g.money !== expected || expected <= 0) process.exitCode = 1
  }
}
