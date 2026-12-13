import { searching } from './search.js'
import { box, glow, line, TAU } from './city.js'
import { lift } from './camera.js'
import { beamRadius } from './pursuit.js'

export function officer(g, o, walkways, time) {
  g.save()
  g.translate(o.x, o.y)
  const bob = Math.sin(o.stride * 0.28)
  glow(g, 0, 0, 22, '#307fff', 0.28)
  if (!o.returning) {
    const y = -18 + Math.sin(time * 5) * 1.5
    line(g, -5, y, 0, y + 3, '#ff4968', 2.4)
    line(g, 0, y + 3, 5, y, '#ff4968', 2.4)
  }
  g.rotate(o.a)
  g.lineCap = 'round'
  walkways.person(g, 0, 0, 0, o.stride * 0.58, 2, 1.14)
  for (const d of [-1, 1]) {
    const y = bob * d * 5
    line(g, d * 2, 0, d * 2.7, y + 2, '#0a1429', 4.2)
    line(g, d * 2.7, y + 2, d * 2.7, y, '#455675', 2.3)
    line(g, d * 4, -1, d * 6, -y, '#122248', 4.2)
    line(g, d * 4, -2, d * 5, -y, '#3f7acf', 2.7)
    line(g, d * 6, -y, d * 6, -y - 2, '#dfad8e', 2.1)
  }
  box(g, -5, -3, 10, 9, '#0d1e40', 2)
  box(g, -4, 2, 8, 2, '#deecff')
  box(g, -3.6, -5, 7.2, 6, '#396ac2', 2)
  box(g, -3, -6, 6, 2, '#091125', 1)
  box(g, -1, -5, 2, 1.6, '#ffdb68')
  g.restore()
}

function helicopter(g, t, a) {
  g.save()
  g.rotate(a)
  g.lineCap = 'round'
  const hull = g.createLinearGradient(-18, 0, 18, 0)
  ;['#27364a', '#b5cada', '#fff', '#acbfce', '#435b72'].forEach((color, i) =>
    hull.addColorStop(i / 4, color),
  )
  function panel(path, color, stroke = '#081529') {
    const shape = new Path2D(path)
    g.fillStyle = color
    g.fill(shape)
    g.strokeStyle = stroke
    g.lineWidth = 1.1
    g.stroke(shape)
  }
  for (const d of [-1, 1]) {
    const x = 22 * d
    line(g, x, -21, x, 27, '#091423', 4.1)
    line(g, x - 0.8, -21, x - 0.8, 27, '#8ba3b4', 1.6)
    for (const y of [-13, 12]) line(g, x, y, 10 * d, y - 2, '#253345', 3)
  }
  panel('M-3 52L-17 58V62L17 62V58L3 52Z', '#3164a0')
  panel('M-8 12L-2 77L4 76L7 12Z', hull)
  panel('M-3 71L-2 83L3 84L4 65Z', '#16356c')
  box(g, -4, 46, 8, 4, '#1d4e9a')
  box(g, -4, 52, 8, 3, '#204881')
  panel(
    'M0 -37Q15 -36 17 -16L16 11Q12 31 0 33Q-12 30 -16 11L-17 -16Q-15 -36 0 -37Z',
    hull,
  )
  panel('M-15 -18Q-12 -35 0 -35Q12 -35 15 -18L9 -13L-9 -13Z', '#112744')
  panel('M-10 -25Q-6 -33 0 -33L10 -27L0 -29Z', '#7dc0d7', '#5690ac')
  line(g, 0, -34, 0, -14, '#7c909c', 1.8)
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    panel('M12 -11L17 -16V11L12 16Z', '#182e50')
    box(g, 9, -12, 2, 31, '#1169c7')
    box(g, 4, 8, 4, 13, '#213848', 2)
    for (let i = 0; i < 4; i++) box(g, 4, 10 + i * 2, 4, 1, '#a4b9c9')
    const color = d > 0 ? '#29ff9b' : '#ff3248'
    glow(g, 18, 3, 14, color, 0.68)
    box(g, 15, 2, 4, 2, color)
    g.restore()
  }
  glow(g, 0, -35, 26, '#d7f0ff', 0.8)
  if (t % 1 < 0.18) glow(g, 0, 78, 23, '#ff3558', 0.96)
  g.translate(0, -2)
  g.rotate(t * 22)
  g.beginPath()
  g.arc(0, 0, 69, 0, TAU)
  g.fillStyle = '#19233426'
  g.fill()
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2)
    g.beginPath()
    g.arc(0, 0, 68, -0.4, 0)
    g.strokeStyle = '#e7effb59'
    g.lineWidth = 2
    g.stroke()
    panel('M5 -1L69 -29L69 1L5 2Z', '#a0b6d522', '#00000000')
    box(g, 0, -2, 68, 4, '#09152bb0')
    box(g, 57, -2, 8, 4, '#f3d581bb')
  }
  box(g, -5, -5, 10, 10, '#4d657b', 5)
  box(g, -2.5, -2.5, 5, 5, '#c7dce5', 3)
  g.restore()
}

