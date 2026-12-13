import { along, roads } from './island.js'
import { enterCar, leaveCar, sameLevel, clearance } from './access.js'
import { driveSegment } from './avenues.js'
import { resetHeight } from './terrain.js'
import { earn } from './score.js'
import { random } from './random.js'
import { cabGoal, cabAction, tickRide } from './cab-rides.js'
import { taxiWarning } from './taxi.js'

// Signed segment IDs follow the surveyed roads in travel order. Stops are
// mid-block, well outside both signal gates and the lane transition curves.
function loop(code, name, color, ids, skip) {
  const links = ids.map((id) => roads[Math.abs(id)])
  const path = new Map(links.map((r, i) => [r, links[(i + 1) % links.length]]))
  const stops = links.flatMap((road, i) => {
    if (i === skip) return []
    const d = Math.sign(ids[i]),
      s = road.len / 2
    const q = along(road, s, 18 * d)
    return [
      {
        ...q,
        a: q.a + (d < 0 ? Math.PI : 0),
        s,
        d,
        road,
        name: road.name,
        shuttle: true,
        riders: 2 + (road.id % 4),
      },
    ]
  })
  return { code, name, color, path, stops }
}
export const lines = [
  loop('N1', 'Wall Street', '#65e8ff', [4711, 6727, -205, -5154, -139], 4),
  loop('N2', 'SoHo', '#ffbc58', [-1101, -756, -412, 4518, 1310], 2),
  loop('N3', 'Lower East Side', '#c9a1ff', [343, 5053, -3766, -5751]),
]
export const stopRadius = 54,
  dwell = 2.8
export const nextStop = (b) =>
  b.cab ? cabGoal(b) : lines[b.line].stops[b.next]
