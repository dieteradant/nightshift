import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { roads, along } from '../src/island.js'
import { wallContact } from '../src/lots.js'
import { random } from '../src/random.js'
import { phaseAt } from '../src/signals.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { Duel } from '../src/duo.js'
const dt = 1 / 90
const pose = (r, s, d = 1, side = 18) => ({
  ...along(r, s, d * side),
  a: r.a + (d < 0 ? Math.PI : 0),
})
function car(r, s, d = 1, speed = 95) {
  return {
    ...pose(r, s, d),
    s,
    d,
    segment: r,
    style: 1,
    pace: 105,
    speed,
    choose: random(17),
  }
}
function scene(id = 487, d = 1, occupied = false) {
  const r = roads[id],
    g = new Game()
  const center = id === 6228 ? 390 : r.len * 0.5
  const c = car(r, center - 235 * d, d)
  g.traffic = [c]
  const block = {
    ...pose(r, center, d),
    speed: 0,
    parked: true,
    style: 2,
    damage: 0,
  }
  if (occupied) Object.assign(g.p, pose(r, center, d))
  else g.parked = [block]
  return { g, r, c, center, block }
}
function tick(g, peer) {
  g.clock += dt
  g.trafficStep(dt, peer)
}
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
test('Canal uses the wide side, Sullivan borrows the opposing lane, both merge before the light', () => {
  for (const id of [487, 6228])
    for (const d of [1, -1]) {
      const { g, c, r, center, block } = scene(id, d)
      let outbound = false,
        inbound = false,
        closest = Infinity
      for (let n = 0; n < 1000 && c.segment === r; n++) {
        const { x, y, a } = c,
          turn = c.turn,
          was = turn?.committed
        tick(g)
        assert.ok(Math.abs(Math.hypot(c.x - x, c.y - y) - c.speed * dt) < 0.01)
        assert.ok(Math.cos(c.a - a) > 0.998)
        closest = Math.min(closest, dist(c, block))
        if (turn?.light && !was && turn.committed)
          assert.notEqual(phaseAt(turn.light, g.clock), 'red')
        if (c.bypass) {
          assert.ok(!c.turn.committed && !wallContact(c, 11, 25))
          const expected = id === 487 ? -1 : 1
          if ((c.s - center) * d < 0) {
            assert.equal(c.indicator, expected)
            outbound = true
          } else {
            assert.equal(c.indicator, -expected)
            inbound = true
          }
        }
      }
      assert.ok(outbound && inbound && !c.bypass, id + ': ' + d + ' at ' + c.s)
      assert.ok(closest > 27 && closest < 30)
      if (c.segment === r) assert.ok((c.s - center) * d >= 136)
    }
})
test('oncoming traffic gets priority, then an approaching car yields to a committed pass in either update order', () => {
  for (const reverse of [false, true]) {
    const { g, c, r, center } = scene()
    const first = car(r, center + 90, -1, 88)
    const queue = [c, first]
    g.traffic = reverse ? queue.reverse() : queue
    for (let i = 0; i < 800 && !c.bypass; i++) {
      tick(g)
      if (first.s > center - 190) assert.ok(!c.bypass)
    }
    assert.ok(c.bypass)
    const late = car(r, center + 333, -1, 108)
    g.traffic = reverse ? [late, c] : [c, late]
    let waited = false
    for (let i = 0; i < 700 && late.s >= center; i++) {
      tick(g)
      assert.ok(dist(late, c) > 33)
      if (c.bypass && late.speed === 0) waited = true
    }
    assert.ok(waited && !c.bypass && late.s < center)
  }
})
test('two blocked drivers file past a wreck without overlapping or cutting across one another', () => {
  const { g, c, r, center } = scene()
  const rear = car(r, c.s - 72)
  g.traffic = [rear, c]
  let count = 0
  for (let n = 0; n < 1600 && rear.s < center + 136; n++) {
    const before = rear.bypass
    tick(g)
    if (!before && rear.bypass) count++
    assert.ok(!(rear.bypass && c.bypass))
    assert.ok(dist(c, rear) > 49)
  }
  assert.ok(count === 1 && rear.s >= center + 136)
})
test('a stopped player gets a single horn and a headlight flash, with no warning to a parked car or a short pause', () => {
  for (const mode of ['stop', 'park', 'brief']) {
    const { g, c, center } = scene(487, 1, mode !== 'park')
    const sounds = []
    g.onEvent = (event, o) => sounds.push([event, o])
    let pulses = 0
    for (let i = 0; i < 700; i++) {
      if (mode === 'brief' && i === 92) g.p.x += 300
      const previous = c.highBeam
      tick(g)
      if (c.highBeam && !previous) pulses++
    }
    const horns = sounds.filter(([k]) => k === 'trafficHorn')
    assert.equal(horns.length, mode === 'stop' ? 1 : 0)
    assert.equal(pulses, mode === 'stop' ? 2 : 0)
    if (horns.length) assert.ok(Math.abs(horns[0][1].pan) <= 1)
    assert.ok(c.segment.id !== 487 || c.s > center)
  }
})
test('a signed pass resumes at the same steering angle after saving and rejects corrupt offsets', () => {
  const { g, c, center } = scene(487, -1)
  for (let n = 0; n < 600 && c.s > center + 85; n++) tick(g)
  assert.ok(c.bypass)
  const state = save(g),
    copy = recover(state).game
  assert.deepEqual(copy.traffic[0].bypass, c.bypass)
  for (let i = 0; i < 350; i++) {
    tick(g)
    tick(copy)
    assert.equal(copy.traffic[0].x, c.x)
    assert.equal(copy.traffic[0].a, c.a)
  }
  assert.ok(!c.bypass)
  for (const values of [
    [center, 600],
    [center, 9],
    [0, -28],
    ['a', 1],
  ]) {
    state.world.street[0][21] = values
    assert.throws(() => recover(state))
  }
})
test('a new obstruction on the return path holds a passing car until the lane opens', () => {
  const { g, c, r, center } = scene()
  for (let n = 0; n < 600 && c.s < center - 60; n++) tick(g)
  assert.ok(c.bypass)
  Object.assign(g.p, pose(r, center + 100, 1, 10))
  for (let i = 0; i < 340; i++) {
    tick(g)
    assert.ok(dist(c, g.p) > 45)
  }
  assert.ok(!c.speed && c.bypass)
  g.p.x += 500
  for (let i = 0; i < 340; i++) tick(g)
  assert.ok(!c.bypass && c.s > center + 140)
})
test('a player blocking either split-screen view triggers the same lane change', () => {
  for (const index of [0, 1]) {
    const m = new Duel(undefined, 'roam'),
      [a, b] = m.drivers
    const r = roads[487],
      center = r.len * 0.5
    m.use(index)
    m.step(dt, [new Set(), new Set()])
    assert.ok(!m.drivers[index].p.onFoot)
    Object.assign(m.drivers[index].p, pose(r, center))
    const c = car(r, center - 240)
    a.traffic = b.traffic = [c]
    let passed = false
    for (let i = 0; i < 820; i++) {
      tick(a, b)
      if (c.bypass) passed = true
      assert.ok(dist(c, m.drivers[index].p) > 26)
    }
    assert.ok(passed && !c.bypass && c.s > center)
  }
})
test('Canal Street checks the alternate side when a second parked car fills the shoulder', () => {
  const { g, c, r, center } = scene(6228)
  g.parked.push({ ...pose(r, center, 1, 49), style: 5, speed: 0, parked: true })
  let left = false
  for (let i = 0; i < 790 && c.s < center + 142; i++) {
    tick(g)
    if (c.bypass) left = c.bypass.width < 0
    for (const o of g.parked) assert.ok(dist(c, o) > 26)
  }
  assert.ok(left && !c.bypass && c.s > center + 136)
})
test('a blockage close to the crossing or a pedestrian in the passing lane keeps the driver in lane', () => {
  for (const mode of ['crossing', 'walker', 'blocked']) {
    const { g, c, r, center, block } = scene()
    if (mode === 'crossing') Object.assign(block, pose(r, r.len - 208))
    else if (mode === 'walker')
      Object.assign(g.p, pose(r, center, 1, -10), { onFoot: true })
    else g.parked.push({ ...block, ...pose(r, center, 1, -12) })
    for (let i = 0; i < 650; i++) {
      tick(g)
      assert.ok(!c.bypass)
    }
    assert.equal(c.speed, 0)
    assert.ok(dist(c, block) > 50)
  }
})
test('a save while waiting on the player preserves the warning and remaining hesitation', () => {
  const { g, c } = scene(487, 1, true)
  for (let i = 0; i < 175; i++) tick(g)
  assert.ok(c.queued.warned)
  const state = save(g),
    copy = recover(state).game
  const horns = []
  copy.onEvent = (e) => horns.push(e)
  for (let i = 0; i < 220; i++) {
    tick(copy)
    tick(g)
    assert.equal(copy.traffic[0].s, c.s)
  }
  assert.ok(c.bypass)
  assert.ok(!horns.includes('trafficHorn'))
  state.world.street[0][21][1] = -10
  assert.throws(() => recover(state))
})
