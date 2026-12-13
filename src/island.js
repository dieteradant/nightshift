import data from './districts.json' with { type: 'json' }
import streets from './streets.json' with { type: 'json' }
export const { shores, greens, courtSize } = data
export const core = (p) =>
  p.x >= -91 && p.x <= 4891 && p.y >= -23876 && p.y <= 7776
export const outside = (v) =>
  v.x - v.w / 2 < -91 ||
  v.x + v.w / 2 > 4891 ||
  v.y + v.h / 2 > 7776 ||
  v.y - v.h / 2 < -23876
export const beyond = (v) =>
  v.x + v.w / 2 < -91 ||
  v.x - v.w / 2 > 4891 ||
  v.y - v.h / 2 > 7776 ||
  v.y + v.h / 2 < -23876
const key = (x, y) => Math.floor(x / 780) * 200 + Math.floor(y / 780)
function cell(x, y) {
  const k = key(x, y)
  if (!grid.has(k)) grid.set(k, { roads: [], lots: [], edges: [] })
  return grid.get(k)
}
const grid = new Map()
function register(type, item, x, y, u, v, pad) {
  for (
    let i = Math.floor((Math.min(x, u) - pad) / 780);
    i <= Math.floor((Math.max(x, u) + pad) / 780);
    i++
  )
    for (
      let j = Math.floor((Math.min(y, v) - pad) / 780);
      j <= Math.floor((Math.max(y, v) + pad) / 780);
      j++
    )
      cell(i * 780, j * 780)[type].push(item)
}
export function localItems(p, type) {
  return grid.get(key(p.x, p.y))?.[type] || []
}
export function visible(view, type, pad = 0) {
  const out = new Set()
  const dx = view.w / 2 + pad,
    dy = view.h / 2 + pad
  for (
    let x = Math.floor((view.x - dx) / 780);
    x <= Math.floor((view.x + dx) / 780);
    x++
  )
    for (
      let y = Math.floor((view.y - dy) / 780);
      y <= Math.floor((view.y + dy) / 780);
      y++
    ) {
      const list = grid.get(x * 200 + y)?.[type]
      if (list)
        for (const item of list)
          if (
            Math.abs(view.x - item.cx) < dx + item.rx &&
            Math.abs(view.y - item.cy) < dy + item.ry
          )
            out.add(item)
    }
  return out
}
function line([x, y, u, v, w, name], id) {
  const len = Math.hypot(u - x, v - y)
  const dx = (u - x) / len,
    dy = (v - y) / len
  return {
    x,
    y,
    u,
    v,
    w,
    name,
    id,
    len,
    dx,
    dy,
    a: Math.atan2(dx, -dy),
    cx: (x + u) / 2,
    cy: (y + v) / 2,
    rx: Math.abs(u - x) / 2,
    ry: Math.abs(v - y) / 2,
  }
}
export const span = line([...data.bridge, 87, 'Brooklyn Bridge'], -1)
export function along(r, t, d = 0) {
  const point = {
    x: r.x + r.dx * t - r.dy * d,
    y: r.y + r.dy * t + r.dx * d,
    a: r.a,
  }
  if (r === span) point.deck = true
  return point
}
export function project(p, r) {
  const x = p.x - r.x,
    y = p.y - r.y
  return Math.max(0, Math.min(r.len, x * r.dx + y * r.dy))
}
export function gap(p, r) {
  const t = project(p, r)
  return Math.hypot(p.x - r.x - t * r.dx, p.y - r.y - t * r.dy)
}
export const onSpan = (p) => p.y > 32500 && p.y < 36400 && gap(p, span) < 114
export const roads = data.roads.map(line)
// Distance along the bridge and signed distance across it, in world units.
export const station = (p) =>
  (p.x - span.x) * span.dx + (p.y - span.y) * span.dy
export const lateral = (p) =>
  (p.y - span.y) * span.dx - (p.x - span.x) * span.dy
