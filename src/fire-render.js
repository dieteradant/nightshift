import { box, glow, line, TAU } from './city.js'
import { ambulanceSprite } from './medic-render.js'
import { burning, reach, soak, remainingFire, dangerRadius } from './fire.js'

export function engineSprite() {
  const sprite = ambulanceSprite()
  const g = sprite.canvas.getContext('2d')
  g.setTransform(4, 0, 0, 4, 108, 160)
  const red = g.createLinearGradient(-11, 0, 11, 0)
  for (const [t, color] of [
    [0, '#651727'],
    [0.16, '#f14332'],
    [0.55, '#db1e1e'],
    [0.86, '#ef392d'],
    [1, '#6a1922'],
  ])
    red.addColorStop(t, color)
  box(g, -9.6, -24, 19.2, 5, red, 2)
  box(g, -11.2, -6.5, 22.4, 30, red, 1.2)
  box(g, -7.2, -4, 14.4, 27, '#500f17', 1)
  for (const d of [-1, 1]) {
    box(g, d * 9.5 - 0.7, -4, 1.4, 26, '#ffd265')
    box(g, d * 4.3 - 1, -5, 2, 28, '#bacad3', 0.5)
    box(g, d * 4.1 - 0.6, -5, 1.2, 27, '#eff7ff')
    for (let i = 0; i < 5; i++)
      box(g, d * 7 - 1, -3 + i * 5, 2.4, 3.8, '#961722', 0.5)
  }
  for (let i = 0; i < 8; i++) {
    box(g, -4, -4 + i * 3.5, 8, 2.4, '#1b2533')
    box(g, -4, -4 + i * 3.5, 8, 1.25, '#d0e0e9')
  }
  return { ...sprite, paint: [0.8, 0.09, 0.06] }
}
export function fireMarker(g, game) {
  const q = game.goal
  g.save()
  g.translate(q.x, q.y)
  const ring = (r, w, color, t = 1) => {
    g.beginPath()
    g.arc(0, 0, r, -TAU / 4, TAU * (t - 0.25))
    g.lineWidth = w
    g.strokeStyle = color
    g.stroke()
  }
  ring(reach, 5, '#160d10cc')
  ring(reach, 2, '#ff9348')
  g.setLineDash([6, 8])
  ring(reach - 6, 1.5, '#ffbf6eaa')
  g.setLineDash([])
  const filled = game.rescue.hold / soak
  if (filled) ring(reach, 5, '#a8f3ff', filled)
  const y = -reach - 26 + Math.sin(game.clock * 4) * 2
  box(g, -35, y, 70, 20, '#141018', 5)
  g.fillStyle = filled ? '#a8f3ff' : '#ffaf62'
  g.font = '900 italic 12px Barlow'
  g.textAlign = 'center'
  g.fillText(
    filled ? Math.floor(filled * 100) + '%' : 'FIRE ' + (game.rescue.step + 1),
    0,
    y + 14,
  )
  g.restore()
}
function flames(g, car, time, heat) {
  const t = time + (car.x % 17)
  g.save()
  g.translate(car.x + Math.sin(car.a) * 16, car.y - Math.cos(car.a) * 16)
  const f = 0.24 + 0.76 * heat
  glow(g, 0, 0, 94 + 6 * Math.sin(t * 21), '#ff4a0b', 0.59 * f)
  for (let i = 0; i < 10; i++) {
    const u = (t * 0.82 + i * 0.1) % 1,
      r = 8 + u * 18
    g.fillStyle = 'rgba(20,19,29,' + (1 - u) * 0.55 * f + ')'
    g.beginPath()
    g.arc(u * (28 + 9 * Math.sin(i * 12 + t * 2)), -u * 83, r, 0, TAU)
    g.fill()
  }
  for (let i = 0; i < 23; i++) {
    const u = (t * (1.9 + (i % 3) * 0.35) + i * 0.326) % 1
    const x = Math.sin(23 * i + t * 3) * (10 - u * 5) + u * 10
    const y = 5 - u * (25 + 15 * Math.cos(i)) * f
    const r = (1 - u) * 7 * f + 1
    g.fillStyle = u > 0.7 ? '#ff4811a0' : u > 0.38 ? '#ff8b17df' : '#ffea69'
    g.beginPath()
    g.ellipse(x, y, r * 0.84, r * 1.6, 0.24 * Math.cos(i + t * 13), 0, TAU)
    g.fill()
  }
  glow(g, 0, 1, 23, '#ffb640', 0.95 * f)
  for (let i = 0; i < 10; i++) {
    const u = (t * 1.44 + i * 0.23) % 1
    const x = Math.sin(i * 14 + t * 3) * 12 + u * 21,
      y = -u * 58 * f
    line(g, x, y, x + 1, y - 2, '#ffce67', 1)
  }
  g.restore()
}
function water(g, { engine: p, target: q }, time) {
  const x = q.x + 14 * Math.sin(q.a),
    y = q.y - 14 * Math.cos(q.a)
  g.save()
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const midX = (x + p.x) * 0.5 + Math.sin(time * 23 + i) * 2
    const midY = (y + p.y) * 0.5 - 31 + Math.cos(time * 19 + i) * 3
    g.beginPath()
    g.moveTo(p.x, p.y - 4)
    g.quadraticCurveTo(midX, midY, x, y)
    g.lineWidth = i === 0 ? 8 : i === 1 ? 4 : 1.6
    g.strokeStyle = ['#86caff47', '#74d9ffab', '#c9fbff', '#ffffffce'][i]
    g.stroke()
  }
  glow(g, x, y, 32, '#7ccfff', 0.45)
  for (let i = 0; i < 32; i++) {
    const t = (time * 2.7 + 0.17 * i) % 1
    const dx = Math.cos(i * 13.7),
      dy = Math.sin(i * 13.7)
    line(
      g,
      x + dx * t * 20,
      y + dy * t * 20,
      x + dx * t * 24,
      y + dy * t * 24,
      '#c7f5ffb3',
      1.8,
    )
  }
  g.restore()
}
export function fireFX(g, game, cars, bridge) {
  const draw = (car, fn) => (bridge ? bridge.actor(g, car, fn) : fn())
  function show(c) {
    if (!!c.deck !== !!bridge || (!c.blaze && c.site == null)) return
    const heat = burning(c, game.rescue)
    if (heat > 0)
      draw(c, () => {
        flames(g, c, game.clock, heat)
        if (c.blaze) warning(g, game, c)
      })
  }
  for (const b of game.bursts) {
    if (!!b.deck === !!bridge && game.clock - b.at < 2.8)
      draw(b, () => burst(g, b, game.clock - b.at))
  }
  show(game.p)
  for (const c of cars) show(c)
  for (const stream of game.streams)
    if (!!stream.target.deck === !!bridge)
      draw(stream.target, () => water(g, stream, game.clock))
}

