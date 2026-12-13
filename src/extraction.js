import { along, roads } from './island.js'
import { sameLevel, clearance } from './access.js'
import { earn } from './score.js'

export const pullTime = 1.1
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const point = (q) => ({ ...q, direct: true })
function site(name, road, side, from, at, to, style, seconds, pay) {
  const r = roads[road]
  const curb = (s, d = 0) =>
    point(
      r
        ? along(r, s, side * (r.w + 7 - d))
        : { x: 1303 - d, y: from - s, a: 0 },
    )
  const wreck = curb(at, 21)
  return {
    name,
    style,
    seconds,
    pay,
    start: curb(r ? from : 0),
    door: curb(at),
    safe: curb(to),
    wreck,
  }
}
export const extractions = [
  site('Eighth Ave', null, 1, 4780, 140, 347, 0, 9, 425),
  site('Reade St', 1728, 1, 84, 255, 536, 5, 8, 575),
  site('Orchard St', 2083, 1, 85, 318, 652, 3, 7, 750),
]
export const withinDoor = (p, q) =>
  distance(p, q.door) < 27 && clearance(p.x, p.y, q.wreck) < 26
export const accident = (g) => g.parked.find((c) => c.extraction != null)
export function stageAccident(g, id, live) {
  const site = extractions[id]
  if (!site) return false
  const old = g.parked.find(
    (c) => c.wreckSince != null && c !== g.towed && distance(c, site.wreck) < 1,
  )
  const blocks = (c) =>
    c !== old &&
    sameLevel(c, site.wreck) &&
    (distance(c, site.wreck) < 53 ||
      clearance(site.start.x, site.start.y, c) < 6 ||
      clearance(site.safe.x, site.safe.y, c) < 15)
  if (
    g.parked.some(blocks) ||
    (!g.p.onFoot && blocks(g.p)) ||
    g.responders.some(blocks) ||
    g.traffic.some(blocks)
  ) {
    if (!live) g.onEvent('button', 'Rescue site blocked · Clear the lane')
    return false
  }
  if (!live) {
    g.visitCity({ ...site.start, name: site.name, kind: 'street' })
    if (!g.p.onFoot || distance(g.p, site.start) > 2) return false
  }
  if (old) g.parked.splice(g.parked.indexOf(old), 1)
  const { x, y, a } = site.wreck
  g.parked.push({
    x,
    y,
    a,
    style: site.style,
    speed: 0,
    parked: true,
    extraction: id,
    deck: false,
    damage: 100,
    wreckSince: g.clock,
    blaze: {
      started: g.clock,
      water: 0,
      sent: true,
      incident: -2 - g.clock,
      duration: site.seconds,
    },
  })
  g.encounters.active = {
    aid: true,
    id,
    stage: 'trapped',
    started: live,
    elapsed: 0,
    hold: 0,
    limit: site.seconds,
  }
  g.playing = true
  g.onEvent('incident', 'Passenger trapped · Reach the door')
  return true
}
export function tickExtraction(g, r, dt, keys, end) {
  const q = extractions[r.id],
    car = accident(g)
  if (!g.p.onFoot || !car || distance(g.p, car) > 850)
    return end(g, 'Rescue abandoned')
  if (!r.started && !keys.size) {
    // The map drop waits for input. Hold the fire clock as well as the HUD.
    if (car.blaze) car.blaze.started = g.clock
    return
  }
  r.started = true
  r.elapsed += dt
  if (r.elapsed + 1e-8 >= r.limit) return end(g, 'Rescue window closed')
  if (r.stage === 'trapped') {
    if (!car.blaze) return end(g, 'Rescue window closed')
    if (keys.has('brake') && withinDoor(g.p, q)) {
      r.hold += dt
      if (r.hold + 1e-8 >= pullTime) {
        r.stage = 'carry'
        r.hold = 0
        r.limit = r.elapsed + 14
        g.onEvent('pickup', 'Passenger free · Reach the medic')
      }
    } else r.hold = 0
    return
  }
  if (distance(g.p, q.safe) < 27) {
    const people = g.encounters.drivers
    while (people.length >= 6) people.shift()
    people.push({
      x: g.p.x,
      y: g.p.y,
      a: q.safe.a,
      stride: 0,
      age: 1.6,
      id: 9,
      side: 1,
      turned: true,
    })
    people.push({
      x: q.safe.x,
      y: q.safe.y,
      a: q.safe.a,
      stride: 0,
      age: 1.6,
      id: 6,
      side: 1,
      turned: true,
    })
    g.encounters.saved = (g.encounters.saved || 0) + 1
    end(g)
    earn(g, q.pay, 'Rescue')
    g.onEvent('delivery', 'Passenger safe  +$' + q.pay)
  }
}
export function restoreExtraction(g, r, check) {
  const cars = g.parked.filter((c) => c.extraction != null)
  if (!r?.aid) {
    check(!cars.length)
    return
  }
  const q = extractions[r.id],
    c = cars[0]
  check(
    Number.isInteger(r.id) &&
      q &&
      cars.length === 1 &&
      c.extraction === r.id &&
      c.style === q.style &&
      c.a === q.wreck.a &&
      c.parked &&
      c.damage === 100 &&
      distance(c, q.wreck) < 0.01 &&
      !c.speed &&
      !c.deck &&
      c.wreckSince != null &&
      c.space == null &&
      c.site == null &&
      c.breakdown == null,
  )
  check(
    g.p.onFoot &&
      !g.room &&
      !g.contract &&
      !r.theft &&
      !r.car &&
      typeof r.started === 'boolean' &&
      [r.elapsed, r.hold, r.limit].every((t) => Number.isFinite(t) && t >= 0) &&
      r.elapsed < r.limit,
  )
  if (r.stage === 'trapped')
    check(
      c.blaze?.duration === q.seconds &&
        r.limit === q.seconds &&
        r.hold < pullTime &&
        Math.abs(g.clock - c.blaze.started - r.elapsed) < 0.03,
    )
  else
    check(
      r.stage === 'carry' &&
        r.started &&
        r.hold === 0 &&
        r.limit >= 14 &&
        r.limit <= 14 + q.seconds,
    )
  g.encounters.active = { ...r }
}
