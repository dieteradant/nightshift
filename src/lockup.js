import { enterCar, leaveCar, sameLevel, clearance } from './access.js'
import { bays, finishes } from './service.js'
import { builds, models, specs } from './models.js'
import { openRoom } from './inside.js'

// A space is the permanent identity of one car. Its live copy can be on
// the street, in the player's hands, or absent (back in storage).
export const prices = [0, 750, 1500]
export const stands = [-162, 0, 162]
export const garages = bays.map(({ name, x, y, a }, bay) => ({
  name: name + ' garage',
  kind: 'garage',
  x,
  y,
  a,
  bay,
}))
const canKeep = (style) =>
  Number.isInteger(style) &&
  (models[style]?.price || style === 9 || builds.some((b) => b.style === style))
const valid = (n) => Number.isFinite(n) && n >= 0 && n <= 100
function record(c) {
  return {
    style: c.style,
    finish: c.finish || 0,
    damage: c.damage || 0,
    fuel: c.fuel ?? c.boost ?? 100,
  }
}
export function lockup(data) {
  const capacity = [1, 2, 3].includes(data?.capacity) ? data.capacity : 1
  const cars = []
  for (let i = 0; i < prices.length; i++) {
    const c = data?.cars?.[i]
    const ok =
      i < capacity &&
      c &&
      canKeep(c.style) &&
      Number.isInteger(c.finish) &&
      finishes[c.finish] &&
      Number.isInteger(c.damage) &&
      valid(c.damage) &&
      valid(c.fuel) &&
      (c.style < 8 || !cars.some((other) => other?.style === c.style))
    cars.push(ok ? record(c) : null)
  }
  const starter =
    Number.isInteger(data?.starter) && cars[data.starter] ? data.starter : null
  return { cars, capacity, starter }
}
export function streetCopy(g, id) {
  return g.p.space === id ? g.p : g.parked.find((c) => c.space === id)
}
// Keep the latest respray, wear and nitro when starting a fresh shift,
// even if a car was parked outside when the last shift ended.
export function syncCars(g) {
  if (!g || g.contract) return
  const lot = g.lockup
  for (let i = 0; i < lot.capacity; i++) {
    const c = streetCopy(g, i)
    if (c && lot.cars[i]) lot.cars[i] = record(c)
  }
}
export function startCar(g) {
  const id = g.lockup.starter,
    car = g.lockup.cars[id]
  if (!car || car.damage >= 100) return
  Object.assign(g.p, {
    style: car.style,
    finish: car.finish,
    damage: car.damage,
    boost: car.fuel,
    space: id,
  })
}
export function insideGarage(g) {
  return g.room?.place.kind === 'garage'
}
export function freeToVisit(g) {
  return (
    !g.contract &&
    !g.taxi &&
    !g.rescue &&
    !g.boostRun &&
    !g.getaway &&
    !g.fight &&
    !g.encounters.active &&
    !g.heat &&
    g.clock >= g.resetUntil &&
    !g.p.boat &&
    !g.p.air &&
    !g.p.deck &&
    !g.exiting &&
    !g.p.blaze &&
    (!g.room || insideGarage(g)) &&
    g.vitals.lives > 0
  )
}
const distance = (p, b) => Math.hypot(p.x - b.x, p.y - b.y)
export function door(g) {
  if (!freeToVisit(g)) return
  if (insideGarage(g)) return g.room.place
  return garages.find((b) => distance(g.p, b) <= (g.p.onFoot ? 92 : 62))
}
export function enterGarage(g) {
  const place = door(g)
  if (!place || !g.p.onFoot || g.room) return false
  g.playing = true
  g.scout = null
  g.vitals.track = null
  g.findBay = false
  g.p.speed = g.p.vx = g.p.vy = 0
  g.room = garageRoom(g, place)
  g.onEvent('door')
  return true
}
export function garageRoom(g, place) {
  const room = openRoom(place)
  for (const [id, x] of stands.entries()) {
    if (g.lockup.cars[id] && !streetCopy(g, id))
      room.furniture.push({ type: 'car', x: x - 24, y: -99, w: 48, h: 116 })
  }
  return room
}
export function selectedSpace(g) {
  if (!insideGarage(g)) return -1
  const { x, y } = g.room.actor
  if (y > 66) return -1
  return stands.findIndex((cx) => Math.abs(cx - x) < 74)
}
export function storeWarning(g) {
  const p = g.p
  if (!door(g)) return 'Stop at Motor Works in free play without police heat.'
  if (p.onFoot) return 'Drive into the striped bay to store a car.'
  if (p.speed > 12) return 'Stop the car in the bay.'
  if (
    !canKeep(p.style) ||
    p.loan ||
    p.courtesy ||
    p.unitLoan ||
    p.crewLoan != null ||
    p.marked ||
    p.crew != null
  )
    return 'Bring a street car, your courier car or a custom build.'
  if (
    p.space == null &&
    p.style >= 8 &&
    g.lockup.cars.some((c) => c?.style === p.style)
  )
    return 'You already keep one of this model.'
  return ''
}
export function storeCar(g, id, constrain) {
  const lot = g.lockup,
    p = g.p
  if (!Number.isInteger(id) || id < 0 || id >= lot.capacity || storeWarning(g))
    return false
  if (p.space != null ? p.space !== id : lot.cars[id]) return false
  const saved = record(p)
  const place = door(g)
  // The foot entrance is wider than the pull-in but a long car may
  // otherwise put the driver beyond the trigger at the end of the bay.
  leaveCar(g, (q, r, h) => constrain(q, r, h) && distance(q, place) <= 92, true)
  if (!p.onFoot) return false
  lot.cars[id] = saved
  enterGarage(g)
  g.room.actor.x = stands[id] * 0.85
  return true
}
export function expand(g) {
  const lot = g.lockup,
    price = prices[lot.capacity]
  if (!price || !door(g) || g.money < price || (!g.p.onFoot && g.p.speed > 12))
    return false
  lot.capacity++
  g.money -= price
  g.onEvent('service', 'Space 0' + lot.capacity + ' open')
  return true
}
export function setStarter(g, id) {
  if (!door(g) || !Number.isInteger(id) || !g.lockup.cars[id]) return false
  syncCars(g)
  if (g.lockup.starter !== id && g.lockup.cars[id].damage >= 100) return false
  g.lockup.starter = g.lockup.starter === id ? null : id
  return true
}
// An owner can give up the space without losing the car. It becomes a
// normal vehicle again, eligible for salvage if it is a street model.
export function releaseCar(g, id) {
  if (!Number.isInteger(id) || g.p.space !== id || storeWarning(g)) return false
  g.lockup.cars[id] = null
  if (g.lockup.starter === id) g.lockup.starter = null
  delete g.p.space
  return true
}

