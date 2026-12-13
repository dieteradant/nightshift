import {
  canPunch,
  withinReach,
  provoke,
  retreat,
  downed,
  checkWalker,
} from './scuffle.js'
import { allyTarget, leavePartner, partners } from './partner.js'
import { localDistrict, districts } from './turf.js'
import { goodwill } from './reputation.js'
import { hurt } from './recovery.js'
import { clearance, sameLevel } from './access.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const offset = (p, a, d) => ({
  x: p.x + d * Math.sin(a),
  y: p.y - d * Math.cos(a),
})
export const ringSize = 84
export const styles = [
  {
    name: 'Runner',
    health: 56,
    pace: 55,
    reach: 27,
    wind: 0.46,
    power: 12,
    rest: 0.68,
  },
  {
    name: 'Bruiser',
    health: 88,
    pace: 35,
    reach: 34,
    wind: 0.77,
    power: 23,
    rest: 0.93,
  },
  {
    name: 'Captain',
    health: 114,
    pace: 51,
    reach: 32,
    wind: 0.51,
    power: 18,
    rest: 0.59,
  },
]
// The venues are open intersections. A bout gets its own temporary street
// closure and does not change the player's parked car, health or cargo.
export const bouts = [
  ['West Side Warmup', 0, -16100, 350, 35, [[0], [1]]],
  ['Kitchen Pressure', 1200, 3500, 450, 40, [[1], [2]]],
  ['Broadway Lights', 2400, 2100, 600, 45, [[0], [0, 0]]],
  [
    'Allen After Dark',
    10201,
    28929,
    780,
    50,
    [
      [0, 0],
      [1, 0],
    ],
  ],
  ['East River Rounds', 7689, 37173, 900, 60, [[1], [0, 1], [2]]],
  ['Under the Tracks', 15750, 35368, 1100, 65, [[0, 1], [2], [0, 2]]],
].map(([name, x, y, pay, seconds, waves], bout) => ({
  name,
  x,
  y,
  bout,
  pay,
  seconds,
  waves,
  steps: waves.map((group, i) => ({
    label:
      'Round ' + (i + 1) + ' · ' + group.map((s) => styles[s].name).join(' + '),
  })),
  brief:
    'Move to start. Hold Space or Punch to attack the closest rival. Tap Shift or Dodge to evade the red arc. Rest to refill stamina.',
}))
export function boutPay(file, id) {
  return bouts[id].pay * (file.bouts[id] ? 0.5 : 1)
}
export function settleBout(file, run) {
  const { job, result: r } = run,
    id = job.bout,
    team = run.i / 3
  const best = file.bouts[id]
  r.reward = boutPay(file, id)
  r.record = !best || r.elapsed < best
  r.truce = file.grudges[team] > 0
  r.gain = goodwill(file, team, best ? 0 : 1)
  if (r.record) file.bouts[id] = r.elapsed
  file.cash += r.reward
}
export function rival(type, pos, target, delay) {
  return {
    ...pos,
    type,
    a: heading(pos, target),
    stride: 0,
    health: styles[type].health,
    guard: type === 2,
    wind: 0,
    wait: delay,
    stun: 0,
    swing: 0,
    fall: 0,
  }
}
function round(job, step) {
  const types = job.waves[step]
  return types.map((type, i) =>
    rival(
      type,
      offset(job, types.length === 1 ? 0 : i ? 0.82 : -0.82, 58),
      job,
      0.35 + i * 0.5,
    ),
  )
}
export function newFight(id, team, actors) {
  return {
    id,
    team,
    actors,
    energy: 100,
    rest: 0,
    evade: 0,
    dash: 0,
    direction: 0,
    held: false,
    combo: 0,
    chain: 0,
    attack: 0,
    swing: 0,
    hit: 0,
    break: 0,
    age: 0,
    flash: null,
  }
}
export function beginBout(g, file, id) {
  const job = bouts[id]
  if (!Number.isInteger(id) || !job || g.contract) return false
  const team = file.turf.owners[id]
  g.contract = { job, i: team * 3, step: 0, time: 0, hits: 0, started: false }
  g.money = file.cash
  g.turf = file.turf
  g.relocate({ ...offset(job, Math.PI, 45), a: 0 }, true)
  g.fight = newFight(id, team, round(job, 0))
  g.traffic = g.traffic.filter((c) => {
    if (distance(c, job) > 157) return true
    if (c.lane?.includes(c)) c.lane.splice(c.lane.indexOf(c), 1)
    return false
  })
  return true
}
export function legal(g, q, constrain) {
  const p = { ...q }
  if (!constrain(p, 5, 5) || distance(p, q) > 0.1 || p.deck) return false
  for (const list of [g.parked, g.traffic, g.responders, g.police])
    for (const c of list) {
      if (Math.abs(q.x - c.x) > 40 || Math.abs(q.y - c.y) > 40) continue
      if (sameLevel(q, c) && clearance(q.x, q.y, c) < 6) return false
    }
  return true
}
function clearPath(g, p, q, constrain) {
  if (g.contract) return true
  const length = distance(p, q),
    a = heading(p, q)
  for (let n = 7; n < length; n += 7)
    if (!legal(g, offset(p, a, n), constrain)) return false
  return true
}
function move(g, p, a, step, constrain) {
  const q = offset(p, a, step)
  const arena = g.contract?.job
  if (arena) {
    const len = distance(q, arena)
    if (len > ringSize)
      Object.assign(q, offset(arena, heading(arena, q), ringSize))
  } else if (!legal(g, q, constrain)) return false
  if (
    p === g.p &&
    !g.fight.dash &&
    g.fight.actors.some(
      (o) => o.health && distance(q, o) < 16 && distance(q, o) < distance(p, o),
    )
  )
    return false
  Object.assign(p, q)
  return true
}
function flash(f, o, label) {
  f.flash = { x: o.x, y: o.y, label, life: 0.42 }
}
function playerTurn(g, f, dt, keys, constrain) {
  const p = g.p
  const boost = keys.has('boost')
  if (boost && !f.held && !f.evade && f.energy >= 18) {
    f.energy -= 18
    f.rest = 0.35
    f.evade = 0.78
    f.dash = 0.23
    f.direction = p.a + (p.speed > 0 ? 0 : Math.PI)
    g.onEvent('dodge')
  }
  f.held = boost
  if (f.dash) {
    move(g, p, f.direction, dt * 107, constrain)
    return
  }
  if (f.attack || !keys.has('brake') || f.energy < 16) return
  let target,
    range = 32
  for (const o of f.actors) {
    const d = distance(p, o)
    if (o.health > 0 && d <= range && clearPath(g, p, o, constrain)) {
      target = o
      range = d
    }
  }
  if (!target) return
  const o = target,
    counter = o.wind > 0 && o.wind < 0.28
  p.a = heading(p, o)
  f.combo = f.chain ? (f.combo % 3) + 1 : 1
  const finisher = f.combo === 3
  f.energy -= 16
  f.rest = 0.36
  f.chain = 0.92
  f.attack = finisher ? 0.62 : 0.35
  f.swing = 0.21
  if (o.guard && !counter) {
    f.combo = 0
    f.chain = 0
    f.attack = 0.58
    flash(f, o, 'BLOCK')
    g.onEvent('block')
    return
  }
  o.guard = o.type === 2 || (o.type === 1 && f.id >= 3)
  const power = (finisher ? 34 : 18) + (counter ? 14 : 0)
  if (f.clash) {
    f.clash.hit = true
    o.foe = false
  }
  o.health = Math.max(0, o.health - power)
  o.wind = 0
  o.stun = finisher ? 0.48 : 0.18
  o.wait = 0.16
  if (!o.health) o.fall = 0.76
  move(g, o, p.a, finisher ? 14 : 4, constrain)
  flash(
    f,
    o,
    !o.health ? 'DOWN' : counter ? 'COUNTER' : finisher ? '×3' : '−' + power,
  )
  g.shake = finisher ? 3.5 : 1.6
  g.onEvent(finisher ? 'combo' : 'punch')
}
// Outside the ring a partner can occupy one rival at a time. Lock each
// rival's target for the entire wind-up so the warning arc stays honest.
function assist(g, f, constrain) {
  const w = g.partner,
    o = allyTarget(g, f)
  if (
    !o ||
    w.hit ||
    w.rest ||
    distance(w, o) > 28 ||
    !clearPath(g, w, o, constrain)
  )
    return
  w.a = heading(w, o)
  w.swing = 0.21
  w.rest = 1.05
  const counter = o.wind > 0 && o.wind < 0.28
  if (o.guard && !counter) {
    flash(f, o, 'BLOCK')
    return
  }
  o.health = Math.max(0, o.health - 12)
  if (!o.health) {
    o.wind = 0
    o.fall = 0.76
  } else if (counter) {
    o.wind = 0
    o.stun = 0.22
  }
  flash(f, o, o.health ? 'ASSIST' : 'DOWN')
  g.onEvent('punch')
}
export function rivalTurn(g, f, o, dt, constrain, foe) {
  const w = g.partner
  if (!o.wind)
    o.aimsPartner =
      !foe &&
      allyTarget(g, f) === o &&
      (distance(o, w) < distance(o, g.p) ||
        f.actors.some((other) => other !== o && other.health))
  const helper = o.aimsPartner && w?.onFoot
  const p = foe ?? (helper ? w : g.p),
    s = styles[o.type]
  for (const k of ['wait', 'stun', 'swing', 'fall'])
    o[k] = Math.max(0, o[k] - dt)
  if (!o.health || o.stun || (foe && !foe.health)) return
  const d = distance(o, p)
  if (o.wind > 0) {
    o.wind = Math.max(0, o.wind - dt)
    if (o.wind) return
    o.guard = false
    o.swing = 0.2
    o.wait = s.rest
    const facing = Math.cos(o.a - heading(o, p)) > 0.28
    if (foe) {
      // A street duel can be watched without joining. Its combatants
      // keep their own health and swings when the player steps in.
      o.wait = 1
      o.foe = false
      if (!facing || d > s.reach || !clearPath(g, o, p, constrain)) return
      if (foe.guard && foe.wind > 0.28) {
        flash(f, foe, 'BLOCK')
        foe.guard = false
        return
      }
      const damage = o.type === 1 ? 10 : 7
      foe.health = Math.max(0, foe.health - damage)
      foe.stun = 0.12
      if (!foe.health) {
        foe.fall = 0.76
        foe.wind = 0
      }
      move(g, foe, o.a, 6, constrain)
      flash(f, foe, foe.health ? '−' + damage : 'DOWN')
      if (distance(o, g.p) < 200) g.onEvent('punch')
      return
    }
    if (
      (helper ? !w.hit : !o.aimsPartner && !f.dash && !f.hit) &&
      d <= s.reach &&
      facing &&
      clearPath(g, o, p, constrain)
    ) {
      if (helper) {
        w.health = Math.max(0, w.health - s.power)
        w.hit = 0.43
        flash(f, w, '−' + s.power)
        if (!w.health)
          leavePartner(g, partners[w.team].name + ' · Out of action', 60)
        return
      }
      hurt(g, s.power)
      f.hit = 0.48
      f.chain = 0
      if (g.contract) g.contract.hits++
      move(g, p, o.a, 8, constrain)
      flash(f, p, '−' + s.power)
      g.shake = 4
      g.onEvent('combo')
    } else if (!helper && (f.dash || !facing)) flash(f, p, 'EVADE')
    return
  }
  o.a = heading(o, p)
  if (!o.wait && d < s.reach - 3 && clearPath(g, o, p, constrain)) {
    if (foe) {
      o.foe = true
      o.guard = o.type === 1 && o.health < 60
    }
    o.wind = s.wind
    return
  }
  const pace = Math.min(s.pace * dt, d - (f.walker ? 22 : 17))
  if (pace > 0) {
    for (const angle of [0, 0.82, -0.82, 1.46, -1.46]) {
      const q = offset(o, o.a + angle, pace)
      if (
        f.actors.some(
          (b) =>
            b !== o &&
            b.health &&
            distance(q, b) < 16 &&
            distance(q, b) < distance(o, b),
        )
      )
        continue
      if (!move(g, o, o.a + angle, pace, constrain)) continue
      o.stride += pace
      break
    }
  }
}
export function combat(g, dt, keys, constrain) {
  const f = g.fight
  f.age += dt
  for (const k of ['dash', 'evade', 'attack', 'swing', 'hit', 'rest', 'chain'])
    f[k] = Math.max(0, f[k] - dt)
  if (!f.rest) f.energy = Math.min(100, f.energy + dt * 39)
  if (f.flash && (f.flash.life -= dt) <= 0) f.flash = null
  playerTurn(g, f, dt, keys, constrain)
  if (g.partner) assist(g, f, constrain)
  if (f.clash) {
    const c = f.clash,
      enemy = f.actors[0]
    rivalTurn(g, f, c.ally, dt, constrain, enemy)
    // Finish an uninterrupted swing against its original target.
    const facingAlly = enemy.wind ? enemy.foe : !c.hit
    rivalTurn(g, f, enemy, dt, constrain, facingAlly ? c.ally : null)
  } else for (const o of f.actors) rivalTurn(g, f, o, dt, constrain)
  if (f.actors.some((o) => o.health > 0)) return false
  f.break += dt
  return f.break > 0.82
}
export function tickBout(g, dt, keys, constrain, end) {
  const run = g.contract,
    job = run.job,
    p = g.p
  if (!run.started && !keys.size) return
  run.started = true
  run.time += dt
  g.clock += dt
  g.shake *= Math.exp(-dt * 12)
  g.trafficStep(dt)
  if (run.time >= job.seconds) return end(g, 'Time ran out')
  const dx = Number(keys.has('right')) - Number(keys.has('left'))
  const dy = Number(keys.has('down')) - Number(keys.has('up'))
  p.speed = dx || dy ? 66 : 0
  if (p.speed) {
    p.a = Math.atan2(dx, -dy)
    move(g, p, p.a, p.speed * dt, constrain)
    p.stride += p.speed * dt
  }
  const cleared = combat(g, dt, keys, constrain)
  if (!g.vitals.health) return end(g, 'Knocked down')
  if (!cleared) return
  if (run.step === job.waves.length - 1) return end(g)
  run.step++
  g.vitals.health = Math.min(100, g.vitals.health + 16)
  Object.assign(p, offset(job, Math.PI, 45), { a: 0 })
  g.fight = newFight(job.bout, run.i / 3, round(job, run.step))
  g.onEvent('checkpoint', 'Round ' + (run.step + 1))
}

