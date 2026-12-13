import { along, roads, core } from './island.js'
import { clearance, parkCurrent, sameLevel } from './access.js'

// Door, holding bay and a blue star on the approach lane. Index order is
// persistent. Keep the two parking positions one door width apart.
const sites = [
  ['Eighth Ave', 1200, 1050, 29],
  ['Sixth Ave', 3600, 3850, -22],
  ['Ninth Ave', 0, -3150],
  ['Central Park West', 1200, -9450],
  ['Columbus Ave', 0, -19250],
  ['Fifth Ave', 4800, -15050],
  6629,
  4298,
  2331,
  1951,
  3182,
  4834,
  432,
  5143,
  986,
  858,
  7274,
  4269,
  5753,
  135,
  466,
  4677,
  6188,
]
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export const precincts = sites.map((site, id) => {
  const road = Number.isInteger(site) ? roads[site] : null
  const name = road ? road.name : site[0]
  const point = (side, forward = 0) =>
    road
      ? along(road, road.len / 2 + forward, side)
      : { x: site[1] + side, y: site[2] - forward, a: 0 }
  // Keep the entire bay clear of traffic, even on narrow Brooklyn blocks.
  const curb = road ? Math.max(46, road.w - 6) : 94
  const door = point(curb + 21)
  const car = point(curb)
  const pass = {
    ...point(road ? 18 : (site[3] ?? 22), -128),
    road,
    name,
    supply: 'amnesty',
    key: 'amnesty@' + id,
  }
  return { ...door, id, name, car, pass }
})
export const passes = precincts.map((q) => q.pass)
export const amnesty = {
  name: 'Amnesty star',
  color: '#66cdff',
  path: 'M12 1L15.3 8L23 9L17.4 14.5L19 22L12 18.5L5 22L6.6 14.5L1 9L8.7 8ZM6 10V14H18V10Z',
}
export const trackingPass = (g) => g.vitals?.track?.startsWith('amnesty@')
export function canCollect(g) {
  return (
    !!g.heat &&
    !g.contract &&
    !g.match &&
    !g.room &&
    !g.p.boat &&
    !g.shuttle &&
    !g.ferry
  )
}
export function collectPass(g) {
  const p = g.p
  if (!canCollect(g) || p.deck || p.bridge || p.air > 4) return false
  for (const q of passes) {
    if (
      Math.abs(p.x - q.x) > 30 ||
      distance(p, q) > (p.onFoot ? 21 : 30) ||
      (g.vitals.ready[q.key] ?? 0) > g.clock
    )
      continue
    g.vitals.ready[q.key] = g.clock + 90
    if (trackingPass(g)) g.vitals.track = null
    g.passFlash = { x: q.x, y: q.y, start: g.clock }
    return true
  }
  return false
}
function clear(g, q, car) {
  for (const list of [g.parked, g.traffic, g.responders]) {
    for (const c of list) {
      if (
        Math.abs(c.x - q.x) > 115 ||
        Math.abs(c.y - q.y) > 115 ||
        !sameLevel(q, c)
      )
        continue
      if (clearance(q.x, q.y, c) < 10) return false
      if (car) {
        for (const t of [-16, 0, 16]) {
          if (
            clearance(
              q.car.x + t * Math.sin(q.a),
              q.car.y - t * Math.cos(q.a),
              c,
            ) < 14
          )
            return false
        }
      }
    }
  }
  return true
}
export function releaseSite(g, hasCar) {
  const p = g.p
  const score = (q) => distance(q, p) + (core(p) && !core(q) ? 1200 : 0)
  const nearby = precincts.slice().sort((a, b) => score(a) - score(b))
  return (
    nearby.find((q) => clear(g, q, hasCar)) ||
    nearby.find((q) => clear(g, q, false)) ||
    nearby[0]
  )
}
export function release(g, booking) {
  const p = g.p,
    driving = !p.onFoot && !p.boat
  const bring = driving && !p.blaze
  const q = releaseSite(g, bring)
  const held = bring && clear(g, q, true)
  // Unhook loads at the arrest site and keep a burning car where its
  // emergency responders can reach it. Never reissue or repair a vehicle.
  if (driving) {
    parkCurrent(g)
    if (held)
      Object.assign(g.parked.at(-1), q.car, {
        precinct: q.id,
        deck: false,
        under: false,
        bridge: null,
        lowerLevel: false,
      })
  }
  Object.assign(p, {
    damage: 0,
    finish: 0,
    blaze: null,
    loan: false,
    marked: false,
    beacon: false,
    unitLoan: false,
    courtesy: false,
    crewLoan: undefined,
    lowerLevel: false,
  })
  delete p.crew
  g.scout = null
  g.relocate(q, true)
  g.invincible = 2
  g.booking = { ...booking, id: q.id, held, at: g.clock }
}
export function heldCar(g, id) {
  return g.parked.find((c) => c.precinct === id)
}
export function visitBay(g, id) {
  const q = precincts[id]
  if (!q || !heldCar(g, id)) return false
  g.visitCity({ ...q, kind: 'precinct', name: q.name + ' · Impound' })
  return g.p.onFoot && distance(g.p, q) < 2
}
export function restorePrecinct(g, data, check) {
  const occupied = new Set()
  check(g.p.precinct == null)
  for (const c of g.parked) {
    if (c.precinct == null) continue
    const id = c.precinct,
      q = precincts[id]
    check(
      !data.run &&
        Number.isInteger(id) &&
        q &&
        !occupied.has(id) &&
        c.parked &&
        !c.deck &&
        !c.speed &&
        !c.boat &&
        c.cargoId == null &&
        c.extraction == null &&
        c.site == null &&
        c.breakdown == null &&
        c !== g.towed &&
        distance(c, q.car) < 0.1 &&
        Math.abs(c.a - q.a) < 0.001,
    )
    occupied.add(id)
  }
  const b = data.booking
  if (!b) return
  check(
    !data.run &&
      Number.isInteger(b.id) &&
      precincts[b.id] &&
      Number.isInteger(b.stars) &&
      b.stars >= 1 &&
      b.stars <= 6 &&
      Number.isFinite(b.at) &&
      b.at >= 0 &&
      b.at <= g.clock &&
      Number.isFinite(b.fine) &&
      b.fine >= 0 &&
      b.fine <= 200 &&
      typeof b.held === 'boolean',
  )
  g.booking = { ...b }
}
