import assert from 'node:assert/strict'
import { Duel, courses } from '../src/duo.js'
import { rideAvailable } from '../src/duo-street.js'
const idle = new Set(),
  fast = new Set(['up', 'boost']),
  sprint = new Set(['right', 'boost'])
// Use the passenger prompt as the input cue. No teleports or overrides.
const m = new Duel(courses[0], 'roam', undefined, 2)
const [a, b] = m.drivers
m.use(0)
let peak = 0
while (!m.result && m.elapsed < 91) {
  if (!m.passenger && rideAvailable(b)) m.use(1)
  m.step(1 / 90, [m.passenger ? fast : idle, m.passenger ? idle : sprint])
  peak = Math.max(peak, a.patrols.length)
}
assert.ok(peak >= 4)
assert.ok(m.passenger === b)
assert.ok(m.result?.success, m.result?.reason)
assert.equal(a.escapes, 1)
assert.equal(b.escapes, 1)
assert.equal(a.patrols.length, 0)
console.log(
  'Shared escape',
  m.elapsed.toFixed(1),
  's, peak',
  peak,
  'police cars',
)
const hard = new Duel(courses[0], 'roam', undefined, 6)
hard.use(0)
hard.use(1)
let road = false,
  air = false
while (!hard.result && hard.elapsed < 25) {
  hard.step(1 / 90, [fast, fast])
  road ||= hard.drivers.some((g) => g.blockade)
  air ||= hard.drivers.every((g) => g.airUnit)
}
assert.ok(road && air)
assert.match(hard.result?.reason, /busted/)
console.log('Six stars, air units and roadblocks', hard.result.reason)
