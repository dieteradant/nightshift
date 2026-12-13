import { sameLevel, clearance, enterCar } from './access.js'
import { offset, moveLoad, lift } from './freight.js'
import { atBay, bays } from './service.js'
import { nearest, along } from './island.js'
import { earn } from './score.js'

export const wrecker = 17
export const drivingTow = (g) =>
  !g.contract && !g.p.boat && !g.p.onFoot && g.p.style === wrecker
const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)

// Each pickup uses an actual approach lane. Traffic queues behind the
// broken-down car until the driver gets it moving again.
function call(x, y, heading, style, street, pay) {
  const road = nearest({ x, y })
  const sign = Math.cos(road.a - heading) > 0 ? 1 : -1
  const car = along(road, road.len / 2 - sign * 50, sign * 19)
  if (sign < 0) car.a += Math.PI
  return {
    name: road.name,
    car: { ...car, style, damage: 100, speed: 0, parked: true, deck: false },
    bay: bays.find((b) => b.name === street),
    pay,
  }
}
export const breakdowns = [
  call(6711, 36825, Math.PI, 3, 'Wall St', 475),
  call(6207, 32024, -Math.PI / 2, 0, 'Reade St', 525),
  call(10592, 27128, Math.PI, 5, 'Grand St', 625),
]
export const nextCall = (g) =>
  breakdowns[(g.recoveries || 0) % breakdowns.length]
