import { box, line, glow } from './city.js'
import { spanOf, approach } from './metro.js'

const mint = '#58ffda',
  gold = '#ffd362'
function word(g, s, x, y, n, color = '#fff') {
  g.font = '800 ' + n + 'px "Barlow Condensed"'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillStyle = color
  g.fillText(s, x, y)
}
function light(g, x, y, w, h, c, r) {
  box(g, x - w / 2, y - h / 2, w, h, c, 1)
  glow(g, x, y, r, c, 0.36)
}
function gradient(g, x, w, stops) {
  const v = g.createLinearGradient(x, 0, x + w, 0)
  for (const [t, col] of stops) v.addColorStop(t, col)
  return v
}
// Build track in decimetres. Each platform has a straight approach wide
// enough for the entire train. Draw each coach between its bogie centres.
function track(r) {
  const length = (spanOf(r) ?? Infinity) * 10
  const sign = (r.index + r.line) % 2 ? 1 : -1
  return (s) => {
    if (s < 220 || s > length - 680) return 0
    const t = ((s - 220) / (length - 900)) * Math.PI
    return sign * Math.sin(t) ** 2 * (132 + 55 * Math.cos(2 * t + r.line))
  }
}
function at(g, path, s, side = 0) {
  const a = path(s - 50),
    b = path(s + 50)
  g.save()
  g.translate((a + b) * 0.5, -s)
  g.rotate(Math.atan2(b - a, 100))
  g.translate(side, 0)
}
// The maintenance galleries scroll with the track. Only the walls on
// either side of the player's train bend with it.
function galleries(g, lo, hi, t) {
  for (let j = Math.floor(lo / 380); j <= Math.floor(hi / 380); j++) {
    const y = -j * 380 - 380
    for (const d of [-1, 1]) {
      g.save()
      g.translate(-29, y)
      g.scale(d, 1)
      box(g, 3, 0, 660, 380, '#0e1621')
      box(g, 194, 3, 375, 374, '#1a2734')
      for (let i = 0; i < 8; i++) {
        box(g, 193 + i * 49, 0, 2, 380, '#09111d')
        box(g, 193, i * 48, 380, 2, '#0d1621')
      }
      const sign = (j + d) % 3
      for (let k = 0; k < 4; k++) {
        const x = 416 + k * 19
        box(g, x, 0, 17, 380, '#080d16')
        box(
          g,
          x + 1,
          0,
          15,
          380,
          gradient(g, x, 16, [
            [0, '#1a2734'],
            [0.32, k === 1 ? '#704331' : '#475467'],
            [1, '#141e27'],
          ]),
        )
        for (let m = 0; m < 4; m++) box(g, x - 1, 24 + 95 * m, 19, 6, '#131d29')
      }
      for (let k = 0; k < 2; k++) {
        const x = 322,
          y = 92 + k * 181
        box(g, x - 84, y - 80, 167, 166, '#070d17', 6)
        box(g, x - 81, y - 78, 156, 156, '#2c3949', 5)
        box(g, x - 76, y - 73, 146, 146, '#14202c', 4)
        if (!sign || k === 1) {
          g.save()
          g.translate(x - 3, y)
          for (let i = 0; i < 7; i++) {
            g.rotate((2 * Math.PI) / 7)
            g.save()
            g.rotate(t * 0.8)
            box(g, -9, 4, 22, 57, '#364755', 9)
            g.restore()
          }
          box(g, -14, -14, 28, 28, '#101824', 13)
          g.restore()
          for (let i = -6; i <= 6; i++)
            box(g, x - 75, y + i * 11, 145, 3, '#0a111baa')
        } else {
          for (let i = -3; i <= 3; i++) {
            box(g, x - 68, y + i * 19 - 9, 127, 17, '#374758', 2)
            box(g, x - 63, y + i * 19 - 7, 116, 8, '#111a27')
            box(
              g,
              x - 61,
              y + i * 19 - 5,
              25,
              2,
              i === 1 ? '#ea9c54' : '#547483',
            )
          }
        }
        light(g, x + 68, y, 2, 34, sign ? '#487db8' : '#cf6745', 108)
      }
      for (let m = 0; m < 3; m++) {
        box(g, 80, 40 + m * 135, 435, 16, '#080d18')
        box(g, 80, 40 + m * 135, 435, 5, '#34414e')
        box(g, 80, 45 + m * 135, 435, 3, '#16202d')
      }
      g.restore()
    }
  }
}

