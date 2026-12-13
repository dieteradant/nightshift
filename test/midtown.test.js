import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { streetViews } from '../src/places.js'
import { canBrake } from '../src/traffic-patrol.js'
import { enterCar } from '../src/access.js'
const corner = streetViews.find((q) => q.name === 'Seventh Ave · W 48th St')
const dt = 1 / 90
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
function tick(g, n = 1, peer) {
  for (let f = 0; f < n; f++) {
    g.clock += dt
    g.trafficStep(dt, peer)
  }
}
// Cars from all four approaches to W 48th, on their original lanes.
function setup(...ids) {
  const g = new Game()
  g.visitCity(corner)
  const cars = ids.map((id) => g.traffic[id])
  g.traffic = cars
  for (const lane of g.lanes.values()) lane.length = 0
  for (const c of cars) {
    c.lane.push(c)
    c.x = 2400 - c.d * (c.vertical ? c.side : 238)
    c.y = 2100 + c.d * (c.vertical ? -223 : c.side)
    c.speed = 74
  }
  if (!cars[0].vertical) g.clock = 9.6
  return g
}
test('all eight corner paths steer continuously, signal on approach and transfer to the correct lane', () => {
  for (const id of [61, 62, 73, 509, 198, 201, 190, 191]) {
    const g = setup(id),
      c = g.traffic[0],
      { lane, vertical, d, side } = c
    const dir = side > 25 ? 1 : -1
    let saw = false
    for (let n = 0; n < 680 && c.lane === lane; n++) {
      const { x, y, a } = c
      tick(g)
      assert.ok(Math.abs(dist({ x, y }, c) - c.speed * dt) < 0.001)
      assert.ok(Math.cos(c.a - a) > 0.9997)
      if (c.lane === lane) assert.equal(c.indicator, dir)
      if (c.corner) {
        saw = true
        assert.equal(canBrake(c), false)
        assert.ok(Math.abs(c.x - 2400) < 91 || Math.abs(c.y - 2100) < 76)
      }
    }
    assert.ok(saw)
    assert.equal(c.vertical, !vertical)
    assert.equal(c.d, vertical ? -dir * d : dir * d)
    assert.equal(c.side, (vertical ? 18 : 22) * (dir === 1 ? 3 : 1))
    assert.equal(c.axis, vertical ? 2100 : 2400)
    assert.equal(c.indicator, 0)
    assert.ok(!lane.includes(c))
    assert.equal(
      c.lane,
      g.lanes.get([!vertical, vertical ? 3 : 2, c.d, c.side].join('/')),
    )
    assert.deepEqual(c.lane, [c])
  }
})
test('a late red stops the nose at the line while a driver already turning finishes', () => {
  const g = setup(61, 62),
    [a, b] = g.traffic
  g.clock = 9.47
  a.y = 2254
  b.y = 2257
  tick(g, 80)
  assert.ok(a.corner)
  assert.ok(b.braking && !b.speed && !b.corner)
  assert.equal(b.y, 2253)
  tick(g, 300)
  assert.ok(a.rerouted && !b.corner)
  assert.equal(b.indicator, -1)
  tick(g, 510)
  assert.ok(b.corner)
})
test('inside lane yields to oncoming traffic in either update order, while a parallel right turn can share the exit', () => {
  for (const ids of [
    [73, 56],
    [56, 73],
  ]) {
    const g = setup(...ids),
      c = g.traffic.find((o) => o.spawnId === 73)
    tick(g, 130)
    assert.ok(!c.speed && !c.corner)
    assert.equal(c.y, 1947)
    tick(g, 300)
    assert.ok(c.corner || c.rerouted)
  }
  const g = setup(61, 73)
  tick(g, 150)
  assert.ok(g.traffic.every((c) => c.corner))
  tick(g, 400)
  assert.ok(g.traffic.every((c) => !c.vertical && c.d === 1))
  assert.equal(Math.abs(g.traffic[0].y - g.traffic[1].y), 36)
})
test('a blocked exit holds traffic outside and both players can interrupt a moving turn', () => {
  for (const player of [0, 1]) {
    const g = setup(61),
      c = g.traffic[0]
    const parked = { x: 2610, y: 2154, a: Math.PI / 2, speed: 0, parked: true }
    g.parked.push(parked)
    tick(g, 190)
    assert.equal(c.y, 2253)
    assert.equal(c.speed, 0)
    g.parked.pop()
    tick(g, 85)
    assert.ok(c.corner)
    const peer = new Game(g),
      p = player ? peer.p : g.p
    const q = c.corner.route.at(c.corner.s + 58)
    Object.assign(p, {
      x: 2400 + q.x,
      y: 2100 + q.y,
      a: q.a,
      onFoot: false,
      speed: 0,
    })
    tick(g, 50, peer)
    assert.ok(c.corner && c.braking)
    assert.equal(c.speed, 0)
    assert.ok(dist(p, c) > 42)
    p.x = 4000
    tick(g, 380, peer)
    assert.ok(!c.vertical)
  }
})
test('queued indicators, arc distance, lane changes and a second save all survive reload', () => {
  const g = setup(61, 73, 198)
  tick(g, 45)
  let h = recover(save(g)).game
  assert.deepEqual(
    h.traffic.map((c) => c.indicator),
    [1, -1, 1],
  )
  for (const n of [135, 360, 360]) {
    tick(g, n)
    tick(h, n)
    const poses = (k) =>
      k.traffic.map((c) => [
        c.x,
        c.y,
        c.a,
        c.speed,
        c.indicator || 0,
        c.vertical,
        c.d,
        c.side,
        c.axis,
        c.corner?.s,
      ])
    assert.deepEqual(poses(g), poses(h))
    const data = save(g)
    h = recover(data).game
    assert.deepEqual(poses(g), poses(h))
    if (n === 135) {
      const b = data.world.cars[0][1].at(-1)
      b[7] += 50
      assert.throws(() => recover(data), /Incompatible/)
    }
    for (const c of h.traffic)
      assert.equal(c.lane.filter((o) => o === c).length, 1)
  }
})
test('taking a turning car clears the lane and releases it after the player moves', () => {
  const g = setup(61, 59),
    [a, b] = g.traffic
  b.y += 105
  tick(g, 175)
  assert.ok(a.corner && !b.corner)
  enterCar(g, a)
  assert.ok(!a.lane.includes(a))
  tick(g, 140)
  assert.ok(!b.corner)
  g.p.x = 3200
  tick(g, 450)
  assert.ok(!b.vertical)
})
test('W 79th drivers leave via the avenues and never loop out of the park across an active right turn', () => {
  const g = new Game()
  g.visitCity(streetViews[1])
  const cars = [694, 697, 470].map((id) => g.traffic[id])
  g.traffic = cars
  for (const lane of g.lanes.values()) lane.length = 0
  for (const c of cars) c.lane.push(c)
  const [west, east] = cars
  west.x = 205
  east.x = 923
  tick(g, 560)
  assert.ok(west.vertical && west.axis === 0)
  assert.ok(!east.vertical && east.x === 1032 && east.speed === 0)
  tick(g, 740)
  assert.ok(east.vertical && east.axis === 1200)
  assert.ok(west.lane.includes(west) && east.lane.includes(east))
  // A car already past the western turn on arrival can't respawn
  // across a southbound car turning onto 79th from Central Park West.
  const h = new Game()
  h.visitCity(streetViews[1])
  const a = h.traffic[694],
    b = h.traffic[470]
  h.traffic = [a, b]
  for (const lane of h.lanes.values()) lane.length = 0
  for (const c of h.traffic) c.lane.push(c)
  a.x = -249
  b.y = -12754
  h.clock = 19.1
  tick(h, 2)
  assert.ok(a.d === 1 && a.x < 0 && a.lane.includes(a))
  assert.ok(b.corner)
  const saved = recover(save(h)).game
  tick(saved, 190)
  assert.ok(saved.traffic[0].x < 0)
  assert.ok(saved.traffic[1].corner)
})