export const customer = (g) => g.parked.find((c) => c.breakdown != null)
export function towable(c) {
  return (
    c.parked &&
    !c.blaze &&
    !c.boat &&
    c.extraction == null &&
    c.site == null &&
    !c.boostTarget &&
    !c.marked &&
    !c.unitLoan &&
    !c.courtesy &&
    !c.loan &&
    c.crewLoan == null &&
    (c.style <= 9 || (c.style >= 11 && c.style <= 13))
  )
}
export function localCar(g, limit = 125) {
  const hook = offset(g.p, -21)
  let best
  for (const c of g.parked) {
    if (!towable(c) || !sameLevel(g.p, c)) continue
    const d = gap(hook, offset(c, lift.bar))
    if (d < limit) {
      best = c
      limit = d
    }
  }
  return best
}
export function aligned(p, c) {
  if (
    !c ||
    Math.cos(p.a - c.a) < Math.cos(lift.limit + 0.001) ||
    !sameLevel(p, c)
  )
    return false
  const pin = offset(c, lift.bar),
    hook = offset(p, -21)
  return (
    (gap(pin, hook) < 0.1 ||
      (Math.cos(p.a - c.a) >= 0.85 && gap(pin, hook) < 14)) &&
    Math.abs(
      (pin.x - hook.x) * Math.cos(c.a) + (pin.y - hook.y) * Math.sin(c.a),
    ) < 9
  )
}
export function towGoal(g) {
  if (!g.towed) return customer(g)
  return g.towed.breakdown != null ? nextCall(g).bay : g.bayRoute.at(-1)
}
export function dispatchTow(g, constrain) {
  const warn = (text) => {
    g.onEvent('button', text)
    return false
  }
  if (g.towed || g.hitched) return warn('Unhook your load first')
  if (
    g.contract ||
    g.heat ||
    g.exiting ||
    g.p.air ||
    g.clock < g.resetUntil ||
    g.shuttle ||
    g.ferry ||
    g.rescue ||
    g.boostRun ||
    g.taxi ||
    g.room?.to
  )
    return false
  if (
    g.parked.some((c) => c.style === wrecker && c.blaze) ||
    (drivingTow(g) && g.p.blaze)
  )
    return warn('Wait for the truck fire to go out')
  const job = nextCall(g)
  const existing = customer(g)
  const car = existing || { ...job.car, breakdown: breakdowns.indexOf(job) }
  const truck = {
    ...offset(car, 21 + lift.bar),
    deck: !!car.deck,
    style: wrecker,
    speed: 0,
    parked: true,
  }
  const blocked = (c) =>
    c !== car &&
    c.style !== wrecker &&
    sameLevel(car, c) &&
    [truck, car].some((q) =>
      [-14, 0, 14].some((d) => {
        const v = offset(q, d)
        return clearance(v.x, v.y, c) < 11
      }),
    )
  const q = { ...truck }
  if (
    !constrain(q) ||
    gap(q, truck) > 1 ||
    g.parked.some(blocked) ||
    (!g.p.onFoot && blocked(g.p)) ||
    g.traffic.some(blocked) ||
    g.police.some(blocked) ||
    g.responders.some(blocked)
  )
    return warn('Pickup blocked · Clear the lane first')
  const point = { ...truck, kind: 'tow', name: 'Roadside · ' + job.name }
  g.visitCity(point)
  if (!g.p.onFoot || gap(g.p, truck) > 1) return false
  // A single work truck is shared between calls, even after leaving it.
  g.parked = g.parked.filter((c) => c.style !== wrecker)
  if (!existing) g.parked.push(car)
  enterCar(g, truck)
  g.onEvent('checkpoint', 'Osprey · ' + job.name)
  return true
}
export function useLift(g, constrain) {
  if (!drivingTow(g) || g.exiting || g.resetUntil > g.clock) return false
  const p = g.p
  const warn = (text) => {
    g.onEvent('button', text)
    return false
  }
  if (p.air || p.speed > 7) return warn('Stop the truck first')
  if (g.towed) {
    const car = g.towed
    const bay = atBay(car)
    if (bay && g.heat) return warn('Lose the police first')
    g.towed = null
    if (bay && car.breakdown != null) {
      const { pay } = nextCall(g)
      g.parked.splice(g.parked.indexOf(car), 1)
      g.recoveries = (g.recoveries || 0) + 1
      earn(g, pay, 'Roadside')
      g.onEvent('delivery', 'Car recovered  +$' + pay + ' · J for next call')
    } else
      g.onEvent(
        'door',
        bay
          ? 'At Motor Works · Enter car for service'
          : 'Car released · Z to reconnect',
      )
    return true
  }
  const car = localCar(g)
  if (!car) return warn('Find a parked passenger car')
  if (!aligned(p, car))
    return warn('Line up behind the truck · Face the same way')
  if (!moveLoad(g, constrain, car, lift)) return warn('Make room for the lift')
  delete car.precinct
  g.towed = car
  g.findBay = false
  g.vitals.track = null
  g.onEvent('pickup', 'Lift locked · ' + towGoal(g).name)
  return true
}
export function restoreTow(g, data, check) {
  g.recoveries = data.recoveries ?? 0
  check(Number.isSafeInteger(g.recoveries) && g.recoveries >= 0)
  const customers = g.parked.filter((c) => c.breakdown != null)
  check(customers.length <= 1 && g.p.breakdown == null)
  for (const c of customers)
    check(
      !data.run &&
        c.breakdown === g.recoveries % breakdowns.length &&
        c.style === nextCall(g).car.style &&
        c.damage === 100 &&
        c.space == null &&
        towable(c) &&
        !c.speed,
    )
  const trucks = [...g.parked, ...(g.p.onFoot || g.p.boat ? [] : [g.p])].filter(
    (c) => c.style === wrecker,
  )
  check(trucks.length <= 1 && (!trucks.length || !data.run))
  if (data.towed == null) return
  const c = g.parked[data.towed]
  check(
    !data.run &&
      drivingTow(g) &&
      !g.p.air &&
      !g.hitched &&
      Number.isInteger(data.towed) &&
      c &&
      towable(c) &&
      !c.speed &&
      gap(offset(c, lift.bar), offset(g.p, -21)) < 0.01 &&
      Math.cos(c.a - g.p.a) >= Math.cos(lift.limit + 0.001),
  )
  g.towed = c
}
