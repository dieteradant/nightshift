import {
  along,
  core,
  gap,
  localItems,
  onLand,
  outside,
  roads,
  visible,
} from './island.js'
import { wallContact } from './lots.js'
import { signalAt, connector, crossing as junction } from './signals.js'

// One crossing per painted stop line. The key denotes the incoming lane;
// a car turning *into* this street looks up the opposite direction.
const keyOf = (r, d) => r.id * 2 + (d > 0 ? 1 : 0)
const paths = new Map()
const walkAt = 7.1
const stagger = 0.16
function crossing(r, d) {
  const key = keyOf(r, d)
  if (paths.has(key)) return paths.get(key)
  const light = signalAt(r, d)
  let path = null
  if (
    light &&
    r.sections.some(
      ([a, b, ends, side]) =>
        !side &&
        b - a >= 96 &&
        (d > 0 ? ends & 2 && b === light.curb : ends & 1 && a === light.curb),
    )
  ) {
    const center = along(r, light.curb - 12 * d)
    // Reject medians, waterfront edges, and overlapping approaches where
    // either end of the stripe lacks room to wait on an actual sidewalk.
    if (
      !core(center) &&
      [-1, 1].every((side) => {
        for (const inset of [4, 18, 36, 55]) {
          const q = along(r, light.curb - inset * d, side * (r.w + 12))
          if (core(q) || wallContact(q, 4, 4) || !onLand(q)) return false
          if (
            localItems(q, 'roads').some(
              (other) => other !== r && gap(q, other) < other.w + 4,
            )
          )
            return false
        }
        return true
      })
    ) {
      const count = 1 + ((key * 17 + 3) % 3)
      const duration = 3.45 + (r.w - 35) * 0.035
      path = {
        r,
        d,
        light,
        key,
        center,
        node: junction(d > 0 ? r.end : r.start),
        count,
        // The curb is reached before the end of the walk onto the pavement.
        // Release turning drivers once the last file has cleared the asphalt.
        clearAfter:
          duration - ((duration - (count - 1) * stagger) * 12) / (2 * r.w + 24),
        duration,
      }
    }
  }
  paths.set(key, path)
  return path
}

function clear(path, car) {
  if (!car || car.deck || car.onFoot || car.air > 12 || car.boat) return true
  const { center, r, d } = path
  const dx = car.x - center.x,
    dy = car.y - center.y
  if (car.clearing === path.node) return false
  if (
    car.turn?.committed &&
    car.turn.junction === path.node &&
    connector(car.turn.next)
  )
    return false
  if (Math.abs(dx) > 240 || Math.abs(dy) > 240) return true
  // Let an existing turn clear both its entry and its exit. A vehicle
  // queued behind the bar is far enough away to allow a walk phase.
  const t = car.turn
  if (
    t?.committed &&
    ((car.segment === r && car.d === d) || (t.next === r && t.d === -d))
  )
    return false
  const a = (car.a ?? r.a) - r.a
  const extent = Math.abs(Math.cos(a)) * 23 + Math.abs(Math.sin(a)) * 11
  return (
    Math.abs(dx * r.dx + dy * r.dy) > extent + 13 ||
    Math.abs(dy * r.dx - dx * r.dy) > r.w + 20
  )
}

// A player can drive straight through a red light. Check the swept
// approach before stepping off the curb, including a reversing car.
function safeToStart(path, p) {
  if (!clear(path, p)) return false
  if (!p || p.onFoot || p.boat || p.deck || p.air > 12 || !p.speed) return true
  const { r, center } = path
  const speed = p.vx * r.dx + p.vy * r.dy
  if (Math.abs(speed) < 1) return true
  const dx = center.x - p.x,
    dy = center.y - p.y
  const arrival = (dx * r.dx + dy * r.dy) / speed
  if (arrival < 0 || arrival > 1.15) return true
  return (
    Math.abs((dx - p.vx * arrival) * r.dy - (dy - p.vy * arrival) * r.dx) >
    r.w + 18
  )
}

function refresh(g, peer) {
  const keep = new Set()
  for (const p of peer ? [g.p, peer.p] : [g.p]) {
    const view = { x: p.x, y: p.y, w: 3000, h: 3000 }
    if (!outside(view)) continue
    for (const r of visible(view, 'roads', 100)) {
      for (const d of [-1, 1]) {
        const path = crossing(r, d)
        if (
          !path ||
          Math.abs(path.center.x - p.x) > 1500 ||
          Math.abs(path.center.y - p.y) > 1500
        )
          continue
        keep.add(path.key)
        if (!g.crosswalks.has(path.key))
          g.crosswalks.set(path.key, { path, start: null, flip: false })
      }
    }
  }
  for (const key of g.crosswalks.keys())
    if (!keep.has(key)) g.crosswalks.delete(key)
}

