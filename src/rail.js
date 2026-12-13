import {
  cab,
  canTakeOver,
  stopsServed,
  spanOf,
  limit,
  approach,
  driveCab,
  fare,
  checkCab,
} from './metro.js'
import { stations } from './places.js'
import { earn } from './score.js'

// Fictional local services. The existing express trips and timed crew
// transfers remain direct. Each local runs in both directions.
export const locals = [
  {
    name: 'West',
    color: '#67bfff',
    stops: [1, 0, 3, 6, 7, 9, 11, 13],
    seconds: 19,
  },
  {
    name: 'East',
    color: '#50eab0',
    stops: [2, 5, 10, 12, 16, 15, 14],
    seconds: 17,
  },
  {
    name: 'Crosstown',
    color: '#ff9962',
    stops: [0, 4, 5, 8, 14, 15, 16],
    seconds: 15,
  },
]
export const dwell = 4
export const spacing = 408
export const carNumber = (x) => Math.round(x / spacing) + 2
export const finalStop = (r) =>
  r.index === (r.dir > 0 ? locals[r.line].stops.length - 1 : 0)
export function departures(place) {
  const here = stations.indexOf(place)
  const list = []
  locals.forEach(({ stops, name }, line) => {
    const index = stops.indexOf(here)
    for (const dir of [1, -1]) {
      if (index < 0 || stops[index + dir] == null) continue
      const terminal = stations[dir === 1 ? stops.at(-1) : stops[0]]
      list.push({ line, dir, name, terminal })
    }
  })
  return list
}
export function localAvailable(g) {
  return (
    !!g.room?.station &&
    !g.room.to &&
    !g.contract &&
    !g.heat &&
    !g.rescue &&
    !g.boostRun &&
    !g.taxi &&
    !g.shuttle &&
    !g.ferry &&
    !g.encounters.active
  )
}
export function boardLocal(g, line, dir, driving = false) {
  if (
    !localAvailable(g) ||
    !departures(g.room.place).some((q) => q.line === line && q.dir === dir)
  )
    return false
  const room = g.room,
    index = locals[line].stops.indexOf(stations.indexOf(room.place))
  room.local = {
    line,
    dir,
    index,
    origin: index,
    phase: 'ride',
    parcel: 0,
    combo: 0,
    done: 0,
    cash: 0,
    exit: null,
  }
  if (driving) room.local.cab = cab(room.local)
  room.to = stations[locals[line].stops[index + dir]]
  Object.assign(room.actor, { x: 0, y: 0, a: 0, stride: 0, speed: 0 })
  room.elapsed = 0
  g.playing = true
  g.onEvent('rail')
  return true
}
export function takeControls(g) {
  const room = g.room
  if (!canTakeOver(room)) return false
  const r = room.local,
    motion = trainMotion(room)
  const fraction = motion.offset / ((locals[r.line].seconds - 3) * 520)
  r.cab = cab(r, fraction, motion.speed * limit)
  g.onEvent('rail', 'You have the controls')
  return true
}
// Signed coach and bench positions are in train coordinates. The first
// sender faces the boarding point. Later runs use both ends of the train.
export function assignment(r) {
  const n = Math.abs(r.index - r.origin)
  const side = r.dir * (r.line === 1 ? -1 : 1)
  const [from, to] = [
    [0, 408],
    [324, -324],
    [-408, 492],
    [408, 0],
    [84, -492],
    [-324, 408],
    [492, -408],
  ][n]
  const y = (n % 2 ? 1 : -1) * 56
  // The introductory pair can both be reached from the centre aisle.
  // Later handoffs require walking up to the correct bench.
  const reach = n === 0 ? 61 : 42
  return [
    { x: side * from, y, reach },
    { x: side * to, y: -y, reach },
  ]
}
export function mailTarget(r) {
  if (!r.cab && r.phase === 'ride' && r.parcel < 2)
    return assignment(r)[r.parcel]
}
export const inReach = (actor, q) =>
  !!q && Math.hypot(actor.x - q.x, actor.y - q.y) <= q.reach

function leaveLocal(g) {
  const room = g.room,
    r = room.local
  const message = r.cab
    ? room.place.name + ' · ' + stopsServed(r.cab) + ' · $' + r.cab.earnings
    : r.done
      ? room.place.name + ' · ' + r.done + ' delivered · $' + r.cash
      : room.place.name
  room.local = null
  room.to = null
  room.elapsed = 1.6
  Object.assign(room.actor, { x: 0, y: -43, a: Math.PI, stride: 0, speed: 0 })
  g.onEvent('door', message)
}
export const lastLeg = (r) => locals[r.line].stops[r.index + 2 * r.dir] == null
export const leaving = (r) =>
  r.exit === r.index + (r.phase === 'ride' ? r.dir : 0)
