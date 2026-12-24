import { surveyedHeight } from './survey.js'
import { span, station, deckHeight } from './island.js'
import { buildings, courtyard, propContact } from './park-objects.js'
import { parkPoint, parkRoads, inPark, lakes } from './park.js'
import { W, parkBottom, parkTop, RX, RY } from './broadway.js'

// Radius in map units and relief above the surrounding path. Heights
// are exaggerated for arcade handling. Smooth slopes meet flat ground.
export const hills = [
  [100, 102, 550, 450, 140],
  [45, 198, 325, 510, 100],
  [128, 270, 440, 355, 89],
  [251, 257, 476, 497, 123],
  [210, 450, 460, 415, 88],
  [152, 492, 400, 410, 62],
  [113, 880, 415, 323, 68],
  [232, 917, 526, 405, 104],
  [42, 1034, 295, 390, 79],
  [245, 1110, 325, 437, 78],
  [312, 1148, 375, 545, 96],
  [203, 1257, 475, 442, 97],
  [90, 1400, 362, 396, 98],
  [231, 1475, 542, 494, 87],
  [284, 1555, 360, 345, 82],
  [158, 1652, 528, 515, 101],
  [80, 1690, 350, 400, 63],
  [148, 166, 320, 391, 79],
  [240, 169, 430, 480, 91],
  [75, 385, 340, 380, 71],
  [269, 373, 290, 380, 56],
  [64, 545, 352, 450, 85],
  [24, 696, 260, 358, 101],
  [62, 943, 357, 432, 82],
  [257, 1010, 350, 312, 51],
  [72, 1204, 323, 410, 73],
  [149, 1188, 501, 555, 92],
  [260, 1231, 297, 330, 67],
  [43, 1441, 320, 388, 76],
  [302, 1440, 345, 386, 65],
  [147, 1501, 525, 522, 35],
  [32, 1658, 272, 340, 71],
  [307, 1674, 272, 320, 68],
].map(([u, v, rx, ry, rise]) => ({ ...parkPoint([u, v]), rx, ry, rise }))

export const tavern = parkPoint([36, 1539])
// The west wing, glass dining room, and south wing share the same
// ground footprint with the projected roof.
export const wings = [
  [-99, -53, 93, 85],
  [-17, -64, 81, 123],
  [-63, 39, 133, 41],
]
export const bridges = []
for (const cut of parkRoads.filter((r) => r.cross)) {
  for (const p of cut.points) {
    for (const drive of parkRoads.slice(0, 2)) {
      const i = drive.points.findIndex((q) => q.x === p.x && q.y === p.y)
      if (i < 1) continue
      const a = drive.points[i - 1],
        b = drive.points[i + 1]
      const j = cut.points.indexOf(p),
        c = cut.points[j - 1],
        d = cut.points[j + 1]
      const angle = Math.atan2(a.x - b.x, b.y - a.y)
      const lower = Math.atan2(d.y - c.y, d.x - c.x)
      bridges.push({
        x: p.x,
        y: p.y,
        angle,
        lower,
        drive,
        cut,
        i,
        j,
        station: drive.points[i].s,
      })
    }
  }
}
function nearestLane(p, road, index) {
  let best = Infinity,
    lane
  for (
    let j = Math.max(0, index - 4);
    j < Math.min(index + 4, road.points.length - 1);
    j++
  ) {
    const a = road.points[j],
      b = road.points[j + 1]
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
    )
    const x = a.x + dx * t - p.x,
      y = a.y + dy * t - p.y
    const distance = Math.hypot(x, y)
    if (distance >= best) continue
    best = distance
    const angle = p.a - Math.atan2(dx, -dy)
    lane = {
      distance,
      x,
      y,
      angle,
      score: distance + 40 * Math.abs(Math.sin(angle)),
    }
  }
  return lane
}
export function bridgeLevel(p) {
  const prev = p.bridge
  p.bridge = null
  p.under = false
  for (const bridge of bridges) {
    const dx = p.x - bridge.x,
      dy = p.y - bridge.y
    if (dx * dx + dy * dy > 150 * 150) continue
    const side = dx * Math.cos(bridge.angle) + dy * Math.sin(bridge.angle)
    const depth = dy * Math.cos(bridge.lower) - dx * Math.sin(bridge.lower)
    if (Math.abs(depth) > 84 || Math.abs(side) > 112) continue
    // Keep the entry level for the whole crossing even when stopped.
    p.under =
      prev === bridge
        ? p.lowerLevel
        : nearestLane(p, bridge.cut, bridge.j).score <
          nearestLane(p, bridge.drive, bridge.i).score
    p.lowerLevel = p.under
    p.bridge = bridge
    return
  }
}
// A common height field for the tires, visible ground, rocks and trees.
// Rasterise shorelines with an even-odd scan, then spread the distance
// inland so banks taper to a level water surface.
const pitch = 10,
  cols = 1 + (3 * W) / pitch,
  rows = 1 + (parkBottom - parkTop) / pitch
