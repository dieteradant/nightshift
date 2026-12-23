import test from 'node:test'
import assert from 'node:assert/strict'
import { Quality } from '../src/quality.js'
import { Moon } from '../src/moonlight.js'

test('Fast graphics skips shadows and bloom, and Auto drops them only when slow', () => {
  const q = new Quality()
  assert.equal(q.effects('high'), true)
  assert.equal(q.effects('low'), false)
  assert.equal(q.effects('auto'), true)
  // 25 frames a second, improving a little at every step down.
  for (let i = 0; i < 900 && q.level < 2; i++)
    q.sample(0.04 * 0.85 ** q.level, 'auto')
  assert.equal(q.level, 2)
  assert.equal(q.effects('auto'), false)
  assert.equal(q.effects('high'), true)
})

test('The shadow map covers the frame and moves in whole texels', () => {
  const moon = Object.create(Moon.prototype)
  const view = { x: 1000, y: -400, w: 1700, h: 1300 }
  const [cx, cy, hw, hh] = moon.cover(view)
  assert.ok(cx - hw < view.x - view.w / 2 && cx + hw > view.x + view.w / 2)
  assert.ok(cy - hh < view.y - view.h / 2 && cy + hh > view.y + view.h / 2)
  for (let d = 0; d < 9; d += 0.37) {
    const [x, , w] = moon.cover({ ...view, x: view.x + d })
    assert.equal(w, hw)
    const texels = (x - cx) / ((2 * hw) / 2048)
    assert.ok(Math.abs(texels - Math.round(texels)) < 1e-6)
  }
})
