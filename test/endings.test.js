import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  beginPhone,
  profile,
  tickContract,
  settle,
  task,
  endContract,
} from '../src/dispatch.js'
import {
  chooseDeal,
  choosing,
  phones,
  unlockedPhone,
  phoneJob,
} from '../src/phones.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { docks } from '../src/places.js'

const complete = () => profile({ phones: Array(6).fill(1000) })
test('each third line requires both wins from the same crew, including on earlier saves', () => {
  const file = profile({})
  for (let i = 0; i < 3; i++) {
    const first = i * 2
    file.phones[first + 1] = 1000
    assert.equal(unlockedPhone(file, i + 6), false)
    file.phones[first] = 1000
    assert.equal(unlockedPhone(file, i + 6), true)
  }
  assert.deepEqual(complete().endings, [0, 0, 0, 0, 0, 0])
  assert.deepEqual(
    profile({ endings: [-1, 5200, 0, 6600, 1.3, 8000, 400] }).endings,
    [0, 5200, 0, 0, 0, 8000],
  )
})

test('the pier holds the boat for loading and the call freezes movement, controls and time', () => {
  const g = new Game(),
    file = complete()
  assert.ok(beginPhone(g, file, 8))
  assert.equal(chooseDeal(g, 1), false)
  Object.assign(g.p, { x: docks[5].x, y: docks[5].y })
  g.useCar()
  assert.ok(g.p.onFoot && !g.p.boat)
  tickContract(g, 1)
  assert.ok(choosing(g.contract))
  const clock = g.clock
  g.useCar()
  g.step(1, new Set(['down']))
  tickContract(g, 100)
  assert.equal(g.clock, clock)
  assert.equal(g.contract.time, 1)
  assert.ok(!g.contract.result && !g.p.boat)
  for (const x of [2, -1, null, '0', true, undefined])
    assert.ok(!chooseDeal(g, x))
  assert.ok(chooseDeal(g, 0))
  assert.ok(!chooseDeal(g, 1))
  assert.equal(task(g).boat, true)
  g.useCar()
  assert.ok(g.p.boat)
  tickContract(g, 0.1)
  assert.equal(g.contract.step, 2)
  assert.equal(phones[8].steps.at(-1).choice, true)
})
test('first wins, replay money, best times, truces and grudges are per ending', () => {
  const file = complete()
  const old = file.phones.slice()
  function finish(side, time, fail = false) {
    const job = phoneJob(8, side)
    const g = new Game()
    g.contract = { i: 6, job, time, step: job.steps.length - 1 }
    endContract(g, fail ? 'Time ran out' : undefined)
    settle(file, g.contract)
    settle(file, g.contract)
    return g.contract.result
  }
  finish(1, 85, true)
  assert.equal(file.cash, 0)
  assert.deepEqual(file.trust, [0, 0, 0])
  assert.deepEqual(file.grudges, [0, 0, 0])
  assert.equal(finish(0, 20).reward, 2600)
  assert.deepEqual(file.trust, [0, 0, 2])
  assert.deepEqual(file.grudges, [1, 0, 0])
  assert.equal(finish(1, 28).reward, 3600)
  assert.deepEqual(file.trust, [1, 0, 1])
  assert.deepEqual(file.grudges, [0, 0, 0])
  assert.equal(finish(1, 26).reward, 1800)
  assert.equal(finish(0, 23).record, false)
  assert.equal(file.cash, 9300)
  assert.deepEqual(file.phones, old)
  assert.deepEqual(profile(file).endings, [0, 0, 0, 0, 2000, 2600])
})
test('saves reconstruct the chosen route and reject invalid or premature choices', () => {
  const file = complete(),
    g = new Game(),
    shift = new Game()
  beginPhone(g, file, 6)
  const saved = () => JSON.parse(JSON.stringify(snapshot(g, shift, file)))
  const bad = (fields) => {
    const s = saved()
    Object.assign(s.world.run, fields)
    assert.throws(() => recover(s))
  }
  bad({ deal: 1 })
  g.useCar()
  tickContract(g, 0.1)
  const { x, y } = task(g)
  Object.assign(g.p, { x, y })
  tickContract(g, 1)
  assert.ok(choosing(recover(saved()).game.contract))
  for (const deal of [2, '1', false, -1]) bad({ deal })
  bad({ phone: 0, deal: 0, step: 1 })
  bad({ phone: null, deal: 1, step: 1 })
  chooseDeal(g, 1)
  const resumed = recover(saved()).game
  assert.equal(task(resumed).mph, 50)
  assert.ok(!chooseDeal(resumed, 0))
  tickContract(resumed, 100)
  assert.ok(!resumed.contract.result.success)
  settle(file, resumed.contract)
  assert.equal(file.cash, 0)
})
