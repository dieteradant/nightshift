import { clearance, sameLevel } from './access.js'
import { bridgeLevel } from './terrain.js'

export const hauler = 16
export const carrier = {
  color: '#ffc465',
  mark: 'M1 4h18v14H1zM21 7h6l4 6v5H21z M5 19h6v5H5z M22 19h6v5h-6z',
}
const hitch = 21,
  drawbar = 35,
  wheelbase = 53
const trailerRig = {
  bar: drawbar,
  axle: wheelbase,
  limit: 1.19,
  width: 12,
  length: 32,
  samples: [-22, -7, 7, 22],
}
export const lift = {
  bar: 35,
  axle: 49,
  limit: 1.05,
  width: 10,
  length: 24,
  samples: [-14, 0, 14],
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
export const offset = (p, d) => ({
  x: p.x + d * Math.sin(p.a),
  y: p.y - d * Math.cos(p.a),
  a: p.a,
})
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

function load(freight, name, area, seconds, pay, points) {
  const steps = points.map(([x, y, label]) => ({ x, y, label, direct: true }))
  const start = steps[0]
  start.a = heading(start, steps[1])
  start.label = 'Reverse to hitch • S / ↓'
  const bay = steps.at(-1)
  bay.a = heading(steps.at(-2), bay)
  // The target on the radar is where the cab will stop.
  const stop = offset(bay, hitch + drawbar)
  steps[steps.length - 1] = { ...stop, direct: true, label: bay.label }
  return {
    freight,
    name,
    area,
    seconds,
    pay,
    start,
    bay,
    steps,
    brief:
      'Reverse straight to couple. Take wide turns and park the trailer inside the striped bay. Hold Shift for low gear.',
  }
}

export const loads = [
  load(0, 'Stage lights', 'Sixth Avenue', 65, 650, [
    [3626, 3820],
    [3626, 2190, 'North on Sixth'],
    [3626, 977, 'Park north • Sixth'],
  ]),
  load(1, 'Market crates', 'Lower East Side', 95, 1000, [
    [11225, 25353],
    [10063, 25518, 'Left on Orchard'],
    [10198, 26415, 'Left on Delancey'],
    [11016, 26271, 'Park east • Delancey'],
  ]),
  load(2, 'Cold storage', 'Seaport', 100, 1350, [
    [7461, 38010],
    [7706, 37158, 'Left on Wall'],
    [7394, 37087, 'Right on Pearl'],
    [7470, 36684, 'Left on Pine'],
    [7150, 36670, 'Park west • Pine'],
  ]),
]

export function trailerAtStart(job) {
  return { ...offset(job.start, -(hitch + drawbar + 65)), deck: false }
}

// Keep the fifth wheel fixed to the tractor. The bogie can roll along the
// trailer axis, but cannot slip sideways. In reverse this amplifies small
// steering inputs, so limit the articulation before the cab folds into it.
export function follow(p, t, rig = trailerRig) {
  const pin = offset(p, -hitch)
  const axle = offset(t, rig.bar - rig.axle)
  const a = heading(axle, pin)
  const bend = angle(a, p.a)
  pin.a = p.a + Math.max(-rig.limit, Math.min(rig.limit, bend))
  return {
    ...offset(pin, -rig.bar),
    deck: !!t.deck,
    bridge: t.bridge,
    under: t.under,
  }
}
export const sections = (t) => [-10, 10].map((d) => ({ ...t, ...offset(t, d) }))

function gap(t, c, rig) {
  let min = Infinity
  for (const d of rig.samples) {
    const q = offset(t, d)
    min = Math.min(min, clearance(q.x, q.y, c))
  }
  return min
}
export function moveLoad(
  g,
  constrain,
  t = g.contract.trailer,
  rig = trailerRig,
) {
  const p = g.p
  const next = follow(p, t, rig)
  const { x, y } = next
  bridgeLevel(next)
  if (
    !constrain(next, rig.width, rig.length) ||
    Math.hypot(next.x - x, next.y - y) > 0.001
  ) {
    g.strike(x, y, p.speed)
    return false
  }
  for (const cars of [g.parked, g.police, g.responders, g.traffic]) {
    for (const c of cars) {
      if (
        c === t ||
        Math.abs(x - c.x) > 68 ||
        Math.abs(y - c.y) > 68 ||
        !sameLevel(next, c)
      )
        continue
      const separation = gap(next, c, rig)
      if (separation < rig.width - 0.5 && separation < gap(t, c, rig) - 1e-6) {
        g.strike(x, y, p.speed, !!c.speed)
        return false
      }
    }
  }
  Object.assign(t, next)
  return true
}
export function inBay(run) {
  const {
    trailer: t,
    job: { bay: b },
  } = run
  const dx = t.x - b.x,
    dy = t.y - b.y
  return (
    !t.deck &&
    Math.abs(angle(t.a, b.a)) < 0.32 &&
    Math.abs(dx * Math.cos(b.a) + dy * Math.sin(b.a)) < 21 &&
    Math.abs(dx * Math.sin(b.a) - dy * Math.cos(b.a)) < 31
  )
}
export function freightTick(g, dt) {
  const r = g.contract,
    p = g.p,
    t = r.trailer
  if (!r.step) {
    if (distance(offset(p, -hitch), offset(t, drawbar)) <= 6) {
      Object.assign(p, offset(t, hitch + drawbar), {
        speed: 0,
        vx: 0,
        vy: 0,
        braking: true,
      })
      r.step++
      g.onEvent('pickup', 'Trailer locked  ·  Pull forward')
    }
    return
  }
  const q = r.job.steps[r.step]
  if (r.step < r.job.steps.length - 1) {
    if (!p.deck && distance(p, q) < 78) {
      r.step++
      g.onEvent('checkpoint', r.job.steps[r.step].label)
    }
    return
  }
  r.dwell = p.speed < 7 && inBay(r) ? (r.dwell || 0) + dt : 0
  return r.dwell >= 0.6
}
export function freightPrompt(g) {
  const r = g.contract,
    t = r.trailer,
    p = g.p
  if (!r.step) return r.job.start.label
  if (r.dwell) return 'Unloading • Stay still'
  if (Math.abs(angle(t.a, p.a)) > 1.08) return 'Straighten • Pull forward'
  const q = r.job.steps[r.step]
  if (q === r.job.steps.at(-1) && distance(q, p) < 190) {
    if (inBay(r)) return 'Brake • Hold still'
    const d = (q.x - p.x) * Math.sin(q.a) - (q.y - p.y) * Math.cos(q.a)
    return d < -28 ? 'Reverse into bay' : 'Align trailer • Striped bay'
  }
  return q.label
}
export function freightPay(file, job) {
  return file.freight[job.freight] ? Math.ceil(job.pay / 2) : job.pay
}
export function settleLoad(file, r) {
  const { result, job } = r
  const best = file.freight[job.freight]
  result.bonus = r.hits ? 0 : 250
  result.reward = freightPay(file, job) + result.bonus
  file.cash += result.reward
  result.record = !best || result.elapsed < best
  if (result.record) file.freight[job.freight] = result.elapsed
}

export function validLoad(r, p) {
  const t = r.trailer
  if (
    !t ||
    ![t.x, t.y, t.a, r.dwell].every(Number.isFinite) ||
    typeof t.deck !== 'boolean' ||
    p.style !== hauler ||
    p.onFoot ||
    p.boat ||
    p.air ||
    r.dwell < 0 ||
    r.dwell >= 0.6 ||
    r.hits < 0
  )
    return false
  if (r.dwell && (r.step !== r.job.steps.length - 1 || !inBay(r))) return false
  if (!r.step)
    return (
      distance(t, trailerAtStart(r.job)) < 0.01 &&
      t.a === r.job.start.a &&
      !t.deck &&
      distance(p, r.job.start) < 70
    )
  return (
    distance(offset(p, -hitch), offset(t, drawbar)) < 0.01 &&
    Math.abs(angle(t.a, p.a)) < 1.191
  )
}

// Clear vehicles already queued in the loading lane at shift change.
// Cross traffic and cars entering the route after departure stay live.
export function loadingLane(job, c) {
  if (job.freight === 0)
    return c.vertical && c.axis === 3600 && c.d < 0 && c.side < 42
  return job.steps.slice(1).some((b, i) => {
    const a = job.steps[i],
      dx = b.x - a.x,
      dy = b.y - a.y
    const k = Math.max(
      0,
      Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy)),
    )
    return Math.hypot(c.x - a.x - k * dx, c.y - a.y - k * dy) < 330
  })
}
