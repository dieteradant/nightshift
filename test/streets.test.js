import test from 'node:test'
import assert from 'node:assert/strict'
import { roads, along, gap, localItems } from '../src/island.js'
import geometry from '../src/streets.json' with { type: 'json' }

test('sidewalk runs match the road network and stay clear of overlapping approaches', () => {
  assert.equal(geometry.sections.length, roads.length)
  for (const r of roads) {
    let last = 0
    for (const [a, b, flags, side] of r.sections) {
      assert.ok(a >= last && b - a >= 40 && b <= r.len, r.name)
      last = b
      if (side) assert.equal(flags, 0)
      for (const d of side ? [side] : [-1, 1]) {
        for (const t of [a + 12, (a + b) / 2, b - 12]) {
          const curb = along(r, t, (r.w + 5) * d)
          for (const other of localItems(curb, 'roads'))
            assert.ok(
              gap(curb, other) >= other.w - 0.01,
              r.name + ' / ' + other.name,
            )
        }
      }
    }
  }
})

test('shared pavement wraps the angled Financial District junctions without internal curbs', () => {
  const nodes = new Set()
  for (const r of roads)
    if (Math.hypot(r.cx - 7030, r.cy - 37202) < 950)
      for (const n of [r.start, r.end]) if (n.links.length >= 3) nodes.add(n)
  assert.ok(nodes.size > 20)
  for (const node of nodes) {
    for (const ring of geometry.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length
        const dx = ring[j] - ring[i],
          dy = ring[j + 1] - ring[i + 1]
        const x = node.x - ring[i],
          y = node.y - ring[i + 1]
        const t = Math.max(
          0,
          Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)),
        )
        assert.ok(Math.hypot(x - t * dx, y - t * dy) > 31)
      }
    }
  }
})
