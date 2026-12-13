import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { profile, settle, endContract, tickContract } from '../src/dispatch.js'
import {
  districts,
  localDistrict,
  eligible,
  beginRace,
  applyControl,
  offerCar,
  crewService,
  leadMeters,
} from '../src/turf.js'
import { snapshot, recover } from '../src/checkpoint.js'

const save = (g, f, shift = null) =>
  JSON.parse(JSON.stringify(snapshot(g, shift, f)))
const go = new Set(['up'])
function win(f, id, team, time = 27) {
  const g = new Game()
  assert.ok(beginRace(g, f, id, team))
  g.contract.time = time
  endContract(g)
  settle(f, g.contract)
  return g.contract
}
test('first wins change traffic, unlock tougher courses and update trust only once', () => {
  const f = profile({ trust: [0, 2, 0] })
  assert.ok(!eligible(f, 4, 0))
  assert.ok(!eligible(f, 2, 1))
  const g = new Game()
  const run = win(f, 2, 0)
  assert.ok(eligible(f, 4, 0))
  assert.deepEqual(f.trust, [2, 1, 0])
  assert.equal(f.cash, 900)
  settle(f, run)
  assert.equal(f.cash, 900)
  applyControl(g, f.turf)
  const cars = g.traffic.filter((c) => c.crew != null && localDistrict(c) === 2)
  assert.ok(cars.length && cars.every((c) => c.crew === 0))
  const h = recover(save(g, f)).game
  assert.deepEqual(h.turf, f.turf)
  assert.equal(h.traffic.find((c) => c.spawnId === cars[0].spawnId).crew, 0)
  const replay = win(f, 2, 1, 29)
  assert.equal(replay.result.reward, 450)
  assert.equal(f.turf.records[2], 2700)
  assert.deepEqual(f.trust, [1, 2, 0])
  assert.equal(f.turf.owners[2], 1)
})
test('holding all districts earns a one-time bonus per crew, including after reload', () => {
  const f = profile()
  for (const id of [2, 3, 4]) win(f, id, 0)
  assert.equal(win(f, 5, 0).result.reward, 4500)
  assert.deepEqual(f.turf.crowns, [true, false, false])
  const h = profile(JSON.parse(JSON.stringify(f)))
  win(h, 0, 1)
  assert.equal(win(h, 0, 0).result.reward, districts[0].pay / 2)
  assert.ok(h.turf.owners.every((n) => n === 0))
})
test('every racing line and loan spot stays clear of buildings, park barriers and water', () => {
  for (const [id, d] of districts.entries()) {
    function check(q) {
      const p = { ...q }
      assert.ok(
        constrain(p) && dist(q, p) < 0.01,
        d.name + ' ' + q.x + ' ' + q.y,
      )
    }
    check(d.pit)
    check(d.start)
    assert.equal(localDistrict(d.pit), id)
    for (let i = 1; i < d.line.length; i++) {
      const a = d.line[i - 1],
        b = d.line[i]
      for (let s = 0; s < b.s - a.s; s += 6) {
        const t = s / (b.s - a.s)
        check({
          x: a.x + t * (b.x - a.x),
          y: a.y + t * (b.y - a.y),
          a: Math.atan2(b.x - a.x, a.y - b.y),
        })
      }
    }
  }
})
test('every grid waits for throttle, races resume alongside the underlying shift, losses do not pay', () => {
  for (const [id, d] of districts.entries()) {
    const f = profile({ trust: [3, 3, 3] }),
      team = (d.owner + 1) % 3
    const g = new Game(),
      shift = new Game()
    shift.stop = 1
    shift.p.damage = 33
    assert.ok(beginRace(g, f, id, team))
    g.step(0.1, new Set(['left']))
    assert.equal(g.clock, 0)
    assert.equal(g.contract.started, false)
    for (let n = 0; n < 100; n++) g.step(1 / 90, go)
    assert.ok(g.rival.s > 0)
    const data = save(g, f, shift)
    const h = recover(data)
    assert.equal(h.shift.stop, 1)
    assert.equal(h.shift.p.damage, 33)
    assert.equal(h.game.contract.job.turf, id)
    assert.equal(h.game.rival.s, g.rival.s)
    assert.equal(leadMeters(g), leadMeters(h.game))
    assert.equal(h.game.goal, d.steps[0])
    h.game.traffic = []
    h.game.p.x = -5000
    for (let n = 0; n < 5000 && !h.game.contract.result; n++)
      tickContract(h.game, 1 / 90)
    settle(h.career, h.game.contract)
    assert.equal(
      h.game.contract.result.reason,
      'The district driver finished first',
    )
    assert.deepEqual(h.career, f)
    data.world.rival.s = 1e8
    assert.throws(() => recover(data))
  }
})
test('the last gate alone does not win a race and exiting forfeits the challenge', () => {
  const f = profile(),
    g = new Game()
  assert.ok(beginRace(g, f, 1, 1))
  const q = g.contract.job.steps.at(-1)
  g.p.x = q.x
  g.p.y = q.y
  g.step(1 / 90, go)
  assert.ok(!g.contract.result)
  assert.equal(g.contract.step, 0)
  g.useCar()
  assert.ok(g.contract.result && !g.contract.result.success)
})
test('free repairs require local trust, an uninterrupted stop and no active pursuit', () => {
  let g = new Game()
  const f = profile()
  Object.assign(g.p, districts[2].pit, { damage: 75, boost: 10 })
  crewService(g, 2)
  assert.equal(g.p.damage, 75)
  g.trust = f.trust
  g.trust[1] = 2
  g.heat = 1
  crewService(g, 2)
  assert.equal(g.p.damage, 75)
  g.heat = 0
  crewService(g, 0.8)
  g.p.speed = 40
  crewService(g, 1)
  g.p.speed = 0
  crewService(g, 0.7)
  assert.equal(g.p.damage, 75)
  g = recover(save(g, f)).game
  crewService(g, 0.51)
  assert.equal(g.p.damage, 50)
  assert.equal(g.p.boost, 100)
  g = recover(save(g, f)).game
  crewService(g, 2)
  assert.equal(g.p.damage, 50)
  g.clock += 91
  g.trust[1] = 4
  crewService(g, 1.3)
  assert.equal(g.p.damage, 0)
})
test('crew loaners respect traffic, retain paint after parking and do not start a boost run', () => {
  const f = profile(),
    g = new Game()
  g.trust = f.trust
  g.relocate(districts[2].pit, true)
  g.traffic = []
  assert.ok(!offerCar(g))
  g.trust[1] = 4
  g.parked.push({ ...districts[2].pit, style: 1 })
  assert.ok(!offerCar(g))
  g.parked = []
  assert.ok(offerCar(g))
  g.useCar()
  assert.equal(g.p.crewLoan, 1)
  assert.ok(!g.boostRun && !g.p.onFoot)
  g.useCar()
  assert.ok(g.p.onFoot)
  assert.ok(!offerCar(g))
  const h = recover(save(g, f)).game
  h.useCar()
  assert.equal(h.p.crewLoan, 1)
  assert.ok(!h.boostRun)
  h.useCar()
  h.clock += 91
  h.useCar()
  assert.equal(h.parked.length, 0)
})
