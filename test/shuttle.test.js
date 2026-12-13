import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  lines,
  boardBus,
  nextStop,
  takeWheel,
  tickBus,
} from '../src/shuttle.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { signalAt, phaseAt } from '../src/signals.js'
import { wallContact } from '../src/lots.js'

const dt = 1 / 90,
  keys = new Set()
function board(i = 0, ride = true) {
  const g = new Game()
  g.stop = 1
  g.elapsed = 8
  assert.ok(boardBus(g, i, ride))
  assert.equal(g.parked.length, 1)
  assert.equal(g.parked[0].style, 9)
  assert.equal(g.p.style, 15)
  // Isolate the service vehicle. The live-traffic drive script checks full loops.
  g.traffic = []
  g.nextStream = 9999
  return g
}
function save(g) {
  return JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
}
test('all downtown lines use connected lanes, brake at red and board at every curb', () => {
  for (const [i, line] of lines.entries()) {
    const g = board(i)
    let count = 0,
      sawRed = false
    for (let n = 0; n < 11500 && count < 4; n++) {
      const c = g.shuttle.car,
        prev = c.turn,
        was = prev?.committed,
        x = c.x,
        y = c.y,
        next = g.shuttle.next
      g.step(dt, keys)
      assert.ok(Math.hypot(c.x - x, c.y - y) < 1.2)
      if (prev?.light && !was && prev.committed)
        assert.notEqual(phaseAt(prev.light, g.clock), 'red')
      if (
        c.turn?.light &&
        phaseAt(c.turn.light, g.clock) === 'red' &&
        !c.speed &&
        !g.shuttle.hold
      )
        sawRed = true
      assert.ok(!wallContact(c, 10, 24))
      if (g.shuttle.next !== next) {
        const q = line.stops[next]
        assert.equal(c.segment, q.road)
        assert.ok(Math.hypot(c.x - q.x, c.y - q.y) < 0.1)
        assert.equal(g.p.speed, 0)
        count++
      }
    }
    assert.equal(count, 4)
    assert.ok(sawRed)
    assert.equal(g.elapsed, 8)
    assert.equal(g.money, 0)
  }
})
test('request a stop and reload mid-turn without a lane change or duplicate bus', () => {
  const g = board()
  for (let n = 0; n < 2000 && !(g.shuttle.car.turn?.distance > 12); n++)
    g.step(dt, keys)
  assert.ok(g.shuttle.car.turn?.committed)
  g.useCar()
  const state = save(g)
  const restored = recover(state).game
  assert.ok(restored.shuttle.requested)
  for (let n = 0; n < 1100 && !g.p.onFoot; n++) {
    g.step(dt, keys)
    restored.step(dt, keys)
    assert.equal(g.p.x, restored.p.x)
    assert.equal(g.p.y, restored.p.y)
  }
  assert.ok(restored.p.onFoot)
  assert.equal(restored.shuttle, null)
  assert.equal(restored.parked.filter((p) => p.style === 15).length, 1)
  restored.useCar(true)
  assert.equal(restored.p.style, 15)
  assert.ok(!restored.p.onFoot)
  state.world.shuttle.line = 2
  assert.throws(() => recover(state))
})
test('take over in motion, cancel the request, steer and leave the bus', () => {
  const g = board(1)
  for (let i = 0; i < 1300 && g.p.speed < 22; i++) g.step(dt, keys)
  g.useCar()
  assert.ok(g.shuttle.requested)
  const x = g.p.x,
    y = g.p.y,
    a = g.p.a
  assert.ok(g.p.speed > 20)
  takeWheel(g)
  assert.equal(g.shuttle.requested, false)
  assert.equal(g.shuttle.car, null)
  const turn = new Set(['right', 'up'])
  for (let n = 0; n < 16; n++) g.step(dt, turn)
  assert.notEqual(g.p.a, a)
  assert.ok(Math.hypot(x - g.p.x, y - g.p.y) > 3)
  g.useCar()
  for (let n = 0; n < 200 && !g.p.onFoot; n++) g.step(dt, keys)
  assert.ok(g.p.onFoot)
  assert.equal(g.shuttle, null)
})
test('driver earns fares once per stop and a single completion bonus across a save', () => {
  let g = board(2, false)
  const line = lines[2]
  const goal = nextStop(g.shuttle)
  Object.assign(g.p, { x: goal.x, y: goal.y, speed: 30 })
  for (let n = 0; n < 200; n++) tickBus(g, dt)
  assert.equal(g.money, 0)
  let cash = 0
  for (let i = 0; i < 4; i++) {
    const q = nextStop(g.shuttle)
    Object.assign(g.p, { x: q.x, y: q.y, a: q.a, speed: 0 })
    for (let n = 0; n < 100; n++) tickBus(g, dt)
    assert.equal(g.money, cash)
    if (i === 2) g = recover(save(g)).game
    for (let n = 0; n < 200; n++) tickBus(g, dt)
    cash += line.stops[i].riders * 25 + (i === 3 ? 250 : 0)
    assert.equal(g.money, cash)
  }
  assert.equal(g.shuttle, null)
  assert.equal(g.p.style, 15)
  assert.ok(g.radio.score > cash)
})
test('stops clear the signal gate and refuse to overwrite a busy shift', () => {
  for (const route of lines)
    for (const { d, s, road } of route.stops)
      assert.ok((signalAt(road, d).bar - s) * d > 26)
  const g = new Game()
  g.heat = 1
  assert.equal(boardBus(g, 1, true), false)
  assert.equal(g.p.style, 9)
  assert.equal(g.parked.length, 0)
})
