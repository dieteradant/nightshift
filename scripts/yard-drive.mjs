import assert from 'node:assert/strict'
import { verticalRed, H } from '../src/broadway.js'
import { Game, constrain } from '../src/game.js'
import { findTruck, useHitch, parkedInBay, yards } from '../src/yards.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

// Drive the Ninth Avenue leg with live traffic. Approach the next red
// signal with enough room for both the crossing and the cab.
const reload = (g) =>
  recover(
    JSON.parse(
      JSON.stringify(
        snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
      ),
    ),
  ).game
let g = new Game()
findTruck(g, constrain)
assert.equal(g.targetCar?.cabId, 0)
g.useCar()
for (let i = 0; i < 140; i++) g.step(1 / 90, new Set(['down']))
assert.ok(useHitch(g, constrain))
g = reload(g)
const stops = new Set()
for (let frame = 0; frame < 9800; frame++) {
  const p = g.p,
    t = g.hitched
  const d = t.y - yards[1].bay.y
  const j = Math.round(p.y / H),
    red = verticalRed(g.clock, 0, j)
  const stop = p.y - j * H - 160
  let target = Math.min(175, Math.sqrt(Math.max(0, d - 12) * 500))
  if (
    red &&
    stop >= -20 &&
    stop < 189 &&
    (p.speed * p.speed) / 800 < stop + 10
  ) {
    target = Math.min(target, Math.sqrt(Math.max(0, stop - 6) * 520))
    if (p.speed < 3) stops.add(j)
  }
  for (const c of g.traffic) {
    const delta = p.y - c.y
    if (
      delta > 0 &&
      delta < 135 &&
      Math.abs(c.x - p.x) < 23 &&
      Math.cos(c.a) > 0.8
    )
      target = Math.min(
        target,
        Math.sqrt(c.speed ** 2 + 510 * Math.max(0, delta - 70)),
      )
  }
  const key =
    d < 18
      ? 'brake'
      : p.speed > target + 4
        ? 'down'
        : target < 5
          ? 'brake'
          : p.speed < target
            ? 'up'
            : null
  g.step(1 / 90, key ? new Set([key]) : new Set())
  assert.equal(g.heat, 0)
  assert.equal(g.p.damage, 0)
  if (frame === 550) g = reload(g)
  if (parkedInBay(g.hitched) && g.p.speed < 7) {
    assert.ok(useHitch(g, constrain))
    break
  }
}
assert.ok(!g.hitched && stops.size > 1)
assert.equal(g.money, 450)
g = reload(g)
assert.equal(g.money, 450)
assert.equal(g.parked.find((c) => c.cargoId === 0).origin, 1)
console.log(
  'Ninth Avenue •',
  stops.size,
  'red light stops • $450 delivered • no damage or police alerts',
)
