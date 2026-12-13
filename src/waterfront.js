import { signalAt, phaseAt } from './signals.js'
import streets from './streets.json' with { type: 'json' }
import { box, line, glow, surface } from './city.js'
import { along, visible, shores, greens, courtSize, squares } from './island.js'
import { places, docks, landing } from './places.js'
import { random } from './random.js'
const tau = Math.PI * 2
function pathOf(coords) {
  const p = new Path2D()
  for (let i = 0; i < coords.length; i += 2) p.lineTo(coords[i], coords[i + 1])
  p.closePath()
  return p
}
function disc(g, x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fill()
}
// World-aligned paths follow the setbacks in scripts/districts.py. Bake the
// ground once, including tree shadows, so the detail costs one fill per block.
function courtyardTile(g, trees) {
  const [w, h] = courtSize
  const b = surface(w * 3, h * 3)
  const rng = random(3125)
  const { width, height } = b.canvas
  box(b, 0, 0, width, height, '#716960')
  for (let i = 0; i < width; i += 18) line(b, i, 0, i, height, '#463f3e99')
  for (let j = 0; j < height; j += 18) line(b, 0, j, width, j, '#463f3e99')
  for (let x = 0; x < width; x += w)
    for (let y = 0; y < height; y += h) {
      box(b, x + 10, y + 10, w - 20, h - 20, '#a3987f', 13)
      box(b, x + 12, y + 12, w - 24, h - 24, '#1c2719', 12)
      box(
        b,
        x + 16,
        y + 16,
        w - 32,
        h - 32,
        rng() < 0.5 ? '#37462a' : '#303e25',
        10,
      )
      for (let i = 0; i < 130; i++)
        disc(
          b,
          x + 36 + rng() * (w - 72),
          y + 36 + rng() * (h - 72),
          4 + rng() * 16,
          i % 2 ? '#8a97451a' : '#0a1c0c2e',
        )
      // Small paved seating areas along each path.
      for (const dy of [18, h - 18]) {
        const u = x + w / 2 + rng() * 80 - 40
        box(b, u - 31, y + dy - 9, 62, 18, '#817765', 4)
        box(b, u - 15, y + dy - 3, 32, 8, '#251f1e', 2)
        box(b, u - 15, y + dy - 4, 30, 5, '#aa7445', 1)
        glow(b, u - 23, y + dy, 64, '#ffd183', 0.52)
        disc(b, u - 23, y + dy, 3, '#fff0c4')
      }
      for (let i = 0; i < 13; i++) {
        const size = 54 + 46 * rng()
        const a = i < 6 ? 48 + rng() * (w - 96) : i % 2 ? 52 : w - 52
        const d = i < 6 ? (i % 2 ? 48 : h - 48) : 50 + rng() * (h - 100)
        b.drawImage(
          trees[Math.floor(rng() * trees.length)],
          x + a - size / 2,
          y + d - size / 2,
          size,
          size,
        )
      }
    }
  for (let i = 0; i < 54000; i++)
    box(
      b,
      rng() * width,
      rng() * height,
      2,
      2,
      i % 2 ? '#d8c98623' : '#080a1561',
    )
  return g.createPattern(b.canvas, 'repeat')
}
let water, land, parks, lawns
function waterTile(g) {
  const c = document.createElement('canvas')
  c.width = c.height = 640
  const b = c.getContext('2d'),
    rng = random(775)
  const grad = b.createLinearGradient(0, 0, 0, 640)
  grad.addColorStop(0, '#071c30')
  grad.addColorStop(0.48, '#0d2b40')
  grad.addColorStop(1, '#071c30')
  b.fillStyle = grad
  b.fillRect(0, 0, 640, 640)
  for (let i = 0; i < 24000; i++) {
    const x = rng() * 640,
      y = rng() * 640,
      l = 3 + rng() ** 4 * 43
    for (const u of x > 590 ? [x, x - 640] : [x])
      line(
        b,
        u,
        y,
        u + l,
        y + Math.sin(y * 0.093) * l * 0.06,
        i % 2 ? '#57a6b720' : '#01091555',
        0.3 + rng() * 1.3,
      )
  }
  return g.createPattern(c, 'repeat')
}
export function boat(
  g,
  x,
  y,
  a,
  time,
  speed = 0,
  paint = '#ef6741',
  ferry = false,
) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  if (ferry) g.scale(1.7, 2.1)
  if (speed > 10) {
    for (let d of [-1, 1])
      for (let i = 0; i < 42; i++) {
        const v = (i * 4 + time * 125) % 168
        const w = Math.min(1, speed / 150)
        line(
          g,
          d * (10 + v * 0.27 + Math.sin(v * 0.2) * 2),
          14 + v * w,
          d * (14 + v * 0.27),
          21 + v * w,
          '#b3f4ff4a',
          2,
        )
        box(g, Math.sin(v * 4) * 7, 25 + v * w * 0.77, 4, 3, '#dafff86b')
      }
  }
  g.rotate(Math.sin(time * 1.6 + x * 0.001) * 0.018)
  const hull = new Path2D('M0 -37 Q21 -13 13 29 L-13 29 Q-21 -13 0 -37Z')
  g.shadowBlur = 11
  g.shadowColor = '#030a17'
  g.fillStyle = '#efe4cb'
  g.fill(hull)
  g.shadowBlur = 0
  g.lineWidth = 2
  g.strokeStyle = paint
  g.stroke(hull)
  box(g, -11, -13, 22, 36, '#14283d', 6)
  box(g, -9, -5, 18, 16, paint, 3)
  box(g, -7, -3, 14, 9, '#ffefe1', 2)
  box(g, -8, 15, 16, 5, '#b6c6d5', 2)
  for (let d of [-1, 1]) {
    box(g, d * 5 - 3, 26, 6, 8, '#1c2433', 2)
    glow(g, d * 12, -8, 18, d < 0 ? '#ff3e47' : '#23ffbe', 0.75)
  }
  glow(g, 0, -29, 22, '#fff9c7', 0.56)
  g.restore()
}
// The network has one continuous pavement, with a hole for each block.
// Keep complete rings so the winding rule still works inside wide junctions.
let boundaries, asphalt, tints, pavement
function streetSurface(g, view, city) {
  if (!boundaries) {
    boundaries = streets.rings.map((coords) => {
      let left = Infinity,
        top = Infinity,
        right = -Infinity,
        bottom = -Infinity
      for (let i = 0; i < coords.length; i += 2) {
        left = Math.min(left, coords[i])
        right = Math.max(right, coords[i])
        top = Math.min(top, coords[i + 1])
        bottom = Math.max(bottom, coords[i + 1])
      }
      return { path: pathOf(coords), left, top, right, bottom }
    })
    // Mirror an unmarked strip of the flyover asphalt in both axes.
    // The texture stays in world coordinates through turns and crossings.
    const tile = surface(240, 560)
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        tile.setTransform(x, 0, 0, y, 120, 280)
        tile.drawImage(city.roads.avenue[0], 58, 60, 130, 550, 0, 0, 120, 280)
      }
    asphalt = g.createPattern(tile.canvas, 'repeat')
    // Feather the original colored street reflections into the common base.
    tints = city.roads.avenue.map((photo) => {
      const t = surface(160, 420)
      t.drawImage(photo, 0, 0, 160, 420)
      t.globalCompositeOperation = 'destination-in'
      for (const [w, h] of [
        [160, 0],
        [0, 420],
      ]) {
        const fade = t.createLinearGradient(0, 0, w, h)
        fade.addColorStop(0, '#0000')
        fade.addColorStop(0.25, '#000')
        fade.addColorStop(0.75, '#000')
        fade.addColorStop(1, '#0000')
        t.fillStyle = fade
        t.fillRect(0, 0, 160, 420)
      }
      return t.canvas
    })
  }
  const { x, y, w, h } = view
  const left = x - w / 2 - 40,
    top = y - h / 2 - 40
  const right = x + w / 2 + 40,
    bottom = y + h / 2 + 40
  if (
    !pavement ||
    left < pavement.left ||
    right > pavement.right ||
    top < pavement.top ||
    bottom > pavement.bottom
  ) {
    const path = new Path2D()
    pavement = {
      path,
      left: left - 400,
      right: right + 400,
      top: top - 400,
      bottom: bottom + 400,
    }
    for (const ring of boundaries)
      if (
        ring.left < pavement.right &&
        ring.right > pavement.left &&
        ring.top < pavement.bottom &&
        ring.bottom > pavement.top
      )
        path.addPath(ring.path)
  }
  const { path } = pavement
  g.save()
  g.lineJoin = 'round'
  for (const [width, color] of [
    [56, '#474550'],
    [48, '#56535d'],
    [7, '#282933'],
    [4, '#a49d93'],
  ]) {
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke(path)
  }
  g.fillStyle = asphalt
  g.fill(path)
  g.lineWidth = 9
  g.strokeStyle = '#08091a36'
  g.stroke(path)
  g.restore()
}

