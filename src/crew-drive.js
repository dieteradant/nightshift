import { crewStyle, localDistrict, districts } from './turf.js'
import {
  arrival,
  aim,
  drivePursuer,
  crewStep,
  passObstacle,
} from './pursuit.js'
import { bridgeLevel } from './terrain.js'
import { sameLevel, clearance } from './access.js'
import { challengeDrivers } from './bouts.js'
import { crews } from './dispatch.js'
import { breakStreak } from './score.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
export const pinTime = 2.5,
  clearTime = 3,
  supportTime = 8,
  radioDelay = 90
const fleets = (g) => [g.tail?.cars, g.boostRun?.hunters, g.police]
const inPlay = (g, c) => fleets(g).some((group) => group?.includes(c))
const behindWheel = (g) =>
  !g.contract &&
  !g.room &&
  !g.p.onFoot &&
  !g.p.boat &&
  !g.shuttle &&
  !g.p.blaze &&
  g.vitals.health > 0 &&
  g.clock >= g.resetUntil

// Drivers join from the same road network and at the same elevation as
// the target. Leave the space at a junction clear if another car owns it.
function approachCar(g, team, target, constrain, others = []) {
  let car,
    best = Infinity
  const nearby = [
    ...g.traffic,
    ...g.parked,
    ...g.responders,
    ...g.police,
    ...(g.tail?.cars || []),
    ...(g.boostRun?.hunters || []),
    ...others,
  ]
  for (let i = 0; i < 8; i++) {
    const q = arrival(target, i)
    if (!q) continue
    const c = {
      ...q,
      a: heading(q, target),
      crew: team,
      style: crewStyle[team],
      speed: 0,
    }
    if (!constrain(c, 10, 22) || distance(c, q) > 12) continue
    bridgeLevel(c)
    const gap = distance(c, g.p)
    if (
      gap < 235 ||
      gap > 1650 ||
      !sameLevel(c, target) ||
      nearby.some((o) => sameLevel(o, c) && clearance(c.x, c.y, o) < 36)
    )
      continue
    // Prefer a driver coming toward a moving target.
    const score = distance(c, target) - Math.cos(target.a - c.a - Math.PI) * 90
    if (score < best) {
      best = score
      car = c
    }
  }
  return car
}
function startTail(g, id, team, constrain) {
  const cars = []
  for (let i = 0; i < g.grudges[team] - 1; i++) {
    const c = approachCar(g, team, g.p, constrain, cars)
    if (c) cars.push(c)
  }
  if (!cars.length) return
  g.tail = { team, id, cars, age: 0, pinned: 0, clear: 0 }
  g.onEvent(
    'incident',
    crews[team].name +
      ' · ' +
      (cars.length > 1 ? 'Two cars on your tail' : 'Lose the tail'),
  )
}
function standDown(g, c) {
  if (distance(c, g.p) < 950) {
    const backing =
      distance(c, g.p) < 110 && Math.cos(heading(c, g.p) - c.a) > 0.1
    g.departing.push({
      ...c,
      phase: 'depart',
      elapsed: 2,
      backing,
      braking: backing,
    })
  }
}
function endTail(g, notice) {
  for (const c of g.tail.cars) standDown(g, c)
  g.tail = null
  g.tailReady = g.clock + 80
  g.fightReady = g.clock + 45
  if (notice) g.onEvent('clear', notice)
}
function tickTail(g, dt, route, constrain) {
  const r = g.tail,
    p = g.p,
    id = localDistrict(p),
    team = g.turf.owners[id]
  if (!r) {
    if (
      !behindWheel(g) ||
      id < 0 ||
      g.grudges[team] < 2 ||
      g.heat ||
      g.exiting ||
      p.air ||
      p.bridge ||
      p.speed < 50 ||
      g.clock < Math.max(g.tailReady, g.fightReady) ||
      g.taxi ||
      g.rescue ||
      g.boostRun ||
      g.encounters.active ||
      g.findBay ||
      g.vitals.track ||
      g.getaway
    ) {
      g.tailWatch = null
      return
    }
    if (g.tailWatch?.id !== id) g.tailWatch = { id, age: 0 }
    g.tailWatch.age += dt
    if (g.tailWatch.age >= 1.5) {
      g.tailWatch = null
      startTail(g, id, team, constrain)
    }
    return
  }
  if (
    g.turf.owners[r.id] !== r.team ||
    g.grudges[r.team] < 2 ||
    g.taxi ||
    g.rescue ||
    g.boostRun ||
    g.shuttle ||
    g.room ||
    (g.heat && p.onFoot)
  )
    return endTail(g)
  if (p.onFoot) {
    // Exit into a street encounter only if an actual pursuing driver
    // can step out. Vehicles left behind remain available to the player.
    if (id === r.id && !p.bridge && challengeDrivers(g, r, constrain))
      return endTail(g)
    return endTail(g, 'Rivals lost')
  }
  if (!behindWheel(g)) return endTail(g)
  for (const car of r.cars.filter((c) => c.damage >= 100)) {
    g.parked.push({ ...car, parked: true, speed: 0, braking: false })
    r.cars.splice(r.cars.indexOf(car), 1)
  }
  if (!r.cars.length) return endTail(g, 'Rivals lost')
  r.age += dt
  let pinned = false,
    seen = false
  for (const c of r.cars) {
    const close = drivePursuer(g, c, dt, route, constrain, r.cars, 235)
    if (g.support?.mark === c) continue
    if (close) pinned = true
    if (sameLevel(c, p) && distance(c, p) < 420) seen = true
  }
  r.pinned = Math.max(0, r.pinned + dt * (pinned ? 1 : -2))
  if (r.pinned >= pinTime) {
    const loss = Math.min(g.money, 125 * r.cars.length)
    g.money -= loss
    breakStreak(g)
    return endTail(
      g,
      crews[r.team].name + ' caught you' + (loss ? ' · −$' + loss : ''),
    )
  }
  r.clear = seen || r.age < 2 ? 0 : r.clear + dt
  if (r.clear >= clearTime || r.age > 38) return endTail(g, 'Rivals lost')
}

