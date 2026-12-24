// Draw the open texture set from geometry and seeded noise. These textures
// share the game's UVs but take no pixels or colors from local media.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { blockCrops, files, photoFile, streets, fleet } from '../src/samples.js'
import { wallNames } from '../src/facades.js'

function paint({ name, seed, streets, fleet, walls, crop }) {
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  function rect(x, y, w, h, c) {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  function start(w, h, c) {
    canvas.width = w
    canvas.height = h
    if (c) rect(0, 0, w, h, c)
  }
  function oval(x, y, w, h, c) {
    g.beginPath()
    g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
    g.fillStyle = c
    g.fill()
  }
  function grain(n) {
    for (let i = 0; i < n; i++)
      rect(
        rand() * canvas.width,
        rand() * canvas.height,
        1 + rand() * 5,
        2,
        rand() < 0.5 ? '#ffffff10' : '#080a1830',
      )
  }
  const neon = [
    '#ff5270',
    '#59dfff',
    '#ffba4b',
    '#ff73ce',
    '#64ffcd',
    '#806fff',
    '#2392ff',
  ]
  if (name === 'walkers') {
    start(168, 480)
    for (let j = 0; j < 20; j++) {
      const coat = pick([...neon, '#acbeda', '#d9c7b4', '#566188'])
      const hair = pick(['#27202b', '#5a3825', '#e7b662', '#141523'])
      for (let f = 0; f < 7; f++) {
        const x = 12 + 24 * f,
          y = 12 + 24 * j,
          s = 5 * Math.sin((2 * Math.PI * f) / 7)
        for (const d of [-1, 1]) {
          oval(x + 2 * d, y + 1 + d * s, 2.1, 3.8, '#1b2435')
          oval(x + 6 * d, y - d * s, 2.1, 3.2, coat)
          oval(x + 6 * d, y - d * s - 2, 1.5, 1.5, '#e6b893')
        }
        oval(x, y, 6, 5, coat)
        oval(x, y - 2, 3.8, 4.2, hair)
        oval(x - 1, y - 4, 2, 1, '#ffffff3b')
      }
    }
  } else if (name === 'coupes' || name === 'taxis') {
    start(1080, 1488, '#88838a')
    grain(25000)
    const paints = [
      '#ffbb19',
      '#ffb520',
      '#d9e8ff',
      '#497dff',
      '#283850',
      '#bd4268',
      '#69cfce',
      '#ffc324',
      '#edf5ff',
      '#fa3341',
    ]
    fleet.forEach(([sheet, x, y, w, h, angle], i) => {
      if (sheet !== name) return
      g.save()
      g.translate(x, y)
      g.rotate(angle)
      g.scale(w / 44, h / 110)
      rect(-22, -55, 44, 110, paints[i])
      rect(-19, -29, 38, 64, '#111a30')
      rect(-16, -26, 32, 12, '#325473')
      rect(-15, 20, 30, 10, '#29415b')
      rect(-16, -11, 32, 29, paints[i])
      rect(-14, -10, 28, 2, '#ffffff70')
      rect(-21, -47, 3, 95, '#ffffff64')
      rect(17, -48, 5, 99, '#060d2649')
      rect(-20, 49, 40, 4, '#101932')
      for (const d of [-1, 1]) {
        rect(14 * d - 5, -53, 10, 5, '#fffada')
        rect(14 * d - 5, 46, 10, 6, '#ff334c')
      }
      if ([0, 1, 7].includes(i)) rect(-12, -2, 24, 7, '#fffcd6')
      g.restore()
    })
  } else if (name === 'facades') {
    start(512, 192 * walls)
    for (let j = 0; j < walls; j++) {
      const y = j * 192
      rect(
        0,
        y,
        512,
        192,
        'hsl(' + (205 + j * 3) + ' 24% ' + (13 + j * 0.65) + '%)',
      )
      for (let v = 0; v < 192; v += 24) {
        const light = pick(['#ffcc7b', '#8bcaff', '#ffe8ca', neon[j % 7]])
        for (let x = 0; x < 512; x += 16) {
          rect(x + 1, y + v + 2, 13, 18, rand() < 0.24 ? light : '#0b172b91')
          rect(x + 1, y + v + 2, 13, rand() * 16, '#19234088')
          rect(x, y + v + 20, 16, 1, '#ffffff42')
        }
      }
      if (j >= 12) rect(0, y + 160, 512, 10, neon[j % 7])
    }
    grain(90000)
  } else if (name === 'billboards') {
    start(192, 3136)
    for (let j = 0; j < 49; j++) {
      const k = Math.floor(j / 7),
        y = j * 64
      rect(0, y, 192, 64, neon[k])
      rect(0, y, 192, 64, '#09043176')
      for (let x = -50; x < 192; x += 48)
        rect(x + 6 * (j % 7), y, 18, 64, neon[k])
      g.font = '900 27px sans-serif'
      g.textAlign = 'center'
      g.shadowColor = '#182044'
      g.shadowBlur = 6
      g.fillStyle = '#fff'
      g.fillText(
        [
          'NIGHTSHIFT',
          'NYC',
          'MIDNIGHT',
          'ON AIR',
          'UPTOWN',
          'TURBO',
          '24 / 7',
        ][k],
        96,
        y + 42,
        180,
      )
      g.shadowBlur = 0
    }
  } else if (name === 'plazas') {
    start(2560, 1920, '#525368')
    for (let f = 0; f < 13; f++) {
      const x = (f % 4) * 640,
        y = Math.floor(f / 4) * 480
      for (let i = 0; i < 18; i++)
        rect(x + 55, y + 12 + i * 9, 260, 7, '#f03755')
      for (let i = 0; i < 110; i++) {
        const u = x + 15 + ((i * 107) % 610) + Math.sin(i) * f
        const v = y + 20 + ((i * 43) % 440) + Math.cos(i) * f
        oval(u, v, 6, 5, neon[i % 7])
        oval(u, v, 3, 3, '#151326')
      }
    }
  } else if (name.startsWith('park')) {
    start(1536, 1280, '#234036')
    for (let i = 0; i < 5600; i++) {
      const x = rand() * 1536,
        y = rand() * 1280,
        r = rand() * 27 + 5
      oval(x + 6, y + 5, r, r, '#0e242943')
      oval(
        x,
        y,
        r,
        r,
        pick(['#45815049', '#396e5b61', '#17364088', '#62994e35']),
      )
    }
    grain(90000)
  } else if (name.startsWith('street')) {
    const n = Number(name.slice(6))
    const [left, top, w, h] = streets[n]
    start(w * 3, h * 3, '#464656')
    grain(w * h * 0.9)
    g.scale(3, 3)
    g.translate(-left, -top)
    const cuts = {
      36: [643, 345, 82, 232],
      40: [627, 280, 92, 361],
      32: [676, 12, 95, 368],
      42: [618, 69, 82, 367],
      37: [875, 119, 346, 129],
      38: [875, 324, 346, 134],
    }
    function lane(x, y, w, h) {
      const vertical = h > w
      g.save()
      g.translate(x + w / 2, y + h / 2)
      if (!vertical) g.rotate(Math.PI / 2)
      const r = Math.min(w, h) / 2,
        l = Math.max(w, h)
      for (const d of [-1, 1]) {
        rect(d * r * 0.93, -l / 2, 1, l, '#fff3c77a')
        rect(d * 1.5, -l / 2, 1, l, '#f6b753cf')
        for (let v = -l / 2; v < l / 2 - 10; v += 21)
          rect(d * r * 0.5, v, 1, 10, '#eaefff9c')
      }
      g.restore()
    }
    if (cuts[n]) lane(...cuts[n])
    if (n === 32) lane(151, 438, 343, 81)
    for (const [key, x, y, w, h] of [
      [37, 621, 120, 142, 131],
      [42, 594, 481, 143, 79],
    ]) {
      if (n !== key) continue
      for (let i = 0; i < w - 3; i += 7)
        for (const v of [y - 12, y + h]) rect(x + i, v, 3, 12, '#eaefffaa')
      for (let i = 0; i < h - 3; i += 7)
        for (const u of [x - 12, x + w]) rect(u, y + i, 12, 3, '#eaefffaa')
    }
  } else {
    start(2560, 1440, '#292c3b')
    for (let y = 0; y < 1440; y += 240)
      for (let x = 0; x < 2560; x += 320) {
        rect(x, y, 315, 235, '#111728')
        rect(
          x + 9,
          y + 8,
          302,
          220,
          pick(['#474956', '#373747', '#3b4558', '#4b4050']),
        )
        rect(x + 18, y + 18, 285, 198, '#17192a6a')
        for (let k = 0; k < 4; k++) {
          const u = x + 22 + rand() * 200,
            v = y + 28 + rand() * 140
          rect(u + 7, v + 8, 56, 37, '#111626')
          rect(u, v, 56, 37, '#66687a')
          for (let t = 0; t < 6; t++)
            rect(u + 4, v + 4 + t * 5, 47, 3, '#33384d')
        }
        rect(x + 10, y + 6, 115, 3, pick(neon))
      }
    grain(120000)
  }
  // Keep only what the game draws. The grain above still covers the full
  // frame, so the crop never changes the pixels that remain.
  if (crop) {
    const [x, y, w, h] = crop
    const kept = g.getImageData(x, y, w, h)
    start(w, h)
    g.putImageData(kept, 0, 0)
  }
  return canvas
    .toDataURL(name === 'walkers' ? 'image/png' : 'image/jpeg', 0.86)
    .split(',')[1]
}
mkdirSync('public/art', { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true })
  for (const [i, name] of files.entries()) {
    const bytes = await page.evaluate(paint, {
      name,
      seed: i + 149,
      streets,
      fleet,
      walls: wallNames.length,
      crop: blockCrops[name],
    })
    writeFileSync('public/art/' + photoFile(name), Buffer.from(bytes, 'base64'))
  }
} finally {
  await browser.close()
}
