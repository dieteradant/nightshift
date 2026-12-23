import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { closeCall } from '../src/score.js'
import { clean, defaults } from '../src/settings.js'
import { Weather, forecast } from '../src/weather.js'
import { Particles } from '../src/particles.js'

function pass(gap, speed = 260) {
  const g = new Game()
  Object.assign(g.p, { a: 0, vx: 0, vy: -speed, speed, air: 0, boost: 50 })
  const car = { x: g.p.x + gap, y: g.p.y - 60, a: Math.PI, speed: 100 }
  g.traffic = [car]
  g.invincible = 0
  return { g, car }
}
const tick = (g, n) => {
  for (let i = 0; i < n; i++) {
    g.clock += 1 / 90
    g.p.y -= g.p.speed / 90
    closeCall(g)
  }
}
test('a tight pass scores once and refills nitro, wide, slow and crashed passes do not', () => {
  const { g } = pass(28)
  tick(g, 80)
  assert.equal(g.radio.score, 20)
  assert.equal(g.radio.multiplier, 1)
  assert.equal(g.p.boost, 56)
  assert.equal(g.scoreFlash.label, 'Close call')
  for (const { g } of [pass(48), pass(28, 150)]) {
    tick(g, 80)
    assert.equal(g.radio.score, 0)
  }
  const crash = pass(28)
  tick(crash.g, 20)
  assert.ok(crash.g.near.car)
  crash.g.invincible = 0.5
  tick(crash.g, 40)
  crash.g.invincible = 0
  tick(crash.g, 40)
  assert.equal(crash.g.radio.score, 0)
})
test('consecutive close calls build a capped streak', () => {
  const { g, car } = pass(28)
  for (let i = 0; i < 7; i++) {
    g.traffic = [{ ...car, y: g.p.y - 60 }]
    tick(g, 60)
  }
  assert.equal(g.near.streak, 5)
  assert.equal(g.radio.score, 20 * (1 + 2 + 3 + 4 + 5 + 5 + 5))
})
test('analog steering turns proportionally and digital input takes priority', () => {
  const turn = (steer, ...held) => {
    const g = new Game()
    g.traffic = []
    Object.assign(g.p, { vx: 0, vy: -200, a: 0, speed: 200 })
    const keys = new Set(held)
    if (steer != null) keys.steer = steer
    g.move(1 / 90, keys)
    return g.p.a
  }
  assert.equal(turn(null), 0)
  assert.ok(turn(0.5) > 0)
  assert.ok(Math.abs(turn(1) / turn(0.5) - 2) < 0.01)
  assert.equal(turn(1), turn(null, 'right'))
  assert.equal(turn(1, 'left'), turn(null, 'left'))
})
test('settings reject unknown values and respect reduced motion', () => {
  assert.deepEqual(clean(null), defaults())
  assert.equal(clean({ volume: 9, shake: 0.5, extra: 1 }).volume, 0.65)
  assert.equal(clean({ shake: 0.5 }).shake, 0.5)
  assert.equal(clean({}, true).shake, 0)
  assert.equal(clean({ shake: 1 }, true).shake, 1)
})
test('showers pass over, streets dry slowly and a fixed forecast holds', () => {
  assert.equal(forecast(0), 0)
  assert.equal(forecast(170), 1)
  const w = new Weather('auto')
  for (let i = 0; i < 170; i++) w.update(1, 'auto')
  assert.ok(w.rain > 0.95 && w.wet > 0.9)
  for (let i = 0; i < 90; i++) w.update(1, 'auto')
  assert.ok(w.rain < 0.05 && w.wet > 0.2)
  for (let i = 0; i < 400; i++) w.update(1, 'clear')
  assert.equal(w.rain, 0)
  assert.equal(w.wet, 0)
})
test('particle count follows time, not frame rate, and stays bounded', () => {
  const count = (fps) => {
    const q = new Particles(() => 0.4)
    const p = { x: 0, y: 0, a: 0, vx: 80, vy: -200, speed: 215, air: 0 }
    for (let i = 0; i < fps; i++) {
      q.emit(p, 1 / fps, 0)
      q.update(1 / fps)
    }
    return q.list.length
  }
  assert.ok(count(60) > 20)
  assert.ok(Math.abs(count(60) - count(120)) <= 2)
  const q = new Particles(() => 0.4)
  for (let i = 0; i < 60; i++) q.burst(0, 0, 20)
  assert.ok(q.list.length <= 260)
})
