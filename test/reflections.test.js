import test from 'node:test'
import assert from 'node:assert/strict'
import { roughness } from '../src/billboards.js'

test('pavement reflections sample the screen and fade out at the edges', () => {
  const { texel, pool, streak } = roughness()
  assert.equal(texel.length, 160 * 144)
  // Every point mirrors a whole pixel of the 32 by 12 screen sample.
  assert.ok(texel.every((p) => p % 4 === 0 && p < 32 * 12 * 4))
  assert.ok(pool.every((v) => v >= 0 && v <= 1))
  assert.ok(streak.every((v) => v >= 0 && v <= 1.5))
  const row = (values, y) => values.slice(y * 160, (y + 1) * 160)
  const sum = (values) => values.reduce((a, b) => a + b, 0)
  // Brightest by the screen, dark at the left edge and the far end.
  assert.ok(sum(row(pool, 0)) > 20 * sum(row(pool, 130)))
  assert.equal(pool[0], 0)
  // The roughness stays put, so signs change without the pavement crawling.
  assert.deepEqual(roughness().texel, texel)
  assert.deepEqual(roughness().streak, streak)
})