const heights = new Float32Array(rows * cols)
// Level each hand-drawn lake at its surveyed center height. Blend back
// to the DEM outside its banks so there is no step onto the park drives.
export const lakeLevels = lakes.map((lake) => {
  const mid = (axis) => lake.reduce((v, p) => v + p[axis], 0) / lake.length
  return surveyedHeight(mid('x'), mid('y'))
})
function buildField() {
  const shore = new Float32Array(rows * cols).fill(100)
  const level = new Float32Array(shore.length)
  for (let row = 0; row < rows; row++) {
    const y = parkTop + row * pitch
    for (const lake of lakes) {
      const xs = []
      for (let i = 0; i < lake.length; i++) {
        const a = lake[i],
          b = lake[(i + 1) % lake.length]
        if (a.y > y !== b.y > y)
          xs.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y))
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i < xs.length; i += 2) {
        const a = row * cols + Math.floor((xs[i] - W) / pitch),
          b = row * cols + Math.ceil((xs[i + 1] - W) / pitch) + 1
        shore.fill(0, a, b)
        level.fill(lakeLevels[lakes.indexOf(lake)], a, b)
      }
    }
  }
  // Take a neighbor's distance to the shore when stepping from it is shorter.
  const spread = (i, from, step) => {
    const distance = shore[from] + step
    if (distance < shore[i]) {
      shore[i] = distance
      level[i] = level[from]
    }
  }
  const first = cols + 1,
    last = shore.length - cols - 2
  for (let i = first; i <= last; i++) {
    spread(i, i - 1, 1)
    spread(i, i - cols, 1)
    spread(i, i - cols + 1, 1.414)
    spread(i, i - cols - 1, 1.414)
  }
  for (let i = last; i >= first; i--) {
    spread(i, i + 1, 1)
    spread(i, i + cols, 1)
    spread(i, i + cols + 1, 1.414)
    spread(i, i + cols - 1, 1.414)
  }
  for (const h of hills) {
    for (
      let j = Math.max(0, Math.floor((h.y - h.ry - parkTop) / pitch));
      j < rows && parkTop + j * pitch < h.y + h.ry;
      j++
    )
      for (
        let i = Math.max(0, Math.floor((h.x - h.rx - W) / pitch));
        i < cols && W + i * pitch < h.x + h.rx;
        i++
      ) {
        const r =
          1 -
          ((W + i * pitch - h.x) / h.rx) ** 2 -
          ((parkTop + j * pitch - h.y) / h.ry) ** 2
        if (r > 0) heights[j * cols + i] += h.rise * r * r
      }
  }
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = W + i * pitch,
        y = parkTop + j * pitch,
        k = j * cols + i
      const edge = Math.min(
        x - W - RX,
        4 * W - RX - x,
        y - parkTop - RY,
        parkBottom - RY - y,
      )
      const rolls =
        17 + 7 * Math.sin(x / 182 + y / 370) + 9 * Math.cos(y / 205 - x / 275)
      const base = surveyedHeight(x, y)
      const bank = (1 - smooth((shore[k] - 6) / 20)) * smooth((edge + 70) / 92)
      heights[k] =
        base +
        (level[k] - base) * bank +
        (heights[k] + rolls) * smooth((shore[k] - 1) / 21) * smooth(edge / 156)
    }
  // Smooth the rim where shore and perimeter slopes meet.
  const copy = new Float32Array(heights.length)
  for (let n = 0; n < 3; n++) {
    copy.set(heights)
    for (let k = cols + 1; k < copy.length - cols - 1; k++)
      heights[k] =
        (4 * copy[k] +
          copy[k + 1] +
          copy[k - 1] +
          copy[k + cols] +
          copy[k - cols]) /
        8
  }
}
buildField()
// Quadratic B-splines keep the vertical velocity continuous across cells.
function rowHeight(k, t) {
  return (
    (0.5 - t) ** 2 * 0.5 * heights[k - 1] +
    (0.75 - t * t) * heights[k] +
    (0.5 + t) ** 2 * 0.5 * heights[k + 1]
  )
}
export function elevation(x, y) {
  if (
    x <= W + 20 ||
    x >= 4 * W - 20 ||
    y <= parkTop + 20 ||
    y >= parkBottom - 20
  )
    return surveyedHeight(x, y)
  const u = (x - W) / pitch,
    v = (y - parkTop) / pitch,
    i = Math.round(u),
    j = Math.round(v),
    t = u - i,
    f = v - j,
    k = i + j * cols
  const z =
    (0.5 - f) ** 2 * 0.5 * rowHeight(k - cols, t) +
    (0.75 - f * f) * rowHeight(k, t) +
    (0.5 + f) ** 2 * 0.5 * rowHeight(k + cols, t)
  const rim = Math.min(x - W, 4 * W - x, y - parkTop, parkBottom - y)
  if (rim >= 70) return z
  const base = surveyedHeight(x, y),
    blend = (rim - 20) / 50
  return base + (z - base) * blend * blend * (3 - 2 * blend)
}
export function terrainHeight(p) {
  return p.deck ? deckHeight(station(p)) : elevation(p.x, p.y)
}
export function grade(p) {
  if (p.deck) {
    const t = station(p),
      d = 17 * Math.cos(p.a - span.a)
    return (deckHeight(t + d) - deckHeight(t - d)) / 34
  }
  const x = Math.sin(p.a) * 17,
    y = -Math.cos(p.a) * 17
  return (elevation(p.x + x, p.y + y) - elevation(p.x - x, p.y - y)) / 34
}
export function resetHeight(p) {
  p.air = 0
  p.vz = 0
  p.airtime = 0
  p.landing = 0
  p.bridge = null
  p.under = false
  p.ground = terrainHeight(p)
}

