import { footActive } from './foot-powers.js'
import { specs } from './models.js'
import { raised } from './island.js'
import { bridgeLevel, terrainHeight } from './terrain.js'

// Transverse traffic follows its own spline below the bridge deck.
export function sameLevel(p, car) {
  if (p.boat || car.boat) return false
  if (!!p.deck !== !!car.deck && (raised(p) || raised(car))) return false
  if (car.road) return !p.bridge || p.under
  return !p.bridge || !car.bridge || p.under === car.under
}

// Signed distance to the body, measured in the car's local axes.
export function clearance(x, y, car) {
  const dx = x - car.x,
    dy = y - car.y
  const c = Math.cos(car.a),
    s = Math.sin(car.a)
  const trailer = car.cargoId != null
  const side = Math.abs(dx * c + dy * s) - (trailer ? 12 : 10)
  const end = Math.abs(dy * c - dx * s) - (trailer ? 32 : 24)
  if (side > 0 && end > 0) return Math.hypot(side, end)
  return Math.max(side, end)
}

export function nearbyCar(game) {
  const p = game.p
  if (!p.onFoot) return null
  let nearest = null,
    best = 30
  for (const list of [
    game.parked,
    game.traffic,
    game.patrols ?? game.police,
    game.responders ?? [],
  ]) {
    for (const car of list) {
      if (
        car.banked ||
        car.breakdown != null ||
        car.extraction != null ||
        car.cargoId != null ||
        car.site != null ||
        car.blaze ||
        Math.abs(car.x - p.x) > 56 ||
        Math.abs(car.y - p.y) > 56 ||
        !sameLevel(p, car)
      )
        continue
      const gap = clearance(p.x, p.y, car)
      if (gap < 30 && (car.marked || car.boostTarget)) return car
      if (gap < best) {
        nearest = car
        best = gap
      }
    }
  }
  return nearest
}

function blockingCar(game, point, from) {
  const rival = game.match?.street && !game.match.passenger && game.rival
  if (rival && !rival.onFoot && rival.air <= 12 && sameLevel(point, rival)) {
    const gap = clearance(point.x, point.y, rival)
    if (gap < 5 && (!from || gap <= clearance(from.x, from.y, rival)))
      return rival
  }
  for (const list of [
    game.parked,
    game.traffic,
    game.patrols ?? game.police,
    game.responders ?? [],
  ]) {
    for (const car of list) {
      if (
        Math.abs(car.x - point.x) < 41 &&
        Math.abs(car.y - point.y) < 41 &&
        sameLevel(point, car)
      ) {
        const gap = clearance(point.x, point.y, car)
        if (gap < 5 && (!from || gap <= clearance(from.x, from.y, car)))
          return car
      }
    }
  }
}

// For angled streets the door is rarely parallel to either world axis.
// Keep the part of a blocked step that runs along the door or bumper.
function slide(point, car, dx, dy) {
  const x = point.x - car.x,
    y = point.y - car.y
  const c = Math.cos(car.a),
    s = Math.sin(car.a)
  const side = Math.abs(x * c + y * s) - (car.cargoId != null ? 12 : 10)
  const end = Math.abs(y * c - x * s) - (car.cargoId != null ? 32 : 24)
  const u = side > end ? -s : c,
    v = side > end ? c : s
  const along = dx * u + dy * v
  if (Math.abs(along) < 0.2 * Math.hypot(dx, dy)) return
  return { ...point, x: point.x + u * along, y: point.y + v * along }
}

function stop(p) {
  delete p.hornUntil
  p.vx = p.vy = p.speed = p.vz = p.air = p.airtime = p.landing = 0
  p.boosting = p.braking = false
  p.ground = terrainHeight(p)
}

export function parkCurrent(game) {
  const p = game.p
  game.hitched = game.towed = null
  game.parked.push({
    cabId: p.cabId,
    x: p.x,
    y: p.y,
    a: p.a,
    speed: 0,
    style: p.style ?? 9,
    fuel: p.boost,
    space: p.space,
    loan: p.loan,
    courtesy: p.courtesy,
    unitLoan: p.unitLoan,
    crewLoan: p.crewLoan,
    damage: p.damage,
    blaze: p.blaze,
    finish: p.finish,
    deck: p.deck,
    bridge: p.bridge,
    under: p.under,
    lowerLevel: p.lowerLevel,
    parked: true,
  })
}

export function leaveCar(
  game,
  constrain,
  handOff = false,
  preferRight = false,
) {
  const p = game.p
  game.exiting = false
  // At freight and bus stops, try the curbside door before stepping into
  // the adjacent lane. Both ends are fallback exits in tight spots.
  for (const [side, forward] of [
    ...(preferRight || game.shuttle?.car || p.cabId != null
      ? [
          [24, 4],
          [-21, 4],
        ]
      : [
          [-21, 4],
          [21, 4],
        ]),
    [-17, -12],
    [17, -12],
    [0, -34],
    [0, 34],
  ]) {
    const x = p.x + side * Math.cos(p.a) + forward * Math.sin(p.a)
    const y = p.y + side * Math.sin(p.a) - forward * Math.cos(p.a)
    const q = { ...p, x, y }
    bridgeLevel(q)
    if (
      !constrain(q, 4, 4) ||
      Math.hypot(q.x - x, q.y - y) > 3 ||
      clearance(q.x, q.y, p) < 6 ||
      (game.dispute &&
        Math.hypot(game.dispute.driver.x - q.x, game.dispute.driver.y - q.y) <
          13) ||
      blockingCar(game, q)
    )
      continue
    game.reclaim = null
    if (game.search) {
      delete game.search.until
      delete game.search.switchUntil
    }
    if (!handOff) parkCurrent(game)
    game.findBay = false
    Object.assign(p, q, {
      damage: 0,
      blaze: null,
      finish: 0,
      onFoot: true,
      beacon: false,
      marked: false,
      stride: 0,
      sprint: false,
    })
    delete p.space
    delete p.cabId
    stop(p)
    if (game.shuttle) {
      game.shuttle = null
      p.indicator = 0
    }
    const working = !!game.taxi
    game.taxi = null
    if (!handOff)
      game.onEvent('door', working ? 'Off duty · Fare cancelled' : undefined)
    return
  }
  game.onEvent('button', 'No room to get out')
}

