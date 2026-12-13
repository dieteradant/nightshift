import { leaveCar, sameLevel, clearance } from './access.js'
import { calmDriver } from './roadside.js'
import { warnWalkers } from './walkers.js'

export const reclaimDelay = 3.25
export function honk(g) {
  const p = g.p
  if (p.onFoot || p.boat || g.room || g.shuttle?.car || p.hornUntil > g.clock)
    return false
  p.hornUntil = g.clock + 0.65
  warnWalkers(g)
  calmDriver(g)
  g.onEvent('horn')
  if (g.reclaim) {
    g.reclaim.driver.fleeing = true
    g.reclaim = null
    g.onEvent('checkpoint', 'Driver backed off')
  }
  return true
}
// Hold the detached lane object briefly. Returning the same object preserves
// the driver's turn plan, signal reservation and place in the traffic queue.
export function claimable(g, car) {
  return (
    !!car &&
    [3, 4, 5].includes(car.style) &&
    car.crew == null &&
    !car.parked &&
    !car.deck &&
    !car.road &&
    !car.diagonal &&
    !car.slide &&
    !car.corner &&
    (car.segment
      ? !car.turn?.committed && !car.turn?.distance && !car.clearing
      : Number.isInteger(car.spawnId)) &&
    !g.contract &&
    !g.taxi &&
    !g.shuttle &&
    !g.boostRun &&
    !g.rescue &&
    !g.fight &&
    !g.getaway &&
    !g.findBay &&
    !g.encounters.active &&
    !g.heat &&
    !g.p.onFoot &&
    !g.room &&
    g.p.space == null &&
    !g.p.boat &&
    g.p.style === car.style &&
    g.p.damage < 100 &&
    !g.p.finish &&
    g.p.speed < 6 &&
    Math.hypot(g.p.x - car.x, g.p.y - car.y) < 2 &&
    Math.abs(g.p.a - car.a) < 0.1
  )
}
export function claimDoor(car, side) {
  return {
    x: car.x + side * 18 * Math.cos(car.a),
    y: car.y + side * 18 * Math.sin(car.a),
  }
}
export function challengeDriver(g, car, driver) {
  if (!driver || !claimable(g, car)) return
  g.reclaim = { car, driver }
  g.onEvent('incident', 'Driver coming back · Drive away or honk')
}
export function validClaim(g) {
  const r = g.reclaim
  return (
    r &&
    claimable(g, r.car) &&
    g.encounters.drivers.includes(r.driver) &&
    r.driver.age < reclaimDelay
  )
}
// Give the driver a moment to regain footing, then turn back to the door.
// If the player moved or there is no safe exit, never force a transfer.
export function comeBack(g, o, dt, constrain, safe) {
  const r = g.reclaim
  if (!r || o !== r.driver) return false
  if (!claimable(g, r.car)) {
    g.reclaim = null
    return false
  }
  if (o.age < 0.52) return false
  const door = claimDoor(r.car, o.side)
  const dx = door.x - o.x,
    dy = door.y - o.y,
    d = Math.hypot(dx, dy)
  if (d > 1) {
    const step = Math.min(d, dt * 67)
    const q = {
      x: o.x + (dx / d) * step,
      y: o.y + (dy / d) * step,
      a: Math.atan2(dx, -dy),
    }
    if (safe(g, q, constrain) && clearance(q.x, q.y, g.p) > 5) {
      Object.assign(o, q)
      o.stride += step
    }
  } else o.a = r.car.a - (o.side * Math.PI) / 2
  if (o.age < reclaimDelay) return true
  g.reclaim = null
  if (d > 4 || !sameLevel(o, g.p)) return false
  leaveCar(g, constrain, true)
  if (!g.p.onFoot) return false
  const c = r.car
  c.speed = 0
  c.braking = true
  g.traffic.push(c)
  c.lane?.push(c)
  g.encounters.drivers.splice(g.encounters.drivers.indexOf(o), 1)
  g.onEvent('incident', 'The driver took the car back')
  return true
}
