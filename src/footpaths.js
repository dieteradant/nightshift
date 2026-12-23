import { crowdLoop } from './crowds.js'
import { W, H, RY } from './broadway.js'
import { walkers, walkerSize } from './walkers.js'
// Sidewalks are handed over a block at a time, mostly beyond the frame.
const inView = (view, x, y, reach) =>
  Math.abs(x - view.x) < view.w / 2 + reach &&
  Math.abs(y - view.y) < view.h / 2 + reach
// Seven photographed poses per person, aligned to face up in the sheet.
function makeWalkers(photo) {
  const poses = document.createElement('canvas')
  poses.width = photo.width
  poses.height = photo.height
  const c = poses.getContext('2d')
  c.shadowColor = '#080514bf'
  c.shadowBlur = 3
  c.shadowOffsetY = 3
  c.drawImage(photo, 0, 0)
  // The samples were taken directly under a bright billboard. Match the
  // shaded sidewalks before the renderer adds the block's local lighting.
  c.shadowColor = 'transparent'
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = '#10132553'
  c.fillRect(0, 0, poses.width, poses.height)
  return function person(g, x, y, angle, distance, id, scale = 1) {
    const pick = (id * 13 + Math.floor(id / 7)) % (photo.height / 24)
    const row = pick >= 8 && pick <= 10 && id % 4 !== 0 ? id % 5 : pick
    const phase = ((Math.floor(distance * 0.51 + id * 3) % 7) + 7) % 7
    const size = walkerSize(id, scale)
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.drawImage(
      poses,
      phase * 24,
      row * 24,
      24,
      24,
      -size / 2,
      -size / 2,
      size,
      size,
    )
    g.restore()
  }
}
// A length of sidewalk in local coordinates, curb at y=0 and buildings at y>0.
function pavement(photo) {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 64
  const g = c.getContext('2d')
  g.translate(320, 32)
  g.rotate(Math.PI / 2)
  g.drawImage(photo, 156, 525, 96, 212, -32, -320, 64, 640)
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#48404d77'
  g.fillRect(0, 0, 640, 64)
  g.fillStyle = '#26273588'
  g.fillRect(0, 10, 640, 1)
  for (let x = 0; x < 640; x += 40) {
    g.fillStyle = '#1013216b'
    g.fillRect(x, 10, 1.5, 54)
    g.fillStyle = '#f6e8cd3b'
    g.fillRect(x + 1.5, 10, 1, 54)
  }
  g.fillStyle = '#ece1d394'
  g.fillRect(0, 0, 640, 3)
  g.fillStyle = '#100c1e99'
  g.fillRect(0, 3, 640, 2)
  const mask = g.createLinearGradient(0, 0, 0, 64)
  mask.addColorStop(0, '#000')
  mask.addColorStop(0.8, '#000b')
  mask.addColorStop(1, '#0000')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = mask
  g.fillRect(0, 0, 640, 64)
  return c
}
export class Footpaths {
  constructor(photos) {
    this.strip = pavement(photos.coupes)
    this.person = makeWalkers(photos.walkers)
    this.crowds = [
      crowdLoop(photos.plazas, true),
      crowdLoop(photos.plazas, false),
    ]
  }
  drawCrowds(g, view, time) {
    for (const [i, row] of [4, 7].entries()) {
      const y = row * H + RY
      if (
        Math.abs(view.y - y - 270) > view.h / 2 + 270 ||
        Math.abs(view.x - 2 * W) > view.w / 2 + 490
      )
        continue
      g.save()
      g.translate(2 * W, y)
      this.crowds[i](g, time)
      g.restore()
    }
  }
  pavement(g, view, x, y, ax, ay, bx, by, length, plaza) {
    g.save()
    g.transform(ax, ay, bx, by, x, y)
    const count = Math.ceil(length / 295)
    g.globalAlpha = plaza ? 0.48 : 0.89
    for (let k = 0; k < count; k++)
      g.drawImage(this.strip, (k * length) / count, 0, length / count + 0.5, 32)
    g.globalAlpha = 1
    // Cast-iron posts and grates separate people from the vehicle lanes.
    for (let u = 10; u < length - 5; u += 28) {
      if (!inView(view, x + ax * u, y + ay * u, 40)) continue
      g.fillStyle = '#090c15bd'
      g.fillRect(u, 2, 2.6, 5)
      g.fillStyle = '#c9ac85'
      g.fillRect(u, 2, 2.6, 1.2)
      if (u % 112 === 10) {
        g.fillStyle = '#15141a'
        g.fillRect(u + 6, -3, 9, 3)
        g.fillStyle = '#635659'
        for (let j = 7; j < 15; j += 2) g.fillRect(u + j, -3, 0.65, 3)
      }
    }

    g.restore()
  }
  draw(g, view, time, contacts, runners, parkOnly = false, crosswalks, hidden) {
    walkers(
      view,
      time,
      (x, y, angle, distance, id, scale, key) => {
        if (key === hidden) return
        const hit = contacts.get(key)
        if (hit) {
          const fade = time - (hit.until ?? hit.time + 3) + 0.5
          if (fade < 0) return
          g.globalAlpha = Math.min(1, fade * 2)
        }
        const run = runners.get(key)
        if (run && run.stride > 0) {
          const sprint =
            run.running ??
            (time - run.start < 0.84 &&
              run.stride < Math.hypot(run.dx, run.dy) - 0.1)
          x += run.x
          y += run.y
          angle = run.angle
          if (run.end != null && !sprint) distance += Math.hypot(run.x, run.y)
          distance += run.stride * 0.66
          if (sprint) {
            const step = Math.sin(run.stride * 0.45)
            scale *= 1.08 + 0.06 * step
            angle += 0.16 * step
            g.save()
            g.translate(x, y)
            g.rotate(angle)
            const strideScale = walkerSize(id, scale) / 13
            g.scale(strideScale, strideScale)
            for (const d of [-1, 1]) {
              const y = 2.8 + step * 3.1 * d
              g.fillStyle = '#192137'
              g.fillRect(1.7 * d - 1, 0, 2, y)
              g.fillStyle = '#f3e5ce'
              g.fillRect(1.7 * d - 1, y, 2, 1.3)
            }
            g.restore()
          }
        }
        if (inView(view, x, y, 40))
          this.person(g, x, y, angle, distance, id, scale)
        if (hit) g.globalAlpha = 1
      },
      parkOnly ? null : (...args) => this.pavement(g, view, ...args),
      parkOnly,
      crosswalks,
    )
  }
  // Draw only the airborne portion over the cars. The shadow, landing
  // and resting pose belong to the pavement and can be occluded again.
  impacts(g, time, contacts, above) {
    for (const hit of contacts.values()) {
      const age = time - hit.time
      const cutoff = (hit.until ?? hit.time + 3) - hit.time - 0.5
      if (hit.aided || age >= cutoff) continue
      const t = Math.min(1, age / hit.duration)
      const travel = 1 - (1 - t) ** 2
      const lift = 4 * t * (1 - t) * hit.height
      const x = hit.x + travel * hit.dx,
        y = hit.y + travel * hit.dy
      g.save()
      if (!above) {
        g.fillStyle =
          'rgba(4,5,14,' + Math.min(0.62, (cutoff - age) * 1.3) + ')'
        g.beginPath()
        g.ellipse(
          x + 1.5,
          y + 2,
          10,
          5,
          hit.angle + hit.spin * travel,
          0,
          Math.PI * 2,
        )
        g.fill()
      } else if (age < 0.27) {
        const f = age / 0.27
        g.save()
        g.translate(hit.x, hit.y)
        g.rotate(hit.id)
        g.globalAlpha = 1 - f
        for (let i = 0; i < 8; i++) {
          g.rotate(Math.PI / 4)
          g.fillStyle = i % 2 ? '#fff9da' : '#ffb03d'
          g.beginPath()
          g.moveTo(6 + f * 21, -2)
          g.lineTo((i % 2 ? 25 : 19) + f * 16, 0)
          g.lineTo(6 + f * 21, 2)
          g.fill()
        }
        g.restore()
      }
      if (above === t < 1) {
        g.translate(x, y - lift)
        g.rotate(hit.angle + hit.spin * travel)
        g.globalAlpha = Math.min(1, (cutoff - age) * 2)
        const size = hit.scale * 1.3 * (1 + lift * 0.023)
        g.scale(size, size)
        const spread = Math.min(1, t * 5)
        // The photographed torso stays visible as arms and legs extend.
        g.lineCap = 'round'
        for (const d of [-1, 1]) {
          g.beginPath()
          g.moveTo(0, -2)
          g.lineTo(d * (3 + spread * 4), -2 + 2 * d)
          g.moveTo(0, 1)
          g.lineTo(d * (1 + spread * 2), 3 + spread * (6 + d))
          g.strokeStyle = '#111621'
          g.lineWidth = 3.6
          g.stroke()
          g.strokeStyle = '#8c95a6'
          g.lineWidth = 1.6
          g.stroke()
        }
        g.fillStyle = '#392d28'
        g.beginPath()
        g.arc(0, -5, 2.7, 0, Math.PI * 2)
        g.fill()
        this.person(g, 0, 0, 0, hit.distance, hit.id, 0.85)
      }
      g.restore()
    }
  }
}
