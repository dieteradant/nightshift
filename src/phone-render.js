import { crews } from './dispatch.js'
import { phones, unlockedPhone, linesOpen } from './phones.js'
import { box, glow } from './city.js'

const handset = new Path2D(
  'M-9 -8L-5 -10L-1 -4L-4 -1Q-2 2 1 4L4 1L10 5L8 9Q2 11 -5 4Q-11 -2 -9 -8Z',
)
function mark(g, x, y, scale, color, angle = 0) {
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  g.rotate(angle)
  g.beginPath()
  g.arc(0, 0, 16, 0, Math.PI * 2)
  g.lineWidth = 3
  g.strokeStyle = '#071220'
  g.stroke()
  g.fillStyle = color
  g.fill()
  g.fillStyle = '#061522'
  g.fill(handset)
  g.restore()
}
export function phoneMap(g, x, y, full) {
  for (const { start, team } of phones)
    mark(g, x(start.x), y(start.y), full ? 0.53 : 0.84, crews[team].color)
}
export function booths(g, view, game) {
  const time = game.clock
  for (const { start, team, phone } of phones) {
    const { x, y } = start
    if (
      Math.abs(x - view.x) > view.w / 2 + 70 ||
      Math.abs(y - view.y) > view.h / 2 + 110
    )
      continue
    const live = linesOpen(game) && unlockedPhone(game, phone)
    const color = live ? crews[team].color : '#acb9c9'
    const t = time % 3.6
    const pulse = live && t < 1.1 ? Math.sin(31 * t) : 0
    g.save()
    g.translate(x + 27 * Math.sin(start.a), y - 27 * Math.cos(start.a))
    glow(g, 0, 1, 55, color, 0.28 + pulse * 0.09)
    box(g, -10, -10, 28, 30, '#02061177', 4)
    box(g, -12, -13, 24, 29, '#142234', 4)
    box(g, -11, -13, 22, 25, '#88a4b9', 3)
    box(g, -9, -11, 18, 22, '#1c344b', 2)
    box(g, -7, -9, 14, 6, color, 1)
    box(g, -7, -1, 4, 10, '#060f22', 1)
    for (let i = 0; i < 9; i++)
      box(g, -1 + (i % 3) * 3, Math.floor(i / 3) * 3, 2, 2, '#ceddec')
    box(g, -11, 11, 22, 2, color)
    mark(g, 0, -36 + Math.sin(time * 4) * 2, 1.08, color, pulse * 0.18)
    g.restore()
  }
}
