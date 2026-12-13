// A crossing is measured from the road's start, in the same coordinates
// as its baked curb sections. The stop bar is 29 units behind the curb.
const controls = new WeakMap()

export function signalAt(road, direction) {
  if (!road.sections) return
  let pair = controls.get(road)
  if (!pair) {
    pair = {}
    for (const [start, end, flags] of road.sections) {
      if (end - start < 96) continue
      if (flags & 1 && !pair[-1])
        pair[-1] = approach(road, road.start, start, -1)
      if (flags & 2) pair[1] = approach(road, road.end, end, 1)
    }
    controls.set(road, pair)
  }
  return pair[direction]
}

// Pair the most nearly opposite arms first. A diagonal fifth approach
// needs its own phase, as do skewed side roads that cross one another.
const phases = new WeakMap()
function schedule(node) {
  const groups = new Map()
  const arms = new Set(node.links)
  let count = 0
  while (arms.size) {
    let axis = arms.values().next().value,
      opposite,
      best = -Infinity
    for (const a of arms)
      for (const b of arms) {
        if (a === b) continue
        const dot = a.dx * b.dx + a.dy * b.dy
        const score = (a.start === node) === (b.start === node) ? -dot : dot
        if (score < 0.65) continue
        const weight =
          score + (node.links.length > 4 && a.name === b.name ? 0.12 : 0)
        if (weight > best) {
          best = weight
          axis = a
          opposite = b
        }
      }
    groups.set(axis, count)
    arms.delete(axis)
    if (opposite) {
      groups.set(opposite, count)
      arms.delete(opposite)
    }
    count++
  }
  const plan = { groups, cycle: 8 * count }
  phases.set(node, plan)
  return plan
}
function approach(road, node, curb, direction) {
  if (node.links.length < 3) return
  const { groups, cycle } = phases.get(node) ?? schedule(node)
  const phase = Math.abs(node.x * 17 + node.y * 31) % cycle
  return {
    curb,
    bar: curb - direction * 29,
    offset: phase + groups.get(road) * 8,
    cycle,
  }
}

// A short all-red interval lets the last turning car clear the crossing.
export function phaseAt(signal, time) {
  const t = (time + signal.offset) % signal.cycle
  return t >= 6.5 ? 'red' : t >= 5.2 ? 'amber' : 'green'
}
export function isRed(signal, time) {
  return phaseAt(signal, time) === 'red'
}

// A short link may just be the middle of a staggered intersection.
// Reserve it together with its adjoining nodes so nobody waits inside it.
export const connector = (r) =>
  r.len < 85 || (r.len < 112 && !r.sections?.length)
const crossings = new WeakMap()
export function crossing(node) {
  if (!node) return
  if (crossings.has(node)) return crossings.get(node)
  const cluster = new Set([node])
  let junction = false
  for (const n of cluster) {
    if (n.links.length >= 3) junction = true
    for (const r of n.links) {
      if (connector(r)) cluster.add(n === r.start ? r.end : r.start)
    }
  }
  for (const n of cluster) crossings.set(n, junction ? node : null)
  return crossings.get(node)
}
