import { bridgeLevel } from './terrain.js'
import { powered } from './powers.js'
import { along, roads } from './island.js'
import { sameLevel } from './access.js'
import { hurt } from './recovery.js'
import { arrival, aim, stepTowards } from './pursuit.js'

export const reach = 128,
  soak = 2
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function curb(id, s, side = 1) {
  const road = roads[id]
  return { ...along(road, s, side * (road.w + 8)), name: road.name, road }
}
function run(area, limit, pay, road, ...stops) {
  return { area, limit, pay, stops, start: along(roads[road], 80, 7) }
}
export const fireCalls = [
  run('Orchard Street', 35, 420, 2951, curb(2951, 374), curb(673, 328)),
  run('Wall Street', 39, 560, 3934, curb(3934, 336), curb(4101, 122, -1)),
  run(
    'SoHo',
    49,
    730,
    1403,
    curb(1403, 322),
    curb(1403, 670, -1),
    curb(4730, 227),
  ),
  run(
    'DUMBO',
    52,
    860,
    4023,
    curb(4023, 338),
    curb(4023, 642),
    curb(2171, 244),
  ),
]
export const inRange = (p, q) =>
  !p.air && sameLevel(p, q) && distance(p, q) <= reach
export function placeWrecks(g, call) {
  call.stops.forEach(({ x, y, a }, site) => {
    g.parked.push({
      x,
      y,
      a,
      site,
      style: [4, 0, 3][site],
      speed: 0,
      parked: true,
      damage: 100,
    })
  })
}
export function burning(c, r) {
  if (c.blaze) return 1 - c.blaze.water / soak
  if (r?.kind === 'fire' && c.site >= r.step)
    return c.site === r.step ? 1 - r.hold / soak : 1
  return 0
}
function spray(g, engine, target) {
  g.streams.push({ engine, target })
}
export function fight(g, r, call, dt, keys) {
  const q = call.stops[r.step]
  if (!inRange(g.p, q) || g.p.speed >= 12 || !keys.has('brake')) return false
  spray(g, g.p, q)
  r.hold += dt
  if (r.hold + 1e-8 < soak) return false
  r.step++
  r.hold = 0
  g.firesOut++
  if (r.step === call.stops.length) return true
  g.onEvent('pickup', 'Fire out  ·  Next stop on ' + call.stops[r.step].name)
  return false
}

