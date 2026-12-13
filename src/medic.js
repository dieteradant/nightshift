import {
  startPatrol,
  patrolTask,
  patrolGoal,
  patrolPay,
  tickPatrol,
} from './traffic-patrol.js'
import { atlas } from './models.js'
import { earn } from './score.js'
import { fireCalls, fight, moveEngine, placeWrecks, soak } from './fire.js'
import { along } from './island.js'
import { enterCar, sameLevel } from './access.js'
import { arrival, aim, stepTowards } from './pursuit.js'
import { curbStop } from './taxi.js'
import { sites } from './recovery.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
export const radius = 78,
  transferTime = 1.5
// Each address points to a surveyed curb and an existing walk-in clinic.
// Keep the road graph out of saved calls.
export const calls = [
  ['Midtown', -7, 'clinic@1295,3150', 65, 360],
  ['Seaport', 4973, 'clinic@7055,35393', 48, 510],
  ['Lower East Side', 6430, 'clinic@10229,26633', 51, 630],
  ['Brooklyn', 7283, 'clinic@14339,34945', 54, 720],
].map(([area, from, key, limit, pay]) => {
  const clinic = sites.find((s) => s.key === key)
  const { x, y, name, a, road } = clinic
  const curb = curbStop(from)
  // Approach from the right-hand lane in the direction of the clinic.
  const sign = Math.cos(heading(curb, clinic) - curb.a) < 0 ? -1 : 1
  const r = curb.road
  const point = r ? along(r, r.len / 2, sign * r.w * 0.52) : curb
  const pickup = {
    x: point.x,
    y: point.y,
    a: curb.a + (sign < 0 ? Math.PI : 0),
    name: curb.name,
    road: r,
    side: curb.side,
  }
  const setback = road ? road.w * 0.48 + 11 : 39
  return {
    area,
    limit,
    pay,
    pickup,
    clinic: {
      x: x - setback * Math.cos(a),
      y: y - setback * Math.sin(a),
      name,
      a,
      road,
      side: setback,
    },
  }
})
export const offers = [...calls, ...fireCalls]
export function canSignal(p) {
  return (
    [8, 10, 14, atlas].includes(p.style) &&
    !p.boat &&
    !p.onFoot &&
    p.damage < 100
  )
}
export function available(g) {
  return (
    !g.rescue &&
    !g.boostRun &&
    !g.shuttle &&
    !g.taxi &&
    !g.contract &&
    !g.getaway &&
    !g.heat &&
    !g.room &&
    !g.p.air &&
    !g.p.boat &&
    !g.p.deck &&
    !g.exiting &&
    g.clock >= g.resetUntil &&
    g.vitals.health > 0
  )
}
export function takePatrol(g, id) {
  if (!available(g) || g.encounters.active || g.fight || g.ferry) return false
  return startPatrol(g, id)
}
export function startCall(g, id) {
  if (!available(g) || !Number.isInteger(id) || !offers[id]) return false
  const { pickup: q, limit, area, stops, start: stand } = offers[id]
  const a = q?.a
  const start = stand
    ? { ...stand, name: area, kind: 'rescue' }
    : {
        x: q.x - 115 * Math.sin(a),
        y: q.y + 115 * Math.cos(a),
        a,
        name: area,
        kind: 'rescue',
      }
  const sites = [start, ...(stops || [])]
  const blocked = (c) =>
    !c.unitLoan && sites.some((q) => sameLevel(q, c) && distance(q, c) < 52)
  if (g.parked.some(blocked) || (!g.p.onFoot && blocked(g.p))) {
    g.onEvent('button', 'Move the parked vehicle at the rescue site')
    return false
  }
  g.visitCity(start)
  if (!g.p.onFoot || distance(g.p, start) > 1) return false
  g.traffic = g.traffic.filter((c) => {
    if (!sites.some((q) => sameLevel(q, c) && distance(q, c) < 60)) return true
    if (c.lane?.includes(c)) c.lane.splice(c.lane.indexOf(c), 1)
    return false
  })
  g.parked = g.parked.filter((c) => !c.unitLoan)
  enterCar(g, {
    ...start,
    style: stops ? 14 : 10,
    unitLoan: true,
    parked: true,
  })
  g.p.beacon = true
  if (stops) {
    g.rescue = { kind: 'fire', id, seconds: limit, step: 0, hold: 0 }
    placeWrecks(g, offers[id])
    g.onEvent('checkpoint', 'Stop in the ring  ·  Hold Space or Spray')
    return true
  }
  g.rescue = { id, seconds: limit, loaded: false, hold: 0, hits: 0 }
  g.onEvent('checkpoint', 'Rescue call  ·  Stop in the blue ring')
  return true
}
export function rescueGoal(r) {
  if (r.kind === 'patrol') return patrolGoal(r)
  if (r.kind === 'fire') return offers[r.id].stops[r.step]
  return calls[r.id][r.loaded ? 'clinic' : 'pickup']
}
export function rescueTask(r) {
  if (r.kind === 'patrol') return patrolTask(r)
  if (r.kind === 'fire')
    return r.hold
      ? 'Cooling · ' + Math.floor((100 * r.hold) / soak) + '%'
      : rescueGoal(r).name
  if (r.hold) return r.loaded ? 'Handoff · Hold still' : 'Loading · Hold still'
  return (r.loaded ? 'Clinic · ' : 'Pickup · ') + rescueGoal(r).name
}
export function reward(r) {
  if (r.kind === 'patrol') return patrolPay(r)
  if (r.kind === 'fire') return offers[r.id].pay
  return Math.round(calls[r.id].pay * Math.max(0.5, 1 - r.hits * 0.1))
}
export function endCall(
  g,
  notice = g.rescue?.kind === 'patrol'
    ? 'Patrol cancelled'
    : 'Rescue call cancelled',
) {
  if (!g.rescue) return
  if (g.rescue.kind === 'fire')
    g.parked = g.parked.filter((c) => c.site == null)
  g.rescue = null
  g.p.beacon = false
  if (notice) g.onEvent('door', notice)
}
export function tickCall(g, dt, keys = new Set()) {
  const r = g.rescue,
    p = g.p
  if (!g.vitals.health || g.clock < g.resetUntil) return endCall(g, null)
  if (r.kind === 'patrol') return tickPatrol(g, dt, endCall)
  const fire = r.kind === 'fire'
  if (p.onFoot || p.style !== (fire ? 14 : 10) || p.damage >= 100)
    return endCall(
      g,
      fire ? 'Engine out of service' : 'Ambulance out of service',
    )
  r.seconds -= dt
  if (r.seconds <= 0) return endCall(g, 'Call expired · Backup dispatched')
  if (fire) {
    if (fight(g, r, offers[r.id], dt, keys)) {
      const pay = reward(r)
      earn(g, pay, 'Rescue')
      endCall(g, null)
      g.onEvent('clear', 'All fires out  ·  +$' + pay)
    }
    return
  }
  const stopped =
    !p.deck && !p.air && p.speed < 10 && distance(p, rescueGoal(r)) <= radius
  r.hold = stopped ? r.hold + dt : 0
  if (r.hold < transferTime) return
  if (!r.loaded) {
    r.hold = 0
    r.loaded = true
    g.onEvent('pickup', 'Patient aboard · Drive carefully')
    return
  }
  const pay = reward(r)
  earn(g, pay, 'Rescue')
  g.rescues++
  endCall(g, null)
  g.onEvent('clear', 'Patient delivered  ·  +$' + pay)
}

