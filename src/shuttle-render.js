import { box, glow, line, TAU } from './city.js'
import { finish } from './vehicle-lights.js'
import {
  lines,
  curb,
  nextStop,
  previousStop,
  stopRadius,
  dwell,
} from './shuttle.js'

export function shuttleSprite() {
  const canvas = document.createElement('canvas')
  canvas.width = 216
  canvas.height = 320
  const g = canvas.getContext('2d')
  g.setTransform(4, 0, 0, 4, 108, 160)
  const paint = g.createLinearGradient(-11, 0, 11, 0)
  for (const [x, col] of [
    [0, '#506c82'],
    [0.12, '#bed2d9'],
    [0.25, '#eff7f5'],
    [0.77, '#d7e1e9'],
    [1, '#4d6e87'],
  ])
    paint.addColorStop(x, col)
  g.shadowColor = '#030a1a'
  g.shadowBlur = 17
  g.shadowOffsetX = 4
  g.shadowOffsetY = 9
  box(g, -11, -27, 22, 54, '#0c1826', 3)
  g.shadowColor = 'transparent'
  box(g, -11, -26, 22, 52, paint, 2)
  box(g, -10, -24, 20, 47, '#102840', 2)
  box(g, -9, -23, 18, 6, '#274c62', 1)
  line(g, -7, -18, 0, -23, '#6995b6', 1.2)
  box(g, -8.7, -16, 17.4, 36, paint, 1.2)
  for (const d of [-1, 1]) {
    box(g, 9 * d - 1, -15, 2, 35, '#1085d5')
    box(g, 10.4 * d - 0.5, -14, 1, 33, '#52dfff')
    for (let j = 0; j < 5; j++)
      box(g, 10 * d - 1, -13 + j * 6.6, 2, 5.6, '#083153')
    box(g, 11.4 * d - 1, -21, 2.1, 3, '#334366', 0.6)
    box(g, 7 * d - 2, -26.4, 4, 1.8, '#ffffd8', 0.7)
    box(g, 7 * d - 2, 24.3, 4, 1.8, '#ff3141', 0.7)
  }
  for (let j = 0; j < 2; j++) {
    const y = -8 + 15 * j
    box(g, -6, y, 12, 10, '#8294a8', 1)
    box(g, -6, y - 1, 12, 10, '#b3c5d2', 1)
    for (let t = 0; t < 5; t++) box(g, -5, y + t * 1.6, 10, 0.75, '#344e5f')
  }
  box(g, -8, -17, 16, 5, '#121d24', 0.6)
  g.fillStyle = '#ffcb59'
  g.textAlign = 'center'
  g.font = 'bold 3.8px monospace'
  g.fillText('LOCAL', 0, -13)
  return {
    canvas,
    paint: [0.42, 0.65, 0.79],
    dw: 22,
    dh: 54,
    front: 25,
    finish: finish(22, 54),
  }
}
export function busStops(g, game, walkways) {
  if (game.shuttle?.cab) {
    const b = game.shuttle,
      q = nextStop(b)
    g.save()
    g.strokeStyle = '#ffcb54'
    g.lineWidth = 2
    g.beginPath()
    g.arc(q.x, q.y, 27, 0, TAU)
    g.fillStyle = '#ffcb541f'
    g.fill()
    g.stroke()
    if (b.incoming) {
      const c = b.incoming
      glow(g, c.x, c.y, 49, '#ffcb54', 0.55)
      g.setLineDash([6, 5])
      g.lineDashOffset = -game.clock * 12
      g.beginPath()
      g.arc(c.x, c.y, 23, 0, TAU)
      g.stroke()
    }
    g.restore()
  } else if (game.shuttle)
    drawStops(g, game.p, game.shuttle, game.p, walkways, true)
  for (const c of game.traffic)
    if (c.localBus) drawStops(g, game.p, c.localBus, c, walkways, false)
}
function drawStops(g, p, b, vehicle, walkways, selected) {
  const route = lines[b.line]
  g.save()
  for (const q of route.stops) {
    if (Math.hypot(p.x - q.x, p.y - q.y) > 1050) continue
    const active = q === nextStop(b)
    const open = q === previousStop(b) && b.hold > 0
    const f = open
      ? Math.min(1, (dwell - b.hold) / 1.8)
      : active
        ? (b.loading ?? 0) / 1.5
        : 0
    const { x, y } = curb(q)
    g.save()
    g.translate(x, y)
    g.rotate(q.a)
    box(g, -5, -42, 10, 84, '#081622b0', 3)
    box(g, -6, -42, 2, 84, route.color, 1)
    for (let j = 0; j < 8; j++) box(g, -3, -39 + j * 10, 6, 2, '#ceddec9c')
    g.restore()
    if (active && selected) {
      g.beginPath()
      g.arc(q.x, q.y, stopRadius, 0, TAU)
      g.fillStyle = route.color + '1a'
      g.fill()
      g.strokeStyle = route.color
      g.lineWidth = 2
      g.stroke()
      glow(g, x, y, 40, route.color, 0.4)
    }
    if (active || (open && !b.unloading))
      for (let i = 0; i < q.riders; i++) {
        const offset = 11 * (i - (q.riders - 1) / 2)
        const a = x + Math.sin(q.a) * offset,
          v = y - Math.cos(q.a) * offset
        const frac = Math.max(0, Math.min(1, f * 1.6 - i * 0.14))
        if (frac === 1) continue
        const dx = vehicle.x - a,
          dy = vehicle.y - v
        const step = frac * Math.max(0, Math.hypot(dx, dy) - 8)
        const angle = Math.atan2(dx, -dy)
        walkways.person(
          g,
          a + Math.sin(angle) * step,
          v - Math.cos(angle) * step,
          angle,
          step * 0.6,
          5 + i,
          1.35,
        )
      }
    if (!selected && open) {
      glow(g, x, y, 40, route.color, 0.5)
      line(g, x, y, vehicle.x, vehicle.y, route.color, 2)
      box(g, x - 13, y - 30, 26, 3, '#051324', 1)
      box(g, x - 13, y - 30, (26 * b.hold) / dwell, 3, route.color, 1)
    }
    box(g, x - 13, y - 48, 26, 17, '#06101d', 4)
    g.fillStyle = route.color
    g.font = '900 italic 12px Barlow'
    g.textAlign = 'center'
    g.fillText(route.code, x, y - 35)
  }
  g.restore()
}

export function busBadge(g, b) {
  const color = lines[b.line].color
  box(g, -8, -8, 16, 16, '#071625', 3)
  g.fillStyle = color
  g.font = '800 10px Barlow'
  g.textAlign = 'center'
  g.fillText(lines[b.line].code, 0, 3)
  if (b.hold) glow(g, 12, -11, 28, color, 0.8)
}
export function busMap(g, game, x, y) {
  for (const c of game.traffic) {
    if (!c.localBus) continue
    const b = c.localBus,
      l = lines[b.line]
    g.save()
    for (const q of l.stops) {
      box(g, x(q.x) - 4, y(q.y) - 4, 8, 8, '#071625', 2)
      box(g, x(q.x) - 2.5, y(q.y) - 2.5, 5, 5, l.color, 1)
    }
    g.translate(x(c.x), y(c.y))
    box(g, -13, -10, 26, 20, '#041022', 4)
    box(g, -11, -8, 22, 16, l.color, 3)
    g.font = '800 12px Barlow'
    g.fillStyle = '#061425'
    g.textAlign = 'center'
    g.fillText(l.code, 0, 4)
    g.restore()
  }
}
