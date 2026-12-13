// Render the station masters from the scores below. No downloaded samples.
// Run with Node and FFmpeg (libmp3lame) when changing a composition.
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { broadcasts } from '../src/dial.js'
import { random } from '../src/random.js'

const rate = 32000,
  tau = 2 * Math.PI
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
const sin = (t) => Math.sin(tau * t)
// Minor ninth, major seventh, suspended and dominant voicings.
const chords = [
  [0, 3, 7, 10, 14],
  [0, 4, 7, 11, 14],
  [0, 5, 7, 10, 14],
  [0, 4, 7, 10, 13],
]
// Each score has an eight-bar progression, a lead phrase in sixteenths,
// a bass rhythm and a second ending. Null notes leave space in the phrase.
const scores = [
  [
    [38, 0, 43, 2, 36, 1, 41, 1, 35, 0, 40, 3, 33, 0, 33, 2],
    [0, 3, 7, 10, 14, 12, 7, 5, 3, 0, 3, 5],
    [0, 6, 11, 14],
    3,
  ],
  [
    [34, 1, 34, 1, 33, 0, 38, 0, 31, 0, 36, 2, 41, 1, 41, 3],
    [7, 12, 14, 16, 19, 14, 11, 7, 4, 2, 4, 7],
    [0, 5, 8, 14],
    7,
  ],
  [
    [36, 0, 41, 0, 34, 2, 39, 1, 32, 1, 38, 0, 43, 2, 43, 3],
    [12, 7, 10, 14, 15, 12, 10, 7, 3, 2, 3, 5],
    [0, 7, 10, 13],
    5,
  ],
  [
    [41, 0, 41, 0, 37, 1, 39, 2, 41, 0, 44, 1, 39, 2, 36, 3],
    [0, 0, 7, 10, 12, 10, 7, 3, 5, 7, 3, 0],
    [0, 3, 6, 9, 10, 14],
    -2,
  ],
  [
    [35, 0, 38, 1, 40, 2, 35, 0, 35, 0, 43, 1, 40, 0, 42, 3],
    [7, 3, 0, 3, 5, 10, 7, 5, 0, 0, 3, 7],
    [0, 2, 6, 8, 11, 14],
    3,
  ],
  [
    [37, 0, 37, 0, 33, 1, 33, 1, 40, 1, 35, 2, 33, 1, 32, 3],
    [0, 3, 12, 10, 7, 5, 7, 3, 0, -2, 0, 3],
    [0, 3, 7, 10, 13],
    7,
  ],
  [
    [33, 0, 33, 0, 41, 1, 41, 1, 36, 1, 36, 1, 43, 2, 43, 2],
    [7, 12, 14, 15, 12, 7, 10, 3, 5, 7, 10, 7],
    [2, 5, 6, 10, 13, 14],
    3,
  ],
  [
    [40, 0, 36, 1, 43, 1, 38, 2, 40, 0, 36, 1, 33, 0, 35, 3],
    [0, 7, 10, 12, 19, 15, 7, 12, 14, 10, 7, 3],
    [2, 6, 7, 10, 14],
    -2,
  ],
  [
    [42, 0, 38, 1, 33, 1, 40, 2, 42, 0, 38, 1, 35, 0, 37, 3],
    [0, 3, 5, 7, 10, 14, 12, 7, 5, 3, 2, 3],
    [1, 2, 6, 9, 10, 14],
    5,
  ],
]
function render(song, index) {
  const [roots, melody, bass, ending] = scores[index]
  const soul = index < 3,
    house = index >= 6,
    variant = index % 3
  const rand = random(5824 + index),
    beat = 60 / song.bpm,
    n = Math.round(song.length * rate)
  const l = new Float32Array(n),
    r = new Float32Array(n)
  function play(start, len, level, pan, voice) {
    const first = Math.round(start * beat * rate),
      end = Math.min(n - first, Math.floor(len * rate))
    const left = level * Math.sqrt(1 - pan),
      right = level * Math.sqrt(1 + pan)
    for (let i = 0; i < end; i++) {
      const t = i / rate,
        v = voice(t) * Math.min(1, i / 65, (end - i) / 300)
      l[first + i] += v * left
      r[first + i] += v * right
    }
  }
  function keys(start, midi, level, len, pan, type) {
    let f = hz(midi)
    const key = (t) => {
      const a = f * t
      if (type === 'bass')
        return (
          Math.tanh(1.35 * (sin(a) + 0.21 * sin(2 * a) + 0.11 * sin(3 * a))) *
          Math.exp(-2.2 * t)
        )
      if (type === 'pad')
        return (
          (sin(a) + sin(a * 1.003) + 0.18 * sin(a * 2.002)) *
          0.55 *
          Math.min(1, t * 3) *
          Math.exp(-0.59 * t)
        )
      if (type === 'pluck')
        return (
          (sin(a + 0.23 * Math.exp(-14 * t) * sin(2 * a)) +
            0.24 * sin(a * 2.007) +
            0.15 * sin(3 * a)) *
          Math.exp(-7 * t)
        )
      if (type === 'reed')
        return (
          Math.tanh(
            sin(a + 0.023 * sin(5 * t)) + 0.29 * sin(2 * a) + 0.16 * sin(3 * a),
          ) *
          Math.min(1, 32 * t) *
          Math.exp(-2.6 * t)
        )
      return (
        (sin(a + 0.14 * sin(2.003 * a) * Math.exp(-5 * t)) +
          0.25 * sin(2 * a) +
          0.075 * sin(4.01 * a)) *
        Math.exp(-2.5 * t)
      )
    }
    play(start, len, level, pan, key)
  }
  function noiseHit(at, len, level, pan, kind) {
    let last = 0,
      low = 0
    play(at, len, level, pan, (t) => {
      const x = 2 * rand() - 1,
        high = x - last
      last = x
      low += 0.27 * (x - low)
      if (kind === 'snare')
        return (
          ((x - low) * 0.64 + 0.32 * sin(185 * t + 1 - Math.exp(-45 * t))) *
            Math.exp(-18 * t) +
          low * 0.3 * Math.exp(-9 * t)
        )
      if (kind === 'clap')
        return (
          (x - low) * Math.exp(-24 * (t < 0.028 ? t % 0.011 : t - 0.028)) * 0.56
        )
      return high * Math.exp((-5.4 * t) / len) * 0.72
    })
  }
  const bars = Math.round(song.length / beat / 4)
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4,
      k = (bar % 8) * 2,
      root = roots[k],
      voicing = chords[roots[k + 1]]
    const breakdown = bar >= 16 && bar < 20,
      last = bar >= bars - 2
    const swing = house ? 0.012 : soul ? 0.068 : 0.044
    const step = (i) => at + i / 4 + (i % 2 ? swing : 0)
    const kick = house
      ? [0, 4, 8, 12]
      : soul
        ? [
            [0, 7, 10],
            [0, 6, 11],
            [0, 9, 14],
          ][variant]
        : [
            [0, 3, 7, 10],
            [0, 6, 8, 11],
            [0, 3, 6, 9, 10],
          ][variant]
    if (!breakdown && !last) {
      for (const i of kick)
        play(
          step(i),
          0.38,
          0.54,
          0,
          (t) =>
            sin((house ? 49 : 55) * t + 2.7 * (1 - Math.exp(-42 * t))) *
            Math.exp(-10 * t),
        )
      for (const i of [4, 12]) {
        noiseHit(step(i) + 0.016, 0.36, soul ? 0.23 : 0.35, -0.06, 'snare')
        if (!soul) noiseHit(step(i) + 0.024, 0.23, 0.21, 0.23, 'clap')
      }
      if (!house && bar % 2) noiseHit(step(15), 0.19, 0.12, -0.18, 'snare')
      if (bar % 4 === 3)
        for (const i of [13, 14, 15])
          noiseHit(step(i), 0.16, 0.13 + (i - 13) * 0.045, 0.22, 'snare')
    }
    for (let i = 0; i < 16; i++) {
      if (i % 2 && (soul || breakdown || last || rand() < 0.48)) continue
      const open = house ? i % 4 === 2 : i === 14 && bar % 2
      noiseHit(
        step(i),
        open ? 0.29 : 0.09,
        (open ? 0.14 : i % 2 ? 0.054 : 0.085) * (0.8 + 0.3 * rand()),
        i % 4 ? 0.26 : -0.25,
        'hat',
      )
    }
    if (bar % 8 === 0) noiseHit(at, 1.8, 0.12, -0.43, 'hat')
    if (!breakdown && !last)
      for (const [j, i] of bass.entries()) {
        const octave = j === 2 && bar % 2 ? 12 : 0
        const walk =
          j === bass.length - 1 && bar % 2 ? (bar % 4 === 3 ? ending : 7) : 0
        keys(
          step(i),
          root + walk + octave,
          0.29,
          Math.min(0.68, ((bass[j + 1] ?? 16) - i) * beat * 0.23),
          0,
          'bass',
        )
      }
    for (const [j, v] of voicing.entries()) {
      let pitch = root + 12 + v
      if (pitch < 53) pitch += 12
      if (pitch > 68) pitch -= 12
      const pan = (j - 2) * 0.24
      if (bar >= 4 || soul) keys(at, pitch, 0.052, beat * 4.4, pan, 'pad')
      for (const i of house ? [2, 6, 11, 14] : soul ? [0, 7, 12] : [0, 6, 10])
        keys(
          step(i) + j * 0.009,
          pitch,
          i === 0 ? 0.085 : 0.062,
          beat * (soul ? 1.7 : 0.68),
          pan,
          house ? 'pluck' : 'keys',
        )
    }
    if (!last && (bar % 8 < 6 || breakdown)) {
      const pattern = house
        ? [0, 3, 6, 8, 11, 14]
        : soul
          ? [0, 6, 9]
          : [0, 3, 7, 10]
      for (const [j, i] of pattern.entries()) {
        if (bar % 4 === 3 && j > 1) continue
        const m = (bar * pattern.length + j) % melody.length
        const note =
          (bar % 8 < 2
            ? roots[0] + melody[m]
            : root + voicing[Math.abs(melody[m]) % 5]) +
          24 +
          (bar >= 20 && j === 0 ? 12 : 0)
        const start = step(i) + 0.02
        for (const [delay, gain, pan] of [
          [0, 0.143, 0.05],
          [0.75, 0.054, -0.62],
          [1.5, 0.024, 0.6],
        ])
          keys(
            start + delay,
            note,
            gain,
            beat * (soul ? 1.38 : 0.95),
            pan,
            house ? 'pluck' : soul ? 'keys' : 'reed',
          )
      }
    }
    // A recurring three-note station ident over the breakdown.
    if (bar === 16)
      for (const [j, x] of (soul
        ? [0, 7, 14]
        : house
          ? [12, 7, 15]
          : [7, 3, 12]
      ).entries())
        keys(at + j * 0.5, root + 24 + x, 0.21, 1, 0.12, 'pluck')
  }
  // Short stereo room, soft saturation and quiet fades at broadcast joins.
  const pcm = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    if (i > 2729) {
      l[i] += 0.15 * r[i - 2729]
      r[i] += 0.16 * l[i - 1763]
    }
    const env = Math.min(1, i / 300, (n - i) / (rate * 0.9))
    pcm[i * 2] = 0.87 * Math.tanh(1.21 * l[i]) * env
    pcm[i * 2 + 1] = 0.87 * Math.tanh(1.21 * r[i]) * env
  }
  return pcm
}
mkdirSync('public/radio', { recursive: true })
const songs = broadcasts.flatMap((b) => b.songs).filter((s) => s.file)
for (const [i, song] of songs.entries()) {
  const pcm = render(song, i)
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      '-',
      '-metadata',
      'title=' + song.title,
      '-c:a',
      'libmp3lame',
      '-b:a',
      '96k',
      'public/' + song.file,
    ],
    { input: Buffer.from(pcm.buffer) },
  )
  console.log(song.title, song.length.toFixed(1) + 's')
}
