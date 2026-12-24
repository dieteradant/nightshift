import { ParkScene } from './park-render.js'
import { firstRow, parkTop, parkBottom } from './broadway.js'
import { blockIndex } from './lots.js'
import { Billboards } from './billboards.js'
import { verticalRed } from './broadway.js'
import { Footpaths } from './footpaths.js'
import { Roads } from './roads.js'
import { files, openingFiles, parkFiles, photoFile } from './samples.js'
import { W, H, RX, RY, COLS, ROWS } from './game.js'
import { blockCrops } from './samples.js'

export const TAU = Math.PI * 2
export function surface(w, h, scale = 1) {
  const c = document.createElement('canvas')
  c.width = w * scale
  c.height = h * scale
  const g = c.getContext('2d')
  g.scale(scale, scale)
  return g
}
export function line(g, x, y, a, b, color, width = 1) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(a, b)
  g.stroke()
}
// Hundreds of lights are drawn per frame in a few dozen colors. Bake each
// falloff once instead of building a new gradient for every lamp.
const glows = new Map()
function falloff(color) {
  let canvas = glows.get(color)
  if (!canvas) {
    if (glows.size > 300) glows.clear()
    const { canvas: baked } = surface(128, 128)
    const g = baked.getContext('2d')
    const v = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    v.addColorStop(0, color)
    v.addColorStop(1, color.slice(0, 7) + '00')
    g.fillStyle = v
    g.fillRect(0, 0, 128, 128)
    glows.set(color, (canvas = baked))
  }
  return canvas
}
export function glow(g, x, y, r, color, strength = 1) {
  const blend = g.globalCompositeOperation,
    alpha = g.globalAlpha
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha = strength
  g.drawImage(falloff(color), x - r, y - r, 2 * r, 2 * r)
  g.globalCompositeOperation = blend
  g.globalAlpha = alpha
}
export function box(g, x, y, w, h, color, r = 0) {
  g.fillStyle = color
  if (!r) g.fillRect(x, y, w, h)
  else {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fill()
  }
}
// Curb positions in 512x288 reference frames, excluding the moving traffic.
const crops = [
  [275, 324, 0, 142],
  [285, 337, 0, 150],
  [275, 338, 0, 150],
  [268, 343, 0, 180],
  [277, 338, 0, 196],
  [280, 344, 39, 212],
  [293, 319, 17, 216],
  [275, 333, 52, 239],
  [280, 333, 42, 248],
  [264, 313, 43, 251],
  [240, 309, 42, 246],
  [236, 314, 49, 225],
  [226, 303, 0, 216],
  [220, 289, 0, 215],
]
export async function loadCity() {
  const embedded = JSON.parse(
    document.getElementById('aerials')?.textContent || 'null',
  )
  const photos = {}
  const load = (names) =>
    Promise.all(
      names.map(async (name) => {
        const img = new Image()
        img.src =
          embedded?.[files.indexOf(name)] ||
          './' + __TEXTURE_PACK__ + '/' + photoFile(name)
        await img.decode()
        photos[name] = img
      }),
    )
  await load(openingFiles)
  const city = new City(photos)
  // Central Park follows once the streets are up. Until then its ground is
  // a plain color. Shifts that resume there wait for this.
  city.parkland = load(parkFiles)
  city.parkland.catch((err) => console.error(err))
  return city
}
const lightPairs = [
  ['#5b87ff', '#ff8854'],
  ['#31c6ff', '#f09841'],
  ['#fdb25c', '#8d86ff'],
  ['#277aff', '#ab62ff'],
  ['#c4f6ff', '#b561ff'],
  ['#ffb24c', '#fa855a'],
  ['#ff7825', '#ed5153'],
  ['#ff71a2', '#ff9664'],
  ['#c8fa63', '#ff7883'],
  ['#fa227d', '#fa8337'],
  ['#ff429c', '#405cff'],
  ['#58ffbb', '#7773ff'],
  ['#9966ff', '#ff2bac'],
  ['#fc425c', '#56bcfe'],
]
// Draw from a block photo in the coordinates of its full frame.
const cropped = __TEXTURE_PACK__ === 'art'
function photo(g, photos, n, x, y, ...rest) {
  const [left, top] = cropped ? blockCrops[n] : [0, 0]
  g.drawImage(photos[n], x - left, y - top, ...rest)
}
export class City {
  constructor(photos) {
    this.photos = photos
    this.signs = new Billboards(photos.billboards)
    this.roads = new Roads(photos)
    this.walkways = new Footpaths(photos)
    this.park = new ParkScene(photos, this.roads)
  }
  index(i, j) {
    return blockIndex(i, j)
  }
  block(g, i, j, base = this.index(i, j), roofs = false) {
    const x = i * W,
      y = j * H
    if (base >= 5 && base <= 10) {
      // Frame order goes south along Seventh. Turn the source to map north
      // and use both sides from the same frame so the bow tie stays intact.
      const [l, r, top, bottom] = [
        [268, 370, 110, 428],
        [294, 350, 95, 415],
        [278, 359, 73, 385],
        [277, 365, 58, 381],
        [319, 391, 62, 384],
        [339, 409, 57, 412],
      ][base - 5]
      g.save()
      g.translate(x, y)
      g.rotate(Math.PI)
      const draw = (u, v, target, width) =>
        photo(
          g,
          this.photos,
          base,
          (800 - v) * 3.2,
          (450 - bottom) * 3.2,
          (v - u) * 3.2,
          (bottom - top) * 3.2,
          -target - width - 1,
          -H + RY - 1,
          width + 2,
          H - 2 * RY + 2,
        )
      const extra = Math.max(0, 610 - l * 1.67)
      if (extra > 0 && base !== 5) {
        // The narrow edge beyond the camera sweep uses a roof, never a
        // repeated strip of the recorded Broadway traffic.
        photo(
          g,
          this.photos,
          4,
          350,
          170,
          extra * 2,
          780,
          701 - extra - 1,
          -H + RY - 1,
          extra + 2,
          H - 2 * RY + 2,
        )
      }
      if (base === 5) {
        // Continue the roof to the western frame edge and keep the pink
        // storefront at the southern tip of the wedge visible.
        photo(
          g,
          this.photos,
          4,
          825,
          130,
          515,
          820,
          337,
          -H + RY - 1,
          365,
          H - 2 * RY + 2,
        )
        draw(113, l, -91 - (l - 113) * 1.67, (l - 113) * 1.67)
      } else draw(0, l, -701 + extra, 610 - extra)
      // In these three frames the original camera sees the tower's side.
      // Keep that view at ground level for the 2D fallback, but restrict
      // the 3D roof atlas to the deck beyond the lip or the service terrace.
      const deck =
        roofs && { 6: [476, 722], 7: [402, 489], 9: [666, 798] }[base]
      const [u, v] = deck || [r, r + 246]
      draw(u, v, RX, 408)
      g.restore()
      return
    }
    for (const dir of [-1, 1]) {
      const n = base
      const [l, r, top, bottom] = crops[n]
      const wide = dir < 0
      const w = wide ? 610 : W - 2 * RX - 610
      const sx = wide ? Math.max(0, l - (roofs && n === 4 ? 137 : 244)) : r
      const sw = wide ? l - sx : Math.min(512 - r, 164)
      const dx = x + (wide ? -w - RX : RX)
      photo(
        g,
        this.photos,
        n,
        sx * 5,
        top * 5,
        sw * 5,
        (bottom - top) * 5,
        dx - 1,
        y + RY - 1,
        w + 2,
        H - 2 * RY + 2,
      )
      const edge = wide ? dx : dx + w
      const grad = g.createLinearGradient(edge, 0, edge - dir * 36, 0)
      grad.addColorStop(0, '#090a13dc')
      grad.addColorStop(1, '#0c101500')
      box(g, edge, y + RY, -dir * 36, H - 2 * RY, grad)
    }
  }
  draw(g, view, time, contacts, runners, hidden) {
    const { x, y, w, h } = view
    const left = Math.floor((x - w / 2 - W - 150) / W),
      right = Math.ceil((x + w / 2 + 650) / W)
    const top = Math.floor((y - h / 2 - 160) / H),
      bottom = Math.ceil((y + h / 2 + 160) / H)
    const each = (fn) => {
      for (let i = left; i <= right; i++)
        for (let j = top; j <= bottom; j++) {
          if (
            Math.abs(x - i * W) <= w / 2 + W + 140 &&
            Math.abs(y - j * H) <= h / 2 + H + 100
          )
            fn(i, j, i * W, j * H)
        }
    }
    each((i, j) => this.block(g, i, j))
    this.walkways.drawCrowds(g, view, time)
    each((i, j) => this.roads.draw(g, i, j, this.index(i, j)))
    each((i, j) => this.roads.crossing(g, i, j, this.index(i, j)))
    for (let j = top; j <= bottom; j++) this.roads.diagonal(g, j, time)
    this.walkways.draw(
      g,
      view,
      time,
      contacts,
      runners,
      false,
      undefined,
      hidden,
    )
    this.signs.draw(g, view, time)
    // Whole blocks of lamps reach past the frame. Draw only what shows.
    const shine = (u, v, r, color, strength) => {
      if (Math.abs(u - x) < w / 2 + r + 2 && Math.abs(v - y) < h / 2 + r + 2)
        glow(g, u, v, r, color, strength)
    }
    each((i, j, X, Y) => {
      const n = this.index(i, j),
        colors = lightPairs[n]

      for (let k = 0; k < 4; k++) {
        const d = k % 2 ? -1 : 1,
          u = X + d * RX,
          v = Y + RY + 21 + k * 133
        shine(u, v, 236, colors[k % 2], 0.135)
        shine(u, v, 74, colors[k % 2], 0.105)
        const a = X + 164 + k * 242,
          b = Y + d * RY
        shine(a, b, 175, colors[(k + 1) % 2], 0.105)
        shine(a, b, 45, colors[(k + 1) % 2], 0.22)
      }
      shine(X, Y, 238, colors[0], 0.075)
      for (let d of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const a = X + 172 + k * 278,
            b = Y + d * (RY + 10)
          const light = k % 2 ? '#ffb05d' : '#c3dfff'
          shine(a, b, 76, light, 0.105)
          box(g, a - 1.6, b - 4, 3.2, 9, '#171725')
          shine(a, b, 15, light, 0.58)
          shine(a, b, 4, '#ffffe4')
        }
      }
      for (let k = 0; k < 4; k++) {
        const d = k % 2 ? -1 : 1,
          f = k > 1 ? -1 : 1
        const u = X + d * (RX + 7),
          v = Y + f * (RY + 7)
        shine(u, v, 96, colors[k % 2], 0.28)
        shine(u, v, 22, '#ffb764', 0.6)
        shine(u, v, 5, '#fffce7')
        const red = verticalRed(time, i, j) === (d === f)
        const color = red ? '#ff3b19' : '#22ffb3'
        const tx = u - d * 14,
          ty = v - f * 16
        box(g, tx - 3, ty - 4, 6, 9, '#0c0d15', 1.2)
        shine(tx, ty, 13, color, 0.65)
        box(g, tx - 1.6, ty - 1.6, 3.2, 3.2, color, 1)
      }
    })
    if (y - h / 2 < parkBottom && y + h / 2 > parkTop) {
      this.park.draw(g, view, time)
      this.walkways.draw(g, view, time, contacts, runners, true)
    }
    this.walkways.impacts(g, time, contacts, false)
  }
}
