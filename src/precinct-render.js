import { box, line, glow, TAU } from './city.js'
import { officer } from './patrol-render.js'
import { precincts, heldCar } from './precincts.js'

const blue = '#71c8ff',
  ink = '#08162b'
function text(g, x, y, content, size, color) {
  g.font = 'italic 800 ' + size + 'px "Barlow Condensed"'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = color
  g.fillText(content, x, y)
}
export function precinctMarks(g, game, view, walkways) {
  if (game.match || game.contract) return
  for (const q of precincts) {
    if (
      Math.abs(q.x - view.x) > view.w / 2 + 115 ||
      Math.abs(q.y - view.y) > view.h / 2 + 115
    )
      continue
    const waiting = heldCar(game, q.id)
    const tone = waiting ? '#ffc766' : blue
    g.save()
    g.translate(q.car.x, q.car.y)
    g.rotate(q.a)
    box(g, -16, -36, 32, 72, '#082b5685', 2)
    for (const side of [-1, 1]) {
      box(g, side * 16 - 1, -36, 2, 72, tone + 'bc')
      box(g, -16, side * 36 - 1, 32, 2, tone + 'bc')
      for (let n = 0; n < 5; n++)
        line(g, -16 + n * 6, side * 42, -12 + n * 6, side * 37, tone + '94', 2)
    }
    if (!waiting) {
      g.save()
      g.rotate(-Math.PI / 2)
      text(g, 0, 1, 'POLICE', 10, '#b9e3ffad')
      g.restore()
    }
    for (const sign of [-1, 1]) {
      const sy = sign * 54
      box(g, 14, sy - 7, 15, 14, ink, 3)
      box(g, 16, sy - 5, 11, 10, '#1b4574', 2)
      box(g, 17, sy - 3, 9, 2, blue)
      glow(g, 21, sy, 19, blue, 0.36)
    }
    const x = q.car.x + Math.cos(q.a) * 22 + Math.sin(q.a) * 33,
      y = q.car.y + Math.sin(q.a) * 22 - Math.cos(q.a) * 33
    g.restore()
    officer(
      g,
      { x, y, a: q.a - 1.95, stride: 0, returning: true },
      walkways,
      game.clock,
    )
    g.save()
    g.translate(q.car.x, q.car.y)
    const lift = waiting ? -55 : -49
    box(g, -40, lift - 12, 80, 22, '#06101cee', 4)
    box(g, -38, lift - 10, 3, 18, tone, 1)
    text(
      g,
      1,
      lift,
      waiting ? 'IMPOUND' : 'PRECINCT ' + String(q.id + 1).padStart(2, '0'),
      12,
      tone,
    )
    if (waiting) {
      const y = lift + 15 + Math.sin(game.clock * 5) * 2
      line(g, -5, y, 0, y + 4, tone, 2)
      line(g, 0, y + 4, 5, y, tone, 2)
    }
    g.restore()
  }
}
export function impoundMap(g, c, x, y) {
  const a = x(c.x),
    b = y(c.y)
  box(g, a - 9, b - 9, 18, 18, ink, 4)
  text(g, a, b + 1, 'P', 14, '#ffc766')
}
export function passEffect(g, game) {
  const pulse = game.passFlash
  if (!pulse) return
  const f = (game.clock - pulse.start) / 0.8
  if (f >= 1) return
  g.save()
  g.translate(pulse.x, pulse.y)
  g.globalAlpha = 1 - f
  g.strokeStyle = blue
  g.lineWidth = 3
  g.beginPath()
  g.arc(0, 0, 24 + 90 * f, 0, TAU)
  g.stroke()
  glow(g, 0, 0, 100, blue, 0.7)
  text(g, 0, -36 - 54 * f, '−1 ★', 21, '#fff')
  g.restore()
}