// A tail that catches up as the player gets out becomes an on-foot
// encounter. Spawn only at a clear door of the actual pursuing car.
export function challengeDrivers(g, r, constrain) {
  if (!streetReady(g)) return false
  const actors = []
  for (const car of [...r.cars]) {
    if (
      distance(car, g.p) > 172 ||
      !sameLevel(g.p, car) ||
      car === g.support?.mark
    )
      continue
    for (const side of [-1, 1]) {
      const q = offset(car, car.a + (side * Math.PI) / 2, 20)
      if (!legal(g, q, constrain) || distance(g.p, q) < 18) continue
      const parked = { ...car, parked: true, speed: 0, braking: false }
      g.parked.push(parked)
      if (!clearPath(g, q, g.p, constrain)) {
        g.parked.pop()
        continue
      }
      actors.push(rival(actors.length ? 1 : 0, q, g.p, 0.75))
      r.cars.splice(r.cars.indexOf(car), 1)
      break
    }
  }
  if (!actors.length) return false
  g.fight = newFight(r.id, r.team, actors)
  g.onEvent('incident', 'Drivers out · Fight or escape')
  return true
}

// Start only on a fresh input. Holding the brake while getting out or
// finishing a rescue must never trigger a swing at the next passerby.
export function punchTarget(g, constrain) {
  return withinReach(
    g,
    (q) => legal(g, q, constrain) && clearPath(g, g.p, q, constrain),
  )
}
export function punch(g, constrain) {
  const e = g.encounters
  if (!canPunch(g) || e.swingUntil > g.clock) return false
  const p = g.p
  const target = punchTarget(g, constrain)
  e.swingUntil = g.clock + 0.42
  g.playing = true
  if (!target) {
    g.swing = { at: g.clock, a: p.a }
    g.onEvent('dodge')
    return true
  }
  const { id, key, scale, x, y } = target
  p.a = heading(p, target)
  g.shake = Math.max(g.shake, 1.6)
  if (!provoke(g, target)) {
    g.swing = { at: g.clock, a: p.a, x, y }
    return true
  }
  const actor = rival(0, { x, y }, p, 0.5)
  const f = newFight(-1, -1, [actor])
  g.fight = f
  f.walker = { id, key, scale }
  playerTurn(g, f, 0, new Set(['brake']), constrain)
  g.onEvent('incident', 'Pedestrian fighting back')
  return true
}
function streetReady(g) {
  return (
    g.p.onFoot &&
    !g.p.deck &&
    !g.p.boat &&
    !g.room &&
    !g.heat &&
    g.clock >= g.resetUntil &&
    !g.contract &&
    !g.encounters.active &&
    !g.rescue &&
    !g.boostRun &&
    !g.taxi &&
    !g.getaway &&
    g.vitals.health > 0
  )
}
export function endFight(g, notice) {
  if (!g.fight || g.contract) return
  if (g.fight.walker) {
    const actor = g.fight.actors[0]
    if (actor.health) retreat(g, g.fight.walker, actor)
  }
  if (g.fight.roadside && g.dispute) {
    const b = g.dispute
    if (!b.driver.health) g.dispute = null
    else {
      b.phase = 'return'
      b.time = 0
    }
  }
  if (!g.fight.walker) g.fightReady = g.clock + 60
  g.fight = null
  if (notice) g.onEvent('clear', notice)
}
export function streetFight(g, dt, keys, constrain, dispatchMedic) {
  if (!streetReady(g)) return endFight(g)
  if (g.fight?.walker) {
    const f = g.fight,
      o = f.actors[0]
    if (f.age >= 16 || g.p.bridge || distance(o, g.p) > 135)
      return endFight(g, 'Fight over')
    // Ambient walkers can pass through the player. Step back into a
    // readable stance without crossing a parked car or a building wall.
    const gap = distance(g.p, o)
    if (gap < 22) {
      const step = Math.min(22 - gap, dt * 144)
      const away = gap > 0.1 ? heading(g.p, o) : g.p.a
      for (const turn of [0, 0.88, -0.88, 1.48, -1.48]) {
        if (move(g, o, away + turn, step, constrain)) break
      }
    }
    combat(g, dt, keys, constrain)
    if (!o.health) {
      downed(g, f.walker, o)
      endFight(g)
      dispatchMedic(g, constrain)
    } else if (!g.vitals.health) endFight(g)
    return
  }
  if (g.fight?.roadside) {
    const f = g.fight
    if (
      !g.dispute ||
      f.age > 24 ||
      distance(g.p, g.dispute.car) > 180 ||
      distance(g.p, f.actors[0]) > 125
    )
      return endFight(g, 'Driver backed off')
    if (combat(g, dt, keys, constrain))
      endFight(g, 'Driver down · Car left behind')
    else if (!g.vitals.health) endFight(g)
    return
  }
  if (g.dispute) return
  const id = localDistrict(g.p),
    team = g.turf.owners[id]
  if (g.fight) {
    const f = g.fight
    if (
      g.p.bridge ||
      id !== f.id ||
      team !== f.team ||
      g.grudges[team] < 2 ||
      f.age > 30 ||
      (f.actors.some((o) => o.health) &&
        f.actors.every((o) => !o.health || distance(o, g.p) > 245))
    )
      return endFight(g, 'Rivals lost')
    if (combat(g, dt, keys, constrain)) {
      g.grudges[team]--
      endFight(g, 'Crew backed off · Rivalry eased')
    } else if (!g.vitals.health) endFight(g)
    return
  }
  if (
    id < 0 ||
    g.grudges[team] < 2 ||
    g.clock < g.fightReady ||
    g.p.speed < 1 ||
    g.vitals.track ||
    g.findBay ||
    g.scout != null ||
    g.p.bridge
  )
    return
  const actors = []
  for (const turn of [0.25, -0.4, 1.3, -1.3, 2, -2, Math.PI]) {
    const q = offset(g.p, g.p.a + turn, 112)
    if (
      localDistrict(q) !== id ||
      !legal(g, q, constrain) ||
      !clearPath(g, g.p, q, constrain)
    )
      continue
    actors.push(rival(actors.length ? 1 : 0, q, g.p, 0.75))
    if (actors.length >= g.grudges[team] - 1) break
  }
  if (!actors.length) {
    g.fightReady = g.clock + 0.7
    return
  }
  g.fight = newFight(id, team, actors)
  g.onEvent('incident', 'Rival crew · Fight or escape')
}

