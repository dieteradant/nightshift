import {
  lakes,
  parkRoads,
  parkPaths,
  parkPoint,
  inPark,
  alongRoad,
  bankContact,
  parkStops,
} from './park.js'
import { W, parkBottom, parkTop } from './broadway.js'
import { random } from './random.js'

// A small spatial index shared by the physics, ground shadows and 3D props.
const cells = new Map()
const cell = (x, y) => Math.floor(x / 180) + 100 * Math.floor(y / 180)
function add(item) {
  const k = cell(item.x, item.y)
  if (!cells.has(k)) cells.set(k, [])
  cells.get(k).push(item)
}

export function nearbyProps(x, y, w, h, visit) {
  for (let j = Math.floor((y - h) / 180); j <= Math.floor((y + h) / 180); j++)
    for (
      let i = Math.floor((x - w) / 180);
      i <= Math.floor((x + w) / 180);
      i++
    ) {
      const items = cells.get(i + j * 100)
      if (items)
        for (const p of items)
          if (Math.abs(p.x - x) < w && Math.abs(p.y - y) < h) visit(p)
    }
}

export const buildings = [
  // Museum wings, north recreation centre, ball field clubhouse and skating rink.
  [320, 979, 66, 103, 87],
  [308, 1041, 47, 24, 57],
  [319, 914, 48, 21, 65],
  [345, 182, 30, 39, 42],
  [173, 422, 24, 17, 31],
  [236, 1668, 24, 15, 9],
].map(([u, v, w, h, z]) => ({ ...parkPoint([u, v]), w: w * 10, h: h * 10, z }))

export const courtyard = { ...parkPoint([36, 1539]), w: 274, h: 350 }
// Linear features are sampled while placing the groves so trunks never
// appear on the drives or on a footpath, including a bridge approach.
const exclusion = new Map()
function reserve(p, r) {
  const k = cell(p.x, p.y)
  if (!exclusion.has(k)) exclusion.set(k, [])
  exclusion.get(k).push({ x: p.x, y: p.y, r })
}
function reservePath(path, r) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = Math.hypot(a.x - b.x, a.y - b.y)
    for (let s = 0; s < d; s += 37)
      reserve(
        { x: a.x + ((b.x - a.x) * s) / d, y: a.y + ((b.y - a.y) * s) / d },
        r,
      )
  }
}
for (const road of parkRoads) reservePath(road.points, 96)
const roadPoints = [...exclusion.values()].flat()
for (const road of parkRoads) {
  for (let s = 40; s < road.length; s += 143) {
    const p = alongRoad(road, s, Math.round(s / 143) % 2 ? 71 : -71)
    if (
      !roadPoints.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 62 ** 2) &&
      inPark(p) &&
      !bankContact(p, 5, 5)
    )
      add({ ...p, kind: 'lamp', r: 4, height: 38 })
  }
}
for (const path of parkPaths) reservePath(path, 32)
for (const p of parkStops) reserve(p, 105)
// Leave landing space on the straight approaches to the two jump crests.
for (const p of [parkStops[0], parkStops[3]])
  reservePath(
    [p, { x: p.x + 1650 * Math.sin(p.a), y: p.y - 1650 * Math.cos(p.a) }],
    54,
  )
