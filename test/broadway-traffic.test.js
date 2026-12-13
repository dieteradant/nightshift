import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { streetViews } from '../src/places.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { locateBroadway } from '../src/broadway-traffic.js'
import { enterCar } from '../src/access.js'
import { broadwayRed, verticalRed, H, W, parkBottom } from '../src/broadway.js'

const dt = 1 / 90
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
function tick(g, n = 1, peer) {
  for (let f = 0; f < n; f++) {
    g.clock += dt
    g.trafficStep(dt, peer)
  }
}
function setup(dir = 1, extras = []) {
  const g = new Game()
  g.visitCity(streetViews[dir > 0 ? 3 : 2])
  g.clock = dir > 0 ? 9.6 : 0
  const c = g.traffic[dir > 0 ? 919 : 896]
  const more = extras.map((id) => g.traffic[id])
  g.traffic = [c, ...more]
  for (const lane of [...g.broadway.values(), ...g.lanes.values()])
    lane.length = 0
  c.progress = c.run - 190
  c.speed = 66
  locateBroadway(g, c)
  for (const o of g.traffic) o.lane.push(o)
  return g
}
test('both Broadway turns use constant travel along the arc and join the shared outside lane', () => {
  for (const d of [1, -1]) {
    const g = setup(d),
      c = g.traffic[0],
      source = c.lane
    let curved = 0
    for (let n = 0; n < 480 && c.lane === source; n++) {
      const { x, y, a } = c
      tick(g)
      const travel = dist(c, { x, y })
      assert.ok(Math.abs(travel - dt * c.speed) < 0.001)
      assert.ok(Math.cos(c.a - a) > 0.9998)
      if (c.lane === source) assert.equal(c.indicator, 1)
      if (Math.cos(c.a - a) < 0.99999) {
        curved++
        assert.ok(c.speed <= 55)
      }
    }
    assert.ok(curved > 120)
    assert.equal(c.d, -d)
    assert.equal(c.vertical, false)
    assert.equal(c.side, 54)
    assert.equal(c.y, c.end - d * 54)
    assert.equal(c.indicator, 0)
    assert.equal(c.lane, g.lanes.get([false, c.end / H, -d, 54].join('/')))
    assert.ok(!source.includes(c))
    assert.deepEqual(c.lane, [c])
  }
})
test('queued at a Broadway red and at a subsequent red on the shared exit', () => {
  for (const d of [1, -1]) {
    const g = setup(d),
      c = g.traffic[0]
    g.clock = d === 1 ? 0 : 9.6
    tick(g, 210)
    assert.equal(c.progress, c.run - 135)
    assert.ok(c.braking && c.indicator === 1 && !c.speed)
    g.clock = d === 1 ? 9.6 : 0
    tick(g, 370)
    assert.equal(c.d, -d)
    // Change the lights before reaching the next avenue.
    const i = d === 1 ? 1 : 3
    g.clock = verticalRed(0, i, c.end / H) ? 9.6 : 0
    tick(g, 580)
    assert.equal(c.x, i * W + d * 168)
    assert.ok(c.braking && !c.speed)
    tick(g, 400)
    assert.ok(c.speed > 0)
  }
})
test('cross traffic waits after the phase changes until the turn is clear in both update orders', () => {
  for (const reverse of [false, true]) {
    const g = setup(1, [206]),
      [c, o] = g.traffic
    tick(g, 135)
    assert.ok(c.progress > c.run - 135 && c.vertical == null)
    o.x = c.exit + 140
    o.speed = 70
    if (reverse) g.traffic.reverse()
    g.clock = 19
    tick(g, 58)
    assert.equal(o.x, c.exit + 130)
    assert.ok(o.speed === 0 && o.braking)
    tick(g, 235)
    assert.equal(c.lane, o.lane)
    assert.ok(o.speed > 0 && o.x < c.exit + 130)
    assert.ok(o.x - c.x > 50)
  }
})
test('a stopped car in the receiving lane holds the queue but the parallel lane is clear', () => {
  const g = setup(1, [206, 207]),
    [c, o, inner] = g.traffic
  o.x = c.exit - 135
  o.speed = 0
  inner.x = c.exit
  inner.speed = 0
  // Stand in front of the outside car, beyond the turning radius.
  Object.assign(g.p, { x: o.x - 25, y: o.y })
  tick(g, 200)
  assert.equal(c.progress, c.run - 135)
  assert.equal(c.speed, 0)
  g.p.y -= 100
  tick(g, 550)
  assert.equal(c.lane, o.lane)
  assert.ok(o.x < c.x - 50)
  assert.ok(!inner.lane.includes(c))
})
test('a parked car, either player or a pedestrian can hold a merge, while a car overhead can pass', () => {
  for (const mode of ['parked', 'player', 'peer', 'foot', 'air']) {
    const g = setup(-1),
      c = g.traffic[0],
      peer = new Game(g)
    const block = {
      x: c.exit + 108,
      y: c.end + 54,
      a: Math.PI / 2,
      speed: 0,
      air: mode === 'air' ? 30 : 0,
      onFoot: mode === 'foot',
    }
    if (mode === 'parked') g.parked.push({ ...block, parked: true })
    else Object.assign(mode === 'peer' ? peer.p : g.p, block)
    tick(g, 200, peer)
    if (mode === 'air') assert.ok(c.progress > c.run - 135)
    else assert.equal(c.progress, c.run - 135)
    g.parked = []
    g.p.y = peer.p.y = 3200
    tick(g, 400, peer)
    assert.equal(c.d, 1)
  }
})
test('reloading while waiting, steering or queued on the exit keeps the exact pose and a single lane', () => {
  const g = setup()
  let h
  for (const n of [55, 113, 220, 180]) {
    tick(g, n)
    const c = g.traffic[0]
    if (h) {
      tick(h, n)
      const o = h.traffic[0]
      assert.deepEqual(
        [o.x, o.y, o.a, o.speed, o.indicator, o.progress],
        [c.x, c.y, c.a, c.speed, c.indicator, c.progress],
      )
    }
    h = recover(save(g)).game
    const o = h.traffic[0]
    assert.equal(o.indicator, c.indicator)
    assert.equal(dist(o, c), 0)
    assert.equal(
      [...h.lanes.values(), ...h.broadway.values()]
        .flat()
        .filter((q) => q === o).length,
      1,
    )
  }
  const broken = save(g)
  broken.world.cars[0][1][6] = 1e8
  assert.throws(() => recover(broken))
})
test('taking a turning car frees the approach and taking a merged car frees the shared lane', () => {
  for (const n of [150, 440]) {
    const g = setup()
    tick(g, n)
    const c = g.traffic[0]
    const lane = c.lane
    enterCar(g, c)
    assert.equal(g.traffic.length, 0)
    assert.equal(lane.length, 0)
    const h = recover(save(g)).game
    assert.equal(h.traffic.length, 0)
    assert.equal(h.p.x, g.p.x)
  }
})
test('the overlapping Eighth Avenue stop lines use the same light and their lanes stay separate', () => {
  for (const t of [0, 5, 9.5, 15, 20]) {
    for (let j = -7; j <= -3; j++)
      assert.equal(broadwayRed(t, j), verticalRed(t, 1, j))
  }
  const g = new Game()
  const c = g.traffic[903]
  tick(g, 1)
  assert.ok(c.x >= W + 75 && c.y > parkBottom)
})
