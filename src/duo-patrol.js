import { report } from './search.js'
import { resetStreet } from './duo-street.js'

// A driver owns the wanted record even while riding in somebody else's car.
// Physical cars, officers and roadblocks are visible to both players.
export function beginPursuits(m) {
  for (const g of m.drivers) {
    g.peer = m.drivers[1 - g.index]
    g.escapes = 0
    g.busts = 0
    if (m.stars) {
      g.heat = m.stars
      report(g)
      g.cooldown = g.cooldownMax = 8
    }
  }
}
export function reportImpact(g) {
  if (!g.match.patrols) return
  if (!g.heat || g.clock - g.lastPedestrianHit > 0.65) g.alertPolice()
  g.lastPedestrianHit = g.clock
  g.cooldown = g.cooldownMax = 12
}
function caught(m, g) {
  // Leave the other occupant in control. A solo driver's vehicle is impounded.
  m.passenger = null
  g.action = g.exiting = false
  g.p.onFoot = true
  g.p.beacon = false
  g.p.speed = g.p.vx = g.p.vy = 0
  resetStreet(g)
  g.freeze = 2.2
  m.drivers[0].nextStream = 0
}
export function patrolTick(m, dt) {
  if (!m.patrols) return
  const arrests = []
  for (const g of m.drivers) {
    if (!g.heat) continue
    g.pursuit(dt)
    if (g.heat) continue
    if (g.resetUntil > g.clock) {
      arrests.push(g)
      g.busts++
    } else {
      g.escapes++
      g.notice = 'Pursuit escaped'
      g.until = g.clock + 2.2
    }
  }
  if (!m.stars) {
    for (const g of arrests) caught(m, g)
    return
  }
  const safe = m.drivers.every((g) => !g.heat)
  if (!arrests.length && !safe && m.seconds > 0) return
  const success = !arrests.length && safe
  m.result = {
    success,
    reason: arrests.length
      ? arrests.map((g) => 'P' + (g.index + 1)).join(' & ') + ' busted'
      : safe
        ? 'Both clear'
        : 'Out of time',
  }
  m.sound(success ? 'delivery' : 'button')
}
