import { nearest, project, along } from '../src/island.js'
import { signalAt, phaseAt } from '../src/signals.js'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { dispatchTow, useLift, nextCall, customer } from '../src/tow.js'
import { offset } from '../src/freight.js'
import { atBay } from '../src/service.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const reload = (g) =>
  recover(
    JSON.parse(
      JSON.stringify(
        snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
      ),
    ),
  ).game
let g = new Game()
for (let i = 0; i < 3; i++) {
  const job = nextCall(g)
  const money = g.money
  assert.ok(dispatchTow(g, constrain))
  assert.ok(useLift(g, constrain))
  const road = nearest(g.p)
  const sign = Math.sign(Math.cos(g.p.a - road.a))
  const light = signalAt(road, sign)
  const corner = along(road, sign > 0 ? road.len : 0, sign * 18)
  let go = false
  const end = offset(job.bay, i === 0 ? -120 : 120)
  end.x -= Math.cos(end.a) * (job.bay.road.w + (i === 0 ? 16 : -19))
  end.y -= Math.sin(end.a) * (job.bay.road.w + (i === 0 ? 16 : -19))
  let turn = false
  for (let frame = 0; frame < 2300; frame++) {
    const p = g.p
    if (dist(p, corner) < (i === 2 ? 27 : 51)) turn = true
    const q = turn ? end : corner
    const a = Math.atan2(q.x - p.x, p.y - q.y)
    const da = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))
    const keys = new Set()
    const d = dist(q, p)
    if (process.env.DEBUG && frame % 90 === 0)
      console.log(
        frame,
        Math.round(p.x),
        Math.round(p.y),
        Math.round(d),
        p.speed.toFixed(1),
        p.a.toFixed(2),
        p.damage,
        g.heat,
      )
    if (turn && atBay(g.towed)) {
      if (p.speed < 7) {
        assert.ok(useLift(g, constrain))
        break
      }
      keys.add('brake')
    } else {
      if (Math.abs(da) > 0.025) keys.add(da > 0 ? 'right' : 'left')
      let max = Math.abs(da) > 0.32 ? 76 : turn && d < 105 ? 73 : 102
      const stop = (light.bar - project(p, road)) * sign - 30
      if (!go) {
        if (stop < 36 && phaseAt(light, g.clock) === 'green') go = true
        else max = Math.min(max, Math.sqrt(Math.max(0, stop) * 690))
      }
      if (max < 4) keys.add('brake')
      else if (p.speed < max) keys.add('up')
      else if (p.speed > max + 5) keys.add('down')
    }
    g.step(1 / 90, keys)
    if (frame === 201) g = reload(g)
  }
  console.log(job.name, '→', job.bay.name, g.money - money, g.heat, g.p.damage)
  assert.ok(!customer(g) && !g.towed)
  assert.equal(g.money, money + job.pay)
  assert.equal(g.heat, 0)
  assert.equal(g.p.damage, 0)
  g = reload(g)
}
