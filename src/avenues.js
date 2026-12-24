import {
  curbPose,
  curbRoom,
  curbTravel,
  leaveCurb,
  planParking,
} from './parking.js'
import {
  planBypass,
  passRoom,
  opposingRoom,
  passTravel,
  passPose,
} from './bypass.js'
import { steerAside, sidePose } from './make-way.js'
import { assignBeat } from './beat.js'
import { loadingLane } from './freight.js'
import { crossingBusy } from './crosswalks.js'
import { colorTraffic } from './turf.js'
import { tagTraffic } from './boost.js'
import { signalAt, phaseAt, connector, crossing } from './signals.js'
import { random } from './random.js'
import { sameLevel } from './access.js'
import {
  visible,
  along,
  span,
  core,
  onSpan,
  localItems,
  project,
} from './island.js'
// Keep only nearby traffic active. Follow linked segments through corners.
export function stream(game, peer = null, queue = null) {
  const p = game.p
  if (game.nextStream > game.clock) return
  game.nextStream = game.clock + 0.65
  game.traffic = game.traffic.filter(
    (c) =>
      !c.segment ||
      Math.hypot(c.x - p.x, c.y - p.y) < 2450 ||
      (peer && Math.hypot(c.x - peer.p.x, c.y - peer.p.y) < 2450),
  )
  streamNear(game, game, peer, queue)
  if (peer) streamNear(game, peer, game)
  game.arriving = false
  if (peer) {
    peer.arriving = false
    peer.traffic = game.traffic
  }
}

function streamNear(game, driver, other, queue = null) {
  const p = driver.p
  if (p.x > 1600 && p.x < 3250 && p.y < 6050) return
  const local = game.traffic.filter((c) => c.segment)
  const firstNew = local.length
  const active = new Set(local.map((c) => c.segment))
  // Replace cars that leave the neighborhood, not each empty length
  // of road behind a queue. Retain the outer fringe while driving.
  let slots =
    148 - local.filter((c) => Math.hypot(c.x - p.x, c.y - p.y) < 1950).length
  const available = visible({ x: p.x, y: p.y, w: 3100, h: 3100 }, 'roads')
  if (onSpan(p) || Math.abs(p.y - 34450) < 3000) available.add(span)
  for (const r of available) {
    if (active.has(r) || r.len < 218) continue
    if (
      game.arriving &&
      game.rescue &&
      !game.rescue.loaded &&
      r === game.goal.road
    )
      continue
    for (let k = 0; k < r.len / 530; k++) {
      if (slots <= 0) break
      let s =
        (((((r.id + 2) * 0.377) % 1) * 0.7 + 0.15 + k) * r.len) /
        Math.ceil(r.len / 530)
      const d = (r.id + k) % 2 ? 1 : -1
      // Start on a lane, never inside a turn or across a stop bar.
      const light = signalAt(r, d)
      const stop = light ? light.bar - d * 26 : d > 0 ? r.len - 64 : 64
      s = d > 0 ? Math.min(s, stop) : Math.max(s, stop)
      if (s < 47 || s > r.len - 47) continue
      const q = along(r, s, lane(r, d))
      const dist = Math.hypot(q.x - p.x, q.y - p.y)
      if (
        dist > 1850 ||
        dist < (driver.arriving ? (r.id === queue ? 55 : 95) : 785) ||
        core(q)
      )
        continue
      if (
        other &&
        Math.hypot(q.x - other.p.x, q.y - other.p.y) <
          (other.arriving ? 95 : 785)
      )
        continue
      const venue = game.contract?.job
      if (game.contract?.trailer && loadingLane(venue, q)) continue
      if (venue?.bout != null && Math.hypot(q.x - venue.x, q.y - venue.y) < 158)
        continue
      if (
        local.some(
          (c) =>
            !!c.deck === !!q.deck &&
            Math.abs(c.x - q.x) < 52 &&
            Math.abs(c.y - q.y) < 52,
        )
      )
        continue
      if (
        (game.patrols ?? game.police)?.some(
          (c) =>
            c.holding &&
            sameLevel(c, q) &&
            Math.hypot(c.x - q.x, c.y - q.y) < 60,
        ) ||
        game.parked.some(
          (c) =>
            sameLevel(c, q) &&
            Math.abs(c.x - q.x) < 52 &&
            Math.abs(c.y - q.y) < 52,
        )
      )
        continue
      if (d < 0) q.a += Math.PI
      slots--
      const car = {
        ...q,
        d,
        segment: r,
        s,
        style: (r.id + 9 + k) % 8,
        speed:
          s === stop && light && phaseAt(light, game.clock) !== 'green'
            ? 0
            : 60,
        choose: random(
          Math.imul(1 + r.id + k * 797, 2654435761) +
            Math.floor(game.clock * 90),
        ),
        pace: 74 + ((r.id + 16) % 57),
      }
      tagTraffic(car, r.id + k)
      if (
        !game.match ||
        (game.match.patrols &&
          (!game.match.stars ||
            game.clock > 0 ||
            (dist > 560 &&
              (!other || Math.hypot(q.x - other.p.x, q.y - other.p.y) > 560))))
      )
        assignBeat(car, r.id + 797 * k)
      colorTraffic(car, game.turf)
      game.traffic.push(car)
      local.push(car)
    }
  }
  // A taxi stand preview shares live car references and must stay read-only.
  if (!other && !game.preview) planParking(game, local, firstNew, lane)
}
// Divided streets can have surveyed centerlines less than two lane
// widths apart. Move the inner lanes back towards their own centerlines.
const offsets = new WeakMap()
export function lane(r, d) {
  if (r === span) return 29 * d
  if (!offsets.has(r)) {
    let left = 18,
      right = 18
    for (const fraction of [0.1, 0.5, 0.9]) {
      const mid = along(r, r.len * fraction)
      for (const q of localItems(mid, 'roads')) {
        if (q === r || Math.abs(q.dx * r.dx + q.dy * r.dy) < 0.992) continue
        const t = project(mid, q)
        if (t <= 0 || t >= q.len) continue
        const side =
          (q.y + t * q.dy - mid.y) * r.dx - (q.x + t * q.dx - mid.x) * r.dy
        if (Math.abs(side) < 21) continue
        const inner = Math.max(0, (Math.abs(side) - 29) / 2)
        if (side > 0) right = Math.min(right, inner)
        else left = Math.min(left, inner)
      }
    }
    // Split any shortage between both lanes when another carriageway
    // borders each side, as on the FDR Drive service roads.
    const shift = Math.max(0, 23 - left - right) / 2
    offsets.set(r, { 1: right + shift, '-1': -left - shift })
  }
  return offsets.get(r)[d]
}
const distanceLeft = (c) => (c.d > 0 ? c.segment.len - c.s : c.s)

