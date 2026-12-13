import { along, underSpan } from './island.js'
import { grade } from './terrain.js'

export const powers = {
  jump: {
    price: 200,
    name: 'Jump kit',
    effect: '3 jumps · 15+ mph',
    color: '#bd99ff',
    path: 'M2 10L12 1L22 10L19 13L12 7L5 13ZM2 19L12 10L22 19L19 22L12 16L5 22Z',
  },
  guard: {
    price: 250,
    name: 'Crash guard',
    effect: '18s · Prevent crash damage',
    color: '#62ebff',
    duration: 18,
    path: 'M12 1L22 6V18L12 23L2 18V6ZM12 5L6 8V16L12 19L18 16V8ZM8 10H16V14H8Z',
  },
  rush: {
    price: 150,
    name: 'Overdrive',
    effect: '15s · Unlimited nitro',
    color: '#ff9e50',
    duration: 15,
    path: 'M11 1H20L14 10H20L5 24L10 14H4Z',
  },
}
const grid = [
  [
    [1919, 2245, 'Broadway'],
    [2372, 3820, 'Seventh Ave'],
    [1228, 1660, 'Eighth Ave'],
  ],
  [
    [28, 5850, 'Ninth Ave'],
    [3572, 4620, 'Sixth Ave'],
    [4772, 6650, 'Fifth Ave'],
  ],
  [
    [3628, -2170, 'Sixth Ave'],
    [28, -3650, 'Ninth Ave'],
    [1228, -5070, 'Eighth Ave'],
  ],
  [
    [1172, -8910, 'Central Park West'],
    [28, -11300, 'Columbus Ave'],
    [4772, -9410, 'Fifth Ave'],
  ],
  [
    [4772, -13700, 'Fifth Ave'],
    [1228, -15300, 'Central Park West'],
    [28, -17300, 'Columbus Ave'],
  ],
  [
    [28, -20700, 'Columbus Ave'],
    [4772, -21500, 'Fifth Ave'],
    [1228, -22800, 'Central Park West'],
  ],
]
// Use the adjacent travel lane in surveyed neighborhoods. The source
// marker's stable coordinates keep cooldowns independent of road indices.
export function powerSites(sites) {
  const types = Object.keys(powers)
  const markers = grid.flatMap((area) =>
    area.map(([x, y, name], i) => ({
      x,
      y,
      name,
      supply: types[i],
      key: types[i] + '@' + x + ',' + y,
      a: name === 'Broadway' ? -Math.atan(0.225) : x % 1200 > 600 ? Math.PI : 0,
    })),
  )
  const index = { armor: 0, kit: 1, life: 2 }
  for (const s of sites) {
    if (!s.road || s.supply === 'clinic') continue
    const road = s.road,
      supply = types[index[s.supply]]
    markers.push({
      ...along(road, road.len * 0.5, -Math.min(18, road.w * 0.45)),
      a: road.a + Math.PI,
      name: road.name,
      road,
      supply,
      key: supply + s.key.slice(s.key.indexOf('@')),
    })
  }
  return markers
}

export function validPower(power, clock) {
  if (
    !power ||
    typeof power.type !== 'string' ||
    !Object.hasOwn(powers, power.type)
  )
    return false
  if (power.type === 'jump')
    return (
      Number.isInteger(power.left) &&
      power.left >= 1 &&
      power.left <= 3 &&
      power.until == null
    )
  return (
    power.left == null &&
    (power.until === 0 ||
      (Number.isFinite(power.until) &&
        power.until > clock &&
        power.until <= clock + powers[power.type].duration))
  )
}
export function driving(g) {
  const p = g.p
  return (
    (!g.contract || !!g.contract.overtime) &&
    !g.shuttle &&
    !g.room &&
    !p.boat &&
    !p.onFoot &&
    p.damage < 100 &&
    g.clock >= g.resetUntil &&
    g.vitals.health > 0
  )
}
export function powered(g, type) {
  return g.power?.type === type && g.power.until > g.clock && driving(g)
}
export function tickPower(g) {
  if (!g.power) return
  if (
    g.clock < g.resetUntil ||
    !g.vitals.health ||
    (g.power.until && g.power.until <= g.clock)
  ) {
    g.power = null
    g.onEvent('powerDown')
  }
}

export function loadPower(g, type) {
  g.power = type === 'jump' ? { type, left: 3 } : { type, until: 0 }
  g.playing = true
}
export function takePower(g, s) {
  const v = g.vitals,
    chosen = v.track === s.key
  if (!driving(g) || g.p.air > 0 || g.p.deck || g.exiting) return
  // A selected route authorizes swapping. Passing over a different marker
  // during a chase must never throw away the player's stored item.
  if (g.power && !chosen) return
  if (g.power?.until) return
  if (chosen) v.track = null
  loadPower(g, s.supply)
  v.ready[s.key] = g.clock + 90
  g.onEvent('pickup', powers[s.supply].name + '  ·  Tap or press X')
}

export function activate(g) {
  const item = g.power,
    p = g.p
  if (!item || item.until || !driving(g) || g.exiting) return false
  const warn = (text) => {
    g.onEvent('button', text)
    return false
  }
  if (g.towed && item.type !== 'guard') return warn('Release the car first')
  if (g.hitched && item.type !== 'guard')
    return warn('Unhitch the trailer first')
  if (item.type === 'jump') {
    if (p.air || p.landing) return warn('Wait for the wheels to settle')
    if (p.under || underSpan(p)) return warn('Clear the bridge first')
    if (Math.hypot(p.vx, p.vy) < 60) return warn('Reach 15 mph to jump')
    // Keep the car's horizontal momentum. Feed the spring impulse into
    // the same ballistic integrator used on hills, including on flat roads.
    const forward = p.vx * Math.sin(p.a) - p.vy * Math.cos(p.a)
    p.vz = 135 + Math.max(-45, Math.min(45, forward * grade(p)))
    p.air = 0.01
    p.airtime = 0
    item.left--
    if (!item.left) g.power = null
  } else {
    if (item.type === 'rush') {
      if (p.damage >= 70) return warn('Repair the engine to use nitro')
      p.boost = 100
    }
    item.until = g.clock + powers[item.type].duration
  }
  g.playing = true
  g.pulse = { x: p.x, y: p.y, deck: p.deck, type: item.type, start: g.clock }
  g.onEvent(
    'power',
    item.type === 'jump'
      ? item.left
        ? item.left + (item.left === 1 ? ' jump left' : ' jumps left')
        : 'Last jump'
      : item.type === 'rush'
        ? 'Overdrive  ·  Hold nitro'
        : 'Crash guard  ·  18s',
  )
  return true
}
