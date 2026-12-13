import { beginRide } from './joyride.js'
import { coverApproach } from './street-response.js'
import { roads, along, project } from './island.js'
import { lane, stream } from './avenues.js'
import { signalAt } from './signals.js'
import { random } from './random.js'
import { earn } from './score.js'
import { leaveCar, sameLevel, clearance } from './access.js'

const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const face = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
function site(id, style, pay) {
  const road = roads[id],
    s = signalAt(road, 1).bar - 116,
    edge = road.w + 9
  const side = lane(road, 1)
  return {
    name: road.name,
    style,
    road,
    s,
    pay,
    pace: 46,
    start: { ...along(road, s - 140, edge), kind: 'street', name: road.name },
    end: along(road, s, side),
    runner: along(road, s + 62, edge),
    owner: along(road, s - 92, edge),
    drop: { ...along(road, s - 110, side), direct: true, radius: 55 },
  }
}
export const carCalls = [
  site(3934, 4, 650),
  site(673, 6, 750),
  site(609, 5, 850),
  site(6228, 3, 950),
  site(843, 2, 1000),
]
export function startTheft(g, id, live, practice = false) {
  const q = carCalls[id]
  const blocked = (c) => sameLevel(c, q.end) && distance(c, q.end) < 60
  if (g.parked.some(blocked) || (!g.p.onFoot && blocked(g.p))) {
    if (!live) g.onEvent('button', 'Move the parked car first')
    return false
  }
  if (!live) {
    g.visitCity(q.start)
    if (!g.p.onFoot || distance(g.p, q.start) > 2) return false
    stream(g)
    // Reserve just the two spaces used by the scene on arrival.
    g.traffic = g.traffic.filter(
      (c) => !(c.segment && (blocked(c) || distance(c, q.drop) < 52)),
    )
  } else if (g.traffic.some(blocked)) return false
  const car = ownerCar(id, q.s, g.clock)
  if (!live) coverApproach(g, car)
  if (practice) {
    // Reserve a practice car from the arriving traffic, leaving the player's
    // previous vehicle parked at their point of departure.
    const donors = g.traffic.filter(
      (c) =>
        c.segment &&
        c.style < 8 &&
        c.crew == null &&
        !c.boostTarget &&
        !c.damage &&
        !c.localBus &&
        !c.deck &&
        !c.beacon &&
        !c.finish &&
        !c.curb &&
        !c.merge,
    )
    const donor = donors.find((c) => c.style === q.style) ?? donors[0]
    if (!donor) {
      g.onEvent('button', 'No practice car available here')
      return false
    }
    g.traffic.splice(g.traffic.indexOf(donor), 1)
    const parked = {
      ...along(q.road, q.s, lane(q.road, 1) + 6),
      style: donor.style,
      finish: 1 + id,
      fuel: 74,
      damage: 0,
      parked: true,
      speed: 0,
    }
    g.parked.push(parked)
    beginRide(g, parked, q.runner)
    return true
  }
  g.traffic.push(car)
  g.encounters.active = {
    theft: true,
    id,
    stage: 'run',
    car,
    started: live,
    limit: 48,
    elapsed: 0,
    hold: 0,
    owner: { ...q.owner, stride: 0, direct: true },
    runner: { ...q.runner, a: face(q.runner, q.end), stride: 0, direct: true },
  }
  g.playing = true
  g.onEvent('incident', 'Car theft · Stop the runner')
  return true
}
function ownerCar(id, s, time) {
  const q = carCalls[id]
  return {
    ...along(q.road, s, lane(q.road, 1)),
    style: q.style,
    segment: q.road,
    s,
    d: 1,
    speed: 0,
    braking: true,
    pace: 96,
    // Vary the first exit by location and arrival time. The lane planner
    // chooses among legal connections and stores its choice in the save.
    choose: random(3 * q.road.id + Math.floor(time * 90)),
  }
}
export function recoverCar(g, r) {
  r.car = null
  r.hold = 0
  r.stage = 'return'
  r.limit = r.elapsed + 50
  g.onEvent('incident', 'Car recovered · Stop in the mint ring')
}
export function theftPay(g) {
  const r = g.encounters.active
  const value = carCalls[r.id].pay
  return r.stage === 'return'
    ? Math.round(value * (1 - 0.006 * g.p.damage))
    : r.stage === 'drive'
      ? value
      : Math.ceil(value / 2)
}
export function handBack(g, r, dt, constrain, end) {
  if (g.p.onFoot || g.p.style !== carCalls[r.id].style || g.p.damage >= 100)
    return end(g, 'Recovery ended')
  const q = carCalls[r.id].drop
  const stopped =
    distance(g.p, q) <= q.radius && g.p.speed <= 15 && !g.p.deck && !g.p.air
  r.hold = stopped ? r.hold + dt : 0
  if (r.hold < 1) return
  const pay = theftPay(g)
  // The owner resumes driving if handed a car aligned with its lane.
  // Leave cars returned at the curb parked, without snapping across traffic.
  const road = carCalls[r.id].road
  const car = ownerCar(r.id, project(g.p, road), g.clock)
  car.damage = g.p.damage
  const rejoin = distance(car, g.p) < 3 && Math.cos(car.a - g.p.a) > 0.995
  leaveCar(g, constrain, rejoin)
  if (!g.p.onFoot) {
    r.hold = 0
    return g.onEvent('button', 'Make room to step out')
  }
  if (rejoin) g.traffic.push(car)
  g.encounters.recovered++
  earn(g, pay, 'Car returned')
  end(g)
  g.onEvent(
    'delivery',
    'Car returned · +$' + pay + ' · ' + g.encounters.recovered + ' recovered',
  )
}
export function stopTheft(g, r, end) {
  const money = theftPay(g)
  const e = g.encounters
  if (e.drivers.length >= 6) e.drivers.shift()
  e.drivers.push({ ...r.runner, age: 0, id: 8, side: 1, fleeing: true })
  e.prevented++
  earn(g, money, 'Theft stopped')
  end(g)
  g.onEvent(
    'delivery',
    'Theft stopped · +$' + money + ' · ' + e.prevented + ' stopped',
  )
}
export function moveOwner(g, r, dt, safe, constrain) {
  const target = carCalls[r.id].owner
  const o = r.owner
  const d = distance(o, target)
  if (d < 1) return
  const len = Math.min(dt * 49, d)
  // Step off the roadway first, then make for the pickup point.
  const a = target.a,
    across = (target.x - o.x) * Math.cos(a) + (target.y - o.y) * Math.sin(a)
  const angle =
    Math.abs(across) > 2
      ? a + (Math.sign(across) * Math.PI) / 2
      : face(o, target)
  const q = {
    x: o.x + Math.sin(angle) * len,
    y: o.y - Math.cos(angle) * len,
    a: angle,
  }
  if (safe(g, q, constrain) && (g.p.onFoot || clearance(q.x, q.y, g.p) > 6)) {
    Object.assign(o, q)
    o.stride += len
  }
}
export function checkTheft(g, r, car, check) {
  const q = carCalls[r.id]
  check(
    r.theft === true &&
      q &&
      typeof r.started === 'boolean' &&
      r.elapsed < r.limit &&
      r.hold < 2 &&
      !g.contract &&
      !g.room,
  )
  if (r.stage === 'return')
    check(!car && !g.p.onFoot && !g.p.boat && g.p.style === q.style)
  else {
    check(car?.segment && car.style === q.style)
    if (r.stage !== 'drive')
      check(
        car.segment === q.road && distance(car, q.end) < 2 && car.speed === 0,
      )
  }
}
