import { firstRow, parkSouth } from './broadway.js'
import { parkRoads } from './park.js'
import { W, H, broadwayPoint, north, south } from './broadway.js'

// All-pairs distances and first hops. Every street runs both ways, so the
// distances are symmetric: relax each pair once and store both directions.
// This runs while the page loads, hence the flat rows and the early exit.
// Among equally short routes it keeps the first one found.
export function shortestPaths(count, edges) {
  const cost = Array.from({ length: count }, (_, i) =>
    new Float64Array(count).fill(Infinity).fill(0, i, i + 1),
  )
  const next = Array.from({ length: count }, () =>
    Uint16Array.from({ length: count }, (_, j) => j),
  )
  for (const { a, b, length } of edges) cost[a][b] = cost[b][a] = length
  for (let k = 0; k < count; k++) {
    const through = cost[k]
    for (let i = 0; i < count; i++) {
      const lead = through[i]
      if (i === k || lead === Infinity) continue
      const row = cost[i],
        hops = next[i],
        hop = hops[k]
      for (let j = 0; j < i; j++) {
        const d = lead + through[j]
        if (d < row[j]) {
          row[j] = cost[j][i] = d
          hops[j] = hop
          next[j][i] = next[j][k]
        }
      }
    }
  }
  return { cost, next }
}

// Avenues and the two Broadway approaches are split at every cross street.
// Cache shortest paths between junctions, then attach live positions to the
// street segments they occupy. Patrols and the HUD share this graph.
export function network(cols, rows) {
  const nodes = [],
    edges = []
  const add = (p) => {
    nodes.push(p)
    return nodes.length - 1
  }
  const len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const edge = (a, b) => edges.push({ a, b, length: len(nodes[a], nodes[b]) })
  const parkNodes = new Map()
  const key = (p) => Math.round(p.x) + ',' + Math.round(p.y)
  const junction = (p) => {
    const k = key(p)
    if (!parkNodes.has(k)) parkNodes.set(k, add({ x: p.x, y: p.y }))
    return parkNodes.get(k)
  }
  let previous = [],
    lastB
  for (let j = firstRow; j < rows; j++) {
    const row = Array.from({ length: cols }, (_, i) =>
      j > firstRow && j < parkSouth && i > 1 && i < 4
        ? null
        : junction({ x: i * W, y: j * H }),
    )
    row.forEach((v, i) => {
      if (v != null && previous[i] != null) edge(previous[i], v)
    })
    previous = row
    const junctions = row.filter((v) => v != null)
    if (j === parkSouth)
      junctions.push(
        junction({ x: 3020, y: j * H }),
        junction({ x: 4360, y: j * H }),
      )
    if ((j >= parkSouth && j <= north) || j >= south) {
      const n = junction(broadwayPoint(j))
      if (j !== parkSouth && j !== south) edge(lastB, n)
      lastB = n
      if (!junctions.includes(n)) junctions.push(n)
      junctions.sort((a, b) => nodes[a].x - nodes[b].x)
    }
    for (let i = 1; i < junctions.length; i++) {
      const a = junctions[i - 1],
        b = junctions[i]
      if (nodes[b].x - nodes[a].x <= W + 1) edge(a, b)
    }
  }
  for (const road of parkRoads) {
    let last
    for (let i = 0; i < road.points.length; i += 3) {
      const p = road.points[i]
      const v =
        road.cross && i > 0 && i < road.points.length - 1
          ? add({ x: p.x, y: p.y, under: true })
          : junction(
              road.cross && (i === 0 || i === road.points.length - 1)
                ? { x: p.x, y: Math.round(p.y / H) * H }
                : p,
            )
      if (last != null) edge(last, v)
      last = v
    }
  }
  const { cost, next } = shortestPaths(nodes.length, edges)
  const adjacent = (p) => {
    let closest = Infinity,
      pair
    for (const e of edges) {
      const a = nodes[e.a],
        b = nodes[e.b]
      // Skip streets whose bounding box is already farther than the best.
      if (
        Math.min(a.x, b.x) - p.x > closest ||
        p.x - Math.max(a.x, b.x) > closest ||
        Math.min(a.y, b.y) - p.y > closest ||
        p.y - Math.max(a.y, b.y) > closest
      )
        continue
      const dx = b.x - a.x,
        dy = b.y - a.y
      const t = Math.max(
        0,
        Math.min(
          1,
          ((p.x - a.x) * dx + (p.y - a.y) * dy) / (e.length * e.length),
        ),
      )
      const d =
        Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) +
        (p.bridge && !!(a.under || b.under) !== p.under ? 500 : 0)
      if (d < closest) {
        closest = d
        pair = e
      }
    }
    return pair
  }
  // The closest point on the street network, for pins dropped on the map.
  route.snap = (p) => {
    const e = adjacent(p),
      a = nodes[e.a],
      b = nodes[e.b]
    const t =
      ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / e.length ** 2
    const f = Math.max(0, Math.min(1, t))
    return { x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y) }
  }
  return route
  function route(p, goal) {
    const a = adjacent(p),
      b = adjacent(goal)
    if (a === b || len(p, goal) < 85) return [p, goal]
    let best = Infinity,
      first,
      end
    for (const i of [a.a, a.b])
      for (const j of [b.a, b.b]) {
        const d = len(p, nodes[i]) + cost[i][j] + len(goal, nodes[j])
        if (d < best) {
          best = d
          first = i
          end = j
        }
      }
    const path = [p]
    for (let v = first; ; v = next[v][end]) {
      if (len(p, nodes[v]) > 35 && len(goal, nodes[v]) > 1) path.push(nodes[v])
      if (v === end) break
    }
    path.push(goal)
    for (let k = path.length - 2; k > 0; k--) {
      const u = path[k - 1],
        v = path[k],
        w = path[k + 1]
      if (len(u, v) + len(v, w) - len(u, w) < 2) path.splice(k, 1)
    }
    return path
  }
}