// The surveyed streets round off over several car lengths. Measure the
// change of grade along the velocity vector, even when the car is sliding.
function streetLaunch(p) {
  if (p.speed < 310 || p.landing) return 0
  const dx = p.vx / p.speed,
    dy = p.vy / p.speed
  const sample = (d) => surveyedHeight(p.x + dx * d, p.y + dy * d)
  const run = 180
  const climb = (p.ground - sample(-run)) / run
  if (climb < 0.016) return 0
  const drop = climb - (sample(run) - p.ground) / run
  // Normal acceleration scales with speed squared. Nitro can clear
  // gentler crests, but the tires must already be rolling over the top.
  if (drop * p.speed ** 2 < 5200) return 0
  const slope = (sample(30) - sample(-30)) / 60
  if (slope > 0.75 * climb) return 0
  // Amplify the suspension rebound once, then use the park's free flight.
  const rebound = Math.min(0.23, 0.13 + 0.9 * climb + drop)
  return p.speed * Math.min(0.31, slope + rebound)
}

export function suspension(p, dt) {
  bridgeLevel(p)
  const ground = terrainHeight(p)
  const old = p.ground
  p.ground = ground
  p.landing = Math.max(0, p.landing - dt)
  // With the tires planted at walking speeds, settle onto the new
  // surface instead of turning a small height correction into a launch.
  if (!p.air && (p.speed < 12 || (!old && !ground))) {
    p.vz = 0
    return false
  }
  // A discrete loss-of-contact test. Keep the uphill velocity once
  // following the road would require more acceleration than gravity.
  const gravity = 222
  const previous = p.air
  // On city streets, hard braking or an impact can also change the
  // vertical velocity abruptly. Only release the tires at a real crest.
  if (!previous && !p.deck && !p.bridge && !inPark(p)) {
    const launch = streetLaunch(p)
    if (!launch) {
      p.vz = (ground - old) / dt
      return false
    }
    p.vz = launch
  }
  const height = old + previous + p.vz * dt - gravity * dt * dt
  if (height > ground + 1e-5) {
    p.vz -= gravity * dt
    p.air = height - ground
    p.airtime += dt
    return false
  }
  const landed = previous > 0 && p.airtime > 0.17
  if (landed) p.landing = 0.27
  p.air = 0
  p.airtime = 0
  p.vz = (ground - old) / dt
  return landed
}

const solids = [...buildings, { ...courtyard, y: courtyard.y - 55 }]
const fountain = parkPoint([204, 1337])
export function hardscape(p, radius, length) {
  // Keep a car that entered along a road between its parapets, even if
  // the driver turns towards the other road inside the crossing.
  if (p.bridge && !(p.air > 14)) {
    const b = p.bridge
    const lane = p.under
      ? nearestLane(p, b.cut, b.j)
      : nearestLane(p, b.drive, b.i)
    const edge = p.under ? 50 : 63
    const extent =
      radius * Math.abs(Math.cos(lane.angle)) +
      length * Math.abs(Math.sin(lane.angle))
    const depth = lane.distance + extent - edge
    if (depth > 1e-5 && lane.distance <= edge)
      return { nx: lane.x / lane.distance, ny: lane.y / lane.distance, depth }
  }
  for (const [x, y, r] of [
    [W, parkBottom, 61],
    [fountain.x, fountain.y, 59],
  ]) {
    const dx = p.x - x,
      dy = p.y - y,
      d = Math.hypot(dx, dy)
    if (d < r + length - 1e-5)
      return { nx: d ? dx / d : 1, ny: d ? dy / d : 0, depth: r + length - d }
  }
  if (!inPark(p)) return
  const c = Math.abs(Math.cos(p.a || 0)),
    s = Math.abs(Math.sin(p.a || 0))
  const rx = radius * c + length * s,
    ry = length * c + radius * s
  for (const b of solids) {
    const u = p.x - b.x,
      v = p.y - b.y
    const dx = b.w / 2 + rx - Math.abs(u),
      dy = b.h / 2 + ry - Math.abs(v)
    if (dx > 1e-5 && dy > 1e-5)
      return dx < dy
        ? { nx: Math.sign(u) || 1, ny: 0, depth: dx }
        : { nx: 0, ny: Math.sign(v) || 1, depth: dy }
  }
  if (radius >= 9) return propContact(p, radius, length)
}
