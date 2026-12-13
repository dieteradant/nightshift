import test from 'node:test'
import assert from 'node:assert/strict'
import { parkTop, parkBottom, W } from '../src/broadway.js'
import { parkView } from '../src/relief.js'

function camera(x, y) {
  return parkView({ x, y, w: 1200, h: 800 }, { x, y, ground: 0, air: 0 })
}

test('the camera stays steady along the avenues and clears the south-side roofs', () => {
  for (const x of [W, 4 * W]) {
    const pitch = camera(x, parkTop + 700).angle
    for (let y = parkTop + 700; y < parkBottom - 700; y += 50)
      assert.equal(camera(x, y).angle, pitch)
  }
  // With the view centred on the car, a 19-storey roof south of the
  // road must project behind the rear bumper, even in the outer lane.
  for (let inset = -60; inset <= 500; inset += 5) {
    const { angle } = camera(2 * W, parkBottom - inset)
    const clearance = (96 + inset) * Math.cos(angle) - 19 * 19 * Math.sin(angle)
    assert.ok(clearance > 25)
  }
  assert.ok(camera(2 * W, parkTop + 1200).angle > 0.8)
})

test('camera projection changes finish before the terrain begins to tilt', () => {
  const centre = (parkTop + parkBottom) / 2
  for (let offset = -360; offset <= 500; offset += 5) {
    for (const view of [
      camera(W + offset, centre),
      camera(4 * W - offset, centre),
      camera(2 * W, parkBottom - offset),
      camera(2 * W, parkTop + offset),
    ]) {
      if (!view) continue
      assert.ok(view.blend === 1 || view.angle === 0)
    }
  }
})
