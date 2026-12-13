import { box, glow, line } from './city.js'
import { parkBottom } from './broadway.js'

const jerseys = [
  '#ff7156',
  '#74edce',
  '#badbff',
  '#ffbf41',
  '#dba1ff',
  '#bbf153',
  '#53c6ff',
  '#f36b97',
]
const hair = ['#38241d', '#b37942', '#211924', '#51322b', '#15141b']
const skin = ['#dc985f', '#ffca98', '#93583e', '#c77951']
const shadow = '#040614ac'
const ink = '#111724'
function oval(g, x, y, w, h, color, angle = 0) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
  g.fill()
}
function jog(g, v) {
  const k = v.style,
    wave = Math.sin(v.phase),
    shirt = jerseys[k % 8],
    hand = skin[k % 4]
  oval(g, 1, 2, 5, 7, shadow)
  for (const d of [-1, 1]) {
    const swing = wave * d
    const y = 1.5 + swing * 5
    line(g, d * 1.6, 1, d * 2.2, y, ink, 2.7)
    line(g, d * 2.2, y, d * 2.2, y + 2, '#d7e5df', 1.8)
    // The elbow and foot on the same side swing in opposition.
    line(g, 3 * d, 0, d * 4.9, -swing * 3, shirt, 2.1)
    line(g, d * 4.9, -swing * 3, d * 4.2, -swing * 3 - 2.9, hand, 1.55)
  }
  g.rotate(wave * 0.24)
  oval(g, 0, 0.4, 4.2, 3.8, shirt)
  oval(g, 0, 1.9, 3.5, 2, '#14152c66')
  line(g, -2.5, 2.1, 2.5, 2.1, '#fcfff2', 1)
  const bob = 0.42 * Math.cos(v.phase * 2)
  oval(g, 0, bob - 1, 2.35, 2.6, hand)
  oval(g, 0, bob - 0.55, 2.3, 2.3, hair[k % 5])
  if (k % 3 === 0) {
    oval(g, 0, bob - 2.4, 2.2, 1.4, '#ecdaba')
    oval(g, 0, bob - 0.9, 2.35, 2.2, '#fff6ed')
  } else if (k % 3 === 1) oval(g, wave, 2, 1.1, 2.25, hair[k % 5], -0.5 * wave)
}
function bike(g, v) {
  const k = v.style,
    shirt = jerseys[(k * 3) % 8],
    crank = Math.sin(v.phase)
  oval(g, 2, 2, 4.6, 13, shadow)
  glow(g, 0, -13, 17, '#bcf3ff', 0.35)
  for (const d of [-1, 1]) {
    // Tires, forks and pedal reflectors seen edge-on.
    box(g, -1.45, d * 8 - 5.3, 2.9, 10.6, '#070d17', 1.3)
    line(g, -0.7, d * 8 - 4, -0.7, d * 8 + 4, '#94a9b5', 0.7)
    line(g, 0.8 * d, 0, 0.8 * d, d * 9, shirt, 1)
    const pedalY = d * crank * 3.4 + 1
    line(g, 1.6 * d, 3.6, d * 2.8, pedalY, ink, 2.35)
    box(g, d * 2.9 - 1, pedalY - 1, 2, 3, '#f8ebd9', 0.7)
  }
  line(g, -5.7, -6, 5.7, -6, ink, 2.2)
  line(g, -5.5, -6, 5.5, -6, '#a4b7c6', 0.8)
  for (const d of [-1, 1]) {
    line(g, 3 * d, -1, 5.2 * d, -3, shirt, 2.4)
    line(g, 5.2 * d, -3, 4.9 * d, -6, skin[k % 4], 1.7)
  }
  oval(g, 0, 1, 3.6, 4.5, shirt)
  box(g, -2.7, 1.1, 5.4, 1.5, '#ffffe8', 0.6)
  oval(g, 0, -3.3, 2.6, 3.05, '#f0f3f6')
  for (const d of [-1, 1]) line(g, d, -4.7, d, -1.9, ink, 0.68)
  box(g, -1.35, -10, 2.7, 2.4, '#edffff', 0.8)
  glow(g, 0, 10, 9, '#ff2921', 0.8)
  box(g, -1.4, 9, 2.8, 1.8, '#ff7461', 0.5)
}

