import { available } from './medic.js'
import { enterCar, sameLevel } from './access.js'
import { roads, along } from './island.js'
import { random } from './random.js'
import { lane, stream } from './avenues.js'

// Off-duty loaners share the dispatch fleet. Each starts on an uninterrupted
// stretch where there's room to try the siren, without starting a timed job.
export const fleet = [
  { name: 'Ambulance · Canal St', road: roads[6228], style: 10 },
  { name: 'Cruiser · West St', road: roads[6189], style: 8 },
  { name: 'Fire engine · Division St', road: roads[6213], style: 14 },
]
const close = (p, q) => sameLevel(p, q) && Math.hypot(p.x - q.x, p.y - q.y) < 60
export function borrowUnit(g, index) {
  const spot = fleet[index]
  if (
    !spot ||
    !available(g) ||
    g.encounters.active ||
    g.fight ||
    g.ferry ||
    g.hitched ||
    g.towed
  ) {
    g.onEvent('button', 'Finish your activity and lose the police first')
    return false
  }
  const { road, name, style } = spot
  const start = { ...along(road, 88), name, kind: 'rescue' }
  if (
    g.parked.some((c) => !c.unitLoan && close(c, start)) ||
    (!g.p.onFoot && !g.p.unitLoan && close(g.p, start))
  ) {
    g.onEvent('button', 'Clear the start of the block')
    return false
  }
  g.visitCity(start)
  if (!g.p.onFoot || Math.hypot(g.p.x - start.x, g.p.y - start.y) > 1)
    return false
  g.parked = g.parked.filter((c) => !c.unitLoan)
  enterCar(g, { ...start, style, parked: true, unitLoan: true })
  g.p.beacon = true
  // Seed empty blocks before the normal traffic streamer fills the area.
  // Returning to a busy street keeps the existing cars and their turns.
  g.traffic = g.traffic.filter((c) => !c.segment || !close(c, start))
  if (!g.traffic.some((c) => c.segment === road)) {
    for (const [d, s, style] of [
      [1, 218, 0],
      [-1, Math.min(road.len - 105, 585), 4],
    ]) {
      const q = along(road, s, lane(road, d))
      if (
        g.parked.some((c) => close(c, q)) ||
        g.traffic.some((c) => close(c, q))
      )
        continue
      if (d < 0) q.a += Math.PI
      g.traffic.push({
        ...q,
        style,
        s,
        d,
        segment: road,
        speed: 45,
        pace: 82,
        choose: random(road.id + d),
      })
    }
  }
  stream(g)
  g.onEvent('checkpoint', 'Siren on · Pass down the middle')
  return true
}
