import { visitDrivers } from './curb-driver.js'
import { crossingPeople } from './crosswalks.js'
import { core, streetWalkers, raised } from './island.js'
import { inPark, parkRoads, alongRoad, bankContact } from './park.js'
import { wallContact } from './lots.js'
import { plazaCrowd } from './crowds.js'
import { random } from './random.js'
import {
  W,
  H,
  RX,
  RY,
  north,
  south,
  signalPeriod,
  broadwayRed,
  verticalRed,
  diagonalX,
  half,
  slopeAt,
  plazaEdges,
  plazaRow,
  drives,
} from './broadway.js'

// World width of a full pose, including the transparent margin and shadow.
export function walkerSize(id, scale) {
  return (16 + (id % 5) * 0.8) * scale
}

// Walkers favour the right side of the crossing. Stagger each file
// independently and leave time to reach the opposite curb before the light changes.
function crosswalk(person, time, id, count, vertical, x, y, radius, skew = 0) {
  const rng = random(id)
  const elapsed = time % signalPeriod
  for (let k = 0; k < count; k++) {
    const d = k % 2 ? -1 : 1
    const file = Math.floor(k / 2) % 2
    const offset = (vertical ? -d : d) * (4.8 + file * 9.6) + (rng() - 0.5) * 2
    const departure = 1.1 + Math.floor(k / 4) * 0.68 + rng() * 0.51
    const travel = 5.1 + rng() * 0.88
    const t = (elapsed - departure) / travel
    if (t < 0 || t > 1) continue
    const along = (radius + 12) * (2 * t - 1) * d
    const px = x + (vertical ? offset : along + skew * offset)
    const py = y + (vertical ? along : offset)
    const angle = vertical ? (d > 0 ? Math.PI : 0) : (d * Math.PI) / 2
    person(px, py, angle, 2 * t * (radius + 12), id + k, 1, id * 1000 + k)
  }
}
function bounce(t) {
  return Math.abs((((t % 2) + 2) % 2) - 1)
}

