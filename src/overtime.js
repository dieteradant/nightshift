import { nearest } from './island.js'
import { sameLevel } from './access.js'
import { loadPower } from './powers.js'

export const arcade = {
  color: '#ffcd63',
  mark: 'M1 3h12l8 10-8 10H1l8-10ZM17 3h7l8 10-8 10h-7l8-10Z',
}
export const chips = {
  coin: { color: '#61ffda', label: 'Collect 100 pts', value: 100 },
  fast: { color: '#ffca5b', label: '45+ mph • 250 pts', value: 250 },
  clock: { color: '#8cc8ff', label: 'Add 5s and refill nitro' },
}
export const chainWindow = 4
function stage(
  name,
  area,
  style,
  line,
  seconds,
  quota,
  pay,
  brief,
  start,
  exit,
  points,
) {
  const spot = ([x, y]) => ({
    x,
    y,
    ...(y > 20000 ? { road: nearest({ x, y }) } : {}),
  })
  return {
    name,
    area,
    style,
    line,
    seconds,
    quota,
    pay,
    brief,
    start: { x: start[0], y: start[1], a: start[2] },
    steps: [
      { label: 'Pass, jump or drift' },
      { ...spot(exit), label: exit[2], radius: 85 },
    ],
    chips: points.map(([x, y, type = 'coin']) => ({
      ...spot([x, y]),
      type,
      label: chips[type].label,
      radius: 62,
    })),
  }
}

// The order is a suggested line. Every pickup is live from the start.
// Keep spare chips off that line so missing a speed target is recoverable.
export const stages = [
  stage(
    'Bright Lights',
    'Midtown',
    3,
    9,
    42,
    1500,
    1200,
    'Head north on Sixth. Cut across to Seventh for extra chips or bank your points at 56th.',
    [3632, 2510, 0],
    [3632, -3500, 'Finish at 56th'],
    [
      [3632, 2200],
      [3632, 1630],
      [3632, 980, 'fast'],
      [3632, 450],
      [3632, -230, 'clock'],
      [3632, -890],
      [3632, -1560, 'fast'],
      [3632, -2220],
      [3632, -2850],
      [3010, 1390, 'fast'],
      [2418, 980],
      [2418, 110, 'clock'],
      [2418, -800],
      [2418, -1640, 'fast'],
      [2420, -2370],
      [3000, -2810],
    ],
  ),
  stage(
    'East River Rush',
    'Lower East Side',
    11,
    11,
    38,
    2600,
    2100,
    'Follow South Street northeast along the river. Take the bend toward the waterfront finish or circle inland for extra points.',
    [10035, 33150, 0.808],
    [13655, 29730, 'Finish on South St'],
    [
      [10262, 32923],
      [10544, 32653, 'fast'],
      [10854, 32355],
      [11140, 32082],
      [11400, 31831, 'clock'],
      [11683, 31563],
      [11964, 31295, 'fast'],
      [12296, 30980],
      [12670, 30642],
      [13000, 30340, 'fast'],
      [13310, 30056],
      [10334, 32389],
      [10720, 32005, 'fast'],
      [11458, 31150, 'clock'],
      [12310, 30098],
    ],
  ),
  stage(
    'Double Take',
    'DUMBO',
    12,
    14,
    48,
    3500,
    3200,
    'Go west on Front, right on Pearl and right again on Water. The finish is back east near the river.',
    [16755, 33235, -2.1],
    [16795, 32789, 'Finish on Water St'],
    [
      [16485, 33387],
      [16190, 33565, 'fast'],
      [15850, 33762],
      [15570, 33920],
      [15250, 34105, 'clock'],
      [14917, 34317],
      [14769, 33964],
      [15072, 33807],
      [15277, 33694, 'fast'],
      [15422, 33603],
      [15599, 33505, 'clock'],
      [15755, 33367],
      [16110, 33159, 'fast'],
      [16410, 32990],
      [14145, 34740],
      [13750, 34998],
      [13800, 34523, 'fast'],
      [13510, 34690],
    ],
  ),
].map((job, stage) => ({ ...job, stage }))

