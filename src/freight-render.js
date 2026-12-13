import { box, glow, line } from './city.js'
import { finish } from './vehicle-lights.js'
import { inBay, offset } from './freight.js'

const gold = '#ffc465'
function enamel(g, colors) {
  const grad = g.createLinearGradient(-11, 0, 11, 0)
  colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v))
  return grad
}
export function tractorSprite(tow = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 216
  canvas.height = 320
  const g = canvas.getContext('2d')
  g.setTransform(4, 0, 0, 4, 108, 160)
  const paint = enamel(
    g,
    tow
      ? ['#92251c', '#ff4931', '#ff9560', '#ff542c', '#92251c']
      : ['#97371a', '#ff9333', '#ffce60', '#ffad35', '#c94916'],
  )
  const steel = enamel(g, [
    '#56616e',
    '#f2fbff',
    '#8d9ba4',
    '#ded7bc',
    '#515560',
  ])
  g.shadowColor = '#030617'
  g.shadowBlur = 15
  g.shadowOffsetY = 6
  box(g, -10, -24, 20, 49, '#0e1220', 3)
  g.shadowColor = 'transparent'
  box(g, -7, 4, 14, 20, '#454e5c')
  for (const d of [-1, 1]) {
    for (const y of [10, 18]) {
      box(g, d * 8 - 3, y, 6, 7, '#090d15', 1)
      line(g, d * 8, y + 0.5, d * 8, y + 6.5, '#33384a')
    }
    box(g, d * 9 - 1.6, 2, 3.2, 8, steel, 1)
    box(g, d * 12 - 1.5, -11, 3, 4, '#adb1ac', 1)
  }
  box(g, -11, -24, 22, 28, paint, 3)
  box(g, -11, -24.5, 22, 2, steel, 1)
  box(g, -7, -22, 14, 7, paint, 1)
  box(g, -10, -15, 20, 8, '#0b1c31', 2)
  box(g, -9, -14, 18, 4, '#284463', 1)
  line(g, -8, -10, -4, -14, '#547189', 1.4)
  box(g, -9, -8, 18, 13, paint, 1)
  box(g, -6, -6, 12, 8, '#be5618', 1)
  box(g, -6, -7, 12, 8, paint, 1)
  for (const d of [-1, 1]) {
    box(g, d * 8 - 2, -23.5, 4, 2, '#ffffe9', 0.5)
    box(g, d * 8 - 1.5, 23, 3, 2, '#ff3344')
    box(g, d * 10 - 1, 2, 2, 5, '#dfe5e6', 0.6)
    for (let j = 0; j < 3; j++)
      box(g, d * (1.5 + j * 3) - 0.7, -9, 1.4, 1.5, '#fff5b0')
  }
  box(g, -6, 13, 12, 10, '#191e2a', 4)
  box(g, -4, 14, 8, 8, '#70787e', 4)
  box(g, -1.2, 17, 2.4, 7, '#131d28')
  if (tow) {
    box(g, -10, 5, 20, 17, '#162330', 2)
    for (const d of [-1, 1]) {
      box(g, 7 * d - 2.8, 5, 5.6, 17, paint, 1)
      for (let y = 7; y < 20; y += 5)
        line(g, d * 9, y, d * 5, y + 3, '#ffecaf', 1.8)
      line(g, d * 6, 7, 0, 20, '#9bafbf', 1.7)
    }
    box(g, -4, 4, 8, 10, steel, 1)
    for (let y = 5; y < 14; y += 2) line(g, -3, y, 3, y, '#485365', 1)
    box(g, -1.7, 12, 3.4, 14, '#f8c64b', 1)
    box(g, -8, 23, 16, 2, steel, 1)
    box(g, -11, -4, 22, 5, '#182431', 1)
    box(g, -10, -3, 20, 3, '#ff9b0a', 1)
    box(g, -4, -3, 8, 3, '#ffedaa', 1)
  }
  return {
    canvas,
    paint: tow ? [1, 0.25, 0.11] : [0.93, 0.43, 0.09],
    dw: 22,
    dh: 50,
    front: 23,
    finish: finish(22, 50),
  }
}

