import test from 'node:test'
import assert from 'node:assert/strict'
import {
  playback,
  panels,
  clipCount,
  framesPerClip,
} from '../src/billboards.js'

test('each panel stays on its playlist through clip changes and loop boundaries', () => {
  const frames = new Float32Array(panels.length * 3)
  const seen = panels.map(() => new Set())
  for (let i = 0; i < 600; i++) {
    playback(i / 30, frames)
    for (const { id, clips } of panels) {
      const a = frames[id * 3],
        b = frames[id * 3 + 1],
        mix = frames[id * 3 + 2]
      const clip = Math.floor(a / framesPerClip)
      assert.ok(clip >= 0 && clip < clipCount && clips.includes(clip))
      seen[id].add(clip)
      assert.ok(mix >= 0 && mix <= 1)
      assert.equal(
        b,
        (a + 1) % framesPerClip
          ? a + 1
          : clips[(clips.indexOf(clip) + 1) % clips.length] * framesPerClip,
      )
    }
  }
  for (const { id, clips } of panels) assert.deepEqual(seen[id], new Set(clips))
})
