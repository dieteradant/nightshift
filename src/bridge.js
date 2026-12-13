import {
  along,
  span,
  station,
  lateral,
  gap,
  piers,
  towers,
  deckHeight,
} from './island.js'
import { box, glow, line, surface } from './city.js'

import {cameraHeight,lean} from './camera.js'
const angle = span.a - Math.PI / 2
const len = span.len
function polygon(g, points, color) {
  g.beginPath()
  for (const q of points) g.lineTo(q.x, q.y)
  g.closePath()
  g.fillStyle = color
  g.fill()
}
function beam(g, a, b, tint, width) {
  line(g, a.x, a.y, b.x, b.y, tint, width)
}
function light(g, q, size, tint) {
  glow(g, q.x, q.y, size, tint, 0.67)
  box(g, q.x - 1.6, q.y - 1.6, 3.2, 3.2, '#fffada')
}
function pavement(city) {
  const b = surface(360, 222)
  b.drawImage(city.roads.street[0], 0, 0, 360, 222)
  box(b, 0, 0, 360, 222, '#21243959')
  b.translate(0, 111)
  for (const d of [-1, 1]) {
    box(b, 0, 93 * d - 17, 360, 34, '#56483f')
    for (let i = 0; i < 360; i += 9) box(b, i, 93 * d - 16, 1, 32, '#252127')
    for (const [offset, w, color] of [
      [106, 5, '#c7ae86'],
      [78, 4, '#938c83'],
      [73, 2, '#fff5d5'],
      [9, 2, '#f3bf52'],
    ])
      box(b, 0, d * offset - w / 2, 360, w, color)
    for (let i = 0; i < 360; i += 60) box(b, i, 41 * d, 30, 2, '#f6eedaca')
    for (let i = 0; i < 360; i += 120) {
      glow(b, i + 60, 85 * d, 59, '#ffc471', 0.46)
      box(b, i + 57, 84 * d, 6, 4, '#fff1c4')
    }
  }
  box(b, 0, -5, 360, 10, '#b3a78a')
  for (let x = 0; x < 360; x += 12) box(b, x, -4, 10, 8, '#79614d')
  return b.canvas
}

