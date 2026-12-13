import { diagonalX, slopeAt } from './broadway.js'
import { along, roads } from './island.js'
import { terrainHeight, grade } from './terrain.js'
import { earn } from './score.js'
import { goodwill } from './reputation.js'

export const runUp = 74
export const medals = ['#adb5ce', '#eba37b', '#dde7fb', '#ffda69']
export const medalNames = ['Unranked', 'Bronze', 'Silver', 'Gold']
export const minSpeed = 180
const forward = (p, a) => p.vx * Math.sin(a) - p.vy * Math.cos(a)
export function position(site, d, side = 0) {
  return {
    x: site.x + d * site.sin + side * site.cos,
    y: site.y - d * site.cos + side * site.sin,
    a: site.a,
  }
}
export const alongJump = (site, p) =>
  (p.x - site.x) * site.sin - (p.y - site.y) * site.cos
export const acrossJump = (site, p) =>
  (p.x - site.x) * site.cos + (p.y - site.y) * site.sin

function jump(name, street, team, q, run, slope, gold, pay, window = 22) {
  const site = {
    name,
    street,
    team,
    ...q,
    run,
    slope,
    gold,
    pay,
    sin: Math.sin(q.a),
    cos: Math.cos(q.a),
  }
  site.start = { ...position(site, -run), name }
  site.marks = [Math.round(gold * 0.56), Math.round(gold * 0.8), gold]
  site.end = gold + window
  site.precise = window < 10
  return site
}
function lane(id, s, offset, reverse = false) {
  const q = along(roads[id], s, offset)
  if (reverse) q.a += Math.PI
  return q
}
export const jumps = [
  jump(
    'Sixth Sense',
    'Sixth Ave',
    1,
    { x: 3646, y: -1830, a: 0 },
    410,
    0.23,
    45,
    750,
  ),
  jump(
    'Westbound',
    'W 48th St',
    1,
    { x: 897, y: 2078, a: -Math.PI / 2 },
    350,
    0.22,
    38,
    650,
  ),
  jump(
    'Parkside',
    'Central Park West',
    0,
    { x: 1244, y: -12210, a: 0 },
    380,
    0.22,
    40,
    800,
  ),
  jump(
    'Uptown Express',
    'Columbus Ave',
    0,
    { x: -50, y: -19150, a: Math.PI },
    440,
    0.245,
    50,
    900,
  ),
  jump('West Side', 'West St', 2, lane(6189, 610, 46), 390, 0.225, 45, 1000),
  jump('East River', 'South St', 2, lane(2559, 465, -30), 365, 0.21, 40, 1100),
  jump(
    'Furman Flight',
    'Furman St',
    2,
    lane(5124, 1290, -9, true),
    420,
    0.23,
    48,
    1200,
  ),
  jump(
    'Plaza Drop',
    'Cadman Plaza E',
    0,
    lane(3012, 1050, -12, true),
    420,
    0.215,
    46,
    1250,
    6,
  ),
  jump(
    'Marquee',
    'Broadway',
    1,
    { x: diagonalX(-3200) + 30, y: -3200, a: -Math.atan(slopeAt(-3200)) },
    395,
    0.22,
    49,
    950,
  ),
]
export function tier(site, dm) {
  if (dm > site.end * 10) return 0
  return site.marks.filter((m) => dm >= m * 10).length
}
export function jumpRecords(data) {
  return jumps.map((site, i) =>
    Number.isInteger(data?.[i]) && tier(site, data[i]) ? data[i] : 0,
  )
}
export function eligible(g) {
  const p = g.p
  return (
    !g.contract &&
    !g.match &&
    !g.room &&
    !g.ferry &&
    !g.shuttle &&
    !g.taxi &&
    !g.rescue &&
    !g.boostRun &&
    !g.getaway &&
    !g.hitched &&
    !g.towed &&
    !g.encounters.active &&
    !p.onFoot &&
    !p.boat &&
    !p.deck &&
    !p.bridge &&
    !p.blaze &&
    (p.damage || 0) < 100 &&
    g.vitals.health > 0 &&
    g.clock >= g.resetUntil
  )
}
export function approach(g) {
  if (!eligible(g) || g.jump || g.p.air) return
  for (const [id, site] of jumps.entries()) {
    const d = -alongJump(site, g.p)
    if (
      d < runUp ||
      d > site.run + 170 ||
      Math.abs(acrossJump(site, g.p)) > 49 ||
      Math.cos(g.p.a - site.a) < 0.82
    )
      continue
    return { id, d }
  }
}
// A flush launch plate rises under the car only with nitro engaged. The
// slope fixes the vertical speed at the lip. Gravity and terrain take over.
export function climb(g, dt) {
  const p = g.p
  if (!g.jump) {
    if (
      !p.boosting ||
      p.landing ||
      p.air ||
      !eligible(g) ||
      g.exiting ||
      g.invincible > 0 ||
      g.clock - g.lastPedestrianHit < 1
    )
      return false
    for (const [id, s] of jumps.entries()) {
      const d = alongJump(s, p),
        v = forward(p, s.a)
      if (
        d < -runUp ||
        d - v * dt >= -runUp ||
        v < minSpeed ||
        Math.cos(p.a - s.a) < 0.94 ||
        v < p.speed * 0.996 ||
        Math.abs(acrossJump(s, p)) > 16
      )
        continue
      g.jump = { id, phase: 'climb', start: g.clock }
      break
    }
  }
  if (g.jump?.phase !== 'climb') return false
  const s = jumps[g.jump.id],
    d = alongJump(s, p),
    v = forward(p, s.a)
  if (
    v < minSpeed ||
    Math.abs(acrossJump(s, p)) > 22 ||
    !eligible(g) ||
    g.invincible > 0 ||
    g.clock - g.jump.start > 0.6
  ) {
    g.jump = null
    return false
  }
  p.ground = terrainHeight(p)
  p.air = Math.max(0.001, (runUp + d) * s.slope)
  p.vz = v * (s.slope + grade(p))
  if (d >= 0) {
    g.jump.phase = 'flight'
    g.onEvent('power')
  }
  return true
}

