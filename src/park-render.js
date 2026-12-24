import {nearbyProps,rockFaces} from './park-objects.js'
import { tavern, wings, hills, bridges } from './terrain.js'
import { W, RX, RY, parkBottom, parkTop } from './broadway.js'
import {
  parkRoads,
  parkPaths,
  alongRoad,
  lakes,
  bankContact,
  parkPoint,
  parkX,
  parkY,
} from './park.js'
import { random } from './random.js'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
function trace(points) {
  const path = new Path2D()
  for (const p of points) path.lineTo(p.x, p.y)
  return path
}
function spill(g, x, y, r, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(0.4, color.slice(0, 7) + '34')
  grad.addColorStop(1, color.slice(0, 7) + '00')
  g.fillStyle = grad
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
function crown(rng, i) {
  const g = canvas(150, 150)
  g.translate(75, 75)
  spill(g, 7, 10, 68, '#02080ef5')
  const palette = [
    ['#071719', '#102d29', '#1a4740', '#326455'],
    ['#0b171b', '#172f2f', '#274e40', '#547754'],
    ['#121a1a', '#262e25', '#444933', '#797243'],
  ][i % 3]
  // Clumps of foliage cast overlapping shadows; lighter leaves face northwest.
  for (let k = 0; k < 55; k++) {
    const a = k * 2.4,
      r = Math.sqrt(1 - k / 55) * 40
    const x = r * Math.cos(a),
      y = r * Math.sin(a),
      s = 11 + rng() * 10
    const color = g.createRadialGradient(x - s * 0.32, y - s * 0.44, 0, x, y, s)
    color.addColorStop(0, palette[2])
    color.addColorStop(0.64, palette[1])
    color.addColorStop(1, palette[0] + '44')
    g.fillStyle = color
    g.fillRect(x - s, y - s, 2 * s, 2 * s)
    for (let j = 0; j < 68; j++) {
      const t = rng() * 6.28,
        d = Math.sqrt(rng()) * s
      const u = d * Math.cos(t),
        v = d * Math.sin(t)
      g.fillStyle =
        palette[
          Math.min(
            3,
            Math.max(0, Math.floor(rng() * 2.9 - ((v + u) / s) * 0.8)),
          )
        ] + 'ab'
      g.fillRect(x + u, y + v, rng() * 3 + 1, rng() * 3 + 1)
    }
  }
  return g.canvas
}
const left = W + RX,
  right = 4 * W - RX,
  top = parkTop + RY,
  bottom = parkBottom - RY
const paths = parkPaths.map(trace)

export class ParkScene {
  constructor(photos, roads) {
    this.photos = photos
    this.light = slopeLight()
    this.shrubs = landscaping(random(216))
    const rng = random(8859)
    this.trees = Array.from({ length: 12 }, (_, i) => crown(rng, i))
    this.bands = new Map()
    const add = (x, y, item) => {
      const k = Math.floor(y / 400)
      if (!this.bands.has(k)) this.bands.set(k, [])
      this.bands.get(k).push({ x, y, ...item })
    }
    this.edges = new Path2D()
    this.roads = parkRoads.map((road) => {
      const path = trace(road.points)
      this.edges.addPath(path)
      return { path, cross: road.cross }
    })
    for (const lake of lakes) {
      for (const [i, p] of lake.entries()) {
        const q = lake[(i + 1) % lake.length],
          d = Math.hypot(q.x - p.x, q.y - p.y)
        for (let s = 15; s < d; s += 110)
          add(p.x + ((q.x - p.x) * s) / d, p.y + ((q.y - p.y) * s) / d, {
            lamp: true,
            shore: true,
          })
      }
    }
    nearbyProps(3000,-15000,3000,10500,p=>{
      if(p.kind==='lamp')add(p.x,p.y,{lamp:true})
      else if(p.kind==='rock')add(p.x,p.y,p)
      else add(p.x,p.y,{...p,img:this.trees[p.seed%12]})
    })
    for (const hill of hills) {
      for (let i = 0; i < 42; i++) {
        const t = rng() * Math.PI * 2
        add(
          hill.x + Math.cos(t) * hill.rx * 0.79,
          hill.y + Math.sin(t) * hill.ry * 0.79,
          { img: this.shrubs, size: 55 + rng() * 110 },
        )
      }
    }
    this.lakes = lakes.map(trace)
    const tiles = canvas(80, 80)
    tiles.fillStyle = '#515454'
    tiles.fillRect(0, 0, 80, 80)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        tiles.fillStyle = rng() > 0.5 ? '#434747' : '#393e40'
        tiles.fillRect(i * 20, j * 20, 19, 19)
      }
    this.stone = tiles.createPattern(tiles.canvas, 'repeat')
    for (const a of [left + 25, right - 25])
      for (let b = top + 65; b < bottom; b += 135) add(a, b, { lamp: true })
    for (const b of [top + 25, bottom - 25])
      for (let a = left + 60; a < right; a += 135) add(a, b, { lamp: true })
    for (const [u, v] of [
      [117, 898],
      [201, 895],
      [203, 938],
      [198, 1015],
      [136, 985],
      [147, 951],
      [168, 858],
      [169, 1690],
      [229, 1656],
      [243, 1679],
      [227, 1696],
      [168, 295],
      [152, 365],
      [223, 306],
    ]) {
      add(parkX(u), parkY(v), { lamp: true, flood: true })
    }
    const pavement = canvas(256, 512)
    pavement.drawImage(roads.avenue[1], 0, 0, 256, 512)
    pavement.fillStyle = '#192630ac'
    pavement.fillRect(0, 0, 256, 512)
    this.surface = pavement.createPattern(pavement.canvas, 'repeat')
    const waves = canvas(512, 512)
    waves.fillStyle = '#0a263b'
    waves.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 19000; i++) {
      waves.fillStyle = rng() > 0.5 ? '#5ea1ae13' : '#08162535'
      waves.fillRect(rng() * 512, rng() * 512, 3 + 19 * rng(), rng() * 2)
    }
    this.water = waves.createPattern(waves.canvas, 'repeat')
  }
  draw(g, view, time) {
    const { x, y, w, h } = view
    if (
      x + w / 2 < left - 240 ||
      x - w / 2 > right ||
      y + h / 2 < top ||
      y - h / 2 > bottom + 240
    )
      return
    const nearby = []
    for (
      let k = Math.floor((y - h / 2 - 160) / 400);
      k <= Math.floor((y + h / 2 + 160) / 400);
      k++
    )
      for (const item of this.bands.get(k) || [])
        if (Math.abs(item.x - x) < w / 2 + 160) nearby.push(item)
    g.save()
    g.beginPath()
    g.rect(left, top, right - left, bottom - top)
    g.clip()
    const tile = (parkBottom - parkTop) / 5
    for (let i = 0; i < 5; i++) {
      const y0 = parkTop + tile * i
      if (y0 > y + h / 2 || y0 + tile < y - h / 2) continue
      const ground = this.photos['park' + i]
      if (ground) g.drawImage(ground, W, y0, W * 3, tile + 1)
      else {
        // Still downloading. Hold the average color of the photographs.
        g.fillStyle = '#26493e'
        g.fillRect(W, y0, W * 3, tile + 1)
      }
    }
    g.fillStyle = '#09281dc1'
    g.fillRect(x - w / 2, y - h / 2, w, h)
    for (const tree of nearby) {
      if(view.relief&&tree.kind){
        const r=tree.size
        spill(g,tree.x+r*.44,tree.y+r*.32,r*1.55,'#020811f9')
        g.fillStyle='#06131660'
        g.beginPath()
        g.ellipse(tree.x+r*.45,tree.y+r*.38,r*1.23,r*.76,.69,0,Math.PI*2)
        g.fill()
      }else if(tree.kind==='rock'){
        rockFaces(tree,()=>0,(a,b,c,color)=>{
          g.fillStyle='rgb('+color.map(v=>Math.round(v*255)).join(',')+')'
          g.beginPath()
          g.moveTo(a[0],a[1])
          g.lineTo(b[0],b[1])
          g.lineTo(c[0],c[1])
          g.fill()
        })
      }else if (tree.img)
        g.drawImage(
          tree.img,
          tree.x - tree.size / 2,
          tree.y - tree.size / 2,
          tree.size,
          tree.size,
        )
    }
    g.lineCap = 'round'
    g.lineJoin = 'round'
    const stroke = (path, width, color) => {
      g.lineWidth = width
      g.strokeStyle = color
      g.stroke(path)
    }
    for (const path of paths) {
      stroke(path, 21, '#192a29')
      stroke(path, 16, '#636359')
    }
    for (const path of this.lakes) {
      path.closePath()
      stroke(path, 38, '#152e2d')
      stroke(path, 21, '#59615c')
      stroke(path, 9, '#122226')
      g.fillStyle = this.water
      g.fill(path)
    }
    // Stone coping and pedestrian apron around the park perimeter.
    for (const [width, color] of [
      [84, '#081618a0'],
      [69, '#736750'],
      [60, this.stone],
      [4, '#b9ae98'],
    ]) {
      g.lineWidth = width
      g.strokeStyle = color
      g.strokeRect(left, top, right - left, bottom - top)
    }
    if (Math.abs(y - parkY(1337)) < h / 2 + 200) terrace(g, time)
    // The road cuts through the canopy. Draw the kerbs together so the
    // junctions are open, then place the centres and shoulders above them.
    stroke(this.edges, 149, '#081616aa')
    stroke(this.edges, 137, '#777765')
    stroke(this.edges, 134, '#4b504a')
    stroke(this.edges, 106, '#152427')
    stroke(this.edges, 100, this.surface)
    g.setLineDash([14, 18])
    for (const road of this.roads)
      stroke(road.path, 2, road.cross ? '#ebbb62cc' : '#f1ecd578')
    g.setLineDash([])
    if(!view.relief)for (const h of hills) {
      if (
        Math.abs(x - h.x) > w / 2 + h.rx ||
        Math.abs(y - h.y) > view.h / 2 + h.ry
      )
        continue
      g.drawImage(this.light, h.x - h.rx, h.y - h.ry, 2 * h.rx, 2 * h.ry)
    }
    if (
      this.photos.park4 &&
      Math.abs(x - tavern.x) < w / 2 + 285 &&
      Math.abs(y - tavern.y) < h / 2 + 355
    )
      restaurant(g, this.photos.park4, view)
    g.globalCompositeOperation = 'lighter'
    for (const lamp of nearby) {
      if (!lamp.lamp) continue
      const { x: a, y: b } = lamp
      if (lamp.flood) {
        spill(g, a, b, 168, '#bce3ff75')
        spill(g, a, b, 37, '#fff0cd99')
        continue
      }
      if (lamp.shore) {
        const phase = Math.sin(a + time * 1.35)
        for (let i = 0; i < 24; i++) {
          const dx = Math.cos(i * 8 + a + phase) * (2 + i * 0.34)
          g.fillStyle = 'rgba(255,195,95,' + (0.34 - i * 0.013) + ')'
          g.fillRect(a + dx - 4, b + i * 2, 9 + phase * 2, 1.3)
        }
      }
      spill(g, a, b, lamp.shore ? 56 : 120, '#ffb54596')
      spill(g, a, b, 24, '#ff9b37ff')
      g.fillStyle = '#fff4bf'
      g.beginPath()
      g.arc(a, b, 3.8, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    if (Math.abs(x - W) < w / 2 + 145 && Math.abs(y - parkBottom) < h / 2 + 145)
      circle(g, this.surface, time)
  }
}

function disk(g, x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}
function fountain(g, x, y, r, time) {
  g.save()
  g.translate(x, y)
  for (const [size, color] of [
    [1, '#0e1e21'],
    [0.97, '#c7ab7b'],
    [0.9, '#736453'],
    [0.83, '#123b4c'],
    [0.78, '#216472'],
  ])
    disk(g, 0, 0, size * r, color)
  for (let i = 0; i < 38; i++) {
    const a = (i * 2 * Math.PI) / 38
    const radius = r * (0.58 + 0.04 * Math.sin(time * 3 + i * 8))
    const dx = Math.cos(a) * radius,
      dy = Math.sin(a) * radius
    spill(g, dx, dy, 11, '#57d6ffb0')
    disk(g, dx, dy, 1.3, '#ecffff')
  }
  disk(g, 0, 0, r * 0.31, '#af935e')
  disk(g, 0, 0, r * 0.23, '#2a342c')
  disk(g, -2, -2, r * 0.16, '#a39464')
  g.restore()
}
function terrace(g, time) {
  const x = parkX(204),
    y = parkY(1337)
  g.save()
  g.translate(x, y)
  disk(g, 0, 0, 153, '#705240')
  for (let j = -10; j <= 10; j++) {
    const h = Math.sqrt(152 * 152 - (j * 14) ** 2)
    for (let i = -h; i < h - 8; i += 10) {
      g.fillStyle = (j + Math.floor(i / 10)) % 2 ? '#98745a' : '#866047'
      g.fillRect(i, j * 14 - 6, 9, 13)
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      g.fillStyle = '#bc956e'
      g.fillRect(sign * (150 + i * 5), -62, 3, 124)
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    const x = Math.cos(a) * 135,
      y = Math.sin(a) * 135
    spill(g, x, y, 58, '#ffb453fa')
    disk(g, x, y, 4, '#fff9c8')
  }
  fountain(g, 0, 0, 59, time)
  g.restore()
}
function circle(g, surface, time) {
  g.save()
  g.translate(W, parkBottom)
  disk(g, 0, 0, 137, '#a89f89')
  disk(g, 0, 0, 133, surface)
  g.strokeStyle = '#ead9ad9e'
  g.lineWidth = 2
  g.setLineDash([12, 14])
  g.beginPath()
  g.arc(0, 0, 97, 0, Math.PI * 2)
  g.stroke()
  g.setLineDash([])
  disk(g, 0, 0, 61, '#eee2b3')
  disk(g, 0, 0, 58, '#476142')
  fountain(g, 0, 0, 44, time)
  for (let i = 0; i < 16; i++) {
    const x = Math.cos((i * Math.PI) / 8) * 52,
      y = Math.sin((i * Math.PI) / 8) * 52
    spill(g, x, y, 27, '#ffc452e8')
    disk(g, x, y, 2, '#ffffcd')
  }
  g.restore()
}

function slopeLight() {
  const g = canvas(256, 256),
    map = g.createImageData(256, 256)
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const u = x / 128 - 1,
        v = y / 128 - 1
      const r = Math.max(0, 1 - u * u - v * v)
      const light = (-u * 0.65 - v) * r * 1.6 + r * r * 0.14
      const i = (y * 256 + x) * 4
      map.data[i] = light > 0 ? 204 : 1
      map.data[i + 1] = light > 0 ? 224 : 7
      map.data[i + 2] = light > 0 ? 195 : 15
      map.data[i + 3] = Math.abs(light) * (light > 0 ? 108 : 238)
    }
  g.putImageData(map, 0, 0)
  return g.canvas
}
function landscaping(rng) {
  const g = canvas(216, 216)
  g.translate(108, 108)
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2,
      r = 72 * Math.sqrt(rng()),
      x = Math.cos(a) * r,
      y = Math.sin(a) * r
    const radius = 7 + rng() * 15
    const stone = i % 6 === 0
    disk(g, x + 3, y + 4, radius, '#09121188')
    const shade = g.createLinearGradient(
      x - radius,
      y - radius,
      x + radius,
      y + radius,
    )
    shade.addColorStop(0, stone ? '#909688' : '#708552')
    shade.addColorStop(0.4, stone ? '#4a554f' : '#244435')
    shade.addColorStop(1, '#0b191d')
    disk(g, x, y, radius, shade)
    for (let j = 0; j < 20; j++) {
      g.fillStyle = j % 3 ? '#131a223f' : stone ? '#b1b8a964' : '#87ae6396'
      g.fillRect(
        x + (rng() - 0.5) * radius * 1.5,
        y + (rng() - 0.5) * radius * 1.5,
        2,
        2,
      )
    }
  }
  return g.canvas
}
function garden(g, x, y, w, h) {
  g.save()
  g.translate(x, y)
  g.fillStyle = '#192e25'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < w; i += 8)
    for (let j = 0; j < h; j += 8) {
      disk(g, i, j, 6, '#27422c')
      disk(g, i - 1, j - 1, 4, '#486644')
      disk(g, i - 2, j - 1, 1.8, (i + j) % 3 ? '#eec8ad' : '#ff8294')
    }
  g.restore()
}
function restaurant(g, photo, view) {
  g.save()
  g.translate(tavern.x, tavern.y)
  // Access from Central Park West to the restaurant's carriage court.
  const drive = new Path2D()
  drive.moveTo(-280, -288)
  drive.lineTo(129, -288)
  for (const [w, color] of [
    [99, '#a69074'],
    [91, '#424347'],
    [2, '#b3a995'],
  ]) {
    g.lineWidth = w
    g.strokeStyle = color
    g.stroke(drive)
  }
  g.fillStyle = '#645041'
  g.beginPath()
  g.roundRect(-145, -237, 268, 373, 40)
  g.fill()
  for (let i = -136; i < 110; i += 12)
    for (let j = -218; j < 113; j += 9) {
      g.fillStyle = (i + j) % 3 ? '#826456' : '#956e59'
      g.fillRect(i, j, 11, 8)
    }
  garden(g, -149, -213, 18, 308)
  garden(g, 105, -206, 18, 295)
  garden(g, -110, 108, 211, 12)
  for (let i = -3; i <= 3; i++) {
    for (let k = 0; k < 4; k++) {
      const x = i * 31,
        y = -102 - 32 * k
      if (!i) continue
      for (const d of [-1, 1]) disk(g, x + 10 * d, y, 3, '#302722')
      disk(g, x + 2, y + 2, 8, '#1b1c21')
      disk(g, x, y, 7.3, k % 2 ? '#e6d5aa' : '#d9b786')
      disk(g, x, y, 2, '#ffffdd')
    }
  }
  // Warm strings of lights over the dining terrace.
  for (let i = 0; i < 4; i++) {
    for (let j = -9; j <= 9; j++) {
      const x = j * 13,
        y = -228 + i * 40 + 12 * Math.cos(j * 0.17)
      spill(g, x, y, 26, '#ffb23ed9')
      disk(g, x, y, 2.4, '#fffada')
    }
  }
  for (const [i, [x, y, w, h]] of wings.entries()) {
    const scale = 1.054
    const dx = (tavern.x - view.x) * (scale - 1),
      dy = (tavern.y - view.y) * (scale - 1)
    const u = x * scale + dx,
      v = y * scale + dy
    g.fillStyle = '#15101590'
    g.fillRect(x + 10, y + 11, w + 8, h + 9)
    const p = [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]
    for (let n = 0; n < 4; n++) {
      const a = p[n],
        b = p[(n + 1) % 4]
      g.beginPath()
      g.moveTo(...a)
      g.lineTo(...b)
      g.lineTo(b[0] * scale + dx, b[1] * scale + dy)
      g.lineTo(a[0] * scale + dx, a[1] * scale + dy)
      g.closePath()
      g.fillStyle = n % 2 ? '#6c4a2d' : '#886148'
      g.fill()
      for (let k = 0; k < 8; k++) {
        const t = k / 8
        const f = a[0] + t * (b[0] - a[0]),
          l = a[1] + t * (b[1] - a[1])
        g.strokeStyle = k % 2 ? '#ffd788' : '#ffeeb9'
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(f, l)
        g.lineTo(f * scale + dx, l * scale + dy)
        g.stroke()
      }
    }
    g.save()
    g.translate(u, v)
    g.scale(scale, scale)
    g.drawImage(
      photo,
      ((36 + x / 10) * 2048) / 360,
      ((99 + y / 10) * 2048) / 360,
      (w * 2048) / 3600,
      (h * 2048) / 3600,
      0,
      0,
      w,
      h,
    )
    g.fillStyle = i === 1 ? '#ffbf6382' : '#331e2080'
    g.fillRect(0, 0, w, h)
    g.lineWidth = 2
    g.strokeStyle = '#e7c89e'
    g.strokeRect(0, 0, w, h)
    if (i === 1) {
      g.strokeStyle = '#4b3932'
      for (let k = 0; k <= w; k += 10) g.strokeRect(k, 0, 1, h)
      for (let k = 0; k <= h; k += 12) g.strokeRect(0, k, w, 1)
    }
    g.restore()
  }
  g.fillStyle = '#0a3024'
  g.fillRect(-94, -265, 188, 28)
  g.strokeStyle = '#dec790'
  g.lineWidth = 1.5
  g.strokeRect(-94, -265, 188, 28)
  g.textAlign = 'center'
  g.fillStyle = '#ffedb9'
  g.font = 'bold 14px Georgia'
  g.fillText('TAVERN ON THE GREEN', 0, -246, 177)
  g.restore()
}

