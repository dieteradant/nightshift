import { along, roads, core, project, span, onSpan } from './island.js'
import { lane, stream, directTurn, usableExit } from './avenues.js'
import { clearance, enterCar, leaveCar, sameLevel } from './access.js'
import { resetHeight } from './terrain.js'
import { isCab, taxiWarning } from './taxi.js'

export const pickupAreas = [
  { name: 'SoHo', x: 5250, y: 25780 },
  { name: 'Financial District', x: 7275, y: 37085 },
  { name: 'Lower East Side', x: 9160, y: 29600 },
  { name: 'DUMBO', x: 14325, y: 34700 },
]
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const available = (c) =>
  c.segment &&
  isCab(c) &&
  c.crew == null &&
  !c.deck &&
  !c.servicePath &&
  !c.curb &&
  !c.merge &&
  !c.bypass &&
  !c.queued &&
  !c.yielding &&
  !c.clearing &&
  !c.turn?.committed &&
  !c.turn?.distance &&
  !c.damage
const street = (r) =>
  r &&
  r !== span &&
  r.name &&
  !/Bridge|Tunnel|Highway|Ramp|Expressway|Expy|FDR|Roosevelt Dr|Pkwy/i.test(
    r.name,
  )
const sign = (road, node) => (road.start === node ? 1 : -1)
const end = (road, d) => (d > 0 ? road.end : road.start)
const link = (r, d) => d * (r.id + 1)
const road = (id) => roads[Math.abs(id) - 1]
function stop(id, s = road(id).len / 2) {
  const r = road(id),
    d = Math.sign(id)
  const q = along(r, s, lane(r, d))
  return {
    ...q,
    a: q.a + (d < 0 ? Math.PI : 0),
    s,
    road: r,
    name: r.name,
    shuttle: true,
  }
}
function curb(id, s) {
  const r = road(id),
    d = Math.sign(id),
    q = along(r, s, d * (r.w + 9))
  return { ...q, a: q.a + (d < 0 ? Math.PI : 0) }
}
function safe(id, s) {
  const r = road(id)
  return (
    street(r) &&
    r.w <= 73 &&
    s >= 147 &&
    r.len - s >= 147 &&
    Math.abs(lane(r, Math.sign(id))) >= 16 &&
    r.sections.some(([a, b]) => s > a + 28 && s < b - 28) &&
    !onSpan(along(r, s))
  )
}
function clear(g, q, car) {
  return ![g.parked, g.traffic, g.responders].some((list) =>
    list.some((o) => o !== car && sameLevel(o, q) && distance(o, q) < 60),
  )
}
export function rideWarning(g) {
  if (
    g.taxi ||
    g.shuttle ||
    g.fight ||
    g.encounters.active ||
    g.getaway ||
    g.match ||
    g.p.blaze ||
    g.reclaim ||
    g.partner ||
    g.support ||
    g.tail
  )
    return 'Finish your current activity first.'
  return taxiWarning(g)
}
// At a stand, find a clear curb ahead of a real incoming yellow cab.
// On foot elsewhere, project the player onto their side of the road.
function pickup(g, c, local) {
  if (!available(c) || !street(c.segment)) return
  const r = c.segment,
    d = c.d,
    id = link(r, d)
  const s = local ? project(g.p, r) : c.s + d * 148
  const travel = (s - c.s) * d
  if (travel < 52 || travel > 420 || !safe(id, s)) return
  const q = stop(id, s)
  const spot = curb(id, s)
  if (local && (distance(spot, g.p) > 19 || distance(q, g.p) < 24)) return
  if (
    !clear(g, q, c) ||
    g.traffic.some(
      (o) =>
        o !== c &&
        o.segment === r &&
        o.d === d &&
        (o.s - c.s) * d > 0 &&
        (s - o.s) * d > 0,
    )
  )
    return
  return { c, s, id, q, spot }
}
// Follow only legal lane tangents from the cab's current heading. A trip
// never needs to reverse or repeat a segment. Bound the search to local
// fares, with a choice of distinct streets and first turns where possible.
function destinations(g, pick) {
  const { id, s, c } = pick
  const start = c.segment
  const queue = [{ ids: [id], length: c.d > 0 ? start.len - s : s }]
  const seen = new Set([id]),
    choices = []
  for (let i = 0; i < queue.length && i < 120; i++) {
    const { ids, length } = queue[i]
    if (ids.length >= 6 || length > 2400) continue
    const prev = ids.at(-1),
      r = road(prev),
      d = Math.sign(prev),
      node = end(r, d)
    for (const next of node.links) {
      const out = sign(next, node),
        key = link(next, out)
      if (
        seen.has(key) ||
        ids.includes(-key) ||
        !street(next) ||
        !usableExit(r, d, next, out)
      )
        continue
      seen.add(key)
      const path = [...ids, key],
        meters = length + next.len / 2
      queue.push({ ids: path, length: length + next.len })
      if (
        meters < 450 ||
        meters > 2700 ||
        next.name === start.name ||
        !safe(key, next.len / 2)
      )
        continue
      const goal = stop(key)
      if (core(goal) || distance(goal, pick.q) < 290 || !clear(g, goal, c))
        continue
      choices.push({
        ids: path,
        meters,
        goal,
        cost: g.cabTrips ? 5 + Math.round(meters / 100) : 0,
      })
    }
  }
  choices.sort((a, b) => a.meters - b.meters)
  const list = []
  for (const branch of [true, false]) {
    for (const o of choices) {
      if (
        list.some(
          (x) =>
            x.goal.name === o.goal.name || (branch && x.ids[1] === o.ids[1]),
        )
      )
        continue
      list.push(o)
      if (list.length === 3) return list
    }
  }
  return list
}
export function localPickup(g) {
  if (!g.p.onFoot || rideWarning(g)) return
  for (const c of g.traffic) {
    if (!c.segment || distance(g.p, c) > 450) continue
    const pick = pickup(g, c, true)
    if (!pick) continue
    const choices = destinations(g, pick)
    if (choices.length) return { ...pick, choices }
  }
}
export function visitPickup(g, index, constrain) {
  const area = pickupAreas[index]
  if (!area || rideWarning(g)) return false
  // Preview the neighborhood stream before moving the player, so a busy
  // stand never strands them or changes their previous return point.
  const view = {
    preview: true,
    p: { ...area, onFoot: true },
    arriving: true,
    clock: g.clock,
    nextStream: 0,
    traffic: [...g.traffic],
    parked: g.parked,
    patrols: g.patrols,
    turf: g.turf,
  }
  stream(view)
  const candidates = view.traffic
    .filter((c) => c.segment && distance(c, area) < 1600)
    .sort((a, b) => distance(a, area) - distance(b, area))
  let best
  for (const car of candidates) {
    const p = pickup({ ...view, responders: g.responders }, car, false)
    if (!p || distance(p.spot, area) > 1550) continue
    const q = { ...p.spot, onFoot: true }
    if (
      !constrain(q, 4, 4) ||
      distance(q, p.spot) > 1 ||
      g.parked.some((o) => clearance(q.x, q.y, o) < 7)
    )
      continue
    const choices = destinations({ ...view, responders: g.responders }, p)
    if (!best || choices.length > best.count)
      best = { ...p, count: choices.length }
    if (best.count === 3) break
  }
  if (!best?.count) return false
  g.visitCity({
    ...best.spot,
    kind: 'cab',
    name: area.name + ' · ' + best.q.name,
  })
  if (!g.p.onFoot || distance(g.p, best.spot) > 1) return false
  if (!g.traffic.includes(best.c)) g.traffic.push(best.c)
  stream(g)
  return true
}
function routeMap(ids) {
  const map = new Map()
  for (let n = 1; n < ids.length; n++) map.set(road(ids[n - 1]), road(ids[n]))
  return map
}
export function hail(g, index) {
  const pickup = localPickup(g),
    choice = pickup?.choices[index]
  if (!choice || choice.cost > g.money) return false
  const { c, s } = pickup
  g.waitingBus = null
  g.findBay = false
  g.vitals.track = null
  g.scout = null
  g.shuttle = {
    cab: true,
    ids: choice.ids,
    price: choice.cost,
    pickup: s,
    started: g.clock,
    loading: 0,
    incoming: c,
    car: null,
    hold: 0,
    requested: false,
  }
  c.stopAt = s
  c.servicePath = routeMap(choice.ids)
  directTurn(c, c.servicePath.get(c.segment))
  g.onEvent('checkpoint', 'Cab hailed · Wait by the curb')
  return true
}
export function cabGoal(b) {
  if (!b.car) return { ...stop(b.ids[0], b.pickup), direct: true }
  const id = b.early ? link(b.car.segment, b.car.d) : b.ids.at(-1)
  const goal = stop(id, b.early)
  const a = b.ids.indexOf(link(b.car.segment, b.car.d))
  goal.cabPath = (b.early ? [] : b.ids.slice(a, -1)).map((k) =>
    end(road(k), Math.sign(k)),
  )
  return goal
}
function release(c) {
  delete c.stopAt
  delete c.servicePath
}
function cancel(g, note) {
  const b = g.shuttle
  release(b.incoming)
  g.shuttle = null
  g.onEvent('button', note)
}
function alight(g, constrain) {
  const b = g.shuttle,
    c = b.car
  leaveCar(g, constrain, true, true)
  if (!g.p.onFoot) return false
  release(c)
  g.traffic.push(c)
  g.onEvent('door', 'Arrived · ' + c.segment.name)
  return true
}
export function cabAction(g, constrain) {
  const b = g.shuttle,
    c = b.car
  if (!c) return cancel(g, 'Cab cancelled')
  if (b.hold || !c.speed) return alight(g, constrain)
  b.requested = !b.requested
  if (!b.requested) delete b.early
  g.onEvent(
    'button',
    b.requested ? 'Getting out at the next clear curb' : 'Continuing ride',
  )
}
export function tickRide(g, dt, constrain) {
  const b = g.shuttle
  if (!b.car) {
    const c = b.incoming,
      q = stop(b.ids[0], b.pickup)
    if (
      !g.p.onFoot ||
      g.heat ||
      !g.traffic.includes(c) ||
      g.clock - b.started > 20 ||
      distance(g.p, curb(b.ids[0], b.pickup)) > 25 ||
      g.money < b.price
    )
      return cancel(g, 'Cab cancelled · No charge')
    if (distance(c, q) > 0.1 || c.speed >= 1) return
    b.loading += dt
    if (b.loading < 0.65) return
    c.speed = 0
    delete c.stopAt
    b.car = c
    delete b.incoming
    g.money -= b.price
    g.cabTrips = (g.cabTrips || 0) + 1
    enterCar(g, c)
    resetHeight(g.p)
    g.onEvent(
      'door',
      q.name + ' · ' + (b.price ? '−$' + b.price : 'First ride free'),
    )
    return
  }
  const c = b.car
  if (b.hold) {
    b.hold = Math.max(0.01, b.hold - dt)
    if (b.hold <= 0.01 && alight(g, constrain) === false) b.hold = 1
    return
  }
  if (
    b.requested &&
    !b.early &&
    !c.turn?.committed &&
    !c.turn?.distance &&
    !c.clearing
  ) {
    const id = link(c.segment, c.d),
      s = c.s + c.d * (40 + c.speed ** 2 / 200)
    if (
      safe(id, s) &&
      (id !== b.ids.at(-1) || (c.segment.len / 2 - s) * c.d > 0)
    ) {
      b.early = s
    }
  }
}

