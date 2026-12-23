import { random } from './random.js'

// Drops are fixed to repeating world-space tiles, so they stream past the
// car instead of sticking to the glass. Seen from above, streaks converge
// toward the street below the camera.
const rng = random(4711)
const drops = Array.from({ length: 300 }, () => ({
  x: rng(),
  y: rng(),
  speed: 1.5 + rng() * 0.9,
  phase: rng(),
  depth: 0.5 + rng() * 0.5,
}))
const wrap = (v) => v - Math.floor(v)
export function drawRain(g, { x, y, z, width, height, time, rain, calm }) {
  if (rain < 0.03) return
  const w = width + 160,
    h = height + 160
  const count = Math.round(
    drops.length * rain * Math.min(1, (width * height) / 900000),
  )
  g.save()
  g.lineCap = 'round'
  for (const layer of [0, 1]) {
    g.beginPath()
    for (let i = layer; i < count; i += 2) {
      const d = drops[i]
      const cycle = time * d.speed + d.phase,
        fall = wrap(cycle),
        turn = Math.floor(cycle)
      const parallax = 1 + 0.35 * d.depth
      const u = wrap(d.x + turn * 0.377 - (x * z * parallax) / w) * w - 80
      const v = wrap(d.y + turn * 0.619 - (y * z * parallax) / h) * h - 80
      const dx = (u - width / 2) * 0.09 + 5,
        dy = (v - height / 2) * 0.09 - 16
      const near = 1 - fall,
        length = calm ? 0.24 : 0.55
      g.moveTo(u + dx * near, v + dy * near)
      g.lineTo(u + dx * (near + length), v + dy * (near + length))
    }
    g.strokeStyle = layer ? '#d5e6ff' : '#9dbbe4'
    g.globalAlpha = (layer ? 0.3 : 0.22) * Math.min(1, 0.4 + rain)
    g.lineWidth = layer ? 1.15 : 0.8
    g.stroke()
  }
  // Rings where drops land, anchored to the same patch of ground.
  g.beginPath()
  for (let i = 0; i < count; i += 3) {
    const d = drops[i],
      cycle = time * 1.7 + d.phase * 7,
      t = wrap(cycle),
      turn = Math.floor(cycle)
    const u = wrap(d.y + turn * 0.293 - (x * z) / w) * w - 80
    const v = wrap(d.x + turn * 0.531 - (y * z) / h) * h - 80
    if (t > 0.62) continue
    const r = 1 + t * 8 * Math.min(1.5, z)
    g.moveTo(u + r, v)
    g.ellipse(u, v, r, r * 0.8, 0, 0, 7)
  }
  g.strokeStyle = '#cfe2ff'
  g.globalAlpha = 0.17 * rain
  g.lineWidth = 0.8
  g.stroke()
  g.restore()
}