// Render the deck into the WebGL depth buffer before drawing nearby
// buildings. Street-level geometry behind the bridge stays underneath it.
export function deckMesh() {
  const vertices = []
  for (let a = 0; a < len; a += 40) {
    const b = Math.min(len, a + 40)
    for (const [t, d] of [
      [a, -111],
      [b, -111],
      [b, 111],
      [a, -111],
      [b, 111],
      [a, 111],
    ]) {
      const q = along(span, t, d)
      vertices.push(q.x, q.y, deckHeight(t), 0, 0, 5, 0, 1, 0, 0, 0)
    }
  }
  return new Float32Array(vertices)
}
export class Crossing {
  constructor(view, p) {
    this.p = p
    this.height = cameraHeight(p)
    const reach = Math.hypot(view.w, view.h) / 2 + 410
    this.start = Math.max(0, Math.floor((station(p) - reach) / 40) * 40)
    this.end = Math.min(len, station(p) + reach)
  }
  project(t, s, h = deckHeight(t)) {
    const pos = along(span, t, s),
      p = this.p,
      k = 1 / (1 - h / this.height)
    return { x: p.x + (pos.x - p.x) * k, y: p.y + (pos.y - p.y - lean * h) * k }
  }
  // Project all four walls, far faces first, then cap the support.
  pier(g, t, s, base, top, w, d, stone) {
    const ring = (h) =>
      [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
      ].map(([u, v]) => this.project(t + u, s + v, h))
    const a = ring(base),
      b = ring(top),
      faces = [0, 1, 2, 3]
    const eye = along(span, t, s)
    const dx = this.p.x - eye.x,
      dy = this.p.y + lean * this.height - eye.y
    const depth = [dx * span.dy - dy * span.dx, dx * span.dx + dy * span.dy]
    depth.push(-depth[0], -depth[1])
    for (const i of faces.sort((u, v) => depth[u] - depth[v])) {
      const j = (i + 1) % 4
      polygon(g, [a[i], a[j], b[j], b[i]], stone[i])
      beam(g, a[i], b[i], '#fff4bf54', 2)
      if (top - base > 40)
        for (let h = base + 12; h < top; h += 12) {
          const u = (h - base) / (top - base)
          const edge = (k) => ({
            x: a[k].x + (b[k].x - a[k].x) * u,
            y: a[k].y + (b[k].y - a[k].y) * u,
          })
          beam(g, edge(i), edge(j), '#0a0c145c', 1)
        }
    }
    polygon(g, b, stone[4])
  }
  shadow(g) {
    g.save()
    g.translate(span.x, span.y)
    g.rotate(angle)
    const shade = g.createLinearGradient(0, -153, 0, 180)
    for (const [v, c] of [
      [0, '#00031300'],
      [0.16, '#03051696'],
      [0.43, '#000414b8'],
      [0.86, '#04061585'],
      [1, '#06071500'],
    ])
      shade.addColorStop(v, c)
    box(g, 120, -153, len - 240, 333, shade)
    for (const t of piers) {
      box(g, t - 22, -28, 44, 56, '#141623', 5)
      for (const d of [-1, 1]) glow(g, t, 30 * d, 74, '#ff994a', 0.65)
    }
    for (const t of towers) {
      box(g, t - 61, -169, 122, 338, '#0c1820', 22)
      box(g, t - 55, -163, 110, 326, '#736959', 17)
      for (const d of [-1, 1]) glow(g, t, d * 156, 89, '#ffad45', 0.52)
    }
    g.restore()
  }
  // Use the local tangent plane for cars and markings on the sloping deck.
  place(g, t, s, draw) {
    const o = this.project(t, s),
      a = this.project(t + 1, s),
      b = this.project(t, s + 1)
    g.save()
    g.transform(a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y)
    draw()
    g.restore()
  }
  actor(g, c, draw) {
    this.place(g, station(c), lateral(c), () => {
      g.rotate(-angle)
      g.translate(-c.x, -c.y)
      draw()
    })
  }
  roadway(g, tile) {
    const steel = ['#272733', '#49474d', '#726454', '#57534c', '#b6a386']
    for (const t of piers) {
      if (t < this.start || t > this.end) continue
      const h = deckHeight(t)
      this.pier(g, t, 0, 0, h * 0.78, 17, 23, steel)
      this.pier(g, t, 0, h * 0.78, h, 18, 98, steel)
    }
    const granite = ['#534b46', '#6c5749', '#c69969', '#946649', '#efd5aa']
    for (const t of towers) {
      if (t < this.start || t > this.end) continue
      this.pier(g, t, 0, 0, deckHeight(t), 48, 145, granite)
    }
    for (let t = this.start; t < this.end; t += 40) {
      const u = Math.min(len, t + 40)
      for (const d of [-109, 109]) {
        const a = this.project(t, d),
          b = this.project(u, d)
        const c = this.project(u, d, Math.max(0, deckHeight(u) - 28)),
          e = this.project(t, d, Math.max(0, deckHeight(t) - 28))
        polygon(g, [a, b, c, e], '#312831')
        beam(g, c, e, '#bc8560', 3)
        beam(g, a, c, '#8e6245', 3)
        beam(g, b, e, '#77503c', 2)
      }
    }
    for (let t = this.start; t < this.end; t += 40) {
      const w = Math.min(len - t, 40)
      this.place(g, t + w / 2, 0, () =>
        g.drawImage(
          tile,
          t % 360,
          0,
          w,
          222,
          -w / 2 - 0.65,
          -111,
          w + 1.3,
          222,
        ),
      )
    }
    for (const side of [-1, 1]) {
      for (let t = this.start; t < this.end; t += 40) {
        const u = Math.min(len, t + 40),
          d = side * 108
        const a = this.project(t, d, deckHeight(t) + 11),
          b = this.project(u, d, deckHeight(u) + 11)
        beam(g, a, b, '#ddc697', 2.4)
        beam(g, a, this.project(t, d), '#f1c48b', 2)
        if (t % 120 === 0) {
          const q = this.project(t, d, deckHeight(t) + 40)
          beam(g, a, q, '#241e22', 4)
          beam(g, a, q, '#bfa67f', 1.5)
          light(g, q, 23, '#ffb554')
        }
      }
    }
  }
  // Tall, stepped masonry portals with paired pointed arches.
  portal(g, t) {
    const base = deckHeight(t)
    const granite = ['#584f46', '#90715a', '#b48d62', '#7c634d', '#dfc8a4']
    const stone = ['#948373', '#ba9e7a', '#d7b583', '#997b58', '#f4e3bf']
    for (const d of [-116, 0, 116]) {
      const w = d ? 18 : 7
      this.pier(g, t, d, base, base + 180, 31, w, granite)
      this.pier(g, t, d, base + 180, base + 198, 35, w + 4, stone)
      this.pier(g, t, d, base + 198, base + 212, 29, w, granite)
    }
    for (const d of [-1, 1]) {
      for (const face of [-31, 31]) {
        let prev
        for (let i = -12; i <= 12; i++) {
          const s = d * 53 + i * 4
          const h = base + 103 + 79 * Math.sqrt(1 - Math.abs(i / 12))
          const q = this.project(t + face, s, h)
          const top = this.project(t + face, s, base + 210)
          if (prev) {
            polygon(
              g,
              [prev.top, top, q, prev.q],
              face < 0 ? '#77614c' : '#af906d',
            )
            beam(g, prev.q, q, '#f4cb90', 4)
            beam(g, q, top, '#50372877', 1)
          }
          prev = { top, q }
        }
      }
    }
    this.pier(g, t, 0, base + 201, base + 211, 32, 115, stone)
    for (let i = -105; i <= 105; i += 14)
      beam(
        g,
        this.project(t - 32, i, base + 211),
        this.project(t + 32, i, base + 211),
        '#845f3f66',
        1,
      )
    for (const d of [-116, 0, 116]) {
      this.pier(g, t, d, base + 211, base + 226, 30, d ? 18 : 10, granite)
      light(g, this.project(t, d, base + 227), 21, '#ff4534')
    }
  }
  cables(g) {
    const anchors = [towers[0] - 1070, ...towers, towers[1] + 1070]
    for (const d of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const a = anchors[i],
          b = anchors[i + 1]
        if (b < this.start || a > this.end) continue
        const point = (u) => {
          const t = a + u * (b - a)
          const sag =
            i === 0 ? u * u : i === 2 ? (1 - u) ** 2 : (u * 2 - 1) ** 2
          return this.project(t, d * 109, deckHeight(t) + 23 + 200 * sag)
        }
        for (let j = 0; j < 44; j++) {
          const t = a + (j / 44) * (b - a),
            q = point(j / 44),
            next = point((j + 1) / 44)
          beam(g, q, this.project(t, d * 104), '#e1bd87b3', 1.6)
          beam(g, q, next, '#35231e', 6)
          beam(g, q, next, '#ffd899', 2.8)
          if (j % 2 === 0) light(g, q, 12, '#ffc268')
          if (i === 1 && (j < 14 || j > 30)) {
            const anchor = j < 14 ? a : b
            beam(
              g,
              this.project(anchor, d * 108, deckHeight(anchor) + 203),
              this.project(t, d * 94),
              '#ffdfaa91',
              1.3,
            )
          }
        }
      }
    for (const t of towers)
      if (t >= this.start && t <= this.end) this.portal(g, t)
  }
  draw(g, city, actors) {
    tile ??= pavement(city)
    const p = this.p
    // Composite as one layer so the cutaway reveals street traffic and boats
    // without erasing their lights or the shadow of the overhead structure.
    const layer = (overlay ??= surface(1, 1))
    const { width, height } = g.canvas
    if (layer.canvas.width !== width || layer.canvas.height !== height) {
      layer.canvas.width = width
      layer.canvas.height = height
    }
    layer.resetTransform()
    layer.clearRect(0, 0, width, height)
    layer.save()
    layer.setTransform(g.getTransform())
    this.roadway(layer, tile)
    actors(layer)
    // Keep the car or walker in sight as it passes behind an arch.
    if (p.deck) {
      const q = this.project(station(p), lateral(p))
      const clip = new Path2D()
      clip.rect(p.x - 6000, p.y - 6000, 12000, 12000)
      clip.moveTo(q.x + 43, q.y)
      clip.arc(q.x, q.y, 43, 0, Math.PI * 2)
      layer.clip(clip, 'evenodd')
    }
    this.cables(layer)
    const h = deckHeight(station(p))
    if (!p.deck && h > 0) {
      const hole = layer.createRadialGradient(p.x, p.y, 51, p.x, p.y, 164)
      hole.addColorStop(0, '#000')
      hole.addColorStop(0.38, '#000e')
      hole.addColorStop(1, '#0000')
      layer.globalCompositeOperation = 'destination-out'
      layer.globalAlpha = Math.min(1, h / 28)
      box(layer, p.x - 164, p.y - 164, 328, 328, hole)
    }
    layer.restore()
    g.save()
    g.resetTransform()
    g.drawImage(layer.canvas, 0, 0)
    g.restore()
  }
}
let tile, overlay
export function crossing(view, p) {
  if (gap(view, span) > Math.hypot(view.w, view.h) / 2 + 430) return
  return new Crossing(view, p)
}