function markings(g, r, start, end, ends, sideOnly, time) {
  const { w } = r
  const length = end - start
  const count = Math.ceil(length / 490)
  g.globalAlpha = 0.46
  for (let i = 0; i < count; i++)
    g.drawImage(
      tints[r.id % 4],
      -w,
      -start - ((i + 1) * length) / count,
      2 * w,
      length / count,
    )
  g.globalAlpha = 1
  if (sideOnly) {
    for (let t = start + 5; t < end - 10; t += 37)
      box(g, sideOnly * w * 0.26 - 0.8, -t - 11, 1.6, 11, '#eee8d785')
    return
  }
  // Only stripe clear approaches. A bend in a street has no stop line.
  const crossings = length >= 96 ? ends : 0
  for (const side of [1, -1]) {
    if (!(crossings & (side > 0 ? 1 : 2))) continue
    const t = side > 0 ? start : end
    const n = Math.floor((2 * w - 5) / 8)
    for (let j = 0; j < n; j++)
      box(g, (j - (n - 1) / 2) * 8 - 2, -t - side * 12 - 10, 4, 20, '#f3eee48f')
    box(g, side > 0 ? -w + 4 : 3, -t - side * 29 - 1, w - 7, 2.4, '#fff5df9c')
    const signal = signalAt(r, -side)
    if (signal?.curb === t) {
      const u = -side * (w + 9),
        v = -t - side * 13
      const phase = phaseAt(signal, time)
      const active = phase === 'red' ? 1 : phase === 'amber' ? 0 : -1
      const color =
        active === 1 ? '#ff523b' : active === 0 ? '#ffc039' : '#83ffca'
      box(g, u - 5, v - 13, 10, 26, '#10131e', 3)
      for (let lamp = -1; lamp <= 1; lamp++) {
        const y = v + lamp * side * 8
        if (lamp === active) glow(g, u, y, 25, color, 0.93)
        disc(g, u, y, 3.2, lamp === active ? color : '#343643')
      }
    }
  }
  const from = start + (crossings & 1 ? 31 : 0)
  const to = end - (crossings & 2 ? 31 : 0)
  if (w >= 45)
    for (const d of [-1, 1])
      box(g, d * 1.9 - 0.7, -to, 1.4, to - from, '#f5bc5390')
  for (const offset of w >= 56 ? [-w / 2, w / 2] : w < 45 ? [0] : [])
    for (let i = from + 4; i < to - 10; i += 37)
      box(g, offset - 0.8, -i - 11, 1.6, 11, '#eee8d785')
}

