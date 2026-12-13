import {
  parkRoads,
  parkPaths,
  alongRoad,
  inPark,
  bankContact,
  parkEntry,
} from './park.js'
import { parkBottom, parkTop } from './broadway.js'
import { hardscape, bridges } from './terrain.js'
import { random } from './random.js'

// Join drives only at their shared endpoints. The four lower roads are
// intentionally absent, even where an upper drive crosses them on the map.
function section(road, from, to) {
  const points = road.points
  const index = (q) => points.findIndex((p) => p.x === q.x && p.y === q.y)
  const a = index(from),
    b = index(to)
  if (a < 0 || b < 0) throw Error('Disconnected park circuit')
  return a < b ? points.slice(a, b) : points.slice(b + 1, a + 1).reverse()
}
const [west, east, north, south, , , terrace] = parkRoads
function driveLoop(link) {
  return circuit([
    ...section(west, link.points[0], south.points[0]),
    ...south.points.slice(0, -1),
    ...section(east, south.points.at(-1), link.points.at(-1)),
    ...link.points.slice(1).reverse(),
  ])
}

// Sample at a fixed interval so looking up any visitor is constant time.
// A moving average rounds off tight turns, including the circuit seam.
function circuit(vertices) {
  let length = 0
  const points = [...vertices, vertices[0]].map(({ x, y }, i) => {
    if (i) length += Math.hypot(x - vertices[i - 1].x, y - vertices[i - 1].y)
    return { x, y, s: length }
  })
  const count = Math.ceil(length / 6),
    pitch = length / count
  const samples = Array.from({ length: count }, (_, i) => {
    let x = 0,
      y = 0
    for (let j = -6; j <= 6; j++) {
      const p = alongRoad({ points }, (length + (i + j) * pitch) % length)
      x += p.x / 13
      y += p.y / 13
    }
    return { x, y }
  })
  for (let i = 0; i < count; i++) {
    const a = samples[(count + i - 2) % count],
      b = samples[(i + 2) % count]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    samples[i].nx = (a.y - b.y) / d
    samples[i].ny = (b.x - a.x) / d
  }
  return { samples, pitch, length }
}
const main = driveLoop(north)
const southLoop = driveLoop(terrace)
const meadow = circuit(parkPaths[5])
const profiles = {
  jogger: {
    speed: 29,
    reach: 38,
    look: 0.86,
    dodge: 66,
    return: 22,
    shoulder: 56,
  },
  cyclist: {
    speed: 69,
    reach: 41,
    look: 1.04,
    dodge: 54,
    return: 23,
    shoulder: 53,
  },
  carriage: {
    speed: 32,
    reach: 53,
    look: 1.55,
    dodge: 33,
    return: 13,
    shoulder: 40,
  },
}
const clamp = (v, l, h) => Math.max(l, Math.min(v, h))

function place(v) {
  const { samples, pitch, length } = v.loop
  const u = (((v.s % length) + length) % length) / pitch
  const i = Math.floor(u) % samples.length,
    t = u - Math.floor(u)
  const p = samples[i],
    q = samples[(i + 1) % samples.length]
  v.nx = p.nx + (q.nx - p.nx) * t
  v.ny = p.ny + (q.ny - p.ny) * t
  v.x = p.x + (q.x - p.x) * t + v.nx * v.side
  v.y = p.y + (q.y - p.y) * t + v.ny * v.side
}

