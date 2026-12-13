import { earn } from './score.js'
import { goodwill, offend } from './reputation.js'
import { crewStyle } from './turf.js'
import { crews } from './dispatch.js'
import { along, nearest } from './island.js'
import { nearbyStops, curbStop } from './taxi.js'
import { arrival, drivePursuer } from './pursuit.js'
import { bridgeLevel } from './terrain.js'
import { clearance, leaveCar, sameLevel } from './access.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function waterStreet(x, y) {
  const road = nearest({ x, y })
  return { ...along(road, road.len / 2, road.w - 11), road, name: road.name }
}
const curb = (x, y, name) => ({ x, y, a: 0, name })
// Each buyer wants the next crew's car. These starts also work without
// a previous vehicle or any contract wins.
export const raids = [
  {
    name: 'Gold Rush',
    area: 'Eighth Avenue',
    pickup: curb(1244, -1050, 'Eighth Ave'),
    drop: curb(1266, -4650, 'Eighth Ave'),
    base: 700,
    seconds: 55,
  },
  {
    name: 'After Hours',
    area: 'Sixth Avenue',
    pickup: curb(3644, 4550, 'Sixth Ave'),
    drop: curb(3666, 1050, 'Sixth Ave'),
    base: 750,
    seconds: 55,
  },
  {
    name: 'High Tide',
    area: 'Water Street',
    pickup: waterStreet(7321, 38410),
    drop: waterStreet(8622, 34735),
    base: 1100,
    seconds: 85,
  },
]
export const ownerOf = (buyer) => (buyer + 1) % crews.length
export { crewStyle }
export function tagTraffic(car, seed) {
  if (
    (car.style === 3 || car.style === 5 || car.style === 6) &&
    seed % 4 === 0 &&
    !car.deck &&
    !car.road
  ) {
    car.crew = car.y < -3100 ? 0 : car.y > 8200 ? 2 : 1
  }
}
export function boostAllowed(game) {
  return (
    !game.contract &&
    !game.shuttle &&
    !game.taxi &&
    !game.getaway &&
    !game.rescue &&
    !game.boostRun &&
    !game.room &&
    !game.p.boat &&
    !game.heat &&
    !game.p.air &&
    !game.exiting &&
    game.clock >= game.resetUntil
  )
}
export function canBoost(game, car) {
  return (
    car?.crew != null &&
    (car.boostTarget || boostAllowed(game)) &&
    !(car.damage >= 100)
  )
}
export const payout = (base, trust, damage = 0) =>
  Math.round(base * (1 + 0.1 * trust) * (1 - 0.007 * damage))
