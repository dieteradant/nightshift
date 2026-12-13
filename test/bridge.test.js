import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import {
  roads,
  gap,
  span,
  station,
  lateral,
  along,
  nearest,
  underSpan,
  piers,
  towers,
} from '../src/island.js'
import { sights, helm } from '../src/places.js'
import { sameLevel, nearbyCar } from '../src/access.js'

const forward = new Set(['up'])
function drive(point) {
  const game = new Game()
  game.relocate(point, false)
  game.traffic = []
  game.nextStream = Infinity
  return game
}
test('enter at street level, drive both ramps and descend into the other borough', () => {
  for (const dir of [1, -1]) {
    const start = along(span, dir === 1 ? -30 : span.len + 25, dir * 37)
    const game = drive({
      ...start,
      deck: false,
      a: span.a + (dir < 0 ? Math.PI : 0),
    })
    const { p } = game
    let peak = 0
    for (let i = 0; i < 2340; i++) {
      game.step(1 / 90, forward)
      peak = Math.max(peak, p.ground)
      if (station(p) > 120 && station(p) < span.len - 120) assert.ok(p.deck)
      assert.ok(Math.abs(lateral(p) - dir * 37) < 0.01)
    }
    assert.ok(peak > 200)
    assert.ok(dir === 1 ? station(p) > span.len : station(p) < 0)
    assert.equal(p.ground, 0)
    assert.equal(p.deck, false)
  }
})
test('Pearl and Water Street pass underneath with uninterrupted steering and street identity', () => {
  for (const street of ['Pearl St', 'Water St']) {
    const game = new Game()
    game.visitCity(
      sights.find((s) => s.name === street + ' · Under Brooklyn Bridge'),
    )
    const { p } = game
    let under = false
    for (let i = 0; i < 194; i++) {
      game.step(1 / 90, forward)
      assert.equal(p.ground, 0)
      assert.equal(p.deck, false)
      if (underSpan(p)) {
        under = true
        assert.equal(nearest(p).name, street)
      }
    }
    assert.ok(under && lateral(p) > 114)
    assert.ok(p.speed > 300)
    assert.equal(game.heat, 0)
  }
})
test('bridge piers are solid but every crossing street stays clear', () => {
  for (const t of piers) {
    const q = { ...along(span, t), deck: false }
    const start = { ...q }
    assert.ok(constrain(q))
    assert.ok(dist(q, start) > 25)
  }
  for (const r of roads) {
    if (gap({ x: r.cx, y: r.cy }, span) > r.len / 2 + 150) continue
    for (let t = 0; t < r.len; t += 9) {
      const q = along(r, t)
      if (gap(q, span) > 150) continue
      assert.ok(constrain(q) && dist(q, along(r, t)) < 0.01, r.name)
    }
  }
  const boat = {
    ...along(span, towers[0], -204),
    a: span.a + Math.PI / 2,
    boat: true,
    throttle: 240,
  }
  for (let i = 0; i < 90; i++) helm(boat, 1 / 90, forward)
  assert.ok(lateral(boat) < -167)
})
test('walkers and parked cars retain their level and cannot interact through the deck', () => {
  const game = drive(along(span, 1922, 36))
  game.useCar()
  assert.ok(game.p.onFoot && game.p.deck && game.p.ground > 150)
  const parked = game.parked[0]
  assert.equal(nearbyCar(game), parked)
  game.useCar()
  assert.ok(!game.p.onFoot && game.p.deck)
  game.relocate({ ...parked, deck: false }, true)
  game.parked.push(parked)
  assert.equal(nearbyCar(game), null)
  assert.ok(!sameLevel(game.p, parked))
  assert.equal(game.p.ground, 0)
})