// Simulation and rendering query the same world-space paths. Only the
// renderer supplies a callback to paint the pavement beneath the walkers.
export function walkers(
  view,
  time,
  visit,
  strip,
  parkOnly = false,
  crosswalks,
  routes = false,
  traffic,
) {
  visitDrivers(traffic, visit)
  const person = (x, y, ...rest) => {
    if (core({ x, y }) && !inPark({ x, y })) visit(x, y, ...rest)
  }
  const l = view.x - view.w / 2,
    r = view.x + view.w / 2,
    t = view.y - view.h / 2,
    bottom = view.y + view.h / 2
  function walk(x, y, ax, ay, bx, by, length, id, amount, plaza = false) {
    if (
      length <= 0 ||
      x + Math.max(0, ax * length) < l - 36 ||
      x + Math.min(0, ax * length) > r + 36 ||
      y + ay * length < t - 36 ||
      y > bottom + 36
    )
      return
    strip?.(x, y, ax, ay, bx, by, length, plaza)
    const rng = random(id)
    const heading = Math.atan2(ax, -ay)
    for (let k = 0; k < amount; k++) {
      const start = rng() * 2,
        speed = 9 + rng() * 8,
        t = start + (time * speed) / length
      const fwd = t % 2 >= 1
      const u = 4 + bounce(t) * (length - 8)
      const v = 8 + rng() * 14 + Math.sin(k * 4 + time * 0.65) * 1.1

      person(
        x + ax * u + bx * v,
        y + ay * u + by * v,
        heading + (fwd ? 0 : Math.PI),
        time * speed,
        id + k,
        0.9 + rng() * 0.19,
        id * 1000 + k,
        undefined,
        routes
          ? [6, length - 6].map((t) => ({
              x: x + ax * t + bx * v,
              y: y + ay * t + by * v,
            }))
          : undefined,
      )
    }
  }
  function block(i, j) {
    const X = i * W,
      Y = j * H,
      id = 9919 + i * 321 + j * 432 + (j < 0 ? 30000 : 0)
    const central = i === 2 && plazaRow(j)
    for (const side of [-1, 1]) {
      walk(
        X + side * RX,
        Y + RY,
        0,
        1,
        side,
        0,
        H - 2 * RY,
        id + side,
        central ? 46 : 17,
        central,
      )
      // Split east-west footpaths where a Broadway approach cuts through.
      const u = X + RX
      const end = X + W - RX
      const row = side === 1 ? j : j - 1
      const bx = diagonalX(Y + side * RY)
      const slope = slopeAt(row * H)
      const gap = half * Math.hypot(1, slope)
      const ranges =
        drives(row) && bx > u && bx < end
          ? [
              [u, bx - gap],
              [bx + gap, end],
            ]
          : [[u, end]]

      for (const [a, b] of ranges)
        walk(
          a,
          Y + side * RY,
          1,
          0,
          0,
          side,
          b - a,
          id + side * 55 + Math.floor(a),
          Math.ceil((b - a) / 36),
        )
    }
    // Cross during the parallel traffic phase, leaving a clearance interval.
    for (const vertical of [true, false]) {
      const red = verticalRed(time, i, j) === vertical
      if (red) continue
      const radius = vertical ? RY : RX
      for (const side of [-1, 1]) {
        const count = i === 2 && j >= north && j <= south ? 12 : 5
        const stripe = side * ((vertical ? RX : RY) + 25)
        crosswalk(
          person,
          time,
          id * 41 + side * 119 + (vertical ? 21 : 8),
          count,
          vertical,
          X + (vertical ? stripe : 0),
          Y + (vertical ? 0 : stripe),
          radius,
        )
      }
    }
  }

  function broadway(j) {
    const slope = slopeAt(j * H)
    const Y = j * H,
      id = 2800 + j * 101
    // People cross the slanted avenue on its own zebra stripes.
    if (broadwayRed(time, j))
      for (const side of [-1, 1]) {
        if (!drives(side < 0 ? j - 1 : j)) continue
        const y = Y + side * (RY + 25)
        crosswalk(
          person,
          time,
          id * 71 + side * 21,
          10,
          false,
          diagonalX(y),
          y,
          half,
          slope,
        )
      }

    if (drives(j)) {
      for (const side of [-1, 1]) {
        walk(
          diagonalX(Y + RY) + side * half * Math.hypot(1, slope),
          Y + RY,
          slope,
          1,
          side,
          0,
          H - 2 * RY,
          id + side,
          22,
        )
      }
    } else if (plazaRow(j) && r >= 2 * W - 510 && l <= 2 * W + 500) {
      const [a, b] = plazaEdges(j, 0),
        [c, d] = plazaEdges(j, 1)
      // Follow the opening and closing triangles beside Seventh, including
      // the bend around the TKTS steps and the narrow tip at One Times Square.

      const span = H - 2 * RY,
        left = j < 6
      const start = left ? a : b,
        end = left ? c : d
      walk(
        2 * W + start,
        Y + RY,
        (end - start) / span,
        1,
        left ? 1 : -1,
        0,
        span,
        id,
        29,
        true,
      )
      if (Y + RY <= bottom && Y + H - RY >= t)
        plazaCrowd(j - north, time, (x, y, angle, distance, id) =>
          person(2 * W + x, Y + RY + y, angle, distance, id, 1, -1 - id),
        )
    }
  }
  if (parkOnly === 'island' || (!strip && !parkOnly))
    crossingPeople(crosswalks, view, time, visit)
  if (parkOnly === 'island') return streetWalkers(view, time, visit)
  if (!strip && !parkOnly) streetWalkers(view, time, visit, routes)
  if (!parkOnly)
    for (
      let j = Math.floor((t - 150) / H);
      j <= Math.floor((bottom + 150) / H);
      j++
    ) {
      for (
        let i = Math.floor((l - 150) / W);
        i <= Math.floor((r + 150) / W);
        i++
      )
        block(i, j)
      broadway(j)
    }
  if (strip) return
  for (const road of parkRoads) {
    if (
      road.cross ||
      t > Math.max(road.points.at(-1).y, road.points[0].y) + 600 ||
      bottom < Math.min(road.points.at(-1).y, road.points[0].y) - 600
    )
      continue
    for (let k = 0; k < road.length / 100; k++) {
      const d = k % 2 ? 1 : -1,
        step = time * (12 + (k % 8))
      const s =
        (k * 100 + ((step * d) % road.length) + road.length) % road.length
      const p = alongRoad(road, s, d * (58 + (k % 6)))
      if (
        !inPark(p) ||
        p.x < l - 20 ||
        p.x > r + 20 ||
        p.y < t - 20 ||
        p.y > bottom + 20 ||
        bankContact(p, 3, 3)
      )
        continue
      const id = 50000 + road.id * 1000 + k
      visit(p.x, p.y, p.a + (d < 0 ? Math.PI : 0), step, id, 1, -id)
    }
  }
}

