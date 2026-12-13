import { leaveDriverBehind } from './curb-driver.js'
import { lookForRide, driveAway, checkRide } from './joyride.js'
import {
  assistTick,
  standDown,
  saveResponse,
  loadResponse,
} from './street-response.js'
import {
  extractions,
  accident,
  stageAccident,
  tickExtraction,
  restoreExtraction,
} from './extraction.js'
import {
  carCalls,
  startTheft,
  recoverCar,
  stopTheft,
  moveOwner,
  handBack,
  checkTheft,
} from './car-calls.js'
import {
  beginPocket,
  approach,
  lookForPocket,
  recoverWallet,
  slipAway,
  validatePocket,
} from './pockets.js'
import { challengeDriver, comeBack } from './reclaim.js'
import { earn } from './score.js'
import { along, roads } from './island.js'
import { clearance, sameLevel } from './access.js'
import { stream } from './avenues.js'
import { specs } from './models.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const offset = (p, a, d) => ({
  x: p.x + d * Math.sin(a),
  y: p.y - d * Math.cos(a),
  a,
})
const actor = (q, a) => ({ x: q.x, y: q.y, a, stride: 0, direct: true })
// Keep each chase on a real stretch of sidewalk. A fleeing runner can
// change plans if there is an accessible car near the end of the block.
function block(name, start, end, pay, pace) {
  const a = heading(start, end)
  return {
    name,
    pay,
    pace,
    start: actor(start, a),
    owner: offset(start, a, 78),
    end: actor(end, a),
  }
}
function street(name, streetName, x, y, side, from, to, pay, pace) {
  const r = roads.find((q) => q.x === x && q.y === y && q.name === streetName)
  const curb = side * (r.w + 7)
  return block(name, along(r, from, curb), along(r, to, curb), pay, pace)
}
export const scenes = [
  block('Eighth Avenue', { x: 1303, y: 1980 }, { x: 1303, y: 1510 }, 350, 50),
  block('Times Square', { x: 2297, y: 2225 }, { x: 2297, y: 2690 }, 400, 54),
  street('Wall Street', 'Wall St', 6129, 36892, 1, 55, 518, 525, 59),
  street('Orchard Street', 'Orchard St', 10409, 28188, -1, 64, 657, 575, 61),
  street('Broadway · SoHo', 'Broadway', 6172, 27082, 1, 665, 136, 625, 64),
  street(
    'Water Street · DUMBO',
    'Water St',
    15089,
    33777,
    -1,
    64,
    708,
    700,
    68,
  ),
]
export const newEncounters = () => ({
  active: null,
  drivers: [],
  ready: 0,
  returned: 0,
  kept: 0,
  prevented: 0,
  recovered: 0,
})
function available(g) {
  return (
    !g.fight &&
    !g.contract &&
    !g.shuttle &&
    !g.taxi &&
    !g.rescue &&
    !g.boostRun &&
    !g.getaway &&
    !g.room &&
    !g.p.boat &&
    g.clock >= g.resetUntil &&
    g.vitals.health > 0
  )
}
function start(g, id, live) {
  const site = scenes[id]
  const { start, owner } = site
  const r = (g.encounters.active = {
    id,
    stage: 'run',
    elapsed: 0,
    limit: 48,
    started: live,
    hold: 0,
    owner: actor(owner, start.a + Math.PI),
    runner: actor(offset(owner, start.a, 15), start.a),
    car: null,
  })
  g.playing = true
  g.onEvent('incident', 'Bag stolen · Catch the runner')
  return r
}
export function visitExtraction(g, id) {
  return available(g) && !g.heat && stageAccident(g, id, false)
}
export function visitTheft(g, id) {
  return !!carCalls[id] && available(g) && !g.heat && startTheft(g, id, false)
}
export function visitRide(g, id) {
  return (
    !!carCalls[id] &&
    available(g) &&
    !g.heat &&
    !g.match &&
    !g.ferry &&
    !g.encounters.active?.ride &&
    startTheft(g, id, false, true)
  )
}
export function visitPocket(g, id) {
  const site = scenes[id]
  if (
    !site ||
    !available(g) ||
    g.heat ||
    g.match ||
    g.ferry ||
    g.encounters.active?.pocket
  )
    return false
  g.visitCity({ ...site.start, name: site.name, kind: 'street' })
  if (!g.p.onFoot || distance(g.p, site.start) > 2 || !g.returnPoint)
    return false
  stream(g)
  beginPocket(g, site.start, site.end, offset(site.start, site.start.a, 123))
  return true
}
export function visitScene(g, id) {
  const site = scenes[id]
  if (!site || !available(g) || g.heat) return false
  g.visitCity({ ...site.start, name: site.name, kind: 'street' })
  if (!g.p.onFoot || distance(g.p, site.start) > 2) return false
  stream(g)
  start(g, id, false)
  return true
}
export function endScene(g, text) {
  const e = g.encounters
  if (!e.active) return
  if (e.active.pocket) {
    if (e.active.amount && text == null)
      text = 'Thief escaped · Lost $' + e.active.amount
    e.pocketReady = g.clock + 180
    e.walks = 0
  }
  if (e.active.aid) {
    const c = accident(g)
    if (c) delete c.extraction
  }
  standDown(e.active)
  e.active = null
  e.ready = g.clock + 80
  if (text) g.onEvent('incident', text)
}
export function sceneGoal(g) {
  const r = g.encounters.active
  if (!r) return
  if (r.aid) return extractions[r.id][r.stage === 'carry' ? 'safe' : 'door']
  if (r.stage === 'return') return r.theft ? carCalls[r.id].drop : r.owner
  if (r.stage === 'drive') return { ...actor(r.car, r.car.a), deck: r.car.deck }
  return r.runner
}
export function keepBag(g) {
  const r = g.encounters.active
  if (!r || r.stage !== 'return' || !available(g)) return false
  if (r.theft) {
    if (g.p.onFoot) return false
    endScene(g)
    g.alertPolice('Car kept · Police alerted')
    return true
  }
  const money = scenes[r.id].pay + 300
  earn(g, money, 'Bag kept')
  g.encounters.kept++
  endScene(g)
  g.alertPolice('Bag kept · +$' + money + ' · Police alerted')
  return true
}
function carried(g) {
  const r = g.encounters.active
  if (r.pocket) return recoverWallet(g, r, endScene)
  standDown(r)
  r.car = null
  r.stage = 'return'
  r.hold = 0
  r.limit = r.elapsed + 50
  g.onEvent('incident', 'Bag recovered · Return it or keep it')
}
function safe(g, q, constrain, ignore) {
  const t = { ...q }
  if (!constrain(t, 4, 4) || distance(t, q) > 1 || !!t.deck !== !!q.deck)
    return false
  for (const list of [g.parked, g.traffic, g.police, g.responders]) {
    for (const car of list) {
      if (
        car !== ignore &&
        Math.abs(q.x - car.x) < 34 &&
        Math.abs(q.y - car.y) < 34 &&
        sameLevel(q, car) &&
        clearance(q.x, q.y, car) < 5
      )
        return false
    }
  }
  return true
}
// Prefer the clear side next to the door. The pedestrian steps away from
// the moving lane, then walks along the curb before blending into the crowd.
export function displace(g, car, constrain, fleeing = false, from = g.p) {
  if (car.parked || car.deck || car.bridge || car.road || car.style > 7) return
  const side =
    (from.x - car.x) * Math.cos(car.a) + (from.y - car.y) * Math.sin(car.a)
  const first = fleeing ? 1 : side > 0 ? 1 : -1
  for (const d of [first, -first]) {
    const a = car.a + (d * Math.PI) / 2
    const q = offset(car, a, 18)
    if (!safe(g, q, constrain, car)) continue
    const people = g.encounters.drivers
    if (people.length >= 6) people.shift()
    people.push({ ...actor(q, a), id: car.style + 4, age: 0, side: d, fleeing })
    return people.at(-1)
  }
}
export function carTaken(g, car, constrain, from) {
  leaveDriverBehind(g, car)
  const r = g.encounters.active
  if (r?.response?.unit === car) standDown(r)
  if (r?.ride && r.car === car) {
    if (r.stage === 'drive') displace(g, car, constrain, true, from)
    else deter(g, r)
    return endScene(g, 'Your ' + specs(car).name + ' is safe')
  }
  if (r?.ride && r.stage !== 'drive') {
    deter(g, r)
    return endScene(g, 'Thief fled')
  }
  if (r?.theft && r.car === car) {
    standDown(r)
    displace(g, car, constrain, true, from)
    if (r.stage !== 'drive') {
      endScene(g)
      g.alertPolice('Car stolen · Police alerted')
      return
    }
    recoverCar(g, r)
    return
  }
  const caught = r?.stage === 'drive' && r.car === car
  const driver = displace(g, car, constrain, caught, from)
  if (!r) challengeDriver(g, car, driver)
  if (caught) carried(g)
  else if (r?.car === car) {
    r.car = null
    r.stage = 'run'
    r.hold = 0
  }
}
export function moveDrivers(g, dt, constrain, peer) {
  const people = g.encounters.drivers
  for (let i = people.length - 1; i >= 0; i--) {
    const o = people[i]
    o.age += dt
    if (comeBack(g, o, dt, constrain, safe)) continue
    if (
      o.age >= 5 ||
      (distance(g.p, o) > 850 && (!peer || distance(peer, o) > 850))
    ) {
      people.splice(i, 1)
      continue
    }
    const run = o.age < 1.12 || o.fleeing
    const len = dt * (run ? 61 : 21)
    const q = offset(o, o.a, len)
    if (
      (g.p.onFoot || !sameLevel(g.p, o) || clearance(q.x, q.y, g.p) > 5) &&
      safe(g, q, constrain)
    ) {
      o.x = q.x
      o.y = q.y
      o.stride += len
    } else if (o.age > 0.25 && !o.turned) {
      o.a -= (o.side * Math.PI) / 2
      o.turned = true
    }
    if (o.age >= 1.12 && !o.turned) {
      o.a -= (o.side * Math.PI) / 2
      o.turned = true
    }
  }
}
function findRide(g, r) {
  const { start, end } = r.pocket ? r : scenes[r.id]
  let car,
    best = 150
  for (const c of g.traffic) {
    if (
      c.deck ||
      c.diagonal ||
      c.style === 8 ||
      c.localBus ||
      c.curb ||
      c.merge ||
      c.road ||
      c.crew != null ||
      c.turn?.committed ||
      c.damage >= 100 ||
      distance(c, end) > best
    )
      continue
    const forward =
      (c.x - r.runner.x) * Math.sin(start.a) -
      (c.y - r.runner.y) * Math.cos(start.a)
    const side = Math.abs(
      (c.x - r.runner.x) * Math.cos(start.a) +
        (c.y - r.runner.y) * Math.sin(start.a),
    )
    if (forward < 25 || side > 78 || Math.abs(Math.cos(start.a - c.a)) < 0.92)
      continue
    car = c
    best = distance(c, end)
  }
  return car
}
function closeTo(g, target, radius) {
  return g.p.onFoot && sameLevel(g.p, target) && distance(g.p, target) <= radius
}
function deter(g, r) {
  const people = g.encounters.drivers
  if (people.length >= 6) people.shift()
  people.push({
    ...r.runner,
    a: heading(r.car, r.runner),
    age: 0,
    id: 8,
    side: 1,
    fleeing: true,
  })
}
function chase(g, r, dt, constrain) {
  const site = r.pocket || r.ride ? r : r.theft ? carCalls[r.id] : scenes[r.id],
    o = r.runner
  const car = r.car
  if (r.stage === 'door') {
    r.hold += dt
    if (r.hold >= 1.55) {
      if (r.ride) {
        if (!driveAway(g, r)) {
          r.hold = 1.55
          return
        }
      } else if (r.theft) {
        const q = offset(car, car.a + Math.PI / 2, 19)
        if (safe(g, q, constrain, car)) r.owner = actor(q, car.a + Math.PI / 2)
      } else displace(g, car, constrain, false, o)
      r.stage = 'drive'
      r.hold = 0
      g.onEvent(
        'incident',
        (r.ride ? 'Thief took your ' : 'Thief took a ') +
          specs(car).name +
          ' · Intercept it',
      )
    }
    return
  }
  if (!car && distance(o, site.end) < 285) r.car = findRide(g, r)
  let goal = site.end
  if (car) {
    const side =
      (o.x - car.x) * Math.cos(car.a) + (o.y - car.y) * Math.sin(car.a)
    goal = offset(car, car.a + ((side >= 0 ? 1 : -1) * Math.PI) / 2, 18)
    if (distance(goal, o) < 5 && car.speed < 1) {
      r.stage = 'door'
      r.hold = 0
      o.a = heading(o, car)
      return
    }
  }
  if (car && distance(o, goal) < 1) return
  moveRunner(
    g,
    o,
    goal,
    Math.min((r.pocket || r.ride ? 59 : site.pace) * dt, distance(o, goal)),
    constrain,
  )
  if (!r.car && distance(o, site.end) < 7) endScene(g, 'The runner got away')
}
function moveRunner(g, o, goal, step, constrain) {
  const a = heading(o, goal)
  for (const turn of [0, 0.82, -0.82, 1.48, -1.48]) {
    const q = offset(o, a + turn, step)
    if (!safe(g, q, constrain) || (!g.p.onFoot && clearance(q.x, q.y, g.p) < 5))
      continue
    Object.assign(o, q)
    o.stride += step
    break
  }
}
export function tickScene(g, dt, keys, constrain) {
  const e = g.encounters
  if (e.drivers.length) moveDrivers(g, dt, constrain)
  const r = e.active
  if (!r) {
    if (
      g.clock < e.ready ||
      !available(g) ||
      !g.p.onFoot ||
      g.p.deck ||
      g.heat ||
      g.scout != null ||
      g.vitals.track ||
      g.stop
    )
      return
    if (lookForRide(g, safe, constrain) || g.p.speed < 10) return
    const id = scenes.findIndex((s) => distance(g.p, s.start) < 54)
    if (id >= 0) start(g, id, true)
    else {
      const theft = carCalls.findIndex((q) => distance(g.p, q.start) < 55)
      if (theft >= 0) startTheft(g, theft, true)
      else {
        const id = extractions.findIndex((q) => distance(g.p, q.start) < 46)
        if (id >= 0) stageAccident(g, id, true)
        else lookForPocket(g, safe, constrain)
      }
    }
    return
  }
  if (
    !available(g) ||
    g.vitals.track ||
    g.findBay ||
    g.p.deck ||
    (r.car &&
      !(r.ride && r.stage !== 'drive' ? g.parked : g.traffic).includes(r.car))
  )
    return endScene(g)
  if (
    r.ride &&
    r.stage !== 'drive' &&
    (r.elapsed > 7 ||
      !g.p.onFoot ||
      g.heat ||
      r.car.damage >= 100 ||
      (g.partner && !g.partner.riding && distance(g.partner, r.runner) < 42))
  ) {
    deter(g, r)
    return endScene(g, 'Thief fled · Car still parked')
  }
  if (r.aid) return tickExtraction(g, r, dt, keys, endScene)
  if (!r.started && !keys.size && g.p.onFoot) return
  if (r.pocket && r.stage === 'approach') {
    r.started = true
    r.elapsed += dt
    return approach(g, r, dt, keys, moveRunner, endScene, constrain)
  }
  if (r.theft) {
    if (r.stage === 'drive' || r.stage === 'return')
      moveOwner(g, r, dt, safe, constrain)
    if (r.stage === 'return') {
      r.elapsed += dt
      if (r.elapsed >= r.limit) {
        if (!g.p.onFoot && g.p.damage < 100) return keepBag(g)
        return endScene(g, 'The owner left')
      }
      return handBack(g, r, dt, constrain, endScene)
    }
    if (
      r.stage !== 'drive' &&
      !g.p.onFoot &&
      g.p.hornUntil > g.clock &&
      distance(g.p, r.runner) < 180
    )
      return stopTheft(g, r, endScene)
  }
  if (!g.p.onFoot && g.p.air < 12 && g.p.speed > 40) {
    // A close pass scatters the two pedestrians and ends the call.
    const bystanders = [
      ...(r.pocket || r.ride ? [] : [r.owner]),
      ...(r.stage === 'run' || r.stage === 'door' ? [r.runner] : []),
    ]
    if (bystanders.some((o) => clearance(o.x, o.y, g.p) < 10)) {
      for (const o of bystanders) {
        if (e.drivers.length >= 6) e.drivers.shift()
        const side =
          Math.sign(
            (o.x - g.p.x) * Math.cos(g.p.a) + (o.y - g.p.y) * Math.sin(g.p.a),
          ) || 1
        e.drivers.push({
          ...o,
          age: 0,
          id: o === r.owner ? 6 : 8,
          side,
          a: g.p.a + (side * Math.PI) / 2,
          fleeing: true,
        })
      }
      return endScene(g, 'The crowd scattered · Call ended')
    }
  }
  r.started = true
  r.elapsed += dt
  if (r.elapsed >= r.limit || distance(g.p, sceneGoal(g)) > 1450)
    return endScene(
      g,
      r.stage === 'return' ? 'The owner left' : 'Thief got away',
    )
  if (r.stage === 'return') {
    if (!closeTo(g, r.owner, 31) || !keys.has('brake')) return
    const pay = scenes[r.id].pay
    e.returned++
    earn(g, pay, 'Bag returned')
    endScene(g)
    g.onEvent(
      'pickup',
      'Bag returned · +$' + pay + ' · ' + e.returned + ' returned',
    )
    return
  }
  if (r.stage === 'drive') {
    if (assistTick(g, r, dt, endScene)) return
    if (r.theft || r.ride) return
    if (
      !g.p.onFoot ||
      !sameLevel(r.car, g.p) ||
      clearance(g.p.x, g.p.y, r.car) > 26 ||
      !keys.has('brake')
    )
      return
    carried(g)
    return
  }
  if (
    closeTo(g, r.runner, 30) &&
    keys.has('brake') &&
    (!r.pocket || r.elapsed - r.taken >= 0.65)
  ) {
    if (r.ride) {
      deter(g, r)
      return endScene(g, 'Theft stopped · Your car is safe')
    }
    if (r.theft) return stopTheft(g, r, endScene)
    if (r.pocket) slipAway(g, r)
    else {
      const o = r.runner
      if (e.drivers.length >= 6) e.drivers.shift()
      e.drivers.push({ ...o, age: 0, id: 8, side: 1, fleeing: true })
    }
    return carried(g)
  }
  chase(g, r, dt, constrain)
}

