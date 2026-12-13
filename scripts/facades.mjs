// Pick a wall when it is off the optical axis and its vertical span is
// largest. Corners are TL, TR, BL, BR as seen from across the street, in
// quarter-resolution keyframe coordinates. The first pair follows the roof.
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { wallNames, wallWidth, wallHeight } from '../src/facades.js'

const samples = {
  office: [6, 6, 396, 6, 58, 210, 374, 210, 101],
  cobalt: [13, 298, 419, 297, 144, 361, 379, 360, 165],
  steel: [46, 246, 435, 246, 172, 350, 385, 349, 205],
  glass: [33, 166, 419, 165, 109, 249, 391, 259, 142],
  rose: [23, 390, 320, 390, 201, 440, 308, 440, 214],
  stone: [26, 255, 328, 255, 232, 336, 313, 336, 239],
  silver: [27, 257, 212, 257, 141, 364, 225, 364, 175],
  emerald: [40, 302, 442, 301, 86, 402, 389, 402, 145],
  navy: [13, 780, 119, 770, 303, 717, 79, 719, 333],
  amber: [42, 382, 344, 381, 110, 406, 337, 404, 126],
  coral: [43, 382, 510, 381, 281, 405, 490, 404, 281],
  smoked: [28, 255, 448, 255, 365, 363, 388, 363, 333],
  // Lower floors, recessed signs, canopies and lit architectural edges.
  marquee: [23, 486, 391, 486, 220, 509, 380, 509, 224],
  violet: [36, 78, 447, 77, 229, 104, 440, 113, 236],
  ruby: [22, 706, 518, 796, 509, 693, 456, 781, 447],
  lobby: [13, 217, 405, 217, 61, 242, 397, 240, 74],
  warm: [33, 714, 101, 722, 438, 643, 84, 643, 463],
  lime: [37, 391, 348, 391, 218, 430, 334, 428, 230],
  arcade: [38, 622, 166, 789, 143, 646, 197, 792, 164],
  red: [26, 464, 261, 464, 126, 481, 261, 481, 126],
}

// Map a unit square back to the trapezoid in the camera image. Homogeneous
// division restores the spacing of the window mullions at the far edge.
function rectify(frame, corners, output) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = corners.map((v) => v * 4)
  const dx = x0 - x1 - x2 + x3,
    dy = y0 - y1 - y2 + y3
  const det = (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3)
  const g = (dx * (y2 - y3) - dy * (x2 - x3)) / det
  const h = (dy * (x1 - x3) - dx * (y1 - y3)) / det
  let k = 0
  for (let j = 0; j < wallHeight; j++) {
    const v = (j + 0.5) / wallHeight
    for (let i = 0; i < wallWidth; i++) {
      const u = (i + 0.5) / wallWidth
      const a = u * (1 + g),
        b = v * (1 + h),
        c = 1 - u - v,
        w = 1 + u * g + v * h
      const x = (a * x1 + b * x2 + c * x0) / w,
        y = (a * y1 + b * y2 + c * y0) / w
      const fx = x - Math.floor(x),
        fy = y - Math.floor(y)
      const p = 3 * (Math.floor(x) + 3840 * Math.floor(y))
      const q = p + 3840 * 3
      for (let channel = 0; channel < 3; channel++) {
        const s = p + channel,
          t = q + channel
        const top = frame[s] * (1 - fx) + frame[s + 3] * fx
        const bottom = frame[t] * (1 - fx) + frame[t + 3] * fx
        output[k++] = Math.round(top * (1 - fy) + bottom * fy)
      }
    }
  }
}

export async function extractFacades(movie) {
  mkdirSync('public/aerial', { recursive: true })
  const keys = [...new Set(wallNames.map((name) => samples[name][0]))].sort(
    (a, b) => a - b,
  )
  const select = keys.map((n) => 'eq(n\\,' + n + ')').join('+')
  const decoder = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-skip_frame',
      'nokey',
      '-i',
      movie,
      '-vf',
      'select=' + select + ',eq=gamma=1.62:saturation=1.12',
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const done = new Promise((resolve, reject) => {
    decoder.on('error', reject)
    decoder.on('close', resolve)
  })
  const frame = Buffer.alloc(3840 * 2160 * 3)
  const size = wallWidth * wallHeight * 3
  const result = Buffer.alloc(size * wallNames.length)
  let index = 0,
    offset = 0
  for await (const chunk of decoder.stdout) {
    let start = 0
    while (start < chunk.length) {
      const count = chunk.copy(frame, offset, start)
      offset += count
      start += count
      if (offset !== frame.length) continue
      wallNames.forEach((name, i) => {
        const [key, ...coords] = samples[name]
        if (key === keys[index])
          rectify(frame, coords, result.subarray(i * size, (i + 1) * size))
      })
      index++
      offset = 0
    }
  }
  if ((await done) !== 0 || index !== keys.length || offset)
    throw Error('Missing 4K façade frames')
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      wallWidth + 'x' + wallHeight * wallNames.length,
      '-i',
      '-',
      '-frames:v',
      '1',
      '-pix_fmt',
      'yuvj444p',
      '-q:v',
      '1',
      'public/aerial/facades.jpg',
    ],
    { input: result },
  )
}
