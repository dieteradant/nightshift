import { chips, collected } from './overtime.js'
import { glow } from './city.js'

function token(g, x, y, r, color, selected, label) {
  g.save()
  g.translate(x, y)
  g.beginPath()
  for (let n = 0; n < 6; n++) {
    const a = (n * Math.PI) / 3
    g.lineTo(r * Math.sin(a), r * Math.cos(a))
  }
  g.closePath()
  g.fillStyle = '#061627'
  g.fill()
  g.strokeStyle = color
  g.lineWidth = selected ? 4 : 2.5
  g.stroke()
  if (label) {
    g.fillStyle = color
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'italic 800 20px "Barlow Condensed"'
    g.fillText(label, 0, 0)
  }
  g.restore()
}
export function arcadeMap(g, r, x, y, full) {
  if (!r?.overtime) return
  const s = r.overtime
  r.job.chips.forEach((q, i) => {
    if (!collected(s, i))
      token(
        g,
        x(q.x),
        y(q.y),
        full ? 3 : 10,
        chips[q.type].color,
        !r.step && s.guide === i,
      )
  })
}
export function arcadeMarks(g, game) {
  const r = game.contract
  if (!r?.overtime) return
  const s = r.overtime
  r.job.chips.forEach((q, i) => {
    if (collected(s, i) || Math.hypot(game.p.x - q.x, game.p.y - q.y) > 1400)
      return
    const color = chips[q.type].color,
      selected = !r.step && s.guide === i
    glow(g, q.x, q.y, 110, color, 0.38)
    g.save()
    g.strokeStyle = color
    g.lineWidth = selected ? 4 : 2
    g.setLineDash(selected ? [30, 9] : [7, 12])
    g.lineDashOffset = -24 * game.clock
    g.beginPath()
    g.arc(q.x, q.y, q.radius, 0, 2 * Math.PI)
    g.stroke()
    g.restore()
    token(
      g,
      q.x,
      q.y,
      29 + 2 * Math.sin(4 * game.clock),
      color,
      selected,
      q.type === 'clock' ? '+5s' : q.type === 'fast' ? '45+' : '100',
    )
  })
}
