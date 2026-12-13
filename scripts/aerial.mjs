import { extractBillboards } from './billboards.mjs'
import { extractPedestrians } from './pedestrians.mjs'
import { extractFacades } from './facades.mjs'
import { extract, extractVehicles } from './streets.mjs'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { resolve } from 'node:path'

const folder =
  homedir() + '/Library/Application Support/com.apple.wallpaper/aerials'
const id = '44166C39-8566-4ECA-BD16-43159429B52F'
const cached = folder + '/videos/' + id + '.mov'
let movie = resolve(
  process.argv[2] || (existsSync(cached) ? cached : '.cache/ny.mov'),
)
if (!existsSync(movie)) {
  if (process.argv[2]) throw Error('Cannot find ' + movie)
  const { assets } = JSON.parse(readFileSync(folder + '/manifest/entries.json'))
  const entry = assets.find((asset) => asset.id === id)
  const url = new URL(entry['url-4K-SDR-240FPS'])
  if (url.origin !== 'https://sylvan.apple.com')
    throw Error('Unexpected aerial source')
  mkdirSync('.cache', { recursive: true })
  execFileSync('curl', ['-fL', url.href, '-o', movie], { stdio: 'inherit' })
}
mkdirSync('public/aerial', { recursive: true })
// Seconds into Apple's N013_C004, centered on the blocks between intersections.
const times = [8, 25, 43, 61, 79, 97, 114, 131, 147, 162, 177, 193, 208, 223]
for (const [i, t] of times.entries()) {
  console.log('Sampling block', i)
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-hwaccel',
      'auto',
      '-ss',
      String(t),
      '-i',
      movie,
      '-frames:v',
      '1',
      '-vf',
      'scale=2560:1440,eq=gamma=1.36:saturation=1.18',
      '-q:v',
      '2',
      'public/aerial/' + i + '.jpg',
    ],
    { stdio: 'inherit' },
  )
}

extract(movie)
extractVehicles(movie)
await extractFacades(movie)

extractPedestrians(movie)

extractBillboards(movie)

await import('./park.mjs')
