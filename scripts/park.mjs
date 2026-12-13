// Georeference the NYS ITS orthoimagery to the game's Manhattan-aligned grid.
// Cache each Web Mercator export locally so the game needs no map service.
import { existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const endpoint =
  'https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer/export'
mkdirSync('.cache/park', { recursive: true })
mkdirSync('public/aerial', { recursive: true })
const size = 2048,
  sourceSize = 2976
function project(lon, lat) {
  const r = 6378137
  return [
    (r * lon * Math.PI) / 180,
    r * Math.asinh(Math.tan((lat * Math.PI) / 180)),
  ]
}
const sw = project(-73.98194, 40.76776),
  nw = project(-73.95828, 40.80058),
  se = project(-73.97305, 40.76439)
const right = se.map((n, k) => n - sw[k]),
  down = sw.map((n, k) => (n - nw[k]) / 5)
for (let i = 0; i < 5; i++) {
  const centre = nw.map((n, k) => n + right[k] / 2 + down[k] * (i + 0.5))
  const half = 795
  const bbox = [
    centre[0] - half,
    centre[1] - half,
    centre[0] + half,
    centre[1] + half,
  ].map(Math.round)
  const path = '.cache/park/' + i + '.jpg'
  console.log('Central Park', i)
  if (!existsSync(path))
    execFileSync('curl', [
      '-fsSL',
      '--retry',
      '3',
      '--max-time',
      '60',
      endpoint +
        '?bbox=' +
        bbox.join(',') +
        '&bboxSR=3857&imageSR=3857&size=' +
        sourceSize +
        ',' +
        sourceSize +
        '&format=jpg&f=image',
      '-o',
      path,
    ])
  const data = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', path, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
    { maxBuffer: 32000000 },
  )
  if (data.length !== sourceSize * sourceSize * 3)
    throw Error('Missing ortho tile')
  const out = Buffer.alloc(size * size * 3)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5,
        v = (y + 0.5) / size - 0.5
      const a =
        ((centre[0] + right[0] * u + down[0] * v - bbox[0]) * sourceSize) /
        (2 * half)
      const b =
        ((bbox[3] - centre[1] - right[1] * u - down[1] * v) * sourceSize) /
        (2 * half)
      const p = (Math.floor(a) + Math.floor(b) * sourceSize) * 3
      for (let k = 0; k < 3; k++) {
        const j = p + k,
          s = sourceSize * 3
        out[3 * (x + y * size) + k] =
          (1 - (b % 1)) * ((1 - (a % 1)) * data[j] + (a % 1) * data[j + 3]) +
          (b % 1) * ((1 - (a % 1)) * data[j + s] + (a % 1) * data[j + s + 3])
      }
    }
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-pix_fmt',
      'rgb24',
      '-s',
      size + 'x' + size,
      '-f',
      'rawvideo',
      '-i',
      '-',
      '-frames:v',
      '1',
      '-q:v',
      '3',
      'public/aerial/park' + i + '.jpg',
    ],
    { input: out },
  )
}
