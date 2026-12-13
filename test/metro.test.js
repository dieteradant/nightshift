import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { stations } from '../src/places.js'
import {
  boardLocal,
  departures,
  requestPlatform,
  railAction,
  trainMotion,
  selectExit,
  takeControls,
  mailTarget,
} from '../src/rail.js'
import { approach, spanOf, cabCommand, canTakeOver } from '../src/metro.js'
import { profile } from '../src/dispatch.js'
import { recover, snapshot } from '../src/checkpoint.js'

function start(driving = true) {
  const g = new Game()
  g.visitCity(stations[0])
  g.useCar()
  assert.ok(boardLocal(g, 2, 1, driving))
  return g
}
function run(g, t, ...actions) {
  const keys = new Set(actions)
  for (let i = 0; i < Math.round(90 * t); i++) g.step(1 / 90, keys)
}
function raw(g) {
  return JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
}
function reload(g) {
  return recover(raw(g)).game
}
function arrive(g) {
  for (let f = 0; f < 2500 && !approach(g.room).aligned; f++) {
    const { offset } = approach(g.room)
    run(g, 1 / 90, g.room.local.cab.assist || offset <= 1 ? 'down' : 'up')
  }
  assert.equal(cabCommand(g.room), 'Open doors')
}
test('driving departures cover every line and direction without exposing them in jobs', () => {
  let n = 0
  for (const station of stations)
    for (const { line, dir } of departures(station)) {
      const g = new Game()
      g.visitCity(station)
      g.useCar()
      g.contract = {}
      assert.equal(boardLocal(g, line, dir, true), false)
      g.contract = null
      assert.ok(boardLocal(g, line, dir, true))
      assert.ok(spanOf(g.room.local) >= 240)
      assert.ok(!mailTarget(g.room.local))
      n++
    }
  assert.equal(n, 38)
})
test('take over in the front coach without resetting motion or abandoning a parcel', () => {
  const g = start(false)
  assert.ok(!takeControls(g))
  run(g, 5, 'boost', 'right')
  assert.ok(canTakeOver(g.room))
  const before = trainMotion(g.room)
  assert.ok(takeControls(g))
  assert.deepEqual(trainMotion(g.room), before)
  assert.ok(!takeControls(g))
  const h = reload(g)
  arrive(h)
  h.useCar()
  assert.equal(h.money, 230)
  const mail = start(false)
  mail.useCar()
  run(mail, 5, 'boost', 'right')
  assert.ok(!takeControls(mail))
  assert.equal(mail.room.local.parcel, 1)
})
test('no departure timer before throttle, coasting and braking differ, doors require alignment', () => {
  const g = start()
  run(g, 30)
  assert.equal(g.room.elapsed, 0)
  g.useCar()
  assert.equal(g.room.local.phase, 'ride')
  run(g, 2, 'up')
  const { cab } = g.room.local
  const v = cab.speed
  assert.ok(v > 8 && v < 10)
  run(g, 1)
  assert.ok(cab.speed < v && cab.speed > v - 1)
  run(g, 3, 'brake')
  assert.equal(cab.speed, 0)
  assert.ok(!approach(g.room).aligned)
  railAction(g)
  assert.equal(g.money, 0)
})
test('an accurate stop pays once, saves at platform, and restarts the schedule for the next run', () => {
  const g = start()
  let cues = 0
  g.onEvent = (event) => {
    if (event === 'brakeCue') cues++
  }
  arrive(g)
  assert.equal(cues, 1)
  g.useCar()
  const h = reload(g)
  assert.equal(h.money, 230)
  assert.equal(h.room.local.phase, 'stop')
  assert.equal(h.room.place, stations[4])
  run(h, 6)
  assert.equal(h.room.local.phase, 'ride')
  assert.equal(h.room.elapsed, 0)
  assert.equal(h.room.to, stations[5])
  assert.equal(h.room.local.cab.served, 1)
  h.useCar()
  assert.equal(h.money, 230)
  assert.ok(selectExit(h, 2))
  arrive(h)
  h.useCar()
  run(h, 4.1)
  assert.ok(!h.room.local && !h.room.to)
  assert.equal(h.room.place, stations[5])
  assert.equal(h.money, 460)
})
test('overshooting requires reversing, persists across saves and forfeits the precision bonus', () => {
  let g = start()
  run(g, 22, 'up')
  assert.ok(approach(g.room).gap < -6)
  assert.equal(cabCommand(g.room), 'Hold brake to reverse')
  g.useCar()
  assert.equal(g.money, 0)
  run(g, 2, 'down')
  assert.equal(cabCommand(g.room), 'Reversing')
  g = reload(g)
  run(g, 12, 'down')
  assert.ok(approach(g.room).aligned)
  g.useCar()
  assert.equal(g.money, 120)
  assert.equal(g.room.local.cab.earnings, 120)
})
test('handing control back before departure, in motion or after missing the stop exits without a fare', () => {
  for (const t of [0, 5, 12, 16, 23]) {
    const g = start()
    run(g, t, 'up')
    requestPlatform(g)
    const h = reload(g)
    assert.ok(h.room.local.cab.auto)
    assert.equal(selectExit(h, 2), false)
    run(h, 37)
    assert.equal(h.room.place, stations[4])
    assert.ok(!h.room.to && !h.room.local)
    assert.equal(h.money, 0)
  }
})
test('invalid cab progress and fabricated earnings fail save validation', () => {
  const g = start()
  run(g, 1, 'up')
  for (const patch of [
    { speed: -3 },
    { speed: 60 },
    { position: -2 },
    { position: 600 },
    { auto: 'yes' },
    { served: 1 },
    { earnings: 10 },
    { assist: 200 },
  ]) {
    const data = raw(g)
    Object.assign(data.world.room.local.cab, patch)
    assert.throws(() => recover(data))
  }
})