export function arcadeRecords(saved) {
  const best = []
  for (const job of stages) {
    const b = saved?.[job.stage]
    best.push(
      (!job.stage || best.at(-1)) && Number.isSafeInteger(b) && b >= job.quota
        ? b
        : 0,
    )
  }
  return best
}
export function readyStage(file, id) {
  return Number.isInteger(id) && !!stages[id] && (!id || !!file.arcade[id - 1])
}
export function startOvertime(g) {
  const r = g.contract
  g.p.style = r.job.style
  loadPower(g, 'jump')
  r.overtime = {
    score: 0,
    combo: 0,
    peak: 0,
    remaining: 0,
    bonus: 0,
    mask: 0,
    guide: 0,
    passes: 0,
    stunts: 0,
    delay: 0,
    impacts: 0,
  }
}
export const collected = (s, i) => !!(s.mask & (1 << i))
export function overtimeGoal(r) {
  return r.step
    ? r.job.steps[1]
    : collected(r.overtime, r.overtime.guide)
      ? r.job.steps[0]
      : r.job.chips[r.overtime.guide]
}
export function nextChip(g, manual = false) {
  const r = g.contract
  if (!r?.overtime || r.result || r.step) return
  const s = r.overtime
  for (let n = 1; n <= r.job.chips.length; n++) {
    const i = (s.guide + n) % r.job.chips.length
    if (!collected(s, i)) {
      s.guide = i
      if (manual) g.onEvent('checkpoint', overtimeGoal(r).label)
      return
    }
  }
}
function bank(g, base, label) {
  const r = g.contract,
    s = r.overtime
  s.combo = Math.min(5, s.combo + 1)
  s.peak = Math.max(s.peak, s.combo)
  s.remaining = chainWindow
  const amount = base * s.combo
  s.score += amount
  g.scoreFlash = { label, points: amount, until: g.clock + 1.35 }
  if (!r.step && s.score >= r.job.quota) {
    r.step = 1
    g.onEvent('checkpoint', 'Finish open • ' + r.job.steps[1].label)
  } else g.onEvent('pickup')
}
export function styleScore(g, base, label) {
  if (g.contract.hits !== g.contract.overtime.impacts) return
  g.contract.overtime.stunts++
  bank(g, base, label)
}

// Start a pass ahead of the front bumper. Keep the same car in sight
// through the overlap and award points only once our rear bumper clears.
function pass(g, dt) {
  const { p, contract: r } = g,
    s = r.overtime
  s.delay = Math.max(0, s.delay - dt)
  if (
    s.delay ||
    p.air ||
    p.speed < 140 ||
    g.invincible > 0 ||
    g.clock - g.lastPedestrianHit < 1
  ) {
    r.passing = null
    return
  }
  const dx = Math.sin(p.a),
    dy = -Math.cos(p.a)
  const forward = p.vx * dx + p.vy * dy
  if (forward < 140) {
    r.passing = null
    return
  }
  function relative(c) {
    const x = c.x - p.x,
      y = c.y - p.y
    if (Math.abs(x) > 115 || Math.abs(y) > 115 || !sameLevel(p, c) || c.air > 0)
      return
    const aligned = Math.cos(c.a - p.a)
    if (Math.abs(aligned) < 0.9 || forward - c.speed * aligned < 55) return
    return { ahead: x * dx + y * dy, side: x * dy - y * dx }
  }
  if (r.passing) {
    const track = r.passing
    const pos = relative(track.car)
    track.left -= dt
    if (
      !pos ||
      track.left <= 0 ||
      pos.ahead > 102 ||
      pos.side * track.side < 23 ||
      pos.side * track.side > 62 ||
      !g.traffic.includes(track.car)
    ) {
      r.passing = null
      return
    }
    if (Math.abs(pos.ahead) < 9 && Math.abs(pos.side) <= 47) track.close = true
    if (pos.ahead < -49) {
      r.passing = null
      if (track.close) {
        s.passes++
        s.delay = 0.65
        bank(g, 150, 'Clean pass')
      }
    }
    return
  }
  for (const car of g.traffic) {
    const pos = relative(car)
    if (
      pos &&
      pos.ahead >= 49 &&
      pos.ahead <= 90 &&
      Math.abs(pos.side) >= 23 &&
      Math.abs(pos.side) <= 62
    ) {
      r.passing = { car, side: Math.sign(pos.side), left: 2, close: false }
      break
    }
  }
}
export function overtimeTick(g, dt) {
  const { p, contract: r } = g,
    s = r.overtime
  if (p.boat || p.onFoot) return 'Car abandoned'
  if (s.impacts !== r.hits || g.lastPedestrianHit === g.clock) {
    s.remaining = 0
    s.impacts = r.hits
    r.passing = null
  }
  s.remaining = Math.max(0, s.remaining - dt)
  if (!s.remaining) s.combo = 0
  pass(g, dt)
  if (p.deck || p.under || p.air > 12) return
  for (const [i, q] of r.job.chips.entries()) {
    if (collected(s, i) || Math.hypot(p.x - q.x, p.y - q.y) > q.radius) continue
    if (q.type === 'fast' && p.speed < 180) continue
    s.mask |= 1 << i
    if (q.type === 'clock') {
      s.bonus += 5
      p.boost = 100
      g.onEvent('checkpoint', '+5s • Nitro full')
    } else
      bank(g, chips[q.type].value, q.type === 'fast' ? 'Speed chip' : 'Chip')
    if (!r.step && s.guide === i) nextChip(g)
  }
  const exit = r.job.steps[1]
  if (r.step && !p.air && Math.hypot(p.x - exit.x, p.y - exit.y) <= exit.radius)
    return ''
}
export function settleOvertime(file, r) {
  const { job, overtime: s, result } = r
  const old = file.arcade[job.stage]
  result.record = s.score > old
  result.first = !old
  if (result.record) file.arcade[job.stage] = s.score
  result.extra = Math.min(job.pay, Math.floor((s.score - job.quota) / 100) * 25)
  result.reward = (old ? job.pay / 2 : job.pay) + result.extra
  file.cash += result.reward
}

