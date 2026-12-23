// Tire smoke, spray and exhaust. Purely visual: nothing here is saved or
// read by the simulation. Sprites are baked once and scaled when drawn.
const puffs = new Map()
function puff(color) {
  let canvas = puffs.get(color)
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const g = canvas.getContext('2d')
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    fade.addColorStop(0, color)
    fade.addColorStop(0.4, color + 'aa')
    fade.addColorStop(1, color + '00')
    g.fillStyle = fade
    g.fillRect(0, 0, 64, 64)
    puffs.set(color, canvas)
  }
  return canvas
}
const limit = 260
export const slip = (p) =>
  Math.abs((p.vx || 0) * Math.cos(p.a) + (p.vy || 0) * Math.sin(p.a))

export class Particles {
  constructor(random = Math.random) {
    this.random = random
    this.list = []
    this.due = new WeakMap()
  }
  clear() {
    this.list.length = 0
  }
  add(p, back, side, options) {
    if (this.list.length >= limit) this.list.shift()
    const s = Math.sin(p.a),
      c = Math.cos(p.a),
      r = this.random
    const { drift = 0, spread = 14, carry = 0.12 } = options
    this.list.push({
      x: p.x - s * back + c * side + (r() - 0.5) * 5,
      y: p.y + c * back + s * side + (r() - 0.5) * 5,
      vx: (p.vx || 0) * carry - s * drift + (r() - 0.5) * spread,
      vy: (p.vy || 0) * carry + c * drift + (r() - 0.5) * spread,
      age: 0,
      ...options,
    })
  }
  // Emit at a steady rate per second regardless of the display's refresh.
  emit(p, dt, wet, dense = 1) {
    if (p.onFoot || p.boat || p.deck || p.under || p.air > 3 || p.damage >= 100)
      return
    const speed = p.speed || 0
    const sliding =
      speed > 55 && (slip(p) > 48 || (p.braking && speed > 120 && slip(p) > 16))
    const rate =
      (sliding ? 58 : 0) + (p.boosting ? 54 : 0) + (speed > 90 ? wet * 42 : 0)
    let due = (this.due.get(p) || 0) + rate * dt * dense
    while (due >= 1) {
      due--
      const side = this.random() < 0.5 ? -8 : 8
      let pick = this.random() * rate
      if (sliding && (pick -= 58) < 0)
        this.add(p, 17, side, {
          color: wet > 0.35 ? '#b9cfe6' : '#d5d3dc',
          life: wet > 0.35 ? 0.8 : 1.25,
          size: 9,
          grow: 34,
          alpha: 0.5,
        })
      else if (p.boosting && (pick -= 54) < 0)
        this.add(p, 27, side * 0.8, {
          color: this.random() < 0.3 ? '#e4fbff' : '#2a9dff',
          life: 0.3,
          size: 5,
          grow: 15,
          alpha: 0.62,
          drift: 110,
          carry: 0.55,
          light: true,
        })
      else
        this.add(p, 19, side * 1.15, {
          color: '#c3d9f2',
          life: 0.42,
          size: 4,
          grow: 25,
          alpha: 0.4 * wet,
          drift: 30,
          spread: 46,
        })
    }
    this.due.set(p, due)
  }
  burst(x, y, count = 9) {
    for (let i = 0; i < count; i++)
      this.add({ x, y, a: 0 }, 0, 0, {
        color: '#9a9aa8',
        life: 0.8,
        size: 8,
        grow: 32,
        alpha: 0.4,
        spread: 105,
      })
  }
  update(dt) {
    const drag = Math.exp(-dt * 2.4)
    this.list = this.list.filter((q) => (q.age += dt) < q.life)
    for (const q of this.list) {
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.vx *= drag
      q.vy *= drag
    }
  }
  draw(g, view) {
    if (!this.list.length) return
    g.save()
    for (const q of this.list) {
      const t = q.age / q.life,
        r = q.size + q.grow * t
      if (
        Math.abs(q.x - view.x) > view.w / 2 + r ||
        Math.abs(q.y - view.y) > view.h / 2 + r
      )
        continue
      g.globalCompositeOperation = q.light ? 'lighter' : 'source-over'
      g.globalAlpha = q.alpha * (1 - t) * Math.min(1, t * 9 + 0.25)
      g.drawImage(puff(q.color), q.x - r, q.y - r, 2 * r, 2 * r)
    }
    g.restore()
  }
}
