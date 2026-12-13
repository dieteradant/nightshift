import { localDistrict } from './turf.js'
import { clearance, sameLevel } from './access.js'
import { bridgeLevel, bridges } from './terrain.js'

export const partners = [
  { name: 'Jules', skill: 'Repairs', amount: 30 },
  { name: 'Mika', skill: 'First aid', amount: 25 },
  { name: 'Sol', skill: 'Armor', amount: 20 },
]
export const assistTime = 1.5,
  assistDelay = 60
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const face = (p, q) => Math.atan2(q.x - p.x, p.y - q.y)
const offset = (p, a, d) => ({
  x: p.x + d * Math.sin(a),
  y: p.y - d * Math.cos(a),
})
function available(g) {
  return (
    !g.contract &&
    !g.match &&
    !g.room &&
    !g.p.boat &&
    !g.shuttle &&
    !g.ferry &&
    !g.boostRun &&
    !g.taxi &&
    !g.rescue &&
    !g.getaway &&
    g.vitals.health > 0 &&
    g.clock >= g.resetUntil
  )
}
const friend = (g, id) => g.trust[id] >= 2 && !g.grudges[id]
export function recruitTeam(g) {
  if (
    !g.p.onFoot ||
    !available(g) ||
    g.partner ||
    g.heat ||
    g.fight ||
    g.tail ||
    g.encounters.active ||
    g.p.bridge
  )
    return -1
  const id = g.turf.owners[localDistrict(g.p)]
  return id != null && friend(g, id) ? id : -1
}
function obstacles(g, p, range) {
  const cars = []
  for (const list of [
    g.traffic,
    g.parked,
    g.police,
    g.responders,
    g.tail?.cars || [],
  ]) {
    for (const c of list) {
      if (Math.abs(c.x - p.x) < range && Math.abs(c.y - p.y) < range)
        cars.push(c)
    }
  }
  if (!g.p.onFoot && g.p.air < 12) cars.push(g.p)
  return cars
}
// Use the same walls, water and vehicle footprints as the on-foot player.
// A passing car can overlap a walker for one frame. Allow steps out of it.
function step(from, x, y, cars, constrain) {
  const q = {
    x,
    y,
    a: 0,
    deck: !!from.deck,
    bridge: from.bridge,
    lowerLevel: from.lowerLevel,
  }
  if (!constrain(q, 4, 4) || Math.abs(q.x - x) + Math.abs(q.y - y) > 0.01)
    return
  bridgeLevel(q)
  for (const c of cars) {
    if (Math.abs(c.x - x) > 40 || Math.abs(c.y - y) > 40 || !sameLevel(q, c))
      continue
    const gap = clearance(x, y, c)
    if (gap < 6 && gap <= clearance(from.x, from.y, c)) return
  }
  return q
}
function clear(from, to, cars, constrain) {
  const count = Math.ceil(distance(from, to) / 5)
  let last = from
  for (let i = 1; i <= count; i++) {
    last = step(
      last,
      from.x + ((to.x - from.x) * i) / count,
      from.y + ((to.y - from.y) * i) / count,
      cars,
      constrain,
    )
    if (!last) return false
  }
  return true
}
function spawn(g, constrain, exit) {
  const p = g.p,
    cars = obstacles(g, p, 140)
  const tries = []
  if (exit) {
    // Leave from the unoccupied side of the car the player just parked.
    const car = g.parked.at(-1)
    if (car && distance(car, p) < 45) {
      for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0])
        tries.push(
          offset(car, car.a + a, Math.abs(Math.sin(a)) > 0.5 ? 21 : 35),
        )
    }
  }
  for (const d of exit ? [23, 32] : [72, 50, 37]) {
    for (const angle of [1.9, -1.9, 0.9, -0.9, Math.PI, 0, 2.52, -2.52])
      tries.push(offset(p, p.a + angle, d))
  }
  for (const q of tries) {
    if (distance(q, p) < 17) continue
    const spot = step(p, q.x, q.y, cars, constrain)
    if (
      !spot ||
      cars.some((c) => sameLevel(spot, c) && clearance(q.x, q.y, c) < 6)
    )
      continue
    if (exit || clear(p, q, cars, constrain))
      return { ...spot, a: face(spot, p) }
  }
}
export function leavePartner(g, message, delay = 15) {
  g.partner = null
  g.recruitReady = g.clock + delay
  if (message) g.onEvent('incident', message)
}
export function recruit(g, constrain) {
  if (g.partner && g.p.onFoot && !g.fight) {
    leavePartner(g, partners[g.partner.team].name + ' · Signed off')
    return true
  }
  const team = recruitTeam(g)
  if (team < 0 || g.recruitReady > g.clock) return false
  const pos = spawn(g, constrain, false)
  if (!pos) {
    g.onEvent('button', 'Move to a clear stretch of sidewalk')
    return false
  }
  g.partner = {
    ...pos,
    team,
    stride: 0,
    health: 80,
    riding: false,
    hold: 0,
    swing: 0,
    rest: 0,
    hit: 0,
    onFoot: true,
  }
  g.playing = true
  g.onEvent('incident', partners[team].name + ' · Joining you')
  return true
}