export function usableExit(r, d, road, out) {
  const dot = d * out * (r.dx * road.dx + r.dy * road.dy)
  const cross = d * out * (r.dx * road.dy - r.dy * road.dx)
  const tangent = (18 * cross) / Math.max(0.01, 1 + dot)
  return (
    dot >= -0.78 &&
    tangent + 8 <= Math.min(r.len * 0.48, road.len * 0.48, 60) &&
    !(
      road.len < 85 &&
      (road.start.links.length === 1 || road.end.links.length === 1)
    )
  )
}
// Decide before braking. Prefer continuing along the same street, but
// leave real chances for both turns. A dead end is the only U-turn.
function chooseExit(c, node, avoid) {
  const r = c.segment
  if (!node || node.links.length === 1) return r
  let fallback,
    best = -Infinity,
    total = 0
  const exits = []
  for (const road of node.links) {
    if (road === r) continue
    const d = road.start === node ? 1 : -1
    const dot = c.d * d * (r.dx * road.dx + r.dy * road.dy)
    if (dot > best) {
      best = dot
      fallback = road
    }
    // A very short spur or tight inside turn may have no room to
    // connect the offset lanes. Prefer a through route in that case.
    if (!usableExit(r, c.d, road, d)) continue
    const weight =
      1 + Math.max(0, dot) ** 3 * 1.3 + Number(road.name === r.name)
    if (road !== avoid) {
      total += weight
      exits.push({ road, total })
    }
  }
  if (!total) return avoid || fallback
  const roll = c.choose() * total
  return exits.find((exit) => roll < exit.total).road
}

// A shallow fork can have two exits inside the normal straight-ahead
// tolerance. Signal relative to the continuation of the street, even
// when both branches bend to the same side of the incoming tangent.
function turnSignal(r, node, next, ax, ay, bx, by, dot) {
  if (!node || node.links.length < 3 || next === r) return 0
  if (dot < 0.9) return Math.sign(ax * by - ay * bx)
  let best = dot,
    main = next
  for (const arm of node.links) {
    if (arm === r || arm === next) continue
    const d = arm.start === node ? 1 : -1
    const alignment = d * (ax * arm.dx + ay * arm.dy)
    if (alignment < 0.9 || !usableExit(r, r.end === node ? 1 : -1, arm, d))
      continue
    const same = arm.name === r.name,
      continuing = main.name === r.name
    if (same !== continuing ? same : alignment > best) {
      main = arm
      best = alignment
    }
  }
  if (main === next) return 0
  const side = (main.start === node ? 1 : -1) * (main.dx * by - main.dy * bx)
  // Ignore near-duplicate parallel map links.
  return Math.abs(side) > 0.07 ? Math.sign(side) : 0
}

