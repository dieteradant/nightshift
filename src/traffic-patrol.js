import { along, roads, nearest, span } from './island.js'
import { lane, stream } from './avenues.js'
import { indexStreets, approach } from './directions.js'
import { enterCar, sameLevel } from './access.js'
import { random } from './random.js'
import { atlas, specs } from './models.js'
import { earn } from './score.js'
import { W, H } from './broadway.js'

const distance = (p, c) => Math.hypot(p.x - c.x, p.y - c.y)
export const policeCar = (p) =>
  !p.onFoot && !p.boat && (p.style === 8 || p.style === atlas)
export const followTime = 2,
  stopTime = 1.25
function assignment(area, id, style, unit, lead, pace, limit, pay, turns) {
  const road = roads[id],
    d = lane(road, 1)
  return {
    area,
    style,
    unit,
    pace,
    turns,
    limit,
    pay,
    road,
    start: along(road, 95, d),
    target: along(road, 95 + lead, d),
    s: 95 + lead,
  }
}
export const patrols = [
  assignment('Seaport', 3617, 4, 8, 210, 90, 48, 420, 0),
  assignment('Lower East Side', 1853, 3, atlas, 270, 112, 65, 700, 1),
  assignment('Brooklyn', 1430, 5, 8, 230, 132, 85, 1000, 2),
  { area: 'Local patrol', limit: 45, pay: 500, turns: 0 },
]
export const localPatrol = patrols.length - 1
// A local call follows an existing driver. Prefer traffic ahead in our
// direction, with space to catch up. Skip lanes that loop through the park.
export function nearbyDriver(g) {
  if (!policeCar(g.p) || g.p.damage >= 100) return
  const p = g.p
  const here = nearest(p)
  const connected =
    here &&
    here !== span &&
    distance(p, along(here, here.len / 2)) < here.len / 2 + 90
      ? indexStreets([{ road: here }], 1800)
      : null
  let best = Infinity,
    car
  for (const c of g.traffic) {
    if (c.style === 8 || c.localBus || c.curb || c.merge) continue
    if (c.road || c.diagonal || c.deck || c.damage >= 100 || !sameLevel(p, c))
      continue
    if (
      c.segment &&
      (!connected ||
        (!connected.has(c.segment.start) && !connected.has(c.segment.end)))
    )
      continue
    const d = distance(c, p)
    if (d < 210 || d > 1050) continue
    const forward = (c.x - p.x) * Math.sin(p.a) - (c.y - p.y) * Math.cos(p.a)
    if (forward < 0 || Math.cos(c.a - p.a) < 0.1) continue
    const score =
      d +
      3 * (d - forward) +
      200 * (1 - Math.cos(c.a - p.a)) +
      (c.speed < 5 ? 130 : 0)
    if (score < best) {
      best = score
      car = c
    }
  }
  return car
}

