import { core, nearest, along, span, project, gap } from './island.js'
import {
  W,
  H,
  RX,
  RY,
  parkBottom,
  parkTop,
  ROWS,
  onBroadway,
  diagonalX,
  slopeAt,
} from './broadway.js'
import { sameLevel, clearance } from './access.js'
import { bridgeLevel } from './terrain.js'
import { atlas } from './models.js'

export const maxHeat = 6
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export function across(q, d, forward = 0) {
  const u = Math.cos(q.a),
    v = Math.sin(q.a)
  return {
    x: q.x + d * u + forward * v,
    y: q.y + d * v - forward * u,
    a: q.a,
    deck: !!q.deck,
  }
}
export const alongBlock = (q, p) =>
  (q.x - p.x) * Math.sin(q.a) - (q.y - p.y) * Math.cos(q.a)
const side = (q, p) => (p.x - q.x) * Math.cos(q.a) + (p.y - q.y) * Math.sin(q.a)
const nearCrossing = (v, size) =>
  Math.abs(v - Math.round(v / size) * size) < 155

// On a surveyed street, advance along linked centerlines. Never project
// through the next block just because an adjacent street runs parallel.
function followStreet(p, travel) {
  let road = p.deck ? span : nearest(p)
  if (!road || gap(p, road) > road.w + 6) return
  let direction = Math.cos(road.a - p.a) > 0 ? 1 : -1
  let station = project(p, road) + direction * travel
  for (let n = 0; n < 12; n++) {
    if (station >= 0 && station <= road.len) {
      const margin = p.deck ? 420 : 100
      if (road.w < 46 || station < margin || road.len - station < margin) return
      const q = along(road, station)
      if (direction < 0) q.a += Math.PI
      if (Math.cos(p.a - q.a) < 0.78) return
      return { ...q, width: road.w }
    }
    if (road === span) return
    const node = direction === 1 ? road.end : road.start
    const rest = direction === 1 ? station - road.len : -station
    let best = 0.82,
      next,
      sign
    for (const exit of node.links) {
      if (exit === road) continue
      const d = exit.start === node ? 1 : -1
      const dot = (exit.dx * road.dx + exit.dy * road.dy) * d * direction
      if (dot > best) {
        best = dot
        next = exit
        sign = d
      }
    }
    if (!next) return
    direction = sign
    road = next
    station = sign > 0 ? rest : road.len - rest
  }
}
function ahead(p, travel) {
  if (!core(p) || p.deck) return followStreet(p, travel)
  const x = Math.round(p.x / W) * W,
    y = Math.round(p.y / H) * H
  const u = Math.sin(p.a),
    v = -Math.cos(p.a)
  if (onBroadway(p) && Math.abs(v) > 0.88 && Math.abs(p.x - x) > RX) {
    const s = p.y + Math.sign(v) * travel
    const q = { x: diagonalX(s), y: s }
    if (!onBroadway(q) || nearCrossing(s, H) || nearCrossing(q.x, W)) return
    return {
      ...q,
      a: Math.atan2(Math.sign(v) * slopeAt(s), -Math.sign(v)),
      width: 66,
    }
  }
  if (Math.abs(v) > 0.9 && Math.abs(p.x - x) < RX + 6) {
    const s = p.y + Math.sign(v) * travel
    if (
      nearCrossing(s, H) ||
      s > H * (ROWS - 1) ||
      s < parkTop ||
      (Math.min(s, p.y) < parkBottom && x > W && x < 4 * W)
    )
      return
    if (onBroadway({ x, y: s })) return
    return { x, y: s, a: v < 0 ? 0 : Math.PI, width: RX }
  }
  if (Math.abs(u) > 0.9 && Math.abs(p.y - y) < RY + 6) {
    const s = p.x + Math.sign(u) * travel
    if (
      nearCrossing(s, W) ||
      s < 0 ||
      s > 4 * W ||
      (y < parkBottom && s > W && s < 4 * W) ||
      onBroadway({ x: s, y })
    )
      return
    return { x: s, y, a: (Math.sign(u) * Math.PI) / 2, width: RY }
  }
}
function fits(q, constrain) {
  const test = { ...q }
  if (
    !constrain(test, 12, 26) ||
    distance(q, test) > 0.1 ||
    !!q.deck !== !!test.deck
  )
    return false
  bridgeLevel(test)
  return !test.bridge
}
function slots(width) {
  return width >= 78 ? [width - 28, width - 83] : [width - 28]
}
export const blockEdge = (b) => slots(b.width).at(-1) - 24
function layout(g, q, constrain) {
  const sign = side(q, g.p) < 0 ? -1 : 1
  const positions = slots(q.width)
  const opening = -sign * (q.width >= 78 ? 43 : 28)
  const gate = across(q, opening)
  if (![-65, 0, 65].every((d) => fits(across(gate, 0, d), constrain))) return
  const vans = positions.map((d, i) => ({
    ...across(q, d * sign),
    a: q.a - sign * (Math.PI / 2 - (i ? 0.12 : 0)),
    style: atlas,
    holding: true,
    beacon: true,
    speed: 0,
    braking: true,
    bridge: null,
  }))
  if (!vans.every((c) => fits(c, constrain))) return
  for (const cars of [
    g.traffic,
    g.patrols ?? g.police,
    g.parked,
    g.responders,
    g.tail?.cars || [],
    g.boostRun?.hunters || [],
  ]) {
    for (const c of cars) {
      if (
        Math.abs(c.x - q.x) > 175 ||
        Math.abs(c.y - q.y) > 175 ||
        !sameLevel(q, c)
      )
        continue
      if (
        clearance(gate.x, gate.y, c) < 35 ||
        vans.some((v) => clearance(v.x, v.y, c) < 34)
      )
        return
    }
  }
  return { vans, gate: { ...q, deck: !!q.deck, opening, until: g.clock + 8 } }
}
export function releaseBlock(g) {
  for (const c of g.police) delete c.holding
  g.blockade = null
}
export function updateBlock(g, constrain) {
  const p = g.p,
    b = g.blockade
  if (b) {
    if (
      g.heat < maxHeat ||
      g.clock >= b.until ||
      !sameLevel(p, b) ||
      alongBlock(b, p) < -85 ||
      (p.onFoot && distance(b, p) < 155) ||
      g.police.some((c) => c.holding && c.damage >= 100)
    )
      releaseBlock(g)
    return
  }
  if (
    g.heat !== maxHeat ||
    (g.contract && !g.match?.patrols) ||
    p.onFoot ||
    p.boat ||
    p.air ||
    p.under ||
    g.clock < g.blockReady ||
    g.clock - g.search.at > 0.3
  )
    return
  g.blockReady = g.clock + 0.6
  // Reuse only slots whose previous responder is already off screen.
  const retired = g.police.filter(
    (c) =>
      c.style === atlas &&
      c !== g.support?.mark &&
      !c.officer &&
      distance(c, p) > 1600,
  )
  for (let travel = 790; travel <= 1320; travel += 55) {
    const q = ahead(p, travel)
    if (!q || distance(q, p) < 725) continue
    if (
      g.peer &&
      (distance(q, g.peer.p) < 200 ||
        (g.peer.blockade && distance(q, g.peer.blockade) < 680))
    )
      continue
    const plan = layout(g, q, constrain)
    if (!plan || g.police.length - retired.length + plan.vans.length > 6)
      continue
    for (const c of retired) g.police.splice(g.police.indexOf(c), 1)
    g.blockade = plan.gate
    g.blockReady = g.clock + 12
    g.police.push(...plan.vans)
    return
  }
}
export function restoreBlock(g, data, check) {
  const b = data.blockade
  const vans = g.police.filter((c) => c.holding)
  g.blockReady = data.blockReady ?? 0
  check(
    Number.isFinite(g.blockReady) &&
      g.blockReady >= 0 &&
      g.blockReady <= g.clock + 12.01,
  )
  if (!b) {
    check(!vans.length)
    return
  }
  check(
    g.heat === maxHeat &&
      !data.run &&
      [b.x, b.y, b.a, b.width, b.opening, b.until].every(Number.isFinite) &&
      typeof b.deck === 'boolean' &&
      b.until > g.clock &&
      b.until <= g.clock + 8.01 &&
      b.width >= 46 &&
      b.width <= 120,
  )
  const positions = slots(b.width)
  check(
    Math.abs(b.opening) === (positions.length === 2 ? 43 : 28) &&
      vans.length === positions.length,
  )
  const sign = -Math.sign(b.opening)
  vans.forEach((v, i) =>
    check(
      v.style === atlas &&
        !v.speed &&
        v.beacon &&
        !v.officer &&
        !!v.deck === b.deck &&
        Math.abs(v.a - (b.a - sign * (Math.PI / 2 - (i ? 0.12 : 0)))) < 0.001 &&
        distance(v, across(b, sign * positions[i])) < 0.01,
    ),
  )
  g.blockade = { ...b }
}