// Follow the right-hand lane through the node. Cubic endpoints are on
// the two lane centerlines and their tangents match the road headings.
function planTurn(c, avoid, planned, preview = false) {
  const r = c.segment
  const node = c.d > 0 ? r.end : r.start
  const next = planned ?? c.servicePath?.get(r) ?? chooseExit(c, node, avoid)
  const d = next === r ? -c.d : node === next.start ? 1 : -1
  const ax = r.dx * c.d,
    ay = r.dy * c.d,
    bx = next.dx * d,
    by = next.dy * d
  const dot = ax * bx + ay * by
  const light = signalAt(r, c.d)
  const stop = light ? (c.d > 0 ? r.len - light.bar : light.bar) + 26 : 0
  // Leave enough straight lane between consecutive curves on short blocks.
  const inset =
    next === r ? 0 : Math.min(60, r.len * 0.48, stop ? stop - 8 : Infinity)
  const following = signalAt(next, d)
  const clear = following
    ? (d > 0 ? following.bar : next.len - following.bar) - 26
    : Infinity
  const outset = next === r ? 0 : Math.min(60, next.len * 0.48, clear)
  const entry = along(r, c.d > 0 ? r.len - inset : inset, lane(r, c.d))
  const exit = along(next, d > 0 ? outset : next.len - outset, lane(next, d))
  const chord = Math.hypot(exit.x - entry.x, exit.y - entry.y)
  const handle =
    next === r ? (chord * 2) / 3 : chord * (0.33 + 0.073 * (1 - dot))
  const curve = {
    entry,
    exit,
    a: { x: entry.x + ax * handle, y: entry.y + ay * handle },
    b: { x: exit.x - bx * handle, y: exit.y - by * handle },
  }
  // Sample arc length once. Advancing by distance keeps the speed
  // independent of the spacing between samples on an asymmetric bend.
  const lengths = [0],
    rates = [(3 * handle) / 16],
    samples = [entry]
  // Short, skewed approaches can squeeze even a modest turn into a few
  // metres. Limit angular speed separately along each part of the curve.
  let prev = entry
  let heading = Math.atan2(ax, -ay)
  const cruise = Math.min(
    c.pace,
    43 + 22 * Math.max(0, dot + 0.5) + 55 * Math.max(0, dot) ** 5,
  )
  const limits = []
  for (let i = 1; i <= 16; i++) {
    const q = point(curve, i / 16, rates)
    samples.push(q)
    const step = Math.hypot(q.x - prev.x, q.y - prev.y)
    lengths.push(lengths[i - 1] + step)
    const delta = Math.abs(
      Math.atan2(Math.sin(q.a - heading), Math.cos(q.a - heading)),
    )
    limits.push(delta > 1e-5 ? Math.min(cruise, (3.6 * step) / delta) : cruise)
    heading = q.a
    prev = q
  }
  // Work backwards from each apex to find a safe entry speed for each
  // interval. The next interval can be tighter even on a gentle approach.
  const entries = limits.slice()
  for (let i = entries.length - 2; i >= 0; i--) {
    entries[i] = Math.min(
      limits[i],
      Math.sqrt(
        entries[i + 1] ** 2 + 2 * turnBrake * (lengths[i + 1] - lengths[i]),
      ),
    )
  }
  const junction = crossing(node)
  const indicator = turnSignal(r, node, next, ax, ay, bx, by, dot)
  return {
    node,
    junction,
    // At most a six-degree bend. Keep both curves in full-width lanes
    // and reserve staggered junctions and narrow carriageways exclusively.
    through:
      !!light &&
      !indicator &&
      dot >= 0.995 &&
      Math.abs(lane(r, c.d)) >= 17.5 &&
      Math.abs(lane(next, d)) >= 17.5 &&
      !node.links.some(connector),
    next,
    d,
    inset,
    outset,
    exitRoom: Math.min(next.len - 60, clear) - outset,
    curve,
    lengths,
    rates,
    samples,
    light,
    departureSpeed: preview ? Infinity : departureLimit(next, d, outset),
    gate: stop || Math.min(r.len * 0.49, inset + 22),
    limits,
    entries,
    indicator,
    wait: 0,
    distance: 0,
    committed: !!junction && junction === c.clearing,
  }
}