export function startPatrol(g, id) {
  const job = patrols[id]
  if (!Number.isInteger(id) || !job) return false
  let car
  if (id === localPatrol) {
    car = nearbyDriver(g)
    if (!car) return false
  } else {
    const { start, target, road, s, style, unit, area, pace } = job
    const reuse = policeCar(g.p) && g.p.damage < 100
    const blocked = (c) =>
      sameLevel(start, c) &&
      (distance(c, start) < 58 || distance(c, target) < 58)
    if (
      g.parked.some((c) => (reuse || !c.unitLoan) && blocked(c)) ||
      (!g.p.onFoot && !reuse && blocked(g.p))
    ) {
      g.onEvent('button', 'Move the parked vehicle at the patrol start')
      return false
    }
    g.visitCity({ ...start, name: area, kind: reuse ? undefined : 'patrol' })
    if (distance(g.p, start) > 1 || g.p.onFoot === reuse) return false
    if (!reuse) {
      g.parked = g.parked.filter((c) => !c.unitLoan)
      enterCar(g, { ...start, style: unit, parked: true, unitLoan: true })
    }
    stream(g)
    g.traffic = g.traffic.filter((c) => !c.segment || !blocked(c))
    car = {
      ...target,
      style,
      s,
      segment: road,
      d: 1,
      speed: pace * 0.72,
      pace,
      choose: random(road.id * 37),
    }
    g.traffic.push(car)
  }
  g.playing = true
  g.vitals.track = null
  g.findBay = false
  g.p.beacon = !job.turns
  g.rescue = {
    kind: 'patrol',
    id,
    car,
    seconds: job.limit,
    stage: job.turns ? 'trail' : 'follow',
    seen: 0,
    hold: 0,
    clean: true,
  }
  g.onEvent(
    'checkpoint',
    job.turns
      ? 'Tail the ' + specs(car).name + ' · Siren off'
      : 'Follow the ' + specs(car).name + ' · Keep siren on',
  )
  return true
}
export function patrolPay(r) {
  return patrols[r.id].pay + (r.clean ? 150 : 0)
}
export function patrolGoal(r) {
  const { x, y, a, deck, segment } = r.car
  return {
    x,
    y,
    a,
    deck,
    segment,
    patrol: true,
    moving: true,
    name: specs(r.car).name,
  }
}
// Rebuild only when the driver turns onto another street. Keep the end of
// the displayed route attached to the live car between junctions.
const paths = new WeakMap()
export function patrolRoute(p, q) {
  const road = q.segment
  if (
    !road ||
    p.deck ||
    road === span ||
    distance(p, q) < 155 ||
    nearest(p) === road
  )
    return [p, q]
  if (!paths.has(road)) paths.set(road, indexStreets([{ road }], 3200))
  const path = approach(p, [], paths.get(road))
  return [p, ...(path?.slice(0, -1) || []), q]
}
// Count completed crossings, not the short connector at the centre of
// a staggered junction. Missed observations can be made up later.
export function observeTurn(g, c, turn) {
  const r = g.rescue
  if (
    !turn?.junction ||
    c.clearing ||
    r?.stage !== 'trail' ||
    r.car !== c ||
    g.p.beacon ||
    !sameLevel(g.p, c) ||
    distance(g.p, c) > 360 ||
    g.p.air
  )
    return
  const p = g.p
  if ((c.x - p.x) * Math.sin(p.a) - (c.y - p.y) * Math.cos(p.a) < 20) return
  r.seen++
  if (r.seen === patrols[r.id].turns) {
    r.stage = 'follow'
    g.onEvent('pickup', 'Car confirmed · Switch on siren')
  } else g.onEvent('checkpoint', 'One more crossing · Keep following')
}
export function patrolTask(r) {
  const name = specs(r.car).name
  if (r.stage === 'trail')
    return 'Tail ' + name + ' · ' + r.seen + '/' + patrols[r.id].turns
  const pct = (t) => Math.floor((100 * r.hold) / t) + '%'
  if (r.stage === 'stop')
    return r.hold
      ? 'Checking · ' + pct(stopTime)
      : r.car.speed > 5
        ? 'Brake behind ' + name
        : 'Stop behind ' + name
  if (r.stage === 'clear') return 'Follow through turn'
  return r.hold
    ? 'Following · ' + pct(followTime)
    : 'Follow ' + name + ' · 5–20 m'
}
export function behind(p, c) {
  const dx = c.x - p.x,
    dy = c.y - p.y,
    u = Math.sin(c.a),
    v = Math.cos(c.a)
  const gap = dx * u - dy * v
  return (
    gap > 42 &&
    gap <= 180 &&
    Math.abs(dx * v + dy * u) < 48 &&
    Math.cos(p.a - c.a) > 0.63 &&
    sameLevel(p, c) &&
    !p.air
  )
}
// Never ask the car to stop while it owns a crossing. Account for the
// braking distance so a driver approaching a curve can clear it first.
export function canBrake(c) {
  if (c.corner || c.deck || c.clearing || c.turn?.committed || c.turn?.distance)
    return false
  const braking = c.speed ** 2 / 260 + 6
  if (c.segment) {
    const s = c.d > 0 ? c.s : c.segment.len - c.s
    const left = c.segment.len - s
    return s > 85 && left > Math.max(c.turn?.inset || 0, 66) + braking
  }
  const size = c.vertical ? H : W,
    pos = (c.vertical ? c.y : c.x) * c.d
  const t = ((pos % size) + size) % size
  return t > 130 && size - t > 120 + braking
}
export function tickPatrol(g, dt, finish) {
  const r = g.rescue,
    c = r.car,
    p = g.p
  if (!policeCar(p) || p.damage >= 100 || g.heat)
    return finish(g, 'Patrol cancelled · Unit off duty')
  if (!g.traffic.includes(c) || c.damage >= 100 || distance(p, c) > 1750)
    return finish(g, 'Patrol ended · Driver lost')
  r.seconds -= dt
  if (r.seconds <= 0) return finish(g, 'Patrol expired')
  if (r.stage === 'trail') return
  const close = behind(p, c) && p.beacon
  if (r.stage === 'follow') {
    r.hold = close ? r.hold + dt : 0
    if (r.hold < followTime) return
    r.hold = 0
    r.stage = 'clear'
  }
  if (r.stage === 'clear') {
    if (canBrake(c)) {
      r.stage = 'stop'
      g.onEvent('pickup', 'Driver slowing · Stop behind them')
    }
    return
  }
  r.hold =
    close && distance(p, c) < 132 && p.speed < 9 && c.speed < 4
      ? r.hold + dt
      : 0
  if (r.hold < stopTime) return
  const pay = patrolPay(r)
  g.patrolStops++
  earn(g, pay, 'Patrol')
  finish(g, null)
  g.onEvent('clear', 'Traffic stop · +$' + pay + ' · J for next call')
}

