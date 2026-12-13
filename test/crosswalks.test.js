import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { along, roads } from '../src/island.js'
import { sights } from '../src/places.js'
import { signalAt, phaseAt, crossing } from '../src/signals.js'
import { lane, driveSegment } from '../src/avenues.js'
import {
  stepCrosswalks,
  crossingPeople,
  crossingBusy,
} from '../src/crosswalks.js'
import { updateContacts, warnWalkers } from '../src/walkers.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const wall = roads[139],
  hanover = roads[4332]
const view = { ...wall.end, w: 400, h: 400 }
const key = hanover.id * 2
const dt = 1 / 90
function downtown() {
  const g = new Game()
  g.visitCity(sights.find((q) => q.name === 'Financial District'))
  g.p.x -= 260
  g.clock = 6.6
  return g
}
function poses(g) {
  const people = []
  crossingPeople(g.crosswalks, view, g.clock, (x, y, a, s, id, scale, k) =>
    people.push({ x, y, a, s, id, k }),
  )
  return people
}
function firstPerson(g) {
  return poses(g).find((q) => q.id === 1200000 + key * 4)
}
test('Hanover pedestrians use the stripe only on red, then stay on the opposite sidewalk', () => {
  const g = downtown()
  stepCrosswalks(g, null, [], [])
  const group = g.crosswalks.get(key)
  assert.equal(group.start, g.clock)
  const { light, center, duration: total } = group.path
  const start = firstPerson(g)
  for (let i = 0; i < 60; i++) {
    g.clock += total / 60
    stepCrosswalks(g, null, [], [])
    assert.equal(phaseAt(light, g.clock), 'red')
    const p = firstPerson(g)
    const distance =
      (p.x - center.x) * hanover.dx + (p.y - center.y) * hanover.dy
    assert.ok(Math.abs(distance) < 0.001)
  }
  g.clock += 0.2
  stepCrosswalks(g, null, [], [])
  assert.equal(group.start, null)
  const end = firstPerson(g)
  assert.ok(Math.hypot(start.x - end.x, start.y - end.y) > 2 * hanover.w + 20)
  assert.equal(start.id, end.id)
})
test('green turns yield at the bar to pedestrians and resume on the same green', () => {
  const g = downtown()
  const light = signalAt(wall, 1)
  const s = light.bar - 26
  const c = {
    ...along(wall, s, lane(wall, 1)),
    segment: wall,
    s,
    d: 1,
    speed: 0,
    pace: 95,
    choose: () => 0,
  }
  stepCrosswalks(g, null, [c], [])
  assert.equal(g.crosswalks.get(key).start, g.clock)
  for (let n = 0; n < 660 && c.segment === wall; n++) {
    g.clock += dt
    stepCrosswalks(g, null, [c], [])
    driveSegment(c, dt, g.p, g.clock, [c], [], [], false, g.crosswalks)
    if (c.turn?.committed && c.turn.distance === 0) {
      assert.equal(phaseAt(light, g.clock), 'green')
      assert.ok(g.clock >= 6.6 + g.crosswalks.get(key).path.clearAfter)
    }
    if (n === 100) {
      assert.equal(phaseAt(light, g.clock), 'green')
      assert.equal(c.turn.next.id, hanover.id)
      assert.equal(c.speed, 0)
      assert.equal(c.s, s)
      assert.equal(c.turn.committed, false)
    }
  }
  assert.equal(c.segment.id, hanover.id)
})
test('a stopped car or a committed turn prevents a walk phase, a raised car does not', () => {
  const g = downtown()
  const q = along(hanover, signalAt(hanover, -1).curb + 12)
  stepCrosswalks(g, null, [], [q])
  assert.equal(g.crosswalks.get(key).start, null)
  g.clock += 0.16
  const c = {
    ...along(wall, 225),
    turn: { next: hanover, d: 1, committed: true },
  }
  stepCrosswalks(g, null, [c], [])
  assert.equal(g.crosswalks.get(key).start, null)
  g.clock += 0.16
  stepCrosswalks(g, null, [], [{ ...q, deck: true }])
  assert.equal(g.crosswalks.get(key).start, g.clock)
})
test('Pearl Street reserves the far stripe before entering its short connector', () => {
  const link = roads[4837],
    exit = roads[205]
  const turn = {
    node: link.start,
    next: link,
    d: 1,
    junction: crossing(link.start),
  }
  const g = downtown()
  const light = signalAt(exit, -1)
  g.clock = 7.65 + light.cycle * 3 - light.offset
  if ((3 + exit.id * 2) % 4 === 3) g.clock += light.cycle
  stepCrosswalks(g, null, [], [])
  assert.equal(g.crosswalks.get(exit.id * 2).start, g.clock)
  assert.equal(crossingBusy(g.crosswalks, turn, g.clock), true)
  assert.equal(crossingBusy(g.crosswalks, turn, g.clock + 6), false)
  const other = downtown()
  other.clock = g.clock
  stepCrosswalks(
    other,
    null,
    [{ turn: { ...turn, committed: true }, ...link.start }],
    [],
  )
  assert.equal(other.crosswalks.get(exit.id * 2).start, null)
})
test('active crossing poses survive a save and respond to horns and contacts', () => {
  const g = downtown()
  stepCrosswalks(g, null, [], [])
  g.clock += 1.7
  const state = JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
  const h = recover(state).game
  assert.deepEqual(poses(h), poses(g))
  const p = firstPerson(h)
  Object.assign(h.p, { x: p.x, y: p.y + 35, a: 0 })
  warnWalkers(h)
  assert.ok(h.runners.has(p.k))
  Object.assign(h.p, { y: p.y, speed: 45, vy: -45 })
  assert.ok(
    updateContacts(h.contacts, h.runners, h.p, h.clock, dt, h.crosswalks),
  )
  assert.ok(h.contacts.has(p.k))
  delete state.world.crosswalks
  assert.equal(recover(state).game.crosswalks.size, 0)
})
test('a vehicle approaching against the light holds pedestrians at the curb in either direction', () => {
  const q = along(hanover, signalAt(hanover, -1).curb + 12)
  for (const d of [1, -1]) {
    const g = downtown()
    Object.assign(g.p, {
      x: q.x - 90 * hanover.dx * d,
      y: q.y - 90 * hanover.dy * d,
      vx: 110 * hanover.dx * d,
      vy: 110 * hanover.dy * d,
      speed: 110,
    })
    stepCrosswalks(g, null, [], [])
    assert.equal(g.crosswalks.get(key).start, null)
    g.clock += 0.18
    g.p.vx *= -1
    g.p.vy *= -1
    stepCrosswalks(g, null, [], [])
    assert.equal(g.crosswalks.get(key).start, g.clock)
  }
})
test('sprinting after a horn stays on the crosswalk and stops at the far curb', () => {
  const g = downtown()
  stepCrosswalks(g, null, [], [])
  const { path, start } = g.crosswalks.get(key)
  g.clock += 1.2
  const p = firstPerson(g)
  Object.assign(g.p, { x: p.x, y: p.y + 50, a: 0, speed: 0 })
  warnWalkers(g)
  assert.ok(g.runners.get(p.k)?.end)
  let dashed = false,
    prev = -Infinity
  while (g.clock < start + path.duration + 0.1) {
    g.clock += dt
    stepCrosswalks(g, null, [], [])
    updateContacts(g.contacts, g.runners, g.p, g.clock, dt, g.crosswalks)
    const a = firstPerson(g),
      run = g.runners.get(p.k)
    const x = a.x + (run?.x || 0) - path.center.x,
      y = a.y + (run?.y || 0) - path.center.y
    const distance = x * hanover.dy - y * hanover.dx
    assert.ok(distance >= prev - 0.01 && distance <= hanover.w + 12.01)
    assert.ok(Math.abs(x * hanover.dx + y * hanover.dy) < 0.01)
    if (distance > hanover.w && g.clock < start + path.duration - 0.8)
      dashed = true
    prev = distance
  }
  assert.ok(dashed)
  assert.equal(g.runners.has(p.k), false)
})