// A saved pass refers to a traffic slot, never to the cyclic lane graph.
export function saveOvertime(g) {
  const r = g.contract
  if (!r?.overtime) return
  const track = r.passing
  let pass
  if (track) {
    const { car, ...state } = track
    const street = !!car.segment
    const index = g.traffic.filter((c) => !!c.segment === street).indexOf(car)
    if (index >= 0) pass = { ...state, street, index }
  }
  return { id: r.job.stage, stats: { ...r.overtime }, pass }
}
export function restoreOvertime(g, saved, gridCount, check) {
  const r = g.contract,
    { stats: s, pass } = saved
  const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
  const timer = (n, max) => Number.isFinite(n) && n >= 0 && n <= max
  const { job } = r
  check(
    s &&
      integer(s.guide, job.chips.length - 1) &&
      integer(s.mask, (1 << job.chips.length) - 1) &&
      integer(s.score, 1000000) &&
      integer(s.combo, 5) &&
      integer(s.peak, 5) &&
      s.peak >= s.combo &&
      timer(s.remaining, chainWindow) &&
      !!s.remaining === !!s.combo &&
      integer(s.passes, 150) &&
      integer(s.stunts, 500) &&
      timer(s.delay, 0.65) &&
      s.impacts === r.hits &&
      integer(r.hits, 500),
  )
  let bonus = 0,
    minScore = 0
  job.chips.forEach((q, i) => {
    if (!collected(s, i)) return
    if (q.type === 'clock') bonus += 5
    else minScore += chips[q.type].value
  })
  minScore += 150 * s.passes
  check(
    bonus === s.bonus &&
      r.time < job.seconds + bonus &&
      r.step === Number(s.score >= job.quota) &&
      s.score >= minScore &&
      s.score <= 5 * (minScore + s.stunts * 1250) &&
      (r.started || (!r.time && !s.score && !s.mask && !s.peak && !pass)) &&
      (r.step ||
        !collected(s, s.guide) ||
        s.mask === (1 << job.chips.length) - 1),
  )
  r.overtime = { ...s }
  if (pass) {
    check(
      typeof pass.street === 'boolean' &&
        integer(pass.index, g.traffic.length - 1) &&
        typeof pass.close === 'boolean' &&
        (pass.side === 1 || pass.side === -1) &&
        timer(pass.left, 2) &&
        !s.delay,
    )
    const car = g.traffic[pass.index + (pass.street ? gridCount : 0)]
    check(car && !!car.segment === pass.street)
    r.passing = { car, side: pass.side, left: pass.left, close: pass.close }
  }
}
