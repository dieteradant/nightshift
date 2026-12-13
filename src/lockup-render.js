import { box, line, glow } from './city.js'
import { bodyFor } from './vehicles.js'
import { specs } from './models.js'
import { condition } from './service.js'
import { random } from './random.js'
import { stands, prices, selectedSpace, streetCopy } from './lockup.js'

function text(g, label, x, y, size, color) {
  g.font = 'italic 800 ' + size + 'px "Barlow Condensed"'
  g.textAlign = 'center'
  g.fillStyle = color
  g.fillText(label, x, y)
}

function workbench(g, x) {
  box(g, x + 3, 90, 75, 47, '#040c169e', 4)
  box(g, x, 86, 74, 46, '#101523', 3)
  box(g, x + 2, 88, 70, 39, '#9b3b32', 2)
  box(g, x + 3, 89, 68, 31, '#454e5a', 2)
  for (const dx of [6, 39]) {
    box(g, x + dx, 122, 28, 2, '#f7754e')
    box(g, x + dx + 7, 122, 15, 2, '#e4e6f4')
  }
  for (const dx of [11, 17, 23, 29]) {
    const len = 12 + dx * 0.3
    line(g, x + dx, 95, x + dx, 95 + len, '#ccd5de', 1.8)
    box(g, x + dx - 2, 94, 4, 4, '#adb4ba', 1)
  }
  box(g, x + 40, 94, 24, 18, '#152637', 2)
  box(g, x + 42, 96, 20, 13, '#318d8c', 1)
  for (let i = 0; i < 5; i++)
    box(g, x + 44, 98 + i * 2, 8 + Math.sin(i) * 6, 1, '#93ffda')
  glow(g, x + 52, 103, 23, '#45eaba', 0.25)
}

function lift(g, game, sprites, i) {
  const x = stands[i],
    lot = game.lockup,
    saved = lot.cars[i],
    live = streetCopy(game, i),
    car = live || saved,
    open = i < lot.capacity,
    near = selectedSpace(game) === i,
    color = near
      ? '#fffad3'
      : live
        ? '#6acbff'
        : saved
          ? '#64ffde'
          : open
            ? '#ffcd77'
            : '#a0afc6'
  g.save()
  g.translate(x, 0)
  box(g, -71, -110, 142, 171, '#050c1859', 4)
  for (const d of [-1, 1]) {
    const rail = d * 53
    box(g, rail - 2, -109, 4, 135, open ? '#faf2b586' : '#b9c9de42')
    box(g, rail - 7, -62, 14, 39, '#09121e', 2)
    box(g, rail - 5, -60, 10, 35, '#b48443', 2)
    for (let k = 0; k < 4; k++)
      line(g, rail - 5, -57 + k * 8, rail + 5, -52 + k * 8, '#2d2925', 4)
    box(g, rail - 4, -23, 8, 2, color)
    box(g, d * 23 - 5, -98, 10, 115, '#0d1620aa', 2)
    for (let j = 0; j < 19; j++)
      box(g, d * 23 - 4, -96 + 6 * j, 8, 2, '#5d70838a')
  }
  box(g, -64, -149, 128, 26, '#050d19', 3)
  text(g, '0' + (i + 1), -45, -130, 19, color)
  line(g, -28, -144, -28, -128, '#58697e')
  text(
    g,
    car ? specs(car).name.toUpperCase() : open ? 'AVAILABLE' : 'LOCKED',
    17,
    -130,
    16,
    '#e2edf9',
  )
  box(g, -48, -119, 96, 3, color, 1)
  glow(g, 0, -117, 85, color, near ? 0.34 : 0.21)
  glow(g, 0, -45, 85, color, near ? 0.18 : 0.065)
  if (saved && !live) {
    for (const d of [-1, 1]) {
      glow(g, d * 17, -95, 30, '#8dcfff', 0.22)
      glow(g, d * 15, 12, 23, '#ff453c', near ? 0.4 : 0.15)
    }
    const sprite = bodyFor(sprites, car)
    const scale = 108 / sprite.dh
    g.drawImage(
      sprite.canvas,
      -27 * scale,
      -42 - 40 * scale,
      54 * scale,
      80 * scale,
    )
  } else {
    text(g, live ? 'OUT' : open ? '+' : '0' + (i + 1), 0, -28, 49, '#c9dded50')
  }
  const starter = lot.starter === i
  const tag = live
    ? 'RECALL'
    : saved
      ? (starter ? '★  ' : '') +
        condition(car) +
        '%  /  N₂O ' +
        Math.round(car.fuel) +
        '%'
      : open
        ? 'EMPTY'
        : '$' + prices[i].toLocaleString('en-US')
  box(g, -61, 30, 122, 25, near ? color : '#0a1624', 3)
  text(g, tag, 0, 47, 14, near ? '#101e2b' : color)
  if (near) {
    for (const d of [-1, 1]) line(g, d * 66, -108, d * 66, 54, color, 2)
  }
  g.restore()
}

