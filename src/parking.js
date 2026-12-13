import { startWalk, walkBlocked, restoreWalk } from './curb-driver.js'
import { along, core, gap, localItems, onLand, onSpan } from './island.js'
import { sameLevel } from './access.js'
import { signalAt } from './signals.js'
import { random } from './random.js'
import { wallContact } from './lots.js'

// Use the same lateral curve for an angled departure and its time reverse
// for parking. Wider shoulders need a longer run to keep steering gentle.
export const mergeLength = (side) => Math.max(72, 3 * Math.abs(side))
const width = (road) => Math.max(24, road.w - 32) // 18 from the center, 13–14 inside the curb
const remaining = (c) => (c.curb.s - c.s) * c.d
function offsetAt(c, travel = 0) {
  const incoming = !!c.curb
  const side = incoming ? width(c.segment) : c.merge.side
  const slope = incoming ? 0 : c.merge.slope
  const length = mergeLength(side)
  const distance = incoming
    ? remaining(c) - travel
    : (c.s - c.merge.start) * c.d + travel
  const t = Math.max(0, Math.min(1, distance / length)),
    u = 1 - t
  return {
    side: u * u * ((1 + 2 * t) * side + length * t * slope),
    slope:
      (incoming ? -1 : 1) * u * ((1 - 3 * t) * slope - (6 * t * side) / length),
  }
}

export function curbTravel(c, travel) {
  const { slope } = offsetAt(c, travel / 2)
  return travel / Math.hypot(1, slope)
}

export function curbPose(c, alreadyParked = false) {
  if (c.merge && (c.s - c.merge.start) * c.d >= mergeLength(c.merge.side)) {
    delete c.merge
    return
  }
  const { side, slope } = offsetAt(c)
  c.x -= c.d * c.segment.dy * side
  c.y += c.d * c.segment.dx * side
  c.a += Math.atan(slope)
  if (c.curb) {
    c.indicator = 1
    if (remaining(c) < 1e-6) {
      c.s = c.curb.s
      c.parked = true
      startWalk(c, alreadyParked)
      c.speed = 0
      c.indicator = 0
      c.braking = false
    }
  } else if (Math.abs(side) > 1) c.indicator = -Math.sign(side)
}

// Keep the full movement off crossings, stop bars, overlapping roads,
// bridge approaches and blocks that have no real sidewalk on this side.
function usable(r, d, s) {
  if (
    r.w < 55 ||
    r.len < 490 ||
    !r.name ||
    /bridge|tunnel|expy|expressway|highway|pkwy|fdr|ramp|roosevelt dr/i.test(
      r.name,
    )
  )
    return false
  const length = mergeLength(width(r))
  const light = signalAt(r, d)
  if (
    Math.min(s, r.len - s) < length + 90 ||
    (light && (light.bar - s) * d < length + 50) ||
    !r.sections?.some(
      ([a, b, , side]) =>
        (!side || d === side) && s - length >= a + 40 && s + length <= b - 40,
    )
  )
    return false
  for (const delta of [-length, 0, length]) {
    const q = along(r, s + delta, d * (18 + width(r)))
    if (
      core(q) ||
      onSpan(q) ||
      !onLand(q) ||
      wallContact(q, 11, 22) ||
      localItems(q, 'roads').some((o) => o !== r && gap(q, o) < o.w + 14)
    )
      return false
  }
  return true
}

function openSpot(g, r, d, s) {
  const q = along(r, s, d * (18 + width(r)))
  const clear = (o) => {
    if (o.segment === r && o.d === d && o.curb && Math.abs(o.curb.s - s) < 200)
      return false
    if (
      Math.abs(o.x - q.x) > 180 ||
      Math.abs(o.y - q.y) > 180 ||
      !sameLevel(q, o)
    )
      return true
    const x = o.x - q.x,
      y = o.y - q.y
    return (
      Math.abs(x * r.dx + y * r.dy) > mergeLength(width(r)) + 45 ||
      Math.abs(y * r.dx - x * r.dy) > (o.onFoot ? 16 : 23)
    )
  }
  return (
    clear(g.p) &&
    g.parked.every(clear) &&
    g.traffic.every(clear) &&
    g.police.every(clear) &&
    g.responders.every(clear)
  )
}

function driver(r, d, s, style, speed) {
  const q = along(r, s, 18 * d)
  if (d < 0) q.a += Math.PI
  return {
    ...q,
    segment: r,
    d,
    s,
    style,
    speed,
    pace: 86,
    choose: random(r.id + style),
  }
}

