import { footActive } from './foot-powers.js'
import { atlas, models } from './models.js'
import { sameLevel } from './access.js'
import { obstructed } from './lots.js'
import { raised } from './island.js'

export const sprayTime = 3
export const sprayPrice = 250

export function seesPlayer(game, c) {
  if (game.support?.mark === c || footActive(game, 'cloak')) return false
  const unit = c.officer || c,
    p = game.p
  if (
    !sameLevel(p, unit) ||
    Math.hypot(unit.x - p.x, unit.y - p.y) >= (c.officer ? 145 : 235)
  )
    return false
  return (raised(unit) && raised(p)) || !obstructed(unit, p)
}

// A new incident or a fresh sighting replaces the old search area. Never
// retain a live reference to the player or to the vehicle being driven.
export function report(game) {
  const { x, y, deck, onFoot } = game.p
  game.search = { x, y, deck: !!deck, onFoot: !!onFoot, at: game.clock }
  if (!onFoot && game.p.style != null) game.search.model = game.p.style
}
export function searching(game) {
  return (
    game.heat &&
    !game.tracked &&
    game.search &&
    game.clock - game.search.at > 0.35
  )
}
export function witness(g, point = g.p) {
  let nearest,
    range = 125
  const view = point === g.p ? g : { p: point }
  for (const c of g.traffic) {
    if (
      c.style !== 8 ||
      c.damage >= 100 ||
      Math.abs(c.x - point.x) >= range ||
      Math.abs(c.y - point.y) >= range
    )
      continue
    const gap = Math.hypot(c.x - point.x, c.y - point.y)
    // Cruising officers watch the road ahead. Behind the cruiser they
    // only notice close passes, unlike units actively searching.
    if (
      gap > 75 &&
      (point.x - c.x) * Math.sin(c.a) - (point.y - c.y) * Math.cos(c.a) < 0
    )
      continue
    if (gap < range && seesPlayer(view, c)) {
      nearest = c
      range = gap
    }
  }
  return nearest
}

export const switchTime = 2
const civilian = (c) =>
  c &&
  !c.boat &&
  c.damage !== 100 &&
  (c.style <= 7 || c.style === 9 || (c.style >= 11 && c.style <= 13))
export function canSwitch(g, c) {
  return (
    searching(g) &&
    g.search.model != null &&
    civilian(c) &&
    g.search.model !== c.style &&
    !g.search.until &&
    !g.search.switchUntil &&
    g.cooldown > switchTime &&
    !g.arrest
  )
}
export function switchCar(g) {
  if (!canSwitch(g, g.p)) return
  g.search.switchUntil = g.clock + switchTime
  g.onEvent('checkpoint', 'New car · Stay unseen for ' + switchTime + 's')
}
export function sprayWarning(g) {
  if ([8, 10, 14, 15, atlas].includes(g.p.style)) return 'Bring a civilian car'
  if (g.p.damage >= 100) return 'Engine disabled'
  if (g.search?.until) return 'Respray already active'
  if (
    g.tracked ||
    g.arrest > 0 ||
    g.airUnit?.locked ||
    witness(g) ||
    g.police.some((c) => seesPlayer(g, c))
  )
    return 'Patrols can see you'
  if (!searching(g)) return 'Wait for the search to start'
  if (g.exiting || g.p.air || g.p.speed > 12) return 'Stop the car first'
  if (g.money < sprayPrice) return 'You need $' + sprayPrice
  return ''
}
export function loadSearch(g, data, check) {
  if (data == null) return
  const { x, y, deck, onFoot, at, sweep, until } = data
  check(
    g.heat > 0 &&
      [x, y, at].every(Number.isFinite) &&
      Math.abs(x) < 20000 &&
      Math.abs(y) < 46000 &&
      typeof deck === 'boolean' &&
      typeof onFoot === 'boolean' &&
      at >= 0 &&
      at <= g.clock,
  )
  if (sweep != null)
    check(Number.isFinite(sweep) && sweep >= at && sweep <= g.clock)
  if (until != null)
    check(
      Number.isFinite(until) &&
        until > g.clock &&
        until <= g.clock + sprayTime &&
        !g.tracked &&
        !g.p.onFoot &&
        !g.p.boat &&
        !!g.p.finish,
    )
  g.search = { x, y, deck, onFoot, at, sweep, until }
  if (data.model != null) {
    check(!onFoot && Number.isInteger(data.model) && models[data.model])
    g.search.model = data.model
  }
  if (data.switchUntil != null) {
    check(
      !until &&
        !g.tracked &&
        !g.p.onFoot &&
        civilian(g.p) &&
        g.search.model != null &&
        g.search.model !== g.p.style &&
        Number.isFinite(data.switchUntil) &&
        data.switchUntil > g.clock &&
        data.switchUntil <= g.clock + switchTime,
    )
    g.search.switchUntil = data.switchUntil
  }
}
