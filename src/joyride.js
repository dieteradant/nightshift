import { along, core, nearest, project, streetWalkers } from './island.js'
import { lane } from './avenues.js'
import { signalAt } from './signals.js'
import { recyclable, specs } from './models.js'
import { sameLevel } from './access.js'
import { random } from './random.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const face = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)

// Leave enough straight road to merge before the first gate, even on red.
function departure(c) {
  if (
    !c?.parked ||
    !recyclable(c) ||
    c.cabId != null ||
    c.crew != null ||
    c.banked ||
    c.deck ||
    c.bridge ||
    c.under ||
    c.lowerLevel ||
    c.speed ||
    c.damage >= 100 ||
    core(c)
  )
    return
  const segment = nearest(c)
  if (!segment) return
  const cos = Math.cos(c.a - segment.a)
  if (Math.abs(cos) < 0.975) return
  const d = cos > 0 ? 1 : -1,
    s = project(c, segment)
  const signal = signalAt(segment, d)
  const ahead = d > 0 ? segment.len - s : s
  if (
    segment.len - ahead < 85 ||
    ahead < 155 ||
    (signal && (signal.bar - s) * d < 92)
  )
    return
  const offset = lane(segment, d)
  const q = along(segment, s, offset)
  const side = d * ((c.y - q.y) * segment.dx - (c.x - q.x) * segment.dy)
  if (
    d * offset < 14 ||
    side < -6 ||
    side > 15 ||
    d * offset + side > segment.w - 7
  )
    return
  return {
    segment,
    s,
    d,
    merge: { start: s, side, slope: Math.tan(c.a - segment.a) },
  }
}

export function beginRide(g, car, walker, pedestrian) {
  const e = g.encounters
  e.active = {
    ride: true,
    stage: 'run',
    car,
    started: pedestrian != null,
    pedestrian,
    runner: {
      x: walker.x,
      y: walker.y,
      a: face(walker, car),
      stride: 0,
      direct: true,
    },
    limit: 48,
    elapsed: 0,
    hold: 0,
  }
  e.rideReady = g.clock + 180
  delete car.leftAt
  g.playing = true
  g.onEvent('incident', 'Someone’s after your ' + specs(car).name)
}

export function lookForRide(g, safe, constrain) {
  const e = g.encounters,
    car = g.parked.at(-1)
  if (
    car?.leftAt == null ||
    g.clock < car.leftAt + 2 ||
    g.clock > car.leftAt + 22 ||
    g.clock < (e.rideReady ?? 0) ||
    g.clock < (e.nextRide ?? 0) ||
    g.match ||
    g.ferry ||
    g.tail ||
    g.waitingBus ||
    g.dispute ||
    g.clash ||
    g.findBay ||
    g.p.bridge ||
    g.p.under
  )
    return
  e.nextRide = g.clock + 0.5
  const away = distance(g.p, car)
  if (away < 65 || away > 245 || !departure(car)) return
  const door = {
    x: car.x + 18 * Math.cos(car.a),
    y: car.y + 18 * Math.sin(car.a),
  }
  let best = 145,
    pick
  streetWalkers(
    { x: car.x, y: car.y, w: 310, h: 310 },
    g.clock,
    (x, y, a, stride, id, scale, key) => {
      const walker = { x, y },
        gap = distance(walker, door)
      if (
        gap < 58 ||
        gap > best ||
        distance(g.p, walker) < 42 ||
        g.contacts.has(key) ||
        g.runners.has(key) ||
        (x - car.x) * Math.cos(car.a) + (y - car.y) * Math.sin(car.a) < 16 ||
        Math.abs(Math.cos(a - car.a)) < 0.92
      )
        return
      for (let i = 0; i <= 10; i++) {
        const q = {
          x: x + ((door.x - x) * i) / 10,
          y: y + ((door.y - y) * i) / 10,
        }
        if (!safe(g, q, constrain)) return
      }
      best = gap
      pick = { walker, key }
    },
  )
  if (pick) {
    beginRide(g, car, pick.walker, pick.key)
    return true
  }
}

export function driveAway(g, r) {
  const c = r.car,
    route = departure(c)
  if (!route) return false
  const { segment, s, d } = route
  // Keep the parked car as an obstacle until the lane is clear.
  const q = along(segment, s, lane(segment, d))
  for (const list of [g.traffic, g.parked, g.police, g.responders]) {
    for (const other of list) {
      if (other === c || !sameLevel(c, other) || distance(other, q) > 125)
        continue
      const dx = other.x - q.x,
        dy = other.y - q.y
      const ahead = d * (dx * segment.dx + dy * segment.dy)
      const side = d * (dy * segment.dx - dx * segment.dy)
      if (
        side > -23 &&
        side < 23 + Math.max(0, route.merge.side) &&
        ahead > -50 &&
        ahead < 54
      )
        return false
    }
  }
  g.parked.splice(g.parked.indexOf(c), 1)
  delete c.parked
  Object.assign(c, route, {
    pace: 96,
    braking: true,
    choose: random(3 * segment.id + Math.floor(g.clock * 90)),
  })
  g.traffic.push(c)
  return true
}

export function releaseRide(g, c) {
  const { x, y, a, damage, finish, fuel, style } = c
  g.traffic.splice(g.traffic.indexOf(c), 1)
  g.parked.push({
    x,
    y,
    a,
    damage,
    finish,
    fuel,
    style,
    parked: true,
    speed: 0,
  })
}

export function checkRide(g, r, car, check) {
  check(
    r.ride === true &&
      !r.pocket &&
      !r.theft &&
      !r.aid &&
      !g.contract &&
      !g.match &&
      typeof r.started === 'boolean' &&
      (r.pedestrian == null || Number.isSafeInteger(r.pedestrian)) &&
      ['run', 'door', 'drive'].includes(r.stage) &&
      r.hold <= 1.55 &&
      r.limit >= 48 &&
      r.limit <= 61 &&
      car &&
      recyclable(car) &&
      car.crew == null &&
      car.cabId == null,
  )
  if (r.stage === 'drive')
    check(r.started && car.segment && !car.parked && r.hold === 0)
  else check(g.p.onFoot && departure(car) && distance(car, r.runner) < 220)
}
