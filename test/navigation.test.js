import test from 'node:test'
import assert from 'node:assert/strict'
import { COLS, ROWS, dist } from '../src/game.js'
import { network, shortestPaths } from '../src/navigation.js'

function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
}
// The textbook version: every start, every end, every stop in between.
function reference(count, edges) {
  const ids = Array.from({ length: count }, (_, i) => i)
  const cost = ids.map((i) => ids.map((j) => (i === j ? 0 : Infinity)))
  const next = ids.map(() => [...ids])
  for (const { a, b, length } of edges) cost[a][b] = cost[b][a] = length
  for (const k of ids)
    for (const i of ids)
      for (const j of ids) {
        const d = cost[i][k] + cost[k][j]
        if (d < cost[i][j]) {
          cost[i][j] = d
          next[i][j] = next[i][k]
        }
      }
  return { cost, next }
}

test('street distances and first turns match a plain search, ties included', () => {
  const rng = generator(41)
  for (let round = 0; round < 40; round++) {
    const count = 2 + Math.floor(rng() * 28)
    const edges = []
    for (let a = 0; a < count; a++)
      for (let b = a + 1; b < count; b++)
        // Whole lengths make many equally short routes, as a street grid does.
        // Sparse rounds leave some junctions unreachable.
        if (rng() < (round % 4 ? 0.2 : 0.05))
          edges.push({ a, b, length: 1 + Math.floor(rng() * 4) })
    const got = shortestPaths(count, edges)
    const want = reference(count, edges)
    assert.deepEqual(got.cost.map((r) => [...r]), want.cost)
    assert.deepEqual(got.next.map((r) => [...r]), want.next)
  }
})

test('pins snap to the street no other sampled spot can beat', () => {
  const rng = generator(97)
  const route = network(COLS, ROWS)
  const spots = Array.from({ length: 400 }, () => ({
    x: rng() * 16000,
    y: rng() * 58000 - 18000,
  }))
  const streets = spots.map((p) => route.snap(p))
  spots.forEach((p, i) => {
    const d = dist(p, streets[i])
    // A point already on a street stays put.
    assert.ok(dist(route.snap(streets[i]), streets[i]) < 0.01)
    for (const other of streets) assert.ok(d <= dist(p, other) + 0.01)
  })
})