const coats = [
  ['#8c492e', '#d48b52', '#371e1a'],
  ['#c5b9ab', '#f9f0df', '#81716c'],
  ['#754533', '#b97855', '#201317'],
  ['#bf7751', '#e4a77b', '#3e231d'],
]
function horse(g, v) {
  const [coat, light, mane] = coats[v.style % 4]
  const trot = Math.sin(v.phase)
  g.translate(0, -17)
  oval(g, 2, 2, 7.3, 15, shadow)
  // Diagonal pairs trot together. A loose tail swings from the croup.
  for (const d of [-1, 1])
    for (const end of [-1, 1]) {
      const hoof = end * (7 + d * 4.9 * trot)
      line(g, d * 3, end * 5, d * 5.2, hoof, coat, 2.4)
      oval(g, d * 5.2, hoof, 1.25, 1.65, ink)
    }
  line(g, 0, 7, trot * 1.8, 15, mane, 2.9)
  oval(g, 0, 1, 5.25, 10, coat)
  oval(g, -1, 6, 3.8, 3.6, light)
  oval(g, -1, -5, 3.9, 4.5, light)
  oval(g, 1, 0, 3.6, 8.5, coat)
  for (const y of [-4, 3]) {
    line(g, -5, y, 5, y, '#2a1921', 1.7)
    box(g, -1, y - 0.9, 2, 1.7, '#ffcb71')
  }
  g.rotate(trot * 0.082)
  const bob = 0.65 * Math.cos(v.phase * 2)
  oval(g, 0, -9, 3.9, 6.6, coat)
  oval(g, 0.8, -9, 1.7, 6, mane, -0.11)
  oval(g, 0, -15 + bob, 3, 5, light)
  oval(g, 0, -18 + bob, 2.6, 2.1, mane)
  for (const d of [-1, 1]) {
    oval(g, d * 2.4, -13 + bob, 1, 2.4, mane, d * 0.47)
    line(g, d * 2.6, -16 + bob, d * 5, 10, '#311e21', 0.85)
  }
  line(g, -2.9, -16 + bob, 2.9, -16 + bob, ink, 1.1)
  line(g, 0, -15 + bob, 0, -12 + bob, '#fff1c9', 1.2)
}
function carriage(g, v) {
  const velvet = ['#9d2535', '#1e6457', '#743052', '#235788'][v.style % 4]
  const trim = '#ffcd75',
    ivory = '#fff1cc'
  g.save()
  g.rotate(v.coach - v.a)
  oval(g, 2, 20, 13.2, 19, shadow)
  for (const d of [-1, 1]) {
    for (const y of [10, 26]) {
      box(g, d * 10 - 1.6, y - 6, 3.2, 12, ink, 1.5)
      box(g, d * 10 - 0.8, y - 5.8, 1.6, 11.6, trim, 0.7)
      box(g, d * 10 - 0.5, y - 4 + (v.phase % 2), 1, 2, '#fff7e2')
    }
  }
  box(g, -9.6, 3, 19.2, 30, '#91542e', 5)
  box(g, -9, 3, 18, 28, ivory, 4)
  box(g, -7.2, 5, 14.4, 24, velvet, 3)
  box(g, -6.8, 12, 13.6, 4, '#311b29', 1)
  for (const d of [-1, 1]) {
    line(g, d * 8.6, 8, d * 8.6, 25, trim, 1)
    line(g, d * 3, 8, d * 3, 4, ink, 2.4)
    oval(g, d * 3.4, 21, 3.2, 3.6, d < 0 ? '#36445a' : '#d78355')
    oval(g, d * 3.4, 20, 2.25, 2.45, hair[(v.style + (d < 0 ? 1 : 0)) % 5])
    glow(g, d * 9, 6, 19, '#ffad38', 0.84)
    oval(g, d * 9, 6, 1.9, 2.1, '#fff7c5')
    glow(g, d * 7, 31, 9, '#f83e18', 0.6)
    box(g, d * 7 - 1.4, 29, 2.8, 2, '#ff6847', 0.65)
  }
  // Coachman, hat brim, folded hood and gold ribs.
  oval(g, 0, 8, 4.7, 3.3, '#273143')
  oval(g, 0, 7, 3.5, 3, ink)
  oval(g, 0, 6.5, 2.25, 2.15, '#505264')
  box(g, -8.7, 23, 17.4, 8.6, '#282536', 3)
  for (let y = 23; y <= 29; y += 3)
    line(g, -7, y, 7, y, y === 23 ? trim : '#69616d', 1.25)
  g.restore()
  for (const d of [-1, 1]) {
    line(g, 6 * d, 3, 6 * d, -19, trim, 1.2)
    line(g, 3 * d, 5, 5 * d, -13, ink, 0.9)
  }
  horse(g, v)
}

export function drawVisitors(g, visitors, view) {
  if (view.y - view.h / 2 > parkBottom) return
  for (const v of visitors) {
    if (
      Math.abs(view.x - v.x) > view.w / 2 + 50 ||
      Math.abs(view.y - v.y) > view.h / 2 + 50
    )
      continue
    g.save()
    g.translate(v.x, v.y)
    g.rotate(v.a)
    g.lineCap = 'round'
    if (v.kind === 'jogger') {
      g.scale(1.25, 1.25)
      jog(g, v)
    } else if (v.kind === 'cyclist') bike(g, v)
    else carriage(g, v)
    g.restore()
  }
}
