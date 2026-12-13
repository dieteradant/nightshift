import { switchCar } from './search.js'
import { releaseBlock } from './roadblock.js'
import { clearance, enterCar, leaveCar, sameLevel, walk } from './access.js'
import { displace } from './encounters.js'
import { constrain, dist } from './game.js'
import { suspension } from './terrain.js'

// Gate indices on each existing district course. Both exchanges open onto
// a straight, with two pickups facing the next leg.
const exchanges = [
  [2, 3],
  [1, 2],
  [1, 3],
  [2, 3],
  [2, 3],
  [2, 3],
]
const brake = new Set(['brake'])
export function position(course, gate, side, along) {
  const o = course.path[gate],
    to = course.steps[gate]
  const a = Math.atan2(to.x - o.x, o.y - to.y)
  return {
    x: o.x + side * Math.cos(a) + along * Math.sin(a),
    y: o.y + side * Math.sin(a) - along * Math.cos(a),
    a,
  }
}

export function startStreet(m, index, getaway) {
  const [a, b] = m.drivers
  b.parked = a.parked
  m.exchanges = m.relay ? exchanges[index] : []
  for (const [leg, gate] of [0, ...m.exchanges].entries()) {
    for (const g of m.drivers) {
      const side = (g.index ? -1 : 1) * (getaway && !m.course.trust ? 44 : 27)
      // On the wide avenues leave through traffic a clear path between
      // the curb lane and the passing lane.
      const avenue =
        gate &&
        !m.course.trust &&
        m.course.path[gate].x === m.course.steps[gate].x
      const q = position(
        m.course,
        gate,
        avenue ? Math.sign(side) * 44 : side,
        gate ? 140 : 0,
      )
      a.parked.push({
        ...q,
        style: [3, 11, 13][leg],
        finish: g.index ? 2 : 3,
        speed: 0,
        fuel: 100,
        damage: 0,
        parked: true,
        stand: gate,
      })
      if (!gate) g.relocate(position(m.course, gate, side, -38), true)
    }
  }
  b.encounters.drivers = a.encounters.drivers
  for (const g of m.drivers) g.notice = ''
}

function note(g, text) {
  g.notice = text
  g.until = g.clock + 1.35
}

export function lastStand(g) {
  return g.match.exchanges.filter((gate) => gate <= g.score).at(-1) ?? 0
}
export function exchange(g) {
  return g.match.relay && g.match.exchanges.includes(g.score + 1)
}
export function streetGoal(g) {
  if (g.match.passenger) return
  if (g.match.roam) return { ...g.rival, direct: true, moving: true }
  if (!g.p.onFoot) return g.match.course.steps[g.score]
  const gate = lastStand(g)
  let best = Infinity,
    car
  for (const q of g.parked) {
    if (q.banked || !sameLevel(g.p, q)) continue
    const d = dist(q, g.p) + (q.stand === gate ? 0 : 180)
    if (d < best) {
      best = d
      car = q
    }
  }
  return car && { ...car, direct: true, moving: true }
}
export function resetStreet(g) {
  if (g.match.passenger) {
    note(g, 'Leave the shared car first')
    return false
  }
  const gate = lastStand(g)
  const side = g.index ? -27 : 27
  const offset = (gate ? 140 : 0) - (g.p.onFoot ? 38 : 0)
  // A previous delivery or the other player can occupy the reset spot.
  for (const shift of [0, 56, -56, 112, -112, 168, -168]) {
    for (const lane of [side, -side, 0]) {
      const q = position(g.match.course, gate, lane, offset + shift)
      const p = { ...q }
      if (!constrain(p) || dist(q, p) > 1 || dist(p, g.rival) < 49) continue
      if (
        [g.parked, g.traffic, g.patrols].some((list) =>
          list.some(
            (c) =>
              dist(c, p) < 52 && clearance(p.x, p.y, c) < (g.p.onFoot ? 7 : 26),
          ),
        )
      )
        continue
      const people = g.encounters.drivers
      g.relocate(q, g.p.onFoot)
      g.encounters.drivers = people
      g.swapping = false
      g.notice = ''
      return true
    }
  }
  note(g, 'Start blocked')
  return false
}

