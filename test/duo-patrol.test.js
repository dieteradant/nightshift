import test from 'node:test'
import assert from 'node:assert/strict'
import { Duel, courses } from '../src/duo.js'
import { arrestTime } from '../src/pursuit.js'
import { reportImpact } from '../src/duo-patrol.js'
import { dist } from '../src/game.js'
const idle = new Set(),
  dt = 1 / 90
const play = (response = 'patrol') =>
  new Duel(courses[0], 'roam', undefined, response)
function step(m, n = 1) {
  for (let i = 0; i < n; i++) m.step(dt, [idle, idle])
}
function share(m) {
  const [a, b] = m.drivers
  m.use(0)
  step(m)
  Object.assign(b.p, { x: a.p.x + 24, y: a.p.y })
  m.use(1)
  step(m)
  assert.ok(m.passenger === b)
}
function arrest(g) {
  g.alertPolice()
  g.police.push({ x: g.p.x, y: g.p.y + 53, a: 0, speed: 0, style: 8 })
  g.arrest = arrestTime - dt / 2
}
test('starting cars are accessible in all six getaway districts and no police spawn on top of them', () => {
  for (const course of courses) {
    const m = new Duel(course, 'roam', undefined, 4)
    m.use(0)
    m.use(1)
    step(m, 270)
    assert.ok(m.drivers.every((g) => g.p.onFoot && g.clock === 0))
    step(m, 4)
    const [a, b] = m.drivers
    assert.ok(m.drivers.every((g) => !g.p.onFoot && g.heat === 4 && g.airUnit))
    assert.ok(a.patrols.length >= 2)
    for (const c of a.patrols) {
      assert.ok(dist(c, a.p) > 150 && dist(c, b.p) > 150)
      assert.ok(b.patrols.includes(c))
    }
    m.reset(1)
    assert.equal(b.freeze, 0)
  }
})
test('taking moving traffic only alerts the responsible player and a hard impact escalates the pursuit', () => {
  for (const response of ['off', 'patrol']) {
    const m = play(response),
      [a, b] = m.drivers
    const car = a.traffic.find(
      (c) => c.lane && c.speed > 0 && c.style < 8 && c.x >= 0 && c.y >= 0,
    )
    Object.assign(b.p, {
      x: car.x + 20 * Math.cos(car.a),
      y: car.y + 20 * Math.sin(car.a),
    })
    assert.ok(b.targetCar === car)
    m.use(1)
    step(m)
    assert.equal(a.heat, 0)
    assert.equal(b.heat, Number(response === 'patrol'))
    assert.ok(!a.traffic.includes(car))
    if (response === 'off') continue
    m.reset(1)
    assert.equal(b.freeze, 0)
    assert.ok(b.police.length && a.patrols.includes(b.police[0]))
    b.invincible = 0
    b.strike(0, 0, 150, true)
    assert.equal(b.heat, 2)
    reportImpact(a)
    reportImpact(a)
    assert.equal(a.heat, 1)
  }
})
test('shared vehicles keep the wanted level with the player through a handover', () => {
  const m = play(),
    [a, b] = m.drivers
  share(m)
  assert.equal(a.heat + b.heat, 0)
  a.alertPolice()
  m.use(0)
  step(m)
  assert.ok(a.p.onFoot && !b.p.onFoot && !m.passenger)
  assert.equal(a.heat, 1)
  assert.equal(b.heat, 0)
  assert.equal(b.police.length, 0)
  assert.ok(b.patrols.length)
})
test('either occupant can be arrested and respawn while the partner keeps the car', () => {
  for (const i of [0, 1]) {
    const m = play()
    share(m)
    const g = m.drivers[i],
      partner = g.peer
    const old = { ...partner.p }
    arrest(g)
    step(m)
    assert.ok(g.p.onFoot && g.freeze > 2)
    assert.equal(g.busts, 1)
    assert.equal(g.heat, 0)
    assert.equal(partner.busts, 0)
    assert.ok(!partner.p.onFoot && dist(old, partner.p) < 1)
    assert.equal(m.passenger, null)
    assert.equal(m.result, null)
  }
})
test('taking the other squad’s cruiser removes it from the shared fleet', () => {
  const m = play(),
    [a, b] = m.drivers
  a.alertPolice()
  const cruiser = { x: b.p.x - 21, y: b.p.y, a: 0, speed: 0, style: 8 }
  a.police.push(cruiser)
  assert.ok(b.targetCar === cruiser)
  m.use(1)
  step(m)
  assert.equal(b.p.style, 8)
  assert.equal(b.heat, 1)
  assert.equal(a.heat, 1)
  assert.ok(!a.patrols.includes(cruiser))
})
test('getaway requires both records clear, locks reset and fails at timeout or arrest', () => {
  for (const end of ['timeout', 'caught', 'clear']) {
    const m = play(2),
      [a, b] = m.drivers
    m.use(0)
    m.use(1)
    step(m, 271)
    a.heat = 1
    a.cooldown = dt / 2
    step(m)
    assert.equal(a.escapes, 1)
    assert.equal(m.result, null)
    m.reset(0)
    assert.equal(a.freeze, 0)
    if (end === 'timeout') m.seconds = dt / 2
    if (end === 'caught') arrest(b)
    if (end === 'clear') {
      b.heat = 1
      b.cooldown = dt / 2
    }
    step(m)
    assert.equal(m.result?.success, end === 'clear')
    assert.equal(
      m.result.reason,
      end === 'clear'
        ? 'Both clear'
        : end === 'caught'
          ? 'P2 busted'
          : 'Out of time',
    )
    const t = m.elapsed
    step(m)
    assert.equal(m.elapsed, t)
  }
})
test('a previous getaway selection has no effect on a competitive match', () => {
  for (const mode of ['race', 'relay', 'cargo']) {
    const m = new Duel(courses[0], mode, undefined, 6)
    assert.ok(!m.patrols && !m.stars)
    assert.ok(m.drivers.every((g) => !g.peer && !g.heat))
    assert.equal(m.duration, m.relay ? 150 : 90)
  }
})
