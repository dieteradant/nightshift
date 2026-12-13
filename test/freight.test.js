import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { profile, beginFreight, settle, tickContract } from '../src/dispatch.js'
import {
  loads,
  offset,
  follow,
  hauler,
  inBay,
  validLoad,
} from '../src/freight.js'
import { snapshot, recover } from '../src/checkpoint.js'

function start(id = 0) {
  const g = new Game()
  assert.ok(beginFreight(g, profile(), id))
  return g
}
function hook(g) {
  const down = new Set(['down'])
  for (let i = 0; i < 180 && !g.contract.step; i++) g.step(1 / 90, down)
  assert.equal(g.contract.step, 1)
  assert.equal(g.p.speed, 0)
  assert.ok(validLoad(g.contract, g.p))
}
test('Freight waits for reverse, locks the pin and replaces nitro with low gear', () => {
  const g = start()
  assert.equal(g.p.style, hauler)
  assert.equal(beginFreight(g, profile(), 1), false)
  g.step(1 / 90, new Set(['up']))
  assert.equal(g.contract.time, 0)
  g.useCar()
  assert.ok(!g.p.onFoot)
  hook(g)
  const keys = new Set(['up', 'boost'])
  for (let i = 0; i < 100; i++) g.move(1 / 90, keys)
  assert.ok(g.p.speed >= 60 && g.p.speed <= 63)
  assert.ok(!g.p.boosting)
  assert.ok(validLoad(g.contract, g.p))
})

test('The trailer swings inside a turn, straightens and folds only to its stop', () => {
  let p = { x: 0, y: 0, a: 0 },
    t = offset(p, -56)
  for (let i = 0; i < 60; i++) {
    p = offset({ ...p, a: p.a + 0.014 }, 1)
    t = follow(p, t)
    assert.ok(dist(offset(p, -21), offset(t, 35)) < 1e-6)
  }
  assert.ok(t.a < p.a - 0.3 && t.x < p.x)
  for (let i = 0; i < 320; i++) {
    p = offset(p, 1)
    t = follow(p, t)
  }
  assert.ok(Math.abs(t.a - p.a) < 0.005)
  for (let i = 0; i < 130; i++) {
    p = offset({ ...p, a: p.a - 0.01 }, -1)
    t = follow(p, t)
  }
  assert.ok(Math.abs(t.a - p.a) > 1.18 && Math.abs(t.a - p.a) < 1.2)
})
test('A parked car behind the trailer blocks reversing but allows pulling away', () => {
  const g = start()
  hook(g)
  const t = g.contract.trailer
  const car = { ...offset(t, -58), parked: true, style: 1 }
  g.parked.push(car)
  for (let i = 0; i < 90; i++) g.move(1 / 90, new Set(['down']))
  assert.ok(dist(car, g.contract.trailer) > 56)
  for (let i = 0; i < 50; i++) g.move(1 / 90, new Set(['up']))
  assert.ok(dist(car, g.contract.trailer) > 70)
})
test('Only a stopped and aligned trailer delivers, once per trip', () => {
  const file = profile()
  for (const n of [0, 1]) {
    const g = start()
    const r = g.contract
    r.hits = n
    r.step = r.job.steps.length - 1
    r.trailer = { ...r.job.bay, deck: false }
    Object.assign(g.p, offset(r.trailer, 56), { speed: 24 })
    tickContract(g, 1)
    assert.equal(r.dwell, 0)
    r.trailer.a += Math.PI
    assert.ok(!inBay(r))
    r.trailer.a = r.job.bay.a
    g.p.speed = 0
    tickContract(g, 0.4)
    assert.ok(!r.result)
    tickContract(g, 0.3 + n)
    assert.ok(r.result.success)
    settle(file, r)
    settle(file, r)
    assert.equal(r.result.bonus, n ? 0 : 250)
    assert.equal(r.result.record, !n)
    assert.equal(file.freight[0], 170)
  }
  assert.equal(file.cash, 650 + 250 + 325)
})
test('Freight saves preserve hitch geometry and reject detached or mixed jobs', () => {
  const g = start(1)
  hook(g)
  for (let i = 0; i < 58; i++) g.move(1 / 90, new Set(['up', 'left']))
  const state = JSON.parse(JSON.stringify(snapshot(g, new Game(), profile())))
  const b = recover(state)
  assert.ok(validLoad(b.game.contract, b.game.p))
  assert.equal(g.contract.trailer.a, b.game.contract.trailer.a)
  state.world.run.cut = 1
  assert.throws(() => recover(state), /Incompatible/)
  delete state.world.run.cut
  state.world.run.trailer[0] += 7
  assert.throws(() => recover(state), /Incompatible/)
})
test('Freight expires without pay and old careers start with an empty manifest', () => {
  const g = start(),
    file = profile({ cash: 27 })
  tickContract(g, loads[0].seconds)
  assert.equal(g.contract.result.success, false)
  settle(file, g.contract)
  assert.equal(file.cash, 27)
  assert.deepEqual(file.freight, [0, 0, 0])
})

test('A queue brakes for the trailer tail even when the tractor is already clear', () => {
  const g = start()
  hook(g)
  const c = g.traffic.find((c) => c.vertical && c.axis === 3600 && c.d < 0)
  Object.assign(c, offset(g.contract.trailer, -56), {
    speed: 21,
    braking: false,
  })
  assert.ok(dist(c, g.p) > 100)
  g.trafficStep(1 / 90)
  assert.ok(c.braking)
  assert.equal(c.speed, 0)
})
