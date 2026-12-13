import { nearest } from './island.js'
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
// Propagate distances back from all targets once. Each junction stores one
// downhill link so rerouting through downtown costs only the remaining hops.
export function indexStreets(stops, limit = Infinity) {
  const paths = new Map()
  const queue = []
  function offer(node, length, target, next) {
    if (length > limit) return
    if (paths.has(node) && paths.get(node).length <= length) return
    paths.set(node, { length, target, next })
    queue.push(node)
  }
  for (const target of stops) {
    const r = target.road
    offer(r.start, r.len / 2, target)
    offer(r.end, r.len / 2, target)
  }
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i],
      info = paths.get(node)
    for (const r of node.links) {
      offer(
        r.start === node ? r.end : r.start,
        info.length + r.len,
        info.target,
        node,
      )
    }
  }
  return paths
}

export function approach(start, stops, paths) {
  const path = []
  const r = nearest(start)
  if (r && (paths.has(r.start) || paths.has(r.end))) {
    const same = stops.find((b) => b.road === r)
    if (same) return [...path, same]
    const cost = (n) => distance(start, n) + (paths.get(n)?.length ?? Infinity)
    let node = cost(r.start) < cost(r.end) ? r.start : r.end
    while (node) {
      if (distance(start, node) > 20) path.push(node)
      const link = paths.get(node)
      if (!link.next) return [...path, link.target]
      node = link.next
    }
  }
}
