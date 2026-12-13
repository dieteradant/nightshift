import { walkers } from './walkers.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const face = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const offset = (p, a, d) => ({
  x: p.x + d * Math.sin(a),
  y: p.y - d * Math.cos(a),
  a,
})
const actor = (p, a) => ({ x: p.x, y: p.y, a, stride: 0, direct: true })
export const exposure = (g) => Math.min(125, Math.ceil(g.money / 10))

// Map visits start on the same six sidewalks as the bag calls, but the
// player is the target. An empty wallet gives a risk-free practice run.
export function beginPocket(g, start, end, walker, key) {
  g.encounters.active = {
    pocket: true,
    stage: 'approach',
    started: key != null,
    pedestrian: key,
    runner: actor(walker, face(walker, g.p)),
    start: actor(start, face(start, end)),
    end: actor(end, face(start, end)),
    elapsed: 0,
    limit: 42,
    hold: 0,
    car: null,
    amount: 0,
  }
  g.encounters.pocketReady = g.clock + 180
  g.playing = true
  g.onEvent(
    'incident',
    g.money ? 'Wallet at risk · $' + exposure(g) : 'Empty wallet · Practice',
  )
}

// Only take a walker off a continuous stretch of sidewalk. Keep their key
// so rendering and vehicle collisions skip the original walking loop.
export function lookForPocket(g, safe, constrain) {
  const p = g.p,
    e = g.encounters
  if (
    g.money < 50 ||
    g.match ||
    g.waitingBus ||
    g.dispute ||
    g.clash ||
    g.tail ||
    g.findBay ||
    g.ferry ||
    p.bridge ||
    p.under ||
    g.clock < (e.pocketReady ?? 0)
  )
    return
  // Count walking time, not time spent driving or idling. Sample thrice
  // a second so travelling through a crowd doesn't scan it every tick.
  if (g.clock < (e.nextLook ?? 0)) return
  e.nextLook = g.clock + 0.35
  e.walks = Math.min(24, (e.walks ?? 0) + 1)
  if (e.walks < 24) return
  let best = 165,
    pick
  walkers(
    { x: p.x, y: p.y, w: 350, h: 350 },
    g.clock,
    (x, y, a, stride, id, scale, key, motion, ends) => {
      const walker = { x, y, a },
        d = distance(walker, p)
      if (d < 95 || d > best || g.contacts.has(key) || g.runners.has(key))
        return
      // Select only some of the nearby crowd. A given walker has the same
      // role after saving or turning back around on the same block.
      if ((Math.imul(key, 0x9e3779b1) >>> 0) % 5) return
      if (!ends || distance(...ends) >= 8000) return
      const [start, end] = ends.sort((l, r) => distance(l, p) - distance(r, p))
      const angle = face(start, end)
      const across = (p.x - x) * Math.cos(angle) + (p.y - y) * Math.sin(angle)
      if (
        Math.abs(across) > 21 ||
        distance(p, end) < 248 ||
        distance(p, start) + distance(p, end) > distance(start, end) + 15
      )
        return
      for (let i = 0; i < 5; i++) {
        const q = offset(walker, face(walker, p), (d * i) / 5)
        if (!safe(g, q, constrain)) return
      }
      best = d
      pick = { start, end, walker, key }
    },
    null,
    false,
    g.crosswalks,
    true,
  )
  if (pick) {
    beginPocket(g, pick.start, pick.end, pick.walker, pick.key)
    e.walks = 0
  }
}
export function slipAway(g, r) {
  const people = g.encounters.drivers
  if (people.length >= 6) people.shift()
  people.push({
    ...r.runner,
    a: r.start.a,
    age: 0,
    id: 8,
    side: 1,
    fleeing: true,
  })
}
export function approach(g, r, dt, keys, move, end, constrain) {
  const p = g.p,
    runner = r.runner
  const gap = distance(p, runner)
  const protectedByPartner =
    g.partner && !g.partner.riding && distance(g.partner, p) < 60
  if (
    !p.onFoot ||
    r.elapsed > 4 ||
    gap > 220 ||
    (gap < 36 && (keys.has('brake') || protectedByPartner))
  ) {
    slipAway(g, r)
    return end(
      g,
      protectedByPartner ? 'Partner warned you · Wallet safe' : 'Wallet safe',
    )
  }
  if (gap > 16 || r.elapsed < 0.82) {
    if (gap > 16) move(g, runner, p, Math.min(gap - 15, dt * 62), constrain)
    return
  }
  r.amount = exposure(g)
  g.money -= r.amount
  r.stage = 'run'
  r.taken = r.elapsed
  runner.a = face(runner, r.end)
  g.onEvent(
    'incident',
    r.amount
      ? 'Wallet taken · −$' + r.amount
      : 'Wallet taken · Chase the thief',
  )
}
export function recoverWallet(g, r, end, police = false) {
  if (g.encounters.active !== r) return
  g.money += r.amount
  if (r.amount) g.encounters.refunded = (g.encounters.refunded ?? 0) + r.amount
  end(g, '')
  g.onEvent(
    'pickup',
    (police ? 'Patrol returned wallet' : 'Wallet recovered') +
      (r.amount ? ' · +$' + r.amount : ''),
  )
}
export function validatePocket(g, r, valid, check) {
  check(
    r.pocket === true &&
      !r.aid &&
      !r.theft &&
      !g.contract &&
      !g.match &&
      typeof r.started === 'boolean' &&
      valid(r.start) &&
      valid(r.end) &&
      distance(r.start, r.end) > 200 &&
      distance(r.start, r.end) < 8000 &&
      (r.pedestrian == null || Number.isSafeInteger(r.pedestrian)) &&
      ['approach', 'run', 'door', 'drive'].includes(r.stage) &&
      Number.isInteger(r.amount) &&
      r.amount >= 0 &&
      r.amount <= 125 &&
      r.limit >= 42 &&
      r.limit <= 55 &&
      r.hold <= 1.55,
  )
  if (r.stage === 'approach')
    check(!r.car && r.amount === 0 && r.taken == null && r.elapsed <= 4)
  else
    check(
      r.started &&
        Number.isFinite(r.taken) &&
        r.taken >= 0.82 &&
        r.taken <= 4 &&
        r.elapsed >= r.taken,
    )
}
