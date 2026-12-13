import { box, line, glow } from './city.js'
import { badge } from './boost-render.js'
import { crews } from './dispatch.js'
import { jumps, runUp, tier, medals, alongJump } from './jumps.js'

function chevron(g, y, w, color, weight) {
  g.strokeStyle = color
  g.lineWidth = weight
  g.beginPath()
  g.moveTo(-w, y + w * 0.55)
  g.lineTo(0, y)
  g.lineTo(w, y + w * 0.55)
  g.stroke()
}
function visible(game) {
  return (
    !game.room &&
    !game.shuttle &&
    !game.taxi &&
    !game.rescue &&
    !game.boostRun &&
    !game.hitched &&
    !game.towed &&
    !game.encounters.active &&
    !game.match
  )
}
export function jumpMap(g, game, x, y, w, h, full) {
  if (!visible(game)) return
  for (const [id, s] of jumps.entries()) {
    const u = x(s.x),
      v = y(s.y)
    if (u < 0 || u > w || v < 0 || v > h) continue
    const color =
      tier(s, game.jumps[id]) === 3 ? medals[3] : crews[s.team].color
    g.save()
    g.translate(u, v)
    g.rotate(s.a)
    if (full) g.scale(0.67, 0.67)
    box(g, -10, -10, 20, 20, color, 10)
    box(g, -8.5, -8.5, 17, 17, '#0b1122', 9)
    for (const yy of [-4, 1]) chevron(g, yy, 5, color, 2)
    g.restore()
  }
}
function launch(g, s, t) {
  const color = crews[s.team].color
  box(g, -22, -1, 44, runUp + 2, '#090d14e0', 3)
  box(g, -20, 1, 40, runUp - 2, '#364152')
  for (let y = 2; y < runUp; y += 4) line(g, -17, y, 17, y, '#121826', 2)
  for (const dir of [-1, 1]) {
    const x = dir * 19
    line(g, x, 0, x, runUp, '#afbbcf', 4)
    for (let y = 3; y < runUp; y += 9)
      line(g, x - 2, y + 2 * dir, x + 2, y - 2 * dir, '#161b29', 4)
    for (let y = 2; y < runUp; y += 16) box(g, x - 1.6, y, 3.2, 4, color)
  }
  for (let n = 0; n < 4; n++) {
    const y = 7 + 16 * n,
      b = 0.65 + 0.35 * Math.sin(9 * t + n * 1.52)
    glow(g, 0, y, 32, color, 0.47 * b)
    chevron(g, y, 12, '#080e20', 7)
    g.save()
    g.globalAlpha = b
    chevron(g, y, 12, color, 4)
    g.restore()
  }
  line(g, -21, 0, 21, 0, '#fff6dc', 2)
  badge(g, s.team, 0, 104, 15)
  for (let y = 136; y < s.run - 38; y += 44) {
    chevron(g, y, 12, '#0e12239c', 4)
    chevron(g, y, 12, color + 'cd', 2)
  }
}
function landing(g, s, best) {
  g.textAlign = 'center'
  g.font = 'italic 800 17px "Barlow Condensed"'
  for (const [i, m] of s.marks.entries()) {
    const from = -9 * m,
      to = -9 * (s.marks[i + 1] ?? s.end),
      color = medals[i + 1]
    box(g, -26, to, 52, from - to, color + '1c')
    for (const x of [-26, 26]) {
      line(g, x, from, x, to, '#090e1b77', 4)
      for (let y = from; y > to; y -= 14)
        line(g, x, y, x, Math.max(y - 9, to), color, 2.4)
      glow(g, x, from, 19, color, 0.54)
    }
    line(g, -26, from, 26, from, color, 2)
    box(g, -22, from - 24, 44, 21, '#060e1ce6', 3)
    g.fillStyle = color
    g.fillText(m + ' m', 0, from - 8)
  }
  const end = -s.end * 9
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 2; j++)
      box(
        g,
        -25 + 5 * i,
        end - 5 * j,
        5,
        5,
        (i + j) % 2 ? '#101422' : '#fcf5cc',
      )
  if (best) {
    g.setLineDash([4, 3])
    line(g, -29, -best * 0.9, 29, -best * 0.9, '#73ffe7', 2)
    g.setLineDash([])
  }
}
export function jumpMarks(g, game, view) {
  if (!visible(game)) return
  for (const [i, s] of jumps.entries()) {
    if (
      Math.abs(s.x - view.x) > view.w / 2 + 780 ||
      Math.abs(s.y - view.y) > view.h / 2 + 780
    )
      continue
    g.save()
    g.translate(s.x, s.y)
    g.rotate(s.a)
    launch(g, s, game.clock)
    landing(g, s, game.jumps[i])
    g.restore()
  }
}
export function raisedRamp(game) {
  const j = game.jump
  if (!j || j.phase === 'rollout') return
  const site = jumps[j.id],
    d = alongJump(site, game.p)
  const scale = Math.min(1, 1 - d / 150)
  if (scale > 0) return { site, scale }
}
