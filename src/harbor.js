import { docks } from './places.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const direction = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})
export const dwell = 3.5
export const berthRadius = 100
export const gateRadius = 196

// Keep the ferry slip to the side of the launch, leaving room for
// small boats to set off and reverse back to the same pier.
export const berth = (id) => ({
  ...docks[id].boat,
  x: docks[id].boat.x + 70 * docks[id].dir,
  y: docks[id].y + 140,
})

// Water routes use world coordinates. Round the joins in the channel,
// then tabulate distance along the curve for both the pilot and schedule.
function passage(from, to, ...marks) {
  const controls = [
    berth(from),
    ...marks.map(([x, y]) => ({ x, y })),
    berth(to),
  ]
  const samples = [],
    gates = []
  let length = 0
  function add(p) {
    if (samples.length) length += distance(samples.at(-1), p)
    samples.push({ ...p, s: length })
  }
  add(controls[0])
  for (let i = 1; i < controls.length - 1; i++) {
    const a = controls[i - 1],
      b = controls[i],
      c = controls[i + 1]
    const radius = Math.min(480, 0.35 * distance(a, b), 0.35 * distance(b, c))
    const entry = mix(b, a, radius / distance(a, b))
    const exit = mix(b, c, radius / distance(b, c))
    add(entry)
    for (let j = 1; j <= 16; j++) {
      const t = j / 16
      add(mix(mix(entry, b, t), mix(b, exit, t), t))
      if (j === 8) gates.push({ ...samples.at(-1), ferry: true })
    }
  }
  add(controls.at(-1))
  gates.push({ ...samples.at(-1), ferry: true, berth: true })
  const speed = 284,
    ramp = 1.6
  const duration = length / speed + ramp
  const pay = 5 * Math.round((100 + length / 44) / 5)
  return { from, to, length, speed, ramp, duration, pay, gates, samples }
}
export function sample(leg, s) {
  const pts = leg.samples
  let lo = 0,
    hi = pts.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (pts[mid].s < s) lo = mid
    else hi = mid
  }
  const a = pts[lo],
    b = pts[hi]
  const q = mix(a, b, Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))))
  return { ...q, a: direction(a, b) }
}
function line(code, name, color, legs) {
  return {
    code,
    name,
    color,
    legs,
    period: legs.reduce((t, l) => t + l.duration + dwell, 0),
  }
}
function thereAndBack(code, name, color, from, to, ...marks) {
  return line(code, name, color, [
    passage(from, to, ...marks),
    passage(to, from, ...marks.reverse()),
  ])
}
const channel = [
  [10600, 35900],
  [10970, 34490],
  [11620, 32900],
  [15560, 30050],
  [17080, 28100],
]
export const ferries = [
  line('F1', 'East River', '#68e4ff', [
    passage(5, 10, [9800, 36980], [10550, 36330]),
    passage(10, 11, [11400, 37100]),
    passage(11, 5, [10250, 38300]),
  ]),
  line('F2', 'Bridge loop', '#ffbe65', [
    passage(5, 6, [9810, 36990], ...channel),
    passage(
      6,
      10,
      [17450, 27950],
      [15800, 30400],
      [11920, 32900],
      [11020, 34480],
      [11380, 35200],
    ),
    passage(10, 5, [10430, 36650], [9800, 37020]),
  ]),
  line('F3', 'The Battery', '#d6a0ff', [
    passage(
      4,
      5,
      [3610, 40300],
      [5700, 41830],
      [7890, 41800],
      [9360, 39900],
      [9280, 37700],
    ),
    passage(5, 11, [9930, 37800]),
    passage(11, 4, [9370, 40830], [7280, 42300], [4850, 41700], [3200, 40170]),
  ]),
  line('F4', 'Hudson local', '#62f5bb', [
    passage(0, 1, [-5070, 8630], [-4770, 13500]),
    passage(1, 2, [-3520, 18050], [-2360, 20600]),
    passage(2, 3, [-1480, 24800], [-1200, 28900], [640, 31600], [1220, 33640]),
    passage(3, 2, [460, 33150], [-1460, 29200], [-1420, 24500]),
    passage(2, 1, [-2550, 21200], [-3850, 18400]),
    passage(1, 0, [-5340, 12500], [-5560, 8150]),
  ]),
  thereAndBack(
    'F5',
    'Upper West',
    '#ff91af',
    9,
    0,
    [-4980, -8300],
    [-5340, 2320],
    [-5710, 4820],
  ),
  line('F6', 'East express', '#a5baff', [
    passage(8, 7, [13020, -10400], [12370, -1370], [11410, 7650]),
    passage(7, 6, [11950, 12250], [15300, 17200], [17020, 22900]),
    passage(6, 7, [17620, 24000], [15700, 17400], [12450, 12000]),
    passage(7, 8, [11850, 6140], [13050, -4800], [13260, -13450]),
  ]),
]
export function cruise(leg, t) {
  const { length, ramp, speed, duration } = leg
  const edge = Math.max(0, Math.min(t, duration - t))
  const v = speed * Math.min(1, edge / ramp)
  const offset = edge < ramp ? edge * v * 0.5 : speed * (edge - ramp * 0.5)
  const s = t < duration / 2 ? offset : length - offset
  const q = sample(leg, s)
  // A short chord gives a smooth heading across the sampled fillets.
  q.a = direction(sample(leg, s - 30), sample(leg, s + 30))
  return { ...q, s, speed: v }
}
export function pose(line, index, elapsed) {
  const leg = line.legs[index]
  if (elapsed >= dwell) return cruise(leg, elapsed - dwell)
  const prior = line.legs[(index + line.legs.length - 1) % line.legs.length]
  const a = sample(prior, prior.length).a
  const q = sample(leg, 0),
    turn = q.a - a
  const t = Math.max(0, Math.min(1, (elapsed - 0.4) / (dwell - 0.8)))
  q.a = a + Math.atan2(Math.sin(turn), Math.cos(turn)) * t * t * (3 - 2 * t)
  return { ...q, speed: 0, s: 0 }
}
export function scheduled(id, time) {
  const line = ferries[id]
  let t = (time + (line.period * (id + 1)) / (ferries.length + 1)) % line.period
  for (const [i, l] of line.legs.entries()) {
    if (t < dwell + l.duration) return pose(line, i, t)
    t -= dwell + l.duration
  }
  return pose(line, 0, 0)
}