export function drawLockup(g, game, city, courier, sprites) {
  const { width: w, height: h } = g.canvas
  const scale = Math.min(w / 554, h / 530),
    t = game.clock
  const rng = random(827)
  g.setTransform(1, 0, 0, 1, 0, 0)
  box(g, 0, 0, w, h, '#040b16')
  g.setTransform(scale, 0, 0, scale, w / 2, h * 0.515)
  glow(g, 0, -42, 429, '#35899f', 0.25)
  box(g, -264, -166, 528, 330, '#415464', 7)
  box(g, -261, -163, 522, 324, '#0c1421', 6)
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 7; j++) {
      const v = 31 + Math.floor(rng() * 9)
      box(
        g,
        -252 + i * 42,
        -151 + j * 43,
        41.5,
        42.5,
        'rgb(' + v + ',' + (v + 11) + ',' + (v + 22) + ')',
      )
    }
  for (let i = 0; i < 800; i++)
    box(g, -250 + 500 * rng(), -150 + 300 * rng(), 2 * rng(), 1, '#ffffff0d')
  for (const d of [-1, 1]) {
    box(g, d * 250 - 2, -147, 4, 283, '#43586d')
    for (let k = 0; k < 8; k++)
      box(g, d * 250 - 3, -141 + 36 * k, 6, 3, '#151c25')
    for (let j = 0; j < 2; j++) {
      const y = -94 + j * 144
      box(g, d * 250 - 1.6, y, 3.2, 36, '#b7efff')
      glow(g, d * 249, y + 18, 57, '#439fff', 0.26)
    }
    workbench(g, d < 0 ? -244 : 170)
    for (let i = 0; i < 8; i++)
      line(g, d * (47 + i * 14), 139, d * (52 + i * 14), 131, '#dfad5d', 5)
  }
  for (let i = 0; i < 3; i++) lift(g, game, sprites, i)
  for (let d of [-1, 1]) {
    line(g, d * 164, 77, d * 40, 77, '#8ea4b753', 1.8)
    line(g, d * 164, 117, d * 40, 117, '#8ea4b753', 1.8)
    for (let i = 0; i < 3; i++) {
      const x = d * (70 + 18 * i)
      line(g, x - d * 6, 90, x, 97, '#8294a585', 3)
      line(g, x, 97, x - d * 6, 104, '#8294a585', 3)
    }
  }
  box(g, -36, 131, 72, 22, '#0b2d32', 3)
  text(g, 'EXIT  ↓', 0, 147, 15, '#96ffe1')
  text(g, 'MOTOR WORKS', 0, -200, 28, '#ffcb71')
  text(g, game.room.place.name.toUpperCase(), 0, -179, 14, '#bed1e2')
  text(
    g,
    'Walk to a car to drive it   /   Manage spaces at the wrench',
    0,
    189,
    16,
    '#bdd0df',
  )
  courier(g, game.room.actor, t, null, city.walkways)
}
