import { box, line, glow, TAU } from './city.js'
import { docks } from './places.js'
import {
  ferries,
  trafficPose,
  berthRadius,
  gateRadius,
  dwell,
} from './harbor.js'
import { passage, loadingTime } from './ferry.js'

function vessel(g, p, route, time) {
  const color = route.color
  g.save()
  g.translate(p.x, p.y)
  g.rotate(p.a)
  const wake = Math.min(1, p.speed / 175)
  // Twin prop wash, the bow wave and broken trails of reflected cabin lights.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const v = (i * 6 + time * 145) % 216
      const x = side * (21 + v * 0.32 * wake)
      const dy = Math.sin(i * 53 + time * 3)
      if (wake > 0.04) {
        const y = 30 + v * wake
        g.globalAlpha = wake * (1 - v / 216)
        line(g, x + dy * 5, y, x + side * 7, y + 10, '#b4effcaf', 3)
        line(
          g,
          side * 10 + dy * 7,
          y + 17,
          side * 17 - dy * 7,
          y + 28,
          '#b3ecff82',
          4,
        )
      }
      g.globalAlpha = 0.5
      const u = side * (23 + 4 * Math.sin(i + time * 4) + (i % 4) * 3)
      line(g, u, i * 2 - 35, u + side * (4 + dy * 4), i * 2 - 35, color, 1.3)
    }
    g.globalAlpha = 1
  }
  g.rotate(0.011 * Math.sin(time * 1.7 + p.x))
  g.shadowColor = '#020d1f'
  g.shadowBlur = 14
  box(g, -23, -51, 46, 102, '#091624', 14)
  g.shadowBlur = 0
  for (const d of [-1, 1]) {
    box(g, d * 17 - 6, -53, 12, 104, '#0e2031', 6)
    box(g, d * 17 - 5, -51, 10, 99, color, 5)
  }
  box(g, -21, -48, 42, 96, '#e4e6d9', 10)
  box(g, -18, -41, 36, 81, '#314055', 5)
  box(g, -14, -47, 28, 5, color, 2)
  box(g, -17, -36, 34, 65, '#081729', 7)
  for (const d of [-1, 1]) {
    glow(g, d * 17, -3, 41, '#ffc365', 0.32)
    for (let i = 0; i < 9; i++)
      box(g, d * 15 - 2, -30 + i * 6, 4, 4, i % 4 ? '#ffe9a8' : '#f4af64', 1)
    const nav = d < 0 ? '#ff3a52' : '#46ffb7'
    glow(g, d * 22, -24, 24, nav, 0.9)
    box(g, d * 22 - 1.6, -26, 3.2, 4, nav, 1)
    box(g, d * 11 - 4, 31, 8, 7, '#ff632d', 3)
    box(g, d * 11 - 3, 33, 6, 2, '#ffdcc2')
  }
  box(g, -12, -29, 24, 52, color, 4)
  box(g, -11, -33, 22, 10, '#d7e8ee', 3)
  box(g, -9, -31, 18, 4, '#193d54', 2)
  box(g, -10, -20, 20, 36, '#13293c', 3)
  g.font = 'italic 800 15px "Barlow Condensed"'
  g.textAlign = 'center'
  g.fillStyle = color
  g.fillText(route.code, 0, 4)
  box(g, -6, 25, 12, 6, '#162331', 2)
  glow(g, 0, -48, 36, '#fffada', 0.57)
  g.restore()
}
export function riverTraffic(g, view, game) {
  const t = game.clock
  for (const [id, l] of ferries.entries()) {
    if (game.ferry?.line === id) continue
    const c = trafficPose(game, id)
    if (
      Math.abs(c.x - view.x) > view.w / 2 + 270 ||
      Math.abs(c.y - view.y) > view.h / 2 + 270
    )
      continue
    vessel(g, c, l, t)
  }
}
export function drawFerry(g, game, people) {
  const f = game.ferry,
    l = ferries[f.line],
    p = game.p
  const leg = passage(f),
    q = leg.gates[f.gate]
  const port = docks[f.ride && f.age < dwell ? leg.from : leg.to]
  const color = l.color
  const t = game.clock
  if (Math.hypot(port.x - p.x, port.y - p.y) < 1000) {
    const ratio =
      f.ride && f.age < dwell ? f.age / dwell : f.loading / loadingTime
    if (ratio > 0) {
      const x = port.x + port.dir * 161,
        y = port.y
      line(g, x, y, p.x, p.y, '#17202b', 22)
      line(g, x, y, p.x, p.y, '#bc9665', 15)
      for (const side of [-1, 1])
        line(g, x, y + side * 9, p.x, p.y + side * 9, '#ffde9b', 2)
    }
    for (let i = 0; i < 8; i++) {
      const progress = Math.min(1, Math.max(0, ratio * 2 - i / 8))
      if (progress === 1) continue
      const x = port.x + port.dir * (i * 16 + 3)
      const y = port.y + (i % 2 ? 7 : -7)
      const walk = Math.min(1, progress * 2),
        cross = Math.max(0, progress * 2 - 1)
      const tip = port.x + port.dir * 161
      people.person(
        g,
        x + (tip - x) * walk + (p.x - tip) * cross,
        y + (port.y - y) * walk + (p.y - port.y) * cross,
        port.a,
        t * 4 + i,
        i + 1,
        1.1,
      )
    }
  }
  if (!f.ride && Math.hypot(p.x - q.x, p.y - q.y) < 1400) {
    g.save()
    g.translate(q.x, q.y)
    const r = q.berth ? berthRadius : gateRadius
    g.beginPath()
    g.arc(0, 0, r, 0, TAU)
    g.strokeStyle = color
    g.lineWidth = 2
    g.setLineDash([12, 8])
    g.stroke()
    g.setLineDash([])
    g.fillStyle = color + '16'
    g.fill()
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8)
      const y = r + Math.sin(t * 3 + i) * 1.6
      box(g, -5, y - 7, 10, 15, '#14223a', 5)
      box(g, -4, y - 6, 8, 9, color, 4)
      glow(g, 0, y - 3, 26, color, 0.8)
      box(g, -2, y - 6, 4, 4, '#fff', 2)
    }
    if (f.loading) {
      g.strokeStyle = '#fff'
      g.lineWidth = 6
      g.beginPath()
      g.arc(
        0,
        0,
        r,
        -Math.PI / 2,
        (TAU * f.loading) / loadingTime - Math.PI / 2,
      )
      g.stroke()
    }
    g.restore()
  }
  vessel(g, p, l, t)
}
export function ferryMap(g, game, x, y, full) {
  if (!full && !game.p.boat && game.place?.kind !== 'pier') return
  g.save()
  const f = game.ferry
  if (f) {
    const l = ferries[f.line],
      leg = passage(f)
    g.strokeStyle = l.color
    g.globalAlpha = 0.75
    g.lineWidth = full ? 2 : 3
    g.setLineDash([6, 5])
    g.beginPath()
    for (const q of leg.samples) g.lineTo(x(q.x), y(q.y))
    g.stroke()
    g.globalAlpha = 1
    for (const q of leg.gates.slice(f.gate + 1)) {
      const d = q.berth ? 12 : 6
      box(g, x(q.x) - d / 2, y(q.y) - d / 2, d, d, l.color, d / 3)
    }
  }
  for (const [i, l] of ferries.entries()) {
    if (i === f?.line) continue
    const q = trafficPose(game, i)
    g.save()
    g.translate(x(q.x), y(q.y))
    g.rotate(q.a)
    box(g, -5, -9, 10, 18, '#011524', 4)
    box(g, -3, -7, 6, 14, l.color, 3)
    box(g, -2, -4, 4, 3, '#051324')
    g.restore()
  }
  g.restore()
}
