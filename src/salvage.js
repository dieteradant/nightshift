import { earn } from './score.js'
import { leaveCar, enterCar, sameLevel, clearance } from './access.js'
import { models, specs, collected, builds, recyclable } from './models.js'
import { bays } from './service.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export function yard(g) {
  const p = g.p
  if (
    p.deck ||
    p.boat ||
    p.air ||
    g.room ||
    g.contract ||
    g.taxi ||
    g.getaway ||
    g.rescue ||
    g.boostRun
  )
    return
  return bays.find((b) => distance(p, b) <= (p.onFoot ? 92 : 62))
}
export function quote(g, p = g.p) {
  if (!recyclable(p)) return null
  const first = !g.salvage[p.style]
  const base = Math.round(specs(p).price * (1 - (p.damage || 0) * 0.006))
  const pay = base + (first ? 200 : 0)
  const unlock =
    first && builds.find((b) => b.need === collected(g.salvage) + 1)
  return { first, base, pay, unlock }
}
export function warning(g) {
  if (g.heat || g.clock < g.resetUntil) return 'Lose the police first'
  if (!yard(g)) return 'Visit a Motor Works bay'
  if (g.exiting || g.p.speed > 12) return 'Stop in the bay'
  return ''
}
export function dismantle(g, constrain) {
  const deal = quote(g)
  if (!deal || warning(g)) return
  const style = g.p.style
  // Only commit once the player has a safe place outside the car.
  leaveCar(g, constrain, true)
  if (!g.p.onFoot) return
  return settleScrap(g, style, deal)
}
export function settleScrap(g, style, deal) {
  g.playing = true
  g.salvage[style]++
  earn(g, deal.pay, 'Salvage')
  g.onEvent('salvage', models[style].name + ' recycled · +$' + deal.pay)
  return deal
}

// The yard keeps a single example of each custom build in circulation.
// Redeeming it retrieves the parked car, with its respray and wear intact.
export function pickup(g, style) {
  if (g.lockup.cars.some((c) => c?.style === style)) return
  const build = builds.find((b) => b.style === style)
  if (!g.p.onFoot || !build || build.need > collected(g.salvage) || warning(g))
    return
  const bay = yard(g)
  const parked = g.parked.find((c) => c.style === style)
  const blocked = [g.traffic, g.parked, g.police, g.responders].some((list) =>
    list.some(
      (c) =>
        c !== parked &&
        sameLevel(bay, c) &&
        distance(bay, c) < 60 &&
        clearance(bay.x, bay.y, c) < 28,
    ),
  )
  if (blocked) return
  return {
    x: bay.x,
    y: bay.y,
    a: bay.a,
    style,
    parked: true,
    damage: parked?.damage,
    finish: parked?.finish,
    fuel: parked?.fuel,
  }
}
export function claim(g, style) {
  const car = pickup(g, style)
  if (!car) return false
  g.parked = g.parked.filter((c) => c.style !== style)
  enterCar(g, car)
  g.playing = true
  g.onEvent('service', models[style].name + ' · ' + models[style].type)
  return true
}

export function canScout(g) {
  return (
    g.p.onFoot &&
    !g.p.boat &&
    !g.room &&
    !g.contract &&
    !g.getaway &&
    !g.rescue &&
    !g.taxi &&
    !g.boostRun &&
    !g.heat &&
    g.clock >= g.resetUntil
  )
}

export function scout(g, style) {
  if (!canScout(g) || !Number.isInteger(style) || !models[style]?.price)
    return false
  g.scout = g.scout === style ? null : style
  g.onEvent(
    'button',
    g.scout == null
      ? 'Search ended'
      : 'Look for ' + models[style].name + ' · Gold diamonds',
  )
  return true
}
export function matches(g, c) {
  return (
    c.style === g.scout && recyclable(c) && c.crew == null && sameLevel(g.p, c)
  )
}
export function findModel(g) {
  if (g.scout == null || !canScout(g)) return
  let nearest,
    best = 1850
  for (const list of [g.traffic, g.parked]) {
    for (const c of list) {
      if (!matches(g, c)) continue
      const gap = distance(c, g.p)
      if (gap < best) {
        best = gap
        nearest = c
      }
    }
  }
  return nearest
}
