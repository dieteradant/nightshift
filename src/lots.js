import { localItems, visible, scrapPlots } from './island.js'
import {
  W,
  H,
  drives,
  diagonalX,
  half,
  slopeAt,
  besidePark,
} from './broadway.js'
// Photos are arranged about the avenue centreline. Each plan is a convex
// footprint in the same map units as the car, with approximate floor count.
// The wide gaps on blocks 6–10 leave the pedestrian plazas exposed.
export const plans = [
  [
    [-690, 107, 286, 481, 12],
    [-391, 103, 261, 223, 18],
    [-389, 338, 242, 250, 10],
    [141, 96, 349, 496, 14],
  ],
  [
    [-690, 113, 479, 471, 11],
    [-202, 110, 80, 453, 6],
    [129, 98, 352, 498, 17],
  ],
  [
    [-684, 114, 315, 467, 16],
    [-352, 102, 198, 486, 12],
    [138, 121, 343, 234, 10],
    [119, 369, 367, 227, 14],
  ],
  [
    [-683, 86, 250, 441, 17],
    [-390, 101, 241, 430, 12],
    [125, 92, 357, 382, 16],
    [123, 510, 361, 85, 5],
  ],
  [
    [-692, 107, 287, 493, 9],
    [-389, 108, 239, 237, 7],
    [-369, 368, 211, 228, 13],
    [141, 118, 339, 428, 12],
  ],
  // The last two numbers are offsets of the bottom left and right
  // corners. They give Broadway its sloping outer walls and wedge lots.
  [
    [-682, 112, 159, 478, 9, 0, 85],
    [-404, 115, 258, 451, 10, 106, 0],
    [141, 104, 319, 204, 8],
  ],
  [
    [-682, 122, 142, 462, 11, 0, 115],
    [154, 116, 317, 465, 12],
  ],
  [
    [-685, 122, 302, 469, 13, 0, 132],
    [146, 119, 276, 457, 10],
  ],
  [
    [-685, 144, 505, 426, 12],
    [198, 126, 287, 456, 11, 113, 0],
  ],
  [
    [-682, 113, 531, 470, 11],
    [329, 113, 167, 461, 10, 66, 0],
  ],
  [
    [-686, 115, 462, 477, 14],
    [157, 108, 60, 99, 4],
    [174, 237, 91, 340, 9, 15, 78],
  ],
  [
    [-660, 102, 493, 480, 19],
    [139, 97, 348, 489, 8],
  ],
  [
    [-669, 133, 303, 456, 10],
    [-344, 106, 210, 481, 15],
    [142, 122, 341, 216, 7],
    [114, 355, 374, 223, 13],
  ],
  [
    [-683, 128, 376, 468, 14],
    [-280, 152, 146, 431, 10],
    [155, 110, 323, 247, 11],
    [144, 372, 346, 216, 17],
  ],
]
// Cut the two sides of a block back from the diagonal curb. This keeps
// 3D geometry aligned with the actual drivable space even between columns.
export function approachPlan(n, i, j) {
  if (i === 0) return plans[n].filter(([x]) => x > 0)
  if (i === 4) return besidePark(j) ? [] : plans[n].filter(([x]) => x < 0)
  if (besidePark(j) && i >= 1 && i <= 4) {
    return plans[n].filter(([x]) => (i === 1 && x < 0) || (i === 4 && x > 0))
  }
  const slope = slopeAt(j * H)
  const center = diagonalX((j + 0.5) * H) - i * W
  const gap = half + 46
  const left = center < 0 ? -681 : 137,
    right = center < 0 ? -137 : 479
  if (!drives(j) || center < left - 160 || center > right + 160) return null
  const lots = plans[n].filter(([x]) => Math.sign(x) !== Math.sign(center))
  const top = center - slope * 230,
    bottom = center + slope * 230
  const a = Math.min(right, top - gap),
    b = Math.min(right, bottom - gap)
  const c = Math.max(left, top + gap),
    d = Math.max(left, bottom + gap)
  if (a - left > 52) lots.push([left, 120, a - left, 460, 10, 0, b - a])
  if (right - d > 62) {
    const depth = n === 5 ? 382 : 460
    lots.push([c, 120, right - c, depth, 11, ((d - c) * depth) / 460, 0])
  }
  return lots
}
export function blockIndex(i, j) {
  if (i === 2 && j >= 3 && j <= 8) return j + 2
  const outer = [13, 12, 4, 11, 3, 2, 1, 0, 4, 12, 3, 11]
  return outer[
    (((j + 5 * (i - 2)) % outer.length) + outer.length) % outer.length
  ]
}

export function outline(x, y, w, h, cut) {
  return cut
    ? [
        [x + cut, y],
        [x + w - cut, y],
        [x + w, y + cut],
        [x + w, y + h - cut],
        [x + w - cut, y + h],
        [x + cut, y + h],
        [x, y + h - cut],
        [x, y + cut],
      ]
    : [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ]
}