function reward(s, rank) {
  return Math.round(s.pay * [0, 0.4, 0.7, 1][rank])
}
function result(g, caption, rank = 0) {
  g.jumpResult = {
    id: g.jump.id,
    dm: g.jump.dm || 0,
    caption,
    rank,
    until: g.clock + 3.5,
  }
  g.jump = null
  g.onEvent(rank ? 'delivery' : 'button')
}
export function tickJump(g) {
  if (g.jumpResult?.until <= g.clock) g.jumpResult = null
  const j = g.jump
  if (!j) return
  const p = g.p,
    s = jumps[j.id]
  if (
    !eligible(g) ||
    g.invincible > 0 ||
    g.clock - g.lastPedestrianHit < 1 ||
    g.clock - j.start > 4
  )
    return result(g, 'Landing interrupted')
  if (j.phase === 'climb') return
  if (j.phase === 'flight') {
    if (p.air) return
    const d = alongJump(s, p)
    const dm = Math.round((d * 10) / 9)
    if (!p.landing || d < s.marks[0] * 9) return result(g, 'Short · More speed')
    if (d > s.end * 9) return result(g, 'Long · Ease off earlier')
    if (Math.abs(acrossJump(s, p)) > 26 || Math.cos(p.a - s.a) < 0.94)
      return result(g, 'Outside the lane')
    j.phase = 'rollout'
    j.dm = dm
    j.landed = g.clock
  }
  if (g.clock - j.landed < 0.25) return
  const best = g.jumps[j.id],
    before = tier(s, best),
    rank = tier(s, j.dm)
  const pay = reward(s, rank) - reward(s, before)
  g.jumps[j.id] = Math.max(best, j.dm)
  const gain = rank === 3 && before < 3 && goodwill(g, s.team, 1)
  if (pay > 0) earn(g, pay, s.name)
  result(
    g,
    (j.dm / 10).toFixed(1) +
      ' m · ' +
      medalNames[rank] +
      (pay > 0 ? ' · +$' + pay : j.dm > best ? ' · Best' : '') +
      (gain ? ' · +1 trust' : ''),
    rank,
  )
}

// The record is career data. Only an attempt in progress belongs to the world.
export function loadJump(g, j, check) {
  if (j == null) return
  const { id, phase, start, landed, dm } = j
  check(Number.isInteger(id) && jumps[id] && eligible(g))
  check(
    Number.isFinite(start) &&
      start >= 0 &&
      start <= g.clock &&
      g.clock - start <= 4,
  )
  const s = jumps[id],
    p = g.p,
    d = alongJump(s, p),
    side = Math.abs(acrossJump(s, p))
  if (phase === 'rollout') {
    check(
      Number.isFinite(landed) &&
        landed >= start &&
        landed <= g.clock &&
        g.clock - landed <= 0.26,
    )
    const travel = (g.clock - landed) * 650 + 1
    check(
      Number.isInteger(dm) &&
        tier(s, dm) &&
        !p.air &&
        p.landing > 0 &&
        Math.abs(dm * 0.9 - d) <= travel &&
        side <= 26 + travel,
    )
    g.jump = { id, phase, start, landed, dm }
  } else {
    check(p.air > 0 && dm == null && landed == null)
    if (phase === 'climb')
      check(
        d >= -runUp &&
          d < 0 &&
          side <= 22 &&
          Math.abs(p.air - (runUp + d) * s.slope) < 0.01,
      )
    else check(phase === 'flight' && d >= 0 && d <= 2600 && side < 500)
    g.jump = { id, phase, start }
  }
}