// A vessel gives way before crossing the player's path. Delay its schedule
// rather than moving its hull off the surveyed channel at a narrow bend.
export function trafficPose(g, id) {
  const q = scheduled(id, g.clock - (g.harbor?.[id]?.delay || 0))
  if (g.p.boat && g.harbor?.[id]?.waiting) q.speed = 0
  return q
}
export function tickHarbor(g, dt, prev) {
  const p = g.p
  if (!p.boat || g.contract) return
  if (!g.harbor) g.harbor = ferries.map(() => ({ delay: 0, waiting: false }))
  for (const [id, state] of g.harbor.entries()) {
    if (id === g.ferry?.line) continue
    const time = g.clock - state.delay
    let c = scheduled(id, time)
    if (distance(p, c) > 405) {
      state.waiting = false
      continue
    }
    const before = scheduled(id, time - dt)
    const gap = distance(c, p)
    const ahead = scheduled(id, time + 0.63)
    const wait =
      gap < distance(before, p) &&
      (gap < 135 ||
        distance(ahead, { x: p.x + p.vx * 0.57, y: p.y + p.vy * 0.57 }) < 148)
    if (wait) {
      state.delay += dt
      c = before
    }
    state.waiting = wait
    if (g.ferry?.ride) continue
    // Evaluate hull approach from both sides. A ship can always reverse
    // away from a tight berth even if it starts inside the buffer.
    const radius = g.ferry ? 91 : 76
    if (distance(c, p) < radius && distance(c, p) < distance(c, prev)) {
      if (p.speed > 45) g.onEvent('hit', 'Ferry crossing · Steer clear')
      Object.assign(p, {
        x: prev.x,
        y: prev.y,
        speed: 0,
        throttle: 0,
        vx: 0,
        vy: 0,
      })
    }
  }
}
