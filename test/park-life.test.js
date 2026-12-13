import { Game } from '../src/game.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { parkVisitors, moveVisitors, clearArrival } from '../src/park-life.js'
import { parkStops, bankContact, inPark } from '../src/park.js'
import { bridges, hardscape } from '../src/terrain.js'

const dt = 1 / 90
const kinds = ['jogger', 'cyclist', 'carriage']
const distance = (p, v) => Math.hypot(p.x - v.x, p.y - v.y)
function visitor(kind) {
  // A straight portion of the east drive beside the reservoir.
  const v = parkVisitors().find((v) => v.kind === kind && v.dir === 1)
  const { samples, pitch } = v.loop
  v.s =
    samples.findIndex((q) => q.x > 4610 && q.y < -17200 && q.y > -17600) * pitch
  assert.ok(v.s > 0)
  moveVisitors([v], { x: 0, y: -17500, speed: 0, air: 0, vx: 0, vy: 0 }, dt)
  return v
}
function approaching(v, speed = 210) {
  const ahead = 215
  return {
    x: v.x + v.ny * ahead,
    y: v.y - v.nx * ahead,
    a: v.a + Math.PI,
    speed,
    vx: -speed * v.ny,
    vy: speed * v.nx,
    air: 0,
  }
}
test('park circuits remain on land and start clear of fast travel arrivals', () => {
  const all = parkVisitors()
  for (const loop of new Set(all.map((v) => v.loop))) {
    for (const p of loop.samples)
      for (const d of [-1, 1]) {
        const width = loop.length < 5000 ? 6 : 45
        const q = { x: p.x + d * p.nx * width, y: p.y + d * p.ny * width }
        assert.ok(inPark(q))
        assert.ok(!bankContact(q, 5, 5) && !hardscape(q, 5, 5))
      }
  }
  for (const p of parkStops) {
    clearArrival(all, p)
    const visible = new Set()
    for (const v of all) {
      assert.ok(distance(v, p) >= (v.kind === 'carriage' ? 95 : 52))
      if (distance(v, p) < 700) visible.add(v.kind)
    }
    for (const kind of kinds) assert.ok(visible.has(kind))
  }
})
for (const kind of kinds) {
  test(kind + ' yields to a head-on approach, then resumes its route', () => {
    const v = visitor(kind),
      p = approaching(v)
    let closest = Infinity,
      max = 0
    const start = v.phase
    for (let i = 0; i < 500; i++) {
      p.x += dt * p.vx
      p.y += dt * p.vy
      moveVisitors([v], p, dt)
      max = Math.max(max, Math.abs(v.side - v.home))
      closest = Math.min(closest, distance(p, v))
    }
    assert.ok(max >= 12, 'sidestep ' + max)
    assert.ok(closest > (kind === 'carriage' ? 23 : 16), 'clearance ' + closest)
    assert.ok(v.phase > start)
    assert.equal(v.side, v.home)
    assert.equal(v.pace, v.speed)
    assert.equal(v.hold, 0)
  })
}
test('reactions follow velocity, including reversing, and respect bridge levels and jumps', () => {
  for (const kind of kinds) {
    const v = visitor(kind)
    const p = approaching(v, 345)
    p.a += Math.PI
    for (const overrides of [
      { under: true },
      { air: 57 },
      { vx: -p.vx, vy: -p.vy },
    ]) {
      moveVisitors([v], { ...p, ...overrides }, dt)
      assert.equal(v.hold, 0)
      assert.equal(v.brake, 0)
    }
    moveVisitors([v], p, dt)
    assert.ok(v.hold > 0)
  }
})
test('cross traffic makes a bicycle slow before cutting across its path, except under a bridge', () => {
  const v = visitor('cyclist')
  const p = {
    x: v.x + v.ny * 55 - v.nx * 160,
    y: v.y - v.nx * 55 - v.ny * 160,
    vx: v.nx * 210,
    vy: v.ny * 210,
    speed: 210,
    air: 0,
  }
  moveVisitors([v], p, dt)
  assert.ok(v.pace < v.speed)
  const b = bridges[0]
  const { samples, pitch } = v.loop
  v.s = samples.findIndex((q) => distance(q, b) < 8) * pitch - v.speed
  assert.ok(v.s > 0)
  v.brake = 0
  const vx = 200 * Math.cos(b.lower),
    vy = 200 * Math.sin(b.lower)
  moveVisitors(
    [v],
    { x: b.x - vx, y: b.y - vy, vx, vy, speed: 200, air: 0 },
    dt,
  )
  assert.equal(v.brake, 0)
  assert.equal(v.hold, 0)
})

test('driving from the reservoir activates all three types of visitor', () => {
  const game = new Game()
  game.visitPark()
  const react = new Set()
  const keys = new Set(['up'])
  for (let i = 0; i < 180; i++) {
    game.step(dt, keys)
    for (const v of game.visitors) {
      if (
        v.hold > 0 &&
        Math.abs(v.side - v.home) > 8 &&
        distance(game.p, v) < 340
      )
        react.add(v.kind)
    }
  }
  assert.deepEqual(react, new Set(kinds))
})
