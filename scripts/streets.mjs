import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { streets } from '../src/samples.js'

// Decode just the I-frames, then crop at native resolution before JPEG encoding.
export function extract(movie) {
  mkdirSync('public/aerial', { recursive: true })
  const keys = Object.keys(streets)
  const split = keys.map((n) => '[k' + n + ']').join('')
  const filters = keys.map((n) => {
    const [x, y, w, h] = streets[n]
    return (
      '[k' +
      n +
      ']select=eq(n\\,' +
      n +
      '),crop=' +
      [w, h, x, y].map((a) => 3 * a).join(':') +
      ',eq=gamma=1.42:saturation=1.15[r' +
      n +
      ']'
    )
  })
  const outputs = keys.flatMap((n) => [
    '-map',
    '[r' + n + ']',
    '-frames:v',
    '1',
    '-q:v',
    '1',
    'public/aerial/street' + n + '.jpg',
  ])
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-skip_frame',
      'nokey',
      '-i',
      movie,
      '-filter_complex',
      '[0:v]split=' + keys.length + split + ';' + filters.join(';'),
      ...outputs,
    ],
    { stdio: 'inherit' },
  )
}

// Preserve the original pixels around the vehicles, umbrellas, and paving.
export function extractVehicles(movie) {
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-skip_frame',
      'nokey',
      '-i',
      movie,
      '-filter_complex',
      '[0:v]split=2[a][b];[a]select=eq(n\\,27),crop=1080:1488:1590:126,eq=gamma=1.30:saturation=1.18[c];[b]select=eq(n\\,36),crop=1080:1488:1590:126,eq=gamma=1.30:saturation=1.18[d]',
      '-map',
      '[c]',
      '-frames:v',
      '1',
      '-q:v',
      '1',
      'public/aerial/taxis.jpg',
      '-map',
      '[d]',
      '-frames:v',
      '1',
      '-q:v',
      '1',
      'public/aerial/coupes.jpg',
    ],
    { stdio: 'inherit' },
  )
}
