import { sameLevel, clearance } from './access.js'
import { along } from './island.js'

// Distances along the original lane. The flat middle keeps the entire
// vehicle parallel to the obstruction as the two bumpers go by.
const reach = 136,
  middle = 40,
  waitAt = reach + 9,
  ramp = reach - middle
const progress = (c, b) => (c.s - b.center) * c.d
const slope = (u, width) =>
  Math.abs(u) >= reach || Math.abs(u) <= middle
    ? 0
    : ((-Math.sign(u) * width * Math.PI) / (2 * ramp)) *
      Math.sin((Math.PI * (Math.abs(u) - middle)) / ramp)
function pose(c, b, u) {
  const t = Math.min(1, Math.max(0, (Math.abs(u) - middle) / ramp))
  const offset = (b.width * (1 + Math.cos(Math.PI * t))) / 2
  const q = along(c.segment, b.center + c.d * u, c.d * (18 + offset))
  q.a += (c.d < 0 ? Math.PI : 0) + Math.atan(slope(u, b.width))
  return q
}
function fits(c, center) {
  const r = c.segment
  const exit = c.d > 0 ? r.len - center : center
  return (
    exit >= Math.max(c.turn.gate, 85) + reach + 30 &&
    r.len - exit >= reach + 65 &&
    r.sections.some(
      ([a, b]) => center - reach >= a + 15 && center + reach <= b - 15,
    )
  )
}

// Test the other vehicle against the turning car's front, cabin and tail.
// The same check is used while moving in case a player re-enters the car.
function blocked(q, o) {
  const x = 15 * Math.sin(q.a),
    y = -15 * Math.cos(q.a)
  if (o.onFoot) return clearance(o.x, o.y, q) < 9
  const gap = 14
  return (
    clearance(q.x - x, q.y - y, o) < gap ||
    clearance(q.x, q.y, o) < gap ||
    clearance(q.x + x, q.y + y, o) < gap
  )
}
function swept(c, b, o, from, to) {
  const r = c.segment
  const u = c.d * ((o.x - r.x) * r.dx + (o.y - r.y) * r.dy - b.center)
  const low = Math.max(from, u - 65),
    high = Math.min(to, u + 65)
  for (let t = low; t <= high; t += 5)
    if (blocked(pose(c, b, t), o)) return t - from
  return Infinity
}
function clear(c, b, p, cars, parked, responders) {
  const check = (o) =>
    o === c ||
    o.air > 12 ||
    !sameLevel(o, c) ||
    Math.abs(c.x - o.x) > 500 ||
    Math.abs(c.y - o.y) > 500 ||
    swept(c, b, o, -reach, reach + 57) === Infinity
  if (!p.servicePath && !check(p)) return false
  for (const list of [parked, responders])
    for (const o of list) if (!check(o)) return false
  for (const other of cars) {
    if (other === c || !!other.deck !== !!c.deck) continue
    if (other.segment === c.segment) {
      // Leave room for an oncoming queue to stop before the borrowed
      // stretch, even if its first car arrives after the maneuver begins.
      const delta = (other.s - b.center) * c.d
      if (
        other.bypass &&
        Math.abs(other.bypass.center - b.center) < 2 * reach + 90
      )
        return false
      if (other.d === c.d) {
        if ((other.s - c.s) * c.d > 0 && delta < reach + 62) return false
        continue
      }
      if (b.width < 0 && delta > -reach - 65 && delta < reach + 185)
        return false
    }
    if (!check(other)) return false
  }
  return true
}
function obstruction(c, o) {
  if (
    !o ||
    o.onFoot ||
    o.servicePath ||
    !Number.isFinite(o.a) ||
    o.boat ||
    o.air > 0 ||
    o.beacon ||
    o.blaze ||
    o.cargoId != null ||
    o.speed > 2 ||
    !sameLevel(o, c)
  )
    return
  const r = c.segment,
    x = o.x - c.x,
    y = o.y - c.y
  if (Math.abs(x) > 252 || Math.abs(y) > 252) return
  const gap = (x * r.dx + y * r.dy) * c.d
  if (gap < reach || gap > 245) return
  const side = (y * r.dx - x * r.dy) * c.d
  const skew = Math.abs(Math.sin(o.a - r.a))
  if (Math.abs(side) > 21 || skew > 0.45) return
  const center = c.s + c.d * gap
  if (!fits(c, center)) return
  const width = 28 + 16 * skew
  // Prefer staying out of oncoming traffic, using spare pavement on
  // wide avenues. Narrow streets require a gap in the opposite lane.
  const right = side + width,
    left = side - width
  const offset = right + 18 + 15 <= r.w ? right : left
  if (Math.abs(offset) > 46 || Math.abs(18 + offset) + 15 > r.w) return
  return { center, width: offset, gap, left }
}