for (const [u, v, r] of [
  [168, 355, 930],
  [170, 950, 700],
  [127, 1515, 630],
  [226, 1675, 270],
  [314, 988, 630],
  [204, 1337, 215],
]) {
  const p = parkPoint([u, v])
  reserve(p, r)
}
const open = [...exclusion.values()].flat().filter((p) => p.r > 180)
function blocked(p, margin = 0) {
  if (
    !inPark(p) ||
    p.x < W + 132 ||
    p.x > 4 * W - 132 ||
    p.y < parkTop + 125 ||
    p.y > parkBottom - 125
  )
    return true
  if (
    Math.abs(p.x - courtyard.x) < 190 &&
    Math.abs(p.y - courtyard.y + 90) < 285
  )
    return true
  for (const b of buildings)
    if (
      Math.abs(b.x - p.x) < b.w / 2 + 30 &&
      Math.abs(b.y - p.y) < b.h / 2 + 30
    )
      return true
  for (const q of open)
    if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < (q.r + margin) ** 2) return true
  const k = cell(p.x, p.y)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const pts = exclusion.get(k + i + j * 100)
      if (pts)
        for (const q of pts)
          if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < (q.r + margin) ** 2)
            return true
    }
  return !!bankContact(p, 36, 36)
}
for (const [k, items] of cells) {
  cells.set(
    k,
    items.filter(
      (p) =>
        ![parkStops[0], parkStops[3]].some((a) => {
          const dx = p.x - a.x,
            dy = p.y - a.y
          return (
            Math.hypot(dx, dy) < 1670 &&
            Math.abs(dx * Math.cos(a.a) + dy * Math.sin(a.a)) < 35
          )
        }),
    ),
  )
}
const rng = random(8859)
for (let i = 0; i < 2300; i++) {
  const x = W + rng() * 3 * W,
    y = parkTop + rng() * (parkBottom - parkTop)
  for (let n = 0; n < 5; n++) {
    const p = { x: x + 235 * (rng() - 0.5), y: y + 235 * (rng() - 0.5) }
    if (blocked(p)) continue
    const rock = rng() < 0.13
    const size = rock ? 17 + rng() * 16 : 30 + rng() * 35
    const r = rock ? size : 6 + size * 0.095
    // Use the same clearance for isolated boulders and clustered rock.
    const seed = Math.floor(1e6 * rng())
    if (rock && blocked(p, size - 16)) continue
    add({
      ...p,
      kind: rock ? 'rock' : 'tree',
      r,
      size,
      height: rock ? size * 0.73 : size * 1.72,
      seed,
    })
    reserve(p, rock ? size + 18 : 52)
  }
}
// Exposed bedrock forms long broken ridges. Keep room for the full
// silhouette of each slab, not just its centre, at paths and landings.
const stone = random(314159)
function outcrop(x, y, angle) {
  const size = 27 + stone() * 12
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  let placed = false
  for (const [along, across, scale] of [
    [0, 0, 1],
    [1.32, 0.24, 0.81],
    [-1.4, -0.1, 0.7],
    [0.28, 1, 0.56],
    [2.28, 0.2, 0.4],
    [-1.96, -0.62, 0.41],
  ]) {
    const u = size * along,
      v = size * (across + stone() * 0.28)
    const p = { x: x + u * cos - v * sin, y: y + u * sin + v * cos }
    const r = size * scale
    if (blocked(p, Math.max(0, r - 16)) || bankContact(p, r + 5, r + 5))
      continue
    add({
      ...p,
      kind: 'rock',
      r,
      size: r,
      height: r * (0.44 + stone() * 0.46),
      angle: angle + (stone() - 0.5) * 0.32,
      seed: Math.floor(stone() * 1e6),
    })
    placed = true
  }
  if (placed) reserve({ x, y }, 135)
}

// Follow the banks and the shoulders of the drives. Test both sides of
// each shoreline, since the rings don't have a common winding direction.
for (const lake of lakes)
  for (const [i, p] of lake.entries()) {
    const q = lake[(i + 1) % lake.length]
    const angle = Math.atan2(q.y - p.y, q.x - p.x)
    const length = Math.hypot(q.x - p.x, q.y - p.y)
    for (let s = 40 + stone() * 100; s < length; s += 250 + stone() * 170) {
      for (const d of [-1, 1]) {
        const offset = d * (78 + stone() * 48)
        outcrop(
          p.x + s * Math.cos(angle) - offset * Math.sin(angle),
          p.y + s * Math.sin(angle) + offset * Math.cos(angle),
          angle,
        )
      }
    }
  }
