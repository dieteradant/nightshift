import assert from 'node:assert/strict'
import { roads, along } from '../src/island.js'
import { lane, driveSegment } from '../src/avenues.js'
import { wallContact } from '../src/lots.js'
import { random } from '../src/random.js'
const p = { x: 100000, y: 100000 }
let passes = 0,
  total = 0
const failures = []
for (const r of roads) {
  if (r.len < 560 || r.y < 19900 || lane(r, 1) !== 18 || lane(r, -1) !== -18)
    continue
  for (const d of [1, -1]) {
    const center = r.len * 0.5,
      s = center - d * 236
    const c = {
      ...along(r, s, 18 * d),
      a: r.a + (d < 0 ? Math.PI : 0),
      s,
      d,
      segment: r,
      speed: 83,
      pace: 98,
      style: 1,
      choose: random(17),
    }
    const block = {
      ...along(r, center, 18 * d),
      a: c.a,
      parked: true,
      speed: 0,
    }
    let pass = false
    total++
    for (let n = 0; n < 570; n++) {
      driveSegment(c, 1 / 90, p, n / 90, [c], [block])
      if (c.bypass) {
        if (!pass) passes++
        pass = true
        if (n % 8 === 0 && wallContact(c, 11, 25)) {
          failures.push([r.name, r.id, d, ~~c.s])
          break
        }
      }
      if ((pass && !c.bypass) || (n > 145 && !pass)) break
    }
  }
}
console.log({
  total,
  passes,
  hits: failures.length,
  failures: failures.slice(0, 12),
})
assert.ok(total >= 1000 && passes > 850)
assert.deepEqual(failures, [])
