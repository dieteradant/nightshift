import { earn } from './score.js'
import { along, core, nearest, roads, onLand, onSpan } from './island.js'
import { approach, indexStreets } from './directions.js'
import { enterCar } from './access.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const isCab = (p) => !p.onFoot && !p.boat && [0, 1, 7].includes(p.style)
export const radius = 62

// The handmade grid and the surveyed street network have separate routers.
// Store just the stop key in saves, never the cyclic junction graph.
const grid = [
  ['Eighth Ave', 1256, 2340],
  ['W 51st St', 1256, 350],
  ['Radio City', 3656, 1050],
  ['W 45th St', 2344, 3850, Math.PI],
  ['Ninth Ave', 56, 5250],
  ['Fifth Ave', 4744, 5250, Math.PI],
  ['W 41st St', 1256, 6650],
  ['W 54th St', 3656, -1750],
  ['W 57th St', 2344, -3850, Math.PI],
  ['Columbus Circle', 1144, -5250, Math.PI],
  ['The Plaza', 4744, -5250, Math.PI],
  ...[-7350, -10150, -12950, -15750, -18550, -21350, -23450].flatMap((y) => [
    ['Columbus Ave', 56, y],
    ['Central Park West', 1144, y, Math.PI],
    ['Fifth Ave', 4744, y, Math.PI],
  ]),
].map(([name, x, y, a = 0], i) => ({
  name,
  x,
  y,
  a,
  key: -1 - i,
  taxi: true,
  side: 46,
}))
function curb(road) {
  return {
    ...along(road, road.len / 2, road.w * 0.52),
    name: road.name,
    road,
    key: road.id,
    taxi: true,
    side: road.w * 0.48 + 10,
  }
}
const curbs = new Map()
for (const road of roads) {
  if (
    road.len < 320 ||
    road.w > 70 ||
    !road.sections.some(
      ([a, b]) => a + radius <= road.len / 2 && b - radius >= road.len / 2,
    ) ||
    !road.name ||
    /Bridge|Tunnel|Highway|Ramp|Expressway|Expy|FDR|Roosevelt Dr|Pkwy/i.test(
      road.name,
    )
  )
    continue
  const stop = curb(road)
  if (!core(stop) && onLand(stop) && !onSpan(stop) && nearest(stop) === road)
    curbs.set(road.id, stop)
}
const stop = (key) => (key < 0 ? grid[-key - 1] : curbs.get(key))
const street = (x, y) => nearest({ x, y }).id
export const ranks = [
  { name: 'Times Square', from: -1, to: -2 },
  { name: 'Wall Street', from: street(7216, 37081), to: street(7929, 35403) },
  { name: 'DUMBO', from: street(14060, 34821), to: street(15427, 33581) },
]

