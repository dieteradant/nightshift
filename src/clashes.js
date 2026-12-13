import {
  newFight,
  legal,
  rival,
  rivalTurn,
  combat,
  endFight,
  checkActor,
} from './bouts.js'
import { crews } from './dispatch.js'
import { goodwill, offend } from './reputation.js'
import { localDistrict, districts } from './turf.js'
import { roads, along } from './island.js'
import { clearance } from './access.js'
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function sidewalk(id, sign) {
  const r = roads[id]
  return along(r, r.len / 2, sign * (r.w + 15))
}
export const corners = [
  { x: 109, y: -15750, a: 0 },
  { x: 1310, y: 3900, a: 0 },
  { x: 2150, y: 3180, a: Math.PI / 2 },
  sidewalk(3287, 1),
  sidewalk(2498, -1),
  sidewalk(2221, -1),
]
const offset = (p, d) => ({
  x: p.x + d * Math.sin(p.a),
  y: p.y - d * Math.cos(p.a),
  a: p.a,
})
// The current district holder faces a different challenger on each beat.
export const challenger = (owner, id) => (owner + 1 + (id % 2)) % 3
const teams = (id, owner) => [owner, challenger(owner, id)]
const openStreet = (g) =>
  !g.contract &&
  !g.room &&
  !g.heat &&
  !g.p.deck &&
  !g.p.bridge &&
  !g.p.boat &&
  !g.shuttle &&
  !g.ferry &&
  !g.taxi &&
  !g.rescue &&
  !g.boostRun &&
  !g.getaway &&
  !g.encounters.active &&
  !g.tail &&
  !g.hitched &&
  !g.towed &&
  !g.reclaim &&
  g.clock >= g.resetUntil &&
  g.vitals.health > 0