// Cache the street-level polygons, including the corner cuts and the
// slant applied to the mesh on either side of Broadway.
const blocks = new Map()
function walls(i, j) {
  const key = 100 * i + j
  if (!blocks.has(key)) {
    const n = blockIndex(i, j)
    const lots = approachPlan(n, i, j) ?? plans[n]
    blocks.set(
      key,
      lots.map(([x, y, w, h, , left = 0, right = 0]) => {
        const points = outline(x, y, w, h, Math.min(16, w * 0.09)).map(
          ([a, b]) => {
            const offset = left + ((right - left) * (a - x)) / w
            return [i * W + a + (offset * (b - y)) / h, j * H + b]
          },
        )
        const faces = points.map(([a, b], k) => {
          const [c, d] = points[(k + 1) % points.length]
          const len = Math.hypot(c - a, d - b)
          return [a, b, (d - b) / len, (a - c) / len]
        })
        return { points, faces }
      }),
    )
  }
  return blocks.get(key)
}

// Separating axes of the lot and the rotated vehicle. The smallest
// overlap gives a wall normal for sliding, including along bevels.
export function wallContact(p, radius, halfLength) {
  const ux = Math.cos(p.a || 0),
    uy = Math.sin(p.a || 0)
  const i = Math.floor((p.x + 701) / W),
    j = Math.floor(p.y / H)
  let contact
  const candidates = localItems(p, 'lots').filter(
    (q) =>
      Math.abs(q.cx - p.x) <= q.rx + 32 && Math.abs(q.cy - p.y) <= q.ry + 32,
  )
  if (j >= -34 && j < 11)
    for (let col = Math.max(0, i - 1); col <= Math.min(4, i + 1); col++) {
      if (p.x < col * W - 735 || p.x > col * W + 535) continue
      candidates.push(...walls(col, j))
    }
  for (const plot of scrapPlots) {
    if (Math.abs(plot.x - p.x) < 235 && Math.abs(plot.y - p.y) < 235)
      candidates.push(...plot.barriers)
  }
  nextLot: for (const { faces, points } of candidates) {
    let depth = Infinity,
      nx,
      ny
    for (const [a, b, x, y] of faces) {
      const reach =
        radius * Math.abs(x * ux + y * uy) +
        halfLength * Math.abs(y * ux - x * uy)
      const overlap = reach - (p.x - a) * x - (p.y - b) * y
      if (overlap < 1e-6) continue nextLot
      if (overlap < depth) {
        depth = overlap
        nx = x
        ny = y
      }
    }
    for (const [x, y, size] of [
      [ux, uy, radius],
      [-uy, ux, halfLength],
    ]) {
      let lo = Infinity,
        hi = -Infinity
      for (const [a, b] of points) {
        const d = (a - p.x) * x + (b - p.y) * y
        lo = Math.min(lo, d)
        hi = Math.max(hi, d)
      }
      if (lo >= size - 1e-6 || hi <= -size + 1e-6) continue nextLot
      if (size - lo < depth) {
        depth = size - lo
        nx = -x
        ny = -y
      }
      if (size + hi < depth) {
        depth = size + hi
        nx = x
        ny = y
      }
    }
    if (!contact || depth > contact.depth) contact = { depth, nx, ny }
  }
  return contact
}

// Clip the sight segment to the inside of a convex building footprint.
// Use the same outward normals as wallContact, including diagonal facades.
function crosses(faces, from, dx, dy) {
  let near = 0,
    far = 1
  for (const [x, y, nx, ny] of faces) {
    const side = (from.x - x) * nx + (from.y - y) * ny
    const travel = dx * nx + dy * ny
    if (Math.abs(travel) < 1e-8) {
      if (side >= 0) return false
    } else if (travel < 0) near = Math.max(near, -side / travel)
    else far = Math.min(far, -side / travel)
    if (near >= far) return false
  }
  return true
}
export function obstructed(from, to) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const view = {
    x: from.x + dx / 2,
    y: from.y + dy / 2,
    w: Math.abs(dx),
    h: Math.abs(dy),
  }
  for (const lot of visible(view, 'lots'))
    if (crosses(lot.faces, from, dx, dy)) return true
  const left = Math.max(0, Math.ceil((Math.min(from.x, to.x) - 535) / W))
  const right = Math.min(4, Math.floor((Math.max(from.x, to.x) + 735) / W))
  const top = Math.max(-34, Math.floor(Math.min(from.y, to.y) / H))
  const bottom = Math.min(10, Math.floor(Math.max(from.y, to.y) / H))
  for (let i = left; i <= right; i++)
    for (let j = top; j <= bottom; j++) {
      for (const lot of walls(i, j))
        if (crosses(lot.faces, from, dx, dy)) return true
    }
  return false
}