export const rampFoot = 116
export function deckHeight(t) {
  const edge = Math.min(t, span.len - t)
  const u = Math.min(1, Math.max(0, (edge - rampFoot) / 1020))
  const crown = Math.max(0, 1 - ((t - span.len / 2) / 2720) ** 2)
  return 152 * u * u * (3 - 2 * u) + 52 * crown * crown
}
// The only shared pavement is at the two ramp mouths. A cross street
// never puts a vehicle onto the bridge, even when it turns parallel.
export function updateDeck(p) {
  const t = station(p)
  const edge = Math.min(t, span.len - t)
  const deck =
    !p.boat &&
    edge >= 0 &&
    (edge <= rampFoot ? Math.abs(lateral(p)) < 99 : !!p.deck)
  if (deck || p.deck) p.deck = deck
}
export function raised(p) {
  return p.deck && deckHeight(station(p)) > 12
}
export function underSpan(p) {
  return !p.deck && onSpan(p) && deckHeight(station(p)) > 18
}
// Concrete piers sit in surveyed gaps between streets on both shores.
export const piers = [
  275, 700, 1100, 1320, 2080, 2450, 2830, 5890, 6230, 6620, 7270, 7800, 8030,
  8370, 8740,
]
export const towers = [span.len / 2 - 630, span.len / 2 + 630]
function supportContact(p, radius, length) {
  const t = station(p),
    side = lateral(p)
  if (Math.abs(side) > 150 || t < 0 || t > span.len) return
  const c = Math.abs(Math.cos((p.a || 0) - span.a)),
    s = Math.abs(Math.sin((p.a || 0) - span.a))
  for (const center of piers) {
    const x = t - center,
      y = side
    const a = 17 + length * c + radius * s - Math.abs(x)
    const b = 23 + length * s + radius * c - Math.abs(y)
    if (a > 1e-5 && b > 1e-5) {
      const u = a < b ? Math.sign(x) || 1 : 0,
        v = a < b ? 0 : Math.sign(y) || 1
      return {
        nx: u * span.dx - v * span.dy,
        ny: u * span.dy + v * span.dx,
        depth: Math.min(a, b),
      }
    }
  }
}
const nodes = new Map()
const node = (x, y) => {
  const k = x * 100000 + y
  if (!nodes.has(k)) nodes.set(k, { x, y, links: [] })
  return nodes.get(k)
}
for (const r of roads) {
  r.sections = streets.sections[r.id]
  register('roads', r, r.x, r.y, r.u, r.v, 170)
  r.start = node(r.x, r.y)
  r.end = node(r.u, r.v)
  r.start.links.push(r)
  r.end.links.push(r)
}
export function nearest(p) {
  if (p.deck) return span
  let best = Infinity,
    road
  // At stacked intersections prefer the carriageway we're following.
  const crossing = Number.isFinite(p.a) && underSpan(p)
  for (const r of localItems(p, 'roads')) {
    const d = gap(p, r) + (crossing ? 18 * Math.abs(Math.sin(r.a - p.a)) : 0)
    if (d < best) {
      best = d
      road = r
    }
  }
  return road
}
export function district(p) {
  const { x, y } = p
  if (p.deck) return 'Brooklyn Bridge'
  if (y >= 32100 && x > 11700)
    return y < 35500
      ? 'DUMBO'
      : x < 15100
        ? 'Brooklyn Heights'
        : 'Downtown Brooklyn'
  if (y < -5600) return x < 0 ? 'Upper West Side' : 'Upper East Side'
  if (y < 7800) return x < 0 ? "Hell's Kitchen" : 'Midtown East'
  if (y < 12600)
    return x < 1000
      ? 'Hudson Yards'
      : x < 4600
        ? 'Garment District'
        : 'Murray Hill'
  if (y < 18400)
    return x < 3300 ? 'Chelsea' : x < 6550 ? 'Flatiron' : 'Gramercy'
  if (y < 23500)
    return x < 3200
      ? 'West Village'
      : x < 7150
        ? 'Greenwich Village'
        : 'East Village'
  if (y < 31200)
    return x > 9000
      ? 'Lower East Side'
      : x > 6700
        ? 'Chinatown'
        : y < 28200
          ? 'SoHo'
          : 'Tribeca'
  if (y < 34300) return x < 5400 ? 'Tribeca' : 'Civic Center'
  return y < 39200 ? 'Financial District' : 'The Battery'
}
export function polygon(coords) {
  const points = [],
    faces = []
  for (let i = 0; i < coords.length; i += 2) {
    const a = coords[i],
      b = coords[i + 1],
      c = coords[(i + 2) % coords.length],
      d = coords[(i + 3) % coords.length]
    const len = Math.hypot(d - b, c - a)
    if (len < 0.1) continue
    points.push([a, b])
    faces.push([a, b, (d - b) / len, (a - c) / len])
  }
  return { points, faces }
}
export const squares = [
  { name: 'Washington Square Park', x: 4841, y: 21943, w: 1130, h: 692 },
  { name: 'Union Square', x: 5932, y: 17837, w: 345, h: 858 },
  { name: 'Tompkins Square Park', x: 11092, y: 20834, w: 830, h: 764 },
  { name: 'Madison Square Park', x: 5260, y: 14126, w: 335, h: 718 },
  { name: 'The Battery', x: 5340, y: 40050, w: 1260, h: 890 },
  { name: 'City Hall Park', x: 6340, y: 33330, w: 525, h: 448 },
]
export function squareAt(x, y) {
  return squares.find(
    (q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(y - q.y) < q.h / 2,
  )
}
// Each salvage yard opens onto a mapped street. Its local +y points
// out through the gate. Keep the plot clear in both skyline and physics.
export const scrapPlots = [
  [5859, 266, 1, 'Hudson Yards', 3],
  [2917, 465, -1, 'West Village', 2],
  [3291, 488, -1, 'Lower East Side', 0],
  [4959, 222, -1, 'DUMBO', 6],
].map(([index, s, side, area, style], id) => {
  const road = roads[index]
  const center = along(road, s, side * (road.w + 164))
  const a = road.a + (side * Math.PI) / 2,
    c = Math.cos(a),
    b = Math.sin(a)
  const point = (x, y) => ({
    x: center.x + c * x - b * y,
    y: center.y + b * x + c * y,
    a,
  })
  const local = (p) => ({
    x: (p.x - center.x) * c + (p.y - center.y) * b,
    y: (p.y - center.y) * c - (p.x - center.x) * b,
  })
  // Hydraulic press, sorting belt, delivery bin, perimeter stacks.
  const barriers = [
    [-132, -117, 95, 89],
    [-37, -99, 149, 43],
    [62, -56, 46, 26],
    [-144, -126, 288, 7],
    [-145, -119, 8, 232],
    [137, -119, 8, 232],
    [-137, 42, 38, 61],
    [100, 48, 37, 55],
  ].map(([x, y, w, h]) =>
    polygon(
      [
        point(x, y),
        point(x + w, y),
        point(x + w, y + h),
        point(x, y + h),
      ].flatMap((p) => [p.x, p.y]),
    ),
  )
  return {
    ...point(0, 0),
    name: area + ' · ' + road.name,
    style,
    id,
    point,
    local,
    barriers,
    bin: point(85, -6),
  }
})
function inScrapPlot(lot) {
  return scrapPlots.some((q) => {
    if (Math.abs(lot.cx - q.x) > 440 || Math.abs(lot.cy - q.y) > 440)
      return false
    const { x, y } = q.local({ x: lot.cx, y: lot.cy })
    const c = Math.abs(Math.cos(q.a)),
      s = Math.abs(Math.sin(q.a))
    return (
      Math.abs(x) < 156 + lot.rx * c + lot.ry * s &&
      Math.abs(y) < 134 + lot.rx * s + lot.ry * c
    )
  })
}
export const lots = data.lots
  .map(([floors, ...coords], id) => {
    const lot = polygon(coords)
    const xs = lot.points.map((q) => q[0]),
      ys = lot.points.map((q) => q[1])
    const x = Math.min(...xs),
      y = Math.min(...ys),
      u = Math.max(...xs),
      v = Math.max(...ys)
    Object.assign(lot, {
      id,
      floors,
      cx: (x + u) / 2,
      cy: (y + v) / 2,
      rx: (u - x) / 2,
      ry: (v - y) / 2,
    })
    if (squareAt(lot.cx, lot.cy) || inScrapPlot(lot)) return null
    if (Math.hypot(lot.cx - 4450, lot.cy - 10445) < 90) {
      lot.spire = true
      lot.floors = 22
    }
    register('lots', lot, x, y, u, v, 38)
    return lot
  })
  .filter(Boolean)
const coast = []
for (const a of shores)
  for (let i = 0; i < a.length; i += 2) {
    const r = line(
      [a[i], a[i + 1], a[(i + 2) % a.length], a[(i + 3) % a.length]],
      coast.length,
    )
    if (!r.len) continue
    register('edges', r, r.x, r.y, r.u, r.v, 160)
    coast.push(r)
  }
export function onLand(p) {
  let yes = false
  for (const r of coast)
    if (r.y > p.y != r.v > p.y && p.x < r.x + ((p.y - r.y) * r.dx) / r.dy)
      yes = !yes
  return yes
}
export function shoreContact(p, radius, length) {
  if (core(p)) return
  if (p.deck) {
    if (Math.min(station(p), span.len - station(p)) < rampFoot) return
    const s = lateral(p)
    const extent =
      radius * Math.abs(Math.cos(p.a - span.a)) +
      length * Math.abs(Math.sin(p.a - span.a))
    const t = station(p)
    const delta = Math.min(Math.abs(towers[0] - t), Math.abs(towers[1] - t))
    // Funnel each lane through its own opening in the stone towers.
    const inset = Math.min(1, Math.max(0, (142 - delta) / 82))
    const median = (8 + extent) * inset - Math.abs(s)
    if (median > 1e-5) {
      const sign = Math.sign(s) || 1
      return { nx: -span.dy * sign, ny: span.dx * sign, depth: median }
    }
    const depth = Math.abs(s) + extent - (108 - 11 * inset)
    if (depth > 1e-5)
      return { nx: span.dy * Math.sign(s), ny: -span.dx * Math.sign(s), depth }
    return
  }
  if (p.y > 32600 && p.y < 36400) {
    const hit = supportContact(p, radius, length)
    if (hit) return hit
  }
  const list = localItems(p, 'edges')
  if (!list.length) return
  let best = Infinity,
    edge
  for (const r of list) {
    const d = gap(p, r)
    if (d < best) {
      best = d
      edge = r
    }
  }
  if (best > 60) return
  const size =
    radius * Math.abs(Math.cos(p.a - edge.a)) +
    length * Math.abs(Math.sin(p.a - edge.a))
  const t = project(p, edge)
  const x = p.x - edge.x - t * edge.dx,
    y = p.y - edge.y - t * edge.dy
  const dir = onLand(p) ? 1 : -1
  const depth = size + 4 - best * dir
  if (depth > 1e-5)
    return {
      nx: best ? (dir * x) / best : -edge.dy,
      ny: best ? (dir * y) / best : edge.dx,
      depth,
    }
}
export function streetWalkers(view, time, visit, routes = false) {
  if (!outside(view)) return
  for (const r of visible(view, 'roads', 100)) {
    if (r.len < 165 || !r.sections.length) continue
    for (let k = 0; k < r.len / 129; k++) {
      const id = r.id * 50 + k + 900000
      const pace = time * (11 + (id % 8))
      const [start, end, , side] = r.sections[k % r.sections.length]
      const d = side || (id % 2 ? 1 : -1)
      const walk = end - start - 24
      const f = (pace / walk + id * 0.618) % 2
      const q = along(r, start + 12 + walk * Math.abs(f - 1), d * (r.w + 14))
      if (core(q)) continue
      visit(
        q.x,
        q.y,
        r.a + (f < 1 ? Math.PI : 0),
        pace,
        id,
        1,
        -2000000 - id,
        undefined,
        routes
          ? [
              along(r, start + 12, d * (r.w + 14)),
              along(r, end - 12, d * (r.w + 14)),
            ]
          : undefined,
      )
    }
  }
}