export const previousStop = (b) => lines[b.line].stops[(b.next + 3) % 4]
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export function shuttleWarning(g) {
  if (g.p.blaze) return 'Leave the burning vehicle first'
  if (g.taxi || g.encounters.active || g.fight || g.getaway)
    return 'Finish your current job first'
  return taxiWarning(g)
}
function vehicle(route, q) {
  return {
    x: q.x,
    y: q.y,
    a: q.a,
    segment: q.road,
    s: q.s,
    d: q.d,
    style: 15,
    pace: 98,
    speed: 0,
    choose: random(1),
    servicePath: route.path,
  }
}
function service(line, next, car, hold) {
  return {
    line,
    next,
    car,
    hold,
    requested: false,
    served: 0,
    loading: 0,
    cash: 0,
  }
}
export function curb(q) {
  const offset = q.road.w - 7
  return {
    x: q.x + Math.cos(q.a) * offset,
    y: q.y + Math.sin(q.a) * offset,
    a: q.a,
  }
}
export function localBus(g, line) {
  return g.traffic.find((c) => c.localBus?.line === line)
}
// Put a bus upstream of a clear stop. Never replace a car in a queue or
// materialize a bus in view while the player is driving toward a route.
function dispatchLocal(g, line, visible) {
  const route = lines[line]
  for (const [next, q] of route.stops.entries()) {
    const c = vehicle(route, q)
    c.s -= c.d * 86
    Object.assign(c, along(q.road, c.s, 18 * c.d))
    c.a = q.a
    if (!visible && distance(c, g.p) < 800) continue
    if (
      [g.p, ...g.traffic, ...g.parked, ...g.responders, ...g.police].some(
        (o) =>
          !o.onFoot &&
          sameLevel(o, c) &&
          (distance(c, o) < 64 || distance(o, q) < 64),
      )
    )
      continue
    c.localBus = { line, next, hold: 0 }
    c.speed = 64
    return c
  }
}
export function streamBuses(g) {
  if (g.contract || g.match || g.shuttle || g.p.boat) return
  for (const [i, l] of lines.entries()) {
    if (!l.stops.some((q) => distance(q, g.p) < 1460) || localBus(g, i))
      continue
    const c = dispatchLocal(g, i, g.arriving)
    if (c) g.traffic.push(c)
  }
}
// Visit the curb at the next stop of the actual bus. Existing riders,
// delays at signals and the remaining dwell time stay intact.
export function visitStop(g, line) {
  const route = lines[line]
  if (!route || shuttleWarning(g)) return false
  const existing = localBus(g, line)
  const c = existing ?? dispatchLocal(g, line, true)
  if (!c) return false
  const b = c.localBus
  const q = b.hold > 1 ? previousStop(b) : nextStop(b)
  const spot = curb(q)
  if (
    [...g.parked, ...g.traffic, g.p].some(
      (o) =>
        !o.onFoot && sameLevel(o, spot) && clearance(spot.x, spot.y, o) < 7,
    )
  )
    return false
  g.visitCity({ ...spot, kind: 'bus', name: route.code + ' · ' + q.name })
  if (!g.p.onFoot || distance(g.p, spot) > 1) return false
  if (!existing) g.traffic.push(c)
  g.onEvent('checkpoint', route.code + ' · F to board at the curb')
  return true
}
export function atStop(g) {
  if (g.shuttle || !g.p.onFoot || g.room || g.match || shuttleWarning(g))
    return null
  for (const c of g.traffic) {
    const b = c.localBus
    if (!b || !sameLevel(g.p, c)) continue
    const route = lines[b.line]
    const index = route.stops.findIndex(
      (q) =>
        (g.p.x - q.x) * Math.cos(q.a) + (g.p.y - q.y) * Math.sin(q.a) >= 22 &&
        distance(curb(q), g.p) < 28,
    )
    if (index < 0) continue
    const open = b.hold > 0 && previousStop(b) === route.stops[index]
    return { c, route, index, open }
  }
  return null
}
function hopOn(g, c) {
  const { line, next, hold } = c.localBus
  delete c.localBus
  g.waitingBus = null
  g.findBay = false
  g.scout = null
  g.partner = null
  g.vitals.track = null
  enterCar(g, c)
  g.shuttle = { ...service(line, next, c, hold), local: true }
  g.onEvent('door', lines[line].code + ' · F to request a stop')
}
export function catchBus(g, stop) {
  const { c, index, open, route } = stop
  if (open) return hopOn(g, c)
  if (g.waitingBus) {
    g.waitingBus = null
    g.onEvent('button', 'Stopped waiting')
  } else {
    g.waitingBus = { line: c.localBus.line, index }
    g.onEvent('button', 'Waiting for ' + route.code + ' · Walk away to cancel')
  }
}
export function checkBoarding(g) {
  if (!g.waitingBus) return
  const stop = atStop(g)
  if (
    !stop ||
    stop.index !== g.waitingBus.index ||
    stop.c.localBus.line !== g.waitingBus.line
  )
    g.waitingBus = null
  else if (stop.open) hopOn(g, stop.c)
}
// Ambient buses use the same lane solver as cars. Hold the lane for
// boarding, then remove the stop target before continuing round the loop.
export function busHolding(c, dt) {
  const b = c.localBus
  if (b.hold > 0) {
    b.hold = Math.max(0, b.hold - dt)
    if (!b.hold) delete b.unloading
    c.braking = true
    return true
  }
  const q = nextStop(b)
  c.stopAt = c.segment === q.road ? q.s : null
  return false
}
export function checkStop(c) {
  const b = c.localBus
  if (c.speed < 1 && distance(c, nextStop(b)) < 0.1) {
    c.speed = 0
    c.braking = true
    c.stopAt = null
    b.next = (b.next + 1) % 4
    b.hold = dwell
  }
}
export function boardBus(g, line, ride) {
  const route = lines[line]
  if (!route || g.shuttle || shuttleWarning(g)) return false
  const clear = (q) =>
    ![...g.parked, ...g.traffic, ...g.responders, g.p].some(
      (c) => !c.deck && !c.onFoot && c.style !== 15 && distance(c, q) < 62,
    )
  const i = route.stops.findIndex(clear)
  if (i < 0) return false
  const q = route.stops[i]
  g.visitCity({ x: q.x, y: q.y, a: q.a, kind: 'bus', name: route.name })
  if (!g.p.onFoot || distance(g.p, q) > 1) return false
  // Recall the previous loaner without removing any personal vehicles.
  g.scout = null
  g.parked = g.parked.filter((c) => c.style !== 15 || c.blaze)
  enterCar(g, { x: q.x, y: q.y, a: q.a, style: 15 })
  g.waitingBus = null
  g.traffic = g.traffic.filter((c) => c.localBus?.line !== line)
  g.shuttle = service(
    line,
    (i + 1) % 4,
    ride ? vehicle(route, q) : null,
    ride ? dwell : 0,
  )
  g.onEvent(
    'checkpoint',
    route.code +
      ' · ' +
      (ride ? 'F to request a stop' : 'Stop in the ring to board riders'),
  )
  return true
}
export function takeWheel(g) {
  const b = g.shuttle
  if (!b?.car || b.cab) return
  b.car = null
  delete b.local
  b.hold = 0
  b.requested = false
  g.p.indicator = 0
  g.onEvent('door', 'On duty · Stop in the ring')
}
export function endDuty(g) {
  if (!g.shuttle || g.shuttle.cab) return
  g.shuttle = null
  g.p.indicator = 0
  g.onEvent('button', 'Off duty · Bus in free drive')
}
export function requestStop(g, constrain) {
  if (g.shuttle?.cab) return cabAction(g, constrain)
  const b = g.shuttle
  if (b.hold > 0) {
    // Use the curb door first. Keep the vehicle if neither side is clear.
    leaveCar(g, constrain, !!b.local)
    if (b.local && g.p.onFoot) {
      // Start a full door interval for the last passenger to step clear.
      const { car, line, next } = b
      car.localBus = { line, next, hold: dwell, unloading: true }
      g.traffic.push(car)
      g.onEvent('door', lines[line].code + ' · ' + previousStop(b).name)
    }
    return
  }
  b.requested = !b.requested
  g.onEvent(
    'button',
    b.requested ? 'Stop requested · ' + nextStop(b).name : 'Staying aboard',
  )
}
function arrive(g) {
  const b = g.shuttle
  const fare = previousStop(b).riders * 25
  const q = nextStop(b)
  b.next = (b.next + 1) % 4
  b.loading = 0
  if (b.car) {
    b.hold = dwell
    g.onEvent('door', q.name + ' · Doors open')
  } else {
    const done = ++b.served === 4
    const pay = fare + (done ? 250 : 0)
    b.cash += pay
    if (done) g.shuttle = null
    earn(g, pay, 'Night bus')
    g.onEvent(
      'delivery',
      done ? 'Loop complete · $' + b.cash + ' earned' : q.name + ' · +$' + pay,
    )
  }
}
// Run the bus as a participant in the local traffic simulation. The player
// object is only its camera/render pose and must not obstruct its own lane.
export function rideBus(g, dt, cars, stopped) {
  const b = g.shuttle,
    c = b.car,
    q = nextStop(b)
  cars.push(c)
  if (b.hold > 0) {
    if (!b.cab) b.hold = Math.max(0, b.hold - dt)
    return
  }
  c.stopAt = c.segment === q.road ? q.s : null
  driveSegment(
    c,
    dt,
    c,
    g.clock,
    cars,
    stopped,
    g.responders,
    false,
    g.crosswalks,
  )
  const { x, y, a, speed, braking, indicator } = c
  Object.assign(g.p, {
    x,
    y,
    a,
    speed,
    braking,
    indicator,
    vx: speed * Math.sin(a),
    vy: -speed * Math.cos(a),
  })
  resetHeight(g.p)
  if (distance(c, q) < 0.1 && speed < 1) {
    c.speed = g.p.speed = g.p.vx = g.p.vy = 0
    if (b.cab) b.hold = 0.8
    else arrive(g)
  }
}
export function tickBus(g, dt, constrain) {
  const b = g.shuttle,
    p = g.p
  if (!b) return
  if (b.cab) return tickRide(g, dt, constrain)
  if (b.car) {
    if (b.requested && b.hold > 0) {
      b.requested = false
      requestStop(g, constrain)
    }
    return
  }
  if (p.onFoot || p.style !== 15 || p.blaze || g.heat) {
    g.shuttle = null
    return
  }
  const q = nextStop(b)
  if (
    distance(p, q) < stopRadius &&
    p.speed < 10 &&
    !p.air &&
    !p.deck &&
    !g.exiting
  ) {
    b.loading += dt
    if (b.loading >= 1.5) arrive(g)
  } else b.loading = 0
}
export function restoreBus(data, g, check, restoreCar) {
  const { line, next, car, hold, served, loading, cash, requested } = data
  check(
    g.p.style === 15 &&
      !g.p.onFoot &&
      !g.p.boat &&
      !g.p.blaze &&
      !g.heat &&
      Number.isInteger(line) &&
      lines[line] &&
      Number.isInteger(next) &&
      next >= 0 &&
      next < 4 &&
      Number.isInteger(served) &&
      served >= 0 &&
      served < 4 &&
      Number.isSafeInteger(cash) &&
      cash >= 0 &&
      cash <= served * 125 &&
      Number.isFinite(hold) &&
      hold >= 0 &&
      hold <= dwell &&
      Number.isFinite(loading) &&
      loading >= 0 &&
      loading < 1.5 &&
      typeof requested === 'boolean',
  )
  const b = { line, next, hold, served, loading, cash, requested, car: null }
  if (car) {
    const c = restoreCar(car, 15)
    const out = lines[line].path.get(c.segment)
    check(
      out && c.d === ([out.start, out.end].includes(c.segment.end) ? 1 : -1),
    )
    c.servicePath = lines[line].path
    check(
      !served &&
        !loading &&
        c.servicePath.has(c.segment) &&
        (!c.turn || c.turn.next === c.servicePath.get(c.segment)) &&
        distance(c, g.p) < 0.01 &&
        c.speed === g.p.speed &&
        c.pace === 98,
    )
    b.car = c
    if (data.local === true) b.local = true
  } else check(!hold && !requested && !data.local)
  return b
}

