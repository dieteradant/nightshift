import { Game } from '../src/game.js'
import { stream, driveSegment } from '../src/avenues.js'
import { phaseAt } from '../src/signals.js'
import { sights } from '../src/places.js'
import assert from 'node:assert/strict'

// Use the same mix of routes and initial traffic as arriving via the map.
// Run a fixed cohort for two cycles of even a five-way intersection.
for (const name of [
  'Financial District',
  'SoHo',
  'Lower East Side',
  'Chambers St · West Broadway',
  'Park Pl · Church St',
]) {
  const g = new Game()
  g.visitCity(sights.find((s) => s.name === name))
  stream(g)
  const cars = g.traffic.filter((c) => c.segment)
  const shared = new Set(),
    stopped = new Set(),
    restarted = new Set()
  let left = 0,
    right = 0,
    straight = 0,
    red = 0,
    curves = 0,
    splits = 0,
    maxError = 0,
    maxRotation = 0
  const frames = 48 * 90
  for (let n = 0; n < frames; n++) {
    const time = n / 90
    const inside = new Map()
    for (const c of cars) {
      const road = c.segment,
        turn = c.turn,
        wasCommitted = turn?.committed
      const { x, y, a } = c
      driveSegment(c, 1 / 90, g.p, time, cars)
      // Compare the actual travel and heading to the simulated speed.
      // A lane jump or an abrupt change of tangent should fail this drive.
      maxError = Math.max(
        maxError,
        Math.abs(Math.hypot(c.x - x, c.y - y) - c.speed / 90),
      )
      maxRotation = Math.max(
        maxRotation,
        Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a))),
      )
      const t = c.turn
      if (t?.light && !wasCommitted && phaseAt(t.light, time) === 'red') {
        if (t.committed && !c.clearing) red++
        if (
          !t.committed &&
          !c.speed &&
          Math.abs(c.s - t.light.bar + 26 * c.d) < 0.1
        )
          stopped.add(c)
      }
      if (t?.light && t.committed && !wasCommitted && !c.clearing) {
        for (const other of cars) {
          if (
            other === c ||
            other.segment !== road ||
            other.d !== c.d ||
            !other.turn?.committed ||
            other.turn.next === t.next
          )
            continue
          // The lead car is still on the same incoming lane graph edge
          // but has cleared the path of a driver choosing a different exit.
          assert.ok(other.turn.distance > 0)
          assert.ok(Math.hypot(c.x - other.x, c.y - other.y) > 32)
          splits++
          break
        }
      }
      if (t?.light && t.committed && t.distance > 0) {
        const others = inside.get(t.node) ?? []
        for (const other of others) {
          if (other.segment === c.segment) {
            if (t.next !== other.turn.next)
              assert.ok(Math.hypot(c.x - other.x, c.y - other.y) > 32)
            continue
          }
          // Independent queues sharing a green must keep their bodies
          // separated all the way through the bend.
          assert.equal(t.light.offset, other.turn.light.offset)
          assert.notEqual(t.next, other.turn.next)
          assert.ok(Math.hypot(c.x - other.x, c.y - other.y) > 30)
          if (t.indicator === 1) shared.add(t)
          if (other.turn.indicator === 1) shared.add(other.turn)
        }
        others.push(c)
        inside.set(t.node, others)
      }
      if (road !== c.segment && turn) {
        if (stopped.has(c)) restarted.add(c)
        if (turn.indicator === 1) right++
        else if (turn.indicator === -1) left++
        else if (turn.junction) straight++
        else curves++
      }
    }
  }
  console.log(name, {
    cars: cars.length,
    left,
    right,
    straight,
    curves,
    sharedRightTurns: shared.size,
    splits,
    maxError,
    maxRotation,
    red,
    stopped: stopped.size,
    restarted: restarted.size,
  })
  assert.equal(red, 0)
  assert.ok(shared.size > 0 && splits > 0)
  assert.ok(maxError < 0.01 && maxRotation < 0.05)
  assert.ok(
    cars.length >= 60 &&
      left > 10 &&
      right > 10 &&
      curves > 0 &&
      straight > 10 &&
      restarted.size > 15 &&
      restarted.size >= stopped.size * 0.8,
  )
}