export function selectExit(g, index) {
  const r = g.room?.local
  if (
    !r ||
    r.cab?.auto ||
    !Number.isInteger(index) ||
    (index - r.index) * r.dir <= 0
  )
    return false
  const stop = locals[r.line].stops[index]
  if (stop == null) return false
  r.exit = r.exit === index ? null : index
  g.onEvent(
    'checkpoint',
    r.exit == null ? 'Staying aboard' : 'Getting off at ' + stations[stop].name,
  )
  return true
}
export function requestPlatform(g) {
  const r = g.room?.local
  if (!r) return
  if (r.phase === 'stop') return leaveLocal(g)
  if (r.cab) {
    if (r.cab.auto) return
    r.cab.auto = true
    r.exit = r.index + r.dir
    g.onEvent('rail', 'Handed over · Getting off next')
    return
  }
  if (lastLeg(r)) return g.onEvent('button', 'Last stop · ' + g.room.to.name)
  selectExit(g, r.index + r.dir)
}
export function railAction(g) {
  const room = g.room,
    r = room.local
  if (r.phase === 'stop') return leaveLocal(g)
  if (r.cab) {
    if (!r.cab.auto && approach(room).aligned) arrive(g)
    return
  }
  const q = mailTarget(r)
  if (!q) return requestPlatform(g)
  if (!inReach(room.actor, q)) {
    g.onEvent('button', 'Move to the gold ring · Car ' + carNumber(q.x))
    return
  }
  if (r.parcel === 0) {
    r.parcel = 1
    g.onEvent('pickup', 'Parcel collected · Car ' + carNumber(mailTarget(r).x))
    return
  }
  r.parcel = 2
  r.done++
  r.combo++
  const early = locals[r.line].seconds - room.elapsed >= 5
  const bonus = r.combo % 3 === 0 ? 180 : 0
  const pay = 95 + (early ? 35 : 0) + bonus
  r.cash += pay
  earn(g, pay, 'Night Mail')
  g.onEvent(
    'delivery',
    (bonus ? 'Three in a row' : early ? 'Early delivery' : 'Delivered') +
      ' · +$' +
      pay,
  )
}

// A continuous centre aisle leads through the narrow gangways. Upholstered
// benches, poles and the ends of each coach are solid.
export function aisle(x, y) {
  if (Math.abs(x) > spacing + 184 || Math.abs(y) > 66) return false
  const u = Math.abs(x - Math.round(x / spacing) * spacing)
  if (u > 177) return Math.abs(y) <= 15
  if (Math.abs(y) > 34 && (u < 111 || u > 155)) return false
  return Math.hypot(u - 112, Math.abs(y) - 26) > 10
}
function move(a, dt, keys) {
  const dx = Number(keys.has('right')) - Number(keys.has('left'))
  const dy = Number(keys.has('down')) - Number(keys.has('up'))
  const len = Math.hypot(dx, dy)
  a.sprint = keys.has('boost')
  a.speed = 0
  if (!len) return
  a.a = Math.atan2(dx, -dy)
  const step = (dt * (a.sprint ? 116 : 72)) / len
  const x = a.x,
    y = a.y
  if (aisle(x + step * dx, y)) a.x += step * dx
  if (aisle(a.x, y + step * dy)) a.y += step * dy
  else if (dy * y < 0) {
    // Slide around the round poles when walking back to the aisle.
    // Otherwise an approach along a bench can wedge the actor against
    // both surfaces, especially with just one touch button depressed.
    const u = a.x - Math.round(a.x / spacing) * spacing
    const away = Math.sign(u) * (Math.abs(u) < 112 ? -1 : 1)
    if (aisle(a.x + away * step, y)) a.x += away * step
  }
  const distance = Math.hypot(a.x - x, a.y - y)
  a.stride += distance
  a.speed = distance / dt
}
function arrive(g) {
  const room = g.room,
    r = room.local
  let notice
  if (r.cab) {
    const c = r.cab
    if (!c.auto) {
      const { pay, precision } = fare(room, lastLeg(r))
      notice = (precision ? 'Precision stop' : 'Station served') + ' · +$' + pay
      earn(g, pay, 'Subway')
    }
    c.position -= spanOf(r)
    c.speed = c.assist = 0
    c.started = c.miss = false
  }
  if (r.parcel !== 2) r.combo = 0
  const missed = r.parcel === 1
  r.parcel = 0
  r.phase = 'stop'
  r.index += r.dir
  room.place = room.to
  room.elapsed = 0
  g.excursion = g.returnPoint ? room.place.name : null
  g.arriving = true
  g.nextStream = 0
  Object.assign(g.p, { x: room.place.x, y: room.place.y, a: room.place.a })
  g.onEvent(
    'rail',
    notice ??
      (missed ? 'Missed handoff · ' + room.place.name : room.place.name),
  )
}
export function railStep(g, dt, keys) {
  const room = g.room,
    r = room.local,
    line = locals[r.line]
  if (!r.cab) move(room.actor, dt, keys)
  if (r.phase === 'ride') {
    if (r.cab) {
      const before = approach(room)
      if (!driveCab(room, dt, keys)) {
        if (
          !r.cab.auto &&
          !before.cue &&
          before.offset > 14 &&
          approach(room).cue
        )
          g.onEvent('brakeCue')
        return
      }
    } else if (room.elapsed < line.seconds) return
    arrive(g)
  } else if (
    (r.cab?.auto || leaving(r) || finalStop(r)) &&
    room.elapsed >= (r.cab ? dwell : 0.9)
  ) {
    leaveLocal(g)
  } else if (room.elapsed >= dwell) {
    room.to = stations[line.stops[r.index + r.dir]]
    room.elapsed = 0
    r.phase = 'ride'
    g.onEvent('rail')
  }
}

