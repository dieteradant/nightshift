import { atlasSprite } from './block-render.js'
import { wrecker } from './tow.js'
import { tractorSprite } from './freight-render.js'
import { hauler } from './freight.js'
import { shuttleSprite } from './shuttle-render.js'
import { builds, atlas } from './models.js'
import { engineSprite } from './fire-render.js'
import { ambulanceSprite } from './medic-render.js'
import { crews } from './dispatch.js'
import { finishes } from './service.js'
import { finish } from './vehicle-lights.js'
import { fleet } from './samples.js'
export function makeFleet(images) {
  const sprites = fleet.map(([name, x, y, w, h, angle, dw, dh], i) => {
    const canvas = document.createElement('canvas')
    canvas.width = 216
    canvas.height = 320
    const g = canvas.getContext('2d')
    g.setTransform(4, 0, 0, 4, 108, 160)
    g.beginPath()
    g.roundRect(-dw / 2, -dh / 2, dw, dh, [dw * 0.34, dw * 0.34, 3, 3])
    g.shadowColor = '#03040cde'
    g.shadowOffsetX = 6
    g.shadowOffsetY = 9
    g.shadowBlur = 18
    g.fillStyle = '#080916'
    g.fill()
    g.save()
    g.shadowColor = 'transparent'
    g.clip()
    g.scale(dw / w, dh / h)
    g.rotate(-angle)
    g.drawImage(images[name], -x, -y)
    g.restore()
    if (i === 8) {
      g.shadowColor = 'transparent'
      g.fillStyle = '#12131c'
      g.fillRect(-8, -2, 16, 4)
      g.fillStyle = '#ff3039'
      g.fillRect(-7, -1, 6, 2)
      g.fillStyle = '#3e79ff'
      g.fillRect(1, -1, 6, 2)
    }
    // Sample the hood to match the sides of the 3D body to each car.
    const pixel = g.getImageData(108, Math.round(160 - dh * 1.45), 1, 1).data
    const paint = Array.from(pixel.slice(0, 3), (channel) => channel / 430)
    return { canvas, paint, dw, dh, front: dh / 2 - 2, finish: finish(dw, dh) }
  })
  sprites.push(ambulanceSprite())
  for (const build of builds) sprites[build.style] = special(sprites, build)
  sprites[14] = engineSprite()
  sprites[15] = shuttleSprite()
  sprites[hauler] = tractorSprite()
  sprites[wrecker] = tractorSprite(true)
  sprites[atlas] = atlasSprite()
  return sprites
}

