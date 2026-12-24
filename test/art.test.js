import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blockCrops } from '../src/samples.js'

globalThis.__TEXTURE_PACK__ = 'art'
globalThis.Path2D = class {
  constructor() {
    return new Proxy(this, { get: () => () => {} })
  }
}
const { City } = await import('../src/city.js')

function jpegSize(file) {
  const b = readFileSync(file)
  let at = 2
  while (b[at + 1] < 0xc0 || b[at + 1] > 0xc2) at += 2 + b.readUInt16BE(at + 2)
  return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)]
}

test('block photos hold exactly the cropped part of the frame', () => {
  blockCrops.forEach(([x, y, w, h], n) => {
    for (const v of [x, y, w, h]) assert.equal(v % 16, 0)
    assert.ok(x + w <= 2560 && y + h <= 1440)
    assert.deepEqual(jpegSize('public/art/' + n + '.jpg'), [w, h])
  })
})

test('streets and roofs never sample outside a cropped photo', () => {
  const photos = blockCrops.map(([, , width, height]) => ({ width, height }))
  let draws = 0
  const g = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      drawImage(img, x, y, w, h) {
        draws++
        // Leave room for smoothing, except where the full frame ends too.
        const [left, top] = blockCrops[photos.indexOf(img)]
        const edge = (at, start) => (start ? 4 : 0) <= at + 1e-6
        assert.ok(edge(x, left) && edge(y, top))
        assert.ok(edge(img.width - x - w, left + img.width < 2560))
        assert.ok(edge(img.height - y - h, top + img.height < 1440))
      },
    },
    { get: (t, k) => t[k] ?? (() => {}), set: () => true },
  )
  for (let n = 0; n < photos.length; n++)
    for (const roofs of [false, true])
      City.prototype.block.call({ photos }, g, 0, 0, n, roofs)
  assert.ok(draws > 50)
})
