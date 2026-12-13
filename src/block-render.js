import { box, line, glow } from './city.js'
import { blockEdge } from './roadblock.js'
import { ambulanceSprite } from './medic-render.js'

// Atlas shares the Beacon's chassis and windshield.
export function atlasSprite() {
  const sprite = ambulanceSprite()
  const g = sprite.canvas.getContext('2d')
  g.setTransform(4, 0, 0, 4, 108, 160)
  const paint = g.createLinearGradient(-11, 0, 11, 0)
  for (const [t, col] of [
    [0, '#101926'],
    [0.11, '#40618c'],
    [0.35, '#253558'],
    [0.87, '#0e203c'],
    [1, '#426583'],
  ])
    paint.addColorStop(t, col)
  box(g, -11.4, -9, 22.8, 34, paint, 1.5)
  box(g, -9, -24, 18, 5, paint, 1.4)
  for (const d of [-1, 1]) {
    box(g, 9 * d - 1, -7, 2, 28, '#ebf3fc')
    box(g, 6 * d - 4, -10, 8, 4, '#0c1825', 1)
    box(g, 5 * d - 3, -9.6, 6, 3, d < 0 ? '#ff3e53' : '#4baeff', 0.6)
    for (let i = 0; i < 3; i++)
      line(
        g,
        0,
        17 + i * 3,
        d * 9,
        13 + i * 3,
        i === 1 ? '#609fef' : '#e3f0ff',
        1.45,
      )
  }
  g.fillStyle = '#f6fbff'
  g.textAlign = 'center'
  g.font = 'bold 11px sans-serif'
  g.fillText('06', 0, 8)
  return { ...sprite, paint: [0.13, 0.21, 0.35] }
}

export function blockPaint(g, b, time) {
  g.save()
  g.translate(b.x, b.y)
  g.rotate(b.a)
  const side = -Math.sign(b.opening)
  const end = blockEdge(b)
  for (let x = end; x < b.width - 8; x += 10) {
    const color = (x - end) % 20 ? '#ff4a62' : '#6aaeff'
    line(g, side * x, 24, side * (x + 5), 17, color, 3)
  }
  g.translate(b.opening, 0)
  glow(g, 0, 28, 48, '#35ffcb', 0.35)
  for (let i = 0; i < 3; i++) {
    const y = 49 - i * 17
    g.globalAlpha = 0.72 + 0.28 * Math.sin(time * 7 - i * 1.6)
    for (const d of [-1, 1]) {
      line(g, 0, y - 9, d * 12, y, '#073d39', 7)
      line(g, 0, y - 9, d * 12, y, '#7affd8', 3)
    }
  }
  g.restore()
}
// Use a single fixed-size symbol. Individual van dots would cover the
// opening when a whole avenue is only a few pixels wide on the radar.
export function blockMap(g, b, x, y) {
  g.save()
  g.translate(x(b.x), y(b.y))
  g.rotate(b.a)
  g.scale(-Math.sign(b.opening), 1)
  box(g, -9, -7, 31, 14, '#071323', 4)
  box(g, -6, -4, 11, 8, '#ff4964', 2)
  box(g, 7, -4, 12, 8, '#54a9ff', 2)
  box(g, -24, -8, 16, 16, '#071323', 8)
  box(g, -21, -5, 10, 10, '#7affd8', 5)
  g.restore()
}
