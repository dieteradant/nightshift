import { clearance, sameLevel } from './access.js'
import { hauler, offset, moveLoad, inBay } from './freight.js'
import { earn } from './score.js'

function yard(id, name, x, y, pay) {
  const cab = {
    x,
    y,
    a: 0,
    deck: false,
    style: hauler,
    speed: 0,
    parked: true,
    cabId: id,
  }
  const cargo = {
    ...offset(cab, -105),
    deck: false,
    style: hauler,
    speed: 0,
    parked: true,
    cargoId: id,
    origin: id,
  }
  const bay = { x, y: y + 300, a: 0, yardBay: true }
  return { id, name, kind: 'yard', x: x + 22, y, a: 0, cab, cargo, bay, pay }
}
// IDs belong to the save format. A trailer can change cabs and depots.
export const yards = [
  yard(0, 'Ninth & 44th', 75, 5110, 450),
  yard(1, 'Ninth & 51st', 75, 210, 675),
  yard(2, 'Sixth & 55th', 3675, -2590, 850),
]
const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export const freeTruck = (g) =>
  !g.contract && !g.p.boat && !g.p.onFoot && g.p.style === hauler

// Do not materialize a cab on a player or car parked at the curb.
function spaceForRig(g, y) {
  const busy = (c) =>
    sameLevel(y.cab, c) &&
    Math.abs(c.x - y.cab.x) < 25 &&
    (Math.abs(c.y - y.y) < 55 || Math.abs(c.y - y.cargo.y) < 63)
  if (g.p.onFoot) {
    if ([y.cab, y.cargo].some((v) => clearance(g.p.x, g.p.y, v) < 5))
      return false
  } else if (busy(g.p)) return false
  return !g.parked.some(busy) && !g.traffic.some(busy)
}

export function stageYards(g) {
  if (g.contract || g.match || g.p.boat || g.room) return
  for (const y of yards) {
    if (
      Math.abs(y.x - g.p.x) > 600 ||
      Math.abs(y.y - g.p.y) > 600 ||
      g.parked.some((c) => c.cargoId === y.id)
    )
      continue
    if (!spaceForRig(g, y)) continue
    g.parked.push({ ...y.cab }, { ...y.cargo })
  }
}

export function nearestCargo(g, limit = Infinity) {
  let best = null
  for (const c of g.parked) {
    if (c.cargoId == null || !sameLevel(g.p, c)) continue
    const d = gap(g.p, c)
    if (d < limit) {
      best = c
      limit = d
    }
  }
  return best
}
export function readyToHitch(p, t) {
  if (!t || !sameLevel(p, t) || Math.cos(p.a - t.a) < 0.82) return false
  const pin = offset(t, 35),
    rear = offset(p, -21)
  return (
    gap(pin, rear) < 17 &&
    Math.abs(
      (pin.x - rear.x) * Math.cos(t.a) + (pin.y - rear.y) * Math.sin(t.a),
    ) < 10
  )
}
export const destination = (t) => yards[(t.origin + 1) % yards.length]
export function deliveryBay(t) {
  const y = destination(t)
  return { ...y.bay, a: Math.cos(t.a) < 0 ? Math.PI : 0 }
}
export const parkedInBay = (t) =>
  inBay({ job: { bay: deliveryBay(t) }, trailer: t })

export function useHitch(g, constrain) {
  if (!freeTruck(g) || g.exiting || g.resetUntil > g.clock) return false
  const p = g.p
  const warn = (text) => {
    g.onEvent('button', text)
    return false
  }
  if (p.air || p.speed > 7) return warn('Stop the truck first')
  if (g.hitched) {
    const t = g.hitched
    g.hitched = null
    if (parkedInBay(t)) {
      const pay = yards[t.origin].pay
      t.origin = destination(t).id
      earn(g, pay, 'Freight')
      g.onEvent('delivery', 'Freight delivered  +$' + pay)
    } else g.onEvent('door', 'Trailer parked · Z to reconnect')
    return true
  }
  const t = nearestCargo(g)
  if (!t) return warn('Find a trailer at a freight stop')
  if (!readyToHitch(p, t)) return warn('Back up to the gold pin')
  if (!moveLoad(g, constrain, t)) return warn('Clear space for the trailer')
  g.hitched = t
  g.findBay = false
  g.vitals.track = null
  g.onEvent('pickup', 'Trailer locked · ' + destination(t).name)
  return true
}

