import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, constrain, dist } from '../src/game.js'
import {
  beginOvertime,
  profile,
  settle,
  tickContract,
} from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { nextChip, stages } from '../src/overtime.js'
import { timeLeft } from '../src/lights.js'
import { stunt } from '../src/score.js'

function start(file = profile()) {
  const g = new Game()
  assert.ok(beginOvertime(g, file, 0))
  return g
}
function drive(g, q, speed = 200, dt = 1 / 90) {
  Object.assign(g.p, { x: q.x, y: q.y, speed })
  tickContract(g, dt)
}
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, new Game(), profile())))
const job = stages[0],
  chips = job.chips,
  exit = job.steps[1]

test('Overtime stages unlock in sequence and every pickup and finish fits a car', () => {
  const file = profile({ arcade: [0, 3500, 4000] })
  assert.deepEqual(file.arcade, [0, 0, 0])
  assert.ok(!beginOvertime(new Game(), file, 1))
  for (const stage of stages) {
    for (const p of [stage.start, ...stage.chips, stage.steps[1]]) {
      const q = { x: p.x, y: p.y, a: p.road?.a || p.a || 0 }
      assert.ok(
        constrain(q) && dist(q, p) < 0.01,
        stage.name + ' ' + p.x + ' ' + p.y,
      )
    }
    file.arcade[stage.stage] = stage.quota
    assert.ok(beginOvertime(new Game(), profile(file), stage.stage))
  }
})

test('the clock waits for throttle, the car stays assigned and guidance is optional', () => {
  const g = start(),
    r = g.contract
  nextChip(g)
  assert.equal(r.overtime.guide, 1)
  g.step(1 / 90, new Set(['left']))
  g.useCar()
  assert.ok(!g.p.onFoot && !g.exiting && !r.started && !r.time)
  g.step(1 / 90, new Set(['up']))
  assert.ok(r.started)
  drive(g, exit)
  assert.ok(!r.result)
  drive(g, chips[2], 179)
  assert.equal(r.overtime.score, 0)
  drive(g, chips[2], 180)
  drive(g, chips[2])
  assert.equal(r.overtime.score, 250)
  drive(g, chips[0])
  assert.equal(r.overtime.score, 450)
  drive(g, chips[1], 200, 4.1)
  assert.equal(r.overtime.combo, 1)
  assert.equal(r.overtime.guide, 3)
  r.hits++
  drive(g, chips[3])
  assert.equal(r.overtime.combo, 1)
  assert.equal(r.overtime.peak, 2)
})

test('clock chips extend a saved run beyond the base limit without a second refill', () => {
  const g = start()
  g.p.boost = 0
  drive(g, chips[4])
  assert.equal(g.p.boost, 100)
  g.p.boost = 22
  drive(g, chips[4])
  assert.equal(g.p.boost, 22)
  g.contract.time = job.seconds + 1
  const state = save(g)
  const restored = recover(state).game
  assert.equal(timeLeft(restored.contract), 4)
  const file = profile()
  tickContract(restored, 4)
  settle(file, restored.contract)
  assert.equal(restored.contract.result.success, false)
  assert.equal(file.cash, 0)
  assert.equal(file.arcade[0], 0)
  for (const patch of [
    { bonus: 10 },
    { mask: -1 },
    { score: 100 },
    { guide: 4 },
    { combo: 6 },
  ]) {
    const copy = structuredClone(state)
    Object.assign(copy.world.run.overtime.stats, patch)
    assert.throws(() => recover(copy))
  }
  state.world.run.phone = 0
  assert.throws(() => recover(state))
})

test('a clean pass tracks one car through reload, requires clearance and breaks on contact', () => {
  for (const impact of [true, false]) {
    let g = start()
    const c = g.traffic.find((c) => !c.segment)
    Object.assign(g.p, {
      x: c.x - 34,
      y: c.y + 65,
      speed: 200,
      vx: 0,
      vy: -200,
      a: 0,
    })
    g.invincible = 0
    g.lastPedestrianHit = -Infinity
    Object.assign(c, { speed: 80, a: 0 })
    tickContract(g, 0.01)
    assert.equal(g.contract.passing?.car, c)
    g.p.y = c.y
    tickContract(g, 0.01)
    assert.ok(g.contract.passing.close)
    assert.equal(g.contract.overtime.passes, 0)
    const data = save(g)
    g = recover(data).game
    assert.ok(g.traffic.includes(g.contract.passing.car))
    if (impact) g.contract.hits++
    g.p.y -= 55
    tickContract(g, 0.01)
    tickContract(g, 0.01)
    assert.equal(g.contract.overtime.score, impact ? 0 : 150)
    assert.equal(g.contract.overtime.passes, impact ? 0 : 1)
  }
})

test('stunts stay local until the flag and a rewarded run cannot pay twice', () => {
  const file = profile()
  for (const retry of [false, true]) {
    const g = start(file),
      r = g.contract,
      score = file.radio.score,
      cash = file.cash
    g.radio = file.radio
    g.invincible = 0
    g.lastPedestrianHit = -Infinity
    drive(g, chips[0])
    g.p.air = 27
    stunt(g, 0.01)
    g.p.air = 0
    g.p.landing = true
    stunt(g, 0.01)
    assert.equal(r.overtime.stunts, 1)
    for (const q of chips.slice(1, 6)) drive(g, q)
    assert.equal(r.step, 1)
    assert.equal(r.overtime.combo, 5)
    assert.equal(file.radio.score, score)
    drive(g, exit)
    assert.ok(r.result.success)
    settle(file, r)
    settle(file, r)
    assert.equal(
      file.cash - cash,
      (retry ? job.pay / 2 : job.pay) + r.result.extra,
    )
    assert.equal(file.arcade[0], r.overtime.score)
    assert.equal(r.result.record, !retry)
    assert.ok(beginOvertime(new Game(), file, 1))
  }
})