let destination, paths
function towards(q) {
  if (q !== destination) {
    destination = q
    paths = indexStreets([q])
  }
  return paths
}
export function taxiRoute(p, q) {
  if (distance(p, q) <= radius) return [p, q]
  const rest = approach(p, [q], towards(q))
  return [p, ...(rest || [q])]
}
export function taxiGoal(t) {
  return stop(t.riding ? t.to : t.from)
}
// Cache connected components, so offers cannot jump across the river or
// strand a rider on an isolated slip road.
const regions = new Map()
function region(road) {
  if (!road || regions.has(road)) return regions.get(road)
  const group = new Set([road])
  for (const r of group) {
    regions.set(r, road)
    for (const node of [r.start, r.end])
      for (const link of node.links) group.add(link)
  }
  return road
}
export { nearby as nearbyStops, stop as curbStop }
function nearby(p, min) {
  const here = core(p),
    result = []
  const group = !here && region(p.road || nearest(p))
  if (!here && !group) return []
  for (const s of here ? grid : curbs.values()) {
    const d = distance(p, s)
    if (d < min || (group && group !== region(s.road))) continue
    const forward = (s.x - p.x) * Math.sin(p.a) - (s.y - p.y) * Math.cos(p.a)
    result.push({ s, score: d + (forward < 0 ? 1600 : 0) })
  }
  return result.sort((a, b) => a.score - b.score).map((o) => o.s)
}
export function offers(game) {
  if (!isCab(game.p)) return ranks
  const from = nearby(game.p, 145)[0]
  if (!from) return []
  const list = nearby(from, 1400)
  const names = new Set()
  const unique = []
  for (const s of list) {
    if (names.has(s.name)) continue
    names.add(s.name)
    unique.push(s)
    if (unique.length === 8) break
  }
  return unique.slice(0, 3).map((_, n) => {
    const to = unique[(n + game.trips) % unique.length]
    return { name: to.name, from: from.key, to: to.key }
  })
}
export function quote(offer, route) {
  const from = stop(offer.from),
    to = stop(offer.to)
  const path = route(from, to)
  const length = path
    .slice(1)
    .reduce((sum, q, i) => sum + distance(path[i], q), 0)
  return {
    from,
    to,
    base: 60 + Math.round(length / 45),
    limit: Math.ceil(13 + length / 100 + path.length * 1.5),
  }
}
export function taxiWarning(game) {
  if (game.shuttle) return 'End bus duty first'
  const p = game.p
  if (game.rescue) return 'Finish the rescue call first'
  if (game.boostRun) return 'Finish the boost run first'
  if (game.contract || game.room || p.boat) return 'Return to the street first'
  if (game.heat || game.clock < game.resetUntil) return 'Lose the police first'
  if (p.air || game.exiting || p.deck) return 'Pull over on a city street'
  if (isCab(p) && p.damage >= 100) return 'Repair the cab first'
  return ''
}
function takeFare(game, offer, route) {
  const { base, limit } = quote(offer, route)
  game.playing = true
  game.vitals.track = null
  game.findBay = false
  game.taxi = {
    from: offer.from,
    to: offer.to,
    base,
    limit,
    riding: false,
    wait: 0,
    time: 0,
    hits: 0,
  }
}
export function hire(game, offer, route) {
  if (
    game.taxi ||
    taxiWarning(game) ||
    !offers(game).some((o) => o.from === offer.from && o.to === offer.to)
  )
    return false
  if (!isCab(game.p)) {
    const q = stop(offer.from)
    const start = {
      x: q.x - 124 * Math.sin(q.a),
      y: q.y + 124 * Math.cos(q.a),
      a: q.a,
      kind: 'taxi',
      name: offer.name,
    }
    game.visitCity(start)
    if (!game.p.onFoot || distance(start, game.p) > 1) return false
    // Each shift has one loaner. Calling it back doesn't leave duplicate
    // cars in the world. The player's own vehicle stays where they left it.
    const loan = game.parked.find((c) => c.loan) || {
      style: 0,
      parked: true,
      loan: true,
    }
    // The stand can dispatch a replacement if the loaner was totaled.
    if (loan.damage >= 100) {
      loan.damage = 0
      loan.finish = 0
      loan.fuel = 100
    }
    enterCar(
      game,
      Object.assign(loan, start, {
        deck: false,
        bridge: null,
        lowerLevel: false,
      }),
    )
  }
  takeFare(game, offer, route)
  game.onEvent('checkpoint', 'Stop in the yellow circle')
  return true
}
export function endTaxi(game, message = 'Off duty') {
  if (!game.taxi) return
  game.taxi = null
  game.onEvent('door', message)
}
export function tip(t) {
  return Math.max(
    0,
    Math.round(t.base * 0.5) -
      t.hits * 15 -
      Math.ceil(Math.max(0, t.time - t.limit) * 3),
  )
}
export function taxiTask(game) {
  const t = game.taxi,
    q = taxiGoal(t)
  if (game.heat) return 'Lose the police'
  if (t.wait > 0) return t.riding ? 'Dropping off…' : 'Boarding…'
  if (distance(game.p, q) <= radius) return 'Brake to a stop'
  return t.riding ? q.name : 'Pick up • ' + q.name
}
export function tickTaxi(game, dt, route) {
  const { taxi: t, p } = game
  if (!isCab(p) || p.damage >= 100) {
    endTaxi(
      game,
      p.damage >= 100 ? 'Cab disabled · R for service' : 'Fare cancelled',
    )
    return
  }
  if (t.riding) t.time += dt
  const q = taxiGoal(t)
  const ready =
    !game.heat &&
    !game.exiting &&
    !p.air &&
    !p.deck &&
    p.speed < 12 &&
    distance(p, q) <= radius
  t.wait = ready ? t.wait + dt : Math.max(0, t.wait - 2 * dt)
  if (t.wait < 1) return
  if (!t.riding) {
    t.wait = 0
    t.riding = true
    game.onEvent('pickup', stop(t.to).name + '  ·  $' + t.base + ' + tip')
    return
  }
  const extra = tip(t),
    paid = t.base + extra
  earn(game, paid, 'Fare')
  game.trips++
  game.fares += paid
  game.departure = { x: p.x, y: p.y, q, at: game.clock, id: game.trips - 1 }
  const next = offers(game)
  if (next.length) takeFare(game, next[game.trips % next.length], route)
  else game.taxi = null
  game.onEvent(
    'checkpoint',
    '+$' +
      paid +
      '  ·  $' +
      extra +
      ' tip  ·  ' +
      game.trips +
      (game.trips === 1 ? ' trip' : ' trips'),
  )
}
export function validFare(t) {
  return (
    Number.isInteger(t.from) &&
    Number.isInteger(t.to) &&
    stop(t.from) &&
    stop(t.to) &&
    t.from !== t.to &&
    !!stop(t.from).road === !!stop(t.to).road &&
    Number.isInteger(t.base) &&
    Number.isInteger(t.hits) &&
    [t.base, t.limit, t.hits, t.time, t.wait].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) &&
    t.wait < 1 &&
    typeof t.riding === 'boolean'
  )
}
