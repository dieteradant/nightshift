import { findModel, matches, canScout } from './salvage.js'
import { recyclable } from './models.js'
import { sameLevel } from './access.js'
import { bays, finishes } from './service.js'
import { sprayTime } from './search.js'
import { glow, line, box } from './city.js'

const gold = '#ffbd60'
const tool = new Path2D(
  'M2 -9Q5 -12 9 -10L5 -6L6 -3L9 -2L13 -6Q14 2 6 3L-4 13Q-9 16 -11 10L0 -1Q-2 -6 2 -9Z',
)
export function wrench(g, x, y, r) {
  g.save()
  g.translate(x, y)
  g.scale(r / 18, r / 18)
  box(g, -20, -20, 40, 40, '#06101b', 12)
  box(g, -17, -17, 34, 34, gold, 10)
  g.fillStyle = '#06101b'
  g.fill(tool)
  g.restore()
}
export function serviceMarks(g, view, time) {
  for (const b of bays) {
    if (
      Math.abs(b.x - view.x) > view.w / 2 + 130 ||
      Math.abs(b.y - view.y) > view.h / 2 + 130
    )
      continue
    g.save()
    g.translate(b.x, b.y)
    g.rotate(b.a)
    box(g, -18, -49, 36, 98, '#081622a6', 3)
    for (const d of [-1, 1]) {
      line(g, d * 18, -47, d * 18, 47, '#ffb847b9', 1.8)
      for (let i = 0; i < 5; i++) {
        const x = -17 + i * 7
        line(g, x, d * 44, x + 5, d * 37, gold, 2.4)
      }
    }
    g.restore()
    glow(g, b.x, b.y, 62, gold, 0.24)
    const x = b.x + Math.sin(b.a) * 63,
      y = b.y - Math.cos(b.a) * 63
    wrench(g, x, y + Math.sin(time * 3) * 2, 16)
  }
}
export function fumes(g, c, time) {
  if (!(c.damage >= 55)) return
  const level = c.damage >= 100 ? 3 : c.damage >= 70 ? 2 : 1
  const s = Math.sin(c.a),
    k = Math.cos(c.a)
  g.save()
  g.translate(c.x + s * 18, c.y - k * 18)
  for (let i = 0; i < level * 4; i++) {
    const t = (time * 1.1 + i / (level * 4)) % 1
    const trail = Math.min(c.speed, 118) * t * 0.55
    const x = (6 + 13 * t) * Math.sin(5 * t + i * 8) + s * -trail + 14 * t
    const y = -32 * t + k * trail
    const r = 5 + 16 * t
    const fog = g.createRadialGradient(x, y, 0, x, y, r)
    fog.addColorStop(0, level === 3 ? '#131423' : '#d7e5f3')
    fog.addColorStop(1, level === 3 ? '#19182700' : '#d7e5f300')
    g.globalAlpha = (1 - t) * 0.65
    g.fillStyle = fog
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  g.restore()
}

export function salvageMarks(g, game, cars) {
  if (!canScout(game) || (game.scout == null && !game.salvage.some(Boolean)))
    return
  for (const c of cars) {
    if (
      c.deck ||
      (game.scout != null
        ? !matches(game, c)
        : game.salvage[c.style] ||
          c.crew != null ||
          !recyclable(c) ||
          !sameLevel(game.p, c)) ||
      Math.hypot(c.x - game.p.x, c.y - game.p.y) > 260
    )
      continue
    g.save()
    g.translate(c.x, c.y - 34 + 1.5 * Math.sin(game.clock * 4))
    g.rotate(Math.PI / 4)
    box(g, -6, -6, 12, 12, '#071320', 2)
    box(g, -4, -4, 8, 8, gold, 1)
    g.restore()
  }
}

// Give the nearest matching car an edge bearing if it is outside the radar.
export function scoutMap(g, game, x, y, w, h) {
  const c = findModel(game)
  if (!c) return
  const dx = x(c.x) - w / 2,
    dy = y(c.y) - h / 2
  const dist = Math.hypot(dx, dy),
    radius = w * 0.44
  g.save()
  g.translate(w / 2, h / 2)
  g.rotate(Math.atan2(dy, dx))
  g.translate(Math.min(radius, dist), 0)
  if (dist > radius) {
    g.lineWidth = 5
    g.strokeStyle = '#091420'
    g.fillStyle = gold
    const arrow = new Path2D('M15 0L-11 13L-5 0L-11 -13Z')
    g.stroke(arrow)
    g.fill(arrow)
  } else {
    g.rotate(Math.PI / 4 - Math.atan2(dy, dx))
    box(g, -10, -10, 20, 20, '#08101b', 2)
    box(g, -7, -7, 14, 14, gold, 2)
  }
  g.restore()
}

export function sprayEffect(g, game) {
  const car = game.p
  const color = finishes[car.finish]?.[1]
  if (!color) return
  const left = Math.max(0, game.search.until - game.clock) / sprayTime
  g.save()
  g.translate(car.x, car.y)
  g.lineWidth = 2.5
  g.beginPath()
  g.arc(0, 0, 36, 0, 2 * Math.PI)
  g.strokeStyle = '#071321cc'
  g.stroke()
  g.beginPath()
  g.arc(0, 0, 36, -Math.PI / 2, 2 * Math.PI * left - Math.PI / 2)
  g.strokeStyle = '#7dffdb'
  g.stroke()
  const mist = (1 - left) * 3
  if (mist < 1) {
    g.rotate(car.a)
    for (let i = 0; i < 8; i++) {
      const x = (12 + mist * 26) * (i % 2 ? 1 : -1)
      const y = Math.floor(i / 2) * 15 - 23 + Math.sin(i * 3 + mist * 4) * 6
      glow(g, x, y, 15 + mist * 17, color, 0.78 * (1 - mist))
    }
  }
  g.restore()
}