function tunnel(g, path, lo, hi) {
  const first = Math.floor(lo / 10) * 10
  function stripe(x, w, c) {
    g.beginPath()
    for (let s = first; s <= hi + 10; s += 10) g.lineTo(path(s) + x, -s)
    g.strokeStyle = c
    g.lineWidth = w
    g.stroke()
  }
  stripe(-29, 428, '#02071280')
  stripe(-29, 402, '#0a121d')
  for (const d of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const edge = -29 + d * (163 + 14 * i)
      stripe(edge, 12, '#233243')
      stripe(edge - 3, 3, '#354658')
    }
  }
  stripe(-29, 312, '#101722')
  stripe(-29, 261, '#1c2834')
  for (const d of [-1, 1]) {
    const wall = -29 + d * 128
    stripe(wall, 30, '#080c14')
    for (let i = 0; i < 5; i++) {
      stripe(wall + d * (i * 6 - 12), 3.7, i === 3 ? '#765239' : '#384453')
      stripe(wall + d * (i * 6 - 12) + 1, 0.8, '#697380')
    }
    stripe(-29 + d * 91, 27, '#0e151d')
  }
  for (let s = Math.floor(lo / 80) * 80; s < hi + 80; s += 80) {
    at(g, path, s, -29)
    box(g, -113, -4, 226, 8, '#29323d')
    for (const d of [-1, 1]) {
      const x = d * 90
      box(g, x - 9, -34, 18, 68, '#283644')
      box(g, x - 8, -34, 2, 68, '#536171')
      if (s % 240 === 0) {
        box(g, x - 12, -15, 24, 30, '#090e15')
        light(g, x, -2, 4, 21, '#ffd3a0', 90)
      } else {
        for (let i = -4; i <= 4; i++) box(g, x - 5, 6 * i, 10, 3, '#101822')
      }
    }
    g.restore()
  }
  stripe(-29, 129, '#09111c')
  stripe(-29, 119, '#293545')
  for (let s = first; s <= hi + 10; s += 10) {
    at(g, path, s)
    for (const x of [-58, 0]) {
      box(g, x - 18, -3, 36, 6, '#0a111c')
      box(g, x - 18, -3, 36, 4, '#423e3e')
      box(g, x - 18, -3, 36, 1, '#615652')
      for (const d of [-1, 1]) box(g, x + 10 * d - 3, -3, 6, 5, '#171c27')
    }
    g.restore()
  }
  for (const x of [-58, 0]) {
    for (const d of [-1, 1]) {
      stripe(x + d * 10, 3.8, '#060c12')
      stripe(x + d * 10, 2.1, '#71818e')
      stripe(x + d * 10 - 0.6, 0.7, '#c6cfd4')
    }
    stripe(x + (x ? -21 : 21), 4, '#070d15')
    stripe(x + (x ? -21 : 21), 1.6, '#78818d')
  }
  for (let s = Math.floor(lo / 130) * 130; s <= hi + 130; s += 130) {
    at(g, path, s, -29)
    box(g, -6, -12, 12, 24, '#0b111c')
    box(g, -4, -9, 8, 18, '#455260')
    light(g, 0, 0, 2.5, 13, '#9dddff', 68)
    g.restore()
  }
}
const clothes = [
  '#eb8b46',
  '#236693',
  '#78539a',
  '#46cfcf',
  '#903d46',
  '#bdc8ac',
]
function commuter(g, x, y, i, t) {
  g.save()
  g.translate(x, y)
  g.rotate(Math.sin(i) * 0.45)
  box(g, -4, -3, 10, 9, '#06101b77', 4)
  const k = Math.sin(t * 9 + i) * 1.3
  for (const d of [-1, 1]) box(g, k * d - 2, d * 2 - 1, 4, 2, '#141a26', 1)
  box(g, -2.5, -4, 5, 8, clothes[i % 6], 2)
  box(g, -2, -2.5, 5, 5, '#382429', 2)
  box(g, -2, -2, 1.4, 4, '#b88369', 1)
  g.restore()
}
function platform(g, s, title, l, t, doors, ready, shift = 0, time = 0) {
  g.save()
  g.translate(0, -s)
  // Opposite platform, with the return track between the two curbs.
  box(g, -269, -100, 184, 665, '#050a11', 6)
  box(g, -256, -89, 171, 643, '#324251')
  for (let j = 0; j < 35; j++) box(g, -255, -88 + j * 18, 169, 17, '#4e5e6a')
  box(g, -94, -89, 9, 643, '#c19344')
  for (let j = 0; j < 6; j++) {
    const y = -65 + j * 114
    box(g, -258, y, 133, 14, '#142336')
    box(g, -256, y + 1, 127, 3, l.color)
    light(g, -175, y + 7, 49, 2, '#a4d5eb', 72)
    if (j === 5) continue
    for (let i = 0; i < 5; i++) box(g, -215 + i * 4, y + 29, 3, 60, '#a7664b')
    for (let i = 0; i < 4; i++)
      commuter(
        g,
        -112 - ((i * 29 + j * 7) % 60),
        y + 28 + 17 * i + 5 * Math.sin(i + t + j),
        j * 7 + i,
        t,
      )
    box(g, -143, y + 42, 13, 22, '#1b3241', 2)
  }
  box(g, 26, -100, 195, 665, '#050a11', 6)
  box(g, 27, -95, 177, 655, '#2d3740')
  box(g, 27, -90, 155, 645, '#75818a')
  for (let x = 28; x < 180; x += 18) line(g, x, -90, x, 555, '#485259', 0.75)
  for (let y = -90; y < 556; y += 18) line(g, 27, y, 181, y, '#485259', 0.75)
  box(g, 27, -90, 10, 645, '#f1bc53')
  for (let i = -89; i < 555; i += 4) box(g, 28, i, 7, 1, '#855934')
  box(g, 177, -90, 6, 645, l.color)
  for (let j = 0; j < 4; j++) {
    const y = -55 + j * 178
    box(g, 77, y - 6, 99, 16, '#202d3b')
    box(g, 78, y - 7, 97, 2, l.color)
    word(g, title.toUpperCase(), 127, y + 2, Math.min(11, 175 / title.length))
    box(g, 62, y - 8, 16, 19, '#05243a')
    word(g, l.name[0], 70, y + 2, 13, l.color)
    light(g, 117, y - 14, 65, 2, '#ecfbff', 58)
    if (j === 3) continue
    if (j === 1) {
      box(g, 103, y + 25, 68, 124, '#162331')
      for (let i = 0; i < 16; i++) {
        box(g, 105, y + 30 + i * 7, 62, 3, '#81929b')
        box(g, 136, y + 30, 2, 111, '#c9d4db')
      }
      box(g, 105, y + 119, 62, 21, '#111923')
      word(g, '↑  EXIT', 136, y + 129, 13, gold)
    } else {
      for (let i = 0; i < 2; i++) {
        box(g, 131, y + 35 + i * 60, 21, 54, '#2e3945', 3)
        for (let u = 0; u < 4; u++)
          box(g, 132 + u * 5, y + 32 + i * 60, 4, 53, '#bf7350')
      }
    }
    box(g, 79, y + 58, 16, 25, '#142234', 3)
    box(g, 76, y + 55, 15, 24, '#395465', 2)
    box(g, 77, y + 57, 3, 20, l.color)
    glow(g, 55, y + 44, 100, '#f7d888', 0.19)
  }
  for (let i = 0; i < 26; i++) {
    const y = -34 + ((i * 137) % 540)
    commuter(g, 52 + ((i * 29) % 45) + 3 * Math.sin(t * 0.8 + i), y, i, t)
  }
  for (let k = 0; k < 3; k++)
    for (const u of [32, 118]) {
      const y = k * 151 + u - shift
      if (doors > 0) {
        light(g, 29, y, 3, 24, mint, 25)
        const f = Math.min(1, Math.max(0, (time - 0.3) / 2.4))
        commuter(g, 14 + 56 * f, y + 4, 2 + k + u, t)
        commuter(g, 50 - 36 * f, y - 4, 8 + k + u, t)
      }
    }
  const c = ready ? mint : gold
  g.setLineDash([5, 4])
  line(g, -24, 0, 44, 0, c, 2)
  g.setLineDash([])
  box(g, 40, -10, 42, 20, '#08101b', 3)
  word(g, 'STOP', 61, 0, 12, c)
  light(g, 35, 0, 4, 6, c, 24)
  g.restore()
}
function coach(g, color, head, last, doors, braking, id) {
  if (head) {
    for (const d of [-1, 1]) {
      const x = d * 12
      const beam = g.createLinearGradient(0, -72, 0, -227)
      beam.addColorStop(0, '#daefffb8')
      beam.addColorStop(1, '#aedcff00')
      g.beginPath()
      g.moveTo(x - 3, -72)
      g.lineTo(x - 42, -227)
      g.lineTo(x + 42, -227)
      g.lineTo(x + 3, -72)
      g.fillStyle = beam
      g.fill()
      light(g, x, -75, 5, 3, '#defaff', 32)
    }
  }
  box(g, -18, -72, 42, 153, '#000611ab', 7)
  box(g, -19, -74, 38, 148, '#111a24', 5)
  box(
    g,
    -18,
    -73,
    36,
    146,
    gradient(g, -18, 36, [
      [0, '#6e8599'],
      [0.17, '#c1d2de'],
      [0.52, '#b0c1cc'],
      [0.89, '#8097a8'],
      [1, '#415363'],
    ]),
    4,
  )
  for (let x = -12; x <= 12; x += 3) box(g, x, -67, 0.9, 134, '#455c7066')
  for (const d of [-1, 1]) {
    box(g, d * 16 - 1, -65, 2, 130, color)
    for (let j = 0; j < 9; j++)
      box(g, d * 17 - 1, -56 + j * 13, 2, 9, '#172a3e')
    for (const y of [-43, 43]) {
      box(g, d * 17 - 1.6, y - 9, 3.2, 18, '#0f2a40')
      for (const h of [-1, 1])
        box(
          g,
          d * 17 - 1.6,
          y - 4 + h * (4.6 + (d > 0 ? 8 * doors : 0)),
          3.2,
          8,
          '#eef5e5',
        )
    }
    if (last) light(g, d * 12, 74, 5, 2, '#ff453d', braking ? 42 : 16)
  }
  for (const y of [-28, 28]) {
    box(g, -11, y - 13, 24, 30, '#3b505e', 2)
    box(g, -12, y - 15, 24, 28, '#8396a4', 2)
    for (let k = 0; k < 8; k++) box(g, -9, y - 12 + k * 3, 18, 1.7, '#3a505e')
  }
  box(g, -12, -11, 24, 21, '#0d2032', 3)
  word(g, id, 0, 0, 12, color)
  if (head) {
    box(g, -14, -71, 28, 8, '#101d2c', 2)
    box(g, -12, -69, 24, 2, '#70a6be')
    box(g, -14, -61, 28, 4, color)
  }
}
function consist(g, path, front, dir, l, doors, braking) {
  for (let k = 2; k >= 0; k--) {
    const s = front - dir * (75 + k * 151)
    at(g, path, s, dir === 1 ? 0 : -58)
    if (dir < 0) g.rotate(Math.PI)
    if (k < 2) box(g, -9, 65, 18, 24, '#070e15')
    coach(g, l.color, k === 0, k === 2, doors, braking, l.name[0] + (3 - k))
    g.restore()
  }
}
export function metroView(g, game, l) {
  const room = game.room,
    r = room.local,
    c = r.cab,
    t = game.clock
  const { width: w, height: h } = g.canvas
  const { stop, aligned, gap } = approach(room)
  const speed = Math.abs(c.speed)
  const zoom = Math.min(h / 677, w / 365) * (1 - speed * 0.006)
  const eye = c.position * 10,
    top = h * (0.36 + 0.008 * speed)
  const lo = eye - (h - top) / zoom,
    hi = eye + top / zoom
  const path = track(r)
  const camera = path(eye + 40)
  g.setTransform(1, 0, 0, 1, 0, 0)
  box(g, 0, 0, w, h, '#060d18')
  g.setTransform(zoom, 0, 0, zoom, w * 0.5 - camera * zoom, top + eye * zoom)
  galleries(g, lo, hi, t)
  tunnel(g, path, lo, hi)
  const open = stop ? Math.min(1, room.elapsed * 3, (4 - room.elapsed) * 3) : 0
  if (lo < 566)
    platform(
      g,
      0,
      room.place.name,
      l,
      t,
      open,
      stop,
      stop ? eye : 0,
      room.elapsed,
    )
  const end = (spanOf(r) ?? Infinity) * 10
  if (!stop && hi > end - 570) platform(g, end, room.to.name, l, t, 0, aligned)
  if (!stop) {
    const other = end + 1800 - room.elapsed * 182
    if (other < hi && other + 465 > lo)
      consist(g, path, other, -1, { color: '#ffd066', name: 'R' }, 0, false)
  }
  consist(g, path, eye, 1, l, open, c.assist || c.speed <= 0)
  if (!stop && gap > -9 && gap < 60) {
    at(g, path, end)
    box(g, -52, -2, 22, 4, aligned ? mint : gold)
    glow(g, -36, 0, 23, aligned ? mint : gold, 0.34)
    g.restore()
  }
  g.resetTransform()
  const v = g.createRadialGradient(
    w / 2,
    h * 0.46,
    0,
    w / 2,
    h * 0.46,
    Math.max(h * 0.7, w * 0.52),
  )
  v.addColorStop(0.24, '#05091200')
  v.addColorStop(1, '#030815e0')
  box(g, 0, 0, w, h, v)
}
