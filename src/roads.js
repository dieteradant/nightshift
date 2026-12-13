import {
  ROWS,
  north,
  south,
  broadwayRed,
  drives,
  diagonalX,
  half,
  slopeAt,
  parkSouth,
} from './broadway.js'
import { W, H, RX, RY } from './game.js'
import { streets } from './samples.js'

// UVs refer to the untrimmed flyover. Each patch substitutes an unobstructed
// piece of photographed pavement for a vehicle captured by the camera.
function texture(images, frame, x, y, w, h, patches = []) {
  const c = document.createElement('canvas')
  c.width = w * 3
  c.height = h * 3
  const g = c.getContext('2d')
  g.scale(3, 3)
  function sample(n, u, v, width, height, a, b, dw = width, dh = height) {
    const [left, top] = streets[n]
    g.drawImage(
      images['street' + n],
      (u - left) * 3,
      (v - top) * 3,
      width * 3,
      height * 3,
      a - x,
      b - y,
      dw,
      dh,
    )
  }
  sample(frame, x, y, w, h, x, y)
  for (const [
    a,
    b,
    dw,
    dh,
    u,
    v,
    n = frame,
    sw = dw,
    sh = dh,
    fade = 8,
  ] of patches) {
    if (!fade) {
      sample(n, u, v, sw, sh, a, b, dw, dh)
      continue
    }
    const patch = document.createElement('canvas')
    patch.width = (dw + 2 * fade) * 3
    patch.height = (dh + 2 * fade) * 3
    const ctx = patch.getContext('2d')
    const [left, top] = streets[n]
    ctx.drawImage(
      images['street' + n],
      (u - left - (fade * sw) / dw) * 3,
      (v - top - (fade * sh) / dh) * 3,
      (patch.width * sw) / dw,
      (patch.height * sh) / dh,
      0,
      0,
      patch.width,
      patch.height,
    )
    ctx.globalCompositeOperation = 'destination-in'
    for (const vertical of [false, true]) {
      const alpha = ctx.createLinearGradient(
        0,
        0,
        vertical ? 0 : patch.width,
        vertical ? patch.height : 0,
      )
      const stop = (fade * 3) / (vertical ? patch.height : patch.width)
      alpha.addColorStop(0, '#0000')
      alpha.addColorStop(stop, '#000')
      alpha.addColorStop(1 - stop, '#000')
      alpha.addColorStop(1, '#0000')
      ctx.fillStyle = alpha
      ctx.fillRect(0, 0, patch.width, patch.height)
    }
    g.drawImage(patch, a - x - fade, b - y - fade, dw + 2 * fade, dh + 2 * fade)
  }
  return c
}

function join(first, second) {
  const c = document.createElement('canvas')
  c.width = 1800
  c.height = 300
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(770, 0, 1030, 0)
  grad.addColorStop(0, '#000')
  grad.addColorStop(1, '#0000')
  g.drawImage(first, 0, 0, 1030, 300)
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = grad
  g.fillRect(0, 0, 1800, 300)
  g.globalCompositeOperation = 'destination-over'
  g.drawImage(second, 770, 0, 1030, 300)
  return c
}