export function parkVisitors() {
  const visitors = [],
    rng = random(7042)
  function populate(loop, kind, spacing, lane, dir, phase) {
    const profile = profiles[kind]
    const count = Math.round(loop.length / spacing)
    for (let i = 0; i < count; i++) {
      const speed =
        profile.speed * (kind === 'carriage' ? 1 : 0.87 + 0.26 * rng())
      const home = lane + (rng() - 0.5) * (kind === 'carriage' ? 1 : 4)
      const s = phase + ((i + (rng() - 0.5) * 0.24) * loop.length) / count
      const v = {
        kind,
        loop,
        profile,
        s,
        dir,
        home,
        side: home,
        speed,
        pace: speed,
        style: visitors.length,
        phase: rng() * 6.28,
        hold: 0,
        target: home,
        brake: 0,
      }
      place(v)
      v.a = v.coach = Math.atan2(v.ny * dir, v.nx * dir)
      visitors.push(v)
    }
  }
  // Space the streams independently and put the first cab on West Drive.
  let start = 0,
    dist = Infinity
  for (const [i, p] of main.samples.entries()) {
    const d = Math.hypot(p.x - parkEntry.x, p.y - parkEntry.y)
    if (d < dist) {
      dist = d
      start = i * main.pitch
    }
  }
  populate(main, 'carriage', 950, 12, 1, start - 175)
  populate(southLoop, 'carriage', 840, -12, -1, 240)
  for (const dir of [-1, 1]) {
    populate(main, 'cyclist', 340, dir * 29, dir, start - 125 * dir)
    populate(main, 'jogger', 228, dir * 41, dir, start + 85 * dir)
    populate(southLoop, 'jogger', 390, dir * 34, dir, 95)
    populate(meadow, 'jogger', 254, dir * 4, dir, 65)
  }
  return visitors
}

// Landmark jumps can happen at any time in a circuit. Leave space at
// the arrival point, without resetting the rest of the park.
export function clearArrival(visitors, p) {
  if (!inPark(p)) return
  for (const v of visitors) {
    place(v)
    const gap = v.kind === 'carriage' ? 95 : 52
    if (Math.hypot(p.x - v.x, p.y - v.y) >= gap) continue
    v.s -= v.dir * gap * 2
    v.hold = v.brake = 0
    v.side = v.target = v.home
    v.pace = v.speed
    place(v)
    v.a = v.coach = Math.atan2(v.ny * v.dir, v.nx * v.dir)
  }
}

function clearSide(v, side) {
  const p = {
    x: v.x + v.nx * (side - v.side),
    y: v.y + v.ny * (side - v.side),
    a: v.a,
  }
  const r = v.kind === 'carriage' ? 13 : 6
  return inPark(p) && !bankContact(p, r, r) && !hardscape(p, r, r)
}

// Predict the closest pass using both velocities. Choose a shoulder once,
// even if the driver swerves, then wait for the back of the car to clear.
function yieldToCar(v, p) {
  const dx = p.x - v.x,
    dy = p.y - v.y
  const speed = v.dir * v.speed
  const vx = p.vx - v.ny * speed,
    vy = p.vy + v.nx * speed
  const range = v.profile
  const time = -(vx * dx + vy * dy) / Math.max(1, vx * vx + vy * vy)
  if (time < 0 || time > range.look + 32 / Math.max(35, p.speed)) return
  const x = dx + vx * time,
    y = dy + vy * time
  const moving = p.speed > 7
  const reach = moving ? range.reach : v.kind === 'carriage' ? 34 : 20
  if (x * x + y * y > reach ** 2) return
  // Check the projected crossing as well as the current level. A car on
  // a transverse is visible on the approach before it enters the tunnel.
  for (const b of bridges) {
    if (
      Math.abs(p.x + time * p.vx - b.x) > 110 ||
      Math.abs(p.y + time * p.vy - b.y) > 90
    )
      continue
    if (
      Math.abs(p.vy * Math.cos(b.lower) - p.vx * Math.sin(b.lower)) <
      0.32 * p.speed
    )
      return
  }
  const crossSpeed = p.vx * v.nx + p.vy * v.ny
  const alongSpeed = p.vx * v.ny - p.vy * v.nx
  const gap = (dx * v.ny - dy * v.nx) * v.dir
  // For a car cutting across the route, stop short of its path.
  if (Math.abs(crossSpeed) > Math.abs(alongSpeed) && gap > 18) {
    v.brake = 0.32
    return
  }
  const offset = x * v.nx + y * v.ny
  const limit = v.loop === meadow ? 28 : range.shoulder
  if (v.hold <= 0) {
    const projected = v.side + offset
    // Prefer the near shoulder. When the driver is already on that
    // shoulder, move only as far towards the centre as needed to pass.
    const width = v.kind === 'carriage' ? 39 : 33
    const near = Math.sign(v.home) * limit
    const away = projected < v.side ? 1 : -1
    const clearance = v.kind === 'carriage' ? 29 : 21
    let side =
      Math.abs(near - projected) >= clearance
        ? near
        : clamp(projected + away * width, -limit, limit)
    if (Math.abs(side - projected) < clearance || !clearSide(v, side)) {
      side = clamp(projected - away * width, -limit, limit)
      if (!clearSide(v, side)) {
        v.brake = 0.32
        return
      }
    }
    v.target = side
  }
  v.hold = Math.max(v.hold, Math.min(time, 0.8) + 0.48)
}

