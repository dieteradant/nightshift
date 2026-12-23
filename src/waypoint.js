import {
  along,
  core,
  nearest,
  onLand,
  project,
  roads,
  span,
  station,
  visible,
} from './island.js'

// A player's own pin on the city map. Routes cross three street networks:
// the Midtown grid, the surveyed streets around it, and Brooklyn. Streets
// end in a node on the edge of the grid, and the bridge joins the boroughs.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const travel = (path) =>
  path.slice(1).reduce((sum, q, i) => sum + distance(path[i], q), 0)
export const arrival = 75

const nodes = new Set(roads.flatMap((r) => [r.start, r.end]))
const gates = [...nodes].filter(core)
const foot = [0, span.len].map((t) => {
  const { x, y } = along(span, t)
  const end = { x, y }
  let node
  for (const n of nodes)
    if (!node || distance(n, end) < distance(node, end)) node = n
  return { ...end, node }
})
const across = new Map([
  [foot[0].node, foot],
  [foot[1].node, [...foot].reverse()],
])

// Propagate distances back from the pin. Each node keeps one downhill link,
// so rerouting after a wrong turn never repeats the search.
function flood(seeds) {
  const paths = new Map(),
    queue = []
  const offer = (node, length, next, via) => {
    if (paths.get(node)?.length <= length) return
    paths.set(node, { length, next, via })
    queue.push(node)
  }
  for (const { node, length, tail } of seeds) offer(node, length, null, tail)
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i],
      { length } = paths.get(node)
    for (const r of node.links)
      offer(r.start === node ? r.end : r.start, length + r.len, node, [])
    const bridge = across.get(node)
    if (bridge)
      offer(bridge[1].node, length + span.len, node, [bridge[1], bridge[0]])
  }
  return paths
}
const connected = new Set(
  flood([{ node: foot[0].node, length: 0, tail: [] }]).keys(),
)

const cache = new WeakMap()
function guideTo(goal, grid) {
  let guide = cache.get(goal)
  if (!guide) {
    let seeds
    if (core(goal))
      seeds = gates.map((node) => {
        const tail = grid(node, goal)
        return { node, length: travel(tail), tail: tail.slice(1) }
      })
    else {
      const road = nearest(goal),
        t = road ? project(goal, road) : 0
      seeds = road
        ? [
            { node: road.start, length: t, tail: [goal] },
            { node: road.end, length: road.len - t, tail: [goal] },
          ]
        : []
      guide = { road }
    }
    guide = { ...guide, paths: flood(seeds) }
    cache.set(goal, guide)
  }
  return guide
}
function follow(node, paths) {
  const path = []
  while (node) {
    path.push(node)
    const { next, via } = paths.get(node)
    path.push(...via)
    node = next
  }
  return path
}
function search(p, goal, grid) {
  if (!p.deck && core(p) && core(goal)) return grid(p, goal)
  const guide = guideTo(goal, grid),
    { paths } = guide
  if (!p.deck && core(p)) {
    // Skip gates whose straight-line distance already loses.
    let best,
      shortest = Infinity
    for (const gate of gates
      .filter((n) => paths.has(n))
      .map((node) => ({
        node,
        rest: paths.get(node).length,
        bound: distance(p, node) + paths.get(node).length,
      }))
      .sort((a, b) => a.bound - b.bound)) {
      if (gate.bound >= shortest) break
      const path = grid(p, gate.node),
        length = travel(path) + gate.rest
      if (length >= shortest) continue
      shortest = length
      best = [...path.slice(0, -1), ...follow(gate.node, paths)]
    }
    return best ?? [p, goal]
  }
  let exits
  if (p.deck) {
    const t = station(p)
    exits = foot.map((end, i) => ({
      node: end.node,
      start: [end],
      cost: Math.abs(i * span.len - t),
    }))
  } else {
    const road = nearest(p)
    if (!road || road === guide.road) return [p, goal]
    exits = [road.start, road.end].map((node) => ({
      node,
      start: [],
      cost: distance(p, node),
    }))
  }
  const best = exits
    .filter((e) => paths.has(e.node))
    .sort(
      (a, b) =>
        a.cost + paths.get(a.node).length - b.cost - paths.get(b.node).length,
    )[0]
  return best ? [p, ...best.start, ...follow(best.node, paths)] : [p, goal]
}

// The HUD, radar and street markings all ask for the route every frame.
const recent = new WeakMap()
export function waypointRoute(p, goal, grid) {
  const last = recent.get(goal)
  if (last && last.deck === !!p.deck && distance(p, last) < 18)
    return [p, ...last.path]
  const path = search(p, goal, grid)
    .slice(1)
    .filter((q, i, all) => q === all.at(-1) || distance(q, all[i + 1]) > 20)
  while (path.length > 1 && distance(p, path[0]) < 35) path.shift()
  recent.set(goal, { x: p.x, y: p.y, deck: !!p.deck, path })
  return [p, ...path]
}

// Pins snap to a street that the car can reach. Clicks out on the river
// or in a park without a road nearby are ignored.
export function snapToStreet(q, grid, reach = 900) {
  if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return null
  if (core(q)) return { ...grid.snap(q), way: true }
  let best = null,
    shortest = reach
  for (const road of visible({ ...q, w: 0, h: 0 }, 'roads', reach)) {
    if (!connected.has(road.start) || !road.name || /Tunnel/i.test(road.name))
      continue
    const point = along(road, project(q, road)),
      d = distance(q, point)
    if (d >= shortest || core(point) || !onLand(point)) continue
    shortest = d
    best = { x: point.x, y: point.y, name: road.name, way: true }
  }
  return best
}