export function saveRide(g, streetCar) {
  const { incoming, car, ...data } = g.shuttle
  return {
    ...data,
    incoming: incoming
      ? g.traffic.filter((c) => c.segment).indexOf(incoming)
      : null,
    car: car ? streetCar(car) : null,
  }
}
export function restoreRide(b, g, check, restoreCar) {
  const { ids, pickup, started, price, hold, loading, requested, early } = b
  check(
    b.cab === true && Array.isArray(ids) && ids.length >= 2 && ids.length <= 6,
  )
  check(
    ids.every((k) => Number.isSafeInteger(k) && k !== 0 && street(road(k))) &&
      new Set(ids.map(Math.abs)).size === ids.length,
  )
  const first = ids[0],
    last = ids.at(-1),
    start = road(first)
  check(safe(first, pickup) && safe(last, road(last).len / 2))
  let length = first > 0 ? start.len - pickup : pickup
  for (let i = 1; i < ids.length; i++) {
    const prev = road(ids[i - 1]),
      d = Math.sign(ids[i - 1]),
      next = road(ids[i]),
      out = Math.sign(ids[i])
    check(end(prev, d) === end(next, -out) && usableExit(prev, d, next, out))
    length += next.len * (i === ids.length - 1 ? 0.5 : 1)
  }
  check(
    length >= 450 &&
      length <= 2700 &&
      [started, loading, hold, pickup].every(Number.isFinite) &&
      started >= 0 &&
      started <= g.clock &&
      hold >= 0 &&
      hold <= 1 &&
      loading >= 0 &&
      loading <= 0.7 &&
      typeof requested === 'boolean',
  )
  const riding = !!b.car
  check(
    riding
      ? !g.p.onFoot && b.incoming == null && g.cabTrips > 0
      : g.p.onFoot && Number.isInteger(b.incoming) && !requested && !hold,
  )
  check(
    price === (g.cabTrips > Number(riding) ? 5 + Math.round(length / 100) : 0),
  )
  const c = riding
    ? restoreCar(b.car)
    : g.traffic.filter((c) => c.segment)[b.incoming]
  check(
    c &&
      isCab(c) &&
      c.crew == null &&
      !c.localBus &&
      !c.servicePath &&
      !c.bypass &&
      !c.yielding,
  )
  const id = link(c.segment, c.d),
    path = routeMap(ids)
  check(
    ids.includes(id) &&
      (!c.turn || !path.has(c.segment) || c.turn.next === path.get(c.segment)),
  )
  if (riding) {
    check(
      c.style === g.p.style &&
        distance(c, g.p) < 0.1 &&
        Math.abs(g.p.speed - c.speed) < 0.1 &&
        Math.abs(g.p.a - c.a) < 0.001,
    )
    if (early != null)
      check(requested && Number.isFinite(early) && safe(id, early))
  } else {
    check(
      id === first &&
        early == null &&
        (pickup - c.s) * c.d >= -0.1 &&
        distance(curb(first, pickup), g.p) <= 25,
    )
    c.stopAt = pickup
  }
  c.servicePath = path
  const state = {
    cab: true,
    ids: [...ids],
    price,
    pickup,
    started,
    loading,
    hold,
    requested,
    early,
    car: riding ? c : null,
    incoming: riding ? null : c,
  }
  if (hold) check(!c.speed && distance(c, cabGoal(state)) < 0.1)
  return state
}
