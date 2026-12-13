import { footActive } from './foot-powers.js'
import { collectPass, trackingPass } from './precincts.js'
import { respond } from './beat.js'
import { maxHeat, updateBlock, releaseBlock } from './roadblock.js'
import { atlas } from './models.js'
import { seesPlayer, report } from './search.js'
import { earn, breakStreak } from './score.js'
import {
  core,
  along,
  nearest,
  span,
  station,
  lateral,
  project,
  underSpan,
} from './island.js'
import {
  W,
  H,
  ROWS,
  firstRow,
  parkSouth,
  north,
  broadwayPoint,
  onBroadway,
} from './broadway.js'
import { parkRoads, inPark } from './park.js'
import { bridgeLevel } from './terrain.js'
import { approach, indexStreets } from './directions.js'
import { sameLevel, clearance, touchesParked } from './access.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
const tau = Math.PI * 2
export const arrestTime = 2.5
export const getaways = [
  { name: 'Eighth Ave · On foot', x: 1250, y: 1720, a: 0, stars: 1, pay: 350 },
  {
    name: 'West St · Downtown',
    ...along(nearest({ x: 4360, y: 37400 }), 95, 49),
    stars: 3,
    pay: 900,
  },
  {
    name: 'Brooklyn Bridge · Air patrol',
    ...along(span, 540, 54),
    stars: 5,
    pay: 1600,
  },
  {
    name: 'Sixth Ave · Roadblock',
    x: 3622,
    y: 5150,
    a: 0,
    stars: maxHeat,
    pay: 2200,
  },
]
export function startGetaway(game, id) {
  const spot = getaways[id],
    p = game.p
  if (
    !spot ||
    game.rescue ||
    game.boostRun ||
    game.contract ||
    game.shuttle ||
    game.taxi ||
    game.heat ||
    game.room ||
    game.clock < game.resetUntil
  )
    return false
  if (p.onFoot || p.boat || p.damage >= 100) {
    game.onEvent('button', 'Get in a working car first')
    return false
  }
  game.visitCity(spot)
  if (id === 0) game.useCar()
  game.getaway = { id, start: game.clock }
  game.heat = spot.stars
  report(game)
  game.cooldown = game.cooldownMax = 8
  game.onEvent(
    'heat',
    p.onFoot
      ? 'Take the car or sprint away'
      : 'Lose the patrols • $' + spot.pay,
  )
  return true
}

// Find a distinct approach along the connected road network. Walk past
// short blocks so two units don't appear on top of each other downtown.
export function arrival(p, index) {
  const sign = index % 2 ? -1 : 1,
    offset = 465 + Math.floor(index / 2) * 350
  if (p.deck) {
    const t = station(p)
    const d =
      t + sign * offset < 30 || t + sign * offset > span.len - 30 ? -sign : sign
    return along(span, t + d * offset, -sign * 39)
  }
  if (!core(p)) {
    let road = nearest(p)
    if (!road) return
    let d = sign,
      s = project(p, road) + d * offset
    for (let i = 0; i < 20; i++) {
      if (s >= 0 && s <= road.len) return along(road, s, -d * 15)
      const node = d > 0 ? road.end : road.start
      const delta = d > 0 ? s - road.len : -s
      const choices = node.links.filter((r) => r !== road)
      if (!choices.length) return along(road, d > 0 ? road.len : 0, -d * 15)
      road = choices[Math.floor(index / 2) % choices.length]
      d = node === road.start ? 1 : -1
      s = d > 0 ? delta : road.len - delta
    }
    return
  }
  if (inPark(p)) {
    let best = Infinity,
      spawn
    for (const r of parkRoads)
      for (const point of r.points) {
        const score = distance(point, { x: p.x, y: p.y + sign * offset })
        if (score < best && distance(point, p) > 290) {
          best = score
          spawn = { x: point.x, y: point.y }
        }
      }
    if (spawn) return spawn
  }
  const j = Math.round(p.y / H),
    i = Math.round(p.x / W)
  if (index >= 2 && j >= parkSouth) {
    const next = i + (i < 2 || (i < 4 && index % 2 === 0) ? 1 : -1)
    return {
      x: next * W,
      y: clamp(j + sign * (index >= 4 ? 1 : 0), parkSouth, ROWS - 1) * H,
    }
  }
  const diagonal = onBroadway(p) && index === 0
  const dir = diagonal ? (j <= north ? -1 : 1) : sign * (index < 2 ? 1 : 2)
  const row = j + dir
  const spawnRow =
    row < firstRow || row >= ROWS || (diagonal && row < parkSouth)
      ? j - dir
      : row
  if (diagonal) return broadwayPoint(spawnRow)
  const column = spawnRow < parkSouth && i > 1 ? (p.x < 2.5 * W ? 1 : 4) : i
  return { x: column * W, y: spawnRow * H }
}
function reinforce(game, constrain, p) {
  for (let k = 0; k < 8; k++) {
    const q = arrival(p, game.police.length + k)
    if (
      !q ||
      distance(q, p) < (game.match?.stars && game.clock < 3 ? 560 : 225) ||
      (game.blockade && distance(q, game.blockade) < 170) ||
      (game.peer && distance(q, game.peer.p) < 150) ||
      (game.patrols ?? game.police).some((c) => distance(q, c) < 105)
    )
      continue
    const c = { ...q, a: heading(q, p), speed: 0, style: 8 }
    if (!constrain(c, 10, 22)) continue
    bridgeLevel(c)
    game.police.push(c)
    return
  }
}

