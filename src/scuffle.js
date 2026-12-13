import { walkers, warnWalkers } from './walkers.js'
import { witness } from './search.js'

export function canPunch(g) {
  return (
    g.p.onFoot &&
    !g.p.boat &&
    !g.p.bridge &&
    !g.p.under &&
    !g.p.deck &&
    !g.match &&
    !g.room &&
    !g.contract &&
    !g.shuttle &&
    !g.waitingBus &&
    !g.taxi &&
    !g.rescue &&
    !g.boostRun &&
    !g.getaway &&
    !g.fight &&
    !g.clash &&
    !g.dispute &&
    !g.tail &&
    !g.reclaim &&
    !g.encounters.active &&
    g.clock >= g.resetUntil &&
    g.vitals.health > 0
  )
}

// Re-query the live crowd on the press. A pedestrian in
// front must be reachable at street level without crossing parked cars.
export function withinReach(g, clear) {
  const p = g.p,
    fx = Math.sin(p.a),
    fy = -Math.cos(p.a)
  let best = 32,
    target
  walkers(
    { x: p.x, y: p.y, w: 100, h: 100 },
    g.clock,
    (x, y, a, stride, id, scale, key, motion) => {
      if (
        Math.abs(x - p.x) > 34 ||
        Math.abs(y - p.y) > 34 ||
        g.contacts.has(key) ||
        g.runners.has(key)
      )
        return
      const dx = x - p.x,
        dy = y - p.y,
        d = Math.hypot(dx, dy)
      if (d > 27 || dx * fx + dy * fy < d * 0.25) return
      const score = d + Math.abs(dx * fy - dy * fx) * 0.3
      if (score >= best || !clear({ x, y })) return
      best = score
      target = { x, y, a, stride, id, scale, key, crossing: !!motion }
    },
    null,
    false,
    g.crosswalks,
  )
  return target
}

// Detach exactly one person from the scheduled crowd. Reuse the fleeing
// driver simulation so that they avoid parked cars, walls and the player.
export function retreat(g, walker, actor) {
  const { id, key } = walker
  const list = g.encounters.drivers
  g.contacts.set(key, { time: g.clock, until: g.clock + 5.5, aided: true })
  if (list.length >= 6) list.shift()
  list.push({
    x: actor.x,
    y: actor.y,
    a: Math.atan2(actor.x - g.p.x, g.p.y - actor.y),
    stride: 0,
    age: 0,
    side: id % 2 ? 1 : -1,
    id,
    fleeing: true,
  })
}
export function provoke(g, o) {
  const e = g.encounters
  const reported = g.heat || witness(g) || e.reportUntil > g.clock
  e.reportUntil = g.clock + 8
  // Delay ambient street calls long enough for the block to clear.
  e.ready = Math.max(e.ready, g.clock + 5)
  g.contacts.set(o.key, { time: g.clock, until: g.clock + 21, aided: true })
  warnWalkers(g, true)
  const stays = !o.crossing && (Math.imul(o.key, 0x9e3779b1) >>> 0) % 3 === 0
  if (stays && !reported) return true
  retreat(g, o, o)
  g.onEvent('punch')
  if (reported) g.alertPolice('Street fight · Police alerted')
  else g.onEvent('incident', 'Crowd scattered')
  return false
}
export function downed(g, walker, actor) {
  g.contacts.set(walker.key, {
    time: g.clock,
    x: actor.x,
    y: actor.y,
    angle: actor.a,
    distance: actor.stride,
    id: walker.id,
    scale: walker.scale,
    spin: 1.55,
    dx: 0,
    dy: 0,
    duration: 0.31,
    height: 3,
  })
  g.alertPolice('Pedestrian down · Police alerted')
}
export function checkWalker(g, f, data, check) {
  const w = f.walker
  check(
    !data.run &&
      !f.clash &&
      !f.roadside &&
      !data.dispute &&
      !g.heat &&
      f.id === -1 &&
      f.team === -1 &&
      Array.isArray(f.actors) &&
      f.actors.length === 1 &&
      f.actors[0]?.type === 0 &&
      f.actors[0].health > 0 &&
      Number.isSafeInteger(w.key) &&
      Number.isSafeInteger(w.id) &&
      Number.isFinite(w.scale) &&
      w.scale > 0 &&
      w.scale < 2,
  )
  const shadow = g.contacts.get(w.key)
  check(
    shadow?.aided === true &&
      Number.isFinite(shadow.until) &&
      shadow.until > g.clock &&
      shadow.until <= g.clock + 21.01,
  )
}
