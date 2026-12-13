import { clearance, sameLevel } from './access.js'
import { endFight, legal, newFight, rival } from './bouts.js'

const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const door = (c, d) => ({
  x: c.x + d * 21 * Math.cos(c.a),
  y: c.y + d * 21 * Math.sin(c.a),
})
const free = (g) =>
  !g.contract &&
  !g.match &&
  !g.heat &&
  !g.room &&
  !g.getaway &&
  !g.p.deck &&
  !g.p.bridge &&
  !g.p.boat &&
  !g.shuttle &&
  !g.taxi &&
  !g.rescue &&
  !g.boostRun &&
  !g.encounters.active &&
  !g.clash &&
  !g.tail &&
  !g.reclaim &&
  !g.hitched &&
  !g.towed &&
  g.vitals.health > 0 &&
  g.clock >= g.resetUntil
const civilian = (c) =>
  [3, 4, 5, 6].includes(c.style) &&
  c.crew == null &&
  !c.deck &&
  !c.bridge &&
  !c.road &&
  !c.diagonal &&
  !c.corner &&
  !c.slide &&
  !c.servicePath &&
  !c.clearing &&
  !c.turn?.distance &&
  !c.turn?.committed &&
  !c.yielding &&
  !c.curb &&
  !c.merge &&
  !c.bypass &&
  !c.queued &&
  !c.marked &&
  !c.boostTarget &&
  c.damage > 0 &&
  c.damage < 100 &&
  (c.segment || c.lane)
