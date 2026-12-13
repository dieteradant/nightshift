import { reelMarks } from './reel-render.js'
import { box, glow, line } from './city.js'
import { random } from './random.js'
function label(g, text, x, y, size, color) {
  g.font = 'italic 800 ' + size + 'px "Barlow Condensed"'
  g.fillStyle = color
  g.textAlign = 'center'
  g.fillText(text, x, y)
}
function round(g, x, y, r, color) {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
}
function train(g, room, city) {
  box(g, -254, -155, 508, 76, '#080e16')
  for (let x = -254; x < 254; x += 12) box(g, x, -147, 6, 56, '#493f39')
  for (const y of [-140, -101]) box(g, -254, y, 508, 4, '#a1a1a8')
  const t = room.elapsed
  const offset = room.to
    ? Math.max(0, t - 0.65) ** 2 * 290
    : Math.max(0, 1.3 - t) ** 2 * -300
  const open = room.to
    ? Math.max(0, 1 - t * 2)
    : Math.min(1, Math.max(0, t - 1.22) * 3)
  g.save()
  g.beginPath()
  g.rect(-254, -154, 508, 73)
  g.clip()
  for (let n = -10; n < 5; n++) {
    const x = n * 223 + offset - 109
    if (x > 255 || x < -480) continue
    box(g, x, -151, 219, 65, '#667487', 7)
    const grad = g.createLinearGradient(0, -151, 0, -88)
    for (const [a, b] of [
      [0, '#828d9d'],
      [0.16, '#e1e4dc'],
      [0.27, '#939d9e'],
      [0.45, '#485a6f'],
      [1, '#c7cacf'],
    ])
      grad.addColorStop(a, b)
    g.fillStyle = grad
    g.fillRect(x + 3, -149, 213, 60)
    for (let j = 0; j < 3; j++)
      box(g, x + 10, -144 + j * 4, 198, 1, '#363e52aa')
    box(g, x + 3, -126, 213, 28, '#0e2032')
    for (let j = 0; j < 9; j++) {
      const u = x + 9 + j * 23
      box(g, u, -122, 17, 18, '#ffecb6', 2)
      if (j % 3) city.walkways.person(g, u + 8, -112, Math.PI, 0, j + 10, 1)
    }
    box(g, x + 4, -94, 210, 4, '#2074b8')
    for (const dx of [47, 158]) {
      box(g, x + dx - 12, -127, 26, 38, '#1c2633')
      for (const d of [0, 1]) {
        const u = x + dx - 12 + d * 13 + (d ? 1 : -1) * 10 * open
        box(g, u, -127, 12, 38, '#b4c3ce')
        box(g, u + 1, -121, 10, 16, '#3b5769', 2)
      }
    }
    round(g, x + 110, -113, 10, '#185dad')
    label(g, room.place.line, x + 110, -109, 12, 'white')
  }
  g.restore()
  box(g, -254, -81, 508, 10, '#f9b742')
  for (let i = -248; i < 252; i += 4)
    for (const y of [-78, -74]) round(g, i, y, 1, '#875123')
  for (const d of [-1, 1]) {
    box(g, d * 144 - 60, 51, 120, 23, '#0b111c', 2)
    label(g, room.place.name.toUpperCase(), d * 144, 66, 11, '#f2f6fc')
  }
}
function object(g, f, k, t) {
  const { w, h, type } = f
  g.save()
  g.translate(f.x, f.y)
  box(g, 3, 5, w, h, '#0308158a', 3)
  box(g, 0, 0, w, h, '#151826', 3)
  const red = k === 'club' ? '#803d73' : '#a64232'
  if (type === 'plant') {
    for (let j = 0; j < 18; j++)
      round(
        g,
        14 + 9 * Math.sin(j * 9),
        14 + 9 * Math.cos(j * 9),
        6 - j * 0.13,
        ['#197562', '#427758', '#719344'][j % 3],
      )
  } else if (type === 'counter' || type === 'table') {
    box(g, 0, 0, w, h - 4, k === 'hotel' ? '#ded1b1' : '#a66442', 2)
    box(g, 1, 1, w - 2, 3, '#ecb06b')
    for (let j = 8; j < w - 15; j += 19) {
      round(g, j, 9, 4, '#e3ceaf')
      round(g, j, 9, 3, '#673c32')
      box(g, j + 5, 12, 3, 7, '#234940')
    }
    if (w > 70) box(g, w - 37, 6, 27, 17, '#162535', 2)
  } else if (type === 'stool') {
    round(g, 8, 7, 9, '#d7c6a9')
    round(g, 8, 7, 7, red)
  } else if (type === 'booth') {
    for (const x of [0, w - 17]) {
      box(g, x, 0, 17, h, red, 4)
      for (let i = 3; i < h - 4; i += 7) box(g, x + 2, i, 13, 2, '#ffbe8e44')
    }
    box(g, 25, 5, 43, h - 12, '#dcac76', 2)
    for (let j = 0; j < 4; j++) {
      const x = 35 + (j % 2) * 23,
        y = 15 + Math.floor(j / 2) * 21
      round(g, x, y, 7, '#faf1dc')
      round(g, x, y, 4, '#bd714b')
    }
    glow(g, w / 2, h / 2, 36, '#ffb363', 0.42)
  } else if (type === 'bench' || type === 'sofa') {
    for (let i = 0; i < 4; i++)
      box(
        g,
        1,
        1 + (i * h) / 4,
        w - 2,
        h / 4 - 2,
        type === 'sofa' ? '#216566' : '#904d29',
        1,
      )
  } else if (type === 'post') {
    box(g, 1, 0, 10, 11, '#287064')
    box(g, 3, 1, 5, 8, '#59b594')
  } else if (type === 'machine') {
    box(g, 0, 0, w, h - 4, '#2865a1', 3)
    box(g, 6, 5, 22, 12, '#b4e8f4')
    box(g, 32, 8, 17, 4, '#0c1826')
    box(g, 32, 15, 12, 3, '#ffb73a')
  } else if (type === 'crate') {
    for (let i = 0; i < 33; i++)
      box(
        g,
        3,
        3 + i * 3.4,
        w - 6,
        3,
        ['#af4b32', '#302235', '#ebc590', '#327289', '#525045'][(i * 13) % 5],
      )
  } else if (type === 'art') {
    box(g, 2, 1, w - 4, h - 6, '#ece8d1')
    for (let i = 0; i < 6; i++)
      round(
        g,
        11 + Math.abs(Math.sin(f.x + i) * 28),
        11 + i * 3,
        9 - i,
        ['#ed5642', '#254999', '#ff9e43'][i % 3],
      )
  } else if (type === 'piano') {
    for (let i = 0; i < 19; i++) {
      box(g, 3 + (i * (w - 6)) / 19, h - 13, (w - 6) / 19 - 1, 11, '#fffada')
      if (i % 3) box(g, 3 + (i * (w - 6)) / 19, h - 13, 2, 6, '#131214')
    }
  }
  g.restore()
}
export function roomView(g, game, city, courier) {
  const { width: w, height: h } = g.canvas,
    r = game.room,
    t = game.clock,
    k = r.place.kind
  const scale = Math.min(w / 554, h / 470)
  const lamp = {
    club: '#fa48cc',
    records: '#ff7353',
    gallery: '#e5faff',
    hotel: '#ffbf52',
    station: '#6ccaff',
    diner: '#ffab63',
  }[k]
  g.setTransform(1, 0, 0, 1, 0, 0)
  box(g, 0, 0, w, h, '#050a13')
  g.setTransform(scale, 0, 0, scale, w / 2, h * 0.495)
  glow(g, 0, 0, 384, lamp, 0.17)
  const rng = random(210)
  box(g, -267, -171, 534, 336, '#394052', 6)
  box(g, -262, -164, 524, 318, '#131b28', 3)
  g.save()
  g.beginPath()
  g.rect(-254, -155, 508, 305)
  g.clip()
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 16; j++) {
      const color =
        k === 'station'
          ? '#66707b'
          : k === 'club'
            ? '#302337'
            : k === 'hotel'
              ? '#685548'
              : k === 'gallery'
                ? '#a29b8d'
                : k === 'records'
                  ? '#69493c'
                  : (i + j) % 2
                    ? '#936756'
                    : '#443b41'
      box(g, -254 + i * 20, -155 + j * 20, 19.5, 19.5, color)
      box(
        g,
        -254 + i * 20,
        -155 + j * 20,
        19.5,
        19.5,
        'rgba(9,12,26,' + rng() * 0.2 + ')',
      )
    }
  if (r.station) train(g, r, city)
  else {
    box(g, -254, -155, 508, 20, '#141623')
    for (let i = 0; i < 20; i++)
      box(g, -250 + i * 25, -153, 21, 15, i % 4 ? '#485976' : '#f0ca73')
    if (k === 'club') {
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 5; j++)
          box(
            g,
            -68 + i * 20,
            -24 + j * 20,
            18,
            18,
            ['#914779', '#43355d', '#243c6a', '#5a265b'][
              (i + j + Math.floor(t * 2)) % 4
            ],
          )
    }
    if (k === 'hotel' || k === 'gallery') {
      box(g, -60, -62, 120, 198, k === 'hotel' ? '#782333' : '#756250', 2)
      for (let i of [-52, 52]) line(g, i, -61, i, 135, '#d5bb78', 2)
    }
  }
  for (const f of r.furniture) object(g, f, k, t)
  for (let j = 0; j < 6; j++) {
    const x = (j % 2 ? 1 : -1) * (36 + Math.floor(j / 2) * 88)
    const y = (r.station ? 27 : -30) + Math.sin(t * 0.85 + j) * 12
    city.walkways.person(
      g,
      x,
      y,
      t * 0.32 + j,
      4 * Math.sin(t + j),
      20 + j,
      1.2,
    )
  }
  for (const x of [-231, -132, 0, 132, 231]) {
    glow(g, x, -106, 108, lamp, 0.36)
    glow(g, x, 128, 100, lamp, 0.19)
  }
  box(g, -35, 137, 70, 14, '#0e2d2b')
  label(g, 'EXIT  ↓', 0, 148, 12, '#7affe1')
  const step = game.contract?.job.steps[game.contract.step]
  if (step?.spot && step.inside === r.place) {
    const { x, y } = step.spot
    glow(g, x, y, 53, '#ffb950', 0.66)
    round(g, x, y, 24, '#ffce6580')
    round(g, x, y, 21, '#101524c0')
    round(g, x, y, 17 + 2 * Math.sin(t * 5), '#ffcf6a')
    round(g, x, y, 14, '#141623')
    round(g, x, y, 6, '#ffe297')
    round(g, x, y, 2, '#12172b')
  }
  reelMarks(g, game)
  courier(g, r.actor, t, null, city.walkways)
  g.restore()
  label(g, r.place.name.toUpperCase(), 0, -188, 24, lamp)
  if (r.to) {
    const progress = r.elapsed / 3.25
    const fade = Math.min(
      1,
      Math.max(0, r.elapsed - 0.62) * 2.8,
      (3.25 - r.elapsed) * 2.8,
    )
    g.globalAlpha = fade
    box(g, -263, -163, 526, 318, '#060d18')
    g.save()
    g.beginPath()
    g.rect(-256, -154, 512, 300)
    g.clip()
    // Light bars and conduit passing the cutaway train, viewed from above.
    for (const d of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = d * (103 + i * 8)
        line(g, -260, y, 260, y, '#2e3645', 2)
      }
      for (let i = 0; i < 7; i++) {
        const x = ((i * 111 - r.elapsed * 560 + 3108) % 777) - 365
        box(g, x, 110 * d, 8, 36 * d, '#222d38')
        box(g, x - 20, 129 * d, 51, 3, '#daeeff')
        glow(g, x, 129 * d, 32, '#aadfff', 0.43 * fade)
      }
    }
    g.translate(0, Math.sin(t * 14) * 0.9)
    box(g, -260, -84, 520, 168, '#adb9c4', 7)
    box(g, -254, -76, 508, 152, '#303843')
    for (let x = -250; x < 250; x += 14) box(g, x, -75, 13, 150, '#515766')
    for (const d of [-1, 1]) {
      const y = d * 60
      for (const x of [-225, -74, 74, 225]) {
        box(g, x - 38, y - 15, 76, 30, '#1c344f', 4)
        for (let i = -1; i <= 1; i++) {
          const u = x + i * 24
          box(g, u - 11, y - 13, 22, 25, '#3485ae', 3)
          box(g, u - 9, y + 8 * d, 18, 3, '#86cce0', 1)
          if ((x + i + 1) % 3)
            city.walkways.person(
              g,
              u,
              y - d * 7,
              d > 0 ? 0 : Math.PI,
              0,
              Math.abs(x + i),
              1.6,
            )
        }
      }
      for (const x of [-150, 0, 150]) {
        box(g, x - 31, d * 68 - 4, 62, 8, '#0e1e2b')
        for (let k = 0; k < 2; k++)
          box(g, x - 29 + 30 * k, d * 68 - 3, 28, 6, '#a2b3c2')
        round(g, x, y * 0.68, 5, '#0c1826')
        round(g, x - 1, y * 0.68 - 1, 4, '#abb7c4')
        glow(g, x, y, 58, '#c9eeff', 0.23 * fade)
      }
    }
    courier(
      g,
      { x: -148, y: 0, a: Math.PI / 2, stride: 0, speed: 0 },
      t,
      null,
      city.walkways,
    )
    g.restore()
    label(g, 'NEXT STOP', 0, -110, 16, '#72d6ff')
    box(g, -110, -24, 220, 48, '#041323', 6)
    label(
      g,
      r.to.name.toUpperCase(),
      0,
      5,
      Math.min(20, 375 / r.to.name.length),
      '#ffffff',
    )
    box(g, -90, 14, 180, 2, '#1e2d39')
    box(g, -90, 14, 180 * progress, 2, lamp)
    g.globalAlpha = 1
  }
}