// Pedestrian heads face the camera so the countdown is legible even
// on the skewed approaches near the Seaport.
function walkLights(g, view, time, groups) {
  if (!groups?.size) return
  g.save()
  g.lineCap = 'round'
  g.font = 'bold 13px monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const { path, start } of groups.values()) {
    const { r, d, light, clearAfter, center } = path
    if (
      Math.abs(center.x - view.x) > view.w / 2 + 100 ||
      Math.abs(center.y - view.y) > view.h / 2 + 100
    )
      continue
    const { x, y } = along(r, light.curb - 2 * d, -d * (r.w + 10))
    const remaining = start == null ? 0 : Math.max(0, clearAfter - time + start)
    box(g, x - 8, y - 8, 16, 18, '#060912aa', 3)
    box(g, x - 7.5, y - 9, 15, 17, '#171928', 2.5)
    box(g, x - 6.5, y - 8, 13, 15, '#070d14', 2)
    if (remaining > 2) {
      glow(g, x, y, 23, '#b4fff3', 0.46)
      const white = '#e1fff6'
      disc(g, x + 1, y - 5, 1.35, white)
      line(g, x + 0.5, y - 3, x - 1, y + 1, white, 2.4)
      line(g, x - 1, y + 1, x - 3.5, y + 5, white, 1.65)
      line(g, x - 1, y + 1, x + 2, y + 2, white, 1.6)
      line(g, x + 2, y + 2, x + 2.5, y + 5, white, 1.6)
      line(g, x, y - 2.5, x - 3, y - 2, white, 1.35)
      line(g, x - 3, y - 2, x - 4, y, white, 1.35)
      line(g, x + 1, y - 2, x + 3.5, y, white, 1.35)
    } else if (remaining) {
      glow(g, x, y, 18, '#ffb747', 0.34)
      g.fillStyle = '#ffcb70'
      g.fillText(Math.ceil(remaining), x, y)
    } else {
      const orange = '#ff7542'
      glow(g, x, y, 14, orange, 0.22)
      box(g, x - 3, y - 1, 6.6, 6, orange, 2)
      line(g, x - 1, y + 3, x - 4.5, y - 1, orange, 1.55)
      for (let j = 0; j < 4; j++) {
        const u = x - 2.6 + 1.9 * j
        line(g, u, y, u, y - 5 + Math.abs(1 - j), orange, 1.2)
      }
    }
  }
  g.restore()
}