// Cache a small set of wear stages for both the overhead sprite and the
// WebGL chassis. Never modify the shared photographic base of a model.
export function bodyFor(sprites, c) {
  const base = sprites[c.style ?? 9]
  const id = c.crew ?? (!c.finish ? c.crewLoan : null)
  const team = crews[id]
  const finish = c.finish || 0
  const wear =
    c.damage >= 100
      ? 4
      : c.damage >= 70
        ? 3
        : c.damage >= 35
          ? 2
          : c.damage
            ? 1
            : 0
  if (!team && !finish && !wear) return base
  const key = (team ? (id + 1) * 100 : 0) + finish * 5 + wear
  const cache = (base.variants ??= new Map())
  if (cache.has(key)) return cache.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = 216
  canvas.height = 320
  const g = canvas.getContext('2d')
  g.drawImage(base.canvas, 0, 0)
  g.setTransform((4 * base.dw) / 20, 0, 0, (4 * base.dh) / 48, 108, 160)
  g.beginPath()
  g.roundRect(-10, -24, 20, 48, [7, 7, 3, 3])
  g.clip()
  let paint = base.paint
  if (team || finish) {
    const tone = team?.color ?? finishes[finish][1]
    paint = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16) / 410)
    // Protect glass, light bars, and headlamps during a respray.
    g.save()
    const panels = new Path2D(
      'M-10 -22H10V22H-10Z M-8 -14L-7 -7H7L8 -14Z M-7 8L-8 15H8L7 8Z',
    )
    if (c.style === 8) panels.rect(-8, -2, 16, 4)
    g.clip(panels, 'evenodd')
    g.fillStyle = tone
    g.globalCompositeOperation = 'color'
    g.fillRect(-10, -23, 20, 46)
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 0.54
    g.fillRect(-10, -23, 20, 46)
    const sheen = g.createLinearGradient(-10, 0, 10, 0)
    ;[
      '#05101d',
      '#ffffff61',
      '#ffffff00',
      '#111a32',
      '#ffffff81',
      '#01040d',
    ].forEach((col, i) =>
      sheen.addColorStop([0, 0.1, 0.25, 0.78, 0.88, 1][i], col),
    )
    g.fillStyle = sheen
    g.fillRect(-10, -23, 20, 46)
    g.restore()
    const glass = g.createLinearGradient(-7, -3, 8, 2)
    for (const [t, col] of [
      [0, '#051220'],
      [0.18, '#243444'],
      [0.29, '#53627a'],
      [0.36, '#273949'],
      [0.8, '#07131d'],
      [1, '#36516b'],
    ])
      glass.addColorStop(t, col)
    const panes = new Path2D(
      'M-8 -14 Q0 -16 8 -14 L7 -7 Q0 -8 -7 -7Z M-7 8Q0 9 7 8L8 15 Q0 16 -8 15Z M-9 -12L-7.5 -6V7L-9 13Z M9 -12L7.5 -6V7L9 13Z',
    )
    g.fillStyle = glass
    g.globalAlpha = 0.92
    g.fill(panes)
    g.globalAlpha = 1
    g.strokeStyle = '#02111bbf'
    g.lineWidth = 0.4
    g.stroke(panes)
    g.stroke(
      new Path2D('M-8 -14L-7 -20Q0 -22 7 -20L8 -14M-8 15L-7 20Q0 21 7 20L8 15'),
    )
    for (const d of [-1, 1]) {
      g.save()
      g.scale(d, 1)
      g.lineWidth = 0.85
      g.strokeStyle = '#d5efff'
      g.stroke(new Path2D('M4 -22Q8 -22 8 -20'))
      g.strokeStyle = '#ff3947'
      g.stroke(new Path2D('M4 22H8'))
      g.restore()
    }
  }
  if (team) {
    g.save()
    g.fillStyle = '#071320'
    for (const y of [-23, 16]) for (const x of [-4, 1]) g.fillRect(x, y, 3, 7)
    g.fillRect(-7, -6, 14, 13)
    g.scale(0.39, 0.39)
    g.translate(-16, -12)
    g.fillStyle = team.color
    g.fill(new Path2D(team.mark))
    g.restore()
  }
  if (wear) {
    const crease = new Path2D(
      'M-11 -18L-6 -21L-2 -17L2 -22L7 -17L10 -19V-24H-11Z',
    )
    g.fillStyle = wear > 1 ? '#070a12df' : '#13141d8c'
    g.fill(crease)
    g.lineWidth = 0.6
    g.strokeStyle = '#e6eceaa9'
    g.stroke(crease)
    g.stroke(new Path2D('M8 -19L7 -14L9 -11L8 3M5 -20L2 -17L2 -14'))
    if (wear >= 2) {
      g.fillStyle = '#0c131dc9'
      g.fillRect(-8, -14, 16, 7)
      g.stroke(
        new Path2D(
          'M-7 -14L-2 -11L-6 -7M-2 -11L1 -10L5 -12L8 -11M1 -10L2 -7M-2 -11L0 -14',
        ),
      )
      g.fillRect(-10, 14, 4, 10)
    }
    if (wear >= 3) {
      g.fillStyle = '#130f10aa'
      g.fillRect(-10, -24, 20, 8)
      g.stroke(new Path2D('M-11 0L-6 3L-9 13M-10 21L-6 18L4 22L10 19'))
      if (wear === 4) {
        g.fillStyle = '#05061082'
        g.fillRect(-10, -24, 20, 48)
        paint = paint.map((v) => v * 0.45)
      }
    }
  }
  const result = {
    dw: base.dw,
    dh: base.dh,
    front: base.front,
    finish: base.finish,
    canvas,
    paint,
  }
  cache.set(key, result)
  return result
}

// Hand-painted roof graphics over the same photographed glass and body
// panels used on the street. Each build has its own persistent base sprite.
function special(sprites, build) {
  const base = bodyFor(sprites, { style: build.base, finish: build.finish })
  const canvas = document.createElement('canvas')
  canvas.width = 216
  canvas.height = 320
  const g = canvas.getContext('2d')
  g.drawImage(base.canvas, 0, 0)
  g.setTransform(base.dw / 5, 0, 0, base.dh / 12, 108, 160)
  g.fillStyle = '#061320'
  g.fill(
    new Path2D(
      'M-8 -15 L-6 -21 Q0 -23 6 -21L8 -15Z M-8 16H8V20H-8Z M-7 -6H7V7H-7Z',
    ),
  )
  g.strokeStyle = build.color
  g.lineWidth = 1.1
  for (const d of [-1, 1]) {
    g.fillRect(d * 8.6 - 0.7, -11, 1.4, 22)
    g.beginPath()
    g.moveTo(d * 5, -20)
    g.lineTo(d * 2, -16)
    g.stroke()
  }
  if (build.style === 11) {
    g.fillStyle = build.color
    g.fill(new Path2D('M-7 -5L0 0L7 -5V-2L0 4L-7 -2Z M-6 -6H6L0 -2Z'))
    g.fillRect(-6, 17, 12, 1)
  } else if (build.style === 12) {
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i === 1 ? '#ff679f' : build.color
      g.fill(new Path2D('M' + (-7 + i * 4) + ' 6l3 -12h2l-3 12Z'))
    }
    g.fillRect(-8, 17, 16, 2)
  } else {
    g.fillStyle = build.color
    g.beginPath()
    g.arc(0, 0, 5.3, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#091428'
    for (let i = 0; i <= 4; i++) g.fillRect(-6, i * 1.45, 12, 0.65)
    for (const x of [-1, 1]) {
      g.fillRect(x * 8 - 1, 15, 2, 7)
      g.fillRect(x * 6 - 1, -21, 2, 6)
    }
  }
  g.fillStyle = '#efffff'
  g.fillRect(-0.65, -22, 1.3, 7)
  g.fillRect(-0.65, 15, 1.3, 6)
  g.fillStyle = '#091321'
  g.fillRect(-9, 20, 18, 1.7)
  g.fillStyle = '#ff4638'
  g.fillRect(-7, 21, 14, 0.7)
  return { ...base, canvas }
}