function closestThreat(g) {
  let target,
    best = Infinity
  for (const fleet of fleets(g)) {
    if (!fleet) continue
    for (const c of fleet) {
      if (c.holding || c.officer || !sameLevel(c, g.p)) continue
      const d = distance(c, g.p)
      if (d < best) {
        target = c
        best = d
      }
    }
  }
  return target
}
// A crew will not send a driver against its own team.
export function backupTeam(g) {
  if (!behindWheel(g) || g.support || g.exiting) return -1
  const threat = closestThreat(g)
  if (!threat) return -1
  let team = -1
  for (let i = 0; i < 3; i++)
    if (
      i !== threat.crew &&
      g.trust[i] >= 4 &&
      !g.grudges[i] &&
      (team < 0 || g.trust[i] > g.trust[team])
    )
      team = i
  return team
}
export function callBackup(g, constrain) {
  const team = backupTeam(g)
  if (team < 0 || g.clock < g.backupReady) return false
  const target = closestThreat(g)
  const car = approachCar(g, team, target, constrain)
  if (!car) {
    g.onEvent('button', 'No clear road for backup')
    return false
  }
  g.support = { car, age: 0, left: 0, mark: null, exit: null }
  g.backupReady = g.clock + radioDelay
  g.onEvent('incident', crews[team].name + ' · Backup on the way')
  return true
}
function leaveSupport(g) {
  standDown(g, g.support.car)
  g.support = null
}
function tickSupport(g, dt, route, constrain) {
  const b = g.support,
    c = b.car
  if (!behindWheel(g) || g.trust[c.crew] < 4 || c.damage >= 100)
    return leaveSupport(g)
  b.age += dt
  let goal
  if (b.mark) {
    b.left -= dt
    if (!inPlay(g, b.mark) || b.left <= 0) return leaveSupport(g)
    goal = b.exit
  } else {
    const target = closestThreat(g)
    if (!target || target.crew === c.crew) return leaveSupport(g)
    if (b.age > 12) {
      g.backupReady = g.clock + 10
      g.onEvent('button', 'Backup missed · Retry in 10s')
      return leaveSupport(g)
    }
    goal = target
    if (sameLevel(c, target) && distance(c, target) < 105) {
      b.mark = target
      b.left = supportTime
      // Peel away along the road, choosing the exit farthest from the player.
      for (let i = 0; i < 6; i++) {
        const q = arrival(c, i)
        if (!q || !sameLevel(q, c)) continue
        if (!b.exit || distance(q, g.p) > distance(b.exit, g.p)) b.exit = q
      }
      if (!b.exit) return leaveSupport(g)
      goal = b.exit
      g.onEvent('clear', crews[c.crew].name + ' drew one away · Go!')
    }
  }
  const q = passObstacle(c, g.p, aim(c, c, goal, route))
  const speed = Math.min(
    b.mark ? 269 : 345,
    68 + 280 * Math.max(0, Math.cos(heading(c, q) - c.a)),
    distance(goal, c) * 3,
  )
  c.braking = speed < c.speed || speed < 4
  c.speed = Math.min(c.speed + dt * 240, speed)
  crewStep(g, c, q, dt, constrain)
}
export function tickCrews(g, dt, route, constrain) {
  for (let i = g.departing.length - 1; i >= 0; i--) {
    const c = g.departing[i]
    c.elapsed += dt
    if (c.elapsed >= 4) {
      g.departing.splice(i, 1)
      continue
    }
    const q = { x: c.x + Math.sin(c.a) * 60, y: c.y - Math.cos(c.a) * 60 }
    if (c.backing) c.speed = Math.max(-72, c.speed - dt * 130)
    else c.speed = Math.min(145, c.speed + dt * 90)
    crewStep(g, c, q, dt, constrain)
  }
  tickTail(g, dt, route, constrain)
  if (g.support) tickSupport(g, dt, route, constrain)
}
export function clearCrewCars(g) {
  g.tail = g.tailWatch = g.support = null
  g.departing = []
}

