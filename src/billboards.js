import { random } from './random.js'
export const frameWidth = 192,
  frameHeight = 64,
  framesPerClip = 7,
  clipCount = 7

// Block, lot (west, Broadway wedge or east), face, extent along the
// wall, throw across the ground, playlist. The stagger is per display.
const marquee = 0,
  ticker = 1,
  chase = 2,
  bulbs = 3,
  sandwich = 4,
  ribbon = 5,
  ball = 6
export const panels = [
  [5, 'west', 2, 0.12, 0.93, 225, [chase, ticker, bulbs]],
  [5, 'wedge', 6, 0.03, 0.77, 208, [ribbon, ball, marquee]],
  [5, 'wedge', 2, 0.06, 0.87, 270, [ticker, bulbs, sandwich]],
  [5, 'wedge', 4, 0.02, 0.98, 292, [ball, chase, marquee]],
  [5, 'east', 6, 0.04, 0.95, 240, [marquee, ribbon, bulbs]],
  [6, 'west', 2, 0.08, 0.8, 360, [ticker, marquee, chase]],
  [6, 'east', 6, 0.02, 0.69, 288, [bulbs, ribbon, ticker]],
  [6, 'east', 0, 0.06, 0.91, 245, [marquee, ball, sandwich]],
  [7, 'west', 2, 0.25, 0.96, 422, [chase, ribbon, bulbs]],
  [7, 'east', 6, 0.13, 0.86, 283, [sandwich, marquee, ticker]],
  [8, 'west', 2, 0.1, 0.79, 305, [ticker, chase, marquee]],
  [8, 'east', 6, 0.05, 0.92, 385, [bulbs, ribbon, ball]],
  [9, 'west', 2, 0.02, 0.87, 282, [ribbon, ticker, bulbs]],
  [9, 'east', 6, 0.12, 0.87, 404, [marquee, ball, chase]],
  [10, 'west', 2, 0.17, 0.89, 335, [ball, chase, ribbon]],
  [10, 'east', 6, 0.04, 0.94, 290, [bulbs, marquee, ticker]],
].map(([block, lot, face, start, end, reach, clips], id) => ({
  block,
  lot,
  face,
  start,
  end,
  reach,
  clips,
  id,
}))

// Share one pair of source frames and one interpolation weight across
// WebGL and Canvas, including the dissolve between two different clips.
export function playback(time, out) {
  for (const { id, clips } of panels) {
    const t = time / (2.55 + 0.18 * (id % 5)) + ((id * 0.381966) % 1)
    const frame = (t % 1) * (framesPerClip + 1)
    const phase = Math.min(Math.floor(frame), framesPerClip - 1)
    const next = phase === framesPerClip - 1
    const progress = next ? (frame - phase) / 2 : frame - phase
    const i = Math.floor(t) % clips.length
    const a = clips[i] * framesPerClip + phase
    out[id * 3] = a
    out[id * 3 + 1] = next
      ? clips[(i + 1) % clips.length] * framesPerClip
      : a + 1
    out[id * 3 + 2] = next ? progress * progress * (3 - 2 * progress) : progress
  }
}

// The same roughness field stays fixed on the pavement for every frame, so
// work it out once: the screen texel each point mirrors, and how strongly
// it catches the wide pool of light and the broken reflection.
const glossWidth = 160,
  glossHeight = 144