// Short, bounded search only when a car or a building blocks a direct
// approach. Recheck every footstep as nearby traffic moves.
const plans = new WeakMap()
const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]
function detour(w, goal, cars, constrain) {
  const queue = [{ ...w, i: 0, j: 0, cost: 0 }],
    seen = new Set([0])
  let best = queue[0],
    bestGap = distance(w, goal)
  for (let n = 0; n < 120 && queue.length; n++) {
    let k = 0
    for (let j = 1; j < queue.length; j++)
      if (queue[j].cost < queue[k].cost) k = j
    const [from] = queue.splice(k, 1)
    for (const [dx, dy] of directions) {
      const i = from.i + dx,
        j = from.j + dy,
        key = i * 1024 + j
      if (seen.has(key)) continue
      const x = w.x + 9 * i,
        y = w.y + 9 * j
      const mid = step(
        from,
        (from.x + x) / 2,
        (from.y + y) / 2,
        cars,
        constrain,
      )
      if (!mid) continue
      const q = step(mid, x, y, cars, constrain)
      if (!q) continue
      seen.add(key)
      const gap = distance(q, goal)
      const length = (from.length || 0) + 9 * Math.hypot(dx, dy)
      Object.assign(q, {
        i,
        j,
        parent: from,
        length,
        cost: length + gap * 1.35,
      })
      if (gap < bestGap) {
        best = q
        bestGap = gap
      }
      queue.push(q)
    }
    if (bestGap < 10) break
  }
  const path = []
  for (let q = best; q.parent; q = q.parent) path.unshift({ x: q.x, y: q.y })
  return path
}
function chase(g, w, goal, pace, dt, constrain) {
  const cars = obstacles(g, w, 220)
  let plan = plans.get(w)
  if (!plan || g.clock >= plan.until || distance(plan.goal, goal) > 18) {
    const path = clear(w, goal, cars, constrain)
      ? null
      : detour(w, goal, cars, constrain)
    plan = {
      goal: { x: goal.x, y: goal.y },
      path,
      until: g.clock + (path?.length ? 0.45 : 0.19),
    }
    plans.set(w, plan)
  }
  const path = plan.path
  if (path?.length && distance(w, path[0]) < 1.3) path.shift()
  const target = path?.[0] || goal
  const a = face(w, target)
  const d = Math.min(pace * dt, distance(w, target))
  const next = offset(w, a, d)
  const q = step(w, next.x, next.y, cars, constrain)
  if (!q) return
  Object.assign(w, q, { a, stride: w.stride + d })
}
export function allyTarget(g, f) {
  const w = g.partner
  if (
    g.contract ||
    f.walker ||
    !w?.onFoot ||
    w.team === f.team ||
    !sameLevel(w, g.p)
  )
    return
  return f.actors.findLast((o) => o.health && distance(o, g.p) < 150)
}
function aid(g, w, dt, constrain) {
  const p = g.p,
    v = g.vitals,
    role = partners[w.team],
    car = w.team === 0
  const missing = car
    ? w.riding && p.damage < 100
      ? p.damage
      : 0
    : 100 - (w.team === 1 ? v.health : v.armor)
  if (
    !missing ||
    g.heat ||
    g.tail ||
    g.fight ||
    p.air ||
    Math.abs(p.speed) > 6 ||
    p.blaze ||
    g.clock < g.assistReady ||
    (!w.riding && (!p.onFoot || distance(p, w) > 40 || !sameLevel(w, p)))
  ) {
    w.hold = 0
    return
  }
  w.hold += dt
  if (w.hold < assistTime) return
  w.hold = 0
  if (!w.riding && !clear(w, p, obstacles(g, w, 85), constrain)) return
  const gain = Math.min(missing, role.amount)
  if (car) p.damage -= gain
  else if (w.team === 1) v.health += gain
  else v.armor += gain
  g.assistReady = g.clock + assistDelay
  g.onEvent('service', role.name + ' · ' + role.skill + ' +' + gain)
}
export function tickPartner(g, dt, constrain) {
  const w = g.partner,
    p = g.p
  if (!w) return
  const name = partners[w.team].name
  if (!available(g) || !friend(g, w.team)) {
    g.partner = null
    return
  }
  for (const k of ['swing', 'rest', 'hit']) w[k] = Math.max(0, w[k] - dt)
  if (w.riding && p.onFoot) {
    const spot = spawn(g, constrain, true)
    if (!spot) return leavePartner(g, name + ' · No room to get out')
    Object.assign(w, spot, { riding: false, onFoot: true, hold: 0 })
    plans.delete(w)
  }
  if (!w.riding) {
    const d = distance(w, p)
    if (d > 320) return leavePartner(g, name + ' · Left behind')
    if (
      !p.onFoot &&
      Math.abs(p.speed) < 12 &&
      p.air === 0 &&
      !p.blaze &&
      sameLevel(w, p) &&
      clearance(w.x, w.y, p) < 12 &&
      Math.abs((w.x - p.x) * Math.cos(p.a) + (w.y - p.y) * Math.sin(p.a)) > 13
    ) {
      w.riding = true
      w.onFoot = false
      w.hold = 0
      plans.delete(w)
      g.onEvent('door', name + ' · Riding along')
    } else {
      let goal = p,
        reach = 27
      if (!p.onFoot) {
        const side =
          (w.x - p.x) * Math.cos(p.a) + (w.y - p.y) * Math.sin(p.a) < 0 ? -1 : 1
        goal = offset(p, p.a + (side * Math.PI) / 2, 18)
        reach = 3
      } else if (g.fight) {
        goal = allyTarget(g, g.fight) || p
        if (goal !== p) reach = 21
      }
      const gap = distance(w, goal)
      if (gap > reach && !w.hit)
        chase(g, w, goal, gap > 52 ? 105 : 65, dt, constrain)
      else w.a = face(w, goal)
    }
  }
  if (w.riding)
    Object.assign(w, {
      x: p.x,
      y: p.y,
      a: p.a,
      deck: !!p.deck,
      bridge: p.bridge,
      lowerLevel: p.lowerLevel,
      under: p.under,
    })
  aid(g, w, dt, constrain)
}
export function savePartner(g) {
  if (!g.partner || !available(g) || (g.partner.riding && g.p.onFoot))
    return null
  const w = g.partner
  return { ...w, bridge: bridges.indexOf(w.bridge) }
}
export function loadPartner(g, data, check) {
  g.recruitReady = data.recruitReady ?? 0
  g.assistReady = data.assistReady ?? 0
  const valid = (v, max) => Number.isFinite(v) && v >= 0 && v <= max
  check(
    valid(g.recruitReady, g.clock + 60.01) &&
      valid(g.assistReady, g.clock + assistDelay + 0.01),
  )
  const w = data.partner
  if (!w) return
  check(
    available(g) &&
      [0, 1, 2].includes(w.team) &&
      [w.x, w.y, w.a].every(Number.isFinite) &&
      valid(w.stride, 1e9) &&
      typeof w.riding === 'boolean' &&
      w.onFoot === !w.riding &&
      (!w.riding || !g.p.onFoot) &&
      distance(w, g.p) < 370 &&
      Number.isInteger(w.bridge) &&
      (w.bridge === -1 || bridges[w.bridge]) &&
      Number.isInteger(w.health) &&
      w.health > 0 &&
      w.health <= 80 &&
      valid(w.swing, 0.21) &&
      valid(w.hit, 0.5) &&
      valid(w.rest, 1.2) &&
      valid(w.hold, assistTime),
  )
  if (friend(g, w.team)) g.partner = { ...w, bridge: bridges[w.bridge] || null }
}