// On a stub between turns there may be no straight braking distance.
// Look one junction ahead without consuming a driver's random turn choice.
// Cache the conservative exit speed for each direction of short streets.
const departureLimits = new WeakMap()
function departureLimit(segment, d, outset) {
  if (segment.len >= 200) return Infinity
  let pair = departureLimits.get(segment)
  if (!pair) {
    pair = {}
    departureLimits.set(segment, pair)
  }
  if (!pair[d]) {
    const node = d > 0 ? segment.end : segment.start
    let limit = Infinity
    for (const exit of node.links) {
      if (exit === segment && node.links.length > 1) continue
      const next = planTurn({ segment, d, pace: Infinity }, null, exit, true)
      limit = Math.min(
        limit,
        next.entries[0] ** 2 + 2 * turnBrake * (segment.len - next.inset),
      )
    }
    pair[d] = limit
  }
  return Math.sqrt(Math.max(0, pair[d] - 2 * turnBrake * outset))
}

// Retarget a responding unit only before it has entered the curve.
export function directTurn(c, next) {
  if (!next || c.turn?.committed || c.turn?.distance || c.turn?.next === next)
    return
  c.turn = planTurn(c, undefined, next)
}
// Rebuild the cubic and junction reservation using live map objects.
// Choosing a new exit here would consume a random draw and move mid-turn cars.
export function restoreTurn(c, clearing, next, distance, wait, committed) {
  if (clearing) c.clearing = crossing(c.d > 0 ? c.segment.start : c.segment.end)
  if (!next) return
  const node = c.d > 0 ? c.segment.end : c.segment.start
  if (next !== c.segment && !node?.links.includes(next))
    throw Error('Disconnected turn')
  const turn = planTurn(c, undefined, next)
  if (distance < 0 || distance > turn.lengths.at(-1))
    throw Error('Invalid turn position')
  c.turn = { ...turn, distance, wait, committed }
}

function point({ entry, a, b, exit }, t, rates) {
  const u = 1 - t
  const x = u * u * entry.x + 2 * u * t * a.x + t * t * b.x
  const y = u * u * entry.y + 2 * u * t * a.y + t * t * b.y
  const dx = u * u * a.x + 2 * u * t * b.x + t * t * exit.x - x
  const dy = u * u * a.y + 2 * u * t * b.y + t * t * exit.y - y
  // The cubic derivative is three times the final control-point gap.
  if (rates) rates.push((3 * Math.hypot(dx, dy)) / 16)
  return { x: x + t * dx, y: y + t * dy, a: Math.atan2(dx, -dy) }
}

// Include every interval touched during this step, even when a short
// connector has several samples closer together than a single frame.
function bendSpeed(turn, approach, travel) {
  const { limits, entries, lengths, distance } = turn
  if (approach > travel)
    return Math.sqrt(entries[0] ** 2 + 2 * turnBrake * (approach - travel))
  const end = distance + travel - Math.max(0, approach)
  let i = 0
  while (i + 1 < limits.length && lengths[i + 1] <= distance) i++
  let speed = limits[i]
  while (i + 1 < limits.length) {
    const gap = lengths[i + 1] - end
    if (gap > 0)
      return Math.min(
        speed,
        Math.sqrt(entries[i + 1] ** 2 + 2 * turnBrake * gap),
      )
    speed = Math.min(speed, limits[++i])
  }
  return speed
}

function advance(c, turn, travel) {
  const approach = distanceLeft(c) - turn.inset
  const straight = Math.min(travel, Math.max(0, approach))
  c.s += straight * c.d
  // On a very short connector the last frame of the previous turn
  // can already have crossed the next tangent point. Preserve that
  // progress once so the car doesn't snap back to the curve entry.
  if (!turn.distance && approach < 0) turn.distance = -approach
  turn.distance += travel - straight
  if (turn.distance > 0) {
    const { lengths, distance, next, d, outset } = turn
    if (distance < lengths[16]) {
      const i = lengths.findIndex((n) => n >= distance)
      // Invert the distance within this interval with a cubic Hermite
      // interpolant. Match velocity across sample boundaries without
      // changing lane positions, stop lines or saved distances. Clamp
      // slopes to keep progress monotone near a vanishing tangent.
      const span = lengths[i] - lengths[i - 1]
      const f = (distance - lengths[i - 1]) / span
      const start = Math.min(2, span / turn.rates[i - 1])
      const end = Math.min(2, span / turn.rates[i])
      const part = f + f * (1 - f) * ((1 - f) * (start - 1) - f * (end - 1))
      Object.assign(c, point(turn.curve, (i - 1 + part) / 16))
      return
    }
    const progress = outset + distance - lengths[16]
    c.clearing = turn.committed && connector(next) ? turn.junction : null
    c.segment = next
    c.d = d
    c.s = d > 0 ? progress : next.len - progress
    c.turn = null
  }
  Object.assign(c, along(c.segment, c.s, lane(c.segment, c.d)))
  if (c.d < 0) c.a += Math.PI
  if (c.merge || c.curb) curbPose(c)
}