// Only build a bounded reverse tree when the target changes blocks.
// Reuse it across all responding units. No graph objects enter a save.
const cache = new WeakMap()
function streetGoal(game, c, target) {
  const road = nearest(target)
  if (!road || road === span) return target
  let saved = cache.get(game)
  if (saved?.road !== road) {
    const end = { road }
    saved = { road, end, paths: indexStreets([end], 3000) }
    cache.set(game, saved)
  }
  const next = approach(c, [saved.end], saved.paths)?.[0]
  return !next || next === saved.end ? target : next
}
export function aim(game, c, p, route) {
  if (c.deck && p.deck) {
    const t = station(c),
      end = station(p)
    if (Math.abs(t - end) < 180) return p
    return along(
      span,
      t + Math.sign(end - t) * 165,
      Math.sign(lateral(c) || 1) * 43,
    )
  }
  if (c.deck || p.deck) {
    // Join a crossing only at a ramp. The streets below are a separate layer.
    const ground = c.deck ? p : c
    const west = station(ground) < span.len / 2
    const q = along(span, west ? -25 : span.len + 25, west ? 30 : -30)
    q.deck = false
    if (c.deck) return q
    if (distance(c, q) < 110)
      return along(span, west ? 95 : span.len - 95, west ? 30 : -30)
    return streetGoal(game, c, q)
  }
  if (distance(c, p) < 86 && sameLevel(p, c)) return p
  if (core(c) && core(p)) return route(c, p)[1] || p
  return streetGoal(game, c, p)
}
export function stepTowards(actor, target, step, constrain, foot = false) {
  const a = heading(actor, target)
  const delta = Math.atan2(Math.sin(a - actor.a), Math.cos(a - actor.a))
  actor.a += clamp(delta, -(foot ? 0.31 : 0.081), foot ? 0.31 : 0.081)
  const x = actor.x,
    y = actor.y,
    deck = actor.deck
  actor.x += Math.sin(actor.a) * step
  actor.y -= Math.cos(actor.a) * step
  if (!constrain(actor, foot ? 4 : 10, foot ? 4 : 22)) {
    Object.assign(actor, { x, y, deck })
  }
  bridgeLevel(actor)
  return Math.hypot(actor.x - x, actor.y - y)
}
function dismount(game, c, constrain) {
  for (const side of [-19, 19]) {
    const officer = {
      x: c.x + side * Math.cos(c.a) + 6 * Math.sin(c.a),
      y: c.y + side * Math.sin(c.a) - 6 * Math.cos(c.a),
      a: c.a,
      deck: !!c.deck,
      bridge: c.bridge,
      lowerLevel: !!c.lowerLevel,
      under: !!c.under,
      stride: 0,
      returning: false,
    }
    if (!constrain(officer, 4, 4) || clearance(officer.x, officer.y, c) < 5)
      continue
    if (
      game.parked.some(
        (car) =>
          sameLevel(car, officer) && clearance(officer.x, officer.y, car) < 5,
      )
    )
      continue
    officer.a = heading(officer, game.p)
    c.officer = officer
    c.braking = true
    c.speed = 0
    return
  }
}
function chaseOnFoot(game, c, dt, route, constrain, probe) {
  const o = c.officer,
    p = probe || game.p
  if (!p.onFoot || distance(o, p) > 355) o.returning = true
  const target = o.returning ? c : p
  let q = distance(o, target) > 120 ? aim(game, o, target, route) : target
  // Round the nearer end of a parked car between officer and runner.
  for (const car of [c, ...game.parked]) {
    if (
      (o.returning && car === c) ||
      !sameLevel(car, o) ||
      distance(o, car) > 54
    )
      continue
    const angle = heading(o, q)
    const gap = clearance(o.x, o.y, car)
    if (
      clearance(o.x + Math.sin(angle) * 9, o.y - Math.cos(angle) * 9, car) >=
      Math.min(5, gap)
    )
      continue
    const u = Math.cos(car.a),
      v = Math.sin(car.a)
    const side = Math.sign((o.x - car.x) * u + (o.y - car.y) * v) || 1
    const end = Math.sign((target.x - car.x) * v - (target.y - car.y) * u) || 1
    q = {
      x: car.x + side * 17 * u + end * 33 * v,
      y: car.y + side * 17 * v - end * 33 * u,
    }
    break
  }
  const pace = o.returning ? 95 : 67 + game.heat * 3
  const step = Math.min(
    pace * dt,
    Math.max(0, distance(o, target) - (o.returning ? 9 : 17)),
  )
  o.stride += stepTowards(o, q, step, constrain, true)
  if (o.returning) {
    if (distance(o, c) < 28 && sameLevel(o, c)) delete c.officer
    return false
  }
  return !probe && sameLevel(p, o) && distance(o, p) < 21
}
// Oncoming crew cars aim beside the player while passing. Keep their
// line until the vehicle clears the rear bumper, then resume pursuit.
function passingPoint(c, p, q) {
  if (
    p.speed < 45 ||
    p.air > 12 ||
    !sameLevel(c, p) ||
    Math.cos(c.a - p.a) > -0.45
  )
    return q
  const dx = c.x - p.x,
    dy = c.y - p.y,
    u = Math.sin(p.a),
    v = -Math.cos(p.a)
  const ahead = dx * u + dy * v,
    side = dy * u - dx * v
  if (ahead > 370 || ahead < -56 || Math.abs(side) > 58) return q
  const lane = (side > 1 ? 1 : -1) * 36
  return {
    x: c.x - 38 * u - (lane - side) * v,
    y: c.y - 38 * v + (lane - side) * u,
  }
}
// A helper approaching from behind needs a lane around a stopped
// player. Stay on that side until the rear of the car has cleared.
export function passObstacle(c, p, q) {
  if (p.air > 12 || !sameLevel(c, p)) return q
  const dx = p.x - c.x,
    dy = p.y - c.y
  const bearing = heading(c, q)
  const alignment = Math.cos(bearing - p.a)
  const a =
      Math.abs(alignment) > 0.8 ? p.a + (alignment < 0 ? Math.PI : 0) : bearing,
    u = Math.sin(a),
    v = -Math.cos(a)
  const along = dx * u + dy * v,
    across = dy * u - dx * v
  if (along <= 0 || along > 178 || Math.abs(across) > 46) return q
  return {
    x: c.x + 42 * u - (34 + across) * v,
    y: c.y + 42 * v + (34 + across) * u,
  }
}
// Find a gap in traffic before the driver reaches the car ahead. Test
// lateral offsets against every lane so a second car can close a gap.
function trafficGap(game, c, q) {
  const angle = heading(c, q)
  if (Math.cos(angle - c.a) < 0.5) return q
  const u = Math.sin(angle),
    v = -Math.cos(angle)
  const lanes = []
  for (const other of game.traffic) {
    const dx = other.x - c.x,
      dy = other.y - c.y
    if (Math.abs(dx) > 155 || Math.abs(dy) > 155 || !sameLevel(other, c))
      continue
    const ahead = dx * u + dy * v
    if (ahead < 0 || ahead > 126) continue
    const across = dy * u - dx * v
    if (Math.abs(across) < 90)
      lanes.push({
        across,
        width: 21 + 13 * Math.abs(Math.sin(angle - other.a)),
      })
  }
  if (!lanes.length) return q
  let best = Infinity,
    shift = 0
  for (let offset = -62; offset <= 62; offset += 2) {
    let cost = Math.abs(offset)
    for (const lane of lanes)
      cost += Math.max(0, lane.width - Math.abs(lane.across - offset)) * 12
    if (cost < best) {
      best = cost
      shift = offset
    }
  }
  return !shift
    ? q
    : { x: c.x + 49 * u - shift * v, y: c.y + 49 * v + shift * u }
}
// Both the player and the AI move during a frame. Check each integration
// against the other's current pose to prevent crossing through a bumper.
export function crewStep(game, c, q, dt, constrain) {
  const { x, y, a, deck } = c
  const fleet = game.tail?.cars.filter((o) => o !== c) || []
  if (game.support && game.support.car !== c) fleet.push(game.support.car)
  if (game.p.air <= 12) fleet.push(game.p)
  for (const other of game.traffic)
    if (Math.abs(other.x - x) < 65 && Math.abs(other.y - y) < 65)
      fleet.push(other)
  const backing = c.reverseUntil > game.clock
  if (backing) {
    c.speed = 0
    c.braking = true
    c.x -= dt * 80 * Math.sin(a)
    c.y += dt * 80 * Math.cos(a)
    if (!constrain(c, 10, 22)) Object.assign(c, { x, y, a, deck })
    bridgeLevel(c)
  } else stepTowards(c, trafficGap(game, c, q), c.speed * dt, constrain)
  const contact =
    touchesParked(c, fleet, x, y, a) || touchesParked(c, game.parked, x, y, a)
  if (contact) {
    Object.assign(c, { x, y, a, deck, speed: 0, braking: true })
    // Leave room to steer away if the driver was already touching a
    // bumper when backup arrived. Never back through another vehicle.
    if (backing) c.reverseUntil = 0
    else if (game.support?.mark === c || game.support?.car === c) {
      const sign = Math.cos(heading(c, contact) - a) >= 0 ? -1 : 1
      if (sign < 0) c.reverseUntil = game.clock + 0.32
      c.x += sign * dt * 56 * Math.sin(a)
      c.y -= sign * dt * 56 * Math.cos(a)
      if (
        !constrain(c, 10, 22) ||
        touchesParked(c, fleet, x, y, a) ||
        touchesParked(c, game.parked, x, y, a)
      )
        Object.assign(c, { x, y, a, deck })
    }
    bridgeLevel(c)
  }
}
export function drivePursuer(
  game,
  c,
  dt,
  route,
  constrain,
  fleet = game.police,
  limit = 216 + game.heat * 24,
  probe = null,
) {
  const diverted = game.support?.mark === c
  const p = diverted ? game.support.car : probe || game.p
  if (c.officer) return chaseOnFoot(game, c, dt, route, constrain, probe)
  const rival = game.tail?.cars.includes(c)
  const patrol = fleet === game.police
  const waypoint = aim(diverted ? c : game, c, p, route)
  const q = diverted
    ? passObstacle(c, game.p, waypoint)
    : rival || (patrol && !probe && !p.onFoot)
      ? passingPoint(c, game.p, waypoint)
      : waypoint
  const d = sameLevel(c, p) ? distance(c, p) : Infinity
  const previous = c.speed
  const angle = heading(c, q) - c.a
  const bend = Math.max(0, Math.cos(angle))
  let speed = Math.min(
    limit,
    55 + 310 * bend,
    q !== waypoint ? limit : Math.max(0, d - 47) * 3,
  )
  // Queue behind a slower unit instead of piling up at the same point.
  for (const other of patrol && game.peer ? game.patrols : fleet) {
    if (other === c || !sameLevel(other, c)) continue
    const x = other.x - c.x,
      y = other.y - c.y
    const forward = x * Math.sin(c.a) - y * Math.cos(c.a)
    const side = x * Math.cos(c.a) + y * Math.sin(c.a)
    if (
      forward > 0 &&
      forward < 108 &&
      Math.abs(side) < 24 &&
      Math.cos(c.a - other.a) > 0.2
    )
      speed = Math.min(speed, Math.max(0, forward - 51) * 5)
  }
  c.speed = Math.min(c.speed + 186 * dt, speed)
  c.braking = c.speed < previous || c.speed < 4
  if (rival) crewStep(game, c, q, dt, constrain)
  else if (patrol) {
    const { x, y, a, deck } = c
    stepTowards(c, q, c.speed * dt, constrain)
    if (
      (!game.p.onFoot &&
        game.p.air <= 12 &&
        touchesParked(c, [game.p], x, y, a)) ||
      touchesParked(c, game.parked, x, y, a) ||
      (game.peer &&
        !game.match.passenger &&
        !game.peer.p.onFoot &&
        game.peer.p.air <= 12 &&
        touchesParked(c, [game.peer.p], x, y, a)) ||
      ((game.blockade || game.peer?.blockade) &&
        touchesParked(
          c,
          (game.patrols ?? game.police).filter((o) => o.holding),
          x,
          y,
          a,
        ))
    ) {
      Object.assign(c, { x, y, a, deck, speed: 0, braking: true })
      bridgeLevel(c)
    }
  } else stepTowards(c, q, c.speed * dt, constrain)
  if (probe || diverted || !sameLevel(p, c) || p.air > 12) return false
  if (p.onFoot) {
    if (d < 112 && c.speed < 165) dismount(game, c, constrain)
    return false
  }
  return d < 70 && p.speed < 80
}

