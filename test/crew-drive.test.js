import { districts } from '../src/turf.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { profile, settle, contracts } from '../src/dispatch.js'
import { bouts } from '../src/bouts.js'
import { backupTeam, radioDelay } from '../src/crew-drive.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { startGetaway } from '../src/pursuit.js'
import { startRaid } from '../src/boost.js'
import { goodwill } from '../src/reputation.js'

const up = new Set(['up']),
  idle = new Set(),
  brake = new Set(['brake']),
  dt = 1 / 90
function step(g, frames, keys = idle, done = () => false) {
  for (let n = 0; n < frames && !done(); n++) g.step(dt, keys)
}
function raw(g) {
  return JSON.parse(
    JSON.stringify(snapshot(g, null, profile({ ...g, cash: g.money }))),
  )
}
function midtown(wins = 2) {
  const f = profile(),
    g = new Game()
  for (let i = 0; i < wins; i++)
    settle(f, {
      i,
      job: contracts[i],
      result: { success: true, elapsed: 1350 },
    })
  g.grudges = f.grudges
  g.trust = f.trust
  g.radio = f.radio
  g.money = f.cash
  g.relocate({ ...bouts[2], a: 0 }, false)
  return g
}
test('real crew wins escalate traffic encounters and a moving car has room to pass', () => {
  const wary = midtown(1)
  step(wary, 290, up)
  assert.equal(wary.tail, null)
  assert.equal(wary.callBackup(), false)
  const hunting = midtown(3)
  step(hunting, 186, up)
  assert.equal(hunting.tail.cars.length, 2)
  const g = midtown()
  step(g, 186, up)
  assert.equal(g.tail.team, 1)
  assert.equal(g.tail.cars.length, 1)
  const cash = g.money
  let closest = Infinity
  for (let n = 0; n < 850 && g.tail; n++) {
    closest = Math.min(closest, dist(g.tail.cars[0], g.p))
    g.step(dt, up)
  }
  assert.ok(closest > 25 && closest < 40)
  assert.equal(g.money, cash)
  assert.equal(g.p.damage, 0)
  assert.equal(g.tail, null)
  assert.ok(g.tailReady > g.clock)
})
test('getting boxed in costs cash once and breaks the score streak after reload', () => {
  const g = midtown()
  step(g, 185, up)
  step(g, 420, brake, () => g.tail.pinned > 1.3)
  const state = raw(g),
    next = recover(state).game
  assert.ok(next.tail.pinned > 1.3)
  step(next, 300, brake)
  assert.equal(next.money, g.money - 125)
  assert.equal(next.tail, null)
  assert.equal(next.radio.multiplier, 1)
  assert.equal(next.heat, 0)
  step(next, 145, up)
  assert.equal(next.tail, null)
})
test('exiting beside a rival starts a street fight and leaves their parked car available', () => {
  const g = midtown()
  step(g, 185, up)
  step(g, 240, brake, () => g.p.speed < 10 && dist(g.p, g.tail.cars[0]) < 85)
  const car = g.tail.cars[0]
  g.useCar()
  g.step(dt, idle)
  assert.ok(g.p.onFoot && g.fight)
  assert.equal(g.tail, null)
  assert.equal(g.fight.team, 1)
  assert.ok(dist(g.fight.actors[0], car) < 23)
  const copy = recover(raw(g)).game
  const parked = copy.parked.find((c) => c.crew === 1)
  assert.ok(parked && dist(parked, car) < 1)
  assert.equal(parked.speed, 0)
  assert.equal(copy.fight.actors.length, 1)
  step(copy, 700, brake, () => !copy.fight)
  assert.equal(copy.grudges[1], 1)
})
test('trusted driver draws away a tail, restores the exact chase target and respects cooldown', () => {
  const g = midtown()
  step(g, 185, up)
  g.trust[0] = 3
  assert.equal(g.callBackup(), false)
  g.trust[0] = 4
  assert.equal(backupTeam(g), 0)
  assert.ok(g.callBackup())
  assert.equal(g.callBackup(), false)
  assert.ok(g.backupReady === g.clock + radioDelay)
  step(g, 440, brake, () => !!g.support?.mark)
  assert.equal(g.support.mark, g.tail.cars[0])
  const data = raw(g)
  const next = recover(data).game
  assert.equal(next.support.mark, next.tail.cars[0])
  assert.equal(next.support.left, g.support.left)
  const q = { ...next.support.car }
  step(next, 90, brake)
  assert.ok(dist(q, next.support.car) > 40)
  step(next, 90, brake)
  assert.ok(dist(next.p, next.support.mark) > 115)
  step(next, 250, brake)
  assert.equal(next.tail, null)
  assert.equal(next.support, null)
  assert.equal(next.money, g.money)
  assert.equal(next.backupReady, g.backupReady)
  assert.ok(next.backupReady > next.clock)
  next.alertPolice()
  next.step(dt, idle)
  assert.equal(next.callBackup(), false)
})
test('backup diverts one police car, while the other units and the helicopter stay on duty', () => {
  const g = new Game()
  g.trust[0] = 4
  assert.ok(startGetaway(g, 2))
  g.step(dt, up)
  assert.ok(g.callBackup())
  step(g, 340, up, () => !!g.support?.mark)
  assert.ok(g.police.includes(g.support.mark))
  const next = recover(raw(g)).game
  assert.ok(next.police.includes(next.support.mark))
  assert.ok(next.police.length > 1 && next.airUnit)
  assert.equal(next.heat, 5)
  step(next, 640, brake)
  assert.equal(next.getaway, null)
  assert.ok(!next.support)
})
test('a crew will not provide backup against its own recovery drivers', () => {
  const g = new Game()
  g.trust[1] = 5
  assert.ok(startRaid(g, 0))
  g.useCar()
  assert.equal(backupTeam(g), -1)
  g.trust[2] = 4
  assert.equal(backupTeam(g), 2)
  assert.ok(g.callBackup())
  step(g, 420, brake, () => !!g.support?.mark)
  assert.ok(g.boostRun?.hunters.includes(g.support?.mark))
  const copy = recover(raw(g)).game
  assert.equal(copy.support.mark, copy.boostRun.hunters[0])
  copy.useCar()
  assert.equal(copy.boostRun, null)
  assert.equal(recover(raw(copy)).game.support, null)
})
test('resuming a shift honors a new truce or district owner, and rejects corrupt chase data', () => {
  const g = midtown()
  step(g, 185, up)
  g.callBackup()
  step(g, 450, brake, () => !!g.support?.mark)
  const f = raw(g)
  goodwill(f, 1, 1)
  assert.equal(recover(f).game.tail, null)
  assert.equal(recover(f).game.support, null)
  const changed = raw(g)
  changed.turf.owners[2] = 0
  assert.equal(recover(changed).game.tail, null)
  for (const edit of [
    (d) => (d.tail.id = 14),
    (d) => (d.tail.pinned = -1),
    (d) => (d.tail.cars[0].crew = 0),
    (d) => (d.backup.mark = [0, 5]),
    (d) => (d.backup.left = 100),
    (d) => (d.backupReady = 190),
  ]) {
    const state = raw(g)
    edit(state.world.drivers)
    assert.throws(() => recover(state))
  }
})

test('hunting crews can send two drivers from separate approaches in all six districts', () => {
  for (const [id, d] of districts.entries()) {
    const g = new Game()
    g.grudges[d.owner] = 3
    // Drive the centre lane in Midtown and the right-hand lane downtown.
    const start = id < 3 ? { ...d.path[0], a: d.start.a } : d.start
    g.relocate(start, false)
    step(g, 225, up, () => !!g.tail)
    assert.equal(g.tail?.id, id, d.name)
    assert.equal(g.tail.cars.length, 2)
    const [a, b] = g.tail.cars
    assert.ok(dist(a, b) > 100)
    assert.equal(a.crew, d.owner)
    assert.equal(b.crew, d.owner)
    assert.ok(dist(a, g.p) > 230 && dist(b, g.p) > 230)
    g.visitPark(0)
    assert.equal(g.tail, null)
  }
})