export function drawIsland(g, view, time, city, p, crosswalks) {
  const { x, y, w, h } = view
  if (!water) {
    water = waterTile(g)
    land = shores.map(pathOf)
    parks = greens.map((coords) => {
      const xs = coords.filter((_, i) => i % 2 === 0),
        ys = coords.filter((_, i) => i % 2 === 1)
      return {
        path: pathOf(coords),
        left: Math.min(...xs),
        right: Math.max(...xs),
        top: Math.min(...ys),
        bottom: Math.max(...ys),
      }
    })
  }
  g.save()
  water.setTransform(
    new DOMMatrix().translate(Math.sin(time * 0.41) * 9, time * 3),
  )
  g.fillStyle = water
  g.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6)
  for (const path of land) {
    g.lineJoin = 'round'
    for (const [color, width] of [
      ['#3599b12e', 92],
      ['#37c4cb30', 30],
      ['#08131e', 14],
      ['#92919a', 5],
    ]) {
      g.strokeStyle = color
      g.lineWidth = width
      g.stroke(path)
    }
    g.fillStyle = '#292a32'
    g.fill(path)
    g.save()
    g.clip(path)
    g.lineWidth = 132
    g.strokeStyle = '#4b4a51'
    g.stroke(path)
    g.lineWidth = 95
    g.strokeStyle = '#32373c'
    g.stroke(path)
    g.lineWidth = 8
    g.strokeStyle = '#c6b796'
    g.stroke(path)
    g.restore()
  }
  for (const { path, left, right, top, bottom } of parks) {
    if (
      left > x + w / 2 ||
      right < x - w / 2 ||
      top > y + h / 2 ||
      bottom < y - h / 2
    )
      continue
    lawns ??= courtyardTile(g, city.park.trees)
    g.fillStyle = lawns
    g.fill(path)
    g.strokeStyle = '#736b5e'
    g.lineWidth = 18
    g.stroke(path)
  }
  for (const e of visible(view, 'edges', 200)) {
    for (let i = 0; i < e.len; i += 101) {
      const q = along(e, i, 15),
        u = along(e, i, -92)
      if (Math.abs(q.x - x) > w / 2 + 200 || Math.abs(q.y - y) > h / 2 + 200)
        continue
      glow(g, q.x, q.y, 79, '#ffc45c', 0.48)
      disc(g, q.x, q.y, 3, '#ffefbe')
      for (let j = 0; j < 21; j++) {
        const t = j / 21
        const a = q.x + (u.x - q.x) * t + Math.sin(j * 89 + time * 3) * 6
        const b = q.y + (u.y - q.y) * t
        box(g, a, b, 4 + Math.sin(time * 2 + j) * 4, 1.9, '#ffd99576')
      }
    }
  }
  for (const q of squares) {
    if (
      Math.abs(x - q.x) > (w + q.w) / 2 + 50 ||
      Math.abs(y - q.y) > (h + q.h) / 2 + 50
    )
      continue
    g.save()
    g.translate(q.x, q.y)
    const a = q.w / 2,
      b = q.h / 2
    box(g, -a, -b, q.w, q.h, '#18392f', 29)
    for (const d of [-1, 1]) {
      line(g, -a + 20, d * (b - 20), a - 20, -d * (b - 20), '#75685b', 27)
      line(g, -a, d * 6, a, d * 6, '#ac8c68', 12)
      line(g, d * 6, -b, d * 6, b, '#ac8c68', 12)
    }
    const rng = random(Math.round(q.x))
    for (let i = 0; i < (q.w * q.h) / 4500; i++) {
      const u = (rng() - 0.5) * (q.w - 38),
        v = (rng() - 0.5) * (q.h - 38)
      if (
        Math.abs(u) < 34 ||
        Math.abs(v) < 32 ||
        Math.abs(Math.abs(u / a) - Math.abs(v / b)) < 0.106 ||
        Math.hypot(u, v) < 144
      )
        continue
      const r = 48 + rng() * 61
      g.drawImage(city.park.trees[i % 12], u - r / 2, v - r / 2, r, r)
    }
    for (const [r, color] of [
      [121, '#7f7062'],
      [112, '#8e8067'],
      [76, '#bea47a'],
      [65, '#564f43'],
      [60, '#164e5e'],
      [53, '#17778a'],
    ])
      disc(g, 0, 0, r, color)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * tau,
        r = 36 + Math.sin(time * 2 + i) * 3
      line(
        g,
        Math.cos(a) * 53,
        Math.sin(a) * 53,
        Math.cos(a) * r,
        Math.sin(a) * r,
        '#b3f6ff',
        1.7,
      )
      glow(g, Math.cos(a) * r, Math.sin(a) * r, 19, '#7eeaff', 0.54)
    }
    glow(g, 0, 0, 46, '#58e2ef', 0.7)
    for (let i = 0; i < 12; i++) {
      g.rotate(tau / 12)
      box(g, 80, -13, 7, 26, '#422a1f', 2)
      glow(g, 105, 14, 39, '#ffb461', 0.51)
      disc(g, 105, 14, 2, '#fff6b8')
    }
    g.restore()
  }
  streetSurface(g, view, city)
  for (const r of visible(view, 'roads', 110)) {
    const { w, sections } = r
    if (!sections.length) continue
    g.save()
    g.translate(r.x, r.y)
    g.rotate(r.a)
    for (const [start, end, ends, sideOnly] of sections) {
      markings(g, r, start, end, ends, sideOnly, time)
      for (const d of [-1, 1]) {
        if (sideOnly && sideOnly !== d) continue
        for (let i = start + 14; i < end; i += 32)
          box(g, d * w - (d === 1 ? -2 : 22), -i, 20, 1, '#0e111945')
        for (let i = start + 43; i < end - 31; i += 154) {
          const k = r.id + Math.floor(i / 133)
          const u = d * (w + 6)
          glow(g, u, -i, 89, k % 3 === 0 ? '#88bcff' : '#ffb762', 0.34)
          box(g, u - 2, -i - 4, 4, 8, '#131622', 1)
          glow(g, u, -i, 13, '#fff4c9', 0.85)
          if (k % 3 === 0 && i + 72 < end) {
            const a = u + d * 11,
              b = -i - 49
            const l = 41 + (k % 16)
            g.drawImage(city.park.trees[k % 12], a - l / 2, b - l / 2, l, l)
          }
          if (k % 4 === 0) {
            glow(
              g,
              d * (w + 24),
              -i - 16,
              56,
              d > 0 ? '#ea4d35' : '#59ddee',
              0.42,
            )
            box(
              g,
              d * (w + 25) - 3,
              -i - 35,
              7,
              39,
              d > 0 ? '#8a3934' : '#235065',
            )
          }
        }
      }
    }
    g.restore()
  }
  // A low sidelight casts taller silhouettes farther across the pavement.
  // Fill the union once so shadows stay legible in dense blocks.
  const blocks = visible(view, 'lots', 104)
  g.beginPath()
  for (const lot of blocks) {
    const reach = lot.floors * 4.2
    for (let i = 0; i < lot.points.length; i++) {
      const [x, y] = lot.points[i],
        [u, v] = lot.points[(i + 1) % lot.points.length]
      if ((u - x) * 0.72 < v - y) continue
      g.moveTo(x, y)
      g.lineTo(u, v)
      g.lineTo(u + reach, v + reach * 0.72)
      g.lineTo(x + reach, y + reach * 0.72)
      g.closePath()
    }
  }
  g.fillStyle = '#0304164d'
  g.fill()
  for (const lot of blocks) {
    g.beginPath()
    for (const p of lot.points) g.lineTo(...p)
    g.closePath()
    g.fillStyle = '#151825'
    g.fill()
    g.strokeStyle = '#070b1582'
    g.lineWidth = 9
    g.stroke()
  }
  walkLights(g, view, time, crosswalks)
  for (const d of docks) {
    if (Math.abs(x - d.x) > w / 2 + 300 || Math.abs(y - d.y) > h / 2 + 120)
      continue
    g.save()
    g.translate(d.x, d.y)
    g.scale(d.dir, 1)
    box(g, -26, -22, 212, 44, '#141921', 3)
    for (let i = -24; i < 183; i += 6) box(g, i, -19, 5, 38, '#805d42')
    for (let i = 0; i < 185; i += 46)
      for (const d of [-1, 1]) {
        disc(g, i, d * 20, 5, '#23171d')
        glow(g, i, d * 20, 36, '#ffb143', 0.61)
        disc(g, i, d * 20, 2, '#fff2dc')
      }
    g.restore()
    if (!p.boat || Math.hypot(p.x - d.boat.x, p.y - d.boat.y) > 260)
      boat(g, d.boat.x, d.boat.y, d.boat.a, time)
  }
  g.restore()
}
export function drawBoat(g, game) {
  const p = game.p
  boat(g, p.x, p.y, p.a, game.clock, p.speed)
  const { port, best } = landing(p)
  if (best < 680) {
    glow(g, port.x, port.y, 60, '#ffbc51', 0.7)
    g.beginPath()
    g.arc(port.x, port.y, 41, 0, tau)
    g.strokeStyle = '#ffc45d'
    g.lineWidth = 3
    g.stroke()
  }
}
export function entrances(g, view, time) {
  for (const q of places) {
    if (
      Math.abs(q.x - view.x) > view.w / 2 + 95 ||
      Math.abs(q.y - view.y) > view.h / 2 + 90
    )
      continue
    const station = q.kind === 'station',
      pier = q.kind === 'pier'
    const color = station ? '#65c6ff' : pier ? '#ffc455' : '#79ffcd'
    g.save()
    g.translate(q.x, q.y)
    glow(g, 0, 0, 41, color, 0.53)
    if (station) {
      g.save()
      g.rotate(q.a)
      box(g, -10, -20, 20, 40, '#080e16')
      for (let y = -15; y < 16; y += 4) box(g, -9, y, 18, 2, '#4a505b')
      for (let d of [-1, 1]) {
        box(g, d * 11 - 1, -21, 3, 42, '#209a79')
        disc(g, d * 11, 19, 3, '#b3ffb3')
      }
      g.restore()
    }
    // Aim labels toward the open pavement so a projecting roof cannot cover them.
    const d = station ? -1 : 1
    const offset = pier || (q.x < 4891 && q.y < 7800) ? 0 : Math.sin(q.a) * d
    g.translate(0, offset > 0.55 ? 27 : -29)
    if (offset > 0.55) g.translate(0, 5)
    disc(g, 0, 0, 13, '#08151e')
    disc(g, 0, 0, 11, color)
    g.fillStyle = '#071621'
    g.font = 'bold 14px Barlow'
    g.textAlign = 'center'
    g.fillText(station ? q.line : pier ? '⚓' : '↳', 0, 5)
    const text = station ? 'Subway' : q.name
    g.font = '700 11px Barlow'
    const w = g.measureText(text).width + 14
    box(g, -w / 2, offset > 0.55 ? 14 : -31, w, 17, '#05121fee', 4)
    g.fillStyle = color
    g.fillText(text, 0, offset > 0.55 ? 26 : -19)
    g.restore()
  }
}
