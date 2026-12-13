import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { Game } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import {
  available,
  broadcasts,
  cycle,
  nowPlaying,
  selectStation,
  studio,
  tuned,
} from '../src/dial.js'
import { reception, Receiver } from '../src/receiver.js'

test('all four live schedules cue each song, wrap cleanly, and ship all nine masters', () => {
  const files = new Set()
  for (const [id, b] of broadcasts.entries()) {
    for (const song of b.songs) {
      assert.equal(nowPlaying(id, song.start).song, song)
      const during = nowPlaying(id, b.duration * 4 + song.start + 1)
      assert.equal(during.song, song)
      assert.ok(Math.abs(during.offset - 1) < 1e-6)
      if (id === studio) continue
      files.add(song.file)
      assert.ok(
        statSync(new URL('../public/' + song.file, import.meta.url)).size >
          500000,
      )
    }
    assert.equal(nowPlaying(id, b.duration).song, b.songs[0])
  }
  assert.equal(files.size, 9)
})

test('cycling skips the locked studio, presets persist independently and invalid settings fall back', () => {
  const f = profile(),
    g = new Game()
  const c = f.radio
  assert.equal(tuned(c, 9), 1)
  assert.equal(tuned(c, 0), 0)
  assert.equal(tuned(c, 3), 3)
  assert.equal(available(c, studio), false)
  assert.equal(selectStation(c, 9, studio), false)
  assert.ok(cycle(c, 9, 1))
  assert.equal(tuned(c, 9), 3)
  assert.ok(cycle(c, 9, 1))
  assert.equal(tuned(c, 9), 0)
  assert.ok(cycle(c, 9, -1))
  assert.equal(tuned(c, 9), 3)
  c.volume = 1
  c.score = 800
  c.best[0] = 1432
  assert.ok(selectStation(c, 0, studio))
  assert.equal(tuned(c, 9), 3)
  const data = JSON.parse(JSON.stringify(snapshot(g, null, f)))
  const restored = recover(data)
  assert.equal(tuned(restored.game.radio, 0), studio)
  assert.equal(tuned(restored.game.radio, 9), 3)
  assert.equal(restored.game.radio.volume, 1)
  data.radio.best[0] = 0
  data.radio.volume = 43
  data.radio.presets[9] = -1
  assert.equal(recover(data).career.radio.presets, undefined)
  assert.equal(recover(data).game.radio.volume, undefined)
})
test('on foot the parked radio pans and fades with distance, never through an interior', () => {
  const g = new Game()
  assert.equal(reception(g).gain, 1)
  g.heat = 1
  assert.ok(reception(g).gain < 1)
  g.heat = 0
  g.useCar()
  const near = reception(g)
  assert.ok(near.outside && near.gain < 0.44)
  const car = g.parked.at(-1)
  g.p.x = car.x + 90
  const far = reception(g)
  assert.ok(far.pan < 0 && far.gain < near.gain)
  g.room = {}
  assert.equal(reception(g), null)
  g.room = null
  g.p.x = car.x - 140
  assert.equal(reception(g), null)
  g.p.x = car.x - 16
  car.damage = 100
  assert.equal(reception(g), null)
})
function context() {
  const starts = [],
    stops = []
  const param = () => ({
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime(v) {
      this.value = v
    },
  })
  const node = () => ({
    gain: param(),
    pan: param(),
    frequency: param(),
    connect: (q) => q,
  })
  return {
    currentTime: 0,
    createGain: node,
    createBiquadFilter: node,
    createStereoPanner: node,
    createBufferSource: () => ({
      ...node(),
      start: (when, offset) => starts.push([when, offset]),
      stop: (t) => stops.push(t),
    }),
    decodeAudioData: async () => ({ duration: 90 }),
    starts,
    stops,
  }
}
const flush = () => new Promise((resolve) => setImmediate(resolve))
test('preloads once, schedules the following record on the audio clock and cancels on mute', async () => {
  const ctx = context(),
    card = profile().radio
  const r = new Receiver(ctx, async () => true),
    signal = { id: 1, gain: 1, pan: 0 }
  const end = broadcasts[1].songs[0].length
  ctx.currentTime = end - 2
  r.update(signal, card)
  await flush()
  assert.equal(ctx.starts.length, 2)
  assert.equal(ctx.starts[1][0], end)
  assert.equal(ctx.starts[1][1], 0)
  const next = r.upcoming
  ctx.currentTime = end + 0.02
  r.update(signal, card)
  assert.equal(r.playing, next)
  assert.equal(r.upcoming, null)
  assert.equal(ctx.starts.length, 2)
  card.muted = true
  r.update(signal, card)
  assert.equal(r.volume.gain.value, 0)
  assert.equal(ctx.stops.length, 2)
})
test('a late decode never plays over a newer station, and playback joins in progress', async () => {
  const ctx = context(),
    card = profile().radio,
    ready = []
  const r = new Receiver(
    ctx,
    () => new Promise((resolve) => ready.push(resolve)),
  )
  const signal = { id: 0, gain: 1, pan: 0 }
  r.update(signal, card)
  ctx.currentTime = 9
  r.update({ ...signal, id: 1 }, card)
  ctx.currentTime = 9.6
  ready[1](true)
  await flush()
  ready[0](true)
  await flush()
  assert.equal(ctx.starts.length, 1)
  assert.ok(Math.abs(ctx.starts[0][1] - 9.612) < 1e-8)
  assert.equal(r.playing.song.id, 1)
  r.update(null)
  assert.equal(ctx.stops.length, 1)
})
