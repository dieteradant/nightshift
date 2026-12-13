import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { clearWater, docks } from '../src/places.js'
import {
  ferries,
  dwell,
  pose,
  sample,
  scheduled,
  tickHarbor,
  trafficPose,
} from '../src/harbor.js'
import {
  boardFerry,
  takeHelm,
  tickFerry,
  passage,
  ferryGoal,
  endFerry,
} from '../src/ferry.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { underSpan } from '../src/island.js'
const save = (g) =>
  JSON.parse(
    JSON.stringify(
      snapshot(
        g,
        null,
        profile({ cash: g.money, album: g.album, radio: g.radio }),
      ),
    ),
  )
const copy = (g) => recover(save(g)).game
const empty = new Set()
function run(g, n, keys = empty) {
  for (let i = 0; i < n; i++) {
    g.clock += 1 / 90
    tickFerry(g, 1 / 90, keys)
  }
}
function board(id = 0, ride = true) {
  const g = new Game()
  assert.ok(boardFerry(g, id, ride))
  assert.ok(g.p.boat)
  return g
}
test('all twelve piers have service, all channels clear land and pylons, and F2 passes beneath the bridge', () => {
  const stops = new Set()
  let crossings = 0
  for (const [id, line] of ferries.entries()) {
    for (const [i, l] of line.legs.entries()) {
      stops.add(l.from)
      const start = pose(line, i, 0),
        end = pose(line, i, dwell + l.duration)
      assert.equal(l.to, line.legs[(i + 1) % line.legs.length].from)
      assert.ok(dist(end, pose(line, (i + 1) % line.legs.length, 0)) < 0.01)
      assert.equal(start.speed, 0)
      assert.ok(end.speed < 0.01)
      let crossed = false
      for (let s = 0; s < l.length; s += 9) {
        const q = sample(l, s)
        assert.ok(clearWater(q, 80), line.code + ' · ' + s)
        if (id === 1 && underSpan(q)) crossed = true
      }
      if (crossed) crossings++
    }
    assert.ok(dist(scheduled(id, 0), scheduled(id, line.period)) < 0.01)
  }
  assert.equal(stops.size, docks.length)
  assert.equal(crossings, 2)
})
test('rider can request or cancel the next stop and reload with the correct position and original car', () => {
  const g = board()
  const parked = g.parked[0]
  run(g, 480)
  g.useCar()
  assert.ok(g.ferry.requested)
  g.useCar()
  assert.ok(!g.ferry.requested)
  g.useCar()
  const h = copy(g)
  run(g, 40)
  run(h, 40)
  assert.deepEqual(h.ferry, g.ferry)
  assert.equal(h.p.x, g.p.x)
  for (let i = 0; i < 1800 && h.ferry; i++) tickFerry(h, 1 / 90, empty)
  assert.equal(h.place, docks[10])
  assert.equal(h.money, 0)
  assert.equal(h.parked.length, 1)
  assert.equal(h.parked[0].x, parked.x)
  assert.equal(h.crossings, 0)
  h.visitPark()
  assert.ok(dist(h.p, parked) < 45)
})
test('each line boards at the current pier and walking off preserves the local departure', () => {
  for (const [id, line] of ferries.entries()) {
    for (const leg of line.legs) {
      const g = new Game()
      g.visitCity(docks[leg.from])
      assert.ok(boardFerry(g, id, true))
      assert.equal(passage(g.ferry).from, leg.from)
      g.useCar()
      assert.equal(g.place, docks[leg.from])
      assert.ok(!g.ferry)
    }
  }
})
test('a late takeover cannot cash out a passenger ride', () => {
  const g = board()
  run(g, 550)
  const { x, y, a, speed } = g.p
  assert.ok(takeHelm(g))
  assert.equal(g.p.x, x)
  assert.equal(g.p.y, y)
  assert.equal(g.p.a, a)
  assert.equal(g.p.speed, speed)
  const f = g.ferry
  f.gate = passage(f).gates.length - 1
  const q = ferryGoal(f)
  Object.assign(g.p, { x: q.x, y: q.y, throttle: 0, speed: 0 })
  run(g, 140)
  assert.ok(!f.partial)
  assert.equal(f.served, 0)
  assert.equal(f.leg, 1)
  assert.equal(g.money, 0)
})
test('skipping buoys or leaving the ring resets loading and a resumed stop pays only once', () => {
  const g = board(0, false)
  const f = g.ferry,
    leg = passage(f),
    q = leg.gates.at(-1)
  function move(p) {
    Object.assign(g.p, { x: p.x, y: p.y, throttle: 0, speed: 0 })
  }
  move(q)
  run(g, 150)
  assert.equal(g.money, 0)
  for (const point of leg.gates) {
    move(point)
    run(g, 1)
  }
  run(g, 80)
  assert.ok(f.loading > 0)
  move(leg.gates[0])
  run(g, 1)
  assert.equal(f.loading, 0)
  move(q)
  run(g, 65)
  const h = copy(g)
  run(h, 80)
  assert.equal(h.money, leg.pay)
  assert.equal(h.ferry.served, 1)
  const j = copy(h)
  run(j, 145)
  assert.equal(j.money, leg.pay)
  endFerry(j)
  assert.equal(j.place, docks[10])
  assert.equal(j.money, leg.pay)
  assert.equal(j.crossings, 1)
})
test('active service prevents city shortcuts and incompatible saves are rejected', () => {
  const g = board()
  const x = g.p.x
  g.visitCity(docks[8])
  g.visitPark()
  assert.equal(g.p.x, x)
  assert.ok(!boardFerry(g, 1, true))
  for (const fields of [
    { line: -1 },
    { leg: 18 },
    { gate: 20 },
    { age: 13 },
    { cash: 500 },
    { loading: 0.8 },
    { partial: true },
    { requested: 1 },
  ]) {
    const data = save(g)
    Object.assign(data.world.ferry, fields)
    assert.throws(() => recover(data))
  }
  const old = save(new Game())
  delete old.world.crossings
  assert.equal(recover(old).game.crossings, 0)
  const busy = new Game()
  busy.alertPolice()
  assert.ok(!boardFerry(busy, 0, true))
})
test('a closing ferry yields, blocks a motorboat hull and resumes after the channel clears', () => {
  const g = new Game()
  g.clock = 2
  const before = scheduled(0, g.clock)
  const ahead = (d) => ({
    x: before.x + Math.sin(before.a) * d,
    y: before.y - Math.cos(before.a) * d,
  })
  Object.assign(g.p, ahead(93), {
    boat: true,
    throttle: 50,
    speed: 50,
    a: before.a + Math.PI,
  })
  g.clock += 1 / 90
  tickHarbor(g, 1 / 90, ahead(95))
  assert.ok(g.harbor[0].waiting)
  assert.equal(trafficPose(g, 0).speed, 0)
  const h = copy(g)
  assert.deepEqual(h.harbor, g.harbor)
  Object.assign(h.p, ahead(73))
  h.clock += 1 / 90
  tickHarbor(h, 1 / 90, ahead(77))
  assert.ok(dist(h.p, ahead(77)) < 0.01)
  assert.equal(h.p.speed, 0)
  Object.assign(h.p, ahead(750))
  h.clock += 1 / 90
  tickHarbor(h, 1 / 90, h.p)
  assert.equal(h.harbor[0].waiting, false)
  assert.ok(trafficPose(h, 0).speed > 0)
})
