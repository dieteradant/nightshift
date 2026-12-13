import { box, glow } from './city.js'
import { reels, visibleReel, ghostAt } from './reels.js'
import { boat } from './waterfront.js'

const gold = '#ffd57a',
  violet = '#dfa3ff'
function circle(g, r, color, line) {
  g.beginPath()
  g.arc(0, 0, r, 0, Math.PI * 2)
  if (line) {
    g.lineWidth = line
    g.strokeStyle = color
    g.stroke()
  } else {
    g.fillStyle = color
    g.fill()
  }
}
function film(g, x, y, size, t) {
  g.save()
  g.translate(x, y)
  g.scale(size, size)
  glow(g, 0, 0, 54, gold, 0.5)
  circle(g, 26 + Math.sin(t * 4) * 3, gold, 1.8)
  g.translate(0, -5 + Math.sin(t * 3) * 3)
  circle(g, 19, '#131020')
  circle(g, 16, gold)
  circle(g, 3, '#392331')
  g.rotate(t)
  for (let i = 0; i < 5; i++) {
    g.rotate(Math.PI * 0.4)
    g.translate(0, 10)
    circle(g, 4, '#392331')
    g.translate(0, -10)
  }
  g.restore()
}
export function reelMarks(g, game, view) {
  if (game.contract) return
  for (const q of reels) {
    if (
      view &&
      (Math.abs(q.x - view.x) > view.w / 2 + 80 ||
        Math.abs(q.y - view.y) > view.h / 2 + 80)
    )
      continue
    if (visibleReel(game, q))
      film(g, q.x, q.y, q.boat ? 1.8 : game.room ? 0.69 : 1, game.clock)
  }
}
export function filmMap(g, game, x, y) {
  if (!game.contract && !game.room)
    for (const q of reels) {
      if (
        visibleReel(game, q) &&
        Math.hypot(game.p.x - q.x, game.p.y - q.y) < (q.boat ? 720 : 360)
      )
        film(g, x(q.x), y(q.y), 0.46, game.clock)
    }
  const ghost = ghostAt(game.contract)
  if (ghost) {
    g.save()
    g.translate(x(ghost.x), y(ghost.y))
    circle(g, 9, '#171627')
    circle(g, 7, violet, 3)
    g.restore()
  }
}
export function playback(g, game, vehicle, runner) {
  const r = game.contract
  const p = ghostAt(r)
  if (!p || r.time === 0) return
  g.save()
  g.globalAlpha = 0.54
  if (r.job.start.boat) boat(g, p.x, p.y, p.a, game.clock, p.speed, violet)
  else if (r.job.start.foot) runner(p)
  else vehicle(p)
  g.restore()
  g.save()
  g.translate(p.x, p.y - p.air * 0.62)
  const radius = r.job.start.foot ? 19 : r.job.start.boat ? 41 : 32
  circle(g, radius, violet, 2.4)
  if (Math.hypot(p.x - game.p.x, p.y - game.p.y) > radius * 1.5) {
    box(g, -24, -radius - 24, 48, 20, '#170f28ee', 6)
    g.font = 'bold 13px Barlow'
    g.textAlign = 'center'
    g.fillStyle = violet
    g.fillText('BEST', 0, -radius - 9)
  }
  g.restore()
}
