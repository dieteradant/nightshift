import test from 'node:test'
import assert from 'node:assert/strict'
import { Duel, courses, holdTime } from '../src/duo.js'
import { dist } from '../src/game.js'
import { stream } from '../src/avenues.js'
const idle = new Set(),
  gas = new Set(['up']),
  dt = 1 / 90
function run(m, n, inputs = [idle, idle]) {
  for (let i = 0; i < n; i++) m.step(dt, inputs)
}
test('both drivers launch on the same tick, steer separately and share one downtown traffic clock', () => {
  const m = new Duel(courses[1]),
    [a, b] = m.drivers
  run(m, 270, [gas, gas])
  assert.equal(a.clock, 0)
  assert.equal(b.p.speed, 0)
  run(m, 60, [new Set(['up', 'boost']), gas])
  assert.ok(a.p.speed > b.p.speed && b.p.speed > 0)
  assert.equal(a.traffic, b.traffic)
  assert.ok(a.traffic.some((c) => c.segment))
  assert.equal(a.clock, b.clock)
  assert.ok(Math.abs(a.clock - 60 * dt) < 1e-6)
  assert.equal(b.p.boost, 100)
  assert.ok(a.p.boost < 100)
})
test('stream traffic for distant drivers, keep the same queue and avoid spawning on either car', () => {
  const m = new Duel(courses[1]),
    [a, b] = m.drivers
  const queue = a.traffic.find((c) => c.segment && dist(a.p, c) < 1600)
  assert.ok(queue)
  b.relocate(courses[2].start, false)
  a.nextStream = 0
  stream(a, b)
  assert.ok(a.traffic.includes(queue))
  assert.ok(a.traffic.some((c) => c.segment && dist(c, b.p) < 1500))
  assert.ok(!a.traffic.some((c) => dist(c, b.p) < 90))
})
test('both drivers can collide with traffic and receive the same slowdown', () => {
  const m = new Duel(),
    [a, b] = m.drivers
  for (const g of [a, b]) {
    g.invincible = 0
    Object.assign(g.p, { speed: 150, vy: -150 })
    const car = { ...g.p, segment: {}, speed: 0, vy: 0 }
    g.trafficContact(car)
    assert.equal(g.p.vy, -64.5)
    assert.ok(g.shake > 0)
    assert.equal(g.p.damage, 0)
    assert.equal(g.heat, 0)
  }
})
test('gates count in order, reset returns to the last gate, a tie is final', () => {
  const m = new Duel(),
    [a, b] = m.drivers
  m.countdown = 0
  a.relocate({ ...m.course.steps[1], a: 0 }, false)
  run(m, 1)
  assert.equal(a.score, 0)
  a.relocate({ ...m.course.steps[0], a: 0 }, false)
  run(m, 1)
  assert.equal(a.score, 1)
  m.reset(0)
  assert.ok(dist(a.p, m.course.steps[0]) < 20)
  run(m, 12, [gas, idle])
  assert.equal(a.p.speed, 0)
  a.freeze = 0
  a.score = b.score = m.course.steps.length - 1
  const finish = m.course.steps.at(-1)
  for (const g of m.drivers)
    g.relocate(
      { ...finish, y: finish.y + (g === a ? 18 : -18), a: Math.PI / 2 },
      false,
    )
  run(m, 1)
  assert.equal(m.result.winner, null)
  const time = m.seconds
  run(m, 3, [gas, gas])
  assert.equal(time, m.seconds)
})
test('cargo changes hands on a fresh bump, banks time and releases on reset', () => {
  const m = new Duel(courses[0], true),
    [a, b] = m.drivers
  m.countdown = 0
  a.relocate({ ...m.package, a: 0 }, false)
  run(m, 1)
  assert.ok(m.owner === a)
  assert.equal(a.goal, undefined)
  assert.equal(b.goal.x, a.p.x)
  run(m, 142)
  b.relocate({ ...a.p, y: a.p.y + 39 }, false)
  run(m, 1)
  assert.ok(m.owner === b)
  const bank = a.score
  m.possession(2, true)
  assert.ok(m.owner === b)
  assert.equal(a.score, bank)
  m.reset(1)
  assert.equal(m.owner, null)
  a.score = holdTime - 0.005
  run(m, 1)
  assert.equal(m.result.winner, 0)
})
test('timeout compares scores without granting a free win to player one', () => {
  const m = new Duel()
  m.countdown = 0
  m.seconds = dt
  m.drivers[1].score = 1
  run(m, 1)
  assert.equal(m.result.winner, 1)
})