// Only the driver's car participates in simulation. The passenger follows
// its pose, so both panes keep their own player identity and camera.
export function rideAvailable(g) {
  const q = g.rival,
    p = g.p
  if (
    !g.match?.roam ||
    !p.onFoot ||
    q.onFoot ||
    q.air ||
    q.speed > 12 ||
    !sameLevel(p, q)
  )
    return false
  const gap = clearance(p.x, p.y, q)
  if (gap >= 30) return false
  const car = g.targetCar
  return !car || gap < clearance(p.x, p.y, car)
}
export function shareSeat(m) {
  if (!m.passenger) return
  const g = m.passenger
  Object.assign(g.p, g.rival, { driverColor: g.p.driverColor })
}
export function releaseSeat(m) {
  const rider = m.passenger
  if (!rider) return
  const owner = m.drivers[1 - rider.index]
  if (owner.p.speed >= 15 || owner.p.air) return
  // If the driver steps out, the passenger slides behind the wheel.
  const leaving = owner.exiting ? owner : rider.exiting ? rider : null
  if (!leaving) return
  leaveCar(leaving, constrain, true)
  if (!leaving.p.onFoot) {
    note(leaving, 'Door blocked')
    return
  }
  m.passenger = null
  if (leaving === owner) note(rider, 'You’re driving')
}
function flagTheft(g, car) {
  if (!g.match.patrols || car.parked) return
  const squad = g.police.includes(car)
    ? g
    : g.peer.police.includes(car)
      ? g.peer
      : null
  if (squad && car.holding) releaseBlock(squad)
  g.alertPolice()
}
// Both requests are resolved from the same world snapshot. A tie leaves
// the seat empty, and taking a car removes it from both street views.
export function actions(m) {
  const options = m.drivers.map((g) =>
    g.action && g.p.onFoot && !g.freeze ? g.targetCar : null,
  )
  const [a, b] = m.drivers
  const boarding = m.drivers.find((g) => g.action && rideAvailable(g))
  if (boarding) {
    const driver = m.drivers[1 - boarding.index]
    if (!driver.exiting && !driver.action && !driver.freeze) {
      m.passenger = boarding
      boarding.action = false
      boarding.notice = ''
      shareSeat(m)
      switchCar(boarding)
      m.sound('door')
    }
  }
  if (options[0] && options[0] === options[1]) {
    const car = options[0]
    const diff = dist(a.p, car) - dist(b.p, car)
    if (Math.abs(diff) < 1e-6) options.fill(null)
    else options[diff < 0 ? 1 : 0] = null
  }
  for (const g of m.drivers) {
    if (!g.action) continue
    g.action = false
    if (g.freeze || g.swapping) continue
    if (!g.p.onFoot) {
      g.exiting = !g.exiting
      continue
    }
    const car = options[g.index]
    if (!car) {
      note(g, 'Move closer to a car')
      continue
    }
    const from = { x: g.p.x, y: g.p.y }
    flagTheft(g, car)
    enterCar(g, car)
    switchCar(g)
    displace(g, car, constrain, true, from)
    g.notice = ''
    g.taken++
  }
}
export function scoreGate(g) {
  g.contract.step = ++g.score
  g.stop = g.score
  g.p.boost = 100
  g.match.sound('gate')
}
function inside(g) {
  const q = g.goal
  return q && sameLevel(g.p, q) && dist(g.p, q) <= q.radius
}
export function streetDrive(g, dt, keys) {
  const p = g.p
  if (g.match.passenger === g) return
  if (p.onFoot) {
    walk(g, dt, keys, constrain)
    return
  }
  const prev = { x: p.x, y: p.y, a: p.a, deck: p.deck }
  g.move(dt, g.exiting || g.match.passenger?.exiting ? brake : keys)
  if (g.swapping) {
    const fade = Math.exp(-3.4 * dt)
    p.speed *= fade
    p.vx *= fade
    p.vy *= fade
  }
  const other = g.rival
  if (
    other.onFoot &&
    p.air < 12 &&
    sameLevel(p, other) &&
    clearance(other.x, other.y, p) < 5 &&
    clearance(other.x, other.y, p) < clearance(other.x, other.y, prev)
  ) {
    Object.assign(p, prev, { vx: 0, vy: 0, speed: 0, braking: true })
  }
  if (suspension(p, dt)) g.shake = 3.8
  if (g.freeze || p.air) return
  if (g.match.relay && inside(g)) {
    if (exchange(g)) g.swapping = g.exiting = true
    else scoreGate(g)
  }
  if (!g.match.passenger && g.exiting && p.speed < 15) {
    const bank = g.swapping && inside(g)
    g.swapping = false
    // At an exchange use the door facing the next leg, unless blocked.
    const next = bank && g.match.course.steps[g.score + 1]
    const right =
      next &&
      (next.x - p.x) * Math.cos(p.a) + (next.y - p.y) * Math.sin(p.a) > 0
    leaveCar(g, constrain, false, right)
    if (p.onFoot && bank) {
      const car = g.parked.at(-1)
      car.banked = g.index + 1
      scoreGate(g)
    } else if (!p.onFoot) note(g, 'Door blocked')
  }
}
