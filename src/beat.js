import { seesPlayer, witness } from './search.js'

// Give a small share of the existing traffic jobs to uniformed drivers.
// This preserves lane spacing, route selection and the city's random seed.
export function assignBeat(car, seed) {
  if (
    car.road ||
    car.diagonal ||
    car.crew != null ||
    ![0, 1, 2, 7].includes(car.style)
  )
    return
  // Road direction is encoded in the low bit of the downtown seed.
  // Compare the full hash to a threshold to cover both directions.
  if (Math.imul(seed + 1, 0x9e3779b1) >>> 0 < 0x100000000 / 10) car.style = 8
}

export function watchedTheft(g, car) {
  // A street call can explicitly ask the player to recover this vehicle.
  if (
    !car ||
    car.parked ||
    g.encounters.active?.car === car ||
    !g.traffic.includes(car)
  )
    return false
  return (
    car.style === 8 ||
    !!witness(g, car) ||
    g.police.some((c) => seesPlayer({ p: car, support: g.support }, c))
  )
}

// Transfer the nearest witness without taking a lane or a turn reservation
// into the police fleet (and from there into a saved shift).
export function respond(g, capacity) {
  const c = witness(g)
  if (!c) return false
  // When dispatch is fully staffed, relay sightings instead of replacing
  // cars already in pursuit or sending multiple fleets after one driver.
  if (g.police.filter((q) => !q.holding).length >= capacity) return true
  g.traffic.splice(g.traffic.indexOf(c), 1)
  if (c.lane) {
    const i = c.lane.indexOf(c)
    if (i >= 0) c.lane.splice(i, 1)
  }
  const { x, y, a, speed, style, damage, deck, bridge, under, lowerLevel } = c
  g.police.push({
    x,
    y,
    a,
    speed,
    style,
    damage,
    deck: !!deck,
    bridge: bridge || null,
    under,
    lowerLevel,
  })
  return true
}
