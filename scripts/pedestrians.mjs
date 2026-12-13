import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const width = 1240
const clamp = (x) => Math.min(1, Math.max(0, x))
// Tracks in two camera-relative windows over the plaza at West 47th.
// Each pair of endpoints follows the same walker in the 4K footage.
const tracks = [
  [208, 380, 204, 323],
  [337, 391, 281, 421],
  [190, 492, 206, 448],
  [310, 81, 311, 126],
  [125, 164, 159, 191],
  [33, 164, 51, 170],
  [222, 184, 237, 189],
  [85, 96, 103, 101],
  [299, 195, 313, 196],
  [417, 620, 428, 623],
  [336, 719, 352, 722],
]
const later = [
  [65, 16, 120, 38],
  [182, 166, 170, 138],
  [317, 208, 302, 244],
  [469, 242, 478, 246],
  [250, 119, 269, 133],
  [316, 390, 295, 360],
  [252, 244, 264, 245],
  [385, 228, 396, 229],
  [213, 55, 229, 59],
]
function sampleWalkers(rgb) {
  const frames = 7,
    side = 24
  const people = [...tracks, ...later]
  const atlas = Buffer.alloc(side * side * frames * people.length * 4)
  people.forEach(([x0, y0, x1, y1], index) => {
    const early = index < tracks.length
    const angle =
      Math.atan2(y1 - y0 - (early ? 4 : 3), x1 - x0 - (early ? 14 : 9)) +
      Math.PI / 2
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    for (let f = 0; f < frames; f++) {
      const n = early ? Math.round(f * 1.5) : f + 3
      const t = early ? n / 9 : f / 6
      const x = x0 + (x1 - x0) * t + (early ? 590 : 370)
      const y = y0 + (y1 - y0) * t + (early ? 40 + n * 115 : f * 115)
      const pixel = (i, j) =>
        3 * (Math.round(x + i) + width * (Math.round(y + j) + n * 2070))
      const bg = [0, 1, 2].map((channel) => {
        const values = []
        for (let k = 0; k < 32; k++) {
          const a = (k * Math.PI) / 16
          values.push(rgb[pixel(11 * Math.cos(a), 11 * Math.sin(a)) + channel])
        }
        return values.sort((a, b) => a - b)[16]
      })
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const u = i - side / 2,
            v = j - side / 2
          const src = pixel(u * cos - v * sin, v * cos + u * sin)
          const dst = 4 * ((index * side + j) * frames * side + f * side + i)
          const diff = Math.hypot(
            rgb[src] - bg[0],
            rgb[src + 1] - bg[1],
            rgb[src + 2] - bg[2],
          )
          const r = Math.hypot(u, v)
          const mask =
            clamp((11 - r) / 3) *
            Math.max(clamp((diff - 14) / 41), clamp((6 - r) / 3))
          for (let ch = 0; ch < 3; ch++)
            atlas[dst + ch] = Math.round(255 * clamp((rgb[src + ch] - 8) / 239))
          atlas[dst + 3] = Math.round(255 * mask)
        }
    }
  })
  return atlas
}
// Plaza plates use the same projection as City.block. Stabilization offsets
// were measured at the edges of the steps, paving seams and performance ring.
function plate(start, rgb, out) {
  const steps = start === 111
  const dx = steps
    ? [-4, -3, -3, -2, -1, -1, 0, 1, 1, 2, 3, 3, 4]
    : [16, 13, 10, 8, 5, 3, 0, -3, -5, -8, -11, -14, -17]
  const dy = steps
    ? [-346, -288, -231, -173, -116, -58, 0, 58, 116, 174, 232, 290, 348]
    : [-372, -310, -248, -186, -124, -62, 0, 62, 124, 187, 249, 311, 373]
  for (let frame = 0; frame < 13; frame++) {
    const ox = (frame % 4) * 640 + (steps ? 0 : 400)
    const oy = Math.floor(frame / 4) * 480
    for (let j = 0; j < 480; j++) {
      const y = j + (steps ? 0 : 36)
      const v = (steps ? 95 : 62) + ((y + 1) * (steps ? 320 : 322)) / 550
      const offset = steps && v < 200 ? (frame - 6) * 0.27 : 0
      const py = 2159 - v * 4.8 + dy[frame] + offset
      for (let i = 0; i < (steps ? 400 : 240); i++) {
        const x = i + (steps ? -490 : 90)
        const u = steps
          ? ((x + 92 + 294 * 1.67) * 294) / (294 * 1.67 + 2)
          : 391 + ((x - 90) * 246) / 410
        const px = 3839 - u * 4.8 - (steps ? 2380 : 1260) + dx[frame]
        const dst = 3 * ((oy + j) * 2560 + ox + i)
        const src =
          3 * ((frame * 2160 + Math.round(py)) * width + Math.round(px))
        for (let ch = 0; ch < 3; ch++) {
          out[dst + ch] = Math.round(
            (rgb[src + ch] * 4 +
              rgb[src + ch - 3] +
              rgb[src + ch + 3] +
              rgb[src + ch - width * 3] +
              rgb[src + ch + width * 3]) /
              8,
          )
        }
      }
    }
  }
}
function encode(dir, buffer, format, size, file) {
  const raw = join(dir, format)
  writeFileSync(raw, buffer)
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-s',
    size,
    '-pix_fmt',
    format,
    '-i',
    raw,
    '-frames:v',
    '1',
    '-q:v',
    '2',
    'public/aerial/' + file,
  ])
}
export function extractPedestrians(movie) {
  const dir = mkdtempSync(join(tmpdir(), 'nightshift-'))
  try {
    function decode(start, x, h, interval, count) {
      const raw = join(dir, 'crop.rgb')
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-hwaccel',
        'auto',
        '-ss',
        String(start),
        '-i',
        movie,
        '-vf',
        'select=not(mod(n\\,' +
          interval +
          ')),crop=1240:' +
          h +
          ':' +
          x +
          ':0,eq=gamma=1.36:saturation=' +
          (h === 2070 ? '1.12' : '1.18'),
        '-fps_mode',
        'passthrough',
        '-frames:v',
        String(count),
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        raw,
      ])
      const rgb = readFileSync(raw)
      if (rgb.length !== count * width * h * 3)
        throw Error('Missing pedestrian frames')
      return rgb
    }
    const sprites = sampleWalkers(decode(108.45, 2320, 2070, 240, 10))
    encode(dir, sprites, 'rgba', '168x480', 'walkers.png')
    const plates = Buffer.alloc(2560 * 1920 * 3)
    for (const start of [111, 159])
      plate(
        start,
        decode(start, start === 111 ? 2380 : 1260, 2160, 120, 13),
        plates,
      )
    encode(dir, plates, 'rgb24', '2560x1920', 'plazas.jpg')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