// Populate a few spaces when a block first streams in. These cars count
// against the neighborhood traffic budget and leave on their own timers.
function arrivals(g, local, firstNew, lane) {
  let slots = Math.min(
    14 - local.filter((c) => c.parked).length,
    148 -
      local.filter((c) => Math.hypot(c.x - g.p.x, c.y - g.p.y) < 1950).length,
  )
  const seen = new Set()
  for (let i = firstNew; i < local.length && slots > 0; i++) {
    const { segment: r } = local[i]
    if (r.w < 55 || r.len < 490 || seen.has(r)) continue
    seen.add(r)
    const seed = Math.imul(r.id + 1, 0x9e3779b1) >>> 0
    const d = seed % 2 ? 1 : -1
    const s = r.len * (0.43 + (seed % 15) / 100)
    if (lane(r, d) !== 18 * d || !usable(r, d, s)) continue
    const q = along(r, s)
    const dist = Math.hypot(q.x - g.p.x, q.y - g.p.y)
    if (dist < (g.arriving ? 105 : 860) || dist > 1600 || !openSpot(g, r, d, s))
      continue
    const c = driver(r, d, s, 2 + (seed % 5), 0)
    c.curb = { s, wait: 5 + (seed % 14) }
    curbPose(c, true)
    g.traffic.push(c)
    slots--
  }
}

// Run with the neighborhood stream. Only newly streamed cars may start
// parked. Cars already on screen approach their chosen space in traffic.
export function planParking(g, local, firstNew, lane) {
  if (
    g.match ||
    g.contract ||
    g.rescue ||
    g.shuttle ||
    g.getaway ||
    g.encounters?.active ||
    g.taxi ||
    g.boostRun ||
    g.p.boat
  )
    return
  // Leave the shoulder available for traffic to yield along a siren route.
  const sirens = [...g.responders, ...g.police, g.p].filter((o) => o.beacon)
  for (let i = 0; i < local.length; i++) {
    const c = local[i],
      r = c.segment,
      d = c.d
    if (
      r.w < 55 ||
      r.len < 490 ||
      c.style < 2 ||
      c.style > 6 ||
      c.crew != null ||
      c.parked ||
      c.curb ||
      c.merge ||
      c.beacon ||
      c.damage ||
      c.servicePath ||
      c.stopAt != null ||
      c.marked ||
      c.boostTarget ||
      c.bypass ||
      c.queued ||
      c.yielding ||
      c.deck ||
      c.clearing ||
      c.turn?.distance ||
      c.turn?.committed ||
      c.speed < 20 ||
      c.fuel != null ||
      d * lane(r, d) !== 18 ||
      sirens.some(
        (o) => sameLevel(o, c) && Math.hypot(o.x - c.x, o.y - c.y) < 740,
      )
    )
      continue
    // Spread stops across models and blocks without consuming turn choices.
    const seed = Math.imul(r.id * 3 + d + c.style * 31, 2654435761) >>> 0
    if (seed % 4 === 0) continue
    const s = c.s + d * (mergeLength(width(r)) + 48 + (seed % 42))
    if (!usable(r, d, s) || !openSpot(g, r, d, s)) continue
    c.curb = { s, wait: 6 + (seed % 13) }
  }
  if (local.length > firstNew) arrivals(g, local, firstNew, lane)
}

// Ignore cars that have already passed. For approaching traffic reserve
// reaction and braking distance behind the bay before claiming the lane.
function conflict(c, o) {
  if (!o || o === c || o.air > 12 || !sameLevel(c, o)) return false
  const r = c.segment,
    x = o.x - c.x,
    y = o.y - c.y
  const ahead = c.d * (x * r.dx + y * r.dy)
  const relative = c.d * (y * r.dx - x * r.dy)
  const side = relative + width(r)
  const speed = Math.max(0, (o.speed || 0) * Math.cos((o.a ?? c.a) - c.a))
  const clearance = o.onFoot
    ? 17
    : 23 + 14 * Math.abs(Math.sin((o.a ?? c.a) - c.a))
  if (side <= -clearance || relative >= clearance) return false
  if (ahead < 0) return ahead > -(58 + speed * 0.55 + (speed * speed) / 220)
  if (ahead < 60) return true
  // A parked neighbor further along the curb can stay if our front
  // bumper will be clear before reaching its rear.
  const t = Math.min(1, (ahead - 50) / mergeLength(width(r)))
  return (
    ahead < mergeLength(width(r)) + 50 &&
    side < clearance + width(r) * (1 - t) ** 2 * (1 + 2 * t)
  )
}