// Pick a side once, so a last-second turn doesn't make the runner zigzag.
// If the nearest exit runs into a storefront, try the other side first.
function escape(x, y, side, fx, fy, id, time) {
  const dir = side < 0 ? -1 : 1
  const spread = 32 + ((id * 17) % 19)
  const forward = 8 + ((id * 23) % 22)
  for (const sign of [dir, -dir, 0]) {
    // When the shop wall blocks a retreat, a walker already clear of the
    // vehicle should run along the curb instead of darting into its path.
    if (sign === -dir && Math.abs(side) > 14) continue
    const dx = fx * (sign ? forward : spread) - fy * sign * spread
    const dy = fy * (sign ? forward : spread) + fx * sign * spread
    if (
      wallContact({ x: x + dx, y: y + dy }, 3, 3) ||
      bankContact({ x: x + dx, y: y + dy }, 3, 3)
    )
      continue
    const delay = 0.09 + ((id * 71) % 23) * 0.01
    return {
      x: 0,
      y: 0,
      dx,
      dy,
      start: time + delay,
      angle: Math.atan2(dx, -dy),
      stride: 0,
      speed: 57 + ((id * 11) % 24),
    }
  }
}

// Mid-crossing, breaking stride and doubling back can put a pedestrian
// directly in front of the car. Sprint along the stripe and wait at the
// opposite curb until the normal walking schedule catches up.
function dash(motion, angle, time, id) {
  const start = time + 0.09 + (id % 5) * 0.018
  if (start >= motion.end) return
  return {
    x: 0,
    y: 0,
    dx: Math.sin(angle),
    dy: -Math.cos(angle),
    angle,
    start,
    stride: 0,
    speed: 57 + (id % 14),
    ...motion,
  }
}

// Displacement is relative to each person's usual route. This lets the
// walker rejoin moving groups without snapping back after the car passes.
function stepRunner(run, dt, time) {
  const age = time - run.start
  if (age < 0) return true
  if (run.end != null) {
    if (time >= run.end) return false
    const lead = Math.min(age * run.speed, (run.end - time) * run.pace)
    run.x = run.dx * lead
    run.y = run.dy * lead
    run.running = lead > run.stride
    run.stride = Math.max(run.stride, lead)
    return true
  }
  const retreat = age < 0.84
  if (!retreat && age < 1.38) return true
  const x = (retreat ? run.dx : 0) - run.x,
    y = (retreat ? run.dy : 0) - run.y
  const length = Math.hypot(x, y)
  if (length < 0.1) return retreat
  const step = Math.min(length, dt * (retreat ? run.speed : 26))
  run.x += (x * step) / length
  run.y += (y * step) / length
  run.angle = Math.atan2(x, -y)
  run.stride += step
  return true
}

