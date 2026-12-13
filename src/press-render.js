import { box, line, surface, glow, TAU } from './city.js'
import { bodyFor } from './vehicles.js'
import { random } from './random.js'
import { scrapPlots } from './island.js'
import { supplies } from './recovery.js'
import { crushedAt, readyAt, partFor } from './press.js'
const ink = '#09121d',
  gold = '#ffc056',
  mint = '#58ffda'
const disc = (g, x, y, r, color) => {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
}
const smooth = (t) => {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}
function text(g, x, y, words, size, color) {
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'italic 800 ' + size + 'px "Barlow Condensed"'
  g.fillText(words, x, y)
}
function stripes(g, x, y, w) {
  box(g, x, y, w, 6, ink)
  for (let i = 2; i < w - 6; i += 10)
    line(g, x + i, y + 5, x + i + 5, y + 1, gold, 3)
}
// Bake the slab, welds, steel stacks, oil stains and lane markings once.
let tile
function surfaceTile() {
  const g = surface(304, 266, 3),
    rand = random(593)
  g.translate(152, 133)
  const grad = g.createLinearGradient(-145, -120, 140, 130)
  grad.addColorStop(0, '#262d35')
  grad.addColorStop(0.52, '#534f4a')
  grad.addColorStop(1, '#2b363f')
  box(g, -146, -126, 292, 252, grad)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const x = i * 58 - 145,
        y = j * 50 - 125
      box(g, x, y, 57, 49, rand() < 0.5 ? '#9096aa18' : '#080a1215')
      line(g, x, y, x + 58, y, '#10151d78')
      line(g, x, y, x, y + 50, '#14192087')
    }
  for (let i = 0; i < 12000; i++)
    box(
      g,
      rand() * 288 - 144,
      rand() * 244 - 122,
      1 + rand() * 2,
      rand() * 2,
      rand() < 0.56 ? '#12182125' : '#dac8bb17',
    )
  for (const d of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const x = d * 12 + rand() * 14 - 7
      line(g, x, 125, x + rand() * 7 - 3, rand() * 63 - 30, '#0b0c1421', 3)
    }
    const x = d > 0 ? 137 : -145
    box(g, x, -119, 8, 232, '#1b2430')
    for (let i = -116; i < 110; i += 19) {
      box(g, x, i, 7, 17, '#677581')
      box(g, x + 1, i + 1, 4, 14, '#323744')
    }
    for (let j = 0; j < 6; j++) {
      const x = d * 117 + rand() * 8 - 4,
        y = 51 + j * 9
      box(g, x - 18, y, 35, 12, '#07111d96', 2)
      box(g, x - 17, y - 2, 33, 10, ['#9f5639', '#4f758b', '#6d6960'][j % 3], 1)
      for (let k = -15; k < 16; k += 4)
        line(g, x + k, y, x + k, y + 6, '#0b111c83', 1.8)
      line(g, x - 16, y - 2, x + 16, y - 2, '#bacdd7a1')
    }
    for (const x of [65, 90])
      for (let i = 0; i < 3; i++) {
        const y = 77 + i * 12
        disc(g, d * x + 2, y + 2, 7, '#111923')
        disc(g, d * x, y, 6, '#61616a')
        disc(g, d * x, y, 5, '#202632')
        disc(g, d * x, y, 2, '#0b111d')
      }
    line(g, d * 40, 118, d * 40, 48, '#efd39098', 2)
    for (let i = 0; i < 7; i++)
      line(g, d * 30, 40 - i * 12, d * 30, 33 - i * 12, gold, 2)
    for (let j = 0; j < 2; j++)
      line(g, d * 10, 86 - j * 12, 0, 77 - j * 12, '#fff0c7ce', 3)
  }
  box(g, -142, -127, 284, 8, ink)
  for (let x = -138; x < 130; x += 18) box(g, x, -125, 16, 5, '#61717b')
  box(g, -29, -42, 58, 84, '#1a1b2199')
  stripes(g, -32, -46, 64)
  stripes(g, -32, 41, 64)
  text(g, 0, 2, 'DROP', 15, '#ffecacb1')
  text(g, 0, 110, 'MOTOR WORKS', 13, '#fff4d2b8')
  box(g, 52, 30, 70, 2, '#72ffde83')
  text(g, 87, 19, 'PICKUP', 11, '#aaefd8bc')
  box(g, -134, -117, 100, 92, '#0d151db9', 5)
  box(g, -132, -117, 96, 88, '#687887', 5)
  box(g, -129, -114, 90, 81, '#1b2634', 3)
  for (let x = -123; x < -42; x += 8) box(g, x, -107, 5, 67, '#29323c')
  box(g, -43, -99, 155, 48, '#080d18a8', 3)
  box(g, -41, -99, 153, 43, '#17212b', 2)
  for (const y of [-98, -62]) {
    box(g, -41, y, 152, 5, '#748897')
    line(g, -41, y, 111, y, '#bed1d9')
    for (let x = -36; x <= 109; x += 9) disc(g, x, y + 2, 1.3, ink)
  }
  box(g, 61, -56, 48, 26, '#1a2631', 2)
  for (let i = 0; i < 4; i++) box(g, 65, -54 + i * 6, 40, 4, '#586b76')
  for (const x of [-139, 139]) {
    for (const y of [-112, 106]) {
      box(g, x - 6, y - 7, 12, 16, ink, 2)
      box(g, x - 5, y - 6, 10, 9, '#667d87', 1)
      box(g, x - 4, y - 5, 8, 4, '#ffedc1')
      glow(g, x, y, 83, '#ffbf6a', 0.43)
    }
  }
  return g.canvas
}
function stamp(g, x, y, color, path) {
  glow(g, x, y, 32, color, 0.4)
  box(g, x - 11, y - 11, 22, 22, ink, 4)
  box(g, x - 10, y - 10, 20, 20, color, 4)
  g.save()
  g.translate(x - 8, y - 8)
  g.scale(2 / 3, 2 / 3)
  g.fillStyle = ink
  g.fill(new Path2D(path), 'evenodd')
  g.restore()
}
function hoist(g, x, y, h) {
  // Revolving jib above the head of the belt and a suspended magnetic shoe.
  const ax = -39,
    ay = -107
  const u = x - ax,
    v = y - ay
  const length = Math.hypot(u, v)
  g.save()
  g.translate(ax, ay)
  g.rotate(Math.atan2(v, u))
  box(g, -16, 2, length + 21, 10, '#0007176b', 3)
  box(g, -15, -5, length + 20, 10, '#512f1b', 2)
  line(g, 0, 0, length, 0, '#b5762b', 7)
  for (let i = 0; i < length - 9; i += 9)
    line(g, i, i % 2 ? 4 : -4, i + 9, i % 2 ? -4 : 4, '#ffbd50', 2)
  for (const d of [-4, 4]) line(g, 0, d, length, d, '#ffca65', 1.7)
  box(g, -15, -9, 16, 18, '#f2a638', 2)
  disc(g, 0, 0, 9, '#202732')
  disc(g, 0, 0, 6, '#c7c1ad')
  disc(g, 0, 0, 4, '#435466')
  g.restore()
  line(g, x, y, x, y + 13 - h, ink, 3)
  line(g, x, y, x, y + 13 - h, '#b1aa91', 1)
  disc(g, x, y + 13 - h, 9, ink)
  disc(g, x, y + 13 - h, 7, gold)
  disc(g, x, y + 13 - h, 4, '#485062')
  disc(g, x, y, 4, '#12202d')
  disc(g, x, y, 2, '#d7e4ea')
}
function operate(g, job, t, clock, sprites) {
  const active = job && t < readyAt
  const advance = active ? smooth((t - 3.85) / 1.77) : 0
  for (let i = 0; i < 18; i++) {
    const x = -35 + i * 8 + ((advance * 128) % 8)
    box(g, x, -91, 6, 27, '#43525f')
    line(g, x + 1, -91, x + 1, -64, '#82929a')
  }
  const squeeze = active
    ? smooth((t - 2.52) / 0.93) - smooth((t - 3.88) / 0.67)
    : 0
  if (job && t < 3.86) {
    const u = smooth((t - 0.75) / 1.31)
    const lift = 13 * (smooth((t - 0.33) / 0.42) - smooth((t - 2.06) / 0.39))
    const x = job.x * (1 - u) - 84 * u,
      y = job.y * (1 - u) - 73 * u
    const heading = Math.atan2(Math.sin(job.a), Math.cos(job.a))
    g.save()
    g.translate(x, y)
    g.save()
    g.rotate(heading * (1 - u) + (u * Math.PI) / 2)
    box(g, -10 + lift * 0.48, -22 + lift * 0.35, 20, 44, '#04080cbb', 4)
    g.restore()
    g.translate(0, -lift)
    g.scale(1 - squeeze * 0.7, 1 + squeeze * 0.12)
    g.rotate(heading * (1 - u) + (u * Math.PI) / 2)
    g.drawImage(bodyFor(sprites, job).canvas, -27, -40, 54, 80)
    g.restore()
  }
  for (const d of [-1, 1]) {
    g.save()
    g.translate(-84, -73)
    g.scale(d, 1)
    const gap = 32 - squeeze * 24
    for (const y of [-16, 10]) {
      box(g, gap, y, 45 - gap, 6, '#405365')
      box(g, gap, y + 1, 45 - gap, 3, '#c1d6de')
    }
    box(g, gap, -32, 13, 64, '#101923')
    box(g, gap, -31, 3, 62, '#99a5a9')
    for (let y = -30; y < 26; y += 10)
      line(g, gap + 4, y, gap + 11, y + 6, gold, 4)
    g.restore()
  }
  if (job && t > 2.9 && t < 4) {
    const f = t - 2.9
    glow(g, -84, -73, 61, '#ff8938', 0.8 * Math.sin(f * 2.83))
    for (let i = 0; i < 36; i++) {
      const a = 19 * i,
        rad = 12 + ((f * 2.3 + i * 0.12) % 1) * 47
      line(
        g,
        -84 + Math.cos(a) * rad,
        -73 + Math.sin(a) * rad,
        -84 + Math.cos(a) * (rad + 6),
        -73 + Math.sin(a) * (rad + 6),
        '#ffdf88',
        1.5,
      )
    }
  }
  if (job && t >= crushedAt) {
    const part = supplies[partFor(job.style)]
    const down = smooth((t - 5.62) / 0.38)
    stamp(
      g,
      -77 + 162 * advance,
      -75 + 69 * down + Math.sin(clock * 5) * down * 2,
      part.color,
      part.path,
    )
  }
  const warning = active && clock % 0.58 < 0.29
  for (const x of [-121, -47]) {
    glow(g, x, -111, warning ? 41 : 19, warning ? '#ff6436' : '#4ae4e2', 0.7)
    disc(g, x, -111, 3, warning ? '#ff9848' : '#7bfff4')
  }
  const arm = active ? smooth(t / 0.35) - smooth((t - 2.45) / 0.62) : 0
  const u = active ? smooth((t - 0.75) / 1.31) : 0
  hoist(
    g,
    -68 * (1 - arm) + arm * (job?.x * (1 - u) || 0) - arm * 84 * u,
    -109 * (1 - arm) + arm * ((job?.y * (1 - u) || 0) - 73 * u - 13),
    arm * 10,
  )
}
export function drawPresses(g, game, view, sprites) {
  for (const plot of scrapPlots) {
    if (
      Math.abs(plot.x - view.x) > view.w / 2 + 228 ||
      Math.abs(plot.y - view.y) > view.h / 2 + 228
    )
      continue
    const job = game.presses?.[plot.id]?.job
    const t = job ? game.clock - job.at : 0
    g.save()
    g.translate(plot.x, plot.y)
    g.rotate(plot.a)
    tile ??= surfaceTile()
    g.drawImage(tile, -152, -133, 304, 266)
    operate(g, job, t, game.clock, sprites)
    g.restore()
    if (game.contract || game.match) continue
    const tag = plot.point(-89, -137)
    g.save()
    g.translate(tag.x, tag.y)
    const label = job
      ? t >= readyAt
        ? 'PICKUP'
        : t >= crushedAt
          ? 'SORTING'
          : 'RECYCLING'
      : 'SALVAGE'
    const color = job && t >= readyAt ? mint : gold
    box(g, -44, -10, 88, 20, '#08101bf2', 4)
    box(g, -41, -7, 3, 14, color)
    text(g, 2, 1, label, 12, color)
    if (job && t < readyAt) box(g, -43, 9, (86 * t) / readyAt, 2, mint)
    g.restore()
  }
}
export function pressMap(g, game, x, y, full) {
  if (game.contract || game.match) return
  for (const q of scrapPlots) {
    const job = game.presses[q.id].job
    const color = job ? mint : gold
    g.save()
    g.translate(x(q.x), y(q.y))
    if (full) g.scale(0.6, 0.6)
    box(g, -12, -12, 24, 24, ink, 5)
    for (const d of [-1, 1]) {
      box(g, d * 7 - 1.5, -7, 3, 14, color)
      line(g, d * 6, 0, d * 2, 0, color, 3)
    }
    g.restore()
  }
}
