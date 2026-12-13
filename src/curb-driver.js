import { onLand, shoreContact } from './island.js'
import { wallContact } from './lots.js'
import { sameLevel, clearance } from './access.js'

// The car stays in the traffic list. Keep the driver's outing on that car
// so rendering, saving and taking the vehicle all refer to the same person.
const clamp = (t) => Math.max(0, Math.min(1, t))
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const quarter = Math.PI / 2
const radius = 10
const arc = radius * quarter
const seated = 0.46
const stepOut = 0.86
const scale = 1.34

function local(c, forward, side) {
  const u = c.segment.dx * c.d,
    v = c.segment.dy * c.d
  return { x: c.x + forward * u - side * v, y: c.y + forward * v + side * u }
}

// Curve away from the door and then follow the tangent of this block.
// Both sides of the street use the passenger-side curb, clear of traffic.
function path(c, dir, walk) {
  const t = Math.min(quarter, walk / radius)
  const forward = dir * (radius * (1 - Math.cos(t)) + Math.max(0, walk - arc))
  return {
    ...local(c, forward, 16 + radius * Math.sin(t)),
    a: c.a + quarter - dir * t,
  }
}
function validPoint(q) {
  return onLand(q) && !shoreContact(q, 4, 4) && !wallContact(q, 4, 4)
}

export function startWalk(c, alreadyParked = false) {
  const wait = c.curb.wait
  // A block streamed in with a parked car can have a driver already out.
  const duration = alreadyParked ? Math.min(18, Math.max(9, wait + 4)) : wait
  const seed = c.segment.id + c.style * 17 + (c.d < 0 ? 5 : 0)
  const preferred = seed % 2 || c.style === 3 ? 1 : -1
  const speed = 30 + (seed % 6)
  const limit = Math.min(112, (duration / 2 - stepOut - 0.32) * speed)
  let best = 0
  for (const dir of [preferred, -preferred]) {
    let length = 0
    for (let s = 0; s <= limit; s += 4) {
      if (!validPoint(path(c, dir, s))) break
      length = s
    }
    if (length >= 20 && length > best) {
      c.curb.trip = { duration, dir, length, speed }
      best = length
    }
    if (best >= limit - 4) break
  }
}

export function driverKey(c) {
  return (
    -8000000000 -
    c.segment.id * 100000 -
    Math.round(c.s) * 2 -
    (c.d > 0 ? 1 : 0)
  )
}

// Retrace the same path on the way back. The two door swings and time
// spent getting seated are part of the trip, before the lane gap check.
export function driverPose(c, wait = c.curb?.wait) {
  const trip = c.curb?.trip
  if (!trip) return
  const { duration, dir, length, speed } = trip
  const elapsed = duration - wait
  const t = Math.min(elapsed, wait)
  const returning = wait < elapsed
  const door = smooth((t - 0.11) / 0.31) * (1 - smooth((t - 0.89) / 0.34))
  if (t <= seated) return { door }
  const exit = clamp((t - seated) / (stepOut - seated))
  const distance = Math.min(length, Math.max(0, (t - stepOut) * speed))
  const q =
    t < stepOut
      ? { ...local(c, 0, 8 + 8 * exit), a: c.a + quarter }
      : path(c, dir, distance)
  const end = stepOut + length / speed
  const turn = smooth((elapsed - end) / (duration - 2 * end))
  q.a += dir * Math.PI * turn
  const stride = exit * 8 + distance
  const id = 4 + ((c.style * 17 + c.segment.id + (c.d < 0 ? 3 : 0)) % 28)
  return {
    door,
    person: {
      ...q,
      onFoot: true,
      id,
      scale,
      key: driverKey(c),
      stride: returning ? 2 * (length + 8) - stride : stride,
      exit,
    },
  }
}

export function outsideDriver(c, runners) {
  const o = driverPose(c)?.person
  if (!o) return
  const run = runners?.get(o.key)
  if (run?.stride) {
    o.x += run.x
    o.y += run.y
    o.a = run.angle
    o.stride += run.stride
  }
  return o
}

// Hold the path clock rather than teleporting through a new obstruction.
// A fleeing walker must return from their detour before boarding.
export function walkBlocked(
  c,
  next,
  p,
  cars,
  parked,
  responders,
  peer,
  runners,
) {
  if (runners?.has(driverKey(c))) return true
  const q = driverPose(c, next).person
  if (!q) return false
  const old = driverPose(c).person
  function blocked(o) {
    if (
      !o ||
      o === c ||
      o.air > 12 ||
      Math.abs(q.x - o.x) > 48 ||
      Math.abs(q.y - o.y) > 48 ||
      !sameLevel(q, o)
    )
      return false
    const gap = (v) =>
      o.onFoot ? Math.hypot(o.x - v.x, o.y - v.y) - 6 : clearance(v.x, v.y, o)
    const d = gap(q)
    return d < 4 && (!old || d < gap(old) - 1e-6)
  }
  if (blocked(p) || blocked(peer)) return true
  for (const list of [cars, parked, responders])
    for (const o of list) if (blocked(o)) return true
  return false
}

export function visitDrivers(cars, visit) {
  if (!cars) return
  for (const c of cars) {
    if (!c.curb?.trip) continue
    const o = driverPose(c).person
    if (o && o.exit === 1) visit(o.x, o.y, o.a, o.stride, o.id, o.scale, o.key)
  }
}

// A car cannot carry on driving after the driver is injured. Leave the
// empty vehicle at its actual position and let the usual medic call run.
export function abandonCurbCars(g) {
  for (let i = g.traffic.length - 1; i >= 0; i--) {
    const c = g.traffic[i]
    if (!c.curb?.trip || !g.contacts.has(driverKey(c))) continue
    const { x, y, a, style, damage, finish, fuel } = c
    g.traffic.splice(i, 1)
    g.parked.unshift({
      x,
      y,
      a,
      style,
      damage,
      finish,
      fuel,
      parked: true,
      speed: 0,
    })
  }
}

// A player taking an empty car leaves its driver behind on the sidewalk.
// Hand the same person to the existing fleeing-driver simulation.
export function leaveDriverBehind(g, c) {
  if (!c.curb?.trip) return
  const o = outsideDriver(c, g.runners)
  if (!o) return
  g.runners.delete(o.key)
  const list = g.encounters.drivers
  if (list.length >= 6) list.shift()
  list.push({
    ...o,
    curbOwner: true,
    exit: 1,
    age: 0,
    side: 1,
    a: Math.atan2(o.x - c.x, c.y - o.y),
    fleeing: true,
  })
}

export function restoreWalk(c, trip, check) {
  if (trip == null) return
  const { duration, dir, length, speed } = trip
  check(
    c.parked &&
      Number.isFinite(duration) &&
      duration >= 5 &&
      duration <= 18 &&
      c.curb.wait <= duration &&
      (dir === 1 || dir === -1) &&
      Number.isInteger(speed) &&
      speed >= 30 &&
      speed <= 35 &&
      Number.isInteger(length) &&
      length >= 20 &&
      length <= 112 &&
      length % 4 === 0 &&
      stepOut + length / speed <= duration / 2 - 0.31,
  )
  for (let s = 0; s <= length; s += 4) check(validPoint(path(c, dir, s)))
  c.curb.trip = { duration, dir, length, speed }
}
