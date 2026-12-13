import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  profile,
  beginChapter,
  settle,
  task,
  tickContract,
} from '../src/dispatch.js'
import {
  chapters,
  readyChapter,
  districtWins,
  cycleTarget,
  shiftRewards,
  timeLeft,
} from '../src/lights.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { along, span } from '../src/island.js'

const career = () =>
  profile({
    phones: [380, 0, 500, 0, 760, 0],
    bouts: [0, 1250, 0, 0, 0, 1000],
    turf: { records: [0, 0, 0, 2500] },
    lights: [3400, 4000],
  })
const start = (id) => {
  const g = new Game(),
    file = career()
  assert.ok(beginChapter(g, file, id))
  return g
}
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, new Game(), career())))
const hit = (g, i) => {
  const { x, y } = g.contract.job.steps[i]
  Object.assign(g.p, { x, y })
  tickContract(g, 0.1)
}
test('each district needs its own win, different activities combine and the campaign runs in order', () => {
  const f = career()
  assert.deepEqual(districtWins(f, 1), ['Bout'])
  assert.deepEqual(districtWins(f, 3), ['Race'])
  assert.deepEqual(districtWins(f, 4), ['Phone'])
  assert.ok(readyChapter(f, 2))
  const old = profile({ ...f, lights: undefined })
  assert.ok(readyChapter(old, 0))
  assert.ok(!readyChapter(old, 1))
  assert.ok(!beginChapter(new Game(), old, 2))
  const partial = profile({ ...f, bouts: [], lights: [100, 200, 300] })
  assert.deepEqual(partial.lights, [0, 0, 0])
  assert.ok(!beginChapter(new Game(), partial, 0))
  for (const bad of [false, null, 3, '0', -1])
    assert.ok(!beginChapter(new Game(), f, bad))
})
test('battery is idle before acceleration, drains at low speed, charges on a gate and fails at zero', () => {
  const g = start(0)
  for (let n = 0; n < 100; n++) g.step(1 / 90, new Set(['left']))
  assert.equal(g.contract.time, 0)
  tickContract(g, 4)
  assert.equal(g.contract.lights.charge, 2)
  g.p.speed = 180
  tickContract(g, 1)
  assert.equal(g.contract.lights.charge, 2.65)
  const h = recover(save(g)).game
  assert.equal(h.contract.lights.charge, 2.65)
  hit(h, 0)
  assert.equal(h.contract.lights.charge, 6)
  h.p.speed = 0
  tickContract(h, 6)
  assert.equal(h.contract.result.reason, 'Battery empty')
})
test('Switchboard accepts any order, adds time only once and keeps guide and clock across reload', () => {
  const g = start(1)
  assert.equal(timeLeft(g.contract), 45)
  cycleTarget(g)
  assert.equal(task(g).number, 2)
  hit(g, 4)
  assert.equal(g.contract.step, 1)
  assert.ok(Math.abs(timeLeft(g.contract) - 49.9) < 1e-6)
  hit(g, 4)
  assert.equal(g.contract.step, 1)
  const h = recover(save(g)).game
  assert.deepEqual(h.contract.lights, g.contract.lights)
  assert.equal(timeLeft(h.contract), timeLeft(g.contract))
  for (const i of [3, 0, 2, 5, 1]) hit(h, i)
  assert.equal(task(h), chapters[1].steps[6])
  hit(h, 6)
  assert.ok(h.contract.result.success)
  const late = start(1)
  tickContract(late, 45)
  assert.equal(late.contract.result.reason, 'Time ran out')
})
test('bridge targets allow one miss, update nitro and distinguish tunnels from the deck', () => {
  const g = start(2)
  function cross(game, mph) {
    const q = task(game)
    Object.assign(game.p, along(span, q.at + 1, 50), {
      speed: mph * 4,
      boost: 2,
    })
    tickContract(game, 0.1)
  }
  cross(g, 65)
  assert.equal(g.p.boost, 100)
  cross(g, 70)
  assert.equal(g.contract.lights.misses, 1)
  const h = recover(save(g)).game
  cross(h, 96)
  assert.equal(h.contract.result.reason, 'Two speed targets missed')
  const low = start(2)
  low.p.deck = false
  tickContract(low, 0.1)
  assert.equal(low.contract.result.reason, 'Left the bridge')
})
test('finishing pays once, replays retain the best time and permanent rewards start on a fresh shift', () => {
  const f = career()
  for (const n of [0, 1]) {
    const g = start(2)
    for (const q of chapters[2].steps) {
      Object.assign(g.p, along(span, q.at + 2, 50), { speed: q.low * 4 })
      tickContract(g, n ? 4 : 3)
    }
    assert.ok(g.contract.result.success)
    settle(f, g.contract)
    settle(f, g.contract)
    assert.equal(f.cash, n ? 9000 : 6000)
    assert.equal(f.lights[2], 2100)
    assert.equal(f.trust[2], n ? 3 : 2)
    assert.equal(g.vitals.lives, 3)
  }
  const next = new Game()
  shiftRewards(next, profile(f))
  assert.equal(next.power.left, 3)
  assert.equal(next.vitals.armor, 50)
  assert.equal(next.vitals.lives, 4)
})
test('invalid chapter saves cannot bypass district wins or forge switch progress and battery levels', () => {
  const s = save(start(1))
  for (const change of [
    { phone: 2 },
    { i: 0 },
    { step: 2 },
    { time: 46 },
    { lights: { on: 0, target: 6 } },
    { lights: { on: -1, target: 0 } },
    { chapter: 99 },
  ]) {
    const bad = structuredClone(s)
    Object.assign(bad.world.run, change)
    assert.throws(() => recover(bad))
  }
  s.turf.records[3] = 0
  assert.throws(() => recover(s))
  const other = save(start(0))
  other.world.run.lights.charge = 7
  assert.throws(() => recover(other))
})