// The decoy references a live pursuer. Serialize its fleet and slot, never
// a second independent copy that could diverge from the chase after reload.
export function saveDrivers(g, vehicle) {
  const b =
    behindWheel(g) && (!g.support?.mark || inPlay(g, g.support.mark))
      ? g.support
      : null
  const group = b?.mark ? fleets(g).findIndex((f) => f?.includes(b.mark)) : -1
  return {
    tailReady: g.tailReady,
    backupReady: g.backupReady,
    watch: g.tailWatch,
    tail:
      g.tail && !g.room && !g.p.boat
        ? { ...g.tail, cars: g.tail.cars.map(vehicle) }
        : null,
    backup: b && {
      ...b,
      car: vehicle(b.car),
      mark: group < 0 ? null : [group, fleets(g)[group].indexOf(b.mark)],
    },
  }
}
export function loadDrivers(g, data, check, restore) {
  if (!data) return
  const range = (n, max) => Number.isFinite(n) && n >= 0 && n <= max
  const validTeam = (n) => [0, 1, 2].includes(n)
  const vehicle = (raw, team) => {
    const c = restore(raw)
    check(
      validTeam(team) &&
        c.crew === team &&
        c.style === crewStyle[team] &&
        range(c.speed, 350) &&
        !c.officer &&
        !c.parked &&
        !c.blaze,
    )
    return c
  }
  const { tail: r, backup: b, watch, tailReady, backupReady } = data
  check(
    range(tailReady, g.clock + 80.01) &&
      range(backupReady, g.clock + radioDelay + 0.01),
  )
  g.tailReady = tailReady
  g.backupReady = backupReady
  if (watch) {
    check(
      Number.isInteger(watch.id) &&
        districts[watch.id] &&
        range(watch.age, 1.5),
    )
    g.tailWatch = { ...watch }
  }
  if (!r && !b) return
  check(!g.contract && !g.p.boat && !g.room)
  if (r) {
    check(
      Number.isInteger(r.id) &&
        districts[r.id] &&
        validTeam(r.team) &&
        range(r.age, 38) &&
        range(r.pinned, pinTime) &&
        range(r.clear, clearTime) &&
        Array.isArray(r.cars) &&
        [1, 2].includes(r.cars.length),
    )
    const cars = r.cars.map((c) => vehicle(c, r.team))
    if (g.turf.owners[r.id] === r.team && g.grudges[r.team] >= 2)
      g.tail = { ...r, cars }
  }
  if (b) {
    const car = vehicle(b.car, b.car?.crew)
    check(range(b.age, 20.01) && range(b.left, supportTime))
    let mark = null
    if (b.mark) {
      check(Array.isArray(b.mark) && b.mark.length === 2)
      const [group, index] = b.mark
      check(
        [0, 1, 2].includes(group) &&
          Number.isInteger(index) &&
          index >= 0 &&
          b.left > 0 &&
          Number.isFinite(b.exit?.x) &&
          Number.isFinite(b.exit?.y),
      )
      if (group === 0 && !g.tail) return
      mark = fleets(g)[group]?.[index]
      check(mark && mark.crew !== car.crew)
    } else check(!b.left && !b.exit)
    if (g.trust[car.crew] >= 4) g.support = { ...b, car, mark }
  }
}