// Preserve the actual traffic actor, including its chosen exit, instead of
// spawning a second driver on load. Street cars follow all fixed lanes in saves.
export function savePatrol(g) {
  const r = g.rescue
  const car = r.car.segment
    ? g.traffic.filter((c) => c.segment).indexOf(r.car)
    : r.car.spawnId
  return { ...r, car, street: !!r.car.segment }
}
export function restorePatrol(g, r, check) {
  const job = patrols[r.id],
    car = r.street
      ? g.traffic.filter((c) => c.segment)[r.car]
      : g.traffic.find((c) => c.spawnId === r.car)
  check(
    job &&
      Number.isInteger(r.id) &&
      policeCar(g.p) &&
      g.p.damage < 100 &&
      !g.heat &&
      !g.encounters.active &&
      !g.fight &&
      !g.ferry &&
      typeof r.street === 'boolean' &&
      Number.isInteger(r.car) &&
      car &&
      !car.road &&
      !car.diagonal &&
      !(car.damage >= 100) &&
      (r.id === localPatrol ||
        (r.street && car.style === job.style && car.pace === job.pace)) &&
      distance(g.p, car) <= 1750 &&
      Number.isFinite(r.seconds) &&
      r.seconds > 0 &&
      r.seconds <= job.limit &&
      ['trail', 'follow', 'clear', 'stop'].includes(r.stage) &&
      Number.isInteger(r.seen) &&
      r.seen >= 0 &&
      (r.stage === 'trail'
        ? r.seen < job.turns && r.hold === 0
        : r.seen === job.turns) &&
      typeof r.clean === 'boolean' &&
      Number.isFinite(r.hold) &&
      r.hold >= 0 &&
      r.hold < (r.stage === 'follow' ? followTime : stopTime) &&
      (r.stage !== 'clear' || r.hold === 0) &&
      !r.loaded,
  )
  g.rescue = {
    kind: 'patrol',
    id: r.id,
    stage: r.stage,
    seen: r.seen,
    hold: r.hold,
    seconds: r.seconds,
    clean: r.clean,
    car,
  }
}
