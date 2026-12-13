import {
  W,
  H,
  ROWS,
  firstRow,
  parkSouth,
  diagonalX,
  north,
  south,
} from './broadway.js'
import { clearance } from './access.js'
import { yards } from './yards.js'

// Grid lanes are shared by both players. Hold the source lane until the
// rear has cleared the corner, then join the correct queue on the exit.
const bar = (vertical) => (vertical ? 153 : 168)
const offset = (vertical, outer) => (vertical ? 22 : 18) * (outer ? 3 : 1)
const key = (v, axis, d, side) => [v, axis / (v ? W : H), d, side].join('/')
const heading = (v, d) => (v ? (d < 0 ? 0 : Math.PI) : (d * Math.PI) / 2)
const quarter = Math.PI / 2
const routes = new Map()
function track(vertical, d, side, turn) {
  const id = [vertical, d, side, turn].join('/')
  if (routes.has(id)) return routes.get(id)
  const out = turn ? (vertical ? -turn * d : turn * d) : d
  const v = turn ? !vertical : vertical
  const next = turn ? offset(v, turn > 0) : side
  const angle = heading(vertical, d),
    end = heading(v, out)
  // In the frame of the incoming and outgoing tangents, use a circular
  // fillet with two straight tails. Distance is exact even across a join.
  const radius = turn > 0 ? 54 : 135
  const lead = bar(vertical) - turn * next - radius
  const arc = radius * quarter
  const length = turn ? lead + arc + bar(v) - turn * side - radius : 2 * bar(v)
  function at(s) {
    if (!turn)
      return vertical
        ? { x: -d * side, y: d * (s - bar(vertical)), a: angle }
        : { x: d * (s - bar(vertical)), y: d * side, a: angle }
    const theta = Math.min(quarter, Math.max(0, (s - lead) / radius))
    const u = Math.min(s, lead) - bar(vertical) + radius * Math.sin(theta)
    const w =
      turn * side + radius * (1 - Math.cos(theta)) + Math.max(0, s - lead - arc)
    const a = angle + turn * theta
    return vertical ? { x: w * out, y: u * d, a } : { x: u * d, y: w * out, a }
  }
  const points = []
  for (let s = 0; s < length + 56; s += 9) points.push({ ...at(s), s })
  const route = {
    v,
    out,
    next,
    turn,
    length,
    at,
    points,
    end,
    conflicts: new Map(),
  }
  routes.set(id, route)
  return route
}
// Last distance the other driver must cover before this route is free.
// Adjacent parallel lanes, opposing lefts and separated right turns can
// move together. Reuse this calculation at every grid intersection.
function overlap(route, other) {
  if (route.conflicts.has(other)) return route.conflicts.get(other)
  let last = -Infinity,
    first = Infinity
  for (const q of other.points)
    for (const p of route.points) {
      if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 33 ** 2) {
        last = q.s + 28
        first = Math.min(first, p.s - 20)
      }
    }
  const shared = { first, last }
  route.conflicts.set(other, shared)
  return shared
}
const maps = new WeakMap()
function junction(lanes, i, j) {
  let map = maps.get(lanes)
  if (!map) maps.set(lanes, (map = new Map()))
  const id = 10 * j + i
  if (map.has(id)) return map.get(id)
  // Leave the diagonal's close merges, Columbus Circle and the offset
  // freight bays on their own paths.
  const x = i * W,
    y = j * H
  if (
    i < 0 ||
    i > 4 ||
    j <= firstRow ||
    j >= ROWS - 1 ||
    j === parkSouth ||
    (j < parkSouth && i > 1) ||
    (j >= parkSouth &&
      (j <= north || j >= south) &&
      Math.abs(x - diagonalX(y)) < 355) ||
    yards.some((q) => q.cab.x - 75 === x && Math.abs(q.y + 150 - y) < 550)
  ) {
    map.set(id, null)
    return null
  }
  const arms = []
  for (const vertical of [true, false]) {
    const axis = vertical ? x : y
    for (const d of [1, -1])
      for (const outer of [true, false]) {
        const side = offset(vertical, outer)
        const lane = lanes.get(key(vertical, axis, d, side))
        if (!lane) continue
        const thru = track(vertical, d, side, 0)
        const bend = track(vertical, d, side, outer ? 1 : -1)
        const exit = lanes.get(
          key(!vertical, vertical ? y : x, bend.out, bend.next),
        )
        const legal =
          !vertical ||
          (i + bend.out >= 0 && i + bend.out <= (j < parkSouth ? 1 : 4))
        arms.push({ lane, vertical, d, thru, bend, exit: legal && exit })
      }
  }
  const node = { x, y, arms }
  map.set(id, node)
  return node
}
function near(driver, x, y) {
  return Math.abs(driver.x - x) < 1550 && Math.abs(driver.y - y) < 1550
}
function occupied(node, route, o, start = 0, end = Infinity) {
  if (
    o.air > 12 ||
    o.boat ||
    o.deck ||
    Math.abs(node.x - o.x) > 275 ||
    Math.abs(node.y - o.y) > 275
  )
    return false
  for (const q of route.points) {
    if (q.s < start) continue
    if (q.s > end) break
    const x = node.x + q.x,
      y = node.y + q.y
    if (
      o.onFoot
        ? (o.x - x) ** 2 + (o.y - y) ** 2 < 19 ** 2
        : clearance(x, y, o) < 14
    )
      return true
  }
  return false
}
function free(node, arm, route, c, drivers, stopped, stop) {
  for (const o of drivers) if (occupied(node, route, o)) return false
  for (const o of stopped) if (occupied(node, route, o)) return false
  for (const branch of node.arms) {
    for (const other of branch.lane) {
      if (other === c) continue
      const b = other.corner
      if (b) {
        if (b.node === node && b.s < overlap(route, b.route).last) return false
        continue
      }
      const along =
        branch.d * (branch.vertical ? other.y - node.y : other.x - node.x)
      const progress = along + bar(branch.vertical)
      if (progress <= 0) {
        // Left turners yield to the opposing through lanes, including
        // drivers still approaching the stop line on this same green.
        if (
          route.turn < 0 &&
          arm.vertical === branch.vertical &&
          branch.d !== arm.d &&
          other.indicator !== -1 &&
          progress > -Math.max(65, other.speed * 1.95)
        )
          return false
        continue
      }
      if (progress > branch.thru.length + 95) continue
      if (branch === arm && !route.turn) continue
      const { first, last } = overlap(route, branch.thru)
      if (progress >= last) continue
      // A through car already leaving the junction can clear the crossing
      // before our front bumper gets there. Do not rely on a braking car.
      if (
        !route.turn &&
        !other.braking &&
        other.speed > 45 &&
        (last - progress) / other.speed <
          (first + stop) / Math.max(c.pace, c.speed)
      )
        continue
      return false
    }
  }
  return true
}
// A stable decision per approach keeps the blinkers and next exit
// identical across saves without consuming the mission random stream.
function chooses(c, i, j) {
  const id =
    c.spawnId + 1 + 31 * i + 157 * j + 997 * (c.vertical ? 1 : 0) + 43 * c.d
  return Math.imul(id ^ (id >>> 8), 0x9e3779b1) >>> 0 < 0x59000000
}
export function approachGrid(
  g,
  c,
  cross,
  stop,
  drivers,
  stopped,
  protectedCar,
  red,
) {
  if (c.gridSignal) {
    c.gridSignal = 0
    if (!c.yielding) c.indicator = 0
  }
  if (stop < 0 || stop > 150 || !Number.isInteger(c.spawnId) || c.yielding)
    return
  const i = c.vertical ? c.axis / W : cross,
    j = c.vertical ? cross : c.axis / H
  const exitStreet = (j === north && i <= 2) || (j === south && i >= 2)
  if (
    !exitStreet &&
    !near(drivers[0], i * W, j * H) &&
    !(drivers[1] && near(drivers[1], i * W, j * H))
  )
    return
  const node = junction(g.lanes, i, j)
  if (!node) return
  const arm = node.arms.find((a) => a.lane === c.lane)
  if (!arm) return
  // The short cross streets stop at Central Park West. A driver
  // reaching either end joins the avenue instead of looping back into
  // the middle of a live junction. A job may reserve the original lane.
  const parkEnd =
    !c.vertical &&
    j < parkSouth &&
    ((i === 1 && c.d === 1) || (i === 0 && c.d === -1))
  const turning =
    arm.exit &&
    !exitStreet &&
    !protectedCar &&
    !c.slide &&
    !c.yardOffset &&
    (parkEnd || chooses(c, i, j))
  const route = turning ? arm.bend : arm.thru
  if (turning) c.indicator = c.gridSignal = route.turn
  const blocked =
    red || (stop < 68 && !free(node, arm, route, c, drivers, stopped, stop))
  return { node, route, blocked, exit: arm.exit }
}
export function startCorner(c, plan, s) {
  c.corner = { node: plan.node, route: plan.route, exit: plan.exit, s: 0 }
  c.gridSignal = 0
  followCorner(c, s)
}
export function followCorner(c, travel) {
  const b = c.corner,
    { node, route, exit } = b
  b.s += travel
  const q = route.at(b.s)
  c.x = node.x + q.x
  c.y = node.y + q.y
  c.a = q.a
  if (b.s < route.length) return
  const index = c.lane.indexOf(c)
  if (index >= 0) c.lane.splice(index, 1)
  c.lane = exit
  exit.push(c)
  c.vertical = route.v
  c.axis = route.v ? node.x : node.y
  c.d = route.out
  c.side = route.next
  c.a = route.end
  c.indicator = 0
  c.rerouted = true
  c.corner = undefined
}
export const turnSpeed = (turn) => (turn > 0 ? 58 : 84)
export function cornerBlocked(c, drivers, stopped) {
  const { node, route, s } = c.corner
  const ahead = (o) =>
    Math.abs(o.x - c.x) < 100 &&
    Math.abs(o.y - c.y) < 100 &&
    occupied(node, route, o, s + 8, s + 36)
  return drivers.some(ahead) || stopped.some(ahead)
}
// Offscreen traffic can return to an active block after passing the
// last stop line. Never feed westbound cars into the crossing from the
// park. Reuse an empty stretch of the eastbound approach at the far end.
export function returnFromWest(g, c, min) {
  const lane = g.lanes.get(key(false, c.axis, 1, c.side))
  if (lane.some((o) => o.x - min < 72)) {
    c.x = min
    c.braking = true
    c.speed = 0
    return
  }
  const index = c.lane.indexOf(c)
  if (index >= 0) c.lane.splice(index, 1)
  c.lane = lane
  lane.push(c)
  c.x = min
  c.y = c.axis + c.side
  c.a = Math.PI / 2
  c.d = 1
  c.slide = 0
  c.rerouted = true
}
export function saveGridRoute(c) {
  const b = c.corner
  return [
    c.vertical,
    c.axis,
    c.d,
    c.side,
    c.gridSignal || 0,
    ...(b ? [b.node.x / W, b.node.y / H, b.s] : []),
  ]
}
export function restoreGridRoute(g, c, row, check) {
  check(
    !c.diagonal &&
      !c.road &&
      c.lane &&
      Array.isArray(row) &&
      (row.length === 5 || row.length === 8),
  )
  const [v, axis, d, side, signal, i, j, s] = row
  const lane = g.lanes.get(key(v, axis, d, side))
  check(
    typeof v === 'boolean' &&
      Number.isFinite(axis) &&
      (d === 1 || d === -1) &&
      Number.isFinite(side) &&
      lane &&
      [-1, 0, 1].includes(signal),
  )
  Object.assign(c, {
    vertical: v,
    axis,
    d,
    side,
    lane,
    rerouted: true,
    indicator: signal,
  })
  if (signal) c.gridSignal = signal
  if (row.length === 5) return
  check(
    Number.isInteger(i) &&
      Number.isInteger(j) &&
      i >= 0 &&
      i <= 4 &&
      j > firstRow &&
      j < ROWS - 1 &&
      !signal &&
      !c.slide,
  )
  const node = junction(g.lanes, i, j)
  const arm = node?.arms.find((a) => a.lane === lane)
  check(arm?.exit && Number.isFinite(s) && s >= 0 && s < arm.bend.length)
  const q = arm.bend.at(s)
  check(
    Math.abs(c.x - node.x - q.x) < 0.001 &&
      Math.abs(c.y - node.y - q.y) < 0.001 &&
      Math.cos(c.a - q.a) > 0.99999,
  )
  c.corner = { node, route: arm.bend, exit: arm.exit, s }
  c.indicator = arm.bend.turn
}