// A continuous stone parapet follows the curve of each upper drive.
// Draw the span between traffic layers so the transverse passes beneath.
export function drawBridges(g, view, p, surface) {
  for (const bridge of bridges) {
    if (
      Math.abs(view.x - bridge.x) > view.w / 2 + 310 ||
      Math.abs(view.y - bridge.y) > view.h / 2 + 310
    )
      continue
    g.save()
    const through = p.under && p.bridge === bridge
    // Darken the recessed approaches and pick out the masonry abutments.
    g.save()
    g.translate(bridge.x, bridge.y)
    g.rotate(bridge.lower)
    const shade = g.createLinearGradient(-208, 0, 208, 0)
    for (const [t, color] of [
      [0, '#0000'],
      [0.27, '#040a13ad'],
      [0.5, '#03060aee'],
      [0.73, '#040a13ad'],
      [1, '#0000'],
    ])
      shade.addColorStop(t, color)
    g.fillStyle = shade
    g.fillRect(-208, -56, 416, 112)
    for (const side of [-1, 1])
      for (const d of [-1, 1]) {
        g.save()
        g.scale(side, d)
        for (let i = 0; i < 6; i++) {
          g.fillStyle = '#25242a'
          g.fillRect(74 + i * 14, 49, 14, 10)
          g.fillStyle = '#84766b'
          g.fillRect(74 + i * 14, 51, 13, 7)
        }
        spill(g, 97, 47, 44, '#ffb03ebe')
        disk(g, 97, 47, 3, '#fff6d5')
        g.restore()
      }
    g.restore()
    const span = Math.min(
      180,
      100 / Math.max(0.5, Math.abs(Math.cos(bridge.angle - bridge.lower))),
    )
    const deck = new Path2D()
    for (let s = -span; s <= span; s += 4) {
      const q = alongRoad(bridge.drive, bridge.station + s)
      deck.lineTo(q.x, q.y)
    }
    g.lineCap = 'butt'
    g.lineJoin = 'round'
    g.shadowColor = '#03040afc'
    g.shadowBlur = 23
    g.shadowOffsetY = 11
    g.strokeStyle = '#11151c'
    g.lineWidth = 148
    g.stroke(deck)
    g.shadowColor = 'transparent'
    g.strokeStyle = '#927962'
    g.lineWidth = 142
    g.stroke(deck)
    g.strokeStyle = '#5e554d'
    g.lineWidth = 131
    g.stroke(deck)
    g.strokeStyle = surface
    g.lineWidth = 100
    g.stroke(deck)
    g.setLineDash([12, 18])
    g.strokeStyle = '#ffe2a199'
    g.lineWidth = 2
    g.stroke(deck)
    g.setLineDash([])
    for (const side of [-67, 67]) {
      for (let s = -span; s <= span; s += 10) {
        const q = alongRoad(bridge.drive, bridge.station + s, side)
        g.save()
        g.translate(q.x, q.y)
        g.rotate(q.a)
        g.fillStyle = '#251f20'
        g.fillRect(-6, -5, 12, 10)
        g.fillStyle = '#aa957d'
        g.fillRect(-4, -5, 8, 9)
        g.fillStyle = '#e3cda9'
        g.fillRect(-4, -5, 2, 9)
        if ((s + span) % 60 < 1) {
          spill(g, 0, 0, 50, '#ffad49d0')
          disk(g, 0, 0, 4, '#fff8cd')
        }
        g.restore()
      }
    }
    if (through && !p.onFoot) {
      g.translate(p.x, p.y)
      g.rotate(p.a)
      g.strokeStyle = '#8affde'
      g.fillStyle = '#092424b0'
      g.lineWidth = 2
      g.setLineDash([5, 4])
      g.beginPath()
      g.roundRect(-11, -25, 22, 50, 5)
      g.fill()
      g.stroke()
      g.fillStyle = '#8affde'
      g.beginPath()
      g.moveTo(0, -11)
      g.lineTo(-6, 3)
      g.lineTo(6, 3)
      g.fill()
    }
    g.restore()
  }
}