// Do not claim a junction when the departure lane is backed up.
// Check along the outgoing lane, including the space for the car's tail.
function exitRoom(turn, obstacle) {
  const { exit } = turn.curve
  const dx = obstacle.x - exit.x,
    dy = obstacle.y - exit.y
  const { dx: u, dy: v } = turn.next
  const ahead = turn.d * (dx * u + dy * v)
  return ahead > -turn.outset && Math.abs(dx * v - dy * u) < 22
    ? ahead
    : Infinity
}

// A disabled vehicle can straddle the bend without occupying the exit.
// Sweep the sampled centreline against its full length before committing.
// Keep moving traffic under the normal priority and following rules.
function blocksCurve(turn, car) {
  if (
    car.onFoot ||
    car.speed > 12 ||
    Math.abs(car.x - turn.node.x) > 115 ||
    Math.abs(car.y - turn.node.y) > 115
  )
    return false
  const sin = Math.sin(car.a || 0),
    cos = Math.cos(car.a || 0)
  for (const sample of turn.samples) {
    const x = sample.x - car.x,
      y = sample.y - car.y
    const end = Math.max(0, Math.abs(x * sin - y * cos) - 14)
    const side = x * cos + y * sin
    if (end * end + side * side < 21 * 21) return true
  }
  return false
}

// Test the whole path so the relative speeds and update order don't
// matter. Three overlapping discs of radius 16 cover a 50 x 22 car,
// including clearance between samples. Include the straight approach
// back to the stop line and the first two car lengths after the bend.
function sweptLane({ turn, segment, d }) {
  const path = []
  for (const q of turn.samples) path.push(...body(q))
  const { entry, exit } = turn.curve
  for (let t = 10; t <= turn.gate - turn.inset + 20; t += 10)
    path.push({
      x: entry.x - t * d * segment.dx,
      y: entry.y - t * d * segment.dy,
    })
  for (let t = 10; t <= 120; t += 10)
    path.push({
      x: exit.x + t * turn.d * turn.next.dx,
      y: exit.y + t * turn.d * turn.next.dy,
    })
  return path
}

function body(q) {
  const dx = 15 * Math.sin(q.a),
    dy = -15 * Math.cos(q.a)
  return [{ x: q.x - dx, y: q.y - dy }, q, { x: q.x + dx, y: q.y + dy }]
}

function overlaps(path, q) {
  return path.some((p) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 < 32 ** 2)
}

// Two destinations from one queue share the approach but may diverge
// before the lead car completes its turn. Find the last conflicting
// position of its tail, including the straight part of its departure.
function splitClear(follower, leader) {
  const a = follower.turn,
    b = leader.turn
  a.split ??= new WeakMap()
  if (!a.split.has(b)) {
    const path = sweptLane(follower)
    let release = Infinity
    const { exit } = b.curve
    for (let t = 10; t <= 120; t += 10) {
      if (
        overlaps(path, {
          x: exit.x + t * b.d * b.next.dx,
          y: exit.y + t * b.d * b.next.dy,
        })
      ) {
        a.split.set(b, Infinity)
        return false
      }
    }
    for (let i = b.samples.length - 1; i >= 0; i--) {
      if (body(b.samples[i]).some((q) => overlaps(path, q))) break
      release = b.lengths[i]
    }
    a.split.set(b, release)
  }
  return b.distance > a.split.get(b)
}

function separated(c, other) {
  const left = sweptLane(c),
    right = sweptLane(other)
  return !right.some((q) => overlaps(left, q))
}

