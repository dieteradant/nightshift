import { box, glow, line, TAU } from './city.js'
import { radius, transferTime } from './medic.js'
import { finish } from './vehicle-lights.js'

const blue = '#74dfff'
export function ambulanceSprite() {
  const canvas = document.createElement('canvas')
  canvas.width = 216
  canvas.height = 320
  const g = canvas.getContext('2d')
  g.setTransform(4, 0, 0, 4, 108, 160)
  const paint = g.createLinearGradient(-11, 0, 11, 0)
  for (const [t, col] of [
    [0, '#6c7f92'],
    [0.11, '#ebedf0'],
    [0.52, '#d7e3ed'],
    [0.88, '#c7d7e2'],
    [1, '#697b98'],
  ])
    paint.addColorStop(t, col)
  g.shadowColor = '#080c18'
  g.shadowOffsetX = 5
  g.shadowOffsetY = 10
  g.shadowBlur = 15
  box(g, -10, -26, 20, 50, '#182130', 5)
  box(g, -11.8, -10, 23.6, 37, '#1d2937', 2)
  g.shadowColor = 'transparent'
  box(g, -10, -25, 20, 20, paint, 4)
  box(g, -8.8, -19, 17.6, 9, '#0e2032', 3)
  box(g, -8, -18, 16, 5.3, '#334961', 2)
  line(g, -7, -13, 1, -17, '#91d5fd77', 1)
  box(g, -11.4, -9, 22.8, 34, paint, 1.5)
  for (const d of [-1, 1]) {
    box(g, d * 10 - 1, -8, 2, 31, '#d52f3b')
    box(g, d * 7 - 2, -25, 4, 1.6, '#ffffdf', 0.6)
    box(g, d * 7 - 2, 24, 4, 1.7, '#ff3141', 0.4)
    box(g, d * 11 - 1, -14, 2.2, 2.8, '#364452', 0.4)
  }
  box(g, -9, -10, 18, 4, '#0d1620', 0.8)
  box(g, -8, -9.6, 6, 3, '#ff3e4f', 0.6)
  box(g, 2, -9.6, 6, 3, '#b3efff', 0.6)
  box(g, -5, 14, 10, 7, '#8397a7', 1)
  for (let i = 0; i < 4; i++) box(g, -4, 14.7 + i * 1.6, 8, 0.7, '#cddbe6')
  g.translate(0, 4)
  for (let i = 0; i < 3; i++) {
    box(g, -2, -7, 4, 14, '#14628a')
    g.rotate(Math.PI / 3)
  }
  line(g, 0, -5, 0, 5, '#e6f4ff', 1)
  return {
    canvas,
    paint: [0.57, 0.64, 0.76],
    dw: 23,
    dh: 54,
    front: 25,
    finish: finish(23, 54),
  }
}
export function flash(g, time, ground = true) {
  const d = Math.sin(time * 16) > 0 ? 1 : -1
  const color = d > 0 ? '#64caff' : '#ff203c'
  if (ground) {
    glow(g, 21 * d, -9, 66, color, 0.52)
    glow(g, -20 * d, 21, 35, color, 0.24)
  }
  glow(g, 6 * d, -8, 15, color, 0.82)
  box(g, 5 * d - 3, -9.6, 6, 3, '#fff9ec', 1)
}
function stretcher(g, x, y, a) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  box(g, -6, -12, 13, 26, '#050d21ac', 3)
  box(g, -6, -12, 12, 24, '#e6ae38', 2)
  box(g, -5, -11, 10, 22, '#f1f8ff', 2)
  box(g, -3.3, -10, 6.6, 6, '#764c39', 3)
  box(g, -4, -4, 8, 14, '#51718d', 2)
  for (const y of [0, 6]) box(g, -5, y, 10, 1.4, '#203044')
  g.restore()
}
function medic(g, people, m, kneel) {
  people.person(g, m.x, m.y, m.a, m.stride, 12, 1.38)
  g.save()
  g.translate(m.x, m.y)
  g.rotate(m.a)
  box(g, -6, -3, 12, 7, '#02626d', 3)
  box(g, -5, -1, 10, 2, '#d6ff91', 1)
  box(g, -3, -5, 6, 5, '#112838', 2)
  if (kneel) for (const d of [-1, 1]) line(g, 5 * d, 0, 4 * d, -8, '#8bd3d9', 2)
  g.restore()
}
export function crewsOnScene(g, game, people) {
  for (const c of game.responders) {
    const m = c.medic
    if (!m) continue
    if (c.phase === 'carry')
      stretcher(g, m.x - 15 * Math.sin(m.a), m.y + 15 * Math.cos(m.a), m.a)
    medic(g, people, m, c.phase === 'aid')
    if (c.phase === 'aid') {
      box(g, m.x - 15, m.y - 24, 30, 5, '#132738', 2)
      box(g, m.x - 14, m.y - 23, 14 * c.elapsed, 3, blue, 1)
    }
  }
}
export function rescueMarker(g, game, people) {
  const { rescue: r, goal: q, p, clock } = game
  const f = r.hold / transferTime
  g.save()
  g.translate(q.x, q.y)
  glow(g, 0, 0, radius, blue, 0.15)
  const ring = (size, width, color, end = 1) => {
    g.beginPath()
    g.arc(0, 0, size, -TAU / 4, TAU * (end - 0.25))
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  ring(radius, 5, '#021020cf')
  ring(radius, 2, blue)
  if (f) ring(radius, 6, '#fffffa', f)
  g.setLineDash([6, 7])
  ring(radius - 6, 1.5, '#99ecffac')
  g.setLineDash([])
  const y = -radius - 24 + 2 * Math.sin(clock * 4)
  box(g, -31, y, 62, 18, '#071624', 4)
  g.fillStyle = blue
  g.font = '900 italic 11px Barlow'
  g.textAlign = 'center'
  g.fillText(r.loaded ? 'CLINIC' : 'PICKUP', 0, y + 13)
  const x = Math.cos(q.a) * (q.side || 0),
    cy = Math.sin(q.a) * (q.side || 0)
  const dx = p.x - q.x - Math.sin(p.a) * 37 - x,
    dy = p.y - q.y + Math.cos(p.a) * 37 - cy
  const t = r.loaded ? (f ? 1 - f : 0) : f
  const a = f ? Math.atan2(dx, -dy) : q.a
  if (!r.loaded || f) stretcher(g, x + t * dx, cy + t * dy, a)
  medic(
    g,
    people,
    {
      x: x + t * dx + 14 * Math.cos(a),
      y: cy + t * dy + 14 * Math.sin(a),
      a: a + (r.loaded ? Math.PI : 0),
      stride: t * 64,
    },
    false,
  )
  g.restore()
}