// One ambulance per incident. A hard expiry releases a walker even if
// a blocked curb or terrain prevents the crew from reaching the scene.
export function dispatchMedic(g, constrain) {
  if (g.responders.filter((c) => c.style === 10).length >= 2) return
  for (const [key, hit] of g.contacts) {
    if (hit.time !== g.clock || hit.until) continue
    const patient = { x: hit.x + hit.dx, y: hit.y + hit.dy, a: 0 }
    if (!constrain(patient, 4, 4)) continue
    if (
      g.responders.some((c) => c.patient && distance(c.patient, patient) < 145)
    )
      continue
    for (const index of [1, 0, 2, 3, 4, 5]) {
      const spawn = arrival(patient, index)
      if (!spawn || distance(spawn, patient) < 260) continue
      const c = {
        x: spawn.x,
        y: spawn.y,
        a: heading(spawn, patient),
        speed: 0,
        style: 10,
        beacon: true,
        key,
        patient,
        phase: 'approach',
        elapsed: 0,
      }
      if (
        !constrain(c) ||
        [g.responders, g.police, g.parked, g.traffic].some((list) =>
          list.some((car) => distance(c, car) < 56),
        )
      )
        continue
      hit.until = g.clock + 26
      hit.dx = patient.x - hit.x
      hit.dy = patient.y - hit.y
      g.responders.push(c)
      return
    }
  }
}
export function releasePatient(g, c) {
  const hit = g.contacts.get(c.key)
  if (hit) hit.until = g.clock + 0.5
}
function change(c, phase) {
  c.phase = phase
  c.elapsed = 0
}
function moveUnit(g, c, dt, route, constrain) {
  if (c.style === 14 && c.phase !== 'depart')
    return moveEngine(g, c, dt, route, constrain)
  const hit = g.contacts.get(c.key)
  c.elapsed += dt
  if (c.phase === 'depart') {
    if (c.style === 14 && c.elapsed < 1.6) c.a += dt * 1.9
    c.speed = Math.min(155, c.speed + dt * 80)
    const ahead = { x: c.x + 60 * Math.sin(c.a), y: c.y - 60 * Math.cos(c.a) }
    stepTowards(c, ahead, c.speed * dt, constrain)
    return c.elapsed < 4
  }
  if (!hit || hit.until <= g.clock || c.elapsed > 13 || c.damage >= 100) {
    releasePatient(g, c)
    return false
  }
  const q = c.patient
  if (c.phase === 'approach') {
    const d = distance(c, q)
    if (d > (c.elapsed > 5 ? 128 : 74) || !sameLevel(c, q)) {
      c.speed = Math.min(186, c.speed + dt * 110, Math.max(58, d * 1.25))
      c.braking = c.speed < 135 && d < 125
      stepTowards(c, aim(c, c, q, route), c.speed * dt, constrain)
      return true
    }
    c.speed = 0
    c.braking = true
    const a = heading(c, q)
    c.medic = {
      x: c.x + 18 * Math.sin(a),
      y: c.y - 18 * Math.cos(a),
      a,
      stride: 0,
    }
    change(c, 'walk')
  }
  const m = c.medic
  if (c.phase === 'aid') {
    if (c.elapsed >= 2) {
      hit.aided = true
      m.a = heading(m, c)
      change(c, 'carry')
    }
  } else {
    const back = c.phase === 'carry'
    const target = back ? c : q
    if (distance(m, target) < (back ? 22 : 9)) {
      if (!back) change(c, 'aid')
      else {
        releasePatient(g, c)
        c.medic = null
        c.braking = false
        change(c, 'depart')
      }
    } else
      m.stride += stepTowards(m, target, (back ? 38 : 61) * dt, constrain, true)
  }
  return true
}
export function tickResponders(g, dt, route, constrain) {
  if (g.responders.length)
    g.responders = g.responders.filter((c) =>
      moveUnit(g, c, dt, route, constrain),
    )
}
