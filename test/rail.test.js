import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, dist } from '../src/game.js'
import { stations } from '../src/places.js'
import { board } from '../src/inside.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import {
  locals,
  boardLocal,
  departures,
  mailTarget,
  inReach,
  requestPlatform,
  selectExit,
  trainMotion,
} from '../src/rail.js'

const dt = 1 / 90
function step(g, seconds, ...actions) {
  const keys = new Set(actions)
  for (let i = 0; i < Math.round(90 * seconds); i++) g.step(dt, keys)
}
function platform(id = 0) {
  const g = new Game()
  g.visitCity(stations[id])
  g.useCar()
  assert.equal(g.room.place, stations[id])
  return g
}
function west() {
  const g = platform()
  assert.ok(boardLocal(g, 0, 1))
  return g
}
function save(g) {
  return JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
}

test('all stations offer services in valid directions, direct trains still work during a job', () => {
  let count = 0
  for (const [id, s] of stations.entries()) {
    const routes = departures(s)
    assert.ok(routes.length > 0)
    for (const { line, dir, terminal } of routes) {
      const g = platform(id)
      assert.ok(boardLocal(g, line, dir))
      assert.notEqual(s, terminal)
      assert.equal(
        g.room.to,
        stations[locals[line].stops[locals[line].stops.indexOf(id) + dir]],
      )
      assert.ok(!boardLocal(g, line, dir))
      count++
    }
  }
  assert.equal(count, 38)
  const g = platform()
  assert.equal(boardLocal(g, 1, 1), false)
  g.contract = { job: {} }
  assert.equal(boardLocal(g, 0, 1), false)
  board(g, 8)
  assert.equal(g.room.to, stations[8])
})

test('train acceleration and deceleration match the scrolling scenery at both platforms', () => {
  const g = west()
  const room = g.room
  assert.deepEqual(trainMotion(room), { speed: 0, offset: 0 })
  step(g, 1.5)
  assert.ok(Math.abs(trainMotion(room).speed - 0.5) < 0.001)
  step(g, 7.99)
  const a = trainMotion(room)
  step(g, 0.02)
  const b = trainMotion(room)
  assert.equal(a.speed, 1)
  assert.ok(Math.abs(b.offset - a.offset - 520 * dt * 2) < 0.001)
  step(g, 7.99)
  assert.ok(Math.abs(trainMotion(room).speed - 0.5) < 0.02)
  step(g, 1.6)
  assert.equal(room.local.phase, 'stop')
  assert.deepEqual(trainMotion(room), { speed: 0, offset: 0 })
})

test('seats and bulkheads stop walking while the gangway connects the three cars', () => {
  const g = west(),
    a = g.room.actor
  step(g, 0.65, 'up')
  assert.ok(a.y >= -34 && a.y < -33)
  step(g, 2, 'right')
  assert.ok(a.x < 110)
  step(g, 0.47, 'down')
  step(g, 6, 'right', 'boost')
  assert.ok(a.x > 590 && a.x <= 592)
  step(g, 11, 'left', 'boost')
  assert.ok(a.x < -590 && a.x >= -592)
})

test('requesting and cancelling a stop, leaving after a reload and returning to the original car', () => {
  const g = west()
  requestPlatform(g)
  requestPlatform(g)
  step(g, 19.5)
  assert.equal(g.room.place, stations[3])
  assert.equal(g.room.local.phase, 'stop')
  const h = recover(save(g)).game
  step(h, 4)
  assert.equal(h.room.to, stations[6])
  requestPlatform(h)
  const saved = recover(save(h)).game
  saved.visitPark()
  saved.visitCity(stations[5])
  step(saved, 20)
  assert.equal(saved.room.place, stations[6])
  assert.ok(!saved.room.local && !saved.room.to)
  assert.equal(saved.money, 0)
  saved.useCar()
  saved.visitPark()
  assert.ok(saved.p.onFoot)
  assert.ok(dist(saved.p, saved.parked[0]) < 64)
  saved.useCar()
  assert.ok(!saved.p.onFoot)
})

test('handing over a parcel pays once, a late arrival clears the streak and the next leg still works', () => {
  const g = west()
  g.useCar()
  g.useCar()
  assert.equal(g.room.local.parcel, 1)
  step(g, 5.67, 'right')
  assert.ok(inReach(g.room.actor, mailTarget(g.room.local)))
  step(g, 9)
  g.useCar()
  assert.equal(g.money, 95)
  const h = recover(save(g)).game
  assert.equal(h.room.local.combo, 1)
  h.useCar()
  h.useCar()
  assert.equal(h.money, 95)
  step(h, 8.5)
  assert.equal(h.room.local.phase, 'ride')
  step(h, 1.16, 'left')
  assert.ok(!inReach(h.room.actor, mailTarget(h.room.local)))
  step(h, 0.34, 'down')
  h.useCar()
  assert.equal(h.room.local.parcel, 1)
  step(h, 18)
  assert.equal(h.room.local.combo, 0)
  assert.equal(h.room.local.parcel, 0)
  assert.equal(h.room.local.done, 1)
  assert.equal(h.money, 95)
  h.useCar()
  assert.equal(h.room.place, stations[6])
  assert.ok(!h.room.to)
  board(h, 8)
  step(h, 3.3)
  assert.equal(h.room.place, stations[8])
})

test('the last station always lets passengers off, even with no mail collected', () => {
  const g = platform(0)
  assert.ok(boardLocal(g, 0, -1))
  requestPlatform(g)
  assert.equal(g.room.local.exit, null)
  step(g, 20.2)
  assert.equal(g.room.place, stations[1])
  assert.equal(g.money, 0)
  assert.ok(!g.room.local)
})
test('invalid onboard positions, destinations and duplicate payments are rejected on load', () => {
  const g = west()
  for (const edit of [
    (r) => (r.actor.y = 123),
    (r) => (r.to = 16),
    (r) => (r.local.line = 99),
    (r) => (r.local.done = 1),
    (r) => (r.local.parcel = 2),
    (r) => (r.local.index = 100),
    (r) => (r.local.cash = 500),
    (r) => (r.elapsed = 60),
  ]) {
    const data = save(g)
    edit(data.world.room)
    assert.throws(() => recover(data))
  }
})
test('a later stop selection survives intermediate platforms in either direction', () => {
  for (const dir of [1, -1]) {
    const g = platform(6)
    assert.ok(boardLocal(g, 0, dir))
    const r = g.room.local
    assert.equal(selectExit(g, r.index - dir), false)
    assert.equal(selectExit(g, 99), false)
    const destination = r.index + dir * 2
    assert.ok(selectExit(g, destination))
    step(g, 19.5)
    const h = recover(save(g)).game
    assert.equal(h.room.local.exit, destination)
    step(h, 24)
    assert.equal(h.room.place, stations[locals[0].stops[destination]])
    assert.ok(!h.room.local)
  }
})