// The last field of the street-car row holds the service state. Rebuild
// the route from the line number and verify the next stop against progress.
export function restoreLocalBus(c, s, check) {
  const { line, next, hold } = s
  check(
    Number.isInteger(line) &&
      lines[line] &&
      Number.isInteger(next) &&
      next >= 0 &&
      next < 4 &&
      Number.isFinite(hold) &&
      hold >= 0 &&
      hold <= dwell &&
      c.pace === 98 &&
      c.crew == null &&
      !c.yielding,
  )
  const route = lines[line],
    out = route.path.get(c.segment)
  check(
    out &&
      c.d === ([out.start, out.end].includes(c.segment.end) ? 1 : -1) &&
      (!c.turn || c.turn.next === out) &&
      c.s >= 0 &&
      c.s <= c.segment.len,
  )
  const stop = nextStop(s),
    prev = previousStop(s)
  check(
    c.segment === stop.road
      ? (stop.s - c.s) * c.d > 0
      : c.segment === prev.road
        ? (c.s - prev.s) * c.d >= -0.1
        : route.path.get(prev.road) === c.segment && out === stop.road,
  )
  if (hold)
    check(
      c.speed === 0 &&
        distance(c, prev) < 0.1 &&
        c.segment === prev.road &&
        !c.turn?.distance,
    )
  c.servicePath = route.path
  c.localBus = { line, next, hold }
  if (s.unloading) {
    check(hold > 0 && s.unloading === true)
    c.localBus.unloading = true
  }
}