function parallelPass(c, other) {
  const a = c.turn,
    b = other.turn
  if (a.node !== b.node) return false
  // The straight, full-width case also fits scheduled buses.
  if (
    a.through &&
    b.through &&
    a.next === other.segment &&
    b.next === c.segment
  )
    return true
  if (
    !a.light ||
    a.light.offset !== b.light?.offset ||
    c.segment === other.segment ||
    a.next === b.next ||
    a.indicator < 0 ||
    b.indicator < 0 ||
    c.servicePath ||
    other.servicePath ||
    a.node.links.some(connector)
  )
    return false
  // Cache only the geometry. A reroute or a restored shift makes a new
  // turn object, while signal, queue and crosswalk checks still run live.
  const cached = a.clearance?.get(b)
  if (cached != null) return cached
  const clear = separated(c, other)
  a.clearance ??= new WeakMap()
  b.clearance ??= new WeakMap()
  a.clearance.set(b, clear)
  b.clearance.set(a, clear)
  return clear
}

// A left turn across a shared green gives way to approaching traffic,
// even if the turning car happens to update first on this frame.
function yieldsLeft(c, other) {
  const turn = c.turn
  if (
    !turn.light ||
    !other.segment ||
    other.segment === c.segment ||
    (other.d > 0 ? other.segment.end : other.segment.start) !== turn.node
  )
    return false
  const oncoming = (other.turn ??= planTurn(other))
  return (
    // At some forks the opposite block has no painted stop bar. A
    // through car approaching from that arm still has right of way.
    (oncoming.light
      ? oncoming.light.offset === turn.light.offset
      : oncoming.next === c.segment &&
        other.speed > 0 &&
        c.d *
          other.d *
          (c.segment.dx * other.segment.dx + c.segment.dy * other.segment.dy) <
          -0.9) &&
    oncoming.indicator !== -1 &&
    !oncoming.wait &&
    distanceLeft(other) - oncoming.gate <= Math.max(8, other.speed * 1.6)
  )
}

// Reserve a crossing for a moving emergency vehicle about two seconds before
// arrival. Left turns also yield to opposing sirens. Clear committed turns.
export function crossingSiren(c, unit, x, y) {
  if (
    !unit.beacon ||
    unit.speed < 25 ||
    unit.air > 12 ||
    !sameLevel(unit, c) ||
    (Math.abs(Math.sin(c.a - unit.a)) < 0.33 &&
      !(c.turn?.indicator === -1 && Math.cos(c.a - unit.a) < 0))
  )
    return false
  const dx = x - unit.x,
    dy = y - unit.y
  const u = Math.sin(unit.a),
    v = -Math.cos(unit.a)
  const ahead = dx * u + dy * v
  return (
    ahead > -42 &&
    ahead < Math.min(380, 60 + 1.9 * unit.speed) &&
    Math.abs(dx * v - dy * u) < 58
  )
}
// Project a stationary obstruction onto the incoming lane, the sampled
// turn and the exit lane. Carry its position in distance along that path,
// so an obstacle on a sidewalk beyond the tangent does not stop the queue.
function obstacleAhead(c, other, straight) {
  const { samples, lengths, curve, next, d, distance } = c.turn
  let nearest = 22 * 22,
    station = Infinity
  function consider(q, dx, dy, from, min, max) {
    const x = other.x - q.x,
      y = other.y - q.y
    const t = Math.max(min, Math.min(max, x * dx + y * dy))
    const error = (x - t * dx) ** 2 + (y - t * dy) ** 2
    if (error < nearest) {
      nearest = error
      station = from + t
    }
  }
  consider(curve.entry, c.d * c.segment.dx, c.d * c.segment.dy, 0, -Infinity, 0)
  if (straight < 165) {
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i],
        len = lengths[i] - lengths[i - 1]
      if (len > 0)
        consider(
          a,
          (b.x - a.x) / len,
          (b.y - a.y) / len,
          lengths[i - 1],
          0,
          len,
        )
    }
    consider(
      curve.exit,
      next.dx * d,
      next.dy * d,
      lengths.at(-1),
      0,
      next.len - c.turn.outset,
    )
  }
  return straight + station - distance
}

const acceleration = 63,
  brake = 145,
  comfortBrake = 125,
  turnBrake = 110
