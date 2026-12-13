import { execFileSync } from 'node:child_process'
import {
  frameWidth,
  frameHeight,
  framesPerClip,
  clipCount,
} from '../src/billboards.js'

// Measured in each survey crop's reference pixels. Track the four corners
// independently to undo camera travel and foreshortening. Some LED panels
// are only a few source pixels deep when seen from directly above.
// Start in seconds, frame stride, crop width/height, x/y, scale and first usable sample.
const shots = {
  twin: [90, 156, 600, 880, 2460, 1280, 2, 1],
  east: [176.71, 320, 880, 2160, 2200, 0, 4, 1],
  red: [124, 324, 320, 2160, 1760, 0, 320 / 110, 0],
  triangle: [111, 340, 560, 1960, 3280, 0, 560 / 180, 1],
  tower: [174, 320, 900, 2160, 780, 0, 4, 2],
  ribbon: [153, 353, 560, 2160, 900, 0, 4, 0],
}
const clips = [
  [
    'east',
    (f, u, v) => [
      33 - 1.42 * f + u * (74 + 10 * f),
      34 + 42.8 * f + v * (30 - 19 * u),
    ],
  ],
  [
    'red',
    (f, u, v) => [
      41.65 - 0.1 * f + 4.6 * v + (1 - u) * 0.85,
      59.45 * f + (1 - u) * 186 + 4 * v,
    ],
  ],
  [
    'twin',
    (f, u, v) => {
      // The LED chase runs along the diagonal edge of the triangular canopy.
      const x = 77 + 108 * u + 0.25 * f
      return [x, 96.8 + 39.6 * f - 126 * u + 4.2 * (v - 0.5)]
    },
  ],
  [
    'triangle',
    (f, u, v) => {
      const [x, y, dy] = [
        [60, 22, -29],
        [60, 78, -25],
        [61, 135, -21],
        [62, 192, -16],
        [62, 249, -10],
        [63, 307, -5],
        [64, 364, 1],
      ][f - 1]
      return [x + 32 * u + 23 * v, y + dy * u + 27 * v + 1]
    },
  ],
  [
    'twin',
    (f, u, v) => [
      210 + 0.45 * f - 119 * u - (13 - 8 * u) * v,
      112 + 42.35 * f - (16 + 2.6 * f) * v,
    ],
  ],
  [
    'ribbon',
    (f, u, v) => {
      const t = 0.04 + 0.91 * u
      return [
        94.2 - 2.27 * f + 6 * t - 38 * t * t + (v - 0.5) * 10,
        52 + 49.1 * f + 97 * t,
      ]
    },
  ],
  [
    'tower',
    (f, u, v) => [68 - 1.6 * f + 104 * u, 42 + 56.45 * (f - 2) + 58 * v],
  ],
]
function decode(movie, key, skip) {
  const [start, step, w, h, x, y] = shots[key]
  const filter =
    'select=not(mod(n\\,' +
    step +
    ')),crop=' +
    [w, h, x, y].join(':') +
    ',eq=gamma=1.15:saturation=1.17'
  return execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-hwaccel',
      'auto',
      '-ss',
      String(start + (step * skip * 1001) / 240000),
      '-i',
      movie,
      '-vf',
      filter,
      '-frames:v',
      String(framesPerClip),
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: w * h * framesPerClip * 3 + 1024 },
  )
}
export function extractBillboards(movie) {
  if (clips.length !== clipCount) throw Error('Wrong billboard clip count')
  const height = frameHeight * framesPerClip * clipCount
  const sheet = Buffer.alloc(frameWidth * height * 3)
  for (const [key, [, , w, h, , , scale, skip]] of Object.entries(shots)) {
    console.log('Sampling billboard', key)
    const source = decode(movie, key, skip)
    if (source.length !== w * h * framesPerClip * 3)
      throw Error('Missing frames for ' + key)
    for (const [row, [name, point]] of clips.entries()) {
      if (name !== key) continue
      for (let f = 0; f < framesPerClip; f++) {
        const index = (row * framesPerClip + f) * frameWidth * frameHeight
        for (let j = 0; j < frameHeight; j++)
          for (let i = 0; i < frameWidth; i++) {
            const sample = f + skip
            const [u, v] = point(
              sample,
              (i + 0.5) / frameWidth,
              (j + 0.5) / frameHeight,
            )
            const x = u * scale,
              y = v * scale
            if (x < 0 || x >= w - 1 || y < 0 || y >= h - 1) continue
            const a = x % 1,
              b = y % 1
            const p = 3 * ((f * h + Math.floor(y)) * w + Math.floor(x))
            for (let c = 0; c < 3; c++) {
              const top = source[p + c] * (1 - a) + source[p + c + 3] * a
              const bottom =
                source[p + c + w * 3] * (1 - a) + source[p + c + w * 3 + 3] * a
              sheet[3 * (index + j * frameWidth + i) + c] = Math.round(
                top * (1 - b) + bottom * b,
              )
            }
          }
      }
    }
  }
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      frameWidth + 'x' + height,
      '-i',
      '-',
      '-frames:v',
      '1',
      '-q:v',
      '1',
      '-pix_fmt',
      'yuvj444p',
      'public/aerial/billboards.jpg',
    ],
    { input: sheet },
  )
}
