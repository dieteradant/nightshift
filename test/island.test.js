import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import {
  lots,
  roads,
  visible,
  span,
  along,
  core,
  onLand,
  onSpan,
  district,
} from '../src/island.js'
import {
  stations,
  interiors,
  docks,
  places,
  sights,
  helm,
} from '../src/places.js'
import { board } from '../src/inside.js'
import { wallContact } from '../src/lots.js'

function tick(g, seconds, ...actions) {
  const keys = new Set(actions)
  for (let i = 0; i < seconds * 90; i++) g.step(1 / 90, keys)
}

test('the street survey stays open at car scale, including angled blocks downtown', () => {
  assert.ok(roads.length > 7000 && lots.length > 12000)
  let crooked = 0,
    les = 0
  for (const r of roads) {
    const p = along(r, r.len / 2)
    if (p.y > 28000 && Math.abs(r.dx) > 0.15 && Math.abs(r.dy) > 0.15) crooked++
    assert.ok(!wallContact(p, 11, 25), r.name)
  }
  for (const lot of lots)
    if (district({ x: lot.cx, y: lot.cy }) === 'Lower East Side') {
      assert.ok(lot.floors <= 6)
      les++
    }
  assert.ok(crooked > 500 && les > 100)
  for (const target of [...sights, ...places]) {
    const p = { ...target }
    assert.ok(p.kind ? constrain(p, 4, 4) : constrain(p), p.name)
    assert.ok(dist(p, target) < 0.001, p.name)
  }
})

test('Lower East Side streets have solid low-rise blocks on both sides', () => {
  for (const [x, y] of [
    [14399, 24619],
    [11040, 28094],
  ]) {
    const nearby = [...visible({ x, y, w: 700, h: 700 }, 'lots')]
    for (const side of [-1, 1]) {
      const row = nearby.filter((lot) => (lot.cx - x) * side > 70)
      assert.ok(row.length >= 2)
      for (const lot of row) {
        const center = { x: lot.cx, y: lot.cy }
        assert.ok(onLand(center))
        assert.ok(lot.floors >= 3 && lot.floors <= 6)
        assert.ok(wallContact(center, 4, 4))
      }
    }
  }
  // The park between FDR Drive and the East River remains open land.
  const path = { x: 15960, y: 26361, w: 120, h: 450 }
  assert.ok(onLand(path))
  assert.equal(visible(path, 'lots').size, 0)
})

test('cross the Brooklyn Bridge, keep vehicles on the deck and boats below it', () => {
  for (let t = 0; t < span.len; t += 9)
    for (let side of [-55, 55]) {
      const p = along(span, t, side)
      assert.ok(constrain(p))
      assert.ok(dist(p, along(span, t, side)) < 0.01)
    }
  const mid = along(span, span.len / 2)
  assert.equal(onLand(mid), false)
  assert.ok(onSpan(mid))
  const edge = along(span, span.len / 2, 104)
  assert.ok(constrain(edge))
  assert.ok(dist(edge, mid) < 100)
  const boat = { ...mid, a: span.a + Math.PI / 2, throttle: 240 }
  for (let i = 0; i < 90; i++) helm(boat, 1 / 90, new Set(['up']))
  assert.ok(!onLand(boat) && !onSpan(boat) && dist(boat, mid) > 150)
  assert.equal(constrain({ ...boat }), false)
})

test('all piers launch, respect land boundaries, and let the player return on foot', () => {
  const g = new Game()
  for (const port of docks) {
    g.visitCity(port)
    assert.equal(g.place, port)
    g.useCar()
    assert.ok(g.p.boat)
    assert.ok(!onLand(g.p))
    tick(g, 1, 'up')
    assert.ok(dist(g.p, port.boat) > 160, port.name)
    tick(g, 5, 'down')
    assert.ok(!onLand(g.p))
    assert.ok(dist(g.p, port.boat) < 200)
    g.useCar()
    assert.ok(g.p.onFoot && !g.p.boat)
    assert.equal(g.place, port)
  }
})

test('walk to the subway, ride to every platform and keep the car parked', () => {
  const g = new Game()
  g.traffic = []
  g.useCar()
  const parked = g.parked[0]
  tick(g, 1.9, 'up', 'left', 'boost')
  assert.equal(g.place, stations[0])
  g.useCar()
  assert.ok(g.room.station)
  for (let j = 1; j < stations.length; j++) {
    board(g, j)
    assert.equal(g.room.to, stations[j])
    tick(g, 3.4)
    assert.equal(g.room.place, stations[j])
    assert.ok(dist(g.p, stations[j]) < 0.001)
  }
  g.useCar()
  assert.ok(!g.room && g.p.onFoot)
  assert.equal(g.parked[0], parked)
  assert.equal(district(g.p), 'Downtown Brooklyn')
})

test('interiors have solid furniture, a walkable exit and preserve the street position', () => {
  const g = new Game()
  for (const place of interiors) {
    g.visitCity(place)
    g.useCar()
    assert.equal(g.room.place, place)
    assert.ok(g.room.furniture.length > 4)
    const solid = g.room.furniture[0]
    const actor = g.room.actor
    Object.assign(actor, { x: solid.x + solid.w / 2, y: solid.y + solid.h + 8 })
    tick(g, 0.15, 'up')
    assert.ok(actor.y >= solid.y + solid.h + 7)
    Object.assign(actor, { x: 0, y: 106 })
    tick(g, 0.18, 'up')
    assert.ok(g.room.actor.y < 100)
    for (let i = 0; i < 105 && g.room; i++) g.step(1 / 90, new Set(['down']))
    assert.ok(!g.room)
    assert.ok(g.p.onFoot && dist(g.p, place) < 0.001)
  }
})

test('a downtown excursion streams local cars and resumes the courier run', () => {
  const g = new Game()
  const start = { ...g.p }
  g.visitCity(sights[1])
  tick(g, 0.3)
  assert.ok(!core(g.p) && !g.goal)
  assert.ok(g.traffic.some((c) => c.segment && dist(g.p, c) < 640))
  g.visitPark()
  assert.ok(dist(g.p, start) < 0.01)
  assert.ok(g.goal)
})