// Try both ends of a busy curb. Test both bumpers and the centre against
// traffic on this level before committing a recall or moving a car.
function exitSpot(g, place, ignore, constrain) {
  const { x, y, a } = place
  for (const offset of [0, 29, -29, 55, -55]) {
    const q = { x: x + Math.sin(a) * offset, y: y - Math.cos(a) * offset, a }
    if (!constrain(q) || distance(q, place) > 62 || q.deck) continue
    const blocked = [g.traffic, g.parked, g.police, g.responders].some((list) =>
      list.some(
        (c) =>
          c !== ignore &&
          distance(c, q) < 65 &&
          sameLevel(q, c) &&
          [-15, 0, 15].some(
            (d) =>
              clearance(q.x + d * Math.sin(a), q.y - d * Math.cos(a), c) < 12,
          ),
      ),
    )
    if (!blocked) return q
  }
}
export function driveOut(g, id, constrain) {
  const place = door(g)
  if (!place || !g.p.onFoot || !Number.isInteger(id) || !g.lockup.cars[id])
    return false
  const old = streetCopy(g, id)
  if (old?.blaze) return false
  const q = exitSpot(g, place, old, constrain)
  if (!q) return false
  syncCars(g)
  if (old) g.parked.splice(g.parked.indexOf(old), 1)
  g.room = null
  g.scout = null
  g.playing = true
  g.findBay = false
  g.vitals.track = null
  enterCar(g, { ...q, ...g.lockup.cars[id], space: id, parked: true })
  g.onEvent(
    'service',
    specs(g.p).name +
      (g.p.damage >= 100 ? ' · R to repair' : ' · Private garage'),
  )
  return true
}
export function visitWorks(g, constrain) {
  if (!freeToVisit(g) || g.room || g.p.damage >= 100) return false
  const bay = garages.reduce((best, b) =>
    distance(g.p, b) < distance(g.p, best) ? b : best,
  )
  const q = exitSpot(g, bay, null, constrain)
  if (!q) return false
  g.visitCity({ ...q, name: bay.name })
  if (g.p.onFoot) return enterGarage(g)
  g.onEvent('checkpoint', 'R · Store or service your car')
  return true
}
