import test from 'node:test'
import assert from 'node:assert/strict'
import { plazaCrowd } from '../src/crowds.js'
import { north, south, H, RY, RX } from '../src/broadway.js'

function snapshot(row, time) {
  const result = new Map()
  plazaCrowd(row, time, (x, y, angle, stride, id) =>
    result.set(id, { x, y, angle, stride }),
  )
  return result
}
test('plaza walkers stay on the pedestrian side of the curb and clear the steps', () => {
  for (let row = 0; row < south - north; row++) {
    for (let t = 0; t < 120; t += 0.25) {
      plazaCrowd(row, t, (x, y, angle, stride) => {
        assert.ok(Math.abs(x) > RX + 3 && y > 3 && y < H - 2 * RY - 3)
        assert.ok(Number.isFinite(angle) && Number.isFinite(stride))
        if (row === 0 && y > 20 && y < 180)
          assert.ok(x < -280 + y * 0.24 || x > -160)
      })
    }
  }
})
test('individual paths advance independently and pause with the simulation clock', () => {
  for (let row = 0; row < south - north; row++) {
    const a = snapshot(row, 4),
      b = snapshot(row, 5)
    assert.deepEqual(a, snapshot(row, 4))
    assert.equal(a.size, b.size)
    const movement = new Set()
    for (const [id, p] of a) {
      const q = b.get(id)
      assert.ok(q.stride > p.stride)
      movement.add(Math.round(Math.hypot(p.x - q.x, p.y - q.y)))
    }
    assert.ok(movement.size > 8)
  }
})