export function leaveCurb(c, dt, p, cars, parked, responders, peer, runners) {
  const next = Math.max(0, c.curb.wait - dt)
  if (
    c.curb.trip &&
    walkBlocked(c, next, p, cars, parked, responders, peer, runners)
  )
    return false
  c.curb.wait = next
  c.indicator = next <= (c.curb.trip ? 0.36 : 1.2) ? -1 : 0
  if (c.curb.wait || c.damage >= 100 || conflict(c, p) || conflict(c, peer))
    return false
  for (const list of [cars, parked, responders])
    for (const o of list) if (conflict(c, o)) return false
  c.merge = { start: c.s, side: width(c.segment), slope: 0 }
  delete c.curb
  delete c.parked
  return true
}

// A vehicle or pedestrian may move into the bay after the driver signals.
// Sweep the front of the actual curve, including its off-lane section.
export function curbRoom(c, p, cars, parked, responders, peer) {
  let room = c.curb ? Math.max(0, remaining(c)) : Infinity
  const r = c.segment,
    offset = offsetAt(c).side
  function check(o) {
    if (
      (!c.curb && !c.merge) ||
      !o ||
      o === c ||
      o.air > 12 ||
      !sameLevel(c, o)
    )
      return
    const x = o.x - c.x,
      y = o.y - c.y
    if (Math.abs(x) > 225 || Math.abs(y) > 225) return
    const ahead = c.d * (x * r.dx + y * r.dy)
    if (ahead <= 0 || ahead > 220) return
    const side = offset + c.d * (y * r.dx - x * r.dy)
    if (side < 0) return
    const gap = Math.max(0, ahead - (o.onFoot ? 40 : 55))
    if (gap > room) return
    const a = offsetAt(c, gap).side,
      b = offsetAt(c, Math.min(ahead, room)).side
    const margin = o.onFoot ? 17 : 24
    if (side >= Math.min(a, b) - margin && side <= Math.max(a, b) + margin) {
      // Someone took the space before we started steering. Stay in lane.
      if (c.curb && remaining(c) >= mergeLength(width(r)) && side >= margin) {
        delete c.curb
        room = Infinity
        return
      }
      room = Math.min(room, gap)
    }
  }
  check(p)
  check(peer)
  for (const list of [parked, responders, cars]) for (const o of list) check(o)
  return room
}

// Street views use the same live driver states as a naturally chosen bay.
export function parkingView(g, r) {
  if (!g.p.onFoot || !r) return
  const center = r.len / 2
  if (!usable(r, 1, center) || !usable(r, -1, center + 64)) return
  const occupied = (o) => Math.hypot(o.x - g.p.x, o.y - g.p.y) < 320
  if (
    g.parked.some(occupied) ||
    g.traffic.some(
      (c) =>
        c.segment === r &&
        (c.servicePath || c.merge || c.fuel != null || c.beacon),
    )
  )
    return
  g.traffic = g.traffic.filter((c) => c.segment !== r)
  function car(d, s, style, speed) {
    const c = driver(r, d, s, style, speed)
    g.traffic.push(c)
    return c
  }
  const entering = car(1, center - 185, 3, 68)
  entering.curb = { s: center, wait: 9 }
  const leaving = car(-1, center + 64, 5, 0)
  leaving.curb = { s: leaving.s, wait: 1.75 }
  curbPose(leaving, true)
  car(-1, center + 272, 2, 76)
  car(1, center - 300, 4, 60)
}

export function validDeparture(c, start, side, slope, lane) {
  return (
    side === width(c.segment) &&
    slope === 0 &&
    c.d * lane(c.segment, c.d) === 18 &&
    usable(c.segment, c.d, start)
  )
}

export function restoreParking(c, row, lane, check) {
  const [s, wait, parked] = row
  check(
    Number.isFinite(s) &&
      Number.isFinite(wait) &&
      wait >= 0 &&
      wait <= 18 &&
      typeof parked === 'boolean' &&
      c.style >= 2 &&
      c.style <= 6 &&
      c.crew == null &&
      !c.merge &&
      !c.bypass &&
      !c.queued &&
      !c.yielding &&
      !c.clearing &&
      !c.deck &&
      !c.turn?.committed &&
      !c.turn?.distance &&
      c.d * lane(c.segment, c.d) === 18 &&
      usable(c.segment, c.d, s),
  )
  c.curb = { s, wait }
  check(
    parked
      ? c.speed === 0 && c.s === s
      : remaining(c) > 0 && remaining(c) <= 220,
  )
  const q = along(c.segment, c.s, c.d * (18 + offsetAt(c).side))
  check(Math.hypot(q.x - c.x, q.y - c.y) < 0.01)
  check(
    Math.cos(c.a - c.segment.a - Math.atan(offsetAt(c).slope)) * c.d > 0.99999,
  )
  if (parked) c.parked = true
  restoreWalk(c, row[3], check)
}