// Leave steering room while waiting. A player pausing briefly or a
// previous car still merging can clear the lane without forcing a swerve.
export function planBypass(c, dt, p, cars, parked, responders, peer) {
  let target = obstruction(c, p),
    driver = target ? p : null
  for (const o of parked) {
    if (!o.parked && o !== peer) continue
    const other = obstruction(c, o)
    if (other && (!target || other.gap < target.gap)) {
      target = other
      driver = o === peer ? o : null
    }
  }
  if (!target) {
    if (c.queued) delete c.queued
    return Infinity
  }
  const { center, width, gap } = target
  if (!c.queued || Math.abs(c.queued.center - center) > 2)
    c.queued = { center, wait: 0 }
  const queue = c.queued
  queue.wait = Math.min(2.45, queue.wait + dt)
  queue.driver = driver
  queue.retry = Math.max(0, (queue.retry || 0) - dt)
  if (gap <= 192 && queue.wait >= (driver ? 2.45 : 0.22) && !queue.retry) {
    // If a second car occupies the shoulder, try the other side.
    // Recheck stopped queues several times a second, not every frame.
    for (const offset of width > 0 ? [width, target.left] : [width]) {
      if (Math.abs(offset) > 46 || Math.abs(18 + offset) + 15 > c.segment.w)
        continue
      const plan = { center, width: offset }
      if (!clear(c, plan, p, cars, parked, responders)) continue
      c.bypass = plan
      delete c.queued
      return Infinity
    }
    queue.retry = 0.15
  }
  return Math.max(0, gap - waitAt)
}

export function passRoom(c, other) {
  const b = c.bypass
  const u = progress(c, b)
  return Math.max(0, swept(c, b, other, u, Math.min(reach + 60, u + 135)) - 9)
}
export function opposingRoom(c, other) {
  const b = other.bypass
  if (b.width >= 0 || c.d === other.d || c.segment !== other.segment)
    return Infinity
  const gap = (b.center - c.s) * c.d
  if (gap < -reach - 60) return Infinity
  return Math.max(0, gap - reach - 55)
}
export function passTravel(c, travel) {
  const b = c.bypass,
    u = progress(c, b)
  return travel / Math.hypot(1, slope(u + travel / 2, b.width))
}
export function passPose(c) {
  const b = c.bypass,
    u = progress(c, b)
  if (u >= reach) {
    delete c.bypass
    c.indicator = 0
    return
  }
  Object.assign(c, pose(c, b, u))
  c.indicator = Math.sign(b.width) * (u < 0 ? 1 : -1)
}
export function saveBypass(c) {
  if (c.bypass) return [c.bypass.center, c.bypass.width]
  const q = c.queued
  return [q.center, q.wait, !!q.warned, q.retry]
}
export function restoreBypass(c, data, check) {
  check(Array.isArray(data) && (data.length === 2 || data.length === 4))
  const [center, width] = data
  if (data.length === 4) {
    const [, wait, warned, retry] = data
    const gap = (center - c.s) * c.d
    check(
      c.turn &&
        !c.clearing &&
        !c.turn.distance &&
        !c.turn.committed &&
        !c.yielding &&
        !c.deck &&
        Number.isFinite(center) &&
        fits(c, center) &&
        gap >= reach - 3 &&
        gap <= 248 &&
        Number.isFinite(wait) &&
        wait >= 0 &&
        wait <= 2.45 &&
        typeof warned === 'boolean' &&
        Number.isFinite(retry) &&
        retry >= 0 &&
        retry <= 0.15,
    )
    c.queued = { center, wait, warned, retry }
    return
  }
  const b = { center, width }
  check(
    c.turn &&
      !c.turn.distance &&
      !c.turn.committed &&
      !c.yielding &&
      !c.clearing &&
      !c.deck &&
      Number.isFinite(center) &&
      Number.isFinite(width) &&
      Math.abs(width) >= 6 &&
      Math.abs(width) <= 46 &&
      Math.abs(18 + width) + 15 <= c.segment.w &&
      fits(c, center),
  )
  const u = progress(c, b)
  check(u >= -192 && u < reach)
  const q = pose(c, b, u)
  check(
    Math.hypot(q.x - c.x, q.y - c.y) < 0.01 && Math.cos(q.a - c.a) > 0.99999,
  )
  c.bypass = b
}

// Only the first driver blocked by a player asks for room. Never honk
// at a stop signal or at the drivers ahead in a queue.
export function signalBlocker(g, c, cars) {
  const q = c.queued
  if (q.warned || q.wait < 1.6 || c.speed > 4 || g.clock < g.nextTrafficHorn)
    return
  const p = q.driver
  if (
    cars.some(
      (o) =>
        o !== c &&
        o.segment === c.segment &&
        o.d === c.d &&
        (o.s - c.s) * c.d > 0 &&
        (q.center - o.s) * c.d > 0,
    )
  )
    return
  q.warned = true
  c.highBeamUntil = g.clock + 0.48
  g.nextTrafficHorn = g.clock + 4
  g.onEvent('trafficHorn', {
    pan: Math.max(-1, Math.min(1, (c.x - p.x) / 220)),
    pitch: 290 + 19 * (c.style % 5),
  })
}
