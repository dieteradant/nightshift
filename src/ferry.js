import {
  ferries,
  pose,
  sample,
  tickHarbor,
  berth,
  berthRadius,
  gateRadius,
  dwell,
} from './harbor.js'
import { docks, landing, helm, clearWater } from './places.js'
import { earn } from './score.js'
import { shuttleWarning } from './shuttle.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const loadingTime = 1.5,
  bonus = 350
export const passage = (f) => ferries[f.line].legs[f.leg]
export const destination = (f) => docks[passage(f).to]
export function ferryGoal(f) {
  const leg = passage(f)
  return leg.gates[f.gate]
}
export function localLeg(g, line) {
  const near = g.place
  const index = line.legs.findIndex((l) => docks[l.from] === near)
  return Math.max(0, index)
}
function updateBoat(p, q) {
  const { x, y, a, speed } = q
  Object.assign(p, {
    x,
    y,
    a,
    speed,
    throttle: speed,
    vx: speed * Math.sin(a),
    vy: -speed * Math.cos(a),
  })
}
export function boardFerry(g, id, ride) {
  const line = ferries[id]
  if (!line || g.ferry || g.shuttle || shuttleWarning(g)) return false
  const leg = localLeg(g, line)
  const dock = docks[line.legs[leg].from]
  g.visitCity(dock)
  if (!g.p.onFoot || distance(g.p, dock) > 1) return false
  g.scout = null
  const point = ride ? pose(line, leg, 0) : sample(line.legs[leg], 0)
  g.relocate(point, false)
  g.p.boat = true
  g.p.throttle = 0
  g.ferry = {
    line: id,
    leg,
    gate: 0,
    ride,
    age: 0,
    requested: false,
    loading: 0,
    served: 0,
    cash: 0,
    partial: false,
  }
  g.onEvent(
    'door',
    line.code +
      ' · ' +
      (ride ? 'F to request a stop' : 'Follow the buoys · Stop in the ring'),
  )
  return true
}
export function takeHelm(g) {
  const f = g.ferry
  if (!f?.ride) return false
  f.ride = f.requested = false
  f.partial = f.age > dwell
  f.age = 0
  g.onEvent(
    'checkpoint',
    f.partial
      ? 'At the helm · Fares start at the next pier'
      : 'At the helm · Follow the buoys',
  )
  return true
}
function disembark(g, dock) {
  g.relocate(dock, true)
  g.excursion = dock.name
  g.onEvent('door', 'Docked · ' + dock.name)
}
export function nearSlip(p) {
  const port = docks.find((d, id) => distance(p, berth(id)) <= berthRadius)
  if (port) return port
  const q = landing(p)
  if (q.best <= 205) return q.port
}
export function ferryAction(g) {
  const f = g.ferry
  if (f.ride) {
    if (f.age < dwell) return disembark(g, docks[passage(f).from])
    f.requested = !f.requested
    return g.onEvent(
      'button',
      f.requested
        ? 'Stop requested · ' + destination(f).name
        : 'Staying aboard',
    )
  }
  const port = nearSlip(g.p)
  if (!port || g.p.speed > 20)
    return g.onEvent('button', 'Stop at a pier to leave the ferry')
  disembark(g, port)
}
function next(f) {
  f.leg = (f.leg + 1) % ferries[f.line].legs.length
  f.age = f.loading = f.gate = 0
}
function deliver(g, f, leg) {
  const port = docks[leg.to]
  if (f.partial) {
    f.partial = false
    next(f)
    return g.onEvent('door', port.name + ' · Paid service begins')
  }
  const done = ++f.served === ferries[f.line].legs.length
  const pay = leg.pay + (done ? bonus : 0)
  f.cash += pay
  g.crossings++
  if (done) {
    g.relocate(port, true)
    g.excursion = port.name
  } else next(f)
  earn(g, pay, 'Ferry service')
  g.onEvent(
    'delivery',
    done ? 'Loop complete · +$' + f.cash + ' total' : port.name + ' · +$' + pay,
  )
}
// Each boat uses the same channel and clock as its visible counterpart.
// The active line is replaced by the player's ferry during service.
export function tickFerry(g, dt, keys) {
  const f = g.ferry,
    leg = passage(f),
    p = g.p
  if (f.ride) {
    if (f.age < dwell && f.age + dt >= dwell) g.onEvent('ship')
    f.age += dt
    if (f.age >= dwell + leg.duration) {
      if (f.requested) return disembark(g, docks[leg.to])
      next(f)
      g.onEvent('door', docks[leg.to].name + ' · Gangway open')
    }
    const q = pose(ferries[f.line], f.leg, f.age)
    updateBoat(p, q)
    tickHarbor(g, dt, p)
    f.gate = passage(f).gates.findIndex((mark) => mark.s >= q.s)
    return
  }
  const { x, y } = p
  helm(p, dt, keys, true)
  tickHarbor(g, dt, { x, y })
  const target = ferryGoal(f),
    gap = distance(target, p)
  if (!target.berth) {
    if (gap <= gateRadius) {
      f.gate++
      g.onEvent(
        'checkpoint',
        ferryGoal(f).berth
          ? 'Approach · ' + destination(f).name
          : 'Buoy ' + f.gate + ' · ' + destination(f).name,
      )
    }
  } else {
    f.loading = gap <= berthRadius && p.speed < 20 ? f.loading + dt : 0
    if (f.loading >= loadingTime) deliver(g, f, leg)
  }
}
export function restoreFerry(g, data, check) {
  if (data.harbor != null) {
    check(
      Array.isArray(data.harbor) &&
        data.harbor.length === ferries.length &&
        data.harbor.every(
          (o) =>
            o &&
            Number.isFinite(o.delay) &&
            o.delay >= 0 &&
            o.delay <= g.clock + 0.001 &&
            typeof o.waiting === 'boolean',
        ),
    )
    g.harbor = data.harbor.map((c) => ({ ...c }))
  }
  const f = data.ferry
  if (!f) return
  check(
    g.p.boat &&
      !g.p.deck &&
      !g.p.onFoot &&
      !g.heat &&
      !g.findBay &&
      data.back &&
      !data.shuttle &&
      !data.taxi &&
      !data.room &&
      !data.run &&
      !data.boostRun &&
      !data.rescue &&
      !data.getaway &&
      Number.isInteger(f.line) &&
      ferries[f.line] &&
      Number.isInteger(f.leg) &&
      passage(f),
  )
  const leg = passage(f)
  check(
    Number.isInteger(f.gate) &&
      ferryGoal(f) &&
      Number.isInteger(f.served) &&
      f.served >= 0 &&
      f.served < ferries[f.line].legs.length &&
      [f.ride, f.requested, f.partial].every((v) => typeof v === 'boolean') &&
      Number.isFinite(f.age) &&
      f.age >= 0 &&
      f.age < leg.duration + dwell &&
      Number.isFinite(f.loading) &&
      f.loading >= 0 &&
      f.loading < loadingTime &&
      (!f.loading || ferryGoal(f).berth) &&
      clearWater(g.p, 60),
  )
  const legs = ferries[f.line].legs
  let total = 0
  for (let i = 1; i <= f.served; i++)
    total += legs[(f.leg - i + legs.length) % legs.length].pay
  check(f.cash === total)
  if (f.ride) {
    const q = pose(ferries[f.line], f.leg, f.age)
    check(
      !f.partial &&
        !f.served &&
        !f.loading &&
        distance(q, g.p) < 1 &&
        f.gate === leg.gates.findIndex((mark) => mark.s >= q.s),
    )
  } else check(!f.requested && !f.age && (!f.partial || !f.served))
  g.ferry = { ...f }
}
export function endFerry(g) {
  if (g.ferry) disembark(g, docks[passage(g.ferry).from])
}
