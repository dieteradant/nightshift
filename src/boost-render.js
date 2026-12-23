import { ferries } from './harbor.js'
import { lines } from './shuttle.js'
import { glow, box } from './city.js'
import { crews } from './dispatch.js'
import { dropRadius, ownerOf } from './boost.js'

const marks = crews.map((c) => new Path2D(c.mark))
const tau = Math.PI * 2
export const pinColor = '#ff86d6'
export function targetColor(g) {
  if (g.vitals?.track?.startsWith('amnesty@')) return '#66cdff'
  if (g.ferry) return ferries[g.ferry.line].color
  if (g.shuttle?.cab) return '#ffcb54'
  if (g.shuttle) return lines[g.shuttle.line].color
  if (g.contract?.job.turf != null) return crews[g.contract.job.team].color
  if (g.encounters.active)
    return ['return', 'carry'].includes(g.encounters.active.stage)
      ? '#58ffda'
      : '#ff8466'
  if (g.rescue) return g.rescue.kind === 'fire' ? '#ff914b' : '#74dfff'
  if (g.waypoint && g.goal === g.waypoint) return pinColor
  const r = g.boostRun
  if (r) return crews[r.taken ? r.buyer : ownerOf(r.buyer)].color
}
function circle(g, r, color, width, end = tau) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.arc(0, 0, r, -Math.PI / 2, end - Math.PI / 2)
  g.stroke()
}
export function badge(g, crew, x, y, r) {
  const color = crews[crew].color
  g.save()
  g.translate(x, y)
  g.scale(r / 20, r / 20)
  box(g, -20, -20, 40, 40, '#06101ef5', 20)
  circle(g, 19, color, 2)
  g.scale(0.83, 0.83)
  g.translate(-16, -12)
  g.fillStyle = color
  g.fill(marks[crew])
  g.restore()
}
export function boostMark(g, game) {
  const goal = game.goal,
    r = game.boostRun,
    time = game.clock
  if (!goal) return
  const crew = r.taken ? r.buyer : ownerOf(r.buyer),
    color = crews[crew].color
  const size = r.taken ? dropRadius : 34
  g.save()
  g.translate(goal.x, goal.y)
  glow(g, 0, 0, size * 1.6, color, 0.21 + 0.06 * Math.sin(time * 5))
  circle(g, size, '#071323bf', 5)
  circle(g, size, color, 2)
  if (r.hold) circle(g, size - 5, '#fff', 5, r.hold * tau)
  else {
    g.save()
    g.rotate(time * 0.42)
    g.setLineDash([12, 8])
    circle(g, size - 6, color, 2)
    g.restore()
  }
  const y = -size - 24 + Math.sin(time * 4) * 3
  badge(g, crew, 0, y, 18)
  g.fillStyle = color
  g.translate(0, y + 23)
  g.fill(new Path2D('M-6 0H6L0 6Z'))
  g.restore()
}
export function hunterMark(g, car, time) {
  const color = crews[car.crew].color
  g.save()
  g.translate(car.x, car.y)
  glow(g, 0, 0, 47, color, 0.33)
  g.translate(0, -38 + Math.sin(time * 5) * 3)
  g.fillStyle = color
  g.fill(new Path2D('M-10 -7L0 -2L10 -7V0L0 6L-10 0Z'))
  g.restore()
}
export function boostMap(g, game, x, y, w, h, full) {
  const r = game.boostRun
  if (r) {
    const goal = game.goal
    if (goal)
      badge(g, r.taken ? r.buyer : ownerOf(r.buyer), x(goal.x), y(goal.y), 15)
    for (const c of r.hunters) badge(g, c.crew, x(c.x), y(c.y), 12)
  } else if (
    !full &&
    !game.contract &&
    !game.taxi &&
    !game.getaway &&
    game.p.onFoot
  ) {
    for (const c of game.traffic) {
      if (c.crew == null) continue
      const u = x(c.x),
        v = y(c.y)
      if (u > 0 && u < w && v > 0 && v < h) badge(g, c.crew, u, v, 10)
    }
  }
}
