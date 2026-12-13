import { sprayPrice, sprayTime, sprayWarning } from './search.js'
import { powers, loadPower } from './powers.js'
import { indexStreets, approach } from './directions.js'
import { along, core, nearest, span, station } from './island.js'

export const finishes = [
  ['Factory', null],
  ['Flare', '#ff4835'],
  ['Signal', '#ffbe19'],
  ['Lagoon', '#15e4cd'],
  ['Cobalt', '#478bff'],
  ['Orchid', '#cb7cff'],
  ['Pearl', '#eff6ff'],
]
export const condition = (car) => 100 - (car.damage || 0)
export function dent(car, impact, shared = false) {
  if (car.boat || car.onFoot || impact < 80) return
  // Scale with collision energy. A moving car absorbs part of the blow.
  const damage = Math.min(
    42,
    Math.max(1, Math.round(impact ** 2 / (shared ? 16000 : 6250))),
  )
  car.damage = Math.min(100, (car.damage || 0) + damage)
}

// Mark a pull-in alongside the carriageway, clear of crosswalks. The
// coordinates identify the block even if the street compiler reorders it.
const curb = (name, x, y, a = 0) => ({ name, x, y, a, service: true })
const streetBays = [
  [-1932, 2800],
  [7598, 2450],
  [2322, 10859],
  [4801, 15852],
  [3486, 21653],
  [9090, 21790],
  [10795, 27394],
  [4870, 28385],
  [5523, 31993],
  [6414, 36954],
  [14425, 34602],
  [15205, 38741],
  [-1454, -12079],
  [7256, -13934],
].map(([x, y]) => {
  const road = nearest({ x, y })
  return {
    ...along(road, road.len / 2, road.w + 2),
    road,
    name: road.name,
    service: true,
  }
})
const gridBays = [
  curb('Seventh Ave', 2342, 2450, Math.PI),
  curb('Eighth Ave', 1258, -3170),
  curb('Sixth Ave', 3658, 5960),
  curb('Columbus Ave', 58, -15900),
  curb('Fifth Ave', 4742, -10250, Math.PI),
  curb('Central Park West', 1142, -22050, Math.PI),
]
export const bays = [...gridBays, ...streetBays]
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function closest(p, list) {
  return list.reduce((best, b) =>
    distance(p, b) < distance(p, best) ? b : best,
  )
}
export function atBay(p) {
  if (p.deck || p.boat || p.onFoot || p.air > 0) return
  return bays.find((b) => distance(p, b) <= 62)
}

let paths
export function serviceRoute(p, gridRoute) {
  const here = atBay(p)
  if (here) return [p, here]
  if (core(p)) {
    // A bay across the block can be closer by air but farther by road.
    // Skip routes whose straight-line distance already loses.
    let shortest = Infinity,
      best
    for (const bay of gridBays) {
      if (distance(p, bay) >= shortest) continue
      const path = gridRoute(p, bay)
      let travel = 0
      for (let i = 1; i < path.length; i++)
        travel += distance(path[i - 1], path[i])
      if (travel < shortest) {
        shortest = travel
        best = path
      }
    }
    return best
  }
  paths ??= indexStreets(streetBays)
  const path = [p]
  let start = p
  if (p.deck) {
    const t = station(p) < span.len / 2 ? 0 : span.len
    start = along(span, t)
    start.deck = false
    path.push(start)
  }
  const rest = approach(start, streetBays, paths)
  if (rest) return [...path, ...rest]
  // Disconnected waterfront spurs use a bearing to the nearest local bay.
  return [...path, closest(start, streetBays)]
}
export function serviceOptions(game) {
  const p = game.p
  if (
    game.room ||
    p.boat ||
    p.onFoot ||
    game.contract ||
    game.shuttle ||
    game.taxi ||
    game.rescue ||
    game.boostRun
  )
    return null
  const bay = atBay(p)
  const stopped = p.speed <= 12 && !game.exiting && !p.air
  const locked = game.heat || game.clock < game.resetUntil
  const repair = 2 * (p.damage || 0)
  const tow = !bay && !condition(p)
  return {
    bay,
    repair,
    tow,
    paint: 125,
    escape:
      game.heat && game.clock >= game.resetUntil
        ? { cost: sprayPrice, warning: sprayWarning(game) }
        : null,
    ready: !!bay && stopped && !locked,
    canTow: tow && stopped && !locked,
    warning: locked
      ? 'Lose the police first'
      : !stopped
        ? 'Stop the car first'
        : '',
  }
}
export function service(game, op, selection) {
  const opts = serviceOptions(game)
  if (!opts) return false
  const p = game.p
  let cost = 0,
    message
  if (op === 'route') {
    game.vitals.track = null
    game.findBay = !game.findBay
    return true
  }
  if (
    op === 'escape' &&
    opts.bay &&
    opts.escape &&
    !opts.escape.warning &&
    Number.isInteger(selection) &&
    selection > 0 &&
    finishes[selection] &&
    selection !== p.finish
  ) {
    cost = opts.escape.cost
    p.finish = selection
    delete game.search.switchUntil
    game.search.until = game.clock + sprayTime
    message = finishes[selection][0] + ' · Stay unseen for ' + sprayTime + 's'
  } else if (op === 'tow' && opts.canTow) {
    // A recovery only moves a disabled car. Charge up to the balance,
    // so an empty wallet can never strand the player.
    const bay = game.bayRoute.at(-1)
    cost = Math.min(75, game.money)
    p.blaze = null
    game.relocate(bay, false)
    message = 'Towed to ' + bay.name + '  ·  R to repair'
  } else if (opts.ready) {
    if (
      op === 'power' &&
      typeof selection === 'string' &&
      Object.hasOwn(powers, selection) &&
      !game.power &&
      p.damage < 100 &&
      game.money >= powers[selection].price
    ) {
      cost = powers[selection].price
      loadPower(game, selection)
      if (powers[game.goal?.supply]) game.vitals.track = null
      message = powers[selection].name + ' equipped'
    } else if (op === 'repair' && opts.repair && game.money >= opts.repair) {
      cost = opts.repair
      p.damage = 0
      p.boost = 100
      message = 'Repaired  ·  Nitro refilled'
    } else if (
      op === 'patch' &&
      condition(p) < 45 &&
      game.money < opts.repair
    ) {
      p.damage = 55
      message = 'Emergency repair  ·  45% condition'
    } else if (
      op === 'paint' &&
      finishes[selection] &&
      Number.isInteger(selection) &&
      selection !== (p.finish || 0) &&
      game.money >= opts.paint
    ) {
      cost = opts.paint
      p.finish = selection
      message = finishes[selection][0] + ' finish applied'
    } else return false
  } else return false
  if (p.damage < 100) p.blaze = null
  game.money -= cost
  game.findBay = false
  game.onEvent('service', message + (cost ? '  ·  −$' + cost : ''))
  return true
}
