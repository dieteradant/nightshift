// A 16-bar studio loop at 120 BPM. Render the parts once and keep their
// playheads synchronized so unlocking an instrument never shifts the beat.
import { random } from './random.js'
export function mix(ctx, output = ctx.destination) {
  const rate = 24000,
    length = rate * 32
  const tracks = Array.from({ length: 3 }, () =>
    ctx.createBuffer(1, length, rate),
  )
  const noise = random(944)
  const tau = Math.PI * 2
  function note(layer, at, duration, level, wave) {
    const samples = tracks[layer].getChannelData(0)
    const start = Math.round(at * rate)
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate
      const envelope = Math.min(1, t * 400, (duration - t) * 24)
      samples[(start + i) % length] += wave(t) * level * envelope
    }
  }
  function tone(layer, at, duration, midi, level) {
    const w = tau * 440 * 2 ** ((midi - 69) / 12)
    note(
      layer,
      at,
      duration,
      level,
      (t) =>
        (Math.sin(w * t) +
          0.26 * Math.sin(2 * w * t) +
          0.12 * Math.sin(3.008 * w * t)) *
        Math.exp(-t * (layer === 2 ? 4 : 2)),
    )
  }
  const roots = [38, 34, 41, 36, 38, 34, 33, 36]
  for (let bar = 0; bar < 16; bar++) {
    const at = bar * 2,
      root = roots[bar % 8]
    for (const beat of [0, 0.75, 1, bar % 2 ? 1.625 : 1.75])
      note(
        0,
        at + beat,
        0.32,
        0.6,
        (t) =>
          Math.sin(tau * (51 * t + 3.4 * (1 - Math.exp(-45 * t)))) *
          Math.exp(-12 * t),
      )
    for (const beat of [0.5, 1.5])
      note(
        0,
        at + beat,
        0.2,
        0.25,
        (t) =>
          (noise() * 2 - 1 + 0.36 * Math.sin(189 * t * tau)) *
          Math.exp(-19 * t),
      )
    for (let j = 0; j < 8; j++) {
      let last = 0
      note(
        0,
        at + j / 4 + (j % 2 ? 0.013 : 0),
        0.11,
        j % 2 ? 0.1 : 0.045,
        (t) => {
          const x = noise()
          const h = x - last
          last = x
          return h * Math.exp(-32 * t)
        },
      )
    }
    for (const [delay, semitones, len] of [
      [0, 0, 0.32],
      [0.375, 12, 0.14],
      [0.75, 7, 0.19],
      [1, 0, 0.42],
      [1.625, bar % 2 ? 7 : 12, 0.21],
    ])
      tone(1, at + delay, len, root + semitones, 0.4)
    const third = [38, 33].includes(root) ? 3 : 4
    for (const interval of [
      0,
      third,
      7,
      root === 34 || root === 41 ? 11 : 10,
    ]) {
      tone(2, at + 0.24, 0.78, root + 24 + interval, 0.105)
      tone(2, at + 1.23, 0.45, root + 24 + interval, 0.085)
    }
    const melody = [
      69, 72, 76, 74, 72, 69, 67, 65, 69, 77, 76, 72, 69, 64, 67, 62,
    ]
    for (const [i, pitch] of melody
      .slice((bar % 8) * 2, (bar % 8) * 2 + 2)
      .entries()) {
      const offset = bar >= 8 && bar % 2 ? 12 : 0
      tone(2, at + i * 0.875, 0.58, pitch + offset, 0.18)
      tone(2, at + i * 0.875 + 0.375, 0.46, pitch + offset, 0.06)
    }
  }
  const start = ctx.currentTime + 0.025
  const faders = tracks.map((buffer) => {
    const loop = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = 0
    loop.buffer = buffer
    loop.loop = true
    loop.connect(gain).connect(output)
    loop.start(start, start % 32)
    return gain.gain
  })
  let last = -1
  return (count) => {
    if (count === last) return
    last = count
    faders.forEach((v, i) =>
      v.setTargetAtTime(
        i < count ? 0.17 : 0,
        ctx.currentTime,
        count ? 0.15 : 0.035,
      ),
    )
  }
}
