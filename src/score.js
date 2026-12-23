import { styleScore } from './overtime.js'
import { savedDial } from './dial.js'
import { sameLevel } from './access.js'
// The same ledger follows the player into isolated jobs and back to the city.
export const thresholds = [800, 7500, 23000]
export function scorecard(data, previousCash = 0) {
  const valid = (n) => Number.isSafeInteger(n) && n > 0
  const score = data == null ? previousCash : valid(data.score) ? data.score : 0
  const best = []
  for (const [i, need] of thresholds.entries()) {
    const t = data?.best?.[i]
    best.push(score >= need && (!i || best[i - 1]) && valid(t) ? t : 0)
  }
  return {
    score,
    multiplier: valid(data?.multiplier) ? Math.min(5, data.multiplier) : 1,
    best,
    muted: data?.muted === true,
    ...savedDial(data, best),
  }
}
export function ready(card, i) {
  return card.score >= thresholds[i] && (!i || !!card.best[i - 1])
}
export function award(card, base, win = true) {
  const multiplier = card.multiplier
  const points = Math.min(
    Number.MAX_SAFE_INTEGER - card.score,
    base * multiplier,
  )
  const next = card.best.indexOf(0)
  const unlocked =
    card.score < thresholds[next] && card.score + points >= thresholds[next]
  card.score += points
  if (win) card.multiplier = Math.min(5, multiplier + 1)
  return { points, multiplier, unlocked }
}
export function earn(game, cash, label) {
  game.money += cash
  if (!game.contract) score(game, cash, label, true)
}
function score(game, base, label, win) {
  if (game.contract?.overtime) return styleScore(game, base, label)
  const prize = award(game.radio, base, win)
  game.scoreFlash = { ...prize, label, until: game.clock + 3.2 }
  game.onEvent('score')
}
export function breakStreak(game) {
  if (game.contract || game.radio.multiplier === 1) return
  game.radio.multiplier = 1
  game.scoreFlash = { label: 'Back to ×1', until: game.clock + 3 }
  game.onEvent('score')
}

// Threading past a moving car at speed. The pass only pays once the gap has
// opened again without a collision, and each car counts once in a while.
const closest = 34,
  settle = 0.32
export function closeCall(game) {
  const p = game.p,
    near = (game.near ??= { cars: new WeakMap(), streak: 0, last: -9 })
  if (game.invincible > 0) {
    near.car = null
    near.streak = 0
    return
  }
  if (near.car && game.clock - near.at >= settle) {
    near.streak = game.clock - near.last < 4 ? Math.min(5, near.streak + 1) : 1
    near.last = game.clock
    near.car = null
    p.boost = Math.min(100, p.boost + 6)
    score(
      game,
      20 * near.streak,
      near.streak > 1 ? 'Close call ×' + near.streak : 'Close call',
      false,
    )
  }
  if (p.air || p.speed < 200 || near.car) return
  const s = Math.sin(p.a),
    c = Math.cos(p.a)
  for (const car of game.traffic) {
    const dx = car.x - p.x,
      dy = car.y - p.y
    if (Math.abs(dx) > 45 || Math.abs(dy) > 45 || !(car.speed > 20)) continue
    const ahead = dx * s - dy * c,
      side = Math.abs(dx * c + dy * s)
    if (Math.abs(ahead) > 16 || side > closest || !sameLevel(p, car)) continue
    const relative = Math.hypot(
      p.vx - Math.sin(car.a) * car.speed,
      p.vy + Math.cos(car.a) * car.speed,
    )
    if (relative < 130 || game.clock - (near.cars.get(car) ?? -9) < 5) continue
    near.cars.set(car, game.clock)
    near.car = car
    near.at = game.clock
    return
  }
}

// A jump counts on touchdown, a slide when the tires grip again.
// Overtime keeps its own score. Other job attempts never award stunt points.
export function stunt(game, dt) {
  const p = game.p
  if (
    (game.contract && !game.contract.overtime) ||
    p.boat ||
    p.onFoot ||
    game.invincible > 0 ||
    !game.vitals.health ||
    game.clock < game.resetUntil ||
    game.clock - game.lastPedestrianHit < 1
  ) {
    game.trick = null
    if (game.near) game.near.car = null
    return
  }
  if (!game.contract && !game.match) closeCall(game)
  const s = (game.trick ??= { height: 0, slide: 0 })
  if (p.air) {
    s.slide = 0
    s.height = Math.max(s.height, p.air)
    if (
      p.air > 14 &&
      !s.clearance &&
      game.traffic.some(
        (c) =>
          Math.abs(p.x - c.x) < 15 &&
          Math.hypot(p.x - c.x, p.y - c.y) < 15 &&
          sameLevel(p, c),
      )
    )
      s.clearance = true
    return
  }
  if (s.height >= 18 && p.landing) {
    const m = Math.floor(s.height / 9)
    const bonus = s.clearance ? 250 : 0
    score(
      game,
      50 * Math.min(20, m) + bonus,
      m + (bonus ? ' m over traffic' : ' m jump'),
      false,
    )
  }
  delete s.clearance
  s.height = 0
  const lateral = Math.abs(p.vx * Math.cos(p.a) + p.vy * Math.sin(p.a))
  if (lateral > 52 && p.speed > 115) s.slide += dt
  else {
    if (s.slide >= 0.32 && p.speed > 95 && lateral <= 52)
      score(game, Math.min(500, Math.round(s.slide * 20) * 10), 'Drift', false)
    s.slide = 0
  }
}