export function moveVisitors(visitors, p, dt, peer) {
  // Offscreen motion still advances. Only calculate exact poses and
  // reactions in the park, keeping the Midtown driving loop inexpensive.
  const drivers = peer ? [p, peer] : [p]
  const nearby = drivers.some(
    (d) => d.y < parkBottom + 1300 && d.y > parkTop - 1300,
  )
  for (const v of visitors) {
    const r = v.profile
    v.s = (v.s + v.dir * v.pace * dt + v.loop.length) % v.loop.length
    v.phase +=
      v.pace *
      dt *
      (v.kind === 'jogger' ? 0.315 : v.kind === 'cyclist' ? 0.12 : 0.23)
    if (
      !nearby &&
      !v.hold &&
      !v.brake &&
      v.side === v.home &&
      v.speed === v.pace
    )
      continue
    const oldX = v.x,
      oldY = v.y
    place(v)
    if (
      Math.abs(p.y - v.y) > 1400 &&
      (!peer || Math.abs(peer.y - v.y) > 1400) &&
      !v.hold &&
      !v.brake &&
      v.side === v.home &&
      v.speed === v.pace
    ) {
      v.a = v.coach = Math.atan2(v.ny * v.dir, v.nx * v.dir)
      continue
    }
    v.hold = Math.max(0, v.hold - dt)
    v.brake = Math.max(0, v.brake - dt)
    for (const p of drivers) {
      const range = 95 + v.profile.look * (p.speed + v.speed)
      if (
        !p.onFoot &&
        !p.under &&
        p.air < 10 &&
        Math.abs(v.y - p.y) < range &&
        Math.abs(v.x - p.x) < range
      )
        yieldToCar(v, p)
    }
    const pace = v.brake
      ? 0
      : v.hold
        ? v.speed *
          (v.kind === 'carriage' ? 0.67 : v.kind === 'jogger' ? 1.32 : 0.92)
        : v.speed
    v.pace += clamp(pace - v.pace, -dt * 230, dt * 90)
    const step = (v.hold ? r.dodge : r.return) * dt
    const change = clamp((v.hold ? v.target : v.home) - v.side, -step, step)
    if (change) {
      v.side += change
      v.x += v.nx * change
      v.y += v.ny * change
      if (!clearSide(v, v.side)) {
        v.x -= v.nx * change
        v.y -= v.ny * change
        v.side -= change
        v.hold = 0
      }
    }
    const dx = v.x - oldX,
      dy = v.y - oldY
    if (Math.abs(dx) + Math.abs(dy) < dt * 2) continue
    const angle = Math.atan2(dx, -dy)
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      v.a = v.coach = Math.atan2(v.ny * v.dir, v.nx * v.dir)
      continue
    }
    const turn = angle - v.a
    v.a +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) *
      (1 - Math.exp(-dt * (v.kind === 'carriage' ? 5 : 15)))
    const pull = v.a - v.coach
    v.coach +=
      Math.atan2(Math.sin(pull), Math.cos(pull)) * (1 - Math.exp(-dt * 3))
  }
}
