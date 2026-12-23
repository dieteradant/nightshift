import test from 'node:test'
import assert from 'node:assert/strict'
import { axis, controls, Pads } from '../src/gamepad.js'

const pad = (axes = [0, 0], held = []) => ({
  index: 0,
  connected: true,
  mapping: 'standard',
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({
    pressed: held.includes(i),
    value: held.includes(i) ? 1 : 0,
  })),
})
test('the stick ignores drift and steers in proportion', () => {
  assert.equal(axis(0.1), 0)
  assert.equal(axis(-1), -1)
  const soft = controls(pad([0.4, 0]), true).steer,
    hard = controls(pad([0.9, 0]), true).steer
  assert.ok(soft > 0 && soft < hard && hard < 1)
  assert.equal(controls(pad([0.9, 0]), true).down.size, 0)
})
test('on foot the stick becomes directions, including diagonals', () => {
  assert.deepEqual([...controls(pad([0, -1]), false).down], ['up'])
  assert.deepEqual([...controls(pad([0.8, 0.8]), false).down].sort(), [
    'down',
    'right',
  ])
})
test('letting go of the controller never releases a held key', () => {
  const pads = new Pads(),
    keys = new Set(['left'])
  pads.drive('solo', pad([0, 0], [7, 0]), keys, true)
  assert.deepEqual([...keys].sort(), ['boost', 'left', 'up'])
  // A menu clears the keys. The held trigger resumes on the next frame.
  keys.clear()
  keys.add('left')
  pads.drive('solo', pad([0, 0], [7]), keys, true)
  assert.deepEqual([...keys].sort(), ['left', 'up'])
  pads.drive('solo', null, keys, true)
  assert.deepEqual([...keys], ['left'])
  assert.equal(keys.steer, 0)
})
test('one-shot buttons fire once per press', () => {
  const pads = new Pads()
  assert.deepEqual(pads.pressed(pad()), [])
  assert.deepEqual(pads.pressed(pad([0, 0], [3])), [3])
  assert.deepEqual(pads.pressed(pad([0, 0], [3])), [])
})