export function roughness() {
  const size = glossWidth * glossHeight
  const texel = new Uint16Array(size),
    pool = new Float64Array(size),
    streak = new Float64Array(size)
  const rand = random(815)
  for (let y = 0; y < glossHeight; y++) {
    const v = y / glossHeight
    const jitter = (rand() - 0.5) * (1 + 5 * v)
    const fade = (1 - v) ** 1.35
    const band = 0.42 + 0.58 * rand()
    for (let x = 0; x < glossWidth; x++) {
      const u = (x / glossWidth - 0.5) * 2
      const sx = Math.max(
        0,
        Math.min(
          31,
          Math.floor(16 + u * (24 - 5 * v) + jitter + rand() * 2 - 1),
        ),
      )
      const sy = Math.max(0, Math.min(11, Math.floor(12 - 14 * v + rand() * 2)))
      const q = y * glossWidth + x
      texel[q] = (sy * 32 + sx) * 4
      pool[q] = fade * (1 - u * u) ** 3
      streak[q] =
        Math.exp(-5 * u * u) *
        band *
        (0.37 + rand() ** 3 * 1.13) *
        Math.sin(Math.PI * v) ** 0.8
    }
  }
  return { texel, pool, streak }
}
// Bake the pool of light and the mirrored reflection for each frame once.
function reflections(sheet) {
  const { texel, pool, streak } = roughness()
  const sample = document.createElement('canvas')
  sample.width = 32
  sample.height = 12
  const g = sample.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingQuality = 'high'
  return Array.from({ length: clipCount * framesPerClip }, (_, i) => {
    g.drawImage(
      sheet,
      0,
      i * frameHeight,
      frameWidth,
      frameHeight,
      0,
      0,
      32,
      12,
    )
    const pixels = g.getImageData(0, 0, 32, 12).data
    const light = [0, 0, 0]
    for (let p = 0; p < pixels.length; p += 4)
      for (let k = 0; k < 3; k++)
        light[k] += pixels[p + k] ** 2 / (32 * 12 * 255)
    const canvas = document.createElement('canvas')
    canvas.width = glossWidth
    canvas.height = glossHeight
    const ctx = canvas.getContext('2d')
    const image = ctx.createImageData(glossWidth, glossHeight)
    for (let q = 0; q < texel.length; q++) {
      const p = texel[q]
      for (let k = 0; k < 3; k++)
        image.data[q * 4 + k] =
          pool[q] * light[k] * 0.63 +
          streak[q] * (pixels[p + k] ** 2 / 255) * 0.46
      image.data[q * 4 + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
    return canvas
  })
}

export class Billboards {
  constructor(sheet) {
    this.sheet = sheet
    const paint = document.createElement('canvas')
    paint.width = 64
    paint.height = 144
    this.paint = paint.getContext('2d')
    this.frames = new Float32Array(panels.length * 3)
    this.lights = reflections(sheet)
    this.mounts = new Map()
  }
  mount(id, x, y, dx, dy) {
    const length = Math.hypot(dx, dy)
    this.mounts.set(id, {
      x: x + dx / 2,
      y: y + dy / 2,
      tx: dx / length,
      ty: dy / length,
      width: length * 1.85,
      reach: panels[id].reach,
    })
  }
  reflect(ctx, car, mask) {
    if (!this.visible) return
    const g = this.paint
    for (const [id, m] of this.mounts) {
      const dx = car.x - m.x,
        dy = car.y - m.y
      const distance = (dx * m.ty - dy * m.tx) / m.reach
      const along = -(dx * m.tx + dy * m.ty) / m.width
      if (distance <= 0 || distance >= 1.15 || Math.abs(along) > 0.55) continue
      g.clearRect(0, 0, 64, 144)
      const fade =
        Math.min(1, (1.15 - distance) * 1.46) *
        Math.min(1, (0.55 - Math.abs(along)) * 4)
      // Scroll a section of the actual display over the glass as the
      // vehicle passes. Its bright edge faces back toward the light.
      const u = Math.max(0, Math.min(0.64, 0.32 + along))
      g.save()
      g.translate(32, 72)
      g.rotate(Math.atan2(m.ty, m.tx) - car.a)
      g.scale(-1, 1)
      g.globalCompositeOperation = 'lighter'
      const mix = this.frames[id * 3 + 2]
      for (let k = 0; k < 2; k++) {
        const frame = this.frames[id * 3 + k]
        g.globalAlpha = fade * (k ? mix : 1 - mix)
        g.drawImage(
          this.sheet,
          u * frameWidth,
          frame * frameHeight + 1,
          frameWidth * 0.36,
          frameHeight - 2,
          -84,
          -80,
          168,
          160,
        )
      }
      g.globalCompositeOperation = 'destination-in'
      g.globalAlpha = 1
      const falloff = g.createLinearGradient(0, -37, 0, 37)
      falloff.addColorStop(0, '#0001')
      falloff.addColorStop(1, '#000')
      g.fillStyle = falloff
      g.fillRect(-85, -85, 170, 170)
      g.restore()
      g.save()
      g.globalCompositeOperation = 'destination-in'
      g.drawImage(mask, 0, 0)
      g.restore()
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(g.canvas, -32 / 3, -24, 64 / 3, 48)
      ctx.restore()
    }
  }
  draw(g, view, time) {
    this.tick = Math.floor(time * 30)
    playback(this.tick / 30, this.frames)
    this.visible = false
    for (const [id, { x, y, tx, ty, width, reach }] of this.mounts) {
      const r = Math.max(width * 0.5, reach)
      if (
        Math.abs(x - view.x) > view.w / 2 + r ||
        Math.abs(y - view.y) > view.h / 2 + r
      )
        continue
      this.visible = true
      g.save()
      // Sign U runs from the second corner back to the first.
      g.transform(-tx, -ty, ty, -tx, x, y)
      g.globalCompositeOperation = 'lighter'
      const a = this.frames[id * 3],
        b = this.frames[id * 3 + 1],
        mix = this.frames[id * 3 + 2]
      g.globalAlpha = 1 - mix
      g.drawImage(this.lights[a], -width / 2, 0, width, reach)
      g.globalAlpha = mix
      g.drawImage(this.lights[b], -width / 2, 0, width, reach)
      g.restore()
    }
  }
}
