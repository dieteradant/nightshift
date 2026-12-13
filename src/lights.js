import { along, span, station } from './island.js'
import { goodwill } from './reputation.js'
import { loadPower } from './powers.js'

const gate = (x, y, label) => ({ x, y, label, radius: 118, direct: true })
const speedGate = (at, low, high) => ({
  ...along(span, at, 50),
  at,
  low,
  high,
  label: high ? low + '–' + high + ' mph' : low + '+ mph',
  direct: true,
})
export const chapters = [
  {
    name: 'Live Wire',
    area: 'West Side',
    pay: 2000,
    style: 5,
    brief:
      'Carry the charge south from Columbus to Ninth. Stay above 40 mph to recharge. Slow traffic drains the battery. Each gate refills it.',
    ending:
      'The west side is lit. Flywheel leaves an armor vest in your locker.',
    perk: '50 armor',
    seconds: 58,
    start: { x: -35, y: -9350, a: Math.PI },
    steps: [
      gate(-35, -7070, 'South on Columbus'),
      gate(-35, -4850, 'Cross 58th'),
      gate(-35, -2800, 'South on Ninth'),
      gate(-35, -690, 'Pass 52nd'),
      gate(-35, 1420, 'Finish at 49th'),
    ],
  },
  {
    name: 'Switchboard',
    area: 'Midtown',
    pay: 3200,
    style: 3,
    brief:
      'Light six junctions in any order, then finish on Sixth Avenue. Each switch adds five seconds. Press X or tap the panel to change the guide.',
    ending:
      'All six signs are back on. Night Wire has arranged a spare life for every shift.',
    perk: 'One extra life',
    seconds: 75,
    start: { x: 2427, y: 2300, a: 0 },
    steps: [
      gate(2400, 1400, 'Seventh & 49th'),
      gate(1200, 1400, 'Eighth & 49th'),
      gate(1200, 0, 'Eighth & 51st'),
      gate(2400, 0, 'Seventh & 51st'),
      gate(3600, 0, 'Sixth & 51st'),
      gate(3600, 1400, 'Sixth & 49th'),
      gate(3600, 2800, 'Finish on Sixth'),
    ].map((g, i) => ({ ...g, direct: false, number: i + 1 })),
  },
  {
    name: 'Daybreak',
    area: 'Brooklyn Bridge',
    pay: 6000,
    style: 6,
    brief:
      'Match the speed on six of seven timing lines as you cross the bridge. Use nitro for the fast ones. One miss is allowed. Finish before time runs out.',
    ending:
      'The last timing light turns green. Both shores are connected. Breakwater leaves a jump kit in your starter car.',
    perk: 'Jump kit',
    seconds: 38,
    start: along(span, 150, 50),
    steps: [
      speedGate(1020, 60, 85),
      speedGate(2130, 95),
      speedGate(3370, 45, 70),
      speedGate(4550, 85),
      speedGate(5950, 55, 80),
      speedGate(7250, 100),
      speedGate(span.len - 200, 65, 90),
    ],
  },
].map((j, chapter) => ({ ...j, chapter }))

export function districtWins(file, id) {
  return [
    file.phones[id] && 'Phone',
    file.turf.records[id] && 'Race',
    file.bouts[id] && 'Bout',
  ].filter(Boolean)
}
export function readyChapter(file, id) {
  return (
    Number.isInteger(id) &&
    !!chapters[id] &&
    (!id || !!file.lights[id - 1]) &&
    [id * 2, id * 2 + 1].every((d) => districtWins(file, d).length)
  )
}

export function records(file, data) {
  file.lights = []
  for (const j of chapters) {
    const t = data?.[j.chapter]
    file.lights.push(
      readyChapter(file, j.chapter) &&
        Number.isSafeInteger(t) &&
        t > 0 &&
        t <= j.seconds * 100
        ? t
        : 0,
    )
  }
  return file
}