function transform(g, q) {
  g.save()
  g.translate(q.x, q.y)
  g.rotate(q.a)
}
export function drawTrailer(g, t, id, p, guide = false) {
  transform(g, t)
  const color = ['#2174a8', '#118678', '#91454b'][id]
  const paint = enamel(g, ['#122238', color, color, color, '#161f38'])
  g.shadowColor = '#020616'
  g.shadowBlur = 12
  g.shadowOffsetY = 6
  box(g, -12, -32, 24, 64, '#141a29', 1)
  g.shadowColor = 'transparent'
  box(g, -4, -36, 8, 6, '#888687')
  for (const d of [-1, 1]) {
    for (const y of [11, 21]) box(g, d * 11 - 2, y, 4, 8, '#080c15', 1)
  }
  box(g, -11.6, -31.6, 23.2, 62, paint, 1)
  for (let j = -30; j < 30; j += 2.6) {
    box(g, -10, j, 20, 1, '#c4faff34')
    box(g, -10, j + 1, 20, 0.7, '#0c182b69')
  }
  box(g, -9, -14, 18, 25, '#101f32', 1)
  for (let j = -10; j <= 0; j += 5) {
    line(g, -6, j + 3, 0, j - 1, gold, 2.7)
    line(g, 0, j - 1, 6, j + 3, gold, 2.7)
  }
  g.textAlign = 'center'
  g.fillStyle = '#ffefc4'
  g.font = 'bold 6px monospace'
  g.fillText('0' + (1 + id), 0, 9)
  for (const d of [-1, 1]) {
    box(g, d * 11 - 0.55, -31, 1.1, 61, '#b3c5ca')
    for (const y of [-29, -3, 26]) {
      box(g, d * 11 - 1, y, 2, 3, gold)
      glow(g, d * 11, y, 6, '#ff8b22', 0.52)
    }
    const braking = p && !guide && p.braking
    glow(g, d * 8, 33, braking ? 24 : 11, '#ff1322', braking ? 0.87 : 0.5)
    box(g, d * 8 - 2, 30, 4, 2, braking ? '#fff5d5' : '#ff343a')
    if (p && !guide && p.vx * Math.sin(p.a) - p.vy * Math.cos(p.a) < -2)
      box(g, d * 4 - 1, 30, 2, 2, 'white')
  }
  g.restore()
  if (guide) {
    const pin = offset(t, 35),
      hook = offset(p, -21)
    g.save()
    g.setLineDash([5, 4])
    line(g, pin.x, pin.y, hook.x, hook.y, gold, 2)
    g.restore()
    glow(g, pin.x, pin.y, 16, gold, 0.78)
    transform(g, pin)
    for (const y of [-13, -21]) {
      line(g, -5, y, 0, y + 4, gold, 2)
      line(g, 0, y + 4, 5, y, gold, 2)
    }
    g.restore()
  }
}

export function freightBay(g, r) {
  const tint = inBay(r) ? '#58ffda' : gold
  transform(g, r.job.bay)
  box(g, -33, -63, 66, 126, tint + '24')
  for (const d of [-1, 1]) {
    line(g, d * 33, -63, d * 33, 63, tint, 2)
    for (let y = -61; y < 60; y += 10)
      line(g, d * 33, y, d * 25, y + 6, tint, 2)
    line(g, -33, 63 * d, 33, 63 * d, tint, 2)
  }
  g.strokeStyle = tint
  g.lineWidth = 1.6
  g.setLineDash([5, 4])
  g.strokeRect(-13, -33, 26, 66)
  g.setLineDash([])
  for (const y of [-39, -48]) {
    line(g, -9, y, 0, y - 5, tint, 3)
    line(g, 0, y - 5, 9, y, tint, 3)
  }
  g.fillStyle = tint
  g.textAlign = 'center'
  g.font = 'bold 10px Barlow'
  g.fillText('DROP', 0, 48)
  g.restore()
}

export function paintStops(g, view, yards) {
  for (const y of yards) {
    if (
      Math.abs(y.x - view.x) > view.w / 2 + 180 ||
      Math.abs(y.y - view.y) > view.h / 2 + 520
    )
      continue
    transform(g, y.cab)
    box(g, -16, -44, 32, 396, '#71462136')
    for (const d of [-1, 1]) {
      const x = d * 16
      line(g, x, -44, x, 148, '#e3ac68b3', 1.3)
      line(g, x, 244, x, 352, '#e3ac68b3', 1.3)
      for (let j = 0; j < 13; j++)
        line(g, x, 151 + j * 7, x - d * 8, 157 + j * 7, '#e3ac68ad', 1.3)
    }
    g.save()
    g.translate(0, 198)
    g.rotate(-Math.PI / 2)
    g.font = 'bold 10px Barlow'
    g.fillStyle = '#ffe2a6'
    g.textAlign = 'center'
    g.fillText('FREIGHT  0' + (y.id + 1), 0, 3)
    g.restore()
    g.restore()
  }
}