export function restoreFight(g, data, check) {
  const f = data.fight
  g.fightReady = data.fightReady ?? 0
  check(
    Number.isFinite(g.fightReady) &&
      g.fightReady >= 0 &&
      g.fightReady <= g.clock + 60.01,
  )
  if (!f) return
  if (f.walker != null) checkWalker(g, f, data, check)
  const job = g.contract?.job
  // A shift suspended for a contract can return to a different crew
  // controlling this district, or to a newly earned truce.
  if (
    !job &&
    !f.roadside &&
    Number.isInteger(f.id) &&
    districts[f.id] &&
    [0, 1, 2].includes(f.team) &&
    (f.clash
      ? f.clash.owner !== g.turf.owners[f.id]
      : f.team !== g.turf.owners[f.id] || g.grudges[f.team] < 2)
  )
    return
  const range = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi
  const pos = (o) =>
    [o.x, o.y].every(Number.isFinite) && distance(o, g.p) < 3500
  check(
    g.p.onFoot &&
      !g.p.deck &&
      !g.p.boat &&
      !g.room &&
      Number.isInteger(f.id) &&
      Array.isArray(f.actors) &&
      (f.walker ||
        (f.roadside
          ? f.roadside === true &&
            !job &&
            !f.clash &&
            f.id === -1 &&
            f.team === -1 &&
            f.actors.length === 1 &&
            f.actors[0].type === 0 &&
            data.dispute?.phase === 'fight'
          : districts[f.id] &&
            (f.clash ? !job : f.team === g.turf.owners[f.id]))) &&
      f.actors.length >= 1 &&
      f.actors.length <= 2,
  )
  if (job)
    check(
      job.bout === f.id &&
        distance(g.p, job) <= ringSize + 0.01 &&
        f.actors.length === job.waves[g.contract.step].length,
    )
  else
    check(
      !g.rescue && !g.taxi && !g.boostRun && !g.encounters.active && !g.getaway,
    )
  check(
    range(f.energy, 0, 100) &&
      Number.isInteger(f.combo) &&
      range(f.combo, 0, 3) &&
      typeof f.held === 'boolean' &&
      Number.isFinite(f.direction) &&
      range(f.age, 0, 70),
  )
  for (const k of [
    'rest',
    'evade',
    'dash',
    'chain',
    'attack',
    'swing',
    'hit',
    'break',
  ])
    check(range(f[k], 0, 1))
  if (f.flash)
    check(
      pos(f.flash) &&
        typeof f.flash.label === 'string' &&
        f.flash.label.length <= 10 &&
        range(f.flash.life, 0, 0.42),
    )
  for (const [i, o] of f.actors.entries()) {
    checkActor(g, o, check)
    if (job)
      check(
        o.type === job.waves[g.contract.step][i] &&
          distance(o, job) <= ringSize + 0.01,
      )
  }
  g.fight = { ...f, actors: f.actors.map((o) => ({ ...o })) }
  if (f.walker) g.fight.walker = { ...f.walker }
  if (f.clash) {
    checkActor(g, f.clash.ally, check)
    g.fight.clash = { ...f.clash, ally: { ...f.clash.ally } }
  }
}

export function checkActor(g, o, check) {
  const range = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi
  const pos = (q) =>
    [q.x, q.y].every(Number.isFinite) && distance(q, g.p) < 3500
  check(o && (o.foe == null || typeof o.foe === 'boolean'))
  check(
    typeof o.guard === 'boolean' &&
      (o.aimsPartner == null || typeof o.aimsPartner === 'boolean') &&
      Number.isInteger(o.type) &&
      styles[o.type] &&
      pos(o) &&
      Number.isFinite(o.a) &&
      range(o.stride, 0, 10000) &&
      Number.isInteger(o.health) &&
      range(o.health, 0, styles[o.type].health) &&
      range(o.wind, 0, styles[o.type].wind),
  )
  for (const k of ['wait', 'stun', 'swing', 'fall']) check(range(o[k], 0, 1))
}
