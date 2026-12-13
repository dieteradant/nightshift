import {
  H,
  W,
  north,
  south,
  parkBottom,
  slope,
  slopeAt,
  diagonalX,
  broadwayRed,
} from './broadway.js'
import { clearance } from './access.js'

// Progress in older shifts is longitudinal station along Broadway,
// followed by horizontal station along the cross street. Convert only
// the fillet to arc length so the same route can still be saved by station.
const radius = 50
const angle = Math.PI / 2 + Math.atan(slope)
const tangent = radius * Math.tan(angle / 2)
const scale = Math.hypot(1, slope)
const entry = 36 + tangent / scale
const arc = radius * angle
const curb = 54
const exitX = (c) => c.exit - c.dir * (22 + 36 * slope)
const turnStart = (c) => c.run - entry
const turnEnd = (c) => c.run + tangent
const approachBar = 135
export const streetBar = 130
const view = new WeakMap()

function arms(g, j) {
  let cache = view.get(g.lanes)
  if (!cache) view.set(g.lanes, (cache = new Map()))
  if (cache.has(j)) return cache.get(j)
  const lanes = []
  for (const d of [1, -1])
    for (const side of [18, curb]) {
      const lane = g.lanes.get([false, j, d, side].join('/'))
      if (lane) lanes.push({ lane, d, side })
    }
  cache.set(j, lanes)
  return lanes
}
function exitLane(g, c) {
  return g.lanes.get([false, c.end / H, -c.dir, curb].join('/'))
}
// Begin outside the junction if the initial distribution would put
// a car in crossing traffic. The first active tick can then claim it.
export function seedBroadway(c) {
  const j = Math.round((c.start + c.dir * c.progress) / H)
  const center = (j * H - c.start) * c.dir
  if (center > 0 && center < c.run && Math.abs(center - c.progress) < 135)
    c.progress = center - approachBar
}
export function approachWidth(c) {
  const y = c.y - parkBottom
  const u = Math.max(0, Math.min(1, (y - 780) / 500))
  const enter = Math.min(1, y / 180)
  const shift = c.side === 66 ? 22 : 10
  c.x -= shift * (enter * enter * (3 - 2 * enter) - u * u * (3 - 2 * u))
  c.a = Math.atan(
    Math.tan(c.a) +
      shift * 6 * ((enter * (1 - enter)) / 180 - (u * (1 - u)) / 500),
  )
}
function approach(c, s) {
  const y0 = c.start + c.dir * s
  const y = y0 - c.dir * 18
  let x = diagonalX(y0) - c.dir * 22
  let dx = slopeAt(y0)
  // Blend the change of direction at W 48th without a one-frame steering snap.
  const diff = y0 - 3 * H
  if (Math.abs(diff) < 85) {
    const u = (diff + 85) / 170
    const incoming = slopeAt(0)
    x =
      diagonalX(3 * H) +
      incoming * diff +
      85 * (slope - incoming) * u * u -
      c.dir * 22
    dx = incoming + (slope - incoming) * u
  }
  // The paths overlap for two blocks below Columbus Circle. Leave
  // room to the east of the two northbound Eighth Avenue lanes until
  // the diagonal has diverged enough to carry its own right lane.
  if (y < parkBottom + 1650) {
    const z = diagonalX(y0) - W - 100
    const u = Math.max(0, Math.min(1, (z + 25) / 50))
    x = W + 78 + (z > 25 ? z : 25 * u * u)
    dx = slopeAt(y0) * u
  }
  return { x, y, a: Math.atan2(c.dir * dx, -c.dir) }
}
function onBend(c, distance) {
  const d = c.dir
  const a0 = Math.atan2(d * slope, -d)
  const a = a0 + distance / radius
  return {
    x: exitX(c) - d * tangent - radius * Math.cos(a),
    y: c.end - d * curb - radius * (Math.sin(a) + d),
    a,
  }
}
function station(c, s) {
  if (s < turnStart(c)) return approach(c, s)
  if (s < turnEnd(c))
    return onBend(c, (arc * (s - turnStart(c))) / (entry + tangent))
  return {
    x: exitX(c) - c.dir * (s - c.run),
    y: c.end - c.dir * curb,
    a: (-c.dir * Math.PI) / 2,
  }
}
function blink(c) {
  const toLine = c.run - c.progress - approachBar
  c.indicator = toLine <= 155 && c.progress < turnEnd(c) ? 1 : 0
}
// Called before inserting a restored car in a queue. The original loop
// did not save its exit lane. Reconstruct it from station in either format.
export function locateBroadway(g, c, check) {
  if (check)
    check(
      Number.isFinite(c.progress) && c.progress >= 0 && c.progress <= c.length,
    )
  if (c.dir > 0 && c.progress < 230) c.progress = 230
  const merged = c.progress >= turnEnd(c)
  const pose = station(c, c.progress)
  // Keep the exact saved coordinate when changing back from the
  // horizontal station. Migrate old plaza and circle geometry once.
  if (
    !check ||
    Math.abs(c.x - pose.x) > 1e-6 ||
    Math.abs(c.y - pose.y) > 1e-6 ||
    Math.abs(c.a - pose.a) > 1e-6
  )
    Object.assign(c, pose)
  c.lane = merged ? exitLane(g, c) : g.broadway.get(c.dir)
  c.vertical = merged ? false : undefined
  c.d = merged ? -c.dir : undefined
  c.side = merged ? curb : undefined
  c.axis = merged ? c.end : undefined
  blink(c)
}
function changeLane(g, c) {
  const i = c.lane.indexOf(c)
  if (i >= 0) c.lane.splice(i, 1)
  locateBroadway(g, c)
  c.lane.push(c)
}
export function finishBroadway(g, c, drivers, stopped) {
  c.progress = c.run + (exitX(c) - c.x) * c.dir
  if (c.progress < c.length) return
  const start = c.dir > 0 ? 230 : 0
  const q = station(c, start)
  const close = (o) => Math.abs(o.x - q.x) < 35 && Math.abs(o.y - q.y) < 85
  if (
    g.broadway.get(c.dir).some((o) => o.progress < start + 92) ||
    drivers.some(close) ||
    stopped.some(close)
  ) {
    c.progress = c.length
    c.x = exitX(c) - c.dir * (c.length - c.run)
    c.speed = 0
    c.braking = true
    return
  }
  c.progress = start + c.progress - c.length
  changeLane(g, c)
}
// A light changing mid-turn must not release a vehicle through the
// side of a car that already passed the line. The far lanes at each
// plaza are outside the right turn and can clear independently.
export function broadwayStop(g, c) {
  const j = c.axis / H
  const stop = (diagonalX(c.axis) - c.x) * c.d - streetBar
  if (stop < 0 || stop > 125) return Infinity
  if (!broadwayRed(g.clock, j)) return stop
  const dir = j <= north ? 1 : -1
  const plaza = j === north || j === south
  if (plaza && (c.d !== -dir || c.side !== curb)) return Infinity
  for (const o of g.broadway.get(dir)) {
    const delta = o.progress - (j * H - o.start) * dir
    if (delta > -approachBar && delta < (plaza ? tangent : 136)) return stop
  }
  return Infinity
}
function clearCrossing(g, c, j, plaza) {
  const x = diagonalX(j * H)
  for (const arm of arms(g, j)) {
    if (plaza && (arm.d !== -c.dir || arm.side !== curb)) continue
    for (const o of arm.lane) {
      const through = (o.x - x) * arm.d
      if (through > -streetBar && through < (plaza ? 165 : 78)) return false
    }
  }
  return true
}
function obstructed(c, o, from, to) {
  if (
    o.air > 12 ||
    o.boat ||
    o.deck ||
    Math.abs(c.end - o.y) > 355 ||
    Math.abs(c.exit - o.x) > 280
  )
    return false
  for (let s = from; s <= to; s += 8) {
    const q = station(c, s)
    if (
      o.onFoot
        ? (o.x - q.x) ** 2 + (o.y - q.y) ** 2 < 19 ** 2
        : clearance(q.x, q.y, o) < 14
    )
      return true
  }
  return false
}
function move(c, distance) {
  const start = turnStart(c),
    end = turnEnd(c)
  let s = c.progress
  if (s < start) {
    const advance = distance * Math.abs(Math.cos(c.a))
    if (s + advance < start) return s + advance
    distance = Math.max(0, distance - (start - s) * scale)
    s = start
  }
  const left = ((end - s) * arc) / (entry + tangent)
  return distance < left
    ? s + (distance * (entry + tangent)) / arc
    : end + distance - left
}
export function driveBroadway(g, c, dt, drivers, stopped, limit) {
  const s = c.progress
  const row = Math.round((c.start + c.dir * s) / H)
  const plaza = row * H === c.end
  const bar = (row * H - c.start) * c.dir - approachBar
  const stop = bar - s
  let target = Math.min(c.pace, limit),
    room = Infinity
  if (
    stop >= 0 &&
    stop < 145 &&
    (broadwayRed(g.clock, row) ||
      (stop < 80 && !clearCrossing(g, c, row, plaza)) ||
      (plaza &&
        [drivers, stopped].some((list) =>
          list.some((o) => obstructed(c, o, bar, turnEnd(c) + 70)),
        )))
  )
    room = stop
  for (const o of c.lane) {
    const gap = o.progress - s
    if (gap <= 0 || gap > 165) continue
    // Stations in the turn are farther apart than the actual bumpers.
    if (o.progress > turnStart(c))
      room = Math.min(room, Math.max(0, turnStart(c) - s - 36))
    else room = Math.min(room, Math.max(0, gap - 55))
  }
  if (plaza && s > bar) {
    const blocked = (o) => obstructed(c, o, s + 9, s + 48)
    if (drivers.some(blocked) || stopped.some(blocked)) room = 0
  } else
    for (const p of drivers) {
      if (p.air > 12 || p.boat) continue
      const dx = p.x - c.x,
        dy = p.y - c.y
      if (Math.abs(dx) > 145 || Math.abs(dy) > 145) continue
      const ahead = dx * Math.sin(c.a) - dy * Math.cos(c.a)
      if (ahead > 0 && Math.abs(dx * Math.cos(c.a) + dy * Math.sin(c.a)) < 22)
        room = Math.min(room, Math.max(0, ahead - (p.onFoot ? 40 : 54)))
    }
  if (plaza)
    target = Math.min(
      target,
      Math.sqrt(54 ** 2 + 300 * Math.max(0, turnStart(c) - s)),
    )
  target = Math.min(target, Math.sqrt(340 * room))
  c.braking = target < c.speed - 1 || target < 4
  c.speed += Math.max(-230 * dt, Math.min(target - c.speed, 76 * dt))
  const next = move(c, dt * c.speed)
  c.progress = Math.min(s + room, next)
  if (next >= s + room) c.speed = 0
  if (c.progress >= turnEnd(c)) changeLane(g, c)
  else {
    Object.assign(c, station(c, c.progress))
    blink(c)
  }
}
