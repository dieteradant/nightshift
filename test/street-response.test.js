import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { visitTheft, endScene, keepBag, visitScene } from '../src/encounters.js'
import { canReport, reportTheft, assistTick } from '../src/street-response.js'
import { canBrake } from '../src/traffic-patrol.js'
import { phaseAt } from '../src/signals.js'
import { driveSegment } from '../src/avenues.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, profile({ cash: g.money }))))
const reload = (g) => recover(save(g)).game
const keys = new Set(['boost'])
const dt = 1 / 90
function run(g, until, n = 650) {
  for (let f = 0; f < n && !until(); f++) g.step(dt, keys)
  assert.ok(until())
}
const state = (g) => g.encounters.active?.response
function call(id) {
  const g = new Game()
  assert.ok(visitTheft(g, id))
  assert.equal(reportTheft(g), false)
  run(g, () => g.encounters.active.stage === 'drive')
  return g
}
function held(g) {
  run(g, () => state(g)?.phase === 'held')
  const { unit } = state(g),
    car = g.encounters.active.car
  assert.ok(canBrake(unit) && canBrake(car))
  assert.ok(dist(unit, car) > 42 && dist(unit, car) < 97)
  assert.ok(unit.beacon)
  return unit
}
test('report on Canal Street keeps one real cruiser through pursuit, stop, reload and payout', () => {
  let g = call(3)
  assert.ok(canReport(g))
  assert.ok(reportTheft(g))
  assert.ok(!reportTheft(g))
  const first = state(g).unit
  assert.ok(g.traffic.includes(first))
  g = reload(g)
  assert.equal(state(g).unit.s, first.s)
  held(g)
  g = reload(g)
  const { unit } = state(g)
  assert.ok(g.traffic.includes(unit))
  assert.equal(g.traffic.filter((c) => c.beacon).length, 1)
  run(g, () => !g.encounters.active, 1100)
  assert.equal(g.money, 100)
  assert.equal(g.heat, 0)
  assert.equal(g.encounters.recovered, 0)
  assert.ok(!unit.beacon)
  assert.equal(g.traffic.filter((c) => c === unit).length, 1)
  g.step(dt, keys)
  assert.equal(g.money, 100)
})
test('Broadway patrol witnesses the theft without a report or automatic cash award', () => {
  const g = call(2)
  const unit = held(g)
  assert.equal(state(g).reported, false)
  assert.ok(!canReport(g))
  state(g).time = 11.99
  g.step(dt, keys)
  assert.ok(!g.encounters.active && !unit.beacon)
  assert.equal(g.money, 0)
})
test('personal recovery and keeping a stopped car release patrol without a tip', () => {
  const g = call(4)
  reportTheft(g)
  const unit = held(g)
  g.takeCar(g.encounters.active.car)
  assert.equal(g.encounters.active.stage, 'return')
  assert.ok(!state(g) && !unit.beacon)
  assert.ok(keepBag(g))
  assert.equal(g.money, 0)
  assert.equal(g.heat, 1)
})
test('cancellation, carjacking and invalid cruiser references', () => {
  const g = call(3)
  reportTheft(g)
  const data = save(g)
  const unit = state(g).unit
  endScene(g)
  assert.ok(!unit.beacon)
  const h = recover(data).game
  h.takeCar(state(h).unit)
  assert.ok(h.heat && !state(h) && !canReport(h))
  const r = data.world.encounters.active
  r.response.index = r.car.index
  assert.throws(() => recover(data))
  delete r.response
  assert.ok(canReport(recover(data).game))
})
test('reported Wall Street getaway and patrol follow connected curves, obey red lights and keep their heading through turns', () => {
  const g = call(0)
  const r = g.encounters.active
  reportTheft(g)
  const u = state(g).unit
  assert.notEqual(u.segment, r.car.segment)
  const cars = [r.car, u]
  let stops = 0,
    turns = 0
  for (let n = 0; n < 3800 && state(g)?.phase === 'trail'; n++) {
    g.clock += dt
    r.elapsed += dt
    for (const c of cars) {
      const { x, y, a, segment, turn } = c
      const committed = turn?.committed
      driveSegment(c, dt, g.p, g.clock, cars, [], [u])
      if (!committed && turn?.light && phaseAt(turn.light, g.clock) === 'red') {
        assert.ok(!turn.committed)
        if (c === u && c.speed === 0) stops++
      }
      if (c === u && segment !== c.segment) {
        assert.equal(turn.next, c.segment)
        turns++
      }
      assert.ok(Math.abs(Math.hypot(c.x - x, c.y - y) - c.speed * dt) < 0.01)
      assert.ok(Math.cos(c.a - a) > 0.998)
    }
    assistTick(g, r, dt, endScene)
  }
  assert.ok(stops > 90)
  assert.ok(turns >= 2)
})
test('a bag can still be grabbed from a reported getaway, releasing the patrol', () => {
  const g = new Game()
  assert.ok(visitScene(g, 2))
  const r = g.encounters.active
  run(g, () => r.stage === 'drive', 1020)
  reportTheft(g)
  const { unit } = state(g)
  const c = r.car
  Object.assign(g.p, {
    x: c.x + 22 * Math.cos(c.a),
    y: c.y + 22 * Math.sin(c.a),
  })
  g.step(dt, new Set(['brake']))
  assert.equal(r.stage, 'return')
  assert.ok(!unit.beacon && !r.response)
  assert.equal(g.money, 0)
})