function junction(img, left, top, right, bottom) {
  // Split at the actual curb lines so the four crosswalks match the physics grid.
  const pad = 52
  const c = document.createElement('canvas')
  c.width = (RX + pad) * 4
  c.height = (RY + pad) * 4
  const g = c.getContext('2d')
  g.scale(2, 2)
  const sx = [0, left * 3, right * 3, img.width],
    sy = [0, top * 3, bottom * 3, img.height]
  const u = [0, pad, pad + 2 * RX, 2 * (pad + RX)],
    v = [0, pad, pad + 2 * RY, 2 * (pad + RY)]
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      if (i !== 1 && j !== 1) continue
      g.drawImage(
        img,
        sx[i],
        sy[j],
        sx[i + 1] - sx[i],
        sy[j + 1] - sy[j],
        u[i],
        v[j],
        u[i + 1] - u[i],
        v[j + 1] - v[j],
      )
    }
  g.globalCompositeOperation = 'destination-in'
  for (const horizontal of [false, true]) {
    const len = (horizontal ? RX : RY) * 2 + pad * 2
    const grad = g.createLinearGradient(
      0,
      0,
      horizontal ? len : 0,
      horizontal ? 0 : len,
    )
    grad.addColorStop(0, '#0000')
    grad.addColorStop(12 / len, '#000')
    grad.addColorStop(1 - 12 / len, '#000')
    grad.addColorStop(1, '#0000')
    g.fillStyle = grad
    g.fillRect(0, 0, c.width / 2, c.height / 2)
  }
  return c
}
export class Roads {
  constructor(images) {
    const cut = (...args) => texture(images, ...args)
    const bright = cut(37, 573, 56, 253, 257, [
      [619, 157, 76, 47, 669, 201, 37, 59, 39, 14],
      [720, 119, 43, 23, 691, 136, 37, 33, 20, 3],
      [718, 103, 43, 16, 676, 103, 37, 43, 16, 0],
      [573, 123, 48, 125, 765, 135, 37, 55, 110, 0],
      [621, 249, 142, 63, 620, 60, 37, 141, 59, 0],
      [716, 249, 47, 63, 667, 60, 37, 47, 59, 0],
      [716, 60, 47, 58, 667, 60, 37, 47, 58, 0],
      [761, 119, 65, 21, 764, 182, 37, 62, 21, 0],
    ])
    const dark = cut(42, 542, 439, 252, 164, [
      [626, 438, 21, 24, 654, 438],
      [777, 474, 18, 33, 766, 508],
      [592, 438, 66, 8, 601, 231, 41],
      [731, 479, 57, 25, 731, 530],
    ])
    this.cross = [
      junction(bright, 48, 64, 190, 195),
      junction(dark, 52, 42, 195, 121),
    ]
    this.avenue = [
      cut(36, 643, 345, 82, 232),
      cut(40, 627, 280, 92, 361, [
        [627, 338, 22, 52, 627, 396],
        [689, 285, 30, 51, 689, 355],
        [687, 451, 32, 68, 687, 540],
        [684, 605, 35, 38, 684, 560],
      ]),
      cut(32, 676, 12, 95, 368, [
        [716, 12, 55, 83, 716, 257],
        [737, 112, 34, 79, 737, 208],
        [691, 203, 36, 64, 691, 123],
      ]),
      cut(42, 618, 69, 82, 367, [
        [633, 183, 25, 58, 633, 101],
        [628, 388, 31, 48, 628, 303],
      ]),
    ]
    const west = cut(32, 151, 438, 343, 81, [
      [151, 438, 78, 21, 364, 438],
      [151, 500, 102, 19, 364, 500],
      [308, 461, 53, 22, 242, 461, 32, 49, 22, 10],
      [406, 456, 49, 30, 366, 456, 32, 32, 30, 12],
    ])
    // The taxis move between keys 37 and 38. Reproject the clear lane
    // from the adjacent key wherever the other one is obstructed.
    const east = cut(37, 875, 119, 346, 129, [
      [887, 158, 55, 24, 947, 158, 37, 62, 24, 5],
      [1049, 130, 54, 30, 1045, 335, 38, 54, 30, 8],
      [1101, 183, 57, 23, 1098, 388, 38, 57, 23, 6],
      [1139, 205, 49, 21, 1186, 205, 37, 36, 21, 5],
    ])
    const broadway = cut(38, 875, 324, 346, 134, [
      [887, 363, 55, 23, 947, 363, 38, 62, 23, 6],
      [947, 332, 51, 26, 951, 127, 37, 51, 26, 6],
      [1164, 389, 60, 24, 1167, 184, 37, 52, 24, 4],
      [1179, 411, 45, 21, 1187, 206, 37, 33, 21, 4],
    ])
    this.street = [join(west, broadway), join(east, west), join(broadway, east)]
    // Contact shadows along the kerbs soften the joint at the sidewalk.
    for (const canvas of [...this.avenue, ...this.street]) {
      const ctx = canvas.getContext('2d')
      const w = canvas.width,
        h = canvas.height
      const shade = ctx.createLinearGradient(0, 0, w < h ? w : 0, w < h ? 0 : h)
      shade.addColorStop(0, '#09081599')
      shade.addColorStop(0.025, '#09081547')
      shade.addColorStop(0.095, '#09081500')
      shade.addColorStop(0.905, '#09081500')
      shade.addColorStop(0.975, '#09081547')
      shade.addColorStop(1, '#09081599')
      ctx.resetTransform()
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, w, h)
    }
  }
  draw(g, i, j, n) {
    const x = i * W,
      y = j * H
    g.drawImage(
      this.avenue[
        i === 2 && j >= 4 && j < 9 ? [1, 0, 1, 2, 0][j - 4] : (n + 2) % 4
      ],
      x - RX - 0.5,
      y + RY + 32,
      2 * RX + 1,
      H - 2 * RY - 64,
    )
    g.drawImage(
      this.street[n % 3],
      x + RX + 32,
      y - RY - 0.5,
      W - 2 * RX - 64,
      2 * RY + 1,
    )
  }
  diagonal(g, j, time) {
    if (j < parkSouth || j >= ROWS) return
    const slope = slopeAt(j * H)
    const x = diagonalX(j * H),
      y = j * H
    const r = half * Math.hypot(1, slope)
    g.save()
    g.translate(x, y)
    g.transform(1, 0, slope, 1, 0, 0)
    if (drives(j)) {
      g.drawImage(this.avenue[j % 2 ? 3 : 1], -r, RY - 1, r * 2, H - 2 * RY + 2)
    }
    const before = drives(j - 1),
      after = drives(j)
    if (before || after) {
      const cross = this.cross[Math.abs(j % 2)]
      // Only carry the crosswalk into the side that actually has lanes.
      const top = before ? 0 : 104,
        bottom = after ? cross.height : cross.height - 104
      g.drawImage(
        cross,
        0,
        top,
        cross.width,
        bottom - top,
        -r - 41,
        -RY - (before ? 52 : 0),
        r * 2 + 82,
        (bottom - top) / 2,
      )
      if (!before || !after) {
        const d = before ? 1 : -1
        for (let k = -r; k < r; k += 11) {
          g.fillStyle = '#160f17'
          g.fillRect(k, d * (RY + 4), 4, 5)
          g.fillStyle = '#ffcb95'
          g.fillRect(k, d * (RY + 4), 4, 1.5)
        }
      }
      const red = broadwayRed(time, j)
      if (j === north || j === south) {
        const dir = j === north ? 1 : -1
        g.save()
        g.scale(dir, dir)
        // Incoming lane only. Paint the arrow in the same skewed
        // road coordinates as the photographed asphalt and crosswalk.
        g.fillStyle = '#fffbeb99'
        g.fillRect(-53, -132, 54, 3)
        g.lineWidth = 3.8
        g.strokeStyle = '#fffbeb88'
        g.beginPath()
        g.moveTo(-18, -222)
        g.lineTo(-18, -201)
        g.quadraticCurveTo(-18, -192, -27, -192)
        g.lineTo(-36, -192)
        g.stroke()
        g.beginPath()
        g.moveTo(-44, -192)
        g.lineTo(-32, -198)
        g.lineTo(-32, -186)
        g.closePath()
        g.fill()
        g.restore()
      }
      for (const d of [-1, 1]) {
        if ((d < 0 && before) || (d > 0 && after))
          signal(g, d * (r + 3), d * (RY + 3), red)
        signal(g, -d * (r + 3), d * (RY + 3), !red)
      }
    }
    g.restore()
  }
  crossing(g, i, j, n) {
    const img = this.cross[n % 2]
    g.drawImage(
      img,
      i * W - img.width / 4,
      j * H - img.height / 4,
      img.width / 2,
      img.height / 2,
    )
  }
}

// The two approaches have opposite phases. Keep the lenses legible
// beside the billboards, with a soft reflection on the pavement.
function signal(g, x, y, red) {
  const tint = red ? '#ff3b19' : '#22ffb3'
  g.save()
  g.translate(x, y)
  g.fillStyle = '#0c0d15'
  g.beginPath()
  g.roundRect(-3.3, -5.5, 6.6, 11, 1.4)
  g.fill()
  const h = red ? -2.2 : 2.2
  g.globalCompositeOperation = 'lighter'
  const v = g.createRadialGradient(0, h, 1, 0, h, 19)
  v.addColorStop(0, tint + 'e8')
  v.addColorStop(1, tint + '00')
  g.fillStyle = v
  g.fillRect(-19, h - 19, 38, 38)
  g.fillStyle = tint
  g.fillRect(-1.9, h - 1.9, 3.8, 3.8)
  g.restore()
}