function remove(list, car) {
  const index = list.indexOf(car)
  if (index >= 0) list.splice(index, 1)
}

export function enterCar(game, car) {
  game.booking = null
  game.reclaim = null
  const p = game.p
  // Remove both references so following traffic can advance past this spot.
  if (car.lane) remove(car.lane, car)
  if (game.peer) remove(game.peer.police, car)
  for (const list of [
    game.parked,
    game.traffic,
    game.police,
    game.responders ?? [],
  ])
    remove(list, car)
  Object.assign(p, {
    onFoot: false,
    x: car.x,
    y: car.y,
    a: car.a,
    style: car.style,
    cabId: car.cabId,
    space: car.space,
    loan: car.loan,
    courtesy: car.courtesy,
    unitLoan: car.unitLoan,
    crewLoan: car.crewLoan,
    beacon: false,
    marked: !!car.marked,
    boost: car.fuel ?? 100,
    damage: car.damage || 0,
    blaze: null,
    finish: car.finish || 0,
    deck: !!car.deck,
    bridge: car.bridge,
    lowerLevel: car.lowerLevel,
  })
  stop(p)
  bridgeLevel(p)
  if (car.road && p.bridge) p.under = p.lowerLevel = true
  game.invincible = 0.35
  game.arrest = 0
  game.onEvent(
    'door',
    car.parked
      ? 'Back behind the wheel'
      : car.style === 8
        ? 'Police cruiser taken'
        : specs(car).name + ' · ' + specs(car).type,
  )
}

export function walk(game, dt, keys, constrain) {
  const p = game.p
  const dx = Number(keys.has('right')) - Number(keys.has('left'))
  const dy = Number(keys.has('down')) - Number(keys.has('up'))
  const length = Math.hypot(dx, dy)
  const x = p.x,
    y = p.y
  p.sprint =
    length > 0 &&
    (keys.has('boost') || (!!game.encounters?.active && keys.has('brake')))
  const call = game.encounters?.active
  if (length && !(call?.aid && call.hold > 0 && keys.has('brake'))) {
    p.a = Math.atan2(dx, -dy)
    const step =
      ((p.sprint ? 86 : 44) *
        (footActive(game, 'dash') ? 1.65 : 1) *
        (call?.stage === 'carry' ? 0.74 : 1) *
        dt) /
      length
    // Resolve each axis separately so the courier slides along car doors.
    for (const [axis, delta] of [
      ['x', dx],
      ['y', dy],
    ]) {
      if (!delta) continue
      let q = { ...p }
      q[axis] += delta * step
      if (!constrain(q, 4, 4)) continue
      const car = blockingCar(game, q, p)
      if (car && length === 1) {
        q = slide(p, car, dx * step, dy * step)
        if (!q || !constrain(q, 4, 4) || blockingCar(game, q, p)) continue
      } else if (car) continue
      p.deck = q.deck
      p.x = q.x
      p.y = q.y
    }
  }
  bridgeLevel(p)
  p.ground = terrainHeight(p)
  p.vx = (p.x - x) / dt
  p.vy = (p.y - y) / dt
  p.speed = Math.hypot(p.vx, p.vy)
  p.stride += p.speed * dt
}

// Give an abandoned car or a crossing player priority over moving traffic.
export function mustYield(car, obstacle) {
  const dx = obstacle.x - car.x,
    dy = obstacle.y - car.y
  if (Math.abs(dx) > 74 || Math.abs(dy) > 74 || !sameLevel(obstacle, car))
    return false
  const s = Math.sin(car.a),
    c = Math.cos(car.a)
  const ahead = dx * s - dy * c
  if (ahead <= 0) return false
  const side = Math.abs(dx * c + dy * s)
  if (obstacle.onFoot) return ahead < 37 && side < 17
  const angle = obstacle.a - car.a
  return (
    ahead < 38 + 15 * Math.abs(Math.cos(angle)) &&
    side < 21 + 15 * Math.abs(Math.sin(angle))
  )
}

function bodyGap(x, y, angle, car) {
  let gap = Infinity
  for (const offset of [-14, 0, 14]) {
    gap = Math.min(
      gap,
      clearance(
        x + Math.sin(angle) * offset,
        y - Math.cos(angle) * offset,
        car,
      ),
    )
  }
  return gap
}

export function touchesParked(p, parked, prevX, prevY, prevAngle, attached) {
  if (p.air > 12) return false
  for (const car of parked) {
    if (
      car === attached ||
      Math.abs(car.x - p.x) > 62 ||
      Math.abs(car.y - p.y) > 62 ||
      !sameLevel(p, car)
    )
      continue
    // If a newly taken vehicle already overlaps, allow it to pull away.
    const gap = bodyGap(p.x, p.y, p.a, car)
    if (gap < 10 && gap < bodyGap(prevX, prevY, prevAngle, car)) return car
  }
  return false
}
