import { driverPose } from './curb-driver.js'
import { box, glow, line } from './city.js'

const trim = [
  '#a2d4eb',
  '#e9a1aa',
  '#a3e4ff',
  '#9ba4f8',
  '#6e8198',
  '#98deed',
  '#eee0cf',
]
export function drawCurbDriver(g, c, walkways, runners) {
  const { door, person: o } = driverPose(c)
  if (door > 0) {
    g.save()
    g.translate(c.x, c.y)
    g.rotate(c.a)
    glow(g, 11, -2, 19, '#ffb354', 0.55 * door)
    g.fillStyle = 'rgba(12,18,30,' + door * 0.92 + ')'
    g.fillRect(6, -8, 5, 14)
    g.translate(10, -9)
    g.rotate(-door * 1.12)
    line(g, 1, 1, 1, 15, '#070d1d', 4)
    line(g, 0, 0, 0, 14, trim[c.style], 2.6)
    line(g, -0.5, 2, -0.5, 11, '#283446', 1)
    box(g, -1.7, 12, 3, 2, '#ffad65', 0.6)
    g.restore()
  }
  if (!o) return
  drawOwner(g, o, walkways, runners.get(o.key))
}

export function drawOwner(g, o, walkways, run) {
  g.save()
  g.translate(o.x + (run?.x || 0), o.y + (run?.y || 0))
  g.rotate(run?.stride ? run.angle : o.a)
  g.globalAlpha *= Math.min(1, o.exit * 2)
  const stride = o.stride + (run?.stride || 0)
  const step = Math.sin(stride * 0.44)
  g.fillStyle = '#08091688'
  g.beginPath()
  g.ellipse(1.5, 2, 7, 5, 0, 0, Math.PI * 2)
  g.fill()
  walkways.person(g, 0, 0, 0, stride * 0.63, o.id, o.scale)
  // A jacket and a shoulder strap keep the driver recognizable in crowds.
  const color = ['#f5ac51', '#7dc0fb', '#ee885f', '#7edac7'][o.id % 4]
  g.lineCap = 'round'
  for (const sign of [-1, 1]) {
    const y = sign * step * 3.4
    line(g, sign * 3, 0, sign * 6, y, '#16202d', 4.2)
    line(g, sign * 3, 0, sign * 6, y, color, 2.7)
    line(g, sign * 6, y, sign * 6, y - 1.6, '#ebc4a0', 2.2)
  }
  box(g, -4.6, -2, 9.2, 6.8, color, 2.3)
  line(g, -3, -1, 3, 4, '#282337', 1.65)
  box(g, -3.1, -4, 6.2, 5.7, '#27202b', 2.7)
  g.restore()
}