// Draw the aircraft above the WebGL skyline. Project the beam back to the
// street plane or raised bridge deck that the player is travelling along.
export function airPatrol(
  g,
  game,
  scene,
  z,
  width,
  height,
  tilt,
  h = game.airUnit,
) {
  const p = game.p
  const heightOffset = p.deck ? lift(p, p.ground) : 0
  const vertical = Math.cos(tilt?.angle || 0)
  const x = width / 2 + (h.x - scene.x) * z,
    y = height / 2 + (h.y - scene.y - heightOffset - 118) * z
  const dx = width / 2 + (h.lightX - scene.x) * z - x
  const dy =
    height / 2 + ((h.lightY - scene.y) * vertical - heightOffset) * z - y
  const r = beamRadius * z,
    t = game.clock
  const d = Math.hypot(dx, dy)
  if (d > Math.max(width, height) * 2) return
  g.save()
  g.translate(x, y)
  g.save()
  g.rotate(Math.atan2(dy, dx))
  const light = g.createLinearGradient(0, 0, d, 0)
  light.addColorStop(0, '#def7ff6b')
  light.addColorStop(1, '#a4e7ff13')
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(d, -r * 0.87)
  g.lineTo(d, r * 0.87)
  g.closePath()
  g.fillStyle = light
  g.fill()
  g.restore()
  g.save()
  g.translate(dx, dy)
  g.scale(1, vertical)
  const beam = g.createRadialGradient(0, 0, 0, 0, 0, r)
  beam.addColorStop(0, '#e1faff42')
  beam.addColorStop(0.9, '#d8f6ff2b')
  beam.addColorStop(1, '#d8f6ff00')
  g.fillStyle = beam
  g.fillRect(-r, -r, r * 2, r * 2)
  g.strokeStyle = h.locked ? '#fff5b996' : '#c3eeff57'
  g.lineWidth = 1.5
  g.beginPath()
  g.arc(0, 0, r * 0.92, 0, TAU)
  g.stroke()
  g.restore()
  const scale = Math.min(1.6, z * 1.3)
  g.scale(scale, scale)
  helicopter(g, t, Math.atan2(h.lightX - h.x, h.y - h.lightY))
  g.restore()
}

// The dashed ring marks the last sighting, not the player's current tile.
export function searchMap(g, game, x, y, scale) {
  if (!searching(game)) return
  const q = game.search,
    r = scale * 235,
    age = game.clock - q.at
  g.save()
  g.translate(x(q.x), y(q.y))
  g.fillStyle = '#ffae372b'
  g.strokeStyle = '#ffbd60'
  g.lineWidth = 2
  g.beginPath()
  g.arc(0, 0, r, 0, TAU)
  g.fill()
  g.setLineDash([6, 4])
  g.stroke()
  g.setLineDash([])
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2)
    line(g, 3, 0, 10, 0, '#ffb84f', 3)
  }
  const pulse = (age % 1.5) / 1.5
  g.globalAlpha = 1 - pulse
  g.beginPath()
  g.arc(0, 0, 5 + pulse * (r - 5), 0, TAU)
  g.stroke()
  g.restore()
}