// Do not remove the other car while the traffic loop is still iterating.
// The driver can only stop on a straight stretch, outside a reserved turn.
export function protest(g, c, impact) {
  if (
    impact < 80 ||
    g.p.speed < 45 ||
    g.p.damage >= 100 ||
    g.p.beacon ||
    g.p.hornUntil > g.clock ||
    g.dispute ||
    g.fight ||
    g.clock < g.disputeReady ||
    !free(g) ||
    !civilian(c)
  )
    return false
  g.pendingDispute = c
  return true
}
function start(g, c, constrain) {
  if (!free(g) || !g.traffic.includes(c) || !civilian(c)) return
  for (const side of [-1, 1]) {
    const q = door(c, side)
    if (clearance(q.x, q.y, g.p) < 7 || !legal(g, q, constrain)) continue
    const driver = { ...q, a: c.a + (side * Math.PI) / 2, stride: 0 }
    const { x, y, a, style, damage } = c
    const car = { x, y, a, style, damage, parked: true, deck: false, speed: 0 }
    // Rebound along the contact normal. The normal driving integrator
    // resolves the separation against curbs, walls and following traffic.
    const p = g.p
    const radius = distance(p, c) || 1
    const nx = (p.x - c.x) / radius,
      ny = (p.y - c.y) / radius
    const closing = -(p.vx * nx + p.vy * ny)
    if (closing > 0) {
      const impulse = closing + Math.min(34, 0.85 * closing)
      p.vx += nx * impulse
      p.vy += ny * impulse
      p.speed = Math.hypot(p.vx, p.vy)
    }
    c.speed = 0
    c.braking = true
    g.traffic.splice(g.traffic.indexOf(c), 1)
    if (c.lane?.includes(c)) c.lane.splice(c.lane.indexOf(c), 1)
    g.parked.push(car)
    g.dispute = { source: c, car, side, driver, phase: 'approach', time: 0 }
    g.disputeReady = g.clock + 45
    g.onEvent('incident', 'Driver stepping out')
    return
  }
}
// Keep the exact lane, chosen turn and signal plan. If someone took or
// moved the parked car, the old traffic vehicle must never come back.
export function finishDispute(g, rejoin = true) {
  const b = g.dispute
  if (!b) return
  if (g.fight?.roadside) endFight(g)
  g.dispute = null
  const { car, source } = b
  const index = g.parked.indexOf(car)
  if (
    b.driver.health === 0 ||
    !rejoin ||
    index < 0 ||
    car === g.towed ||
    car.damage >= 100 ||
    distance(car, source) > 0.1 ||
    Math.abs(car.a - source.a) > 0.01
  )
    return
  g.parked.splice(index, 1)
  source.damage = car.damage
  g.traffic.push(source)
  source.lane?.push(source)
}
export function calmDriver(g) {
  const b = g.dispute
  if (b?.phase !== 'approach') return
  b.phase = 'return'
  b.time = 0
  g.onEvent('clear', 'Driver backed off')
}
function approach(g, b, q, dt, constrain) {
  const o = b.driver
  const a = Math.atan2(q.x - o.x, o.y - q.y)
  o.a = a
  const step = Math.min(64 * dt, distance(q, o))
  for (const turn of [0, 0.62, -0.62, 1.22, -1.22, 1.56, -1.56]) {
    const next = {
      x: o.x + Math.sin(a + turn) * step,
      y: o.y - Math.cos(a + turn) * step,
    }
    if (!legal(g, next, constrain)) continue
    if (!g.p.onFoot && clearance(next.x, next.y, g.p) < 7) continue
    o.a = a + turn
    o.x = next.x
    o.y = next.y
    o.stride += step
    return
  }
}
export function tickDispute(g, dt, constrain) {
  if (g.pendingDispute) {
    const c = g.pendingDispute
    g.pendingDispute = null
    start(g, c, constrain)
  }
  const b = g.dispute
  if (!b) return
  const { driver, car } = b,
    p = g.p
  if (!g.parked.includes(car) || g.towed === car || car.damage >= 100)
    return finishDispute(g, false)
  if (!free(g) || distance(p, car) > 650 || !sameLevel(car, p))
    return finishDispute(g)
  b.time += dt
  if (b.phase === 'fight') return
  if (b.phase === 'approach') {
    if (distance(p, car) > 100 || b.time > 6) {
      b.phase = 'return'
      b.time = 0
    } else if (b.time < 0.38) return
    else if (p.onFoot) {
      const enemy = rival(0, driver, p, 0.8)
      enemy.stride = driver.stride
      b.driver = enemy
      b.phase = 'fight'
      g.fight = { ...newFight(-1, -1, [enemy]), roadside: true }
      g.onEvent('incident', 'Fight or walk away')
      return
    } else {
      const first = door(p, -1),
        other = door(p, 1)
      const q =
        distance(driver, first) <= distance(driver, other) ? first : other
      // Stop at the front fender, leaving a person's width at the door.
      q.x += 19 * Math.sin(p.a)
      q.y -= 19 * Math.cos(p.a)
      if (distance(driver, q) > 3) approach(g, b, q, dt, constrain)
      else driver.a = Math.atan2(p.x - driver.x, driver.y - p.y)
      return
    }
  }
  if (b.time < 0.32) return
  const q = door(car, b.side)
  if (distance(driver, q) < 3) return finishDispute(g)
  if (b.time > 6) return finishDispute(g, false)
  approach(g, b, q, dt, constrain)
}
export function saveDispute(g, encode) {
  const b = g.dispute
  if (!b) return
  const { car, source, phase, time, side, driver } = b
  return {
    car: g.parked.indexOf(car),
    source: encode(source),
    phase,
    time,
    side,
    driver:
      phase === 'fight'
        ? null
        : { x: driver.x, y: driver.y, a: driver.a, stride: driver.stride },
  }
}
export function restoreDispute(g, data, check, decode) {
  g.disputeReady = data.disputeReady ?? 0
  check(
    Number.isFinite(g.disputeReady) &&
      g.disputeReady >= 0 &&
      g.disputeReady <= g.clock + 45.01,
  )
  const b = data.dispute
  check(!!g.fight?.roadside === (b?.phase === 'fight'))
  if (!b) return
  const { phase, time, side } = b
  check(
    !data.run &&
      !g.match &&
      !g.reclaim &&
      ['approach', 'fight', 'return'].includes(phase) &&
      Number.isFinite(time) &&
      time >= 0 &&
      time <= 40 &&
      (side === 1 || side === -1) &&
      Number.isInteger(b.car) &&
      Array.isArray(b.source),
  )
  const car = g.parked[b.car],
    source = decode(b.source)
  check(
    car?.parked &&
      car.style === source.style &&
      !car.speed &&
      !source.speed &&
      car.space == null &&
      car.breakdown == null &&
      car.site == null &&
      car.extraction == null &&
      car !== g.towed &&
      !car.blaze &&
      car.damage >= source.damage &&
      car.damage < 100 &&
      civilian(source) &&
      distance(car, source) < 0.1 &&
      Math.abs(car.a - source.a) < 0.01,
  )
  const driver = phase === 'fight' ? g.fight.actors[0] : b.driver
  check(
    driver &&
      [driver.x, driver.y, driver.a, driver.stride].every(Number.isFinite) &&
      driver.stride >= 0 &&
      driver.stride < 10000 &&
      distance(driver, car) < 520,
  )
  g.dispute = {
    source,
    car,
    side,
    phase,
    time,
    driver: phase === 'fight' ? driver : { ...driver },
  }
}