export function cornerReady(g, id) {
  return (g.clashReady?.[id] ?? 0) <= g.clock
}
function start(g, id, constrain) {
  const site = corners[id],
    owner = g.turf.owners[id]
  const actors = teams(id, owner).map((team, i) => {
    const q = offset(site, i ? 42 : -42)
    return {
      ...rival(id >= 3 ? 1 : 0, q, site, (id + i) % 2 ? 0.96 : 0.44),
      team,
    }
  })
  if (
    !legal(g, site, constrain) ||
    actors.some(
      (o) =>
        !legal(g, o, constrain) ||
        (g.p.onFoot ? distance(o, g.p) < 16 : clearance(o.x, o.y, g.p) < 18),
    )
  )
    return false
  g.clash = { id, owner, actors, age: 0, break: 0, flash: null }
  return true
}
export function visitClash(g, id, constrain) {
  if (!Number.isInteger(id) || !corners[id] || !openStreet(g) || g.fight) {
    g.onEvent('button', 'Finish your activity and lose the police first')
    return false
  }
  if (!cornerReady(g, id)) {
    g.onEvent(
      'button',
      'Corner quiet · Return in ' + Math.ceil(g.clashReady[id] - g.clock) + 's',
    )
    return false
  }
  const site = corners[id]
  const startPoint =
    id === 2 ? { ...site, y: site.y + 68, a: 0 } : offset(site, -86)
  if (!legal(g, startPoint, constrain) || !legal(g, site, constrain)) {
    g.onEvent('button', 'Corner blocked')
    return false
  }
  const active = g.clash?.id === id ? g.clash : null
  g.visitCity({ ...startPoint, kind: 'street', name: districts[id].name })
  if (!g.p.onFoot || distance(g.p, startPoint) > 2) return false
  if (active) g.clash = active
  else if (!start(g, id, constrain)) {
    g.onEvent('button', 'Corner blocked')
    return false
  }
  g.playing = true
  g.onEvent('incident', 'Step in or watch from here')
  return true
}
export function canBack(g) {
  const r = g.clash
  return !!(
    r &&
    g.p.onFoot &&
    openStreet(g) &&
    !g.fight &&
    r.owner === g.turf.owners[r.id] &&
    distance(g.p, corners[r.id]) < 155 &&
    r.actors.every((o) => o.health > 0)
  )
}
export function backCrew(g, side) {
  if (!canBack(g) || ![0, 1].includes(side)) return false
  const r = g.clash,
    ally = r.actors[side],
    enemy = r.actors[1 - side]
  const f = newFight(r.id, enemy.team, [enemy])
  f.clash = { owner: r.owner, ally, hit: false }
  f.flash = r.flash
  g.fight = f
  g.clash = null
  g.clashReady[r.id] = g.clock + 100
  g.onEvent('incident', 'Backing ' + crews[ally.team].name + ' · Help them win')
  return true
}
function joined(g, dt, keys, constrain) {
  const f = g.fight,
    c = f.clash
  if (
    !openStreet(g) ||
    !g.p.onFoot ||
    f.age > 30 ||
    g.turf.owners[f.id] !== c.owner ||
    distance(g.p, corners[f.id]) > 210
  )
    return endFight(g, 'Left the clash')
  const clear = combat(g, dt, keys, constrain)
  if (!g.vitals.health) return endFight(g)
  if (!c.ally.health) return endFight(g, 'Your side lost')
  if (!clear) return
  if (!c.hit) return endFight(g, 'Clash over · No change in trust')
  const team = c.ally.team
  const gain = goodwill(g, team, 1)
  const loss = offend(g, f.team)
  endFight(
    g,
    crews[team].name +
      (gain ? ' +1 trust' : ' won') +
      ' · ' +
      crews[f.team].name +
      (loss ? ' −1 trust' : ' grudge'),
  )
}
function scatter(g, r) {
  for (const o of r.actors) {
    if (!o.health) continue
    const list = g.encounters.drivers
    if (list.length >= 6) list.shift()
    list.push({
      x: o.x,
      y: o.y,
      a: Math.atan2(o.x - g.p.x, g.p.y - o.y),
      stride: o.stride,
      age: 0,
      id: 4 + o.team,
      side: 1,
      fleeing: true,
    })
  }
}
// Return true while this corner owns the street fight controls.
export function tickClash(g, dt, keys, constrain) {
  if (g.fight?.clash) {
    joined(g, dt, keys, constrain)
    return true
  }
  const r = g.clash
  if (g.fight || !openStreet(g)) {
    if (r) g.clash = null
    return false
  }
  if (!r) {
    if (
      (g.stop && !g.returnPoint) ||
      g.scout != null ||
      g.vitals.track ||
      g.findBay ||
      g.p.speed < 1 ||
      g.clock < g.fightReady
    )
      return false
    const id = localDistrict(g.p)
    if (id < 0 || !cornerReady(g, id) || distance(g.p, corners[id]) > 340)
      return false
    return start(g, id, constrain)
  }
  const { id, owner, actors } = r
  if (g.turf.owners[id] !== owner || distance(g.p, corners[id]) > 580) {
    g.clash = null
    return false
  }
  const near =
    !g.p.onFoot &&
    g.p.air < 12 &&
    actors.some((o) => clearance(o.x, o.y, g.p) < 20)
  if (near) {
    scatter(g, r)
    g.clashReady[id] = g.clock + 30
    g.clash = null
    return true
  }
  r.age += dt
  if (r.flash && (r.flash.life -= dt) <= 0) r.flash = null
  for (let i = 0; i < 2; i++)
    rivalTurn(g, r, actors[i], dt, constrain, actors[1 - i])
  if (actors.some((o) => !o.health)) r.break += dt
  if (r.break > 0.9 || r.age >= 28) {
    const winner = actors.find((o) => o.health)
    if (r.break && winner && distance(g.p, corners[id]) < 230)
      g.onEvent('clear', crews[winner.team].name + ' won the clash')
    scatter(g, r)
    g.clashReady[id] = g.clock + 100
    g.clash = null
  }
  return true
}
export function loadClash(g, data, check) {
  const times = data.clashReady
  if (times != null) {
    check(
      Array.isArray(times) &&
        times.length === corners.length &&
        times.every(
          (t) => Number.isFinite(t) && t >= 0 && t <= g.clock + 100.01,
        ),
    )
    g.clashReady = [...times]
  }
  const r = data.clash,
    f = g.fight
  if (f?.clash) {
    const { owner, hit, ally } = f.clash
    check(
      !r &&
        !g.contract &&
        f.actors.length === 1 &&
        typeof hit === 'boolean' &&
        owner === g.turf.owners[f.id] &&
        f.team === f.actors[0].team &&
        f.team !== ally.team &&
        teams(f.id, owner).every(
          (team) => team === ally.team || team === f.team,
        ) &&
        [ally, f.actors[0]].every(
          (o) =>
            o.type === (f.id >= 3 ? 1 : 0) && distance(o, corners[f.id]) < 290,
        ) &&
        f.age <= 30.1 &&
        distance(corners[f.id], g.p) < 215,
    )
  }
  if (!r) return
  check(
    !data.fight &&
      !g.contract &&
      Number.isInteger(r.id) &&
      corners[r.id] &&
      [0, 1, 2].includes(r.owner) &&
      Array.isArray(r.actors) &&
      r.actors.length === 2 &&
      Number.isFinite(r.age) &&
      r.age >= 0 &&
      r.age <= 28 &&
      Number.isFinite(r.break) &&
      r.break >= 0 &&
      r.break <= 0.91,
  )
  if (r.owner !== g.turf.owners[r.id] || !openStreet(g)) return
  const sides = teams(r.id, r.owner)
  r.actors.forEach((o, i) => {
    checkActor(g, o, check)
    check(
      o.team === sides[i] &&
        distance(corners[r.id], o) < 160 &&
        o.type === (r.id >= 3 ? 1 : 0),
    )
  })
  if (r.flash)
    check(
      Number.isFinite(r.flash.life) &&
        r.flash.life > 0 &&
        r.flash.life <= 0.42 &&
        distance(r.flash, corners[r.id]) < 170 &&
        typeof r.flash.label === 'string' &&
        r.flash.label.length <= 10,
    )
  g.clash = {
    ...r,
    actors: r.actors.map((o) => ({ ...o })),
    flash: r.flash && { ...r.flash },
  }
}
