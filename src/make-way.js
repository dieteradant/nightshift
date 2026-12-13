import { sameLevel } from './access.js'
import { H, W, parkBottom, diagonalX, north, south } from './broadway.js'
import { yards } from './yards.js'

// A maneuver stays on a straight part of one block. Leave room both to
// pull out and to rejoin before a signal, a turn, or another road feature.
function straight(c) {
  if (c.segment) {
    const s = c.d > 0 ? c.s : c.segment.len - c.s
    if (s < 82 || c.clearing || c.turn?.distance || c.turn?.committed) return 0
    return c.segment.len - s - Math.max(125, c.turn?.gate || 0)
  }
  const size = c.vertical ? H : W
  const at = (c.vertical ? c.y : c.x) * c.d
  const into = ((at % size) + size) % size
  if (into < 155) return 0
  let room = size - into - 178
  function avoid(position, radius) {
    const ahead = position * c.d - at
    if (ahead > -radius) room = Math.min(room, ahead - radius)
  }
  if (c.vertical) {
    if (c.axis === W) {
      avoid(parkBottom, 210)
      if (c.d < 0) avoid(parkBottom + 680, 700)
    }
    if (c.d < 0)
      for (const y of yards) if (y.cab.x - 75 === c.axis) avoid(y.y + 150, 385)
  } else {
    if (c.axis === parkBottom) avoid(W, 210)
    if (c.axis >= parkBottom && (c.axis <= north * H || c.axis >= south * H))
      avoid(diagonalX(c.axis), 145)
  }
  return room
}
const span = (w) => Math.max(50, w * 3.9)
const shift = (w, t) => (w * (1 - Math.cos(Math.PI * t))) / 2
const slope = (w, t) => (w * Math.PI * Math.sin(Math.PI * t)) / (2 * span(w))

// Occupancy of the shoulder, in road coordinates. Check the whole
// swept width, including angled parked vehicles and detached trailers.
function clearance(c, objects, ux, uy, offset, width, room) {
  for (const o of objects) {
    if (o === c || o.air > 12 || !sameLevel(o, c)) continue
    const dx = o.x - c.x,
      dy = o.y - c.y
    const ahead = dx * ux + dy * uy
    if (ahead < -65 || ahead > room + 72) continue
    const side = dy * ux - dx * uy + offset
    const axis = o.a ?? 0
    const extra =
      (o.cargoId != null ? 21 : 14) *
      Math.abs(Math.cos(axis) * ux + Math.sin(axis) * uy)
    if (side > 2 && side < width + (o.onFoot ? 18 : 24 + extra))
      room = Math.min(room, ahead - 66)
  }
  return room
}

export function shoulderWidth(c, laneOffset) {
  if (!c.segment) return c.vertical ? 13 : 9
  return laneOffset >= 16 ? Math.min(26, c.segment.w - 14 - laneOffset) : 0
}

export function makeWay(
  c,
  time,
  sources,
  drivers,
  stopped,
  laneOffset,
  protectedCar,
) {
  const m = c.yielding
  if (
    !m &&
    (!sources.length ||
      c.merge ||
      c.curb ||
      protectedCar ||
      c.beacon ||
      c.damage >= 100 ||
      c.speed < 10 ||
      c.deck ||
      c.road ||
      c.diagonal ||
      c.slide ||
      (!c.segment && (!c.lane || c.side > 22)))
  )
    return Infinity
  const ux = c.segment ? c.segment.dx * c.d : c.vertical ? 0 : c.d
  const uy = c.segment ? c.segment.dy * c.d : c.vertical ? c.d : 0
  const offset = m ? shift(m.width, m.t) : 0
  let until = 0
  for (const o of sources) {
    if (
      o === c ||
      o.onFoot ||
      o.air > 12 ||
      o.boat ||
      o.speed < 20 ||
      Math.abs(c.x - o.x) > 420 ||
      Math.abs(c.y - o.y) > 420 ||
      !sameLevel(o, c)
    )
      continue
    const fx = Math.sin(o.a),
      fy = -Math.cos(o.a)
    const direction = fx * ux + fy * uy
    // A horn asks the driver ahead. Sirens also open a corridor
    // between oncoming lanes for a vehicle passing down the middle.
    if ((o.beacon ? Math.abs(direction) : direction) < 0.93) continue
    const dx = c.x - o.x,
      dy = c.y - o.y
    const ahead = dx * fx + dy * fy
    const side = dy * ux - dx * uy - offset
    if (
      ahead < (m ? -52 : 25) ||
      ahead > (o.beacon ? Math.min(410, 125 + o.speed * 1.35) : 200) ||
      side < -7 ||
      side > (o.beacon ? 46 : 22) ||
      Math.abs(dy * fx - dx * fy) > 55
    )
      continue
    until = Math.max(until, time + (o.beacon ? 0.45 : 1.15))
  }
  if (!m && !until) return Infinity
  let room = straight(c)
  const width = m?.width ?? shoulderWidth(c, laneOffset)
  if (width < 5) return Infinity
  room = clearance(c, stopped, ux, uy, offset, width, room)
  room = clearance(c, drivers, ux, uy, offset, width, room)
  if (!m) {
    if (room < 2 * span(width) + 14) return Infinity
    c.yielding = { width, t: 0, until }
  } else {
    // A passing player may switch off the siren, or the horn may end,
    // before their rear bumper has cleared. Keep the merge space open.
    if (
      m.t === 1 &&
      m.until &&
      drivers.some((p) => {
        if (p.air > 12 || p.onFoot || !sameLevel(p, c)) return false
        const x = p.x - c.x,
          y = p.y - c.y
        const side = y * ux - x * uy
        return (
          Math.abs(x * ux + y * uy) < 55 && side <= -21 && side + width >= -24
        )
      })
    ) {
      m.until = Math.max(m.until, time + 0.18)
      return Math.min(62, Math.sqrt(200 * Math.max(0, room - span(width) - 6)))
    }
    if (room < (2 - m.t) * span(width) + 5) m.until = 0
    else if (m.until && until) m.until = Math.max(m.until, until)
    if (m.t >= 1 && m.until < time) m.until = 0
    if (room < 0) return 0
  }
  return c.yielding.until ? (c.yielding.t < 0.85 ? 102 : 62) : Infinity
}

// Use distance traveled, not a timer or a screen-space slide. The cosine
// has a zero tangent at both ends. Integrate along its arc so steering
// doesn't add free forward speed. A stationary queue holds its exact pose.
export function steerAside(c, travel) {
  const m = c.yielding
  if (!m) return travel
  const { width, t } = m
  const length = span(width)
  const mid = Math.min(m.until ? 1 : 2, t + travel / (2 * length))
  const step = travel / Math.hypot(1, slope(width, mid))
  m.t = Math.min(m.until ? 1 : 2, t + step / length)
  return step
}
export function sidePose(c) {
  const m = c.yielding
  if (!m) return
  if (!c.segment) {
    c.a = c.vertical ? (c.d < 0 ? 0 : Math.PI) : (c.d * Math.PI) / 2
    c[c.vertical ? 'x' : 'y'] = c.axis + (c.vertical ? -1 : 1) * c.d * c.side
    c.indicator = 0
  }
  if (m.t >= 2) {
    delete c.yielding
    return
  }
  const offset = shift(m.width, m.t)
  c.x += Math.cos(c.a) * offset
  c.y += Math.sin(c.a) * offset
  c.a += Math.atan(slope(m.width, m.t))
  c.indicator = m.t < 1 || m.until ? 1 : -1
}