export const beamRadius = 92
function fly(game, dt) {
  const p = game.search
  if (game.heat < 4) {
    game.airUnit = null
    return false
  }
  const h = (game.airUnit ??= {
    x: p.x + (game.peer && game.index ? 420 : -420),
    y: p.y - 230,
    vx: 0,
    vy: 0,
    lightX: p.x + (game.peer && game.index ? 250 : -250),
    lightY: p.y - 80,
    phase: game.peer && game.index ? Math.PI : 0,
  })
  h.phase = (h.phase + dt * 0.83) % tau
  const x = p.x + Math.cos(h.phase) * 190,
    y = p.y + Math.sin(h.phase) * 132
  const f = 1 - Math.exp(-dt * 2.6)
  const limit = game.heat === maxHeat ? 342 : game.heat === 5 ? 321 : 280
  const scale = Math.min(2.2, limit / Math.max(1, Math.hypot(x - h.x, y - h.y)))
  h.vx += ((x - h.x) * scale - h.vx) * f
  h.vy += ((y - h.y) * scale - h.vy) * f
  h.x += h.vx * dt
  h.y += h.vy * dt
  // When nobody reports a new sighting, widen the orbit of the beam
  // around the last report instead of following the hidden player's car.
  const sweep =
    distance(h, p) > 380
      ? 130
      : 33 + clamp((game.clock - p.at - 1) * 35, 0, 124)
  const dx = p.x - h.x + sweep * Math.cos(3 * h.phase),
    dy = p.y - h.y + sweep * Math.sin(2 * h.phase)
  const reach = Math.min(1, 310 / Math.max(1, Math.hypot(dx, dy)))
  h.lightX += (h.x + dx * reach - h.lightX) * f
  h.lightY += (h.y + dy * reach - h.lightY) * f
  h.locked =
    !footActive(game, 'cloak') &&
    !game.p.under &&
    !underSpan(game.p) &&
    Math.hypot(h.lightX - game.p.x, h.lightY - game.p.y) < beamRadius
  return h.locked
}
export function clearPatrols(game) {
  if (trackingPass(game)) game.vitals.track = null
  game.blockade = null
  game.blockReady = 0
  game.heat = 0
  game.search = null
  game.cooldown = 0
  game.police = []
  game.airUnit = null
  game.arrest = 0
  game.tracked = false
}
// Sweep adjacent links once a unit reaches the reported position.
// Use a shared clock so patrols fan out and a reload keeps their routes.
function searchTarget(g, c, index) {
  const point = g.search
  if (point.sweep == null && distance(c.officer || c, point) < 72)
    point.sweep = g.clock
  if (point.sweep == null || g.clock - point.sweep < 0.6) return point
  const leg = Math.floor((g.clock - point.sweep - 0.6) / 3.4)
  if (leg % 2) return point
  return arrival(point, (index + leg / 2) % 4) || point
}
export function pursue(game, dt, route, constrain) {
  if (!game.heat) return
  const p = game.p
  const count = Math.min(game.heat, game.heat >= 5 ? 4 : 3)
  if (!game.search) report(game)
  const seen = respond(game, count)
  updateBlock(game, constrain)
  if (game.police.filter((c) => !c.holding).length < count)
    reinforce(game, constrain, game.search)
  let close = false
  const tracked =
    fly(game, dt) || seen || game.police.some((c) => seesPlayer(game, c))
  if (tracked) {
    if (game.search.until) game.onEvent('heat', 'Spotted · Respray failed')
    if (game.search.switchUntil)
      game.onEvent('heat', 'Spotted · New car identified')
    report(game)
  }
  for (const [index, c] of game.police.entries()) {
    if (c.holding) {
      if (
        tracked &&
        p.speed < 80 &&
        p.air <= 12 &&
        distance(c, p) < 70 &&
        seesPlayer(game, c)
      )
        close = true
      continue
    }
    const probe =
      tracked || game.support?.mark === c ? null : searchTarget(game, c, index)
    if (
      drivePursuer(
        game,
        c,
        dt,
        route,
        constrain,
        game.police,
        c.style === atlas ? 310 : undefined,
        probe,
      ) &&
      seesPlayer(game, c)
    )
      close = true
  }
  game.tracked = tracked
  game.arrest = clamp(game.arrest + dt * (close ? 1 : -2), 0, arrestTime)
  if (game.arrest >= arrestTime) {
    breakStreak(game)
    game.resetUntil = game.clock + 2.2
    const stars = game.heat
    const fine = Math.min(game.money, 200)
    game.money -= fine
    if (!game.returnPoint) game.stop = 0
    const result = game.getaway
      ? 'Getaway failed'
      : game.taxi
        ? 'Fare cancelled'
        : game.returnPoint
          ? ''
          : 'Run reset'
    game.shuttle = game.taxi = null
    game.getaway = null
    clearPatrols(game)
    game.onEvent(
      'busted',
      'Busted' + (result ? ' • ' + result : '') + (fine ? ' • −$' + fine : ''),
    )
    return { stars, fine }
  }
  if (!tracked && !close) game.cooldown -= dt
  const escaped = game.search.until && game.clock >= game.search.until
  if (p.damage >= 100 || p.onFoot) delete game.search.switchUntil
  const changed =
    game.search.switchUntil && game.clock >= game.search.switchUntil
  // An arrest wins if the timer expires on the pickup frame. A star
  // removes only one level, even when a normal countdown is nearly over.
  const amnesty = !escaped && collectPass(game)
  if (
    !amnesty &&
    ((!escaped && !changed && game.cooldown > 0) || tracked || close)
  )
    return
  // A new sighting must identify a vehicle before another switch helps.
  if (changed) {
    delete game.search.switchUntil
    delete game.search.model
  }
  if (!escaped && --game.heat) {
    if (amnesty) game.onEvent('checkpoint', 'Amnesty · Lost one star')
    else if (changed)
      game.onEvent('checkpoint', 'Car switch worked · Lost one star')
    if (game.blockade) releaseBlock(game)
    const count = Math.min(game.heat, 3)
    if (game.police.length > count) {
      const farthest = game.police.reduce((a, b) =>
        distance(a, p) > distance(b, p) ? a : b,
      )
      if (distance(farthest, p) > 805)
        game.police.splice(game.police.indexOf(farthest), 1)
    }
    game.cooldown = game.cooldownMax = 2.5
    if (game.heat < 4) game.airUnit = null
    return
  }
  clearPatrols(game)
  if (game.getaway) {
    const run = game.getaway,
      spot = getaways[run.id]
    const time = game.clock - run.start
    earn(game, spot.pay, 'Getaway')
    game.getaway = null
    game.onEvent(
      'delivery',
      'Escaped • ' + time.toFixed(1) + 's • +$' + spot.pay,
    )
  } else
    game.onEvent(
      'clear',
      amnesty
        ? 'Amnesty · Pursuit escaped'
        : escaped
          ? 'Respray worked · Pursuit escaped'
          : changed
            ? 'Car switch worked · Pursuit escaped'
            : 'Pursuit escaped',
    )
}