// A getaway car stays in ordinary traffic. Refer to its index in the
// corresponding save list so reloading never creates a second copy.
export function saveScenes(g) {
  const e = g.encounters,
    r = e.active
  if (!r) return { ...e }
  const car = r.car
  if (r.ride && r.stage !== 'drive') {
    const parked = g.parked.indexOf(car)
    return { ...e, active: parked < 0 ? null : { ...r, car: { parked } } }
  }
  const index = car
    ? g.traffic.filter((c) => !!c.segment === !!car.segment).indexOf(car)
    : -1
  if (car && index < 0) return { ...e, active: null }
  return {
    ...e,
    active: {
      ...r,
      response: saveResponse(g, r),
      car: car ? { street: !!car.segment, index } : null,
    },
  }
}
export function loadScenes(g, data, check) {
  if (data == null) {
    check(!accident(g))
    return
  }
  const valid = (o) => o && [o.x, o.y, o.a, o.stride].every(Number.isFinite)
  check(
    [data.kept, data.returned, data.recovered ?? 0, data.prevented ?? 0].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) && Number.isFinite(data.ready),
  )
  check(
    Array.isArray(data.drivers) &&
      data.drivers.length <= 7 &&
      data.drivers.every(
        (o) =>
          valid(o) &&
          Number.isFinite(o.age) &&
          Number.isInteger(o.id) &&
          Math.abs(o.side) === 1,
      ),
  )
  const e = (g.encounters = {
    recovered: 0,
    prevented: 0,
    ...data,
    drivers: data.drivers.map((o) => ({ ...o })),
  })
  check(
    Number.isSafeInteger(data.refunded ?? 0) &&
      (data.refunded ?? 0) >= 0 &&
      Number.isInteger(data.walks ?? 0) &&
      (data.walks ?? 0) >= 0 &&
      (data.walks ?? 0) <= 24,
  )
  for (const [time, limit] of [
    [data.reportUntil, 8],
    [data.swingUntil, 0.42],
  ]) {
    if (time != null)
      check(
        Number.isFinite(time) && time >= 0 && time <= g.clock + limit + 0.001,
      )
  }
  for (const time of [
    data.nextLook,
    data.pocketReady,
    data.nextRide,
    data.rideReady,
  ])
    if (time != null)
      check(Number.isFinite(time) && time >= 0 && time <= g.clock + 181)
  const r = data.active
  if (r?.ride != null) check(r.ride === true && !r.aid && !r.theft && !r.pocket)
  else if (r?.pocket != null) validatePocket(g, r, valid, check)
  else if (r) check(r.pedestrian == null)
  check(Number.isSafeInteger(data.saved ?? 0) && (data.saved ?? 0) >= 0)
  restoreExtraction(g, r, check)
  if (!r || r.aid) return
  if (!r.pocket && !r.ride)
    check(
      Number.isInteger(r.id) &&
        (r.theft ? carCalls : scenes)[r.id] &&
        ['run', 'door', 'drive', 'return'].includes(r.stage),
    )
  check(
    (r.ride || r.pocket || valid(r.owner)) &&
      valid(r.runner) &&
      [r.limit, r.elapsed, r.hold].every((n) => Number.isFinite(n) && n >= 0) &&
      r.limit <= (r.stage === 'return' ? 111 : 100) &&
      r.elapsed < r.limit,
  )
  let car = null
  if (r.ride && r.stage !== 'drive') {
    check(Number.isInteger(r.car?.parked))
    car = g.parked[r.car.parked]
  } else if (r.car) {
    check(Number.isInteger(r.car.index) && typeof r.car.street === 'boolean')
    car = g.traffic.filter((c) => !!c.segment === r.car.street)[r.car.index]
    check(car && car.crew == null && car.style !== 8)
  }
  check(
    ((r.stage !== 'drive' && r.stage !== 'door') || car) &&
      (r.stage !== 'return' || !car),
  )
  if (r.ride) checkRide(g, r, car, check)
  if (r.theft != null) checkTheft(g, r, car, check)
  e.active = {
    ...r,
    ...(r.pocket
      ? { start: { ...r.start }, end: { ...r.end } }
      : r.ride
        ? {}
        : { owner: { ...r.owner } }),
    runner: { ...r.runner },
    car,
  }
  loadResponse(g, e.active, check)
}