for (const road of parkRoads) {
  for (let s = 120; s < road.length; s += 270 + stone() * 190) {
    const p = alongRoad(
      road,
      s,
      (stone() > 0.5 ? 1 : -1) * (138 + stone() * 83),
    )
    outcrop(p.x, p.y, p.a - Math.PI / 2 + stone() - 0.5)
  }
}
// Denser exposed ledges on the west bank and the hills by the drives.
for (const [u, v] of [
  [43, 729],
  [57, 752],
  [48, 687],
  [61, 775],
  [72, 1525],
  [43, 1585],
  [64, 116],
  [69, 1230],
  [273, 1490],
  [300, 1700],
  [42, 380],
]) {
  const centre = parkPoint([u, v])
  for (let i = 0; i < 15; i++)
    outcrop(
      centre.x + 500 * stone() - 250,
      centre.y + 640 * stone() - 320,
      stone() * 2 - 1,
    )
}
for (let i = 0; i < 780; i++) {
  outcrop(
    W + 3 * W * stone(),
    parkTop + (parkBottom - parkTop) * stone(),
    stone() * 0.7 - 0.99,
  )
}
exclusion.clear()

// A tilted, fractured upper face and dark sides sunk into the local slope.
// The same outline is used by the overhead fallback.
export function rockFaces(p, heightAt, face) {
  const rand = random(p.seed)
  const angle = p.angle ?? rand() * Math.PI
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  const base = [],
    rim = [],
    cap = []
  const z = heightAt(p.x, p.y)
  const stone = [0.34, 0.36, 0.39].map(
    (c) => c * (0.87 + (p.seed % 13) * 0.021),
  )
  const shade = (k) => stone.map((c) => c * k)
  const n = 8
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * (i + rand() * 0.28)) / n
    const u = p.r * Math.cos(a) * (0.85 + 0.15 * rand()),
      v = p.r * Math.sin(a) * (0.64 + 0.25 * rand())
    const dx = u * cos - v * sin,
      dy = v * cos + u * sin
    const x = p.x + dx,
      y = p.y + dy
    const ground = heightAt(x, y)
    base.push([x, y, ground - 6])
    const top =
      z + (ground - z) * 0.5 + p.height * (0.84 + 0.16 * rand()) - v * 0.19
    rim.push([
      p.x + dx * 0.94,
      p.y + dy * 0.94,
      Math.max(ground, top - p.height * 0.36),
    ])
    const taper = 0.56 + rand() * 0.26
    cap.push([p.x + dx * taper, p.y + dy * taper, top])
  }
  const peak = [p.x, p.y, z + p.height * 1.08]
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const light = 0.76 + 0.36 * Math.sin(angle + (i * Math.PI * 2) / n - 1.1)
    const side = shade(light * 0.56),
      edge = shade(light)
    face(base[i], base[j], rim[i], side)
    face(rim[i], base[j], rim[j], side)
    face(rim[i], rim[j], cap[i], edge)
    face(cap[i], rim[j], cap[j], edge)
    face(cap[i], cap[j], peak, shade(1 + light * 0.23))
  }
}

export function propContact(p, radius, length) {
  if (!inPark(p)) return
  const ax = Math.sin(p.a || 0),
    ay = -Math.cos(p.a || 0)
  let contact
  // Rounded vehicle footprint. Trunks stop the car at the trunk, not
  // at the outer edge of the canopy.
  nearbyProps(p.x, p.y, 65, 65, (q) => {
    const dx = q.x - p.x,
      dy = q.y - p.y
    const s = Math.max(
      radius - length,
      Math.min(length - radius, dx * ax + dy * ay),
    )
    const x = ax * s - dx,
      y = ay * s - dy,
      d = Math.hypot(x, y)
    const depth = radius + q.r - d
    if (depth > 1e-5 && (!contact || depth > contact.depth))
      contact = { nx: d ? x / d : 1, ny: d ? y / d : 0, depth }
  })
  return contact
}