// Visit a cab where it was actually left. Reach a clear door without moving
// the truck, its load, or any of the player's parked vehicles.
export function findTruck(g, constrain) {
  if (freeTruck(g)) return g.onEvent('button', 'Already driving a Mastodon')
  const choices = yards.map(
    (y) => g.parked.find((c) => c.cabId === y.id) ?? y.cab,
  )
  // Prefer an available pair over a tractor left across town from its load.
  const paired = (c) =>
    !g.parked.some((t) => t.cargoId === c.cabId) ||
    g.parked.some(
      (t) => t.cargoId != null && sameLevel(t, c) && gap(t, c) < 150,
    )
  choices.sort((a, b) => Number(paired(b)) - Number(paired(a)))
  for (const c of choices) {
    if (c.blaze || c.damage >= 100) continue
    const site = yards[c.cabId]
    if (c === site.cab && !spaceForRig(g, site)) continue
    for (const d of [22, -22]) {
      const q = {
        x: c.x + d * Math.cos(c.a),
        y: c.y + d * Math.sin(c.a),
        a: c.a,
        deck: !!c.deck,
        kind: 'yard',
        name: 'Mastodon · F to enter',
      }
      const point = { ...q }
      if (!constrain(point, 4, 4) || gap(q, point) > 2) continue
      const blocked = (v) => sameLevel(q, v) && clearance(q.x, q.y, v) < 6
      if (
        g.parked.some(blocked) ||
        g.traffic.some(blocked) ||
        (!g.p.onFoot && blocked(g.p))
      )
        continue
      g.visitCity(q)
      return
    }
  }
  g.onEvent('button', 'No free truck doors')
}

export function restoreYards(g, data, check) {
  if (!data.run && freeTruck(g)) check(g.p.cabId != null)
  const cabs = new Set(),
    boxes = new Set()
  const valid = (i) => Number.isInteger(i) && !!yards[i]
  for (const c of [g.p, ...g.parked]) {
    if (c.cargoId == null && c.cabId == null) {
      check(c === g.p || c.style !== hauler)
      continue
    }
    check(
      !data.run &&
        c.style === hauler &&
        !c.onFoot &&
        !c.boat &&
        c.space == null &&
        c.site == null &&
        !c.unitLoan &&
        !c.courtesy &&
        !c.loan &&
        c.crewLoan == null &&
        (c === g.p || c.parked),
    )
    if (c.cargoId != null) {
      check(
        c !== g.p &&
          c.cabId == null &&
          valid(c.cargoId) &&
          valid(c.origin) &&
          !boxes.has(c.cargoId) &&
          !c.blaze &&
          !c.speed &&
          typeof c.deck === 'boolean',
      )
      boxes.add(c.cargoId)
    } else {
      check(valid(c.cabId) && !cabs.has(c.cabId))
      cabs.add(c.cabId)
    }
  }
  check(cabs.size === boxes.size && [...cabs].every((i) => boxes.has(i)))
  if (data.hitched != null) {
    const t = g.parked.find((c) => c.cargoId === data.hitched)
    check(
      freeTruck(g) &&
        t &&
        !g.p.air &&
        gap(offset(t, 35), offset(g.p, -21)) < 0.01 &&
        Math.cos(g.p.a - t.a) >= Math.cos(1.191),
    )
    g.hitched = t
  }
}

// A smooth taper takes the outer northbound lane around the loading strip.
// Its widest offset still leaves more than one car width to the inner lane.
export function passYard(c) {
  if (c.axis !== 0 && c.axis !== 3600) return
  let shift = 0,
    slope = 0
  for (const y of yards) {
    if (y.cab.x - 75 !== c.axis) continue
    const dy = c.y - (y.y + 150)
    const u = Math.max(0, Math.min(1, (Math.abs(dy) - 220) / 125))
    if (u === 1) continue
    shift = -17 * (1 - u * u * (3 - 2 * u))
    slope = (17 * 6 * u * (1 - u) * Math.sign(dy)) / 125
    break
  }
  c.yardOffset = shift
  c.x = c.axis + c.side + shift
  c.a = -Math.atan(slope)
}
