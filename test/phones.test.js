import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain } from '../src/game.js'
import {
  beginPhone,
  profile,
  settle,
  task,
  tickContract,
} from '../src/dispatch.js'
import { phones, localPhone, unlockedPhone } from '../src/phones.js'
import { snapshot, recover } from '../src/checkpoint.js'

test('phone locations and checkpoints are accessible and idle lines respect other activities', () => {
  for (const job of phones) {
    const g = new Game()
    g.visitCity(job.start)
    assert.equal(localPhone(g), job)
    for (const point of [job.start, job.car, ...job.steps].filter(
      (q) => q?.x,
    )) {
      const copy = { ...point }
      assert.ok(
        point.foot || point.inside ? constrain(copy, 4, 4) : constrain(copy),
      )
      assert.ok(Math.hypot(copy.x - point.x, copy.y - point.y) < 0.01, job.name)
    }
    for (const key of [
      'heat',
      'taxi',
      'rescue',
      'shuttle',
      'boostRun',
      'getaway',
      'contract',
      'room',
    ]) {
      const prev = g[key]
      g[key] = 1
      assert.equal(localPhone(g), undefined)
      g[key] = prev
    }
    assert.equal(localPhone(g), job)
  }
})
test('follow-up lines unlock by crew and payouts do not write dispatch times', () => {
  const file = profile()
  for (const id of [1, 3, 5, -1, 6, '0', null])
    assert.equal(beginPhone(new Game(), file, id), false)
  for (const [pass, time] of [
    [0, 2],
    [1, 1],
  ]) {
    const g = new Game()
    assert.ok(beginPhone(g, file, 0))
    for (const q of phones[0].steps) {
      Object.assign(g.p, { x: q.x, y: q.y })
      tickContract(g, time)
    }
    settle(file, g.contract)
    settle(file, g.contract)
    assert.equal(file.cash, pass ? 825 : 550)
    assert.equal(file.trust[0], pass ? 3 : 2)
    assert.equal(file.grudges[1], pass ? 2 : 1)
    assert.equal(file.phones[0], time * 200)
    assert.equal(unlockedPhone(file, 1), true)
    assert.ok(!file.best.some(Boolean))
    assert.ok(!unlockedPhone(file, 3))
  }
})
test('a pit stop must be uninterrupted and saves resume with the right car and shift', () => {
  const shift = new Game(),
    g = new Game(),
    file = profile({ phones: [1234] })
  shift.visitCity(phones[1].start)
  beginPhone(g, file, 1)
  assert.ok(g.targetCar?.marked)
  g.useCar()
  tickContract(g, 0.1)
  const { x, y } = task(g)
  Object.assign(g.p, { x, y })
  tickContract(g, 1.3)
  g.p.speed = 6
  tickContract(g, 0.1)
  assert.equal(g.contract.hold, 0)
  g.p.speed = 0
  tickContract(g, 1)
  const data = JSON.parse(JSON.stringify(snapshot(g, shift, file)))
  const restored = recover(data)
  assert.equal(localPhone(restored.shift), phones[1])
  assert.equal(restored.game.contract.job, phones[1])
  assert.equal(restored.game.contract.hold, 1)
  tickContract(restored.game, 1)
  assert.equal(restored.game.contract.step, 2)
  for (const change of [
    { hold: 4 },
    { phone: 3 },
    { i: 3 },
    { episode: 0 },
    { turf: 0 },
    { bout: 0 },
  ]) {
    const bad = structuredClone(data)
    Object.assign(bad.world.run, change)
    assert.throws(() => recover(bad))
  }
})
test('Front Street checks speed, then fails on abandonment without paying', () => {
  const g = new Game(),
    file = profile({ phones: [0, 0, 0, 0, 3200] })
  beginPhone(g, file, 5)
  g.useCar()
  tickContract(g, 0.1)
  const { x, y } = task(g)
  Object.assign(g.p, { x, y, speed: 139 })
  tickContract(g, 0.1)
  assert.equal(g.contract.step, 1)
  g.p.speed = 140
  tickContract(g, 0.1)
  assert.equal(g.contract.step, 2)
  g.p.onFoot = true
  tickContract(g, 0.1)
  settle(file, g.contract)
  assert.equal(g.contract.result.reason, 'Vehicle abandoned')
  assert.equal(file.cash, 0)
  assert.equal(file.phones[5], 0)
})