export function restoreLocal(g, data, check) {
  const room = g.room,
    r = data.room.local
  if (!r) return
  const l = locals[r.line]
  check(
    room.station &&
      room.to &&
      !data.run &&
      !data.rescue &&
      !data.boostRun &&
      !data.taxi &&
      !data.shuttle &&
      !g.heat &&
      !g.p.boat &&
      !g.p.deck,
  )
  check(
    l &&
      Number.isInteger(r.line) &&
      [1, -1].includes(r.dir) &&
      [r.origin, r.index, r.combo, r.cash, r.done, r.parcel].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) &&
      l.stops[r.origin] != null &&
      l.stops[r.index] != null &&
      r.parcel <= 2 &&
      (r.exit === null ||
        (Number.isInteger(r.exit) &&
          l.stops[r.exit] != null &&
          (r.exit - r.index) * r.dir >= (r.phase === 'ride' ? 1 : 0))),
  )
  const riding = r.phase === 'ride'
  const n = (r.index - r.origin) * r.dir
  check(
    (riding || r.phase === 'stop') &&
      n >= 0 &&
      (riding || n > 0) &&
      room.place === stations[l.stops[r.index]] &&
      room.to === stations[l.stops[r.index + (riding ? r.dir : 0)]] &&
      Number.isFinite(room.elapsed) &&
      room.elapsed >= 0 &&
      room.elapsed < (riding ? (r.cab ? Infinity : l.seconds) : dwell) &&
      aisle(room.actor.x, room.actor.y) &&
      [room.actor.a, room.actor.speed, room.actor.stride].every(
        Number.isFinite,
      ),
  )
  check(
    (riding || !r.parcel) &&
      r.combo <= r.done &&
      r.done <= n + Number(r.parcel === 2) &&
      (r.parcel !== 2 || r.combo > 0) &&
      r.cash >= 95 * r.done &&
      r.cash <= 130 * r.done + 180 * Math.floor(r.done / 3),
  )
  check(Math.hypot(g.p.x - room.place.x, g.p.y - room.place.y) < 100)
  room.local = { ...r }
  if (r.cab != null) {
    checkCab(r, check)
    room.local.cab = { ...r.cab }
  }
}
// Smooth acceleration over the first and last three seconds. Integrate
// this same curve for tunnel lamps, platform position and wheel noise.
export function trainMotion(room) {
  const r = room?.local
  if (!r || r.phase === 'stop') return { speed: 0, offset: 0 }
  const length = locals[r.line].seconds
  if (r.cab)
    return {
      speed: Math.abs(r.cab.speed) / limit,
      offset:
        Math.max(0, Math.min(1, r.cab.position / spanOf(r))) *
        (length - 3) *
        520,
    }
  const t = Math.min(room.elapsed, length - room.elapsed)
  const integrated = t < 3 ? (t * t) / 6 : t - 1.5
  return {
    speed: Math.min(1, t / 3),
    offset:
      520 * (room.elapsed < length / 2 ? integrated : length - 3 - integrated),
  }
}