export function updateContacts(
  contacts,
  runners,
  p,
  time,
  dt,
  crosswalks,
  hidden,
  traffic,
) {
  for (const [key, hit] of contacts)
    if (time >= (hit.until ?? hit.time + 3)) contacts.delete(key)
  for (const [key, run] of runners)
    if (!stepRunner(run, dt, time)) runners.delete(key)
  if (p.onFoot || p.speed < 1 || p.air > 8 || raised(p) || p.under) return 0
  const cos = Math.cos(p.a),
    sin = Math.sin(p.a)
  const fx = p.vx / p.speed,
    fy = p.vy / p.speed
  const lookahead = Math.min(128, 28 + p.speed * 0.63)
  let hits = 0
  walkers(
    { x: p.x, y: p.y, w: 380, h: 380 },
    time,
    (x, y, angle, distance, id, scale, key, motion) => {
      if (key === hidden || contacts.has(key)) return
      const run = runners.get(key)
      if (run) {
        x += run.x
        y += run.y
        if (run.stride > 0) angle = run.angle
      }
      const dx = x - p.x,
        dy = y - p.y
      const side = dx * cos + dy * sin,
        along = dx * sin - dy * cos
      // Only the center of the pose is solid. Leave swinging limbs clear.
      const radius = walkerSize(id, scale) * 0.22
      if (Math.abs(side) <= 10 + radius && Math.abs(along) <= 24 + radius) {
        const dir = side < 0 ? -1 : 1
        const push = Math.min(49, 12 + p.speed * 0.12)
        const lateral = dir * (13 + push * 0.42)
        contacts.set(key, {
          time,
          x,
          y,
          angle,
          distance,
          id,
          scale,
          spin: dir * (3.3 + push * 0.071),
          dx: push * fx + lateral * cos,
          dy: push * fy + lateral * sin,
          duration: 0.31 + push * 0.003,
          height: 6 + push * 0.24,
        })
        runners.delete(key)
        hits++
        return
      }
      if (run || p.speed < 8) return
      // Look along actual velocity, including reversing and sideways skids.
      const ahead = dx * fx + dy * fy,
        cross = dy * fx - dx * fy
      if (ahead < 0 || ahead > lookahead || Math.abs(cross) > 26) return
      const escapePath = motion
        ? dash(motion, angle, time, id)
        : escape(x, y, cross, fx, fy, id, time)
      if (escapePath) runners.set(key, escapePath)
    },
    null,
    false,
    crosswalks,
    false,
    traffic,
  )
  return hits
}

// A stationary car can warn walkers without generating a collision.
// Keep the displacement relative to the animated walking route.
export function warnWalkers(g, scatter = false) {
  const p = g.p
  if (p.deck || p.under || p.air > 8) return
  const fx = Math.sin(p.a),
    fy = -Math.cos(p.a)
  walkers(
    { x: p.x, y: p.y, w: 300, h: 300 },
    g.clock,
    (x, y, a, s, id, scale, key, motion) => {
      if (
        key === g.encounters?.active?.pedestrian ||
        g.runners.has(key) ||
        g.contacts.has(key)
      )
        return
      const dx = x - p.x,
        dy = y - p.y,
        side = dy * fx - dx * fy
      const gap = Math.hypot(dx, dy)
      if (
        scatter
          ? gap > 92
          : dx * fx + dy * fy < -18 || Math.abs(side) > 57 || gap > 128
      )
        return
      const run = motion
        ? dash(motion, a, g.clock, id)
        : scatter && gap > 0
          ? escape(x, y, gap, dy / gap, -dx / gap, id, g.clock)
          : escape(x, y, side, fx, fy, id, g.clock)
      if (run) g.runners.set(key, run)
    },
    null,
    false,
    g.crosswalks,
    false,
    g.traffic,
  )
}
