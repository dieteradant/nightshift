import { surveyedHeight } from './survey.js'
import { random } from './random.js'
import { materials } from './facades.js'
import { deckMesh } from './bridge.js'
import { span, gap, visible } from './island.js'

// Generate only the roofs in camera range. Everything uses the same
// street-level outline as collision detection, including angled blocks.
function build(lot) {
  const rng = random((lot.id + 1) * 71523)
  const vertices = [],
    n = Math.floor(rng() * 14),
    profile = materials(n, lot.id % 2 ? 1 : -1)
  const count = lot.points.length
  const cx = lot.points.reduce((a, b) => a + b[0], 0) / count,
    cy = lot.points.reduce((a, b) => a + b[1], 0) / count
  const color = [
    [0.98, 0.49, 0.21],
    [0.22, 0.7, 1],
    [0.62, 0.39, 1],
    [0.94, 0.76, 0.52],
    [0.95, 0.32, 0.23],
  ][lot.id % 5]
  const tone = 0.105 + rng() * 0.093
  const roof =
    lot.id % 6 === 1
      ? [tone * 1.35, tone * 0.9, tone * 0.78]
      : [tone, tone * 1.04, tone * 1.2]
  const steel = [0.28, 0.29, 0.32]
  // Different floor heights distinguish apartments and office towers.
  const top = lot.floors * (lot.floors < 7 ? 21 : 18 + (lot.id % 5))

  const base = surveyedHeight(cx, cy)
  const emit = (p, h, u, v, mat, layer, shade, tint) =>
    vertices.push(...p, h + base, u, v, mat, layer, shade, ...tint)
  const ring = (s) =>
    lot.points.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s])
  function slab(points, z, h, kind, tint, layer = 0, cap = 5) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length]
      const len = Math.hypot(a[0] - b[0], a[1] - b[1])
      const bright = 0.88 + (0.16 * (a[0] - b[0])) / len
      const span = Math.min(0.99, len / (z ? 225 : 176))
      const u = (1 - span) * rng()
      if (z === 0) {
        for (const k of [0, 1, 2, 0, 2, 3])
          emit(
            k === 0 || k === 3 ? a : b,
            k < 2 ? -base - 8 : -5,
            0,
            0,
            5,
            0,
            1,
            [0.19, 0.18, 0.19],
          )
      }
      const wall = kind === 1 ? tint : tint.map((v) => v * bright * 0.66)
      for (const k of [0, 1, 2, 0, 2, 3])
        emit(
          k === 0 || k === 3 ? a : b,
          k < 2 ? z || -5 : h,
          k === 0 || k === 3 ? u + span : u,
          k < 2 ? 1 : 0,
          kind === 1 && !z ? 0.75 : kind,
          layer,
          bright,
          wall,
        )
      if (cap === 0) {
        const f = lot.faces[0]
        for (const p of [[cx, cy], a, b]) {
          const x = p[0] - cx,
            y = p[1] - cy
          emit(
            p,
            h,
            x * f[2] + y * f[3],
            x * f[3] - y * f[2],
            7,
            n,
            p === a || p === b ? 0 : 1,
            roof,
          )
        }
      }
    }
    if (cap !== 0)
      for (const i of [0, 1, 2, 0, 2, 3])
        emit(
          points[i],
          h,
          i === 1 || i === 2 ? 1 : 0,
          i > 1 ? 1 : 0,
          cap,
          lot.id % 30,
          1,
          tint,
        )
  }
  const levels = lot.floors > 13 ? 3 : lot.floors > 6 ? 2 : 1
  let z = 0,
    s = 1
  for (let k = 0; k < levels; k++) {
    const h = k === levels - 1 ? top : k === 0 ? 37 : top * 0.78
    slab(ring(s), z, h, 1, color, profile[k ? 0 : 1], 0)
    slab(ring(s + 0.008), h, h + 2.7, 5, steel, 0, 0)
    z = h + 2.8
    if (k !== levels - 1) s *= 0.74 + rng() * 0.15
  }
  function unit(x, y, w, d, h, mat, tint) {
    slab(
      [
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x, y + d],
      ],
      z,
      z + h,
      5,
      tint,
      0,
      mat,
    )
  }
  const room =
    Math.min(
      ...lot.faces.map(([x, y, dx, dy]) =>
        Math.abs((cx - x) * dx + (cy - y) * dy),
      ),
    ) * s
  if (lot.spire) {
    for (let j = 0; j < 5; j++) {
      const width = 34 - j * 5
      unit(
        cx - width / 2,
        cy - width / 2,
        width,
        width,
        7,
        5,
        j % 2 ? [0.39, 0.69, 0.95] : [0.86, 0.89, 0.97],
      )
      z += 7
    }
    unit(cx - 1, cy - 1, 2, 2, 19, 5, steel)
  } else if (room > 15) {
    const offset = room > 30 ? (rng() - 0.5) * room : 0
    const x = cx + offset,
      y = cy - room * 0.21
    const size = 12 + Math.floor(rng() * 6)
    unit(x - size / 2, y - size / 2, size, size, 6, 2, steel)
    if (room > 31) {
      unit(cx - 24, cy + 10, 47, 7, 3, 3, roof)
      if (lot.id % 3 === 0) {
        // Ribbed wood roof tank, three steel hoops and a conical metal top.
        const circle = (r) =>
          Array.from({ length: 14 }, (_, i) => [
            cx + r * Math.cos(i * 0.449),
            cy + 12 + r * Math.sin(i * 0.449),
          ])
        const rim = circle(12)
        const wood = [0.52, 0.33, 0.2]
        for (let j = 0; j < 14; j++) {
          const a = rim[j],
            b = rim[(j + 1) % 14]
          const tint = wood.map(
            (c) => c * (0.65 + 0.35 * Math.cos(j * 0.449 + 2)),
          )
          for (let i = 0; i < 4; i++) {
            const h = z + 4 + i * 5
            for (const k of [0, 1, 2, 0, 2, 3])
              emit(
                k === 0 || k === 3 ? a : b,
                k < 2 ? h : h + 5,
                0,
                0,
                5,
                0,
                1,
                tint,
              )
          }
          for (const p of [[cx, cy + 12], a, b])
            emit(
              p,
              p === a || p === b ? z + 24 : z + 30,
              0,
              0,
              5,
              0,
              1,
              tint.map((v) => 0.07 + v * 0.74),
            )
        }
      } else if (lot.id % 3 === 1) {
        for (let j = 0; j < 4; j++)
          unit(cx - 22 + j * 11, cy + 10, 9, 13, 5, 5, [0.41, 0.57, 0.65])
      } else unit(cx - 16, cy + 3, 28, 17, 11, 3, steel)
    }
    if (lot.floors > 13) {
      unit(cx - 1, cy - 1, 2, 2, 39, 5, steel)
      z += 39
      unit(cx - 2, cy - 2, 4, 4, 3, 4, [1, 0.08, 0.04])
    }
  }
  return new Float32Array(vertices)
}
export class Skyline {
  constructor(gl) {
    this.gl = gl
    this.cache = new Map()
  }
  // The bridge deck is painted in 2D. Only its depth goes in here.
  span(view, origin) {
    const gl = this.gl
    if (gap(view, span) >= Math.hypot(view.w, view.h) / 2 + 430) return
    if (!this.bridge) {
      const data = deckMesh()
      this.bridge = { buffer: gl.createBuffer(), count: data.length / 11 }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bridge.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    }
    gl.uniform2f(origin, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bridge.buffer)
    this.bind()
    gl.colorMask(false, false, false, false)
    gl.drawArrays(gl.TRIANGLES, 0, this.bridge.count)
    gl.colorMask(true, true, true, true)
  }
  // Reach past the frame far enough for shadows that fall into it.
  gather(view) {
    const gl = this.gl
    const active = new Set(visible(view, 'lots', 280))
    for (const lot of active) {
      if (this.cache.has(lot)) continue
      const mesh = build(lot)
      const item = { buffer: gl.createBuffer(), count: mesh.length / 11 }
      gl.bindBuffer(gl.ARRAY_BUFFER, item.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
      this.cache.set(lot, item)
    }
    for (const [lot, item] of this.cache)
      if (!active.has(lot)) {
        gl.deleteBuffer(item.buffer)
        this.cache.delete(lot)
      }
  }
  draw(origin) {
    const gl = this.gl
    gl.uniform2f(origin, 0, 0)
    for (const item of this.cache.values()) {
      gl.bindBuffer(gl.ARRAY_BUFFER, item.buffer)
      this.bind()
      gl.drawArrays(gl.TRIANGLES, 0, item.count)
    }
  }
}
