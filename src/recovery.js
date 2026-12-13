import {
  footPowers,
  footSites,
  takeFootPower,
  footActive,
} from './foot-powers.js'
import { amnesty, passes, canCollect } from './precincts.js'
import { powers, powerSites, takePower } from './powers.js'
import { breakStreak } from './score.js'
import { along, nearest, core } from './island.js'
import { parkCurrent, clearance } from './access.js'
import { clearPatrols } from './pursuit.js'

export const supplies = {
  amnesty,
  ...powers,
  ...footPowers,
  clinic: {
    name: 'Clinic',
    stat: 'health',
    amount: 100,
    color: '#58ffda',
    path: 'M8 2H16V8H22V16H16V22H8V16H2V8H8Z',
  },
  armor: {
    name: 'Body armor',
    stat: 'armor',
    amount: 50,
    color: '#71c5ff',
    path: 'M12 1L22 5V11Q21 19 12 23Q3 19 2 11V5ZM12 5V19Q18 15 18 11V8Z',
  },
  kit: {
    name: 'First aid',
    stat: 'health',
    amount: 40,
    color: '#ff6881',
    path: 'M12 22L3 13C-4 5 6 -2 12 6C18 -2 28 5 21 13Z',
  },
  life: {
    name: 'Extra life',
    stat: 'lives',
    amount: 1,
    color: '#ffce67',
    path: 'M12 1L15.3 8L23 9L17.4 14.5L19 22L12 18.5L5 22L6.6 14.5L1 9L8.7 8Z',
  },
}
const types = ['clinic', 'armor', 'kit', 'life']
// Each neighborhood has a walk-in clinic, armor, first aid and a star.
// Use fixed block centers for save keys even when surveyed road IDs change.
const blocks = [
  [
    [-2050, -19021],
    [-1428, -19764],
    [-2666, -17925],
    [-2624, -19408],
  ],
  [
    [7256, -16857],
    [8091, -17925],
    [6580, -15786],
    [6583, -17568],
  ],
  [
    [-1744, -6304],
    [-1162, -7174],
    [-2889, -4900],
    [-3044, -6663],
  ],
  [
    [8579, -5250],
    [9302, -6301],
    [7643, -4550],
    [7252, -5947],
  ],
  [
    [-2327, 3150],
    [-1166, 2450],
    [-2745, 4200],
    [-3159, 2450],
  ],
  [
    [7250, 3500],
    [8086, 2100],
    [6673, 4200],
    [6247, 2450],
  ],
  [
    [1741, 11468],
    [2323, 9984],
    [1160, 12091],
    [580, 10649],
  ],
  [
    [6902, 13326],
    [7597, 12504],
    [6228, 14151],
    [5835, 12710],
  ],
  [
    [1743, 17611],
    [2322, 16634],
    [1293, 18851],
    [581, 17220],
  ],
  [
    [8572, 19592],
    [9088, 18492],
    [8264, 20598],
    [7598, 19166],
  ],
  [
    [3149, 23571],
    [3763, 22710],
    [2368, 24556],
    [2417, 22989],
  ],
  [
    [10229, 26633],
    [11107, 25765],
    [9753, 27916],
    [9175, 26049],
  ],
  [
    [5215, 29853],
    [5897, 28687],
    [4636, 30632],
    [4200, 29055],
  ],
  [
    [7055, 35393],
    [8370, 34545],
    [6992, 36014],
    [6324, 34928],
  ],
  [
    [6086, 39581],
    [7077, 38246],
    [5483, 40503],
    [4928, 38680],
  ],
  [
    [14339, 34945],
    [14929, 33871],
    [13871, 35787],
    [13639, 34399],
  ],
  [
    [14933, 39588],
    [15445, 38543],
    [14251, 40452],
    [13770, 38608],
  ],
]
const grid = [
  [
    [1295, 3150],
    [1910, 2630],
    [2305, 1770],
    [3505, 3240],
  ],
  [
    [3695, 5950],
    [1105, 5300],
    [2495, 6550],
    [95, 4240],
  ],
  [
    [2305, -3150],
    [1295, -1650],
    [3505, -4500],
    [4705, -1820],
  ],
  [
    [1105, -10400],
    [95, -7500],
    [1105, -13700],
    [95, -15400],
  ],
  [
    [4705, -17800],
    [4705, -11700],
    [4705, -7800],
    [4705, -14950],
  ],
  [
    [1105, -21700],
    [1105, -18700],
    [95, -22200],
    [4705, -22450],
  ],
]
export const sites = [...grid, ...blocks].flatMap((area, i) =>
  area.map(([x, y], j) => {
    const supply = types[j],
      key = supply + '@' + x + ',' + y
    if (i < grid.length) {
      const east = x % 1200 < 600
      return {
        x,
        y,
        a: east ? 0 : Math.PI,
        name:
          x === 1910
            ? 'Broadway'
            : [
                'Ninth Ave',
                'Eighth Ave',
                'Seventh Ave',
                'Sixth Ave',
                'Fifth Ave',
              ][Math.round(x / 1200)],
        supply,
        key,
      }
    }
    const road = nearest({ x, y })
    return {
      ...along(road, road.len / 2, road.w + 11),
      road,
      name: road.name,
      supply,
      key,
    }
  }),
)
export const roadItems = powerSites(sites)
export const footItems = footSites(sites)
export const allSites = [...sites, ...roadItems, ...passes, ...footItems]
const byKey = new Map(allSites.map((s) => [s.key, s]))
export const newVitals = () => ({
  health: 100,
  armor: 0,
  lives: 3,
  ready: {},
  track: null,
})
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export function validVitals(v) {
  return (
    v &&
    [v.health, v.armor, v.lives].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 100,
    ) &&
    v.lives <= 5 &&
    Boolean(v.health) === Boolean(v.lives) &&
    (v.track === null || byKey.has(v.track)) &&
    v.ready &&
    typeof v.ready === 'object' &&
    !Array.isArray(v.ready) &&
    Object.entries(v.ready).every(
      ([key, t]) => byKey.has(key) && Number.isFinite(t) && t >= 0,
    )
  )
}
export function available(game, s) {
  if (s.supply === 'amnesty' && !canCollect(game)) return false
  const t = game.vitals.ready[s.key]
  return t == null || (s.supply !== 'life' && game.clock >= t)
}
export function tracked(game) {
  if (!game.room && !game.p.boat) return byKey.get(game.vitals.track)
}
export function nearestSite(game, type) {
  const { p } = game
  const local = core(p)
  let best,
    score = Infinity
  for (const s of allSites) {
    if (s.supply !== type || !available(game, s)) continue
    const d = distance(s, p) + (core(s) === local ? 0 : 1800)
    if (d < score) {
      score = d
      best = s
    }
  }
  return best
}
export function collect(game) {
  const { p, vitals: v } = game
  if (p.deck || game.room || game.contract) return
  if (!p.onFoot) {
    if (game.power && !game.vitals.track) return
    for (const s of roadItems) {
      if (
        Math.abs(p.x - s.x) < 32 &&
        distance(p, s) < 32 &&
        available(game, s)
      ) {
        takePower(game, s)
        return
      }
    }
    return
  }
  if (!game.footPower || v.track) {
    for (const s of footItems) {
      if (
        Math.abs(p.x - s.x) < 22 &&
        distance(p, s) < 22 &&
        available(game, s)
      ) {
        takeFootPower(game, s)
        break
      }
    }
  }
  for (const s of sites) {
    if (Math.abs(p.x - s.x) > 22 || distance(p, s) > 22 || !available(game, s))
      continue
    const { stat, amount, name } = supplies[s.supply]
    const limit = stat === 'lives' ? 5 : 100
    const gain = Math.min(amount, limit - v[stat])
    if (
      v.track === s.key ||
      (gain &&
        v[stat] + gain === limit &&
        supplies[tracked(game)?.supply]?.stat === stat)
    )
      v.track = null
    if (!gain) return
    v[stat] += gain
    v.ready[s.key] = s.supply === 'life' ? 0 : game.clock + 90
    game.playing = true
    game.onEvent(
      'pickup',
      name + '  ·  +' + gain + (stat === 'lives' ? ' life' : ' ' + stat),
    )
    return
  }
}
export function hurt(game, amount) {
  if (footActive(game, 'bubble')) return
  const v = game.vitals
  const shield = Math.min(amount, v.armor)
  v.armor -= shield
  v.health = Math.max(0, v.health - (amount - shield))
  game.playing = true
  game.hurtUntil = game.clock + 0.45
  game.onEvent('hurt')
}
export function courtesySpot(site) {
  return {
    x: site.x - 23 * Math.cos(site.a),
    y: site.y - 23 * Math.sin(site.a),
    a: site.a,
  }
}
export function recoverAtClinic(game) {
  const { p, vitals: v } = game
  game.power = null
  game.footPower = null
  clearPatrols(game)
  game.getaway = game.shuttle = game.taxi = null
  game.elapsed = game.stop = game.resetUntil = 0
  game.exiting = game.findBay = false
  v.track = null
  breakStreak(game)
  v.lives--
  if (!v.lives) return
  if (!p.onFoot) parkCurrent(game)
  game.parked = game.parked.filter((c) => !c.courtesy)
  const clinics = sites
    .filter((s) => s.supply === 'clinic')
    .sort((a, b) => distance(a, p) - distance(b, p))
  const free = (q, r) =>
    ![game.parked, game.traffic].some((list) =>
      list.some((c) => Math.abs(c.x - q.x) < 70 && clearance(q.x, q.y, c) < r),
    )
  const site =
    clinics.find((s) => free(s, 8) && free(courtesySpot(s), 26)) ||
    clinics.find((s) => free(s, 8)) ||
    clinics[0]
  const car = courtesySpot(site)
  if (free(car, 26))
    game.parked.push({
      ...car,
      speed: 0,
      parked: true,
      courtesy: true,
      style: 3,
    })
  Object.assign(p, {
    damage: 0,
    blaze: null,
    finish: 0,
    loan: false,
    marked: false,
    courtesy: false,
    beacon: false,
    unitLoan: false,
    crewLoan: undefined,
    lowerLevel: false,
  })
  game.relocate(site, true)
  game.invincible = 2
  v.health = 100
  game.hurtUntil = 0
  game.onEvent(
    'checkpoint',
    site.name +
      ' clinic  ·  ' +
      v.lives +
      (v.lives === 1 ? ' life left' : ' lives left'),
  )
}