// Only the impact that disables a vehicle can start a fire. Towing or
// putting it out leaves a disabled engine, never an infinite ignition loop.
export function ignite(g, c, previous, impact) {
  if (
    previous >= 100 ||
    c.damage < 100 ||
    impact < 180 ||
    c.onFoot ||
    c.boat ||
    c.site != null
  )
    return
  // Two vehicles can ignite on the same physics tick.
  c.blaze = {
    started: g.clock,
    duration: impact >= 480 ? 6 : 15,
    water: 0,
    incident: c === g.p ? g.clock : -g.clock - 1,
  }
}
function sendEngine(g, target, constrain) {
  for (const index of [1, 0, 2, 3, 4, 5]) {
    const q = arrival(target, index)
    if (!q || distance(q, target) < 275) continue
    const engine = {
      ...q,
      a: Math.atan2(target.x - q.x, q.y - target.y),
      speed: 0,
      style: 14,
      beacon: true,
      phase: 'approach',
      elapsed: 0,
      incident: target.blaze.incident,
    }
    if (
      !constrain(engine) ||
      [g.traffic, g.parked, g.police, g.responders].some((list) =>
        list.some((c) => distance(c, engine) < 55),
      )
    )
      continue
    g.responders.push(engine)
    return
  }
}
function cool(g, engine, target, dt) {
  spray(g, engine, target)
  target.blaze.water += dt
  if (target.blaze.water + 1e-8 < soak) return
  target.blaze = null
  if (engine === g.p) {
    g.firesOut++
    g.onEvent('clear', 'Fire out')
  } else if (target === g.p)
    g.onEvent('door', 'Fire out  ·  Exit or request a tow')
}
function tickBlaze(g, c, dt, keys, constrain) {
  const fire = c.blaze
  const age = g.clock - fire.started
  if (c.damage < 100) {
    c.blaze = null
    return
  }
  if (remainingFire(g, c) <= 1e-8) return flare(g, c)
  if (age >= 10 && age - dt < 10 && c === g.p) {
    hurt(g, 25)
    g.shake = 6
    g.onEvent('hit', 'Engine fire  ·  Exit car')
  }
  if (!fire.sent && age >= 0.6 && !g.responders.some((u) => u.style === 14)) {
    sendEngine(g, c, constrain)
    fire.sent = true
  }
  if (
    !g.rescue &&
    g.p.style === 14 &&
    !g.p.onFoot &&
    g.p.damage < 100 &&
    g.p.speed < 12 &&
    keys.has('brake') &&
    inRange(g.p, c) &&
    !g.streams.length
  )
    cool(g, g.p, c, dt)
}
export function tickFires(g, dt, keys, constrain) {
  g.streams.length = 0
  while (g.bursts.length && g.clock - g.bursts[0].at > 26) g.bursts.shift()
  // Only release unclaimed street wrecks well outside the camera.
  for (let i = g.parked.length - 1; i >= 0; i--) {
    const c = g.parked[i]
    if (
      c.wreckSince != null &&
      c.extraction == null &&
      c.space == null &&
      !c.blaze &&
      c !== g.towed &&
      g.clock - c.wreckSince > 45 &&
      distance(c, g.p) > 1850
    )
      g.parked.splice(i, 1)
  }
  if (g.p.blaze) tickBlaze(g, g.p, dt, keys, constrain)
  for (const c of g.parked) if (c.blaze) tickBlaze(g, c, dt, keys, constrain)
}
export function moveEngine(g, c, dt, route, constrain) {
  const match = (q) => q.blaze?.incident === c.incident
  const target = match(g.p) ? g.p : g.parked.find(match)
  if (!target || c.damage >= 100 || c.elapsed > 14) return false
  c.elapsed += dt
  const d = distance(c, target)
  if (!inRange(c, target) || (d > 101 && c.elapsed < 6)) {
    c.speed = Math.min(180, c.speed + dt * 110, Math.max(58, d * 1.1))
    c.braking = d < 155
    stepTowards(c, aim(c, c, target, route), c.speed * dt, constrain)
  } else {
    c.speed = 0
    c.braking = true
    if (!g.streams.some((s) => s.target === target)) cool(g, c, target, dt)
    if (!target.blaze) {
      c.phase = 'depart'
      c.elapsed = 0
      c.braking = false
      c.beacon = false
    }
  }
  return true
}

export const dangerRadius = 105
export const remainingFire = (g, c) =>
  (c.blaze.duration ?? 15) - (g.clock - c.blaze.started)
function flare(g, c) {
  c.blaze = null
  const { x, y, a, deck } = c
  g.bursts.push({ x, y, a, deck: !!deck, at: g.clock })
  if (g.bursts.length > 16) g.bursts.shift()
  const p = g.p,
    d = distance(p, c)
  if (g.room || !sameLevel(p, c) || p.air > 15 || d > 650) return
  // The shock fades to zero at the warning ring. Armor takes the hit first.
  const force = Math.max(0, 1 - d / dangerRadius)
  if (force > 0 && !powered(g, 'guard')) {
    hurt(g, Math.ceil(60 * force))
    if (!p.onFoot && p !== c)
      p.damage = Math.min(100, (p.damage || 0) + Math.ceil(32 * force))
    if (p.damage >= 100) p.beacon = false
  }
  g.shake = Math.max(g.shake, 11 * (1 - d / 650))
  g.onEvent('flare', force > 0 ? 'Engine burst · Move clear' : undefined)
}

export function stopWreck(g, car, impact) {
  if (
    g.contract ||
    g.match ||
    car.style > 7 ||
    car === g.encounters.active?.car ||
    !g.traffic.includes(car)
  )
    return false
  if (impact < 480 && (car.damage ?? 0) < 100) return false
  const { x, y, a, style, finish, deck, bridge, under, lowerLevel } = car
  const wreck = {
    x,
    y,
    a,
    style,
    finish,
    deck: !!deck,
    bridge,
    under,
    lowerLevel: lowerLevel || !!car.road,
    speed: 0,
    parked: true,
    damage: 100,
    wreckSince: g.clock,
  }
  if (car.road) {
    bridgeLevel(wreck)
    if (wreck.bridge) wreck.under = wreck.lowerLevel = true
  }
  ignite(g, wreck, 0, impact)
  g.parked.push(wreck)
  car.speed = 0
  // Unlink only after every driver in this frame has had a turn.
  g.disabledTraffic = car
  return true
}
