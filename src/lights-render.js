import { glow, box, line } from './city.js'
import { pace, lightTarget } from './lights.js'

function disc(g, x, y, rad, number, lit, chosen) {
  const color = lit ? '#59ffdb' : chosen ? '#f7f5ff' : '#c3a0ff'
  g.save()
  g.translate(x, y)
  g.beginPath()
  g.arc(0, 0, rad, 0, 2 * Math.PI)
  g.fillStyle = lit ? '#124a43' : '#131831'
  g.fill()
  g.strokeStyle = color
  g.lineWidth = chosen ? 3 : 2
  g.stroke()
  g.fillStyle = color
  g.font = 'bold ' + Math.round(rad * 1.35) + 'px Barlow'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText(lit ? '✓' : number, 0, 0)
  g.restore()
}
export function lightMap(g, r, x, y, full) {
  if (r?.job.chapter !== 1 || full) return
  for (let i = 0; i < 6; i++) {
    const q = r.job.steps[i]
    disc(
      g,
      x(q.x),
      y(q.y),
      13,
      i + 1,
      r.lights.on & (1 << i),
      i === r.lights.target,
    )
  }
}
export function switchSigns(g, game) {
  const r = game.contract
  for (let i = 0; i < 6; i++) {
    const q = r.job.steps[i]
    if (Math.hypot(game.p.x - q.x, game.p.y - q.y) > 1400) continue
    const lit = r.lights.on & (1 << i),
      chosen = i === r.lights.target
    const hue = lit ? '#59ffdb' : chosen ? '#ffde87' : '#c3a0ff'
    glow(g, q.x, q.y, lit ? 80 : 150, hue, lit ? 0.17 : 0.38)
    if (!lit) {
      g.save()
      g.strokeStyle = hue
      g.lineWidth = chosen ? 4 : 2
      g.setLineDash([17, 11])
      g.lineDashOffset = -game.clock * 26
      g.beginPath()
      g.arc(q.x, q.y, q.radius, 0, 2 * Math.PI)
      g.stroke()
      g.restore()
    }
    disc(g, q.x, q.y, lit ? 15 : 28, i + 1, lit, chosen)
  }
}
export function speedLine(g, game) {
  const q = lightTarget(game.contract)
  const color = pace(game.p, q) === 'On pace' ? '#65ffda' : '#ffb561'
  g.save()
  g.translate(q.x, q.y)
  g.rotate(q.a)
  line(g, -138, 0, 40, 0, '#061924', 12)
  for (let x = -138; x < 40; x += 13) line(g, x, 0, x + 8, 0, color, 7)
  for (const x of [-138, 40]) glow(g, x, 0, 42, color, 0.65)
  g.rotate(-q.a)
  box(g, -60, -66, 120, 31, '#081220ef', 6)
  g.fillStyle = color
  g.font = 'italic 800 20px "Barlow Condensed"'
  g.textAlign = 'center'
  g.fillText(q.label, 0, -44)
  g.restore()
}
