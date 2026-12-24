import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { files, openingFiles, parkFiles, photoFile } from '../src/samples.js'
import config from '../vite.config.js'

test('every texture loads once, either before the first frame or after it', () => {
  assert.deepEqual([...openingFiles, ...parkFiles].sort(), [...files].sort())
  assert.equal(new Set(files).size, files.length)
  for (const name of files)
    assert.ok(existsSync('public/art/' + photoFile(name)), name)
})

test('the page preloads exactly the textures the first frame waits for', () => {
  const pack = JSON.parse(config.define.__TEXTURE_PACK__)
  const tags = config.plugins
    .find((p) => p.name === 'nightshift-preload')
    .transformIndexHtml()
  assert.deepEqual(
    tags.map((t) => t.attrs.href),
    openingFiles.map((name) => './' + pack + '/' + photoFile(name)),
  )
})
