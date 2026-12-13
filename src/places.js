import {
  along,
  roads,
  span,
  towers,
  station as spanStation,
  lateral,
  shores,
  nearest,
  onLand,
  gap,
  localItems,
} from './island.js'
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function station(name, x, y, line, room, kind) {
  const road = nearest({ x, y })
  const offset = Math.min(84, road.len * 0.29)
  const s = along(road, road.len / 2 - offset, road.w + 14)
  const entry = along(road, road.len / 2 + offset, -road.w - 19)
  return {
    ...s,
    name,
    line,
    entry: { ...entry, name: room, kind },
    arrival: along(road, road.len / 2),
  }
}
export const stations = [
  {
    x: 1880,
    y: 2490,
    a: -0.22,
    name: 'Times Square',
    line: 'S',
    arrival: { x: 2007, y: 2635, a: -0.22 },
    entry: {
      x: 2056,
      y: 2565,
      a: -0.22,
      name: 'Broadway Diner',
      kind: 'diner',
    },
  },
  {
    x: 1078,
    y: -5200,
    a: 0,
    name: 'Columbus Circle',
    line: 'A',
    arrival: { x: 1180, y: -5200, a: 0 },
    entry: { x: 1320, y: -5250, a: 0, name: 'Uptown Hotel', kind: 'hotel' },
  },
  station('Grand Central', 6100, 6300, '4', 'Vanderbilt Lounge', 'hotel'),
  station('34 St · Penn Station', 2322, 10206, 'A', 'Penn Coffee', 'diner'),
  station(
    '23 St · Flatiron',
    4775,
    14710,
    'R',
    'Fifth Avenue Gallery',
    'gallery',
  ),
  station(
    '14 St · Union Square',
    6080,
    18500,
    '4',
    'Union Square Café',
    'diner',
  ),
  station('West 4 St', 3320, 22200, 'A', 'Blue Hour Jazz Club', 'club'),
  station('Spring St · SoHo', 5320, 25700, 'C', 'Mercer Gallery', 'gallery'),
  station(
    'Delancey St · Essex',
    10400,
    26900,
    'F',
    'Orchard Records',
    'records',
  ),
  station('Canal St', 6110, 28400, 'R', 'Canal Noodles', 'diner'),
  station(
    'Brooklyn Bridge · City Hall',
    6650,
    32800,
    '4',
    'Civic Hall',
    'gallery',
  ),
  station('World Trade Center', 5050, 34700, 'E', 'Hudson Hotel', 'hotel'),
  station('Wall St', 7000, 37080, '4', 'Exchange Lounge', 'club'),
  station('South Ferry', 6770, 39490, '1', 'Harbor Café', 'diner'),
  station(
    'York St · DUMBO',
    15150,
    34800,
    'F',
    'Water Street Studio',
    'gallery',
  ),
  station('High St · Brooklyn', 15220, 36600, 'A', 'Brooklyn Vinyl', 'records'),
  station('Borough Hall', 16050, 38400, '4', 'Court Street Hotel', 'hotel'),
]
export const interiors = stations.map((s) => s.entry)
for (const s of stations) s.kind = 'station'
function dock(name, y, dir, brooklyn = false) {
  const coords = shores[brooklyn ? 1 : 0]
  const xs = []
  for (let i = 0; i < coords.length; i += 2) {
    const a = coords[i],
      b = coords[i + 1],
      u = coords[(i + 2) % coords.length],
      v = coords[(i + 3) % coords.length]
    if (b > y != v > y) xs.push(a + ((u - a) * (y - b)) / (v - b))
  }
  const shore = dir > 0 ? Math.max(...xs) : Math.min(...xs)
  const x = shore - 65 * dir
  return {
    name,
    x,
    y,
    dir,
    kind: 'pier',
    a: (dir * Math.PI) / 2,
    boat: { x: shore + 154 * dir, y, a: (dir * Math.PI) / 2 },
  }
}
export const docks = [
  dock('Hudson · Pier 84', 5750, -1),
  dock('Chelsea Piers', 15700, -1),
  dock('Hudson River Park', 22000, -1),
  dock('North Cove', 34400, -1),
  dock('Battery Marina', 39200, -1),
  dock('South Street Seaport', 36840, 1),
  dock('East River Park', 26640, 1),
  dock('East 34th Landing', 10000, 1),
  dock('East 90th Landing', -16500, 1),
  dock('West 79th Basin', -12600, -1),
  dock('DUMBO Landing', 35400, -1, true),
  dock('Brooklyn Heights Pier', 39000, -1, true),
]
export const sights = [
  { name: 'Brooklyn Bridge', ...along(span, span.len * 0.45, 54) },
  { name: 'Lower East Side', ...stations[8].arrival },
  { name: 'Greenwich Village', ...stations[6].arrival },
  { name: 'Chinatown', ...stations[9].arrival },
  { name: 'Financial District', ...stations[12].arrival },
  { name: 'DUMBO · Brooklyn', ...stations[14].arrival },
  { name: 'The Battery', ...stations[13].arrival },
  { name: 'SoHo', ...stations[7].arrival },
  { name: 'Flatiron', ...stations[4].arrival },
  { name: 'Midtown East', ...stations[2].arrival },
  { name: 'Times Square · Broadway', ...stations[0].arrival },
  { name: 'Washington Square Park', x: 4841, y: 22212, a: 0 },
  { name: 'Empire State Building', x: 4785, y: 10440, a: 0 },
  { name: 'Union Square', ...stations[5].arrival },
  { name: 'Chelsea', ...along(nearest({ x: 1320, y: 16800 }), 60) },
  { name: 'West 61st St · Uphill', x: -2240, y: -6287, a: Math.PI / 2 },
  { name: 'East 92nd St · Downhill', x: 7805, y: -17550, a: Math.PI / 2 },
  { name: 'West 57th St · Jump', x: 3350, y: -4242, a: -Math.PI / 2 },
  {
    name: 'Pearl St · Under Brooklyn Bridge',
    x: 8556,
    y: 33328,
    a: Math.PI + 0.04,
  },
  { name: 'Water St · Under Brooklyn Bridge', x: 12929, y: 35002, a: -2.11 },
  { name: 'Brooklyn Bridge · Manhattan ramp', ...along(span, 32, 54) },
  {
    name: 'Brooklyn Bridge · Brooklyn ramp',
    ...along(span, span.len - 32, -54),
    a: span.a + Math.PI,
  },
  { name: 'Chambers St · West Broadway', x: 4530, y: 32419, a: 0.031 },
  { name: 'Park Pl · Church St', x: 4981, y: 33397, a: -1.5352 },
  { name: 'Sullivan St · SoHo', ...along(roads[487], 411, 18) },
  {
    name: 'William St · Rush hour',
    queue: 4101,
    ...along(roads[4101], 206, 18),
  },
]
function parkingSpot(id) {
  const r = roads[id]
  return {
    ...along(r, r.len / 2 - 34, r.w + 11),
    name: r.name + ' · Curb parking',
    kind: 'corner',
    parking: r,
  }
}
export const streetViews = [
  {
    name: 'Seventh Ave · W 48th St',
    x: 2505,
    y: 2190,
    a: -0.78,
    kind: 'corner',
  },
  {
    name: 'Central Park West · W 79th St',
    x: 1095,
    y: -12510,
    a: 0.78,
    kind: 'corner',
  },
  { name: 'Broadway · W 42nd St', x: 2908, y: 6391, a: -0.8, kind: 'corner' },
  { name: 'Broadway · W 47th St', x: 1922, y: 2709, a: 2.35, kind: 'corner' },
  parkingSpot(1547),
  parkingSpot(609),
  parkingSpot(2530),
]
export const places = [...stations, ...interiors, ...docks]
export function closest(p, items = places, limit = 56) {
  let target
  for (const item of items) {
    const d = range(item, p)
    if (d < limit) {
      target = item
      limit = d
    }
  }
  return target
}
export function landing(p) {
  let best = Infinity,
    port
  for (const d of docks) {
    const distance = Math.min(range(p, d.boat), range(p, d))
    if (distance < best) {
      best = distance
      port = d
    }
  }
  return { port, best }
}
export function helm(p, dt, keys, ferry = false) {
  p.deck = false
  const turn = Number(keys.has('right')) - Number(keys.has('left'))
  const power = keys.has('brake')
    ? 0
    : Number(keys.has('up')) - Number(keys.has('down'))
  p.a += dt * turn * (ferry ? 1.32 : 1.82)
  const target =
    power < 0
      ? -108
      : power * (keys.has('boost') ? (ferry ? 468 : 590) : ferry ? 292 : 345)
  p.throttle +=
    (target - p.throttle) * (1 - Math.exp(-dt * (keys.has('brake') ? 7 : 1.75)))
  p.vx = Math.sin(p.a) * p.throttle
  p.vy = -Math.cos(p.a) * p.throttle
  const q = { x: p.x + p.vx * dt, y: p.y + p.vy * dt }
  if (!clearWater(q, ferry ? 65 : 32)) {
    p.throttle = 0
    p.vx = p.vy = 0
  } else Object.assign(p, q)
  p.speed = Math.abs(p.throttle)
}

export function clearWater(q, radius) {
  return !(
    q.x < -8300 ||
    q.y < -23850 ||
    q.x > 18950 ||
    q.y > 45600 ||
    onLand(q) ||
    towers.some(
      (t) =>
        Math.abs(spanStation(q) - t) < 40 + radius &&
        Math.abs(lateral(q)) < 136 + radius,
    ) ||
    localItems(q, 'edges').some((r) => gap(q, r) < radius)
  )
}
