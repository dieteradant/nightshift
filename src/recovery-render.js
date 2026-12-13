import { footPowers, outdoors, footActive } from './foot-powers.js'
import { powers, driving } from './powers.js'
import { glow, box } from './city.js'
import { supplies, allSites, available } from './recovery.js'
const paths = new Map(
  Object.values(supplies).map((type) => [type, new Path2D(type.path)]),
)
function badge(g, s, x, y, r) {
  const type = supplies[s.supply]
  g.save()
  g.translate(x, y)
  g.scale(r / 18, r / 18)
  box(g, -18, -18, 36, 36, '#061322', 12)
  g.lineWidth = 1.7
  g.strokeStyle = type.color
  g.beginPath()
  g.roundRect(-17, -17, 34, 34, 11)
  g.stroke()
  g.translate(-12, -12)
  g.fillStyle = type.color
  g.fill(paths.get(type), 'evenodd')
  g.restore()
}
function hidden(g, s) {
  if (g.vitals.track === s.key) return false
  if (footPowers[s.supply]) return !!g.footPower || !outdoors(g)
  if (powers[s.supply]) return !!g.power || !driving(g)
  return false
}
export function supplyMarks(g, view, game) {
  const wave = Math.sin(game.clock * 3)
  for (const s of allSites) {
    if (
      Math.abs(s.x - view.x) > view.w / 2 + 68 ||
      Math.abs(s.y - view.y) > view.h / 2 + 68 ||
      !available(game, s)
    )
      continue
    const color = supplies[s.supply].color
    const selected = s.key === game.vitals.track
    if (hidden(game, s)) continue
    if (s.supply === 'amnesty' || powers[s.supply] || footPowers[s.supply])
      arcs(g, s.x, s.y, 27 + wave * 2, color, game.clock)
    glow(g, s.x, s.y, selected ? 80 : 48, color, 0.28 + wave * 0.06)
    if (selected) {
      g.beginPath()
      g.arc(s.x, s.y, 30 + wave * 3, 0, Math.PI * 2)
      g.strokeStyle = color
      g.lineWidth = 2
      g.stroke()
    }
    badge(g, s, s.x, s.y + wave * 2, selected ? 20 : 16)
  }
}
export function supplyMap(g, game, x, y, w, h, full) {
  for (const s of allSites) {
    const u = x(s.x),
      v = y(s.y)
    if (u < 0 || u > w || v < 0 || v > h || !available(game, s)) continue
    if (hidden(game, s)) continue
    if (
      full &&
      game.vitals.track !== s.key &&
      s.supply !== 'clinic' &&
      s.supply !== 'amnesty'
    )
      continue
    badge(g, s, u, v, s.key === game.vitals.track ? 15 : full ? 7 : 12)
  }
}

function arcs(g, x, y, r, color, time) {
  g.save()
  g.translate(x, y)
  g.rotate(time * 2)
  g.lineWidth = 2.3
  g.strokeStyle = color
  for (let i = 0; i < 3; i++) {
    g.rotate((Math.PI * 2) / 3)
    g.beginPath()
    g.arc(0, 0, r, 0.12, 1.58)
    g.stroke()
  }
  g.restore()
}
export function powerEffects(g, game) {
  const { pulse, p, clock: t } = game
  if (pulse && !!pulse.deck === !!p.deck && t - pulse.start < 0.58) {
    const f = (t - pulse.start) / 0.58
    const color = supplies[pulse.type].color
    g.save()
    g.globalAlpha = 1 - f
    arcs(g, pulse.x, pulse.y, 26 + 85 * f, color, t * 2)
    arcs(g, pulse.x, pulse.y, 18 + 76 * f, color, -t * 2)
    g.restore()
  }
  if (p.onFoot) return footEffects(g, game)
  if (!game.power?.until || !driving(game)) return
  const guard = game.power.type === 'guard'
  const color = powers[game.power.type].color
  g.save()
  g.translate(p.x, p.y)
  g.rotate(p.a)
  if (guard) {
    glow(g, 0, 0, 54, color, 0.23 + Math.sin(7 * t) * 0.04)
    g.scale(0.74, 1.11)
    arcs(g, 0, 0, 33, color, t)
    arcs(g, 0, 0, 36, color + '55', -t * 0.6)
  } else {
    for (const side of [-1, 1]) {
      const x = side * 12
      glow(g, x, 16, 27, color, 0.4)
      const length = p.boosting ? 56 + 9 * Math.sin(32 * t) : 9
      const tail = g.createLinearGradient(0, 19, 0, 19 + length)
      tail.addColorStop(0, '#ffecb4')
      tail.addColorStop(0.35, color)
      tail.addColorStop(1, color + '00')
      box(g, x - 2, 19, 4, length, tail)
    }
  }
  g.restore()
}

function footEffects(g, game) {
  const type = game.footPower?.type
  if (!type || !footActive(game, type)) return
  const { p, clock: t } = game,
    color = footPowers[type].color
  g.save()
  g.translate(p.x, p.y)
  const left = game.footPower.until - t
  if (left < 2) g.globalAlpha *= 0.68 + 0.32 * Math.sin(14 * t)
  if (type === 'dash') {
    g.rotate(p.a)
    const speed = Math.min(1, p.speed / 142)
    glow(g, 0, 3, 33, color, 0.22)
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 5
      const offset = (i * 0.37 + t * 2.7) % 1
      const y = 10 + offset * speed * 30,
        length = 5 + speed * (17 + (i % 2) * 13)
      const grad = g.createLinearGradient(0, y, 0, y + length)
      grad.addColorStop(0, color)
      grad.addColorStop(1, color + '00')
      box(g, x - 0.8, y, 1.6, length, grad, 0.8)
    }
  } else if (type === 'bubble') {
    const r = 24 + Math.sin(6 * t) * 1.4
    const fog = g.createRadialGradient(0, 0, 7, 0, 0, r)
    fog.addColorStop(0, color + '00')
    fog.addColorStop(0.82, color + '28')
    fog.addColorStop(1, color + 'bb')
    g.fillStyle = fog
    g.beginPath()
    g.arc(0, 0, r, 0, 2 * Math.PI)
    g.fill()
    arcs(g, 0, 0, r + 2, color, t * 0.5)
    arcs(g, 0, 0, r - 2, '#ffffffaa', -t * 0.3)
  } else {
    arcs(g, 0, 0, 17, color, -t)
    const opacity = g.globalAlpha
    for (let i = 0; i < 12; i++) {
      const k = (i * 0.417 + t * 0.75) % 1
      const x = Math.sin(75 * i + t * 3) * 18
      g.globalAlpha = Math.sin(k * Math.PI) * 0.85 * opacity
      box(g, x - 2, 19 - 43 * k, 4, 1.5, color)
    }
  }
  g.restore()
}