const relevant = []
export function driveSegment(
  c,
  dt,
  p,
  time,
  cars,
  parked = [],
  responders = [],
  stopping = false,
  crosswalks,
  yieldSpeed = Infinity,
  peer = null,
  runners,
  table = null,
) {
  if (
    c.parked &&
    c.curb &&
    !leaveCurb(c, dt, p, cars, parked, responders, peer, runners)
  )
    return
  const turn = (c.turn ??= planTurn(c))
  const remaining = distanceLeft(c)
  // A scheduled vehicle uses the same queue and braking envelope as
  // ordinary traffic. A station is measured along the current lane.
  let room = c.stopAt == null ? Infinity : Math.max(0, (c.stopAt - c.s) * c.d)
  if (c.curb || c.merge)
    room = Math.min(room, curbRoom(c, p, cars, parked, responders, peer))
  if (
    !c.merge &&
    !c.curb &&
    !c.bypass &&
    !c.servicePath &&
    !c.yielding &&
    !c.clearing &&
    !c.deck &&
    !c.beacon &&
    !turn.committed &&
    !turn.distance &&
    !stopping &&
    remaining > 320 &&
    c.segment.len >= 560 &&
    lane(c.segment, c.d) === 18 * c.d &&
    lane(c.segment, -c.d) === -18 * c.d
  )
    room = Math.min(room, planBypass(c, dt, p, cars, parked, responders, peer))
  else if (c.queued) delete c.queued
  const gate = remaining - turn.gate
  const approaching = !turn.committed && turn.junction && gate < 100
  let occupied = false,
    free = Infinity,
    leaders = 0
  function follow(other, spacing) {
    if (Math.abs(other.x - c.x) > 160 || Math.abs(other.y - c.y) > 160) return
    if (c.bypass) {
      room = Math.min(room, passRoom(c, other))
      return
    }
    // A passing ambulance can occupy the old lane while a civilian
    // holds the shoulder. Keep following traffic in the actual lane.
    if (
      c.yielding &&
      !other.onFoot &&
      c.yielding.t >= 0.5 &&
      c.yielding.t <= 1.05
    ) {
      const r = c.segment,
        dx = other.x - c.x,
        dy = other.y - c.y
      const side = c.d * (r.dy * dx - r.dx * dy)
      if (
        side >= 23 &&
        Math.abs(dx * r.dx + dy * r.dy) < 90 &&
        Math.abs(Math.cos(other.a - r.a)) > 0.97
      )
        return
    }
    const ahead = obstacleAhead(c, other, remaining - turn.inset)
    if (ahead > 0 && ahead < 140)
      room = Math.min(room, Math.max(0, ahead - spacing))
  }
  if (!p.servicePath && !(p.air > 12) && sameLevel(p, c)) {
    follow(p, p.onFoot ? 40 : 55)
    if (approaching)
      free = blocksCurve(turn, p) ? 0 : Math.min(free, exitRoom(turn, p))
  }
  // Reserve space beyond a turn even when the obstruction is an
  // abandoned vehicle. Brake in lane, then reroute at the stop line.
  for (const car of parked) {
    if (
      Math.abs(car.x - c.x) > 400 ||
      Math.abs(car.y - c.y) > 400 ||
      !sameLevel(car, c)
    )
      continue
    follow(car, 55)
    // An angled parked vehicle can reach into a turning lane even when
    // its centre misses the lane. Test both ends on the same curved path.
    if (
      !c.bypass &&
      !car.onFoot &&
      Number.isFinite(car.a) &&
      Math.abs(car.x - c.x) < 180 &&
      Math.abs(car.y - c.y) < 180
    ) {
      const dx = 14 * Math.sin(car.a),
        dy = -14 * Math.cos(car.a)
      for (const sign of [-1, 1]) {
        const end = { x: car.x + sign * dx, y: car.y + sign * dy }
        follow(end, 41)
        if (approaching && free > 0)
          free = Math.min(free, exitRoom(turn, end) + 14)
      }
    }
    if (approaching && free > 0)
      free = blocksCurve(turn, car) ? 0 : Math.min(free, exitRoom(turn, car))
  }
  const others = table
    ? table.relevant(c.x, c.y, approaching ? turn : null, relevant)
    : cars
  for (const other of others) {
    // Away from a junction only neighbors and passing cars matter.
    const far =
      Math.abs(other.x - c.x) > 148 || Math.abs(other.y - c.y) > 148
    if (far && !approaching && !other.bypass) continue
    if (other === c || other.parked || !!other.deck !== !!c.deck) continue
    if (other.bypass) room = Math.min(room, opposingRoom(c, other))
    if (approaching) {
      if (
        other.clearing === turn.junction ||
        (turn.indicator === -1 && yieldsLeft(c, other))
      )
        occupied = true
      if (
        other.turn?.committed &&
        other.turn.junction === turn.junction &&
        !parallelPass(c, other)
      ) {
        // On green a queue can follow the same curve as a moving leader.
        // Keep staggered junctions and conflicting movements exclusive.
        if (
          turn.light &&
          other.segment === c.segment &&
          other.d === c.d &&
          other.speed > 15 &&
          !other.servicePath &&
          !c.servicePath &&
          !turn.node.links.some(connector)
        ) {
          if (other.turn.next === turn.next) leaders++
          else if (!splitClear(c, other)) occupied = true
        } else occupied = true
      }
      if (other.segment === turn.next && other.d === turn.d)
        free = Math.min(free, exitRoom(turn, other))
    }
    if (far) continue
    // A tangent misses queues around a sharp bend. Measure along the
    // planned lane, including any arc already traveled by either car.
    const lead = other.turn?.distance || 0
    let gap
    if (other.segment === c.segment && other.d === c.d)
      gap = (other.s - c.s) * c.d + lead - turn.distance
    else if (other.segment === turn.next && other.d === turn.d) {
      const exitProgress = other.d > 0 ? other.s : other.segment.len - other.s
      gap =
        remaining -
        turn.inset +
        turn.lengths.at(-1) -
        turn.distance +
        exitProgress -
        turn.outset +
        lead
    } else continue
    if (gap > 0) room = Math.min(room, Math.max(0, gap - 55))
  }
  // Reserve the crossing until the curve is complete. A light change
  // cannot strand a car already inside the junction.
  let signalLimit = Infinity
  if (approaching) {
    const { x, y } = turn.node
    if (
      crossingSiren(c, p, x, y) ||
      responders.some((unit) => crossingSiren(c, unit, x, y))
    )
      occupied = true
    // Reserve an additional car length plus stopping gap for every
    // leader still on the curve, including at a short downstream red.
    const blocked = free < 62 + 55 * leaders
    if (leaders && turn.exitRoom < 55 * leaders) occupied = true
    const phase = turn.light && phaseAt(turn.light, time)
    // On amber, keep going if a comfortable stop is already impossible.
    // Aim below the threshold so normal braking keeps the decision stable.
    const stopOnAmber =
      phase === 'amber' &&
      Math.max(0, gate) + c.speed * dt >= c.speed ** 2 / (2 * 120)
    if (stopOnAmber) signalLimit = Math.sqrt(2 * 95 * Math.max(0, gate))
    if (crossingBusy(crosswalks, turn, time)) occupied = true
    if (blocked || occupied || phase === 'red' || stopOnAmber) {
      room = Math.min(room, Math.max(0, gate))
      // If the exit stays blocked, choose another legal arm before entering.
      // A left turn can lose an entire green to oncoming traffic at
      // staggered crossings. Replan at the line without taking priority.
      const yielding =
        occupied &&
        turn.indicator === -1 &&
        phase === 'green' &&
        turn.node.links.length > 4
      turn.wait = (blocked || yielding) && gate < 2 ? turn.wait + dt : 0
      if (!c.servicePath && turn.wait > (yielding ? 4.8 : 2.5))
        c.turn = planTurn(c, turn.next)
    } else if (gate <= c.speed * dt + 0.1 && room > 0) turn.committed = true
  }
  c.indicator = remaining < 210 ? turn.indicator : 0
  const travel = (c.speed + dt * acceleration) * dt
  const corner = bendSpeed(turn, remaining - turn.inset, travel)
  const pace = c.curb ? 55 : c.beacon ? 145 : c.pace
  const target = Math.min(
    signalLimit,
    stopping ? 0 : c.bypass ? Math.min(68, pace) : pace,
    yieldSpeed,
    // Reserve the distance traveled during this integration step.
    room < 1e-6
      ? 0
      : Math.sqrt(2 * comfortBrake * room + ((comfortBrake * dt) / 2) ** 2) -
          (comfortBrake * dt) / 2,
    corner,
    turn.departureSpeed < pace
      ? Math.sqrt(
          turn.departureSpeed ** 2 +
            2 *
              turnBrake *
              Math.max(
                0,
                remaining -
                  turn.inset +
                  turn.lengths.at(-1) -
                  turn.distance -
                  travel,
              ),
        )
      : Infinity,
  )
  c.braking = target < c.speed - 1 || target < 4
  c.speed = Math.min(
    c.speed + dt * acceleration,
    Math.max(target, c.speed - brake * dt),
    room / dt,
    // A car spawned or restored right before a tight turn can already
    // be inside its normal braking distance.
    remaining <= turn.inset + travel ? corner : Infinity,
  )
  if (c.bypass) {
    advance(c, turn, passTravel(c, c.speed * dt))
    passPose(c)
  } else if (c.yielding) {
    advance(c, turn, steerAside(c, c.speed * dt))
    sidePose(c)
  } else if (c.curb || c.merge) advance(c, turn, curbTravel(c, c.speed * dt))
  else advance(c, turn, c.speed * dt)
}