export function shiftRewards(game, file) {
  if (file.lights[0]) game.vitals.armor = 50
  if (file.lights[1]) game.vitals.lives = 4
  if (file.lights[2]) loadPower(game, 'jump')
}
export function settleChapter(file, run) {
  const { job, result: r } = run
  const old = file.lights[job.chapter]
  r.record = !old || r.elapsed < old
  r.first = !old
  if (r.record) file.lights[job.chapter] = r.elapsed
  r.reward = old ? job.pay / 2 : job.pay
  file.cash += r.reward
  r.gain = goodwill(file, job.chapter, old ? 1 : 2)
}

export function startLights(g) {
  const r = g.contract
  g.p.style = r.job.style
  r.lights =
    r.job.chapter === 0
      ? { charge: 6 }
      : r.job.chapter === 1
        ? { on: 0, target: 0 }
        : { misses: 0 }
}
export function timeLeft(r) {
  return (
    r.job.seconds +
    (r.overtime?.bonus ?? 0) -
    r.time -
    (r.job.chapter === 1 ? 5 * (6 - r.step) : 0)
  )
}
export function lightTarget(r) {
  return r.job.steps[r.job.chapter === 1 ? r.lights.target : r.step]
}

export function validLights(r) {
  const s = r.lights
  if (!r.started && (r.step || r.time)) return false
  if (!s || typeof s !== 'object' || Array.isArray(s)) return false
  if (r.job.chapter === 0)
    return Number.isFinite(s.charge) && s.charge > 0 && s.charge <= 6
  if (r.job.chapter === 2)
    return s.misses === 0 || (s.misses === 1 && r.step > 0)
  const remaining = switches(r)
  return (
    Number.isInteger(s.on) &&
    s.on >= 0 &&
    s.on < 64 &&
    remaining.length === 6 - r.step &&
    (r.step === 6 ? s.target === 6 : remaining.includes(s.target)) &&
    timeLeft(r) > 0
  )
}
export function switches(r) {
  return [0, 1, 2, 3, 4, 5].filter((i) => !(r.lights.on & (1 << i)))
}
export function cycleTarget(g, choice) {
  const r = g.contract
  if (r?.job.chapter !== 1 || r.result || r.step >= 5) return
  const options = switches(r)
  if (choice != null && !options.includes(choice)) return
  r.lights.target =
    choice ?? options[(options.indexOf(r.lights.target) + 1) % options.length]
  g.onEvent('checkpoint', lightTarget(r).label)
}
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export function pace(p, q) {
  const mph = Math.round(p.speed / 4)
  return mph < q.low ? 'Faster' : q.high && mph > q.high ? 'Slower' : 'On pace'
}

// An empty string ends the run successfully. Undefined keeps it live.
export function lightTick(g, dt) {
  const r = g.contract,
    { job, lights: s } = r,
    p = g.p,
    q = lightTarget(r)
  if (p.onFoot || p.boat) return 'Car abandoned'
  let message
  if (job.chapter === 0) {
    s.charge = Math.min(6, s.charge + dt * (p.speed >= 160 ? 0.65 : -1))
    if (s.charge <= 0) return 'Battery empty'
    if (distance(p, q) > q.radius) return
    s.charge = 6
    message = 'Battery full'
  } else if (job.chapter === 1) {
    if (r.step === 6) return distance(p, q) <= q.radius ? '' : undefined
    const left = switches(r)
    const hit = left.find(
      (i) => distance(p, job.steps[i]) <= job.steps[i].radius,
    )
    if (hit == null) return
    s.on |= 1 << hit
    s.target =
      switches(r).sort(
        (a, b) => distance(p, job.steps[a]) - distance(p, job.steps[b]),
      )[0] ?? 6
    message = 'Switch ' + (hit + 1) + ' lit  ·  +5s'
  } else {
    if (!p.deck) return 'Left the bridge'
    if (station(p) < q.at) return
    const result = pace(p, q)
    if (result !== 'On pace') {
      s.misses++
      if (s.misses > 1) return 'Two speed targets missed'
      message = 'Miss  ·  No misses left'
    } else message = 'On pace  ·  Nitro refilled'
  }
  if (r.step === job.steps.length - 1) return ''
  r.step++
  p.boost = 100
  g.onEvent('checkpoint', message)
}
