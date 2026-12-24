// Bundle local assets so file:// works without a development server.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const data = (path, type) =>
  'data:' + type + ';base64,' + readFileSync(path).toString('base64')
import { files, photoFile } from '../src/samples.js'
import { broadcasts } from '../src/dial.js'
const tracks = Object.fromEntries(
  broadcasts
    .flatMap((b) => b.songs)
    .filter((s) => s.file)
    .map(({ file }) => [file, data('dist/' + file, 'audio/mpeg')]),
)
const pack = files.every((name) => existsSync('dist/aerial/' + photoFile(name)))
  ? 'aerial'
  : 'art'
const photos = files.map((i) =>
  data(
    'dist/' + pack + '/' + photoFile(i),
    i === 'walkers' ? 'image/png' : 'image/jpeg',
  ),
)
const license = read('dist/FONT-LICENSES.txt')
const html = read('dist/index.html')
  // The textures are embedded below, so there is nothing to fetch ahead.
  .replace(/\s*<link rel="preload" as="image"[^>]*>/g, '')
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, path) => {
    const css = read('dist' + path).replace(
      /url\((\/assets\/[^)]+\.woff2?)\)/g,
      (_, file) =>
        'url(' + data('dist' + file, 'font/' + file.split('.').pop()) + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="application/json" id="aerials">' +
      JSON.stringify(photos) +
      '</script>\n' +
      '<script type="application/json" id="broadcasts">' +
      JSON.stringify(tracks) +
      '</script>\n' +
      '<script type="module">' +
      read('dist' + path) +
      '</script>',
  )
writeFileSync(
  'Nightshift.html',
  html + '\n<!-- Barlow font license\n' + license + '-->\n',
)
