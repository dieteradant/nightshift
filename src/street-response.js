import { releaseRide } from './joyride.js'
import { recoverWallet } from './pockets.js'
import { along } from './island.js'
import { random } from './random.js'
import { directTurn, lane, usableExit } from './avenues.js'
import { behind, canBrake } from './traffic-patrol.js'
import { witness } from './search.js'
import { earn } from './score.js'

export const holdSeconds = 12
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const progress = (c) => (c.d > 0 ? c.s : c.segment.len - c.s)
const key = (road, d) => 2 * road.id + (d > 0 ? 1 : 0)
const paths = new WeakMap()
// Work backwards from the getaway lane. Opposite directions on the
// same road have different legal turns. Reuse the tree until the next block.
function approaches(car) {
  const dest = key(car.segment, car.d)
  const cache = paths.get(car)
  if (cache?.dest === dest) return cache.best
  const best = new Map()
  const open = [{ road: car.segment, d: car.d, cost: 0 }]
  while (open.length) {
    open.sort((a, b) => b.cost - a.cost)
    const step = open.pop()
    const { road, d, cost } = step
    const k = key(road, d)
    if (best.has(k)) continue
    best.set(k, step)
    const start = d > 0 ? road.start : road.end
    if (cost > 2300) continue
    for (const prev of start.links) {
      if (prev === road) continue
      const dir = prev.end === start ? 1 : -1
      if (!best.has(key(prev, dir)) && usableExit(prev, dir, road, d))
        open.push({ road: prev, d: dir, cost: cost + prev.len, next: road })
    }
  }
  paths.set(car, { dest, best })
  return best
}
function route(unit, car) {
  if (!car.segment) {
    if (car.lane && unit.lane === car.lane)
      return {
        distance: (car.vertical ? car.y - unit.y : car.x - unit.x) * car.d,
      }
    return
  }
  if (!unit.segment) return
  const path = approaches(car).get(key(unit.segment, unit.d))
  if (!path) return
  const next = path.next ?? car.turn?.next
  if ((unit.turn?.committed || unit.turn?.distance) && unit.turn.next !== next)
    return
  return { distance: path.cost - progress(unit) + progress(car), next }
}
// On a map arrival, staff an uncovered approach before it is visible.
// Live street calls always use the vehicles that are already there.
export function coverApproach(g, car) {
  const segment = car.segment
  if (
    g.traffic.some((c) => {
      if (c.style !== 8 || gap(c, car) > 1500) return false
      const d = route(c, car)?.distance
      return d > 0 && d < 1650
    })
  )
    return
  const driver = g.traffic.find(
    (c) =>
      !c.curb &&
      !c.merge &&
      c.segment === segment &&
      c.d === car.d &&
      c.s < car.s - 175 &&
      c.crew == null,
  )
  if (driver) {
    driver.style = 8
    driver.pace = 58
    return
  }
  const s = 90
  const q = along(segment, s, lane(segment, 1))
  if (g.traffic.concat(g.parked).some((c) => gap(q, c) < 60)) return
  g.traffic.push({
    ...q,
    d: 1,
    s,
    segment,
    style: 8,
    speed: 45,
    pace: 74,
    choose: random(segment.id),
  })
}
export function canReport(g) {
  const r = g.encounters.active
  return (
    r?.stage === 'drive' && !r.aid && !g.heat && !r.response && !r.reportUntil
  )
}
function dispatch(g, r, seen) {
  let unit,
    next,
    range = 2200
  for (const c of seen ? [seen] : g.traffic) {
    if (c.style !== 8 || c.damage >= 100 || c.deck || gap(c, r.car) > range)
      continue
    const path = route(c, r.car)
    if (path && path.distance > 0 && path.distance < range) {
      range = path.distance
      unit = c
      next = path.next
    }
  }
  if (!unit) return false
  directTurn(unit, next)
  unit.beacon = true
  delete r.reportUntil
  r.response = { unit, phase: 'trail', time: 0, reported: !seen }
  g.onEvent(
    'incident',
    seen ? 'Patrol spotted the getaway' : 'Theft reported · Patrol en route',
  )
  return true
}
export function reportTheft(g) {
  if (!canReport(g)) return false
  const r = g.encounters.active
  if (!dispatch(g, r)) {
    r.reportUntil = Math.min(r.limit, r.elapsed + 12)
    g.onEvent('incident', 'Report sent · Looking for patrol')
  }
  return true
}
export function standDown(r) {
  delete r.reportUntil
  if (!r.response) return
  delete r.response.unit.beacon
  delete r.response
}
function linedUp(unit, car) {
  return (
    (car.segment
      ? unit.segment === car.segment && unit.d === car.d
      : unit.lane === car.lane) && behind(unit, car)
  )
}
export function assistTick(g, r, dt, end) {
  const car = r.car
  if (g.heat || car.damage >= 100) return standDown(r)
  const a = r.response
  if (!a) {
    // A turn or a move through the lights can make an unreachable
    // approach usable. Retry a queued radio call twice per second.
    if (r.reportUntil) {
      if (r.elapsed >= r.reportUntil) {
        delete r.reportUntil
        g.onEvent('button', 'No patrol in range')
      } else {
        const left = r.reportUntil - r.elapsed
        if (Math.floor(left * 2) !== Math.floor((left + dt) * 2)) dispatch(g, r)
        return
      }
    }
    const seen = witness(g, car)
    if (seen) dispatch(g, r, seen)
    return
  }
  const { unit, phase } = a
  if (!g.traffic.includes(unit) || unit.damage >= 100) return standDown(r)
  if (phase === 'held') {
    a.time += dt
    if (a.time >= holdSeconds) {
      if (r.ride) {
        releaseRide(g, car)
        end(g, 'Police recovered your car · Parked here')
        return true
      }
      if (r.pocket) {
        recoverWallet(g, r, end, true)
        return true
      }
      if (a.reported) earn(g, 100, 'Theft reported')
      end(
        g,
        a.reported
          ? 'Police recovered the ' + (r.theft ? 'car' : 'bag') + ' · +$100'
          : 'Police caught the thief',
      )
      return true
    }
    return
  }
  const aligned = linedUp(unit, car)
  if (phase === 'brake') {
    a.time += dt
    if (!aligned || a.time > 4) {
      a.phase = 'trail'
      a.time = 0
    } else if (car.speed < 1 && unit.speed < 2 && gap(unit, car) < 97) {
      a.phase = 'held'
      a.time = 0
      r.limit = Math.max(r.limit, r.elapsed + holdSeconds + 0.2)
      g.onEvent('incident', 'Patrol stopped the thief · 12s to recover')
    }
    return
  }
  // The driver can choose another exit if its lane is blocked. Do not
  // override that decision every frame while waiting at the same light.
  if (unit.segment && (!unit.turn || !car.turn)) {
    const path = route(unit, car)
    if (path?.distance > 0) directTurn(unit, path.next)
  }
  a.time = aligned ? a.time + dt : 0
  if (
    a.time > 0.65 &&
    canBrake(car) &&
    canBrake(unit) &&
    gap(unit, car) < 105
  ) {
    a.phase = 'brake'
    a.time = 0
  }
}
export function saveResponse(g, r) {
  if (!r.response) return
  const { unit, ...state } = r.response
  const street = !!unit.segment
  const index = g.traffic.filter((c) => !!c.segment === street).indexOf(unit)
  if (index >= 0) return { ...state, street, index }
}
export function loadResponse(g, r, check) {
  if (r.reportUntil != null)
    check(
      !r.response &&
        r.stage === 'drive' &&
        Number.isFinite(r.reportUntil) &&
        r.reportUntil > r.elapsed &&
        r.reportUntil <= Math.min(r.limit, r.elapsed + 12),
    )
  if (r.response == null) return
  const { index, street, time, reported, phase } = r.response
  check(
    r.stage === 'drive' &&
      Number.isInteger(index) &&
      typeof street === 'boolean' &&
      typeof reported === 'boolean' &&
      ['trail', 'brake', 'held'].includes(phase) &&
      Number.isFinite(time) &&
      time >= 0 &&
      time <= r.elapsed,
  )
  const unit = g.traffic.filter((c) => !!c.segment === street)[index]
  check(unit?.style === 8 && !!r.car.segment === street)
  if (phase === 'brake') check(time <= 4 && linedUp(unit, r.car))
  if (phase === 'held')
    check(
      time < holdSeconds &&
        gap(unit, r.car) < 97 &&
        linedUp(unit, r.car) &&
        unit.speed < 2 &&
        r.car.speed < 1 &&
        canBrake(unit) &&
        canBrake(r.car),
    )
  unit.beacon = true
  r.response = { unit, time, reported, phase }
}