function warning(g, game, c) {
  const t = remainingFire(game, c)
  if (t > 6 && c.extraction == null && c !== game.p) return
  const color = t < 3 ? '#ff6655' : '#ffb14d'
  g.save()
  g.translate(c.x, c.y)
  g.strokeStyle = color
  g.globalAlpha = 0.56 + 0.2 * Math.sin(game.clock * 9)
  g.setLineDash([6, 7])
  g.lineWidth = 1.6
  g.beginPath()
  g.arc(0, 0, dangerRadius, 0, TAU)
  g.stroke()
  g.globalAlpha = 1
  const x = -Math.cos(c.a) * 48,
    y = -Math.sin(c.a) * 48
  box(g, x - 23, y - 10, 46, 20, '#170f1aee', 5)
  g.fillStyle = color
  g.textAlign = 'center'
  g.font = '900 13px Barlow'
  g.fillText(
    t < 3 ? Math.max(0, t).toFixed(1) + 's' : Math.ceil(t) + 's',
    x,
    y + 5,
  )
  g.restore()
}

// Debris trajectories are a pure function of age. Reopening a saved shift
// halfway through the burst resumes its motion without replaying the impact.
function fragment(i) {
  const a = i * 2.39996
  const reach = 28 + 53 * (0.5 + 0.5 * Math.sin(i * 37.2))
  return { x: Math.cos(a) * reach, y: Math.sin(a) * reach }
}
export function scorch(g, b, t) {
  g.save()
  g.translate(b.x, b.y)
  g.globalAlpha = Math.min(1, (26 - t) / 5)
  const ash = g.createRadialGradient(0, 0, 4, 0, 0, 58)
  ash.addColorStop(0, '#100d17ee')
  ash.addColorStop(0.58, '#170d13a1')
  ash.addColorStop(1, '#201e2000')
  g.fillStyle = ash
  g.fillRect(-60, -60, 120, 120)
  for (let i = 0; i < 24; i++) {
    if (t < 0.7 + (i % 5) * 0.07) continue
    const q = fragment(i)
    line(
      g,
      q.x,
      q.y,
      q.x + 3 * Math.sin(i),
      q.y + 4 * Math.cos(i),
      i % 4 ? '#151320' : '#948478',
      2,
    )
  }
  g.restore()
}
function burst(g, b, t) {
  g.save()
  g.translate(b.x, b.y)
  if (t < 0.55) {
    const u = t / 0.55
    glow(g, 0, 0, 196, '#ff641c', 1 - u)
    g.strokeStyle = 'rgba(255,215,145,' + (1 - u) * 0.84 + ')'
    g.lineWidth = 7 - 5 * u
    g.beginPath()
    g.arc(0, 0, 8 + 97 * Math.sqrt(u), 0, TAU)
    g.stroke()
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      age = t - (i % 4) * 0.045
    if (age <= 0) continue
    const u = Math.min(1, age / (1.7 + (i % 5) * 0.22))
    const d = (19 + (i % 7) * 4) * (1 - Math.exp(-7 * age))
    const x = Math.cos(a) * d + u * 42,
      y = Math.sin(a) * d - u * 112
    const r = 6 + 20 * Math.min(1, age * 4) + u * 15
    const fill = g.createRadialGradient(x, y, 0, x, y, r)
    const hot = age < 0.48 - (i % 5) * 0.035
    fill.addColorStop(0, hot ? '#fffbd1' : '#191825')
    fill.addColorStop(0.55, hot ? '#ff9815' : '#3e3441')
    fill.addColorStop(1, hot ? '#e7370300' : '#18162300')
    g.globalAlpha = 1 - u
    g.fillStyle = fill
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  g.globalAlpha = 1
  for (let i = 0; i < 24; i++) {
    const life = 0.7 + (i % 5) * 0.07
    if (t >= life) continue
    const u = t / life,
      q = fragment(i)
    const x = q.x * u,
      y = q.y * u - 4 * u * (1 - u) * (19 + (i % 6) * 7)
    line(
      g,
      x,
      y,
      x + Math.sin(11 * u + i) * 5,
      y + Math.cos(11 * u + i) * 5,
      '#281720',
      3,
    )
    if (t < 0.52) glow(g, x, y, 6, '#ffb139', 0.95)
  }
  g.restore()
}
