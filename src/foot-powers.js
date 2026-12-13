export const footPowers = {
  dash: {
    name: 'Quickstep',
    duration: 18,
    effect: 'Move 65% faster',
    color: '#bfff58',
    path: 'M2 6H10L12 9H2ZM1 11H8L10 14H1ZM8 18L13 12L9 3H15L20 12L14 21H8ZM18 3H21L24 12L18 21H16L22 12Z',
  },
  bubble: {
    name: 'Force field',
    duration: 12,
    effect: 'Block injuries',
    color: '#64ecff',
    path: 'M12 0L23 6V18L12 24L1 18V6ZM12 3L4 7.5V16.5L12 21L20 16.5V7.5ZM10 7H14V10H17V14H14V17H10V14H7V10H10Z',
  },
  cloak: {
    name: 'Ghost',
    duration: 6,
    effect: 'Vanish from police',
    color: '#ff91ed',
    path: 'M3 22V10A9 9 0 0 1 21 10V22L16.5 19L12 22L7.5 19ZM7 9V14H10V9ZM14 9V14H17V9Z',
  },
}

// Keep the same curb as the nearby supply, one short sprint up the block.
// Broadway cuts across the sidewalk, so use the edge of the plaza there.
export function footSites(sites) {
  const pair = { armor: 'dash', kit: 'bubble', life: 'cloak' }
  return sites
    .filter((s) => pair[s.supply])
    .map((s) => {
      const supply = pair[s.supply]
      return {
        ...s,
        x: s.name === 'Broadway' ? 1985 : s.x + 136 * Math.sin(s.a),
        y: s.name === 'Broadway' ? 2315 : s.y - 136 * Math.cos(s.a),
        supply,
        key: supply + s.key.slice(s.key.indexOf('@')),
      }
    })
}
export function outdoors(g) {
  return (
    g.p.onFoot &&
    !g.p.boat &&
    !g.room &&
    !g.contract &&
    !g.match &&
    !g.shuttle &&
    g.clock >= g.resetUntil &&
    g.vitals.health > 0
  )
}
export function footActive(g, type) {
  return (
    g.footPower?.until > g.clock && g.footPower.type === type && outdoors(g)
  )
}
export function takeFootPower(g, site) {
  const v = g.vitals,
    chosen = v.track === site.key
  if (!outdoors(g) || g.footPower?.until || (g.footPower && !chosen)) return
  const type = site.supply
  g.footPower = { type, until: 0 }
  g.playing = true
  v.ready[site.key] = g.clock + 90
  if (chosen) v.track = null
  g.onEvent('pickup', footPowers[type].name + '  ·  Tap or press X')
}
export function useFootPower(g) {
  const item = g.footPower
  if (!item || item.until || !outdoors(g)) return false
  const def = footPowers[item.type]
  item.until = g.clock + def.duration
  g.playing = true
  g.pulse = {
    x: g.p.x,
    y: g.p.y,
    deck: g.p.deck,
    type: item.type,
    start: g.clock,
  }
  g.onEvent('power', def.name + ' · ' + def.duration + 's')
  return true
}
export function tickFootPower(g) {
  const item = g.footPower
  if (!item) return
  if (
    g.clock < g.resetUntil ||
    !g.vitals.health ||
    (item.until && item.until <= g.clock)
  ) {
    g.footPower = null
    g.onEvent('powerDown')
  }
}
export function restoreFootPower(g, data, check) {
  const item = data.footPower
  if (item == null) return
  const { type, until } = item
  check(
    !data.run &&
      typeof type === 'string' &&
      Object.hasOwn(footPowers, type) &&
      (until === 0 ||
        (Number.isFinite(until) &&
          until > g.clock &&
          until <= g.clock + footPowers[type].duration)),
  )
  g.footPower = { type, until }
}
