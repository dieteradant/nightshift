import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, constrain } from '../src/game.js'
import {
  lines,
  visitStop,
  atStop,
  takeWheel,
  boardBus,
  curb,
  streamBuses,
} from '../src/shuttle.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const dt = 1 / 90,
  keys = new Set()
function save(g) {
  return JSON.parse(JSON.stringify(snapshot(g, null, profile())))
}
function stop(line = 0) {
  const g = new Game()
  assert.ok(visitStop(g, line))
  const c = atStop(g).c
  g.traffic = [c]
  g.nextStream = 9999
  return g
}
function until(g, condition, limit = 500) {
  for (let i = 0; i < limit && !condition(); i++) g.step(dt, keys)
  assert.ok(condition())
}
test('all twelve curbs are walkable and the three neighborhoods spawn one bus apiece without ordering a ride', () => {
  for (const [i, line] of lines.entries()) {
    for (const q of line.stops) {
      const p = { ...curb(q), onFoot: true }
      assert.ok(constrain(p, 4, 4) && dist(p, curb(q)) < 0.01)
    }
    const g = new Game()
    g.visitCity({ ...curb(line.stops[2]), kind: 'street', name: line.name })
    g.step(dt, keys)
    streamBuses(g)
    const buses = g.traffic.filter((c) => c.localBus?.line === i)
    assert.equal(buses.length, 1)
    assert.equal(buses[0].servicePath, line.path)
    assert.ok(!g.shuttle)
  }
})
test('wait on the sidewalk, save, board without theft, step off and let the very same bus depart', () => {
  for (let i = 0; i < 3; i++) {
    let g = stop(i)
    g.useCar()
    assert.equal(g.waitingBus.line, i)
    g = recover(save(g)).game
    g.nextStream = 9999
    const c = atStop(g).c
    until(g, () => !!g.shuttle)
    assert.ok(!g.heat && !g.p.onFoot && g.shuttle.local)
    assert.equal(g.shuttle.car, c)
    assert.ok(!g.traffic.includes(c))
    g.useCar()
    assert.ok(g.p.onFoot && !g.shuttle && atStop(g)?.open)
    assert.equal(atStop(g).c, c)
    assert.equal(g.parked.length, 1)
    assert.equal(g.parked[0].style, 9)
    const start = { x: c.x, y: c.y }
    until(g, () => dist(c, start) > 50)
    assert.ok(!atStop(g).open)
    assert.equal(c.localBus.next, 1)
    assert.equal(g.money, 0)
  }
})
test('abandoning a stop, pressing F again or gaining heat cancels a wait', () => {
  for (const mode of ['walk', 'cancel', 'heat']) {
    const g = stop()
    g.useCar()
    if (mode === 'walk') g.p.x += 39
    if (mode === 'cancel') g.useCar()
    if (mode === 'heat') g.alertPolice('test')
    g.step(dt, keys)
    assert.ok(!g.waitingBus)
    until(g, () => g.traffic[0].localBus?.hold > 0)
    assert.ok(!g.shuttle && g.p.onFoot)
  }
})
test('a requested stop persists through a turning ride and drops the rider at the next curb', () => {
  let g = stop()
  g.useCar()
  until(g, () => g.shuttle?.car.turn?.distance > 4, 2000)
  g.useCar()
  const n = g.shuttle.car.turn.distance
  g = recover(save(g)).game
  g.nextStream = 9999
  assert.equal(g.shuttle.car.turn.distance, n)
  assert.ok(g.shuttle.requested && g.shuttle.local)
  until(g, () => g.p.onFoot, 2600)
  assert.equal(atStop(g).index, 1)
  assert.equal(atStop(g).c.localBus.next, 2)
  assert.equal(g.traffic.filter((c) => c.localBus).length, 1)
})
test('taking the wheel, direct ride and explicit car entry never duplicate a scheduled vehicle', () => {
  for (const option of ['drive', 'ride', 'enter']) {
    let g = stop()
    until(g, () => atStop(g).open)
    if (option === 'drive') {
      g.useCar()
      takeWheel(g)
      assert.ok(g.shuttle && !g.shuttle.local && !g.shuttle.car)
    } else if (option === 'ride') {
      assert.ok(boardBus(g, 0, true))
      assert.ok(!g.shuttle.local && g.shuttle.car)
    } else {
      g.useCar(true)
      assert.ok(!g.shuttle && !g.p.onFoot)
    }
    assert.equal(g.p.style, 15)
    g = recover(save(g)).game
    assert.ok(!g.traffic.some((c) => c.localBus))
  }
})
test('reject duplicate service, mismatched stops, impossible dwell and stale waits', () => {
  const g = stop()
  g.useCar()
  const clean = save(g)
  for (const patch of [
    { line: 1 },
    { next: 3 },
    { hold: 1 },
    { next: 5 },
    { line: 0.5 },
  ]) {
    const data = structuredClone(clean)
    Object.assign(data.world.street[0][20], patch)
    assert.throws(() => recover(data))
  }
  clean.world.waitingBus.index = 3
  assert.throws(() => recover(clean))
  delete clean.world.waitingBus
  clean.world.street.push(clean.world.street[0])
  assert.throws(() => recover(clean))
})