export function stepCrosswalks(g, peer, traffic, parked) {
  if (g.clock < g.nextWalkCheck) return
  g.nextWalkCheck = g.clock + 0.1
  if (!(g.nextWalkScan > g.clock)) {
    refresh(g, peer)
    g.nextWalkScan = g.clock + 0.5
  }
  for (const group of g.crosswalks.values()) {
    const { path, start } = group
    const { light, duration } = path
    if (start !== null) {
      if (g.clock - start < duration) continue
      group.flip = !group.flip
      group.start = null
    }
    // Begin in the all-red interval. If the path is obstructed,
    // try again briefly, then wait on the curb for the next cycle.
    const phase = (g.clock + light.offset) % light.cycle
    if (phase < walkAt || phase > 8.3) continue
    // Leave occasional gaps for queues, especially on wide avenues.
    if (
      (Math.floor((g.clock + light.offset) / light.cycle) + path.key) % 4 ===
      3
    )
      continue
    if (
      !safeToStart(path, g.p) ||
      !safeToStart(path, peer?.p) ||
      !clear(path, g.shuttle?.car)
    )
      continue
    if (
      traffic.some((c) => !clear(path, c)) ||
      parked.some((c) => !clear(path, c))
    )
      continue
    group.start = g.clock
  }
}

// A turn onto a short link commits a driver through the far junction.
// The driver chooses an exit only after reaching the link, so check every
// reachable exit before entering. Cache only the geometry, never the light.
const exits = new Map()
function farCrossings(turn) {
  const first = turn.d > 0 ? turn.next.end : turn.next.start
  const k = keyOf(turn.next, turn.d)
  if (exits.has(k)) return exits.get(k)
  const nodes = new Set([first]),
    keys = []
  for (const node of nodes) {
    for (const road of node.links) {
      if (connector(road)) {
        const other = road.start === node ? road.end : road.start
        if (other !== turn.node) nodes.add(other)
      } else keys.push(keyOf(road, road.start === node ? -1 : 1))
    }
  }
  exits.set(k, keys)
  return keys
}
export function crossingBusy(groups, turn, time) {
  if (!groups?.size || turn.next.id < 0) return false
  function busy(key) {
    const group = groups.get(key)
    return group?.start != null && time - group.start < group.path.clearAfter
  }
  return connector(turn.next)
    ? farCrossings(turn).some(busy)
    : busy(keyOf(turn.next, -turn.d))
}

export function crossingPeople(groups, view, time, visit) {
  if (!groups) return
  for (const { path, start, flip } of groups.values()) {
    const { key, center, r, d, count, duration, light } = path
    if (
      Math.abs(view.x - center.x) > view.w / 2 + r.w + 60 ||
      Math.abs(view.y - center.y) > view.h / 2 + r.w + 60
    )
      continue
    const phase = (time + light.offset) % light.cycle
    for (let i = 0; i < count; i++) {
      const id = 1200000 + key * 4 + i
      const side = (i % 2 === 0 ? 1 : -1) * (flip ? -1 : 1)
      const delay = i * stagger
      const travel = duration - delay
      const t =
        start === null
          ? 0
          : Math.min(1, Math.max(0, (time - start - delay) / travel))
      // Keep separate files on the stripe. Take a short stroll along
      // the block and come back to the same stripe before the next light.
      const wait = (phase + light.cycle - walkAt) % light.cycle
      const idle = light.cycle - 7
      const walk =
        start === null ? Math.min(1, Math.max(0, (wait - 6.75) / idle)) : 0
      const offset = (35 - (id % 3) * 1.5) * Math.sin(Math.PI * walk) ** 2
      const inset = 12 + (i - (count - 1) / 2) * (count === 3 ? 8 : 11) + offset
      const across = (r.w + 12) * (1 - 2 * t) * side
      const p = along(r, light.curb - d * inset, across)
      const angle =
        offset > 0.1
          ? r.a + ((walk < 0.5 ? -d : d) < 0 ? Math.PI : 0)
          : r.a - (side * Math.PI) / 2
      const distance = 2 * (r.w + 12)
      const motion =
        t > 0 && t < 1
          ? { end: start + duration, pace: distance / travel }
          : null
      visit(
        p.x,
        p.y,
        angle,
        offset + distance * t,
        id,
        1,
        -5000000 - id,
        motion,
      )
    }
  }
}

export const saveCrosswalks = (g) =>
  Array.from(g.crosswalks, ([key, { start, flip }]) => [key, start, flip])
export function restoreCrosswalks(g, rows, check) {
  if (rows === undefined) return
  check(Array.isArray(rows) && rows.length <= roads.length * 2)
  for (const [key, start, flip] of rows) {
    check(
      Number.isInteger(key) &&
        key >= 0 &&
        key < roads.length * 2 &&
        typeof flip === 'boolean',
    )
    const path = crossing(roads[key >> 1], key % 2 ? 1 : -1)
    check(
      path &&
        (start === null ||
          (Number.isFinite(start) && start >= 0 && start <= g.clock)),
    )
    g.crosswalks.set(key, { path, start, flip })
  }
}