export function boostPay(game) {
  const r = game.boostRun
  return Math.round(
    payout(r.base, game.trust[r.buyer], r.taken ? game.p.damage : 0) *
      (game.heat ? 0.75 : 1),
  )
}
export function destination(r) {
  return r.curb == null ? raids[r.buyer].drop : curbStop(r.curb)
}
export function boostGoal(game) {
  const r = game.boostRun
  return r.taken ? destination(r) : game.parked.find((c) => c.boostTarget)
}
export function startRaid(game, buyer) {
  const spec = raids[buyer]
  if (!spec || !boostAllowed(game)) return false
  const q = spec.pickup,
    crew = ownerOf(buyer)
  const start = {
    x: q.x + 22 * Math.cos(q.a),
    y: q.y + 22 * Math.sin(q.a),
    a: q.a,
    kind: 'boost',
    name: spec.name,
  }
  if (
    game.parked.some((c) => distance(q, c) < 50) ||
    (!game.p.onFoot && distance(q, game.p) < 50)
  ) {
    game.onEvent('button', 'Pickup blocked · Move the parked car')
    return false
  }
  game.visitCity(start)
  if (!game.p.onFoot || distance(start, game.p) > 1) return false
  // Clear only the occupied parking space, leaving cross traffic intact.
  game.traffic = game.traffic.filter((c) => {
    if (distance(c, q) > 70 || !sameLevel(q, c)) return true
    if (c.lane?.includes(c)) c.lane.splice(c.lane.indexOf(c), 1)
    return false
  })
  game.parked.push({
    x: q.x,
    y: q.y,
    a: q.a,
    style: crewStyle[crew],
    crew,
    parked: true,
    boostTarget: true,
    speed: 0,
  })
  game.boostRun = runState(buyer, spec.base, spec.seconds)
  game.onEvent('checkpoint', 'F  ·  Take the ' + crews[crew].name + ' car')
  return true
}
function runState(buyer, base, seconds) {
  return {
    buyer,
    base,
    seconds,
    taken: false,
    curb: null,
    hunters: [],
    escaped: false,
    clear: 0,
    pinned: 0,
    hold: 0,
  }
}
export function startBoost(game, car, constrain) {
  if (game.boostRun && !car.boostTarget) cancelBoost(game, 'Wrong vehicle')
  if (!canBoost(game, car)) return
  const p = game.p
  if (!car.boostTarget) {
    // Spontaneous thefts use a local buyer reachable on this street network.
    const buyer = (car.crew + 2) % 3
    const stop = nearbyStops(p, 2200)[0]
    if (!stop) return
    game.boostRun = runState(
      buyer,
      550,
      Math.max(65, Math.ceil(distance(p, stop) / 55)),
    )
    game.boostRun.curb = stop.key
  }
  game.playing = true
  game.vitals.track = null
  game.findBay = false
  const r = game.boostRun
  r.taken = true
  p.crew = car.crew
  const count = game.trust[car.crew] >= 4 ? 1 : 2
  for (let k = 0; k < 8 && r.hunters.length < count; k++) {
    const q = arrival(p, k)
    if (
      !q ||
      distance(p, q) < 250 ||
      r.hunters.some((c) => distance(c, q) < 110)
    )
      continue
    const c = {
      ...q,
      a: Math.atan2(p.x - q.x, q.y - p.y),
      speed: 0,
      style: crewStyle[car.crew],
      crew: car.crew,
    }
    if (!constrain(c, 10, 22) || distance(c, p) < 225) continue
    bridgeLevel(c)
    if (
      [...game.parked, ...game.traffic].some(
        (o) => sameLevel(o, c) && clearance(c.x, c.y, o) < 25,
      )
    )
      continue
    r.hunters.push(c)
  }
  game.onEvent('checkpoint', crews[car.crew].name + ' wants the car back!')
}
export function cancelBoost(game, reason = 'Boost run cancelled') {
  const r = game.boostRun
  if (!r) return
  game.boostRun = null
  if (!r.taken) game.parked = game.parked.filter((c) => !c.boostTarget)
  delete game.p.crew
  game.onEvent('checkpoint', reason)
}
export const captureTime = 2.5
export const escapeTime = 3
export const dropRadius = 82
export function boostTask(g) {
  const r = g.boostRun
  if (!r.taken) return 'Take the marked car · F'
  if (r.pinned > 0) return 'Move! Car being reclaimed'
  if (!r.escaped) return 'Lose ' + crews[ownerOf(r.buyer)].name

  if (distance(g.p, destination(r)) <= dropRadius)
    return r.hold ? 'Handing over…' : 'Stop inside the ring'
  return 'Deliver to ' + destination(r).name
}
export function tickBoost(game, dt, route, constrain) {
  const r = game.boostRun,
    p = game.p
  if (!r) return
  if (!game.vitals.health || game.clock < game.resetUntil)
    return cancelBoost(
      game,
      game.vitals.health ? 'Busted  ·  Boost run failed' : 'Boost run failed',
    )
  if (!r.taken) {
    if (!p.onFoot || game.room || distance(p, raids[r.buyer].pickup) > 450)
      cancelBoost(game, 'Pickup abandoned')
    return
  }
  if (p.onFoot || p.boat || p.crew !== ownerOf(r.buyer))
    return cancelBoost(game, 'Car abandoned')
  if (p.damage >= 100) return cancelBoost(game, 'Car disabled')
  r.seconds -= dt
  if (r.seconds <= 0) return cancelBoost(game, 'Buyer left · Out of time')
  if (!r.escaped) {
    let close = false,
      seen = false
    for (const c of r.hunters) {
      if (drivePursuer(game, c, dt, route, constrain, r.hunters, 230))
        close = true
      if (game.support?.mark !== c && distance(p, c) < 365 && sameLevel(p, c))
        seen = true
    }
    r.pinned = Math.max(0, r.pinned + dt * (close ? 1 : -2))
    if (r.pinned >= captureTime) {
      leaveCar(game, constrain, true)
      cancelBoost(
        game,
        p.onFoot ? 'Rivals reclaimed the car' : 'Buyer backed out',
      )
      return
    }
    r.clear = seen ? 0 : p.speed > 80 || r.clear > 0 ? r.clear + dt : 0
    if (r.clear >= escapeTime) {
      r.escaped = true
      r.hunters = []
      game.onEvent('clear', 'Rivals lost · Deliver the car')
    }
    return
  }
  const stopped =
    !p.deck &&
    !p.air &&
    !game.exiting &&
    p.speed <= 12 &&
    distance(p, destination(r)) <= dropRadius
  r.hold = stopped ? r.hold + dt : 0
  if (r.hold < 1) return
  const pay = boostPay(game)
  leaveCar(game, constrain, true)
  if (!p.onFoot) {
    r.hold = 0
    return
  }
  const buyer = r.buyer,
    owner = ownerOf(buyer)
  earn(game, pay, 'Car sold')
  game.sales[buyer]++
  goodwill(game, buyer, 1)
  offend(game, owner)
  game.boostRun = null
  delete p.crew
  game.onEvent(
    'delivery',
    'Sold  ·  +$' +
      pay +
      '  ·  ' +
      crews[buyer].name +
      ' ' +
      game.trust[buyer] +
      '/6',
  )
}
